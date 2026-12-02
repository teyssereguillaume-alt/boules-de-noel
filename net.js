// Jeu en ligne. L'hôte (Gégé) fait tourner toute la partie ; l'invité (Dédé) envoie ses commandes
// (clavier + orientation de sa caméra) et reçoit ~20 fois par seconde l'état du monde :
// positions des objets, animations, interface, dialogues, sons et effets. Les deux navigateurs
// construisent exactement la même scène : un objet est désigné par son rang dans la scène.
// Les messages passent par un petit serveur relais WebSocket (server/server.js).
import * as THREE from 'three';
import { CharacterRig } from './characters.js';

const SNAP_DT = 1 / 20;
const INPUT_DT = 1 / 30;
const R = (v) => Math.round(v * 1000) / 1000;

// ==================================================================== connexion
export class Net {
  constructor(game) {
    this.game = game;
    this.ws = null;
    this.role = null; // 'host' | 'guest' | null
    this.code = null;
    this.peer = false;
    this.handlers = {};
  }

  get active() {
    return !!this.role;
  }

  /** Adresse WebSocket à partir de ce que l'utilisateur a tapé (vide = ce site). */
  static urlFor(addr) {
    let a = (addr || '').trim();
    if (!a) {
      if (location.protocol !== 'http:' && location.protocol !== 'https:') return null;
      return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
    }
    if (/^wss?:\/\//i.test(a)) return a;
    const secure = /^https:\/\//i.test(a) || (!/^http:\/\//i.test(a) && !/^(localhost|127\.|192\.168\.|10\.)/.test(a));
    a = a.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    if (!/\/ws$/.test(a)) a += '/ws';
    return `${secure ? 'wss' : 'ws'}://${a}`;
  }

  open(addr) {
    const url = Net.urlFor(addr);
    if (!url) return Promise.reject(new Error('Indiquez l\'adresse du serveur (le jeu est ouvert depuis un fichier).'));
    this.close();
    return new Promise((resolve, reject) => {
      let done = false;
      const ws = new WebSocket(url);
      this.ws = ws;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        ws.close();
        reject(new Error('Le serveur ne répond pas (il se réveille peut-être : réessayez dans une minute).'));
      }, 12000);
      ws.onopen = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve();
      };
      ws.onerror = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(new Error('Impossible de joindre le serveur ' + url));
      };
      ws.onmessage = (e) => {
        let m;
        try {
          m = JSON.parse(e.data);
        } catch (err) {
          return;
        }
        this.onMessage(m);
      };
      ws.onclose = () => {
        const was = this.role;
        this.ws = null;
        if (was) {
          this.role = null;
          this.peer = false;
          this.game.onNetClosed(was);
        }
      };
    });
  }

  waitFor(type, ms = 8000) {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => {
        delete this.handlers[type];
        reject(new Error('Pas de réponse du serveur.'));
      }, ms);
      this.handlers[type] = (m) => {
        clearTimeout(t);
        delete this.handlers[type];
        delete this.handlers.error;
        resolve(m);
      };
      this.handlers.error = (m) => {
        clearTimeout(t);
        delete this.handlers[type];
        delete this.handlers.error;
        reject(new Error(m.msg || 'Erreur du serveur.'));
      };
    });
  }

  async host(addr) {
    await this.open(addr);
    this.send({ t: 'host' });
    const m = await this.waitFor('room');
    this.role = 'host';
    this.code = m.code;
    return m.code;
  }

  async join(addr, code) {
    await this.open(addr);
    this.send({ t: 'join', code: String(code || '').trim().toUpperCase() });
    await this.waitFor('joined');
    this.role = 'guest';
    this.code = code;
    this.peer = true;
  }

  send(obj) {
    if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(obj));
  }

  /** Message pour l'autre joueur (relayé par le serveur). */
  toPeer(d) {
    this.send({ t: 'msg', d });
  }

  onMessage(m) {
    const h = this.handlers[m.t];
    if (h) {
      h(m);
      return;
    }
    const g = this.game;
    switch (m.t) {
      case 'peer-joined':
        this.peer = true;
        g.onPeerJoined();
        break;
      case 'peer-left':
        this.peer = false;
        g.onPeerLeft();
        break;
      case 'msg':
        g.onPeerMessage(m.d);
        break;
      default:
        break;
    }
  }

  close() {
    const ws = this.ws;
    this.role = null;
    this.peer = false;
    this.ws = null;
    if (ws) {
      ws.onclose = null;
      try {
        ws.close();
      } catch (e) {
        /* déjà fermé */
      }
    }
  }
}

// ==================================================================== réplication de la scène
export class Replica {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.mats = [];
    this.events = [];
    this.snapT = 0;
    this.inputT = 0;
    this.bubbles = new Map();
    this.remote = null;
    this.seen = { jump: 0, interact: 0, skip: 0 };
    this.counts = { jump: 0, interact: 0, skip: 0 };
  }

  /** Liste ordonnée des objets à synchroniser (identique chez l'hôte et l'invité). */
  build() {
    const list = [];
    const visit = (o) => {
      if (o.userData.noSync) return;
      list.push(o);
      if (o.userData.rigIdx !== undefined) return; // un personnage s'anime à partir de son état
      for (const c of o.children) visit(c);
    };
    for (const c of this.game.scene.children) visit(c);
    this.list = list;
    const seen = new Set();
    this.mats = [];
    for (const o of list) {
      if (!o.isMesh && !o.isSprite) continue;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (m && !seen.has(m)) {
          seen.add(m);
          this.mats.push(m);
        }
      }
    }
    this.N = 12;
    this.last = new Float32Array(list.length * this.N);
    this.base = new Float32Array(list.length * this.N);
    for (let i = 0; i < list.length; i++) this.capture(i, this.base);
    this.last.set(this.base);
    this.matLast = this.mats.map((m) => this.matState(m));
    this.matBase = this.matLast.map((s) => s.slice());
    this.rigLast = [];
    this.sig = `${list.length}/${this.mats.length}/${CharacterRig.all.length}`;
    // cibles d'interpolation (invité)
    this.target = new Array(list.length).fill(null);
    this.moving = new Set();
  }

  capture(i, arr) {
    const o = this.list[i];
    const k = i * this.N;
    const p = o.position, q = o.quaternion, s = o.scale;
    arr[k] = p.x; arr[k + 1] = p.y; arr[k + 2] = p.z;
    arr[k + 3] = q.x; arr[k + 4] = q.y; arr[k + 5] = q.z; arr[k + 6] = q.w;
    arr[k + 7] = s.x; arr[k + 8] = s.y; arr[k + 9] = s.z;
    arr[k + 10] = o.visible ? 1 : 0;
    arr[k + 11] = o.isLight ? o.intensity : 0;
  }

  matState(m) {
    return [m.color ? m.color.getHex() : 0, m.emissive ? m.emissive.getHex() : 0, R(m.emissiveIntensity ?? 0), R(m.opacity ?? 1)];
  }

  /** Invité : remet chaque objet synchronisé dans son état de départ (avant une nouvelle connexion). */
  restoreBase() {
    const b = this.base;
    for (let i = 0; i < this.list.length; i++) {
      const o = this.list[i];
      const k = i * this.N;
      o.position.set(b[k], b[k + 1], b[k + 2]);
      o.quaternion.set(b[k + 3], b[k + 4], b[k + 5], b[k + 6]);
      o.scale.set(b[k + 7], b[k + 8], b[k + 9]);
      o.visible = b[k + 10] === 1;
      if (o.isLight) o.intensity = b[k + 11];
    }
    this.mats.forEach((m, i) => {
      const [c, e, ei, op] = this.matBase[i];
      if (m.color) m.color.setHex(c);
      if (m.emissive) m.emissive.setHex(e);
      if (m.emissiveIntensity !== undefined) m.emissiveIntensity = ei;
      m.opacity = op;
    });
    this.moving.clear();
    this.counts = { jump: 0, interact: 0, skip: 0 };
    this.lastIn = null;
    this.dialogLine = null;
    this.hostState = null;
    this.vic = null;
    this.gotFirst = false;
  }

  /** Repart de l'état de départ : le prochain instantané enverra tout ce qui a changé depuis. */
  resetBaseline() {
    this.last.set(this.base);
    this.matLast = this.matBase.map((s) => s.slice());
    this.rigLast = [];
    this.lastHud = null;
    this.lastSide = null;
    this.lastBoss = undefined;
    this.lastDialog = undefined;
    this.lastVic = null;
    this.sentZone = null;
  }

  // ------------------------------------------------------------------ hôte
  /** Intercepte interface, sons et effets pour les rejouer chez l'invité. */
  installHooks() {
    if (this.hooked) return;
    this.hooked = true;
    const g = this.game;
    const rec = (kind, name, args) => {
      if (!g.net.peer || g.net.role !== 'host') return;
      this.events.push([kind, name, args.map(enc)]);
      if (this.events.length > 300) this.events.shift();
    };
    for (const n of ['banner', 'toast', 'floatText', 'comic', 'zoneCard', 'fade']) {
      const f = g.ui[n].bind(g.ui);
      g.ui[n] = (...a) => {
        rec('u', n, a);
        return f(...a);
      };
    }
    const bub = g.ui.bubble.bind(g.ui);
    g.ui.bubble = (key, anchor, text, who, dur = 3) => {
      this.bubbles.set(key, { anchor, text, who, until: performance.now() + dur * 1000, id: Math.random() });
      return bub(key, anchor, text, who, dur);
    };
    const play = g.audio.play.bind(g.audio);
    g.audio.play = (name, opt = {}) => {
      if (name !== 'step') rec('a', name, [opt]);
      return play(name, opt);
    };
    for (const n of ['explosion', 'sparkleBurst', 'snowPuff', 'jamSplash', 'firework', 'disco', 'dust']) {
      const f = g.effects[n].bind(g.effects);
      g.effects[n] = (...a) => {
        rec('e', n, a);
        return f(...a);
      };
    }
  }

  /** Commandes de l'invité, transformées en entrées du joueur 2. */
  applyRemoteInput(inp) {
    const r = this.remote;
    const s = inp.players[2];
    if (!r) {
      Object.assign(s, { x: 0, y: 0, run: false, jumpHeld: false, jumpPressed: false, interactHeld: false, interactPressed: false, cam: 0 });
      return;
    }
    s.x = r.x;
    s.y = r.y;
    s.run = !!r.run;
    s.jumpHeld = !!r.jh;
    s.interactHeld = !!r.ih;
    s.jumpPressed = r.jn > this.seen.jump;
    s.interactPressed = r.in > this.seen.interact;
    s.cam = 0;
    s.source = r.src || 'keyboard';
    this.seen.jump = r.jn;
    this.seen.interact = r.in;
    if (r.sk > this.seen.skip) inp.skipPressed = true;
    this.seen.skip = r.sk;
  }

  hostTick(dt) {
    const g = this.game;
    if (!g.net.peer) return;
    this.snapT += dt;
    if (this.snapT < SNAP_DT) return;
    this.snapT = 0;
    g.net.toPeer(this.snapshot());
  }

  snapshot() {
    const g = this.game;
    const snap = { t: 'snap', st: g.state, zone: g.zones.current, pw: R(g.world.power), lit: R(g.world.tree.lit || 0), ph: g.missions.phase, dk: R(g.world.darkness) };
    // objets
    const o = [];
    const tmp = new Float32Array(this.N);
    for (let i = 0; i < this.list.length; i++) {
      const obj = this.list[i];
      const k = i * this.N;
      const p = obj.position, q = obj.quaternion, sc = obj.scale;
      tmp[0] = p.x; tmp[1] = p.y; tmp[2] = p.z; tmp[3] = q.x; tmp[4] = q.y; tmp[5] = q.z; tmp[6] = q.w;
      tmp[7] = sc.x; tmp[8] = sc.y; tmp[9] = sc.z; tmp[10] = obj.visible ? 1 : 0; tmp[11] = obj.isLight ? obj.intensity : 0;
      let ch = false;
      for (let j = 0; j < this.N; j++) {
        if (Math.abs(tmp[j] - this.last[k + j]) > 0.002) {
          ch = true;
          break;
        }
      }
      if (!ch) continue;
      for (let j = 0; j < this.N; j++) this.last[k + j] = tmp[j];
      o.push(i, R(tmp[0]), R(tmp[1]), R(tmp[2]), R(tmp[3]), R(tmp[4]), R(tmp[5]), R(tmp[6]), R(tmp[7]), R(tmp[8]), R(tmp[9]), tmp[10], R(tmp[11]));
    }
    if (o.length) snap.o = o;
    // matériaux
    const mt = [];
    for (let i = 0; i < this.mats.length; i++) {
      const s = this.matState(this.mats[i]);
      const l = this.matLast[i];
      if (s[0] !== l[0] || s[1] !== l[1] || s[2] !== l[2] || s[3] !== l[3]) {
        this.matLast[i] = s;
        mt.push(i, ...s);
      }
    }
    if (mt.length) snap.m = mt;
    // personnages non joueurs (Père Noël, PNJ, Yéti…)
    const rg = [];
    const playerRigs = new Set(g.players.map((p) => p.rig));
    CharacterRig.all.forEach((r, i) => {
      if (playerRigs.has(r) || !r.lastSt) return;
      const js = JSON.stringify(r.lastSt);
      if (js !== this.rigLast[i]) {
        this.rigLast[i] = js;
        rg.push([i, r.lastSt]);
      }
    });
    if (rg.length) snap.r = rg;
    // lutins
    snap.p = g.players.map((p) => ({
      x: R(p.pos.x), y: R(p.pos.y), z: R(p.pos.z), vx: R(p.vel.x), vy: R(p.vel.y), vz: R(p.vel.z), f: R(p.facing), g: p.grounded ? 1 : 0, s: p.surface,
      c: p.carrying ? (p.carrying.kind === 'crate' ? 'k' + g.crates.indexOf(p.carrying) : 'o' + g.ornaments.indexOf(p.carrying)) : null,
      a: p.action, at: R(p.actionT || 0), ad: R(p.actionDur || 0), v: p.victory ? 1 : 0, sn: R(p.stun), sq: R(p.squashT || 0), gl: R(p.glued || 0),
      bl: R(p.blasted || 0), so: R(p.sooty || 0), ch: R(p.charging ?? -1), sh: p.shiver ? 1 : 0, m: p.mount ? 1 : 0, i: R(p.idleT || 0), gc: R(p.giantContactT || 0),
      md: [R(p.moveDir.x), R(p.moveDir.z)], pu: p.pushingCrate ? 1 : 0,
    }));
    // interface
    if (g.state === 'playing' || g.state === 'paused') {
      const hud = g.ui.computeHud(g);
      const js = JSON.stringify(hud);
      if (js !== this.lastHud) {
        this.lastHud = js;
        snap.h = hud;
      }
    }
    snap.mk = (g.ui.markerList || []).map((m) => [R(m.pos.x), R(m.pos.y), R(m.pos.z), m.label, m.color]);
    const ctl = !g.dialog && !g.finale && g.state === 'playing';
    snap.pr = g.players.map((p) => {
      const a = ctl ? g.interactions.actions[p.id] : null;
      return a ? [a.label, a.type === 'hint' ? 1 : 0] : null;
    });
    const now = performance.now();
    const bb = [];
    for (const [key, b] of this.bubbles) {
      if (now > b.until) {
        this.bubbles.delete(key);
        continue;
      }
      const pos = b.anchor();
      bb.push([key, R(pos.x), R(pos.y), R(pos.z), b.text, b.who, R((b.until - now) / 1000), b.id]);
    }
    snap.b = bb;
    const d = g.dialog && g.dialog.lines[g.dialog.i];
    const dj = d ? `${g.dialog.i}|${d.who}|${d.text}` : '';
    if (dj !== this.lastDialog) {
      this.lastDialog = dj;
      snap.dl = d ? { who: d.who, text: d.text } : null;
    }
    snap.cine = !!g.dialog || !!g.finale;
    if (g.cam.shot || g.cam.ret || g.state === 'title' || g.state === 'end') {
      const c = g.camera;
      const l = g.cam.look;
      snap.sh = [R(c.position.x), R(c.position.y), R(c.position.z), R(l.x), R(l.y), R(l.z), R(c.fov)];
    }
    const sq = JSON.stringify(g.side.trackerLines ? (g.zones.current === 'village' && g.missions.phase !== 'final' ? g.side.trackerLines() : []) : []);
    if (sq !== this.lastSide) {
      this.lastSide = sq;
      snap.sq = JSON.parse(sq);
    }
    const boss = g.ui._boss || null;
    if (boss !== this.lastBoss) {
      this.lastBoss = boss;
      snap.bo = boss ? JSON.parse(boss) : null;
    }
    snap.wn = g.ui.warningText || null;
    if (g.state === 'end') {
      const vic = ['.v-stats', '.v-stats.row2', '.v-awards'].map((s) => (document.querySelector(s) || {}).innerHTML || '').join('§');
      if (vic !== this.lastVic) {
        this.lastVic = vic;
        snap.vic = vic;
      }
    }
    snap.mu = g.audio.songName || null;
    if (this.events.length) {
      snap.ev = this.events;
      this.events = [];
    }
    return snap;
  }

  // ------------------------------------------------------------------ invité
  /** Commandes locales de l'invité, envoyées à l'hôte. */
  guestInput(dt) {
    const g = this.game;
    const s = g.input.players[2];
    if (s.jumpPressed) this.counts.jump++;
    if (s.interactPressed) this.counts.interact++;
    if (g.input.skipPressed && g.guestDialog) this.counts.skip++;
    this.inputT += dt;
    const msg = { t: 'in', x: R(s.x), y: R(s.y), run: s.run ? 1 : 0, jh: s.jumpHeld ? 1 : 0, ih: s.interactHeld ? 1 : 0, jn: this.counts.jump, in: this.counts.interact, sk: this.counts.skip, yaw: R(g.cam.yaw), mo: g.cam.mouseT > 0 ? 1 : 0, src: s.source };
    const js = JSON.stringify(msg);
    if (js !== this.lastIn || this.inputT > 0.25) {
      if (this.inputT < INPUT_DT && js === this.lastIn) return;
      this.inputT = 0;
      this.lastIn = js;
      g.net.toPeer(msg);
    }
  }

  applySnap(s) {
    const g = this.game;
    this.hostState = s.st;
    if (s.zone && s.zone !== g.zones.current) g.zones.apply(s.zone);
    g.world.power = s.pw;
    if (Math.abs((g.world.tree.lit || 0) - s.lit) > 0.001) g.world.tree.setLit(s.lit);
    g.missions.phase = s.ph;
    const first = !this.gotFirst;
    this.gotFirst = true;
    if (s.o) {
      const o = s.o;
      for (let k = 0; k < o.length; k += 13) {
        const i = o[k];
        const obj = this.list[i];
        if (!obj) continue;
        const t = this.target[i] || (this.target[i] = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() });
        t.p.set(o[k + 1], o[k + 2], o[k + 3]);
        t.q.set(o[k + 4], o[k + 5], o[k + 6], o[k + 7]);
        t.s.set(o[k + 8], o[k + 9], o[k + 10]);
        const vis = o[k + 11] === 1;
        const jump = first || !obj.visible || !vis || obj.position.distanceToSquared(t.p) > 36;
        obj.visible = vis;
        if (obj.isLight) obj.intensity = o[k + 12];
        if (jump) {
          obj.position.copy(t.p);
          obj.quaternion.copy(t.q);
          obj.scale.copy(t.s);
          this.moving.delete(i);
        } else this.moving.add(i);
      }
    }
    if (s.m) {
      const m = s.m;
      for (let k = 0; k < m.length; k += 5) {
        const mat = this.mats[m[k]];
        if (!mat) continue;
        if (mat.color) mat.color.setHex(m[k + 1]);
        if (mat.emissive) mat.emissive.setHex(m[k + 2]);
        if (mat.emissiveIntensity !== undefined) mat.emissiveIntensity = m[k + 3];
        mat.opacity = m[k + 4];
      }
    }
    if (s.r) for (const [i, st] of s.r) if (CharacterRig.all[i]) CharacterRig.all[i].netSt = st;
    this.players = s.p;
    if (s.h) this.hud = s.h;
    this.markers = s.mk;
    this.prompts = s.pr;
    this.applyBubbles(s.b || []);
    if (s.dl !== undefined) this.dialogLine = s.dl;
    this.cine = s.cine;
    this.shot = s.sh || null;
    if (s.sq) g.ui.updateSideQuests(s.sq);
    if (s.bo !== undefined) g.ui.setBoss(s.bo);
    this.warning = s.wn;
    if (s.vic) this.vic = s.vic;
    if (s.mu && s.mu !== g.audio.songName) g.audio.playMusic(s.mu);
    if (s.ev) for (const ev of s.ev) this.replay(ev);
  }

  applyBubbles(list) {
    const g = this.game;
    this.bubblePos = this.bubblePos || new Map();
    for (const [key, x, y, z, text, who, rem, id] of list) {
      let bp = this.bubblePos.get(key);
      if (!bp || bp.id !== id) {
        bp = { id, pos: new THREE.Vector3(x, y, z) };
        this.bubblePos.set(key, bp);
        const pos = bp.pos;
        g.ui.bubble(key, () => pos, text, who, rem);
      } else bp.pos.set(x, y, z);
    }
  }

  replay([kind, name, args]) {
    const g = this.game;
    const a = args.map(dec);
    try {
      if (kind === 'u' && g.ui[name]) g.ui[name](...a);
      else if (kind === 'a') g.audio.play(name, a[0] || {});
      else if (kind === 'e' && g.effects[name]) g.effects[name](...a);
    } catch (e) {
      /* un effet raté n'arrête pas la partie */
    }
  }

  /** Lissage des objets entre deux instantanés + mise à jour des lutins. */
  guestUpdate(dt) {
    const g = this.game;
    const k = 1 - Math.exp(-16 * dt);
    for (const i of this.moving) {
      const o = this.list[i];
      const t = this.target[i];
      o.position.lerp(t.p, k);
      o.quaternion.slerp(t.q, k);
      o.scale.lerp(t.s, k);
      if (o.position.distanceToSquared(t.p) < 1e-6) {
        o.position.copy(t.p);
        o.quaternion.copy(t.q);
        o.scale.copy(t.s);
        this.moving.delete(i);
      }
    }
    if (this.players) {
      g.players.forEach((p, idx) => {
        const s = this.players[idx];
        if (!s) return;
        const tgt = new THREE.Vector3(s.x, s.y, s.z);
        if (p.pos.distanceToSquared(tgt) > 25 || !this.placedOnce) p.pos.copy(tgt);
        else p.pos.lerp(tgt, 1 - Math.exp(-18 * dt));
        p.vel.set(s.vx, s.vy, s.vz);
        p.prevPos.set(p.pos.x - s.vx * g.fixedStep, p.pos.y, p.pos.z - s.vz * g.fixedStep);
        p.facing = s.f;
        p.grounded = !!s.g;
        p.surface = s.s;
        p.carrying = s.c ? (s.c[0] === 'k' ? g.crates[+s.c.slice(1)] : g.ornaments[+s.c.slice(1)]) || null : null;
        p.action = s.a;
        p.actionT = s.at;
        p.actionDur = s.ad;
        p.victory = !!s.v;
        p.stun = s.sn;
        p.squashT = s.sq;
        p.glued = s.gl;
        p.blasted = s.bl;
        p.sooty = s.so;
        p.charging = s.ch;
        p.shiver = !!s.sh;
        p.mount = s.m ? () => p.pos : null;
        p.giantContactT = s.gc;
        p.moveDir.set(s.md[0], 0, s.md[1]);
        p.pushingCrate = s.pu ? {} : null;
        p.update(dt);
        p.idleT = s.i;
      });
      this.placedOnce = true;
    }
    const playerRigs = new Set(g.players.map((p) => p.rig));
    for (const r of CharacterRig.all) if (!playerRigs.has(r) && r.netSt) r.update(dt, r.netSt);
  }
}

// ------------------------------------------------------------------ (dé)codage des arguments
function enc(v) {
  if (v && v.isVector3) return { $v: [R(v.x), R(v.y), R(v.z)] };
  if (v && v.isColor) return v.getHex();
  if (typeof v === 'function') return null;
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const out = {};
    for (const [k, x] of Object.entries(v)) if (typeof x !== 'function' && !(x && x.isObject3D)) out[k] = enc(x);
    return out;
  }
  return v;
}

function dec(v) {
  if (v && typeof v === 'object' && v.$v) return new THREE.Vector3(v.$v[0], v.$v[1], v.$v[2]);
  return v;
}

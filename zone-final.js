// FINAL : LE GRAND SAPIN. Retour au village, de nuit, avec le Yéti (devenu gentil).
//  1. Raccrocher au sapin toutes les boules rapportées dans la hotte.
//  2. Rétablir le courant : Gégé enfonce le Grand Fusible dans l'armoire électrique,
//     Dédé saute rebrancher le câble en haut du poteau.
//  3. Le Grand Interrupteur : deux manettes de part et d'autre du sapin, à abaisser ensemble.
import * as THREE from 'three';
import { Ornament } from './props.js';
import { MushroomButton, hdist } from './zone-kit.js';
import { buildYeti } from './characters3.js';
import { signTexture } from './textures.js';
import { mulberry32 } from './utils.js';

const POOL = 32;
const CAB = new THREE.Vector3(-7.2, 0, -6.4);
const POLE = new THREE.Vector3(7.4, 0, -6.6);
const PLUG_Y = 4.3;
const SACK = new THREE.Vector3(2.6, 0, 9.4);

export class FinalStage {
  constructor(game) {
    this.game = game;
    this.group = new THREE.Group();
    this.group.name = 'final';
    this.active = false;
    this.npcs = {};
    this.pool = [];
  }

  build() {
    const g = this.game;
    const M = g.world.M;
    const grp = this.group;
    g.scene.add(grp);
    g.zones.villageObjs.push(grp);
    // armoire électrique
    const cab = new THREE.Group();
    cab.position.copy(CAB);
    cab.rotation.y = Math.atan2(-CAB.x, -CAB.z);
    grp.add(cab);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 0.8), new THREE.MeshStandardMaterial({ color: 0x9e9e9e, metalness: 0.5, roughness: 0.5 }));
    body.position.y = 1.1;
    body.castShadow = true;
    cab.add(body);
    const tex = signTexture(['⚡ E.D.S.G. ⚡', 'Électricité De St-Grelottin'], { w: 512, h: 200, bg: '#ffc400', fg: '#1b1b1b', accent: '#1b1b1b' });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.46), new THREE.MeshStandardMaterial({ map: tex }));
    plate.position.set(0, 1.85, 0.41);
    cab.add(plate);
    this.slotMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x000000 });
    const slot = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.5, 0.1), this.slotMat);
    slot.position.set(0, 1.05, 0.41);
    cab.add(slot);
    this.fuseIn = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.1, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffb300, emissiveIntensity: 2 }));
    this.fuseIn.rotation.z = Math.PI / 2;
    this.fuseIn.position.set(0, 1.05, 0.48);
    this.fuseIn.visible = false;
    cab.add(this.fuseIn);
    g.physics.addBox(CAB.x - 0.9, 0, CAB.z - 0.9, CAB.x + 0.9, 2.2, CAB.z + 0.9, { surface: 'metal', name: 'cabinet' });
    // poteau électrique et câble pendant
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 6.2, 10), M.woodDark);
    pole.position.set(POLE.x, 3.1, POLE.z);
    pole.castShadow = true;
    grp.add(pole);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.16), M.woodDark);
    bar.position.set(POLE.x, 5.8, POLE.z);
    grp.add(bar);
    g.physics.addCylinder(POLE.x, POLE.z, 0.25, 0, 6.2, { noCam: true });
    this.plug = new THREE.Group();
    const plugBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.5, 0.36), new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.4 }));
    this.plug.add(plugBody);
    for (const sx of [-0.08, 0.08]) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 6), new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 1, roughness: 0.2 }));
      pin.position.set(sx, -0.33, 0);
      this.plug.add(pin);
    }
    grp.add(this.plug);
    this.socket = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.2), new THREE.MeshStandardMaterial({ color: 0xffc400, emissive: 0x332200 }));
    this.socket.position.set(POLE.x + 0.28, PLUG_Y, POLE.z + 0.2);
    grp.add(this.socket);
    this.cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 6), new THREE.MeshStandardMaterial({ color: 0x111111 }));
    grp.add(this.cable);
    this.spark = new THREE.PointLight(0x9fd8ff, 0, 5, 2);
    grp.add(this.spark);
    // le Grand Interrupteur : deux manettes de part et d'autre du sapin
    this.handles = [new THREE.Vector3(-7.6, 1.2, 3.4), new THREE.Vector3(7.6, 1.2, 3.4)].map((p) => {
      const b = new MushroomButton(g, p, grp, { hold: 1.3 });
      g.physics.addBox(p.x - 0.35, 0, p.z - 0.35, p.x + 0.35, 1.0, p.z + 0.35, { surface: 'metal', noCam: true });
      return b;
    });
    const sw = signTexture(['GRAND INTERRUPTEUR', 'Les deux en même temps'], { w: 512, h: 160, bg: '#b71c1c', fg: '#ffffff', accent: '#ffeb3b' });
    for (const h of this.handles) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.47), new THREE.MeshStandardMaterial({ map: sw, side: THREE.DoubleSide }));
      s.position.set(h.pos.x, 2.15, h.pos.z);
      s.rotation.y = Math.atan2(-h.pos.x, 0) * 0 + (h.pos.x < 0 ? Math.PI / 2 : -Math.PI / 2) * 0;
      grp.add(s);
    }
    // la hotte du Père Noël
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 14), new THREE.MeshStandardMaterial({ color: 0x8d1b1b, roughness: 0.85 }));
    sack.scale.set(1, 1.15, 1);
    sack.position.set(SACK.x, 0.85, SACK.z);
    sack.castShadow = true;
    grp.add(sack);
    this.sack = sack;
    // le Yéti, devenu gentil
    const rig = buildYeti();
    rig.root.position.set(-3.8, 0, 9.6);
    rig.root.rotation.y = Math.PI * 0.85;
    rig.root.visible = false;
    grp.add(rig.root);
    this.npcs.yeti2 = { id: 'yeti', rig, root: rig.root, pos: new THREE.Vector3(-3.8, 0, 9.6), facing: Math.PI * 0.85, baseFacing: Math.PI * 0.85, height: 4.4, talkRadius: 3.4, snowman: true, zoneNpc: true, lines: YETI_FINAL };
    this.yetiCol = g.physics.addCylinder(-3.8, 9.6, 1.3, 0, 4.5, { noCam: true, name: 'yeti' });
    this.yetiCol.enabled = false;
    // boules de la hotte
    const rnd = mulberry32(99);
    for (let i = 0; i < POOL; i++) {
      const o = new Ornament(g, i % 5 === 4 ? 'gold' : 'red', new THREE.Vector3(SACK.x + (rnd() - 0.5) * 2, 0.4, SACK.z + (rnd() - 0.5) * 2), { state: 'gone', saveId: 'hotte' + i });
      o.despawn();
      o.finalBall = true;
      this.pool.push(o);
      g.ornaments.push(o);
      g.physics.spheres.push(o);
    }
    this.reset();
  }

  reset() {
    this.active = false;
    this.step = 'intro';
    this.hung = 0;
    this.total = 0;
    this.fuseIn.visible = false;
    this.plugged = false;
    this.handles.forEach((h) => h.reset());
    this.done = false;
    this.npcs.yeti2.rig.root.visible = false;
    if (this.yetiCol) this.yetiCol.enabled = false;
    for (const o of this.pool) {
      o.initialState = 'gone';
      o.despawn();
    }
    this.sack.visible = false;
  }

  /** Lance la séquence finale (appelé après le retour au village). */
  async start(fromSave) {
    const g = this.game;
    this.active = true;
    g.ui.zoneCard('FINAL', 'Le Grand Sapin', '23 h 41 · dix-neuf minutes avant minuit');
    this.npcs.yeti2.rig.root.visible = true;
    this.yetiCol.enabled = true;
    this.sack.visible = true;
    const run = g.runId;
    if (!fromSave) {
      await g.wait(0.6);
      if (run !== g.runId) return;
      await g.playScript('finalIntro');
      if (run !== g.runId) return;
    }
    if (this.step === 'intro') this.step = 'hang';
    if (this.step === 'hang') this.spill();
    g.ui.banner('FINAL · LE GRAND SAPIN', this.step === 'hang' ? `Raccrochez les ${this.total} boules de la hotte !` : 'Rétablissez le courant !');
    g.audio.play('objective');
    g.missions.save();
  }

  /** La hotte se renverse : les boules roulent autour du sapin. */
  spill() {
    const g = this.game;
    const z = g.zones;
    const hungNow = this.pool.filter((o) => o.state === 'hung');
    this.hung = hungNow.length;
    const total = Math.min(POOL, z.hotte.red + z.hotte.gold);
    const need = Math.max(0, total - this.hung);
    let needGold = Math.max(0, Math.min(z.hotte.gold - hungNow.filter((o) => o.type === 'gold').length, need));
    let needRed = need - needGold;
    const rnd = mulberry32(7);
    let launched = 0;
    const launch = (o) => {
      const a = rnd() * Math.PI * 2;
      const r = 4.8 + rnd() * 4;
      o.home.set(Math.cos(a) * r, 0.4, Math.sin(a) * r);
      o.initialState = 'free';
      o.spawn(new THREE.Vector3(SACK.x + (rnd() - 0.5), 1.6, SACK.z + (rnd() - 0.5)));
      o.vel.set((o.home.x - SACK.x) * 0.9, 4 + rnd() * 2, (o.home.z - SACK.z) * 0.9);
      launched++;
    };
    for (const o of this.pool) {
      if (o.state === 'hung') continue;
      o.despawn();
      if (o.type === 'gold' && needGold > 0) { needGold--; launch(o); }
      else if (o.type === 'red' && needRed > 0) { needRed--; launch(o); }
    }
    // pas assez de boules d'une couleur dans la réserve : on complète avec l'autre
    for (const o of this.pool) {
      if (needGold + needRed <= 0) break;
      if (o.state !== 'gone') continue;
      if (needGold > 0) needGold--;
      else needRed--;
      launch(o);
    }
    this.total = this.hung + launched;
    g.audio.play('gold');
    g.effects.sparkleBurst(SACK.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xffd34d, 50, 5);
  }

  onHang(o) {
    if (!o.finalBall) return;
    this.hung++;
    const g = this.game;
    if (this.step === 'hang' && this.hung >= this.total) {
      this.step = 'power';
      g.missions.save();
      const run = g.runId;
      g.wait(1.0).then(async () => {
        if (run !== g.runId) return;
        await g.playScript('finalPower');
        if (run !== g.runId) return;
        g.ui.banner('NOUVEL OBJECTIF', 'Rétablissez le courant du village');
        g.audio.play('objective');
      });
    }
  }

  objective() {
    switch (this.step) {
      case 'intro':
        return { title: 'Retour au village', desc: 'Il est 23 h 41. Le Père Noël fait les cent pas.', progress: 0, count: '' };
      case 'hang':
        return { title: 'Raccrochez les boules de la hotte', desc: 'Ramassez-les autour du sapin et accrochez-les (ou lancez-les dedans).', progress: this.total ? this.hung / this.total : 1, count: `${this.hung} / ${this.total} boules` };
      case 'power':
        return { title: 'Rétablissez le courant', desc: 'Gégé : le Grand Fusible dans l\'armoire. Dédé : le câble en haut du poteau.', progress: ((this.fuseIn.visible ? 1 : 0) + (this.plugged ? 1 : 0)) / 2, count: `Fusible ${this.fuseIn.visible ? '✔' : '✘'} · Câble ${this.plugged ? '✔' : '✘'}` };
      case 'switch': {
        const a = this.handles[0].active, b = this.handles[1].active;
        return { title: 'LE GRAND INTERRUPTEUR', desc: 'Une manette chacun, de chaque côté du sapin, EN MÊME TEMPS !', progress: (a ? 0.5 : 0) + (b ? 0.5 : 0), count: `Gauche ${a ? '✔' : '✘'} · Droite ${b ? '✔' : '✘'}` };
      }
      default:
        return { title: 'Noël est sauvé !', desc: 'Pour de vrai, cette fois.', progress: 1, count: '' };
    }
  }

  markers() {
    const g = this.game;
    const out = [];
    if (this.step === 'hang') {
      const carrying = g.players.some((p) => p.carrying && p.carrying.kind === 'ornament');
      if (carrying) out.push({ pos: new THREE.Vector3(0, 7, 0), label: 'Grand Sapin', color: '#ffd34d' });
      else {
        const mid = g.midpoint();
        let best = null, bd = Infinity;
        for (const o of this.pool) {
          if (o.state !== 'free') continue;
          const d = o.pos.distanceToSquared(mid);
          if (d < bd) { bd = d; best = o; }
        }
        if (best) out.push({ pos: best.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), label: 'Boule', color: '#ff6b78' });
      }
    } else if (this.step === 'power') {
      if (!this.fuseIn.visible) out.push({ pos: CAB.clone().add(new THREE.Vector3(0, 3, 0)), label: 'Armoire (Gégé)', color: '#7ee08a' });
      if (!this.plugged) out.push({ pos: new THREE.Vector3(POLE.x, PLUG_Y + 1.2, POLE.z), label: 'Câble (Dédé)', color: '#ff8a65' });
    } else if (this.step === 'switch') {
      this.handles.forEach((h, i) => { if (!h.active) out.push({ pos: h.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), label: i ? 'Manette droite' : 'Manette gauche', color: '#ffd34d' }); });
    }
    return out;
  }

  findActions(p, consider) {
    if (!this.active || p.carrying) return;
    if (this.step === 'power' || this.step === 'hang') {
      if (!this.fuseIn.visible) {
        const d = hdist(p, CAB);
        if (d < 2.0) {
          if (this.step === 'hang') consider({ type: 'hint', label: 'D\'abord les boules, après l\'électricité' }, d, 1.5);
          else if (p.kind === 'gege') consider({ type: 'f-fuse', label: 'Enfoncer le Grand Fusible' }, d, 0.1);
          else consider({ type: 'denied', label: 'Enfoncer le fusible (il faut des gros bras)' }, d, 0.6);
        }
      }
      if (!this.plugged) {
        const d = hdist(p, POLE);
        if (d < 1.7) {
          const reach = p.pos.y + p.height + 0.15;
          if (this.step === 'hang') consider({ type: 'hint', label: 'D\'abord les boules, après l\'électricité' }, d, 1.5);
          else if (!p.grounded && Math.abs(reach - PLUG_Y) < 0.7) consider({ type: 'f-plug', label: 'Rebrancher le câble !' }, d, 0.1);
          else consider({ type: 'hint', label: p.kind === 'dede' ? 'Sautez pour attraper le câble' : 'Trop haut pour Gégé… Dédé ?' }, d, 1);
        }
      }
    }
    if (this.step === 'switch') {
      for (const h of this.handles) {
        const d = hdist(p, h.pos);
        if (d < 1.7) consider({ type: 'f-handle', h, label: 'Abaisser la manette !' }, d, 0.05);
      }
    }
    const y = this.npcs.yeti2;
    const dy = hdist(p, y.pos);
    if (dy < y.talkRadius) consider({ type: 'talk', npc: y, label: 'Parler au Yéti' }, dy, 0.7);
  }

  execute(p, a) {
    const g = this.game;
    switch (a.type) {
      case 'f-fuse':
        this.fuseIn.visible = true;
        this.slotMat.emissive.setHex(0xffb300);
        g.audio.play('switch');
        g.audio.play('liftCrate');
        p.startAction('pickup', 0.4);
        g.effects.sparkleBurst(CAB.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xffd34d, 30, 3);
        g.comic(CAB, 'CLAC !', '#ffd34d', 2.2);
        g.bark(p, 'fuseIn', 1, true);
        this.checkPower();
        return true;
      case 'f-plug':
        this.plugged = true;
        g.audio.play('switch');
        g.audio.play('zap');
        g.comic(new THREE.Vector3(POLE.x, PLUG_Y, POLE.z), 'BZZZT !', '#9fe0ff', 0.5);
        p.startAction('pickup', 0.25);
        g.effects.sparkleBurst(new THREE.Vector3(POLE.x + 0.3, PLUG_Y, POLE.z + 0.2), 0x9fd8ff, 30, 3);
        g.bark(p, 'plugIn', 1, true);
        this.checkPower();
        return true;
      case 'f-handle':
        a.h.press();
        g.audio.play('lever');
        p.startAction('pickup', 0.3);
        this.checkSwitch(p);
        return true;
      default:
        return false;
    }
  }

  checkPower() {
    const g = this.game;
    if (this.step !== 'power' || !this.fuseIn.visible || !this.plugged) return;
    this.step = 'switch';
    g.missions.save();
    g.ui.banner('LE COURANT ARRIVE…', 'Plus qu\'à abaisser le Grand Interrupteur, à deux !');
    g.audio.play('objective');
  }

  checkSwitch(p) {
    const g = this.game;
    if (this.step !== 'switch') return;
    if (this.handles.every((h) => h.active)) {
      this.step = 'done';
      this.handles.forEach((h) => { h.locked = true; });
      g.startFinale('final');
    } else if (g.cooldown('switchAlone', 3)) {
      g.npcSay(g.world.npcs.santa, g.picker.pick('switchAlone', ['ENSEMBLE ! Comme pour les cadeaux : on donne et on reçoit !', 'Les deux manettes, en même temps ! Je vous paie pas à la manette !', 'Un, deux, trois… ENSEMBLE !']), p, 3);
    }
  }

  update(dt) {
    const g = this.game;
    for (const h of this.handles) h.update(dt);
    if (this.step === 'switch' && this.handles.some((h) => h.active)) this.checkSwitch(null);
    // câble : pendouille, puis branché
    const top = new THREE.Vector3(POLE.x + 1.0, 5.75, POLE.z);
    const t = g.time;
    const end = this.plugged ? new THREE.Vector3(POLE.x + 0.28, PLUG_Y + 0.3, POLE.z + 0.2) : new THREE.Vector3(POLE.x + 1.0 + Math.sin(t * 1.3) * 0.25, PLUG_Y - 0.1, POLE.z + Math.cos(t * 1.1) * 0.25);
    this.plug.position.copy(end);
    const mid = top.clone().add(end).multiplyScalar(0.5);
    const len = top.distanceTo(end);
    this.cable.position.copy(mid);
    this.cable.scale.y = len;
    this.cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(end).normalize());
    this.spark.position.copy(end);
    this.spark.intensity = !this.plugged && this.active && Math.random() < 0.15 ? 6 : 0;
    const y = this.npcs.yeti2;
    if (y.rig.root.visible) {
      y.rig.update(dt, { grounded: true, speed: 0, pose: 'drink', wave: Math.sin(t * 0.4) > 0.9 });
      g.zones.turnNpcs({ y }, dt);
    }
  }

  serialize() {
    return { step: this.step, hung: this.hung, fuse: this.fuseIn.visible, plugged: this.plugged };
  }

  load(d) {
    this.step = d.step || 'intro';
    if (this.step === 'done') this.step = 'switch';
    this.hung = 0;
    this.fuseIn.visible = !!d.fuse;
    this.plugged = !!d.plugged;
    if (this.fuseIn.visible) this.slotMat.emissive.setHex(0xffb300);
  }
}

const YETI_FINAL = [
  'Désolé pour les boules. Ma grotte était tellement triste… et le chocolat rend un peu kleptomane.',
  'Gégé, Dédé… vous lancez fort, pour des petits verts. Respect.',
  'Après Noël, je me mets à la tisane. Promis. Enfin, peut-être.',
  'Le Père Noël m\'a proposé un CDI de déneigeur. Avec chocolat à volonté.',
];

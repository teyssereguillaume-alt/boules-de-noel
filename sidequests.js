// Missions secondaires et énigmes de l'étape 2.
//  1. Le défi de Tonton Jacky (pétanque)           → débloque les pétards
//  2. Le Belvédère gelé (mur de glace + pétard)    → sac du voleur, indice pour la zone 2
//  3. Les illuminations de la Mairie               → cloches + confiture, puis fusibles dans le noir
//  4. La grève des rennes (carotte de Kévin)       → boule dorée
//  5. Les nains de Mémé Ginette (objets cachés)    → 5 nains à retrouver
import * as THREE from 'three';
import { LAYOUT2 } from './world2.js';
import { BARKS } from './dialogues.js';

export const SIDE_QUESTS = [
  { id: 'jacky', title: 'Le défi de Tonton Jacky', color: '#1e88e5', short: 'J' },
  { id: 'belvedere', title: 'Le Belvédère gelé', color: '#4fc3f7', short: 'B' },
  { id: 'mairie', title: 'Les illuminations de la Mairie', color: '#ffd34d', short: 'M' },
  { id: 'greve', title: 'La grève des rennes', color: '#a1887f', short: 'R' },
  { id: 'nains', title: 'Les nains de Mémé Ginette', color: '#e57373', short: 'N' },
];
const REWARD_POINTS = { jacky: 50, belvedere: 100, mairie: 150, greve: 50, nains: 100 };

const B = LAYOUT2.boulodrome;
const inTerrain = (p) => p.x > B.minX && p.x < B.maxX && p.z > B.minZ && p.z < B.maxZ;
const _v = new THREE.Vector3();

export class SideQuests {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.discovered = {};
    this.done = {};
    this.pet = { active: false, throws: 0, best: null, failT: 0 };
    this.remiseOpen = false;
    this.fusesOn = [false, false, false];
    this.illum = false;
    this.iceBroken = false;
    this.sackSearched = false;
    this.telescopeSeen = false;
    this.carrotTaken = false;
    this.gnomes = new Set();
    this.illumK = 0;
  }

  /** Remet les objets du monde dans l'état de départ (appelé par Game.resetAll). */
  resetWorld() {
    const w = this.game.world;
    w.iceWall.reset();
    for (const b of w.bells) b.reset();
    for (const f of w.fuses) f.reset();
    for (const gn of w.gnomes) gn.reset();
    w.remiseDoor.reset();
    w.illumMat.emissiveIntensity = 0;
    this.setMairieBulbs(0);
    this.setRudolphe(false);
    this.setKevinNose('carrot');
    this.game.disco.reset();
    w.discoChain.visible = true;
  }

  setMairieBulbs(k) {
    const w = this.game.world;
    const c = new THREE.Color();
    for (let i = 0; i < w.mairieBulbCols.length; i++) {
      if (k > 0) c.copy(w.mairieBulbCols[i]).multiplyScalar(2.8 * k);
      else c.setRGB(0.05, 0.05, 0.05);
      w.mairieBulbs.setColorAt(i, c);
    }
    w.mairieBulbs.instanceColor.needsUpdate = true;
  }

  setRudolphe(working) {
    const npc = this.game.world.npcs.rudolphe;
    npc.pose = working ? null : 'sign';
    const sign = npc.rig.hips.userData.sign;
    if (sign) sign.visible = !working;
  }

  setKevinNose(kind) {
    this.game.world.npcs.kevin.rig.setNose(kind);
  }

  // ---------------------------------------------------------------- découverte / réussite
  discover(id, silent = false) {
    if (this.discovered[id]) return;
    this.discovered[id] = true;
    const q = SIDE_QUESTS.find((s) => s.id === id);
    if (!silent) {
      this.game.ui.toast(`Nouvelle mission secondaire : ${q.title}`, 3200);
      this.game.audio.play('objective');
    }
    this.game.missions.save();
  }

  complete(id) {
    if (this.done[id]) return;
    this.discover(id, true);
    this.done[id] = true;
    const g = this.game;
    const q = SIDE_QUESTS.find((s) => s.id === id);
    const pts = REWARD_POINTS[id];
    g.missions.score[1] += pts / 2;
    g.missions.score[2] += pts / 2;
    g.ui.banner('MISSION SECONDAIRE RÉUSSIE', `${q.title} · +${pts} points`);
    g.audio.play('cheer');
    g.missions.save();
  }

  get doneCount() {
    return SIDE_QUESTS.filter((q) => this.done[q.id]).length;
  }

  // ---------------------------------------------------------------- textes du carnet
  stepText(id) {
    const g = this.game;
    switch (id) {
      case 'jacky':
        if (this.done.jacky) return 'Les pétards sont à vous (caisse près du boulodrome)';
        if (!this.pet.active) return 'Parlez à Tonton Jacky, au boulodrome';
        return `Pointez 2 boules à moins d'1 m du cochonnet · ${this.pet.best ?? 0}/2 · ${Math.max(0, 6 - this.pet.throws)} lancers`;
      case 'belvedere':
        if (this.done.belvedere) return 'Le voleur bosse pour l\'usine…';
        if (!this.iceBroken) return this.done.jacky ? 'Faites sauter le mur de glace avec un pétard' : 'Un mur de glace bloque l\'accès… il faudrait de quoi le faire sauter';
        return 'Fouillez le Belvédère';
      case 'mairie': {
        if (this.done.mairie) return 'La Mairie brille de mille feux';
        if (!this.remiseOpen) {
          const n = g.world.bells.filter((b) => b.active).length;
          return `Faites sonner les 3 cloches en même temps (confiture de Mémé) · ${n}/3`;
        }
        return `Réarmez les fusibles dans la remise (il fait noir…) · ${this.fusesOn.filter(Boolean).length}/3`;
      }
      case 'greve':
        if (this.done.greve) return 'Rudolphe a repris le travail';
        if (g.players.some((p) => p.carrying === g.carrot)) return 'Apportez la carotte à Rudolphe';
        return 'Trouvez une carotte pour Rudolphe (quelqu\'un en a une… au milieu de la figure)';
      case 'nains':
        if (this.done.nains) return 'Les 5 nains sont rentrés au bercail';
        return `Retrouvez les nains de jardin cachés · ${this.gnomes.size}/5`;
      default:
        return '';
    }
  }

  trackerLines() {
    return SIDE_QUESTS.filter((q) => this.discovered[q.id]).map((q) => ({ ...q, step: this.stepText(q.id), done: !!this.done[q.id] }));
  }

  // ---------------------------------------------------------------- dialogues spécifiques
  /** Texte personnalisé quand on parle à un PNJ (ou null pour les répliques normales). */
  talkOverride(npc, p) {
    const g = this.game;
    if (npc.id === 'jacky') {
      this.discover('jacky');
      if (this.done.jacky) return null;
      if (!this.pet.active) {
        this.startPetanque();
        return 'Salut les minots ! Un petit défi ? Pointez 2 boules à moins d\'un mètre du cochonnet et je vous file mes pétards. Les boules sont sur le râtelier. Maintenez la touche d\'action pour doser !';
      }
      return null;
    }
    if (npc.id === 'maire') {
      this.discover('mairie');
      return null;
    }
    if (npc.id === 'rudolphe') {
      this.discover('greve');
      return null;
    }
    if (npc.id === 'ginette') {
      this.discover('nains');
      if (this.gnomes.size > 0 && !this.done.nains) return `Vous avez retrouvé ${this.gnomes.size} de mes nains ! Il en manque ${5 - this.gnomes.size}. Ils me manquent, surtout Raymond.`;
      return null;
    }
    if (npc.id === 'kevin' && this.carrotTaken && !this.done.greve) return 'Rendez-moi mon nez ! Je sens plus rien… normal, j\'ai plus de nez.';
    if (npc.id === 'kevin' && this.done.greve) return 'Un poireau. On m\'a mis un POIREAU. Je vais porter plainte auprès du syndicat des bonshommes de neige.';
    return null;
  }

  // ---------------------------------------------------------------- pétanque
  startPetanque() {
    const g = this.game;
    this.pet.active = true;
    this.pet.throws = 0;
    this.pet.best = 0;
    for (const o of g.petanque) {
      if (!g.players.some((p) => p.carrying === o)) o.reset();
      o.inPlay = false;
    }
    g.missions.save();
  }

  onPetanqueThrow(o) {
    if (!this.pet.active || this.done.jacky) return;
    this.pet.throws++;
    o.inPlay = true;
    o.restT = 0;
  }

  updatePetanque(dt) {
    const g = this.game;
    const pet = this.pet;
    if (!pet.active || this.done.jacky) return;
    const [kx, kz] = B.cochonnet;
    let moving = false;
    let good = 0;
    for (const o of g.petanque) {
      if (o.state === 'carried') continue;
      const sp = o.vel.length();
      if (o.inPlay && o.state === 'free' && (sp > 0.08 || !o.supported)) moving = true;
      if (o.state === 'free' && o.supported && sp < 0.08) {
        if (o.inPlay && !o.judged) {
          o.judged = true;
          const d = Math.hypot(o.pos.x - kx, o.pos.z - kz);
          const jacky = g.world.npcs.jacky;
          let line;
          if (!inTerrain(o.pos)) line = this.pick('petanqueOut');
          else if (d < 1.0) line = this.pick('petanqueGood');
          else if (d < 2.0) line = this.pick('petanqueClose');
          else line = this.pick('petanqueFar');
          g.npcSay(jacky, `${line} (${d.toFixed(1)} m)`, null, 2.6);
          g.ui.floatText(o.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), `${d.toFixed(1)} m`, d < 1 ? '#7ee08a' : '#ffffff');
          if (d < 1.0 && inTerrain(o.pos)) g.audio.play('clack');
        }
        if (inTerrain(o.pos) && Math.hypot(o.pos.x - kx, o.pos.z - kz) < 1.0) good++;
      }
      if (o.state === 'free' && sp > 0.08) o.judged = false;
    }
    pet.best = good;
    if (good >= 2 && !moving) {
      this.winPetanque();
      return;
    }
    const carried = g.petanque.some((o) => o.state === 'carried');
    if (pet.throws >= 6 && !moving && !carried) {
      pet.failT += dt;
      if (pet.failT > 1.5) {
        pet.failT = 0;
        g.npcSay(g.world.npcs.jacky, this.pick('petanqueFail'), null, 3.2);
        g.audio.play('boo');
        this.startPetanque();
      }
    } else pet.failT = 0;
  }

  winPetanque() {
    const g = this.game;
    this.pet.active = false;
    this.complete('jacky');
    g.npcSay(g.world.npcs.jacky, 'Ah bah bravo ! Même moi en 87 je pointais pas comme ça. Tenez, mes pétards. Avec ça, vous faites sauter le mur de glace du Belvédère !', null, 6);
    this.discover('belvedere', true);
  }

  pick(key) {
    return this.game.picker.pick(key, BARKS[key]);
  }

  // ---------------------------------------------------------------- cloches & remise
  onBellHit(bell, o, thrower) {
    const g = this.game;
    this.discover('mairie', true);
    bell.ring();
    g.audio.play('bell', { pitch: [1, 1.26, 1.5][bell.index] });
    if (this.remiseOpen) return;
    bell.active = true;
    bell.stuck = o;
    g.bark(thrower, 'bellHit', 0.8);
    if (g.world.bells.every((b) => b.active)) this.openRemise();
    else g.ui.floatText(bell.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), `${g.world.bells.filter((b) => b.active).length}/3`, '#ffd34d');
  }

  onBellExpire(bell) {
    if (this.remiseOpen) return;
    bell.active = false;
    bell.stuck = null;
  }

  async openRemise() {
    const g = this.game;
    this.remiseOpen = true;
    for (const b of g.world.bells) { b.active = true; b.ring(); }
    g.world.remiseDoor.openGate();
    g.audio.play('gate');
    g.cam.addShake(0.25);
    g.missions.save();
    const run = g.runId;
    await g.wait(0.8);
    if (run !== g.runId || g.finale) return;
    await g.playScript('remiseOpen');
  }

  // ---------------------------------------------------------------- Belvédère
  onIceBroken() {
    this.iceBroken = true;
    this.discover('belvedere', true);
    const g = this.game;
    const p = g.players[Math.random() < 0.5 ? 0 : 1];
    g.bark(p, 'iceBroken', 1, true);
    g.missions.save();
  }

  // ---------------------------------------------------------------- actions
  lightNear(pos, r = 4.6) {
    const d = this.game.disco;
    if (!d || d.state === 'gone' || d.state === 'fixed') return false;
    return d.pos.distanceTo(pos) < r;
  }

  findActions(p, consider) {
    const g = this.game;
    const w = g.world;
    const flat = (a) => Math.hypot(a.x - p.pos.x, a.z - p.pos.z);
    // Distributeurs
    if (!p.carrying) {
      const dj = flat(w.jamPos);
      if (dj < 1.9) consider({ type: 'take', what: 'sticky', label: 'Prendre une boule de confiture' }, dj, 0.3);
      const dp = flat(w.petardCrate.pos);
      if (dp < 1.8) {
        if (this.done.jacky) consider({ type: 'take', what: 'explosive', label: 'Prendre un pétard (mèche allumée !)' }, dp, 0.3);
        else consider({ type: 'hint', label: 'La caisse de pétards de Jacky… gagnez son défi' }, dp, 1.5);
      }
    }
    // Fusibles
    if (this.remiseOpen && !this.done.mairie) {
      for (const f of w.fuses) {
        if (f.on) continue;
        const d = flat(f.pos);
        if (d > 1.6 || Math.abs(f.pos.y - p.pos.y - 1.0) > 1.4) continue;
        if (this.lightNear(f.pos)) consider({ type: 'fuse', fuse: f, label: 'Réarmer le fusible' }, d, 0.1);
        else consider({ type: 'hint', label: 'Trop noir : il faudrait de la lumière…' }, d, 1);
      }
    }
    // Nains de jardin
    for (const gn of w.gnomes) {
      if (gn.found) continue;
      const d = flat(gn.pos);
      if (d < 1.5 && Math.abs(gn.pos.y - p.pos.y) < 1.2) consider({ type: 'gnome', gnome: gn, label: 'Récupérer le nain de jardin' }, d, 0.2);
    }
    // Sac du voleur et longue-vue
    if (this.iceBroken || flat(w.sackPos) < 4) {
      const ds = flat(w.sackPos);
      if (ds < 1.8 && !this.sackSearched) consider({ type: 'sack', label: 'Fouiller le sac' }, ds, 0.2);
    }
    const dt = Math.hypot(w.telescopePos.x - p.pos.x, w.telescopePos.z - p.pos.z);
    if (dt < 1.6 && p.pos.y > 0.5) consider({ type: 'telescope', label: 'Regarder dans la longue-vue' }, dt, 0.2);
    // Carotte de Kévin
    const kevin = w.npcs.kevin;
    if (!p.carrying && this.discovered.greve && !this.carrotTaken && !this.done.greve) {
      const dk = flat(kevin.pos);
      if (dk < kevin.talkRadius) consider({ type: 'carrot', label: 'Emprunter la carotte de Kévin' }, dk, 0.1);
    }
    // Donner la carotte
    if (p.carrying === g.carrot) {
      const rd = w.npcs.rudolphe;
      const dr = flat(rd.pos);
      if (dr < 2.8) consider({ type: 'give', label: 'Donner la carotte à Rudolphe' }, dr, -1);
    }
  }

  execute(p, a) {
    const g = this.game;
    const w = g.world;
    switch (a.type) {
      case 'take':
        if (g.specials.take(p, a.what)) {
          p.startAction('pickup', 0.3);
          g.audio.play('pickup');
          g.bark(p, a.what === 'explosive' ? 'petardTake' : 'stickyTake', 0.8);
          if (a.what === 'sticky') this.discover('mairie', true);
        }
        return true;
      case 'fuse': {
        a.fuse.flip();
        p.startAction('pickup', 0.3);
        g.audio.play('switch');
        g.effects.sparkleBurst(a.fuse.pos, 0x7ee08a, 14, 2);
        const n = w.fuses.filter((f) => f.on).length;
        this.fusesOn = w.fuses.map((f) => f.on);
        g.ui.floatText(a.fuse.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), `${n}/3`, '#7ee08a');
        if (n === 3) this.lightUpMairie();
        else g.bark(p, 'fuseOn', 0.9);
        g.missions.save();
        return true;
      }
      case 'gnome': {
        a.gnome.collect();
        this.gnomes.add(a.gnome.id);
        this.discover('nains', true);
        g.audio.play('gold');
        g.effects.sparkleBurst(a.gnome.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), 0x9fe0ff, 20, 3);
        g.missions.score[p.id] += 20;
        g.ui.floatText(a.gnome.pos.clone().add(new THREE.Vector3(0, 1, 0)), `Nain ${this.gnomes.size}/5 · +20`, '#9fe0ff');
        if (this.gnomes.size >= 5) {
          this.complete('nains');
          g.bark(p, 'gnomesAll', 1, true);
        } else g.bark(p, 'gnome', 1, true);
        g.missions.save();
        return true;
      }
      case 'sack':
        this.sackSearched = true;
        p.startAction('pickup', 0.4);
        g.playScript('sack').then(() => this.complete('belvedere'));
        return true;
      case 'telescope':
        p.startAction('pickup', 0.3);
        if (!this.telescopeSeen) {
          this.telescopeSeen = true;
          g.missions.score[p.id] += 20;
        }
        g.playScript('telescope');
        return true;
      case 'carrot': {
        this.carrotTaken = true;
        this.setKevinNose('none');
        const hold = new THREE.Vector3();
        p.carrying = g.carrot;
        g.carrot.spawn(p.holdPoint(hold), 'carried');
        p.startAction('pickup', 0.3);
        g.audio.play('pickup');
        g.npcSay(w.npcs.kevin, this.pick('kevinNose'), p, 3);
        g.missions.save();
        return true;
      }
      case 'give':
        p.carrying = null;
        g.carrot.despawn();
        this.finishGreve(p);
        return true;
      default:
        return false;
    }
  }

  async finishGreve(p) {
    const g = this.game;
    this.setRudolphe(true);
    this.setKevinNose('leek');
    g.audio.play('reindeer');
    const reward = g.rewards.g5;
    if (reward.state === 'gone') reward.spawn(reward.home);
    this.complete('greve');
    await g.playScript('greveDone');
  }

  async lightUpMairie() {
    const g = this.game;
    this.illum = true;
    this.illumK = 0.001;
    const reward = g.rewards.g6;
    if (reward.state === 'gone') reward.spawn(reward.home);
    this.complete('mairie');
    const run = g.runId;
    await g.wait(0.6);
    if (run !== g.runId || g.finale) return;
    await g.playScript('illuminations');
  }

  // ---------------------------------------------------------------- boucle
  update(dt) {
    const g = this.game;
    const w = g.world;
    this.updatePetanque(dt);
    // découvertes par proximité
    const near = (pos, r) => g.players.some((p) => Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z) < r);
    if (!this.discovered.belvedere && near(w.iceWall.center, 10)) this.discover('belvedere');
    if (!this.discovered.mairie && near(w.jamPos, 4)) this.discover('mairie');
    // la carotte perdue revient sur le nez de Kévin
    if (this.carrotTaken && !this.done.greve && g.carrot.state === 'gone') {
      this.carrotTaken = false;
      this.setKevinNose('carrot');
      g.npcSay(w.npcs.kevin, 'Mon nez est revenu tout seul. C\'est beau, la magie de Noël.', null, 3);
    }
    // illuminations qui s'allument progressivement
    if (this.illum && this.illumK < 1) {
      this.illumK = Math.min(1, this.illumK + dt * 0.6);
      w.illumMat.emissiveIntensity = 2.8 * this.illumK;
      this.setMairieBulbs(this.illumK);
    }
    for (const b of w.bells) b.update(dt, g.time);
    for (const f of w.fuses) f.update(dt);
    for (const gn of w.gnomes) gn.update(dt, g.time);
    w.remiseDoor.update(dt);
    // la chaîne de la boule à facettes n'a plus de sens une fois la boule décrochée
    w.discoChain.visible = g.disco.state === 'fixed';
  }

  /** Repères contextuels pour les objets spéciaux. */
  markers() {
    const g = this.game;
    const w = g.world;
    const out = [];
    for (const p of g.players) {
      const c = p.carrying;
      if (!c || c.kind !== 'ornament') continue;
      if (c.type === 'sticky' && !this.remiseOpen) {
        for (const b of w.bells) if (!b.active) out.push({ pos: b.pos.clone().add(new THREE.Vector3(0, 1.1, 0)), label: 'Cloche', color: '#d36bff' });
      } else if (c.type === 'explosive' && !this.iceBroken && this.discovered.belvedere) {
        out.push({ pos: w.iceWall.center.clone().add(new THREE.Vector3(0, 2.8, 0)), label: 'Mur de glace', color: '#4fc3f7' });
      } else if (c.type === 'light' && this.remiseOpen && !this.done.mairie) {
        for (const f of w.fuses) if (!f.on) out.push({ pos: f.pos.clone().add(new THREE.Vector3(0, 0.7, 0)), label: 'Fusible', color: '#7ee08a' });
      } else if (c.type === 'carrot') {
        out.push({ pos: w.npcs.rudolphe.pos.clone().add(new THREE.Vector3(0, 2.8, 0)), label: 'Rudolphe', color: '#ffa040' });
      } else if (c.type === 'petanque') {
        const [kx, kz] = B.cochonnet;
        out.push({ pos: new THREE.Vector3(kx, 0.8, kz), label: 'Cochonnet', color: '#ffd34d' });
      }
    }
    return out.slice(0, 4);
  }

  // ---------------------------------------------------------------- sauvegarde
  serialize() {
    return {
      discovered: this.discovered,
      done: this.done,
      remiseOpen: this.remiseOpen,
      fusesOn: this.game.world.fuses.map((f) => f.on),
      illum: this.illum,
      iceBroken: this.iceBroken,
      sackSearched: this.sackSearched,
      telescopeSeen: this.telescopeSeen,
      gnomes: [...this.gnomes],
      rewards: Object.fromEntries(Object.entries(this.game.rewards).map(([k, o]) => [k, o.state !== 'gone'])),
    };
  }

  load(d) {
    if (!d) return;
    const g = this.game;
    const w = g.world;
    this.discovered = d.discovered || {};
    this.done = d.done || {};
    if (d.iceBroken) { this.iceBroken = true; w.iceWall.shatter(); }
    if (d.remiseOpen) {
      this.remiseOpen = true;
      w.remiseDoor.setOpenInstant();
      for (const b of w.bells) b.active = true;
    }
    (d.fusesOn || []).forEach((on, i) => { if (on) w.fuses[i].flip(); });
    this.fusesOn = w.fuses.map((f) => f.on);
    if (d.illum) {
      this.illum = true;
      this.illumK = 1;
      w.illumMat.emissiveIntensity = 2.8;
      this.setMairieBulbs(1);
    }
    this.sackSearched = !!d.sackSearched;
    this.telescopeSeen = !!d.telescopeSeen;
    for (const id of d.gnomes || []) {
      const gn = w.gnomes.find((x) => x.id === id);
      if (gn) { gn.collect(); this.gnomes.add(id); }
    }
    if (this.done.greve) {
      this.setRudolphe(true);
      this.setKevinNose('leek');
    }
    for (const [k, vis] of Object.entries(d.rewards || {})) {
      const o = g.rewards[k];
      if (o && vis && o.state === 'gone') o.spawn(o.home);
    }
  }
}

export { inTerrain };
export const _unused = _v;

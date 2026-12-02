// Gestion des zones de l'aventure (étape 3) : le village, l'usine du Père Noël et la montagne
// des cadeaux sont construits au chargement, chacun loin des autres ; une seule zone est
// active à la fois (visibilité, colliders, ambiance). Les transitions passent par un fondu au noir.
// La « hotte » mémorise les boules ramassées hors du village, à raccrocher au sapin pour la finale.
import * as THREE from 'three';
import { FactoryZone } from './zone-usine.js';
import { MountainZone } from './zone-montagne.js';
import { FinalStage } from './zone-final.js';
import { LAYOUT2 } from './world2.js';
import { dampAngle } from './utils.js';

export const ZONE_ORIGINS = {
  village: new THREE.Vector3(0, 0, 0),
  usine: new THREE.Vector3(600, 0, 0),
  montagne: new THREE.Vector3(-600, 0, 0),
};

const ENVS = {
  village: null, // valeurs d'origine du monde
  usine: { fog: [0x2c2433, 45, 170], hemi: [0xffd9b0, 0x3a2c36, 1.15], sun: [0xffc89a, 1.5], fill: [0x9fb0ff, 0.5], sky: 0.55 },
  montagne: { fog: [0x5d6ea6, 70, 320], hemi: [0xa8c0ff, 0x56607e, 1.45], sun: [0xcfe0ff, 2.0], fill: [0x8fa6ff, 0.55], sky: 1 },
};

export class Zones {
  constructor(game) {
    this.game = game;
    this.current = 'village';
    this.mods = {};
    this.villageObjs = [];
    this.hotte = this.freshHotte();
    this.travelling = false;
  }

  freshHotte() {
    return { red: 0, gold: 0, ids: [] };
  }
  get hotteCount() {
    return this.hotte.red + this.hotte.gold;
  }

  /** À appeler juste après la construction du village : tout ce qui a été ajouté lui appartient. */
  captureVillage(before) {
    const g = this.game;
    const w = g.world;
    const keep = new Set([w.skyGroup, w.hemi, w.sun, w.sun.target, w.fill]);
    const pools = new Set();
    for (const o of [...(g.explosives || []), ...(g.stickies || [])]) {
      pools.add(o.mesh);
      if (o.halo) pools.add(o.halo);
    }
    this.villageObjs = g.scene.children.filter((o) => !before.has(o) && !keep.has(o) && !pools.has(o));
    for (const o of [...(g.explosives || []), ...(g.stickies || [])]) o.zone = '*';
    const B = 47;
    this.village = { bounds: { x0: -B, x1: B, z0: -B, z1: B }, killY: -8 };
    const base = w.hemi;
    this.villageEnv = {
      fog: [g.scene.fog.color.getHex(), g.scene.fog.near, g.scene.fog.far],
      hemi: [base.color.getHex(), base.groundColor.getHex(), w.lightBase.hemi],
      sun: [w.sun.color.getHex(), w.lightBase.sun],
      fill: [w.fill.color.getHex(), w.lightBase.fill],
      sky: 1,
    };
    g.physics.saveZone('village');
  }

  async build(progress) {
    const g = this.game;
    progress(0.86, 'Graissage des tapis roulants de l\'usine…');
    this.mods.usine = new FactoryZone(g, ZONE_ORIGINS.usine);
    g.physics.startZone(0);
    this.mods.usine.build();
    g.physics.saveZone('usine');
    await new Promise((r) => requestAnimationFrame(r));
    progress(0.91, 'Empilement des cadeaux sur la montagne…');
    this.mods.montagne = new MountainZone(g, ZONE_ORIGINS.montagne);
    g.physics.startZone(-80);
    this.mods.montagne.build();
    g.physics.saveZone('montagne');
    g.physics.useZone('village');
    this.final = new FinalStage(g);
    this.final.build();
    this.apply('village');
  }

  get mod() {
    const ph = this.game.missions.phase;
    if (ph === 'final' || ph === 'finale') return this.final;
    return this.current === 'village' ? null : this.mods[this.current];
  }

  get info() {
    if (this.current === 'village') return this.village;
    return this.mods[this.current];
  }

  // ---------------------------------------------------------------- bascule
  apply(name) {
    const g = this.game;
    this.current = name;
    for (const o of this.villageObjs) o.visible = name === 'village';
    for (const [k, m] of Object.entries(this.mods)) m.group.visible = k === name;
    g.physics.useZone(name);
    const e = ENVS[name] || this.villageEnv;
    const w = g.world;
    g.scene.fog.color.setHex(e.fog[0]);
    g.scene.fog.near = e.fog[1];
    g.scene.fog.far = e.fog[2];
    w.hemi.color.setHex(e.hemi[0]);
    w.hemi.groundColor.setHex(e.hemi[1]);
    w.sun.color.setHex(e.sun[0]);
    w.fill.color.setHex(e.fill[0]);
    w.lightBase = { hemi: e.hemi[2], sun: e.sun[1], fill: e.fill[1] };
    g.effects.clear && g.effects.clear();
    g.audio.setZoneAmbience(name);
  }

  /** Change de zone avec un fondu au noir ; place les lutins au point d'arrivée. */
  async travel(name, spawn, yaw = 0, text = '') {
    const g = this.game;
    if (this.travelling) return;
    this.travelling = true;
    const run = g.runId;
    for (const p of g.players) p.frozen = true;
    g.ui.fade(true, text);
    await g.wait(0.7);
    if (run !== g.runId) { this.travelling = false; g.ui.fade(false); return; }
    this.apply(name);
    g.cam.setShot(null);
    g.cam.ret = null;
    this.placePlayers(spawn, yaw);
    await g.wait(0.5);
    g.ui.fade(false);
    for (const p of g.players) p.frozen = false;
    this.travelling = false;
  }

  /** Place les deux lutins côte à côte (spawn = Vector3 monde, yaw = orientation caméra). */
  placePlayers(spawn, yaw = 0) {
    const g = this.game;
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    g.players.forEach((p, i) => {
      p.mount = null;
      if (p.carrying) {
        const c = p.carrying;
        p.carrying = null;
        if (c.kind === 'crate') { c.carried = false; c.reset(); } else if (c.zone === '*') c.despawn(); else c.reset();
      }
      const s = i ? 1 : -1;
      p.reset(new THREE.Vector3(spawn.x + rx * 1.4 * s, spawn.y, spawn.z + rz * 1.4 * s));
      p.facing = yaw + Math.PI;
    });
    g.cam.snapBehind(yaw);
    if (g.cam2) g.cam2.snapBehind(yaw);
  }

  // ---------------------------------------------------------------- hotte
  storeInHotte(o, p) {
    const g = this.game;
    const mod = this.mods[this.current];
    if (mod && mod.onBallStored) mod.onBallStored(o);
    if (o.type === 'gold') this.hotte.gold++;
    else this.hotte.red++;
    if (o.saveId) this.hotte.ids.push(o.saveId);
    const pts = o.type === 'gold' ? 50 : 10;
    g.missions.score[p.id] += pts;
    g.ui.floatText(o.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), `+${pts} · dans la hotte`, o.type === 'gold' ? '#ffd34d' : '#ffffff');
    g.effects.sparkleBurst(o.pos.clone(), o.type === 'gold' ? 0xffd34d : 0xff5d6c, 22, 3);
    g.audio.play('hang');
    if (o.type === 'gold') g.audio.play('gold');
    o.despawn();
    g.bark(p, 'hotte', 0.5);
    g.missions.lastProgressT = g.missions.time;
    g.missions.save();
  }

  // ---------------------------------------------------------------- PNJ des zones
  turnNpcs(npcs, dt) {
    for (const npc of Object.values(npcs)) {
      const target = npc.turnT > 0 && npc.turnTo ? Math.atan2(npc.turnTo.pos.x - npc.pos.x, npc.turnTo.pos.z - npc.pos.z) : npc.baseFacing;
      if (npc.turnT > 0) npc.turnT -= dt;
      npc.root.rotation.y = dampAngle(npc.root.rotation.y, target, 4, dt);
    }
  }
  npcFor(who) {
    if (who === 'yeti' && this.final && this.final.active) return this.final.npcs.yeti2;
    for (const m of Object.values(this.mods)) if (m.npcs && m.npcs[who]) return m.npcs[who];
    return null;
  }

  // ---------------------------------------------------------------- le traîneau (village → usine)
  get sleighPos() {
    const [x, z] = LAYOUT2.greve.sleigh;
    return new THREE.Vector3(x, 0, z);
  }
  villageFindActions(p, consider) {
    const g = this.game;
    if (g.missions.phase !== 'toFactory' || p.carrying) return;
    const s = this.sleighPos;
    const d = Math.hypot(p.pos.x - s.x, p.pos.z - s.z);
    if (d < 3.4) consider({ type: 'z-sleigh', label: p.seated ? 'Assis ! On attend l\'autre…' : 'Monter dans le traîneau' }, d, 0.05);
  }
  villageExecute(p, a) {
    const g = this.game;
    if (a.type !== 'z-sleigh') return false;
    if (!p.seated) {
      p.seated = true;
      p.seatT = 6;
      g.audio.play('pickup');
      p.startAction('pickup', 0.3);
    }
    const all = g.players.every((q) => q.seated);
    if (all) g.boardSleigh();
    else if (g.cooldown('sleighOne', 4)) g.bark(p, 'sleighOne', 1, true);
    return true;
  }

  // ---------------------------------------------------------------- délégation à la zone active
  findActions(p, consider) {
    if (this.current === 'village') this.villageFindActions(p, consider);
    const m = this.mod;
    if (m && m.findActions) m.findActions(p, consider);
  }
  execute(p, a) {
    if (this.current === 'village' && this.villageExecute(p, a)) return true;
    const m = this.mod;
    return !!(m && m.execute && m.execute(p, a));
  }
  aimPoints(p, c, aimAt) {
    const m = this.mod;
    if (m && m.aimPoints) m.aimPoints(p, c, aimAt);
  }
  fixed(h) {
    const m = this.mod;
    if (m && m.fixed) m.fixed(h);
  }
  update(dt) {
    for (const m of Object.values(this.mods)) if (m.group.visible && m.update) m.update(dt);
    if (this.final && this.final.active && this.final.update) this.final.update(dt);
  }
  /** Animations purement visuelles (invité en ligne : la logique tourne chez l'hôte). */
  cosmetic(dt) {
    const m = this.mods[this.current];
    if (m && m.cosmetic) m.cosmetic(dt);
  }

  rules(dt) {
    const m = this.mod;
    if (m && m.rules) m.rules(dt);
  }
  onExplosion(pos) {
    const m = this.mod;
    if (m && m.onExplosion) m.onExplosion(pos);
  }
  onSticky(o, c, thrower) {
    const m = this.mod;
    if (m && m.onSticky) m.onSticky(o, c, thrower);
  }
  /** Où réapparaît un lutin tombé dans le vide ? */
  respawnPoint(p) {
    const m = this.mods[this.current];
    if (m && m.respawnPoint) return m.respawnPoint(p);
    return null;
  }

  // ---------------------------------------------------------------- remise à zéro & sauvegarde
  reset() {
    this.hotte = this.freshHotte();
    for (const m of Object.values(this.mods)) m.reset();
    if (this.final) this.final.reset();
    this.travelling = false;
    this.apply('village');
  }

  serialize() {
    const out = { zone: this.current, hotte: this.hotte };
    for (const [k, m] of Object.entries(this.mods)) out[k] = m.serialize();
    if (this.final) out.final = this.final.serialize();
    return out;
  }

  load(d) {
    if (!d) return;
    this.hotte = { ...this.freshHotte(), ...(d.hotte || {}) };
    for (const [k, m] of Object.entries(this.mods)) if (d[k]) m.load(d[k]);
    if (this.final && d.final) this.final.load(d.final);
  }
}

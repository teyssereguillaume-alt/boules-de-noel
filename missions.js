// Fil de l'aventure (village → usine → montagne → Yéti → Grand Sapin) et sauvegarde.
// Les objectifs des zones 2, 3 et du final sont délégués aux modules de zone.
import * as THREE from 'three';
import { LAYOUT } from './world.js';

export const REQUIRED_RED = 8;
export const STEPS = [
  { id: 'collect', label: 'Les boules' },
  { id: 'barn', label: 'La grange' },
  { id: 'giant', label: 'Boule de Cime' },
  { id: 'factory', label: 'L\'usine' },
  { id: 'mountain', label: 'La montagne' },
  { id: 'boss', label: 'Le Yéti' },
  { id: 'final', label: 'Le sapin' },
];
const SAVE_KEY = 'bdn_save_v1';

export class Missions {
  constructor(game) {
    this.game = game;
    this.required = REQUIRED_RED;
    this.reset();
  }

  reset() {
    this.phase = 'intro';
    this.redHung = 0;
    this.goldHung = 0;
    this.hungIds = [];
    this.score = { 1: 0, 2: 0 };
    this.hangs = { 1: 0, 2: 0 };
    this.thrownHangs = { 1: 0, 2: 0 };
    this.time = 0;
    this.lastProgressT = 0;
    this.giantStartDist = null;
  }

  phaseKey() {
    const ph = this.phase;
    if (ph === 'collect' || ph === 'barn' || ph === 'giant' || ph === 'toFactory' || ph === 'final') return ph;
    if (ph === 'blackout') return 'giant';
    if (ph === 'finale' || ph === 'done') return 'done';
    if (ph === 'factory' || ph === 'mountain' || ph === 'boss') return 'toFactory';
    return 'collect';
  }

  stepIndex() {
    return { intro: 0, collect: 0, barn: 1, giant: 2, blackout: 2, toFactory: 3, factory: 3, mountain: 4, boss: 5, final: 6, finale: 6, done: 7 }[this.phase] ?? 0;
  }

  get totalScore() {
    return this.score[1] + this.score[2];
  }

  onHang(o, p, thrown) {
    const g = this.game;
    if (o.saveId) this.hungIds.push(o.saveId);
    const pts = o.points + (thrown ? 5 : 0);
    this.score[p.id] += pts;
    this.hangs[p.id]++;
    if (thrown) this.thrownHangs[p.id]++;
    if (o.type === 'red') this.redHung++;
    else if (o.type === 'gold') this.goldHung++;
    this.lastProgressT = this.time;
    g.ui.floatText(o.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), `+${pts}${thrown ? ' (lancer !)' : ''}`, o.type === 'gold' ? '#ffd34d' : '#ffffff');
    if (this.phase === 'final' && g.zones) g.zones.final.onHang(o);
    if (this.phase === 'collect' && this.redHung >= this.required) g.onCollectComplete();
    else if (this.phase === 'collect' && this.redHung === this.required - 1) g.toast('Plus qu\'une boule rouge !');
    this.save();
  }

  objective() {
    const g = this.game;
    switch (this.phase) {
      case 'intro':
        return { title: 'Écoutez le Père Noël', desc: 'Il a l\'air contrarié.', progress: 0, count: '' };
      case 'collect': {
        const gold = this.goldHung ? ` · ${this.goldHung} dorée${this.goldHung > 1 ? 's' : ''}` : '';
        return {
          title: 'Retrouvez les boules de Noël',
          desc: 'Ramassez les boules rouges et accrochez-les au Grand Sapin (ou lancez-les dedans !).',
          progress: Math.min(1, this.redHung / this.required),
          count: `${Math.min(this.redHung, this.required)} / ${this.required} boules rouges${gold}`,
        };
      }
      case 'barn': {
        const plate = g.world.plate.pressed, lever = g.world.lever.pulled;
        return {
          title: 'Ouvrez la grange de Mémé Ginette',
          desc: 'Du poids sur la plaque ET le levier tiré, en même temps. Gégé pèse lourd, Dédé saute haut…',
          progress: (plate ? 0.5 : 0) + (lever ? 0.5 : 0),
          count: `Plaque ${plate ? '✔' : '✘'} · Levier ${lever ? '✔' : '✘'}`,
        };
      }
      case 'giant': {
        const gb = g.giant;
        const tree = g.world.tree.center;
        const d = Math.max(0, Math.hypot(gb.pos.x - tree.x, gb.pos.z - tree.z) - 4.6);
        if (this.giantStartDist === null) this.giantStartDist = Math.max(d, 1);
        return {
          title: 'Roulez la Boule de Cime jusqu\'au sapin',
          desc: 'Elle ne bouge que si vous poussez tous les deux, du même côté.',
          progress: Math.min(1, 1 - d / this.giantStartDist),
          count: `Encore ${Math.ceil(d)} m`,
        };
      }
      case 'blackout':
        return { title: 'Court-circuit !', desc: 'Ça sent le roussi…', progress: 1, count: '' };
      case 'toFactory':
        return { title: 'En route pour l\'usine', desc: 'Le traîneau attend au piquet de grève des rennes. Montez-y tous les deux.', progress: 0, count: '' };
      case 'factory':
      case 'mountain':
      case 'boss':
      case 'final': {
        const mod = g.zones.mod || g.zones.mods[g.zones.current];
        if (mod && mod.objective) return mod.objective();
        return { title: 'En route !', desc: 'Accrochez-vous, ça décolle.', progress: 0, count: '' };
      }
      default:
        return { title: 'Noël est sauvé !', desc: 'Pour de vrai, cette fois.', progress: 1, count: '' };
    }
  }

  /** Repères affichés à l'écran pour guider les joueurs. */
  markers() {
    const g = this.game;
    const out = [];
    const tree = g.world.tree.center;
    if (this.phase === 'collect') {
      const carrying = g.players.some((p) => p.carrying && p.carrying.kind === 'ornament');
      if (carrying) out.push({ pos: new THREE.Vector3(tree.x, 7, tree.z), label: 'Grand Sapin', color: '#ffd34d' });
      else {
        const mid = g.midpoint();
        let best = null, bd = Infinity;
        for (const o of g.ornaments) {
          if (o.state !== 'free' || o.type !== 'red') continue;
          const d = o.pos.distanceToSquared(mid);
          if (d < bd) { bd = d; best = o; }
        }
        if (best) out.push({ pos: best.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), label: 'Boule', color: '#ff6b78' });
      }
    } else if (this.phase === 'barn') {
      const [px, pz] = LAYOUT.plate;
      if (!g.world.plate.pressed) out.push({ pos: new THREE.Vector3(px, 1.2, pz), label: 'Plaque', color: '#7ee08a' });
      if (!g.world.lever.pulled) out.push({ pos: g.world.lever.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), label: 'Levier', color: '#ff8a65' });
    } else if (this.phase === 'toFactory') {
      out.push({ pos: g.zones.sleighPos.add(new THREE.Vector3(0, 2.2, 0)), label: 'Traîneau', color: '#ffd34d' });
    } else if (['factory', 'mountain', 'boss', 'final'].includes(this.phase)) {
      const mod = g.zones.mod || g.zones.mods[g.zones.current];
      if (mod && mod.markers) out.push(...mod.markers());
    } else if (this.phase === 'giant') {
      const gb = g.giant;
      const near = g.players.every((p) => Math.hypot(p.pos.x - gb.pos.x, p.pos.z - gb.pos.z) < 6);
      if (near) out.push({ pos: new THREE.Vector3(tree.x, 7, tree.z), label: 'Sapin', color: '#ffd34d' });
      else out.push({ pos: gb.pos.clone().add(new THREE.Vector3(0, 2, 0)), label: 'Boule de Cime', color: '#ff6b78' });
    }
    return out;
  }

  // ------------------------------------------------------------------ sauvegarde
  save() {
    if (this.phase === 'intro' || this.phase === 'done' || this.phase === 'finale' || this.phase === 'blackout') return;
    const data = {
      v: 1,
      phase: this.phase,
      hungIds: this.hungIds,
      score: this.score,
      hangs: this.hangs,
      thrownHangs: this.thrownHangs,
      time: this.time,
      stats: this.game.stats,
      side: this.game.side ? this.game.side.serialize() : null,
      zones: this.game.zones ? this.game.zones.serialize() : null,
      date: Date.now(),
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (e) {
      /* stockage indisponible : on continue sans sauvegarde */
    }
  }

  static loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const d = JSON.parse(raw);
      if (d.v !== 1 || !d.phase) return null;
      return d;
    } catch (e) {
      return null;
    }
  }

  static clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch (e) {
      /* rien */
    }
  }
}

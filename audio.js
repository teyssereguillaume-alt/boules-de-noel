// Tout le son est synthétisé en direct avec la Web Audio API : aucun fichier audio.
// Musique : « Jingle Bells » (James Lord Pierpont, 1857, domaine public) façon fanfare
// de village éméchée (kazoo + tuba + grelots) + un pont original.

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midi(n) {
  if (typeof n === 'number') return n;
  const m = /^([A-G])(#|b)?(\d)$/.exec(n);
  let v = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return v + (parseInt(m[3], 10) + 1) * 12;
}
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Mélodies [note, temps] — 'R' = silence
const JINGLE = [
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5],
  ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
  ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
  ['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1],
  ['D5', 2], ['G5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5],
  ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
  ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
  ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1],
  ['C5', 4],
];
const JINGLE_CHORDS = ['C', 'C', 'C', 'C', 'F', 'C', 'D7', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G7', 'C'];

// Pont original « Valse du Grelot qui a trop bu »
const BRIDGE = [
  ['G4', 0.5], ['A4', 0.5], ['C5', 1], ['C5', 1], ['E5', 1],
  ['D5', 1], ['C5', 1], ['A4', 2],
  ['G4', 0.5], ['A4', 0.5], ['C5', 1], ['E5', 1], ['G5', 1],
  ['F5', 2], ['R', 1], ['D5', 1],
  ['E5', 1], ['E5', 0.5], ['F5', 0.5], ['G5', 1], ['E5', 1],
  ['F5', 1], ['D5', 1], ['B4', 1], ['G4', 1],
  ['C5', 1], ['E5', 1], ['D5', 1], ['B4', 1],
  ['C5', 3], ['R', 1],
];
const BRIDGE_CHORDS = ['C', 'F', 'C', 'G', 'Am', 'G', 'G7', 'C'];

// « Marche du Yéti » (original) : la bagarre, en la mineur, au kazoo.
const BOSS = [
  ['A4', 1], ['C5', 0.5], ['B4', 0.5], ['A4', 1], ['E4', 1],
  ['A4', 1], ['C5', 0.5], ['D5', 0.5], ['E5', 2],
  ['F5', 1], ['E5', 0.5], ['D5', 0.5], ['C5', 1], ['A4', 1],
  ['B4', 1], ['G#4', 1], ['E4', 2],
  ['A4', 1], ['C5', 0.5], ['B4', 0.5], ['A4', 1], ['E4', 1],
  ['A4', 1], ['C5', 0.5], ['D5', 0.5], ['E5', 2],
  ['F5', 1], ['E5', 1], ['D5', 1], ['B4', 1],
  ['A4', 3], ['R', 1],
];
const BOSS_CHORDS = ['Am', 'Am', 'Dm', 'E', 'Am', 'Am', 'Dm', 'Am'];

const CHORDS = {
  Dm: { tones: [62, 65, 69], bass: [38, 45] },
  E: { tones: [59, 64, 68], bass: [40, 47] },
  C: { tones: [60, 64, 67], bass: [36, 43] },
  F: { tones: [60, 65, 69], bass: [41, 36] },
  G: { tones: [59, 62, 67], bass: [43, 38] },
  G7: { tones: [59, 62, 65], bass: [43, 38] },
  D7: { tones: [57, 60, 66], bass: [38, 45] },
  Am: { tones: [57, 60, 64], bass: [45, 40] },
};

function compileSection(melody, chords, lead) {
  const bars = chords.length;
  const steps = Array.from({ length: bars * 16 }, () => []);
  let pos = 0;
  for (const [n, beats] of melody) {
    const len = Math.round(beats * 4);
    if (n !== 'R') steps[pos].push({ inst: lead, m: midi(n), len });
    pos += len;
  }
  chords.forEach((c, b) => {
    const ch = CHORDS[c];
    const o = b * 16;
    steps[o].push({ inst: 'tuba', m: ch.bass[0], len: 3 });
    steps[o + 8].push({ inst: 'tuba', m: ch.bass[1], len: 3 });
    steps[o + 4].push({ inst: 'stab', chord: ch.tones, len: 2 });
    steps[o + 12].push({ inst: 'stab', chord: ch.tones, len: 2 });
    steps[o].push({ inst: 'kick' });
    steps[o + 8].push({ inst: 'kick' });
    for (let k = 0; k < 16; k += 2) steps[o + k].push({ inst: 'bells', acc: k % 4 === 0 });
  });
  return steps;
}

const SONGS = {
  title: { bpm: 138, sections: [compileSection(JINGLE, JINGLE_CHORDS, 'kazoo'), compileSection(BRIDGE, BRIDGE_CHORDS, 'kazoo')], lead: 1 },
  game: { bpm: 128, sections: [compileSection(JINGLE, JINGLE_CHORDS, 'glock'), compileSection(BRIDGE, BRIDGE_CHORDS, 'kazoo')], lead: 0.65 },
  boss: { bpm: 156, sections: [compileSection(BOSS, BOSS_CHORDS, 'kazoo'), compileSection(BOSS, BOSS_CHORDS, 'glock')], lead: 0.9 },
};

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.musicVolume = 0.6;
    this.sfxVolume = 0.8;
    this.song = null;
    this.rollGain = null;
  }

  /** Doit être appelé suite à une action de l'utilisateur (clic, touche). */
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14;
    this.comp.ratio.value = 4;
    this.comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.comp);
    this.musicBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(this.master);
    this.setMusicVolume(this.musicVolume);
    this.setSfxVolume(this.sfxVolume);

    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    this._startAmbience();
    this._startRoll();
    this.timer = setInterval(() => this._tick(), 25);
  }

  setMusicVolume(v) {
    this.musicVolume = v;
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(v * 0.42, this.ctx.currentTime, 0.05);
  }
  setSfxVolume(v) {
    this.sfxVolume = v;
    if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  // ------------------------------------------------------------------ musique
  playMusic(name) {
    if (!this.ctx) return;
    if (this.songName === name) return;
    this.songName = name;
    const s = SONGS[name];
    if (!s) {
      this.song = null;
      return;
    }
    this.song = s;
    this.sectionIdx = 0;
    this.stepIdx = 0;
    this.nextTime = this.ctx.currentTime + 0.12;
  }
  stopMusic() {
    this.song = null;
    this.songName = null;
  }

  _tick() {
    if (!this.ctx || !this.song) return;
    const ahead = this.ctx.currentTime + 0.2;
    const stepDur = 60 / this.song.bpm / 4;
    while (this.nextTime < ahead) {
      const sec = this.song.sections[this.sectionIdx];
      for (const ev of sec[this.stepIdx]) this._playEvent(ev, this.nextTime, stepDur);
      this.nextTime += stepDur;
      this.stepIdx++;
      if (this.stepIdx >= sec.length) {
        this.stepIdx = 0;
        this.sectionIdx = (this.sectionIdx + 1) % this.song.sections.length;
      }
    }
  }

  _env(g, t, a, peak, dur, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + Math.max(a, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  _playEvent(ev, t, stepDur) {
    const ctx = this.ctx;
    const out = this.musicBus;
    const dur = (ev.len || 1) * stepDur;
    const lead = this.song.lead;
    if (ev.inst === 'kazoo') {
      const f = mtof(ev.m);
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
      o1.type = 'sawtooth';
      o2.type = 'square';
      // petite « glissade » de début de note, façon tonton qui chante
      o1.frequency.setValueAtTime(f * 0.95, t);
      o1.frequency.linearRampToValueAtTime(f, t + 0.06);
      o2.frequency.setValueAtTime(f * 0.953, t);
      o2.frequency.linearRampToValueAtTime(f * 1.004, t + 0.06);
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 5.6;
      lg.gain.value = f * 0.012;
      lfo.connect(lg);
      lg.connect(o1.frequency);
      lg.connect(o2.frequency);
      const pk = ctx.createBiquadFilter();
      pk.type = 'peaking';
      pk.frequency.value = 1100;
      pk.Q.value = 1.6;
      pk.gain.value = 10;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3200;
      const g = ctx.createGain();
      this._env(g, t, 0.02, 0.09 * lead, dur * 0.95, 0.06);
      o1.connect(pk); o2.connect(pk); pk.connect(lp); lp.connect(g); g.connect(out);
      for (const o of [o1, o2, lfo]) { o.start(t); o.stop(t + dur + 0.05); }
    } else if (ev.inst === 'glock') {
      const f = mtof(ev.m + 12);
      for (const [mul, amp] of [[1, 0.12], [2.76, 0.03], [5.4, 0.012]]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f * mul;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(amp * lead, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(1.2, dur + 0.4));
        o.connect(g); g.connect(out);
        o.start(t); o.stop(t + 1.3);
      }
    } else if (ev.inst === 'tuba') {
      const f = mtof(ev.m);
      const o = ctx.createOscillator(), o2 = ctx.createOscillator();
      o.type = 'triangle';
      o2.type = 'sawtooth';
      o.frequency.value = f;
      o2.frequency.value = f;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t);
      lp.frequency.exponentialRampToValueAtTime(300, t + dur);
      const g = ctx.createGain(), g2 = ctx.createGain();
      g2.gain.value = 0.25;
      this._env(g, t, 0.025, 0.22, dur * 0.9, 0.08);
      o.connect(g); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(out);
      o.start(t); o.stop(t + dur); o2.start(t); o2.stop(t + dur);
    } else if (ev.inst === 'stab') {
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1700;
      this._env(g, t, 0.01, 0.05, Math.min(dur, 0.22), 0.1);
      lp.connect(g); g.connect(out);
      for (const m of ev.chord) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = mtof(m) * (1 + (Math.random() - 0.5) * 0.004);
        o.connect(lp);
        o.start(t); o.stop(t + 0.3);
      }
    } else if (ev.inst === 'kick') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(110, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + 0.18);
    } else if (ev.inst === 'bells') {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(ev.acc ? 0.05 : 0.025, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      src.connect(hp); hp.connect(g); g.connect(out);
      src.start(t, Math.random()); src.stop(t + 0.1);
    }
  }

  // ------------------------------------------------------------------ outils SFX
  _osc(type, f0, f1, dur, vol, { t = 0, attack = 0.005, curve = 'exp', dest } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, st = ctx.currentTime + t;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, st);
    if (f1 !== f0) {
      if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), st + dur);
      else o.frequency.linearRampToValueAtTime(f1, st + dur);
    }
    g.gain.setValueAtTime(0.0001, st);
    g.gain.linearRampToValueAtTime(vol, st + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
    o.connect(g);
    g.connect(dest || this.sfxBus);
    o.start(st);
    o.stop(st + dur + 0.02);
    return o;
  }

  _noise(dur, vol, { t = 0, type = 'bandpass', f0 = 1000, f1 = null, q = 1, attack = 0.005 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, st = ctx.currentTime + t;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(f0, st);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, st + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, st);
    g.gain.linearRampToValueAtTime(vol, st + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxBus);
    src.start(st, Math.random() * 1.5);
    src.stop(st + dur + 0.02);
  }

  // ------------------------------------------------------------------ SFX
  play(name, opt = {}) {
    if (!this.ctx) return;
    const r = (a, b) => a + Math.random() * (b - a);
    switch (name) {
      // ---- étape 4 : nouveaux bruitages
      case 'roar':
        this._osc('sawtooth', 110, 70, 0.9, 0.16, { attack: 0.08, curve: 'lin' });
        this._osc('square', 55, 40, 0.9, 0.08, { attack: 0.1 });
        this._noise(0.8, 0.12, { type: 'lowpass', f0: 700, f1: 250 });
        break;
      case 'snore':
        this._noise(0.9, 0.08, { type: 'bandpass', f0: 180, f1: 320, q: 3, attack: 0.3 });
        this._osc('sawtooth', 70, 90, 0.9, 0.04, { attack: 0.3, curve: 'lin' });
        break;
      case 'gulp':
        for (let i = 0; i < 3; i++) this._osc('sine', 260, 520, 0.12, 0.13, { t: i * 0.22, curve: 'exp' });
        break;
      case 'creak':
        this._osc('sawtooth', r(140, 180), r(240, 300), 0.35, 0.05, { curve: 'lin' });
        this._noise(0.3, 0.04, { type: 'bandpass', f0: 1800, q: 6 });
        break;
      case 'hiss':
        this._noise(0.5, 0.06, { type: 'highpass', f0: 3500, attack: 0.02 });
        this._osc('square', 70, 50, 0.12, 0.12, { t: 0.02 });
        break;
      case 'sleigh':
        for (let i = 0; i < 14; i++) {
          const f = [2093, 2349, 2637][i % 3];
          this._osc('sine', f, f, 0.18, 0.05, { t: i * 0.09 });
          this._osc('sine', f * 2.7, f * 2.7, 0.08, 0.015, { t: i * 0.09 });
        }
        break;
      case 'zap':
        this._osc('sawtooth', 1800, 200, 0.25, 0.08, { curve: 'lin' });
        this._noise(0.2, 0.08, { type: 'highpass', f0: 2500 });
        break;
      case 'whoosh':
        this._noise(0.6, 0.12, { type: 'bandpass', f0: 400, f1: 2400, q: 1.4, attack: 0.15 });
        break;
      case 'step':
        if (opt.surface === 'wood' || opt.surface === 'head') {
          this._osc('sine', r(160, 200), 80, 0.07, 0.12 * (opt.vol || 1));
        } else if (opt.surface === 'ice') {
          this._noise(0.05, 0.05, { type: 'highpass', f0: 3000 });
        } else {
          this._noise(0.09, 0.11 * (opt.vol || 1), { type: 'bandpass', f0: r(900, 1500), q: 0.9 });
          this._noise(0.05, 0.05 * (opt.vol || 1), { type: 'lowpass', f0: 400, t: 0.02 });
        }
        break;
      case 'jump':
        this._osc('sine', opt.heavy ? 180 : 300, opt.heavy ? 380 : 720, 0.18, 0.16, { curve: 'exp' });
        this._osc('triangle', opt.heavy ? 360 : 600, opt.heavy ? 760 : 1440, 0.12, 0.04);
        break;
      case 'land':
        this._noise(0.14, 0.18 * (opt.vol || 1), { type: 'lowpass', f0: 500 });
        this._osc('sine', 120, 50, 0.15, 0.2 * (opt.vol || 1));
        break;
      case 'bigFall':
        this._osc('sine', 1400, 180, 0.55, 0.12, { curve: 'lin' });
        this._noise(0.35, 0.3, { type: 'lowpass', f0: 900, f1: 150, t: 0.5 });
        this._osc('sine', 90, 40, 0.3, 0.35, { t: 0.5 });
        break;
      case 'pickup':
        this._osc('sine', 880, 880, 0.18, 0.1);
        this._osc('sine', 1320, 1320, 0.25, 0.07, { t: 0.06 });
        break;
      case 'liftCrate':
        this._osc('sawtooth', 140, 220, 0.25, 0.06, { curve: 'lin' });
        this._noise(0.12, 0.1, { type: 'lowpass', f0: 600 });
        break;
      case 'hang': {
        const base = [1047, 1319, 1568, 2093];
        base.forEach((f, i) => this._osc('sine', f, f, 0.35, 0.09, { t: i * 0.06 }));
        this._noise(0.4, 0.04, { type: 'highpass', f0: 7000, t: 0.1 });
        break;
      }
      case 'gold': {
        [1568, 2093, 2637, 3136, 4186].forEach((f, i) => this._osc('sine', f, f, 0.4, 0.07, { t: i * 0.05 }));
        break;
      }
      case 'throw':
        this._noise(0.25, 0.14, { type: 'bandpass', f0: 400, f1: 2400, q: 1.5 });
        break;
      case 'bonk':
        this._osc('square', 760, 190, 0.2, 0.08);
        this._osc('sine', 520, 130, 0.22, 0.2);
        break;
      case 'catch':
        this._osc('sine', 500, 1000, 0.1, 0.15);
        break;
      case 'denied':
        this._osc('sawtooth', 160, 95, 0.35, 0.08, { curve: 'lin' });
        this._osc('sawtooth', 120, 75, 0.35, 0.06, { curve: 'lin', t: 0.05 });
        break;
      case 'lever':
        this._noise(0.08, 0.2, { type: 'lowpass', f0: 1200 });
        this._osc('square', 140, 70, 0.12, 0.08);
        for (let i = 0; i < 4; i++) this._noise(0.02, 0.07, { type: 'highpass', f0: 3000, t: 0.05 + i * 0.04 });
        break;
      case 'plateOn':
        this._osc('square', 220, 110, 0.1, 0.07);
        this._osc('sine', 660, 660, 0.15, 0.06, { t: 0.05 });
        break;
      case 'plateOff':
        this._osc('square', 160, 260, 0.1, 0.05);
        break;
      case 'gate':
        this._osc('sawtooth', 70, 110, 1.4, 0.07, { curve: 'lin', attack: 0.1 });
        this._noise(1.6, 0.12, { type: 'lowpass', f0: 300, attack: 0.2 });
        this._osc('square', 900, 600, 0.6, 0.02, { curve: 'lin', t: 0.3 });
        break;
      case 'talk': {
        const f = (opt.voice || 200) * r(0.9, 1.25);
        this._osc(opt.wave || 'square', f, f * r(0.85, 1.1), 0.055, 0.035);
        break;
      }
      case 'ui':
        this._osc('sine', 900, 1200, 0.06, 0.06);
        break;
      case 'uiBack':
        this._osc('sine', 700, 500, 0.06, 0.05);
        break;
      case 'warning':
        this._osc('sawtooth', 440, 440, 0.16, 0.05);
        this._osc('sawtooth', 330, 330, 0.2, 0.05, { t: 0.18 });
        break;
      case 'squash':
        this._osc('square', 1300, 700, 0.3, 0.05, { curve: 'lin' });
        this._noise(0.2, 0.15, { type: 'lowpass', f0: 600 });
        break;
      case 'bump':
        this._osc('sine', 300, 120, 0.15, 0.18);
        this._noise(0.08, 0.08, { type: 'lowpass', f0: 800 });
        break;
      case 'slip':
        this._osc('sine', 500, 1600, 0.3, 0.05, { curve: 'lin' });
        break;
      case 'kick':
        this._osc('sine', 400, 250, 0.06, 0.07);
        break;
      case 'firework':
        this._osc('sine', 600, 2400, 0.6, 0.03, { curve: 'lin' });
        this._noise(1.2, 0.3, { type: 'lowpass', f0: 1200, f1: 80, t: 0.6 });
        for (let i = 0; i < 8; i++) this._noise(0.03, 0.06, { type: 'highpass', f0: 4000, t: 0.8 + Math.random() * 0.6 });
        break;
      case 'treeLights': {
        const notes = [523, 659, 784, 1047, 1319, 1568, 2093];
        notes.forEach((f, i) => this._osc('triangle', f, f, 0.8, 0.06, { t: i * 0.18 }));
        this._noise(2.5, 0.05, { type: 'highpass', f0: 5000, attack: 1 });
        break;
      }
      case 'fanfare': {
        const seq = [[523, 0], [659, 0.15], [784, 0.3], [1047, 0.45], [784, 0.75], [1047, 0.9]];
        seq.forEach(([f, t]) => {
          this._osc('sawtooth', f, f, 0.35, 0.06, { t });
          this._osc('square', f / 2, f / 2, 0.35, 0.04, { t });
        });
        [523, 659, 784, 1047].forEach((f) => this._osc('sawtooth', f, f, 1.4, 0.035, { t: 1.05, attack: 0.05 }));
        break;
      }
      case 'objective':
        [784, 988, 1175, 1568].forEach((f, i) => this._osc('triangle', f, f, 0.3, 0.07, { t: i * 0.09 }));
        break;
      case 'ho':
        this._osc('sawtooth', 130, 110, 0.25, 0.05, { curve: 'lin' });
        this._osc('sawtooth', 125, 105, 0.25, 0.05, { curve: 'lin', t: 0.3 });
        this._osc('sawtooth', 120, 100, 0.35, 0.05, { curve: 'lin', t: 0.6 });
        break;
      case 'fuse':
        this._noise(0.6, 0.06, { type: 'highpass', f0: 4000, attack: 0.02 });
        this._noise(0.3, 0.04, { type: 'bandpass', f0: 2500, t: 0.3 });
        break;
      case 'explosion':
        this._osc('sine', 120, 30, 0.9, 0.55, { attack: 0.002 });
        this._noise(1.4, 0.55, { type: 'lowpass', f0: 1800, f1: 90, attack: 0.002 });
        this._noise(0.25, 0.3, { type: 'highpass', f0: 2500 });
        for (let i = 0; i < 10; i++) this._noise(0.04, 0.08, { type: 'bandpass', f0: 1500 + Math.random() * 3000, t: 0.25 + Math.random() * 0.9 });
        break;
      case 'iceBreak':
        for (let i = 0; i < 14; i++) {
          const f = 2500 + Math.random() * 4500;
          this._osc('sine', f, f * 0.8, 0.12 + Math.random() * 0.2, 0.05, { t: Math.random() * 0.6 });
        }
        this._noise(0.8, 0.25, { type: 'highpass', f0: 3000 });
        break;
      case 'splat':
        this._noise(0.18, 0.3, { type: 'lowpass', f0: 900, f1: 200 });
        this._osc('sine', 260, 90, 0.16, 0.15);
        break;
      case 'bell': {
        const f0 = 660 * (opt.pitch || 1);
        for (const [mul, a] of [[1, 0.12], [2.42, 0.05], [3.9, 0.03], [5.3, 0.015]]) this._osc('sine', f0 * mul, f0 * mul, 2.2, a, { attack: 0.003 });
        break;
      }
      case 'switch':
        this._osc('square', 900, 400, 0.05, 0.08);
        this._noise(0.06, 0.15, { type: 'lowpass', f0: 1500, t: 0.02 });
        this._osc('sine', 120, 120, 0.4, 0.05, { t: 0.05, attack: 0.05 });
        break;
      case 'meow':
        this._osc('sawtooth', 520, 820, 0.18, 0.05, { curve: 'lin' });
        this._osc('sawtooth', 820, 430, 0.35, 0.05, { t: 0.18, curve: 'lin' });
        break;
      case 'reindeer':
        this._osc('sawtooth', 110, 70, 0.5, 0.08, { curve: 'lin' });
        this._noise(0.4, 0.06, { type: 'lowpass', f0: 500 });
        break;
      case 'clack':
        this._osc('square', 2200, 1800, 0.05, 0.08);
        this._osc('sine', 3300, 3000, 0.12, 0.06);
        break;
      case 'cheer':
        for (let i = 0; i < 6; i++) this._noise(0.9, 0.06, { type: 'bandpass', f0: 600 + Math.random() * 1400, q: 2, t: Math.random() * 0.3, attack: 0.15 });
        [784, 988, 1175, 1568, 2093].forEach((f, i) => this._osc('triangle', f, f, 0.35, 0.06, { t: i * 0.08 }));
        break;
      case 'boo':
        this._osc('sawtooth', 220, 150, 0.9, 0.05, { curve: 'lin', attack: 0.1 });
        this._osc('sawtooth', 165, 110, 0.9, 0.05, { curve: 'lin', attack: 0.1 });
        break;
      case 'disco':
        [523, 659, 784, 1047, 784, 659].forEach((f, i) => this._osc('square', f, f, 0.1, 0.04, { t: i * 0.07 }));
        break;
      case 'glued':
        this._osc('sine', 300, 120, 0.4, 0.1, { curve: 'lin' });
        break;
      default:
        break;
    }
  }

  /** Fond sonore propre à chaque zone : bourdonnement de l'usine, vent de la montagne. */
  setZoneAmbience(name) {
    if (!this.ctx) {
      this.pendingAmb = name;
      return;
    }
    const ctx = this.ctx;
    if (!this.amb) {
      const hum = ctx.createGain();
      hum.gain.value = 0;
      const mix = ctx.createGain();
      mix.gain.value = 0.75;
      mix.connect(hum);
      for (const [f, v] of [[55, 0.6], [110, 0.35], [165, 0.12]]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 260;
        const g = ctx.createGain();
        g.gain.value = v * 0.05;
        o.connect(lp);
        lp.connect(g);
        g.connect(mix);
        o.start();
      }
      const trem = ctx.createOscillator(), tg = ctx.createGain();
      trem.frequency.value = 1.6;
      tg.gain.value = 0.25;
      trem.connect(tg);
      tg.connect(mix.gain);
      trem.start();
      hum.connect(this.sfxBus);
      const wind = ctx.createGain();
      wind.gain.value = 0;
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 500;
      bp.Q.value = 0.7;
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 0.13;
      lg.gain.value = 350;
      lfo.connect(lg);
      lg.connect(bp.frequency);
      src.connect(bp);
      bp.connect(wind);
      wind.connect(this.sfxBus);
      src.start();
      lfo.start();
      this.amb = { hum, wind, humBase: 1, windBase: 0.09 };
    }
    const t = ctx.currentTime;
    this.amb.hum.gain.setTargetAtTime(name === 'usine' ? 1 : 0, t, 0.6);
    this.amb.wind.gain.setTargetAtTime(name === 'montagne' ? 0.09 : 0, t, 0.6);
    this.ambName = name;
  }

  /** Ambiance du PMU (brouhaha + télé), intensité 0..1. */
  setPmu(level) {
    if (!this.ctx) return;
    if (!this.pmuGain) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 700;
      bp.Q.value = 1.4;
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 3.1;
      lg.gain.value = 0.02;
      this.pmuGain = ctx.createGain();
      this.pmuGain.gain.value = 0;
      lfo.connect(lg);
      lg.connect(this.pmuGain.gain);
      src.connect(bp);
      bp.connect(this.pmuGain);
      this.pmuGain.connect(this.sfxBus);
      src.start();
      lfo.start();
      this.pmuLevel = 0;
    }
    this.pmuGain.gain.setTargetAtTime(level * 0.05, this.ctx.currentTime, 0.3);
    if (level > 0.5 && Math.random() < 0.004) {
      const f = 2400 + Math.random() * 1600;
      this._osc('sine', f, f, 0.25, 0.03);
    }
  }

  /** Grondement continu de la boule géante (intensité 0..1). */
  setRoll(intensity) {
    if (!this.rollGain) return;
    this.rollGain.gain.setTargetAtTime(Math.min(1, intensity) * 0.22, this.ctx.currentTime, 0.1);
  }

  _startRoll() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 160;
    this.rollGain = ctx.createGain();
    this.rollGain.gain.value = 0;
    src.connect(lp); lp.connect(this.rollGain); this.rollGain.connect(this.sfxBus);
    src.start();
  }

  _startAmbience() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.value = 500;
    lp.Q.value = 0.6;
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 0.07;
    lg.gain.value = 300;
    lfo.connect(lg); lg.connect(lp.frequency);
    const g = ctx.createGain();
    g.gain.value = 0.035;
    const lfo2 = ctx.createOscillator(), lg2 = ctx.createGain();
    lfo2.frequency.value = 0.11;
    lg2.gain.value = 0.02;
    lfo2.connect(lg2); lg2.connect(g.gain);
    src.connect(lp); lp.connect(g); g.connect(this.sfxBus);
    src.start(); lfo.start(); lfo2.start();
    // Cloches lointaines de l'église de Saint-Grelottin
    const bells = () => {
      if (!this.ctx) return;
      const base = [392, 330, 294][Math.floor(Math.random() * 3)];
      for (let i = 0; i < 3; i++) {
        for (const [mul, a] of [[1, 0.025], [2.4, 0.012], [3.9, 0.006]]) {
          this._osc('sine', base * mul * (i === 1 ? 0.89 : 1), base * mul * (i === 1 ? 0.89 : 1), 2.6, a, { t: i * 0.9, attack: 0.01 });
        }
      }
      setTimeout(bells, 26000 + Math.random() * 22000);
    };
    setTimeout(bells, 9000);
  }
}

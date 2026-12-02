// Petites fonctions mathématiques partagées par tout le jeu.

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
/** Interpolation exponentielle indépendante du framerate. */
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));

export function wrapAngle(a) {
  a = (a + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}
export function dampAngle(a, b, lambda, dt) {
  return a + wrapAngle(b - a) * (1 - Math.exp(-lambda * dt));
}

/** Générateur pseudo-aléatoire déterministe (pour un village identique à chaque partie). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function valueNoise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
export function fbm2(x, y, octaves = 4) {
  let s = 0, amp = 0.5, f = 1;
  for (let i = 0; i < octaves; i++) {
    s += valueNoise2(x * f, y * f) * amp;
    f *= 2;
    amp *= 0.5;
  }
  return s;
}

export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutBack = (t) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

/** Tire un élément au hasard en évitant les N derniers tirages (anti-répétition des blagues). */
export class NoRepeatPicker {
  constructor(memory = 3) {
    this.memory = memory;
    this.history = new Map();
  }
  pick(key, arr) {
    if (!arr || arr.length === 0) return null;
    if (arr.length === 1) return arr[0];
    const hist = this.history.get(key) || [];
    const mem = Math.min(this.memory, arr.length - 1);
    const choices = arr.map((_, i) => i).filter((i) => !hist.slice(-mem).includes(i));
    const idx = choices[Math.floor(Math.random() * choices.length)];
    hist.push(idx);
    if (hist.length > 8) hist.shift();
    this.history.set(key, hist);
    return arr[idx];
  }
}

export const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

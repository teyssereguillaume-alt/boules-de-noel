// Textures 100 % procédurales (canvas) : aucune ressource externe à télécharger.
import * as THREE from 'three';
import { mulberry32 } from './utils.js';

const rnd = mulberry32(2412);
const FONT = "'Trebuchet MS', 'Segoe UI', 'Arial Rounded MT Bold', Arial, sans-serif";

function mk(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function toTex(c, { repeat = [1, 1], srgb = true, wrap = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  else t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

const cache = new Map();
function cached(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

/** Planches de bois claires (teintées ensuite par la couleur du matériau). */
export function woodPlanks() {
  return cached('wood', () => {
    const [c, g] = mk(256, 256);
    g.fillStyle = '#ddd5cb';
    g.fillRect(0, 0, 256, 256);
    const rows = 8, rh = 256 / rows;
    for (let i = 0; i < rows; i++) {
      const s = 205 + Math.floor(rnd() * 40);
      g.fillStyle = `rgb(${s},${s - 10},${s - 20})`;
      g.fillRect(0, i * rh + 1, 256, rh - 2);
      g.strokeStyle = 'rgba(90,60,40,0.13)';
      g.lineWidth = 1;
      for (let k = 0; k < 6; k++) {
        g.beginPath();
        const y = i * rh + 3 + rnd() * (rh - 6);
        g.moveTo(0, y);
        for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + k * 3) * 1.4);
        g.stroke();
      }
      g.fillStyle = 'rgba(60,40,30,0.5)';
      g.fillRect(Math.floor(rnd() * 240), i * rh, 2, rh);
      g.fillStyle = 'rgba(45,28,18,0.6)';
      g.fillRect(0, i * rh, 256, 2);
      if (rnd() < 0.55) {
        g.fillStyle = 'rgba(90,60,40,0.35)';
        g.beginPath();
        g.ellipse(rnd() * 256, i * rh + rh / 2, 5, 3, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    return toTex(c);
  });
}

/** Tuiles arrondies pour les toits. */
export function shingles() {
  return cached('shingles', () => {
    const [c, g] = mk(256, 256);
    g.fillStyle = '#9a8f88';
    g.fillRect(0, 0, 256, 256);
    const rows = 8, cols = 8, w = 256 / cols, h = 256 / rows;
    for (let r = 0; r < rows; r++) {
      for (let k = -1; k < cols + 1; k++) {
        const x = k * w + (r % 2 ? w / 2 : 0);
        const y = r * h;
        const s = 200 + Math.floor(rnd() * 50);
        g.fillStyle = `rgb(${s},${s - 6},${s - 10})`;
        g.beginPath();
        g.moveTo(x + 1, y);
        g.lineTo(x + w - 1, y);
        g.lineTo(x + w - 1, y + h * 0.6);
        g.quadraticCurveTo(x + w / 2, y + h * 1.25, x + 1, y + h * 0.6);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(40,25,20,0.35)';
        g.lineWidth = 2;
        g.stroke();
      }
    }
    return toTex(c);
  });
}

/** Pierres maçonnées. */
export function stones() {
  return cached('stones', () => {
    const [c, g] = mk(256, 256);
    g.fillStyle = '#6f6a66';
    g.fillRect(0, 0, 256, 256);
    const rows = 6, rh = 256 / rows;
    for (let r = 0; r < rows; r++) {
      let x = r % 2 ? -20 : 0;
      while (x < 256) {
        const w = 30 + rnd() * 34;
        const s = 150 + Math.floor(rnd() * 70);
        g.fillStyle = `rgb(${s},${s - 4},${s - 8})`;
        roundRect(g, x + 2, r * rh + 2, w - 4, rh - 4, 8);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.12)';
        roundRect(g, x + 4, r * rh + 4, w - 10, 6, 3);
        g.fill();
        x += w;
      }
    }
    return toTex(c);
  });
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Bruit léger de neige (pour la neige sur les toits, bonhommes…). */
export function snowNoise() {
  return cached('snow', () => {
    const [c, g] = mk(256, 256);
    g.fillStyle = '#f4f8ff';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const b = rnd();
      g.fillStyle = b < 0.5 ? 'rgba(190,210,240,0.25)' : 'rgba(255,255,255,0.8)';
      g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    return toTex(c, { repeat: [2, 2] });
  });
}

/** Rayures (sucre d'orge, collants de lutin, auvents). */
export function stripes(c1, c2, count = 8, diagonal = false, horizontal = true) {
  return cached(`stripes-${c1}-${c2}-${count}-${diagonal}-${horizontal}`, () => {
    const [c, g] = mk(128, 128);
    g.fillStyle = c1;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = c2;
    const s = 128 / count;
    if (diagonal) {
      g.save();
      for (let i = -count * 2; i < count * 2; i += 2) {
        g.beginPath();
        g.moveTo(i * s, 0);
        g.lineTo(i * s + s, 0);
        g.lineTo(i * s + s + 128, 128);
        g.lineTo(i * s + 128, 128);
        g.closePath();
        g.fill();
      }
      g.restore();
    } else if (horizontal) {
      for (let i = 0; i < count; i += 2) g.fillRect(0, i * s, 128, s);
    } else {
      for (let i = 0; i < count; i += 2) g.fillRect(i * s, 0, s, 128);
    }
    return toTex(c);
  });
}

/** Bandes bleu-blanc-rouge (écharpe du maire, drapeau). */
export function tricolor(vertical = true) {
  return cached('tricolor-' + vertical, () => {
    const [c, g] = mk(96, 96);
    ['#1f3fa8', '#ffffff', '#d32f2f'].forEach((col, i) => {
      g.fillStyle = col;
      if (vertical) g.fillRect(i * 32, 0, 32, 96);
      else g.fillRect(0, i * 32, 96, 32);
    });
    return toTex(c);
  });
}

/** Panneau en bois peint avec du texte. */
export function signTexture(lines, opts = {}) {
  const { w = 512, h = 256, bg = '#6b3f22', fg = '#fff3d6', border = '#3d2212', accent = '#e8b64a' } = opts;
  const [c, g] = mk(w, h);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  // planches
  for (let i = 0; i < 4; i++) {
    g.fillStyle = `rgba(0,0,0,${0.05 + rnd() * 0.08})`;
    g.fillRect(0, (i * h) / 4, w, h / 4 - 3);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(0, ((i + 1) * h) / 4 - 3, w, 3);
  }
  g.lineWidth = 14;
  g.strokeStyle = border;
  g.strokeRect(7, 7, w - 14, h - 14);
  g.lineWidth = 3;
  g.strokeStyle = accent;
  g.strokeRect(18, 18, w - 36, h - 36);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((ln, i) => {
    const txt = typeof ln === 'string' ? ln : ln.t;
    let size = typeof ln === 'string' ? (i === 0 ? 54 : 32) : ln.s;
    g.font = `900 ${size}px ${FONT}`;
    while (g.measureText(txt).width > w - 60 && size > 12) {
      size -= 2;
      g.font = `900 ${size}px ${FONT}`;
    }
    const y = h / 2 + (i - (n - 1) / 2) * (h / (n + 0.7));
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillText(txt, w / 2 + 3, y + 3);
    g.fillStyle = (typeof ln !== 'string' && ln.c) || (i === 0 ? fg : accent);
    g.fillText(txt, w / 2, y);
  });
  return toTex(c, { wrap: false });
}

/** Caisse en bois avec étiquette. */
export function crateTexture(label, sub = '') {
  return cached(`crate-${label}-${sub}`, () => {
    const [c, g] = mk(256, 256);
    g.fillStyle = '#b07a45';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = `rgba(${120 + rnd() * 40},${70 + rnd() * 30},${30},0.35)`;
      g.fillRect(0, i * 51, 256, 49);
      g.fillStyle = 'rgba(60,35,15,0.6)';
      g.fillRect(0, i * 51 + 49, 256, 2);
    }
    g.fillStyle = '#7a4d26';
    g.fillRect(0, 0, 256, 22);
    g.fillRect(0, 234, 256, 22);
    g.fillRect(0, 0, 22, 256);
    g.fillRect(234, 0, 22, 256);
    g.save();
    g.translate(128, 128);
    g.rotate(Math.PI / 4);
    g.fillRect(-170, -11, 340, 22);
    g.restore();
    if (label) {
      g.fillStyle = 'rgba(255,240,210,0.92)';
      roundRect(g, 34, 92, 188, 72, 10);
      g.fill();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#b3261e';
      let size = 34;
      g.font = `900 ${size}px ${FONT}`;
      while (g.measureText(label).width > 170) {
        size -= 2;
        g.font = `900 ${size}px ${FONT}`;
      }
      g.fillText(label, 128, sub ? 118 : 128);
      if (sub) {
        g.font = `700 17px ${FONT}`;
        g.fillStyle = '#3a2a1a';
        g.fillText(sub, 128, 146);
      }
    }
    return toTex(c, { wrap: false });
  });
}

/** Pixel-art pour les pulls moches. */
function drawPixels(g, pattern, x, y, px, colors) {
  for (let r = 0; r < pattern.length; r++) {
    for (let k = 0; k < pattern[r].length; k++) {
      const ch = pattern[r][k];
      if (ch === '.' || !colors[ch]) continue;
      g.fillStyle = colors[ch];
      g.fillRect(Math.round(x + k * px), Math.round(y + r * px), Math.ceil(px), Math.ceil(px));
    }
  }
}

const SNOWFLAKE = ['...W...', '.W.W.W.', '..WWW..', 'WWWWWWW', '..WWW..', '.W.W.W.', '...W...'];
const REINDEER = [
  '.B.B........',
  '..BB........',
  '..BBB.......',
  '.RBBB.......',
  '....BBBBBBB.',
  '....BBBBBBBB',
  '....BBBBBBB.',
  '....B.B..B.B',
  '....B.B..B.B',
];
const REINDEER_FACE = [
  'B.B.....B.B',
  '.BB.....BB.',
  '..BBBBBBB..',
  '...BBBBB...',
  '..BWBBBWB..',
  '..BKBBBKB..',
  '...BBBBB...',
  '....BBB....',
  '....RRR....',
  '....RRR....',
];
const MUG = [
  '.FFFFFF..',
  'FFFFFFFF.',
  'YYYYYYYHH',
  'YYYYYYY.H',
  'YYYYYYY.H',
  'YYYYYYYHH',
  'YYYYYYY..',
  '.YYYYY...',
];
const ZIGZAG = (g, y, color, w, amp = 8, step = 16) => {
  g.strokeStyle = color;
  g.lineWidth = 6;
  g.beginPath();
  for (let x = 0; x <= w; x += step) g.lineTo(x, y + ((x / step) % 2 ? amp : -amp));
  g.stroke();
};

function knit(g, w, h, dark) {
  g.strokeStyle = dark;
  g.lineWidth = 1;
  for (let y = 0; y < h; y += 6) {
    for (let x = 0; x < w; x += 6) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 3, y + 4);
      g.lineTo(x + 6, y);
      g.stroke();
    }
  }
}

/** Pull de Gégé : vert, zigzags, flocons et une chope de vin chaud. */
export function sweaterGege() {
  return cached('sw-gege', () => {
    const [c, g] = mk(512, 256);
    g.fillStyle = '#2f8f3e';
    g.fillRect(0, 0, 512, 256);
    knit(g, 512, 256, 'rgba(0,0,0,0.12)');
    g.fillStyle = '#c62828';
    g.fillRect(0, 40, 512, 20);
    ZIGZAG(g, 50, '#ffffff', 512);
    g.fillStyle = '#c62828';
    g.fillRect(0, 196, 512, 22);
    ZIGZAG(g, 207, '#ffffff', 512, 6, 12);
    for (let x = 6; x < 512; x += 46) drawPixels(g, SNOWFLAKE, x, 74, 4, { W: '#ffffff' });
    for (let x = 22; x < 512; x += 46) drawPixels(g, SNOWFLAKE, x, 160, 3, { W: '#f6d34a' });
    // Grosse chope sur le bide (devant = u 0.25)
    drawPixels(g, MUG, 128 - 30, 98, 7, { F: '#ffffff', Y: '#f2b632', H: '#f2b632' });
    return toTex(c, { wrap: true });
  });
}

/** Pull de Dédé : rouge, rennes en farandole et un gros renne au nez rouge devant. */
export function sweaterDede() {
  return cached('sw-dede', () => {
    const [c, g] = mk(512, 256);
    g.fillStyle = '#c0262d';
    g.fillRect(0, 0, 512, 256);
    knit(g, 512, 256, 'rgba(0,0,0,0.14)');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 36, 512, 8);
    g.fillRect(0, 70, 512, 8);
    for (let x = 0; x < 512; x += 40) drawPixels(g, ['..G..', '.GGG.', 'GGGGG'], x + 8, 48, 4, { G: '#2e7d32' });
    for (let x = 0; x < 512; x += 64) drawPixels(g, REINDEER, x + 4, 186, 4, { B: '#ffffff', R: '#ffd34d' });
    g.fillStyle = '#ffffff';
    g.fillRect(0, 226, 512, 8);
    drawPixels(g, REINDEER_FACE, 128 - 36, 92, 6.5, { B: '#8b5a2b', W: '#ffffff', K: '#111111', R: '#ff3b30' });
    return toTex(c, { wrap: true });
  });
}

/** Point doux pour particules / halos. */
export function softDot() {
  return cached('dot', () => {
    const [c, g] = mk(64, 64);
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.8)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return toTex(c, { wrap: false, srgb: false });
  });
}

/** Étoile scintillante. */
export function sparkle() {
  return cached('sparkle', () => {
    const [c, g] = mk(64, 64);
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 30);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.2, 'rgba(255,255,220,0.6)');
    grd.addColorStop(1, 'rgba(255,255,200,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath();
    g.moveTo(32, 2); g.lineTo(35, 29); g.lineTo(62, 32); g.lineTo(35, 35);
    g.lineTo(32, 62); g.lineTo(29, 35); g.lineTo(2, 32); g.lineTo(29, 29);
    g.closePath();
    g.fill();
    return toTex(c, { wrap: false, srgb: false });
  });
}

/** Glace du lac gelé. */
export function iceTexture() {
  return cached('ice', () => {
    const [c, g] = mk(512, 512);
    const grd = g.createRadialGradient(256, 256, 20, 256, 256, 256);
    grd.addColorStop(0, '#bfe3f5');
    grd.addColorStop(0.8, '#9fd0ea');
    grd.addColorStop(1, '#e8f6ff');
    g.fillStyle = grd;
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 26; i++) {
      g.lineWidth = 0.5 + rnd() * 1.5;
      g.beginPath();
      let x = rnd() * 512, y = rnd() * 512;
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (rnd() - 0.5) * 90;
        y += (rnd() - 0.5) * 90;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let i = 0; i < 400; i++) {
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fillRect(rnd() * 512, rnd() * 512, 2, 2);
    }
    return toTex(c, { wrap: false });
  });
}

/**
 * Sol du village peint à la main (par le code) : neige, chemins tassés, place pavée.
 * Le canvas couvre le carré [-55, 55] x [-55, 55] en mètres.
 */
export function groundTexture(paths, plaza) {
  const S = 2048, EXT = 55;
  const [c, g] = mk(S, S);
  const P = (v) => ((v + EXT) / (EXT * 2)) * S;
  const M = (m) => (m / (EXT * 2)) * S;

  g.fillStyle = '#e8eef8';
  g.fillRect(0, 0, S, S);
  // Taches douces (basse fréquence)
  const blot = (n, alphaLight, alphaDark) => {
    const [bc, bg] = mk(n, n);
    const img = bg.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      const v = rnd();
      const light = v > 0.5;
      img.data[i * 4] = light ? 255 : 175;
      img.data[i * 4 + 1] = light ? 255 : 192;
      img.data[i * 4 + 2] = 255;
      img.data[i * 4 + 3] = Math.floor((light ? alphaLight : alphaDark) * 255 * Math.abs(v - 0.5) * 2);
    }
    bg.putImageData(img, 0, 0);
    g.imageSmoothingEnabled = true;
    g.drawImage(bc, 0, 0, S, S);
  };
  blot(48, 0.35, 0.28);
  blot(192, 0.2, 0.14);

  // Chemins de neige tassée
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const p of paths) {
    const draw = (width, color) => {
      g.strokeStyle = color;
      g.lineWidth = M(width);
      g.beginPath();
      g.moveTo(P(p[0][0]), P(p[0][1]));
      for (let i = 1; i < p.length; i++) g.lineTo(P(p[i][0]), P(p[i][1]));
      g.stroke();
    };
    draw(5.2, 'rgba(196,190,196,0.22)');
    draw(3.8, 'rgba(184,174,170,0.32)');
    draw(2.6, 'rgba(170,158,150,0.32)');
  }
  // Traces de pas / de luge sur les chemins
  for (const p of paths) {
    for (let i = 1; i < p.length; i++) {
      const [x0, z0] = p[i - 1], [x1, z1] = p[i];
      const len = Math.hypot(x1 - x0, z1 - z0);
      for (let d = 0; d < len; d += 0.35) {
        const t = d / len;
        const x = x0 + (x1 - x0) * t + (rnd() - 0.5) * 2.2;
        const z = z0 + (z1 - z0) * t + (rnd() - 0.5) * 2.2;
        g.fillStyle = `rgba(120,110,110,${0.08 + rnd() * 0.1})`;
        g.beginPath();
        g.ellipse(P(x), P(z), M(0.09), M(0.15), Math.atan2(x1 - x0, z1 - z0), 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  // Place pavée autour du grand sapin
  const cx = P(plaza.x), cz = P(plaza.z), R = M(plaza.r);
  g.fillStyle = '#7d7c86';
  g.beginPath();
  g.arc(cx, cz, R, 0, Math.PI * 2);
  g.fill();
  for (let ring = 0.6; ring < plaza.r; ring += 0.62) {
    const circ = Math.PI * 2 * ring;
    const n = Math.max(6, Math.floor(circ / 0.62));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + ring;
      const s = 120 + Math.floor(rnd() * 60);
      g.fillStyle = `rgb(${s},${s - 2},${s + 8})`;
      g.save();
      g.translate(cx + Math.cos(a) * M(ring), cz + Math.sin(a) * M(ring));
      g.rotate(a);
      roundRect(g, -M(0.26), -M(0.26), M(0.52), M(0.5), M(0.1));
      g.fill();
      g.restore();
    }
  }
  // Bord de la place
  g.strokeStyle = '#5a5862';
  g.lineWidth = M(0.5);
  g.beginPath();
  g.arc(cx, cz, R, 0, Math.PI * 2);
  g.stroke();
  // Neige qui recouvre les pavés par endroits
  for (let i = 0; i < 140; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * plaza.r * 1.05;
    g.fillStyle = `rgba(240,245,255,${0.35 + rnd() * 0.5})`;
    g.beginPath();
    g.ellipse(cx + Math.cos(a) * M(d), cz + Math.sin(a) * M(d), M(0.3 + rnd() * 1.1), M(0.2 + rnd() * 0.7), rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }

  // Scintillements fins
  const img = g.getImageData(0, 0, S, S);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = rnd();
    if (r < 0.04) {
      d[i] = Math.min(255, d[i] + 22);
      d[i + 1] = Math.min(255, d[i + 1] + 22);
      d[i + 2] = Math.min(255, d[i + 2] + 22);
    } else if (r < 0.1) {
      d[i] -= 10;
      d[i + 1] -= 6;
    }
  }
  g.putImageData(img, 0, 0);

  const t = toTex(c, { wrap: false, aniso: 16 });
  return t;
}

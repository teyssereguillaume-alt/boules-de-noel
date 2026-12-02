// Étape 2 : nouveaux lieux du village.
// PMU « Le Grelot » et remise de la Mairie (visitables), Mairie et son carillon, boulodrome,
// Belvédère derrière son mur de glace, piquet de grève des rennes, stand de confitures,
// usine lointaine (teaser de la zone 2), nains de jardin cachés.
import * as THREE from 'three';
import { signTexture, stones, stripes, tricolor, softDot } from './textures.js';
import { mulberry32 } from './utils.js';
import { IceWall, Bell, FuseSwitch, Gnome, Ornament, Gate } from './props.js';
import { terrainHeight, mergeStatic } from './world.js';

const rnd = mulberry32(2025);
const DIR = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };

export const LAYOUT2 = {
  pmu: { x: 18, z: 10, w: 8, d: 7, wallH: 3.2, roofH: 2.2, facing: 'W', color: 0xd9a43a, roof: 0x8d2a1f, doorW: 1.8, doorH: 2.3 },
  mairie: { x: 17.5, z: -35.5, w: 10, d: 7, wallH: 5.0, roofH: 2.6 },
  remise: { x: 26.5, z: -36, w: 6, d: 6, wallH: 3.0, roofH: 1.8, facing: 'S', doorW: 1.7, doorH: 2.4 },
  boulodrome: { minX: 24.5, maxX: 37.5, minZ: 2.5, maxZ: 8.5, circle: [26.3, 5.5], cochonnet: [34.6, 5.5], rack: [25.6, 1.4] },
  petards: [23.0, 1.4],
  jam: [10.8, -28.6],
  belvedere: { iceWall: { minX: -28.5, maxX: -27.5, minZ: 36.5, maxZ: 39.5, height: 4.6 }, sack: [-33, 35], telescope: [-41.5, 0.8, 42.5] },
  greve: { brasero: [19.3, 31.4], sleigh: [12.8, 33.9] },
  gnomes: [
    { id: 'n1', p: [-23.2, 0, 13.4] },
    { id: 'n2', pmuLocal: [3.0, -2.75] },
    { id: 'n3', p: [-20.6, 0, -8.7] },
    { id: 'n4', p: [-44.6, 0, 33.2] },
    { id: 'n5', remiseLocal: [2.2, -2.2] },
  ],
  reserved: [
    [10, -42, 32, -27],
    [22, 0, 40, 12],
    [-46, 29, -23, 46],
    [-30, 33, -12, 46],
    [9, 29, 24, 38],
  ],
  paths: [
    [[8, -11], [14, -24], [17.5, -28.5]],
    [[21, -29], [26.5, -31.8]],
    [[13, -28.5], [10.8, -27.6]],
    [[20, 9], [24, 6], [26.3, 5.5]],
    [[-14, 25], [-22, 34], [-27, 38]],
    [[9, 22.5], [14, 29], [16.5, 31]],
  ],
};

function m(geo, mat, { cast = true, receive = true } = {}) {
  const o = new THREE.Mesh(geo, mat);
  o.castShadow = cast;
  o.receiveShadow = receive;
  return o;
}

/**
 * Bâtiment dans lequel on peut entrer : murs avec ouverture de porte, sol, toit qui devient
 * transparent quand un lutin est dedans. Coordonnées locales : façade avant vers +Z.
 */
function buildEnterable(w, def) {
  const M = w.M;
  const { x, z, wallH, roofH } = def;
  const W = def.w, D = def.d;
  const base = 0.3, t = 0.3, H = base + wallH;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = DIR[def.facing];
  w.scene.add(g);
  g.updateMatrixWorld(true);
  const outer = new THREE.Group();
  const inner = new THREE.Group();
  g.add(outer, inner);
  const wallMat = def.stone ? M.stone : M.paint(def.color);

  const worldBox = (x0, z0, x1, z1) => {
    const a = g.localToWorld(new THREE.Vector3(x0, 0, z0));
    const b = g.localToWorld(new THREE.Vector3(x1, 0, z1));
    return { minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z) };
  };
  const collide = (x0, y0, z0, x1, y1, z1, opts = {}) => {
    const b = worldBox(x0, z0, x1, z1);
    return w.physics.addBox(b.minX, y0, b.minZ, b.maxX, y1, b.maxZ, { noCam: true, surface: 'wood', ...opts });
  };
  const box = (parent, x0, y0, z0, x1, y1, z1, mat, col = true) => {
    const mesh = m(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    parent.add(mesh);
    if (col) collide(x0, y0, z0, x1, y1, z1);
    return mesh;
  };
  const dw = def.doorW / 2, dh = def.doorH;
  // Soubassement et sol
  box(outer, -W / 2 - 0.15, 0, -D / 2 - 0.15, W / 2 + 0.15, 0.32, D / 2 + 0.15, M.stone, false);
  collide(-W / 2, 0, -D / 2, W / 2, base, D / 2, { surface: 'wood' });
  const floor = m(new THREE.PlaneGeometry(W - 2 * t, D - 2 * t), def.floorMat || M.woodLight, { cast: false });
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = base + 0.01;
  inner.add(floor);
  // Murs
  box(outer, -W / 2, 0, -D / 2, W / 2, H, -D / 2 + t, wallMat);
  box(outer, -W / 2, 0, -D / 2, -W / 2 + t, H, D / 2, wallMat);
  box(outer, W / 2 - t, 0, -D / 2, W / 2, H, D / 2, wallMat);
  box(outer, -W / 2, 0, D / 2 - t, -dw, H, D / 2, wallMat);
  box(outer, dw, 0, D / 2 - t, W / 2, H, D / 2, wallMat);
  box(outer, -dw, base + dh, D / 2 - t, dw, H, D / 2, wallMat);
  // Encadrement de porte
  for (const sx of [-1, 1]) {
    const post = m(new THREE.BoxGeometry(0.2, dh + base, 0.16), M.frame);
    post.position.set(sx * (dw + 0.1), (dh + base) / 2, D / 2 + 0.04);
    outer.add(post);
  }
  const lint = m(new THREE.BoxGeometry(def.doorW + 0.5, 0.2, 0.16), M.frame);
  lint.position.set(0, base + dh + 0.1, D / 2 + 0.04);
  outer.add(lint);
  // Pignons
  const gable = new THREE.Shape();
  gable.moveTo(-W / 2, 0);
  gable.lineTo(W / 2, 0);
  gable.lineTo(0, roofH);
  gable.closePath();
  for (const zz of [-D / 2, D / 2 - t]) {
    const gm = m(new THREE.ExtrudeGeometry(gable, { depth: t, bevelEnabled: false }), wallMat);
    gm.position.set(0, H, zz);
    outer.add(gm);
  }
  // Toit
  const a = Math.atan2(roofH, W / 2);
  const ov = 0.5, th = 0.24;
  const L = (W / 2 + ov) / Math.cos(a);
  const ridgeY = H + roofH;
  for (const s of [-1, 1]) {
    const cx = (s * (Math.cos(a) * L)) / 2, cy = ridgeY - (Math.sin(a) * L) / 2;
    const panel = m(new THREE.BoxGeometry(L, th, D + 0.8), M.roof(def.roof || 0x5d4037));
    panel.position.set(cx, cy + th / 2 / Math.cos(a), 0);
    panel.rotation.z = -s * a;
    outer.add(panel);
    const snow = m(new THREE.BoxGeometry(L * 0.97, 0.2, D + 0.65), M.snow);
    snow.position.set(cx, cy + (th + 0.1) / Math.cos(a), 0);
    snow.rotation.z = -s * a;
    outer.add(snow);
    g.updateMatrixWorld(true);
    const ey = ridgeY - Math.tan(a) * (W / 2 + ov - 0.05) - 0.05;
    if (def.garland !== false) {
      w.garland(g.localToWorld(new THREE.Vector3(s * (W / 2 + ov - 0.05), ey, -D / 2 - 0.3)), g.localToWorld(new THREE.Vector3(s * (W / 2 + ov - 0.05), ey, D / 2 + 0.3)), 0.25, 0.42);
    }
  }
  const roofTop = ridgeY + (th + 0.2) / Math.cos(a);
  const eaveY = roofTop - Math.tan(a) * (W / 2);
  const wb = worldBox(-W / 2, -D / 2, W / 2, D / 2);
  const ridgeAxis = def.facing === 'S' || def.facing === 'N' ? 'z' : 'x';
  w.physics.addRoofBox(wb.minX, wb.minZ, wb.maxX, wb.maxZ, H, eaveY, roofTop, ridgeAxis, { noCam: true, surface: 'wood' });

  // Les matériaux extérieurs deviennent transparents quand on est dedans
  const fadeMats = new Map();
  outer.traverse((o) => {
    if (!o.isMesh) return;
    o.userData.noMerge = true;
    const src = o.material;
    if (!fadeMats.has(src)) {
      const c = src.clone();
      c.transparent = true;
      fadeMats.set(src, c);
    }
    o.material = fadeMats.get(src);
  });
  inner.traverse((o) => { if (o.isMesh) o.userData.noMerge = true; });
  const ib = worldBox(-W / 2 + t, -D / 2 + t, W / 2 - t, D / 2 - t);
  // obstacle pour la caméra quand personne n'est dedans (sinon elle traverserait les murs)
  const camBox = { kind: 'box', minX: wb.minX, maxX: wb.maxX, minY: 0, maxY: roofTop, minZ: wb.minZ, maxZ: wb.maxZ, enabled: true };
  w.physics.camOnly.push(camBox);
  const interior = { bounds: { x0: ib.minX, x1: ib.maxX, z0: ib.minZ, z1: ib.maxZ }, mats: [...fadeMats.values()], dark: !!def.dark, name: def.name, camBox };
  w.interiors.push(interior);
  const fadeMesh = (mesh) => {
    mesh.userData.noMerge = true;
    const src = mesh.material;
    if ([...fadeMats.values()].includes(src)) return;
    if (!fadeMats.has(src)) {
      const c = src.clone();
      c.transparent = true;
      fadeMats.set(src, c);
      interior.mats.push(c);
    }
    mesh.material = fadeMats.get(src);
  };
  return {
    g, outer, inner, base, H, t, W, D, interior,
    L: (lx, ly, lz) => g.localToWorld(new THREE.Vector3(lx, ly, lz)),
    collide, box, fadeMats, fadeMesh,
    addFaded(mesh) {
      outer.add(mesh);
      fadeMesh(mesh);
    },
  };
}

/** Texture animée de l'écran du PMU (course de chevaux). */
function makeTvTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 144;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const g = c.getContext('2d');
  const horses = [0, 1, 2, 3, 4].map((i) => ({ x: 10, v: 0.6 + Math.random() * 0.4, c: ['#e53935', '#fdd835', '#43a047', '#1e88e5', '#ffffff'][i] }));
  let winner = null, pause = 0;
  const draw = (dt) => {
    g.fillStyle = '#2e7d32';
    g.fillRect(0, 0, 256, 144);
    g.fillStyle = '#4caf50';
    for (let i = 0; i < 5; i++) g.fillRect(0, 28 + i * 22, 256, 2);
    g.fillStyle = '#ffffff';
    g.fillRect(228, 24, 4, 112);
    g.fillStyle = '#0d47a1';
    g.fillRect(0, 0, 256, 22);
    g.fillStyle = '#fff';
    g.font = 'bold 13px Trebuchet MS, Arial';
    g.fillText('PRIX DE SAINT-GRELOTTIN · QUINTÉ+', 8, 16);
    if (pause > 0) pause -= dt;
    for (let i = 0; i < horses.length; i++) {
      const h = horses[i];
      if (pause <= 0 && !winner) h.x += (h.v + Math.random() * 0.6) * dt * 38;
      if (h.x > 222 && !winner) winner = i;
      const y = 38 + i * 22;
      g.fillStyle = h.c;
      g.beginPath();
      g.ellipse(h.x, y, 12, 6, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(h.x + 11, y - 5, 5, 4, -0.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#000';
      g.font = 'bold 9px Arial';
      g.fillText(String(i + 1), h.x - 3, y + 3);
    }
    if (winner !== null) {
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.fillRect(40, 56, 176, 34);
      g.fillStyle = '#ffd34d';
      g.font = 'bold 16px Trebuchet MS, Arial';
      g.fillText(`Le ${winner + 1} l'emporte !`, 70, 79);
      pause -= dt;
      if (pause < -3) {
        winner = null;
        pause = 1.5;
        for (const h of horses) { h.x = 10; h.v = 0.6 + Math.random() * 0.4; }
      }
    }
    tex.needsUpdate = true;
  };
  draw(0);
  return { tex, draw };
}

// ------------------------------------------------------------------ PMU
function buildPMU(w) {
  const M = w.M;
  const def = { ...LAYOUT2.pmu, name: 'pmu' };
  const b = buildEnterable(w, def);
  const { inner, L, base } = b;
  const y0 = base;
  const zinc = new THREE.MeshStandardMaterial({ color: 0xb8c0c8, metalness: 0.8, roughness: 0.3, envMap: w.game.envMap });
  // Comptoir en zinc
  const counter = m(new THREE.BoxGeometry(5.0, 1.0, 0.7), M.woodDark);
  counter.position.set(-0.5, y0 + 0.5, -1.95);
  inner.add(counter);
  const top = m(new THREE.BoxGeometry(5.1, 0.08, 0.85), zinc);
  top.position.set(-0.5, y0 + 1.04, -1.95);
  inner.add(top);
  b.collide(-3.0, 0, -2.3, 2.0, y0 + 1.08, -1.6);
  // Étagère à bouteilles
  const shelf = m(new THREE.BoxGeometry(5.5, 0.08, 0.3), M.woodDark);
  shelf.position.set(-0.4, y0 + 1.7, -3.05);
  inner.add(shelf);
  const shelf2 = shelf.clone();
  shelf2.position.y = y0 + 2.25;
  inner.add(shelf2);
  const bottleCols = [0x2e7d32, 0xf9a825, 0x6d4c41, 0xc62828, 0xffffff, 0x1565c0];
  for (let i = 0; i < 18; i++) {
    const bt = m(new THREE.CylinderGeometry(0.06, 0.07, 0.32, 8), M.plain(bottleCols[i % 6], { roughness: 0.15, metalness: 0.1 }), { cast: false });
    bt.position.set(-2.9 + (i % 9) * 0.62 + rnd() * 0.1, y0 + (i < 9 ? 1.9 : 2.45), -3.05);
    inner.add(bt);
  }
  // Tabourets
  for (const lx of [-2.4, -1.2, 0, 1.2]) {
    const st = m(new THREE.CylinderGeometry(0.22, 0.18, 0.08, 12), M.red);
    st.position.set(lx, y0 + 0.75, -1.1);
    inner.add(st);
    const leg = m(new THREE.CylinderGeometry(0.04, 0.06, 0.72, 6), M.iron);
    leg.position.set(lx, y0 + 0.36, -1.1);
    inner.add(leg);
    b.collide(lx - 0.2, 0, -1.3, lx + 0.2, y0 + 0.78, -0.9);
  }
  // Tables rondes et chaises
  for (const [lx, lz] of [[-2.5, 1.6], [1.4, 1.9]]) {
    const tb = m(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 16), M.woodLight);
    tb.position.set(lx, y0 + 0.78, lz);
    inner.add(tb);
    const ft = m(new THREE.CylinderGeometry(0.06, 0.25, 0.75, 8), M.iron);
    ft.position.set(lx, y0 + 0.38, lz);
    inner.add(ft);
    b.collide(lx - 0.45, 0, lz - 0.45, lx + 0.45, y0 + 0.81, lz + 0.45);
    const glass = m(new THREE.CylinderGeometry(0.05, 0.04, 0.14, 8), M.plain(0xfff3c4, { transparent: true, opacity: 0.8, roughness: 0.1 }), { cast: false });
    glass.position.set(lx + 0.15, y0 + 0.88, lz);
    inner.add(glass);
    for (const ang of [0.6, 2.4, 4.2]) {
      const ch = m(new THREE.BoxGeometry(0.4, 0.06, 0.4), M.woodDark);
      ch.position.set(lx + Math.cos(ang) * 0.85, y0 + 0.45, lz + Math.sin(ang) * 0.85);
      inner.add(ch);
    }
  }
  // Baby-foot
  const bf = m(new THREE.BoxGeometry(1.25, 0.25, 0.75), M.plain(0x2e7d32, { roughness: 0.7 }));
  bf.position.set(2.6, y0 + 0.82, -0.4);
  inner.add(bf);
  const bfFrame = m(new THREE.BoxGeometry(1.3, 0.7, 0.8), M.woodDark);
  bfFrame.position.set(2.6, y0 + 0.35, -0.4);
  inner.add(bfFrame);
  for (let i = 0; i < 4; i++) {
    const rod = m(new THREE.CylinderGeometry(0.015, 0.015, 1.1, 6), M.iron, { cast: false });
    rod.rotation.x = Math.PI / 2;
    rod.position.set(2.1 + i * 0.32, y0 + 0.95, -0.4);
    inner.add(rod);
    for (let k = -1; k <= 1; k++) {
      const pl = m(new THREE.BoxGeometry(0.05, 0.14, 0.05), M.plain(i % 2 ? 0xc62828 : 0x1565c0), { cast: false });
      pl.position.set(2.1 + i * 0.32, y0 + 0.9, -0.4 + k * 0.2);
      inner.add(pl);
    }
  }
  b.collide(1.95, 0, -0.8, 3.25, y0 + 0.97, 0.0);
  // Écran PMU (course de chevaux en direct)
  const tv = makeTvTexture();
  w.tv = tv;
  const screen = m(new THREE.PlaneGeometry(1.6, 0.9), new THREE.MeshStandardMaterial({ map: tv.tex, emissive: 0xffffff, emissiveMap: tv.tex, emissiveIntensity: 0.9, roughness: 0.5 }), { cast: false });
  screen.position.set(-3.68, y0 + 2.2, -0.9);
  screen.rotation.y = Math.PI / 2;
  inner.add(screen);
  const tvBox = m(new THREE.BoxGeometry(0.12, 1.0, 1.7), M.iron);
  tvBox.position.set(-3.75, y0 + 2.2, -0.9);
  inner.add(tvBox);
  // Fléchettes et affiches
  const dart = m(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 20), new THREE.MeshStandardMaterial({ map: stripes('#111111', '#f5f0e0', 8, false, false), roughness: 0.7 }), { cast: false });
  dart.rotation.z = Math.PI / 2;
  dart.position.set(3.67, y0 + 1.7, 1.2);
  inner.add(dart);
  const poster = (lines, lx, lz, ry, bg) => {
    const p = m(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshStandardMaterial({ map: signTexture(lines, { w: 512, h: 256, bg }), roughness: 0.7 }), { cast: false });
    p.position.set(lx, y0 + 1.85, lz);
    p.rotation.y = ry;
    inner.add(p);
  };
  poster(['TIERCÉ · QUARTÉ · QUINTÉ+', 'Ici on parie aussi sur la météo'], 3.68, -1.6, -Math.PI / 2, '#0d47a1');
  poster(['KARAOKÉ', 'Suspendu depuis l\'incident de 2011'], -3.68, 1.6, Math.PI / 2, '#6a1b9a');
  // Lampes
  for (const lx of [-1.8, 1.6]) {
    const lamp = m(new THREE.CylinderGeometry(0.25, 0.35, 0.25, 10), M.lantern, { cast: false });
    lamp.position.set(lx, b.H - 0.4, 0.4);
    inner.add(lamp);
  }
  // Paillasson
  const mat = m(new THREE.PlaneGeometry(1.4, 0.7), new THREE.MeshStandardMaterial({ map: signTexture(['BIENVENUE'], { w: 256, h: 128, bg: '#6d4c41' }), roughness: 1 }), { cast: false });
  mat.rotation.x = -Math.PI / 2;
  mat.position.set(0, 0.02, b.D / 2 + 0.6);
  b.g.add(mat);
  // Fenêtres latérales (décor extérieur)
  for (const sx of [-1, 1]) {
    for (const lz of [-1.6, 1.6]) w.window(b.outer, sx * (b.W / 2 + 0.02), base + 1.6, lz, (sx * Math.PI) / 2, 0x1565c0);
  }
  const toFade = [];
  b.outer.traverse((o) => { if (o.isMesh) toFade.push(o); });
  toFade.forEach((o) => b.fadeMesh(o));
  // Boule à facettes suspendue (boule lumineuse)
  const discoPos = L(0.4, 2.85, 0.6);
  const chain = m(new THREE.CylinderGeometry(0.015, 0.015, b.H - 2.85 + 0.2, 4), M.iron, { cast: false });
  chain.position.set(0.4, (b.H + 2.85) / 2 + 0.25, 0.6);
  chain.userData.keep = true;
  inner.add(chain);
  w.discoChain = chain;
  w.discoPos = discoPos;
  w.pmu = b;
  // Enseigne au-dessus de la porte
  const tex = signTexture(['PMU · LE GRELOT', 'Bar · Tabac · Loto · Vin chaud'], { bg: '#7a1f1f', accent: '#ffd34d' });
  const sg = m(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: 0x220000 }), { cast: false });
  sg.position.set(0, base + LAYOUT2.pmu.wallH + 0.15, b.D / 2 + 0.12);
  b.addFaded(sg);
  mergeStatic(b.inner, true);
  mergeStatic(b.outer, true);
  return b;
}

// ------------------------------------------------------------------ Mairie et remise
function buildMairie(w) {
  const M = w.M;
  const D = LAYOUT2.mairie;
  const x0 = D.x - D.w / 2, x1 = D.x + D.w / 2, z0 = D.z - D.d / 2, z1 = D.z + D.d / 2;
  const stoneLight = new THREE.MeshStandardMaterial({ color: 0xeee3cf, map: M.stone.map, roughness: 0.95 });
  const g = new THREE.Group();
  w.static.add(g);
  const add = (mesh) => { g.add(mesh); return mesh; };
  const body = add(m(new THREE.BoxGeometry(D.w, D.wallH, D.d), stoneLight));
  body.position.set(D.x, D.wallH / 2, D.z);
  // corniche et soubassement
  const corn = add(m(new THREE.BoxGeometry(D.w + 0.4, 0.3, D.d + 0.4), M.frame));
  corn.position.set(D.x, D.wallH, D.z);
  const socle = add(m(new THREE.BoxGeometry(D.w + 0.3, 0.6, D.d + 0.3), M.stone));
  socle.position.set(D.x, 0.3, D.z);
  // toit à quatre pans (approché par une pyramide écrasée)
  const roof = add(m(new THREE.ConeGeometry(Math.hypot(D.w, D.d) / 2 + 0.4, D.roofH, 4, 1), M.roof(0x37474f)));
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1, 1, D.d / D.w);
  roof.position.set(D.x, D.wallH + D.roofH / 2 + 0.15, D.z);
  const rsnow = add(m(new THREE.ConeGeometry(Math.hypot(D.w, D.d) / 2 - 0.3, D.roofH * 0.6, 4, 1), M.snow));
  rsnow.rotation.y = Math.PI / 4;
  rsnow.scale.set(1, 1, D.d / D.w);
  rsnow.position.set(D.x, D.wallH + D.roofH * 0.72, D.z);
  // Clocheton avec horloge
  const tower = add(m(new THREE.BoxGeometry(1.8, 2.4, 1.8), stoneLight));
  tower.position.set(D.x, D.wallH + D.roofH + 0.6, D.z + 0.5);
  const clockTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const gg = c.getContext('2d');
    gg.fillStyle = '#f5f0e0';
    gg.beginPath(); gg.arc(64, 64, 60, 0, Math.PI * 2); gg.fill();
    gg.strokeStyle = '#222'; gg.lineWidth = 6; gg.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      gg.fillStyle = '#222';
      gg.fillRect(64 + Math.cos(a) * 48 - 3, 64 + Math.sin(a) * 48 - 3, 6, 6);
    }
    gg.lineWidth = 6; gg.beginPath(); gg.moveTo(64, 64); gg.lineTo(64, 22); gg.stroke();
    gg.lineWidth = 8; gg.beginPath(); gg.moveTo(64, 64); gg.lineTo(88, 70); gg.stroke();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const clock = add(m(new THREE.CircleGeometry(0.7, 24), new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.5, emissive: 0x332a10 }), { cast: false }));
  clock.position.set(D.x, D.wallH + D.roofH + 0.75, D.z + 1.41);
  const spire = add(m(new THREE.ConeGeometry(1.45, 1.8, 4), M.roof(0x37474f)));
  spire.rotation.y = Math.PI / 4;
  spire.position.set(D.x, D.wallH + D.roofH + 2.7, D.z + 0.5);
  // Drapeau
  const pole = add(m(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), M.iron));
  pole.position.set(D.x, D.wallH + D.roofH + 4.6, D.z + 0.5);
  const flagGeo = new THREE.PlaneGeometry(1.4, 0.9, 8, 1);
  const flag = m(flagGeo, new THREE.MeshStandardMaterial({ map: tricolor(true), side: THREE.DoubleSide, roughness: 0.8 }), { cast: false });
  flag.position.set(D.x + 0.72, D.wallH + D.roofH + 5.3, D.z + 0.5);
  flag.userData.noMerge = true;
  w.scene.add(flag);
  w.flag = flag;
  // Porte, fenêtres hautes, inscription
  const door = add(m(new THREE.BoxGeometry(2.0, 2.8, 0.2), M.woodDark));
  door.position.set(D.x, 0.6 + 1.4, z1 + 0.05);
  for (const sx of [-1, 1]) {
    const col = add(m(new THREE.CylinderGeometry(0.22, 0.25, 3.4, 12), M.frame));
    col.position.set(D.x + sx * 1.5, 0.6 + 1.7, z1 + 0.3);
  }
  const fronton = add(m(new THREE.BoxGeometry(3.8, 0.4, 0.7), M.frame));
  fronton.position.set(D.x, 3.6, z1 + 0.25);
  for (const lx of [-3.6, 3.6]) {
    for (const ly of [1.9, 3.7]) w.window(g, D.x + lx, ly, z1 + 0.02, 0, 0x1f3fa8);
  }
  const sign = add(m(new THREE.PlaneGeometry(4.6, 1.1), new THREE.MeshStandardMaterial({ map: signTexture(['MAIRIE', 'Liberté · Égalité · Boules de Noël'], { bg: '#1f3fa8', accent: '#ffffff', fg: '#ffffff' }), roughness: 0.6 }), { cast: false }));
  sign.position.set(D.x, 6.2, z1 + 0.05);
  sign.position.y = D.wallH - 0.6;
  sign.position.z = z1 + 0.04;
  w.physics.addBox(x0, 0, z0, x1, D.wallH + 0.3, z1, { surface: 'stone', name: 'mairie' });
  w.physics.addBox(D.x - 1.9, 0, z1, D.x + 1.9, 0.6, z1 + 0.8, { surface: 'stone', noCam: true });
  const stepM = add(m(new THREE.BoxGeometry(3.8, 0.6, 0.8), M.stone));
  stepM.position.set(D.x, 0.3, z1 + 0.4);

  // Poutre du carillon + 3 cloches-cibles
  const beam = add(m(new THREE.BoxGeometry(8.4, 0.3, 0.4), M.woodDark));
  beam.position.set(D.x, 4.95, z1 + 0.2);
  w.bells = [-2.6, 0, 2.6].map((dx, i) => new Bell(w.game, new THREE.Vector3(D.x + dx, 4.25, z1 + 0.05), i));
  w.sign([D.x + 5.8, z1 + 2.6], -0.4, ['LE CARILLON', 'Trois cloches en même temps = ouverture de la remise'], 2.4);

  // Illuminations « JOYEUX NOËL » (éteintes au départ)
  const illumTex = (() => {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 160;
    const gg = c.getContext('2d');
    gg.font = '900 120px Trebuchet MS, Arial';
    gg.textAlign = 'center';
    gg.textBaseline = 'middle';
    gg.fillStyle = '#ffffff';
    gg.fillText('JOYEUX NOËL', 512, 84);
    const img = gg.getImageData(0, 0, 1024, 160);
    gg.clearRect(0, 0, 1024, 160);
    const cols = ['#ff3b3b', '#ffd23f', '#3bd16f', '#3b8bff', '#ff7be5'];
    let k = 0;
    for (let y = 6; y < 160; y += 11) {
      for (let x = 6; x < 1024; x += 11) {
        if (img.data[(y * 1024 + x) * 4] > 128) {
          gg.fillStyle = cols[k++ % cols.length];
          gg.beginPath(); gg.arc(x, y, 4.2, 0, Math.PI * 2); gg.fill();
        }
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const illumMat = new THREE.MeshStandardMaterial({ color: 0x777777, map: illumTex, emissive: 0xffffff, emissiveMap: illumTex, emissiveIntensity: 0, transparent: true, alphaTest: 0.2, roughness: 0.8, toneMapped: false });
  const illum = m(new THREE.PlaneGeometry(7.5, 1.17), illumMat, { cast: false });
  illum.position.set(D.x, D.wallH + 1.1, z1 + 0.6);
  illum.userData.noMerge = true;
  w.scene.add(illum);
  w.illumMat = illumMat;
  // Guirlandes de façade (éteintes tant que les fusibles ne sont pas réarmés)
  const N = 60;
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), N);
  const d = new THREE.Object3D();
  const cols = [0xff3b3b, 0xffd23f, 0x3bd16f, 0x3b8bff, 0xff7be5];
  w.mairieBulbCols = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const xx = x0 - 0.1 + t * (D.w + 0.2);
    const yy = D.wallH - 0.15 - Math.sin(((t * 4) % 1) * Math.PI) * 0.5;
    d.position.set(xx, yy, z1 + 0.25);
    d.updateMatrix();
    im.setMatrixAt(i, d.matrix);
    w.mairieBulbCols.push(new THREE.Color(cols[i % 5]));
    im.setColorAt(i, new THREE.Color(0.05, 0.05, 0.05));
  }
  im.instanceColor.needsUpdate = true;
  w.scene.add(im);
  w.mairieBulbs = im;
}

function buildRemise(w) {
  const M = w.M;
  const def = { ...LAYOUT2.remise, stone: true, roof: 0x4e4e52, garland: false, dark: true, name: 'remise', floorMat: M.stone };
  const b = buildEnterable(w, def);
  const { inner, L, base } = b;
  // Porte coulissante (fermée tant que le carillon n'a pas sonné)
  const dp = L(0, 0, b.D / 2 - b.t - 0.3);
  w.remiseDoor = new Gate(w.game, { x: dp.x, z: dp.z, width: def.doorW - 0.1, height: def.doorH + base - 0.05 });
  w.remiseDoor.group.traverse((o) => { if (o.isMesh) o.userData.noMerge = true; });
  // Étagères et bric-à-brac
  const shelf = (lx0, lz0, lx1, lz1, topY) => {
    const sh = m(new THREE.BoxGeometry(lx1 - lx0, 0.08, lz1 - lz0), M.woodDark);
    sh.position.set((lx0 + lx1) / 2, topY - 0.04, (lz0 + lz1) / 2);
    inner.add(sh);
    for (const lx of [lx0 + 0.05, lx1 - 0.05]) {
      const leg = m(new THREE.BoxGeometry(0.08, topY, 0.08), M.woodDark);
      leg.position.set(lx, topY / 2, (lz0 + lz1) / 2);
      inner.add(leg);
    }
    b.collide(lx0, 0, lz0, lx1, topY, lz1);
  };
  shelf(-2.65, -2.7, -0.6, -2.15, 1.5);
  shelf(-2.7, 0.4, -2.15, 2.0, 1.1);
  const cartonMat = M.plain(0xb08850, { roughness: 0.9 });
  for (const [lx, ly, lz, s] of [[-2.2, 1.5, -2.45, 0.5], [-1.2, 1.5, -2.45, 0.42], [-2.45, 1.1, 0.9, 0.45], [-2.45, 1.1, 1.6, 0.38], [1.9, 0.3, 2.1, 0.6], [2.3, 0.3, 1.4, 0.5]]) {
    const c = m(new THREE.BoxGeometry(s, s * 0.8, s), cartonMat);
    c.position.set(lx, base + ly - 0.3 + s * 0.4, lz);
    inner.add(c);
  }
  const label = m(new THREE.PlaneGeometry(0.5, 0.2), new THREE.MeshStandardMaterial({ map: signTexture(['GUIRLANDES 1987'], { w: 256, h: 100, bg: '#b08850', fg: '#3a2a1a' }) }), { cast: false });
  label.position.set(-2.2, base + 1.55, -2.19);
  inner.add(label);
  // Vieille statue de renne en plastique
  const deer = m(new THREE.SphereGeometry(0.4, 10, 8), M.plain(0x8d5a3b));
  deer.scale.set(1.3, 0.8, 0.6);
  deer.position.set(1.2, base + 0.9, -2.2);
  inner.add(deer);
  // Tableau électrique décoratif
  const panel = m(new THREE.BoxGeometry(1.0, 1.2, 0.1), M.plain(0x9aa0a8, { metalness: 0.5, roughness: 0.5 }));
  panel.position.set(-0.4 + 1.6, base + 1.7, -2.65);
  inner.add(panel);
  const danger = m(new THREE.PlaneGeometry(0.5, 0.3), new THREE.MeshStandardMaterial({ map: signTexture(['DANGER'], { w: 256, h: 128, bg: '#ffd34d', fg: '#111111' }) }), { cast: false });
  danger.position.set(1.2, base + 2.15, -2.59);
  inner.add(danger);
  // 3 fusibles
  w.fuses = [
    new FuseSwitch(w.game, L(-2.64, base + 1.3, -0.6), DIR.S + Math.PI / 2, 0),
    new FuseSwitch(w.game, L(0.5, base + 1.3, -2.64), 0, 1),
    new FuseSwitch(w.game, L(2.64, base + 1.3, 0.4), -Math.PI / 2, 2),
  ];
  w.remise = b;
  mergeStatic(b.inner, true);
  mergeStatic(b.outer, true);
  w.sign([LAYOUT2.remise.x - 4.2, LAYOUT2.remise.z + 4.2], 0.2, ['REMISE MUNICIPALE', 'Ouverture : quand le carillon sonne'], 2.2);
}

// ------------------------------------------------------------------ boulodrome
function buildBoulodrome(w) {
  const M = w.M;
  const B = LAYOUT2.boulodrome;
  const gravel = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#c9b48a';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3000; i++) {
      const v = 150 + Math.floor(rnd() * 90);
      g.fillStyle = `rgb(${v},${v - 18},${v - 50})`;
      g.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 2, 2 + rnd() * 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 2);
    return t;
  })();
  const gm = new THREE.MeshStandardMaterial({ map: gravel, roughness: 1 });
  const ground = m(new THREE.BoxGeometry(B.maxX - B.minX, 0.06, B.maxZ - B.minZ), gm, { cast: false });
  ground.position.set((B.minX + B.maxX) / 2, 0.03, (B.minZ + B.maxZ) / 2);
  w.static.add(ground);
  w.physics.addBox(B.minX, 0, B.minZ, B.maxX, 0.06, B.maxZ, { surface: 'gravel', noCam: true, name: 'boulodrome' });
  // Bordures en bois (on les enjambe sans problème)
  const border = (x0, z0, x1, z1) => {
    const b = m(new THREE.BoxGeometry(x1 - x0, 0.28, z1 - z0), M.woodDark);
    b.position.set((x0 + x1) / 2, 0.14, (z0 + z1) / 2);
    w.static.add(b);
    w.physics.addBox(x0, 0, z0, x1, 0.28, z1, { surface: 'wood', noCam: true });
  };
  border(B.minX - 0.2, B.minZ - 0.2, B.maxX + 0.2, B.minZ);
  border(B.minX - 0.2, B.maxZ, B.maxX + 0.2, B.maxZ + 0.2);
  border(B.maxX, B.minZ, B.maxX + 0.2, B.maxZ);
  border(B.minX - 0.2, B.minZ, B.minX, B.maxZ);
  // Cercle de lancer peint et cochonnet
  const [cx, cz] = B.circle;
  const ring = m(new THREE.TorusGeometry(0.5, 0.04, 6, 24), M.plain(0xffffff), { cast: false });
  ring.rotation.x = Math.PI / 2;
  ring.position.set(cx, 0.07, cz);
  w.static.add(ring);
  const [kx, kz] = B.cochonnet;
  const coch = m(new THREE.SphereGeometry(0.09, 12, 10), M.plain(0xe8b04a, { roughness: 0.5 }));
  coch.position.set(kx, 0.15, kz);
  coch.userData.noMerge = true;
  w.scene.add(coch);
  const cochHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xffd34d, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  cochHalo.position.set(kx, 0.2, kz);
  cochHalo.scale.setScalar(0.9);
  w.scene.add(cochHalo);
  // Cercle « 1 mètre » autour du cochonnet
  const goal = m(new THREE.RingGeometry(0.97, 1.03, 40), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.55 }), { cast: false });
  goal.rotation.x = -Math.PI / 2;
  goal.position.set(kx, 0.075, kz);
  goal.userData.noMerge = true;
  w.scene.add(goal);
  // Râtelier à boules
  const [rx, rz] = B.rack;
  const rack = m(new THREE.BoxGeometry(1.8, 0.1, 0.6), M.woodLight);
  rack.position.set(rx, 0.6, rz);
  w.static.add(rack);
  for (const sx of [-0.8, 0.8]) {
    const leg = m(new THREE.BoxGeometry(0.08, 0.6, 0.5), M.woodDark);
    leg.position.set(rx + sx, 0.3, rz);
    w.static.add(leg);
  }
  w.physics.addBox(rx - 0.9, 0, rz - 0.3, rx + 0.9, 0.65, rz + 0.3, { surface: 'wood', noCam: true });
  w.sign([B.maxX - 1, B.maxZ + 1.4], Math.PI, ['BOULODROME', 'Concours de Tonton Jacky · Pointeurs bienvenus'], 2.6);
  // Caisse de pétards de Tonton Jacky (distributeur de boules explosives)
  const [px, pz] = LAYOUT2.petards;
  w.petardCrate = { pos: new THREE.Vector3(px, 0, pz) };
  const tex = signTexture(['PÉTARDS', 'Propriété de Tonton Jacky'], { w: 256, h: 128, bg: '#b71c1c' });
  const crate = m(new THREE.BoxGeometry(1.1, 0.9, 1.1), [M.woodDark, M.woodDark, M.woodDark, M.woodDark, new THREE.MeshStandardMaterial({ map: tex }), M.woodDark]);
  crate.position.set(px, 0.45, pz);
  crate.userData.noMerge = true;
  w.scene.add(crate);
  w.physics.addBox(px - 0.55, 0, pz - 0.55, px + 0.55, 0.9, pz + 0.55, { surface: 'wood', noCam: true });
  // Chaise pliante de Jacky
  const chair = m(new THREE.BoxGeometry(0.6, 0.08, 0.6), M.plain(0x1e88e5));
  chair.position.set(22.4, 0.5, 10.4);
  w.static.add(chair);
}

// ------------------------------------------------------------------ Belvédère
function buildBelvedere(w) {
  const M = w.M;
  const rock = new THREE.MeshStandardMaterial({ color: 0x7d8796, roughness: 1, flatShading: true });
  const H = 4.6;
  const wall = (x0, z0, x1, z1) => {
    w.physics.addBox(x0, 0, z0, x1, H, z1, { surface: 'stone', name: 'rocks' });
    const len = Math.max(x1 - x0, z1 - z0);
    const alongX = x1 - x0 > z1 - z0;
    const n = Math.ceil(len / 1.6);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        const r = 1.1 + rnd() * 0.7;
        const b = m(new THREE.DodecahedronGeometry(r, 0), rock);
        const t = (i + 0.5) / n;
        const px = alongX ? x0 + t * (x1 - x0) : (x0 + x1) / 2 + (rnd() - 0.5) * 0.3;
        const pz = alongX ? (z0 + z1) / 2 + (rnd() - 0.5) * 0.3 : z0 + t * (z1 - z0);
        b.position.set(px, 0.6 + k * 1.45, pz);
        b.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
        b.scale.y = 0.85;
        w.static.add(b);
        if (k === 2) {
          const cap = m(new THREE.SphereGeometry(r * 0.75, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.snow);
          cap.position.set(px, 0.6 + k * 1.45 + r * 0.55, pz);
          cap.scale.y = 0.5;
          w.static.add(cap);
        }
      }
    }
  };
  wall(-45.8, 30.6, -28.6, 31.8);
  wall(-28.6, 30.6, -27.4, 36.5);
  wall(-28.6, 39.5, -27.4, 45.8);
  // Mur de glace (destructible)
  w.iceWall = new IceWall(w.game, LAYOUT2.belvedere.iceWall);
  w.sign([-25.6, 41.6], -Math.PI / 2 + 0.3, ['BELVÉDÈRE', 'Vue imprenable · Accès gelé'], 2.2);
  // Terrasse et marches
  const terrace = m(new THREE.BoxGeometry(6, 0.8, 6), M.stone);
  terrace.position.set(-40.5, 0.4, 41.5);
  w.static.add(terrace);
  const tsnow = m(new THREE.BoxGeometry(5.9, 0.06, 5.9), M.snow);
  tsnow.position.set(-40.5, 0.81, 41.5);
  w.static.add(tsnow);
  w.physics.addBox(-43.5, 0, 38.5, -37.5, 0.8, 44.5, { surface: 'stone', noCam: true });
  const step = m(new THREE.BoxGeometry(1.0, 0.4, 3), M.stone);
  step.position.set(-37.0, 0.2, 41.5);
  w.static.add(step);
  w.physics.addBox(-37.5, 0, 40, -36.5, 0.4, 43, { surface: 'stone', noCam: true });
  // Banc
  const bench = m(new THREE.BoxGeometry(1.8, 0.1, 0.5), M.woodLight);
  bench.position.set(-40.6, 1.3, 39.2);
  w.static.add(bench);
  // Longue-vue en laiton
  const [tx, ty, tz] = LAYOUT2.belvedere.telescope;
  const tg = new THREE.Group();
  tg.position.set(tx, ty, tz);
  for (const ang of [0, 2.1, 4.2]) {
    const leg = m(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 5), M.woodDark);
    leg.position.set(Math.cos(ang) * 0.25, 0.6, Math.sin(ang) * 0.25);
    leg.rotation.set(Math.sin(ang) * 0.3, 0, -Math.cos(ang) * 0.3);
    tg.add(leg);
  }
  const tube = m(new THREE.CylinderGeometry(0.07, 0.11, 1.0, 12), w.M.goldTrim);
  tube.position.y = 1.3;
  tube.rotation.set(0.95, 0, 0);
  tube.rotation.order = 'YXZ';
  tg.rotation.y = Math.PI * 0.85;
  tg.add(tube);
  w.static.add(tg);
  w.physics.addCylinder(tx, tz, 0.35, 0, ty + 1.4, { noCam: true });
  w.telescopePos = new THREE.Vector3(tx, ty, tz);
  // Sac du voleur et grosses empreintes
  const [sx, sz] = LAYOUT2.belvedere.sack;
  const sack = m(new THREE.SphereGeometry(0.45, 12, 10), M.plain(0xb89a68, { roughness: 1 }));
  sack.scale.set(1, 0.8, 1.1);
  sack.position.set(sx, 0.35, sz);
  w.static.add(sack);
  const knot = m(new THREE.ConeGeometry(0.18, 0.35, 8), M.plain(0xb89a68, { roughness: 1 }));
  knot.position.set(sx, 0.8, sz);
  w.static.add(knot);
  const lbl = m(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshStandardMaterial({ map: signTexture(['USINE'], { w: 256, h: 128, bg: '#b89a68', fg: '#3a2a1a' }) }), { cast: false });
  lbl.position.set(sx, 0.4, sz + 0.5);
  w.static.add(lbl);
  w.physics.addCylinder(sx, sz, 0.45, 0, 0.7, { noCam: true });
  w.sackPos = new THREE.Vector3(sx, 0, sz);
  const print = new THREE.MeshBasicMaterial({ color: 0x8090ad, transparent: true, opacity: 0.55, depthWrite: false });
  for (let i = 0; i < 9; i++) {
    const p = m(new THREE.CircleGeometry(0.28, 10), print, { cast: false });
    p.scale.set(1, 1.7, 1);
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = 0.9;
    p.position.set(sx - 1.2 - i * 1.0 + (i % 2) * 0.3, 0.012, sz - 0.4 - i * 0.35 - (i % 2) * 0.35);
    p.userData.noMerge = true;
    w.scene.add(p);
  }
}

/** L'usine du Père Noël, au loin dans la montagne (zone 2). */
function buildFactory(w) {
  const x = -96, z = -150;
  const y = terrainHeight(x, z) - 1;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = 0.5;
  const wall = new THREE.MeshStandardMaterial({ color: 0x5b4a5e, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(26, 12, 14), wall);
  body.position.y = 6;
  g.add(body);
  for (let i = 0; i < 4; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(6.5, 3, 14), wall);
    tooth.position.set(-9.75 + i * 6.5, 13, 0);
    tooth.rotation.z = 0.35;
    g.add(tooth);
  }
  const win = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffb347, emissiveIntensity: 2.6 });
  for (let i = 0; i < 6; i++) {
    for (let r = 0; r < 2; r++) {
      const wd = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6), win);
      wd.position.set(-10 + i * 4, 4 + r * 4, 7.05);
      g.add(wd);
    }
  }
  for (let i = 0; i < 3; i++) {
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 12, 10), new THREE.MeshStandardMaterial({ color: 0x8d3b2f, roughness: 0.9 }));
    ch.position.set(-8 + i * 7, 16, -3);
    g.add(ch);
    const smoke = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0x9aa2b8, transparent: true, opacity: 0.55, depthWrite: false }));
    smoke.position.set(-8 + i * 7, 25 + i, -3);
    smoke.scale.set(9, 14, 1);
    g.add(smoke);
  }
  const signTex = signTexture(['USINE'], { w: 512, h: 160, bg: '#1a0a10', fg: '#ff3b3b', accent: '#ff3b3b' });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.4), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 2.2 }));
  sign.position.set(0, 18.5, 7.2);
  g.add(sign);
  w.scene.add(g);
  g.updateMatrixWorld(true);
  w.factoryPos = g.localToWorld(new THREE.Vector3(0, 10, 0));
}

// ------------------------------------------------------------------ piquet de grève, confitures
function buildGreve(w) {
  const M = w.M;
  const [bx, bz] = LAYOUT2.greve.brasero;
  const drum = m(new THREE.CylinderGeometry(0.36, 0.36, 0.95, 14), M.plain(0x5d6a75, { metalness: 0.4, roughness: 0.6 }));
  drum.position.set(bx, 0.48, bz);
  w.static.add(drum);
  const coals = m(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 12), new THREE.MeshStandardMaterial({ color: 0x220800, emissive: 0xff5a10, emissiveIntensity: 2.2 }), { cast: false });
  coals.position.set(bx, 0.93, bz);
  w.static.add(coals);
  w.physics.addCylinder(bx, bz, 0.38, 0, 0.95, { noCam: true });
  w.braseroPos = new THREE.Vector3(bx, 1.0, bz);
  // Banderole
  const tex = signTexture(['RENNES EN GRÈVE', 'Non à la tournée de 24 h sans pause carotte !'], { w: 1024, h: 256, bg: '#f5f0e0', fg: '#b71c1c', accent: '#222222', border: '#b71c1c' });
  const banner = m(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8 }), { cast: false });
  banner.position.set(17.3, 2.5, 34.8);
  banner.rotation.y = Math.PI;
  banner.userData.noMerge = true;
  w.scene.add(banner);
  for (const px of [14.6, 20.0]) w.pole(px, 34.8, 3.3);
  // Traîneau du Père Noël (vide, évidemment)
  const [sx, sz] = LAYOUT2.greve.sleigh;
  const sg = new THREE.Group();
  sg.position.set(sx, 0, sz);
  sg.rotation.y = -0.35;
  const red = M.plain(0xb71c1c, { roughness: 0.45 });
  const body = m(new THREE.BoxGeometry(1.6, 0.9, 2.8), red);
  body.position.y = 0.85;
  sg.add(body);
  const back = m(new THREE.BoxGeometry(1.6, 0.9, 0.4), red);
  back.position.set(0, 1.6, -1.2);
  sg.add(back);
  for (const s of [-1, 1]) {
    const run = m(new THREE.BoxGeometry(0.1, 0.1, 3.4), M.goldTrim);
    run.position.set(s * 0.7, 0.15, 0.1);
    sg.add(run);
    const curl = m(new THREE.TorusGeometry(0.35, 0.05, 6, 12, Math.PI), M.goldTrim);
    curl.rotation.y = Math.PI / 2;
    curl.position.set(s * 0.7, 0.5, 1.8);
    sg.add(curl);
  }
  const sack = m(new THREE.SphereGeometry(0.55, 12, 10), M.plain(0x7a5a3a, { roughness: 1 }));
  sack.scale.set(1, 0.6, 1);
  sack.position.set(0, 1.45, -0.4);
  sg.add(sack);
  // le traîneau s'envole à l'étape 3 : on ne le fusionne pas avec le décor
  sg.traverse((c) => { c.userData.keep = true; });
  w.static.add(sg);
  w.sleigh = { group: sg, home: sg.position.clone(), rot: sg.rotation.y };
  w.physics.addBox(sx - 1.2, 0, sz - 1.7, sx + 1.2, 1.3, sz + 1.7, { surface: 'wood', noCam: true });
  w.sign([21.6, 32.6], -0.6, ['PIQUET DE GRÈVE', 'Les rennes ne tirent plus rien'], 2.0);
}

function buildJamStand(w) {
  const M = w.M;
  const [x, z] = LAYOUT2.jam;
  const table = m(new THREE.BoxGeometry(1.8, 0.08, 0.9), M.plain(0xe8e0d0));
  table.position.set(x, 0.9, z);
  w.static.add(table);
  const cloth = m(new THREE.BoxGeometry(1.85, 0.5, 0.95), new THREE.MeshStandardMaterial({ map: stripes('#d32f2f', '#ffffff', 8, false, false), roughness: 0.9 }));
  cloth.position.set(x, 0.64, z);
  w.static.add(cloth);
  for (let i = 0; i < 5; i++) {
    const jar = m(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 10), M.plain(0x5b1270, { roughness: 0.1, transparent: true, opacity: 0.9 }));
    jar.position.set(x - 0.7 + i * 0.35, 1.05, z + (i % 2) * 0.15 - 0.05);
    w.static.add(jar);
    const lid = m(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 10), new THREE.MeshStandardMaterial({ map: stripes('#d32f2f', '#ffffff', 6, false, false) }));
    lid.position.set(jar.position.x, 1.18, jar.position.z);
    w.static.add(lid);
  }
  w.physics.addBox(x - 0.9, 0, z - 0.45, x + 0.9, 0.95, z + 0.45, { surface: 'wood', noCam: true });
  w.sign([x - 1.8, z + 1.0], 0.5, ['CONFITURES DE MÉMÉ', 'Extra-collantes · garanti 100 % glu'], 2.0);
  w.jamPos = new THREE.Vector3(x, 0, z);
}

// ------------------------------------------------------------------ point d'entrée
/** Décors statiques (appelé avant la fusion des maillages). */
export function buildStage2Static(w) {
  buildPMU(w);
  buildMairie(w);
  buildRemise(w);
  buildBoulodrome(w);
  buildBelvedere(w);
  buildGreve(w);
  buildJamStand(w);
  buildFactory(w);
}

/** Objets dynamiques de l'étape 2 (après les boules de l'étape 1). */
export function buildStage2Props(w) {
  const game = w.game;
  // Nains de jardin
  w.gnomes = LAYOUT2.gnomes.map((gdef) => {
    let p;
    if (gdef.pmuLocal) p = w.pmu.L(gdef.pmuLocal[0], w.pmu.base, gdef.pmuLocal[1]);
    else if (gdef.remiseLocal) p = w.remise.L(gdef.remiseLocal[0], w.remise.base, gdef.remiseLocal[1]);
    else p = new THREE.Vector3(...gdef.p);
    return new Gnome(game, gdef.id, p, rnd() * Math.PI * 2);
  });
  // Boule à facettes (lumineuse) suspendue au plafond du PMU
  const disco = new Ornament(game, 'light', w.discoPos, { saveId: 'disco', state: 'fixed' });
  // Boules de pétanque sur le râtelier
  const [rx, rz] = LAYOUT2.boulodrome.rack;
  const petanque = [];
  for (let i = 0; i < 6; i++) {
    const o = new Ornament(game, 'petanque', new THREE.Vector3(rx - 0.75 + i * 0.3, 0.65 + 0.2 + 0.01, rz), { saveId: 'p' + i });
    o.name = 'boule de pétanque';
    petanque.push(o);
  }
  // Pétards et confitures : réserves réutilisables (cachées tant qu'on ne les prend pas)
  const explosives = [0, 1, 2].map((i) => new Ornament(game, 'explosive', new THREE.Vector3(0, -20, 0), { saveId: 'x' + i, state: 'gone' }));
  const stickies = [0, 1, 2, 3, 4].map((i) => new Ornament(game, 'sticky', new THREE.Vector3(0, -20, 0), { saveId: 's' + i, state: 'gone' }));
  const carrot = new Ornament(game, 'carrot', new THREE.Vector3(0, -20, 0), { saveId: 'carrot', state: 'gone' });
  // Boules dorées de récompense (apparaissent en fin de mission secondaire)
  const rewards = {
    g4: new Ornament(game, 'gold', new THREE.Vector3(-38.8, 0.8 + 0.31, 43.6), { saveId: 'g4' }),
    g5: new Ornament(game, 'gold', new THREE.Vector3(16.2, 0.31, 31.2), { saveId: 'g5', state: 'gone' }),
    g6: new Ornament(game, 'gold', new THREE.Vector3(17.5, 0.31, -28.2), { saveId: 'g6', state: 'gone' }),
  };
  rewards.g4.hint = 'au Belvédère';
  game.disco = disco;
  game.petanque = petanque;
  game.explosives = explosives;
  game.stickies = stickies;
  game.carrot = carrot;
  game.rewards = rewards;
  const extra = [disco, ...petanque, ...explosives, ...stickies, carrot, ...Object.values(rewards)];
  game.ornaments.push(...extra);
  w.physics.spheres.push(...extra);
}

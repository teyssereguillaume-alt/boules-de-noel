// Construction du village de Saint-Grelottin-sur-Boules : ciel, sol, chalets, grange, marché,
// grand sapin, décorations disproportionnées, forêt, montagnes et tous les colliders.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  woodPlanks, shingles, stones, snowNoise, stripes, signTexture, iceTexture, groundTexture, softDot,
} from './textures.js';
import { mulberry32, fbm2, nextFrame, clamp } from './utils.js';
import { Ornament, GiantBall, Crate, Lever, PressurePlate, Gate, GrandSapin } from './props.js';
import { buildSanta, buildGinette, buildJeanMi, buildSnowman, buildJacky, buildMaire, buildMomo, buildRudolphe, buildCat } from './characters.js';
import { LAYOUT2, buildStage2Static, buildStage2Props } from './world2.js';

const rnd = mulberry32(1224);

// ------------------------------------------------------------------ disposition du village
export const LAYOUT = {
  bounds: 46,
  spawn: { p1: [1.4, 12.6], p2: [4.6, 13.0] },
  plaza: { x: 0, z: 0, r: 10 },
  houses: [
    { id: 'A', x: -17, z: -4, w: 7, d: 8, wallH: 3.2, roofH: 2.4, facing: 'E', color: 0xc0392b, roof: 0x4e342e },
    { id: 'B', x: -18, z: 12, w: 7, d: 7, wallH: 3.0, roofH: 2.3, facing: 'E', color: 0x3f6fb5, roof: 0x5d4037 },
    { id: 'C', x: 17, z: -6, w: 7, d: 8, wallH: 3.3, roofH: 2.4, facing: 'W', color: 0x3e8e5a, roof: 0x6d4c41 },
    { id: 'D', x: 18, z: 10, w: 8, d: 7, wallH: 3.2, roofH: 2.2, facing: 'W', color: 0xd9a43a, roof: 0x8d2a1f, enterable: true },
    { id: 'E', x: -9, z: -22, w: 7, d: 7, wallH: 3.0, roofH: 2.3, facing: 'S', color: 0x8e5aa8, roof: 0x4e342e },
    { id: 'F', x: 11, z: -22, w: 7, d: 7, wallH: 3.1, roofH: 2.3, facing: 'S', color: 0x2f9e9e, roof: 0x5d4037 },
  ],
  barn: { x: 0, z: -35, w: 12, d: 9, wallH: 4.5, roofH: 3.0, doorW: 5.6, doorH: 3.8 },
  plate: [-4.5, -26.8],
  leverPlatform: { minX: 6.0, maxX: 8.6, minZ: -31.6, maxZ: -29.2, top: 2.3 },
  giant: [0, -35.6],
  stalls: [10, 14.6, 19.2, 23.8],
  pond: { x: -20, z: 26, r: 6.5 },
  snowman: [-9, 19],
  gift: [26, -20, 3.2],
  paths: [
    ...LAYOUT2.paths,
    [[0, 52], [0, 12]],
    [[0, -9], [0, -31]],
    [[-6, -27], [0, -28.5], [8, -29]],
    [[7, 7], [13, 14], [16, 21], [25, 22.5]],
    [[6, 22.5], [27, 22.5]],
    [[-9, -3], [-13.5, -4]],
    [[-8, 6], [-14.5, 12]],
    [[8, -4], [13, -6]],
    [[8, 6], [14, 10]],
    [[-3, -13], [-9, -18.5]],
    [[3, -13], [11, -18.5]],
    [[-7, 21], [-14, 25]],
    [[9, -9], [18, -15], [24, -17]],
    [[-11, -12.2], [-7, -12], [-1, -11]],
  ],
};

export const NPC_DEFS = {
  santa: { pos: [4.8, 5.6], facing: Math.PI * 0.85, build: buildSanta },
  ginette: { pos: [-8.2, -27], facing: Math.PI * 0.6, build: buildGinette },
  jeanmi: { pos: [10, 23.8], facing: Math.PI * 1.1, build: buildJeanMi },
  kevin: { pos: LAYOUT.snowman, facing: Math.PI * 0.95, build: buildSnowman, snowman: true },
  // Étape 2
  jacky: { pos: [23.2, 9.8], facing: 2.3, build: buildJacky, pose: 'drink' },
  maire: { pos: [17.5, -29.3], facing: 0, build: buildMaire, pose: 'speech' },
  momo: { pos: [20.8, 9.5], facing: -Math.PI / 2, build: buildMomo, pose: 'wipe', height: 1.9, talkRadius: 3.2 },
  rudolphe: { pos: [17, 32.4], facing: -2.6, build: buildRudolphe, pose: 'sign', height: 2.2 },
  croquette: { pos: [24.9, -38.3], y: 1.5, facing: 0.4, build: buildCat, cat: true, height: 0.5, talkRadius: 2.2 },
};

/** Boules à trouver. saveId stable pour la sauvegarde. */
export const ORNAMENT_SPOTS = [
  { id: 'r1', type: 'red', p: [0, 0, 22], hint: 'sur le chemin' },
  { id: 'r2', type: 'red', p: [-6, 0, 12] },
  { id: 'r3', type: 'red', p: [8.5, 0, 9] },
  { id: 'r4', type: 'red', p: [14.6, 2.6, 26.3], hint: 'sur un stand du marché' },
  { id: 'r5', type: 'red', p: [17, 0, 20.5] },
  { id: 'r6', type: 'red', p: [-20, 0.05, 26], hint: 'sur le lac gelé' },
  { id: 'r7', type: 'red', p: [-11.8, 0, 21.8], hint: 'derrière Kévin' },
  { id: 'r8', type: 'red', p: [13.4, 1.2, 13.2], hint: 'sur le tas de bois' },
  { id: 'r9', type: 'red', p: [-17, 0, -12], hint: 'dans la cour fermée' },
  { id: 'r10', type: 'red', p: [12.3, 2.3, -6], hint: 'sur le balcon' },
  { id: 'r11', type: 'red', p: [4, 0, -14] },
  { id: 'r12', type: 'red', p: [-3, 0, -20] },
  { id: 'g1', type: 'gold', p: [26, 3.2, -20], hint: 'sur le cadeau géant' },
  { id: 'g2', type: 'gold', p: [-19.8, 0, -14.6], hint: 'dans la cour fermée' },
  { id: 'g3', type: 'gold', p: [6.9, 2.5, 26.3], hint: 'sur les tonneaux' },
];

/** Hauteur du relief (plat dans le village, collines au-delà). */
export function terrainHeight(x, z) {
  const d = Math.max(Math.abs(x), Math.abs(z));
  if (d <= 48.5) return 0;
  const k = clamp((d - 48.5) / 40, 0, 1);
  return Math.pow(k, 1.4) * (14 + fbm2(x * 0.03, z * 0.03, 4) * 26) + fbm2(x * 0.1, z * 0.1, 2) * 1.5 * k;
}

// ------------------------------------------------------------------ outils
export const DIR_ANGLE_EXPORT = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };
const DIR_ANGLE = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };

function m(geo, mat, { cast = true, receive = true } = {}) {
  const o = new THREE.Mesh(geo, mat);
  o.castShadow = cast;
  o.receiveShadow = receive;
  return o;
}

/** Fusionne les maillages statiques par matériau : énorme gain de performance. */
export function mergeStatic(group, force = false) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert();
  const rel = new THREE.Matrix4();
  const buckets = new Map();
  const remove = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.keep || (o.userData.noMerge && !force) || Array.isArray(o.material)) return;
    const geo = o.geometry;
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    g.clearGroups();
    g.applyMatrix4(rel.multiplyMatrices(inv, o.matrixWorld));
    const attrs = Object.keys(g.attributes).sort().join(',');
    const key = `${o.material.uuid}|${attrs}|${o.castShadow}|${o.receiveShadow}`;
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, cast: o.castShadow, receive: o.receiveShadow, geos: [] });
    buckets.get(key).geos.push(g);
    remove.push(o);
  });
  for (const o of remove) o.parent.remove(o);
  let n = 0;
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    group.add(mesh);
    n++;
  }
  return n;
}

export class World {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.physics = game.physics;
    this.static = new THREE.Group();
    this.static.name = 'static';
    this.scene.add(this.static);
    this.bulbs = [];
    this.wires = [];
    this.npcs = {};
    this.barnFade = [];
    this.lampLights = [];
    this.interiors = [];
    this.darkness = 0;
    this.darkP = [0, 0];
    this.power = 1; // électricité du village (coupée après le court-circuit du sapin)
  }

  async build(progress) {
    this.makeMaterials();
    progress(0.08, 'Allumage du ciel (on a payé la facture)…');
    this.buildSky();
    this.buildLights();
    await nextFrame();
    progress(0.18, 'Damage de la neige…');
    this.buildGround();
    await nextFrame();
    progress(0.32, 'Construction des chalets (sans permis)…');
    for (const h of LAYOUT.houses) this.buildChalet(h);
    this.buildCourtyard();
    this.buildBarn();
    await nextFrame();
    progress(0.48, 'Installation du marché de Noël…');
    this.buildMarket();
    this.buildPlaza();
    this.buildDecor();
    this.buildPond();
    buildStage2Static(this);
    await nextFrame();
    progress(0.62, 'Plantation de sapins (bio, enfin presque)…');
    this.buildForestAndMountains();
    this.buildBounds();
    await nextFrame();
    progress(0.72, 'Accrochage des guirlandes…');
    this.buildGarlands();
    const n = mergeStatic(this.static);
    this.drawCalls = n;
    await nextFrame();
    progress(0.82, 'Réveil du Père Noël…');
    this.buildProps();
    buildStage2Props(this);
    this.buildNPCs();
    progress(0.95, 'Tricotage des pulls moches…');
  }

  // ---------------------------------------------------------------- matériaux
  makeMaterials() {
    const env = this.game.envMap;
    const wood = woodPlanks();
    wood.repeat.set(0.6, 0.6);
    const sh = shingles();
    sh.repeat.set(0.7, 0.7);
    const st = stones();
    st.repeat.set(0.5, 0.5);
    const cache = new Map();
    const M = {
      snow: new THREE.MeshStandardMaterial({ color: 0xf6f9ff, map: snowNoise(), roughness: 0.9 }),
      stone: new THREE.MeshStandardMaterial({ color: 0xc9c4be, map: st, roughness: 0.95 }),
      woodDark: new THREE.MeshStandardMaterial({ color: 0x6d4528, map: wood, roughness: 0.9 }),
      woodLight: new THREE.MeshStandardMaterial({ color: 0xc89a66, map: wood, roughness: 0.85 }),
      bark: new THREE.MeshStandardMaterial({ color: 0x5a3d2b, roughness: 1 }),
      iron: new THREE.MeshStandardMaterial({ color: 0x2c2c33, metalness: 0.6, roughness: 0.45, envMap: env }),
      goldTrim: new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 1, roughness: 0.25, envMap: env, envMapIntensity: 1.3 }),
      frame: new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.7 }),
      window: new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffa53d, emissiveIntensity: 2.4, roughness: 0.4 }),
      lantern: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffc070, emissiveIntensity: 3.6, roughness: 0.5 }),
      greenery: new THREE.MeshStandardMaterial({ color: 0x1f6b3a, roughness: 0.9 }),
      red: new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.5 }),
      candy: new THREE.MeshStandardMaterial({ map: stripes('#ffffff', '#d32f2f', 8, true), roughness: 0.35, metalness: 0.05 }),
      ice: new THREE.MeshStandardMaterial({ map: iceTexture(), roughness: 0.06, metalness: 0.2, envMap: env, envMapIntensity: 0.8 }),
      paint: (color) => {
        const k = 'p' + color;
        if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, map: wood, roughness: 0.82 }));
        return cache.get(k);
      },
      roof: (color) => {
        const k = 'r' + color;
        if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, map: sh, roughness: 0.85 }));
        return cache.get(k);
      },
      plain: (color, opts = {}) => {
        const k = 'c' + color + JSON.stringify(opts);
        if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...opts }));
        return cache.get(k);
      },
    };
    M.candy.map.repeat.set(1, 6);
    this.game.mats = M;
    this.M = M;
  }

  // ---------------------------------------------------------------- ciel & lumières
  buildSky() {
    const geo = new THREE.SphereGeometry(450, 32, 20);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color(0x0a1233) },
        mid: { value: new THREE.Color(0x2b3a7a) },
        horizon: { value: new THREE.Color(0xf09a6e) },
        bottom: { value: new THREE.Color(0x4a5786) },
      },
      vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 bottom; varying vec3 vP;
        void main(){
          float h = vP.y;
          vec3 c;
          if (h > 0.0) {
            float glow = exp(-h * 9.0) * (0.55 + 0.45 * max(0.0, dot(normalize(vP.xz), normalize(vec2(-0.7, 0.6)))));
            c = mix(mid, top, smoothstep(0.05, 0.6, h));
            c = mix(c, horizon, glow);
          } else {
            c = mix(horizon * 0.6 + bottom * 0.4, bottom, smoothstep(0.0, 0.1, -h));
          }
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const sky = new THREE.Mesh(geo, mat);
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    // le ciel, les étoiles et la lune suivent la caméra (les zones sont loin les unes des autres)
    const skyGroup = new THREE.Group();
    skyGroup.name = 'sky';
    this.scene.add(skyGroup);
    this.skyGroup = skyGroup;
    skyGroup.add(sky);
    this.sky = sky;

    // Étoiles
    const N = 700, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const th = rnd() * Math.PI * 2, ph = Math.acos(0.15 + rnd() * 0.85);
      pos[i * 3] = Math.sin(ph) * Math.cos(th) * 420;
      pos[i * 3 + 1] = Math.cos(ph) * 420;
      pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * 420;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, map: softDot(), transparent: true, depthWrite: false, fog: false }));
    stars.renderOrder = -9;
    skyGroup.add(stars);
    // Lune
    const moon = new THREE.Mesh(new THREE.CircleGeometry(14, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.55, 1.35), fog: false, toneMapped: false }));
    moon.position.set(120, 190, -330);
    moon.lookAt(0, 0, 0);
    skyGroup.add(moon);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xaebfff, transparent: true, opacity: 0.45, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    halo.position.copy(moon.position);
    halo.scale.setScalar(90);
    skyGroup.add(halo);

    this.scene.fog = new THREE.Fog(0x4b5889, 55, 270);
  }

  buildLights() {
    const hemi = new THREE.HemisphereLight(0x9db4ff, 0x5f5a7a, 1.35);
    this.scene.add(hemi);
    this.hemi = hemi;
    const sun = new THREE.DirectionalLight(0xffc89a, 2.3);
    sun.position.set(-26, 30, 24);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = sun.shadow.camera;
    s.left = -34; s.right = 34; s.top = 34; s.bottom = -34; s.near = 1; s.far = 120;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sun = sun;
    this.sunOffset = sun.position.clone();
    const fill = new THREE.DirectionalLight(0x7f9cff, 0.45);
    fill.position.set(30, 20, -30);
    this.scene.add(fill);
    this.fill = fill;
    this.lightBase = { hemi: hemi.intensity, sun: sun.intensity, fill: fill.intensity };
  }

  // ---------------------------------------------------------------- sol
  buildGround() {
    const size = 340, seg = 170;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const EXT = 55;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, terrainHeight(x, z));
      uv.setXY(i, (x + EXT) / (EXT * 2), 1 - (z + EXT) / (EXT * 2));
    }
    geo.computeVertexNormals();
    const tex = groundTexture(LAYOUT.paths, LAYOUT.plaza);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, color: 0xffffff });
    const ground = new THREE.Mesh(geo, mat);
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.ground = ground;
  }

  // ---------------------------------------------------------------- guirlandes
  addBulb(p, color) {
    this.bulbs.push({ p: p.clone ? p.clone() : new THREE.Vector3(...p), color: color ?? [0xff3b3b, 0xffd23f, 0x3bd16f, 0x3b8bff, 0xff7be5][this.bulbs.length % 5] });
  }
  /** Guirlande en chaînette entre deux points. */
  garland(a, b, sag = 0.6, spacing = 0.45) {
    const len = a.distanceTo(b);
    const n = Math.max(2, Math.round(len / spacing));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = a.clone().lerp(b, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      pts.push(p);
      if (i > 0 && i < n) this.addBulb(p.clone().add(new THREE.Vector3(0, -0.06, 0)));
    }
    this.wires.push(pts);
  }
  buildGarlands() {
    const N = this.bulbs.length;
    const geo = new THREE.SphereGeometry(0.075, 8, 6);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const im = new THREE.InstancedMesh(geo, mat, N);
    const d = new THREE.Object3D();
    const c = new THREE.Color();
    this.bulbBase = [];
    this.bulbs.forEach((b, i) => {
      d.position.copy(b.p);
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
      c.set(b.color);
      this.bulbBase.push(c.clone());
      im.setColorAt(i, c.clone().multiplyScalar(2.6));
    });
    im.instanceMatrix.needsUpdate = true;
    im.instanceColor.needsUpdate = true;
    this.scene.add(im);
    this.bulbMesh = im;
    // Fils
    const segs = [];
    for (const w of this.wires) for (let i = 1; i < w.length; i++) segs.push(w[i - 1], w[i]);
    const lg = new THREE.BufferGeometry().setFromPoints(segs);
    this.scene.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x1d2a1d })));
  }

  updateGarlands(time) {
    if (!this.bulbMesh) return;
    const k = Math.floor(time * 4);
    if (k === this._lastTw) return;
    this._lastTw = k;
    const c = new THREE.Color();
    const n = this.bulbBase.length;
    for (let j = 0; j < Math.min(60, n); j++) {
      const i = Math.floor(Math.random() * n);
      c.copy(this.bulbBase[i]).multiplyScalar((1.4 + Math.random() * 1.8) * this.power);
      this.bulbMesh.setColorAt(i, c);
    }
    this.bulbMesh.instanceColor.needsUpdate = true;
  }

  // ---------------------------------------------------------------- chalets
  /** Fenêtre éclairée, construite dans un groupe orienté vers +Z. */
  window(parent, x, y, z, rotY, shutterColor) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const M = this.M;
    g.add(m(new THREE.BoxGeometry(1.0, 1.15, 0.12), M.frame));
    const glass = m(new THREE.BoxGeometry(0.78, 0.92, 0.06), M.window, { cast: false });
    glass.position.z = 0.05;
    g.add(glass);
    const mv = m(new THREE.BoxGeometry(0.07, 0.92, 0.04), M.woodDark);
    mv.position.z = 0.09;
    g.add(mv);
    const mh = m(new THREE.BoxGeometry(0.78, 0.07, 0.04), M.woodDark);
    mh.position.z = 0.09;
    g.add(mh);
    for (const sx of [-1, 1]) {
      const sh = m(new THREE.BoxGeometry(0.36, 1.12, 0.06), M.paint(shutterColor));
      sh.position.set(sx * 0.72, 0, 0.04);
      g.add(sh);
    }
    const sill = m(new THREE.BoxGeometry(1.2, 0.1, 0.28), M.snow);
    sill.position.set(0, -0.62, 0.12);
    g.add(sill);
    parent.add(g);
  }

  buildChalet(h) {
    if (h.enterable) {
      if (h.id === 'D') this.buildWoodpile();
      return;
    }
    const M = this.M;
    const g = new THREE.Group();
    g.position.set(h.x, 0, h.z);
    g.rotation.y = DIR_ANGLE[h.facing];
    this.static.add(g);
    const { w, d, wallH, roofH } = h;
    const base = 0.3;
    const found = m(new THREE.BoxGeometry(w + 0.3, 0.5, d + 0.3), M.stone);
    found.position.y = 0.25;
    g.add(found);
    // Corps de la maison (rectangle + pignon) extrudé
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(w / 2, wallH);
    shape.lineTo(0, wallH + roofH);
    shape.lineTo(-w / 2, wallH);
    shape.closePath();
    const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
    bodyGeo.translate(0, base, -d / 2);
    g.add(m(bodyGeo, M.paint(h.color)));
    // Poutres d'angle
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const beam = m(new THREE.BoxGeometry(0.22, wallH, 0.22), M.woodDark);
      beam.position.set(sx * (w / 2 - 0.05), base + wallH / 2, sz * (d / 2 - 0.05));
      g.add(beam);
    }
    // Toit
    g.updateMatrixWorld(true);
    const a = Math.atan2(roofH, w / 2);
    const ov = 0.55, th = 0.24;
    const L = (w / 2 + ov) / Math.cos(a);
    const ridgeY = base + wallH + roofH;
    const roofTopRidge = ridgeY + (th + 0.2) / Math.cos(a); // dessus de la neige au faîtage
    for (const s of [-1, 1]) {
      const cx = (s * (Math.cos(a) * L)) / 2, cy = ridgeY - (Math.sin(a) * L) / 2;
      const panel = m(new THREE.BoxGeometry(L, th, d + 0.9), M.roof(h.roof));
      panel.position.set(cx, cy + th / 2 / Math.cos(a), 0);
      panel.rotation.z = -s * a;
      g.add(panel);
      const snow = m(new THREE.BoxGeometry(L * 0.97, 0.2, d + 0.75), M.snow);
      snow.position.set(cx, cy + (th + 0.1) / Math.cos(a), 0);
      snow.rotation.z = -s * a;
      g.add(snow);
      // Corniche de neige au bord du toit
      const lip = m(new THREE.CapsuleGeometry(0.15, d + 0.4, 4, 8), M.snow);
      lip.rotation.x = Math.PI / 2;
      lip.position.set(s * (w / 2 + ov - 0.1), ridgeY - Math.tan(a) * (w / 2 + ov - 0.1) + 0.28, 0);
      g.add(lip);
      // Stalactites
      for (let z = -d / 2; z <= d / 2; z += 0.38) {
        if (rnd() < 0.3) continue;
        const len = 0.15 + rnd() * 0.45;
        const ic = m(new THREE.ConeGeometry(0.05, len, 5), M.plain(0xdff3ff, { roughness: 0.15, metalness: 0.1 }), { cast: false });
        ic.rotation.x = Math.PI;
        ic.position.set(s * (w / 2 + ov - 0.12), ridgeY - Math.tan(a) * (w / 2 + ov - 0.12) - len / 2 + 0.05, z);
        g.add(ic);
      }
      // Guirlande le long de la gouttière
      const ey = ridgeY - Math.tan(a) * (w / 2 + ov - 0.05) - 0.05;
      this.garland(
        g.localToWorld(new THREE.Vector3(s * (w / 2 + ov - 0.05), ey, -d / 2 - 0.3)),
        g.localToWorld(new THREE.Vector3(s * (w / 2 + ov - 0.05), ey, d / 2 + 0.3)),
        0.25, 0.42
      );
    }
    const ridgeSnow = m(new THREE.CapsuleGeometry(0.2, d + 0.5, 4, 8), M.snow);
    ridgeSnow.rotation.x = Math.PI / 2;
    ridgeSnow.position.y = roofTopRidge - 0.05;
    g.add(ridgeSnow);
    g.updateMatrixWorld(true);
    // Guirlande sur le pignon avant
    const gy = (x) => ridgeY - Math.tan(a) * Math.abs(x) + 0.1;
    const fz = d / 2 + 0.47;
    this.garland(g.localToWorld(new THREE.Vector3(-w / 2 - ov + 0.1, gy(w / 2 + ov - 0.1), fz)), g.localToWorld(new THREE.Vector3(0, gy(0) + 0.15, fz)), 0.05, 0.4);
    this.garland(g.localToWorld(new THREE.Vector3(0, gy(0) + 0.15, fz)), g.localToWorld(new THREE.Vector3(w / 2 + ov - 0.1, gy(w / 2 + ov - 0.1), fz)), 0.05, 0.4);

    // Porte + couronne
    const door = m(new THREE.BoxGeometry(1.25, 2.15, 0.14), M.woodDark);
    door.position.set(0, base + 1.08, d / 2 + 0.04);
    g.add(door);
    const knob = m(new THREE.SphereGeometry(0.06, 8, 6), M.goldTrim);
    knob.position.set(0.42, base + 1.05, d / 2 + 0.14);
    g.add(knob);
    const wreath = m(new THREE.TorusGeometry(0.28, 0.1, 8, 18), M.greenery);
    wreath.position.set(0, base + 1.62, d / 2 + 0.16);
    g.add(wreath);
    const bow = m(new THREE.SphereGeometry(0.09, 8, 6), M.red);
    bow.position.set(0, base + 1.36, d / 2 + 0.2);
    g.add(bow);
    const step = m(new THREE.BoxGeometry(1.8, 0.3, 0.8), M.stone);
    step.position.set(0, 0.15, d / 2 + 0.5);
    g.add(step);
    const lantern = m(new THREE.BoxGeometry(0.22, 0.32, 0.22), M.lantern, { cast: false });
    lantern.position.set(1.0, base + 2.05, d / 2 + 0.2);
    g.add(lantern);
    // Fenêtres
    const shutter = [0x2e7d32, 0xc62828, 0x1565c0, 0xf9a825][Math.floor(rnd() * 4)];
    this.window(g, -w / 4 - 0.3, base + 1.6, d / 2 + 0.02, 0, shutter);
    this.window(g, w / 4 + 0.3, base + 1.6, d / 2 + 0.02, 0, shutter);
    this.window(g, 0, base + wallH + roofH * 0.35, d / 2 + 0.02, 0, shutter);
    for (const sx of [-1, 1]) {
      const n = Math.max(1, Math.floor(d / 3));
      for (let i = 0; i < n; i++) {
        const zz = -d / 2 + ((i + 0.5) * d) / n;
        this.window(g, sx * (w / 2 + 0.02), base + 1.6, zz, sx * Math.PI / 2, shutter);
      }
    }
    // Cheminée
    const chx = w * 0.22, chz = -d * 0.2;
    const roofAt = ridgeY - Math.tan(a) * chx;
    const chH = ridgeY + 1.0 - roofAt + 0.6;
    const chim = m(new THREE.BoxGeometry(0.7, chH, 0.7), M.stone);
    chim.position.set(chx, roofAt + chH / 2 - 0.4, chz);
    g.add(chim);
    const cap = m(new THREE.BoxGeometry(0.85, 0.16, 0.85), M.snow);
    cap.position.set(chx, roofAt + chH - 0.32, chz);
    g.add(cap);
    g.updateMatrixWorld(true);
    this.game.effects.addSmokeSource(g.localToWorld(new THREE.Vector3(chx, roofAt + chH - 0.1, chz)));
    // Enseigne
    if (h.sign) {
      const tex = signTexture(h.sign, { bg: '#7a1f1f', accent: '#ffd34d' });
      const sg = m(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: 0x220000 }), { cast: false });
      sg.position.set(0, base + wallH + 0.15, d / 2 + 0.1);
      g.add(sg);
    }

    // Collider (murs + toit en pente)
    const eaveY = roofTopRidge - Math.tan(a) * (w / 2);
    const ew = h.facing === 'S' || h.facing === 'N';
    const hx = ew ? w / 2 : d / 2, hz = ew ? d / 2 : w / 2;
    this.physics.addRoofBox(h.x - hx, h.z - hz, h.x + hx, h.z + hz, 0, eaveY, roofTopRidge, ew ? 'z' : 'x', { surface: 'wood', name: 'house-' + h.id });
    // marche devant la porte
    const fwd = new THREE.Vector3(0, 0, d / 2 + 0.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y);
    const sx2 = ew ? 0.9 : 0.4, sz2 = ew ? 0.4 : 0.9;
    this.physics.addBox(h.x + fwd.x - sx2, 0, h.z + fwd.z - sz2, h.x + fwd.x + sx2, 0.3, h.z + fwd.z + sz2, { noCam: true, surface: 'stone' });
    // Balcon de la maison verte
    if (h.id === 'C') this.buildBalcony();
    if (h.id === 'D') this.buildWoodpile();
  }

  buildBalcony() {
    const M = this.M;
    const minX = 11.4, maxX = 13.0, minZ = -7.3, maxZ = -4.7, y0 = 2.1, y1 = 2.3;
    const plat = m(new THREE.BoxGeometry(maxX - minX, y1 - y0, maxZ - minZ), M.woodLight);
    plat.position.set((minX + maxX) / 2, (y0 + y1) / 2, (minZ + maxZ) / 2);
    this.static.add(plat);
    const snow = m(new THREE.BoxGeometry(maxX - minX - 0.1, 0.05, maxZ - minZ - 0.1), M.snow);
    snow.position.set((minX + maxX) / 2, y1 + 0.02, (minZ + maxZ) / 2);
    this.static.add(snow);
    for (const z of [minZ + 0.1, maxZ - 0.1]) {
      const post = m(new THREE.CylinderGeometry(0.08, 0.08, y0, 8), M.woodDark);
      post.position.set(minX + 0.1, y0 / 2, z);
      this.static.add(post);
      const rail = m(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 6), M.woodDark);
      rail.position.set(minX + 0.06, y1 + 0.35, z);
      this.static.add(rail);
    }
    const bar = m(new THREE.BoxGeometry(0.08, 0.08, maxZ - minZ), M.woodDark);
    bar.position.set(minX + 0.06, y1 + 0.68, (minZ + maxZ) / 2);
    this.static.add(bar);
    this.physics.addBox(minX, y0, minZ, maxX, y1, maxZ, { surface: 'wood', noCam: true });
    this.garland(new THREE.Vector3(minX, y1 + 0.7, minZ), new THREE.Vector3(minX, y1 + 0.7, maxZ), 0.2);
  }

  buildWoodpile() {
    const M = this.M;
    const minX = 12.6, maxX = 14.3, minZ = 11.9, maxZ = 14.5, top = 1.2;
    for (let row = 0; row < 3; row++) {
      for (let k = 0; k < 6 - row; k++) {
        const log = m(new THREE.CylinderGeometry(0.2, 0.2, maxX - minX, 8), M.bark);
        log.rotation.z = Math.PI / 2;
        log.position.set((minX + maxX) / 2, 0.2 + row * 0.36, minZ + 0.25 + k * 0.42 + row * 0.2);
        this.static.add(log);
      }
    }
    const snow = m(new THREE.BoxGeometry(maxX - minX, 0.12, maxZ - minZ), M.snow);
    snow.position.set((minX + maxX) / 2, top - 0.05, (minZ + maxZ) / 2);
    this.static.add(snow);
    this.physics.addBox(minX, 0, minZ, maxX, top, maxZ, { surface: 'wood', noCam: true });
  }

  buildCourtyard() {
    const M = this.M;
    const H = 3.2;
    const walls = [
      [-21.8, -16.3, -21.3, -7.5],
      [-21.8, -16.3, -12.7, -15.8],
      [-13.3, -15.8, -12.7, -13.4],
      [-13.3, -11.0, -12.7, -7.5],
    ];
    for (const [x0, z0, x1, z1] of walls) {
      const wall = m(new THREE.BoxGeometry(x1 - x0, H, z1 - z0), M.stone);
      wall.position.set((x0 + x1) / 2, H / 2, (z0 + z1) / 2);
      this.static.add(wall);
      const cap = m(new THREE.BoxGeometry(x1 - x0 + 0.15, 0.2, z1 - z0 + 0.15), M.snow);
      cap.position.set((x0 + x1) / 2, H + 0.08, (z0 + z1) / 2);
      this.static.add(cap);
      this.physics.addBox(x0, 0, z0, x1, H, z1, { surface: 'stone' });
    }
    // Panneau
    this.sign([-11.6, -14.6], Math.PI / 2, ['COUR PRIVÉE', 'Défense d\'entrer · sauf pour les boules'], 2.4);
    // Déco intérieure : luge et nain de jardin
    const sled = new THREE.Group();
    sled.position.set(-19.5, 0, -9.5);
    sled.rotation.y = 0.4;
    for (const sx of [-1, 1]) {
      const run = m(new THREE.TorusGeometry(0.6, 0.05, 6, 12, Math.PI * 0.6), M.iron);
      run.position.set(sx * 0.35, 0.3, 0);
      run.rotation.y = Math.PI / 2;
      sled.add(run);
    }
    const seat = m(new THREE.BoxGeometry(0.8, 0.08, 1.3), M.plain(0xc62828));
    seat.position.y = 0.35;
    sled.add(seat);
    this.static.add(sled);
  }

  // ---------------------------------------------------------------- grange
  buildBarn() {
    const M = this.M;
    const B = LAYOUT.barn;
    const x0 = B.x - B.w / 2, x1 = B.x + B.w / 2, z0 = B.z - B.d / 2, z1 = B.z + B.d / 2;
    const t = 0.4;
    const red = new THREE.MeshStandardMaterial({ color: 0xa8322a, map: this.M.paint(0xa8322a).map, roughness: 0.85 });
    const fadeMats = [];
    const fadeMat = (mat) => {
      const c = mat.clone();
      c.transparent = true;
      fadeMats.push(c);
      return c;
    };
    const barnG = new THREE.Group();
    this.scene.add(barnG);
    const add = (mesh, fade = false) => {
      mesh.userData.noMerge = true;
      if (fade) this.barnFade.push(mesh);
      barnG.add(mesh);
      return mesh;
    };
    const redF = fadeMat(red);
    // Murs
    const wall = (ax0, az0, ax1, az1, y0, y1, fade) => {
      const w = m(new THREE.BoxGeometry(ax1 - ax0, y1 - y0, az1 - az0), fade ? redF : red);
      w.position.set((ax0 + ax1) / 2, (y0 + y1) / 2, (az0 + az1) / 2);
      add(w, fade);
      return w;
    };
    wall(x0, z0, x0 + t, z1, 0, B.wallH);
    wall(x1 - t, z0, x1, z1, 0, B.wallH);
    wall(x0, z0, x1, z0 + t, 0, B.wallH);
    const dw = B.doorW / 2;
    wall(x0, z1 - t, B.x - dw, z1, 0, B.wallH, true);
    wall(B.x + dw, z1 - t, x1, z1, 0, B.wallH, true);
    wall(B.x - dw, z1 - t, B.x + dw, z1, B.doorH, B.wallH, true);
    this.physics.addBox(x0, 0, z0, x0 + t, B.wallH, z1, { noCam: true, surface: 'wood' });
    this.physics.addBox(x1 - t, 0, z0, x1, B.wallH, z1, { noCam: true, surface: 'wood' });
    this.physics.addBox(x0, 0, z0, x1, B.wallH, z0 + t, { noCam: true, surface: 'wood' });
    this.physics.addBox(x0, 0, z1 - t, B.x - dw, B.wallH, z1, { noCam: true, surface: 'wood' });
    this.physics.addBox(B.x + dw, 0, z1 - t, x1, B.wallH, z1, { noCam: true, surface: 'wood' });
    this.physics.addBox(B.x - dw, B.doorH, z1 - t, B.x + dw, B.wallH, z1, { noCam: true, surface: 'wood' });
    // Encadrement blanc de la porte et croix de Saint-André
    const white = M.frame;
    const whiteF = fadeMat(white);
    for (const sx of [-1, 1]) {
      const post = m(new THREE.BoxGeometry(0.3, B.doorH, 0.2), whiteF);
      post.position.set(B.x + sx * (dw + 0.15), B.doorH / 2, z1 + 0.05);
      add(post, true);
    }
    const lint = m(new THREE.BoxGeometry(B.doorW + 0.6, 0.3, 0.2), whiteF);
    lint.position.set(B.x, B.doorH + 0.15, z1 + 0.05);
    add(lint, true);
    for (const sx of [-1, 1]) {
      const side = new THREE.Group();
      side.position.set(B.x + sx * (B.w / 2 + 0.03), B.wallH / 2, B.z);
      for (const r of [1, -1]) {
        const brace = m(new THREE.BoxGeometry(0.12, 0.25, Math.hypot(B.d - 1, B.wallH - 0.6)), white);
        brace.rotation.x = r * Math.atan2(B.wallH - 0.6, B.d - 1);
        side.add(brace);
      }
      barnG.add(side);
    }
    // Pignons
    const gable = new THREE.Shape();
    gable.moveTo(-B.w / 2, 0);
    gable.lineTo(B.w / 2, 0);
    gable.lineTo(0, B.roofH);
    gable.closePath();
    for (const [z, fade] of [[z0, false], [z1 - t, true]]) {
      const gg = new THREE.ExtrudeGeometry(gable, { depth: t, bevelEnabled: false });
      const gm = m(gg, fade ? redF : red);
      gm.position.set(B.x, B.wallH, z);
      add(gm, fade);
    }
    // Lucarne à foin
    const loft = m(new THREE.BoxGeometry(1.6, 1.4, 0.15), fadeMat(M.woodDark));
    loft.position.set(B.x, B.wallH + 0.9, z1 + 0.05);
    add(loft, true);
    // Toit
    const a = Math.atan2(B.roofH, B.w / 2);
    const ov = 0.6, th = 0.28;
    const L = (B.w / 2 + ov) / Math.cos(a);
    const ridgeY = B.wallH + B.roofH;
    const roofMat = fadeMat(M.roof(0x4a3b33));
    const snowMat = fadeMat(M.snow);
    for (const s of [-1, 1]) {
      const cx = B.x + (s * (Math.cos(a) * L)) / 2, cy = ridgeY - (Math.sin(a) * L) / 2;
      const panel = m(new THREE.BoxGeometry(L, th, B.d + 1.0), roofMat);
      panel.position.set(cx, cy + th / 2 / Math.cos(a), B.z);
      panel.rotation.z = -s * a;
      add(panel, true);
      const snow = m(new THREE.BoxGeometry(L * 0.97, 0.22, B.d + 0.85), snowMat);
      snow.position.set(cx, cy + (th + 0.11) / Math.cos(a), B.z);
      snow.rotation.z = -s * a;
      add(snow, true);
    }
    const roofTop = ridgeY + (th + 0.22) / Math.cos(a);
    const eaveY = roofTop - Math.tan(a) * (B.w / 2);
    this.physics.addRoofBox(x0, z0, x1, z1, B.wallH, eaveY, roofTop, 'z', { noCam: true, surface: 'wood' });
    this.barnFadeMats = fadeMats;
    this.barnBounds = { x0: x0 + t, x1: x1 - t, z0: z0 + t, z1: z1 + 0.3 };
    const camBox = { kind: 'box', minX: x0, maxX: x1, minY: 0, maxY: roofTop, minZ: z0, maxZ: z1, enabled: true };
    this.physics.camOnly.push(camBox);
    this.interiors.push({ bounds: this.barnBounds, mats: fadeMats, name: 'barn', camBox });

    // Intérieur : sol en planches, bottes de foin, lanterne
    const floor = m(new THREE.PlaneGeometry(B.w - 0.8, B.d - 0.8), M.woodLight, { cast: false });
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(B.x, 0.02, B.z);
    add(floor);
    const hay = M.plain(0xe0b84a, { roughness: 1 });
    for (const [hx, hz] of [[x0 + 1.2, z0 + 1.2], [x1 - 1.2, z0 + 1.2], [x1 - 1.3, z0 + 2.7]]) {
      const bale = m(new THREE.CylinderGeometry(0.75, 0.75, 1.1, 18), hay);
      bale.rotation.z = Math.PI / 2;
      bale.position.set(hx, 0.75, hz);
      add(bale);
      this.physics.addBox(hx - 0.55, 0, hz - 0.75, hx + 0.55, 1.5, hz + 0.75, { noCam: true, surface: 'wood' });
    }
    const lamp = m(new THREE.BoxGeometry(0.3, 0.4, 0.3), M.lantern, { cast: false });
    lamp.position.set(B.x, B.wallH - 0.6, B.z);
    add(lamp);
    const pl = new THREE.PointLight(0xffb066, 10, 12, 2);
    pl.position.set(B.x, B.wallH - 0.9, B.z);
    barnG.add(pl);
    this.barnG = barnG;

    // Portail + voyants
    this.gate = new Gate(this.game, { x: B.x, z: z1 - t - 0.3, width: B.doorW - 0.1, height: B.doorH - 0.05 });
    this.indicators = {};
    const indSign = signTexture(['PLAQUE    LEVIER'], { w: 512, h: 128, bg: '#2b2b33', accent: '#ffd34d' });
    const sign = m(new THREE.PlaneGeometry(3.0, 0.75), new THREE.MeshStandardMaterial({ map: indSign, roughness: 0.6 }), { cast: false });
    sign.position.set(B.x, B.doorH + 0.75, z1 + 0.18);
    add(sign, true);
    for (const [k, sx] of [['plate', -0.75], ['lever', 0.75]]) {
      const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 0.2, 0.15), toneMapped: false });
      const b = m(new THREE.SphereGeometry(0.17, 14, 10), bulbMat, { cast: false });
      b.position.set(B.x + sx, B.doorH + 1.35, z1 + 0.2);
      add(b);
      this.indicators[k] = bulbMat;
    }

    // Plaque de pression
    const [px, pz] = LAYOUT.plate;
    this.plate = new PressurePlate(this.game, new THREE.Vector3(px, 0, pz), 1.8, 80);
    this.sign([px - 2.3, pz + 0.6], 0.35, ['PESÉE OBLIGATOIRE', '80 kg minimum · les maigres s\'abstenir'], 2.2);

    // Échafaudage + levier
    const P = LAYOUT.leverPlatform;
    const pw = P.maxX - P.minX, pd = P.maxZ - P.minZ;
    const deck = m(new THREE.BoxGeometry(pw, 0.25, pd), M.woodLight);
    deck.position.set((P.minX + P.maxX) / 2, P.top - 0.125, (P.minZ + P.maxZ) / 2);
    this.static.add(deck);
    for (const sx of [P.minX + 0.15, P.maxX - 0.15]) {
      for (const sz of [P.minZ + 0.15, P.maxZ - 0.15]) {
        const leg = m(new THREE.BoxGeometry(0.22, P.top - 0.25, 0.22), M.woodDark);
        leg.position.set(sx, (P.top - 0.25) / 2, sz);
        this.static.add(leg);
      }
    }
    const cross = m(new THREE.BoxGeometry(0.12, 0.12, Math.hypot(pd, P.top)), M.woodDark);
    cross.position.set(P.maxX - 0.1, P.top / 2, (P.minZ + P.maxZ) / 2);
    cross.rotation.x = Math.atan2(P.top, pd);
    this.static.add(cross);
    const hayTop = m(new THREE.BoxGeometry(0.9, 0.5, 0.6), hay);
    hayTop.position.set(P.maxX - 0.6, P.top + 0.25, P.minZ + 0.45);
    this.static.add(hayTop);
    this.physics.addBox(P.minX, 0, P.minZ, P.maxX, P.top, P.maxZ, { surface: 'wood', noCam: true });
    this.lever = new Lever(this.game, new THREE.Vector3((P.minX + P.maxX) / 2 - 0.2, P.top, (P.minZ + P.maxZ) / 2 + 0.3), 0);
    mergeStatic(barnG, true);
    this.sign([P.maxX + 0.9, P.maxZ + 0.6], -0.3, ['LEVIER', 'Réservé aux sauteurs'], 1.8);
  }

  // ---------------------------------------------------------------- marché
  buildMarket() {
    const M = this.M;
    const names = [
      ['VIN CHAUD', 'Chez Jean-Mi · 3 € le gobelet'],
      ['BOULES & CO', '(rupture de stock)'],
      ['SAUCISSON DE NOËL', 'au sapin, garanti 0 % sapin'],
      ['MARRONS CHAUDS', 'Momo · paiement en bisous refusé'],
    ];
    const awn = [stripes('#c62828', '#ffffff', 8, false, false), stripes('#2e7d32', '#ffffff', 8, false, false)];
    const z0 = 25.0, z1 = 27.6, top = 2.6;
    LAYOUT.stalls.forEach((cx, i) => {
      const g = new THREE.Group();
      g.position.set(cx, 0, 0);
      this.static.add(g);
      const back = m(new THREE.BoxGeometry(3.4, top, z1 - z0 - 0.7), M.paint(i % 2 ? 0x8d5a3b : 0x6d4528));
      back.position.set(0, top / 2, (z0 + z1) / 2 + 0.35);
      g.add(back);
      const counter = m(new THREE.BoxGeometry(3.4, 1.0, 0.7), M.paint(0xb5835a));
      counter.position.set(0, 0.5, z0 + 0.35);
      g.add(counter);
      for (const sx of [-1.6, 1.6]) {
        const post = m(new THREE.BoxGeometry(0.16, top, 0.16), M.woodDark);
        post.position.set(sx, top / 2, z0 + 0.08);
        g.add(post);
      }
      const roof = m(new THREE.BoxGeometry(3.8, 0.18, z1 - z0 + 0.6), M.woodDark);
      roof.position.set(0, top - 0.09, (z0 + z1) / 2 - 0.2);
      g.add(roof);
      const snow = m(new THREE.BoxGeometry(3.7, 0.12, z1 - z0 + 0.5), M.snow);
      snow.position.set(0, top + 0.04, (z0 + z1) / 2 - 0.2);
      g.add(snow);
      const awning = m(new THREE.BoxGeometry(3.8, 0.04, 1.1), new THREE.MeshStandardMaterial({ map: awn[i % 2], roughness: 0.8 }));
      awning.position.set(0, top - 0.32, z0 - 0.45);
      awning.rotation.x = -0.35;
      g.add(awning);
      const valance = m(new THREE.BoxGeometry(3.8, 0.3, 0.04), new THREE.MeshStandardMaterial({ map: awn[i % 2], roughness: 0.8 }));
      valance.position.set(0, top - 0.6, z0 - 0.98);
      g.add(valance);
      // Enseigne
      const tex = signTexture(names[i], { bg: i % 2 ? '#1b5e20' : '#7a1f1f' });
      const sgn = m(new THREE.PlaneGeometry(2.6, 1.0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: 0x111111 }), { cast: false });
      sgn.position.set(0, top + 0.62, z0 + 0.2);
      g.add(sgn);
      const sgPost = m(new THREE.BoxGeometry(2.7, 0.1, 0.1), M.woodDark);
      sgPost.position.set(0, top + 0.1, z0 + 0.2);
      g.add(sgPost);
      // Marchandises
      for (let k = 0; k < 7; k++) {
        const col = [0xc62828, 0xf9a825, 0x2e7d32, 0x6d4c41, 0xffffff, 0x8e24aa][Math.floor(rnd() * 6)];
        const item = rnd() < 0.5
          ? m(new THREE.SphereGeometry(0.12 + rnd() * 0.06, 10, 8), M.plain(col, { roughness: 0.3, metalness: 0.2 }))
          : m(new THREE.CylinderGeometry(0.08, 0.1, 0.25 + rnd() * 0.2, 8), M.plain(col, { roughness: 0.5 }));
        item.position.set(-1.3 + k * 0.43, 1.1 + 0.12, z0 + 0.3 + (rnd() - 0.5) * 0.2);
        g.add(item);
      }
      g.updateMatrixWorld(true);
      this.garland(new THREE.Vector3(cx - 1.9, top - 0.62, z0 - 1.0), new THREE.Vector3(cx + 1.9, top - 0.62, z0 - 1.0), 0.18, 0.35);
      this.physics.addBox(cx - 1.7, 0, z0, cx + 1.7, top, z1, { surface: 'wood', name: 'stall' });
    });
    // Tonneau-marchepied entre le stand 1 et le stand 2
    this.barrel(16.9, 26.0, 0.56, 1.1);
    // Tour de tonneaux derrière Jean-Mi
    this.barrel(6.9, 26.3, 0.8, 1.25);
    const b2 = m(new THREE.CylinderGeometry(0.72, 0.72, 1.25, 16), M.plain(0x8d5a3b, { roughness: 0.8 }));
    b2.position.set(6.9, 1.25 + 0.625, 26.3);
    this.static.add(b2);
    for (const y of [1.45, 2.3]) {
      const hoop = m(new THREE.TorusGeometry(0.73, 0.03, 6, 20), M.iron);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.set(6.9, y, 26.3);
      this.static.add(hoop);
    }
    this.physics.addCylinder(6.9, 26.3, 0.75, 0, 2.5, { surface: 'wood' });
    // Guirlandes au-dessus de l'allée du marché
    const poles = [[7, 21.2], [12.3, 21.2], [16.9, 21.2], [21.5, 21.2], [26.4, 21.2]];
    for (const [px, pz] of poles) this.pole(px, pz, 3.6);
    for (let i = 1; i < poles.length; i++) {
      this.garland(new THREE.Vector3(poles[i - 1][0], 3.5, poles[i - 1][1]), new THREE.Vector3(poles[i][0], 3.5, poles[i][1]), 0.5);
    }
  }

  barrel(x, z, r, h) {
    const M = this.M;
    const b = m(new THREE.CylinderGeometry(r * 0.92, r, h, 16), M.plain(0x8d5a3b, { roughness: 0.8 }));
    b.position.set(x, h / 2, z);
    this.static.add(b);
    for (const y of [h * 0.2, h * 0.8]) {
      const hoop = m(new THREE.TorusGeometry(r * 0.98, 0.03, 6, 20), M.iron);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.set(x, y, z);
      this.static.add(hoop);
    }
    const snow = m(new THREE.CylinderGeometry(r * 0.88, r * 0.9, 0.06, 16), M.snow);
    snow.position.set(x, h + 0.02, z);
    this.static.add(snow);
    this.physics.addCylinder(x, z, r, 0, h, { surface: 'wood' });
  }

  pole(x, z, h) {
    const p = m(new THREE.CylinderGeometry(0.08, 0.1, h, 8), this.M.woodDark);
    p.position.set(x, h / 2, z);
    this.static.add(p);
    this.physics.addCylinder(x, z, 0.12, 0, h, { noCam: true });
  }

  /** Panneau sur deux poteaux. */
  sign([x, z], rotY, lines, width = 2.4) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const tex = signTexture(lines);
    const board = m(new THREE.BoxGeometry(width, width / 2, 0.1), [
      this.M.woodDark, this.M.woodDark, this.M.woodDark, this.M.woodDark,
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), this.M.woodDark,
    ]);
    board.position.y = 1.5;
    board.userData.noMerge = true;
    g.add(board);
    for (const sx of [-1, 1]) {
      const post = m(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 6), this.M.woodDark);
      post.position.set(sx * (width / 2 - 0.15), 0.75, -0.06);
      g.add(post);
    }
    const snow = m(new THREE.BoxGeometry(width + 0.05, 0.08, 0.16), this.M.snow);
    snow.position.y = 1.5 + width / 4 + 0.03;
    g.add(snow);
    this.static.add(g);
    g.updateMatrixWorld(true);
    const c = g.localToWorld(new THREE.Vector3(0, 0, 0));
    this.physics.addCylinder(c.x, c.z, 0.25, 0, 0.9, { noCam: true });
    return g;
  }

  // ---------------------------------------------------------------- place & sapin
  buildPlaza() {
    const M = this.M;
    this.tree = new GrandSapin(this.game, LAYOUT.plaza.x, LAYOUT.plaza.z);
    // Bas du sapin (bac + grosses branches) puis cœur du sapin (plus fin) pour laisser les boules lancées toucher le feuillage
    this.physics.addCylinder(0, 0, 3.3, 0, 3.6, { noCam: true, surface: 'stone', name: 'tree' });
    this.physics.addCylinder(0, 0, 1.6, 3.6, 12.5, { noCam: true, surface: 'wood', name: 'tree-core' });
    this.physics.addCamCylinder(0, 0, 1.6, 0, 11);
    // Cadeaux dans le bac
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const s = 0.5 + rnd() * 0.4;
      const col = [0xc62828, 0x1565c0, 0x2e7d32, 0xf9a825, 0x8e24aa][i % 5];
      const gift = m(new THREE.BoxGeometry(s, s, s), M.plain(col, { roughness: 0.5 }));
      gift.position.set(Math.cos(a) * 2.2, 0.72 + s / 2, Math.sin(a) * 2.2);
      gift.rotation.y = rnd();
      this.static.add(gift);
      const rib = m(new THREE.BoxGeometry(s + 0.02, s + 0.02, 0.1), M.goldTrim);
      rib.position.copy(gift.position);
      rib.rotation.y = gift.rotation.y;
      this.static.add(rib);
    }
    // Lampadaires
    const lamps = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      lamps.push([Math.cos(a) * 11.2, Math.sin(a) * 11.2]);
    }
    lamps.push([-2.8, 19], [2.8, 19], [-2.8, 27], [2.8, 27], [-2.6, -17], [2.6, -17], [-3, -26], [3, -24]);
    lamps.forEach(([x, z], i) => this.lampPost(x, z, i < 6 && i % 2 === 0));
    for (let i = 0; i < 6; i++) {
      const [ax, az] = lamps[i], [bx, bz] = lamps[(i + 1) % 6];
      this.garland(new THREE.Vector3(ax, 3.3, az), new THREE.Vector3(bx, 3.3, bz), 0.7);
    }
    this.garland(new THREE.Vector3(-2.8, 3.3, 19), new THREE.Vector3(2.8, 3.3, 19), 0.4);
    this.garland(new THREE.Vector3(-2.8, 3.3, 27), new THREE.Vector3(2.8, 3.3, 27), 0.4);
    this.garland(new THREE.Vector3(-2.6, 3.3, -17), new THREE.Vector3(2.6, 3.3, -17), 0.4);
    // Bancs
    for (const [x, z, r] of [[-7.6, 6.2, -0.7], [7.8, -5.8, 2.3]]) this.bench(x, z, r);
    // Arche en sucres d'orge géants à l'entrée de la place
    for (const sx of [-1, 1]) this.candyCane(sx * 3.4, 13, sx);
    // Boîte aux lettres du Père Noël
    const box = new THREE.Group();
    box.position.set(-5.8, 0, 6.6);
    box.rotation.y = 0.6;
    const post = m(new THREE.CylinderGeometry(0.08, 0.08, 1.0, 8), M.iron);
    post.position.y = 0.5;
    box.add(post);
    const body = m(new THREE.BoxGeometry(0.7, 0.9, 0.5), M.red);
    body.position.y = 1.4;
    box.add(body);
    const lid = m(new THREE.CylinderGeometry(0.25, 0.25, 0.7, 12, 1, false, 0, Math.PI), M.red);
    lid.rotation.z = Math.PI / 2;
    lid.position.y = 1.85;
    box.add(lid);
    this.static.add(box);
    this.physics.addCylinder(-5.8, 6.6, 0.45, 0, 2.0, { noCam: true });
    this.sign([-8.2, 8.6], 0.9, ['COURRIER DU PÈRE NOËL', 'Réponse sous 364 jours'], 2.2);
  }

  lampPost(x, z, withLight) {
    const M = this.M;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const base = m(new THREE.CylinderGeometry(0.22, 0.28, 0.4, 10), M.iron);
    base.position.y = 0.2;
    g.add(base);
    const post = m(new THREE.CylinderGeometry(0.07, 0.09, 3.3, 8), M.iron);
    post.position.y = 1.85;
    g.add(post);
    const lamp = m(new THREE.CylinderGeometry(0.18, 0.12, 0.42, 6), M.lantern, { cast: false });
    lamp.position.y = 3.6;
    g.add(lamp);
    const hat = m(new THREE.ConeGeometry(0.28, 0.3, 6), M.iron);
    hat.position.y = 3.95;
    g.add(hat);
    const snow = m(new THREE.ConeGeometry(0.24, 0.12, 6), M.snow);
    snow.position.y = 4.12;
    g.add(snow);
    const wreath = m(new THREE.TorusGeometry(0.22, 0.07, 6, 14), M.greenery);
    wreath.position.set(0, 2.6, 0.1);
    g.add(wreath);
    const bow = m(new THREE.SphereGeometry(0.07, 8, 6), M.red);
    bow.position.set(0, 2.42, 0.17);
    g.add(bow);
    this.static.add(g);
    this.physics.addCylinder(x, z, 0.2, 0, 3.9, { noCam: true });
    if (withLight) {
      const l = new THREE.PointLight(0xffb870, 14, 16, 2);
      l.position.set(x, 3.4, z);
      this.scene.add(l);
      this.lampLights.push(l);
    }
  }

  bench(x, z, rot) {
    const M = this.M;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    const seat = m(new THREE.BoxGeometry(2.0, 0.1, 0.55), M.woodLight);
    seat.position.y = 0.5;
    g.add(seat);
    const back = m(new THREE.BoxGeometry(2.0, 0.5, 0.08), M.woodLight);
    back.position.set(0, 0.85, -0.25);
    g.add(back);
    for (const sx of [-0.85, 0.85]) {
      const leg = m(new THREE.BoxGeometry(0.08, 0.5, 0.5), M.iron);
      leg.position.set(sx, 0.25, 0);
      g.add(leg);
    }
    const snow = m(new THREE.BoxGeometry(1.9, 0.06, 0.5), M.snow);
    snow.position.y = 0.58;
    g.add(snow);
    this.static.add(g);
    const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
    const hx = c * 1.0 + s * 0.3, hz = s * 1.0 + c * 0.3;
    this.physics.addBox(x - hx, 0, z - hz, x + hx, 0.6, z + hz, { noCam: true, surface: 'wood' });
  }

  candyCane(x, z, side) {
    const H = 6.2, R = 0.9;
    const pts = [];
    for (let i = 0; i <= 12; i++) pts.push(new THREE.Vector3(0, (i / 12) * H, 0));
    for (let i = 1; i <= 14; i++) {
      const a = (i / 14) * Math.PI;
      pts.push(new THREE.Vector3(-side * (R - Math.cos(a) * R), H + Math.sin(a) * R, 0));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 80, 0.26, 12, false);
    const cane = m(geo, this.M.candy);
    cane.position.set(x, 0, z);
    this.static.add(cane);
    this.physics.addCylinder(x, z, 0.3, 0, H + R, { noCam: true });
    const bow = m(new THREE.TorusGeometry(0.25, 0.08, 6, 14), this.M.greenery);
    bow.position.set(x, H * 0.6, z + 0.25);
    this.static.add(bow);
  }

  // ---------------------------------------------------------------- décor divers
  buildDecor() {
    const M = this.M;
    // Panneau d'entrée du village
    this.sign([5.4, 29.2], -0.15, ['SAINT-GRELOTTIN-SUR-BOULES', 'Ses boules · Son sapin · Son PMU'], 3.4);
    // Boule de démonstration à moitié enterrée
    const demo = m(new THREE.SphereGeometry(1.6, 40, 28), new THREE.MeshStandardMaterial({ color: 0x1565c0, metalness: 0.6, roughness: 0.15, envMap: this.game.envMap }));
    demo.position.set(-6.5, 0.9, 30);
    demo.rotation.z = 0.4;
    this.static.add(demo);
    const demoCap = m(new THREE.CylinderGeometry(0.45, 0.55, 0.5, 14), M.goldTrim);
    demoCap.position.set(-6.5 - Math.sin(0.4) * 1.7, 0.9 + Math.cos(0.4) * 1.7, 30);
    demoCap.rotation.z = 0.4;
    this.static.add(demoCap);
    this.physics.addCylinder(-6.5, 30, 1.35, 0, 2.2, { surface: 'ball' });
    this.sign([-3.6, 31.6], 0.25, ['BOULE DE DÉMONSTRATION', 'Merci de ne pas lécher'], 2.2);

    // Kévin le bonhomme de neige : collider (le modèle est un PNJ)
    const [sx, sz] = LAYOUT.snowman;
    this.physics.addCylinder(sx, sz, 1.45, 0, 5.2, { surface: 'snow' });

    // Cadeau géant
    const [gx, gz, gs] = LAYOUT.gift;
    const gift = m(new THREE.BoxGeometry(gs, gs, gs), M.plain(0x1e88e5, { roughness: 0.45 }));
    gift.position.set(gx, gs / 2, gz);
    this.static.add(gift);
    for (const r of [0, Math.PI / 2]) {
      const rib = m(new THREE.BoxGeometry(gs + 0.04, gs + 0.04, 0.4), M.goldTrim);
      rib.position.set(gx, gs / 2, gz);
      rib.rotation.y = r;
      this.static.add(rib);
    }
    for (const r of [0.6, -0.6]) {
      const loop = m(new THREE.TorusGeometry(0.45, 0.12, 8, 18), M.goldTrim);
      loop.position.set(gx + gs / 2 - 0.6, gs + 0.35, gz + gs / 2 - 0.6);
      loop.rotation.set(0, Math.PI / 4, r);
      this.static.add(loop);
    }
    const gsnow = m(new THREE.BoxGeometry(gs - 0.1, 0.1, gs - 0.1), M.snow);
    gsnow.position.set(gx, gs + 0.03, gz);
    this.static.add(gsnow);
    this.physics.addBox(gx - gs / 2, 0, gz - gs / 2, gx + gs / 2, gs, gz + gs / 2, { surface: 'wood' });
    this.sign([gx - 3.2, gz + 2.6], -0.5, ['CADEAU GÉANT', 'Ne pas ouvrir avant le 25'], 2.0);

    // Luge abandonnée près de l'entrée
    const sled = new THREE.Group();
    sled.position.set(7.5, 0, 33);
    sled.rotation.y = -0.6;
    const seat = m(new THREE.BoxGeometry(0.9, 0.1, 1.6), M.woodLight);
    seat.position.y = 0.38;
    sled.add(seat);
    for (const sx2 of [-0.4, 0.4]) {
      const run = m(new THREE.BoxGeometry(0.06, 0.06, 1.9), M.iron);
      run.position.set(sx2, 0.1, 0.1);
      sled.add(run);
      const curl = m(new THREE.TorusGeometry(0.2, 0.03, 6, 10, Math.PI), M.iron);
      curl.rotation.y = Math.PI / 2;
      curl.position.set(sx2, 0.3, 1.0);
      sled.add(curl);
    }
    this.static.add(sled);

    // Quelques sapins décorés dans le village
    for (const [x, z, s] of [[-26, 2, 1.1], [24, 16.5, 1.1], [-28, -24, 1.3], [28, 26, 1.1], [-16, 43, 1.1], [11.5, 36.5, 0.9], [-12, 36, 1.0]]) {
      this.smallTree(x, z, s);
    }
  }

  smallTree(x, z, s) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    const trunk = m(new THREE.CylinderGeometry(0.2, 0.25, 0.8, 8), this.M.bark);
    trunk.position.y = 0.4;
    g.add(trunk);
    const greens = this.M.plain(0x1f5e36, { roughness: 0.9, flatShading: true });
    [[1.5, 1.7, 0.7], [1.15, 1.5, 1.6], [0.75, 1.3, 2.4]].forEach(([r, h, y]) => {
      const c = m(new THREE.ConeGeometry(r, h, 10), greens);
      c.position.y = y + h / 2;
      g.add(c);
      const sn = m(new THREE.ConeGeometry(r * 0.55, h * 0.35, 10), this.M.snow);
      sn.position.y = y + h - h * 0.17;
      g.add(sn);
    });
    this.static.add(g);
    g.updateMatrixWorld(true);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const y = 1.0 + (i % 3) * 0.8;
      const r = (1.4 - (i % 3) * 0.35) * s;
      this.addBulb(new THREE.Vector3(x + Math.cos(a) * r, y * s, z + Math.sin(a) * r));
    }
    this.physics.addCylinder(x, z, 0.9 * s, 0, 3.5 * s, { surface: 'snow' });
  }

  buildPond() {
    const P = LAYOUT.pond;
    const ice = m(new THREE.CircleGeometry(P.r, 48), this.M.ice, { cast: false });
    ice.rotation.x = -Math.PI / 2;
    ice.position.set(P.x, 0.03, P.z);
    ice.userData.noMerge = true;
    this.scene.add(ice);
    const rim = m(new THREE.TorusGeometry(P.r + 0.2, 0.35, 8, 48), this.M.snow, { cast: false });
    rim.rotation.x = Math.PI / 2;
    rim.scale.z = 0.45;
    rim.position.set(P.x, 0.02, P.z);
    this.static.add(rim);
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2;
      if (a > 5.2 && a < 6.1) continue; // garder un passage libre côté village
      const r = P.r + 0.4 + rnd() * 0.6;
      const reed = m(new THREE.CylinderGeometry(0.02, 0.03, 1.0 + rnd() * 0.6, 4), this.M.plain(0x8d7a4a), { cast: false });
      reed.position.set(P.x + Math.cos(a) * r, 0.5, P.z + Math.sin(a) * r);
      reed.rotation.z = (rnd() - 0.5) * 0.3;
      this.static.add(reed);
      const top = m(new THREE.CapsuleGeometry(0.05, 0.18, 3, 6), this.M.plain(0x5d4037), { cast: false });
      top.position.set(reed.position.x, 1.1 + rnd() * 0.3, reed.position.z);
      this.static.add(top);
    }
    this.physics.addIce(P.x, P.z, P.r);
    this.sign([P.x + 5.4, P.z - 6.0], -0.6, ['PATINOIRE MUNICIPALE', 'Fermée · le canard a gagné le procès'], 2.4);
  }

  // ---------------------------------------------------------------- forêt & montagnes
  pineGeometry() {
    const parts = [];
    const add = (geo, color, y) => {
      geo.translate(0, y, 0);
      const n = geo.attributes.position.count;
      const col = new Float32Array(n * 3);
      const c = new THREE.Color(color);
      const snow = new THREE.Color(0xf2f6ff);
      for (let i = 0; i < n; i++) {
        const py = geo.attributes.position.getY(i);
        const cc = c.clone();
        if (color !== 0x5a3d2b && (py - y) > 0.2) cc.lerp(snow, 0.55);
        col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
      }
      const g2 = geo.index ? geo.toNonIndexed() : geo;
      if (g2 !== geo) {
        // recalcul des couleurs après déindexation
        const n2 = g2.attributes.position.count;
        const col2 = new Float32Array(n2 * 3);
        for (let i = 0; i < n2; i++) {
          const py = g2.attributes.position.getY(i);
          const cc = c.clone();
          if (color !== 0x5a3d2b && (py - y) > 0.2) cc.lerp(snow, 0.55);
          col2[i * 3] = cc.r; col2[i * 3 + 1] = cc.g; col2[i * 3 + 2] = cc.b;
        }
        g2.setAttribute('color', new THREE.BufferAttribute(col2, 3));
        g2.deleteAttribute('uv');
        parts.push(g2);
      } else {
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        geo.deleteAttribute('uv');
        parts.push(geo);
      }
    };
    add(new THREE.CylinderGeometry(0.22, 0.3, 1.2, 6), 0x5a3d2b, 0.6);
    add(new THREE.ConeGeometry(1.7, 2.2, 8), 0x1b4d30, 2.0);
    add(new THREE.ConeGeometry(1.3, 1.9, 8), 0x205a37, 3.2);
    add(new THREE.ConeGeometry(0.85, 1.7, 8), 0x266b40, 4.3);
    const g = mergeGeometries(parts, false);
    g.computeVertexNormals();
    return g;
  }

  buildForestAndMountains() {
    const geo = this.pineGeometry();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
    const inside = [], outside = [];
    const B = LAYOUT.bounds;
    // Bosquets à l'intérieur des limites (avec colliders)
    const blocked = (x, z) => {
      if (Math.abs(x) < 6 && z > 8) return true; // chemin d'entrée
      if (Math.abs(x) < 4 && z < -8 && z > -42) return true; // allée de la grange
      if (x > 5 && x < 29 && z > 19 && z < 30) return true; // marché
      if (Math.hypot(x - LAYOUT.pond.x, z - LAYOUT.pond.z) < 9) return true;
      if (x > -23 && x < 23 && z > -42 && z < 16) return true; // cœur du village
      if (x > 18 && x < 33 && z > -27 && z < -11) return true; // cadeau géant
      for (const [x0, z0, x1, z1] of LAYOUT2.reserved) if (x > x0 - 2 && x < x1 + 2 && z > z0 - 2 && z < z1 + 2) return true;
      for (const [tx, tz] of [[-26, 2], [24, 16.5], [-28, -24], [28, 26], [-16, 43], [11.5, 36.5], [-12, 36]]) {
        if (Math.hypot(x - tx, z - tz) < 3.5) return true;
      }
      return false;
    };
    let guard = 0;
    while (inside.length < 46 && guard++ < 4000) {
      const x = (rnd() * 2 - 1) * (B - 2), z = (rnd() * 2 - 1) * (B - 2);
      if (Math.max(Math.abs(x), Math.abs(z)) < 31 && !(Math.abs(z) > 37)) continue;
      if (blocked(x, z)) continue;
      if (inside.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3.2)) continue;
      inside.push([x, z, 0.85 + rnd() * 0.6]);
    }
    guard = 0;
    while (outside.length < 340 && guard++ < 8000) {
      const a = rnd() * Math.PI * 2, r = 50 + rnd() * 70;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.max(Math.abs(x), Math.abs(z)) < 49) continue;
      outside.push([x, z, 1 + rnd() * 1.2, terrainHeight(x, z) - 0.3]);
    }
    const make = (list, shadow) => {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      const d = new THREE.Object3D();
      list.forEach((p, i) => {
        d.position.set(p[0], p[3] || 0, p[1]);
        d.scale.set(p[2], p[2] * (0.9 + rnd() * 0.3), p[2]);
        d.rotation.y = rnd() * Math.PI * 2;
        d.updateMatrix();
        im.setMatrixAt(i, d.matrix);
      });
      im.castShadow = shadow;
      im.receiveShadow = false;
      this.scene.add(im);
    };
    make(inside, true);
    make(outside, false);
    for (const [x, z, s] of inside) this.physics.addCylinder(x, z, 0.55 * s, 0, 5 * s, { surface: 'snow', noCam: true });

    // Montagnes
    const mMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + rnd() * 0.2;
      const r = 150 + rnd() * 70;
      const h = 45 + rnd() * 55;
      const geo2 = new THREE.ConeGeometry(30 + rnd() * 30, h, 9, 5);
      const pos = geo2.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const y = pos.getY(k);
        if (y < h / 2 - 0.1) {
          pos.setX(k, pos.getX(k) * (0.85 + rnd() * 0.3));
          pos.setZ(k, pos.getZ(k) * (0.85 + rnd() * 0.3));
          pos.setY(k, y + (rnd() - 0.5) * 4);
        }
      }
      const g3 = geo2.toNonIndexed();
      const p3 = g3.attributes.position;
      const cols = new Float32Array(p3.count * 3);
      const rock = new THREE.Color(0x56607a), snow = new THREE.Color(0xeef3ff);
      for (let k = 0; k < p3.count; k++) {
        const f = (p3.getY(k) + h / 2) / h;
        const c = rock.clone().lerp(snow, clamp((f - 0.45) * 3, 0, 1));
        cols[k * 3] = c.r; cols[k * 3 + 1] = c.g; cols[k * 3 + 2] = c.b;
      }
      g3.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      g3.computeVertexNormals();
      const mt = new THREE.Mesh(g3, mMat);
      mt.position.set(Math.cos(a) * r, h / 2 - 6, Math.sin(a) * r);
      this.scene.add(mt);
    }
  }

  buildBounds() {
    const B = LAYOUT.bounds;
    const H = 40;
    this.physics.addBox(-B - 2, 0, -B - 2, B + 2, H, -B, { noCam: true, name: 'bound' });
    this.physics.addBox(-B - 2, 0, B, B + 2, H, B + 2, { noCam: true, name: 'bound' });
    this.physics.addBox(-B - 2, 0, -B, -B, H, B, { noCam: true, name: 'bound' });
    this.physics.addBox(B, 0, -B, B + 2, H, B, { noCam: true, name: 'bound' });
    // Congères tout autour
    const pts = [];
    for (let t = -B; t <= B; t += 2.2) {
      pts.push([t, -B - 0.8], [t, B + 0.8], [-B - 0.8, t], [B + 0.8, t]);
    }
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), this.M.snow, pts.length);
    const d = new THREE.Object3D();
    pts.forEach(([x, z], i) => {
      d.position.set(x + (rnd() - 0.5), 0, z + (rnd() - 0.5));
      d.scale.set(1.8 + rnd() * 1.2, 1.0 + rnd() * 0.9, 1.8 + rnd() * 1.2);
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
    });
    im.receiveShadow = true;
    this.scene.add(im);
  }

  // ---------------------------------------------------------------- objets & PNJ
  buildProps() {
    const game = this.game;
    game.ornaments = ORNAMENT_SPOTS.map((s) => {
      const r = s.type === 'gold' ? 0.3 : 0.27;
      const o = new Ornament(game, s.type, new THREE.Vector3(s.p[0], s.p[1] + r + 0.02, s.p[2]), { saveId: s.id });
      o.hint = s.hint;
      return o;
    });
    const [gx, gz] = LAYOUT.giant;
    game.giant = new GiantBall(game, new THREE.Vector3(gx, 1.3, gz));
    game.crates = [
      new Crate(game, { pos: new THREE.Vector3(-13, 1.5, -12.2), size: [2.2, 3, 2.2], heavy: true, label: 'FOIE GRAS', sub: 'Très lourd · réservé aux costauds', weight: 200 }),
      new Crate(game, { pos: new THREE.Vector3(22.4, 0.5, -16.4), label: 'BOULES', sub: 'Ne pas secouer' }),
      new Crate(game, { pos: new THREE.Vector3(23.8, 0.5, -15.0), label: 'FRAGILE', sub: 'Contient des guirlandes' }),
      new Crate(game, { pos: new THREE.Vector3(7.4, 0.5, 15.6), label: 'APÉRO', sub: 'Chips & cacahuètes' }),
    ];
    this.physics.spheres = [...game.ornaments, game.giant];
    this.physics.crates = game.crates;
  }

  buildNPCs() {
    for (const [id, def] of Object.entries(NPC_DEFS)) {
      const rig = def.build();
      const y = def.y || 0;
      rig.root.position.set(def.pos[0], y, def.pos[1]);
      rig.root.rotation.y = def.facing;
      this.scene.add(rig.root);
      const npc = {
        id, rig, root: rig.root, pos: new THREE.Vector3(def.pos[0], y, def.pos[1]), facing: def.facing,
        baseFacing: def.facing, height: def.height || (def.snowman ? 5.2 : id === 'santa' ? 2.3 : 1.8), snowman: !!def.snowman,
        talkRadius: def.talkRadius || (def.snowman ? 3.6 : 2.6), pose: def.pose, cat: !!def.cat,
      };
      if (!def.snowman && !def.cat) this.physics.addCylinder(def.pos[0], def.pos[1], id === 'santa' ? 0.75 : 0.55, 0, npc.height, { noCam: true, name: 'npc' });
      this.npcs[id] = npc;
    }
  }

  /** Applique l'état « vu par » un lutin (i = 0/1) ou partagé (-1). Renvoie l'obscurité de la vue. */
  applyView(i) {
    for (const it of this.interiors) {
      const f = i < 0 ? it.fade ?? 1 : it.fadeP ? it.fadeP[i] : 1;
      for (const mat of it.mats) {
        mat.opacity = f;
        mat.depthWrite = f > 0.95;
      }
      if (it.camBox) it.camBox.enabled = i < 0 ? !it.inside : !(it.insideP && it.insideP[i]);
    }
    return i < 0 ? this.darkness : this.darkP[i];
  }

  // ---------------------------------------------------------------- mise à jour
  update(dt, time, playersPos) {
    this.updateGarlands(time);
    this.tree.update(dt, time);
    // Bâtiments translucides quand un lutin est dedans ; la remise plonge dans le noir.
    // On garde aussi l'état par lutin, pour l'écran scindé (chaque vue a le sien).
    let dark = 0;
    const darkP = [0, 0];
    const k = Math.min(1, dt * 6);
    for (const it of this.interiors) {
      const b = it.bounds;
      const inPos = (p) => p.x > b.x0 - 0.5 && p.x < b.x1 + 0.5 && p.z > b.z0 - 0.5 && p.z < b.z1 + 0.5 && p.y < 4;
      const flags = playersPos.map(inPos);
      const n = flags.filter(Boolean).length;
      it.inside = n;
      it.insideP = flags;
      it.fade = it.fade ?? 1;
      it.fade += ((n > 0 ? 0.16 : 1) - it.fade) * k;
      it.fadeP = it.fadeP || [1, 1];
      flags.forEach((f, i) => { it.fadeP[i] += ((f ? 0.16 : 1) - it.fadeP[i]) * k; });
      if (it.dark) {
        dark = Math.max(dark, n / Math.max(1, playersPos.length));
        flags.forEach((f, i) => { if (f) darkP[i] = 1; });
      }
    }
    this.darkness += (dark - this.darkness) * Math.min(1, dt * 2.5);
    for (let i = 0; i < 2; i++) this.darkP[i] += (darkP[i] - this.darkP[i]) * Math.min(1, dt * 2.5);
    this.applyView(-1);
    if (this.game.zones && this.game.zones.current !== 'village') return;
    // (en ligne, chez l'invité, les PNJ sont animés à partir de l'état reçu de l'hôte)
    if (!this.game.isGuest) for (const npc of Object.values(this.npcs)) npc.rig.update(dt, npc.state || { grounded: true, speed: 0, pose: npc.pose });
    if (this.tv && (this._tvT = (this._tvT || 0) + dt) > 0.08) {
      this.tv.draw(this._tvT);
      this._tvT = 0;
    }
    if (this.flag) {
      const pos = this.flag.geometry.attributes.position;
      if (!this.flagBase) this.flagBase = Float32Array.from(pos.array);
      for (let i = 0; i < pos.count; i++) {
        const x = this.flagBase[i * 3];
        pos.setZ(i, Math.sin(time * 3 + x * 3) * 0.12 * (x + 0.7));
      }
      pos.needsUpdate = true;
    }
  }
}

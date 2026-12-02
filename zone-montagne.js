// ZONE 3 : LA MONTAGNE DES CADEAUX, et son boss : le Yéti (qui ne boit que du chocolat chaud).
// Parcours vers le nord, en montée :
//  M0 plateau de départ (Jean-Claude, moniteur de ski) → M1 couloir verglacé où dévalent des
//  boules de neige → M2 cadeaux géants au-dessus du vide → M3 pont fragile (Gégé est trop lourd)
//  et pont-levis (que Dédé abaisse de l'autre côté) → passage secret → M5 plateau du
//  chasse-neige tournant (à sauter) → M6 l'arène du Yéti.
import * as THREE from 'three';
import { Ornament } from './props.js';
import { ZoneKit, SimpleLever, rockTex, hdist, keepAll } from './zone-kit.js';
import { mergeStatic } from './world.js';
import { buildJeanClaude, buildYeti } from './characters3.js';
import { stripes } from './textures.js';
import { clamp, damp, dampAngle, wrapAngle, mulberry32 } from './utils.js';

const rnd = mulberry32(3003);
const ARENA = { x: 0, z: -85, r: 15, y: 14 };
const CHECKPOINTS = [
  [0, 0, 42], [0, 7.5, 12], [0, 11.2, -17], [2, 11.2, -37], [0, 12.4, -48], [0, 14, -73],
];
const SWEEP = { x: 0, z: -54, y: 12.4, len: 7.5, speed: 1.55 };
const RAMP = { x0: -6, x1: 6, z0: 34, z1: 16, y0: 0, y1: 7.5 };

export class MountainZone {
  constructor(game, O) {
    this.game = game;
    this.O = O;
    this.name = 'montagne';
    this.group = new THREE.Group();
    this.group.name = 'zone-montagne';
    game.scene.add(this.group);
    this.kit = new ZoneKit(game, O, this.group);
    this.bounds = { x0: O.x - 60, x1: O.x + 60, z0: O.z - 120, z1: O.z + 60 };
    this.npcs = {};
    this.balls = [];
    this.planks = [];
    this.rollers = [];
    this.snowballs = [];
    this.shots = [];
  }

  get killY() {
    return CHECKPOINTS[this.cp][1] - 9;
  }

  // ================================================================ construction
  build() {
    const k = this.kit, g = this.game;
    const env = g.envMap;
    this.mats = {
      rock: new THREE.MeshStandardMaterial({ map: rockTex([3, 3]), roughness: 0.95, flatShading: true }),
      rockBig: new THREE.MeshStandardMaterial({ map: rockTex([6, 6]), roughness: 0.95, flatShading: true }),
      snow: g.world.M.snow,
      ice: g.world.M.ice,
      wood: g.world.M.woodDark,
      woodL: g.world.M.woodLight,
      rope: new THREE.MeshStandardMaterial({ color: 0xc8a165, roughness: 0.9 }),
      steel: new THREE.MeshStandardMaterial({ color: 0x5b6470, metalness: 0.7, roughness: 0.4, envMap: env }),
      candy: g.world.M.candy,
      choco: new THREE.MeshStandardMaterial({ color: 0x4e2a14, roughness: 0.15, emissive: 0x1a0800 }),
      copper: new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.9, roughness: 0.3, envMap: env }),
    };
    this.buildTerrain();
    this.buildCheckpoints();
    this.buildRamp();
    this.buildGifts();
    this.buildBridges();
    this.buildCave();
    this.buildSweeper();
    this.buildArena();
    this.buildBackdrop();
    // boules à rapporter
    this.addBall('red', -5.5, 0, 45, 'm-b1');
    this.addBall('red', 4.5, 7.5, 10, 'm-b2');
    this.addBall('red', 3.5, 10.6, -7.5, 'm-b3');
    this.addBall('gold', -6.5, 11.5, -3.5, 'm-b4');
    this.addBall('gold', -13.5, 11.2, -38, 'm-b5');
    this.addBall('red', -11.5, 11.2, -34.5, 'm-b6');
    this.addBall('red', 4.2, 12.4, -55.5, 'm-b7');
    this.addBall('red', -6, 12.4, -47.5, 'm-b8');
    // boules de neige (munitions contre le Yéti)
    for (let i = 0; i < 10; i++) {
      const o = new Ornament(g, 'snowball', k.V(0, 15, -85), { state: 'gone' });
      o.zone = 'montagne';
      o.despawn();
      this.snowballs.push(o);
      g.ornaments.push(o);
      g.physics.spheres.push(o);
    }
    this.npcs.jeanclaude = k.npc('jeanclaude', buildJeanClaude(), 5, 0, 38.5, -Math.PI / 2 - 0.3, { height: 1.85, lines: JC_LINES });
    this.buildYeti();
    // fusion du décor statique (les objets animés sont épargnés)
    for (const pl of this.planks) keepAll(pl.mesh);
    for (const p of this.pumps) keepAll(p.handle, p.lamp);
    for (const s of this.shots) keepAll(s.mesh);
    for (const r of this.rollers) keepAll(r.mesh);
    keepAll(this.draw.pivot, this.lever.group, this.fakeWall, this.sweep.pivot, this.chocoSurf, this.jet, this.shockRing, this.yeti.root, this.npcs.jeanclaude.root, ...this.cpMeshes);
    this.drawCalls = mergeStatic(this.group, true);
  }

  /** Plateau rocheux enneigé (collider plein). */
  plat(x0, x1, z0, z1, top, depth = 26, opts = {}) {
    const k = this.kit, M = this.mats;
    const w = x1 - x0, d = Math.abs(z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const rock = k.box(w, depth - 0.3, d, M.rock, cx, top - depth, cz, { cast: false });
    rock.receiveShadow = true;
    const snow = k.box(w + 0.2, 0.32, d + 0.2, M.snow, cx, top - 0.3, cz, { cast: false });
    snow.receiveShadow = true;
    // petites congères sur les bords
    if (!opts.noBumps) {
      for (let i = 0; i < Math.max(2, Math.round((w + d) / 4)); i++) {
        const edge = rnd() < 0.5;
        const bx = edge ? x0 + rnd() * w : rnd() < 0.5 ? x0 + 0.3 : x1 - 0.3;
        const bz = edge ? (rnd() < 0.5 ? Math.min(z0, z1) + 0.3 : Math.max(z0, z1) - 0.3) : Math.min(z0, z1) + rnd() * d;
        const b = k.mesh(new THREE.SphereGeometry(0.5 + rnd() * 0.5, 10, 8), M.snow, bx, top - 0.15, bz, { cast: false });
        b.scale.y = 0.45;
      }
    }
    return k.solid(x0, top - depth, z0, x1, top, z1, { surface: 'snow', ...opts });
  }

  buildTerrain() {
    const k = this.kit, M = this.mats;
    this.plat(-9, 9, 34, 48, 0);
    // falaises de part et d'autre du départ
    k.block(-30, -20, 30, -9, 9, 50, M.rockBig, { noCam: true });
    k.block(9, -20, 30, 30, 9, 50, M.rockBig, { noCam: true });
    k.block(-30, -20, 48, 30, 12, 52, M.rockBig, { noCam: true });
    this.plat(-7, 7, 8, 16, 7.5);
    this.plat(-7, 7, -22, -14, 11.2);
    this.plat(-16, 8, -42, -32, 11.2);
    // marches vers le plateau du chasse-neige
    this.plat(-4, 4, -44, -42, 11.6, 10, { noBumps: true });
    this.plat(-4, 4, -46, -44, 12.0, 10, { noBumps: true });
    this.plat(-9, 9, -62, -46, 12.4);
    // rampe douce vers l'arène
    const r = k.ramp(-3, 3, -62, -70.5, 12.4, 14, { surface: 'snow' });
    void r;
    const slope = k.mesh(new THREE.BoxGeometry(6, 0.5, 8.7), M.snow, 0, 12.95, -66.2, { cast: false });
    slope.rotation.x = Math.atan2(1.6, 8.5);
    k.box(6, 12, 8.5, M.rock, 0, 1, -66.2, { cast: false });
    // plateau de l'arène (rectangulaire, entouré de rochers en cercle)
    this.plat(-16, 16, -101, -70, ARENA.y, 30, { noBumps: true });
    // nappe de brume au fond du vide
    const mist = k.mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshBasicMaterial({ color: 0x9fb0e0, transparent: true, opacity: 0.55, depthWrite: false }), 0, -7, -20, { cast: false, recv: false });
    mist.rotation.x = -Math.PI / 2;
  }

  buildCheckpoints() {
    const k = this.kit;
    this.cpMeshes = CHECKPOINTS.map(([x, y, z], i) => {
      const g = new THREE.Group();
      g.position.copy(k.V(x + 3.2, y, z));
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8), this.mats.steel);
      pole.position.y = 1.2;
      g.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshStandardMaterial({ color: 0x9e9e9e, side: THREE.DoubleSide, roughness: 0.6 }));
      flag.position.set(0.45, 2.1, 0);
      g.add(flag);
      g.userData.flag = flag;
      this.group.add(g);
      if (i > 0) k.cyl(x + 3.2, z, 0.12, y, y + 2.4, { noCam: true });
      return g;
    });
  }

  buildRamp() {
    const k = this.kit, M = this.mats, R = RAMP;
    this.rampCol = k.ramp(R.x0, R.x1, R.z0, R.z1, R.y0, R.y1, { surface: 'ice' });
    const len = Math.hypot(R.z0 - R.z1, R.y1 - R.y0);
    const ice = k.mesh(new THREE.BoxGeometry(R.x1 - R.x0, 0.4, len), M.ice, 0, (R.y0 + R.y1) / 2 - 0.2, (R.z0 + R.z1) / 2, { cast: false });
    ice.rotation.x = Math.atan2(R.y1 - R.y0, R.z0 - R.z1);
    k.box(R.x1 - R.x0, 10, R.z0 - R.z1, M.rock, 0, -10, (R.z0 + R.z1) / 2, { cast: false });
    // parois du couloir
    k.block(-12, -10, 15, -6, 11, 34, M.rockBig, { noCam: true });
    k.block(6, -10, 15, 12, 11, 34, M.rockBig, { noCam: true });
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1;
      const z = 16 + (i >> 1) * 2.4 + rnd();
      const rk = k.mesh(new THREE.DodecahedronGeometry(1.2 + rnd() * 1.1, 0), M.rock, side * (8.5 + rnd() * 2.5), 11 + rnd() * 0.8, z, { cast: false });
      rk.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      const cap = k.mesh(new THREE.SphereGeometry(1.1, 10, 6), M.snow, rk.position.x - this.O.x, rk.position.y + 0.9, z, { cast: false });
      cap.scale.set(1.2, 0.35, 1.1);
    }
    k.sign(['COULOIR DU VERGLAS', 'Courez (Maj) ou glissez'], 3.4, 1.1, -3.5, 2.2, 34.6, 0, { bg: '#0d47a1', fg: '#ffffff', accent: '#ffeb3b' });
    k.box(0.12, 1.8, 0.12, M.steel, -3.5, 0, 34.7);
    // boules de neige qui dévalent
    for (let i = 0; i < 3; i++) {
      const m = k.mesh(new THREE.IcosahedronGeometry(1.05, 2), this.mats.snow, 0, -50, 0);
      this.rollers.push({ mesh: m, active: false, x: 0, z: 0, y: 0 });
    }
  }

  buildGifts() {
    const k = this.kit;
    const colors = [0xd32f2f, 0x1e88e5, 0x43a047, 0x8e24aa, 0xffb300, 0x00897b];
    const defs = [
      [0, 4, 3, 8.3], [-3, 0, 3, 9.1], [0.5, -4, 2.6, 9.9], [3.5, -7.5, 3, 10.6], [1, -11, 3, 11.2], [-6.5, -3.5, 2.4, 11.5],
    ];
    defs.forEach(([x, z, s, top], i) => {
      const col = colors[i % colors.length];
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.1 });
      k.box(s, 2.2, s, mat, x, top - 2.2, z);
      const rib = new THREE.MeshStandardMaterial({ color: 0xfff3c4, roughness: 0.3, metalness: 0.4 });
      k.box(s + 0.04, 2.24, 0.3, rib, x, top - 2.22, z, { cast: false });
      k.box(0.3, 2.24, s + 0.04, rib, x, top - 2.22, z, { cast: false });
      for (const a of [0.7, -0.7]) {
        const bow = k.mesh(new THREE.TorusGeometry(0.32, 0.09, 8, 16), rib, x, top + 0.22, z, { cast: false });
        bow.rotation.set(Math.PI / 2 - 0.5, a, 0);
      }
      k.box(s * 0.45, 22, s * 0.45, this.mats.rock, x, top - 24.2, z, { cast: false });
      k.solid(x - s / 2, top - 24, z - s / 2, x + s / 2, top, z + s / 2, { surface: 'wood', name: 'gift' });
    });
  }

  buildBridges() {
    const k = this.kit, M = this.mats;
    // pont fragile (planches)
    const z0 = -22, n = 8, L = 10 / n;
    for (let i = 0; i < n; i++) {
      const za = z0 - i * L, zb = za - L;
      const mesh = k.box(2.0, 0.16, L - 0.08, M.woodL, -3.6, 11.04, (za + zb) / 2);
      mesh.rotation.z = (rnd() - 0.5) * 0.06;
      const col = k.solid(-4.6, 10.9, zb, -2.6, 11.2, za, { surface: 'wood', name: 'plank' });
      this.planks.push({ mesh, col, home: mesh.position.clone(), crack: 0, gone: 0, fall: 0 });
    }
    for (const x of [-4.7, -2.5]) {
      for (const z of [-22, -32]) k.box(0.14, 1.3, 0.14, M.wood, x, 11.2, z);
      const rope = k.mesh(new THREE.CylinderGeometry(0.035, 0.035, 10, 6), M.rope, x, 12.2, -27, { cast: false });
      rope.rotation.x = Math.PI / 2;
    }
    k.sign(['PONT DE LA BELLE-MÈRE', 'Charge max : 50 kg'], 2.8, 0.9, -6.2, 12.4, -21.2, 0, { bg: '#5d4037', fg: '#ffffff', accent: '#ffcc80' });
    k.box(0.1, 1.4, 0.1, M.wood, -6.2, 11.2, -21.3);
    // pont-levis (en métal), relevé tant que Dédé n'a pas tiré le levier
    const pivot = new THREE.Group();
    pivot.position.copy(k.V(2.5, 11.2, -32));
    this.group.add(pivot);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3, 0.25, 10), M.steel);
    deck.position.set(0, -0.125, 5);
    deck.castShadow = true;
    pivot.add(deck);
    for (let i = 0; i < 10; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(3, 0.06, 0.12), M.woodL);
      slat.position.set(0, 0.02, 0.5 + i);
      pivot.add(slat);
    }
    this.draw = { pivot, angle: -1.35, open: false, col: k.solid(1, 10.95, -32, 4, 11.2, -22, { surface: 'metal', name: 'drawbridge' }) };
    this.draw.col.enabled = false;
    pivot.rotation.x = this.draw.angle;
    for (const x of [0.8, 4.2]) k.box(0.3, 3.2, 0.3, M.steel, x, 11.2, -32.2);
    this.lever = new SimpleLever(this.game, k.V(5.6, 11.2, -34.2), Math.PI, this.group);
    k.solid(5.3, 11.2, -34.45, 5.9, 11.5, -33.95, { surface: 'metal' });
  }

  buildCave() {
    const k = this.kit, M = this.mats;
    // grotte secrète à l'ouest de M3b : murs de roche, et une « fausse paroi » traversable
    k.block(-17, 11.2, -43, -8.6, 17, -41.8, M.rockBig);
    k.block(-17, 11.2, -32.2, -8.6, 17, -31, M.rockBig);
    k.block(-17.5, 11.2, -43, -16, 17, -31, M.rockBig);
    k.block(-17.5, 16, -43, -8.6, 17.5, -31, M.rockBig, { noCam: true });
    this.fakeWall = k.mesh(new THREE.BoxGeometry(0.8, 4.8, 9.8), new THREE.MeshStandardMaterial({ map: rockTex([2, 2]), roughness: 0.95, flatShading: true, transparent: true }), -8.6, 13.6, -37);
    // une fissure suspecte
    const crack = k.mesh(new THREE.PlaneGeometry(0.15, 2.4), new THREE.MeshBasicMaterial({ color: 0x1a1a2a }), -8.18, 12.6, -36.4, { cast: false });
    crack.rotation.y = Math.PI / 2;
    this.caveLight = k.light(0x9fd8ff, 0, 10, -12.5, 13.5, -37);
    // des cristaux qui brillent dans la grotte
    for (let i = 0; i < 6; i++) {
      const c = k.mesh(new THREE.OctahedronGeometry(0.35 + rnd() * 0.3), new THREE.MeshStandardMaterial({ color: 0x9fd8ff, emissive: 0x2d7fbf, emissiveIntensity: 1.6, roughness: 0.1 }), -15.5 + rnd() * 6, 11.4, -41 + rnd() * 8, { cast: false });
      c.scale.y = 1.8;
    }
  }

  buildSweeper() {
    const k = this.kit, M = this.mats, S = SWEEP;
    const pivot = new THREE.Group();
    pivot.position.copy(k.V(S.x, S.y, S.z));
    this.group.add(pivot);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 2.4, 16), M.candy);
    pillar.position.y = 1.2;
    pillar.castShadow = true;
    pivot.add(pillar);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 10), new THREE.MeshStandardMaterial({ color: 0xffd54f, metalness: 0.8, roughness: 0.2 }));
    cap.position.y = 2.5;
    pivot.add(cap);
    const arm = new THREE.Group();
    arm.position.y = 0.6;
    pivot.add(arm);
    const barMat = new THREE.MeshStandardMaterial({ map: stripes('#ffffff', '#d32f2f', 10, true), roughness: 0.35 });
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, S.len * 2, 16), barMat);
    bar.rotation.z = Math.PI / 2;
    bar.castShadow = true;
    arm.add(bar);
    for (const sx of [-1, 1]) {
      const end = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.3 }));
      end.position.x = sx * S.len;
      arm.add(end);
    }
    this.sweep = { pivot, arm, angle: 0, hitT: { 1: 0, 2: 0 } };
    k.cyl(S.x, S.z, 0.75, S.y, S.y + 2.6, { noCam: true });
    // petits murets de neige sur les côtés du plateau
    k.block(-9.8, 12.4, -62, -9, 13.4, -46, M.snow, { noCam: true });
    k.block(9, 12.4, -62, 9.8, 13.4, -46, M.snow, { noCam: true });
    k.sign(['ATTENTION', 'Sucre d\'orge rotatif · Sautez !'], 3, 1, 6.5, 14, -46.3, 0, { bg: '#b71c1c', fg: '#ffffff', accent: '#ffeb3b' });
    k.box(0.1, 1.6, 0.1, M.steel, 6.5, 12.4, -46.2);
  }

  buildArena() {
    const k = this.kit, M = this.mats, A = ARENA;
    // disque de neige
    const disk = k.mesh(new THREE.CylinderGeometry(A.r + 0.5, A.r + 0.5, 0.2, 48), M.snow, A.x, A.y - 0.05, A.z, { cast: false });
    disk.receiveShadow = true;
    // couronne de rochers (ouverte au sud)
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      if (Math.abs(wrapAngle(a - Math.PI / 2)) < 0.33) continue; // entrée au sud (+z)
      const x = A.x + Math.cos(a) * (A.r + 1.2), z = A.z + Math.sin(a) * (A.r + 1.2);
      const s = 1.4 + rnd() * 1.2;
      const rock = k.mesh(new THREE.DodecahedronGeometry(s, 0), M.rock, x, A.y + s * 0.5, z);
      rock.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      rock.scale.y = 1.2 + rnd() * 0.8;
      k.cyl(x, z, 1.6, A.y - 1, A.y + 6, { noCam: true });
    }
    // la grotte du Yéti, au nord : une arche de gros rochers autour d'une bouche sombre
    k.solid(-9, A.y, -104, 9, A.y + 12, -100.5, { noCam: true });
    k.box(18, 12, 3.5, M.rock, 0, A.y, -102.6, { cast: false });
    const arch = [[-6.2, 1.6, 2.6], [-6.6, 4.6, 2.4], [-5.2, 7.3, 2.3], [-2.4, 8.9, 2.4], [0.8, 9.3, 2.5], [3.8, 8.4, 2.4], [5.9, 6.2, 2.4], [6.5, 3.2, 2.5], [6.1, 0.9, 2.2], [-9.5, 3.5, 3.2], [9.6, 4, 3.4], [-8.8, 9.2, 3.0], [9.0, 9.8, 3.0], [0, 12.2, 3.6]];
    for (const [x, y, r] of arch) {
      const rk = k.mesh(new THREE.DodecahedronGeometry(r, 0), M.rock, x, A.y + y, -100.2 + rnd() * 0.6);
      rk.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      rk.scale.set(1, 0.85 + rnd() * 0.3, 0.8);
    }
    // de la neige sur le haut de l'arche, et les boules volées accrochées autour de l'entrée
    const capM = this.mats.snow;
    for (const [x, y] of [[-4.5, 10.2], [-1, 11.4], [2.6, 11], [5.4, 9.2]]) {
      const cap = k.mesh(new THREE.SphereGeometry(1.4, 12, 8), capM, x, A.y + y, -100.4, { cast: false });
      cap.scale.set(1.3, 0.45, 1);
    }
    const stolen = [0xd81b2a, 0xffc23d, 0xd81b2a, 0x1e88e5, 0xd81b2a, 0xffc23d, 0x43a047];
    stolen.forEach((col, i) => {
      const a2 = Math.PI * (0.12 + (i / (stolen.length - 1)) * 0.76);
      const bx = Math.cos(a2) * 5.2, by = A.y + 0.8 + Math.sin(a2) * 6.4;
      k.mesh(new THREE.SphereGeometry(0.32, 14, 10), new THREE.MeshStandardMaterial({ color: col, metalness: 0.6, roughness: 0.2, envMap: this.game.envMap }), bx, by, -98.9, { cast: false });
    });
    const mouth = k.mesh(new THREE.CircleGeometry(4.2, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x0b0b18 }), 0, A.y, -100.45, { cast: false });
    void mouth;
    k.sign(['CHEZ YÉTI', 'Sonnez fort · Pas de démarcheurs'], 3.6, 1.2, 5.2, A.y + 3.2, -100.4, 0, { bg: '#4e342e', fg: '#ffffff', accent: '#ffcc80' });
    // chaudron de chocolat chaud
    const cx = 0, cz = -95.5;
    const pot = k.mesh(new THREE.SphereGeometry(2.0, 24, 16, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), new THREE.MeshStandardMaterial({ color: 0x212121, metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide }), cx, A.y + 1.7, cz);
    void pot;
    this.chocoSurf = k.mesh(new THREE.CircleGeometry(1.75, 24), M.choco, cx, A.y + 2.5, cz, { cast: false });
    this.chocoSurf.rotation.x = -Math.PI / 2;
    k.cyl(cx, cz, 2.0, A.y, A.y + 2.6, { noCam: true });
    this.cauldron = k.V(cx, A.y, cz);
    this.fireLight = k.light(0xff7a1a, 18, 12, cx, A.y + 0.6, cz + 0.5);
    this.game.effects.addFireSource(k.V(cx, A.y + 0.3, cz + 1.8));
    // pompes à chocolat (une de chaque côté, reliées au chaudron)
    this.pumps = [-9, 9].map((x) => {
      const z = -88;
      const base = k.box(1.0, 1.1, 1.0, M.copper, x, A.y, z);
      void base;
      k.solid(x - 0.5, A.y, z - 0.5, x + 0.5, A.y + 1.1, z + 0.5, { surface: 'metal' });
      const handle = new THREE.Group();
      handle.position.copy(k.V(x, A.y + 1.2, z));
      this.group.add(handle);
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.4, 8), M.steel);
      stick.rotation.z = Math.PI / 2;
      stick.position.x = x < 0 ? 0.55 : -0.55;
      handle.add(stick);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffd54f, roughness: 0.3 }));
      knob.position.x = x < 0 ? 1.25 : -1.25;
      handle.add(knob);
      // tuyau vers le chaudron
      const dx = cx - x, dz = cz - z;
      const len = Math.hypot(dx, dz);
      const pipe = k.mesh(new THREE.CylinderGeometry(0.12, 0.12, len, 8), M.copper, (x + cx) / 2, A.y + 0.15, (z + cz) / 2, { cast: false });
      pipe.rotation.set(Math.PI / 2, 0, -Math.atan2(dx, dz));
      pipe.rotation.order = 'YXZ';
      pipe.rotation.set(Math.PI / 2, Math.atan2(dx, dz), 0);
      const lamp = k.mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xff1744, emissiveIntensity: 1.5 }), x, A.y + 2.0, z, { cast: false });
      k.sign(['POMPE À', 'CHOCOLAT'], 1.4, 0.6, x, A.y + 2.6, z, x < 0 ? Math.PI / 2 : -Math.PI / 2, { bg: '#4e2a14', fg: '#ffe0b2', accent: '#ffe0b2' });
      return { pos: k.V(x, A.y, z), handle, lamp, activeT: 0, anim: 0 };
    });
    // tas de boules de neige (munitions)
    this.piles = [[-8, -74], [8, -74], [-13, -91], [13, -91]].map(([x, z]) => {
      for (let i = 0; i < 6; i++) {
        const b = k.mesh(new THREE.SphereGeometry(0.34, 12, 10), M.snow, x + (i % 3 - 1) * 0.55, A.y + 0.3 + Math.floor(i / 3) * 0.45, z + (i % 2) * 0.3, { cast: false });
        void b;
      }
      return k.V(x, A.y, z);
    });
    // barre de vie du boss : chopes de chocolat avalées
    this.shockRing = k.mesh(new THREE.TorusGeometry(1, 0.18, 6, 48), new THREE.MeshBasicMaterial({ color: 0xdff3ff, transparent: true, opacity: 0.8 }), 0, -50, 0, { cast: false, recv: false });
    this.shockRing.rotation.x = Math.PI / 2;
    this.jet = k.mesh(new THREE.CylinderGeometry(0.35, 0.6, 6, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x5d3418, roughness: 0.1, emissive: 0x200c02, transparent: true, opacity: 0.9 }), cx, A.y + 5, cz, { cast: false });
    this.jet.visible = false;
    // projectiles du Yéti
    for (let i = 0; i < 4; i++) {
      const m = k.mesh(new THREE.IcosahedronGeometry(0.5, 1), M.snow, 0, -50, 0);
      this.shots.push({ mesh: m, active: false });
    }
  }

  /** Aurore boréale : un ruban de lumière qui ondule au-dessus des sommets. */
  buildAurora() {
    const geo = new THREE.PlaneGeometry(420, 70, 96, 1);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `uniform float uTime; varying vec2 vUv;
        void main(){ vUv = uv; vec3 p = position;
          p.z += sin(p.x * 0.018 + uTime * 0.25) * 22.0 + sin(p.x * 0.05 - uTime * 0.4) * 6.0;
          p.y += sin(p.x * 0.03 + uTime * 0.3) * 6.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform float uTime; varying vec2 vUv;
        void main(){
          float band = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
          float rays = 0.55 + 0.45 * sin(vUv.x * 160.0 + uTime * 1.3) * sin(vUv.x * 37.0 - uTime * 0.7);
          float edge = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
          vec3 col = mix(vec3(0.15, 1.0, 0.55), vec3(0.65, 0.3, 1.0), vUv.y);
          gl_FragColor = vec4(col * band * rays * edge * 0.55, 1.0);
        }`,
    });
    const a = new THREE.Mesh(geo, mat);
    a.position.copy(this.kit.V(0, 95, -230));
    a.rotation.x = -0.35;
    a.frustumCulled = false;
    a.renderOrder = -5;
    a.userData.keep = true;
    this.group.add(a);
    this.aurora = a;
  }

  buildBackdrop() {
    const k = this.kit;
    this.buildAurora();
    const peakMat = new THREE.MeshStandardMaterial({ color: 0x8d97b5, roughness: 0.95, flatShading: true });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.85, flatShading: true });
    const peaks = [[-70, -60, 40, 60], [70, -40, 34, 52], [-60, 20, 30, 40], [64, 30, 28, 38], [0, -150, 60, 80], [-40, -130, 36, 55], [45, -125, 40, 62], [-90, -10, 30, 45], [95, -90, 35, 50]];
    for (const [x, z, r, h] of peaks) {
      const geo = new THREE.ConeGeometry(r, h, 7, 3);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) > h / 2 - 0.1) continue;
        pos.setX(i, pos.getX(i) * (0.85 + rnd() * 0.3));
        pos.setZ(i, pos.getZ(i) * (0.85 + rnd() * 0.3));
      }
      geo.computeVertexNormals();
      k.mesh(geo, peakMat, x, h / 2 - 30, z, { cast: false, recv: false });
      const cap = k.mesh(new THREE.ConeGeometry(r * 0.36, h * 0.36, 7, 1), capMat, x, h - 30 - h * 0.18 + 0.4, z, { cast: false, recv: false });
      void cap;
    }
    // sapins
    const tree = new THREE.ConeGeometry(1.4, 3.6, 7);
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x1e5a36, roughness: 0.9, flatShading: true });
    const spots = [[-8, 0, 46], [8, 0, 46], [-8.4, 0, 36], [8.3, 0, 31], [-6.5, 7.5, 9], [6.4, 7.5, 15], [-6.5, 11.2, -15], [6.5, 11.2, -21], [7.5, 11.2, -41], [-8.5, 12.4, -61], [8.4, 12.4, -61], [-15, 14, -96], [15, 14, -94]];
    const im = new THREE.InstancedMesh(tree, treeMat, spots.length);
    const m4 = new THREE.Matrix4();
    spots.forEach(([x, y, z], i) => {
      const s = 0.8 + rnd() * 0.5;
      m4.compose(k.V(x, y + 1.8 * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
      im.setMatrixAt(i, m4);
    });
    im.castShadow = true;
    this.group.add(im);
    // refuge du départ
    const M = this.mats;
    k.block(-8, 0, 41, -4, 2.6, 46, M.wood);
    const roof = k.mesh(new THREE.ConeGeometry(3.6, 1.8, 4), this.game.world.M.roof(0x6d2c2c), -6, 3.5, 43.5);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 1, 1.3);
    k.sign(['ÉCOLE DE SKI', 'Jean-Claude · Moniteur depuis 1974'], 3.4, 1, -6, 2.0, 40.9, Math.PI, { bg: '#c62828', fg: '#ffffff', accent: '#ffeb3b' });
    k.sign(['MONTAGNE DES CADEAUX', '↑ Grotte du Yéti : 2 h (Dédé) · 4 h (Gégé)'], 4.2, 1.3, 2.5, 1.8, 33.6, 0, { bg: '#1b5e20', fg: '#ffffff', accent: '#ffeb3b' });
    k.box(0.12, 1.4, 0.12, M.steel, 2.5, 0, 33.7);
  }

  buildYeti() {
    const k = this.kit;
    const rig = buildYeti();
    this.group.add(rig.root);
    this.yeti = {
      rig, root: rig.root, pos: k.V(0, ARENA.y, -91), facing: 0, vel: new THREE.Vector3(), state: 'sleep', t: 0,
      col: k.cyl(0, -91, 1.35, ARENA.y, ARENA.y + 4.6, { noCam: true, name: 'yeti' }),
    };
    this.npcs.yeti = { id: 'yeti', rig, root: rig.root, pos: this.yeti.pos, facing: 0, baseFacing: 0, height: 4.4, talkRadius: 0, snowman: true, zoneNpc: true, noTalk: true };
  }

  addBall(type, x, top, z, id) {
    const r = type === 'gold' ? 0.3 : 0.27;
    const o = new Ornament(this.game, type, this.kit.V(x, top + r + 0.02, z), { saveId: id });
    o.zone = 'montagne';
    o.toHotte = true;
    this.game.ornaments.push(o);
    this.game.physics.spheres.push(o);
    this.balls.push(o);
  }

  // ================================================================ état
  reset() {
    this.cp = 0;
    this.secretFound = false;
    this.fakeWall.material.opacity = 1;
    this.caveLight.intensity = 0;
    this.draw.open = false;
    this.draw.angle = -1.35;
    this.draw.col.enabled = false;
    this.lever.pulled = false;
    this.rollT = 0;
    this.rollLane = 0;
    for (const r of this.rollers) { r.active = false; r.mesh.position.y = -50; }
    for (const pl of this.planks) { pl.crack = 0; pl.gone = 0; pl.col.enabled = true; pl.mesh.position.copy(pl.home); pl.mesh.visible = true; }
    for (const o of this.balls) o.reset();
    for (const o of this.snowballs) o.despawn();
    this.sweep.angle = 0;
    this.bridgeHinted = false;
    this.greeted = false;
    this.resetBoss();
  }

  resetBoss() {
    const y = this.yeti;
    y.state = 'sleep';
    y.t = 0;
    y.pos.copy(this.kit.V(0, ARENA.y, -91));
    y.facing = 0;
    y.hits = 0;
    y.drinks = 0;
    y.round = 1;
    y.target = null;
    y.attackT = 2.5;
    y.action = null;
    y.lift = 0;
    y.ko = 0;
    y.root.rotation.set(0, 0, 0);
    this.bossStarted = false;
    this.bossDone = false;
    for (const s of this.shots) { s.active = false; s.mesh.position.y = -50; }
    for (const p of this.pumps) { p.activeT = 0; }
    this.shockRing.position.y = -50;
    this.shock = null;
    this.jet.visible = false;
    for (const o of this.snowballs) o.despawn();
    this.syncYeti();
  }

  get bossActive() {
    return this.bossStarted && !this.bossDone;
  }

  async enter(fromSave) {
    const g = this.game;
    g.ui.zoneCard('ZONE 3', 'La montagne des cadeaux', 'Altitude : beaucoup. Température : pas assez.');
    if (fromSave) return;
    const run = g.runId;
    await g.wait(0.6);
    if (run !== g.runId) return;
    await g.playScript('mountainIntro');
    if (run !== g.runId) return;
    g.ui.banner('ZONE 3 · LA MONTAGNE DES CADEAUX', 'Suivez les traces du Yéti jusqu\'à sa grotte');
    g.audio.play('objective');
    g.missions.save();
  }

  objective() {
    const y = this.yeti;
    if (this.game.missions.phase === 'boss') {
      if (y.state === 'drinkWait') return { title: 'LES POMPES, VITE !', desc: 'Actionnez les deux pompes à chocolat EN MÊME TEMPS pendant qu\'il est sonné.', progress: y.drinks / 3, count: `Chocolémie du Yéti : ${y.drinks} / 3` };
      return { title: 'Mettez le Yéti au tapis', desc: 'Il pare tout ce qui arrive de face avec sa tasse. Un lutin l\'occupe, l\'autre lui lance des boules de neige DANS LE DOS !', progress: y.drinks / 3, count: `Tournis : ${y.hits}/3 · Chocolémie : ${y.drinks}/3` };
    }
    const names = ['Le couloir du verglas', 'Les cadeaux suspendus', 'Les ponts', 'Les ponts', 'Le sucre d\'orge rotatif', 'La grotte du Yéti'];
    const desc = [
      'Courez (Maj) pour remonter la pente glacée, et évitez les boules de neige.',
      'Sautez de cadeau en cadeau. Le vide, c\'est en bas.',
      'Le pont fragile ne supporte pas Gégé. Dédé, passez et abaissez le pont-levis !',
      'Abaissez le pont-levis pour Gégé. Et cette paroi fissurée, à l\'ouest… bizarre.',
      'Sautez par-dessus le sucre d\'orge géant qui tourne.',
      'Entrez dans l\'arène du Yéti.',
    ];
    const i = clamp(this.cp, 0, 5);
    return { title: names[i], desc: desc[i], progress: this.cp / 5, count: `Refuge ${this.cp + 1} / 6 · Hotte : ${this.game.zones.hotteCount} boules` };
  }

  markers() {
    const k = this.kit;
    const out = [];
    if (this.game.missions.phase === 'boss') {
      const y = this.yeti;
      if (y.state === 'drinkWait') {
        for (const p of this.pumps) if (p.activeT <= 0) out.push({ pos: p.pos.clone().add(new THREE.Vector3(0, 2.6, 0)), label: 'Pompe', color: '#ffb74d' });
      } else if (!this.game.players.some((p) => p.carrying && p.carrying.type === 'snowball') && !this.snowballs.some((o) => o.state === 'free')) {
        const mid = this.game.midpoint();
        let best = this.piles[0], bd = Infinity;
        for (const pl of this.piles) { const d = pl.distanceToSquared(mid); if (d < bd) { bd = d; best = pl; } }
        out.push({ pos: best.clone().add(new THREE.Vector3(0, 1.4, 0)), label: 'Boules de neige', color: '#dff3ff' });
      }
      return out;
    }
    const next = [[0, 8.5, 12], [1, 12.5, -12], [2.5, 12.5, -30], [0, 13.5, -46], [0, 15, -71], [0, 16, -80]][clamp(this.cp, 0, 5)];
    if (this.cp === 2 && !this.draw.open) out.push({ pos: this.lever.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), label: 'Levier', color: '#ff8a65' });
    else out.push({ pos: k.V(next[0], next[1], next[2]), label: this.cp >= 4 ? 'Grotte du Yéti' : 'Par ici', color: '#7ee08a' });
    return out;
  }

  // ================================================================ interactions
  findActions(p, consider) {
    const g = this.game;
    if (p.carrying) return;
    if (!this.draw.open) {
      const d = hdist(p, this.lever.pos);
      if (d < 1.8 && Math.abs(p.pos.y - this.lever.pos.y) < 1) consider({ type: 'm-lever', label: 'Abaisser le pont-levis' }, d, 0.1);
    }
    for (const pile of this.piles) {
      const d = hdist(p, pile);
      if (d < 1.9 && Math.abs(p.pos.y - pile.y) < 1) consider({ type: 'm-snow', label: 'Prendre une boule de neige' }, d, 0.3);
    }
    if (g.missions.phase === 'boss') {
      for (const pump of this.pumps) {
        const d = hdist(p, pump.pos);
        if (d > 2.0) continue;
        if (this.yeti.state === 'drinkWait') consider({ type: 'm-pump', pump, label: 'Pomper le chocolat !' }, d, 0.05);
        else consider({ type: 'hint', label: 'La pompe ne marche que quand le Yéti a le tournis' }, d, 1.2);
      }
    }
    const jc = this.npcs.jeanclaude;
    const dj = hdist(p, jc.pos);
    if (dj < jc.talkRadius && Math.abs(p.pos.y - jc.pos.y) < 2) consider({ type: 'talk', npc: jc, label: 'Parler à Jean-Claude' }, dj, 0.6);
  }

  execute(p, a) {
    const g = this.game;
    switch (a.type) {
      case 'm-lever':
        this.lever.pulled = true;
        this.draw.open = true;
        g.audio.play('lever');
        g.audio.play('gate');
        p.startAction('pickup', 0.3);
        g.ui.banner('PONT-LEVIS ABAISSÉ', 'Gégé peut traverser sans faire « crac »');
        g.bark(p, 'drawbridge', 1, true);
        g.missions.save();
        return true;
      case 'm-snow':
        this.takeSnowball(p);
        return true;
      case 'm-pump':
        a.pump.activeT = 1.8;
        a.pump.anim = 1;
        g.audio.play('lever');
        p.startAction('pickup', 0.25);
        this.checkPumps(p);
        return true;
      default:
        return false;
    }
  }

  takeSnowball(p) {
    const g = this.game;
    let o = this.snowballs.find((q) => q.state === 'gone');
    if (!o) o = this.snowballs.filter((q) => q.state === 'free').sort((a, b) => (a.spawnT || 0) - (b.spawnT || 0))[0];
    if (!o) return;
    const hold = new THREE.Vector3();
    o.spawn(p.holdPoint(hold), 'carried');
    o.spawnT = g.time;
    p.carrying = o;
    p.startAction('pickup', 0.3);
    g.audio.play('pickup');
    g.bark(p, 'snowballTake', 0.35);
  }

  aimPoints(p, c, aimAt) {
    if (!c || !this.bossActive) return;
    const y = this.yeti;
    if (y.state === 'ko') return;
    aimAt(new THREE.Vector3(y.pos.x, y.pos.y + 3.2, y.pos.z), 22, 34, 'Viser le Yéti !');
  }

  // ================================================================ simulation
  fixed(h) {
    const g = this.game;
    const players = g.players;
    // refuges (points de reprise)
    for (let i = this.cp + 1; i < CHECKPOINTS.length; i++) {
      const [x, y, z] = CHECKPOINTS[i];
      const c = this.kit.V(x, y, z);
      if (players.some((p) => p.grounded && Math.abs(p.pos.y - y) < 1.5 && Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < 5)) {
        this.cp = i;
        g.audio.play('objective');
        g.toast('Refuge atteint : point de reprise enregistré');
        g.effects.sparkleBurst(c.clone().add(new THREE.Vector3(3.2, 2.2, 0)), 0x7ee08a, 30, 3);
        g.missions.save();
        if (i === 2 && !this.bridgeHinted) {
          this.bridgeHinted = true;
          const d = players.find((q) => q.kind === 'dede');
          g.wait(1.5).then(() => g.bark(d, 'bridgeHint', 1, true));
        }
      }
    }
    // boules de neige qui dévalent le couloir
    const R = RAMP;
    this.rollT -= h;
    const busy = players.some((p) => p.pos.z < this.O.z + R.z0 + 2 && p.pos.z > this.O.z + R.z1 - 1 && Math.abs(p.pos.x - this.O.x) < 7);
    if (this.rollT <= 0 && busy) {
      this.rollT = 1.25 + rnd() * 0.5;
      const r = this.rollers.find((q) => !q.active);
      if (r) {
        r.active = true;
        this.rollLane = (this.rollLane + 1 + Math.floor(rnd() * 2)) % 3;
        r.x = [-3.6, 0, 3.6][this.rollLane];
        r.z = R.z1 - 0.5;
      }
    }
    const k = (R.y1 - R.y0) / (R.z0 - R.z1);
    for (const r of this.rollers) {
      if (!r.active) continue;
      r.z += 7.5 * h;
      r.y = r.z < R.z1 ? R.y1 : R.y1 - (r.z - R.z1) * k;
      if (r.z > R.z0 + 1.5) r.y -= (r.z - R.z0 - 1.5) * 1.2;
      if (r.z > R.z0 + 8) { r.active = false; r.mesh.position.y = -50; continue; }
      const wx = this.O.x + r.x, wz = this.O.z + r.z;
      r.mesh.position.set(wx, r.y + 1.0, wz);
      r.mesh.rotation.x += 7.5 * h / 1.05;
      for (const p of players) {
        if (p.hitRollT > 0) continue;
        if (Math.hypot(p.pos.x - wx, p.pos.z - wz) < 1.5 && Math.abs(p.pos.y + 0.8 - (r.y + 1)) < 1.6) {
          p.vel.set((p.pos.x - wx) * 2, 5, 8);
          p.grounded = false;
          p.groundRef = null;
          p.stun = 0.8;
          p.hitRollT = 1.2;
          g.audio.play('bump');
          g.effects.snowPuff(p.pos, 16, 1.2);
          g.comic(p.pos, 'FLOC !', '#dff3ff', 1.8);
          g.bark(p, 'snowballHit', 1, true);
        }
      }
    }
    for (const p of players) if (p.hitRollT > 0) p.hitRollT -= h;
    // planches fragiles
    for (const pl of this.planks) {
      if (pl.gone > 0) {
        pl.gone -= h;
        if (pl.gone <= 0) {
          pl.col.enabled = true;
          pl.mesh.position.copy(pl.home);
          pl.mesh.visible = true;
          pl.crack = 0;
        }
        continue;
      }
      let load = 0;
      for (const p of players) if (p.grounded && p.groundRef === pl.col) load += p.kind === 'gege' ? 8 : 0.75;
      if (load > 0) {
        pl.crack += load * h;
        if (pl.crack > 0.25 && !pl.creaked) {
          pl.creaked = true;
          g.audio.play('creak');
        }
      } else pl.crack = Math.max(0, pl.crack - h * 0.3);
      if (pl.crack >= 1) {
        pl.col.enabled = false;
        pl.gone = 6;
        pl.fall = 0;
        pl.creaked = false;
        g.audio.play('bonk');
        g.audio.play('creak');
        g.comic(pl.home, 'CRAC !', '#ffcc80', 0.6);
        g.effects.dust(pl.home, 8);
        const vic = players.find((p) => p.groundRef === pl.col);
        if (vic) {
          vic.grounded = false;
          vic.groundRef = null;
          if (this.cooldownBark(vic, 'plankBreak_' + vic.kind)) g.bark(vic, 'plankBreak_' + vic.kind, 1, true);
        }
      }
    }
    // pont-levis
    const D = this.draw;
    D.angle = damp(D.angle, D.open ? 0 : -1.35, 2.2, h);
    D.col.enabled = D.angle > -0.06;
    // passage secret
    if (!this.secretFound && players.some((p) => p.pos.x < this.O.x - 8.7 && p.pos.z < this.O.z - 32 && p.pos.z > this.O.z - 42 && p.pos.y > 10)) {
      this.secretFound = true;
      g.audio.play('gold');
      g.ui.banner('PASSAGE SECRET !', 'Jean-Claude avait raison : la paroi sonnait creux');
      for (const p of players) g.missions.score[p.id] += 25;
      g.stats.secrets = (g.stats.secrets || 0) + 1;
      g.missions.save();
    }
    // sucre d'orge rotatif
    const S = this.sweep, SW = SWEEP;
    S.angle += SW.speed * h;
    const cx = this.O.x + SW.x, cz = this.O.z + SW.z;
    const dx = Math.cos(S.angle), dz = -Math.sin(S.angle);
    for (const p of players) {
      if (S.hitT[p.id] > 0) { S.hitT[p.id] -= h; continue; }
      if (p.pos.y > SW.y + 0.85 || p.pos.y < SW.y - 1) continue;
      const rx = p.pos.x - cx, rz = p.pos.z - cz;
      const along = rx * dx + rz * dz;
      if (Math.abs(along) > SW.len + 0.3) continue;
      const perp = rx * -dz + rz * dx;
      if (Math.abs(perp) > 0.3 + p.radius) continue;
      // direction de balayage au point de contact
      const sgn = Math.sign(along) || 1;
      const tx = dz * sgn, tz = -dx * sgn;
      p.vel.set(tx * 9 + (rx / (Math.hypot(rx, rz) || 1)) * 2, 5, tz * 9 + (rz / (Math.hypot(rx, rz) || 1)) * 2);
      p.grounded = false;
      p.groundRef = null;
      p.stun = 0.9;
      S.hitT[p.id] = 1.0;
      g.audio.play('bonk');
      g.audio.play('whoosh');
      g.cam.addShake(0.2);
      g.comic(p.pos, 'VLAN !', '#ff6b78', 1.8);
      g.bark(p, 'sweeperHit', 1, true);
    }
    // entrée dans l'arène
    if (!this.bossStarted && g.missions.phase === 'mountain' && players.some((p) => p.pos.z < this.O.z + ARENA.z + ARENA.r - 2.5 && p.pos.y > ARENA.y - 0.5)) {
      this.startBoss();
    }
    this.fixedBoss(h);
  }

  cooldownBark(p, key) {
    return this.game.cooldown(key + p.id, 3);
  }

  cosmetic() {
    this.aurora.material.uniforms.uTime.value = this.game.time;
  }

  update(dt) {
    const g = this.game;
    this.lever.update(dt);
    this.draw.pivot.rotation.x = this.draw.angle;
    for (const pl of this.planks) {
      if (pl.gone > 0) {
        pl.fall += dt;
        pl.mesh.position.y = pl.home.y - pl.fall * pl.fall * 9;
        pl.mesh.rotation.x += dt * 3;
        if (pl.fall > 2) pl.mesh.visible = false;
      } else {
        pl.mesh.rotation.x = 0;
        pl.mesh.position.y = pl.home.y + (pl.crack > 0.2 ? Math.sin(g.time * 60) * 0.02 * pl.crack : 0);
      }
    }
    if (this.secretFound) {
      const m = this.fakeWall.material;
      m.opacity = Math.max(0.25, m.opacity - dt * 0.8);
      m.depthWrite = m.opacity > 0.9;
      this.caveLight.intensity = Math.min(14, this.caveLight.intensity + dt * 10);
    }
    this.sweep.arm.rotation.y = this.sweep.angle;
    this.cpMeshes.forEach((m, i) => {
      const f = m.userData.flag;
      f.material.color.setHex(i <= this.cp ? 0x43a047 : 0x9e9e9e);
      f.rotation.y = Math.sin(g.time * 3 + i) * 0.25;
    });
    for (const p of this.pumps) {
      if (p.activeT > 0) p.activeT -= dt;
      p.anim = Math.max(0, p.anim - dt * 2);
      p.handle.rotation.z = (p.pos.x < this.O.x ? -1 : 1) * Math.sin(p.anim * Math.PI) * 0.6;
      const ready = this.yeti.state === 'drinkWait';
      p.lamp.material.emissive.setHex(p.activeT > 0 ? 0x00e676 : ready ? (Math.sin(g.time * 10) > 0 ? 0xffc400 : 0x331100) : 0xff1744);
    }
    this.chocoSurf.position.y = this.O.y + ARENA.y + 2.5 + Math.sin(g.time * 2) * 0.04;
    this.aurora.material.uniforms.uTime.value = g.time;
    // vapeur du chaudron de chocolat
    this.steamT = (this.steamT || 0) - dt;
    if (this.steamT <= 0) {
      this.steamT = 0.15;
      const c = this.cauldron;
      g.effects.norm.spawn({
        x: c.x + (Math.random() - 0.5) * 2, y: c.y + 2.6, z: c.z + (Math.random() - 0.5) * 2,
        vx: (Math.random() - 0.5) * 0.3, vy: 1.2 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.3,
        life: 2.4, size: 0.8, size1: 2.6, r: 0.95, g: 0.9, b: 0.85, a: 0.3, drag: 0.4,
      });
    }
    this.fireLight.intensity = 16 + Math.sin(g.time * 13) * 3;
    this.updateYetiVisual(dt);
    this.npcs.jeanclaude.rig.update(dt, { grounded: true, speed: 0, pose: 'speech' });
    g.zones.turnNpcs({ jeanclaude: this.npcs.jeanclaude }, dt);
  }

  rules() {
    const g = this.game;
    const jc = this.npcs.jeanclaude;
    if (!this.greeted && g.players.some((p) => hdist(p, jc.pos) < 5)) {
      this.greeted = true;
      g.interactions.talk(g.players[1], jc, true);
    }
    for (const p of g.players) {
      if (p.grounded && p.surface === 'ice' && p.pos.z < this.O.z + 33 && Math.hypot(p.vel.x, p.vel.z) < 1 && p.moveDir.lengthSq() > 0.3 && g.cooldown('rampWalk' + p.id, 14)) g.bark(p, 'rampWalk', 1, true);
    }
  }

  respawnPoint(p) {
    const [x, y, z] = CHECKPOINTS[this.cp];
    const v = this.kit.V(x + (p && p.id === 2 ? 1.2 : -1.2), y + 0.5, z);
    return v;
  }

  resumePoint() {
    const [x, y, z] = CHECKPOINTS[this.cp];
    return this.kit.V(x, y, z);
  }

  // ================================================================ boss
  async startBoss() {
    const g = this.game;
    this.bossStarted = true;
    this.cp = 5;
    g.missions.phase = 'boss';
    g.missions.save();
    const run = g.runId;
    await g.playScript('yetiIntro');
    if (run !== g.runId) return;
    this.yeti.state = 'fight';
    this.yeti.attackT = 1.5;
    g.audio.playMusic('boss');
    g.audio.play('roar');
    g.cam.addShake(0.4);
    g.ui.zoneCard('BOSS FINAL', 'Le Yéti', 'Il ne boit que du chocolat chaud. Beaucoup trop.');
    g.audio.play('objective');
  }

  params() {
    const r = this.yeti.round;
    return { turn: 1.35 + 0.35 * r, every: 2.7 - 0.4 * r, flight: 1.2 - 0.1 * r, walk: 2.0 + 0.5 * r };
  }

  pickTarget() {
    const y = this.yeti;
    const g = this.game;
    const ps = g.players.filter((p) => !(p.stun > 0.3));
    const list = ps.length ? ps : g.players;
    let best = list[0], bd = Infinity;
    for (const p of list) {
      let d = hdist(p, y.pos);
      if (p === y.target) d -= 2.5; // un peu de constance
      if (d < bd) { bd = d; best = p; }
    }
    y.target = best;
  }

  fixedBoss(h) {
    const g = this.game;
    const y = this.yeti;
    const A = ARENA;
    const center = this.kit.V(A.x, A.y, A.z);
    y.t += h;
    // projectiles en vol
    for (const s of this.shots) {
      if (!s.active) continue;
      s.t += h;
      const u = Math.min(1, s.t / s.dur);
      s.mesh.position.lerpVectors(s.from, s.to, u);
      s.mesh.position.y += Math.sin(u * Math.PI) * s.arc;
      s.mesh.rotation.x += h * 8;
      if (u >= 1) {
        s.active = false;
        s.mesh.position.y = -50;
        g.effects.snowPuff(s.to, 20, 1.4);
        g.audio.play('land', { vol: 0.8 });
        for (const p of g.players) {
          if (hdist(p, s.to) < 1.8 && Math.abs(p.pos.y - s.to.y) < 2) {
            const dx = p.pos.x - s.to.x, dz = p.pos.z - s.to.z, l = Math.hypot(dx, dz) || 1;
            p.vel.set((dx / l) * 6, 4.5, (dz / l) * 6);
            p.grounded = false;
            p.groundRef = null;
            p.stun = 1.0;
            g.bark(p, 'yetiHit', 1, true);
            g.stats.yetiHits = (g.stats.yetiHits || 0) + 1;
          }
        }
        // la boule reste au sol : munition pour les lutins
        if (this.snowballs.filter((o) => o.state === 'free').length < 5 && Math.hypot(s.to.x - center.x, s.to.z - center.z) < A.r - 1) {
          const o = this.snowballs.find((q) => q.state === 'gone');
          if (o) {
            o.spawn(new THREE.Vector3(s.to.x, A.y + 0.35, s.to.z));
            o.spawnT = g.time;
          }
        }
      }
    }
    // onde de choc
    if (this.shock) {
      const sh = this.shock;
      sh.t += h;
      sh.r = 0.5 + sh.t * 13;
      for (const p of g.players) {
        if (sh.hit.has(p) || !p.grounded) continue;
        const d = hdist(p, sh.c);
        if (Math.abs(d - sh.r) < 0.9 && Math.abs(p.pos.y - A.y) < 0.6) {
          sh.hit.add(p);
          const dx = p.pos.x - sh.c.x, dz = p.pos.z - sh.c.z, l = Math.hypot(dx, dz) || 1;
          p.vel.set((dx / l) * 7, 7, (dz / l) * 7);
          p.grounded = false;
          p.groundRef = null;
          p.stun = 0.9;
          g.bark(p, 'shockwave', 1, true);
        }
      }
      if (sh.r > 11) {
        this.shock = null;
        this.shockRing.position.y = -50;
      }
    }
    if (!this.bossStarted || y.state === 'sleep') return;
    // touches : boules lancées sur le Yéti
    if (y.state === 'fight') {
      for (const o of g.ornaments) {
        if (o.state !== 'free' || !o.thrownBy) continue;
        const dx = o.pos.x - y.pos.x, dz = o.pos.z - y.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.9 || o.pos.y < A.y + 0.8 || o.pos.y > A.y + 4.8) continue;
        const fx = Math.sin(y.facing), fz = Math.cos(y.facing);
        const dot = (dx * fx + dz * fz) / (d || 1);
        const thrower = o.thrownBy;
        o.thrownBy = null;
        o.vel.set((dx / (d || 1)) * 4, 3, (dz / (d || 1)) * 4);
        if (dot > -0.2) {
          // parée avec la tasse
          g.audio.play('clack');
          g.comic(o.pos, 'TINC !', '#ffffff', 0.4);
          g.effects.sparkleBurst(o.pos.clone(), 0xffffff, 10, 2);
          y.blockT = 0.5;
          if (g.cooldown('yetiBlock', 4)) g.npcSay(this.npcs.yeti, g.picker.pick('yetiBlock', YETI_BLOCK), thrower, 2.5);
          if (thrower && g.cooldown('frontHint', 18)) g.bark(thrower, 'yetiFront', 1, true);
        } else {
          y.hits += o.type === 'explosive' ? 2 : 1;
          y.flinchT = 0.5;
          g.audio.play('bonk');
          g.audio.play('splat');
          g.comic(o.pos, 'POC !', '#9fe0ff', 0.6);
          g.effects.snowPuff(o.pos.clone(), 18, 1.3);
          g.cam.addShake(0.2);
          if (thrower) {
            g.missions.score[thrower.id] += 20;
            g.ui.floatText(o.pos.clone().add(new THREE.Vector3(0, 1, 0)), '+20 · dans le dos !', '#9fe0ff');
            g.bark(thrower, 'yetiBack', 0.8);
          }
          if (o.type === 'snowball') o.despawn();
          g.npcSay(this.npcs.yeti, g.picker.pick('yetiOuch', YETI_OUCH), null, 2);
          if (y.hits >= 3) this.dizzy();
        }
      }
    }
    const P = this.params();
    switch (y.state) {
      case 'fight': {
        if (y.retargetT === undefined || (y.retargetT -= h) <= 0) {
          y.retargetT = 1.2;
          this.pickTarget();
        }
        const tg = y.target || g.players[0];
        const tx = tg.pos.x - y.pos.x, tz = tg.pos.z - y.pos.z;
        const td = Math.hypot(tx, tz);
        const want = Math.atan2(tx, tz);
        if (!y.action) {
          // il se tourne (lentement) vers sa cible : de quoi le contourner
          const diff = wrapAngle(want - y.facing);
          y.facing += clamp(diff, -P.turn * h, P.turn * h);
          let mv = 0;
          if (td > 8) mv = 1;
          else if (td < 4.5) mv = -0.6;
          y.vel.x = damp(y.vel.x, Math.sin(y.facing) * P.walk * mv, 4, h);
          y.vel.z = damp(y.vel.z, Math.cos(y.facing) * P.walk * mv, 4, h);
          y.attackT -= h;
          if (y.attackT <= 0) {
            y.attackT = P.every;
            y.attacks = (y.attacks || 0) + 1;
            if (td < 5.5) y.action = { type: 'stomp', t: 0 };
            else if (y.round >= 2 && rnd() < 0.3) y.action = { type: 'charge', t: 0, dir: want };
            else y.action = { type: 'throw', t: 0 };
          }
        } else {
          const a = y.action;
          a.t += h;
          y.vel.x = damp(y.vel.x, 0, 8, h);
          y.vel.z = damp(y.vel.z, 0, 8, h);
          if (a.type === 'throw') {
            y.facing += clamp(wrapAngle(want - y.facing), -P.turn * 1.5 * h, P.turn * 1.5 * h);
            if (a.t > 0.65 && !a.done) {
              a.done = true;
              this.throwAt(tg, P.flight);
            }
            if (a.t > 1.0) y.action = null;
          } else if (a.type === 'stomp') {
            y.lift = a.t < 0.55 ? Math.sin((a.t / 0.55) * Math.PI) * 1.6 : 0;
            if (a.t > 0.55 && !a.done) {
              a.done = true;
              this.shock = { c: y.pos.clone(), t: 0, r: 0.5, hit: new Set() };
              g.audio.play('bigFall');
              g.comic(y.pos, 'POUM !', '#bbdefb', 0.6);
              g.cam.addShake(0.5);
              g.effects.snowPuff(y.pos, 30, 2);
            }
            if (a.t > 1.1) y.action = null;
          } else if (a.type === 'charge') {
            if (a.t < 0.5) {
              y.facing = dampAngle(y.facing, a.dir, 8, h);
            } else if (a.t < 1.7) {
              y.vel.x = Math.sin(a.dir) * 9.5;
              y.vel.z = Math.cos(a.dir) * 9.5;
              for (const p of g.players) {
                if (p.chargeHitT > 0) continue;
                if (hdist(p, y.pos) < 2.0 && Math.abs(p.pos.y - A.y) < 2) {
                  p.vel.set(Math.sin(a.dir) * 10, 6, Math.cos(a.dir) * 10);
                  p.grounded = false;
                  p.groundRef = null;
                  p.stun = 1.2;
                  p.chargeHitT = 1;
                  g.audio.play('bump');
                  g.bark(p, 'yetiHit', 1, true);
                }
              }
            } else y.action = null;
          }
        }
        break;
      }
      case 'dizzy': {
        // il titube jusqu'à son chaudron
        const tx = this.cauldron.x - y.pos.x, tz = this.cauldron.z + 3 - y.pos.z;
        const d = Math.hypot(tx, tz);
        y.facing = dampAngle(y.facing, Math.atan2(tx, tz) + Math.sin(y.t * 3) * 0.5, 3, h);
        y.vel.x = damp(y.vel.x, d > 0.5 ? (tx / d) * 2.2 : 0, 3, h);
        y.vel.z = damp(y.vel.z, d > 0.5 ? (tz / d) * 2.2 : 0, 3, h);
        if (d < 0.7 || y.t > 5) {
          y.state = 'drinkWait';
          y.t = 0;
          y.facing = Math.PI;
          g.audio.play('objective');
          g.ui.banner('IL EST SONNÉ !', 'Les deux pompes à chocolat, EN MÊME TEMPS !');
        }
        break;
      }
      case 'drinkWait':
        y.vel.set(0, 0, 0);
        if (y.t > 14) {
          y.state = 'roar';
          y.t = 0;
          y.hits = 0;
          g.npcSay(this.npcs.yeti, 'GRRRAAAH ! Même pas mal ! Bon, un peu.', null, 3);
          g.audio.play('roar');
        }
        break;
      case 'drink':
        y.vel.set(0, 0, 0);
        if (y.t > 3.6) {
          this.jet.visible = false;
          y.drinks++;
          y.hits = 0;
          g.missions.save();
          if (y.drinks >= 3) {
            this.knockout();
          } else {
            y.round++;
            y.state = 'roar';
            y.t = 0;
            g.npcSay(this.npcs.yeti, g.picker.pick('yetiDrunk', YETI_DRUNK), null, 3.5);
            g.audio.play('roar');
            g.ui.banner(`CHOCOLÉMIE ${y.drinks} / 3`, y.drinks === 1 ? 'Il tangue… Encore deux tournées !' : 'Il voit des rennes roses. Une dernière !');
          }
        }
        break;
      case 'roar':
        y.vel.set(0, 0, 0);
        if (y.t > 1.6) {
          y.state = 'fight';
          y.t = 0;
          y.attackT = 1.4;
        }
        break;
      case 'ko':
        y.vel.set(0, 0, 0);
        y.ko = Math.min(1, y.ko + h * 1.2);
        y.snoreT = (y.snoreT ?? 2) - h;
        if (y.snoreT <= 0) {
          y.snoreT = 2.6;
          g.audio.play('snore');
          g.comic(y.pos, 'Zzz…', '#bbdefb', 2.4);
        }
        break;
      default:
        break;
    }
    // déplacement dans l'arène
    y.pos.x += y.vel.x * h;
    y.pos.z += y.vel.z * h;
    const dx = y.pos.x - center.x, dz = y.pos.z - center.z;
    const dc = Math.hypot(dx, dz);
    const lim = A.r - 2.6;
    if (dc > lim) {
      y.pos.x = center.x + (dx / dc) * lim;
      y.pos.z = center.z + (dz / dc) * lim;
    }
    y.col.x = y.pos.x;
    y.col.z = y.pos.z;
  }

  throwAt(p, flight) {
    const g = this.game;
    const y = this.yeti;
    const s = this.shots.find((q) => !q.active);
    if (!s) return;
    const lead = flight * 0.55;
    const A = ARENA;
    const to = new THREE.Vector3(p.pos.x + p.vel.x * lead, A.y, p.pos.z + p.vel.z * lead);
    const c = this.kit.V(A.x, A.y, A.z);
    const d = Math.hypot(to.x - c.x, to.z - c.z);
    if (d > A.r - 0.5) to.set(c.x + ((to.x - c.x) / d) * (A.r - 0.5), A.y, c.z + ((to.z - c.z) / d) * (A.r - 0.5));
    s.active = true;
    s.t = 0;
    s.dur = flight;
    s.from = new THREE.Vector3(y.pos.x + Math.sin(y.facing) * 1.2, y.pos.y + 4.4, y.pos.z + Math.cos(y.facing) * 1.2);
    s.to = to;
    s.arc = 2.5 + d * 0.05;
    g.audio.play('throw');
  }

  dizzy() {
    const g = this.game;
    const y = this.yeti;
    y.state = 'dizzy';
    y.t = 0;
    y.action = null;
    y.lift = 0;
    g.audio.play('fanfare');
    g.npcSay(this.npcs.yeti, g.picker.pick('yetiDizzy', YETI_DIZZY), null, 3);
  }

  checkPumps(p) {
    const g = this.game;
    const y = this.yeti;
    if (y.state !== 'drinkWait') return;
    if (this.pumps.every((q) => q.activeT > 0)) {
      y.state = 'drink';
      y.t = 0;
      this.jet.visible = true;
      g.audio.play('splat');
      g.audio.play('gulp');
      g.audio.play('cheer');
      g.comic(this.yeti.pos, 'GLOU GLOU !', '#d7a26c', 4.8);
      g.effects.jamSplash(this.cauldron.clone().add(new THREE.Vector3(0, 3, 0)));
      for (const q of g.players) g.missions.score[q.id] += 50;
      g.npcSay(this.npcs.yeti, g.picker.pick('yetiGulp', YETI_GULP), null, 3);
      g.stats.pumps = (g.stats.pumps || 0) + 1;
    } else if (g.cooldown('pumpAlone', 3)) {
      g.bark(p, 'pumpAlone', 1, true);
    }
  }

  async knockout() {
    const g = this.game;
    const y = this.yeti;
    y.state = 'ko';
    y.t = 0;
    this.bossDone = true;
    g.audio.play('bigFall');
    g.cam.addShake(0.8);
    g.effects.snowPuff(y.pos, 40, 2.5);
    g.stats.bossTime = g.missions.time;
    g.ui.setBoss(null);
    const run = g.runId;
    await g.wait(1.8);
    if (run !== g.runId) return;
    await g.playScript('yetiKO');
    if (run !== g.runId) return;
    // il rend les boules volées
    const z = g.zones;
    z.hotte.red += 6;
    z.hotte.gold += 2;
    g.ui.banner('BUTIN DU YÉTI', '+8 boules dans la hotte (et une guirlande qui sent le chocolat)');
    g.audio.play('gold');
    await g.wait(2.2);
    if (run !== g.runId) return;
    g.startFinal();
  }

  syncYeti() {
    const y = this.yeti;
    y.root.position.set(y.pos.x, y.pos.y + (y.lift || 0), y.pos.z);
    y.root.rotation.y = y.facing;
  }

  updateYetiVisual(dt) {
    const y = this.yeti;
    this.syncYeti();
    const sp = Math.hypot(y.vel.x, y.vel.z);
    const st = { grounded: (y.lift || 0) < 0.05, speed: sp, vy: 0 };
    if (y.state === 'sleep' || y.state === 'drink') st.pose = 'drink';
    if (y.action && y.action.type === 'throw') {
      st.action = 'throw';
      st.actionT = y.action.t;
      st.actionDur = 1.0;
    }
    if (y.state === 'dizzy' || y.state === 'drinkWait') st.stun = 1;
    if (y.state === 'roar') st.victory = true;
    if (y.flinchT > 0) {
      y.flinchT -= dt;
      st.expression = 'panic';
    } else if (y.state === 'fight') st.expression = 'angry';
    if (y.blockT > 0) {
      y.blockT -= dt;
      st.wave = true;
    }
    if (y.state === 'ko') {
      st.expression = 'dizzy';
      y.root.rotation.x = -y.ko * 1.45;
      y.root.position.y = y.pos.y + y.ko * 0.4;
    }
    y.rig.update(dt, st);
    // onde de choc
    if (this.shock) {
      this.shockRing.position.set(this.shock.c.x, ARENA.y + 0.15, this.shock.c.z);
      this.shockRing.scale.setScalar(this.shock.r);
      this.shockRing.material.opacity = Math.max(0, 0.9 - this.shock.r / 12);
    }
    if (this.jet.visible) {
      this.jet.scale.y = 0.8 + Math.sin(this.game.time * 20) * 0.1;
      if (Math.random() < dt * 30) this.game.effects.jamSplash(this.cauldron.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 3 + Math.random() * 3, 3)));
    }
    // HUD du boss
    const g = this.game;
    if (this.bossActive && g.missions.phase === 'boss' && y.state !== 'sleep') {
      const status = { fight: 'en rogne', dizzy: 'a le tournis', drinkWait: 'SONNÉ : POMPEZ !', drink: 'glou glou glou', roar: 'GRAOU', ko: 'K.O.' }[y.state] || '';
      g.ui.setBoss({ name: 'LE YÉTI', drinks: y.drinks, hits: y.hits, status });
    }
  }

  // ================================================================ sauvegarde
  serialize() {
    return { cp: this.cp, draw: this.draw.open, secret: this.secretFound, taken: this.balls.filter((o) => o.state === 'gone').map((o) => o.saveId) };
  }

  load(d) {
    this.cp = d.cp || 0;
    if (d.draw) {
      this.draw.open = true;
      this.draw.angle = 0;
      this.lever.pulled = true;
    }
    if (d.secret) this.secretFound = true;
    for (const id of d.taken || []) {
      const o = this.balls.find((q) => q.saveId === id);
      if (o) o.despawn();
    }
  }
}

const JC_LINES = [
  'Salut les jeunes ! Jean-Claude, moniteur depuis 1974. Le Yéti ? Il est monté par là, il sentait le cacao.',
  'Le couloir du verglas, faut le monter en courant. Ou en hurlant. Les deux marchent.',
  'Le pont de la belle-mère supporte 50 kilos. Comme ma belle-mère, d\'ailleurs. Enfin, elle supporte pas grand-chose.',
  'Un vrai montagnard connaît les passages secrets. Cherchez la paroi fissurée après les ponts.',
  'Le Yéti, il voit rien derrière lui. Comme Gégé en créneau.',
  'Moi, au chocolat chaud, je préfère le vin chaud. Mais je ne juge pas. Si, un peu.',
];
const YETI_BLOCK = [
  'HA ! Parée avec la tasse !',
  'On ne lance pas sur un Yéti de face, c\'est malpoli.',
  'Ma tasse a vu pire. Mon foie aussi.',
  'Trop facile. Visez mieux, les petits verts.',
];
const YETI_OUCH = ['AÏE ! Dans le dos, c\'est déloyal !', 'Qui a fait ça ?!', 'Ouille, mon lumbago !', 'Ça fait froid dans le dos, ça.'];
const YETI_DIZZY = ['Ouh là… ça tourne… il me faut mon chocolat…', 'Je vois trois lutins… et six boules…', 'Chocolat… vite… mon chaudron…'];
const YETI_GULP = ['GLOU GLOU GLOU… ah, c\'est du 70 % !', 'Encore une petite tasse et j\'arrête.', 'C\'est pas moi qui ai bu, c\'est la pompe !'];
const YETI_DRUNK = ['*hic* Je vous préviens, je suis encore très… très… comment on dit déjà ?', 'Vous êtes… mes meilleurs amis… mais je vais vous écraser.', 'Le sol bouge. C\'est vous qui bougez le sol ?'];

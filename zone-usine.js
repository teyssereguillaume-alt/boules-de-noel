// ZONE 2 : L'USINE DU PÈRE NOËL.
// Trois salles en enfilade (sud → nord) :
//  1. L'atelier d'emballage : tapis roulant, presses à éviter, boules à récupérer sur le tapis,
//     puis la porte de sécurité à deux boutons (dont un perché, que seul Dédé atteint).
//  2. Le stock : grosse caisse à pousser (Gégé) sur le contrepoids du monte-charge, mezzanine,
//     pétards de l'usine, mur de cartons à faire sauter.
//  3. La salle des machines : tapis roulant à contre-sens sous les presses, puis la salle des
//     coffres plongée dans le noir (boule lumineuse) : Grand Fusible et lettre du voleur.
import * as THREE from 'three';
import { Ornament, Crate, PressurePlate } from './props.js';
import { ZoneKit, MushroomButton, concreteTex, brickTex, hazardTex, beltTex, cartonTex, hdist, keepAll } from './zone-kit.js';
import { mergeStatic } from './world.js';
import { buildBernard } from './characters3.js';
import { damp, clamp } from './utils.js';

const BELT_A = { x0: -17, x1: 17, z: 16, w: 2.4, top: 0.9, speed: 2.2 };
const BELT_B = { x: 0, w: 5, z0: -15, z1: -27.5, top: 0.25, speed: 3.0 };
const LIFT = { x: 12, z: -8, size: 3, low: 0.2, high: 4.2 };
const MEZZ = { x0: 4, x1: 18, z0: -14, z1: -9.5, top: 4.2 };
const BELT_BALLS = 4;

/** Presse à emballer : descend brutalement sur le tapis, à intervalles réguliers. */
class Press {
  constructor(zone, x, z, w, d, floorY, phase, period = 2.8) {
    this.zone = zone;
    this.x = x;
    this.z = z;
    this.w = w;
    this.d = d;
    this.floorY = floorY;
    this.phase = phase;
    this.period = period;
    this.t = phase * period;
    this.bottom = floorY + 2.6;
    const k = zone.kit;
    const g = new THREE.Group();
    g.position.copy(k.V(x, 0, z));
    zone.group.add(g);
    const steel = zone.mats.steel;
    // portique
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5.2, 0.35), steel);
      post.position.set((sx * (w / 2 + 0.4)), 2.6, 0);
      post.castShadow = true;
      g.add(post);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.6, d * 0.7), steel);
    top.position.y = 5.3;
    g.add(top);
    this.rod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1, 10), zone.mats.chrome);
    g.add(this.rod);
    this.head = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, d), zone.mats.hazard);
    this.head.castShadow = true;
    g.add(this.head);
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff3d00, emissive: 0xff3d00, emissiveIntensity: 0 }));
    this.lamp.position.set(0, 5.75, 0);
    g.add(this.lamp);
    const O = zone.O;
    this.collider = zone.kit.physics.addBox(O.x + x - w / 2, floorY + 2.6, O.z + z - d / 2, O.x + x + w / 2, floorY + 3.5, O.z + z + d / 2, { surface: 'metal', name: 'press' });
    this.sync();
  }
  /** Hauteur du bas de la presse en fonction du temps. */
  bottomAt(t) {
    const u = (((t % this.period) + this.period) % this.period) / this.period;
    const up = this.floorY + 3.0, down = this.floorY + 0.05;
    if (u < 0.55) return up;
    if (u < 0.62) return up + (down - up) * ((u - 0.55) / 0.07);
    if (u < 0.78) return down;
    return down + (up - down) * ((u - 0.78) / 0.22);
  }
  warning() {
    const u = (((this.t % this.period) + this.period) % this.period) / this.period;
    return u > 0.38 && u < 0.62;
  }
  fixed(h, players, game) {
    const prev = this.bottom;
    this.t += h;
    this.bottom = this.bottomAt(this.t);
    const O = this.zone.O;
    const c = this.collider;
    c.minY = this.bottom;
    c.maxY = this.bottom + 0.9;
    // écrasement
    if (this.bottom < prev - 0.01) {
      for (const p of players) {
        if (Math.abs(p.pos.x - (O.x + this.x)) > this.w / 2 + p.radius * 0.5 || Math.abs(p.pos.z - (O.z + this.z)) > this.d / 2 + p.radius * 0.5) continue;
        if (p.pos.y + p.height > this.bottom && p.pos.y < this.bottom + 0.5 && !(p.squashT > 0)) {
          const away = p.pos.z > O.z + this.z ? 1 : -1;
          p.vel.set(0, 5, away * 7);
          p.grounded = false;
          p.groundRef = null;
          p.stun = 1.1;
          p.squashT = 1.0;
          p.blasted = 1;
          game.audio.play('squash');
          game.audio.play('bonk');
          game.comic(p.pos, 'PAF !', '#ffd34d', 1.6);
          game.cam.addShake(0.25);
          game.effects.dust(p.pos, 12);
          game.bark(p, 'pressed', 1, true);
          game.stats.pressed = (game.stats.pressed || 0) + 1;
        }
      }
      if (this.bottom <= this.floorY + 0.06 && prev > this.floorY + 0.06) {
        game.audio.play('clack');
        if (Math.random() < 0.5) game.audio.play('hiss');
        game.effects.dust(new THREE.Vector3(O.x + this.x, this.floorY + 0.1, O.z + this.z), 6);
      }
    }
  }
  sync() {
    this.head.position.y = this.bottom + 0.45;
    const top = 5.0;
    const len = Math.max(0.1, top - (this.bottom + 0.9));
    this.rod.scale.y = len;
    this.rod.position.y = this.bottom + 0.9 + len / 2;
    this.lamp.material.emissiveIntensity = this.warning() && Math.sin(this.t * 25) > 0 ? 3 : 0.2;
  }
  reset() {
    this.t = this.phase * this.period;
  }
}

/** Mur de cartons : s'effondre sous l'effet d'un pétard. */
class CartonWall {
  constructor(zone, x0, x1, z, height) {
    this.zone = zone;
    this.broken = false;
    this.center = zone.kit.V((x0 + x1) / 2, height / 2, z);
    this.boxes = [];
    const tex = cartonTex();
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
    const bw = 1.25, bh = 1.15;
    const cols = Math.round((x1 - x0) / bw), rows = Math.round(height / bh);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const off = (r % 2) * 0.3;
        const m = zone.kit.box(bw * 0.97, bh * 0.97, 1.1, mat, x0 + bw / 2 + c * bw + off - 0.15, r * bh, z + (Math.random() - 0.5) * 0.15);
        m.rotation.y = (Math.random() - 0.5) * 0.12;
        this.boxes.push({ m, home: m.position.clone(), rot: m.rotation.y, v: new THREE.Vector3(), w: new THREE.Vector3() });
      }
    }
    this.collider = zone.kit.solid(x0, 0, z - 0.6, x1, height, z + 0.6, { surface: 'wood', name: 'cartons' });
  }
  distanceTo(p) {
    return Math.hypot(p.x - this.center.x, (p.y - this.center.y) * 0.6, p.z - this.center.z);
  }
  collapse(from) {
    if (this.broken) return;
    this.broken = true;
    this.collider.enabled = false;
    for (const b of this.boxes) {
      const dx = b.m.position.x - from.x, dz = b.m.position.z - from.z;
      const l = Math.hypot(dx, dz) || 1;
      b.v.set((dx / l) * (3 + Math.random() * 4), 3 + Math.random() * 5, (dz / l) * (3 + Math.random() * 4) - 2);
      b.w.set(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3);
      b.t = 0;
    }
  }
  update(dt) {
    if (!this.broken) return;
    for (const b of this.boxes) {
      if (b.rest) continue;
      b.t += dt;
      b.v.y -= 22 * dt;
      b.m.position.addScaledVector(b.v, dt);
      b.m.rotation.x += b.w.x * dt;
      b.m.rotation.z += b.w.z * dt;
      if (b.m.position.y < 0.5) {
        b.m.position.y = 0.5;
        b.v.multiplyScalar(0.4);
        b.v.y = Math.abs(b.v.y) * 0.3;
        if (b.t > 1.2) b.rest = true;
      }
    }
  }
  reset() {
    this.broken = false;
    this.collider.enabled = true;
    for (const b of this.boxes) {
      b.m.position.copy(b.home);
      b.m.rotation.set(0, b.rot, 0);
      b.rest = false;
    }
  }
}

export class FactoryZone {
  constructor(game, O) {
    this.game = game;
    this.O = O;
    this.name = 'usine';
    this.group = new THREE.Group();
    this.group.name = 'zone-usine';
    game.scene.add(this.group);
    this.kit = new ZoneKit(game, O, this.group);
    this.bounds = { x0: O.x - 19, x1: O.x + 19, z0: O.z - 36, z1: O.z + 36 };
    this.killY = -8;
    this.spawn = this.kit.V(0, 0, 23);
    this.npcs = {};
    this.balls = [];
    this.presses = [];
  }

  // ================================================================ construction
  build() {
    const k = this.kit;
    const env = this.game.envMap;
    this.mats = {
      concrete: new THREE.MeshStandardMaterial({ map: concreteTex([12, 22]), roughness: 0.95 }),
      brick: new THREE.MeshStandardMaterial({ map: brickTex([6, 2]), roughness: 0.95 }),
      brickS: new THREE.MeshStandardMaterial({ map: brickTex([2, 2]), roughness: 0.95 }),
      steel: new THREE.MeshStandardMaterial({ color: 0x46505c, metalness: 0.7, roughness: 0.45, envMap: env }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xc9d1d9, metalness: 1, roughness: 0.2, envMap: env }),
      red: new THREE.MeshStandardMaterial({ color: 0xb71c1c, metalness: 0.3, roughness: 0.5 }),
      green: new THREE.MeshStandardMaterial({ color: 0x2e7d32, metalness: 0.3, roughness: 0.5 }),
      hazard: new THREE.MeshStandardMaterial({ map: hazardTex([2, 1]), roughness: 0.5, metalness: 0.2 }),
      hazardFloor: new THREE.MeshStandardMaterial({ map: hazardTex([10, 0.5]), roughness: 0.7 }),
      belt: new THREE.MeshStandardMaterial({ map: beltTex([10, 1]), roughness: 0.8 }),
      beltB: new THREE.MeshStandardMaterial({ map: beltTex([4, 1]), roughness: 0.8 }),
      lampOn: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffe0a0, emissiveIntensity: 2.6 }),
      window: new THREE.MeshStandardMaterial({ color: 0x0d1a3a, emissive: 0x2a4c9a, emissiveIntensity: 0.9, roughness: 0.2 }),
      wood: this.game.world.M.woodLight,
    };
    this.mats.beltB.map.rotation = Math.PI / 2;
    const M = this.mats;
    // ---- Sol et murs extérieurs
    const floor = k.mesh(new THREE.PlaneGeometry(40, 74), M.concrete, 0, 0, 0, { cast: false });
    floor.rotation.x = -Math.PI / 2;
    k.solid(-20, -2, -37, 20, 0, 37, { surface: 'stone', noCam: true });
    const H = 8.5;
    k.block(-20, 0, 34, 20, H, 35.2, M.brick); // sud
    k.block(-20, 0, -35.2, -2.2, H, -34, M.brick); // nord (deux pans + porte)
    k.block(2.2, 0, -35.2, 20, H, -34, M.brick);
    k.block(-2.2, 3.4, -35.2, 2.2, H, -34, M.brick);
    k.block(-20, 0, -35, -19, H, 35, M.brick); // ouest
    k.block(19, 0, -35, 20, H, 35, M.brick); // est
    this.exitDoor = k.box(4.4, 3.4, 0.25, M.red, 0, 0, -34.4);
    this.exitDoorCol = k.solid(-2.2, 0, -34.6, 2.2, 3.4, -34.2, { surface: 'metal' });
    // fenêtres hautes, poutres, lampes suspendues
    for (let z = -28; z <= 28; z += 8) {
      for (const x of [-19.05, 19.05]) {
        const wdw = k.mesh(new THREE.PlaneGeometry(3.2, 2.2), M.window, x * 0.999, 6.3, z, { cast: false });
        wdw.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      const beam = k.box(38, 0.5, 0.5, M.steel, 0, 9.2, z, { recv: false });
      beam.castShadow = false;
      const lamp = k.mesh(new THREE.CylinderGeometry(0.2, 0.9, 0.5, 14, 1, true), M.steel, 0, 7.2, z + 4, { cast: false });
      lamp.material.side = THREE.DoubleSide;
      k.mesh(new THREE.SphereGeometry(0.28, 10, 8), M.lampOn, 0, 7.0, z + 4, { cast: false });
      k.box(0.05, 2.2, 0.05, M.steel, 0, 7.3, z + 4, { cast: false });
    }
    // guirlandes de Noël tendues sous les poutres (même à l'usine, on a l'esprit de fête)
    {
      const pts = [];
      for (const z of [-28, -20, -12, -4, 4, 12, 20, 28]) {
        for (let i = 0; i <= 36; i++) {
          const x = -18 + i;
          pts.push([x, 8.4 - Math.sin((i / 36) * Math.PI) * 1.4, z]);
        }
      }
      const bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), pts.length);
      const cols = [0xff4d5e, 0xffd34d, 0x6be37e, 0x5fb3ff, 0xff7be5];
      const m4 = new THREE.Matrix4();
      const c = new THREE.Color();
      pts.forEach(([x, y, z], i) => {
        m4.makeTranslation(this.O.x + x, y, this.O.z + z);
        bulb.setMatrixAt(i, m4);
        bulb.setColorAt(i, c.setHex(cols[i % cols.length]).multiplyScalar(2.2));
      });
      bulb.castShadow = false;
      this.group.add(bulb);
      this.bulbs = bulb;
    }
    k.light(0xffd8a0, 26, 30, 0, 6.5, 22);
    k.light(0xffd8a0, 22, 26, 0, 6.5, -2);
    k.light(0xffb070, 18, 24, 0, 6.5, -21);
    // ---- Murs intérieurs
    k.block(-19, 0, 7.4, -2.2, H, 8.6, M.brickS);
    k.block(2.2, 0, 7.4, 19, H, 8.6, M.brickS);
    k.block(-2.2, 4, 7.4, 2.2, H, 8.6, M.brickS);
    k.block(-19, 0, -14.6, -2.5, H, -13.4, M.brickS);
    k.block(2.5, 0, -14.6, 19, H, -13.4, M.brickS);
    k.block(-2.5, 3.6, -14.6, 2.5, H, -13.4, M.brickS);
    // rideau métallique (porte 1 → 2)
    this.shutter = k.box(4.4, 4, 0.2, M.steel, 0, 0, 8);
    this.shutter.userData.home = this.shutter.position.y;
    for (let i = 0; i < 9; i++) {
      const rib = k.box(4.4, 0.06, 0.06, M.chrome, 0, 0.3 + i * 0.42, 8.13, { cast: false });
      this.shutter.attach(rib);
    }
    this.shutterCol = k.solid(-2.2, 0, 7.6, 2.2, 4, 8.4, { surface: 'metal', name: 'shutter' });
    this.shutterOpen = 0;
    // ---- Panneaux humoristiques
    k.sign(['USINE DU PÈRE NOËL', 'Fabrique de boules depuis 1952'], 9, 2.2, 0, 6.2, 33.35, Math.PI, { bg: '#7f0000', fg: '#ffffff', accent: '#ffd54f', glow: 0.5 });
    k.sign(['0 ACCIDENT', 'depuis 2 jours'], 4, 2, -12, 3.2, 33.35, Math.PI, { bg: '#1b5e20', fg: '#ffffff', accent: '#ffeb3b' });
    k.sign(['ATELIER D\'EMBALLAGE', 'Les doigts ne sont pas des boules'], 6, 1.6, -10.5, 5.6, 8.65, 0, { bg: '#263238', fg: '#ffca28', accent: '#ffffff' });
    k.sign(['LE STOCK', 'Contrepoids du monte-charge : 150 kg minimum'], 6.5, 1.6, 10.5, 5.6, -13.35, 0, { bg: '#263238', fg: '#ffca28', accent: '#ffffff' });
    k.sign(['SALLE DES COFFRES', 'Pensez à éteindre en sortant'], 6, 1.6, 0, 5.1, -27.4, 0, { bg: '#263238', fg: '#ffca28', accent: '#ffffff' });
    k.sign(['SORTIE', '→ Montagne des cadeaux'], 3.6, 1.2, 0, 4.2, -33.85, 0, { bg: '#1b5e20', fg: '#ffffff', accent: '#ffffff', glow: 0.8 });

    this.buildRoom1();
    this.buildRoom2();
    this.buildRoom3();

    // ---- Bernard
    this.npcs.bernard = k.npc('bernard', buildBernard(), -7, 0, 27, Math.PI / 2, { height: 1.85, lines: BERNARD_LINES });
    // ---- fusion du décor statique (les objets animés sont épargnés)
    for (const pr of this.presses) keepAll(pr.rod, pr.head, pr.lamp);
    keepAll(this.shutter, this.exitDoor, this.liftMesh, this.liftLamp, this.fuseMesh, this.letter, this.plate.group, this.btnLow.group, this.btnHigh.group, this.npcs.bernard.root);
    for (const b of this.cartons.boxes) keepAll(b.m);
    for (const gr of this.gears || []) keepAll(gr);
    this.drawCalls = mergeStatic(this.group, true);
  }

  buildRoom1() {
    const k = this.kit, M = this.mats, B = BELT_A;
    // tapis roulant A (vers l'est)
    k.box(B.x1 - B.x0 + 0.6, B.top - 0.12, B.w + 0.5, M.steel, 0, 0, B.z);
    this.beltTop = k.box(B.x1 - B.x0, 0.12, B.w, M.belt, 0, B.top - 0.12, B.z, { cast: false });
    for (const x of [B.x0, B.x1]) {
      const roll = k.mesh(new THREE.CylinderGeometry(0.45, 0.45, B.w + 0.2, 14), M.chrome, x, B.top - 0.45, B.z);
      roll.rotation.x = Math.PI / 2;
    }
    this.beltA = k.solid(B.x0, 0, B.z - B.w / 2, B.x1, B.top, B.z + B.w / 2, { surface: 'metal', name: 'belt' });
    this.beltA.belt = { x: B.speed, z: 0 };
    // bac au bout du tapis, moteur à l'autre bout
    k.block(17.2, 0, B.z - 1.5, 19, 1.0, B.z + 1.5, M.red);
    k.block(-19, 0, B.z - 1.4, -17.2, 1.7, B.z + 1.4, M.steel);
    // presses au-dessus du tapis
    [-9, 0, 9].forEach((x, i) => this.presses.push(new Press(this, x, B.z, 2.2, B.w + 0.2, B.top, [0.0, 0.33, 0.66][i], 2.9)));
    // boules qui défilent sur le tapis
    for (let i = 0; i < BELT_BALLS; i++) {
      const o = new Ornament(this.game, 'red', k.V(B.x0 + 1 + i * 8.5, B.top + 0.28, B.z), { saveId: 'u-belt' + i });
      o.zone = 'usine';
      o.toHotte = true;
      o.kinematic = true;
      o.reach = 1.7;
      o.beltS = 1 + i * 8.5;
      this.balls.push(o);
      this.game.ornaments.push(o);
      this.game.physics.spheres.push(o);
    }
    // les deux boutons de sécurité
    // (assez loin l'un de l'autre pour qu'un lutin seul ne puisse pas faire les deux à temps)
    this.btnLow = new MushroomButton(this.game, k.V(-8.5, 1.1, 10.4), this.group);
    k.solid(-8.85, 0, 10.05, -8.15, 1.0, 10.75, { surface: 'metal' });
    this.btnHigh = new MushroomButton(this.game, k.V(8.5, 4.2, 7.25), this.group, { wall: true });
    k.sign(['APPUYER', 'ENSEMBLE'], 1.6, 0.9, -8.5, 2.2, 7.35, 0, { bg: '#ffc400', fg: '#1b1b1b', accent: '#1b1b1b' });
    k.sign(['APPUYER', 'ENSEMBLE'], 1.6, 0.9, 8.5, 2.6, 7.35, 0, { bg: '#ffc400', fg: '#1b1b1b', accent: '#1b1b1b' });
    // déco : piles de cartons, chariot
    for (const [x, z] of [[-16, 30], [-15, 31.5], [15.5, 29], [16, 24]]) k.block(x - 0.6, 0, z - 0.6, x + 0.6, 1.2, z + 0.6, new THREE.MeshStandardMaterial({ map: cartonTex(), roughness: 0.9 }));
  }

  buildRoom2() {
    const k = this.kit, M = this.mats, game = this.game;
    // étagères le long des murs
    for (const x of [-17.6, 17.6]) {
      for (const z of [5, 0, -5]) {
        if (x > 0 && z === -5) continue;
        k.block(x - 0.7, 0, z - 2, x + 0.7, 3.2, z + 2, M.steel, { cast: false });
        for (let i = 0; i < 3; i++) k.box(1.2, 0.6, 1.2, new THREE.MeshStandardMaterial({ map: cartonTex(), roughness: 0.9 }), x, 3.2, z - 1.3 + i * 1.3, { cast: false });
      }
    }
    // mezzanine (côté est)
    const Z = MEZZ;
    k.block(Z.x0, Z.top - 0.3, Z.z0, Z.x1, Z.top, Z.z1, M.steel);
    for (const x of [Z.x0 + 0.3, 8.5, 15.5]) k.box(0.3, Z.top - 0.3, 0.3, M.steel, x, 0, Z.z1 - 0.2);
    // garde-corps (avec une ouverture côté monte-charge)
    const rail = (x0, x1) => {
      k.block(x0, Z.top, Z.z1 - 0.1, x1, Z.top + 1.0, Z.z1 + 0.05, M.hazard, { cast: false });
    };
    rail(Z.x0, LIFT.x - 1.6);
    rail(LIFT.x + 1.6, Z.x1);
    k.block(Z.x0 - 0.05, Z.top, Z.z0, Z.x0 + 0.1, Z.top + 1.0, Z.z1, M.hazard, { cast: false });
    // monte-charge
    const L = LIFT, hs = L.size / 2;
    this.liftY = L.low;
    this.liftMesh = k.box(L.size, 0.3, L.size, M.hazard, L.x, 0, L.z);
    this.liftCol = k.solid(L.x - hs, L.low - 0.3, L.z - hs, L.x + hs, L.low, L.z + hs, { surface: 'metal', name: 'lift' });
    for (const [sx, sz] of [[-1, 1], [1, 1]]) k.box(0.2, Z.top + 2.5, 0.2, M.steel, L.x + sx * (hs + 0.15), 0, L.z + sz * (hs + 0.15));
    k.box(L.size + 0.5, 0.3, 0.3, M.steel, L.x, Z.top + 2.5, L.z + hs + 0.15);
    this.liftLamp = k.mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xff1744, emissiveIntensity: 2 }), L.x, Z.top + 2.9, L.z + hs + 0.15);
    // plaque de contrepoids (150 kg)
    this.plate = new PressurePlate(game, k.V(-12, 0, -4), 2.6, 150);
    this.group.attach(this.plate.group);
    k.sign(['CONTREPOIDS', '150 kg mini'], 2.2, 0.9, -12, 2.2, -6.2, Math.PI * 0, { bg: '#ffc400', fg: '#1b1b1b', accent: '#1b1b1b' });
    k.box(0.12, 1.8, 0.12, M.steel, -12, 0, -6.25);
    // grosse caisse à pousser + caisses légères
    this.crates = [
      new Crate(game, { pos: k.V(-3, 1.0, 1.5), size: [2, 2, 2], heavy: true, label: 'BOULES', sub: '200 kg · Gégé seulement', weight: 200 }),
      new Crate(game, { pos: k.V(7.5, 0.5, 4.5), label: 'GUIRLANDES', sub: 'Léger' }),
      new Crate(game, { pos: k.V(9, 0.5, 2), label: 'GUIRLANDES', sub: 'Léger' }),
    ];
    for (const c of this.crates) {
      c.zone = 'usine';
      game.crates.push(c);
    }
    // pétards de l'usine (en haut de la mezzanine)
    this.petardPos = k.V(16.4, Z.top, -12.6);
    k.box(1.5, 0.9, 1.1, M.red, 16.4, Z.top, -12.6);
    k.solid(15.65, Z.top, -13.15, 17.15, Z.top + 0.9, -12.05, { surface: 'wood' });
    k.sign(['PÉTARDS', 'Contrôle qualité : BOUM'], 1.5, 0.6, 16.4, Z.top + 1.25, -12.02, 0, { bg: '#ff6f00', fg: '#ffffff', accent: '#000000' });
    for (let i = 0; i < 5; i++) k.mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshStandardMaterial({ color: 0x1d1d22, roughness: 0.4 }), 15.9 + (i % 3) * 0.4, Z.top + 1.0, -12.7 + Math.floor(i / 3) * 0.35);
    // boules de la mezzanine
    this.addBall('red', 7, Z.top + 0.3, -12.5, 'u-mezz1');
    this.addBall('gold', 5.2, Z.top + 0.3, -13.2, 'u-mezz2');
    // mur de cartons
    this.cartons = new CartonWall(this, -2.5, 2.5, -14, 3.45);
    // la boule lumineuse, dans sa vitrine
    k.box(1.0, 1.0, 1.0, M.steel, -7, 0, -11.5);
    k.solid(-7.5, 0, -12, -6.5, 1.0, -11, { surface: 'metal' });
    this.lightBall = new Ornament(game, 'light', k.V(-7, 1.0 + 0.34, -11.5), { name: 'boule lumineuse', saveId: 'u-light' });
    this.lightBall.zone = 'usine';
    game.ornaments.push(this.lightBall);
    game.physics.spheres.push(this.lightBall);
    k.sign(['PROTOTYPE N°7', 'Boule lumineuse · NE PAS TOUCHER'], 2.4, 0.8, -7, 2.3, -12.4, 0, { bg: '#0d47a1', fg: '#ffffff', accent: '#ffeb3b' });
  }

  buildRoom3() {
    const k = this.kit, M = this.mats, B = BELT_B;
    // machines de part et d'autre du couloir
    const machine = (x0, x1, z0, z1, h, col) => {
      const mat = new THREE.MeshStandardMaterial({ color: col, metalness: 0.5, roughness: 0.5, envMap: this.game.envMap });
      k.block(x0, 0, z0, x1, h, z1, mat);
      // engrenages décoratifs
      const gear = k.mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.25, 12), M.chrome, (x0 + x1) / 2, h + 0.9, (z0 + z1) / 2, { cast: false });
      gear.rotation.x = Math.PI / 2;
      this.gears = this.gears || [];
      this.gears.push(gear);
    };
    machine(-19, -2.6, -27.4, -21.5, 3.6, 0x8e24aa);
    machine(-19, -2.6, -21.5, -14.6, 4.2, 0x1565c0);
    machine(2.6, 19, -27.4, -21.5, 4.6, 0x2e7d32);
    machine(2.6, 19, -21.5, -14.6, 3.4, 0xc62828);
    k.sign(['MACHINE À BOULES', 'Ne pas lécher'], 3.4, 1, -10, 5.4, -14.68, Math.PI, { bg: '#1b1b1b', fg: '#ffca28', accent: '#ffffff' });
    // tapis roulant B (vers le sud, à contre-courant)
    const len = B.z0 - B.z1;
    k.box(B.w, B.top - 0.08, len, M.steel, 0, 0, (B.z0 + B.z1) / 2);
    this.beltBTop = k.box(B.w - 0.2, 0.08, len, M.beltB, 0, B.top - 0.08, (B.z0 + B.z1) / 2, { cast: false });
    this.beltB = k.solid(-B.w / 2, 0, B.z1, B.w / 2, B.top, B.z0, { surface: 'metal', name: 'belt' });
    this.beltB.belt = { x: 0, z: B.speed };
    this.presses.push(new Press(this, 0, -18.5, B.w + 0.2, 2.0, B.top, 0.1, 2.6));
    this.presses.push(new Press(this, 0, -23.5, B.w + 0.2, 2.0, B.top, 0.6, 2.6));
    // ---- Salle des coffres (noire)
    k.box(20, 0.02, 6.6, new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.9 }), 0, 0.01, -31, { cast: false });
    // coffre-fort et étagères
    k.block(-16, 0, -33.9, -11, 3, -32.6, M.steel);
    k.block(11, 0, -33.9, 17, 2.6, -32.6, M.steel);
    const safe = k.block(-4.6, 0, -33.9, -2.6, 2.2, -32.4, new THREE.MeshStandardMaterial({ color: 0x37474f, metalness: 0.8, roughness: 0.35, envMap: this.game.envMap }));
    safe.mesh.castShadow = true;
    // bureau + lettre du voleur
    k.block(1.5, 0, -33.4, 4.5, 0.9, -31.8, M.wood);
    this.letterPos = k.V(3, 0.92, -32.6);
    this.letter = k.mesh(new THREE.BoxGeometry(0.5, 0.02, 0.36), new THREE.MeshStandardMaterial({ color: 0xfff8e1, emissive: 0x332a10, roughness: 0.9 }), 3, 0.93, -32.6, { cast: false });
    // le Grand Fusible
    this.fusePos = k.V(-13.5, 3.0, -33.2);
    this.fuseMesh = new THREE.Group();
    const fbody = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.3, 16), new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.3, transparent: true, opacity: 0.85 }));
    fbody.rotation.z = Math.PI / 2;
    this.fuseMesh.add(fbody);
    for (const sx of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.25, 16), M.chrome);
      cap.rotation.z = Math.PI / 2;
      cap.position.x = sx * 0.72;
      this.fuseMesh.add(cap);
    }
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 6), new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0xffb300, emissiveIntensity: 2.5 }));
    wire.rotation.z = Math.PI / 2;
    this.fuseMesh.add(wire);
    this.fuseMesh.position.copy(this.fusePos).add(new THREE.Vector3(0, 0.4, 0));
    this.group.add(this.fuseMesh);
    this.addBall('gold', 13, 2.6 + 0.32, -33.2, 'u-vault1');
    this.addBall('gold', 15.5, 2.6 + 0.32, -33.2, 'u-vault2');
    // obscurité
    const O = this.O;
    this.vault = { bounds: { x0: O.x - 19, x1: O.x + 19, z0: O.z - 34, z1: O.z - 27.6 }, mats: [], dark: true, name: 'coffres' };
    this.game.world.interiors.push(this.vault);
  }

  addBall(type, x, y, z, id) {
    const o = new Ornament(this.game, type, this.kit.V(x, y, z), { saveId: id });
    o.zone = 'usine';
    o.toHotte = true;
    this.game.ornaments.push(o);
    this.game.physics.spheres.push(o);
    this.balls.push(o);
    return o;
  }

  // ================================================================ état
  reset() {
    this.step = 'intro';
    this.beltGot = 0;
    this.introDone = false;
    this.fuseTaken = false;
    this.letterRead = false;
    this.greeted = false;
    this.buttonsHint = 0;
    this.liftT = 0;
    this.liftPhase = 'down';
    this.liftY = LIFT.low;
    this.shutterOpen = 0;
    this.shutterCol.enabled = true;
    this.exitOpen = false;
    this.exitDoorCol.enabled = true;
    this.btnLow.reset();
    this.btnHigh.reset();
    this.cartons.reset();
    this.plate.reset();
    for (const p of this.presses) p.reset();
    for (const o of this.balls) o.reset();
    this.balls.forEach((o) => { if (o.beltS !== undefined) o.beltS = 1 + this.balls.indexOf(o) * 8.5; });
    this.lightBall.reset();
    for (const c of this.crates) c.reset();
    this.fuseMesh.visible = true;
    this.letter.visible = true;
  }

  get stepIndex() {
    return ['intro', 'belt', 'buttons', 'stock', 'vault', 'exit'].indexOf(this.step);
  }

  /** Arrivée dans l'usine (depuis le traîneau ou une sauvegarde). */
  async enter(fromSave) {
    const g = this.game;
    g.ui.zoneCard('ZONE 2', 'L\'usine du Père Noël', 'Fabrique de boules depuis 1952');
    if (fromSave) return;
    const run = g.runId;
    await g.wait(0.6);
    if (run !== g.runId) return;
    await g.playScript('factoryIntro');
    if (run !== g.runId) return;
    this.step = 'belt';
    g.ui.banner('ZONE 2 · L\'USINE DU PÈRE NOËL', 'Récupérez les boules sur le tapis roulant… sans finir en paquet cadeau');
    g.audio.play('objective');
    g.missions.save();
  }

  objective() {
    switch (this.step) {
      case 'intro':
        return { title: 'Bienvenue à l\'usine', desc: 'Bernard, le chef d\'atelier, a deux mots à vous dire.', progress: 0, count: '' };
      case 'belt':
        return { title: 'Récupérez les boules du tapis roulant', desc: 'Attrapez-les au passage… et méfiez-vous des presses.', progress: this.beltGot / BELT_BALLS, count: `${this.beltGot} / ${BELT_BALLS} boules dans la hotte` };
      case 'buttons': {
        const a = this.btnLow.active, b = this.btnHigh.active;
        return { title: 'Ouvrez la porte de sécurité', desc: 'Deux boutons, à appuyer EN MÊME TEMPS. L\'un est perché : seul Dédé saute assez haut.', progress: (a ? 0.5 : 0) + (b ? 0.5 : 0), count: `Bouton bas ${a ? '✔' : '✘'} · Bouton haut ${b ? '✔' : '✘'}` };
      }
      case 'stock': {
        const up = this.plate.pressed;
        return { title: 'Faites sauter le mur de cartons', desc: up ? 'Le monte-charge marche ! Les pétards sont sur la mezzanine.' : 'Les pétards sont en haut. Le monte-charge a besoin de 150 kg sur son contrepoids…', progress: up ? 0.5 : 0.1, count: `Contrepoids : ${Math.round(this.plate.weight)} / 150 kg` };
      }
      case 'vault': {
        const n = (this.fuseTaken ? 1 : 0) + (this.letterRead ? 1 : 0);
        return { title: 'Fouillez la salle des coffres', desc: 'Il y fait noir comme dans la poche du Père Noël : la boule lumineuse vous aidera.', progress: n / 2, count: `Grand Fusible ${this.fuseTaken ? '✔' : '✘'} · Indice ${this.letterRead ? '✔' : '✘'}` };
      }
      case 'exit':
        return { title: 'Direction la montagne !', desc: 'La sortie de secours mène à la montagne des cadeaux.', progress: 1, count: '' };
      default:
        return { title: 'L\'usine', desc: '', progress: 0, count: '' };
    }
  }

  markers() {
    const k = this.kit;
    const out = [];
    const add = (v, label, color) => out.push({ pos: v, label, color });
    switch (this.step) {
      case 'belt': {
        const mid = this.game.midpoint();
        let best = null, bd = Infinity;
        for (const o of this.balls) {
          if (o.beltS === undefined || o.state !== 'free') continue;
          const d = o.pos.distanceToSquared(mid);
          if (d < bd) { bd = d; best = o; }
        }
        if (best) add(best.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 'Boule', '#ff6b78');
        break;
      }
      case 'buttons':
        if (!this.btnLow.active) add(this.btnLow.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 'Bouton', '#7ee08a');
        if (!this.btnHigh.active) add(this.btnHigh.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 'Bouton (haut)', '#ff8a65');
        break;
      case 'stock':
        if (!this.plate.pressed) add(this.plate.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 'Contrepoids', '#7ee08a');
        else if (!this.game.players.some((p) => p.carrying && p.carrying.type === 'explosive')) add(this.petardPos.clone().add(new THREE.Vector3(0, 1.6, 0)), 'Pétards', '#ff8a00');
        add(this.cartons.center.clone().add(new THREE.Vector3(0, 2.2, 0)), 'Cartons', '#ffd34d');
        break;
      case 'vault':
        if (this.lightBall.state === 'free' && this.lightBall.pos.z > this.O.z - 27) add(this.lightBall.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 'Boule lumineuse', '#fff3b0');
        else {
          if (!this.fuseTaken) add(this.fusePos.clone().add(new THREE.Vector3(0, 1.2, 0)), 'Fusible', '#ffd34d');
          if (!this.letterRead) add(this.letterPos.clone().add(new THREE.Vector3(0, 1, 0)), 'Indice', '#9fe0ff');
        }
        break;
      case 'exit':
        add(k.V(0, 2.5, -34), 'Sortie', '#7ee08a');
        break;
      default:
        break;
    }
    return out;
  }

  // ================================================================ interactions
  lit(pos) {
    return this.game.lightNear(pos, 5.2);
  }

  findActions(p, consider) {
    const g = this.game;
    if (p.carrying) return;
    const k = this.kit;
    // boutons
    const low = this.btnLow;
    if (this.step === 'buttons' || this.step === 'belt') {
      const d = hdist(p, low.pos);
      if (d < 1.6 && Math.abs(p.pos.y + 1 - low.pos.y) < 1.2) consider({ type: 'u-btn', btn: low, label: 'Appuyer sur le bouton' }, d, 0.1);
      const hi = this.btnHigh;
      const dh = hdist(p, hi.pos);
      if (dh < 1.6) {
        const reach = p.pos.y + p.height + 0.15;
        if (!p.grounded && Math.abs(reach - hi.pos.y) < 0.9) consider({ type: 'u-btn', btn: hi, label: 'Taper le bouton !' }, dh, 0.1);
        else consider({ type: 'hint', label: p.kind === 'dede' ? 'Sautez pour atteindre le bouton' : 'Trop haut… Dédé, lui, saute assez haut' }, dh, 1);
      }
    }
    // pétards
    if (hdist(p, this.petardPos) < 1.8 && Math.abs(p.pos.y - this.petardPos.y) < 1.2) consider({ type: 'u-petard', label: 'Prendre un pétard (mèche allumée !)' }, hdist(p, this.petardPos), 0.2);
    // fusible et lettre (dans le noir)
    if (!this.fuseTaken) {
      const d = hdist(p, this.fusePos);
      if (d < 2.6) {
        if (!this.lit(this.fusePos)) consider({ type: 'hint', label: 'Trop noir : il faudrait de la lumière…' }, d, 1);
        else if (p.kind !== 'gege') consider({ type: 'denied', label: 'Prendre le Grand Fusible (trop lourd !)' }, d, 0.5);
        else consider({ type: 'u-fuse', label: 'Prendre le Grand Fusible' }, d, 0.1);
      }
    }
    if (!this.letterRead) {
      const d = hdist(p, this.letterPos);
      if (d < 2.0) {
        if (!this.lit(this.letterPos)) consider({ type: 'hint', label: 'Trop noir : il faudrait de la lumière…' }, d, 1);
        else consider({ type: 'u-letter', label: 'Lire la lettre' }, d, 0.1);
      }
    }
    // Bernard
    const b = this.npcs.bernard;
    const db = hdist(p, b.pos);
    if (db < b.talkRadius) consider({ type: 'talk', npc: b, label: 'Parler à Bernard' }, db, 0.6);
    void g;
    void k;
  }

  execute(p, a) {
    const g = this.game;
    switch (a.type) {
      case 'u-btn':
        a.btn.press();
        g.audio.play('switch');
        p.startAction('pickup', 0.25);
        if (this.step === 'belt') {
          g.npcSay(this.npcs.bernard, 'Touche pas aux boutons tant que les boules sont pas en sécurité, toi !', p, 3);
        } else this.checkButtons(p);
        return true;
      case 'u-petard':
        if (g.specials.take(p, 'explosive')) {
          p.startAction('pickup', 0.3);
          g.bark(p, 'petardTake', 0.7);
        }
        return true;
      case 'u-fuse':
        this.fuseTaken = true;
        this.fuseMesh.visible = false;
        g.zones.hotte.fuse = true;
        g.audio.play('gold');
        g.audio.play('liftCrate');
        p.startAction('pickup', 0.4);
        g.ui.banner('GRAND FUSIBLE RÉCUPÉRÉ', 'Il servira à rallumer le sapin');
        g.comic(this.fusePos, 'CLAC !', '#ffd34d', 0.8);
        g.effects.sparkleBurst(this.fusePos.clone(), 0xffd34d, 40, 4);
        g.bark(p, 'fuseTake', 1, true);
        this.checkVault();
        return true;
      case 'u-letter':
        this.letterRead = true;
        this.letter.visible = false;
        p.startAction('pickup', 0.3);
        this.readLetter();
        return true;
      default:
        return false;
    }
  }

  aimPoints(p, c, aimAt) {
    if (c && c.type === 'explosive' && !this.cartons.broken) aimAt(this.cartons.center.clone().add(new THREE.Vector3(0, -0.6, 0)), 18, 35, 'Viser le mur de cartons !');
  }

  checkButtons(p) {
    const g = this.game;
    if (this.step !== 'buttons') return;
    if (this.btnLow.active && this.btnHigh.active) {
      this.btnLow.locked = true;
      this.btnHigh.locked = true;
      this.step = 'stock';
      g.audio.play('gate');
      g.cam.addShake(0.3);
      g.missions.save();
      const run = g.runId;
      g.wait(0.6).then(async () => {
        if (run !== g.runId) return;
        await g.playScript('factoryDoor');
        if (run !== g.runId) return;
        g.ui.banner('NOUVEL OBJECTIF', 'Faites sauter le mur de cartons du stock');
        g.audio.play('objective');
      });
    } else if (++this.buttonsHint % 2 === 1) {
      g.npcSay(this.npcs.bernard, g.picker.pick('bernardButtons', BERNARD_BUTTONS), p, 3.5);
    }
  }

  onExplosion(pos) {
    const g = this.game;
    if (!this.cartons.broken && this.cartons.distanceTo(pos) < 4.0) {
      this.cartons.collapse(pos);
      g.audio.play('crateLand');
      g.audio.play('land');
      g.effects.dust(this.cartons.center, 30);
      g.ui.banner('LE MUR DE CARTONS A SAUTÉ', 'Direction la salle des machines');
      if (this.step === 'stock') {
        this.step = 'vault';
        g.missions.save();
        const run = g.runId;
        g.wait(1.4).then(() => {
          if (run !== g.runId) return;
          g.playScript('factoryCartons');
        });
      }
    }
  }

  async readLetter() {
    const g = this.game;
    const run = g.runId;
    await g.playScript('yetiLetter');
    if (run !== g.runId) return;
    this.checkVault();
  }

  checkVault() {
    const g = this.game;
    if (this.step !== 'vault' || !this.fuseTaken || !this.letterRead) return;
    this.step = 'exit';
    this.exitOpen = true;
    this.exitDoorCol.enabled = false;
    g.audio.play('gate');
    g.missions.save();
    g.ui.banner('LA SORTIE EST OUVERTE', 'Suivez les traces du Yéti jusqu\'à la montagne');
    g.audio.play('objective');
  }

  onBallStored(o) {
    if (o.beltS !== undefined) {
      this.beltGot++;
      const g = this.game;
      if (this.step === 'belt' && this.beltGot >= BELT_BALLS) {
        this.step = 'buttons';
        g.missions.save();
        const run = g.runId;
        g.wait(0.8).then(async () => {
          if (run !== g.runId) return;
          await g.playScript('factoryBelt');
          if (run !== g.runId) return;
          g.ui.banner('NOUVEL OBJECTIF', 'Appuyez sur les deux boutons en même temps');
          g.audio.play('objective');
        });
      } else if (this.step === 'belt') g.toast(`Boule ${this.beltGot}/${BELT_BALLS} dans la hotte !`);
    }
  }

  // ================================================================ simulation
  fixed(h) {
    const g = this.game;
    const players = g.players;
    // tapis roulants : ils emportent ce qui est posé dessus
    for (const p of players) {
      const c = p.groundRef;
      if (p.grounded && c && c.belt) {
        p.pos.x += c.belt.x * h;
        p.pos.z += c.belt.z * h;
      }
    }
    for (const k of this.crates) {
      if (k.carried || !k.grounded) continue;
      const B = BELT_A;
      if (Math.abs(k.pos.y - k.hy - B.top) < 0.15 && k.pos.x > this.O.x + B.x0 && k.pos.x < this.O.x + B.x1 && Math.abs(k.pos.z - (this.O.z + B.z)) < B.w / 2) k.pos.x += B.speed * h;
    }
    // boules sur le tapis A
    const B = BELT_A;
    for (const o of this.balls) {
      if (o.beltS === undefined || o.state !== 'free') continue;
      o.beltS += B.speed * h;
      if (o.beltS > B.x1 - B.x0 - 0.3) {
        o.beltS = 0.3;
        g.effects.sparkleBurst(this.kit.V(B.x0 + 0.3, B.top + 0.3, B.z), 0xff5d6c, 8, 2);
      }
      o.pos.set(this.O.x + B.x0 + o.beltS, B.top + o.r, this.O.z + B.z);
      o.vel.set(B.speed, 0, 0);
    }
    for (const pr of this.presses) pr.fixed(h, players, g);
    // monte-charge
    const L = LIFT;
    const powered = this.plate.pressed;
    let target = this.liftY;
    if (!powered) {
      this.liftPhase = 'down';
      target = L.low;
      this.liftT = 0;
    } else {
      this.liftT += h;
      const cyc = this.liftT % 11;
      if (cyc < 2.5) target = L.low;
      else if (cyc < 5.5) target = L.low + ((cyc - 2.5) / 3) * (L.high - L.low);
      else if (cyc < 8) target = L.high;
      else target = L.high - ((cyc - 8) / 3) * (L.high - L.low);
    }
    const dy = clamp(target - this.liftY, -1.4 * h, 1.4 * h);
    this.liftY += dy;
    this.liftCol.maxY = this.liftY;
    this.liftCol.minY = this.liftY - 0.3;
    for (const p of players) {
      if (p.grounded && p.groundRef === this.liftCol) p.pos.y = this.liftY;
    }
    // rideau métallique
    if (this.step !== 'intro' && this.step !== 'belt' && this.step !== 'buttons') this.shutterOpen = Math.min(1, this.shutterOpen + h * 0.6);
    this.shutterCol.enabled = this.shutterOpen < 0.6;
    // sortie
    if (this.step === 'exit' && !g.zones.travelling) {
      for (const p of players) {
        if (p.pos.z < this.O.z - 34.3 && Math.abs(p.pos.x - this.O.x) < 2.3) {
          g.goToMountain();
          break;
        }
      }
    }
  }

  cosmetic() {
    const t = this.game.time;
    this.mats.belt.map.offset.x = -(t * BELT_A.speed) / (BELT_A.x1 - BELT_A.x0) * 10;
    this.mats.beltB.map.offset.x = (t * BELT_B.speed) / 12.5 * 4;
  }

  update(dt) {
    const t = this.game.time;
    this.mats.belt.map.offset.x = -(t * BELT_A.speed) / (BELT_A.x1 - BELT_A.x0) * 10;
    this.mats.beltB.map.offset.x = (t * BELT_B.speed) / 12.5 * 4;
    for (const pr of this.presses) pr.sync();
    this.btnLow.update(dt);
    this.btnHigh.update(dt);
    this.plate.update(dt);
    this.cartons.update(dt);
    for (const gr of this.gears || []) gr.rotation.y += dt * 1.4;
    // vapeur qui s'échappe des machines
    this.steamT = (this.steamT || 0) - dt;
    if (this.steamT <= 0) {
      this.steamT = 0.18;
      const spots = [[-10.8, 5.2, -18], [10.8, 5.6, -24], [-10.8, 4.6, -24.5], [10.8, 4.4, -18], [-18, 1.8, 16]];
      const [x, y, z] = spots[Math.floor(Math.random() * spots.length)];
      this.game.effects.norm.spawn({
        x: this.O.x + x + (Math.random() - 0.5) * 0.4, y, z: this.O.z + z + (Math.random() - 0.5) * 0.4,
        vx: (Math.random() - 0.5) * 0.3, vy: 1.6 + Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.3,
        life: 2.2, size: 0.6, size1: 2.4, r: 0.9, g: 0.9, b: 0.95, a: 0.32, drag: 0.4,
      });
    }
    this.liftMesh.position.y = this.liftY - 0.15;
    this.liftLamp.material.emissive.setHex(this.plate.pressed ? 0x00e676 : 0xff1744);
    this.shutter.position.y = this.shutter.userData.home + this.shutterOpen * 3.9;
    this.exitT = clamp((this.exitT || 0) + (this.exitOpen ? dt : -dt * 4), 0, 1.2);
    this.exitDoor.position.y = 1.7 + 3.3 * (this.exitT / 1.2);
    this.fuseMesh.rotation.y += dt * 0.8;
    this.npcs.bernard.rig.update(dt, { grounded: true, speed: 0, pose: this.npcs.bernard.pose });
    this.game.zones.turnNpcs(this.npcs, dt);
  }

  rules() {
    const g = this.game;
    if (this.step === 'buttons' && this.btnLow.active && this.btnHigh.active) this.checkButtons(null);
    if (this.step === 'stock') {
      const pl = this.plate;
      const w = Math.round(pl.weight);
      if (w >= 140 && w < 150 && g.cooldown('plate145', 12)) g.npcSay(this.npcs.bernard, 'Il manque 5 kilos ! Dédé, t\'as pas mangé ce matin ?', null, 3.5);
    }
    // les lutins grelottent dans la salle des coffres sans lumière
    const v = this.vault.bounds;
    for (const p of g.players) {
      const inside = p.pos.x > v.x0 && p.pos.x < v.x1 && p.pos.z > v.z0 && p.pos.z < v.z1;
      if (inside && !g.lightNear(p.pos, 5.2) && g.cooldown('vaultDark' + p.id, 12)) g.bark(p, 'dark', 1, true);
    }
    // Bernard salue
    const b = this.npcs.bernard;
    if (!this.greeted && g.players.some((p) => hdist(p, b.pos) < 4)) {
      this.greeted = true;
      g.interactions.talk(g.players[0], b, true);
    }
  }

  respawnPoint(p) {
    void p;
    const k = this.kit;
    const idx = this.stepIndex;
    if (idx <= 2) return k.V(0, 0, 24);
    if (idx === 3) return k.V(0, 0, 3);
    return k.V(0, 0, -12);
  }

  /** Point de départ quand on reprend une partie sauvegardée. */
  resumePoint() {
    return this.respawnPoint();
  }

  // ================================================================ sauvegarde
  serialize() {
    return { step: this.step, beltGot: this.beltGot, fuse: this.fuseTaken, letter: this.letterRead, cartons: this.cartons.broken, taken: this.balls.filter((o) => o.state === 'gone').map((o) => o.saveId) };
  }

  load(d) {
    this.step = d.step || 'intro';
    this.beltGot = d.beltGot || 0;
    this.fuseTaken = !!d.fuse;
    this.letterRead = !!d.letter;
    this.fuseMesh.visible = !this.fuseTaken;
    this.letter.visible = !this.letterRead;
    for (const id of d.taken || []) {
      const o = this.balls.find((q) => q.saveId === id);
      if (o) o.despawn();
    }
    if (this.stepIndex >= 3) {
      this.btnLow.locked = this.btnHigh.locked = true;
      this.shutterOpen = 1;
    }
    if (d.cartons || this.stepIndex >= 4) {
      this.cartons.broken = true;
      this.cartons.collider.enabled = false;
      for (const b of this.cartons.boxes) {
        b.m.position.y = 0.5;
        b.m.position.z += 1.5 + Math.random() * 2;
        b.rest = true;
      }
    }
    if (this.step === 'exit') {
      this.exitOpen = true;
      this.exitDoorCol.enabled = false;
    }
  }
}

const BERNARD_LINES = [
  'Ici on fabrique des boules depuis 1952. Des rouges, des dorées, et des boules de nerfs.',
  'Le tapis roulant, faut pas monter dessus. Enfin si, pour traverser. Mais faut pas.',
  'Les presses, c\'est 12 tonnes. Gégé, t\'es pas un paquet cadeau, recule.',
  'Le monte-charge, il lui faut 150 kilos sur le contrepoids. La grosse caisse de boules fera l\'affaire.',
  'Pendant la grève, le Yéti s\'est servi. Il a même pris les guirlandes de la cantine.',
  'Moi je dis : un Yéti qui boit que du chocolat chaud, c\'est louche.',
];
const BERNARD_BUTTONS = [
  'EN MÊME TEMPS, les boutons ! C\'est la sécurité. On travaille à deux, ici.',
  'Un bouton tout seul, ça sert à rien. Comme un lutin tout seul.',
  'Le bouton du haut, c\'est pour le grand agile. Le bas, c\'est pour le… costaud.',
  'Les deux boutons dans la seconde et demie ! Un seul lutin n\'y arrivera jamais.',
];

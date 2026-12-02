// Objets interactifs : boules de Noël (et boules spéciales), caisses, boule géante, levier,
// plaque de pression, portail, Grand Sapin, mur de glace, cloches, fusibles, nains de jardin.
import * as THREE from 'three';
import { crateTexture, softDot, sparkle, stripes } from './textures.js';
import { clamp, damp, easeOutCubic, easeInOutCubic, mulberry32 } from './utils.js';

/**
 * Types d'objets « boule ». hangable = peut être accrochée au sapin ; tool = objet spécial.
 * the / a = articles pour les textes (« Ramasser la boule rouge », « porte un pétard »).
 */
export const ORNAMENT_TYPES = {
  red: { label: 'boule rouge', the: 'la', a: 'une', color: 0xd81b2a, r: 0.27, points: 10, metalness: 0.45, roughness: 0.16, halo: 0xff4d5e, hangable: true },
  gold: { label: 'boule dorée', the: 'la', a: 'une', color: 0xffc23d, r: 0.3, points: 50, metalness: 1.0, roughness: 0.2, halo: 0xffd75e, emissive: 0x4a2a00, hangable: true },
  explosive: { label: 'pétard de Noël', the: 'le', a: 'un', color: 0x1d1d22, r: 0.28, points: 0, metalness: 0.3, roughness: 0.35, halo: 0xff8a00, tool: true, restitution: 0.3 },
  sticky: { label: 'boule de confiture', the: 'la', a: 'une', color: 0x5b1270, r: 0.26, points: 0, metalness: 0.05, roughness: 0.08, halo: 0xd36bff, tool: true },
  light: { label: 'boule à facettes', the: 'la', a: 'la', color: 0xdfe6ee, r: 0.32, points: 0, metalness: 1.0, roughness: 0.08, halo: 0xfff3b0, tool: true },
  petanque: { label: 'boule de pétanque', the: 'la', a: 'une', color: 0xaab2bd, r: 0.2, points: 0, metalness: 1.0, roughness: 0.32, halo: null, mass: 3, restitution: 0.12, rolling: 3.4 },
  snowball: { label: 'boule de neige', the: 'la', a: 'une', color: 0xf4f8ff, r: 0.32, points: 0, metalness: 0, roughness: 0.95, halo: null, tool: true, restitution: 0.15, rolling: 4 },
  carrot: { label: 'carotte de Kévin', the: 'la', a: 'la', color: 0xff7a1a, r: 0.18, points: 0, metalness: 0, roughness: 0.6, halo: 0xffa040 },
};

let NEXT_ID = 1;
const _q = new THREE.Quaternion();
const _axis = new THREE.Vector3();

function glowSprite(color, scale) {
  const m = new THREE.SpriteMaterial({ map: softDot(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(scale);
  return s;
}

const MESH_MATS = {};
function sharedMat(key, make) {
  if (!MESH_MATS[key]) MESH_MATS[key] = make();
  return MESH_MATS[key];
}

/** Modèle 3D d'une boule selon son type. */
function buildOrnamentMesh(game, type, T) {
  const g = new THREE.Group();
  const r = T.r;
  const gold = game.mats.goldTrim;
  if (type === 'carrot') {
    const orange = sharedMat('carrot', () => new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.6 }));
    const body = new THREE.Mesh(new THREE.ConeGeometry(r * 0.8, r * 3.4, 12), orange);
    body.rotation.z = -Math.PI / 2;
    body.castShadow = true;
    g.add(body);
    const leaf = sharedMat('leaf', () => new THREE.MeshStandardMaterial({ color: 0x3f9b3a, roughness: 0.8 }));
    for (let i = 0; i < 3; i++) {
      const l = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.3, 5), leaf);
      l.position.set(-r * 1.9, 0.02, 0);
      l.rotation.set((i - 1) * 0.5, 0, Math.PI / 2 + (i - 1) * 0.3);
      g.add(l);
    }
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * (0.65 - i * 0.12), 0.008, 4, 12), sharedMat('carrotLine', () => new THREE.MeshStandardMaterial({ color: 0xc45200 })));
      ring.rotation.y = Math.PI / 2;
      ring.position.x = -r * 0.9 + i * r * 0.6;
      g.add(ring);
    }
    return g;
  }
  const geo = type === 'light' ? new THREE.IcosahedronGeometry(r, 2) : new THREE.SphereGeometry(r, 28, 20);
  const mat = new THREE.MeshStandardMaterial({
    color: T.color, metalness: T.metalness, roughness: T.roughness, emissive: T.emissive || 0x000000,
    envMap: game.envMap, envMapIntensity: type === 'light' ? 2.2 : 1.4, flatShading: type === 'light',
  });
  const ball = new THREE.Mesh(geo, mat);
  ball.castShadow = true;
  g.add(ball);
  g.userData.ballMat = mat;
  const cap = () => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.3, r * 0.36, r * 0.32, 12), gold);
    c.position.y = r * 1.02;
    g.add(c);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(r * 0.16, r * 0.05, 6, 12), gold);
    loop.position.y = r * 1.3;
    g.add(loop);
  };
  if (type === 'red') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.08, 8, 28), gold);
    band.rotation.x = Math.PI / 2;
    g.add(band);
    cap();
  } else if (type === 'gold') {
    cap();
  } else if (type === 'explosive') {
    const red = sharedMat('pétard', () => new THREE.MeshStandardMaterial({ color: 0xd81b1b, roughness: 0.4 }));
    for (const y of [-0.35, 0.35]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(r * Math.sqrt(1 - y * y), r * 0.1, 8, 24), red);
      band.rotation.x = Math.PI / 2;
      band.position.y = y * r;
      g.add(band);
    }
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, r * 0.9, 6), sharedMat('fuse', () => new THREE.MeshStandardMaterial({ color: 0x8d6e4f, roughness: 0.9 })));
    fuse.position.set(0.04, r * 1.25, 0);
    fuse.rotation.z = -0.35;
    g.add(fuse);
    const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkle(), color: 0xffb040, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    spark.position.set(0.12, r * 1.65, 0);
    spark.scale.setScalar(0.0);
    g.add(spark);
    g.userData.spark = spark;
  } else if (type === 'sticky') {
    const jam = sharedMat('jamdrip', () => new THREE.MeshStandardMaterial({ color: 0x5b1270, roughness: 0.08, metalness: 0.05, envMap: game.envMap }));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const d = new THREE.Mesh(new THREE.SphereGeometry(r * 0.22, 8, 6), jam);
      d.scale.set(0.8, 1.8, 0.8);
      d.position.set(Math.cos(a) * r * 0.75, -r * 0.6 - (i % 2) * 0.05, Math.sin(a) * r * 0.75);
      g.add(d);
    }
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r * 0.85, r * 0.25, 16), sharedMat('gingham', () => new THREE.MeshStandardMaterial({ map: stripes('#d32f2f', '#ffffff', 6, false, false), roughness: 0.8 })));
    lid.position.y = r * 0.85;
    g.add(lid);
  } else if (type === 'light') {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(r * 0.18, r * 0.05, 6, 12), gold);
    loop.position.y = r * 1.12;
    g.add(loop);
  } else if (type === 'petanque') {
    const dark = sharedMat('groove', () => new THREE.MeshStandardMaterial({ color: 0x3a3f46, metalness: 0.8, roughness: 0.5 }));
    for (const [rx, ry] of [[0, 0], [Math.PI / 2, 0], [0.6, 1.2]]) {
      const groove = new THREE.Mesh(new THREE.TorusGeometry(r * 1.0, r * 0.04, 6, 24), dark);
      groove.rotation.set(rx, ry, 0);
      g.add(groove);
    }
  }
  return g;
}

export class Ornament {
  constructor(game, type, pos, opts = {}) {
    const T = ORNAMENT_TYPES[type];
    this.game = game;
    this.id = NEXT_ID++;
    this.kind = 'ornament';
    this.type = type;
    this.T = T;
    this.r = T.r;
    this.mass = T.mass || 1;
    this.restitution = T.restitution ?? 0.5;
    this.rolling = T.rolling || 2.4;
    this.pos = pos.clone();
    this.home = pos.clone();
    this.vel = new THREE.Vector3();
    this.initialState = opts.state || 'free';
    this.state = this.initialState;
    this.name = opts.name || T.label;
    this.points = T.points;
    this.thrownBy = null;
    this.ignore = null;
    this.ignoreT = 0;
    this.airTime = 0;
    this.saveId = opts.saveId;
    this.lit = false;
    this.fuse = 0;
    this.stuckT = 0;

    this.mesh = buildOrnamentMesh(game, type, T);
    game.scene.add(this.mesh);
    if (T.halo) {
      this.halo = glowSprite(T.halo, this.r * 6);
      game.scene.add(this.halo);
    }
    if (type === 'gold') {
      this.spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkle(), color: 0xfff2b0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      this.spark.scale.setScalar(0.8);
      game.scene.add(this.spark);
    }
    if (type === 'light') {
      this.light = new THREE.PointLight(0xfff0d0, 0, 10, 1.6);
      this.mesh.add(this.light);
    }
    this.t = Math.random() * 10;
    this.applyVisibility();
    this.sync();
  }

  get free() {
    return this.state === 'free';
  }
  get hangable() {
    return !!this.T.hangable;
  }

  sync() {
    this.mesh.position.copy(this.pos);
    if (this.halo) this.halo.position.copy(this.pos);
  }

  applyVisibility() {
    const visible = this.state !== 'gone';
    this.mesh.visible = visible;
    if (this.halo) this.halo.visible = visible && this.state === 'free';
    if (this.spark) this.spark.visible = visible && this.state === 'free';
    if (this.light) this.light.intensity = visible ? 14 : 0;
  }

  /** Fait apparaître l'objet (récompense, distributeur…). */
  spawn(pos, state = 'free') {
    this.pos.copy(pos);
    this.vel.set(0, 0, 0);
    this.state = state;
    this.thrownBy = null;
    this.lit = false;
    this.fuse = 0;
    this.stuckT = 0;
    this.hangAnim = null;
    this.mesh.quaternion.identity();
    this.mesh.scale.setScalar(1);
    this.applyVisibility();
    this.sync();
  }

  despawn() {
    this.state = 'gone';
    this.lit = false;
    this.thrownBy = null;
    this.applyVisibility();
  }

  ignite(sec = 7) {
    if (this.type !== 'explosive' || this.lit) return;
    this.lit = true;
    this.fuse = sec;
  }

  update(dt) {
    this.t += dt;
    if (this.state === 'gone') return;
    if (this.state === 'free') {
      const sp = Math.hypot(this.vel.x, this.vel.z);
      if (sp > 0.01) {
        _axis.set(this.vel.z, 0, -this.vel.x).normalize();
        _q.setFromAxisAngle(_axis, (sp * dt) / this.r);
        this.mesh.quaternion.premultiply(_q);
      } else if (this.type !== 'carrot' && (this.pos.y - this.r < 0.05 || !this.vel.lengthSq())) {
        this.mesh.quaternion.slerp(_q.identity(), 1 - Math.exp(-2 * dt));
      }
      this.airTime = this.supported ? 0 : this.airTime + dt;
      if (this.halo) {
        this.halo.visible = true;
        this.halo.material.opacity = 0.35 + Math.sin(this.t * 3) * 0.15;
        this.halo.scale.setScalar(this.r * (5.5 + Math.sin(this.t * 3) * 0.8));
      }
    } else if (this.halo) {
      this.halo.visible = this.state === 'fixed';
      if (this.state === 'fixed') this.halo.material.opacity = 0.25 + Math.sin(this.t * 3) * 0.1;
    }
    if (this.state !== 'hung' && this.state !== 'stuck') this.sync();
    if (this.spark) {
      this.spark.visible = this.state === 'free';
      const a = this.t * 1.7;
      this.spark.position.set(this.pos.x + Math.cos(a) * 0.25, this.pos.y + 0.15 + Math.sin(a * 2) * 0.1, this.pos.z + Math.sin(a) * 0.25);
      const s = Math.max(0, Math.sin(this.t * 4));
      this.spark.scale.setScalar(0.2 + s * 0.6);
    }
    // Pétard : la mèche grésille
    const fs = this.mesh.userData.spark;
    if (fs) {
      fs.scale.setScalar(this.lit ? 0.35 + Math.random() * 0.35 : 0);
      if (this.lit && this.state !== 'hung') {
        this.fuse -= dt;
        const mat = this.mesh.userData.ballMat;
        mat.emissive.setRGB(this.fuse < 2 && Math.sin(this.t * 30) > 0 ? 0.6 : 0, 0.05, 0);
        if (this.fuse <= 0) {
          this.lit = false;
          this.game.onFuseEnd && this.game.onFuseEnd(this);
        }
      }
    }
    // Boule à facettes : elle tourne et change de couleur
    if (this.light) {
      this.mesh.children[0].rotation.y += dt * 1.6;
      const hue = (this.t * 0.08) % 1;
      this.light.color.setHSL(hue, 0.35, 0.75);
      this.mesh.userData.ballMat.emissive.setHSL(hue, 0.6, 0.18);
    }
    if (this.hangAnim) {
      const h = this.hangAnim;
      h.t += dt;
      const p = clamp(h.t / h.dur, 0, 1);
      const e = easeInOutCubic(p);
      this.mesh.position.lerpVectors(h.from, h.to, e);
      this.mesh.position.y += Math.sin(p * Math.PI) * 1.5;
      this.mesh.quaternion.slerp(_q.identity(), e);
      const sc = 1 + Math.sin(p * Math.PI) * 0.4;
      this.mesh.scale.setScalar(sc);
      if (p >= 1) {
        this.mesh.scale.setScalar(1);
        this.hangAnim = null;
        if (h.done) h.done();
      }
    }
  }

  hangTo(target, done) {
    this.state = 'hung';
    this.vel.set(0, 0, 0);
    this.hangAnim = { from: this.mesh.position.clone(), to: target.clone(), t: 0, dur: 0.55, done };
    this.pos.copy(target);
    this.applyVisibility();
  }

  /** Colle la boule (confiture) là où elle a touché. */
  stickAt(pos) {
    this.state = 'stuck';
    this.vel.set(0, 0, 0);
    this.pos.copy(pos);
    this.thrownBy = null;
    this.mesh.position.copy(pos);
    this.mesh.scale.set(1.15, 0.85, 1.15);
    this.applyVisibility();
  }

  reset() {
    this.spawn(this.home, this.initialState);
    if (this.initialState === 'gone') this.despawn();
  }
}

export class GiantBall {
  constructor(game, pos) {
    this.game = game;
    this.id = NEXT_ID++;
    this.kind = 'giant';
    this.type = 'giant';
    this.big = true;
    this.r = 1.3;
    this.mass = 60;
    this.restitution = 0.15;
    this.rolling = 2.6;
    this.pos = pos.clone();
    this.home = pos.clone();
    this.vel = new THREE.Vector3();
    this.state = 'free';
    this.name = 'Boule Géante';
    this.points = 200;

    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xb3122a, metalness: 0.55, roughness: 0.14, envMap: game.envMap, envMapIntensity: 1.6 });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(this.r, 48, 32), mat);
    ball.castShadow = true;
    ball.receiveShadow = true;
    g.add(ball);
    const gold = game.mats.goldTrim;
    for (const [rx, ry] of [[Math.PI / 2, 0], [0, 0], [0, Math.PI / 2]]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(this.r * 1.0, 0.07, 10, 64), gold);
      band.rotation.set(rx, ry, 0);
      g.add(band);
    }
    for (let i = 0; i < 26; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), gold);
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 26), th = Math.PI * (1 + Math.sqrt(5)) * i;
      s.position.setFromSphericalCoords(this.r * 1.01, phi, th);
      g.add(s);
    }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.4, 16), gold);
    cap.position.y = this.r + 0.12;
    g.add(cap);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 8, 16), gold);
    loop.position.y = this.r + 0.42;
    g.add(loop);
    this.mesh = g;
    game.scene.add(g);
    this.halo = glowSprite(0xff6070, 6);
    this.halo.material.opacity = 0.25;
    game.scene.add(this.halo);
    this.sync();
  }
  sync() {
    this.mesh.position.copy(this.pos);
    this.halo.position.copy(this.pos);
  }
  update(dt) {
    if (this.state === 'free') {
      const sp = Math.hypot(this.vel.x, this.vel.z);
      if (sp > 0.01) {
        _axis.set(this.vel.z, 0, -this.vel.x).normalize();
        _q.setFromAxisAngle(_axis, (sp * dt) / this.r);
        this.mesh.quaternion.premultiply(_q);
      }
      this.sync();
    }
    this.halo.visible = this.state === 'free';
  }
  reset() {
    this.state = 'free';
    this.pos.copy(this.home);
    this.vel.set(0, 0, 0);
    this.mesh.quaternion.identity();
    this.mesh.scale.setScalar(1);
    this.sync();
  }
}

export class Crate {
  constructor(game, { pos, size = [1, 1, 1], heavy = false, label = 'FRAGILE', sub = '', weight = 60 }) {
    this.game = game;
    this.kind = 'crate';
    this.hx = size[0] / 2;
    this.hy = size[1] / 2;
    this.hz = size[2] / 2;
    this.pos = pos.clone();
    this.home = pos.clone();
    this.vel = new THREE.Vector3();
    this.pushVel = new THREE.Vector3();
    this.grounded = true;
    this.carried = false;
    this.heavy = heavy;
    this.weight = weight;
    this.name = heavy ? 'Grosse caisse' : 'Caisse';
    const tex = crateTexture(label, sub);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    this.mesh = m;
    game.scene.add(m);
    if (heavy) {
      const snow = new THREE.Mesh(new THREE.BoxGeometry(size[0] * 0.96, 0.12, size[2] * 0.96), game.mats.snow);
      snow.position.y = this.hy + 0.05;
      m.add(snow);
    }
    this.sync();
  }
  sync() {
    this.mesh.position.copy(this.pos);
  }
  update() {
    this.sync();
  }
  reset() {
    this.carried = false;
    this.pos.copy(this.home);
    this.vel.set(0, 0, 0);
    this.pushVel.set(0, 0, 0);
    this.mesh.rotation.set(0, 0, 0);
    this.sync();
  }
}

/** Levier qui se remet en place tout seul après quelques secondes (sauf s'il est verrouillé). */
export class Lever {
  constructor(game, pos, rotY = 0) {
    this.game = game;
    this.kind = 'lever';
    this.pos = pos.clone();
    this.pulled = false;
    this.locked = false;
    this.timer = 0;
    this.angle = -0.7;
    const g = new THREE.Group();
    g.position.copy(pos);
    g.rotation.y = rotY;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.45), game.mats.iron);
    base.position.y = 0.15;
    base.castShadow = true;
    g.add(base);
    this.pivot = new THREE.Group();
    this.pivot.position.y = 0.3;
    g.add(this.pivot);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 8), game.mats.iron);
    stick.position.y = 0.5;
    stick.castShadow = true;
    this.pivot.add(stick);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.3 }));
    knob.position.y = 1.0;
    this.pivot.add(knob);
    this.group = g;
    game.scene.add(g);
  }
  pull() {
    if (this.pulled) return false;
    this.pulled = true;
    this.timer = 4.5;
    return true;
  }
  update(dt) {
    if (this.pulled && !this.locked) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.pulled = false;
        this.onReset && this.onReset();
      }
    }
    this.angle = damp(this.angle, this.pulled ? 0.7 : -0.7, 12, dt);
    this.pivot.rotation.x = this.angle;
  }
  reset() {
    this.pulled = false;
    this.locked = false;
    this.timer = 0;
  }
}

export class PressurePlate {
  constructor(game, pos, size = 1.8, need = 80) {
    this.game = game;
    this.kind = 'plate';
    this.pos = pos.clone();
    this.size = size;
    this.need = need;
    this.pressed = false;
    this.weight = 0;
    this.topY = 0.1;
    const g = new THREE.Group();
    g.position.copy(pos);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(size + 0.4, 0.08, size + 0.4), game.mats.stone);
    frame.position.y = 0.04;
    frame.receiveShadow = true;
    g.add(frame);
    this.plate = new THREE.Mesh(new THREE.BoxGeometry(size, 0.12, size), game.mats.iron);
    this.plate.position.y = 0.1;
    this.plate.receiveShadow = true;
    g.add(this.plate);
    // Une grosse inscription sur la plaque
    const arrow = new THREE.Mesh(new THREE.CircleGeometry(size * 0.3, 24), new THREE.MeshStandardMaterial({ color: 0xffc23d, roughness: 0.5, metalness: 0.3 }));
    arrow.rotation.x = -Math.PI / 2;
    arrow.position.y = 0.165;
    this.plate.add(arrow);
    this.group = g;
    game.scene.add(g);
    const h = size / 2;
    this.collider = game.physics.addBox(pos.x - h, 0, pos.z - h, pos.x + h, this.topY, pos.z + h, { noCam: true, surface: 'wood' });
  }
  update(dt) {
    const h = this.size / 2;
    this.weight = this.game.physics.weightOn(this.pos.x - h - 0.2, this.pos.x + h + 0.2, this.pos.z - h - 0.2, this.pos.z + h + 0.2, this.topY);
    const was = this.pressed;
    this.pressed = this.weight >= this.need;
    if (this.pressed !== was) this.onChange && this.onChange(this.pressed);
    this.plate.position.y = damp(this.plate.position.y, this.weight > 0 ? (this.pressed ? 0.04 : 0.08) : 0.1, 14, dt);
  }
  reset() {
    this.pressed = false;
    this.weight = 0;
  }
}

/** Portail en planches de la grange : se relève quand il s'ouvre. */
export class Gate {
  constructor(game, { x, z, width, height }) {
    this.game = game;
    this.open = false;
    this.anim = 0;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const planks = Math.floor(width / 0.42);
    for (let i = 0; i < planks; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.26, height, 0.12), game.mats.woodDark);
      p.position.set(-width / 2 + 0.21 + i * (width / planks), height / 2, 0);
      p.castShadow = true;
      g.add(p);
    }
    for (const y of [0.6, height - 0.6]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(width, 0.2, 0.16), game.mats.woodDark);
      bar.position.set(0, y, 0.05);
      g.add(bar);
    }
    const diag = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(width, height - 1.2), 0.18, 0.14), game.mats.woodDark);
    diag.position.set(0, height / 2, 0.07);
    diag.rotation.z = Math.atan2(height - 1.2, width);
    g.add(diag);
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.2), game.mats.iron);
    lock.position.set(0, 1.4, 0.15);
    g.add(lock);
    this.group = g;
    this.height = height;
    game.scene.add(g);
    this.collider = game.physics.addBox(x - width / 2, 0, z - 0.25, x + width / 2, height, z + 0.25, { surface: 'wood' });
  }
  openGate() {
    if (this.open) return;
    this.open = true;
    this.collider.enabled = false;
  }
  update(dt) {
    this.anim = damp(this.anim, this.open ? 1 : 0, 1.6, dt);
    this.group.position.y = this.anim * (this.height + 0.3);
  }
  reset() {
    this.open = false;
    this.anim = 0;
    this.collider.enabled = true;
    this.group.position.y = 0;
  }
  setOpenInstant() {
    this.open = true;
    this.anim = 1;
    this.collider.enabled = false;
  }
}

/** Le Grand Sapin de Saint-Grelottin. */
export class GrandSapin {
  constructor(game, x, z) {
    this.game = game;
    this.center = new THREE.Vector3(x, 0, z);
    this.group = new THREE.Group();
    this.group.position.copy(this.center);
    game.scene.add(this.group);
    this.hangRadius = 6.4;
    this.tiers = [
      { y: 1.3, h: 3.4, r: 4.4 }, { y: 3.3, h: 3.1, r: 3.7 }, { y: 5.1, h: 2.9, r: 3.0 },
      { y: 6.7, h: 2.7, r: 2.35 }, { y: 8.1, h: 2.5, r: 1.7 }, { y: 9.3, h: 2.6, r: 1.05 },
    ];
    this.topY = 11.9;
    const rnd = mulberry32(77);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 2.2, 14), game.mats.bark);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    this.group.add(trunk);
    // Bac en pierre
    const planter = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.25, 0.7, 36), game.mats.stone);
    planter.position.y = 0.35;
    planter.receiveShadow = true;
    planter.castShadow = true;
    this.group.add(planter);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.85, 0.05, 36), game.mats.snow);
    soil.position.y = 0.71;
    this.group.add(soil);

    const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
    const dark = new THREE.Color(0x184d2e), light = new THREE.Color(0x2f7d47), snowC = new THREE.Color(0xf2f7ff);
    for (const t of this.tiers) {
      const geo = new THREE.ConeGeometry(t.r, t.h, 30, 4, false);
      const pos = geo.attributes.position;
      const colors = [];
      for (let i = 0; i < pos.count; i++) {
        let vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
        const f = (vy + t.h / 2) / t.h;
        const ang = Math.atan2(vz, vx);
        if (f < 0.01) {
          vy -= Math.abs(Math.sin(ang * 7.5)) * 0.35;
          const k = 1 + Math.sin(ang * 15) * 0.05;
          vx *= k;
          vz *= k;
        } else if (f < 0.99) {
          const k = 1 + (rnd() - 0.5) * 0.08;
          vx *= k;
          vz *= k;
        }
        pos.setXYZ(i, vx, vy, vz);
        const c = dark.clone().lerp(light, f * 0.8);
        if (f < 0.3 && Math.sin(ang * 7.5) > 0.2) c.lerp(snowC, 0.75 - f * 2);
        if (f > 0.85) c.lerp(snowC, 0.5);
        colors.push(c.r, c.g, c.b);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, treeMat);
      m.position.y = t.y + t.h / 2;
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
    }

    // Étoile au sommet (éteinte au départ)
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const r = i % 2 === 0 ? 0.85 : 0.38;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    const starGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 });
    starGeo.center();
    this.starMat = new THREE.MeshStandardMaterial({ color: 0xffd34d, metalness: 0.7, roughness: 0.3, emissive: 0xffb300, emissiveIntensity: 0 });
    this.star = new THREE.Mesh(starGeo, this.starMat);
    this.star.position.y = this.topY + 1.9;
    this.star.visible = false;
    this.group.add(this.star);
    // Pointe métallique (support pour la boule de cime)
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 8), game.mats.goldTrim);
    spike.position.y = this.topY - 0.2;
    this.group.add(spike);

    // Guirlande lumineuse en spirale
    const N = 170;
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), N);
    this.bulbColors = [];
    const palette = [0xff3b3b, 0xffd23f, 0x3bd16f, 0x3b8bff, 0xff7be5, 0xffffff];
    const dummy = new THREE.Object3D();
    this.bulbOrder = [];
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const y = 1.9 + t * (this.topY - 2.4);
      const ang = t * Math.PI * 2 * 7;
      const r = this.radiusAt(y) + 0.08;
      dummy.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      dummy.updateMatrix();
      this.bulbs.setMatrixAt(i, dummy.matrix);
      this.bulbColors.push(new THREE.Color(palette[i % palette.length]));
      this.bulbs.setColorAt(i, new THREE.Color(0.06, 0.06, 0.07));
    }
    this.bulbs.instanceMatrix.needsUpdate = true;
    this.bulbs.instanceColor.needsUpdate = true;
    this.group.add(this.bulbs);
    this.lit = 0;

    this.light = new THREE.PointLight(0xffc477, 0, 30, 1.6);
    this.light.position.set(0, 6, 0);
    this.group.add(this.light);

    // Emplacements pour les boules accrochées
    this.slots = [];
    let k = 0;
    this.tiers.forEach((t, ti) => {
      const n = Math.max(5, Math.round(t.r * 3.2));
      for (let i = 0; i < n; i++) {
        const f = 0.12 + ((i * 0.37) % 0.4);
        const y = t.y + f * t.h - 0.25;
        const ang = (i / n) * Math.PI * 2 + ti * 0.7;
        const r = t.r * (1 - f) + 0.12;
        this.slots.push({ pos: new THREE.Vector3(x + Math.cos(ang) * r, y, z + Math.sin(ang) * r), used: false, order: k++ });
      }
    });
    // ordre d'accrochage mélangé mais déterministe, en commençant par le bas (plus visible)
    for (const s of this.slots) s.key = s.pos.y + (rnd() - 0.5) * 3;
    this.slots.sort((a, b) => a.key - b.key);
  }

  radiusAt(y) {
    let best = 0.2;
    for (const t of this.tiers) {
      if (y >= t.y && y <= t.y + t.h) best = Math.max(best, t.r * (1 - (y - t.y) / t.h));
    }
    return best;
  }

  /** Renvoie la position d'un emplacement libre (le plus proche du lanceur si possible). */
  takeSlot(from) {
    const free = this.slots.filter((s) => !s.used);
    if (!free.length) return null;
    let pick = free[0];
    if (from) {
      // parmi les 6 prochains emplacements, on choisit le plus proche
      let bestD = Infinity;
      for (const s of free.slice(0, 6)) {
        const d = s.pos.distanceToSquared(from);
        if (d < bestD) { bestD = d; pick = s; }
      }
    }
    pick.used = true;
    return pick.pos;
  }

  inHangZone(p, margin = 0) {
    const dx = p.x - this.center.x, dz = p.z - this.center.z;
    return dx * dx + dz * dz < (this.hangRadius + margin) ** 2;
  }

  /** Une boule lancée qui touche le feuillage s'y accroche. */
  catchesThrown(p) {
    const dx = p.x - this.center.x, dz = p.z - this.center.z;
    const d = Math.hypot(dx, dz);
    if (p.y < 0.9 || p.y > this.topY) return false;
    return d < Math.max(this.radiusAt(p.y) + 0.6, p.y < 3.6 ? 3.75 : 2.0);
  }

  setLit(v) {
    this.lit = v;
    const n = this.bulbs.count;
    const on = Math.floor(v * n);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      if (i < on) c.copy(this.bulbColors[i]).multiplyScalar(3.2);
      else c.setRGB(0.06, 0.06, 0.07);
      this.bulbs.setColorAt(i, c);
    }
    this.bulbs.instanceColor.needsUpdate = true;
    this.star.visible = v > 0.98;
    this.starMat.emissiveIntensity = v > 0.98 ? 3.5 : 0;
    this.light.intensity = v * 70;
  }

  update(dt, time) {
    if (this.lit >= 1) {
      // scintillement
      if (Math.floor(time * 6) !== this._tw) {
        this._tw = Math.floor(time * 6);
        const c = new THREE.Color();
        for (let i = 0; i < this.bulbs.count; i++) {
          const flick = 0.55 + 0.45 * Math.abs(Math.sin(i * 1.7 + time * 2.3));
          c.copy(this.bulbColors[i]).multiplyScalar(3.2 * flick);
          this.bulbs.setColorAt(i, c);
        }
        this.bulbs.instanceColor.needsUpdate = true;
      }
      this.star.rotation.y += dt * 0.8;
    }
  }

  reset() {
    for (const s of this.slots) s.used = false;
    this.setLit(0);
  }
}


/** Mur de glace : ne cède qu'à une explosion. */
export class IceWall {
  constructor(game, { minX, maxX, minZ, maxZ, height }) {
    this.game = game;
    this.box = { minX, maxX, minZ, maxZ, height };
    this.broken = false;
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0xbfe8ff, emissive: 0x16466e, emissiveIntensity: 0.35, roughness: 0.04, metalness: 0.1,
      transparent: true, opacity: 0.78, envMap: game.envMap, envMapIntensity: 1.6,
    });
    const w = maxX - minX, d = maxZ - minZ;
    // blocs irréguliers
    const rnd = mulberry32(99);
    for (let i = 0; i < 9; i++) {
      const bw = w * (0.8 + rnd() * 0.3), bh = height / 3 + rnd() * 0.3, bd = d / 3 + 0.2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      b.position.set((minX + maxX) / 2 + (rnd() - 0.5) * 0.15, (Math.floor(i / 3) + 0.5) * (height / 3), minZ + ((i % 3) + 0.5) * (d / 3));
      b.rotation.set((rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.15, (rnd() - 0.5) * 0.1);
      b.castShadow = true;
      g.add(b);
    }
    // un poisson congelé, pour l'ambiance
    const fish = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8), new THREE.MeshStandardMaterial({ color: 0xff8a3d, roughness: 0.4 }));
    fish.scale.set(1.8, 0.8, 0.5);
    fish.position.set((minX + maxX) / 2, height * 0.55, (minZ + maxZ) / 2);
    fish.rotation.y = Math.PI / 2;
    g.add(fish);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.3, 4), fish.material);
    tail.position.set((minX + maxX) / 2, height * 0.55, (minZ + maxZ) / 2 + 0.5);
    tail.rotation.x = -Math.PI / 2;
    g.add(tail);
    this.group = g;
    game.scene.add(g);
    this.collider = game.physics.addBox(minX, 0, minZ, maxX, height, maxZ, { surface: 'ice', name: 'icewall' });
  }
  get center() {
    const b = this.box;
    return new THREE.Vector3((b.minX + b.maxX) / 2, b.height / 2, (b.minZ + b.maxZ) / 2);
  }
  distanceTo(p) {
    const b = this.box;
    const qx = clamp(p.x, b.minX, b.maxX), qy = clamp(p.y, 0, b.height), qz = clamp(p.z, b.minZ, b.maxZ);
    return Math.hypot(p.x - qx, p.y - qy, p.z - qz);
  }
  shatter() {
    this.broken = true;
    this.group.visible = false;
    this.collider.enabled = false;
  }
  reset() {
    this.broken = false;
    this.group.visible = true;
    this.collider.enabled = true;
  }
}

/** Cloche-cible du carillon de la Mairie : s'active quand une boule de confiture y reste collée. */
export class Bell {
  constructor(game, pos, index) {
    this.game = game;
    this.index = index;
    this.pos = pos.clone();
    this.active = false;
    this.stuck = null;
    this.swing = 0;
    const g = new THREE.Group();
    g.position.copy(pos);
    // Cible rouge et blanche derrière la cloche
    const rings = [[0.75, 0xffffff], [0.6, 0xd32f2f], [0.42, 0xffffff], [0.24, 0xd32f2f]];
    rings.forEach(([r, c], i) => {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.06, 28), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
      disc.rotation.x = Math.PI / 2;
      disc.position.z = 0.03 + i * 0.012;
      g.add(disc);
    });
    // Cloche
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      pts.push(new THREE.Vector2(0.08 + Math.pow(t, 1.8) * 0.36, 0.55 - t * 0.6));
    }
    this.bellPivot = new THREE.Group();
    this.bellPivot.position.set(0, 0.35, 0.32);
    g.add(this.bellPivot);
    const bellMat = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 1, roughness: 0.25, envMap: game.envMap, emissive: 0x000000 });
    this.bellMat = bellMat;
    const bell = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), bellMat);
    bell.position.y = -0.55;
    bell.castShadow = true;
    this.bellPivot.add(bell);
    const clap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), game.mats.iron);
    clap.position.y = -0.62;
    this.bellPivot.add(clap);
    this.group = g;
    game.scene.add(g);
    this.collider = game.physics.addBox(pos.x - 0.8, pos.y - 0.85, pos.z - 0.1, pos.x + 0.8, pos.y + 0.85, pos.z + 0.45, { noChar: true, noCam: true, bell: this, name: 'bell' });
  }
  ring() {
    this.swing = 1;
  }
  update(dt, time) {
    this.swing = Math.max(0, this.swing - dt * 0.4);
    this.bellPivot.rotation.z = Math.sin(time * 9) * 0.5 * this.swing;
    this.bellMat.emissive.setRGB(this.active ? 0.5 : 0, this.active ? 0.35 : 0, 0);
  }
  reset() {
    this.active = false;
    this.stuck = null;
    this.swing = 0;
  }
}

/** Fusible mural de la remise. */
export class FuseSwitch {
  constructor(game, pos, rotY, index) {
    this.game = game;
    this.index = index;
    this.pos = pos.clone();
    this.on = false;
    const g = new THREE.Group();
    g.position.copy(pos);
    g.rotation.y = rotY;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.2), new THREE.MeshStandardMaterial({ color: 0x8a9099, metalness: 0.5, roughness: 0.5 }));
    g.add(box);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.15), new THREE.MeshStandardMaterial({ color: 0xffd34d, roughness: 0.6 }));
    sign.position.set(0, 0.28, 0.105);
    g.add(sign);
    this.handle = new THREE.Group();
    this.handle.position.set(0, -0.05, 0.12);
    g.add(this.handle);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.08), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4 }));
    h.position.y = 0.12;
    this.handle.add(h);
    this.lampMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff2a1a, emissiveIntensity: 2 });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), this.lampMat);
    lamp.position.set(0.2, -0.3, 0.12);
    g.add(lamp);
    this.group = g;
    game.scene.add(g);
  }
  flip() {
    this.on = true;
  }
  update(dt) {
    this.handle.rotation.x = damp(this.handle.rotation.x, this.on ? Math.PI : 0, 10, dt);
    this.lampMat.emissive.setHex(this.on ? 0x2aff4a : 0xff2a1a);
  }
  reset() {
    this.on = false;
  }
}

/** Nain de jardin volé à Mémé Ginette (objet caché). */
export class Gnome {
  constructor(game, id, pos, rotY = 0) {
    this.game = game;
    this.id = id;
    this.pos = pos.clone();
    this.found = false;
    const g = new THREE.Group();
    g.position.copy(pos);
    g.rotation.y = rotY;
    const S = (c, rough = 0.6) => new THREE.MeshStandardMaterial({ color: c, roughness: rough });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.38, 12), S(0x1e5fb4));
    body.position.y = 0.19;
    g.add(body);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 12), S(0x3b2a1a));
    belt.position.y = 0.22;
    g.add(belt);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), S(0xf2c4a2));
    head.position.y = 0.48;
    g.add(head);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), S(0xe8655a));
    nose.position.set(0, 0.47, 0.13);
    g.add(nose);
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 10), S(0xffffff, 0.9));
    beard.rotation.x = Math.PI;
    beard.position.set(0, 0.36, 0.07);
    g.add(beard);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 12), S(0xd32f2f));
    hat.position.y = 0.68;
    hat.rotation.z = 0.15;
    g.add(hat);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.group = g;
    game.scene.add(g);
    this.halo = glowSprite(0x9fe0ff, 1.4);
    this.halo.position.set(pos.x, pos.y + 0.4, pos.z);
    this.halo.material.opacity = 0.3;
    game.scene.add(this.halo);
  }
  collect() {
    this.found = true;
    this.group.visible = false;
    this.halo.visible = false;
  }
  update(dt, time) {
    if (this.found) return;
    this.halo.material.opacity = 0.18 + Math.sin(time * 2.5 + this.pos.x) * 0.1;
  }
  reset() {
    this.found = false;
    this.group.visible = true;
    this.halo.visible = true;
  }
}

export { easeOutCubic };

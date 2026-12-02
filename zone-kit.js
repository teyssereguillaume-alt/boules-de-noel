// Boîte à outils commune aux zones de l'étape 3 : coordonnées locales, décors, colliders,
// textures procédurales (béton, briques, bandes de sécurité, tapis), PNJ et petits mécanismes.
import * as THREE from 'three';
import { signTexture, softDot } from './textures.js';
import { damp } from './utils.js';

const texCache = new Map();
function canvasTex(key, w, h, draw, rep = [1, 1]) {
  if (!texCache.has(key)) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    texCache.set(key, t);
  }
  const t = texCache.get(key).clone();
  t.repeat.set(rep[0], rep[1]);
  t.needsUpdate = true;
  return t;
}

export function concreteTex(rep) {
  return canvasTex('concrete', 256, 256, (g, w, h) => {
    g.fillStyle = '#8e8a86';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const v = 120 + Math.random() * 40;
      g.fillStyle = `rgba(${v},${v - 4},${v - 8},0.35)`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    g.strokeStyle = 'rgba(40,36,34,0.35)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, w - 2, h - 2);
    g.fillStyle = 'rgba(60,40,20,0.12)';
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 30, 0, Math.PI * 2);
      g.fill();
    }
  }, rep);
}

export function brickTex(rep) {
  return canvasTex('brick', 256, 256, (g, w, h) => {
    g.fillStyle = '#5a3a32';
    g.fillRect(0, 0, w, h);
    const bh = 32, bw = 64;
    for (let r = 0; r < h / bh; r++) {
      for (let c = -1; c < w / bw + 1; c++) {
        const x = c * bw + (r % 2 ? bw / 2 : 0);
        const v = Math.random() * 30;
        g.fillStyle = `rgb(${150 + v},${70 + v * 0.5},${55 + v * 0.4})`;
        g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
      }
    }
  }, rep);
}

export function hazardTex(rep) {
  return canvasTex('hazard', 128, 128, (g, w, h) => {
    g.fillStyle = '#ffc400';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1b1b';
    for (let i = -2; i < 6; i++) {
      g.beginPath();
      g.moveTo(i * 32, 0);
      g.lineTo(i * 32 + 16, 0);
      g.lineTo(i * 32 + 16 + h, h);
      g.lineTo(i * 32 + h, h);
      g.fill();
    }
  }, rep);
}

export function beltTex(rep) {
  return canvasTex('belt', 128, 64, (g, w, h) => {
    g.fillStyle = '#2b2b2f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#3d3d44';
    for (let i = 0; i < 8; i++) g.fillRect(i * 16 + 2, 0, 6, h);
    g.fillStyle = 'rgba(255,200,0,0.55)';
    g.beginPath();
    g.moveTo(80, h / 2 - 12);
    g.lineTo(100, h / 2);
    g.lineTo(80, h / 2 + 12);
    g.fill();
  }, rep);
}

export function rockTex(rep) {
  return canvasTex('rock', 256, 256, (g, w, h) => {
    g.fillStyle = '#6b6f80';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      const v = 80 + Math.random() * 70;
      g.fillStyle = `rgba(${v},${v + 4},${v + 18},0.5)`;
      const s = 2 + Math.random() * 10;
      g.fillRect(Math.random() * w, Math.random() * h, s, s * 0.6);
    }
  }, rep);
}

export function cartonTex() {
  return canvasTex('carton', 128, 128, (g, w, h) => {
    g.fillStyle = '#b98a55';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d8b07a';
    g.fillRect(0, h / 2 - 8, w, 16);
    g.strokeStyle = '#7a5530';
    g.lineWidth = 3;
    g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = '#3e2a14';
    g.font = 'bold 18px sans-serif';
    g.fillText('FRAGILE', 24, 36);
    g.font = '13px sans-serif';
    g.fillText('↑ HAUT ↑', 36, 100);
  });
}

/** Aide à construire une zone en coordonnées locales (origine O). */
export class ZoneKit {
  constructor(game, O, group) {
    this.game = game;
    this.O = O;
    this.group = group;
    this.physics = game.physics;
    this.M = game.world.M;
  }

  V(x, y, z) {
    return new THREE.Vector3(this.O.x + x, y, this.O.z + z);
  }

  add(obj, parent = this.group) {
    parent.add(obj);
    return obj;
  }

  mesh(geo, mat, x, y, z, { cast = true, recv = true, parent = this.group, rotY = 0 } = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(this.O.x + x, y, this.O.z + z);
    if (parent !== this.group) m.position.set(x, y, z);
    m.rotation.y = rotY;
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  /** Boîte visuelle centrée (w, h, d) ; y = bas de la boîte. */
  box(w, h, d, mat, x, y, z, opts = {}) {
    return this.mesh(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z, opts);
  }

  /** Collider en coordonnées locales. */
  solid(x0, y0, z0, x1, y1, z1, opts = {}) {
    return this.physics.addBox(this.O.x + Math.min(x0, x1), y0, this.O.z + Math.min(z0, z1), this.O.x + Math.max(x0, x1), y1, this.O.z + Math.max(z0, z1), opts);
  }

  /** Bloc visible + collider (x0..x1, y0..y1, z0..z1). */
  block(x0, y0, z0, x1, y1, z1, mat, opts = {}) {
    const w = Math.abs(x1 - x0), h = y1 - y0, d = Math.abs(z1 - z0);
    const m = this.box(w, h, d, mat, (x0 + x1) / 2, y0, (z0 + z1) / 2, opts);
    const c = this.solid(x0, y0, z0, x1, y1, z1, opts);
    return { mesh: m, collider: c };
  }

  cyl(x, z, r, y0, y1, opts = {}) {
    return this.physics.addCylinder(this.O.x + x, this.O.z + z, r, y0, y1, opts);
  }

  /** Rampe montante le long de -z (de z0 à z1 < z0), de y0 à y1. */
  ramp(x0, x1, z0, z1, y0, y1, opts = {}) {
    const k = (y1 - y0) / (z0 - z1);
    const ox = this.O.x, oz = this.O.z;
    const c = this.physics.addBox(ox + x0, y0 - 6, oz + z1, ox + x1, Math.max(y0, y1), oz + z0, { noCam: true, ...opts });
    c.top = (x, z) => y0 + (oz + z0 - z) * k;
    c.grad = () => ({ gx: 0, gz: -k });
    c.slope = Math.abs(k);
    return c;
  }

  sign(lines, w, h, x, y, z, rotY = 0, opts = {}) {
    const tex = signTexture(lines, { w: 1024, h: Math.round((1024 * h) / w), ...opts });
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, side: THREE.DoubleSide, ...(opts.glow ? { emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: opts.glow } : {}) });
    const m = this.mesh(new THREE.PlaneGeometry(w, h), mat, x, y, z, { cast: false, rotY });
    return m;
  }

  glow(color, scale, x, y, z, opacity = 0.6) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity }));
    s.scale.setScalar(scale);
    s.position.set(this.O.x + x, y, this.O.z + z);
    this.group.add(s);
    return s;
  }

  light(color, intensity, dist, x, y, z) {
    const l = new THREE.PointLight(color, intensity, dist, 1.6);
    l.position.set(this.O.x + x, y, this.O.z + z);
    this.group.add(l);
    return l;
  }

  /** Crée un PNJ compatible avec le reste du jeu (bulles, dialogues, « Parler à… »). */
  npc(id, rig, x, y, z, facing, extra = {}) {
    rig.root.position.set(this.O.x + x, y, this.O.z + z);
    rig.root.rotation.y = facing;
    this.group.add(rig.root);
    const npc = {
      id, rig, root: rig.root, pos: new THREE.Vector3(this.O.x + x, y, this.O.z + z), facing, baseFacing: facing,
      height: extra.height || 1.8, talkRadius: extra.talkRadius || 2.6, pose: extra.pose, zoneNpc: true, ...extra,
    };
    if (!extra.noCollider) this.cyl(x, z, extra.r || 0.55, y, y + npc.height, { noCam: true, name: 'npc' });
    return npc;
  }
}

/** Petit levier générique (mêmes visuels que celui de la grange), à une hauteur quelconque. */
export class SimpleLever {
  constructor(game, pos, rotY, parent) {
    this.pos = pos.clone();
    this.pulled = false;
    this.angle = -0.7;
    const g = new THREE.Group();
    g.position.copy(pos);
    g.rotation.y = rotY;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.45), game.mats.iron);
    base.position.y = 0.15;
    g.add(base);
    this.pivot = new THREE.Group();
    this.pivot.position.y = 0.3;
    g.add(this.pivot);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 8), game.mats.iron);
    stick.position.y = 0.5;
    this.pivot.add(stick);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.3 }));
    knob.position.y = 1.0;
    this.pivot.add(knob);
    parent.add(g);
    this.group = g;
  }
  update(dt) {
    this.angle = damp(this.angle, this.pulled ? 0.7 : -0.7, 10, dt);
    this.pivot.rotation.x = this.angle;
  }
}

/** Gros bouton champignon : reste « actif » quelques instants après l'appui. */
export class MushroomButton {
  constructor(game, pos, parent, { hold = 1.6, wall = false, rotY = 0 } = {}) {
    this.pos = pos.clone();
    this.hold = hold;
    this.activeT = 0;
    this.locked = false;
    const g = new THREE.Group();
    g.position.copy(pos);
    g.rotation.y = rotY;
    if (!wall) {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 1.0, 12), new THREE.MeshStandardMaterial({ color: 0xffc400, roughness: 0.5 }));
      ped.position.y = -0.55;
      g.add(ped);
    } else {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.12), new THREE.MeshStandardMaterial({ color: 0xffc400, roughness: 0.5 }));
      plate.position.z = -0.12;
      g.add(plate);
    }
    this.mat = new THREE.MeshStandardMaterial({ color: 0xd50000, emissive: 0x550000, emissiveIntensity: 1, roughness: 0.3 });
    this.cap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), this.mat);
    if (wall) this.cap.rotation.x = Math.PI / 2;
    g.add(this.cap);
    parent.add(g);
    this.group = g;
  }
  press() {
    this.activeT = this.hold;
  }
  get active() {
    return this.locked || this.activeT > 0;
  }
  update(dt) {
    if (this.activeT > 0) this.activeT -= dt;
    const on = this.active;
    this.mat.color.setHex(on ? 0x00c853 : 0xd50000);
    this.mat.emissive.setHex(on ? 0x00ff66 : 0x550000);
    this.mat.emissiveIntensity = on ? 1.8 : 0.8 + Math.sin(performance.now() / 300) * 0.3;
    this.cap.scale.y = on ? 0.55 : 1;
  }
  reset() {
    this.activeT = 0;
    this.locked = false;
  }
}

/** Marque un objet (et ses enfants) comme animé : il ne sera pas fusionné avec le décor. */
export function keepAll(...objs) {
  for (const o of objs) if (o) o.traverse((c) => { c.userData.keep = true; });
}

/** Distance horizontale entre un lutin et un point. */
export const hdist = (p, v) => Math.hypot(p.pos.x - v.x, p.pos.z - v.z);

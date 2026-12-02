// Effets visuels : neige qui tombe, particules (étincelles, poudreuse, fumée, feux d'artifice),
// empreintes de pas dans la neige.
import * as THREE from 'three';
import { softDot } from './textures.js';

const PARTICLE_VS = `
  attribute float size;
  attribute vec4 pcolor;
  varying vec4 vColor;
  uniform float uScale;
  void main() {
    vColor = pcolor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * uScale / max(0.1, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const PARTICLE_FS = `
  uniform sampler2D map;
  varying vec4 vColor;
  void main() {
    vec4 t = texture2D(map, gl_PointCoord);
    gl_FragColor = vec4(vColor.rgb, vColor.a * t.a);
    if (gl_FragColor.a < 0.01) discard;
  }
`;

class ParticleSystem {
  constructor(scene, max, blending) {
    this.max = max;
    this.count = 0;
    this.p = [];
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: softDot() }, uScale: { value: 400 } },
      vertexShader: PARTICLE_VS,
      fragmentShader: PARTICLE_FS,
      transparent: true,
      depthWrite: false,
      blending,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.geo = geo;
    scene.add(this.points);
  }

  spawn(o) {
    if (this.p.length >= this.max) this.p.shift();
    this.p.push({
      x: o.x, y: o.y, z: o.z,
      vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0,
      life: o.life || 1, age: 0,
      size0: o.size || 1, size1: o.size1 ?? (o.size || 1),
      r: o.r ?? 1, g: o.g ?? 1, b: o.b ?? 1, a: o.a ?? 1,
      grav: o.grav ?? 0, drag: o.drag ?? 0.5,
      fade: o.fade ?? 1,
    });
  }

  update(dt, scale) {
    this.mat.uniforms.uScale.value = scale;
    let n = 0;
    const alive = [];
    for (const q of this.p) {
      q.age += dt;
      if (q.age >= q.life) continue;
      q.vy -= q.grav * dt;
      const d = Math.exp(-q.drag * dt);
      q.vx *= d; q.vy *= d; q.vz *= d;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const t = q.age / q.life;
      this.pos[n * 3] = q.x; this.pos[n * 3 + 1] = q.y; this.pos[n * 3 + 2] = q.z;
      this.col[n * 4] = q.r; this.col[n * 4 + 1] = q.g; this.col[n * 4 + 2] = q.b;
      this.col[n * 4 + 3] = q.a * (q.fade ? 1 - t * t : 1);
      this.size[n] = q.size0 + (q.size1 - q.size0) * t;
      alive.push(q);
      n++;
    }
    this.p = alive;
    this.geo.setDrawRange(0, n);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.pcolor.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
  }

  clear() {
    this.p = [];
  }
}

export class Effects {
  constructor(game) {
    this.game = game;
    const scene = game.scene;
    this.add = new ParticleSystem(scene, 1500, THREE.AdditiveBlending);
    this.norm = new ParticleSystem(scene, 900, THREE.NormalBlending);
    this.smokeSources = [];
    this.fireSources = [];
    this.smokeT = 0;
    this.fireT = 0;
    this.rockets = [];
    this.flashes = [];

    // Neige qui tombe autour de la caméra
    const N = 2400;
    this.snowN = N;
    this.snowBox = { w: 56, h: 26 };
    const pos = new Float32Array(N * 3);
    this.snowPhase = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * this.snowBox.w;
      pos[i * 3 + 1] = Math.random() * this.snowBox.h;
      pos[i * 3 + 2] = (Math.random() - 0.5) * this.snowBox.w;
      this.snowPhase[i] = Math.random() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.snow = new THREE.Points(
      g,
      new THREE.PointsMaterial({ map: softDot(), size: 0.16, transparent: true, depthWrite: false, color: 0xffffff, opacity: 0.9, sizeAttenuation: true })
    );
    this.snow.frustumCulled = false;
    scene.add(this.snow);

    // Empreintes
    const FP = 180;
    this.fp = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.12, 10),
      new THREE.MeshBasicMaterial({ color: 0x8f9fbd, transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
      FP
    );
    this.fp.frustumCulled = false;
    this.fpData = [];
    this.fpIdx = 0;
    const dummy = new THREE.Object3D();
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    for (let i = 0; i < FP; i++) {
      this.fp.setMatrixAt(i, dummy.matrix);
      this.fpData.push({ x: 0, z: 0, rot: 0, age: 999, sx: 1 });
    }
    scene.add(this.fp);
    this._dummy = dummy;
  }

  footprint(x, z, rot, big, y = 0) {
    const d = this.fpData[this.fpIdx];
    d.x = x; d.z = z; d.y = y; d.rot = rot; d.age = 0; d.sx = big ? 1.3 : 1;
    this.fpIdx = (this.fpIdx + 1) % this.fpData.length;
  }

  sparkleBurst(p, color = 0xffd34d, count = 26, speed = 4) {
    const c = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI - Math.PI / 2;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.add.spawn({
        x: p.x, y: p.y, z: p.z,
        vx: Math.cos(a) * Math.cos(b) * s, vy: Math.sin(b) * s + 1.5, vz: Math.sin(a) * Math.cos(b) * s,
        life: 0.6 + Math.random() * 0.5, size: 0.35, size1: 0.05, r: c.r * 2, g: c.g * 2, b: c.b * 2, grav: 4, drag: 2,
      });
    }
  }

  snowPuff(p, count = 12, strength = 1) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (1 + Math.random() * 2.5) * strength;
      this.norm.spawn({
        x: p.x + Math.cos(a) * 0.2, y: p.y + 0.1, z: p.z + Math.sin(a) * 0.2,
        vx: Math.cos(a) * s, vy: 0.8 + Math.random() * 1.6 * strength, vz: Math.sin(a) * s,
        life: 0.5 + Math.random() * 0.5, size: 0.35, size1: 0.9, r: 0.95, g: 0.97, b: 1, a: 0.85, grav: 3, drag: 3,
      });
    }
  }

  dust(p, count = 6) {
    for (let i = 0; i < count; i++) {
      this.norm.spawn({
        x: p.x + (Math.random() - 0.5) * 0.4, y: p.y + 0.05, z: p.z + (Math.random() - 0.5) * 0.4,
        vx: (Math.random() - 0.5) * 0.8, vy: 0.4 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.8,
        life: 0.45, size: 0.25, size1: 0.6, r: 0.95, g: 0.97, b: 1, a: 0.6, grav: 1, drag: 2,
      });
    }
  }

  addSmokeSource(p) {
    this.smokeSources.push(p.clone());
  }

  addFireSource(p) {
    this.fireSources.push(p.clone());
  }

  /** Explosion de pétard : éclair, onde de choc, étincelles, fumée et neige soulevée. */
  explosion(p) {
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xffd08a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    flash.position.copy(p);
    flash.scale.setScalar(0.5);
    this.game.scene.add(flash);
    this.flashes.push({ obj: flash, t: 0, life: 0.45, grow: 9, kind: 'flash' });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 6, 32), new THREE.MeshBasicMaterial({ color: 0xffe0b0, transparent: true, opacity: 0.8, depthWrite: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(p.x, Math.max(0.15, p.y - 0.2), p.z);
    this.game.scene.add(ring);
    this.flashes.push({ obj: ring, t: 0, life: 0.5, grow: 4.5, kind: 'ring' });
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1);
      const sp = 6 + Math.random() * 8;
      this.add.spawn({
        x: p.x, y: p.y, z: p.z,
        vx: Math.sin(b) * Math.cos(a) * sp, vy: Math.abs(Math.cos(b)) * sp * 0.8 + 2, vz: Math.sin(b) * Math.sin(a) * sp,
        life: 0.5 + Math.random() * 0.5, size: 0.4, size1: 0.05, r: 3, g: 1.6, b: 0.4, grav: 9, drag: 2.2,
      });
    }
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1 + Math.random() * 3;
      this.norm.spawn({
        x: p.x + (Math.random() - 0.5), y: p.y + Math.random() * 0.6, z: p.z + (Math.random() - 0.5),
        vx: Math.cos(a) * sp, vy: 1.5 + Math.random() * 2.5, vz: Math.sin(a) * sp,
        life: 1.6 + Math.random(), size: 1.0, size1: 3.2, r: 0.22, g: 0.2, b: 0.22, a: 0.65, drag: 1.2,
      });
    }
    this.snowPuff(new THREE.Vector3(p.x, 0, p.z), 30, 2.2);
  }

  /** Le mur de glace vole en éclats. */
  iceShatter(c, box) {
    for (let i = 0; i < 120; i++) {
      const x = box.minX + Math.random() * (box.maxX - box.minX);
      const z = box.minZ + Math.random() * (box.maxZ - box.minZ);
      const y = Math.random() * box.height;
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 7;
      this.norm.spawn({
        x, y, z, vx: Math.cos(a) * sp, vy: 2 + Math.random() * 6, vz: Math.sin(a) * sp,
        life: 1.2 + Math.random() * 0.8, size: 0.45, size1: 0.25, r: 0.75, g: 0.92, b: 1, a: 0.9, grav: 14, drag: 0.6,
      });
    }
    this.sparkleBurst(c, 0xbfe8ff, 50, 6);
  }

  jamSplash(p) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1 + Math.random() * 2.5;
      this.norm.spawn({
        x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * sp, vy: 1 + Math.random() * 2, vz: Math.sin(a) * sp,
        life: 0.6, size: 0.22, size1: 0.12, r: 0.35, g: 0.05, b: 0.42, a: 0.95, grav: 12, drag: 1,
      });
    }
  }

  /** Paillettes colorées autour de la boule à facettes. */
  disco(p) {
    const c = new THREE.Color().setHSL(Math.random(), 0.9, 0.6);
    const a = Math.random() * Math.PI * 2;
    this.add.spawn({
      x: p.x + Math.cos(a) * 0.4, y: p.y + (Math.random() - 0.5) * 0.4, z: p.z + Math.sin(a) * 0.4,
      vx: Math.cos(a) * 1.5, vy: (Math.random() - 0.3) * 1.2, vz: Math.sin(a) * 1.5,
      life: 0.7, size: 0.22, size1: 0.02, r: c.r * 2, g: c.g * 2, b: c.b * 2, drag: 1.5,
    });
  }

  firework(p, color) {
    this.rockets.push({ x: p.x, y: p.y, z: p.z, vy: 18 + Math.random() * 5, vx: (Math.random() - 0.5) * 3, vz: (Math.random() - 0.5) * 3, t: 0, fuse: 0.9 + Math.random() * 0.4, color: new THREE.Color(color) });
  }

  update(dt, camera, target, viewportHeight) {
    const scale = viewportHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
    this.add.update(dt, scale);
    this.norm.update(dt, scale);

    // Neige
    const pos = this.snow.geometry.attributes.position.array;
    const W = this.snowBox.w, H = this.snowBox.h;
    const cx = target.x, cz = target.z;
    const t = performance.now() / 1000;
    for (let i = 0; i < this.snowN; i++) {
      const k = i * 3;
      pos[k + 1] -= dt * (1.1 + (i % 7) * 0.12);
      pos[k] += Math.sin(t * 0.7 + this.snowPhase[i]) * dt * 0.35;
      pos[k + 2] += Math.cos(t * 0.5 + this.snowPhase[i]) * dt * 0.25;
      const base = Math.max(0, target.y - 9);
      if (pos[k + 1] < base) pos[k + 1] += H;
      else if (pos[k + 1] > base + H) pos[k + 1] -= H;
      let dx = pos[k] - cx, dz = pos[k + 2] - cz;
      if (dx > W / 2) pos[k] -= W; else if (dx < -W / 2) pos[k] += W;
      if (dz > W / 2) pos[k + 2] -= W; else if (dz < -W / 2) pos[k + 2] += W;
    }
    this.snow.geometry.attributes.position.needsUpdate = true;

    // Fumée des cheminées
    this.smokeT += dt;
    if (this.smokeT > 0.22) {
      this.smokeT = 0;
      for (const s of this.smokeSources) {
        this.norm.spawn({
          x: s.x + (Math.random() - 0.5) * 0.2, y: s.y, z: s.z + (Math.random() - 0.5) * 0.2,
          vx: 0.3 + Math.random() * 0.3, vy: 1.1 + Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.3,
          life: 3.5, size: 0.7, size1: 2.6, r: 0.78, g: 0.8, b: 0.88, a: 0.35, drag: 0.3,
        });
      }
    }

    // Flammes des braseros
    this.fireT += dt;
    if (this.fireT > 0.05) {
      this.fireT = 0;
      for (const f of this.fireSources) {
        this.add.spawn({
          x: f.x + (Math.random() - 0.5) * 0.4, y: f.y, z: f.z + (Math.random() - 0.5) * 0.4,
          vx: (Math.random() - 0.5) * 0.3, vy: 1.4 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 0.3,
          life: 0.6 + Math.random() * 0.3, size: 0.6, size1: 0.1, r: 2.6, g: 1.0 + Math.random() * 0.5, b: 0.15, drag: 0.5,
        });
      }
    }
    // Éclairs et ondes de choc
    this.flashes = this.flashes.filter((f) => {
      f.t += dt;
      const k = f.t / f.life;
      if (k >= 1) {
        f.obj.parent && f.obj.parent.remove(f.obj);
        f.obj.material.dispose();
        if (f.obj.geometry) f.obj.geometry.dispose();
        return false;
      }
      const s = 0.5 + f.grow * Math.sqrt(k);
      if (f.kind === 'ring') f.obj.scale.set(s, s, 1);
      else f.obj.scale.setScalar(s);
      f.obj.material.opacity = 1 - k;
      return true;
    });

    // Feux d'artifice
    for (const r of this.rockets) {
      r.t += dt;
      r.vy -= 9 * dt;
      r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt;
      this.add.spawn({ x: r.x, y: r.y, z: r.z, vy: -1, life: 0.35, size: 0.3, size1: 0.05, r: 1.5, g: 1.1, b: 0.6 });
      if (r.t > r.fuse) {
        r.dead = true;
        const n = 90;
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1);
          const s = 7 + Math.random() * 2;
          this.add.spawn({
            x: r.x, y: r.y, z: r.z,
            vx: Math.sin(b) * Math.cos(a) * s, vy: Math.cos(b) * s, vz: Math.sin(b) * Math.sin(a) * s,
            life: 1.4 + Math.random() * 0.6, size: 0.55, size1: 0.1,
            r: r.color.r * 3, g: r.color.g * 3, b: r.color.b * 3, grav: 4, drag: 1.4,
          });
        }
        this.game.audio.play('firework');
      }
    }
    this.rockets = this.rockets.filter((r) => !r.dead);

    // Empreintes : elles se comblent doucement de neige
    const d = this._dummy;
    for (let i = 0; i < this.fpData.length; i++) {
      const f = this.fpData[i];
      if (f.age > 30) continue;
      f.age += dt;
      const s = Math.max(0, 1 - f.age / 14);
      d.position.set(f.x, (f.y || 0) + 0.015, f.z);
      d.rotation.set(-Math.PI / 2, 0, f.rot);
      d.scale.set(0.75 * f.sx * s, 1.25 * f.sx * s, 1);
      d.updateMatrix();
      this.fp.setMatrixAt(i, d.matrix);
    }
    this.fp.instanceMatrix.needsUpdate = true;
  }

  clear() {
    this.add.clear();
    this.norm.clear();
    this.rockets = [];
    for (const f of this.flashes) f.obj.parent && f.obj.parent.remove(f.obj);
    this.flashes = [];
    for (const f of this.fpData) f.age = 999;
    const d = this._dummy;
    d.scale.setScalar(0);
    d.updateMatrix();
    for (let i = 0; i < this.fpData.length; i++) this.fp.setMatrixAt(i, d.matrix);
    this.fp.instanceMatrix.needsUpdate = true;
  }
}

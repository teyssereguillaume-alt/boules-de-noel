// Caméra troisième personne partagée : suit les deux lutins, se place derrière eux,
// adapte son zoom à leur écartement, évite les obstacles et gère les plans cinématiques.
import * as THREE from 'three';
import { clamp, damp, dampAngle, wrapAngle, easeInOutCubic } from './utils.js';

const _v = new THREE.Vector3();

export class SharedCamera {
  constructor(camera, game) {
    this.camera = camera;
    this.game = game;
    this.yaw = 0; // 0 = caméra au sud des joueurs, regard vers le nord (-Z)
    this.pitch = 0.36;
    this.dist = 11;
    this.target = new THREE.Vector3(0, 1, 30);
    this.look = new THREE.Vector3();
    this.camPos = new THREE.Vector3(0, 6, 42);
    this.shot = null;
    this.shotBlend = 3;
    this.auto = true;
    this.shake = 0;
    this.time = 0;
    this.lastSep = 0;
    this.steadyT = 0;
    this.baseFov = camera.fov;
    this.focus = null; // null = les deux lutins ; [p] = un seul (écran scindé, en ligne)
    this.pitchOffset = 0; // réglé à la souris
    this.mouseT = 0; // la souris a bougé récemment : pas de rotation automatique
  }

  /** Rotation à la souris (dx, dy en pixels). */
  addMouse(dx, dy, sens = 1, invertY = false) {
    if (!dx && !dy) return;
    const k = 0.0032 * sens;
    this.yaw -= dx * k;
    this.pitchOffset = clamp(this.pitchOffset + (invertY ? -dy : dy) * k * 0.8, -0.3, 0.75);
    this.mouseT = 1.6;
  }

  get followed() {
    return this.focus || this.game.players;
  }

  /** Plan fixe ou animé ({ pos, look } ou { fn(t) }) ; null pour revenir au jeu. */
  setShot(shot, blend = 3) {
    if (!shot && this.shot) {
      // retour en douceur vers la caméra de jeu
      this.ret = { pos: this.camera.position.clone(), look: this.look.clone(), t: 0 };
    }
    this.shot = shot;
    this.shotBlend = blend;
    this.shotT = 0;
  }

  /** Recale immédiatement la caméra derrière les joueurs. */
  snapBehind(yaw = this.yaw) {
    this.yaw = yaw;
    const f = this.followed;
    const a = f[0], b = f[f.length - 1];
    this.target.set((a.pos.x + b.pos.x) / 2, (a.pos.y + b.pos.y) / 2 + 1.1, (a.pos.z + b.pos.z) / 2);
    this.pitch = 0.36;
    this.dist = 11;
    this._placeFromOrbit();
    this.camera.position.copy(this.camPos);
    this.look.copy(this.target);
    this.camera.lookAt(this.look);
  }

  _placeFromOrbit(pitch = this.pitch, dist = this.dist, out = this.camPos) {
    out.set(
      this.target.x + Math.sin(this.yaw) * Math.cos(pitch) * dist,
      this.target.y + Math.sin(pitch) * dist,
      this.target.z + Math.cos(this.yaw) * Math.cos(pitch) * dist
    );
    return out;
  }

  _fov(target, dt) {
    if (Math.abs(this.camera.fov - target) < 0.01) return;
    this.camera.fov = damp(this.camera.fov, target, 3, dt);
    if (Math.abs(this.camera.fov - target) < 0.05) this.camera.fov = target;
    this.camera.updateProjectionMatrix();
  }

  addShake(v) {
    this.shake = Math.max(this.shake, v);
  }

  update(dt, inputs) {
    this.time += dt;
    const cam = this.camera;
    if (this.shot) {
      this.shotT += dt;
      const s = this.shot.fn ? this.shot.fn(this.shotT) : this.shot;
      const k = 1 - Math.exp(-this.shotBlend * dt);
      this.camPos.lerp(s.pos, k);
      this.look.lerp(s.look, k);
      cam.position.copy(this.camPos);
      cam.lookAt(this.look);
      this._fov(s.fov || this.baseFov, dt);
      return;
    }
    this._fov(this.baseFov, dt);

    const f = this.followed;
    const a = f[0], b = f[f.length - 1];
    const mx = (a.pos.x + b.pos.x) / 2, mz = (a.pos.z + b.pos.z) / 2;
    const my = Math.min(a.pos.y, b.pos.y) * 0.6 + Math.max(a.pos.y, b.pos.y) * 0.4 + 1.1;
    this.target.x = damp(this.target.x, mx, 6, dt);
    this.target.z = damp(this.target.z, mz, 6, dt);
    this.target.y = damp(this.target.y, my, 3, dt);

    // Rotation manuelle (optionnelle)
    const manual = this.focus ? inputs[this.focus[0].id].cam || 0 : (inputs[1].cam || 0) + (inputs[2].cam || 0);
    if (manual) this.yaw += clamp(manual, -1, 1) * 1.9 * dt;

    if (this.mouseT > 0) this.mouseT -= dt;
    // Rotation automatique : la caméra se replace doucement derrière le groupe en mouvement
    if (this.auto && !manual && this.mouseT <= 0) {
      const vx = (a.vel.x + b.vel.x) / 2, vz = (a.vel.z + b.vel.z) / 2;
      const sp = Math.hypot(vx, vz);
      // seulement si les deux avancent à peu près dans la même direction
      const agree = a.vel.x * b.vel.x + a.vel.z * b.vel.z > 0 || Math.min(Math.hypot(a.vel.x, a.vel.z), Math.hypot(b.vel.x, b.vel.z)) < 0.5;
      if (sp > 1.6 && agree) {
        const heading = Math.atan2(-vx, -vz);
        // direction stable depuis combien de temps ?
        if (this.lastHeading !== undefined && Math.abs(wrapAngle(heading - this.lastHeading)) < 0.35 * dt * 60) this.steadyT += dt;
        else this.steadyT = 0;
        this.lastHeading = heading;
        const diff = wrapAngle(heading - this.yaw);
        const speedK = clamp((sp - 1.6) / 3, 0, 1);
        if (Math.abs(diff) < 1.3) {
          this.yaw = dampAngle(this.yaw, heading, 0.85 * speedK, dt);
        } else if (this.steadyT > 1.4) {
          // on marche vers la caméra depuis un moment : elle repasse doucement derrière le groupe
          this.yaw = dampAngle(this.yaw, heading, 0.55 * speedK, dt);
        }
      } else {
        this.steadyT = 0;
      }
    }

    // Zoom en fonction de l'écart entre les joueurs
    const sx = b.pos.x - a.pos.x, sz = b.pos.z - a.pos.z;
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const lateral = Math.abs(sx * rx + sz * rz);
    const depth = Math.abs(sx * fx + sz * fz);
    const vfov = (cam.fov * Math.PI) / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * cam.aspect);
    const vert = Math.abs(a.pos.y - b.pos.y);
    const needH = (lateral / 2 + 2.4) / Math.tan(hfov / 2) + depth * 0.55;
    const needV = (vert / 2 + depth * 0.35 + 1.8) / Math.tan(vfov / 2);
    const wantDist = clamp(Math.max(9, needH, needV), 9, 34);
    let wantPitch = clamp(0.36 + (wantDist - 9) * 0.009 + this.pitchOffset, 0.05, 1.15);

    // Évitement des obstacles : on essaie de monter la caméra, sinon on la rapproche
    let chosenPitch = wantPitch, chosenDist = wantDist;
    const tests = [0, 0.16, 0.32, 0.5];
    let found = false;
    for (const add of tests) {
      const p = Math.min(1.2, wantPitch + add);
      this._placeFromOrbit(p, wantDist, _v);
      const dx = _v.x - this.target.x, dy = _v.y - this.target.y, dz = _v.z - this.target.z;
      const len = Math.hypot(dx, dy, dz);
      const hit = this.game.physics.raycast(this.target.x, this.target.y, this.target.z, dx / len, dy / len, dz / len, len);
      if (hit >= len - 0.01) {
        chosenPitch = p;
        found = true;
        break;
      }
    }
    if (!found) {
      const p = wantPitch + 0.32;
      this._placeFromOrbit(p, wantDist, _v);
      const dx = _v.x - this.target.x, dy = _v.y - this.target.y, dz = _v.z - this.target.z;
      const len = Math.hypot(dx, dy, dz);
      const hit = this.game.physics.raycast(this.target.x, this.target.y, this.target.z, dx / len, dy / len, dz / len, len);
      chosenPitch = p;
      chosenDist = Math.max(3.5, hit - 0.6);
    }
    this.pitch = damp(this.pitch, chosenPitch, 3.2, dt);
    this.dist = damp(this.dist, chosenDist, chosenDist < this.dist ? 7 : 2.2, dt);
    this._placeFromOrbit();
    const floor = Math.max(this.game.physics.groundY, this.target.y - 6) + 0.8;
    if (this.camPos.y < floor) this.camPos.y = floor;

    // Petit tremblement (chutes, portail…)
    let ox = 0, oy = 0;
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 1.5);
      ox = (Math.random() - 0.5) * this.shake;
      oy = (Math.random() - 0.5) * this.shake;
    }
    cam.position.set(this.camPos.x + ox, this.camPos.y + oy, this.camPos.z);
    this.look.set(this.target.x, this.target.y + 0.2, this.target.z);
    if (this.ret) {
      this.ret.t += dt;
      const e = easeInOutCubic(Math.min(1, this.ret.t / 1.1));
      cam.position.lerpVectors(this.ret.pos, cam.position, e);
      this.look.lerpVectors(this.ret.look, this.look, e);
      if (this.ret.t >= 1.1) this.ret = null;
    }
    cam.lookAt(this.look);
  }
}

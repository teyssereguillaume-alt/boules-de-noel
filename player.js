// Les deux lutins jouables : déplacement avec inertie, saut (coyote time + saut variable),
// capacités spéciales, portage d'objets, animations.
import * as THREE from 'three';
import { buildGege, buildDede } from './characters.js';
import { dampAngle, clamp } from './utils.js';

export const STATS = {
  gege: {
    name: 'Gégé', walk: 4.3, run: 7.0, jumpV: 8.85, accel: 11, airAccel: 5, radius: 0.5, height: 1.62,
    weight: 100, canLift: true, canPushHeavy: true, throwPower: 1.0, color: '#2e9e48',
    ability: 'Costaud : soulève et pousse les objets lourds',
  },
  dede: {
    name: 'Dédé', walk: 5.1, run: 8.6, jumpV: 12.2, accel: 16, airAccel: 7.5, radius: 0.38, height: 1.7,
    weight: 45, canLift: false, canPushHeavy: false, throwPower: 1.15, color: '#e53935',
    ability: 'Agile : saute très haut, atteint les endroits difficiles',
  },
};

export class Player {
  constructor(game, id, kind, spawn) {
    this.game = game;
    this.id = id;
    this.kind = kind;
    this.S = STATS[kind];
    this.name = this.S.name;
    this.isCharacter = true;
    this.spawn = spawn.clone();
    this.pos = spawn.clone();
    this.prevPos = spawn.clone();
    this.vel = new THREE.Vector3();
    this.radius = this.S.radius;
    this.height = this.S.height;
    this.weight = this.S.weight;
    this.canPushHeavy = this.S.canPushHeavy;
    this.grounded = true;
    this.groundRef = null;
    this.surface = 'snow';
    this.facing = Math.PI;
    this.moveDir = new THREE.Vector3();
    this.rig = kind === 'gege' ? buildGege() : buildDede();
    game.scene.add(this.rig.root);
    this.rig.stepCb = (side) => game.onFootstep(this, side);
    this.reset();
  }

  reset(pos) {
    this.pos.copy(pos || this.spawn);
    this.prevPos.copy(this.pos);
    this.vel.set(0, 0, 0);
    this.facing = Math.PI;
    this.carrying = null;
    this.action = null;
    this.actionT = 0;
    this.actionDur = 1;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.jumpCut = true;
    this.basisLocked = false;
    this.basisYaw = 0;
    this.stun = 0;
    this.squashT = 0;
    this.airPeak = this.pos.y;
    this.frozen = false;
    this.victory = false;
    this.grounded = true;
    this.groundRef = null;
    this.touchingGiant = false;
    this.giantContactT = 0;
    this.giantNormal = null;
    this.pushingCrate = null;
    this.blockedByHeavy = null;
    this.ghost = false;
    this.noStandT = 0;
    this.glued = 0;
    this.blasted = 0;
    this.sooty = 0;
    this.charging = -1;
    this.chargeT = 0;
    this.shiver = false;
    this.lookTarget = null;
    this.rig.root.position.copy(this.pos);
  }

  get canAct() {
    return !this.frozen && this.stun <= 0 && this.squashT <= 0 && !(this.glued > 0);
  }

  startAction(name, dur) {
    this.action = name;
    this.actionT = 0;
    this.actionDur = dur;
  }

  forward(out = new THREE.Vector3()) {
    return out.set(Math.sin(this.facing), 0, Math.cos(this.facing));
  }

  /** Appelé une fois par image (avant les sous-pas physiques) pour les entrées instantanées. */
  frameInput(input) {
    if (input.jumpPressed && this.canAct) this.jumpBuffer = 0.14;
    this.jumpHeld = input.jumpHeld;
  }

  fixedUpdate(h, input, camYaw) {
    if (this.stun > 0) this.stun -= h;
    if (this.squashT > 0) this.squashT -= h;
    if (this.glued > 0) this.glued -= h;
    if (this.blasted > 0 && this.grounded) this.blasted -= h * 3;
    if (this.sooty > 0) this.sooty -= h;
    if (this.action) {
      this.actionT += h;
      if (this.actionT >= this.actionDur) this.action = null;
    }
    let ix = input.x, iy = input.y;
    if (!this.canAct) ix = iy = 0;
    const mag = Math.min(1, Math.hypot(ix, iy));
    if (mag > 0.1) {
      if (!this.basisLocked) {
        this.basisYaw = camYaw;
        this.basisLocked = true;
      }
    } else this.basisLocked = false;
    const yaw = this.basisYaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let dx = fx * iy + rx * ix, dz = fz * iy + rz * ix;
    const dl = Math.hypot(dx, dz);
    if (dl > 1e-4) { dx /= dl; dz /= dl; }
    this.moveDir.set(dx * mag, 0, dz * mag);
    this.wantVel = this.wantVel || { x: 0, z: 0 };

    let speed = (input.run ? this.S.run : this.S.walk) * mag;
    if (this.carrying && this.carrying.kind === 'crate') speed *= 0.72;
    if (this.giantContactT > 0) speed *= 0.8;
    this.wantVel.x = dx * speed;
    this.wantVel.z = dz * speed;
    const onIce = this.grounded && this.surface === 'ice';
    const accel = this.grounded ? (onIce ? 1.1 : this.S.accel) : this.S.airAccel;
    const k = 1 - Math.exp(-accel * h);
    this.vel.x += (dx * speed - this.vel.x) * k;
    this.vel.z += (dz * speed - this.vel.z) * k;
    if (mag > 0.1) this.facing = dampAngle(this.facing, Math.atan2(dx, dz), 14, h);
    else if (this.lookTarget) {
      this.facing = dampAngle(this.facing, Math.atan2(this.lookTarget.x - this.pos.x, this.lookTarget.z - this.pos.z), 6, h);
    }

    // Poussée de la boule géante : on reste « collé » derrière au lieu de glisser sur les côtés
    if (this.giantContactT > 0) {
      this.giantContactT -= h;
      const n = this.giantNormal;
      if (n && -(this.moveDir.x * n.x + this.moveDir.z * n.z) > 0.3) {
        const vn = this.vel.x * n.x + this.vel.z * n.z;
        const tx = this.vel.x - n.x * vn, tz = this.vel.z - n.z * vn;
        const damp = 1 - Math.exp(-14 * h);
        this.vel.x -= tx * damp;
        this.vel.z -= tz * damp;
      }
    }

    // Glissade sur les pentes de toit
    if (this.grounded && this.groundRef && this.groundRef.grad) {
      const gr = this.groundRef.grad(this.pos.x, this.pos.z);
      const sl = Math.hypot(gr.gx, gr.gz);
      if (sl > 0.35) {
        this.vel.x -= (gr.gx / sl) * 11 * sl * h;
        this.vel.z -= (gr.gz / sl) * 11 * sl * h;
      }
    }

    // Saut
    if (this.grounded) this.coyote = 0.12;
    else this.coyote -= h;
    if (this.jumpBuffer > 0) this.jumpBuffer -= h;
    if (this.jumpBuffer > 0 && this.coyote > 0 && this.canAct) {
      let v = this.S.jumpV;
      if (this.carrying && this.carrying.kind === 'crate') v *= 0.85;
      this.vel.y = v;
      this.grounded = false;
      this.groundRef = null;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.jumpCut = false;
      this.airPeak = this.pos.y;
      this.game.onJump(this);
    }
    if (!this.jumpCut && !this.jumpHeld && this.vel.y > 0) {
      this.vel.y *= 0.5;
      this.jumpCut = true;
    }
    if (this.vel.y <= 0) this.jumpCut = true;

    this.prevPos.copy(this.pos);
    this.pushingCrate = null;
    this.game.physics.moveCharacter(this, h);
    if (!this.grounded) this.airPeak = Math.max(this.airPeak, this.pos.y);
  }

  /** Position de l'objet porté. */
  holdPoint(out) {
    const c = this.carrying;
    if (!c) return out;
    const f = this.forward();
    if (c.kind === 'crate') {
      out.set(this.pos.x, this.pos.y + this.height + c.hy + 0.15, this.pos.z);
    } else if (this.kind === 'gege') {
      out.set(this.pos.x + f.x * 0.05, this.pos.y + this.height + c.r + 0.2, this.pos.z + f.z * 0.05);
    } else {
      out.set(this.pos.x + f.x * 0.55, this.pos.y + 1.0, this.pos.z + f.z * 0.55);
    }
    return out;
  }

  update(dt) {
    // Objet porté
    if (this.carrying) {
      const c = this.carrying;
      this.holdPoint(c.pos);
      if (c.vel) c.vel.set(0, 0, 0);
      if (c.kind === 'crate') c.mesh.rotation.y = this.facing;
      c.sync && c.sync();
    }
    const other = this.game.players.find((p) => p !== this);
    const speed = Math.hypot(this.pos.x - this.prevPos.x, this.pos.z - this.prevPos.z) / Math.max(1e-4, this.game.fixedStep);
    const st = {
      speed: Math.min(speed, 12),
      grounded: this.grounded,
      vy: this.vel.y,
      carry: this.carrying ? (this.carrying.kind === 'crate' ? 'crate' : 'ball') : null,
      action: this.action,
      actionT: this.actionT,
      actionDur: this.actionDur,
      victory: this.victory,
      stun: this.stun,
      squashed: this.squashT > 0,
      pushing: (this.giantContactT > 0 && this.moveDir.lengthSq() > 0.05) || !!this.pushingCrate,
      onIce: this.grounded && this.surface === 'ice',
      stoodOn: other && other.groundRef === this,
      glued: this.glued,
      blasted: this.blasted,
      sooty: Math.min(1, Math.max(0, this.sooty) / 2),
      charge: this.charging > 0 ? this.charging : 0,
      shiver: this.shiver && this.grounded && !this.carrying,
      pose: this.mount ? 'sit' : undefined,
      bored: this.idleT > 7 && !this.mount ? this.kind : null,
    };
    // inactivité (petites animations d'ennui)
    if (speed < 0.15 && this.grounded && !this.carrying && this.canAct && !this.mount) this.idleT = (this.idleT || 0) + dt;
    else this.idleT = 0;
    this.rig.root.position.copy(this.pos);
    this.rig.root.rotation.y = this.facing;
    this.rig.update(dt, st);
  }
}

export { clamp };

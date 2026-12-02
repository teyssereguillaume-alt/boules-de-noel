// Boules spéciales de l'étape 2 :
// - pétard (explosive) : mèche allumée dès qu'on le prend, explose au contact ou à la fin de la mèche,
//   détruit le mur de glace, souffle les lutins (et les couvre de suie) ;
// - confiture (collante) : se colle là où elle touche, active les cloches-cibles, englue les lutins ;
// - boule à facettes (lumineuse) : éclaire la remise plongée dans le noir.
import * as THREE from 'three';

export const STICK_TIME = 14; // secondes avant que la confiture ne « coule »
export const FUSE_TIME = 22; // assez pour traverser le village en courant… sans traîner

export class Specials {
  constructor(game) {
    this.game = game;
    this.splats = [];
    this.splatMat = new THREE.MeshStandardMaterial({ color: 0x4a0d5c, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  }

  install() {
    const g = this.game;
    for (const o of g.ornaments) o.onStatic = (c, nx, ny, nz) => this.onStatic(o, c, nx, ny, nz);
    g.onFuseEnd = (o) => this.explode(o);
  }

  reset() {
    for (const s of this.splats) s.mesh.parent && s.mesh.parent.remove(s.mesh);
    this.splats = [];
  }

  /** Prendre une boule dans un distributeur (pot de confiture, caisse de pétards). */
  take(p, type) {
    const g = this.game;
    const pool = type === 'explosive' ? g.explosives : g.stickies;
    let o = pool.find((q) => q.state === 'gone');
    if (!o) {
      // on recycle la plus ancienne qui traîne quelque part
      o = pool.filter((q) => q.state !== 'carried' && !(q.state === 'stuck' && q.stuckOn && q.stuckOn.bell)).sort((a, b) => (a.spawnT || 0) - (b.spawnT || 0))[0];
      if (!o) return false;
      this.removeSplat(o);
    }
    const hold = new THREE.Vector3();
    p.carrying = o;
    o.spawn(p.holdPoint(hold), 'carried');
    o.spawnT = g.time;
    if (type === 'explosive') {
      o.ignite(FUSE_TIME);
      g.audio.play('fuse');
    }
    return true;
  }

  /** Une boule spéciale lancée touche le décor. */
  onStatic(o, c, nx, ny, nz) {
    if (o.state !== 'free' || !o.thrownBy) return false;
    const g = this.game;
    if (o.type === 'sticky') {
      const thrower = o.thrownBy;
      const contact = o.pos.clone().addScaledVector(new THREE.Vector3(nx, ny, nz), -o.r * 0.55);
      o.stickAt(o.pos.clone().addScaledVector(new THREE.Vector3(nx, ny, nz), -o.r * 0.25));
      o.stuckT = 0;
      o.stuckOn = c;
      this.addSplat(o, contact, nx, ny, nz);
      g.audio.play('splat');
      g.comic(contact, 'SPLATCH !', '#d36bff', 0.5);
      g.effects.jamSplash(contact);
      if (c && c.bell) g.side.onBellHit(c.bell, o, thrower);
      return true;
    }
    if (o.type === 'explosive') {
      this.explode(o);
      return true;
    }
    return false;
  }

  /** Une boule spéciale lancée touche un lutin. Renvoie true si l'événement est consommé. */
  onCharHit(o, ch) {
    const g = this.game;
    if (o.type === 'sticky') {
      ch.glued = 2.4;
      o.despawn();
      this.removeSplat(o);
      g.audio.play('splat');
      g.effects.jamSplash(new THREE.Vector3(ch.pos.x, ch.pos.y + 1, ch.pos.z));
      g.bark(ch, 'glued', 1, true);
      g.stats.glued = (g.stats.glued || 0) + 1;
      return true;
    }
    if (o.type === 'explosive') {
      if (!ch.carrying && ch.canAct) return null; // patate chaude : on l'attrape
      this.explode(o);
      return true;
    }
    return null;
  }

  addSplat(o, p, nx, ny, nz) {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.42, 12), this.splatMat);
    mesh.position.copy(p).addScaledVector(new THREE.Vector3(nx, ny, nz), 0.02);
    mesh.lookAt(mesh.position.clone().add(new THREE.Vector3(nx, ny, nz)));
    mesh.scale.set(1 + Math.random() * 0.3, 0.8 + Math.random() * 0.3, 1);
    this.game.scene.add(mesh);
    this.splats.push({ o, mesh });
  }

  removeSplat(o) {
    this.splats = this.splats.filter((s) => {
      if (s.o === o) {
        s.mesh.parent && s.mesh.parent.remove(s.mesh);
        return false;
      }
      return true;
    });
  }

  /** BOUM. */
  explode(o) {
    const g = this.game;
    if (o.state === 'gone') return;
    const pos = o.pos.clone();
    const carrier = g.players.find((p) => p.carrying === o);
    if (carrier) carrier.carrying = null;
    o.despawn();
    g.effects.explosion(pos);
    g.audio.play('explosion');
    g.comic(pos, 'BOUM !', '#ff8a00', 0.8);
    g.cam.addShake(0.7);
    g.stats.explosions = (g.stats.explosions || 0) + 1;
    // Mur de glace
    const ice = g.world.iceWall;
    if (ice && !ice.broken && ice.distanceTo(pos) < 3.6) {
      ice.shatter();
      g.comic(ice.center, 'CRAAAC !', '#9fe0ff', 0.5);
      g.effects.iceShatter(ice.center, ice.box);
      g.audio.play('iceBreak');
      g.side.onIceBroken();
    }
    g.zones.onExplosion(pos);
    // Lutins soufflés
    for (const p of g.players) {
      const c = new THREE.Vector3(p.pos.x, p.pos.y + 0.8, p.pos.z);
      const d = c.distanceTo(pos);
      if (d > 4.2) continue;
      const k = 1 - d / 4.2;
      let dx = p.pos.x - pos.x, dz = p.pos.z - pos.z;
      const l = Math.hypot(dx, dz) || 1;
      dx /= l;
      dz /= l;
      p.vel.x += dx * 11 * k;
      p.vel.z += dz * 11 * k;
      p.vel.y = 6 + 6 * k;
      p.grounded = false;
      p.groundRef = null;
      p.blasted = 1.4;
      p.sooty = 9;
      p.stun = Math.max(p.stun, 0.4 + 0.8 * k);
      if (p.carrying && p.carrying !== o) {
        const c2 = p.carrying;
        p.carrying = null;
        if (c2.kind === 'crate') c2.carried = false;
        else { c2.state = 'free'; c2.vel.set(dx * 4, 4, dz * 4); }
      }
      g.bark(p, carrier === p ? 'blownUpInHands' : 'blasted', 1, true);
    }
    // Objets projetés
    for (const s of g.physics.spheres) {
      if (s.state !== 'free' || s === o) continue;
      const d = s.pos.distanceTo(pos);
      if (d > 4) continue;
      const k = (1 - d / 4) * (s.big ? 0.15 : 1);
      const dir = s.pos.clone().sub(pos).normalize();
      s.vel.addScaledVector(dir, 10 * k);
      s.vel.y += 5 * k;
    }
    for (const k of g.crates) {
      if (k.carried || k.heavy) continue;
      const d = k.pos.distanceTo(pos);
      if (d > 3.5) continue;
      const f = 1 - d / 3.5;
      const dir = k.pos.clone().sub(pos).normalize();
      k.vel.x += dir.x * 6 * f;
      k.vel.z += dir.z * 6 * f;
      k.vel.y = 4 * f;
      k.grounded = false;
    }
  }

  update(dt) {
    const g = this.game;
    // La confiture finit par couler
    for (const o of g.stickies) {
      if (o.state !== 'stuck') continue;
      o.stuckT += dt;
      const left = STICK_TIME - o.stuckT;
      if (left < 2) o.mesh.scale.set(1.15, 0.85 - (2 - left) * 0.2, 1.15);
      if (o.stuckT > STICK_TIME) {
        if (o.stuckOn && o.stuckOn.bell) g.side.onBellExpire(o.stuckOn.bell, o);
        o.despawn();
        this.removeSplat(o);
      }
    }
    // Compte à rebours des pétards allumés
    for (const o of g.explosives) {
      if (!o.lit || o.state === 'gone') continue;
      const n = Math.ceil(o.fuse);
      if (n <= 5 && n !== o.lastCount) {
        o.lastCount = n;
        g.ui.floatText(o.pos.clone().add(new THREE.Vector3(0, 0.7, 0)), `${n}…`, n <= 2 ? '#ff5a4a' : '#ffd34d');
        g.audio.play('ui');
      }
      if (n > 5) o.lastCount = null;
    }
    // Disparition progressive des taches orphelines
    for (const s of this.splats) {
      if (s.o.state !== 'stuck') s.mesh.visible = false;
    }
  }
}

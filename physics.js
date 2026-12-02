// Moteur physique maison, simple mais robuste, taillé pour ce jeu :
// - colliders statiques : boîtes alignées (avec toit en pente possible) et cylindres
// - personnages : cylindres verticaux avec marches, atterrissage, plafonds, poussée mutuelle
// - caisses : boîtes dynamiques (gravité, empilement, poussées par Gégé)
// - boules : sphères dynamiques (rebonds, roulement, collisions entre elles et avec les lutins)
import { clamp } from './utils.js';

export const GRAVITY = 28;
export const STEP_UP = 0.42;

export class PhysicsWorld {
  constructor() {
    this.statics = [];
    this.characters = [];
    this.crates = [];
    this.spheres = [];
    this.iceZones = [];
    this.camOnly = []; // obstacles vus uniquement par la caméra
    this.onEvent = () => {};
    this.groundY = 0; // sol infini (le vide en montagne : très bas)
    this.zoneData = {};
  }

  // ---------------------------------------------------------------- zones
  /** Mémorise les colliders construits jusqu'ici sous le nom de la zone. */
  saveZone(name) {
    this.zoneData[name] = { statics: this.statics, camOnly: this.camOnly, ice: this.iceZones, groundY: this.groundY };
  }
  /** Repart d'une liste vide pour construire une nouvelle zone. */
  startZone(groundY = 0) {
    this.statics = [];
    this.camOnly = [];
    this.iceZones = [];
    this.groundY = groundY;
  }
  useZone(name) {
    const z = this.zoneData[name];
    if (!z) return;
    this.statics = z.statics;
    this.camOnly = z.camOnly;
    this.iceZones = z.ice;
    this.groundY = z.groundY;
  }

  // ---------------------------------------------------------------- colliders
  addBox(minX, minY, minZ, maxX, maxY, maxZ, opts = {}) {
    const c = { kind: 'box', minX, minY, minZ, maxX, maxY, maxZ, top: null, enabled: true, ...opts };
    this.statics.push(c);
    return c;
  }

  /** Boîte dont le dessus est un toit à deux pans. ridgeAxis = axe parallèle au faîtage. */
  addRoofBox(minX, minZ, maxX, maxZ, minY, eaveY, ridgeY, ridgeAxis, opts = {}) {
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    const half = ridgeAxis === 'z' ? (maxX - minX) / 2 : (maxZ - minZ) / 2;
    const slope = (ridgeY - eaveY) / half;
    const top =
      ridgeAxis === 'z'
        ? (x) => ridgeY - slope * Math.abs(x - cx)
        : (x, z) => ridgeY - slope * Math.abs(z - cz);
    const grad =
      ridgeAxis === 'z'
        ? (x) => ({ gx: -slope * Math.sign(x - cx), gz: 0 })
        : (x, z) => ({ gx: 0, gz: -slope * Math.sign(z - cz) });
    const c = { kind: 'box', minX, minY, minZ, maxX, maxY: ridgeY, maxZ, top, grad, slope, enabled: true, ...opts };
    this.statics.push(c);
    return c;
  }

  addCylinder(x, z, r, minY, maxY, opts = {}) {
    const c = { kind: 'cyl', x, z, r, minY, maxY, enabled: true, ...opts };
    this.statics.push(c);
    return c;
  }

  /** Obstacle cylindrique uniquement pris en compte par la caméra. */
  addCamCylinder(x, z, r, minY, maxY) {
    const c = { kind: 'cyl', x, z, r, minY, maxY, enabled: true };
    this.camOnly.push(c);
    return c;
  }

  addIce(x, z, r) {
    this.iceZones.push({ x, z, r });
  }

  groundHeight() {
    return this.groundY;
  }

  isIce(x, z) {
    for (const i of this.iceZones) {
      const dx = x - i.x, dz = z - i.z;
      if (dx * dx + dz * dz < i.r * i.r) return true;
    }
    return false;
  }

  topOf(c, x, z) {
    return c.top ? c.top(clamp(x, c.minX, c.maxX), clamp(z, c.minZ, c.maxZ)) : c.maxY;
  }

  // ---------------------------------------------------------------- personnages
  moveCharacter(ch, dt) {
    const wasGrounded = ch.grounded;
    const prevY = ch.pos.y;
    ch.touchingGiant = false;
    ch.blockedByHeavy = null;
    ch.pos.x += ch.vel.x * dt;
    ch.pos.z += ch.vel.z * dt;
    this._charHorizontal(ch, wasGrounded);
    ch.vel.y -= GRAVITY * dt;
    if (ch.vel.y < -38) ch.vel.y = -38;
    ch.pos.y += ch.vel.y * dt;
    this._charVertical(ch, prevY, wasGrounded);
  }

  _pushCircleOutRect(ch, minX, maxX, minZ, maxZ, r) {
    const qx = clamp(ch.pos.x, minX, maxX), qz = clamp(ch.pos.z, minZ, maxZ);
    let dx = ch.pos.x - qx, dz = ch.pos.z - qz;
    const d2 = dx * dx + dz * dz;
    let nx, nz, pen;
    if (d2 > 1e-10) {
      const d = Math.sqrt(d2);
      if (d >= r) return null;
      nx = dx / d;
      nz = dz / d;
      pen = r - d;
    } else {
      const l = ch.pos.x - minX, rr = maxX - ch.pos.x, b = ch.pos.z - minZ, f = maxZ - ch.pos.z;
      const m = Math.min(l, rr, b, f);
      if (m === l) { nx = -1; nz = 0; pen = l + r; }
      else if (m === rr) { nx = 1; nz = 0; pen = rr + r; }
      else if (m === b) { nx = 0; nz = -1; pen = b + r; }
      else { nx = 0; nz = 1; pen = f + r; }
    }
    ch.pos.x += nx * pen;
    ch.pos.z += nz * pen;
    const vn = ch.vel.x * nx + ch.vel.z * nz;
    if (vn < 0) {
      ch.vel.x -= nx * vn;
      ch.vel.z -= nz * vn;
    }
    return { nx, nz };
  }

  _charHorizontal(ch, grounded) {
    const r = ch.radius;
    const tol = grounded ? STEP_UP : 0.04;
    for (let pass = 0; pass < 2; pass++) {
      const feet = ch.pos.y, head = feet + ch.height;
      for (const c of this.statics) {
        if (!c.enabled || c.noChar) continue;
        if (c.kind === 'box') {
          if (ch.pos.x + r < c.minX || ch.pos.x - r > c.maxX || ch.pos.z + r < c.minZ || ch.pos.z - r > c.maxZ) continue;
          if (head <= c.minY + 0.01) continue;
          const top = this.topOf(c, ch.pos.x, ch.pos.z);
          if (feet >= top - tol) continue;
          const hit = this._pushCircleOutRect(ch, c.minX, c.maxX, c.minZ, c.maxZ, r);
          if (hit && c.onTouch) c.onTouch(ch);
        } else {
          if (head <= c.minY || feet >= c.maxY - tol) continue;
          const dx = ch.pos.x - c.x, dz = ch.pos.z - c.z;
          const R = c.r + r, d2 = dx * dx + dz * dz;
          if (d2 >= R * R) continue;
          const d = Math.sqrt(d2) || 1e-4;
          const nx = d2 > 1e-8 ? dx / d : 1, nz = d2 > 1e-8 ? dz / d : 0;
          ch.pos.x = c.x + nx * R;
          ch.pos.z = c.z + nz * R;
          const vn = ch.vel.x * nx + ch.vel.z * nz;
          if (vn < 0) {
            ch.vel.x -= nx * vn;
            ch.vel.z -= nz * vn;
          }
        }
      }
      // Caisses
      for (const k of this.crates) {
        if (k.carried) continue;
        const minX = k.pos.x - k.hx, maxX = k.pos.x + k.hx, minZ = k.pos.z - k.hz, maxZ = k.pos.z + k.hz;
        if (ch.pos.x + r < minX || ch.pos.x - r > maxX || ch.pos.z + r < minZ || ch.pos.z - r > maxZ) continue;
        if (head <= k.pos.y - k.hy + 0.01) continue;
        const top = k.pos.y + k.hy;
        if (feet >= top - tol) continue;
        const vx = ch.vel.x, vz = ch.vel.z;
        const hit = this._pushCircleOutRect(ch, minX, maxX, minZ, maxZ, r);
        if (!hit || pass > 0) continue;
        // Poussée : on ne pousse que le long de l'axe dominant.
        let ax = 0, az = 0;
        if (Math.abs(hit.nx) > Math.abs(hit.nz)) ax = -Math.sign(hit.nx);
        else az = -Math.sign(hit.nz);
        const into = ch.wantVel ? ch.wantVel.x * ax + ch.wantVel.z * az : vx * ax + vz * az;
        if (into > 0.4) {
          if (ch.canPushHeavy && grounded && k.grounded) {
            const f = k.heavy ? 0.55 : 0.85;
            k.pushVel.x = ax * into * f;
            k.pushVel.z = az * into * f;
            k.pushedBy = ch;
            ch.pushingCrate = k;
          } else if (!ch.canPushHeavy) {
            ch.blockedByHeavy = k;
          }
        }
      }
      // Boule géante (sphère pleine)
      for (const s of this.spheres) {
        if (!s.big || s.state !== 'free') continue;
        const bottom = s.pos.y - s.r, topY = s.pos.y + s.r;
        if (head <= bottom || feet >= topY - tol - 0.2) continue;
        const dx = ch.pos.x - s.pos.x, dz = ch.pos.z - s.pos.z;
        // rayon effectif de la sphère à la hauteur des hanches du perso
        const hy = clamp(feet + ch.height * 0.45, bottom, topY) - s.pos.y;
        const rr = Math.sqrt(Math.max(0.05, s.r * s.r - hy * hy));
        const R = rr + r, d2 = dx * dx + dz * dz;
        if (d2 >= R * R) continue;
        const d = Math.sqrt(d2) || 1e-4;
        const nx = dx / d, nz = dz / d;
        ch.pos.x = s.pos.x + nx * R;
        ch.pos.z = s.pos.z + nz * R;
        const vn = ch.vel.x * nx + ch.vel.z * nz;
        if (vn < 0) {
          ch.vel.x -= nx * vn;
          ch.vel.z -= nz * vn;
        }
        ch.touchingGiant = true;
        ch.giantContactT = 0.3; // mémoire de contact : évite le « clignotement » quand on pousse
        ch.giantNormal = { x: nx, z: nz };
      }
    }
  }

  _charVertical(ch, prevY, wasGrounded) {
    const tol = wasGrounded ? STEP_UP : 0.04;
    const rs = ch.radius * 0.72;
    const x = ch.pos.x, z = ch.pos.z;
    let best = this.groundHeight(x, z);
    let ref = null;
    let surface = this.isIce(x, z) ? 'ice' : 'snow';
    const consider = (top, r, s) => {
      if (top <= prevY + tol && top > best) {
        best = top;
        ref = r;
        surface = s;
      }
    };
    for (const c of this.statics) {
      if (!c.enabled || c.noChar) continue;
      if (c.kind === 'box') {
        const qx = clamp(x, c.minX, c.maxX), qz = clamp(z, c.minZ, c.maxZ);
        const dx = x - qx, dz = z - qz;
        if (dx * dx + dz * dz > rs * rs) continue;
        consider(c.top ? c.top(qx, qz) : c.maxY, c, c.surface || 'wood');
      } else {
        const dx = x - c.x, dz = z - c.z;
        const R = c.r + rs * 0.75;
        if (dx * dx + dz * dz > R * R) continue;
        consider(c.maxY, c, c.surface || 'wood');
      }
    }
    for (const k of this.crates) {
      if (k.carried) continue;
      const qx = clamp(x, k.pos.x - k.hx, k.pos.x + k.hx), qz = clamp(z, k.pos.z - k.hz, k.pos.z + k.hz);
      const dx = x - qx, dz = z - qz;
      if (dx * dx + dz * dz > rs * rs) continue;
      consider(k.pos.y + k.hy, k, 'wood');
    }
    for (const o of this.characters) {
      if (o === ch || o.ghost || o.noStandT > 0) continue;
      const dx = x - o.pos.x, dz = z - o.pos.z;
      const R = o.radius * 0.85 + rs * 0.45;
      if (dx * dx + dz * dz > R * R) continue;
      consider(o.pos.y + o.height, o, 'head');
    }
    for (const s of this.spheres) {
      if (!s.big || s.state !== 'free') continue;
      const dx = x - s.pos.x, dz = z - s.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > s.r * s.r * 0.3) continue;
      consider(s.pos.y + Math.sqrt(s.r * s.r - d2), s, 'ball');
    }

    // Plafonds
    if (ch.vel.y > 0) {
      for (const c of this.statics) {
        if (!c.enabled || c.kind !== 'box' || c.noChar) continue;
        if (c.minY < prevY + ch.height - 0.05) continue;
        const qx = clamp(x, c.minX, c.maxX), qz = clamp(z, c.minZ, c.maxZ);
        const dx = x - qx, dz = z - qz;
        if (dx * dx + dz * dz > rs * rs) continue;
        if (ch.pos.y + ch.height > c.minY) {
          ch.pos.y = c.minY - ch.height;
          ch.vel.y = 0;
          this.onEvent('ceiling', { ch });
        }
      }
    }

    if (ch.vel.y <= 0 && (ch.pos.y <= best || (wasGrounded && ch.pos.y - best <= 0.45))) {
      const impact = -ch.vel.y;
      ch.pos.y = best;
      ch.vel.y = 0;
      ch.grounded = true;
      ch.groundRef = ref;
      ch.surface = surface;
      if (!wasGrounded) this.onEvent('land', { ch, impact, ref });
    } else {
      ch.grounded = false;
      ch.groundRef = null;
    }
  }

  /** Les deux lutins se bousculent (le plus lourd pousse le plus léger). */
  resolveCharacterPair(a, b) {
    if (a.ghost || b.ghost) return null;
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
    const R = a.radius + b.radius;
    const d2 = dx * dx + dz * dz;
    if (d2 >= R * R) return null;
    const aHead = a.pos.y + a.height, bHead = b.pos.y + b.height;
    if (a.pos.y >= bHead - 0.3 || b.pos.y >= aHead - 0.3) return null;
    const d = Math.sqrt(d2) || 1e-4;
    const nx = d2 > 1e-8 ? dx / d : 1, nz = d2 > 1e-8 ? dz / d : 0;
    const pen = R - d;
    const wt = a.weight + b.weight;
    const wa = b.weight / wt, wb = a.weight / wt;
    a.pos.x -= nx * pen * wa;
    a.pos.z -= nz * pen * wa;
    b.pos.x += nx * pen * wb;
    b.pos.z += nz * pen * wb;
    const rv = (b.vel.x - a.vel.x) * nx + (b.vel.z - a.vel.z) * nz;
    if (rv < 0) {
      a.vel.x += nx * rv * wa;
      a.vel.z += nz * rv * wa;
      b.vel.x -= nx * rv * wb;
      b.vel.z -= nz * rv * wb;
    }
    return { impact: -rv, nx, nz };
  }

  // ---------------------------------------------------------------- caisses
  stepCrate(k, dt) {
    if (k.carried) return;
    if (k.pushVel.x || k.pushVel.z) {
      k.vel.x = k.pushVel.x;
      k.vel.z = k.pushVel.z;
      k.pushVel.x = k.pushVel.z = 0;
    }
    k.vel.y -= GRAVITY * dt;
    const prevBottom = k.pos.y - k.hy;
    k.pos.x += k.vel.x * dt;
    k.pos.z += k.vel.z * dt;

    const pushOut = (minX, maxX, minZ, maxZ) => {
      const ox1 = k.pos.x + k.hx - minX, ox2 = maxX - (k.pos.x - k.hx);
      const oz1 = k.pos.z + k.hz - minZ, oz2 = maxZ - (k.pos.z - k.hz);
      if (ox1 <= 0 || ox2 <= 0 || oz1 <= 0 || oz2 <= 0) return;
      const ox = Math.min(ox1, ox2), oz = Math.min(oz1, oz2);
      if (ox < oz) {
        k.pos.x += ox1 < ox2 ? -ox1 : ox2;
        k.vel.x = 0;
      } else {
        k.pos.z += oz1 < oz2 ? -oz1 : oz2;
        k.vel.z = 0;
      }
    };
    const bottom = () => k.pos.y - k.hy;
    for (const c of this.statics) {
      if (!c.enabled) continue;
      if (c.kind === 'box') {
        if (k.pos.y + k.hy <= c.minY) continue;
        const top = this.topOf(c, k.pos.x, k.pos.z);
        if (bottom() >= top - 0.3) continue;
        pushOut(c.minX, c.maxX, c.minZ, c.maxZ);
      } else {
        if (k.pos.y + k.hy <= c.minY || bottom() >= c.maxY - 0.3) continue;
        pushOut(c.x - c.r * 0.85, c.x + c.r * 0.85, c.z - c.r * 0.85, c.z + c.r * 0.85);
      }
    }
    for (const o of this.crates) {
      if (o === k || o.carried) continue;
      if (bottom() >= o.pos.y + o.hy - 0.3 || k.pos.y + k.hy <= o.pos.y - o.hy + 0.05) continue;
      pushOut(o.pos.x - o.hx, o.pos.x + o.hx, o.pos.z - o.hz, o.pos.z + o.hz);
    }
    for (const s of this.spheres) {
      if (!s.big || s.state !== 'free') continue;
      pushOut(s.pos.x - s.r * 0.8, s.pos.x + s.r * 0.8, s.pos.z - s.r * 0.8, s.pos.z + s.r * 0.8);
    }

    k.pos.y += k.vel.y * dt;
    let support = this.groundHeight(k.pos.x, k.pos.z);
    const sx = k.hx - 0.05, sz = k.hz - 0.05;
    for (const c of this.statics) {
      if (!c.enabled) continue;
      if (c.kind === 'box') {
        if (k.pos.x + sx < c.minX || k.pos.x - sx > c.maxX || k.pos.z + sz < c.minZ || k.pos.z - sz > c.maxZ) continue;
        const top = this.topOf(c, k.pos.x, k.pos.z);
        if (top <= prevBottom + 0.3 && top > support) support = top;
      } else {
        const dx = k.pos.x - c.x, dz = k.pos.z - c.z;
        if (Math.abs(dx) > c.r + sx || Math.abs(dz) > c.r + sz) continue;
        if (c.maxY <= prevBottom + 0.3 && c.maxY > support) support = c.maxY;
      }
    }
    for (const o of this.crates) {
      if (o === k || o.carried) continue;
      if (Math.abs(k.pos.x - o.pos.x) > sx + o.hx || Math.abs(k.pos.z - o.pos.z) > sz + o.hz) continue;
      const top = o.pos.y + o.hy;
      if (top <= prevBottom + 0.3 && top > support) support = top;
    }
    if (k.pos.y - k.hy <= support) {
      if (k.vel.y < -7) this.onEvent('crateLand', { crate: k, impact: -k.vel.y });
      k.pos.y = support + k.hy;
      k.vel.y = 0;
      k.grounded = true;
    } else {
      k.grounded = false;
    }
    if (k.grounded) {
      const f = this.isIce(k.pos.x, k.pos.z) ? 0.6 : 10;
      const m = Math.exp(-f * dt);
      k.vel.x *= m;
      k.vel.z *= m;
      if (Math.abs(k.vel.x) < 0.02) k.vel.x = 0;
      if (Math.abs(k.vel.z) < 0.02) k.vel.z = 0;
    }
  }

  // ---------------------------------------------------------------- boules
  _bounce(s, nx, ny, nz) {
    const vn = s.vel.x * nx + s.vel.y * ny + s.vel.z * nz;
    if (vn < 0) {
      const e = -vn > 2.2 ? s.restitution : 0;
      s.vel.x -= (1 + e) * vn * nx;
      s.vel.y -= (1 + e) * vn * ny;
      s.vel.z -= (1 + e) * vn * nz;
      if (-vn > 3) this.onEvent('sphereImpact', { s, impact: -vn });
    }
  }

  stepSphere(s, dt) {
    if (s.state !== 'free') return;
    s.vel.y -= GRAVITY * dt;
    s.pos.x += s.vel.x * dt;
    s.pos.y += s.vel.y * dt;
    s.pos.z += s.vel.z * dt;
    const r = s.r;
    let support = false;

    const g = this.groundHeight(s.pos.x, s.pos.z);
    if (s.pos.y - r < g) {
      s.pos.y = g + r;
      this._bounce(s, 0, 1, 0);
      support = true;
      if (s.onStatic && s.onStatic(null, 0, 1, 0)) return;
    }

    for (const c of this.statics) {
      if (!c.enabled || (s.big && c.noBig)) continue;
      if (c.kind === 'box') {
        if (s.pos.x + r < c.minX || s.pos.x - r > c.maxX || s.pos.z + r < c.minZ || s.pos.z - r > c.maxZ) continue;
        if (s.pos.y + r < c.minY || s.pos.y - r > c.maxY) continue;
        const qx = clamp(s.pos.x, c.minX, c.maxX), qz = clamp(s.pos.z, c.minZ, c.maxZ);
        const top = c.top ? c.top(qx, qz) : c.maxY;
        const qy = clamp(s.pos.y, c.minY, top);
        const dx = s.pos.x - qx, dy = s.pos.y - qy, dz = s.pos.z - qz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= r * r) continue;
        let nx, ny, nz, pen;
        const insideXZ = qx === s.pos.x && qz === s.pos.z;
        if (c.top && insideXZ && s.pos.y >= top - r * 0.5) {
          const gr = c.grad(s.pos.x, s.pos.z);
          const l = Math.hypot(gr.gx, 1, gr.gz);
          nx = -gr.gx / l; ny = 1 / l; nz = -gr.gz / l;
          s.pos.y = top + r / ny;
          this._bounce(s, nx, ny, nz);
          support = true;
          if (s.onStatic && s.onStatic(c, nx, ny, nz)) return;
          continue;
        }
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2);
          nx = dx / d; ny = dy / d; nz = dz / d;
          pen = r - d;
        } else {
          nx = 0; ny = 1; nz = 0;
          pen = top + r - s.pos.y;
        }
        s.pos.x += nx * pen;
        s.pos.y += ny * pen;
        s.pos.z += nz * pen;
        this._bounce(s, nx, ny, nz);
        if (ny > 0.6) support = true;
        if (c.onSphere) c.onSphere(s);
        if (s.onStatic && s.onStatic(c, nx, ny, nz)) return;
      } else {
        if (s.pos.y + r < c.minY || s.pos.y - r > c.maxY) continue;
        const dx = s.pos.x - c.x, dz = s.pos.z - c.z;
        const dh = Math.sqrt(dx * dx + dz * dz) || 1e-4;
        const hx = dh > c.r ? c.x + (dx / dh) * c.r : s.pos.x;
        const hz = dh > c.r ? c.z + (dz / dh) * c.r : s.pos.z;
        const hy = clamp(s.pos.y, c.minY, c.maxY);
        let ex = s.pos.x - hx, ey = s.pos.y - hy, ez = s.pos.z - hz;
        let d2 = ex * ex + ey * ey + ez * ez;
        if (d2 >= r * r) continue;
        let nx, ny, nz, pen;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2);
          nx = ex / d; ny = ey / d; nz = ez / d;
          pen = r - d;
        } else {
          nx = dx / dh; ny = 0; nz = dz / dh;
          pen = c.r + r - dh;
        }
        s.pos.x += nx * pen;
        s.pos.y += ny * pen;
        s.pos.z += nz * pen;
        this._bounce(s, nx, ny, nz);
        if (ny > 0.6) support = true;
        if (c.onSphere) c.onSphere(s);
        if (s.onStatic && s.onStatic(c, nx, ny, nz)) return;
      }
    }

    // Caisses posées
    for (const k of this.crates) {
      if (k.carried) continue;
      const minX = k.pos.x - k.hx, maxX = k.pos.x + k.hx;
      const minY = k.pos.y - k.hy, maxY = k.pos.y + k.hy;
      const minZ = k.pos.z - k.hz, maxZ = k.pos.z + k.hz;
      const qx = clamp(s.pos.x, minX, maxX), qy = clamp(s.pos.y, minY, maxY), qz = clamp(s.pos.z, minZ, maxZ);
      const dx = s.pos.x - qx, dy = s.pos.y - qy, dz = s.pos.z - qz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= r * r) continue;
      let nx = 0, ny = 1, nz = 0, pen = maxY + r - s.pos.y;
      if (d2 > 1e-10) {
        const d = Math.sqrt(d2);
        nx = dx / d; ny = dy / d; nz = dz / d;
        pen = r - d;
      }
      s.pos.x += nx * pen;
      s.pos.y += ny * pen;
      s.pos.z += nz * pen;
      this._bounce(s, nx, ny, nz);
      if (s.onStatic && s.onStatic(k, nx, ny, nz)) return;
      if (ny > 0.6) {
        support = true;
        s.vel.x += (k.vel.x - s.vel.x) * 0.5;
        s.vel.z += (k.vel.z - s.vel.z) * 0.5;
      }
    }

    // Lutins : on dribble les boules en marchant dedans
    if (!s.big) {
      for (const ch of this.characters) {
        if (ch.ghost) continue;
        if (s.ignore === ch && s.ignoreT > 0) continue;
        if (s.pos.y + r < ch.pos.y || s.pos.y - r > ch.pos.y + ch.height) continue;
        const dx = s.pos.x - ch.pos.x, dz = s.pos.z - ch.pos.z;
        const R = ch.radius + r, d2 = dx * dx + dz * dz;
        if (d2 >= R * R) continue;
        if (s.onCharHit && s.onCharHit(ch)) return; // attrapée / consommée
        // Boule posée en hauteur (toit, tonneau, cadeau…) : « prise dans la neige », on ne la pousse pas dans le vide
        if (s.supported && s.pos.y - r > 0.5 && s.vel.lengthSq() < 0.5) continue;
        const d = Math.sqrt(d2) || 1e-4;
        const nx = dx / d, nz = dz / d;
        s.pos.x = ch.pos.x + nx * R;
        s.pos.z = ch.pos.z + nz * R;
        const cv = ch.vel.x * nx + ch.vel.z * nz;
        const sv = s.vel.x * nx + s.vel.z * nz;
        if (sv < cv) {
          const kick = Math.min(6, (cv - sv) * 1.2);
          s.vel.x += nx * kick;
          s.vel.z += nz * kick;
          if (support) s.vel.y += Math.min(3, Math.abs(cv) * 0.3);
          if (kick > 2) this.onEvent('kick', { s, ch, impact: kick });
        }
      }
    }

    // Boules entre elles
    for (const o of this.spheres) {
      if (o === s || o.state !== 'free' || o.id < s.id) continue;
      const dx = o.pos.x - s.pos.x, dy = o.pos.y - s.pos.y, dz = o.pos.z - s.pos.z;
      const R = o.r + r, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= R * R || d2 < 1e-10) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, ny = dy / d, nz = dz / d;
      const pen = R - d;
      const mt = s.mass + o.mass;
      s.pos.x -= nx * pen * (o.mass / mt);
      s.pos.y -= ny * pen * (o.mass / mt);
      s.pos.z -= nz * pen * (o.mass / mt);
      o.pos.x += nx * pen * (s.mass / mt);
      o.pos.y += ny * pen * (s.mass / mt);
      o.pos.z += nz * pen * (s.mass / mt);
      const rv = (o.vel.x - s.vel.x) * nx + (o.vel.y - s.vel.y) * ny + (o.vel.z - s.vel.z) * nz;
      if (rv < 0) {
        const j = (-(1 + 0.5) * rv) / (1 / s.mass + 1 / o.mass);
        s.vel.x -= (j / s.mass) * nx;
        s.vel.y -= (j / s.mass) * ny;
        s.vel.z -= (j / s.mass) * nz;
        o.vel.x += (j / o.mass) * nx;
        o.vel.y += (j / o.mass) * ny;
        o.vel.z += (j / o.mass) * nz;
        if (-rv > 2) this.onEvent('sphereImpact', { s, impact: -rv });
      }
    }

    if (support) {
      const fr = this.isIce(s.pos.x, s.pos.z) ? 0.15 : s.rolling;
      const m = Math.exp(-fr * dt);
      s.vel.x *= m;
      s.vel.z *= m;
      if (s.vel.x * s.vel.x + s.vel.z * s.vel.z < 0.0025) {
        s.vel.x = 0;
        s.vel.z = 0;
      }
    }
    s.supported = support;
    if (s.ignoreT > 0) s.ignoreT -= dt;
  }

  // ---------------------------------------------------------------- requêtes
  /** Lancer de rayon contre les colliders statiques (utilisé par la caméra). */
  raycast(ox, oy, oz, dx, dy, dz, maxT) {
    let best = maxT;
    for (const c of this.statics.concat(this.camOnly)) {
      if (!c.enabled || c.noCam) continue;
      if (c.kind === 'box') {
        let tmin = 0, tmax = best;
        const axes = [
          [ox, dx, c.minX, c.maxX],
          [oy, dy, c.minY, c.maxY],
          [oz, dz, c.minZ, c.maxZ],
        ];
        let hit = true;
        for (const [o, d, mn, mx] of axes) {
          if (Math.abs(d) < 1e-8) {
            if (o < mn || o > mx) { hit = false; break; }
          } else {
            let t1 = (mn - o) / d, t2 = (mx - o) / d;
            if (t1 > t2) [t1, t2] = [t2, t1];
            if (t1 > tmin) tmin = t1;
            if (t2 < tmax) tmax = t2;
            if (tmin > tmax) { hit = false; break; }
          }
        }
        if (hit && tmin > 0.05 && tmin < best) best = tmin;
      } else {
        const fx = ox - c.x, fz = oz - c.z;
        const a = dx * dx + dz * dz;
        if (a < 1e-8) continue;
        const b = 2 * (fx * dx + fz * dz);
        const cc = fx * fx + fz * fz - c.r * c.r;
        const disc = b * b - 4 * a * cc;
        if (disc < 0) continue;
        const t = (-b - Math.sqrt(disc)) / (2 * a);
        if (t > 0.05 && t < best) {
          const y = oy + dy * t;
          if (y >= c.minY && y <= c.maxY) best = t;
        }
      }
    }
    return best;
  }

  /** Poids total posé sur une zone (plaque de pression). */
  weightOn(minX, maxX, minZ, maxZ, topY) {
    let w = 0;
    const inside = (x, z) => x > minX && x < maxX && z > minZ && z < maxZ;
    const baseOf = (ch) => {
      let b = ch, guard = 0;
      while (b.groundRef && b.groundRef.isCharacter && guard++ < 3) b = b.groundRef;
      return b;
    };
    for (const ch of this.characters) {
      if (!ch.grounded) continue;
      const b = baseOf(ch);
      if (b.grounded && Math.abs(b.pos.y - topY) < 0.2 && inside(b.pos.x, b.pos.z)) w += ch.weight;
    }
    for (const k of this.crates) {
      if (k.carried || !k.grounded) continue;
      if (Math.abs(k.pos.y - k.hy - topY) < 0.2 && inside(k.pos.x, k.pos.z)) w += k.weight;
    }
    return w;
  }
}

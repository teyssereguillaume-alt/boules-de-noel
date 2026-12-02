// Interactions des lutins avec le monde : ramasser, porter, lancer, accrocher, parler,
// tirer un levier, soulever une caisse, attraper au vol…
import * as THREE from 'three';
import { NPC_LINES } from './dialogues.js';
import { GRAVITY } from './physics.js';
import { LAYOUT2 } from './world2.js';

const _v = new THREE.Vector3();
const _f = new THREE.Vector3();

export class Interactions {
  constructor(game) {
    this.game = game;
    this.actions = { 1: null, 2: null };
    this.npcLineIdx = {};
  }

  reset() {
    this.actions = { 1: null, 2: null };
  }

  /** Cherche l'action la plus pertinente pour un joueur. */
  findAction(p) {
    const g = this.game;
    const tree = g.world.tree;
    if (p.carrying) {
      const c = p.carrying;
      if (c.kind === 'ornament' && c.hangable && tree.inHangZone(p.pos) && p.pos.y < 2.5) return { type: 'hang', label: 'Accrocher au sapin' };
      // donner la carotte, etc.
      let special = null, sb = Infinity;
      g.side.findActions(p, (a, d, prio) => { if (d + prio < sb) { sb = d + prio; special = a; } });
      if (special && special.type !== 'hint') return special;
      if (c.kind === 'ornament' && c.type === 'petanque') {
        return { type: 'charge', label: p.charging >= 0 ? 'Relâchez pour lancer !' : 'Maintenir pour doser, relâcher pour lancer' };
      }
      if (c.kind === 'crate') {
        const moving = Math.hypot(p.vel.x, p.vel.z) > 1.2;
        return { type: 'throw', label: moving ? 'Lancer la caisse' : 'Poser la caisse' };
      }
      const aim = this.aimTarget(p);
      const lbl = !aim ? 'Lancer' : aim.kind === 'tree' ? 'Lancer dans le sapin !' : aim.kind === 'point' ? aim.label || (c.type === 'sticky' ? 'Viser la cloche !' : 'Viser le mur de glace !') : `Passer à ${aim.player.name}`;
      return { type: 'throw', label: lbl };
    }
    const chest = _v.set(p.pos.x, p.pos.y + 0.7, p.pos.z);
    let best = null, bestScore = Infinity;
    const consider = (a, d, prio) => {
      const score = d + prio;
      if (score < bestScore) { bestScore = score; best = a; }
    };
    const f = p.forward(_f);
    for (const o of g.ornaments) {
      if (o.state !== 'free' && o.state !== 'fixed') continue;
      const dy = o.pos.y - p.pos.y;
      const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (o.state === 'fixed') {
        // objet suspendu : il faut sauter pour l'attraper
        if (d > 1.3 || dy < -0.5 || dy > 3.2) continue;
        if (p.grounded || dy > 2.4) {
          consider({ type: 'hint', label: `Sautez pour décrocher ${o.T.the} ${o.name}` }, d, 1);
          continue;
        }
      } else if (dy < -0.5 || dy > 1.7) continue;
      if (d > p.radius + o.r + (o.reach || 1.0)) continue;
      const facing = d > 0.01 ? (dx * f.x + dz * f.z) / d : 1;
      const label = o.state === 'fixed' ? `Décrocher ${o.T.the} ${o.name}` : `Ramasser ${o.T.the} ${o.name}`;
      consider({ type: 'pickup', obj: o, label }, d - facing * 0.3, o.type === 'petanque' ? 0.2 : 0);
    }
    g.side.findActions(p, consider);
    g.zones.findActions(p, consider);
    const lever = g.world.lever;
    if (lever && !lever.pulled) {
      const d = Math.hypot(lever.pos.x - p.pos.x, lever.pos.z - p.pos.z);
      if (d < 1.8 && Math.abs(lever.pos.y - p.pos.y) < 1.0) consider({ type: 'lever', label: 'Tirer le levier' }, d, 0.1);
    }
    for (const npc of Object.values(g.world.npcs)) {
      const d = Math.hypot(npc.pos.x - p.pos.x, npc.pos.z - p.pos.z);
      if (d < npc.talkRadius && Math.abs(p.pos.y - npc.pos.y) < 2.5) {
        if (g.zones.current !== 'village') break;
        const names = { santa: 'au Père Noël', kevin: 'à Kévin', ginette: 'à Mémé Ginette', jeanmi: 'à Jean-Mi', jacky: 'à Tonton Jacky', maire: 'à Monsieur le Maire', momo: 'à Momo', rudolphe: 'à Rudolphe', croquette: 'Caresser Croquette' };
        const lbl = npc.id === 'croquette' ? names.croquette : `Parler ${names[npc.id] || ''}`;
        consider({ type: 'talk', npc, label: lbl }, d, 0.6);
      }
    }
    for (const k of g.crates) {
      if (k.carried) continue;
      const qx = Math.max(k.pos.x - k.hx, Math.min(p.pos.x, k.pos.x + k.hx));
      const qz = Math.max(k.pos.z - k.hz, Math.min(p.pos.z, k.pos.z + k.hz));
      const d = Math.hypot(p.pos.x - qx, p.pos.z - qz);
      if (d > p.radius + 0.7) continue;
      const bottom = k.pos.y - k.hy, top = k.pos.y + k.hy;
      if (bottom > p.pos.y + 0.8 || top < p.pos.y - 0.2) continue;
      if (k.heavy) {
        consider({ type: 'hint', label: p.S.canPushHeavy ? 'Avancez pour pousser la caisse' : 'Trop lourd… Gégé peut la pousser' }, d, 1.5);
      } else if (p.S.canLift) {
        consider({ type: 'lift', obj: k, label: 'Soulever la caisse' }, d, 0.4);
      } else {
        consider({ type: 'denied', obj: k, label: 'Soulever la caisse (trop lourd !)' }, d, 0.8);
      }
    }
    const gb = g.giant;
    if (gb && gb.state === 'free' && g.world.gate.open) {
      const d = Math.hypot(gb.pos.x - p.pos.x, gb.pos.z - p.pos.z) - gb.r;
      if (d < 1.4) consider({ type: 'hint', label: 'Poussez à deux pour la faire rouler' }, d, 2);
    }
    return best;
  }

  /** Cible d'un lancer assisté : le sapin ou le coéquipier, si on les regarde. */
  aimTarget(p) {
    const g = this.game;
    const f = p.forward(_f);
    const tree = g.world.tree;
    let best = null, bestDot = -1;
    const tx = tree.center.x - p.pos.x, tz = tree.center.z - p.pos.z;
    const td = Math.hypot(tx, tz);
    const c = p.carrying;
    if (c && c.kind === 'ornament' && c.hangable && td < 19 && td > 1) {
      const dot = (tx * f.x + tz * f.z) / td;
      if (dot > Math.cos((42 * Math.PI) / 180)) { best = { kind: 'tree', dist: td }; bestDot = dot; }
    }
    // confiture -> cloches du carillon ; pétard -> mur de glace
    const aimAt = (pos, maxD, cone, label) => {
      const ax = pos.x - p.pos.x, az = pos.z - p.pos.z;
      const ad = Math.hypot(ax, az);
      if (ad > maxD || ad < 1) return;
      const dot = (ax * f.x + az * f.z) / ad;
      if (dot > Math.cos((cone * Math.PI) / 180) && dot > bestDot) { best = { kind: 'point', pos: pos.clone(), dist: ad, label }; bestDot = dot; }
    };
    g.zones.aimPoints(p, c, aimAt);
    if (c && c.type === 'sticky' && !g.side.remiseOpen) {
      for (const b of g.world.bells) if (!b.active) aimAt(b.pos.clone().add(new THREE.Vector3(0, -0.1, 0.25)), 16, 25);
    }
    if (c && c.type === 'explosive' && !g.world.iceWall.broken) aimAt(g.world.iceWall.center.clone().add(new THREE.Vector3(0, -0.9, 0)), 16, 35);
    const o = g.players.find((q) => q !== p);
    if (o && !o.carrying && o.canAct) {
      const ox = o.pos.x - p.pos.x, oz = o.pos.z - p.pos.z;
      const od = Math.hypot(ox, oz);
      if (od > 1.5 && od < 15) {
        const dot = (ox * f.x + oz * f.z) / od;
        // le coéquipier est prioritaire s'il est plus dans l'axe que le sapin
        if (dot > Math.cos((28 * Math.PI) / 180) && dot > bestDot) best = { kind: 'player', player: o, dist: od };
      }
    }
    return best;
  }

  update(dt = 1 / 60) {
    const g = this.game;
    for (const p of g.players) {
      const input = g.input.players[p.id];
      // Pétanque : on maintient pour doser la force, on relâche pour lancer
      if (p.carrying && p.carrying.type === 'petanque' && p.canAct) {
        if (input.interactPressed) p.charging = 0;
        if (p.charging >= 0) {
          if (input.interactHeld) {
            p.chargeT = (p.chargeT || 0) + dt;
            p.charging = 0.5 - 0.5 * Math.cos(p.chargeT * 2.6); // va-et-vient
          } else {
            this.throwPetanque(p, p.charging);
            p.charging = -1;
            p.chargeT = 0;
          }
        }
      } else {
        p.charging = -1;
        p.chargeT = 0;
      }
      const a = p.canAct ? this.findAction(p) : null;
      this.actions[p.id] = a;
      if (input.interactPressed && p.canAct && a && a.type !== 'charge') this.execute(p, a);
    }
  }

  throwPetanque(p, power) {
    const g = this.game;
    const o = p.carrying;
    if (!o) return;
    p.startAction('throw', 0.35);
    p.carrying = null;
    const f = p.forward(_f);
    // on lance « à la cuillère », depuis la main (pas au-dessus de la tête)
    o.pos.set(p.pos.x + f.x * 0.55, p.pos.y + 0.9, p.pos.z + f.z * 0.55);
    // léger magnétisme vers le cochonnet si on vise à peu près dans sa direction
    const [kx, kz] = LAYOUT2.boulodrome.cochonnet;
    let dx = f.x, dz = f.z;
    const cx = kx - p.pos.x, cz = kz - p.pos.z;
    const cd = Math.hypot(cx, cz);
    if (cd > 1 && (cx * f.x + cz * f.z) / cd > Math.cos(0.35)) { dx = cx / cd; dz = cz / cd; }
    const v = 1.5 + power * 12;
    o.state = 'free';
    o.vel.set(dx * v, 2.6 + power * 1.6, dz * v);
    o.thrownBy = p;
    o.thrownT = 0;
    o.ignore = p;
    o.ignoreT = 0.3;
    o.judged = false;
    g.side.onPetanqueThrow(o);
    g.audio.play('throw');
  }

  execute(p, a) {
    const g = this.game;
    if (g.side.execute(p, a)) return;
    if (g.zones.execute(p, a)) return;
    switch (a.type) {
      case 'pickup': {
        const o = a.obj;
        if (o.toHotte) {
          p.startAction('pickup', 0.28);
          g.zones.storeInHotte(o, p);
          break;
        }
        const wasFixed = o.state === 'fixed';
        o.state = 'carried';
        o.thrownBy = null;
        o.applyVisibility();
        p.carrying = o;
        p.startAction('pickup', 0.28);
        g.audio.play('pickup');
        if (o.type === 'light') {
          g.audio.play('disco');
          if (wasFixed) g.npcSay(g.world.npcs.momo, g.picker.pick('momoDisco', ['Hé ! Ma boule à facettes ! Bon, prenez-la, mais ramenez-la entière.', 'Prenez-la, de toute façon y\'a plus de karaoké depuis l\'incident de 2011.']), p, 3.5);
          else g.bark(p, 'discoTake', 0.6);
        } else if (o.type === 'explosive') {
          g.bark(p, 'petardTake', 0.6);
        } else if (o.type === 'petanque') {
          g.bark(p, 'petanqueTake', 0.4);
        } else if (o.type === 'carrot') {
          g.bark(p, 'carrotTake', 0.5);
        } else if (o.type === 'gold') {
          g.audio.play('gold');
          g.bark(p, 'pickupGold', 1);
        } else if (p.kind === 'gege' && !this.saidFirst) {
          this.saidFirst = true;
          g.bark(p, 'firstPickupGege', 1, true);
          setTimeout(() => g.bark(g.players.find((q) => q.kind === 'dede'), 'firstPickupGegeReply', 1, true), 1900);
        } else g.bark(p, 'pickup_' + p.kind, 0.35);
        break;
      }
      case 'lift': {
        const k = a.obj;
        k.carried = true;
        k.vel.set(0, 0, 0);
        p.carrying = k;
        p.startAction('pickup', 0.4);
        g.audio.play('liftCrate');
        g.bark(p, 'crateLift', 0.5);
        break;
      }
      case 'denied':
        p.startAction('denied', 0.7);
        g.audio.play('denied');
        g.bark(p, 'crateDenied', 1);
        break;
      case 'hang':
        this.hang(p.carrying, p, false);
        p.carrying = null;
        p.startAction('throw', 0.3);
        break;
      case 'throw':
        this.throwCarried(p);
        break;
      case 'talk':
        this.talk(p, a.npc);
        break;
      case 'lever':
        g.onLeverAttempt(p);
        break;
      default:
        break;
    }
  }

  hang(o, p, thrown) {
    const g = this.game;
    const slot = g.world.tree.takeSlot(o.pos);
    if (!slot) return;
    o.thrownBy = null;
    o.hangTo(slot, () => {
      g.effects.sparkleBurst(slot, o.type === 'gold' ? 0xffd34d : 0xff5d6c, 30, 4);
    });
    g.audio.play('hang');
    if (o.type === 'gold') g.audio.play('gold');
    g.bark(p, thrown ? 'hangThrow' : 'hang', thrown ? 0.9 : 0.55);
    g.missions.onHang(o, p, thrown);
  }

  throwCarried(p) {
    const g = this.game;
    const o = p.carrying;
    if (!o) return;
    const aim = o.kind === 'ornament' ? this.aimTarget(p) : null; // avant de lâcher l'objet
    p.carrying = null;
    p.startAction('throw', 0.35);
    const f = p.forward(_f);
    if (o.kind === 'crate') {
      const moving = Math.hypot(p.vel.x, p.vel.z) > 1.2;
      o.carried = false;
      o.grounded = false;
      if (moving) {
        o.vel.set(f.x * 5.5 + p.vel.x * 0.4, 4.5, f.z * 5.5 + p.vel.z * 0.4);
      } else {
        o.pos.set(p.pos.x + f.x * (p.radius + o.hx + 0.2), p.pos.y + o.hy + 0.6, p.pos.z + f.z * (p.radius + o.hx + 0.2));
        o.vel.set(0, 0, 0);
      }
      g.audio.play('throw');
      return;
    }
    // Boule
    if (o.type === 'petanque') {
      p.carrying = o;
      this.throwPetanque(p, 0.5);
      return;
    }
    p.carrying = o;
    p.holdPoint(o.pos);
    p.carrying = null;
    o.state = 'free';
    o.thrownBy = p;
    o.thrownT = 0;
    o.ignore = p;
    o.ignoreT = 0.3;
    if (aim && aim.kind === 'point') {
      this.ballistic(o, aim.pos, Math.max(0.45, Math.min(1.1, aim.dist / 12)));
    } else if (aim && aim.kind === 'tree') {
      const tree = g.world.tree;
      const ty = Math.min(7.5, 2.6 + aim.dist * 0.22);
      const r = tree.radiusAt(ty);
      const dx = tree.center.x - o.pos.x, dz = tree.center.z - o.pos.z;
      const d = Math.hypot(dx, dz);
      const target = new THREE.Vector3(o.pos.x + (dx / d) * (d - r * 0.5), ty, o.pos.z + (dz / d) * (d - r * 0.5));
      this.ballistic(o, target, Math.max(0.45, Math.min(1.2, d / 11)));
    } else if (aim && aim.kind === 'player') {
      const q = aim.player;
      const lead = 0.4;
      const target = new THREE.Vector3(q.pos.x + q.vel.x * lead, q.pos.y + 1.0, q.pos.z + q.vel.z * lead);
      this.ballistic(o, target, Math.max(0.4, aim.dist / 13));
    } else {
      const pw = p.S.throwPower;
      o.vel.set(f.x * 9 * pw + p.vel.x * 0.5, 5.5, f.z * 9 * pw + p.vel.z * 0.5);
    }
    g.audio.play('throw');
    g.stats.throws[p.id]++;
  }

  ballistic(o, target, t) {
    o.vel.set((target.x - o.pos.x) / t, (target.y - o.pos.y) / t + 0.5 * GRAVITY * t, (target.z - o.pos.z) / t);
  }

  /** Une boule lancée touche un lutin : il l'attrape s'il a les mains libres, sinon… bonk. */
  onOrnamentHitsChar(o, ch) {
    const g = this.game;
    if (!o.thrownBy || o.thrownBy === ch) return false;
    const speed = o.vel.length();
    if (speed < 2.5) return false;
    if (o.type === 'sticky' || o.type === 'explosive') {
      const r = g.specials.onCharHit(o, ch);
      if (r === true) return true;
    }
    if (!ch.carrying && ch.canAct) {
      o.state = 'carried';
      o.thrownBy = null;
      ch.carrying = o;
      ch.startAction('pickup', 0.2);
      g.audio.play('catch');
      g.bark(ch, o.type === 'explosive' ? 'hotPotato' : 'catch', 0.9);
      g.stats.passes++;
      return true;
    }
    ch.stun = 1.1;
    o.vel.multiplyScalar(-0.3);
    o.thrownBy = null;
    g.audio.play('bonk');
    g.comic(ch.pos, 'BONK !', '#ffd34d', ch.height + 0.5);
    g.bark(ch, 'hitByBall', 1, true);
    return false;
  }

  talk(p, npc, auto = false) {
    const g = this.game;
    let pool;
    const L = npc.lines ? { any: npc.lines } : NPC_LINES[npc.id];
    if (npc.id === 'santa') pool = L[g.missions.phaseKey()] || L.collect;
    else pool = L.any;
    const key = npc.id + ':' + g.missions.phaseKey();
    const i = this.npcLineIdx[key] || 0;
    let text = g.side.talkOverride(npc, p);
    if (!text) {
      this.npcLineIdx[key] = (i + 1) % pool.length;
      text = pool[i];
    }
    text = text.replace('{n}', String(Math.max(0, g.missions.required - g.missions.redHung)));
    if (npc.id === 'croquette') g.audio.play('meow');
    if (npc.id === 'rudolphe') g.audio.play('reindeer');
    g.npcSay(npc, text, p);
    if (!auto) {
      p.lookTarget = npc.pos;
      setTimeout(() => { if (p.lookTarget === npc.pos) p.lookTarget = null; }, 2500);
    }
  }
}

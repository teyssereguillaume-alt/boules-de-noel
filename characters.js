// Modèles 3D des personnages, construits à partir de formes géométriques,
// et animation procédurale (marche, course, saut, chute, ramassage, lancer, victoire…).
import * as THREE from 'three';
import { sweaterGege, sweaterDede, stripes, tricolor, signTexture } from './textures.js';
import { damp, dampAngle, clamp } from './utils.js';

const SKIN = 0xf2c4a2;
const _soot = new THREE.Color(0x2a2522);

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0, ...opts });
}
function mesh(geo, mat, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = false;
  return m;
}

const MATS = {};
function shared(name, make) {
  if (!MATS[name]) MATS[name] = make();
  return MATS[name];
}

/**
 * Construit un personnage humanoïde stylisé.
 * Toutes les mesures sont en mètres ; l'origine est aux pieds, le personnage regarde vers +Z.
 */
export function buildHumanoid(cfg) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  const hips = new THREE.Group();
  hips.position.y = cfg.legLen;
  bodyPivot.add(hips);

  const white = shared('white', () => std(0xffffff, { roughness: 0.9 }));
  const black = shared('black', () => std(0x161616, { roughness: 0.25 }));
  // matériau de peau propre à chaque personnage (on peut le noircir de suie)
  const skin = std(cfg.skin || SKIN, { roughness: 0.6 });
  const gold = shared('gold', () => std(0xf5c542, { roughness: 0.25, metalness: 0.8 }));

  // ---- Torse
  const torso = mesh(new THREE.SphereGeometry(cfg.bodyR, 32, 24), cfg.bodyMat);
  torso.scale.set(...cfg.bodyScale);
  torso.position.y = cfg.bodyY - cfg.legLen;
  hips.add(torso);
  const bodyHalfX = cfg.bodyR * cfg.bodyScale[0];
  const bodyHalfZ = cfg.bodyR * cfg.bodyScale[2];
  const bodyHalfY = cfg.bodyR * cfg.bodyScale[1];

  if (cfg.belt) {
    const belt = mesh(new THREE.TorusGeometry(1, 0.055 / bodyHalfX, 8, 32), black);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(bodyHalfX * 0.99, bodyHalfZ * 0.99, bodyHalfX);
    belt.position.y = torso.position.y - bodyHalfY * 0.18;
    hips.add(belt);
    const buckle = mesh(new THREE.BoxGeometry(0.16, 0.12, 0.05), gold);
    buckle.position.set(0, belt.position.y, bodyHalfZ * 0.97);
    hips.add(buckle);
  }
  if (cfg.furBands) {
    const furTop = mesh(new THREE.TorusGeometry(1, 0.07 / bodyHalfX, 8, 32), white);
    furTop.rotation.x = Math.PI / 2;
    furTop.scale.set(bodyHalfX * 0.98, bodyHalfZ * 0.98, bodyHalfX);
    furTop.position.y = torso.position.y - bodyHalfY * 0.78;
    hips.add(furTop);
    const front = mesh(new THREE.BoxGeometry(0.12, bodyHalfY * 1.6, 0.06), white);
    front.position.set(0, torso.position.y - 0.05, bodyHalfZ * 0.93);
    front.rotation.x = -0.12;
    hips.add(front);
  }
  if (cfg.apron) {
    const apron = mesh(new THREE.SphereGeometry(cfg.bodyR * 1.01, 24, 16, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.35, Math.PI * 0.55), shared('apron', () => std(0xf4efe6, { side: THREE.DoubleSide })));
    apron.scale.set(...cfg.bodyScale);
    apron.position.y = torso.position.y;
    hips.add(apron);
  }

  // ---- Tête
  const headPivot = new THREE.Group();
  headPivot.position.y = cfg.headY - cfg.legLen;
  hips.add(headPivot);
  const head = mesh(new THREE.SphereGeometry(cfg.headR, 32, 24), skin);
  headPivot.add(head);
  const fz = cfg.headR; // avant du visage

  const noseMat = cfg.noseGlow
    ? std(cfg.nose, { roughness: 0.3, emissive: cfg.nose, emissiveIntensity: 1.6 })
    : shared('nose-' + cfg.nose, () => std(cfg.nose, { roughness: 0.35 }));
  const nose = mesh(new THREE.SphereGeometry(cfg.noseR, 20, 16), noseMat);
  nose.position.set(0, -0.02, fz * 0.98);
  nose.scale.set(1, 0.9, 1.05);
  headPivot.add(nose);
  if (cfg.snout) {
    const sn = mesh(new THREE.SphereGeometry(cfg.headR * 0.55, 16, 12), std(cfg.snout, { roughness: 0.7 }));
    sn.scale.set(0.9, 0.75, 1.1);
    sn.position.set(0, -cfg.headR * 0.25, fz * 0.85);
    headPivot.add(sn);
    nose.position.set(0, -cfg.headR * 0.12, fz * 1.42);
  }

  const eyes = [];
  for (const sx of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(sx * cfg.headR * 0.36, cfg.headR * 0.2, fz * 0.83);
    const white2 = mesh(new THREE.SphereGeometry(cfg.headR * 0.27, 16, 12), shared('eyewhite', () => std(0xffffff, { roughness: 0.25 })));
    white2.scale.set(0.95, 1.15, 0.6);
    eye.add(white2);
    const pupil = mesh(new THREE.SphereGeometry(cfg.headR * 0.13, 12, 10), black);
    pupil.position.set(0, -0.01, cfg.headR * 0.14);
    eye.add(pupil);
    const glint = mesh(new THREE.SphereGeometry(cfg.headR * 0.04, 8, 6), white, false);
    glint.position.set(cfg.headR * 0.04, cfg.headR * 0.05, cfg.headR * 0.22);
    eye.add(glint);
    headPivot.add(eye);
    const brow = mesh(new THREE.BoxGeometry(cfg.headR * 0.42, cfg.headR * 0.09, cfg.headR * 0.08), shared('brow-' + cfg.hair, () => std(cfg.hair || 0x5a3a22)));
    brow.position.set(sx * cfg.headR * 0.36, cfg.headR * 0.55, fz * 0.86);
    headPivot.add(brow);
    eyes.push({ g: eye, pupil, brow, sx });
  }
  if (cfg.cheeks) {
    for (const sx of [-1, 1]) {
      const ch = mesh(new THREE.SphereGeometry(cfg.headR * 0.18, 12, 10), shared('cheek', () => std(0xff8a80, { transparent: true, opacity: 0.55, roughness: 0.6 })), false);
      ch.scale.set(1, 0.6, 0.3);
      ch.position.set(sx * cfg.headR * 0.62, -cfg.headR * 0.12, fz * 0.78);
      headPivot.add(ch);
    }
  }

  const mouth = new THREE.Group();
  mouth.position.set(0, -cfg.headR * 0.42, fz * 0.9);
  const smile = mesh(new THREE.TorusGeometry(cfg.headR * 0.24, cfg.headR * 0.05, 8, 16, Math.PI), shared('mouth', () => std(0x6b1a1a, { roughness: 0.4 })), false);
  smile.rotation.z = Math.PI;
  mouth.add(smile);
  const oMouth = mesh(new THREE.SphereGeometry(cfg.headR * 0.17, 14, 10), shared('mouthIn', () => std(0x3a0d0d, { roughness: 0.5 })), false);
  oMouth.scale.set(1, 1.2, 0.4);
  oMouth.visible = false;
  mouth.add(oMouth);
  headPivot.add(mouth);

  if (cfg.ears === 'pointy') {
    for (const sx of [-1, 1]) {
      const ear = mesh(new THREE.ConeGeometry(cfg.headR * 0.24, cfg.headR * (cfg.bigEars ? 1.05 : 0.8), 10), skin);
      ear.position.set(sx * cfg.headR * 1.02, cfg.headR * 0.08, -0.02);
      ear.rotation.z = -sx * (Math.PI / 2 - 0.45);
      ear.scale.z = 0.55;
      headPivot.add(ear);
    }
  } else if (cfg.ears === 'round') {
    for (const sx of [-1, 1]) {
      const ear = mesh(new THREE.SphereGeometry(cfg.headR * 0.2, 10, 8), skin);
      ear.position.set(sx * cfg.headR * 0.98, 0, 0);
      ear.scale.set(0.5, 1, 0.8);
      headPivot.add(ear);
    }
  }

  if (cfg.mustache) {
    const mm = shared('stache-' + cfg.mustache.color, () => std(cfg.mustache.color, { roughness: 0.9 }));
    for (const sx of [-1, 1]) {
      const st = mesh(new THREE.CapsuleGeometry(cfg.headR * 0.09 * cfg.mustache.size, cfg.headR * 0.32 * cfg.mustache.size, 4, 8), mm);
      st.rotation.z = sx * (Math.PI / 2 - 0.35);
      st.position.set(sx * cfg.headR * 0.2 * cfg.mustache.size, -cfg.headR * 0.27, fz * 0.94);
      headPivot.add(st);
    }
  }
  if (cfg.goatee) {
    const gt = mesh(new THREE.ConeGeometry(cfg.headR * 0.1, cfg.headR * 0.35, 8), shared('brow-' + cfg.hair, () => std(cfg.hair)));
    gt.rotation.x = Math.PI;
    gt.position.set(0, -cfg.headR * 0.85, fz * 0.62);
    headPivot.add(gt);
  }
  if (cfg.beard) {
    const bm = white;
    const beard = new THREE.Group();
    const pts = [
      [0, -0.62, 0.62, 0.5], [-0.38, -0.5, 0.6, 0.4], [0.38, -0.5, 0.6, 0.4], [-0.62, -0.25, 0.45, 0.36],
      [0.62, -0.25, 0.45, 0.36], [0, -0.95, 0.45, 0.42], [-0.3, -0.85, 0.4, 0.36], [0.3, -0.85, 0.4, 0.36], [0, -1.25, 0.25, 0.3],
    ];
    for (const [x, y, z, r] of pts) {
      const b = mesh(new THREE.SphereGeometry(cfg.headR * r, 12, 10), bm);
      b.position.set(x * cfg.headR, y * cfg.headR, z * cfg.headR);
      beard.add(b);
    }
    for (const sx of [-1, 1]) {
      const st = mesh(new THREE.SphereGeometry(cfg.headR * 0.26, 12, 10), bm);
      st.scale.set(1.5, 0.7, 0.8);
      st.position.set(sx * cfg.headR * 0.28, -cfg.headR * 0.28, fz * 0.92);
      beard.add(st);
    }
    headPivot.add(beard);
    // la barbe cache la bouche classique : on la remonte un peu
    mouth.position.z += 0.02;
  }
  if (cfg.glasses) {
    const gm = shared('glasses', () => std(0x333333, { roughness: 0.3, metalness: 0.6 }));
    for (const sx of [-1, 1]) {
      const ring = mesh(new THREE.TorusGeometry(cfg.headR * 0.24, cfg.headR * 0.03, 6, 20), gm, false);
      ring.position.set(sx * cfg.headR * 0.36, cfg.headR * 0.2, fz * 1.02);
      headPivot.add(ring);
    }
  }
  if (cfg.hairBun) {
    const hm = shared('greyhair', () => std(0xc9c9cf, { roughness: 0.9 }));
    const cap = mesh(new THREE.SphereGeometry(cfg.headR * 1.05, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.45), hm);
    cap.rotation.x = -0.25;
    headPivot.add(cap);
    const bun = mesh(new THREE.SphereGeometry(cfg.headR * 0.42, 16, 12), hm);
    bun.position.set(0, cfg.headR * 0.85, -cfg.headR * 0.55);
    headPivot.add(bun);
  }

  // ---- Chapeau
  const hat = new THREE.Group();
  const hatSegs = [];
  if (cfg.hat && (cfg.hat.type === 'elf' || cfg.hat.type === 'santa')) {
    hat.position.y = cfg.headR * 0.45;
    hat.rotation.x = -0.15;
    headPivot.add(hat);
    const hm = shared('hat-' + cfg.hat.color, () => std(cfg.hat.color, { roughness: 0.85 }));
    const brim = mesh(new THREE.TorusGeometry(cfg.headR * 0.92, cfg.headR * 0.2, 10, 28), white);
    brim.rotation.x = Math.PI / 2;
    hat.add(brim);
    const R0 = cfg.headR * 0.95;
    const segDefs = cfg.hat.type === 'santa'
      ? [[R0, R0 * 0.7, cfg.headR * 0.8], [R0 * 0.7, R0 * 0.38, cfg.headR * 0.7], [R0 * 0.38, R0 * 0.08, cfg.headR * 0.7]]
      : [[R0, R0 * 0.62, cfg.headR * 0.9], [R0 * 0.62, R0 * 0.32, cfg.headR * 0.9], [R0 * 0.32, R0 * 0.05, cfg.headR * 1.1]];
    let parent = hat;
    for (const [rb, rt, h] of segDefs) {
      const pivot = new THREE.Group();
      parent.add(pivot);
      const seg = mesh(new THREE.CylinderGeometry(rt, rb, h, 18, 1, true), hm);
      seg.position.y = h / 2;
      pivot.add(seg);
      const next = new THREE.Group();
      next.position.y = h;
      pivot.add(next);
      hatSegs.push(pivot);
      pivot.userData.next = next; // chaque segment suivant est accroché au bout du précédent
      parent = next;
    }
    const pom = mesh(new THREE.SphereGeometry(cfg.headR * 0.26, 14, 12), white);
    hatSegs[hatSegs.length - 1].userData.next.add(pom);
    if (cfg.hat.bell) {
      const bell = mesh(new THREE.SphereGeometry(cfg.headR * 0.1, 10, 8), gold);
      bell.position.y = -cfg.headR * 0.22;
      hatSegs[hatSegs.length - 1].userData.next.add(bell);
    }
  } else if (cfg.hat && cfg.hat.type === 'cap') {
    hat.position.y = cfg.headR * 0.62;
    hat.rotation.x = -0.1;
    headPivot.add(hat);
    const cm = std(cfg.hat.color, { roughness: 0.8 });
    const dome = mesh(new THREE.SphereGeometry(cfg.headR * 1.02, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), cm);
    hat.add(dome);
    const visor = mesh(new THREE.BoxGeometry(cfg.headR * 1.3, 0.03, cfg.headR * 0.9), cm);
    visor.position.set(0, 0.0, cfg.headR * 1.1);
    hat.add(visor);
  } else if (cfg.hat && cfg.hat.type === 'beret') {
    hat.position.y = cfg.headR * 0.78;
    hat.rotation.z = 0.25;
    headPivot.add(hat);
    const b = mesh(new THREE.CylinderGeometry(cfg.headR * 1.05, cfg.headR * 0.95, cfg.headR * 0.28, 24), shared('beret', () => std(0x1c1c22, { roughness: 0.95 })));
    b.scale.z = 1;
    hat.add(b);
    const stalk = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 6), shared('beret', () => std(0x1c1c22)));
    stalk.position.y = cfg.headR * 0.17;
    hat.add(stalk);
  }

  // ---- Bras
  const arms = [];
  const shoulderY = torso.position.y + bodyHalfY * cfg.shoulderH;
  const armLen = cfg.armLen;
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * bodyHalfX * cfg.shoulderX, shoulderY, 0);
    hips.add(pivot);
    const arm = mesh(new THREE.CapsuleGeometry(cfg.armR, armLen, 4, 10), cfg.armMat);
    arm.position.y = -armLen / 2 - cfg.armR * 0.3;
    pivot.add(arm);
    const cuff = mesh(new THREE.TorusGeometry(cfg.armR * 1.05, cfg.armR * 0.45, 8, 16), cfg.cuffMat || white);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -armLen - cfg.armR * 0.2;
    pivot.add(cuff);
    const hand = mesh(new THREE.SphereGeometry(cfg.armR * 1.35, 14, 12), cfg.handMat || skin);
    hand.position.y = -armLen - cfg.armR * 1.1;
    hand.scale.set(1, 1.1, 0.9);
    pivot.add(hand);
    pivot.rotation.z = sx * 0.12;
    arms.push({ pivot, hand, sx });
  }

  // ---- Jambes
  const legs = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * cfg.hipX, cfg.legLen, 0);
    bodyPivot.add(pivot);
    const leg = mesh(new THREE.CapsuleGeometry(cfg.legR, Math.max(0.02, cfg.legLen - cfg.legR * 2), 4, 10), cfg.legMat);
    leg.position.y = -cfg.legLen / 2;
    pivot.add(leg);
    const shoe = new THREE.Group();
    shoe.position.y = -cfg.legLen + 0.02;
    pivot.add(shoe);
    const sm = shared('shoe-' + cfg.shoe, () => std(cfg.shoe, { roughness: 0.5 }));
    const foot = mesh(new THREE.SphereGeometry(cfg.footR, 16, 12), sm);
    foot.scale.set(1, 0.65, 1.7);
    foot.position.set(0, 0.03, cfg.footR * 0.5);
    shoe.add(foot);
    if (cfg.curlyShoes) {
      const curl = mesh(new THREE.TorusGeometry(cfg.footR * 0.45, cfg.footR * 0.22, 8, 12, Math.PI * 1.3), sm);
      curl.rotation.y = Math.PI / 2;
      curl.position.set(0, cfg.footR * 0.5, cfg.footR * 1.85);
      shoe.add(curl);
      const bell = mesh(new THREE.SphereGeometry(cfg.footR * 0.22, 8, 8), gold);
      bell.position.set(0, cfg.footR * 1.0, cfg.footR * 1.75);
      shoe.add(bell);
    }
    legs.push({ pivot, sx });
  }

  // ---- Extras (canne, chope…)
  if (cfg.extras) cfg.extras({ root, hips, headPivot, arms, torso, std, mesh, shared });

  // Étoiles « sonné » autour de la tête
  const stars = new THREE.Group();
  const starMat = shared('starstun', () => new THREE.MeshBasicMaterial({ color: 0xffe066 }));
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), starMat);
    s.position.set(Math.cos((i / 4) * Math.PI * 2) * 0.35, 0, Math.sin((i / 4) * Math.PI * 2) * 0.35);
    stars.add(s);
  }
  stars.position.y = cfg.headR * 1.4;
  stars.visible = false;
  headPivot.add(stars);

  root.traverse((o) => {
    if (o.isMesh) o.castShadow = o.castShadow !== false;
  });

  return { root, bodyPivot, hips, torso, headPivot, head, eyes, mouth, smile, oMouth, hat, hatSegs, arms, legs, stars, cfg, skinMat: skin };
}

// ------------------------------------------------------------------ configurations

export function buildGege() {
  const sweater = std(0xffffff, { map: sweaterGege(), roughness: 0.95 });
  const armMat = std(0x2f8f3e, { roughness: 0.95 });
  const legTex = stripes('#d32f2f', '#ffffff', 10);
  const legMat = std(0xffffff, { map: legTex, roughness: 0.9 });
  return new CharacterRig(
    buildHumanoid({
      bodyMat: sweater, bodyR: 0.47, bodyScale: [1.12, 0.98, 1.06], bodyY: 0.78, legLen: 0.34, legR: 0.12,
      headR: 0.33, headY: 1.33, noseR: 0.135, nose: 0xe8655a, hair: 0x4a2c17,
      hat: { type: 'elf', color: 0xc62828, bell: true }, ears: 'pointy', cheeks: true,
      mustache: { color: 0x4a2c17, size: 1.25 },
      armMat, armR: 0.1, armLen: 0.3, shoulderX: 0.86, shoulderH: 0.55,
      handMat: std(0xf2b632, { roughness: 0.9 }), legMat, hipX: 0.2, footR: 0.13, shoe: 0x2e7d32, curlyShoes: true, belt: true,
    }),
    { name: 'gege' }
  );
}

export function buildDede() {
  const sweater = std(0xffffff, { map: sweaterDede(), roughness: 0.95 });
  const armMat = std(0xc0262d, { roughness: 0.95 });
  const legMat = std(0xffffff, { map: stripes('#2e7d32', '#ffffff', 12), roughness: 0.9 });
  return new CharacterRig(
    buildHumanoid({
      bodyMat: sweater, bodyR: 0.4, bodyScale: [0.74, 1.12, 0.7], bodyY: 0.9, legLen: 0.47, legR: 0.075,
      headR: 0.3, headY: 1.42, noseR: 0.115, nose: 0xf07c6c, hair: 0xd18b2f,
      hat: { type: 'elf', color: 0x2e7d32, bell: true }, ears: 'pointy', bigEars: true, cheeks: true, goatee: true,
      armMat, armR: 0.07, armLen: 0.36, shoulderX: 0.95, shoulderH: 0.62,
      handMat: std(0x1e88e5, { roughness: 0.9 }), legMat, hipX: 0.12, footR: 0.11, shoe: 0xc0262d, curlyShoes: true,
    }),
    { name: 'dede' }
  );
}

export function buildSanta() {
  const coat = std(0xc62828, { roughness: 0.8 });
  return new CharacterRig(
    buildHumanoid({
      bodyMat: coat, bodyR: 0.62, bodyScale: [1.08, 1.0, 1.08], bodyY: 1.05, legLen: 0.45, legR: 0.15,
      headR: 0.36, headY: 1.83, noseR: 0.12, nose: 0xf08070, hair: 0xf5f5f5,
      hat: { type: 'santa', color: 0xc62828 }, ears: 'round', cheeks: true, beard: true, glasses: true,
      armMat: coat, armR: 0.13, armLen: 0.42, shoulderX: 0.85, shoulderH: 0.55,
      handMat: std(0xf5f5f5, { roughness: 0.9 }), legMat: std(0xc62828), hipX: 0.24, footR: 0.17, shoe: 0x1a1a1a,
      belt: true, furBands: true,
    }),
    { name: 'santa', npc: true }
  );
}

export function buildGinette() {
  const dress = std(0x7b4fa0, { roughness: 0.9 });
  return new CharacterRig(
    buildHumanoid({
      bodyMat: dress, bodyR: 0.42, bodyScale: [1.0, 1.1, 0.95], bodyY: 0.72, legLen: 0.28, legR: 0.07,
      headR: 0.3, headY: 1.3, noseR: 0.1, nose: 0xe9967a, hair: 0xb0b0b8,
      hat: null, ears: 'round', cheeks: true, glasses: true, hairBun: true,
      armMat: std(0xd77fa1, { roughness: 0.95 }), armR: 0.075, armLen: 0.32, shoulderX: 0.85, shoulderH: 0.55,
      legMat: std(0xc9b8a8), hipX: 0.13, footR: 0.1, shoe: 0x5d4037,
      extras: ({ arms, mesh: m, std: s }) => {
        const cane = m(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 8), s(0x6d4c41));
        cane.position.set(0, -0.55, 0.12);
        arms[1].pivot.add(cane);
        const crook = m(new THREE.TorusGeometry(0.07, 0.025, 6, 12, Math.PI), s(0x6d4c41));
        crook.position.set(0.07, -0.08, 0.12);
        arms[1].pivot.add(crook);
      },
    }),
    { name: 'ginette', npc: true }
  );
}

export function buildJeanMi() {
  const shirt = std(0xffffff, { map: stripes('#1f3a68', '#ffffff', 12), roughness: 0.9 });
  return new CharacterRig(
    buildHumanoid({
      bodyMat: shirt, bodyR: 0.5, bodyScale: [1.05, 1.0, 1.02], bodyY: 0.92, legLen: 0.42, legR: 0.12,
      headR: 0.33, headY: 1.58, noseR: 0.14, nose: 0xd9443a, hair: 0x2b2b2b,
      hat: { type: 'beret' }, ears: 'round', cheeks: true, mustache: { color: 0x2b2b2b, size: 1.4 }, apron: true,
      armMat: std(0xffffff, { map: stripes('#1f3a68', '#ffffff', 8), roughness: 0.9 }), armR: 0.1, armLen: 0.36,
      shoulderX: 0.86, shoulderH: 0.55, legMat: std(0x37474f), hipX: 0.2, footR: 0.14, shoe: 0x3e2723,
      extras: ({ arms, mesh: m, std: s }) => {
        const mug = m(new THREE.CylinderGeometry(0.08, 0.07, 0.16, 12), s(0xffffff));
        mug.position.set(0, -0.52, 0.1);
        arms[0].pivot.add(mug);
        const wine = m(new THREE.CylinderGeometry(0.07, 0.07, 0.01, 12), s(0x7a1020, { roughness: 0.2 }));
        wine.position.set(0, -0.445, 0.1);
        arms[0].pivot.add(wine);
      },
    }),
    { name: 'jeanmi', npc: true }
  );
}

/** Tonton Jacky : survêt' en nylon, gourmette, moustache et lunettes de soleil (même la nuit). */
export function buildJacky() {
  const track = std(0x5e2a84, { roughness: 0.45, metalness: 0.1 });
  return new CharacterRig(
    buildHumanoid({
      bodyMat: track, bodyR: 0.56, bodyScale: [1.08, 0.98, 1.08], bodyY: 0.9, legLen: 0.42, legR: 0.12,
      headR: 0.33, headY: 1.62, noseR: 0.13, nose: 0xe25d4f, hair: 0x2b2b2b,
      hat: { type: 'cap', color: 0x1e88e5 }, ears: 'round', cheeks: true, mustache: { color: 0x3b2a1a, size: 1.5 },
      armMat: track, armR: 0.1, armLen: 0.36, shoulderX: 0.86, shoulderH: 0.55, legMat: track, hipX: 0.2, footR: 0.14, shoe: 0xffffff,
      extras: ({ headPivot, hips, arms, mesh: m, std: st }) => {
        const gold = st(0xf5c542, { roughness: 0.2, metalness: 1 });
        const chain = m(new THREE.TorusGeometry(0.22, 0.025, 6, 20), gold);
        chain.rotation.x = Math.PI / 2 + 0.3;
        chain.position.set(0, 0.52, 0.12);
        hips.add(chain);
        const medal = m(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12), gold);
        medal.rotation.x = Math.PI / 2;
        medal.position.set(0, 0.38, 0.47);
        hips.add(medal);
        const dark = st(0x111111, { roughness: 0.1, metalness: 0.5 });
        for (const sx of [-1, 1]) {
          const lens = m(new THREE.BoxGeometry(0.14, 0.08, 0.03), dark);
          lens.position.set(sx * 0.11, 0.07, 0.32);
          headPivot.add(lens);
        }
        const bridge = m(new THREE.BoxGeometry(0.08, 0.02, 0.02), dark);
        bridge.position.set(0, 0.09, 0.33);
        headPivot.add(bridge);
        // stripe blanche du survêt'
        const stripe = m(new THREE.BoxGeometry(0.03, 0.36, 0.03), st(0xffffff));
        stripe.position.set(0.11, -0.2, 0.0);
        arms[1].pivot.add(stripe);
        const glass = m(new THREE.CylinderGeometry(0.05, 0.04, 0.13, 10), st(0xfff3c4, { transparent: true, opacity: 0.75, roughness: 0.1 }));
        glass.position.set(0, -0.5, 0.08);
        arms[0].pivot.add(glass);
      },
    }),
    { name: 'jacky', npc: true }
  );
}

/** Monsieur le Maire, écharpe tricolore. */
export function buildMaire() {
  const suit = std(0x1e2638, { roughness: 0.7 });
  return new CharacterRig(
    buildHumanoid({
      bodyMat: suit, bodyR: 0.48, bodyScale: [1.0, 1.08, 0.95], bodyY: 0.98, legLen: 0.48, legR: 0.11,
      headR: 0.31, headY: 1.68, noseR: 0.11, nose: 0xe9967a, hair: 0x9e9e9e,
      hat: null, ears: 'round', cheeks: true, glasses: true, mustache: { color: 0x9e9e9e, size: 0.9 },
      armMat: suit, armR: 0.09, armLen: 0.38, shoulderX: 0.86, shoulderH: 0.58, legMat: suit, hipX: 0.17, footR: 0.13, shoe: 0x111111,
      extras: ({ headPivot, hips, mesh: m, std: st }) => {
        const sash = m(new THREE.TorusGeometry(0.5, 0.06, 6, 28), st(0xffffff, { map: tricolor(false), roughness: 0.7 }));
        sash.scale.set(1, 1.15, 0.95);
        sash.rotation.set(Math.PI / 2, 0.55, 0);
        sash.position.set(0, 0.0, 0);
        hips.add(sash);
        const hairM = st(0x9e9e9e, { roughness: 0.9 });
        for (const sx of [-1, 1]) {
          const tuft = m(new THREE.SphereGeometry(0.12, 10, 8), hairM);
          tuft.scale.set(0.7, 1, 1.2);
          tuft.position.set(sx * 0.27, 0.08, -0.05);
          headPivot.add(tuft);
        }
        const tie = m(new THREE.BoxGeometry(0.08, 0.3, 0.03), st(0xb71c1c));
        tie.position.set(0, 0.25, 0.46);
        hips.add(tie);
      },
    }),
    { name: 'maire', npc: true }
  );
}

/** Momo, patron du PMU « Le Grelot ». */
export function buildMomo() {
  const shirt = std(0xf5f5f0, { roughness: 0.8 });
  return new CharacterRig(
    buildHumanoid({
      bodyMat: std(0x2b2b33, { roughness: 0.7 }), bodyR: 0.48, bodyScale: [1.02, 1.0, 1.0], bodyY: 0.94, legLen: 0.44, legR: 0.11,
      headR: 0.32, headY: 1.6, noseR: 0.12, nose: 0xd98a6c, hair: 0x222222,
      hat: null, ears: 'round', cheeks: true, mustache: { color: 0x222222, size: 1.2 },
      armMat: shirt, armR: 0.095, armLen: 0.36, shoulderX: 0.88, shoulderH: 0.56, legMat: std(0x222222), hipX: 0.18, footR: 0.13, shoe: 0x111111,
      extras: ({ headPivot, hips, arms, mesh: m, std: st }) => {
        const bow = st(0xb71c1c);
        for (const sx of [-1, 1]) {
          const w = m(new THREE.ConeGeometry(0.06, 0.12, 4), bow);
          w.rotation.z = sx * Math.PI / 2;
          w.position.set(sx * 0.06, 0.48, 0.38);
          hips.add(w);
        }
        const hairM = st(0x222222, { roughness: 0.9 });
        for (const sx of [-1, 1]) {
          const tuft = m(new THREE.SphereGeometry(0.11, 10, 8), hairM);
          tuft.position.set(sx * 0.28, 0.05, -0.08);
          headPivot.add(tuft);
        }
        const towel = m(new THREE.BoxGeometry(0.16, 0.02, 0.5), st(0xffffff, { roughness: 1 }));
        towel.position.set(0, 0.02, 0.0);
        arms[1].pivot.add(towel);
      },
    }),
    { name: 'momo', npc: true }
  );
}

/** Rudolphe, renne gréviste (debout sur ses pattes arrière, avec sa pancarte). */
export function buildRudolphe() {
  const fur = std(0x8d5a3b, { roughness: 0.95 });
  return new CharacterRig(
    buildHumanoid({
      bodyMat: fur, bodyR: 0.5, bodyScale: [0.95, 1.12, 0.9], bodyY: 1.02, legLen: 0.55, legR: 0.1,
      headR: 0.32, headY: 1.78, noseR: 0.12, nose: 0xff1a1a, noseGlow: true, hair: 0x5d3a22, skin: 0x8d5a3b, snout: 0xd7b58c,
      hat: null, ears: 'pointy', bigEars: true, cheeks: false,
      armMat: fur, armR: 0.09, armLen: 0.4, shoulderX: 0.85, shoulderH: 0.6, legMat: fur, hipX: 0.18, footR: 0.12, shoe: 0x2b1d14,
      extras: ({ headPivot, hips, arms, mesh: m, std: st }) => {
        const antler = st(0xe8d6b0, { roughness: 0.8 });
        for (const sx of [-1, 1]) {
          const base = new THREE.Group();
          base.position.set(sx * 0.16, 0.26, -0.05);
          base.rotation.z = -sx * 0.45;
          headPivot.add(base);
          const main = m(new THREE.CylinderGeometry(0.03, 0.045, 0.6, 6), antler);
          main.position.y = 0.3;
          base.add(main);
          for (const [h, a] of [[0.22, 0.9], [0.42, 0.8], [0.55, -0.6]]) {
            const br = m(new THREE.CylinderGeometry(0.02, 0.03, 0.25, 5), antler);
            br.position.set(sx * 0.07, h, 0.02);
            br.rotation.z = -sx * a;
            base.add(br);
          }
        }
        const belly = m(new THREE.SphereGeometry(0.3, 14, 10), st(0xd7b58c, { roughness: 0.9 }));
        belly.scale.set(1, 1.3, 0.4);
        belly.position.set(0, 0.42, 0.36);
        hips.add(belly);
        const tail = m(new THREE.SphereGeometry(0.1, 8, 6), st(0xffffff, { roughness: 1 }));
        tail.position.set(0, 0.2, -0.42);
        hips.add(tail);
        // Pancarte de grève
        const sign = new THREE.Group();
        sign.position.set(0, -0.45, 0.15);
        arms[0].pivot.add(sign);
        const stick = m(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6), st(0x8d6e4f));
        stick.position.y = 0.45;
        sign.add(stick);
        const tex = signTexture(['EN GRÈVE', 'Des carottes, pas des promesses !'], { w: 512, h: 256, bg: '#f5f0e0', fg: '#b71c1c', accent: '#222222', border: '#8d6e4f' });
        const board = m(new THREE.BoxGeometry(0.9, 0.5, 0.03), [st(0xf5f0e0), st(0xf5f0e0), st(0xf5f0e0), st(0xf5f0e0), st(0xffffff, { map: tex }), st(0xf5f0e0)]);
        board.position.y = 1.2;
        sign.add(board);
        sign.userData.isSign = true;
        hips.userData.sign = sign;
      },
    }),
    { name: 'rudolphe', npc: true }
  );
}

/** Croquette, la chatte de Mémé, planquée dans la remise (yeux qui brillent dans le noir). */
export function buildCat() {
  const root = new THREE.Group();
  const grey = std(0x6d6d78, { roughness: 0.95 });
  const body = mesh(new THREE.SphereGeometry(0.22, 14, 10), grey);
  body.scale.set(0.9, 0.8, 1.4);
  body.position.y = 0.22;
  root.add(body);
  const head = new THREE.Group();
  head.position.set(0, 0.42, 0.26);
  root.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.15, 14, 10), grey));
  for (const sx of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.05, 0.12, 4), grey);
    ear.position.set(sx * 0.08, 0.13, 0);
    head.add(ear);
  }
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 0.3), toneMapped: false });
  const eyes = [];
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), eyeMat);
    e.position.set(sx * 0.06, 0.03, 0.13);
    e.scale.set(1, 1.3, 0.5);
    head.add(e);
    eyes.push(e);
  }
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.25, -0.28);
  root.add(tailPivot);
  const tail = mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.45, 6), grey);
  tail.position.y = 0.2;
  tail.rotation.x = -0.4;
  tailPivot.add(tail);
  return {
    root, t: 0, blinkT: 2, talking: 0,
    say(sec) { this.talking = sec; },
    land() {},
    update(dt) {
      this.t += dt;
      tailPivot.rotation.z = Math.sin(this.t * 2.2) * 0.5;
      head.rotation.y = Math.sin(this.t * 0.6) * 0.4;
      this.blinkT -= dt;
      const open = this.blinkT < 0 ? 0.1 : 1;
      if (this.blinkT < -0.15) this.blinkT = 1.5 + Math.random() * 3;
      for (const e of eyes) e.scale.y = 1.3 * open;
      if (this.talking > 0) {
        this.talking -= dt;
        head.rotation.x = Math.sin(this.t * 12) * 0.1;
      }
    },
  };
}

/** Kévin, bonhomme de neige géant (et bavard). */
export function buildSnowman() {
  const root = new THREE.Group();
  const snow = std(0xf7fbff, { roughness: 0.95 });
  const coal = std(0x1b1b1b, { roughness: 0.4 });
  const body = new THREE.Group();
  root.add(body);
  const s1 = mesh(new THREE.SphereGeometry(1.45, 32, 24), snow);
  s1.position.y = 1.25;
  s1.scale.y = 0.88;
  const s2 = mesh(new THREE.SphereGeometry(1.05, 32, 24), snow);
  s2.position.y = 3.0;
  const headG = new THREE.Group();
  headG.position.y = 4.3;
  const s3 = mesh(new THREE.SphereGeometry(0.72, 32, 24), snow);
  headG.add(s3);
  body.add(s1, s2, headG);
  const nose = mesh(new THREE.ConeGeometry(0.12, 0.85, 12), std(0xff7a1a, { roughness: 0.6 }));
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0, 1.05);
  headG.add(nose);
  // Nez de rechange : un poireau (si on lui « emprunte » sa carotte)
  const leek = new THREE.Group();
  const white = mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.6, 10), std(0xf4f6ea, { roughness: 0.7 }));
  white.rotation.x = Math.PI / 2;
  white.position.z = 0.95;
  leek.add(white);
  const green = mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.5, 8), std(0x4f9b3a, { roughness: 0.7 }));
  green.rotation.x = Math.PI / 2;
  green.position.z = 1.45;
  leek.add(green);
  leek.visible = false;
  headG.add(leek);
  const eyes = [];
  for (const sx of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(0.09, 10, 8), coal);
    e.position.set(sx * 0.26, 0.2, 0.64);
    headG.add(e);
    eyes.push(e);
  }
  const mouthG = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const c = mesh(new THREE.SphereGeometry(0.055, 8, 6), coal);
    const a = Math.PI * (0.25 + i * 0.125);
    c.position.set(Math.cos(a) * 0.32, -0.12 - Math.sin(a) * 0.18, 0.62);
    mouthG.add(c);
  }
  headG.add(mouthG);
  for (let i = 0; i < 3; i++) {
    const b = mesh(new THREE.SphereGeometry(0.1, 10, 8), coal);
    b.position.set(0, 2.6 + i * 0.4, 0.98 - Math.abs(i - 1) * 0.08);
    body.add(b);
  }
  // Bonnet de supporter et écharpe
  const beanie = mesh(new THREE.SphereGeometry(0.74, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), std(0x1565c0, { roughness: 0.9 }));
  beanie.position.y = 0.12;
  headG.add(beanie);
  const pom = mesh(new THREE.SphereGeometry(0.2, 12, 10), std(0xffffff));
  pom.position.y = 0.88;
  headG.add(pom);
  const scarf = mesh(new THREE.TorusGeometry(0.78, 0.17, 10, 26), std(0xffffff, { map: stripes('#c62828', '#ffffff', 8), roughness: 0.9 }));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 3.75;
  body.add(scarf);
  const tail = mesh(new THREE.BoxGeometry(0.3, 0.9, 0.1), std(0xc62828));
  tail.position.set(0.45, 3.35, 0.72);
  tail.rotation.z = 0.2;
  body.add(tail);
  // Bras en bois
  const wood = std(0x5d4037);
  for (const sx of [-1, 1]) {
    const arm = mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.6, 6), wood);
    arm.position.set(sx * 1.6, 3.3, 0);
    arm.rotation.z = sx * -1.0;
    body.add(arm);
    const twig = mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.5, 5), wood);
    twig.position.set(sx * 2.05, 3.85, 0);
    twig.rotation.z = sx * 0.3;
    body.add(twig);
  }
  root.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return new SnowmanRig({ root, body, headG, mouthG, eyes, nose, leek });
}

// ------------------------------------------------------------------ animation

class SnowmanRig {
  constructor(p) {
    Object.assign(this, p);
    this.t = Math.random() * 10;
    this.talking = 0;
  }
  update(dt) {
    this.t += dt;
    this.body.rotation.z = Math.sin(this.t * 0.8) * 0.02;
    this.headG.rotation.y = Math.sin(this.t * 0.5) * 0.2;
    this.headG.rotation.z = Math.sin(this.t * 0.7) * 0.05;
    const open = this.talking > 0 ? Math.abs(Math.sin(this.t * 14)) : 0;
    this.mouthG.position.y = -open * 0.08;
    this.mouthG.scale.y = 1 + open * 0.8;
    if (this.talking > 0) this.talking -= dt;
  }
  say(sec) {
    this.talking = sec;
  }
  /** 'carrot' | 'none' | 'leek' */
  setNose(kind) {
    this.nose.visible = kind === 'carrot';
    this.leek.visible = kind === 'leek';
  }
}

/**
 * Animation procédurale d'un personnage. `state` est fourni par le joueur/PNJ à chaque image.
 */
export class CharacterRig {
  static all = [];
  constructor(parts, opts) {
    Object.assign(this, parts);
    this.name = opts.name;
    // registre (même ordre de création chez l'hôte et chez l'invité : sert au jeu en ligne)
    this.rigIdx = CharacterRig.all.length;
    CharacterRig.all.push(this);
    this.root.userData.rigIdx = this.rigIdx;
    this.npc = !!opts.npc;
    this.phase = 0;
    this.t = Math.random() * 10;
    this.blinkT = 2 + Math.random() * 3;
    this.squash = 0;
    this.squashV = 0;
    this.hatSwing = { x: 0, z: 0, vx: 0, vz: 0 };
    this.hatSquash = 0;
    this.expression = 'normal';
    this.lookYaw = 0;
    this.talking = 0;
    this.lastSpeed = 0;
    this.stepCb = null;
    this.stepSide = 0;
  }

  /** Atterrissage : écrase le personnage proportionnellement à la violence du choc. */
  land(strength) {
    this.squashV -= clamp(strength, 0, 25) * 0.12;
  }
  say(sec) {
    this.talking = sec;
  }

  setExpression(name) {
    this.expression = name;
  }

  _applyExpression(dt) {
    const e = this.expression;
    let eyeY = 1, eyeS = 1, pupil = 1, browY = 0, browRot = 0, smileS = 1, openMouth = false, smileFlat = 1;
    if (e === 'happy') { eyeY = 0.35; browY = 0.02; smileS = 1.35; }
    else if (e === 'panic') { eyeS = 1.3; pupil = 0.6; browY = 0.05; openMouth = true; }
    else if (e === 'effort') { eyeY = 0.45; browRot = 0.35; smileFlat = 0.25; }
    else if (e === 'dizzy') { eyeY = 0.8; pupil = 0.8; openMouth = true; }
    else if (e === 'angry') { browRot = 0.45; smileFlat = 0.3; }
    // Clignement
    this.blinkT -= dt;
    let blink = 1;
    if (this.blinkT < 0) {
      blink = 0.1;
      if (this.blinkT < -0.12) this.blinkT = 2.5 + Math.random() * 3.5;
    }
    for (const eye of this.eyes) {
      eye.g.scale.y = damp(eye.g.scale.y, eyeY * eyeS * blink, 25, dt);
      eye.g.scale.x = damp(eye.g.scale.x, eyeS, 12, dt);
      eye.pupil.scale.setScalar(damp(eye.pupil.scale.x, pupil, 12, dt));
      if (e === 'dizzy') {
        eye.pupil.position.x = Math.cos(this.t * 10 * eye.sx) * 0.03;
        eye.pupil.position.y = Math.sin(this.t * 10) * 0.03;
      } else {
        eye.pupil.position.x = damp(eye.pupil.position.x, 0, 10, dt);
        eye.pupil.position.y = damp(eye.pupil.position.y, -0.01, 10, dt);
      }
      eye.brow.rotation.z = damp(eye.brow.rotation.z, -eye.sx * browRot, 12, dt);
      eye.brow.position.y = damp(eye.brow.position.y, this.cfg.headR * 0.55 + browY, 12, dt);
    }
    const talkOpen = this.talking > 0 ? Math.abs(Math.sin(this.t * 16)) > 0.4 : this.chatter ? Math.sin(this.t * 50) > 0 : false;
    this.oMouth.visible = openMouth || talkOpen;
    this.smile.visible = !this.oMouth.visible;
    this.smile.scale.set(smileS, smileS * smileFlat, smileS);
  }

  /**
   * st : { speed, run, grounded, vy, carry: null|'ball'|'crate', heavyCarry, action, actionT, actionDur,
   *        victory, stun, squashed, pushing, onIce, stoodOn, lookAt }
   */
  update(dt, st) {
    this.lastSt = st;
    this.t += dt;
    const speed = st.speed || 0;
    const walkAmt = clamp(speed / 2.2, 0, 1);
    const runAmt = clamp((speed - 4.2) / 3, 0, 1);
    const legs = this.legs, arms = this.arms;
    const prevPhase = this.phase;
    if (st.grounded) this.phase += dt * speed * (this.name === 'gege' ? 2.7 : 2.35);
    // Pas (pour les sons et les empreintes)
    if (st.grounded && speed > 0.6) {
      const a = Math.floor(prevPhase / Math.PI), b = Math.floor(this.phase / Math.PI);
      if (a !== b && this.stepCb) {
        this.stepSide = 1 - this.stepSide;
        this.stepCb(this.stepSide);
      }
    }
    const swing = Math.sin(this.phase) * (0.5 + 0.35 * runAmt) * walkAmt;

    // Valeurs cibles par défaut (marche/idle)
    let legL = swing, legR = -swing;
    let armLx = -swing * 0.9, armRx = swing * 0.9;
    let armLz = 0.12 + walkAmt * 0.1, armRz = 0.12 + walkAmt * 0.1;
    let lean = 0.06 * walkAmt + 0.18 * runAmt;
    let bob = Math.abs(Math.cos(this.phase)) * (0.05 + 0.05 * runAmt) * walkAmt;
    let headX = 0, headZ = 0;
    let spin = 0;
    let expr = 'normal';
    let lift = 0;

    if (!st.grounded) {
      if (st.vy > 0) {
        legL = 0.7; legR = -0.35;
        armLx = -0.4; armRx = -0.4;
        armLz = 1.1; armRz = 1.1;
        lean = 0.05;
        expr = 'happy';
      } else if (st.vy < -6) {
        const f = this.t * 22;
        legL = Math.sin(f) * 0.7; legR = -Math.sin(f) * 0.7;
        armLz = 2.2 + Math.sin(f * 1.1) * 0.5; armRz = 2.2 + Math.cos(f) * 0.5;
        armLx = Math.sin(f) * 0.4; armRx = -Math.sin(f) * 0.4;
        lean = -0.1;
        expr = 'panic';
      } else {
        legL = 0.3; legR = -0.2;
        armLz = 0.8; armRz = 0.8;
        lean = 0;
      }
      bob = 0;
    }
    if (st.onIce && st.grounded && speed > 1) {
      armLz = 1.3 + Math.sin(this.t * 9) * 0.4;
      armRz = 1.3 - Math.sin(this.t * 9) * 0.4;
      expr = 'panic';
    }
    if (st.pushing) {
      armLx = -1.45; armRx = -1.45;
      armLz = 0.15; armRz = 0.15;
      lean = 0.38;
      expr = 'effort';
    }
    if (st.carry) {
      if (st.carry === 'crate' || this.name === 'gege') {
        armLx = -0.25; armRx = -0.25;
        armLz = 2.75; armRz = 2.75;
        expr = st.carry === 'crate' ? 'effort' : expr;
      } else {
        armLx = -1.15; armRx = -1.15;
        armLz = -0.35; armRz = -0.35;
      }
    }
    if (st.action === 'pickup') {
      const k = Math.sin(Math.PI * clamp(st.actionT / st.actionDur, 0, 1));
      lean += 0.75 * k;
      armLx = -1.1 * k + armLx * (1 - k);
      armRx = -1.1 * k + armRx * (1 - k);
    } else if (st.action === 'throw') {
      const p = clamp(st.actionT / st.actionDur, 0, 1);
      const wind = p < 0.4 ? p / 0.4 : 1 - (p - 0.4) / 0.6;
      armRx = p < 0.4 ? 1.3 * wind : -2.2 * (1 - wind) + 1.3 * wind;
      armRz = 0.3;
      armLx = -0.6;
      lean = p < 0.4 ? -0.1 : 0.25;
      spin = p < 0.4 ? -0.35 * wind : 0.4 * (1 - wind);
    } else if (st.action === 'denied') {
      armLz = 1.6; armRz = 1.6;
      armLx = -0.3; armRx = -0.3;
      expr = 'angry';
      headZ = Math.sin(this.t * 14) * 0.1;
    }
    if (st.victory) {
      const v = this.t * 6.5;
      lift = Math.abs(Math.sin(v)) * 0.35;
      armLz = 2.7 + Math.sin(v * 2) * 0.25;
      armRz = 2.7 - Math.sin(v * 2) * 0.25;
      armLx = armRx = -0.2;
      legL = Math.sin(v) * 0.3;
      legR = -legL;
      spin = Math.sin(this.t * 2.2) * 0.6;
      expr = 'happy';
      bob = 0;
    }
    if (st.wave) {
      armRz = 2.6 + Math.sin(this.t * 10) * 0.35;
      armRx = -0.2;
    }
    if (st.pose === 'sign') {
      // pancarte brandie, petits coups de colère
      armRx = -2.5 + Math.sin(this.t * 2.4) * 0.15;
      armRz = 0.15;
      armLx = -1.2;
      armLz = 0.3;
      lift = Math.max(0, Math.sin(this.t * 2.4)) * 0.06;
    } else if (st.pose === 'drink') {
      const k = Math.max(0, Math.sin(this.t * 0.7));
      armRx = -1.7 * k;
      armRz = 0.5 * k;
      headX = -0.25 * k;
    } else if (st.pose === 'wipe') {
      armLx = -1.2;
      armLz = -0.3 + Math.sin(this.t * 6) * 0.25;
      lean = 0.15;
    } else if (st.pose === 'speech') {
      armRz = 1.2 + Math.sin(this.t * 3) * 0.3;
      armRx = -0.8;
      armLz = 0.5;
    }
    if (st.charge > 0) {
      armRx = 1.8 * st.charge;
      armRz = 0.4;
      lean = -0.25 * st.charge;
      expr = st.charge > 0.75 ? 'effort' : expr;
    }
    if (st.shiver) {
      armLx = -0.9; armRx = -0.9;
      armLz = -0.45; armRz = -0.45;
      headZ = Math.sin(this.t * 40) * 0.03;
      expr = 'panic';
    }
    if (st.glued > 0) {
      legL = 0; legR = 0;
      armLz = 1.4 + Math.sin(this.t * 14) * 0.6;
      armRz = 1.4 - Math.sin(this.t * 14) * 0.6;
      lean = Math.sin(this.t * 9) * 0.12;
      bob = 0;
      expr = 'effort';
    }
    if (st.blasted > 0 && !st.grounded) {
      spin = 0;
      armLz = 2.4; armRz = 2.4;
      legL = 0.8; legR = -0.8;
      expr = 'panic';
    }
    if (st.stun > 0) {
      expr = 'dizzy';
      headZ = Math.sin(this.t * 7) * 0.2;
      lean = 0.1 * Math.sin(this.t * 5);
    }
    if (st.expression) expr = st.expression;
    this.stars.visible = st.stun > 0;
    if (this.stars.visible) this.stars.rotation.y += dt * 6;

    // Assis (dans le traîneau)
    if (st.pose === 'sit') {
      legL = legR = -1.45;
      lift = -this.cfg.legLen * 0.75;
      lean = -0.12;
      armLx = armRx = -0.35;
      armRz = 0.9 + Math.sin(this.t * 6) * 0.25; // un petit coucou
    }
    // Ennui : Gégé se gratte le ventre, Dédé regarde sa montre en tapant du pied
    if (st.bored === 'gege') {
      armRx = -0.9 + Math.sin(this.t * 9) * 0.22;
      armRz = 0.15;
      headZ = 0.12;
      headX = 0.12;
    } else if (st.bored === 'dede') {
      armLx = -1.55;
      armLz = 0.75;
      headX = 0.32;
      legR = Math.sin(this.t * 11) > 0.2 ? -0.18 : 0;
    }
    // Respiration / idle
    const breathe = Math.sin(this.t * 2.1) * 0.018;
    if (walkAmt < 0.1 && st.grounded && !st.action && !st.victory) {
      this.lookYaw = damp(this.lookYaw, Math.sin(this.t * 0.37) * 0.35, 2, dt);
      armLz += breathe * 2;
      armRz += breathe * 2;
    } else this.lookYaw = damp(this.lookYaw, 0, 6, dt);
    if (this.talking > 0) {
      this.talking -= dt;
      headX = Math.sin(this.t * 7) * 0.06;
    }

    const k = 18;
    legs[0].pivot.rotation.x = damp(legs[0].pivot.rotation.x, legR, k, dt);
    legs[1].pivot.rotation.x = damp(legs[1].pivot.rotation.x, legL, k, dt);
    arms[0].pivot.rotation.x = damp(arms[0].pivot.rotation.x, armRx, k, dt);
    arms[1].pivot.rotation.x = damp(arms[1].pivot.rotation.x, armLx, k, dt);
    arms[0].pivot.rotation.z = damp(arms[0].pivot.rotation.z, -armRz, k, dt);
    arms[1].pivot.rotation.z = damp(arms[1].pivot.rotation.z, armLz, k, dt);
    if (st.blasted > 0 && !st.grounded) this.bodyPivot.rotation.x += dt * 14; // salto involontaire
    else this.bodyPivot.rotation.x = dampAngle(this.bodyPivot.rotation.x, lean, 10, dt);
    // Suie après une explosion
    if (this.skinMat) {
      if (!this.skinBase) this.skinBase = this.skinMat.color.clone();
      this.soot = damp(this.soot || 0, st.sooty || 0, 3, dt);
      this.skinMat.color.copy(this.skinBase).lerp(_soot, this.soot * 0.85);
    }
    this.bodyPivot.rotation.y = damp(this.bodyPivot.rotation.y, spin, 10, dt);
    this.hips.position.y = this.cfg.legLen + bob + breathe * 0.5;
    this.hips.rotation.z = Math.sin(this.phase) * 0.06 * walkAmt;
    this.torso.scale.y = this.cfg.bodyScale[1] * (1 + breathe + (this.name === 'gege' ? Math.sin(this.phase * 2) * 0.03 * walkAmt : 0));
    this.headPivot.rotation.x = damp(this.headPivot.rotation.x, headX, 10, dt);
    this.headPivot.rotation.z = damp(this.headPivot.rotation.z, headZ, 10, dt);
    this.headPivot.rotation.y = this.lookYaw;
    this.bodyPivot.position.y = damp(this.bodyPivot.position.y, lift, 20, dt);

    // Squash & stretch (ressort)
    const target = st.squashed ? -0.55 : 0;
    this.squashV += (target - this.squash) * 160 * dt;
    this.squashV *= Math.exp(-11 * dt);
    this.squash += this.squashV * dt;
    const sq = clamp(this.squash, -0.6, 0.4);
    this.bodyPivot.scale.set(1 - sq * 0.45, 1 + sq, 1 - sq * 0.45);

    // Bonnet qui ballotte (inertie)
    const hs = this.hatSwing;
    const tx = -0.12 - speed * 0.07 - clamp(st.vy || 0, -12, 12) * 0.03 + (this.lastSpeed - speed) * 0.4;
    const tz = Math.sin(this.phase) * 0.12 * walkAmt;
    hs.vx += (tx - hs.x) * 60 * dt;
    hs.vz += (tz - hs.z) * 60 * dt;
    hs.vx *= Math.exp(-6 * dt);
    hs.vz *= Math.exp(-6 * dt);
    hs.x += hs.vx * dt;
    hs.z += hs.vz * dt;
    this.lastSpeed = damp(this.lastSpeed, speed, 6, dt);
    this.hatSegs.forEach((p, i) => {
      p.rotation.x = clamp(hs.x, -1.2, 0.8) * (0.4 + i * 0.35);
      p.rotation.z = hs.z * (0.5 + i * 0.4);
    });
    this.hatSquash = damp(this.hatSquash, st.stoodOn ? 1 : 0, 12, dt);
    this.hat.scale.y = 1 - this.hatSquash * 0.75;

    this.chatter = !!st.shiver;
    this.setExpression(expr);
    this._applyExpression(dt);
  }
}

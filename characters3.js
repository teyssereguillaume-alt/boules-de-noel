// Personnages de l'étape 3 : Bernard le contremaître de l'usine, Jean-Claude le moniteur de ski
// et le boss final, le Yéti (qui ne boit que du chocolat chaud… beaucoup de chocolat chaud).
import * as THREE from 'three';
import { buildHumanoid, CharacterRig } from './characters.js';
import { snowNoise } from './textures.js';

const std = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...opts });

/** Bernard, chef d'atelier : casque de chantier, bleu de travail, crayon sur l'oreille. */
export function buildBernard() {
  const overall = std(0x2f5d9e, { roughness: 0.85 });
  return new CharacterRig(
    buildHumanoid({
      bodyMat: overall, bodyR: 0.55, bodyScale: [1.08, 1.0, 1.05], bodyY: 0.92, legLen: 0.42, legR: 0.12,
      headR: 0.33, headY: 1.66, noseR: 0.14, nose: 0xe07a5f, hair: 0x6d4c41,
      hat: null, ears: 'pointy', cheeks: true, mustache: { color: 0x5d4037, size: 1.7 },
      armMat: overall, armR: 0.1, armLen: 0.36, shoulderX: 0.86, shoulderH: 0.55, legMat: overall, hipX: 0.2, footR: 0.15, shoe: 0x3e2723,
      extras: ({ headPivot, hips, arms, mesh: m, std: st }) => {
        const yellow = st(0xffc107, { roughness: 0.35 });
        const helmet = m(new THREE.SphereGeometry(0.36, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), yellow);
        helmet.position.y = 0.12;
        headPivot.add(helmet);
        const brim = m(new THREE.CylinderGeometry(0.44, 0.44, 0.04, 22), yellow);
        brim.position.set(0, 0.13, 0.05);
        headPivot.add(brim);
        const lamp = m(new THREE.CylinderGeometry(0.06, 0.07, 0.06, 10), st(0xffffff, { emissive: 0xfff2b0, emissiveIntensity: 2 }));
        lamp.rotation.x = Math.PI / 2;
        lamp.position.set(0, 0.3, 0.33);
        headPivot.add(lamp);
        const pencil = m(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 6), st(0xffb300));
        pencil.rotation.z = Math.PI / 2.4;
        pencil.position.set(0.33, 0.06, -0.02);
        headPivot.add(pencil);
        // bretelles orange fluo
        for (const sx of [-1, 1]) {
          const strap = m(new THREE.BoxGeometry(0.08, 0.5, 0.04), st(0xff6d00, { emissive: 0x401800 }));
          strap.position.set(sx * 0.2, 0.62, 0.5);
          strap.rotation.x = -0.25;
          hips.add(strap);
        }
        const clip = m(new THREE.BoxGeometry(0.28, 0.36, 0.03), st(0x8d6e63));
        clip.position.set(0.02, -0.46, 0.12);
        arms[0].pivot.add(clip);
        const paper = m(new THREE.BoxGeometry(0.24, 0.3, 0.01), st(0xfafafa));
        paper.position.set(0.02, -0.46, 0.14);
        arms[0].pivot.add(paper);
      },
    }),
    { name: 'bernard', npc: true }
  );
}

/** Jean-Claude, moniteur de ski depuis 1974 : combinaison rouge, lunettes miroir, bronzage. */
export function buildJeanClaude() {
  const suit = std(0xd32f2f, { roughness: 0.4, metalness: 0.05 });
  return new CharacterRig(
    buildHumanoid({
      bodyMat: suit, bodyR: 0.48, bodyScale: [1.0, 1.08, 0.98], bodyY: 0.95, legLen: 0.48, legR: 0.11,
      headR: 0.31, headY: 1.66, noseR: 0.12, nose: 0xc8734f, skin: 0xd89a6a, hair: 0xf3e5ab,
      hat: null, ears: 'pointy', cheeks: false, mustache: { color: 0xf3e5ab, size: 1.4 },
      armMat: suit, armR: 0.09, armLen: 0.38, shoulderX: 0.86, shoulderH: 0.55, legMat: suit, hipX: 0.18, footR: 0.17, shoe: 0x1565c0,
      extras: ({ headPivot, hips, arms, mesh: m, std: st }) => {
        const band = m(new THREE.TorusGeometry(0.31, 0.05, 8, 24), st(0xffffff));
        band.rotation.x = Math.PI / 2;
        band.position.y = 0.12;
        headPivot.add(band);
        const mirror = st(0x80deea, { metalness: 1, roughness: 0.05, emissive: 0x0a3a40 });
        const goggles = m(new THREE.BoxGeometry(0.46, 0.13, 0.08), mirror);
        goggles.position.set(0, 0.1, 0.28);
        headPivot.add(goggles);
        const white = st(0xffffff);
        const stripe = m(new THREE.BoxGeometry(0.9, 0.08, 0.86), white);
        stripe.position.y = 0.3;
        hips.add(stripe);
        const pole = m(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 8), st(0x90a4ae, { metalness: 0.8, roughness: 0.3 }));
        pole.position.set(0, -0.55, 0.05);
        arms[1].pivot.add(pole);
        const basket = m(new THREE.TorusGeometry(0.09, 0.015, 6, 14), st(0x212121));
        basket.rotation.x = Math.PI / 2;
        basket.position.set(0, -1.05, 0.05);
        arms[1].pivot.add(basket);
        const medal = m(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 14), st(0xffd54f, { metalness: 1, roughness: 0.2 }));
        medal.rotation.x = Math.PI / 2;
        medal.position.set(0, 0.42, 0.46);
        hips.add(medal);
      },
    }),
    { name: 'jeanclaude', npc: true }
  );
}

/**
 * Le Yéti : une montagne de poils blancs, un bonnet de Père Noël (volé), un nez rouge qui
 * brille (le chocolat, sans doute) et une tasse géante. Environ 4,4 m une fois mis à l'échelle.
 */
export function buildYeti() {
  const furTex = snowNoise();
  furTex.repeat.set(2, 2);
  const fur = new THREE.MeshStandardMaterial({ color: 0xeef3ff, map: furTex, roughness: 1, flatShading: true });
  const rig = new CharacterRig(
    buildHumanoid({
      bodyMat: fur, bodyR: 0.62, bodyScale: [1.12, 1.1, 0.98], bodyY: 1.0, legLen: 0.42, legR: 0.17,
      headR: 0.36, headY: 1.86, noseR: 0.12, nose: 0xff3d3d, noseGlow: true, skin: 0x9fb4d8, hair: 0xeef3ff,
      hat: { type: 'santa', color: 0xc62828 }, ears: 'round', cheeks: true, snout: 0xb9c8e6,
      armMat: fur, armR: 0.17, armLen: 0.55, shoulderX: 0.86, shoulderH: 0.6, legMat: fur, hipX: 0.25, footR: 0.24, shoe: 0xd6e0f5,
      handMat: new THREE.MeshStandardMaterial({ color: 0x8aa0c8, roughness: 0.8 }),
      extras: ({ headPivot, hips, arms, mesh: m, std: st }) => {
        // touffes de poils
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2;
          const tuft = m(new THREE.ConeGeometry(0.11, 0.32, 5), fur);
          const y = 0.35 + (i % 3) * 0.22;
          tuft.position.set(Math.cos(a) * 0.66, y, Math.sin(a) * 0.62);
          tuft.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
          hips.add(tuft);
        }
        const brows = m(new THREE.BoxGeometry(0.42, 0.07, 0.08), fur);
        brows.position.set(0, 0.17, 0.31);
        brows.rotation.x = -0.2;
        headPivot.add(brows);
        // tasse géante de chocolat chaud
        const mugMat = st(0xfafafa, { roughness: 0.3 });
        const mug = new THREE.Group();
        const body = m(new THREE.CylinderGeometry(0.22, 0.19, 0.42, 18), mugMat);
        mug.add(body);
        const choco = m(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 18), st(0x4e2a14, { roughness: 0.2 }));
        choco.position.y = 0.19;
        mug.add(choco);
        const handle = m(new THREE.TorusGeometry(0.11, 0.035, 8, 14), mugMat);
        handle.position.set(0.24, 0, 0);
        mug.add(handle);
        const heart = m(new THREE.CircleGeometry(0.08, 14), st(0xe53935, { side: THREE.DoubleSide }));
        heart.position.set(0, 0.02, 0.215);
        mug.add(heart);
        mug.position.set(0, -0.72, 0.12);
        arms[0].pivot.add(mug);
        rig_mug = mug;
      },
    }),
    { name: 'yeti', npc: true }
  );
  rig.mug = rig_mug;
  rig.root.scale.setScalar(2.05);
  return rig;
}
let rig_mug = null;

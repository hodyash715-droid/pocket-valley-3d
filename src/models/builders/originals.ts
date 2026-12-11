import * as THREE from 'three';
import type { CreatureSpecies } from '../../types/game';
import { createStdMat } from '../materials';
import {
  antler,
  blob,
  blush,
  bob,
  capsule,
  combine,
  cone,
  ear,
  eyes,
  feather,
  flame,
  flower,
  fur,
  glow,
  gloss,
  jelly,
  leaf,
  leg,
  pivot,
  quills,
  rig,
  skin,
  smile,
  stone,
  torus,
  wing,
  type Anim,
} from './kit';
import type { BuiltCreatureRig } from './rigTypes';

/*
 * Pocket Valley's own creature designs. Every species here is an original concept;
 * keep new ones that way (no silhouettes, palettes or features borrowed from other games).
 */

type Builder = (sp: CreatureSpecies) => BuiltCreatureRig;

interface QuadOpts {
  bodyR: number;
  bodyScale: [number, number, number];
  hipY: number;
  legR: number;
  legSpread: number;
  legFront: number;
  legBack: number;
  headR: number;
  headPos: [number, number, number];
  body: THREE.Material;
  belly?: THREE.Material;
  paw?: THREE.Material;
}

/** Shared four-legged base: body, belly, head pivot, four legs and a tail pivot. */
function quad(o: QuadOpts) {
  const root = new THREE.Group();
  const bodyY = o.hipY + o.bodyR * o.bodyScale[1] * 0.55;
  blob(root, o.bodyR, o.body, [0, bodyY, 0], o.bodyScale);
  if (o.belly) blob(root, o.bodyR * 0.82, o.belly, [0, bodyY - o.bodyR * 0.22, o.bodyR * 0.25], [o.bodyScale[0] * 0.85, o.bodyScale[1] * 0.8, o.bodyScale[2] * 0.85]);
  const head = pivot(root, o.headPos);
  blob(head, o.headR, o.body, [0, 0, 0], [1, 0.95, 1]);
  const legs = [
    leg(root, -o.legSpread, o.legFront, o.hipY, o.legR, o.body, o.paw),
    leg(root, o.legSpread, o.legFront, o.hipY, o.legR, o.body, o.paw),
    leg(root, -o.legSpread, o.legBack, o.hipY, o.legR, o.body, o.paw),
    leg(root, o.legSpread, o.legBack, o.hipY, o.legR, o.body, o.paw),
  ];
  const tail = pivot(root, [0, bodyY + o.bodyR * 0.2, -o.bodyR * o.bodyScale[2] * 0.92]);
  return { root, head, legs, tail, bodyY };
}

const cream = (c = 0xfff2d6) => fur(c);
const dark = (c = 0x2a2220) => createStdMat(c, { roughness: 0.5 });

/* ---------------- GRASS STARTER LINE: Fawnlet -> Grovestag ---------------- */

export const buildFawnlet: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const body = fur(primary);
  const q = quad({
    bodyR: 0.24, bodyScale: [0.9, 0.85, 1.3], hipY: 0.3, legR: 0.045, legSpread: 0.11, legFront: 0.17, legBack: -0.17,
    headR: 0.2, headPos: [0, 0.68, 0.24], body, belly: cream(secondary), paw: dark(0x3d2b1f),
  });
  const { head, tail, root } = q;
  // fawn spots made of tiny leaves
  const spot = skin(accent);
  for (const [x, z] of [[-0.12, 0.05], [0.12, -0.05], [-0.1, -0.16], [0.11, 0.12], [0, -0.05]]) {
    leaf(root, 0.08, 0.05, spot, [x, q.bodyY + 0.19, z], [-Math.PI / 2 + 0.25, 0, x * 3]);
  }
  blob(head, 0.11, cream(secondary), [0, -0.07, 0.12], [1, 0.8, 1.1]);
  blob(head, 0.028, gloss(0x3a2a22), [0, -0.03, 0.235]);
  eyes(head, { size: 0.055, x: 0.1, y: 0.04, z: 0.14, iris: eye, yaw: 0.45 });
  blush(head, 0.14, -0.04, 0.1);
  smile(head, -0.1, 0.205, 0.03);
  const leafMat = skin(0x4fbf6a);
  ear(head, -1, 'leaf', 0.24, [0.14, 0.1, -0.02], leafMat);
  ear(head, 1, 'leaf', 0.24, [0.14, 0.1, -0.02], leafMat);
  // little sprout between the ears
  const sprout = pivot(head, [0, 0.19, 0]);
  capsule(sprout, 0.012, 0.06, leafMat, [0, 0.04, 0]);
  leaf(sprout, 0.1, 0.06, leafMat, [0, 0.07, 0], [0, 0, -0.9]);
  leaf(sprout, 0.1, 0.06, leafMat, [0, 0.07, 0], [0, Math.PI, -0.9]);
  // short cotton tail with a bud
  blob(tail, 0.07, cream(secondary), [0, 0.02, -0.03]);
  flower(tail, [0, 0.07, -0.05], 0.025, skin(0xff9ec4), skin(0xffe066), [-0.6, 0, 0]);
  return rig(root, { head, tail, legs: q.legs, shadowRadiusX: 0.32, shadowRadiusZ: 0.42 });
};

export const buildGrovestag: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const body = fur(primary);
  const q = quad({
    bodyR: 0.3, bodyScale: [0.88, 0.85, 1.35], hipY: 0.46, legR: 0.055, legSpread: 0.14, legFront: 0.24, legBack: -0.24,
    headR: 0.21, headPos: [0, 1.0, 0.4], body, belly: cream(secondary), paw: dark(0x3a2a1c),
  });
  const { head, tail, root } = q;
  // neck
  capsule(root, 0.1, 0.25, body, [0, 0.86, 0.3], [0.6, 0, 0]);
  // mossy mantle across the shoulders
  const moss = skin(0x3f9e58);
  blob(root, 0.24, moss, [0, q.bodyY + 0.13, 0.12], [1.05, 0.5, 0.9]);
  for (let i = 0; i < 5; i++) leaf(root, 0.14, 0.08, moss, [-0.16 + i * 0.08, q.bodyY + 0.18, 0.2], [0.6, 0, (i - 2) * 0.35]);
  blob(head, 0.11, cream(secondary), [0, -0.07, 0.13], [0.95, 0.8, 1.2]);
  blob(head, 0.03, gloss(0x30231c), [0, -0.03, 0.26]);
  eyes(head, { size: 0.05, x: 0.1, y: 0.04, z: 0.13, iris: eye, yaw: 0.5, tilt: 0.15 });
  ear(head, -1, 'pointy', 0.16, [0.15, 0.04, -0.04], body, cream(secondary));
  ear(head, 1, 'pointy', 0.16, [0.15, 0.04, -0.04], body, cream(secondary));
  const wood = skin(0x7a5434, 0.7);
  const bloom = skin(accent);
  antler(head, -1, [0.07, 0.14, -0.02], 0.95, wood, bloom);
  antler(head, 1, [0.07, 0.14, -0.02], 0.95, wood, bloom);
  blob(tail, 0.08, cream(secondary), [0, 0, -0.04]);
  return rig(root, { head, tail, legs: q.legs, shadowRadiusX: 0.4, shadowRadiusZ: 0.55 });
};

/* ---------------- FIRE STARTER LINE: Emberkit -> Pyrovix ---------------- */

export const buildEmberkit: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const body = fur(primary);
  const q = quad({
    bodyR: 0.22, bodyScale: [0.85, 0.85, 1.3], hipY: 0.27, legR: 0.045, legSpread: 0.1, legFront: 0.15, legBack: -0.16,
    headR: 0.21, headPos: [0, 0.64, 0.2], body, belly: cream(secondary), paw: dark(0x2b1d18),
  });
  const { head, tail, root } = q;
  blob(head, 0.1, cream(secondary), [0, -0.07, 0.13], [1.15, 0.75, 1.1]);
  cone(head, 0.07, 0.14, body, [0, -0.03, 0.2], [Math.PI / 2, 0, 0], 12).scale.set(1.1, 1, 0.8);
  blob(head, 0.026, gloss(0x24170f), [0, -0.02, 0.28]);
  eyes(head, { size: 0.058, x: 0.1, y: 0.04, z: 0.15, iris: eye, yaw: 0.42 });
  blush(head, 0.15, -0.04, 0.1, 0.035, 0xffc36b);
  ear(head, -1, 'pointy', 0.22, [0.12, 0.11, -0.03], body, dark(0x2b1d18));
  ear(head, 1, 'pointy', 0.22, [0.12, 0.11, -0.03], body, dark(0x2b1d18));
  // twin ember-tipped tails
  const anims: Anim[] = [];
  for (const s of [-1, 1]) {
    const t = pivot(tail, [s * 0.05, 0, 0], [-0.9, s * 0.35, 0]);
    blob(t, 0.07, body, [0, 0.14, 0], [0.9, 2.2, 0.9]);
    blob(t, 0.06, cream(secondary), [0, 0.27, 0], [0.9, 1.2, 0.9]);
    const f = flame(t, [0, 0.3, 0], 0.7, [accent, 0xffb02e, 0xfff3b0]);
    anims.push(f.animate);
  }
  return rig(root, { head, tail, legs: q.legs, shadowRadiusX: 0.3, shadowRadiusZ: 0.42, onAnimate: combine(...anims) });
};

export const buildPyrovix: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const body = fur(primary);
  const q = quad({
    bodyR: 0.29, bodyScale: [0.82, 0.82, 1.4], hipY: 0.44, legR: 0.052, legSpread: 0.13, legFront: 0.22, legBack: -0.23,
    headR: 0.2, headPos: [0, 0.98, 0.38], body, belly: cream(secondary), paw: dark(0x24160f),
  });
  const { head, tail, root } = q;
  capsule(root, 0.1, 0.22, body, [0, 0.82, 0.28], [0.55, 0, 0]);
  blob(head, 0.11, cream(secondary), [0, -0.07, 0.14], [1.1, 0.72, 1.25]);
  cone(head, 0.075, 0.18, body, [0, -0.03, 0.22], [Math.PI / 2, 0, 0], 12).scale.set(1.1, 1, 0.75);
  blob(head, 0.028, gloss(0x24170f), [0, -0.02, 0.32]);
  eyes(head, { size: 0.05, x: 0.1, y: 0.05, z: 0.14, iris: eye, yaw: 0.5, tilt: 0.25, sy: 0.9 });
  ear(head, -1, 'pointy', 0.24, [0.12, 0.12, -0.04], body, dark(0x24160f));
  ear(head, 1, 'pointy', 0.24, [0.12, 0.12, -0.04], body, dark(0x24160f));
  const anims: Anim[] = [];
  // flaming mane
  for (let i = 0; i < 5; i++) {
    const f = flame(root, [(i - 2) * 0.07, 0.95 - Math.abs(i - 2) * 0.05, 0.2 - Math.abs(i - 2) * 0.03], 0.75, [accent, 0xffa62b, 0xfff0a8]);
    f.group.rotation.x = -0.5;
    anims.push(f.animate);
  }
  // three sweeping tails
  for (const s of [-1, 0, 1]) {
    const t = pivot(tail, [s * 0.06, 0, 0], [-1.1 + Math.abs(s) * 0.25, s * 0.5, 0]);
    blob(t, 0.075, body, [0, 0.18, 0], [0.9, 2.6, 0.9]);
    const f = flame(t, [0, 0.36, 0], 0.85, [accent, 0xffb02e, 0xfff3b0]);
    anims.push(f.animate);
  }
  return rig(root, { head, tail, legs: q.legs, shadowRadiusX: 0.42, shadowRadiusZ: 0.6, onAnimate: combine(...anims) });
};

/* ---------------- WATER STARTER LINE: Paddlotl -> Tidalotl ---------------- */

function axolotl(sp: CreatureSpecies, big: boolean): BuiltCreatureRig {
  const { primary, secondary, accent, eye } = sp.palette;
  const k = big ? 1.35 : 1;
  const body = skin(primary, 0.3);
  const q = quad({
    bodyR: 0.2 * k, bodyScale: [0.95, 0.75, 1.5], hipY: 0.16 * k, legR: 0.05 * k, legSpread: 0.15 * k, legFront: 0.16 * k, legBack: -0.17 * k,
    headR: 0.25 * k, headPos: [0, 0.47 * k, 0.36 * k], body, belly: skin(secondary, 0.3), paw: body,
  });
  const { head, tail, root } = q;
  head.children[0].scale.set(1.18, 0.82, 1);
  eyes(head, { size: 0.066 * k, x: 0.16 * k, y: 0.04 * k, z: 0.165 * k, iris: eye, yaw: 0.5 });
  smile(head, -0.07 * k, 0.235 * k, 0.07 * k, 0x7a2f3f);
  blush(head, 0.19 * k, -0.03 * k, 0.12 * k, 0.03 * k);
  // feathery gill fronds
  const gill = skin(accent, 0.4);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const g = pivot(head, [s * 0.2 * k, 0.04 * k + i * 0.06 * k, -0.04 * k], [0, 0, -s * (0.9 - i * 0.45)]);
      capsule(g, 0.02 * k, 0.16 * k, gill, [0, 0.1 * k, 0]);
      for (let j = 0; j < 3; j++) blob(g, 0.026 * k, gill, [s * 0.025 * k, 0.05 * k + j * 0.05 * k, 0], [1, 0.6, 0.6]);
    }
  }
  // paddle tail with fin
  blob(tail, 0.12 * k, body, [0, 0, -0.1 * k], [0.7, 0.8, 1.6]);
  blob(tail, 0.13 * k, jelly(accent, 0.75), [0, 0.04 * k, -0.2 * k], [0.12, 1.1, 1.9]);
  if (big) {
    // wave crest along the back and droplet orbs
    for (let i = 0; i < 4; i++) blob(root, 0.08, jelly(accent, 0.8), [0, q.bodyY + 0.14, 0.18 - i * 0.14], [0.15, 1.2, 0.9]);
    const orbs: THREE.Mesh[] = [];
    for (const s of [-1, 1]) orbs.push(blob(root, 0.06, jelly(0x9ee8ff, 0.7), [s * 0.42, 0.55, 0], [1, 1, 1]));
    return rig(root, {
      head, tail, legs: q.legs, shadowRadiusX: 0.45, shadowRadiusZ: 0.6,
      onAnimate: ({ elapsed }) => orbs.forEach((o, i) => (o.position.y = 0.55 + Math.sin(elapsed * 2 + i * 3) * 0.06)),
    });
  }
  return rig(root, { head, tail, legs: q.legs, shadowRadiusX: 0.34, shadowRadiusZ: 0.44 });
}
export const buildPaddlotl: Builder = (sp) => axolotl(sp, false);
export const buildTidalotl: Builder = (sp) => axolotl(sp, true);

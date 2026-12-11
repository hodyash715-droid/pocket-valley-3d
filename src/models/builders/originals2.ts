import * as THREE from 'three';
import type { CreatureSpecies } from '../../types/game';
import { createStdMat } from '../materials';
import {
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

/* Wild creatures of Pocket Valley. All original designs. */

type Builder = (sp: CreatureSpecies) => BuiltCreatureRig;
const cream = (c = 0xfff2d6) => fur(c);
const dark = (c = 0x2a2220) => createStdMat(c, { roughness: 0.5 });

/** Simple quadruped torso + legs, head pivot and tail pivot. */
function base4(body: THREE.Material, o: { r: number; s: [number, number, number]; hip: number; legR: number; spread: number; front: number; back: number; head: [number, number, number]; headR: number; paw?: THREE.Material; belly?: THREE.Material }) {
  const root = new THREE.Group();
  const y = o.hip + o.r * o.s[1] * 0.55;
  blob(root, o.r, body, [0, y, 0], o.s);
  if (o.belly) blob(root, o.r * 0.8, o.belly, [0, y - o.r * 0.25, o.r * 0.3], [o.s[0] * 0.85, o.s[1] * 0.75, o.s[2] * 0.8]);
  const head = pivot(root, o.head);
  blob(head, o.headR, body, [0, 0, 0]);
  const legs = [
    leg(root, -o.spread, o.front, o.hip, o.legR, body, o.paw),
    leg(root, o.spread, o.front, o.hip, o.legR, body, o.paw),
    leg(root, -o.spread, o.back, o.hip, o.legR, body, o.paw),
    leg(root, o.spread, o.back, o.hip, o.legR, body, o.paw),
  ];
  const tail = pivot(root, [0, y + o.r * 0.15, -o.r * o.s[2] * 0.9]);
  return { root, head, legs, tail, y };
}

/* ---------------- Breezeling -> Galeplume ---------------- */

export const buildBreezeling: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const root = new THREE.Group();
  const body = pivot(root, [0, 0.42, 0]);
  const fluff = fur(primary);
  blob(body, 0.24, fluff, [0, 0, 0]);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    const yy = Math.cos(i * 1.7) * 0.15;
    blob(body, 0.09, fluff, [Math.cos(a) * 0.2, yy, Math.sin(a) * 0.2], [1, 1, 1], [0, 0, 0], 10);
  }
  blob(body, 0.14, fur(secondary), [0, -0.03, 0.15], [1.1, 0.95, 0.6]);
  eyes(body, { size: 0.055, x: 0.08, y: 0.02, z: 0.22, iris: eye, yaw: 0.3 });
  cone(body, 0.03, 0.07, gloss(accent), [0, -0.04, 0.27], [Math.PI / 2, 0, 0], 8);
  blush(body, 0.13, -0.04, 0.19, 0.03);
  // dandelion seed stalks
  const stalk = createStdMat(0xe8e2c8, { roughness: 0.7 });
  for (let i = 0; i < 5; i++) {
    const p = pivot(body, [0, 0.22, 0], [(i - 2) * 0.28, 0, (i % 2 ? 1 : -1) * 0.25]);
    capsule(p, 0.008, 0.16, stalk, [0, 0.09, 0]);
    for (let j = 0; j < 6; j++) {
      const a = (j / 6) * Math.PI * 2;
      capsule(p, 0.004, 0.05, stalk, [Math.cos(a) * 0.025, 0.2, Math.sin(a) * 0.025], [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9]);
    }
  }
  const lw = wing(body, -1, 'feather', 0.16, [0.21, 0.0, -0.02], feather(secondary), feather(accent));
  const rw = wing(body, 1, 'feather', 0.16, [0.21, 0.0, -0.02], feather(secondary), feather(accent));
  return rig(root, { head: body, leftWing: lw, rightWing: rw, baseHoverY: 0.1, shadowRadiusX: 0.3, shadowRadiusZ: 0.3, onAnimate: bob(body, 0.05, 2.6) });
};

export const buildGaleplume: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const root = new THREE.Group();
  const plum = feather(primary);
  const chest = feather(secondary);
  blob(root, 0.26, plum, [0, 0.62, 0], [0.85, 0.95, 1.25], [-0.35, 0, 0]);
  blob(root, 0.2, chest, [0, 0.6, 0.12], [0.9, 1.0, 0.8]);
  const head = pivot(root, [0, 0.98, 0.18]);
  blob(head, 0.17, plum, [0, 0, 0]);
  blob(head, 0.12, chest, [0, -0.04, 0.07], [1.1, 0.9, 0.9]);
  eyes(head, { size: 0.045, x: 0.09, y: 0.03, z: 0.12, iris: eye, yaw: 0.6, tilt: 0.2 });
  cone(head, 0.035, 0.12, gloss(accent), [0, -0.02, 0.2], [Math.PI / 2 + 0.2, 0, 0], 8);
  for (let i = 0; i < 3; i++) leaf(head, 0.24 - i * 0.04, 0.06, feather(accent), [0, 0.12, -0.04], [-0.9 - i * 0.3, 0, (i - 1) * 0.25]);
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) legs.push(leg(root, s * 0.09, 0.02, 0.4, 0.025, gloss(accent), gloss(accent)));
  const tail = pivot(root, [0, 0.55, -0.28]);
  const ribbon = feather(accent);
  for (let i = 0; i < 3; i++) {
    const t = pivot(tail, [(i - 1) * 0.05, 0, 0], [-0.4 - i * 0.12, (i - 1) * 0.35, 0]);
    blob(t, 0.06, i === 1 ? ribbon : plum, [0, 0, -0.32], [0.5, 0.15, 3.2]);
  }
  const lw = wing(root, -1, 'feather', 0.34, [0.17, 0.72, 0.0], plum, ribbon);
  const rw = wing(root, 1, 'feather', 0.34, [0.17, 0.72, 0.0], plum, ribbon);
  return rig(root, { head, tail, legs, leftWing: lw, rightWing: rw, shadowRadiusX: 0.35, shadowRadiusZ: 0.45 });
};

/* ---------------- Acornip -> Oakquill ---------------- */

export const buildAcornip: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const q = base4(fur(secondary), { r: 0.22, s: [1, 0.85, 1.1], hip: 0.12, legR: 0.04, spread: 0.11, front: 0.1, back: -0.1, head: [0, 0.34, 0.2], headR: 0.15, paw: dark(0x4a3020) });
  const { root, head } = q;
  // quill cloak
  const quill = createStdMat(primary, { roughness: 0.6 });
  blob(root, 0.235, quill, [0, q.y + 0.04, -0.03], [1.05, 0.9, 1.1]);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 * 3.2;
    const t = i / 26;
    const pos: [number, number, number] = [Math.sin(a) * 0.19 * (1 - t * 0.4), q.y + 0.08 + t * 0.12, -0.05 - Math.cos(a) * 0.15];
    cone(root, 0.03, 0.15, quill, pos, [-0.9 + t * 0.4, 0, -Math.sin(a) * 0.9], 5);
  }
  blob(head, 0.06, cream(secondary), [0, -0.04, 0.11], [1, 0.8, 1]);
  blob(head, 0.025, gloss(0x2b1b14), [0, -0.02, 0.17]);
  eyes(head, { size: 0.045, x: 0.07, y: 0.03, z: 0.11, iris: eye, yaw: 0.45 });
  blush(head, 0.1, -0.03, 0.08, 0.025);
  ear(head, -1, 'round', 0.08, [0.1, 0.08, 0], fur(secondary), skin(0xf6b8a0));
  ear(head, 1, 'round', 0.08, [0.1, 0.08, 0], fur(secondary), skin(0xf6b8a0));
  // acorn-cap helmet
  const cap = createStdMat(accent, { roughness: 0.85 });
  const helm = blob(head, 0.14, cap, [0, 0.06, -0.01], [1.08, 0.6, 1.08]);
  helm.geometry = new THREE.SphereGeometry(0.14, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  capsule(head, 0.012, 0.05, cap, [0, 0.16, -0.01]);
  return rig(root, { head, tail: q.tail, legs: q.legs, shadowRadiusX: 0.3, shadowRadiusZ: 0.34 });
};

export const buildOakquill: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const q = base4(fur(secondary), { r: 0.3, s: [1, 0.85, 1.25], hip: 0.2, legR: 0.06, spread: 0.15, front: 0.17, back: -0.17, head: [0, 0.48, 0.34], headR: 0.18, paw: dark(0x3a2618) });
  const { root, head } = q;
  const bark = createStdMat(primary, { roughness: 0.9, flatShading: true });
  blob(root, 0.31, bark, [0, q.y + 0.07, -0.04], [1.05, 0.85, 1.2]);
  for (let i = 0; i < 9; i++) {
    const x = ((i % 3) - 1) * 0.15;
    const z = 0.15 - Math.floor(i / 3) * 0.17;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.05, 0.15), bark);
    plate.position.set(x, q.y + 0.3 - Math.abs(x) * 0.6, z);
    plate.rotation.set(-0.2, 0, -x * 2);
    root.add(plate);
  }
  const leafy = skin(accent);
  for (let i = 0; i < 4; i++) leaf(root, 0.16, 0.09, leafy, [(i - 1.5) * 0.09, q.y + 0.34, -0.05 - i * 0.04], [-0.3, 0, (i - 1.5) * 0.5]);
  blob(head, 0.09, cream(secondary), [0, -0.05, 0.12], [1, 0.8, 1.1]);
  blob(head, 0.04, gloss(0x2b1b14), [0, -0.03, 0.21], [1.2, 0.8, 0.8]);
  for (const s of [-1, 1]) cone(head, 0.018, 0.08, cream(0xfffaf0), [s * 0.06, -0.08, 0.17], [0.3, 0, s * 0.5], 6);
  eyes(head, { size: 0.042, x: 0.09, y: 0.04, z: 0.13, iris: eye, yaw: 0.5, tilt: 0.2 });
  ear(head, -1, 'round', 0.1, [0.12, 0.1, -0.02], fur(secondary));
  ear(head, 1, 'round', 0.1, [0.12, 0.1, -0.02], fur(secondary));
  return rig(root, { head, tail: q.tail, legs: q.legs, shadowRadiusX: 0.4, shadowRadiusZ: 0.5 });
};

/* ---------------- Mossnail -> Capshell ---------------- */

function snail(sp: CreatureSpecies, big: boolean): BuiltCreatureRig {
  const { primary, secondary, accent, eye } = sp.palette;
  const k = big ? 1.3 : 1;
  const root = new THREE.Group();
  const bodyMat = skin(primary, 0.35);
  capsule(root, 0.1 * k, 0.45 * k, bodyMat, [0, 0.1 * k, 0.02 * k], [Math.PI / 2, 0, 0]).scale.set(1.3, 1, 0.7);
  const head = pivot(root, [0, 0.24 * k, 0.26 * k]);
  blob(head, 0.11 * k, bodyMat, [0, 0, 0], [1, 1.1, 1]);
  smile(head, -0.03 * k, 0.1 * k, 0.03 * k);
  blush(head, 0.08 * k, -0.01 * k, 0.07 * k, 0.022 * k);
  for (const s of [-1, 1]) {
    const st = pivot(head, [s * 0.05 * k, 0.08 * k, 0], [0.2, 0, -s * 0.3]);
    capsule(st, 0.015 * k, 0.1 * k, bodyMat, [0, 0.06 * k, 0]);
    const e = pivot(st, [0, 0.14 * k, 0.01 * k]);
    eyes(e, { size: 0.035 * k, x: 0, y: 0, z: 0.02 * k, iris: eye, yaw: 0 });
  }
  const shell = pivot(root, [0, 0.3 * k, -0.08 * k]);
  const shellMat = big ? stone(secondary) : skin(0xc9a27a, 0.5);
  for (let i = 0; i < 3; i++) torus(shell, (0.15 - i * 0.045) * k, (0.07 - i * 0.015) * k, shellMat, [0, i * 0.02 * k, 0.01 * i * k], [0, Math.PI / 2, 0]);
  blob(shell, 0.13 * k, shellMat, [0, 0, 0], [0.75, 1, 1]);
  if (big) {
    // spotted toadstool cap
    const capMat = skin(accent, 0.45);
    const cap = blob(shell, 0.24 * k, capMat, [0, 0.2 * k, 0], [1, 0.55, 1]);
    cap.geometry = new THREE.SphereGeometry(0.24 * k, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    capsule(shell, 0.05 * k, 0.08 * k, cream(0xfff8ec), [0, 0.14 * k, 0]);
    const spot = cream(0xffffff);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      const r = i === 0 ? 0 : 0.15 * k;
      blob(shell, 0.035 * k, spot, [Math.cos(a) * r, 0.2 * k + (i === 0 ? 0.13 * k : 0.08 * k), Math.sin(a) * r], [1, 0.35, 1]);
    }
  } else {
    const moss = skin(secondary, 0.8);
    for (let i = 0; i < 6; i++) blob(shell, 0.05, moss, [Math.cos(i) * 0.06, 0.13 + Math.sin(i * 2) * 0.02, Math.sin(i) * 0.08], [1, 0.6, 1], [0, 0, 0], 10);
    flower(shell, [0.03, 0.17, 0.02], 0.022, skin(accent), skin(0xffe066));
  }
  return rig(root, { head, shadowRadiusX: 0.25 * k, shadowRadiusZ: 0.4 * k });
}
export const buildMossnail: Builder = (sp) => snail(sp, false);
export const buildCapshell: Builder = (sp) => snail(sp, true);

/* ---------------- Glowbug -> Lumimoth ---------------- */

export const buildGlowbug: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const root = new THREE.Group();
  const shell = gloss(primary, 0.15);
  blob(root, 0.2, dark(0x1f2430), [0, 0.2, -0.02], [1, 0.7, 1.2]);
  for (const s of [-1, 1]) blob(root, 0.19, shell, [s * 0.09, 0.27, -0.04], [0.6, 0.6, 1.15], [0, 0, s * 0.25]);
  const lantern = blob(root, 0.12, glow(secondary, 2.2), [0, 0.22, -0.26], [1, 0.95, 1]);
  const head = pivot(root, [0, 0.24, 0.2]);
  blob(head, 0.12, dark(0x1f2430), [0, 0, 0]);
  eyes(head, { size: 0.045, x: 0.06, y: 0.02, z: 0.09, iris: eye, yaw: 0.4 });
  blush(head, 0.09, -0.03, 0.07, 0.02, accent);
  for (const s of [-1, 1]) {
    const a = pivot(head, [s * 0.04, 0.09, 0.02], [0.3, 0, -s * 0.4]);
    capsule(a, 0.008, 0.14, dark(0x1f2430), [0, 0.08, 0]);
    blob(a, 0.025, glow(secondary, 1.8), [0, 0.17, 0]);
  }
  const legs: THREE.Group[] = [];
  for (const z of [0.1, -0.12]) for (const s of [-1, 1]) legs.push(leg(root, s * 0.15, z, 0.12, 0.02, dark(0x1f2430)));
  const animate: Anim = ({ elapsed }) => {
    const p = 0.85 + Math.sin(elapsed * 3) * 0.15;
    lantern.scale.setScalar(p);
  };
  return rig(root, { head, legs, shadowRadiusX: 0.28, shadowRadiusZ: 0.36, onAnimate: animate });
};

export const buildLumimoth: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const root = new THREE.Group();
  const body = pivot(root, [0, 0.62, 0]);
  const fuzz = fur(primary);
  blob(body, 0.13, fuzz, [0, 0, 0], [1, 1.15, 1]);
  blob(body, 0.1, fuzz, [0, -0.15, -0.05], [0.9, 1.3, 0.9]);
  blob(body, 0.11, fur(secondary), [0, 0.12, 0.02], [1.3, 0.6, 1.1]);
  const head = pivot(body, [0, 0.16, 0.08]);
  blob(head, 0.1, fuzz, [0, 0, 0]);
  eyes(head, { size: 0.05, x: 0.06, y: 0.01, z: 0.07, iris: eye, yaw: 0.5, glow: true });
  for (const s of [-1, 1]) {
    const a = pivot(head, [s * 0.04, 0.08, 0.02], [0.2, 0, -s * 0.5]);
    for (let i = 0; i < 5; i++) leaf(a, 0.07, 0.025, fur(secondary), [0, 0.03 + i * 0.03, 0], [0, 0, s * (0.9 - i * 0.1)]);
  }
  const wingMat = jelly(primary, 0.85);
  const lw = wing(body, -1, 'insect', 0.6, [0.08, 0.04, -0.05], wingMat);
  const rw = wing(body, 1, 'insect', 0.6, [0.08, 0.04, -0.05], wingMat);
  for (const [w, s] of [[lw, -1], [rw, 1]] as const) {
    blob(w, 0.06, glow(accent, 2), [s * 0.3, 0.02, 0.02], [1, 0.2, 1]);
    blob(w, 0.04, glow(secondary, 2), [s * 0.22, -0.06, -0.15], [1, 0.2, 1]);
  }
  return rig(root, { head, leftWing: lw, rightWing: rw, baseHoverY: 0.15, shadowRadiusX: 0.35, shadowRadiusZ: 0.3, onAnimate: bob(body, 0.07, 2) });
};

/* ---------------- Ripploon -> Brinewal ---------------- */

function seal(sp: CreatureSpecies, big: boolean): BuiltCreatureRig {
  const { primary, secondary, accent, eye } = sp.palette;
  const k = big ? 1.45 : 1;
  const root = new THREE.Group();
  const body = skin(primary, 0.32);
  blob(root, 0.22 * k, body, [0, 0.2 * k, -0.04 * k], [1, 0.9, 1.35]);
  blob(root, 0.18 * k, skin(secondary, 0.4), [0, 0.17 * k, 0.07 * k], [1, 0.85, 1.1]);
  const head = pivot(root, [0, 0.42 * k, 0.2 * k]);
  blob(head, 0.17 * k, body, [0, 0, 0]);
  blob(head, 0.08 * k, skin(secondary, 0.4), [0, -0.05 * k, 0.12 * k], [1.3, 0.85, 0.9]);
  blob(head, 0.025 * k, gloss(0x22252b), [0, -0.01 * k, 0.19 * k]);
  eyes(head, { size: 0.05 * k, x: 0.075 * k, y: 0.05 * k, z: 0.13 * k, iris: eye, yaw: 0.4 });
  const whisk = dark(0x52586b);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) capsule(head, 0.004 * k, 0.08 * k, whisk, [s * 0.1 * k, -0.05 * k - i * 0.02 * k, 0.14 * k], [0, 0, Math.PI / 2 + s * (0.1 - i * 0.2)]);
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const f = pivot(root, [s * 0.19 * k, 0.12 * k, 0.1 * k], [0, s * 0.4, -s * 0.6]);
    blob(f, 0.08 * k, body, [s * 0.05 * k, -0.03 * k, 0], [1.2, 0.3, 0.7]);
    legs.push(f);
  }
  const tail = pivot(root, [0, 0.1 * k, -0.32 * k]);
  for (const s of [-1, 1]) blob(tail, 0.07 * k, body, [s * 0.06 * k, 0, -0.05 * k], [1, 0.3, 0.8], [0, s * 0.5, 0]);
  if (big) {
    const tusk = cream(0xfff8ec);
    const coral = skin(accent, 0.6);
    for (const s of [-1, 1]) {
      const t = cone(head, 0.022 * k, 0.2 * k, tusk, [s * 0.045 * k, -0.15 * k, 0.15 * k], [Math.PI, 0, 0], 8);
      t.rotation.x = Math.PI - 0.25;
      for (let i = 0; i < 3; i++) capsule(head, 0.012 * k, 0.05 * k, coral, [s * (0.05 + i * 0.01) * k, -0.1 * k - i * 0.03 * k, 0.17 * k], [0.3, 0, s * (0.6 + i * 0.3)]);
    }
    blob(head, 0.05 * k, cream(0xe8e2d8), [0, -0.07 * k, 0.15 * k], [1.6, 0.7, 0.8]);
    return rig(root, { head, legs, tail, shadowRadiusX: 0.42 * k, shadowRadiusZ: 0.5 * k });
  }
  const bubble = blob(head, 0.08, jelly(accent, 0.45), [0, 0.12, 0.17], [1, 1, 1]);
  return rig(root, {
    head, legs, tail, shadowRadiusX: 0.32, shadowRadiusZ: 0.4,
    onAnimate: ({ elapsed }) => {
      bubble.position.y = 0.13 + Math.abs(Math.sin(elapsed * 2.4)) * 0.06;
    },
  });
}
export const buildRipploon: Builder = (sp) => seal(sp, false);
export const buildBrinewal: Builder = (sp) => seal(sp, true);

/* ---------------- Cindersnout -> Magmaboar ---------------- */

export const buildCindersnout: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const body = skin(primary, 0.45);
  const q = base4(body, { r: 0.24, s: [1, 0.88, 1.15], hip: 0.14, legR: 0.045, spread: 0.12, front: 0.11, back: -0.12, head: [0, 0.42, 0.22], headR: 0.17, paw: dark(secondary) });
  const { root, head } = q;
  const snout = blob(head, 0.065, skin(0xf9c4bd, 0.4), [0, -0.03, 0.16], [1.2, 0.9, 0.6]);
  for (const s of [-1, 1]) blob(head, 0.014, dark(0x5a3030), [s * 0.025, -0.03, 0.195], [1, 1.3, 0.5]);
  eyes(head, { size: 0.045, x: 0.08, y: 0.05, z: 0.12, iris: eye, yaw: 0.45 });
  blush(head, 0.12, -0.03, 0.1, 0.03, 0xff7f7f);
  ear(head, -1, 'pointy', 0.1, [0.11, 0.1, -0.02], body, skin(0xf9c4bd));
  ear(head, 1, 'pointy', 0.1, [0.11, 0.1, -0.02], body, skin(0xf9c4bd));
  const tuft = flame(head, [0, 0.14, -0.02], 0.7, [accent, 0xffb02e, 0xfff3b0]);
  torus(q.tail, 0.04, 0.012, body, [0, 0.02, -0.03], [0, Math.PI / 2, 0], Math.PI * 1.6);
  void snout;
  return rig(root, { head, tail: q.tail, legs: q.legs, shadowRadiusX: 0.32, shadowRadiusZ: 0.38, onAnimate: tuft.animate });
};

export const buildMagmaboar: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const body = skin(primary, 0.6);
  const q = base4(body, { r: 0.33, s: [1, 0.9, 1.3], hip: 0.24, legR: 0.07, spread: 0.17, front: 0.2, back: -0.2, head: [0, 0.56, 0.42], headR: 0.21, paw: dark(secondary) });
  const { root, head } = q;
  const lava = glow(accent, 2.1);
  const rock = stone(secondary);
  for (let i = 0; i < 6; i++) {
    const p = blob(root, 0.12, rock, [((i % 2) - 0.5) * 0.18, q.y + 0.26, 0.18 - i * 0.08], [1, 0.6, 1], [0.2, i, 0], 6);
    p.rotation.z = (i % 2 ? 1 : -1) * 0.3;
  }
  for (let i = 0; i < 5; i++) capsule(root, 0.012, 0.2, lava, [((i % 3) - 1) * 0.25, q.y - 0.02, 0.2 - i * 0.1], [i, 0.4, 1.2]);
  blob(head, 0.1, skin(secondary, 0.6), [0, -0.05, 0.17], [1.2, 0.85, 0.7]);
  for (const s of [-1, 1]) {
    blob(head, 0.016, lava, [s * 0.035, -0.04, 0.24]);
    cone(head, 0.03, 0.18, glow(0xffc46b, 1.8), [s * 0.11, -0.07, 0.17], [-0.4, 0, s * -0.5], 8);
  }
  eyes(head, { size: 0.042, x: 0.1, y: 0.06, z: 0.15, iris: eye, yaw: 0.5, tilt: 0.3, glow: true });
  ear(head, -1, 'pointy', 0.12, [0.14, 0.12, -0.03], body);
  ear(head, 1, 'pointy', 0.12, [0.14, 0.12, -0.03], body);
  const anims: Anim[] = [];
  for (let i = 0; i < 3; i++) anims.push(flame(root, [0, q.y + 0.33, 0.12 - i * 0.14], 0.8, [accent, 0xffb02e, 0xfff3b0]).animate);
  return rig(root, { head, tail: q.tail, legs: q.legs, shadowRadiusX: 0.45, shadowRadiusZ: 0.55, onAnimate: combine(...anims) });
};

/* ---------------- Pebblor -> Bouldillo ---------------- */

function armadillo(sp: CreatureSpecies, big: boolean): BuiltCreatureRig {
  const { primary, secondary, accent, eye } = sp.palette;
  const k = big ? 1.35 : 1;
  const hide = skin(accent === 0x7fd1c7 ? 0xd8c7a8 : accent, 0.5);
  const q = base4(hide, { r: 0.2 * k, s: [1, 0.85, 1.2], hip: 0.12 * k, legR: 0.045 * k, spread: 0.12 * k, front: 0.12 * k, back: -0.12 * k, head: [0, 0.3 * k, 0.26 * k], headR: 0.12 * k, paw: dark(0x3b342c) });
  const { root, head } = q;
  const shell = stone(primary);
  const band = stone(secondary);
  for (let i = 0; i < 5; i++) {
    const t = torus(root, 0.2 * k, (big ? 0.07 : 0.05) * k, i % 2 ? band : shell, [0, q.y + 0.02 * k, (0.16 - i * 0.08) * k], [0, 0, 0], Math.PI);
    t.scale.set(1.05, 1.05 - Math.abs(i - 2) * 0.12, 1);
  }
  if (big) {
    for (let i = 0; i < 6; i++) blob(root, 0.08, shell, [((i % 3) - 1) * 0.14, q.y + 0.3, 0.12 - Math.floor(i / 3) * 0.2], [1, 0.8, 1], [i, i, 0], 6);
    for (let i = 0; i < 4; i++) cone(root, 0.035, 0.16, glow(accent, 1.5), [((i % 2) - 0.5) * 0.2, q.y + 0.38, 0.05 - Math.floor(i / 2) * 0.2], [0, 0, ((i % 2) - 0.5) * 0.6], 6);
  }
  cone(head, 0.06 * k, 0.16 * k, hide, [0, -0.02 * k, 0.12 * k], [Math.PI / 2, 0, 0], 10);
  blob(head, 0.02 * k, gloss(0x2a2520), [0, -0.02 * k, 0.2 * k]);
  eyes(head, { size: 0.035 * k, x: 0.065 * k, y: 0.03 * k, z: 0.08 * k, iris: eye, yaw: 0.55 });
  ear(head, -1, 'long', 0.18 * k, [0.06 * k, 0.07 * k, -0.03 * k], hide, skin(0xf2b8a0));
  ear(head, 1, 'long', 0.18 * k, [0.06 * k, 0.07 * k, -0.03 * k], hide, skin(0xf2b8a0));
  cone(q.tail, 0.04 * k, 0.22 * k, band, [0, -0.05 * k, -0.1 * k], [-Math.PI / 2 - 0.4, 0, 0], 8);
  return rig(root, { head, tail: q.tail, legs: q.legs, shadowRadiusX: 0.3 * k, shadowRadiusZ: 0.38 * k });
}
export const buildPebblor: Builder = (sp) => armadillo(sp, false);
export const buildBouldillo: Builder = (sp) => armadillo(sp, true);

/* ---------------- Granitox ---------------- */

export const buildGranitox: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const body = stone(primary);
  const q = base4(body, { r: 0.32, s: [1.05, 0.9, 1.3], hip: 0.26, legR: 0.075, spread: 0.18, front: 0.2, back: -0.22, head: [0, 0.6, 0.42], headR: 0.19, paw: stone(secondary) });
  const { root, head } = q;
  blob(root, 0.26, stone(secondary), [0, q.y + 0.18, 0.12], [1.1, 0.7, 0.9]);
  blob(head, 0.12, stone(secondary), [0, -0.06, 0.12], [1.2, 0.85, 0.9]);
  for (const s of [-1, 1]) blob(head, 0.018, dark(0x22201e), [s * 0.04, -0.06, 0.23]);
  eyes(head, { size: 0.042, x: 0.1, y: 0.05, z: 0.13, iris: eye, yaw: 0.55 });
  const crystal = glow(accent, 1.6);
  for (const s of [-1, 1]) {
    const h = pivot(head, [s * 0.15, 0.08, -0.02], [0, 0, -s * 1.1]);
    cone(h, 0.045, 0.22, stone(secondary), [0, 0.1, 0], [0, 0, 0], 7);
    const tip = pivot(h, [0, 0.2, 0], [0, 0, s * 1.3]);
    cone(tip, 0.04, 0.18, crystal, [0, 0.08, 0], [0, 0, 0], 6);
  }
  for (let i = 0; i < 4; i++) cone(root, 0.05, 0.2, crystal, [((i % 2) - 0.5) * 0.12, q.y + 0.32, 0.05 - i * 0.12], [0.2, 0, ((i % 2) - 0.5) * 0.7], 6);
  capsule(q.tail, 0.025, 0.2, body, [0, -0.1, -0.05], [0.5, 0, 0]);
  blob(q.tail, 0.05, crystal, [0, -0.2, -0.1]);
  return rig(root, { head, tail: q.tail, legs: q.legs, shadowRadiusX: 0.45, shadowRadiusZ: 0.55 });
};

/* ---------------- Voltpaca ---------------- */

export const buildVoltpaca: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const wool = fur(primary);
  const q = base4(wool, { r: 0.25, s: [1, 0.9, 1.2], hip: 0.3, legR: 0.04, spread: 0.11, front: 0.14, back: -0.14, head: [0, 0.98, 0.28], headR: 0.13, paw: dark(0x3b3b3b) });
  const { root, head } = q;
  for (let i = 0; i < 16; i++) {
    const a = i * 2.39;
    blob(root, 0.1, wool, [Math.cos(a) * 0.2, q.y + Math.sin(i * 1.3) * 0.1, Math.sin(a) * 0.24], [1, 1, 1], [0, 0, 0], 10);
  }
  // neck
  for (let i = 0; i < 4; i++) blob(root, 0.1 - i * 0.005, wool, [0, q.y + 0.18 + i * 0.1, 0.2 + i * 0.02], [1, 1, 1], [0, 0, 0], 12);
  blob(head, 0.08, fur(0xf3e3c3), [0, -0.04, 0.09], [1, 0.85, 1.1]);
  eyes(head, { size: 0.04, x: 0.07, y: 0.03, z: 0.09, iris: eye, yaw: 0.5, sy: 0.9 });
  smile(head, -0.06, 0.16, 0.02);
  ear(head, -1, 'long', 0.14, [0.07, 0.09, -0.02], wool);
  ear(head, 1, 'long', 0.14, [0.07, 0.09, -0.02], wool);
  // yellow static tuft
  const zap = glow(secondary, 1.6);
  for (let i = 0; i < 5; i++) blob(head, 0.04, zap, [Math.cos(i * 1.25) * 0.05, 0.12, Math.sin(i * 1.25) * 0.05 - 0.01], [1, 0.8, 1], [0, 0, 0], 10);
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) sparks.push(cone(root, 0.02, 0.09, glow(accent, 2.2), [0, 0, 0], [0, 0, 0.6], 4));
  blob(q.tail, 0.07, wool, [0, 0, -0.03]);
  return rig(root, {
    head, tail: q.tail, legs: q.legs, shadowRadiusX: 0.34, shadowRadiusZ: 0.44,
    onAnimate: ({ elapsed }) =>
      sparks.forEach((s, i) => {
        const a = elapsed * 2.5 + i * 2.1;
        s.position.set(Math.cos(a) * 0.32, q.y + 0.1 + Math.sin(elapsed * 6 + i) * 0.1, Math.sin(a) * 0.32);
        s.visible = Math.sin(elapsed * 9 + i * 3) > -0.3;
      }),
  });
};

/* ---------------- Zephyray ---------------- */

export const buildZephyray: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const root = new THREE.Group();
  const body = pivot(root, [0, 0.65, 0]);
  const top = skin(primary, 0.3);
  blob(body, 0.24, top, [0, 0, 0], [1, 0.35, 1.2]);
  blob(body, 0.22, skin(secondary, 0.35), [0, -0.03, 0.02], [0.95, 0.25, 1.1]);
  const lw = wing(body, -1, 'fin', 0.7, [0.12, 0, 0], top);
  const rw = wing(body, 1, 'fin', 0.7, [0.12, 0, 0], top);
  for (const [w, s] of [[lw, -1], [rw, 1]] as const) {
    for (let i = 0; i < 3; i++) blob(w, 0.03, glow(accent, 1.8), [s * (0.18 + i * 0.12), 0.05, 0.04 - i * 0.03], [1, 0.3, 1]);
  }
  eyes(body, { size: 0.045, x: 0.12, y: 0.05, z: 0.22, iris: eye, yaw: 0.5 });
  smile(body, -0.02, 0.27, 0.04);
  for (const s of [-1, 1]) blob(body, 0.05, top, [s * 0.1, 0.0, 0.3], [0.6, 0.4, 1.2], [0, -s * 0.3, 0]);
  const tail = pivot(body, [0, 0, -0.27]);
  capsule(tail, 0.015, 0.5, top, [0, 0, -0.27], [Math.PI / 2, 0, 0]);
  blob(tail, 0.03, glow(accent, 1.8), [0, 0, -0.55]);
  const anim: Anim = ({ elapsed }) => {
    body.position.y = 0.65 + Math.sin(elapsed * 1.8) * 0.06;
    body.rotation.z = Math.sin(elapsed * 1.3) * 0.08;
    tail.rotation.y = Math.sin(elapsed * 2.4) * 0.3;
  };
  return rig(root, { head: undefined, leftWing: lw, rightWing: rw, baseHoverY: 0.05, shadowRadiusX: 0.5, shadowRadiusZ: 0.35, onAnimate: anim });
};

/* ---------------- Cactoad ---------------- */

export const buildCactoad: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const root = new THREE.Group();
  const skinMat = skin(primary, 0.5);
  blob(root, 0.27, skinMat, [0, 0.24, -0.02], [1.15, 0.8, 1.05]);
  blob(root, 0.22, skin(secondary, 0.5), [0, 0.18, 0.1], [1.1, 0.7, 0.9]);
  const head = pivot(root, [0, 0.38, 0.2]);
  blob(head, 0.18, skinMat, [0, 0, 0], [1.25, 0.8, 1]);
  for (const s of [-1, 1]) blob(head, 0.08, skinMat, [s * 0.12, 0.1, 0.02]);
  eyes(head, { size: 0.05, x: 0.12, y: 0.12, z: 0.07, iris: eye, yaw: 0.35, sy: 0.75, tilt: 0.15 });
  torus(head, 0.11, 0.012, dark(0x3d2b2b), [0, -0.04, 0.12], [0.35, 0, Math.PI], Math.PI);
  // cactus lobes with spines
  const cactus = skin(0x4f8a3a, 0.55);
  const spine = cream(0xfff8e1);
  const lobes: [number, number, number, number][] = [[0, 0.5, -0.08, 0.12], [-0.13, 0.43, -0.12, 0.09], [0.14, 0.44, -0.1, 0.1]];
  for (const [x, y, z, r] of lobes) {
    blob(root, r, cactus, [x, y, z], [1, 1.5, 1]);
    for (let i = 0; i < 6; i++) cone(root, 0.008, 0.05, spine, [x + Math.cos(i) * r * 0.95, y + ((i % 3) - 1) * r * 0.7, z + Math.sin(i) * r * 0.95], [0, 0, Math.cos(i) * -1.5], 4);
  }
  flower(root, [0, 0.69, -0.08], 0.035, skin(accent), skin(0xffe066));
  const legs: THREE.Group[] = [];
  for (const [x, z] of [[-0.22, 0.12], [0.22, 0.12], [-0.25, -0.15], [0.25, -0.15]]) legs.push(leg(root, x, z, 0.1, 0.05, skinMat));
  return rig(root, { head, legs, shadowRadiusX: 0.38, shadowRadiusZ: 0.38 });
};

/* ---------------- Wispwick ---------------- */

export const buildWispwick: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const root = new THREE.Group();
  const body = pivot(root, [0, 0.35, 0]);
  const wax = skin(primary, 0.35);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.34, 20), wax);
  body.add(c);
  blob(body, 0.15, wax, [0, 0.17, 0], [1, 0.3, 1]);
  for (let i = 0; i < 5; i++) capsule(body, 0.025, 0.06 + (i % 2) * 0.05, wax, [Math.cos(i * 1.3) * 0.15, 0.1 - (i % 2) * 0.03, Math.sin(i * 1.3) * 0.15]);
  blob(body, 0.17, skin(secondary, 0.4), [0, -0.17, 0], [1, 0.25, 1]);
  eyes(body, { size: 0.045, x: 0.06, y: 0.03, z: 0.14, iris: eye, yaw: 0.35 });
  blush(body, 0.1, -0.02, 0.13, 0.025, 0xffa07a);
  capsule(body, 0.008, 0.04, dark(0x2b2b2b), [0, 0.22, 0]);
  const f = flame(body, [0, 0.22, 0], 0.95, [accent, 0xffc04d, 0xfff7d6]);
  const lw = pivot(body, [-0.17, 0, 0], [0, 0, 0.6]);
  blob(lw, 0.04, glow(accent, 1.4), [-0.04, -0.03, 0], [1.4, 0.8, 0.8]);
  const rw = pivot(body, [0.17, 0, 0], [0, 0, -0.6]);
  blob(rw, 0.04, glow(accent, 1.4), [0.04, -0.03, 0], [1.4, 0.8, 0.8]);
  return rig(root, { head: body, leftArm: lw, rightArm: rw, baseHoverY: 0.12, shadowRadiusX: 0.24, shadowRadiusZ: 0.24, onAnimate: combine(f.animate, bob(body, 0.05, 2.2)) });
};

/* ---------------- Zapeel ---------------- */

export const buildZapeel: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const root = new THREE.Group();
  const bodyMat = skin(primary, 0.25);
  const belly = skin(secondary, 0.3);
  const stripe = glow(accent, 1.8);
  const segs: THREE.Group[] = [];
  const N = 9;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const g = pivot(root, [Math.sin(t * Math.PI * 1.6) * 0.18, 0.08 + t * 0.62, -0.25 + t * 0.32]);
    const r = 0.09 + Math.sin(t * Math.PI) * 0.03;
    blob(g, r, bodyMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 14);
    blob(g, r * 0.85, belly, [0, 0, r * 0.25], [0.9, 0.9, 0.8], [0, 0, 0], 12);
    if (i % 2 === 0 && i < N - 1) blob(g, r * 0.5, stripe, [0, r * 0.4, -r * 0.6], [0.3, 1.2, 0.8]);
    segs.push(g);
  }
  const head = pivot(segs[N - 1], [0, 0.06, 0.06]);
  blob(head, 0.13, bodyMat, [0, 0, 0], [1, 0.85, 1.2]);
  eyes(head, { size: 0.045, x: 0.08, y: 0.03, z: 0.1, iris: eye, yaw: 0.5, glow: true });
  smile(head, -0.05, 0.14, 0.035);
  for (const s of [-1, 1]) ear(head, s, 'fin', 0.16, [0.1, 0.02, -0.03], jelly(accent, 0.8));
  const anim: Anim = ({ elapsed }) => {
    segs.forEach((g, i) => {
      g.position.x = Math.sin((i / (N - 1)) * Math.PI * 1.6 + elapsed * 2.2) * 0.16;
    });
  };
  return rig(root, { head, shadowRadiusX: 0.3, shadowRadiusZ: 0.4, onAnimate: anim });
};

/* ---------------- Crystalynx ---------------- */

export const buildCrystalynx: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const body = fur(primary);
  const q = base4(body, { r: 0.27, s: [0.85, 0.82, 1.35], hip: 0.36, legR: 0.055, spread: 0.12, front: 0.2, back: -0.2, head: [0, 0.82, 0.36], headR: 0.19, paw: fur(secondary), belly: cream(0xf7f9fc) });
  const { root, head } = q;
  blob(head, 0.12, cream(0xf7f9fc), [0, -0.06, 0.1], [1.2, 0.8, 1]);
  blob(head, 0.025, gloss(0x6b4f8a), [0, -0.02, 0.2]);
  eyes(head, { size: 0.048, x: 0.09, y: 0.04, z: 0.14, iris: eye, yaw: 0.5, sy: 0.95, tilt: 0.2 });
  const crystal = glow(accent, 1.7);
  for (const s of [-1, 1]) {
    const e = ear(head, s, 'pointy', 0.2, [0.12, 0.11, -0.03], body, fur(secondary));
    cone(e, 0.03, 0.14, crystal, [0, 0.24, 0], [0, 0, 0], 5);
    for (let i = 0; i < 3; i++) cone(head, 0.012, 0.1, cream(0xffffff), [s * 0.17, -0.07 - i * 0.025, 0.05], [0, 0, s * (1.8 + i * 0.25)], 4);
  }
  for (let i = 0; i < 5; i++) cone(root, 0.04, 0.16 - Math.abs(i - 2) * 0.02, crystal, [0, q.y + 0.2, 0.2 - i * 0.1], [-0.3, 0, 0], 5);
  blob(q.tail, 0.07, body, [0, 0.05, -0.04], [0.8, 1.3, 0.8]);
  cone(q.tail, 0.05, 0.14, crystal, [0, 0.17, -0.05], [-0.3, 0, 0], 5);
  return rig(root, { head, tail: q.tail, legs: q.legs, shadowRadiusX: 0.4, shadowRadiusZ: 0.5 });
};

/* ---------------- Nimbuluma (legendary) ---------------- */

export const buildNimbuluma: Builder = (sp) => {
  const { primary, secondary, accent, eye } = sp.palette;
  const root = new THREE.Group();
  const body = pivot(root, [0, 0.75, 0]);
  const hide = skin(primary, 0.4);
  blob(body, 0.4, hide, [0, 0, 0], [0.9, 0.75, 1.4]);
  blob(body, 0.36, skin(secondary, 0.4), [0, -0.08, 0.05], [0.85, 0.6, 1.3]);
  eyes(body, { size: 0.06, x: 0.25, y: 0.02, z: 0.38, iris: eye, yaw: 0.9 });
  smile(body, -0.12, 0.53, 0.08);
  const mark = glow(accent, 1.4);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) blob(body, 0.04, mark, [s * 0.3, 0.12, 0.25 - i * 0.18], [0.4, 0.6, 1]);
  const cloud = fur(0xffffff);
  for (let i = 0; i < 9; i++) blob(body, 0.12 + (i % 3) * 0.03, cloud, [Math.cos(i * 0.9) * 0.28, 0.27, 0.3 - i * 0.09], [1, 0.7, 1], [0, 0, 0], 12);
  const lw = wing(body, -1, 'fin', 0.45, [0.3, -0.08, 0.15], hide);
  const rw = wing(body, 1, 'fin', 0.45, [0.3, -0.08, 0.15], hide);
  const tail = pivot(body, [0, 0.02, -0.5]);
  capsule(tail, 0.1, 0.25, hide, [0, 0, -0.12], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) blob(tail, 0.16, hide, [s * 0.14, 0.02, -0.32], [1.2, 0.2, 0.7], [0, s * 0.4, 0]);
  const puffs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) puffs.push(blob(root, 0.1, cloud, [0, 0, 0], [1.4, 0.7, 1], [0, 0, 0], 12));
  const anim: Anim = ({ elapsed }) => {
    body.position.y = 0.75 + Math.sin(elapsed * 1.2) * 0.08;
    body.rotation.x = Math.sin(elapsed * 0.9) * 0.05;
    puffs.forEach((p, i) => {
      const a = elapsed * 0.4 + (i / puffs.length) * Math.PI * 2;
      p.position.set(Math.cos(a) * 0.7, 0.35 + Math.sin(a * 2) * 0.1, Math.sin(a) * 0.7);
    });
  };
  return rig(root, { tail, leftWing: lw, rightWing: rw, baseHoverY: 0.05, shadowRadiusX: 0.6, shadowRadiusZ: 0.7, onAnimate: anim });
};

// Keep tree-shaking quiet about helpers used only by some builders.
void quills;

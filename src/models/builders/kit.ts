import * as THREE from 'three';
import {
  createClearcoatMat,
  createCreatureSkinMat,
  createExpressiveEye,
  createHdrGlowMat,
  createLeafGeometry,
  createStdMat,
  getCragRockBumpTexture,
  getFeatherSheenBumpTexture,
} from '../materials';
import type { BuiltCreatureRig, CustomAnimContext } from './rigTypes';

/*
 * Small modelling kit for Pocket Valley's original creatures.
 * Every creature is built from soft primitives on a shared rig contract:
 * stands on y = 0, faces +Z, ~1 unit tall before species scale.
 */

export type V3 = [number, number, number];
export type Anim = (ctx: CustomAnimContext) => void;

export const skin = (c: number, rough = 0.52) => createCreatureSkinMat(c, { roughness: rough });
export const fur = (c: number) =>
  createStdMat(c, { roughness: 0.62, sheen: 0.55, sheenRoughness: 0.5, sheenColor: 0xfff6e2 });
export const feather = (c: number) =>
  createStdMat(c, {
    roughness: 0.5,
    sheen: 0.45,
    sheenColor: 0xfff3dd,
    bumpMap: getFeatherSheenBumpTexture() ?? undefined,
    bumpScale: 0.014,
  });
export const gloss = (c: number, rough = 0.2) => createClearcoatMat(c, { roughness: rough });
export const stone = (c: number) =>
  createStdMat(c, {
    roughness: 0.86,
    flatShading: true,
    bumpMap: getCragRockBumpTexture() ?? undefined,
    bumpScale: 0.03,
    sheen: 0,
  });
export const glow = (c: number, k = 1.7) => createHdrGlowMat(c, c, k);
export const jelly = (c: number, opacity = 0.62) =>
  createStdMat(c, {
    roughness: 0.15,
    transparent: true,
    opacity,
    clearcoat: 0.9,
    emissive: c,
    emissiveIntensity: 0.25,
    side: THREE.DoubleSide,
  });

/** Ellipsoid blob */
export function blob(
  parent: THREE.Object3D,
  r: number,
  mat: THREE.Material,
  pos: V3,
  scale: V3 = [1, 1, 1],
  rot: V3 = [0, 0, 0],
  seg = 20
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.75))), mat);
  m.position.set(...pos);
  m.scale.set(...scale);
  m.rotation.set(...rot);
  parent.add(m);
  return m;
}

export function cone(
  parent: THREE.Object3D,
  r: number,
  h: number,
  mat: THREE.Material,
  pos: V3,
  rot: V3 = [0, 0, 0],
  seg = 12
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat);
  m.position.set(...pos);
  m.rotation.set(...rot);
  parent.add(m);
  return m;
}

export function capsule(
  parent: THREE.Object3D,
  r: number,
  len: number,
  mat: THREE.Material,
  pos: V3,
  rot: V3 = [0, 0, 0]
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), mat);
  m.position.set(...pos);
  m.rotation.set(...rot);
  parent.add(m);
  return m;
}

export function torus(
  parent: THREE.Object3D,
  r: number,
  tube: number,
  mat: THREE.Material,
  pos: V3,
  rot: V3 = [0, 0, 0],
  arc = Math.PI * 2
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 24, arc), mat);
  m.position.set(...pos);
  m.rotation.set(...rot);
  parent.add(m);
  return m;
}

export function pivot(parent: THREE.Object3D, pos: V3, rot: V3 = [0, 0, 0]): THREE.Group {
  const g = new THREE.Group();
  g.position.set(...pos);
  g.rotation.set(...rot);
  parent.add(g);
  return g;
}

export function leaf(
  parent: THREE.Object3D,
  len: number,
  width: number,
  mat: THREE.Material,
  pos: V3,
  rot: V3
): THREE.Mesh {
  const m = new THREE.Mesh(createLeafGeometry(len, width, 0.022), mat);
  m.position.set(...pos);
  m.rotation.set(...rot);
  parent.add(m);
  return m;
}

/** Two eyes on a head, mirrored. `yaw` turns them outward a little. */
export function eyes(
  head: THREE.Object3D,
  o: { size: number; x: number; y: number; z: number; iris?: number; yaw?: number; sx?: number; sy?: number; glow?: boolean; tilt?: number }
): void {
  for (const s of [-1, 1]) {
    const e = createExpressiveEye({
      size: o.size,
      irisColor: o.iris,
      scaleX: o.sx ?? 1,
      scaleY: o.sy ?? 1.15,
      glowIris: o.glow,
      angryTilt: o.tilt ? -s * o.tilt : undefined,
    });
    e.position.set(s * o.x, o.y, o.z);
    e.rotation.y = s * (o.yaw ?? 0.32);
    head.add(e);
  }
}

/** Rosy cheek dots */
export function blush(head: THREE.Object3D, x: number, y: number, z: number, r = 0.04, color = 0xff8fa3): void {
  const m = createStdMat(color, { roughness: 0.6, transparent: true, opacity: 0.8 });
  for (const s of [-1, 1]) blob(head, r, m, [s * x, y, z], [1, 0.6, 0.3], [0, s * 0.5, 0], 10);
}

/** Small curved smile */
export function smile(head: THREE.Object3D, y: number, z: number, w = 0.05, color = 0x4a2323): void {
  torus(head, w, w * 0.16, createStdMat(color, { roughness: 0.6 }), [0, y, z], [0, 0, Math.PI], Math.PI);
}

/** A leg on a hip pivot. Returns the pivot so the rig can swing it. */
export function leg(
  root: THREE.Object3D,
  x: number,
  z: number,
  hipY: number,
  r: number,
  mat: THREE.Material,
  paw?: THREE.Material
): THREE.Group {
  const hip = pivot(root, [x, hipY, z]);
  capsule(hip, r, Math.max(0.01, hipY - r * 2), mat, [0, -hipY / 2, 0]);
  blob(hip, r * 1.18, paw ?? mat, [0, -hipY + r * 0.85, r * 0.35], [1, 0.72, 1.25], [0, 0, 0], 12);
  return hip;
}

/** Ear on a head; kinds keep silhouettes varied. */
export function ear(
  head: THREE.Object3D,
  side: number,
  kind: 'pointy' | 'round' | 'long' | 'leaf' | 'fin' | 'droop',
  size: number,
  pos: V3,
  mat: THREE.Material,
  inner?: THREE.Material
): THREE.Group {
  const p = pivot(head, [side * pos[0], pos[1], pos[2]]);
  if (kind === 'pointy') {
    p.rotation.set(-0.1, 0, -side * 0.35);
    cone(p, size * 0.45, size, mat, [0, size / 2, 0], [0, 0, 0], 4).scale.set(1, 1, 0.45);
    if (inner) cone(p, size * 0.28, size * 0.7, inner, [0, size * 0.42, size * 0.06], [0, 0, 0], 4).scale.set(1, 1, 0.3);
  } else if (kind === 'round') {
    p.rotation.set(0, 0, -side * 0.3);
    blob(p, size * 0.5, mat, [0, size * 0.4, 0], [1, 1, 0.35]);
    if (inner) blob(p, size * 0.33, inner, [0, size * 0.4, size * 0.08], [1, 1, 0.25]);
  } else if (kind === 'long') {
    p.rotation.set(-0.25, 0, -side * 0.25);
    blob(p, size * 0.22, mat, [0, size * 0.5, 0], [1, 2.6, 0.5]);
    if (inner) blob(p, size * 0.14, inner, [0, size * 0.5, size * 0.07], [1, 2.4, 0.3]);
  } else if (kind === 'droop') {
    p.rotation.set(0.2, 0, -side * 1.9);
    blob(p, size * 0.24, mat, [0, size * 0.45, 0], [1, 2.1, 0.55]);
  } else if (kind === 'leaf') {
    p.rotation.set(-0.15, 0, -side * 0.55);
    leaf(p, size, size * 0.55, mat, [0, 0, 0], [0, 0, 0]);
  } else {
    // fin
    p.rotation.set(0, side * 0.5, -side * 0.9);
    blob(p, size * 0.4, mat, [0, size * 0.35, 0], [0.35, 1.1, 0.9]);
  }
  return p;
}

/** Flickering bloom flame made of stacked glowing cones. */
export function flame(parent: THREE.Object3D, pos: V3, scale = 1, colors = [0xff5a1f, 0xffb02e, 0xfff3b0]): { group: THREE.Group; animate: Anim } {
  const g = pivot(parent, pos);
  const parts: THREE.Mesh[] = [];
  colors.forEach((c, i) => {
    const k = 1 - i * 0.28;
    const m = cone(g, 0.11 * k * scale, 0.34 * k * scale, glow(c, 1.6 + i * 0.4), [0, 0.15 * k * scale, 0.01 * i], [0, 0, 0], 10);
    parts.push(m);
  });
  const animate: Anim = ({ elapsed }) => {
    parts.forEach((m, i) => {
      const f = 1 + Math.sin(elapsed * (13 + i * 4) + i) * 0.12;
      m.scale.set(1 / f, f, 1 / f);
      m.rotation.z = Math.sin(elapsed * 7 + i * 2) * 0.12;
    });
  };
  return { group: g, animate };
}

/** Feathered, membrane or insect wing on a shoulder pivot (flaps on Y/Z). */
export function wing(
  root: THREE.Object3D,
  side: number,
  kind: 'feather' | 'membrane' | 'insect' | 'fin',
  size: number,
  pos: V3,
  mat: THREE.Material,
  tip?: THREE.Material
): THREE.Group {
  const p = pivot(root, [side * pos[0], pos[1], pos[2]], [0, 0, 0]);
  if (kind === 'feather') {
    for (let i = 0; i < 4; i++) {
      const l = size * (1 - i * 0.16);
      const m = leaf(p, l, size * 0.32, i === 0 && tip ? tip : mat, [side * 0.02, 0, -i * size * 0.09], [Math.PI / 2 - 0.15, 0, -side * (1.25 + i * 0.18)]);
      m.scale.z = 0.8;
    }
  } else if (kind === 'insect') {
    for (const [i, s] of [[0, 1], [1, 0.7]] as const) {
      const m = blob(p, size * 0.5 * s, mat, [side * size * 0.45 * s, i * -0.08, -i * size * 0.25], [1.25, 0.08, 0.7], [0.2, 0, side * 0.25]);
      m.renderOrder = 2;
    }
  } else if (kind === 'fin') {
    blob(p, size * 0.5, mat, [side * size * 0.45, 0, 0], [1.2, 0.12, 0.75], [0, 0, side * 0.15]);
  } else {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(size, size * 0.35);
    shape.quadraticCurveTo(size * 0.8, -size * 0.05, size * 0.75, -size * 0.35);
    shape.quadraticCurveTo(size * 0.5, -size * 0.12, size * 0.38, -size * 0.42);
    shape.quadraticCurveTo(size * 0.2, -size * 0.1, 0, -size * 0.2);
    shape.lineTo(0, 0);
    const geo = new THREE.ShapeGeometry(shape, 10);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.set(-Math.PI / 2, 0, 0);
    if (side < 0) m.scale.x = -1;
    p.add(m);
    if (tip) capsule(p, 0.018, size * 0.95, tip, [side * size * 0.5, 0.01, -size * 0.07], [0, 0, Math.PI / 2 + side * 0.3]).rotation.y = -side * 0.34;
  }
  return p;
}

/** Branching antler built from capsules, optionally hung with blossoms. */
export function antler(head: THREE.Object3D, side: number, pos: V3, size: number, mat: THREE.Material, bloom?: THREE.Material): void {
  const base = pivot(head, [side * pos[0], pos[1], pos[2]], [0.1, 0, -side * 0.35]);
  capsule(base, 0.03 * size, 0.35 * size, mat, [0, 0.18 * size, 0]);
  const b1 = pivot(base, [0, 0.22 * size, 0], [0, 0, -side * 0.7]);
  capsule(b1, 0.024 * size, 0.2 * size, mat, [0, 0.1 * size, 0]);
  const b2 = pivot(base, [0, 0.36 * size, 0], [0, 0, side * 0.5]);
  capsule(b2, 0.022 * size, 0.18 * size, mat, [0, 0.09 * size, 0]);
  if (bloom) {
    blob(b1, 0.05 * size, bloom, [0, 0.22 * size, 0]);
    blob(b2, 0.045 * size, bloom, [0, 0.2 * size, 0]);
    blob(base, 0.05 * size, bloom, [0, 0.44 * size, 0]);
  }
}

/** Small five-petal flower. */
export function flower(parent: THREE.Object3D, pos: V3, r: number, petal: THREE.Material, center: THREE.Material, rot: V3 = [0, 0, 0]): THREE.Group {
  const g = pivot(parent, pos, rot);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    blob(g, r, petal, [Math.cos(a) * r * 1.1, 0, Math.sin(a) * r * 1.1], [1, 0.35, 0.7], [0, -a, 0], 10);
  }
  blob(g, r * 0.6, center, [0, r * 0.2, 0], [1, 0.7, 1], [0, 0, 0], 10);
  return g;
}

/** Ring of spikes/quills around a pivot. */
export function quills(parent: THREE.Object3D, center: V3, rx: number, ry: number, count: number, len: number, mat: THREE.Material, arc = Math.PI, start = 0): void {
  for (let i = 0; i < count; i++) {
    const a = start + (i / Math.max(1, count - 1)) * arc;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    const c = cone(parent, len * 0.22, len, mat, [center[0] + x, center[1] + y, center[2]], [0, 0, a - Math.PI / 2], 6);
    c.rotation.x = -0.75;
  }
}

/** Gentle hover + float animation helper. */
export function bob(target: THREE.Object3D, amp = 0.04, speed = 2.2): Anim {
  const y0 = target.position.y;
  return ({ elapsed }) => {
    target.position.y = y0 + Math.sin(elapsed * speed) * amp;
  };
}

export function combine(...anims: (Anim | undefined)[]): Anim {
  const list = anims.filter(Boolean) as Anim[];
  return (ctx) => list.forEach((a) => a(ctx));
}

export function rig(rigRoot: THREE.Group, r: Partial<BuiltCreatureRig>): BuiltCreatureRig {
  return { rigRoot, shadowRadiusX: 0.4, shadowRadiusZ: 0.5, ...r };
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seeded } from './craft';

/**
 * The people on the stands (computers only): small folk of the valley with hair or hats, sleeves,
 * hands and boots, some with their arms in the air. Every one wears other colours; they are drawn in
 * a handful of draws.
 */
export interface Seat { x: number; y: number; z: number; face: number; p: number }

/** Which of a person's own colours a part takes; 4 = dark eyes and belts. */
const SHIRT = 0, SKIN = 1, HAIR = 2, LEGS = 3, DARK = 4;

function part(g: THREE.BufferGeometry, kind: number, m: THREE.Matrix4, shade = 1): THREE.BufferGeometry {
  const q = (g.index ? g.toNonIndexed() : g).applyMatrix4(m);
  const n = q.attributes.position.count;
  q.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? shade : kind)), 2));
  q.deleteAttribute('uv');
  return q;
}
const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

/** Sits on y = 0, looks to +z; about 0.95 m from seat to crown. */
function person(kind: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const turn = (p: [number, number][], n = 12): THREE.BufferGeometry => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), n);
  const limb = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, k: number, shade = 1): void => {
    const d = b.clone().sub(a), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    parts.push(part(new THREE.CylinderGeometry(r1, r0, d.length(), 8, 1), k, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)), shade));
  };
  const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  // tunic, collar, belt
  parts.push(part(turn([[0.001, -0.02], [0.185, -0.01], [0.195, 0.07], [0.165, 0.20], [0.155, 0.31], [0.105, 0.39], [0.07, 0.405]]), SHIRT, at(0, 0, 0, 0, 0, 0, 1, 1, 0.82)));
  parts.push(part(turn([[0.178, 0.105], [0.186, 0.115], [0.182, 0.150], [0.170, 0.158]]), DARK, at(0, 0, 0, 0, 0, 0, 1.01, 1, 0.84)));
  // legs over the edge of the seat
  for (const s of [-1, 1]) { limb(V(s * 0.085, 0.04, 0.05), V(s * 0.095, 0.03, 0.27), 0.075, 0.068, LEGS); limb(V(s * 0.095, 0.06, 0.27), V(s * 0.095, -0.20, 0.29), 0.066, 0.056, LEGS, 0.9); parts.push(part(new THREE.SphereGeometry(0.075, 8, 6), DARK, at(s * 0.095, -0.215, 0.325, 0, 0, 0, 0.9, 0.7, 1.35))); }
  // arms: resting, clapping, both up, waving
  const pose = [[0.20, 0.17, 0.10, 0.12, 0.11, 0.24], [0.21, 0.22, 0.13, 0.045, 0.29, 0.25], [0.27, 0.46, 0.04, 0.23, 0.69, 0.06], [0.27, 0.46, 0.04, 0.25, 0.70, 0.05]][kind];
  for (const s of [-1, 1]) {
    const p = kind === 3 && s < 0 ? [0.20, 0.17, 0.10, 0.12, 0.11, 0.24] : pose, elbow = V(s * p[0], p[1], p[2]), hand = V(s * p[3], p[4], p[5]);
    limb(V(s * 0.135, 0.335, 0), elbow, 0.062, 0.052, SHIRT, 0.94); parts.push(part(new THREE.SphereGeometry(0.053, 8, 6), SHIRT, at(elbow.x, elbow.y, elbow.z), 0.94)); limb(elbow, hand, 0.050, 0.042, SHIRT, 0.94);
    parts.push(part(new THREE.SphereGeometry(0.050, 8, 6), SKIN, at(hand.x, hand.y, hand.z).multiply(at(0, 0.02, 0)), 0.96));
  }
  // a large head, as everyone in the valley has
  parts.push(part(new THREE.SphereGeometry(0.185, 18, 14), SKIN, at(0, 0.565, 0.01, 0, 0, 0, 1, 1.02, 0.97)));
  parts.push(part(new THREE.SphereGeometry(0.022, 6, 5), SKIN, at(0, 0.545, 0.192), 0.9));
  for (const s of [-1, 1]) { parts.push(part(new THREE.SphereGeometry(0.021, 8, 6), DARK, at(s * 0.068, 0.578, 0.172, 0, 0, 0, 0.8, 1.15, 0.6))); parts.push(part(new THREE.SphereGeometry(0.034, 6, 5), SKIN, at(s * 0.183, 0.555, 0.0, 0, 0, 0, 0.6, 1, 0.8), 0.92)); }
  parts.push(part(new THREE.TorusGeometry(0.036, 0.008, 5, 10, Math.PI), DARK, at(0, 0.508, 0.176, 0.25, 0, Math.PI)));
  if (kind === 0) { // short hair
    parts.push(part(new THREE.SphereGeometry(0.200, 16, 10, 0, 6.2832, 0, 1.45), HAIR, at(0, 0.572, -0.014, -0.34)));
  } else if (kind === 1) { // long hair with a fringe
    parts.push(part(new THREE.SphereGeometry(0.205, 16, 10, 0, 6.2832, 0, 1.55), HAIR, at(0, 0.572, -0.018, -0.40)));
    parts.push(part(turn([[0.12, 0.30], [0.175, 0.36], [0.195, 0.50], [0.17, 0.60]]), HAIR, at(0, 0, -0.05, 0, 0, 0, 1, 1, 0.80), 0.92));
  } else if (kind === 2) { // felt hat with a brim
    parts.push(part(turn([[0.31, 0.655], [0.315, 0.668], [0.19, 0.69], [0.165, 0.80], [0.10, 0.845], [0.001, 0.85]], 18), HAIR, at(0, -0.01, -0.02, -0.12)));
    parts.push(part(turn([[0.192, 0.692], [0.198, 0.70], [0.186, 0.735], [0.176, 0.738]], 18), SHIRT, at(0, -0.01, -0.02, -0.12), 0.7));
    parts.push(part(new THREE.SphereGeometry(0.193, 14, 8, 0, 6.2832, 0.9, 0.95), HAIR, at(0, 0.565, -0.022, -0.35), 0.5));
  } else { // knitted cap
    parts.push(part(turn([[0.196, 0.625], [0.205, 0.64], [0.205, 0.685], [0.190, 0.70], [0.165, 0.765], [0.09, 0.82], [0.001, 0.83]], 16), HAIR, at(0, -0.01, -0.02, -0.20)));
    parts.push(part(new THREE.SphereGeometry(0.045, 8, 6), SHIRT, at(0, 0.83, 0.13).multiply(at(0, 0, -0.13))));
  }
  return mergeGeometries(parts)!;
}

const SHIRTS = [0xb8492f, 0x1f7469, 0xc79a35, 0x33597d, 0x7c2f6e, 0xc4763a, 0x5b93b0, 0x5f8f43, 0xcfc8b8, 0x9c2323, 0x44403c];
const SKINS = [0xe0aa7c, 0xc48655, 0x8d5636, 0x5e3a22, 0xf0c8a4];
const HAIRS = [0x2a1a10, 0x4a2c16, 0x7a4a22, 0xb98a45, 0x1a1614, 0x8a3b1c, 0x9a958c];
const TROUSERS = [0x3b3329, 0x4b3d2c, 0x2e3a45, 0x57503f, 0x3a2a24];

export interface Crowd { group: THREE.Group; update(t: number): void; dispose(): void }

export function createCrowd(seats: Seat[]): Crowd {
  const group = new THREE.Group();
  group.name = 'Crowd';
  const rnd = seeded(505), c = new THREE.Color();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aPart; attribute vec3 aShirt; attribute vec3 aSkin; attribute vec3 aHair; attribute vec3 aLegs; varying vec3 vWear; varying vec2 vPart; varying vec3 vBody;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = aPart; vBody = position; vWear = (aPart.x < 0.5 ? aShirt : aPart.x < 1.5 ? aSkin : aPart.x < 2.5 ? aHair : aPart.x < 3.5 ? aLegs : vec3(0.022, 0.016, 0.013)) * aPart.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWear; varying vec2 vPart; varying vec3 vBody;')
      // woven cloth, and the soft shade where a chin or an arm keeps the sky out
      .replace('#include <map_fragment>', 'float weave = vPart.x < 0.5 || vPart.x > 2.5 ? 0.90 + 0.10 * sin(vBody.y * 330.0) * sin((vBody.x + vBody.z) * 330.0) : 1.0;\ndiffuseColor.rgb = vWear * weave * mix(0.62, 1.0, smoothstep(-0.02, 0.16, abs(vBody.y - 0.395))) * mix(0.75, 1.0, smoothstep(-0.05, 0.12, vBody.y));');
  };
  mat.customProgramCacheKey = () => 'pv-crowd-1';
  const kinds: number[][] = [[], [], [], []];
  seats.forEach((_, i) => kinds[Math.floor(rnd() * 4)].push(i));
  const meshes = kinds.map((list, k) => {
    const g = person(k), n = list.length;
    for (const [name, colours] of [['aShirt', SHIRTS], ['aSkin', SKINS], ['aHair', HAIRS], ['aLegs', TROUSERS]] as const) {
      const a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.setHex(colours[Math.floor(rnd() * colours.length)]).toArray(a, i * 3);
      g.setAttribute(name, new THREE.InstancedBufferAttribute(a, 3));
    }
    const m = new THREE.InstancedMesh(g, mat, Math.max(1, n));
    m.count = n;
    m.castShadow = m.receiveShadow = true;
    m.userData.dynamic = true;
    group.add(m);
    return m;
  });
  const o = new THREE.Object3D(), lean = seats.map(() => [(rnd() - 0.5) * 0.4, 0.92 + rnd() * 0.16]);
  const place = (t: number): void => kinds.forEach((list, k) => {
    list.forEach((seat, i) => {
      const s = seats[seat], hop = Math.max(0, Math.sin(t * 5.2 + s.p)) ** 3 * (k > 1 ? 0.16 : 0.05);
      o.position.set(s.x - Math.sin(s.face) * 0.18, s.y + 0.02 + hop, s.z - Math.cos(s.face) * 0.18);
      o.rotation.set(0, s.face + lean[seat][0] + Math.sin(t * 0.7 + s.p) * 0.12, Math.sin(t * 2.6 + s.p) * 0.035);
      o.scale.setScalar(lean[seat][1]);
      o.updateMatrix();
      meshes[k].setMatrixAt(i, o.matrix);
    });
    meshes[k].instanceMatrix.needsUpdate = true;
  });
  place(0);
  for (const m of meshes) m.computeBoundingSphere(); // hops are small: the sphere of the first moment holds
  return { group, update: place, dispose() { for (const m of meshes) { m.geometry.dispose(); m.dispose(); } mat.dispose(); } };
}

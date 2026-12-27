import * as THREE from 'three';
import { atOnce, type Steps } from './inSlices';

/**
 * Realistic picture (computers only): more detail on every creature, worked out from the model.
 *
 *  - Baked occlusion: every vertex learns how much of the sky its own body hides from it
 *    (armpits, under the chin, between toes, inside the mouth). It is baked once per model, in its
 *    rest pose, on a coarse voxel copy of the body, so it costs a few milliseconds and no files.
 *  - Coats: furry and feathered creatures get thin layers above the skin that only keep the spots
 *    where a hair stands, so the coat has real depth and a soft, uneven outline.
 */

const RES = 40;
const DIRS: THREE.Vector3[] = (() => {
  // Fibonacci sphere: evenly spread directions; each vertex uses the half in front of it
  const n = 48;
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963;
    out.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  return out;
})();

const baked = new WeakSet<THREE.BufferGeometry>();

/**
 * Bakes the 'lsOcc' attribute (0 open .. 1 fully hidden) onto every mesh of a model, in place.
 * Pass the library's model (geometry is shared by every copy), before or after instancing.
 */
export const bakeCreatureOcclusion = (root: THREE.Object3D): void => atOnce(occlusionSteps(root));

/** The same a little at a time, see inSlices.ts. */
export function* occlusionSteps(root: THREE.Object3D): Steps {
  const meshes: THREE.Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry?.attributes.position && m.geometry.attributes.normal) meshes.push(m);
  });
  if (!meshes.length || meshes.every((m) => baked.has(m.geometry))) return;

  // every mesh's rest shape in one space (the model's)
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const worldPos: Float32Array[] = [];
  const worldNrm: Float32Array[] = [];
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  const mm = new THREE.Matrix4();
  for (const mesh of meshes) {
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
    const nrm = mesh.geometry.attributes.normal as THREE.BufferAttribute;
    mm.multiplyMatrices(inv, mesh.matrixWorld);
    const sk = mesh as THREE.SkinnedMesh;
    if (sk.isSkinnedMesh) mm.multiply(sk.bindMatrix);
    nm.getNormalMatrix(mm);
    const P = new Float32Array(pos.count * 3);
    const N = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      if (i % 512 === 511) yield;
      v.fromBufferAttribute(pos, i).applyMatrix4(mm);
      P[i * 3] = v.x;
      P[i * 3 + 1] = v.y;
      P[i * 3 + 2] = v.z;
      box.expandByPoint(v);
      v.fromBufferAttribute(nrm, i).applyMatrix3(nm).normalize();
      N[i * 3] = v.x;
      N[i * 3 + 1] = v.y;
      N[i * 3 + 2] = v.z;
    }
    worldPos.push(P);
    worldNrm.push(N);
  }

  // voxel copy of the surface
  const size = new THREE.Vector3();
  box.getSize(size);
  const cell = Math.max(size.x, size.y, size.z) / (RES - 2);
  if (!(cell > 0)) return;
  const origin = box.min.clone().subScalar(cell);
  const nx = Math.ceil(size.x / cell) + 3;
  const ny = Math.ceil(size.y / cell) + 3;
  const nz = Math.ceil(size.z / cell) + 3;
  const grid = new Uint8Array(nx * ny * nz);
  const mark = (x: number, y: number, z: number): void => {
    const ix = Math.floor((x - origin.x) / cell);
    const iy = Math.floor((y - origin.y) / cell);
    const iz = Math.floor((z - origin.z) / cell);
    if (ix < 0 || iy < 0 || iz < 0 || ix >= nx || iy >= ny || iz >= nz) return;
    grid[(iz * ny + iy) * nx + ix] = 1;
  };
  for (let m = 0; m < meshes.length; m++) {
    const P = worldPos[m];
    const geo = meshes[m].geometry;
    const index = geo.index;
    const triCount = index ? index.count / 3 : P.length / 9;
    for (let t = 0; t < triCount; t++) {
      if (t % 256 === 255) yield;
      const a = index ? index.getX(t * 3) : t * 3;
      const b = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const c = index ? index.getX(t * 3 + 2) : t * 3 + 2;
      const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
      const bx = P[b * 3], by = P[b * 3 + 1], bz = P[b * 3 + 2];
      const cx = P[c * 3], cy = P[c * 3 + 1], cz = P[c * 3 + 2];
      const e = Math.max(Math.hypot(bx - ax, by - ay, bz - az), Math.hypot(cx - ax, cy - ay, cz - az), Math.hypot(cx - bx, cy - by, cz - bz));
      const steps = Math.min(40, Math.ceil(e / (cell * 0.5)) + 1);
      for (let i = 0; i <= steps; i++) {
        for (let j = 0; j <= steps - i; j++) {
          const u = i / steps;
          const w = j / steps;
          const s = 1 - u - w;
          mark(ax * s + bx * u + cx * w, ay * s + by * u + cy * w, az * s + bz * u + cz * w);
        }
      }
    }
  }

  // march a hemisphere of rays from each vertex through the voxels
  const maxDist = cell * 9;
  const stepLen = cell * 0.7;
  const first = cell * 1.6;
  for (let m = 0; m < meshes.length; m++) {
    const geo = meshes[m].geometry;
    if (baked.has(geo)) continue;
    const P = worldPos[m];
    const N = worldNrm[m];
    const count = P.length / 3;
    const occ = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      if (i % 64 === 63) yield;
      const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2];
      const qx = N[i * 3], qy = N[i * 3 + 1], qz = N[i * 3 + 2];
      let hidden = 0;
      let total = 0;
      for (const d of DIRS) {
        const cos = d.x * qx + d.y * qy + d.z * qz;
        if (cos <= 0.08) continue;
        total += cos;
        for (let t = first; t < maxDist; t += stepLen) {
          const x = px + (d.x + qx * 0.25) * t;
          const y = py + (d.y + qy * 0.25) * t;
          const z = pz + (d.z + qz * 0.25) * t;
          const ix = Math.floor((x - origin.x) / cell);
          const iy = Math.floor((y - origin.y) / cell);
          const iz = Math.floor((z - origin.z) / cell);
          if (ix < 0 || iy < 0 || iz < 0 || ix >= nx || iy >= ny || iz >= nz) break;
          if (grid[(iz * ny + iy) * nx + ix]) {
            // near blockers hide more than far ones
            hidden += cos * (1 - (t / maxDist) * 0.6);
            break;
          }
        }
      }
      occ[i] = total > 0 ? Math.min(1, hidden / total) : 0;
    }
    // one pass of smoothing over shared triangles keeps the voxel steps out of it
    const index = geo.index;
    if (index) {
      const sum = new Float32Array(count);
      const cnt = new Float32Array(count);
      yield;
      for (let k = 0; k < index.count; k += 3) {
        const a = index.getX(k), b = index.getX(k + 1), c = index.getX(k + 2);
        const avg = (occ[a] + occ[b] + occ[c]) / 3;
        sum[a] += avg; sum[b] += avg; sum[c] += avg;
        cnt[a]++; cnt[b]++; cnt[c]++;
      }
      for (let i = 0; i < count; i++) if (cnt[i] > 0) occ[i] = occ[i] * 0.5 + (sum[i] / cnt[i]) * 0.5;
    }
    geo.setAttribute('lsOcc', new THREE.BufferAttribute(occ, 1));
    baked.add(geo);
  }
}

const coatCache = new WeakMap<THREE.BufferGeometry, Map<number, THREE.BufferGeometry | null>>();

/** How a coat is drawn: all of its layers, every second, or every fourth (farther away). */
export type CoatDetail = 0 | 1 | 2;

/** Picks how many layers of a coat are drawn next (its index holds the three choices one after the other). */
export function setCoatDetail(coat: THREE.BufferGeometry, detail: CoatDetail): void {
  const { start, count } = (coat.userData.coat as { start: number; count: number }[])[detail];
  coat.setDrawRange(start, count);
}

/**
 * The furry part of a body repeated `layers` times (a multiple of four), each copy tagged with its
 * height in the coat (0..1]. `lengthOf` says how long the hair is on each palette square (0 = none).
 * Hair stays short round the eyes (eight numbers each, see creatureAnatomy.ts) and off the eyeballs ('lsEye'). Null when the mesh has no hair at all.
 */
export function makeCoatGeometry(src: THREE.BufferGeometry, layers: number, lengthOf: (cell: string) => number, eyes: readonly number[] = []): THREE.BufferGeometry | null {
  atOnce(coatSteps(src, layers, lengthOf, eyes));
  return coatCache.get(src)?.get(layers) ?? null;
}

/** The same a little at a time, see inSlices.ts. */
export function* coatSteps(src: THREE.BufferGeometry, layers: number, lengthOf: (cell: string) => number, eyes: readonly number[] = []): Steps {
  const known = coatCache.get(src) ?? coatCache.set(src, new Map()).get(src)!;
  if (known.has(layers)) return;
  const pos = src.attributes.position as THREE.BufferAttribute;
  const nrm = src.attributes.normal as THREE.BufferAttribute;
  const uv = src.attributes.uv as THREE.BufferAttribute;
  const ball = src.attributes.lsEye as THREE.BufferAttribute | undefined;
  const count = pos.count;
  // hair length by paint; and normals averaged over seams, so hard edges do not split the coat open
  const long = new Float32Array(count);
  const spot = new Int32Array(count);
  const spots = new Map<string, number>();
  const sums: THREE.Vector3[] = [];
  const bald: boolean[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    if (i % 128 === 127) yield;
    long[i] = lengthOf(`${Math.min(31, Math.floor(uv.getX(i) * 32))},${Math.min(31, Math.floor(uv.getY(i) * 32))}`);
    for (let e = 0; e < eyes.length; e += 8) {
      const d = Math.hypot(pos.getX(i) - eyes[e], pos.getY(i) - eyes[e + 1], pos.getZ(i) - eyes[e + 2]) / eyes[e + 3];
      long[i] *= Math.min(1, Math.max(0.3, (d - 0.9) / 1.6));
    }
    // eyeballs may share their paint with feathers
    if (ball && ball.getX(i) ** 2 + ball.getY(i) ** 2 + ball.getZ(i) ** 2 > 0) long[i] = 0;
    const key = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
    let s = spots.get(key);
    if (s === undefined) {
      spots.set(key, (s = sums.length));
      sums.push(new THREE.Vector3());
      bald.push(false);
    }
    spot[i] = s;
    sums[s].add(v.fromBufferAttribute(nrm, i));
    if (long[i] === 0) bald[s] = true;
  }
  const idx = src.index;
  const n = idx ? idx.count : count;
  const tris: number[] = [];
  const place = new Map<number, number>();
  for (let t = 0; t < n; t += 3) {
    if (t % 1536 === 1533) yield;
    const tri = [0, 1, 2].map((k) => (idx ? idx.getX(t + k) : t + k));
    if (tri.some((i) => long[i] === 0)) continue;
    for (const i of tri) {
      if (!place.has(i)) place.set(i, place.size);
      tris.push(place.get(i)!);
    }
  }
  if (tris.length === 0) {
    known.set(layers, null);
    return;
  }
  const from = [...place.keys()];
  const m = from.length;
  const geo = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) {
    const a = src.attributes[name] as THREE.BufferAttribute | undefined;
    if (!a) continue;
    yield;
    const item = a.itemSize;
    const arr = name === 'skinIndex' ? new Uint16Array(m * layers * item) : new Float32Array(m * layers * item);
    for (let i = 0; i < m; i++) for (let k = 0; k < item; k++) arr[i * item + k] = a.getComponent(from[i], k);
    for (let l = 1; l < layers; l++) arr.copyWithin(l * m * item, 0, m * item);
    geo.setAttribute(name, new THREE.BufferAttribute(arr, item));
  }
  const grow = new Float32Array(m * layers * 3);
  const fur = new Float32Array(m * layers);
  const height = new Float32Array(m * layers);
  for (let l = 0; l < layers; l++) {
    yield;
    for (let i = 0; i < m; i++) {
      const s = spot[from[i]];
      v.copy(sums[s]).normalize().toArray(grow, (l * m + i) * 3);
      // the coat thins out where it meets bare skin
      fur[l * m + i] = long[from[i]] * (bald[s] ? 0.4 : 1);
      height[l * m + i] = (l + 1) / layers;
    }
  }
  // always from the tips down, so what the outer hair covers is not worked out for nothing
  const out = new Uint32Array((tris.length * layers * 7) / 4);
  const ranges: { start: number; count: number }[] = [];
  let at = 0;
  for (const step of [1, 2, 4]) {
    yield;
    const start = at;
    for (let l = layers - 1; l >= 0; l -= step) for (const i of tris) out[at++] = i + l * m;
    ranges.push({ start, count: at - start });
  }
  geo.userData.coat = ranges;
  geo.setAttribute('lsShellN', new THREE.BufferAttribute(grow, 3));
  geo.setAttribute('lsFur', new THREE.BufferAttribute(fur, 1));
  geo.setAttribute('lsShell', new THREE.BufferAttribute(height, 1));
  geo.setIndex(new THREE.BufferAttribute(out, 1));
  geo.boundingSphere = src.boundingSphere?.clone() ?? null;
  known.set(layers, geo);
}

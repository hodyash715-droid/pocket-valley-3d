import * as THREE from 'three';

/**
 * Realistic picture (computers only): more detail on every creature, worked out from the model.
 *
 *  - Baked occlusion: every vertex learns how much of the sky its own body hides from it
 *    (armpits, under the chin, between toes, inside the mouth). It is baked once per model, in its
 *    rest pose, on a coarse voxel copy of the body, so it costs a few milliseconds and no files.
 *  - Fur shells: furry creatures get a dozen thin layers above the skin that only keep the
 *    fragments where a hair stands, so the coat has real depth and a soft, uneven outline.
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
export function bakeCreatureOcclusion(root: THREE.Object3D): void {
  const meshes: THREE.Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry?.attributes.position && m.geometry.attributes.normal) meshes.push(m);
  });
  if (!meshes.length || meshes.every((m) => baked.has(m.geometry))) return;
  const started = performance.now();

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
      for (let k = 0; k < index.count; k += 3) {
        const a = index.getX(k), b = index.getX(k + 1), c = index.getX(k + 2);
        const avg = (occ[a] + occ[b] + occ[c]) / 3;
        sum[a] += avg; sum[b] += avg; sum[c] += avg;
        cnt[a]++; cnt[b]++; cnt[c]++;
      }
      for (let i = 0; i < count; i++) if (cnt[i] > 0) occ[i] = occ[i] * 0.5 + (sum[i] / cnt[i]) * 0.5;
    }
    geo.setAttribute('lsOcc', new THREE.BufferAttribute(occ, 1));
    // where the body's own colours are (detail goes there, not on eyes, teeth or tongue)
    geo.setAttribute('lsBody', new THREE.BufferAttribute(colourMask(geo, 0.14, 4), 1));
    baked.add(geo);
  }
  // running total, readable from the console as __pvBakeMs (how long all bakes took)
  const g = globalThis as unknown as { __pvBakeMs?: number; __pvBakes?: number };
  g.__pvBakeMs = (g.__pvBakeMs ?? 0) + (performance.now() - started);
  g.__pvBakes = (g.__pvBakes ?? 0) + 1;
}

const shellCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

/** The same body repeated `layers` times, each copy tagged with its height in the coat (0..1]. */
export function makeShellGeometry(src: THREE.BufferGeometry, layers: number): THREE.BufferGeometry {
  const cached = shellCache.get(src);
  if (cached) return cached;
  const geo = new THREE.BufferGeometry();
  const count = src.attributes.position.count;
  for (const name of Object.keys(src.attributes)) {
    const a = src.attributes[name] as THREE.BufferAttribute;
    const Ctor = (a.array as Float32Array).constructor as new (n: number) => Float32Array;
    const arr = new Ctor(a.array.length * layers);
    // interleaved or plain, copy element by element through the attribute
    const item = a.itemSize;
    for (let l = 0; l < layers; l++) {
      for (let i = 0; i < count; i++) {
        for (let k = 0; k < item; k++) arr[(l * count + i) * item + k] = a.getComponent(i, k);
      }
    }
    geo.setAttribute(name, new THREE.BufferAttribute(arr, item, a.normalized));
  }
  // the coat grows along normals averaged over seams, so hard edges do not split it open
  geo.setAttribute('lsShellN', new THREE.BufferAttribute(smoothNormals(src, layers), 3));
  // hair only on the coat: the two palette colours that cover most of the body (not eyes, teeth, tongue)
  const fur = erodeMask(src, colourMask(src, 0, 2), 2);
  const furArr = new Float32Array(count * layers);
  for (let l = 0; l < layers; l++) furArr.set(fur, l * count);
  geo.setAttribute('lsFur', new THREE.BufferAttribute(furArr, 1));
  const t = new Float32Array(count * layers);
  for (let l = 0; l < layers; l++) t.fill((l + 1) / layers, l * count, (l + 1) * count);
  geo.setAttribute('lsShell', new THREE.BufferAttribute(t, 1));
  if (src.index) {
    const idx = src.index;
    const out = new Uint32Array(idx.count * layers);
    for (let l = 0; l < layers; l++) for (let k = 0; k < idx.count; k++) out[l * idx.count + k] = idx.getX(k) + l * count;
    geo.setIndex(new THREE.BufferAttribute(out, 1));
  }
  geo.boundingSphere = src.boundingSphere?.clone() ?? null;
  shellCache.set(src, geo);
  return geo;
}

/**
 * 1 on vertices painted with one of the body's main palette colours (at most `most` of them, each
 * covering at least `share` of the surface), else 0.
 */
function colourMask(src: THREE.BufferGeometry, share: number, most: number): Float32Array {
  const count = src.attributes.position.count;
  const out = new Float32Array(count);
  const uv = src.attributes.uv as THREE.BufferAttribute | undefined;
  if (!uv) return out.fill(1);
  const cells = new Map<string, number>();
  const keys: string[] = [];
  for (let i = 0; i < count; i++) {
    // the palette is a grid of flat colour squares: a coarse UV cell is one colour
    keys.push(`${Math.floor(uv.getX(i) * 32)},${Math.floor(uv.getY(i) * 32)}`);
  }
  // weigh each colour by the surface it covers (eyes and teeth have many small triangles)
  const pos = src.attributes.position as THREE.BufferAttribute;
  const idx = src.index;
  const tri = idx ? idx.count / 3 : count / 3;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let t = 0; t < tri; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1).sub(a);
    c.fromBufferAttribute(pos, i2).sub(a);
    const area = b.cross(c).length() * 0.5;
    const k = keys[i0];
    cells.set(k, (cells.get(k) ?? 0) + area);
  }
  let total = 0;
  for (const v of cells.values()) total += v;
  const top = [...cells.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, most)
    .filter((e, i) => i === 0 || e[1] >= total * share)
    .map((e) => e[0]);
  for (let i = 0; i < count; i++) out[i] = top.includes(keys[i]) ? 1 : 0;
  return out;
}

/** Normals averaged over every vertex at the same spot, repeated for each layer. */
function smoothNormals(src: THREE.BufferGeometry, layers: number): Float32Array {
  const pos = src.attributes.position as THREE.BufferAttribute;
  const nrm = src.attributes.normal as THREE.BufferAttribute;
  const count = pos.count;
  const sums = new Map<string, THREE.Vector3>();
  const keys: string[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const k = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
    keys.push(k);
    const sum = sums.get(k) ?? sums.set(k, new THREE.Vector3()).get(k)!;
    sum.add(v.fromBufferAttribute(nrm, i));
  }
  const out = new Float32Array(count * 3 * layers);
  for (let i = 0; i < count; i++) {
    v.copy(sums.get(keys[i])!).normalize();
    for (let l = 0; l < layers; l++) {
      const o = (l * count + i) * 3;
      out[o] = v.x;
      out[o + 1] = v.y;
      out[o + 2] = v.z;
    }
  }
  return out;
}

/** Pulls a 0/1 vertex mask back from its edges by `rings` triangles (welded by position). */
function erodeMask(src: THREE.BufferGeometry, mask: Float32Array, rings: number): Float32Array {
  const pos = src.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const weld = new Map<string, number>();
  const id = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    const k = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
    let w = weld.get(k);
    if (w === undefined) weld.set(k, (w = weld.size));
    id[i] = w;
  }
  const idx = src.index;
  const tri = idx ? idx.count / 3 : count / 3;
  let cur = new Uint8Array(weld.size).fill(1);
  for (let i = 0; i < count; i++) if (mask[i] < 0.5) cur[id[i]] = 0;
  for (let r = 0; r < rings; r++) {
    const next = cur.slice();
    for (let t = 0; t < tri; t++) {
      const a = id[idx ? idx.getX(t * 3) : t * 3];
      const b = id[idx ? idx.getX(t * 3 + 1) : t * 3 + 1];
      const c = id[idx ? idx.getX(t * 3 + 2) : t * 3 + 2];
      if (!cur[a] || !cur[b] || !cur[c]) next[a] = next[b] = next[c] = 0;
    }
    cur = next;
  }
  const out = new Float32Array(count);
  for (let i = 0; i < count; i++) out[i] = cur[id[i]];
  return out;
}

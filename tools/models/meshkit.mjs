// Small helpers for editing a skinned, palette-textured creature model with gltf-transform.
// Bind space of the monster pack: x = left/right, y = up, z = forward (the face looks along +z).
import { mat4, vec3, mat3, quat } from 'gl-matrix';

export const GRID = 32; // the palette atlas is 32 x 32 flat colour cells

export class Model {
  constructor(doc) {
    this.doc = doc;
    const root = doc.getRoot();
    // The body is the largest skinned mesh; a held weapon or a separate eye stays as it is (this.others).
    const holders = root.listNodes().filter((n) => n.getMesh() && n.getSkin());
    const size = (n) => n.getMesh().listPrimitives().reduce((s, p) => s + p.getAttribute('POSITION').getCount(), 0);
    holders.sort((a, b) => size(b) - size(a));
    const main = holders[0];
    if (main.getMesh().listPrimitives().length !== 1) throw new Error('expected a single primitive');
    this.skin = main.getSkin();
    this.joints = this.skin.listJoints();
    this.jointIndex = new Map(this.joints.map((j, i) => [j.getName(), i]));
    const ibm = this.skin.getInverseBindMatrices().getArray();
    this.bind = this.joints.map((_, i) => mat4.invert(mat4.create(), ibm.slice(i * 16, i * 16 + 16)));
    this.prim = main.getMesh().listPrimitives()[0];
    this.others = holders.slice(1).flatMap((n) => n.getMesh().listPrimitives());
    const get = (name) => this.prim.getAttribute(name);
    const n = get('POSITION').getCount();
    this.pos = []; this.nor = []; this.uv = []; this.jnt = []; this.wgt = [];
    for (let i = 0; i < n; i++) {
      this.pos.push(get('POSITION').getElement(i, []));
      this.nor.push(get('NORMAL').getElement(i, []));
      this.uv.push(get('TEXCOORD_0').getElement(i, []));
      this.jnt.push(get('JOINTS_0').getElement(i, []));
      this.wgt.push(get('WEIGHTS_0').getElement(i, []));
    }
    this.idx = Array.from(this.prim.getIndices().getArray());
    this.original = n;
  }

  jointPos(name) {
    const m = this.bind[this.jointIndex.get(name)];
    return [m[12], m[13], m[14]];
  }

  cellOf(i) {
    return [Math.min(GRID - 1, Math.floor(this.uv[i][0] * GRID)), Math.min(GRID - 1, Math.floor(this.uv[i][1] * GRID))];
  }

  /** Summed skin weight of a vertex over a set of joint names. */
  weightOf(i, names) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (names.has(this.joints[this.jnt[i][k]].getName())) w += this.wgt[i][k];
    return w;
  }

  /** Moves every vertex that sits in one palette cell to another cell (optionally only where `where` holds). */
  recolor(from, to, where) {
    let n = 0;
    for (let i = 0; i < this.original; i++) {
      const c = this.cellOf(i);
      if (c[0] !== from[0] || c[1] !== from[1]) continue;
      if (where && !where(this.pos[i], i)) continue;
      this.uv[i] = cellUv(to); n++;
    }
    return n;
  }

  /** Snaps all texture coordinates to cell centres so filtering can never bleed between colours. */
  snapUvs() {
    for (let i = 0; i < this.uv.length; i++) this.uv[i] = cellUv(this.cellOf(i));
  }

  /** Scales the vertices picked by `pick` (returns 0..1) around a pivot. */
  scaleRegion(pick, pivot, factor) {
    const f = typeof factor === 'number' ? [factor, factor, factor] : factor;
    for (let i = 0; i < this.original; i++) {
      const t = pick(this.pos[i], i);
      if (t <= 0) continue;
      for (let k = 0; k < 3; k++) {
        const scaled = pivot[k] + (this.pos[i][k] - pivot[k]) * f[k];
        this.pos[i][k] += (scaled - this.pos[i][k]) * Math.min(1, t);
      }
    }
  }

  /** All original vertices connected (through triangles, welding coincident positions) to vertex `seed`. */
  island(seed) {
    if (!this.parent) {
      const parent = Array.from({ length: this.original }, (_, i) => i);
      const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
      const join = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[a] = b; };
      const weld = new Map();
      for (let i = 0; i < this.original; i++) {
        const key = this.pos[i].map((v) => Math.round(v * 5000)).join(',');
        if (weld.has(key)) join(i, weld.get(key)); else weld.set(key, i);
      }
      for (let i = 0; i < this.idx.length; i += 3) { join(this.idx[i], this.idx[i + 1]); join(this.idx[i], this.idx[i + 2]); }
      this.parent = parent; this.find = find;
    }
    const root = this.find(seed), out = new Set();
    for (let i = 0; i < this.original; i++) if (this.find(i) === root) out.add(i);
    return out;
  }

  /** Bounding box and centroid of the original vertices that pass `filter`. */
  bounds(filter) {
    const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9], sum = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < this.original; i++) {
      if (filter && !filter(this.pos[i], i)) continue;
      for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], this.pos[i][k]); max[k] = Math.max(max[k], this.pos[i][k]); sum[k] += this.pos[i][k]; }
      n++;
    }
    return { min, max, center: sum.map((v) => v / Math.max(1, n)), count: n };
  }

  /** The surface vertex that lies furthest out from `center` along `dir` (within a narrow cone). */
  surface(center, dir, filter, cos = 0.96, fallback) {
    const d = vec3.normalize([], dir);
    let best = null, bestDist = -1;
    for (let i = 0; i < this.original; i++) {
      if (filter && !filter(this.pos[i], i)) continue;
      const v = vec3.sub([], this.pos[i], center);
      const len = vec3.length(v);
      if (len < 1e-5 || vec3.dot(v, d) / len < cos) continue;
      if (len > bestDist) { bestDist = len; best = i; }
    }
    if (best === null) {
      if (fallback === undefined) throw new Error('no surface point for ' + dir);
      return vec3.scaleAndAdd([], center, d, fallback);
    }
    return this.pos[best].slice();
  }

  /** Appends a part, rigidly skinned to one joint, painted with one palette cell. */
  add(part, matrix, joint, cell) {
    const j = this.jointIndex.get(joint);
    if (j === undefined) throw new Error('no joint ' + joint);
    const base = this.pos.length;
    const nm = mat3.normalFromMat4(mat3.create(), matrix);
    for (let i = 0; i < part.pos.length; i++) {
      this.pos.push(vec3.transformMat4([], part.pos[i], matrix));
      this.nor.push(vec3.normalize([], vec3.transformMat3([], part.nor[i], nm)));
      this.uv.push(cellUv(cell));
      this.jnt.push([j, 0, 0, 0]);
      this.wgt.push([1, 0, 0, 0]);
    }
    const flip = mat4.determinant(matrix) < 0;
    for (let i = 0; i < part.idx.length; i += 3) {
      const [a, b, c] = [part.idx[i], part.idx[i + 1], part.idx[i + 2]];
      this.idx.push(base + a, base + (flip ? c : b), base + (flip ? b : c));
    }
  }

  /** Writes the edited arrays back into the document. */
  commit() {
    const doc = this.doc, buffer = doc.getRoot().listBuffers()[0];
    const acc = (type, Arr, data) => doc.createAccessor().setType(type).setArray(new Arr(data.flat())).setBuffer(buffer);
    for (const name of this.prim.listSemantics()) this.prim.setAttribute(name, null);
    this.prim.setAttribute('POSITION', acc('VEC3', Float32Array, this.pos));
    this.prim.setAttribute('NORMAL', acc('VEC3', Float32Array, this.nor));
    this.prim.setAttribute('TEXCOORD_0', acc('VEC2', Float32Array, this.uv));
    this.prim.setAttribute('JOINTS_0', acc('VEC4', Uint8Array, this.jnt));
    this.prim.setAttribute('WEIGHTS_0', acc('VEC4', Float32Array, this.wgt));
    const Index = this.pos.length > 65535 ? Uint32Array : Uint16Array;
    this.prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Index(this.idx)).setBuffer(buffer));
  }
}

export function cellUv(cell) {
  return [(cell[0] + 0.5) / GRID, (cell[1] + 0.5) / GRID];
}

/** A matrix that puts a part at `at`, with its +y axis along `dir`, scaled (x, y, z). `side` hints where +x goes. */
export function place(at, dir, scale, side = [1, 0, 0]) {
  const y = vec3.normalize([], dir);
  let x = vec3.sub([], side, vec3.scale([], y, vec3.dot(side, y)));
  if (vec3.length(x) < 1e-4) x = vec3.cross([], y, [0, 0, 1]);
  vec3.normalize(x, x);
  const z = vec3.cross([], x, y);
  const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
  return mat4.fromValues(
    x[0] * s[0], x[1] * s[0], x[2] * s[0], 0,
    y[0] * s[1], y[1] * s[1], y[2] * s[1], 0,
    z[0] * s[2], z[1] * s[2], z[2] * s[2], 0,
    at[0], at[1], at[2], 1
  );
}

/** Unit cone: base circle of radius 1 at y = 0, tip at y = 1. Faceted like the pack's own thorns. */
export function cone(sides = 6, bend = 0) {
  const pos = [], nor = [], idx = [];
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
    const p0 = [Math.cos(a0), 0, Math.sin(a0)], p1 = [Math.cos(a1), 0, Math.sin(a1)], tip = [bend, 1, 0];
    const n = vec3.normalize([], vec3.cross([], vec3.sub([], tip, p0), vec3.sub([], p1, p0)));
    const b = pos.length;
    pos.push(p0, tip, p1); nor.push(n, n, n); idx.push(b, b + 1, b + 2);
    const c = pos.length;
    pos.push([0, 0, 0], p0, p1); nor.push([0, -1, 0], [0, -1, 0], [0, -1, 0]); idx.push(c, c + 1, c + 2);
  }
  return { pos, nor, idx };
}

/** Unit sphere, smooth shaded. */
export function ball(rings = 6, sides = 10) {
  const pos = [], nor = [], idx = [];
  for (let r = 0; r <= rings; r++) {
    const phi = (r / rings) * Math.PI;
    for (let s = 0; s <= sides; s++) {
      const th = (s / sides) * Math.PI * 2;
      const p = [Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th)];
      pos.push(p); nor.push(p.slice());
    }
  }
  const w = sides + 1;
  for (let r = 0; r < rings; r++) for (let s = 0; s < sides; s++) {
    const a = r * w + s, b = a + 1, c = a + w, d = c + 1;
    if (r > 0) idx.push(a, b, c);
    if (r < rings - 1) idx.push(b, d, c);
  }
  return { pos, nor, idx };
}

/** A teardrop along +y (0..1): round near the base, pointed at the tip. Smooth shaded. */
export function drop(rings = 7, sides = 8) {
  const pos = [], nor = [], idx = [];
  const radius = (t) => Math.sin(Math.PI * Math.pow(t, 0.62)) * (1 - 0.25 * t);
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    for (let s = 0; s <= sides; s++) {
      const th = (s / sides) * Math.PI * 2, rad = radius(t);
      pos.push([rad * Math.cos(th), t, rad * Math.sin(th)]);
      const slope = (radius(Math.min(1, t + 0.02)) - radius(Math.max(0, t - 0.02))) / 0.04;
      nor.push(vec3.normalize([], [Math.cos(th), -slope * 0.5, Math.sin(th)]));
    }
  }
  const w = sides + 1;
  for (let r = 0; r < rings; r++) for (let s = 0; s < sides; s++) {
    const a = r * w + s, b = a + 1, c = a + w, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  return { pos, nor, idx };
}

export { mat4, vec3, quat };

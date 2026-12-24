import * as THREE from 'three';
import { BOARDS, CLAY, CLIFF, FIELD, FLAME, GLASS, OAK, PLAIN, PLASTER, SLATE } from './surfaces';

/**
 * The craftsmen of the valley (computers only): masons, carpenters, roofers and glaziers. Each adds
 * its part to one builder; a finished house is one mesh of hard parts and one of cloth and leaves.
 * `fine` is false for the version seen from afar, which leaves out whatever would not be seen.
 */

export const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export function seeded(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export interface Look {
  layer: number;
  /** Metres covered by one repeat of the photo. */
  metres?: number;
  /** Multiplies the photo; may be brighter than white. */
  tint?: [number, number, number];
  /** 0 = kept under a roof .. 1 = left to moss and rain. */
  weather?: number;
  rough?: number;
}

const METRES: Record<number, number> = { 0: 2.6, 1: 2.2, 2: 3.4, 3: 3.0, 4: 4.2, 5: 1.6, 6: 2.0, 7: 5.5 };

export class TownBuilder {
  private readonly pos: number[] = [];
  private readonly nrm: number[] = [];
  private readonly uv: number[] = [];
  private readonly mat: number[] = [];
  private readonly tint: number[] = [];
  private readonly index: number[] = [];
  private readonly softPos: number[] = [];
  private readonly softNrm: number[] = [];
  private readonly softUv: number[] = [];
  private readonly softTint: number[] = [];
  private readonly softSway: number[] = [];
  private readonly at = new THREE.Matrix4();
  private readonly turn = new THREE.Matrix3();
  private readonly stack: THREE.Matrix4[] = [];
  private look = { layer: OAK, metres: 1.6, r: 1, g: 1, b: 1, weather: 0.3, rough: 0.9 };
  /** Places where a real light may shine at night. */
  readonly lights: THREE.Vector3[] = [];
  readonly smoke: THREE.Vector3[] = [];
  /** Lit windows: the middle of the glass, a point one metre in front of it, and how much light comes out. */
  readonly panes: { at: THREE.Vector3; before: THREE.Vector3; lit: number }[] = [];

  constructor(readonly fine: boolean, readonly rnd: () => number, private readonly ground: number) {}

  /** Runs `fn` with everything it adds moved by `m`. */
  within(m: THREE.Matrix4, fn: () => void): this {
    this.stack.push(this.at.clone());
    this.at.multiply(m);
    this.turn.getNormalMatrix(this.at);
    fn();
    this.at.copy(this.stack.pop()!);
    this.turn.getNormalMatrix(this.at);
    return this;
  }
  moved(x: number, y: number, z: number, turn: number, fn: () => void): this {
    return this.within(new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z), fn);
  }
  world(p: THREE.Vector3): THREE.Vector3 {
    return p.clone().applyMatrix4(this.at);
  }
  wear(l: Look): this {
    const t = l.tint ?? [1, 1, 1];
    this.look = { layer: l.layer, metres: l.metres ?? METRES[l.layer] ?? 1, r: t[0], g: t[1], b: t[2], weather: l.weather ?? 0.3, rough: l.rough ?? 0.92 };
    return this;
  }
  /** Same surface, a little lighter or darker. */
  shade(k: number): this {
    this.look.r *= k; this.look.g *= k; this.look.b *= k;
    return this;
  }
  vertex(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, k = 1): void {
    this.index.push(this.pos.length / 3);
    this.put(p, n, u, v, k);
  }
  private put(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, k = 1): void {
    const e = this.at.elements, f = this.turn.elements, l = this.look;
    const y = e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13];
    this.pos.push(e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12], y, e[2] * p.x + e[6] * p.y + e[10] * p.z + e[14]);
    let a = f[0] * n.x + f[3] * n.y + f[6] * n.z, b = f[1] * n.x + f[4] * n.y + f[7] * n.z, c = f[2] * n.x + f[5] * n.y + f[8] * n.z;
    const len = Math.hypot(a, b, c);
    if (len > 1e-6) { a /= len; b /= len; c /= len; } else { a = 0; b = 1; c = 0; }
    this.nrm.push(a, b, c);
    this.uv.push(u, v);
    this.mat.push(l.layer, l.metres, l.weather, l.rough);
    this.tint.push(l.r * k, l.g * k, l.b * k, y - this.ground);
  }
  /** A flat face a-b-c-d, counter-clockwise from outside; u runs along a-b, v along a-d. */
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, u0 = 0, v0 = 0, k = 1): void {
    const ex = b.x - a.x, ey = b.y - a.y, ez = b.z - a.z, fx = d.x - a.x, fy = d.y - a.y, fz = d.z - a.z;
    const n = V(ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx);
    if (n.lengthSq() < 1e-12) { // a face whose first corner is squeezed
      n.subVectors(c, b).cross(V(d.x - b.x, d.y - b.y, d.z - b.z));
    }
    const w = Math.hypot(ex, ey, ez), h = Math.hypot(fx, fy, fz);
    const w2 = c.distanceTo(d) || w;
    const s = (w - w2) / 2;
    const i = this.pos.length / 3;
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
    this.put(a, n, u0, v0, k); this.put(b, n, u0 + w, v0, k); this.put(c, n, u0 + w - s, v0 + h, k); this.put(d, n, u0 + s, v0 + h, k);
  }
  /** An upright face in the x-y plane looking to +z, its photo running on across neighbours. */
  panel(x0: number, x1: number, y0: number, y1: number, z = 0, k = 1): void {
    if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3) return;
    this.quad(V(x0, y0, z), V(x1, y0, z), V(x1, y1, z), V(x0, y1, z), x0, y0, k);
  }
  /** A box; the photo's grain runs along its longest side. `skip` leaves out hidden faces (letters of "xXyYzZ"). */
  box(cx: number, cy: number, cz: number, w: number, h: number, d: number, skip = ''): this {
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    const su = this.rnd() * 7, sv = this.rnd() * 7;
    const face = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, e: THREE.Vector3): void => {
      if (a.distanceToSquared(b) >= b.distanceToSquared(c)) this.quad(a, b, c, e, su, sv);
      else this.quad(b, c, e, a, su, sv);
    };
    if (!skip.includes('Z')) face(V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z1));
    if (!skip.includes('z')) face(V(x1, y0, z0), V(x0, y0, z0), V(x0, y1, z0), V(x1, y1, z0));
    if (!skip.includes('X')) face(V(x1, y0, z1), V(x1, y0, z0), V(x1, y1, z0), V(x1, y1, z1));
    if (!skip.includes('x')) face(V(x0, y0, z0), V(x0, y0, z1), V(x0, y1, z1), V(x0, y1, z0));
    if (!skip.includes('Y')) face(V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), V(x0, y1, z0));
    if (!skip.includes('y')) face(V(x0, y0, z0), V(x1, y0, z0), V(x1, y0, z1), V(x0, y0, z1));
    return this;
  }
  /** Box of masonry: the photo keeps its courses level and runs on round the corners. */
  masonry(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, batter = 0, top = true): this {
    const o = batter;
    const A = [V(x0 - o, y0, z1 + o), V(x1 + o, y0, z1 + o), V(x1 + o, y0, z0 - o), V(x0 - o, y0, z0 - o)];
    const B = [V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), V(x0, y1, z0)];
    let u = x0;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(A[i], A[j], B[j], B[i], u, y0);
      u += A[i].distanceTo(A[j]);
    }
    if (top) this.quad(B[0], B[1], B[2], B[3], x0, z0);
    return this;
  }
  /** A squared timber from a to b. `out` is the side people see; w across, d along `out`. */
  timber(a: THREE.Vector3, b: THREE.Vector3, out: THREE.Vector3, w: number, d: number, bow = 0): this {
    if (bow && this.fine) {
      const mid = a.clone().lerp(b, 0.5);
      const side0 = b.clone().sub(a).cross(out).normalize();
      mid.addScaledVector(side0, bow);
      return this.timber(a, mid, out, w, d).timber(mid, b, out, w, d);
    }
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-4) return this;
    dir.divideScalar(len);
    const n = out.clone().addScaledVector(dir, -out.dot(dir)).normalize();
    const s = n.clone().cross(dir); // to the right when looking along the beam with `out` up
    const c = this.fine ? Math.min(w, d) * 0.14 : 0;
    const u0 = this.rnd() * 5, v0 = this.rnd() * 5;
    const ring: [number, number][] = c
      ? [[-w / 2, -d / 2], [-w / 2, d / 2 - c], [-w / 2 + c, d / 2], [w / 2 - c, d / 2], [w / 2, d / 2 - c], [w / 2, -d / 2]]
      : [[-w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2]];
    const pt = (p: THREE.Vector3, [i, j]: [number, number]): THREE.Vector3 => p.clone().addScaledVector(s, i).addScaledVector(n, j);
    let v = v0;
    for (let i = 0; i + 1 < ring.length; i++) {
      const p = ring[i], q = ring[i + 1];
      this.quad(pt(a, p), pt(b, p), pt(b, q), pt(a, q), u0, v);
      v += Math.hypot(q[0] - p[0], q[1] - p[1]);
    }
    // back and end faces
    const last = ring[ring.length - 1], first = ring[0];
    this.quad(pt(a, last), pt(b, last), pt(b, first), pt(a, first), u0, v);
    if (this.fine) {
      this.quad(pt(b, [w / 2, -d / 2]), pt(b, [w / 2, d / 2]), pt(b, [-w / 2, d / 2]), pt(b, [-w / 2, -d / 2]), u0, v0, 0.8);
      this.quad(pt(a, [-w / 2, -d / 2]), pt(a, [-w / 2, d / 2]), pt(a, [w / 2, d / 2]), pt(a, [w / 2, -d / 2]), u0, v0, 0.8);
    }
    return this;
  }
  /** A round pole. */
  pole(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1 = r0, sides = 8, ends = true): this {
    const n = this.fine ? sides : Math.max(4, Math.ceil(sides / 2));
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-4) return this;
    dir.divideScalar(len);
    const s = (Math.abs(dir.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).cross(dir).normalize();
    const t = dir.clone().cross(s);
    const u0 = this.rnd() * 5, around = Math.PI * 2 * Math.max(r0, r1);
    const N = Array.from({ length: n + 1 }, (_, k) => { const an = (k / n) * Math.PI * 2; return s.clone().multiplyScalar(Math.cos(an)).addScaledVector(t, Math.sin(an)); });
    for (let k = 0; k < n; k++) {
      const p0 = a.clone().addScaledVector(N[k], r0), p1 = a.clone().addScaledVector(N[k + 1], r0);
      const q0 = b.clone().addScaledVector(N[k], r1), q1 = b.clone().addScaledVector(N[k + 1], r1);
      const v0 = (k / n) * around, v1 = ((k + 1) / n) * around;
      this.vertex(p0, N[k], u0, v0); this.vertex(p1, N[k + 1], u0, v1); this.vertex(q1, N[k + 1], u0 + len, v1);
      this.vertex(p0, N[k], u0, v0); this.vertex(q1, N[k + 1], u0 + len, v1); this.vertex(q0, N[k], u0 + len, v0);
      if (ends) {
        const back = dir.clone().negate();
        this.vertex(b, dir, 0, 0, 0.8); this.vertex(q0, dir, 0.1, 0); this.vertex(q1, dir, 0, 0.1);
        this.vertex(a, back, 0, 0, 0.8); this.vertex(p1, back, 0.1, 0); this.vertex(p0, back, 0, 0.1);
      }
    }
    return this;
  }
  /** Something turned on a lathe round the y axis at x, z: profile of [radius, height] from the bottom up. */
  lathe(x: number, z: number, profile: [number, number][], sides: number, opts: { smooth?: boolean; from?: number; to?: number; inside?: boolean } = {}): this {
    const n = this.fine ? sides : Math.max(6, Math.ceil(sides / 2));
    const from = opts.from ?? 0, to = opts.to ?? Math.PI * 2, s = opts.inside ? -1 : 1;
    let v = profile[0][1];
    for (let i = 0; i + 1 < profile.length; i++) {
      const [r0, y0] = profile[i], [r1, y1] = profile[i + 1];
      const l = Math.hypot(r1 - r0, y1 - y0);
      if (l < 1e-5) continue;
      const ny = (r0 - r1) / l, nr = (y1 - y0) / l;
      const rr = Math.max(r0, r1);
      for (let k = 0; k < n; k++) {
        const a0 = from + ((to - from) * k) / n, a1 = from + ((to - from) * (k + 1)) / n;
        const p = (a: number, r: number, y: number): THREE.Vector3 => V(x + Math.sin(a) * r, y, z + Math.cos(a) * r);
        const am = (a0 + a1) / 2;
        const nn = (a: number): THREE.Vector3 => { const q = opts.smooth === false ? am : a; return V(Math.sin(q) * nr * s, ny * s, Math.cos(q) * nr * s); };
        const A = p(a0, r0, y0), B = p(a1, r0, y0), C = p(a1, r1, y1), D = p(a0, r1, y1);
        const u0 = a0 * rr, u1 = a1 * rr;
        const put = (q: THREE.Vector3, a: number, u: number, w: number): void => this.vertex(q, nn(a), u, w);
        if (!opts.inside) {
          if (r0 > 1e-4) { put(A, a0, u0, v); put(B, a1, u1, v); put(C, a1, u1, v + l); }
          if (r1 > 1e-4) { put(A, a0, u0, v); put(C, a1, u1, v + l); put(D, a0, u0, v + l); }
        } else {
          put(B, a1, u1, v); put(A, a0, u0, v); put(D, a0, u0, v + l);
          put(B, a1, u1, v); put(D, a0, u0, v + l); put(C, a1, u1, v + l);
        }
      }
      v += l;
    }
    return this;
  }
  /** A smooth skin over a grid of points: rows run along u, columns up along v; seen from the side of (row x column). */
  skin(rows: THREE.Vector3[][], su = 1, sv = 1): this {
    const R = rows.length, C = rows[0].length;
    const n = rows.map((r) => r.map(() => V(0, 0, 0)));
    const e = V(0, 0, 0), f = V(0, 0, 0);
    for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++) {
      e.subVectors(rows[i + 1][j + 1], rows[i][j]); f.subVectors(rows[i][j + 1], rows[i + 1][j]);
      const x = e.clone().cross(f);
      n[i][j].add(x); n[i + 1][j].add(x); n[i][j + 1].add(x); n[i + 1][j + 1].add(x);
    }
    // a skin that closes on itself has no seam
    if (rows[0][0].distanceToSquared(rows[R - 1][0]) < 1e-8 && rows[0][C - 1].distanceToSquared(rows[R - 1][C - 1]) < 1e-8) for (let j = 0; j < C; j++) { n[0][j].add(n[R - 1][j]); n[R - 1][j].copy(n[0][j]); }
    const put = (i: number, j: number): void => this.vertex(rows[i][j], n[i][j], i * su, j * sv);
    for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++) {
      put(i, j); put(i + 1, j); put(i + 1, j + 1);
      put(i, j); put(i + 1, j + 1); put(i, j + 1);
    }
    return this;
  }
  /** Cloth over a grid of points; `sway` metres of movement, growing with `loose(i, j)`. */
  cloth(rows: THREE.Vector3[][], tint: (i: number, j: number) => [number, number, number], sway: number, loose: (i: number, j: number) => number): this {
    const phase = this.rnd() * 6;
    // the wind moves every point along its normal: neighbours must share one, or the cloth tears
    const n = rows.map((r) => r.map(() => V(0, 0, 0))), e = V(0, 0, 0), f = V(0, 0, 0);
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) {
      e.subVectors(rows[i + 1][j + 1], rows[i][j]); f.subVectors(rows[i][j + 1], rows[i + 1][j]);
      e.cross(f);
      n[i][j].add(e); n[i + 1][j].add(e); n[i][j + 1].add(e); n[i + 1][j + 1].add(e);
    }
    for (const r of n) for (const q of r) q.normalize();
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) {
      const t = tint(i, j);
      const put = (a: number, b: number): void => this.softVertex(rows[a][b], n[a][b], a * 0.12, b * 0.12, t, sway * loose(a, b), b * 0.2 + a * 0.1, phase, 0);
      put(i, j); put(i + 1, j); put(i + 1, j + 1);
      put(i, j); put(i + 1, j + 1); put(i, j + 1);
    }
    return this;
  }
  softVertex(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, t: [number, number, number], sway: number, along: number, phase: number, leaf: number): void {
    const q = p.clone().applyMatrix4(this.at), m = n.clone().applyMatrix3(this.turn).normalize();
    this.softPos.push(q.x, q.y, q.z);
    this.softNrm.push(m.x, m.y, m.z);
    this.softUv.push(u, v);
    this.softTint.push(t[0], t[1], t[2], 1);
    this.softSway.push(sway, along, phase, leaf);
  }
  /** One small leaf or petal at p, facing n. */
  leaf(p: THREE.Vector3, n: THREE.Vector3, size: number, t: [number, number, number], spin = this.rnd() * 6.28): void {
    const s = (Math.abs(n.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).cross(n).normalize();
    const u = n.clone().cross(s);
    const c = Math.cos(spin), d = Math.sin(spin);
    const pt = (i: number, j: number, lift = 0): THREE.Vector3 => p.clone().addScaledVector(s, (i * c - j * d) * size).addScaledVector(u, (i * d + j * c) * size).addScaledVector(n, lift * size);
    const P = [pt(0, -0.5), pt(0.42, 0.02, 0.12), pt(0, 0.6), pt(-0.42, 0.02, 0.12)];
    const ph = this.rnd() * 6;
    for (const k of [0, 1, 2, 0, 2, 3]) this.softVertex(P[k], n, 0, 0, k === 2 ? [t[0] * 1.15, t[1] * 1.15, t[2] * 1.1] : t, 0.012, 0, ph, 1);
  }

  /** The hard parts, or null when there are none. */
  solid(): THREE.BufferGeometry | null {
    if (this.pos.length === 0) return null;
    const g = pack(this.pos, this.nrm, this.uv);
    const n = this.pos.length / 3, mat = new Uint8Array(n * 4), tint = new Uint16Array(n * 4);
    for (let i = 0; i < n; i++) {
      mat[i * 4] = this.mat[i * 4] + 8;
      mat[i * 4 + 1] = Math.min(255, Math.round(this.mat[i * 4 + 1] * 20));
      mat[i * 4 + 2] = Math.min(255, Math.round(this.mat[i * 4 + 2] * 200));
      mat[i * 4 + 3] = Math.min(255, Math.round(this.mat[i * 4 + 3] * 250));
      for (let k = 0; k < 4; k++) tint[i * 4 + k] = THREE.DataUtils.toHalfFloat(this.tint[i * 4 + k]);
    }
    g.setAttribute('aMat', new THREE.BufferAttribute(mat, 4));
    g.setAttribute('aTint', new THREE.Float16BufferAttribute(tint, 4));
    g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.index), 1) : new THREE.BufferAttribute(new Uint16Array(this.index), 1));
    return g;
  }
  soft(): THREE.BufferGeometry | null {
    if (this.softPos.length === 0) return null;
    const g = pack(this.softPos, this.softNrm, this.softUv);
    g.setAttribute('aTint', new THREE.Float32BufferAttribute(this.softTint, 4));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.softSway, 4));
    return g;
  }
}

function pack(pos: number[], nrm: number[], uv: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  const n = new Int8Array((nrm.length / 3) * 4);
  for (let i = 0; i < nrm.length / 3; i++) for (let k = 0; k < 3; k++) n[i * 4 + k] = Math.round(nrm[i * 3 + k] * 127);
  g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  g.computeBoundingSphere();
  return g;
}

// ---------------------------------------------------------------------------------------------
// Roofers
// ---------------------------------------------------------------------------------------------

export type RoofKind = 'clay' | 'slate';
/** Size of one tile and of the photo that shows twelve by eight (clay) or 25 rows (slate) of them. */
const TILE = { clay: { w: 0.25, h: 0.375, metres: 3.0, thick: 0.034 }, slate: { w: 0.24, h: 0.168, metres: 4.2, thick: 0.02 } };

/**
 * One slope of a roof. `at(s, t)` gives its surface: s along the eaves (0..1), t from the eaves (0) up
 * to the ridge (1). `width(t)` is how wide it is in metres at that height, so that spires narrow.
 */
export function tiledSlope(b: TownBuilder, kind: RoofKind, tint: [number, number, number], weather: number, at: (s: number, t: number) => THREE.Vector3, width: (t: number) => number, rise: number): void {
  const T = TILE[kind];
  const layer = kind === 'clay' ? CLAY : SLATE;
  const look: Look = { layer, metres: T.metres, tint, weather, rough: 0.95 };
  const normalAt = (s: number, t: number): THREE.Vector3 => {
    const e = 0.004;
    const s0 = Math.min(s, 1 - e), t0 = Math.min(t, 1 - e);
    const p = at(s0, t0);
    return at(s0 + e, t0).sub(p).cross(at(s0, t0 + e).sub(p)).normalize();
  };
  if (!b.fine) {
    b.wear(look);
    const rows = 5, cols = Math.max(1, Math.min(6, Math.round(width(0) / 3)));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const t0 = r / rows, t1 = (r + 1) / rows, s0 = c / cols, s1 = (c + 1) / cols;
      const w = width(0);
      const n = normalAt((s0 + s1) / 2, (t0 + t1) / 2);
      const A = at(s0, t0), B = at(s1, t0), C = at(s1, t1), D = at(s0, t1);
      const put = (p: THREE.Vector3, s: number, t: number): void => b.vertex(p, n, s * w, t * rise);
      put(A, s0, t0); put(B, s1, t0); put(C, s1, t1);
      if (D.distanceToSquared(C) > 1e-5) { put(A, s0, t0); put(C, s1, t1); put(D, s0, t1); }
    }
    return;
  }
  const rnd = b.rnd;
  const rows = Math.max(2, Math.round(rise / T.h));
  for (let r = 0; r < rows; r++) {
    const t0 = r / rows, t1 = Math.min(1, (r + 1.18) / rows);
    const w = width((r + 0.3) / rows);
    const n = Math.max(w < 0.75 ? 1 : 3, Math.round(w / T.w));
    const half = r % 2 ? 0.5 : 0;
    const photoRow = Math.floor(rnd() * 8);
    for (let k = 0; k <= n; k++) {
      let s0 = (k - half) / n, s1 = (k + 1 - half) / n;
      if (s0 >= 1 - 1e-4) continue;
      s0 = Math.max(0, s0); s1 = Math.min(1, s1);
      if (s1 - s0 < 0.12 / n) continue;
      const gap = 0.012 / w;
      const nn = normalAt((s0 + s1) / 2, (t0 + t1) / 2);
      const lift = T.thick * (0.85 + rnd() * 0.5), slip = (rnd() - 0.5) * 0.02 / rise * (rnd() < 0.06 ? 5 : 1);
      const A = at(s0 + gap, Math.max(0, t0 + slip)).addScaledVector(nn, lift * (0.9 + rnd() * 0.25));
      const B = at(s1 - gap, Math.max(0, t0 + slip)).addScaledVector(nn, lift * (0.9 + rnd() * 0.25));
      const C = at(s1 - gap, t1).addScaledVector(nn, 0.004), D = at(s0 + gap, t1).addScaledVector(nn, 0.004);
      const k2 = 0.80 + rnd() * 0.34, warm = 1 + (rnd() - 0.5) * 0.12;
      b.wear({ ...look, tint: [tint[0] * k2 * warm, tint[1] * k2, tint[2] * k2 / warm] });
      // each tile shows one tile of the photo
      let u0: number, u1: number, v0: number, v1: number;
      if (kind === 'clay') {
        const cell = Math.floor(rnd() * 12) + (photoRow % 2 ? 0.52 : 0.02);
        u0 = (cell / 12) * T.metres; u1 = ((cell + (s1 - s0) * n) / 12) * T.metres;
        v0 = ((photoRow + 0.03) / 8) * T.metres; v1 = ((photoRow + 1.0) / 8) * T.metres;
      } else {
        u0 = rnd() * 4; u1 = u0 + (s1 - s0) * w;
        v0 = ((photoRow * 3 + 0.12) / 25) * T.metres; v1 = v0 + (0.92 / 25) * T.metres;
      }
      b.vertex(A, nn, u0, v0); b.vertex(B, nn, u1, v0); b.vertex(C, nn, u1, v1);
      b.vertex(A, nn, u0, v0); b.vertex(C, nn, u1, v1); b.vertex(D, nn, u0, v1);
      // the lower edge, dark in its own shade
      const A2 = A.clone().addScaledVector(nn, -T.thick * 1.05), B2 = B.clone().addScaledVector(nn, -T.thick * 1.05);
      b.quad(A2, B2, B, A, u0, v0, 0.62);
    }
  }
}

/** A saddle roof with its ridge along z, from z0 to z1, eaves at x = +-half. Returns its surface for whatever leans on it. */
export function saddleRoof(b: TownBuilder, o: { half: number; z0: number; z1: number; eave: number; ridge: number; kind: RoofKind; tint: [number, number, number]; weather?: number; sag?: number; kick?: number; barge?: [number, number, number]; under?: boolean }): (side: number, s: number, t: number) => THREE.Vector3 {
  const len = o.z1 - o.z0, up = o.ridge - o.eave, sag = o.sag ?? 0.10, kick = o.kick ?? 0.16;
  const weather = o.weather ?? 0.5;
  // t = 0 at the eaves; the foot of the roof kicks out a little, the ridge has settled over the years
  const surf = (side: number, s: number, t: number): THREE.Vector3 => {
    const z = o.z0 + len * s, bend = Math.sin(Math.PI * s);
    const y = o.eave + up * t + kick * Math.max(0, 1 - t * 4) ** 2 - sag * bend * t - 0.03 * bend * (1 - t);
    return V(side * o.half * (1 - t), y, z);
  };
  const rise = Math.hypot(o.half, up);
  for (const side of [-1, 1]) {
    // seen from outside, the right slope runs from +z to -z and the left one the other way
    const at = (s: number, t: number): THREE.Vector3 => surf(side, side > 0 ? 1 - s : s, t);
    tiledSlope(b, o.kind, o.tint, weather, at, () => len, rise);
    // boards under the tiles, seen below the eaves and at the gables
    b.wear({ layer: BOARDS, tint: [0.8, 0.78, 0.75], weather: 0 });
    const cut = b.fine ? 5 : 2;
    for (let i = 0; i < cut; i++) {
      const t0 = i / cut, t1 = (i + 1) / cut, dn = 0.07;
      const P = [at(0, t0), at(1, t0), at(1, t1), at(0, t1)].map((p) => p.add(V(0, -dn, 0)));
      b.quad(P[1], P[0], P[3], P[2], 0, t0 * rise);
    }
    if (!b.fine) continue;
    // barge boards along the gables, rafter ends below the eaves
    b.wear({ layer: OAK, tint: o.barge ?? [0.75, 0.66, 0.58], weather: 0.35 });
    for (const s of [0, 1]) {
      const zOff = s ? 0.02 : -0.02;
      for (let i = 0; i < 5; i++) {
        const p = surf(side, s, i / 5).add(V(0, -0.09, zOff)), q = surf(side, s, (i + 1) / 5).add(V(0, -0.09, zOff));
        b.timber(p, q, V(0, 0, s ? 1 : -1), 0.22, 0.06);
      }
    }
    const n = Math.round(len / 0.62);
    for (let i = 0; i <= n; i++) {
      const s = (i + 0.5) / (n + 1);
      const p = surf(side, s, 0.015).add(V(0, -0.15, 0)), q = surf(side, s, 0.30).add(V(0, -0.15, 0));
      b.timber(p, q, V(0, -1, 0), 0.09, 0.12);
    }
  }
  // the ridge: half-round tiles, each lapping over the next
  const nR = b.fine ? Math.round(len / 0.34) : 1;
  for (let i = 0; i < nR; i++) {
    const s0 = i / nR, s1 = Math.min(1, (i + 1.12) / nR);
    const p = surf(1, s0, 1), q = surf(1, s1, 1);
    const k = 0.78 + b.rnd() * 0.32, r = 0.125;
    b.wear({ layer: o.kind === 'clay' ? CLAY : SLATE, metres: o.kind === 'clay' ? 3 : 4.2, tint: [o.tint[0] * k, o.tint[1] * k, o.tint[2] * k], weather: weather * 1.05 });
    const m = b.fine ? 6 : 3;
    for (let j = 0; j < m; j++) {
      const a0 = (j / m) * Math.PI - 0.15, a1 = ((j + 1) / m) * Math.PI + (j === m - 1 ? 0.15 : 0);
      const c = (a: number, e: THREE.Vector3, rr: number): THREE.Vector3 => V(e.x + Math.cos(a) * rr, e.y - 0.05 + Math.sin(a) * rr, e.z);
      b.quad(c(a0, q, r * 0.9), c(a0, p, r * 1.06), c(a1, p, r * 1.06), c(a1, q, r * 0.9), 0.05, 0.03 + j * 0.05);
    }
  }
  return surf;
}

/** A pointed roof on a round or many-sided tower. */
export function spire(b: TownBuilder, x: number, z: number, y0: number, y1: number, r: number, sides: number, kind: RoofKind, tint: [number, number, number], weather = 0.45, flare = 0.18): void {
  const up = y1 - y0;
  const rad = (t: number): number => r * (1 - t) * (1 - 0.10 * Math.sin(Math.PI * t)) + 0.03;
  const y = (t: number): number => y0 + up * t + flare * Math.max(0, 1 - t * 5) ** 2;
  for (let k = 0; k < sides; k++) {
    const a0 = (k / sides) * Math.PI * 2, a1 = ((k + 1) / sides) * Math.PI * 2;
    const P = V(Math.sin(a0), 0, Math.cos(a0)), Q = V(Math.sin(a1), 0, Math.cos(a1));
    const at = (s: number, t: number): THREE.Vector3 => {
      const q = P.clone().lerp(Q, s).multiplyScalar(rad(t));
      return V(x + q.x, y(t), z + q.z);
    };
    tiledSlope(b, kind, tint, weather, at, (t) => 2 * rad(t) * Math.sin(Math.PI / sides), Math.hypot(up, r));
    if (!b.fine) continue;
    // the deck below the tiles, and a cap along the hip
    b.wear({ layer: kind === 'clay' ? CLAY : SLATE, metres: 3, tint: [tint[0] * 0.42, tint[1] * 0.42, tint[2] * 0.42], weather: 0 });
    for (let i = 0; i < 6; i++) b.quad(at(0, i / 6), at(1, i / 6), at(1, (i + 1) / 6), at(0, (i + 1) / 6), k, i);
    b.wear({ layer: PLAIN, tint: kind === 'clay' ? [0.30 * tint[0], 0.115 * tint[1], 0.07 * tint[2]] : [0.19 * tint[0] + 0.02, 0.19 * tint[1] + 0.02, 0.19 * tint[2] + 0.02], rough: 0.85, weather });
    for (let i = 0; i < 6; i++) b.pole(at(0, i / 6), at(0, (i + 1) / 6), 0.05, 0.05, 6, false);
  }
  // soffit, lead cap and finial
  b.wear({ layer: BOARDS, tint: [0.7, 0.68, 0.66], weather: 0 });
  b.lathe(x, z, [[0.02, y0 + 0.02], [r * 0.99, y0 + flare - 0.05]], sides, { smooth: false });
  b.wear({ layer: OAK, tint: [0.7, 0.58, 0.48], weather: 0.3 }).lathe(x, z, [[r * 0.99, y0 + flare - 0.06], [r + 0.035, y0 + flare - 0.05], [r + 0.03, y0 + flare + 0.03]], sides, { smooth: false });
  b.wear({ layer: PLAIN, tint: [0.20, 0.21, 0.22], rough: 0.45, weather: 0.1 });
  b.lathe(x, z, [[0.13, y1 - 0.22], [0.07, y1 + 0.02], [0.035, y1 + 0.35], [0.09, y1 + 0.42], [0.09, y1 + 0.48], [0.02, y1 + 0.56], [0.004, y1 + 0.95]], 8);
}

// ---------------------------------------------------------------------------------------------
// Carpenters and glaziers (all of them work on a wall that lies in the x-y plane and looks to +z)
// ---------------------------------------------------------------------------------------------

export interface Opening { x: number; y: number; w: number; h: number; kind: 'door' | 'window'; shutters?: boolean; flowers?: boolean; lit?: number }

const OAK_TONE: [number, number, number] = [0.86, 0.72, 0.60];
const OUT = new THREE.Vector3(0, 0, 1);

/** A window: casing, two casements of small leaded panes, a sill; shutters and a flower box if asked. */
export function windowOn(b: TownBuilder, o: Opening, trim: [number, number, number], depth = 0.12): void {
  const { x, y, w, h } = o;
  const lit = o.lit ?? (b.rnd() < 0.8 ? 0.7 + b.rnd() * 0.5 : 0.04);
  b.wear({ layer: GLASS, metres: b.rnd() * 6, tint: [lit, lit, lit], weather: 0 });
  if (lit > 0.2) b.panes.push({ at: b.world(V(x, y + h / 2, 0.15)), before: b.world(V(x, y + h / 2, 1.15)), lit: lit * Math.min(1.6, w * h) });
  const n = OUT, a = V(x - w / 2, y, 0.012), c = V(x + w / 2, y + h, 0.012);
  const pane = (p: THREE.Vector3, u: number, v: number): void => b.vertex(p, n, u, v);
  pane(a, 0, 0); pane(V(c.x, a.y, a.z), 1, 0); pane(c, 1, 1); pane(a, 0, 0); pane(c, 1, 1); pane(V(a.x, c.y, a.z), 0, 1);
  b.wear({ layer: OAK, tint: OAK_TONE, weather: 0.25 });
  const t = 0.095;
  b.timber(V(x - w / 2 - t / 2, y - 0.02, depth / 2), V(x - w / 2 - t / 2, y + h + 0.02, depth / 2), OUT, t, depth);
  b.timber(V(x + w / 2 + t / 2, y - 0.02, depth / 2), V(x + w / 2 + t / 2, y + h + 0.02, depth / 2), OUT, t, depth);
  b.timber(V(x - w / 2 - t * 1.4, y + h + t / 2, depth / 2 + 0.01), V(x + w / 2 + t * 1.4, y + h + t / 2, depth / 2 + 0.01), OUT, t * 1.25, depth + 0.03);
  b.timber(V(x - w / 2 - t * 1.5, y - t * 0.4, depth / 2 + 0.03), V(x + w / 2 + t * 1.5, y - t * 0.4, depth / 2 + 0.03), OUT, t * 0.8, depth + 0.09);
  if (!b.fine) return;
  // casements and leads
  b.wear({ layer: PLAIN, tint: [trim[0] * 0.5 + 0.12, trim[1] * 0.5 + 0.12, trim[2] * 0.5 + 0.11], rough: 0.7, weather: 0.12 });
  for (const s of [-1, 1]) {
    const cx = x + (s * w) / 4;
    for (const e of [-1, 1]) {
      b.box(cx + e * (w / 4 - 0.022), y + h / 2, 0.035, 0.044, h, 0.045, 'z');
      b.box(cx, y + h / 2 + e * (h / 2 - 0.022), 0.035, w / 2, 0.044, 0.045, 'z');
    }
  }
  b.wear({ layer: PLAIN, tint: [0.10, 0.10, 0.105], rough: 0.6, weather: 0 });
  const nx = Math.max(2, Math.round(w / 0.17)), ny = Math.max(3, Math.round(h / 0.2));
  for (let i = 1; i < nx; i++) b.box(x - w / 2 + (w * i) / nx, y + h / 2, 0.022, 0.011, h, 0.02, 'zyY');
  for (let i = 1; i < ny; i++) b.box(x, y + (h * i) / ny, 0.022, w, 0.011, 0.02, 'zxX');
  if (o.shutters) {
    for (const s of [-1, 1]) {
      const cx = x + s * (w / 2 + t + w * 0.25);
      b.moved(cx, y + h / 2, 0.05, s * (0.06 + b.rnd() * 0.10), () => {
        b.wear({ layer: BOARDS, tint: [trim[0] * 4.4, trim[1] * 5.6, trim[2] * 7.4], weather: 0.3, metres: 1.5 });
        for (let k = 0; k < 3; k++) b.shade(0.93 + b.rnd() * 0.12).box((k - 1) * w * 0.158, 0, 0, w * 0.15, h * 1.04, 0.03, 'z');
        for (const e of [-0.32, 0.32]) b.box(0, h * e, 0.026, w * 0.46, 0.075, 0.025, 'z');
        b.wear({ layer: PLAIN, tint: [0.09, 0.09, 0.095], rough: 0.45, weather: 0.1 });
        for (const e of [-0.32, 0.32]) b.box(-s * w * 0.08, h * e, 0.042, w * 0.32, 0.03, 0.01, 'z');
      });
    }
  }
  if (o.flowers) flowerBox(b, x, y - 0.12, depth + 0.13, w + 0.1);
}

/** A trough of geraniums under a window. */
export function flowerBox(b: TownBuilder, x: number, y: number, z: number, w: number): void {
  b.wear({ layer: BOARDS, tint: [1.5, 1.25, 1.0], weather: 0.4, metres: 1.4 });
  b.box(x, y - 0.02, z + 0.1, w, 0.03, 0.2).box(x, y + 0.08, z + 0.2, w, 0.2, 0.025).box(x - w / 2, y + 0.08, z + 0.1, 0.025, 0.2, 0.2).box(x + w / 2, y + 0.08, z + 0.1, 0.025, 0.2, 0.2);
  b.wear({ layer: PLAIN, tint: [0.035, 0.025, 0.018], weather: 0 }).box(x, y + 0.13, z + 0.1, w - 0.04, 0.02, 0.17, 'y');
  if (!b.fine) return;
  const r = b.rnd, hue = r();
  const petal: [number, number, number] = hue < 0.45 ? [0.62, 0.030, 0.035] : hue < 0.75 ? [0.66, 0.12, 0.27] : [0.75, 0.70, 0.62];
  for (let i = 0; i < w * 130; i++) {
    const p = V(x + (r() - 0.5) * (w + 0.06), y + 0.14 + r() * r() * 0.26, z + 0.02 + r() * 0.26);
    if (r() < 0.25) { p.z = z + 0.2 + r() * 0.12; p.y = y + 0.16 - r() * 0.26; } // hanging over the edge
    const n = V((r() - 0.5) * 1.4, 0.5 + r() * 0.6, 0.5 + r() * 0.8).normalize();
    const g = 0.7 + r() * 0.6;
    b.leaf(p, n, 0.055 + r() * 0.035, [0.055 * g, 0.115 * g, 0.026 * g]);
  }
  for (let i = 0; i < w * 9; i++) {
    const c = V(x + (r() - 0.5) * w, y + 0.24 + r() * 0.22, z + 0.06 + r() * 0.2);
    for (let k = 0; k < 9; k++) {
      const n = V(r() - 0.5, 0.25 + r() * 0.6, 0.2 + r() * 0.7).normalize();
      const g = 0.75 + r() * 0.5;
      b.leaf(c.clone().add(V((r() - 0.5) * 0.09, (r() - 0.5) * 0.07, (r() - 0.5) * 0.09)), n, 0.045, [petal[0] * g, petal[1] * g, petal[2] * g]);
    }
  }
}

/** A plank door in an oak frame, with iron straps, a ring and a stone step. */
export function doorOn(b: TownBuilder, o: Opening, paint: [number, number, number], step = 0.16): void {
  const { x, y, w, h } = o;
  b.wear({ layer: BOARDS, metres: 1.7, tint: [paint[0] * 4.6, paint[1] * 6, paint[2] * 8], weather: 0.22 });
  if (b.fine) {
    const n = 6;
    for (let k = 0; k < n; k++) {
      const v = 0.90 + b.rnd() * 0.18;
      b.shade(v).box(x - w / 2 + (w * (k + 0.5)) / n, y + h / 2, 0.02, w / n - 0.008, h, 0.05, 'z').shade(1 / v);
    }
    b.wear({ layer: PLAIN, tint: [0.075, 0.075, 0.08], rough: 0.42, weather: 0.1 });
    for (const e of [0.18, 0.5, 0.84]) {
      b.box(x - w * 0.06, y + h * e, 0.052, w * 0.84, 0.055, 0.014, 'z');
      for (let k = 0; k < 4; k++) b.box(x - w * 0.4 + k * w * 0.23, y + h * e, 0.064, 0.026, 0.026, 0.014, 'z');
    }
    b.pole(V(x + w * 0.36, y + h * 0.46, 0.05), V(x + w * 0.36, y + h * 0.46, 0.09), 0.045, 0.045, 10);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * 6.283, c = ((k + 1) / 10) * 6.283, r = 0.062;
      b.pole(V(x + w * 0.36 + Math.sin(a) * r, y + h * 0.46 - r + Math.cos(a) * r, 0.1), V(x + w * 0.36 + Math.sin(c) * r, y + h * 0.46 - r + Math.cos(c) * r, 0.1), 0.010, 0.010, 5, false);
    }
  } else b.box(x, y + h / 2, 0.02, w, h, 0.05, 'z');
  b.wear({ layer: OAK, tint: OAK_TONE, weather: 0.25 });
  for (const s of [-1, 1]) b.timber(V(x + s * (w / 2 + 0.08), y - 0.05, 0.08), V(x + s * (w / 2 + 0.08), y + h + 0.05, 0.08), OUT, 0.17, 0.18);
  b.timber(V(x - w / 2 - 0.24, y + h + 0.1, 0.09), V(x + w / 2 + 0.24, y + h + 0.1, 0.09), OUT, 0.21, 0.22);
  if (step > 0) {
    b.wear({ layer: CLIFF, metres: 3, tint: [0.95, 0.93, 0.88], weather: 0.42 });
    b.box(x, y - 0.06, 0.34, w + 0.5, 0.16, 0.62).box(x, y - step - 0.03, 0.56, w + 0.9, 0.2, 0.9);
  }
}

/** A lantern on an iron arm: returns nothing, but leaves a light for the night. */
export function lantern(b: TownBuilder, x: number, y: number, z: number, arm = 0.34): void {
  b.wear({ layer: PLAIN, tint: [0.07, 0.07, 0.075], rough: 0.45, weather: 0.1 });
  if (arm > 0 && b.fine) {
    b.box(x, y + 0.34, z - arm / 2, 0.03, 0.03, arm).box(x, y + 0.22, z - arm + 0.015, 0.05, 0.36, 0.03);
    b.timber(V(x, y + 0.12, z - arm + 0.02), V(x, y + 0.33, z - arm * 0.35), V(1, 0, 0), 0.02, 0.02);
    b.box(x, y + 0.27, z, 0.014, 0.12, 0.014);
  }
  b.lathe(x, z, [[0.13, y + 0.12], [0.10, y + 0.155], [0.04, y + 0.22], [0.015, y + 0.235]], 4, { smooth: false });
  b.box(x, y - 0.145, z, 0.17, 0.028, 0.17);
  if (b.fine) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(x + i * 0.076, y - 0.01, z + j * 0.076, 0.016, 0.27, 0.016, 'yY');
  b.wear({ layer: FLAME, tint: [1.0, 0.56, 0.20], weather: 0 });
  b.box(x, y - 0.01, z, 0.12, 0.23, 0.12);
  b.lights.push(b.world(V(x, y, z + 0.12)));
}

/** A chimney of field stone with a slab and pots; smoke rises from it. */
export function chimney(b: TownBuilder, x: number, z: number, y0: number, y1: number, w = 0.72, d = 0.72): void {
  b.wear({ layer: FIELD, metres: 1.9, tint: [0.92, 0.90, 0.88], weather: 0.4 });
  b.masonry(x - w / 2, x + w / 2, y0, y1 - 0.24, z - d / 2, z + d / 2, 0.03, false);
  b.masonry(x - w / 2 - 0.06, x + w / 2 + 0.06, y1 - 0.24, y1 - 0.08, z - d / 2 - 0.06, z + d / 2 + 0.06);
  b.wear({ layer: CLIFF, metres: 2, tint: [0.9, 0.88, 0.84], weather: 0.6 }).box(x, y1 - 0.04, z, w + 0.26, 0.09, d + 0.26);
  for (const s of w > 0.9 ? [-0.22, 0.22] : [0]) {
    b.wear({ layer: CLAY, metres: 3, tint: [1.0, 0.95, 0.9], weather: 0.3 });
    b.lathe(x + s, z, [[0.15, y1], [0.125, y1 + 0.3], [0.15, y1 + 0.33], [0.15, y1 + 0.38], [0.11, y1 + 0.38]], 10);
    b.wear({ layer: PLAIN, tint: [0.01, 0.01, 0.01], weather: 0 }).lathe(x + s, z, [[0.11, y1 + 0.37], [0.0, y1 + 0.36]], 8);
  }
  b.smoke.push(b.world(V(x, y1 + 0.4, z)));
}

/**
 * One storey of half-timbered wall, from x0 to x1 and y0 to y1: lime-washed panels between oak posts,
 * a rail at sill height, braces in the end bays, and whatever windows and doors it is given.
 */
export function timberWall(b: TownBuilder, x0: number, x1: number, y0: number, y1: number, holes: Opening[], o: { trim: [number, number, number]; door: [number, number, number]; wash?: [number, number, number]; brace?: boolean; low?: boolean }): void {
  b.wear({ layer: PLASTER, tint: o.wash ?? [1, 1, 1], weather: 0.3 });
  b.panel(x0, x1, y0, y1);
  const T = 0.17, D = 0.13, z = D / 2 - 0.02;
  const wood = (): void => { const k = 0.86 + b.rnd() * 0.24; b.wear({ layer: OAK, tint: [OAK_TONE[0] * k, OAK_TONE[1] * k, OAK_TONE[2] * k], weather: 0.25 }); };
  const post = (x: number, a = y0, c = y1, w = T): void => { wood(); const j = (b.rnd() - 0.5) * 0.03; b.timber(V(x + j, a, z), V(x - j, c, z), OUT, w * (0.92 + b.rnd() * 0.16), D); };
  const rail = (y: number, a: number, c: number, w = T): void => { if (c - a < 0.15) return; wood(); const j = (b.rnd() - 0.5) * 0.02; b.timber(V(a, y + j, z), V(c, y - j, z), OUT, w * (0.92 + b.rnd() * 0.16), D - 0.012); };
  const hs = [...holes].sort((p, q) => p.x - q.x);
  // sill beam (broken by doors), top plate
  let from = x0;
  for (const h of hs) if (h.kind === 'door') { rail(y0 + T / 2, from, h.x - h.w / 2 - 0.1, T * 1.15); from = h.x + h.w / 2 + 0.1; }
  rail(y0 + T / 2, from, x1, T * 1.15);
  rail(y1 - T / 2, x0, x1, T * 1.15);
  post(x0 + T * 0.55, y0, y1, T * 1.2); post(x1 - T * 0.55, y0, y1, T * 1.2);
  // posts beside every opening, studs between
  const stops: number[] = [x0 + T * 0.55];
  for (const h of hs) {
    const m = h.kind === 'door' ? 0.27 : 0.2;
    const l = h.x - h.w / 2 - m, r = h.x + h.w / 2 + m;
    if (l > x0 + 0.35) { if (!h.shutters) post(l); stops.push(l); } else stops.push(x0 + 0.2);
    if (r < x1 - 0.35) { if (!h.shutters) post(r); stops.push(-r); } else stops.push(-(x1 - 0.2));
    if (h.kind === 'window') { rail(h.y - 0.12, l, r); rail(h.y + h.h + 0.14, l, r); if (h.w > 0.8 && b.fine) post(h.x, y0 + T, h.y - 0.16, T * 0.8); }
  }
  stops.push(x1 - T * 0.55);
  const midRail = y0 + (y1 - y0) * (o.low ? 0.5 : 0.46);
  for (let i = 0; i < stops.length; i += 2) {
    const a = Math.abs(stops[i]), c = Math.abs(stops[i + 1]);
    const w = c - a;
    if (w < 0.3) continue;
    const n = Math.max(1, Math.round(w / 1.15));
    for (let k = 1; k < n; k++) post(a + (w * k) / n);
    rail(midRail, a, c);
    if (!b.fine || o.brace === false) continue;
    for (let k = 0; k < n; k++) {
      const l = a + (w * k) / n + T * 0.4, r = a + (w * (k + 1)) / n - T * 0.4;
      if (r - l < 0.4) continue;
      const first = i === 0 && k === 0, end = i + 2 >= stops.length && k === n - 1;
      if (first || end) { // long curved braces hold the corners
        const s = first ? 1 : -1, p = first ? l : r, q = first ? r : l;
        wood(); b.timber(V(p, midRail - T * 0.4 , z - 0.01), V(q, y1 - T, z - 0.01), OUT, T * 0.85, D - 0.03, s * 0.09);
        wood(); b.timber(V(p, midRail - T * 0.4, z - 0.01), V(q, y0 + T, z - 0.01), OUT, T * 0.85, D - 0.03, -s * 0.09);
      } else if (b.rnd() < 0.45) {
        wood(); b.timber(V(l, y0 + T, z - 0.012), V(r, midRail - T * 0.4, z - 0.012), OUT, T * 0.7, D - 0.03);
        wood(); b.timber(V(r, y0 + T, z - 0.014), V(l, midRail - T * 0.4, z - 0.014), OUT, T * 0.7, D - 0.034);
      }
    }
  }
  for (const h of hs) {
    if (h.kind === 'door') doorOn(b, h, o.door, h.y - 0.0 > 0.2 ? 0.16 : 0.1);
    else windowOn(b, h, o.trim);
  }
}

/** The triangle under a saddle roof, half-timbered, with a window if there is room. */
export function gable(b: TownBuilder, half: number, y0: number, y1: number, o: { trim: [number, number, number]; wash?: [number, number, number]; window?: Opening; boards?: boolean }): void {
  const up = y1 - y0;
  if (o.boards) {
    const n = Math.round((half * 2) / 0.22);
    for (let k = 0; k < n; k++) {
      const x = -half + ((k + 0.5) / n) * half * 2, h = up * (1 - Math.abs(x) / half);
      const v = 0.85 + b.rnd() * 0.3;
      b.wear({ layer: BOARDS, tint: [1.15 * v, 1.0 * v, 0.88 * v], weather: 0.35 });
      if (h > 0.05) b.box(x, y0 + h / 2 - 0.05, 0.0, (half * 2) / n - 0.012, h + 0.1, 0.05, 'zy');
    }
  } else {
    b.wear({ layer: PLASTER, tint: o.wash ?? [1, 1, 1], weather: 0.25 });
    const n = OUT, A = V(-half, y0, 0), B = V(half, y0, 0), C = V(0, y1, 0);
    for (const p of [A, B, C]) b.vertex(p, n, p.x, p.y);
  }
  const T = 0.16, D = 0.13, z = D / 2 - 0.02;
  const beam = (p: THREE.Vector3, q: THREE.Vector3, w = T, bow = 0): void => { const k = 0.86 + b.rnd() * 0.24; b.wear({ layer: OAK, tint: [OAK_TONE[0] * k, OAK_TONE[1] * k, OAK_TONE[2] * k], weather: 0.22 }); b.timber(p, q, OUT, w, D, bow); };
  const at = (x: number): number => y0 + up * (1 - Math.abs(x) / half);
  beam(V(-half, y0 + T / 2, z), V(half, y0 + T / 2, z), T * 1.2);
  for (const s of [-1, 1]) beam(V(s * (half - 0.12), y0 + 0.02, z + 0.003), V(s * 0.02, y1 - 0.2, z + 0.003), T);
  const w = o.window;
  if (w) {
    for (const s of [-1, 1]) { const x = w.x + s * (w.w / 2 + 0.19); beam(V(x, y0 + T, z), V(x, at(x) - T, z)); }
    const cy = w.y + w.h + 0.16;
    const cx = half * (1 - (cy - y0) / up) - 0.12;
    if (cx > 0.2) beam(V(-cx, cy, z), V(cx, cy, z));
    beam(V(-w.w / 2 - 0.2, w.y - 0.12, z), V(w.w / 2 + 0.2, w.y - 0.12, z));
    if (b.fine) for (const s of [-1, 1]) { const x = s * (w.w / 2 + 0.19); const e = s * (half - 0.75); if (Math.abs(e) > Math.abs(x) + 0.3) beam(V(x, w.y + w.h * 0.6, z - 0.01), V(e, y0 + T, z - 0.01), T * 0.8, s * 0.07); }
    windowOn(b, w, o.trim);
  } else if (!o.boards) {
    beam(V(0, y0 + T, z), V(0, y1 - 0.2, z));
    if (b.fine) for (const s of [-1, 1]) beam(V(0, y0 + T, z - 0.01), V(s * half * 0.5, at(half * 0.5) - T, z - 0.01), T * 0.85, -s * 0.06);
  }
}

/** Ivy climbing from the foot of a wall that looks to +z. */
export function ivy(b: TownBuilder, x: number, w: number, h: number, amount = 1): void {
  if (!b.fine) return;
  const r = b.rnd;
  const stems = Math.max(3, Math.round(w * 3.2));
  for (let s = 0; s < stems; s++) {
    let px = x + (r() - 0.5) * w * 0.7, py = 0;
    const top = h * (0.45 + r() * 0.55) * (1 - Math.abs(px - x) / w * 0.6);
    let lean = (r() - 0.5) * 0.5;
    while (py < top) {
      lean += (r() - 0.5) * 0.5; lean *= 0.9;
      px += lean * 0.08; py += 0.055 + r() * 0.03;
      const thick = 1 - py / (top + 0.4);
      const n = Math.round((1.4 + 2.6 * thick) * amount);
      for (let k = 0; k < n; k++) {
        const g = 0.62 + r() * 0.75;
        const nn = V((r() - 0.5) * 1.1, (r() - 0.2) * 0.8, 1).normalize();
        b.leaf(V(px + (r() - 0.5) * (0.16 + 0.24 * thick), py + (r() - 0.5) * 0.14, 0.05 + r() * 0.13), nn, 0.075 + r() * 0.05, [0.050 * g, 0.092 * g, 0.022 * g], Math.PI + (r() - 0.5) * 1.6);
      }
    }
  }
}

import * as THREE from 'three';
import { ROOT_ARCH, TRUNK } from '../../data/tree';
import { noise, smooth, X, Z } from './land';
import { barkAt, GIRTH, NICHE, nicheX, nicheY } from './trunkShape';

/** Everything of the trunk that is grown wood: the trunk, the hood over the Warm Hollow, the root over the path, the boughs. */

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
export interface Point { p: THREE.Vector3; along: number; round: number; open: number; moss: number }

/** Skins of bark, put together into one mesh. */
export class Skins {
  private readonly pos: number[] = [];
  private readonly nrm: number[] = [];
  private readonly bark: number[] = [];
  private readonly idx: number[] = [];
  /** A grid of points; seen from the side of (row x column). `closed`: the last column is the first one again. */
  add(rows: readonly (readonly Point[])[], closed = false): void {
    const n = rows.length, m = rows[0].length, base = this.pos.length / 3, nr = Array.from({ length: n * m }, () => V(0, 0, 0)), e = V(0, 0, 0), f = V(0, 0, 0);
    for (let i = 0; i + 1 < n; i++) for (let j = 0; j + 1 < m; j++) {
      e.subVectors(rows[i + 1][j + 1].p, rows[i][j].p); f.subVectors(rows[i][j + 1].p, rows[i + 1][j].p);
      const x = e.clone().cross(f);
      for (const k of [i * m + j, i * m + j + 1, (i + 1) * m + j, (i + 1) * m + j + 1]) nr[k].add(x);
      const a = base + i * m + j;
      this.idx.push(a, a + m, a + m + 1, a, a + m + 1, a + 1);
    }
    if (closed) for (let i = 0; i < n; i++) { nr[i * m].add(nr[i * m + m - 1]); nr[i * m + m - 1].copy(nr[i * m]); }
    rows.forEach((row, i) => row.forEach((q, j) => {
      const v = nr[i * m + j].normalize();
      this.pos.push(q.p.x, q.p.y, q.p.z); this.nrm.push(v.x, v.y, v.z); this.bark.push(q.along, q.round, q.open, q.moss);
    }));
  }
  mesh(mat: THREE.Material, name: string): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nrm), 3));
    g.setAttribute('aBark', new THREE.BufferAttribute(new Float32Array(this.bark), 4));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    m.receiveShadow = true;
    return m;
  }
}

/** Steps from a to b, each about `by` long. */
const steps = (a: number, b: number, by: number): number[] => { const n = Math.max(1, Math.round(Math.abs(b - a) / by)); return Array.from({ length: n }, (_, i) => a + ((b - a) * i) / n); };

/** The trunk between two heights. Behind it, where nobody comes, it has only a few corners. */
export function trunkSkin(s: Skins, fine: boolean, phone: boolean, low: number, high: number): void {
  const k = fine ? 1 : phone ? 4.2 : 2.2, W = Math.PI;
  const turns = [...steps(-W, -2.1, 0.17), ...steps(-2.1, -0.16, 0.0118 * k), ...steps(-0.16, 0.16, (fine ? 0.0075 : 0.02) * (phone ? 1.5 : 1)), ...steps(0.16, 2.0, 0.0118 * k), ...steps(2.0, W, 0.17), W];
  const heights = [...steps(-2.4, 5.4, fine ? 0.3 : phone ? 1.3 : 0.7), ...steps(5.4, 17, fine ? 0.7 : 2.4), ...steps(17, 37, fine ? 1.15 : phone ? 5 : 2.6), ...steps(37, 112, fine ? 2.8 : 9), 112].filter((y) => y >= low - 1e-6 && y <= high + 1e-6);
  // seen from outside: rows run round to the left, columns up
  s.add(turns.map((a) => heights.map((y): Point => {
    const b = barkAt(a, y), north = 0.5 - 0.5 * Math.cos(a), foot = smooth(7, 0, y);
    return { p: V(TRUNK.x + Math.sin(a) * b.r, y, TRUNK.z + Math.cos(a) * b.r), along: y, round: b.u, open: b.open * (0.62 + 0.38 * smooth(-0.3, 2.5, y)), moss: 0.12 + 0.62 * foot + 0.42 * north * smooth(60, 10, y) + 0.12 * noise(a * 5 + 40, y * 0.09) };
  })));
}

export interface Limb { nodes: readonly (readonly [number, number, number, number])[]; seed: number; moss?: number; /** Where it is cut off at its start: no cap. */ }
/** Points along a limb: where, how thick, which way. */
export function limbCurve(l: Limb): { at(t: number): { p: THREE.Vector3; r: number }; long: number } {
  const curve = new THREE.CatmullRomCurve3(l.nodes.map(([x, y, z]) => V(x, y, z)), false, 'centripetal'), last = l.nodes.length - 1;
  return { long: curve.getLength(), at(t) { const q = Math.min(1, Math.max(0, t)) * last, i = Math.min(last - 1, Math.floor(q)), e = q - i; return { p: curve.getPoint(q / last), r: l.nodes[i][3] + (l.nodes[i + 1][3] - l.nodes[i][3]) * (e * e * (3 - 2 * e)) }; } };
}
/** A bough or a root through the air: strands that run along it and slowly round it. */
export function limbSkin(s: Skins, l: Limb, step: number, sides: number): void {
  const c = limbCurve(l), n = Math.max(4, Math.round(c.long / step)), rows: Point[][] = [];
  let side: THREE.Vector3 | null = null, along = 0, before: THREE.Vector3 | null = null;
  const thick = l.nodes.reduce((a, q) => Math.max(a, q[3]), 0);
  for (let i = 0; i <= n; i++) {
    const t = i / n, { p, r } = c.at(t), dir = c.at(Math.min(1, t + 0.004)).p.sub(c.at(Math.max(0, t - 0.004)).p).normalize();
    side ??= Math.abs(dir.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
    side = side.clone().addScaledVector(dir, -side.dot(dir)).normalize();
    const up = side.clone().cross(dir);
    if (before) along += p.distanceTo(before);
    before = p;
    rows.push(Array.from({ length: sides + 1 }, (_, j): Point => {
      const a = (j / sides) * Math.PI * 2, w = along * 0.035 + l.seed, big = Math.cos(a * 5 + w * 2.2) * 0.055 + Math.cos(a * 3 - w * 1.3 + 1) * 0.05, line = Math.abs(noise(a * 2.86 + l.seed * 7 + (j === sides ? -2.86 * Math.PI * 2 : 0), along * 0.07) - 0.5) * 2, cut = (1 - Math.min(1, line * 3)) ** 2;
      const q = r * (1 + big - 0.10 * cut * smooth(0, 0.6, Math.min(a, Math.PI * 2 - a))), d = side!.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
      const v = p.clone().addScaledVector(d, q);
      return { p: v, along: along + l.seed * 13, round: (a + w * 0.25) * thick * 0.82, open: 1 - 0.55 * cut, moss: (l.moss ?? 0.3) + 0.40 * d.y - 0.12 };
    }));
  }
  s.add(rows, true);
}

/** The root over the path from Acornwick. It carries on what lies on the ground on both sides. */
export const ARCH: Limb = { seed: 4.1, moss: 0.60, nodes: [
  [X - 25, 0.0, Z + 13.1, 2.3], [X - 17.5, 1.1, Z + 13.4, 2.45], [X - 12.4, 2.5, Z + 13.6, 2.4], [X - 9.4, 5.0, Z + 13.8, 2.25], [X - 7.0, 8.3, Z + 13.9, 2.15], [X - 3.6, 10.7, Z + 13.7, 2.05], [X + 0.4, ROOT_ARCH.h + 2.9, Z + 13.4, 2.0],
  [X + 4.2, 10.5, Z + 13.4, 2.1], [X + 7.3, 7.9, Z + 13.6, 2.2], [X + 9.5, 4.7, Z + 13.7, 2.3], [X + 12.6, 2.4, Z + 13.6, 2.45], [X + 17.5, 1.0, Z + 13.6, 2.45], [X + 25, 0.0, Z + 13.8, 2.3],
] };

const arch = (a: number): number => smooth(0, 1, a / Math.PI);
/** How much wood lies over the vault, and how far its brow leans back: it grows out of the trunk and runs down into the western root. */
const cover = (a: number): number => 4.6 + 11.2 * Math.exp(-(((a - 0.74) / 0.52) ** 2)) + 0.6 * smooth(2.4, 3.1, a);
const lean = (a: number): number => 1.6 + 8.4 * Math.exp(-(((a - 0.70) / 0.50) ** 2));

/** The hood over the Warm Hollow: bark outside. The rim comes back, for what grows on it. */
export function hoodSkin(s: Skins, fine: boolean, phone: boolean): THREE.Vector3[] {
  const n = fine ? 96 : phone ? 20 : 40, rim: THREE.Vector3[] = [], rows: Point[][] = [];
  // the section of the hood: how much of the cover, metres back from the brow
  const cut: [number, number, number][] = [[0, 1.5, 0.6], [0, 0, 0.9], [0.03, -0.75, 1], [0.10, -1.15, 1], [0.17, -1.0, 1], [0.215, -0.45, 0.55], [0.26, -0.55, 0.9], [0.40, -0.10, 1], [0.58, 0.75, 1], [0.76, 2.0, 1], [0.90, 3.9, 1], [0.985, 6.6, 1], [1.0, 10, 1], [0.97, 14, 1], [0.88, 19, 1], [0.66, 24, 1], [0.30, 28, 1], [-0.1, 30, 1]];
  const full: [number, number, number][] = [];
  const more = fine ? 4 : phone ? 1 : 2;
  cut.forEach((c, i) => { if (i === 0) { full.push(c); return; } const b = cut[i - 1], k = c[1] - b[1] > 2.4 ? more : fine ? 2 : 1; for (let j = 1; j <= k; j++) { const t = j / k; full.push([b[0] + (c[0] - b[0]) * t, b[1] + (c[1] - b[1]) * t, b[2] + (c[2] - b[2]) * t]); } });
  for (let i = 0; i <= n; i++) {
    const a = -0.05 + (i / n) * (Math.PI + 0.12), px = NICHE.x + nicheX(a) * NICHE.half, py = a <= 0 || a >= Math.PI ? -1.4 : nicheY(a) * NICHE.high - 0.05, up = V(Math.cos(a) * 0.62, Math.max(0.0, Math.sin(a)) + 0.02, 0).normalize(), thick = cover(a), back = lean(a), row: Point[] = [];
    let round = 0;
    for (const [c, z, open] of full) {
      const tilt = c < 0.24 ? 0 : (c - 0.24) / 0.76, ridge = noise(i * (96 / n) * 0.035 + 3, round * 0.55 + 9), relief = (Math.abs(ridge - 0.5) * 2) ** 0.7 * (c > 0.25 ? 0.75 : 0.14);
      const q = c * thick * (1 + 0.10 * (noise(a * 2.4 + 3, z * 0.12) - 0.5)) + relief * 0.8, v = V(px + up.x * q, py + up.y * q, NICHE.front - z - tilt * back * smooth(0.0, 0.7, tilt) * (z < 6 ? 1 : Math.max(0, 1 - (z - 6) / 26)) + relief * (z < 3 ? 0.9 : 0));
      if (row.length) round += v.distanceTo(row[row.length - 1].p);
      row.push({ p: v, along: (1 - arch(a)) * 46 + 7, round, open: open * (0.5 + 0.5 * Math.min(1, relief * 2.4 + 0.25)) * (c < 0.25 ? 1.25 : 1), moss: 0.16 + 0.34 * smooth(2, 12, z) + 0.45 * smooth(5, 0, v.y) });
    }
    if (i % (fine ? 1 : 2) === 0) rim.push(V(px + up.x * 1.0, py + up.y * 1.0, NICHE.front + 1.1));
    rows.push(row);
  }
  s.add(rows.map((r) => [...r]).reverse());
  return rim;
}

/** The inside of the hood: light wood, its fibres fan out from the foot of the back wall like a shell. */
export function vaultSkin(s: Skins, fine: boolean, phone: boolean): void {
  const n = fine ? 72 : phone ? 16 : 32, m = fine ? 30 : phone ? 8 : 14, rows: Point[][] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI, row: Point[] = [];
    let along = 0;
    for (let j = 0; j <= m + 1; j++) {
      // the first row flares out through the hood, so that the two meet in one clean line
      const d = j ? 0.06 + 0.94 * Math.min(0.999, 1 - (1 - (Math.min(m, j) - 1) / (m - 1)) ** 2.1) : 0.03, inset = j ? 0.12 : -0.3, kx = (1 - d ** 9) ** (1 / 9), ky = (1 - d ** 3.2) ** (1 / 3.2), rib = Math.cos(a * 15 + 0.4 * Math.sin(j * 0.3)), wave = 0.16 * rib * smooth(0.05, 0.3, d);
      const v = V(NICHE.x + nicheX(a) * (NICHE.half * kx - wave - inset), nicheY(a) * (NICHE.high * ky - wave - inset) - 0.3 * smooth(0.15, 0, Math.sin(a)), NICHE.front - NICHE.deep * d + wave);
      if (j > m) v.y = -0.6; // the back wall goes down into the sand
      if (j) along += v.distanceTo(row[j - 1].p);
      row.push({ p: v, along, round: a * 15, open: (0.80 + 0.2 * rib) * (0.70 + 0.30 * smooth(1.05, 0.2, d)), moss: 0 });
    }
    rows.push(row);
  }
  s.add(rows);
}

/** The great boughs. The first ones start low, one to each side, as wide as a street. */
export const BOUGHS: readonly Limb[] = [
  { seed: 1.3, moss: 0.30, nodes: [[X - 9, 12, Z - 38, 9], [X - 15, 26, Z - 36.5, 9], [X - 23, 38, Z - 34, 7.6], [X - 38, 46, Z - 29, 6.2], [X - 57, 48.5, Z - 22, 4.8], [X - 77, 46.5, Z - 14, 3.2], [X - 95, 42, Z - 6, 1.7], [X - 106, 38, Z - 1, 0.5]] },
  { seed: 2.7, moss: 0.30, nodes: [[X + 9, 14, Z - 40, 9], [X + 15, 29, Z - 38.5, 9], [X + 24, 42, Z - 37, 7.8], [X + 40, 51, Z - 33, 6.4], [X + 60, 54, Z - 27, 5.0], [X + 80, 52, Z - 20, 3.3], [X + 98, 47, Z - 13, 1.8], [X + 110, 43, Z - 8, 0.5]] },
  { seed: 4.4, moss: 0.24, nodes: [[X - 5, 24, Z - 34, 8.5], [X - 8, 40, Z - 28, 8], [X - 14, 53, Z - 17, 6.4], [X - 25, 61, Z + 2, 5], [X - 37, 63.5, Z + 21, 3.6], [X - 48, 61, Z + 39, 2.1], [X - 57, 56, Z + 54, 0.5]] },
  { seed: 5.9, moss: 0.24, nodes: [[X + 6, 28, Z - 34, 8.5], [X + 9, 45, Z - 28, 8], [X + 16, 58, Z - 17, 6.6], [X + 29, 67, Z + 0, 5.2], [X + 43, 70, Z + 18, 3.7], [X + 56, 67.5, Z + 34, 2.1], [X + 66, 62, Z + 47, 0.5]] },
  { seed: 7.2, moss: 0.4, nodes: [[X - 4, 40, Z - 50, 9], [X - 10, 58, Z - 58, 7.4], [X - 24, 72, Z - 74, 5.6], [X - 46, 80, Z - 94, 3.6], [X - 66, 80, Z - 110, 0.6]] },
  { seed: 8.8, moss: 0.4, nodes: [[X + 4, 44, Z - 50, 9], [X + 12, 62, Z - 58, 7.4], [X + 28, 76, Z - 72, 5.6], [X + 50, 85, Z - 90, 3.6], [X + 70, 86, Z - 104, 0.6]] },
  { seed: 9.5, moss: 0.2, nodes: [[X - 2, 60, Z - 42, 14], [X - 4, 82, Z - 40, 9], [X - 12, 100, Z - 34, 6], [X - 20, 118, Z - 26, 2.6], [X - 24, 128, Z - 22, 0.5]] },
  { seed: 3.4, moss: 0.2, nodes: [[X + 3, 60, Z - 42, 14], [X + 8, 84, Z - 44, 8.6], [X + 18, 103, Z - 46, 5.6], [X + 28, 118, Z - 48, 2.4], [X + 32, 126, Z - 50, 0.5]] },
];
/** Smaller ones: from which bough, where along it, where they end. */
export const TWIGS: readonly (readonly [number, number, number, number, number])[] = [
  [0, 0.42, -18, 15, 16], [0, 0.52, -8, 17, -20], [0, 0.62, -14, -3, 22], [0, 0.72, -12, 10, -14], [0, 0.80, -4, -6, 18],
  [1, 0.42, 16, 16, 18], [1, 0.54, 10, 16, -20], [1, 0.62, 12, -2, 24], [1, 0.74, 14, 9, -12], [1, 0.82, 4, -6, 18],
  [2, 0.40, -20, 12, 6], [2, 0.52, 14, 13, 16], [2, 0.64, -20, 4, 8], [2, 0.76, 12, -1, 15],
  [3, 0.40, 20, 12, 6], [3, 0.52, -12, 13, 18], [3, 0.66, 20, 3, 8], [3, 0.78, -10, -1, 15],
];
export function twigLimb([of, t, dx, dy, dz]: readonly [number, number, number, number, number]): Limb {
  const { p, r } = limbCurve(BOUGHS[of]).at(t), q = r * 0.62;
  return { seed: of * 3 + t * 7, moss: 0.22, nodes: [[p.x, p.y, p.z, q], [p.x + dx * 0.34, p.y + dy * 0.22 + 0.6, p.z + dz * 0.32, q * 0.66], [p.x + dx * 0.68, p.y + dy * 0.62, p.z + dz * 0.68, q * 0.42], [p.x + dx, p.y + dy, p.z + dz, 0.22]] };
}
export { GIRTH };

import * as THREE from 'three';
import type { GiantKind } from '../../data/hollow';
import type { NightLamp } from '../../rendering/nightLight';
import { hollowLight } from './ground';
import { noise, X, Z } from './land';

/**
 * Everything that grows in Umber Hollow: red caps with white warts, bells that shine from within, brown caps with a
 * yellow sponge, morels, puffballs, funnels with glowing gills, shelves on the walls and the small ones in between.
 * The light stays in the mushrooms, nothing hangs in the air round them.
 */

type Tone = [number, number, number];
/** What a corner belongs to; the shader draws skin, fibres, gills and pits by it. */
const CAP = 0, STEM = 1, GILL = 2, WART = 3, PIT = 4, SHEER = 5;
export type FungusKind = GiantKind | 'button' | 'shelf';
/** Colours of the bells and of the small ones: skin, light, lamplight. */
const HUES: { skin: Tone; lit: Tone; lamp: Tone }[] = [
  { skin: [0.05, 0.30, 0.31], lit: [0.030, 0.400, 0.400], lamp: [0.8, 6.2, 6.4] },
  { skin: [0.10, 0.17, 0.42], lit: [0.050, 0.190, 0.560], lamp: [1.0, 3.6, 8.0] },
  { skin: [0.25, 0.11, 0.38], lit: [0.240, 0.080, 0.470], lamp: [4.2, 1.8, 7.4] },
  { skin: [0.40, 0.23, 0.07], lit: [0.560, 0.260, 0.045], lamp: [8.4, 4.4, 1.0] },
];
export const AMBER = 3;

interface Heap { pos: number[]; nrm: number[]; col: number[]; lit: number[]; pat: number[]; idx: number[] }
export interface Growth { x: number; y: number; z: number; /** Radius of the foot of the stem. */ r: number; h: number; turn?: number; /** How far the top leans over, in metres. */ lean?: number; hue?: number; big?: boolean; /** Radius of the cap, where the usual one will not do (red caps). */ cap?: number }

const CELL = 22;

export class Fungi {
  readonly group = new THREE.Group();
  readonly lamps: NightLamp[] = [];
  private readonly heaps = new Map<string, Heap>();
  private readonly mat: THREE.MeshStandardMaterial;
  private readonly meshes: { mesh: THREE.Mesh; big: boolean }[] = [];
  private heap!: Heap;
  private base = new THREE.Vector3();
  private bend: Tone = [0, 0, 1];

  constructor(private readonly fine: boolean, private readonly phone: boolean, private readonly rnd: () => number) {
    this.group.name = 'Fungi';
    this.mat = fungusMaterial(fine);
  }

  /** Something turned round its own axis: rows of [radius, height] seen from outside, bottom first. */
  private spun(rows: readonly (readonly [number, number])[], sides: number, o: { col: (t: number, a: number) => Tone; lit?: (t: number) => Tone; kind: number; many?: number; wob?: (a: number, t: number) => number; lift?: (a: number, t: number) => number; from?: number; to?: number }): void {
    const { pos, nrm, col, lit, pat, idx } = this.heap, first = pos.length / 3, n = rows.length, a0 = o.from ?? 0, a1 = o.to ?? Math.PI * 2, [lx, lz, top] = this.bend;
    const at = (i: number, j: number): THREE.Vector3 => {
      const a = a0 + ((a1 - a0) * i) / sides, t = j / (n - 1), [r, y] = rows[j], w = r * (o.wob?.(a, t) ?? 1), h = y + (o.lift?.(a, t) ?? 0), k = Math.max(0, h / top) ** 1.7;
      return new THREE.Vector3(this.base.x + Math.sin(a) * w + lx * k, this.base.y + h, this.base.z + Math.cos(a) * w + lz * k);
    };
    const grid = Array.from({ length: n }, (_, j) => Array.from({ length: sides + 1 }, (_, i) => at(i, j))), du = new THREE.Vector3(), dv = new THREE.Vector3(), whole = a1 - a0 > 6.28;
    for (let j = 0; j < n; j++) for (let i = 0; i <= sides; i++) {
      const p = grid[j][i], l = i > 0 ? i - 1 : whole ? sides - 1 : 0, r = i < sides ? i + 1 : whole ? 1 : sides;
      du.subVectors(grid[j][r], grid[j][l]); dv.subVectors(grid[Math.min(n - 1, j + 1)][i], grid[Math.max(0, j - 1)][i]);
      if (du.lengthSq() < 1e-9) { const m = grid[Math.abs(j - (j ? 1 : -1))]; du.subVectors(m[r], m[l]); }
      du.cross(dv).normalize();
      const t = j / (n - 1), a = i / sides, c = o.col(t, a), e = o.lit?.(t) ?? [0, 0, 0];
      pos.push(p.x, p.y, p.z); nrm.push(du.x, du.y, du.z); col.push(...c); lit.push(...e); pat.push(o.kind, a * (o.many ?? 1), t);
    }
    for (let j = 0; j + 1 < n; j++) for (let i = 0; i < sides; i++) { const a = first + j * (sides + 1) + i, b = a + 1, c = a + sides + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
  }

  private begin(g: Growth): void {
    const key = `${g.big ? 'B' : 's'}${Math.floor(g.x / CELL)},${Math.floor(g.z / CELL)}`;
    let h = this.heaps.get(key);
    if (!h) this.heaps.set(key, (h = { pos: [], nrm: [], col: [], lit: [], pat: [], idx: [] }));
    this.heap = h;
    this.base.set(g.x, g.y, g.z);
    const a = g.turn ?? 0, l = g.lean ?? 0;
    this.bend = [Math.sin(a) * l, Math.cos(a) * l, g.h];
  }

  private stem(r: number, h: number, sides: number, rows: number, shape: (t: number) => number, tone: Tone, foot: Tone, lit?: (t: number) => Tone): void {
    this.spun(Array.from({ length: rows + 1 }, (_, j) => { const t = j / rows; return [r * shape(t), t * h - (j ? 0 : 0.35)] as const; }), sides, {
      kind: STEM, many: Math.max(3, Math.round(r * 16)), col: (t) => { const k = Math.min(1, t * 3.2); return [foot[0] + (tone[0] - foot[0]) * k, foot[1] + (tone[1] - foot[1]) * k, foot[2] + (tone[2] - foot[2]) * k]; }, lit,
    });
  }

  grow(kind: FungusKind, g: Growth): void {
    this.begin(g);
    const { r, h } = g, big = !!g.big, q = this.fine ? (big ? 1 : 0.36) : this.phone ? (big ? 0.42 : 0.2) : big ? 0.6 : 0.25;
    const n = (k: number, low = 5): number => Math.max(low, Math.round(k * q)), rnd = this.rnd, ph = rnd() * 9, hue = HUES[g.hue ?? 0];
    const wavy = (deep: number) => (a: number, t: number): number => 1 + deep * (Math.sin(a * 3 + ph) * 0.6 + Math.sin(a * 5 + ph * 2) * 0.4) * (1 - t);
    const curve = (from: readonly [number, number], fn: (t: number) => readonly [number, number], rows: number): [number, number][] => Array.from({ length: rows + 1 }, (_, j) => { const [a, b] = fn(j / rows); return [from[0] + a, from[1] + b]; });
    const glow = (l: Tone, k: number, y: number, reach: number): void => { if (big) this.lamps.push({ x: g.x + this.bend[0] * 0.8, y: g.y + y, z: g.z + this.bend[1] * 0.8, light: [l[0] * k, l[1] * k, l[2] * k], reach }); };
    if (kind === 'fly') {
      const c = g.cap ?? h * (0.34 + rnd() * 0.06), top = Math.min(c * 0.52, h * 0.34), neck = h - top * 0.78, red: Tone = rnd() < 0.72 ? [0.50, 0.042, 0.020] : [0.50, 0.165, 0.028];
      this.stem(r, neck + top * 0.3, n(28), n(14, 4), (t) => 1.45 - 0.75 * Math.min(1, t * 2.6) ** 0.7 - 0.16 * t, [0.62, 0.55, 0.43], [0.30, 0.22, 0.15]);
      // the skirt under the cap
      if (big || this.fine) this.spun([[r * 1.55, neck * 0.80], [r * 1.28, neck * 0.855], [r * 0.62, neck * 0.90]], n(32), { kind: STEM, many: 26, wob: wavy(0.16), lift: (a) => 0.05 * r * Math.sin(a * 9 + ph), col: () => [0.66, 0.59, 0.46] });
      // gills, from the stem out to the rim
      this.spun([[r * 0.55, neck + top * 0.24], [c * 0.55, neck + top * 0.10], [c * 0.97, neck - top * 0.05]], n(52, 7), { kind: GILL, many: 64, col: () => [0.66, 0.57, 0.42], lit: (t) => { const k = 0.6 + 0.5 * t; return [0.155 * k, 0.082 * k, 0.026 * k]; }, wob: wavy(0.04) });
      this.spun(curve([0, neck - top * 0.05], (t) => { const a = t * Math.PI * 0.5; return [c * Math.cos(a) ** 0.92 * (1 + 0.03 * Math.sin(t * Math.PI)), top * (Math.sin(a) ** 0.86)]; }, n(14, 4)), n(52, 7), { kind: CAP, many: 9, wob: wavy(0.05), col: (t) => { const k = 0.86 + 0.20 * t; return [red[0] * k, red[1] * k, red[2] * k]; } });
      // warts, in rings that grow thinner towards the rim
      const rings = big ? (this.phone ? 3 : 4) : 2;
      for (let i = 0; i <= rings; i++) { const t = 1 - (i + 0.15) / (rings + 0.9), many = i ? Math.round(i * (big ? 4.4 : 3)) : 1; for (let m = 0; m < many; m++) { const a = ((m + (rnd() - 0.5) * 0.5) / many) * Math.PI * 2 + i, b = t * Math.PI * 0.5; this.wart(a, c * Math.cos(b) ** 0.92, neck - top * 0.05 + top * Math.sin(b) ** 0.86, c * (0.075 + rnd() * 0.06) * (0.55 + 0.5 * t), b); } }
      glow([5.6, 3.1, 1.15], 1, neck * 0.72, h * 0.9 + 2.5);
    } else if (kind === 'bell') {
      const c = h * (0.20 + rnd() * 0.03), top = c * 1.55, neck = h - top, s = hue.skin, l = hue.lit;
      this.stem(r * 0.62, neck + top * 0.55, n(18), n(12, 4), (t) => 1.25 - 0.62 * t, [s[0] * 0.5 + 0.10, s[1] * 0.5 + 0.10, s[2] * 0.5 + 0.10], [0.10, 0.09, 0.09], (t) => { const k = 0.05 + 0.22 * t * t; return [l[0] * k, l[1] * k, l[2] * k]; });
      this.spun([[r * 0.30, neck + top * 0.55], [c * 0.55, neck + top * 0.30], [c * 0.97, neck + top * 0.02]], n(44, 7), { kind: GILL, many: 34, col: () => [s[0] * 0.8, s[1] * 0.8, s[2] * 0.8], lit: () => [l[0] * 1.15, l[1] * 1.15, l[2] * 1.15] });
      this.spun(curve([0, neck], (t) => { const a = t * Math.PI * 0.5; return [c * (Math.cos(a) ** 0.62) * (1.0 + 0.16 * (1 - t) ** 6), top * (Math.sin(a) ** 1.18)]; }, n(16, 4)), n(44, 7), { kind: SHEER, many: 34, wob: wavy(0.06), lift: (a, t) => (1 - t) ** 4 * 0.10 * c * Math.sin(a * 11 + ph), col: () => s, lit: (t) => { const k = 0.95 - 0.55 * t; return [l[0] * k, l[1] * k, l[2] * k]; } });
      glow(hue.lamp, 1.15, neck * 0.86, h * 0.85 + 3);
    } else if (kind === 'bolete') {
      const c = h * (0.31 + rnd() * 0.05), top = c * 0.68, neck = h - top * 0.86;
      this.stem(r, neck + top * 0.3, n(28), n(14, 4), (t) => 1.18 + 0.38 * Math.sin(Math.PI * Math.min(1, t * 1.5)) * (1 - t) - 0.42 * t, [0.50, 0.37, 0.21], [0.24, 0.16, 0.10]);
      this.spun([[r * 0.6, neck + top * 0.20], [c * 0.42, neck - top * 0.02], [c * 0.76, neck - top * 0.05], [c * 0.98, neck + top * 0.12]], n(48, 7), { kind: PIT, many: 60, col: () => [0.52, 0.36, 0.085], lit: () => [0.125, 0.072, 0.010] });
      const b: Tone = rnd() < 0.6 ? [0.215, 0.092, 0.036] : [0.300, 0.155, 0.055];
      this.spun(curve([0, neck + top * 0.12], (t) => { const a = t * Math.PI * 0.5; return [c * Math.cos(a) ** 0.8, top * (Math.sin(a) ** 0.95)]; }, n(14, 4)), n(48, 7), { kind: CAP, many: 7, wob: wavy(0.07), col: (t) => { const k = 1.25 - 0.4 * t; return [b[0] * k, b[1] * k, b[2] * k]; } });
      glow([4.6, 2.7, 0.55], 1, neck * 0.74, h * 0.8 + 2);
    } else if (kind === 'lantern') {
      const c = h * (0.30 + rnd() * 0.04), neck = h - c * 0.36, warm = g.hue === undefined ? HUES[AMBER] : hue, l = warm.lit;
      // gills run down the stem like the folds of a skirt
      this.stem(r, neck * 0.80, n(24), n(12, 4), (t) => 1.25 - 0.55 * Math.min(1, t * 1.8), [0.38, 0.23, 0.11], [0.17, 0.10, 0.06], (t) => { const k = 0.10 * t * t; return [l[0] * k, l[1] * k, l[2] * k]; });
      this.spun(curve([0, 0], (t) => [r * 0.70 + (c - r * 0.70) * t ** 1.6, neck * 0.78 + (h - neck * 0.78) * (t ** 0.62) * 0.97], n(12, 4)), n(60, 8), { kind: GILL, many: 44, wob: (a, t) => 1 + 0.07 * t * Math.sin(a * 4 + ph), col: () => [warm.skin[0] * 1.2, warm.skin[1] * 1.2, warm.skin[2] * 1.2], lit: (t) => { const k = 0.35 + 1.15 * t ** 0.7; return [l[0] * k, l[1] * k, l[2] * k]; } });
      this.spun(curve([0, 0], (t) => [c * (1 - t) ** 0.8 * (1 + 0.04 * Math.sin(Math.PI * t)), h - c * 0.03 + c * 0.13 * Math.sin(Math.min(1, t * 3) * Math.PI * 0.5) - c * 0.24 * t ** 1.3], n(12, 4)), n(60, 8), { kind: CAP, many: 7, wob: (a, t) => 1 + 0.07 * (1 - t) * Math.sin(a * 4 + ph), col: (t) => { const k = 1.0 - 0.45 * t; return [0.48 * k, 0.200 * k, 0.050 * k]; }, lit: (t) => { const k = 0.18 * (1 - t) ** 2; return [l[0] * k, l[1] * k, l[2] * k]; } });
      glow(warm.lamp, 1.7, neck * 0.82, h * 1.05 + 3.5);
    } else if (kind === 'morel') {
      const low = h * 0.30, wide = r * 1.42, rows = n(46, 9), sides = n(64, 12), many = big ? 9 : 6, up = Math.round(((h - low) / (wide * 6.28)) * many * 1.35);
      this.stem(r, low + h * 0.1, n(28), n(8, 3), (t) => 1.18 - 0.35 * t + 0.07 * Math.sin(t * 9 + ph), [0.62, 0.53, 0.38], [0.34, 0.26, 0.17]);
      this.spun(curve([0, low - h * 0.03], (t) => [wide * Math.sin(Math.PI * (0.13 + 0.87 * t) ** 0.72) ** 0.72 * (t > 0.999 ? 0 : 1), (h - low + h * 0.03) * t], rows), sides, {
        kind: PIT, many, col: (t, a) => { const k = this.pit(a * many, t * up, ph); return [0.10 + 0.34 * k, 0.060 + 0.215 * k, 0.026 + 0.085 * k]; }, wob: (a, t) => 1 + 0.03 * Math.sin(a * 3 + ph) - 0.17 * (1 - this.pit((a / (Math.PI * 2)) * many, t * up, ph)) * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.4,
      });
    } else if (kind === 'puff') {
      const w = r * 1.05, white: Tone = [0.60, 0.55, 0.47];
      this.spun(curve([0, 0], (t) => { const a = Math.min(0.5, -0.42 + t * 0.92) * Math.PI; return [w * Math.max(0, Math.cos(a)) ** 0.85, h * 0.5 + h * 0.56 * Math.sin(a) - (t > 0.93 ? h * 0.05 * ((t - 0.93) / 0.07) : 0)]; }, n(26, 7)), n(44, 9), {
        kind: WART, many: 40, wob: (a, t) => 1 + 0.045 * (noise(Math.sin(a) * 3 + ph, Math.cos(a) * 3 + t * 6) - 0.5) + 0.05 * (1 - t) ** 3 * Math.sin(a * 7), col: (t) => { const k = 0.62 + 0.42 * Math.min(1, t * 1.6); return t > 0.95 ? [0.22, 0.15, 0.10] : [white[0] * k, white[1] * k, white[2] * k]; }, lit: (t) => { const k = 0.035 * t; return [k, k * 0.9, k * 1.15]; },
      });
      glow([2.2, 1.9, 2.4], 1, h * 0.8, r * 3 + 3);
    } else if (kind === 'button') {
      // the small ones: a cap like a button on a thin stem
      const c = h * (0.34 + rnd() * 0.3), top = c * (0.55 + rnd() * 0.5), neck = h - top * 0.9, shining = g.hue !== undefined, s: Tone = shining ? hue.skin : rnd() < 0.5 ? [0.42, 0.245, 0.120] : rnd() < 0.5 ? [0.46, 0.060, 0.030] : [0.52, 0.44, 0.33], l = hue.lit, e = shining ? 1 : 0;
      this.stem(r, neck + top * 0.3, n(14, 5), 2, (t) => 1.2 - 0.5 * t, [0.50, 0.44, 0.35], [0.26, 0.20, 0.14], shining ? (t) => { const k = 0.18 * t; return [l[0] * k, l[1] * k, l[2] * k]; } : undefined);
      this.spun([[r * 0.6, neck + top * 0.25], [c * 0.96, neck]], n(26, 7), { kind: GILL, many: 24, col: () => [s[0] * 0.8 + 0.12, s[1] * 0.8 + 0.10, s[2] * 0.8 + 0.08], lit: () => [l[0] * 0.9 * e, l[1] * 0.9 * e, l[2] * 0.9 * e] });
      this.spun(curve([0, neck], (t) => { const a = t * Math.PI * 0.5; return [c * Math.cos(a), top * Math.sin(a)]; }, n(12, 3)), n(26, 7), { kind: shining ? SHEER : CAP, many: 16, col: (t) => { const k = 1.1 - 0.25 * t; return [s[0] * k, s[1] * k, s[2] * k]; }, lit: (t) => { const k = e * (0.75 - 0.4 * t); return [l[0] * k, l[1] * k, l[2] * k]; } });
    } else {
      // a shelf on a wall, looking along `turn`: r = how far it stands out, h = where its light hangs
      const a = (g.turn ?? 0), s = hue.skin, l = hue.lit, thick = r * 0.22, from = a - Math.PI * 0.56, to = a + Math.PI * 0.56;
      this.bend = [0, 0, 1];
      const wob = (q2: number): number => 1 + 0.09 * Math.sin((q2 - a) * 5 + ph);
      this.spun([[0.02, -thick * 1.2], [r * 0.6, -thick * 0.62], [r, 0]], n(26, 6), { from, to, wob, kind: GILL, many: 26, col: () => [s[0] * 0.9, s[1] * 0.9, s[2] * 0.9], lit: (t) => { const k = 0.35 + 0.75 * t; return [l[0] * k, l[1] * k, l[2] * k]; } });
      this.spun([[r, 0], [r * 0.94, thick * 0.34], [r * 0.5, thick * 0.62], [0.02, thick * 0.9]], n(26, 6), { from, to, wob, kind: CAP, many: 5, col: (t) => { const k = 0.75 + 0.35 * Math.sin(t * 14); return [(0.20 + s[0] * 0.35) * k, (0.125 + s[1] * 0.35) * k, (0.075 + s[2] * 0.35) * k]; }, lit: (t) => { const k = 0.30 * (1 - t) ** 3; return [l[0] * k, l[1] * k, l[2] * k]; } });
    }
  }

  /** 1 on the ridges of a morel, 0 at the bottom of its pits. */
  private pit(u: number, v: number, ph: number): number {
    const row = Math.floor(v), x = u + (row & 1) * 0.5 + 0.10 * Math.sin(row * 2.1 + ph), dx = (x - Math.floor(x) - 0.5) * 1.05, dy = v - row - 0.5;
    const d = Math.hypot(dx, dy) + 0.05 * Math.sin(u * 7 + v * 5 + ph);
    return Math.min(1, Math.max(0, (d - 0.20) / 0.26)) ** 1.3;
  }

  private wart(a: number, r: number, y: number, s: number, tilt: number): void {
    const { pos, nrm, col, lit, pat, idx } = this.heap, first = pos.length / 3, [lx, lz, top] = this.bend, k = (y / top) ** 1.7, sides = this.fine ? 8 : 5;
    const c = new THREE.Vector3(this.base.x + Math.sin(a) * r + lx * k, this.base.y + y, this.base.z + Math.cos(a) * r + lz * k);
    const up = new THREE.Vector3(Math.sin(a) * Math.cos(tilt), Math.sin(tilt) * 0.9 + 0.1, Math.cos(a) * Math.cos(tilt)).normalize(), u = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), v = up.clone().cross(u), ph = this.rnd() * 6;
    const put = (p: THREE.Vector3, n: THREE.Vector3): void => { pos.push(p.x, p.y, p.z); nrm.push(n.x, n.y, n.z); col.push(0.74, 0.68, 0.55); lit.push(0, 0, 0); pat.push(WART, 3, 0.5); };
    put(c.clone().addScaledVector(up, s * 0.42), up);
    for (const [q, h] of [[0.68, 0.30], [1, -0.08]]) for (let i = 0; i < sides; i++) { const b = (i / sides) * Math.PI * 2 + ph, w = s * q * (0.82 + 0.26 * Math.sin(b * 3 + ph)), d = u.clone().multiplyScalar(Math.sin(b)).addScaledVector(v, Math.cos(b)); put(c.clone().addScaledVector(d, w).addScaledVector(up, s * h), d.clone().multiplyScalar(0.75).addScaledVector(up, 0.75).normalize()); }
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides, p = first + 1 + i, q = first + 1 + j; idx.push(first, p, q, p, p + sides, q + sides, p, q + sides, q); }
  }

  /** Turns what has been grown so far into meshes. */
  finish(): void {
    for (const [key, h] of this.heaps) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(h.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(h.nrm, 3));
      g.setAttribute('aCol', new THREE.Float32BufferAttribute(h.col, 3));
      g.setAttribute('aLit', new THREE.Float32BufferAttribute(h.lit, 3));
      g.setAttribute('aPat', new THREE.Float32BufferAttribute(h.pat, 3));
      g.setIndex(h.idx);
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, this.mat);
      mesh.name = 'Fungi';
      mesh.castShadow = key[0] === 'B';
      mesh.receiveShadow = false;
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
      this.meshes.push({ mesh, big: key[0] === 'B' });
    }
    this.heaps.clear();
  }
  /** The meshes round a place, to be mirrored in the lake. */
  near(z0: number, z1: number): THREE.Mesh[] {
    return this.meshes.filter(({ mesh, big }) => { const s = mesh.geometry.boundingSphere!; return big && s.center.z + s.radius > z0 && s.center.z - s.radius < z1; }).map((m) => m.mesh);
  }
  prepare(eye: THREE.Vector3): void {
    for (const { mesh, big } of this.meshes) { const s = mesh.geometry.boundingSphere!; mesh.visible = big || eye.distanceTo(s.center) - s.radius < (this.phone ? 30 : 58); }
  }
  dispose(): void {
    for (const { mesh } of this.meshes) mesh.geometry.dispose();
    this.mat.dispose();
  }
}

function fungusMaterial(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHollowTime = hollowLight.time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aCol; attribute vec3 aLit; attribute vec3 aPat; varying vec3 vSkin; varying vec3 vLit; varying vec3 vPat; varying vec3 vSpot; uniform float uHollowTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSkin = aCol; vPat = aPat; vSpot = position - vec3(${X.toFixed(1)}, 0.0, ${Z.toFixed(1)});
        // they breathe, very slowly
        vLit = aLit * (0.93 + 0.10 * sin(uHollowTime * 0.7 + floor(vSpot.x * 0.12) * 2.1 + floor(vSpot.z * 0.12) * 1.3));`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSkin; varying vec3 vLit; varying vec3 vPat; varying vec3 vSpot;
        float fuHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float fuNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(fuHash(i), fuHash(i + vec3(1,0,0)), f.x), mix(fuHash(i + vec3(0,1,0)), fuHash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(fuHash(i + vec3(0,0,1)), fuHash(i + vec3(1,0,1)), f.x), mix(fuHash(i + vec3(0,1,1)), fuHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
        float fuRough; vec3 fuLit; vec3 fuBend;`)
      .replace('#include <map_fragment>', `
        {
          float kind = floor(vPat.x + 0.5), px = max(length(fwidth(vSpot)), 1e-4), near = 1.0 - smoothstep(0.01, 0.10, px);
          float big = fuNoise(vSpot * 0.9), mid = fuNoise(vSpot * 3.1), small = fuNoise(vSpot * 11.0);
          vec3 c = vSkin; fuLit = vLit; fuBend = vec3(0.0); fuRough = 0.5;
          if (kind < 0.5) { // the skin of a cap: smooth, a little sticky, darker where it was knocked
            c *= 0.80 + 0.26 * big + 0.16 * mid; ${fine ? 'c *= mix(1.0, 0.86 + 0.28 * fuNoise(vec3(vPat.y * 22.0, vPat.z * 3.0, big * 2.0)), near);' : ''}
            fuRough = 0.28 + 0.30 * mid; fuBend = vec3(mid - 0.5, 0.0, small - 0.5) * ${fine ? '0.10' : '0.0'};
          } else if (kind < 1.5) { // a stem: fibres from bottom to top
            float fib = fuNoise(vec3(vPat.y * 5.0, vPat.z * 7.0, 3.0)) * 0.6 + fuNoise(vec3(vPat.y * 17.0, vPat.z * 16.0, 8.0)) * 0.4;
            c *= 0.66 + 0.62 * fib; fuRough = 0.86; fuBend = vec3(fib - 0.5, 0.0, 0.5 - fib) * ${fine ? '0.55' : '0.0'} * near;
          } else if (kind < 2.5) { // gills: thin walls with dark between them
            float g = abs(fract(vPat.y) - 0.5) * 2.0, seen = 1.0 - smoothstep(0.25, 1.1, fwidth(vPat.y)), wall = smoothstep(0.25, 0.75, g);
            c *= mix(0.72, mix(0.34, 1.12, wall), seen); fuLit *= mix(0.80, mix(0.40, 1.25, wall), seen); fuRough = 0.75;
            c *= 0.75 + 0.35 * vPat.z;
          } else if (kind < 3.5) { c *= 0.84 + 0.30 * small; fuRough = 0.90; fuBend = (vec3(small, mid, fuNoise(vSpot * 11.0 + 7.0)) - 0.5) * ${fine ? '0.7' : '0.0'} * near;
          } else if (kind < 4.5) { c *= 0.80 + 0.36 * small; fuRough = 0.82; fuBend = (vec3(small, mid, fuNoise(vSpot * 11.0 + 7.0)) - 0.5) * ${fine ? '0.5' : '0.0'} * near;
          } else { // a bell: thin, so that ribs show through and its edge is brightest
            float g = abs(fract(vPat.y) - 0.5) * 2.0, seen = 1.0 - smoothstep(0.25, 1.1, fwidth(vPat.y));
            float face = abs(dot(normalize(vNormal), normalize(vViewPosition))), edge = pow(1.0 - face, 2.0);
            fuLit *= mix(1.0, 0.62 + 0.75 * smoothstep(0.55, 0.95, g), seen * (1.0 - vPat.z * 0.6)) * (0.50 + 0.65 * edge) * (0.75 + 0.45 * mid);
            c *= 0.8 + 0.3 * mid; fuRough = 0.30;
          }
          diffuseColor.rgb = c;
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = fuRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(fuBend, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += fuLit * ${fine ? '1.0' : '1.35'};`);
  };
  mat.customProgramCacheKey = () => `pv-hollow-fungi-${fine ? 1 : 0}`;
  return mat;
}

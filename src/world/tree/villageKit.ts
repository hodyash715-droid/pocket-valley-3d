import * as THREE from 'three';
import { paint } from '../clockwork/kit';
import type { Tone } from '../desert/structures';
import { ball, cutout, GOLD, limb, oval, polar, ROPE, round, TAU } from '../park/kit';
import { seeded, V, type Look, type TownBuilder } from '../town/craft';
import { BOARDS, FLAME, GLASS, OAK, PLAIN } from '../town/surfaces';

/** What Acornwick is put together from: acorn shell, scaly cups, bark, moss, oak leaves, round doors and windows. */

export { ball, cutout, GOLD, limb, oval, paint, polar, ROPE, round, TAU };
export type { Tone };
export const dim = (c: Tone, k: number): Tone => [c[0] * k, c[1] * k, c[2] * k];
export const mix = (a: Tone, c: Tone, t: number): Tone => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t];
export const DARK: Look = { layer: PLAIN, tint: [0.020, 0.013, 0.008], rough: 0.95, weather: 0 };
export const BRASS: Look = { layer: PLAIN, tint: [0.74, 0.46, 0.13], rough: 0.30, weather: 0 };
export const COPPER: Look = { layer: PLAIN, tint: [0.66, 0.26, 0.12], rough: 0.30, weather: 0 };
export const IRON: Look = { layer: PLAIN, tint: [0.085, 0.082, 0.082], rough: 0.46, weather: 0 };
/** Chance of its own for a thing, from where it stands: the same one for its detailed and its simple version. */
export const own = (b: TownBuilder): (() => number) => { const p = b.world(V(0, 0, 0)), r = seeded((Math.abs(Math.round(p.x * 7.3) * 131 + Math.round(p.z * 5.7) * 17) % 90001) + 5); r(); r(); return r; };

/** What the photos look like on average, up close and in the plain look: a colour divided by it gives the tint. */
const MEAN: Record<number, [Tone, Tone]> = { [OAK]: [[0.140, 0.104, 0.063], [0.38, 0.25, 0.15]], [BOARDS]: [[0.130, 0.090, 0.055], [0.32, 0.21, 0.13]] };
const worn = (b: TownBuilder, layer: number, c: Tone, metres: number, rough: number, weather: number): Look => { const m = MEAN[layer][b.fine ? 0 : 1]; return { layer, metres, tint: [c[0] / m[0], c[1] / m[1], c[2] / m[2]], rough, weather }; };
/** Wood of a colour one wants, with the grain of oak in it. */
export const oaken = (b: TownBuilder, c: Tone, k = 1, weather = 0.08, rough = 0.85, metres = 1.7): Look => worn(b, OAK, dim(c, k), metres, rough, weather);
export const board = (b: TownBuilder, c: Tone, k = 1, weather = 0.06): Look => { const v = k * (0.84 + b.rnd() * 0.30); return worn(b, BOARDS, dim(c, v), 1.5, 0.8, weather); };
export const BARK: Tone = [0.225, 0.135, 0.066], HONEY: Tone = [0.42, 0.255, 0.105], PALE: Tone = [0.50, 0.36, 0.19];
export const bark = (b: TownBuilder, k = 1, weather = 0.3): Look => oaken(b, b.fine ? BARK : [0.285, 0.155, 0.066], k, weather, 0.98, 1.5);
export const honey = (b: TownBuilder, k = 1, weather = 0.06): Look => oaken(b, b.fine ? HONEY : [0.50, 0.285, 0.105], k * (0.88 + b.rnd() * 0.24), weather);

/**
 * A smooth skin over a grid like `b.skin`, with the grain running along its columns and a tone of its own at every point.
 * `half` instead of `tint`: one clear colour for each half of every face, for patterns.
 */
export function hide(b: TownBuilder, rows: THREE.Vector3[][], look: Look, tint?: (i: number, j: number, p: THREE.Vector3) => number | Tone, across = false, half?: (i: number, j: number, second: boolean) => Tone): void {
  const R = rows.length, C = rows[0].length, n = rows.map((r) => r.map(() => V(0, 0, 0))), e = V(0, 0, 0), f = V(0, 0, 0), t = look.tint ?? [1, 1, 1], m = look.metres ?? 1;
  for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++) { e.subVectors(rows[i + 1][j + 1], rows[i][j]); f.subVectors(rows[i][j + 1], rows[i + 1][j]); const x = e.clone().cross(f); n[i][j].add(x); n[i + 1][j].add(x); n[i][j + 1].add(x); n[i + 1][j + 1].add(x); }
  const mid = C >> 1, closed = rows[0][mid].distanceToSquared(rows[R - 1][mid]) < 1e-7;
  if (closed) for (let j = 0; j < C; j++) { n[0][j].add(n[R - 1][j]); n[R - 1][j].copy(n[0][j]); }
  const along = [0], round = [0], middle = R >> 1; for (let j = 1; j < C; j++) along.push(along[j - 1] + rows[middle][j].distanceTo(rows[middle][j - 1])); for (let i = 1; i < R; i++) round.push(round[i - 1] + rows[i][mid].distanceTo(rows[i - 1][mid]));
  const whole = closed ? (Math.max(1, Math.round(round[R - 1] / m)) * m) / (round[R - 1] || 1) : 1;
  const put = (i: number, j: number): void => { const k = tint?.(i, j, rows[i][j]) ?? 1; b.wear({ ...look, tint: typeof k === 'number' ? dim(t, k) : [t[0] * k[0], t[1] * k[1], t[2] * k[2]] }); const u = along[j], v = round[i] * whole; b.vertex(rows[i][j], n[i][j], across ? v : u, across ? u : v); };
  if (half) { for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++) for (const [second, face] of [[false, [[i, j], [i + 1, j], [i + 1, j + 1]]], [true, [[i, j], [i + 1, j + 1], [i, j + 1]]]] as const) { b.wear({ ...look, tint: half(i, j, second) }); for (const [q, w] of face) b.vertex(rows[q][w], n[q][w], along[w], round[q]); } return; }
  for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++) { put(i, j); put(i + 1, j); put(i + 1, j + 1); put(i, j); put(i + 1, j + 1); put(i, j + 1); }
}
/** A skin turned round the y axis: at(a, t) for angles all the way round and t from 0 (below) to 1. */
export function turned(b: TownBuilder, n: number, m: number, at: (a: number, t: number) => THREE.Vector3, look: Look, tint?: (a: number, t: number, p: THREE.Vector3) => number | Tone, across = false): void {
  hide(b, Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => at(((i % n) / n) * TAU, j / m))), look, tint ? (i, j, p) => tint(((i % n) / n) * TAU, j / m, p) : undefined, across);
}
/** Slow, irregular change round a circle, about -1 to 1. */
export const wavy = (a: number, k: number, ph = 0): number => (Math.sin(a * k + ph) + 0.7 * Math.sin(a * (k * 2 + 1) + ph * 2.3) + 0.5 * Math.sin(a * (k * 3 + 2) + ph * 3.1)) / 2.2;

// ------------------------------------------------------------------------------------------------
// Acorns
// ------------------------------------------------------------------------------------------------

/** The gloss of an acorn. */
export const nutShell = (b: TownBuilder, c: Tone, k = 1): Look => ({ layer: PLAIN, tint: dim([c[0] * 1.02, c[1] * 0.88, c[2] * 0.72], k * (b.fine ? 0.82 : 1)), rough: 0.505, weather: 0 });
/** Darker lines from top to bottom, as on every acorn; t from the point (0) to the cup (1). */
export const nutGrain = (a: number, t: number, ph = 0): number => (0.96 + 0.17 * wavy(a, 13, ph) + 0.10 * wavy(a, 4, ph + 1) + 0.11 * Math.sin(a * 37 + ph + 2.2 * Math.sin(t * 5 + a * 3))) * (1.06 - 0.42 * Math.max(0, t - 0.72) / 0.28 - 0.16 * Math.max(0, 0.2 - t) / 0.2);

/** Scales like those of an acorn's cup, over any round surface at(a, q) seen from outside: q runs from the rim (0) up to the stem (1). */
export function scales(b: TownBuilder, at: (a: number, q: number) => THREE.Vector3, rowsN: number, long: number, c: Tone, o: { from?: number; to?: number; lift?: number; weather?: number; wide?: number; moss?: number } = {}): void {
  const { from = 0, to = 0.96, lift = 0.30, weather = 0.12, wide = 1.2, moss = 0 } = o, e = 0.004;
  for (let k = 0; k < rowsN; k++) {
    const q = from + ((to - from) * k) / Math.max(1, rowsN - 1), R = Math.hypot(at(0, q).x - at(Math.PI, q).x, at(0, q).z - at(Math.PI, q).z) / 2, L = long * (0.55 + 0.45 * Math.min(1, R / Math.max(1e-3, Math.hypot(at(0, 0).x - at(Math.PI, 0).x, at(0, 0).z - at(Math.PI, 0).z) / 2))), n = Math.max(5, Math.round((TAU * R) / (L * 0.80))), w = ((TAU * R) / n) * 0.5 * wide;
    for (let i = 0; i < n; i++) {
      const a = ((i + (k % 2) / 2) / n) * TAU + (b.fine ? (b.rnd() - 0.5) * 0.10 * (TAU / n) : 0), p = at(a, q), u = at(a + e, q).sub(at(a - e, q)).normalize(), up = at(a, Math.min(1, q + e)).sub(at(a, Math.min(1, q + e) - 2 * e)).normalize(), nn = u.clone().cross(up).normalize();
      const l = L * (0.92 + b.rnd() * 0.16), v = 0.80 + b.rnd() * 0.34, P = (x: number, y: number, z: number): THREE.Vector3 => p.clone().addScaledVector(u, x * w).addScaledVector(up, y * l).addScaledVector(nn, z * l), hue = b.rnd(), green: Tone = hue < moss ? [0.50, 0.74, 0.30] : hue > 0.75 ? [1.10, 0.96, 0.84] : [1, 1, 1];
      const top = P(0, 0.62, 0.01), left = P(-1, 0.06, lift * 0.30), right = P(1, 0.06, lift * 0.30), tip = P(0, -0.56, lift * 1.02), mid = P(0, -0.02, lift * 0.98), base = dim(c, v * 0.30), edge = dim(c, v * 0.62), core = dim(c, v * 1.12), point = dim(c, v * 1.62);
      const put = (x: THREE.Vector3, m: THREE.Vector3, t: Tone): void => { b.wear(paintOn(b, [t[0] * green[0], t[1] * green[1], t[2] * green[2]], weather)); b.vertex(x, m, 0, 0); };
      if (!b.fine) { const m = nn; put(left, m, core); put(tip, m, point); put(right, m, core); put(left, m, core); put(right, m, core); put(top, m, base); continue; }
      const nl = nn.clone().addScaledVector(u, -0.65).normalize(), nr = nn.clone().addScaledVector(u, 0.65).normalize(), nt = nn.clone().addScaledVector(up, -0.35).normalize();
      for (const [x, m, t] of [[top, nl, base], [left, nl, edge], [mid, nn, core], [top, nr, base], [mid, nn, core], [right, nr, edge], [left, nl, edge], [tip, nt, point], [mid, nn, core], [mid, nn, core], [tip, nt, point], [right, nr, edge]] as const) put(x, m, t);
      // its own shade below
      const dark = dim(c, 0.20), dn = up.clone().negate(), l0 = P(-0.86, 0.08, 0.0), r0 = P(0.86, 0.08, 0.0); for (const x of [left, l0, tip, tip, r0, right]) put(x, dn, dark);
    }
  }
}
const paintOn = (_b: TownBuilder, t: Tone, weather: number): Look => ({ layer: PLAIN, tint: t, rough: 0.82, weather });

/** Half a cup turned over: rim of radius R at y0, top at y1. Its surface for whatever sits on it. */
export const cupAt = (R: number, y0: number, y1: number) => (a: number, q: number): THREE.Vector3 => polar(a, Math.max(0.001, R * Math.cos(q * Math.PI * 0.5) ** 0.86), y0 + (y1 - y0) * Math.sin(q * Math.PI * 0.5));
export const CUP: Tone = [0.27, 0.165, 0.080];
/** A whole acorn cup, its opening down: scales, a thick rim, a stem on top (if `stem` > 0) and darkness inside. */
export function cup(b: TownBuilder, R: number, y0: number, y1: number, c: Tone, o: { rows?: number; stem?: number; moss?: number; inner?: number; weather?: number } = {}): void {
  const { rows = b.fine ? 12 : 6, stem = 0.12 * R, moss = 0, inner = 0.84, weather = 0.12 } = o, at = cupAt(R, y0, y1), n = b.fine ? 44 : 16, lip = R * 0.075;
  turned(b, n, b.fine ? 10 : 5, (a, t) => at(a, t).multiplyScalar(1), { layer: PLAIN, tint: dim(c, b.fine ? 0.34 : 0.62), rough: 0.95, weather });
  // the rim rolls over and in
  b.wear({ layer: PLAIN, tint: dim(c, 0.9), rough: 0.9, weather: 0 }).lathe(0, 0, [[R * inner, y0 + lip * 0.6], [R * inner, y0 - lip * 0.6], [R * 0.93, y0 - lip * 1.3], [R * 0.995, y0 - lip * 0.6], [R, y0]], n);
  b.wear(DARK).lathe(0, 0, [[0.001, y0 + lip * 0.9], [R * inner, y0 + lip * 0.7]], n);
  scales(b, at, rows, ((TAU * R) / 4 / rows) * 1.62, c, { moss, weather, from: 0.02 });
  if (stem > 0) { const s = stem; b.wear(oaken(b, dim(c, 1.15), 1, weather)); limb(b, [[0, y1 - s * 0.8, 0, s * 1.25], [0, y1 + s * 0.4, 0, s * 0.72], [s * 0.5, y1 + s * 2.2, 0.1 * s, s * 0.60], [s * 1.7, y1 + s * 3.8, 0.2 * s, s * 0.66], [s * 1.95, y1 + s * 4.1, 0.2 * s, s * 0.35]], 9, 3); }
}

// ------------------------------------------------------------------------------------------------
// Leaves and moss
// ------------------------------------------------------------------------------------------------

export const GREENS: readonly Tone[] = [[0.105, 0.175, 0.030], [0.150, 0.205, 0.034], [0.215, 0.225, 0.036], [0.300, 0.235, 0.040]];
/** The outline of an oak leaf, one half of it: along, across. */
const LOBES: readonly (readonly [number, number])[] = [[0.0, 0.03], [0.24, 0.20], [0.34, 0.11], [0.48, 0.32], [0.59, 0.17], [0.72, 0.33], [0.84, 0.16], [1.0, 0.0]];
/** An oak leaf from its stalk at p towards `d`, its upper side to `n`; it bends down a little. */
export function oakLeaf(b: TownBuilder, p: THREE.Vector3, d: THREE.Vector3, n: THREE.Vector3, size: number, c: Tone, sway = 0.02, detail = b.fine): void {
  const s = d.clone().cross(n).normalize(), ph = b.rnd() * 6, at = (x: number, y: number): THREE.Vector3 => p.clone().addScaledVector(d, x * size).addScaledVector(s, y * size).addScaledVector(n, (Math.abs(y) * 0.35 - 0.24 * x * x) * size);
  const put = (q: THREE.Vector3, e: number, k: number): void => b.softVertex(q, n.clone().addScaledVector(s, e * 0.3), 0, 0, dim(c, k), sway * (0.3 + k * 0.5), 0, ph, 1);
  if (!detail) { for (const e of [-1, 1]) { put(at(0, 0), e, 0.8); put(at(0.62, e * 0.36), e, 1.05); put(at(1, 0), e, 1.1); } return; }
  for (const e of [-1, 1]) for (let i = 0; i + 1 < LOBES.length; i++) { const [x, y] = LOBES[i], [u, v] = LOBES[i + 1]; put(at(x * 0.96, 0), e, 0.76); put(at(x, e * y), e, 0.98); put(at(u, e * v), e, 1.08); if (i + 2 < LOBES.length) { put(at(x * 0.96, 0), e, 0.76); put(at(u, e * v), e, 1.08); put(at(u * 0.96, 0), e, 0.80); } }
}
/** Blades of moss on whatever `at` gives: a place and the way up there. */
export function moss(b: TownBuilder, many: number, at: () => [THREE.Vector3, THREE.Vector3], k = 1): void {
  const r = b.rnd, n = b.fine ? many : Math.round(many * 0.10);
  for (let i = 0; i < n; i++) {
    const [p, up] = at(), g = 0.7 + r() * 0.7, h = (0.035 + r() * 0.07) * k * (b.fine ? 1 : 1.6), a = r() * TAU, side = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar((b.fine ? 0.013 : 0.07) * Math.max(1, k * 0.8)), ph = r() * 6, c: Tone = r() < 0.25 ? [0.19 * g, 0.19 * g, 0.040 * g] : [0.075 * g, 0.135 * g, 0.030 * g], tip = p.clone().addScaledVector(up, h).add(V((r() - 0.5) * 0.06 * k, 0, (r() - 0.5) * 0.06 * k));
    b.softVertex(p.clone().sub(side), up, 0, 0, dim(c, 0.5), 0, 0, ph, 1); b.softVertex(p.clone().add(side), up, 0, 0, dim(c, 0.5), 0, 0, ph, 1); b.softVertex(tip, up, 0, 0, c, 0, 0, ph, 1);
  }
}
/** A cushion of moss at the origin, `s` across. */
export function cushion(b: TownBuilder, s: number, tall = 0.45): void {
  const dome = (a: number, q: number): [THREE.Vector3, THREE.Vector3] => { const R = s * (1 + 0.12 * Math.sin(a * 3 + s * 9)); return [polar(a, R * Math.sin(q), s * tall * Math.cos(q)), V(Math.sin(a) * Math.sin(q) * tall, Math.cos(q), Math.cos(a) * Math.sin(q) * tall).normalize()]; };
  turned(b, b.fine ? 14 : 6, b.fine ? 5 : 2, (a, t) => dome(a, Math.max(0.001, (1 - t) * 1.62))[0], paint(b.fine ? [0.085, 0.120, 0.026] : [0.17, 0.25, 0.06], 1)); moss(b, 200 * Math.min(2, s * 3), () => dome(b.rnd() * TAU, Math.acos(b.rnd())), 0.9);
}
/** A little toadstool: cap to the light, foot on the ground. */
export function toadstool(b: TownBuilder, h: number, c: Tone, dots = true): void {
  const R = h * 0.52, lean = (b.rnd() - 0.5) * h * 0.2; b.wear(paint([0.60, 0.50, 0.36], 0.8)); limb(b, [[0, -0.02, 0, h * 0.13], [lean * 0.4, h * 0.4, 0, h * 0.09], [lean, h * 0.8, 0, h * 0.075]], 8, 2);
  b.moved(lean, 0, 0, b.rnd() * 6, () => {
    b.wear(paint(c, 0.52)).lathe(0, 0, [[R, h * 0.70], [R * 0.96, h * 0.80], [R * 0.72, h * 0.95], [R * 0.36, h * 1.03], [0.001, h * 1.05]], 14); b.wear(paint([0.50, 0.38, 0.24], 0.9)).lathe(0, 0, [[h * 0.07, h * 0.80], [R * 0.6, h * 0.74], [R, h * 0.70]], 14);
    if (dots && b.fine) { b.wear(paint([0.70, 0.62, 0.48], 0.9)); for (let i = 0; i < 8; i++) { const a = i * 2.4, t = 0.25 + 0.6 * ((i * 0.37) % 1), y = h * (1.045 - 0.26 * t ** 2.4), q = R * t; b.lathe(Math.sin(a) * q, Math.cos(a) * q, [[h * 0.055, y - 0.004], [h * 0.04, y + h * 0.028], [0.001, y + h * 0.036]], 6); } }
  });
}

// ------------------------------------------------------------------------------------------------
// Doors and windows (on a wall that looks to +z)
// ------------------------------------------------------------------------------------------------

const P2 = (a: number, q: number, z: number): THREE.Vector3 => V(Math.sin(a) * q, Math.cos(a) * q, z);
/** A flat disc that looks to +z; `unit` = its photo runs from 0 to 1. */
export function disc(b: TownBuilder, r: number, z: number, look: Look, unit = false, sides = 24): void {
  const n = b.fine ? sides : Math.max(8, sides >> 1), out = V(0, 0, 1); b.wear(look);
  const put = (x: number, y: number): void => b.vertex(V(x, y, z), out, unit ? x / r / 2 + 0.5 : x, unit ? y / r / 2 + 0.5 : y);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = ((i + 1) / n) * TAU; put(0, 0); put(Math.sin(c) * r, Math.cos(c) * r); put(Math.sin(a) * r, Math.cos(a) * r); }
}
/** A ring of a bent branch round a circle of radius r, `t` thick, not quite even. */
export function hoop(b: TownBuilder, r: number, t: number, look: Look, z = 0, flat = 1): void {
  const n = b.fine ? (r > 0.7 ? 32 : 20) : 12, m = b.fine ? (r > 0.7 ? 8 : 6) : 4, ph = b.rnd() * 6;
  hide(b, Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_v, j) => { const a = ((j % n) / n) * TAU, w = t * (1 + 0.13 * wavy(a, 3, ph)), e = ((i % m) / m) * TAU; return P2(a, r + t * 0.5 + Math.cos(e) * w * 0.62, z + Math.sin(e) * w * 0.7 * flat); })), look, (i, j) => 0.86 + 0.16 * Math.sin(i * 2.1 + j * 0.7) + (i % 2 ? 0.05 : -0.05));
}
/** A round door of boards in a frame of a bent branch: foot at y = 0. A brass knob in the middle, iron straps that end in leaves. */
export function nutDoor(b: TownBuilder, r: number, c: Tone, frame: Look = bark(b, 1.5, 0.06), pane = false): void {
  b.moved(0, r + r * 0.10, 0, 0, () => {
    const n = b.fine ? 9 : 1, y = (x: number): number => Math.sqrt(Math.max(0, r * r - x * x));
    if (b.fine) { disc(b, r, 0, DARK); for (let i = 0; i < n; i++) { const gap = r * 0.008, x0 = -r + (2 * r * i) / n + gap, x1 = -r + (2 * r * (i + 1)) / n - gap, k = 0.02 * r * (i % 2); b.wear(board(b, c, 1)); for (let s = 0; s < 3; s++) { const u = x0 + ((x1 - x0) * s) / 3, w = x0 + ((x1 - x0) * (s + 1)) / 3; b.quad(V(u, -y(u), 0.03 + k), V(w, -y(w), 0.03 + k), V(w, y(w), 0.03 + k), V(u, y(u), 0.03 + k), u, -y(u)); } } }
    else disc(b, r, 0.03, paint(dim(c, 1.15), 0.7));
    hoop(b, r, r * 0.20, frame, 0.02);
    b.wear(IRON); for (const e of [-0.44, 0.44]) { const w = y(e * r); b.box(-w * 0.20, e * r, 0.052 + r * 0.02, w * 1.50, r * 0.085, 0.03, 'z'); if (b.fine) { cutout(b, oval(w * 0.60, e * r, r * 0.13, r * 0.085, 10), w * 0.60, e * r, 0.04, 0.068 + r * 0.02, IRON); for (let i = 0; i < 4; i++) { const x = -w * 0.8 + i * w * 0.38; b.box(x, e * r, 0.070 + r * 0.02, r * 0.045, r * 0.045, 0.016, 'z'); } } }
    b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0, 0.04), () => { b.wear(BRASS).lathe(0, 0, [[r * 0.17, 0], [r * 0.17, r * 0.03], [r * 0.06, r * 0.06], [r * 0.055, r * 0.12], [r * 0.11, r * 0.17], [r * 0.12, r * 0.23], [r * 0.07, r * 0.29], [0.001, r * 0.30]], 14); });
    if (pane) b.moved(0, r * 0.62, 0.05, 0, () => glass(b, r * 0.20, 0.9));
  });
}
/** Glass with lamplight behind it, r in radius. */
export function glass(b: TownBuilder, r: number, lit: number): void {
  disc(b, r, 0.012, { layer: GLASS, metres: 0.3 + b.rnd() * 6, tint: [lit, lit, lit], weather: 0 }, true, 20);
  if (lit > 0.2) b.panes.push({ at: b.world(V(0, 0, 0.15)), before: b.world(V(0, 0, 1.15)), lit: lit * Math.min(1.5, r * r * 6) });
}
/** A round window; `curtain` = two halves of something knitted, in stripes. */
export function nutWindow(b: TownBuilder, r: number, frame: Look, o: { curtain?: readonly Tone[]; sill?: boolean; lit?: number } = {}): void {
  glass(b, r, o.lit ?? 0.75 + b.rnd() * 0.4); hoop(b, r * 0.98, r * 0.26, frame, 0.03);
  b.wear(oaken(b, PALE, 0.8)); b.box(0, 0, 0.035, r * 1.96, r * 0.085, 0.045, 'z').box(0, 0, 0.040, r * 0.085, r * 1.96, 0.045, 'z');
  if (o.curtain) for (const s of [-1, 1]) {
    // gathered to the sides: wide at the top, tied back in the middle
    const m = b.fine ? 9 : 3, k = b.fine ? 6 : 2, cs = o.curtain, w = (t: number): number => (t < 0.55 ? 0.62 - 0.42 * (t / 0.55) ** 0.8 : 0.20 + 0.20 * ((t - 0.55) / 0.45));
    for (let j = 0; j < m; j++) { b.wear(paint(dim(cs[j % cs.length], b.fine ? 0.85 + 0.3 * (j % 2) : 1.1), 0.97)); const row = (t: number): THREE.Vector3[] => { const yy = r * (0.94 - 1.86 * t), lim = Math.sqrt(Math.max(0, r * r * 0.97 - yy * yy)); return Array.from({ length: k + 1 }, (_, i) => { const x = lim - (i / k) * Math.min(lim * 2, w(t) * r * 1.5); return V(s * x, yy, 0.022 + 0.014 * (i % 2)); }); }; const A = row(j / m), B = row((j + 1) / m); for (let i = 0; i < k; i++) { if (s > 0) b.quad(B[i + 1], B[i], A[i], A[i + 1]); else b.quad(B[i], B[i + 1], A[i + 1], A[i]); } }
  }
  if (o.sill) { b.wear(honey(b)).box(0, -r * 1.24, 0.12, r * 1.9, 0.06, 0.26); }
}
/** Puts something on a round wall: at angle a and height y of a body whose radius at height y is `rad(y)`; it leans with the wall. */
export function onWall(b: TownBuilder, rad: (y: number) => number, a: number, y: number, fn: () => void, out = 0, upright = false): void {
  const e = 0.05, rise = upright ? 0 : (rad(y + e) - rad(y - e)) / (2 * e), n = V(Math.sin(a), -rise, Math.cos(a)).normalize(), x = V(Math.cos(a), 0, -Math.sin(a)), up = n.clone().cross(x);
  b.within(new THREE.Matrix4().makeBasis(x, up, n).setPosition(polar(a, rad(y), y).addScaledVector(n, out)), fn);
}
export const flame = (k = 1): Look => ({ layer: FLAME, tint: [1.0 * k, 0.60 * k, 0.22 * k], weather: 0 });
/** Bunches of dried leaves and flowers, hung up by their stalks. */
export function herbs(b: TownBuilder, long: number, c: Tone, bloom?: Tone): void {
  b.wear(ROPE).pole(V(0, 0.10, 0), V(0, -0.04, 0), 0.012, 0.012, 4, false); const n = b.fine ? 13 : 4;
  for (let i = 0; i < n; i++) { const a = i * 2.4, q = 0.10 * Math.sqrt((i + 0.3) / n) * (long / 0.4), tip = V(Math.sin(a) * q * 1.6, -long * (0.75 + b.rnd() * 0.3), Math.cos(a) * q * 1.6), d = tip.clone().normalize(), m = V(Math.sin(a), 0.2, Math.cos(a)).normalize(); for (let k = 1; k < (b.fine ? 5 : 2); k++) b.leaf(tip.clone().multiplyScalar(0.25 + k * 0.17), m, long * (b.fine ? 0.20 : 0.5), dim(c, 0.7 + b.rnd() * 0.6)); if (bloom) for (let k = 0; k < (b.fine ? 3 : 1); k++) b.leaf(tip.clone().addScaledVector(d, k * 0.02), m, long * (b.fine ? 0.13 : 0.3), dim(bloom, 0.8 + b.rnd() * 0.4)); }
}

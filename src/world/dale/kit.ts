import * as THREE from 'three';
import { paint } from '../clockwork/kit';
import type { Tone } from '../desert/structures';
import { ball, cutout, GOLD, limb, oval, polar, ROPE, round, star, TAU } from '../park/kit';
import { V, type Look, type TownBuilder } from '../town/craft';
import { OAK, OPAL, PLAIN, PLASTER } from '../town/surfaces';

/** What everything in Yesterdale is put together from: old bone, eggshell, knitting, amber and ferns. */

export { ball, cutout, GOLD, limb, oval, paint, polar, ROPE, round, star, TAU };
export const dim = (c: Tone, k: number): Tone => [c[0] * k, c[1] * k, c[2] * k];
/** Bone that has lain in the open for a very long time. */
export const bone = (k = 1, weather = 0.16): Look => ({ layer: PLASTER, metres: 2.8, tint: [1.09 * k, 0.94 * k, 0.81 * k], rough: 0.66, weather });
export const shell = (c: Tone, k = 1, weather = 0.05): Look => ({ layer: PLASTER, metres: 4.5, tint: [(c[0] * k) / 0.72, (c[1] * k) / 0.68, (c[2] * k) / 0.60], rough: 0.46, weather });
export const wood = (k = 1): Look => ({ layer: OAK, metres: 1.8, tint: [0.80 * k, 0.66 * k, 0.50 * k], weather: 0.25 });
export const DARK: Look = { layer: PLAIN, tint: [0.018, 0.014, 0.011], rough: 0.95, weather: 0 };
/** Resin of old trees: honey by day, and a lamp by night. */
export const AMBER: Look = { layer: OPAL, tint: [0.98, 0.46, 0.07], rough: 0.95, weather: 0 };
export const YARN: readonly Tone[] = [[0.50, 0.045, 0.040], [0.66, 0.58, 0.42], [0.60, 0.33, 0.045], [0.030, 0.23, 0.22], [0.36, 0.09, 0.20]];
const FERN: Tone = [0.072, 0.190, 0.038];
export const green = (b: TownBuilder, k = 1): Tone => { const g = k * (0.78 + b.rnd() * 0.5), y = 0.85 + b.rnd() * 0.5; return b.fine ? [FERN[0] * g * y, FERN[1] * g, FERN[2] * g] : [0.150 * g * y, 0.340 * g, 0.080 * g]; };

/** One frond: from `from`, setting out in `dir`, `long` metres of it, rising by `up` and falling over by `droop`. */
export function frond(b: TownBuilder, from: THREE.Vector3, a: number, long: number, up: number, droop: number, wide: number, c: Tone, seg = b.fine ? 24 : 5): void {
  const d = V(Math.sin(a), 0, Math.cos(a)), side = V(d.z, 0, -d.x), ph = b.rnd() * 6, at = (t: number): THREE.Vector3 => from.clone().addScaledVector(d, long * (t - 0.12 * t * t * droop)).add(V(0, long * (up * t - droop * t * t), 0));
  const width = (t: number): number => long * wide * Math.min(1, t * 5 + 0.22) * (1 - t) ** 0.62, tone = (t: number, k: number): Tone => { const hot = 0.85 + 0.55 * t; return [c[0] * hot * (0.8 + 0.65 * k), c[1] * hot * (0.8 + 0.45 * k), c[2] * hot * (0.8 + 0.3 * k)]; };
  if (!b.fine) {
    // from afar one leaf with a toothed edge: its two halves hang down a little from the rib
    for (let i = 0; i < seg; i++) {
      const t = i / seg, u = (i + 1) / seg, p = at(t), q = at(u), sway = 0.014 * t * long, n0 = V(0, 1, 0).addScaledVector(d, 2 * droop * t - up).normalize();
      for (const e of [-1, 1]) {
        const nn = n0.clone().addScaledVector(side, e * 0.3).normalize(), out = (x: number, k: number, on: number): THREE.Vector3 => { const w = width(x) * k; return at(Math.min(1, x + on)).addScaledVector(side, e * w).add(V(0, -w * 0.30, 0)); };
        const a0 = out(t, i ? 0.62 : 0.5, 0), tip = out(t + 0.55 / seg, 1.12, 0.30 / seg), a1 = i === seg - 1 ? q : out(u, 0.62, 0);
        for (const [v, k] of [[p, 0], [q, 0], [a1, 0.6], [p, 0], [a1, 0.6], [a0, 0.6], [a0, 0.6], [a1, 0.6], [tip, 1]] as const) b.softVertex(v, nn, 0, 0, tone(t, k), sway, 0, ph, 1);
      }
    }
    return;
  }
  for (let i = 0; i < seg; i++) {
    const t = (i + 0.4) / seg, p = at(t), w = width(t), n = V(0, 1, 0).addScaledVector(d, 2 * droop * t - up).normalize(), along = d.clone().addScaledVector(n, -d.dot(n)).normalize(), half = Math.min(0.62 * long / seg, w * 0.2), base = tone(t, 0), mid = tone(t, 0.5), far = tone(t, 1), sway = 0.014 * t * long;
    for (const e of [-1, 1]) {
      // a leaflet like a willow leaf: thin where it sits, broadest near the middle, bent down at the tip
      const nn = n.clone().addScaledVector(side, e * 0.25).normalize(), tip = p.clone().addScaledVector(side, e * w).addScaledVector(along, w * 0.42).add(V(0, -w * 0.26, 0)), belly = p.clone().lerp(tip, 0.42).add(V(0, w * 0.05, 0)), m0 = belly.clone().addScaledVector(along, -half), m1 = belly.clone().addScaledVector(along, half);
      for (const [v, k] of [[p, base], [m1, mid], [m0, mid], [m0, mid], [m1, mid], [tip, far]] as const) b.softVertex(v, nn, 0, 0, k, sway, 0, ph, 1);
    }
  }
  b.wear(paint([0.050, 0.075, 0.018], 0.8)); for (let i = 0; i < 5; i++) b.pole(at(i / 6), at((i + 1) / 6), 0.028 * long * 0.3 * (1 - i / 7), 0.028 * long * 0.3 * (1 - (i + 1) / 7), 4, false);
}
/** A frond that has not unrolled yet. */
export function crosier(b: TownBuilder, x: number, z: number, y: number, h: number, a: number): void {
  const n = b.fine ? 20 : 8, r = h * 0.13, nodes: [number, number, number, number][] = [[x, y, z, h * 0.040], [x, y + h * 0.55, z, h * 0.034]];
  for (let i = 0; i <= n; i++) { const t = i / n, q = r * (1 - 0.86 * t), k = t * TAU * 1.6, u = r - Math.cos(k) * q, v = Math.sin(k) * q; nodes.push([x + Math.sin(a) * u, y + h * 0.80 + v, z + Math.cos(a) * u, h * 0.034 * (1 - 0.6 * t)]); }
  b.wear(paint(b.fine ? [0.12, 0.20, 0.045] : [0.24, 0.38, 0.10], 0.7)); limb(b, nodes, 6, 1);
}
/** A tree fern: a rough trunk, a crown of fronds and what is still rolled up in the middle. */
export function treeFern(b: TownBuilder, h: number): void {
  const r = b.rnd, la = r() * TAU, lean = 0.05 + r() * 0.09, w = 0.15 + h * 0.018, n = b.fine ? 15 : 5, line = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return V(Math.sin(la) * lean * h * t * t, -0.3 + (h * 0.72 + 0.3) * t, Math.cos(la) * lean * h * t * t); }), top = line[n];
  b.wear({ layer: OAK, metres: 0.9, tint: [0.56, 0.42, 0.30], weather: 0.35 });
  { const rows = line.flatMap((p, i) => (i < n && b.fine ? [p, p.clone().lerp(line[i + 1], 0.5)] : [p])), m = rows.length - 1; limb(b, rows.map((p, i) => [p.x, p.y, p.z, w * (1.55 - 0.75 * Math.min(1, (i / m) * 3) + 0.18 * (i / m)) * (b.fine ? 1 + 0.10 * (i % 2) : 1)] as [number, number, number, number]), 9, 1); }
  // stumps of old fronds
  if (b.fine) for (let k = 0; k < 26; k++) { const t = 0.35 + 0.63 * r(), i = Math.min(n - 1, Math.floor(t * n)), p = line[i].clone().lerp(line[i + 1], t * n - i), a = k * 2.4; b.wear(paint([0.10, 0.062, 0.034], 0.95)).pole(p.clone().add(polar(a, w * 0.8, 0)), p.clone().add(polar(a, w * 1.7, 0.16)), 0.035, 0.018, 4, false); }
  const count = b.fine ? 15 : 10, long = h * 0.40 + 0.5;
  for (let k = 0; k < count; k++) { const a = k * 2.4 + r() * 0.4, old = k / count; frond(b, top.clone().add(polar(a, w * 0.5, 0)), a, long * (0.85 + r() * 0.3), 0.72 - old * 0.62, 0.66 + r() * 0.16 - old * 0.16, 0.19, green(b, 1.12 - old * 0.34)); }
  // last year's, brown and hanging
  if (b.fine) for (let k = 0; k < 4; k++) { const a = r() * TAU; frond(b, top.clone().add(polar(a, w * 0.6, -0.1)), a, long * 0.66, -0.35, 0.85, 0.13, [0.15, 0.085, 0.030], 13); }
  for (let k = 0; k < (b.fine ? 3 : 1); k++) crosier(b, top.x + Math.sin(k * 2.1) * w * 0.3, top.z + Math.cos(k * 2.1) * w * 0.3, top.y - 0.05, h * 0.15 + 0.3, k * 2.1 + 1);
}
/** Ferns on the ground, knee-high to head-high. */
export function groundFern(b: TownBuilder, s: number): void {
  const n = b.fine ? 11 : 6, a0 = b.rnd() * 6;
  for (let k = 0; k < n; k++) frond(b, V(0, 0.02, 0), a0 + k * 2.4, s * (0.8 + b.rnd() * 0.4), 0.95 - (k / n) * 0.35, 0.80, 0.17, green(b, 0.95), b.fine ? 17 : 4);
  if (b.fine && b.rnd() < 0.6) for (let k = 0; k < 2; k++) crosier(b, 0.05 * k, 0.06, 0, s * 0.55, a0 + k * 3);
}
/** Horsetails: hollow rods in pieces, with a crown of needles at every joint. */
export function horsetails(b: TownBuilder, s: number): void {
  const r = b.rnd, n = b.fine ? 7 : 4;
  for (let k = 0; k < n; k++) {
    const a = k * 2.4, q = 0.12 + 0.13 * k * s * 0.35, x = Math.sin(a) * q, z = Math.cos(a) * q, h = s * (0.6 + r() * 0.6), lean = (r() - 0.5) * 0.24, m = Math.max(4, Math.round(h / 0.42)), w = 0.045 + 0.014 * s, at = (t: number): THREE.Vector3 => V(x + lean * h * t * t, h * t, z);
    b.wear(paint(b.fine ? [0.085, 0.175, 0.075] : [0.18, 0.34, 0.15], 0.6)); limb(b, Array.from({ length: m + 1 }, (_, i) => { const p = at(i / m); return [p.x, p.y, p.z, w * (1 - 0.72 * (i / m))] as [number, number, number, number]; }), 6, 1);
    for (let i = 1; i < m; i++) { const p = at(i / m), c = green(b, 1.05), long = 0.42 * (1 - (i / m) * 0.75) * (0.7 + s * 0.12); if (b.fine) b.wear(paint([0.04, 0.045, 0.025], 0.8)).lathe(p.x, p.z, [[w * 1.05, p.y - 0.02], [w * 1.12, p.y + 0.03]], 6); for (let j = 0; j < (b.fine ? 11 : 5); j++) { const e = (j / (b.fine ? 11 : 5)) * TAU + i, tip = p.clone().add(polar(e, long, long * 0.45)), sd = polar(e + 1.57, b.fine ? 0.014 : 0.05, 0); for (const v of [p.clone().sub(sd), p.clone().add(sd), tip]) b.softVertex(v, V(Math.sin(e) * 0.5, 0.8, Math.cos(e) * 0.5), 0, 0, c, 0.02, 0, k, 1); } }
  }
}
/** A cycad: a scaly ball of a trunk, stiff fronds, and a cone as bright as a carrot. */
export function cycad(b: TownBuilder, s: number): void {
  const r = b.rnd, h = 0.7 * s;
  b.wear({ layer: OAK, metres: 0.8, tint: [0.72, 0.54, 0.38], weather: 0.25 }).lathe(0, 0, [[0.30 * s, -0.1], [0.36 * s, h * 0.3], [0.33 * s, h * 0.75], [0.16 * s, h], [0.001, h * 1.05]], 12);
  if (b.fine) for (let k = 0; k < 60; k++) { const a = k * 2.4, y = (k / 60) * h * 0.95, q = (0.30 + 0.07 * Math.sin((y / h) * 3)) * s; b.wear(paint(dim([0.17, 0.105, 0.055], 0.7 + r() * 0.6), 0.95)).pole(polar(a, q * 0.92, y), polar(a, q * 1.18, y + 0.07 * s), 0.05 * s, 0.014, 4, false); }
  for (let k = 0; k < (b.fine ? 20 : 9); k++) { const a = k * 2.4; frond(b, polar(a, 0.10 * s, h * 0.98), a, s * (1.25 + r() * 0.3), 1.05 - (k / 20) * 0.85, 0.62, 0.10, dim(green(b), 0.8), b.fine ? 21 : 4); }
  b.wear(paint(b.fine ? [0.55, 0.20, 0.03] : [0.75, 0.32, 0.07], 0.6)).lathe(0, 0, Array.from({ length: b.fine ? 13 : 5 }, (_, i) => { const t = i / (b.fine ? 12 : 4); return [Math.max(0.002, 0.11 * s * Math.sin(Math.PI * (0.18 + 0.80 * t)) * (b.fine && i % 2 ? 0.86 : 1)), h + 0.42 * s * t] as [number, number]; }), 9);
}

/** A limb like `limb`, for one that runs across the view or all the way round a bend: it takes its bearings from above. */
export function archLimb(b: TownBuilder, nodes: readonly (readonly [number, number, number, number])[], sides = 12, steps = 4, flat = 1): void {
  const curve = new THREE.CatmullRomCurve3(nodes.map(([x, y, z]) => V(x, y, z)), false, 'centripetal'), n = (nodes.length - 1) * (b.fine ? steps : 1), m = b.fine ? sides : Math.max(6, sides >> 1), rows: THREE.Vector3[][] = Array.from({ length: m + 1 }, () => []);
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = curve.getPoint(t), ahead = curve.getTangent(t), k = t * (nodes.length - 1), j = Math.min(nodes.length - 2, Math.floor(k)), e = k - j, r = nodes[j][3] + (nodes[j + 1][3] - nodes[j][3]) * e * e * (3 - 2 * e);
    const up = V(0, 1, 0).addScaledVector(ahead, -ahead.y).normalize(), out = up.clone().cross(ahead).negate();
    for (let q = 0; q <= m; q++) { const a = -(q / m) * TAU; rows[q].push(p.clone().addScaledVector(out, Math.cos(a) * r * flat).addScaledVector(up, Math.sin(a) * r)); }
  }
  b.skin(rows);
}
/** A long bone from a to c with a knuckle at either end. */
export function longBone(b: TownBuilder, a: THREE.Vector3, c: THREE.Vector3, r: number, k = 1): void {
  const at = (t: number, q: number): [number, number, number, number] => { const p = a.clone().lerp(c, t); return [p.x, p.y, p.z, q]; };
  b.wear(bone(k)); limb(b, [at(-0.04, r * 0.5), at(0.03, r * 1.5), at(0.16, r * 1.05), at(0.5, r * 0.78), at(0.84, r * 1.0), at(0.97, r * 1.45), at(1.04, r * 0.5)], 10, 3);
  for (const t of [0.0, 1.0]) for (const s of [-1, 1]) { const p = a.clone().lerp(c, t); ball(b, p.x + s * r * 0.75, p.y, p.z, r * 1.05, 10); }
}
/** A vertebra of `s` metres, its hole along z, middle of its body at the origin; `spine` = how far its blade stands up, `wing` = how far its sides reach. */
export function vertebra(b: TownBuilder, s: number, spine = 1.5, wing = 1.1, k = 1): void {
  b.wear(bone(k));
  b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2), () => b.lathe(0, 0, [[0.001, -0.47 * s], [0.40 * s, -0.47 * s], [0.44 * s, -0.40 * s], [0.31 * s, -0.12 * s], [0.31 * s, 0.12 * s], [0.44 * s, 0.40 * s], [0.40 * s, 0.47 * s], [0.001, 0.47 * s]], 14));
  if (spine > 0) limb(b, [[0, 0.18 * s, 0.05 * s, 0.24 * s], [0, 0.55 * s, 0.10 * s, 0.17 * s], [0, (0.45 + spine * 0.6) * s, 0.20 * s, 0.15 * s], [0, (0.45 + spine) * s, 0.32 * s, 0.19 * s], [0, (0.50 + spine) * s, 0.34 * s, 0.08 * s]], 8, 2, 0.55);
  for (const e of [-1, 1]) if (wing > 0) limb(b, [[e * 0.2 * s, 0.22 * s, 0, 0.17 * s], [e * 0.6 * s, 0.34 * s, 0.06 * s, 0.13 * s], [e * wing * s, 0.42 * s, 0.14 * s, 0.13 * s], [e * (wing + 0.08) * s, 0.42 * s, 0.15 * s, 0.05 * s]], 7, 2);
}
/** Teeth along a line: at(t) with the way it points; `n` of them, lengths by size(t). */
export function teeth(b: TownBuilder, at: (t: number) => { p: THREE.Vector3; d: THREE.Vector3 }, n: number, size: (t: number, i: number) => number, k = 1): void {
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, { p, d } = at(t), s = size(t, i), q = d.clone().multiplyScalar(s), back = V(0, 0, 0.12 * s);
    b.wear({ layer: PLASTER, metres: 1.4, tint: [1.22 * k, 1.12 * k, 0.94 * k], rough: 0.35, weather: 0.03 }); limb(b, [[p.x - d.x * s * 0.2, p.y - d.y * s * 0.2, p.z - d.z * s * 0.2, s * 0.17], [p.x + q.x * 0.35, p.y + q.y * 0.35, p.z + q.z * 0.35 + back.z * 0.3, s * 0.165], [p.x + q.x * 0.75, p.y + q.y * 0.75, p.z + q.z * 0.75 + back.z * 0.7, s * 0.09], [p.x + q.x, p.y + q.y, p.z + q.z + back.z, s * 0.012]], 8, 2);
  }
}

/** How wide an egg of height h and radius r is at height y above the ground; `sunk` of it is in the earth. */
export const eggR = (r: number, h: number, y: number, sunk = 0.10): number => { const u = Math.min(1, Math.max(0, (y / h) * (1 - sunk) + sunk)), v = u ** 0.82; return r * Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2)); };
/** An eggshell on end; with `cut` it is broken off there, in zigzags, and one can look inside. */
export function eggshell(b: TownBuilder, r: number, h: number, c: Tone, o: { cut?: number; speck?: Tone; specks?: number; sunk?: number; from?: number } = {}): void {
  const { cut = h, speck, specks = 46, sunk = 0.10, from = -0.25 } = o, n = b.fine ? 40 : 16, m = b.fine ? 22 : 9, broken = cut < h;
  const edge = (i: number): number => (broken ? cut + (i % 2 ? 1 : -1) * h * 0.045 * (0.6 + 0.8 * Math.abs(Math.sin(i * 2.7))) : h), P = (i: number, j: number, off = 0): THREE.Vector3 => { const a = (i / n) * TAU, t = j / m, y = from + (edge(i % n) - from) * (broken ? t : from < 0 ? 1 - (1 - t) ** 1.8 : 0.5 - 0.5 * Math.cos(Math.PI * t)); return polar(a, Math.max(0.001, eggR(r, h, y, sunk) - off), y); };
  b.wear(shell(c)); b.skin(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => P(i, j))), 1, 1);
  if (broken) {
    const t = r * 0.045; b.wear(shell(dim(c, 0.62))); b.skin(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => P(n - i, j, t))), 1, 1);
    b.wear(shell(dim(c, 1.15))); for (let i = 0; i < n; i++) b.quad(P(i, m), P(i + 1, m), P(i + 1, m, t), P(i, m, t));
  }
  if (speck) for (let k = 0; k < (b.fine ? specks : Math.round(specks * 0.5)); k++) {
    const a = k * 2.4 + b.rnd(), y = 0.25 + (cut - 0.9) * b.rnd(), q = (0.10 + 0.20 * b.rnd() ** 2) * (r / 3) * (b.fine ? 1 : 1.2), e = 0.12, R = eggR(r, h, y, sunk), rise = (eggR(r, h, y + e, sunk) - eggR(r, h, y - e, sunk)) / (2 * e), nrm = V(Math.sin(a), -rise, Math.cos(a)).normalize(), p = polar(a, R, y).addScaledVector(nrm, 0.012), u = V(Math.cos(a), 0, -Math.sin(a)), v = nrm.clone().cross(u);
    b.wear(paint(dim(speck, 0.75 + b.rnd() * 0.5), 0.5)); const s = b.fine ? 11 : 6, rim = (i: number): THREE.Vector3 => { const w = (i / s) * TAU, g = q * (0.85 + 0.25 * Math.sin(w * 3 + k)), x = Math.cos(w) * g, yy = Math.sin(w) * g * 1.15; return p.clone().addScaledVector(u, x).addScaledVector(v, yy).addScaledVector(nrm, -(g * g) / (2 * r)); };
    for (let i = 0; i < s; i++) for (const w of [p.clone().addScaledVector(nrm, 0.006), rim(i), rim(i + 1)]) b.vertex(w, nrm, 0, 0);
  }
}
/** A crack that runs over an eggshell, from angle a at height y downwards. */
export function crack(b: TownBuilder, r: number, h: number, a: number, y: number, long: number): void {
  b.wear(paint([0.10, 0.075, 0.055], 0.9)); let p = polar(a, eggR(r, h, y) + 0.012, y);
  for (let k = 0; k < (b.fine ? 9 : 5); k++) { a += (k % 2 ? 1 : -1) * (0.10 + b.rnd() * 0.10); y -= (long / 9) * (0.7 + b.rnd() * 0.6); const q = polar(a, eggR(r, h, y) + 0.012, y); b.pole(p, q, 0.028, 0.020, 4, false); p = q; }
}
/** Knitting round something: rows of stitches from y0 to y1, as wide as at(y) says; `colour(row)` = which yarn. */
export function knit(b: TownBuilder, at: (y: number) => number, y0: number, y1: number, row: number, colour: (k: number) => Tone, x = 0, z = 0): void {
  const rows = Math.max(1, Math.round((y1 - y0) / row)), h = (y1 - y0) / rows;
  for (let k = 0; k < rows; k++) {
    const y = y0 + k * h, R = at(y + h / 2), n = b.fine ? Math.min(150, Math.max(16, Math.round((TAU * R) / (h * 0.62)))) * 2 : Math.max(14, Math.round(R * 7)), c = colour(k), pr: [number, number][] = b.fine ? [[0, 0.0], [0.62, 0.10], [1, 0.34], [1, 0.66], [0.62, 0.90], [0, 1.0]] : [[0, 0], [1, 0.3], [1, 0.7], [0, 1]];
    b.wear(paint(b.fine ? c : dim(c, 1.35), 0.97));
    b.skin(Array.from({ length: n + 1 }, (_, i) => pr.map(([out, t]) => { const a = (i / n) * TAU + (b.fine ? (t - 0.5) * (i % 2 ? 0.5 : -0.5) * (h / R) * 0.8 : 0), q = at(y + h * t) + h * 0.34 * out * (b.fine && i % 2 ? 0.55 : 1); return V(x + Math.sin(a) * q, y + h * t, z + Math.cos(a) * q); })), 0.2, 0.2);
  }
}
/** A bobble of yarn. */
export function pompom(b: TownBuilder, x: number, y: number, z: number, r: number, c: Tone): void {
  b.wear(paint(b.fine ? dim(c, 0.6) : c, 0.97)); ball(b, x, y, z, r * (b.fine ? 0.82 : 1), 14);
  if (b.fine) for (let k = 0; k < 330; k++) { const t = 1 - (2 * (k + 0.5)) / 330, a = k * 2.4, q = Math.sqrt(1 - t * t), n = V(Math.sin(a) * q, t, Math.cos(a) * q), p = V(x, y, z).addScaledVector(n, r * 0.7), e = V(x, y, z).addScaledVector(n, r * (0.96 + b.rnd() * 0.12)), v = 0.8 + b.rnd() * 0.5; b.wear(paint(dim(c, v), 0.97)).pole(p, e, r * 0.055, r * 0.045, 4, true); }
}

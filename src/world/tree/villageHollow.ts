import * as THREE from 'three';
import { V, type TownBuilder } from '../town/craft';
import { PLAIN } from '../town/surfaces';
import { ball, dim, hide, honey, limb, mix, own, paint, polar, ROPE, TAU, turned, wavy, type Tone } from './villageKit';

/** What grows and stands about in the Warm Hollow: cacti in bloom, the hats of Rosalba, the towel of Ingo. */

const SKINS: readonly Tone[] = [[0.115, 0.250, 0.085], [0.150, 0.270, 0.070], [0.090, 0.235, 0.125], [0.170, 0.260, 0.085]];
/** Petals from the outside in, for every colour of bloom. */
const BLOOMS: readonly (readonly [Tone, Tone, Tone])[] = [[[0.62, 0.070, 0.230], [0.72, 0.150, 0.330], [0.82, 0.36, 0.48]], [[0.66, 0.050, 0.030], [0.76, 0.120, 0.040], [0.86, 0.30, 0.07]], [[0.76, 0.42, 0.030], [0.84, 0.56, 0.060], [0.90, 0.72, 0.20]], [[0.74, 0.20, 0.045], [0.82, 0.34, 0.08], [0.90, 0.54, 0.16]]];

/** A flower at p that looks along n, `s` in radius. */
export function bloom(b: TownBuilder, p: THREE.Vector3, n: THREE.Vector3, s: number, kind: number): void {
  const C = BLOOMS[kind % BLOOMS.length], x = (Math.abs(n.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).cross(n).normalize(), y = n.clone().cross(x), turn = b.rnd() * 6, ph = b.rnd() * 6;
  const at = (a: number, r: number, up: number): THREE.Vector3 => p.clone().addScaledVector(x, Math.cos(a) * r * s).addScaledVector(y, Math.sin(a) * r * s).addScaledVector(n, up * s);
  for (const [ring, many, long, rise, c] of (b.fine ? [[0, 9, 1.0, 0.20, C[0]], [1, 8, 0.80, 0.42, C[1]], [2, 5, 0.52, 0.56, C[2]]] : [[0, 6, 1.0, 0.25, C[0]], [2, 5, 0.6, 0.45, C[2]]]) as [number, number, number, number, Tone][]) for (let i = 0; i < many; i++) {
    const a = turn + ring * 0.33 + (i / many) * TAU, w = (Math.PI / many) * 1.18, k = 0.88 + b.rnd() * 0.24, put = (q: THREE.Vector3, t: number): void => b.softVertex(q, n.clone().addScaledVector(x, Math.cos(a) * 0.5).addScaledVector(y, Math.sin(a) * 0.5).normalize(), 0, 0, dim(c, k * t), 0.004, 0, ph, 1);
    const O = at(a, 0.08, 0.04), L = at(a - w, long * 0.60, rise * 0.75), R = at(a + w, long * 0.60, rise * 0.75), M = at(a, long * 0.62, rise * 0.62), T = at(a, long, rise * (ring ? 1.10 : 0.80));
    if (!b.fine) { put(O, 0.7); put(L, 1); put(T, 1.1); put(O, 0.7); put(T, 1.1); put(R, 1); continue; }
    for (const [q, t] of [[O, 0.55], [L, 0.98], [M, 0.86], [O, 0.55], [M, 0.86], [R, 0.98], [L, 0.98], [T, 1.14], [M, 0.86], [M, 0.86], [T, 1.14], [R, 0.98]] as const) put(q, t);
  }
  // the heart: a cushion of yellow
  const c = p.clone().addScaledVector(n, 0.22 * s), m = b.fine ? 8 : 4; b.wear(paint([0.80, 0.54, 0.06], 0.9)); for (let i = 0; i < m; i++) { const a = (i / m) * TAU, e = ((i + 1) / m) * TAU; b.vertex(c.clone().addScaledVector(n, 0.13 * s), n, 0, 0); b.vertex(at(a, 0.22, 0.20), n, 0, 0); b.vertex(at(e, 0.22, 0.20), n, 0, 0); }
}
interface Line { p: THREE.Vector3; r: number; x: THREE.Vector3; y: THREE.Vector3; d: THREE.Vector3 }
/** A round, ribbed limb of a cactus through points with a radius each; its end is as round as a thumb. Gives back its line for flowers. */
function ribbed(b: TownBuilder, nodes: readonly (readonly [number, number, number, number])[], ribs: number, c: Tone, o: { spines?: boolean; root?: number; slim?: boolean } = {}): Line[] {
  const curve = new THREE.CatmullRomCurve3(nodes.map(([x, y, z]) => V(x, y, z)), false, 'centripetal'), steps = (nodes.length - 1) * (b.fine ? (o.slim ? 3 : 4) : 2), n = b.fine ? ribs * 4 : Math.max(7, Math.round(ribs * 0.7)), line: Line[] = [], last = nodes[nodes.length - 1][3];
  let x = V(1, 0, 0); const rAt = (t: number): number => { const k = t * (nodes.length - 1), j = Math.min(nodes.length - 2, Math.floor(k)), e = k - j; return nodes[j][3] + (nodes[j + 1][3] - nodes[j][3]) * e * e * (3 - 2 * e); };
  const add = (p: THREE.Vector3, d: THREE.Vector3, r: number): void => { x = x.clone().addScaledVector(d, -x.dot(d)); if (x.lengthSq() < 0.01) x = V(0, 0, 1).addScaledVector(d, -d.z); x.normalize(); line.push({ p, r, x: x.clone(), y: d.clone().cross(x), d }); };
  for (let i = 0; i <= steps; i++) add(curve.getPoint(i / steps), curve.getTangent(i / steps), rAt(i / steps));
  const end = line[steps], cap = b.fine ? 5 : 3; for (let i = 1; i <= cap; i++) { const a = (i / cap) * Math.PI * 0.5; add(end.p.clone().addScaledVector(end.d, Math.sin(a) * last * 0.92), end.d, Math.max(0.004, Math.cos(a) * last)); }
  const at = (l: Line, a: number, k: number): THREE.Vector3 => l.p.clone().addScaledVector(l.x, Math.cos(a) * l.r * k).addScaledVector(l.y, Math.sin(a) * l.r * k), rib = (i: number): number => (b.fine ? [1.05, 0.985, 0.86, 0.985][i % 4] : 1);
  hide(b, Array.from({ length: n + 1 }, (_, i) => line.map((l) => at(l, ((i % n) / n) * TAU, rib(i % n)))), paint(b.fine ? c : [c[0] * 1.6, c[1] * 1.28, c[2] * 1.05], 0.72), (i, j) => { const k = b.fine ? [1.34, 1.02, 0.50, 1.02][(i % n) % 4] : 0.92 + 0.16 * (i % 2), foot = o.root === undefined ? 1 : 0.62 + 0.38 * Math.min(1, j / 5), old = o.root === undefined ? 0 : Math.max(0, 1 - j / 4) * 0.5; return [k * foot * (1 + old * 1.1), k * foot * (1 + old * 0.1), k * foot]; });
  // soft spines: a tuft of pale wool on every knot of a rib
  if (o.spines !== false) for (let i = 0; i < ribs; i += b.fine ? 1 : 3) { const a = (i / ribs) * TAU; for (let j = (i % 2) + 1; j < line.length - 1; j += b.fine ? 1 : 2) { const l = line[j]; if (l.r < 0.05) continue; const q = at(l, a, b.fine ? 1.05 : 1.0), out = q.clone().sub(l.p).normalize(), side = l.d.clone().cross(out), s = (b.fine ? 0.060 : 0.095) * (0.8 + l.r * 0.6), t = b.fine ? 4 : 1; for (let k = 0; k < t; k++) { const e = (k / t) * TAU + 0.6, dir = l.d.clone().multiplyScalar(Math.cos(e)).addScaledVector(side, Math.sin(e)), w = dir.clone().cross(out).multiplyScalar(s * (b.fine ? 0.13 : 0.4)), tip = q.clone().addScaledVector(dir, s * 0.8).addScaledVector(out, s * 0.75); b.softVertex(q.clone().sub(w), out, 0, 0, [0.56, 0.48, 0.28], 0, 0, 0, 1); b.softVertex(q.clone().add(w), out, 0, 0, [0.56, 0.48, 0.28], 0, 0, 0, 1); b.softVertex(tip, out, 0, 0, [0.80, 0.72, 0.50], 0, 0, 0, 1); } } }
  return line;
}
/** Flowers on the round end of a limb: one on the very top and `many` round it, like a wreath on a head. */
function wreath(b: TownBuilder, line: Line[], many: number, s: number, kind: number, r: () => number): void {
  const e = line[line.length - 1], top = e.p, R = line[line.length - (b.fine ? 6 : 4)].r, mid = line[line.length - (b.fine ? 6 : 4)].p;
  if (many !== 2) bloom(b, top.clone().addScaledVector(e.d, -0.03), e.d, s * 1.1, kind);
  for (let i = 0; i < many; i++) { const a = (i / Math.max(1, many)) * TAU + r(), up = 0.55 + 0.25 * r(), n = e.d.clone().multiplyScalar(up).addScaledVector(e.x, Math.cos(a) * Math.sqrt(1 - up * up)).addScaledVector(e.y, Math.sin(a) * Math.sqrt(1 - up * up)).normalize(); bloom(b, mid.clone().addScaledVector(n, R * 0.97), n, s * (0.72 + 0.35 * r()), kind + (i % 3 === 2 ? 1 : 0)); }
}
/** A cactus in full bloom, `h` high, none like the other: a big friendly one with arms, a family of pillars, or a pile of balls and pads. */
export function bloomCactus(b: TownBuilder, h: number): void {
  const r = own(b), c = SKINS[Math.floor(r() * 4)], kind = Math.floor(r() * 4), shape = h > 5.2 ? (r() < 0.66 ? 0 : 1) : h > 4.4 ? (r() < 0.5 ? 0 : 1) : 2, R = 0.30 + h * 0.062;
  // stones and a little sand round the foot
  for (let i = 0; i < (b.fine ? 7 : 3); i++) { const a = i * 2.4 + 1, q = R * 1.25 + 0.25 * r(), s = 0.09 + 0.10 * r(); b.wear({ layer: PLAIN, tint: dim([0.46, 0.34, 0.21], 0.75 + 0.4 * r()), rough: 0.9, weather: 0 }); b.moved(Math.sin(a) * q, 0, Math.cos(a) * q, a, () => ball(b, 0, s * 0.3, 0, s, 7, 0.65)); }
  turned(b, b.fine ? 20 : 8, 3, (a, t) => polar(a, R * (2.0 - 1.0 * t) * (1 + 0.1 * wavy(a, 3)), 0.14 * t ** 1.5 + 0.005), paint(b.fine ? [0.50, 0.345, 0.175] : [0.78, 0.58, 0.33], 1));
  if (shape === 0) {
    const sway = (r() - 0.5) * 0.35, trunk = ribbed(b, [[0, -0.1, 0, R * 0.80], [sway * 0.3, h * 0.25, 0, R * 1.02], [sway * 0.8, h * 0.55, 0.05, R * 1.08], [sway, h - R * 1.25, 0.05, R * 0.94]], 13, c, { root: 1 }); wreath(b, trunk, 5, 0.40 + h * 0.02, kind, r);
    const arms = h > 6 ? 4 : 3, a0 = r() * TAU; for (let i = 0; i < arms; i++) { const a = a0 + (i / arms) * TAU + (r() - 0.5) * 0.7, y = h * (0.26 + 0.30 * ((i * 0.618) % 1) + 0.06 * r()), q = R * 0.56, out = R + 0.42 + 0.26 * r(), tall = h * (0.18 + 0.16 * r()), d = V(Math.sin(a), 0, Math.cos(a)), P = (k: number, yy: number, w: number): [number, number, number, number] => [sway * 0.6 + d.x * k, y + yy, d.z * k, w]; const arm = ribbed(b, [P(R * 0.5, -0.05, q * 0.80), P(R + 0.20, -0.04, q * 0.90), P(out + 0.12, 0.22, q), P(out + 0.20, 0.22 + tall * 0.6, q * 1.02), P(out + 0.16, 0.22 + tall, q * 0.92)], 9, c); wreath(b, arm, i % 2 ? 2 : 3, 0.30 + h * 0.012, kind + (i === 1 ? 2 : 0), r); }
    // blossoms that came out at the side, as they like
    for (let i = 0; i < 4; i++) { const l = trunk[Math.floor(trunk.length * (0.40 + 0.35 * r()))], a = r() * TAU, n = l.x.clone().multiplyScalar(Math.cos(a)).addScaledVector(l.y, Math.sin(a)).add(V(0, 0.35, 0)).normalize(); bloom(b, l.p.clone().addScaledVector(n, l.r * 0.98), n, 0.24 + 0.10 * r(), kind); }
  } else if (shape === 1) {
    // a whole family: six slim ones out of one root, each in its own bend, no two the same height
    const many = 6, a0 = r() * TAU; for (let i = 0; i < many; i++) { const a = a0 + (i / many) * TAU + (r() - 0.5) * 0.4, out = R * (0.95 + 0.45 * r()), tall = h * (i === 0 ? 0.98 : 0.42 + 0.48 * ((i * 0.618) % 1)), w = R * (0.50 + 0.10 * r()), s = Math.sin(a), k = Math.cos(a); const l = ribbed(b, [[s * R * 0.35, -0.1, k * R * 0.35, w * 0.72], [s * out * 0.78, tall * 0.18, k * out * 0.78, w * 0.94], [s * out, tall * 0.5, k * out, w * 1.06], [s * out * 0.98, tall - w * 1.1, k * out * 0.98, w * 0.92]], 8, mix(c, SKINS[(i + 1) % 4], 0.35), { root: 1, slim: true }); wreath(b, l, i % 3 === 0 ? 3 : 2, 0.30 + 0.07 * r(), kind + (i % 3 === 1 ? 1 : 0), r); }
  } else {
    // a barrel, and pads one on top of the other
    const barrel = ribbed(b, [[0, -0.05, 0, R * 1.35], [0, h * 0.22, 0, R * 1.85], [0, h * 0.38, 0, R * 1.62]], 17, c, { root: 1 }); wreath(b, barrel, 7, 0.36, kind, r);
    const pad = (x: number, y: number, z: number, s: number, turn: number, tilt: number, k: number): void => { b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, turn, tilt, 'YXZ')).setPosition(x, y, z), () => { const n = b.fine ? 22 : 8, m = b.fine ? 10 : 5; turned(b, n, m, (a, t) => { const w = Math.sin(Math.PI * (0.03 + 0.97 * t) ** 0.8) ** 0.75; return V(Math.sin(a) * w * s * 0.80, s * 2 * t, Math.cos(a) * w * s * 0.25); }, paint(b.fine ? mix(c, SKINS[1], 0.5) : dim(c, 1.4), 0.7), (a, t) => 0.78 + 0.28 * t + 0.05 * Math.sin(a * 6)); for (let i = 0; i < (b.fine ? 30 : 6); i++) { const f = i % 2 ? 1 : -1, x0 = ((i * 0.618) % 1 - 0.5) * 1.05 * s, y0 = (0.35 + 1.35 * ((i * 0.38) % 1)) * s, e = Math.sqrt(Math.max(0, 1 - (x0 / (0.80 * s)) ** 2 - ((y0 - s) / s) ** 2)); if (e < 0.2) continue; const q = V(x0, y0, f * e * 0.25 * s), out = V(0, 0.2, f); for (const u of [-1, 1]) for (const [vx, vy, vz] of [[-0.01, 0, 0], [0.01, 0, 0], [u * 0.035, 0.03, f * 0.05]]) b.softVertex(q.clone().add(V(vx, vy, vz)), out, 0, 0, [0.76, 0.68, 0.46], 0, 0, 0, 1); }
      if (k > 0) { for (let i = 0; i < 3; i++) { const a = (i - 1) * 0.62; bloom(b, V(Math.sin(a) * s * 0.78, s + Math.cos(a) * s * 0.98, 0), V(Math.sin(a), Math.cos(a), 0.1).normalize(), 0.25 + 0.06 * r(), kind + 1); } } }); };
    const y = h * 0.42, s = h * 0.20; pad(R * 0.2, y, 0, s, 0.3, -0.12, 0); pad(R * 0.2 + s * 0.35, y + s * 1.7, 0.05, s * 0.72, 0.8, -0.35, 1); pad(R * 0.2 - s * 0.5, y + s * 1.5, 0, s * 0.62, -0.2, 0.55, 1); pad(-R * 1.55, 0.0, R * 0.4, s * 0.95, 0.9, 0.18, 1); pad(R * 1.45, -0.05, R * 0.7, s * 0.8, -0.6, -0.22, 1);
  }
}

// ------------------------------------------------------------------------------------------------
// Hats, and a towel
// ------------------------------------------------------------------------------------------------

interface Felt { felt: Tone; band: readonly Tone[]; edge: Tone; bobbles?: Tone; flower?: number; zig?: boolean }
/** A sombrero, its brim `R` wide, its crown up. */
export function sombrero(b: TownBuilder, R: number, f: Felt): void {
  const line: [number, number][] = [[1.0, 0.27], [0.985, 0.235], [0.88, 0.115], [0.72, 0.035], [0.56, 0.0], [0.42, 0.02], [0.385, 0.075], [0.37, 0.20], [0.345, 0.36], [0.30, 0.52], [0.22, 0.62], [0.12, 0.60], [0.0, 0.56]], n = b.fine ? 36 : 12, m = line.length - 1;
  const at = (i: number, j: number): THREE.Vector3 => { const a = ((i % n) / n) * TAU, [q, y] = line[j], pinch = y > 0.4 ? 1 - 0.18 * Math.abs(Math.cos(a)) * ((y - 0.4) / 0.22) : 1; return polar(a, Math.max(0.001, q * R * pinch), y * R + (q > 0.8 ? 0.042 * R * Math.sin(a * 2 + 1) : 0)); };
  // the pattern: every face is cut in two halves, and halves make zigzags
  const F = b.fine ? f.felt : dim(f.felt, 1.2), B = f.band, k = B.length;
  hide(b, Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => at(i, j))), paint(F, 0.93), undefined, false, (i, j, second) => {
    const odd = (i & 1) === 0 ? second : !second, tooth = i & 1 ? !second : second;
    if (j === 0) return f.edge; if (j === 1) return f.zig ? (odd ? B[0] : B[1 % k]) : f.edge; if (j === 2) return f.zig ? (tooth ? B[1 % k] : F) : B[(i >> 2) % k]; if (j === 3) return f.zig ? F : (i >> 1) % 2 ? B[1 % k] : F;
    if (j === 5) return B[0]; if (j === 6) return f.zig ? (odd ? B[1 % k] : B[2 % k]) : B[(i >> 1) % 2 ? 1 % k : 2 % k]; if (j === 7) return f.zig ? F : odd ? B[1 % k] : F; return F; });
  b.wear(paint(dim(f.felt, 0.85), 0.95)).lathe(0, 0, [[R * 0.40, -0.004], [R * 0.56, -R * 0.02], [R * 0.72, R * 0.015], [R * 0.88, R * 0.095], [R * 0.985, R * 0.225]], b.fine ? 26 : 10);
  if (f.bobbles) { b.wear(paint(f.bobbles, 0.97)); const k = b.fine ? 18 : 6; for (let i = 0; i < k; i++) { const p = polar((i / k) * TAU, R * 1.0, R * 0.215); if (b.fine) b.moved(p.x, 0, p.z, i, () => ball2(b, p.y, R * 0.055)); else b.box(p.x, p.y, p.z, R * 0.08, R * 0.08, R * 0.08, 'yY'); } }
  if (f.flower !== undefined) for (const [a, s] of [[0.35, 0.21], [-0.12, 0.17], [0.80, 0.15]] as const) bloom(b, polar(a, R * 0.40, R * 0.16), V(Math.sin(a), 0.35, Math.cos(a)).normalize(), R * s * 1.3, f.flower);
}
const ball2 = (b: TownBuilder, y: number, s: number): void => { b.lathe(0, 0, [[0.001, y - s], [s * 0.87, y - s * 0.5], [s * 0.87, y + s * 0.5], [0.001, y + s]], 6); };
const HATS: readonly Felt[] = [
  { felt: [0.66, 0.40, 0.075], band: [[0.52, 0.045, 0.035], [0.62, 0.56, 0.42], [0.06, 0.28, 0.27]], edge: [0.52, 0.045, 0.035], bobbles: [0.62, 0.56, 0.42], zig: true },
  { felt: [0.46, 0.040, 0.050], band: [[0.70, 0.46, 0.06], [0.055, 0.045, 0.05], [0.64, 0.56, 0.42]], edge: [0.70, 0.46, 0.06], flower: 2 },
  { felt: [0.60, 0.53, 0.38], band: [[0.05, 0.25, 0.36], [0.62, 0.20, 0.06], [0.66, 0.42, 0.06]], edge: [0.05, 0.25, 0.36], bobbles: [0.62, 0.20, 0.06] },
  { felt: [0.045, 0.23, 0.22], band: [[0.62, 0.12, 0.26], [0.66, 0.44, 0.07], [0.62, 0.56, 0.42]], edge: [0.66, 0.44, 0.07], zig: true, flower: 0 },
  { felt: [0.56, 0.20, 0.33], band: [[0.62, 0.56, 0.42], [0.40, 0.04, 0.10], [0.70, 0.46, 0.06]], edge: [0.62, 0.56, 0.42], bobbles: [0.70, 0.46, 0.06], zig: true },
  { felt: [0.115, 0.060, 0.034], band: [[0.72, 0.46, 0.10], [0.62, 0.56, 0.42], [0.50, 0.05, 0.035]], edge: [0.72, 0.46, 0.10], flower: 1, zig: true },
];
/** Rosalba's stand with six hats: four pegs like the arms of a cactus, one more on top, and one hat she is still working on. */
export function hatStand(b: TownBuilder): void {
  // two uprights on feet, two shelves of round wood, a ribbon box
  for (const s of [-1, 1]) { b.wear(honey(b, 1.05)); limb(b, [[s * 1.20, -0.05, 0.22, 0.050], [s * 1.17, 0.9, -0.02, 0.045], [s * 1.15, 1.78, -0.18, 0.036]], 8, 2); limb(b, [[s * 1.20, -0.05, -0.42, 0.045], [s * 1.17, 1.0, -0.24, 0.040], [s * 1.15, 1.68, -0.19, 0.030]], 8, 2); }
  b.wear(honey(b, 1.15)).pole(V(-1.27, 0.86, 0.02), V(1.27, 0.86, 0.02), 0.034, 0.034, 8).pole(V(-1.25, 1.66, -0.16), V(1.25, 1.66, -0.16), 0.032, 0.032, 8); b.wear(honey(b, 0.95)).pole(V(-1.18, 0.20, 0.17), V(1.18, 0.20, 0.17), 0.026, 0.026, 7);
  // heads of wood that wear the hats, turned to whoever comes
  const seats: [number, number, number, number][] = [[-0.80, 0.98, 0.12, 0.10], [0.0, 0.95, 0.16, -0.05], [0.80, 0.98, 0.12, 0.15], [-0.78, 1.80, -0.14, -0.1], [0.0, 1.90, -0.14, 0.05], [0.78, 1.80, -0.14, 0.12]];
  seats.forEach(([x, y, z, a], i) => { b.wear(honey(b, 1.0)).pole(V(x, y - 0.14, z - 0.06), V(x, y + 0.03, z), 0.028, 0.05, 7); b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i < 3 ? 0.62 : 0.50, a, (i % 2 ? 1 : -1) * 0.05, 'YXZ')).setPosition(x, y, z), () => sombrero(b, i === 4 ? 0.43 : 0.385, HATS[(i * 5 + 1) % 6])); });
  // below: a basket of ribbons, felt in a roll, her shears
  b.moved(-0.55, 0, 0.05, 0.3, () => { b.wear(paint([0.40, 0.27, 0.12], 0.95)).lathe(0, 0, [[0.17, 0], [0.24, 0.14], [0.25, 0.25], [0.22, 0.25], [0.18, 0.10]], 14); for (let i = 0; i < 5; i++) { b.wear(paint(HATS[i].band[0], 0.9)); ball(b, Math.sin(i * 1.3) * 0.10, 0.26 + (i === 4 ? 0.06 : 0), Math.cos(i * 1.3) * 0.10, 0.085, 9); } });
  for (const [x, y, c] of [[0.42, 0.085, HATS[4].felt], [0.61, 0.085, HATS[3].felt], [0.52, 0.235, HATS[0].felt]] as const) { b.wear(paint(c, 0.95)).pole(V(x, y, -0.26), V(x, y, 0.30), 0.088, 0.088, 12); b.wear(paint(dim(c, 0.35), 0.95)).pole(V(x, y, 0.29), V(x, y, 0.303), 0.030, 0.030, 8); }
}
/** Ingo's towel, long side along z, his feet to +z; sandals beside it, and a sunshade that he has closed so that it casts no shadow. */
export function sunTowel(b: TownBuilder): void {
  const W = 0.56, L = 1.12, n = b.fine ? 26 : 9, m = b.fine ? 8 : 2, S: Tone[] = [[0.64, 0.17, 0.05], [0.66, 0.60, 0.46], [0.05, 0.27, 0.32], [0.66, 0.60, 0.46], [0.68, 0.42, 0.06], [0.66, 0.60, 0.46]], lie = (x: number, z: number): number => 0.022 + 0.012 * Math.sin(z * 7 + x * 2) * Math.sin(x * 5 + 1) + 0.010 * Math.sin(z * 3.1 + 1);
  for (let i = 0; i < n; i++) { const z0 = -L + (2 * L * i) / n, z1 = -L + (2 * L * (i + 1)) / n; b.wear(paint(dim(S[(b.fine ? i >> 1 : i) % 6], b.fine ? 0.95 + 0.08 * (i % 2) : 1.15), 0.97)); for (let j = 0; j < m; j++) { const x0 = -W + (2 * W * j) / m, x1 = -W + (2 * W * (j + 1)) / m, P = (x: number, z: number): THREE.Vector3 => V(x, lie(x, z), z); b.quad(P(x0, z1), P(x1, z1), P(x1, z0), P(x0, z0)); } }
  b.wear(paint([0.66, 0.60, 0.46], 0.97)); for (const s of [-1, 1]) for (let i = 0; i < (b.fine ? 24 : 8); i++) { const x = -W + ((i + 0.5) / (b.fine ? 24 : 8)) * 2 * W; b.box(x, 0.014, s * (L + 0.035), b.fine ? 0.012 : 0.04, 0.012, 0.075, 'y'); }
  // a pillow of rolled cloth with the dent of a head in it, a book, face down
  b.wear(paint([0.10, 0.30, 0.34], 0.95)); limb(b, [[-0.36, 0.09, -0.90, 0.02], [-0.32, 0.10, -0.90, 0.085], [0, 0.085, -0.90, 0.070], [0.32, 0.10, -0.90, 0.085], [0.36, 0.09, -0.90, 0.02]], 10, 3); b.within(new THREE.Matrix4().makeRotationY(0.5).setPosition(0.24, 0.03, -0.38), () => { b.wear(paint([0.42, 0.06, 0.07], 0.7)); for (const s of [-1, 1]) b.quad(V(s > 0 ? 0 : -0.15, s > 0 ? 0.075 : 0.012, 0.11), V(s > 0 ? 0.15 : 0, s > 0 ? 0.012 : 0.075, 0.11), V(s > 0 ? 0.15 : 0, s > 0 ? 0.012 : 0.075, -0.11), V(s > 0 ? 0 : -0.15, s > 0 ? 0.075 : 0.012, -0.11)); });
  // sandals
  for (const [x, z, a] of [[0.78, 0.72, 0.12], [0.98, 0.80, -0.22]] as const) b.moved(x, 0, z, a, () => { const k = b.fine ? 16 : 8, sole = Array.from({ length: k }, (_, i) => { const e = (i / k) * TAU; return V(Math.cos(e) * (0.068 + 0.014 * Math.sin(e + 0.3)), 0, -Math.sin(e) * 0.155); }); b.wear(paint([0.30, 0.165, 0.070], 0.85)); for (let i = 0; i < k; i++) { const p = sole[i], q = sole[(i + 1) % k], up = V(0, 0.038, 0); b.quad(p, q, q.clone().add(up), p.clone().add(up)); for (const v of [V(0, 0.038, 0), p.clone().add(up), q.clone().add(up)]) b.vertex(v, V(0, 1, 0), v.x, v.z); } b.wear(paint([0.10, 0.30, 0.34], 0.7)); for (const s of [-1, 1]) limb(b, [[0, 0.045, -0.095, 0.012], [s * 0.035, 0.085, -0.04, 0.014], [s * 0.070, 0.035, 0.035, 0.012]], 5, 3); });
  // the sunshade, closed, its point in the sand
  b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.10, 0.4, -0.13)).setPosition(-0.98, 0, -0.78), () => {
    b.wear(honey(b, 1.3)).pole(V(0, -0.2, 0), V(0, 2.32, 0), 0.024, 0.020, 7); const k = b.fine ? 24 : 12, C: Tone[] = [[0.64, 0.17, 0.05], [0.66, 0.60, 0.46]], prof: [number, number][] = b.fine ? [[0.030, 0.95], [0.115, 0.99], [0.135, 1.15], [0.105, 1.36], [0.070, 1.42], [0.100, 1.52], [0.085, 1.85], [0.030, 2.22], [0.018, 2.26]] : [[0.12, 0.97], [0.11, 1.36], [0.08, 1.42], [0.10, 1.55], [0.02, 2.25]];
    for (let i = 0; i < k; i++) { b.wear(paint(C[Math.floor(i / (b.fine ? 3 : 2)) % 2], 0.92)); const f = (q: number): number => 1 + 0.20 * Math.sin((q / k) * TAU * 8); for (let j = 0; j + 1 < prof.length; j++) { const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], a = (i / k) * TAU, e = ((i + 1) / k) * TAU, low = (q: number): number => (j === 0 ? 0.03 * Math.sin((q / k) * TAU * 4) : 0); b.quad(polar(a, r0 * f(i), y0 + low(i)), polar(e, r0 * f(i + 1), y0 + low(i + 1)), polar(e, r1 * f(i + 1), y1), polar(a, r1 * f(i), y1)); } }
    b.wear(ROPE).lathe(0, 0, [[0.085, 1.39], [0.095, 1.42], [0.085, 1.45]], 10); b.wear(paint([0.68, 0.42, 0.06], 0.6)); ball(b, 0, 2.34, 0, 0.045, 9);
  });
  turned(b, b.fine ? 14 : 6, 2, (a, t) => { const p = polar(a, 0.24 * (1 - t * 0.85), 0.09 * t); return V(p.x - 0.98, p.y, p.z - 0.78); }, paint(b.fine ? [0.50, 0.345, 0.175] : [0.78, 0.58, 0.33], 1));
}

import * as THREE from 'three';
import { paint } from '../clockwork/kit';
import type { Tone } from '../desert/structures';
import { V, type Look, type TownBuilder } from '../town/craft';
import { PLASTER, PLAIN } from '../town/surfaces';
import { cutout, GOLD, limb, oval, polar, star, TAU } from '../park/kit';

/** What everything in Pagewood is put together from: leather, paper, gold print, pencils, wax and red leaves. */

export { paint, polar, TAU, GOLD, cutout, limb, oval, star };
export const OXBLOOD: Tone = [0.27, 0.028, 0.026], FOREST: Tone = [0.030, 0.115, 0.060], NAVY: Tone = [0.026, 0.060, 0.175], OCHRE: Tone = [0.42, 0.215, 0.036], PLUM: Tone = [0.135, 0.032, 0.115], TEAL: Tone = [0.018, 0.130, 0.140], TAN: Tone = [0.230, 0.105, 0.042], SLATE: Tone = [0.085, 0.140, 0.195], CREAM: Tone = [0.46, 0.375, 0.235];
export const BINDINGS: readonly Tone[] = [OXBLOOD, FOREST, OCHRE, NAVY, TAN, TEAL, PLUM, CREAM, SLATE];
export const MAPLE: readonly Tone[] = [[0.34, 0.030, 0.012], [0.44, 0.075, 0.012], [0.52, 0.170, 0.016], [0.55, 0.300, 0.030], [0.26, 0.022, 0.020]];
export const INKY: Look = { layer: PLAIN, tint: [0.010, 0.012, 0.040], rough: 0.10, weather: 0 };
export const WIRE: Look = { layer: PLAIN, tint: [0.42, 0.44, 0.47], rough: 0.28, weather: 0 };
export const dim = (c: Tone, k: number): Tone => [c[0] * k, c[1] * k, c[2] * k];
/** Leather and cloth of bindings: the grain of plaster, in the colour asked for. */
export const leather = (c: Tone, k = 1, weather = 0.10): Look => ({ layer: PLASTER, metres: 1.5, tint: [(c[0] * k) / 0.72, (c[1] * k) / 0.68, (c[2] * k) / 0.60], rough: 0.58, weather });
/** Paper that has been read a lot. */
export const paper = (k = 1, weather = 0.03): Look => ({ layer: PLASTER, metres: 3.2, tint: [0.78 * k, 0.72 * k, 0.60 * k], rough: 0.95, weather });
const PRINT: Look = { layer: PLAIN, tint: [0.055, 0.040, 0.030], rough: 0.95, weather: 0 };
export const leafTone = (b: TownBuilder, k = 1): Tone => { const c = MAPLE[Math.floor(b.rnd() * MAPLE.length)], g = k * (0.8 + b.rnd() * 0.45); return dim(c, g); };

/** Leaves that came to rest on something flat; `n` of them on computers, a few bigger ones elsewhere. */
export function litter(b: TownBuilder, x0: number, x1: number, z0: number, z1: number, y: number, n: number, size = 0.26): void {
  for (let i = 0, m = b.fine ? n : Math.ceil(n * 0.22); i < m; i++) b.leaf(V(x0 + b.rnd() * (x1 - x0), y + 0.012 + b.rnd() * 0.03, z0 + b.rnd() * (z1 - z0)), V((b.rnd() - 0.5) * 0.5, 1, (b.rnd() - 0.5) * 0.5).normalize(), size * (0.7 + b.rnd() * 0.6) * (b.fine ? 1 : 1.7), leafTone(b));
}
/** A row of words nobody has to read, `long` metres of them from x on, letters `s` high, on a face that looks to +z. */
export function words(b: TownBuilder, x: number, y: number, long: number, s: number, z: number, look: Look = PRINT): void {
  b.wear(look);
  for (let at = x; at < x + long - s * 0.4;) {
    const w = Math.min(x + long - at, s * (1.4 + b.rnd() * 3.4));
    if (b.fine) for (let q = 0; q < w / (s * 0.62); q++) { const h = s * (b.rnd() < 0.25 ? 1.0 : 0.62); b.box(at + q * s * 0.62 + s * 0.2, y + h / 2, z, s * (0.16 + b.rnd() * 0.26), h, 0.006, 'z'); }
    else b.box(at + w / 2, y + s * 0.35, z, w, s * 0.7, 0.006, 'z');
    at += w + s * 0.7;
  }
}

export interface Tome { /** thickness (x), height (y), depth (z) */ t: number; h: number; d: number; c: Tone; /** how its back is printed, 0..4 */ kind?: number; /** pages seen from above and behind */ pages?: boolean; plate?: boolean; moss?: number }
/** A book that stands on its lower edge, middle of its foot at the origin, its back to +z, its front cover to -x. */
export function tome(b: TownBuilder, o: Tome): void {
  const { t, h, d, c, kind = 0, moss = 0.10 } = o, cover = Math.min(0.24, t * 0.08) + 0.03, lip = 0.10 + h * 0.012, bulge = Math.min(t * 0.24, 0.8), z0 = d / 2 - bulge, skin = leather(c, 1, moss), n = b.fine ? 14 : 5;
  // boards
  for (const s of [-1, 1]) {
    b.wear(skin).box(s * (t / 2 - cover / 2), h / 2, (z0 - d / 2) / 2, cover, h, z0 + d / 2);
    if (o.plate) b.moved(s * (t / 2), 0, (z0 - d / 2) / 2, (s * Math.PI) / 2, () => plate(b, z0 + d / 2, h, c, kind));
  }
  // the back, with ribs across
  const arc = (i: number, y: number, more = 0): THREE.Vector3 => { const a = (i / n - 0.5) * Math.PI; return V(Math.sin(a) * (t / 2 + more), y, z0 + Math.cos(a) * (bulge + more)); };
  const band = (y0: number, y1: number, more: number, look: Look): void => { b.wear(look); b.skin(Array.from({ length: n + 1 }, (_, i) => [arc(i, y0, more), arc(i, y1, more)]), t / n, y1 - y0); };
  band(0, h, 0, skin);
  const ribs = 5, at = (k: number): number => h * (0.10 + (k / (ribs - 1)) * 0.80);
  for (let k = 0; k < ribs; k++) {
    const y = at(k), w = Math.min(0.17, h * 0.014);
    b.wear(leather(c, 0.86, moss)); b.skin(Array.from({ length: n + 1 }, (_, i) => [arc(i, y - w), arc(i, y - w * 0.6, 0.07), arc(i, y + w * 0.6, 0.07), arc(i, y + w)]), t / n, 0.1);
    for (const e of [-1, 1]) band(y + e * w * 2.1 - 0.025, y + e * w * 2.1 + 0.025, 0.006, GOLD);
  }
  for (const y of [h * 0.022, h * 0.978]) band(y - 0.035, y + 0.035, 0.006, GOLD);
  // a label with the title, and an ornament in the other fields
  const zf = z0 + bulge, lab = kind === 2 ? NAVY : kind === 3 ? OXBLOOD : dim(c, 0.35), w = Math.min(t * 0.62, 2.4);
  band(at(3) + h * 0.045, at(4) - h * 0.045, 0.012, leather(lab, 1, 0.02));
  const sizeOf = (y0: number, y1: number): void => { const s = Math.min(0.34, (y1 - y0) * 0.20); words(b, -w / 2, (y0 + y1) / 2 + s * 0.35, w, s, zf + 0.022, GOLD); words(b, -w * 0.32, (y0 + y1) / 2 - s * 1.25, w * 0.64, s * 0.8, zf + 0.022, GOLD); };
  sizeOf(at(3), at(4));
  for (let k = 0; k < 3; k++) {
    const y = (at(k) + at(k + 1)) / 2, r = Math.min(t * 0.20, h * 0.05), line = kind % 5 === 0 ? star(0, y, r, 8, 0.45) : kind % 5 === 1 ? oval(0, y, r * 0.55, r, 14) : kind % 5 === 2 ? star(0, y, r, 4, 0.34) : kind % 5 === 3 ? star(0, y, r, 7, 0.55) : star(0, y, r * 1.05, 5, 0.42);
    cutout(b, line, 0, y, zf, zf + 0.022, GOLD);
    if (b.fine && kind % 2 === 0) { cutout(b, oval(0, y, r * 0.24, r * 0.24, 10), 0, y, zf + 0.02, zf + 0.03, leather(c)); }
  }
  // pages, gathered in signatures: seen from above and from behind
  const m = b.fine ? Math.min(30, Math.max(6, Math.round(t / 0.16))) : 3, pw = t - cover * 2;
  for (let i = 0; i < m; i++) {
    const x = -pw / 2 + ((i + 0.5) * pw) / m, k = 0.84 + b.rnd() * 0.26, low = b.fine ? b.rnd() * 0.05 : 0;
    b.wear(paper(k, 0.05)).box(x, h / 2 - low / 2, (z0 - d / 2 + lip) / 2, pw / m, h - lip * 2 - low, z0 + d / 2 - lip - low, 'xX');
  }
  if (moss > 0.05) litter(b, -t / 2 + 0.1, t / 2 - 0.1, -d / 2 + 0.2, z0 - 0.1, h - lip + 0.01, Math.round(t * d * 1.4), 0.34);
}
/** Gold lines and an ornament on a cover that looks to +z, `w` wide round x = 0, `h` high. */
export function plate(b: TownBuilder, w: number, h: number, c: Tone, kind = 0): void {
  for (const [q, s] of [[0.06, 0.06], [0.095, 0.03]] as const) { const a = w * (0.5 - q), y0 = w * q, y1 = h - w * q; b.wear(GOLD).box(0, y0, 0.01, a * 2, s, 0.03).box(0, y1, 0.01, a * 2, s, 0.03).box(-a, (y0 + y1) / 2, 0.01, s, y1 - y0, 0.03).box(a, (y0 + y1) / 2, 0.01, s, y1 - y0, 0.03); }
  const r = w * 0.17, y = h * 0.56;
  cutout(b, kind % 2 ? star(0, y, r, 8, 0.6) : oval(0, y, r * 0.82, r, 26), 0, y, 0, 0.03, GOLD);
  cutout(b, kind % 2 ? star(0, y, r * 0.66, 8, 0.6) : oval(0, y, r * 0.66, r * 0.82, 26), 0, y, 0.02, 0.04, leather(c, 0.7));
  owlFace(b, 0, y, 0.045, r * 0.46);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) cutout(b, star(sx * w * 0.32, h / 2 + sy * (h / 2 - w * 0.18), w * 0.05, 4, 0.36), sx * w * 0.32, h / 2 + sy * (h / 2 - w * 0.18), 0, 0.03, GOLD);
}
/** Two round eyes and a beak in gold: the mark of the library. */
export function owlFace(b: TownBuilder, x: number, y: number, z: number, s: number, c: Look = GOLD): void {
  for (const e of [-1, 1]) { cutout(b, oval(x + e * s * 0.46, y + s * 0.15, s * 0.42, s * 0.42, b.fine ? 18 : 8), x + e * s * 0.46, y + s * 0.15, z, z + 0.02, c); cutout(b, oval(x + e * s * 0.42, y + s * 0.12, s * 0.20, s * 0.20, 10), x + e * s * 0.42, y + s * 0.12, z + 0.02, z + 0.035, paint([0.03, 0.025, 0.02], 0.5)); }
  cutout(b, [[x - s * 0.14, y - s * 0.12], [x, y - s * 0.52], [x + s * 0.14, y - s * 0.12]], x, y - s * 0.2, z, z + 0.05, c);
  for (const e of [-1, 1]) { const ear: [number, number][] = [[x + e * s * 0.30, y + s * 0.52], [x + e * s * 0.86, y + s * 0.96], [x + e * s * 0.82, y + s * 0.40]]; cutout(b, e < 0 ? ear : ear.reverse(), x + e * s * 0.66, y + s * 0.62, z, z + 0.02, c); }
}
/** The same book lying on its back cover, middle of its foot at the origin, its back to +z. */
export function lying(b: TownBuilder, o: Tome): void {
  b.within(new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(-o.h / 2, o.t / 2, 0), () => tome(b, o));
  litter(b, -o.h * 0.44, o.h * 0.44, -o.d * 0.44, o.d * 0.36, o.t, Math.round(o.h * o.d * 0.5), 0.32);
}

/** A pencil stuck in the ground, point up: `h` high, `r` thick. */
export function pencil(b: TownBuilder, h: number, r: number, c: Tone, y0 = -0.2): void {
  const cone = r * 4.2, top = h - cone, side = (k: number): number => (k / 6) * TAU;
  for (let i = 0; i < 6; i++) { const a = side(i), e = side(i + 1), q = b.fine && i % 2 ? 0.82 : 1; b.wear(paint(dim(c, q), 0.42)); b.quad(polar(a, r, y0), polar(e, r, y0), polar(e, r, top), polar(a, r, top)); }
  const wood: Look = paint([0.60, 0.38, 0.19], 0.85), tip = 0.26;
  b.wear(wood).lathe(0, 0, [[r * 0.96, top - (b.fine ? 0.0 : 0)], [r * tip, h - cone * tip]], 12).wear(paint(dim(c, 0.35), 0.5)).lathe(0, 0, [[r * tip, h - cone * tip], [r * 0.03, h]], 10);
  if (b.fine) for (let i = 0; i < 6; i++) { const a = side(i + 0.5); b.wear(wood); b.quad(polar(a - 0.36, r * 1.005, top - r * 0.02), polar(a + 0.36, r * 1.005, top - r * 0.02), polar(a + 0.12, r * 0.985, top - r * 0.62 + r * 0.9), polar(a - 0.12, r * 0.985, top - r * 0.62 + r * 0.9)); }
  b.wear(GOLD).lathe(0, 0, [[r * 1.02, h * 0.30], [r * 1.02, h * 0.30 + r * 0.35]], 6, { smooth: false });
}
/** A rubber to sit on, half red and half blue, worn down at the ends: along x. */
export function rubber(b: TownBuilder, w: number, h: number, d: number): void {
  const e = h * 0.16, red: Tone = [0.46, 0.085, 0.065], blue: Tone = [0.060, 0.110, 0.24], smudge: Tone = [0.10, 0.095, 0.10];
  for (const [x, long, c] of [[-w * 0.2, w * 0.6, red], [w * 0.3, w * 0.4, blue]] as const) { b.wear(paint(c, 0.92)).box(x, h / 2, 0, long, h - 2 * e, d).box(x, h / 2, 0, long, h, d - 2 * e); for (const sz of [-1, 1]) for (const sy of [-1, 1]) { const y = h / 2 + sy * (h / 2), z = sz * (d / 2), P = (xx: number, a: number): THREE.Vector3 => (a ? V(xx, y, z - sz * e) : V(xx, y - sy * e, z)), x0 = x - long / 2, x1 = x + long / 2; if (sy * sz > 0) b.quad(P(x0, 0), P(x1, 0), P(x1, 1), P(x0, 1)); else b.quad(P(x0, 1), P(x1, 1), P(x1, 0), P(x0, 0)); } }
  for (const s of [-1, 1]) b.wear(paint(smudge, 0.95)).box(s * (w / 2 + 0.02), h * 0.55, 0, 0.06, h * 0.62, d * 0.7);
  if (b.fine) words(b, -w * 0.32, h * 0.42, w * 0.44, h * 0.22, d / 2 + 0.004, paint([0.60, 0.52, 0.40], 0.9));
  litter(b, -w * 0.45, w * 0.45, -d * 0.4, d * 0.4, h, 5, 0.22);
}
/** A candle as thick as an oak, with wax that ran down it and a flame that stands still. */
export function candle(b: TownBuilder, h: number, r: number): void {
  const wax: Look = paint([0.62, 0.52, 0.35], 0.48), n = b.fine ? 11 : 4;
  b.wear(GOLD).lathe(0, 0, [[r * 1.7, -0.02], [r * 1.72, 0.10], [r * 1.35, 0.16], [r * 1.15, 0.12]], 26);
  b.wear(wax).lathe(0, 0, [[r * 1.04, 0.10], [r * 0.98, h * 0.4], [r, h - 0.10], [r * 0.92, h + 0.02], [r * 0.80, h - 0.03], [r * 0.4, h - 0.15], [0.001, h - 0.16]], 26);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + b.rnd() * 0.4, q = 0.05 + b.rnd() * 0.06, low = h * (0.25 + b.rnd() * 0.55); b.wear(wax); limb(b, [[Math.sin(a) * r * 0.90, h + 0.0, Math.cos(a) * r * 0.90, q], [Math.sin(a) * r * 1.0, h - 0.14, Math.cos(a) * r * 1.0, q], [Math.sin(a) * r * 1.01, (h + low) / 2, Math.cos(a) * r * 1.01, q * 0.8], [Math.sin(a) * r * 1.02, low, Math.cos(a) * r * 1.02, q * 1.5]], 7, 2); }
  b.wear(paint([0.02, 0.016, 0.014], 1)).pole(V(0, h - 0.18, 0), V(0.03, h + 0.20, 0), 0.05, 0.035, 6);
}
/** A pile of sheets, not quite straight. */
export function pile(b: TownBuilder, w: number, d: number, h: number): void {
  const n = b.fine ? Math.round(h / 0.05) : 2;
  for (let i = 0; i < n; i++) { const k = 0.85 + b.rnd() * 0.25; b.wear(paper(k)); b.moved((b.rnd() - 0.5) * 0.06, 0, (b.rnd() - 0.5) * 0.06, (b.rnd() - 0.5) * 0.16, () => b.box(0, ((i + 0.5) * h) / n, 0, w, h / n - (b.fine ? 0.008 : 0), d)); }
}
/** Figures as on a ruler or the back of a volume, `s` high, on a face that looks to +z. */
export function figure(b: TownBuilder, k: number, x: number, y: number, s: number, z: number, look: Look): void {
  const w = s * 0.5, q = s * 0.12, on = [0b1110111, 0b0100100, 0b1011101, 0b1101101, 0b0101110, 0b1101011, 0b1111011, 0b0100101, 0b1111111, 0b1101111][k];
  b.wear(look);
  // top, upper left, upper right, middle, lower left, lower right, bottom
  const seg: [number, number, number, number][] = [[0, s, w, q], [-w / 2, s * 0.75, q, s / 2], [w / 2, s * 0.75, q, s / 2], [0, s / 2, w, q], [-w / 2, s * 0.25, q, s / 2], [w / 2, s * 0.25, q, s / 2], [0, 0, w, q]];
  seg.forEach(([a, c, sw, sh], i) => { if (on & (1 << i)) b.box(x + a, y + c, z, sw + (sw > sh ? q : 0), sh, 0.02, 'z'); });
}

import * as THREE from 'three';
import type { Tone } from '../desert/structures';
import { stone } from '../desert/structures';
import { porthole, roundDoor } from '../hollow/structures';
import { V, type Look, type TownBuilder } from '../town/craft';
import { awning, counter, produce } from '../town/houses';
import { healerSign } from '../town/props';
import { FLAME, PLAIN } from '../town/surfaces';
import { AMBER, archLimb, ball, bone, crack, crosier, cutout, DARK, dim, eggR, eggshell, frond, green, groundFern, knit, limb, longBone, oval, paint, polar, pompom, ROPE, shell, star, TAU, teeth, vertebra, wood, YARN } from './kit';

/** What the dodos of Stillhere made of what lay about, and what lay about. */

const flame = (k = 1): Look => ({ layer: FLAME, tint: [1.0 * k, 0.60 * k, 0.22 * k], weather: 0 });
const BONEY = (k: number): Look => bone(k, 0.1);
/** A lump of amber in a sling of cord. */
function amberLump(b: TownBuilder, x: number, y: number, z: number, s: number): void {
  b.wear(AMBER); b.lathe(x, z, [[0.001, y - s * 1.15], [s * 0.62, y - s * 0.72], [s * 0.96, y - s * 0.05], [s * 0.72, y + s * 0.62], [s * 0.24, y + s * 0.98], [0.001, y + s]], b.fine ? 9 : 6, { smooth: false });
  b.wear(ROPE); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; limb(b, [[x, y - s * 1.2, z, 0.014], [x + Math.sin(a) * s * 0.78, y - s * 0.66, z + Math.cos(a) * s * 0.78, 0.014], [x + Math.sin(a) * s * 1.02, y, z + Math.cos(a) * s * 1.02, 0.014], [x + Math.sin(a) * s * 0.4, y + s * 0.95, z + Math.cos(a) * s * 0.4, 0.014], [x, y + s * 1.35, z, 0.014]], 4, 2); }
}

// ------------------------------------------------------------------------------------------------
// The way in: a shell like a house
// ------------------------------------------------------------------------------------------------

/** The big shell of stone, wound up in the plane of y and z, its mouth to +z. `r` = from its middle to the middle of its last turn. */
export function stoneShell(b: TownBuilder, r: number): void {
  const turns = 2.75, grow = 0.118, n = b.fine ? 190 : 62, m = b.fine ? 22 : 9, fat = 0.49, cy = r * (1 + fat) - 0.34, R = (a: number): number => r * Math.exp(-a * grow);
  // from the mouth (a < 0: it runs out straight) round the back, over the top and in
  const mid = (a: number): THREE.Vector3 => (a < 0 ? V(0, cy - r, -a * r * 0.86) : V(0, cy - Math.cos(a) * R(a), -Math.sin(a) * R(a)));
  const at = (k: number, i: number): THREE.Vector3 => {
    const a = -0.62 + k * (turns * TAU + 0.62), e = 0.01, p = mid(a), ahead = mid(a + e).sub(mid(a - e)).normalize(), out = V(0, ahead.z, -ahead.y), rib = Math.abs(Math.sin(a * 9.5)) ** 0.6, w = R(Math.max(0, a)) * fat * (0.955 + 0.075 * rib) * (a < 0 ? 1 + 0.16 * (a / 0.62) ** 2 : 1), t = -(i / m) * TAU;
    // a little flattened from the sides, with a keel outside
    return p.addScaledVector(V(1, 0, 0), Math.cos(t) * w * 0.93).addScaledVector(out, -Math.sin(t) * w * (1 + 0.05 * Math.max(0, -Math.sin(t)) ** 6));
  };
  const step = b.fine ? 4 : 2;
  for (let k = 0; k < n; k += step) {
    const a = (k / n) * turns, band = Math.sin(a * 21) * 0.5 + 0.5, c: Tone = [0.44 + 0.34 * band, 0.22 + 0.33 * band, 0.105 + 0.24 * band];
    b.wear(shell(c, 0.86 + 0.14 * Math.sin(k * 1.7), 0.22)); b.skin(Array.from({ length: m + 1 }, (_, i) => Array.from({ length: step + 1 }, (_v, j) => at(Math.min(1, (k + j) / n), i))), 0.6, 0.6);
  }
  // the lip, mother-of-pearl inside, and light from a long way in
  const lip = Array.from({ length: m + 1 }, (_, i) => at(0, i)), c0 = mid(-0.62), inner = (q: THREE.Vector3, k: number, z: number): THREE.Vector3 => q.clone().sub(c0).multiplyScalar(k).add(c0).add(V(0, 0, z));
  b.wear(shell([0.80, 0.70, 0.60], 1, 0)); for (let i = 0; i < m; i++) { b.quad(inner(lip[i], 1, 0), inner(lip[i], 0.90, 0.02), inner(lip[i + 1], 0.90, 0.02), inner(lip[i + 1], 1, 0)); }
  for (const [k0, z0, k1, z1, tone] of [[0.90, 0.02, 0.84, -0.42, [0.70, 0.55, 0.52]], [0.84, -0.42, 0.78, -0.9, [0.52, 0.42, 0.50]]] as const) { b.wear({ layer: PLAIN, tint: tone as unknown as Tone, rough: 0.25, weather: 0 }); for (let i = 0; i < m; i++) b.quad(inner(lip[i], k0, z0), inner(lip[i], k1, z1), inner(lip[i + 1], k1, z1), inner(lip[i + 1], k0, z0)); }
  const deep = lip.map((q) => inner(q, 0.79, -0.9)), mm = c0.clone().add(V(0, 0, -0.88));
  b.wear({ layer: FLAME, tint: [0.78, 0.42, 0.13], weather: 0 }); for (let i = 0; i < m; i++) for (const q of [mm, deep[i + 1], deep[i]]) b.vertex(q, V(0, 0, 1), q.x, q.y);
  // the spiral goes on in the light
  b.wear(paint([0.33, 0.16, 0.05], 0.8)); { const s = r * fat * 0.66; limb(b, Array.from({ length: b.fine ? 34 : 14 }, (_, i, k = i / (b.fine ? 33 : 13)) => { const a = k * TAU * 2.1, q = s * (1 - k * 0.9); return [Math.sin(a) * q, c0.y - Math.cos(a) * q, c0.z - 0.82, 0.045 * (1 - k * 0.6)] as [number, number, number, number]; }), 5, 1); }
  b.panes.push({ at: b.world(V(0, 1.2, c0.z)), before: b.world(V(0, 1.2, c0.z + 1)), lit: 1.6 });
  b.lights.push(b.world(V(0, 1.6, c0.z + 0.9)));
}
/** The pit it was dug out of: earth thrown up behind, boards, tools and a rope. */
export function digPit(b: TownBuilder, r: number): void {
  for (const [x, z, s, t] of [[-r * 0.95, -0.6, 1.0, 0.7], [r * 0.95, -0.9, 1.15, 0.75], [r * 0.75, -2.6, 1.2, 0.8], [-r * 0.7, -2.7, 1.1, 0.7], [0, -3.3, 1.3, 0.75], [-r * 1.15, 1.0, 0.6, 0.6], [r * 1.2, 0.9, 0.7, 0.6]] as const) b.moved(x, -0.1, z, x, () => stone(b, s, t, [0.98, 0.78, 0.54], 0.15));
  // a shovel stuck in the earth, a brush in a bucket
  b.wear(wood(1.1)).pole(V(r * 1.05, 0.3, 0.9), V(r * 1.32, 1.75, 0.62), 0.032, 0.03, 7); b.wear(paint([0.20, 0.21, 0.23], 0.4)).box(r * 1.03, 0.32, 0.92, 0.24, 0.34, 0.03);
  b.wear(paint([0.13, 0.22, 0.28], 0.5)).lathe(-r * 1.0, 1.9, [[0.14, 0], [0.19, 0.30], [0.17, 0.30], [0.12, 0.05]], 12); b.wear(wood()).pole(V(-r * 1.0, 0.1, 1.9), V(-r * 0.92, 0.62, 1.86), 0.02, 0.02, 6); b.wear(paint([0.55, 0.42, 0.22], 0.95)).box(-r * 0.915, 0.66, 1.858, 0.10, 0.12, 0.05);
  b.wear(wood(1.2)); for (const x of [-0.5, 0, 0.5]) b.box(x, 0.03, r * 0.54 + 0.98, 0.44, 0.06, 1.5);
}

// ------------------------------------------------------------------------------------------------
// Stillhere
// ------------------------------------------------------------------------------------------------

/** A porch of mud and pebbles with a round door in it, on a wall that looks to +z at `z`. */
function porch(b: TownBuilder, z: number, r: number, c: Tone): void {
  b.moved(0, 0, z, 0, () => {
    b.wear(shell([0.42, 0.29, 0.18], 1, 0.12)); const n = b.fine ? 18 : 8; b.skin(Array.from({ length: n + 1 }, (_, i) => { const a = -0.35 + (i / n) * (Math.PI + 0.7), x = -Math.cos(a) * (r + 0.34), y = r + 0.02 + Math.sin(a) * (r + 0.30); return [V(x, Math.max(-0.1, y), -1.5), V(x, Math.max(-0.1, y), 0.10)]; }).reverse(), 0.4, 1);
    b.moved(0, 0, 0.12, 0, () => roundDoor(b, r, c, BONEY));
    // a tooth for a knocker, and a mat of fern
    b.wear(bone(1.1)); limb(b, [[0, r * 1.42, 0.2, 0.05], [0, r * 1.28, 0.24, 0.045], [0, r * 1.12, 0.22, 0.008]], 7, 2);
    for (let k = 0; k < (b.fine ? 7 : 3); k++) frond(b, V(-0.5 + k * 0.16, 0.05, 0.42), k * 0.3 - 0.9, 0.5, 0.05, 0.05, 0.20, dim(green(b), 0.8), b.fine ? 8 : 3);
  });
}
/** Windows in an eggshell: at angle a, height y. */
const peep = (b: TownBuilder, r: number, h: number, a: number, y: number, s: number): void => { b.within(new THREE.Matrix4().makeRotationY(a).setPosition(Math.sin(a) * (eggR(r, h, y) - 0.02), 0, Math.cos(a) * (eggR(r, h, y) - 0.02)), () => porthole(b, 0, y, s, false)); };
/** A roof of fronds, laid in rings from the outside in: from radius r at y0 up to the middle at y1. */
function fernRoof(b: TownBuilder, r: number, y0: number, y1: number, rings = 4): void {
  b.wear(paint([0.060, 0.062, 0.022], 1)).lathe(0, 0, [[r * 0.98, y0 - 0.02], [r * 0.52, y0 + (y1 - y0) * 0.62], [0.05, y1]], 22);
  for (let k = 0; k < rings; k++) { const t = k / rings, q = r * (1 - t * 0.92), y = y0 + (y1 - y0) * (t * 1.16), n = Math.round((b.fine ? 24 : 11) * (1 - t * 0.6)); for (let i = 0; i < n; i++) { const a = ((i + (k % 2) / 2) / n) * TAU, long = r * 0.62; frond(b, polar(a, Math.max(0.02, q - long * 0.76), y + long * 0.62), a, long, -0.42, 0.34, 0.24, k === rings - 1 || b.rnd() < 0.8 ? green(b, 0.85) : [0.17, 0.12, 0.04], b.fine ? 10 : 4); } }
}
const HOUSE_SPECK: Record<string, Tone> = { healer: [0.16, 0.30, 0.22], shop: [0.36, 0.17, 0.07], kitchen: [0.13, 0.20, 0.32], elder: [0.32, 0.15, 0.25] };

/** Sorrel's: an egg on end, its top cut off and put back on a little crooked, as one does for breakfast. */
export function healerEgg(b: TownBuilder, w: number, h: number, c: Tone): void {
  const r = w * 0.485, cut = h * 0.76;
  eggshell(b, r, h, c, { cut, speck: HOUSE_SPECK.healer, specks: 40 });
  b.wear(DARK).lathe(0, 0, [[r * 0.80, cut - 0.42], [0.001, cut - 0.40]], 20);
  // the cap: the same egg from there up, tilted
  b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.10, 0.2, -0.17)).setPosition(-0.12, 0.34, 0.05), () => { const n = b.fine ? 40 : 16, m = b.fine ? 10 : 4, P = (i: number, j: number): THREE.Vector3 => { const lo = cut + (i % 2 ? 1 : -1) * h * 0.03, y = lo + (h - lo) * (1 - (1 - j / m) ** 1.6); return polar((i / n) * TAU, Math.max(0.001, eggR(r, h, y)), y); }; b.wear(shell(c, 0.98)); b.skin(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => P(i % n, j)))); });
  porch(b, r + 0.10, 1.02, [0.10, 0.26, 0.17]); peep(b, r, h, 0.92, 3.1, 0.42); peep(b, r, h, -0.92, 3.1, 0.42); peep(b, r, h, 0, 4.5, 0.36); peep(b, r, h, 2.4, 3.0, 0.4); peep(b, r, h, -2.4, 3.6, 0.36);
  crack(b, r, h, -0.5, h * 0.72, 1.6); crack(b, r, h, 1.9, h * 0.70, 1.9);
  // bunches of leaves hung up to dry
  b.wear(ROPE).pole(V(-1.9, 2.75, r * 0.80), V(1.9, 2.75, r * 0.80), 0.012, 0.012, 4, false); for (let k = 0; k < 6; k++) { const x = -1.6 + k * 0.64; if (Math.abs(x) < 0.5) continue; for (let i = 0; i < (b.fine ? 5 : 2); i++) frond(b, V(x, 2.74, r * 0.82), i * 1.3, 0.42, -1.0, 0.15, 0.18, dim(green(b), 0.8), b.fine ? 7 : 3); }
}
/** Trudge's: an egg that has been lying on its side since yesterday, with a hole in it, and a counter in the hole. `w` along x. */
export function shopEgg(b: TownBuilder, w: number, d: number, h: number, c: Tone): void {
  const r = h * 0.53, long = w * 1.02;
  b.within(new THREE.Matrix4().makeRotationZ(Math.PI / 2 - 0.05).setPosition(long * 0.5, r * 0.88, 0), () => eggshell(b, r, long, c, { speck: HOUSE_SPECK.shop, specks: 54, sunk: 0, from: 0 }));
  // the hole, and the dark behind the counter with a lamp in it
  const z = r * 0.96, hole = Array.from({ length: 22 }, (_, i): [number, number] => { const a = (i / 22) * TAU, q = i % 2 ? 1 : 0.86; return [Math.cos(a) * 2.35 * q, 1.95 + Math.sin(a) * 1.42 * q]; });
  cutout(b, hole.map(([x, y]) => [x * 1.09, 1.95 + (y - 1.95) * 1.11] as [number, number]), 0, 1.95, z - 1.3, z, shell(dim(c, 1.1))); cutout(b, hole, 0, 1.95, z - 0.02, z + 0.02, { layer: PLAIN, tint: [0.10, 0.052, 0.022], rough: 1, weather: 0 });
  amberLump(b, -1.35, 2.62, z + 0.18, 0.15); amberLump(b, 1.35, 2.62, z + 0.18, 0.15); b.panes.push({ at: b.world(V(0, 2, z)), before: b.world(V(0, 2, z + 1)), lit: 1.3 }); b.lights.push(b.world(V(0, 2.4, z + 0.6)));
  counter(b, 0, z + 0.34, 3.5, [0.86, 0.66, 0.44]); awning(b, -2.3, 2.3, z - 0.05, 3.55, z + 1.25, 2.95, [0.50, 0.24, 0.07]);
  for (let k = 0; k < 4; k++) produce(b, -1.25 + k * 0.84, z + 0.34, 1.02, 0.34, ([[0.42, 0.40, 0.36], [0.50, 0.20, 0.05], [0.25, 0.32, 0.36], [0.44, 0.34, 0.20]] as Tone[])[k], 0.085);
  // stones for sale: very old ones
  for (const [x, s, t] of [[-3.1, 0.36, 0.4], [-2.62, 0.22, 1.9], [3.0, 0.42, 2.7], [3.55, 0.28, 0.9]] as const) b.moved(x, 0, z + 0.5, t, () => stone(b, s, 0.9, [0.80, 0.78, 0.74], 0.1));
  for (let k = 0; k < (b.fine ? 14 : 6); k++) { const a = b.rnd() * TAU; b.moved(Math.cos(a) * long * 0.46, 0, Math.sin(a) * r * 0.72, k, () => groundFern(b, 0.5 + b.rnd() * 0.4)); }
  void d;
}
/** Stodge's: half an egg with a roof of fronds over it, and a stove-pipe made of a hollow bone. */
export function kitchenEgg(b: TownBuilder, w: number, h: number, c: Tone): void {
  const r = w * 0.49, H = h * 1.12, cut = h * 0.50;
  eggshell(b, r, H, c, { cut, speck: HOUSE_SPECK.kitchen, specks: 34 });
  b.wear(DARK).lathe(0, 0, [[r * 0.9, cut - 0.3], [0.001, cut - 0.28]], 20);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.52; b.wear(bone(0.95)).pole(polar(a, r * 0.86, cut - 0.4), polar(a, r * 0.90, h * 0.66), 0.10, 0.08, 8); }
  fernRoof(b, r * 1.22, h * 0.62, h * 1.02);
  // the pipe leans; at its foot the wall is warm
  longBone(b, V(-r * 0.62, 0.3, -r * 0.78), V(-r * 0.78, h * 1.12, -r * 0.66), 0.26, 0.9); b.wear(DARK).lathe(-r * 0.785, -r * 0.655, [[0.20, h * 1.15 + 0.13], [0.001, h * 1.15 + 0.14]], 10);
  porch(b, r + 0.10, 1.0, [0.12, 0.17, 0.33]); peep(b, r, H, 0.98, 2.2, 0.40); peep(b, r, H, -0.98, 2.2, 0.40);
  // the pot outside, big enough for the whole village, and a spoon for it
  b.moved(2.35, 0, r * 0.92, 0.3, () => { b.wear(paint([0.055, 0.055, 0.062], 0.55)).lathe(0, 0, [[0.30, 0.26], [0.56, 0.36], [0.68, 0.66], [0.62, 0.94], [0.68, 1.0], [0.60, 1.0], [0.56, 0.9]], 20); b.wear(paint([0.52, 0.44, 0.30], 0.7)).lathe(0, 0, [[0.58, 0.90], [0.3, 0.93], [0.001, 0.92]], 18); for (let i = 0; i < 3; i++) { const a = i * 2.1; b.wear(bone(0.8)).pole(polar(a, 0.72, 0), polar(a, 0.44, 0.42), 0.06, 0.05, 6); } b.wear(wood(1.2)).pole(V(-0.1, 0.8, 0), V(0.5, 1.72, 0.12), 0.034, 0.03, 6); });
}
/** Granny's: an old egg with a hat of moss and ferns, a bay window and a chair for looking out of it. */
export function elderEgg(b: TownBuilder, w: number, h: number, c: Tone): void {
  const r = w * 0.49;
  eggshell(b, r, h, c, { speck: HOUSE_SPECK.elder, specks: 52 });
  // growing on top
  b.wear(paint([0.050, 0.085, 0.020], 1)); const n = b.fine ? 30 : 12; b.skin(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: 5 }, (_v, j) => { const a = ((i % n) / n) * TAU, y = h * (0.80 + 0.03 * Math.sin((i % n) * 2.3)) + (h * 1.012 - h * 0.80) * (1 - (1 - j / 4) ** 1.6); return polar(a, Math.max(0.001, eggR(r, h, Math.min(h, y)) + 0.07 * (j < 4 ? 1 : 0)), y + 0.03); })));
  for (let k = 0; k < (b.fine ? 22 : 9); k++) { const a = k * 2.4, y = h * (0.82 + 0.17 * b.rnd()); b.moved(Math.sin(a) * eggR(r, h, y) * 0.96, y - 0.05, Math.cos(a) * eggR(r, h, y) * 0.96, a, () => groundFern(b, 0.45 + b.rnd() * 0.5)); }
  porch(b, r + 0.10, 1.0, [0.27, 0.09, 0.22]); peep(b, r, h, 0.9, 2.9, 0.44); peep(b, r, h, -0.9, 2.9, 0.44); peep(b, r, h, 0.0, 4.3, 0.40); peep(b, r, h, 2.6, 3.2, 0.40); crack(b, r, h, 0.55, h * 0.68, 1.4);
  // pots with rolled-up ferns to the left and right of the door
  for (const s of [-1, 1]) b.moved(s * 1.85, 0, r * 1.0 + 0.35, 0, () => { b.wear(shell(dim(c, 0.9))).lathe(0, 0, [[0.16, 0], [0.30, 0.18], [0.32, 0.40], [0.27, 0.50], [0.24, 0.44]], 14); for (let k = 0; k < 4; k++) crosier(b, Math.sin(k * 1.7) * 0.10, Math.cos(k * 1.7) * 0.10, 0.36, 0.7 + k * 0.12, k * 1.7); });
}
export const healerBoard = (b: TownBuilder): void => { healerSign(b, 2.35, 0.42); b.wear(paint([0.62, 0.05, 0.05], 0.6)); for (const s of [-1, 1]) b.box(0, 2.35, s * 0.058, 0.14, 0.46, 0.015).box(0, 2.35, s * 0.058, 0.46, 0.14, 0.015); };

/** A nest: twigs laid round, a rim of ferns and down in the middle; `r` to its outer edge. */
export function nest(b: TownBuilder, r: number, h: number): void {
  const n = b.fine ? Math.round(46 + r * 26) : Math.round(20 + r * 14);
  b.wear(paint(b.fine ? [0.075, 0.048, 0.026] : [0.20, 0.135, 0.075], 1)); b.lathe(0, 0, [[r * 0.98, -0.1], [r * 1.0, h * 0.45], [r * 0.90, h * 0.94], [r * 0.76, h * 0.92], [r * 0.62, h * 0.36], [0.001, h * 0.20]], 30);
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + b.rnd(), t = b.rnd(), q = r * (0.80 + 0.22 * Math.sin(Math.PI * t)), y = h * (0.08 + 0.92 * t), long = (0.30 + b.rnd() * 0.35) * (1 + 0.6 / r), v = 0.7 + b.rnd() * 0.7, w = 0.028 + 0.012 * r;
    b.wear(b.rnd() < 0.8 ? wood(v) : paint(dim([0.30, 0.22, 0.12], v), 0.95)); const p = (e: number, up: number, o: number): [number, number, number, number] => [Math.sin(a + e) * (q + o), Math.max(0.03, y + up), Math.cos(a + e) * (q + o), w];
    limb(b, [p(-long, (b.rnd() - 0.5) * 0.35, 0.10 * r * b.rnd()), p(0, 0, 0.02 * r), p(long, (b.rnd() - 0.5) * 0.35, 0.12 * r * b.rnd())], 5, 2);
  }
  for (let k = 0; k < (b.fine ? Math.round(9 * r) : Math.round(4 * r)); k++) { const a = b.rnd() * TAU; frond(b, polar(a, r * 0.80, h * 0.88), a + (b.rnd() - 0.5) * 2.4, 0.5 + 0.16 * r, 0.42, 0.7, 0.2, b.rnd() < 0.7 ? green(b, 0.8) : [0.20, 0.13, 0.04], b.fine ? 9 : 4); }
  for (let k = 0; k < (b.fine ? 40 : 10) * Math.min(2.4, r); k++) { const a = b.rnd() * TAU, q = r * 0.62 * Math.sqrt(b.rnd()); b.leaf(polar(a, q, h * (0.26 + 0.34 * (q / r)) + 0.05), V(b.rnd() - 0.5, 1, b.rnd() - 0.5).normalize(), 0.16 + b.rnd() * 0.14, [0.50, 0.46, 0.38]); }
}
/** Small eggs in a small nest. `odd` = one of them is a ball. */
export function smallNest(b: TownBuilder, r: number, eggs: number, odd = false): void {
  nest(b, r, 0.62);
  const tones: Tone[] = [[0.66, 0.60, 0.48], [0.52, 0.60, 0.56], [0.66, 0.54, 0.44], [0.58, 0.58, 0.66]];
  for (let k = 0; k < eggs; k++) { const a = k * 2.4 + 0.5, q = eggs > 1 ? r * 0.40 * Math.sqrt((k + 0.4) / eggs) * 1.25 : 0, s = 0.27 + 0.03 * (k % 3), x = Math.sin(a) * q, z = Math.cos(a) * q; if (odd && k === eggs - 1) { b.moved(x, 0.24, z, 0.6, () => { b.wear(paint([0.56, 0.05, 0.04], 0.4)); ball(b, 0, s, 0, s * 0.98, 16); b.wear(paint([0.68, 0.64, 0.56], 0.4)).lathe(0, 0, [[s * 0.93, s * 0.75], [s * 1.0, s], [s * 0.93, s * 1.25]], 18); }); } else b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((b.rnd() - 0.5) * 0.6, a, (b.rnd() - 0.5) * 0.6)).setPosition(x, 0.22, z), () => eggshell(b, s, s * 2.5, tones[k % 4], { speck: [0.24, 0.13, 0.07], specks: b.fine ? 12 : 4, sunk: 0, from: 0 })); }
}
/** The Big Egg: nobody has hatched out of it yet. It wears what Purl has finished so far. */
export function bigEgg(b: TownBuilder, nestR: number, r: number, h: number): void {
  nest(b, nestR, 1.35);
  b.moved(0, 0.18, 0, 0.4, () => {
    eggshell(b, r, h, [0.72, 0.68, 0.55], { speck: [0.10, 0.22, 0.22], specks: 70, sunk: 0.06, from: 0 });
    const at = (y: number): number => eggR(r, h, y, 0.06) + 0.03, stripes = [0, 0, 1, 2, 2, 1, 3, 3, 1, 0, 0, 1, 4, 1, 2, 2];
    knit(b, at, 0.35, h * 0.50, 0.30, (k) => YARN[stripes[k % stripes.length]]);
    // a hem, and buttons down the front
    knit(b, (y) => at(y) + 0.05, h * 0.50, h * 0.545, 0.16, () => YARN[1]);
    for (let k = 0; k < 4; k++) { const y = 1.35 + k * 0.62, a = -0.4, R = at(y) + 0.12; b.within(new THREE.Matrix4().makeRotationY(a).setPosition(Math.sin(a) * R, y, Math.cos(a) * R), () => { cutout(b, oval(0, 0, 0.17, 0.17, b.fine ? 18 : 8), 0, 0, -0.05, 0.05, bone(1.15, 0)); for (const s of [-1, 1]) cutout(b, oval(s * 0.05, 0, 0.025, 0.025, 8), s * 0.05, 0, 0.05, 0.055, DARK); }); }
    // the hat
    knit(b, (y) => at(y) + 0.02, h * 0.80, h * 0.985, 0.26, (k) => YARN[[1, 1, 3, 3, 0, 0, 2][k % 7]]); knit(b, (y) => at(y) + 0.10, h * 0.785, h * 0.835, 0.18, () => YARN[2]);
    pompom(b, 0, h + 0.42, 0, 0.62, YARN[0]);
    crack(b, r, h, -0.1, h * 0.76, 0.9);
  });
  // amber on the rim of the nest, so that nobody knocks against the egg in the dark; the bone each lump sits in keeps it from rolling off
  for (const e of [-0.9, 0.5, 2.3, 3.8]) {
    const q = polar(e, nestR * 0.84, 1.62);
    b.wear(bone(1)); for (let i = 0; i < 3; i++) { const g = (i / 3) * TAU + e; limb(b, [[q.x + Math.sin(g) * 0.12, 1.02, q.z + Math.cos(g) * 0.12, 0.05], [q.x + Math.sin(g) * 0.30, 1.42, q.z + Math.cos(g) * 0.30, 0.04], [q.x + Math.sin(g) * 0.24, 1.80, q.z + Math.cos(g) * 0.24, 0.012]], 6, 3); }
    amberLump(b, q.x, q.y, q.z, 0.27); b.lights.push(b.world(V(q.x, 1.75, q.z)));
  }
  // a ladder, a basket of wool and the end of the thread
  b.moved(Math.sin(0.62) * (nestR - 0.1), 0, Math.cos(0.62) * (nestR - 0.1), 0.62, () => { b.wear(wood(1.1)); for (const s of [-1, 1]) b.pole(V(s * 0.30, 0, 0.62), V(s * 0.24, 2.5, -0.5), 0.045, 0.04, 7); for (let k = 0; k < 6; k++) { const t = (k + 0.7) / 6.6; b.pole(V(-0.31, 2.5 * t, 0.62 - 1.12 * t), V(0.31, 2.5 * t, 0.62 - 1.12 * t), 0.03, 0.03, 6); } });
  b.moved(nestR * 0.86, 0, nestR * 0.72, 0, () => { b.wear(paint([0.36, 0.24, 0.11], 0.95)).lathe(0, 0, [[0.34, 0], [0.44, 0.24], [0.48, 0.46], [0.42, 0.46], [0.36, 0.2]], 18); for (let i = 0; i < 5; i++) { b.wear(paint(YARN[i], 0.97)); ball(b, Math.sin(i * 1.3) * 0.20, 0.46 + (i === 4 ? 0.15 : 0), Math.cos(i * 1.3) * 0.20, 0.17, 12); } b.wear(paint(YARN[0], 0.97)); limb(b, [[0.2, 0.55, 0.3, 0.02], [0.5, 0.02, 0.5, 0.02], [0.2, 0.02, 0.9, 0.02], [-0.5, 0.02, 0.7, 0.02], [-1.3, 0.02, 0.9, 0.02]], 5, 5); });
}
/** The sack with the letters for the big ones. */
export function mailSack(b: TownBuilder): void {
  b.wear(paint([0.36, 0.26, 0.14], 0.97)); const n = b.fine ? 26 : 10; b.skin(Array.from({ length: n + 1 }, (_, i) => [[0.62, -0.02], [0.76, 0.24], [0.72, 0.72], [0.50, 1.12], [0.34, 1.26], [0.46, 1.46], [0.42, 1.46], [0.30, 1.22]].map(([r, y], j) => polar(((i % n) / n) * TAU, r * (1 + 0.05 * Math.sin((i % n) * 1.9 + j)), y))));
  b.wear(ROPE).lathe(0, 0, [[0.36, 1.21], [0.40, 1.26], [0.36, 1.31]], 14);
  for (let k = 0; k < (b.fine ? 16 : 7); k++) { const top = k < (b.fine ? 8 : 4), a = b.rnd() * TAU, q = top ? 0.2 * b.rnd() : 0.8 + b.rnd() * 0.5; b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(top ? 0.3 * b.rnd() : -Math.PI / 2 + 0.05, b.rnd() * 6, top ? (b.rnd() - 0.5) * 0.9 : 0, 'YXZ')).setPosition(Math.sin(a) * q, top ? 1.42 + b.rnd() * 0.14 : 0.03 + k * 0.004, Math.cos(a) * q), () => { b.wear(paint(dim([0.66, 0.60, 0.47], 0.85 + b.rnd() * 0.3), 0.9)).box(0, 0, 0, 0.40, 0.27, 0.014); b.wear(paint([0.5, 0.05, 0.05], 0.5)); cutout(b, oval(0, 0, 0.035, 0.035, 8), 0, 0, 0, 0.012, paint([0.5, 0.05, 0.05], 0.5)); }); }
}
/** A thigh bone on two vertebrae: to sit on, along x. */
export function boneBench(b: TownBuilder): void {
  for (const s of [-1, 1]) b.moved(s * 0.62, 0.20, 0, Math.PI / 2, () => vertebra(b, 0.46, 0.0, 0.5, 0.92));
  longBone(b, V(-0.95, 0.50, 0), V(0.95, 0.50, 0), 0.155);
}
/** A lamp: a rib stuck in the ground, and a lump of amber hung from its end. */
export function boneLamp(b: TownBuilder): void {
  b.wear(bone(1.02)); limb(b, [[0, -0.3, -0.06, 0.10], [-0.0, 0.9, -0.20, 0.095], [0, 1.95, -0.14, 0.078], [0, 2.62, 0.16, 0.060], [0, 2.74, 0.52, 0.034]], 9, 4, 0.7);
  b.moved(0, 0, -0.08, 0.7, () => stone(b, 0.24, 0.6, [0.86, 0.80, 0.70], 0.3)); b.wear(ROPE).pole(V(0, 2.72, 0.50), V(0, 2.46, 0.50), 0.010, 0.010, 4, false);
  amberLump(b, 0, 2.20, 0.50, 0.19); b.lights.push(b.world(V(0, 2.2, 0.5)));
}
/** A fence of small ribs with a cord, along x. */
export function ribFence(b: TownBuilder, long: number): void {
  const n = Math.max(2, Math.round(long / 1.05)), at = (i: number): number => (i / n - 0.5) * long; for (let i = 0; i <= n; i++) { const h = 0.84 + b.rnd() * 0.22; b.wear(bone(0.88 + b.rnd() * 0.2)); limb(b, [[at(i), -0.15, 0, 0.055], [at(i), h * 0.55, 0.10, 0.052], [at(i) + 0.03, h, -0.03, 0.022]], 6, 3); }
  b.wear(ROPE); for (let i = 0; i < n; i++) limb(b, [[at(i), 0.62, 0.07, 0.016], [(at(i) + at(i + 1)) / 2, 0.50, 0.07, 0.016], [at(i + 1), 0.62, 0.07, 0.016]], 4, 3);
}
/** Swatches on a line, from one house to the other, along x: every colour once, before one decides. */
export function swatches(b: TownBuilder, long: number, sag: number): void {
  const n = 13, p = (t: number): THREE.Vector3 => V((t - 0.5) * long, -4 * sag * t * (1 - t), 0); for (let i = 0; i < 18; i++) { b.wear(ROPE).pole(p(i / 18), p((i + 1) / 18), 0.012, 0.012, 4, false); }
  for (let i = 0; i < n; i++) { const a = p((i + 0.2) / n), c = p((i + 0.8) / n), t = YARN[(i * 2 + (i % 3)) % 5], u = YARN[(i + 2) % 5], m = b.fine ? 6 : 3; b.cloth(Array.from({ length: m + 1 }, (_, x) => Array.from({ length: m + 1 }, (_v, y) => a.clone().lerp(c, x / m).add(V(0, -0.62 * (1 - y / m), 0)))), (_x, y) => (i % 3 === 0 && (y >> 1) % 2 ? u : t).map((v) => v * (b.fine ? 1 : 1.3)) as Tone, 0.05, (_i, j) => 1 - j / m); }
}
/** The jaw on end that leads to Fern Deep: `half` = from its middle to the bone, `h` high. */
export function toothgate(b: TownBuilder, half: number, h: number): void {
  const line: [number, number, number, number][] = [[-half - 0.55, -0.8, 0, 0.74], [-half - 0.95, h * 0.20, 0.05, 0.62], [-half - 0.62, h * 0.52, 0.10, 0.60], [-half * 0.58, h * 0.84, 0.05, 0.64], [0, h * 0.985, 0, 0.74]], all = [...line, ...line.slice(0, -1).reverse().map(([x, y, z, r]) => [-x, y, z, r] as [number, number, number, number])];
  b.wear(bone(1, 0.24)); limb(b, all, 14, 6, 0.85); for (const s of [-1, 1]) { b.moved(s * (half + 0.7), 0, 0, 0, () => ball(b, 0, 0.1, 0, 0.98, 14, 0.8)); }
  const curve = new THREE.CatmullRomCurve3(all.map(([x, y, z]) => V(x, y, z)), false, 'centripetal');
  teeth(b, (t) => { const k = 0.20 + 0.60 * t, p = curve.getPoint(k), d = V(-p.x * 0.55, (h * 0.42 - p.y) * 0.8 - 0.5, 0).normalize(); return { p: p.addScaledVector(d, 0.42), d }; }, 11, (t) => 0.62 + 1.05 * Math.sin(Math.PI * t) ** 0.7);
  // ferns that have settled on it, and two lamps
  for (let k = 0; k < (b.fine ? 16 : 7); k++) { const p = curve.getPoint(0.16 + 0.68 * b.rnd()); b.moved(p.x, p.y + 0.5, p.z + (b.rnd() - 0.5) * 0.5, k, () => groundFern(b, 0.5 + b.rnd() * 0.5)); }
  for (const s of [-1, 1]) { const p = curve.getPoint(s < 0 ? 0.27 : 0.73); b.wear(ROPE).pole(V(p.x, p.y, p.z + 0.6), V(p.x, 2.75, p.z + 0.6), 0.012, 0.012, 4, false); amberLump(b, p.x, 2.45, p.z + 0.6, 0.20); b.lights.push(b.world(V(p.x, 2.45, p.z + 0.6))); }
}

// ------------------------------------------------------------------------------------------------
// The Long Skeleton: origin at the middle of the path, +z = south, as on the map
// ------------------------------------------------------------------------------------------------

/** A flat piece of bone lying down: an outline in x and z, from y0 to y1. */
function slab(b: TownBuilder, line: readonly (readonly [number, number])[], y0: number, y1: number, look: Look): void {
  b.within(new THREE.Matrix4().makeRotationX(-Math.PI / 2), () => cutout(b, line.map(([x, z]) => [x, -z] as [number, number]), line.reduce((s, q) => s + q[0], 0) / line.length, -line.reduce((s, q) => s + q[1], 0) / line.length, y0, y1, look));
}
/** The tail across the river: from z0 (south, its tip) to z1. One walks on the wings of the vertebrae. */
export function tailBridge(b: TownBuilder, z0: number, z1: number): void {
  const n = 9, step = (z0 - z1) / n;
  for (let k = 0; k < n; k++) {
    const z = z0 - (k + 0.5) * step, s = 1 + k * 0.035, w = 3.15 * s, d = step * 0.5, m = b.fine ? 7 : 3, side = (e: number): [number, number][] => Array.from({ length: m + 1 }, (_, i) => { const t = i / m, q = Math.sin(Math.PI * t); return [e * (w * (0.80 + 0.22 * q ** 1.5)), e * d * 0.97 * (1 - 2 * t)] as [number, number]; });
    b.moved(0, 0, z, (k % 2 ? 0.025 : -0.02), () => {
      const K = 0.92 + 0.12 * Math.sin(k * 2.3); slab(b, [...side(1), ...side(-1)], -0.30, -0.012, bone(K, 0.12));
      // the ridge that everybody's feet have worn down
      b.wear(bone(K * 0.86, 0.1)).box(0, -0.004, 0, 0.34, 0.012, d * 1.6);
      b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, -1.05 * s, 0), () => b.wear(bone(K * 0.9, 0.3)).lathe(0, 0, [[0.001, -d * 0.98], [0.86 * s, -d * 0.98], [0.92 * s, -d * 0.8], [0.66 * s, -d * 0.2], [0.66 * s, d * 0.2], [0.92 * s, d * 0.8], [0.86 * s, d * 0.98], [0.001, d * 0.98]], 16));
      b.wear(bone(K * 0.85, 0.35)); limb(b, [[0, -1.7 * s, 0, 0.26], [0, -2.5 * s, 0.35, 0.18], [0, -3.0 * s, 0.6, 0.10]], 7, 3);
      for (const e of [-1, 1]) { b.wear(bone(K, 0.1)); limb(b, [[e * w * 0.95, -0.2, 0, 0.22], [e * w * 1.02, 0.34, 0.06, 0.15], [e * w * 1.05, 0.86 + 0.02 * k, 0.24, 0.10], [e * w * 1.05, 1.0 + 0.02 * k, 0.30, 0.03]], 8, 3, 0.75); limb(b, [[e * w * 0.5, -0.32, 0, 0.30], [e * 0.6, -0.72, 0, 0.40]], 7, 2); }
    });
  }
  b.wear(ROPE); for (const e of [-1, 1]) for (let k = 0; k + 1 < n; k++) { const A = z0 - (k + 0.5) * step, w0 = 3.15 * (1 + k * 0.035) * 1.05, w1 = 3.15 * (1 + (k + 1) * 0.035) * 1.05; limb(b, [[e * w0, 0.82, A + 0.2, 0.022], [e * (w0 + w1) * 0.5, 0.62, A - step / 2 + 0.2, 0.022], [e * w1, 0.82, A - step + 0.2, 0.022]], 5, 4); }
}
/** The hips over the path, the thighs beside it, and two feet somebody could take a bath in. `y` = height of the spine. */
export function hips(b: TownBuilder, y: number): void {
  for (let k = -2; k <= 2; k++) b.moved(0, y - Math.max(0, k) * 0.35, k * 1.15, 0, () => vertebra(b, 1.35, 0.9, 0.7));
  for (const s of [-1, 1]) {
    b.wear(bone(1)); limb(b, [[s * 0.7, y + 0.1, 0.6, 0.55], [s * 2.2, y + 0.5, 0.4, 0.95], [s * 3.9, y - 0.5, 0.1, 1.05], [s * 4.8, y - 1.9, 0, 0.70]], 12, 4, 0.42);
    limb(b, [[s * 4.7, y - 1.7, 0, 0.55], [s * 4.6, y - 3.0, -1.5, 0.36], [s * 3.9, y - 4.1, -2.7, 0.26], [s * 3.5, y - 4.5, -3.1, 0.34]], 9, 4); limb(b, [[s * 4.7, y - 1.7, 0, 0.55], [s * 4.7, y - 3.0, 1.5, 0.32], [s * 4.0, y - 4.2, 2.6, 0.24], [s * 3.6, y - 4.5, 3.0, 0.30]], 9, 4);
    ball(b, s * 4.95, y - 1.9, 0, 0.62, 14);
    longBone(b, V(s * 5.2, y - 2.0, -0.1), V(s * 6.1, 2.75, -0.9), 0.46); longBone(b, V(s * 6.1, 2.55, -0.9), V(s * 5.7, 0.35, 0.2), 0.36, 0.96); longBone(b, V(s * 6.35, 2.5, -0.7), V(s * 6.0, 0.4, 0.4), 0.17, 0.92);
    for (let k = -1; k <= 1; k++) { b.wear(bone(0.94, 0.3)); limb(b, [[s * 5.7 + k * 0.42, 0.42, -0.1, 0.30], [s * 5.7 + k * 0.75, 0.30, -1.1, 0.24], [s * 5.7 + k * 0.95, 0.12, -1.9, 0.22], [s * 5.7 + k * 1.05, -0.05, -2.5, 0.06]], 8, 3); }
  }
  for (let k = 0; k < (b.fine ? 9 : 4); k++) b.moved((b.rnd() - 0.5) * 6.6, y + 0.72 + b.rnd() * 0.1, (b.rnd() - 0.5) * 1.6, k, () => groundFern(b, 0.5 + b.rnd() * 0.5));
}
/** One pair of ribs with the vertebra that carries them. `y` = height of the spine there. */
export function ribPair(b: TownBuilder, y: number, half: number, i: number): void {
  b.moved(0, y, 0, 0, () => vertebra(b, 1.62, 1.25 - 0.07 * Math.abs(i - 2), 0.75));
  for (const s of [-1, 1]) {
    const w = half + 0.72 - 0.12 * Math.abs(i - 2.5); b.wear(bone(0.90 + 0.12 * ((i * 7 + (s > 0 ? 3 : 0)) % 4) / 3, 0.22));
    limb(b, [[s * 0.55, y - 0.05, 0, 0.30], [s * 2.0, y + 0.18, 0.10, 0.31], [s * (w - 0.9), y - 1.35, 0.26, 0.33], [s * (w + 0.15), y * 0.55, 0.34, 0.32], [s * w, y * 0.27, 0.22, 0.29], [s * half, 0.05, 0, 0.27], [s * (half - 0.35), -0.7, -0.1, 0.22]], 10, 4, 0.62);
    if (b.fine || i % 2) for (let k = 0; k < 2; k++) { const t = 0.2 + 0.5 * b.rnd(); b.moved(s * (0.8 + (w - 0.9) * t * 1.3), y + 0.40 - 1.5 * Math.max(0, t - 0.35), 0.12, k * 2, () => groundFern(b, 0.42 + b.rnd() * 0.4)); }
  }
}
/** A vertebra between the ribs or in the neck, with small ribs of its own. */
export function neckBone(b: TownBuilder, y: number, s: number, tilt: number): void { b.within(new THREE.Matrix4().makeRotationX(tilt).setPosition(0, y, 0), () => { vertebra(b, s, 0.62, 0.72); for (const e of [-1, 1]) { b.wear(bone(0.94)); limb(b, [[e * 0.5 * s, 0.1 * s, 0, 0.12 * s], [e * 0.72 * s, -0.42 * s, 0.35 * s, 0.09 * s], [e * 0.66 * s, -0.8 * s, 0.9 * s, 0.02]], 6, 3); } }); }
/** Shoulder blade, arm and hand, outside the ribs on side s. */
export function shoulder(b: TownBuilder, s: number, y: number): void {
  b.wear(bone(0.98, 0.2)); limb(b, [[s * 3.0, y + 0.5, 2.6, 0.40], [s * 4.6, y - 0.7, 1.4, 0.85], [s * 5.8, y - 2.4, 0.2, 0.62], [s * 6.1, y - 3.5, -0.5, 0.50]], 10, 4, 0.4);
  longBone(b, V(s * 6.2, y - 3.6, -0.5), V(s * 7.0, 2.5, 0.7), 0.34); longBone(b, V(s * 7.0, 2.35, 0.7), V(s * 6.7, 0.35, -0.6), 0.25, 0.95); longBone(b, V(s * 7.25, 2.3, 0.6), V(s * 7.0, 0.35, -0.5), 0.17, 0.95);
  for (let k = -1; k <= 1; k++) { b.wear(bone(0.92, 0.3)); limb(b, [[s * 6.8 + k * 0.3, 0.32, -0.7, 0.19], [s * 6.8 + k * 0.6, 0.16, -1.5, 0.15], [s * 6.8 + k * 0.75, -0.05, -2.1, 0.04]], 7, 3); }
}
/** The skull: one goes in where the neck was and out between the teeth. Its back at the origin, its nose to -z, `long` metres of it. */
export function skull(b: TownBuilder, long: number): void {
  const L = long, z = (t: number): number => -t * L, K = bone(1.02, 0.2);
  for (const s of [-1, 1]) {
    // lower jaw: two halves lying on the ground, the chin is still in the earth
    b.wear(K); limb(b, [[s * 4.5, 2.5, z(-0.01), 0.42], [s * 4.75, 1.5, z(0.05), 0.80], [s * 4.75, 0.85, z(0.25), 0.78], [s * 4.55, 0.55, z(0.55), 0.66], [s * 4.25, 0.35, z(0.85), 0.62], [s * 4.05, -0.10, z(1.05), 0.55], [s * 3.8, -0.8, z(1.16), 0.40]], 12, 5, 0.72);
    teeth(b, (t) => { const k = 0.30 + 0.66 * t; return { p: V(s * (4.60 - 0.5 * k), 1.30 - 0.85 * k, z(k)), d: V(-s * 0.10, 1, 0.12).normalize() }; }, 9, (t, i) => 0.62 + 0.42 * Math.sin(Math.PI * t) + (i % 2) * 0.12);
    // upper jaw, cheek and temple
    b.wear(K);
    limb(b, [[s * 4.6, 3.0, z(0.0), 0.50], [s * 4.3, 4.6, z(0.01), 0.52], [s * 3.2, 6.0, z(0.04), 0.56], [s * 1.8, 6.6, z(0.07), 0.5]], 10, 4); limb(b, [[s * 4.7, 3.9, z(0.27), 0.42], [s * 4.35, 5.0, z(0.24), 0.40], [s * 3.1, 6.3, z(0.22), 0.55]], 10, 4); limb(b, [[s * 4.55, 4.2, z(0.50), 0.55], [s * 4.0, 5.2, z(0.47), 0.44], [s * 2.9, 6.1, z(0.45), 0.55]], 10, 4); limb(b, [[s * 3.9, 4.4, z(0.72), 0.58], [s * 3.2, 5.0, z(0.70), 0.42], [s * 2.1, 5.5, z(0.68), 0.50]], 10, 4);
    // brow, and a horn on it
    limb(b, [[s * 2.9, 6.5, z(0.18), 0.38], [s * 3.35, 6.75, z(0.32), 0.62], [s * 2.9, 6.35, z(0.47), 0.40]], 10, 4); limb(b, [[s * 3.0, 6.9, z(0.28), 0.42], [s * 3.4, 7.7, z(0.25), 0.26], [s * 3.5, 8.3, z(0.19), 0.05]], 9, 4);
    teeth(b, (t) => { const k = 0.42 + 0.60 * t, x = k < 0.6 ? 4.45 : 4.45 - 3.6 * ((k - 0.6) / 0.42) ** 1.35; return { p: V(s * x, 3.55 + 0.45 * Math.max(0, k - 0.5), z(Math.min(1.0, k))), d: V(-s * 0.05, -1, 0.10).normalize() }; }, 10, (t, i) => (0.95 + 0.62 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + (i % 2) * 0.16) * (t > 0.8 ? 0.74 : 1));
    b.wear(DARK); cutout(b, oval(s * 0.75, 5.15, 0.30, 0.20, 12, s * 0.4), s * 0.75, 5.15, z(1.03) - 0.1, z(1.03) - 0.06, DARK, true);
  }
  // the upper jaw goes round the nose in one piece
  const jaw = [[4.6, 3.6, z(0.02), 0.62], [4.75, 3.7, z(0.16), 0.55], [4.75, 3.95, z(0.34), 0.62], [4.35, 4.0, z(0.60), 0.78], [3.3, 4.2, z(0.86), 0.80], [1.7, 4.45, z(1.0), 0.76]] as const;
  b.wear(K); archLimb(b, [...jaw.map(([x, y, q, r]) => [-x, y, q, r] as [number, number, number, number]), [0, 4.55, z(1.035), 0.74], ...[...jaw].reverse()], 12, 5, 0.8);
  // the roof from the back of the head to the nose
  b.wear(K); limb(b, [[0, 6.55, z(-0.02), 0.42], [0, 7.0, z(0.10), 0.52], [0, 6.95, z(0.30), 0.46], [0, 6.35, z(0.52), 0.42], [0, 5.65, z(0.78), 0.46], [0, 5.05, z(1.0), 0.50], [0, 4.85, z(1.05), 0.30]], b.fine ? 20 : 12, 5, 4.6);
  limb(b, [[0, 7.3, z(0.02), 0.3], [0, 7.75, z(0.12), 0.42], [0, 7.5, z(0.30), 0.34], [0, 6.7, z(0.55), 0.3], [0, 5.9, z(0.8), 0.24]], 9, 4, 0.8);
  for (let k = 0; k < (b.fine ? 18 : 8); k++) { const t = b.rnd() * 0.75; b.moved((b.rnd() - 0.5) * 3.6, 7.15 - 1.2 * t * t - 0.2, z(t), k, () => groundFern(b, 0.45 + b.rnd() * 0.6)); }
  // two lamps under the palate, so that nobody misses the way out
  for (const s of [-1, 1]) { b.wear(ROPE).pole(V(s * 2.6, 6.2, z(0.42)), V(s * 2.6, 3.75, z(0.42)), 0.014, 0.014, 4, false); amberLump(b, s * 2.6, 3.42, z(0.42), 0.22); b.lights.push(b.world(V(s * 2.6, 3.42, z(0.42)))); }
}

// ------------------------------------------------------------------------------------------------
// The boneyard, and small things
// ------------------------------------------------------------------------------------------------

/** Somebody half dug out: a back, ribs and a head that sticks out of the earth; `w` along x, `d` across. Pegs and a cord round it. */
export function halfDug(b: TownBuilder, w: number, d: number): void {
  const n = b.fine ? 13 : 7, y = -0.30, at = (t: number): THREE.Vector3 => V((t - 0.5) * w * 0.84, y + 0.16 * Math.sin(t * 5), Math.sin(t * 3.4 + 0.4) * d * 0.16);
  for (let i = 0; i < n; i++) { const t = i / (n - 1), p = at(t); b.moved(p.x, p.y, p.z, Math.PI / 2 + 0.3 * Math.cos(t * 3.4), () => vertebra(b, 0.62 - 0.36 * t, 0.7, 0.6, 0.95)); }
  for (let i = 0; i < 7; i++) { const t = 0.20 + i * 0.062, p = at(t), h = 1.25 - 0.16 * Math.abs(i - 2.5); for (const s of [-1, 1]) { b.wear(bone(0.92 + b.rnd() * 0.12)); limb(b, [[p.x, p.y + 0.1, p.z + s * 0.12, 0.085], [p.x + 0.05, p.y + h * 0.55, p.z + s * d * 0.17, 0.085], [p.x + 0.10, p.y + h, p.z + s * d * 0.20, 0.075], [p.x + 0.12, p.y + h * 1.18, p.z + s * d * 0.13, 0.03]], 7, 3, 0.7); } }
  // the head: long, friendly, with a round eye
  const q = at(0); b.moved(q.x - 0.75, y, q.z, 0.35, () => { b.wear(bone(1.04, 0.1)); limb(b, [[0.45, 0.22, 0, 0.28], [0.05, 0.34, 0, 0.42], [-0.55, 0.25, 0, 0.30], [-1.05, 0.14, 0, 0.20], [-1.25, 0.10, 0, 0.08]], 11, 4, 0.8); for (const s of [-1, 1]) { b.within(new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI).setPosition(0, 0.44, s * 0.30), () => cutout(b, oval(0, 0, 0.12, 0.13, 12), 0, 0, -0.1, 0.035, DARK)); } });
  b.wear(ROPE); const c: [number, number][] = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  c.forEach(([x, z], i) => { const [e, g] = c[(i + 1) % 4], m = Math.round(Math.hypot(e - x, g - z) / 2.2); for (let k = 0; k < m; k++) { const p = (t: number): [number, number] => [x + (e - x) * t, z + (g - z) * t], [ax, az] = p(k / m), [bx, bz] = p((k + 1) / m); b.wear(wood(1.1)).pole(V(ax, -0.2, az), V(ax, 0.62, az), 0.035, 0.028, 6); b.wear(ROPE); limb(b, [[ax, 0.54, az, 0.013], [(ax + bx) / 2, 0.44, (az + bz) / 2, 0.013], [bx, 0.54, bz, 0.013]], 4, 3); } });
  // a bucket, a trowel and a list
  b.moved(w * 0.30, -0.5, -d * 0.28, 0, () => { b.wear(paint([0.13, 0.22, 0.28], 0.5)).lathe(0, 0, [[0.14, 0], [0.19, 0.30], [0.17, 0.30], [0.12, 0.05]], 12); b.wear(wood()).pole(V(0.4, 0.05, 0.2), V(0.62, 0.10, 0.34), 0.02, 0.02, 6); b.wear(paint([0.3, 0.31, 0.33], 0.35)).box(0.70, 0.10, 0.39, 0.18, 0.02, 0.10); });
}
/** A stone that somebody has split: inside lies an old shell, wound up. */
export function shellStone(b: TownBuilder, s: number): void {
  stone(b, s, 0.8, [0.92, 0.80, 0.62], 0.2);
  b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.5, 0, 0)).setPosition(0, s * 0.62, s * 0.62), () => { b.wear(bone(0.86, 0)); cutout(b, oval(0, 0, s * 0.62, s * 0.58, 18), 0, 0, -0.3 * s, 0, shell([0.44, 0.34, 0.22])); b.wear(shell([0.60, 0.44, 0.26])); limb(b, Array.from({ length: b.fine ? 40 : 14 }, (_, i, k = i / (b.fine ? 39 : 13)) => { const a = k * TAU * 2.6, q = s * 0.40 * Math.exp(-k * 1.9); return [Math.cos(a) * q, Math.sin(a) * q, 0.03 * s, s * 0.125 * Math.exp(-k * 1.8) * (1 + 0.12 * Math.sin(i * 2.4))] as [number, number, number, number]; }), 7, 1); });
}
/** Paolo's easel, with a monster on it that turned out friendly. Looks to +z. */
export function easel(b: TownBuilder): void {
  b.wear(wood(1.15)); b.pole(V(-0.55, 0, 0.18), V(-0.10, 2.15, -0.05), 0.032, 0.026, 6).pole(V(0.55, 0, 0.18), V(0.10, 2.15, -0.05), 0.032, 0.026, 6).pole(V(0, 0, -0.62), V(0, 2.1, -0.06), 0.032, 0.026, 6).box(0, 0.82, 0.14, 1.2, 0.07, 0.14);
  b.within(new THREE.Matrix4().makeRotationX(-0.09).setPosition(0, 0.86, 0.13), () => {
    b.wear(paint([0.62, 0.57, 0.45], 0.9)).box(0, 0.52, 0, 1.24, 1.02, 0.04); b.wear(paint([0.20, 0.36, 0.46], 0.9)).box(0, 0.52, 0.022, 1.12, 0.90, 0.004);
    const g: Look = paint([0.16, 0.36, 0.09], 0.85); cutout(b, oval(0.02, 0.42, 0.42, 0.34, 22), 0.02, 0.42, 0.02, 0.030, g); for (const s of [-1, 1]) { cutout(b, oval(0.02 + s * 0.17, 0.70, 0.12, 0.13, 14), 0.02 + s * 0.17, 0.70, 0.02, 0.031, g); cutout(b, oval(0.02 + s * 0.17, 0.71, 0.075, 0.085, 12), 0.02 + s * 0.17, 0.71, 0.03, 0.034, paint([0.7, 0.68, 0.6], 0.8)); cutout(b, oval(0.02 + s * 0.16, 0.70, 0.035, 0.045, 10), 0.02 + s * 0.16, 0.70, 0.034, 0.037, DARK); }
    b.wear(paint([0.36, 0.03, 0.03], 0.8)); for (let i = 0; i < 9; i++) { const t = i / 8 - 0.5; b.box(0.02 + t * 0.50, 0.33 + t * t * 0.42, 0.034, 0.075, 0.030, 0.006); } for (const x of [-0.12, 0.0, 0.13]) cutout(b, [[x - 0.03, 0.335], [x + 0.03, 0.335], [x, 0.265]].reverse() as [number, number][], x, 0.31, 0.034, 0.040, paint([0.72, 0.70, 0.62], 0.8));
  });
  // pots of paint on the ground
  for (const [x, z, c] of [[-0.75, 0.5, [0.16, 0.36, 0.09]], [-0.55, 0.72, [0.5, 0.05, 0.04]], [-0.9, 0.78, [0.10, 0.22, 0.42]]] as const) { b.wear(paint([0.40, 0.34, 0.26], 0.7)).lathe(x, z, [[0.08, 0], [0.10, 0.15], [0.085, 0.15]], 10); b.wear(paint(c as unknown as Tone, 0.4)).lathe(x, z, [[0.086, 0.13], [0.001, 0.135]], 10); }
}
/** Drizzle's look-out: a crate, a telescope that looks up, and an umbrella against falling stones. */
export function lookout(b: TownBuilder): void {
  b.wear(wood(1)); for (let i = 0; i < 4; i++) b.wear(wood(0.85 + b.rnd() * 0.35)).box(0, 0.13 + i * 0.235, 0, 1.36, 0.215, 1.36); for (const x of [-1, 1]) for (const z of [-1, 1]) b.wear(wood(0.7)).box(x * 0.66, 0.48, z * 0.66, 0.12, 0.98, 0.12);
  const top = 0.98; b.wear(wood(1.2)); for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.5; b.pole(polar(a, 0.48, top), V(0, top + 1.1, 0), 0.030, 0.025, 6); }
  b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.85, 0.5, 0, 'YXZ')).setPosition(0, top + 1.2, 0), () => b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2), () => { b.wear(paint([0.48, 0.28, 0.08], 0.32)).lathe(0, 0, [[0.055, -0.62], [0.075, -0.60], [0.075, -0.12], [0.10, -0.10], [0.10, 0.42], [0.13, 0.46], [0.135, 0.66], [0.11, 0.67]], 14); b.wear(paint([0.05, 0.10, 0.16], 0.08)).lathe(0, 0, [[0.115, 0.64], [0.001, 0.65]], 14); }));
  b.moved(0.55, 0, 0.5, 0, () => { b.wear(wood(0.8)).pole(V(0, 0.5, 0), V(0.05, 3.3, 0), 0.035, 0.03, 6); const n = 8, m = b.fine ? 5 : 2, R = 1.45; for (let i = 0; i < n; i++) { b.wear(paint(i % 2 ? [0.62, 0.50, 0.09] : [0.60, 0.56, 0.46], 0.8)); const P = (u: number, t: number): THREE.Vector3 => { const a = ((i + u) / n) * TAU, q = R * Math.sin(t * 1.35) / Math.sin(1.35) * (1 - 0.05 * Math.sin(Math.PI * u)); return V(0.05 + Math.sin(a) * q, 3.3 - 0.62 * (1 - Math.cos(t * 1.35)) / (1 - Math.cos(1.35)), Math.cos(a) * q); }; const rows = [0, 0.5, 1].map((u) => Array.from({ length: m + 1 }, (_, j) => P(u, 1 - j / m))); b.skin(rows); b.skin([...rows].reverse().map((r) => r.map((p) => p.clone().add(V(0, -0.02, 0))))); } b.wear(bone(1)).pole(V(0.05, 3.28, 0), V(0.05, 3.5, 0), 0.03, 0.01, 6); });
  // a hole in the umbrella's edge, and the stone that made it
  b.moved(-1.3, 0, 0.9, 0, () => stone(b, 0.2, 0.9, [0.30, 0.28, 0.27], 0));
}
/** A bowl of stone on three bones, with a fire in it that keeps still. */
export function fireBowl(b: TownBuilder): void {
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; b.wear(bone(1)); limb(b, [[Math.sin(a) * 0.95, -0.2, Math.cos(a) * 0.95, 0.15], [Math.sin(a) * 0.52, 0.85, Math.cos(a) * 0.52, 0.12], [Math.sin(a) * 0.72, 1.7, Math.cos(a) * 0.72, 0.11], [Math.sin(a) * 0.98, 2.35, Math.cos(a) * 0.98, 0.03]], 8, 4); }
  b.wear({ layer: 7, metres: 2, tint: [0.80, 0.70, 0.56], weather: 0.2 }).lathe(0, 0, [[0.10, 1.00], [0.46, 1.08], [0.74, 1.36], [0.80, 1.56], [0.70, 1.56], [0.60, 1.42]], 20); b.wear(paint([0.06, 0.03, 0.02], 1)).lathe(0, 0, [[0.70, 1.48], [0.001, 1.50]], 16);
  for (let k = 0; k < 4; k++) { const a = k * 1.7, q = k ? 0.24 : 0, h = k ? 0.58 : 0.95; b.wear(flame(k ? 0.9 : 1.05)).lathe(Math.sin(a) * q, Math.cos(a) * q, [[0.10, 1.48], [0.20, 1.60], [0.17, 1.48 + h * 0.5], [0.07, 1.48 + h * 0.82], [0.001, 1.48 + h]], 9); }
  b.lights.push(b.world(V(0, 2.2, 0)));
}
/** What the tar has kept of Tuula's: boots, soles up and shafts up. */
export function boots(b: TownBuilder, n: number, rx: number, rz: number): void {
  const c: Tone[] = [[0.50, 0.33, 0.04], [0.05, 0.16, 0.18], [0.42, 0.05, 0.04], [0.20, 0.11, 0.05]];
  for (let k = 0; k < n; k++) { const a = k * 2.4 + 0.3, q = Math.sqrt((k + 0.7) / n) * 0.78, up = k % 3 !== 0; b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((b.rnd() - 0.5) * 0.6, b.rnd() * 6, (b.rnd() - 0.5) * 0.6 + (up ? 0 : Math.PI))).setPosition(Math.sin(a) * q * rx, up ? -0.16 : 0.34, Math.cos(a) * q * rz), () => { b.wear(paint(c[k % 4], 0.35)).lathe(0, 0, [[0.115, -0.1], [0.125, 0.18], [0.135, 0.42], [0.145, 0.44], [0.12, 0.44], [0.10, 0.2]], 12); limb(b, [[0, 0.02, -0.02, 0.115], [0, 0.0, 0.16, 0.105], [0, -0.02, 0.30, 0.08], [0, -0.02, 0.36, 0.03]], 9, 3); b.wear(paint([0.05, 0.04, 0.035], 0.8)).box(0, -0.10, 0.12, 0.21, 0.05, 0.46); }); }
}
/** A rock wall's worth of ferns that hang down: `h` metres. */
export function hanging(b: TownBuilder, h: number): void { for (let k = 0; k < (b.fine ? 9 : 5); k++) frond(b, V((b.rnd() - 0.5) * 0.8, 0, (b.rnd() - 0.5) * 0.3), (b.rnd() - 0.5) * 1.8, h * (0.6 + b.rnd() * 0.5), 0.25, 1.15, 0.16, green(b, 0.8), b.fine ? 12 : 5); }

/** A whole long-neck, still standing where it last stood, looking over the trees along +x. `s` = 1: thirteen metres to the crown of its head. */
export function standing(b: TownBuilder, s: number): void {
  const spine = new THREE.CatmullRomCurve3([V(-15 * s, 1.2 * s, 1.4 * s), V(-10 * s, 3.4 * s, 0.5 * s), V(-5 * s, 6.1 * s, 0), V(-1.5 * s, 7.3 * s, 0), V(2.5 * s, 7.2 * s, 0), V(5.2 * s, 8.0 * s, 0), V(7.6 * s, 10.2 * s, 0.3 * s), V(9.4 * s, 12.6 * s, 0.7 * s)], false, 'centripetal'), n = b.fine ? 34 : 24;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), p = spine.getPoint(t), d = spine.getTangent(t), q = 1 - Math.abs(t - 0.46) * 1.35, w = s * (0.36 + 0.78 * Math.max(0, q));
    b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(d.x, d.z), 0, 'YXZ')).setPosition(p.x, p.y, p.z), () => vertebra(b, w, 0.5 + 0.7 * Math.max(0, q), 0.7, 0.9));
  }
  for (let i = 0; i < 8; i++) { const x = (-2.4 + i * 0.78) * s, y = 7.2 * s, h = (3.5 - 0.22 * Math.abs(i - 3.5) ** 1.5) * s; for (const e of [-1, 1]) { b.wear(bone(0.86 + 0.03 * (i % 3), 0.25)); limb(b, [[x, y, e * 0.3 * s, 0.17 * s], [x, y - h * 0.18, e * 1.35 * s, 0.17 * s], [x + 0.15 * s, y - h * 0.62, e * 1.62 * s, 0.16 * s], [x + 0.3 * s, y - h, e * 0.95 * s, 0.09 * s]], 7, 3, 0.7); } }
  for (const [x, top] of [[-3.0, 6.3], [3.4, 6.1]] as const) for (const e of [-1, 1]) {
    b.wear(bone(0.92, 0.2)); limb(b, [[x * s, (top + 1.1) * s, e * 0.5 * s, 0.5 * s], [x * s, (top + 0.5) * s, e * 1.3 * s, 0.72 * s], [x * s, (top - 0.4) * s, e * 1.7 * s, 0.4 * s]], 9, 3, 0.45);
    longBone(b, V(x * s, (top - 0.3) * s, e * 1.75 * s), V((x + 0.5) * s, 3.0 * s, e * 1.95 * s), 0.36 * s, 0.92); longBone(b, V((x + 0.5) * s, 2.8 * s, e * 1.95 * s), V((x + 0.1) * s, 0.3 * s, e * 1.95 * s), 0.27 * s, 0.9); b.wear(bone(0.88, 0.3)); ball(b, (x + 0.15) * s, 0.1 * s, e * 1.95 * s, 0.55 * s, 10, 0.6);
  }
  const h = spine.getPoint(1); b.moved(h.x, h.y, h.z, Math.PI / 2, () => { b.wear(bone(0.98, 0.1)); limb(b, [[0, 0.15 * s, -0.2 * s, 0.42 * s], [0, 0.30 * s, 0.35 * s, 0.56 * s], [0, 0.10 * s, 1.1 * s, 0.42 * s], [0, -0.08 * s, 1.7 * s, 0.34 * s], [0, -0.12 * s, 2.0 * s, 0.12 * s]], 11, 4, 0.75); limb(b, [[0, -0.3 * s, 0.1 * s, 0.26 * s], [0, -0.52 * s, 0.9 * s, 0.24 * s], [0, -0.46 * s, 1.7 * s, 0.18 * s]], 8, 3, 0.6); for (const e of [-1, 1]) b.within(new THREE.Matrix4().makeRotationY(e * Math.PI / 2).setPosition(e * 0.36 * s, 0.42 * s, 0.42 * s), () => cutout(b, oval(0, 0, 0.20 * s, 0.22 * s, 12), 0, 0, -0.1, 0.06 * s, DARK)); });
}
/** A tall conifer from before there were others: a bare trunk with a flat, tiered crown. */
export function oldPine(b: TownBuilder, h: number): void {
  const r = b.rnd, lean = (r() - 0.5) * 0.05 * h, tiers = 4 + Math.floor(r() * 2), g: Tone = [0.105, 0.225, 0.105];
  b.wear({ layer: 5, metres: 1.6, tint: [0.50, 0.40, 0.32], weather: 0.3 }).pole(V(0, -0.5, 0), V(lean, h * 0.96, 0), 0.022 * h + 0.06, 0.05, 7);
  for (let k = 0; k < tiers; k++) { const t = k / (tiers - 1), y = h * (0.46 + 0.50 * t), R = h * (0.235 - 0.165 * t) * (0.9 + r() * 0.2), x = lean * (0.46 + 0.5 * t), v = 0.72 + 0.36 * t + r() * 0.1, m = 9; b.wear(paint(dim(g, v), 1)); b.skin(Array.from({ length: m + 1 }, (_, i) => { const a = ((i % m) / m) * TAU + k, q = R * ((i % m) % 2 ? 0.82 : 1.06); return [V(x + Math.sin(a) * q, y - R * 0.10, Math.cos(a) * q), V(x + Math.sin(a) * q * 0.62, y + R * 0.20, Math.cos(a) * q * 0.62), V(x, y + R * 0.46, 0)]; })); b.wear(paint(dim(g, v * 0.45), 1)); b.skin(Array.from({ length: m + 1 }, (_, i) => { const a = -((i % m) / m) * TAU + k, q = R * ((i % m) % 2 ? 0.82 : 1.06); return [V(x + Math.sin(a) * q, y - R * 0.10, Math.cos(a) * q), V(x, y - R * 0.02, 0)]; })); }
}
/** Two crutches of wood under the neck, put there by a careful dodo. `y` = where the neck is. */
export function crutch(b: TownBuilder, y: number): void {
  for (const s of [-1, 1]) { b.wear(wood(1)).pole(V(s * 2.5, -0.3, 0.1), V(s * 0.75, y - 0.62, 0), 0.13, 0.10, 8); b.wear(ROPE).pole(V(s * 0.88, y - 1.05, 0.0), V(s * 0.75, y - 0.66, 0), 0.145, 0.14, 8, false); }
  b.wear(wood(0.9)).pole(V(-1.3, y - 0.62, 0), V(1.3, y - 0.62, 0), 0.12, 0.12, 8); b.wear(ROPE); for (const s of [-1, 1]) limb(b, [[s * 0.5, y - 0.66, 0.16, 0.03], [s * 0.62, y - 0.1, 0.22, 0.03], [s * 0.3, y + 0.42, 0.16, 0.03], [0, y + 0.5, 0.1, 0.03]], 5, 3);
}

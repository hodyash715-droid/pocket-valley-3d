import { HOLLOW_CAVE, TREE_LAND, TRUNK } from '../../data/tree';
import { fbm, noise, smooth, X, Z } from './land';

/** The shape of the trunk of the First Tree: how far its bark is from its middle, and the great niche over the Warm Hollow. */

const RAD = Math.PI / 180;
/** Where the trunk runs out into the roots: angle, how wide, metres at the ground, height after which a third is left. */
const FEET: readonly (readonly [number, number, number, number])[] = [
  [-100 * RAD, 0.27, 8.5, 12], [-44 * RAD, 0.18, 7.5, 13], [42 * RAD, 0.19, 7.5, 14], [105 * RAD, 0.27, 8.5, 13], [-133 * RAD, 0.26, 7.5, 12], [141 * RAD, 0.26, 7.5, 12],
  // two toes in the court, on both sides of the door
  [-22 * RAD, 0.13, 2.6, 3.2], [-9 * RAD, 0.07, 1.0, 5], [15 * RAD, 0.16, 2.6, 4],
];
/** Metres along the bark per radian: one number for the whole trunk, so that its fibres run on from foot to crown. */
export const GIRTH = 27;

/** What the fibres run round: angle, height, half its size. The first is the door of the stair. */
export interface Eye { a: number; y: number; r: number }
export const DOOR = { y: 2.05, r: 1.55 };
export const EYES: Eye[] = [{ a: 0, y: DOOR.y, r: 2.3 }];
/** Round windows and little doors in the bark: angle in degrees, height of the middle, radius, what it is, which colour. */
export type HoleKind = 'window' | 'door' | 'home';
export const HOLES: readonly (readonly [number, number, number, HoleKind, number])[] = [
  [-10.6, 2.9, 0.62, 'window', 0], [-20.5, 3.3, 0.55, 'window', 3], [-23, 9.4, 0.95, 'home', 1], [-33, 13.6, 0.60, 'window', 2], [-7.5, 11.2, 0.62, 'window', 4], [8, 9.6, 0.62, 'window', 1], [20.5, 13.6, 0.66, 'window', 0], [-24, 22.6, 0.66, 'window', 1], [-5, 23.2, 0.95, 'home', 2], [5.5, 17.6, 0.6, 'window', 3],
  [16, 28.6, 0.66, 'window', 4], [-17, 26.6, 0.6, 'window', 0], [37, 18.4, 0.66, 'window', 2], [48, 24.4, 0.95, 'home', 0], [33, 30.6, 0.62, 'window', 1], [66, 21.4, 0.62, 'window', 3], [77, 27.4, 0.66, 'window', 0], [92, 31.5, 0.62, 'window', 2], [-38, 25.4, 0.6, 'window', 4], [4, 28.0, 0.55, 'window', 0], [-12, 40.5, 0.6, 'window', 2], [2, 43.5, 0.66, 'window', 1], [12, 48.5, 0.6, 'window', 4], [-7, 50.5, 0.66, 'window', 3],
];
for (const [a, y, r] of HOLES) EYES.push({ a: a * RAD, y, r: r + 0.35 });
/** Knots of boughs that fell off long ago. */
export const KNOTS: readonly Eye[] = [{ a: -13 * RAD, y: 17.5, r: 1.7 }, { a: 27 * RAD, y: 22, r: 1.3 }, { a: 63 * RAD, y: 12.5, r: 1.5 }, { a: 12 * RAD, y: 34, r: 1.9 }, { a: -33 * RAD, y: 31, r: 1.4 }, { a: 84 * RAD, y: 33, r: 1.8 }];

/** The niche: a vault of the inside of the tree over the sand. */
export const NICHE = { x: HOLLOW_CAVE.x, half: HOLLOW_CAVE.half, high: HOLLOW_CAVE.h, front: HOLLOW_CAVE.front, deep: HOLLOW_CAVE.deep };
export const nicheX = (a: number): number => Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** (2 / 2.4);
export const nicheY = (a: number): number => Math.max(0, Math.sin(a)) ** (2 / 2.4);
/** Below 1: inside the hollow room (with `more` metres of wood round it). */
export function inNiche(x: number, y: number, z: number, more = 0): number {
  if (z > NICHE.front + 1) return 9;
  const d = Math.max(0, NICHE.front - z) / (NICHE.deep + more);
  return (Math.abs(x - NICHE.x) / (NICHE.half + more)) ** 2.4 + (Math.max(0, y) / (NICHE.high + more)) ** 2.4 + d ** 6;
}

/** Metres from the middle of the trunk to ground people walk on, by direction. */
function freeR(a: number): number {
  const s = Math.sin(a), c = Math.cos(a);
  let best = 1e9;
  for (const { minX, maxX, minZ, maxZ } of Object.values(TREE_LAND)) {
    const g = 0.34, x0 = minX - g - TRUNK.x, x1 = maxX + g - TRUNK.x, z0 = minZ - g - TRUNK.z, z1 = maxZ + g - TRUNK.z;
    let lo = 0, hi = 1e9;
    for (const [d, p, q] of [[s, x0, x1], [c, z0, z1]]) {
      if (Math.abs(d) < 1e-6) { if (p > 0 || q < 0) hi = -1; continue; }
      const t0 = p / d, t1 = q / d;
      lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
    }
    if (hi > lo) best = Math.min(best, lo);
  }
  // the first flight of the stair is cut into the bark beside the door
  if (a > 0.07 && a < 0.62) best = Math.min(best, 29.3 / c + 6 * smooth(0.50, 0.62, a));
  return best;
}
const free = new Map<number, number>();
const freeAt = (a: number): number => { const k = Math.round(a * 2e4); let r = free.get(k); if (r === undefined) free.set(k, r = freeR(a)); return r; };

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** The trunk without its furrows. */
export function coreR(a: number, y: number): number {
  const h = Math.max(0, y);
  let r = 22.6 - 0.055 * h + 7.6 * Math.exp(-h / 10) + 3.4 * smooth(26, 56, h) - 0.44 * Math.max(0, h - 64) + 1.5 * (fbm(Math.cos(a) * 2.6 + 9 + h * 0.012, Math.sin(a) * 2.6 + 4) - 0.5);
  for (const [b, w, more, up] of FEET) { const d = wrap(a - b) / w; if (Math.abs(d) < 3) r += more * Math.exp(-d * d) * Math.exp(-h / up); }
  // great strands, as if several trees had grown into one
  r += 0.75 * Math.cos(a * 11 + 0.5 + h * 0.016 + 1.2 * Math.sin(h * 0.04)) + 0.45 * Math.cos(a * 19 + 2 - h * 0.02);
  if (y < 26) r = Math.min(r, freeAt(a) + 30 * smooth(9, 26, y));
  return r;
}

/** Where a fibre of the bark runs that would be at `a` if nothing were in its way: metres round the trunk. */
export function fibreAt(a: number, y: number): number {
  let u = a * GIRTH;
  for (const e of [...EYES, ...KNOTS]) {
    const du = a * GIRTH - e.a * GIRTH, dy = (y - e.y) * 0.62, q = du * du + dy * dy, r = e.r * e.r;
    if (q < r * 14) u -= du * Math.min(1, r / Math.max(q, 1e-3)) * 0.86 * smooth(14, 6, q / r);
  }
  return u;
}
const crack = (v: number): number => (1 - Math.min(1, Math.abs(v - 0.5) * 3.2)) ** 2;

/** Windows and doors sit this much deeper than the highest ridges beside them. */
export const SUNK = 0.9;
export interface Bark { r: number; /** 1 = on top of a ridge, 0 = at the bottom of a furrow */ open: number; u: number }
/** The bark itself: metres from the middle of the trunk, how open the spot lies, and its fibre. */
export function barkAt(a: number, y: number): Bark {
  const u = fibreAt(a, y), low = 0.75 + 0.6 * smooth(22, 0, y);
  let r = coreR(a, y), furrow = 0;
  const wide = crack(noise(u * 0.30 + 40, y * 0.022 + 3)), mid = crack(noise(u * 0.74 + 12, y * 0.045 + 8)), small = noise(u * 1.9 + 5, y * 0.10);
  let deep = 1.15 * wide + 0.55 * mid + 0.22 * small, flat = 0;
  for (const e of EYES) {
    const q = Math.hypot((a - e.a) * GIRTH, y - e.y) / e.r;
    if (q > 2.6) continue;
    flat = Math.max(flat, smooth(1.9, 1.0, q));
    if (e === EYES[0]) r = Math.min(r, r + (29.35 - r) * smooth(1.12, 0.86, q)); else r += (coreR(e.a, e.y) - SUNK - 0.1 - r) * smooth(2.6, 0.9, q);
  }
  for (const e of KNOTS) {
    const q = Math.hypot((a - e.a) * GIRTH, (y - e.y) * 0.8) / e.r;
    if (q > 2.2) continue;
    r += 0.85 * Math.exp(-(((q - 1) / 0.32) ** 2)) - 1.3 * smooth(0.85, 0.2, q);
    furrow = Math.max(furrow, smooth(0.9, 0.35, q) * 0.9);
  }
  deep *= 1 - flat;
  furrow = Math.max(furrow, Math.min(1, 0.85 * wide + 0.45 * mid) * (1 - flat));
  r -= deep * low * 0.8;
  // nothing of it stands in the hollow room
  if (y < NICHE.high + 4 && a < -0.35 && a > -2.2) {
    const s = Math.sin(a), c = Math.cos(a);
    for (let q = Math.min(r, 34); q > 15; q -= 0.25) { if (inNiche(TRUNK.x + s * q, y, TRUNK.z + c * q, 1.4) > 1) { r = Math.min(r, q); break; } }
  }
  return { r, open: 1 - furrow, u };
}

export interface Spot { x: number; y: number; z: number; /** The way it looks, for TownBuilder.moved. */ turn: number }
/** A spot on the bark, `out` metres in front of it. */
export function onBark(a: number, y: number, out = 0): Spot {
  const r = coreR(a, y) + out;
  return { x: TRUNK.x + Math.sin(a) * r, y, z: TRUNK.z + Math.cos(a) * r, turn: a };
}

/** The Winding Stair: where it is after s metres: its angle and height. A steep flight first, then it takes its time. */
export const STAIR = { from: 0.115, steep: 1.95, wide: 1.7 };
export function stairAt(a: number): number {
  const part = (from: number, to: number, up: number): number => (Math.min(Math.max(a, from), to) - from) * up;
  return 0.35 + part(STAIR.from, STAIR.steep, 12.3) + part(STAIR.steep, 4.5, 1.8) + part(4.5, 7.9, 4.4) + part(7.9, 99, 3.3);
}
/** The inner edge of the stair: it keeps clear of every ridge near by. */
export function stairR(a: number, y: number): number {
  let r = 0;
  for (let k = -2; k <= 2; k++) r = Math.max(r, coreR(a + k * 0.03, y));
  return r + 0.05;
}

/** Little doors that one reaches from the stair: where along it (radians), radius, colour. */
export const STAIR_DOORS: readonly (readonly [number, number, number])[] = [[0.52, 0.92, 3], [1.02, 0.95, 1], [1.62, 0.92, 2], [5.62, 0.95, 0], [6.12, 0.95, 4], [6.72, 0.95, 1], [7.40, 0.95, 3], [12.0, 0.95, 2], [12.7, 0.95, 0]];
for (const [a, r] of STAIR_DOORS) EYES.push({ a: Math.atan2(Math.sin(a), Math.cos(a)), y: stairAt(a) + r + 0.12, r: r + 0.4 });

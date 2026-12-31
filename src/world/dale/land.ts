import { BIG_EGG, DALE, DALE_BENCHES, DALE_LAND, DALE_NESTS, DALE_RIVER, DIGS, EASEL, EGG_HOUSES, FIRE_BOWLS, FOOTPRINT, GREAT_POUR, LOOKOUT, MAIL_SACK, SKELETON, TAR, TOOTHGATE, TREE_FERNS } from '../../data/dale';
import { fbm, noise, seeded, smooth } from '../desert/land';

/**
 * The shape of Yesterdale. Level where people walk (the game's rules see flat ground there); round about rise hills
 * full of ferns, and behind them walls of striped rock. A river comes from the pool under the Great Pour, runs round
 * the west and crosses the valley under the tail of the Long Skeleton. The Big Step is a footprint: its floor is as
 * high as the path, and the ground it pressed aside stands up round it.
 */

export const X = DALE.x;
export const Z = DALE.z;
export const LAND = { minX: X - 66, maxX: X + 66, minZ: Z - 158, maxZ: Z + 64 };

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
const SOLID: Rect[] = Object.entries(DALE_LAND).flatMap(([name, r]) => (name === 'tail' ? [] : [r]));
const rect = (x0: number, x1: number, z0: number, z1: number): Rect => ({ minX: X + x0, maxX: X + x1, minZ: Z + z0, maxZ: Z + z1 });
/** Level ground nobody walks on: behind the houses, along the river, round the footprint. */
const LEVEL: Rect[] = [rect(-29, 29, 4, 52), rect(-46, 46, -40, 3), rect(-48, 46, -90, -40), rect(-24, 24, -128, -88)];

const from = (r: Rect, x: number, z: number): number => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
const away = (rects: readonly Rect[], x: number, z: number): number => {
  let best = 1e9;
  for (const r of rects) best = Math.min(best, from(r, x, z));
  return best;
};
/** Metres from ground people walk on (0 on it), and from level ground, walked on or not. */
export const awayFromLand = (x: number, z: number): number => away(SOLID, x, z);
export const awayFromLevel = (x: number, z: number): number => Math.min(awayFromLand(x, z), away(LEVEL, x, z));

/** The way of the water, from the pool to where it leaves the valley: x, z, half its width. */
export const RIVER_LINE: readonly (readonly [number, number, number])[] = [
  [X - 18, Z - 136, 6.5], [X - 34, Z - 129, 5.6], [X - 49, Z - 116, 5.2], [X - 56, Z - 98, 5.0], [X - 57, Z - 78, 5.0], [X - 55, Z - 62, 5.2], [X - 45, Z - 50.5, 5.4], [X - 28, Z - 46.2, 5.2], [X - 8, DALE_RIVER.z, 5.3], [X + 10, DALE_RIVER.z, 5.3], [X + 30, Z - 45.4, 5.2], [X + 48, Z - 42.5, 5.2], [X + 66, Z - 35, 5.6], [X + 92, Z - 22, 7], [X + 130, Z - 14, 9],
];
/** Metres from the bank of the river or the pool (below zero in the water), and which way it runs there. */
export function waterAt(x: number, z: number): { d: number; fx: number; fz: number } {
  let best = 1e9, fx = 1, fz = 0;
  for (let i = 1; i < RIVER_LINE.length; i++) {
    const [ax, az, aw] = RIVER_LINE[i - 1], [bx, bz, bw] = RIVER_LINE[i], dx = bx - ax, dz = bz - az, long = dx * dx + dz * dz;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / long)), d = Math.hypot(x - ax - dx * t, z - az - dz * t) - (aw + (bw - aw) * t), q = Math.sqrt(long);
    if (d < best) { best = d; fx = dx / q; fz = dz / q; }
  }
  const p = GREAT_POUR.pool, ex = (x - p.x) / p.rx, ez = (z - p.z) / p.rz, e = Math.hypot(ex, ez), pool = (e - 1) * p.rz * (0.85 + 0.4 * Math.abs(ex));
  if (pool < best) { best = pool; fx = -0.35; fz = 0.18; }
  return { d: best + (fbm(x * 0.13 + 5, z * 0.13 + 2) - 0.5) * 1.6, fx, fz };
}
/** The surface of river and pool. */
export const WATER = DALE_RIVER.level;

/** Metres from the edge of the tar, below zero in it. */
export function tarAt(x: number, z: number): number {
  const dx = (x - TAR.x) / TAR.rx, dz = (z - TAR.z) / TAR.rz;
  return (Math.hypot(dx, dz) - 1) * TAR.rz * (0.9 + 0.3 * Math.abs(dx)) + (fbm(x * 0.2 + 1, z * 0.2 + 8) - 0.5) * 1.3;
}
export const TAR_LEVEL = -0.13;

/** Metres from the outline of the footprint: below zero inside. Heel to the south, three toes to the north. */
export function stepAt(x: number, z: number): number {
  const px = x - FOOTPRINT.x, pz = z - FOOTPRINT.z, hw = FOOTPRINT.w / 2 + 0.5, hd = FOOTPRINT.d / 2 + 0.5, r = 3.4;
  const qx = Math.abs(px) - (hw - r), qz = Math.abs(pz) - (hd - r);
  let d = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
  for (const [tx, tz, rx, rz, turn] of [[-10.2, -12.0, 3.9, 6.6, -0.34], [0, -13.0, 4.3, 7.4, 0], [10.2, -12.0, 3.9, 6.6, 0.34]] as const) {
    const ax = px - tx, az = pz - tz, c = Math.cos(turn), s = Math.sin(turn), ux = (ax * c + az * s) / rx, uz = (-ax * s + az * c) / rz;
    d = Math.min(d, (Math.hypot(ux, uz) - 1) * rx);
  }
  return d;
}

/** Metres inside the rock that the Great Pour comes down from (below zero in front of it). */
export const lipAt = (x: number): number => GREAT_POUR.z + 1.6 * (fbm(x * 0.09 + 3, 7) - 0.5) + 0.010 * (x - X) ** 2 * smooth(12, 40, Math.abs(x - X)) * 0.4;
export const CLIFF_TOP = GREAT_POUR.h;

export interface Lay { h: number; /** 0 grown over .. 1 bare rock */ rock: number; /** 0 ferns and moss .. 1 the pale clay of the boneyard */ clay: number }
const out: Lay = { h: 0, rock: 0, clay: 0 };

/** Height and make of the ground. The answer is reused by the next call. */
export function layAt(x: number, z: number): Lay {
  const solid = awayFromLand(x, z), d = awayFromLevel(x, z);
  const n = fbm(x * 0.028 + 31, z * 0.028 + 83), mid = noise(x * 0.23 + 9, z * 0.23 + 4), fine = noise(x * 0.9 + 4, z * 0.9);
  out.rock = 0;
  out.clay = smooth(Z - 49, Z - 54, z) * smooth(Z - 131, Z - 124, z) * smooth(13, 3, d + (mid - 0.5) * 5) * (0.55 + 0.45 * smooth(0.35, 0.6, fbm(x * 0.06 + 2, z * 0.06) + 0.25));
  let h = 0;
  const water = waterAt(x, z);
  if (solid > 0.02) {
    h = 0.34 * mid * smooth(0.5, 3, solid) * smooth(0, 3, d) + (1.6 + 5.6 * n) * smooth(3, 24, d) + (fine - 0.5) * 0.10 * smooth(0.6, 2, d);
    // a bank behind the shell that leads home
    const south = z - (Z + 51);
    if (south > 0) h += 2.4 * smooth(0, 7, south);
    // walls of rock behind the hills, in two steps; they bend round the valley
    const wob = d + 9 * (fbm(x * 0.05 + 11, z * 0.05 + 40) - 0.5), open = 1 - smooth(18, 6, Math.abs(z - (Z - 24)) ) * smooth(X + 40, X + 62, x); // the river leaves through a gap in the east
    const one = smooth(29, 33.5, wob) * open, two = smooth(52, 58, wob + 5 * n) * open;
    h += one * (12 + 9 * n) + two * (9 + 12 * n) + 0.05 * Math.max(0, d - 60);
    // what fell down from them
    const boulder = smooth(0.80, 0.92, noise(x * 0.12 + 60, z * 0.12 + 29)) * smooth(6, 12, d) * (1 - one);
    if (boulder > 0) { h += boulder * (0.9 + 0.8 * fine); out.rock = boulder; }
    out.rock = Math.max(out.rock, one * (1 - smooth(34, 37, wob)), two * (1 - smooth(59, 63, wob + 5 * n)));
  }
  // the rock of the Great Pour, right across the north
  const back = lipAt(x) - z;
  if (back > -1.5) { const k = smooth(-1.0, 1.9, back + 0.5 * (mid - 0.5)); h = Math.max(h, 0) * (1 - k) + k * (CLIFF_TOP + 3.0 * (n - 0.4) * smooth(1, 12, back) - 1.4 * smooth(13.5, 11, Math.abs(x - X)) * smooth(60, 20, back)); out.rock = Math.max(out.rock, k * (1 - smooth(2.6, 6, back))); }
  // the footprint: the mud it pressed aside
  if (z < Z - 90 && z > Z - 134 && Math.abs(x - X) < 30) {
    const s = stepAt(x, z), mouth = smooth(0.2, 2.2, Math.max(from(DALE_LAND.skull as Rect, x, z), 0));
    if (s > 0) h += FOOTPRINT.rim * smooth(0.1, 1.7, s) * (1 - smooth(2.0, 7.2, s)) * mouth * smooth(0, 1.2, solid) * (0.85 + 0.3 * mid) * smooth(Z - 133, Z - 126, z);
    else if (solid > 0) h = -0.22 * smooth(0, 2, solid);
  }
  // water, tar, and the two pits
  if (water.d < 2.6 && back < 0) { const bed = -0.15 - 2.0 * smooth(1.2, -3.4, water.d); if (water.d < 1.4) h = Math.min(h, bed * smooth(1.4, 0.5, water.d) + Math.max(0, h) * smooth(-0.6, 1.4, water.d) * 0.6); }
  if (z < Z - 58 && z > Z - 90) {
    const t = tarAt(x, z); if (t < 1.0) h = Math.min(h, -0.75 * smooth(0.8, -1.4, t));
    for (const [px, pz, w, l, turn] of DIGS) { const c = Math.cos(turn), s = Math.sin(turn), ax = (x - px) * c - (z - pz) * s, az = (x - px) * s + (z - pz) * c, q = Math.max(Math.abs(ax) - w / 2 + 0.7, Math.abs(az) - l / 2 + 0.7); if (q < 0.4) h = Math.min(h, -0.62 * smooth(0.4, -0.5, q)); }
  }
  out.h = h;
  return out;
}
export const daleHeight = (x: number, z: number): number => layAt(x, z).h;

/** Where the spine lies overhead, and how high: over the ribs, down the neck to the skull. */
export function spineY(z: number): number {
  const t = SKELETON.hips - z; // metres north of the hips
  if (t < 0) return 7.0 - 7.4 * smooth(0, 15, -t);
  return 7.0 + 2.3 * smooth(0, 9, t) - 2.6 * smooth(20, 31, t);
}
/** What the camera may not go through overhead: the spine, and the roof of the mouth. */
export function daleRoof(x: number, z: number): number {
  const q = Math.abs(x - SKELETON.x);
  if (z < SKELETON.skull + 0.6 && z > SKELETON.jaws - 0.4 && q < 4.6) return 4.4;
  if (z < SKELETON.hips && z > SKELETON.skull && q < 1.2) return spineY(z) - 0.9;
  return 1e9;
}

// ------------------------------------------------------------------------------------------------
// What the ground is made of
// ------------------------------------------------------------------------------------------------

const inBox = (x: number, z: number, [cx, cz, w, d]: readonly [number, number, number, number]): boolean => Math.abs(x - cx) < w && Math.abs(z - cz) < d;
export const onBridge = (x: number, z: number): boolean => Math.abs(x - X) < 3.4 && z < SKELETON.tailSouth + 0.4 && z > Z - 53.6;
/** The path from the village to the footprint bends a little: its middle at z. */
export const pathX = (z: number): number => X + (0.7 * Math.sin((z - Z) * 0.17) + 0.4 * Math.sin((z - Z) * 0.071 + 1)) * smooth(Z - 40, Z - 34, z) * smooth(Z + 8, Z, z);
export const PATH = { half: 1.7, from: Z - 97.5, to: Z + 9 };
/** Trodden earth: middle and half size, and the round place about the nest. */
export const EARTH: readonly (readonly [number, number, number, number])[] = [
  [X, Z + 42.0, 2.8, 9.6], [X, Z + 13.0, 2.6, 6.4], [X - 9, Z + 17.2, 6.8, 1.8], [X + 9, Z + 17.2, 6.8, 1.8], [X - 9, Z + 34.0, 6.8, 1.8], [X + 9, Z + 34.0, 6.8, 1.8], [X + 4.6, Z + 40.8, 5.0, 1.5], [X, Z + 46.6, 6.0, 3.2],
  [X - 14.4, Z - 15.4, 15.0, 1.3], [X + 14.6, Z - 14.4, 15.0, 1.3], [X - 9.0, Z - 74.4, 9.6, 1.2], [X + 9.6, Z - 64.4, 9.0, 1.2], [X + 6.4, Z - 76.2, 5.6, 1.1],
];
export const ROUND = { x: BIG_EGG.x, z: BIG_EGG.z, r: 8.6 };
export const onEarth = (x: number, z: number): boolean => EARTH.some((q) => inBox(x, z, q)) || Math.hypot(x - ROUND.x, z - ROUND.z) < ROUND.r || (z > PATH.from && z < PATH.to && Math.abs(x - pathX(z)) < PATH.half);

/** What stands on the ground and must stay free of small things: x, z, radius. */
export const TAKEN: readonly (readonly [number, number, number])[] = [
  ...EGG_HOUSES.map((q) => [q.x, q.z, 5.4] as const), [BIG_EGG.x, BIG_EGG.z, 5.6], [MAIL_SACK.x, MAIL_SACK.z, 1.8], ...DALE_BENCHES.map(([x, z]) => [x, z, 1.4] as const), [TOOTHGATE.x - 4.6, TOOTHGATE.z, 2.4], [TOOTHGATE.x + 4.6, TOOTHGATE.z, 2.4],
  ...TREE_FERNS.map(([x, z]) => [x, z, 1.3] as const), ...DALE_NESTS.map(([x, z, r]) => [x, z, r + 0.7] as const), [EASEL.x, EASEL.z, 1.8], [LOOKOUT.x, LOOKOUT.z, 2.0], ...FIRE_BOWLS.map(([x, z]) => [x, z, 1.5] as const),
  ...DIGS.map(([x, z, w]) => [x, z, w * 0.62] as const), [TAR.x, TAR.z, TAR.rx + 1.2], [X - 6.2, SKELETON.hips, 4.2], [X + 6.2, SKELETON.hips, 4.2], ...Array.from({ length: 5 }, (_, i) => [X, SKELETON.ribs - i * 5, 6.4] as const), [X, SKELETON.skull - 4, 6.6], [X, FOOTPRINT.z, 15.5], [X, FOOTPRINT.z - 12, 14],
];
export { fbm, noise, seeded, smooth };

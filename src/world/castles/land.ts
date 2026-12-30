import { CASTLE_HOUSES, CASTLES, CASTLES_LAND, CLOUD_JETTY, CLOUD_SEA, FROZEN_FOUNTAIN, HEDGES, KING_FOUNTAIN, MARBLE_SPANS, QUINTAIN, ROSE_BEDS, WIND_HARP, WIND_PINES } from '../../data/castles';
import { fbm, noise, smooth } from '../desert/land';

/**
 * The shape of Loftwhistle: rocks with flat tops where people walk (the game's rules see flat ground there), walls of
 * rock that fall in steps into the clouds, and needles of stone that stand about in between.
 */

export const X = CASTLES.x;
export const Z = CASTLES.z;
export const LAND = { minX: X - 66, maxX: X + 66, minZ: Z - 142, maxZ: Z + 72 };
export const SEA = CLOUD_SEA;

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
const SOLID: Rect[] = Object.values(CASTLES_LAND);
/** The same with the ground that only carries the castle. */
const ROCKS: Rect[] = [...SOLID, { minX: X - 25, maxX: X + 25, minZ: Z - 123, maxZ: Z - 74 }];
const SPANS: Rect[] = [...MARBLE_SPANS, CLOUD_JETTY].map((b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 }));
const from = (r: Rect, x: number, z: number): number => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
const away = (rects: readonly Rect[], x: number, z: number): number => {
  let best = 1e9;
  for (const r of rects) best = Math.min(best, from(r, x, z));
  return best;
};
/** Metres from ground people walk on (0 on it), and the same with the bridges. */
export const awayFromLand = (x: number, z: number): number => away(SOLID, x, z);
export const awayFromPaths = (x: number, z: number): number => Math.min(away(SOLID, x, z), away(SPANS, x, z));

/** Needles of rock round about: x, z, radius, height of the top. */
export const NEEDLES: readonly (readonly [number, number, number, number])[] = [
  [X - 15.5, Z - 1.5, 2.4, -3.4], [X + 16.5, Z + 1.0, 2.0, -4.6], [X + 15.5, Z - 36.5, 2.6, -2.2], [X - 17.0, Z - 38.0, 2.8, 0.8], [X - 40.0, Z + 1.0, 3.4, -1.6], [X + 38, Z + 3.4, 3.0, -4.4],
  [X - 48, Z + 24, 5.0, 5.0], [X + 50, Z + 26, 5.6, 8.0], [X - 54, Z - 18, 3.4, 2.2], [X + 57, Z - 34, 3.8, 5.2], [X - 47, Z - 50, 5.4, 11.0], [X + 46, Z - 56, 5.8, 13.5], [X - 45, Z - 84, 6.4, 9.0], [X + 44, Z - 90, 5.6, 17.0], [X - 36, Z - 118, 5.0, 14.0], [X + 34, Z - 122, 5.6, 8.0],
  [X - 20, Z + 58, 3.0, -2.4], [X + 21, Z + 56, 3.6, 0.6],
];

export interface Lay { h: number; /** 0 turf .. 1 bare rock */ rock: number; /** 0 green .. 1 white with rime */ rime: number }
const out: Lay = { h: 0, rock: 0, rime: 0 };

/** Height and make of the ground. The answer is reused by the next call. */
export function layAt(x: number, z: number): Lay {
  const d = away(ROCKS, x, z), n = fbm(x * 0.06 + 7, z * 0.06 + 21), mid = noise(x * 0.27 + 5, z * 0.27), fine = noise(x * 0.9 + 2, z * 0.9);
  const town = smooth(Z + 4, Z + 9, z), narrow = smooth(Z + 8, Z + 2, z) * smooth(Z - 40, Z - 34, z), edge = (1.1 + 2.0 * n + 0.8 * mid) * (1 - 0.52 * narrow * smooth(X + 22, X + 18, Math.abs(x - X) + X)) + 2.7 * town, past = d - edge;
  out.rime = smooth(Z - 33, Z - 43, z + (mid - 0.5) * 5);
  out.rock = smooth(-0.25, 0.45, past);
  let h: number;
  if (past <= 0) h = d > 0.05 ? (0.22 * mid + 0.10 * fine - 0.10) * smooth(0.3, 1.6, d) - 0.5 * smooth(-0.6, 0, past) : 0;
  else {
    const step = 0.9 * mid + 1.4 * n;
    h = -0.5 - 3.4 * smooth(0, 0.8, past) - 3.6 * smooth(0.7 + step * 0.6, 2.0 + step * 0.6, past) - 8.5 * smooth(1.9 + step, 5.2 + step, past) - 9 * smooth(5, 12, past);
    h += (fine - 0.5) * 0.9 * smooth(0, 0.8, past) + (mid - 0.5) * 1.6 * smooth(0.6, 2.4, past);
  }
  for (const [px, pz, r, top] of NEEDLES) {
    if (Math.abs(x - px) > r * 3 || Math.abs(z - pz) > r * 3) continue;
    const a = Math.atan2(x - px, z - pz), q = (Math.hypot(x - px, z - pz) / r) * (1 + 0.16 * Math.sin(a * 3 + px) + 0.30 * (mid - 0.5) + 0.16 * (fine - 0.5));
    const up = top + 0.9 - 1.6 * q * q - (top - SEA) * (0.40 * smooth(0.55, 0.95, q) + 0.40 * smooth(0.95 + n * 0.3, 1.45 + n * 0.3, q)) - 9 * smooth(1.3, 2.3, q);
    if (up > h) { h = up; out.rock = smooth(0.35, 0.7, q); out.rime = Math.max(out.rime, smooth(3, 9, top) * 0.9); }
  }
  out.h = h;
  return out;
}
export const castlesHeight = (x: number, z: number): number => layAt(x, z).h;

/** What the camera may not go through overhead: the passage through the front of the castle and the arch of the town's gate. */
export function castlesRoof(x: number, z: number): number {
  if (Math.abs(x - X) < 4.8 && z < Z - 72.6 && z > Z - 81.6) return 6.2;
  if (Math.abs(x - X) < 3.6 && z < Z + 12.8 && z > Z + 9.6) return 5.4;
  return 1e9;
}

/** Streets of the town: middle and half size; a round square lies about the fountain. */
export const CASTLE_STREETS: readonly (readonly [number, number, number, number])[] = [
  [X, Z + 26, 2.9, 17.4], [X - 9, Z + 17.8, 6.4, 1.7], [X + 9, Z + 17.8, 6.4, 1.7], [X - 9, Z + 32.4, 6.2, 1.6], [X + 9, Z + 32.4, 6.2, 1.6], [X, Z + 42.4, 8.4, 3.4], [X + 9.4, Z + 36.2, 1.6, 4.2], [X - 9.0, Z + 36.0, 3.0, 1.5],
];
export const SQUARE = { x: KING_FOUNTAIN.x, z: KING_FOUNTAIN.z, r: 8.6 };
/** Ways of white gravel on the rocks and through the gardens: middle and half size, and round places. */
export const CASTLE_WAYS: readonly (readonly [number, number, number, number])[] = [
  [X, Z - 19, 1.9, 8.0], [X, Z - 19, 11, 1.5], [X - 26, Z - 19, 7.6, 1.15], [X + 32, Z - 18.8, 12.4, 1.15],
  [X, Z - 57, 2.1, 15.6], [X, Z - 57, 28.6, 2.2], [X - 17.6, Z - 53.2, 2.0, 2.2], [X + 17.6, Z - 53.2, 2.0, 2.2], [X - 17.6, Z - 60.8, 2.0, 2.2], [X + 17.6, Z - 60.8, 2.0, 2.4], [X + 18.4, Z - 63.4, 8.0, 0.9],
];
export const ROUNDS: readonly (readonly [number, number, number])[] = [[WIND_HARP.x, WIND_HARP.z, 4.2], [QUINTAIN.x, QUINTAIN.z, 3.0], [FROZEN_FOUNTAIN.x, FROZEN_FOUNTAIN.z, 6.2], [X + 41.6, Z - 18.8, 2.4]];
const inBox = (x: number, z: number, [cx, cz, w, d]: readonly [number, number, number, number]): boolean => Math.abs(x - cx) < w && Math.abs(z - cz) < d;
/** Cut stone underfoot: the streets, the bridges, the passage and the hall. */
export const onMarble = (x: number, z: number): boolean => z < Z - 71 || CASTLE_STREETS.some((q) => inBox(x, z, q)) || Math.hypot(x - SQUARE.x, z - SQUARE.z) < SQUARE.r || (away(SPANS, x, z) <= 0.05 && away(SOLID, x, z) > 0);
export const onGravel = (x: number, z: number): boolean => CASTLE_WAYS.some((q) => inBox(x, z, q)) || ROUNDS.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r);

/** What stands on the ground and must stay free of small things: x, z, radius. */
export const TAKEN: readonly (readonly [number, number, number])[] = [
  ...CASTLE_HOUSES.map((q) => [q.x, q.z, 6.4] as const), ...HEDGES.map((q) => [q.x, q.z, Math.max(q.w, q.d) * 0.62] as const), ...ROSE_BEDS.map((q) => [q.x, q.z, 2.9] as const), ...WIND_PINES.map(([x, z, s]) => [x, z, s] as const),
];
export { fbm, noise, smooth };

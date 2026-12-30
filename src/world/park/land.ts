import { BIG_TENT, BIG_WHEEL, CAROUSEL, CHAIR_SWING, HIGH_STRIKER, LOST_SHELF, PARK, PARK_LAND, PARK_STALLS, PARK_TREES, PARK_WAGONS, POPCORN_CART, RING, STANDS, STAR_TENT, TEACUPS, TICKET_BOOTH } from '../../data/park';
import { fbm, noise, smooth } from '../desert/land';
import { nearTrack } from './coaster';

/**
 * The shape of Merrymoor. Level where people walk and where the rides stand (the game's rules see flat ground
 * there); round about rises a moor full of heather, with woods on it, and the roller coaster runs over its feet.
 */

export const X = PARK.x;
export const Z = PARK.z;
export const LAND = { minX: X - 68, maxX: X + 70, minZ: Z - 146, maxZ: Z + 66 };

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
const SOLID: Rect[] = Object.values(PARK_LAND);
const rect = (x0: number, x1: number, z0: number, z1: number): Rect => ({ minX: X + x0, maxX: X + x1, minZ: Z + z0, maxZ: Z + z1 });
/** Level ground nobody walks on: the backs of the wagons, the big wheel, the station, the big tent. */
const LEVEL: Rect[] = [
  rect(-27, 27, 6, 52), rect(-46, 46, -40, 2), rect(-59, 50, -80, -37), rect(-20, 20, -108, -78), rect(-19, 19, -143, -104),
];

const from = (r: Rect, x: number, z: number): number => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
const away = (rects: readonly Rect[], x: number, z: number): number => {
  let best = 1e9;
  for (const r of rects) best = Math.min(best, from(r, x, z));
  return best;
};
/** Metres from ground people walk on (0 on it), and from level ground, walked on or not. */
export const awayFromLand = (x: number, z: number): number => away(SOLID, x, z);
export const awayFromLevel = (x: number, z: number): number => Math.min(away(SOLID, x, z), away(LEVEL, x, z));

export interface Lay { h: number; /** 0 turf .. 1 bare rock */ rock: number; /** 0 grass .. 1 heather in bloom */ heath: number }
const out: Lay = { h: 0, rock: 0, heath: 0 };

/** Height and make of the ground. The answer is reused by the next call. */
export function layAt(x: number, z: number): Lay {
  const solid = awayFromLand(x, z), d = awayFromLevel(x, z);
  const n = fbm(x * 0.026 + 31, z * 0.026 + 7), mid = noise(x * 0.21 + 11, z * 0.21), fine = noise(x * 0.9 + 4, z * 0.9);
  out.rock = 0;
  out.heath = smooth(1.2, 5, d) * smooth(0.40, 0.60, fbm(x * 0.05 + 2, z * 0.05 + 40) + 0.25 * smooth(4, 30, d) + (fine - 0.5) * 0.12);
  if (solid <= 0.02) { out.h = 0; return out; }
  let h = 0.35 * mid * smooth(0.5, 3, solid) * smooth(0, 3, d) + (1.6 + 6.5 * n) * smooth(4, 34, d) + (4 + 17 * n) * smooth(30, 96, d) + (fine - 0.5) * 0.10 * smooth(0.6, 2, d);
  // a bank behind the mirror and round the town, so that the wagons lie in a hollow
  const south = z - (Z + 50.6);
  if (south > 0) h += 2.4 * smooth(0, 7, south) * smooth(X - 60, X - 20, x) * smooth(X + 60, X + 20, x);
  // the rails keep a metre of air under them
  if (h > 0.4) { const t = nearTrack(x, z); if (t.d < 9) h = Math.min(h, Math.max(0, t.y - 1.4) + 1.2 * Math.max(0, t.d - 2.4)); }
  // a few old boulders look out of the slopes
  const boulder = smooth(0.80, 0.90, noise(x * 0.11 + 60, z * 0.11 + 9)) * smooth(6, 12, d);
  if (boulder > 0) { h += boulder * (0.9 + 0.8 * fine); out.rock = boulder; }
  out.h = h;
  return out;
}
export const parkHeight = (x: number, z: number): number => layAt(x, z).h;

/** What the camera may not go through overhead: the mouth of the laughing gate and the entrance of the ring. */
export function parkRoof(x: number, z: number): number {
  if (Math.abs(x - X) < 4.4 && Math.abs(z - (Z + 8.6)) < 1.6) return 5.0;
  if (Math.abs(x - X) < 4.4 && Math.abs(z - (Z - 79.4)) < 1.0) return 5.4;
  return 1e9;
}

/** Boards underfoot, laid when the park was new: middle and half size. */
export const BOARDWALKS: readonly (readonly [number, number, number, number])[] = [
  [X, Z - 9.6, 2.5, 19.4], [X - 18.4, Z - 12, 16.4, 1.75], [X + 20.4, Z - 12, 20.4, 1.75], [X + 27, Z - 21.6, 1.7, 8.0], [X + 27, Z - 28.6, 6.4, 1.6],
  [X, Z - 53.4, 1.9, 26.2], [X - 21, Z - 54, 20.6, 1.6], [X + 19.6, Z - 54, 18.4, 1.6],
];
/** The street of the town: middle and half size, and the round place where the carousel stands. */
export const TOWN_STREETS: readonly (readonly [number, number, number, number])[] = [
  [X, Z + 40.8, 2.9, 9.4], [X, Z + 13.0, 2.8, 7.4], [X - 9, Z + 17.2, 6.2, 2.2], [X + 9, Z + 17.2, 6.2, 2.2], [X - 9, Z + 32.8, 6.2, 2.2], [X + 9, Z + 32.8, 6.2, 2.2], [X + 9.0, Z + 37.4, 2.4, 3.0], [X - 9.0, Z + 38.2, 2.8, 2.2], [X, Z + 46.6, 6.4, 3.6],
];
export const ROUND = { x: CAROUSEL.x, z: CAROUSEL.z, r: 10.6 };
/** Sawdust: the ring, the way in, and under the stands. */
export const SAWDUST: readonly (readonly [number, number, number, number])[] = [[X, Z - 74.2, 3.0, 5.6], [X, Z - 93.1, 13.6, 13.4], [X, Z - 107.6, 3.4, 3.0]];
const inBox = (x: number, z: number, [cx, cz, w, d]: readonly [number, number, number, number]): boolean => Math.abs(x - cx) < w && Math.abs(z - cz) < d;
export const onBoards = (x: number, z: number): boolean => BOARDWALKS.some((q) => inBox(x, z, q));
export const onSawdust = (x: number, z: number): boolean => SAWDUST.some((q) => inBox(x, z, q));
export const onStreet = (x: number, z: number): boolean => TOWN_STREETS.some((q) => inBox(x, z, q)) || Math.hypot(x - ROUND.x, z - ROUND.z) < ROUND.r;

/** What stands on the ground and must stay free of small things: x, z, radius. */
export const TAKEN: readonly (readonly [number, number, number])[] = [
  ...PARK_WAGONS.map((q) => [q.x, q.z, 5.2] as const), [CAROUSEL.x, CAROUSEL.z, 7.4], [TICKET_BOOTH.x, TICKET_BOOTH.z, 1.6], [LOST_SHELF.x, LOST_SHELF.z, 2.8], [POPCORN_CART.x, POPCORN_CART.z, 2.0],
  [BIG_WHEEL.x, BIG_WHEEL.z, 7.5], [CHAIR_SWING.x, CHAIR_SWING.z, 7.5], [TEACUPS.x, TEACUPS.z, 5.4], ...PARK_STALLS.map((q) => [q.x, q.z, 3.4] as const), [HIGH_STRIKER.x, HIGH_STRIKER.z, 1.6], [STAR_TENT.x, STAR_TENT.z, 3.0],
  [RING.x, RING.z, 15], ...STANDS.map((q) => [q.x, q.z, 7.4] as const), [BIG_TENT.x, BIG_TENT.z, 21], ...PARK_TREES.map(([x, z, s]) => [x, z, 1.2 * s] as const),
];
export { fbm, noise, smooth };

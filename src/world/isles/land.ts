import { GROTTO_COLUMNS, GROTTO_POOL, ISLES, ISLES_DECKS, ISLES_WALKABLE, PEARL_HALL } from '../../data/isles';
import { fbm, noise, smooth } from '../desert/land';

/**
 * The shape of the Coral Isles. Level where people walk (the game's rules see flat ground there); round it
 * sand slopes into a shallow lagoon and then into deep sea. In the north stands a rock of grey limestone,
 * hollow inside: the grotto, the passage and the hall, with a roof of their own (caveRoof).
 */

export const X = ISLES.x;
export const LAND = { minX: X - 62, maxX: X + 62, minZ: -114, maxZ: 66 };
/** Height of the sea. */
export const SEA = -0.24;

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
const [, TOWN, , WILDS, BAR, ISLET, , REEF, MOUTH, GROTTO, PASSAGE, HALL] = ISLES_WALKABLE;
const SAND: Rect[] = [TOWN, WILDS, ISLET, REEF];
/** Land nobody walks on: it only keeps the islands from looking like tables. */
const MORE: Rect[] = [
  { minX: X - 27, maxX: X - 20, minZ: -30, maxZ: -15 }, { minX: X + 20, maxX: X + 25, minZ: -30, maxZ: -12 },
  { minX: X - 53, maxX: X - 46, minZ: -15, maxZ: 0 }, { minX: X - 14, maxX: X - 5, minZ: 44, maxZ: 47 },
];
const GREEN: Rect[] = [{ ...WILDS, maxZ: 4 }, { ...ISLET, minX: X - 53, minZ: -16, maxZ: 2 }, MORE[0], MORE[1], { ...TOWN, minX: X - 18, maxX: X + 18, minZ: 18, maxZ: 27 }];
/** The niche behind the Warden, where the great shell stands. */
const NICHE: Rect = { minX: X - 5.6, maxX: X + 5.6, minZ: -99.5, maxZ: -92 };
const CAVE: Rect[] = [MOUTH, GROTTO, PASSAGE, HALL, NICHE];

const from = (r: Rect, x: number, z: number): number => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
const away = (rects: readonly Rect[], x: number, z: number): number => {
  let best = 1e9;
  for (const r of rects) best = Math.min(best, from(r, x, z));
  return best;
};
/** Metres from the edge of the nearest box one is inside of. */
const within = (rects: readonly Rect[], x: number, z: number): number => {
  let best = 0;
  for (const r of rects) best = Math.max(best, Math.min(x - r.minX, r.maxX - x, z - r.minZ, r.maxZ - z));
  return best;
};
/** Metres from the nearest place anyone can stand (0 on it). */
export const awayFromPaths = (x: number, z: number): number => away(ISLES_WALKABLE, x, z);
/** Metres to the nearest shore, for what there is to hear. */
export const islesInland = (x: number, z: number): number => 2 + within([...SAND, GROTTO, HALL], x, z);

export interface Lay { h: number; /** 0 sand .. 1 stone */ rock: number; /** 0 bare .. 1 overgrown */ green: number; /** 1 under the roof of the cave */ under: number }
const out: Lay = { h: 0, rock: 0, green: 0, under: 0 };

/** The edge of the light at the mouth of the cave. */
const LIP = -29.2;

/** Height and make of the ground. The answer is reused by the next call. */
export function layAt(x: number, z: number): Lay {
  const sand = Math.min(away(SAND, x, z), away(MORE, x, z) + 0.4), bar = from(BAR, x, z), stone = away(CAVE, x, z);
  const path = awayFromPaths(x, z);
  out.rock = 0;
  out.under = stone < 4.5 && z < LIP ? 1 : 0;
  // ---- the beach and the bed of the sea
  const n = fbm(x * 0.085 + 7, z * 0.085 + 3), ripple = noise(x * 0.42, z * 0.42);
  const wide = 1.3 + n * 5.2 + ripple * 0.7;
  const bed = (d: number, w: number): number => {
    if (d <= 0) return 0;
    if (d < w) return SEA * (d / w) ** 1.7 + 0.16 * Math.sin(Math.PI * Math.min(1, d / (w * 0.75))) * smooth(1, 4, w);
    const e = d - w;
    return SEA - 0.115 * e - 0.9 * smooth(5, 26, e) - 7 * smooth(30, 80, e) * (0.6 + 0.4 * n);
  };
  let h = Math.max(bed(sand, wide), bed(bar, 0.9 + ripple * 1.5 + n), bed(stone, 1.2));
  // the sand stays below the boards of the piers
  for (const q of ISLES_DECKS) {
    const e = Math.max(Math.abs(x - q.x) - q.w / 2 - 0.2, Math.abs(z - q.z) - q.d / 2 + 0.35);
    if (e < 0.6) h = Math.min(h, -0.16 + 0.16 * smooth(-0.1, 0.6, e) + (e > 0 ? 0.2 * smooth(0, 0.6, e) : 0));
  }
  // ---- the hollow rock
  if (stone < 40) {
    const rough = (fbm(x * 0.32, z * 0.32) - 0.5) * 2.4 + (noise(x * 1.2, z * 1.2) - 0.5) * 0.8;
    const lobes = 15 + (fbm(x * 0.055 + 3, z * 0.055 + 8) - 0.5) * 17 + 4 * smooth(-40, -70, z);
    const inner = Math.max(0, Math.min(stone, sand, path) + Math.max(-0.5, rough) * smooth(0, 1.4, Math.min(path, stone)) * 0.8 - 0.05), outer = Math.max(0, lobes - stone + rough);
    const top = 10.5 + fbm(x * 0.07 + 21, z * 0.07 + 5) * 9;
    // walls lean back a little, in two or three swells
    const wall = (d: number): number => 3.4 * smooth(0, 1.0, d) + 4.4 * smooth(0.8, 2.3, d) + Math.max(0, top - 7.8) * smooth(2.2, 5.2, d);
    const cliff = (d: number): number => 4.6 * smooth(0, 1.2, d) + 4.4 * smooth(1.4, 3.4, d) + Math.max(0, top - 9) * smooth(3.6, 8, d);
    const south = 1 - smooth(LIP + 1, LIP + 7.5, z); // towards the beach the rock comes down in boulders
    const m = Math.min(wall(inner), cliff(outer)) * south + (fbm(x * 0.8, z * 0.8) - 0.5) * 0.5 * smooth(0.3, 2, inner);
    if (stone < lobes + 3 && m > Math.max(h, 0.12)) { h = m; out.rock = 1; }
  }
  // ---- columns that carry the roof of the grotto
  for (const [cx, cz, r] of GROTTO_COLUMNS) {
    const d = Math.hypot(x - cx, z - cz) - r * 0.82 - (noise(x * 1.7, z * 1.7) - 0.5) * 0.5;
    if (d < 0.6) { h = Math.max(h, 2.2 * (1 - smooth(0.0, 0.55, d)) + 11 * (1 - smooth(-0.55, 0.05, d))); out.rock = 1; }
  }
  if (out.under) out.rock = 1;
  // ---- steep green islands out at sea
  if (path > 46) {
    const gx = Math.floor(x / 74), gz = Math.floor(z / 74);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const a = gx + i, b = gz + j, k = (p: number, q: number): number => { const s = Math.sin((a + p) * 127.1 + (b + q) * 311.7) * 43758.5453; return s - Math.floor(s); };
      if (k(0.3, 0.7) < 0.44) continue;
      const cx = (a + 0.2 + 0.6 * k(0, 9)) * 74, cz = (b + 0.2 + 0.6 * k(7, 0)) * 74, r = 7 + k(2, 3) * 17, high = 13 + k(5, 1) * 25;
      const d = Math.hypot((x - cx) * (0.75 + k(0, 0) * 0.7), z - cz) + (fbm(x * 0.12, z * 0.12) - 0.5) * 11;
      if (d > r * 1.25 || awayFromPaths(cx, cz) < 56) continue;
      const up = SEA + high * (0.30 * (1 - smooth(r * 0.90, r * 1.0, d)) + 0.38 * (1 - smooth(r * 0.70, r * 0.88, d)) + 0.32 * (1 - smooth(r * 0.12, r * 0.70, d)));
      if (up > h && up > SEA + 0.3) { h = up; out.rock = 1; }
    }
  }
  // ---- the bed of the still pool
  const pool = Math.hypot((x - GROTTO_POOL.x) / (GROTTO_POOL.w / 2), (z - GROTTO_POOL.z) / (GROTTO_POOL.d / 2)) + (noise(x * 0.5, z * 0.5) - 0.5) * 0.12;
  if (pool < 1.25) h -= 0.8 * (1 - smooth(0.62, 1.06, pool));
  out.green = z > LIP - 3 && h > -0.12 ? 1 - smooth(-2.2, 1.6, away(GREEN, x, z) - within(GREEN, x, z) * 0.6 + (n - 0.5) * 7 + (ripple - 0.5) * 2) : 0;
  if (out.rock > 0.5) out.green = 0;
  out.h = h;
  return out;
}
export const islesHeight = (x: number, z: number): number => layAt(x, z).h;

/** Holes in the roof where the sky looks in: x, z, radius. */
export const SKYLIGHTS: readonly [number, number, number][] = [[PEARL_HALL.x, PEARL_HALL.z, 3.4], [GROTTO_POOL.x + 1.4, GROTTO_POOL.z + 0.4, 2.0]];
/** Underside of the rock overhead; far up where there is none. */
export function caveRoof(x: number, z: number): number {
  if (z > LIP + 0.4 || away(CAVE, x, z) > 4.5) return 1e3;
  return roofShape(x, z);
}
export function roofShape(x: number, z: number): number {
  const deep = within(CAVE, x, z), hall = z < -60 ? 1.5 : 0;
  return 5.0 + (4.6 + hall) * smooth(0, 9, deep) + (fbm(x * 0.21 + 9, z * 0.21) - 0.5) * 2.6 + (noise(x * 0.9, z * 0.9) - 0.5) * 0.7;
}
export const caveAway = (x: number, z: number): number => away(CAVE, x, z);
export const LIP_Z = LIP;
export { fbm, noise, smooth };

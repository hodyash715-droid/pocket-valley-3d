import { CLOCK_TOWER, RAILS_Z, VALE, VALE_BRIDGES, VALE_CANAL, VALE_LAND, WINDMILLS } from '../../data/clockwork';
import { fbm, noise, smooth } from '../desert/land';

/**
 * The shape of the Winding Vale. Level where people walk (the game's rules see flat ground there); a canal with
 * upright walls runs through it, golden hills lie round it, and the railway leaves through a hill at each end.
 */

export const X = VALE.x;
export const Z = VALE.z;
export const LAND = { minX: X - 66, maxX: X + 66, minZ: Z - 124, maxZ: Z + 68 };
/** Height of the canal's water. */
export const WATER = -0.72;
/** Where the two railway tunnels open. */
export const TUNNELS = { x: 52.5, z: RAILS_Z };

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
const { hall: HALL, foundry: FOUNDRY, gate: GATE } = VALE_LAND;
const SOLID: Rect[] = Object.values(VALE_LAND);
const SPANS: Rect[] = VALE_BRIDGES.map((b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 }));
/** Level ground nobody walks on: streets behind the square, the foundry's halls, the foot of the tower, the railway. */
const LEVEL: Rect[] = [
  { minX: X - 47, maxX: X + 47, minZ: Z + 8, maxZ: Z + 44 },
  { minX: X - 90, maxX: X + 90, minZ: RAILS_Z - 4, maxZ: RAILS_Z + 2.4 },
  { minX: X - 38, maxX: X + 38, minZ: Z - 62, maxZ: Z - 31 },
  { minX: X - 17, maxX: X + 17, minZ: Z - 114, maxZ: Z - 60 },
];

const from = (r: Rect, x: number, z: number): number => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
const away = (rects: readonly Rect[], x: number, z: number): number => {
  let best = 1e9;
  for (const r of rects) best = Math.min(best, from(r, x, z));
  return best;
};
/** Metres from solid ground people walk on (0 on it), and the same with the bridges. */
export const awayFromLand = (x: number, z: number): number => away(SOLID, x, z);
export const awayFromPaths = (x: number, z: number): number => Math.min(away(SOLID, x, z), away(SPANS, x, z));
export const awayFromHall = (x: number, z: number): number => Math.min(from(HALL, x, z), from(GATE, x, z));
export const awayFromFoundry = (x: number, z: number): number => from(FOUNDRY, x, z);
/** Metres from level ground, walked on or not. */
export const awayFromLevel = (x: number, z: number): number => Math.min(away(SOLID, x, z), away(LEVEL, x, z));

/** Metres from the nearest wall of the canal: below 0 over its water. */
export function canalAt(x: number, z: number): number {
  let best = 1e9;
  const { line, half } = VALE_CANAL;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best - half;
}

export interface Lay { h: number; /** 0 earth .. 1 bare rock */ rock: number; /** 1 = inside the canal */ wet: number }
const out: Lay = { h: 0, rock: 0, wet: 0 };

/** Height and make of the ground. The answer is reused by the next call. */
export function layAt(x: number, z: number): Lay {
  out.rock = out.wet = 0;
  const canal = canalAt(x, z), solid = awayFromLand(x, z);
  if (solid <= 0.02 && canal > 0) { out.h = 0; return out; }
  const d = awayFromLevel(x, z), n = fbm(x * 0.028 + 5, z * 0.028 + 13), mid = noise(x * 0.23 + 3, z * 0.23), fine = noise(x * 0.9, z * 0.9);
  // ---- long golden swells, higher and higher away from the paths
  let h = 0.5 * smooth(0.6, 4, solid) * smooth(0, 3, d) * (0.3 + mid) + (2.0 + 7.5 * n) * smooth(5, 46, d) + (5 + 16 * n) * smooth(40, 110, d) + (fine - 0.5) * 0.12 * smooth(0.6, 2, d);
  // ---- the hill behind the railway, and the spurs it runs through
  const south = z - RAILS_Z - 2.2, spur = Math.abs(x - X) - TUNNELS.x + (fine - 0.5) * 0.5, over = Math.abs(z - RAILS_Z);
  if (south > 0) {
    const up = 3.6 * smooth(0, 2.6, south + (mid - 0.5) * 1.2) + (3 + 6 * n) * smooth(2, 16, south);
    if (up > h) { h = up; out.rock = (1 - smooth(1.6, 3.6, south + (fine - 0.5))) * smooth(0, 0.5, south); }
  }
  if (spur > 0 && over < 26 && (over > 2.5 || spur > 6.4)) { // the bore of each tunnel stays open
    const wide = 1 - smooth(7, 26, over + (mid - 0.5) * 5);
    const up = (6.6 * smooth(0, 0.5, spur) + (4 + 5 * n) * smooth(0.5, 16, spur)) * wide;
    if (up > h) { h = up; out.rock = Math.max(out.rock, 1 - smooth(0.8, 2.4, spur + (fine - 0.5))); }
  }
  // ---- a bank of rock round the hall and the tower
  const hall = Math.min(awayFromHall(x, z), from({ minX: X - 9, maxX: X + 9, minZ: Z - 114, maxZ: Z - 95 }, x, z));
  if (z < Z - 60 && hall > 2.4) {
    const up = (4.4 + 3 * mid) * smooth(2.8, 7.5, hall + (fine - 0.5) * 1.6) + (2 + 7 * n) * smooth(7, 26, hall);
    if (up > h) { h = up; out.rock = Math.max(out.rock, 0.9 * (1 - smooth(6, 10, hall + (mid - 0.5) * 5))); }
  }
  // the windmills stand on mounds of their own
  for (const [mx, mz] of WINDMILLS) {
    const q = Math.hypot(x - mx, z - mz);
    if (q < 9 && awayFromLand(mx, mz) > 1) h = h * smooth(3.4, 9, q) + mound(mx, mz) * (1 - smooth(3.4, 9, q));
  }
  // ---- the canal: walls of brick in the town, banks of grass outside it
  if (canal < 3 || h > 6) {
    const town = 1 - smooth(46, 62, Math.abs(x - X)), bank = canal - (fine - 0.5) * 0.5 * (1 - town);
    if (canal > 0) h = Math.min(h, (0.15 + 0.42 * bank + 0.02 * bank * bank) * (1 - town) + (0.4 * canal) * town + 0.02);
    else {
      const wall = smooth(-0.15, -0.55, canal), slope = smooth(0.0, -2.4, canal);
      h = -2.0 * (wall * town + slope * (1 - town));
      out.wet = 1;
      out.rock = town;
    }
  }
  out.h = h;
  return out;
}
export const valeHeight = (x: number, z: number): number => layAt(x, z).h;
function mound(mx: number, mz: number): number { return 1.4 + 3.2 * fbm(mx * 0.028 + 5, mz * 0.028 + 13); }
/** How high the ground lies under each windmill. */
export const MILL_FEET = WINDMILLS.map(([x, z]) => (awayFromLand(x, z) > 1 ? mound(x, z) : 0));

/** Paved ways through the fields and the foundry: middle and half size. */
export const VALE_ROADS: readonly (readonly [number, number, number, number])[] = [
  [X, Z - 16.2, 1.7, 15.8], [X - 12.5, Z - 10.4, 11.4, 1.1], [X - 33.4, Z - 10.4, 10, 1.1], [X + 12.8, Z - 4.2, 11.2, 1.1], [X + 33.4, Z - 8.4, 10.2, 1.1], [X + 15.6, Z - 3.0, 1.2, 2.4], [X + 22.4, Z - 6.4, 1.1, 3.1], [X, Z - 62.2, 1.9, 3.8],
];
export const onRoad = (x: number, z: number): boolean => VALE_ROADS.some(([cx, cz, w, d]) => Math.abs(x - cx) < w && Math.abs(z - cz) < d);
export const onBridge = (x: number, z: number): boolean => away(SPANS, x, z) <= 0.05 && away(SOLID, x, z) > 0;
/** Hewn stone or iron underfoot rather than grass. */
export const onStone = (x: number, z: number): boolean => z > Z + 8.6 || (z < Z - 31 && awayFromFoundry(x, z) <= 0.1) || z < Z - 58.6;
export const TOWER_FOOT = CLOCK_TOWER;
export { fbm, noise, smooth };

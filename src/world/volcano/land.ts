import { CRATER, GLASS_POOL, HOT_POOLS, KETTLE, LAVA_FALLS, LAVA_RIVER, SCORIA_MOUTH, VOLCANO, VOLCANO_BRIDGES, VOLCANO_LAND } from '../../data/volcano';
import { fbm, noise, smooth } from '../desert/land';

/**
 * The shape of Mount Mumble. Level where people walk (the game's rules see flat ground there); the cone rises round
 * the lake of lava in the north, its flank is cut open by the springs, the field of black glass and the cleft, and
 * the river of lava runs past the village in a bed with banks of its own.
 */

export const X = VOLCANO.x;
export const Z = VOLCANO.z;
export const LAND = { minX: X - 66, maxX: X + 66, minZ: Z - 134, maxZ: Z + 66 };
/** Height of the lava in the river beside the village, in the crater and in Blackglass Field. */
export const RIVER = -0.62;
export const LAKE = -1.05;
export const POOL = -0.18;
/** Height of the hot water in the springs. */
export const WATER = -0.07;

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
const { hall: HALL, cleft: CLEFT, glass: GLASS, neck: NECK, village: VILLAGE } = VOLCANO_LAND;
const SOLID: Rect[] = Object.values(VOLCANO_LAND);
const SPANS: Rect[] = VOLCANO_BRIDGES.map((b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 }));
/** Level ground nobody walks on: the lanes behind the first houses. */
const LEVEL: Rect[] = [
  { minX: X - 45, maxX: X - 23, minZ: Z + 8.6, maxZ: Z + 26 },
  { minX: X + 23, maxX: X + 47, minZ: Z + 8.6, maxZ: Z + 46 },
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
export const awayFromLevel = (x: number, z: number): number => Math.min(away(SOLID, x, z), away(LEVEL, x, z));
export const awayFromGlass = (x: number, z: number): number => Math.min(from(GLASS, x, z), from(NECK, x, z));
export const awayFromVillage = (x: number, z: number): number => Math.min(from(VILLAGE, x, z), away(LEVEL, x, z));

/** The middle of the river, its corners rounded off, and how far each point is from the spring in the east. */
export const RIVER_LINE: { x: number; z: number; far: number }[] = (() => {
  let line = LAVA_RIVER.line.map(([x, z]) => [x, z] as [number, number]);
  for (let k = 0; k < 3; k++) {
    const next: [number, number][] = [line[0]];
    for (let i = 0; i + 1 < line.length; i++) for (const t of [0.25, 0.75]) next.push([line[i][0] + (line[i + 1][0] - line[i][0]) * t, line[i][1] + (line[i + 1][1] - line[i][1]) * t]);
    line = [...next, line[line.length - 1]];
  }
  let far = 0;
  return line.map(([x, z], i) => { if (i) far += Math.hypot(x - line[i - 1][0], z - line[i - 1][1]); return { x, z, far }; });
})();

export interface Bed { /** Metres from the edge of the river: below 0 over the lava. */ d: number; /** How high the lava stands there. */ y: number; /** Metres down the river, and to which side of its middle. */ far: number; side: number }
const bed: Bed = { d: 0, y: 0, far: 0, side: 0 };
/** The nearest piece of the river of lava. The answer is reused by the next call. */
export function riverAt(x: number, z: number): Bed {
  let best = 1e9, at = 0;
  for (let i = 1; i < RIVER_LINE.length; i++) {
    const a = RIVER_LINE[i - 1], b = RIVER_LINE[i], dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    const q = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (q < best) { best = q; at = a.x + dx * t; bed.far = a.far + (b.far - a.far) * t; bed.side = (x - a.x) * dz - (z - a.z) * dx > 0 ? q : -q; }
  }
  bed.d = best - LAVA_RIVER.half;
  bed.y = lavaLevel(at);
  return bed;
}
/** The river comes down the flank in the east and goes on falling, very slowly, in the west. */
export const lavaLevel = (x: number): number => RIVER + 0.115 * Math.max(0, x - X - 47) * smooth(X + 47, X + 62, x) - 0.012 * Math.max(0, X - 46 - x);

/** Metres from the middle of the crater. */
export const fromCrater = (x: number, z: number): number => Math.hypot(x - CRATER.x, z - CRATER.z);

export interface Lay { h: number; /** 0 soil .. 1 bare rock */ rock: number; /** 1 = in the bed of the lava */ hot: number }
const out: Lay = { h: 0, rock: 0, hot: 0 };

/** Height of the cone by itself, without anything cut into it. */
function cone(x: number, z: number, n: number, mid: number): number {
  const q = fromCrater(x, z), a = Math.atan2(x - CRATER.x, z - CRATER.z);
  // ridges run down from the rim; the rim itself is broken, higher in the north
  const ridge = noise(a * 5.2 + 40, q * 0.02) * 0.6 + noise(a * 12.5 + 7, q * 0.05) * 0.4;
  const rim = CRATER.rim + 5 * (ridge - 0.5) + 5.5 * smooth(0.4, 2.6, Math.abs(a));
  const t = Math.max(0, 1 - (q - 33) / 96);
  return rim * t ** 1.45 * (0.90 + 0.2 * ridge) + 1.6 * (mid - 0.5) * smooth(0, 0.1, t) + (2.4 * n) * (1 - t);
}

/** Height and make of the ground. The answer is reused by the next call. */
export function layAt(x: number, z: number): Lay {
  out.rock = out.hot = 0;
  const solid = awayFromLand(x, z), river = riverAt(x, z), lava = river.d, level = river.y;
  for (const p of HOT_POOLS) {
    const q = Math.hypot(x - p.x, z - p.z) - p.r;
    if (q < 0.9) { out.h = q > 0 ? 0.05 * Math.sin(Math.min(1, q / 0.9) * Math.PI) : Math.max(-1.6, 0.9 * q); return out; }
  }
  const pool = Math.hypot(x - GLASS_POOL.x, z - GLASS_POOL.z) - GLASS_POOL.r;
  if (pool < 0.7 && x < X + 23) { out.h = pool > 0 ? 0.16 * Math.sin((pool / 0.7) * Math.PI) : Math.max(-1.4, 1.4 * pool); out.hot = pool < 0 ? 1 : 0; out.rock = 1; return out; }
  if (solid <= 0.02) {
    // a low lip of cooled lava along the river, except where the bridges start
    const lip = lava < 1.7 && lava > 0 ? 0.20 * Math.sin((lava / 1.7) * Math.PI) * smooth(0.4, 1.6, away(SPANS, x, z)) : 0;
    out.h = lip;
    out.rock = lip > 0.02 ? 1 : 0;
    return out;
  }
  const d = awayFromLevel(x, z), n = fbm(x * 0.028 + 5, z * 0.028 + 13), mid = noise(x * 0.23 + 3, z * 0.23), fine = noise(x * 0.9, z * 0.9);
  const q = fromCrater(x, z), hall = Math.min(from(HALL, x, z), from(CLEFT, x, z)), glass = awayFromGlass(x, z);
  // ---- inside the crater: the lake, and the wall round it in three steps
  if (q < CRATER.r + 9) {
    const wall = q - CRATER.r + (mid - 0.5) * 2.2 + (fine - 0.5) * 0.7;
    if (wall < 0 && q < CRATER.r) { out.h = hall < 0.35 ? -2.4 * smooth(0.02, 0.35, hall) : -2.4; out.hot = 1; out.rock = 1; return out; }
    const top = cone(x, z, n, mid), steps = 0.40 * smooth(0, 0.9, wall) + 0.30 * smooth(2.4, 3.4, wall) + 0.30 * smooth(5.2, 6.8, wall);
    let h = LAKE + 0.3 + (top - LAKE) * steps;
    h *= smooth(0.15, 3.8, d + (fine - 0.5) * 0.7 + (mid - 0.5) * 1.2); // the cleft, and the wall behind the black glass
    out.h = h; out.rock = 1;
    return out;
  }
  // ---- the flank, cut open where people walk: steep beside the black glass, gentle beside the springs
  const top = cone(x, z, n, mid), steep = 1 - smooth(1.5, 12, glass), cut = steep * smooth(0.1, 3.4, d + (fine - 0.5) * 0.9 + (mid - 0.5) * 1.6) + (1 - steep) * smooth(0.4, 26 - 8 * mid, d);
  let h = top * cut + 0.35 * smooth(0.6, 3, solid) * smooth(0, 2, d) * mid + (fine - 0.5) * 0.16 * smooth(0.6, 2, d);
  out.rock = Math.max(steep * smooth(0.2, 0.8, d) * 0.95, smooth(0.45, 0.62, (top * cut) / 30 + (mid - 0.5) * 0.25) * 0.8, 1 - smooth(9, 15, q - CRATER.r));
  // ---- swells of old lava far out, and the ridge behind the village
  h += (1.5 + 6.5 * n) * smooth(8, 60, d) * smooth(40, 110, q) * (z > Z - 40 ? 1 : 0.6) + (4 + 12 * n) * smooth(60, 130, d);
  // ---- the hill with the lava tube
  const west = SCORIA_MOUTH.x + 0.2 - x, side = Math.abs(z - SCORIA_MOUTH.z);
  if (west > -0.4 && side < 19 && z > Z + 26.4) {
    const wide = (1 - smooth(6, 18, side + (mid - 0.5) * 4)) * smooth(Z + 26.4, Z + 29.5, z), up = (5.8 * smooth(0, 0.9, west + (fine - 0.5) * 0.5) + (2.4 + 3 * n) * smooth(0.6, 12, west)) * wide;
    if (side < 2.3 && west < 6.4) { h = 0; out.rock = 1; } // the bore stays open
    else if (up > h) { h = up; out.rock = Math.max(out.rock, 1 - smooth(1.0, 3.2, west + (fine - 0.5))); }
  }
  // ---- the bed of the river: low banks of its own cooled lava, and the melt between them
  if (lava < 15) {
    const bank = level + 0.62 + 0.55 * Math.sin(Math.min(1, Math.max(0, lava) / 3.2) * Math.PI) * (0.6 + 0.8 * mid);
    if (lava > 0) { const k = smooth(2.2, 13, lava + (mid - 0.5) * 2); h = bank * (1 - k) + Math.max(h, bank - 0.5) * k; out.rock = Math.max(out.rock * k, 1 - smooth(1.8, 4.4, lava + (fine - 0.5) * 1.6)); }
    else { h = level - 0.9 * smooth(0, -0.5, lava) + 0.62 * smooth(-0.35, 0, lava); out.hot = 1; out.rock = 1; }
  }
  out.h = h;
  return out;
}
export const volcanoHeight = (x: number, z: number): number => layAt(x, z).h;

/** Streets of six-sided stones in the village: middle and half size; a round place lies about the kettle. */
export const VOLCANO_STREETS: readonly (readonly [number, number, number, number])[] = [
  [X, Z + 17, 2.3, 9.0], [X, Z + 38, 1.8, 6.0], [X - 9.4, Z + 38.4, 9.8, 1.6], [X + 8, Z + 34, 8.0, 1.5], [X - 8, Z + 18, 7.6, 1.5], [X + 8, Z + 18.4, 7.6, 1.5], [X - 15.4, Z + 13, 1.3, 4.6], [X - 13, Z + 9.6, 3.6, 1.2],
];
export const KETTLE_PLACE = 8.6;
/** Trodden ways over the springs and the field: middle and half size. The village and the hall are paved all over. */
export const VOLCANO_ROADS: readonly (readonly [number, number, number, number])[] = [
  [X, Z - 15.6, 1.7, 15.4], [X - 15.4, Z - 2.0, 1.3, 1.2], [X - 13.6, Z - 14.2, 12.0, 1.0], [X - 25.6, Z - 12.6, 1.2, 9.0], [X + 13, Z - 5.2, 11.6, 1.0], [X + 33, Z - 7.6, 10.4, 1.0], [X + 23.6, Z - 6.2, 1.0, 2.0],
  [X, Z - 50, 1.7, 17.0],
];
export const onRoad = (x: number, z: number): boolean => VOLCANO_ROADS.some(([cx, cz, w, d]) => Math.abs(x - cx) < w && Math.abs(z - cz) < d);
export const onBridge = (x: number, z: number): boolean => away(SPANS, x, z) <= 0.05 && away(SOLID, x, z) > 0;
/** Hewn stone underfoot rather than ash or moss. */
export const onStone = (x: number, z: number): boolean => z > Z + 8.4 || z < Z - 64;
/** Metres from the nearest lava anywhere. */
export function toLava(x: number, z: number): number {
  let best = Math.max(0, riverAt(x, z).d);
  if (z < Z - 60) best = Math.min(best, Math.max(0, fromCrater(x, z) - CRATER.r, Math.min(from(HALL, x, z) > 0 ? 0 : 1e9, Math.min(x - HALL.minX, HALL.maxX - x, z - HALL.minZ, HALL.maxZ - z))));
  best = Math.min(best, Math.max(0, Math.hypot(x - GLASS_POOL.x, z - GLASS_POOL.z) - GLASS_POOL.r));
  return Math.min(best, Math.hypot(x - KETTLE.x, z - KETTLE.z) + 2);
}
export const FALLS = LAVA_FALLS;
export { fbm, noise, smooth };

/** 0 cold .. 1 at the edge of the lava: how much of its light falls on the ground at x, z, h metres high. */
export function heatAt(x: number, z: number, h: number): number {
  let heat = Math.exp(-Math.max(0, riverAt(x, z).d) / 1.7) * Math.exp(-Math.max(0, h - 0.4) / 3);
  const q = fromCrater(x, z);
  if (q < CRATER.r + 12) {
    const shore = from(HALL, x, z) > 0 && from(CLEFT, x, z) > 0 ? 0 : Math.min(from(HALL, x, z) > 0 ? Math.min(x - CLEFT.minX, CLEFT.maxX - x) : Math.min(x - HALL.minX, HALL.maxX - x, z - HALL.minZ, HALL.maxZ - z));
    heat = Math.max(heat, Math.exp(-Math.max(0, h - LAKE) / 7.5) * Math.exp(-Math.max(0, shore) / 1.6) * Math.exp(-Math.max(0, q - CRATER.r) / 9));
  }
  for (const f of LAVA_FALLS) heat = Math.max(heat, Math.exp(-Math.max(0, Math.hypot(x - f.x, z - f.z) - f.w * 0.5) / 2.2) * 0.9);
  return Math.max(heat, Math.exp(-Math.max(0, Math.hypot(x - GLASS_POOL.x, z - GLASS_POOL.z) - GLASS_POOL.r) / 1.4), 0.8 * Math.exp(-Math.max(0, Math.hypot(x - KETTLE.x, z - KETTLE.z) - 1.5) / 1.0));
}

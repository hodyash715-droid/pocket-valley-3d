import { DESERT, DESERT_ROCKS, DESERT_WALKABLE, OASIS } from '../../data/desert';

/**
 * The shape of the desert. Level where people walk (the game's rules see flat ground there); round it
 * dunes roll up from the sand, and the canyon and the hall are cut into a red table mountain whose
 * walls climb in steps, one for each bed of stone.
 */

export const X = DESERT.x;
export const LAND = { minX: X - 84, maxX: X + 92, minZ: -104, maxZ: 84 };
/** Tops of the beds of stone, shared by the shape of the walls and their colours. */
export const BEDS = [0, 1.5, 3.3, 4.4, 7.0, 8.1, 11.0, 12.4, 15.2, 17.5];

const NEEDLE = DESERT_ROCKS[0];

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
const [TOWN, DUNES, WEST, CLEFT, CANYON, GATE, HALL] = DESERT_WALKABLE;
/** The hall is a round court, not a box: its corners belong to the rock. */
const SAND: Rect[] = [TOWN, DUNES, WEST];
/** The recess behind the Warden, where the sun gate is carved. */
export const NICHE: Rect = { minX: X - 8.6, maxX: X + 8.6, minZ: -65.4, maxZ: -61 };
const STONE: Rect[] = [CLEFT, CANYON, GATE, HALL, NICHE];

const hash = (x: number, z: number): number => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function noise(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z);
  let u = x - ix, v = z - iz;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return (hash(ix, iz) * (1 - u) + hash(ix + 1, iz) * u) * (1 - v) + (hash(ix, iz + 1) * (1 - u) + hash(ix + 1, iz + 1) * u) * v;
}
export const fbm = (x: number, z: number): number => noise(x, z) * 0.55 + noise(x * 2.13 + 5.2, z * 2.13 + 1.7) * 0.29 + noise(x * 4.4 + 2.8, z * 4.4 + 9.1) * 0.16;
export const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const away = (rects: readonly Rect[], x: number, z: number): number => {
  let best = 1e9;
  for (const r of rects) best = Math.min(best, Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ)));
  return best;
};
/** Metres from the nearest place anyone can stand (0 on it). */
export const awayFromPaths = (x: number, z: number): number => away(DESERT_WALKABLE, x, z);

/** Height of the wall `d` metres behind its foot: a cliff for each hard bed, a ledge on each soft one. */
function steps(d: number, top: number): number {
  let h = 0, foot = 0;
  for (let i = 1; i < BEDS.length; i++) {
    if (BEDS[i - 1] >= top) break;
    const rise = Math.min(BEDS[i], top) - BEDS[i - 1];
    const hard = i % 2 === 0 || i === 1;
    const run = hard ? 0.45 : 0.9;
    const ledge = hard ? 0.35 : 0.1;
    h += rise * smooth(foot, foot + run, d);
    foot += run + ledge;
  }
  return h;
}

/** Long dunes with a gentle windward side and a steep lee, crossing each other. */
function dunes(x: number, z: number): number {
  const wx = x + (noise(x * 0.03, z * 0.03) - 0.5) * 34, wz = z + (noise(x * 0.034 + 40, z * 0.034) - 0.5) * 34;
  const wave = (p: number): number => {
    const t = p - Math.floor(p);
    return t < 0.7 ? smooth(0, 0.7, t) : 1 - smooth(0.7, 1, t);
  };
  const a = wave((wx * 0.86 + wz * 0.5) / 31), b = wave((wx * -0.35 + wz * 0.94) / 47 + 0.3);
  return a * 0.62 + b * 0.38;
}

export interface Lay { h: number; /** 0 sand .. 1 stone */ rock: number }
const out: Lay = { h: 0, rock: 0 };

/** Height and make of the ground. The answer is reused by the next call. */
export function layAt(x: number, z: number): Lay {
  const sand = away(SAND, x, z), stone = away(STONE, x, z);
  const path = Math.min(sand, stone);
  out.h = 0;
  out.rock = 0;
  const rough = (fbm(x * 0.34, z * 0.34) - 0.5) * 2.6 + (noise(x * 1.25, z * 1.25) - 0.5) * 0.7;
  // ---- sand
  const far = smooth(40, 150, path);
  let h = 0;
  if (path > 0) {
    const reach = Math.min(1, path / 26);
    h = dunes(x, z) * (6.5 * reach + 9 * far) * smooth(0, 7, path) + 0.75 * smooth(0, 3.2, path) + noise(x * 0.3, z * 0.3) * 0.25 * smooth(0, 3, path);
  }
  // ---- the table mountain round canyon and hall
  if (path > 0) {
    const lobes = 23 + (fbm(x * 0.05 + 3, z * 0.05) - 0.5) * 16;
    const inner = Math.max(0, Math.min(stone, sand) + Math.max(-0.55, rough) * smooth(0, 1.6, path) - 0.1);
    const outer = Math.max(0, lobes - stone + rough);
    const top = 9 + fbm(x * 0.07 + 11, z * 0.07 + 2) * 9.5;
    const m = Math.min(steps(inner, top), steps(outer * 0.8, top));
    if (stone < lobes) {
          if (m > h) {
        out.rock = 1;
        h = Math.max(h, m + (fbm(x * 0.8, z * 0.8) - 0.5) * 0.35 * smooth(0.4, 2, inner));
      }
    }
  }
  // ---- the needle in the middle of the canyon
  const nd = Math.hypot(x - NEEDLE.x, z - NEEDLE.z) + rough * 0.18;
  if (nd < 3) {
    const up = 3.3 * (1 - smooth(1.7, 2.2, nd)) + 3.7 * (1 - smooth(1.15, 1.6, nd)) + 2.4 * (1 - smooth(0.8, 1.2, nd));
    out.rock = 1;
    h = Math.max(0, up);
  }
  // ---- lone buttes on the horizon
  if (path > 58) {
    const gx = Math.floor(x / 92), gz = Math.floor(z / 92);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const a = gx + i, b = gz + j;
      if (hash(a * 3.1, b * 5.7) < 0.42) continue;
      const cx = (a + 0.2 + 0.6 * hash(a, b + 9)) * 92, cz = (b + 0.2 + 0.6 * hash(a + 7, b)) * 92;
      const r = 13 + hash(a + 2, b + 3) * 22, high = 20 + hash(a + 5, b + 1) * 26;
      const d = Math.hypot((x - cx) * (0.8 + hash(a, b) * 0.7), z - cz) + (fbm(x * 0.09, z * 0.09) - 0.5) * 14;
      if (d > r * 1.9 || away(DESERT_WALKABLE, cx, cz) < 72) continue;
      const up = high * (0.26 * (1 - smooth(r * 0.9, r * 1.9, d)) + 0.40 * (1 - smooth(r * 0.72, r * 0.9, d)) + 0.34 * (1 - smooth(r * 0.46, r * 0.6, d)));
      if (up > h) { h = up; out.rock = 1; }
    }
  }
  // ---- the bed of the oasis pool
  const px = (x - OASIS.x) / (OASIS.w / 2), pz = (z - OASIS.z) / (OASIS.d / 2);
  const pool = Math.hypot(px, pz) + (noise(x * 0.5, z * 0.5) - 0.5) * 0.12;
  if (pool < 1.25) h -= 0.75 * (1 - smooth(0.62, 1.08, pool));
  out.h = h;
  return out;
}
export const desertHeight = (x: number, z: number): number => layAt(x, z).h;

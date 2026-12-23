import { WORLD_LAYOUT } from '../../data/worldLayout';
import { ISLE_RECTS } from '../terrain';

/**
 * The shape of Frostveil Isle in the realistic picture: level where people walk (the game's rules see
 * a flat island), snow drifts rising from there, and a low snow cliff down to the sea.
 */

export const ISLE = { x: 0, z: 410 };
/** The square the island's ground covers. */
export const LAND = { minX: -64, minZ: 348, size: 128 };
export const HALL = { x: 0, z: 441 };
/** Roads as boxes: middle and half size. */
export const ROADS: readonly [number, number, number, number][] = [
  [0, 401, 2.1, 33.5],
  [-20.5, 410.5, 18.5, 1.6],
  [21.5, 413, 19.5, 1.6],
];

/** Where tall winter grass grows and wild creatures hide. */
export const GRASS_PATCHES = WORLD_LAYOUT.grassPatches.filter((p) => p.z > 300);

/** Lantern posts along the road to the hall. */
export const ISLE_LAMP_POSTS: readonly [number, number][] = [[3.1, 384.5], [-3.1, 394.5], [3.1, 404.5], [-3.1, 414.5], [3.1, 424.5]];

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

/** Metres from the nearest place anyone can stand (0 on it). */
export function awayFromPaths(x: number, z: number): number {
  let best = 1e9;
  for (const r of ISLE_RECTS) best = Math.min(best, Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ)));
  return best;
}

/** Metres inland from the water's edge (below 0 in the sea). The sea's own surf follows the same oval. */
export function inland(x: number, z: number): number {
  const rho = Math.hypot((x - ISLE.x) / 57.6, (z - ISLE.z) / 55.6);
  return (1 - rho) * 56.6 + (fbm(x * 0.13 + 20, z * 0.13) - 0.5) * 2.4;
}

/** Height of the snow. Nothing rises above 3 cm where people walk. */
export function isleHeight(x: number, z: number): number {
  const out = awayFromPaths(x, z);
  const coast = inland(x, z);
  let h = 0.006 + (noise(x * 0.8, z * 0.8) - 0.5) * 0.024;
  const wild = smooth(0.5, 8.5, out);
  if (wild > 0) {
    // drifts lie across the wind: long, with a steep lee side
    const a = x * 0.82 + z * 0.57;
    const b = -x * 0.57 + z * 0.82;
    const wave = noise(a * 0.13 + fbm(x * 0.05, z * 0.05) * 2.5, b * 0.05 + 7);
    const ridge = wave < 0.62 ? wave / 0.62 : (1 - wave) / 0.38;
    h += wild * (0.12 + 1.5 * fbm(x * 0.075 + 3, z * 0.075) + 0.75 * ridge * ridge) * (0.25 + 0.75 * smooth(1, 12, coast));
  }
  // the landing stage and the ship lie in open water
  const pier = Math.hypot(Math.max(-3.2 - x, 0, x - 11.5), Math.max(z - 369, 0));
  h *= z < 372 ? smooth(0.3, 5, pier + Math.max(0, z - 367) * 1.4) : 1;
  // a cliff of packed snow, then ice and rock running out under the water
  const edge = smooth(0.1, 1.15, coast + (noise(x * 0.9, z * 0.9) - 0.5) * 0.7 + (pier < 6 && z < 368 ? -1.2 + pier * 0.2 : 0));
  const shelf = 0.05 - Math.max(0, 1.1 - coast) * 0.34;
  return shelf + (h - shelf) * edge;
}

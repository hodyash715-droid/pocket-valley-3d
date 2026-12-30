import { JUNGLE, JUNGLE_BRIDGES, JUNGLE_FALLS, JUNGLE_LAND, JUNGLE_RAVINES } from '../../data/jungle';
import { fbm, noise, smooth } from '../desert/land';

/**
 * The shape of the Emerald Deep. Level where people walk (the game's rules see flat ground there), cut by
 * ravines with a river at the bottom; in the west a cliff with the falls, round it forested hills, and in the
 * north the walls and terraces of the temple.
 */

export const X = JUNGLE.x;
export const Z = JUNGLE.z;
export const LAND = { minX: X - 70, maxX: X + 62, minZ: Z - 118, maxZ: Z + 70 };
/** Height of the river. */
export const RIVER = -4.6;

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
const { court: COURT, gate: GATE, hall: HALL, path: PATH } = JUNGLE_LAND;
const SOLID: Rect[] = Object.values(JUNGLE_LAND);
const TEMPLE: Rect[] = [COURT, GATE, HALL];
const SPANS: Rect[] = JUNGLE_BRIDGES.map((b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 }));

const from = (r: Rect, x: number, z: number): number => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
const away = (rects: readonly Rect[], x: number, z: number): number => {
  let best = 1e9;
  for (const r of rects) best = Math.min(best, from(r, x, z));
  return best;
};
/** Metres from solid ground people walk on (0 on it). */
export const awayFromLand = (x: number, z: number): number => away(SOLID, x, z);
/** The same with the bridges. */
export const awayFromPaths = (x: number, z: number): number => Math.min(away(SOLID, x, z), away(SPANS, x, z));
export const awayFromTemple = (x: number, z: number): number => away(TEMPLE, x, z);

/** The pool under the falls. */
export const BASIN = { x: X - 53.6, z: Z - 7, rx: 5.3, rz: 14 };
/** Metres from the nearest edge of the water's bed: below 0 inside the ravine. */
export function ravineAt(x: number, z: number): number {
  let best = 1e9;
  for (const { line, half } of JUNGLE_RAVINES) {
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1], [bx, bz] = line[i], dx = bx - ax, dz = bz - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - half);
    }
  }
  const e = Math.hypot((x - BASIN.x) / BASIN.rx, (z - BASIN.z) / BASIN.rz);
  return Math.min(best, (e - 1) * BASIN.rx);
}
/** The line where the cliff of the falls stands, west of which it is high ground. */
const brink = (z: number): number => X - 57.4 + (noise(z * 0.23, 4) - 0.5) * 2.2 + 0.0022 * (z - Z + 7) ** 2 * -1;
export const CLIFF_TOP = 13.6;
/** Where the brook that feeds a fall leaves the top: the water's lip. */
export const lipX = (z: number): number => brink(z) - 1.4;

export interface Lay { h: number; /** 0 earth .. 1 bare stone */ rock: number; /** 1 = hewn stone of the temple */ hewn: number; /** 0 dry .. 1 river bed */ wet: number }
const out: Lay = { h: 0, rock: 0, hewn: 0, wet: 0 };

/** Terraces of the temple: metres from its floor and how high the first wall is, to height. */
const tier = (d: number, at: number): number => smooth(at, at + 0.34, d);

/** Height and make of the ground. The answer is reused by the next call. */
export function layAt(x: number, z: number): Lay {
  const solid = awayFromLand(x, z);
  out.rock = out.hewn = out.wet = 0;
  const temple = awayFromTemple(x, z);
  if (solid <= 0.02) {
    out.h = 0;
    if (temple <= 0.02) out.hewn = 1;
    return out;
  }
  const n = fbm(x * 0.045 + 11, z * 0.045 + 6), mid = noise(x * 0.31 + 3, z * 0.31), fine = noise(x * 1.1, z * 1.1);
  // ---- the forest floor: a low bank along the paths, then hills
  const d = solid;
  const rv = ravineAt(x, z) + (noise(x * 0.55 + 7, z * 0.55) - 0.5) * 0.7 * smooth(0.3, 1.6, d);
  let h = 0.55 * smooth(0.5, 3.2, d) * (0.35 + mid) * smooth(0.4, 3, rv) + (4.5 + 10 * n) * smooth(4, 30, d) + (4 + 15 * n) * smooth(26, 76, d) + (fine - 0.5) * 0.16 * smooth(0.6, 2, d);
  // ---- the cliff in the west
  const edge = brink(z), wide = smooth(Z - 58, Z - 30, z) * (1 - smooth(Z + 22, Z + 46, z));
  // ---- ravines: steep walls down to the river, and nothing overhanging above them
  if (rv > 0) {
    const cap = 0.25 + 1.5 * rv + 0.035 * rv * rv + (mid - 0.5) * 1.2 * smooth(0.5, 3, rv);
    if (cap < h) h = Math.max(0, cap);
    if (rv < 2.2) out.rock = 1 - smooth(0.35, 2.2, rv + (fine - 0.5) * 1.2);
  } else {
    const ledges = 0.5 * smooth(-0.15, -0.35, rv) + 0.5 * smooth(-0.75, -1.05, rv);
    const w = smooth(0.05, -1.5, rv) * 0.6 + 0.4 * ledges;
    h = Math.min(h, 0) * (1 - w) + (-6.1 + (mid - 0.5) * 0.9) * w;
    out.rock = 1;
    out.wet = smooth(RIVER + 0.9, RIVER + 0.1, h);
  }
  if (x < X - 47 && wide > 0) {
    const inn = edge - x + (fine - 0.5) * 0.7;
    if (inn > 0) {
      const top = CLIFF_TOP + 6 * smooth(2.5, 22, inn) * (0.5 + n) + (mid - 0.5) * 1.1;
      let up = -6 + 6.5 * smooth(0, 0.9, inn) + 6.2 * smooth(0.55, 1.35, inn) + (top - 6.7) * smooth(1.1, 2.1, inn);
      // brooks cut their way through the top
      for (const [, fz, fw] of JUNGLE_FALLS) {
        const e = Math.abs(z - fz - Math.sin(inn * 0.22) * 1.5 * smooth(3, 9, inn)) - fw / 2;
        if (e < 1.6 && inn > 1.4) up = Math.min(up, CLIFF_TOP - 0.95 + 1.4 * smooth(-0.4, 1.6, e) + 3.2 * smooth(6, 22, inn));
      }
      up = up * wide + h * (1 - wide);
      if (up > h) { h = up; out.rock = Math.max(out.rock, 1 - smooth(1.9, 3.2, inn)); out.wet *= 1 - smooth(0, 0.5, inn); }
    }
  }
  // ---- the temple: hewn walls, terraces, and the steps behind the Warden
  if (temple < 26 && z < COURT.maxZ - 0.4) {
    const dc = from(COURT, x, z), dh = Math.min(from(HALL, x, z), from(GATE, x, z)), hall = smooth(Z - 56, Z - 62, z), dt = Math.min(dc, dh);
    const cell = noise(Math.floor(x / 2.6) * 7.3, Math.floor(z / 2.6) * 3.1), whole = Math.max(hall * 0.92, smooth(0.14, 0.26, cell * 0.85 + 0.15 * mid)); // where a wall fell, a heap of blocks is left
    const wall = 2.7 + 2.3 * hall;
    let t = wall * tier(dt, 0.25) * (0.45 + 0.55 * whole);
    t += (1.7 + 1.2 * hall) * tier(dt, 3.1) * whole + (1.6 + 1.4 * hall) * tier(dt, 6.0) * whole;
    // behind the Warden six high steps go up to the great tree
    const back = HALL.minZ - z;
    if (back > 0) {
      const side = Math.max(0, Math.abs(x - X) - 9);
      let s = 0;
      for (let k = 0; k < 6; k++) s += 1.42 * tier(back - side * 0.35, 0.3 + k * 1.75);
      t = side < 6 ? s * (1 - smooth(0, 6, side)) + t * smooth(0, 6, side) : t;
    }
    // it sinks back into the hill
    const reach = 8.4 + 5 * smooth(0, 6, back), gone = smooth(reach, reach + 12, dt);
    const lost = t * (1 - gone);
    if (lost > h || dt < reach) {
      out.hewn = 1 - smooth(reach - 1.5, reach + 1.5, dt + (mid - 0.5) * 3);
      h = dt < reach ? t : Math.max(h, lost + (fine - 0.5) * 0.4);
      out.rock = 0;
    }
    if (dt > 0.6) h += (fine - 0.5) * 0.22 * out.hewn;
  }
  out.h = h;
  return out;
}
export const jungleHeight = (x: number, z: number): number => layAt(x, z).h;

/** What the jungle sounds like underfoot. */
export const onHewn = (x: number, z: number): boolean => awayFromTemple(x, z) <= 0.3;
export const onBridge = (x: number, z: number): boolean => away(SPANS, x, z) <= 0.05 && away(SOLID, x, z) > 0;
/** The trodden way: middle of each stretch and half size, for the ground, the map and the sounds. */
export const JUNGLE_ROADS: readonly (readonly [number, number, number, number])[] = [
  [X, (PATH.maxZ + Z + 30) / 2, 1.5, (PATH.maxZ - Z - 30) / 2], [X, Z - 1, 1.6, 21.5], [X - 10.5, Z - 8, 9.8, 1.3], [X - 32, Z - 8, 4.5, 1.2], [X + 16, Z - 4, 12, 1.3],
  [X, Z + 37.4, 11, 1.2], [X + 7, Z + 33, 7, 1.0], [X, Z + 12.4, 11.6, 1.1],
];
export const onRoad = (x: number, z: number): boolean => JUNGLE_ROADS.some(([cx, cz, w, d]) => Math.abs(x - cx) < w && Math.abs(z - cz) < d);
export { fbm, noise, smooth };

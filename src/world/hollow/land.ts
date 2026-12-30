import { GIANTS, HOLLOW, HOLLOW_BRIDGES, HOLLOW_HOUSES, HOLLOW_LAND, OLD_UMBRELLA, RING, SKYLIGHTS, STILLMERE } from '../../data/hollow';
import { fbm, noise, smooth } from '../desert/land';

/**
 * The shape of Umber Hollow. Level where people walk (the game's rules see flat ground there); walls of rock go up
 * all round in swells, and a roof of rock lies over everything, high over the caves and low over the passages.
 * How far a point is from the rock is worked out once on a grid; floor, walls and roof are all made from that.
 */

export const X = HOLLOW.x;
export const Z = HOLLOW.z;
export const LAND = { minX: X - 66, maxX: X + 66, minZ: Z - 136, maxZ: Z + 62 };
/** Height of the lake. */
export const WATER = -0.34;

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
const SOLID: Rect[] = Object.values(HOLLOW_LAND);
const SPANS: Rect[] = HOLLOW_BRIDGES.map((b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 }));
const from = (r: Rect, x: number, z: number): number => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
const away = (rects: readonly Rect[], x: number, z: number): number => {
  let best = 1e9;
  for (const r of rects) best = Math.min(best, from(r, x, z));
  return best;
};
/** Metres from solid ground people walk on (0 on it), and the same with the walks of planks. */
export const awayFromLand = (x: number, z: number): number => away(SOLID, x, z);
export const awayFromPaths = (x: number, z: number): number => Math.min(away(SOLID, x, z), away(SPANS, x, z));
export const onPlanks = (x: number, z: number): boolean => away(SPANS, x, z) <= 0.05 && away(SOLID, x, z) > 0;

/** Below 0 over the lake, metres from its edge otherwise. */
export function lakeAt(x: number, z: number): number {
  const dx = (x - STILLMERE.x) / STILLMERE.rx, dz = (z - STILLMERE.z) / STILLMERE.rz, q = Math.hypot(dx, dz);
  return (q - 1) * STILLMERE.rz * (0.9 + 0.5 * Math.abs(dx)) + (fbm(x * 0.09 + 3, z * 0.09) - 0.5) * 5;
}

/** How wide the floor goes on behind the ground people walk on, before the rock begins. */
function margin(x: number, z: number): number {
  const n = fbm(x * 0.075 + 11, z * 0.075 + 4), t = noise(x * 0.24, z * 0.24 + 7);
  const wild = smooth(Z + 2, Z - 6, z) * smooth(Z - 40, Z - 31, z), lake = smooth(Z - 38, Z - 44, z) * smooth(Z - 92, Z - 86, z);
  const narrow = Math.max(1 - smooth(2, 6, Math.abs(z - (Z + 3))), 1 - smooth(2, 5, Math.abs(z - (Z - 36.5))), 1 - smooth(3, 6, Math.abs(z - (Z - 92.5)))) * (1 - smooth(6, 10, Math.abs(x - X)));
  return (1.2 + 1.5 * n + 0.9 * t) + (1 - narrow) * (2.8 * n * (1 - wild) + wild * (1.5 + 7.5 * n) + lake * 2.4 * n);
}

const CELL = 1.25;
interface Field { x0: number; z0: number; nx: number; nz: number; d: Float32Array }
let field: Field | null = null;
/** Metres to the nearest rock: above 0 in the caves, below 0 inside the rock. */
function makeField(): Field {
  const x0 = LAND.minX - 6, z0 = LAND.minZ - 6, nx = Math.ceil((LAND.maxX + 6 - x0) / CELL) + 1, nz = Math.ceil((LAND.maxZ + 6 - z0) / CELL) + 1;
  const open = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * CELL, z = z0 + j * CELL; open[j * nx + i] = Math.min(awayFromPaths(x, z) - margin(x, z), lakeAt(x, z)) < 0 ? 1 : 0; }
  // two sweeps over the grid, passing on the way to the nearest cell of the other kind
  const reach = (want: number): Float32Array => {
    const ax = new Float32Array(nx * nz).fill(1e4), az = new Float32Array(nx * nz).fill(1e4);
    for (let k = 0; k < nx * nz; k++) if (open[k] === want) ax[k] = az[k] = 0;
    const take = (k: number, i: number, j: number, di: number, dj: number): void => {
      if (i + di < 0 || i + di >= nx || j + dj < 0 || j + dj >= nz) return;
      const o = k + di + dj * nx, a = ax[o] + di, b = az[o] + dj;
      if (a * a + b * b < ax[k] * ax[k] + az[k] * az[k]) { ax[k] = a; az[k] = b; }
    };
    for (let j = 0; j < nz; j++) { for (let i = 0; i < nx; i++) { const k = j * nx + i; take(k, i, j, -1, 0); take(k, i, j, 0, -1); take(k, i, j, -1, -1); take(k, i, j, 1, -1); } for (let i = nx - 1; i >= 0; i--) take(j * nx + i, i, j, 1, 0); }
    for (let j = nz - 1; j >= 0; j--) { for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; take(k, i, j, 1, 0); take(k, i, j, 0, 1); take(k, i, j, 1, 1); take(k, i, j, -1, 1); } for (let i = 0; i < nx; i++) take(j * nx + i, i, j, -1, 0); }
    return ax.map((a, k) => Math.hypot(a, az[k]) * CELL);
  };
  const rock = reach(0), cave = reach(1);
  return { x0, z0, nx, nz, d: rock.map((r, k) => (open[k] ? r - CELL / 2 : CELL / 2 - cave[k])) };
}
export function inside(x: number, z: number): number {
  field ??= makeField();
  const { x0, z0, nx, nz, d } = field, fx = Math.min(nx - 1.001, Math.max(0, (x - x0) / CELL)), fz = Math.min(nz - 1.001, Math.max(0, (z - z0) / CELL)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i;
  return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + nx] * (1 - u) + d[k + nx + 1] * u) * v;
}

export interface Lay { h: number; /** 0 soil .. 1 bare rock */ rock: number; /** 0 bare .. 1 overgrown with moss */ moss: number }
const out: Lay = { h: 0, rock: 0, moss: 0 };

/** Height and make of the ground. The answer is reused by the next call. */
export function layAt(x: number, z: number): Lay {
  const path = awayFromPaths(x, z), land = awayFromLand(x, z), n = fbm(x * 0.05 + 5, z * 0.05 + 13), mid = noise(x * 0.31 + 3, z * 0.31), fine = noise(x * 1.1, z * 1.1);
  out.rock = 0;
  let h = 0;
  // ---- the floor: level under feet, in soft humps behind
  if (path > 0.02) h = (0.75 * mid * n + 0.35 * (n - 0.25)) * smooth(0.4, 4, path);
  // ---- the bed of the lake; land that lies in it has a beach a step wide
  const lake = lakeAt(x, z);
  if (lake < 2.5 && land > 0) {
    const shelf = 0.25 + 2.4 * smooth(0.35, 0.75, n) + 0.5 * mid, bed = -2.6 * smooth(shelf, shelf + 2.0 + mid, land) * (1 - smooth(-3.4, 0.4, lake));
    h = h * smooth(-1, 2, lake) + bed;
  }
  // ---- walls, in three swells
  const s = inside(x, z), d = 0.9 - s + (mid - 0.5) * 1.3 + (fine - 0.5) * 0.5, k = smooth(0.15, 1.2, path);
  if (d > 0 && k > 0) {
    const up = (3.4 * smooth(0, 1.0, d) + 3.6 * smooth(0.9 + n * 0.5, 2.4, d) + 13 * smooth(2.2, 6, d)) * (0.75 + 0.6 * n);
    const foot = lake < 1 ? h : Math.max(h, 0);
    h = foot + up * k + (fine - 0.5) * 0.35 * smooth(0.2, 1.2, d) * k;
    out.rock = smooth(0.05, 0.5, d * k);
  }
  out.moss = smooth(0.40, 0.62, n * 0.65 + mid * 0.45 + 0.10 * smooth(1, 4, path)) * (1 - out.rock) * smooth(-0.24, 0.02, h);
  out.h = h;
  return out;
}
export const hollowHeight = (x: number, z: number): number => layAt(x, z).h;

const BAND: readonly [number, number][] = [[Z + 60, 13], [Z + 46, 14], [Z + 34, 17], [Z + 14, 17], [Z + 7, 9.5], [Z - 1, 9.5], [Z - 9, 21], [Z - 26, 21], [Z - 34, 10], [Z - 40, 10], [Z - 47, 17.5], [Z - 82, 17.5], [Z - 90, 9], [Z - 95, 9], [Z - 101, 18], [Z - 140, 18]];
/** Underside of the rock overhead. */
export function roofShape(x: number, z: number): number {
  let high = BAND[0][1];
  for (let i = 1; i < BAND.length; i++) if (z < BAND[i - 1][0]) { const [a, p] = BAND[i - 1], [b, q] = BAND[i]; high = p + (q - p) * Math.min(1, (a - z) / (a - b)); }
  const s = inside(x, z), t = smooth(-2, 12, s);
  // the wings of the wood are lower than its middle
  high -= 4 * smooth(24, 34, Math.abs(x - X)) * smooth(Z - 38, Z - 30, z);
  const swell = (fbm(x * 0.11 + 9, z * 0.11) - 0.5) * 5.2 * t + (noise(x * 0.62, z * 0.62) - 0.5) * 0.9;
  let r = 6.4 + (high - 6.4) * t ** 0.85 + swell;
  // round a hole the rock is even
  for (const [hx, hz, hr] of SKYLIGHTS) { const q = 1 - smooth(hr, hr + 4, Math.hypot(x - hx, z - hz)); if (q > 0) r = r * (1 - q) + (high + 0.6) * q; }
  return Math.max(r, 5.2);
}
/** The same for the camera: the whole region lies under it. */
export const hollowRoof = roofShape;

/** Trodden ways: middle and half size. The square of the village and the floor of the hall are laid with stones. */
export const HOLLOW_ROADS: readonly (readonly [number, number, number, number])[] = [
  [X, Z + 10, 1.8, 5.0], [X, Z + 38, 1.9, 6.0], [X - 9, Z + 17.6, 6.0, 1.2], [X + 9, Z + 17.6, 6.0, 1.2], [X + 9.4, Z + 31.6, 6.4, 1.2], [X - 9.4, Z + 31.6, 6.4, 1.2],
  [X, Z - 14, 1.6, 22], [X - 21, Z - 11.0, 20.4, 0.95], [X + 21.4, Z - 11.6, 20.4, 0.95], [X - 14, Z - 42.4, 14, 0.9], [X + 12.6, Z - 42.0, 12.4, 0.8], [X, Z - 43, 1.7, 8], [X, Z - 65, 1.3, 7.4], [X, Z - 90, 1.7, 9.4], [X - 26.4, Z - 45.4, 1.0, 4.4],
];
export const SQUARE = { x: OLD_UMBRELLA.x, z: OLD_UMBRELLA.z, r: 9.6 };
export const onRoad = (x: number, z: number): boolean => HOLLOW_ROADS.some(([cx, cz, w, d]) => Math.abs(x - cx) < w && Math.abs(z - cz) < d);
/** Flat stones underfoot. */
export const onStone = (x: number, z: number): boolean => Math.hypot(x - SQUARE.x, z - SQUARE.z) < SQUARE.r || Math.hypot(x - RING.x, z - RING.z) < 13.4;
/** Metres from the water for somebody who listens. */
export const toLake = (x: number, z: number): number => Math.max(0, awayFromPaths(x, z) > 0 || z > Z - 41 ? lakeAt(x, z) : Math.min(6, Math.abs(z - (Z - 50)) * 0.5 + 1));

/** What stands on the floor and must stay free of small things: x, z, radius. */
export const TAKEN: readonly (readonly [number, number, number])[] = [
  ...HOLLOW_HOUSES.map((q) => [q.x, q.z, 5.6] as const), ...GIANTS.map((q) => [q.x, q.z, q.r * 1.5] as const),
];
export { fbm, noise, smooth };

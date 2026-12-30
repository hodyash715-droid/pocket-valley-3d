import { ARMCHAIR, BOOK_PRESS, CANDLES, CROSSWORD, DESK, HUSH_TREE, INK_BOTTLE, INK_LAKE, LEAF_PILES, LEAF_PRESS, LEANING_GATE, LIBRARY, LIBRARY_BENCHES, LIBRARY_LAND, LIBRARY_TREES, LOST_BOOKS, OPEN_BOOK, OWL_HOUSES, QUILLS, READING_LAMP, RULER, SHELF, TEA_MUG } from '../../data/library';
import { fbm, noise, seeded, smooth } from '../desert/land';

/**
 * The shape of Pagewood. Level where people walk and where the big books stand (the game's rules see flat ground
 * there); round about rise hills with maples on them. The lake of ink lies in a hollow, and the open book lies in
 * one as well, so that its page is as high as the path that leads onto it.
 */

export const X = LIBRARY.x;
export const Z = LIBRARY.z;
export const LAND = { minX: X - 62, maxX: X + 62, minZ: Z - 156, maxZ: Z + 64 };

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
const SOLID: Rect[] = Object.entries(LIBRARY_LAND).flatMap(([name, r]) => (name === 'page' ? [] : [r]));
const rect = (x0: number, x1: number, z0: number, z1: number): Rect => ({ minX: X + x0, maxX: X + x1, minZ: Z + z0, maxZ: Z + z1 });
/** Level ground nobody walks on: behind the houses, under the shelves, round the bottle, the open book, the chair. */
const LEVEL: Rect[] = [rect(-28, 28, 5, 52), rect(-46, 46, -42, 4), rect(-46, 45, -86, -46), rect(-19, 19, -122, -88), rect(-30, 30, -156, -118)];

const from = (r: Rect, x: number, z: number): number => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
const away = (rects: readonly Rect[], x: number, z: number): number => {
  let best = 1e9;
  for (const r of rects) best = Math.min(best, from(r, x, z));
  return best;
};
const PAGE: Rect = LIBRARY_LAND.page;
/** Metres from ground people walk on (0 on it), and from level ground, walked on or not. */
export const awayFromLand = (x: number, z: number): number => Math.min(away(SOLID, x, z), from(PAGE, x, z));
export const awayFromLevel = (x: number, z: number): number => Math.min(awayFromLand(x, z), away(LEVEL, x, z));

/** Metres from the shore of the lake of ink, below zero on it. */
export function lakeAt(x: number, z: number): number {
  const dx = (x - INK_LAKE.x) / INK_LAKE.rx, dz = (z - INK_LAKE.z) / INK_LAKE.rz, q = Math.hypot(dx, dz);
  const lake = (q - 1) * INK_LAKE.rz * (0.9 + 0.5 * Math.abs(dx)) + (fbm(x * 0.12 + 5, z * 0.12 + 2) - 0.5) * 2.4;
  // where it runs out of the bottle
  const spout = Math.hypot(Math.max(0, INK_BOTTLE.x + 3.4 - x, x - (INK_BOTTLE.x + 9)), (z - INK_BOTTLE.z) * 1.1) - 1.5;
  return Math.min(lake, spout);
}
/** The surface of the ink. */
export const INK = -0.20;

export interface Lay { h: number; /** 0 grass .. 1 bare rock */ rock: number; /** 0 grass .. 1 fallen leaves, ankle deep */ leaves: number }
const out: Lay = { h: 0, rock: 0, leaves: 0 };

/** Height and make of the ground. The answer is reused by the next call. */
export function layAt(x: number, z: number): Lay {
  const solid = away(SOLID, x, z), d = awayFromLevel(x, z);
  const n = fbm(x * 0.028 + 71, z * 0.028 + 13), mid = noise(x * 0.23 + 19, z * 0.23), fine = noise(x * 0.9 + 4, z * 0.9);
  out.rock = 0;
  out.leaves = smooth(0.30, 0.62, fbm(x * 0.07 + 12, z * 0.07 + 3) + 0.42 * smooth(1, 14, d) + (fine - 0.5) * 0.12);
  const ink = z < Z - 50 && z > Z - 82 ? lakeAt(x, z) : 99;
  let h = 0;
  if (solid > 0.02) {
    h = 0.32 * mid * smooth(0.5, 3, solid) * smooth(0, 3, d) + (2.0 + 7.5 * n) * smooth(3, 30, d) + (5 + 19 * n) * smooth(28, 92, d) + (fine - 0.5) * 0.10 * smooth(0.6, 2, d);
    // a bank behind the big book and round the village
    const south = z - (Z + 51);
    if (south > 0) h += 2.2 * smooth(0, 7, south);
    const boulder = smooth(0.82, 0.92, noise(x * 0.12 + 60, z * 0.12 + 29)) * smooth(6, 12, d);
    if (boulder > 0) { h += boulder * (0.9 + 0.8 * fine); out.rock = boulder; }
  }
  if (ink < 1.2) h = Math.min(h, -0.95 * smooth(1.2, -1.6, ink)) ;
  // round the open book the ground sinks, and it lies on the bottom
  const book = Math.max(Math.abs(x - OPEN_BOOK.x) - OPEN_BOOK.w / 2, Math.abs(z - OPEN_BOOK.z) - OPEN_BOOK.d / 2);
  if (book < 9) h -= OPEN_BOOK.drop * smooth(9, 1.4, book) * smooth(0, 1.6, Math.max(from(LIBRARY_LAND.entry as Rect, x, z), book < 0 ? 1.6 : 0));
  else if (z < Z - 118 && Math.abs(x - X) < 40) h -= OPEN_BOOK.drop * smooth(9, 1.4, Math.max(Math.abs(x - X) - 26, 0)) * smooth(0, 1, solid);
  out.h = h;
  return out;
}
export const libraryHeight = (x: number, z: number): number => layAt(x, z).h;

const inGap = (x: number, z: number, more = 0): boolean => { const [a, b] = x < X ? SHELF.gapWest : SHELF.gapEast; return z > Z + a - more && z < Z + b + more; };
/** How high the big books stand here, for the camera: it may not look through them. */
export function libraryWall(x: number, z: number): number {
  const q = Math.abs(x - X);
  if (q > SHELF.face - 0.2 && q < SHELF.face + SHELF.deep + 0.3 && z > Z + SHELF.north && z < Z + SHELF.south + 0.6 && !inGap(x, z, -0.1)) return 9;
  return -9;
}
/** What the camera may not go through overhead: the books that lean on each other. */
export function libraryRoof(x: number, z: number): number {
  const q = Math.abs(x - LEANING_GATE.x);
  if (q < LEANING_GATE.half + 0.4 && Math.abs(z - LEANING_GATE.z) < LEANING_GATE.long / 2) return (LEANING_GATE.h * (LEANING_GATE.half + 0.4 - q)) / (LEANING_GATE.half - 0.1);
  return 1e9;
}

export interface ShelfBook { x: number; z: number; /** thickness, height, depth */ t: number; h: number; d: number; colour: number; kind: number; side: -1 | 1; /** leans against its neighbour, in radians */ lean: number; /** pushed in or pulled out */ out: number }
/** The books of Redleaf Row, on both sides, with their backs to the avenue. */
export const SHELF_BOOKS: readonly ShelfBook[] = ((): ShelfBook[] => {
  const r = seeded(4711), list: ShelfBook[] = [];
  for (const side of [-1, 1] as const) {
    const [a, b] = side < 0 ? SHELF.gapWest : SHELF.gapEast;
    for (const [z1, z0] of [[SHELF.south, b], [a, SHELF.north]]) {
      let z = z1, last = -1;
      while (z - z0 > 1.0) {
        const rest = z - z0, t = rest < 4.4 ? rest : 1.7 + r() * 2.5;
        let colour = Math.floor(r() * 9); if (colour === last) colour = (colour + 3) % 9; last = colour;
        list.push({ x: X + side * (SHELF.face + SHELF.deep / 2), z: Z + z - t / 2, t: t - 0.06, h: 8.2 + r() * 6.2, d: SHELF.deep * (0.86 + r() * 0.14), colour, kind: Math.floor(r() * 5), side, lean: 0, out: r() * 0.5 });
        z -= t;
      }
    }
  }
  return list;
})();

// ------------------------------------------------------------------------------------------------
// What the ground is made of
// ------------------------------------------------------------------------------------------------

/** The bookmark: a ribbon as wide as a street, from Hushwick to the open page. Its middle at z. */
export const ribbonX = (z: number): number => X + (0.62 * Math.sin((z - Z) * 0.19) + 0.34 * Math.sin((z - Z) * 0.083 + 1)) * smooth(Z - 87, Z - 80, z) * smooth(Z + 9, Z + 2, z);
export const RIBBON = { half: 1.35, from: Z - 91.2, to: Z + 10.2 };
const inBox = (x: number, z: number, [cx, cz, w, d]: readonly [number, number, number, number]): boolean => Math.abs(x - cx) < w && Math.abs(z - cz) < d;
export const onRuler = (x: number, z: number): boolean => Math.abs(x - RULER.x) < RULER.w / 2 && Math.abs(z - RULER.z) < RULER.d / 2;
export const onRibbon = (x: number, z: number): boolean => z > RIBBON.from && z < RIBBON.to && !onRuler(x, z) && Math.abs(x - ribbonX(z)) < RIBBON.half;
export const onPage = (x: number, z: number): boolean => Math.abs(x - OPEN_BOOK.x) < OPEN_BOOK.w / 2 && Math.abs(z - OPEN_BOOK.z) < OPEN_BOOK.d / 2;
/** Trodden earth: middle and half size, and the round place under the Hush Tree. */
export const EARTH: readonly (readonly [number, number, number, number])[] = [
  [X, Z + 41.6, 2.9, 9.4], [X, Z + 12.6, 2.6, 6.2], [X - 9, Z + 17.4, 6.4, 2.0], [X + 9, Z + 17.4, 6.4, 2.0], [X - 9, Z + 33.4, 6.4, 2.0], [X + 9, Z + 33.4, 6.4, 2.0], [X - 6.6, Z + 40.6, 4.8, 1.6], [X, Z + 46.4, 6.2, 3.4],
  [X - 14, Z - 17.6, 14.4, 1.5], [X + 14, Z - 12.4, 14.4, 1.5], [X - 12.6, Z - 78.4, 14.2, 1.2], [X + 11.0, Z - 60.4, 9.6, 1.1], [X + 6, Z - 77.6, 4.6, 1.1],
];
export const ROUND = { x: HUSH_TREE.x, z: HUSH_TREE.z, r: 9.4 };
export const onEarth = (x: number, z: number): boolean => EARTH.some((q) => inBox(x, z, q)) || Math.hypot(x - ROUND.x, z - ROUND.z) < ROUND.r;

/** What stands on the ground and must stay free of small things: x, z, radius. */
export const TAKEN: readonly (readonly [number, number, number])[] = [
  ...OWL_HOUSES.map((q) => [q.x, q.z, 5.6] as const), [HUSH_TREE.x, HUSH_TREE.z, 4.6], [BOOK_PRESS.x, BOOK_PRESS.z, 2.2], ...LEAF_PILES.map(([x, z, r]) => [x, z, r + 0.4] as const), ...LIBRARY_BENCHES.map(([x, z]) => [x, z, 1.3] as const),
  ...SHELF_BOOKS.map((q) => [q.x, q.z, 4.4] as const), ...LOST_BOOKS.map((q) => [q[0], q[1], 3.2] as const), [INK_BOTTLE.x, INK_BOTTLE.z, 5.2], ...QUILLS.map(([x, z]) => [x, z, 1.0] as const), [CROSSWORD.x, CROSSWORD.z, 6.0], [DESK.x, DESK.z, 2.2], [LEAF_PRESS.x, LEAF_PRESS.z, 3.0],
  [OPEN_BOOK.x, OPEN_BOOK.z - 6, 17], [OPEN_BOOK.x, OPEN_BOOK.z + 6, 17], ...CANDLES.map(([x, z]) => [x, z, 1.6] as const), [ARMCHAIR.x, ARMCHAIR.z, 19], [READING_LAMP.x, READING_LAMP.z, 6.5], [TEA_MUG.x, TEA_MUG.z, 6.6], ...LIBRARY_TREES.map(([x, z, s]) => [x, z, 1.2 * s] as const), [LEANING_GATE.x, LEANING_GATE.z, 6.4],
];
export { fbm, noise, seeded, smooth };

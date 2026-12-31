import { ACORN_HOUSES, CROWN, CROWN_LAND, CROWN_TWIGS, DECKS, DOOR_HOME, DUG_HOLES, GREAT_MAP, HAT_STAND, HOLLOW_CACTI, HOLLOW_CAVE, isInCrown, LAKE, NUT_HEAPS, ROOT_ARCH, ROOTS, STEM, TOP_NEST, TREE, TREE_BENCHES, TREE_LAND, TRUNK, WING_STAND } from '../../data/tree';
import { fbm, noise, seeded, smooth } from '../desert/land';

/**
 * The shape of the First Tree. Level where people walk (the game's rules see flat ground there). On the ground: meadow
 * round Acornwick, roots like walls, the lake Rootwater in the east and the sand of the Warm Hollow in the west. In the
 * crown: boughs with round backs, and under them, all round, the leaves of the tree itself, a golden hilly country that
 * falls away to every side; far below that there is morning mist.
 */

export const X = TREE.x;
export const Z = TREE.z;
export const C = CROWN.z;
export const LAND = { minX: X - 84, maxX: X + 92, minZ: Z - 66, maxZ: Z + 72 };
export const HIGH_LAND = { minX: X - 84, maxX: X + 84, minZ: C - 96, maxZ: C + 60 };

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
const SOLID: Rect[] = Object.values(TREE_LAND);
const BOUGHS: Rect[] = Object.values(CROWN_LAND);
const rect = (x0: number, x1: number, z0: number, z1: number): Rect => ({ minX: X + x0, maxX: X + x1, minZ: Z + z0, maxZ: Z + z1 });
/** Level ground nobody walks on: behind the houses, in front of the trunk. */
const LEVEL: Rect[] = [rect(-30, 30, 15, 58), rect(-20, 20, -14, 12), rect(-64, -20, -36, 0)];
const DECK: Rect[] = DECKS.map((b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 }));
const from = (r: Rect, x: number, z: number): number => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
const away = (rects: readonly Rect[], x: number, z: number): number => {
  let best = 1e9;
  for (const r of rects) best = Math.min(best, from(r, x, z));
  return best;
};
/** Metres from ground people walk on (0 on it), without the boardwalks; and from level ground, walked on or not. */
export const awayFromLand = (x: number, z: number): number => away(isInCrown(z) ? BOUGHS : SOLID, x, z);
export const awayFromLevel = (x: number, z: number): number => Math.min(awayFromLand(x, z), away(LEVEL, x, z));
export const awayFromDecks = (x: number, z: number): number => away(DECK, x, z);

/** The nearest root: metres from its side (below zero under its back), the height of its back there, and how far across (0 middle .. 1 side). */
export function rootAt(x: number, z: number): { d: number; h: number; across: number } {
  let d = 1e9, h = 0, across = 1;
  for (const line of ROOTS) for (let i = 1; i < line.length; i++) {
    const [ax, az, aw, ah] = line[i - 1], [bx, bz, bw, bh] = line[i], dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), w = aw + (bw - aw) * t, q = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (q - w < d) { d = q - w; h = ah + (bh - ah) * t; across = Math.min(1, q / w); }
  }
  return { d, h, across };
}

/** Radius of the trunk where it stands on the ground, by direction (angle from +z, to +x): it flares out into the roots and is hollowed out over the Warm Hollow. */
export function trunkR(a: number, y = 0): number {
  const flare = Math.exp(-y / 9), ribs = 0.5 + 0.5 * Math.cos(a * 7 + 0.6) , wave = 0.5 + 0.5 * Math.sin(a * 13 + 1.7 + y * 0.03);
  return TRUNK.r * (1 - 0.0012 * y) + (TRUNK.foot - TRUNK.r) * flare * (0.72 + 0.42 * ribs) + 1.3 * ribs + 0.8 * wave;
}
/** Metres from the trunk at the ground, below zero inside. */
export const trunkAt = (x: number, z: number): number => { const dx = x - TRUNK.x, dz = z - TRUNK.z; return Math.hypot(dx, dz) - trunkR(Math.atan2(dx, dz)); };

/** Metres from the water's edge: below zero in the lake. Land and islets stand out of it. */
export function waterAt(x: number, z: number): number {
  const ex = (x - LAKE.x) / LAKE.rx, ez = (z - LAKE.z) / LAKE.rz, e = (Math.hypot(ex, ez) - 1) * Math.min(LAKE.rx, LAKE.rz);
  const land = Math.min(from(TREE_LAND.shore, x, z), from(TREE_LAND.islet, x, z), from(TREE_LAND.fallsIslet, x, z), from(TREE_LAND.court, x, z));
  return Math.max(e, 1.5 + 0.8 * (noise(x * 0.35 + 3, z * 0.35) - 0.5) - land);
}
export const WATER = LAKE.level;
/** The same for what grows and for the look of the ground: where people walk it is dry, however near the lake is. */
export const bankAt = (x: number, z: number): number => waterAt(x, z) + 3 * smooth(1.1, 0, awayFromLand(x, z));

export interface Lay { h: number; /** 0 ground .. 1 bark of the tree */ bark: number; /** 0 green .. 1 the sand of the Warm Hollow (in the crown: 0 bark .. 1 leaves) */ sand: number }
const out: Lay = { h: 0, bark: 0, sand: 0 };

/** The ground at the foot without the roots and the trunk that stand on it: meadow, lake bed, wooded hills far out. */
export function groundAt(x: number, z: number): number {
  const solid = awayFromLand(x, z), d = awayFromLevel(x, z), n = fbm(x * 0.028 + 71, z * 0.028 + 13), mid = noise(x * 0.23 + 9, z * 0.23 + 4), fine = noise(x * 0.9 + 4, z * 0.9);
  let h = 0;
  if (solid > 0.02) h = 0.32 * mid * smooth(0.4, 3, solid) + (0.8 + 4.4 * n) * smooth(4, 34, d) + (fine - 0.5) * 0.08 * smooth(0.6, 2, d) + 0.045 * Math.max(0, d - 40) * n;
  if (d > 70) h += 46 * smooth(70, 360, d) * smooth(0.22, 0.75, fbm(x * 0.0075 + 31, z * 0.0075 + 9)) + 9 * smooth(110, 420, d);
  // a bank behind the door that leads home
  const south = z - (Z + 60);
  if (south > 0 && Math.abs(x - X) < 40) h += 2.2 * smooth(0, 6, south) * smooth(40, 20, Math.abs(x - X));
  // the lake
  const w = waterAt(x, z);
  if (w < 3 && solid > 0) h += (Math.min(h, w < 1.2 ? -0.12 - 2.3 * smooth(1.0, -4.5, w) : h * smooth(1.2, 3, w) - 0.12 * smooth(3, 1.2, w)) - h) * smooth(0, 0.9, solid);
  return h;
}
/** 0 green .. 1 the sand of the Warm Hollow. */
export const sandAt = (x: number, z: number): number => smooth(4.5, 0.5, from(TREE_LAND.hollow, x, z) + (noise(x * 0.23 + 9, z * 0.23 + 4) - 0.5) * 3) * smooth(Z + 2.5, Z - 1.5, z);

function groundLay(x: number, z: number): Lay {
  const solid = awayFromLand(x, z);
  out.bark = 0;
  out.sand = sandAt(x, z);
  let h = groundAt(x, z);
  // roots: round backs, half sunk
  const r = rootAt(x, z);
  if (r.d < 1.2) {
    const back = r.h * Math.sqrt(Math.max(0, 1 - r.across * r.across)) * smooth(0, 0.7, solid);
    if (back > h || r.d < 0.3) { h = Math.max(h, back); out.bark = smooth(1.0, 0.1, r.d) * smooth(0, 0.5, solid); }
  }
  // the trunk itself; the cave in it is made by the trunk's own shape
  const t = trunkAt(x, z);
  if (t < 0.6 && solid > 0.4) { h = Math.max(h, 40 * smooth(0.4, -2.5, t)); out.bark = Math.max(out.bark, smooth(0.6, -0.2, t)); }
  out.h = h;
  return out;
}

/** Between the boughs there are places without a leaf, where one looks down to the mist: middle, radius. Beside the landing they go on outwards, or one would see only the next leaves. */
const GAPS: readonly (readonly [number, number, number])[] = [
  [X - 21, C + 29, 11.5], [X - 39, C + 36, 12], [X - 60, C + 42, 14], [X - 82, C + 47, 16], [X + 22, C + 30, 11], [X + 38, C + 39, 11], [X + 55, C + 50, 14], [X + 72, C + 62, 16], [X - 37, C + 22, 7.5], [X + 36, C + 24, 7.5], [X - 29, C - 11.5, 10], [X + 29.5, C - 11, 10], [X - 24, C - 50, 11], [X + 24.5, C - 51, 11],
  [X - 80, C + 4, 9], [X + 79, C + 5, 9.5], [X - 58, C - 24, 8.5], [X + 57, C - 24, 8.5], [X, C + 58, 8], [X - 56, C + 33, 7.5], [X + 54, C + 34, 7.5],
];
/** 0 under leaves .. 1 in the middle of a gap. */
export function gapAt(x: number, z: number): number {
  const ragged = (noise(x * 0.21 + 2, z * 0.21 + 9) - 0.5) * 5;
  let g = 0;
  for (const [a, b, r] of GAPS) { const q = Math.hypot(x - a, z - b) + ragged; if (q < r + 3) g = Math.max(g, smooth(r + 3, r - 3.5, q)); }
  return g;
}
/** The leaves under the boughs: hills of gold deep down, torn open here and there, and where the tree ends they fall away. */
export function leavesAt(x: number, z: number): number {
  const r = Math.hypot((x - X) * 0.80, (z - (C - 14)) * 0.94), heaps = Math.abs(fbm(x * 0.055 + 3, z * 0.055 + 40) - 0.5) * 11 + 2.6 * noise(x * 0.16, z * 0.16 + 6);
  return -16.5 + heaps - 0.0095 * Math.max(0, r - 50) ** 2 - 62 * gapAt(x, z) ** 1.5;
}
/** The mist far below the crown. */
export const MIST = -62;

/** The sides of the boughs: so far out and so deep they are round; what is under that is a shape of its own (crown.ts). */
export const SIDE = { r: 3.6, h: 4.8 };
const high = (x0: number, x1: number, z0: number, z1: number): Rect => ({ minX: X + x0, maxX: X + x1, minZ: C + z0, maxZ: C + z1 });
/** What one sees of the boughs: where people walk (but for the bridge to the nest, which hangs free), the foot of the broken bough with the door, and a knob for the lookout. */
const BARK: Rect[] = [...Object.entries(CROWN_LAND).filter(([name]) => name !== 'ladder').map(([, r]) => r), high(-4.6, 4.6, 33, 42.5), high(-67.4, -62, 1.6, 6.6)];
/** Metres from the bark one sees. */
export const awayFromBark = (x: number, z: number): number => away(BARK, x, z);
/** The broken bough with the door of the stair. */
export const STUB = { x: X, z: C + 40.0, r: 4.3, h: 8.4 };

/** The nest: round, only its south side is flat, where the bridge arrives. Metres from the line of its rim (below zero inside), and how open it is there (the way in). */
export function nestAt(x: number, z: number): { q: number; gate: number; a: number } {
  const dx = x - TOP_NEST.x, dz = z - TOP_NEST.z, r = Math.hypot(dx, dz) || 1e-6, south = dz / r, a = 20.6, b = south > 0.02 ? 15.3 / south : 1e4;
  return { q: r - (a ** -10 + b ** -10) ** -0.1, gate: dz > 0 ? smooth(6.6, 4.8, Math.abs(dx)) : 0, a: Math.atan2(dx, -dz) };
}

function crownLay(x: number, z: number): Lay {
  const d = away(BARK, x, z), n = fbm(x * 0.06 + 7, z * 0.06 + 21), mid = noise(x * 0.27 + 5, z * 0.27), fine = noise(x * 0.9 + 2, z * 0.9);
  const gap = smooth(9, 5, Math.abs(z - (C - 41))) * smooth(14, 9, Math.abs(x - X)), past = d - (0.10 + 0.75 * n) * (1 - 0.6 * gap), leaves = leavesAt(x, z);
  let h = 0;
  if (d > 0.05) h = (0.14 * mid + 0.05 * fine - 0.05) * smooth(0.2, 1.4, d);
  if (past > 0) {
    // round backs that fall away on both sides, right from where people walk; under the bridge to the nest they end more steeply
    const r = SIDE.r - 2.0 * gap, q = Math.min(1, past / r);
    h -= SIDE.h * (1 - Math.sqrt(1 - q * q)) + Math.max(0, past - r) * 6;
  }
  out.sand = smooth(-0.6, 0.6, leaves - h);
  // the nest: its floor rises softly to the rim, outside it falls away
  if (z < C - 38) {
    const { q, gate } = nestAt(x, z), box = CROWN_LAND.nest, e = from(box, x, z);
    if (e > 0.05 && q < 9) {
      const t = e / (e + Math.max(0.001, -q)), rim = q < 0 ? TOP_NEST.rim * smooth(0, 1, t ** 1.25) : TOP_NEST.rim - (q < 3.4 ? 3.4 * (1 - Math.sqrt(1 - (q / 3.4) ** 2)) : 3.4 + (q - 3.4) * 5);
      const up = rim - gate * (rim > 0 ? rim : 40);
      if (up > h) { h = up; out.sand = smooth(-0.6, 0.6, leaves - h); }
    }
  }
  const s = Math.hypot(x - STEM.x, z - STEM.z) - STEM.r;
  if (s < 0.8) h = Math.max(h, 30 * smooth(0.5, -0.8, s) + 0.5 * smooth(0.8, 0, s));
  const stub = Math.hypot(x - STUB.x, z - STUB.z) - STUB.r;
  if (stub < 0.5) h = Math.max(h, STUB.h * smooth(0.5, -0.4, stub));
  out.h = Math.max(h, leaves);
  out.bark = 1 - out.sand;
  return out;
}

/** Height and make of the ground. The answer is reused by the next call. */
export const layAt = (x: number, z: number): Lay => (isInCrown(z) ? crownLay(x, z) : groundLay(x, z));
export const treeHeight = (x: number, z: number): number => layAt(x, z).h;

/** What the camera may not go through overhead: the root over the path, and the roof of the cave in the bark. */
export function treeRoof(x: number, z: number): number {
  if (Math.abs(z - ROOT_ARCH.z) < 3.0 && Math.abs(x - X) < ROOT_ARCH.half + 3) return ROOT_ARCH.h - 0.4;
  // under the hood: the inside of the vault, a hand's breadth lower than it is (see vaultSkin); beside and behind it there is wood
  const { x: mid, front, half, h, deep } = HOLLOW_CAVE, side = Math.abs(x - mid);
  if (z < front + 1.6 && z > front - deep - 6 && side < half + 5) {
    const d = Math.max(0, front - z) / deep;
    if (d >= 1) return 0;
    const u = side / (half * (1 - d ** 9) ** (1 / 9) - 0.7);
    return u >= 1 ? 0 : (h * (1 - d ** 3.2) ** (1 / 3.2) - 0.6) * (1 - u ** 2.4) ** (1 / 2.4);
  }
  return 1e9;
}

// ------------------------------------------------------------------------------------------------
// What the ground is made of
// ------------------------------------------------------------------------------------------------

/** The path from the door to the trunk bends a little: its middle at z. */
export const pathX = (z: number): number => X + (0.8 * Math.sin((z - Z) * 0.15) + 0.3 * Math.sin((z - Z) * 0.07 + 1)) * smooth(Z + 8, Z + 12, z) * smooth(Z + 22, Z + 18, z);
export const PATH = { half: 1.7, from: Z - 11, to: Z + 60 };
/** Trodden earth: middle and half size, and the round place about the Great Map. */
export const EARTH: readonly (readonly [number, number, number, number])[] = [
  [X - 9, Z + 26.0, 6.8, 1.6], [X + 9, Z + 26.0, 6.8, 1.6], [X - 9, Z + 42.4, 6.8, 1.6], [X + 9, Z + 42.4, 6.8, 1.6], [X, Z + 56.0, 5.4, 3.4],
  [X, Z - 5.6, 6.4, 4.4], [X - 13, Z - 6.6, 9.0, 1.3], [X + 13.6, Z - 3.0, 11.6, 1.3], [X + 25.4, Z - 0.6, 1.8, 1.5],
];
export const ROUND = { x: GREAT_MAP.x, z: GREAT_MAP.z, r: 7.4 };
const inBox = (x: number, z: number, [cx, cz, w, d]: readonly [number, number, number, number]): boolean => Math.abs(x - cx) < w && Math.abs(z - cz) < d;
export const onDeck = (x: number, z: number): boolean => away(DECK, x, z) <= 0.05 && (away([TREE_LAND.shore, TREE_LAND.islet, TREE_LAND.fallsIslet], x, z) > 0);
export const onEarth = (x: number, z: number): boolean => !isInCrown(z) && (EARTH.some((q) => inBox(x, z, q)) || Math.hypot(x - ROUND.x, z - ROUND.z) < ROUND.r || (z > PATH.from && z < PATH.to && Math.abs(x - pathX(z)) < PATH.half));

/** What stands on the ground and must stay free of small things: x, z, radius. */
export const TAKEN: readonly (readonly [number, number, number])[] = [
  ...ACORN_HOUSES.map((q) => [q.x, q.z, 5.4] as const), [GREAT_MAP.x, GREAT_MAP.z, GREAT_MAP.r + 0.8], [DOOR_HOME.x, DOOR_HOME.z, 4.6], ...NUT_HEAPS.map(([x, z, r]) => [x, z, r + 0.6] as const), ...DUG_HOLES.map(([x, z, r]) => [x, z, r + 1.0] as const),
  ...TREE_BENCHES.map(([x, z]) => [x, z, 1.4] as const), ...HOLLOW_CACTI.map(([x, z]) => [x, z, 1.5] as const), [HAT_STAND.x, HAT_STAND.z, 1.6], ...CROWN_TWIGS.map(([x, z]) => [x, z, 1.4] as const), [STEM.x, STEM.z, STEM.r + 1.4], [WING_STAND.x, WING_STAND.z, 2.8],
];
/** Acorns that nobody has found, or managed to carry: x, z, half their thickness, which way the tip points, with their cup (1) or without. */
export const FALLEN: readonly (readonly [number, number, number, number, number])[] = [
  [X - 31.5, Z + 47.5, 1.9, 0.9, 1], [X + 32.5, Z + 52.0, 2.3, -2.2, 1], [X + 30.6, Z + 19.5, 1.5, 2.6, 0], [X - 13.5, Z + 60.5, 1.4, -0.6, 1], [X + 14.6, Z + 57.0, 1.1, 1.9, 1], [X - 19.6, Z + 5.6, 1.2, 1.2, 1], [X + 60.4, Z + 6.6, 1.5, -1.0, 1], [X - 31.4, Z + 20.4, 1.2, 2.2, 0],
];
export { fbm, noise, seeded, smooth };

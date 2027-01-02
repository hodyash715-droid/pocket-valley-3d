import type { GrassPatchDefinition, NpcDefinition, Rect2D, SignDefinition, ZoneBounds } from '../types/game';

/*
 * The First Tree: one tree as big as a mountain, reached through a little round door in a stump beside Dr. Maren's
 * table in Willowbrook, once the Fossil Crest is held. Somebody buried an acorn here and forgot about it; that was the
 * beginning of everything. Squirrels live at its foot and are still looking for the rest of what they buried.
 * The rare families come from here, and in the wild they live nowhere else. The three that used to be on Dr. Maren's table:
 * the sharks in Rootwater, the lake between the roots to the east; the cacti in the Warm Hollow, a cave of bark full of
 * sand to the west; the dragons in the Golden Crown, on boughs as broad as streets. South to north on the ground:
 * Acornwick, the village; the Foot of the Tree, with the way up the Winding Stair. The crown lies further north on the
 * map (it is up there, but the game's rules see flat ground): four boughs that meet in the Fork, and the Topmost Nest.
 * The four that are on the table now live here too, one in each part, and hardly anybody ever sees one.
 * It lies at z < -4250, south of Yesterdale, away from everything else.
 * Plain data: everything that has to know the shape of the tree reads it from here.
 */

/** Middle of the ground at the foot of the tree, and the middle of the Fork in the crown. */
export const TREE = { x: 0, z: -4500 };
export const CROWN = { x: 0, z: -4780 };
const X = TREE.x;
const Z = TREE.z;
const C = CROWN.z;

export function isInTree(z: number): boolean {
  return z < -4250;
}
/** Up in the crown (the whole of it), not on the ground. */
export function isInCrown(z: number): boolean {
  return z < -4650;
}

export const STUMP_OUT = 'doorkeeper-burr';
export const STUMP_HOME = 'doorkeeper-burr-acornwick';
export const STAIR_UP = 'stair-keeper-twig';
export const STAIR_DOWN = 'stair-keeper-twig-crown';
/** Where the little door lets the player out, in Acornwick and back in Willowbrook. */
export const TREE_ARRIVAL = { x: X, z: Z + 54.4, facing: Math.PI };
export const WILLOWBROOK_LANDING = { x: 16.6, z: 14.2, facing: -Math.PI / 2 };
/** The stump with the round door in Willowbrook (it looks west), and the hollow root in Acornwick that leads home (it looks north). */
export const DOOR_STUMP = { x: 19.4, z: 14.2, turn: -Math.PI / 2, r: 1.25 };
export const DOOR_HOME = { x: X, z: Z + 62.0 };
/** Both ends of the Winding Stair. */
export const CROWN_ARRIVAL = { x: X, z: C + 28.4, facing: Math.PI };
export const FOOT_LANDING = { x: X + 5.6, z: Z - 6.2, facing: 0 };

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
const box = (x0: number, x1: number, z0: number, z1: number, z = Z): Box => ({ minX: X + x0, maxX: X + x1, minZ: z + z0, maxZ: z + z1 });
/** Level ground at the foot of the tree. */
export const TREE_LAND = {
  landing: box(-7, 7, 50.6, 59.4),
  village: box(-26, 26, 18, 51),
  gate: box(-3.8, 3.8, 8.6, 18.6),
  court: box(-17, 17, -10.6, 9),
  hollowPath: box(-24.4, -16.6, -9.4, -4.2),
  hollow: box(-60, -24, -32, -3),
  shore: box(16.6, 27, -9, 8.6),
  islet: box(39.4, 57, -8.6, 9),
  fallsIslet: box(37, 57, -38.6, -23.4),
};
/** Boardwalks of planks over Rootwater. `along` = they lead from north to south. */
export interface Deck extends Rect2D { along: boolean }
export const DECKS: readonly Deck[] = [
  { x: X + 33.2, z: Z - 0.6, w: 13.4, d: 3.4, along: false },
  { x: X + 47.4, z: Z - 16.0, w: 3.4, d: 15.8, along: true },
];
/** The boughs of the crown, flat on top: where people walk. */
export const CROWN_LAND = {
  landing: box(-6.4, 6.4, 18.4, 33.6, C),
  fork: box(-17, 17, -8, 19, C),
  west: box(-42.4, -16.4, 0.4, 10.2, C),
  westEnd: box(-63, -42, -9, 17, C),
  east: box(16.4, 40.4, 1.4, 11.2, C),
  eastEnd: box(40, 61, -8, 18, C),
  north: box(-4.8, 4.8, -21.4, -7.6, C),
  terrace: box(-20, 20, -37, -21, C),
  ladder: box(-3.8, 3.8, -45.4, -36.6, C),
  nest: box(-14, 14, -71, -45, C),
};
/** Everywhere people can walk. */
export const TREE_WALKABLE: readonly Box[] = [
  ...Object.values(TREE_LAND),
  ...DECKS.map((b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 })),
  ...Object.values(CROWN_LAND),
];

// ---- the tree
/** The trunk: its middle, its radius a little above the ground (before the roots flare out) and higher up. */
export const TRUNK = { x: X, z: Z - 42, foot: 29.5, r: 23, h: 150 };
/** Roots that run over the ground: points [x, z, half width, height of the back]. Nobody climbs over them. */
export const ROOTS: readonly (readonly (readonly [number, number, number, number])[])[] = [
  // west of the Warm Hollow, a wall
  [[X - 24, Z - 46, 7, 17], [X - 46, Z - 43, 6, 12.5], [X - 64, Z - 33, 5.2, 9], [X - 71, Z - 14, 4.4, 6.4], [X - 78, Z + 8, 3.4, 3.6], [X - 92, Z + 24, 2.2, 1.2]],
  // south of the Warm Hollow, low
  [[X - 21, Z + 1.6, 1.6, 1.5], [X - 34, Z + 1.6, 2.1, 2.6], [X - 50, Z + 2.4, 2.2, 2.5], [X - 62, Z + 7, 1.7, 1.4]],
  // between the court and the hollow
  [[X - 14.6, Z - 29.5, 5.2, 21], [X - 17.4, Z - 23.4, 4.8, 13.2], [X - 19.8, Z - 18.4, 3.5, 7.4], [X - 21.4, Z - 14.4, 2.3, 3.8], [X - 21.9, Z - 11.2, 1.3, 1.7]],
  // between the court and the lake
  [[X + 14.0, Z - 29.5, 5.2, 21], [X + 17.2, Z - 23.4, 5.0, 13.2], [X + 20.2, Z - 18.2, 3.7, 7.6], [X + 23.2, Z - 14.6, 2.5, 4.0], [X + 26.4, Z - 12.2, 1.5, 1.9]],
  // north of Rootwater, the long high one that the waterfalls come down from
  [[X + 23, Z - 48, 7, 20], [X + 42, Z - 47.4, 6, 15], [X + 62, Z - 43, 5.4, 11], [X + 78, Z - 28, 4.6, 7.4], [X + 86, Z - 6, 3.6, 4.4], [X + 96, Z + 14, 2.4, 1.4]],
  // the one that arches over the path: its two ends on the ground
  [[X - 12.4, Z + 13.6, 2.1, 3.6], [X - 16, Z + 13.6, 2.2, 3.2], [X - 30, Z + 13, 2.4, 2.7], [X - 50, Z + 17, 2.0, 1.9], [X - 66, Z + 26, 1.4, 0.9]],
  [[X + 12.4, Z + 13.6, 2.1, 3.6], [X + 16, Z + 13.6, 2.2, 3.2], [X + 32, Z + 14, 2.4, 2.6], [X + 54, Z + 17, 2.0, 1.9], [X + 70, Z + 25, 1.4, 0.9]],
  // behind, where nobody comes
  [[X - 20, Z - 60, 7, 16], [X - 44, Z - 78, 5, 9], [X - 70, Z - 90, 3, 3]],
  [[X + 18, Z - 64, 7, 16], [X + 36, Z - 88, 5, 9], [X + 54, Z - 112, 3, 3]],
];
/** The root over the path from Acornwick: middle, half the way through, height of the opening. */
export const ROOT_ARCH = { x: X, z: Z + 13.6, half: 5.4, h: 8.6 };
/** The round door in the trunk where the Winding Stair begins; from there it climbs round the trunk, outside. */
export const STAIR_DOOR = { x: X, z: Z - 12.2 };
/** Rootwater: an ellipse; the land in it stands out of it. */
export const LAKE = { x: X + 49, z: Z - 14, rx: 34, rz: 31, level: -0.7 };
/** Waterfalls down the long root: x, z of the foot, width, height. */
export const ROOT_FALLS: readonly (readonly [number, number, number, number])[] = [[X + 33.6, Z - 41.0, 3.4, 13.0], [X + 47.4, Z - 41.6, 5.2, 13.6], [X + 61.4, Z - 37.4, 2.6, 9.4]];
/** The Warm Hollow: the vault in the bark over its northern half: middle, the line of its mouth, half its width, height, how far it goes in. */
export const HOLLOW_CAVE = { x: X - 42.2, front: Z - 20.6, half: 19.1, h: 15.4, deep: 12.5 };

// ---- Acornwick
export interface AcornHouse extends Rect2D { h: number; paint: number; door: 'west' | 'east'; kind: 'healer' | 'shop' | 'roaster' | 'elder' }
/** Homes in acorns as big as houses, with their cups for roofs: one stands, one leans, one lies on its side, one has sprouted. */
export const ACORN_HOUSES: readonly AcornHouse[] = [
  { x: X - 19.2, z: Z + 26.0, w: 7.4, d: 7.4, h: 8.4, paint: 0xb9803e, door: 'east', kind: 'healer' },
  { x: X + 19.2, z: Z + 26.0, w: 7.4, d: 9.2, h: 6.4, paint: 0xa8662c, door: 'west', kind: 'shop' },
  { x: X + 19.2, z: Z + 42.4, w: 7.4, d: 7.4, h: 7.2, paint: 0xc4924a, door: 'west', kind: 'roaster' },
  { x: X - 19.2, z: Z + 42.4, w: 7.0, d: 7.0, h: 8.0, paint: 0x9c7038, door: 'east', kind: 'elder' },
];
/** The Great Map of everything that has been buried: a round table of a slice of wood, carved, full of little flags. */
export const GREAT_MAP = { x: X, z: Z + 34.2, r: 3.5, h: 0.95 };
/** Heaps of nuts that somebody has found again. */
export const NUT_HEAPS: readonly (readonly [number, number, number])[] = [[X + 12.8, Z + 47.4, 1.3], [X - 23.4, Z + 34.2, 1.2], [X + 23.4, Z + 34.0, 1.4]];
/** Holes in the grass, with the earth beside them, where nothing was. x, z, radius. */
export const DUG_HOLES: readonly (readonly [number, number, number])[] = [[X - 11.6, Z + 21.4, 0.8], [X + 11.2, Z + 21.2, 0.7], [X - 10.8, Z + 47.6, 0.9], [X + 13.4, Z + 34.0, 0.7]];
/** The boards that say so, beside the holes. */
export const NOT_HERE: readonly (readonly [number, number])[] = DUG_HOLES.map(([x, z, r]) => [x + (x < X ? -1 : 1) * (r + 0.45), z - 0.3]);
/** Little tables and stools of mushrooms and thimble-sized logs: benches, x, z, which way they look. */
export const TREE_BENCHES: readonly (readonly [number, number, number])[] = [
  [X - 9.6, Z + 34.2, Math.PI / 2], [X + 9.6, Z + 34.2, -Math.PI / 2], [X - 14.8, Z - 1.2, Math.PI / 2], [X + 25.6, Z + 6.4, -Math.PI / 2], [X + 15.2, C + 16.6, -Math.PI / 2], [X - 15.2, C + 16.6, Math.PI / 2],
];

// ---- the Warm Hollow
/** Cacti in bloom, as tall as houses: x, z, height. */
export const HOLLOW_CACTI: readonly (readonly [number, number, number])[] = [
  [X - 57.6, Z - 7.0, 6.4], [X - 44.6, Z - 5.2, 4.6], [X - 56.8, Z - 22.6, 7.2], [X - 27.0, Z - 27.6, 6.0], [X - 44.4, Z - 21.2, 5.4], [X - 33.4, Z - 20.2, 4.2], [X - 48.0, Z - 30.4, 6.8], [X - 29.6, Z - 4.8, 3.6],
];
/** The hat stand of Hat Maker Rosalba, and Sunbather Ingo's towel (flat, one can walk on it). */
export const HAT_STAND: Rect2D = { x: X - 30.6, z: Z - 9.8, w: 2.2, d: 1.0 };
export const TOWEL = { x: X - 51.2, z: Z - 18.0, turn: 0.5 };

// ---- the crown
/** The trunk goes on through the Fork; the stair comes out of a round door in it that looks south. */
export const STEM = { x: X, z: C + 8.6, r: 4.6, h: 46 };
/** The door of the stair, in the end of a broken bough to the south of the landing. */
export const CROWN_DOOR = { x: X, z: C + 35.6 };
/** Twigs as thick as trees that stand up from the boughs: x, z, height. */
export const CROWN_TWIGS: readonly (readonly [number, number, number])[] = [
  [X - 14.8, C - 5.6, 13], [X + 14.8, C - 5.2, 12], [X - 60.6, C - 6.4, 14], [X - 45.0, C + 14.6, 11], [X + 58.6, C + 15.4, 13], [X + 43.0, C - 5.4, 12], [X - 17.8, C - 34.6, 12], [X + 17.8, C - 23.4, 13], [X - 60.4, C + 14.2, 10], [X + 58.4, C - 5.4, 11],
];
/** The Topmost Nest: a round nest of boughs; one stands on its floor. The three crowns lie on the rim to the north. */
export const TOP_NEST = { x: X, z: C - 58.0, rx: 14.6, rz: 13.6, rim: 2.6 };
/** Amadou's wings, on their stand at the end of the eastern bough. */
export const WING_STAND: Rect2D = { x: X + 57.6, z: C + 5.0, w: 1.6, d: 4.4 };

/** Lanterns: acorn cups with a light in them, on bent twigs: [x, z]. */
export const TREE_LAMPS: readonly (readonly [number, number])[] = [
  [X - 5.4, Z + 56.4], [X + 5.4, Z + 52.6], [X - 9.0, Z + 44.7], [X + 9.0, Z + 44.7], [X - 9.0, Z + 23.7], [X + 9.0, Z + 23.7], [X - 14.6, Z + 34.2], [X + 14.8, Z + 37.4], [X - 5.0, Z + 19.6], [X + 5.0, Z + 19.6],
  [X - 4.6, Z + 7.4], [X + 4.6, Z + 7.4], [X - 5.4, Z - 9.4], [X + 9.6, Z - 9.4], [X - 15.8, Z - 9.4], [X + 15.8, Z + 7.6],
  [X + 25.8, Z - 3.6], [X + 25.8, Z + 2.4], [X + 40.6, Z - 3.6], [X + 44.4, Z - 7.6], [X + 50.4, Z - 24.6], [X + 38.2, Z - 37.4], [X + 55.8, Z - 37.2], [X + 55.8, Z + 7.8],
  [X - 25.2, Z - 10.4], [X - 37.4, Z - 16.4], [X - 52.6, Z - 27.2], [X - 37.2, Z - 30.6],
  [X - 5.4, C + 32.0], [X + 5.4, C + 24.6], [X - 7.6, C + 3.0], [X + 7.6, C + 3.0], [X - 29.6, C + 1.2], [X - 43.2, C - 0.4], [X + 29.0, C + 10.4], [X + 41.2, C + 12.6], [X - 4.0, C - 14.4], [X + 4.0, C - 20.4], [X - 5.6, C - 36.0], [X + 5.6, C - 36.0], [X - 11.0, C - 48.8], [X + 11.0, C - 48.8], [X - 11.6, C - 66.6], [X + 11.6, C - 66.6], [X - 5.8, C - 69.6], [X + 5.8, C - 69.6], [X - 63.6, C + 11.6], [X + 61.6, C + 11.8],
];

const post = (x: number, z: number, w: number): Rect2D => ({ x, z, w, d: w });
const collide = ({ x, z, w, d }: Rect2D): Rect2D => ({ x, z, w, d });
export const TREE_COLLIDERS: readonly Rect2D[] = [
  ...ACORN_HOUSES.map(collide),
  post(GREAT_MAP.x, GREAT_MAP.z, GREAT_MAP.r * 1.76),
  ...NUT_HEAPS.map(([x, z, r]) => post(x, z, r * 1.7)),
  ...DUG_HOLES.map(([x, z, r]) => post(x, z, r * 1.5)),
  ...NOT_HERE.map(([x, z]) => post(x, z, 0.5)),
  ...TREE_BENCHES.map(([x, z]) => post(x, z, 1.2)),
  // the foot of the trunk bulges into the court on both sides of the door
  { x: X, z: Z - 11.4, w: 5.4, d: 1.8 }, { x: X - 12.6, z: Z - 11.6, w: 9.0, d: 2.6 }, { x: X + 13.2, z: Z - 11.6, w: 8.4, d: 2.6 },
  ...HOLLOW_CACTI.map(([x, z]) => post(x, z, 1.8)),
  HAT_STAND,
  // along the walls of the vault: far enough away for whoever looks over the hero's shoulder, and out of its round corners (in pieces: large ones throw shadows at night)
  ...[Z - 22.7, Z - 29.1].flatMap((z) => [{ x: X - 24.4, z, w: 1.8, d: 6.4 }, { x: X - 59.7, z, w: 1.4, d: 6.4 }]), ...[-55.8, -46.6, -37.4, -28.2].map((x) => ({ x: X + x, z: Z - 31.8, w: 9.2, d: 1.2 })),
  post(STEM.x, STEM.z, STEM.r * 1.84), { x: STEM.x, z: STEM.z, w: STEM.r * 2.1, d: STEM.r * 1.2 }, { x: STEM.x, z: STEM.z, w: STEM.r * 1.2, d: STEM.r * 2.1 },
  ...CROWN_TWIGS.map(([x, z]) => post(x, z, 1.4)),
  WING_STAND,
  ...TREE_LAMPS.map(([x, z]) => post(x, z, 0.5)),
];
/** What stands in Willowbrook for this region: the stump with the door. */
export const DOOR_STUMP_COLLIDERS: readonly Rect2D[] = [{ x: DOOR_STUMP.x + 0.1, z: DOOR_STUMP.z, w: 2.6, d: 2.8 }];

export const TREE_ZONES: ZoneBounds[] = [
  { id: 'acornwick', name: 'Acornwick', subtitle: 'We Buried It Somewhere Here', music: 'town', minX: X - 80, maxX: X + 80, minZ: Z + 13.6, maxZ: Z + 80 },
  { id: 'warm-hollow', name: 'The Warm Hollow', subtitle: 'The Sun Comes In and Stays for a While', music: 'route', minX: X - 80, maxX: X - 20.4, minZ: Z - 60, maxZ: Z + 13.6 },
  { id: 'rootwater', name: 'Rootwater', subtitle: 'What the Tree Drinks', music: 'route', minX: X + 17, maxX: X + 90, minZ: Z - 60, maxZ: Z + 13.6 },
  { id: 'tree-foot', name: 'The Foot of the Tree', subtitle: 'It Was Only One Acorn', music: 'route', minX: X - 20.4, maxX: X + 17, minZ: Z - 60, maxZ: Z + 13.6 },
  { id: 'golden-crown', name: 'The Golden Crown', subtitle: 'Mind the Gaps Between the Leaves', music: 'route', minX: X - 80, maxX: X + 80, minZ: C - 41, maxZ: C + 60 },
  { id: 'topmost-nest', name: 'The Topmost Nest', subtitle: 'Higher Than This Is Only Weather', music: 'route', minX: X - 80, maxX: X + 80, minZ: C - 110, maxZ: C - 41 },
];

/*
 * The first three rare families: cubs mostly, now and then a grown one. About one meeting in eight, and only in their own
 * part of the tree. The rest of the tall grass belongs to families one knows from elsewhere, big ones by now.
 */
const shy = (cub: string, young: string, grown: string, k = 1) => [
  { speciesId: cub, minLevel: 8, maxLevel: 9, weight: 7 * k },
  { speciesId: young, minLevel: 20, maxLevel: 21, weight: 3 * k },
  { speciesId: grown, minLevel: 34, maxLevel: 35, weight: 2 * k },
];
const SHARKS = shy('aquashell', 'tidaltort', 'leviajaw');
const CACTI = shy('sproutling', 'floradon', 'saguardian');
const DRAGONS = shy('emberkit', 'pyrodrake', 'solardrake');
/*
 * The four of Dr. Maren's table, far rarer still: about one meeting in thirty, and never the family of the player's
 * own first partner (systems/fieldGuide.ts). The leaf pangolins at the foot of the tree, the forge oxen in the Warm
 * Hollow, the river hippos in Rootwater, the thunder kangaroos in the Golden Crown.
 */
const PANGOLINS = shy('panglet', 'pangleaf', 'artigolin', 0.25);
const OXEN = shy('coalf', 'kilnox', 'forgehorn', 0.25);
const HIPPOS = shy('hippuddle', 'pondamus', 'rivermaw', 0.25);
const KANGAROOS = shy('jerbolt', 'wattaby', 'voltaroo', 0.25);

export const TREE_PATCHES: GrassPatchDefinition[] = [
  {
    id: 'grass-tf-1', zone: 'tree-foot', x: X - 11.0, z: Z + 3.4, w: 8.6, d: 8,
    encounters: [
      { speciesId: 'granitox', minLevel: 34, maxLevel: 35, weight: 34 },
      { speciesId: 'russetail', minLevel: 36, maxLevel: 37, weight: 28 },
      { speciesId: 'branchorn', minLevel: 36, maxLevel: 37, weight: 20 },
      { speciesId: 'skullwarden', minLevel: 39, maxLevel: 40, weight: 8 },
      ...PANGOLINS,
    ],
  },
  {
    id: 'grass-rw-1', zone: 'rootwater', x: X + 21.6, z: Z + 0.6, w: 5.6, d: 9,
    encounters: [
      { speciesId: 'mirelord', minLevel: 34, maxLevel: 35, weight: 36 },
      { speciesId: 'plashypus', minLevel: 36, maxLevel: 37, weight: 30 },
      { speciesId: 'reefgard', minLevel: 36, maxLevel: 37, weight: 18 },
      ...SHARKS,
      ...HIPPOS,
    ],
  },
  {
    id: 'grass-rw-2', zone: 'rootwater', x: X + 49.8, z: Z + 2.0, w: 11.6, d: 9.6,
    encounters: [
      { speciesId: 'reefgard', minLevel: 36, maxLevel: 37, weight: 34 },
      { speciesId: 'prestiguin', minLevel: 36, maxLevel: 37, weight: 28 },
      { speciesId: 'fathompus', minLevel: 40, maxLevel: 41, weight: 14 },
      ...SHARKS,
      ...HIPPOS,
    ],
  },
  {
    id: 'grass-rw-3', zone: 'rootwater', x: X + 47.0, z: Z - 32.6, w: 13.6, d: 7.6,
    encounters: [
      { speciesId: 'prestiguin', minLevel: 37, maxLevel: 37, weight: 28 },
      { speciesId: 'atollarch', minLevel: 40, maxLevel: 41, weight: 24 },
      { speciesId: 'marshking', minLevel: 40, maxLevel: 41, weight: 24 },
      ...SHARKS,
      ...HIPPOS,
    ],
  },
  {
    id: 'grass-wh-1', zone: 'warm-hollow', x: X - 37.4, z: Z - 10.6, w: 9.6, d: 8,
    encounters: [
      { speciesId: 'miravix', minLevel: 34, maxLevel: 35, weight: 36 },
      { speciesId: 'whorlbloom', minLevel: 34, maxLevel: 35, weight: 28 },
      { speciesId: 'canyodon', minLevel: 34, maxLevel: 35, weight: 20 },
      ...CACTI,
      ...OXEN,
    ],
  },
  {
    id: 'grass-wh-2', zone: 'warm-hollow', x: X - 51.4, z: Z - 9.6, w: 9, d: 8,
    encounters: [
      { speciesId: 'canyodon', minLevel: 34, maxLevel: 35, weight: 34 },
      { speciesId: 'venoleap', minLevel: 34, maxLevel: 35, weight: 26 },
      { speciesId: 'gardenwhorl', minLevel: 39, maxLevel: 40, weight: 16 },
      ...CACTI,
      ...OXEN,
    ],
  },
  {
    id: 'grass-wh-3', zone: 'warm-hollow', x: X - 35.8, z: Z - 26.2, w: 11, d: 7.4,
    encounters: [
      { speciesId: 'whorlbloom', minLevel: 35, maxLevel: 35, weight: 28 },
      { speciesId: 'mesaurus', minLevel: 39, maxLevel: 40, weight: 24 },
      { speciesId: 'mirathane', minLevel: 39, maxLevel: 40, weight: 24 },
      ...CACTI,
      ...OXEN,
    ],
  },
  {
    id: 'grass-gc-1', zone: 'golden-crown', x: X - 53.6, z: C + 5.4, w: 12.6, d: 13,
    encounters: [
      { speciesId: 'canopard', minLevel: 36, maxLevel: 37, weight: 34 },
      { speciesId: 'nimbusk', minLevel: 36, maxLevel: 37, weight: 28 },
      { speciesId: 'gryphant', minLevel: 36, maxLevel: 37, weight: 20 },
      ...DRAGONS,
      ...KANGAROOS,
    ],
  },
  {
    id: 'grass-gc-2', zone: 'golden-crown', x: X + 48.8, z: C + 5.4, w: 11, d: 13,
    encounters: [
      { speciesId: 'spraybeak', minLevel: 36, maxLevel: 37, weight: 34 },
      { speciesId: 'canopard', minLevel: 36, maxLevel: 37, weight: 24 },
      { speciesId: 'heraldryx', minLevel: 40, maxLevel: 41, weight: 16 },
      ...DRAGONS,
      ...KANGAROOS,
    ],
  },
  {
    id: 'grass-gc-3', zone: 'golden-crown', x: X + 11.0, z: C - 29.4, w: 9.6, d: 9.4,
    encounters: [
      { speciesId: 'gryphant', minLevel: 37, maxLevel: 37, weight: 28 },
      { speciesId: 'zephard', minLevel: 40, maxLevel: 41, weight: 24 },
      { speciesId: 'stormtusk', minLevel: 40, maxLevel: 41, weight: 24 },
      ...DRAGONS,
      ...KANGAROOS,
    ],
  },
];

const W = -Math.PI / 2;
const E = Math.PI / 2;

export const TREE_NPCS: NpcDefinition[] = [
  // ---- the stump beside Dr. Maren's table in Willowbrook
  {
    id: STUMP_OUT, name: 'Doorkeeper Burr', role: 'villager', zone: 'starter-town', x: 17.4, z: 12.0, facing: W, folk: 'squirrel-door',
    shirtColor: 0x4a6a3a, hatColor: 0xb8863a, hairColor: 0xa85a2a,
    dialogueBefore: ['Pst. Do you see this stump? Everybody walks past it. You walked past it on your very first day. It has a door.'],
  },
  {
    id: STUMP_HOME, name: 'Doorkeeper Burr', role: 'villager', zone: 'acornwick', x: X - 3.8, z: Z + 56.6, facing: E, folk: 'squirrel-door',
    shirtColor: 0x4a6a3a, hatColor: 0xb8863a, hairColor: 0xa85a2a,
    dialogueBefore: ["The door leads home, right beside Dr. Maren's table. It is not far. It only looks far because you went the long way round."],
  },
  // ---- Acornwick, the village of the squirrels
  {
    id: 'tree-medic', name: 'Healer Linden', role: 'nurse', zone: 'acornwick', x: X - 14.2, z: Z + 26.0, facing: E, folk: 'squirrel-healer',
    shirtColor: 0xa7e8bd, hatColor: 0xffffff, hairColor: 0xb8683a,
    dialogueBefore: ['Come in, sit down, open your mouth. ...Not you. Your partners. For scratches I have ointment, for tired legs I have a hammock, and for everything else I have a nut. It nearly always turns out to be the nut.'],
  },
  {
    id: 'tree-trader', name: 'Trader Cob', role: 'merchant', zone: 'acornwick', x: X + 14.2, z: Z + 26.0, facing: W, folk: 'squirrel-trader',
    shirtColor: 0x8a4a2a, hatColor: 0x3a5a4a, hairColor: 0x9a4a22,
    dialogueBefore: ['Welcome! I have the finest stock in the whole tree. Half of it is on the shelf. The other half I put somewhere safe. If you should see it, let me know.'],
  },
  {
    id: 'great-aunt-filberta', name: 'Great-Aunt Filberta', role: 'villager', zone: 'acornwick', x: X - 14.4, z: Z + 42.4, facing: E, folk: 'squirrel-elder',
    shirtColor: 0x6a4a7a, hatColor: 0xe8dcc8, hairColor: 0xb8b0a8,
    dialogueBefore: [
      'You want to know who planted the tree? Nobody did! Somebody buried an acorn for the winter and forgot where. And when they came back to look for it, there was a tree in the way.',
      'That was the first one. All the others came out of it: the forests, the meadows, and the little ones on the table of that nice doctor in Willowbrook. Sharks from the roots, cacti from the hollow, dragons from the crown. And four more, so shy that I have seen each of them only once. Nowhere else in the world do they run about free.',
      'So if you ever forget something, child, do not be cross with yourself. Come back in a thousand years and have a look at what has become of it.',
    ],
  },
  {
    id: 'nut-roaster-praline', name: 'Nut Roaster Praline', role: 'villager', zone: 'acornwick', x: X + 14.2, z: Z + 42.4, facing: W, folk: 'squirrel-roaster',
    shirtColor: 0xd8c8a8, hatColor: 0xffffff, hairColor: 0xb0602c,
    dialogueBefore: ['Roasted nuts! Hot, sweet, and nobody has ever buried one of mine. They try. They get as far as the third step, and then the bag is empty.'],
  },
  {
    id: 'little-kernel', name: 'Little Kernel', role: 'villager', zone: 'acornwick', x: X + 5.4, z: Z + 22.6, facing: -0.6, folk: 'squirrel-kid',
    shirtColor: 0xe8b03a, hairColor: 0xc8743a,
    dialogueBefore: ['I have buried something! It is a secret where. It is such a good secret that I do not know it either!'],
  },
  {
    id: 'treasure-mapper-cashew', name: 'Treasure Mapper Cashew', role: 'villager', zone: 'acornwick', x: X - 4.8, z: Z + 30.2, facing: 0.8, folk: 'squirrel-mapper',
    shirtColor: 0x3a5a7a, hatColor: 0xc8a060, hairColor: 0xa04e24,
    dialogueBefore: ['This is the Great Map. Every flag is a nut that somebody has buried. There are four thousand flags. We have found eleven nuts. Nine of them were in the kitchen.'],
  },
  {
    id: STAIR_UP, name: 'Stair Keeper Twig', role: 'villager', zone: 'tree-foot', x: X + 3.8, z: Z - 8.6, facing: 0, folk: 'squirrel-stairs',
    shirtColor: 0x7a5a2a, hatColor: 0xd8a83a, hairColor: 0x8a3e1e,
    dialogueBefore: ['The Winding Stair. Three thousand steps, eleven landings, one bench. The bench is on landing two. That was a mistake in the planning.'],
  },
  {
    id: STAIR_DOWN, name: 'Stair Keeper Twig', role: 'villager', zone: 'golden-crown', x: X + 4.0, z: C + 29.8, facing: W, folk: 'squirrel-stairs',
    shirtColor: 0x7a5a2a, hatColor: 0xd8a83a, hairColor: 0x8a3e1e,
    dialogueBefore: ['Down is quicker. You may take the handrail. I mean: hold on to it. Sliding is forbidden. ...I am going to look the other way now.'],
  },
  // ---- Ida, the rival of the tree: she has to be the first, everywhere
  {
    id: 'ida-foot', name: 'Ida Foremost', role: 'trainer', zone: 'tree-foot', x: X + 2.6, z: Z + 4.4, facing: W, sightRange: 4.5,
    shirtColor: 0xc23a4a, hatColor: 0xf0c040, hairColor: 0x2a2030,
    dialogueBefore: [
      'First! I was here first! Did you see that? I touched the tree before you did. It is official.',
      'I was the first at school, the first on every summit and the first at breakfast. You can be second. Second is quite good too. For other people.',
    ],
    dialogueAfter: ['You have won... first? No. No, no, no. That was only the warm-up. The first battle is the SECOND one. Everybody knows that!'],
    party: [{ speciesId: 'merrygrand', level: 46 }, { speciesId: 'sovrynx', level: 47 }, { speciesId: 'nimbray', level: 43 }],
    rewardCoins: 4400, scaleToPlayer: 1,
  },
  {
    id: 'ida-crown', name: 'Ida Foremost', role: 'trainer', zone: 'golden-crown', x: X + 2.4, z: C + 15.8, facing: W, sightRange: 4.5,
    shirtColor: 0xc23a4a, hatColor: 0xf0c040, hairColor: 0x2a2030, requiresDefeated: 'ida-foot',
    dialogueBefore: [
      'First again! I ran up all three thousand steps. I ran past the bench. I did not look at the view, I had no time. What view?',
      'Do you know what it is like to be the first? You get there, and it is very quiet. And then you wait until somebody comes, so that you can say it to them. ...I have been standing here for two hours.',
    ],
    dialogueAfter: ['Fine. Then I shall be the first at the top. And you will come afterwards. You will come, will you not? ...I only ask because of the ranking.'],
    party: [{ speciesId: 'merrygrand', level: 48 }, { speciesId: 'sovrynx', level: 50 }, { speciesId: 'aetherion', level: 50 }, { speciesId: 'monsoonyx', level: 51 }],
    rewardCoins: 5000, scaleToPlayer: 2,
  },
  {
    id: 'ida-nest', name: 'Ida Foremost', role: 'trainer', zone: 'topmost-nest', x: X + 3.4, z: C - 48.4, facing: W, sightRange: 4.8,
    shirtColor: 0xc23a4a, hatColor: 0xf0c040, hairColor: 0x2a2030, requiresDefeated: 'ida-crown',
    dialogueBefore: [
      'I was not the first. Somebody was already sitting up here. A very small dragon. It looked at me and moved over a little.',
      'So I sat down. And I saw the view. And do you know what I thought? I thought: I hope that somebody comes soon, so that I can show them. And then YOU came. Second! And I have never been so pleased about a second! Come on, one more. Just because it is nice.',
    ],
    dialogueAfter: ['I lost, and I did not even look at the score. Is that allowed?', 'Go ahead. Maple is waiting. I shall hold the branch back for you. After you! ...I have never said that before. It feels lovely.'],
    party: [{ speciesId: 'merrygrand', level: 53 }, { speciesId: 'aetherion', level: 54 }, { speciesId: 'monsoonyx', level: 54 }, { speciesId: 'sovrynx', level: 55 }],
    rewardCoins: 5800, scaleToPlayer: 3,
  },
  // ---- trainers of the lake, the hollow and the crown
  {
    id: 'ripple-reader-selma', name: 'Ripple Reader Selma', role: 'trainer', zone: 'rootwater', x: X + 43.0, z: Z - 5.4, facing: 0.4, sightRange: 5,
    shirtColor: 0x3a7a8a, hatColor: 0xe8d8b0, hairColor: 0x2a1c18,
    dialogueBefore: [
      'Do not step on the edge! I am reading. Every ripple says something. This one here says... "plop". And that one: "somebody with large feet is coming".',
      'You see? It is never wrong. The next one says that we are going to battle.',
    ],
    dialogueAfter: ['The water says that you have won. It could have told me that beforehand. It only ever tells me afterwards. That is the trouble with water.'],
    party: [{ speciesId: 'tarnarch', level: 46 }, { speciesId: 'delugeon', level: 47 }, { speciesId: 'archipelord', level: 47 }],
    rewardCoins: 3800, scaleToPlayer: 1,
  },
  {
    id: 'pebble-skipper-jonne', name: 'Pebble Skipper Jonne', role: 'trainer', zone: 'rootwater', x: X + 40.4, z: Z - 27.4, facing: E, sightRange: 5,
    shirtColor: 0xb0603a, hatColor: 0x3a4a6a, hairColor: 0xd8b878,
    dialogueBefore: [
      'Seven! Did you count? Seven jumps! My record is nine, but on that day a shark helped along with its nose.',
      'The sharks always bring the pebble back. They think that this is the game. I have been throwing the same pebble since March. Its name is Olav.',
    ],
    dialogueAfter: ['You throw your partners into battle the way I throw Olav: with plenty of spin, and in the hope that they will come back. And they do!'],
    party: [{ speciesId: 'mirabilord', level: 47 }, { speciesId: 'archipelord', level: 48 }, { speciesId: 'tarnarch', level: 48 }],
    rewardCoins: 4000, scaleToPlayer: 1,
  },
  {
    id: 'hat-maker-rosalba', name: 'Hat Maker Rosalba', role: 'trainer', zone: 'warm-hollow', x: X - 30.4, z: Z - 12.4, facing: Math.PI, sightRange: 5,
    shirtColor: 0xc84a7a, hatColor: 0xe8a83a, hairColor: 0x3a2018,
    dialogueBefore: [
      'I make the finest hats in the world. And then I came here. And here the hats GROW. With flowers. On cacti!',
      'I have been sitting here for a year, trying to find out how they do it. I have asked them. They hum. Let us battle, or I shall start to cry into the felt.',
    ],
    dialogueAfter: ['Now I have understood! They do not make the hats at all. They simply stand in the sun until one comes. I am going to try that. Starting now. Do not wait for me.'],
    party: [{ speciesId: 'tricerosa', level: 46 }, { speciesId: 'myceliarch', level: 47 }, { speciesId: 'edenbloom', level: 48 }],
    rewardCoins: 3900, scaleToPlayer: 1,
  },
  {
    id: 'sunbather-ingo', name: 'Sunbather Ingo', role: 'trainer', zone: 'warm-hollow', x: X - 48.6, z: Z - 16.0, facing: E, sightRange: 5,
    shirtColor: 0xe8784a, hatColor: 0xf0e0a0, hairColor: 0xb87a3a,
    dialogueBefore: [
      'Is this place still free, you ask? No. There is a towel on it. I put it there at five in the morning. In April.',
      'I have not gone for a walk since then. If I get up, somebody will lie down there. Battle me, but quietly, and please do not cast a shadow.',
    ],
    dialogueAfter: ['Look at that. While we were battling, a little cactus lay down on my towel. ...It is smiling. Well. I suppose then I can finally go and see the lake.'],
    party: [{ speciesId: 'stratarex', level: 46 }, { speciesId: 'mirasolar', level: 47 }, { speciesId: 'helioking', level: 49 }],
    rewardCoins: 4100, scaleToPlayer: 1,
  },
  {
    id: 'nap-guard-dormer', name: 'Nap Guard Dormer', role: 'trainer', zone: 'warm-hollow', x: X - 42.2, z: Z - 25.4, facing: E, sightRange: 5, folk: 'squirrel-guard',
    shirtColor: 0x5a6a8a, hatColor: 0x8a94a8, hairColor: 0x9a5428,
    dialogueBefore: [
      'Halt! Who goes there? This is the cubs\' nap time. I am the guard. I never close my eyes, not for one single... single...',
      '...Hm? Halt! Who goes there?',
    ],
    dialogueAfter: ['Not a sound got through to them. That is what a guard is for. Was I asleep? I was not asleep. I was listening with my eyes shut.'],
    party: [{ speciesId: 'skullwarden', level: 43 }, { speciesId: 'threadbaron', level: 46 }, { speciesId: 'ossarok', level: 49 }],
    rewardCoins: 4000, scaleToPlayer: 1,
  },
  {
    id: 'leaf-catcher-samara', name: 'Leaf Catcher Samara', role: 'trainer', zone: 'golden-crown', x: X - 46.4, z: C + 7.4, facing: E, sightRange: 5, folk: 'squirrel-catcher',
    shirtColor: 0xd8983a, hatColor: 0xb84a2a, hairColor: 0xc06a30,
    dialogueBefore: [
      'If you catch a leaf before it touches the ground, you may make a wish. I have caught six hundred and twelve.',
      'I always wish for the same thing: another leaf. It works every time! Look out, you are standing where the next one comes down!',
    ],
    dialogueAfter: ['There! Caught! This one is yours. Make a wish. ...No, do not tell me! Although, if it is a leaf, I could help.'],
    party: [{ speciesId: 'thousandfold', level: 47 }, { speciesId: 'antlerion', level: 48 }, { speciesId: 'octoberon', level: 50 }],
    rewardCoins: 4300, scaleToPlayer: 1,
  },
  {
    id: 'wing-tester-amadou', name: 'Wing Tester Amadou', role: 'trainer', zone: 'golden-crown', x: X + 54.4, z: C + 5.2, facing: W, sightRange: 5,
    shirtColor: 0x4a8ab0, hatColor: 0x8a5a30, hairColor: 0x1c1614,
    dialogueBefore: [
      'These wings are finished. Canvas, ash wood, eleven hundred stitches. I have tested everything: the straps, the seams, the wind. Only one small thing is still missing. The jump.',
      'The little dragons come every morning and look at me. Then they go "hm", and jump. Just like that. Shall we have a battle? Then I do not have to do it today.',
    ],
    dialogueAfter: ['Do you know what one of the little ones did yesterday? It fell. And it landed in the leaves, laughed, and climbed up again. ...The leaves are quite soft, then. Interesting. I shall make a note of that. Tomorrow!'],
    party: [{ speciesId: 'typhoonarch', level: 48 }, { speciesId: 'skymarch', level: 48 }, { speciesId: 'stratowing', level: 51 }],
    rewardCoins: 4500, scaleToPlayer: 1,
  },
  {
    id: 'warden-maple', name: 'Warden Maple', role: 'gym-leader', zone: 'topmost-nest', x: X, z: C - 65.4, facing: 0, folk: 'squirrel-warden',
    shirtColor: 0xb8762a, hatColor: 0xe8c04a, hairColor: 0xb8562a,
    dialogueBefore: [
      'You have come all the way round. In at the beginning, through the whole world, and out again right beside the table where you chose your first partner. It is a very long way for ten steps.',
      'I am Maple. It was my grandmother who forgot the acorn. My great-great-grandmother. With about forty more greats. We look after what became of it. Three kings live in this tree, and four little ones who let nobody come near them. The doctor in Willowbrook looks after those who want to see the world.',
      'One of them went with you. I would like to see what became of that. Show me!',
    ],
    dialogueAfter: [
      'So that is what comes of it when somebody small is given a good friend and a long road. The kings are quite quiet. They only do that when they are proud.',
      'Take the Acorn Crest. It is the very first acorn, or at least we have agreed that it is. Bury it somewhere. And then please forget where.',
    ],
    party: [{ speciesId: 'antlerion', level: 55 }, { speciesId: 'elderspore', level: 55 }, { speciesId: 'thornmonarch', level: 57 }, { speciesId: 'abyssking', level: 58 }, { speciesId: 'sunsovereign', level: 60 }],
    rewardCoins: 12000, badgeReward: 'Acorn Crest', scaleToPlayer: 3,
  },
];

export const TREE_SIGNS: SignDefinition[] = [
  { id: 'sign-acornwick', x: X - 6.2, z: Z + 48.8, title: 'ACORNWICK', lines: ['ACORNWICK — Village of the squirrels. If you find something, it is ours. If you lose something, it is also ours, but we do not know where.', 'North: the Foot of the Tree. You cannot miss it.'] },
  { id: 'sign-great-map', x: X + 4.6, z: Z + 38.6, title: 'THE GREAT MAP', lines: ['THE GREAT MAP — Please do not take the flags out. Please do not eat the flags.'] },
  { id: 'sign-tree-foot', x: X - 6.4, z: Z + 6.4, title: 'THE FIRST TREE', lines: ['THE FIRST TREE — Planted by accident.', 'East: Rootwater. West: the Warm Hollow. Up: the Golden Crown.'] },
  { id: 'sign-rootwater', x: X + 18.4, z: Z - 6.6, title: 'ROOTWATER', lines: ['ROOTWATER — Swimming allowed. The sharks here only bite when they laugh, and they laugh a lot.'] },
  { id: 'sign-warm-hollow', x: X - 26.4, z: Z - 6.0, title: 'THE WARM HOLLOW', lines: ['THE WARM HOLLOW — Nap time from one to three. And from three to one.'] },
  { id: 'sign-crown', x: X - 4.8, z: C + 20.4, title: 'THE GOLDEN CROWN', lines: ['THE GOLDEN CROWN — West and east: the sunny boughs. North: the Topmost Nest.', 'If you drop something, do not worry. By the time it arrives, it will be autumn.'] },
  { id: 'sign-nest', x: X + 7.4, z: C - 34.6, title: 'THE TOPMOST NEST', lines: ['THE TOPMOST NEST — Warden: Maple. Three kings are at home. Please wipe your feet.', 'Recommended team level: 48 and up.'] },
];

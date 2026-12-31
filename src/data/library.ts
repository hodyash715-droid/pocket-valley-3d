import type { GrassPatchDefinition, NpcDefinition, Rect2D, SignDefinition, ZoneBounds } from '../types/game';

/*
 * Pagewood: a library for very big readers, in the middle of a red autumn forest, reached through a book as big as a
 * barn door that somebody left on Lakeshore Trail, once the Carousel Crest is held. The big readers stepped out three
 * hundred years ago and asked the owls to keep their place. South to north: Hushwick, the village of the owls round
 * the Hush Tree; Redleaf Row, the avenue between the shelves; Inkwell Glade, with the lake of ink; and the Open Page,
 * where nobody has turned over since. It lies at z < -3250, south of Merrymoor, away from everything else.
 * Plain data: everything that has to know the shape of the library reads it from here.
 */

/** Middle of the way through the forest; the whole region is laid out round it. */
export const LIBRARY = { x: 0, z: -3500 };
const X = LIBRARY.x;
const Z = LIBRARY.z;

export function isInLibrary(z: number): boolean {
  return z < -3250 && z > -3750;
}

export const BOOK_OUT = 'lending-owl-tuffet';
export const BOOK_HOME = 'lending-owl-tuffet-hushwick';
/** Where the big book lets the player out, in Hushwick and back on Lakeshore Trail. */
export const LIBRARY_ARRIVAL = { x: X, z: Z + 41.6, facing: Math.PI };
export const LAKESHORE_LANDING = { x: 42, z: -52.6, facing: Math.PI };
/** The book on Lakeshore Trail (it looks north), and the inside of its back cover in Hushwick. */
export const DOOR_BOOK = { x: 42, z: -49.2, turn: Math.PI };
export const DOOR_BACK = { x: X, z: Z + 53.4 };

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
const box = (x0: number, x1: number, z0: number, z1: number): Box => ({ minX: X + x0, maxX: X + x1, minZ: Z + z0, maxZ: Z + z1 });
/** Level ground where people walk. */
export const LIBRARY_LAND = {
  landing: box(-7, 7, 42.6, 51.4),
  village: box(-25, 25, 9, 43),
  gate: box(-3.6, 3.6, 1.6, 9.4),
  row: box(-16.4, 16.4, -40, 2),
  gapWest: box(-24.4, -16, -20.4, -14.8),
  nookWest: box(-43, -23.6, -30.4, -5.6),
  gapEast: box(16, 24.4, -15.2, -9.6),
  nookEast: box(23.6, 43, -26, -1.4),
  pass: box(-4.2, 4.2, -48.6, -39.6),
  glade: box(-42, 42, -84, -48.2),
  entry: box(-4.2, 4.2, -93, -83.6),
  page: box(-13.8, 13.8, -119, -92.4),
};
export const LIBRARY_WALKABLE: readonly Box[] = Object.values(LIBRARY_LAND);

// ---- Hushwick
export interface OwlHouse extends Rect2D { h: number; paint: number; door: 'west' | 'east'; kind: 'healer' | 'shop' | 'teapot' | 'volume' }
/** What the big readers left lying about, with a door in it: a book face down, a pile of books, a teapot, a book on end. */
export const OWL_HOUSES: readonly OwlHouse[] = [
  { x: X - 18.8, z: Z + 17.4, w: 7.4, d: 8.2, h: 6.4, paint: 0x2c6b52, door: 'east', kind: 'healer' },
  { x: X + 18.8, z: Z + 17.4, w: 7.4, d: 8.4, h: 6.6, paint: 0x8c2a26, door: 'west', kind: 'shop' },
  { x: X + 18.8, z: Z + 33.4, w: 7.4, d: 7.4, h: 7.4, paint: 0x2f5f8c, door: 'west', kind: 'teapot' },
  { x: X - 18.8, z: Z + 33.4, w: 6.0, d: 6.6, h: 8.8, paint: 0x7a4a1e, door: 'east', kind: 'volume' },
];
/** The old oak in the middle of the village: radius of its trunk and height of its crown. Most of the owls live in it. */
export const HUSH_TREE = { x: X, z: Z + 25.6, r: 3.0, h: 19 };
/** The press in which Gluebell mends what the big readers wore out. */
export const BOOK_PRESS: Rect2D = { x: X - 11.8, z: Z + 40.0, w: 2.8, d: 1.7 };
/** Rustle's leaves, in alphabetical order. */
export const LEAF_PILES: readonly (readonly [number, number, number])[] = [[X + 7.6, Z + 11.4, 0.8], [X + 10.0, Z + 11.0, 1.05], [X + 12.8, Z + 11.6, 0.9]];
/** Rubbers to sit on: x, z, which way they look. */
export const LIBRARY_BENCHES: readonly (readonly [number, number, number])[] = [
  [X - 10.4, Z + 25.6, Math.PI / 2], [X + 10.4, Z + 25.6, -Math.PI / 2], [X + 11.4, Z - 24.6, -Math.PI / 2], [X - 40.4, Z - 17.6, Math.PI / 2], [X + 12.6, Z - 57.0, Math.PI],
];
/** Two big books that lean on each other; the way to Redleaf Row leads through under them. */
export const LEANING_GATE = { x: X, z: Z + 5.5, half: 4.0, h: 9.6, long: 6.4 };

// ---- Redleaf Row
/** The shelves on both sides of the avenue: from there outwards, `deep` metres, as far as the gaps that lead to the nooks. */
export const SHELF = { face: 17.0, deep: 7.0, south: 1.4, north: -40.4, gapWest: [-20.6, -14.6] as const, gapEast: [-15.4, -9.4] as const };
/** Books that somebody put back wrongly, flat on the ground, half grown over: x, z, w, d, turn, how many on top of each other. */
export const LOST_BOOKS: readonly (readonly [number, number, number, number, number, number])[] = [
  [X + 12.6, Z - 4.4, 3.4, 4.6, 0.3, 2], [X - 12.8, Z - 34.6, 3.6, 4.8, -0.25, 3], [X - 39.6, Z - 27.0, 3.4, 4.4, 0.5, 1], [X + 39.6, Z - 4.6, 3.4, 4.4, -0.4, 2], [X - 38.6, Z - 80.0, 3.8, 5.0, 0.2, 3],
];

// ---- Inkwell Glade
/** The lake of ink: an ellipse. */
export const INK_LAKE = { x: X - 13, z: Z - 66, rx: 21, rz: 6.4 };
/** The bottle it all ran out of. */
export const INK_BOTTLE = { x: X - 37.4, z: Z - 66.4, r: 3.3 };
/** The ruler that lies across it: middle, width and length. */
export const RULER = { x: X, z: Z - 66, w: 4.4, d: 17 };
/** Quills stuck in the ground like poplars: x, z, height, which way they bend. */
export const QUILLS: readonly (readonly [number, number, number, number])[] = [
  [X - 24.6, Z - 74.6, 9.6, 0.4], [X - 14.6, Z - 57.0, 8.2, 2.2], [X + 13.4, Z - 69.8, 8.8, 4.6], [X + 33.6, Z - 57.8, 9.0, 1.1], [X + 38.8, Z - 72.0, 10.0, 3.6], [X - 38.8, Z - 51.6, 8.8, 5.4], [X + 5.8, Z - 81.0, 7.4, 5.9],
];
/** A crossword as big as a room; Casimir is on seven down. */
export const CROSSWORD = { x: X + 24.6, z: Z - 64.4, size: 8.4 };
/** Blot's desk. */
export const DESK: Rect2D = { x: X + 11.6, z: Z - 77.6, w: 2.6, d: 1.4 };
/** Linnea's press: two books with a leaf between them. */
export const LEAF_PRESS: Rect2D = { x: X - 30.4, z: Z - 80.0, w: 4.6, d: 3.4 };

// ---- the Open Page
/** The book that lies open. One stands on it as high as everywhere else; it is the ground round it that lies lower, by `drop`. */
export const OPEN_BOOK = { x: X, z: Z - 105.8, w: 30, d: 28.4, drop: 0.9 };
export const CANDLES: readonly (readonly [number, number, number])[] = [[X - 12.6, Z - 94.0, 2.6], [X + 12.6, Z - 94.0, 3.4], [X - 12.6, Z - 117.6, 3.8], [X + 12.6, Z - 117.6, 2.9]];
/** The chair somebody only got up from for a moment, the lamp they left on, and their tea. */
export const ARMCHAIR = { x: X, z: Z - 139.6, w: 27, h: 27 };
export const READING_LAMP = { x: X + 21.5, z: Z - 128.5, h: 30 };
export const TEA_MUG = { x: X - 22.5, z: Z - 125.5, r: 4.2, h: 7.6 };

/** Lanterns that hang from pencils: [x, z]. */
export const LIBRARY_LAMPS: readonly (readonly [number, number])[] = [
  [X - 5.6, Z + 46.6], [X + 5.6, Z + 42.0], [X - 9.8, Z + 33.4], [X + 9.8, Z + 33.4], [X - 9.8, Z + 17.6], [X + 9.8, Z + 17.6], [X - 14.6, Z + 25.6], [X + 14.6, Z + 25.6], [X - 7.4, Z + 41.4], [X + 14.4, Z + 41.4], [X - 4.6, Z + 10.4], [X + 4.6, Z + 10.4],
  [X - 3.8, Z - 1.4], [X + 3.8, Z - 7.6], [X - 3.8, Z - 14.0], [X + 3.8, Z - 20.6], [X - 3.8, Z - 27.4], [X + 3.8, Z - 34.0], [X - 3.6, Z - 40.0], [X - 14.6, Z - 21.4], [X + 14.6, Z - 8.6], [X - 25.4, Z - 13.6], [X + 25.6, Z - 16.4], [X - 36.6, Z - 7.6], [X + 41.0, Z - 23.4],
  [X + 3.8, Z - 48.8], [X - 3.8, Z - 56.4], [X + 3.8, Z - 56.4], [X - 3.8, Z - 75.6], [X + 3.8, Z - 75.6], [X - 16.0, Z - 78.6], [X + 18.0, Z - 70.4], [X + 18.6, Z - 57.4], [X - 28.8, Z - 57.8], [X - 3.6, Z - 84.8], [X + 3.6, Z - 84.8],
];
/** Maples that stand where people walk: x, z, size. */
export const LIBRARY_TREES: readonly (readonly [number, number, number])[] = [
  [X - 23.0, Z + 25.6, 0.9], [X + 23.2, Z + 25.4, 0.9], [X - 13.6, Z - 3.0, 1.0], [X + 13.2, Z - 18.6, 1.05], [X - 13.8, Z - 25.6, 0.95], [X + 13.6, Z - 36.8, 1.0], [X - 41.4, Z - 8.0, 1.0], [X + 41.6, Z - 14.0, 1.05], [X + 40.2, Z - 49.8, 1.0], [X - 40.4, Z - 59.0, 1.0], [X - 7.4, Z - 82.0, 0.95], [X + 38.8, Z - 82.2, 1.05],
];

const collide = ({ x, z, w, d }: Rect2D): Rect2D => ({ x, z, w, d });
const post = (x: number, z: number, w: number): Rect2D => ({ x, z, w, d: w });
export const LIBRARY_COLLIDERS: readonly Rect2D[] = [
  ...OWL_HOUSES.map(collide),
  post(HUSH_TREE.x, HUSH_TREE.z, HUSH_TREE.r * 2.3),
  BOOK_PRESS,
  ...LEAF_PILES.map(([x, z, r]) => post(x, z, r * 1.6)),
  ...LIBRARY_BENCHES.map(([x, z]) => post(x, z, 1.2)),
  ...LOST_BOOKS.map(([x, z, w, d]) => ({ x, z, w, d })),
  // the ink: the ellipse in steps, on both sides of the ruler
  { x: X - 18.6, z: Z - 66, w: 24.0, d: 10.6 }, { x: X - 32.2, z: Z - 66, w: 3.4, d: 5.2 }, { x: X - 4.6, z: Z - 66, w: 4.4, d: 11.2 }, { x: X + 3.8, z: Z - 66, w: 3.0, d: 8.0 }, { x: X + 6.4, z: Z - 66, w: 2.4, d: 4.6 },
  post(INK_BOTTLE.x, INK_BOTTLE.z, INK_BOTTLE.r * 2.1),
  ...QUILLS.map(([x, z]) => post(x, z, 0.8)),
  DESK,
  LEAF_PRESS,
  ...CANDLES.map(([x, z]) => post(x, z, 1.9)),
  ...LIBRARY_TREES.map(([x, z, s]) => post(x, z, 0.9 * s)),
  ...LIBRARY_LAMPS.map(([x, z]) => post(x, z, 0.5)),
];
/** What stands on Lakeshore Trail for this region: the book. */
export const DOOR_BOOK_COLLIDERS: readonly Rect2D[] = [{ x: DOOR_BOOK.x, z: DOOR_BOOK.z + 0.1, w: 4.4, d: 1.8 }];

export const LIBRARY_ZONES: ZoneBounds[] = [
  { id: 'hushwick', name: 'Hushwick', subtitle: 'Shh. Thank You. That Was Already Too Loud', music: 'town', minX: X - 60, maxX: X + 60, minZ: Z + 5.4, maxZ: Z + 66 },
  { id: 'redleaf-row', name: 'Redleaf Row', subtitle: 'Fiction on the Left, Facts on the Right', music: 'route', minX: X - 60, maxX: X + 60, minZ: Z - 44, maxZ: Z + 5.4 },
  { id: 'inkwell-glade', name: 'Inkwell Glade', subtitle: 'Somebody Only Wanted to Write a Quick Note', music: 'route', minX: X - 60, maxX: X + 60, minZ: Z - 88, maxZ: Z - 44 },
  { id: 'open-page', name: 'The Open Page', subtitle: 'Please Keep Our Place', music: 'route', minX: X - 40, maxX: X + 40, minZ: Z - 150, maxZ: Z - 88 },
];

export const LIBRARY_PATCHES: GrassPatchDefinition[] = [
  {
    id: 'grass-rr-1', zone: 'redleaf-row', x: X - 10.4, z: Z - 9.6, w: 8, d: 9,
    encounters: [
      { speciesId: 'conkit', minLevel: 28, maxLevel: 29, weight: 34 },
      { speciesId: 'chestnip', minLevel: 32, maxLevel: 33, weight: 24 },
      { speciesId: 'leaflit', minLevel: 28, maxLevel: 29, weight: 16 },
    ],
  },
  {
    id: 'grass-rr-2', zone: 'redleaf-row', x: X - 33.4, z: Z - 18.8, w: 11, d: 13,
    encounters: [
      { speciesId: 'leaflit', minLevel: 28, maxLevel: 29, weight: 30 },
      { speciesId: 'folibat', minLevel: 32, maxLevel: 33, weight: 26 },
      { speciesId: 'fawnel', minLevel: 28, maxLevel: 29, weight: 16 },
      { speciesId: 'paperbat', minLevel: 36, maxLevel: 37, weight: 5 },
    ],
  },
  {
    id: 'grass-rr-3', zone: 'redleaf-row', x: X + 9.8, z: Z - 30.4, w: 8.4, d: 9,
    encounters: [
      { speciesId: 'creaslet', minLevel: 28, maxLevel: 29, weight: 34 },
      { speciesId: 'foldrake', minLevel: 32, maxLevel: 33, weight: 24 },
      { speciesId: 'conkit', minLevel: 28, maxLevel: 29, weight: 16 },
    ],
  },
  {
    id: 'grass-rr-4', zone: 'redleaf-row', x: X + 34.2, z: Z - 14.4, w: 11, d: 13,
    encounters: [
      { speciesId: 'fawnel', minLevel: 28, maxLevel: 29, weight: 30 },
      { speciesId: 'brackbuck', minLevel: 32, maxLevel: 33, weight: 26 },
      { speciesId: 'creaslet', minLevel: 28, maxLevel: 29, weight: 12 },
      { speciesId: 'russetail', minLevel: 36, maxLevel: 37, weight: 6 },
    ],
  },
  {
    id: 'grass-ig-1', zone: 'inkwell-glade', x: X + 25.4, z: Z - 53.0, w: 13, d: 7,
    encounters: [
      { speciesId: 'foldrake', minLevel: 32, maxLevel: 33, weight: 28 },
      { speciesId: 'chestnip', minLevel: 32, maxLevel: 33, weight: 24 },
      { speciesId: 'pleatwing', minLevel: 36, maxLevel: 37, weight: 8 },
    ],
  },
  {
    id: 'grass-ig-2', zone: 'inkwell-glade', x: X - 26.4, z: Z - 53.2, w: 16, d: 7,
    encounters: [
      { speciesId: 'brackbuck', minLevel: 32, maxLevel: 33, weight: 28 },
      { speciesId: 'folibat', minLevel: 32, maxLevel: 33, weight: 24 },
      { speciesId: 'branchorn', minLevel: 36, maxLevel: 37, weight: 8 },
    ],
  },
  {
    id: 'grass-ig-3', zone: 'inkwell-glade', x: X + 27.0, z: Z - 77.2, w: 16, d: 9,
    encounters: [
      { speciesId: 'russetail', minLevel: 36, maxLevel: 37, weight: 20 },
      { speciesId: 'branchorn', minLevel: 36, maxLevel: 37, weight: 18 },
      { speciesId: 'pleatwing', minLevel: 36, maxLevel: 37, weight: 18 },
      { speciesId: 'paperbat', minLevel: 36, maxLevel: 37, weight: 18 },
      { speciesId: 'stagrove', minLevel: 40, maxLevel: 41, weight: 4 },
      { speciesId: 'origon', minLevel: 40, maxLevel: 41, weight: 4 },
    ],
  },
];

const W = -Math.PI / 2;
const E = Math.PI / 2;

export const LIBRARY_NPCS: NpcDefinition[] = [
  // ---- the book on Lakeshore Trail
  {
    id: BOOK_OUT, name: 'Lending Owl Tuffet', role: 'villager', zone: 'lakeshore-trail', x: 38.9, z: -50.4, facing: Math.PI, folk: 'owl-lender',
    shirtColor: 0x2f5f8c, hatColor: 0x8c2a26, hairColor: 0x9a7a54,
    dialogueBefore: ['Whoo goes there? ...Sorry. I have to say that, it is in my contract. This book is not lost, by the way. It is only a little bigger than the slot for returns.'],
  },
  {
    id: BOOK_HOME, name: 'Lending Owl Tuffet', role: 'villager', zone: 'hushwick', x: X - 3.8, z: Z + 45.0, facing: E, folk: 'owl-lender',
    shirtColor: 0x2f5f8c, hatColor: 0x8c2a26, hairColor: 0x9a7a54,
    dialogueBefore: ['Going home? The way out is at the beginning. That is the nice thing about books: you can always go back to the beginning.'],
  },
  // ---- Hushwick, the village of the owls
  {
    id: 'library-medic', name: 'Healer Chamomile', role: 'nurse', zone: 'hushwick', x: X - 14.0, z: Z + 17.4, facing: E, folk: 'owl-healer',
    shirtColor: 0xa7e8bd, hatColor: 0xffffff, hairColor: 0xd8c8a8,
    dialogueBefore: ['Paper cut? Paper cut. It is always a paper cut. Last week somebody came in with a sprained ankle, and I was so pleased that I baked a cake.'],
  },
  {
    id: 'library-trader', name: 'Trader Margin', role: 'merchant', zone: 'hushwick', x: X + 14.0, z: Z + 17.4, facing: W, folk: 'owl-trader',
    shirtColor: 0x8c2a26, hatColor: 0x4a3a2a, hairColor: 0x8a6a48,
    dialogueBefore: ['Everything a reader needs! Orbs, potions, and something to put under the short leg of the table. That last one is a poem. It was a very thick poem.'],
  },
  {
    id: 'old-footnote', name: 'Old Footnote', role: 'villager', zone: 'hushwick', x: X - 14.4, z: Z + 33.4, facing: E, folk: 'owl-elder',
    shirtColor: 0x4a3a5a, hatColor: 0x3a2a1e, hairColor: 0xc8c0b4,
    dialogueBefore: [
      'Welcome to Hushwick.(1) They call me Footnote.(2) ...(1) It is usually quieter. (2) That is not my real name. But nobody reads down that far.',
      'North, under the two books that lean on each other, lies Redleaf Row. Behind it is Inkwell Glade, and at the very end the Open Page. There Prudence is keeping a place.(3) ...(3) For three hundred years. Please do not blow on it.',
    ],
  },
  {
    id: 'tea-maker-thimble', name: 'Tea Maker Thimble', role: 'villager', zone: 'hushwick', x: X + 14.0, z: Z + 33.4, facing: W, folk: 'owl-tea',
    shirtColor: 0xc88a3a, hatColor: 0xf0e4d0, hairColor: 0xb89468,
    dialogueBefore: ['Tea? There is mint, there is nettle, and there is the one from the pot I live in. That one tastes of home. And of socks, a little.'],
  },
  {
    id: 'little-comma', name: 'Little Comma', role: 'villager', zone: 'hushwick', x: X - 4.6, z: Z + 19.4, facing: 0.4, folk: 'owl-kid',
    shirtColor: 0xd86a3a, hairColor: 0xe0d0b4,
    dialogueBefore: ['I can, already, read. Nearly, all of it. I know, all the, commas!'],
  },
  {
    id: 'bookbinder-gluebell', name: 'Bookbinder Gluebell', role: 'villager', zone: 'hushwick', x: X - 9.2, z: Z + 40.4, facing: E, folk: 'owl-binder',
    shirtColor: 0x5a7a6a, hatColor: 0x4a3a2a, hairColor: 0x8a6a48,
    dialogueBefore: ['Mind out! Whatever you touch here will stay with you for ever. That is not a proverb, that is the glue.'],
  },
  {
    id: 'leaf-raker-rustle', name: 'Leaf Raker Rustle', role: 'villager', zone: 'hushwick', x: X + 10.2, z: Z + 13.8, facing: Math.PI, folk: 'owl-raker',
    shirtColor: 0x6a7a3a, hatColor: 0xb8622a, hairColor: 0xa88058,
    dialogueBefore: ['In a library, everything is put in order. So I put the leaves in order as well, by the alphabet. So far I have filled three heaps: M, for maple. And maple. And maple.'],
  },
  // ---- Penny, the rival of the library: she always reads the last page first
  {
    id: 'penny-row', name: 'Penny Epilogue', role: 'trainer', zone: 'redleaf-row', x: X + 2.6, z: Z - 3.6, facing: W, sightRange: 4.5,
    shirtColor: 0x2f6b6b, hatColor: 0xc88a3a, hairColor: 0x7a2e1a,
    dialogueBefore: ['Stop! I already know how this ends. I always read the last page first. It says: "And then Penny won." So we could just leave it at that.', 'But do go ahead. You look as if you would enjoy it. I shall try to look surprised!'],
    dialogueAfter: ['That... must have been a different book. The covers look so alike.'],
    party: [{ speciesId: 'foldrake', level: 37 }, { speciesId: 'chestnip', level: 37 }, { speciesId: 'folibat', level: 38 }],
    rewardCoins: 3700, scaleToPlayer: 1,
  },
  {
    id: 'penny-glade', name: 'Penny Epilogue', role: 'trainer', zone: 'inkwell-glade', x: X + 2.6, z: Z - 53.4, facing: W, sightRange: 4.5,
    shirtColor: 0x2f6b6b, hatColor: 0xc88a3a, hairColor: 0x7a2e1a, requiresDefeated: 'penny-row',
    dialogueBefore: ['This time I have checked. Twice! The right book, the right page: "And there stood Penny, and it was over." You see? Over! ...It does not say for whom. Why does it not say for whom?', 'When I was five, somebody read me a story in which the cat got lost, on page forty. I ran out of the room. Since then I like to know things beforehand. That is all. Draw!'],
    dialogueAfter: ['So that is what it meant. "There stood Penny." Well. Here I stand. I could have guessed that one.'],
    party: [{ speciesId: 'brackbuck', level: 40 }, { speciesId: 'russetail', level: 40 }, { speciesId: 'paperbat', level: 41 }, { speciesId: 'pleatwing', level: 41 }],
    rewardCoins: 4300, scaleToPlayer: 2,
  },
  {
    id: 'penny-page', name: 'Penny Epilogue', role: 'trainer', zone: 'open-page', x: X + 3.4, z: Z - 95.0, facing: W, sightRange: 4.8,
    shirtColor: 0x2f6b6b, hatColor: 0xc88a3a, hairColor: 0x7a2e1a, requiresDefeated: 'penny-glade',
    dialogueBefore: ['Do you know what the owls told me? There is no ending in this book. It just stops! Nobody knows how it goes on. I have not slept!', 'So today I have not read ahead. Not one word. I do not know what is coming now, and my knees are like pudding. It is awful. Quick, start, before I look!'],
    dialogueAfter: ['I did not know it! The whole time! Every single second, I did not know it! ...Is it like that for all of you? Always?', 'And do you know what? I fetched that old book again. The cat comes back. On page forty-three. I had only never read on.'],
    party: [{ speciesId: 'branchorn', level: 44 }, { speciesId: 'autumnace', level: 45 }, { speciesId: 'hardbat', level: 45 }, { speciesId: 'origon', level: 46 }],
    rewardCoins: 5100, scaleToPlayer: 3,
  },
  // ---- trainers of the avenue and the glade
  {
    id: 'day-watchman-nod', name: 'Day Watchman Nod', role: 'trainer', zone: 'redleaf-row', x: X - 13.8, z: Z - 16.0, facing: E, sightRange: 5, folk: 'owl-watch',
    shirtColor: 0x2f4a6a, hatColor: 0x20304a, hairColor: 0x8a7a68,
    dialogueBefore: ['Zzz... halt... zzz... who goes... Oh! I was awake! I was awake the whole time! I was only resting my eyes, one after the other. Both together. Since Tuesday.'],
    dialogueAfter: ['Very good. That was a test. I was testing whether you would manage to wake... zzz...'],
    party: [{ speciesId: 'leaflit', level: 29 }, { speciesId: 'brackbuck', level: 37 }, { speciesId: 'paperbat', level: 39 }],
    rewardCoins: 2900, scaleToPlayer: 1,
  },
  {
    id: 'bookworm-bette', name: 'Bookworm Bette', role: 'trainer', zone: 'redleaf-row', x: X + 6.6, z: Z - 23.4, facing: W, sightRange: 5,
    shirtColor: 0x8a5aa0, hatColor: 0xd8b872, hairColor: 0xb8823a,
    dialogueBefore: ['"...and so the two of them fought, under the red trees..." Oh! That is us! One moment, let me just finish this paragraph. ...Right. Now!'],
    dialogueAfter: ['"...and the stranger won." It really says so here! Page ninety! Would you like to know what there will be for your supper?'],
    party: [{ speciesId: 'creaslet', level: 29 }, { speciesId: 'folibat', level: 37 }, { speciesId: 'pleatwing', level: 39 }],
    rewardCoins: 3000, scaleToPlayer: 1,
  },
  {
    id: 'overdue-oscar', name: 'Overdue Oscar', role: 'trainer', zone: 'redleaf-row', x: X + 26.0, z: Z - 4.4, facing: Math.PI, sightRange: 5,
    shirtColor: 0x7a6a3a, hatColor: 0x4a5a3a, hairColor: 0x3a2a1a,
    dialogueBefore: ['Shh! Have you seen an owl? With a list? I borrowed a book here when I was seven. It is eleven years late. Since then I have been living behind this shelf.', 'You are not from the library, are you? No? That is EXACTLY what somebody from the library would say!'],
    dialogueAfter: ['All right, all right, I shall take it back. Tomorrow. Do you know what they charge? One acorn a day. Do I look as if I had four thousand acorns?'],
    party: [{ speciesId: 'conkit', level: 30 }, { speciesId: 'chestnip', level: 38 }, { speciesId: 'russetail', level: 40 }],
    rewardCoins: 3100, scaleToPlayer: 1,
  },
  {
    id: 'leaf-presser-linnea', name: 'Leaf Presser Linnea', role: 'trainer', zone: 'inkwell-glade', x: X - 25.6, z: Z - 79.6, facing: E, sightRange: 5,
    shirtColor: 0xb8622a, hatColor: 0x5a7a3a, hairColor: 0xd8b06a,
    dialogueBefore: ['Stay exactly where you are! You are standing on the most beautiful leaf of the year. I have been looking for it since September. Lift your foot. Slowly. ...And now you can pay for the fright!'],
    dialogueAfter: ['It is still in one piece. A little flatter than before. But flat is good. Flat is my whole profession.'],
    party: [{ speciesId: 'foldrake', level: 38 }, { speciesId: 'russetail', level: 39 }, { speciesId: 'branchorn', level: 41 }],
    rewardCoins: 3300, scaleToPlayer: 1,
  },
  {
    id: 'crossword-casimir', name: 'Crossword Casimir', role: 'trainer', zone: 'inkwell-glade', x: X + 18.8, z: Z - 63.6, facing: W, sightRange: 5,
    shirtColor: 0x3a3a44, hatColor: 0xe8e4da, hairColor: 0x8a8a90,
    dialogueBefore: ['Seven letters: "what you get when you meet somebody in tall grass". Starts with a B. Biscuit? Has seven letters. Does not fit with the owl. ...Battles! BATTLES! Come on, we have to see whether it fits!'],
    dialogueAfter: ['It fits. And I have written it in pen. My mother always said: never in pen. But my mother has never won seven down.'],
    party: [{ speciesId: 'folibat', level: 38 }, { speciesId: 'pleatwing', level: 39 }, { speciesId: 'paperbat', level: 41 }],
    rewardCoins: 3400, scaleToPlayer: 1,
  },
  {
    id: 'scribe-blot', name: 'Scribe Blot', role: 'trainer', zone: 'inkwell-glade', x: X + 9.4, z: Z - 77.8, facing: W, sightRange: 5, folk: 'owl-scribe',
    shirtColor: 0x2a2a4a, hatColor: 0x1e2a4a, hairColor: 0x5a5458,
    dialogueBefore: ['My great-grandfather knocked over the inkwell. This whole lake used to be a meadow! For four generations we have been writing, so that it gets used up. Long letters, big handwriting.', 'Would you like one? No? Then at least give me something to write about!'],
    dialogueAfter: ['"Dear great-grandfather. Lost today. Splendidly." There, two drops less. We shall be finished in nine thousand years.'],
    party: [{ speciesId: 'branchorn', level: 43 }, { speciesId: 'paperbat', level: 43 }, { speciesId: 'autumnace', level: 45 }],
    rewardCoins: 4000, scaleToPlayer: 1,
  },
  {
    id: 'warden-prudence', name: 'Warden Prudence', role: 'gym-leader', zone: 'open-page', x: X, z: Z - 113.6, facing: 0, folk: 'owl-warden',
    shirtColor: 0x5a2a3a, hatColor: 0xd8a83a, hairColor: 0xe8e0d0,
    dialogueBefore: [
      'Shh. ...Thank you. And please take one step to the left, you are standing on a full stop.',
      'Three hundred years ago, the big readers who lived here went out for a moment. They said: would you keep our place, please? So we have kept it. Nobody has turned this page since. I am Prudence. I am the bookmark. Show me whether you are somebody who can wait for the next page!',
    ],
    dialogueAfter: ['Oh. The wind of that last blow. The page. It has TURNED. ...Do not say anything. Shh. I am reading.', 'It is empty. From here on they are all empty. They never wanted us to keep their place. They wanted us to go on writing! Here, take the Quill Crest. I have been saving it for the next chapter, and I do believe that it is you.'],
    party: [
      { speciesId: 'autumnace', level: 47 },
      { speciesId: 'hardbat', level: 47 },
      { speciesId: 'origon', level: 48 },
      { speciesId: 'antlerion', level: 49 },
      { speciesId: 'vampyrus', level: 51 },
    ],
    rewardCoins: 9800, badgeReward: 'Quill Crest', scaleToPlayer: 3,
  },
];

export const LIBRARY_SIGNS: SignDefinition[] = [
  { id: 'sign-hushwick', x: X - 6.2, z: Z + 40.2, title: 'HUSHWICK', lines: ['HUSHWICK — Village of the owls in the big library. Please be quiet. No, quieter. Yes, like that.', 'North: Redleaf Row. Further on: Inkwell Glade and the Open Page.'] },
  { id: 'sign-redleaf', x: X - 5.6, z: Z - 5.0, title: 'REDLEAF ROW', lines: ['REDLEAF ROW — Fiction on the left, facts on the right. The forest in the middle is a bit of both.'] },
  { id: 'sign-returns', x: X + 24.8, z: Z - 8.6, title: 'RETURNS', lines: ['RETURNS — Please put every book back where you found it. If you need help with the lifting: there are forty of us, and a rope.'] },
  { id: 'sign-inkwell', x: X - 6.0, z: Z - 50.6, title: 'INKWELL GLADE', lines: ['INKWELL GLADE — Please do not drink the lake. Swimmers will stay blue until spring.'] },
  { id: 'sign-ruler', x: X + 4.6, z: Z - 58.6, title: 'THE RULER', lines: ['THE RULER — Seventeen metres long. It has measured itself, and it is very strict.'] },
  { id: 'sign-page', x: X + 6.0, z: Z - 83.0, title: 'THE OPEN PAGE', lines: ['THE OPEN PAGE — Warden: Prudence, who is keeping the place. Please wipe your shoes. And your claws.', 'Recommended team level: 46 and up.'] },
];

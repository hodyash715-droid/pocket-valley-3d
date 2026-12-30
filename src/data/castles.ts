import type { GrassPatchDefinition, NpcDefinition, Rect2D, SignDefinition, ZoneBounds } from '../types/game';

/*
 * Loftwhistle: a white castle on high rocks above the clouds, reached up the Long Stair from Cloud Summit with
 * Herald Pim, once the Truffle Crest is held. The last king went out for a loaf of bread three hundred years ago;
 * his goats have kept the castle ever since. South to north: Feathergate, the little town inside the first walls;
 * the Marble Spans, bridges from rock to rock with the Kite Rock to the west and the Cloud Pasture to the east;
 * Rime Gardens, where the roses bloom in ice; and the Hall of Four Winds, which has a throne, a mosaic of the four
 * winds and no roof. It lies at z < -2250, south of Umber Hollow, away from everything else. Round the rocks there
 * is nothing but a sea of clouds.
 * Plain data: everything that has to know the shape of the rocks reads it from here.
 */

/** Middle of the way through the castle; the whole region is laid out round it. */
export const CASTLES = { x: 0, z: -2500 };
const X = CASTLES.x;
const Z = CASTLES.z;

export function isInCastles(z: number): boolean {
  return z < -2250 && z > -2750;
}

export const STAIR_OUT = 'herald-pim';
export const STAIR_HOME = 'herald-pim-feathergate';
/** Where the Long Stair lets the player out, in Feathergate and back on Cloud Summit. */
export const CASTLES_ARRIVAL = { x: X, z: Z + 42.6, facing: Math.PI };
export const SUMMIT_LANDING = { x: 87.6, z: -138.6, facing: -Math.PI / 2 };
/** The foot of the Long Stair on Cloud Summit (it climbs to the east), and its other end in Feathergate. */
export const LONG_STAIR = { x: 91.0, z: -138.6, turn: Math.PI / 2 };
export const STAIR_HEAD = { x: X, z: Z + 45.8 };

/** The top of the sea of clouds. */
export const CLOUD_SEA = -8.5;

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
const box = (x0: number, x1: number, z0: number, z1: number): Box => ({ minX: X + x0, maxX: X + x1, minZ: Z + z0, maxZ: Z + z1 });
/** The flat tops of the rocks, where people walk. */
export const CASTLES_LAND = {
  town: box(-24, 24, 10, 41),
  landing: box(-8, 8, 40.6, 45.4),
  middle: box(-10, 10, -26.5, -11.5),
  kite: box(-44, -20, -32, -7),
  pasture: box(20, 44, -31, -6),
  gardens: box(-30, 30, -72, -42),
  passage: box(-4.4, 4.4, -82.6, -71.4),
  court: box(-14, 14, -108, -82),
};
/** Bridges of marble from rock to rock, and the jetty of the cloud fisher. `along` = they lead from north to south. */
export interface Span extends Rect2D { along: boolean }
export const MARBLE_SPANS: readonly Span[] = [
  { x: X, z: Z - 0.8, w: 4.6, d: 22.6, along: true },
  { x: X, z: Z - 34.2, w: 4.6, d: 16.4, along: true },
  { x: X - 15, z: Z - 19, w: 11, d: 4.0, along: false },
  { x: X + 15, z: Z - 19, w: 11, d: 4.0, along: false },
];
export const CLOUD_JETTY: Rect2D = { x: X + 46.8, z: Z - 18.6, w: 7.0, d: 2.8 };
/** Everywhere people can walk. */
export const CASTLES_WALKABLE: readonly Box[] = [
  ...Object.values(CASTLES_LAND),
  ...[...MARBLE_SPANS, CLOUD_JETTY].map((b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 })),
];

export interface CastleHouse extends Rect2D { h: number; paint: number; door: 'west' | 'east'; kind: 'healer' | 'shop' | 'bakery' | 'armoury' }
export const CASTLE_HOUSES: readonly CastleHouse[] = [
  { x: X - 18.6, z: Z + 17.8, w: 8, d: 9, h: 6.4, paint: 0x3f9e8a, door: 'east', kind: 'healer' },
  { x: X + 18.6, z: Z + 17.8, w: 8, d: 9, h: 6.4, paint: 0xb8472f, door: 'west', kind: 'shop' },
  { x: X + 18.6, z: Z + 32.6, w: 8, d: 9, h: 6.0, paint: 0xd89a2c, door: 'west', kind: 'bakery' },
  { x: X - 18.6, z: Z + 32.6, w: 8, d: 9, h: 6.0, paint: 0x3d5fa6, door: 'east', kind: 'armoury' },
];
/** The fountain in the middle of Feathergate, with the king who went for bread, in marble. */
export const KING_FOUNTAIN = { x: X, z: Z + 25.4, r: 2.7 };
/** Hats the wind has brought: a rack where everybody can look for their own. */
export const HAT_RACK: Rect2D = { x: X - 9.4, z: Z + 38.0, w: 4.2, d: 1.0 };
/** The baker's table with loaves on it. */
export const BREAD_TABLE: Rect2D = { x: X + 11.4, z: Z + 36.4, w: 1.4, d: 3.2 };
/** The two round towers of the north gate of the town. */
export const GATE_TOWERS: readonly (readonly [number, number, number])[] = [[X - 5.6, Z + 11.2, 2.2], [X + 5.6, Z + 11.2, 2.2]];
/** Towers on the walls: x, z, radius, height, the last one the tallest. Nobody walks here. */
export const WALL_TOWERS: readonly (readonly [number, number, number, number])[] = [
  [X - 25.4, Z + 10.4, 2.7, 9.5], [X + 25.4, Z + 10.4, 2.7, 9.5], [X - 25.4, Z + 40.8, 2.7, 9.5], [X + 25.4, Z + 40.8, 2.7, 9.5],
];

/** The stone harp on the middle rock: the wind plays it, all day long. */
export const WIND_HARP = { x: X, z: Z - 19, r: 1.25 };
/** The turning dummy with the shield where knights practise, on the Kite Rock. */
export const QUINTAIN = { x: X - 36.6, z: Z - 19.2, r: 0.7 };
/** The cloud fisher's boat, hung from the jetty. */
export const CLOUD_BOAT = { x: X + 48.0, z: Z - 14.98 };
/** Tents of knights at the edge of the Kite Rock: x, z, radius. */
export const PAVILIONS: readonly (readonly [number, number, number])[] = [[X - 41.7, Z - 24.0, 1.8], [X - 41.7, Z - 14.4, 1.8]];
/** The shepherd's hut on wheels, and hay for creatures that eat neither. */
export const SHEPHERD_HUT: Rect2D = { x: X + 41.4, z: Z - 10.8, w: 3.6, d: 2.5 };
export const HAYCOCK = { x: X + 42.8, z: Z - 24.6, r: 0.75 };
/** Benches on the square: x, z, which way they look. */
export const BENCHES: readonly (readonly [number, number, number])[] = [[X - 7.0, Z + 21.4, 1.05], [X + 7.0, Z + 21.4, -1.05]];

/** The frozen fountain of the gardens. */
export const FROZEN_FOUNTAIN = { x: X, z: Z - 57, r: 3.3 };
/** Hedges, clipped to the height of a goat's chin. */
export const HEDGES: readonly Rect2D[] = [-1, 1].flatMap((s) => [
  { x: X + s * 5.4, z: Z - 48.4, w: 1.2, d: 8.8 }, { x: X + s * 5.4, z: Z - 65.6, w: 1.2, d: 8.8 },
  ...[-53.4, -60.6].flatMap((z) => [{ x: X + s * 8.4, z: Z + z, w: 6.0, d: 1.2 }, { x: X + s * 26.2, z: Z + z, w: 5.0, d: 1.2 }]),
]);
/** Figures carved from ice on blocks of marble: x, z, which one. */
export const ICE_FIGURES: readonly (readonly [number, number, number])[] = [
  [X - 9.0, Z - 45.0, 0], [X + 9.0, Z - 45.0, 1], [X - 9.0, Z - 69.0, 2], [X + 9.0, Z - 69.0, 0], [X - 27.4, Z - 57.0, 3],
];
/** Beds of the roses that bloom in ice. */
export const ROSE_BEDS: readonly Rect2D[] = [{ x: X + 13.6, z: Z - 67.4, w: 2.2, d: 5.0 }, { x: X + 18.4, z: Z - 67.4, w: 2.2, d: 5.0 }, { x: X + 23.2, z: Z - 67.4, w: 2.2, d: 5.0 }];

/** The mosaic of the four winds in the floor of the hall. */
export const WIND_ROSE = { x: X, z: Z - 94.6, r: 7.4 };
export const HALL_PILLARS: readonly (readonly [number, number])[] = [-85.6, -91.4, -97.8, -103.6].flatMap((z) => [[X - 10.8, Z + z], [X + 10.8, Z + z]] as [number, number][]);
export const THRONE: Rect2D = { x: X, z: Z - 106.6, w: 3.4, d: 2.0 };
/** The basket with the Queen's knitting. */
export const WOOL_BASKET = { x: X + 3.6, z: Z - 105.6, r: 0.55 };
/** The great towers of the castle: x, z, radius, height. Nobody walks here. */
export const GREAT_TOWERS: readonly (readonly [number, number, number, number])[] = [
  [X - 9.4, Z - 76.6, 3.0, 17], [X + 9.4, Z - 76.6, 3.0, 17], [X - 21.5, Z - 80.5, 3.6, 13], [X + 21.5, Z - 80.5, 3.6, 13],
  [X - 19.5, Z - 97, 3.8, 21], [X + 19.5, Z - 97, 3.8, 19], [X - 12.5, Z - 113.5, 3.4, 24], [X + 12.5, Z - 113.5, 3.4, 26], [X, Z - 119, 5.2, 34],
];

/** Lanterns on posts of marble: [x, z]. */
export const CASTLES_LAMPS: readonly (readonly [number, number])[] = [
  [X - 4.6, Z + 43.6], [X + 4.6, Z + 43.6], [X - 12.6, Z + 25.0], [X + 12.6, Z + 25.0], [X - 5.6, Z + 33.0], [X + 5.6, Z + 33.0], [X - 5.8, Z + 17.6], [X + 5.8, Z + 17.6],
  [X - 8.6, Z - 13.0], [X + 8.6, Z - 13.0], [X - 8.6, Z - 25.0], [X + 8.6, Z - 25.0], [X - 22.0, Z - 15.4], [X - 22.0, Z - 22.6], [X + 22.0, Z - 15.4], [X + 22.0, Z - 22.6], [X + 43.0, Z - 15.6],
  [X - 3.8, Z - 43.4], [X + 3.8, Z - 43.4], [X - 3.4, Z - 52.6], [X + 3.4, Z - 52.6], [X - 3.4, Z - 61.4], [X + 3.4, Z - 61.4], [X - 3.8, Z - 70.4], [X + 3.8, Z - 70.4], [X - 21.0, Z - 57.0], [X + 26.4, Z - 57.0],
  [X - 8.0, Z - 83.8], [X + 8.0, Z - 83.8], [X - 5.4, Z - 106.4], [X + 6.0, Z - 106.4],
];
/** Pines bent by the wind: x, z, size. */
export const WIND_PINES: readonly (readonly [number, number, number])[] = [
  [X - 41.6, Z - 9.6, 1.0], [X - 42.0, Z - 29.4, 1.15], [X - 22.4, Z - 29.6, 0.85], [X + 41.6, Z - 28.4, 1.1], [X + 22.6, Z - 28.6, 0.9], [X + 22.4, Z - 8.6, 1.0], [X - 7.6, Z - 24.0, 0.7],
];

const collide = ({ x, z, w, d }: Rect2D): Rect2D => ({ x, z, w, d });
const post = (x: number, z: number, w: number): Rect2D => ({ x, z, w, d: w });
export const CASTLES_COLLIDERS: readonly Rect2D[] = [
  ...CASTLE_HOUSES.map(collide),
  post(KING_FOUNTAIN.x, KING_FOUNTAIN.z, KING_FOUNTAIN.r * 1.85),
  HAT_RACK,
  BREAD_TABLE,
  ...GATE_TOWERS.map(([x, z, r]) => post(x, z, r * 1.9)),
  { x: STAIR_HEAD.x, z: STAIR_HEAD.z - 0.5, w: 6, d: 0.6 },
  post(WIND_HARP.x, WIND_HARP.z, WIND_HARP.r * 1.9),
  post(QUINTAIN.x, QUINTAIN.z, QUINTAIN.r * 1.8),
  ...PAVILIONS.map(([x, z, r]) => post(x, z, r * 1.8)),
  SHEPHERD_HUT,
  post(HAYCOCK.x, HAYCOCK.z, HAYCOCK.r * 1.7),
  ...BENCHES.map(([x, z]) => post(x, z, 1.2)),
  post(FROZEN_FOUNTAIN.x, FROZEN_FOUNTAIN.z, FROZEN_FOUNTAIN.r * 1.85),
  ...HEDGES,
  ...ICE_FIGURES.map(([x, z]) => post(x, z, 1.5)),
  ...ROSE_BEDS,
  ...HALL_PILLARS.map(([x, z]) => post(x, z, 1.4)),
  THRONE,
  post(WOOL_BASKET.x, WOOL_BASKET.z, 1.0),
  ...WIND_PINES.map(([x, z, s]) => post(x, z, 0.75 * s)),
  ...CASTLES_LAMPS.map(([x, z]) => post(x, z, 0.5)),
];
/** What stands on Cloud Summit for this region: the posts of the gate at the foot of the stair, and the stair. */
export const LONG_STAIR_COLLIDERS: readonly Rect2D[] = [{ x: LONG_STAIR.x + 1.1, z: LONG_STAIR.z, w: 1.6, d: 5.4 }];

export const CASTLES_ZONES: ZoneBounds[] = [
  { id: 'feathergate', name: 'Feathergate', subtitle: 'Hold On to Your Hat', music: 'town', minX: X - 60, maxX: X + 60, minZ: Z + 4, maxZ: Z + 60 },
  { id: 'marble-spans', name: 'Marble Spans', subtitle: 'Do Not Look Down. Now You Have Looked', music: 'route', minX: X - 60, maxX: X + 60, minZ: Z - 39, maxZ: Z + 4 },
  { id: 'rime-gardens', name: 'Rime Gardens', subtitle: 'The Roses Are Cold Today', music: 'route', minX: X - 60, maxX: X + 60, minZ: Z - 76, maxZ: Z - 39 },
  { id: 'loft-hall', name: 'Hall of Four Winds', subtitle: 'A Throne, a Carpet and No Roof', music: 'route', minX: X - 40, maxX: X + 40, minZ: Z - 130, maxZ: Z - 76 },
];

export const CASTLES_PATCHES: GrassPatchDefinition[] = [
  {
    id: 'grass-ms-1', zone: 'marble-spans', x: X - 32.4, z: Z - 12.2, w: 13, d: 7,
    encounters: [
      { speciesId: 'crestling', minLevel: 28, maxLevel: 29, weight: 34 },
      { speciesId: 'gryflet', minLevel: 32, maxLevel: 33, weight: 24 },
      { speciesId: 'whispup', minLevel: 28, maxLevel: 29, weight: 16 },
    ],
  },
  {
    id: 'grass-ms-2', zone: 'marble-spans', x: X - 32.4, z: Z - 26.4, w: 13, d: 7.4,
    encounters: [
      { speciesId: 'crestling', minLevel: 28, maxLevel: 29, weight: 24 },
      { speciesId: 'ermlet', minLevel: 28, maxLevel: 29, weight: 28 },
      { speciesId: 'gryflet', minLevel: 32, maxLevel: 33, weight: 18 },
      { speciesId: 'gryphant', minLevel: 36, maxLevel: 37, weight: 5 },
    ],
  },
  {
    id: 'grass-ms-3', zone: 'marble-spans', x: X + 32.4, z: Z - 11.4, w: 13, d: 7,
    encounters: [
      { speciesId: 'whispup', minLevel: 28, maxLevel: 29, weight: 34 },
      { speciesId: 'cumulump', minLevel: 32, maxLevel: 33, weight: 24 },
      { speciesId: 'crestling', minLevel: 28, maxLevel: 29, weight: 14 },
    ],
  },
  {
    id: 'grass-ms-4', zone: 'marble-spans', x: X + 32.4, z: Z - 26.0, w: 13, d: 7.4,
    encounters: [
      { speciesId: 'whispup', minLevel: 28, maxLevel: 29, weight: 22 },
      { speciesId: 'cumulump', minLevel: 32, maxLevel: 33, weight: 28 },
      { speciesId: 'nimbusk', minLevel: 36, maxLevel: 37, weight: 8 },
      { speciesId: 'gryphant', minLevel: 36, maxLevel: 37, weight: 5 },
    ],
  },
  {
    id: 'grass-rg-1', zone: 'rime-gardens', x: X - 18.0, z: Z - 48.4, w: 13, d: 7,
    encounters: [
      { speciesId: 'rimelet', minLevel: 28, maxLevel: 29, weight: 34 },
      { speciesId: 'sleetail', minLevel: 32, maxLevel: 33, weight: 24 },
      { speciesId: 'ermlet', minLevel: 28, maxLevel: 29, weight: 16 },
    ],
  },
  {
    id: 'grass-rg-2', zone: 'rime-gardens', x: X + 18.0, z: Z - 48.4, w: 13, d: 7,
    encounters: [
      { speciesId: 'ermlet', minLevel: 28, maxLevel: 29, weight: 28 },
      { speciesId: 'squirmine', minLevel: 32, maxLevel: 33, weight: 26 },
      { speciesId: 'sleetail', minLevel: 32, maxLevel: 33, weight: 14 },
      { speciesId: 'stoatguard', minLevel: 36, maxLevel: 37, weight: 6 },
    ],
  },
  {
    id: 'grass-rg-3', zone: 'rime-gardens', x: X - 18.0, z: Z - 65.8, w: 13, d: 7.4,
    encounters: [
      { speciesId: 'icendrake', minLevel: 36, maxLevel: 37, weight: 22 },
      { speciesId: 'stoatguard', minLevel: 36, maxLevel: 37, weight: 20 },
      { speciesId: 'nimbusk', minLevel: 36, maxLevel: 37, weight: 16 },
      { speciesId: 'winterwyrm', minLevel: 40, maxLevel: 41, weight: 4 },
      { speciesId: 'heraldryx', minLevel: 40, maxLevel: 41, weight: 4 },
    ],
  },
];

const W = -Math.PI / 2;
const E = Math.PI / 2;

export const CASTLES_NPCS: NpcDefinition[] = [
  // ---- the Long Stair
  {
    id: STAIR_OUT, name: 'Herald Pim', role: 'villager', zone: 'cloud-summit', x: 88.6, z: -134.6, facing: W, folk: 'goat-herald',
    shirtColor: 0x2f56a8, hairColor: 0xf0ece4,
    dialogueBefore: ['Tarataa! Announcing: a visitor! ...Is it you? It is you! Tarataa again! Forgive me, I have been practising on my own since spring.'],
  },
  {
    id: STAIR_HOME, name: 'Herald Pim', role: 'villager', zone: 'feathergate', x: X + 6.2, z: Z + 41.4, facing: W, folk: 'goat-herald',
    shirtColor: 0x2f56a8, hairColor: 0xf0ece4,
    dialogueBefore: ['Tarataa! Announcing: a departure! Four hundred and twelve steps down, and nobody has ever got the same number twice.'],
  },
  // ---- Feathergate, the town of the goats
  {
    id: 'castles-medic', name: 'Healer Posy', role: 'nurse', zone: 'feathergate', x: X - 13.2, z: Z + 17.8, facing: E, folk: 'goat-healer',
    shirtColor: 0xa7e8bd, hatColor: 0xffffff, hairColor: 0xe8e0d4,
    dialogueBefore: ['Say aaah. Say baaah. Very good, that is the healthy one. I used to have a bandage here, but I had it for lunch.'],
  },
  {
    id: 'castles-trader', name: 'Trader Thistle', role: 'merchant', zone: 'feathergate', x: X + 13.2, z: Z + 17.8, facing: W, folk: 'goat-trader',
    shirtColor: 0xb8472f, hatColor: 0x2a3a5a, hairColor: 0x8a7460,
    dialogueBefore: ['Everything in this shop is new. The old things tasted better, so they are gone.'],
  },
  {
    id: 'old-sir-oswin', name: 'Old Sir Oswin', role: 'villager', zone: 'feathergate', x: X - 12.6, z: Z + 31.0, facing: E, folk: 'goat-elder',
    shirtColor: 0x8a93a0, hairColor: 0xd8d4cc,
    dialogueBefore: [
      'The last king went out for a loaf of bread. He said he would be back in a minute. That was three hundred years ago, and somebody had to look after the place.',
      'North, over the Marble Spans and through Rime Gardens, you come to the Hall of Four Winds. Our Queen sits there. She is knitting. Do not touch the wool.',
    ],
  },
  {
    id: 'baker-barley', name: 'Baker Barley', role: 'villager', zone: 'feathergate', x: X + 9.2, z: Z + 36.6, facing: W, folk: 'goat-baker',
    shirtColor: 0xf4e8d0, hatColor: 0xffffff, hairColor: 0xc8a888,
    dialogueBefore: ['A hundred loaves I bake each morning, in case the king comes back hungry. By noon there are none left. I have no idea who does that. Mmpf.'],
  },
  {
    id: 'castles-kid-nib', name: 'Little Nib', role: 'villager', zone: 'feathergate', x: X - 4.8, z: Z + 28.8, facing: E, folk: 'goat-kid',
    shirtColor: 0xd84a5a, hairColor: 0xf4f0e8,
    dialogueBefore: ['Watch this! I can stand on anything! I stood on the fountain and on the healer, and tomorrow I shall stand on the king. The stone one. He does not mind.'],
  },
  {
    id: 'cloud-shepherd-moss', name: 'Cloud Shepherd Moss', role: 'villager', zone: 'marble-spans', x: X + 25.4, z: Z - 16.0, facing: E, folk: 'goat-shepherd',
    shirtColor: 0x5a7a4a, hatColor: 0x8a6a3a, hairColor: 0x6a5a50,
    dialogueBefore: ['Two hundred and nine clouds, and I know every one of them. That one there is Gertrude. She is always first to rain.'],
  },
  {
    id: 'rime-gardener-hazel', name: 'Rime Gardener Hazel', role: 'villager', zone: 'rime-gardens', x: X + 11.2, z: Z - 63.6, facing: W, folk: 'goat-gardener',
    shirtColor: 0x4a7a8a, hatColor: 0xd8c08a, hairColor: 0xa88868,
    dialogueBefore: ['These roses bloom in ice. If I ate one, I would hiccup until Sunday. I know that because it is Monday, and I have just stopped.'],
  },
  // ---- Tilda, the rival of the castle: a squire with an armour two sizes too big, who does everything by the book
  {
    id: 'tilda-spans', name: 'Squire Tilda', role: 'trainer', zone: 'marble-spans', x: X + 3.4, z: Z - 13.6, facing: W, sightRange: 4.5,
    shirtColor: 0x9aa6b4, hatColor: 0xc8a03a, hairColor: 0xb8562a,
    dialogueBefore: ['Halt, stranger! Clonk. That was my knee. The Book of Knights, page one: a knight greets everybody on a bridge. Good day!', 'Page two: then a knight asks for a battle. Politely. Would you like a battle? Please say yes, page three is very short.'],
    dialogueAfter: ['What does the book say about losing? ...Nothing! There is a page missing. I think somebody here has eaten it.'],
    party: [{ speciesId: 'squirmine', level: 37 }, { speciesId: 'gryflet', level: 37 }, { speciesId: 'cumulump', level: 38 }],
    rewardCoins: 3400, scaleToPlayer: 1,
  },
  {
    id: 'tilda-gardens', name: 'Squire Tilda', role: 'trainer', zone: 'rime-gardens', x: X + 3.0, z: Z - 46.6, facing: W, sightRange: 4.5,
    shirtColor: 0x9aa6b4, hatColor: 0xc8a03a, hairColor: 0xb8562a, requiresDefeated: 'tilda-spans',
    dialogueBefore: ['Page forty: a knight never sits down. I have been standing here since yesterday. Page forty-one: a knight never says that their feet hurt. So I did not say it.', 'Do you think they tried these rules out before they wrote them down? Never mind. Page forty-two! Draw!'],
    dialogueAfter: ['You sat down in the grass with your team after the fight, and shared your sandwich. That is not in the book at all. It looked right, though.'],
    party: [{ speciesId: 'sleetail', level: 40 }, { speciesId: 'gryphant', level: 40 }, { speciesId: 'nimbusk', level: 41 }, { speciesId: 'stoatguard', level: 41 }],
    rewardCoins: 4000, scaleToPlayer: 2,
  },
  {
    id: 'tilda-hall', name: 'Squire Tilda', role: 'trainer', zone: 'loft-hall', x: X + 3.4, z: Z - 86.6, facing: W, sightRange: 4.5,
    shirtColor: 0x9aa6b4, hatColor: 0xc8a03a, hairColor: 0xb8562a, requiresDefeated: 'tilda-gardens',
    dialogueBefore: ['I have read to the end. Do you know what is on the last page? Nothing. It is empty. I was so cross! And then I thought: perhaps it is empty for me.', 'So I wrote something. Page one hundred: a knight is somebody who stops when another one falls down. Now come on, show me whether that works in a battle!'],
    dialogueAfter: ['When my little one fell, you stopped. You wrote on my page too, just now. I shall put your name under it.', 'Go in. She looks strict, but she has knitted a scarf for every one of the hundred steps. Even for the broken one.'],
    party: [{ speciesId: 'gryphant', level: 44 }, { speciesId: 'winterwyrm', level: 45 }, { speciesId: 'stormtusk', level: 45 }, { speciesId: 'paladermine', level: 46 }],
    rewardCoins: 4800, scaleToPlayer: 3,
  },
  // ---- trainers of the bridges, the gardens and the hall
  {
    id: 'marble-polisher-otis', name: 'Marble Polisher Otis', role: 'trainer', zone: 'marble-spans', x: X - 5.4, z: Z - 21.8, facing: E, sightRange: 5,
    shirtColor: 0xd8cbb0, hatColor: 0x6a4a32, hairColor: 0x3a2a20,
    dialogueBefore: ['I begin on the left and polish to the right. When I get to the right, the left is dull again. It has been a wonderful eleven years. Mind the wet bit!'],
    dialogueAfter: ['You slid across my bridge from one end to the other! Do you know how clean that corner is now?'],
    party: [{ speciesId: 'crestling', level: 29 }, { speciesId: 'cumulump', level: 37 }, { speciesId: 'gryphant', level: 39 }],
    rewardCoins: 2700, scaleToPlayer: 1,
  },
  {
    id: 'sir-tumbleton', name: 'Sir Tumbleton', role: 'trainer', zone: 'marble-spans', x: X - 27.6, z: Z - 18.0, facing: E, sightRange: 5, folk: 'goat-knight',
    shirtColor: 0x8a93a0, hatColor: 0xb8472f, hairColor: 0xe8e0d4,
    dialogueBefore: ['I am Sir Tumbleton, Knight of the Bridge! I am never ON the bridge. It is terribly high. I guard it from here. With my eyes shut.'],
    dialogueAfter: ['Beaten! And did I fall down? I did not! I was lying down already. That is called tactics.'],
    party: [{ speciesId: 'ermlet', level: 29 }, { speciesId: 'squirmine', level: 37 }, { speciesId: 'stoatguard', level: 39 }],
    rewardCoins: 2800, scaleToPlayer: 1,
  },
  {
    id: 'cloud-fisher-cormac', name: 'Cloud Fisher Cormac', role: 'trainer', zone: 'marble-spans', x: X + 41.4, z: Z - 20.8, facing: W, sightRange: 5,
    shirtColor: 0x3a6a8a, hatColor: 0xd8b04a, hairColor: 0xa85a2a,
    dialogueBefore: ['Shh. I have something on the hook. It is either a very big cloud or a very small church. Last week it was a washing line, with the washing.'],
    dialogueAfter: ['It got away. It was THIS big. No. Bigger. I need longer arms to tell this properly.'],
    party: [{ speciesId: 'whispup', level: 29 }, { speciesId: 'cumulump', level: 37 }, { speciesId: 'nimbusk', level: 39 }],
    rewardCoins: 2900, scaleToPlayer: 1,
  },
  {
    id: 'ice-sculptor-anouk', name: 'Ice Sculptor Anouk', role: 'trainer', zone: 'rime-gardens', x: X - 24.6, z: Z - 55.6, facing: E, sightRange: 5,
    shirtColor: 0x5a8ab0, hatColor: 0xf0ece4, hairColor: 0x1e1a20,
    dialogueBefore: ['Inside every block of ice there is a figure waiting. You only have to take away what is not the figure. This one was a swan. I took away too much. Now it is a teaspoon.'],
    dialogueAfter: ['How you were standing just now! Do not move. ...You moved. Never mind, I shall do it from memory. With a bigger nose.'],
    party: [{ speciesId: 'rimelet', level: 30 }, { speciesId: 'sleetail', level: 38 }, { speciesId: 'icendrake', level: 40 }],
    rewardCoins: 3100, scaleToPlayer: 1,
  },
  {
    id: 'flag-seamstress-philippa', name: 'Flag Seamstress Philippa', role: 'trainer', zone: 'rime-gardens', x: X + 21.6, z: Z - 57.4, facing: W, sightRange: 5,
    shirtColor: 0xa83a4a, hatColor: 0x2f56a8, hairColor: 0x5a3a2a,
    dialogueBefore: ['Thirty-one flags, and the goats eat one every week. So I sew them with onion on the edges. Now they eat two. Hold this end for me, would you?'],
    dialogueAfter: ['Not one stitch dropped, and beaten all the same. I shall sew you a flag. Something with a hero on it. And no onion.'],
    party: [{ speciesId: 'gryflet', level: 39 }, { speciesId: 'squirmine', level: 39 }, { speciesId: 'gryphant', level: 41 }],
    rewardCoins: 3200, scaleToPlayer: 1,
  },
  {
    id: 'chamberlain-fenella', name: 'Chamberlain Fenella', role: 'trainer', zone: 'loft-hall', x: X - 6.2, z: Z - 88.6, facing: E, sightRange: 4.5, folk: 'goat-chamberlain',
    shirtColor: 0x4a2a5a, hatColor: 0xd8b04a, hairColor: 0x4a4440,
    dialogueBefore: ['Name? Titles? Reason for the visit? Did you wipe your shoes? The hall has no roof, but it has a very good carpet, and I am in charge of both.'],
    dialogueAfter: ['Everything seems to be in order. Straighten your cap. Bow when she looks up. If she counts aloud, wait until the end of the row.'],
    party: [{ speciesId: 'icendrake', level: 43 }, { speciesId: 'nimbusk', level: 43 }, { speciesId: 'heraldryx', level: 45 }],
    rewardCoins: 3800, scaleToPlayer: 1,
  },
  {
    id: 'warden-capriola', name: 'Warden Capriola', role: 'gym-leader', zone: 'loft-hall', x: X, z: Z - 103.2, facing: 0, folk: 'goat-warden',
    shirtColor: 0x2f56a8, hatColor: 0xe8c04a, hairColor: 0xfaf8f4,
    dialogueBefore: [
      'Two plain, two purl, one moment, dear... There. I am Capriola. I was only the king\'s lawn, really. I ate it. But when he did not come back, somebody had to sit here and be asked things.',
      'You have climbed up through every wind there is. North takes your hat, south brings it back, east tells stories, and west never says sorry. Come and stand on them. Let me see which one is yours.',
    ],
    dialogueAfter: ['All four of them on your side at the same time! They have never agreed about anything before. Not even about lunch.', 'The Feather Crest is yours. It weighs nothing at all. The important things up here never do. And take this scarf, it is cold on the stairs.'],
    party: [
      { speciesId: 'paladermine', level: 46 },
      { speciesId: 'stormtusk', level: 46 },
      { speciesId: 'winterwyrm', level: 47 },
      { speciesId: 'skymarch', level: 48 },
      { speciesId: 'sovrynx', level: 50 },
    ],
    rewardCoins: 9000, badgeReward: 'Feather Crest', scaleToPlayer: 3,
  },
];

export const CASTLES_SIGNS: SignDefinition[] = [
  { id: 'sign-feathergate', x: X - 6.4, z: Z + 41.6, title: 'FEATHERGATE', lines: ['FEATHERGATE — Town of the castle Loftwhistle. Please hold on to your hat. If it is too late: see the rack on the left.', 'North: the Marble Spans. Further on: Rime Gardens and the Hall of Four Winds.'] },
  { id: 'sign-spans', x: X + 6.2, z: Z - 24.2, title: 'MARBLE SPANS', lines: ['MARBLE SPANS — West: the Kite Rock. East: the Cloud Pasture. Down: no.'] },
  { id: 'sign-gardens', x: X - 7.6, z: Z - 42.8, title: 'RIME GARDENS', lines: ['RIME GARDENS — Do not eat the roses. (This is the fourth sign. The first three were eaten.)'] },
  { id: 'sign-hall', x: X + 6.4, z: Z - 70.6, title: 'HALL OF FOUR WINDS', lines: ['HALL OF FOUR WINDS — Warden: Capriola, Queen of Loftwhistle until the king is back.', 'Recommended team level: 45 and up. There is no roof. This is not a mistake.'] },
];

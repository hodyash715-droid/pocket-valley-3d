import type { GrassPatchDefinition, NpcDefinition, Rect2D, SignDefinition, ZoneBounds } from '../types/game';

/*
 * The Winding Vale: a town of clocks and machines at the end of an old railway, reached with Engine Driver Dot's
 * little train from a tunnel beside Meadow Trail, once the Jade Crest is held. South to north: the platform;
 * Tickerby round its square; a canal; Cogwheel Fields with the windmills to the west and the Wheel Meadow to the
 * east; the Old Foundry; and the Hall of Hours at the foot of the great clock tower. It lies at z < -750,
 * south of the jungle, away from everything else.
 * Plain data: everything that has to know the shape of the vale reads it from here.
 */

/** Middle of the vale's road; the whole region is laid out round it. */
export const VALE = { x: 0, z: -1000 };
const X = VALE.x;
const Z = VALE.z;

export function isInVale(z: number): boolean {
  return z < -750 && z > -1250;
}

export const RAIL_OUT = 'driver-dot';
export const RAIL_HOME = 'driver-dot-tickerby';
/** Where the train lets the player out, in Tickerby and back beside Meadow Trail. */
export const VALE_ARRIVAL = { x: X + 1.6, z: Z + 47, facing: Math.PI };
/** Facing the tunnel: looking the other way, the camera would stand inside it. */
export const HALT_LANDING = { x: 11.8, z: -21.9, facing: Math.PI / 2 };
/** The mouth of the tunnel beside Meadow Trail: it opens to the west. */
export const HALT = { x: 20.6, z: -21.9, turn: -Math.PI / 2 };

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
const box = (x0: number, x1: number, z0: number, z1: number): Box => ({ minX: X + x0, maxX: X + x1, minZ: Z + z0, maxZ: Z + z1 });
/** Solid ground people walk on. */
export const VALE_LAND = {
  platform: box(-17, 17, 41.6, 51.2),
  square: box(-25, 25, 9, 42),
  fields: box(-22, 22, -26, -0.6),
  hill: box(-47, -21.6, -23, -3),
  meadow: box(21.6, 47, -24, -2),
  neck: box(-4, 4, -32, -25.6),
  foundry: box(-21, 21, -59, -31.6),
  gate: box(-4, 4, -66, -58.6),
  hall: box(-15, 15, -95, -65.6),
};
/** Bridges over the canal: [x, z, width, depth], level with the ground. The first one of stone, the other of iron. */
export const VALE_BRIDGES: readonly Rect2D[] = [
  { x: X, z: Z + 4.2, w: 5, d: 10.4 },
  { x: X + 15.6, z: Z + 4.2, w: 2.8, d: 10.4 },
];
/** Everywhere people can walk. */
export const VALE_WALKABLE: readonly Box[] = [
  ...Object.values(VALE_LAND),
  ...VALE_BRIDGES.map((b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 })),
];
/** The middle of the canal, west to east, and how wide it is from the middle. */
export const VALE_CANAL: { line: readonly (readonly [number, number])[]; half: number } = {
  half: 3.3, line: [[X - 150, Z + 16], [X - 90, Z + 11], [X - 48, Z + 4.2], [X + 48, Z + 4.2], [X + 88, Z + 8], [X + 150, Z - 4]],
};
/** The rails behind the platform run from west to east. */
export const RAILS_Z = Z + 54.4;
/** The little train at the platform: middle and size. */
export const TRAIN: Rect2D & { h: number } = { x: X - 9.4, z: RAILS_Z, w: 13.4, d: 2.6, h: 3.1 };

export interface ValeHouse extends Rect2D { h: number; paint: number; door: 'south' | 'west' | 'east'; kind: 'healer' | 'shop' | 'clocks' | 'bakery' | 'station' }
export const VALE_HOUSES: readonly ValeHouse[] = [
  { x: X - 20.2, z: Z + 34, w: 8, d: 8.4, h: 5.2, paint: 0x3f8a86, door: 'east', kind: 'healer' },
  { x: X + 20.2, z: Z + 34, w: 8, d: 8.4, h: 5.2, paint: 0xb0552c, door: 'west', kind: 'shop' },
  { x: X - 20.2, z: Z + 17.4, w: 8, d: 9.6, h: 6.0, paint: 0x2f4f7a, door: 'east', kind: 'clocks' },
  { x: X + 20.2, z: Z + 17.4, w: 8, d: 9.6, h: 5.4, paint: 0x9a3c34, door: 'west', kind: 'bakery' },
  { x: X + 11.4, z: Z + 48.4, w: 6.6, d: 3.8, h: 3.4, paint: 0x3c6b4a, door: 'south', kind: 'station' },
];
/** The armillary sphere in the middle of the square; its rings turn. */
export const ARMILLARY = { x: X, z: Z + 25, r: 2.1 };
export const GEAR_STALL: Rect2D & { cloth: number } = { x: X + 11, z: Z + 30.6, w: 2, d: 3.2, cloth: 0xc8862c };
/** A table full of clocks that somebody is still mending. */
export const CLOCK_TABLE: Rect2D = { x: X - 11.4, z: Z + 30.4, w: 1.6, d: 3.4 };
/** Cogwheels as high as a house, half sunk in the ground: x, z, radius, and whether they stand along z. */
export const SUNKEN_COGS: readonly { x: number; z: number; r: number; along: boolean }[] = [
  { x: X - 9.6, z: Z - 5.6, r: 2.9, along: false },
  { x: X + 11.8, z: Z - 20.6, r: 2.6, along: false },
  { x: X - 27.4, z: Z - 8.2, r: 2.3, along: true },
  { x: X + 30.6, z: Z - 5.4, r: 3.2, along: false },
  { x: X + 43.4, z: Z - 13.6, r: 2.4, along: true },
];
/** Windmills whose sails turn slowly: x, z, height of the hub, way they face. The first one stands where people walk. */
export const WINDMILLS: readonly (readonly [number, number, number, number])[] = [
  [X - 41.4, Z - 7.6, 8.4, 0.5], [X - 62, Z - 23, 9.0, 0.7], [X - 57, Z + 21, 8.2, 0.9], [X + 61, Z - 25, 9.0, -0.5],
];
/** What still stands in the foundry. */
export const FURNACE: Rect2D & { h: number } = { x: X + 14.8, z: Z - 53.4, w: 8.4, d: 7.6, h: 6.2 };
export const BOILER: Rect2D & { h: number } = { x: X - 15.4, z: Z - 37.4, w: 7.4, d: 3.6, h: 3.6 };
export const HAMMER: Rect2D & { h: number } = { x: X + 8.6, z: Z - 36, w: 3.2, d: 2.6, h: 4.6 };
export const INGOTS: readonly Rect2D[] = [{ x: X - 7.4, z: Z - 45.4, w: 2.4, d: 1.6 }, { x: X + 7.2, z: Z - 45.8, w: 2.4, d: 1.6 }, { x: X - 8.4, z: Z - 34.6, w: 1.6, d: 2.2 }];

/** The dial in the floor of the hall. */
export const HOUR_DIAL = { x: X, z: Z - 80.4, r: 8.2 };
/** Columns of brass that carry a lamp. */
export const HOUR_PILLARS: readonly (readonly [number, number])[] = ([[-11.4, -71.6], [11.4, -71.6], [-12.8, -80.4], [12.8, -80.4], [-11.4, -89.2], [11.4, -89.2]] as const).map(([x, z]) => [X + x, Z + z]);
/** Two lamps beside the Warden, so that the end of the hall is not dark at night. */
export const HOUR_LAMPS: readonly (readonly [number, number])[] = [[X - 4.6, Z - 92.2], [X + 4.6, Z - 92.2]];
/** The great clock tower behind the hall: middle, half its width, height of the middle of its dials, radius of the dials. */
export const CLOCK_TOWER = { x: X, z: Z - 106, half: 6.6, dial: 31, r: 5.2, top: 53 };

/** Street lamps: [x, z]. */
export const VALE_LAMPS: readonly (readonly [number, number])[] = [
  [X - 4.6, Z + 43.6], [X + 6.2, Z + 43.6], [X - 13.4, Z + 43.4], [X - 6.6, Z + 33.4], [X + 6.6, Z + 33.4], [X - 13.2, Z + 23.4], [X + 13.2, Z + 23.4], [X - 6.2, Z + 15.4], [X + 6.2, Z + 15.4],
  [X - 3.4, Z + 10.2], [X + 3.4, Z + 10.2], [X - 3.4, Z - 2.0], [X + 13.4, Z - 2.0], [X - 3, Z - 14.4], [X + 3, Z - 23.6], [X - 23.4, Z - 14.6], [X + 23.4, Z - 9.8], [X + 35.4, Z - 3.4],
  [X - 4.8, Z - 33.2], [X + 4.8, Z - 41.8], [X - 4.8, Z - 51.6],
];

const collide = ({ x, z, w, d }: Rect2D): Rect2D => ({ x, z, w, d });
export const VALE_COLLIDERS: readonly Rect2D[] = [
  ...VALE_HOUSES.map(collide),
  { x: ARMILLARY.x, z: ARMILLARY.z, w: ARMILLARY.r * 2, d: ARMILLARY.r * 2 },
  collide(GEAR_STALL),
  CLOCK_TABLE,
  ...SUNKEN_COGS.map(({ x, z, r, along }) => (along ? { x, z, w: 0.9, d: r * 1.9 } : { x, z, w: r * 1.9, d: 0.9 })),
  { x: WINDMILLS[0][0], z: WINDMILLS[0][1], w: 5, d: 5 },
  collide(FURNACE),
  collide(BOILER),
  collide(HAMMER),
  ...INGOTS,
  ...HOUR_PILLARS.map(([x, z]) => ({ x, z, w: 1.5, d: 1.5 })),
  ...HOUR_LAMPS.map(([x, z]) => ({ x, z, w: 1.1, d: 1.1 })),
  ...VALE_LAMPS.map(([x, z]) => ({ x, z, w: 0.32, d: 0.32 })),
];

export const VALE_ZONES: ZoneBounds[] = [
  { id: 'tickerby', name: 'Tickerby', subtitle: 'Town of Ten Thousand Clocks', music: 'town', minX: X - 60, maxX: X + 60, minZ: Z + 3, maxZ: Z + 70 },
  { id: 'cogwheel-fields', name: 'Cogwheel Fields', subtitle: 'Where the Wind Does the Winding', music: 'route', minX: X - 60, maxX: X + 60, minZ: Z - 29, maxZ: Z + 3 },
  { id: 'old-foundry', name: 'The Old Foundry', subtitle: 'Nobody Ever Switched It Off', music: 'route', minX: X - 40, maxX: X + 40, minZ: Z - 62, maxZ: Z - 29 },
  { id: 'hall-of-hours', name: 'Hall of Hours', subtitle: 'Court of the Warden of Time', music: 'route', minX: X - 40, maxX: X + 40, minZ: Z - 125, maxZ: Z - 62 },
];

export const VALE_PATCHES: GrassPatchDefinition[] = [
  {
    id: 'grass-cf-1', zone: 'cogwheel-fields', x: X + 12.6, z: Z - 11, w: 10, d: 8.4,
    encounters: [
      { speciesId: 'tincub', minLevel: 28, maxLevel: 29, weight: 36 },
      { speciesId: 'ohmlet', minLevel: 28, maxLevel: 29, weight: 34 },
      { speciesId: 'keybruin', minLevel: 31, maxLevel: 33, weight: 12 },
    ],
  },
  {
    id: 'grass-cf-2', zone: 'cogwheel-fields', x: X - 12, z: Z - 17.6, w: 11, d: 8.6,
    encounters: [
      { speciesId: 'tickoo', minLevel: 28, maxLevel: 29, weight: 28 },
      { speciesId: 'tincub', minLevel: 28, maxLevel: 29, weight: 24 },
      { speciesId: 'coilusk', minLevel: 31, maxLevel: 33, weight: 16 },
      { speciesId: 'gritjaw', minLevel: 31, maxLevel: 33, weight: 6 },
    ],
  },
  {
    id: 'grass-cf-3', zone: 'cogwheel-fields', x: X - 34.4, z: Z - 17.6, w: 12, d: 8.4,
    encounters: [
      { speciesId: 'tickoo', minLevel: 28, maxLevel: 29, weight: 24 },
      { speciesId: 'clockoo', minLevel: 31, maxLevel: 33, weight: 26 },
      { speciesId: 'keybruin', minLevel: 32, maxLevel: 33, weight: 18 },
      { speciesId: 'pendulark', minLevel: 35, maxLevel: 37, weight: 5 },
    ],
  },
  {
    id: 'grass-cf-4', zone: 'cogwheel-fields', x: X + 34, z: Z - 16.6, w: 12, d: 9,
    encounters: [
      { speciesId: 'ohmlet', minLevel: 28, maxLevel: 29, weight: 20 },
      { speciesId: 'coilusk', minLevel: 31, maxLevel: 33, weight: 30 },
      { speciesId: 'clockoo', minLevel: 31, maxLevel: 33, weight: 18 },
      { speciesId: 'solenail', minLevel: 35, maxLevel: 37, weight: 5 },
    ],
  },
  {
    id: 'grass-of-1', zone: 'old-foundry', x: X - 14.6, z: Z - 51.4, w: 9, d: 10,
    encounters: [
      { speciesId: 'chugling', minLevel: 28, maxLevel: 29, weight: 30 },
      { speciesId: 'boilhorn', minLevel: 31, maxLevel: 34, weight: 26 },
      { speciesId: 'keybruin', minLevel: 32, maxLevel: 34, weight: 16 },
      { speciesId: 'grizzlock', minLevel: 35, maxLevel: 38, weight: 5 },
    ],
  },
  {
    id: 'grass-of-2', zone: 'old-foundry', x: X + 15.2, z: Z - 41.4, w: 8.6, d: 10,
    encounters: [
      { speciesId: 'boilhorn', minLevel: 32, maxLevel: 34, weight: 30 },
      { speciesId: 'coilusk', minLevel: 32, maxLevel: 34, weight: 18 },
      { speciesId: 'railceros', minLevel: 35, maxLevel: 38, weight: 6 },
      { speciesId: 'solenail', minLevel: 35, maxLevel: 38, weight: 5 },
      { speciesId: 'pendulark', minLevel: 36, maxLevel: 38, weight: 5 },
    ],
  },
];

const W = -Math.PI / 2;
const E = Math.PI / 2;

export const VALE_NPCS: NpcDefinition[] = [
  // ---- the railway
  {
    id: RAIL_OUT, name: 'Engine Driver Dot', role: 'villager', zone: 'route-1', x: 14.4, z: -19.7, facing: W,
    shirtColor: 0x2f4a6a, hatColor: 0x2a2f38, hairColor: 0xb8622c,
    dialogueBefore: ['This is Old Punctual. She has not been late once in sixty years. We simply do not leave until she feels like it.'],
  },
  {
    id: RAIL_HOME, name: 'Engine Driver Dot', role: 'villager', zone: 'tickerby', x: X - 1.6, z: Z + 49.6, facing: E,
    shirtColor: 0x2f4a6a, hatColor: 0x2a2f38, hairColor: 0xb8622c,
    dialogueBefore: ['Old Punctual is oiled and in a good mood. Shall we run back to Meadow Trail?'],
  },
  // ---- Tickerby
  {
    id: 'vale-medic', name: 'Healer Piet', role: 'nurse', zone: 'tickerby', x: X - 14.8, z: Z + 34, facing: E,
    shirtColor: 0xa7e8bd, hatColor: 0xffffff, hairColor: 0x8a6a3a,
    dialogueBefore: ['Creatures of flesh, creatures of brass, I mend both. The brass ones complain less.'],
  },
  {
    id: 'vale-trader', name: 'Shopkeeper Mabel', role: 'merchant', zone: 'tickerby', x: X + 14.8, z: Z + 34, facing: W,
    shirtColor: 0xb0552c, hatColor: 0x3a2a20, hairColor: 0x5a3018,
    dialogueBefore: ['Everything here is wound up, oiled and tested. Except the price tags. Those only ever go up.'],
  },
  {
    id: 'clockmaker-anselm', name: 'Clockmaker Anselm', role: 'villager', zone: 'tickerby', x: X - 14.6, z: Z + 19.4, facing: E,
    shirtColor: 0x3a4a68, hairColor: 0xe4e2de,
    dialogueBefore: [
      'Ten thousand clocks, and no two agree. People ask me which one is right. I tell them: the one you are not looking at.',
      'Go north through the fields and the Old Foundry. Warden Horatia keeps the Hall of Hours. Do not hurry. She cannot stand it.',
    ],
  },
  {
    id: 'baker-rosa', name: 'Baker Rosa', role: 'villager', zone: 'tickerby', x: X + 14.6, z: Z + 19.4, facing: W,
    shirtColor: 0xf0e2c8, hairColor: 0x2a1812,
    dialogueBefore: ['Bread at six, buns at seven, and at half past seven the oven sings. I never found out why. The buns like it.'],
  },
  {
    id: 'lamplighter-otto', name: 'Lamplighter Otto', role: 'villager', zone: 'tickerby', x: X - 8.4, z: Z + 13.4, facing: 0,
    shirtColor: 0x6a5a34, hatColor: 0x2c2a30, hairColor: 0x9a9690,
    dialogueBefore: ['Two hundred and twelve lamps, every evening, one by one. I have never once seen a sunset with my hands free.'],
  },
  {
    id: 'station-master-finn', name: 'Station Master Finn', role: 'villager', zone: 'tickerby', x: X + 6.6, z: Z + 47.4, facing: W,
    shirtColor: 0x2c5a44, hatColor: 0x1f3a2e, hairColor: 0x6a3a1c,
    dialogueBefore: ['The next train leaves in four minutes. It has been leaving in four minutes since my grandfather held this whistle.'],
  },
  {
    id: 'window-washer-bo', name: 'Window Washer Bo', role: 'villager', zone: 'tickerby', x: X + 9.8, z: Z + 24.6, facing: W,
    shirtColor: 0x4a86a8, hairColor: 0x20140f,
    dialogueBefore: ['I wash the dials of the great tower. Yesterday I leaned on the big hand, and the whole town had lunch twice.'],
  },
  {
    id: 'vale-kid-tess', name: 'Little Tess', role: 'villager', zone: 'tickerby', x: X - 4.6, z: Z + 29.8, facing: E,
    shirtColor: 0xd8a03a, hairColor: 0xc8a25a,
    dialogueBefore: ['My brother Felix can do everything in half the time. Then he has nothing to do and is cross.'],
  },
  // ---- Felix, the rival of the vale: a clockmaker's apprentice who is always in a hurry
  {
    id: 'felix-fields', name: 'Felix', role: 'trainer', zone: 'cogwheel-fields', x: X + 3.4, z: Z - 5.4, facing: W, sightRange: 4.5,
    shirtColor: 0x9a3440, hairColor: 0xc8a25a,
    dialogueBefore: ['You are four minutes late! ...No, we have not met. That is exactly the problem, we should have met four minutes ago.', 'I can still fit a battle in before lunch. Ready? Too slow, we are starting!'],
    dialogueAfter: ['Eleven seconds longer than planned. And I lost. Now my whole afternoon is wrong! See you, quickly!'],
    party: [{ speciesId: 'clockoo', level: 35 }, { speciesId: 'coilusk', level: 35 }, { speciesId: 'keybruin', level: 36 }],
    rewardCoins: 2800, scaleToPlayer: 1,
  },
  {
    id: 'felix-foundry', name: 'Felix', role: 'trainer', zone: 'old-foundry', x: X + 2.2, z: Z - 40.4, facing: W, sightRange: 4.5,
    shirtColor: 0x9a3440, hairColor: 0xc8a25a, requiresDefeated: 'felix-fields',
    dialogueBefore: ['There you are! I have built a clock that is always right, because it is always five minutes early. So am I. It is lonely.', 'You just walk about and still arrive everywhere. How do you do that? No, do not answer. Fight!'],
    dialogueAfter: ['You waited. In the middle of the battle you waited, for your partner to breathe. That is not in any of my tables.'],
    party: [{ speciesId: 'keybruin', level: 38 }, { speciesId: 'boilhorn', level: 38 }, { speciesId: 'solenail', level: 39 }, { speciesId: 'pendulark', level: 39 }],
    rewardCoins: 3400, scaleToPlayer: 2,
  },
  {
    id: 'felix-hall', name: 'Felix', role: 'trainer', zone: 'hall-of-hours', x: X + 2.4, z: Z - 67.8, facing: W, sightRange: 4.5,
    shirtColor: 0x9a3440, hairColor: 0xc8a25a, requiresDefeated: 'felix-foundry',
    dialogueBefore: ['Notice anything? I left my stopwatch at home. My hand keeps looking for it.', 'I have no idea how long this battle will take. Isn\'t that terrible? Isn\'t that wonderful? Come on!'],
    dialogueAfter: ['I do not know how long that was. It felt like a summer.', 'Go on, Horatia is waiting. She says waiting is the best part. I am starting to see what she means.'],
    party: [{ speciesId: 'grizzlock', level: 42 }, { speciesId: 'railceros', level: 42 }, { speciesId: 'dynamollusk', level: 43 }, { speciesId: 'belfrook', level: 44 }],
    rewardCoins: 4200, scaleToPlayer: 3,
  },
  // ---- trainers of the fields, the foundry and the hall
  {
    id: 'cog-polisher-emil', name: 'Cog Polisher Emil', role: 'trainer', zone: 'cogwheel-fields', x: X - 4.4, z: Z - 11.6, facing: E, sightRange: 5,
    shirtColor: 0x8a6a34, hatColor: 0x4a3a26, hairColor: 0x3a2418,
    dialogueBefore: ['One tooth a day, that is my rule. This wheel has ninety. By the time I am round, the first one is dull again. Lovely job!'],
    dialogueAfter: ['You polished me off, that is what you did. Ha! I have been saving that one.'],
    party: [{ speciesId: 'tincub', level: 29 }, { speciesId: 'coilusk', level: 35 }, { speciesId: 'keybruin', level: 35 }],
    rewardCoins: 2200, scaleToPlayer: 1,
  },
  {
    id: 'mill-keeper-berta', name: 'Mill Keeper Berta', role: 'trainer', zone: 'cogwheel-fields', x: X - 36.6, z: Z - 6, facing: E, sightRange: 5,
    shirtColor: 0xd8d0bc, hatColor: 0xb08a4a, hairColor: 0xa8481c,
    dialogueBefore: ['Four sails, one wind, no days off. If you can turn my mill faster than the wind, you may have it. No? Then a battle.'],
    dialogueAfter: ['Well blown! The wind says so too. It never says that to me.'],
    party: [{ speciesId: 'tickoo', level: 29 }, { speciesId: 'clockoo', level: 35 }, { speciesId: 'pendulark', level: 38 }],
    rewardCoins: 2300, scaleToPlayer: 1,
  },
  {
    id: 'scrap-collector-juri', name: 'Scrap Collector Juri', role: 'trainer', zone: 'cogwheel-fields', x: X + 36.6, z: Z - 9.4, facing: W, sightRange: 5,
    shirtColor: 0x6a5a4a, hatColor: 0x8a4a2c, hairColor: 0x14100e,
    dialogueBefore: ['Rust? That is not rust, that is experience. Everything here is worth something. What are you worth?'],
    dialogueAfter: ['More than I thought! I would put you on the good shelf.'],
    party: [{ speciesId: 'gritjaw', level: 34 }, { speciesId: 'boilhorn', level: 35 }, { speciesId: 'solenail', level: 38 }],
    rewardCoins: 2400, scaleToPlayer: 1,
  },
  {
    id: 'stoker-hanne', name: 'Stoker Hanne', role: 'trainer', zone: 'old-foundry', x: X + 8.8, z: Z - 53, facing: W, sightRange: 5,
    shirtColor: 0xa04a28, hairColor: 0x20140f,
    dialogueBefore: ['This furnace has burned since before I was born. I sing to it. It prefers the sad songs. Hot in here, is it not?'],
    dialogueAfter: ['Phew. You are warmer than she is, and she is a furnace.'],
    party: [{ speciesId: 'blazoon', level: 36 }, { speciesId: 'boilhorn', level: 37 }, { speciesId: 'railceros', level: 39 }],
    rewardCoins: 2600, scaleToPlayer: 1,
  },
  {
    id: 'hammer-smith-boris', name: 'Hammer Smith Boris', role: 'trainer', zone: 'old-foundry', x: X - 3.4, z: Z - 47.6, facing: E, sightRange: 5,
    shirtColor: 0x4a4a52, hatColor: 0x2a2a2e, hairColor: 0x3a2418,
    dialogueBefore: ['WHAT? You will have to speak up! Thirty years beside the big hammer! A PADDLE? Oh! A BATTLE! Yes!'],
    dialogueAfter: ['GOOD FIGHT! I did not hear any of it, but I felt it in the floor!'],
    party: [{ speciesId: 'keybruin', level: 37 }, { speciesId: 'grizzlock', level: 39 }, { speciesId: 'railceros', level: 40 }],
    rewardCoins: 2700, scaleToPlayer: 1,
  },
  {
    id: 'bell-ringer-cleo', name: 'Bell Ringer Cleo', role: 'trainer', zone: 'hall-of-hours', x: X - 5.6, z: Z - 71.8, facing: E, sightRange: 4.5,
    shirtColor: 0x5a3a72, hatColor: 0xc8a13a, hairColor: 0x20140f,
    dialogueBefore: ['Ssh. Listen. The bell is about to strike. I have rung it every hour for nine years, and just before it is the best moment. Now!'],
    dialogueAfter: ['Right on the stroke. You may go to her. Walk, please. Do not run.'],
    party: [{ speciesId: 'solenail', level: 41 }, { speciesId: 'grizzlock', level: 41 }, { speciesId: 'belfrook', level: 43 }],
    rewardCoins: 3200, scaleToPlayer: 1,
  },
  {
    id: 'warden-horatia', name: 'Warden Horatia', role: 'gym-leader', zone: 'hall-of-hours', x: X, z: Z - 91, facing: 0,
    shirtColor: 0x34405e, hatColor: 0xc8a13a, hairColor: 0xd8d6d0,
    dialogueBefore: [
      'You are neither early nor late. Nobody ever is. I am Horatia, and I keep the hours. They do not keep easily.',
      'Everyone asks a clock how much time is left. Hardly anyone asks what it is for. Show me what yours is for.',
    ],
    dialogueAfter: ['So that is what it is for. Yes. I thought it might be.', 'Take the Brass Crest. And if you see Felix, let him talk for as long as he likes. He has all the time in the world now.'],
    party: [
      { speciesId: 'dynamollusk', level: 44 },
      { speciesId: 'steamoceros', level: 44 },
      { speciesId: 'belfrook', level: 45 },
      { speciesId: 'ursprocket', level: 46 },
      { speciesId: 'chronarch', level: 48 },
    ],
    rewardCoins: 7600, badgeReward: 'Brass Crest', scaleToPlayer: 3,
  },
];

export const VALE_SIGNS: SignDefinition[] = [
  { id: 'sign-tickerby', x: X + 4.6, z: Z + 40.4, title: 'TICKERBY', lines: ['TICKERBY — You are here. You are also on time. Please do not tell the clocks.', 'North over the canal: Cogwheel Fields. Further on: the Old Foundry and the great tower.'] },
  { id: 'sign-cogwheel', x: X - 4.4, z: Z - 1.8, title: 'COGWHEEL FIELDS', lines: ['COGWHEEL FIELDS — West: the windmills. East: the Wheel Meadow. Do not lean on anything that turns.'] },
  { id: 'sign-foundry', x: X + 3.4, z: Z - 27.4, title: 'THE OLD FOUNDRY', lines: ['THE OLD FOUNDRY — Closed since long ago. The machines were not informed.'] },
  { id: 'sign-hours', x: X - 6.4, z: Z - 57.4, title: 'HALL OF HOURS', lines: ['HALL OF HOURS — Warden: Horatia, Keeper of Time.', 'Recommended team level: 42 and up. Recommended speed: slow.'] },
];

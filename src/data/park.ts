import type { GrassPatchDefinition, NpcDefinition, Rect2D, SignDefinition, ZoneBounds } from '../types/game';

/*
 * Merrymoor: an old amusement park on a moor full of heather, reached through a crooked mirror in Mistfen Marsh,
 * once the Feather Crest is held. The visitors stopped coming forty years ago. The raccoons, who had lived under the
 * popcorn stand, never heard that it was over, and have kept everything turning ever since. South to north: Stubtown,
 * the town of wagons round the carousel; the Midway, with the big wheel, the flying chairs and the stalls; Loop
 * Meadow, with the roller coaster running round it; and the ring of the Big Top. It lies at z < -2750, south of
 * Loftwhistle, away from everything else.
 * Plain data: everything that has to know the shape of the park reads it from here.
 */

/** Middle of the way through the park; the whole region is laid out round it. */
export const PARK = { x: 0, z: -3000 };
const X = PARK.x;
const Z = PARK.z;

export function isInPark(z: number): boolean {
  return z < -2750 && z > -3250;
}

export const MIRROR_OUT = 'usher-smudge';
export const MIRROR_HOME = 'usher-smudge-stubtown';
/** Where the crooked mirror lets the player out, in Stubtown and back in Mistfen Marsh. */
export const PARK_ARRIVAL = { x: X, z: Z + 41.6, facing: Math.PI };
export const MARSH_LANDING = { x: -33.4, z: -95.2, facing: -Math.PI / 2 };
/** The little striped tent with the mirror in it at the edge of the marsh (it looks west), and its other end in Stubtown. */
export const MIRROR_TENT = { x: -27.4, z: -95.2, turn: -Math.PI / 2 };
export const MIRROR_BACK = { x: X, z: Z + 53.6 };

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
const box = (x0: number, x1: number, z0: number, z1: number): Box => ({ minX: X + x0, maxX: X + x1, minZ: Z + z0, maxZ: Z + z1 });
/** Level ground where people walk. */
export const PARK_LAND = {
  landing: box(-7, 7, 42.6, 51.4),
  town: box(-24.6, 24.6, 9, 43),
  gate: box(-4.2, 4.2, 1.8, 9.4),
  midway: box(-45, 45, -30, 2.4),
  under: box(-4.2, 4.2, -38.8, -29.6),
  meadow: box(-41.4, 41.4, -70, -38.4),
  entry: box(-4.2, 4.2, -80.2, -69.6),
  ring: box(-14, 14, -106.4, -79.8),
};
export const PARK_WALKABLE: readonly Box[] = Object.values(PARK_LAND);

// ---- Stubtown
export interface ParkWagon extends Rect2D { h: number; paint: number; door: 'west' | 'east'; kind: 'healer' | 'shop' | 'popcorn' | 'tickets' }
/** Showmen's wagons whose wheels have not turned for forty years; `d` is their length. */
export const PARK_WAGONS: readonly ParkWagon[] = [
  { x: X - 18.4, z: Z + 17.2, w: 4.4, d: 8.6, h: 4.6, paint: 0x2f8f7f, door: 'east', kind: 'healer' },
  { x: X + 18.4, z: Z + 17.2, w: 4.4, d: 8.6, h: 4.6, paint: 0xb8322f, door: 'west', kind: 'shop' },
  { x: X + 18.4, z: Z + 32.8, w: 4.4, d: 8.6, h: 4.6, paint: 0xd89a24, door: 'west', kind: 'popcorn' },
  { x: X - 18.4, z: Z + 32.8, w: 4.4, d: 8.6, h: 4.6, paint: 0x34569c, door: 'east', kind: 'tickets' },
];
/** The carousel in the middle of town: radius of its floor and height of its roof. */
export const CAROUSEL = { x: X, z: Z + 25.4, r: 6.0, h: 7.6 };
/** The booth where tickets used to be sold, between the mirror and the town. */
export const TICKET_BOOTH = { x: X + 4.9, z: Z + 44.6, r: 1.0 };
/** Forty years of umbrellas, single gloves and one wooden leg. */
export const LOST_SHELF: Rect2D = { x: X - 9.6, z: Z + 39.4, w: 4.6, d: 0.9 };
/** The popcorn cart with the glass box. */
export const POPCORN_CART: Rect2D = { x: X + 12.2, z: Z + 37.4, w: 1.5, d: 2.4 };
/** Benches: x, z, which way they look. */
export const PARK_BENCHES: readonly (readonly [number, number, number])[] = [
  [X - 10.6, Z + 25.4, Math.PI / 2], [X + 10.6, Z + 25.4, -Math.PI / 2], [X - 3.4, Z - 19.4, 0.9], [X + 27.4, Z - 13.9, Math.PI], [X - 9.2, Z - 55.9, Math.PI],
];
/** The way from the town to the Midway leads through the mouth of a very big raccoon. */
export const LAUGHING_GATE = { x: X, z: Z + 8.6, half: 4.4 };

// ---- the Midway
/** The big wheel, behind the fence between the Midway and Loop Meadow; it looks south. `y` = its hub. */
export const BIG_WHEEL = { x: X + 27, z: Z - 34.2, y: 14.2, r: 12.2, cars: 12 };
/** The flying chairs. */
export const CHAIR_SWING = { x: X - 36, z: Z - 12, r: 1.6, h: 8.4 };
/** The teacups that go round and round each other. */
export const TEACUPS = { x: X + 15.0, z: Z - 21.4, r: 4.4 };
export interface ParkStall extends Rect2D { cloth: number; turn: number; kind: 'rings' | 'ducks' | 'prizes' | 'floss' }
export const PARK_STALLS: readonly ParkStall[] = [
  { x: X - 10.6, z: Z - 5.2, w: 5.4, d: 2.6, cloth: 0xc2342e, turn: 0, kind: 'rings' },
  { x: X - 11.4, z: Z - 18.8, w: 5.4, d: 2.6, cloth: 0x2f6fb0, turn: 0, kind: 'ducks' },
  { x: X + 10.8, z: Z - 5.2, w: 5.4, d: 2.6, cloth: 0xd89a24, turn: 0, kind: 'prizes' },
  { x: X + 10.0, z: Z - 50.2, w: 4.6, d: 2.4, cloth: 0xd8628a, turn: 0, kind: 'floss' },
];
/** The high striker: hit it hard and the bell rings. */
export const HIGH_STRIKER = { x: X - 18.6, z: Z - 6.6, r: 0.8, h: 7.0 };
/** The fortune teller's tent, purple with stars. */
export const STAR_TENT = { x: X - 26.2, z: Z - 64.0, r: 2.1 };

// ---- Loop Meadow
/** Where people get into the coaster: the platform, west of the meadow. The track itself is in world/park/coaster.ts. */
export const COASTER_STATION = { x: X - 51.6, z: Z - 56, long: 15 };
/** Cars of rides that nobody drives any more, half grown over: x, z, turn, which one. */
export const OLD_CARS: readonly (readonly [number, number, number, number])[] = [
  [X - 12.6, Z - 63.4, 0.6, 0], [X + 9.6, Z - 60.4, -0.8, 1], [X + 36.8, Z - 56.2, 2.2, 2], [X - 37.6, Z - 41.0, 1.1, 1], [X + 5.6, Z - 41.6, -0.4, 0],
];

// ---- the Big Top
/** The ring with sawdust in it. */
export const RING = { x: X, z: Z - 92.8, r: 7.4 };
/** Four masts that carry the lamps and the pennants. */
export const RING_MASTS: readonly (readonly [number, number])[] = [[X - 9.4, Z - 84.0], [X + 9.4, Z - 84.0], [X - 9.4, Z - 101.6], [X + 9.4, Z - 101.6]];
/** Benches in steps on both sides: middle of the block. */
export const STANDS: readonly Rect2D[] = [{ x: X - 12.6, z: Z - 92.8, w: 3.6, d: 13.6 }, { x: X + 12.6, z: Z - 92.8, w: 3.6, d: 13.6 }];
/** The drum on which the ringmistress stands when she is not standing in front of it. */
export const RING_DRUM = { x: X, z: Z - 105.4, r: 1.1 };
/** The big tent behind the ring, where the show has been getting ready for forty years. */
export const BIG_TENT = { x: X, z: Z - 125, r: 16.5, wall: 5.0, h: 19 };

/** Lamps on striped posts: [x, z]. */
export const PARK_LAMPS: readonly (readonly [number, number])[] = [
  [X - 5.4, Z + 47.0], [X + 5.6, Z + 41.8], [X - 9.6, Z + 32.8], [X + 9.6, Z + 32.8], [X - 9.6, Z + 17.6], [X + 9.6, Z + 17.6], [X - 13.8, Z + 25.4], [X + 13.8, Z + 25.4], [X - 13.0, Z + 40.6], [X + 14.4, Z + 40.6],
  [X - 3.6, Z - 9.0], [X + 3.6, Z - 9.0], [X - 3.6, Z - 15.4], [X + 3.6, Z - 15.4], [X - 22.4, Z - 13.9], [X + 21.4, Z - 13.9], [X - 28.8, Z - 14.0], [X + 36.4, Z - 13.9], [X - 3.6, Z - 28.4], [X + 3.6, Z - 28.4], [X + 24.2, Z - 27.6], [X + 30.0, Z - 27.6],
  [X - 3.4, Z - 39.6], [X + 3.4, Z - 39.6], [X - 3.6, Z - 52.2], [X + 3.6, Z - 57.0], [X - 18.0, Z - 52.2], [X + 18.0, Z - 55.9], [X - 32.6, Z - 55.9], [X + 31.6, Z - 52.2], [X - 3.4, Z - 69.0], [X + 3.4, Z - 69.0],
];
/** Trees that stand where people walk: x, z, size. */
export const PARK_TREES: readonly (readonly [number, number, number])[] = [
  [X - 43.2, Z - 27.4, 1.0], [X + 43.0, Z - 1.0, 1.05], [X + 42.8, Z - 28.0, 0.9], [X - 39.4, Z - 67.8, 1.0], [X + 39.2, Z - 67.6, 1.1], [X + 39.4, Z - 41.0, 0.9], [X - 22.6, Z + 25.2, 0.8], [X + 22.6, Z + 25.0, 0.8],
];

const collide = ({ x, z, w, d }: Rect2D): Rect2D => ({ x, z, w, d });
const post = (x: number, z: number, w: number): Rect2D => ({ x, z, w, d: w });
export const PARK_COLLIDERS: readonly Rect2D[] = [
  ...PARK_WAGONS.map(collide),
  post(CAROUSEL.x, CAROUSEL.z, CAROUSEL.r * 1.8),
  post(TICKET_BOOTH.x, TICKET_BOOTH.z, TICKET_BOOTH.r * 1.9),
  LOST_SHELF,
  POPCORN_CART,
  ...PARK_BENCHES.map(([x, z]) => post(x, z, 1.2)),
  ...[-1, 1].map((s) => post(LAUGHING_GATE.x + s * (LAUGHING_GATE.half + 0.9), LAUGHING_GATE.z, 2.4)),
  post(CHAIR_SWING.x, CHAIR_SWING.z, 9.0),
  post(TEACUPS.x, TEACUPS.z, TEACUPS.r * 1.85),
  ...PARK_STALLS.map(collide),
  post(HIGH_STRIKER.x, HIGH_STRIKER.z, HIGH_STRIKER.r * 1.9),
  post(STAR_TENT.x, STAR_TENT.z, STAR_TENT.r * 1.8),
  ...OLD_CARS.map(([x, z]) => post(x, z, 1.7)),
  ...RING_MASTS.map(([x, z]) => post(x, z, 0.8)),
  ...STANDS,
  post(RING_DRUM.x, RING_DRUM.z, 1.9),
  ...PARK_TREES.map(([x, z, s]) => post(x, z, 0.8 * s)),
  ...PARK_LAMPS.map(([x, z]) => post(x, z, 0.5)),
];
/** What stands in Mistfen Marsh for this region: the little tent with the mirror. */
export const MIRROR_TENT_COLLIDERS: readonly Rect2D[] = [{ x: MIRROR_TENT.x + 0.6, z: MIRROR_TENT.z, w: 2.6, d: 4.2 }];

export const PARK_ZONES: ZoneBounds[] = [
  { id: 'stubtown', name: 'Stubtown', subtitle: 'Admit One. Or Two. Nobody Is Counting', music: 'town', minX: X - 60, maxX: X + 60, minZ: Z + 6, maxZ: Z + 66 },
  { id: 'the-midway', name: 'The Midway', subtitle: 'Every Ticket Wins. Mostly a Spoon', music: 'route', minX: X - 60, maxX: X + 60, minZ: Z - 34, maxZ: Z + 6 },
  { id: 'loop-meadow', name: 'Loop Meadow', subtitle: 'Please Keep Arms, Legs and Tails Inside', music: 'route', minX: X - 60, maxX: X + 60, minZ: Z - 76, maxZ: Z - 34 },
  { id: 'big-top', name: 'The Big Top', subtitle: 'The Show Has Not Finished Yet', music: 'route', minX: X - 40, maxX: X + 40, minZ: Z - 150, maxZ: Z - 76 },
];

export const PARK_PATCHES: GrassPatchDefinition[] = [
  {
    id: 'grass-mw-1', zone: 'the-midway', x: X - 26.6, z: Z - 4.0, w: 11, d: 8,
    encounters: [
      { speciesId: 'stitchpup', minLevel: 28, maxLevel: 29, weight: 34 },
      { speciesId: 'patchund', minLevel: 32, maxLevel: 33, weight: 24 },
      { speciesId: 'boinglet', minLevel: 28, maxLevel: 29, weight: 16 },
    ],
  },
  {
    id: 'grass-mw-2', zone: 'the-midway', x: X - 24.6, z: Z - 22.6, w: 14, d: 9,
    encounters: [
      { speciesId: 'boinglet', minLevel: 28, maxLevel: 29, weight: 30 },
      { speciesId: 'springjack', minLevel: 32, maxLevel: 33, weight: 24 },
      { speciesId: 'stitchpup', minLevel: 28, maxLevel: 29, weight: 16 },
      { speciesId: 'quilthound', minLevel: 36, maxLevel: 37, weight: 5 },
    ],
  },
  {
    id: 'grass-mw-3', zone: 'the-midway', x: X + 28.4, z: Z - 5.0, w: 15, d: 8,
    encounters: [
      { speciesId: 'whinnikin', minLevel: 28, maxLevel: 29, weight: 34 },
      { speciesId: 'rockolt', minLevel: 32, maxLevel: 33, weight: 24 },
      { speciesId: 'tuxlet', minLevel: 28, maxLevel: 29, weight: 16 },
    ],
  },
  {
    id: 'grass-mw-4', zone: 'the-midway', x: X + 37.4, z: Z - 21.4, w: 9, d: 9,
    encounters: [
      { speciesId: 'tuxlet', minLevel: 28, maxLevel: 29, weight: 26 },
      { speciesId: 'rockolt', minLevel: 32, maxLevel: 33, weight: 26 },
      { speciesId: 'gallopole', minLevel: 36, maxLevel: 37, weight: 8 },
      { speciesId: 'jinglester', minLevel: 36, maxLevel: 37, weight: 5 },
    ],
  },
  {
    id: 'grass-lm-1', zone: 'loop-meadow', x: X - 22.4, z: Z - 45.4, w: 15, d: 8,
    encounters: [
      { speciesId: 'tuxlet', minLevel: 28, maxLevel: 29, weight: 30 },
      { speciesId: 'wandwaddle', minLevel: 32, maxLevel: 33, weight: 26 },
      { speciesId: 'springjack', minLevel: 32, maxLevel: 33, weight: 16 },
    ],
  },
  {
    id: 'grass-lm-2', zone: 'loop-meadow', x: X + 25.4, z: Z - 45.4, w: 15, d: 8,
    encounters: [
      { speciesId: 'whinnikin', minLevel: 28, maxLevel: 29, weight: 24 },
      { speciesId: 'patchund', minLevel: 32, maxLevel: 33, weight: 26 },
      { speciesId: 'gallopole', minLevel: 36, maxLevel: 37, weight: 10 },
      { speciesId: 'prestiguin', minLevel: 36, maxLevel: 37, weight: 6 },
    ],
  },
  {
    id: 'grass-lm-3', zone: 'loop-meadow', x: X + 24.0, z: Z - 63.4, w: 16, d: 8,
    encounters: [
      { speciesId: 'quilthound', minLevel: 36, maxLevel: 37, weight: 20 },
      { speciesId: 'jinglester', minLevel: 36, maxLevel: 37, weight: 20 },
      { speciesId: 'prestiguin', minLevel: 36, maxLevel: 37, weight: 18 },
      { speciesId: 'mastitch', minLevel: 40, maxLevel: 41, weight: 4 },
      { speciesId: 'carousteed', minLevel: 40, maxLevel: 41, weight: 4 },
    ],
  },
];

const W = -Math.PI / 2;
const E = Math.PI / 2;

export const PARK_NPCS: NpcDefinition[] = [
  // ---- the crooked mirror
  {
    id: MIRROR_OUT, name: 'Usher Smudge', role: 'villager', zone: 'mistfen-marsh', x: -29.8, z: -92.8, facing: W, folk: 'coon-usher',
    shirtColor: 0xa82a34, hatColor: 0xa82a34, hairColor: 0x7a7670,
    dialogueBefore: ['Tickets, please! ...No ticket? Doesn\'t matter. I haven\'t seen one since I was a kit. I just like saying it.'],
  },
  {
    id: MIRROR_HOME, name: 'Usher Smudge', role: 'villager', zone: 'stubtown', x: X - 3.8, z: Z + 45.0, facing: E, folk: 'coon-usher',
    shirtColor: 0xa82a34, hatColor: 0xa82a34, hairColor: 0x7a7670,
    dialogueBefore: ['Exit this way! Please take all your belongings with you. If you forget something, it is ours. That is not a rule, that is just what happens.'],
  },
  // ---- Stubtown, the town of the raccoons
  {
    id: 'park-medic', name: 'Healer Nutmeg', role: 'nurse', zone: 'stubtown', x: X - 14.6, z: Z + 17.2, facing: E, folk: 'coon-healer',
    shirtColor: 0xa7e8bd, hatColor: 0xffffff, hairColor: 0x8a847a,
    dialogueBefore: ['Dizzy? Sit down. Seasick? Sit down. Popcorn up your nose? Sit down and tell me how, I am collecting those.'],
  },
  {
    id: 'park-trader', name: 'Trader Fingers', role: 'merchant', zone: 'stubtown', x: X + 14.6, z: Z + 17.2, facing: W, folk: 'coon-trader',
    shirtColor: 0x3a6a4a, hatColor: 0x6a4a2a, hairColor: 0x6a665e,
    dialogueBefore: ['Finest goods, all of them found! Where? In pockets. Whose? Look, a bird!'],
  },
  {
    id: 'old-stub', name: 'Old Stub', role: 'villager', zone: 'stubtown', x: X - 14.4, z: Z + 32.8, facing: E, folk: 'coon-elder',
    shirtColor: 0x34569c, hatColor: 0x20304a, hairColor: 0xb8b4ac,
    dialogueBefore: [
      'I tore the last ticket myself. Forty years ago, on a Sunday. The lady said: we shall come again next week. So we have kept everything running. You do not want people to come and find it closed.',
      'North, through the big mouth, lies the Midway. Behind it is Loop Meadow, and at the very end the Big Top. They are in the middle of the show. They have been for a while.',
    ],
  },
  {
    id: 'popcorn-butters', name: 'Popcorn Maker Butters', role: 'villager', zone: 'stubtown', x: X + 10.4, z: Z + 37.4, facing: W, folk: 'coon-popcorn',
    shirtColor: 0xd8b04a, hatColor: 0xffffff, hairColor: 0x8a7a66,
    dialogueBefore: ['Sweet or salty? We only have both. The two sacks fell over in the year of the big storm, and I have been a genius ever since.'],
  },
  {
    id: 'park-kid-fizz', name: 'Little Fizz', role: 'villager', zone: 'stubtown', x: X - 8.4, z: Z + 20.0, facing: E, folk: 'coon-kid',
    shirtColor: 0x3a9ac0, hairColor: 0x8a847a,
    dialogueBefore: ['I have been round four thousand times today! The green horse is the fastest. It always comes in right behind the yellow one!'],
  },
  {
    id: 'carousel-keeper-cosmo', name: 'Carousel Keeper Cosmo', role: 'villager', zone: 'stubtown', x: X + 8.4, z: Z + 21.0, facing: W, folk: 'coon-mechanic',
    shirtColor: 0x8a4a2a, hatColor: 0x4a4a52, hairColor: 0x7a746a,
    dialogueBefore: ['Hear that? Tick, tick, tock. There should only be ticks. Somewhere in there is a tock, and I shall find it. I have only been looking for eleven years.'],
  },
  {
    id: 'sweeper-juniper', name: 'Sweeper Juniper', role: 'villager', zone: 'loop-meadow', x: X + 5.2, z: Z - 55.0, facing: W, folk: 'coon-sweeper',
    shirtColor: 0x5a7a3a, hatColor: 0x8a7a4a, hairColor: 0x9a9084,
    dialogueBefore: ['What falls out of the coaster, I sweep up. Hats, mostly. Teeth, twice. And once a whole gentleman. He was very polite about it.'],
  },
  // ---- Magnus, the rival of the park: a magician in a hat that is much too big, and nothing ever works
  {
    id: 'magnus-midway', name: 'Magnus the Nearly Magnificent', role: 'trainer', zone: 'the-midway', x: X + 2.6, z: Z - 2.0, facing: W, sightRange: 4.5,
    shirtColor: 0x4a2a6a, hatColor: 0x1c1a24, hairColor: 0x3a2418,
    dialogueBefore: ['Ladies and gentlemen! And you! I am Magnus the Magnificent! Well, nearly. From this empty hat I shall now pull... a boot. That is not my boot.', 'Do not laugh! A real magician never lets them laugh. Quick, a battle, before anybody asks about the boot!'],
    dialogueAfter: ['And now I vanish! ...You can still see me? With my eyes shut I can\'t see anything at all. It must be you.'],
    party: [{ speciesId: 'wandwaddle', level: 37 }, { speciesId: 'springjack', level: 37 }, { speciesId: 'patchund', level: 38 }],
    rewardCoins: 3600, scaleToPlayer: 1,
  },
  {
    id: 'magnus-meadow', name: 'Magnus the Nearly Magnificent', role: 'trainer', zone: 'loop-meadow', x: X + 2.6, z: Z - 45.0, facing: W, sightRange: 4.5,
    shirtColor: 0x4a2a6a, hatColor: 0x1c1a24, hairColor: 0x3a2418, requiresDefeated: 'magnus-midway',
    dialogueBefore: ['I practised all night. Now I can do the one with the knot. Look: a knot! And one, two, three... it is still a knot. And my thumb is in it.', 'My grandfather was the Great Magnus. Nobody ever laughed at him. If they laugh at me, I shall have to give the hat back. So: serious faces! Draw!'],
    dialogueAfter: ['You did laugh. Just now, about the thumb. But it did not hurt at all. It was more like... clapping. With your mouth.'],
    party: [{ speciesId: 'rockolt', level: 40 }, { speciesId: 'jinglester', level: 40 }, { speciesId: 'quilthound', level: 41 }, { speciesId: 'prestiguin', level: 41 }],
    rewardCoins: 4200, scaleToPlayer: 2,
  },
  {
    id: 'magnus-ring', name: 'Magnus the Nearly Magnificent', role: 'trainer', zone: 'big-top', x: X + 3.2, z: Z - 81.4, facing: W, sightRange: 4.5,
    shirtColor: 0x4a2a6a, hatColor: 0x1c1a24, hairColor: 0x3a2418, requiresDefeated: 'magnus-meadow',
    dialogueBefore: ['I wrote to my grandfather. Do you know what he wrote back? That in sixty years he never once got the rabbit out. It was a boot every time. He just bowed, and everybody thought that it was meant to be a boot!', 'So today I shall not say what is coming out of the hat. I do not know it either! Come on, let us find out together!'],
    dialogueAfter: ['Did you see that? A bunch of flowers! A real one! I was looking for my handkerchief!', 'I am going to stay Nearly Magnificent. The nearly is the best part. Go in, she is waiting for somebody to clap. And you can keep the boot.'],
    party: [{ speciesId: 'gallopole', level: 44 }, { speciesId: 'harlecoil', level: 45 }, { speciesId: 'mastitch', level: 45 }, { speciesId: 'illusquin', level: 46 }],
    rewardCoins: 5000, scaleToPlayer: 3,
  },
  // ---- trainers of the Midway, the meadow and the ring
  {
    id: 'ring-tosser-greta', name: 'Ring Tosser Greta', role: 'trainer', zone: 'the-midway', x: X - 10.6, z: Z - 8.8, facing: 0, sightRange: 5,
    shirtColor: 0xc2342e, hatColor: 0xf0e4c8, hairColor: 0xc89a4a,
    dialogueBefore: ['Three rings, one bottle, first prize a spoon! I have been throwing since breakfast, and it was breakfast the day before yesterday. Out of the way. Or stand there and hold up a finger!'],
    dialogueAfter: ['Missed. But I hit the duck stall across the way, the drainpipe and a raccoon. He has kept the ring. It suits him.'],
    party: [{ speciesId: 'stitchpup', level: 29 }, { speciesId: 'springjack', level: 37 }, { speciesId: 'quilthound', level: 39 }],
    rewardCoins: 2800, scaleToPlayer: 1,
  },
  {
    id: 'mighty-morris', name: 'The Mighty Morris', role: 'trainer', zone: 'the-midway', x: X - 18.6, z: Z - 10.0, facing: 0, sightRange: 5, folk: 'coon-strongman',
    shirtColor: 0xa82a34, hatColor: 0x20202a, hairColor: 0x6a665e,
    dialogueBefore: ['I am the Mighty Morris! I can lift a horse! With both hands, and if somebody asks the horse first! Every morning I hit the bell. Then I say sorry to the bell.'],
    dialogueAfter: ['Beaten! By somebody without a moustache! Would you hold mine for a moment? I need to think.'],
    party: [{ speciesId: 'whinnikin', level: 29 }, { speciesId: 'rockolt', level: 37 }, { speciesId: 'gallopole', level: 39 }],
    rewardCoins: 2900, scaleToPlayer: 1,
  },
  {
    id: 'floss-spinner-mirek', name: 'Candyfloss Spinner Mirek', role: 'trainer', zone: 'loop-meadow', x: X + 10.0, z: Z - 47.6, facing: 0, sightRange: 5,
    shirtColor: 0xd8628a, hatColor: 0xffffff, hairColor: 0x4a3424,
    dialogueBefore: ['Careful, do not come any closer! Or do. It is too late anyway, you are stuck. That happens to everybody here. Last week I had four customers on one stick.'],
    dialogueAfter: ['Look what you did, my hair is pink. It was pink before? Nobody ever tells me anything.'],
    party: [{ speciesId: 'boinglet', level: 30 }, { speciesId: 'wandwaddle', level: 38 }, { speciesId: 'jinglester', level: 40 }],
    rewardCoins: 3000, scaleToPlayer: 1,
  },
  {
    id: 'coaster-tester-rudi', name: 'Coaster Tester Rudi', role: 'trainer', zone: 'loop-meadow', x: X - 36.8, z: Z - 53.0, facing: E, sightRange: 5,
    shirtColor: 0xe0a030, hatColor: 0x3a4a5a, hairColor: 0xa8502a,
    dialogueBefore: ['Nine hundred and four rides! I test whether it holds. So far it has held. My hair has stayed up like this since number sixty. WHAT? You have to speak up, I am still in the loop!'],
    dialogueAfter: ['Ooh. My stomach has just come down. That was better than the big drop! I shall write: battle, ten out of ten, no seat belt.'],
    party: [{ speciesId: 'rockolt', level: 38 }, { speciesId: 'springjack', level: 38 }, { speciesId: 'gallopole', level: 40 }],
    rewardCoins: 3200, scaleToPlayer: 1,
  },
  {
    id: 'stilt-walker-lena', name: 'Stilt Walker Lena', role: 'trainer', zone: 'loop-meadow', x: X + 35.6, z: Z - 53.0, facing: W, sightRange: 5,
    shirtColor: 0x2f8f7f, hatColor: 0xd8a83a, hairColor: 0x2a1e1a,
    dialogueBefore: ['On working days I am three and a half metres tall. Today the stilts are at the carpenter\'s, and I am only this. Everything is so close down here! Hello, grass!'],
    dialogueAfter: ['From up there I would have seen that coming. From down here I have seen something else: you have got a hole in your left shoe.'],
    party: [{ speciesId: 'patchund', level: 39 }, { speciesId: 'wandwaddle', level: 39 }, { speciesId: 'prestiguin', level: 41 }],
    rewardCoins: 3300, scaleToPlayer: 1,
  },
  {
    id: 'madame-velvet', name: 'Madame Velvet', role: 'trainer', zone: 'loop-meadow', x: X - 22.4, z: Z - 62.0, facing: E, sightRange: 5, folk: 'coon-fortune',
    shirtColor: 0x5a2a6a, hatColor: 0xd8a83a, hairColor: 0x4a4440,
    dialogueBefore: ['Come closer. I see... I see a battle. With me. In about four seconds. Three. Two. You see? I am never wrong!'],
    dialogueAfter: ['I saw that I would lose, too. I did not want to say it, it would have spoilt the mood. That will be one biscuit. I also see that you have a biscuit.'],
    party: [{ speciesId: 'jinglester', level: 43 }, { speciesId: 'prestiguin', level: 43 }, { speciesId: 'mastitch', level: 45 }],
    rewardCoins: 3900, scaleToPlayer: 1,
  },
  {
    id: 'warden-ottoline', name: 'Warden Ottoline', role: 'gym-leader', zone: 'big-top', x: X, z: Z - 101.6, facing: 0, folk: 'coon-warden',
    shirtColor: 0xb8222c, hatColor: 0x18161e, hairColor: 0x8a847a,
    dialogueBefore: [
      'Psst! Sit down, the show is still on! ...Oh. Oh my whiskers. You are a visitor. A real one. With shoes. Forgive me, I had a sentence ready for this, and it is forty years old now.',
      'Welcome to the Big Top! I am Ottoline. When they all went home, nobody clapped at the end. And a show without clapping has not finished, that is the law of the ring. So we have just carried on. Come in, into the light. You are the last act!',
    ],
    dialogueAfter: ['...You clapped. For my team. In the middle of the fight, with your hands full. Did you hear that, everybody? Somebody CLAPPED!', 'The Carousel Crest is yours. It comes round again to whoever waits for it. And now I shall say the sentence. Ahem. Ladies and gentlemen: that was that. We start again at eight.'],
    party: [
      { speciesId: 'mastitch', level: 46 },
      { speciesId: 'carousteed', level: 46 },
      { speciesId: 'illusquin', level: 47 },
      { speciesId: 'motleyrex', level: 48 },
      { speciesId: 'merrygrand', level: 50 },
    ],
    rewardCoins: 9500, badgeReward: 'Carousel Crest', scaleToPlayer: 3,
  },
];

export const PARK_SIGNS: SignDefinition[] = [
  { id: 'sign-stubtown', x: X - 6.2, z: Z + 41.0, title: 'STUBTOWN', lines: ['STUBTOWN — Town of the old park Merrymoor. Open every day from eight, until somebody says stop.', 'North: the Midway. Further on: Loop Meadow and the Big Top.'] },
  { id: 'sign-midway', x: X - 6.0, z: Z - 10.0, title: 'THE MIDWAY', lines: ['THE MIDWAY — West: the flying chairs. East: the big wheel. Spoons may be exchanged for other spoons.'] },
  { id: 'sign-meadow', x: X - 6.2, z: Z - 41.6, title: 'LOOP MEADOW', lines: ['LOOP MEADOW — You must be THIS tall for the coaster. (The line has been moved down several times, with a claw.)'] },
  { id: 'sign-ring', x: X + 6.0, z: Z - 68.2, title: 'THE BIG TOP', lines: ['THE BIG TOP — Warden: Ottoline, ringmistress. The show is on. Please clap at the end, if there is one.', 'Recommended team level: 45 and up.'] },
  { id: 'sign-carousel', x: X + 6.4, z: Z + 32.2, title: 'THE CAROUSEL', lines: ['THE CAROUSEL — Twenty-one horses. The green one is said to be the fastest.'] },
  { id: 'sign-wheel', x: X + 22.0, z: Z - 28.4, title: 'THE BIG WHEEL', lines: ['THE BIG WHEEL — Once up and once down again. That is the whole idea, and it is a very good one.'] },
  { id: 'sign-coaster', x: X - 39.8, z: Z - 57.8, title: 'THE COASTER', lines: ['THE COASTER — Hold on to your hat. Whoever finds a hat: Sweeper Juniper already has forty of them.'] },
];
/** The signs where one can get on. */
export const RIDE_SIGNS: Readonly<Record<string, 'coaster' | 'wheel' | 'carousel'>> = { 'sign-carousel': 'carousel', 'sign-wheel': 'wheel', 'sign-coaster': 'coaster' };

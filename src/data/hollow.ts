import type { GrassPatchDefinition, NpcDefinition, Rect2D, SignDefinition, ZoneBounds } from '../types/game';

/*
 * Umber Hollow: great caves under the valley where mushrooms grow as tall as trees, reached with Digger Dibble's
 * bucket lift under a molehill in Willowbrook, once the Crater Crest is held. South to north: Diggleby, the village
 * of the moles, round the mushroom they call Old Umbrella; Toadstool Wood, with the morels to the west and the
 * puffballs to the east; Stillmere, a lake that has never felt a breath of wind, crossed on a walk of planks; and
 * the Hall of the Ring. It lies at z < -1750, south of Mount Mumble, away from everything else. Everything is under
 * one roof of rock with a few holes in it, where day and night look in.
 * Plain data: everything that has to know the shape of the caves reads it from here.
 */

/** Middle of the way through the caves; the whole region is laid out round it. */
export const HOLLOW = { x: 0, z: -2000 };
const X = HOLLOW.x;
const Z = HOLLOW.z;

export function isInHollow(z: number): boolean {
  return z < -1750 && z > -2250;
}

export const LIFT_OUT = 'digger-dibble';
export const LIFT_HOME = 'digger-dibble-diggleby';
/** Where the lift lets the player out, in Diggleby and back in Willowbrook. */
export const HOLLOW_ARRIVAL = { x: X, z: Z + 41.4, facing: Math.PI };
export const MOLEHILL_LANDING = { x: -16.4, z: 11.4, facing: Math.PI / 2 };
/** The molehill with the round door in Willowbrook (it opens to the east), and the foot of the shaft in Diggleby. */
export const MOLEHILL = { x: -20.4, z: 12.0, turn: Math.PI / 2 };
export const LIFT_SHAFT = { x: X, z: Z + 46.2 };

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
const box = (x0: number, x1: number, z0: number, z1: number): Box => ({ minX: X + x0, maxX: X + x1, minZ: Z + z0, maxZ: Z + z1 });
/** The floor of the caves, where people walk. */
export const HOLLOW_LAND = {
  village: box(-24, 24, 9, 41),
  landing: box(-9, 9, 40.6, 44.8),
  pass: box(-4, 4, -3, 9.4),
  wood: box(-23, 23, -32, -2.6),
  morels: box(-46, -22.6, -29, -7),
  puffballs: box(22.6, 45, -27, -5),
  gap: box(-4, 4, -41, -31.6),
  shore: box(-32, 32, -50, -40.6),
  islet: box(-9, 9, -72, -58),
  farshore: box(-12, 12, -88, -81),
  throat: box(-4, 4, -97.4, -87.6),
  hall: box(-13.5, 13.5, -120, -99.6),
  hallSouth: box(-9, 9, -100, -97),
  hallNorth: box(-9, 9, -123, -119.6),
};
/** Walks of planks over the lake, and the jetty of the boatman. */
export const HOLLOW_BRIDGES: readonly Rect2D[] = [
  { x: X, z: Z - 54, w: 3.4, d: 9 },
  { x: X, z: Z - 76.5, w: 3.4, d: 10 },
  { x: X - 25.6, z: Z - 53.4, w: 2.6, d: 7.6 },
];
/** Everywhere people can walk. */
export const HOLLOW_WALKABLE: readonly Box[] = [
  ...Object.values(HOLLOW_LAND),
  ...HOLLOW_BRIDGES.map((b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 })),
];
/** The lake: middle and half size of the oval it fills, as far as no land lies in it. */
export const STILLMERE = { x: X, z: Z - 65.5, rx: 47, rz: 19 };
/** Holes in the roof where the sky looks in: x, z, radius. */
export const SKYLIGHTS: readonly (readonly [number, number, number])[] = [
  [X, Z + 34.4, 3.6], [X + 34, Z - 14.6, 3.8], [X - 15.5, Z - 64, 4.6], [X, Z - 109, 4.4],
];

export interface HollowHouse extends Rect2D { h: number; paint: number; door: 'west' | 'east'; kind: 'healer' | 'shop' | 'kitchen' | 'home' }
export const HOLLOW_HOUSES: readonly HollowHouse[] = [
  { x: X - 19.4, z: Z + 17.6, w: 8, d: 9, h: 4.8, paint: 0x3f9e8a, door: 'east', kind: 'healer' },
  { x: X + 19.4, z: Z + 17.6, w: 8, d: 9, h: 4.8, paint: 0xc8542c, door: 'west', kind: 'shop' },
  { x: X + 19.4, z: Z + 32.4, w: 8, d: 9, h: 5.0, paint: 0xd89a2c, door: 'west', kind: 'kitchen' },
  { x: X - 19.4, z: Z + 32.4, w: 8, d: 9, h: 5.0, paint: 0x5a6aa8, door: 'east', kind: 'home' },
];
/** Old Umbrella, the mushroom in the middle of the village: radius of the foot, height, radius of the cap. */
export const OLD_UMBRELLA = { x: X, z: Z + 22.6, r: 1.7, h: 10.5, cap: 6.8 };
/** Beds where the village grows its supper. */
export const MUSHROOM_BEDS: readonly Rect2D[] = [{ x: X - 10.2, z: Z + 37.8, w: 5.4, d: 1.5 }, { x: X - 10.2, z: Z + 34.4, w: 5.4, d: 1.5 }];
/** The soup pot of Diggleby, big enough for everybody. */
export const SOUP_POT = { x: X + 10.8, z: Z + 36.6, r: 1.25 };
/** An old ore cart on a piece of rail, full of turnips. */
export const ORE_CART: Rect2D = { x: X + 9.8, z: Z + 11.6, w: 3.0, d: 1.5 };

export type GiantKind = 'fly' | 'bell' | 'bolete' | 'morel' | 'puff' | 'lantern';
export interface Giant { x: number; z: number; /** Radius of the foot. */ r: number; h: number; kind: GiantKind }
const giant = (x: number, z: number, r: number, h: number, kind: GiantKind): Giant => ({ x: X + x, z: Z + z, r, h, kind });
/** Mushrooms as tall as trees that people walk round. */
export const GIANTS: readonly Giant[] = [
  giant(-7.0, -7.4, 0.85, 8.6, 'fly'), giant(8.4, -9.4, 1.15, 11.6, 'fly'), giant(-19.4, -21.6, 1.05, 10.6, 'bell'), giant(5.6, -25.4, 0.95, 9.2, 'bolete'), giant(-6.6, -28.6, 0.75, 7.2, 'bell'),
  giant(20.0, -7.4, 0.95, 8.2, 'bolete'), giant(19.6, -28.4, 1.1, 10.2, 'fly'), giant(-12.4, -25.6, 0.7, 7.0, 'lantern'),
  giant(-27.4, -10.0, 1.2, 6.2, 'morel'), giant(-43.2, -10.6, 1.35, 7.4, 'morel'), giant(-43.6, -25.8, 1.1, 5.6, 'morel'), giant(-28.0, -26.4, 0.95, 4.8, 'morel'),
  giant(26.6, -23.6, 1.5, 2.5, 'puff'), giant(42.2, -23.2, 1.9, 3.2, 'puff'), giant(42.6, -8.4, 1.4, 2.3, 'puff'), giant(29.4, -7.6, 0.8, 7.6, 'lantern'),
  giant(-29.6, -42.6, 0.9, 7.8, 'bell'), giant(29.4, -43.0, 0.85, 7.2, 'bell'), giant(6.6, -61.2, 1.0, 9.4, 'lantern'), giant(-10.4, -86.4, 0.7, 6.4, 'bell'), giant(10.4, -86.0, 0.75, 6.8, 'fly'),
];
/** The ring of the hall: middle of the floor, radius of the ring, and the mushrooms that stand in it. */
export const RING = { x: X, z: Z - 109, r: 11.4 };
export const RING_CAPS: readonly Giant[] = Array.from({ length: 14 }, (_, i) => (i + 0.5) / 14 * Math.PI * 2)
  .map((a, i): Giant => ({ x: RING.x + Math.sin(a) * RING.r, z: RING.z + Math.cos(a) * RING.r, r: 0.55, h: 5.2 + (i % 3) * 0.7, kind: i % 2 ? 'fly' : 'lantern' }));
/** The Warden's armchair with its shelf of books, beside the place where Barnaby stands. */
export const ARMCHAIR: Rect2D = { x: X + 4.6, z: Z - 120.4, w: 2.0, d: 1.8 };

/** Crooks of iron with a mushroom in a glass: [x, z]. */
export const HOLLOW_LAMPS: readonly (readonly [number, number])[] = [
  [X - 4.6, Z + 40.6], [X + 4.6, Z + 40.6], [X - 13.4, Z + 27.0], [X + 13.4, Z + 27.0], [X - 13.4, Z + 11.6], [X + 14.0, Z + 11.0], [X - 6.0, Z + 31.4], [X + 6.0, Z + 31.4],
  [X - 3.6, Z + 6.0], [X + 3.6, Z + 0.4], [X - 3.4, Z - 13.6], [X + 3.4, Z - 20.4], [X - 23.4, Z - 13.0], [X + 24.0, Z - 13.0],
  [X - 3.6, Z - 35.4], [X + 3.6, Z - 39.6], [X - 11.6, Z - 41.8], [X + 11.6, Z - 41.8], [X - 23.6, Z - 49.4], [X - 2.4, Z - 49.4], [X + 2.4, Z - 58.8], [X - 2.4, Z - 71.4], [X + 2.6, Z - 81.6],
  [X - 3.6, Z - 91.0], [X + 3.6, Z - 95.4],
];

const collide = ({ x, z, w, d }: Rect2D): Rect2D => ({ x, z, w, d });
const foot = ({ x, z, r, kind }: Giant): Rect2D => { const q = r * (kind === 'puff' ? 1.7 : kind === 'morel' ? 2.0 : 1.75); return { x, z, w: q, d: q }; };
export const HOLLOW_COLLIDERS: readonly Rect2D[] = [
  ...HOLLOW_HOUSES.map(collide),
  { x: OLD_UMBRELLA.x, z: OLD_UMBRELLA.z, w: OLD_UMBRELLA.r * 1.9, d: OLD_UMBRELLA.r * 1.9 },
  ...MUSHROOM_BEDS,
  { x: SOUP_POT.x, z: SOUP_POT.z, w: SOUP_POT.r * 2, d: SOUP_POT.r * 2 },
  ORE_CART,
  { x: LIFT_SHAFT.x, z: LIFT_SHAFT.z - 1.0, w: 5.4, d: 1.6 },
  ...GIANTS.map(foot),
  ...RING_CAPS.map(foot),
  ARMCHAIR,
  ...HOLLOW_LAMPS.map(([x, z]) => ({ x, z, w: 0.5, d: 0.5 })),
];

export const HOLLOW_ZONES: ZoneBounds[] = [
  { id: 'diggleby', name: 'Diggleby', subtitle: 'Please Mind Your Head', music: 'town', minX: X - 60, maxX: X + 60, minZ: Z + 3.5, maxZ: Z + 60 },
  { id: 'toadstool-wood', name: 'Toadstool Wood', subtitle: 'Where Umbrellas Grow by Themselves', music: 'route', minX: X - 60, maxX: X + 60, minZ: Z - 37, maxZ: Z + 3.5 },
  { id: 'stillmere', name: 'Stillmere', subtitle: 'A Lake without a Breath of Wind', music: 'route', minX: X - 60, maxX: X + 60, minZ: Z - 90, maxZ: Z - 37 },
  { id: 'ring-hall', name: 'Hall of the Ring', subtitle: 'Parlour of the Mole Warden', music: 'route', minX: X - 40, maxX: X + 40, minZ: Z - 130, maxZ: Z - 90 },
];

export const HOLLOW_PATCHES: GrassPatchDefinition[] = [
  {
    id: 'grass-tw-1', zone: 'toadstool-wood', x: X + 13.6, z: Z - 18.4, w: 11, d: 8.6,
    encounters: [
      { speciesId: 'pincap', minLevel: 28, maxLevel: 29, weight: 34 },
      { speciesId: 'sporquill', minLevel: 32, maxLevel: 33, weight: 24 },
      { speciesId: 'badgit', minLevel: 28, maxLevel: 29, weight: 16 },
    ],
  },
  {
    id: 'grass-tw-2', zone: 'toadstool-wood', x: X - 13.6, z: Z - 13.4, w: 11, d: 8.6,
    encounters: [
      { speciesId: 'pincap', minLevel: 28, maxLevel: 29, weight: 28 },
      { speciesId: 'lampin', minLevel: 28, maxLevel: 29, weight: 26 },
      { speciesId: 'sporquill', minLevel: 32, maxLevel: 33, weight: 16 },
      { speciesId: 'toadbristle', minLevel: 36, maxLevel: 37, weight: 5 },
    ],
  },
  {
    id: 'grass-tw-3', zone: 'toadstool-wood', x: X - 35.6, z: Z - 18.2, w: 13, d: 10,
    encounters: [
      { speciesId: 'badgit', minLevel: 28, maxLevel: 29, weight: 30 },
      { speciesId: 'stripick', minLevel: 32, maxLevel: 33, weight: 26 },
      { speciesId: 'sporquill', minLevel: 32, maxLevel: 33, weight: 14 },
      { speciesId: 'lodestripe', minLevel: 36, maxLevel: 37, weight: 6 },
    ],
  },
  {
    id: 'grass-tw-4', zone: 'toadstool-wood', x: X + 34.4, z: Z - 15.4, w: 12, d: 9.6,
    encounters: [
      { speciesId: 'lampin', minLevel: 28, maxLevel: 29, weight: 30 },
      { speciesId: 'glimlop', minLevel: 32, maxLevel: 33, weight: 26 },
      { speciesId: 'stripick', minLevel: 32, maxLevel: 33, weight: 14 },
      { speciesId: 'lanterlop', minLevel: 36, maxLevel: 37, weight: 6 },
    ],
  },
  {
    id: 'grass-sm-1', zone: 'stillmere', x: X - 17.4, z: Z - 45.4, w: 10, d: 6.4,
    encounters: [
      { speciesId: 'plipus', minLevel: 28, maxLevel: 29, weight: 34 },
      { speciesId: 'paddlepus', minLevel: 32, maxLevel: 33, weight: 24 },
      { speciesId: 'glimlop', minLevel: 32, maxLevel: 33, weight: 14 },
    ],
  },
  {
    id: 'grass-sm-2', zone: 'stillmere', x: X + 19.4, z: Z - 45.4, w: 12, d: 6.4,
    encounters: [
      { speciesId: 'plipus', minLevel: 28, maxLevel: 29, weight: 26 },
      { speciesId: 'paddlepus', minLevel: 32, maxLevel: 33, weight: 26 },
      { speciesId: 'plashypus', minLevel: 36, maxLevel: 37, weight: 8 },
      { speciesId: 'toadbristle', minLevel: 36, maxLevel: 37, weight: 5 },
    ],
  },
  {
    id: 'grass-sm-3', zone: 'stillmere', x: X - 5.2, z: Z - 65.4, w: 6, d: 9,
    encounters: [
      { speciesId: 'plashypus', minLevel: 36, maxLevel: 37, weight: 22 },
      { speciesId: 'lanterlop', minLevel: 36, maxLevel: 37, weight: 20 },
      { speciesId: 'lodestripe', minLevel: 36, maxLevel: 37, weight: 16 },
      { speciesId: 'fathompus', minLevel: 40, maxLevel: 41, weight: 4 },
      { speciesId: 'beaconhare', minLevel: 40, maxLevel: 41, weight: 4 },
    ],
  },
];

const W = -Math.PI / 2;
const E = Math.PI / 2;

export const HOLLOW_NPCS: NpcDefinition[] = [
  // ---- the bucket lift
  {
    id: LIFT_OUT, name: 'Digger Dibble', role: 'villager', zone: 'starter-town', x: -16.8, z: 10.0, facing: E, folk: 'mole-digger',
    shirtColor: 0xd8a03a, hairColor: 0x3a3230,
    dialogueBefore: ['Good day! Or is it night? I never know, up here. Sorry about the lawn. I was aiming for the lake.'],
  },
  {
    id: LIFT_HOME, name: 'Digger Dibble', role: 'villager', zone: 'diggleby', x: X + 3.4, z: Z + 42.4, facing: W, folk: 'mole-digger',
    shirtColor: 0xd8a03a, hairColor: 0x3a3230,
    dialogueBefore: ['Up again? One bucket, one pull, and mind the turnips.'],
  },
  // ---- Diggleby, the village of the moles
  {
    id: 'hollow-medic', name: 'Healer Nettie', role: 'nurse', zone: 'diggleby', x: X - 14.0, z: Z + 17.6, facing: E, folk: 'mole-healer',
    shirtColor: 0xa7e8bd, hatColor: 0xffffff, hairColor: 0x5a4a44,
    dialogueBefore: ['Paw, please. Other paw. Hmm. I cannot see a thing, but I can hear exactly where it hurts.'],
  },
  {
    id: 'hollow-trader', name: 'Trader Burdock', role: 'merchant', zone: 'diggleby', x: X + 14.0, z: Z + 17.6, facing: W, folk: 'mole-trader',
    shirtColor: 0xc8542c, hatColor: 0x3a2a20, hairColor: 0x4a3a30,
    dialogueBefore: ['Everything here is dug up fresh this morning. Some of it did not want to be.'],
  },
  {
    id: 'grandpa-loam', name: 'Grandpa Loam', role: 'villager', zone: 'diggleby', x: X - 13.6, z: Z + 31.2, facing: E, folk: 'mole-elder',
    shirtColor: 0x5a6aa8, hairColor: 0xb8b0a8,
    dialogueBefore: [
      'So you come from Up There. Is it true that there is no ceiling? None at all? And nobody has done anything about it?',
      'Go north, child. Through Toadstool Wood and over Stillmere. Warden Barnaby sits in the Hall of the Ring, and he has already heard you coming. Since breakfast.',
    ],
  },
  {
    id: 'soup-cook-bramble', name: 'Soup Cook Bramble', role: 'villager', zone: 'diggleby', x: X + 8.4, z: Z + 36.8, facing: W, folk: 'mole-cook',
    shirtColor: 0xf0e2c8, hatColor: 0xffffff, hairColor: 0x4a3a34,
    dialogueBefore: ['Monday, mushroom soup. Tuesday, soup of mushrooms. On Wednesdays we go wild and eat it with a fork.'],
  },
  {
    id: 'lamp-gardener-fern', name: 'Lamp Gardener Fern', role: 'villager', zone: 'diggleby', x: X - 6.6, z: Z + 36.2, facing: W, folk: 'mole-gardener',
    shirtColor: 0x4a7a3c, hatColor: 0xc8b078, hairColor: 0x5a4238,
    dialogueBefore: ['Our lamps are not lit. They are watered. A dry lamp sulks, and then the whole street is dark until Thursday.'],
  },
  {
    id: 'hollow-kid-pip', name: 'Little Pip', role: 'villager', zone: 'diggleby', x: X + 5.2, z: Z + 26.8, facing: W, folk: 'mole-kid',
    shirtColor: 0xd84a2c, hairColor: 0x3a2e2a,
    dialogueBefore: ['Guess what I dug today! A hole! Do you want to see it? You can not. I am standing in front of it.'],
  },
  {
    id: 'boatman-hollis', name: 'Boatman Hollis', role: 'villager', zone: 'stillmere', x: X - 26.6, z: Z - 47.4, facing: E, folk: 'mole-boatman',
    shirtColor: 0x3a6a9a, hatColor: 0x2a3a4a, hairColor: 0x6a5a50,
    dialogueBefore: ['Finest boat on Stillmere. Only boat on Stillmere. It has never been out. I get seasick when I look at it.'],
  },
  // ---- Nico, the rival of the hollow: afraid of the dark, comes anyway, and leaves one lamp behind each time
  {
    id: 'nico-wood', name: 'Nico', role: 'trainer', zone: 'toadstool-wood', x: X + 3.2, z: Z - 8.0, facing: W, sightRange: 4.5,
    shirtColor: 0x2f8a8a, hatColor: 0xe0a03a, hairColor: 0x2a1c14,
    dialogueBefore: ['Halt! Who is there? Oh, only you. I was not frightened. I ALWAYS carry five lamps. One for each... for each hand.', 'Can we have the battle right here? In the bright part? The lightning is so nice and light.'],
    dialogueAfter: ['One lamp went out while we were fighting, and I did not even notice. Strange. Four are plenty. I think.'],
    party: [{ speciesId: 'glimlop', level: 37 }, { speciesId: 'sporquill', level: 37 }, { speciesId: 'stripick', level: 38 }],
    rewardCoins: 3200, scaleToPlayer: 1,
  },
  {
    id: 'nico-lake', name: 'Nico', role: 'trainer', zone: 'stillmere', x: X + 3.6, z: Z - 46.2, facing: W, sightRange: 4.5,
    shirtColor: 0x2f8a8a, hatColor: 0xe0a03a, hairColor: 0x2a1c14, requiresDefeated: 'nico-wood',
    dialogueBefore: ['Pip told me something. In the dark, nothing is there that was not there before. You just have to say hello to it.', 'So I put out two lamps and I said hello. And something said hello back! It was the echo. Still, very polite. Ready?'],
    dialogueAfter: ['Did you see the lake just now? You only see it glow when it is dark. I would never have known.'],
    party: [{ speciesId: 'paddlepus', level: 40 }, { speciesId: 'toadbristle', level: 40 }, { speciesId: 'lodestripe', level: 41 }, { speciesId: 'lanterlop', level: 41 }],
    rewardCoins: 3800, scaleToPlayer: 2,
  },
  {
    id: 'nico-ring', name: 'Nico', role: 'trainer', zone: 'ring-hall', x: X + 3.4, z: Z - 100.6, facing: W, sightRange: 4.5,
    shirtColor: 0x2f8a8a, hatColor: 0xe0a03a, hairColor: 0x2a1c14, requiresDefeated: 'nico-lake',
    dialogueBefore: ['Look. One lamp. This one here. And now watch. ...Click.', 'I am still afraid. A bit. But I am here, and it is dark, and I am still here. So come on! I can see you perfectly well!'],
    dialogueAfter: ['I gave the other lamps to Pip. They need them for reading. I only need one, for when somebody else is afraid.', 'Go on, he is waiting. He does not see much, the Warden. But do not try to sneak. Everybody tries to sneak.'],
    party: [{ speciesId: 'toadbristle', level: 44 }, { speciesId: 'fathompus', level: 45 }, { speciesId: 'delvadger', level: 45 }, { speciesId: 'beaconhare', level: 46 }],
    rewardCoins: 4600, scaleToPlayer: 3,
  },
  // ---- trainers of the wood, the lake and the hall
  {
    id: 'mushroom-picker-wilma', name: 'Mushroom Picker Wilma', role: 'trainer', zone: 'toadstool-wood', x: X - 4.8, z: Z - 18.8, facing: E, sightRange: 5,
    shirtColor: 0x8a5a7a, hatColor: 0xc83a2c, hairColor: 0xd8d4cc,
    dialogueBefore: ['Up in Sunlit Forest I need a basket. Down here I need a saw, a ladder and two strong cousins. Would you hold the basket for a moment?'],
    dialogueAfter: ['Picked clean, me! And I had only come for the small ones.'],
    party: [{ speciesId: 'pincap', level: 29 }, { speciesId: 'sporquill', level: 37 }, { speciesId: 'toadbristle', level: 39 }],
    rewardCoins: 2500, scaleToPlayer: 1,
  },
  {
    id: 'root-carver-alder', name: 'Root Carver Alder', role: 'trainer', zone: 'toadstool-wood', x: X - 32.0, z: Z - 9.6, facing: W, sightRange: 5, folk: 'mole-carver',
    shirtColor: 0x7a5a3a, hatColor: 0x4a3a2a, hairColor: 0x3a3230,
    dialogueBefore: ['Every root that comes through the ceiling belongs to a tree I have never seen. I carve what I think it looks like. Is this right?'],
    dialogueAfter: ['Leaves? On the OUTSIDE? All of them? Then I have to start again from the beginning. How wonderful.'],
    party: [{ speciesId: 'badgit', level: 29 }, { speciesId: 'stripick', level: 37 }, { speciesId: 'lodestripe', level: 39 }],
    rewardCoins: 2600, scaleToPlayer: 1,
  },
  {
    id: 'echo-singer-lina', name: 'Echo Singer Lina', role: 'trainer', zone: 'toadstool-wood', x: X + 38.8, z: Z - 8.0, facing: W, sightRange: 5,
    shirtColor: 0xd86a8a, hairColor: 0x8a3a1c,
    dialogueBefore: ['La! ...La! Do you hear? The cave always sings the second voice. A little late, but it never misses a rehearsal.'],
    dialogueAfter: ['What a finish! ...Finish! See, the cave thinks so as well.'],
    party: [{ speciesId: 'lampin', level: 29 }, { speciesId: 'glimlop', level: 37 }, { speciesId: 'lanterlop', level: 39 }],
    rewardCoins: 2700, scaleToPlayer: 1,
  },
  {
    id: 'drip-counter-edda', name: 'Drip Counter Edda', role: 'trainer', zone: 'stillmere', x: X + 8.6, z: Z - 47.6, facing: E, sightRange: 5,
    shirtColor: 0x4a6a7a, hatColor: 0xd8d0c0, hairColor: 0x7a7470,
    dialogueBefore: ['Four hundred and six thousand and eleven. That stone up there grows by one finger in a thousand years, and I am making sure it does not cheat.'],
    dialogueAfter: ['Oh dear. Was that twelve or thirteen? Never mind. I shall begin again. I am in no hurry, and neither is the stone.'],
    party: [{ speciesId: 'stripick', level: 38 }, { speciesId: 'paddlepus', level: 38 }, { speciesId: 'plashypus', level: 40 }],
    rewardCoins: 2900, scaleToPlayer: 1,
  },
  {
    id: 'cave-swimmer-marlo', name: 'Cave Swimmer Marlo', role: 'trainer', zone: 'stillmere', x: X + 4.8, z: Z - 68.6, facing: W, sightRange: 5,
    shirtColor: 0x2f7ab8, hairColor: 0x1c1410,
    dialogueBefore: ['I swim across every morning. The water is so still, I have to climb in very slowly. Otherwise the lake wakes up and is cross all day.'],
    dialogueAfter: ['Waves! Real waves! You have beaten me so hard that Stillmere has waves. They will talk about this in Diggleby.'],
    party: [{ speciesId: 'paddlepus', level: 39 }, { speciesId: 'glimlop', level: 39 }, { speciesId: 'plashypus', level: 41 }],
    rewardCoins: 3000, scaleToPlayer: 1,
  },
  {
    id: 'ring-keeper-tansy', name: 'Ring Keeper Tansy', role: 'trainer', zone: 'ring-hall', x: X - 6.4, z: Z - 104.4, facing: E, sightRange: 4.5, folk: 'mole-keeper',
    shirtColor: 0x7a3a5a, hatColor: 0xd8a03a, hairColor: 0x4a3a38,
    dialogueBefore: ['Fourteen mushrooms in the ring. I count them every hour, because once there were fifteen, and the fifteenth was a visitor. Are you a visitor?'],
    dialogueAfter: ['A visitor, then. Fourteen it is. Go through, he has put his good scarf on.'],
    party: [{ speciesId: 'lodestripe', level: 43 }, { speciesId: 'plashypus', level: 43 }, { speciesId: 'thornmorel', level: 45 }],
    rewardCoins: 3600, scaleToPlayer: 1,
  },
  {
    id: 'warden-barnaby', name: 'Warden Barnaby', role: 'gym-leader', zone: 'ring-hall', x: X, z: Z - 118.4, facing: 0, folk: 'mole-warden',
    shirtColor: 0x4a5a3a, hatColor: 0x2a2420, hairColor: 0x8a827a,
    dialogueBefore: [
      'Left foot a little heavier than the right. Six orbs, one of them scratched. And you had soup at Bramble\'s. Good evening, my dear. I am Barnaby. Forgive me for not looking at you, it would not help either of us.',
      'They think the dark is where nothing is. But everything that ever grew has started in the dark. Every tree of yours. Come into the ring, and show me what is growing in you.',
    ],
    dialogueAfter: ['There. Did you hear it? The whole ring was humming. It only does that every hundred years, or when somebody makes me laugh.', 'The Truffle Crest is yours. It is the only crest that you can find with your eyes shut. It smells.'],
    party: [
      { speciesId: 'thornmorel', level: 46 },
      { speciesId: 'fathompus', level: 46 },
      { speciesId: 'beaconhare', level: 47 },
      { speciesId: 'motherlode', level: 48 },
      { speciesId: 'myceliarch', level: 50 },
    ],
    rewardCoins: 8600, badgeReward: 'Truffle Crest', scaleToPlayer: 3,
  },
];

export const HOLLOW_SIGNS: SignDefinition[] = [
  { id: 'sign-diggleby', x: X - 6.6, z: Z + 42.0, title: 'DIGGLEBY', lines: ['DIGGLEBY — Founded in the dark. Tall visitors: we are sorry about the doors.', 'North: Toadstool Wood. Further on: Stillmere and the Hall of the Ring.'] },
  { id: 'sign-toadstool', x: X + 4.8, z: Z - 4.2, title: 'TOADSTOOL WOOD', lines: ['TOADSTOOL WOOD — West: the morels. East: the puffballs. Do not lean on the puffballs.'] },
  { id: 'sign-stillmere', x: X - 5.0, z: Z - 42.4, title: 'STILLMERE', lines: ['STILLMERE — No wind. No waves. No shouting. (No shouting... no shouting...)'] },
  { id: 'sign-ring', x: X + 5.6, z: Z - 83.2, title: 'HALL OF THE RING', lines: ['HALL OF THE RING — Warden: Barnaby, Listener of the Deep.', 'Recommended team level: 45 and up. Recommended shoes: quiet ones. He will hear you anyway.'] },
];

import type { GrassPatchDefinition, NpcDefinition, Rect2D, SignDefinition, ZoneBounds } from '../types/game';

/*
 * The Emerald Deep: a rain forest far to the south of everything, reached on foot with Pathfinder Wren along the
 * old root path in Sunlit Forest, once the Pearl Crest is held. South to north: Lianaford, a village on both
 * sides of a ravine; the Emerald Tangle with the falls to the west and Orchid Hollow to the east; a long rope
 * bridge; and the Temple of Roots with its sunken court and its innermost hall. It lies at z < -330, away from
 * the valley, like the desert (x > 300) and the isles (x < -300) do.
 * Plain data: everything that has to know the shape of the jungle reads it from here.
 */

/** Middle of the jungle's road; the whole region is laid out round it. */
export const JUNGLE = { x: 0, z: -500 };
const X = JUNGLE.x;
const Z = JUNGLE.z;

export function isInJungle(z: number): boolean {
  return z < -330 && z > -750;
}

export const PATH_OUT = 'pathfinder-wren';
export const PATH_HOME = 'pathfinder-wren-jungle';
/** Where the root path lets the player out, in the jungle and back in Sunlit Forest. */
export const JUNGLE_ARRIVAL = { x: X, z: Z + 50, facing: Math.PI };
/** Facing the arch: looking the other way, the camera would stand inside it. */
export const FOREST_LANDING = { x: -46.2, z: -48.8, facing: -Math.PI / 2 };
/** The arch of roots in Sunlit Forest: it opens to the east. */
export const FOREST_ARCH = { x: -52.7, z: -48.8, turn: Math.PI / 2 };
export const JUNGLE_ARCH = { x: X, z: Z + 58.6, turn: Math.PI };

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
const box = (x0: number, x1: number, z0: number, z1: number): Box => ({ minX: X + x0, maxX: X + x1, minZ: Z + z0, maxZ: Z + z1 });
/** Solid ground people walk on. */
export const JUNGLE_LAND = {
  path: box(-2.2, 2.2, 44, 57.4),
  south: box(-20, 20, 30, 44.4),
  north: box(-20, 20, 8, 21),
  neck: box(-3, 3, 3.6, 8.4),
  tangle: box(-20, 20, -22, 4),
  ledge: box(-47, -28, -19, 5),
  toHollow: box(19.6, 27, -6.4, -1.6),
  hollow: box(26.6, 47, -17, 9),
  court: box(-19, 19, -60, -34),
  gate: box(-4, 4, -66, -59.6),
  hall: box(-15, 15, -95, -65.6),
};
/** Rope bridges over the ravines: [x, z, width, depth]. Boards level with the ground, the river far below. */
export const JUNGLE_BRIDGES: readonly Rect2D[] = [
  { x: X, z: Z + 25.5, w: 3, d: 10.2 }, // the village's own
  { x: X + 14, z: Z + 25.5, w: 2.6, d: 10.2 },
  { x: X - 24, z: Z - 8, w: 9.2, d: 2.8 }, // to the falls
  { x: X, z: Z - 28, w: 3.2, d: 13 }, // the long one, to the temple
];
/** Everywhere people can walk. */
export const JUNGLE_WALKABLE: readonly Box[] = [
  ...Object.values(JUNGLE_LAND),
  ...JUNGLE_BRIDGES.map((b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 })),
];
/** Middle lines of the ravines, west to east, and how wide each is from the middle. */
export const JUNGLE_RAVINES: readonly { line: readonly (readonly [number, number])[]; half: number }[] = [
  { half: 4.0, line: [[X - 53, Z - 4], [X - 52, Z + 12], [X - 42, Z + 22], [X - 24, Z + 26], [X, Z + 25.5], [X + 20, Z + 25.5], [X + 40, Z + 21], [X + 66, Z + 26], [X + 110, Z + 18]] },
  { half: 5.6, line: [[X - 53, Z - 10], [X - 51, Z - 24], [X - 34, Z - 29], [X, Z - 28], [X + 26, Z - 28], [X + 50, Z - 34], [X + 78, Z - 28], [X + 112, Z - 36]] },
  { half: 3.2, line: [[X - 24, Z + 24], [X - 24, Z - 8], [X - 24.5, Z - 27]] },
];
/** The falls on the west side: x, z, width. */
export const JUNGLE_FALLS: readonly (readonly [number, number, number])[] = [[X - 58, Z - 7, 7.4], [X - 58, Z - 17, 2.2], [X - 58, Z + 3.4, 3.0]];

export interface JungleHouse extends Rect2D { h: number; cloth: number; door: 'south' | 'west' | 'east' }
/** Round houses of woven cane under leaf roofs. */
export const JUNGLE_HOUSES: readonly JungleHouse[] = [
  { x: X - 14, z: Z + 40.4, w: 7, d: 7, h: 2.7, cloth: 0x3f9a6a, door: 'east' }, // healer
  { x: X + 14, z: Z + 40.4, w: 7, d: 7, h: 2.7, cloth: 0xd9872f, door: 'west' }, // trader
  { x: X - 15.4, z: Z + 12.4, w: 6.6, d: 6.6, h: 2.6, cloth: 0xb8455a, door: 'east' },
  { x: X + 15.6, z: Z + 11.8, w: 6.6, d: 6.6, h: 2.8, cloth: 0x7a5aa8, door: 'west' },
];
/** Giant trees that stand where people walk: x, z, radius of the trunk. */
export const JUNGLE_GIANTS: readonly (readonly [number, number, number])[] = [
  [X - 7.6, Z + 14.6, 1.7], [X - 13.6, Z - 3.4, 1.5], [X + 14.6, Z - 15.4, 1.6], [X - 35.4, Z - 14.6, 1.4], [X + 42, Z + 3.6, 1.5],
];
/** The village: a drum stand, a loom, a table with orchids and a fire pit. */
export const DRUM_STAND: Rect2D = { x: X + 7.6, z: Z + 15.4, w: 3.2, d: 1.8 };
export const LOOM: Rect2D = { x: X - 8.6, z: Z + 33.4, w: 2.8, d: 1.2 };
export const JUNGLE_STALL: Rect2D & { cloth: number } = { x: X + 8, z: Z + 34.4, w: 2, d: 3.2, cloth: 0xd9872f };

export const TEMPLE_HALL = { x: X, z: Z - 80.4, r: 7.6 };
/** Pillars of the court: whole ones carry a stone bowl with a fire, broken ones do not. [x, z, whole] */
export const COURT_PILLARS: readonly (readonly [number, number, boolean])[] = [
  [X - 6, Z - 40, true], [X + 6, Z - 40, false], [X - 6, Z - 48, false], [X + 6, Z - 48, true], [X - 6, Z - 56, true], [X + 6, Z - 56, true],
];
export const HALL_PILLARS: readonly (readonly [number, number])[] = ([[-11, -72.4], [11, -72.4], [-12.6, -80.4], [12.6, -80.4], [-11, -88.4], [11, -88.4]] as const).map(([x, z]) => [X + x, Z + z]);
/** Two low fires beside the Warden, so that the end of the hall is not dark at night. */
export const HALL_FIRES: readonly (readonly [number, number])[] = [[X - 4.4, Z - 91.8], [X + 4.4, Z - 91.8]];
/** Stone beasts that watch the way in: x, z, turn. */
export const JUNGLE_STATUES: readonly (readonly [number, number, number])[] = [[X - 5.6, Z - 36.2, 0], [X + 5.6, Z - 36.2, 0], [X - 6.6, Z - 58.2, 0], [X + 6.6, Z - 58.2, 0]];
/** Mossy rocks and blocks that fell from the temple. */
export const JUNGLE_ROCKS: readonly (Rect2D & { h: number })[] = [
  { x: X + 5.4, z: Z - 18.6, w: 2.8, d: 2.4, h: 2.2 },
  { x: X - 30.6, z: Z + 2.4, w: 3, d: 2.6, h: 2.6 },
  { x: X + 30, z: Z - 14.4, w: 3, d: 2.6, h: 2.4 },
  { x: X - 15.6, z: Z - 45.6, w: 2.6, d: 2.2, h: 1.7 },
  { x: X + 16, z: Z - 54.6, w: 2.6, d: 2.4, h: 1.8 },
];
/** Lamp posts: [x, z]. */
export const JUNGLE_LAMPS: readonly (readonly [number, number])[] = [
  [X - 2.2, Z + 48], [X + 2.6, Z + 42], [X - 2.7, Z + 32], [X + 2.7, Z + 19.4], [X - 3.4, Z + 9.6], [X + 12, Z + 32], [X + 3, Z + 1.6],
  [X - 18.6, Z - 5.8], [X - 29.2, Z - 5.8], [X + 18.8, Z - 0.8], [X + 28, Z - 7.2], [X - 2.9, Z - 20.4],
];

const collide = ({ x, z, w, d }: Rect2D): Rect2D => ({ x, z, w, d });
export const JUNGLE_COLLIDERS: readonly Rect2D[] = [
  ...JUNGLE_HOUSES.map(collide),
  ...JUNGLE_GIANTS.map(([x, z, r]) => ({ x, z, w: r * 2.3, d: r * 2.3 })),
  DRUM_STAND,
  LOOM,
  collide(JUNGLE_STALL),
  ...COURT_PILLARS.map(([x, z]) => ({ x, z, w: 1.5, d: 1.5 })),
  ...HALL_PILLARS.map(([x, z]) => ({ x, z, w: 1.7, d: 1.7 })),
  ...HALL_FIRES.map(([x, z]) => ({ x, z, w: 1.5, d: 1.5 })),
  ...JUNGLE_STATUES.map(([x, z]) => ({ x, z, w: 1.8, d: 2.2 })),
  ...JUNGLE_ROCKS.map(collide),
  ...JUNGLE_LAMPS.map(([x, z]) => ({ x, z, w: 0.32, d: 0.32 })),
];

export const JUNGLE_ZONES: ZoneBounds[] = [
  { id: 'lianaford', name: 'Lianaford', subtitle: 'Village of the Rope Bridges', music: 'town', minX: X - 60, maxX: X + 60, minZ: Z + 6, maxZ: Z + 66 },
  { id: 'emerald-tangle', name: 'Emerald Tangle', subtitle: 'Where Every Leaf Is Listening', music: 'route', minX: X - 60, maxX: X + 60, minZ: Z - 28, maxZ: Z + 6 },
  { id: 'root-court', name: 'Temple of Roots', subtitle: 'The Forest Took It Back', music: 'route', minX: X - 40, maxX: X + 40, minZ: Z - 62, maxZ: Z - 28 },
  { id: 'heartwood-hall', name: 'Heartwood Hall', subtitle: 'Court of the Forest Warden', music: 'route', minX: X - 40, maxX: X + 40, minZ: Z - 110, maxZ: Z - 62 },
];

export const JUNGLE_PATCHES: GrassPatchDefinition[] = [
  {
    id: 'grass-et-1', zone: 'emerald-tangle', x: X + 11.4, z: Z - 6.2, w: 10, d: 8,
    encounters: [
      { speciesId: 'nibseed', minLevel: 27, maxLevel: 29, weight: 36 },
      { speciesId: 'swivlet', minLevel: 27, maxLevel: 29, weight: 34 },
      { speciesId: 'podrum', minLevel: 31, maxLevel: 33, weight: 12 },
    ],
  },
  {
    id: 'grass-et-2', zone: 'emerald-tangle', x: X - 10.4, z: Z - 14.4, w: 11, d: 8,
    encounters: [
      { speciesId: 'nibseed', minLevel: 28, maxLevel: 29, weight: 24 },
      { speciesId: 'glidgit', minLevel: 27, maxLevel: 29, weight: 24 },
      { speciesId: 'huelisk', minLevel: 31, maxLevel: 33, weight: 18 },
      { speciesId: 'toxileap', minLevel: 38, maxLevel: 40, weight: 4 },
    ],
  },
  {
    id: 'grass-et-3', zone: 'emerald-tangle', x: X - 40.4, z: Z - 5.4, w: 9, d: 9.6,
    encounters: [
      { speciesId: 'glidgit', minLevel: 28, maxLevel: 29, weight: 26 },
      { speciesId: 'sailynx', minLevel: 31, maxLevel: 33, weight: 26 },
      { speciesId: 'trumpip', minLevel: 28, maxLevel: 29, weight: 18 },
      { speciesId: 'canopard', minLevel: 35, maxLevel: 37, weight: 5 },
    ],
  },
  {
    id: 'grass-et-4', zone: 'emerald-tangle', x: X + 37.4, z: Z - 8.4, w: 10.6, d: 9,
    encounters: [
      { speciesId: 'huelisk', minLevel: 31, maxLevel: 33, weight: 28 },
      { speciesId: 'podrum', minLevel: 31, maxLevel: 33, weight: 26 },
      { speciesId: 'whorlbloom', minLevel: 38, maxLevel: 39, weight: 6 },
      { speciesId: 'chromaleon', minLevel: 35, maxLevel: 37, weight: 5 },
    ],
  },
  {
    id: 'grass-rc-1', zone: 'root-court', x: X - 13.4, z: Z - 53.4, w: 7.6, d: 9,
    encounters: [
      { speciesId: 'trumpip', minLevel: 28, maxLevel: 29, weight: 26 },
      { speciesId: 'elefern', minLevel: 31, maxLevel: 34, weight: 30 },
      { speciesId: 'sailynx', minLevel: 32, maxLevel: 34, weight: 16 },
      { speciesId: 'mossodon', minLevel: 35, maxLevel: 38, weight: 5 },
    ],
  },
  {
    id: 'grass-rc-2', zone: 'root-court', x: X + 13.4, z: Z - 43, w: 8, d: 10,
    encounters: [
      { speciesId: 'elefern', minLevel: 32, maxLevel: 34, weight: 28 },
      { speciesId: 'podrum', minLevel: 32, maxLevel: 34, weight: 22 },
      { speciesId: 'cacaboom', minLevel: 35, maxLevel: 38, weight: 6 },
      { speciesId: 'mossodon', minLevel: 35, maxLevel: 38, weight: 5 },
      { speciesId: 'canopard', minLevel: 36, maxLevel: 38, weight: 5 },
    ],
  },
];

const W = -Math.PI / 2;
const E = Math.PI / 2;

export const JUNGLE_NPCS: NpcDefinition[] = [
  // ---- the root path
  {
    id: PATH_OUT, name: 'Pathfinder Wren', role: 'villager', zone: 'sunlit-forest', x: -48.8, z: -46.3, facing: E,
    shirtColor: 0x4d7a3a, hatColor: 0xb8894a, hairColor: 0x7a3a1c,
    dialogueBefore: ['Under these roots runs a path that is older than the valley. It comes out in the Emerald Deep, where the rain lives.'],
  },
  {
    id: PATH_HOME, name: 'Pathfinder Wren', role: 'villager', zone: 'lianaford', x: X + 1.7, z: Z + 47.4, facing: W,
    shirtColor: 0x4d7a3a, hatColor: 0xb8894a, hairColor: 0x7a3a1c,
    dialogueBefore: ['The path is dry today, more or less. Shall I walk you back to Sunlit Forest?'],
  },
  // ---- Lianaford
  {
    id: 'jungle-medic', name: 'Healer Ama', role: 'nurse', zone: 'lianaford', x: X - 8.6, z: Z + 40.4, facing: E,
    shirtColor: 0xa7e8bd, hatColor: 0xffffff, hairColor: 0x20140f,
    dialogueBefore: ['Every plant out there either cures something or causes it. I know which is which. Sit down.'],
  },
  {
    id: 'jungle-trader', name: 'Trader Quill', role: 'merchant', zone: 'lianaford', x: X + 8.6, z: Z + 40.4, facing: W,
    shirtColor: 0xd9872f, hatColor: 0x5a3a20, hairColor: 0x3a2418,
    dialogueBefore: ['I carried every one of these over the long bridge myself. Prices include trembling knees.'],
  },
  {
    id: 'jungle-elder', name: 'Grandmother Iva', role: 'villager', zone: 'lianaford', x: X - 5.4, z: Z + 36.6, facing: E,
    shirtColor: 0x6a4a8a, hairColor: 0xe4e2de,
    dialogueBefore: [
      'My grandmother told me who built the temple. Her grandmother told her. We all agree that nobody knows.',
      'Go north over the long bridge. Warden Kapok keeps the innermost hall. He speaks slowly. Trees do.',
    ],
  },
  {
    id: 'drum-maker-tobo', name: 'Drum Maker Tobo', role: 'villager', zone: 'lianaford', x: X + 7.6, z: Z + 17.4, facing: 0,
    shirtColor: 0xb8502c, hairColor: 0x14100e,
    dialogueBefore: ['You hear that? Boom, ba-da-boom. That is not me. That is the forest, answering.'],
  },
  {
    id: 'weaver-lio', name: 'Weaver Lio', role: 'villager', zone: 'lianaford', x: X - 8.6, z: Z + 35.2, facing: 0,
    shirtColor: 0x3f8a8a, hairColor: 0x2a1c14,
    dialogueBefore: ['A Swivlet sat on my loom for one afternoon. Now I have a blanket in a colour that has no name.'],
  },
  {
    id: 'orchid-keeper-fenna', name: 'Orchid Keeper Fenna', role: 'villager', zone: 'lianaford', x: X + 10.4, z: Z + 9.8, facing: 0,
    shirtColor: 0xb84a8a, hairColor: 0xc89a5a,
    dialogueBefore: ['Orchids are easy. You only have to do nothing, at exactly the right time.'],
  },
  {
    id: 'bridge-builder-maro', name: 'Bridge Builder Maro', role: 'villager', zone: 'lianaford', x: X + 4.4, z: Z + 31.6, facing: W,
    shirtColor: 0x7a5a34, hatColor: 0xc8a86a, hairColor: 0x20140f,
    dialogueBefore: ['All my bridges sway. If one ever stops swaying, get off it.'],
  },
  {
    id: 'jungle-kid-nim', name: 'Little Nim', role: 'villager', zone: 'lianaford', x: X - 2.2, z: Z + 17.2, facing: E,
    shirtColor: 0xe0b43a, hairColor: 0xa8481c,
    dialogueBefore: ['My sister Juno has discovered eleven places! Mum says nine of them were our garden.'],
  },
  // ---- Juno, the rival of the jungle: a map maker who was always there first
  {
    id: 'juno-trail', name: 'Juno', role: 'trainer', zone: 'emerald-tangle', x: X + 3.4, z: Z - 2.6, facing: W, sightRange: 4.5,
    shirtColor: 0xd8a02c, hairColor: 0xa8481c,
    dialogueBefore: ['Stop! You are standing on Juno Trail. Discovered by me, this morning. It is on my map, look.', 'You are not on my map. Let me find out how to draw you. Battle!'],
    dialogueAfter: ['Hm. I drew you too small. I will need a second sheet of paper. Do not discover anything while I am gone!'],
    party: [{ speciesId: 'huelisk', level: 34 }, { speciesId: 'sailynx', level: 34 }, { speciesId: 'podrum', level: 35 }],
    rewardCoins: 2600, scaleToPlayer: 1,
  },
  {
    id: 'juno-court', name: 'Juno', role: 'trainer', zone: 'root-court', x: X + 1.8, z: Z - 37.4, facing: W, sightRange: 4.5,
    shirtColor: 0xd8a02c, hairColor: 0xa8481c, requiresDefeated: 'juno-trail',
    dialogueBefore: ['First! I was here first! ...Those are your footprints, are they not. In front of mine.', 'All right. Whoever wins gets to name the temple. I already have eleven names.'],
    dialogueAfter: ['It keeps its old name, then. Maybe that is better. Somebody discovered it long before both of us.'],
    party: [{ speciesId: 'sailynx', level: 37 }, { speciesId: 'elefern', level: 37 }, { speciesId: 'chromaleon', level: 38 }, { speciesId: 'cacaboom', level: 38 }],
    rewardCoins: 3200, scaleToPlayer: 2,
  },
  {
    id: 'juno-gate', name: 'Juno', role: 'trainer', zone: 'heartwood-hall', x: X + 2.4, z: Z - 67.6, facing: W, sightRange: 4.5,
    shirtColor: 0xd8a02c, hairColor: 0xa8481c, requiresDefeated: 'juno-court',
    dialogueBefore: ['I tore up my map last night. It only showed where I had been. It never showed who I met there.', 'So this time I am not here to be first. I am here because you are. Ready?'],
    dialogueAfter: ['Best battle I ever had, and I have no idea how to draw it.', 'Kapok is waiting under the great tree. Go on, you first. I mean it!'],
    party: [{ speciesId: 'canopard', level: 41 }, { speciesId: 'mossodon', level: 41 }, { speciesId: 'spectrazor', level: 42 }, { speciesId: 'timbrawl', level: 43 }],
    rewardCoins: 4000, scaleToPlayer: 3,
  },
  // ---- trainers of the tangle, the court and the hall
  {
    id: 'botanist-hale', name: 'Plant Collector Hale', role: 'trainer', zone: 'emerald-tangle', x: X - 4.4, z: Z - 9, facing: E, sightRange: 5,
    shirtColor: 0x5a8a4a, hatColor: 0xd8c89a, hairColor: 0x8a5a2c,
    dialogueBefore: ['Three hundred new plants since breakfast! One of them bit me. Would you hold still while I write that down?'],
    dialogueAfter: ['Note to self: do not challenge anything that arrives on two legs.'],
    party: [{ speciesId: 'nibseed', level: 29 }, { speciesId: 'whorlbloom', level: 38 }, { speciesId: 'podrum', level: 34 }],
    rewardCoins: 2000, scaleToPlayer: 1,
  },
  {
    id: 'climber-oka', name: 'Tree Climber Oka', role: 'trainer', zone: 'emerald-tangle', x: X - 31, z: Z - 11.4, facing: W, sightRange: 5,
    shirtColor: 0xc85a2c, hairColor: 0x14100e,
    dialogueBefore: ['I climbed that rock behind the falls. Twice, because the first time I forgot to look at the view.'],
    dialogueAfter: ['Down I go! At least I know how to land.'],
    party: [{ speciesId: 'glidgit', level: 29 }, { speciesId: 'sailynx', level: 34 }, { speciesId: 'canopard', level: 37 }],
    rewardCoins: 2200, scaleToPlayer: 1,
  },
  {
    id: 'picture-hunter-mila', name: 'Picture Hunter Mila', role: 'trainer', zone: 'emerald-tangle', x: X + 33.4, z: Z + 4.4, facing: W, sightRange: 5,
    shirtColor: 0x4a6a8a, hatColor: 0x8a7a5a, hairColor: 0x2a1c14,
    dialogueBefore: ['I have waited six days for a Chromaleon to walk past. Either none came or all of them did. Hard to say.'],
    dialogueAfter: ['Do you know what is in this picture? Your winning face. The Chromaleon is in it too, somewhere.'],
    party: [{ speciesId: 'huelisk', level: 34 }, { speciesId: 'podrum', level: 34 }, { speciesId: 'chromaleon', level: 37 }],
    rewardCoins: 2300, scaleToPlayer: 1,
  },
  {
    id: 'ruin-reader-renn', name: 'Ruin Reader Renn', role: 'trainer', zone: 'root-court', x: X - 3, z: Z - 44.4, facing: E, sightRange: 5,
    shirtColor: 0x9a8a6a, hatColor: 0x6a5238, hairColor: 0x9a9690,
    dialogueBefore: ['This stone says "beware". This one says "of the". And the third one broke off. I hope it did not matter.'],
    dialogueAfter: ['Found the third stone! It says "steps". Beware of the steps. Well, that is a relief.'],
    party: [{ speciesId: 'elefern', level: 35 }, { speciesId: 'totemarch', level: 38 }, { speciesId: 'mossodon', level: 38 }],
    rewardCoins: 2500, scaleToPlayer: 1,
  },
  {
    id: 'vine-runner-adi', name: 'Vine Runner Adi', role: 'trainer', zone: 'root-court', x: X + 9.4, z: Z - 51.6, facing: W, sightRange: 5,
    shirtColor: 0x3a7a5a, hairColor: 0x20140f,
    dialogueBefore: ['The ground is for people who are not in a hurry. Catch me if you can. No? Then fight me!'],
    dialogueAfter: ['All right, all right. I will walk. For today.'],
    party: [{ speciesId: 'sailynx', level: 36 }, { speciesId: 'chromaleon', level: 38 }, { speciesId: 'canopard', level: 39 }],
    rewardCoins: 2600, scaleToPlayer: 1,
  },
  {
    id: 'hall-keeper-sanna', name: 'Hall Keeper Sanna', role: 'trainer', zone: 'heartwood-hall', x: X - 5.6, z: Z - 71.4, facing: E, sightRange: 4.5,
    shirtColor: 0x2f6a4a, hatColor: 0xc8a13a, hairColor: 0x20140f,
    dialogueBefore: ['Nobody has swept this floor for nine hundred years, and nobody will. Every leaf lies where it wants to. Shall we?'],
    dialogueAfter: ['Not one leaf out of place. You may go to him.'],
    party: [{ speciesId: 'cacaboom', level: 40 }, { speciesId: 'chromaleon', level: 40 }, { speciesId: 'templephant', level: 42 }],
    rewardCoins: 3000, scaleToPlayer: 1,
  },
  {
    id: 'warden-kapok', name: 'Warden Kapok', role: 'gym-leader', zone: 'heartwood-hall', x: X, z: Z - 91, facing: 0,
    shirtColor: 0x3f7a3a, hatColor: 0xc8a13a, hairColor: 0xb8b4a8,
    dialogueBefore: [
      'Welcome. Sit, if you like. I have been standing here since the spring. I am Kapok, Warden of the Forest.',
      'They built this hall to last for ever. The forest only smiled, and sent one seed. Let me show you what one seed can do.',
    ],
    dialogueAfter: ['Ah. You grow quickly, and yet your roots hold. That is rare.', 'Take the Jade Crest. And tell Juno that the blank part of a map is the best part.'],
    party: [
      { speciesId: 'zephard', level: 43 },
      { speciesId: 'spectrazor', level: 43 },
      { speciesId: 'templephant', level: 44 },
      { speciesId: 'timbrawl', level: 45 },
      { speciesId: 'drumarch', level: 47 },
    ],
    rewardCoins: 7000, badgeReward: 'Jade Crest', scaleToPlayer: 3,
  },
];

export const JUNGLE_SIGNS: SignDefinition[] = [
  { id: 'sign-lianaford', x: X + 3.4, z: Z + 45.2, title: 'LIANAFORD', lines: ['LIANAFORD — One at a time on the bridges, please. Elephants count as three.', 'North: the Emerald Tangle. Further on, over the long bridge: the Temple of Roots.'] },
  { id: 'sign-tangle', x: X - 3.6, z: Z + 2.4, title: 'EMERALD TANGLE', lines: ['EMERALD TANGLE — West: the falls, over the swaying bridge. East: Orchid Hollow. If you get lost, the forest is winning.'] },
  { id: 'sign-longbridge', x: X + 3.6, z: Z - 20, title: 'THE LONG BRIDGE', lines: ['THE LONG BRIDGE — Do not look down. If you already have: it is a very nice river.'] },
  { id: 'sign-heartwood', x: X - 9.4, z: Z - 58.4, title: 'HEARTWOOD HALL', lines: ['HEARTWOOD HALL — Warden: Kapok, Keeper of the Forest.', 'Recommended team level: 41 and up.'] },
];

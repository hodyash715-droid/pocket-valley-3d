import type { GrassPatchDefinition, NpcDefinition, Rect2D, SignDefinition, ZoneBounds } from '../types/game';

/*
 * Sunwell: the desert far east of the valley, reached with Nima's caravan from Crossroads Town once the
 * Ember Crest is held. South to north: the oasis town, the Amber Dunes, Echo Canyon to the east, and the
 * Hall of the Sun. It lies far away from the valley (x > 300), like Frostveil Isle does (z > 300).
 * Plain data: everything that has to know the desert's shape reads it from here.
 */

/** Middle of the desert's road; the whole region is laid out round it. */
export const DESERT = { x: 420, z: 0 };
const X = DESERT.x;

export function isInDesert(x: number): boolean {
  return x > 300;
}

export const CARAVAN_OUT = 'caravan-nima';
export const CARAVAN_HOME = 'caravan-nima-oasis';
/** Where the caravan sets the player down, in the desert and back in Crossroads Town. */
export const DESERT_ARRIVAL = { x: X, z: 41, facing: Math.PI };
export const CROSSROADS_STOP = { x: 11.4, z: -58.4, facing: 0 };
/** Nima's wagon in Crossroads Town (a collider of its own in worldLayout). */
export const CARAVAN_CAMP = { x: 15.9, z: -61.6, turn: 0.08 };

/** Walkable land. Everything else is dune, cliff or canyon wall. */
export const DESERT_WALKABLE: readonly { minX: number; maxX: number; minZ: number; maxZ: number }[] = [
  { minX: X - 22, maxX: X + 22, minZ: 14, maxZ: 46 }, // Sunwell Oasis
  { minX: X - 20, maxX: X + 20, minZ: -28, maxZ: 14.4 }, // Amber Dunes
  { minX: X - 44, maxX: X - 19.6, minZ: -20, maxZ: 8 }, // the western dune field
  { minX: X + 19.6, maxX: X + 26.4, minZ: -14, maxZ: -6 }, // the cleft that leads into the canyon
  { minX: X + 26, maxX: X + 50, minZ: -30, maxZ: 6 }, // Echo Canyon
  { minX: X - 6, maxX: X + 6, minZ: -32.4, maxZ: -27.6 }, // the hall's gate
  { minX: X - 16, maxX: X + 16, minZ: -62, maxZ: -32 }, // Hall of the Sun
];

/** The oasis pool. */
export const OASIS: Rect2D = { x: X - 11, z: 31, w: 13, d: 8.4 };

export interface DesertHouse extends Rect2D { h: number; dome: boolean; cloth: number; door: 'south' | 'west' | 'east' }
export const DESERT_HOUSES: readonly DesertHouse[] = [
  { x: X - 14, z: 19.4, w: 7, d: 5.4, h: 3.3, dome: true, cloth: 0xc8503c, door: 'south' }, // healer
  { x: X + 13.5, z: 19.4, w: 7.4, d: 5.4, h: 3.1, dome: false, cloth: 0x2f7f86, door: 'south' }, // trader
  { x: X + 18, z: 30.5, w: 6, d: 7, h: 4.4, dome: true, cloth: 0xd99a35, door: 'west' },
  { x: X + 17.6, z: 41, w: 6.4, d: 6, h: 3.0, dome: false, cloth: 0xb4532f, door: 'west' },
  { x: X - 17.6, z: 42, w: 6.6, d: 5.6, h: 3.4, dome: false, cloth: 0x2f7f86, door: 'east' },
];
/** Market stalls along the road, and the waiting caravan wagon. */
export const DESERT_STALLS: readonly (Rect2D & { cloth: number })[] = [
  { x: X + 7, z: 28.4, w: 3.2, d: 2, cloth: 0xc8503c },
  { x: X + 7, z: 34.4, w: 3.2, d: 2, cloth: 0xd99a35 },
];
export const DESERT_WAGON: Rect2D = { x: X + 7, z: 43, w: 4.6, d: 2.6 };
export const DESERT_HALL = { x: X, z: -46, r: 7.6 };
/** The sun pillars round the arena. */
export const SUN_PILLARS: readonly [number, number][] = ([[-11, -38], [11, -38], [-13, -46], [13, -46], [-11, -54], [11, -54]] as const).map(([x, z]) => [X + x, z]);
/** Rocks and pillars of stone that stand in the open. */
export const DESERT_ROCKS: readonly (Rect2D & { h: number })[] = [
  { x: X + 38, z: -11, w: 4.4, d: 4.4, h: 9 }, // the needle in the middle of the canyon
  { x: X - 31, z: 3.6, w: 3.6, d: 3, h: 3.4 },
  { x: X + 14.4, z: -22.5, w: 4, d: 3.4, h: 3.8 },
];
/** Lamp posts: [x, z]. */
export const DESERT_LAMPS: readonly [number, number][] = [
  [X - 3, 38], [X + 3, 24], [X - 3, 15.6], [X + 3, 2], [X - 3, -10], [X + 24, -7], [X + 3.4, -24.6], [X - 6.6, -34], [X + 6.6, -34], [X - 5.6, -58.6], [X + 5.6, -58.6],
];

export const DESERT_COLLIDERS: readonly Rect2D[] = [
  { x: CARAVAN_CAMP.x, z: CARAVAN_CAMP.z, w: 5.4, d: 2.5 },
  ...DESERT_HOUSES.map(({ x, z, w, d }) => ({ x, z, w, d })),
  ...DESERT_STALLS.map(({ x, z, w, d }) => ({ x, z, w, d })),
  DESERT_WAGON,
  ...SUN_PILLARS.map(([x, z]) => ({ x, z, w: 1.7, d: 1.7 })),
  ...DESERT_ROCKS.map(({ x, z, w, d }) => ({ x, z, w, d })),
  ...DESERT_LAMPS.map(([x, z]) => ({ x, z, w: 0.32, d: 0.32 })),
];

export const DESERT_ZONES: ZoneBounds[] = [
  { id: 'sunwell-oasis', name: 'Sunwell Oasis', subtitle: 'Shade, Water and Good Company', music: 'town', minX: X - 26, maxX: X + 26, minZ: 14, maxZ: 52 },
  { id: 'amber-dunes', name: 'Amber Dunes', subtitle: 'The Sand Remembers Nothing', music: 'route', minX: X - 50, maxX: X + 22, minZ: -30, maxZ: 14 },
  { id: 'echo-canyon', name: 'Echo Canyon', subtitle: 'Say It Once, Hear It Twice', music: 'route', minX: X + 22, maxX: X + 56, minZ: -36, maxZ: 14 },
  { id: 'sun-hall', name: 'Hall of the Sun', subtitle: 'Court of the Mirage Warden', music: 'route', minX: X - 22, maxX: X + 22, minZ: -68, maxZ: -30 },
];

export const DESERT_PATCHES: GrassPatchDefinition[] = [
  {
    id: 'grass-ds-1', zone: 'amber-dunes', x: X + 11.5, z: 5, w: 9, d: 7,
    encounters: [
      { speciesId: 'dunekit', minLevel: 22, maxLevel: 24, weight: 40 },
      { speciesId: 'scutlet', minLevel: 22, maxLevel: 24, weight: 35 },
      { speciesId: 'saguardian', minLevel: 24, maxLevel: 25, weight: 6 },
    ],
  },
  {
    id: 'grass-ds-2', zone: 'amber-dunes', x: X - 34, z: -10, w: 12, d: 9,
    encounters: [
      { speciesId: 'toastail', minLevel: 22, maxLevel: 24, weight: 35 },
      { speciesId: 'dunekit', minLevel: 23, maxLevel: 24, weight: 25 },
      { speciesId: 'hexlet', minLevel: 22, maxLevel: 24, weight: 22 },
      { speciesId: 'duneflit', minLevel: 25, maxLevel: 27, weight: 12 },
    ],
  },
  {
    id: 'grass-ds-3', zone: 'amber-dunes', x: X - 11, z: -17, w: 10, d: 8,
    encounters: [
      { speciesId: 'hexlet', minLevel: 23, maxLevel: 24, weight: 35 },
      { speciesId: 'toastail', minLevel: 23, maxLevel: 24, weight: 25 },
      { speciesId: 'blazoon', minLevel: 25, maxLevel: 28, weight: 14 },
      { speciesId: 'dusthex', minLevel: 25, maxLevel: 28, weight: 14 },
    ],
  },
  {
    id: 'grass-ec-1', zone: 'echo-canyon', x: X + 33, z: -23.5, w: 9, d: 8,
    encounters: [
      { speciesId: 'scutlet', minLevel: 23, maxLevel: 24, weight: 25 },
      { speciesId: 'gritjaw', minLevel: 25, maxLevel: 28, weight: 30 },
      { speciesId: 'totemwing', minLevel: 25, maxLevel: 27, weight: 14 },
      { speciesId: 'flapking', minLevel: 25, maxLevel: 27, weight: 12 },
    ],
  },
  {
    id: 'grass-ec-2', zone: 'echo-canyon', x: X + 43.5, z: 0, w: 9, d: 8,
    encounters: [
      { speciesId: 'gritjaw', minLevel: 26, maxLevel: 29, weight: 26 },
      { speciesId: 'duneflit', minLevel: 26, maxLevel: 29, weight: 24 },
      { speciesId: 'dusthex', minLevel: 26, maxLevel: 29, weight: 20 },
      { speciesId: 'canyodon', minLevel: 30, maxLevel: 32, weight: 4 },
      { speciesId: 'miravix', minLevel: 30, maxLevel: 32, weight: 4 },
      { speciesId: 'scorchimp', minLevel: 30, maxLevel: 32, weight: 4 },
      { speciesId: 'maskvolt', minLevel: 30, maxLevel: 32, weight: 4 },
    ],
  },
];

const W = -Math.PI / 2;
const E = Math.PI / 2;
const N = Math.PI;

export const DESERT_NPCS: NpcDefinition[] = [
  // ---- the caravan
  {
    id: CARAVAN_OUT, name: 'Caravaner Nima', role: 'villager', zone: 'crossroads-town', x: 13.0, z: -59.4, facing: 0,
    shirtColor: 0xc8503c, hatColor: 0xe8d9b5, hairColor: 0x2a1c14,
    dialogueBefore: ['My caravan rolls east to Sunwell, an oasis in the middle of the great desert.'],
  },
  {
    id: CARAVAN_HOME, name: 'Caravaner Nima', role: 'villager', zone: 'sunwell-oasis', x: X + 3.6, z: 42.4, facing: W,
    shirtColor: 0xc8503c, hatColor: 0xe8d9b5, hairColor: 0x2a1c14,
    dialogueBefore: ['Had enough sand for one day? The wagon is ready for Crossroads Town.'],
  },
  // ---- Sunwell Oasis
  {
    id: 'oasis-medic', name: 'Healer Salma', role: 'nurse', zone: 'sunwell-oasis', x: X - 14, z: 23.4, facing: 0,
    shirtColor: 0xa7e8bd, hatColor: 0xffffff, hairColor: 0x1c1412,
    dialogueBefore: ['Sit in the shade and drink something. Your team will be fresh in a moment.'],
  },
  {
    id: 'oasis-trader', name: 'Trader Idris', role: 'merchant', zone: 'sunwell-oasis', x: X + 13.5, z: 23.4, facing: 0,
    shirtColor: 0x2f7f86, hatColor: 0xe8d9b5, hairColor: 0x1c1412,
    dialogueBefore: ['Seeds, tonics, elixirs! Everything in my shop crossed the desert twice.'],
  },
  {
    id: 'oasis-elder', name: 'Elder Tamar', role: 'villager', zone: 'sunwell-oasis', x: X - 7, z: 37.6, facing: E,
    shirtColor: 0x8a4f7d, hatColor: 0xe8d9b5, hairColor: 0xd8d6d2,
    dialogueBefore: [
      'This pool has never run dry, not in my life and not in my grandmother\'s. The desert keeps it safe, and we keep it clean.',
      'The Hall of the Sun lies due north, past the dunes. Warden Azhar will be waiting. He always knows who is coming.',
    ],
  },
  {
    id: 'well-keeper-noor', name: 'Well Keeper Noor', role: 'villager', zone: 'sunwell-oasis', x: X - 2.9, z: 29.6, facing: E,
    shirtColor: 0x3a7fae, hairColor: 0x20140f,
    dialogueBefore: ['Every creature of the desert drinks here at night, one after the other. They never fight at the water.'],
  },
  {
    id: 'glassblower-lior', name: 'Glassblower Lior', role: 'villager', zone: 'sunwell-oasis', x: X + 9.8, z: 31.4, facing: W,
    shirtColor: 0xd99a35, hairColor: 0x5a3018,
    dialogueBefore: ['When lightning strikes a dune it leaves a branch of glass in the sand. Prettier than anything I can blow.'],
  },
  {
    id: 'mapmaker-ziv', name: 'Mapmaker Ziv', role: 'villager', zone: 'sunwell-oasis', x: X + 12.6, z: 37.6, facing: W,
    shirtColor: 0x5a7d4a, hatColor: 0xb89a62, hairColor: 0x3a2a1c,
    dialogueBefore: ['I have drawn this desert eleven times. Every year the dunes move and I start again.'],
  },
  {
    id: 'potter-amal', name: 'Potter Amal', role: 'villager', zone: 'sunwell-oasis', x: X - 12.8, z: 40.4, facing: E,
    shirtColor: 0xb4532f, hairColor: 0x20140f,
    dialogueBefore: ['A warm Toastail asleep in the kiln is worth more than a cartload of firewood.', 'Just remember to take it out before you close the door.'],
  },
  {
    id: 'oasis-kid-remi', name: 'Little Remi', role: 'villager', zone: 'sunwell-oasis', x: X - 1.6, z: 20.4, facing: E,
    shirtColor: 0xe0b23a, hairColor: 0x2a1c14,
    dialogueBefore: ['HELLO! ...Did you hear that? The canyon said hello back!', 'If you see a girl with a red scarf, that is Zuri. She has never lost a race. Or an argument.'],
  },
  // ---- Zuri, the rival of the desert: three meetings, each time stronger
  {
    id: 'zuri-dunes', name: 'Zuri', role: 'trainer', zone: 'amber-dunes', x: X + 3.6, z: 11.6, facing: W, sightRange: 4.5,
    shirtColor: 0xc23b3b, hairColor: 0x1a120e,
    dialogueBefore: ['So you are the one from the green valley. I am Zuri, the fastest and the best in Sunwell.', 'Beat me and I will let you walk in my desert. Maybe!'],
    dialogueAfter: ['Beginner\'s luck. Or valley luck. I will be training in Echo Canyon, and next time you will not even see me coming.'],
    party: [{ speciesId: 'duneflit', level: 25 }, { speciesId: 'gritjaw', level: 25 }, { speciesId: 'dusthex', level: 26 }],
    rewardCoins: 1400, scaleToPlayer: 1,
  },
  {
    id: 'zuri-canyon', name: 'Zuri', role: 'trainer', zone: 'echo-canyon', x: X + 45, z: -14, facing: W, sightRange: 4.5,
    shirtColor: 0xc23b3b, hairColor: 0x1a120e, requiresDefeated: 'zuri-dunes',
    dialogueBefore: ['You found me! Listen: I shout "winner" and the canyon shouts it back. Even the rocks agree with me.', 'Second round. My team has not slept since the first one!'],
    dialogueAfter: ['Again?! Fine. I am going to the Hall of the Sun. If you want to see Azhar, you go past me.'],
    party: [{ speciesId: 'blazoon', level: 28 }, { speciesId: 'duneflit', level: 28 }, { speciesId: 'gritjaw', level: 29 }, { speciesId: 'dusthex', level: 29 }],
    rewardCoins: 1900, scaleToPlayer: 2,
  },
  {
    id: 'zuri-gate', name: 'Zuri', role: 'trainer', zone: 'amber-dunes', x: X - 4.4, z: -25.6, facing: E, sightRange: 4.5,
    shirtColor: 0xc23b3b, hairColor: 0x1a120e, requiresDefeated: 'zuri-canyon',
    dialogueBefore: ['Azhar is my grandfather, you know. He says I will be Warden the day I stop wanting to win.', 'That day is not today. Everything I have, right now!'],
    dialogueAfter: ['...That was the best battle of my life, and I lost it. How annoying.', 'Go on in. And do not go easy on Grandfather. He hates that.'],
    party: [{ speciesId: 'miravix', level: 32 }, { speciesId: 'canyodon', level: 32 }, { speciesId: 'scorchimp', level: 33 }, { speciesId: 'maskvolt', level: 34 }],
    rewardCoins: 2600, scaleToPlayer: 3,
  },
  // ---- trainers of the dunes, the canyon and the hall
  {
    id: 'dune-runner-sami', name: 'Dune Runner Sami', role: 'trainer', zone: 'amber-dunes', x: X - 13, z: 2.4, facing: E, sightRange: 5,
    shirtColor: 0xe08a2e, hairColor: 0x20140f,
    dialogueBefore: ['Running on sand makes your legs strong. Battling on it makes your team strong. Watch!'],
    dialogueAfter: ['Phew! I need a bucket of water. Two buckets.'],
    party: [{ speciesId: 'dunekit', level: 24 }, { speciesId: 'duneflit', level: 25 }],
    rewardCoins: 1000, scaleToPlayer: 1,
  },
  {
    id: 'falconer-hana', name: 'Falconer Hana', role: 'trainer', zone: 'amber-dunes', x: X - 39, z: 2.6, facing: E, sightRange: 5,
    shirtColor: 0x4f6d8f, hatColor: 0xe8d9b5, hairColor: 0x2a1c14,
    dialogueBefore: ['From up there my birds saw you an hour ago. They have been waiting politely.'],
    dialogueAfter: ['They like you. They do not like anybody.'],
    party: [{ speciesId: 'galeplume', level: 25 }, { speciesId: 'tempestrel', level: 26 }, { speciesId: 'zephyrion', level: 27 }],
    rewardCoins: 1300, scaleToPlayer: 1,
  },
  {
    id: 'digger-quill', name: 'Fossil Digger Quill', role: 'trainer', zone: 'echo-canyon', x: X + 29.6, z: 1.6, facing: 0, sightRange: 5,
    shirtColor: 0x8a6a42, hatColor: 0xb89a62, hairColor: 0x8a8a86,
    dialogueBefore: ['Careful, you are standing on two hundred million years! Let me show you what came out of it.'],
    dialogueAfter: ['Buried. Well, I am used to digging.'],
    party: [{ speciesId: 'gritjaw', level: 27 }, { speciesId: 'granitox', level: 27 }, { speciesId: 'thornolith', level: 28 }],
    rewardCoins: 1500, scaleToPlayer: 1,
  },
  {
    id: 'climber-reza', name: 'Canyon Climber Reza', role: 'trainer', zone: 'echo-canyon', x: X + 45.6, z: -26, facing: W, sightRange: 5,
    shirtColor: 0x7d3f2a, hairColor: 0x1a120e,
    dialogueBefore: ['The wall is ninety metres high and I climbed it before breakfast. You are breakfast.'],
    dialogueAfter: ['That was a long way down.'],
    party: [{ speciesId: 'blazoon', level: 28 }, { speciesId: 'gritjaw', level: 28 }, { speciesId: 'canyodon', level: 30 }],
    rewardCoins: 1700, scaleToPlayer: 1,
  },
  {
    id: 'dancer-leila', name: 'Mirage Dancer Leila', role: 'trainer', zone: 'amber-dunes', x: X + 7.6, z: -17.4, facing: W, sightRange: 5,
    shirtColor: 0x7a3f8f, hairColor: 0x20140f,
    dialogueBefore: ['Look left. Look right. Which one of me is real? Never mind, all of us want to battle!'],
    dialogueAfter: ['You were looking at the right one the whole time. How?'],
    party: [{ speciesId: 'hushblade', level: 27 }, { speciesId: 'dusthex', level: 28 }, { speciesId: 'miravix', level: 30 }],
    rewardCoins: 1700, scaleToPlayer: 1,
  },
  {
    id: 'hall-scout-tarek', name: 'Hall Scout Tarek', role: 'trainer', zone: 'sun-hall', x: X + 5.4, z: -35.4, facing: W, sightRange: 4.5,
    shirtColor: 0xd9a52e, hatColor: 0xc8503c, hairColor: 0x1a120e,
    dialogueBefore: ['The Warden receives guests at noon. It is always noon in here. First, me!'],
    dialogueAfter: ['You may pass. Mind the sun on the floor, we just polished it.'],
    party: [{ speciesId: 'scorchimp', level: 31 }, { speciesId: 'canyodon', level: 31 }, { speciesId: 'maskvolt', level: 32 }],
    rewardCoins: 2100, scaleToPlayer: 1,
  },
  {
    id: 'warden-azhar', name: 'Warden Azhar', role: 'gym-leader', zone: 'sun-hall', x: X, z: -57.4, facing: 0,
    shirtColor: 0xe8c25a, hatColor: 0xf6efe0, hairColor: 0xe8e4da,
    dialogueBefore: [
      'I am Azhar, Warden of the Sun. You crossed the dunes, the canyon and my granddaughter. The third is the hardest.',
      'The desert shows every traveller what they wish to see. Let us find out what you see when the light is this bright!',
    ],
    dialogueAfter: ['Clear eyes. You looked straight through the mirage.', 'Take the Sun Crest. And come back often. Zuri will never admit it, but she will be waiting.'],
    party: [
      { speciesId: 'scorchimp', level: 33 },
      { speciesId: 'canyodon', level: 33 },
      { speciesId: 'maskvolt', level: 34 },
      { speciesId: 'saguardian', level: 34 },
      { speciesId: 'mirathane', level: 36 },
    ],
    rewardCoins: 4500, badgeReward: 'Sun Crest', scaleToPlayer: 3,
  },
];

export const DESERT_SIGNS: SignDefinition[] = [
  { id: 'sign-sunwell', x: X - 3.2, z: 34.4, title: 'SUNWELL OASIS', lines: ['SUNWELL OASIS — Drink first, battle later.', 'North: Amber Dunes and the Hall of the Sun. East of the dunes: Echo Canyon.'] },
  { id: 'sign-dunes', x: X - 3.4, z: 8.6, title: 'AMBER DUNES', lines: ['AMBER DUNES — If you see a lake to the west, there is no lake to the west.'] },
  { id: 'sign-canyon', x: X + 18.4, z: -4.6, title: 'ECHO CANYON', lines: ['ECHO CANYON — Please do not insult the canyon. It answers.'] },
  { id: 'sign-sunhall', x: X + 6.4, z: -27, title: 'HALL OF THE SUN', lines: ['HALL OF THE SUN — Warden: Azhar, Keeper of the Mirage.', 'Recommended team level: 30 and up.'] },
];

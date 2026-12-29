import type { GrassPatchDefinition, NpcDefinition, Rect2D, SignDefinition, ZoneBounds } from '../types/game';

/*
 * The Coral Isles: far west across the sea, reached with Skipper Lani's boat from Tidewater Town once the
 * Sun Crest is held. South to north: the fishing village of Coralhaven, the Palm Shallows (an island, a
 * palm islet to the west and a reef to the east), and under the northern rock the Whisper Grotto with the
 * Hall of Pearls. It lies far away from the valley (x < -300), like the desert does (x > 300).
 * Plain data: everything that has to know the shape of the isles reads it from here.
 */

/** Middle of the isles' road; the whole region is laid out round it. */
export const ISLES = { x: -420, z: 0 };
const X = ISLES.x;

export function isInIsles(x: number): boolean {
  return x < -300;
}
/** Under the rock: the grotto, the passage and the hall. */
export function isUnderground(x: number, z: number): boolean {
  return isInIsles(x) && z < -30;
}

export const BOAT_OUT = 'skipper-lani';
export const BOAT_HOME = 'skipper-lani-isles';
/** Where the boat sets the player down, on the isles and back in Tidewater Town. */
export const ISLES_ARRIVAL = { x: X, z: 51.4, facing: Math.PI };
export const TIDEWATER_LANDING = { x: 68.2, z: -69.2, facing: 0 };
/** Lani's boat at the little dock on Tidewater's lake. */
export const TIDEWATER_BOAT = { x: 59.2, z: -70.4, turn: 0.12 };

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
/** Walkable land. Everything else is water or rock. */
export const ISLES_WALKABLE: readonly Box[] = [
  { minX: X - 1.9, maxX: X + 1.9, minZ: 44, maxZ: 55 }, // the pier
  { minX: X - 20, maxX: X + 20, minZ: 18, maxZ: 44.4 }, // Coralhaven
  { minX: X - 1.6, maxX: X + 1.6, minZ: 7, maxZ: 18.4 }, // the long bridge
  { minX: X - 20, maxX: X + 20, minZ: -22, maxZ: 7.4 }, // Palm Shallows
  { minX: X - 27, maxX: X - 19.6, minZ: -10.4, maxZ: -5.6 }, // the sandbar
  { minX: X - 46, maxX: X - 26.6, minZ: -19, maxZ: 5 }, // the palm islet
  { minX: X + 19.6, maxX: X + 27, minZ: -5, maxZ: -1.6 }, // planks to the reef
  { minX: X + 26.6, maxX: X + 48, minZ: -17, maxZ: 9 }, // the reef
  { minX: X - 4.5, maxX: X + 4.5, minZ: -31, maxZ: -21.6 }, // the mouth of the cave
  { minX: X - 19, maxX: X + 19, minZ: -58, maxZ: -30.6 }, // Whisper Grotto
  { minX: X - 4, maxX: X + 4, minZ: -64, maxZ: -57.6 }, // the passage
  { minX: X - 15, maxX: X + 15, minZ: -93, maxZ: -63.6 }, // Hall of Pearls
];
/** Wooden ways over the water: [x, z, width, depth]. */
export const ISLES_DECKS: readonly Rect2D[] = [
  { x: X, z: 49.4, w: 4.4, d: 12.4 },
  { x: X, z: 12.7, w: 3.8, d: 12.2 },
  { x: X + 23.3, z: -3.3, w: 8.4, d: 4 },
];

/** The still pool in the grotto. */
export const GROTTO_POOL: Rect2D = { x: X - 9.5, z: -46, w: 12, d: 7.6 };

export interface IslesHouse extends Rect2D { h: number; cloth: number; door: 'south' | 'west' | 'east'; stilts: boolean }
export const ISLES_HOUSES: readonly IslesHouse[] = [
  { x: X - 13.4, z: 22.6, w: 7, d: 5.4, h: 2.9, cloth: 0xd9694a, door: 'south', stilts: false }, // healer
  { x: X + 13.4, z: 22.6, w: 7.2, d: 5.4, h: 2.8, cloth: 0x2a8f97, door: 'south', stilts: false }, // trader
  { x: X - 25.2, z: 33.6, w: 6.4, d: 6.8, h: 2.8, cloth: 0xe3b341, door: 'east', stilts: true },
  { x: X + 25.2, z: 30.4, w: 6.4, d: 6.4, h: 3.0, cloth: 0xd9694a, door: 'west', stilts: true },
  { x: X + 25.4, z: 39.4, w: 6.2, d: 6.0, h: 2.7, cloth: 0x2a8f97, door: 'west', stilts: true },
];
/** The fish market, the rack where nets dry, and a canoe pulled up on the sand. */
export const ISLES_STALLS: readonly (Rect2D & { cloth: number })[] = [
  { x: X + 7.4, z: 31, w: 2, d: 3.2, cloth: 0x2a8f97 },
  { x: X + 7.4, z: 36.6, w: 2, d: 3.2, cloth: 0xe3b341 },
];
export const NET_RACK: Rect2D = { x: X - 8.4, z: 32.2, w: 4.6, d: 1.2 };
export const BEACHED_CANOE: Rect2D = { x: X - 13.4, z: 40.4, w: 4.8, d: 1.3 };
export const ISLES_BOAT = { x: X + 4.6, z: 50.4, turn: Math.PI / 2 };

/** Columns of stone from the floor of the grotto to its roof: x, z and radius. */
export const GROTTO_COLUMNS: readonly [number, number, number][] = [[X + 3.6, -46.6, 1.3], [X + 13.4, -53.6, 1.2], [X - 14.6, -38.8, 1.1]];
export const PEARL_HALL = { x: X, z: -78.6, r: 7.6 };
/** The pearl pillars round the arena. */
export const PEARL_PILLARS: readonly [number, number][] = ([[-11, -70.6], [11, -70.6], [-12.8, -78.6], [12.8, -78.6], [-11, -86.6], [11, -86.6]] as const).map(([x, z]) => [X + x, z]);
/** Crystals that grow out of the floor and the foot of the walls: x, z, height, hue (0 aqua, 1 violet, 2 rose). */
export const ISLES_CRYSTALS: readonly (readonly [number, number, number, number])[] = [
  [X - 6, -29.4, 1.5, 0], [X + 6.2, -33.4, 1.9, 1],
  [X + 19.4, -34, 2.6, 0], [X + 19.6, -44.6, 3.2, 2], [X + 17.4, -57.6, 2.4, 0], [X + 6.4, -58.6, 2.6, 1],
  [X - 19.6, -34.6, 2.4, 1], [X - 19.8, -46, 3.4, 0], [X - 18.4, -57.4, 2.4, 2], [X - 6.6, -58.4, 2.0, 0],
  [X - 5, -63.4, 1.6, 2], [X + 5, -61, 1.6, 0],
  [X - 15.6, -66, 2.4, 0], [X + 15.6, -66, 2.4, 1], [X - 15.8, -82.6, 2.8, 1], [X + 15.8, -82.6, 2.8, 0], [X - 9.4, -93.6, 3.4, 0], [X + 9.4, -93.6, 3.4, 1],
];
/** Rocks and big corals that stand in the open. */
export const ISLES_ROCKS: readonly (Rect2D & { h: number })[] = [
  { x: X - 17, z: 3.4, w: 3.2, d: 2.6, h: 2.6 },
  { x: X - 31, z: -15.6, w: 3, d: 2.8, h: 3 },
  { x: X + 14, z: -19.4, w: 3.2, d: 2.6, h: 2.8 },
];
export const REEF_CORALS: readonly (Rect2D & { kind: number })[] = [
  { x: X + 32, z: -12.6, w: 2.4, d: 2.4, kind: 0 },
  { x: X + 38.4, z: 1.2, w: 2.6, d: 2.6, kind: 1 },
  { x: X + 45.6, z: 5.6, w: 2.2, d: 2.2, kind: 2 },
];
/** Lamp posts: [x, z]. */
export const ISLES_LAMPS: readonly [number, number][] = [
  [X - 1.9, 47], [X + 1.9, 54.4], [X + 3, 41], [X - 3, 28], [X + 3, 19.6], [X - 3, 4.6], [X + 3, -9], [X - 29, -5], [X + 29.4, -0.6], [X - 4.6, -20.4], [X + 4.6, -20.4],
];

const collide = ({ x, z, w, d }: Rect2D): Rect2D => ({ x, z, w, d });
export const ISLES_COLLIDERS: readonly Rect2D[] = [
  ...ISLES_HOUSES.map(collide),
  ...ISLES_STALLS.map(collide),
  NET_RACK,
  BEACHED_CANOE,
  ...GROTTO_COLUMNS.map(([x, z, r]) => ({ x, z, w: r * 2, d: r * 2 })),
  ...PEARL_PILLARS.map(([x, z]) => ({ x, z, w: 1.6, d: 1.6 })),
  ...ISLES_ROCKS.map(collide),
  ...REEF_CORALS.map(collide),
  ...ISLES_LAMPS.map(([x, z]) => ({ x, z, w: 0.32, d: 0.32 })),
];

export const ISLES_ZONES: ZoneBounds[] = [
  { id: 'coralhaven', name: 'Coralhaven', subtitle: 'Village on the Tide', music: 'town', minX: X - 32, maxX: X + 32, minZ: 13, maxZ: 62 },
  { id: 'palm-shallows', name: 'Palm Shallows', subtitle: 'Warm Sand, Warmer Water', music: 'route', minX: X - 52, maxX: X + 54, minZ: -29, maxZ: 13 },
  { id: 'whisper-grotto', name: 'Whisper Grotto', subtitle: 'Where the Sea Talks in Its Sleep', music: 'route', minX: X - 24, maxX: X + 24, minZ: -61, maxZ: -29 },
  { id: 'pearl-hall', name: 'Hall of Pearls', subtitle: 'Court of the Deepwater Warden', music: 'route', minX: X - 22, maxX: X + 22, minZ: -100, maxZ: -61 },
];

export const ISLES_PATCHES: GrassPatchDefinition[] = [
  {
    id: 'grass-ps-1', zone: 'palm-shallows', x: X + 11, z: 0.6, w: 9.6, d: 8,
    encounters: [
      { speciesId: 'atollet', minLevel: 26, maxLevel: 29, weight: 38 },
      { speciesId: 'pipuff', minLevel: 26, maxLevel: 29, weight: 36 },
      { speciesId: 'brinewal', minLevel: 28, maxLevel: 30, weight: 6 },
    ],
  },
  {
    id: 'grass-ps-2', zone: 'palm-shallows', x: X - 11, z: -14, w: 10, d: 8,
    encounters: [
      { speciesId: 'pipuff', minLevel: 27, maxLevel: 29, weight: 32 },
      { speciesId: 'atollet', minLevel: 27, maxLevel: 29, weight: 22 },
      { speciesId: 'driftbill', minLevel: 30, maxLevel: 32, weight: 16 },
      { speciesId: 'blinkjel', minLevel: 26, maxLevel: 29, weight: 16 },
    ],
  },
  {
    id: 'grass-ps-3', zone: 'palm-shallows', x: X - 38.6, z: -8, w: 11, d: 10,
    encounters: [
      { speciesId: 'driftbill', minLevel: 30, maxLevel: 33, weight: 28 },
      { speciesId: 'shoalback', minLevel: 30, maxLevel: 33, weight: 26 },
      { speciesId: 'tempestrel', minLevel: 31, maxLevel: 33, weight: 10 },
      { speciesId: 'spraybeak', minLevel: 34, maxLevel: 36, weight: 5 },
    ],
  },
  {
    id: 'grass-ps-4', zone: 'palm-shallows', x: X + 41, z: -9.6, w: 10, d: 9,
    encounters: [
      { speciesId: 'blinkjel', minLevel: 27, maxLevel: 29, weight: 30 },
      { speciesId: 'shoalback', minLevel: 30, maxLevel: 33, weight: 26 },
      { speciesId: 'pincrit', minLevel: 27, maxLevel: 29, weight: 20 },
      { speciesId: 'reefgard', minLevel: 34, maxLevel: 36, weight: 5 },
    ],
  },
  {
    id: 'grass-wg-1', zone: 'whisper-grotto', x: X + 12.4, z: -39, w: 9.6, d: 8.6,
    encounters: [
      { speciesId: 'pincrit', minLevel: 28, maxLevel: 29, weight: 36 },
      { speciesId: 'quartzclaw', minLevel: 30, maxLevel: 33, weight: 24 },
      { speciesId: 'lampelle', minLevel: 30, maxLevel: 33, weight: 18 },
      { speciesId: 'totemwing', minLevel: 29, maxLevel: 31, weight: 8 },
    ],
  },
  {
    id: 'grass-wg-2', zone: 'whisper-grotto', x: X - 11, z: -54.4, w: 10.4, d: 5.4,
    encounters: [
      { speciesId: 'lampelle', minLevel: 31, maxLevel: 33, weight: 28 },
      { speciesId: 'quartzclaw', minLevel: 31, maxLevel: 33, weight: 26 },
      { speciesId: 'prismarch', minLevel: 33, maxLevel: 35, weight: 6 },
      { speciesId: 'geodermit', minLevel: 34, maxLevel: 37, weight: 5 },
      { speciesId: 'medusine', minLevel: 34, maxLevel: 37, weight: 5 },
    ],
  },
];

const W = -Math.PI / 2;
const E = Math.PI / 2;

export const ISLES_NPCS: NpcDefinition[] = [
  // ---- the boat
  {
    id: BOAT_OUT, name: 'Skipper Lani', role: 'villager', zone: 'tidewater-town', x: 66.6, z: -69.8, facing: E,
    shirtColor: 0x2a8f97, hatColor: 0xe6d7a8, hairColor: 0x20140f,
    dialogueBefore: ['See that little boat? It goes all the way to the Coral Isles, where the water is so clear that the fish get shy.'],
  },
  {
    id: BOAT_HOME, name: 'Skipper Lani', role: 'villager', zone: 'coralhaven', x: X - 1.1, z: 53.4, facing: E,
    shirtColor: 0x2a8f97, hatColor: 0xe6d7a8, hairColor: 0x20140f,
    dialogueBefore: ['The tide is good. Shall I take you back to Tidewater Town?'],
  },
  // ---- Coralhaven
  {
    id: 'isles-medic', name: 'Healer Oona', role: 'nurse', zone: 'coralhaven', x: X - 13.4, z: 26.8, facing: 0,
    shirtColor: 0xa7e8bd, hatColor: 0xffffff, hairColor: 0x3a2418,
    dialogueBefore: ['Salt water, sea breeze and a little sleep. Nobody leaves my hut tired.'],
  },
  {
    id: 'isles-trader', name: 'Trader Bo', role: 'merchant', zone: 'coralhaven', x: X + 13.4, z: 26.8, facing: 0,
    shirtColor: 0x2a8f97, hatColor: 0xe6d7a8, hairColor: 0x20140f,
    dialogueBefore: ['Everything here came by boat, except the shells. The shells came by themselves.'],
  },
  {
    id: 'isles-elder', name: 'Old Fisher Tomas', role: 'villager', zone: 'coralhaven', x: X - 5.6, z: 41, facing: E,
    shirtColor: 0x4a6d8a, hatColor: 0xe6d7a8, hairColor: 0xd8d6d2,
    dialogueBefore: [
      'Seventy years I have fished here, and the best catch I ever made was a good friend. He had a shell.',
      'The Grotto lies due north, under the big rock. Listen at the pool. Warden Marisol says it is the sea, talking in its sleep.',
    ],
  },
  {
    id: 'net-mender-isa', name: 'Net Mender Isa', role: 'villager', zone: 'coralhaven', x: X - 8.4, z: 34, facing: 0,
    shirtColor: 0xd9694a, hairColor: 0x2a1c14,
    dialogueBefore: ['Pipuffs steal the shiny threads out of my nets. I leave a few loose ends for them now. It is easier that way.'],
  },
  {
    id: 'shell-seller-miko', name: 'Shell Seller Miko', role: 'villager', zone: 'coralhaven', x: X + 9.8, z: 33.8, facing: W,
    shirtColor: 0xe3b341, hairColor: 0x20140f,
    dialogueBefore: ['Hold this one to your ear. You hear the sea? Of course you do, it is right there.'],
  },
  {
    id: 'boatwright-hakon', name: 'Boatwright Hakon', role: 'villager', zone: 'coralhaven', x: X - 13.6, z: 38, facing: 0,
    shirtColor: 0x7a5638, hairColor: 0x8a5a2c,
    dialogueBefore: ['A good boat is like a good partner. It creaks, it complains, and it always brings you home.'],
  },
  {
    id: 'lamp-keeper-suri', name: 'Lamp Keeper Suri', role: 'villager', zone: 'coralhaven', x: X + 14.6, z: 34.6, facing: W,
    shirtColor: 0x6a5aa0, hairColor: 0x20140f,
    dialogueBefore: ['On dark nights the Blinkjels come up to the reef and light the way in. My lamps are only there to thank them.'],
  },
  {
    id: 'isles-kid-pepe', name: 'Little Pepe', role: 'villager', zone: 'coralhaven', x: X + 1.8, z: 24.4, facing: W,
    shirtColor: 0xe07a3a, hairColor: 0x2a1c14,
    dialogueBefore: ['My cousin Rio can hold his breath for three whole minutes! And sleep standing up. At the same time!'],
  },
  // ---- Rio, the rival of the isles: three meetings, each time more awake
  {
    id: 'rio-beach', name: 'Rio', role: 'trainer', zone: 'palm-shallows', x: X + 3.8, z: 4.4, facing: W, sightRange: 4.5,
    shirtColor: 0x35a7b8, hairColor: 0xe0c078,
    dialogueBefore: ['Hm? Oh. Hi. I was asleep. Best diver on the isles, by the way. No big deal.', 'You want a battle? Fine, but a short one. My lunch is getting warm.'],
    dialogueAfter: ['Huh. I lost. That is new. I will have to think about this. In the Grotto, where it is cool and dark. With a snack.'],
    party: [{ speciesId: 'driftbill', level: 32 }, { speciesId: 'shoalback', level: 32 }, { speciesId: 'lampelle', level: 33 }],
    rewardCoins: 2200, scaleToPlayer: 1,
  },
  {
    id: 'rio-grotto', name: 'Rio', role: 'trainer', zone: 'whisper-grotto', x: X + 1.6, z: -53.4, facing: E, sightRange: 4.5,
    shirtColor: 0x35a7b8, hairColor: 0xe0c078, requiresDefeated: 'rio-beach',
    dialogueBefore: ['I did not sleep at all last night. Do you know how strange that is, for me? I kept thinking about our battle.', 'I even trained. Twice! Come on, before I get hungry.'],
    dialogueAfter: ['Again. And I was awake the whole time! All right. Next time there will be no yawning.'],
    party: [{ speciesId: 'shoalback', level: 35 }, { speciesId: 'quartzclaw', level: 35 }, { speciesId: 'driftbill', level: 36 }, { speciesId: 'lampelle', level: 36 }],
    rewardCoins: 2800, scaleToPlayer: 2,
  },
  {
    id: 'rio-gate', name: 'Rio', role: 'trainer', zone: 'pearl-hall', x: X + 2.6, z: -65.4, facing: W, sightRange: 4.5,
    shirtColor: 0x35a7b8, hairColor: 0xe0c078, requiresDefeated: 'rio-grotto',
    dialogueBefore: ['Everything was always easy for me. Diving, battling, everything. Then you came off that boat.', 'I have never wanted to win before. It feels terrible. It feels great. Let us go!'],
    dialogueAfter: ['I gave it everything I had, and I still lost, and I want to do it again tomorrow. What did you do to me?', 'Marisol is waiting. She taught me to dive. Do not blink when the water goes quiet.'],
    party: [{ speciesId: 'spraybeak', level: 38 }, { speciesId: 'geodermit', level: 38 }, { speciesId: 'medusine', level: 39 }, { speciesId: 'reefgard', level: 40 }],
    rewardCoins: 3600, scaleToPlayer: 3,
  },
  // ---- trainers of the shallows, the grotto and the hall
  {
    id: 'surfer-koa', name: 'Wave Rider Koa', role: 'trainer', zone: 'palm-shallows', x: X - 13, z: -1.6, facing: E, sightRange: 5,
    shirtColor: 0xe07a3a, hairColor: 0x20140f,
    dialogueBefore: ['No waves today, so I need something else that is fast and a bit scary. You will do!'],
    dialogueAfter: ['Wiped out! Best ride of the week.'],
    party: [{ speciesId: 'atollet', level: 29 }, { speciesId: 'shoalback', level: 31 }],
    rewardCoins: 1500, scaleToPlayer: 1,
  },
  {
    id: 'birder-elin', name: 'Bird Watcher Elin', role: 'trainer', zone: 'palm-shallows', x: X - 41, z: 1.6, facing: E, sightRange: 5,
    shirtColor: 0x6a7d4a, hatColor: 0xe6d7a8, hairColor: 0xb8894a,
    dialogueBefore: ['Shh! ...Oh, you scared them off. Well, then we can just as well make some noise.'],
    dialogueAfter: ['They came back to watch! Look, the whole palm is full of them.'],
    party: [{ speciesId: 'driftbill', level: 31 }, { speciesId: 'galeplume', level: 31 }, { speciesId: 'spraybeak', level: 34 }],
    rewardCoins: 1800, scaleToPlayer: 1,
  },
  {
    id: 'reef-warden-tia', name: 'Reef Keeper Tia', role: 'trainer', zone: 'palm-shallows', x: X + 34.6, z: 5.4, facing: E, sightRange: 5,
    shirtColor: 0xc8507a, hairColor: 0x20140f,
    dialogueBefore: ['Watch your feet! That coral is three hundred years old, and it is in a better mood than I am.'],
    dialogueAfter: ['You did not step on a single branch. You are welcome here any time.'],
    party: [{ speciesId: 'blinkjel', level: 29 }, { speciesId: 'shoalback', level: 33 }, { speciesId: 'reefgard', level: 35 }],
    rewardCoins: 1900, scaleToPlayer: 1,
  },
  {
    id: 'caver-bram', name: 'Cave Explorer Bram', role: 'trainer', zone: 'whisper-grotto', x: X - 7.6, z: -34, facing: E, sightRange: 5,
    shirtColor: 0x8a6a42, hatColor: 0xd9a52e, hairColor: 0x5a3a20,
    dialogueBefore: ['Finally, a face! I have been talking to the same stalagmite since Tuesday. Battle me before I start liking it.'],
    dialogueAfter: ['The stalagmite says well played.'],
    party: [{ speciesId: 'pincrit', level: 29 }, { speciesId: 'totemwing', level: 33 }, { speciesId: 'quartzclaw', level: 34 }],
    rewardCoins: 2000, scaleToPlayer: 1,
  },
  {
    id: 'gem-cutter-yara', name: 'Gem Cutter Yara', role: 'trainer', zone: 'whisper-grotto', x: X + 14.6, z: -47.4, facing: W, sightRange: 5,
    shirtColor: 0x7a4f9a, hairColor: 0x20140f,
    dialogueBefore: ['Every crystal has one spot where it splits clean. So does every team. Let me find yours.'],
    dialogueAfter: ['Not a crack anywhere. Remarkable.'],
    party: [{ speciesId: 'quartzclaw', level: 34 }, { speciesId: 'prismarch', level: 35 }, { speciesId: 'geodermit', level: 37 }],
    rewardCoins: 2300, scaleToPlayer: 1,
  },
  {
    id: 'hall-diver-noa', name: 'Hall Diver Noa', role: 'trainer', zone: 'pearl-hall', x: X - 5.6, z: -70, facing: E, sightRange: 4.5,
    shirtColor: 0x2c6c98, hatColor: 0x2a8f97, hairColor: 0x20140f,
    dialogueBefore: ['The Warden only sees people who stay calm under pressure. I am the pressure!'],
    dialogueAfter: ['Calm as a lagoon. Go ahead, she is by the great shell.'],
    party: [{ speciesId: 'lampelle', level: 36 }, { speciesId: 'spraybeak', level: 37 }, { speciesId: 'reefgard', level: 38 }],
    rewardCoins: 2600, scaleToPlayer: 1,
  },
  {
    id: 'warden-marisol', name: 'Warden Marisol', role: 'gym-leader', zone: 'pearl-hall', x: X, z: -89.4, facing: 0,
    shirtColor: 0x1f7f8f, hatColor: 0xf2ece0, hairColor: 0x2a2030,
    dialogueBefore: [
      'Welcome under the sea. I am Marisol, Warden of the Deep. A pearl is only a grain of sand that never gave up.',
      'Rio talked about you for a whole hour. He never talks that long about anything he cannot eat. Show me why!',
    ],
    dialogueAfter: ['There it is. Under all that pressure, something bright.', 'Wear the Pearl Crest with pride. And visit Rio, please. He has started getting up before noon, and nobody here knows what to do with him.'],
    party: [
      { speciesId: 'tradewarden', level: 39 },
      { speciesId: 'geodermit', level: 39 },
      { speciesId: 'medusine', level: 40 },
      { speciesId: 'amethyrant', level: 41 },
      { speciesId: 'atollarch', level: 43 },
    ],
    rewardCoins: 6000, badgeReward: 'Pearl Crest', scaleToPlayer: 3,
  },
];

export const ISLES_SIGNS: SignDefinition[] = [
  { id: 'sign-coralhaven', x: X - 3.4, z: 42.6, title: 'CORALHAVEN', lines: ['CORALHAVEN — Mind the tide. It minds nobody.', 'North over the bridge: Palm Shallows. Further on, under the rock: Whisper Grotto and the Hall of Pearls.'] },
  { id: 'sign-shallows', x: X - 3.2, z: 0.8, title: 'PALM SHALLOWS', lines: ['PALM SHALLOWS — West: the palm islet, along the sandbar. East: the reef. Please walk round the coral, not on it.'] },
  { id: 'sign-grotto', x: X + 6.4, z: -18.4, title: 'WHISPER GROTTO', lines: ['WHISPER GROTTO — Speak softly. The crystals are listening, and they repeat everything.'] },
  { id: 'sign-pearlhall', x: X - 5.4, z: -56.4, title: 'HALL OF PEARLS', lines: ['HALL OF PEARLS — Warden: Marisol, Keeper of the Deep.', 'Recommended team level: 37 and up.'] },
];

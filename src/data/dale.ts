import type { GrassPatchDefinition, NpcDefinition, Rect2D, SignDefinition, ZoneBounds } from '../types/game';

/*
 * Yesterdale: a valley that nobody told about the end of the dinosaurs, reached through a shell of stone as big as a
 * house that was dug up on Starfall Plateau, once the Quill Crest is held. Dodos live here ("nobody asked us"), and
 * with them everything happened yesterday. South to north: Stillhere, the village round the Big Egg; Fern Deep, a
 * forest of ferns as high as houses; the Long Skeleton, one single skeleton whose tail bridges the river, whose ribs
 * stand along the path and whose open jaws are the gate; and the Big Step, a footprint before the Great Pour.
 * It lies at z < -3750, south of Pagewood, away from everything else.
 * Plain data: everything that has to know the shape of the valley reads it from here.
 */

/** Middle of the way through the valley; the whole region is laid out round it. */
export const DALE = { x: 0, z: -4000 };
const X = DALE.x;
const Z = DALE.z;

export function isInDale(z: number): boolean {
  return z < -3750 && z > -4250;
}

export const SHELL_OUT = 'bone-finder-scoop';
export const SHELL_HOME = 'bone-finder-scoop-stillhere';
/** Where the stone shell lets the player out, in Stillhere and back on Starfall Plateau. */
export const DALE_ARRIVAL = { x: X, z: Z + 41.6, facing: Math.PI };
export const PLATEAU_LANDING = { x: 58.9, z: -128.6, facing: -Math.PI / 2 };
/** The stone shell in its pit on Starfall Plateau (its mouth looks south-west), and the one that leads home. */
export const DOOR_SHELL = { x: 63.4, z: -127.6, turn: -1.05, r: 2.35 };
export const DOOR_HOME = { x: X, z: Z + 54.0 };

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
const box = (x0: number, x1: number, z0: number, z1: number): Box => ({ minX: X + x0, maxX: X + x1, minZ: Z + z0, maxZ: Z + z1 });
/** Level ground where people walk. */
export const DALE_LAND = {
  landing: box(-7, 7, 42.6, 51.4),
  village: box(-26, 26, 8, 43),
  gate: box(-3.8, 3.8, 0.4, 8.6),
  deep: box(-22, 22, -38.8, 1),
  nookWest: box(-44, -21.4, -30, -8),
  nookEast: box(21.4, 44, -26, -4),
  tail: box(-3.0, 3.0, -54, -38.2),
  boneyard: box(-42, 42, -87, -52.8),
  skull: box(-3.6, 3.6, -98, -86.4),
  step: box(-13.4, 13.4, -121, -97.4),
};
export const DALE_WALKABLE: readonly Box[] = Object.values(DALE_LAND);

// ---- Stillhere
export interface EggHouse extends Rect2D { h: number; paint: number; door: 'west' | 'east'; kind: 'healer' | 'shop' | 'kitchen' | 'elder' }
/** Homes made of eggshells that somebody left behind: one on end, one on its side, one broken open, one under a fern. */
export const EGG_HOUSES: readonly EggHouse[] = [
  { x: X - 19.4, z: Z + 17.2, w: 7.2, d: 7.2, h: 8.0, paint: 0xe8f0dc, door: 'east', kind: 'healer' },
  { x: X + 19.4, z: Z + 17.2, w: 7.2, d: 9.0, h: 6.2, paint: 0xf2dcc0, door: 'west', kind: 'shop' },
  { x: X + 19.4, z: Z + 34.0, w: 7.4, d: 7.4, h: 6.4, paint: 0xdce8f0, door: 'west', kind: 'kitchen' },
  { x: X - 19.4, z: Z + 34.0, w: 6.8, d: 6.8, h: 7.6, paint: 0xf0e4ea, door: 'east', kind: 'elder' },
];
/** The egg that has not hatched yet, in its nest; Purl keeps it warm. */
export const BIG_EGG = { x: X, z: Z + 25.6, nest: 4.7, r: 2.7, h: 7.2 };
/** Dawdle's letters for the big ones: a sack as high as a dodo. */
export const MAIL_SACK: Rect2D = { x: X + 7.6, z: Z + 40.4, w: 1.7, d: 1.5 };
/** Bones to sit on: x, z, which way they look. */
export const DALE_BENCHES: readonly (readonly [number, number, number])[] = [
  [X - 11.6, Z + 25.6, Math.PI / 2], [X + 11.6, Z + 25.6, -Math.PI / 2], [X - 16.4, Z - 25.0, Math.PI / 2], [X + 41.6, Z - 9.0, -Math.PI / 2], [X + 15.6, Z - 55.4, Math.PI],
];
/** A jaw on end; the way to Fern Deep leads between the teeth. */
export const TOOTHGATE = { x: X, z: Z + 4.6, half: 4.3, h: 9.4 };

// ---- Fern Deep
/** Tree ferns that stand where people walk: x, z, height. */
export const TREE_FERNS: readonly (readonly [number, number, number])[] = [
  [X - 6.4, Z - 4.4, 8.4], [X + 7.6, Z - 9.0, 9.6], [X - 18.4, Z - 2.6, 9.0], [X + 17.8, Z - 3.4, 8.2], [X - 7.2, Z - 19.4, 10.2], [X + 18.6, Z - 19.6, 9.2], [X - 17.6, Z - 34.6, 9.8], [X + 5.8, Z - 35.0, 8.0], [X - 6.6, Z - 32.0, 7.4], [X + 13.0, Z - 17.4, 7.2],
  [X - 19.6, Z - 8.6, 9.8], [X - 9.4, Z - 24.0, 11.0], [X - 14.6, Z - 21.0, 8.6], [X - 20.4, Z - 22.6, 10.4], [X - 12.4, Z - 29.4, 10.8], [X - 20.6, Z - 30.2, 8.4], [X + 20.4, Z - 28.6, 10.2], [X + 17.6, Z - 36.4, 9.0], [X + 11.4, Z - 5.0, 10.6], [X + 20.4, Z - 9.4, 9.2], [X - 12.6, Z - 3.2, 10.4],
  [X - 41.4, Z - 10.4, 9.4], [X - 26.0, Z - 27.8, 8.6], [X + 24.4, Z - 23.8, 9.6], [X + 41.6, Z - 23.0, 8.4], [X - 24.2, Z + 26.0, 7.6], [X + 24.2, Z + 25.6, 7.8],
];
/** Nests with eggs in them: x, z, radius. The first one is Plume's. */
export const DALE_NESTS: readonly (readonly [number, number, number])[] = [[X - 26.6, Z - 12.6, 1.5], [X - 34.8, Z - 82.0, 1.7], [X - 30.4, Z - 84.2, 1.3], [X + 38.4, Z - 84.0, 1.5]];
/** Paolo's easel. */
export const EASEL: Rect2D = { x: X + 27.6, z: Z - 8.6, w: 1.4, d: 1.0 };

// ---- the river, and the Long Skeleton that lies across it
/** The river: middle and half its width where the tail crosses it; it comes from the Great Pour and runs round the west. */
export const DALE_RIVER = { z: Z - 45.8, half: 5.8, level: -0.9 };
/** One skeleton, head to the north: the tail over the river, the hips, the ribs along the path, the neck, the jaws. */
export const SKELETON = { x: X, tailSouth: Z - 38.6, hips: Z - 55.2, ribs: Z - 59.4, ribStep: 3.15, ribCount: 7, half: 4.7, neck: Z - 80.4, skull: Z - 86.6, jaws: Z - 97.4 };
/** Skeletons that somebody has only half dug out: middle, size, which way they lie. */
export const DIGS: readonly (readonly [number, number, number, number, number])[] = [[X - 25.0, Z - 68.6, 11, 6.4, 0.18], [X + 14.0, Z - 82.6, 7.6, 4.4, -0.3]];
/** The pond of tar, which keeps everything: an ellipse. */
export const TAR = { x: X + 26.4, z: Z - 67.4, rx: 7.4, rz: 5.2 };
/** Drizzle's look-out: a crate with a telescope on it. */
export const LOOKOUT: Rect2D = { x: X + 10.4, z: Z - 77.6, w: 1.6, d: 1.6 };

// ---- the Big Step
/** The footprint: one stands on its floor, and the ground all round is higher by `rim`. Heel to the south, three toes to the north. */
export const FOOTPRINT = { x: X, z: Z - 109.4, w: 26.8, d: 23.6, rim: 1.5 };
export const FIRE_BOWLS: readonly (readonly [number, number])[] = [[X - 11.6, Z - 99.6], [X + 11.6, Z - 99.6], [X - 12.0, Z - 118.6], [X + 12.0, Z - 118.6]];
/** The waterfall: the pool at its foot, and the step in the rock it comes down from. */
export const GREAT_POUR = { x: X, z: Z - 148, w: 25, h: 36, pool: { x: X, z: Z - 137.4, rx: 25, rz: 11.4, level: -0.6 } };

/** Lanterns: lumps of amber in the arms of small bones: [x, z]. */
export const DALE_LAMPS: readonly (readonly [number, number])[] = [
  [X - 5.6, Z + 47.6], [X + 5.6, Z + 43.0], [X - 9.6, Z + 34.2], [X + 9.6, Z + 34.2], [X - 9.6, Z + 17.0], [X + 9.6, Z + 17.0], [X - 14.8, Z + 25.6], [X + 14.8, Z + 25.6], [X - 14.6, Z + 40.8], [X + 14.6, Z + 40.8], [X - 5.0, Z + 10.0], [X + 5.0, Z + 10.0],
  [X - 3.8, Z - 1.8], [X + 3.8, Z - 6.2], [X - 3.8, Z - 12.4], [X + 3.8, Z - 18.6], [X - 3.8, Z - 25.0], [X + 3.8, Z - 31.0], [X - 3.8, Z - 37.4], [X + 3.8, Z - 37.4], [X - 15.6, Z - 17.4], [X + 15.6, Z - 11.6], [X - 28.4, Z - 9.4], [X + 29.0, Z - 20.6], [X - 42.0, Z - 24.0], [X + 42.0, Z - 5.6],
  [X - 5.8, Z - 53.8], [X + 5.8, Z - 53.8], [X - 7.2, Z - 64.2], [X + 7.2, Z - 67.4], [X - 7.2, Z - 73.6], [X + 7.4, Z - 79.8], [X - 5.6, Z - 84.6], [X - 17.6, Z - 61.6], [X + 17.2, Z - 61.0], [X + 34.6, Z - 74.6], [X - 33.0, Z - 74.6], [X - 38.8, Z - 58.0], [X + 38.8, Z - 57.0], [X + 21.8, Z - 84.8],
];

const collide = ({ x, z, w, d }: Rect2D): Rect2D => ({ x, z, w, d });
const post = (x: number, z: number, w: number): Rect2D => ({ x, z, w, d: w });
const ribs = Array.from({ length: SKELETON.ribCount }, (_, i) => SKELETON.ribs - i * SKELETON.ribStep);
export const DALE_COLLIDERS: readonly Rect2D[] = [
  ...EGG_HOUSES.map(collide),
  post(BIG_EGG.x, BIG_EGG.z, BIG_EGG.nest * 1.72),
  MAIL_SACK,
  ...DALE_BENCHES.map(([x, z]) => post(x, z, 1.2)),
  ...TREE_FERNS.map(([x, z]) => post(x, z, 0.9)),
  ...DALE_NESTS.slice(1).map(([x, z, r]) => post(x, z, r * 1.6)),
  EASEL,
  // the hips, the feet of the ribs, and the neck on its props
  { x: X - 5.6, z: SKELETON.hips, w: 3.0, d: 3.4 }, { x: X + 5.6, z: SKELETON.hips, w: 3.0, d: 3.4 },
  ...ribs.flatMap((z) => [post(X - SKELETON.half, z, 0.8), post(X + SKELETON.half, z, 0.8)]),
  ...DIGS.map(([x, z, w, d]) => ({ x, z, w, d })),
  // the tar: the ellipse in steps
  { x: TAR.x, z: TAR.z, w: TAR.rx * 1.5, d: TAR.rz * 1.5 }, { x: TAR.x, z: TAR.z, w: TAR.rx * 1.9, d: TAR.rz * 0.8 }, { x: TAR.x, z: TAR.z, w: TAR.rx * 0.9, d: TAR.rz * 1.86 },
  LOOKOUT,
  ...FIRE_BOWLS.map(([x, z]) => post(x, z, 1.6)),
  ...DALE_LAMPS.map(([x, z]) => post(x, z, 0.5)),
];
/** What stands on Starfall Plateau for this region: the stone shell, and the heap of earth behind it. */
export const DOOR_SHELL_COLLIDERS: readonly Rect2D[] = [{ x: DOOR_SHELL.x + 0.5, z: DOOR_SHELL.z - 0.3, w: 4.6, d: 3.6 }];

export const DALE_ZONES: ZoneBounds[] = [
  { id: 'stillhere', name: 'Stillhere', subtitle: 'Nobody Asked Us', music: 'town', minX: X - 60, maxX: X + 60, minZ: Z + 4.4, maxZ: Z + 66 },
  { id: 'fern-deep', name: 'Fern Deep', subtitle: 'It Was All Forest Yesterday, Too', music: 'route', minX: X - 60, maxX: X + 60, minZ: Z - 45, maxZ: Z + 4.4 },
  { id: 'long-skeleton', name: 'The Long Skeleton', subtitle: 'It Only Wanted to Lie Down for a Moment', music: 'route', minX: X - 60, maxX: X + 60, minZ: Z - 91, maxZ: Z - 45 },
  { id: 'big-step', name: 'The Big Step', subtitle: 'Somebody Was Here. Somebody Large', music: 'route', minX: X - 40, maxX: X + 40, minZ: Z - 160, maxZ: Z - 91 },
];

export const DALE_PATCHES: GrassPatchDefinition[] = [
  {
    id: 'grass-fd-1', zone: 'fern-deep', x: X - 12.4, z: Z - 10.4, w: 8.4, d: 9,
    encounters: [
      { speciesId: 'resnip', minLevel: 28, maxLevel: 29, weight: 34 },
      { speciesId: 'ambite', minLevel: 32, maxLevel: 33, weight: 24 },
      { speciesId: 'budhorn', minLevel: 28, maxLevel: 29, weight: 16 },
    ],
  },
  {
    id: 'grass-fd-2', zone: 'fern-deep', x: X - 34.6, z: Z - 19.6, w: 11, d: 12.6,
    encounters: [
      { speciesId: 'budhorn', minLevel: 28, maxLevel: 29, weight: 30 },
      { speciesId: 'frillip', minLevel: 32, maxLevel: 33, weight: 26 },
      { speciesId: 'necklet', minLevel: 28, maxLevel: 29, weight: 16 },
      { speciesId: 'tripetal', minLevel: 36, maxLevel: 37, weight: 5 },
    ],
  },
  {
    id: 'grass-fd-3', zone: 'fern-deep', x: X + 12.4, z: Z - 28.6, w: 8.8, d: 9,
    encounters: [
      { speciesId: 'sippling', minLevel: 28, maxLevel: 29, weight: 34 },
      { speciesId: 'cuppasaur', minLevel: 32, maxLevel: 33, weight: 24 },
      { speciesId: 'resnip', minLevel: 28, maxLevel: 29, weight: 16 },
    ],
  },
  {
    id: 'grass-fd-4', zone: 'fern-deep', x: X + 34.8, z: Z - 14.6, w: 11, d: 12.6,
    encounters: [
      { speciesId: 'necklet', minLevel: 28, maxLevel: 29, weight: 30 },
      { speciesId: 'mufflong', minLevel: 32, maxLevel: 33, weight: 26 },
      { speciesId: 'sippling', minLevel: 28, maxLevel: 29, weight: 12 },
      { speciesId: 'gnashock', minLevel: 36, maxLevel: 37, weight: 6 },
    ],
  },
  {
    id: 'grass-ls-1', zone: 'long-skeleton', x: X + 26.6, z: Z - 56.6, w: 13, d: 6,
    encounters: [
      { speciesId: 'cuppasaur', minLevel: 32, maxLevel: 33, weight: 28 },
      { speciesId: 'ambite', minLevel: 32, maxLevel: 33, weight: 24 },
      { speciesId: 'stegosaucer', minLevel: 36, maxLevel: 37, weight: 8 },
    ],
  },
  {
    id: 'grass-ls-2', zone: 'long-skeleton', x: X - 27.4, z: Z - 57.2, w: 15, d: 7,
    encounters: [
      { speciesId: 'mufflong', minLevel: 32, maxLevel: 33, weight: 28 },
      { speciesId: 'frillip', minLevel: 32, maxLevel: 33, weight: 24 },
      { speciesId: 'scarvosaur', minLevel: 36, maxLevel: 37, weight: 8 },
    ],
  },
  {
    id: 'grass-ls-3', zone: 'long-skeleton', x: X + 29.0, z: Z - 79.6, w: 14, d: 8.4,
    encounters: [
      { speciesId: 'gnashock', minLevel: 36, maxLevel: 37, weight: 20 },
      { speciesId: 'scarvosaur', minLevel: 36, maxLevel: 37, weight: 18 },
      { speciesId: 'tripetal', minLevel: 36, maxLevel: 37, weight: 18 },
      { speciesId: 'stegosaucer', minLevel: 36, maxLevel: 37, weight: 18 },
      { speciesId: 'voltooth', minLevel: 40, maxLevel: 41, weight: 4 },
      { speciesId: 'delftadon', minLevel: 40, maxLevel: 41, weight: 4 },
    ],
  },
];

const W = -Math.PI / 2;
const E = Math.PI / 2;

export const DALE_NPCS: NpcDefinition[] = [
  // ---- the stone shell on Starfall Plateau
  {
    id: SHELL_OUT, name: 'Bone Finder Scoop', role: 'villager', zone: 'starfall-plateau', x: 60.6, z: -129.9, facing: W, folk: 'dodo-digger',
    shirtColor: 0xb8863a, hatColor: 0xd8b060, hairColor: 0x8a94a0,
    dialogueBefore: ['Careful! You are standing on the find of the century. ...No, a bit further left. Yes. THAT is a stone. The find of the century is the big round thing behind me.'],
  },
  {
    id: SHELL_HOME, name: 'Bone Finder Scoop', role: 'villager', zone: 'stillhere', x: X - 3.8, z: Z + 45.2, facing: E, folk: 'dodo-digger',
    shirtColor: 0xb8863a, hatColor: 0xd8b060, hairColor: 0x8a94a0,
    dialogueBefore: ['Home again? Simply round and round, only the other way about. If you feel sick, that is how you know it is working.'],
  },
  // ---- Stillhere, the village of the dodos
  {
    id: 'dale-medic', name: 'Healer Sorrel', role: 'nurse', zone: 'stillhere', x: X - 14.4, z: Z + 17.2, facing: E, folk: 'dodo-healer',
    shirtColor: 0xa7e8bd, hatColor: 0xffffff, hairColor: 0xa8b0b8,
    dialogueBefore: ['Sit down, sit down. Where does it hurt? ...I have been a healer for three hundred years, and most things get better with porridge and a nap. For everything else there is a second nap.'],
  },
  {
    id: 'dale-trader', name: 'Trader Trudge', role: 'merchant', zone: 'stillhere', x: X + 14.4, z: Z + 17.2, facing: W, folk: 'dodo-trader',
    shirtColor: 0x8a5a3a, hatColor: 0x4a5a3a, hairColor: 0x98887a,
    dialogueBefore: ['Fresh in yesterday! Orbs, potions, and stones. The stones are very old. That is the good thing about stones, they do not go off.'],
  },
  {
    id: 'granny-yesterday', name: 'Granny Yesterday', role: 'villager', zone: 'stillhere', x: X - 14.6, z: Z + 34.0, facing: E, folk: 'dodo-elder',
    shirtColor: 0x7a5a8a, hatColor: 0xe8dcc8, hairColor: 0xc8ccd0,
    dialogueBefore: [
      'Oh, a visitor! The last one was here only yesterday. Or was it three hundred years ago? With us, everything happened yesterday. It saves remembering the numbers.',
      'People say that we died out. Who says so? Nobody asked us! We were at home the whole time. The door was open.',
      'North, through the Toothgate, lies Fern Deep, and behind it somebody very big lay down for a moment and never got up again. Right at the end is Dodora, in the Big Step. She is waiting for the big ones to come back. She has been waiting since yesterday.',
    ],
  },
  {
    id: 'porridge-cook-stodge', name: 'Porridge Cook Stodge', role: 'villager', zone: 'stillhere', x: X + 14.4, z: Z + 34.0, facing: W, folk: 'dodo-cook',
    shirtColor: 0xd8d0c0, hatColor: 0xffffff, hairColor: 0x8c98a4,
    dialogueBefore: ['Today there is porridge. Yesterday there was porridge as well. We do have other recipes, but they all begin with "take two eggs", and in this village one does not say such a thing out loud.'],
  },
  {
    id: 'little-peck', name: 'Little Peck', role: 'villager', zone: 'stillhere', x: X - 5.8, z: Z + 18.4, facing: 0.5, folk: 'dodo-kid',
    shirtColor: 0xe8a03a, hairColor: 0xd8d4c4,
    dialogueBefore: ['I can fly! Look! ...Did you see? No? That was the run-up. The rest comes tomorrow!'],
  },
  {
    id: 'knitter-purl', name: 'Knitter Purl', role: 'villager', zone: 'stillhere', x: X + 5.8, z: Z + 30.8, facing: -2.4, folk: 'dodo-knitter',
    shirtColor: 0xd23b3b, hatColor: 0xf0b63a, hairColor: 0xa89c94,
    dialogueBefore: ['Shh, knit two, purl two... The Big Egg must not catch cold. It has been about to hatch since yesterday, so this has to be finished today. I have only been at it for sixty years.'],
  },
  {
    id: 'postbird-dawdle', name: 'Postbird Dawdle', role: 'villager', zone: 'stillhere', x: X + 9.4, z: Z + 41.4, facing: W, folk: 'dodo-post',
    shirtColor: 0x3a5a9a, hatColor: 0x2c4478, hairColor: 0x909aa4,
    dialogueBefore: ["Letter for the big ones! Are you a big one? No. What a pity. It says 'Urgent' on it. I have been carrying it about since... let me see the postmark... since the river was still over there."],
  },
  // ---- Hugo, the rival of the valley: he builds skeletons, and there is always one bone left over
  {
    id: 'hugo-deep', name: 'Hugo Kneebone', role: 'trainer', zone: 'fern-deep', x: X + 2.6, z: Z - 4.0, facing: W, sightRange: 4.5,
    shirtColor: 0xd8c49a, hatColor: 0x8a5a30, hairColor: 0xc89a4a,
    dialogueBefore: [
      'Do not breathe! I have almost got it! One more bone, and here stands the first complete dinosaur in the world! ...Hm. Why does it have the head at the back?',
      'No, I do NOT need any help. I never need help. You may watch. And lose. Watch and lose!',
    ],
    dialogueAfter: ['That was... planned. Everything is planned. This bone here is left over, by the way. That is planned as well.'],
    party: [{ speciesId: 'ambite', level: 37 }, { speciesId: 'frillip', level: 37 }, { speciesId: 'cuppasaur', level: 38 }],
    rewardCoins: 3800, scaleToPlayer: 1,
  },
  {
    id: 'hugo-skeleton', name: 'Hugo Kneebone', role: 'trainer', zone: 'long-skeleton', x: X + 2.4, z: Z - 56.8, facing: W, sightRange: 4.5,
    shirtColor: 0xd8c49a, hatColor: 0x8a5a30, hairColor: 0xc89a4a, requiresDefeated: 'hugo-deep',
    dialogueBefore: [
      'You again! This time it has the head at the front. Look! And three legs. It must have been a very rare one! Unique! ...And there is one bone left over. That same bone. It is always that one!',
      'At school, the others put theirs together in twos. "Do you need help, Hugo?" No, thank you. I had the best skeleton of them all. It fell over during my talk. And do you know what? I said that it was asleep.',
    ],
    dialogueAfter: ['It is not asleep. It has fallen over. I know that. ...Would you just hold this leg for a moment? No! I did not say anything. Go away.'],
    party: [{ speciesId: 'mufflong', level: 40 }, { speciesId: 'gnashock', level: 40 }, { speciesId: 'tripetal', level: 41 }, { speciesId: 'stegosaucer', level: 41 }],
    rewardCoins: 4400, scaleToPlayer: 2,
  },
  {
    id: 'hugo-step', name: 'Hugo Kneebone', role: 'trainer', zone: 'big-step', x: X + 3.4, z: Z - 100.6, facing: W, sightRange: 4.8,
    shirtColor: 0xd8c49a, hatColor: 0x8a5a30, hairColor: 0xc89a4a, requiresDefeated: 'hugo-skeleton',
    dialogueBefore: [
      'I have asked. ...Yes, you heard me right! I went to the dodos and I asked: "Excuse me, does this bone belong here?" It was dreadful. My ears went red.',
      'And they LAUGHED. And then they held on to things. Eleven dodos! It is standing! It is really standing! And I am so happy that I have got to battle somebody at once. Would you... help me with that?',
    ],
    dialogueAfter: ["Do you know what the bone was, the one that was always left over? A KNITTING NEEDLE. It is Purl's. She has been looking for it since yesterday. I carried it about with me for a whole year, and I only had to ask once.", 'Next week we are building a big one. You hold the left leg. That was a question! I am getting better at it!'],
    party: [{ speciesId: 'voltooth', level: 44 }, { speciesId: 'dahliatops', level: 45 }, { speciesId: 'delftadon', level: 45 }, { speciesId: 'purladon', level: 46 }],
    rewardCoins: 5200, scaleToPlayer: 3,
  },
  // ---- trainers of the forest and the boneyard
  {
    id: 'egg-sitter-plume', name: 'Egg Sitter Plume', role: 'trainer', zone: 'fern-deep', x: X - 24.6, z: Z - 12.4, facing: E, sightRange: 5, folk: 'dodo-sitter',
    shirtColor: 0xe8c0a0, hatColor: 0xb06a4a, hairColor: 0xb8b0a8,
    dialogueBefore: [
      'Quiet! I am sitting. Somebody left eleven eggs here, and somebody has to sit on them. They are not mine. They are not even warm. One of them is a ball. But I am not getting up!',
      'For a battle I do not have to get up. That is what partners are for.',
    ],
    dialogueAfter: ['One of them moved! ...No. That was my leg, it has gone to sleep. But one day it will be one of them, and then I shall be here.'],
    party: [{ speciesId: 'resnip', level: 29 }, { speciesId: 'frillip', level: 37 }, { speciesId: 'scarvosaur', level: 39 }],
    rewardCoins: 2900, scaleToPlayer: 1,
  },
  {
    id: 'fern-counter-ilse', name: 'Fern Counter Ilse', role: 'trainer', zone: 'fern-deep', x: X + 7.4, z: Z - 23.2, facing: W, sightRange: 5,
    shirtColor: 0x5a8a4a, hatColor: 0xe0c890, hairColor: 0x6a4a2a,
    dialogueBefore: ['Four thousand and eleven, four thousand and twelve... Good morning! ...Four thousand and... Oh no. Oh NO. Good morning is not a number!'],
    dialogueAfter: ['Never mind. I start again from the beginning. The beginning is the nicest part anyway: you look at one single fern, and it is the first.'],
    party: [{ speciesId: 'budhorn', level: 29 }, { speciesId: 'cuppasaur', level: 37 }, { speciesId: 'tripetal', level: 39 }],
    rewardCoins: 3000, scaleToPlayer: 1,
  },
  {
    id: 'monster-painter-paolo', name: 'Monster Painter Paolo', role: 'trainer', zone: 'fern-deep', x: X + 26.0, z: Z - 6.6, facing: Math.PI, sightRange: 5,
    shirtColor: 0x3a6a9a, hatColor: 0xc23a3a, hairColor: 0x2a2422,
    dialogueBefore: [
      'Do not move! That expression! Such terror, such majesty! ...No, not you. The one behind you.',
      'I only paint monsters. The trouble is that they always turn out friendly. Look: that was supposed to be a ROAR. It looks as if it would like a biscuit. Come on, make my partners look fierce!',
    ],
    dialogueAfter: ['Did you see that face? Finally something wild! ...Oh. It is smiling. It has just lost, and it is smiling. Then I shall paint that. I shall call it "Monster, delighted".'],
    party: [{ speciesId: 'necklet', level: 30 }, { speciesId: 'gnashock', level: 38 }, { speciesId: 'stegosaucer', level: 40 }],
    rewardCoins: 3100, scaleToPlayer: 1,
  },
  {
    id: 'bone-polisher-bruno', name: 'Bone Polisher Bruno', role: 'trainer', zone: 'long-skeleton', x: X - 11.2, z: Z - 65.6, facing: E, sightRange: 5,
    shirtColor: 0x8a6a9a, hatColor: 0xf0ead8, hairColor: 0x4a4a50,
    dialogueBefore: [
      'Shoes off! I have polished this skeleton from the tail up to here. Eleven years. Up at the front it is still quite dull, but at the back you can see your face in it!',
      'And now somebody comes along and walks through the ribs with DUST on their feet. That calls for a battle, or for a mop. I only have the one mop.',
    ],
    dialogueAfter: ['A fingerprint. Right here, on rib number four. ...You know what? I am going to leave it. Then one can see that somebody was here.'],
    party: [{ speciesId: 'ambite', level: 38 }, { speciesId: 'scarvosaur', level: 39 }, { speciesId: 'gnashock', level: 41 }],
    rewardCoins: 3300, scaleToPlayer: 1,
  },
  {
    id: 'tar-wader-tuula', name: 'Tar Wader Tuula', role: 'trainer', zone: 'long-skeleton', x: X + 15.8, z: Z - 66.4, facing: W, sightRange: 5,
    shirtColor: 0xd8a03a, hatColor: 0x2f6b6b, hairColor: 0xe8d8a8,
    dialogueBefore: [
      'Good day. I am standing here because I want to. Not because I am stuck. ...All right, I was stuck. This pond has got twelve pairs of my boots by now!',
      'It keeps everything that falls into it. For ever. If I win, you lend me your boots. If you win, I shall tell you what is lying at the bottom!',
    ],
    dialogueAfter: ['At the bottom there is a footprint. A big one, and next to it a very small one. Somebody took somebody along for a walk. And the tar has been taking care of that ever since. Also of my boots.'],
    party: [{ speciesId: 'mufflong', level: 38 }, { speciesId: 'tripetal', level: 39 }, { speciesId: 'stegosaucer', level: 41 }],
    rewardCoins: 3400, scaleToPlayer: 1,
  },
  {
    id: 'weather-watcher-drizzle', name: 'Weather Watcher Drizzle', role: 'trainer', zone: 'long-skeleton', x: X + 8.6, z: Z - 76.6, facing: W, sightRange: 5, folk: 'dodo-watch',
    shirtColor: 0x5a7a9a, hatColor: 0xe8d048, hairColor: 0x78828c,
    dialogueBefore: [
      'Stop! Look up! ...All clear. You may go on. I am the weather watcher. Rain, wind, falling stones. Mostly falling stones. The last one was a bit of a nuisance.',
      'Back then nobody was looking. Everybody said: oh look, how pretty, a second sun. So now I look. Every day. My neck is stiff, but nothing has fallen down since! Now for a drill!',
    ],
    dialogueAfter: ["Very good reactions! If it does come, you run to the left. We dodos run to the right. Then at least we are not standing in each other's way."],
    party: [{ speciesId: 'tripetal', level: 43 }, { speciesId: 'gnashock', level: 43 }, { speciesId: 'purladon', level: 45 }],
    rewardCoins: 4000, scaleToPlayer: 1,
  },
  {
    id: 'warden-dodora', name: 'Warden Dodora', role: 'gym-leader', zone: 'big-step', x: X, z: Z - 115.4, facing: 0, folk: 'dodo-warden',
    shirtColor: 0x4a7a5a, hatColor: 0xe0a83a, hairColor: 0xc4ccd0,
    dialogueBefore: [
      'There you are. You are standing in the last footprint of the last big one. They walked up to the water, and they said: we are only going round the corner for a moment. That was yesterday.',
      'I am Dodora. I am keeping this place free for them, so that they can find the way back. You are much too small to be one of them. But you do stamp rather nicely. Show me how heavy your steps are!',
    ],
    dialogueAfter: ['The ground shook! Just like yesterday! And that was... that was YOU? No. Wait. That was your partner. And mine. And all of those in the tall grass.', 'They never left. They only became smaller, so that they would fit into the world a bit better. And I have been looking up the whole time! ...Here, take the Fossil Crest. And please walk softly through the village. This morning somebody knocked. From inside the Big Egg.'],
    party: [{ speciesId: 'voltooth', level: 47 }, { speciesId: 'delftadon', level: 47 }, { speciesId: 'dahliatops', level: 48 }, { speciesId: 'brontowool', level: 49 }, { speciesId: 'tyramber', level: 51 }],
    rewardCoins: 9900, badgeReward: 'Fossil Crest', scaleToPlayer: 3,
  },
];

export const DALE_SIGNS: SignDefinition[] = [
  { id: 'sign-stillhere', x: X - 6.4, z: Z + 40.4, title: 'STILLHERE', lines: ['STILLHERE — Village of the dodos. We are open. We have always been open.', 'North: Fern Deep. Further on: the Long Skeleton and the Big Step.'] },
  { id: 'sign-big-egg', x: X + 3.4, z: Z + 31.8, title: 'THE BIG EGG', lines: ['THE BIG EGG — Hatches today. (Please do not take this sign down. It is right every day until it is right.)'] },
  { id: 'sign-fern', x: X - 5.6, z: Z - 6.8, title: 'FERN DEEP', lines: ['FERN DEEP — If you get lost, follow the sound of somebody counting.'] },
  { id: 'sign-skeleton', x: X - 6.0, z: Z - 56.8, title: 'THE LONG SKELETON', lines: ['THE LONG SKELETON — Sixty metres from the nose to the tip of the tail. You came in at the tip of the tail. Please do not tickle.'] },
  { id: 'sign-tar', x: X + 18.4, z: Z - 71.6, title: 'THE TAR', lines: ['THE TAR — It keeps everything. Lost boots: ask Tuula. Lost time: we are sorry.'] },
  { id: 'sign-step', x: X + 6.0, z: Z - 85.2, title: 'THE BIG STEP', lines: ['THE BIG STEP — Warden: Dodora. Way in through the mouth. It is quite safe, it has already eaten. A long time ago.', 'Recommended team level: 46 and up.'] },
];

import type { GrassPatchDefinition, NpcDefinition, Rect2D, SignDefinition, ZoneBounds } from '../types/game';

/*
 * Mount Mumble: a village on the warm side of a volcano, reached with Tunnel Guide Bruna through an old lava tube
 * in Ember Pass, once the Brass Crest is held. South to north: Scoria, black stone houses under roofs of turf round
 * the great kettle; a river of lava; the Painted Springs with the Great Eye to the west and the red moss to the
 * east; Blackglass Field; and through a cleft in the rim the Hall of the Crater, a floor of basalt columns in the
 * middle of the lake of lava. It lies at z < -1250, south of the Winding Vale, away from everything else.
 * Plain data: everything that has to know the shape of the mountain reads it from here.
 */

/** Middle of the road up the mountain; the whole region is laid out round it. */
export const VOLCANO = { x: 0, z: -1500 };
const X = VOLCANO.x;
const Z = VOLCANO.z;

export function isInVolcano(z: number): boolean {
  return z < -1250 && z > -1750;
}

export const TUBE_OUT = 'tunnel-guide-bruna';
export const TUBE_HOME = 'tunnel-guide-bruna-scoria';
/** Where the lava tube lets the player out, in Scoria and back in Ember Pass. */
export const VOLCANO_ARRIVAL = { x: X - 17.6, z: Z + 37.4, facing: Math.PI - 0.3 };
export const PASS_LANDING = { x: 90.4, z: -86.4, facing: Math.PI / 2 };
/** The mouths of the lava tube: the one in Ember Pass opens to the west, the one in Scoria to the east. */
export const PASS_MOUTH = { x: 96.4, z: -86.4, turn: -Math.PI / 2 };
export const SCORIA_MOUTH = { x: X - 25.4, z: Z + 34.6, turn: Math.PI / 2 };

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
const box = (x0: number, x1: number, z0: number, z1: number): Box => ({ minX: X + x0, maxX: X + x1, minZ: Z + z0, maxZ: Z + z1 });
/** Solid ground people walk on. */
export const VOLCANO_LAND = {
  village: box(-24, 24, 8.4, 44),
  springs: box(-24, 24, -30, -1.4),
  eye: box(-48, -23.6, -28, -4),
  moss: box(23.6, 47, -26, -3),
  neck: box(-4, 4, -37, -29.6),
  glass: box(-22, 22, -66, -36.6),
  cleft: box(-4, 4, -82.4, -65.6),
  hall: box(-13, 13, -108, -82),
};
/** Bridges over the river of lava: the first one built of black stone, the other an arch the lava left behind. */
export const VOLCANO_BRIDGES: readonly Rect2D[] = [
  { x: X, z: Z + 3.5, w: 5.2, d: 10.6 },
  { x: X - 15.4, z: Z + 3.5, w: 3.4, d: 10.6 },
];
/** Everywhere people can walk. */
export const VOLCANO_WALKABLE: readonly Box[] = [
  ...Object.values(VOLCANO_LAND),
  ...VOLCANO_BRIDGES.map((b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 })),
];
/** The middle of the river of lava, from the flank in the east to the plain in the west, and how wide it is from the middle. */
export const LAVA_RIVER: { line: readonly (readonly [number, number])[]; half: number } = {
  half: 3.0, line: [[X + 150, Z - 34], [X + 96, Z - 20], [X + 62, Z - 0.5], [X + 44, Z + 3.5], [X - 44, Z + 3.5], [X - 74, Z + 10], [X - 160, Z + 30]],
};
/** The crater: middle of the lake of lava, its radius, and the height of the rim. */
export const CRATER = { x: X, z: Z - 95, r: 25, rim: 27 };
/** Lava that comes down over rock: x, z, the way it faces, width, height of the edge. The first one is behind the Warden. */
export const LAVA_FALLS: readonly { x: number; z: number; turn: number; w: number; h: number }[] = [
  { x: X, z: Z - 121.6, turn: 0, w: 7, h: 19 },
  { x: X + 23.4, z: Z - 58.6, turn: -Math.PI / 2, w: 3.4, h: 9.5 },
];
/** Pools of hot water: x, z, radius, and what the water looks like. The first one is the Great Eye. */
export const HOT_POOLS: readonly { x: number; z: number; r: number; kind: 'eye' | 'bath' | 'spring' | 'egg' }[] = [
  { x: X - 36, z: Z - 14.4, r: 7.0, kind: 'eye' },
  { x: X - 13, z: Z - 7.6, r: 3.4, kind: 'bath' },
  { x: X + 12.8, z: Z - 22.6, r: 3.0, kind: 'spring' },
  { x: X + 42.6, z: Z - 9.6, r: 2.6, kind: 'spring' },
  { x: X + 12.6, z: Z + 13.2, r: 1.7, kind: 'egg' },
];
/** The pool of lava below the fall in Blackglass Field. */
export const GLASS_POOL = { x: X + 18.4, z: Z - 58.6, r: 3.5 };

export interface VolcanoHouse extends Rect2D { h: number; paint: number; door: 'west' | 'east'; kind: 'healer' | 'shop' | 'kitchen' }
export const VOLCANO_HOUSES: readonly VolcanoHouse[] = [
  { x: X - 19.6, z: Z + 18, w: 8, d: 9, h: 5.0, paint: 0x2f8a86, door: 'east', kind: 'healer' },
  { x: X + 19.8, z: Z + 34, w: 8, d: 9, h: 5.0, paint: 0xc8542c, door: 'west', kind: 'shop' },
  { x: X + 19.8, z: Z + 18.4, w: 8, d: 9.4, h: 5.4, paint: 0xd89a2c, door: 'west', kind: 'kitchen' },
];
/** The great kettle in the middle of the village, over a crack that never goes out. */
export const KETTLE = { x: X, z: Z + 26, r: 2.2 };
export const LAVA_STALL: Rect2D & { cloth: number } = { x: X + 10.4, z: Z + 31.6, w: 2, d: 3.2, cloth: 0xb8432c };
/** A long stone bench round an open fire, where the village has supper. */
export const SUPPER_FIRE = { x: X - 10.6, z: Z + 31.4, r: 1.5 };
/** Spires of black glass: x, z, radius, height. */
export const GLASS_SPIRES: readonly (readonly [number, number, number, number])[] = [
  [X - 9.4, Z - 42.6, 1.3, 5.6], [X + 7.6, Z - 38.8, 1.0, 4.2], [X - 18.6, Z - 45.4, 1.5, 7.4], [X + 7.8, Z - 60.4, 1.2, 5.2], [X - 7.8, Z - 62.8, 1.0, 4.0], [X + 20.2, Z - 40.0, 1.3, 6.4],
];
/** Clumps of six-sided columns that people walk round: x, z, radius, height. */
export const COLUMN_CLUMPS: readonly (readonly [number, number, number, number])[] = [
  [X + 21, Z - 5.0, 1.6, 3.2], [X - 21.4, Z - 27.0, 1.7, 3.6], [X + 26.4, Z - 23.6, 1.5, 2.6], [X - 46, Z - 5.8, 1.5, 3.4], [X + 21.6, Z - 27.6, 1.4, 3.0],
];
/** Old stones with a bowl of embers on top, round the floor of the hall. */
export const EMBER_BOWLS: readonly (readonly [number, number])[] = ([[-11.2, -84.0], [11.2, -84.0], [-11.8, -95], [11.8, -95], [-11.2, -106.0], [11.2, -106.0]] as const).map(([x, z]) => [X + x, Z + z]);
/** The Warden's tea table, beside the place where Brann stands. */
export const TEA_TABLE: Rect2D = { x: X + 4.4, z: Z - 105.2, w: 2.2, d: 1.4 };
/** The figure in the floor of the hall. */
export const FIRE_WHEEL = { x: X, z: Z - 95, r: 8.4 };

/** Lanterns on posts of basalt: [x, z]. */
export const VOLCANO_LAMPS: readonly (readonly [number, number])[] = [
  [X - 21, Z + 41.4], [X - 13.4, Z + 39.6], [X + 12.6, Z + 39.6], [X - 6.6, Z + 33.4], [X + 6.6, Z + 33.4], [X - 13.0, Z + 24.4], [X + 13.4, Z + 25.8], [X - 6.2, Z + 16.4], [X + 6.2, Z + 16.4],
  [X - 3.8, Z + 9.6], [X + 3.8, Z + 9.6], [X - 3.8, Z - 2.6], [X + 3.8, Z - 2.6], [X - 18.2, Z - 2.6], [X - 3.2, Z - 15.4], [X + 3.2, Z - 24.6], [X - 25.4, Z - 15.6], [X + 24.6, Z - 10.4], [X + 35.4, Z - 4.4], [X - 27.6, Z - 25.4],
  [X - 5.0, Z - 38.4], [X + 5.0, Z - 49.4], [X - 5.0, Z - 58.4],
];

const collide = ({ x, z, w, d }: Rect2D): Rect2D => ({ x, z, w, d });
/** A round thing as three boxes laid over each other. */
const round = (x: number, z: number, r: number): Rect2D[] => [{ x, z, w: r * 1.96, d: r * 0.8 }, { x, z, w: r * 0.8, d: r * 1.96 }, { x, z, w: r * 1.5, d: r * 1.5 }];
export const VOLCANO_COLLIDERS: readonly Rect2D[] = [
  ...VOLCANO_HOUSES.map(collide),
  { x: KETTLE.x, z: KETTLE.z, w: KETTLE.r * 2, d: KETTLE.r * 2 },
  collide(LAVA_STALL),
  { x: SUPPER_FIRE.x, z: SUPPER_FIRE.z, w: SUPPER_FIRE.r * 2, d: SUPPER_FIRE.r * 2 },
  ...HOT_POOLS.flatMap((p) => round(p.x, p.z, p.r)),
  ...round(GLASS_POOL.x, GLASS_POOL.z, GLASS_POOL.r + 0.5),
  ...GLASS_SPIRES.map(([x, z, r]) => ({ x, z, w: r * 1.8, d: r * 1.8 })),
  ...COLUMN_CLUMPS.map(([x, z, r]) => ({ x, z, w: r * 1.9, d: r * 1.9 })),
  ...EMBER_BOWLS.map(([x, z]) => ({ x, z, w: 1.5, d: 1.5 })),
  TEA_TABLE,
  ...VOLCANO_LAMPS.map(([x, z]) => ({ x, z, w: 0.5, d: 0.5 })),
];

export const VOLCANO_ZONES: ZoneBounds[] = [
  { id: 'scoria', name: 'Scoria', subtitle: 'Village on the Warm Side', music: 'town', minX: X - 60, maxX: X + 60, minZ: Z + 3.5, maxZ: Z + 70 },
  { id: 'painted-springs', name: 'The Painted Springs', subtitle: 'Every Colour, and All of Them Hot', music: 'route', minX: X - 60, maxX: X + 60, minZ: Z - 33, maxZ: Z + 3.5 },
  { id: 'blackglass-field', name: 'Blackglass Field', subtitle: 'The Night, Broken into Pieces', music: 'route', minX: X - 40, maxX: X + 40, minZ: Z - 69, maxZ: Z - 33 },
  { id: 'crater-hall', name: 'Hall of the Crater', subtitle: 'Hearth of the Mountain Warden', music: 'route', minX: X - 40, maxX: X + 40, minZ: Z - 130, maxZ: Z - 69 },
];

export const VOLCANO_PATCHES: GrassPatchDefinition[] = [
  {
    id: 'grass-ps-1', zone: 'painted-springs', x: X + 12.8, z: Z - 11, w: 10.4, d: 8.6,
    encounters: [
      { speciesId: 'capybub', minLevel: 28, maxLevel: 29, weight: 36 },
      { speciesId: 'pebblamb', minLevel: 28, maxLevel: 29, weight: 34 },
      { speciesId: 'simmerbara', minLevel: 32, maxLevel: 33, weight: 12 },
    ],
  },
  {
    id: 'grass-ps-2', zone: 'painted-springs', x: X - 12.6, z: Z - 21, w: 11, d: 8.8,
    encounters: [
      { speciesId: 'smolotl', minLevel: 28, maxLevel: 29, weight: 28 },
      { speciesId: 'capybub', minLevel: 28, maxLevel: 29, weight: 24 },
      { speciesId: 'basalamb', minLevel: 32, maxLevel: 33, weight: 16 },
      { speciesId: 'coilusk', minLevel: 32, maxLevel: 33, weight: 5 },
    ],
  },
  {
    id: 'grass-ps-3', zone: 'painted-springs', x: X - 38, z: Z - 25, w: 14, d: 5,
    encounters: [
      { speciesId: 'smolotl', minLevel: 28, maxLevel: 29, weight: 24 },
      { speciesId: 'kindlotl', minLevel: 32, maxLevel: 33, weight: 26 },
      { speciesId: 'simmerbara', minLevel: 32, maxLevel: 33, weight: 18 },
      { speciesId: 'capyburn', minLevel: 36, maxLevel: 37, weight: 5 },
    ],
  },
  {
    id: 'grass-ps-4', zone: 'painted-springs', x: X + 34.4, z: Z - 18.4, w: 12, d: 9,
    encounters: [
      { speciesId: 'pebblamb', minLevel: 28, maxLevel: 29, weight: 20 },
      { speciesId: 'basalamb', minLevel: 32, maxLevel: 33, weight: 30 },
      { speciesId: 'kindlotl', minLevel: 32, maxLevel: 33, weight: 18 },
      { speciesId: 'ramparock', minLevel: 36, maxLevel: 37, weight: 5 },
    ],
  },
  {
    id: 'grass-bg-1', zone: 'blackglass-field', x: X - 15, z: Z - 56, w: 9.4, d: 10,
    encounters: [
      { speciesId: 'pumiglet', minLevel: 28, maxLevel: 29, weight: 30 },
      { speciesId: 'scorihog', minLevel: 32, maxLevel: 33, weight: 26 },
      { speciesId: 'kindlotl', minLevel: 32, maxLevel: 33, weight: 16 },
      { speciesId: 'hogsidian', minLevel: 36, maxLevel: 37, weight: 5 },
    ],
  },
  {
    id: 'grass-bg-2', zone: 'blackglass-field', x: X + 14.4, z: Z - 47.8, w: 8.8, d: 9,
    encounters: [
      { speciesId: 'scorihog', minLevel: 32, maxLevel: 33, weight: 30 },
      { speciesId: 'basalamb', minLevel: 32, maxLevel: 33, weight: 18 },
      { speciesId: 'hogsidian', minLevel: 36, maxLevel: 37, weight: 6 },
      { speciesId: 'blazolotl', minLevel: 36, maxLevel: 37, weight: 5 },
      { speciesId: 'ramparock', minLevel: 36, maxLevel: 37, weight: 5 },
    ],
  },
];

const W = -Math.PI / 2;
const E = Math.PI / 2;

export const VOLCANO_NPCS: NpcDefinition[] = [
  // ---- the lava tube
  {
    id: TUBE_OUT, name: 'Tunnel Guide Bruna', role: 'villager', zone: 'ember-pass', x: 92.2, z: -83.6, facing: W,
    shirtColor: 0x7a4a2c, hatColor: 0xd89a2c, hairColor: 0x2a1812,
    dialogueBefore: ['Behind me is a tunnel that the lava dug, all by itself, and then forgot about. I know every bend of it. Outside, I get lost.'],
  },
  {
    id: TUBE_HOME, name: 'Tunnel Guide Bruna', role: 'villager', zone: 'scoria', x: X - 20.6, z: Z + 38.6, facing: E,
    shirtColor: 0x7a4a2c, hatColor: 0xd89a2c, hairColor: 0x2a1812,
    dialogueBefore: ['Back to Ember Pass? Good. It was getting much too bright out here.'],
  },
  // ---- Scoria
  {
    id: 'volcano-medic', name: 'Healer Sven', role: 'nurse', zone: 'scoria', x: X - 14.2, z: Z + 18, facing: E,
    shirtColor: 0xa7e8bd, hatColor: 0xffffff, hairColor: 0xc8a25a,
    dialogueBefore: ['Warm stones on the back, warm soup in the belly. Then the medicine. By then most of them do not need it any more.'],
  },
  {
    id: 'volcano-trader', name: 'Shopkeeper Olga', role: 'merchant', zone: 'scoria', x: X + 14.4, z: Z + 34, facing: W,
    shirtColor: 0xc8542c, hatColor: 0x3a2a20, hairColor: 0xb0b0b0,
    dialogueBefore: ['Nothing in this shop can burn. I checked. That is why there is so little in it.'],
  },
  {
    id: 'mountain-listener-ambra', name: 'Mountain Listener Ambra', role: 'villager', zone: 'scoria', x: X - 8.6, z: Z + 13.4, facing: E,
    shirtColor: 0x6a3a5a, hairColor: 0xe4e2de,
    dialogueBefore: [
      'Ssh. He is mumbling again. People think a volcano roars. Hardly ever. Mostly he talks to himself, like my husband did.',
      'Go north over the river, past the springs and through Blackglass Field. Warden Brann sits in the crater. He is the only one the mountain listens to.',
    ],
  },
  {
    id: 'egg-cook-mette', name: 'Egg Cook Mette', role: 'villager', zone: 'scoria', x: X + 14.0, z: Z + 17.2, facing: W,
    shirtColor: 0xf0e2c8, hatColor: 0xffffff, hairColor: 0xd8a03a,
    dialogueBefore: ['Six minutes in the blue pool, four minutes in the green one. And in the orange one... we do not talk about the orange one.'],
  },
  {
    id: 'roof-gardener-lisbet', name: 'Roof Gardener Lisbet', role: 'villager', zone: 'scoria', x: X - 12.6, z: Z + 26.8, facing: E,
    shirtColor: 0x4a7a3c, hatColor: 0xc8b078, hairColor: 0xa8481c,
    dialogueBefore: ['Grass on the roof keeps the warm in and the ash out. The only trouble is, on Saturdays I have to mow my house.'],
  },
  {
    id: 'volcano-kid-timo', name: 'Little Timo', role: 'villager', zone: 'scoria', x: X + 5.0, z: Z + 29.8, facing: W,
    shirtColor: 0xd84a2c, hairColor: 0x3a2418,
    dialogueBefore: ['The floor is lava! ...No, really. Over there, behind the lamps. Mum says I may only play it on this side.'],
  },
  {
    id: 'bath-keeper-onni', name: 'Bath Keeper Onni', role: 'villager', zone: 'painted-springs', x: X - 7.6, z: Z - 5.4, facing: E,
    shirtColor: 0x3a8a9a, hairColor: 0x9a9690,
    dialogueBefore: ['Three rules. No running. No splashing. And nobody wakes the Capybub. It paid for the whole day.'],
  },
  // ---- Vika, the rival of the mountain: loses her temper about everything, and is learning to let it out in small puffs
  {
    id: 'vika-springs', name: 'Vika', role: 'trainer', zone: 'painted-springs', x: X + 3.4, z: Z - 7.4, facing: W, sightRange: 4.5,
    shirtColor: 0xc8302a, hairColor: 0xd8541c,
    dialogueBefore: ['WHAT are you looking at? I am NOT shouting! THIS is shouting! And my shoelace is open, and I am NOT going to tie it!', 'You are standing exactly where I wanted to be angry! Battle! NOW!'],
    dialogueAfter: ['I lost?! I LOST?! AAARGH! ...Where is that pool? I have to put my head in it.'],
    party: [{ speciesId: 'kindlotl', level: 36 }, { speciesId: 'basalamb', level: 36 }, { speciesId: 'scorihog', level: 37 }],
    rewardCoins: 3000, scaleToPlayer: 1,
  },
  {
    id: 'vika-glass', name: 'Vika', role: 'trainer', zone: 'blackglass-field', x: X + 2.4, z: Z - 45.4, facing: W, sightRange: 4.5,
    shirtColor: 0xc8302a, hairColor: 0xd8541c, requiresDefeated: 'vika-springs',
    dialogueBefore: ['One. Two. Three. Four... ARGH! Ambra says I should count to ten before I speak. I have never seen the five.', 'You are never angry. Never! Do you know how angry that makes me? Come here!'],
    dialogueAfter: ['Five. Six. Hey! Did you hear that? I lost, and I got to SIX!'],
    party: [{ speciesId: 'scorihog', level: 39 }, { speciesId: 'capyburn', level: 39 }, { speciesId: 'ramparock', level: 40 }, { speciesId: 'blazolotl', level: 40 }],
    rewardCoins: 3600, scaleToPlayer: 2,
  },
  {
    id: 'vika-crater', name: 'Vika', role: 'trainer', zone: 'crater-hall', x: X + 2.8, z: Z - 85.0, facing: W, sightRange: 4.5,
    shirtColor: 0xc8302a, hairColor: 0xd8541c, requiresDefeated: 'vika-glass',
    dialogueBefore: ['I asked the mountain how he does it. He is full of fire, and still flowers grow on him.', 'He lets out a little every day. He mumbles. So I tried it. Hmpf. Hmpf. It works! Now fight me, and I promise to mumble.'],
    dialogueAfter: ['Hmpf. ...And that was all. It is gone. I am a bit sad, and that is fine as well.', 'Brann is waiting. If he offers you tea, blow on it first. He never warns anybody.'],
    party: [{ speciesId: 'hogsidian', level: 43 }, { speciesId: 'geysabara', level: 44 }, { speciesId: 'obsidram', level: 44 }, { speciesId: 'magmolotl', level: 45 }],
    rewardCoins: 4400, scaleToPlayer: 3,
  },
  // ---- trainers of the springs, the black glass and the crater
  {
    id: 'ash-sweeper-nils', name: 'Ash Sweeper Nils', role: 'trainer', zone: 'painted-springs', x: X - 4.6, z: Z - 13.2, facing: E, sightRange: 5,
    shirtColor: 0x7a7a7e, hatColor: 0x3a3a3e, hairColor: 0x6a4a2c,
    dialogueBefore: ['I sweep the ash off the path. Then the mountain sneezes. Then I sweep the ash off the path. It is steady work.'],
    dialogueAfter: ['Swept away! Me, of all people. Could you say that again slowly? I want to tell the broom.'],
    party: [{ speciesId: 'pebblamb', level: 29 }, { speciesId: 'kindlotl', level: 36 }, { speciesId: 'scorihog', level: 36 }],
    rewardCoins: 2300, scaleToPlayer: 1,
  },
  {
    id: 'spring-painter-ines', name: 'Spring Painter Ines', role: 'trainer', zone: 'painted-springs', x: X - 26.2, z: Z - 9.4, facing: W, sightRange: 5,
    shirtColor: 0x3a9aa8, hatColor: 0xd8542c, hairColor: 0x20140f,
    dialogueBefore: ['Blue, green, yellow, orange, rust. People ask me whether I painted the Great Eye. No. I only sign it now and then.'],
    dialogueAfter: ['What a picture! You, winning, in front of all that orange. Hold still. No? Then I shall paint you blurred.'],
    party: [{ speciesId: 'capybub', level: 29 }, { speciesId: 'simmerbara', level: 36 }, { speciesId: 'blazolotl', level: 39 }],
    rewardCoins: 2400, scaleToPlayer: 1,
  },
  {
    id: 'fire-walker-teo', name: 'Fire Walker Teo', role: 'trainer', zone: 'painted-springs', x: X + 36.4, z: Z - 10.0, facing: W, sightRange: 5,
    shirtColor: 0xe8a03a, hairColor: 0x14100e,
    dialogueBefore: ['I walk over hot coals, barefoot. The secret is very simple: do not stop in the middle to think about it.'],
    dialogueAfter: ['Ouch, ouch, ouch. No, not the coals. The battle.'],
    party: [{ speciesId: 'blazoon', level: 35 }, { speciesId: 'basalamb', level: 36 }, { speciesId: 'capyburn', level: 39 }],
    rewardCoins: 2500, scaleToPlayer: 1,
  },
  {
    id: 'lava-fisher-rurik', name: 'Lava Fisher Rurik', role: 'trainer', zone: 'blackglass-field', x: X + 12.6, z: Z - 57.4, facing: E, sightRange: 5,
    shirtColor: 0x4a5a6a, hatColor: 0x8a6a3a, hairColor: 0xb0a89a,
    dialogueBefore: ['Eleven years I have been fishing in this lava, and never a bite. But then, nobody else has caught anything here either. So I am in the lead.'],
    dialogueAfter: ['You nearly pulled me in! Best day in eleven years.'],
    party: [{ speciesId: 'kindlotl', level: 37 }, { speciesId: 'blazolotl', level: 39 }, { speciesId: 'hogsidian', level: 40 }],
    rewardCoins: 2700, scaleToPlayer: 1,
  },
  {
    id: 'glass-walker-dunya', name: 'Glass Walker Dunya', role: 'trainer', zone: 'blackglass-field', x: X - 3.6, z: Z - 53.4, facing: E, sightRange: 5,
    shirtColor: 0x2a2a3a, hatColor: 0x6a4a8a, hairColor: 0x14100e,
    dialogueBefore: ['Every piece of black glass shows you a face. Be polite to it. Seven years of bad manners, that is what comes of breaking one.'],
    dialogueAfter: ['There, look. All the little faces are smiling. They were on your side the whole time.'],
    party: [{ speciesId: 'scorihog', level: 38 }, { speciesId: 'ramparock', level: 40 }, { speciesId: 'hogsidian', level: 40 }],
    rewardCoins: 2800, scaleToPlayer: 1,
  },
  {
    id: 'crater-keeper-solveig', name: 'Crater Keeper Solveig', role: 'trainer', zone: 'crater-hall', x: X - 5.8, z: Z - 88.4, facing: E, sightRange: 4.5,
    shirtColor: 0x8a3a2c, hatColor: 0xd8a03a, hairColor: 0xd8c08a,
    dialogueBefore: ['Every evening I look whether the crater is still there. It would be embarrassing if it was gone and nobody had noticed. Shall we warm up?'],
    dialogueAfter: ['Warm enough! Go to him. He has already put the kettle on.'],
    party: [{ speciesId: 'capyburn', level: 42 }, { speciesId: 'hogsidian', level: 42 }, { speciesId: 'magmolotl', level: 44 }],
    rewardCoins: 3400, scaleToPlayer: 1,
  },
  {
    id: 'warden-brann', name: 'Warden Brann', role: 'gym-leader', zone: 'crater-hall', x: X, z: Z - 104.2, facing: 0,
    shirtColor: 0x8a2c1c, hatColor: 0x2a2420, hairColor: 0x9a4a1c,
    dialogueBefore: [
      'Come closer. Mind the edge. I am Brann, and this is my mountain. Or I am his. We have never quite settled that. Tea?',
      'People ask whether I am not afraid of him. He is not angry. He is only warm inside, and does not always know where to put it. Come, show me where you put yours.',
    ],
    dialogueAfter: ['Look, he has gone quite still. He does that when he likes somebody.', 'Take the Crater Crest. And drink your tea, it is only now cool enough.'],
    party: [
      { speciesId: 'obsidram', level: 45 },
      { speciesId: 'geysabara', level: 45 },
      { speciesId: 'warthrock', level: 46 },
      { speciesId: 'calderam', level: 47 },
      { speciesId: 'volcaxol', level: 49 },
    ],
    rewardCoins: 8000, badgeReward: 'Crater Crest', scaleToPlayer: 3,
  },
];

export const VOLCANO_SIGNS: SignDefinition[] = [
  { id: 'sign-scoria', x: X - 10.6, z: Z + 40.6, title: 'SCORIA', lines: ['SCORIA — Please wipe your feet. Not because of the dirt. Because they may be on fire.', 'North over the bridge: the Painted Springs. Further on: Blackglass Field and the crater.'] },
  { id: 'sign-springs', x: X + 4.6, z: Z - 4.0, title: 'THE PAINTED SPRINGS', lines: ['THE PAINTED SPRINGS — West: the Great Eye. East: the red moss. Looking is free. Touching costs you a toe.'] },
  { id: 'sign-blackglass', x: X + 3.4, z: Z - 31.4, title: 'BLACKGLASS FIELD', lines: ['BLACKGLASS FIELD — Shoes on. All of them.'] },
  { id: 'sign-crater', x: X - 6.4, z: Z - 63.6, title: 'HALL OF THE CRATER', lines: ['HALL OF THE CRATER — Warden: Brann, Keeper of the Mountain.', 'Recommended team level: 43 and up. Recommended drink: water.'] },
];

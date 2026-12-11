import type { CreatureSpecies } from '../types/game';

// Pocket Valley's original creature roster. Ids are stable save keys; names and designs are the game's own.
export const CREATURES: Record<string, CreatureSpecies> = {
  sproutling: {
    id: 'sproutling', dexNumber: 1, name: 'Prickpod', type: 'grass',
    title: 'Cactus Sprout',
    description: 'A round little cactus that hides under a straw hat. It waddles toward sunny spots and hums when it rains.',
    baseStats: { hp: 48, atk: 50, def: 52, spd: 48 }, catchRate: 0.35, baseXpYield: 64,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'growl' }, { level: 4, moveId: 'vine-whip' }, { level: 7, moveId: 'leaf-shield' }, { level: 10, moveId: 'razor-leaf' }, { level: 16, moveId: 'solar-bloom' }],
    evolvesTo: 'floradon', evolveLevel: 10,
    palette: { primary: 0x6fae4a, secondary: 0xd9823b, accent: 0xb5462f, eye: 0x5b3a1e },
    scale: 1.0, isStarter: true,
  },
  floradon: {
    id: 'floradon', dexNumber: 2, name: 'Sombrillo', type: 'grass',
    title: 'Sombrero Cactus',
    description: 'It strides across the meadows on long thorny legs. Its wide hat shades smaller creatures on hot days.',
    baseStats: { hp: 74, atk: 76, def: 74, spd: 66 }, catchRate: 0.2, baseXpYield: 142,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'vine-whip' }, { level: 7, moveId: 'leaf-shield' }, { level: 10, moveId: 'razor-leaf' }, { level: 16, moveId: 'solar-bloom' }, { level: 22, moveId: 'quake-slam' }],
    evolvesTo: 'saguardian', evolveLevel: 22,
    palette: { primary: 0x6fae4a, secondary: 0xd9823b, accent: 0xb5462f, eye: 0x4a2d14 },
    scale: 1.25,
  },
  emberkit: {
    id: 'emberkit', dexNumber: 4, name: 'Cindrake', type: 'fire',
    title: 'Ember Whelp',
    description: 'A young dragon that still trips over its own wings. Tiny sparks pop from its nose when it laughs.',
    baseStats: { hp: 44, atk: 56, def: 44, spd: 60 }, catchRate: 0.35, baseXpYield: 64,
    learnset: [{ level: 1, moveId: 'scratch' }, { level: 1, moveId: 'growl' }, { level: 4, moveId: 'ember' }, { level: 7, moveId: 'quick-attack' }, { level: 10, moveId: 'flame-burst' }, { level: 16, moveId: 'inferno-rush' }],
    evolvesTo: 'pyrodrake', evolveLevel: 10,
    palette: { primary: 0xe8772e, secondary: 0x6b3a5a, accent: 0xff4b1f, eye: 0x1f5f6e },
    scale: 1.0, isStarter: true,
  },
  pyrodrake: {
    id: 'pyrodrake', dexNumber: 5, name: 'Pyrodrake', type: 'fire',
    title: 'Blaze Drake',
    description: 'Its wings glow like coals at dusk. It circles the valley peaks and dives to protect its friends.',
    baseStats: { hp: 68, atk: 84, def: 62, spd: 82 }, catchRate: 0.2, baseXpYield: 148,
    learnset: [{ level: 1, moveId: 'scratch' }, { level: 1, moveId: 'ember' }, { level: 7, moveId: 'quick-attack' }, { level: 10, moveId: 'flame-burst' }, { level: 16, moveId: 'inferno-rush' }, { level: 22, moveId: 'bite' }],
    evolvesTo: 'solardrake', evolveLevel: 22,
    palette: { primary: 0xd9652b, secondary: 0x6b3a5a, accent: 0xff5a1f, eye: 0xffc93c },
    scale: 1.25,
  },
  aquashell: {
    id: 'aquashell', dexNumber: 7, name: 'Finlet', type: 'water',
    title: 'Fin Pup',
    description: 'A bouncy pup with a sharp back fin. It skims across ponds and snaps playfully at raindrops.',
    baseStats: { hp: 50, atk: 48, def: 56, spd: 46 }, catchRate: 0.35, baseXpYield: 64,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'tail-whip' }, { level: 4, moveId: 'water-gun' }, { level: 7, moveId: 'defense-curl' }, { level: 10, moveId: 'bubble-beam' }, { level: 16, moveId: 'hydro-surge' }],
    evolvesTo: 'tidaltort', evolveLevel: 10,
    palette: { primary: 0x2aa9c9, secondary: 0xf2b63d, accent: 0x1b6f93, eye: 0x14213d },
    scale: 1.0, isStarter: true,
  },
  tidaltort: {
    id: 'tidaltort', dexNumber: 8, name: 'Tidejaw', type: 'water',
    title: 'Tide Shark',
    description: 'It walks the lakeshore on two strong legs and grins with rows of bright teeth. Surprisingly gentle with friends.',
    baseStats: { hp: 78, atk: 72, def: 82, spd: 60 }, catchRate: 0.2, baseXpYield: 148,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'water-gun' }, { level: 7, moveId: 'defense-curl' }, { level: 10, moveId: 'bubble-beam' }, { level: 16, moveId: 'hydro-surge' }, { level: 22, moveId: 'quake-slam' }],
    evolvesTo: 'leviajaw', evolveLevel: 22,
    palette: { primary: 0x2aa9c9, secondary: 0x7fe0e8, accent: 0x1b6f93, eye: 0x0d1b2a },
    scale: 1.25,
  },
  breezeling: {
    id: 'breezeling', dexNumber: 10, name: 'Plumpuff', type: 'wind',
    title: 'Puff Pigeon',
    description: 'A plump, sleepy bird that rolls more than it walks. A strong breeze can carry it for miles.',
    baseStats: { hp: 40, atk: 44, def: 38, spd: 62 }, catchRate: 0.65, baseXpYield: 56,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'gust' }, { level: 5, moveId: 'quick-attack' }, { level: 8, moveId: 'wing-slash' }],
    evolvesTo: 'galeplume', evolveLevel: 11,
    palette: { primary: 0x7a52b3, secondary: 0xf2b63d, accent: 0xc9b8ee, eye: 0x2b2d42 },
    scale: 0.9,
  },
  galeplume: {
    id: 'galeplume', dexNumber: 11, name: 'Galeplume', type: 'wind',
    title: 'Gale Pigeon',
    description: 'Its broad wings ride the wind without a single flap. It can hover in one spot through a storm.',
    baseStats: { hp: 62, atk: 70, def: 56, spd: 86 }, catchRate: 0.4, baseXpYield: 120,
    learnset: [{ level: 1, moveId: 'gust' }, { level: 1, moveId: 'quick-attack' }, { level: 8, moveId: 'wing-slash' }, { level: 14, moveId: 'gale-dive' }],
    palette: { primary: 0x7a52b3, secondary: 0xe6e0f5, accent: 0xf2b63d, eye: 0x1d3557 },
    scale: 1.2,
  },
  acornip: {
    id: 'acornip', dexNumber: 12, name: 'Grumlet', type: 'normal',
    title: 'Mohawk Imp',
    description: 'A grumpy little imp with a bright crest and one gold earring. It bounces in place when it wants a snack.',
    baseStats: { hp: 42, atk: 48, def: 48, spd: 52 }, catchRate: 0.68, baseXpYield: 54,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'tail-whip' }, { level: 4, moveId: 'defense-curl' }, { level: 7, moveId: 'bite' }, { level: 10, moveId: 'quick-attack' }],
    evolvesTo: 'oakquill', evolveLevel: 12,
    palette: { primary: 0x8fae3e, secondary: 0x2e8fc0, accent: 0xe8c33a, eye: 0x1b1f23 },
    scale: 0.85,
  },
  oakquill: {
    id: 'oakquill', dexNumber: 13, name: 'Grumbrute', type: 'normal',
    secondaryType: 'grass',
    title: 'Mace Brute',
    description: 'It swings its spiked club mostly to show off. Deep down it only fights to guard its favourite napping tree.',
    baseStats: { hp: 68, atk: 72, def: 78, spd: 58 }, catchRate: 0.38, baseXpYield: 120,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'bite' }, { level: 4, moveId: 'defense-curl' }, { level: 10, moveId: 'razor-leaf' }, { level: 15, moveId: 'stone-crash' }],
    palette: { primary: 0x8fae3e, secondary: 0x2e8fc0, accent: 0xb07a3a, eye: 0x1b1f23 },
    scale: 1.15,
  },
  mossbug: {
    id: 'mossbug', dexNumber: 14, name: 'Capling', type: 'grass',
    title: 'Little Toadstool',
    description: 'A shy mushroom that naps under its own blue cap. Butterflies like to rest on it.',
    baseStats: { hp: 46, atk: 40, def: 56, spd: 30 }, catchRate: 0.72, baseXpYield: 52,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'vine-whip' }, { level: 5, moveId: 'defense-curl' }, { level: 9, moveId: 'razor-leaf' }],
    evolvesTo: 'shroomshell', evolveLevel: 13,
    palette: { primary: 0x3f8fb0, secondary: 0xe8d2b0, accent: 0xf2b63d, eye: 0x1b1f23 },
    scale: 0.85,
  },
  shroomshell: {
    id: 'shroomshell', dexNumber: 15, name: 'Spikecap', type: 'grass',
    secondaryType: 'rock',
    title: 'Spiked Toadstool',
    description: 'Golden thorns stud its cap like a crown. It laughs loudly at its own jokes and uses the cap as an umbrella.',
    baseStats: { hp: 70, atk: 62, def: 88, spd: 34 }, catchRate: 0.36, baseXpYield: 124,
    learnset: [{ level: 1, moveId: 'vine-whip' }, { level: 1, moveId: 'defense-curl' }, { level: 9, moveId: 'razor-leaf' }, { level: 13, moveId: 'rock-throw' }, { level: 18, moveId: 'solar-bloom' }],
    evolvesTo: 'kingcap', evolveLevel: 24,
    palette: { primary: 0x2f7fa6, secondary: 0xe8d2b0, accent: 0xf2a52a, eye: 0x1b1f23 },
    scale: 1.15,
  },
  sparkmouse: {
    id: 'sparkmouse', dexNumber: 19, name: 'Buzzlet', type: 'electric',
    title: 'Spark Bee',
    description: 'A round bee whose stripes crackle with static. Fields of them blink in rhythm on summer nights.',
    baseStats: { hp: 42, atk: 52, def: 46, spd: 70 }, catchRate: 0.5, baseXpYield: 72,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'thunder-shock' }, { level: 5, moveId: 'quick-attack' }, { level: 9, moveId: 'spark-dash' }],
    evolvesTo: 'lumimoth', evolveLevel: 14,
    palette: { primary: 0xf2c230, secondary: 0x2b2b2b, accent: 0xfff3a8, eye: 0x0b132b },
    scale: 0.85,
  },
  lumimoth: {
    id: 'lumimoth', dexNumber: 20, name: 'Stormbuzz', type: 'electric',
    secondaryType: 'wind',
    title: 'Storm Bee',
    description: 'Its buzzing wings charge the air before a thunderstorm. A swarm of them makes the night sky flicker.',
    baseStats: { hp: 62, atk: 80, def: 58, spd: 96 }, catchRate: 0.3, baseXpYield: 140,
    learnset: [{ level: 1, moveId: 'thunder-shock' }, { level: 1, moveId: 'gust' }, { level: 9, moveId: 'spark-dash' }, { level: 14, moveId: 'thunderbolt' }, { level: 18, moveId: 'wing-slash' }],
    palette: { primary: 0xe8b020, secondary: 0x2b2b2b, accent: 0xfff3a8, eye: 0x231942 },
    scale: 1.2,
  },
  ripploon: {
    id: 'ripploon', dexNumber: 21, name: 'Frostlet', type: 'water',
    title: 'Snow Cub',
    description: 'A chubby snow cub that slides everywhere on its belly. It pouts when its snowballs melt.',
    baseStats: { hp: 54, atk: 46, def: 48, spd: 52 }, catchRate: 0.58, baseXpYield: 60,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'water-gun' }, { level: 5, moveId: 'growl' }, { level: 9, moveId: 'bubble-beam' }],
    evolvesTo: 'brinewal', evolveLevel: 16,
    palette: { primary: 0xe9f1f5, secondary: 0x4fb3d9, accent: 0x9fd8ee, eye: 0x181818 },
    scale: 0.9,
  },
  brinewal: {
    id: 'brinewal', dexNumber: 22, name: 'Glaciape', type: 'water',
    secondaryType: 'rock',
    title: 'Glacier Yeti',
    description: 'Frost gathers on its fur wherever it walks. One belly-flop from it can send waves across a whole lake.',
    baseStats: { hp: 92, atk: 78, def: 80, spd: 40 }, catchRate: 0.3, baseXpYield: 150,
    learnset: [{ level: 1, moveId: 'water-gun' }, { level: 1, moveId: 'growl' }, { level: 9, moveId: 'bubble-beam' }, { level: 16, moveId: 'rock-throw' }, { level: 20, moveId: 'hydro-surge' }],
    palette: { primary: 0xe9f1f5, secondary: 0x4fb3d9, accent: 0x2f8fc0, eye: 0x181818 },
    scale: 1.35,
  },
  cinderpup: {
    id: 'cinderpup', dexNumber: 23, name: 'Impkin', type: 'fire',
    title: 'Ember Imp',
    description: 'A mischievous little imp with a wobbly halo it found somewhere. It leaves warm trails in the air.',
    baseStats: { hp: 52, atk: 58, def: 48, spd: 52 }, catchRate: 0.45, baseXpYield: 74,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'ember' }, { level: 5, moveId: 'growl' }, { level: 9, moveId: 'flame-burst' }],
    evolvesTo: 'magmaboar', evolveLevel: 16,
    palette: { primary: 0xb8242c, secondary: 0x2b2b2b, accent: 0xff7a3c, eye: 0x1a1a1a },
    scale: 0.9,
  },
  magmaboar: {
    id: 'magmaboar', dexNumber: 24, name: 'Infernox', type: 'fire',
    secondaryType: 'rock',
    title: 'Lava Fiend',
    description: 'Its horns glow like coals and its pitchfork is always warm. It charges with a sound like rolling thunder.',
    baseStats: { hp: 86, atk: 94, def: 78, spd: 58 }, catchRate: 0.28, baseXpYield: 155,
    learnset: [{ level: 1, moveId: 'ember' }, { level: 1, moveId: 'tackle' }, { level: 9, moveId: 'flame-burst' }, { level: 16, moveId: 'stone-crash' }, { level: 20, moveId: 'inferno-rush' }],
    palette: { primary: 0xa81f28, secondary: 0x2b2b2b, accent: 0xff7a3c, eye: 0xffd166 },
    scale: 1.35,
  },
  pebblor: {
    id: 'pebblor', dexNumber: 25, name: 'Mosspeb', type: 'rock',
    title: 'Moss Pebble',
    description: 'A mossy stone with one curious eye. It rolls downhill for fun and waits patiently to be carried back up.',
    baseStats: { hp: 52, atk: 58, def: 74, spd: 34 }, catchRate: 0.5, baseXpYield: 70,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'defense-curl' }, { level: 4, moveId: 'rock-throw' }, { level: 9, moveId: 'stone-crash' }],
    evolvesTo: 'bouldillo', evolveLevel: 14,
    palette: { primary: 0x4f7a45, secondary: 0xdfe6e0, accent: 0x2f4f2e, eye: 0x1b1f23 },
    scale: 0.95,
  },
  bouldillo: {
    id: 'bouldillo', dexNumber: 26, name: 'Thornrock', type: 'rock',
    title: 'Thorn Boulder',
    description: 'Stone spikes cover its back like a mountain ridge. Mountain paths change shape after it rolls by.',
    baseStats: { hp: 78, atk: 86, def: 104, spd: 40 }, catchRate: 0.28, baseXpYield: 150,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'rock-throw' }, { level: 9, moveId: 'stone-crash' }, { level: 14, moveId: 'quake-slam' }],
    palette: { primary: 0x4f7a45, secondary: 0xd8dde2, accent: 0x2f4f2e, eye: 0x1b1f23 },
    scale: 1.3,
  },
  granitox: {
    id: 'granitox', dexNumber: 27, name: 'Skullgrim', type: 'rock',
    title: 'Bone Brute',
    description: 'It wears an old skull as a helmet and never takes it off. Patient as a boulder, until someone touches its club.',
    baseStats: { hp: 80, atk: 72, def: 96, spd: 40 }, catchRate: 0.25, baseXpYield: 140,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'defense-curl' }, { level: 5, moveId: 'rock-throw' }, { level: 9, moveId: 'stone-crash' }, { level: 13, moveId: 'quake-slam' }],
    palette: { primary: 0xd9c9a3, secondary: 0x8fae3e, accent: 0xc23a6b, eye: 0xf4a261 },
    scale: 1.35,
  },
  voltpaca: {
    id: 'voltpaca', dexNumber: 31, name: 'Voltrio', type: 'electric',
    secondaryType: 'normal',
    title: 'Three-Eyed Spark',
    description: 'Three eyes, three thoughts at once. Static builds under its spiky hat and will make your hair stand on end.',
    baseStats: { hp: 68, atk: 70, def: 60, spd: 80 }, catchRate: 0.3, baseXpYield: 130,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'thunder-shock' }, { level: 6, moveId: 'growl' }, { level: 10, moveId: 'spark-dash' }, { level: 16, moveId: 'thunderbolt' }],
    palette: { primary: 0xe8b92e, secondary: 0x8a7a55, accent: 0xfff3a8, eye: 0x1b1f23 },
    scale: 1.1,
  },
  zephyray: {
    id: 'zephyray', dexNumber: 34, name: 'Zephwing', type: 'wind',
    secondaryType: 'water',
    title: 'Sky Glider',
    description: 'It glides on warm updrafts over the lake with its tongue out, tasting the wind for rain.',
    baseStats: { hp: 64, atk: 60, def: 62, spd: 88 }, catchRate: 0.35, baseXpYield: 125,
    learnset: [{ level: 1, moveId: 'gust' }, { level: 1, moveId: 'water-gun' }, { level: 8, moveId: 'wing-slash' }, { level: 12, moveId: 'bubble-beam' }, { level: 18, moveId: 'gale-dive' }],
    palette: { primary: 0xd9457f, secondary: 0x2f8f9a, accent: 0xf2c9a0, eye: 0x0b132b },
    scale: 1.2,
  },
  cactoad: {
    id: 'cactoad', dexNumber: 35, name: 'Dartoad', type: 'grass',
    title: 'Dart Toad',
    description: 'A grumpy golden toad covered in ink-black spots. It stores rainwater in its cheeks and croaks before storms.',
    baseStats: { hp: 72, atk: 64, def: 70, spd: 38 }, catchRate: 0.45, baseXpYield: 100,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'vine-whip' }, { level: 6, moveId: 'leaf-shield' }, { level: 11, moveId: 'razor-leaf' }, { level: 16, moveId: 'solar-bloom' }],
    palette: { primary: 0xf2c230, secondary: 0x2b2b2b, accent: 0x6fae4a, eye: 0x2b2d42 },
    scale: 1.05,
  },
  wispflame: {
    id: 'wispflame', dexNumber: 38, name: 'Wispwick', type: 'fire',
    secondaryType: 'wind',
    title: 'Lantern Shade',
    description: 'A little floating shade that lives in old lanterns. It lights the way for lost travelers.',
    baseStats: { hp: 48, atk: 74, def: 46, spd: 80 }, catchRate: 0.4, baseXpYield: 112,
    learnset: [{ level: 1, moveId: 'ember' }, { level: 1, moveId: 'gust' }, { level: 8, moveId: 'quick-attack' }, { level: 12, moveId: 'flame-burst' }, { level: 18, moveId: 'gale-dive' }],
    evolvesTo: 'grimwick', evolveLevel: 20,
    palette: { primary: 0x3b2552, secondary: 0xf5f0ff, accent: 0xff9d3c, eye: 0x3d2c8d },
    scale: 0.9,
  },
  shockeel: {
    id: 'shockeel', dexNumber: 33, name: 'Zapfang', type: 'water',
    secondaryType: 'electric',
    title: 'Storm Hound',
    description: 'Its pointed ears pick up thunder from three valleys away. Sparks jump between its fangs when it howls.',
    baseStats: { hp: 66, atk: 80, def: 58, spd: 78 }, catchRate: 0.35, baseXpYield: 128,
    learnset: [{ level: 1, moveId: 'water-gun' }, { level: 1, moveId: 'thunder-shock' }, { level: 8, moveId: 'spark-dash' }, { level: 13, moveId: 'bubble-beam' }, { level: 18, moveId: 'thunderbolt' }],
    palette: { primary: 0x3f6fd0, secondary: 0xe8ecf2, accent: 0xd93a3a, eye: 0xffe347 },
    scale: 1.2,
  },
  crystalynx: {
    id: 'crystalynx', dexNumber: 42, name: 'Prismite', type: 'rock',
    secondaryType: 'electric',
    title: 'Prism Sprite',
    description: 'A rare sprite with crystal spines that split light into rainbows. It appears only to calm, patient trainers.',
    baseStats: { hp: 76, atk: 92, def: 82, spd: 96 }, catchRate: 0.15, baseXpYield: 190,
    learnset: [{ level: 1, moveId: 'bite' }, { level: 1, moveId: 'rock-throw' }, { level: 10, moveId: 'spark-dash' }, { level: 16, moveId: 'stone-crash' }, { level: 22, moveId: 'thunderbolt' }],
    palette: { primary: 0xb04fd0, secondary: 0xe6c8f5, accent: 0x7a3fb0, eye: 0x7209b7 },
    scale: 1.2,
  },
  nimbuluma: {
    id: 'nimbuluma', dexNumber: 43, name: 'Nimbuluma', type: 'wind',
    secondaryType: 'water',
    title: 'Cloud Guardian',
    description: 'The ancient guardian of Pocket Valley. Behind its painted mask it watches from the clouds and sings the rain into the fields.',
    baseStats: { hp: 110, atk: 90, def: 100, spd: 80 }, catchRate: 0.08, baseXpYield: 280,
    learnset: [{ level: 1, moveId: 'gust' }, { level: 1, moveId: 'water-gun' }, { level: 1, moveId: 'wing-slash' }, { level: 25, moveId: 'hydro-surge' }, { level: 25, moveId: 'gale-dive' }],
    palette: { primary: 0x2f8a4a, secondary: 0xd93a2a, accent: 0xf2c230, eye: 0x2b2d42 },
    scale: 1.7,
  },
  saguardian: {
    id: 'saguardian', dexNumber: 3, name: 'Saguardian', type: 'grass',
    title: 'Fiesta Guardian',
    description: 'Its golden hat blooms once it has grown strong enough to guard a whole meadow. Where it dances, flowers follow.',
    baseStats: { hp: 96, atk: 98, def: 96, spd: 76 }, catchRate: 0.1, baseXpYield: 212,
    learnset: [{ level: 1, moveId: 'vine-whip' }, { level: 7, moveId: 'leaf-shield' }, { level: 10, moveId: 'razor-leaf' }, { level: 16, moveId: 'solar-bloom' }, { level: 22, moveId: 'fiesta-bloom' }, { level: 26, moveId: 'quake-slam' }],
    palette: { primary: 0x2b7a4b, secondary: 0xe8b92e, accent: 0xd9648f, eye: 0x4a2d14 },
    scale: 1.5,
  },
  solardrake: {
    id: 'solardrake', dexNumber: 6, name: 'Solardrake', type: 'fire',
    secondaryType: 'wind',
    title: 'Sun Drake',
    description: 'Its tail burns like a small sun and its wings glow gold at dawn. One beat of them warms the whole valley.',
    baseStats: { hp: 88, atk: 106, def: 80, spd: 98 }, catchRate: 0.1, baseXpYield: 216,
    learnset: [{ level: 1, moveId: 'ember' }, { level: 7, moveId: 'quick-attack' }, { level: 10, moveId: 'flame-burst' }, { level: 16, moveId: 'inferno-rush' }, { level: 22, moveId: 'sunfall' }, { level: 26, moveId: 'gale-dive' }],
    palette: { primary: 0xb8261d, secondary: 0xf2a922, accent: 0xff7a1c, eye: 0xffc93c },
    scale: 1.55,
  },
  leviajaw: {
    id: 'leviajaw', dexNumber: 9, name: 'Leviajaw', type: 'water',
    title: 'Abyss Shark',
    description: 'The great sail on its back cuts the lake like a blade. It keeps its fiercest grin for anyone who troubles its friends.',
    baseStats: { hp: 100, atk: 94, def: 104, spd: 72 }, catchRate: 0.1, baseXpYield: 214,
    learnset: [{ level: 1, moveId: 'water-gun' }, { level: 7, moveId: 'defense-curl' }, { level: 10, moveId: 'bubble-beam' }, { level: 16, moveId: 'hydro-surge' }, { level: 22, moveId: 'abyss-tide' }, { level: 26, moveId: 'quake-slam' }],
    palette: { primary: 0x2a3f9a, secondary: 0x35e6d5, accent: 0xe8574a, eye: 0x0d1b2a },
    scale: 1.5,
  },
  kingcap: {
    id: 'kingcap', dexNumber: 16, name: 'Kingcap', type: 'grass',
    secondaryType: 'rock',
    title: 'Mushroom Monarch',
    description: 'It rules the forest floor with a spiked mallet and a very serious face. Every little Capling dreams of its wide blue crown.',
    baseStats: { hp: 96, atk: 90, def: 108, spd: 44 }, catchRate: 0.12, baseXpYield: 196,
    learnset: [{ level: 1, moveId: 'vine-whip' }, { level: 1, moveId: 'defense-curl' }, { level: 9, moveId: 'razor-leaf' }, { level: 13, moveId: 'rock-throw' }, { level: 18, moveId: 'solar-bloom' }, { level: 24, moveId: 'quake-slam' }],
    palette: { primary: 0x2f9ad6, secondary: 0xe6c8a0, accent: 0x6fae4a, eye: 0x2b2d42 },
    scale: 1.45,
  },
  hushlet: {
    id: 'hushlet', dexNumber: 17, name: 'Hushlet', type: 'normal',
    title: 'Sneak Sprout',
    description: 'It practises sneaking all day and still giggles at the wrong moment. The two sticks on its back are only for show. So far.',
    baseStats: { hp: 40, atk: 54, def: 40, spd: 68 }, catchRate: 0.5, baseXpYield: 66,
    learnset: [{ level: 1, moveId: 'scratch' }, { level: 1, moveId: 'tail-whip' }, { level: 5, moveId: 'quick-attack' }, { level: 9, moveId: 'bite' }, { level: 13, moveId: 'wing-slash' }],
    evolvesTo: 'hushblade', evolveLevel: 18,
    palette: { primary: 0x2b2b33, secondary: 0xd9b38c, accent: 0xe8a13a, eye: 0x1b1f23 },
    scale: 0.95,
  },
  hushblade: {
    id: 'hushblade', dexNumber: 18, name: 'Hushblade', type: 'normal',
    secondaryType: 'wind',
    title: 'Night Blade',
    description: 'Nobody hears it arrive and nobody sees it leave. It polishes its long blade by moonlight and bows before every match.',
    baseStats: { hp: 66, atk: 92, def: 60, spd: 98 }, catchRate: 0.22, baseXpYield: 152,
    learnset: [{ level: 1, moveId: 'scratch' }, { level: 1, moveId: 'quick-attack' }, { level: 9, moveId: 'bite' }, { level: 13, moveId: 'wing-slash' }, { level: 18, moveId: 'gale-dive' }, { level: 24, moveId: 'stone-crash' }],
    palette: { primary: 0x2b2b33, secondary: 0xd9b38c, accent: 0xc7ccd6, eye: 0x1b1f23 },
    scale: 1.25,
  },
  curlbud: {
    id: 'curlbud', dexNumber: 28, name: 'Curlbud', type: 'grass',
    title: 'Curl Bulb',
    description: 'A sleepy purple bulb with four curly shoots. The curls tighten when it is curious and droop when it wants a nap.',
    baseStats: { hp: 50, atk: 44, def: 50, spd: 46 }, catchRate: 0.55, baseXpYield: 60,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'growl' }, { level: 4, moveId: 'vine-whip' }, { level: 8, moveId: 'leaf-shield' }, { level: 12, moveId: 'razor-leaf' }],
    evolvesTo: 'vinewhorl', evolveLevel: 17,
    palette: { primary: 0x6b3fa0, secondary: 0x6fae4a, accent: 0xe6e0f5, eye: 0x1b1f23 },
    scale: 1.0,
  },
  vinewhorl: {
    id: 'vinewhorl', dexNumber: 29, name: 'Vinewhorl', type: 'grass',
    secondaryType: 'normal',
    title: 'Tendril Dancer',
    description: 'Its curls have grown into springy horns and wings. It twirls through the forest and leaves spirals in the moss.',
    baseStats: { hp: 82, atk: 78, def: 76, spd: 64 }, catchRate: 0.25, baseXpYield: 146,
    learnset: [{ level: 1, moveId: 'vine-whip' }, { level: 1, moveId: 'growl' }, { level: 8, moveId: 'leaf-shield' }, { level: 12, moveId: 'razor-leaf' }, { level: 17, moveId: 'bite' }, { level: 22, moveId: 'solar-bloom' }],
    palette: { primary: 0x6b3fa0, secondary: 0x6fae4a, accent: 0xe6e0f5, eye: 0x1b1f23 },
    scale: 1.25,
  },
  voltuno: {
    id: 'voltuno', dexNumber: 30, name: 'Voltuno', type: 'electric',
    title: 'One-Eyed Spark',
    description: 'One big eye, one thought at a time. It hovers under a pointy hat and hums like a kettle before it zaps.',
    baseStats: { hp: 44, atk: 46, def: 42, spd: 58 }, catchRate: 0.55, baseXpYield: 62,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'thunder-shock' }, { level: 6, moveId: 'growl' }, { level: 10, moveId: 'spark-dash' }],
    evolvesTo: 'voltpaca', evolveLevel: 14,
    palette: { primary: 0xe8b92e, secondary: 0x8a7a55, accent: 0xfff3a8, eye: 0x1b1f23 },
    scale: 0.85,
  },
  zapnib: {
    id: 'zapnib', dexNumber: 32, name: 'Zapnib', type: 'water',
    title: 'Storm Pup',
    description: 'It snaps at raindrops with its red beak and crackles when it sneezes. Puddles are its favourite place to nap.',
    baseStats: { hp: 46, atk: 52, def: 42, spd: 56 }, catchRate: 0.55, baseXpYield: 64,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'water-gun' }, { level: 6, moveId: 'thunder-shock' }, { level: 10, moveId: 'bite' }],
    evolvesTo: 'shockeel', evolveLevel: 15,
    palette: { primary: 0x3f6fd0, secondary: 0xe8ecf2, accent: 0xd93a3a, eye: 0xffe347 },
    scale: 0.95,
  },
  flapkin: {
    id: 'flapkin', dexNumber: 36, name: 'Flapkin', type: 'wind',
    title: 'Grin Bat',
    description: 'A little green bat that hangs under bridges and grins at everyone who passes. It loves being noticed.',
    baseStats: { hp: 44, atk: 50, def: 40, spd: 66 }, catchRate: 0.55, baseXpYield: 64,
    learnset: [{ level: 1, moveId: 'gust' }, { level: 1, moveId: 'growl' }, { level: 6, moveId: 'quick-attack' }, { level: 10, moveId: 'bite' }, { level: 14, moveId: 'wing-slash' }],
    evolvesTo: 'flapking', evolveLevel: 19,
    palette: { primary: 0x8fae3e, secondary: 0x7a3f6b, accent: 0xe8b92e, eye: 0x1b1f23 },
    scale: 0.9,
  },
  flapking: {
    id: 'flapking', dexNumber: 37, name: 'Flapking', type: 'wind',
    secondaryType: 'normal',
    title: 'Crowned Bat',
    description: 'It found a tiny crown and has not stopped laughing since. Its tongue hangs out when it dives, which is most of the time.',
    baseStats: { hp: 72, atk: 84, def: 62, spd: 90 }, catchRate: 0.22, baseXpYield: 150,
    learnset: [{ level: 1, moveId: 'gust' }, { level: 1, moveId: 'quick-attack' }, { level: 10, moveId: 'bite' }, { level: 14, moveId: 'wing-slash' }, { level: 19, moveId: 'gale-dive' }],
    palette: { primary: 0x8fae3e, secondary: 0x7a3f6b, accent: 0xe8b92e, eye: 0x1b1f23 },
    scale: 1.3,
  },
  grimwick: {
    id: 'grimwick', dexNumber: 39, name: 'Grimwick', type: 'fire',
    secondaryType: 'wind',
    title: 'Skull Lantern',
    description: 'It wears an old skull like a carnival mask and carries its flame inside. Lost travelers still follow it home safely.',
    baseStats: { hp: 68, atk: 98, def: 62, spd: 92 }, catchRate: 0.18, baseXpYield: 168,
    learnset: [{ level: 1, moveId: 'ember' }, { level: 1, moveId: 'gust' }, { level: 8, moveId: 'quick-attack' }, { level: 12, moveId: 'flame-burst' }, { level: 18, moveId: 'gale-dive' }, { level: 20, moveId: 'inferno-rush' }],
    palette: { primary: 0x3b2552, secondary: 0xe6d6b8, accent: 0xff9d3c, eye: 0x3d2c8d },
    scale: 1.15,
  },
  beadwing: {
    id: 'beadwing', dexNumber: 40, name: 'Beadwing', type: 'rock',
    secondaryType: 'wind',
    title: 'Blade Bead',
    description: 'A polished stone bead that floats on two thin blades. It hums a single low note while it sharpens them on the cliffs.',
    baseStats: { hp: 50, atk: 56, def: 64, spd: 50 }, catchRate: 0.45, baseXpYield: 76,
    learnset: [{ level: 1, moveId: 'tackle' }, { level: 1, moveId: 'rock-throw' }, { level: 7, moveId: 'gust' }, { level: 12, moveId: 'wing-slash' }, { level: 16, moveId: 'stone-crash' }],
    evolvesTo: 'totemwing', evolveLevel: 21,
    palette: { primary: 0x5a4f8a, secondary: 0x9aa0ad, accent: 0x3a3358, eye: 0x1b1f23 },
    scale: 0.9,
  },
  totemwing: {
    id: 'totemwing', dexNumber: 41, name: 'Totemwing', type: 'rock',
    secondaryType: 'wind',
    title: 'Blade Totem',
    description: 'Three beads stacked into a floating totem. Each one watches a different direction, so nothing ever sneaks up on it.',
    baseStats: { hp: 78, atk: 84, def: 98, spd: 58 }, catchRate: 0.2, baseXpYield: 158,
    learnset: [{ level: 1, moveId: 'rock-throw' }, { level: 1, moveId: 'gust' }, { level: 12, moveId: 'wing-slash' }, { level: 16, moveId: 'stone-crash' }, { level: 21, moveId: 'quake-slam' }, { level: 26, moveId: 'gale-dive' }],
    palette: { primary: 0x5a4f8a, secondary: 0x9aa0ad, accent: 0x3a3358, eye: 0x1b1f23 },
    scale: 1.25,
  },
};

export const CREATURE_LIST: CreatureSpecies[] = Object.values(CREATURES).sort(
  (a, b) => a.dexNumber - b.dexNumber
);

export const STARTER_IDS = ['sproutling', 'emberkit', 'aquashell'] as const;

export function getSpecies(speciesId: string): CreatureSpecies {
  return CREATURES[speciesId] ?? CREATURES.emberkit;
}

/** The species that evolves into this one, if any. */
export function getPreEvolution(speciesId: string): CreatureSpecies | undefined {
  return CREATURE_LIST.find((sp) => sp.evolvesTo === speciesId);
}

/** Every stage of a species' family, from the first form to the last. */
export function getEvolutionFamily(speciesId: string): CreatureSpecies[] {
  let first = getSpecies(speciesId);
  for (let parent = getPreEvolution(first.id); parent; parent = getPreEvolution(first.id)) first = parent;
  const family = [first];
  for (let next = first.evolvesTo; next && CREATURES[next] && family.length < 6; next = CREATURES[next].evolvesTo) {
    family.push(CREATURES[next]);
  }
  return family;
}

/** 1 for a first form, 2 and 3 for its evolutions. */
export function getEvolutionStage(speciesId: string): number {
  return getEvolutionFamily(speciesId).findIndex((sp) => sp.id === speciesId) + 1;
}

/** The form a species has grown into by a given level (used for trainers' partners). */
export function getFormAtLevel(speciesId: string, level: number): string {
  let sp = getSpecies(speciesId);
  while (sp.evolvesTo && sp.evolveLevel && level >= sp.evolveLevel && CREATURES[sp.evolvesTo]) sp = CREATURES[sp.evolvesTo];
  return sp.id;
}

/** Classic Rival counter-pick: Rival picks the type strong against player's starter */
export function getRivalStarterId(playerStarterId: string): string {
  switch (playerStarterId) {
    case 'sproutling':
      return 'emberkit';
    case 'emberkit':
      return 'aquashell';
    case 'aquashell':
    default:
      return 'sproutling';
  }
}

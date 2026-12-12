import { getSpecies } from '../data/creatures';
import type { CreatureInstance, ElementType, MoveDefinition, VfxType } from '../types/game';

/** One signature move per species: the big, meter-charged finisher. Names are the game's own. */
const SIGNATURE_NAMES: Record<string, string> = {
  sproutling: 'Needle Fiesta',
  floradon: 'Thornbrim Bloom',
  emberkit: 'Hiccup Meteor',
  pyrodrake: 'Dusk Meteor',
  aquashell: 'Puddle Geyser',
  tidaltort: 'Riptide Maw',
  breezeling: 'Feather Whirl',
  galeplume: 'Skybreaker Gale',
  acornip: 'Mohawk Mayhem',
  oakquill: 'Mace Nova',
  mossbug: 'Spore Parade',
  shroomshell: 'Thorncap Bloom',
  sparkmouse: 'Sting Storm',
  lumimoth: 'Hive Thunder',
  ripploon: 'Snowmelt Spout',
  brinewal: 'Glacier Burst',
  cinderpup: 'Prank Inferno',
  magmaboar: 'Lava Verdict',
  pebblor: 'Pebble Rain',
  bouldillo: 'Bramble Avalanche',
  granitox: 'Bonequake',
  voltpaca: 'Third-Eye Flash',
  zephyray: 'Jetstream Dive',
  cactoad: 'Blowdart Blossom',
  wispflame: 'Lantern Requiem',
  shockeel: 'Storm Surge',
  crystalynx: 'Prism Cascade',
  nimbuluma: 'Heavenfall Tempest',
  tempestrel: 'Storm Herald',
  duskreaver: 'Crescent Eclipse',
  thundrone: 'Royal Surge',
  frostitan: 'Glacier Throne',
  infernarch: 'Burning Halo',
  thornolith: 'Crystal Bastion',
  whorlbloom: 'Thousand Petals',
  voltquin: 'Five-Eye Storm',
  squallfang: 'Thunderhead Howl',
  zephlet: 'Puff Tumble',
  zephyrion: 'Ribbon Cyclone',
  tadbit: 'Puddle Hop',
  venoleap: 'Venom Monsoon',
  flaperor: 'Imperial Decree',
  mournblaze: 'Soul Pyre',
  totemarch: 'Ancestor Call',
  shardlet: 'Glint Pop',
  prismarch: 'Prism Cascade',
  saguardian: 'Grand Fiesta',
  solardrake: 'Solar Crown',
  leviajaw: 'Abyssal Maw',
  cactitan: 'Thornwood Rampart',
  thornmonarch: 'Hundred-Year Bloom',
  solarwyrm: 'Corona Dive',
  sunsovereign: 'Dawn of Kings',
  tidalmaw: 'Reefbreaker',
  abyssking: 'Lantern of the Deep',
  cinderlord: 'Forgefist Rampage',
  volcanarch: 'Eruption Throne',
  glaciarch: 'Glacier Vow',
  avalanchor: 'White Mountain',
  stormhive: 'Swarm of Sparks',
  voltempress: 'Storm Coronation',
  cyclonis: 'Eye of the Cyclone',
  stratowing: 'Above the Clouds',
  umbrashade: 'Shadow Waltz',
  eclipsar: 'Black Sun Rising',
  tempestusk: 'Thunderhead Charge',
  maelstrex: 'Crown of the Whirlpool',
  nimbray: 'Ribbon Rain',
  aetherion: 'Sleep Among Stars',
  prismagus: 'Prism Choir',
  diamonarch: 'Diamond Coronation',
  kingcap: 'Royal Spore Decree',
  hushlet: 'Smoke Bomb Bop',
  hushblade: 'Moonless Cut',
  curlbud: 'Curly Whirl',
  vinewhorl: 'Tendril Tango',
  voltuno: 'Blink Bolt',
  zapnib: 'Puddle Zap',
  flapkin: 'Giggle Gust',
  flapking: 'Crown Cyclone',
  grimwick: 'Skull Lantern Pyre',
  beadwing: 'Bead Barrage',
  totemwing: 'Totem Topple',
  sparkspore: 'Static Sneeze',
  lumicap: 'Lantern Parade',
  stormcap: 'Thundercloud Verdict',
  mirelet: 'Gill Wiggle Splash',
  mirewade: 'Lily Pad Cascade',
  mirelord: 'Sovereign Monsoon',
};

const FALLBACK: Record<ElementType, string> = {
  fire: 'Falling Star',
  water: 'Great Geyser',
  grass: 'Wild Bloom',
  electric: 'Thunder Chorus',
  rock: 'Avalanche',
  wind: 'Cyclone',
  normal: 'Nova Burst',
};

// The per-move effect is only a stand-in for range checks: signatures play their own set piece.
const BASE_VFX: Record<ElementType, VfxType> = {
  fire: 'fireball',
  water: 'waterjet',
  grass: 'leafstorm',
  electric: 'lightning',
  rock: 'rocksmash',
  wind: 'windslash',
  normal: 'windslash',
};

export const BURST_MAX = 100;
/** Blast radius of a signature move (a normal attack uses 1.45). */
export const SIGNATURE_RADIUS = 2.7;
export const SIGNATURE_RANGE = 9;

export function signatureName(speciesId: string): string {
  return SIGNATURE_NAMES[speciesId] ?? FALLBACK[getSpecies(speciesId).type];
}

export function signatureMove(mon: CreatureInstance, enemy: boolean): MoveDefinition {
  const species = getSpecies(mon.speciesId);
  return {
    id: 'signature',
    name: signatureName(mon.speciesId),
    type: species.type,
    category: 'special',
    power: enemy ? 82 : 108,
    accuracy: 100,
    maxPp: 0,
    vfx: BASE_VFX[species.type],
    description: `${species.name}'s signature move.`,
  };
}

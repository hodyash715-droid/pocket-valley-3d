import { getEvolutionFamily } from '../data/creatures';
import type { MoveDefinition } from '../types/game';

/**
 * Computers: creatures have voices, and blows sound like what they are made of. The world and the fights speak
 * to `cries.on`; it stays empty on phones and in the classic picture, and the old game sounds play as they always did.
 */
export interface Spot {
  x: number;
  z: number;
}

/**
 * call: here I am. soft: a word to its trainer. war: before the great attack. attack and hurt: short cries.
 * startled: runs for its life. cheer: it has won. faint: it goes down.
 */
export type Mood = 'call' | 'soft' | 'war' | 'attack' | 'hurt' | 'startled' | 'cheer' | 'faint';
export type Blow = 'weak' | 'plain' | 'strong' | 'signature';
export type Motion = 'throw' | 'dash' | 'fall' | 'change';

export interface CreatureSound {
  /** Fetches what these creatures and attacks will need, before it is needed. */
  ready(speciesId: string, moves?: MoveDefinition[]): void;
  cry(speciesId: string, mood: Mood, at: Spot, wait?: number): void;
  // Attacks and bodies: false when the recording is not there (yet), so the old sound can play instead.
  cast(move: MoveDefinition, by: string, at: Spot): boolean;
  hit(move: MoveDefinition, by: string, at: Spot, how: Blow): boolean;
  body(motion: Motion, at: Spot): boolean;
}

export const cries: { on: CreatureSound | null } = { on: null };

interface Voice {
  /** Whose recording. */
  name: string;
  /** How fast it is played: small creatures speak higher, great ones lower. */
  rate: number;
  /** 0 to 1: how much of a deep growl lies under it. */
  deep: number;
}

interface FamilyVoice {
  voice: string;
  /** The rate of the first form and of the last. */
  from: number;
  to: number;
  /** Another voice while it is small: until (and with) this form. */
  young?: [string, number, number];
  /** From this form on a growl joins in. */
  growl?: number;
}

/** By the first form of the family. */
const FAMILIES: Record<string, FamilyVoice> = {
  sproutling: { voice: 'peccary', from: 1.4, to: 0.72, growl: 5 },
  emberkit: { voice: 'tiger', from: 1.6, to: 0.76, growl: 3 },
  aquashell: { voice: 'sealion', from: 1.35, to: 0.68, growl: 3 },
  panglet: { voice: 'peccary', from: 1.75, to: 0.76, growl: 5 },
  coalf: { voice: 'cow', from: 1.5, to: 0.58, growl: 4 },
  hippuddle: { voice: 'sealion', from: 1.5, to: 0.56, growl: 3 },
  jerbolt: { voice: 'ape', from: 1.85, to: 0.84 },
  breezeling: { voice: 'eagle', from: 1.18, to: 0.76, young: ['dove', 1, 1.2] },
  acornip: { voice: 'ape', from: 1.4, to: 0.72, growl: 5 },
  mossbug: { voice: 'cow', from: 1.6, to: 0.72 },
  hushlet: { voice: 'cat', from: 1.22, to: 0.62 },
  sparkmouse: { voice: 'bee', from: 1.45, to: 0.7 },
  ripploon: { voice: 'bear', from: 1.45, to: 0.72, growl: 5 },
  cinderpup: { voice: 'beast', from: 1.35, to: 0.78, young: ['goat', 1, 1.12] },
  pebblor: { voice: 'gator', from: 1.7, to: 0.78 },
  curlbud: { voice: 'macaw', from: 1.2, to: 0.58 },
  voltuno: { voice: 'elk', from: 1.4, to: 0.74 },
  zapnib: { voice: 'hound', from: 1.4, to: 0.7, growl: 4 },
  zephlet: { voice: 'dolphin', from: 1.3, to: 0.62 },
  tadbit: { voice: 'frog', from: 1.35, to: 0.6 },
  flapkin: { voice: 'bat', from: 1.15, to: 0.55 },
  wispflame: { voice: 'owl', from: 1.22, to: 0.6 },
  beadwing: { voice: 'crow', from: 1.2, to: 0.62 },
  shardlet: { voice: 'crystal', from: 1.25, to: 0.62 },
  nimbuluma: { voice: 'elk', from: 0.52, to: 0.52 },
  tincub: { voice: 'bear', from: 1.55, to: 0.62, growl: 3 },
  ohmlet: { voice: 'frog', from: 1.5, to: 0.66 },
  chugling: { voice: 'elk', from: 1.3, to: 0.6, young: ['goat', 1, 0.94], growl: 4 },
  capybub: { voice: 'peccary', from: 1.45, to: 0.62, young: ['goat', 1, 1.18] },
  smolotl: { voice: 'frog', from: 1.42, to: 0.5, growl: 4 },
  pumiglet: { voice: 'peccary', from: 1.7, to: 0.7, growl: 3 },
  pincap: { voice: 'peccary', from: 1.85, to: 0.74, growl: 5 },
  badgit: { voice: 'bear', from: 1.7, to: 0.58, growl: 3 },
  plipus: { voice: 'goose', from: 1.3, to: 0.58, young: ['penguin', 1, 1.35] },
  crestling: { voice: 'eagle', from: 1.75, to: 0.8 },
  rimelet: { voice: 'gator', from: 2.0, to: 0.72, growl: 4 },
  ermlet: { voice: 'cat', from: 1.7, to: 0.72, growl: 2 },
  whispup: { voice: 'sealion', from: 1.6, to: 0.56 },
  stitchpup: { voice: 'hound', from: 1.7, to: 0.62, growl: 3 },
  whinnikin: { voice: 'elk', from: 1.75, to: 0.82 },
  boinglet: { voice: 'ape', from: 1.9, to: 0.72, growl: 3 },
  tuxlet: { voice: 'goose', from: 1.4, to: 0.66, young: ['penguin', 1, 1.2] },
  conkit: { voice: 'macaw', from: 1.9, to: 0.78, growl: 4 },
  fawnel: { voice: 'elk', from: 1.6, to: 0.66, young: ['goat', 1, 1.28] },
  creaslet: { voice: 'gator', from: 1.9, to: 0.66, growl: 3 },
  leaflit: { voice: 'bat', from: 1.35, to: 0.58, growl: 4 },
  resnip: { voice: 'gator', from: 1.8, to: 0.5, growl: 2 },
  necklet: { voice: 'cow', from: 1.7, to: 0.5, growl: 3 },
  budhorn: { voice: 'bear', from: 1.8, to: 0.54, growl: 4 },
  sippling: { voice: 'elk', from: 1.7, to: 0.56, growl: 5 },
  lampin: { voice: 'ape', from: 1.6, to: 0.8, young: ['goat', 1, 1.35] },
  pebblamb: { voice: 'cow', from: 1.5, to: 0.66, young: ['goat', 2, 1.04] },
  tickoo: { voice: 'macaw', from: 1.4, to: 0.7, young: ['hen', 1, 1.3] },
  sparkspore: { voice: 'turkey', from: 1.25, to: 0.72, young: ['hen', 1, 1.25] },
  mirelet: { voice: 'goose', from: 1.1, to: 0.6, young: ['penguin', 1, 1.25] },
};

const known = new Map<string, Voice>();
export function voiceOf(speciesId: string): Voice {
  let voice = known.get(speciesId);
  if (!voice) {
    const family = getEvolutionFamily(speciesId);
    const form = family.findIndex((s) => s.id === speciesId) + 1;
    const own = FAMILIES[family[0].id] ?? { voice: 'beast', from: 1.2, to: 0.8 };
    const grown = family.length > 1 ? (form - 1) / (family.length - 1) : 0;
    voice =
      own.young && form <= own.young[1]
        ? { name: own.young[0], rate: own.young[2], deep: 0 }
        : { name: own.voice, rate: own.from * (own.to / own.from) ** grown, deep: own.growl && form >= own.growl ? 0.35 + 0.3 * grown : 0 };
    known.set(speciesId, voice);
  }
  return voice;
}

/** What an attack is made of. Some are more than one thing. */
const CLAWS = new Set(['scratch', 'night-rend', 'eclipse-edge', 'dusk-flurry', 'wing-slash']);
const ICE = new Set(['frost-rampart', 'avalanche', 'glacier-fall']);
export function matterOf(move: MoveDefinition): string[] {
  if (move.id === 'bite') return ['bite'];
  if (CLAWS.has(move.id)) return move.type === 'normal' ? ['claw'] : ['claw', move.type];
  if (ICE.has(move.id)) return ['water', 'rock'];
  return [move.type];
}

/**
 * Rematch journeys: once the story is finished, pressing Continue starts a new,
 * harder journey through the same valley. Every trainer and Warden can be fought
 * again with new creatures, grown to match the player's own team, and the tall
 * grass holds stronger wild creatures. Crests, creatures, coins and quests are kept.
 */
import { CREATURE_LIST, getEvolutionFamily, getFormAtLevel, getRivalStarterId, getSpecies, isPartnerFamily } from '../data/creatures';
import { isCupOpponent } from '../data/cup';
import { WORLD_LAYOUT } from '../data/worldLayout';
import type { GameState, NpcDefinition } from '../types/game';

type JourneyState = Pick<GameState, 'storyComplete' | 'journey' | 'defeatedTrainers' | 'party' | 'storage'> &
  Partial<Pick<GameState, 'starterSpeciesId'>>;

export const MAX_LEVEL = 50;

export function journeyOf(st: Pick<GameState, 'journey'>): number {
  return Math.max(1, st.journey ?? 1);
}

export function isRematchJourney(st: Pick<GameState, 'journey'>): boolean {
  return journeyOf(st) >= 2;
}

/**
 * Trainers who bring a new rematch team each journey. The Champions' Cup keeps its own seasons,
 * and the trainers of Frostveil Isle, the desert, the Coral Isles, the jungle, the Winding Vale, Mount Mumble, Umber Hollow, Loftwhistle, Merrymoor, Pagewood, Yesterdale and the First Tree always grow with the player (NpcDefinition.scaleToPlayer).
 */
export function isRematchTrainer(npc: Pick<NpcDefinition, 'id' | 'scaleToPlayer'>): boolean {
  return !isCupOpponent(npc.id) && !npc.scaleToPlayer;
}

export const JOURNEY_TRAINER_IDS: readonly string[] = WORLD_LAYOUT.npcs
  .filter((n) => (n.role === 'trainer' || n.role === 'gym-leader') && isRematchTrainer(n) && n.party?.length)
  .map((n) => n.id);

/** Frostveil Isle is open to champions on a rematch journey. */
export function frostveilOpen(st: Pick<GameState, 'storyComplete' | 'journey'>): boolean {
  return !!st.storyComplete && isRematchJourney(st);
}

/** The caravan to the desert takes everyone who holds the Ember Crest. */
export function desertOpen(st: Pick<GameState, 'badges'>): boolean {
  return st.badges.includes('Ember Crest');
}

/** Skipper Lani sails to the Coral Isles with everyone who holds the Sun Crest. */
export function islesOpen(st: Pick<GameState, 'badges'>): boolean {
  return st.badges.includes('Sun Crest');
}

/** Pathfinder Wren walks to the Emerald Deep with everyone who holds the Pearl Crest. */
export function jungleOpen(st: Pick<GameState, 'badges'>): boolean {
  return st.badges.includes('Pearl Crest');
}

/** Engine Driver Dot takes everyone who holds the Jade Crest to Tickerby. */
export function valeOpen(st: Pick<GameState, 'badges'>): boolean {
  return st.badges.includes('Jade Crest');
}

/** Tunnel Guide Bruna walks to Mount Mumble with everyone who holds the Brass Crest. */
export function volcanoOpen(st: Pick<GameState, 'badges'>): boolean {
  return st.badges.includes('Brass Crest');
}

/** Digger Dibble lets down everyone who holds the Crater Crest, in his bucket. */
export function hollowOpen(st: Pick<GameState, 'badges'>): boolean {
  return st.badges.includes('Crater Crest');
}

/** Herald Pim opens the Long Stair for everyone who holds the Truffle Crest. */
export function castlesOpen(st: Pick<GameState, 'badges'>): boolean {
  return st.badges.includes('Truffle Crest');
}

/** Usher Smudge lets everyone through the crooked mirror who holds the Feather Crest. */
export function parkOpen(st: Pick<GameState, 'badges'>): boolean {
  return st.badges.includes('Feather Crest');
}

/** Lending Owl Tuffet lets everyone into the big book who holds the Carousel Crest. */
export function libraryOpen(st: Pick<GameState, 'badges'>): boolean {
  return st.badges.includes('Carousel Crest');
}

/** Bone Finder Scoop leads everyone through the stone shell who holds the Quill Crest. */
export function daleOpen(st: Pick<GameState, 'badges'>): boolean {
  return st.badges.includes('Quill Crest');
}

/** Doorkeeper Burr opens the little door in the stump for everyone who holds the Fossil Crest. */
export function treeOpen(st: Pick<GameState, 'badges'>): boolean {
  return st.badges.includes('Fossil Crest');
}

/** Teams that grow with the player (Frostveil Isle, the desert, the Coral Isles, the jungle, the Winding Vale, Mount Mumble, Umber Hollow, Loftwhistle, Merrymoor, Pagewood, Yesterdale, the First Tree): as designed, but never weaker than `scaleToPlayer` levels above the player's best. */
export function scaledParty(npc: NpcDefinition, st: Pick<GameState, 'party' | 'storage'>): RematchCreature[] {
  const specs = npc.party ?? [];
  if (!specs.length) return [];
  const top = playerTopLevel(st);
  const maxSpec = Math.max(...specs.map((s) => s.level));
  const lift = Math.max(0, top + (npc.scaleToPlayer ?? 0) - maxSpec);
  return specs.map((s) => {
    const level = Math.min(MAX_LEVEL, s.level + lift);
    return { speciesId: getFormAtLevel(s.speciesId, level), level };
  });
}

export function journeyProgress(st: Pick<GameState, 'defeatedTrainers'>): { beaten: number; total: number } {
  const beaten = JOURNEY_TRAINER_IDS.filter((id) => st.defeatedTrainers.includes(id)).length;
  return { beaten, total: JOURNEY_TRAINER_IDS.length };
}

/**
 * Pressing Continue starts the next journey when the story is done and,
 * in a rematch journey, every trainer has already been beaten again.
 */
export function shouldStartNextJourney(st: JourneyState): boolean {
  if (!st.storyComplete) return false;
  if (!isRematchJourney(st)) return true;
  const { beaten, total } = journeyProgress(st);
  return beaten >= total;
}

/** The highest level among the player's creatures: rematch teams are built around it. */
export function playerTopLevel(st: Pick<GameState, 'party' | 'storage'>): number {
  let top = 1;
  for (const m of st.party) top = Math.max(top, m.level);
  for (const m of st.storage) top = Math.max(top, m.level);
  return top;
}

/** Wild creatures grow stronger in every rematch journey. */
export function wildLevelBonus(st: Pick<GameState, 'journey'>): number {
  return (journeyOf(st) - 1) * 10;
}

export function rewardMultiplier(st: Pick<GameState, 'journey'>): number {
  return 1 + (journeyOf(st) - 1) * 0.75;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seeded(seed: number) {
  let s = seed || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

// (the four of Dr. Maren's table belong to the player and to Kai: nobody else has one)
const FAMILY_BASES = CREATURE_LIST.filter(
  (sp) => sp.id !== 'nimbuluma' && !isPartnerFamily(sp.id) && !CREATURE_LIST.some((other) => other.evolvesTo === sp.id)
);

/** A family of the given type, other than the ones in `avoid`, picked with the seeded roll. */
function pickFamily(type: string, avoid: Set<string>, roll: () => number): string | null {
  const pool = FAMILY_BASES.filter((sp) => sp.type === type && !avoid.has(sp.id));
  const wide = pool.length ? pool : FAMILY_BASES.filter((sp) => !avoid.has(sp.id));
  if (!wide.length) return null;
  return wide[Math.floor(roll() * wide.length) % wide.length].id;
}

export interface RematchCreature {
  speciesId: string;
  level: number;
}

/**
 * The trainer's new team for this journey: the same favourite types, mostly new
 * creatures, the ace kept as their signature partner, one extra creature, and
 * levels set around the player's strongest creature.
 */
export function rematchParty(npc: NpcDefinition, st: JourneyState): RematchCreature[] {
  const journey = journeyOf(st);
  const specs = npc.party ?? [];
  if (!specs.length) return [];
  const roll = seeded(hash(`${npc.id}#${journey}`));
  const isLeader = npc.role === 'gym-leader';
  const isKai = npc.id === 'kai-summit';
  const top = playerTopLevel(st);
  // The ace sits around the player's best creature, a little higher for Wardens and Kai.
  const aceTarget = Math.min(MAX_LEVEL, top + (isLeader || isKai ? 2 : -1) + (journey - 2) * 2);
  const rivalStarter = getRivalStarterId(st.starterSpeciesId ?? 'emberkit');
  const realId = (id: string) => (id === 'RIVAL_STARTER' ? rivalStarter : id);

  const maxSpec = Math.max(...specs.map((s) => s.level));
  const aceIndex = specs.reduce((best, s, i) => (s.level >= specs[best].level ? i : best), 0);
  const used = new Set<string>();
  for (const s of specs) used.add(getEvolutionFamily(realId(s.speciesId))[0].id);

  const levelFor = (specLevel: number) =>
    Math.min(MAX_LEVEL, Math.max(specLevel + 5 + (journey - 2) * 4, aceTarget - Math.min(4, maxSpec - specLevel)));

  const team: RematchCreature[] = specs.map((spec, i) => {
    const level = levelFor(spec.level);
    const original = realId(spec.speciesId);
    if (i === aceIndex) return { speciesId: getFormAtLevel(original, level), level };
    const base = pickFamily(getSpecies(original).type, used, roll);
    if (base) used.add(base);
    return { speciesId: getFormAtLevel(base ?? original, level), level };
  });

  // One more creature joins every team (up to 4 for trainers, 6 for Wardens and Kai).
  const cap = isLeader || isKai ? 6 : 4;
  if (team.length < cap) {
    const aceType = getSpecies(team[aceIndex].speciesId).type;
    const base = pickFamily(aceType, used, roll);
    if (base) {
      const level = Math.max(1, team[aceIndex].level - 1);
      team.splice(aceIndex, 0, { speciesId: getFormAtLevel(base, level), level });
    }
  }
  return team;
}

const TRAINER_LINES = [
  ['Hey, champion! Remember me? My team trained every single day since you beat us.', 'This time it is a real battle!'],
  ['I heard you were back. I swapped my whole team just for this rematch!'],
  ['The valley talks about nothing but you. Let us see if you are still that strong!'],
  ['New partners, new tricks. Do not expect the same battle as last time!'],
];

const AFTER_LINES = [
  ['Still the champion... I will be even stronger next journey!'],
  ['Wow. You and your partners have grown so much.'],
  ['That was amazing. Next time, I will not lose!'],
];

export function rematchBefore(npc: NpcDefinition): string[] {
  if (npc.role === 'gym-leader') {
    return [
      `Welcome back, champion. The ${npc.badgeReward ?? 'crest'} is already yours, so today there is nothing to hold back.`,
      'My hall has trained new partners for this day. Show me how far you have come!',
    ];
  }
  if (npc.id === 'kai-summit') {
    return ['You came back up here! I knew you would.', 'I caught new partners and trained them on this peak. Rematch, right now!'];
  }
  return TRAINER_LINES[hash(npc.id) % TRAINER_LINES.length];
}

export function rematchAfter(npc: NpcDefinition): string[] {
  if (npc.role === 'gym-leader') return ['Incredible. The valley could not ask for a stronger champion.'];
  if (npc.id === 'kai-summit') return ['Ha! Same result as always. One day, champion. One day!'];
  return AFTER_LINES[hash(npc.id) % AFTER_LINES.length];
}

import type { ElementType, MoveDefinition, MoveFx, TimedEffect, VfxType } from '../../types/game';

/*
 * What a skill card is made of, and the helpers that write one. The cards themselves are in pool/ (shared by many
 * families) and families/ (made for one family); data/skills.ts puts the trees together.
 */

/** How long things last, in seconds of fighting. The same everywhere, so players can learn it. */
export const BOOST_TIME = 12;
export const WEAKEN_TIME = 8;
export const BURN_TIME = 6;
/** The wait after a boost or a healing move, and after a move that only weakens. */
export const BOOST_WAIT = 20;
export const WEAKEN_WAIT = 14;

export type SkillKind = 'attack' | 'upgrade' | 'boost' | 'weaken' | 'heal' | 'always' | 'signature';

/** What a creature carries all the time. */
export interface Passive {
  /** Every attack of its first element hits this much harder (0.2 = 20%). */
  ownPower?: number;
  /** Ranged attacks reach this much farther (metres). */
  reach?: number;
  /** Dodging recharges this many times faster. */
  dodge?: number;
  /** Boosts and healing also work on partners close by. */
  share?: boolean;
  /** Hits this much harder on a foe that burns, is poisoned or is slowed. */
  prey?: number;
  /** Once a battle it gets up again with this share of its HP. */
  phoenix?: number;
  /** The whole team hits harder / takes less while it stands on the field. */
  auraPower?: number;
  auraGuard?: number;
  /** The signature meter fills this much faster. */
  burst?: number;
  /** Mends this share of its HP every second. */
  regen?: number;
}

export interface SkillCard {
  id: string;
  name: string;
  description: string;
  kind: SkillKind;
  /** Adds a button to the battle. */
  move?: MoveDefinition;
  /** Changes the first attack of the family. */
  root?: MoveFx;
  /** Changes the signature move. */
  signature?: MoveFx;
  always?: Passive;
  /** The second element that comes with this card. */
  element?: ElementType;
  /** Turns down a second element for good. */
  pure?: boolean;
}

/** One evolution: a row of three for attack, a row of three for strategy. */
export interface SkillTier {
  attack: SkillCard[];
  strategy: SkillCard[];
}

export interface SkillTree {
  /** The attack the family starts with. It grows with every form, so upgrading it is as good as a new one. */
  root: string;
  tiers: SkillTier[];
}

/** Power of the first attack in each of the five forms. */
export const ROOT_POWER = [46, 68, 86, 94, 98];

const VFX: Record<ElementType, VfxType> = {
  fire: 'fireball',
  water: 'waterjet',
  grass: 'leafstorm',
  electric: 'lightning',
  rock: 'rocksmash',
  wind: 'windslash',
  metal: 'cogstrike',
  normal: 'windslash',
};

export const attack = (id: string, name: string, type: ElementType, power: number, description: string, fx: MoveFx = {}, more: Partial<SkillCard> = {}): SkillCard => ({
  id, name, description, kind: 'attack', ...more,
  move: { id, name, description, type, category: fx.reach && fx.reach < 4 ? 'physical' : 'special', power, accuracy: 100, maxPp: 0, vfx: VFX[type], fx },
});
export const upgrade = (id: string, name: string, description: string, root: MoveFx): SkillCard => ({ id, name, description, kind: 'upgrade', root });
export const always = (id: string, name: string, description: string, passive: Passive, more: Partial<SkillCard> = {}): SkillCard => ({ id, name, description, kind: 'always', always: passive, ...more });
export const signature = (id: string, name: string, description: string, fx: MoveFx): SkillCard => ({ id, name, description, kind: 'signature', signature: fx });
const support = (kind: 'boost' | 'weaken' | 'heal') => (id: string, name: string, type: ElementType, description: string, ...effects: TimedEffect[]): SkillCard => ({
  id, name, description, kind,
  move: {
    id, name, description, type, category: 'status', power: 0, accuracy: 100, maxPp: 0, vfx: kind === 'weaken' ? 'debuff' : 'buff',
    fx: { effects, wait: kind === 'weaken' ? WEAKEN_WAIT : BOOST_WAIT },
  },
});
export const boost = support('boost');
export const weaken = support('weaken');
export const heal = support('heal');

export const self = (kind: TimedEffect['kind'], amount: number, seconds = BOOST_TIME): TimedEffect => ({ on: 'self', kind, amount, seconds });
export const foe = (kind: TimedEffect['kind'], amount: number, seconds = WEAKEN_TIME): TimedEffect => ({ on: 'enemy', kind, amount, seconds });

/** Share of its HP that a burning or poisoned creature loses every second. */
export const BURN = 0.015;

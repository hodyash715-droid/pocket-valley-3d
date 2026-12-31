import type { ElementType, MoveDefinition, MoveFx, TimedEffect, VfxType } from '../types/game';

/*
 * Skill trees. A family that has one starts with a single attack of its own element, and at each of its four
 * evolutions the player picks one card for attack and one for strategy. What the cards do together is worked
 * out in systems/skills.ts; how it plays in a battle, in battle/fieldBattle.ts.
 *
 * The first families to have a tree are the three starters. A family without one fights the classic way.
 * Card ids are stable save keys.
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

const attack = (id: string, name: string, type: ElementType, power: number, description: string, fx: MoveFx = {}, more: Partial<SkillCard> = {}): SkillCard => ({
  id, name, description, kind: 'attack', ...more,
  move: { id, name, description, type, category: fx.reach && fx.reach < 4 ? 'physical' : 'special', power, accuracy: 100, maxPp: 0, vfx: VFX[type], fx },
});
const upgrade = (id: string, name: string, description: string, root: MoveFx): SkillCard => ({ id, name, description, kind: 'upgrade', root });
const always = (id: string, name: string, description: string, passive: Passive, more: Partial<SkillCard> = {}): SkillCard => ({ id, name, description, kind: 'always', always: passive, ...more });
const signature = (id: string, name: string, description: string, fx: MoveFx): SkillCard => ({ id, name, description, kind: 'signature', signature: fx });
const support = (kind: 'boost' | 'weaken' | 'heal') => (id: string, name: string, type: ElementType, description: string, ...effects: TimedEffect[]): SkillCard => ({
  id, name, description, kind,
  move: {
    id, name, description, type, category: 'status', power: 0, accuracy: 100, maxPp: 0, vfx: kind === 'weaken' ? 'debuff' : 'buff',
    fx: { effects, wait: kind === 'weaken' ? WEAKEN_WAIT : BOOST_WAIT },
  },
});
const boost = support('boost');
const weaken = support('weaken');
const heal = support('heal');

const self = (kind: TimedEffect['kind'], amount: number, seconds = BOOST_TIME): TimedEffect => ({ on: 'self', kind, amount, seconds });
const foe = (kind: TimedEffect['kind'], amount: number, seconds = WEAKEN_TIME): TimedEffect => ({ on: 'enemy', kind, amount, seconds });

/** Share of its HP that a burning or poisoned creature loses every second. */
const BURN = 0.015;

const FIRE: SkillTree = {
  root: 'ember',
  tiers: [
    {
      attack: [
        upgrade('twin-cinders', 'Twin Cinders', 'Cinder Spit fires twice. The second one finds its target even after a dodge.', { extra: [0.45], homing: true }),
        attack('blaze-pop', 'Bursting Blaze', 'fire', 76, 'A fireball with a wide blast. Very hard to step out of.', { radius: 2.3 }),
        attack('inferno-charge', 'Inferno Charge', 'fire', 96, 'A burning run straight through the foe. Strong, but only from close by.', { reach: 2.6, push: 1.5 }),
      ],
      strategy: [
        boost('inner-heat', 'Inner Heat', 'fire', 'Hits 30% harder for 12 seconds.', self('power', 0.3)),
        boost('hot-scales', 'Hot Scales', 'fire', 'Takes 30% less damage for 12 seconds, and whoever strikes from close by gets burned fingers.', self('guard', 0.3), self('thorns', 0.2)),
        weaken('thick-smoke', 'Thick Smoke', 'fire', 'The foe moves and attacks 30% slower for 8 seconds.', foe('speed', -0.3)),
      ],
    },
    {
      attack: [
        upgrade('sticky-cinders', 'Sticky Cinders', 'Whoever is hit by Cinder Spit burns for 6 seconds.', { effects: [foe('burn', BURN, BURN_TIME)] }),
        attack('ring-of-fire', 'Ring of Fire', 'fire', 78, 'A wave of fire around the dragon that throws everyone back.', { reach: 3.4, radius: 3.2, push: 2.4 }),
        always('long-flame', 'Long Flame', 'Every ranged attack reaches a good deal farther.', { reach: 3 }),
      ],
      strategy: [
        heal('burning-heart', 'Burning Heart', 'fire', 'Wins back 20% of its HP over 6 seconds.', self('mend', 0.2 / 6, 6)),
        weaken('dragon-roar', 'Dragon Roar', 'fire', 'The foe hits 25% weaker for 8 seconds.', foe('power', -0.25)),
        always('light-wings', 'Light Wings', 'Dodging is ready again twice as fast.', { dodge: 2 }),
      ],
    },
    {
      attack: [
        attack('fire-storm', 'Fire Storm', 'wind', 88, 'Second element: wind. A storm that drags the foe towards the dragon.', { radius: 2.1, push: -1.6 }, { element: 'wind' }),
        attack('lava-river', 'River of Lava', 'rock', 80, 'Second element: rock. Lava that burns the foe and slows it down.', { effects: [foe('burn', BURN, BURN_TIME), foe('speed', -0.3, BURN_TIME)] }, { element: 'rock' }),
        always('pure-fire', 'Pure Fire', 'Stays fire alone. Every fire attack hits 20% harder.', { ownPower: 0.2 }, { pure: true }),
      ],
      strategy: [
        always('shared-heat', 'Shared Heat', 'Its boosts and healing also work on partners close by.', { share: true }),
        weaken('prey-mark', 'Mark of the Prey', 'fire', 'The whole team hits the marked foe 25% harder for 8 seconds.', foe('mark', 0.25)),
        weaken('blinding-flash', 'Blinding Flash', 'fire', 'Stops the foe for a second and a half.', foe('stun', 1, 1.5)),
      ],
    },
    {
      attack: [
        signature('burning-dawn', 'Burning Dawn', 'The signature move sets the foe on fire for 6 seconds.', { effects: [foe('burn', BURN * 2, BURN_TIME)] }),
        upgrade('cinder-fan', 'Cinder Fan', 'Cinder Spit throws a whole fan of four more sparks.', { extra: [0.18, 0.18, 0.18, 0.18] }),
        always('chain-reaction', 'Chain Reaction', 'Hits a burning or slowed foe 35% harder.', { prey: 0.35 }),
      ],
      strategy: [
        always('phoenix', 'Phoenix', 'Once in a battle it gets up again with a quarter of its HP.', { phoenix: 0.25 }),
        always('kings-glow', "King's Presence", 'The whole team hits 15% harder while it stands on the field.', { auraPower: 0.15 }),
        always('quick-dawn', 'Quick Dawn', 'The signature meter fills 30% faster.', { burst: 0.3 }),
      ],
    },
  ],
};

const WATER: SkillTree = {
  root: 'water-gun',
  tiers: [
    {
      attack: [
        upgrade('pressure-jet', 'Pressure Jet', 'Splash Shot throws the foe far back and slows it for 4 seconds.', { push: 2.2, effects: [foe('speed', -0.25, 4)] }),
        attack('bubble-wall', 'Bubble Wall', 'water', 76, 'A broad wall of bubbles. Very hard to step out of.', { radius: 2.3 }),
        attack('jaw-snap', 'Jaw Snap', 'water', 98, 'One bite with all its teeth. Strong, but only from close by.', { reach: 2.6 }),
      ],
      strategy: [
        boost('thick-hide', 'Thick Hide', 'water', 'Takes 35% less damage for 12 seconds.', self('guard', 0.35)),
        weaken('cold-current', 'Cold Current', 'water', 'The foe moves and attacks 30% slower for 8 seconds.', foe('speed', -0.3)),
        heal('sea-sip', 'Sip of the Sea', 'water', 'Wins back 20% of its HP over 6 seconds.', self('mend', 0.2 / 6, 6)),
      ],
    },
    {
      attack: [
        upgrade('soaking-splash', 'Soaking Splash', 'Whoever is hit by Splash Shot is soaked and takes 15% more from everyone for 5 seconds.', { effects: [foe('mark', 0.15, 5)] }),
        attack('whirlpool', 'Whirlpool', 'water', 80, 'Water that turns and turns, and drags the foe in.', { radius: 2.6, push: -2 }),
        always('long-jet', 'Long Jet', 'Every ranged attack reaches a good deal farther.', { reach: 3 }),
      ],
      strategy: [
        boost('hunting-mood', 'Hunting Mood', 'water', 'Hits 30% harder for 12 seconds.', self('power', 0.3)),
        weaken('fin-cut', 'Fin Cut', 'water', 'The foe takes 25% more damage for 8 seconds.', foe('guard', -0.25)),
        always('slippery-skin', 'Slippery Skin', 'Dodging is ready again twice as fast.', { dodge: 2 }),
      ],
    },
    {
      attack: [
        attack('thunder-tide', 'Thunder Tide', 'electric', 84, 'Second element: electric. A wave full of lightning that numbs the foe for a moment.', { effects: [foe('stun', 1, 0.7)] }, { element: 'electric' }),
        attack('squall-wall', 'Squall Wall', 'wind', 82, 'Second element: wind. Rain and gale, wider than any other attack.', { radius: 2.8, push: 1.6 }, { element: 'wind' }),
        always('pure-water', 'Pure Water', 'Stays water alone. Every water attack hits 20% harder.', { ownPower: 0.2 }, { pure: true }),
      ],
      strategy: [
        always('school-spirit', 'School Spirit', 'Its boosts and healing also work on partners close by.', { share: true }),
        weaken('scent-trail', 'Scent Trail', 'water', 'The whole team hits the marked foe 25% harder for 8 seconds.', foe('mark', 0.25)),
        weaken('undertow', 'Undertow', 'water', 'Stops the foe for a second and a half.', foe('stun', 1, 1.5)),
      ],
    },
    {
      attack: [
        signature('endless-wave', 'Endless Wave', 'The signature move slows the foe by half for 8 seconds.', { effects: [foe('speed', -0.5)] }),
        upgrade('splash-fan', 'Splash Fan', 'Splash Shot throws a whole fan of four more jets.', { extra: [0.18, 0.18, 0.18, 0.18] }),
        always('deep-pressure', 'Deep Pressure', 'Hits a burning or slowed foe 35% harder.', { prey: 0.35 }),
      ],
      strategy: [
        always('second-breath', 'Second Breath', 'Once in a battle it gets up again with a quarter of its HP.', { phoenix: 0.25 }),
        always('big-fin', 'Behind the Big Fin', 'The whole team takes 15% less damage while it stands on the field.', { auraGuard: 0.15 }),
        always('spring-tide', 'Spring Tide', 'The signature meter fills 30% faster.', { burst: 0.3 }),
      ],
    },
  ],
};

const GRASS: SkillTree = {
  root: 'vine-whip',
  tiers: [
    {
      attack: [
        upgrade('double-lash', 'Double Lash', 'Thorn Lash strikes twice. The second one finds its target even after a dodge.', { extra: [0.45], homing: true }),
        attack('leaf-whirl', 'Leaf Whirl', 'grass', 76, 'Leaves that turn in a wide circle. Very hard to step out of.', { radius: 2.3 }),
        attack('cactus-hug', 'Cactus Hug', 'grass', 86, 'A hug nobody asked for. Gives back a third of the damage as HP, but only from close by.', { reach: 2.6, drain: 0.33 }),
      ],
      strategy: [
        boost('thorn-coat', 'Thorn Coat', 'grass', 'Takes 20% less damage for 12 seconds, and whoever strikes from close by gets a third of it back.', self('guard', 0.2), self('thorns', 0.33)),
        boost('noon-sun', 'Noon Sun', 'grass', 'Hits 30% harder for 12 seconds.', self('power', 0.3)),
        weaken('sleepy-pollen', 'Sleepy Pollen', 'grass', 'The foe moves and attacks 30% slower for 8 seconds.', foe('speed', -0.3)),
      ],
    },
    {
      attack: [
        upgrade('bitter-thorns', 'Bitter Thorns', 'Whoever is hit by Thorn Lash is poisoned for 6 seconds.', { effects: [foe('poison', BURN, BURN_TIME)] }),
        attack('root-grab', 'Root Grab', 'grass', 74, 'Roots that hold the foe for a moment.', { effects: [foe('stun', 1, 0.9)] }),
        always('long-thorns', 'Long Thorns', 'Every ranged attack reaches a good deal farther.', { reach: 3 }),
      ],
      strategy: [
        heal('sun-lunch', 'Lunch in the Sun', 'grass', 'Wins back 25% of its HP over 6 seconds.', self('mend', 0.25 / 6, 6)),
        weaken('itching-powder', 'Itching Powder', 'grass', 'The foe hits 25% weaker for 8 seconds.', foe('power', -0.25)),
        always('deep-roots', 'Deep Roots', 'Slowly mends all the time, a little every second.', { regen: 0.006 }),
      ],
    },
    {
      attack: [
        attack('monsoon-bloom', 'Monsoon Bloom', 'water', 80, 'Second element: water. A flower full of rain that gives back a third of the damage as HP.', { drain: 0.33 }, { element: 'water' }),
        attack('boulder-thorn', 'Boulder Thorn', 'rock', 92, 'Second element: rock. Thorns of stone that break out of the ground.', { radius: 1.9 }, { element: 'rock' }),
        always('pure-grass', 'Pure Green', 'Stays grass alone. Every grass attack hits 20% harder.', { ownPower: 0.2 }, { pure: true }),
      ],
      strategy: [
        always('garden-friends', 'Garden Friends', 'Its boosts and healing also work on partners close by.', { share: true }),
        weaken('burr-mark', 'Covered in Burrs', 'grass', 'The whole team hits the marked foe 25% harder for 8 seconds.', foe('mark', 0.25)),
        weaken('vine-knot', 'Vine Knot', 'grass', 'Stops the foe for a second and a half.', foe('stun', 1, 1.5)),
      ],
    },
    {
      attack: [
        signature('garden-gift', 'Gift of the Garden', 'The signature move also wins back 30% of its HP over 6 seconds.', { effects: [self('mend', 0.3 / 6, 6)] }),
        upgrade('thorn-fan', 'Thorn Fan', 'Thorn Lash throws a whole fan of four more thorns.', { extra: [0.18, 0.18, 0.18, 0.18] }),
        always('cruel-thorns', 'Cruel Thorns', 'Hits a poisoned or slowed foe 35% harder.', { prey: 0.35 }),
      ],
      strategy: [
        always('regrowth', 'Regrowth', 'Once in a battle it gets up again with a quarter of its HP.', { phoenix: 0.25 }),
        always('hat-shade', 'Shade of the Hat', 'The whole team takes 15% less damage while it stands on the field.', { auraGuard: 0.15 }),
        always('early-bloom', 'Early Bloom', 'The signature meter fills 30% faster.', { burst: 0.3 }),
      ],
    },
  ],
};

/** By the first form of the family. */
export const SKILL_TREES: Record<string, SkillTree> = {
  emberkit: FIRE,
  aquashell: WATER,
  sproutling: GRASS,
};

export const SKILL_CARDS: Record<string, SkillCard> = Object.fromEntries(
  Object.values(SKILL_TREES).flatMap((tree) => tree.tiers.flatMap((tier) => [...tier.attack, ...tier.strategy])).map((card) => [card.id, card])
);

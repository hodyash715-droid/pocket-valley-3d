import { attack, always, signature, boost, weaken, self, foe, type SkillTree } from '../kit';
import { ELECTRIC } from '../pool/electric';
import { FIRE } from '../pool/fire';
import { GRASS } from '../pool/grass';
import { ROCK } from '../pool/rock';
import { WATER } from '../pool/water';
import { WIND } from '../pool/wind';

const emberkit: SkillTree = {
  root: 'ember',
  tiers: [
    {
      attack: [
        FIRE.twinCinders,
        FIRE.blazePop,
        FIRE.infernoCharge,
      ],
      strategy: [
        FIRE.innerHeat,
        boost('hot-scales', 'Hot Scales', 'fire', 'Takes 30% less damage for 12 seconds, and whoever strikes from close by gets burned fingers.', self('guard', 0.3), self('thorns', 0.2)),
        FIRE.thickSmoke,
      ],
    },
    {
      attack: [
        FIRE.stickyCinders,
        attack('ring-of-fire', 'Ring of Fire', 'fire', 78, 'A wave of fire around the dragon that throws everyone back.', { reach: 3.4, radius: 3.2, push: 2.4 }),
        always('long-flame', 'Long Flame', 'Every ranged attack reaches a good deal farther.', { reach: 3 }),
      ],
      strategy: [
        FIRE.burningHeart,
        weaken('dragon-roar', 'Dragon Roar', 'fire', 'The foe hits 25% weaker for 8 seconds.', foe('power', -0.25)),
        always('light-wings', 'Light Wings', 'Dodging is ready again twice as fast.', { dodge: 2 }),
      ],
    },
    {
      attack: [
        attack('fire-storm', 'Fire Storm', 'wind', 88, 'Second element: wind. A storm that drags the foe towards the dragon.', { radius: 2.1, push: -1.6 }, { element: 'wind' }),
        ROCK.lavaRiver,
        FIRE.pureFire,
      ],
      strategy: [
        always('shared-heat', 'Shared Heat', 'Its boosts and healing also work on partners close by.', { share: true }),
        weaken('prey-mark', 'Mark of the Prey', 'fire', 'The whole team hits the marked foe 25% harder for 8 seconds.', foe('mark', 0.25)),
        FIRE.blindingFlash,
      ],
    },
    {
      attack: [
        FIRE.burningDawn,
        FIRE.cinderFan,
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

const aquashell: SkillTree = {
  root: 'water-gun',
  tiers: [
    {
      attack: [
        WATER.pressureJet,
        WATER.bubbleWall,
        WATER.jawSnap,
      ],
      strategy: [
        boost('thick-hide', 'Thick Hide', 'water', 'Takes 35% less damage for 12 seconds.', self('guard', 0.35)),
        WATER.coldCurrent,
        WATER.seaSip,
      ],
    },
    {
      attack: [
        WATER.soakingSplash,
        WATER.whirlpool,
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
        ELECTRIC.thunderTide,
        WIND.squallWall,
        WATER.pureWater,
      ],
      strategy: [
        always('school-spirit', 'School Spirit', 'Its boosts and healing also work on partners close by.', { share: true }),
        weaken('scent-trail', 'Scent Trail', 'water', 'The whole team hits the marked foe 25% harder for 8 seconds.', foe('mark', 0.25)),
        WATER.undertow,
      ],
    },
    {
      attack: [
        WATER.endlessWave,
        WATER.splashFan,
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

const sproutling: SkillTree = {
  root: 'vine-whip',
  tiers: [
    {
      attack: [
        GRASS.doubleLash,
        GRASS.leafWhirl,
        attack('cactus-hug', 'Cactus Hug', 'grass', 86, 'A hug nobody asked for. Gives back a third of the damage as HP, but only from close by.', { reach: 2.6, drain: 0.33 }),
      ],
      strategy: [
        boost('thorn-coat', 'Thorn Coat', 'grass', 'Takes 20% less damage for 12 seconds, and whoever strikes from close by gets a third of it back.', self('guard', 0.2), self('thorns', 0.33)),
        GRASS.noonSun,
        GRASS.sleepyPollen,
      ],
    },
    {
      attack: [
        GRASS.bitterThorns,
        GRASS.rootGrab,
        always('long-thorns', 'Long Thorns', 'Every ranged attack reaches a good deal farther.', { reach: 3 }),
      ],
      strategy: [
        GRASS.sunLunch,
        GRASS.itchingPowder,
        always('deep-roots', 'Deep Roots', 'Slowly mends all the time, a little every second.', { regen: 0.006 }),
      ],
    },
    {
      attack: [
        WATER.monsoonBloom,
        ROCK.boulderThorn,
        GRASS.pureGrass,
      ],
      strategy: [
        always('garden-friends', 'Garden Friends', 'Its boosts and healing also work on partners close by.', { share: true }),
        weaken('burr-mark', 'Covered in Burrs', 'grass', 'The whole team hits the marked foe 25% harder for 8 seconds.', foe('mark', 0.25)),
        GRASS.vineKnot,
      ],
    },
    {
      attack: [
        GRASS.gardenGift,
        GRASS.thornFan,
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

/** The three partners to begin with. */
export const STARTERS: Record<string, SkillTree> = { emberkit, aquashell, sproutling };

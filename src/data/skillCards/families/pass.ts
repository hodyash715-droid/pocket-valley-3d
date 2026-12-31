import { attack, always, signature, weaken, self, foe, BURN, BURN_TIME, type SkillTree } from '../kit';
import { ELECTRIC } from '../pool/electric';
import { FIRE } from '../pool/fire';
import { ANY } from '../pool/general';
import { GRASS } from '../pool/grass';
import { METAL } from '../pool/metal';
import { NORMAL } from '../pool/normal';
import { ROCK } from '../pool/rock';
import { WATER } from '../pool/water';
import { WIND } from '../pool/wind';

// A vain little bat that becomes emperor: dives with its tongue out, taxes everything shiny and never lands well.
const flapkin: SkillTree = {
  root: 'gust',
  tiers: [
    {
      attack: [
        WIND.roundTrip,
        attack('tongue-out', 'Tongue Out', 'wind', 82, 'Dives with its tongue out. A fifth of the damage comes back as HP, and the foe, all wet, is 20% slower for 8 seconds. Only from close by.', { reach: 2.6, drain: 0.2, effects: [foe('speed', -0.2)] }),
        WIND.coldDraught,
      ],
      strategy: [
        WIND.freshAir,
        ANY.stubbornAsEver,
        WIND.crosswind,
      ],
    },
    {
      attack: [
        WIND.insideOutUmbrella,
        attack('shiny-tax', 'Shiny Tax', 'wind', 78, 'All that glitters goes to the emperor, buttons too. The foe takes 15% more damage for 8 seconds, and the emperor takes 15% less for 12 seconds.', { effects: [foe('guard', -0.15), self('guard', 0.15)] }),
        WIND.bangingShutter,
      ],
      strategy: [
        ANY.sameToYou,
        WIND.mouthfulOfWind,
        ANY.secretSnack,
      ],
    },
    {
      attack: [
        NORMAL.plainMuscle,
        ELECTRIC.thunderTide,
        WIND.pureWind,
      ],
      strategy: [
        ANY.farTooComfy,
        ANY.whatIsThatOverThere,
        ANY.veryLongStory,
      ],
    },
    {
      attack: [
        signature('long-live-me', 'Long Live Me!', 'After the signature move it crowns itself again, just to be sure. With crown and cape it hits 25% harder and takes 20% less damage for 12 seconds.', { effects: [self('power', 0.25), self('guard', 0.2)] }),
        WIND.breatheIn,
        ANY.saltInTheWound,
      ],
      strategy: [
        always('did-anyone-see-that', 'Did Anyone See That?', 'Gets up after a crash once in a battle, with 20% of its HP. The laughing team hits 8% harder while it stands on the field.', { phoenix: 0.2, auraPower: 0.08 }),
        ANY.leaveMyFriendsBe,
        ANY.showOff,
      ],
    },
  ],
};

// Stones stacked into an old idol: they play games, sharpen their blades, feel the weather coming and get paid in berries.
const beadwing: SkillTree = {
  root: 'rock-throw',
  tiers: [
    {
      attack: [
        ROCK.pebblePair,
        attack('rock-paper-rock', 'Rock, Paper, Rock', 'rock', 76, 'Its three stones all choose rock: one hit and two small ones that no dodge can escape. The foe chose scissors, and hits 15% weaker for 8 seconds.', { extra: [0.13, 0.13], homing: true, effects: [foe('power', -0.15)] }),
        ROCK.fineCrack,
      ],
      strategy: [
        ANY.tooMuchSugar,
        ROCK.roughEdges,
        ROCK.dustUpTheNose,
      ],
    },
    {
      attack: [
        ROCK.stoneByStone,
        attack('just-sharpening', 'Just Sharpening', 'rock', 88, 'It used to do this on the cliffs. Now it sharpens its blades on the foe, and hits 15% harder for 12 seconds. Only from close by.', { reach: 2.6, effects: [self('power', 0.15)] }),
        ROCK.gravelSlope,
      ],
      strategy: [
        ROCK.sleepsLikeAStone,
        always('feels-it-in-its-feathers', 'Feels It in Its Feathers', 'They rattle before a storm, and before a punch. Dodging is ready 50% faster, and the whole team takes 8% less damage while it stands on the field.', { dodge: 1.5, auraGuard: 0.08 }),
        ANY.veryLongStory,
      ],
    },
    {
      attack: [
        WIND.vacuumCleaner,
        METAL.dinnerBell,
        ROCK.pureRock,
      ],
      strategy: [
        ANY.enoughForEveryone,
        ROCK.chalkMark,
        ANY.noHurryAtAll,
      ],
    },
    {
      attack: [
        signature('pay-in-berries', 'Pay in Berries', 'The signature move clears the sky, and fair weather costs berries. Wins back 15% of its HP over 6 seconds and hits 25% harder for 12 seconds.', { effects: [self('mend', 0.15 / 6, 6), self('power', 0.25)] }),
        ROCK.pebbleInTheShoe,
        ANY.saltInTheWound,
      ],
      strategy: [
        ANY.fiveMoreMinutes,
        ANY.loudestFan,
        ANY.didItsHomework,
      ],
    },
  ],
};

// A pink puff that squeaks when it lands, trails a mile of ribbon and takes every farmer for a fan.
const zephlet: SkillTree = {
  root: 'gust',
  tiers: [
    {
      attack: [
        WIND.breezeFan,
        attack('squeaky-landing', 'Squeaky Landing', 'wind', 84, 'Squeaks like a rubber duck. Only from close by, but very hard to step out of. The foe has to giggle, and hits 15% weaker for 8 seconds.', { reach: 3.4, radius: 2.6, effects: [foe('power', -0.15)] }),
        WIND.runningStart,
      ],
      strategy: [
        WIND.quickBreather,
        WIND.airCushion,
        ANY.whatIsThatOverThere,
      ],
    },
    {
      attack: [
        WIND.breatheIn,
        attack('ribbon-by-the-mile', 'Ribbon by the Mile', 'wind', 82, 'Its ribbons trail far behind it, so they also reach much farther than usual. The foe gets tangled up: 20% slower for 8 seconds.', { reach: 11, effects: [foe('speed', -0.2)] }),
        WIND.doorSlam,
      ],
      strategy: [
        ANY.grumpyMorning,
        WIND.crosswind,
        ANY.aSenseForTrouble,
      ],
    },
    {
      attack: [
        WATER.fullBucket,
        FIRE.furnaceDoor,
        WIND.pureWind,
      ],
      strategy: [
        always('they-are-waving', 'They Are Waving!', 'The farmers want rain, but it thinks they are fans. The signature meter fills 20% faster, and so much love slowly mends it all the time.', { burst: 0.2, regen: 0.004 }),
        ANY.littleTattletale,
        ANY.veryLongStory,
      ],
    },
    {
      attack: [
        signature('milk-from-the-milky-way', 'Milk from the Milky Way', 'A glass before bed. A quarter of the damage of the signature move comes back as HP, and it hits 30% harder for 12 seconds. Milk does that.', { drain: 0.25, effects: [self('power', 0.3)] }),
        WIND.roundTrip,
        WIND.cleanSweep,
      ],
      strategy: [
        ANY.fiveMoreMinutes,
        ANY.everybodySmile,
        ANY.notToday,
      ],
    },
  ],
};

// A grumpy toad that only wants to nap: full cheeks, one enormous hop, and a skin that nobody should taste.
const tadbit: SkillTree = {
  root: 'vine-whip',
  tiers: [
    {
      attack: [
        GRASS.doubleLash,
        attack('full-cheeks', 'Full Cheeks', 'grass', 96, 'Saves up rain in its cheeks until somebody makes it laugh. Hits a wide area and throws the foe far back, but takes 5 seconds to fill up again.', { wait: 5, radius: 2.1, push: 2.2 }),
        GRASS.nettleRub,
      ],
      strategy: [
        ANY.grumpyMorning,
        ANY.stubbornAsEver,
        GRASS.sleepyPollen,
      ],
    },
    {
      attack: [
        GRASS.thirstyThorns,
        attack('just-a-hop', 'Just a Hop', 'grass', 80, 'Only a hop, it says, and comes from much farther away than usual. It lands on the head of the foe and poisons it for 6 seconds.', { reach: 11, effects: [foe('poison', BURN, BURN_TIME)] }),
        GRASS.rootGrab,
      ],
      strategy: [
        GRASS.sunLunch,
        weaken('do-not-lick', 'Do Not Lick!', 'grass', 'It looks like a sweet, but it is not. The foe had to try: it is poisoned for 6 seconds and hits 20% weaker for 8 seconds.', foe('poison', BURN, BURN_TIME), foe('power', -0.2)),
        ANY.napInBetween,
      ],
    },
    {
      attack: [
        WATER.monsoonBloom,
        ROCK.boulderThorn,
        GRASS.pureGrass,
      ],
      strategy: [
        ANY.sameToYou,
        GRASS.vineKnot,
        ANY.enoughForEveryone,
      ],
    },
    {
      attack: [
        signature('quiet-in-the-marsh', 'Quiet in the Marsh!', 'After the signature move only the knees of the foe are heard. For 8 seconds it is 20% slower, and the whole team hits it 20% harder.', { effects: [foe('mark', 0.2), foe('speed', -0.2)] }),
        GRASS.thornFan,
        ANY.aSenseForTrouble,
      ],
      strategy: [
        ANY.fiveMoreMinutes,
        ANY.leaveMyFriendsBe,
        ANY.cannotWait,
      ],
    },
  ],
};

/** The families of the high pass and the shore. */
export const PASS: Record<string, SkillTree> = { flapkin, beadwing, zephlet, tadbit };

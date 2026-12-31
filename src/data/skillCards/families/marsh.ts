import { attack, signature, boost, weaken, self, foe, BURN, BURN_TIME, type SkillTree } from '../kit';
import { ELECTRIC } from '../pool/electric';
import { ANY } from '../pool/general';
import { GRASS } from '../pool/grass';
import { ROCK } from '../pool/rock';
import { WATER } from '../pool/water';
import { WIND } from '../pool/wind';

// The patient pebble that becomes a diamond: plays with rainbows, holds on under pressure and sends the bill at the end.
const shardlet: SkillTree = {
  root: 'rock-throw',
  tiers: [
    {
      attack: [
        ROCK.gravelFan,
        ROCK.thousandYearStone,
        attack('here-kitty', 'Here, Kitty', 'rock', 78, 'A small rainbow dances on the floor, and the foe chases it like a kitten until it is much too close. Ready again after 2 seconds.', { push: -2, wait: 2 }),
      ],
      strategy: [
        ROCK.slowToAnger,
        boost('good-under-pressure', 'Good Under Pressure', 'rock', 'A diamond is only a pebble that never gave up. Takes 20% less damage and is 20% faster for 12 seconds.', self('guard', 0.2), self('speed', 0.2)),
        ROCK.chalkMark,
      ],
    },
    {
      attack: [
        ROCK.stoneByStone,
        ROCK.skippingStone,
        attack('warning-colours', 'Warning Colours', 'rock', 74, 'The red stripe of its rainbow burns, and the green one is poison. The foe suffers from both for 6 seconds.', { effects: [foe('burn', BURN, BURN_TIME), foe('poison', BURN, BURN_TIME)] }),
      ],
      strategy: [
        ANY.farTooComfy,
        ANY.timeOut,
        ANY.whoMe,
      ],
    },
    {
      attack: [
        ELECTRIC.spareBattery,
        GRASS.ivyRope,
        ROCK.pureRock,
      ],
      strategy: [
        ANY.loudestFan,
        ANY.leaveMyFriendsBe,
        ANY.whatIsThatOverThere,
      ],
    },
    {
      attack: [
        signature('you-break-it-you-pay', 'You Break It, You Pay', 'The signature move sends a bill: a quarter of its damage comes back as HP. The foe searches its pockets, 25% slower for 8 seconds.', { drain: 0.25, effects: [foe('speed', -0.25)] }),
        ROCK.pebblePair,
        ANY.saltInTheWound,
      ],
      strategy: [
        ANY.whereWereWe,
        ANY.enoughForEveryone,
        ANY.noHurryAtAll,
      ],
    },
  ],
};

// The mushroom that is on first-name terms with every storm, and never brought its own charger.
const sparkspore: SkillTree = {
  root: 'thunder-shock',
  tiers: [
    {
      attack: [
        ELECTRIC.chargingZap,
        ELECTRIC.stutteringBolt,
        attack('got-a-charger', 'Got a Charger?', 'electric', 86, 'Its battery is almost empty, so it plugs itself into the foe. A third of the damage comes back as HP. Only from close by.', { reach: 2.6, drain: 0.33 }),
      ],
      strategy: [
        ELECTRIC.electricFence,
        ELECTRIC.quickRecharge,
        ANY.veryLongStory,
      ],
    },
    {
      attack: [
        ELECTRIC.zapZapZap,
        ELECTRIC.numbingJolt,
        attack('come-here-ruthie', 'Come Here, Ruthie', 'electric', 80, 'It knows every storm by name, and Ruthie always comes. Reaches much farther than usual, and is very hard to step out of.', { reach: 11, radius: 2.3 }),
      ],
      strategy: [
        ELECTRIC.fullyCharged,
        ANY.enoughForEveryone,
        weaken('hold-this-a-second', 'Hold This a Second', 'electric', 'Hands the foe its lightning rod and steps well back. The foe burns for 6 seconds, and the whole team hits it 20% harder for 8 seconds.', foe('mark', 0.2), foe('burn', BURN, BURN_TIME)),
      ],
    },
    {
      attack: [
        GRASS.rottenBerry,
        WATER.wetSocks,
        ELECTRIC.pureElectric,
      ],
      strategy: [
        ANY.everybodySmile,
        ANY.likeAtGrandmas,
        ANY.whatIsThatOverThere,
      ],
    },
    {
      attack: [
        signature('just-a-drizzle', 'Just a Drizzle', 'So it says. After the signature move it drinks back 20% of its HP over 6 seconds, and the soaked foe hits 25% weaker for 8 seconds.', { effects: [self('mend', 0.2 / 6, 6), foe('power', -0.25)] }),
        ELECTRIC.boltFan,
        ANY.saltInTheWound,
      ],
      strategy: [
        ANY.didItsHomework,
        ANY.showOff,
        ANY.fiveMoreMinutes,
      ],
    },
  ],
};

// The friendly king of the puddles: a teacher in a lily hat, a class of frogs and a river that came along.
const mirelet: SkillTree = {
  root: 'water-gun',
  tiers: [
    {
      attack: [
        WATER.secondHelping,
        WATER.jawSnap,
        attack('two-by-two-children', 'Two by Two, Children!', 'water', 75, 'One big splash, and then the frogs in pairs, as on a class trip. Four small hits that find the foe even after a dodge.', { extra: [0.08, 0.08, 0.08, 0.08], homing: true }),
      ],
      strategy: [
        ANY.grumpyMorning,
        WATER.raincoat,
        weaken('pop-quiz', 'Pop Quiz!', 'water', 'The foe did not study, and suddenly its tummy hurts. It is poisoned for 6 seconds and hits 20% weaker for 8 seconds.', foe('poison', BURN, BURN_TIME), foe('power', -0.2)),
      ],
    },
    {
      attack: [
        WATER.splashFan,
        WATER.whirlpool,
        attack('cannonball', 'Cannonball!', 'water', 98, 'The lifeguard is whistling. Very hard to step out of, and throws the foe far back, but only from close by. Ready again only after 5 seconds.', { reach: 3.4, radius: 3, push: 2.4, wait: 5 }),
      ],
      strategy: [
        ANY.sameToYou,
        ANY.napInBetween,
        WATER.coldCurrent,
      ],
    },
    {
      attack: [
        ELECTRIC.forgetfulBolt,
        WIND.headwind,
        WATER.pureWater,
      ],
      strategy: [
        ANY.cannotWait,
        ANY.enoughForEveryone,
        ANY.whatIsThatOverThere,
      ],
    },
    {
      attack: [
        signature('it-followed-me-home', 'It Followed Me Home', 'A whole river! Can it stay? After the signature move it rides the river, 25% faster for 12 seconds, and wins back 15% of its HP over 6 seconds.', { effects: [self('speed', 0.25), self('mend', 0.15 / 6, 6)] }),
        WATER.pressureJet,
        ANY.aSenseForTrouble,
      ],
      strategy: [
        ANY.everybodySmile,
        ANY.fiveMoreMinutes,
        ANY.littleTattletale,
      ],
    },
  ],
};

/** The families of Mistfen Marsh and the summit. */
export const MARSH: Record<string, SkillTree> = { shardlet, sparkspore, mirelet };

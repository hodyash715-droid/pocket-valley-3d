import { attack, always, signature, boost, weaken, self, foe, BURN, BURN_TIME, type SkillTree } from '../kit';
import { ELECTRIC } from '../pool/electric';
import { FIRE } from '../pool/fire';
import { ANY } from '../pool/general';
import { GRASS } from '../pool/grass';
import { METAL } from '../pool/metal';
import { NORMAL } from '../pool/normal';
import { ROCK } from '../pool/rock';
import { WIND } from '../pool/wind';

// A fox with ears that miss nothing: hears whispers across the desert, is never where the foe looks, and leads it in circles.
const dunekit: SkillTree = {
  root: 'tackle',
  tiers: [
    {
      attack: [
        NORMAL.stubbornBump,
        attack('i-heard-that', 'I Heard That!', 'normal', 74, 'Somebody across the oasis whispered about its ears. Reaches much farther than usual, and the startled foe hits 15% weaker for 8 seconds.', { reach: 11, effects: [foe('power', -0.15)] }),
        NORMAL.awfulRacket,
      ],
      strategy: [
        ANY.tooMuchSugar,
        ANY.timeOut,
        ANY.whoMe,
      ],
    },
    {
      attack: [
        NORMAL.soreSpot,
        attack('not-that-one', 'Not That One', 'normal', 74, 'The foe sees two foxes and dodges the wrong one. A small second hit follows, even after a dodge. Confused, the foe is 20% slower for 8 seconds.', { extra: [0.12], homing: true, effects: [foe('speed', -0.2)] }),
        NORMAL.doneWithThat,
      ],
      strategy: [
        NORMAL.staringContest,
        ANY.notToday,
        ANY.sameToYou,
      ],
    },
    {
      attack: [
        GRASS.mossBlanket,
        ROCK.sinkhole,
        NORMAL.perfectlyNormal,
      ],
      strategy: [
        weaken('i-know-a-shortcut', 'I Know a Shortcut', 'normal', 'The foe passes the same palm tree for the third time. It burns in the sun for 6 seconds, and is 25% slower for 8 seconds.', foe('burn', BURN, BURN_TIME), foe('speed', -0.25)),
        ANY.littleTattletale,
        ANY.enoughForEveryone,
      ],
    },
    {
      attack: [
        signature('day-off', 'Day Off', 'After the signature move it lies down, so today is a holiday. It wins back 15% of its HP over 6 seconds, and the foe hits 25% weaker for 8 seconds.', { effects: [self('mend', 0.15 / 6, 6), foe('power', -0.25)] }),
        NORMAL.bumpyRoad,
        ANY.saltInTheWound,
      ],
      strategy: [
        ANY.whereWereWe,
        ANY.everybodySmile,
        ANY.leaveMyFriendsBe,
      ],
    },
  ],
};

// A lizard that takes itself for a stone: eats sand, celebrates every layer and only moves when nobody is watching.
const scutlet: SkillTree = {
  root: 'rock-throw',
  tiers: [
    {
      attack: [
        ROCK.pebbleInTheShoe,
        attack('sand-in-the-sandwich', 'Sand in the Sandwich', 'rock', 78, 'Not an accident, that is the recipe. One more bite is ready after 2 seconds, and a fifth of the damage comes back as HP. Only from close by.', { reach: 2.6, drain: 0.2, wait: 2 }),
        ROCK.fineCrack,
      ],
      strategy: [
        ROCK.sleepsLikeAStone,
        ROCK.dustUpTheNose,
        ROCK.chalkMark,
      ],
    },
    {
      attack: [
        ROCK.stoneByStone,
        ROCK.gravelSlope,
        ROCK.graniteNudge,
      ],
      strategy: [
        boost('layer-cake', 'Layer Cake', 'rock', 'One layer for every year, with cream in between. Hits 25% harder for 12 seconds, and wins back 10% of its HP over 6 seconds.', self('power', 0.25), self('mend', 0.1 / 6, 6)),
        ANY.noHurryAtAll,
        ANY.whatIsThatOverThere,
      ],
    },
    {
      attack: [
        FIRE.borrowedFlame,
        GRASS.ivyRope,
        ROCK.pureRock,
      ],
      strategy: [
        ANY.saltInTheWound,
        ANY.stubbornAsEver,
        ANY.enoughForEveryone,
      ],
    },
    {
      attack: [
        signature('careful-eggs', 'Careful, Eggs!', 'After the signature move the foe tiptoes round the nests, 30% slower for 8 seconds. For 12 seconds the birds give close attackers 30% back.', { effects: [foe('speed', -0.3), self('thorns', 0.3)] }),
        ROCK.gravelFan,
        attack('red-light-green-light', 'Red Light, Green Light', 'rock', 84, 'The foe looks away for a moment, and is hit from much farther than usual. When nobody is watching it is quick: 20% faster for 12 seconds.', { reach: 11, effects: [self('speed', 0.2)] }),
      ],
      strategy: [
        ANY.fiveMoreMinutes,
        ANY.everybodySmile,
        ANY.cannotWait,
      ],
    },
  ],
};

// A warm little rascal that ends up a king: burns hats, drops coals on purpose and wins against the sun.
const toastail: SkillTree = {
  root: 'ember',
  tiers: [
    {
      attack: [
        FIRE.twinCinders,
        attack('here-is-your-hat', 'Here Is Your Hat', 'fire', 78, 'One hit to steal the hat, a small one to give it back. The hat is a little burnt now, and so is the foe: it burns for 6 seconds.', { extra: [0.2], effects: [foe('burn', BURN, BURN_TIME)] }),
        FIRE.blazePop,
      ],
      strategy: [
        ANY.farTooComfy,
        FIRE.hotDoNotTouch,
        ANY.whoMe,
      ],
    },
    {
      attack: [
        FIRE.comeWarmUp,
        attack('that-was-the-trick', 'That Was the Trick', 'fire', 74, 'Juggles coals and drops the big one on the foe. Three small ones follow. The foe is so impressed that it takes 15% more damage for 8 seconds.', { extra: [0.08, 0.08, 0.08], effects: [foe('guard', -0.15)] }),
        FIRE.warmWelcome,
      ],
      strategy: [
        ANY.lateForDinner,
        FIRE.burningHeart,
        ANY.notToday,
      ],
    },
    {
      attack: [
        ROCK.lavaRiver,
        WIND.suddenBreeze,
        FIRE.pureFire,
      ],
      strategy: [
        weaken('no-sunscreen', 'No Sunscreen', 'fire', 'The foe is as red as a tomato. It burns for 6 seconds, and the whole team spots it at once and hits it 20% harder for 8 seconds.', foe('burn', BURN, BURN_TIME), foe('mark', 0.2)),
        FIRE.blindingFlash,
        ANY.enoughForEveryone,
      ],
    },
    {
      attack: [
        signature('some-shade-please', 'Some Shade, Please', 'After the signature move the foe goes looking for shade, 30% slower for 8 seconds. The king counts that as a win: 25% harder hits for 12 seconds.', { effects: [foe('speed', -0.3), self('power', 0.25)] }),
        FIRE.cinderFan,
        ANY.gloating,
      ],
      strategy: [
        ANY.fiveMoreMinutes,
        ANY.loudestFan,
        ANY.likeAtGrandmas,
      ],
    },
  ],
};

// Somebody under a hat who becomes an idol: a trap in the sand, a storm that comes when called, and thunder without rain.
const hexlet: SkillTree = {
  root: 'thunder-shock',
  tiers: [
    {
      attack: [
        ELECTRIC.tremblingZap,
        attack('a-lost-hat', 'A Lost Hat', 'electric', 77, 'The foe comes to pick it up, but it is not lost at all: somebody lives in it. Drags the foe in, and two small shocks follow.', { push: -2, extra: [0.1, 0.1] }),
        ELECTRIC.cracklingCircle,
      ],
      strategy: [
        ELECTRIC.fullyCharged,
        ANY.underTheBlanket,
        ANY.whoMe,
      ],
    },
    {
      attack: [
        ELECTRIC.chargingZap,
        attack('storm-to-order', 'Storm to Order', 'electric', 94, 'A short dance, and here is the sandstorm. Very hard to step out of, and the foe is 30% slower for 8 seconds. Ready again only after 5 seconds.', { wait: 5, radius: 2.8, effects: [foe('speed', -0.3)] }),
        ELECTRIC.longDistanceCall,
      ],
      strategy: [
        ELECTRIC.electricFence,
        ELECTRIC.powerCut,
        ANY.notToday,
      ],
    },
    {
      attack: [
        METAL.potLid,
        WIND.squallWall,
        ELECTRIC.pureElectric,
      ],
      strategy: [
        always('one-coin-please', 'One Coin, Please', 'A coin at its feet, and every lamp comes on. The signature meter fills 20% faster, and its boosts and healing also work on partners close by.', { share: true, burst: 0.2 }),
        ANY.veryLongStory,
        ANY.noHurryAtAll,
      ],
    },
    {
      attack: [
        signature('bring-an-umbrella', 'Bring an Umbrella', 'Thunder, no rain. After the signature move the foe, umbrella up, takes 25% more damage for 8 seconds. The idol is 25% faster for 12 seconds.', { effects: [foe('guard', -0.25), self('speed', 0.25)] }),
        ELECTRIC.boltFan,
        ANY.saltInTheWound,
      ],
      strategy: [
        ANY.fiveMoreMinutes,
        ANY.loudestFan,
        ANY.leaveMyFriendsBe,
      ],
    },
  ],
};

/** The families of the desert. */
export const DESERT: Record<string, SkillTree> = { dunekit, scutlet, toastail, hexlet };

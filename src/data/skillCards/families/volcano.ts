import { attack, upgrade, always, signature, boost, weaken, self, foe, BURN, BURN_TIME, type SkillTree } from '../kit';
import { FIRE } from '../pool/fire';
import { ANY } from '../pool/general';
import { GRASS } from '../pool/grass';
import { METAL } from '../pool/metal';
import { NORMAL } from '../pool/normal';
import { ROCK } from '../pool/rock';
import { WIND } from '../pool/wind';

// The calmest bath on the mountain: first into the tub, last out of it, and the stone that fell was an earthquake.
const capybub: SkillTree = {
  root: 'ember',
  tiers: [
    {
      attack: [
        FIRE.comeWarmUp,
        FIRE.matchbox,
        attack('the-tub-is-full', 'The Tub Is Full', 'fire', 80, 'It gets in, and the hot water gets out. Very hard to step out of, but only from close by. A good soak wins back 8% of its HP over 6 seconds.', { reach: 3.4, radius: 2.8, effects: [self('mend', 0.08 / 6, 6)] }),
      ],
      strategy: [
        FIRE.innerHeat,
        FIRE.hotDoNotTouch,
        ANY.whoMe,
      ],
    },
    {
      attack: [
        FIRE.stickyCinders,
        FIRE.burntDinner,
        FIRE.firePopcorn,
      ],
      strategy: [
        weaken('like-a-prune', 'Like a Prune', 'fire', 'The foe stayed in the hot bath far too long. It burns for 6 seconds. Soft and wrinkled, it is 15% slower and takes 15% more damage for 8 seconds.', foe('burn', BURN, BURN_TIME), foe('guard', -0.15), foe('speed', -0.15)),
        ANY.timeOut,
        ANY.didItsHomework,
      ],
    },
    {
      attack: [
        ROCK.sinkhole,
        METAL.potLid,
        FIRE.pureFire,
      ],
      strategy: [
        ANY.lateForDinner,
        FIRE.blindingFlash,
        ANY.notToday,
      ],
    },
    {
      attack: [
        signature('it-was-an-earthquake', 'It Was an Earthquake', 'After the signature move a stone falls. The foe hides: 25% slower, hit 15% harder for 8 seconds. The bather wins back 10% of its HP over 6 seconds.', { effects: [foe('speed', -0.25), foe('mark', 0.15), self('mend', 0.1 / 6, 6)] }),
        FIRE.cinderFan,
        FIRE.warmWelcome,
      ],
      strategy: [
        always('last-one-out', 'Last One Out', 'Never the first to go: once in a battle it gets up again with 20% of its HP. The warm bath slowly mends it, and the team takes 5% less damage.', { phoenix: 0.2, regen: 0.003, auraGuard: 0.05 }),
        ANY.secretSnack,
        ANY.everybodySmile,
      ],
    },
  ],
};

// The child that is older than the mountain: it breathes the stove on and off, swims on its back and collects tails.
const smolotl: SkillTree = {
  root: 'ember',
  tiers: [
    {
      attack: [
        FIRE.twinCinders,
        FIRE.blazePop,
        attack('breathe-out-breathe-in', 'Breathe Out, Breathe In', 'fire', 82, 'Out: the foe burns for 6 seconds. In: it is dragged closer. This is also how the stove gets lit, and put out again. Breakfast takes a while.', { push: -2, effects: [foe('burn', BURN, BURN_TIME)] }),
      ],
      strategy: [
        ANY.tooMuchSugar,
        FIRE.burningHeart,
        NORMAL.badJoke,
      ],
    },
    {
      attack: [
        FIRE.stickyCinders,
        FIRE.infernoCharge,
        attack('backstroke', 'Backstroke', 'fire', 80, 'Swims through lava on its back and splashes everybody. Very hard to step out of, and now it is in full swing: 15% faster for 12 seconds.', { radius: 2.3, effects: [self('speed', 0.15)] }),
      ],
      strategy: [
        ANY.stubbornAsEver,
        FIRE.blindingFlash,
        ANY.secretSnack,
      ],
    },
    {
      attack: [
        WIND.squallWall,
        METAL.clearanceSale,
        FIRE.pureFire,
      ],
      strategy: [
        ANY.sameToYou,
        ANY.littleTattletale,
        ANY.whoMe,
      ],
    },
    {
      attack: [
        signature('tail-number-five', 'Tail Number Five', 'The signature move costs a tail. The foe keeps the old one and burns for 6 seconds. The new one is prettier, and 25% faster too, for 12 seconds.', { effects: [foe('burn', BURN, BURN_TIME), self('speed', 0.25)] }),
        FIRE.cinderFan,
        ANY.aSenseForTrouble,
      ],
      strategy: [
        always('ask-the-little-one', 'Ask the Little One', 'It never grew up: dodging is ready 30% faster. But even the mountain asks it for advice: the team hits 8% harder, and its meter fills 10% faster.', { dodge: 1.3, auraPower: 0.08, burst: 0.1 }),
        ANY.whereWereWe,
        ANY.cannotWait,
      ],
    },
  ],
};

// The boar you can do your hair in: it wants its back scratched, cannot count to six and carries a village with a bakery.
const pumiglet: SkillTree = {
  root: 'rock-throw',
  tiers: [
    {
      attack: [
        ROCK.pebblePair,
        ROCK.skippingStone,
        attack('a-bit-to-the-left', 'A Bit to the Left', 'rock', 78, 'Somebody to scratch it at last! One good rub and two small ones, only from close by. So nice that it wins back 8% of its HP over 6 seconds.', { reach: 2.6, extra: [0.12, 0.12], effects: [self('mend', 0.08 / 6, 6)] }),
      ],
      strategy: [
        ROCK.roughEdges,
        ROCK.sleepsLikeAStone,
        ROCK.dustUpTheNose,
      ],
    },
    {
      attack: [
        ROCK.stoneByStone,
        ROCK.thousandYearStone,
        attack('there-goes-the-hair', 'There Goes the Hair', 'rock', 88, 'The foe does its hair in the shiny back, and then the mirror backs up. The foe flies far and hits 15% weaker for 8 seconds. Only from close by.', { reach: 2.6, push: 2.2, effects: [foe('power', -0.15)] }),
      ],
      strategy: [
        ANY.grumpyMorning,
        ANY.veryLongStory,
        ANY.notToday,
      ],
    },
    {
      attack: [
        FIRE.furnaceDoor,
        GRASS.ivyRope,
        ROCK.pureRock,
      ],
      strategy: [
        ANY.lateForDinner,
        ROCK.chalkMark,
        ANY.leaveMyFriendsBe,
      ],
    },
    {
      attack: [
        ROCK.theMountainStays,
        upgrade('that-makes-three', 'That Makes Three', 'Pebble Toss throws one big stone, then five small ones that hit even after a dodge. That makes three, it says. It aims better than it counts.', { extra: [0.12, 0.12, 0.12, 0.12, 0.12], homing: true }),
        ROCK.fineCrack,
      ],
      strategy: [
        always('fresh-rolls', 'Fresh Rolls', 'The village on its back bakes: it slowly mends all the time, and its boosts and healing reach partners close by. The tower helps it aim farther.', { reach: 2, regen: 0.003, share: true }),
        ANY.loudestFan,
        ANY.whereWereWe,
      ],
    },
  ],
};

// The shepherd of the crater: wool you can count, a roof for lunch, a haircut with a hammer, and one slow walk before bed.
const pebblamb: SkillTree = {
  root: 'rock-throw',
  tiers: [
    {
      attack: [
        ROCK.pebbleInTheShoe,
        ROCK.graniteNudge,
        attack('counting-sheep', 'Counting Sheep', 'rock', 76, 'The foe counts the pebbles in its wool and nods off for a moment. Even after that it is half asleep, and hits 15% weaker for 8 seconds.', { effects: [foe('stun', 1, 0.8), foe('power', -0.15)] }),
      ],
      strategy: [
        ROCK.slowToAnger,
        ANY.underTheBlanket,
        ANY.mondayMorning,
      ],
    },
    {
      attack: [
        ROCK.stoneByStone,
        ROCK.gravelSlope,
        attack('what-a-tasty-roof', 'What a Tasty Roof', 'rock', 82, 'Eats the roof of the foe: a quarter of the damage comes back as HP. Now the rain gets in, and the foe takes 15% more damage for 8 seconds.', { drain: 0.25, effects: [foe('guard', -0.15)] }),
      ],
      strategy: [
        boost('a-hammer-and-a-friend', 'A Hammer and a Friend', 'rock', 'A shearing takes both. For 12 seconds it is 20% faster and takes 10% less damage, and its hard stubble gives close attackers 15% of the damage back.', self('speed', 0.2), self('guard', 0.1), self('thorns', 0.15)),
        ANY.whatIsThatOverThere,
        ANY.sameToYou,
      ],
    },
    {
      attack: [
        METAL.dinnerBell,
        GRASS.rottenBerry,
        ROCK.pureRock,
      ],
      strategy: [
        NORMAL.staringContest,
        ANY.farTooComfy,
        ROCK.chalkMark,
      ],
    },
    {
      attack: [
        signature('once-round-the-crater', 'Once Round the Crater', 'After the signature move, one slow walk. The foe is 25% slower and hits 15% weaker for 8 seconds. The ram wins back 10% of its HP over 6 seconds.', { effects: [foe('speed', -0.25), foe('power', -0.15), self('mend', 0.1 / 6, 6)] }),
        ROCK.gravelFan,
        ANY.saltInTheWound,
      ],
      strategy: [
        ANY.whereWereWe,
        ANY.everybodySmile,
        ANY.noHurryAtAll,
      ],
    },
  ],
};

/** The families of Mount Mumble. */
export const VOLCANO: Record<string, SkillTree> = { capybub, smolotl, pumiglet, pebblamb };

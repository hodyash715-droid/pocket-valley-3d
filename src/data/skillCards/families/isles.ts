import { attack, always, signature, boost, heal, self, foe, BURN, BURN_TIME, type SkillTree } from '../kit';
import { ELECTRIC } from '../pool/electric';
import { FIRE } from '../pool/fire';
import { ANY } from '../pool/general';
import { GRASS } from '../pool/grass';
import { METAL } from '../pool/metal';
import { ROCK } from '../pool/rock';
import { WATER } from '../pool/water';
import { WIND } from '../pool/wind';

// The turtle that becomes an island: small fish, a forgotten anchor and lucky coral come along for the ride.
const atollet: SkillTree = {
  root: 'water-gun',
  tiers: [
    {
      attack: [
        WATER.secondHelping,
        WATER.coldShower,
        attack('fish-pedicure', 'Fish Pedicure', 'water', 76, 'After the splash, three small fish from its shell nibble at the toes, even after a dodge. It tickles: the foe hits 15% weaker for 8 seconds.', { extra: [0.1, 0.1, 0.1], homing: true, effects: [foe('power', -0.15)] }),
      ],
      strategy: [
        WATER.highTide,
        WATER.raincoat,
        ANY.whatIsThatOverThere,
      ],
    },
    {
      attack: [
        WATER.soakingSplash,
        WATER.returningWave,
        attack('anchors-up', 'Anchors Up!', 'water', 80, 'Some boat forgot an anchor on it. Throws it much farther than usual and drags the foe over. Now the foe has to carry it: 15% slower for 8 seconds.', { reach: 11, push: -2.4, effects: [foe('speed', -0.15)] }),
      ],
      strategy: [
        ANY.littleTattletale,
        ANY.noHurryAtAll,
        ANY.veryLongStory,
      ],
    },
    {
      attack: [
        ELECTRIC.thunderTide,
        GRASS.rottenBerry,
        WATER.pureWater,
      ],
      strategy: [
        always('touch-for-luck', 'Touch for Luck', 'Everybody touches its coral, and it works: the whole team takes 10% less damage while it is on the field, and its signature meter fills 15% faster.', { auraGuard: 0.1, burst: 0.15 }),
        WATER.undertow,
        ANY.farTooComfy,
      ],
    },
    {
      attack: [
        signature('the-island-woke-up', 'The Island Woke Up', 'After the signature move the foe gets a fright and hits 20% weaker for 8 seconds, and the island is 30% faster for 12 seconds. It was only asleep.', { effects: [foe('power', -0.2), self('speed', 0.3)] }),
        WATER.splashFan,
        WATER.leakyTap,
      ],
      strategy: [
        ANY.enoughForEveryone,
        ANY.loudestFan,
        ANY.fiveMoreMinutes,
      ],
    },
  ],
};

// The hermit in the crystal: it throws its house, polishes the walls and opens the door only for lunch.
const pincrit: SkillTree = {
  root: 'rock-throw',
  tiers: [
    {
      attack: [
        ROCK.pebblePair,
        ROCK.skippingStone,
        attack('moving-house', 'Moving House', 'rock', 96, 'Throws its whole house at the foe, and without it is 20% faster for 12 seconds. Ready again only after 5 seconds: a new home is hard to find.', { wait: 5, effects: [self('speed', 0.2)] }),
      ],
      strategy: [
        boost('far-too-clean', 'Far Too Clean', 'rock', 'Its crystals are so clear that everyone bumps into them. For 12 seconds it hits 20% harder, and whoever strikes from close by gets 30% back.', self('thorns', 0.3), self('power', 0.2)),
        ROCK.sleepsLikeAStone,
        ANY.whoMe,
      ],
    },
    {
      attack: [
        ROCK.pebbleInTheShoe,
        ROCK.halfAndHalf,
        attack('open-for-lunch', 'Open for Lunch', 'rock', 82, 'Its shell opens only for friends, or for lunch. Drags the foe in and wins back 10% of its HP over 6 seconds. The foe is not a friend.', { push: -2.2, effects: [self('mend', 0.1 / 6, 6)] }),
      ],
      strategy: [
        ANY.stubbornAsEver,
        ROCK.chalkMark,
        ANY.lateForDinner,
      ],
    },
    {
      attack: [
        METAL.clearanceSale,
        GRASS.mossBlanket,
        ROCK.pureRock,
      ],
      strategy: [
        ANY.enoughForEveryone,
        ANY.napInBetween,
        ANY.veryLongStory,
      ],
    },
    {
      attack: [
        signature('seeing-stars', 'Seeing Stars', 'There is a night sky in its shell. After the signature move the foe sees stars too: 30% slower and 20% more damage taken for 8 seconds.', { effects: [foe('speed', -0.3), foe('guard', -0.2)] }),
        ROCK.gravelFan,
        ANY.aSenseForTrouble,
      ],
      strategy: [
        ANY.fiveMoreMinutes,
        ANY.everybodySmile,
        ANY.cannotWait,
      ],
    },
  ],
};

// The round thief of the docks: your lunch in its beak, a wave under its feet, and never once nervous.
const pipuff: SkillTree = {
  root: 'gust',
  tiers: [
    {
      attack: [
        WIND.insideOutUmbrella,
        WIND.coldDraught,
        attack('was-that-yours', 'Was That Yours?', 'wind', 84, 'Eats the lunch of the foe: a quarter of the damage comes back as HP, and the hungry foe hits 15% weaker for 8 seconds. Only from close by.', { reach: 2.6, drain: 0.25, effects: [foe('power', -0.15)] }),
      ],
      strategy: [
        WIND.freshAir,
        heal('fish-from-yesterday', 'Fish from Yesterday', 'wind', 'There is always one left in its beak. Wins back 15% of its HP over 6 seconds and hits 20% harder for 12 seconds. Better not to smell it.', self('mend', 0.15 / 6, 6), self('power', 0.2)),
        ANY.whoMe,
      ],
    },
    {
      attack: [
        WIND.breatheIn,
        WIND.runningStart,
        attack('off-just-in-time', 'Off Just in Time', 'wind', 80, 'Surfs on a wave of wind and jumps off before the end. The wave goes on: wide, much farther than usual, and it shoves the foe back.', { reach: 11, radius: 2.1, push: 1.8 }),
      ],
      strategy: [
        WIND.airCushion,
        ANY.littleTattletale,
        ANY.notToday,
      ],
    },
    {
      attack: [
        ELECTRIC.spareBattery,
        FIRE.stolenWarmth,
        WIND.pureWind,
      ],
      strategy: [
        WIND.mouthfulOfWind,
        ANY.enoughForEveryone,
        ANY.leaveMyFriendsBe,
      ],
    },
    {
      attack: [
        signature('quiet-in-here', 'Quiet in Here', 'Lovely, here in the middle of the storm. The signature move wins back 15% of its HP over 6 seconds, and for 12 seconds close attackers get 30% back.', { effects: [self('mend', 0.15 / 6, 6), self('thorns', 0.3)] }),
        WIND.breezeFan,
        ANY.saltInTheWound,
      ],
      strategy: [
        ANY.whereWereWe,
        ANY.loudestFan,
        ANY.noHurryAtAll,
      ],
    },
  ],
};

// The jelly that blinks, shines the boats home, dances to its own music and lights a sun at the bottom of the sea.
const blinkjel: SkillTree = {
  root: 'thunder-shock',
  tiers: [
    {
      attack: [
        ELECTRIC.tremblingZap,
        ELECTRIC.woollySweater,
        attack('yes-no-maybe', 'Yes, No, Maybe?', 'electric', 76, 'Blinks three times, and the last two hit even after a dodge. The foe wonders what it means and takes 15% more damage for 8 seconds.', { extra: [0.12, 0.12], homing: true, effects: [foe('guard', -0.15)] }),
      ],
      strategy: [
        ELECTRIC.fullyCharged,
        ELECTRIC.quickRecharge,
        ELECTRIC.shortCircuit,
      ],
    },
    {
      attack: [
        ELECTRIC.zapZapZap,
        ELECTRIC.longDistanceCall,
        attack('full-volume', 'Full Volume', 'electric', 78, 'Lets the foe hear the music it dances to, and the foe stops for a moment. Only from close by, but very hard to step out of.', { reach: 3.4, radius: 2.8, effects: [foe('stun', 1, 0.8)] }),
      ],
      strategy: [
        ANY.whatIsThatOverThere,
        ELECTRIC.electricFence,
        ANY.likeAtGrandmas,
      ],
    },
    {
      attack: [
        METAL.dinnerBell,
        WATER.fullBucket,
        ELECTRIC.pureElectric,
      ],
      strategy: [
        ELECTRIC.powerCut,
        always('and-where-is-my-thanks', 'And Where Is My Thanks?', 'Lights the way: while it is on the field, the team hits 8% harder. It hits a burning, poisoned or slowed foe 15% harder. Not a word from the fish.', { auraPower: 0.08, prey: 0.15 }),
        ANY.enoughForEveryone,
      ],
    },
    {
      attack: [
        signature('good-morning-everybody', 'Good Morning!', 'Its own sun comes up. After the signature move the foe burns for 6 seconds, and is easy to see: the whole team hits it 20% harder for 8 seconds.', { effects: [foe('burn', BURN, BURN_TIME), foe('mark', 0.2)] }),
        ELECTRIC.boltFan,
        ELECTRIC.numbingJolt,
      ],
      strategy: [
        ANY.fiveMoreMinutes,
        ANY.cannotWait,
        ANY.notToday,
      ],
    },
  ],
};

/** The families of the Coral Isles. */
export const ISLES: Record<string, SkillTree> = { atollet, pincrit, pipuff, blinkjel };

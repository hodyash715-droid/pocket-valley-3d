import { attack, always, signature, weaken, heal, self, foe, BURN, BURN_TIME, type SkillTree } from '../kit';
import { ELECTRIC } from '../pool/electric';
import { FIRE } from '../pool/fire';
import { ANY } from '../pool/general';
import { GRASS } from '../pool/grass';
import { METAL } from '../pool/metal';
import { NORMAL } from '../pool/normal';
import { ROCK } from '../pool/rock';
import { WATER } from '../pool/water';
import { WIND } from '../pool/wind';

// A round, sleepy bird: rolls over the foe, naps in between and promises the wrong weather.
const breezeling: SkillTree = {
  root: 'gust',
  tiers: [
    {
      attack: [
        WIND.roundTrip,
        attack('rolling-with-laughter', 'Rolling with Laughter', 'wind', 82, 'Rolls over the foe and shoves it back, then rolls over it again for a small second hit, because it cannot stop. Only from close by.', { reach: 2.6, extra: [0.2], push: 1.6 }),
        WIND.chimneyPull,
      ],
      strategy: [
        WIND.freshAir,
        WIND.airCushion,
        WIND.quickBreather,
      ],
    },
    {
      attack: [
        WIND.insideOutUmbrella,
        WIND.cleanSweep,
        WIND.doorSlam,
      ],
      strategy: [
        weaken('wrong-forecast', 'Wrong Forecast', 'wind', 'Its tail promised sunshine, so the foe came without a coat. For 8 seconds it is 20% slower, and the whole team hits it 20% harder.', foe('mark', 0.2), foe('speed', -0.2)),
        ANY.napInBetween,
        ANY.sameToYou,
      ],
    },
    {
      attack: [
        ELECTRIC.thunderTide,
        WATER.monsoonBloom,
        WIND.pureWind,
      ],
      strategy: [
        weaken('dizzy-spell', 'Dizzy Spell', 'wind', 'The foe watches its two rings of wind go round until it is dizzy. It stops for a second, and hits 20% weaker for 8 seconds.', foe('stun', 1, 1), foe('power', -0.2)),
        ANY.whatIsThatOverThere,
        ANY.enoughForEveryone,
      ],
    },
    {
      attack: [
        signature('head-in-the-clouds', 'Head in the Clouds', 'After the signature move it goes right back to dreaming: wins back 15% of its HP over 6 seconds and takes 25% less damage for 12 seconds.', { effects: [self('mend', 0.15 / 6, 6), self('guard', 0.25)] }),
        WIND.breezeFan,
        ANY.aSenseForTrouble,
      ],
      strategy: [
        ANY.fiveMoreMinutes,
        ANY.loudestFan,
        ANY.cannotWait,
      ],
    },
  ],
};

// A grump with a club: shows off, waits inside a skull until somebody knocks, and collects teeth.
const acornip: SkillTree = {
  root: 'tackle',
  tiers: [
    {
      attack: [
        NORMAL.justToBeSure,
        attack('mostly-for-show', 'Mostly for Show', 'normal', 80, 'Shows how far its club can fly: much farther than usual. On the way back it lands a small second hit, even after a dodge.', { reach: 11, extra: [0.2], homing: true }),
        NORMAL.fullWeight,
      ],
      strategy: [
        ANY.lateForDinner,
        ANY.timeOut,
        ANY.whoMe,
      ],
    },
    {
      attack: [
        NORMAL.soreSpot,
        ROCK.gravelSlope,
        ROCK.graniteNudge,
      ],
      strategy: [
        ROCK.slowToAnger,
        ROCK.roughEdges,
        weaken('anybody-home', 'Anybody Home?', 'rock', 'The foe knocks on its skull helmet and waits politely for an answer. It stops for a second, and takes 20% more damage for 8 seconds.', foe('stun', 1, 1), foe('guard', -0.2)),
      ],
    },
    {
      attack: [
        GRASS.ivyRope,
        FIRE.borrowedFlame,
        ROCK.pureRock,
      ],
      strategy: [
        ANY.saltInTheWound,
        ROCK.chalkMark,
        ANY.secretSnack,
      ],
    },
    {
      attack: [
        signature('heartburn', 'Heartburn', 'Its heart is on fire, and now the foe has heartburn too. After the signature move it burns twice as hot for 6 seconds and is 20% slower for 8 seconds.', { effects: [foe('burn', BURN * 2, BURN_TIME), foe('speed', -0.2)] }),
        NORMAL.bumpyRoad,
        attack('wobbly-tooth', 'Wobbly Tooth', 'rock', 80, 'One hit and a tooth of the foe wobbles. A small second hit, and it is on the necklace. The foe hits 15% weaker for 8 seconds.', { extra: [0.24], effects: [foe('power', -0.15)] }),
      ],
      strategy: [
        ANY.fiveMoreMinutes,
        ANY.leaveMyFriendsBe,
        ANY.loudestFan,
      ],
    },
  ],
};

// A mushroom that grows into a grandfather: bad jokes, a very serious mallet and a beard full of crumbs.
const mossbug: SkillTree = {
  root: 'vine-whip',
  tiers: [
    {
      attack: [
        GRASS.doubleLash,
        GRASS.leafWhirl,
        GRASS.nettleRub,
      ],
      strategy: [
        GRASS.noonSun,
        heal('best-medicine', 'Best Medicine', 'grass', 'Laughs at its own joke until its thorns shake. Wins back 15% of its HP over 6 seconds, and for 12 seconds close attackers get 25% back.', self('mend', 0.15 / 6, 6), self('thorns', 0.25)),
        ANY.whatIsThatOverThere,
      ],
    },
    {
      attack: [
        GRASS.bitterThorns,
        attack('order-order', 'Order, Order!', 'grass', 80, 'Bangs its mallet with a very serious face. Hits a wide area, and the foe suddenly behaves: 15% weaker hits for 8 seconds.', { radius: 2.1, effects: [foe('power', -0.15)] }),
        GRASS.rootGrab,
      ],
      strategy: [
        ANY.stubbornAsEver,
        ANY.noHurryAtAll,
        ANY.littleTattletale,
      ],
    },
    {
      attack: [
        ROCK.lavaRiver,
        WATER.wetSocks,
        GRASS.pureGrass,
      ],
      strategy: [
        always('shoulder-seats', 'Shoulder Seats', 'The small mushrooms on its shoulders keep a lookout: ranged attacks reach farther. Its boosts and healing also work on partners close by.', { share: true, reach: 2 }),
        ANY.veryLongStory,
        GRASS.vineKnot,
      ],
    },
    {
      attack: [
        signature('lost-in-the-beard', 'Lost in the Beard', 'The signature move tangles the foe in its beard: 30% slower for 8 seconds. It finds old crumbs in there and wins back 15% of its HP over 6 seconds.', { effects: [foe('speed', -0.3), self('mend', 0.15 / 6, 6)] }),
        GRASS.thornFan,
        ANY.saltInTheWound,
      ],
      strategy: [
        ANY.whereWereWe,
        ANY.everybodySmile,
        ANY.showOff,
      ],
    },
  ],
};

// A bee that becomes royalty: stings with friends, spills the honey and expects a bow.
const sparkmouse: SkillTree = {
  root: 'thunder-shock',
  tiers: [
    {
      attack: [
        ELECTRIC.zapZapZap,
        attack('a-little-sting', 'A Little Sting', 'electric', 76, 'It said it would only tickle. The foe is poisoned for 6 seconds, and two small stings follow, even after a dodge.', { extra: [0.1, 0.1], homing: true, effects: [foe('poison', BURN, BURN_TIME)] }),
        ELECTRIC.woollySweater,
      ],
      strategy: [
        ELECTRIC.fullyCharged,
        ELECTRIC.electricFence,
        ELECTRIC.quickRecharge,
      ],
    },
    {
      attack: [
        ELECTRIC.tremblingZap,
        ELECTRIC.stutteringBolt,
        ELECTRIC.numbingJolt,
      ],
      strategy: [
        weaken('dance-of-the-bees', 'Dance of the Bees', 'electric', 'Dances the way to the sore spot. For 8 seconds the whole team hits the foe 20% harder, and the foe, busy watching, hits 15% weaker.', foe('mark', 0.2), foe('power', -0.15)),
        ANY.notToday,
        ANY.farTooComfy,
      ],
    },
    {
      attack: [
        WIND.squallWall,
        METAL.dinnerBell,
        ELECTRIC.pureElectric,
      ],
      strategy: [
        weaken('honey-on-the-floor', 'Honey on the Floor', 'electric', 'Somebody spilled the honey. The foe is stuck for a second, and moves and attacks 25% slower for 8 seconds.', foe('stun', 1, 1), foe('speed', -0.25)),
        ANY.secretSnack,
        ANY.loudestFan,
      ],
    },
    {
      attack: [
        signature('yes-your-majesty', 'Yes, Your Majesty', 'After the signature move the foe takes a very deep bow. For 8 seconds it takes 20% more damage and hits 20% weaker.', { effects: [foe('guard', -0.2), foe('power', -0.2)] }),
        ELECTRIC.boltFan,
        ANY.saltInTheWound,
      ],
      strategy: [
        ANY.whereWereWe,
        ANY.leaveMyFriendsBe,
        ANY.cannotWait,
      ],
    },
  ],
};

/** The families of the meadow and its road. */
export const MEADOW: Record<string, SkillTree> = { breezeling, acornip, mossbug, sparkmouse };

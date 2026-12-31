import { attack, always, signature, boost, weaken, self, foe, type SkillTree } from '../kit';
import { ELECTRIC } from '../pool/electric';
import { FIRE } from '../pool/fire';
import { ANY } from '../pool/general';
import { GRASS } from '../pool/grass';
import { METAL } from '../pool/metal';
import { ROCK } from '../pool/rock';
import { WATER } from '../pool/water';
import { WIND } from '../pool/wind';

// The drummer: taps on everything to hear if it is ripe, says sorry to the trees and sets the beat for everybody.
const nibseed: SkillTree = {
  root: 'vine-whip',
  tiers: [
    {
      attack: [
        GRASS.thirstyThorns,
        attack('is-it-ripe-yet', 'Is It Ripe Yet?', 'grass', 80, 'Taps the foe like a melon. Not ripe. And now? A small second tap. After 2 seconds it is ready to check again. Only from close by.', { reach: 2.6, wait: 2, extra: [0.2] }),
        GRASS.longStraw,
      ],
      strategy: [
        GRASS.noonSun,
        ANY.stubbornAsEver,
        GRASS.itchingPowder,
      ],
    },
    {
      attack: [
        GRASS.bitterThorns,
        attack('one-big-boom', 'One Big Boom', 'grass', 98, 'One beat with both fists. Strong and very hard to step out of, but ready again only after 5 seconds: first it says sorry to every tree.', { wait: 5, radius: 2.7 }),
        GRASS.chestnutShower,
      ],
      strategy: [
        ANY.lateForDinner,
        ANY.napInBetween,
        GRASS.sleepyPollen,
      ],
    },
    {
      attack: [
        WATER.monsoonBloom,
        WIND.vacuumCleaner,
        GRASS.pureGrass,
      ],
      strategy: [
        ANY.sameToYou,
        always('wake-up-call', 'Wake-Up Call', 'Its drum is heard far away, and its ranged attacks reach farther too. It wakes old seeds, and once in a battle itself: up again with 20% of its HP.', { phoenix: 0.2, reach: 2 }),
        ANY.littleTattletale,
      ],
    },
    {
      attack: [
        signature('off-the-beat', 'Off the Beat', 'After the signature move everybody dances to its drum. It is 25% faster for 12 seconds, and the foe trips along 25% slower for 8 seconds.', { effects: [self('speed', 0.25), foe('speed', -0.25)] }),
        GRASS.thornFan,
        GRASS.cherryPip,
      ],
      strategy: [
        ANY.loudestFan,
        ANY.cannotWait,
        GRASS.sunLunch,
      ],
    },
  ],
};

// The friendly hill: says hello with dust, carries birds and a temple, and gets taken for a building.
const trumpip: SkillTree = {
  root: 'rock-throw',
  tiers: [
    {
      attack: [
        ROCK.pebbleInTheShoe,
        attack('hello-again', 'Hello Again!', 'rock', 80, 'Hello, with a trunk full of dust! Very hard to step out of, but only from close by. It likes the foe, so it says hello again: a small second hit.', { reach: 3.4, radius: 2.6, extra: [0.25] }),
        ROCK.fineCrack,
      ],
      strategy: [
        ROCK.slowToAnger,
        ANY.underTheBlanket,
        ROCK.dustUpTheNose,
      ],
    },
    {
      attack: [
        ROCK.stoneByStone,
        attack('who-woke-the-birds', 'Who Woke the Birds?', 'rock', 74, 'One stamp, and the nest on its back is awake. Four cross birds fly much farther than usual and peck the foe, even after a dodge.', { reach: 11, extra: [0.08, 0.08, 0.08, 0.08], homing: true }),
        ROCK.graniteNudge,
      ],
      strategy: [
        ANY.lateForDinner,
        ANY.noHurryAtAll,
        ROCK.chalkMark,
      ],
    },
    {
      attack: [
        FIRE.furnaceDoor,
        METAL.potLid,
        ROCK.pureRock,
      ],
      strategy: [
        ANY.sameToYou,
        ANY.enoughForEveryone,
        weaken('guided-tour', 'Guided Tour', 'rock', 'The foe takes it for a temple and joins the tour. Eyes on the ceiling, the foe is 25% slower and takes 15% more damage for 8 seconds.', foe('speed', -0.25), foe('guard', -0.15)),
      ],
    },
    {
      attack: [
        ROCK.theMountainStays,
        ROCK.pebblePair,
        attack('give-that-back', 'Give That Back!', 'rock', 80, 'Throws a temple stone, then wants it back. On the way home it lands a small second hit, and each hit drags the foe closer.', { extra: [0.2], push: -2 }),
      ],
      strategy: [
        ANY.fiveMoreMinutes,
        ANY.leaveMyFriendsBe,
        ANY.gloating,
      ],
    },
  ],
};

// The jumper: never looks, always lands, wants full marks for it, and brings the first rain.
const glidgit: SkillTree = {
  root: 'gust',
  tiers: [
    {
      attack: [
        WIND.insideOutUmbrella,
        attack('eyes-closed', 'Eyes Closed', 'wind', 78, 'Jumps off the highest branch without looking, from much farther away than usual. The foe did not see it coming either, and stops for a moment.', { reach: 11, effects: [foe('stun', 1, 0.7)] }),
        WIND.chimneyPull,
      ],
      strategy: [
        boost('ten-out-of-ten', 'Ten Out of Ten', 'wind', 'What a landing! For 12 seconds it hits 10% harder, takes 10% less damage and is 10% faster. It also wins back 10% of its HP over 6 seconds.', self('power', 0.1), self('guard', 0.1), self('speed', 0.1), self('mend', 0.1 / 6, 6)),
        WIND.airCushion,
        WIND.crosswind,
      ],
    },
    {
      attack: [
        WIND.breezeFan,
        WIND.doorSlam,
        WIND.cleanSweep,
      ],
      strategy: [
        WIND.quickBreather,
        ANY.notToday,
        WIND.mouthfulOfWind,
      ],
    },
    {
      attack: [
        WATER.wetSocks,
        FIRE.borrowedFlame,
        WIND.pureWind,
      ],
      strategy: [
        ANY.didItsHomework,
        ANY.enoughForEveryone,
        ANY.littleTattletale,
      ],
    },
    {
      attack: [
        WIND.noBrakes,
        WIND.roundTrip,
        attack('heads-down', 'Heads Down!', 'wind', 84, 'When it dives, the treetops duck. The foe does not, and takes 15% more damage for 8 seconds. Very hard to step out of, but only from close by.', { reach: 3.4, radius: 2.6, effects: [foe('guard', -0.15)] }),
      ],
      strategy: [
        always('put-out-the-bowls', 'Put Out the Bowls', 'It brings the first rain, and all run for a bowl. The whole team hits 8% harder while it stands on the field, and it slowly mends all the time.', { auraPower: 0.08, regen: 0.004 }),
        ANY.fiveMoreMinutes,
        ANY.veryLongStory,
      ],
    },
  ],
};

// The mood lizard: green, pink, mostly striped, and dressed as a party.
const swivlet: SkillTree = {
  root: 'thunder-shock',
  tiers: [
    {
      attack: [
        ELECTRIC.chargingZap,
        attack('stripes-mean-hungry', 'Stripes Mean Hungry', 'electric', 80, 'Green is calm, pink is curious. Stripes? Its tongue reaches much farther than usual and drags the foe in. A fifth of the damage comes back as HP.', { reach: 10.5, push: -2.2, drain: 0.2 }),
        ELECTRIC.liveWire,
      ],
      strategy: [
        boost('all-moods-at-once', 'All Moods at Once', 'electric', 'Green, pink and striped, all at the same time. Hits 15% harder, takes 15% less damage and is 15% faster for 12 seconds.', self('power', 0.15), self('guard', 0.15), self('speed', 0.15)),
        ELECTRIC.quickRecharge,
        ANY.whoMe,
      ],
    },
    {
      attack: [
        ELECTRIC.tremblingZap,
        attack('confetti-cannon', 'Confetti Cannon', 'electric', 74, 'It came dressed as a party. One big bang, then three small ones in all directions. Very hard to step out of.', { radius: 2.3, extra: [0.1, 0.1, 0.1] }),
        ELECTRIC.longDistanceCall,
      ],
      strategy: [
        ELECTRIC.electricFence,
        ANY.napInBetween,
        ELECTRIC.powerCut,
      ],
    },
    {
      attack: [
        WIND.headwind,
        WATER.fullBucket,
        ELECTRIC.pureElectric,
      ],
      strategy: [
        ANY.whatIsThatOverThere,
        ANY.aSenseForTrouble,
        ANY.enoughForEveryone,
      ],
    },
    {
      attack: [
        signature('green-no-pink', 'Green? No, Pink!', 'After the signature move the foe aims at the wrong colour and hits 25% weaker for 8 seconds. The lizard takes 20% less damage for 12 seconds.', { effects: [foe('power', -0.25), self('guard', 0.2)] }),
        ELECTRIC.zapZapZap,
        ELECTRIC.cracklingCircle,
      ],
      strategy: [
        ANY.everybodySmile,
        ANY.whereWereWe,
        ANY.cannotWait,
      ],
    },
  ],
};

/** The families of the Emerald Deep. */
export const JUNGLE: Record<string, SkillTree> = { nibseed, trumpip, glidgit, swivlet };

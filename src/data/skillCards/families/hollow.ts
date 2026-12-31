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

// Never alone: its mushrooms roll along, have names, come back after every rain and sleep well while it snores.
const pincap: SkillTree = {
  root: 'vine-whip',
  tiers: [
    {
      attack: [
        GRASS.bitterThorns,
        GRASS.leafWhirl,
        GRASS.rootGrab,
      ],
      strategy: [
        ANY.sameToYou,
        GRASS.sunLunch,
        GRASS.itchingPowder,
      ],
    },
    {
      attack: [
        GRASS.doubleLash,
        attack('wait-for-us', 'Wait for Us!', 'grass', 78, 'Rolls downhill into the foe and shoves it back. The mushrooms roll in after it: a small second hit, and the foe is poisoned for 6 seconds.', { extra: [0.2], push: 1.8, effects: [foe('poison', BURN, BURN_TIME)] }),
        GRASS.nettleRub,
      ],
      strategy: [
        GRASS.noonSun,
        GRASS.vineKnot,
        ANY.lateForDinner,
      ],
    },
    {
      attack: [
        ROCK.lavaRiver,
        WIND.vacuumCleaner,
        GRASS.pureGrass,
      ],
      strategy: [
        ANY.stubbornAsEver,
        weaken('you-stepped-on-gus', 'You Stepped on Gus!', 'grass', 'Gus is a mushroom. The foe is poisoned for 6 seconds. For 8 seconds it says sorry to all the others, 15% slower, and the team hits it 15% harder.', foe('poison', BURN, BURN_TIME), foe('mark', 0.15), foe('speed', -0.15)),
        ANY.gloating,
      ],
    },
    {
      attack: [
        GRASS.gardenGift,
        GRASS.thornFan,
        attack('the-hill-is-snoring', 'The Hill Is Snoring', 'grass', 80, 'Hrrrr: a big hit. Pshhh: a small one. Very hard to step out of. The foe has not slept all night: 15% slower for 8 seconds. The campers sleep on.', { radius: 2.3, extra: [0.2], effects: [foe('speed', -0.15)] }),
      ],
      strategy: [
        always('after-the-rain', 'After the Rain', 'Mushrooms come back: once in a battle it gets up with 15% of its HP. It slowly mends, and its boosts and healing also work on partners close by.', { phoenix: 0.15, regen: 0.003, share: true }),
        ANY.everybodySmile,
        ANY.farTooComfy,
      ],
    },
  ],
};

// The digger with good manners: admires its holes, shuts the mountain behind it and asks what you wanted.
const badgit: SkillTree = {
  root: 'rock-throw',
  tiers: [
    {
      attack: [
        ROCK.pebblePair,
        attack('just-one-more-hole', 'Just One More Hole', 'rock', 76, 'Digs a wide hole under the foe, admires it for a moment, and wants to dig the next one. Ready again after 2 seconds.', { radius: 2, wait: 2 }),
        ROCK.thousandYearStone,
      ],
      strategy: [
        ANY.grumpyMorning,
        ROCK.sleepsLikeAStone,
        ROCK.dustUpTheNose,
      ],
    },
    {
      attack: [
        ROCK.pebbleInTheShoe,
        attack('born-in-a-barn', 'Born in a Barn?', 'rock', 80, 'Walks through a mountain at the foe, then slams it shut: a small second hit. Behind a closed door it takes 15% less damage for 12 seconds.', { extra: [0.2], effects: [self('guard', 0.15)] }),
        ROCK.fineCrack,
      ],
      strategy: [
        ANY.sameToYou,
        ROCK.chalkMark,
        NORMAL.badJoke,
      ],
    },
    {
      attack: [
        FIRE.borrowedFlame,
        METAL.potLid,
        ROCK.pureRock,
      ],
      strategy: [
        ANY.lateForDinner,
        ANY.aSenseForTrouble,
        ANY.secretSnack,
      ],
    },
    {
      attack: [
        signature('did-you-want-something', 'Did You Want Something?', 'After the signature move it turns round and asks. The foe stops for a second. Then it creeps off, 20% slower, and takes 20% more damage for 8 seconds.', { effects: [foe('stun', 1, 1), foe('speed', -0.2), foe('guard', -0.2)] }),
        ROCK.gravelFan,
        ROCK.graniteNudge,
      ],
      strategy: [
        always('real-gold-by-the-way', 'Real Gold, by the Way', 'The team feels rich: it hits 8% harder and takes 5% less damage while that stripe is on the field. Pride fills the signature meter 10% faster.', { auraPower: 0.08, auraGuard: 0.05, burst: 0.1 }),
        ANY.showOff,
        ANY.leaveMyFriendsBe,
      ],
    },
  ],
};

// Neither duck nor beaver: slaps the news across the lake, looks for the bottom, finds breakfast and was never there.
const plipus: SkillTree = {
  root: 'water-gun',
  tiers: [
    {
      attack: [
        WATER.secondHelping,
        WATER.whirlpool,
        WATER.coldShower,
      ],
      strategy: [
        ANY.grumpyMorning,
        WATER.seaSip,
        weaken('duck-or-beaver', 'Duck or Beaver?', 'water', 'The foe thinks until its head smokes: it burns for 6 seconds, and for 8 seconds it is 20% slower and hits 15% weaker. The right answer: neither.', foe('speed', -0.2), foe('power', -0.15), foe('burn', BURN, BURN_TIME)),
      ],
    },
    {
      attack: [
        WATER.pressureJet,
        attack('news-travels-fast', 'News Travels Fast', 'water', 78, 'Slaps the lake: much farther than usual, and the echo is a small second hit. All know where the foe is: the team hits it 15% harder for 8 seconds.', { reach: 11, extra: [0.15], effects: [foe('mark', 0.15)] }),
        attack('still-no-bottom', 'Still No Bottom', 'water', 98, 'Dives to look for the bottom of the lake and finds only breakfast: a third of the damage comes back as HP. Ready again only after 5 seconds.', { wait: 5, drain: 0.33 }),
      ],
      strategy: [
        ANY.stubbornAsEver,
        WATER.undertow,
        ANY.notToday,
      ],
    },
    {
      attack: [
        WIND.headwind,
        GRASS.mossBlanket,
        WATER.pureWater,
      ],
      strategy: [
        ANY.lateForDinner,
        ANY.sameToYou,
        ANY.farTooComfy,
      ],
    },
    {
      attack: [
        signature('nothing-to-see-here', 'Nothing to See Here', 'A fifth of the damage of the signature move comes back as HP. Then the lake is smooth. The foe hits water: 20% slower and 20% weaker for 8 seconds.', { drain: 0.2, effects: [foe('speed', -0.2), foe('power', -0.2)] }),
        WATER.splashFan,
        ANY.saltInTheWound,
      ],
      strategy: [
        ANY.everybodySmile,
        ANY.noHurryAtAll,
        ANY.whereWereWe,
      ],
    },
  ],
};

// The curious lamp: asks why, brings you home to the wrong house, and still waits for its first ship.
const lampin: SkillTree = {
  root: 'thunder-shock',
  tiers: [
    {
      attack: [
        ELECTRIC.tremblingZap,
        attack('but-why', 'But Why?', 'electric', 74, 'Its lamp is on, so it has questions. One big hit and two small ones, and no dodge can escape those. After 2 seconds it is ready to ask again.', { extra: [0.07, 0.07], homing: true, wait: 2 }),
        attack('home-but-whose', 'Home, but Whose?', 'electric', 74, 'Lights the foe the way home, only not to its own home. Throws it far back, and in the strange kitchen it stops for a moment.', { push: 2.4, effects: [foe('stun', 1, 0.8)] }),
      ],
      strategy: [
        ELECTRIC.fullyCharged,
        ANY.timeOut,
        ANY.whatIsThatOverThere,
      ],
    },
    {
      attack: [
        ELECTRIC.zapZapZap,
        ELECTRIC.woollySweater,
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
        WIND.suddenBreeze,
        WATER.wetSocks,
        ELECTRIC.pureElectric,
      ],
      strategy: [
        ANY.lateForDinner,
        ANY.veryLongStory,
        ANY.secretSnack,
      ],
    },
    {
      attack: [
        NORMAL.theLastWord,
        ELECTRIC.boltFan,
        attack('a-ship-at-last', 'A Ship at Last!', 'electric', 98, 'It is only the foe, but it waves it in all the same. Drags it in from much farther away than usual. Ready again only after 5 seconds.', { reach: 11, push: -2.4, wait: 5 }),
      ],
      strategy: [
        always('look-up-here', 'Look Up Here!', 'Shines so that all can find the highest rock. While it is there, the team hits 5% harder and takes 5% less damage. Its ranged attacks reach farther.', { reach: 2, auraPower: 0.05, auraGuard: 0.05 }),
        ANY.whereWereWe,
        ANY.gloating,
      ],
    },
  ],
};

/** The families of Umber Hollow. */
export const HOLLOW: Record<string, SkillTree> = { pincap, badgit, plipus, lampin };

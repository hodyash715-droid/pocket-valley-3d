import { attack, always, signature, boost, self, foe, BURN, BURN_TIME, type SkillTree } from '../kit';
import { FIRE } from '../pool/fire';
import { ANY } from '../pool/general';
import { GRASS } from '../pool/grass';
import { METAL } from '../pool/metal';
import { NORMAL } from '../pool/normal';
import { ROCK } from '../pool/rock';
import { WATER } from '../pool/water';
import { WIND } from '../pool/wind';

// The forgetful squirrel: throws forty nuts, hits with three, sweeps the forest and roasts chestnuts on the way.
const conkit: SkillTree = {
  root: 'ember',
  tiers: [
    {
      attack: [
        FIRE.comeWarmUp,
        attack('three-out-of-forty', 'Three out of Forty', 'fire', 80, 'Throws forty nuts, much farther than usual. Three of them hit: a big one and two small ones. That is its best score so far.', { reach: 11, extra: [0.12, 0.12] }),
        FIRE.infernoCharge,
      ],
      strategy: [
        FIRE.innerHeat,
        ANY.stubbornAsEver,
        FIRE.thickSmoke,
      ],
    },
    {
      attack: [
        FIRE.twinCinders,
        attack('autumn-cleaning', 'Autumn Cleaning', 'fire', 82, 'Sweeps the path with a burning tail. Now it is clean, and the foe burns for 6 seconds. Very hard to step out of, but only from close by.', { reach: 3.4, radius: 2.8, effects: [foe('burn', BURN, BURN_TIME)] }),
        FIRE.burntDinner,
      ],
      strategy: [
        FIRE.burningHeart,
        ANY.lateForDinner,
        ANY.whoMe,
      ],
    },
    {
      attack: [
        ROCK.lavaRiver,
        METAL.clearanceSale,
        FIRE.pureFire,
      ],
      strategy: [
        always('what-luck-a-nut', 'What Luck, a Nut!', 'It keeps finding nuts and has no idea who buried them. It slowly mends all the time, and cracks a burning, poisoned or slowed foe 20% harder.', { regen: 0.004, prey: 0.2 }),
        ANY.notToday,
        FIRE.blindingFlash,
      ],
    },
    {
      attack: [
        signature('roast-chestnuts', 'Roast Chestnuts', 'After the signature move the foe burns for 6 seconds. The king eats roast chestnuts until it is well padded: 25% less damage for 12 seconds.', { effects: [foe('burn', BURN, BURN_TIME), self('guard', 0.25)] }),
        FIRE.cinderFan,
        FIRE.warmWelcome,
      ],
      strategy: [
        ANY.everybodySmile,
        ANY.cannotWait,
        ANY.sameToYou,
      ],
    },
  ],
};

// The stag that turns into a forest: four legs that disagree, leaves it is offended about, and benches all round.
const fawnel: SkillTree = {
  root: 'vine-whip',
  tiers: [
    {
      attack: [
        GRASS.doubleLash,
        attack('two-opinions', 'Two Opinions', 'grass', 78, 'The front legs hit at once. The back legs think it over, then add a small hit. For once they agree, and it is 15% faster for 12 seconds.', { extra: [0.2], effects: [self('speed', 0.15)] }),
        GRASS.longStraw,
      ],
      strategy: [
        boost('nice-twigs-no', 'Nice Twigs, No?', 'grass', 'Say something nice about them and it stands up straight: for 12 seconds it hits 15% harder, takes 15% less damage and gives close attackers 15% back.', self('power', 0.15), self('guard', 0.15), self('thorns', 0.15)),
        GRASS.sunLunch,
        GRASS.vineKnot,
      ],
    },
    {
      attack: [
        GRASS.bitterThorns,
        attack('autumn-again', 'Autumn Again?', 'grass', 98, 'It loses its leaves, takes offence and throws them all at the foe, much farther than usual. New ones have to grow: ready again only after 5 seconds.', { reach: 11, wait: 5 }),
        GRASS.cherryPip,
      ],
      strategy: [
        ANY.lateForDinner,
        ANY.notToday,
        GRASS.sleepyPollen,
      ],
    },
    {
      attack: [
        WATER.monsoonBloom,
        ROCK.boulderThorn,
        GRASS.pureGrass,
      ],
      strategy: [
        ANY.everybodySmile,
        ANY.whoMe,
        ANY.whatIsThatOverThere,
      ],
    },
    {
      attack: [
        signature('wet-paint', 'Wet Paint', 'The signature move seats the foe on a wet bench: for 8 seconds the team hits its stripes 20% harder. The stag wins back 15% of its HP over 6 seconds.', { effects: [foe('mark', 0.2), self('mend', 0.15 / 6, 6)] }),
        GRASS.thirstyThorns,
        GRASS.chestnutShower,
      ],
      strategy: [
        ANY.whereWereWe,
        ANY.noHurryAtAll,
        ANY.aSenseForTrouble,
      ],
    },
  ],
};

// The paper dragon: still a shopping list at heart, sharp at the edges, and nobody knows where to open it.
const creaslet: SkillTree = {
  root: 'gust',
  tiers: [
    {
      attack: [
        WIND.insideOutUmbrella,
        attack('do-not-forget-the-eggs', 'Do Not Forget the Eggs', 'wind', 78, 'It was a shopping list once. One big hit, then the eggs: two small ones. The rest becomes an omelette and wins back 6% of its HP over 6 seconds.', { extra: [0.12, 0.12], effects: [self('mend', 0.06 / 6, 6)] }),
        WIND.runningStart,
      ],
      strategy: [
        ANY.grumpyMorning,
        WIND.airCushion,
        ANY.veryLongStory,
      ],
    },
    {
      attack: [
        WIND.breatheIn,
        attack('plaster-anyone', 'Plaster, Anyone?', 'wind', 82, 'The foe strokes it the wrong way: a cut. Then the right way: a small second cut. For 12 seconds close attackers get 15% back. Only from close by.', { reach: 2.6, extra: [0.2], effects: [self('thorns', 0.15)] }),
        WIND.coldDraught,
      ],
      strategy: [
        WIND.quickBreather,
        WIND.crosswind,
        WIND.mouthfulOfWind,
      ],
    },
    {
      attack: [
        WATER.wetSocks,
        FIRE.stolenWarmth,
        WIND.pureWind,
      ],
      strategy: [
        always('seen-from-the-side', 'Seen from the Side', 'From the side it is as thin as a page: dodging is ready again 60% faster. A burning, poisoned or slowed foe sees even less and is hit 15% harder.', { dodge: 1.6, prey: 0.15 }),
        ANY.likeAtGrandmas,
        ANY.sameToYou,
      ],
    },
    {
      attack: [
        signature('open-here', 'Open Here', 'After the signature move the foe looks for the place to open it and takes 20% more damage for 8 seconds. It folds up tight: 25% less for 12 seconds.', { effects: [foe('guard', -0.2), self('guard', 0.25)] }),
        WIND.breezeFan,
        WIND.bangingShutter,
      ],
      strategy: [
        ANY.loudestFan,
        ANY.didItsHomework,
        ANY.whereWereWe,
      ],
    },
  ],
};

// The book that reads itself: bites when opened in the middle, tells its story in a whisper and gives away the end.
const leaflit: SkillTree = {
  root: 'tackle',
  tiers: [
    {
      attack: [
        NORMAL.stubbornBump,
        attack('not-in-the-middle', 'Not in the Middle!', 'normal', 88, 'The foe opens it in the middle, and it bites. With its nose between the pages, the foe is 25% slower for 8 seconds. Only from close by.', { reach: 2.6, effects: [foe('speed', -0.25)] }),
        NORMAL.rudeWord,
      ],
      strategy: [
        NORMAL.bigMouth,
        NORMAL.chocolateCake,
        NORMAL.badJoke,
      ],
    },
    {
      attack: [
        NORMAL.justToBeSure,
        attack('once-upon-a-time', 'Once Upon a Time', 'normal', 76, 'Tells its story in a whisper, from much farther away than usual. The foe leans in to hear it, and takes 15% more damage for 8 seconds.', { reach: 11, effects: [foe('guard', -0.15)] }),
        NORMAL.awfulRacket,
      ],
      strategy: [
        NORMAL.iWasHereFirst,
        NORMAL.staringContest,
        ANY.farTooComfy,
      ],
    },
    {
      attack: [
        ROCK.sinkhole,
        WIND.suddenBreeze,
        NORMAL.perfectlyNormal,
      ],
      strategy: [
        always('spoiler-alert', 'Spoiler Alert', 'Knows how it ends for a burning, poisoned or slowed foe, and hits it 20% harder. It tells all: its boosts and healing also work on partners close by.', { prey: 0.2, share: true }),
        ANY.napInBetween,
        ANY.littleTattletale,
      ],
    },
    {
      attack: [
        NORMAL.theLastWord,
        NORMAL.soreSpot,
        attack('a-small-correction', 'A Small Correction', 'normal', 84, 'Drinks the word "strong" from the foe and leaves "cuddly". A fifth of the damage comes back as HP, and it hits 15% harder for 12 seconds.', { drain: 0.2, effects: [self('power', 0.15)] }),
      ],
      strategy: [
        ANY.whereWereWe,
        ANY.leaveMyFriendsBe,
        ANY.lateForDinner,
      ],
    },
  ],
};

/** The families of Pagewood. */
export const LIBRARY: Record<string, SkillTree> = { conkit, fawnel, creaslet, leaflit };

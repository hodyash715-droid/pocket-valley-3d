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

// A plush dog left on a bench: won with three rings, as heavy as a sofa, never gives back the stick, and finds everything that was lost.
const stitchpup: SkillTree = {
  root: 'tackle',
  tiers: [
    {
      attack: [
        NORMAL.justToBeSure,
        attack('you-won-the-foe', 'You Won the Foe!', 'normal', 74, 'One big ring and two small ones, and all three land on the foe. Now it is a prize: the whole team hits it 15% harder for 8 seconds.', { extra: [0.14, 0.14], effects: [foe('mark', 0.15)] }),
        NORMAL.cheekyShove,
      ],
      strategy: [
        NORMAL.iWasHereFirst,
        NORMAL.chocolateCake,
        ANY.veryLongStory,
      ],
    },
    {
      attack: [
        NORMAL.bumpyRoad,
        attack('fold-out-sofa', 'Fold-Out Sofa', 'normal', 98, 'Opens on top of the foe, which stops for a moment. Very hard to step out of, but only from close by. It takes 5 seconds to fold it up again.', { reach: 3.4, radius: 2.8, wait: 5, effects: [foe('stun', 1, 0.9)] }),
        NORMAL.rudeWord,
      ],
      strategy: [
        ANY.grumpyMorning,
        NORMAL.staringContest,
        ANY.aSenseForTrouble,
      ],
    },
    {
      attack: [
        GRASS.ivyRope,
        WIND.vacuumCleaner,
        NORMAL.perfectlyNormal,
      ],
      strategy: [
        always('try-and-catch-me', 'Try and Catch Me', 'It has got the stick, and you have not. Dodging is ready again 50% faster, chewing slowly mends it, and pride fills the signature meter 10% faster.', { dodge: 1.5, regen: 0.003, burst: 0.1 }),
        ANY.cannotWait,
        ANY.whatIsThatOverThere,
      ],
    },
    {
      attack: [
        NORMAL.theLastWord,
        NORMAL.stubbornBump,
        NORMAL.awfulRacket,
      ],
      strategy: [
        always('lost-and-found', 'Lost and Found', 'All that is lost turns up, even itself: once in a battle, with 20% of its HP. The team gets lost gloves: it hits 5% harder and takes 5% less damage.', { phoenix: 0.2, auraPower: 0.05, auraGuard: 0.05 }),
        ANY.leaveMyFriendsBe,
        ANY.lateForDinner,
      ],
    },
  ],
};

// A carousel horse: gallops without getting anywhere, makes its riders sick, and has never told the grey one.
const whinnikin: SkillTree = {
  root: 'metal-knock',
  tiers: [
    {
      attack: [
        METAL.nutsAndBolts,
        attack('galloping-on-the-spot', 'Galloping on the Spot', 'metal', 76, 'One big kick and three small ones, only from close by. Ready again after 2 seconds. It is quite sure that it is three valleys away by now.', { reach: 2.6, extra: [0.07, 0.07, 0.07], wait: 2 }),
        METAL.giantMagnet,
      ],
      strategy: [
        ANY.lateForDinner,
        ANY.underTheBlanket,
        METAL.stoppedClock,
      ],
    },
    {
      attack: [
        METAL.patchByPatch,
        METAL.alarmClock,
        METAL.bigWrench,
      ],
      strategy: [
        weaken('one-more-ride', 'One More Ride!', 'metal', 'The foe asked for it. Now it feels sick: poisoned for 6 seconds, and so green that the whole team hits it 20% harder for 8 seconds.', foe('poison', BURN, BURN_TIME), foe('mark', 0.2)),
        ANY.sameToYou,
        METAL.tightSpring,
      ],
    },
    {
      attack: [
        ELECTRIC.spareBattery,
        FIRE.borrowedFlame,
        METAL.pureMetal,
      ],
      strategy: [
        METAL.rustyJoints,
        ANY.noHurryAtAll,
        ANY.farTooComfy,
      ],
    },
    {
      attack: [
        signature('six-years-old-again', 'Six Years Old Again', 'After the signature move the foe is six again. It hits 25% weaker for 8 seconds and feeds the horse: a quarter of the damage comes back as HP.', { drain: 0.25, effects: [foe('power', -0.25)] }),
        METAL.looseScrew,
        attack('the-grey-one-found-out', 'The Grey One Found Out', 'metal', 98, 'Somebody told the grey horse. It comes from much farther than usual and kicks the foe far back. It is ready again only after 5 seconds.', { reach: 11, push: 2.4, wait: 5 }),
      ],
      strategy: [
        ANY.whereWereWe,
        ANY.everybodySmile,
        ANY.notToday,
      ],
    },
  ],
};

// A jack-in-the-box: nods until the evening, knows one joke that ends in fire, and has swapped places with a king.
const boinglet: SkillTree = {
  root: 'ember',
  tiers: [
    {
      attack: [
        FIRE.twinCinders,
        FIRE.matchbox,
        FIRE.firePopcorn,
      ],
      strategy: [
        weaken('nodding-until-evening', 'Nodding Until Evening', 'fire', 'It nods, the foe nods back and cannot stop. Too hot? Yes, yes: it burns for 6 seconds. For 8 seconds it hits 15% weaker and takes 15% more damage.', foe('guard', -0.15), foe('power', -0.15), foe('burn', BURN, BURN_TIME)),
        FIRE.hotDoNotTouch,
        ANY.tooMuchSugar,
      ],
    },
    {
      attack: [
        FIRE.comeWarmUp,
        attack('for-the-back-row', 'For the Back Row', 'fire', 80, 'Its only joke, told so loudly that it reaches much farther than usual. The end of it is on fire, and so is the foe: it burns for 6 seconds.', { reach: 11, effects: [foe('burn', BURN, BURN_TIME)] }),
        FIRE.burntDinner,
      ],
      strategy: [
        NORMAL.badJoke,
        ANY.timeOut,
        ANY.didItsHomework,
      ],
    },
    {
      attack: [
        ROCK.sinkhole,
        WIND.headwind,
        FIRE.pureFire,
      ],
      strategy: [
        always('nobody-in-the-box', 'Nobody in the Box', 'All quiet, lid shut. BOING! Once in a battle it is up again with 20% of its HP. A burning, poisoned or slowed foe is hit 15% harder.', { phoenix: 0.2, prey: 0.15 }),
        FIRE.blindingFlash,
        ANY.littleTattletale,
      ],
    },
    {
      attack: [
        signature('trading-places', 'Trading Places', 'It once worked with a king. After the signature move the foe hits 20% weaker for 8 seconds, and the fool hits 25% harder for 12 seconds.', { effects: [foe('power', -0.2), self('power', 0.25)] }),
        FIRE.cinderFan,
        FIRE.infernoCharge,
      ],
      strategy: [
        ANY.loudestFan,
        ANY.secretSnack,
        ANY.notToday,
      ],
    },
  ],
};

// A penguin magician: the magic word is please, there are no sleeves, and the lake it made vanish has to be somewhere.
const tuxlet: SkillTree = {
  root: 'water-gun',
  tiers: [
    {
      attack: [
        WATER.secondHelping,
        attack('what-do-we-say', 'What Do We Say?', 'water', 76, 'It waves its wand: nothing. Please: a big splash. Thank you: two small ones that hit even after a dodge. It takes 10% less damage for 12 seconds.', { extra: [0.12, 0.12], homing: true, effects: [self('guard', 0.1)] }),
        WATER.jawSnap,
      ],
      strategy: [
        WATER.seaSip,
        NORMAL.bigMouth,
        WATER.undertow,
      ],
    },
    {
      attack: [
        WATER.pressureJet,
        attack('behind-your-ear', 'Behind Your Ear', 'water', 84, 'Finds a coin behind the ear of the foe, from much farther away than usual, and keeps it: a quarter of the damage comes back as HP.', { reach: 11, drain: 0.25 }),
        WATER.whirlpool,
      ],
      strategy: [
        ANY.stubbornAsEver,
        ANY.lateForDinner,
        ANY.farTooComfy,
      ],
    },
    {
      attack: [
        ELECTRIC.forgetfulBolt,
        GRASS.rottenBerry,
        WATER.pureWater,
      ],
      strategy: [
        weaken('as-good-as-new', 'As Good as New', 'water', 'Saws the foe in half and puts it together again, almost right. For 8 seconds it is 15% slower, hits 15% weaker and takes 15% more damage.', foe('speed', -0.15), foe('power', -0.15), foe('guard', -0.15)),
        ANY.secretSnack,
        ANY.showOff,
      ],
    },
    {
      attack: [
        signature('so-that-is-where-it-was', 'So That Is Where It Was', 'The signature move finds the lost lake: on the foe. The team hits it 20% harder for 8 seconds, and a quarter of the damage comes back as HP.', { drain: 0.25, effects: [foe('mark', 0.2)] }),
        WATER.splashFan,
        WATER.leakyTap,
      ],
      strategy: [
        ANY.saltInTheWound,
        ANY.everybodySmile,
        ANY.sameToYou,
      ],
    },
  ],
};

/** The families of Merrymoor. */
export const PARK: Record<string, SkillTree> = { stitchpup, whinnikin, boinglet, tuxlet };

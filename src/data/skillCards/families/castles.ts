import { attack, always, signature, weaken, self, foe, type SkillTree } from '../kit';
import { ELECTRIC } from '../pool/electric';
import { FIRE } from '../pool/fire';
import { ANY } from '../pool/general';
import { METAL } from '../pool/metal';
import { NORMAL } from '../pool/normal';
import { ROCK } from '../pool/rock';
import { WATER } from '../pool/water';
import { WIND } from '../pool/wind';

// A chick that fell off a coat of arms: stands on one leg, plants flags, announces everybody and politely declines to be a king's bird.
const crestling: SkillTree = {
  root: 'gust',
  tiers: [
    {
      attack: [
        WIND.breatheIn,
        attack('on-one-leg', 'On One Leg', 'wind', 74, 'The other leg is busy looking important. Takes 10% less damage for 12 seconds, and is ready again after 2 seconds.', { wait: 2, effects: [self('guard', 0.1)] }),
        WIND.runningStart,
      ],
      strategy: [
        WIND.freshAir,
        ANY.timeOut,
        ANY.veryLongStory,
      ],
    },
    {
      attack: [
        WIND.insideOutUmbrella,
        attack('this-one-is-mine', 'This One Is Mine', 'wind', 76, 'Sticks its flag on the foe from much farther than usual. Now everybody sees where to aim: the whole team hits it 15% harder for 8 seconds.', { reach: 11, effects: [foe('mark', 0.15)] }),
        WIND.bangingShutter,
      ],
      strategy: [
        WIND.airCushion,
        WIND.mouthfulOfWind,
        ANY.notToday,
      ],
    },
    {
      attack: [
        ELECTRIC.spareBattery,
        WATER.fullBucket,
        WIND.pureWind,
      ],
      strategy: [
        always('please-welcome', 'Please Welcome', 'One call, and everybody knows who is coming. The whole team hits 10% harder while it stands on the field, and its ranged attacks reach farther.', { auraPower: 0.1, reach: 2 }),
        ANY.whatIsThatOverThere,
        ANY.aSenseForTrouble,
      ],
    },
    {
      attack: [
        signature('no-thank-you', 'No, Thank You', 'It has thought about it. After the signature move the foe hits 25% weaker for 8 seconds, and for 12 seconds close attackers get 30% back.', { effects: [foe('power', -0.25), self('thorns', 0.3)] }),
        WIND.roundTrip,
        WIND.coldDraught,
      ],
      strategy: [
        ANY.whereWereWe,
        ANY.likeAtGrandmas,
        ANY.secretSnack,
      ],
    },
  ],
};

// Winter in person: turns staircases into slides and ponds into mirrors, and nothing pleases it more than its own face.
const rimelet: SkillTree = {
  root: 'water-gun',
  tiers: [
    {
      attack: [
        WATER.secondHelping,
        attack('taking-the-stairs', 'Taking the Stairs', 'water', 74, 'It has frozen the staircase. One slip, three small bumps on the way down, and the foe stays sitting there for a moment. Bring a cushion.', { extra: [0.08, 0.08, 0.08], effects: [foe('stun', 1, 0.7)] }),
        WATER.coldShower,
      ],
      strategy: [
        WATER.highTide,
        WATER.raincoat,
        WATER.coldCurrent,
      ],
    },
    {
      attack: [
        WATER.pressureJet,
        attack('how-do-i-look', 'How Do I Look?', 'water', 96, 'A mirror of ice! The foe slips and takes 15% more damage for 8 seconds. Ready again only after 5 seconds: first it has to admire itself.', { wait: 5, effects: [foe('guard', -0.15)] }),
        WATER.returningWave,
      ],
      strategy: [
        ANY.sameToYou,
        ANY.littleTattletale,
        ANY.farTooComfy,
      ],
    },
    {
      attack: [
        ELECTRIC.forgetfulBolt,
        WIND.squallWall,
        WATER.pureWater,
      ],
      strategy: [
        WATER.undertow,
        ANY.saltInTheWound,
        ANY.noHurryAtAll,
      ],
    },
    {
      attack: [
        NORMAL.theLastWord,
        WATER.splashFan,
        WATER.leakyTap,
      ],
      strategy: [
        always('ring-for-break', 'Ring for Break', 'Its icicles ring for break! Dodging is ready 30% faster. Once in a battle it gets up with 15% of its HP. The team hits 5% harder while it is there.', { dodge: 1.3, phoenix: 0.15, auraPower: 0.05 }),
        ANY.showOff,
        ANY.everybodySmile,
      ],
    },
  ],
};

// A very small knight who takes everything seriously: the password, a door without a wall, a promise and a list.
const ermlet: SkillTree = {
  root: 'metal-knock',
  tiers: [
    {
      attack: [
        METAL.knockKnock,
        attack('what-is-the-password', 'What Is the Password?', 'metal', 88, 'The foe does not know it, so it is shoved out. While it is guessing, it takes 15% more damage for 8 seconds. Only from close by.', { reach: 2.6, push: 2, effects: [foe('guard', -0.15)] }),
        METAL.alarmClock,
      ],
      strategy: [
        METAL.suitOfArmour,
        METAL.dropOfOil,
        METAL.rustyJoints,
      ],
    },
    {
      attack: [
        METAL.patchByPatch,
        METAL.freeDelivery,
        METAL.quickFix,
      ],
      strategy: [
        weaken('the-door-is-locked', 'The Door Is Locked', 'metal', 'No wall round it, but the foe stops for a second to find the key. For 8 seconds it tries them all: 15% slower, and the team hits it 15% harder.', foe('stun', 1, 1), foe('mark', 0.15), foe('speed', -0.15)),
        ANY.lateForDinner,
        ANY.notToday,
      ],
    },
    {
      attack: [
        FIRE.stolenWarmth,
        ROCK.boulderThorn,
        METAL.pureMetal,
      ],
      strategy: [
        always('still-holding', 'Still Holding', 'The bridge has gone, but it holds on. Once in a battle it gets up with 15% of its HP. It slowly mends, and while it is there the team hits 5% harder.', { phoenix: 0.15, regen: 0.003, auraPower: 0.05 }),
        ANY.secretSnack,
        ANY.whoMe,
      ],
    },
    {
      attack: [
        signature('all-on-the-list', 'All on the List', 'The kings give it all back: 30% of the damage of the signature move as HP, and so many robes that it takes 20% less damage for 12 seconds.', { drain: 0.3, effects: [self('guard', 0.2)] }),
        METAL.nutsAndBolts,
        METAL.giantMagnet,
      ],
      strategy: [
        ANY.leaveMyFriendsBe,
        ANY.cannotWait,
        ANY.aSenseForTrouble,
      ],
    },
  ],
};

// Lives in the clouds and is the weather: soft round the neck, trouble for whoever lives below, and always fine on Tuesdays.
const whispup: SkillTree = {
  root: 'gust',
  tiers: [
    {
      attack: [
        WIND.breezeFan,
        attack('pillow-fight', 'Pillow Fight', 'wind', 76, 'Its cloud collar is a fine pillow. One big whack and two small ones, hard to step out of. Behind the pillow it takes 10% less damage for 12 seconds.', { radius: 1.9, extra: [0.1, 0.1], effects: [self('guard', 0.1)] }),
        WIND.chimneyPull,
      ],
      strategy: [
        ANY.tooMuchSugar,
        ANY.underTheBlanket,
        WIND.crosswind,
      ],
    },
    {
      attack: [
        WIND.insideOutUmbrella,
        attack('the-upstairs-neighbour', 'The Upstairs Neighbour', 'wind', 96, 'Shakes its carpet out right over the foe. Wide, and from much farther than usual. Ready again only after 5 seconds: it has to get dusty first.', { reach: 11, radius: 2.2, wait: 5 }),
        WIND.cleanSweep,
      ],
      strategy: [
        NORMAL.badJoke,
        ANY.sameToYou,
        ANY.farTooComfy,
      ],
    },
    {
      attack: [
        ELECTRIC.thunderTide,
        FIRE.furnaceDoor,
        WIND.pureWind,
      ],
      strategy: [
        always('everybody-behind-me', 'Everybody Behind Me!', 'It ploughs the way, and they stay close. Dodging is ready again 50% faster, and its boosts and healing also work on partners close by.', { share: true, dodge: 1.5 }),
        WIND.mouthfulOfWind,
        ANY.noHurryAtAll,
      ],
    },
    {
      attack: [
        signature('fine-on-tuesday', 'Fine on Tuesday', 'After the signature move it is Tuesday, and on Tuesdays everything goes well: it hits 25% harder and is 25% faster for 12 seconds.', { effects: [self('power', 0.25), self('speed', 0.25)] }),
        WIND.roundTrip,
        WIND.doorSlam,
      ],
      strategy: [
        ANY.loudestFan,
        ANY.whereWereWe,
        ANY.gloating,
      ],
    },
  ],
};

/** The families of Loftwhistle. */
export const CASTLES: Record<string, SkillTree> = { crestling, rimelet, ermlet, whispup };

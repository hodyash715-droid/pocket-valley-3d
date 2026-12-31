import { attack, always, signature, weaken, heal, self, foe, BURN, BURN_TIME, type SkillTree } from '../kit';
import { ELECTRIC } from '../pool/electric';
import { ANY } from '../pool/general';
import { GRASS } from '../pool/grass';
import { METAL } from '../pool/metal';
import { NORMAL } from '../pool/normal';
import { ROCK } from '../pool/rock';
import { WATER } from '../pool/water';
import { WIND } from '../pool/wind';

// Slept sixty-six million years too long: hungry, full of static, with arms too short for a hug and post from the dentist.
const resnip: SkillTree = {
  root: 'thunder-shock',
  tiers: [
    {
      attack: [
        ELECTRIC.chargingZap,
        attack('sock-magnet', 'Sock Magnet', 'electric', 78, 'Rubbed with a sock, its amber pulls in everything: hair, lost socks and the foe. Wide, and for 12 seconds close attackers get 15% back.', { radius: 2.2, push: -2, effects: [self('thorns', 0.15)] }),
        ELECTRIC.liveWire,
      ],
      strategy: [
        ELECTRIC.fullyCharged,
        ELECTRIC.quickRecharge,
        ANY.whoMe,
      ],
    },
    {
      attack: [
        ELECTRIC.tremblingZap,
        attack('almost-a-hug', 'Almost a Hug', 'electric', 88, 'Its arms are too short for a hug, so its head arrives first. Sparks fly: the foe is pushed back and burns for 6 seconds. Only from close by.', { reach: 2.6, push: 1.8, effects: [foe('burn', BURN, BURN_TIME)] }),
        ELECTRIC.cracklingCircle,
      ],
      strategy: [
        ANY.cannotWait,
        ANY.notToday,
        ELECTRIC.powerCut,
      ],
    },
    {
      attack: [
        METAL.dinnerBell,
        WIND.squallWall,
        ELECTRIC.pureElectric,
      ],
      strategy: [
        ANY.farTooComfy,
        ANY.stubbornAsEver,
        weaken('letter-from-the-dentist', 'Letter from the Dentist', 'electric', 'It has sixty teeth, but the foe opened the letter, and now a tooth hurts: poisoned for 6 seconds, and 20% slower for 8 seconds.', foe('poison', BURN, BURN_TIME), foe('speed', -0.2)),
      ],
    },
    {
      attack: [
        ELECTRIC.hushAfterThunder,
        ELECTRIC.zapZapZap,
        ELECTRIC.longDistanceCall,
      ],
      strategy: [
        always('no-breakfast-yet', 'No Breakfast Yet', 'Half asleep: it slowly mends, and once in a battle it gets up with 15% of its HP. Half hungry: a burning, poisoned or slowed foe is hit 15% harder.', { phoenix: 0.15, regen: 0.003, prey: 0.15 }),
        ANY.loudestFan,
        ANY.leaveMyFriendsBe,
      ],
    },
  ],
};

// All neck and scarf: cold feet it will hear about the day after tomorrow, and wool for the foe as well, in midsummer too.
const necklet: SkillTree = {
  root: 'tackle',
  tiers: [
    {
      attack: [
        NORMAL.soreSpot,
        attack('ice-cold-feet', 'Ice-Cold Feet', 'normal', 84, 'It will only notice the day after tomorrow. The foe notices now: 25% slower for 8 seconds. Very hard to step out of, but only from close by.', { reach: 3.4, radius: 2.4, effects: [foe('speed', -0.25)] }),
        NORMAL.rudeWord,
      ],
      strategy: [
        NORMAL.bigMouth,
        NORMAL.chocolateCake,
        NORMAL.staringContest,
      ],
    },
    {
      attack: [
        NORMAL.stubbornBump,
        attack('it-is-cold-outside', 'It Is Cold Outside!', 'normal', 80, 'Even in midsummer. Throws its scarf much farther than usual, reels the foe in and wraps it up. Much too warm: the foe burns for 6 seconds.', { reach: 11, push: -2, effects: [foe('burn', BURN, BURN_TIME)] }),
        NORMAL.cheekyShove,
      ],
      strategy: [
        weaken('hold-the-wool', 'Hold the Wool', 'normal', 'The foe is asked to hold the wool, with both arms. For 8 seconds it is 15% slower and hits 15% weaker, and the whole team hits it 15% harder.', foe('power', -0.15), foe('speed', -0.15), foe('mark', 0.15)),
        ANY.stubbornAsEver,
        NORMAL.badJoke,
      ],
    },
    {
      attack: [
        GRASS.mossBlanket,
        ROCK.lavaRiver,
        NORMAL.perfectlyNormal,
      ],
      strategy: [
        ANY.lateForDinner,
        ANY.notToday,
        ANY.whatIsThatOverThere,
      ],
    },
    {
      attack: [
        NORMAL.theLastWord,
        NORMAL.justToBeSure,
        NORMAL.surpriseParty,
      ],
      strategy: [
        always('twice-around', 'Twice Around', 'Its scarf goes round the whole team: 8% less damage while it is on the field. The foe is left out: burning, poisoned or slowed, it is hit 15% harder.', { auraGuard: 0.08, prey: 0.15 }),
        ANY.whereWereWe,
        ANY.likeAtGrandmas,
      ],
    },
  ],
};

// A garden with horns: blooms when tickled, cannot stand grey, and loses its temper forty-nine petals at a time.
const budhorn: SkillTree = {
  root: 'vine-whip',
  tiers: [
    {
      attack: [
        GRASS.doubleLash,
        GRASS.leafWhirl,
        GRASS.rootGrab,
      ],
      strategy: [
        GRASS.noonSun,
        heal('water-and-a-tickle', 'Water and a Tickle', 'grass', 'It blooms from both. Wins back 10% of its HP over 6 seconds, and for 12 seconds it hits 15% harder and is 15% faster. Hee hee.', self('mend', 0.1 / 6, 6), self('power', 0.15), self('speed', 0.15)),
        GRASS.itchingPowder,
      ],
    },
    {
      attack: [
        GRASS.thirstyThorns,
        attack('enough-grey', 'Enough Grey!', 'grass', 78, 'Charges from much farther away and pushes the foe back. Now it is pink with yellow dots: the whole team hits it 15% harder for 8 seconds.', { reach: 11, push: 2, effects: [foe('mark', 0.15)] }),
        GRASS.nettleRub,
      ],
      strategy: [
        ANY.notToday,
        ANY.stubbornAsEver,
        GRASS.vineKnot,
      ],
    },
    {
      attack: [
        WATER.fullBucket,
        WIND.vacuumCleaner,
        GRASS.pureGrass,
      ],
      strategy: [
        ANY.aSenseForTrouble,
        ANY.littleTattletale,
        GRASS.sleepyPollen,
      ],
    },
    {
      attack: [
        signature('a-very-odd-look', 'A Very Odd Look', 'Who brings flowers to a rose? After the signature move the foe gets that look and stops for a second. For 12 seconds close attackers get 30% back.', { effects: [foe('stun', 1, 1), self('thorns', 0.3)] }),
        GRASS.thornFan,
        attack('loves-me-loves-me-not', 'Loves Me, Loves Me Not', 'grass', 78, 'Pulls out its petals one by one. Not?! Then they all fly at the foe: one big hit and two small ones, wide, and each of them pushes it back.', { radius: 2.1, extra: [0.12, 0.12], push: 1.8 }),
      ],
      strategy: [
        ANY.whereWereWe,
        ANY.everybodySmile,
        ANY.secretSnack,
      ],
    },
  ],
};

// A tea set that walks: pours for the foe too, throws a plate when it must and never spills a drop.
const sippling: SkillTree = {
  root: 'water-gun',
  tiers: [
    {
      attack: [
        WATER.splashFan,
        attack('another-cup', 'Another Cup?', 'water', 74, 'Serves tea, very hot. The foe drinks it in one go and burns for 6 seconds. The next cup is ready after 2 seconds, and saying no would be rude.', { wait: 2, effects: [foe('burn', BURN, BURN_TIME)] }),
        WATER.returningWave,
      ],
      strategy: [
        ANY.tooMuchSugar,
        WATER.raincoat,
        ANY.whoMe,
      ],
    },
    {
      attack: [
        WATER.soakingSplash,
        attack('flying-saucer', 'Flying Saucer', 'water', 82, 'Throws one of its plates much farther than usual. A new one grows, a little prettier, and it wins back 10% of its HP over 6 seconds.', { reach: 11, effects: [self('mend', 0.1 / 6, 6)] }),
        WATER.coldShower,
      ],
      strategy: [
        always('not-a-drop', 'Not a Drop', 'Dodges without spilling its tea, and is ready again 50% faster. While it is on the field, the proud team hits 6% harder and takes 6% less damage.', { dodge: 1.5, auraPower: 0.06, auraGuard: 0.06 }),
        ANY.sameToYou,
        WATER.coldCurrent,
      ],
    },
    {
      attack: [
        WIND.headwind,
        GRASS.ivyRope,
        WATER.pureWater,
      ],
      strategy: [
        ANY.farTooComfy,
        WATER.undertow,
        ANY.saltInTheWound,
      ],
    },
    {
      attack: [
        WATER.endlessWave,
        WATER.secondHelping,
        WATER.whirlpool,
      ],
      strategy: [
        ANY.whereWereWe,
        ANY.noHurryAtAll,
        ANY.secretSnack,
      ],
    },
  ],
};

/** The families of Yesterdale. */
export const DALE: Record<string, SkillTree> = { resnip, necklet, budhorn, sippling };

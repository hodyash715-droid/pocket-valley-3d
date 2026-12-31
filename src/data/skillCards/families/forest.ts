import { attack, upgrade, always, signature, boost, weaken, self, foe, BURN, BURN_TIME, type SkillTree } from '../kit';
import { ELECTRIC } from '../pool/electric';
import { ANY } from '../pool/general';
import { GRASS } from '../pool/grass';
import { NORMAL } from '../pool/normal';
import { ROCK } from '../pool/rock';
import { WATER } from '../pool/water';
import { WIND } from '../pool/wind';

// The silent blade with perfect manners: a show, a bow, and only its scarf is left in your hand.
const hushlet: SkillTree = {
  root: 'tackle',
  tiers: [
    {
      attack: [
        NORMAL.stubbornBump,
        NORMAL.surpriseParty,
        attack('applause-please', 'Applause, Please', 'normal', 86, 'Twirls its blade like a baton. Very hard to step out of, but only from close by. The applause makes it 15% faster for 12 seconds.', { reach: 3.4, radius: 2.4, effects: [self('speed', 0.15)] }),
      ],
      strategy: [
        NORMAL.bigMouth,
        NORMAL.iWasHereFirst,
        ANY.whoMe,
      ],
    },
    {
      attack: [
        NORMAL.justToBeSure,
        attack('polite-bow', 'Polite Bow', 'normal', 80, 'The foe bows back, and gets one on the head. When it looks up, there comes a small second one, even after a dodge. Only from close by.', { reach: 2.6, extra: [0.24], homing: true }),
        NORMAL.cheekyShove,
      ],
      strategy: [
        ANY.lateForDinner,
        NORMAL.chocolateCake,
        ANY.veryLongStory,
      ],
    },
    {
      attack: [
        WIND.suddenBreeze,
        GRASS.rottenBerry,
        NORMAL.perfectlyNormal,
      ],
      strategy: [
        ANY.littleTattletale,
        always('only-the-scarf', 'Only the Scarf', 'The scarf is all the foe ever catches. Once in a battle it gets up again with 20% of its HP, and dodging is ready again 40% faster.', { phoenix: 0.2, dodge: 1.4 }),
        ANY.secretSnack,
      ],
    },
    {
      attack: [
        signature('who-turned-off-the-day', 'Who Turned Off the Day?', 'After the signature move it is dark. The foe gropes about, 30% slower for 8 seconds. Whoever did it takes 25% less damage for 12 seconds.', { effects: [foe('speed', -0.3), self('guard', 0.25)] }),
        NORMAL.soreSpot,
        ANY.saltInTheWound,
      ],
      strategy: [
        ANY.everybodySmile,
        ANY.cannotWait,
        NORMAL.staringContest,
      ],
    },
  ],
};

// The sleepy dancer: naps, springy curls, and a garden that comes along with all its bees.
const curlbud: SkillTree = {
  root: 'vine-whip',
  tiers: [
    {
      attack: [
        GRASS.doubleLash,
        GRASS.longStraw,
        attack('sorry-your-toes', 'Sorry, Your Toes!', 'grass', 74, 'A waltz on the feet of the foe: one, two, three. It limps away 20% slower for 8 seconds. Only from close by.', { reach: 2.6, extra: [0.17, 0.17], effects: [foe('speed', -0.2)] }),
      ],
      strategy: [
        GRASS.noonSun,
        ANY.underTheBlanket,
        GRASS.itchingPowder,
      ],
    },
    {
      attack: [
        GRASS.bitterThorns,
        GRASS.cherryPip,
        GRASS.chestnutShower,
      ],
      strategy: [
        boost('boing', 'Boing!', 'grass', 'Its curls wind up like springs. It is 25% faster for 12 seconds, and whoever strikes from close by gets a fifth of the damage back.', self('speed', 0.25), self('thorns', 0.2)),
        ANY.napInBetween,
        GRASS.vineKnot,
      ],
    },
    {
      attack: [
        NORMAL.plainMuscle,
        ROCK.lavaRiver,
        GRASS.pureGrass,
      ],
      strategy: [
        weaken('what-a-lovely-flower', 'What a Lovely Flower!', 'grass', 'Its bees take the foe for a flower. They poison it for 6 seconds, and while it waves them away it takes 20% more damage for 8 seconds.', foe('poison', BURN, BURN_TIME), foe('guard', -0.2)),
        ANY.aSenseForTrouble,
        ANY.enoughForEveryone,
      ],
    },
    {
      attack: [
        GRASS.gardenGift,
        GRASS.thirstyThorns,
        attack('cartwheel', 'Cartwheel', 'grass', 80, 'With a sunflower as big as a cart wheel, it simply has to. Very hard to step out of, and whoever stands in the way is thrown far back.', { radius: 2.3, push: 2 }),
      ],
      strategy: [
        ANY.fiveMoreMinutes,
        ANY.leaveMyFriendsBe,
        ANY.cannotWait,
      ],
    },
  ],
};

// Many eyes, many thoughts: hums like a kettle, never blinks all at once and keeps a court of sparks.
const voltuno: SkillTree = {
  root: 'thunder-shock',
  tiers: [
    {
      attack: [
        ELECTRIC.chargingZap,
        ELECTRIC.longDistanceCall,
        attack('three-thoughts', 'Three Thoughts', 'electric', 80, 'The first: hit. The second: hit again. The third: what is for lunch? Wins back 5% of its HP over 6 seconds.', { extra: [0.2], effects: [self('mend', 0.05 / 6, 6)] }),
      ],
      strategy: [
        ELECTRIC.fullyCharged,
        ANY.timeOut,
        ELECTRIC.shortCircuit,
      ],
    },
    {
      attack: [
        ELECTRIC.tremblingZap,
        ELECTRIC.cracklingCircle,
        attack('the-kettle-is-on', 'The Kettle Is On', 'electric', 98, 'Hums like a kettle, then boils over. Strong, and the foe burns for 6 seconds, but it takes 5 seconds to heat up again.', { wait: 5, effects: [foe('burn', BURN, BURN_TIME)] }),
      ],
      strategy: [
        ELECTRIC.electricFence,
        ANY.noHurryAtAll,
        ELECTRIC.powerCut,
      ],
    },
    {
      attack: [
        NORMAL.mirrorMirror,
        WIND.squallWall,
        ELECTRIC.pureElectric,
      ],
      strategy: [
        ANY.whatIsThatOverThere,
        always('one-eye-open', 'One Eye Open', 'Never blinks with all its eyes at once, so nothing surprises it. Dodging is ready again 60% faster, and ranged attacks reach farther.', { dodge: 1.6, reach: 2 }),
        ANY.enoughForEveryone,
      ],
    },
    {
      attack: [
        ELECTRIC.hushAfterThunder,
        upgrade('royal-escort', 'Royal Escort', 'Static Zap no longer goes out alone: six small sparks of the court come along, and they find the foe even after a dodge.', { extra: [0.1, 0.1, 0.1, 0.1, 0.1, 0.1], homing: true }),
        ANY.saltInTheWound,
      ],
      strategy: [
        ANY.whereWereWe,
        ANY.loudestFan,
        ANY.leaveMyFriendsBe,
      ],
    },
  ],
};

// The storm dog: sneezes sparks, howls the solo and brings its own bad weather.
const zapnib: SkillTree = {
  root: 'water-gun',
  tiers: [
    {
      attack: [
        WATER.secondHelping,
        WATER.returningWave,
        attack('achoo-achoo', 'Achoo! Achoo!', 'water', 74, 'Nobody sneezes just once. Two wet ones full of sparks, and both throw the foe back. Bless you.', { extra: [0.25], push: 1.8 }),
      ],
      strategy: [
        WATER.highTide,
        WATER.seaSip,
        ANY.mondayMorning,
      ],
    },
    {
      attack: [
        WATER.soakingSplash,
        WATER.coldShower,
        WATER.leakyTap,
      ],
      strategy: [
        always('lead-howler', 'Lead Howler', 'Howls the solo, and the pack joins in. Its boosts and healing also work on partners close by, and the whole team hits 8% harder.', { share: true, auraPower: 0.08 }),
        ANY.stubbornAsEver,
        WATER.undertow,
      ],
    },
    {
      attack: [
        ELECTRIC.forgetfulBolt,
        GRASS.mossBlanket,
        WATER.pureWater,
      ],
      strategy: [
        ANY.aSenseForTrouble,
        boost('keep-your-distance', 'Keep Your Distance', 'water', 'Rains on tailgaters: for 12 seconds, whoever strikes from close by gets 30% back. It drinks the rest and wins back 10% of its HP over 6 seconds.', self('thorns', 0.3), self('mend', 0.1 / 6, 6)),
        ANY.whatIsThatOverThere,
      ],
    },
    {
      attack: [
        WATER.endlessWave,
        WATER.pressureJet,
        attack('swim-ring', 'Swim Ring', 'water', 86, 'A whirlpool round the waist is the best swim ring. Only from close by, but very hard to step out of. It takes 15% less damage for 12 seconds.', { reach: 3.4, radius: 2.8, effects: [self('guard', 0.15)] }),
      ],
      strategy: [
        ANY.fiveMoreMinutes,
        ANY.likeAtGrandmas,
        ANY.showOff,
      ],
    },
  ],
};

/** The families of the forest and its edges. */
export const FOREST: Record<string, SkillTree> = { hushlet, curlbud, voltuno, zapnib };

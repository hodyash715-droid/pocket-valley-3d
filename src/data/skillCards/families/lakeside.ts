import { attack, always, signature, weaken, heal, self, foe, BURN, BURN_TIME, type SkillTree } from '../kit';
import { ELECTRIC } from '../pool/electric';
import { FIRE } from '../pool/fire';
import { ANY } from '../pool/general';
import { METAL } from '../pool/metal';
import { ROCK } from '../pool/rock';
import { WATER } from '../pool/water';
import { WIND } from '../pool/wind';

// The snow cub that slides on its belly, pouts, and grows into an avalanche: slow the foe down, then enjoy it.
const ripploon: SkillTree = {
  root: 'water-gun',
  tiers: [
    {
      attack: [
        WATER.pressureJet,
        WATER.bubbleWall,
        attack('belly-slide', 'Belly Slide', 'water', 86, 'Walking is for others. Only from close by, but after a good slide it moves and attacks 15% faster for 12 seconds.', { reach: 2.6, effects: [self('speed', 0.15)] }),
      ],
      strategy: [
        WATER.highTide,
        WATER.raincoat,
        weaken('big-pout', 'Big Pout', 'water', 'Somebody let its snowball melt. The foe feels so bad that it hits 20% weaker and takes 15% more damage for 8 seconds.', foe('power', -0.2), foe('guard', -0.15)),
      ],
    },
    {
      attack: [
        WATER.soakingSplash,
        WATER.whirlpool,
        WATER.jawSnap,
      ],
      strategy: [
        ANY.timeOut,
        WATER.coldCurrent,
        ANY.notToday,
      ],
    },
    {
      attack: [
        ROCK.boulderThorn,
        ELECTRIC.spareBattery,
        WATER.pureWater,
      ],
      strategy: [
        always('room-in-the-cape', 'Room in the Cape', 'The whole team takes 8% less damage while it stands on the field. Its boosts and healing also work on partners close by. Cold, but cosy.', { share: true, auraGuard: 0.08 }),
        ANY.littleTattletale,
        WATER.undertow,
      ],
    },
    {
      attack: [
        signature('oops-avalanche', 'Oops, Avalanche', 'One stamp too many. The signature move buries the foe in snow: it stops for a second and is 30% slower for 8 seconds.', { effects: [foe('stun', 1, 1), foe('speed', -0.3)] }),
        WATER.splashFan,
        ANY.gloating,
      ],
      strategy: [
        ANY.fiveMoreMinutes,
        ANY.loudestFan,
        ANY.noHurryAtAll,
      ],
    },
  ],
};

// The imp with the halo it found somewhere: small mischief first, a volcano that loses its temper at the end.
const cinderpup: SkillTree = {
  root: 'ember',
  tiers: [
    {
      attack: [
        FIRE.twinCinders,
        FIRE.blazePop,
        attack('toasted-marshmallow', 'Toasted Marshmallow', 'fire', 82, 'Toasts the foe on its pitchfork, then quickly the other side too. Now it is soft: 15% more damage for 8 seconds. Only from close by.', { reach: 2.6, extra: [0.2], effects: [foe('guard', -0.15)] }),
      ],
      strategy: [
        ANY.lateForDinner,
        FIRE.hotDoNotTouch,
        weaken('is-my-halo-straight', 'Is My Halo Straight?', 'fire', 'The foe just has to look. It takes 20% more damage and moves and attacks 15% slower for 8 seconds.', foe('guard', -0.2), foe('speed', -0.15)),
      ],
    },
    {
      attack: [
        FIRE.stickyCinders,
        FIRE.infernoCharge,
        FIRE.warmWelcome,
      ],
      strategy: [
        ANY.littleTattletale,
        ANY.noHurryAtAll,
        weaken('the-floor-is-lava', 'The Floor Is Lava', 'fire', 'The foe hops from foot to foot: it burns for 6 seconds and hits 20% weaker for 8 seconds.', foe('burn', BURN, BURN_TIME), foe('power', -0.2)),
      ],
    },
    {
      attack: [
        ROCK.sinkhole,
        WIND.vacuumCleaner,
        FIRE.pureFire,
      ],
      strategy: [
        ANY.enoughForEveryone,
        ANY.notToday,
        FIRE.blindingFlash,
      ],
    },
    {
      attack: [
        signature('lost-its-temper', 'Lost Its Temper', 'And everybody had been so careful. After the signature move it hits 30% harder for 12 seconds, and the foe burns for 6 seconds.', { effects: [self('power', 0.3), foe('burn', BURN, BURN_TIME)] }),
        FIRE.cinderFan,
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

// The stone that rolls down for fun and waits to be carried back up: heavy, patient, and in everybody's way.
const pebblor: SkillTree = {
  root: 'rock-throw',
  tiers: [
    {
      attack: [
        ROCK.pebblePair,
        ROCK.skippingStone,
        attack('carry-me-back-up', 'Carry Me Back Up', 'rock', 98, 'Rolls right over the foe, then waits for a lift. Wins back 10% of its HP over 6 seconds, but is ready again only after 5 seconds.', { wait: 5, effects: [self('mend', 0.1 / 6, 6)] }),
      ],
      strategy: [
        ROCK.slowToAnger,
        ANY.sameToYou,
        ROCK.dustUpTheNose,
      ],
    },
    {
      attack: [
        ROCK.pebbleInTheShoe,
        ROCK.thousandYearStone,
        ROCK.halfAndHalf,
      ],
      strategy: [
        ANY.lateForDinner,
        ANY.napInBetween,
        weaken('recalculating-route', 'Recalculating Route', 'rock', 'It rolled past here, and now the path is gone. The foe stops for a second and is 20% slower for 8 seconds.', foe('stun', 1, 1), foe('speed', -0.2)),
      ],
    },
    {
      attack: [
        FIRE.stolenWarmth,
        METAL.potLid,
        ROCK.pureRock,
      ],
      strategy: [
        ROCK.chalkMark,
        ANY.enoughForEveryone,
        ANY.farTooComfy,
      ],
    },
    {
      attack: [
        ROCK.theMountainStays,
        ROCK.gravelFan,
        attack('spare-tusks', 'Spare Tusks', 'rock', 76, 'Two pairs of tusks: one big bite, one small bite, and double the appetite. A fifth of the damage comes back as HP. Only from close by.', { reach: 2.6, extra: [0.25], drain: 0.2 }),
      ],
      strategy: [
        ANY.fiveMoreMinutes,
        always('the-mountain-hums-along', 'The Mountain Hums Along', 'The whole team hits 10% harder while it stands on the field, and the signature meter fills 15% faster. Everybody knows the tune.', { auraPower: 0.1, burst: 0.15 }),
        ANY.leaveMyFriendsBe,
      ],
    },
  ],
};

// The shade in the old lantern: a scary mask, a cold fire, and everybody gets home safely.
const wispflame: SkillTree = {
  root: 'ember',
  tiers: [
    {
      attack: [
        FIRE.comeWarmUp,
        FIRE.matchbox,
        attack('peekaboo', 'Peekaboo!', 'fire', 84, 'It was behind the mask all along! The foe freezes for a moment. Only from close by.', { reach: 2.6, effects: [foe('stun', 1, 0.9)] }),
      ],
      strategy: [
        FIRE.innerHeat,
        FIRE.hotDoNotTouch,
        ANY.whoMe,
      ],
    },
    {
      attack: [
        FIRE.twinCinders,
        FIRE.firePopcorn,
        attack('coat-on-coat-off', 'Coat On, Coat Off', 'fire', 82, 'Fire without any warmth. The foe burns for 6 seconds and shivers at the same time: 15% slower for 8 seconds.', { effects: [foe('burn', BURN, BURN_TIME), foe('speed', -0.15)] }),
      ],
      strategy: [
        ANY.littleTattletale,
        heal('the-way-home', 'The Way Home', 'fire', 'Always shorter than the way there. Wins back 15% of its HP over 6 seconds and is 20% faster for 12 seconds.', self('mend', 0.15 / 6, 6), self('speed', 0.2)),
        FIRE.blindingFlash,
      ],
    },
    {
      attack: [
        WIND.headwind,
        METAL.clearanceSale,
        FIRE.pureFire,
      ],
      strategy: [
        ANY.veryLongStory,
        ANY.leaveMyFriendsBe,
        ANY.farTooComfy,
      ],
    },
    {
      attack: [
        FIRE.burningDawn,
        FIRE.cinderFan,
        ANY.saltInTheWound,
      ],
      strategy: [
        ANY.whereWereWe,
        always('is-everybody-here', 'Is Everybody Here?', 'Counts everyone twice. The whole team hits 10% harder while it stands on the field. Its boosts and healing also work on partners close by.', { share: true, auraPower: 0.1 }),
        ANY.notToday,
      ],
    },
  ],
};

/** The families of the lake, the ember pass and the quarry. */
export const LAKESIDE: Record<string, SkillTree> = { ripploon, cinderpup, pebblor, wispflame };

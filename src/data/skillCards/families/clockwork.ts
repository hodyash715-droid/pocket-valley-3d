import { attack, always, signature, boost, self, foe, type SkillTree } from '../kit';
import { ELECTRIC } from '../pool/electric';
import { FIRE } from '../pool/fire';
import { ANY } from '../pool/general';
import { METAL } from '../pool/metal';
import { ROCK } from '../pool/rock';
import { WATER } from '../pool/water';
import { WIND } from '../pool/wind';

// A wind-up bear: has no idea where it is going, guards three banks and holds the great spring, even when its nose itches.
const tincub: SkillTree = {
  root: 'metal-knock',
  tiers: [
    {
      attack: [
        METAL.knockKnock,
        attack('roughly-that-way', 'Roughly That Way', 'metal', 84, 'It forgot where it was going, so it goes straight on. Reaches much farther than usual, and whoever stands in the way comes along, far back.', { reach: 11, push: 2.2 }),
        METAL.quickFix,
      ],
      strategy: [
        METAL.tightSpring,
        METAL.dropOfOil,
        ANY.whoMe,
      ],
    },
    {
      attack: [
        METAL.looseScrew,
        attack('bank-fees', 'Bank Fees', 'metal', 83, 'Three banks taught it this one. 30% of the damage comes back to it as HP, and then comes a small extra fee that no dodge can escape.', { extra: [0.2], homing: true, drain: 0.3 }),
        METAL.alarmClock,
      ],
      strategy: [
        boost('just-one-turn', 'Just One Turn', 'metal', 'Somebody turned its key when nobody was looking. It is 25% faster and takes 20% less damage for 12 seconds.', self('speed', 0.25), self('guard', 0.2)),
        METAL.suitOfArmour,
        METAL.rustyJoints,
      ],
    },
    {
      attack: [
        ELECTRIC.forgetfulBolt,
        FIRE.stolenWarmth,
        METAL.pureMetal,
      ],
      strategy: [
        ANY.loudestFan,
        ANY.secretSnack,
        ANY.littleTattletale,
      ],
    },
    {
      attack: [
        METAL.totalLoss,
        METAL.nutsAndBolts,
        METAL.freeDelivery,
      ],
      strategy: [
        ANY.notToday,
        always('my-nose-itches', 'My Nose Itches', 'Both paws hold the great spring. The whole team takes 10% less damage while it is on the field, and once in a battle it gets up with 15% of its HP.', { auraGuard: 0.1, phoenix: 0.15 }),
        ANY.cannotWait,
      ],
    },
  ],
};

// A copper snail: polishes first and strikes later, is followed by spoons and lights the whole street.
const ohmlet: SkillTree = {
  root: 'thunder-shock',
  tiers: [
    {
      attack: [
        ELECTRIC.zapZapZap,
        attack('simply-brilliant', 'Simply Brilliant', 'electric', 98, 'First it polishes its shell, turn by turn. Strong, and it takes 15% less damage for 12 seconds, but it is ready again only after 5 seconds.', { wait: 5, effects: [self('guard', 0.15)] }),
        ELECTRIC.woollySweater,
      ],
      strategy: [
        ELECTRIC.fullyCharged,
        ANY.noHurryAtAll,
        ELECTRIC.shortCircuit,
      ],
    },
    {
      attack: [
        ELECTRIC.chargingZap,
        attack('never-seen-them-before', 'Never Seen Them Before', 'electric', 76, 'A nail, a spoon and a key follow it: three small hits, even after a dodge. They stick to the foe, which is 15% slower for 8 seconds. Not its spoon.', { extra: [0.1, 0.1, 0.1], homing: true, effects: [foe('speed', -0.15)] }),
        ELECTRIC.numbingJolt,
      ],
      strategy: [
        ELECTRIC.electricFence,
        ANY.timeOut,
        ANY.whatIsThatOverThere,
      ],
    },
    {
      attack: [
        METAL.clearanceSale,
        WIND.suddenBreeze,
        ELECTRIC.pureElectric,
      ],
      strategy: [
        always('leave-the-light-on', 'Leave the Light On', 'Lights the whole street, so nobody trips. The whole team takes 10% less damage while it stands on the field, and its ranged attacks reach farther.', { auraGuard: 0.1, reach: 2 }),
        ANY.enoughForEveryone,
        ELECTRIC.powerCut,
      ],
    },
    {
      attack: [
        signature('where-is-the-exit', 'Where Is the Exit?', 'The signature move sends the foe into its shell, and there are a great many turns in there. For 8 seconds it is 40% slower and hits 15% weaker.', { effects: [foe('speed', -0.4), foe('power', -0.15)] }),
        ELECTRIC.boltFan,
        ANY.saltInTheWound,
      ],
      strategy: [
        ANY.fiveMoreMinutes,
        ANY.loudestFan,
        ANY.showOff,
      ],
    },
  ],
};

// A little steam engine with excellent manners: races the train, stops at red flags, goes back for a hat and never misses supper.
const chugling: SkillTree = {
  root: 'metal-knock',
  tiers: [
    {
      attack: [
        METAL.knockKnock,
        attack('i-want-a-rematch', 'I Want a Rematch', 'metal', 80, 'The train won by a nose, so it wants to race again right away. Wide, and ready again after 2 seconds, but only from close by.', { reach: 3.4, radius: 2.3, wait: 2 }),
        METAL.canOpener,
      ],
      strategy: [
        ANY.lateForDinner,
        ANY.timeOut,
        METAL.rustyJoints,
      ],
    },
    {
      attack: [
        METAL.patchByPatch,
        METAL.giantMagnet,
        METAL.bigWrench,
      ],
      strategy: [
        METAL.tightSpring,
        boost('red-flag', 'Red Flag', 'metal', 'It always stops politely, but the steam keeps building up: it takes 20% less damage and hits 20% harder for 12 seconds.', self('guard', 0.2), self('power', 0.2)),
        ANY.napInBetween,
      ],
    },
    {
      attack: [
        ELECTRIC.thunderTide,
        ROCK.boulderThorn,
        METAL.pureMetal,
      ],
      strategy: [
        METAL.stoppedClock,
        ANY.leaveMyFriendsBe,
        ANY.littleTattletale,
      ],
    },
    {
      attack: [
        signature('six-oclock-sharp', "Six O'Clock Sharp", 'Supper, to the minute. 30% of the damage of the signature move comes back as HP, and for dessert it wins back another 10% of its HP over 6 seconds.', { drain: 0.3, effects: [self('mend', 0.1 / 6, 6)] }),
        METAL.looseScrew,
        ANY.aSenseForTrouble,
      ],
      strategy: [
        always('whose-hat-is-this', 'Whose Hat Is This?', 'Somebody dropped a hat, so it turns back: once in a battle it gets up again with 20% of its HP. Its boosts and healing also work on partners close by.', { phoenix: 0.2, share: true }),
        ANY.loudestFan,
        ANY.cannotWait,
      ],
    },
  ],
};

// A cuckoo that becomes the lord of midnight: calls everything twice, practises too loudly and swings its tail to the beat.
const tickoo: SkillTree = {
  root: 'thunder-shock',
  tiers: [
    {
      attack: [
        ELECTRIC.chargingZap,
        attack('were-you-listening', 'Were You Listening?', 'electric', 78, 'Calls twice: once for everybody, over a wide area, and once more, smaller, also for those who dodged instead of listening.', { radius: 2.1, extra: [0.25], homing: true }),
        ELECTRIC.liveWire,
      ],
      strategy: [
        boost('quiet-practising', 'Quiet, Practising!', 'electric', 'Practises its call as loud as it can. For 12 seconds it hits 25% harder, and whoever comes close to complain gets 20% of the damage back.', self('power', 0.25), self('thorns', 0.2)),
        ELECTRIC.quickRecharge,
        ELECTRIC.shortCircuit,
      ],
    },
    {
      attack: [
        ELECTRIC.tremblingZap,
        attack('you-are-getting-sleepy', 'You Are Getting Sleepy', 'electric', 78, 'Its tail swings to and fro, and the foe can hardly stay awake: 15% slower for 8 seconds. Ready again after 2 seconds, right on the beat.', { wait: 2, effects: [foe('speed', -0.15)] }),
        ELECTRIC.longDistanceCall,
      ],
      strategy: [
        ANY.stubbornAsEver,
        ANY.notToday,
        ANY.whatIsThatOverThere,
      ],
    },
    {
      attack: [
        METAL.dinnerBell,
        WATER.monsoonBloom,
        ELECTRIC.pureElectric,
      ],
      strategy: [
        ANY.loudestFan,
        ANY.enoughForEveryone,
        ANY.littleTattletale,
      ],
    },
    {
      attack: [
        signature('midnight-already', 'Midnight Already?', 'The signature move strikes twelve, and nobody grows older. The foe stops for a second, and the bird wins back 20% of its HP over 6 seconds.', { effects: [foe('stun', 1, 1), self('mend', 0.2 / 6, 6)] }),
        ELECTRIC.boltFan,
        ELECTRIC.cracklingCircle,
      ],
      strategy: [
        ANY.whereWereWe,
        ANY.leaveMyFriendsBe,
        ANY.gloating,
      ],
    },
  ],
};

/** The families of the Winding Vale. */
export const CLOCKWORK: Record<string, SkillTree> = { tincub, ohmlet, chugling, tickoo };

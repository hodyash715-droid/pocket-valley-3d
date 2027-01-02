import { attack, always, boost, weaken, heal, self, foe, type SkillTree } from '../kit';
import { ELECTRIC } from '../pool/electric';
import { FIRE } from '../pool/fire';
import { ANY } from '../pool/general';
import { GRASS } from '../pool/grass';
import { METAL } from '../pool/metal';
import { ROCK } from '../pool/rock';
import { WATER } from '../pool/water';
import { WIND } from '../pool/wind';

// The leaf pangolin: an artichoke that digs, curls up when in doubt, and keeps the best part for last.
const panglet: SkillTree = {
  root: 'vine-whip',
  tiers: [
    {
      attack: [
        GRASS.doubleLash,
        attack('rolls-downhill', 'Rolls Downhill', 'grass', 92, 'Curls up, and then it is downhill all the way, even where there is no hill. The foe flies far. Only from close by.', { reach: 2.6, push: 2.2 }),
        GRASS.leafWhirl,
      ],
      strategy: [
        boost('curled-up-tight', 'Curled Up Tight', 'grass', 'Nothing to see here but leaves. Takes 30% less damage for 12 seconds, and whoever strikes from close by gets 15% of it back.', self('guard', 0.3), self('thorns', 0.15)),
        GRASS.noonSun,
        GRASS.sleepyPollen,
      ],
    },
    {
      attack: [
        GRASS.bitterThorns,
        GRASS.rootGrab,
        GRASS.longStraw,
      ],
      strategy: [
        GRASS.sunLunch,
        GRASS.itchingPowder,
        ANY.notToday,
      ],
    },
    {
      attack: [
        ROCK.sinkhole,
        WATER.monsoonBloom,
        GRASS.pureGrass,
      ],
      strategy: [
        ANY.enoughForEveryone,
        weaken('ants-up-the-leg', 'Ants Up the Leg', 'grass', 'It knows every ant hill. The foe hops about: the whole team hits it 20% harder, and it is 15% slower, for 8 seconds.', foe('mark', 0.2), foe('speed', -0.15)),
        GRASS.vineKnot,
      ],
    },
    {
      attack: [
        GRASS.gardenGift,
        GRASS.thornFan,
        GRASS.chestnutShower,
      ],
      strategy: [
        always('the-heart-comes-last', 'The Heart Comes Last', 'Leaf by leaf, and the best is in the middle: it slowly mends, and once in a battle it gets up with 20% of its HP.', { phoenix: 0.2, regen: 0.003 }),
        ANY.loudestFan,
        ANY.cannotWait,
      ],
    },
  ],
};

// The forge ox: a warm heart, a hot horn, and an anvil that somebody forgot on its back.
const coalf: SkillTree = {
  root: 'ember',
  tiers: [
    {
      attack: [
        FIRE.twinCinders,
        FIRE.infernoCharge,
        attack('big-bellows', 'Big Bellows', 'fire', 78, 'Breathes in. Breathes out. Now everybody stands a good deal further away. Very hard to step out of.', { radius: 2.3, push: 2.2 }),
      ],
      strategy: [
        FIRE.innerHeat,
        ANY.stubbornAsEver,
        FIRE.thickSmoke,
      ],
    },
    {
      attack: [
        FIRE.stickyCinders,
        FIRE.burntDinner,
        FIRE.warmWelcome,
      ],
      strategy: [
        FIRE.burningHeart,
        weaken('soft-as-hot-iron', 'Soft as Hot Iron', 'fire', 'Warm anything up for long enough and it goes soft. The foe takes 25% more damage for 8 seconds.', foe('guard', -0.25)),
        ANY.sameToYou,
      ],
    },
    {
      attack: [
        METAL.potLid,
        ROCK.lavaRiver,
        FIRE.pureFire,
      ],
      strategy: [
        ANY.enoughForEveryone,
        ANY.littleTattletale,
        FIRE.blindingFlash,
      ],
    },
    {
      attack: [
        FIRE.burningDawn,
        FIRE.cinderFan,
        attack('clang-clang-clang', 'Clang, Clang, Clang', 'fire', 76, 'One big blow on the anvil and two small ones after it. The small ones find the foe even after a dodge.', { extra: [0.15, 0.15], homing: true }),
      ],
      strategy: [
        always('the-fire-never-dies', 'The Fire Never Dies', 'There is always one ember left: once in a battle it gets up with 20% of its HP, and the signature meter fills 10% faster.', { phoenix: 0.2, burst: 0.1 }),
        ANY.leaveMyFriendsBe,
        ANY.saltInTheWound,
      ],
    },
  ],
};

// The river hippo: a whole pond on four legs, with lodgers, and a waterfall on either side.
const hippuddle: SkillTree = {
  root: 'water-gun',
  tiers: [
    {
      attack: [
        WATER.pressureJet,
        WATER.jawSnap,
        WATER.bubbleWall,
      ],
      strategy: [
        boost('rock-in-the-river', 'Rock in the River', 'water', 'The river goes round it. So does everything else. Takes 30% less damage for 12 seconds and hits 10% harder.', self('guard', 0.3), self('power', 0.1)),
        ANY.grumpyMorning,
        WATER.coldCurrent,
      ],
    },
    {
      attack: [
        WATER.soakingSplash,
        WATER.whirlpool,
        WATER.returningWave,
      ],
      strategy: [
        WATER.seaSip,
        weaken('frog-in-the-ear', 'Frog in the Ear', 'water', 'One of the lodgers has moved out, into the ear of the foe. It hits 25% weaker for 8 seconds.', foe('power', -0.25)),
        ANY.aSenseForTrouble,
      ],
    },
    {
      attack: [
        GRASS.rottenBerry,
        ELECTRIC.thunderTide,
        WATER.pureWater,
      ],
      strategy: [
        ANY.enoughForEveryone,
        ANY.littleTattletale,
        WATER.undertow,
      ],
    },
    {
      attack: [
        WATER.endlessWave,
        WATER.splashFan,
        attack('down-the-waterfall', 'Down the Waterfall', 'water', 94, 'It leans over, and the whole waterfall comes along. Wide, and throws the foe back, but ready again only after 5 seconds.', { radius: 2.2, push: 1.8, wait: 5 }),
      ],
      strategy: [
        always('guests-in-the-pond', 'Guests in the Pond', 'Frogs, a duck and a quiet fish. They all look after each other: the team takes 10% less damage, and it slowly mends.', { auraGuard: 0.1, regen: 0.004 }),
        ANY.fiveMoreMinutes,
        ANY.cannotWait,
      ],
    },
  ],
};

// The thunder kangaroo: boxes with the weather, and carries a small storm about in its pouch.
const jerbolt: SkillTree = {
  root: 'thunder-shock',
  tiers: [
    {
      attack: [
        ELECTRIC.zapZapZap,
        attack('left-right', 'Left, Right', 'electric', 80, 'First the left glove, then a little one from the right, and that one no dodge escapes. Only from close by.', { reach: 2.6, extra: [0.22], homing: true }),
        ELECTRIC.stutteringBolt,
      ],
      strategy: [
        ELECTRIC.fullyCharged,
        ANY.lateForDinner,
        ELECTRIC.shortCircuit,
      ],
    },
    {
      attack: [
        ELECTRIC.tremblingZap,
        ELECTRIC.cracklingCircle,
        ELECTRIC.numbingJolt,
      ],
      strategy: [
        heal('snack-from-the-pouch', 'Snack From the Pouch', 'electric', 'There is always something in there. Wins back 15% of its HP over 6 seconds and takes 15% less damage for 12 seconds.', self('mend', 0.15 / 6, 6), self('guard', 0.15)),
        ELECTRIC.electricFence,
        ANY.notToday,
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
        ANY.littleTattletale,
        ELECTRIC.powerCut,
      ],
    },
    {
      attack: [
        ELECTRIC.hushAfterThunder,
        ELECTRIC.boltFan,
        attack('world-record-jump', 'World Record Jump', 'electric', 90, 'Nobody measured it, but it was very far. Lands on the foe from much farther than usual and knocks it back.', { reach: 11, push: 1.6 }),
      ],
      strategy: [
        always('up-again-at-nine', 'Up Again at Nine', 'The referee has counted to nine: once in a battle it gets up with 20% of its HP, and hits a burning, poisoned or slowed foe 15% harder.', { phoenix: 0.2, prey: 0.15 }),
        ANY.everybodySmile,
        ANY.cannotWait,
      ],
    },
  ],
};

export const PARTNERS: Record<string, SkillTree> = { panglet, coalf, hippuddle, jerbolt };

import { attack, upgrade, always, signature, boost, weaken, heal, self, foe, BURN, BURN_TIME } from '../kit';

/** Cards that every family of this element can share, and those that bring it as a second element. */
export const ROCK = {
  pebblePair: upgrade('pebble-pair', 'Pebble Pair', 'Pebble Toss throws twice. The second one finds its target even after a dodge.', { extra: [0.45], homing: true }),
  pebbleInTheShoe: upgrade('pebble-in-the-shoe', 'Pebble in the Shoe', 'Pebble Toss leaves one where it hurts: the foe is 20% slower for 8 seconds.', { effects: [foe('speed', -0.2)] }),
  gravelFan: upgrade('gravel-fan', 'Gravel Fan', 'Pebble Toss throws a whole fan of four more pebbles.', { extra: [0.18, 0.18, 0.18, 0.18] }),
  stoneByStone: upgrade('stone-by-stone', 'Stone by Stone', 'Every Pebble Toss that hits mends its wall: it takes 15% less damage for 12 seconds.', { effects: [self('guard', 0.15)] }),
  gravelSlope: attack('gravel-slope', 'Gravel Slope', 'rock', 76, 'A whole slope starts to move. Very hard to step out of, and the foe is 15% slower for 8 seconds.', { radius: 2.3, effects: [foe('speed', -0.15)] }),
  graniteNudge: attack('granite-nudge', 'Granite Nudge', 'rock', 94, 'A polite nudge with the weight of a mountain. Only from close by, but the foe goes far.', { reach: 2.6, push: 2.4 }),
  thousandYearStone: attack('thousand-year-stone', 'Thousand-Year Stone', 'rock', 98, 'In no hurry: ready again only after 5 seconds. But it hits a wide area, and the foe freezes for a moment.', { wait: 5, radius: 2, effects: [foe('stun', 1, 0.9)] }),
  skippingStone: attack('skipping-stone', 'Skipping Stone', 'rock', 74, 'A flat stone that hits once and hops twice more. Ready again after 2 seconds.', { extra: [0.1, 0.1], wait: 2 }),
  halfAndHalf: attack('half-and-half', 'Half and Half', 'rock', 84, 'Half the rubble for the foe, half to hide behind: 15% less damage for 12 seconds.', { effects: [self('guard', 0.15)] }),
  fineCrack: attack('fine-crack', 'Fine Crack', 'rock', 84, 'One knock in just the right spot. The foe takes 15% more damage for 8 seconds.', { effects: [foe('guard', -0.15)] }),
  lavaRiver: attack('lava-river', 'River of Lava', 'rock', 80, 'Second element: rock. Lava that burns the foe and slows it down.', { effects: [foe('burn', BURN, BURN_TIME), foe('speed', -0.3, BURN_TIME)] }, { element: 'rock' }),
  boulderThorn: attack('boulder-thorn', 'Boulder Thorn', 'rock', 92, 'Second element: rock. Thorns of stone that break out of the ground.', { radius: 1.9 }, { element: 'rock' }),
  sinkhole: attack('sinkhole', 'Sinkhole', 'rock', 82, 'Second element: rock. The ground gives way far and wide, and the foe slides closer than it wanted.', { radius: 2.3, push: -2 }, { element: 'rock' }),
  pureRock: always('pure-rock', 'Pure Rock', 'Stays rock alone. Every rock attack hits 20% harder.', { ownPower: 0.2 }, { pure: true }),
  theMountainStays: signature('the-mountain-stays', 'The Mountain Stays', 'After the signature move nothing can move it: it takes 35% less damage for 12 seconds.', { effects: [self('guard', 0.35)] }),
  slowToAnger: boost('slow-to-anger', 'Slow to Anger', 'rock', 'It took a while, but now it is angry. Hits 25% harder and takes 15% less damage for 12 seconds.', self('power', 0.25), self('guard', 0.15)),
  roughEdges: boost('rough-edges', 'Rough Edges', 'rock', 'Takes 20% less damage for 12 seconds, and whoever strikes from close by gets a third of it back.', self('guard', 0.2), self('thorns', 0.33)),
  sleepsLikeAStone: heal('sleeps-like-a-stone', 'Sleeps Like a Stone', 'rock', 'A nap in the middle of the fight. Wins back 20% of its HP over 6 seconds and takes 15% less damage for 12 seconds.', self('mend', 0.2 / 6, 6), self('guard', 0.15)),
  dustUpTheNose: weaken('dust-up-the-nose', 'Dust Up the Nose', 'rock', 'Nobody hits well while sneezing. The foe hits 25% weaker for 8 seconds.', foe('power', -0.25)),
  chalkMark: weaken('chalk-mark', 'Chalk Mark', 'rock', 'A big white X on the foe. The whole team hits it 25% harder for 8 seconds.', foe('mark', 0.25)),
};

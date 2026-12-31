import { attack, upgrade, always, signature, boost, weaken, heal, self, foe } from '../kit';

/** Cards that every family of this element can share, and those that bring it as a second element. */
export const NORMAL = {
  justToBeSure: upgrade('just-to-be-sure', 'Just to Be Sure', 'Body Bump strikes three times: once, once more, and once to be sure.', { extra: [0.3, 0.3] }),
  soreSpot: upgrade('sore-spot', 'Sore Spot', 'Whoever is hit by Body Bump has a sore spot, and takes 15% more damage for 8 seconds.', { effects: [foe('guard', -0.15)] }),
  bumpyRoad: upgrade('bumpy-road', 'Bumpy Road', 'Four small bumps follow every Body Bump. Hold on tight.', { extra: [0.18, 0.18, 0.18, 0.18] }),
  stubbornBump: upgrade('stubborn-bump', 'Stubborn Bump', 'Body Bump pushes the foe back, because it will not move an inch itself: 10% less damage for 12 seconds.', { push: 1.8, effects: [self('guard', 0.1)] }),
  fullWeight: attack('full-weight', 'Full Weight', 'normal', 95, 'Everything it weighs, all at once. That is quite a lot, so it is hard to step out of. Only from close by.', { reach: 2.6, radius: 2 }),
  awfulRacket: attack('awful-racket', 'Awful Racket', 'normal', 74, 'So loud that they complain three streets away. Hits a huge area, and is very hard to step out of.', { radius: 2.7 }),
  surpriseParty: attack('surprise-party', 'Surprise Party', 'normal', 76, 'Nobody told the foe. It stops for a moment and does not know what to say.', { effects: [foe('stun', 1, 0.8)] }),
  cheekyShove: attack('cheeky-shove', 'Cheeky Shove', 'normal', 74, 'Not very strong and not at all polite. Pushes the foe back, and is ready again after 2 seconds.', { push: 1.8, wait: 2 }),
  rudeWord: attack('rude-word', 'Rude Word', 'normal', 84, 'The foe is deeply hurt, and hits 15% weaker for 8 seconds.', { effects: [foe('power', -0.15)] }),
  doneWithThat: attack('done-with-that', 'Done With That?', 'normal', 82, 'Bumps the foe and finishes its lunch. Wins back 8% of its HP over 6 seconds.', { effects: [self('mend', 0.08 / 6, 6)] }),
  plainMuscle: attack('plain-muscle', 'Plain Muscle', 'normal', 82, 'Second element: normal. No tricks, just once more and once more: ready again after 2 seconds, but only from close by.', { reach: 2.6, wait: 2 }, { element: 'normal' }),
  mirrorMirror: attack('mirror-mirror', 'Mirror, Mirror', 'normal', 84, 'Second element: normal. Strikes, admires itself, and hits 15% harder for 12 seconds.', { effects: [self('power', 0.15)] }, { element: 'normal' }),
  perfectlyNormal: always('perfectly-normal', 'Perfectly Normal', 'Stays normal alone. Every normal attack hits 20% harder.', { ownPower: 0.2 }, { pure: true }),
  theLastWord: signature('the-last-word', 'The Last Word', 'After the signature move the foe has no answer, and hits 30% weaker for 8 seconds.', { effects: [foe('power', -0.3)] }),
  bigMouth: boost('big-mouth', 'Big Mouth', 'normal', 'Tells everybody how strong it is, and believes it. Hits 30% harder for 12 seconds.', self('power', 0.3)),
  iWasHereFirst: boost('i-was-here-first', 'I Was Here First', 'normal', 'Will not budge. Takes 20% less damage for 12 seconds, and whoever strikes from close by gets a quarter of it back.', self('guard', 0.2), self('thorns', 0.25)),
  chocolateCake: heal('chocolate-cake', 'Chocolate Cake', 'normal', 'Somebody had to finish it. Wins back 25% of its HP over 6 seconds.', self('mend', 0.25 / 6, 6)),
  badJoke: weaken('bad-joke', 'Bad Joke', 'normal', 'The foe is still trying to get it. Moves and attacks 30% slower for 8 seconds.', foe('speed', -0.3)),
  staringContest: weaken('staring-contest', 'Staring Contest', 'normal', 'Whoever blinks first loses. Stops the foe for a second and a half.', foe('stun', 1, 1.5)),
};

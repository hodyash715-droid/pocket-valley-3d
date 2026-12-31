import { attack, upgrade, always, signature, boost, weaken, heal, self, foe } from '../kit';

/** Cards that every family of this element can share, and those that bring it as a second element. */
export const METAL = {
  knockKnock: upgrade('knock-knock', 'Knock Knock', 'Metal Knock knocks twice. The second one finds the foe even after a dodge.', { extra: [0.45], homing: true }),
  looseScrew: upgrade('loose-screw', 'Loose Screw', 'Metal Knock shakes a screw loose. The foe hits 10% weaker and takes 10% more damage for 8 seconds.', { effects: [foe('power', -0.1), foe('guard', -0.1)] }),
  nutsAndBolts: upgrade('nuts-and-bolts', 'Nuts and Bolts', 'Metal Knock throws a whole fan of four more bolts.', { extra: [0.18, 0.18, 0.18, 0.18] }),
  patchByPatch: upgrade('patch-by-patch', 'Patch by Patch', 'After a hit with Metal Knock it puts on a patch and wins back 5% of its HP over 6 seconds.', { effects: [self('mend', 0.05 / 6, 6)] }),
  freeDelivery: attack('free-delivery', 'Free Delivery', 'metal', 98, 'A parcel as heavy as a piano. Wide, and shoves the foe far back, but ready again only after 5 seconds.', { radius: 2, push: 2, wait: 5 }),
  quickFix: attack('quick-fix', 'Quick Fix', 'metal', 78, 'One good smack, the way old televisions get repaired. Ready again after 2 seconds.', { wait: 2 }),
  alarmClock: attack('alarm-clock', 'Alarm Clock', 'metal', 74, 'Rings three times, and there is no snooze button. Now it is wide awake: 15% faster for 12 seconds.', { extra: [0.1, 0.1], effects: [self('speed', 0.15)] }),
  canOpener: attack('can-opener', 'Can Opener', 'metal', 80, 'Opens the foe up and strikes a small second time. The foe takes 15% more damage for 8 seconds.', { extra: [0.2], effects: [foe('guard', -0.15)] }),
  bigWrench: attack('big-wrench', 'Big Wrench', 'metal', 90, 'Tightens things that were not even loose: the foe hits 15% weaker for 8 seconds. Only from close by.', { reach: 2.6, effects: [foe('power', -0.15)] }),
  giantMagnet: attack('giant-magnet', 'Giant Magnet', 'metal', 82, 'Works from much farther than usual, and drags the foe in, no matter what it had planned.', { reach: 11, push: -2.4 }),
  dinnerBell: attack('dinner-bell', 'Dinner Bell', 'metal', 80, 'Second element: metal. Rings far and wide. Whoever it hits stops for a moment to think of food.', { radius: 2.1, effects: [foe('stun', 1, 0.7)] }, { element: 'metal' }),
  potLid: attack('pot-lid', 'Pot Lid', 'metal', 84, 'Second element: metal. Hits, then hides behind the lid for 12 seconds: takes 10% less damage, and close attacks get 15% of it back.', { effects: [self('guard', 0.1), self('thorns', 0.15)] }, { element: 'metal' }),
  clearanceSale: attack('clearance-sale', 'Clearance Sale', 'metal', 80, 'Second element: metal. All the scrap must go, straight at the foe. Very hard to step out of.', { radius: 2.3 }, { element: 'metal' }),
  pureMetal: always('pure-metal', 'Pure Metal', 'Stays metal alone. Every metal attack hits 20% harder.', { ownPower: 0.2 }, { pure: true }),
  totalLoss: signature('total-loss', 'Total Loss', 'After the signature move the foe takes 30% more damage for 8 seconds. No insurance covers that.', { effects: [foe('guard', -0.3)] }),
  tightSpring: boost('tight-spring', 'Tight Spring', 'metal', 'Wound up to the very end. Hits 30% harder for 12 seconds.', self('power', 0.3)),
  suitOfArmour: boost('suit-of-armour', 'Suit of Armour', 'metal', 'It clanks a bit. Takes 30% less damage for 12 seconds, and whoever strikes from close by gets 15% of it back.', self('guard', 0.3), self('thorns', 0.15)),
  dropOfOil: heal('drop-of-oil', 'Drop of Oil', 'metal', 'Nothing squeaks any more. Wins back 15% of its HP over 6 seconds and hits 15% harder for 12 seconds.', self('mend', 0.15 / 6, 6), self('power', 0.15)),
  rustyJoints: weaken('rusty-joints', 'Rusty Joints', 'metal', 'The foe creaks with every move. It is 20% slower and takes 20% more damage for 8 seconds.', foe('guard', -0.2), foe('speed', -0.2)),
  stoppedClock: weaken('stopped-clock', 'Stopped Clock', 'metal', 'Stops the foe for a second and a half. Tick, but no tock.', foe('stun', 1, 1.5)),
};

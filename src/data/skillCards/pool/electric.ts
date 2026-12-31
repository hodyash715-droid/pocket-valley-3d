import { attack, upgrade, always, signature, boost, weaken, heal, self, foe } from '../kit';

/** Cards that every family of this element can share, and those that bring it as a second element. */
export const ELECTRIC = {
  zapZapZap: upgrade('zap-zap-zap', 'Zap Zap Zap', 'Static Zap strikes three times. The last two find their target even after a dodge.', { extra: [0.25, 0.25], homing: true }),
  tremblingZap: upgrade('trembling-zap', 'Trembling Zap', 'Whoever is hit by Static Zap gets the shakes and hits 15% weaker for 8 seconds.', { effects: [foe('power', -0.15)] }),
  boltFan: upgrade('bolt-fan', 'Bolt Fan', 'Static Zap throws a whole fan of four more bolts.', { extra: [0.18, 0.18, 0.18, 0.18] }),
  chargingZap: upgrade('charging-zap', 'Charging Zap', 'Static Zap charges its own battery too: after a hit it is 15% faster for 12 seconds.', { effects: [self('speed', 0.15)] }),
  woollySweater: attack('woolly-sweater', 'Woolly Sweater', 'electric', 82, 'Everybody knows that little zap. Ready again after 2 seconds, but only from close by.', { reach: 2.6, wait: 2 }),
  stutteringBolt: attack('stuttering-bolt', 'Stuttering Bolt', 'electric', 74, 'L-l-lightning! One big strike and two small ones.', { extra: [0.17, 0.17] }),
  numbingJolt: attack('numbing-jolt', 'Numbing Jolt', 'electric', 75, 'Everything goes numb except the bad mood. The foe stops for a moment and is 15% slower for 8 seconds.', { effects: [foe('stun', 1, 0.7), foe('speed', -0.15)] }),
  liveWire: attack('live-wire', 'Live Wire', 'electric', 84, 'Easy to touch, hard to let go: two small shocks follow, even after a dodge. Only from close by.', { reach: 2.6, extra: [0.09, 0.09], homing: true }),
  cracklingCircle: attack('crackling-circle', 'Crackling Circle', 'electric', 80, 'Crackles in every direction. Very hard to step out of, but only from close by.', { reach: 3.4, radius: 2.7 }),
  longDistanceCall: attack('long-distance-call', 'Long-Distance Call', 'electric', 84, 'Reaches much farther than usual. The foe should not have picked up.', { reach: 11 }),
  thunderTide: attack('thunder-tide', 'Thunder Tide', 'electric', 84, 'Second element: electric. A wave full of lightning that numbs the foe for a moment.', { effects: [foe('stun', 1, 0.7)] }, { element: 'electric' }),
  spareBattery: attack('spare-battery', 'Spare Battery', 'electric', 80, 'Second element: electric. Always one more in the drawer: ready again after 2 seconds.', { wait: 2 }, { element: 'electric' }),
  forgetfulBolt: attack('forgetful-bolt', 'Forgetful Bolt', 'electric', 80, 'Second element: electric. It forgot something, so it comes back for a small second strike that no dodge can escape.', { extra: [0.25], homing: true }, { element: 'electric' }),
  pureElectric: always('pure-electric', 'Pure Electricity', 'Stays electric alone. Every electric attack hits 20% harder.', { ownPower: 0.2 }, { pure: true }),
  hushAfterThunder: signature('hush-after-thunder', 'Hush After Thunder', 'The signature move leaves the foe speechless: it stops for a second and a half, and is 20% slower for 8 seconds.', { effects: [foe('stun', 1, 1.5), foe('speed', -0.2)] }),
  fullyCharged: boost('fully-charged', 'Fully Charged', 'electric', 'Hits 30% harder for 12 seconds.', self('power', 0.3)),
  electricFence: boost('electric-fence', 'Electric Fence', 'electric', 'Takes 15% less damage for 12 seconds. Whoever strikes from close by gets 40% of it back. There was a sign.', self('thorns', 0.4), self('guard', 0.15)),
  quickRecharge: heal('quick-recharge', 'Quick Recharge', 'electric', 'Wins back 15% of its HP over 6 seconds, and is 25% faster for 12 seconds.', self('mend', 0.15 / 6, 6), self('speed', 0.25)),
  shortCircuit: weaken('short-circuit', 'Short Circuit', 'electric', 'Nothing works as it should: the foe is 20% slower and hits 20% weaker for 8 seconds.', foe('speed', -0.2), foe('power', -0.2)),
  powerCut: weaken('power-cut', 'Power Cut', 'electric', 'Stops the foe for a second, and the whole team hits it 20% harder for 8 seconds.', foe('stun', 1, 1), foe('mark', 0.2)),
};

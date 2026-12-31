import { attack, upgrade, always, signature, boost, weaken, heal, self, foe } from '../kit';

/** Cards that every family of this element can share, and those that bring it as a second element. */
export const WATER = {
  pressureJet: upgrade('pressure-jet', 'Pressure Jet', 'Splash Shot throws the foe far back and slows it for 4 seconds.', { push: 2.2, effects: [foe('speed', -0.25, 4)] }),
  soakingSplash: upgrade('soaking-splash', 'Soaking Splash', 'Whoever is hit by Splash Shot is soaked and takes 15% more from everyone for 5 seconds.', { effects: [foe('mark', 0.15, 5)] }),
  splashFan: upgrade('splash-fan', 'Splash Fan', 'Splash Shot throws a whole fan of four more jets.', { extra: [0.18, 0.18, 0.18, 0.18] }),
  secondHelping: upgrade('second-helping', 'Second Helping', 'Splash Shot comes with a second helping, which finds its target even after a dodge.', { extra: [0.45], homing: true }),
  bubbleWall: attack('bubble-wall', 'Bubble Wall', 'water', 76, 'A broad wall of bubbles. Very hard to step out of.', { radius: 2.3 }),
  jawSnap: attack('jaw-snap', 'Jaw Snap', 'water', 98, 'One bite with all its teeth. Strong, but only from close by.', { reach: 2.6 }),
  whirlpool: attack('whirlpool', 'Whirlpool', 'water', 80, 'Water that turns and turns, and drags the foe in.', { radius: 2.6, push: -2 }),
  coldShower: attack('cold-shower', 'Cold Shower', 'water', 74, 'Short, cold and without asking. The foe is 15% slower for 8 seconds. Ready again after 2 seconds.', { wait: 2, effects: [foe('speed', -0.15)] }),
  leakyTap: attack('leaky-tap', 'Leaky Tap', 'water', 74, 'One big splash and five stubborn drips. Every drip that hits fills the signature meter a little more.', { extra: [0.06, 0.06, 0.06, 0.06, 0.06] }),
  returningWave: attack('returning-wave', 'Returning Wave', 'water', 86, 'A wave that goes out and comes home with a third of the damage as HP.', { drain: 0.33 }),
  monsoonBloom: attack('monsoon-bloom', 'Monsoon Bloom', 'water', 80, 'Second element: water. A flower full of rain that gives back a third of the damage as HP.', { drain: 0.33 }, { element: 'water' }),
  wetSocks: attack('wet-socks', 'Wet Socks', 'water', 84, 'Second element: water. Feels like wet socks: the foe is 30% slower for 8 seconds.', { effects: [foe('speed', -0.3)] }, { element: 'water' }),
  fullBucket: attack('full-bucket', 'Full Bucket', 'water', 92, 'Second element: water. The whole bucket at once. Strong, but only from close by.', { reach: 2.6 }, { element: 'water' }),
  pureWater: always('pure-water', 'Pure Water', 'Stays water alone. Every water attack hits 20% harder.', { ownPower: 0.2 }, { pure: true }),
  endlessWave: signature('endless-wave', 'Endless Wave', 'The signature move slows the foe by half for 8 seconds.', { effects: [foe('speed', -0.5)] }),
  highTide: boost('high-tide', 'High Tide', 'water', 'Rises and rises. Hits 25% harder and is 20% faster for 12 seconds.', self('power', 0.25), self('speed', 0.2)),
  raincoat: boost('raincoat', 'Raincoat', 'water', 'Everything runs right off. Takes 25% less damage for 12 seconds and wins back 10% of its HP over 6 seconds.', self('guard', 0.25), self('mend', 0.1 / 6, 6)),
  coldCurrent: weaken('cold-current', 'Cold Current', 'water', 'The foe moves and attacks 30% slower for 8 seconds.', foe('speed', -0.3)),
  seaSip: heal('sea-sip', 'Sip of the Sea', 'water', 'Wins back 20% of its HP over 6 seconds.', self('mend', 0.2 / 6, 6)),
  undertow: weaken('undertow', 'Undertow', 'water', 'Stops the foe for a second and a half.', foe('stun', 1, 1.5)),
};

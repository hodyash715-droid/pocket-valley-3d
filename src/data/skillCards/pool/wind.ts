import { attack, upgrade, always, signature, boost, weaken, heal, self, foe } from '../kit';

/** Cards that every family of this element can share, and those that bring it as a second element. */
export const WIND = {
  roundTrip: upgrade('round-trip', 'Round Trip', 'Wind Puff turns round and comes back for a second hit. Dodging does not help.', { extra: [0.45], homing: true }),
  insideOutUmbrella: upgrade('inside-out-umbrella', 'Inside-Out Umbrella', 'Whoever is hit by Wind Puff fights with an umbrella: hits 10% weaker and is 15% slower for 8 seconds.', { effects: [foe('power', -0.1), foe('speed', -0.15)] }),
  breezeFan: upgrade('breeze-fan', 'Breeze Fan', 'Wind Puff throws a whole fan of four more breezes. That is what fans are for.', { extra: [0.18, 0.18, 0.18, 0.18] }),
  breatheIn: upgrade('breathe-in', 'Breathe In', 'Wind Puff blows the wrong way round: it hits a wider area and drags the foe in.', { radius: 1.9, push: -1.8 }),
  cleanSweep: attack('clean-sweep', 'Clean Sweep', 'wind', 76, 'Sweeps the whole place, and the foe goes out with the dust. Wide, and throws it far back.', { radius: 2.4, push: 2 }),
  doorSlam: attack('door-slam', 'Door Slam', 'wind', 90, 'The foe was standing in the doorway, and stops for a moment. Strong, but only from close by.', { reach: 2.6, effects: [foe('stun', 1, 0.7)] }),
  chimneyPull: attack('chimney-pull', 'Chimney Pull', 'wind', 84, 'Pulls like a good chimney. The foe comes along, like it or not.', { push: -2.2 }),
  coldDraught: attack('cold-draught', 'Cold Draught', 'wind', 74, 'Gets in through every crack, so it is hard to step out of. Ready again after 2 seconds.', { radius: 1.9, wait: 2 }),
  bangingShutter: attack('banging-shutter', 'Banging Shutter', 'wind', 74, 'Bang, bang, bang! The last two hit even after a dodge, and every bang pushes the foe back.', { extra: [0.15, 0.15], homing: true, push: 1.5 }),
  runningStart: attack('running-start', 'Running Start', 'wind', 82, 'Strikes on the run and keeps running: 20% faster for 12 seconds.', { effects: [self('speed', 0.2)] }),
  squallWall: attack('squall-wall', 'Squall Wall', 'wind', 82, 'Second element: wind. Rain and gale, wider than any other attack.', { radius: 2.8, push: 1.6 }, { element: 'wind' }),
  vacuumCleaner: attack('vacuum-cleaner', 'Vacuum Cleaner', 'wind', 82, 'Second element: wind. Sucks in the foe, the dust and very nearly the carpet. A fifth of the damage comes back as HP.', { push: -2, drain: 0.2 }, { element: 'wind' }),
  headwind: attack('headwind', 'Headwind', 'wind', 82, 'Second element: wind. Suddenly everything is uphill: the foe is thrown far back and is 20% slower for 8 seconds.', { push: 2.2, effects: [foe('speed', -0.2)] }, { element: 'wind' }),
  suddenBreeze: attack('sudden-breeze', 'Sudden Breeze', 'wind', 80, 'Second element: wind. In one window, out the other: ready again after 2 seconds, and it is 15% faster for 12 seconds.', { wait: 2, effects: [self('speed', 0.15)] }, { element: 'wind' }),
  pureWind: always('pure-wind', 'Pure Wind', 'Stays wind alone. Every wind attack hits 20% harder.', { ownPower: 0.2 }, { pure: true }),
  noBrakes: signature('no-brakes', 'No Brakes', 'After the signature move nothing holds it back: 30% faster for 12 seconds.', { effects: [self('speed', 0.3)] }),
  freshAir: boost('fresh-air', 'Fresh Air', 'wind', 'Moves and attacks 30% faster and hits 15% harder for 12 seconds. Fresh air does that.', self('speed', 0.3), self('power', 0.15)),
  airCushion: boost('air-cushion', 'Air Cushion', 'wind', 'Takes 35% less damage for 12 seconds. It is like punching a pillow.', self('guard', 0.35)),
  quickBreather: heal('quick-breather', 'Quick Breather', 'wind', 'Wins back 15% of its HP over 6 seconds, and is 20% faster for 12 seconds.', self('mend', 0.15 / 6, 6), self('speed', 0.2)),
  crosswind: weaken('crosswind', 'Crosswind', 'wind', 'Every blow of the foe lands a little crooked: 25% weaker for 8 seconds.', foe('power', -0.25)),
  mouthfulOfWind: weaken('mouthful-of-wind', 'Mouthful of Wind', 'wind', 'The foe swallows a whole breeze and stops for a second and a half.', foe('stun', 1, 1.5)),
};

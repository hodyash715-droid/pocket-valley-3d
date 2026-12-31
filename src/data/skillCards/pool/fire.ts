import { attack, upgrade, always, signature, boost, weaken, heal, self, foe, BURN, BURN_TIME } from '../kit';

/** Cards that every family of this element can share, and those that bring it as a second element. */
export const FIRE = {
  twinCinders: upgrade('twin-cinders', 'Twin Cinders', 'Cinder Spit fires twice. The second one finds its target even after a dodge.', { extra: [0.45], homing: true }),
  stickyCinders: upgrade('sticky-cinders', 'Sticky Cinders', 'Whoever is hit by Cinder Spit burns for 6 seconds.', { effects: [foe('burn', BURN, BURN_TIME)] }),
  cinderFan: upgrade('cinder-fan', 'Cinder Fan', 'Cinder Spit throws a whole fan of four more sparks.', { extra: [0.18, 0.18, 0.18, 0.18] }),
  comeWarmUp: upgrade('come-warm-up', 'Come Warm Up', 'Cinder Spit drags the foe in, right to where close attacks are waiting for it.', { push: -1.6 }),
  blazePop: attack('blaze-pop', 'Bursting Blaze', 'fire', 76, 'A fireball with a wide blast. Very hard to step out of.', { radius: 2.3 }),
  infernoCharge: attack('inferno-charge', 'Inferno Charge', 'fire', 96, 'A burning run straight through the foe. Strong, but only from close by.', { reach: 2.6, push: 1.5 }),
  warmWelcome: attack('warm-welcome', 'Warm Welcome', 'fire', 86, 'A little too warm: the foe burns for 6 seconds. Only from close by.', { reach: 2.6, effects: [foe('burn', BURN, BURN_TIME)] }),
  matchbox: attack('matchbox', 'Matchbox', 'fire', 76, 'Small and hot, and there are plenty left in the box: ready again after 2 seconds.', { wait: 2 }),
  firePopcorn: attack('fire-popcorn', 'Fire Popcorn', 'fire', 74, 'One big pop and two small ones. It goes in all directions, so it is hard to step out of.', { extra: [0.1, 0.1], radius: 1.9 }),
  burntDinner: attack('burnt-dinner', 'Burnt Dinner', 'fire', 98, 'Nobody was watching the pot. Very hard to step out of, but ready again only after 5 seconds.', { radius: 2.4, wait: 5 }),
  borrowedFlame: attack('borrowed-flame', 'Borrowed Flame', 'fire', 82, 'Second element: fire. Borrowed, with no plans to give it back. The foe burns for 6 seconds.', { effects: [foe('burn', BURN, BURN_TIME)] }, { element: 'fire' }),
  stolenWarmth: attack('stolen-warmth', 'Stolen Warmth', 'fire', 82, 'Second element: fire. A quarter of the damage comes back as HP, and the foe is left shivering: 15% slower for 8 seconds.', { drain: 0.25, effects: [foe('speed', -0.15)] }, { element: 'fire' }),
  furnaceDoor: attack('furnace-door', 'Furnace Door', 'fire', 92, 'Second element: fire. Somebody left the furnace open. Wide and strong, but only from close by.', { reach: 2.6, radius: 2.2 }, { element: 'fire' }),
  pureFire: always('pure-fire', 'Pure Fire', 'Stays fire alone. Every fire attack hits 20% harder.', { ownPower: 0.2 }, { pure: true }),
  burningDawn: signature('burning-dawn', 'Burning Dawn', 'The signature move sets the foe on fire: it burns twice as hot as usual for 6 seconds.', { effects: [foe('burn', BURN * 2, BURN_TIME)] }),
  innerHeat: boost('inner-heat', 'Inner Heat', 'fire', 'Hits 30% harder for 12 seconds.', self('power', 0.3)),
  hotDoNotTouch: boost('hot-do-not-touch', 'Hot, Do Not Touch', 'fire', 'Takes 25% less damage for 12 seconds, and whoever touches it anyway gets 25% of it back.', self('guard', 0.25), self('thorns', 0.25)),
  thickSmoke: weaken('thick-smoke', 'Thick Smoke', 'fire', 'The foe moves and attacks 30% slower for 8 seconds.', foe('speed', -0.3)),
  burningHeart: heal('burning-heart', 'Burning Heart', 'fire', 'Wins back 20% of its HP over 6 seconds.', self('mend', 0.2 / 6, 6)),
  blindingFlash: weaken('blinding-flash', 'Blinding Flash', 'fire', 'Stops the foe for a second and a half.', foe('stun', 1, 1.5)),
};

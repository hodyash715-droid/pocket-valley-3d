import { attack, upgrade, always, signature, boost, weaken, heal, self, foe, BURN, BURN_TIME } from '../kit';

/** Cards that every family of this element can share, and those that bring it as a second element. */
export const GRASS = {
  doubleLash: upgrade('double-lash', 'Double Lash', 'Thorn Lash strikes twice. The second one finds its target even after a dodge.', { extra: [0.45], homing: true }),
  bitterThorns: upgrade('bitter-thorns', 'Bitter Thorns', 'Whoever is hit by Thorn Lash is poisoned for 6 seconds.', { effects: [foe('poison', BURN, BURN_TIME)] }),
  thornFan: upgrade('thorn-fan', 'Thorn Fan', 'Thorn Lash throws a whole fan of four more thorns.', { extra: [0.18, 0.18, 0.18, 0.18] }),
  thirstyThorns: upgrade('thirsty-thorns', 'Thirsty Thorns', 'Thorn Lash takes a sip with every hit: a quarter of the damage comes back as HP.', { drain: 0.25 }),
  leafWhirl: attack('leaf-whirl', 'Leaf Whirl', 'grass', 76, 'Leaves that turn in a wide circle. Very hard to step out of.', { radius: 2.3 }),
  rootGrab: attack('root-grab', 'Root Grab', 'grass', 74, 'Roots that hold the foe for a moment.', { effects: [foe('stun', 1, 0.9)] }),
  nettleRub: attack('nettle-rub', 'Nettle Rub', 'grass', 90, 'A rub with fresh nettles that poisons the foe for 6 seconds. Only from close by.', { reach: 2.6, effects: [foe('poison', BURN, BURN_TIME)] }),
  longStraw: attack('long-straw', 'Long Straw', 'grass', 80, 'Longer than it looks: takes a sip from much farther than usual. A third of the damage comes back as HP.', { reach: 10.5, drain: 0.33 }),
  cherryPip: attack('cherry-pip', 'Cherry Pip', 'grass', 74, 'The foe gets the pip, it gets the cherry: wins back 5% of its HP over 6 seconds. Ready again after 2 seconds.', { wait: 2, effects: [self('mend', 0.05 / 6, 6)] }),
  chestnutShower: attack('chestnut-shower', 'Chestnut Shower', 'grass', 76, 'One big chestnut, then two small ones that find the foe even after a dodge.', { extra: [0.15, 0.15], homing: true }),
  ivyRope: attack('ivy-rope', 'Ivy Rope', 'grass', 84, 'Second element: grass. Hauls the foe in and stays wrapped around it: 25% slower for 8 seconds.', { push: -1.8, effects: [foe('speed', -0.25)] }, { element: 'grass' }),
  rottenBerry: attack('rotten-berry', 'Rotten Berry', 'grass', 82, 'Second element: grass. A berry nobody should eat. It bursts wide and poisons the foe for 6 seconds.', { radius: 2.1, effects: [foe('poison', BURN, BURN_TIME)] }, { element: 'grass' }),
  mossBlanket: attack('moss-blanket', 'Moss Blanket', 'grass', 90, 'Second element: grass. Soft, green and greedy. From close by, a third of the damage comes back as HP.', { reach: 2.6, drain: 0.33 }, { element: 'grass' }),
  pureGrass: always('pure-grass', 'Pure Green', 'Stays grass alone. Every grass attack hits 20% harder.', { ownPower: 0.2 }, { pure: true }),
  gardenGift: signature('garden-gift', 'Gift of the Garden', 'The signature move also wins back 30% of its HP over 6 seconds.', { effects: [self('mend', 0.3 / 6, 6)] }),
  noonSun: boost('noon-sun', 'Noon Sun', 'grass', 'Hits 30% harder for 12 seconds.', self('power', 0.3)),
  sleepyPollen: weaken('sleepy-pollen', 'Sleepy Pollen', 'grass', 'The foe moves and attacks 30% slower for 8 seconds.', foe('speed', -0.3)),
  sunLunch: heal('sun-lunch', 'Lunch in the Sun', 'grass', 'Wins back 25% of its HP over 6 seconds.', self('mend', 0.25 / 6, 6)),
  vineKnot: weaken('vine-knot', 'Vine Knot', 'grass', 'Stops the foe for a second and a half.', foe('stun', 1, 1.5)),
  itchingPowder: weaken('itching-powder', 'Itching Powder', 'grass', 'The foe hits 25% weaker for 8 seconds.', foe('power', -0.25)),
};

# Writing skill cards

Every family starts with one attack of its element and picks two cards at each of its four evolutions: one for attack, one for strategy. A tree has 24 cards.

- `src/data/skillCards/kit.ts`: what a card is, and the helpers `attack, upgrade, always, signature, boost, weaken, heal, self, foe`.
- `src/data/skillCards/pool/*.ts`: cards shared by many families. One file for each element and `general.ts` for everybody. A tree uses the object itself (`FIRE.thickSmoke`), never a copy.
- `src/data/skillCards/families/*.ts`: the trees, by region, with 3 or 4 cards that only that family has.
- `src/i18n/he/skills.json`: the Hebrew. The English text is the key.

Card ids are kept in saved games: never change or remove one.

## Tools

- `node tools/skills/check.mjs [pool/fire families/desert ...]` checks the rules below. Without a file it checks everything and counts the cards.
- `node tools/skills/pace.mjs [family ...]` plays every form in the real battle code and compares the damage with the same creature without a tree. Goal: 0.80 to 1.20 (first number of the line). `PATHS=40` for a calmer number, `DETAIL=1` for the best and the worst path.
- `node tools/skills/merge.mjs` moves Hebrew written side by side in `tools/skills/.he/*.json` into `skills.json`.

## What the parts of a card do in a battle

| part | what happens |
| --- | --- |
| `extra: [0.45]` | further strikes right after the first, each with that share of its power; `homing` ones cannot be dodged |
| `radius` | size of the blast; 1.45 is usual, 2.3 is very hard to step out of |
| `reach` | 2.6 = only from close by; without it 8 metres. Close attacks trigger the thorns of the foe |
| `push` | times the usual knock-back; below zero it drags the foe in |
| `drain` | share of the damage that comes back as HP |
| `wait` | fixed seconds until an attack is ready again. Most grown creatures need 2.8 for 74 power and 3.5 for 98; a quick card says 2, a heavy one 5 |
| `foe('speed', -0.3)` | moves and attacks slower |
| `foe('power', -0.25)` / `foe('guard', -0.25)` | hits weaker / takes more damage |
| `foe('mark', 0.25)` | the whole team hits it harder |
| `foe('burn' or 'poison', BURN, BURN_TIME)` | loses 1.5% of its HP every second, for 6 seconds |
| `foe('stun', 1, 0.8)` | stops; nobody can be stopped twice within 6 seconds |
| `self('power' / 'guard' / 'speed' / 'thorns', x)` | hits harder / takes less / is faster / whoever strikes from close by gets that share back |
| `self('mend', 0.2 / 6, 6)` | wins back 20% of its HP over 6 seconds |

`upgrade` changes the first attack of the family, `signature` the signature move (effects and drain only), `always` is a passive (`reach, dodge, share, prey, phoenix, auraPower, auraGuard, burst, regen, ownPower`). The same boost or passive twice never adds up, so it must not be on offer in two rows.

## Numbers

- Power of a new attack 74 to 98, in the third evolution (second element) 80 to 92. All strikes of one attack together at most 100.
- What is easy to land or does something extra is weaker: a wide blast or a stop about 74 to 80, a drain about 84 to 88, a plain close bite 96 to 98.
- Boosts last 12 seconds, weakenings 8, burning, poison and mending 6. A stop lasts 1.5 on a strategy card and up to 0.9 on an attack. The helpers know the times and the waits: leave them out.
- A boost of its own: about 30%. A weakening of its own: about 25 to 30%. As a side effect of an attack at most 15% (speed 30%, mending 10%).

## A tree

1. Evolution I and II, attack: at least one new attack each, and no more than one upgrade each.
2. Evolution III, attack: always second element, second element, pure. If the family has a second element today, that is the first choice.
3. Evolution IV, attack: one card for the signature move, one upgrade, one more.
4. Strategy: every row offers three different ideas (say one to hit harder, one to hold out, one to spoil the foe's plans).

## Words

English: short, plain, a little funny. Hebrew: natural and light, not word for word; the creature is "הוא", the player is spoken to in the plural. A Hebrew name has at most three short words and 16 letters, or it will not fit under its medallion. The text says what the card does, with the numbers of the card. Everything is original: no names of moves or creatures from other games.

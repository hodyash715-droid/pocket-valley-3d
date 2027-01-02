import type { SkillCard, SkillTree } from './skillCards/kit';
import { CASTLES } from './skillCards/families/castles';
import { CLOCKWORK } from './skillCards/families/clockwork';
import { DALE } from './skillCards/families/dale';
import { DESERT } from './skillCards/families/desert';
import { FOREST } from './skillCards/families/forest';
import { HOLLOW } from './skillCards/families/hollow';
import { ISLES } from './skillCards/families/isles';
import { JUNGLE } from './skillCards/families/jungle';
import { LAKESIDE } from './skillCards/families/lakeside';
import { LIBRARY } from './skillCards/families/library';
import { MARSH } from './skillCards/families/marsh';
import { MEADOW } from './skillCards/families/meadow';
import { PARK } from './skillCards/families/park';
import { PASS } from './skillCards/families/pass';
import { PARTNERS } from './skillCards/families/partners';
import { STARTERS } from './skillCards/families/starters';
import { VOLCANO } from './skillCards/families/volcano';

/*
 * Skill trees. A family that has one starts with a single attack of its own element, and at each of its four
 * evolutions the player picks one card for attack and one for strategy. What the cards do together is worked
 * out in systems/skills.ts; how it plays in a battle, in battle/fieldBattle.ts.
 *
 * Every family has a tree but the guardian Nimbuluma, which never evolves. A tree is put together from cards of
 * the shared pools (skillCards/pool, one file for each element and one for everybody) and a few of its own
 * (skillCards/families). A shared card is one and the same object in every tree. Card ids are stable save keys.
 *
 * After a change: node tools/skills/check.mjs (the rules of a tree) and node tools/skills/pace.mjs (its damage).
 */
export * from './skillCards/kit';

/** By the first form of the family. */
export const SKILL_TREES: Record<string, SkillTree> = {
  ...STARTERS,
  ...PARTNERS,
  ...MEADOW,
  ...LAKESIDE,
  ...FOREST,
  ...PASS,
  ...MARSH,
  ...DESERT,
  ...ISLES,
  ...JUNGLE,
  ...CLOCKWORK,
  ...VOLCANO,
  ...HOLLOW,
  ...CASTLES,
  ...PARK,
  ...LIBRARY,
  ...DALE,
};

export const SKILL_CARDS: Record<string, SkillCard> = Object.fromEntries(
  Object.values(SKILL_TREES).flatMap((tree) => tree.tiers.flatMap((tier) => [...tier.attack, ...tier.strategy])).map((card) => [card.id, card])
);

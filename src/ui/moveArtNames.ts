import { CREATURES } from '../data/creatures';
import { MOVES } from '../data/moves';
import { STYLE_MOVES } from '../systems/trainerTeams';
import { treeOf } from '../systems/skills';
import { BASIC_MOVE } from '../battle/fieldRules';
import { cardArtName, moveArtName, signatureArtName } from './moveArt';

/** Every picture the game can ask for. Only for tools/icons and the tests. */
export function artNames(): string[] {
  const names = new Set<string>();
  for (const move of [...Object.values(MOVES), ...Object.values(STYLE_MOVES), BASIC_MOVE]) names.add(moveArtName(move));
  for (const c of Object.values(CREATURES)) {
    names.add(signatureArtName(c.type));
    for (const tier of treeOf(c.id)?.tiers ?? []) for (const card of [...tier.attack, ...tier.strategy]) names.add(cardArtName(card, c.type));
  }
  return [...names].sort();
}

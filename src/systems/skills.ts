import { getEvolutionFamily, getSpecies } from '../data/creatures';
import { getMove } from '../data/moves';
import { ROOT_POWER, SKILL_CARDS, SKILL_TREES, type Passive, type SkillCard, type SkillTree } from '../data/skills';
import type { CreatureInstance, ElementType, MoveDefinition, MoveFx } from '../types/game';

/** Buttons in a battle, besides the signature move. */
export const SKILL_SLOTS = 4;
const FILLER = 'quick-attack';

export type SkillRow = 'attack' | 'strategy';
export const SKILL_ROWS: SkillRow[] = ['attack', 'strategy'];
/** Where the pick of a row is kept: two to an evolution. */
export const pickIndex = (tier: number, row: SkillRow) => tier * 2 + (row === 'attack' ? 0 : 1);

export function treeOf(speciesId: string): SkillTree | undefined {
  return SKILL_TREES[getEvolutionFamily(speciesId)[0].id];
}

/** 0 for the first form, up to 4. */
export function formIndex(speciesId: string): number {
  return Math.max(0, getEvolutionFamily(speciesId).findIndex((s) => s.id === speciesId));
}

export function pickedCards(mon: CreatureInstance): SkillCard[] {
  return (mon.skills?.picks ?? []).flatMap((id) => (id && SKILL_CARDS[id] ? [SKILL_CARDS[id]] : []));
}

/** Evolutions with a free pick (one entry for each row that is still open). */
export function openPicks(mon: CreatureInstance): { tier: number; row: SkillRow }[] {
  if (!treeOf(mon.speciesId)) return [];
  const open: { tier: number; row: SkillRow }[] = [];
  for (let tier = 0; tier < formIndex(mon.speciesId); tier++) {
    for (const row of SKILL_ROWS) if (!mon.skills?.picks[pickIndex(tier, row)]) open.push({ tier, row });
  }
  return open;
}

/** Takes a card. Only a card of an evolution the creature has been through, and only into a row that is still open. */
export function pickSkill(mon: CreatureInstance, tier: number, row: SkillRow, cardId: string): boolean {
  const card = treeOf(mon.speciesId)?.tiers[tier]?.[row].find((c) => c.id === cardId);
  if (!card || tier >= formIndex(mon.speciesId)) return false;
  // a creature from before the trees leaves its old moves behind with its first pick, but not its second element
  mon.skills ??= { picks: [], keepsElement: true };
  const at = pickIndex(tier, row);
  if (mon.skills.picks[at]) return false;
  while (mon.skills.picks.length <= at) mon.skills.picks.push(null);
  mon.skills.picks[at] = card.id;
  return true;
}

/** Gives every pick back. */
export function resetSkills(mon: CreatureInstance): boolean {
  if (!mon.skills?.picks.some(Boolean)) return false;
  mon.skills = { picks: [], keepsElement: mon.skills.keepsElement };
  return true;
}

/** Opponents and wild creatures come with a path of their own; so does "choose for me". */
export function choosePath(mon: CreatureInstance, random: () => number = Math.random): void {
  for (const { tier, row } of openPicks(mon)) {
    const cards = treeOf(mon.speciesId)!.tiers[tier][row];
    pickSkill(mon, tier, row, cards[Math.min(cards.length - 1, Math.floor(random() * cards.length))].id);
  }
}

export function passiveOf(mon: CreatureInstance): Passive {
  const all: Passive = {};
  for (const card of pickedCards(mon)) {
    for (const [key, value] of Object.entries(card.always ?? {}) as [keyof Passive, number | boolean][]) {
      // the same gift twice does not add up: the bigger one counts
      if (!(Number(all[key] ?? 0) >= Number(value))) Object.assign(all, { [key]: value });
    }
  }
  return all;
}

/** The elements it has now: a card can bring a second one, or turn it down. */
export function elementsOf(mon: CreatureInstance): { type: ElementType; second?: ElementType } {
  const species = getSpecies(mon.speciesId);
  if (!mon.skills) return { type: species.type, second: species.secondaryType };
  for (const card of pickedCards(mon)) {
    if (card.element) return { type: species.type, second: card.element };
    if (card.pure) return { type: species.type };
  }
  return { type: species.type, second: mon.skills.keepsElement ? species.secondaryType : undefined };
}

function merge(a: MoveFx, b: MoveFx): MoveFx {
  return {
    ...a,
    ...b,
    extra: [...(a.extra ?? []), ...(b.extra ?? [])],
    effects: [...(a.effects ?? []), ...(b.effects ?? [])],
  };
}

/** What the cards add to the signature move. */
export function signatureFx(mon: CreatureInstance): MoveFx | undefined {
  return pickedCards(mon).reduce<MoveFx | undefined>((fx, c) => (c.signature ? merge(fx ?? {}, c.signature) : fx), undefined);
}

/** Every battle move of a creature with a tree, in the player's order: the first four are its buttons, the rest wait. */
export function skillMoves(mon: CreatureInstance): MoveDefinition[] {
  const tree = treeOf(mon.speciesId);
  if (!tree || !mon.skills) return [];
  const own = getSpecies(mon.speciesId).type;
  const passive = passiveOf(mon);
  const cards = pickedCards(mon);
  const first = getMove(tree.root);
  // the first attack is always of its own element, also in a family that changes it on the way (Grumlet turns to rock)
  const root: MoveDefinition = { ...first, type: own, power: ROOT_POWER[formIndex(mon.speciesId)], fx: cards.reduce<MoveFx>((fx, c) => (c.root ? merge(fx, c.root) : fx), {}) };
  const moves = [root, ...cards.flatMap((c) => (c.move ? [c.move] : []))].map((move) => {
    if (!move.power) return move;
    const fx = { ...move.fx };
    const far = fx.reach ?? (move.vfx === 'tackle' ? 0 : 8);
    if (passive.reach && far > 4) fx.reach = far + passive.reach;
    return { ...move, fx, power: Math.round(move.power * (move.type === own ? 1 + (passive.ownPower ?? 0) : 1)) };
  });
  const order = mon.skills.order ?? [];
  const place = (m: MoveDefinition) => (order.includes(m.id) ? order.indexOf(m.id) : order.length + moves.indexOf(m));
  const sorted = [...moves].sort((a, b) => place(a) - place(b));
  // until there are four of its own, everybody can still throw itself at the foe
  if (sorted.length < SKILL_SLOTS) sorted.push(getMove(FILLER));
  return sorted;
}

/** Puts a waiting move in the place of one of the four. */
export function swapSkill(mon: CreatureInstance, outId: string, inId: string): boolean {
  const ids = skillMoves(mon).map((m) => m.id);
  const a = ids.indexOf(outId);
  const b = ids.indexOf(inId);
  if (!mon.skills || a < 0 || b < 0 || ids.includes(FILLER)) return false;
  [ids[a], ids[b]] = [ids[b], ids[a]];
  mon.skills.order = ids;
  return true;
}

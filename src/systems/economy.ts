import { getSpecies } from '../data/creatures';
import { ITEMS } from '../data/items';
import { gameStore, xpForNextLevel } from '../state/gameStore';
import type { CreatureInstance, ItemId } from '../types/game';

export interface SystemActionResult {
  ok: boolean;
  message: string;
}

export function getCreatureDisplayName(creature: CreatureInstance): string {
  return creature.nickname ?? getSpecies(creature.speciesId).name;
}

/** Purchases one unit of an item at the Trail Shop, updating coins & inventory */
export function buyItem(itemId: ItemId): SystemActionResult {
  const item = ITEMS[itemId];
  if (!item) {
    return { ok: false, message: 'That item is not in stock.' };
  }

  const state = gameStore.getState();
  if (state.coins < item.price) {
    return {
      ok: false,
      message: `Not enough coins! ${item.name} costs ${item.price} coins.`,
    };
  }

  gameStore.addCoins(-item.price);
  gameStore.useItemCount(itemId, 1);

  return {
    ok: true,
    message: `Bought 1 ${item.name}!`,
  };
}

/** Uses a Berry Tonic or Grand Tonic out of battle on a specific party member */
export function useFieldHealingItem(
  itemId: ItemId,
  partyIndex: number
): SystemActionResult {
  const item = ITEMS[itemId];
  if (!item || item.kind !== 'heal' || !item.healAmount) {
    return { ok: false, message: "That item can't be used to heal." };
  }

  const state = gameStore.getState();
  if ((state.inventory[itemId] ?? 0) <= 0) {
    return { ok: false, message: `You don't have any ${item.name}s left!` };
  }

  const target = state.party[partyIndex];
  if (!target) {
    return { ok: false, message: 'No creature selected.' };
  }

  const name = getCreatureDisplayName(target);
  if (target.currentHp <= 0) {
    return {
      ok: false,
      message: `${name} has fainted! Visit the Healing Grove to revive it.`,
    };
  }

  if (target.currentHp >= target.maxHp) {
    return {
      ok: false,
      message: `${name}'s HP is already full!`,
    };
  }

  const consumed = gameStore.useItemCount(itemId, -1);
  if (!consumed) {
    return { ok: false, message: `You don't have any ${item.name}s left!` };
  }

  const prevHp = target.currentHp;
  target.currentHp = Math.min(target.maxHp, target.currentHp + item.healAmount);
  const restored = target.currentHp - prevHp;

  gameStore.save();
  gameStore.notify();

  return {
    ok: true,
    message: `${name} recovered ${restored} HP!`,
  };
}

export interface FieldXpResult extends SystemActionResult {
  /** Species the creature passed through, in order, when it evolved on the spot */
  evolvedTo?: string[];
}

/**
 * Uses a Growth Drop / Growth Elixir on a party creature outside battle:
 * it gains whole levels (moves are learned as usual) and evolves on the spot
 * as many times as its new level allows.
 */
export function useFieldXpItem(itemId: ItemId, partyIndex: number): FieldXpResult {
  const item = ITEMS[itemId];
  if (!item || item.kind !== 'xp' || !item.levels) {
    return { ok: false, message: "That item can't be used for training." };
  }
  const state = gameStore.getState();
  if ((state.inventory[itemId] ?? 0) <= 0) {
    return { ok: false, message: `You don't have any ${item.name}s left!` };
  }
  const target = state.party[partyIndex];
  if (!target) return { ok: false, message: 'No creature selected.' };
  const name = getCreatureDisplayName(target);
  if (target.level >= 50) {
    return { ok: false, message: `${name} is already at the top level (50)!` };
  }
  if (!gameStore.useItemCount(itemId, -1)) {
    return { ok: false, message: `You don't have any ${item.name}s left!` };
  }

  const startLevel = target.level;
  const goal = Math.min(50, target.level + item.levels);
  let amount = Math.max(1, target.nextLevelXp - target.xp);
  for (let lv = target.level + 1; lv < goal; lv++) amount += xpForNextLevel(lv);
  gameStore.grantXp(target, amount);

  // Evolve right away, through every form the new level reaches
  const evolvedTo: string[] = [];
  for (let guard = 0; guard < 6; guard++) {
    const sp = getSpecies(target.speciesId);
    if (!sp.evolvesTo || !sp.evolveLevel || target.level < sp.evolveLevel) break;
    gameStore.applyEvolution({ creatureUid: target.uid, fromSpeciesId: sp.id, toSpeciesId: sp.evolvesTo });
    evolvedTo.push(sp.evolvesTo);
  }
  if (gameStore.getState().pendingEvolution?.creatureUid === target.uid) gameStore.setPendingEvolution(null);
  gameStore.save();
  gameStore.notify();

  let message = `${name} grew from level ${startLevel} to ${target.level}!`;
  if (evolvedTo.length) {
    message += ` It evolved into ${getSpecies(evolvedTo[evolvedTo.length - 1]).name}!`;
  }
  return { ok: true, message, evolvedTo };
}

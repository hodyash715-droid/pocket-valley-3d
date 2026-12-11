import { getSpecies } from '../data/creatures';
import { ITEMS } from '../data/items';
import { gameStore } from '../state/gameStore';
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

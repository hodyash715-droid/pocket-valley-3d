import { sizeOnField, styleOf } from './trainerTeams';
import { getFormAtLevel, getRivalStarterId, getSpecies } from '../data/creatures';
import { cupLevelBonus, isCupOpponent } from '../data/cup';
import { getMove } from '../data/moves';
import { WORLD_LAYOUT } from '../data/worldLayout';
import { createCreatureInstance, gameStore } from '../state/gameStore';
import { isRematchJourney, isRematchTrainer, rematchAfter, rematchParty, rewardMultiplier, scaledParty } from './journey';
import type { BattleContext, CreatureInstance, NpcDefinition } from '../types/game';

/** Creates a wild tall-grass encounter BattleContext */
export function createWildBattleContext(speciesId: string, level: number): BattleContext {
  const clampedLevel = Math.max(1, Math.min(50, Math.round(level)));
  const wildCreature = createCreatureInstance(speciesId, clampedLevel);
  const firstHealthy = gameStore.getFirstHealthyPartyIndex();

  return {
    kind: 'wild',
    rewardCoins: Math.floor(15 + clampedLevel * 8),
    enemyParty: [wildCreature],
    enemyActiveIndex: 0,
    playerActiveIndex: firstHealthy >= 0 ? firstHealthy : 0,
    canRun: true,
    canCatch: true,
  };
}

/**
 * Creates the classic Dr. Maren Lab Kai battle:
 * Rival counter-picks at Level 4 with only its 2 basic Level-1 moves
 * (just like the iconic Lab Rival duel!) so the opening battle is thrilling and fair.
 */
export function createRivalBattleContext(playerStarterId: string): BattleContext {
  const rivalStarterId = getRivalStarterId(playerStarterId);
  const rivalMon = createCreatureInstance(rivalStarterId, 4);
  const rivalSpecies = getSpecies(rivalStarterId);
  const basicMoves = rivalSpecies.learnset
    .filter((entry) => entry.level === 1)
    .map((entry) => {
      const m = getMove(entry.moveId);
      return { moveId: m.id, pp: m.maxPp, maxPp: m.maxPp };
    });
  if (basicMoves.length > 0) {
    rivalMon.moves = basicMoves;
  }
  delete rivalMon.skills; // no element attack yet: it would be twice as strong against the player's partner

  const rivalNpc = WORLD_LAYOUT.npcs.find((n) => n.id === 'rival-kai');
  const firstHealthy = gameStore.getFirstHealthyPartyIndex();

  return {
    kind: 'rival',
    trainerId: rivalNpc?.id ?? 'rival-kai',
    trainerName: rivalNpc?.name ?? 'Kai',
    trainerDialogueAfter: rivalNpc?.dialogueAfter,
    rewardCoins: rivalNpc?.rewardCoins ?? 250,
    enemyParty: [rivalMon],
    enemyActiveIndex: 0,
    playerActiveIndex: firstHealthy >= 0 ? firstHealthy : 0,
    canRun: false,
    canCatch: false,
  };
}

/** Creates a Trainer or Hall Warden BattleContext from an NpcDefinition */
export function createTrainerBattleContext(npc: NpcDefinition): BattleContext {
  if (npc.role === 'rival') {
    const starterId = gameStore.getState().starterSpeciesId ?? 'emberkit';
    return createRivalBattleContext(starterId);
  }

  const partySpecs =
    npc.party && npc.party.length > 0 ? npc.party : [{ speciesId: 'breezeling', level: 4 }];
  // 'RIVAL_STARTER' stands for Kai's partner from the lab, fully grown by the summit.
  const rivalStarter = getRivalStarterId(gameStore.getState().starterSpeciesId ?? 'emberkit');
  // Champions' Cup opponents return stronger every season the player has already won.
  const bonus = isCupOpponent(npc.id) ? cupLevelBonus(gameStore.getState().cupWins) : 0;
  const st = gameStore.getState();
  // Rematch journeys: everyone outside the Cup brings a new, stronger team.
  const rematch = isRematchJourney(st) && isRematchTrainer(npc);
  const enemyParty = npc.scaleToPlayer
    ? scaledParty(npc, st).map((c) => createCreatureInstance(c.speciesId, c.level))
    : rematch
    ? rematchParty(npc, st).map((c) => createCreatureInstance(c.speciesId, c.level))
    : partySpecs.map((spec) => {
        const level = spec.level + bonus;
        const id = spec.speciesId === 'RIVAL_STARTER' ? getFormAtLevel(rivalStarter, level) : spec.speciesId;
        return createCreatureInstance(id, level);
      });
  const isGymLeader = npc.role === 'gym-leader';
  const onField = sizeOnField(enemyParty, isGymLeader, st.party.filter((m) => m.currentHp > 0).length);
  const firstHealthy = gameStore.getFirstHealthyPartyIndex();
  const baseCoins = npc.rewardCoins ?? (isGymLeader ? 1000 : 200);
  const hasCrest = st.badges.includes(npc.badgeReward ?? '');

  return {
    kind: isGymLeader ? 'gym-leader' : 'trainer',
    trainerId: npc.id,
    trainerName: npc.name,
    trainerDialogueAfter: rematch || hasCrest ? rematchAfter(npc) : npc.dialogueAfter,
    rewardCoins: rematch ? Math.round((baseCoins * rewardMultiplier(st)) / 10) * 10 : baseCoins,
    // A crest is only handed over once; rematches pay coins instead.
    badgeReward: hasCrest ? undefined : npc.badgeReward,
    enemyParty,
    enemyActiveIndex: 0,
    onField,
    style: onField > 1 ? styleOf(npc.id, (st.journey ?? 1) + (isCupOpponent(npc.id) ? st.cupWins ?? 0 : 0)) : undefined,
    playerActiveIndex: firstHealthy >= 0 ? firstHealthy : 0,
    canRun: false,
    canCatch: false,
  };
}

/** Generous XP yield so partners keep pace with each Warden's team */
export function calculateXpReward(
  defeatedEnemy: CreatureInstance,
  battleKind: BattleContext['kind']
): number {
  const sp = getSpecies(defeatedEnemy.speciesId);
  const multiplier = battleKind === 'wild' ? 1.15 : 1.5;
  return Math.max(12, Math.floor(((sp.baseXpYield * defeatedEnemy.level) / 3.8) * multiplier));
}

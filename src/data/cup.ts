import { WORLD_LAYOUT } from './worldLayout';
import type { NpcDefinition } from '../types/game';

/** The Champions' Cup at Crown Arena: five rounds in a fixed order, held again each season. */
export const CUP_NAME = "Champions' Cup";
export const CUP_STEWARD_ID = 'cup-steward';
export const CUP_ROUND_IDS = ['cup-tessa', 'cup-nilo', 'cup-sol', 'cup-kai', 'cup-oriel'] as const;
export const CUP_FINAL_ID = CUP_ROUND_IDS[CUP_ROUND_IDS.length - 1];
export const CUP_ROUND_TITLES = ['Round one', 'Round two', 'Round three', 'The semi-final', 'The final'] as const;

/** Every season after the first, the whole field comes back this many levels stronger. */
const LEVELS_PER_SEASON = 2;
const MAX_SEASON_BONUS = 10;

export function isCupOpponent(npcId: string | undefined): boolean {
  return !!npcId && (CUP_ROUND_IDS as readonly string[]).includes(npcId);
}

export function cupLevelBonus(cupWins: number | undefined): number {
  return Math.min(MAX_SEASON_BONUS, Math.max(0, cupWins ?? 0) * LEVELS_PER_SEASON);
}

/** Index of the next round to play this season (0..4). */
export function cupRound(defeatedTrainers: readonly string[]): number {
  const next = CUP_ROUND_IDS.findIndex((id) => !defeatedTrainers.includes(id));
  return next < 0 ? CUP_ROUND_IDS.length - 1 : next;
}

export function cupOpponent(round: number): NpcDefinition | undefined {
  return WORLD_LAYOUT.npcs.find((n) => n.id === CUP_ROUND_IDS[round]);
}

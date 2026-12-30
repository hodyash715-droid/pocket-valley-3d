import { getMove } from '../data/moves';
import type { CreatureInstance, MoveDefinition } from '../types/game';
import { getEffectiveSpeed, type StatStages } from '../systems/battleMath';

// Fill empty slots with common techniques without changing learned moves or old saves.
export const BASIC_MOVE: MoveDefinition = {
  id: 'pulse', name: 'Pulse', type: 'normal', category: 'special', power: 32,
  accuracy: 100, maxPp: 0, vfx: 'windslash', description: 'A short burst of energy.',
};
export function techniques(mon: CreatureInstance): MoveDefinition[] {
  const moves = mon.moves.map(m => getMove(m.moveId));
  for (const move of [BASIC_MOVE, getMove('quick-attack'), getMove('defense-curl'), getMove('growl')]) {
    if (!moves.some(m => m.id === move.id)) moves.push(move);
  }
  return moves.slice(0, 4);
}

export function cooldown(move: MoveDefinition, mon: CreatureInstance, stages: StatStages) {
  const base = move.category === 'status' ? 4.5 : move.id === 'quick-attack' ? 1.6 : 1.1 + move.power / 24;
  return base * Math.max(.68, 1.12 - getEffectiveSpeed(mon, stages) / 140);
}

export function range(move: MoveDefinition) {
  if (move.statusEffect?.target === 'self') return Infinity;
  return move.vfx === 'tackle' ? 2.15 : 8;
}

export function canEvolve(mon: CreatureInstance, level?: number) {
  return level !== undefined && mon.level >= level && mon.currentHp > 0;
}

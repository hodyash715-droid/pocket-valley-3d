import { getMove } from '../data/moves';
import { BOOST_TIME, BOOST_WAIT, WEAKEN_TIME, WEAKEN_WAIT } from '../data/skills';
import type { CreatureInstance, MoveDefinition, TimedEffect } from '../types/game';
import { getEffectiveSpeed } from '../systems/battleMath';
import { SKILL_SLOTS, skillMoves } from '../systems/skills';

// Fill empty slots with common techniques without changing learned moves or old saves.
export const BASIC_MOVE: MoveDefinition = {
  id: 'pulse', name: 'Pulse', type: 'normal', category: 'special', power: 32,
  accuracy: 100, maxPp: 0, vfx: 'windslash', description: 'A short burst of energy.',
};
export function techniques(mon: CreatureInstance): MoveDefinition[] {
  const skills = skillMoves(mon);
  if (skills.length) return skills.slice(0, SKILL_SLOTS);
  const moves = mon.moves.map(m => getMove(m.moveId));
  for (const move of [BASIC_MOVE, getMove('quick-attack'), getMove('defense-curl'), getMove('growl')]) {
    if (!moves.some(m => m.id === move.id)) moves.push(move);
  }
  return moves.slice(0, 4);
}

/** What a move leaves behind on whoever it is meant for. The classic boosts follow the same clock as the skill trees. */
export function effectsOf(move: MoveDefinition): TimedEffect[] {
  if (move.fx?.effects) return move.fx.effects;
  const old = move.statusEffect;
  if (!old) return [];
  const kind = old.stat === 'atk' ? 'power' : old.stat === 'def' ? 'guard' : 'speed';
  return [{ on: old.target, kind, amount: old.target === 'self' ? 0.3 : -0.25, seconds: old.target === 'self' ? BOOST_TIME : WEAKEN_TIME }];
}

/** A move that only works on its user (and maybe on its partners). */
export function isForSelf(move: MoveDefinition) {
  return move.power <= 0 && effectsOf(move).every((e) => e.on === 'self');
}

export function cooldown(move: MoveDefinition, mon: CreatureInstance) {
  if (move.fx?.wait) return move.fx.wait;
  if (move.category === 'status') return isForSelf(move) ? BOOST_WAIT : WEAKEN_WAIT;
  const base = move.id === 'quick-attack' ? 1.6 : 1.1 + move.power / 24;
  return base * Math.max(.68, 1.12 - getEffectiveSpeed(mon) / 140);
}

export function range(move: MoveDefinition) {
  if (isForSelf(move)) return Infinity;
  return move.fx?.reach ?? (move.vfx === 'tackle' ? 2.15 : 8);
}

export function canEvolve(mon: CreatureInstance, level?: number) {
  return level !== undefined && mon.level >= level && mon.currentHp > 0;
}

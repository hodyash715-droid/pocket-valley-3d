import type { CreatureInstance, MoveDefinition, TimedEffect, TrainerStyle } from '../types/game';
import { BOOST_WAIT, WEAKEN_WAIT } from '../data/skills';

/*
 * How trainers fight: how many creatures they send out at once, and in what manner. The manner is one more move
 * that all of their creatures know, and it works on their whole side.
 */

/** Nobody has more than this many on the field in a battle between trainers. */
export const TEAM_ON_FIELD = 3;
/** Of the opponents on the field, so many may attack at the same time. The others wait for their turn. */
export const ATTACKERS_AT_ONCE = 2;

/** One in the first region, then two, then three; Wardens are a step ahead. Never more than the player can answer with. */
export function sizeOnField(team: CreatureInstance[], warden: boolean, playerHealthy: number): number {
  const top = Math.max(0, ...team.map((m) => m.level)) + (warden ? 2 : 0);
  const wanted = top <= 8 ? 1 : top <= 19 ? 2 : TEAM_ON_FIELD;
  return Math.max(1, Math.min(wanted, team.length, playerHealthy));
}

export const STYLES: TrainerStyle[] = ['attacker', 'defender', 'weakener', 'healer'];

/** Every trainer has a manner of their own, and another one in the next journey or Cup season. */
export function styleOf(trainerId: string, season: number): TrainerStyle {
  let sum = 0;
  for (const c of trainerId) sum = (sum * 31 + c.charCodeAt(0)) % 9973;
  return STYLES[(sum + season) % STYLES.length];
}

const support = (id: string, name: string, description: string, effect: TimedEffect, wait: number): MoveDefinition => ({
  id, name, description, type: 'normal', category: 'status', power: 0, accuracy: 100, maxPp: 0,
  vfx: effect.on === 'self' ? 'buff' : 'debuff', fx: { effects: [effect], team: true, wait },
});

export const STYLE_MOVES: Record<TrainerStyle, MoveDefinition> = {
  attacker: support('team-drums', 'Battle Drums', 'Its whole team hits 25% harder for 12 seconds.', { on: 'self', kind: 'power', amount: 0.25, seconds: 12 }, BOOST_WAIT),
  defender: support('team-wall', 'Shoulder to Shoulder', 'Its whole team takes 25% less damage for 12 seconds.', { on: 'self', kind: 'guard', amount: 0.25, seconds: 12 }, BOOST_WAIT),
  weakener: support('team-jeers', 'Rude Remarks', 'All opponents hit 20% weaker for 8 seconds.', { on: 'enemy', kind: 'power', amount: -0.2, seconds: 8 }, WEAKEN_WAIT),
  healer: support('team-soup', 'Soup for Everyone', 'Its whole team wins back 15% of its HP over 6 seconds.', { on: 'self', kind: 'mend', amount: 0.15 / 6, seconds: 6 }, BOOST_WAIT),
};

import { getSpecies } from '../data/creatures';
import { getMove } from '../data/moves';
import { getTypeEffectiveness } from '../data/typesChart';
import type { CreatureInstance, ItemDefinition, MoveDefinition } from '../types/game';

export interface StatStages {
  atk: number; // -4..+4
  def: number; // -4..+4
  spd: number; // -4..+4
}

export interface DamageResult {
  damage: number;
  effectiveness: number;
  isCritical: boolean;
  isStab: boolean;
  missed: boolean;
}

export interface CatchCheckResult {
  caught: boolean;
  shakes: 1 | 2 | 3;
}

export function createStatStages(): StatStages {
  return { atk: 0, def: 0, spd: 0 };
}

export function clampStatStage(stage: number): number {
  return Math.max(-4, Math.min(4, Math.trunc(stage)));
}

/** Classic RPG stat stage curve clamped to -4..+4 */
export function getStatStageMultiplier(stage: number): number {
  const clamped = clampStatStage(stage);
  return clamped >= 0 ? (2 + clamped) / 2 : 2 / (2 - clamped);
}

/** Moves with priority act first regardless of Speed (e.g., Quick Attack) */
export function getMovePriority(moveId: string): number {
  if (moveId === 'quick-attack') return 1;
  return 0;
}

/** Returns effective speed factoring in stat stages */
export function getEffectiveSpeed(
  creature: CreatureInstance,
  stages?: Partial<StatStages>
): number {
  return creature.stats.spd * getStatStageMultiplier(stages?.spd ?? 0);
}

/**
 * Authentic nostalgic RPG damage formula:
 * - Level-scaled power ratio against effective Attack / Defense (with -4..+4 stat stages)
 * - STAB (1.25x) when move type matches primary or secondary species type
 * - Elemental type effectiveness from `getTypeEffectiveness`
 * - Critical hit (6.5% chance for 1.5x, ignoring unfavorable Atk/Def stages)
 * - Slight random roll variance (0.90..1.00)
 */
export function calculateDamage(
  attacker: CreatureInstance,
  defender: CreatureInstance,
  move: MoveDefinition,
  attackerStages?: Partial<StatStages>,
  defenderStages?: Partial<StatStages>
): DamageResult {
  const attackerSpecies = getSpecies(attacker.speciesId);
  const defenderSpecies = getSpecies(defender.speciesId);
  const effectiveness = getTypeEffectiveness(
    move.type,
    defenderSpecies.type,
    defenderSpecies.secondaryType
  );
  const isStab =
    move.type === attackerSpecies.type || move.type === attackerSpecies.secondaryType;

  if (move.category === 'status' || move.power <= 0) {
    return {
      damage: 0,
      effectiveness: 1,
      isCritical: false,
      isStab,
      missed: false,
    };
  }

  // Accuracy check
  if (move.accuracy < 100 && Math.random() * 100 > move.accuracy) {
    return {
      damage: 0,
      effectiveness,
      isCritical: false,
      isStab,
      missed: true,
    };
  }

  const isCritical = Math.random() < 0.065;
  const rawAtkMult = getStatStageMultiplier(attackerStages?.atk ?? 0);
  const rawDefMult = getStatStageMultiplier(defenderStages?.def ?? 0);

  // Critical hits bypass attack drops and defense boosts
  const atkMult = isCritical ? Math.max(1, rawAtkMult) : rawAtkMult;
  const defMult = isCritical ? Math.min(1, rawDefMult) : rawDefMult;

  const effectiveAtk = Math.max(1, attacker.stats.atk * atkMult);
  const effectiveDef = Math.max(1, defender.stats.def * defMult);

  const baseDamage =
    (((2 * attacker.level) / 5 + 2) * move.power * (effectiveAtk / effectiveDef)) / 42 + 2;

  const stabMult = isStab ? 1.25 : 1.0;
  const critMult = isCritical ? 1.5 : 1.0;
  const variance = 0.9 + Math.random() * 0.1;

  const damage = Math.max(
    1,
    Math.round(baseDamage * stabMult * effectiveness * critMult * variance)
  );

  return {
    damage,
    effectiveness,
    isCritical,
    isStab,
    missed: false,
  };
}

/**
 * Smart enemy move selection:
 * - Wild creatures (`isBoss === false`) choose semi-randomly with a light bias toward attacks.
 * - Trainers & Gym Warden Tessa (`isBoss === true`) evaluate STAB, type effectiveness,
 *   accuracy, and move power to strongly favor super-effective and high-impact moves.
 */
export function chooseEnemyMove(
  attacker: CreatureInstance,
  defender: CreatureInstance,
  isBoss: boolean
): number {
  if (attacker.moves.length === 0) return 0;

  const usableIndices: number[] = [];
  for (let i = 0; i < attacker.moves.length; i++) {
    if (attacker.moves[i].pp > 0) {
      usableIndices.push(i);
    }
  }
  const candidateIndices =
    usableIndices.length > 0 ? usableIndices : attacker.moves.map((_, i) => i);

  if (candidateIndices.length === 1) {
    return candidateIndices[0];
  }

  const attackerSpecies = getSpecies(attacker.speciesId);
  const defenderSpecies = getSpecies(defender.speciesId);
  const defenderHpRatio = defender.maxHp > 0 ? defender.currentHp / defender.maxHp : 1;

  const scored = candidateIndices.map((idx) => {
    const move = getMove(attacker.moves[idx].moveId);
    if (move.category === 'status' || move.power <= 0) {
      // Status moves are useful early in a duel, much less so when foe is near fainting
      const statusWeight = defenderHpRatio > 0.55 ? (isBoss ? 34 : 28) : 8;
      return { idx, score: statusWeight };
    }

    const eff = getTypeEffectiveness(
      move.type,
      defenderSpecies.type,
      defenderSpecies.secondaryType
    );
    const stab =
      move.type === attackerSpecies.type || move.type === attackerSpecies.secondaryType
        ? 1.25
        : 1.0;
    const acc = move.accuracy / 100;
    let score = move.power * stab * eff * acc;

    if (isBoss && eff >= 1.5) {
      score *= 1.45;
    }
    if (isBoss && eff <= 0.6) {
      score *= 0.65;
    }

    // Priority moves shine when finishing off a weakened foe
    if (getMovePriority(move.id) > 0 && defenderHpRatio <= 0.35) {
      score *= isBoss ? 1.5 : 1.15;
    }

    return { idx, score: Math.max(4, score) };
  });

  if (isBoss) {
    scored.sort((a, b) => b.score - a.score);
    // 78% of the time pick the best tactical move; 22% weighted among top choices for variety
    if (Math.random() < 0.78) {
      return scored[0].idx;
    }
    const top = scored.slice(0, Math.min(2, scored.length));
    const total = top.reduce((sum, item) => sum + item.score * item.score, 0);
    let roll = Math.random() * total;
    for (const item of top) {
      roll -= item.score * item.score;
      if (roll <= 0) return item.idx;
    }
    return top[0].idx;
  }

  // Wild / friendly AI: gentle score weighting so every move sees action
  const weights = scored.map((item) => ({
    idx: item.idx,
    w: 18 + Math.sqrt(item.score) * 4,
  }));
  const totalWeight = weights.reduce((sum, item) => sum + item.w, 0);
  let roll = Math.random() * totalWeight;
  for (const item of weights) {
    roll -= item.w;
    if (roll <= 0) return item.idx;
  }
  return weights[0].idx;
}

/**
 * Shake-check capture math:
 * - Lower HP ratio dramatically increases capture chance via `(3*maxHp - 2*curHp) / (3*maxHp)`
 * - Star Seed (`catchMultiplier = 1.85`) nearly doubles catch odds over standard Bond Seed
 * - Evaluates 3 sequential shake checks so near-catches create dramatic 2-3 wobble tension
 */
export function calculateCatchChecks(
  wildMon: CreatureInstance,
  orbItem: ItemDefinition
): CatchCheckResult {
  const species = getSpecies(wildMon.speciesId);
  const orbMult = orbItem.catchMultiplier ?? 1.0;
  const maxHp = Math.max(1, wildMon.maxHp);
  const curHp = Math.max(1, Math.min(maxHp, wildMon.currentHp));

  const hpFactor = (3 * maxHp - 2 * curHp) / (3 * maxHp); // 0.333 at full HP -> ~0.97 at 1 HP
  const catchProbability = Math.max(
    0.08,
    Math.min(0.96, hpFactor * species.catchRate * orbMult * 1.45)
  );

  // Three independent shake checks whose product equals catchProbability
  const perShakeChance = Math.pow(catchProbability, 1 / 3);

  for (let shake = 1 as 1 | 2 | 3; shake <= 3; shake = (shake + 1) as 1 | 2 | 3) {
    if (Math.random() >= perShakeChance) {
      return { caught: false, shakes: shake };
    }
  }

  return { caught: true, shakes: 3 };
}

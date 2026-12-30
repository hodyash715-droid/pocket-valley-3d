import type { ElementType } from '../types/game';

export const TYPE_COLORS: Record<ElementType, string> = {
  fire: '#ef5b37',
  water: '#3b95e8',
  grass: '#4cb950',
  electric: '#eab928',
  rock: '#a88a5c',
  wind: '#7ac5d8',
  metal: '#6f8597',
  normal: '#9b9687',
};

export const TYPE_LABELS: Record<ElementType, string> = {
  fire: 'FIRE',
  water: 'WATER',
  grass: 'GRASS',
  electric: 'ELECTRIC',
  rock: 'ROCK',
  wind: 'WIND',
  metal: 'METAL',
  normal: 'NORMAL',
};

const EFFECTIVENESS_MATRIX: Record<ElementType, Partial<Record<ElementType, number>>> = {
  fire: {
    grass: 2,
    water: 0.5,
    rock: 0.5,
    fire: 0.5,
    metal: 2,
  },
  water: {
    fire: 2,
    rock: 2,
    grass: 0.5,
    water: 0.5,
    metal: 2,
  },
  grass: {
    water: 2,
    rock: 2,
    fire: 0.5,
    wind: 0.5,
    grass: 0.5,
    metal: 0.5,
  },
  electric: {
    water: 2,
    wind: 2,
    grass: 0.5,
    rock: 0.5,
    electric: 0.5,
  },
  rock: {
    fire: 2,
    wind: 2,
    electric: 1.5,
    water: 0.5,
    grass: 0.5,
    metal: 0.5,
  },
  wind: {
    grass: 2,
    rock: 0.5,
    electric: 0.5,
    metal: 0.5,
  },
  // cuts and crushes, is melted by fire and rusts in water
  metal: {
    grass: 2,
    rock: 2,
    fire: 0.5,
    electric: 0.5,
    metal: 0.5,
  },
  normal: {
    rock: 0.5,
    metal: 0.5,
  },
};

export function getTypeEffectiveness(
  moveType: ElementType,
  defenderPrimary: ElementType,
  defenderSecondary?: ElementType
): number {
  const m1 = EFFECTIVENESS_MATRIX[moveType]?.[defenderPrimary] ?? 1;
  const m2 = defenderSecondary ? (EFFECTIVENESS_MATRIX[moveType]?.[defenderSecondary] ?? 1) : 1;
  return m1 * m2;
}

export function getEffectivenessMessage(multiplier: number): string | null {
  if (multiplier >= 1.5) return "A strong match-up!";
  if (multiplier > 0 && multiplier <= 0.6) return "It barely landed...";
  return null;
}

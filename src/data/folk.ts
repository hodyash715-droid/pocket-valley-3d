import type { ElementType } from '../types/game';

/**
 * People of the world who are not human beings. They are built like the creatures (same skeleton, same materials)
 * but belong to nobody and never fight themselves: the moles of Diggleby, each dressed for their trade.
 */
export interface Folk {
  id: string;
  type: ElementType;
  /** Size, on the scale of the species table. */
  scale: number;
}

const mole = (trade: string, scale: number): [string, Folk] => [`mole-${trade}`, { id: `mole-${trade}`, type: 'normal' as ElementType, scale }];

export const FOLK: Record<string, Folk> = Object.fromEntries([
  mole('digger', 1.3),
  mole('healer', 1.24),
  mole('trader', 1.28),
  mole('elder', 1.22),
  mole('cook', 1.42),
  mole('gardener', 1.24),
  mole('kid', 0.92),
  mole('boatman', 1.3),
  mole('carver', 1.36),
  mole('keeper', 1.28),
  mole('warden', 1.62),
]);

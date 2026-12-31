import type { ElementType } from '../types/game';

/**
 * People of the world who are not human beings. They are built like the creatures (same skeleton, same materials)
 * but belong to nobody and never fight themselves: the moles of Diggleby, the goats of
 * Loftwhistle, the raccoons of Stubtown, the owls of Hushwick, the dodos of Stillhere and the squirrels of Acornwick, each dressed for their trade.
 */
export interface Folk {
  id: string;
  type: ElementType;
  /** Size, on the scale of the species table. */
  scale: number;
}

const mole = (trade: string, scale: number): [string, Folk] => [`mole-${trade}`, { id: `mole-${trade}`, type: 'normal' as ElementType, scale }];
const goat = (trade: string, scale: number): [string, Folk] => [`goat-${trade}`, { id: `goat-${trade}`, type: 'normal' as ElementType, scale }];
const coon = (trade: string, scale: number): [string, Folk] => [`coon-${trade}`, { id: `coon-${trade}`, type: 'normal' as ElementType, scale }];
const dodo = (trade: string, scale: number): [string, Folk] => [`dodo-${trade}`, { id: `dodo-${trade}`, type: 'normal' as ElementType, scale }];
const squirrel = (trade: string, scale: number): [string, Folk] => [`squirrel-${trade}`, { id: `squirrel-${trade}`, type: 'normal' as ElementType, scale }];
const owl = (trade: string, scale: number): [string, Folk] => [`owl-${trade}`, { id: `owl-${trade}`, type: 'normal' as ElementType, scale }];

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
  goat('herald', 1.32),
  goat('healer', 1.28),
  goat('trader', 1.34),
  goat('elder', 1.26),
  goat('baker', 1.42),
  goat('kid', 0.92),
  goat('shepherd', 1.34),
  goat('gardener', 1.28),
  goat('knight', 1.44),
  goat('chamberlain', 1.36),
  goat('warden', 1.60),
  coon('usher', 1.26),
  coon('healer', 1.24),
  coon('trader', 1.3),
  coon('elder', 1.22),
  coon('popcorn', 1.36),
  coon('kid', 0.9),
  coon('mechanic', 1.28),
  coon('sweeper', 1.26),
  coon('strongman', 1.56),
  coon('fortune', 1.3),
  coon('warden', 1.58),
  owl('lender', 1.24),
  owl('healer', 1.26),
  owl('trader', 1.3),
  owl('elder', 1.24),
  owl('tea', 1.3),
  owl('kid', 0.86),
  owl('binder', 1.28),
  owl('raker', 1.26),
  owl('watch', 1.36),
  owl('scribe', 1.3),
  owl('warden', 1.6),
  dodo('digger', 1.3),
  dodo('healer', 1.28),
  dodo('trader', 1.34),
  dodo('elder', 1.26),
  dodo('cook', 1.36),
  dodo('kid', 0.86),
  dodo('knitter', 1.28),
  dodo('post', 1.3),
  dodo('sitter', 1.34),
  dodo('watch', 1.32),
  dodo('warden', 1.64),
  squirrel('door', 1.24),
  squirrel('healer', 1.24),
  squirrel('trader', 1.3),
  squirrel('elder', 1.2),
  squirrel('roaster', 1.32),
  squirrel('kid', 0.86),
  squirrel('mapper', 1.26),
  squirrel('stairs', 1.26),
  squirrel('guard', 1.34),
  squirrel('catcher', 1.26),
  squirrel('warden', 1.58),
]);

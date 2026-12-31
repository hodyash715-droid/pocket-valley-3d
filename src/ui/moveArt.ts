import type { ElementType, MoveDefinition, MoveFx } from '../types/game';
import type { SkillCard } from '../data/skills';
import places from '../assets/icons/places.json';
import { CORE_OF, type Core } from './moveCoreNames';

/*
 * The little paintings of the attacks and skills. Every one is put together from three layers: a ground in the colour of
 * the element, a frame that shows what the skill does (a wide blast, a pull, several shots, a blow from close by, a
 * boost, ...) and in the middle the thing the skill is named after. They are painted beforehand by tools/icons (see the
 * README there); here only the right one is looked up.
 */

type Frame = 'shot' | 'blast' | 'blow' | 'pull' | 'push' | 'fan' | 'boost' | 'weaken' | 'heal' | 'always' | 'grow' | 'twin' | 'growfan' | 'royal' | 'drain' | 'stun';

const sheets = Object.values(import.meta.glob('../assets/icons/*.webp', { query: '?url', import: 'default', eager: true })) as string[];
const PLACES = places as Record<string, number>;
const SIDE = 5; // a sheet holds five rows of five

/** Which picture: element, frame, thing, and whether there is room left round it for the diamond of the tree. */
const nameOf = (type: ElementType, frame: Frame, core: Core) => `${type}/${frame}/${core}/${AIRY.has(frame) ? 0.76 : 0.97}`;
const AIRY = new Set<Frame>(['boost', 'weaken', 'heal', 'always']);

const OF_TYPE: Record<ElementType, Core> = { fire: 'flame', water: 'drop', grass: 'leaf', electric: 'bolt', rock: 'boulder', wind: 'swirl', metal: 'gear', normal: 'paw' };

function frameOfAttack(fx: MoveFx = {}, close: boolean): Frame {
  if (fx.extra?.length) return 'fan';
  if (fx.drain) return 'drain';
  if ((fx.push ?? 0) < 0) return 'pull';
  if (fx.effects?.some((e) => e.kind === 'stun')) return 'stun';
  if ((fx.radius ?? 0) > 1.9) return 'blast';
  if (close) return 'blow';
  if ((fx.push ?? 0) > 1.2) return 'push';
  return 'shot';
}

function ofMove(move: MoveDefinition): string {
  if (move.power > 0) return nameOf(move.type, frameOfAttack(move.fx, move.category === 'physical'), CORE_OF[move.id] ?? OF_TYPE[move.type]);
  const effect = move.fx?.effects?.[0];
  const mine = effect ? effect.on === 'self' : move.vfx === 'buff';
  return nameOf(move.type, effect?.kind === 'mend' ? 'heal' : mine ? 'boost' : 'weaken', CORE_OF[move.id] ?? (effect ? OF_EFFECT[effect.kind] : mine ? 'shield' : 'eye'));
}

const OF_EFFECT: Record<string, Core> = { power: 'sword', guard: 'shield', speed: 'wing', thorns: 'burr', mend: 'heart', burn: 'flame', poison: 'drop', mark: 'target', stun: 'bolt' };

function ofPassive(card: SkillCard): Core {
  const a = card.always ?? {};
  if (card.pure) return 'crystal';
  if (a.dodge) return 'wing';
  if (a.auraGuard) return 'shield';
  if (a.phoenix) return 'sunrise';
  if (a.regen) return 'heart';
  if (a.share) return 'hands';
  if (a.burst) return 'star';
  if (a.prey) return 'target';
  if (a.reach) return 'arrow';
  if (a.auraPower) return 'crown';
  return 'sword';
}

/** The name of the picture of a move, of a signature move, and of a card in the tree of a creature of element `own`. */
export const moveArtName = (move: MoveDefinition) => ofMove(move);
export const signatureArtName = (type: ElementType) => nameOf(type, 'royal', OF_TYPE[type]);
export function cardArtName(card: SkillCard, own: ElementType): string {
  if (card.move) return ofMove(card.move);
  const type = card.element ?? own;
  if (card.kind === 'signature') return nameOf(type, 'royal', CORE_OF[card.id] ?? OF_TYPE[type]);
  if (card.kind === 'upgrade') {
    const more = card.root?.extra?.length ?? 0;
    return nameOf(type, !more ? 'grow' : more > 2 ? 'growfan' : 'twin', CORE_OF[card.id] ?? OF_TYPE[type]);
  }
  return nameOf(type, 'always', CORE_OF[card.id] ?? ofPassive(card));
}

/** Shows a picture in an element: one square out of its sheet. */
export function showArt(node: HTMLElement, name: string) {
  if (node.dataset.art === name) return;
  node.dataset.art = name;
  node.classList.add('move-art');
  node.classList.toggle('is-airy', name.endsWith('/0.76'));
  const at = PLACES[name] ?? PLACES[`${name.split('/')[0]}/shot/${OF_TYPE[name.split('/')[0] as ElementType]}/0.97`] ?? 0;
  const cell = at % (SIDE * SIDE);
  node.style.backgroundImage = `url("${sheets[Math.floor(at / (SIDE * SIDE))]}")`;
  node.style.setProperty('--col', String(cell % SIDE));
  node.style.setProperty('--row', String(Math.floor(cell / SIDE)));
}
const picture = (name: string) => {
  const node = document.createElement('span');
  showArt(node, name);
  return node;
};
export const moveArt = (move: MoveDefinition) => picture(moveArtName(move));
export const cardArt = (card: SkillCard, own: ElementType) => picture(cardArtName(card, own));

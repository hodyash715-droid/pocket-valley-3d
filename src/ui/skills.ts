import { getEvolutionFamily, getSpecies } from '../data/creatures';
import type { SkillCard, SkillKind } from '../data/skills';
import { TYPE_COLORS, TYPE_LABELS, getTypeEffectiveness } from '../data/typesChart';
import { getLang, t } from '../i18n';
import { SKILL_ROWS, SKILL_SLOTS, elementsOf, formIndex, openPicks, pickIndex, skillMoves, treeOf, type SkillRow } from '../systems/skills';
import type { CreatureInstance, EffectKind, ElementType, MoveDefinition, TrainerStyle } from '../types/game';
import { creaturePortrait } from '../assets/portraits';
import { createTypePillsRow, el } from './helpers';
import { paintScenery, paintTree, spotOf, type Growth } from './skillArt';
import '../styles/skills.css';

export interface SkillPick {
  tier: number;
  row: SkillRow;
  id: string;
}

// --- Little pictures: the same on the cards and over the heads in a battle ---
const DRAWN: Record<EffectKind | 'star' | 'claw' | 'up' | 'down', string> = {
  power: '<path d="M12.8 1.5 15 1l-.5 2.200-7 7-1.700-1.700zM4.300 8.300l3.400 3.400-1 1-1-.9-2 2.200a1.100 1.100 0 0 1-1.700-1.700l2.200-2-.9-1z"/>',
  guard: '<path d="M8 1l5.500 2v4.500c0 3.500-2.300 6-5.500 7.500-3.200-1.500-5.500-4-5.500-7.500V3z"/>',
  speed: '<path d="M1.500 3 8 8l-6.500 5zM8 3l6.500 5L8 13z"/>',
  thorns: '<path d="M8 .8l1.700 4 4-1.700-1.600 4 3.100 2-3.500.9.6 4.200L8 11.800l-4.300 2.400.6-4.200-3.500-.9 3.100-2-1.600-4 4 1.700z"/>',
  mend: '<path d="M8 14C3 10.500 1 8 1 5.300 1 3 2.700 1.700 4.500 1.700c1.500 0 2.700.8 3.500 2.200.8-1.400 2-2.200 3.500-2.200C13.300 1.700 15 3 15 5.300 15 8 13 10.500 8 14z"/>',
  burn: '<path d="M8.500.8c.6 2.600 4.500 4.500 4.500 8.700A5 5 0 0 1 8 15a5 5 0 0 1-5-5.300c0-2 1-3.300 2-4.400.2 1.200.7 1.900 1.500 2.300C6.200 5 6.900 2.700 8.500.8z"/>',
  poison: '<path d="M8 1c2.500 3.500 4.800 6 4.800 9A4.800 4.800 0 0 1 8 15a4.800 4.800 0 0 1-4.800-5C3.200 7 5.500 4.500 8 1z"/>',
  mark: '<path fill-rule="evenodd" d="M8 1a7 7 0 1 1 0 14A7 7 0 0 1 8 1zm0 2.300a4.700 4.700 0 1 0 0 9.400 4.700 4.700 0 0 0 0-9.400zM8 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"/>',
  stun: '<path d="M9.500.8 3 9h4l-1 6.200L13 6.500H8.700z"/>',
  star: '<path d="M8 1l2.200 4.600 5 .7-3.600 3.500.9 5L8 12.400 3.500 14.800l.9-5L.8 6.300l5-.7z"/>',
  claw: '<path d="M2 2c3 2 5 6 5.500 12C4 11 2 7 2 2zm5-1c3 3 4 7 4 13C8.500 10 7 6 7 1zm5 1c2 3 2.500 6 2 10-1.500-3-2-6-2-10z"/>',
  down: '<path d="M8 15l6-6h-3.500V6h-5v3H2zM5.500 1.500h5V4h-5z"/>',
  up: '<path d="M8 1l6 6h-3.500v3h-5V7H2zM5.500 11.500h5V14h-5z"/>',
};
export function skillIcon(kind: keyof typeof DRAWN): HTMLSpanElement {
  const node = el('span', 'skill-icon');
  node.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${DRAWN[kind]}</svg>`;
  return node;
}

/** How a trainer's team fights: the little sign beside its name. */
const STYLE_SIGNS: Record<TrainerStyle, { icon: keyof typeof DRAWN; word: string }> = {
  attacker: { icon: 'power', word: 'Attacking team' },
  defender: { icon: 'guard', word: 'Protecting team' },
  weakener: { icon: 'down', word: 'Weakening team' },
  healer: { icon: 'mend', word: 'Healing team' },
};
export function styleSign(style: TrainerStyle, atOnce?: number): HTMLSpanElement {
  const sign = el('span', 'style-sign');
  sign.dataset.style = style;
  const { icon, word } = STYLE_SIGNS[style];
  sign.append(skillIcon(icon), el('b', '', word));
  if (atOnce) sign.append(el('em', '', `${atOnce} at once`));
  return sign;
}

const KIND_WORDS: Record<SkillKind, string> = {
  attack: 'New attack',
  upgrade: 'Upgrade',
  boost: 'Boost',
  weaken: 'Weakens the foe',
  heal: 'Healing',
  always: 'Always on',
  signature: 'Signature move',
};
const ROW_WORDS: Record<SkillRow, string> = { attack: 'Attack', strategy: 'Strategy' };

function pictureOf(card: SkillCard): keyof typeof DRAWN {
  if (card.kind === 'attack') return 'claw';
  if (card.kind === 'upgrade') return 'up';
  if (card.kind === 'signature') return 'star';
  const effect = card.move?.fx?.effects?.[0];
  if (effect) return effect.kind;
  const a = card.always ?? {};
  if (a.dodge) return 'speed';
  if (a.auraGuard) return 'guard';
  if (a.phoenix || a.regen || a.share) return 'mend';
  if (a.burst) return 'star';
  if (a.prey) return 'mark';
  return 'power';
}

function colorOf(card: SkillCard, mon: CreatureInstance): string {
  return TYPE_COLORS[card.element ?? card.move?.type ?? getSpecies(mon.speciesId).type];
}

/** Two elements can share a weakness; that is worth knowing before the choice. */
function worstOf(first: ElementType, second: ElementType): ElementType | undefined {
  return (Object.keys(TYPE_LABELS) as ElementType[]).find((type) => getTypeEffectiveness(type, first, second) >= 4);
}

export interface SkillPanel {
  element: HTMLElement;
  /** True when the key was meant for the panel. */
  key(e: KeyboardEvent): boolean;
}

interface Scene {
  panel: HTMLElement;
  /** What a card says, on the plaque under the tree. */
  read(card: { name: string; description: string; kind?: SkillKind; element?: ElementType }): void;
  say(text: string): void;
  /** Draws the tree again; `picked` answers which card is taken in a row, `open` whether the row can be chosen now. */
  grow(picked: (tier: number, row: SkillRow) => string | null | undefined, open: (tier: number, row: SkillRow) => boolean): void;
  button(text: string, cls: string, act: () => void): HTMLButtonElement;
  top: HTMLElement;
  strip: HTMLElement;
}

/** The full-screen page: the creature sits in the trunk, attack grows to one side and strategy to the other. */
function createScene(mon: CreatureInstance, title: string, tap: (tier: number, row: SkillRow, card: SkillCard) => void): Scene {
  const species = getSpecies(mon.speciesId);
  const family = getEvolutionFamily(species.id);
  const tree = treeOf(mon.speciesId)!;
  const form = formIndex(species.id);
  const now = elementsOf(mon);
  const rtl = getLang() === 'he';
  const panel = el('section', 'skill-panel');
  panel.style.setProperty('--own', TYPE_COLORS[species.type]);

  const top = el('header', 'skill-head');
  const words = el('div', 'skill-head-text');
  words.append(el('strong', '', title), createTypePillsRow(now.type, now.second));
  top.append(words);

  const stage = el('div', 'skill-stage');
  const art = el('div', 'skill-art');
  const crest = el('div', 'skill-crest');
  const face = creaturePortrait(species.id);
  if (face) {
    const img = document.createElement('img');
    img.src = face;
    img.alt = '';
    img.draggable = false;
    crest.append(img);
  }
  stage.append(art, crest);
  for (const row of SKILL_ROWS) {
    const name = el('b', 'skill-side', ROW_WORDS[row]);
    name.style.left = `${spotOf(0, row, 1, rtl).side > 0 ? 56.5 : 43.5}%`;
    stage.append(name);
  }

  const nodes = new Map<string, HTMLButtonElement>();
  tree.tiers.forEach((tier, i) => {
    for (const row of SKILL_ROWS) {
      const mark = el('span', 'skill-tier');
      mark.style.left = `${spotOf(i, row, 0, rtl).x / 10}%`;
      if (i < form) mark.textContent = ['I', 'II', 'III', 'IV'][i];
      else mark.textContent = t(`Lv ${family[i].evolveLevel}`);
      stage.append(mark);
      tier[row].forEach((card, k) => {
        const at = spotOf(i, row, k, rtl);
        const b = el('button', `skill-node is-${row}`);
        b.type = 'button';
        b.style.left = `${at.x / 10}%`;
        b.style.top = `${at.y / 4.2}%`;
        b.style.setProperty('--element', colorOf(card, mon));
        const medal = el('span', 'skill-medal');
        medal.append(skillIcon(pictureOf(card)));
        b.append(medal, el('strong', '', card.name));
        b.onclick = () => tap(i, row, card);
        b.onpointerenter = (e) => { if (e.pointerType === 'mouse') read(card); };
        b.onfocus = () => read(card);
        nodes.set(card.id, b);
        stage.append(b);
      });
    }
  });

  const plaque = el('div', 'skill-plaque');
  const buttons = el('div', 'skill-buttons');
  const strip = el('div', 'skill-strip');
  const foot = el('footer', 'skill-foot');
  foot.append(plaque, buttons);
  const far = el('div', 'skill-far');
  far.innerHTML = paintScenery();
  panel.append(far, top, stage, strip, foot);

  const read: Scene['read'] = (card) => {
    const line = el('div', 'skill-plaque-name');
    line.append(el('strong', '', card.name));
    if (card.kind) line.append(el('small', '', KIND_WORDS[card.kind]));
    const text = el('p', '', card.description);
    const danger = card.element && card.kind && worstOf(species.type, card.element);
    if (danger) text.append(' ', el('em', '', `Careful: ${TYPE_LABELS[danger]} hits it four times as hard.`));
    plaque.replaceChildren(line, text);
  };

  return {
    panel, top, strip, read,
    say(text) { plaque.replaceChildren(el('p', 'is-hint', text)); },
    grow(picked, open) {
      const growth: Growth[] = [];
      tree.tiers.forEach((tier, i) => {
        for (const row of SKILL_ROWS) {
          const taken = picked(i, row);
          const at = tier[row].findIndex((c) => c.id === taken);
          growth.push({ tier: i, row, picked: at, reached: i < form, color: at >= 0 ? colorOf(tier[row][at], mon) : '' });
          for (const card of tier[row]) {
            const node = nodes.get(card.id)!;
            node.classList.toggle('is-picked', card.id === taken);
            node.classList.toggle('is-open', open(i, row));
            node.classList.toggle('is-passed', at >= 0 && card.id !== taken && !open(i, row));
            node.classList.toggle('is-locked', i >= form);
            node.setAttribute('aria-pressed', String(card.id === taken));
          }
        }
      });
      art.innerHTML = paintTree(growth, rtl);
    },
    button(text, cls, act) {
      const b = el('button', `skill-btn ${cls}`, text);
      b.type = 'button';
      b.onclick = act;
      buttons.append(b);
      return b;
    },
  };
}

/** The choice after an evolution: every open group of three on the tree is lit. Hands over nothing for "later". */
export function createSkillChooser(mon: CreatureInstance, done: (picks: SkillPick[]) => void): SkillPanel {
  const open = openPicks(mon);
  const tree = treeOf(mon.speciesId)!;
  const chosen = new Map<string, string>();
  const slot = (tier: number, row: SkillRow) => `${tier}-${row}`;
  const isOpen = (tier: number, row: SkillRow) => open.some((o) => o.tier === tier && o.row === row);
  let over = false;
  const finish = (picks: SkillPick[]) => {
    if (over) return;
    over = true;
    done(picks);
  };
  const choose = (tier: number, row: SkillRow, card: SkillCard) => {
    if (isOpen(tier, row)) chosen.set(slot(tier, row), card.id);
    draw();
    scene.read(card);
  };
  const learn = () => {
    if (chosen.size === open.length) finish(open.map((o) => ({ ...o, id: chosen.get(slot(o.tier, o.row))! })));
  };
  const scene = createScene(mon, `Choose skills for ${mon.nickname ?? getSpecies(mon.speciesId).name}`, choose);
  scene.button('Later', 'is-quiet', () => finish([]));
  scene.button('Choose for me', '', () => {
    for (const o of open) {
      const cards = tree.tiers[o.tier][o.row];
      chosen.set(slot(o.tier, o.row), cards[Math.floor(Math.random() * cards.length)].id);
    }
    draw();
  });
  const main = scene.button('Learn these skills', 'is-main', learn);
  function draw() {
    main.disabled = chosen.size < open.length;
    scene.grow((tier, row) => chosen.get(slot(tier, row)) ?? mon.skills?.picks[pickIndex(tier, row)], isOpen);
  }
  draw();
  scene.say('Pick one skill from every lit group of three.');

  return {
    element: scene.panel,
    key(e) {
      const digit = /^Digit([1-6])$/.exec(e.code);
      if (digit) {
        // 1 to 3 attack, 4 to 6 strategy, in the first evolution that still misses that pick
        const n = Number(digit[1]) - 1;
        const row = SKILL_ROWS[Math.floor(n / 3)];
        const mine = open.filter((o) => o.row === row);
        const at = mine.find((o) => !chosen.has(slot(o.tier, row))) ?? mine[mine.length - 1];
        if (at) choose(at.tier, row, tree.tiers[at.tier][row][n % 3]);
        return true;
      }
      if (e.code === 'Enter' || e.code === 'Space') { learn(); return true; }
      if (e.code === 'Escape') { finish([]); return true; }
      return false;
    },
  };
}

export interface SkillBookActions {
  back(): void;
  choose(): void;
  swap(outId: string, inId: string): void;
  /** Null while there is no potion, or nothing to give back. */
  reset: (() => void) | null;
  potions: number;
}

/** Everything one creature can do: the grown tree, its four battle skills and what rests. */
export function createSkillBook(mon: CreatureInstance, act: SkillBookActions): SkillPanel {
  const waiting = openPicks(mon).length;
  const scene = createScene(mon, `Skills of ${mon.nickname ?? getSpecies(mon.speciesId).name}`, (_tier, _row, card) => scene.read(card));
  scene.grow((tier, row) => mon.skills?.picks[pickIndex(tier, row)], () => false);
  scene.say('Tap a skill to read what it does.');

  const back = el('button', 'skill-btn is-quiet', 'Back');
  back.type = 'button';
  back.onclick = act.back;
  scene.top.append(back);

  const moves = skillMoves(mon);
  const resting = moves.slice(SKILL_SLOTS);
  let taking: string | null = null;
  const group = (name: string, list: MoveDefinition[], tap: (move: MoveDefinition) => void) => {
    const box = el('div', 'skill-moves');
    box.append(el('b', '', name));
    for (const move of list) {
      const b = el('button', 'skill-move');
      b.type = 'button';
      b.style.setProperty('--element', TYPE_COLORS[move.type]);
      b.dataset.move = move.id;
      b.append(el('strong', '', move.name));
      b.onclick = () => tap(move);
      box.append(b);
    }
    scene.strip.append(box);
    return box;
  };
  if (moves.length) {
    const inUse = group('In battle', moves.slice(0, SKILL_SLOTS), (move) => {
      if (taking) act.swap(move.id, taking);
      else scene.read(move);
    });
    if (resting.length) {
      const rest = group('Resting', resting, (move) => {
        taking = taking === move.id ? null : move.id;
        rest.querySelectorAll<HTMLElement>('.skill-move').forEach((n) => n.classList.toggle('is-picked', n.dataset.move === taking));
        inUse.classList.toggle('is-asking', !!taking);
        if (taking) scene.say('Now tap the battle skill that should rest instead.');
        else scene.read(move);
      });
    }
  }

  let sure = false;
  const reset = scene.button(`Fresh Start Potion ×${act.potions}`, '', () => {
    if (sure) return act.reset?.();
    sure = true;
    reset.textContent = t('Forget all skills? Tap again');
    reset.classList.add('is-sure');
  });
  reset.disabled = !act.reset;
  if (waiting) scene.button(`Choose skills (${waiting})`, 'is-main', act.choose);

  return {
    element: scene.panel,
    key(e) {
      if (e.code !== 'Escape') return false;
      act.back();
      return true;
    },
  };
}

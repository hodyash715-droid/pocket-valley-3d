import { getEvolutionFamily, getSpecies } from '../data/creatures';
import type { SkillCard, SkillKind } from '../data/skills';
import { TYPE_COLORS, TYPE_LABELS, getTypeEffectiveness } from '../data/typesChart';
import { t } from '../i18n';
import { SKILL_ROWS, SKILL_SLOTS, elementsOf, formIndex, openPicks, pickIndex, skillMoves, treeOf, type SkillRow } from '../systems/skills';
import type { CreatureInstance, EffectKind, ElementType, MoveDefinition } from '../types/game';
import { createSpeciesMedallion, createTypePill, createTypePillsRow, el } from './helpers';
import '../styles/skills.css';

export interface SkillPick {
  tier: number;
  row: SkillRow;
  id: string;
}

// --- Little pictures: the same on the cards and over the heads in a battle ---
const DRAWN: Record<EffectKind | 'star' | 'claw' | 'up', string> = {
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
  up: '<path d="M8 1l6 6h-3.500v3h-5V7H2zM5.500 11.500h5V14h-5z"/>',
};
export function skillIcon(kind: keyof typeof DRAWN): HTMLSpanElement {
  const node = el('span', 'skill-icon');
  node.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${DRAWN[kind]}</svg>`;
  return node;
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

function cardFace(card: SkillCard, mon: CreatureInstance, small = false): HTMLButtonElement {
  const b = el('button', `skill-card${small ? ' is-small' : ''}`);
  b.type = 'button';
  b.style.setProperty('--element', colorOf(card, mon));
  const text = el('span', 'skill-card-text');
  text.append(el('strong', '', card.name));
  if (!small) {
    const kind = el('small', '', KIND_WORDS[card.kind]);
    text.append(kind);
  }
  const head = el('span', 'skill-card-head');
  head.append(skillIcon(pictureOf(card)), text);
  if (card.element) head.append(createTypePill(card.element));
  b.append(head);
  if (small) b.title = t(card.description);
  else {
    b.append(el('span', 'skill-card-about', card.description));
    const danger = card.element && worstOf(getSpecies(mon.speciesId).type, card.element);
    if (danger) b.append(el('span', 'skill-card-danger', `Careful: ${TYPE_LABELS[danger]} hits it four times as hard.`));
  }
  return b;
}

export interface SkillPanel {
  element: HTMLElement;
  /** True when the key was meant for the panel. */
  key(e: KeyboardEvent): boolean;
}

/** The choice after an evolution, one evolution at a time. Hands over nothing when the player wants to decide later. */
export function createSkillChooser(mon: CreatureInstance, done: (picks: SkillPick[]) => void): SkillPanel {
  const open = openPicks(mon);
  const tiers = [...new Set(open.map((o) => o.tier))];
  const chosen = new Map<string, string>();
  const slot = (tier: number, row: SkillRow) => `${tier}-${row}`;
  const rowsOf = (tier: number) => SKILL_ROWS.filter((row) => open.some((o) => o.tier === tier && o.row === row));
  const full = (tier: number) => rowsOf(tier).every((row) => chosen.has(slot(tier, row)));
  let at = 0;
  let over = false;
  const panel = el('section', 'skill-panel');

  const finish = (picks: SkillPick[]) => {
    if (over) return;
    over = true;
    done(picks);
  };
  const next = () => {
    if (!full(tiers[at])) return;
    const left = tiers.findIndex((tier) => !full(tier));
    if (left >= 0) at = left;
    else return finish(open.map((o) => ({ ...o, id: chosen.get(slot(o.tier, o.row))! })));
    draw();
  };
  const choose = (row: SkillRow, id: string) => {
    chosen.set(slot(tiers[at], row), id);
    draw();
  };
  const cardsOf = (row: SkillRow) => treeOf(mon.speciesId)!.tiers[tiers[at]][row];

  function draw() {
    const tier = tiers[at];
    const species = getSpecies(mon.speciesId);
    const form = getEvolutionFamily(species.id)[tier + 1];
    const head = el('header', 'skill-head');
    const words = el('div', 'skill-head-text');
    words.append(
      el('small', '', `Evolution ${tier + 1} · ${form.name}`),
      el('strong', '', `Choose skills for ${mon.nickname ?? species.name}`)
    );
    head.append(createSpeciesMedallion(species), words);
    if (tiers.length > 1) {
      const dots = el('div', 'skill-dots');
      tiers.forEach((which, i) => {
        const dot = el('button', `${i === at ? 'is-here' : ''} ${full(which) ? 'is-full' : ''}`.trim(), String(which + 1));
        dot.type = 'button';
        dot.setAttribute('aria-label', t(`Evolution ${which + 1}`));
        dot.onclick = () => { at = i; draw(); };
        dots.append(dot);
      });
      head.append(dots);
    }
    const body = el('div', 'skill-rows');
    for (const row of rowsOf(tier)) {
      const line = el('div', 'skill-row');
      line.append(el('b', 'skill-row-name', ROW_WORDS[row]));
      const cards = el('div', 'skill-cards');
      cardsOf(row).forEach((card) => {
        const b = cardFace(card, mon);
        const picked = chosen.get(slot(tier, row)) === card.id;
        b.classList.toggle('is-picked', picked);
        b.setAttribute('aria-pressed', String(picked));
        b.onclick = () => choose(row, card.id);
        cards.append(b);
      });
      line.append(cards);
      body.append(line);
    }
    const foot = el('footer', 'skill-foot');
    const button = (text: string, cls: string, act: () => void) => {
      const b = el('button', `skill-btn ${cls}`, text);
      b.type = 'button';
      b.onclick = act;
      foot.append(b);
      return b;
    };
    button('Later', 'is-quiet', () => finish([]));
    button('Choose for me', '', () => {
      for (const o of open) {
        const cards = treeOf(mon.speciesId)!.tiers[o.tier][o.row];
        chosen.set(slot(o.tier, o.row), cards[Math.floor(Math.random() * cards.length)].id);
      }
      draw();
    });
    const last = tiers.every((which) => which === tier || full(which));
    button(last ? 'Learn these skills' : 'Next evolution', 'is-main', next).disabled = !full(tier);
    panel.replaceChildren(head, body, foot);
  }
  draw();

  return {
    element: panel,
    key(e) {
      const digit = /^Digit([1-6])$/.exec(e.code);
      if (digit) {
        const n = Number(digit[1]) - 1;
        const row = SKILL_ROWS[Math.floor(n / 3)];
        if (rowsOf(tiers[at]).includes(row)) choose(row, cardsOf(row)[n % 3].id);
        return true;
      }
      if (e.code === 'Enter' || e.code === 'Space') { next(); return true; }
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

/** Everything one creature can do: its buttons, what waits, and the whole tree. */
export function createSkillBook(mon: CreatureInstance, act: SkillBookActions): SkillPanel {
  const species = getSpecies(mon.speciesId);
  const tree = treeOf(mon.speciesId)!;
  const family = getEvolutionFamily(species.id);
  const now = elementsOf(mon);
  const waiting = openPicks(mon).length;
  const panel = el('section', 'skill-panel is-book');

  const head = el('header', 'skill-head');
  const words = el('div', 'skill-head-text');
  words.append(el('strong', '', `Skills of ${mon.nickname ?? species.name}`), createTypePillsRow(now.type, now.second));
  const back = el('button', 'skill-btn is-quiet', 'Back');
  back.type = 'button';
  back.onclick = act.back;
  head.append(createSpeciesMedallion(species), words, back);

  const body = el('div', 'skill-rows');
  const about = el('p', 'skill-about', 'Tap a skill to read what it does.');
  const read = (name: string, description: string) => {
    about.textContent = `${t(name)}: ${t(description)}`;
  };

  const moves = skillMoves(mon);
  const inUse = moves.slice(0, SKILL_SLOTS);
  const resting = moves.slice(SKILL_SLOTS);
  let taking: string | null = null;
  const chip = (move: MoveDefinition) => {
    const b = el('button', 'skill-move');
    b.type = 'button';
    b.style.setProperty('--element', TYPE_COLORS[move.type]);
    b.dataset.move = move.id;
    b.append(el('strong', '', move.name));
    return b;
  };
  if (moves.length) {
    const line = el('div', 'skill-row');
    line.append(el('b', 'skill-row-name', 'In battle'));
    const row = el('div', 'skill-moves');
    for (const move of inUse) {
      const b = chip(move);
      b.onclick = () => {
        if (taking) act.swap(move.id, taking);
        else read(move.name, move.description);
      };
      row.append(b);
    }
    line.append(row);
    body.append(line);
    if (resting.length) {
      const rest = el('div', 'skill-row');
      rest.append(el('b', 'skill-row-name', 'Resting'));
      const list = el('div', 'skill-moves');
      for (const move of resting) {
        const b = chip(move);
        b.onclick = () => {
          taking = taking === move.id ? null : move.id;
          list.querySelectorAll('.skill-move').forEach((n) => n.classList.toggle('is-picked', (n as HTMLElement).dataset.move === taking));
          row.classList.toggle('is-asking', !!taking);
          if (taking) about.textContent = t('Now tap the battle skill that should rest instead.');
          else read(move.name, move.description);
        };
        list.append(b);
      }
      rest.append(list);
      body.append(rest);
    }
  }

  tree.tiers.forEach((tier, i) => {
    const form = family[i + 1];
    const reached = i < formIndex(species.id);
    const line = el('div', `skill-row is-tier${reached ? '' : ' is-locked'}`);
    const label = el('b', 'skill-row-name', `Evolution ${i + 1}`);
    if (!reached) label.append(el('small', '', `Lv ${family[i].evolveLevel}`));
    else label.append(el('small', '', form.name));
    const cards = el('div', 'skill-cards is-six');
    for (const row of SKILL_ROWS) {
      const picked = mon.skills?.picks[pickIndex(i, row)];
      for (const card of tier[row]) {
        const b = cardFace(card, mon, true);
        b.classList.toggle('is-picked', picked === card.id);
        b.classList.toggle('is-passed', !!picked && picked !== card.id);
        b.onclick = () => read(card.name, card.description);
        cards.append(b);
      }
    }
    line.append(label, cards);
    body.append(line);
  });

  const foot = el('footer', 'skill-foot');
  const reset = el('button', 'skill-btn', `Fresh Start Potion ×${act.potions}`);
  reset.type = 'button';
  reset.disabled = !act.reset;
  let sure = false;
  reset.onclick = () => {
    if (sure) return act.reset?.();
    sure = true;
    reset.textContent = t('Forget all skills? Tap again');
    reset.classList.add('is-sure');
  };
  foot.append(reset);
  if (waiting) {
    const choose = el('button', 'skill-btn is-main', `Choose skills (${waiting})`);
    choose.type = 'button';
    choose.onclick = act.choose;
    foot.append(choose);
  }
  panel.append(head, body, about, foot);

  return {
    element: panel,
    key(e) {
      if (e.code !== 'Escape') return false;
      act.back();
      return true;
    },
  };
}


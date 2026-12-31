import creatures from './he/creatures.json';
import items from './he/items.json';
import moves from './he/moves.json';
import people from './he/people.json';
import quests from './he/quests.json';
import skills from './he/skills.json';
import talks from './he/talks.json';
import ui from './he/ui.json';
import zones from './he/zones.json';

/*
 * The game is written in English and shown in English or Hebrew.
 *
 * Nothing in the data or the rules knows about languages: the English text is the key, and it is
 * translated at the moment it reaches the screen (`el()` in ui/helpers.ts, `label()` in the battle
 * HUD, dialogue, toasts). Texts with changing parts have a pattern in ui.json, "{0} fainted!",
 * and the parts are translated on their own. A text without Hebrew is shown in English.
 *
 * New region or people? `node tools/i18n/dump.mjs` prints what has no Hebrew yet, npm test checks it.
 */

export type Lang = 'en' | 'he';

const KEY = 'pocket-valley-language';
const dict = new Map<string, string>();
const anyCase = new Map<string, string>();
interface Pattern {
  match: RegExp;
  /** Which part each group holds, in the order they stand in the English text. */
  parts: number[];
  out: string;
  weight: number;
}
const patterns: Pattern[] = [];

for (const file of [creatures, moves, zones, items, people, quests, skills, talks, ui] as Record<string, string>[]) {
  for (const [en, he] of Object.entries(file)) {
    if (/\{\d\}/.test(en)) {
      const parts: number[] = [];
      const source = en
        .split(/(\{\d\})/)
        .map((bit) => {
          const hole = /^\{(\d)\}$/.exec(bit);
          if (!hole) return bit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          parts.push(Number(hole[1]));
          return '(.+?)';
        })
        .join('');
      patterns.push({ match: new RegExp(`^${source}$`, 's'), parts, out: he, weight: en.replace(/\{\d\}/g, '').length });
    } else {
      dict.set(en, he);
      if (!anyCase.has(en.toLowerCase())) anyCase.set(en.toLowerCase(), he);
    }
  }
}
patterns.sort((a, b) => b.weight - a.weight); // the most particular wording first

const LATIN = /[A-Za-z]/;
/** Key names and the like, which stay as they are inside a Hebrew sentence. */
const KEYS = /\[(?:[A-Z]|Esc|ESC)\]/g;

const known = new Map<string, string | null>();

function toHebrew(text: string): string | null {
  if (!LATIN.test(text)) return text;
  const kept = known.get(text);
  if (kept !== undefined) return kept;
  let he = dict.get(text) ?? anyCase.get(text.toLowerCase()) ?? null;
  for (let i = 0; he === null && i < patterns.length; i++) {
    const p = patterns[i];
    const m = p.match.exec(text);
    if (!m) continue;
    const said: string[] = [];
    // a pattern counts only when every part of it has Hebrew too: no half-translated lines
    if (p.parts.every((n, j) => {
      const part = toHebrew(m[j + 1]);
      if (part === null) return false;
      said[n] = part;
      return true;
    })) he = p.out.replace(/\{(\d)\}/g, (_, n: string) => said[Number(n)]);
  }
  if (known.size > 3000) known.clear();
  known.set(text, he);
  return he;
}

function firstLanguage(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'he' || saved === 'en') return saved;
  } catch {
    /* storage is blocked: go by the device */
  }
  const device = typeof navigator === 'undefined' ? '' : (navigator.language ?? '');
  return /^(he|iw)\b/i.test(device) ? 'he' : 'en';
}

let lang: Lang = typeof document === 'undefined' ? 'en' : firstLanguage();

function dressPage(): void {
  if (typeof document === 'undefined' || !document.body) return;
  document.documentElement.lang = lang;
  document.body.classList.toggle('lang-he', lang === 'he');
}
dressPage();

export function getLang(): Lang {
  return lang;
}

export function setLang(next: Lang): void {
  lang = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* it holds until the game is closed */
  }
  dressPage();
}

/** English texts that reached the screen without Hebrew (only watched while building the game). */
export const missing = new Set<string>();

/** The text in the player's language. */
export function t(text: string): string {
  if (lang === 'en') return text;
  const he = toHebrew(text);
  if (he === null && import.meta.env?.DEV && LATIN.test(text.replace(KEYS, ''))) missing.add(text);
  return he ?? text;
}

export function hasHebrew(text: string): boolean {
  return toHebrew(text) !== null;
}

import { PEOPLE } from '../models/people/cast';
import { WORLD_LAYOUT } from '../data/worldLayout';
import { getLang, t } from '../i18n';

/*
 * People say their lines out loud, with the voices the device itself has (Web Speech). A device
 * without a voice for the chosen language simply stays quiet, and the voice button is not shown.
 */

const KEY = 'pocket-valley-voices';
const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

let on = true;
try {
  on = localStorage.getItem(KEY) !== 'off';
} catch {
  /* storage is blocked: voices stay on */
}

const listeners = new Set<() => void>();
synth?.addEventListener?.('voiceschanged', () => listeners.forEach((f) => f()));

/** Android still writes Hebrew the old way ("iw"), and with an underscore. */
const langOf = (v: SpeechSynthesisVoice): string => v.lang.toLowerCase().replace('_', '-').replace(/^iw/, 'he').slice(0, 2);

function voicesNow(): SpeechSynthesisVoice[] {
  return synth ? synth.getVoices().filter((v) => langOf(v) === getLang()) : [];
}

export function canSpeak(): boolean {
  return voicesNow().length > 0;
}

export function voicesOn(): boolean {
  return on;
}

export function setVoicesOn(value: boolean): void {
  on = value;
  if (!on) hush();
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* it holds until the game is closed */
  }
}

/** Devices load their voices a moment after the page. */
export function onVoicesChanged(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

export function hush(): void {
  synth?.cancel();
}

/** Everybody keeps a voice of their own: a man's or a woman's, a little higher or lower by name, children high. */
function toneOf(speaker: string | null): { female: boolean | null; pitch: number } {
  if (!speaker) return { female: null, pitch: 1 };
  const npc = WORLD_LAYOUT.npcs.find((n) => n.name === speaker);
  const sheet = npc && PEOPLE[npc.id];
  if (!sheet) return { female: null, pitch: 1 };
  let sum = 0;
  for (const c of speaker) sum = (sum * 31 + c.charCodeAt(0)) % 997;
  const own = (sum / 997 - 0.5) * 0.3;
  const child = (sheet.scale ?? 1) < 0.9;
  return { female: sheet.sex === 'f', pitch: (child ? 1.6 : sheet.sex === 'f' ? 1.2 : 0.85) + own };
}

const WOMEN = /female|hila|carmit|zira|samantha|aria|jenny|susan|hazel|karen|victoria/i;
const MEN = /\bmale|asaf|avri|david|mark|guy|daniel|george|alex|fred/i;

export function speak(speaker: string | null, line: string): void {
  hush();
  if (!on || !synth || line.startsWith('(')) return;
  const voices = voicesNow();
  if (!voices.length) return;
  const { female, pitch } = toneOf(speaker);
  const fitting = female === null ? undefined : voices.find((v) => (female ? WOMEN : MEN).test(v.name));
  const said = new SpeechSynthesisUtterance(t(line).replace(/[~•·"]/g, ' ').replace(/\.{3,}/g, ', '));
  said.voice = fitting ?? voices.find((v) => v.default) ?? voices[0];
  said.lang = said.voice.lang;
  said.pitch = Math.max(0.5, Math.min(2, pitch));
  said.rate = 1;
  synth.speak(said);
}

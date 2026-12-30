import { WORLD_LAYOUT } from '../data/worldLayout';
import { REALISTIC } from '../rendering/quality';

/**
 * Rendered portraits (see CREDITS.md for the models they were rendered from).
 * Creatures are keyed by species id, people by NPC id; `player` is the hero.
 */
const creatureFiles = import.meta.glob('./portraits/creatures/*.webp', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const peopleFiles = import.meta.glob('./portraits/people/*.webp', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** Portraits of the realistic people, for computers with the realistic picture (made by people-tools/portraits.mjs). */
const realisticFiles: Record<string, string> =
  REALISTIC && (import.meta.env.MODE === 'app' || import.meta.env.DEV)
    ? (import.meta.glob('./people/portraits/hd-*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>)
    : {};

function byStem(files: Record<string, string>): Map<string, string> {
  const out = new Map<string, string>();
  for (const [path, url] of Object.entries(files)) {
    const stem = path.slice(path.lastIndexOf('/') + 1).replace(/\.webp$/, '');
    out.set(stem, url);
  }
  return out;
}

const creatures = byStem(creatureFiles);
const people = byStem(peopleFiles);
for (const [stem, url] of byStem(realisticFiles)) people.set(stem.replace(/^hd-/, ''), url);

const peopleByName = new Map<string, string>();
for (const npc of WORLD_LAYOUT.npcs) {
  const url = people.get(npc.id) ?? creatures.get(npc.folk ?? npc.id);
  if (url && !peopleByName.has(npc.name)) peopleByName.set(npc.name, url);
}
const legend = creatures.get('nimbuluma');
if (legend) peopleByName.set('Nimbuluma', legend);

export function creaturePortrait(speciesId: string): string | null {
  return creatures.get(speciesId) ?? null;
}

export function playerPortrait(): string | null {
  return people.get('player') ?? null;
}

/** Portrait for whoever is speaking in a dialogue box, matched by display name. */
export function speakerPortrait(speaker: string | null | undefined): string | null {
  if (!speaker) return null;
  return peopleByName.get(speaker.trim()) ?? null;
}

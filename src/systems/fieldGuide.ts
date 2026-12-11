import { CREATURE_LIST, STARTER_IDS } from '../data/creatures';
import { CUP_ROUND_TITLES, cupOpponent, cupRound } from '../data/cup';
import { getZoneById, WORLD_LAYOUT } from '../data/worldLayout';
import type { GameState, GrassPatchDefinition } from '../types/game';

const rare = [
  ...STARTER_IDS.map(speciesId => ({ speciesId, minLevel: 5, maxLevel: 7, weight: 20 })),
];

export function encountersFor(patch: GrassPatchDefinition, hasBadge: boolean) {
  return hasBadge && patch.zone === 'sunlit-forest' ? [...patch.encounters, ...rare] : patch.encounters;
}

export function habitat(id: string): string {
  const parent = CREATURE_LIST.find(sp => sp.evolvesTo === id);
  if (parent) return `Raise ${parent.name} to level ${parent.evolveLevel}.`;
  if (id === 'nimbuluma') return 'The guardian of the valley. Legends say it waits above Cloud Summit.';
  if (rare.some(entry => entry.speciesId === id)) {
    return 'Search the tall grass in Sunlit Forest after earning the Stone Crest.';
  }
  const zones = WORLD_LAYOUT.grassPatches.filter(p => p.encounters.some(e => e.speciesId === id))
    .map(p => getZoneById(p.zone).name);
  return 'Tall grass in ' + [...new Set(zones)].join(' or ') + '.';
}

export function objective(state: GameState) {
  const npc = (id: string) => WORLD_LAYOUT.npcs.find(n => n.id === id);
  if (!state.starterChosen) return { label: 'Choose a partner', place: 'Dr. Maren’s Lab', point: WORLD_LAYOUT.starterOrbs[1] };
  if (!state.badges.includes('Stone Crest')) return { label: 'Earn the Stone Crest', place: 'Stonecrest Hall', point: npc('leader-brockton') };
  if (!state.badges.includes('Tide Crest')) return { label: 'Earn the Tide Crest', place: 'Tidewater Town', point: npc('warden-nilo') };
  if (!state.badges.includes('Ember Crest')) return { label: 'Earn the Ember Crest', place: 'Ember Hall', point: npc('warden-sol') };
  if (!state.defeatedTrainers.includes('kai-summit')) return { label: 'Meet Kai', place: 'Cloud Summit', point: npc('kai-summit') };
  if (!state.storyComplete) return { label: 'Visit the shrine', place: 'Cloud Summit', point: npc('cloud-shrine') };
  if (!state.cupWins) {
    const round = cupRound(state.defeatedTrainers);
    return { label: round === 0 ? "Enter the Champions' Cup" : `Champions' Cup: ${CUP_ROUND_TITLES[round].toLowerCase()}`, place: 'Crown Arena', point: cupOpponent(round) };
  }
  if (CREATURE_LIST.every(sp => state.caughtSpecies.includes(sp.id))) {
    return { label: 'Valley Champion', place: 'Field Guide complete!', point: undefined };
  }
  const missing = CREATURE_LIST.filter(sp => !state.caughtSpecies.includes(sp.id));
  const patch = WORLD_LAYOUT.grassPatches.find(p => encountersFor(p, true).some(e => missing.some(sp => sp.id === e.speciesId)));
  return patch
    ? { label: 'Find new species', place: getZoneById(patch.zone).name, point: patch }
    : { label: 'Evolve partners', place: 'Check the Field Guide [X]', point: undefined };
}

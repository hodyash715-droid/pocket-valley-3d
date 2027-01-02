import { CARAVAN_HOME, CARAVAN_OUT, isInDesert } from '../data/desert';
import { BOAT_HOME, BOAT_OUT, isInIsles } from '../data/isles';
import { isInJungle, PATH_HOME, PATH_OUT } from '../data/jungle';
import { isInVale, RAIL_HOME, RAIL_OUT } from '../data/clockwork';
import { isInVolcano, TUBE_HOME, TUBE_OUT } from '../data/volcano';
import { isInHollow, LIFT_HOME, LIFT_OUT } from '../data/hollow';
import { isInCastles, STAIR_HOME, STAIR_OUT } from '../data/castles';
import { isInPark, MIRROR_HOME, MIRROR_OUT } from '../data/park';
import { BOOK_HOME, BOOK_OUT, isInLibrary } from '../data/library';
import { isInCrown, isInTree, STAIR_DOWN, STAIR_UP, STUMP_HOME, STUMP_OUT } from '../data/tree';
import { isInDale, SHELL_HOME, SHELL_OUT } from '../data/dale';
import { desertOpen, frostveilOpen, islesOpen, jungleOpen, valeOpen, volcanoOpen, hollowOpen, castlesOpen, parkOpen, libraryOpen, daleOpen, treeOpen, isRematchJourney, journeyOf, journeyProgress, JOURNEY_TRAINER_IDS } from './journey';
import { CREATURE_LIST, getEvolutionFamily, getFormAtLevel, getSpecies, isPartnerFamily, isRareFamily } from '../data/creatures';
import { CUP_ROUND_TITLES, cupOpponent, cupRound } from '../data/cup';
import { getZoneById, WORLD_LAYOUT } from '../data/worldLayout';
import type { GameState, GrassPatchDefinition, ZoneId } from '../types/game';

/** The optional fourth crest, won at Stormspire Hall north of Sunlit Forest. */
export const STORM_CREST = 'Storm Crest';
/** Every crest in the valley: three on the story's road, the fourth one optional. */
export const CREST_COUNT = 16;
export const FROST_CREST = 'Frost Crest';
/** Won in the Hall of the Sun, in the desert the caravan from Crossroads Town goes to. */
export const SUN_CREST = 'Sun Crest';
/** Won in the Hall of Pearls, under the Coral Isles. */
export const PEARL_CREST = 'Pearl Crest';
/** Won in Heartwood Hall, in the jungle. */
export const JADE_CREST = 'Jade Crest';
/** Won in the Hall of Hours, under the great clock of Tickerby. */
export const BRASS_CREST = 'Brass Crest';
/** Won in the Hall of the Crater, on Mount Mumble. */
export const CRATER_CREST = 'Crater Crest';
/** Won in the Hall of the Ring, deep under the valley. */
export const TRUFFLE_CREST = 'Truffle Crest';
/** Won in the Hall of Four Winds, above the clouds. */
export const FEATHER_CREST = 'Feather Crest';
/** Won in the ring of the Big Top, in the old park on the moor. */
export const CAROUSEL_CREST = 'Carousel Crest';
/** Won on the Open Page, in the big library of the owls. */
export const QUILL_CREST = 'Quill Crest';
/** Won in the Big Step, before the Great Pour in the valley of the dinosaurs. */
export const FOSSIL_CREST = 'Fossil Crest';
/** Won in the Topmost Nest, in the crown of the First Tree. */
export const ACORN_CREST = 'Acorn Crest';

/** What the sky is doing over a patch of grass right now. */
export interface WildSky {
  night?: boolean;
  /** Rain is falling here. */
  wet?: boolean;
}

/** Families that sleep through the day: far more common after dark. */
const NOCTURNAL_ROOTS = ['hushlet', 'flapkin', 'wispflame', 'cinderpup', 'hexlet', 'blinkjel', 'glidgit'];

export function isNocturnal(speciesId: string): boolean {
  return NOCTURNAL_ROOTS.includes(getEvolutionFamily(speciesId)[0].id);
}

/** A night creature that wanders into grass where none lives by day. */
const NIGHT_VISITOR: Partial<Record<ZoneId, string>> = {
  'route-1': 'hushlet',
  'sunlit-forest': 'flapkin',
  'lakeshore-trail': 'wispflame',
  'cloud-summit': 'wispflame',
  'starfall-plateau': 'flapkin',
  'mistfen-marsh': 'wispflame',
};

/** `own`: the player's first partner. Its family is never met in the wild when it is one of the four from the table. */
export function encountersFor(patch: GrassPatchDefinition, sky?: WildSky, own?: string | null) {
  const mine = own && isPartnerFamily(own) ? getEvolutionFamily(own)[0].id : null;
  const base = mine ? patch.encounters.filter(e => getEvolutionFamily(e.speciesId)[0].id !== mine) : patch.encounters;
  if (!sky?.night && !sky?.wet) return base;
  const list = base.map(e => {
    let weight = e.weight;
    if (sky.night) weight *= isNocturnal(e.speciesId) ? 3 : 0.75;
    if (sky.wet && getSpecies(e.speciesId).type === 'water') weight *= 2;
    return { ...e, weight };
  });
  // the rare ones stay exactly as rare by night and in the rain
  const others = (of: typeof base) => of.reduce((sum, e) => sum + (isRareFamily(e.speciesId) ? 0 : e.weight), 0);
  const share = others(list) / others(base);
  list.forEach((e, i) => { if (isRareFamily(e.speciesId)) e.weight = base[i].weight * share; });
  const visitor = NIGHT_VISITOR[patch.zone];
  if (sky.night && visitor && !patch.encounters.some(e => isNocturnal(e.speciesId))) {
    const minLevel = Math.min(...patch.encounters.map(e => e.minLevel));
    const maxLevel = Math.max(minLevel, Math.round(patch.encounters.reduce((sum, e) => sum + e.maxLevel, 0) / patch.encounters.length));
    const total = list.reduce((sum, e) => sum + e.weight, 0);
    list.push({ speciesId: getFormAtLevel(visitor, minLevel), minLevel, maxLevel, weight: total * 0.22 });
  }
  return list;
}

/** Where to look for a creature. `badges`: before the door to the First Tree is open, nobody says where the rare ones live. */
export function habitat(id: string, badges: readonly string[] = []): string {
  const parent = CREATURE_LIST.find(sp => sp.evolvesTo === id);
  if (parent) return `Raise ${parent.name} to level ${parent.evolveLevel}.`;
  if (id === 'nimbuluma') return 'The guardian of the valley. Legends say it waits above Cloud Summit.';
  const zones = WORLD_LAYOUT.grassPatches.filter(p => p.encounters.some(e => e.speciesId === id))
    .map(p => getZoneById(p.zone).name);
  if (isRareFamily(id)) {
    if (isPartnerFamily(id) && treeOpen({ badges: [...badges] })) return `One of the four from Dr. Maren's table. In the wild hardly anybody has ever seen one: the First Tree, ${zones[0]}.`;
    return treeOpen({ badges: [...badges] })
      ? `One of the rare ones. In the wild it lives only in the First Tree: ${zones[0]}.`
      : 'One of the rare ones. Nobody knows where they come from. Dr. Maren only smiles.';
  }
  const night = isNocturnal(id) ? ' Comes out far more often at night.' : '';
  if (!zones.length && night) return 'Wanders into tall grass after dark.';
  return 'Tall grass in ' + [...new Set(zones)].join(' or ') + '.' + night;
}

export function objective(state: GameState) {
  const npc = (id: string) => WORLD_LAYOUT.npcs.find(n => n.id === id);
  if (!state.starterChosen) return { label: 'Choose a partner', place: 'Dr. Maren’s Lab', point: WORLD_LAYOUT.starterOrbs[1] };
  if (!state.badges.includes('Stone Crest')) return { label: 'Earn the Stone Crest', place: 'Stonecrest Hall', point: npc('leader-brockton') };
  if (!state.badges.includes('Tide Crest')) return { label: 'Earn the Tide Crest', place: 'Tidewater Town', point: npc('warden-nilo') };
  if (!state.badges.includes('Ember Crest')) return { label: 'Earn the Ember Crest', place: 'Ember Hall', point: npc('warden-sol') };
  const desert = () => (isInDesert(state.playerPos.x)
    ? { label: 'Earn the Sun Crest', place: 'Hall of the Sun', point: npc('warden-azhar') }
    : { label: 'Ride to Sunwell Oasis', place: 'Caravaner Nima, Crossroads', point: npc(CARAVAN_OUT) });
  const isles = () => (isInIsles(state.playerPos.x)
    ? { label: 'Earn the Pearl Crest', place: 'Hall of Pearls', point: npc('warden-marisol') }
    : { label: 'Sail to the Coral Isles', place: 'Skipper Lani, Tidewater', point: npc(BOAT_OUT) });
  const jungle = () => (isInJungle(state.playerPos.z)
    ? { label: 'Earn the Jade Crest', place: 'Heartwood Hall', point: npc('warden-kapok') }
    : { label: 'Walk to the Emerald Deep', place: 'Pathfinder Wren, Sunlit Forest', point: npc(PATH_OUT) });
  const vale = () => (isInVale(state.playerPos.z)
    ? { label: 'Earn the Brass Crest', place: 'Hall of Hours', point: npc('warden-horatia') }
    : { label: 'Take the train to Tickerby', place: 'Engine Driver Dot, Meadow Trail', point: npc(RAIL_OUT) });
  const volcano = () => (isInVolcano(state.playerPos.z)
    ? { label: 'Earn the Crater Crest', place: 'Hall of the Crater', point: npc('warden-brann') }
    : { label: 'Walk to the village on the volcano', place: 'Tunnel Guide Bruna, Ember Pass', point: npc(TUBE_OUT) });
  const hollow = () => (isInHollow(state.playerPos.z)
    ? { label: 'Earn the Truffle Crest', place: 'Hall of the Ring', point: npc('warden-barnaby') }
    : { label: 'Ride the bucket down to the moles', place: 'Digger Dibble, Willowbrook', point: npc(LIFT_OUT) });
  const castles = () => (isInCastles(state.playerPos.z)
    ? { label: 'Earn the Feather Crest', place: 'Hall of Four Winds', point: npc('warden-capriola') }
    : { label: 'Climb to the castle above the clouds', place: 'Herald Pim, Cloud Summit', point: npc(STAIR_OUT) });
  const park = () => (isInPark(state.playerPos.z)
    ? { label: 'Earn the Carousel Crest', place: 'The Big Top', point: npc('warden-ottoline') }
    : { label: 'Step through the crooked mirror', place: 'Usher Smudge, Mistfen Marsh', point: npc(MIRROR_OUT) });
  const library = () => (isInLibrary(state.playerPos.z)
    ? { label: 'Earn the Quill Crest', place: 'The Open Page', point: npc('warden-prudence') }
    : { label: 'Walk into the very big book', place: 'Lending Owl Tuffet, Lakeshore Trail', point: npc(BOOK_OUT) });
  const dale = () => (isInDale(state.playerPos.z)
    ? { label: 'Earn the Fossil Crest', place: 'The Big Step', point: npc('warden-dodora') }
    : { label: 'Go round and round in the stone shell', place: 'Bone Finder Scoop, Starfall Plateau', point: npc(SHELL_OUT) });
  const tree = () => (isInCrown(state.playerPos.z)
    ? { label: 'Earn the Acorn Crest', place: 'The Topmost Nest', point: npc('warden-maple') }
    : isInTree(state.playerPos.z)
      ? { label: 'Climb the Winding Stair', place: 'Stair Keeper Twig, the Foot of the Tree', point: npc(STAIR_UP) }
      : { label: 'Go through the little door in the stump', place: 'Doorkeeper Burr, Willowbrook', point: npc(STUMP_OUT) });
  if (isInTree(state.playerPos.z) && !state.badges.includes(ACORN_CREST)) return tree();
  if (isInCrown(state.playerPos.z)) return { label: 'Return to the valley', place: 'Stair Keeper Twig, the Golden Crown', point: npc(STAIR_DOWN) };
  if (isInTree(state.playerPos.z)) return { label: 'Return to the valley', place: 'Doorkeeper Burr, Acornwick', point: npc(STUMP_HOME) };
  if (isInDale(state.playerPos.z) && !state.badges.includes(FOSSIL_CREST)) return dale();
  if (isInDale(state.playerPos.z)) return { label: 'Return to the valley', place: 'Bone Finder Scoop, Stillhere', point: npc(SHELL_HOME) };
  if (isInLibrary(state.playerPos.z) && !state.badges.includes(QUILL_CREST)) return library();
  if (isInLibrary(state.playerPos.z)) return { label: 'Return to the valley', place: 'Lending Owl Tuffet, Hushwick', point: npc(BOOK_HOME) };
  if (isInPark(state.playerPos.z) && !state.badges.includes(CAROUSEL_CREST)) return park();
  if (isInPark(state.playerPos.z)) return { label: 'Return to the valley', place: 'Usher Smudge, Stubtown', point: npc(MIRROR_HOME) };
  if (isInCastles(state.playerPos.z) && !state.badges.includes(FEATHER_CREST)) return castles();
  if (isInCastles(state.playerPos.z)) return { label: 'Return to the valley', place: 'Herald Pim, Feathergate', point: npc(STAIR_HOME) };
  if (isInHollow(state.playerPos.z) && !state.badges.includes(TRUFFLE_CREST)) return hollow();
  if (isInHollow(state.playerPos.z)) return { label: 'Return to the valley', place: 'Digger Dibble, Diggleby', point: npc(LIFT_HOME) };
  if (isInVolcano(state.playerPos.z) && !state.badges.includes(CRATER_CREST)) return volcano();
  if (isInVolcano(state.playerPos.z)) return { label: 'Return to the valley', place: 'Tunnel Guide Bruna, Scoria', point: npc(TUBE_HOME) };
  if (isInVale(state.playerPos.z) && !state.badges.includes(BRASS_CREST)) return vale();
  if (isInVale(state.playerPos.z)) return { label: 'Return to the valley', place: 'Engine Driver Dot, Tickerby', point: npc(RAIL_HOME) };
  if (isInJungle(state.playerPos.z) && !state.badges.includes(JADE_CREST)) return jungle();
  if (isInJungle(state.playerPos.z)) return { label: 'Return to the valley', place: 'Pathfinder Wren, Lianaford', point: npc(PATH_HOME) };
  if (isInIsles(state.playerPos.x) && !state.badges.includes(PEARL_CREST)) return isles();
  if (isInIsles(state.playerPos.x)) return { label: 'Return to the valley', place: 'Skipper Lani, Coralhaven', point: npc(BOAT_HOME) };
  // whoever is in the desert is shown the way there, whenever they came
  if (isInDesert(state.playerPos.x) && !state.badges.includes(SUN_CREST)) return desert();
  if (isInDesert(state.playerPos.x)) return { label: 'Return to the valley', place: 'Caravaner Nima, Sunwell', point: npc(CARAVAN_HOME) };
  if (desertOpen(state) && isRematchJourney(state) && !state.badges.includes(SUN_CREST)) return desert();
  if (islesOpen(state) && isRematchJourney(state) && !state.badges.includes(PEARL_CREST)) return isles();
  if (jungleOpen(state) && isRematchJourney(state) && !state.badges.includes(JADE_CREST)) return jungle();
  if (valeOpen(state) && isRematchJourney(state) && !state.badges.includes(BRASS_CREST)) return vale();
  if (volcanoOpen(state) && isRematchJourney(state) && !state.badges.includes(CRATER_CREST)) return volcano();
  if (hollowOpen(state) && isRematchJourney(state) && !state.badges.includes(TRUFFLE_CREST)) return hollow();
  if (castlesOpen(state) && isRematchJourney(state) && !state.badges.includes(FEATHER_CREST)) return castles();
  if (parkOpen(state) && isRematchJourney(state) && !state.badges.includes(CAROUSEL_CREST)) return park();
  if (libraryOpen(state) && isRematchJourney(state) && !state.badges.includes(QUILL_CREST)) return library();
  if (daleOpen(state) && isRematchJourney(state) && !state.badges.includes(FOSSIL_CREST)) return dale();
  if (treeOpen(state) && isRematchJourney(state) && !state.badges.includes(ACORN_CREST)) return tree();
  if (frostveilOpen(state) && !state.badges.includes(FROST_CREST)) {
    const onIsle = state.playerPos.z > 300;
    return onIsle
      ? { label: 'Earn the Frost Crest', place: 'Frostveil Hall', point: npc('warden-isolde') }
      : { label: 'Sail to Frostveil Isle', place: 'Captain Merrow, Tidewater', point: npc('frost-captain') };
  }
  if (state.storyComplete && isRematchJourney(state)) {
    const next = JOURNEY_TRAINER_IDS.map(id => npc(id)).find(n => n && !state.defeatedTrainers.includes(n.id));
    if (next) {
      const { beaten, total } = journeyProgress(state);
      return { label: `Journey ${journeyOf(state)}: rematches ${beaten}/${total}`, place: `${next.name}, ${getZoneById(next.zone).name}`, point: next };
    }
  }
  if (!state.defeatedTrainers.includes('kai-summit')) return { label: 'Meet Kai', place: 'Cloud Summit', point: npc('kai-summit') };
  if (!state.storyComplete) return { label: 'Visit the shrine', place: 'Cloud Summit', point: npc('cloud-shrine') };
  if (!state.badges.includes(STORM_CREST) && !state.cupWins && cupRound(state.defeatedTrainers) === 0) {
    return { label: 'Earn the Storm Crest', place: 'Stormspire Hall', point: npc('warden-vesna') };
  }
  if (!state.badges.includes(SUN_CREST) && !state.cupWins && cupRound(state.defeatedTrainers) === 0) return desert();
  if (islesOpen(state) && !state.badges.includes(PEARL_CREST) && !state.cupWins && cupRound(state.defeatedTrainers) === 0) return isles();
  if (jungleOpen(state) && !state.badges.includes(JADE_CREST) && !state.cupWins && cupRound(state.defeatedTrainers) === 0) return jungle();
  if (valeOpen(state) && !state.badges.includes(BRASS_CREST) && !state.cupWins && cupRound(state.defeatedTrainers) === 0) return vale();
  if (volcanoOpen(state) && !state.badges.includes(CRATER_CREST) && !state.cupWins && cupRound(state.defeatedTrainers) === 0) return volcano();
  if (hollowOpen(state) && !state.badges.includes(TRUFFLE_CREST) && !state.cupWins && cupRound(state.defeatedTrainers) === 0) return hollow();
  if (castlesOpen(state) && !state.badges.includes(FEATHER_CREST) && !state.cupWins && cupRound(state.defeatedTrainers) === 0) return castles();
  if (parkOpen(state) && !state.badges.includes(CAROUSEL_CREST) && !state.cupWins && cupRound(state.defeatedTrainers) === 0) return park();
  if (libraryOpen(state) && !state.badges.includes(QUILL_CREST) && !state.cupWins && cupRound(state.defeatedTrainers) === 0) return library();
  if (daleOpen(state) && !state.badges.includes(FOSSIL_CREST) && !state.cupWins && cupRound(state.defeatedTrainers) === 0) return dale();
  if (treeOpen(state) && !state.badges.includes(ACORN_CREST) && !state.cupWins && cupRound(state.defeatedTrainers) === 0) return tree();
  if (!state.cupWins) {
    const round = cupRound(state.defeatedTrainers);
    return { label: round === 0 ? "Enter the Champions' Cup" : `Champions' Cup: ${CUP_ROUND_TITLES[round].toLowerCase()}`, place: 'Crown Arena', point: cupOpponent(round) };
  }
  // Cup winners too: the newest region has a door in Willowbrook that they have never seen
  if (treeOpen(state) && !state.badges.includes(ACORN_CREST)) return tree();
  if (CREATURE_LIST.every(sp => state.caughtSpecies.includes(sp.id))) {
    return { label: 'Valley Champion', place: 'Field Guide complete!', point: undefined };
  }
  const missing = CREATURE_LIST.filter(sp => !state.caughtSpecies.includes(sp.id));
  const patch = WORLD_LAYOUT.grassPatches.find(p => (treeOpen(state) || !isInTree(p.z)) && encountersFor(p, undefined, state.starterSpeciesId).some(e => missing.some(sp => sp.id === e.speciesId)));
  return patch
    ? { label: 'Find new species', place: getZoneById(patch.zone).name, point: patch }
    : { label: 'Evolve partners', place: 'Check the Field Guide [X]', point: undefined };
}

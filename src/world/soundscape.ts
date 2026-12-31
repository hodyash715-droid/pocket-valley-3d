import { WORLD_LAYOUT, getZoneAt } from '../data/worldLayout';
import type { ZoneId } from '../types/game';
import { HALL, ROADS, inland } from './isle/land';
import { DESERT, isInDesert } from '../data/desert';
import { isInIsles, ISLES, ISLES_DECKS, isUnderground } from '../data/isles';
import { islesInland } from './isles/land';
import { FURNACE, isInVale, VALE } from '../data/clockwork';
import { isInJungle, JUNGLE_FALLS } from '../data/jungle';
import { HOT_POOLS, isInVolcano, VOLCANO } from '../data/volcano';
import { isInHollow, SOUP_POT } from '../data/hollow';
import { CLOUD_JETTY, isInCastles, KING_FOUNTAIN } from '../data/castles';
import { onGravel, onMarble } from './castles/land';
import { isInPark } from '../data/park';
import { onBoards, onSawdust, onStreet } from './park/land';
import { isInLibrary } from '../data/library';
import { onEarth, onPage, onRibbon, onRuler } from './library/land';
import { GREAT_POUR, isInDale } from '../data/dale';
import { isInCrown, isInTree, LAKE, ROOT_FALLS, TREE_PATCHES } from '../data/tree';
import { layAt as daleLay, onBridge as onTail, onEarth as onDaleEarth, waterAt as daleWater } from './dale/land';
import { layAt as treeLay, onDeck, onEarth as onTreeEarth, waterAt as treeWater } from './tree/land';
import { onPlanks, onRoad as onClay, onStone as onPaving, toLake } from './hollow/land';
import { onBridge as onLavaBridge, onRoad as onAshRoad, onStone as onBasalt, toLava } from './volcano/land';
import { canalAt, onBridge as onValeBridge, onRoad as onValeRoad, onStone } from './clockwork/land';
import { onBridge, onHewn, onRoad, ravineAt } from './jungle/land';

/**
 * Computers: what there is to hear in a place. Which ground lies under a foot, how far the next water and the
 * next fire are, what sings there by day and by night. audio/worldSound.ts turns it into sound.
 */

export type Ground = 'grass' | 'path' | 'stone' | 'wood' | 'snow' | 'grit' | 'mud';

/** Something that sounds from one spot: how far it is, and where. */
export interface Heard {
  away: number;
  x: number;
  z: number;
}

/** 0 to 1: how much of each kind lives in a place. */
export interface Voices {
  /** Birds of the open country, and of the deep wood. */
  birds: number;
  wood: number;
  gulls: number;
  crickets: number;
  frogs: number;
  owls: number;
}

export interface Soundscape {
  voices: Voices;
  lake: Heard;
  sea: Heard;
  fountain: Heard;
  /** The mill wheel on the lake. */
  mill: Heard;
  fire: Heard;
}

/** The walked paths, noted down as they are laid (environment.ts, regions.ts). */
const paths: { line: readonly { x: number; z: number }[]; half: number }[] = [];
export function notePath(line: readonly { x: number; z: number }[], half: number): void {
  paths.push({ line, half });
}
/** The open fires, noted down as they are lit (realisticTown.ts). */
const fires: { x: number; z: number }[] = [];
export function noteFire(x: number, z: number): void {
  fires.push({ x, z });
}

/** Middle and half size. */
type Box = readonly [x: number, z: number, w: number, d: number];
const inBox = (x: number, z: number, [bx, bz, w, d]: Box): boolean => Math.abs(x - bx) <= w && Math.abs(z - bz) <= d;
const inDisc = (x: number, z: number, bx: number, bz: number, r: number): boolean => (x - bx) ** 2 + (z - bz) ** 2 <= r * r;

/** Piers, docks and the boardwalk over the marsh. */
const PLANKS: readonly Box[] = [[-8, 22.1, 2.2, 2.9], [62, -69, 1.5, 3.5], [-39, -84.6, 1.7, 18.8], [2, 360, 3.5, 10]];
/** Paved squares, halls and stairs. */
const PAVED: readonly Box[] = [[0, -55.5, 18, 10], [0, -66.5, 4.3, 2.3], [0, -82, 18.5, 13.6], [82, -137, 13, 11], [52, -113.5, 13.7, 14.2], [-39, -115, 13, 14], [HALL.x, HALL.z, 14.6, 12.6]];
const PAVED_ROUND: readonly (readonly [number, number, number])[] = [[82, -58, 10], [86, -50, 7.5], [82, -112, 8.8], [53.5, -139.5, 2.4]];
const ASH: Box = [82, -100, 22, 27];
const BOG: Box = [-39, -85, 15, 17];

function onPath(x: number, z: number): boolean {
  for (const { line, half } of paths) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i];
      const dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      if (inDisc(x, z, a.x + dx * t, a.z + dz * t, half)) return true;
    }
  }
  return false;
}

export function groundAt(x: number, z: number): Ground {
  if (PLANKS.some((b) => inBox(x, z, b))) return 'wood';
  if (PAVED.some((b) => inBox(x, z, b)) || PAVED_ROUND.some(([bx, bz, r]) => inDisc(x, z, bx, bz, r))) return 'stone';
  // feet keep the crown of the isle's roads bare: gravel shows through there
  if (isInDesert(x)) return z < -28 && Math.abs(x - DESERT.x) < 18 ? 'stone' : Math.abs(x - DESERT.x) < 2 ? 'path' : 'grit';
  if (isInIsles(x)) return isUnderground(x, z) ? 'stone' : ISLES_DECKS.some((b) => inBox(x, z, [b.x, b.z, b.w / 2, b.d / 2])) ? 'wood' : 'grit';
  if (isInJungle(z)) return onBridge(x, z) ? 'wood' : onHewn(x, z) ? 'stone' : onRoad(x, z) ? 'path' : 'grass';
  if (isInVale(z)) return onValeBridge(x, z) ? (Math.abs(x) > 5 ? 'wood' : 'stone') : onStone(x, z) || onValeRoad(x, z) ? 'stone' : 'grass';
  if (isInVolcano(z)) return onLavaBridge(x, z) || onBasalt(x, z) ? 'stone' : onAshRoad(x, z) || z < VOLCANO.z - 32 ? 'grit' : 'grass';
  if (isInHollow(z)) return onPlanks(x, z) ? 'wood' : onPaving(x, z) ? 'stone' : onClay(x, z) ? 'path' : 'grass';
  if (isInCastles(z)) return inBox(x, z, [CLOUD_JETTY.x, CLOUD_JETTY.z, CLOUD_JETTY.w / 2, CLOUD_JETTY.d / 2]) ? 'wood' : onMarble(x, z) ? 'stone' : onGravel(x, z) ? 'grit' : 'grass';
  if (isInPark(z)) return onBoards(x, z) ? 'wood' : onSawdust(x, z) ? 'grit' : onStreet(x, z) ? 'path' : 'grass';
  if (isInLibrary(z)) return onRuler(x, z) ? 'wood' : onPage(x, z) || onRibbon(x, z) ? 'path' : onEarth(x, z) ? 'path' : 'grass';
  if (isInCrown(z)) return TREE_PATCHES.some((p) => inBox(x, z, [p.x, p.z, p.w / 2, p.d / 2])) ? 'grass' : 'wood';
  if (isInTree(z)) return onDeck(x, z) ? 'wood' : treeLay(x, z).sand > 0.5 ? 'grit' : onTreeEarth(x, z) ? 'path' : 'grass';
  if (isInDale(z)) return onTail(x, z) ? 'stone' : onDaleEarth(x, z) ? 'path' : daleLay(x, z).clay > 0.5 ? 'grit' : 'grass';
  if (z > 300) return ROADS.some(([bx, bz, w, d]) => inBox(x, z, [bx, bz, w - 0.9, d - 0.9])) ? 'grit' : 'snow';
  if (inBox(x, z, ASH)) return 'grit';
  // the sandy shore round the mill's lake crunches like a path
  if (onPath(x, z) || ((x - 45) / 19) ** 2 + ((z + 72) / 9.9) ** 2 < 1) return 'path';
  return inBox(x, z, BOG) ? 'mud' : 'grass';
}

const NOTHING: Voices = { birds: 0, wood: 0, gulls: 0, crickets: 0, frogs: 0, owls: 0 };
const VOICES: Partial<Record<ZoneId, Partial<Voices>>> = {
  'starter-town': { birds: 0.85, wood: 0.15, crickets: 0.85, frogs: 0.2, owls: 0.6 },
  'route-1': { birds: 1, wood: 0.3, crickets: 1, frogs: 0.15, owls: 0.7 },
  'crossroads-town': { birds: 0.6, wood: 0.1, crickets: 0.5, owls: 0.4 },
  'sunlit-forest': { birds: 0.3, wood: 1, crickets: 0.65, owls: 1 },
  'boulder-gym': { birds: 0.35, crickets: 0.3, owls: 0.3 },
  'lakeshore-trail': { birds: 0.9, wood: 0.15, gulls: 0.25, crickets: 0.9, frogs: 0.5, owls: 0.5 },
  'tidewater-town': { birds: 0.5, gulls: 1, crickets: 0.5, frogs: 0.15, owls: 0.2 },
  'cloud-summit': { birds: 0.12 },
  'starfall-plateau': { birds: 0.3, crickets: 0.6, owls: 0.4 },
  'crown-arena': { birds: 0.1, crickets: 0.25 },
  'mistfen-marsh': { birds: 0.2, wood: 0.25, crickets: 0.45, frogs: 1, owls: 0.8 },
  'sunwell-oasis': { birds: 0.45, crickets: 0.9, frogs: 0.35, owls: 0.2 },
  'amber-dunes': { birds: 0.08, crickets: 0.55, owls: 0.25 },
  'echo-canyon': { birds: 0.25, crickets: 0.35, owls: 0.6 },
  'sun-hall': { crickets: 0.2 },
  coralhaven: { birds: 0.25, gulls: 1, crickets: 0.6, frogs: 0.1 },
  'palm-shallows': { birds: 0.5, gulls: 0.7, crickets: 0.8, frogs: 0.25, owls: 0.2 },
  'whisper-grotto': { frogs: 0.15 },
  lianaford: { birds: 0.45, wood: 0.8, crickets: 0.8, frogs: 0.7, owls: 0.5 },
  'emerald-tangle': { birds: 0.25, wood: 1, crickets: 1, frogs: 0.9, owls: 0.9 },
  'root-court': { birds: 0.2, wood: 0.7, crickets: 0.8, frogs: 0.45, owls: 0.8 },
  'heartwood-hall': { wood: 0.4, crickets: 0.5, owls: 0.5 },
  tickerby: { birds: 0.6, wood: 0.1, crickets: 0.45, owls: 0.35 },
  'cogwheel-fields': { birds: 1, wood: 0.15, crickets: 1, frogs: 0.2, owls: 0.5 },
  'old-foundry': { birds: 0.2, crickets: 0.5, owls: 0.3 },
  'hall-of-hours': { birds: 0.15, crickets: 0.25, owls: 0.4 },
  scoria: { birds: 0.3, gulls: 0.15, crickets: 0.35, owls: 0.3 },
  'painted-springs': { birds: 0.35, crickets: 0.5, frogs: 0.45, owls: 0.4 },
  'blackglass-field': { birds: 0.06, crickets: 0.2, owls: 0.5 },
  'crater-hall': {},
  diggleby: { crickets: 0.12 },
  'toadstool-wood': { crickets: 0.25, frogs: 0.2 },
  stillmere: { frogs: 0.35 },
  'ring-hall': {},
  feathergate: { birds: 0.35, gulls: 0.2, crickets: 0.15, owls: 0.2 },
  'marble-spans': { birds: 0.45, crickets: 0.4, owls: 0.35 },
  'rime-gardens': { birds: 0.12, owls: 0.4 },
  'loft-hall': { owls: 0.25 },
  stubtown: { birds: 0.35, crickets: 0.45, owls: 0.3 },
  'the-midway': { birds: 0.5, crickets: 0.7, owls: 0.3 },
  'loop-meadow': { birds: 0.6, crickets: 0.8, owls: 0.4, frogs: 0.1 },
  'big-top': { crickets: 0.35, owls: 0.4 },
  hushwick: { birds: 0.4, crickets: 0.25, owls: 0.9 },
  'redleaf-row': { birds: 0.7, crickets: 0.3, owls: 0.7 },
  'inkwell-glade': { birds: 0.7, crickets: 0.4, owls: 0.6, frogs: 0.3 },
  'open-page': { birds: 0.3, owls: 0.5 },
  stillhere: { birds: 0.6, crickets: 0.7, frogs: 0.2, owls: 0.2 },
  'fern-deep': { birds: 0.8, crickets: 0.9, frogs: 0.5, owls: 0.3 },
  'long-skeleton': { birds: 0.35, crickets: 0.5, frogs: 0.6, owls: 0.3 },
  'big-step': { birds: 0.3, crickets: 0.3, frogs: 0.4 },
  acornwick: { birds: 0.8, crickets: 0.6, owls: 0.3 },
  'tree-foot': { birds: 0.7, crickets: 0.6, frogs: 0.2, owls: 0.4 },
  rootwater: { birds: 0.5, crickets: 0.5, frogs: 0.8, owls: 0.3 },
  'warm-hollow': { birds: 0.3, crickets: 0.9 },
  'golden-crown': { birds: 1, crickets: 0.2, owls: 0.4 },
  'topmost-nest': { birds: 0.8, owls: 0.3 },
  'stormspire-hall': { frogs: 0.3, crickets: 0.15 },
};

const at = (h: Heard, x: number, z: number, px: number, pz: number, edge = 0): void => {
  h.x = x;
  h.z = z;
  h.away = Math.max(0, Math.hypot(x - px, z - pz) - edge);
};

const none = (): Heard => ({ away: 1e3, x: 0, z: 0 });
const out: Soundscape = { voices: { ...NOTHING }, lake: none(), sea: none(), fountain: none(), mill: none(), fire: none() };

/** What there is to hear for somebody who stands at x, z. The answer is reused by the next call. */
export function soundsAt(x: number, z: number): Soundscape {
  const isle = z > 300;
  const pier = isle && z < 384;
  Object.assign(out.voices, NOTHING, isle ? { gulls: pier ? 0.8 : 0.15 } : VOICES[getZoneAt(x, z).id]);
  const { lake, sea, fountain, mill, fire } = out;
  lake.away = sea.away = fire.away = 1e3;
  if (isInIsles(x)) {
    // the sea lies round every island; under the rock it is far away, and the pool murmurs
    sea.away = islesInland(x, z) + (isUnderground(x, z) ? 9 : 0);
    sea.x = x + (x < ISLES.x ? -40 : 40);
    sea.z = z + 10;
  } else if (isInJungle(z)) {
    // the river runs under the bridges, and the falls are heard from far off
    const [fx, fz] = JUNGLE_FALLS[0], river = Math.max(0, ravineAt(x, z)) + 3.5, falls = Math.max(0, Math.hypot(x - fx, z - fz) * 0.42 - 3);
    lake.away = Math.min(river, falls);
    lake.x = falls < river ? fx : x + (x > 0 ? 3 : -3);
    lake.z = falls < river ? fz : z + (Math.abs(z + 474) < Math.abs(z + 528) ? (z < -474 ? 6 : -6) : z < -528 ? 6 : -6);
  } else if (isInVale(z)) {
    // the canal with its mill, and the furnace that nobody ever put out
    lake.away = Math.max(0, canalAt(x, z)) * 1.6 + 5;
    lake.x = x - 2;
    lake.z = VALE.z + 4.2;
    fire.away = Math.max(0, Math.hypot(x - FURNACE.x + 5, z - FURNACE.z) - 1);
    fire.x = FURNACE.x - 5;
    fire.z = FURNACE.z;
  } else if (isInVolcano(z)) {
    // the lava crackles wherever it is near, and the hot springs murmur
    fire.away = toLava(x, z) * 0.8;
    fire.x = x + (z > VOLCANO.z - 60 ? 1 : x > VOLCANO.x ? 4 : -4);
    fire.z = z > VOLCANO.z - 60 ? VOLCANO.z + 3.5 : z - 4;
    for (const p of HOT_POOLS) {
      const d = Math.max(0, Math.hypot(p.x - x, p.z - z) - p.r) * 1.3 + 4;
      if (d < lake.away) { lake.x = p.x; lake.z = p.z; lake.away = d; }
    }
  } else if (isInHollow(z)) {
    // the lake hardly murmurs, and the soup of Diggleby simmers
    lake.away = toLake(x, z) + 5;
    lake.x = x * 0.6;
    lake.z = z + (z > -2060 ? -5 : 5);
    at(fire, SOUP_POT.x, SOUP_POT.z, x, z, 1);
  } else if (isInTree(z)) {
    // Rootwater laps, and its three falls are heard as far as the court; up in the crown there is only wind
    if (!isInCrown(z)) {
      lake.away = Math.max(0, treeWater(x, z)) + 3;
      lake.x = LAKE.x;
      lake.z = LAKE.z;
      for (const [fx, fz, w] of ROOT_FALLS) {
        const d = Math.max(0, (Math.hypot(fx - x, fz - z) - w / 2) * 0.42 - 3);
        if (d < lake.away) { lake.x = fx; lake.z = fz; lake.away = d; }
      }
    }
  } else if (isInDale(z)) {
    // the river runs all along the valley, and the Great Pour is heard long before it is seen
    const { x: px, z: pz, w } = GREAT_POUR, river = Math.max(0, daleWater(x, z).d) + 3, pour = Math.max(0, (Math.hypot(px - x, pz - z) - w / 2) * 0.35 - 3);
    lake.away = Math.min(river, pour);
    lake.x = pour < river ? px : x + (x < 0 ? -4 : 4);
    lake.z = pour < river ? pz : z;
  } else if (isle) {
    // the surf is all round: it comes from where the coast is nearest
    const far = Math.hypot(x, z - 410) || 1;
    sea.away = Math.max(0, pier ? Math.min(inland(x, z), 4) : inland(x, z));
    sea.x = x + (x / far) * 40;
    sea.z = pier ? z - 40 : z + ((z - 410) / far) * 40;
  } else {
    // the great lake in the south, the lake of the mill, the ponds
    at(lake, x, 21.95, x, Math.min(z, 21.95));
    const [mx, mz] = [(x - 45) / 17, (z + 72) / 8], k = 1 / Math.max(1, Math.hypot(mx, mz));
    const sx = 45 + mx * k * 17, sz = -72 + mz * k * 8, mere = Math.hypot(sx - x, sz - z);
    if (mere < lake.away) at(lake, sx, sz, x, z);
    for (const p of WORLD_LAYOUT.ponds.slice(1)) {
      // small water is quiet: it counts as farther away than it is
      const d = Math.max(0, Math.hypot(p.x - x, p.z - z) - Math.min(p.w, p.d) / 2) + 5;
      if (d < lake.away) {
        lake.x = p.x;
        lake.z = p.z;
        lake.away = d;
      }
    }
  }
  if (isInCastles(z)) at(fountain, KING_FOUNTAIN.x, KING_FOUNTAIN.z, x, z, 1.6);
  else at(fountain, 0, -56, x, z, 1.4);
  at(mill, 37.7, -69.3, x, z, 1);
  for (const f of fires) {
    const d = Math.hypot(f.x - x, f.z - z);
    if (d < fire.away) at(fire, f.x, f.z, x, z);
  }
  return out;
}

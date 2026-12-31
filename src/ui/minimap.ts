import { WORLD_LAYOUT } from '../data/worldLayout';
import type { GameState, ZoneId } from '../types/game';
import { hexNumToCss } from './helpers';
import { DESERT, isInDesert } from '../data/desert';
import { GROTTO_POOL, ISLES, ISLES_DECKS, isInIsles } from '../data/isles';
import { JUNGLE, JUNGLE_BRIDGES, JUNGLE_LAND, JUNGLE_RAVINES, isInJungle } from '../data/jungle';
import { ARMILLARY, CLOCK_TOWER, isInVale, RAILS_Z, VALE, VALE_BRIDGES, VALE_CANAL, VALE_LAND } from '../data/clockwork';
import { CRATER, GLASS_POOL, HOT_POOLS, isInVolcano, LAVA_RIVER, VOLCANO, VOLCANO_BRIDGES, VOLCANO_LAND } from '../data/volcano';
import { CASTLES, CASTLES_LAND, CLOUD_JETTY, FROZEN_FOUNTAIN, GREAT_TOWERS, HEDGES, isInCastles, KING_FOUNTAIN, MARBLE_SPANS, WALL_TOWERS, WIND_HARP, WIND_ROSE } from '../data/castles';
import { BIG_TENT, BIG_WHEEL, CAROUSEL, CHAIR_SWING, isInPark, PARK, PARK_LAND, PARK_STALLS, PARK_WAGONS, RING as SHOW_RING, TEACUPS } from '../data/park';
import { BOARDWALKS, TOWN_STREETS } from '../world/park/land';
import { ARMCHAIR, HUSH_TREE, INK_BOTTLE, INK_LAKE, isInLibrary, LIBRARY, LIBRARY_LAND, OPEN_BOOK, OWL_HOUSES, RULER } from '../data/library';
import { EARTH, RIBBON, ribbonX, ROUND, SHELF_BOOKS } from '../world/library/land';
import { ACORN_HOUSES, CROWN, CROWN_LAND, DECKS, GREAT_MAP, HOLLOW_CACTI, isInCrown, isInTree, LAKE, ROOT_FALLS, ROOTS, STEM, TOP_NEST, TREE, TREE_LAND, TRUNK } from '../data/tree';
import { EARTH as TREE_EARTH, PATH as TREE_PATH, pathX as treePathX, ROUND as MAP_ROUND } from '../world/tree/land';
import { BIG_EGG, DALE, DALE_LAND, EGG_HOUSES, FOOTPRINT, GREAT_POUR, isInDale, SKELETON, TAR, TREE_FERNS } from '../data/dale';
import { EARTH as DALE_EARTH, PATH, pathX, RIVER_LINE, ROUND as NEST_ROUND } from '../world/dale/land';
import { TRACK } from '../world/park/coaster';
import { HOLLOW, HOLLOW_BRIDGES, HOLLOW_LAND, isInHollow, OLD_UMBRELLA, RING, STILLMERE } from '../data/hollow';
import { objective } from '../systems/fieldGuide';

const ZONE_FILLS: Record<ZoneId, string> = {
  'starter-town': '#94d47e',
  'route-1': '#82c570',
  'crossroads-town': '#ddd5be',
  'sunlit-forest': '#589c56',
  'boulder-gym': '#b6a892',
  'lakeshore-trail': '#8fd0a0',
  'tidewater-town': '#cfe3e8',
  'ember-pass': '#b08a74',
  'ember-hall': '#9c6b58',
  'cloud-summit': '#dfe7f2',
  'starfall-plateau': '#b9d6cf',
  'crown-arena': '#e6cf9a',
  'mistfen-marsh': '#7d9a7a',
  'stormspire-hall': '#9aa3c4',
  'frostveil-harbor': '#dfe9ef',
  'frostveil-wilds': '#c9dde6',
  'frostveil-hall': '#a9c7de',
  'sunwell-oasis': '#ecd3a0',
  'amber-dunes': '#e2b774',
  'echo-canyon': '#c47c50',
  'sun-hall': '#d9a35f',
  'coralhaven': '#f1dfae',
  'palm-shallows': '#e6dda0',
  'whisper-grotto': '#7d86a8',
  'pearl-hall': '#9a8fbe',
  'lianaford': '#a8b86a',
  'emerald-tangle': '#5fa352',
  'root-court': '#a9a68c',
  'heartwood-hall': '#93a083',
  'tickerby': '#dcc9a2',
  'cogwheel-fields': '#dcb95c',
  'old-foundry': '#a3938b',
  'hall-of-hours': '#8f93b0',
  'scoria': '#8d8782',
  'painted-springs': '#d9cfae',
  'blackglass-field': '#5a5a68',
  'crater-hall': '#7a5c52',
  'diggleby': '#b08a62',
  'toadstool-wood': '#5b8a76',
  'stillmere': '#6a7f86',
  'ring-hall': '#8a6f8f',
  'feathergate': '#d9cba6',
  'marble-spans': '#8fb86a',
  'rime-gardens': '#a9c7cf',
  'loft-hall': '#cfc8bd',
  'stubtown': '#d8b888',
  'the-midway': '#7fae58',
  'loop-meadow': '#93a95e',
  'big-top': '#d9b27a',
  'hushwick': '#c98a55',
  'redleaf-row': '#c2682f',
  'inkwell-glade': '#b98a3c',
  'open-page': '#e6d6b0',
  'stillhere': '#8fae5e',
  'fern-deep': '#5f9348',
  'long-skeleton': '#c9bd92',
  'big-step': '#a9966c',
  'acornwick': '#9cc062',
  'tree-foot': '#8fb858',
  'rootwater': '#7db47a',
  'warm-hollow': '#ead09a',
  'golden-crown': '#a97c48',
  'topmost-nest': '#c79a54',
};

export interface MinimapRenderer {
  render(
    playerX: number,
    playerZ: number,
    playerFacing: number,
    state: GameState | null
  ): void;
  dispose(): void;
}

export function createMinimapRenderer(canvas: HTMLCanvasElement): MinimapRenderer {
  const ctx = canvas.getContext('2d');
  // Frostveil Isle lies far across the sea: the map switches to it while the player is there
  const ISLAND_BOUNDS = { minX: -46, maxX: 46, minZ: 362, maxZ: 458 };
  const DESERT_BOUNDS = { minX: DESERT.x - 50, maxX: DESERT.x + 56, minZ: -68, maxZ: 52 };
  const ISLES_BOUNDS = { minX: ISLES.x - 52, maxX: ISLES.x + 54, minZ: -98, maxZ: 60 };
  const JUNGLE_BOUNDS = { minX: JUNGLE.x - 58, maxX: JUNGLE.x + 54, minZ: JUNGLE.z - 100, maxZ: JUNGLE.z + 62 };
  const VALE_BOUNDS = { minX: VALE.x - 56, maxX: VALE.x + 56, minZ: VALE.z - 118, maxZ: VALE.z + 62 };
  let onIsland = false;
  const VOLCANO_BOUNDS = { minX: VOLCANO.x - 58, maxX: VOLCANO.x + 58, minZ: VOLCANO.z - 126, maxZ: VOLCANO.z + 54 };
  const HOLLOW_BOUNDS = { minX: HOLLOW.x - 58, maxX: HOLLOW.x + 58, minZ: HOLLOW.z - 128, maxZ: HOLLOW.z + 50 };
  const CASTLES_BOUNDS = { minX: CASTLES.x - 58, maxX: CASTLES.x + 58, minZ: CASTLES.z - 128, maxZ: CASTLES.z + 52 };
  const PARK_BOUNDS = { minX: PARK.x - 64, maxX: PARK.x + 66, minZ: PARK.z - 146, maxZ: PARK.z + 54 };
  let inPark = false;
  const LIBRARY_BOUNDS = { minX: LIBRARY.x - 60, maxX: LIBRARY.x + 60, minZ: LIBRARY.z - 156, maxZ: LIBRARY.z + 54 };
  let inLibrary = false;
  const DALE_BOUNDS = { minX: DALE.x - 62, maxX: DALE.x + 62, minZ: DALE.z - 158, maxZ: DALE.z + 58 };
  const FOOT_BOUNDS = { minX: TREE.x - 74, maxX: TREE.x + 86, minZ: TREE.z - 76, maxZ: TREE.z + 66 };
  const CROWN_BOUNDS = { minX: CROWN.x - 72, maxX: CROWN.x + 70, minZ: CROWN.z - 82, maxZ: CROWN.z + 44 };
  let inDale = false;
  let onTree = '';
  let inHollow = false;
  let inCastles = false;
  let inVale = false;
  let inVolcano = false;
  let inJungle = false;
  let onIsles = false;
  let inDesert = false;
  let bounds = WORLD_LAYOUT.worldBounds;
  let worldW = bounds.maxX - bounds.minX;
  let worldD = bounds.maxZ - bounds.minZ;
  const pad = 7;

  let staticCanvas: HTMLCanvasElement | null = document.createElement('canvas');
  let staticCtx: CanvasRenderingContext2D | null = staticCanvas.getContext('2d');

  let lastDpr = 0;
  let lastW = 0;
  let lastH = 0;
  let cachedScale = 1;
  let cachedOffX = 0;
  let cachedOffY = 0;

  const toX = (wx: number) => cachedOffX + (wx - bounds.minX) * cachedScale;
  const toY = (wz: number) => cachedOffY + (wz - bounds.minZ) * cachedScale;

  const rebuildStaticLayer = (w: number, h: number, dpr: number) => {
    if (!staticCanvas || !staticCtx) return;

    const pxW = Math.round(w * dpr);
    const pxH = Math.round(h * dpr);
    staticCanvas.width = pxW;
    staticCanvas.height = pxH;

    cachedScale = Math.min((w - pad * 2) / worldW, (h - pad * 2) / worldD);
    const mapPxW = worldW * cachedScale;
    const mapPxH = worldD * cachedScale;
    cachedOffX = (w - mapPxW) * 0.5;
    cachedOffY = (h - mapPxH) * 0.5;

    const sctx = staticCtx;
    sctx.save();
    sctx.scale(dpr, dpr);

    // Backdrop border woods
    sctx.fillStyle = inDesert ? '#a9683f' : onIsles ? '#2f9fb4' : inJungle ? '#2f6b3c' : inVale ? '#a08a42' : inVolcano ? '#4b5a3a' : inHollow ? '#33282a' : inCastles ? '#e6edf4' : inPark ? '#7d6a94' : inLibrary ? '#8f3a22' : inDale ? '#2f5a35' : onTree === 'crown' ? '#d9a63a' : onTree ? '#6f9a48' : '#477a48';
    sctx.fillRect(0, 0, w, h);

    // 1. Zones
    for (const zone of WORLD_LAYOUT.zones) {
      const zx = toX(zone.minX);
      const zy = toY(zone.minZ);
      const zw = (zone.maxX - zone.minX) * cachedScale;
      const zh = (zone.maxZ - zone.minZ) * cachedScale;
      sctx.fillStyle = ZONE_FILLS[zone.id];
      sctx.fillRect(zx, zy, zw, zh);

      sctx.strokeStyle = 'rgba(35, 42, 52, 0.28)';
      sctx.lineWidth = 1;
      sctx.strokeRect(zx + 0.5, zy + 0.5, zw - 1, zh - 1);
    }

    // 2. Main connecting trail spine
    sctx.fillStyle = '#e7d5a8';
    const trailW = Math.max(3.5, 4.4 * cachedScale);
    if (inDesert) {
      sctx.fillStyle = '#f3dfb4';
      sctx.fillRect(toX(DESERT.x) - trailW * 0.5, toY(-58), trailW, (45 + 58) * cachedScale);
      sctx.fillRect(toX(DESERT.x - 38), toY(-4) - trailW * 0.4, 38 * cachedScale, trailW * 0.8);
      sctx.fillRect(toX(DESERT.x), toY(-9.5) - trailW * 0.4, 40 * cachedScale, trailW * 0.8);
    } else if (onIsles) {
      // the water runs right up to the land: only what can be walked on is drawn over it
      sctx.fillStyle = '#e8c98e';
      for (const p of ISLES_DECKS) sctx.fillRect(toX(p.x - p.w / 2), toY(p.z - p.d / 2), p.w * cachedScale, p.d * cachedScale);
      sctx.fillStyle = '#f3dfb4';
      sctx.fillRect(toX(ISLES.x) - trailW * 0.4, toY(-90), trailW * 0.8, (7 + 90) * cachedScale);
      sctx.fillRect(toX(ISLES.x) - trailW * 0.4, toY(19), trailW * 0.8, 24 * cachedScale);
    } else if (inJungle) {
      // forest all over; clearings in the colour of their region, the river and the bridges over it
      sctx.fillStyle = '#2f6b3c';
      sctx.fillRect(0, 0, w, h);
      for (const [name, p] of Object.entries(JUNGLE_LAND)) {
        sctx.fillStyle = ZONE_FILLS[name === 'court' ? 'root-court' : name === 'hall' || name === 'gate' ? 'heartwood-hall' : ['tangle', 'ledge', 'hollow', 'toHollow', 'neck'].includes(name) ? 'emerald-tangle' : 'lianaford'];
        sctx.fillRect(toX(p.minX), toY(p.minZ), (p.maxX - p.minX) * cachedScale, (p.maxZ - p.minZ) * cachedScale);
      }
      sctx.strokeStyle = '#48a4c8';
      sctx.lineJoin = 'round';
      for (const { line, half } of JUNGLE_RAVINES) {
        sctx.lineWidth = Math.max(2, half * 1.7 * cachedScale);
        sctx.beginPath();
        line.forEach(([x, z], i) => (i ? sctx.lineTo(toX(x), toY(z)) : sctx.moveTo(toX(x), toY(z))));
        sctx.stroke();
      }
      sctx.fillStyle = '#e7d5a8';
      const n = trailW * 0.7;
      sctx.fillRect(toX(JUNGLE.x) - n / 2, toY(JUNGLE.z - 91), n, (57 + 91) * cachedScale);
      sctx.fillRect(toX(JUNGLE.x - 38), toY(JUNGLE.z - 8) - n / 2, 38 * cachedScale, n);
      sctx.fillRect(toX(JUNGLE.x), toY(JUNGLE.z - 4) - n / 2, 36 * cachedScale, n);
      sctx.fillStyle = '#b98a52';
      for (const p of JUNGLE_BRIDGES) sctx.fillRect(toX(p.x - p.w / 2), toY(p.z - p.d / 2), Math.max(2, p.w * cachedScale), Math.max(2, p.d * cachedScale));
    } else if (inVale) {
      // meadows all over; what can be walked on in the colour of its region, then canal, rails, bridges and the tower
      sctx.fillStyle = '#a08a42';
      sctx.fillRect(0, 0, w, h);
      for (const [name, p] of Object.entries(VALE_LAND)) {
        sctx.fillStyle = ZONE_FILLS[name === 'hall' || name === 'gate' ? 'hall-of-hours' : name === 'foundry' || name === 'neck' ? 'old-foundry' : name === 'square' || name === 'platform' ? 'tickerby' : 'cogwheel-fields'];
        sctx.fillRect(toX(p.minX), toY(p.minZ), (p.maxX - p.minX) * cachedScale, (p.maxZ - p.minZ) * cachedScale);
      }
      sctx.strokeStyle = '#48a4c8';
      sctx.lineJoin = 'round';
      sctx.lineWidth = Math.max(2, VALE_CANAL.half * 1.8 * cachedScale);
      sctx.beginPath();
      VALE_CANAL.line.forEach(([x, z], i) => (i ? sctx.lineTo(toX(x), toY(z)) : sctx.moveTo(toX(x), toY(z))));
      sctx.stroke();
      sctx.strokeStyle = '#4a4038';
      sctx.lineWidth = Math.max(1.5, 1.6 * cachedScale);
      sctx.beginPath();
      sctx.moveTo(0, toY(RAILS_Z));
      sctx.lineTo(w, toY(RAILS_Z));
      sctx.stroke();
      sctx.fillStyle = '#f0dfb6';
      const n = trailW * 0.7;
      sctx.fillRect(toX(VALE.x) - n / 2, toY(VALE.z - 91), n, (50 + 91) * cachedScale);
      sctx.fillRect(toX(VALE.x - 43), toY(VALE.z - 10.4) - n / 2, 43 * cachedScale, n);
      sctx.fillRect(toX(VALE.x), toY(VALE.z - 6) - n / 2, 43 * cachedScale, n);
      sctx.fillStyle = '#b98a52';
      for (const p of VALE_BRIDGES) sctx.fillRect(toX(p.x - p.w / 2), toY(p.z - p.d / 2), Math.max(2, p.w * cachedScale), Math.max(2, p.d * cachedScale));
      sctx.fillStyle = '#c8892e';
      for (const [x, z, r] of [[ARMILLARY.x, ARMILLARY.z, ARMILLARY.r], [CLOCK_TOWER.x, CLOCK_TOWER.z, CLOCK_TOWER.half]]) { sctx.beginPath(); sctx.arc(toX(x), toY(z), Math.max(2, r * cachedScale), 0, Math.PI * 2); sctx.fill(); }
    } else if (inVolcano) {
      // old lava under moss all over; what can be walked on in the colour of its region, then springs, lava and bridges
      sctx.fillStyle = '#4b5a3a';
      sctx.fillRect(0, 0, w, h);
      const disc = (x: number, z: number, r: number): void => { sctx.beginPath(); sctx.arc(toX(x), toY(z), Math.max(1.5, r * cachedScale), 0, Math.PI * 2); sctx.fill(); };
      sctx.fillStyle = '#3a3230';
      disc(CRATER.x, CRATER.z, CRATER.r + 9);
      sctx.fillStyle = '#e8622a';
      disc(CRATER.x, CRATER.z, CRATER.r);
      for (const [name, p] of Object.entries(VOLCANO_LAND)) {
        sctx.fillStyle = name === 'moss' ? '#b0553a' : ZONE_FILLS[name === 'hall' || name === 'cleft' ? 'crater-hall' : name === 'glass' || name === 'neck' ? 'blackglass-field' : name === 'village' ? 'scoria' : 'painted-springs'];
        sctx.fillRect(toX(p.minX), toY(p.minZ), (p.maxX - p.minX) * cachedScale, (p.maxZ - p.minZ) * cachedScale);
      }
      sctx.strokeStyle = '#e8622a';
      sctx.lineJoin = 'round';
      sctx.lineWidth = Math.max(2, LAVA_RIVER.half * 1.9 * cachedScale);
      sctx.beginPath();
      LAVA_RIVER.line.forEach(([x, z], i) => (i ? sctx.lineTo(toX(x), toY(z)) : sctx.moveTo(toX(x), toY(z))));
      sctx.stroke();
      sctx.fillStyle = '#e8622a';
      disc(GLASS_POOL.x, GLASS_POOL.z, GLASS_POOL.r);
      for (const p of HOT_POOLS) {
        sctx.fillStyle = '#e2a03a';
        disc(p.x, p.z, p.r + 0.9);
        sctx.fillStyle = '#35a6b8';
        disc(p.x, p.z, p.r - 0.5);
      }
      sctx.fillStyle = '#e7d5a8';
      const n = trailW * 0.7;
      sctx.fillRect(toX(VOLCANO.x) - n / 2, toY(VOLCANO.z - 88), n, (42 + 88) * cachedScale);
      sctx.fillRect(toX(VOLCANO.x - 26), toY(VOLCANO.z - 14.2) - n / 2, 26 * cachedScale, n);
      sctx.fillRect(toX(VOLCANO.x), toY(VOLCANO.z - 5.2) - n / 2, 42 * cachedScale, n);
      sctx.fillStyle = '#b9b2aa';
      for (const p of VOLCANO_BRIDGES) sctx.fillRect(toX(p.x - p.w / 2), toY(p.z - p.d / 2), Math.max(2, p.w * cachedScale), Math.max(2, p.d * cachedScale));
    } else if (inHollow) {
      // rock all over; the lake, the caves in the colour of their region, the walks of planks, Old Umbrella and the ring
      sctx.fillStyle = '#33282a';
      sctx.fillRect(0, 0, w, h);
      const disc = (x: number, z: number, r: number): void => { sctx.beginPath(); sctx.arc(toX(x), toY(z), Math.max(1.5, r * cachedScale), 0, Math.PI * 2); sctx.fill(); };
      sctx.fillStyle = '#1f6f7c';
      sctx.beginPath();
      sctx.ellipse(toX(STILLMERE.x), toY(STILLMERE.z), STILLMERE.rx * cachedScale, STILLMERE.rz * cachedScale, 0, 0, Math.PI * 2);
      sctx.fill();
      for (const [name, p] of Object.entries(HOLLOW_LAND)) {
        sctx.fillStyle = ZONE_FILLS[name === 'village' || name === 'landing' ? 'diggleby' : name.startsWith('hall') || name === 'throat' ? 'ring-hall' : ['gap', 'shore', 'islet', 'farshore'].includes(name) ? 'stillmere' : 'toadstool-wood'];
        sctx.fillRect(toX(p.minX), toY(p.minZ), (p.maxX - p.minX) * cachedScale, (p.maxZ - p.minZ) * cachedScale);
      }
      sctx.fillStyle = '#e7d5a8';
      const n = trailW * 0.7;
      sctx.fillRect(toX(HOLLOW.x) - n / 2, toY(HOLLOW.z - 98), n, (42 + 98) * cachedScale);
      sctx.fillRect(toX(HOLLOW.x - 41), toY(HOLLOW.z - 11) - n / 2, 41 * cachedScale, n);
      sctx.fillRect(toX(HOLLOW.x), toY(HOLLOW.z - 11.6) - n / 2, 41 * cachedScale, n);
      sctx.fillStyle = '#b98a52';
      for (const p of HOLLOW_BRIDGES) sctx.fillRect(toX(p.x - p.w / 2), toY(p.z - p.d / 2), Math.max(2, p.w * cachedScale), Math.max(2, p.d * cachedScale));
      sctx.fillStyle = '#c8452c';
      disc(OLD_UMBRELLA.x, OLD_UMBRELLA.z, 4.2);
      sctx.strokeStyle = '#e2a03a';
      sctx.lineWidth = Math.max(1.5, 1.2 * cachedScale);
      sctx.beginPath();
      sctx.arc(toX(RING.x), toY(RING.z), RING.r * 0.86 * cachedScale, 0, Math.PI * 2);
      sctx.stroke();
    } else if (inCastles) {
      // clouds all round; the rocks, the bridges of marble, the way, hedges, towers and the rose of the winds
      const disc = (x: number, z: number, r: number): void => { sctx.beginPath(); sctx.arc(toX(x), toY(z), Math.max(1.5, r * cachedScale), 0, Math.PI * 2); sctx.fill(); };
      sctx.fillStyle = '#d5dfe9';
      for (let i = 0; i < 26; i++) disc(CASTLES.x + Math.sin(i * 2.4) * (30 + (i % 5) * 7), CASTLES.z + 46 - i * 6.6, 3.5 + (i % 3) * 1.6);
      for (const [name, p] of Object.entries(CASTLES_LAND)) {
        const fill = ZONE_FILLS[name === 'town' || name === 'landing' ? 'feathergate' : name === 'gardens' ? 'rime-gardens' : name === 'court' || name === 'passage' ? 'loft-hall' : 'marble-spans'];
        sctx.fillStyle = '#8f8c88';
        sctx.fillRect(toX(p.minX - 1.4), toY(p.minZ - 1.4), (p.maxX - p.minX + 2.8) * cachedScale, (p.maxZ - p.minZ + 2.8) * cachedScale);
        sctx.fillStyle = fill;
        sctx.fillRect(toX(p.minX), toY(p.minZ), (p.maxX - p.minX) * cachedScale, (p.maxZ - p.minZ) * cachedScale);
      }
      sctx.fillStyle = '#f7f3ea';
      for (const p of [...MARBLE_SPANS, CLOUD_JETTY]) sctx.fillRect(toX(p.x - p.w / 2), toY(p.z - p.d / 2), Math.max(2, p.w * cachedScale), Math.max(2, p.d * cachedScale));
      const n = trailW * 0.7;
      sctx.fillStyle = '#f1e8d2';
      sctx.fillRect(toX(CASTLES.x) - n / 2, toY(CASTLES.z - 102), n, (43 + 102) * cachedScale);
      sctx.fillRect(toX(CASTLES.x - 30), toY(CASTLES.z - 19) - n / 2, 60 * cachedScale, n);
      sctx.fillRect(toX(CASTLES.x - 27), toY(CASTLES.z - 57) - n / 2, 54 * cachedScale, n);
      sctx.fillStyle = '#4d8a72';
      for (const p of HEDGES) sctx.fillRect(toX(p.x - p.w / 2), toY(p.z - p.d / 2), Math.max(1.5, p.w * cachedScale), Math.max(1.5, p.d * cachedScale));
      sctx.fillStyle = '#3f63a8';
      for (const [x, z, r] of [...WALL_TOWERS, ...GREAT_TOWERS]) disc(x, z, r);
      sctx.fillStyle = '#7fc3e0';
      disc(KING_FOUNTAIN.x, KING_FOUNTAIN.z, KING_FOUNTAIN.r);
      disc(FROZEN_FOUNTAIN.x, FROZEN_FOUNTAIN.z, FROZEN_FOUNTAIN.r);
      sctx.fillStyle = '#9a9488';
      disc(WIND_HARP.x, WIND_HARP.z, WIND_HARP.r * 1.3);
      sctx.strokeStyle = '#c99a3a';
      sctx.lineWidth = Math.max(1.5, 1.2 * cachedScale);
      sctx.beginPath();
      sctx.arc(toX(WIND_ROSE.x), toY(WIND_ROSE.z), WIND_ROSE.r * cachedScale, 0, Math.PI * 2);
      sctx.stroke();
    } else if (inPark) {
      // heather all round; the boards, the town, the rides, the rails of the coaster and the two tents
      const disc = (x: number, z: number, r: number): void => { sctx.beginPath(); sctx.arc(toX(x), toY(z), Math.max(1.5, r * cachedScale), 0, Math.PI * 2); sctx.fill(); };
      const box = (x: number, z: number, w: number, d: number): void => sctx.fillRect(toX(x - w), toY(z - d), Math.max(1.5, w * 2 * cachedScale), Math.max(1.5, d * 2 * cachedScale));
      sctx.fillStyle = '#5f7f45';
      for (let i = 0; i < 30; i++) disc(PARK.x + Math.sin(i * 2.4) * (34 + (i % 5) * 7), PARK.z + 48 - i * 6.6, 3.5 + (i % 3) * 1.8);
      for (const [name, p] of Object.entries(PARK_LAND)) {
        sctx.fillStyle = ZONE_FILLS[name === 'town' || name === 'landing' || name === 'gate' ? 'stubtown' : name === 'midway' || name === 'under' ? 'the-midway' : name === 'meadow' ? 'loop-meadow' : 'big-top'];
        sctx.fillRect(toX(p.minX), toY(p.minZ), (p.maxX - p.minX) * cachedScale, (p.maxZ - p.minZ) * cachedScale);
      }
      sctx.fillStyle = '#c9a068';
      for (const q of [...BOARDWALKS, ...TOWN_STREETS]) box(...q);
      sctx.fillStyle = '#c2342e';
      for (const h of PARK_WAGONS) box(h.x, h.z, h.w / 2, h.d / 2);
      for (const h of PARK_STALLS) box(h.x, h.z, h.w / 2, h.d / 2);
      disc(BIG_TENT.x, BIG_TENT.z, BIG_TENT.r);
      sctx.fillStyle = '#fbf3df';
      disc(BIG_TENT.x, BIG_TENT.z, BIG_TENT.r * 0.45);
      disc(CAROUSEL.x, CAROUSEL.z, CAROUSEL.r);
      sctx.fillStyle = '#d89a24';
      disc(CAROUSEL.x, CAROUSEL.z, CAROUSEL.r * 0.55);
      disc(CHAIR_SWING.x, CHAIR_SWING.z, 5);
      disc(TEACUPS.x, TEACUPS.z, TEACUPS.r);
      sctx.fillStyle = '#2f6fb0';
      box(BIG_WHEEL.x, BIG_WHEEL.z, BIG_WHEEL.r, 1.1);
      sctx.strokeStyle = '#b8322f';
      sctx.lineWidth = Math.max(1.5, 1.2 * cachedScale);
      sctx.beginPath();
      TRACK.forEach((s, i) => { if (i % 6 === 0) sctx.lineTo(toX(s.x), toY(s.z)); });
      sctx.closePath();
      sctx.stroke();
      sctx.beginPath();
      sctx.arc(toX(SHOW_RING.x), toY(SHOW_RING.z), SHOW_RING.r * cachedScale, 0, Math.PI * 2);
      sctx.stroke();
    } else if (inLibrary) {
      // red woods all round; the paths, the ribbon, the shelves, the ink, the open book and the chair
      const disc = (x: number, z: number, r: number): void => { sctx.beginPath(); sctx.arc(toX(x), toY(z), Math.max(1.5, r * cachedScale), 0, Math.PI * 2); sctx.fill(); };
      const box = (x: number, z: number, w: number, d: number): void => sctx.fillRect(toX(x - w), toY(z - d), Math.max(1.5, w * 2 * cachedScale), Math.max(1.5, d * 2 * cachedScale));
      for (let i = 0; i < 44; i++) { sctx.fillStyle = ['#b04a22', '#c9702a', '#9a2f1c', '#d59a3a'][i % 4]; disc(LIBRARY.x + Math.sin(i * 2.4) * (30 + (i % 6) * 6), LIBRARY.z + 50 - i * 4.7, 3.4 + (i % 3) * 1.6); }
      for (const [name, p] of Object.entries(LIBRARY_LAND)) {
        sctx.fillStyle = ZONE_FILLS[name === 'village' || name === 'landing' || name === 'gate' ? 'hushwick' : name === 'glade' || name === 'pass' ? 'inkwell-glade' : name === 'page' || name === 'entry' ? 'open-page' : 'redleaf-row'];
        sctx.fillRect(toX(p.minX), toY(p.minZ), (p.maxX - p.minX) * cachedScale, (p.maxZ - p.minZ) * cachedScale);
      }
      sctx.fillStyle = '#9c7350';
      for (const q of EARTH) box(...q);
      disc(ROUND.x, ROUND.z, ROUND.r);
      const spines = ['#8c2a26', '#2c6b52', '#c08a3a', '#2f4f8c', '#7a4a1e', '#2a7a78', '#6a3a62', '#d8c08a', '#5a7a94'];
      for (const q of SHELF_BOOKS) { sctx.fillStyle = spines[q.colour]; box(q.x, q.z, q.d / 2, q.t / 2); }
      sctx.fillStyle = '#7a4a1e';
      for (const h of OWL_HOUSES) box(h.x, h.z, h.w / 2, h.d / 2);
      sctx.fillStyle = '#a8322a';
      disc(HUSH_TREE.x, HUSH_TREE.z, 6.4);
      sctx.fillStyle = '#16204a';
      sctx.beginPath(); sctx.ellipse(toX(INK_LAKE.x), toY(INK_LAKE.z), INK_LAKE.rx * cachedScale, INK_LAKE.rz * cachedScale, 0, 0, Math.PI * 2); sctx.fill();
      disc(INK_BOTTLE.x, INK_BOTTLE.z, INK_BOTTLE.r);
      sctx.strokeStyle = '#2f5f9c';
      sctx.lineWidth = Math.max(2, RIBBON.half * 2 * cachedScale);
      sctx.beginPath();
      for (let z = RIBBON.to; z > LIBRARY.z - 113; z -= 2) sctx.lineTo(toX(ribbonX(z)), toY(z));
      sctx.stroke();
      sctx.fillStyle = '#e8c87a';
      box(RULER.x, RULER.z, RULER.w / 2, RULER.d / 2);
      sctx.strokeStyle = '#8c2a26';
      sctx.lineWidth = Math.max(1.5, 1.2 * cachedScale);
      sctx.strokeRect(toX(OPEN_BOOK.x - OPEN_BOOK.w / 2), toY(OPEN_BOOK.z - OPEN_BOOK.d / 2), OPEN_BOOK.w * cachedScale, OPEN_BOOK.d * cachedScale);
      sctx.fillStyle = '#2c5a45';
      box(ARMCHAIR.x, ARMCHAIR.z, ARMCHAIR.w / 2, 9);
    } else if (onTree) {
      const disc = (x: number, z: number, r: number): void => { sctx.beginPath(); sctx.arc(toX(x), toY(z), Math.max(1.5, r * cachedScale), 0, Math.PI * 2); sctx.fill(); };
      const oval = (x: number, z: number, rx: number, rz: number): void => { sctx.beginPath(); sctx.ellipse(toX(x), toY(z), rx * cachedScale, rz * cachedScale, 0, 0, Math.PI * 2); sctx.fill(); };
      const box = (x: number, z: number, w: number, d: number): void => sctx.fillRect(toX(x - w), toY(z - d), Math.max(1.5, w * 2 * cachedScale), Math.max(1.5, d * 2 * cachedScale));
      const land = (p: { minX: number; maxX: number; minZ: number; maxZ: number }): void => sctx.fillRect(toX(p.minX), toY(p.minZ), (p.maxX - p.minX) * cachedScale, (p.maxZ - p.minZ) * cachedScale);
      // no squares of the zones here: leaves or meadow all over, and the land drawn on it
      sctx.fillStyle = onTree === 'crown' ? '#d9a63a' : '#6f9a48';
      sctx.fillRect(0, 0, sctx.canvas.width, sctx.canvas.height);
      if (onTree === 'crown') {
        // leaves all round, the boughs, the stem with its rings, and the nest
        for (let i = 0; i < 90; i++) { sctx.fillStyle = ['#e9bf52', '#cf9730', '#f2d070', '#c4862a'][i % 4]; disc(CROWN.x + Math.sin(i * 2.4) * (8 + (i % 9) * 8), CROWN.z + 40 - i * 1.35, 3 + (i % 4) * 1.6); }
        for (const [name, p] of Object.entries(CROWN_LAND)) { if (name === 'nest') continue; sctx.fillStyle = ZONE_FILLS['golden-crown']; land(p); }
        for (const [r, c] of [[STEM.r + 1.2, '#5f4022'], [STEM.r, '#8a6236'], [STEM.r * 0.6, '#b98a52'], [STEM.r * 0.25, '#8a6236']] as const) { sctx.fillStyle = c; disc(STEM.x, STEM.z, r); }
        sctx.fillStyle = '#5f4022'; oval(TOP_NEST.x, TOP_NEST.z, TOP_NEST.rx + 2.4, TOP_NEST.rz + 2.4);
        sctx.fillStyle = ZONE_FILLS['topmost-nest']; oval(TOP_NEST.x, TOP_NEST.z, TOP_NEST.rx - 0.6, TOP_NEST.rz - 0.6); land(CROWN_LAND.ladder);
      } else {
        for (let i = 0; i < 60; i++) { sctx.fillStyle = ['#7fae52', '#8fbf5e', '#5f8a40', '#a5cc6c'][i % 4]; disc(TREE.x + Math.sin(i * 2.4) * (24 + (i % 7) * 8), TREE.z + 62 - i * 2.2, 3 + (i % 3) * 1.4); }
        sctx.fillStyle = '#3f9aa8'; oval(LAKE.x, LAKE.z, LAKE.rx, LAKE.rz);
        for (const [name, p] of Object.entries(TREE_LAND)) { sctx.fillStyle = ZONE_FILLS[name === 'village' || name === 'landing' ? 'acornwick' : name.startsWith('hollow') ? 'warm-hollow' : name === 'court' || name === 'gate' ? 'tree-foot' : 'rootwater']; land(p); }
        // the roots, and the trunk with its rings
        sctx.strokeStyle = '#6a4826'; sctx.lineCap = 'round'; sctx.lineJoin = 'round';
        for (const line of ROOTS) for (let i = 1; i < line.length; i++) { sctx.lineWidth = Math.max(2, (line[i - 1][2] + line[i][2]) * cachedScale); sctx.beginPath(); sctx.moveTo(toX(line[i - 1][0]), toY(line[i - 1][1])); sctx.lineTo(toX(line[i][0]), toY(line[i][1])); sctx.stroke(); }
        for (const [k, c] of [[1, '#6a4826'], [0.86, '#a87c48'], [0.62, '#8f6636'], [0.4, '#a87c48'], [0.16, '#8f6636']] as const) { sctx.fillStyle = c; disc(TRUNK.x, TRUNK.z, TRUNK.foot * k); }
        sctx.fillStyle = '#b8935c';
        for (const q of TREE_EARTH) box(...q);
        disc(MAP_ROUND.x, MAP_ROUND.z, MAP_ROUND.r);
        for (let z = TREE_PATH.from; z < TREE_PATH.to; z += 1.5) box(treePathX(z), z, TREE_PATH.half, 0.9);
        sctx.fillStyle = '#d2a868';
        for (const b of DECKS) box(b.x, b.z, b.w / 2, b.d / 2);
        sctx.fillStyle = '#eef7f8';
        for (const [x, z, w] of ROOT_FALLS) box(x, z, w / 2, 1.4);
        sctx.fillStyle = '#3f8a4a';
        for (const [x, z] of HOLLOW_CACTI) disc(x, z, 1.4);
        for (const h of ACORN_HOUSES) { sctx.fillStyle = '#6a4826'; disc(h.x, h.z, h.w / 2 + 0.4); sctx.fillStyle = '#d89a4a'; disc(h.x, h.z, h.w / 2 - 1.1); }
        sctx.fillStyle = '#f0dcae'; disc(GREAT_MAP.x, GREAT_MAP.z, GREAT_MAP.r);
      }
    } else if (inDale) {
      // ferns all round; the river from the waterfall, the skeleton across it, eggs, the tar and the footprint
      const disc = (x: number, z: number, r: number): void => { sctx.beginPath(); sctx.arc(toX(x), toY(z), Math.max(1.5, r * cachedScale), 0, Math.PI * 2); sctx.fill(); };
      const oval = (x: number, z: number, rx: number, rz: number): void => { sctx.beginPath(); sctx.ellipse(toX(x), toY(z), rx * cachedScale, rz * cachedScale, 0, 0, Math.PI * 2); sctx.fill(); };
      const box = (x: number, z: number, w: number, d: number): void => sctx.fillRect(toX(x - w), toY(z - d), Math.max(1.5, w * 2 * cachedScale), Math.max(1.5, d * 2 * cachedScale));
      for (let i = 0; i < 48; i++) { sctx.fillStyle = ['#3f7a3c', '#54924a', '#2c6136', '#6aa04e'][i % 4]; disc(DALE.x + Math.sin(i * 2.4) * (30 + (i % 6) * 6), DALE.z + 54 - i * 3.9, 3.2 + (i % 3) * 1.4); }
      sctx.strokeStyle = '#4a9aa6';
      sctx.lineWidth = Math.max(3, 10.5 * cachedScale);
      sctx.lineJoin = 'round';
      sctx.beginPath();
      for (const [x, z] of RIVER_LINE) sctx.lineTo(toX(x), toY(z));
      sctx.stroke();
      sctx.fillStyle = '#4a9aa6';
      oval(GREAT_POUR.pool.x, GREAT_POUR.pool.z, GREAT_POUR.pool.rx, GREAT_POUR.pool.rz);
      for (const [name, p] of Object.entries(DALE_LAND)) {
        if (name === 'tail' || name === 'step') continue;
        sctx.fillStyle = ZONE_FILLS[name === 'village' || name === 'landing' ? 'stillhere' : name === 'boneyard' || name === 'skull' ? 'long-skeleton' : 'fern-deep'];
        sctx.fillRect(toX(p.minX), toY(p.minZ), (p.maxX - p.minX) * cachedScale, (p.maxZ - p.minZ) * cachedScale);
      }
      // the footprint: a heel and three toes
      sctx.fillStyle = ZONE_FILLS['big-step'];
      box(FOOTPRINT.x, FOOTPRINT.z, FOOTPRINT.w / 2, FOOTPRINT.d / 2);
      oval(FOOTPRINT.x, FOOTPRINT.z - 13, 4.3, 7.4); oval(FOOTPRINT.x - 10.4, FOOTPRINT.z - 12, 4.2, 6.6); oval(FOOTPRINT.x + 10.4, FOOTPRINT.z - 12, 4.2, 6.6);
      sctx.fillStyle = '#eef7f8';
      sctx.fillRect(toX(GREAT_POUR.x - GREAT_POUR.w / 2), toY(GREAT_POUR.z - 4), GREAT_POUR.w * cachedScale, Math.max(3, 6 * cachedScale));
      sctx.fillStyle = '#b08a5a';
      for (const q of DALE_EARTH) box(...q);
      disc(NEST_ROUND.x, NEST_ROUND.z, NEST_ROUND.r);
      for (let z = PATH.from; z < PATH.to; z += 1.5) if (z < DALE.z - 53 || z > DALE.z - 38.6) box(pathX(z), z, PATH.half, 0.9);
      sctx.fillStyle = '#2f6d38';
      for (const [x, z] of TREE_FERNS) disc(x, z, 2.3);
      sctx.fillStyle = '#221a16';
      oval(TAR.x, TAR.z, TAR.rx, TAR.rz);
      // the skeleton, in the colour of bone
      const bone = '#f4ead0';
      sctx.strokeStyle = bone; sctx.fillStyle = bone;
      sctx.lineWidth = Math.max(1.5, 1.3 * cachedScale);
      sctx.beginPath(); sctx.moveTo(toX(SKELETON.x), toY(SKELETON.tailSouth)); sctx.lineTo(toX(SKELETON.x), toY(SKELETON.skull)); sctx.stroke();
      for (let z = SKELETON.tailSouth - 1; z > SKELETON.hips; z -= 1.7) box(SKELETON.x, z, 2.6, 0.45);
      box(SKELETON.x, SKELETON.hips, 4.6, 0.9);
      for (let i = 0; i < SKELETON.ribCount; i++) box(SKELETON.x, SKELETON.ribs - i * SKELETON.ribStep, SKELETON.half, 0.4);
      for (const s of [-1, 1]) box(SKELETON.x + s * 3.9, (SKELETON.skull + SKELETON.jaws) / 2, 0.8, 5.4);
      box(SKELETON.x, SKELETON.skull - 2, 3.4, 2);
      // eggs
      for (const h of EGG_HOUSES) { sctx.fillStyle = '#fbf4e4'; disc(h.x, h.z, h.w / 2); }
      disc(BIG_EGG.x, BIG_EGG.z, 3.4);
      sctx.fillStyle = '#b03a34';
      disc(BIG_EGG.x, BIG_EGG.z, 2.0);
    } else if (onIsland) {
      sctx.fillStyle = '#2f6f9a';
      sctx.fillRect(0, 0, w, toY(368));
      sctx.fillStyle = '#e7d5a8';
      sctx.fillRect(toX(0) - trailW * 0.5, toY(367), trailW, (452 - 367) * cachedScale);
    } else {
      sctx.fillRect(toX(0) - trailW * 0.5, toY(-92), trailW, (15 - -92) * cachedScale);
      sctx.fillRect(toX(-45), toY(-56) - trailW * 0.5, (82 - -45) * cachedScale, trailW);
      sctx.fillRect(toX(82) - trailW * 0.5, toY(-142), trailW, (-56 - -142) * cachedScale);
    }

    // 3. Ponds / Lakes
    for (const pond of WORLD_LAYOUT.ponds) {
      const px = toX(pond.x - pond.w * 0.5);
      const py = toY(pond.z - pond.d * 0.5);
      const pw = pond.w * cachedScale;
      const ph = pond.d * cachedScale;
      sctx.fillStyle = '#48a4eb';
      sctx.fillRect(px, py, pw, ph);
      sctx.strokeStyle = '#2d6ea8';
      sctx.lineWidth = 1;
      sctx.strokeRect(px, py, pw, ph);
    }

    // 4. Tall Grass Patches (vibrant emerald)
    for (const patch of WORLD_LAYOUT.grassPatches) {
      const gx = toX(patch.x - patch.w * 0.5);
      const gy = toY(patch.z - patch.d * 0.5);
      const gw = patch.w * cachedScale;
      const gh = patch.d * cachedScale;
      sctx.fillStyle = '#2c823b';
      sctx.fillRect(gx, gy, gw, gh);
      sctx.strokeStyle = '#1e5c29';
      sctx.lineWidth = 0.8;
      sctx.strokeRect(gx, gy, gw, gh);
    }

    // 5. One-way Ledges
    sctx.strokeStyle = '#8b633c';
    sctx.lineWidth = 2;
    for (const ledge of WORLD_LAYOUT.ledges) {
      const lx1 = toX(ledge.x - ledge.width * 0.5);
      const lx2 = toX(ledge.x + ledge.width * 0.5);
      const ly = toY(ledge.z);
      sctx.beginPath();
      sctx.moveTo(lx1, ly);
      sctx.lineTo(lx2, ly);
      sctx.stroke();
    }

    // 6. Buildings
    for (const b of WORLD_LAYOUT.buildings) {
      const bx = toX(b.x - b.w * 0.5);
      const by = toY(b.z - b.d * 0.5);
      const bw = Math.max(4, b.w * cachedScale);
      const bh = Math.max(4, b.d * cachedScale);

      if (b.kind === 'healing-center') {
        sctx.fillStyle = '#e53935';
      } else if (b.kind === 'item-mart') {
        sctx.fillStyle = '#2563eb';
      } else if (b.kind === 'gym-arena') {
        sctx.fillStyle = '#7b6d5b';
      } else {
        sctx.fillStyle = hexNumToCss(b.roofColor);
      }
      sctx.fillRect(bx, by, bw, bh);

      sctx.strokeStyle = '#1f2630';
      sctx.lineWidth = 1.2;
      sctx.strokeRect(bx, by, bw, bh);

      const cx = bx + bw * 0.5;
      const cy = by + bh * 0.5;
      if (b.kind === 'healing-center') {
        sctx.fillStyle = '#ffffff';
        sctx.fillRect(cx - 1, cy - 3, 2, 6);
        sctx.fillRect(cx - 3, cy - 1, 6, 2);
      } else if (b.kind === 'item-mart') {
        sctx.fillStyle = '#ffffff';
        sctx.fillRect(cx - 2.5, cy - 1.2, 5, 2.4);
      } else if (b.kind === 'gym-arena') {
        sctx.fillStyle = '#ffd24d';
        sctx.beginPath();
        sctx.moveTo(cx, cy - 3);
        sctx.lineTo(cx + 3, cy);
        sctx.lineTo(cx, cy + 3);
        sctx.lineTo(cx - 3, cy);
        sctx.closePath();
        sctx.fill();
      }
    }

    sctx.restore();
  };

  const ensureResolution = (): boolean => {
    const cssW = canvas.clientWidth || 152;
    const cssH = canvas.clientHeight || 174;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cssW !== lastW || cssH !== lastH || dpr !== lastDpr) {
      lastW = cssW;
      lastH = cssH;
      lastDpr = dpr;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      rebuildStaticLayer(cssW, cssH, dpr);
      return true;
    }
    return false;
  };

  return {
    render(
      playerX: number,
      playerZ: number,
      playerFacing: number,
      state: GameState | null
    ) {
      if (!ctx || !staticCanvas) return;
      const island = playerZ > 300, desert = isInDesert(playerX), isles = isInIsles(playerX), jungle = isInJungle(playerZ), vale = isInVale(playerZ), volcano = isInVolcano(playerZ), hollow = isInHollow(playerZ), castles = isInCastles(playerZ), park = isInPark(playerZ), library = isInLibrary(playerZ), dale = isInDale(playerZ), tree = isInCrown(playerZ) ? 'crown' : isInTree(playerZ) ? 'foot' : '';
      if (island !== onIsland || desert !== inDesert || isles !== onIsles || jungle !== inJungle || vale !== inVale || volcano !== inVolcano || hollow !== inHollow || castles !== inCastles || park !== inPark || library !== inLibrary || dale !== inDale || tree !== onTree) {
        onIsland = island;
        inDesert = desert;
        onIsles = isles;
        inJungle = jungle;
        inVale = vale;
        inVolcano = volcano;
        inHollow = hollow;
        inCastles = castles;
        inPark = park;
        inLibrary = library;
        inDale = dale;
        onTree = tree;
        bounds = desert ? DESERT_BOUNDS : isles ? ISLES_BOUNDS : jungle ? JUNGLE_BOUNDS : vale ? VALE_BOUNDS : volcano ? VOLCANO_BOUNDS : hollow ? HOLLOW_BOUNDS : castles ? CASTLES_BOUNDS : park ? PARK_BOUNDS : library ? LIBRARY_BOUNDS : dale ? DALE_BOUNDS : tree ? (tree === 'crown' ? CROWN_BOUNDS : FOOT_BOUNDS) : island ? ISLAND_BOUNDS : WORLD_LAYOUT.worldBounds;
        worldW = bounds.maxX - bounds.minX;
        worldD = bounds.maxZ - bounds.minZ;
        lastW = 0; // rebuild the static layer for the other map
      }
      ensureResolution();
      const dpr = lastDpr || 1;

      // Blit pre-rendered static terrain/buildings/grass/ledges/ponds layer
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(staticCanvas, 0, 0);

      // Draw dynamic overlays (objective beacon + rotating player arrow)
      ctx.save();
      ctx.scale(dpr, dpr);

      const point = state && objective(state).point;
      if (point && point.x >= bounds.minX && point.x <= bounds.maxX && point.z >= bounds.minZ && point.z <= bounds.maxZ) {
        ctx.beginPath();
        ctx.arc(toX(point.x), toY(point.z), 5, 0, Math.PI * 2);
        ctx.strokeStyle = '#493818';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.strokeStyle = '#ffe269';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      // Rotating Player Arrow (facing: 0=+Z down, PI=-Z up, +PI/2=+X right)
      const px = toX(playerX);
      const py = toY(playerZ);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-playerFacing);

      ctx.beginPath();
      ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, 6.4);
      ctx.lineTo(4.6, -4.4);
      ctx.lineTo(0, -2.0);
      ctx.lineTo(-4.6, -4.4);
      ctx.closePath();
      ctx.fillStyle = '#e53935';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.strokeStyle = '#1b222c';
      ctx.lineWidth = 0.7;
      ctx.stroke();

      ctx.restore();
      ctx.restore();
    },

    dispose() {
      if (staticCanvas) {
        staticCanvas.width = 0;
        staticCanvas.height = 0;
        staticCanvas = null;
      }
      staticCtx = null;
    },
  };
}

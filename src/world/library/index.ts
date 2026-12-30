import * as THREE from 'three';
import { ARMCHAIR, BOOK_PRESS, CANDLES, DESK, DOOR_BACK, DOOR_BOOK, HUSH_TREE, INK_BOTTLE, LEAF_PILES, LEAF_PRESS, LEANING_GATE, LIBRARY_BENCHES, LIBRARY_LAMPS, LIBRARY_PATCHES, LIBRARY_SIGNS, LIBRARY_TREES, LOST_BOOKS, OPEN_BOOK, OWL_HOUSES, QUILLS, READING_LAMP, RULER, TEA_MUG } from '../../data/library';
import type { NightLamp } from '../../rendering/nightLight';
import { wetUniform } from '../../rendering/pbrSurfaces';
import { REALISTIC } from '../../rendering/quality';
import type { AtmosphereState } from '../atmosphere';
import type { DesertActors } from '../desert';
import { seeded } from '../desert/land';
import { scrub, stem, stone, tone } from '../desert/structures';
import { leafBall } from '../jungle/structures';
import { createRealisticTrees, treesReady, type RealisticTrees, type TreeSpot } from '../realisticTrees';
import { V, type TownBuilder } from '../town/craft';
import { signpost } from '../town/props';
import { OAK, townLight, townPhotosReady } from '../town/surfaces';
import { createTufts } from '../tufts';
import { Yard } from '../yard';
import { createLibraryGround, inkTime, libraryDamp, libraryFeet } from './ground';
import { BINDINGS, dim, MAPLE, NAVY, OCHRE, OXBLOOD, pencil, rubber, TEAL, tome } from './kit';
import { awayFromLand, awayFromLevel, lakeAt, layAt, libraryHeight, RIBBON, SHELF_BOOKS, TAKEN, X, Z } from './land';
import { createSheets } from './sheets';
import { bigCandle, bigChair, bookPress, doorBook, farCase, farPile, healerBoard, hushTree, inkBottle, leafHeap, leafPress, leaningGate, lostBooks, openBook, pencilFence, pencilLamp, pileHouse, quill, readingLamp, rulerBridge, spectacles, teaMug, teapotHouse, tentHouse, volumeHouse, writingDesk } from './structures';

/**
 * Pagewood: Hushwick under its old oak, Redleaf Row between books as big as houses, Inkwell Glade with the lake of
 * ink, and the Open Page in front of the chair somebody only got up from for a moment. Built once, when Lending Owl
 * Tuffet first opens the cover (or when a saved game wakes up there). Phones and the classic look get the same places
 * with fewer corners, rounder trees and plain colours. The leaves lie on the ground; none of them fly about.
 */

export interface Library {
  group: THREE.Group;
  /** Builds it, once. Never rejects. */
  prepare(): Promise<void>;
  readonly ready: boolean;
  readonly lamps: readonly THREE.Vector3[];
  readonly windows: readonly NightLamp[];
  show(on: boolean): void;
  applyAtmosphere(a: AtmosphereState): void;
  update(elapsed: number, actors: DesertActors): void;
  prepareFrame(camera: THREE.PerspectiveCamera, focus: { x: number; y: number; z: number }, fight: boolean, elapsed: number): void;
  dispose(): void;
}

type Thing = { x: number; y: number; z: number; turn?: number; fn: (b: TownBuilder) => void };
interface Built { yard: Yard; update: Library['update']; prepareFrame: Library['prepareFrame']; dispose(): void }

/** A maple for looks without grown trees: a trunk and clouds of leaves in one of the reds. */
function redTree(b: TownBuilder, high: number, hue: number): void {
  const r = b.rnd, w = high * 0.030 + 0.09, lean = (r() - 0.5) * 0.9, c = dim(MAPLE[hue % 5], 0.62 + r() * 0.16);
  b.wear({ layer: OAK, metres: 1.6, tint: [0.72, 0.60, 0.50], weather: 0.2 });
  stem(b, Array.from({ length: 5 }, (_, i) => { const t = i / 4; return V(lean * t * t, -0.4 + high * 0.74 * t, 0.3 * Math.sin(t * 3)); }), (t) => w * (1.5 - 0.8 * t), 8);
  for (let k = 0; k < 4; k++) { const a = r() * 6.283 + k * 1.6, q = k ? high * 0.18 : 0; leafBall(b, V(lean + Math.sin(a) * q, high * (0.70 + 0.085 * k), Math.cos(a) * q), high * (0.27 - k * 0.035), 0.70, -1, dim(c, 0.86 + k * 0.10)); }
}
/** What green has to be multiplied with to turn into the reds, the orange and the gold of a maple wood. */
const TURNED: readonly (readonly [number, number, number])[] = [[2.7, 0.20, 0.14], [3.5, 0.44, 0.15], [3.7, 0.86, 0.17], [3.3, 1.24, 0.22], [1.9, 0.13, 0.14]];

function build(group: THREE.Group, phone: boolean): Built {
  const fine = REALISTIC && townPhotosReady(), grown = fine && treesReady();
  const ground = createLibraryGround(phone), sheets = createSheets(phone);
  group.add(ground.group, sheets.group);
  const yard = new Yard('Library'), r = seeded(1623), trees: TreeSpot[] = [];
  const far = phone ? 105 : 1e9, here = phone ? 60 : 130, sky = phone ? 230 : 1e9, W = Math.PI / 2; // looking east
  const one = (x: number, z: number, turn: number, fn: (b: TownBuilder) => void, end = far, y = 0): void => yard.raise([{ x: X + x, y, z: Z + z, turn, fn }], end);

  // ---- the way in, and the village round its tree
  yard.raise([{ x: DOOR_BACK.x, z: DOOR_BACK.z, turn: Math.PI, fn: doorBook }], far);
  for (const h of OWL_HOUSES) {
    const turn = h.door === 'east' ? W : -W, c = tone(h.paint, 0.9);
    // seen from its own door a house is as wide as it is long on the map
    yard.raise([{ x: h.x, z: h.z, turn, fn: (b) => (h.kind === 'healer' ? tentHouse(b, h.d, h.w, h.h, c) : h.kind === 'shop' ? pileHouse(b, h.d, h.w, h.h, c) : h.kind === 'teapot' ? teapotHouse(b, 3.3, h.h, c) : volumeHouse(b, h.d, h.w, h.h, c)) }], far);
  }
  one(-14.2, 21.0, 0.9, healerBoard, here);
  yard.raise([{ x: HUSH_TREE.x, z: HUSH_TREE.z, fn: (b) => hushTree(b, HUSH_TREE.r, HUSH_TREE.h) }], sky);
  yard.raise([{ x: BOOK_PRESS.x, z: BOOK_PRESS.z, turn: Math.PI, fn: (b) => bookPress(b, BOOK_PRESS.w, BOOK_PRESS.d) }], here);
  yard.raise(LEAF_PILES.map(([x, z, q], i) => ({ x, z, turn: 0.2 * i, fn: (b: TownBuilder) => leafHeap(b, q, i) })), here);
  yard.raise(LIBRARY_BENCHES.map(([x, z, turn]) => ({ x, z, turn, fn: (b: TownBuilder) => rubber(b, 1.9, 0.52, 0.72) })), here);
  for (const s of [-1, 1]) { one(s * 25.2, 25.4, W, (b) => pencilFence(b, 7.0), here); one(s * 16.2, 43.3, 0, (b) => pencilFence(b, 17), here); one(s * 25.2, 40.4, W, (b) => pencilFence(b, 5.2), here); one(s * 16.6, 8.7, 0, (b) => pencilFence(b, 16.4), here); one(s * 7.2, 46.4, W, (b) => pencilFence(b, 6), here); }
  // crayons and a stack that nobody has a use for, behind the houses
  one(-20.6, 41.4, 0.3, (b) => lostBooks(b, 3.0, 3.8, 3), here); one(21.4, 40.6, -0.4, (b) => { for (let i = 0; i < 5; i++) b.moved(-1.2 + i * 0.6, 0, (i % 2) * 0.5, i, () => pencil(b, 2.4 + (i % 3) * 0.7, 0.2, BINDINGS[(i * 2) % 9])); }, here);
  yard.raise([{ x: LEANING_GATE.x, z: LEANING_GATE.z, fn: (b) => leaningGate(b, LEANING_GATE.half, LEANING_GATE.h, LEANING_GATE.long) }], sky);

  // ---- Redleaf Row: the books, five to a site
  for (let i = 0; i < SHELF_BOOKS.length; i += 4) yard.raise(SHELF_BOOKS.slice(i, i + 4).map((q) => ({ x: q.x + q.side * (0.25 - q.out), z: q.z, turn: q.side < 0 ? W : -W, fn: (b: TownBuilder) => tome(b, { t: q.t, h: q.h, d: q.d, c: BINDINGS[q.colour], kind: q.kind, moss: 0.22 }) })), phone ? 120 : 1e9);
  LOST_BOOKS.forEach(([x, z, w, d, turn, n]) => yard.raise([{ x, z, turn, fn: (b) => lostBooks(b, w, d, n) }], here));
  // behind the nooks more of them, standing and fallen, so that the forest goes on being a library
  for (const [x, z, turn, t, h, d, c, k] of [[-46.4, -24.0, 0.4, 2.6, 11.5, 7, OXBLOOD, 1], [-47.6, -12.0, 1.9, 2.2, 9.6, 6.4, TEAL, 3], [47.0, -20.6, -0.5, 2.8, 12.4, 7, NAVY, 0], [47.6, -6.0, -1.8, 2.0, 9.0, 6, OCHRE, 2], [-33.0, -34.4, 2.9, 2.4, 10.0, 6.4, OCHRE, 4], [34.0, -30.4, 3.3, 2.2, 10.6, 6.6, OXBLOOD, 0], [-31.0, 24.4, 1.2, 2.4, 10.8, 6.6, NAVY, 1], [31.4, 25.6, -1.3, 2.6, 11.6, 6.8, TEAL, 2]] as const)
    yard.raise([{ x: X + x, y: Math.min(0, libraryHeight(X + x, Z + z)) - 0.3 + Math.max(0, libraryHeight(X + x, Z + z)) * 0.7, z: Z + z, turn, fn: (b) => tome(b, { t, h, d, c, kind: k, plate: true, moss: 0.25 }) }], phone ? 120 : 1e9);

  // ---- Inkwell Glade
  yard.raise([{ x: RULER.x, z: RULER.z, fn: (b) => rulerBridge(b, RULER.w, RULER.d) }], far);
  yard.raise([{ x: INK_BOTTLE.x, z: INK_BOTTLE.z, turn: 0, fn: (b) => inkBottle(b, INK_BOTTLE.r) }], sky);
  QUILLS.forEach(([x, z, h, turn], i) => yard.raise([{ x, z, turn, fn: (b) => quill(b, h, i) }], sky));
  yard.raise([{ x: DESK.x, z: DESK.z, turn: 0, fn: (b) => writingDesk(b, DESK.w, DESK.d) }], here);
  yard.raise([{ x: LEAF_PRESS.x, z: LEAF_PRESS.z, turn: 0, fn: (b) => leafPress(b, LEAF_PRESS.w, LEAF_PRESS.d) }], here);
  one(30.2, -61.4, 0.5, (b) => { b.within(new THREE.Matrix4().makeRotationZ(Math.PI / 2 - 0.02).setPosition(2.4, 0.16, 0), () => pencil(b, 5.0, 0.17, OCHRE, 0)); }, here); // Casimir's pencil, for wood and patience
  for (const s of [-1, 1]) for (const [x, z, long] of [[13.6, -48.1, 18], [32.6, -48.1, 18.6], [13.6, -84.2, 18], [32.6, -84.2, 18.6]]) one(s * x, z, 0, (b) => pencilFence(b, long), here);
  one(42.3, -56.2, W, (b) => pencilFence(b, 15), here); one(42.3, -75.4, W, (b) => pencilFence(b, 16), here); one(-42.3, -53.0, W, (b) => pencilFence(b, 9), here); one(-42.3, -78.4, W, (b) => pencilFence(b, 10.6), here);
  for (const s of [-1, 1]) { one(s * 16.7, -40.4, 0, (b) => lostBooks(b, 5.6, 4.2, 2), here, -0.2); one(s * 10.4, -40.4, 0, (b) => pencilFence(b, 10.8), here); one(s * 4.7, -44.2, W, (b) => pencilFence(b, 7.6), here); }

  // ---- the Open Page, and what stands behind it
  const low = -OPEN_BOOK.drop;
  yard.raise([{ x: OPEN_BOOK.x, z: OPEN_BOOK.z, fn: (b) => openBook(b, OPEN_BOOK.w, OPEN_BOOK.d, OPEN_BOOK.drop) }], far);
  CANDLES.forEach(([x, z, h]) => yard.raise([{ x, z, fn: (b) => bigCandle(b, h) }], far));
  yard.raise([{ x: ARMCHAIR.x, z: ARMCHAIR.z, fn: (b) => bigChair(b, ARMCHAIR.w, ARMCHAIR.h) }], sky);
  yard.raise([{ x: READING_LAMP.x, z: READING_LAMP.z, fn: (b) => readingLamp(b, READING_LAMP.h) }], sky);
  yard.raise([{ x: TEA_MUG.x, z: TEA_MUG.z, turn: 0.5, fn: (b) => teaMug(b, TEA_MUG.r, TEA_MUG.h) }], far);
  one(-20.6, -103.0, 1.2, (b) => spectacles(b, 3.6), far, low);
  // the lamp shines on the page and the chair, and the page throws a little of it back (its light sits well below the shade, or the shade would blind)
  yard.windows.push({ x: READING_LAMP.x - 8.2, y: 13, z: READING_LAMP.z + 6.6, light: [500, 332, 150], reach: 60 }, { x: ARMCHAIR.x, y: 9, z: ARMCHAIR.z + 5.6, light: [70, 48, 24], reach: 26 });

  // ---- lamps, signs
  for (let i = 0; i < LIBRARY_LAMPS.length; i += 2) yard.raise(LIBRARY_LAMPS.slice(i, i + 2).map(([x, z]) => ({ x, z, turn: x < X ? W : -W, fn: pencilLamp })), here);
  LIBRARY_SIGNS.forEach((s) => yard.raise([{ x: s.x, z: s.z, turn: s.x < X ? 0.3 : -0.3, fn: signpost }], here));

  // ---- far off: bookcases as high as hills, and towers of books between the trees
  for (const [x, z, turn, w, h, n] of [[2, -186, 0, 92, 58, 5], [-92, -52, W, 84, 44, 4], [94, -38, -W, 78, 46, 4]] as const) yard.raise([{ x: X + x, y: Math.max(0, libraryHeight(X + x, Z + z)) * 0.5 - 1.5, z: Z + z, turn, fn: (b) => farCase(b, w, h, n) }], 1e9, 'simple');
  for (const [x, z, h] of [[-58, -100, 22], [60, -96, 26], [-60, 8, 20], [61, 12, 24], [-38, 70, 18], [36, 74, 21]] as const) yard.raise([{ x: X + x, y: libraryHeight(X + x, Z + z) - 0.6, z: Z + z, fn: (b) => farPile(b, h) }], sky, 'simple');

  // ---- what grows, in squares of 24 m
  const cells = new Map<string, Thing[]>();
  const put = (t: Thing): void => { const key = `${Math.floor(t.x / 24)},${Math.floor(t.z / 24)}`, of = cells.get(key) ?? []; cells.set(key, of); of.push(t); };
  const taken: [number, number, number][] = TAKEN.map(([x, z, q]) => [x, z, q]);
  for (const [x, z, q] of [[-46.4, -24, 4.6], [-47.6, -12, 4.4], [47, -20.6, 4.8], [47.6, -6, 4.2], [-33, -34.4, 4.4], [34, -30.4, 4.4], [-31, 24.4, 4.6], [31.4, 25.6, 4.6], [-20.6, 41.4, 3], [21.4, 40.6, 2.6], [-58, -100, 9], [60, -96, 9], [-60, 8, 9], [61, 12, 9], [-38, 70, 9], [36, 74, 9], [-20.6, -103, 7]]) taken.push([X + x, Z + z, q]);
  const spread = (count: number, own: number, land: { minX: number; maxX: number; minZ: number; maxZ: number }, where: (x: number, z: number) => number | null, use: (x: number, y: number, z: number) => void): void => {
    for (let i = 0, tries = 0; i < count && tries < count * 50; tries++) {
      const x = land.minX + r() * (land.maxX - land.minX), z = land.minZ + r() * (land.maxZ - land.minZ), y = where(x, z);
      if (y === null || !taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + own)) continue;
      taken.push([x, z, own]);
      use(x, y, z);
      i++;
    }
  };
  /** On the slopes between `low` and `high` metres from level ground, off the boulders, not in front of the chair or the bookcases. */
  const slope = (lowest: number, high: number) => (x: number, z: number): number | null => {
    const a = awayFromLevel(x, z);
    if (a < lowest || a > high || awayFromLand(x, z) < 1.6 || (Math.abs(x - X) < 24 && z < Z - 118 && z > Z - 176) || (Math.abs(x - X) < 52 && z < Z - 176 && z > Z - 196)) return null;
    if (Math.abs(Math.abs(x - X) - 92) < 8 && z < Z + 6 && z > Z - 98) return null;
    const l = layAt(x, z);
    return l.rock < 0.3 ? l.h - 0.06 : null;
  };
  const near = { minX: X - 74, maxX: X + 74, minZ: Z - 160, maxZ: Z + 70 }, wide = { minX: X - 140, maxX: X + 140, minZ: Z - 225, maxZ: Z + 130 };
  if (grown) {
    const turned = (): [number, number, number] => { const q = r(), c = TURNED[q < 0.28 ? 0 : q < 0.52 ? 1 : q < 0.72 ? 2 : q < 0.88 ? 3 : 4], k = 0.82 + r() * 0.34; return [c[0] * k, c[1] * k * (0.9 + r() * 0.2), c[2] * k]; };
    const plant = (count: number, own: number, where: (x: number, z: number) => number | null, size: [number, number], land: typeof near, woods: boolean): void => spread(count, own, land, where, (x, y, z) => trees.push({ x, y: y - 0.1, z, scale: size[0] + r() * size[1], turn: r() * 6.283, woods, kind: r() < 0.62 ? 'oak' : 'birch', tint: turned() }));
    for (const [x, z, s] of LIBRARY_TREES) trees.push({ x, y: -0.05, z, scale: 0.80 * s, turn: r() * 6, woods: false, kind: 'oak', tint: turned() });
    plant(120, 2.4, slope(2.2, 24), [0.95, 0.65], near, false);
    plant(330, 2.6, slope(17, 90), [1.25, 0.95], wide, true);
  } else {
    const plant = (count: number, own: number, where: (x: number, z: number) => number | null, lowest: number, more: number, land: typeof near): void => spread(count, own, land, where, (x, y, z) => { const h = lowest + r() * more, hue = Math.floor(r() * 5); put({ x, y, z, turn: r() * 6, fn: (b) => redTree(b, h, hue) }); });
    LIBRARY_TREES.forEach(([x, z, s], i) => put({ x, y: 0, z, turn: r() * 6, fn: (b) => redTree(b, 5.6 * s, i) }));
    plant(phone ? 74 : 104, 2.3, slope(2.2, 24), 6.4, 4.6, near);
    plant(phone ? 110 : 170, 3.0, slope(17, 72), 9.5, 7, wide);
  }
  const k = phone ? 0.45 : 1;
  spread(60 * k, 1.0, near, slope(1.0, 18), (x, y, z) => { const s = 0.6 + r() * 0.7; put({ x, y, z, turn: r() * 6, fn: (b) => scrub(b, s) }); });
  spread(44 * k, 1.0, near, slope(1.0, 22), (x, y, z) => { const s = 0.3 + r() ** 2 * 1.2; put({ x, y, z, turn: r() * 6, fn: (b) => stone(b, s, 0.75, [0.94, 0.94, 0.86], 0.6) }); });
  for (const list of cells.values()) yard.raise(list, phone ? 78 : 190);
  group.add(yard.group);

  let wood: RealisticTrees | null = null;
  if (grown && trees.length) {
    wood = createRealisticTrees(trees);
    if (wood) group.add(wood.group);
  }

  // ---- tall grass gone gold where people walk, single tufts under the trees
  const open = (x: number, z: number, lowest: number, high: number): boolean => { const a = awayFromLand(x, z), l = awayFromLevel(x, z); return a > 0.3 && a < high && l >= lowest && layAt(x, z).rock < 0.3 && layAt(x, z).h > -0.3 && (z < Z - 84 || z > Z - 48 || lakeAt(x, z) > 1.4) && taken.every(([p, q, s]) => s < 5 || Math.hypot(p - x, q - z) > s - 1); };
  const lawn = (name: string, ids: string, seed: number, root: string, tip: string, plume: string, count: number, size: [number, number], grows: (x: number, z: number) => boolean) => createTufts({ name, fine, phone, patches: LIBRARY_PATCHES.filter((p) => ids && p.id.startsWith(ids)), height: libraryHeight, seed, plumes: true, root, tip, plume, loose: { count, land: near, size, grows } });
  const tufts = [
    lawn('pagewood', 'grass-', 311, fine ? 'vec3(0.040, 0.034, 0.010)' : 'vec3(0.20, 0.15, 0.04)', fine ? 'vec3(0.250, 0.170, 0.040)' : 'vec3(0.62, 0.46, 0.13)', fine ? 'vec3(0.40, 0.155, 0.040)' : 'vec3(0.72, 0.32, 0.10)', fine ? 6000 : phone ? 650 : 1900, [0.22, 0.42], (x, z) => open(x, z, 0, 30) && layAt(x, z).leaves < 0.72),
  ];
  for (const t of tufts) group.add(t.group);
  group.updateMatrixWorld(true);
  group.traverse((o) => { if (!(o as THREE.InstancedMesh).isInstancedMesh) o.matrixAutoUpdate = false; });

  let last = 0;
  return {
    yard,
    update(elapsed, actors) {
      const dt = Math.min(0.1, Math.max(0, elapsed - last));
      last = elapsed;
      inkTime.value = elapsed % 9000;
      libraryDamp.value = wetUniform.value;
      if (!fine) townLight.time.value = elapsed;
      const pressing: { x: number; z: number }[] = actors.fight ? [] : [actors.hero];
      for (const p of [actors.ally, actors.foe, ...actors.roamers]) if (p && pressing.length < 6) pressing.push(p);
      for (const t of tufts) t.press(elapsed, pressing, actors.fight, dt);
      if (fine) libraryFeet.value.forEach((v, i) => {
        const p = i < pressing.length ? pressing[i] : actors.people[i - pressing.length];
        if (p) v.set(p.x, p.z, actors.fight && i < 2 ? 0.75 : 0.42);
        else v.set(1e4, 1e4, 0.4);
      });
    },
    prepareFrame(camera, focus, fight, elapsed) {
      yard.look(camera.position);
      for (const t of tufts) t.prepare(camera.position);
      wood?.prepare(camera, focus, fight, elapsed);
    },
    dispose() {
      ground.dispose();
      sheets.dispose();
      yard.dispose();
      wood?.dispose();
      for (const t of tufts) t.dispose();
    },
  };
}

export function createLibrary(phone: boolean): Library {
  const group = new THREE.Group();
  group.name = 'Library';
  group.visible = false;
  group.userData.noGrassBake = true;
  let built: Built | null = null, job: Promise<void> | null = null, gone = false;
  return {
    group,
    get ready() { return built !== null; },
    get lamps() { return built?.yard.lights ?? []; },
    get windows() { return built?.yard.windows ?? []; },
    prepare() {
      job ??= Promise.resolve().then(() => { if (!gone) built = build(group, phone); }).catch((err) => { console.error('The library could not be built.', err); });
      return job;
    },
    show(on) { group.visible = on; },
    applyAtmosphere(a) { if (group.visible) townLight.glow.value = a.lamps; },
    update(elapsed, actors) { if (group.visible) built?.update(elapsed, actors); },
    prepareFrame(camera, focus, fight, elapsed) { if (group.visible) built?.prepareFrame(camera, focus, fight, elapsed); },
    dispose() {
      gone = true;
      built?.dispose();
      built = null;
      group.removeFromParent();
    },
  };
}

/** The book that somebody left on Lakeshore Trail. */
export function createDoorBook(): { group: THREE.Group; look(eye: THREE.Vector3): void; dispose(): void } {
  const yard = new Yard('Library');
  yard.raise([{ x: DOOR_BOOK.x, y: 0, z: DOOR_BOOK.z, turn: DOOR_BOOK.turn, fn: doorBook }], 95);
  yard.group.name = 'DoorBook';
  return { group: yard.group, look: (eye) => yard.look(eye), dispose: () => { yard.group.removeFromParent(); yard.dispose(); } };
}
export { RIBBON };

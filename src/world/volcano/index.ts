import * as THREE from 'three';
import { COLUMN_CLUMPS, CRATER, EMBER_BOWLS, GLASS_POOL, GLASS_SPIRES, HOT_POOLS, KETTLE, LAVA_FALLS, LAVA_STALL, PASS_MOUTH, SCORIA_MOUTH, SUPPER_FIRE, TEA_TABLE, VOLCANO_BRIDGES, VOLCANO_HOUSES, VOLCANO_LAMPS, VOLCANO_PATCHES, VOLCANO_SIGNS } from '../../data/volcano';
import type { NightLamp } from '../../rendering/nightLight';
import { wetUniform } from '../../rendering/pbrSurfaces';
import { REALISTIC } from '../../rendering/quality';
import type { AtmosphereState } from '../atmosphere';
import type { DesertActors } from '../desert';
import { seeded } from '../desert/land';
import { scrub } from '../desert/structures';
import { createRealisticTrees, treesReady, type RealisticTrees, type TreeSpot } from '../realisticTrees';
import type { TownBuilder } from '../town/craft';
import { signpost } from '../town/props';
import { townLight, townPhotosReady } from '../town/surfaces';
import { createTufts } from '../tufts';
import { Yard } from '../yard';
import { createVolcanoGround, volcanoDamp, volcanoFeet, volcanoLight } from './ground';
import { awayFromLevel, awayFromPaths, fromCrater, layAt, riverAt, volcanoHeight, X, Z } from './land';
import { createVolcanoLiquids } from './liquid';
import { basaltBridge, bathThings, boardwalk, clump, columnBank, craterGate, cushion, dryWall, eggRack, emberBowl, emberTree, greatKettle, hexLamp, lavaStall, LAVA_ROCK, lump, mound, spire, supperFire, teaTable, tubeMouth, turfHouse, wildArch } from './structures';

/**
 * Mount Mumble: the end of the lava tube, Scoria round its great kettle, the river of lava, the Painted Springs,
 * Blackglass Field and the Hall of the Crater in the lake of lava. Built once, when Tunnel Guide Bruna first leads
 * there (or when a saved game wakes up there). Phones and the classic look get the same places with fewer corners,
 * rounder trees and plain colours. Nothing here floats in the air: all the light comes from what is on the ground.
 */

export interface Volcano {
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
interface Built { yard: Yard; glow: NightLamp[]; update: Volcano['update']; prepareFrame: Volcano['prepareFrame']; dispose(): void }

/** What the lava itself throws on its surroundings at night. */
function lavaLamps(): NightLamp[] {
  const out: NightLamp[] = [], red = (k: number): NightLamp['light'] => [15 * k, 3.6 * k, 0.45 * k];
  for (let x = -76; x <= 62; x += 7) { const q = x > -44 && x < 44 ? 3.5 : x <= -44 ? 3.5 + (-44 - x) * 0.21 : 3.5 - (x - 44) * 0.22; out.push({ x: X + x, y: 0.1, z: Z + q, light: red(0.95), reach: 11 }); }
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; out.push({ x: CRATER.x + Math.sin(a) * 20.5, y: 0.4, z: CRATER.z + Math.cos(a) * 20.5, light: red(1.25), reach: 15 }); }
  for (const f of LAVA_FALLS) for (let y = 1.5; y < f.h; y += 5) out.push({ x: f.x + Math.sin(f.turn) * 2.6, y, z: f.z + Math.cos(f.turn) * 2.6, light: red(1.3), reach: 16 });
  out.push({ x: GLASS_POOL.x, y: 0.6, z: GLASS_POOL.z, light: red(1.1), reach: 11 });
  out.push({ x: KETTLE.x, y: 0.5, z: KETTLE.z + 1.8, light: red(0.7), reach: 7 }, { x: KETTLE.x, y: 0.5, z: KETTLE.z - 1.8, light: red(0.7), reach: 7 });
  return out;
}

function build(group: THREE.Group, phone: boolean): Built {
  const fine = REALISTIC && townPhotosReady(), grown = fine && treesReady();
  const ground = createVolcanoGround(phone), liquids = createVolcanoLiquids(fine, phone);
  group.add(ground.group, liquids.group);
  const yard = new Yard('Volcano'), r = seeded(2412), trees: TreeSpot[] = [];
  const far = phone ? 95 : 1e9, here = phone ? 60 : 130;
  const W = Math.PI / 2; // looking east

  // ---- the end of the lava tube
  yard.raise([{ x: SCORIA_MOUTH.x, z: SCORIA_MOUTH.z, turn: SCORIA_MOUTH.turn, fn: (b) => tubeMouth(b) }], far);

  // ---- Scoria: three houses that are open, and those where people live
  VOLCANO_HOUSES.forEach((h, k) => yard.raise([{ x: h.x, z: h.z, turn: h.door === 'east' ? W : -W, fn: (b) => turfHouse(b, { w: h.d, d: h.w, h: h.h, paint: h.paint, trade: h.kind, k }) }], far));
  const paints = [0xb8382c, 0x2f6a78, 0xd8a03a, 0x3f7a4a, 0xc86a2c, 0x6a4a72, 0xd8d0c0];
  ([[-32.2, 13.0, W + 0.05], [-32.8, 22.4, W - 0.06], [32.2, 13.2, -W - 0.04], [32.8, 23.0, -W + 0.06], [32.0, 33.0, -W - 0.03], [32.8, 42.0, -W + 0.05], [-42.2, 17.4, W + 0.12], [42.6, 18.0, -W - 0.1], [43.2, 28.6, -W + 0.08], [42.6, 38.4, -W - 0.06]] as const).forEach(([x, z, turn], k) => {
    yard.raise([{ x: X + x, z: Z + z, turn, fn: (b) => turfHouse(b, { w: 7.8 + (k % 3) * 0.6, d: 7.6, h: 4.6 + (k % 4) * 0.25, paint: paints[k % 7], trade: 'home', k }) }], phone ? 80 : 1e9, k > 5 ? 'simple' : 'both');
  });
  yard.raise([{ x: KETTLE.x, z: KETTLE.z, turn: -0.35, fn: (b) => greatKettle(b, KETTLE.r) }], far);
  yard.raise([{ x: LAVA_STALL.x, z: LAVA_STALL.z, fn: (b) => lavaStall(b, LAVA_STALL.d, LAVA_STALL.w, LAVA_STALL.cloth) }, { x: SUPPER_FIRE.x, z: SUPPER_FIRE.z, fn: (b) => supperFire(b, SUPPER_FIRE.r) }], here);
  for (let i = 0; i < VOLCANO_LAMPS.length; i += 3) yard.raise(VOLCANO_LAMPS.slice(i, i + 3).map(([x, z]) => ({ x, z, turn: x > X ? -W : W, fn: hexLamp })), here);
  VOLCANO_SIGNS.forEach((s) => yard.raise([{ x: s.x, z: s.z, turn: s.x < X ? 0.3 : -0.3, fn: signpost }], here));
  // walls between people and lava, and round the village
  const dry = (x0: number, x1: number, z: number): Thing => ({ x: X + (x0 + x1) / 2, y: 0, z: Z + z, fn: (b) => dryWall(b, x1 - x0) });
  for (const [a, b_] of [[-44, -34], [-34, -24], [-23.6, -17.9], [-12.8, -3.4], [3.4, 13], [13, 23.6], [24, 34], [34, 44]] as const) { yard.raise([dry(a, b_, 7.9)], here); if (a > -30 && b_ < 30) yard.raise([dry(a, b_, -0.95)], here); }
  for (const [a, b_] of [[-23.4, -12], [-11.6, 0], [0.4, 12], [12.4, 24]] as const) yard.raise([dry(a, b_, 44.4)], here);
  yard.raise([{ x: X - 24.3, z: Z + 28.6, turn: W, fn: (b) => dryWall(b, 5.2) }, { x: X - 24.3, z: Z + 41.8, turn: W, fn: (b) => dryWall(b, 4.8) }], here);
  yard.raise([{ x: HOT_POOLS[4].x, z: HOT_POOLS[4].z, turn: 0.2, fn: (b) => eggRack(b, HOT_POOLS[4].r) }], here);

  // ---- the river
  yard.raise([{ x: VOLCANO_BRIDGES[0].x, z: VOLCANO_BRIDGES[0].z, fn: (b) => basaltBridge(b, VOLCANO_BRIDGES[0].w, VOLCANO_BRIDGES[0].d) }], far);
  yard.raise([{ x: VOLCANO_BRIDGES[1].x, z: VOLCANO_BRIDGES[1].z, fn: (b) => wildArch(b, VOLCANO_BRIDGES[1].w, VOLCANO_BRIDGES[1].d) }], far);

  // ---- the springs, between banks of columns
  const eye = HOT_POOLS[0], bath = HOT_POOLS[1];
  yard.raise([{ x: eye.x, z: eye.z, fn: (b) => boardwalk(b, eye.r + 0.75, eye.r + 2.55, -0.5, 2.0) }], here);
  yard.raise([{ x: bath.x, z: bath.z, fn: (b) => bathThings(b, bath.r) }], here);
  const row = (x: number, z: number, long: number, turn: number, low: number, high: number, deep = 3, end = far): void => yard.raise([{ x: X + x, z: Z + z, turn, fn: (b) => columnBank(b, long, low, high, deep) }], end);
  row(-14, -30.0, 18.5, 0, 0.9, 3.6, 4); row(14, -30.0, 18.5, 0, 0.8, 3.2, 4); row(-36, -28.0, 22, 0, 0.7, 2.6); row(35.5, -26.0, 21, 0, 0.8, 3.0);
  row(-47.9, -16, 22, W, 0.6, 1.8, 2); row(47.0, -14.5, 21, -W, 0.6, 2.0, 2);
  for (const s of [-1, 1]) row(s * 4.0, -33.6, 6.6, -s * W, 2.2, 5.4, 4);
  yard.raise(COLUMN_CLUMPS.map(([x, z, q, h]) => ({ x, z, fn: (b: TownBuilder) => clump(b, q, h) })), far);

  // ---- Blackglass Field
  for (const [x, z, q, h] of GLASS_SPIRES) yard.raise([{ x, z, fn: (b) => spire(b, q, h) }], far);
  { // more of them on the slopes, where nobody goes
    const list: [number, number, number][] = [[-26.4, -43, 1.0], [-27.6, -51, 1.5], [-26, -61, 1.2], [26.6, -46, 1.4], [27.8, -52, 1.0], [-14, -69.6, 1.3], [13.4, -69.4, 1.5], [-9, -34.6, 0.8], [10.6, -34.2, 1.0]];
    list.forEach(([x, z, s]) => yard.raise([{ x: X + x, y: volcanoHeight(X + x, Z + z) - 0.3, z: Z + z, fn: (b) => spire(b, s, s * 4.4) }], phone ? 70 : 1e9));
  }

  // ---- the crater
  yard.raise([{ x: X, z: Z - 66.4, fn: (b) => craterGate(b, 4.0, 5.0) }], far);
  for (const s of [-1, 1]) {
    row(s * 4.05, -69.6, 5.0, -s * W, 1.6, 4.6, 4); row(s * 4.05, -76.9, 9.6, -s * W, 0.5, 0.9, 2);
    row(s * 13.05, -95, 26.5, -s * W, 0.55, 0.22, 2); row(s * 8.7, -81.95, 9.0, Math.PI, 0.55, 0.22, 2);
  }
  row(0, -108.05, 26.5, 0, 0.6, 0.25, 2);
  yard.raise(EMBER_BOWLS.map(([x, z]) => ({ x, z, fn: emberBowl })), here);
  yard.raise([{ x: TEA_TABLE.x, z: TEA_TABLE.z, fn: (b) => teaTable(b, TEA_TABLE.w, TEA_TABLE.d) }], here);
  // rocks that came down into the lake and never sank
  for (let i = 0; i < (phone ? 8 : 16); i++) { const a = r() * 6.283, q = 19.4 + r() * 4.4, x = CRATER.x + Math.sin(a) * q, z = CRATER.z + Math.cos(a) * q; if (Math.abs(x - X) < 6 && z > CRATER.z) continue; const s = 0.7 + r() * 1.3; yard.raise([{ x, y: -1.35, z, turn: r() * 6, fn: (b) => (r() < 0.5 ? clump(b, s, s * 1.6, 0.36) : lump(b, s, 1.1)) }], here); }
  for (const f of LAVA_FALLS) yard.raise([-1, 1].flatMap((s) => [0, 1, 2].map((k) => { const o = s * (f.w * 0.55 + 0.5 + k * 0.35), y = k * f.h * 0.33; return { x: f.x + Math.cos(f.turn) * o + Math.sin(f.turn) * (1.0 - k * 0.7), y: y - 0.8, z: f.z - Math.sin(f.turn) * o + Math.cos(f.turn) * (1.0 - k * 0.7), turn: r() * 6, fn: (b: TownBuilder) => lump(b, f.w * 0.17 + 0.5, 1.7) }; })), far);

  // ---- what grows and what lies about, in squares of 24 m
  const cells = new Map<string, Thing[]>();
  const put = (t: Thing): void => { const key = `${Math.floor(t.x / 24)},${Math.floor(t.z / 24)}`, of = cells.get(key) ?? []; cells.set(key, of); of.push(t); };
  const taken: [number, number, number][] = VOLCANO_HOUSES.map((q) => [q.x, q.z, 5.4]);
  for (const [x, z] of [[-32.2, 13], [-32.8, 22.4], [32.2, 13.2], [32.8, 23], [32, 33], [32.8, 42], [-42.2, 17.4], [42.6, 18], [43.2, 28.6], [42.6, 38.4]]) taken.push([X + x, Z + z, 5.6]);
  const free = (x: number, z: number, own: number): boolean => taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + own);
  const spread = (count: number, own: number, land: { minX: number; maxX: number; minZ: number; maxZ: number }, where: (x: number, z: number) => number | null, use: (x: number, y: number, z: number) => void): void => {
    for (let i = 0, tries = 0; i < count && tries < count * 50; tries++) {
      const x = land.minX + r() * (land.maxX - land.minX), z = land.minZ + r() * (land.maxZ - land.minZ), y = where(x, z);
      if (y === null || !free(x, z, own)) continue;
      taken.push([x, z, own]);
      use(x, y, z);
      i++;
    }
  };
  /** Between `low` and `high` metres from level ground, off the lava; `soil` = not on bare rock. */
  const wild = (low: number, high: number, soil: boolean, dry_ = 4) => (x: number, z: number): number | null => {
    const a = awayFromLevel(x, z);
    if (a < low || a > high || riverAt(x, z).d < dry_ || fromCrater(x, z) < CRATER.r + 9 || (x < SCORIA_MOUTH.x + 2 && x > SCORIA_MOUTH.x - 8 && Math.abs(z - SCORIA_MOUTH.z) < 4)) return null;
    const l = layAt(x, z);
    return (soil && l.rock > 0.45) || l.h > 14 ? null : l.h - 0.06;
  };
  const near = { minX: X - 70, maxX: X + 70, minZ: Z - 72, maxZ: Z + 74 }, wide = { minX: X - 130, maxX: X + 130, minZ: Z - 40, maxZ: Z + 125 };
  const leaves = (): [number, number, number] => { const k = r(); return k < 0.40 ? [2.6, 0.62, 0.22] : k < 0.66 ? [2.5, 1.10, 0.30] : k < 0.84 ? [1.6, 1.30, 0.46] : [2.0, 0.40, 0.26]; };
  if (grown) {
    const plant = (count: number, own: number, where: (x: number, z: number) => number | null, size: [number, number], land: typeof near, woods: boolean): void => spread(count, own, land, where, (x, y, z) => { const kind = r() < 0.25 ? 'oak' : 'birch'; trees.push({ x, y: y - 0.1, z, scale: size[0] + r() * size[1], turn: r() * 6.283, woods, kind, tint: leaves() }); });
    plant(46, 2.4, wild(1.6, 26, true, 6), [0.55, 0.45], near, false);
    plant(90, 2.8, wild(20, 90, true, 10), [0.7, 0.6], wide, true);
  } else {
    const plant = (count: number, own: number, where: (x: number, z: number) => number | null, low: number, more: number, land: typeof near): void => spread(count, own, land, where, (x, y, z) => { const h = low + r() * more; put({ x, y, z, turn: r() * 6, fn: (b) => emberTree(b, h) }); });
    plant(phone ? 30 : 46, 2.2, wild(1.6, 26, true, 6), 3.6, 2.6, near);
    plant(phone ? 26 : 60, 3.0, wild(20, 70, true, 10), 5, 4, wide);
  }
  const k = phone ? 0.42 : 1, isRed = (x: number, z: number): boolean => x > X + 22 && z < Z + 2 && z > Z - 34;
  spread(84 * k, 0.9, near, wild(0.5, 16, false, 2.6), (x, y, z) => { const s = 0.35 + r() ** 2 * 1.4; put({ x, y, z, turn: r() * 6, fn: (b) => lump(b, s, 0.7 + r() * 0.4) }); });
  spread(70 * k, 0.8, near, wild(0.4, 14, true, 3), (x, y, z) => { const s = 0.35 + r() * 0.5, red = isRed(x, z) || r() < 0.18; put({ x, y, z, turn: r() * 6, fn: (b) => cushion(b, s, red) }); });
  spread(44 * k, 0.9, near, wild(0.5, 14, true, 3), (x, y, z) => { const s = 0.5 + r() * 0.6; put({ x, y, z, turn: r() * 6, fn: (b) => scrub(b, s) }); });
  // small heaps of flat stones that walkers leave
  for (const [x, z] of [[-6.4, -11.2], [7.0, -16.6], [27, -4.4], [-27.4, -5.4], [38, -24.6], [-6.8, -41.4]]) put({ x: X + x, y: 0, z: Z + z, turn: r() * 6, fn: (b) => { for (let i = 0; i < 5; i++) b.moved((r() - 0.5) * 0.05, i * 0.13, (r() - 0.5) * 0.05, r() * 6, () => lump(b, 0.24 - i * 0.035, 0.42, 1.3)); } });
  for (const list of cells.values()) yard.raise(list, phone ? 78 : 190);
  group.add(yard.group);

  let wood: RealisticTrees | null = null;
  if (grown && trees.length) {
    wood = createRealisticTrees(trees);
    if (wood) group.add(wood.group);
  }

  // ---- tall grass: straw and green with red heads at the springs, crimson on the moss, dark between the glass
  const outside = { count: fine ? 9000 : phone ? 900 : 2400, land: { minX: X - 60, maxX: X + 60, minZ: Z - 34, maxZ: Z + 66 }, size: [0.20, 0.36] as [number, number], grows: (x: number, z: number): boolean => { const a = awayFromPaths(x, z); if (a > 30 || a < 0.15 || riverAt(x, z).d < 2.6 || fromCrater(x, z) < 60) return false; if (HOT_POOLS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 1.2)) return false; const l = layAt(x, z); return l.rock < 0.35 && !l.hot; } };
  const nothing = { ...outside, count: 0 };
  const lawn = (name: string, ids: (id: string) => boolean, seed: number, root: string, tip: string, plume: string, loose = nothing) => createTufts({ name, fine, phone, patches: VOLCANO_PATCHES.filter((p) => ids(p.id)), height: volcanoHeight, seed, plumes: true, root, tip, plume, loose });
  const tufts = [
    lawn('springs', (id) => id.startsWith('grass-ps') && id !== 'grass-ps-4', 241, fine ? 'vec3(0.040, 0.046, 0.012)' : 'vec3(0.15, 0.18, 0.05)', fine ? 'vec3(0.215, 0.200, 0.046)' : 'vec3(0.62, 0.60, 0.20)', fine ? 'vec3(0.50, 0.085, 0.030)' : 'vec3(0.88, 0.28, 0.12)', outside),
    lawn('redmoss', (id) => id === 'grass-ps-4', 242, fine ? 'vec3(0.050, 0.020, 0.012)' : 'vec3(0.22, 0.09, 0.05)', fine ? 'vec3(0.290, 0.090, 0.036)' : 'vec3(0.72, 0.30, 0.14)', fine ? 'vec3(0.62, 0.34, 0.090)' : 'vec3(0.95, 0.66, 0.24)'),
    lawn('ashgrass', (id) => id.startsWith('grass-bg'), 243, fine ? 'vec3(0.018, 0.017, 0.020)' : 'vec3(0.09, 0.085, 0.10)', fine ? 'vec3(0.150, 0.128, 0.105)' : 'vec3(0.42, 0.37, 0.34)', fine ? 'vec3(0.56, 0.135, 0.030)' : 'vec3(0.95, 0.42, 0.12)'),
  ];
  for (const t of tufts) group.add(t.group);
  group.updateMatrixWorld(true);
  group.traverse((o) => { if (!(o as THREE.InstancedMesh).isInstancedMesh) o.matrixAutoUpdate = false; });

  let last = 0;
  return {
    yard,
    glow: lavaLamps(),
    update(elapsed, actors) {
      const dt = Math.min(0.1, Math.max(0, elapsed - last));
      last = elapsed;
      volcanoLight.time.value = elapsed % 4000;
      volcanoDamp.value = wetUniform.value;
      if (!fine) townLight.time.value = elapsed;
      const pressing: { x: number; z: number }[] = actors.fight ? [] : [actors.hero];
      for (const p of [actors.ally, actors.foe, ...actors.roamers]) if (p && pressing.length < 6) pressing.push(p);
      for (const t of tufts) t.press(elapsed, pressing, actors.fight, dt);
      if (fine) volcanoFeet.value.forEach((v, i) => {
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
      liquids.dispose();
      yard.dispose();
      wood?.dispose();
      for (const t of tufts) t.dispose();
    },
  };
}

export function createVolcano(phone: boolean): Volcano {
  const group = new THREE.Group();
  group.name = 'Volcano';
  group.visible = false;
  group.userData.noGrassBake = true;
  let built: Built | null = null, job: Promise<void> | null = null, gone = false;
  return {
    group,
    get ready() { return built !== null; },
    get lamps() { return built?.yard.lights ?? []; },
    get windows() { return built ? [...built.yard.windows, ...built.glow] : []; },
    prepare() {
      job ??= Promise.resolve().then(() => { if (!gone) built = build(group, phone); }).catch((err) => { console.error('The volcano could not be built.', err); });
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

/** The mouth of the lava tube beside the road through Ember Pass, where Bruna waits. */
export function createLavaTube(): { group: THREE.Group; look(eye: THREE.Vector3): void; dispose(): void } {
  const yard = new Yard('Volcano');
  yard.raise([{ x: PASS_MOUTH.x, y: 0, z: PASS_MOUTH.z, turn: PASS_MOUTH.turn, fn: (b) => {
    mound(b, 13, 8.5, 5.6, 2.9, b.fine ? LAVA_ROCK : [0.42, 0.33, 0.30], b.fine ? 0.35 : 0.1);
    tubeMouth(b, 3.9, 3.7, b.fine ? 6 : 1.3); // on phones the foot of the hills begins right behind it
  } }], 95);
  yard.group.name = 'LavaTube';
  return { group: yard.group, look: (eye) => yard.look(eye), dispose: () => { yard.group.removeFromParent(); yard.dispose(); } };
}

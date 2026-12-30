import * as THREE from 'three';
import { COURT_PILLARS, DRUM_STAND, FOREST_ARCH, HALL_FIRES, HALL_PILLARS, JUNGLE_ARCH, JUNGLE_BRIDGES, JUNGLE_GIANTS, JUNGLE_HOUSES, JUNGLE_LAMPS, JUNGLE_LAND, JUNGLE_PATCHES, JUNGLE_ROCKS, JUNGLE_SIGNS, JUNGLE_STALL, JUNGLE_STATUES, LOOM, TEMPLE_HALL } from '../../data/jungle';
import type { NightLamp } from '../../rendering/nightLight';
import { REALISTIC } from '../../rendering/quality';
import { wetUniform } from '../../rendering/pbrSurfaces';
import type { AtmosphereState } from '../atmosphere';
import type { DesertActors } from '../desert';
import { palm, signOfTheHealer, stall, stone } from '../desert/structures';
import { fbm, seeded } from '../desert/land';
import { fern, jungle } from '../isles/structures';
import { createRealisticTrees, treesReady, type RealisticTrees, type TreeSpot } from '../realisticTrees';
import { V, type TownBuilder } from '../town/craft';
import { townLight, townPhotosReady } from '../town/surfaces';
import { createTufts } from '../tufts';
import { Yard } from '../yard';
import { createJungleGround, jungleDamp, jungleFeet, jungleLight } from './ground';
import { awayFromLand, awayFromPaths, awayFromTemple, CLIFF_TOP, jungleHeight, LAND, layAt, onRoad, ravineAt, RIVER, X, Z } from './land';
import { capstones, deadLog, drumStand, giant, guardian, jungleLamp, liana, loom, MOSSROCK, orchid, parapet, pillar, plainTree, root, rootArch, ropeBridge, roundHouse, rubble, sign, stairs, templeGate, vine } from './structures';
import { createJungleWater } from './water';

/**
 * The Emerald Deep: Lianaford on both sides of its ravine, the Emerald Tangle with the falls and Orchid
 * Hollow, the long bridge, the Temple of Roots and Heartwood Hall. Built once, when Pathfinder Wren first
 * leads there (or when a saved game wakes up there). Phones and the classic look get the same places with
 * fewer corners, rounder trees and plain colours.
 */

export interface Jungle {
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
interface Built { yard: Yard; update: Jungle['update']; prepareFrame: Jungle['prepareFrame']; dispose(): void }

function build(group: THREE.Group, phone: boolean): Built {
  const fine = REALISTIC && townPhotosReady(), grown = fine && treesReady();
  const ground = createJungleGround(phone), water = createJungleWater(fine, phone);
  group.add(ground.group, water.group);
  const yard = new Yard('Jungle'), r = seeded(1207), trees: TreeSpot[] = [];
  const far = phone ? 80 : 1e9;

  // ---- the village
  for (const q of JUNGLE_BRIDGES) yard.raise([{ x: q.x, z: q.z, fn: (b) => ropeBridge(b, Math.min(q.w, q.d), Math.max(q.w, q.d), q.w > q.d) }]);
  JUNGLE_HOUSES.forEach((h, i) => yard.raise([{ x: h.x, z: h.z, fn: (b) => roundHouse(b, h, i) }], far));
  const healer = JUNGLE_HOUSES[0];
  yard.raise([{ x: healer.x + healer.w / 2 + 0.5, z: healer.z + healer.d / 2 - 0.6, fn: signOfTheHealer }, { x: JUNGLE_STALL.x, z: JUNGLE_STALL.z, fn: (b) => stall(b, JUNGLE_STALL.d, JUNGLE_STALL.w, JUNGLE_STALL.cloth, 0) }]);
  yard.raise([{ x: DRUM_STAND.x, z: DRUM_STAND.z, fn: drumStand }]);
  yard.raise([{ x: LOOM.x, z: LOOM.z, fn: loom }]);
  yard.raise([{ x: JUNGLE_ARCH.x, z: JUNGLE_ARCH.z, turn: JUNGLE_ARCH.turn, fn: (b) => rootArch(b) }]);
  for (let i = 0; i < JUNGLE_LAMPS.length; i += 3) yard.raise(JUNGLE_LAMPS.slice(i, i + 3).map(([x, z]) => ({ x, z, turn: Math.abs(z - (Z - 5.8)) < 0.2 || Math.abs(z - (Z - 0.8)) < 0.2 ? (z < Z - 3 ? 0 : Math.PI) : x > X ? -Math.PI / 2 : Math.PI / 2, fn: jungleLamp })));
  JUNGLE_SIGNS.forEach((s) => yard.raise([{ x: s.x, z: s.z, turn: s.x < X ? 0.3 : -0.3, fn: sign }]));

  // ---- the great trees; computers give them the crowns of grown trees
  for (const [x, z, q] of JUNGLE_GIANTS) {
    const high = 15 + r() * 4;
    yard.raise([{ x, z, turn: r() * 6, fn: (b) => giant(b, q, high, !grown) }]);
    if (grown) for (let k = 0; k < 4; k++) { const a = k * 1.571 + r(), o = k ? q * 1.9 : 0; trees.push({ x: x + Math.sin(a) * o, y: high - 3.6 + r() * 1.4, z: z + Math.cos(a) * o, scale: 1.05 + r() * 0.35, turn: r() * 6, woods: true, kind: 'oak' }); }
  }

  // ---- the temple
  COURT_PILLARS.forEach(([x, z, whole]) => yard.raise([{ x, z, fn: (b) => pillar(b, whole, 3.4, z) }], 110));
  HALL_PILLARS.forEach(([x, z]) => yard.raise([{ x, z, fn: (b) => pillar(b, true, 4.3, Math.atan2(TEMPLE_HALL.x - x, TEMPLE_HALL.z - z)) }], 110));
  yard.raise(HALL_FIRES.map(([x, z]) => ({ x, z, fn: (b: TownBuilder) => pillar(b, true, 1.3, z) })), 110);
  yard.raise(JUNGLE_STATUES.slice(0, 2).map(([x, z, t], i) => ({ x, z, turn: t, fn: (b: TownBuilder) => guardian(b, i % 2) })), 110);
  yard.raise(JUNGLE_STATUES.slice(2).map(([x, z, t], i) => ({ x, z, turn: t, fn: (b: TownBuilder) => guardian(b, (i + 1) % 2) })), 110);
  const { court, hall, gate } = JUNGLE_LAND;
  yard.raise([{ x: X, z: (gate.minZ + gate.maxZ) / 2 + 0.2, fn: (b) => templeGate(b, gate.maxX - X, 5.0) }], 140);
  // a low wall along the ravine, open where the bridge arrives
  yard.raise([-1, 1].map((s) => ({ x: X + s * 10.6, z: court.maxZ + 0.02, fn: (b: TownBuilder) => parapet(b, 16.4) })), 110);
  // the top course of the walls round court and hall, where they still stand
  for (const box of [court, hall]) for (const s of [-1, 1]) {
    const long = box.maxZ - box.minZ - (box === court ? 3 : 0), mz = (box.maxZ + box.minZ - (box === court ? 3 : 0)) / 2, x = (s > 0 ? box.maxX : box.minX) + s * 0.95;
    yard.raise([{ x, z: mz, turn: -s * Math.PI / 2, fn: (b) => capstones(b, long, (q) => jungleHeight(x + s * 0.2, mz + s * q)) }], 130);
  }
  // behind the Warden: the stair, and the tree that one seed became
  const top = jungleHeight(X, hall.minZ - 12.4), run = 10.2;
  yard.raise([{ x: X, z: hall.minZ - 0.35, fn: (b) => stairs(b, 5.4, 6 * 1.42, run, 18) }], 160);
  const seedAt = { x: X, z: hall.minZ - 15.6 };
  yard.raise([{ x: seedAt.x, y: top - 0.4, z: seedAt.z, turn: 0.4, fn: (b) => giant(b, 3.5, 13.5, !grown) }], 260);
  if (grown) for (let k = 0; k < 13; k++) { const a = k * 2.4, o = k ? 3 + k * 0.7 : 0; trees.push({ x: seedAt.x + Math.sin(a) * o, y: top + 9.4 - o * 0.16 + r() * 2.0, z: seedAt.z + Math.cos(a) * o * 0.8, scale: 1.3 + r() * 0.5, turn: r() * 6, woods: true, kind: 'oak' }); }
  // its roots come down the steps and over the walls
  const over = (x: number, z: number, lift: number): THREE.Vector3 => V(x, Math.max(0, jungleHeight(x, z)) + lift, z);
  yard.raise([{ x: 0, z: 0, fn: (b) => {
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
      const x0 = X + s * (2.0 + k * 0.6), spread = 1.2 + k * 1.75, z0 = seedAt.z + 2.4 - k * 0.4, line: THREE.Vector3[] = [];
      for (let i = 0; i <= 9; i++) { const t = i / 9; line.push(over(x0 + s * spread * t ** 0.8 + Math.sin(i * 1.7 + k) * 0.35, z0 + (hall.minZ + 1.6 - z0) * t * (1 - k * 0.05), 0.14 - 0.1 * t)); }
      root(b, line, 0.52 - k * 0.06, 0.12);
    }
  } }], 160);
  // roots over the walls of court and hall
  const wallRoots: Thing[] = [];
  for (let k = 0; k < (phone ? 9 : 17); k++) {
    const s = k % 2 ? 1 : -1, inHall = k % 3 !== 0, box = inHall ? hall : court, z = box.minZ + 4 + r() * (box.maxZ - box.minZ - 8), x = s > 0 ? box.maxX : box.minX, w = 0.16 + r() * 0.2;
    wallRoots.push({ x: 0, y: 0, z: 0, fn: (b) => { const line: THREE.Vector3[] = []; for (let i = 0; i <= 7; i++) { const t = i / 7, xx = x + s * (4.6 - 5.1 * t); line.push(over(xx, z + Math.sin(i * 1.3 + k) * 0.5 + t * 0.6, 0.1)); } root(b, line, w, w * 0.4); } });
  }
  for (let i = 0; i < wallRoots.length; i += 4) yard.raise(wallRoots.slice(i, i + 4), 120);

  // ---- what grows and what lies about, in squares of 24 m
  const cells = new Map<string, Thing[]>();
  const put = (t: Thing): void => { const key = `${Math.floor(t.x / 24)},${Math.floor(t.z / 24)}`, of = cells.get(key) ?? []; cells.set(key, of); of.push(t); };
  JUNGLE_ROCKS.forEach((q, i) => put({ x: q.x, y: 0, z: q.z, fn: i > 2 ? (b) => rubble(b, q.w, q.d, q.h) : (b) => { stone(b, q.w * 0.54, (q.h / (q.w * 0.54)) * 0.72, MOSSROCK, 0.62); for (let k = 0; k < (b.fine ? 6 : 2); k++) vine(b, V((b.rnd() - 0.5) * q.w * 0.7, q.h * 0.82, (b.rnd() - 0.5) * q.d * 0.6), 0.5 + b.rnd() * 0.7, 1.2); } }));
  const taken: [number, number, number][] = [...JUNGLE_HOUSES, JUNGLE_STALL, DRUM_STAND, LOOM, ...JUNGLE_ROCKS].map((q) => [q.x, q.z, Math.max(q.w, q.d) * 0.62] as [number, number, number]);
  for (const [x, z, q] of JUNGLE_GIANTS) taken.push([x, z, q * 1.5]);
  for (const [x, z] of [...JUNGLE_LAMPS, ...COURT_PILLARS, ...JUNGLE_STATUES]) taken.push([x, z, 1.1]);
  for (const q of JUNGLE_SIGNS) taken.push([q.x, q.z, 1.0]);
  taken.push([X, JUNGLE_ARCH.z + 3.4, 4.6], [seedAt.x, seedAt.z, 6.5]);
  const free = (x: number, z: number, own: number): boolean => taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + own);
  const scatter = (count: number, own: number, where: (x: number, z: number) => number | null, fn: () => (b: TownBuilder) => void, keep = true, land = LAND): void => {
    for (let i = 0, tries = 0; i < count && tries < count * 60; tries++) {
      const x = land.minX + r() * (land.maxX - land.minX), z = land.minZ + r() * (land.maxZ - land.minZ), y = where(x, z);
      if (y === null || !free(x, z, own)) continue;
      if (keep) taken.push([x, z, own]);
      put({ x, y, z, turn: r() * 6.283, fn: fn() });
      i++;
    }
  };
  /** On earth between `low` and `high` metres from where people walk, away from the ravines. */
  const earth = (low: number, high: number, clear = 0.8, temple = 7) => (x: number, z: number): number | null => {
    const a = awayFromPaths(x, z);
    if (a < low || a > high || ravineAt(x, z) < clear || awayFromTemple(x, z) < temple || (z > Z + 56 && Math.abs(x - X) < 5.5 && low < 8)) return null;
    const l = layAt(x, z);
    return l.h > -0.1 && l.rock < 0.5 && l.hewn < 0.5 ? l.h - 0.06 : null;
  };
  const k = phone ? 0.45 : 1;
  // the wood itself: a wall of trees round everything, then hills of them
  const near = { minX: X - 60, maxX: X + 62, minZ: LAND.minZ, maxZ: LAND.maxZ };
  if (grown) {
    const plant = (count: number, own: number, where: (x: number, z: number) => number | null, size: [number, number], land = LAND): void => {
      for (let i = 0, tries = 0; i < count && tries < count * 50; tries++) {
        const x = land.minX + r() * (land.maxX - land.minX), z = land.minZ + r() * (land.maxZ - land.minZ), y = where(x, z);
        if (y === null || !free(x, z, own)) continue;
        taken.push([x, z, own]);
        trees.push({ x, y: y - 0.15, z, scale: size[0] + r() * size[1], turn: r() * 6.283, woods: true, kind: 'oak' });
        i++;
      }
    };
    plant(150, 1.6, earth(2.4, 12, 1.4), [0.95, 0.5], near);
    plant(190, 2.6, earth(11, 60, 2.4), [1.15, 0.75], { minX: X - 105, maxX: X + 105, minZ: Z - 150, maxZ: Z + 105 });
    plant(60, 3.4, earth(50, 120, 4), [1.7, 0.9], { minX: X - 150, maxX: X + 150, minZ: Z - 190, maxZ: Z + 150 });
  } else {
    scatter(phone ? 95 : 150, 1.9, earth(2.6, 26, 1.8), () => { const h = 7.5 + r() * 5; return (b) => plainTree(b, h); }, true, near);
    scatter(phone ? 60 : 110, 3.2, earth(24, 80, 3), () => { const h = 11 + r() * 7; return (b) => plainTree(b, h); }, true, { minX: X - 110, maxX: X + 110, minZ: Z - 150, maxZ: Z + 110 });
  }
  // tree ferns and palms at the edge of the clearings, broad leaves and ferns under them
  scatter(44 * (phone ? 0.7 : 1), 1.3, (x, z) => (z > Z + 38 && Math.abs(x - X) < 9 ? null : earth(1.3, 9, 0.9, 3)(x, z)), () => { const h = 2.6 + r() * 4.4; return (b) => palm(b, h); }, true, near);
  scatter(190 * k, 0.9, earth(0.6, 9, 0.5, 1.5), () => { const s = 0.8 + r() * 1.3; return (b) => jungle(b, s); }, true, near);
  scatter(150 * k, 0.6, earth(0.35, 8, 0.3, 1), () => { const s = 0.6 + r() * 0.9; return (b) => fern(b, s); }, true, near);
  scatter(24 * k, 1.1, earth(0.7, 9, 0.6), () => { const s = 0.4 + r() ** 2 * 1.4; return (b) => stone(b, s, 0.8, MOSSROCK, 0.6); }, true, near);
  scatter(16 * k, 1.4, earth(0.9, 7, 0.8), () => { const l = 1.8 + r() * 2.6; return (b) => deadLog(b, l); }, true, near);
  // ferns that hold on to the lip and the walls of the ravines
  scatter(120 * k, 0.5, (x, z) => { const q = ravineAt(x, z); if (q > 0.7 || q < -1.1 || awayFromPaths(x, z) < 0.25) return null; const l = layAt(x, z); return l.h > RIVER + 0.6 ? l.h - 0.1 : null; }, () => { const s = 0.5 + r() * 0.7; return (b) => fern(b, s); }, false, near);
  // rocks in the river, and at the foot of the falls
  scatter(46 * k, 0.9, (x, z) => { const h = jungleHeight(x, z); return h < RIVER - 0.5 && ravineAt(x, z) > -3.4 ? Math.max(h, RIVER - 0.75) : null; }, () => { const s = 0.5 + r() ** 2 * 1.3; return (b) => stone(b, s, 0.75, [0.40, 0.41, 0.36], 0.35); }, true, near);
  // orchids: all over the hollow, a few elsewhere
  scatter(46 * (phone ? 0.6 : 1), 0.5, (x, z) => (awayFromLand(x, z) < 1.6 && !onRoad(x, z) && JUNGLE_PATCHES.every((p) => Math.abs(x - p.x) > p.w / 2 + 0.3 || Math.abs(z - p.z) > p.d / 2 + 0.3) ? jungleHeight(x, z) - 0.03 : null), () => { const s = 0.7 + r() * 0.5; return (b) => orchid(b, s); }, true, { minX: X + 26, maxX: X + 48, minZ: Z - 18, maxZ: Z + 10 });
  scatter(20 * k, 0.5, earth(0.2, 3, 0.4, 1), () => { const s = 0.6 + r() * 0.5; return (b) => orchid(b, s); }, true, near);
  // creepers down the walls of the temple
  scatter(90 * k, 0.4, (x, z) => { const a = awayFromTemple(x, z); return a > 0.62 && a < 1.0 && z < court.maxZ - 1.5 && jungleHeight(x, z) > 1.2 ? jungleHeight(x, z) : null; }, () => { const long = 0.8 + r() * 1.9; return (b) => { for (let i = 0; i < 3; i++) { const a = b.rnd() * 6.28; vine(b, V(Math.sin(a) * 0.55, 0.06, Math.cos(a) * 0.55), long * (0.6 + b.rnd() * 0.4), 1.25); } }; }, false, { minX: X - 24, maxX: X + 24, minZ: Z - 98, maxZ: Z - 34 });
  scatter(46 * k, 0.6, (x, z) => { const a = awayFromTemple(x, z); return a > 0.9 && a < 7 && z < court.maxZ - 1 ? jungleHeight(x, z) - 0.06 : null; }, () => { const s = 0.5 + r() * 0.8, f = r() < 0.6; return (b) => (f ? fern(b, s) : jungle(b, s)); }, true, { minX: X - 27, maxX: X + 27, minZ: Z - 108, maxZ: Z - 34 });
  for (const list of cells.values()) yard.raise(list, phone ? 72 : 170);
  // lianas from side to side over the ravine and between the great trees, far above everybody's head
  const lines: [THREE.Vector3, THREE.Vector3, number][] = [
    [V(X - 7.6, 11, Z + 14.6), V(X - 13.6, 11.6, Z - 3.4), 2.2], [V(X - 13.6, 10, Z - 3.4), V(X + 14.6, 11, Z - 15.4), 3.0], [V(X - 7.6, 12, Z + 14.6), V(X + 21, 9.5, Z + 10), 2.6],
    [V(X + 14.6, 10, Z - 15.4), V(X + 42, 11, Z + 3.6), 3.4], [V(X - 35.4, 10.5, Z - 14.6), V(X - 58, CLIFF_TOP + 3, Z - 22), 2.0], [V(X - 13.6, 11, Z - 3.4), V(X - 35.4, 11, Z - 14.6), 2.8],
  ];
  lines.forEach(([a, c, sag]) => yard.raise([{ x: 0, z: 0, fn: (b) => liana(b, a, c, sag, 0.075) }], phone ? 60 : 140));
  group.add(yard.group);

  // ---- grown trees (computers)
  let wood: RealisticTrees | null = null;
  if (grown && trees.length) {
    wood = createRealisticTrees(trees);
    if (wood) group.add(wood.group);
  }

  // ---- tall grass
  const outside = { count: fine ? 12000 : phone ? 1300 : 3200, land: near, size: [0.24, 0.40] as [number, number], grows: (x: number, z: number): boolean => { const a = awayFromPaths(x, z), l = layAt(x, z); return l.rock < 0.4 && l.hewn < 0.5 && l.h > -0.05 && a < 9 && ravineAt(x, z) > 0.2 && !onRoad(x, z) && fbm(x * 0.2 + 30, z * 0.2) > (a > 0 ? 0.34 : 0.47) && free(x, z, 0); } };
  const nothing = { ...outside, count: 0 };
  const lawn = (name: string, zone: string, seed: number, root_: string, tip: string, plume: string, plumes: boolean, loose = nothing) => createTufts({ name, fine, phone, patches: JUNGLE_PATCHES.filter((p) => p.zone === zone), height: jungleHeight, seed, plumes, root: root_, tip, plume, loose });
  const tufts = [
    lawn('jungle', 'emerald-tangle', 121, fine ? 'vec3(0.014, 0.050, 0.014)' : 'vec3(0.05, 0.17, 0.05)', fine ? 'vec3(0.075, 0.215, 0.040)' : 'vec3(0.25, 0.55, 0.13)', fine ? 'vec3(0.34, 0.150, 0.075)' : 'vec3(0.86, 0.56, 0.30)', true, outside),
    lawn('ruin', 'root-court', 122, fine ? 'vec3(0.022, 0.050, 0.014)' : 'vec3(0.08, 0.17, 0.05)', fine ? 'vec3(0.120, 0.200, 0.045)' : 'vec3(0.38, 0.52, 0.16)', fine ? 'vec3(0.50, 0.36, 0.08)' : 'vec3(0.90, 0.72, 0.30)', true),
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
      jungleLight.time.value = elapsed % 1000;
      jungleDamp.value = wetUniform.value;
      if (!fine) townLight.time.value = elapsed;
      const pressing: { x: number; z: number }[] = actors.fight ? [] : [actors.hero];
      for (const p of [actors.ally, actors.foe, ...actors.roamers]) if (p && pressing.length < 6) pressing.push(p);
      for (const t of tufts) t.press(elapsed, pressing, actors.fight, dt);
      if (fine) jungleFeet.value.forEach((v, i) => {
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
      water.dispose();
      yard.dispose();
      wood?.dispose();
      for (const t of tufts) t.dispose();
    },
  };
}

export function createJungle(phone: boolean): Jungle {
  const group = new THREE.Group();
  group.name = 'Jungle';
  group.visible = false;
  group.userData.noGrassBake = true;
  let built: Built | null = null, job: Promise<void> | null = null, gone = false;
  return {
    group,
    get ready() { return built !== null; },
    get lamps() { return built?.yard.lights ?? []; },
    get windows() { return built?.yard.windows ?? []; },
    prepare() {
      job ??= Promise.resolve().then(() => { if (!gone) built = build(group, phone); }).catch((err) => { console.error('The jungle could not be built.', err); });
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

/** The arch of roots at the western edge of Sunlit Forest, where the old path begins. */
export function createForestArch(phone: boolean): { group: THREE.Group; look(eye: THREE.Vector3): void; dispose(): void } {
  const yard = new Yard('Jungle');
  // the painted hills of the simple picture begin at the edge of the forest: there the arch stands in front of them
  yard.raise([{ x: FOREST_ARCH.x + (phone ? 2.3 : 0), y: 0, z: FOREST_ARCH.z, turn: FOREST_ARCH.turn, fn: (b) => rootArch(b, 4) }], 90);
  yard.group.name = 'ForestArch';
  return { group: yard.group, look: (eye) => yard.look(eye), dispose: () => { yard.group.removeFromParent(); yard.dispose(); } };
}

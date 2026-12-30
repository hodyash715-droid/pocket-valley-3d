import * as THREE from 'three';
import { ARMCHAIR, GIANTS, HOLLOW_BRIDGES, HOLLOW_HOUSES, HOLLOW_LAMPS, HOLLOW_PATCHES, HOLLOW_SIGNS, LIFT_SHAFT, MOLEHILL, MUSHROOM_BEDS, OLD_UMBRELLA, ORE_CART, RING_CAPS, SKYLIGHTS, SOUP_POT } from '../../data/hollow';
import type { NightLamp } from '../../rendering/nightLight';
import { REALISTIC } from '../../rendering/quality';
import type { AtmosphereState } from '../atmosphere';
import type { DesertActors } from '../desert';
import { seeded } from '../desert/land';
import { dripstone, jetty } from '../isles/structures';
import type { TownBuilder } from '../town/craft';
import { signpost } from '../town/props';
import { townLight, townPhotosReady } from '../town/surfaces';
import { createTufts } from '../tufts';
import { Yard } from '../yard';
import { AMBER, Fungi } from './fungi';
import { createHollowGround, hollowFeet, hollowLight } from './ground';
import { awayFromPaths, hollowHeight, inside, lakeAt, layAt, roofShape, TAKEN, X, Z } from './land';
import { armchair, bed, bucketLift, burrow, caveFront, caveLump, cavePillar, crook, hangingRoots, molehill, oreCart, puntBoat, ringGate, soupPot, supperTable, tools, umbrellaStairs, wallWindow, washing } from './structures';
import { createStillmere } from './water';

/**
 * Umber Hollow: the foot of the bucket lift, Diggleby round Old Umbrella, Toadstool Wood, the black lake and the Hall
 * of the Ring, all under one roof of rock. Built once, when Digger Dibble first lets somebody down (or when a saved
 * game wakes up there). The light comes from mushrooms, windows and jars, and by day a little from the holes in the
 * roof; the air itself is empty. Phones and the classic look get the same places with fewer corners and plain colours.
 */

export interface Hollow {
  group: THREE.Group;
  /** Builds it, once. Never rejects. */
  prepare(): Promise<void>;
  readonly ready: boolean;
  readonly lamps: readonly THREE.Vector3[];
  readonly windows: readonly NightLamp[];
  show(on: boolean): void;
  applyAtmosphere(a: AtmosphereState): void;
  update(elapsed: number, actors: DesertActors): void;
  prepareFrame(camera: THREE.PerspectiveCamera, elapsed: number): void;
  dispose(): void;
}

type Thing = { x: number; y: number; z: number; turn?: number; fn: (b: TownBuilder) => void };
interface Built { yard: Yard; glow: NightLamp[]; update: Hollow['update']; prepareFrame: Hollow['prepareFrame']; dispose(): void }

/** Where the rock of a wall reaches height y, on the way from x, z along dx, dz; null when it does not within 16 m. */
function wallAt(x: number, z: number, dx: number, dz: number, y: number): { x: number; z: number } | null {
  for (let s = 0; s < 16; s += 0.2) if (hollowHeight(x + dx * s, z + dz * s) > y) return { x: x + dx * s, z: z + dz * s };
  return null;
}

function build(group: THREE.Group, phone: boolean): Built {
  const fine = REALISTIC && townPhotosReady();
  const yard = new Yard('Hollow'), r = seeded(2612), fungi = new Fungi(fine, phone, seeded(613));
  const far = phone ? 80 : 1e9, here = phone ? 52 : 120;
  const W = Math.PI / 2; // looking east

  // ---- the foot of the lift
  yard.raise([{ x: LIFT_SHAFT.x, z: LIFT_SHAFT.z - 0.9, turn: Math.PI, fn: (b) => bucketLift(b, roofShape(LIFT_SHAFT.x, LIFT_SHAFT.z - 0.9)) }], far);

  // ---- Diggleby: four burrows that are open, fronts in the walls of the cave, and windows high up in the rock
  HOLLOW_HOUSES.forEach((h, k) => {
    yard.raise([{ x: h.x, z: h.z, turn: h.door === 'east' ? W : -W, fn: (b) => burrow(b, { w: h.d, d: h.w, h: h.h, paint: h.paint, trade: h.kind, k }) }], far);
    for (let i = 0; i < 3; i++) fungi.grow('button', { x: h.x + (r() - 0.5) * 1.6, y: h.h - 0.98 - 0.08 * i, z: h.z + (r() - 0.5) * 1.8, r: 0.05, h: 0.35 + r() * 0.4, turn: r() * 6, lean: 0.08, hue: i === 1 ? k % 3 : undefined });
  });
  const fronts: [number, number, number, number][] = [[-10.6, 11, 0, -1], [11.2, 11, 0, -1], [-17.6, 11, 0, -1], [18.4, 11, 0, -1], [-15.4, 40, 0, 1], [16.4, 40, 0, 1], [-22, 25, -1, 0], [22, 25, 1, 0]];
  fronts.forEach(([x, z, dx, dz], k) => {
    const at = wallAt(X + x, Z + z, dx, dz, 1.5);
    if (at) yard.raise([{ x: at.x - dx * 0.5, y: Math.max(0, hollowHeight(at.x - dx * 1.6, at.z - dz * 1.6) - 0.1), z: at.z - dz * 0.5, turn: Math.atan2(-dx, -dz), fn: (b) => caveFront(b, k) }], phone ? 60 : 1e9);
  });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.1, dx = Math.sin(a), dz = Math.cos(a), y = 4.0 + ((i * 1.7) % 1) * 1.2 + (i % 3) * 1.1, at = wallAt(X + dx * 15, Z + 25 + dz * 11, dx, dz, y);
    if (!at || Math.abs(at.x - X) < 6) continue;
    yard.raise([{ x: at.x - dx * 0.35, y, z: at.z - dz * 0.35, turn: Math.atan2(-dx, -dz), fn: (b) => wallWindow(b, 0.34 + (i % 3) * 0.07) }], phone ? 60 : 1e9, 'both');
  }
  fungi.grow('fly', { x: OLD_UMBRELLA.x, y: 0, z: OLD_UMBRELLA.z, r: OLD_UMBRELLA.r, h: OLD_UMBRELLA.h, cap: OLD_UMBRELLA.cap, turn: 0.6, lean: 0.35, big: true });
  yard.raise([{ x: OLD_UMBRELLA.x, z: OLD_UMBRELLA.z, fn: (b) => umbrellaStairs(b, OLD_UMBRELLA.r, 5.6) }], far);
  yard.raise([{ x: SOUP_POT.x, z: SOUP_POT.z, fn: (b) => soupPot(b, SOUP_POT.r) }, { x: X + 14.4, z: Z + 38.6, fn: (b) => supperTable(b, 3.6) }], here);
  yard.raise([{ x: ORE_CART.x, z: ORE_CART.z, fn: (b) => oreCart(b, ORE_CART.w, ORE_CART.d) }, { x: X - 13.8, z: Z + 40.4, turn: 0.4, fn: (b) => washing(b, 3.8) }, { x: X - 6.0, z: Z + 11.0, turn: 2.6, fn: tools }], here);
  for (const q of MUSHROOM_BEDS) {
    yard.raise([{ x: q.x, z: q.z, fn: (b) => bed(b, q.w, q.d) }], here);
    for (let i = 0; i < (phone ? 9 : 17); i++) fungi.grow('button', { x: q.x + (((i + 0.5) / (phone ? 9 : 17)) - 0.5) * (q.w - 0.5), y: 0.33, z: q.z + (i % 2 ? 0.28 : -0.28) + (r() - 0.5) * 0.2, r: 0.05 + r() * 0.03, h: 0.26 + r() * 0.36, turn: r() * 6, lean: 0.05 });
  }
  for (let i = 0; i < HOLLOW_LAMPS.length; i += 3) yard.raise(HOLLOW_LAMPS.slice(i, i + 3).map(([x, z]) => ({ x, z, turn: x > X ? -W : W, fn: crook })), here);
  HOLLOW_SIGNS.forEach((s) => yard.raise([{ x: s.x, z: s.z, turn: s.x < X ? 0.3 : -0.3, fn: signpost }], here));

  // ---- the mushrooms that are as tall as trees
  GIANTS.forEach((g, k) => fungi.grow(g.kind, { x: g.x, y: -0.02, z: g.z, r: g.r, h: g.h, turn: k * 2.1, lean: g.kind === 'puff' || g.kind === 'morel' ? 0 : 0.5 + (k % 3) * 0.3, hue: g.kind === 'bell' ? k % 3 : g.kind === 'lantern' ? AMBER : undefined, big: true }));
  RING_CAPS.forEach((g, k) => fungi.grow(g.kind, { x: g.x, y: -0.02, z: g.z, r: g.r, h: g.h, turn: k, lean: 0.2, hue: g.kind === 'lantern' ? AMBER : undefined, big: true }));

  // ---- the lake: walks of planks, the jetty and its boat
  HOLLOW_BRIDGES.forEach((q, k) => yard.raise([{ x: q.x, z: q.z, fn: (b) => jetty(b, q.w, q.d, k === 2 ? [{ side: -1, from: -2.6, to: 1.2 }] : []) }], far));
  yard.raise([{ x: HOLLOW_BRIDGES[2].x - 2.3, y: -0.42, z: HOLLOW_BRIDGES[2].z - 0.8, turn: 0.10, fn: puntBoat }], here);

  // ---- the hall
  yard.raise([{ x: X, z: Z - 97.2, fn: (b) => ringGate(b, 4.0, 6.0, 15) }], far);
  yard.raise([{ x: ARMCHAIR.x, z: ARMCHAIR.z - 0.3, turn: -0.25, fn: armchair }], here);

  // ---- what hangs, stands and lies in the caves, in squares of 24 m
  const cells = new Map<string, Thing[]>();
  const put = (t: Thing): void => { const key = `${Math.floor(t.x / 24)},${Math.floor(t.z / 24)}`, of = cells.get(key) ?? []; cells.set(key, of); of.push(t); };
  const taken: [number, number, number][] = TAKEN.map(([x, z, q]) => [x, z, q]);
  const free = (x: number, z: number, own: number): boolean => taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + own);
  type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
  const spread = (count: number, own: number, land: Box, where: (x: number, z: number) => number | null, use: (x: number, y: number, z: number, k: number) => void): void => {
    for (let i = 0, tries = 0; i < count && tries < count * 60; tries++) {
      const x = land.minX + r() * (land.maxX - land.minX), z = land.minZ + r() * (land.maxZ - land.minZ), y = where(x, z);
      if (y === null || (own > 0 && !free(x, z, own))) continue;
      if (own > 0) taken.push([x, z, own]);
      use(x, y, z, i);
      i++;
    }
  };
  /** Ground of the cave between `low` and `high` metres from where people walk, on dry land and off the rock. */
  const wild = (low: number, high: number, room = 1.0) => (x: number, z: number): number | null => {
    const a = awayFromPaths(x, z);
    if (a < low || a > high || inside(x, z) < room || lakeAt(x, z) < 1.2 || SKYLIGHTS.some(([hx, hz, q]) => Math.hypot(x - hx, z - hz) < q * 0.5)) return null;
    const l = layAt(x, z);
    return l.rock > 0.35 || l.h > 1.6 ? null : l.h - 0.05;
  };
  const all: Box = { minX: X - 56, maxX: X + 56, minZ: Z - 124, maxZ: Z + 50 }, wood: Box = { minX: X - 56, maxX: X + 56, minZ: Z - 40, maxZ: Z + 4 };
  const k = phone ? 0.42 : 1;
  // columns from floor to roof
  spread(phone ? 6 : 12, 2.4, all, wild(1.9, 12, 2.4), (x, y, z, i) => put({ x, y, z, turn: r() * 6, fn: (b) => cavePillar(b, 0.55 + (i % 4) * 0.16, roofShape(x, z) - y) }));
  // more tall ones behind the ways, most of them in the wood
  const tall = (count: number, land: Box): void => spread(count, 1.7, land, wild(1.4, 14, 1.8), (x, y, z, i) => {
    const h = 2.6 + r() ** 1.4 * 4.6, kind = (['fly', 'bell', 'bell', 'bolete', 'lantern', 'fly', 'morel', 'puff'] as const)[i % 8];
    fungi.grow(kind, { x, y, z, r: kind === 'puff' ? 0.5 + r() * 0.7 : kind === 'morel' ? 0.35 + h * 0.06 : 0.16 + h * 0.075, h: kind === 'puff' ? 1.0 + r() * 0.8 : kind === 'morel' ? h * 0.6 : h, turn: r() * 6.28, lean: kind === 'puff' || kind === 'morel' ? 0 : 0.15 + r() * 0.5, hue: kind === 'bell' ? i % 3 : kind === 'lantern' ? AMBER : undefined, big: true });
  });
  tall(phone ? 16 : 34, wood); tall(phone ? 12 : 26, all);
  // families of small ones
  spread(190 * k, 0.55, all, wild(0.25, 9, 0.6), (x, y, z, i) => {
    const hue = i % 5 < 2 ? i % 3 : i % 9 === 0 ? AMBER : undefined, s = 0.6 + r() * 0.9;
    for (let m = 0, n = 3 + Math.floor(r() * (phone ? 2 : 4)); m < n; m++) { const a = r() * 6.28, q = 0.10 + r() * 0.42, h = (0.18 + r() * 0.42) * s; fungi.grow('button', { x: x + Math.sin(a) * q, y: y - 0.02, z: z + Math.cos(a) * q, r: 0.025 + h * 0.09, h, turn: a, lean: h * 0.25, hue }); }
  });
  // shelves on the walls
  for (let i = 0, tries = 0; i < (phone ? 34 : 86) && tries < 900; tries++) {
    const x = X + (r() - 0.5) * 92, z = Z + 44 - r() * 166, a = r() * 6.28, dx = Math.sin(a), dz = Math.cos(a), y = 0.9 + r() * 4.8;
    if (inside(x, z) < 1.5 || inside(x, z) > 7) continue;
    const at = wallAt(x, z, dx, dz, y);
    if (!at || (Math.abs(at.x - X) < 5.5 && Math.abs(at.z - (Z - 97)) < 4)) continue;
    const hue = i % 4, out = Math.atan2(-dx, -dz);
    for (let m = 0; m < 3; m++) { const o = (m - 1) * 0.55; fungi.grow('shelf', { x: at.x - dx * 0.10 + Math.cos(out) * o, y: y + (m - 1) * 0.42 + r() * 0.2, z: at.z - dz * 0.10 - Math.sin(out) * o, r: 0.34 + r() * 0.42, h: 0.3, turn: out + (r() - 0.5) * 0.4, hue }); }
    i++;
  }
  spread(64 * k, 0.8, all, wild(0.3, 9, 0.5), (x, y, z) => { const s = 0.3 + r() ** 2 * 1.2; put({ x, y, z, turn: r() * 6, fn: (b) => caveLump(b, s, 0.7 + r() * 0.4) }); });
  spread(34 * k, 0.9, all, wild(0.6, 10, 0.8), (x, y, z) => { const long = 0.8 + r() * 1.7; put({ x, y, z, turn: r() * 6, fn: (b) => dripstone(b, long, false) }); });
  // under the roof
  const overhead = (x: number, z: number): number | null => (inside(x, z) < 1.2 || SKYLIGHTS.some(([hx, hz, q]) => Math.hypot(x - hx, z - hz) < q + 1.2) ? null : roofShape(x, z) + 0.15);
  spread(74 * k, 0, all, overhead, (x, y, z) => { const long = Math.min(y - 5.6, 0.9 + r() * 2.8); if (long > 0.5) put({ x, y, z, turn: r() * 6, fn: (b) => dripstone(b, long, true) }); });
  spread(24 * k, 0, all, overhead, (x, y, z) => { const long = Math.min(y - 5.4, 1.4 + r() * 4); if (long > 0.8) put({ x, y, z, turn: r() * 6, fn: (b) => hangingRoots(b, long) }); });
  for (const [hx, hz, q] of SKYLIGHTS) for (let i = 0; i < (phone ? 4 : 7); i++) { const a = i * 0.9 + hx, x = hx + Math.sin(a) * (q + 0.35), z = hz + Math.cos(a) * (q + 0.35); put({ x, y: roofShape(x, z) + 0.2, z, turn: a, fn: (b) => hangingRoots(b, 1.6 + r() * 3.2) }); }
  for (const list of cells.values()) yard.raise(list, phone ? 62 : 150);

  fungi.finish();
  group.add(yard.group, fungi.group);

  // ---- floor, walls and roof, lit by all of that where there is no map of lamplight; the lake
  const jars: NightLamp[] = yard.lights.map((p) => ({ x: p.x, y: p.y, z: p.z, light: [6.4, 3.5, 1.3], reach: 7 }));
  const ground = createHollowGround(phone, [...fungi.lamps, ...yard.windows, ...jars]);
  const lake = createStillmere(fine, phone, [...ground.shore.map((mesh) => ({ mesh, mat: ground.mirrored })), ...fungi.near(Z - 100, Z - 36).map((mesh) => ({ mesh }))], yard.lights);
  group.add(ground.group, lake.group);

  // ---- tall grass of the dark: blue-green in the wood, darker with pale heads at the lake
  const nothing = { count: 0, land: { minX: X - 60, maxX: X + 60, minZ: Z - 34, maxZ: Z + 66 }, size: [0.20, 0.36] as [number, number], grows: (_x: number, _z: number): boolean => false };
  const loose = { ...nothing, count: fine ? 5200 : phone ? 500 : 1500, land: { minX: X - 50, maxX: X + 50, minZ: Z - 58, maxZ: Z + 46 }, grows: (x: number, z: number): boolean => { const a = awayFromPaths(x, z); if (a < 0.2 || a > 9 || inside(x, z) < 0.7 || lakeAt(x, z) < 0.6) return false; const l = layAt(x, z); return l.rock < 0.2 && l.moss > 0.35; } };
  const lawn = (name: string, ids: (id: string) => boolean, seed: number, root: string, tip: string, plume: string, outside: typeof nothing) => createTufts({ name, fine, phone, patches: HOLLOW_PATCHES.filter((p) => ids(p.id)), height: hollowHeight, seed, plumes: true, root, tip, plume, loose: outside });
  const tufts = [
    lawn('wood', (id) => id.startsWith('grass-tw'), 261, fine ? 'vec3(0.012, 0.040, 0.030)' : 'vec3(0.06, 0.16, 0.13)', fine ? 'vec3(0.070, 0.235, 0.150)' : 'vec3(0.24, 0.58, 0.42)', fine ? 'vec3(0.62, 0.36, 0.12)' : 'vec3(0.95, 0.68, 0.30)', loose),
    lawn('shore', (id) => id.startsWith('grass-sm'), 262, fine ? 'vec3(0.012, 0.030, 0.042)' : 'vec3(0.06, 0.12, 0.18)', fine ? 'vec3(0.085, 0.180, 0.230)' : 'vec3(0.28, 0.48, 0.62)', fine ? 'vec3(0.42, 0.34, 0.52)' : 'vec3(0.78, 0.68, 0.92)', nothing),
  ];
  for (const t of tufts) group.add(t.group);
  group.updateMatrixWorld(true);
  group.traverse((o) => { if (!(o as THREE.InstancedMesh).isInstancedMesh) o.matrixAutoUpdate = false; });

  let last = 0;
  return {
    yard,
    glow: fungi.lamps,
    update(elapsed, actors) {
      const dt = Math.min(0.1, Math.max(0, elapsed - last));
      last = elapsed;
      hollowLight.time.value = elapsed % 4000;
      if (!fine) townLight.time.value = elapsed;
      const pressing: { x: number; z: number }[] = actors.fight ? [] : [actors.hero];
      for (const p of [actors.ally, actors.foe, ...actors.roamers]) if (p && pressing.length < 6) pressing.push(p);
      for (const t of tufts) t.press(elapsed, pressing, actors.fight, dt);
      if (fine) hollowFeet.value.forEach((v, i) => {
        const p = i < pressing.length ? pressing[i] : actors.people[i - pressing.length];
        if (p) v.set(p.x, p.z, actors.fight && i < 2 ? 0.75 : 0.42);
        else v.set(1e4, 1e4, 0.4);
      });
    },
    prepareFrame(camera) {
      yard.look(camera.position);
      fungi.prepare(camera.position);
      lake.prepare(camera.position);
      for (const t of tufts) t.prepare(camera.position);
    },
    dispose() {
      ground.dispose();
      lake.dispose();
      fungi.dispose();
      yard.dispose();
      for (const t of tufts) t.dispose();
    },
  };
}

export function createHollow(phone: boolean): Hollow {
  const group = new THREE.Group(), moon = new THREE.Color(0.10, 0.14, 0.24);
  group.name = 'Hollow';
  group.visible = false;
  group.userData.noGrassBake = true;
  let built: Built | null = null, job: Promise<void> | null = null, gone = false;
  return {
    group,
    get ready() { return built !== null; },
    get lamps() { return built?.yard.lights ?? []; },
    get windows() { return built ? [...built.yard.windows, ...built.glow] : []; },
    prepare() {
      job ??= Promise.resolve().then(() => { if (!gone) built = build(group, phone); }).catch((err) => { console.error('The caves could not be built.', err); });
      return job;
    },
    show(on) { group.visible = on; },
    applyAtmosphere(a) {
      if (!group.visible) return;
      townLight.glow.value = 1; // down here it is always evening
      hollowLight.sky.value.copy(a.sunColor).multiplyScalar(0.9 * a.daylight).add(moon);
    },
    update(elapsed, actors) { if (group.visible) built?.update(elapsed, actors); },
    prepareFrame(camera, elapsed) { if (group.visible) built?.prepareFrame(camera, elapsed); },
    dispose() {
      gone = true;
      built?.dispose();
      built = null;
      group.removeFromParent();
    },
  };
}

/** The molehill in Willowbrook, where Dibble waits with the bucket. */
export function createMolehill(): { group: THREE.Group; look(eye: THREE.Vector3): void; dispose(): void } {
  const yard = new Yard('Hollow');
  yard.raise([{ x: MOLEHILL.x, y: 0, z: MOLEHILL.z, turn: MOLEHILL.turn, fn: molehill }], 95);
  yard.group.name = 'Molehill';
  return { group: yard.group, look: (eye) => yard.look(eye), dispose: () => { yard.group.removeFromParent(); yard.dispose(); } };
}

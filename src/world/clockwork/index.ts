import * as THREE from 'three';
import { ARMILLARY, BOILER, CLOCK_TABLE, CLOCK_TOWER, FURNACE, GEAR_STALL, HALT, HAMMER, HOUR_LAMPS, HOUR_PILLARS, INGOTS, RAILS_Z, SUNKEN_COGS, TRAIN, VALE_BRIDGES, VALE_HOUSES, VALE_LAMPS, VALE_PATCHES, VALE_SIGNS, WINDMILLS } from '../../data/clockwork';
import type { NightLamp } from '../../rendering/nightLight';
import { wetUniform } from '../../rendering/pbrSurfaces';
import { REALISTIC } from '../../rendering/quality';
import type { AtmosphereState } from '../atmosphere';
import type { DesertActors } from '../desert';
import { seeded } from '../desert/land';
import { scrub, stone } from '../desert/structures';
import { createRealisticTrees, treesReady, type RealisticTrees, type TreeSpot } from '../realisticTrees';
import type { TownBuilder } from '../town/craft';
import { millSails, millWheel, windmill } from '../town/houses';
import { railFence, signpost } from '../town/props';
import { townLight, townPhotosReady } from '../town/surfaces';
import { createTufts } from '../tufts';
import { Yard } from '../yard';
import { createValeGround, valeDamp, valeFeet, valeLight } from './ground';
import { BRASS, brick, cog, COPPER, cut, handAngle, RUST, STEEL } from './kit';
import { awayFromLevel, awayFromPaths, canalAt, LAND, layAt, MILL_FEET, onRoad, TUNNELS, valeHeight, WATER, X, Z } from './land';
import { armillaryCore, armillaryFoot, armillaryRing, bank, bearing, boiler, bufferStop, carriages, clockTable, clockTower, crane, engine, foundryGate, furnace, gearStall, goldTree, hallBay, hammerFrame, hammerRam, hand, hourGate, hourLamp, hourPillar, ingots, ironBridge, pendulum, quay, scrapHeap, station, stoneBridge, sunkenCog, track, tunnel, valeLamp, works, workshop, yardWall, type Workshop } from './structures';
import { createValeWater } from './water';

/**
 * The Winding Vale: the platform with the little train, Tickerby round its square, the canal, Cogwheel Fields with
 * the windmills, the Old Foundry and the Hall of Hours under the great clock tower. Built once, when Engine Driver
 * Dot first drives there (or when a saved game wakes up there). Phones and the classic look get the same places
 * with fewer corners, rounder trees and plain colours. Whatever turns is a thing of its own and stands still
 * while nobody can see it.
 */

export interface Vale {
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
interface Built { yard: Yard; update: Vale['update']; prepareFrame: Vale['prepareFrame']; dispose(): void }
/** One thing that moves, and how. */
interface Mover { o: THREE.Object3D; move(o: THREE.Object3D, t: number): void }

/** The hour of the day, for the hands of the great clock. */
let hour = 9;

function build(group: THREE.Group, phone: boolean): Built {
  const fine = REALISTIC && townPhotosReady(), grown = fine && treesReady();
  const ground = createValeGround(phone), water = createValeWater(fine, phone);
  group.add(ground.group, water.mesh);
  const yard = new Yard('Vale'), r = seeded(1907), trees: TreeSpot[] = [], movers: Mover[] = [];
  const far = phone ? 95 : 1e9, here = phone ? 60 : 130;
  const W = Math.PI / 2; // looking east
  /** A wheel that turns: at x, y, z, looking the way `turn` says, `speed` radians a second. */
  const wheel = (x: number, y: number, z: number, turn: number, speed: number, fn: (b: TownBuilder) => void, end = here, from = 0): void => {
    const o = yard.loose(x, y, z, fn, end);
    o.rotation.order = 'YXZ';
    movers.push({ o, move: (q, t) => q.rotation.set(0, turn, from + t * speed) });
  };

  // ---- the railway
  for (let i = 0; i < 8; i++) yard.raise([{ x: X - 59.5 + i * 17, z: RAILS_Z, fn: (b) => track(b, 17) }], far);
  for (const s of [-1, 1]) yard.raise([{ x: X + s * TUNNELS.x, z: RAILS_Z, turn: -s * W, fn: (b) => tunnel(b) }], far);
  yard.raise([{ x: TRAIN.x + 1.9, z: RAILS_Z, fn: engine }, { x: TRAIN.x + 1.15, z: RAILS_Z, fn: carriages }], far);
  yard.raise([{ x: X, z: Z + 51.95, fn: (b) => { const n = b.fine ? 34 : 1; for (let i = 0; i < n; i++) { b.wear(cut(0.95 + b.rnd() * 0.2)); b.box(-18 + ((i + 0.5) * 36) / n, 0.02, 0, 36 / n - (b.fine ? 0.015 : 0), 0.22, 0.6); } } }], here);

  // ---- the houses round the square, and those behind them
  const trades = ['healer', 'shop', 'clocks', 'bakery'] as const, roofs = ['patina', 'copper', 'slate', 'copper'] as const;
  VALE_HOUSES.forEach((h, i) => {
    if (h.kind === 'station') { yard.raise([{ x: h.x, z: h.z, fn: (b) => station(b, h.w, h.d, h.paint) }], far); return; }
    const turn = h.door === 'east' ? W : -W, o: Workshop = { w: h.d, d: h.w, storeys: i === 2 ? 3 : 2, paint: h.paint, roof: roofs[i], trade: trades[i], wash: i, hours: 9 + i * 2.37 };
    yard.raise([{ x: h.x, z: h.z, turn, fn: (b) => workshop(b, o) }], far);
    // the pair of wheels on the front that really turns
    if (!fine) return;
    const s = turn > 0 ? 1 : -1, x = h.x + s * (o.d / 2 - 0.62 + 0.36), y = 0.47 + 2.55 + 0.02 + 1.45, z = h.z - s * (o.w / 2 - 1.35);
    wheel(x, y, z, turn, 0.42, (b) => cog(b, { r: 0.62, teeth: 18, thick: 0.10, look: i % 2 ? COPPER : BRASS }), 34);
    wheel(x, y + 0.40, z + s * 0.80, turn, -0.42 * 2, (b) => cog(b, { r: 0.31, teeth: 9, thick: 0.10, look: STEEL }), 34, 0.2);
  });
  const paints = [0x3f6a86, 0x7a4a2c, 0x9a3c34, 0x3c6b4a, 0x6a4a72, 0x2f4f7a, 0xb0752c];
  const home = (x: number, z: number, turn: number, k: number, back = false): void => {
    const o: Workshop = { w: 7.2 + (k % 3) * 0.7, d: 7.6, storeys: k % 4 === 1 ? 3 : 2, paint: paints[k % 7], roof: (['copper', 'patina', 'slate'] as const)[k % 3], trade: 'home', wash: k, hours: k * 1.73 };
    yard.raise([{ x: X + x, z: Z + z, turn, fn: (b) => workshop(b, o) }], phone ? 80 : 1e9, back ? 'simple' : 'both');
  };
  [[-31.4, 12.8], [-31.8, 21.9], [-31.2, 31.2], [-31.8, 40.4]].forEach(([x, z], k) => { home(x, z, W + (k % 2 ? 0.05 : -0.04), k); home(-x + 0.4, z + (k % 2 ? 0.5 : -0.3), -W + (k % 2 ? -0.05 : 0.04), k + 4); });
  [[-42, 17], [-43, 27.4], [-42, 37.4]].forEach(([x, z], k) => { home(x, z, W + 0.1, k + 9, true); home(-x, z + 1, -W - 0.08, k + 12, true); });
  yard.raise([{ x: ARMILLARY.x, z: ARMILLARY.z, fn: (b) => armillaryFoot(b, ARMILLARY.r) }], far);
  {
    const R = ARMILLARY.r * 0.84, y = 1.98 + R, rings: [number, (b: TownBuilder) => void, (o: THREE.Object3D, t: number) => void][] = [
      [R, (b) => armillaryRing(b, R, BRASS), (o, t) => o.rotation.set(t * 0.13, 0, 0)],
      [R * 0.86, (b) => armillaryRing(b, R * 0.86, COPPER, [0.05, 0.13, 0.30]), (o, t) => o.rotation.set(t * 0.13 + 1.1, t * 0.21, 0.4)],
      [R * 0.7, (b) => { armillaryRing(b, R * 0.7, BRASS, [0.42, 0.10, 0.04], 0.12); armillaryCore(b, 0.34); }, (o, t) => o.rotation.set(0.5, -t * 0.32, 1.0)],
    ];
    for (const [, fn, move] of rings) movers.push({ o: yard.loose(ARMILLARY.x, y, ARMILLARY.z, fn, here), move });
  }
  yard.raise([{ x: GEAR_STALL.x, z: GEAR_STALL.z, fn: (b) => gearStall(b, GEAR_STALL.d, GEAR_STALL.w, GEAR_STALL.cloth) }, { x: CLOCK_TABLE.x, z: CLOCK_TABLE.z, fn: (b) => clockTable(b, CLOCK_TABLE.w, CLOCK_TABLE.d) }], here);
  for (let i = 0; i < VALE_LAMPS.length; i += 3) yard.raise(VALE_LAMPS.slice(i, i + 3).map(([x, z]) => ({ x, z, turn: z > Z + 43 ? 0 : x > X ? -W : W, fn: valeLamp })), here);
  VALE_SIGNS.forEach((s) => yard.raise([{ x: s.x, z: s.z, turn: s.x < X ? 0.3 : -0.3, fn: signpost }], here));

  // ---- the canal
  yard.raise([{ x: VALE_BRIDGES[0].x, z: VALE_BRIDGES[0].z, fn: (b) => stoneBridge(b, VALE_BRIDGES[0].w, VALE_BRIDGES[0].d) }], far);
  yard.raise([{ x: VALE_BRIDGES[1].x, z: VALE_BRIDGES[1].z, fn: (b) => ironBridge(b, VALE_BRIDGES[1].w, VALE_BRIDGES[1].d) }], far);
  for (const [z, turn] of [[Z + 7.5, Math.PI], [Z + 0.9, 0]] as const) for (const [a, b_, rail] of [[-48, -36, true], [-36, -29, turn === 0], [-29, -16, true], [-16, -2.7, true], [2.7, 14.0, true], [17.2, 32, true], [32, 48, true]] as const) yard.raise([{ x: X + (a + b_) / 2, z, turn, fn: (b) => quay(b, b_ - a, rail) }], here);
  // the mill that the canal turns
  wheel(X - 32.5, WATER + 1.5, Z + 6.3, 0, -0.45, (b) => b.moved(0, 0, 0, W, () => millWheel(b)), phone ? 70 : 180);
  yard.raise([{ x: X - 32.5, y: WATER + 1.5, z: Z + 7.9, fn: (b) => { b.wear(cut()).box(0, -0.1, 0, 1.1, 1.0, 0.5); b.wear(brick()).box(0, -0.2, 0.4, 2.2, 2.6, 0.5); } }], here);

  // ---- the fields
  SUNKEN_COGS.forEach((c, k) => yard.raise([{ x: c.x, z: c.z, turn: c.along ? W : 0, fn: (b) => sunkenCog(b, c.r, k) }], far));
  WINDMILLS.forEach(([x, z, , turn], k) => {
    yard.raise([{ x, y: MILL_FEET[k], z, turn, fn: windmill }], phone ? 130 : 1e9);
    wheel(x + Math.sin(turn) * 2.05, MILL_FEET[k] + 8.35, z + Math.cos(turn) * 2.05, turn, -0.42 - k * 0.05, millSails, phone ? 130 : 1e9, k);
  });
  { // three wheels of the Wheel Meadow that still catch each other
    const x = X + 53.6, z = Z - 13, y = valeHeight(x, z);
    yard.raise([{ x, y: valeHeight(x, z - 0.2) - 0.1, z, turn: -W, fn: (b) => bearing(b, 3.0) }, { x, y: valeHeight(x, z + 4.6) - 0.1, z: z + 4.6, turn: -W, fn: (b) => bearing(b, 3.9) }], far);
    wheel(x, y + 2.95, z, -W, 0.12, (b) => cog(b, { r: 3.0, teeth: 30, thick: 0.4, look: { ...RUST, tint: [0.36, 0.17, 0.075] }, spokes: 6 }), far);
    wheel(x, y + 3.85, z + 4.7, -W, -0.12 * (30 / 18), (b) => cog(b, { r: 1.8, teeth: 18, thick: 0.4, look: BRASS }), far, 0.1);
  }
  const fence = (x: number, z: number, long: number, turn: number): Thing => ({ x: X + x, y: 0, z: Z + z, turn, fn: (b) => railFence(b, -long / 2, long / 2) });
  for (const f of [
    fence(-13.4, -26.5, 17.6, 0), fence(13.4, -26.5, 17.6, 0), fence(-34.8, -23.5, 25, 0), fence(34.8, -24.5, 25, 0), fence(-47.5, -13, 20.6, W), fence(47.5, -13, 22.6, W), fence(-22.4, -24.9, 3.2, W), fence(22.4, -25.4, 2, W),
    fence(-34.8, -2.4, 25, 0), fence(34.8, -1.4, 25, 0),
  ]) yard.raise([f], here);

  // ---- the foundry
  for (const s of [-1, 1]) {
    yard.raise([{ x: X + s * 13.1, z: Z - 31.2, fn: (b) => yardWall(b, 17) }], far);
    yard.raise([{ x: X + s * 13.1, z: Z - 59.5, fn: (b) => yardWall(b, 17, 2.4) }], far);
    yard.raise([{ x: X + s * 30.4, z: Z - 45.4, turn: -s * W, fn: (b) => works(b, 27, 16, 8.2, s < 0 ? 21 : 17, 1.9) }], phone ? 140 : 1e9);
    wheel(X + s * (30.4 - 8.28), 8.2 * 0.56, Z - 45.4, -s * W, s * 0.22, (b) => cog(b, { r: 1.9, teeth: 24, thick: 0.24, look: s < 0 ? BRASS : COPPER, spokes: 6 }), far);
  }
  yard.raise([{ x: X, z: Z - 31.3, fn: (b) => foundryGate(b, 4.6, 5.2) }], far);
  wheel(X, 5.75, Z - 31.3, 0, 0.3, (b) => cog(b, { r: 0.85, teeth: 16, thick: 0.18, look: BRASS }), here);
  yard.raise([{ x: FURNACE.x, z: FURNACE.z, fn: (b) => furnace(b, FURNACE.w, FURNACE.d, FURNACE.h) }], far);
  yard.raise([{ x: BOILER.x, z: BOILER.z, fn: (b) => boiler(b, BOILER.w, BOILER.d, BOILER.h) }], far);
  yard.raise([{ x: HAMMER.x, z: HAMMER.z, fn: (b) => hammerFrame(b, HAMMER.w, HAMMER.d, HAMMER.h) }], far);
  movers.push({ o: yard.loose(HAMMER.x, 1.05, HAMMER.z, (b) => hammerRam(b, 2.4), here), move: (o, t) => { const k = (t * 0.32) % 1; o.position.y = 1.04 + 1.25 * (k < 0.72 ? THREE.MathUtils.smoothstep(k, 0.05, 0.72) : k < 0.80 ? 1 - ((k - 0.72) / 0.08) ** 2 : 0); } });
  yard.raise(INGOTS.map((q, k) => ({ x: q.x, z: q.z, fn: (b: TownBuilder) => ingots(b, q.w, q.d, k) })), here);
  yard.raise([{ x: X, z: Z - 49.6, fn: (b) => crane(b, 21.4, 9.2, 4.5) }], far);

  // ---- the hall
  yard.raise([{ x: X, z: Z - 64.3, fn: (b) => hourGate(b, 4.3, 6.4, 9.0) }], phone ? 130 : 1e9);
  const HIGH = 6.6, CR = 1.75, CY = 3.45;
  /** A bay of the wall with its wheels; `spin` = which way they turn. */
  const bay = (x: number, z: number, turn: number, w: number, k: number): void => {
    yard.raise([{ x: X + x, z: Z + z, turn, fn: (b) => hallBay(b, w, HIGH, CR, CY) }], far);
    const ox = Math.sin(turn), oz = Math.cos(turn), s = k % 2 ? 1 : -1, look = [BRASS, COPPER, STEEL][k % 3];
    wheel(X + x + ox * 0.24, CY, Z + z + oz * 0.24, turn, s * 0.16, (b) => cog(b, { r: CR, teeth: 26, thick: 0.2, look, spokes: 5 + (k % 2), flat: true }), phone ? 45 : 90, k);
    if (fine) wheel(X + x + ox * 0.26 + oz * 1.62 * s, CY - 1.65, Z + z + oz * 0.26 - ox * 1.62 * s, turn, -s * 0.16 * (26 / 9), (b) => cog(b, { r: 0.60, teeth: 9, thick: 0.18, look: k % 3 === 2 ? BRASS : STEEL, flat: true }), 60, k * 0.7);
  };
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) bay(s * 15.4, -69.1 - i * 5.84, -s * W, 5.84, i + (s > 0 ? 1 : 0));
    bay(s * 11.6, -66.0, Math.PI, 7.6, s > 0 ? 6 : 7);
    for (let i = 0; i < 2; i++) bay(s * (7.35 + i * 5.4), -95.3, 0, 5.4, i + (s > 0 ? 9 : 12));
  }
  yard.raise(HOUR_PILLARS.map(([x, z]) => ({ x, z, fn: (b: TownBuilder) => hourPillar(b, 4.6) })), far);
  yard.raise(HOUR_LAMPS.map(([x, z]) => ({ x, z, fn: hourLamp })), here);

  // ---- the tower
  const T = CLOCK_TOWER, face = T.half + 0.35 + 0.02;
  yard.raise([{ x: T.x, z: T.z, fn: (b) => clockTower(b, T) }]);
  for (const k of phone ? [0, 1, 3] : [0, 1, 2, 3]) {
    const turn = k * W;
    [[0.24, 0.56, 0.055, 0], [0.40, 0.86, 0.036, 1]].forEach(([out, long, wide, which]) => {
      const o = yard.loose(T.x + Math.sin(turn) * (face + out), T.dial, T.z + Math.cos(turn) * (face + out), (b) => hand(b, T.r * long, T.r * wide));
      o.rotation.order = 'YXZ';
      movers.push({ o, move: (q) => q.rotation.set(0, turn, -handAngle(hour)[which]) });
    });
  }
  const niche = T.z + T.half;
  movers.push({ o: yard.loose(X, 14.3, niche - 1.3, (b) => pendulum(b, 9.6), phone ? 90 : 200), move: (o, t) => o.rotation.set(0, 0, 0.205 * Math.sin(t * 1.011)) });
  wheel(X - 0.9, 10.6, niche - 2.85, 0, 0.35, (b) => cog(b, { r: 1.7, teeth: 28, thick: 0.18, look: BRASS, flat: true }), phone ? 60 : 160);
  wheel(X + 1.42, 9.35, niche - 2.85, 0, -0.35 * (28 / 15), (b) => cog(b, { r: 0.92, teeth: 15, thick: 0.18, look: COPPER, flat: true }), phone ? 60 : 160, 0.11);

  // ---- what grows and what lies about, in squares of 24 m
  const cells = new Map<string, Thing[]>();
  const put = (t: Thing): void => { const key = `${Math.floor(t.x / 24)},${Math.floor(t.z / 24)}`, of = cells.get(key) ?? []; cells.set(key, of); of.push(t); };
  const taken: [number, number, number][] = [...VALE_HOUSES, GEAR_STALL, CLOCK_TABLE, FURNACE, BOILER, HAMMER, ...INGOTS].map((q) => [q.x, q.z, Math.max(q.w, q.d) * 0.62] as [number, number, number]);
  for (const [x, z] of WINDMILLS) taken.push([x, z, 4.4]);
  for (const c of SUNKEN_COGS) taken.push([c.x, c.z, c.r]);
  taken.push([X + 53.6, Z - 11, 6.5]);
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
  /** On grass between `low` and `high` metres from level ground, off the water and off the rock. */
  const grass = (low: number, high: number, wet = 1.4) => (x: number, z: number): number | null => {
    const a = awayFromLevel(x, z);
    if (a < low || a > high || canalAt(x, z) < wet || (Math.abs(x - X) < 11 && z < Z - 95 && z > Z - 118)) return null;
    const l = layAt(x, z);
    return l.rock < 0.4 && !l.wet ? l.h - 0.06 : null;
  };
  const near = { minX: X - 74, maxX: X + 74, minZ: Z - 124, maxZ: Z + 70 }, wide = { minX: X - 135, maxX: X + 135, minZ: Z - 185, maxZ: Z + 125 };
  const autumn = (): [number, number, number] => { const k = r(); return k < 0.36 ? [2.5, 1.22, 0.30] : k < 0.62 ? [2.7, 0.74, 0.22] : k < 0.82 ? [1.9, 1.35, 0.42] : [1.15, 1.02, 0.62]; };
  if (grown) {
    const plant = (count: number, own: number, where: (x: number, z: number) => number | null, size: [number, number], land: typeof near, woods: boolean): void => spread(count, own, land, where, (x, y, z) => { const kind = r() < 0.7 ? 'oak' : 'birch'; trees.push({ x, y: y - 0.1, z, scale: size[0] + r() * size[1], turn: r() * 6.283, woods, kind, tint: autumn() }); });
    plant(74, 2.6, grass(1.8, 26), [0.8, 0.5], near, false);
    plant(150, 2.8, grass(22, 90, 3), [1.0, 0.8], wide, true);
  } else {
    const plant = (count: number, own: number, where: (x: number, z: number) => number | null, low: number, more: number, land: typeof near): void => spread(count, own, land, where, (x, y, z) => { const h = low + r() * more; put({ x, y, z, turn: r() * 6, fn: (b) => goldTree(b, h) }); });
    plant(phone ? 46 : 74, 2.4, grass(1.8, 26), 5.0, 4.0, near);
    plant(phone ? 50 : 100, 3.0, grass(22, 70, 3), 7.5, 6, wide);
  }
  const k = phone ? 0.45 : 1;
  spread(70 * k, 1.0, near, grass(0.5, 14, 0.8), (x, y, z) => { const s = 0.6 + r() * 0.8; put({ x, y, z, turn: r() * 6, fn: (b) => scrub(b, s) }); });
  spread(40 * k, 1.0, near, grass(0.5, 18, 0.6), (x, y, z) => { const s = 0.3 + r() ** 2 * 1.1; put({ x, y, z, turn: r() * 6, fn: (b) => stone(b, s, 0.75, [0.98, 0.86, 0.68], 0.5) }); });
  // forgotten wheels lying in the grass
  spread(16 * k, 1.6, near, grass(0.9, 14, 1.2), (x, y, z) => { const s = 0.5 + r() * 0.8, tip = -1.5 + r() * 0.9; put({ x, y, z, turn: r() * 6, fn: (b) => { b.within(new THREE.Matrix4().makeRotationX(tip).setPosition(0, 0.12 + Math.sin(tip + 1.57) * s * 0.6, 0), () => cog(b, { r: s, teeth: Math.round(s * 14), thick: 0.16, look: r() < 0.6 ? RUST : { ...BRASS, tint: [0.36, 0.22, 0.08] } })); } }); });
  for (const [x, z, s] of [[49.6, -5.4, 1.6], [50.4, -21, 2.0], [-20.6, 47.6, 1.5], [21.4, 47.0, 1.3], [-24.6, -60.6, 1.8], [24.8, -60.8, 1.6]]) put({ x: X + x, y: valeHeight(X + x, Z + z) - 0.05, z: Z + z, fn: (b) => scrapHeap(b, s) });
  for (const list of cells.values()) yard.raise(list, phone ? 78 : 190);
  group.add(yard.group);

  let wood: RealisticTrees | null = null;
  if (grown && trees.length) {
    wood = createRealisticTrees(trees);
    if (wood) group.add(wood.group);
  }

  // ---- tall grass: gold with copper heads in the fields, dark and rusty between the plates of the foundry
  const outside = { count: fine ? 13000 : phone ? 1500 : 3600, land: near, size: [0.26, 0.44] as [number, number], grows: (x: number, z: number): boolean => { const a = awayFromPaths(x, z); if (a > 34 || a < 0.15 || canalAt(x, z) < 0.9 || (z > Z + 7 && Math.abs(x - X) < 48 && z < Z + 58) || (z < Z - 30.5 && z > Z - 60.5 && Math.abs(x - X) < 40) || (z < Z - 60 && z > Z - 112 && Math.abs(x - X) < 24)) return false; const l = layAt(x, z); return l.rock < 0.4 && !l.wet; } };
  const nothing = { ...outside, count: 0 };
  const lawn = (name: string, zone: string, seed: number, root: string, tip: string, plume: string, loose = nothing) => createTufts({ name, fine, phone, patches: VALE_PATCHES.filter((p) => p.zone === zone), height: valeHeight, seed, plumes: true, root, tip, plume, loose });
  const tufts = [
    lawn('vale', 'cogwheel-fields', 171, fine ? 'vec3(0.060, 0.052, 0.012)' : 'vec3(0.20, 0.16, 0.04)', fine ? 'vec3(0.330, 0.215, 0.045)' : 'vec3(0.80, 0.58, 0.16)', fine ? 'vec3(0.50, 0.160, 0.050)' : 'vec3(0.88, 0.40, 0.15)', outside),
    lawn('scrap', 'old-foundry', 172, fine ? 'vec3(0.028, 0.030, 0.018)' : 'vec3(0.10, 0.11, 0.07)', fine ? 'vec3(0.140, 0.135, 0.070)' : 'vec3(0.42, 0.42, 0.22)', fine ? 'vec3(0.42, 0.110, 0.035)' : 'vec3(0.82, 0.32, 0.12)'),
  ];
  for (const t of tufts) group.add(t.group);
  void onRoad;
  group.updateMatrixWorld(true);
  group.traverse((o) => { if (!(o as THREE.InstancedMesh).isInstancedMesh) o.matrixAutoUpdate = false; });

  let last = 0;
  return {
    yard,
    update(elapsed, actors) {
      const dt = Math.min(0.1, Math.max(0, elapsed - last));
      last = elapsed;
      valeLight.time.value = elapsed % 1000;
      valeLight.hands.value.set(...handAngle(hour));
      valeDamp.value = wetUniform.value;
      if (!fine) townLight.time.value = elapsed;
      for (const m of movers) {
        if (!m.o.visible) continue;
        m.move(m.o, elapsed);
        m.o.updateMatrix();
        m.o.matrixWorldNeedsUpdate = true;
      }
      const pressing: { x: number; z: number }[] = actors.fight ? [] : [actors.hero];
      for (const p of [actors.ally, actors.foe, ...actors.roamers]) if (p && pressing.length < 6) pressing.push(p);
      for (const t of tufts) t.press(elapsed, pressing, actors.fight, dt);
      if (fine) valeFeet.value.forEach((v, i) => {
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

export function createVale(phone: boolean): Vale {
  const group = new THREE.Group();
  group.name = 'Vale';
  group.visible = false;
  group.userData.noGrassBake = true;
  let built: Built | null = null, job: Promise<void> | null = null, gone = false;
  return {
    group,
    get ready() { return built !== null; },
    get lamps() { return built?.yard.lights ?? []; },
    get windows() { return built?.yard.windows ?? []; },
    prepare() {
      job ??= Promise.resolve().then(() => { if (!gone) built = build(group, phone); }).catch((err) => { console.error('The vale could not be built.', err); });
      return job;
    },
    show(on) { group.visible = on; },
    applyAtmosphere(a) { hour = a.hour; if (group.visible) townLight.glow.value = a.lamps; },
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

/** The tunnel beside Meadow Trail where Old Punctual waits with her lamp lit. */
export function createHalt(): { group: THREE.Group; look(eye: THREE.Vector3): void; dispose(): void } {
  const yard = new Yard('Vale');
  yard.raise([{ x: HALT.x, y: 0, z: HALT.z, turn: HALT.turn, fn: (b) => {
    bank(b, 17, 9.5, 7.4, 4.6);
    tunnel(b);
    b.moved(0, 0, -3.4, -Math.PI / 2, () => engine(b));
    b.moved(0, 0, -0.5, -Math.PI / 2, () => track(b, 11));
    b.moved(0, 0, 5.0, -Math.PI / 2, () => bufferStop(b));
  } }], 95);
  yard.group.name = 'Halt';
  return { group: yard.group, look: (eye) => yard.look(eye), dispose: () => { yard.group.removeFromParent(); yard.dispose(); } };
}

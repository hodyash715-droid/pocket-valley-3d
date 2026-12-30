import * as THREE from 'three';
import { BENCHES, BREAD_TABLE, CASTLE_HOUSES, CASTLES_LAMPS, CASTLES_PATCHES, CASTLES_SIGNS, CLOUD_BOAT, CLOUD_JETTY, FROZEN_FOUNTAIN, GATE_TOWERS, GREAT_TOWERS, HALL_PILLARS, HAT_RACK, HAYCOCK, HEDGES, ICE_FIGURES, KING_FOUNTAIN, LONG_STAIR, MARBLE_SPANS, PAVILIONS, QUINTAIN, ROSE_BEDS, SHEPHERD_HUT, STAIR_HEAD, THRONE, WALL_TOWERS, WIND_HARP, WIND_PINES, WOOL_BASKET } from '../../data/castles';
import type { NightLamp } from '../../rendering/nightLight';
import { REALISTIC } from '../../rendering/quality';
import type { AtmosphereState } from '../atmosphere';
import type { DesertActors } from '../desert';
import { seeded } from '../desert/land';
import { scrub, stone } from '../desert/structures';
import { puntBoat } from '../hollow/structures';
import type { TownBuilder } from '../town/craft';
import { railFence, signpost } from '../town/props';
import { townLight, townPhotosReady } from '../town/surfaces';
import { createTufts } from '../tufts';
import { Yard } from '../yard';
import { cloudTime, createCloudSea } from './clouds';
import { castlesFeet, createCastlesGround } from './ground';
import { awayFromLand, awayFromPaths, castlesHeight, LAND, layAt, NEEDLES, SEA, TAKEN, X, Z } from './land';
import { arcade, balustrade, bench, breadTable, bunting, castleFront, castleHouse, castleLamp, cityWall, cloudJetty, frozenFountain, hallPillar, hatRack, hay, hedge, iceFigure, kingFountain, knitting, longStair, marbleSpan, pavilion, quintainArm, quintainPost, roseArch, roseBed, shepherdHut, stairGate, stairHead, throne, throneWall, tiltRail, townGate, WINDS, weatherGoat, whiteTower, windHarp, windPine } from './structures';

/**
 * Loftwhistle: the Long Stair's upper end, Feathergate inside its walls, the Marble Spans over the sea of clouds,
 * Rime Gardens and the castle with the Hall of Four Winds. Built once, when Herald Pim first leads up there (or when
 * a saved game wakes up there). Phones and the classic look get the same places with fewer corners and plain
 * colours. The clouds are a solid floor far below; nothing is in the air.
 */

export interface Castles {
  group: THREE.Group;
  /** Builds it, once. Never rejects. */
  prepare(): Promise<void>;
  readonly ready: boolean;
  readonly lamps: readonly THREE.Vector3[];
  readonly windows: readonly NightLamp[];
  show(on: boolean): void;
  applyAtmosphere(a: AtmosphereState): void;
  update(elapsed: number, actors: DesertActors): void;
  prepareFrame(camera: THREE.PerspectiveCamera): void;
  dispose(): void;
}

type Thing = { x: number; y: number; z: number; turn?: number; fn: (b: TownBuilder) => void };
interface Built { yard: Yard; update: Castles['update']; prepareFrame: Castles['prepareFrame']; dispose(): void }

function build(group: THREE.Group, phone: boolean): Built {
  const fine = REALISTIC && townPhotosReady();
  const ground = createCastlesGround(phone), sea = createCloudSea(fine, phone);
  group.add(ground.group, sea.group);
  const yard = new Yard('Castles'), r = seeded(2512);
  const far = phone ? 105 : 1e9, here = phone ? 60 : 130, W = Math.PI / 2; // looking east
  const one = (x: number, z: number, turn: number, fn: (b: TownBuilder) => void, end = far, y = 0): void => yard.raise([{ x: X + x, y, z: Z + z, turn, fn }], end);

  // ---- the upper end of the Long Stair
  one(0, STAIR_HEAD.z - Z, Math.PI, (b) => { b.moved(0, 0, 0, Math.PI, () => { stairGate(b, 3.4); }); b.moved(0, 0, -0.4, 0, () => stairHead(b, 3.4, 10)); });
  for (const s of [-1, 1]) { one(s * 5.35, 45.75, 0, (b) => balustrade(b, 5.9), here); one(s * 8.35, 43.55, W, (b) => balustrade(b, 4.5), here); }

  // ---- Feathergate
  CASTLE_HOUSES.forEach((h) => yard.raise([{ x: h.x, z: h.z, turn: h.door === 'east' ? W : -W, fn: (b) => castleHouse(b, h.d, h.w, h.kind, h.paint) }], far));
  for (const s of [-1, 1]) {
    one(s * 25.4, 25.6, s * W, (b) => cityWall(b, 25.4, 4.2, 9));
    one(s * 16.0, 41.4, 0, (b) => cityWall(b, 14.4, 4.2, 9)); one(s * 8.75, 41.4, 0, (b) => whiteTower(b, { r: 0.95, h: 5.4, roof: 2.6, foot: 5 }));
    one(s * 15.4, 10.2, Math.PI, (b) => cityWall(b, 15.4, 4.2, 9));
  }
  WALL_TOWERS.forEach(([x, z, q, h], i) => yard.raise([{ x, z, fn: (b) => whiteTower(b, { r: q, h, roof: 6.6, foot: 14, flag: WINDS[i], windows: [[4.6, x < X ? W : -W], [4.6, x < X ? -W : W]] }) }], far));
  GATE_TOWERS.forEach(([x, z, q], i) => yard.raise([{ x, z, fn: (b) => whiteTower(b, { r: q, h: 8.4, roof: 5.4, foot: 6, flag: WINDS[i * 2], windows: [[4.8, 0], [4.8, Math.PI]] }) }], far));
  one(0, GATE_TOWERS[0][1] - Z, 0, (b) => townGate(b, 3.7, 5.4, 5.3));
  one(0, KING_FOUNTAIN.z - Z, 0, (b) => kingFountain(b, KING_FOUNTAIN.r), here);
  yard.raise([{ x: HAT_RACK.x, z: HAT_RACK.z, turn: Math.PI, fn: (b) => hatRack(b, HAT_RACK.w) }], here);
  yard.raise([{ x: BREAD_TABLE.x, z: BREAD_TABLE.z, fn: (b) => breadTable(b, BREAD_TABLE.w, BREAD_TABLE.d) }], here);
  yard.raise(BENCHES.map(([x, z, turn]) => ({ x, z, turn, fn: bench })), here);
  one(0, 21.0, 0, (b) => bunting(b, 28.2, 1.3), here, 5.9); one(0, 30.4, 0, (b) => bunting(b, 28.2, 1.3), here, 5.9);
  for (let i = 0; i < CASTLES_LAMPS.length; i += 3) yard.raise(CASTLES_LAMPS.slice(i, i + 3).map(([x, z]) => ({ x, z, fn: castleLamp })), here);
  CASTLES_SIGNS.forEach((s) => yard.raise([{ x: s.x, z: s.z, turn: s.x < X ? 0.3 : -0.3, fn: signpost }], here));

  // ---- the bridges, the middle rock with the harp, the Kite Rock and the Cloud Pasture
  MARBLE_SPANS.forEach((s) => yard.raise([{ x: s.x, z: s.z, turn: s.along ? 0 : W, fn: (b) => marbleSpan(b, s.along ? s.w : s.d, s.along ? s.d : s.w, Math.round((s.along ? s.d : s.w) / 5.5), 13) }], far));
  one(0, WIND_HARP.z - Z, 0, (b) => windHarp(b, WIND_HARP.r), here);
  for (const s of [-1, 1]) {
    for (const z of [-11.15, -26.85]) one(s * 6.6, z, 0, (b) => balustrade(b, 7.4), here);
    one(s * 10.35, -14.1, W, (b) => balustrade(b, 5.5), here); one(s * 10.35, -24.0, W, (b) => balustrade(b, 5.3), here);
  }
  yard.raise([{ x: QUINTAIN.x, z: QUINTAIN.z, fn: quintainPost }], here);
  PAVILIONS.forEach(([x, z, q], i) => yard.raise([{ x, z, turn: W + (i ? 0.25 : -0.25), fn: (b) => pavilion(b, q, 2.1, WINDS[1 - i]) }], here));
  for (const [x, z, long, turn] of [[-26.0, -6.6, 11, 0], [-38.2, -6.6, 11, 0], [-26.0, -32.4, 11, 0], [-38.2, -32.4, 11, 0], [-44.4, -19.5, 23, W]] as const) one(x, z, turn, (b) => tiltRail(b, long), here);
  yard.raise([{ x: SHEPHERD_HUT.x, z: SHEPHERD_HUT.z, turn: -W, fn: shepherdHut }], here);
  yard.raise([{ x: HAYCOCK.x, z: HAYCOCK.z, turn: 0.4, fn: (b) => hay(b, HAYCOCK.r * 1.35) }], here);
  for (const [x, z, long, turn] of [[32, -5.6, 24, 0], [32, -31.4, 24, 0], [44.4, -11.4, 11.4, W], [44.4, -25.8, 11.0, W]] as const) one(x, z, turn, (b) => railFence(b, -long / 2, long / 2), here);
  yard.raise([{ x: CLOUD_JETTY.x, z: CLOUD_JETTY.z, fn: (b) => cloudJetty(b, CLOUD_JETTY.w, CLOUD_JETTY.d) }], here);
  const boat = yard.loose(CLOUD_BOAT.x, 0.12, CLOUD_BOAT.z, (b) => b.moved(0, 0, 0, W, () => puntBoat(b)), here);
  const arm = yard.loose(QUINTAIN.x, 2.42, QUINTAIN.z, quintainArm, here);
  yard.raise(WIND_PINES.map(([x, z, s], i) => ({ x, z, turn: (i % 3) * 0.3 - 0.3, fn: (b: TownBuilder) => windPine(b, s, false) })), far);

  // ---- Rime Gardens
  one(0, -42.5, 0, (b) => roseArch(b, 5.0, 4.0), here);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) one(s * (7.5 + i * 9.0 + (i ? 0.0 : 0)), -41.65, 0, (b) => balustrade(b, 9.0, true, true), here);
    for (let i = 0; i < 4; i++) one(s * 30.35, -45.7 - i * 7.6, W, (b) => balustrade(b, 7.6, true, true), here);
    one(s * 24.4, -72.35, 0, (b) => balustrade(b, 11.8, true, true), here);
  }
  yard.raise([{ x: FROZEN_FOUNTAIN.x, z: FROZEN_FOUNTAIN.z, fn: (b) => frozenFountain(b, FROZEN_FOUNTAIN.r) }], here);
  for (let i = 0; i < HEDGES.length; i += 2) yard.raise(HEDGES.slice(i, i + 2).map((h) => ({ x: h.x, z: h.z, fn: (b: TownBuilder) => hedge(b, h.w, h.d) })), here);
  ICE_FIGURES.forEach(([x, z, k]) => yard.raise([{ x, z, turn: x < X ? 0.5 : -0.5, fn: (b) => iceFigure(b, k) }], here));
  yard.raise(ROSE_BEDS.map((q) => ({ x: q.x, z: q.z, fn: (b: TownBuilder) => roseBed(b, q.w, q.d) })), here);

  // ---- the castle
  one(0, -72.4, 0, (b) => castleFront(b, 18.2, 7.0, 6.2, 8.2, 9.4));
  GREAT_TOWERS.forEach(([x, z, q, h], i) => {
    const last = i === GREAT_TOWERS.length - 1, tall: [number, number][] = [];
    for (let y = 5.6; y < h - 2.5; y += 4.6) tall.push([y, ((i * 0.7 + y) % 0.8) - 0.4]);
    yard.raise([{ x, z, fn: (b) => whiteTower(b, { r: q, h, roof: q * (last ? 2.9 : 2.7), foot: 16, windows: last ? [[24.5, 0], [24.5, 0.7], [24.5, -0.7], [29.4, 0.35], [29.4, -0.35], [18, 0]] : tall, balcony: last ? 23.2 : undefined, flag: i % 2 && !last ? undefined : WINDS[i % 4], banners: last ? [[21.8, 0, 1.7]] : undefined }) }], far);
  });
  for (const s of [-1, 1]) one(s * 14.6, -95.2, s * W, (b) => arcade(b, 26.6, 5, 6.6));
  one(0, -109.2, 0, (b) => throneWall(b, 28.4, 10.4));
  HALL_PILLARS.forEach(([x, z], i) => yard.raise([{ x, z, fn: (b) => hallPillar(b, i >> 1, x < X ? W : -W) }], far));
  const cocks = HALL_PILLARS.map(([x, z]) => yard.loose(x, 6.10, z, weatherGoat, here));
  yard.raise([{ x: THRONE.x, z: THRONE.z, fn: throne }, { x: WOOL_BASKET.x, z: WOOL_BASKET.z, fn: knitting }], here);

  // ---- little towers on rocks where nobody lives, pines, stones and shrubs in the cracks
  for (const [k, q, h] of [[6, 1.5, 6], [7, 1.7, 8], [10, 1.6, 7], [11, 1.8, 9], [13, 1.7, 7], [14, 1.5, 6]] as const) { const [x, z, , top] = NEEDLES[k]; yard.raise([{ x, y: top - 0.4, z, fn: (b) => whiteTower(b, { r: q, h, roof: q * 2.9, foot: 5, flag: WINDS[k % 4], windows: [[h - 2.4, Math.atan2(X - x, Z - 20 - z)]] }) }], phone ? 120 : 1e9); }
  const cells = new Map<string, Thing[]>();
  const put = (t: Thing): void => { const key = `${Math.floor(t.x / 24)},${Math.floor(t.z / 24)}`, of = cells.get(key) ?? []; cells.set(key, of); of.push(t); };
  const taken: [number, number, number][] = TAKEN.map(([x, z, q]) => [x, z, q]);
  const spread = (count: number, own: number, where: (x: number, z: number) => number | null, use: (x: number, y: number, z: number) => void): void => {
    for (let i = 0, tries = 0; i < count && tries < count * 60; tries++) {
      const x = LAND.minX + 6 + r() * (LAND.maxX - LAND.minX - 12), z = LAND.minZ + 16 + r() * (LAND.maxZ - LAND.minZ - 18), y = where(x, z);
      if (y === null || !taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + own)) continue;
      taken.push([x, z, own]);
      use(x, y, z);
      i++;
    }
  };
  /** On ledges between two heights, where the rock is not too steep. */
  const ledge = (low: number, high: number, slope: number) => (x: number, z: number): number | null => {
    if (awayFromPaths(x, z) < 0.5 || (z > Z + 8 && z < Z + 48 && Math.abs(x - X) < 28) || z < Z - 71) return null;
    const h = castlesHeight(x, z);
    if (h < low || h > high) return null;
    return Math.max(Math.abs(castlesHeight(x + 0.6, z) - h), Math.abs(castlesHeight(x, z + 0.6) - h)) < slope ? h : null;
  };
  const k = phone ? 0.45 : 1;
  spread(16 * k, 1.6, ledge(-5, 18, 0.7), (x, y, z) => { const s = 0.6 + r() * 0.5, white = layAt(x, z).rime > 0.5; put({ x, y: y - 0.15, z, turn: (r() - 0.5) * 0.9, fn: (b) => windPine(b, s, white) }); });
  spread(80 * k, 0.6, ledge(-7.5, 16, 0.8), (x, y, z) => { const s = 0.3 + r() ** 2 * 1.1; put({ x, y: y - 0.1, z, turn: r() * 6, fn: (b) => stone(b, s, 0.75 + r() * 0.5, [1.42, 1.36, 1.30], 0.2) }); });
  spread(60 * k, 0.6, ledge(-4, 10, 0.8), (x, y, z) => { const s = 0.4 + r() * 0.5; put({ x, y: y - 0.05, z, turn: r() * 6, fn: (b) => scrub(b, s) }); });
  for (const list of cells.values()) yard.raise(list, phone ? 78 : 190);
  group.add(yard.group);

  // ---- tall grass: green with cream heads on the rocks, silver under the rime
  const outside = { count: fine ? 5200 : phone ? 600 : 1600, land: { minX: X - 46, maxX: X + 46, minZ: Z - 74, maxZ: Z + 44 }, size: [0.16, 0.30] as [number, number], grows: (x: number, z: number): boolean => { const a = awayFromLand(x, z); return a > 0.2 && a < 2.4 && layAt(x, z).rock < 0.3 && layAt(x, z).rime < 0.4; } };
  const lawn = (name: string, start: string, seed: number, root: string, tip: string, plume: string, loose = { ...outside, count: 0 }) => createTufts({ name, fine, phone, patches: CASTLES_PATCHES.filter((p) => p.id.startsWith(start)), height: castlesHeight, seed, plumes: true, root, tip, plume, loose });
  const tufts = [
    lawn('loftgrass', 'grass-ms', 251, fine ? 'vec3(0.022, 0.050, 0.014)' : 'vec3(0.12, 0.25, 0.07)', fine ? 'vec3(0.135, 0.240, 0.058)' : 'vec3(0.50, 0.70, 0.26)', fine ? 'vec3(0.62, 0.56, 0.36)' : 'vec3(0.96, 0.92, 0.74)', outside),
    lawn('rimegrass', 'grass-rg', 252, fine ? 'vec3(0.075, 0.115, 0.115)' : 'vec3(0.30, 0.44, 0.46)', fine ? 'vec3(0.42, 0.50, 0.54)' : 'vec3(0.78, 0.90, 0.94)', fine ? 'vec3(0.66, 0.70, 0.78)' : 'vec3(0.96, 0.98, 1.0)'),
  ];
  for (const t of tufts) group.add(t.group);
  group.updateMatrixWorld(true);
  const moving = new Set<THREE.Object3D>([boat, arm, ...cocks]);
  group.traverse((o) => { if (!(o as THREE.InstancedMesh).isInstancedMesh && !moving.has(o)) o.matrixAutoUpdate = false; });
  for (const o of moving) o.matrixAutoUpdate = false;

  let last = 0;
  return {
    yard,
    update(elapsed, actors) {
      const dt = Math.min(0.1, Math.max(0, elapsed - last)), wind = elapsed * 0.31;
      last = elapsed;
      cloudTime.value = elapsed % 9000;
      if (!fine) townLight.time.value = elapsed;
      boat.rotation.set(0, 0.02 * Math.sin(elapsed * 0.7), 0.035 * Math.sin(elapsed * 0.9)); boat.updateMatrix();
      // the arm goes round a little with each gust; the weathercocks look for the wind and never agree
      arm.rotation.y = 0.8 + 0.9 * Math.sin(wind * 0.9) + 0.35 * Math.sin(wind * 2.3); arm.updateMatrix();
      cocks.forEach((c, i) => { c.rotation.y = (i % 4) * 0.35 - 0.5 + 0.35 * Math.sin(wind + i * 1.7) + 0.12 * Math.sin(wind * 4.1 + i); c.updateMatrix(); });
      for (const o of moving) o.updateMatrixWorld(true);
      const pressing: { x: number; z: number }[] = actors.fight ? [] : [actors.hero];
      for (const p of [actors.ally, actors.foe, ...actors.roamers]) if (p && pressing.length < 6) pressing.push(p);
      for (const t of tufts) t.press(elapsed, pressing, actors.fight, dt);
      if (fine) castlesFeet.value.forEach((v, i) => {
        const p = i < pressing.length ? pressing[i] : actors.people[i - pressing.length];
        if (p) v.set(p.x, p.z, actors.fight && i < 2 ? 0.75 : 0.42);
        else v.set(1e4, 1e4, 0.4);
      });
    },
    prepareFrame(camera) {
      yard.look(camera.position);
      for (const t of tufts) t.prepare(camera.position);
    },
    dispose() {
      ground.dispose();
      sea.dispose();
      yard.dispose();
      for (const t of tufts) t.dispose();
    },
  };
}

export function createCastles(phone: boolean): Castles {
  const group = new THREE.Group();
  group.name = 'Castles';
  group.visible = false;
  group.userData.noGrassBake = true;
  let built: Built | null = null, job: Promise<void> | null = null, gone = false;
  return {
    group,
    get ready() { return built !== null; },
    get lamps() { return built?.yard.lights ?? []; },
    get windows() { return built?.yard.windows ?? []; },
    prepare() {
      job ??= Promise.resolve().then(() => { if (!gone) built = build(group, phone); }).catch((err) => { console.error('The castles could not be built.', err); });
      return job;
    },
    show(on) { group.visible = on; },
    applyAtmosphere(a) { if (group.visible) townLight.glow.value = a.lamps; },
    update(elapsed, actors) { if (group.visible) built?.update(elapsed, actors); },
    prepareFrame(camera) { if (group.visible) built?.prepareFrame(camera); },
    dispose() {
      gone = true;
      built?.dispose();
      built = null;
      group.removeFromParent();
    },
  };
}

/** The foot of the Long Stair on Cloud Summit, where Pim waits: a gate, and steps that climb into a cloud. */
export function createLongStair(): { group: THREE.Group; look(eye: THREE.Vector3): void; dispose(): void } {
  const yard = new Yard('Castles');
  yard.raise([{ x: LONG_STAIR.x, y: 0, z: LONG_STAIR.z, turn: LONG_STAIR.turn - Math.PI, fn: longStair }], 95);
  yard.group.name = 'LongStair';
  return { group: yard.group, look: (eye) => yard.look(eye), dispose: () => { yard.group.removeFromParent(); yard.dispose(); } };
}
export { SEA };

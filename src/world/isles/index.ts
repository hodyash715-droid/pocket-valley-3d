import * as THREE from 'three';
import { BEACHED_CANOE, GROTTO_COLUMNS, GROTTO_POOL, ISLES_BOAT, ISLES_CRYSTALS, ISLES_DECKS, ISLES_HOUSES, ISLES_LAMPS, ISLES_PATCHES, ISLES_ROCKS, ISLES_SIGNS, ISLES_STALLS, NET_RACK, PEARL_HALL, PEARL_PILLARS, REEF_CORALS, TIDEWATER_BOAT } from '../../data/isles';
import type { NightLamp } from '../../rendering/nightLight';
import { REALISTIC } from '../../rendering/quality';
import type { AtmosphereState } from '../atmosphere';
import type { DesertActors } from '../desert';
import { fbm, seeded } from '../desert/land';
import { palm, signOfTheHealer } from '../desert/structures';
import type { TownBuilder } from '../town/craft';
import { townLight, townPhotosReady } from '../town/surfaces';
import { createTufts } from '../tufts';
import { Yard } from '../yard';
import { createCrystals, type CrystalLight } from './crystals';
import { createIslesGround, islesFeet, islesLight } from './ground';
import { awayFromPaths, caveRoof, islesHeight, LAND, layAt, LIP_Z, SEA, X } from './land';
import { createSea } from './sea';
import { board, boulder, canoe, caveStone, caveTone, coral, dripstone, fern, fishStall, flotsam, greatShell, hallGate, hut, islesLamp, jetty, jungle, netRack, pearlPillar, sailCanoe } from './structures';

/**
 * The Coral Isles: Coralhaven on its piers, the Palm Shallows with the reef, the Whisper Grotto and the
 * Hall of Pearls. Built once, when Lani's boat first sails there (or when a saved game wakes up there).
 * Phones and the classic look get the same places with fewer corners and plain colours.
 */

export interface Isles {
  group: THREE.Group;
  /** Builds it, once. Never rejects. */
  prepare(): Promise<void>;
  readonly ready: boolean;
  readonly lamps: readonly THREE.Vector3[];
  readonly windows: readonly NightLamp[];
  readonly crystals: readonly CrystalLight[];
  show(on: boolean): void;
  /** `cave`: 0 in the open .. 1 under the rock. */
  applyAtmosphere(a: AtmosphereState, cave: number): void;
  update(elapsed: number, actors: DesertActors): void;
  prepareFrame(eye: THREE.Vector3): void;
  dispose(): void;
}

type Thing = { x: number; y: number; z: number; turn?: number; fn: (b: TownBuilder) => void };
interface Built { yard: Yard; crystals: CrystalLight[]; applyCave(k: number): void; update: Isles['update']; prepareFrame(eye: THREE.Vector3): void; dispose(): void }

function build(group: THREE.Group, phone: boolean): Built {
  const fine = REALISTIC && townPhotosReady();
  const ground = createIslesGround(phone), sea = createSea(fine, phone), gems = createCrystals(fine, phone);
  group.add(ground.group, sea.group, gems.group);

  // ---- what people built
  const yard = new Yard('Isles'), r = seeded(808);
  const [pier, bridge, planks] = ISLES_DECKS;
  yard.raise([{ x: pier.x, z: pier.z, fn: (b) => jetty(b, pier.w, pier.d, [{ side: 1, from: -0.6, to: 2.6 }]) }]);
  yard.raise([{ x: bridge.x, z: bridge.z, fn: (b) => jetty(b, bridge.w, bridge.d) }]);
  yard.raise([{ x: planks.x, z: planks.z, fn: (b) => jetty(b, planks.d, planks.w, [], true) }]);
  ISLES_HOUSES.forEach((h, i) => yard.raise([{ x: h.x, z: h.z, fn: (b) => hut(b, h, i) }]));
  const healer = ISLES_HOUSES[0];
  yard.raise([
    ...ISLES_STALLS.map((s, i) => ({ x: s.x, z: s.z, fn: (b: TownBuilder) => fishStall(b, s.cloth, i) })),
    { x: healer.x + healer.w / 2 + 0.55, z: healer.z + healer.d / 2 + 0.3, fn: signOfTheHealer },
  ]);
  yard.raise([{ x: NET_RACK.x, z: NET_RACK.z, fn: netRack }, { x: BEACHED_CANOE.x, z: BEACHED_CANOE.z, turn: 0.08, fn: (b) => canoe(b) }]);
  yard.raise([{ x: ISLES_BOAT.x, y: SEA + 0.02, z: ISLES_BOAT.z, turn: ISLES_BOAT.turn, fn: sailCanoe }]);
  for (let i = 0; i < ISLES_LAMPS.length; i += 3) yard.raise(ISLES_LAMPS.slice(i, i + 3).map(([x, z]) => ({ x, z, turn: x > X ? -Math.PI / 2 : Math.PI / 2, fn: islesLamp })));
  ISLES_SIGNS.forEach((s) => yard.raise([{ x: s.x, z: s.z, turn: s.x < X ? 0.3 : -0.3, fn: board }]));

  // ---- the hall under the rock
  yard.raise([{ x: X, z: -61.2, fn: hallGate }], 70);
  yard.raise([{ x: X, z: -96.6, fn: greatShell }], 70);
  yard.raise(PEARL_PILLARS.slice(0, 3).map(([x, z]) => ({ x, z, fn: (b: TownBuilder) => pearlPillar(b, Math.atan2(PEARL_HALL.x - x, PEARL_HALL.z - z)) })), 70);
  yard.raise(PEARL_PILLARS.slice(3).map(([x, z]) => ({ x, z, fn: (b: TownBuilder) => pearlPillar(b, Math.atan2(PEARL_HALL.x - x, PEARL_HALL.z - z)) })), 70);

  // ---- what grows and what lies about, in squares of 24 m
  const cells = new Map<string, Thing[]>();
  const put = (t: Thing): void => { const key = `${Math.floor(t.x / 24)},${Math.floor(t.z / 24)}`, of = cells.get(key) ?? []; cells.set(key, of); of.push(t); };
  for (const q of ISLES_ROCKS) put({ x: q.x, y: 0, z: q.z, fn: (b) => boulder(b, q.w * 0.56, (q.h / (q.w * 0.56)) * 0.72) });
  REEF_CORALS.forEach((q, i) => put({ x: q.x, y: 0, z: q.z, turn: i, fn: (b) => coral(b, q.w * 0.56, q.kind, i * 2) }));
  const taken: [number, number, number][] = [...ISLES_HOUSES, ...ISLES_STALLS, BEACHED_CANOE, NET_RACK, ISLES_BOAT && { ...ISLES_BOAT, w: 6, d: 8 }].map((q) => [q.x, q.z, Math.max(q.w, q.d) * 0.62] as [number, number, number]);
  for (const [x, z, h] of ISLES_CRYSTALS) taken.push([x, z, 0.7 + h * 0.3]);
  taken.push([X, -97, 6.5]);
  const free = (x: number, z: number, own: number): boolean => taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + own);
  const scatter = (count: number, own: number, where: (x: number, z: number) => number | null, fn: () => (b: TownBuilder) => void, keep = true): void => {
    for (let i = 0, done = 0; i < count * 60 && done < count; i++) {
      const x = LAND.minX + r() * (LAND.maxX - LAND.minX), z = LAND.minZ + r() * (LAND.maxZ - LAND.minZ), y = where(x, z);
      if (y === null || !free(x, z, own)) continue;
      put({ x, y, z, turn: r() * 6.283, fn: fn() });
      if (keep) taken.push([x, z, own]);
      done++;
    }
  };
  const open = (low: number, high: number, minGreen = 0) => (x: number, z: number): number | null => {
    if (z < LIP_Z + 1) return null;
    const a = awayFromPaths(x, z);
    if (a < low || a > high) return null;
    const l = layAt(x, z);
    return l.h > -0.1 && l.rock < 0.5 && l.green >= minGreen ? l.h - 0.05 : null;
  };
  const k = phone ? 0.5 : 1;
  // palms at the edge of the walked sand
  scatter(34 * (phone ? 0.75 : 1), 1.7, open(0.5, 7), () => { const h = 4.6 + r() * 3.4; return (b) => palm(b, h); });
  scatter(70 * k, 1.0, open(0.7, 9, 0.35), () => { const s = 0.8 + r() * 0.8; return (b) => jungle(b, s); });
  scatter(26 * k, 0.9, open(0.8, 8), () => { const s = 0.4 + r() ** 2 * 1.3; return (b) => boulder(b, s); });
  scatter(34 * k, 0.8, open(-9, 5), () => flotsam, false);
  // the reef and the shallows round it
  scatter(46 * k, 0.8, (x, z) => { if (x < X + 24 || x > X + 54 || z < -26 || z > 18) return null; const a = awayFromPaths(x, z), h = islesHeight(x, z); return a > 0.5 && a < 8 && h > -1.5 ? h - 0.05 : null; }, () => { const s = 0.5 + r() * 0.75, kind = Math.floor(r() * 3), hue = Math.floor(r() * 5); return (b) => coral(b, s, kind, hue); });
  scatter(30 * k, 0.8, (x, z) => { const a = awayFromPaths(x, z), h = islesHeight(x, z); return z > -20 && a > 1.2 && a < 12 && h > -1.7 && h < -0.45 ? h - 0.05 : null; }, () => { const s = 0.45 + r() * 0.5, kind = Math.floor(r() * 3), hue = Math.floor(r() * 5); return (b) => coral(b, s, kind, hue); });
  // stones that stand in the sea
  scatter(18 * k, 2, (x, z) => { const a = awayFromPaths(x, z); return z > -18 && a > 10 && a < 26 ? -0.9 : null; }, () => { const s = 0.9 + r() * 1.6, tall = 0.8 + r() * 0.7; return (b) => boulder(b, s, tall); });
  // under the rock
  const under = (low: number, high: number) => (x: number, z: number): number | null => {
    if (z > LIP_Z - 2) return null;
    const a = awayFromPaths(x, z);
    if (a < low || a > high) return null;
    const h = islesHeight(x, z);
    return h > -0.2 && h < 1.4 && caveRoof(x, z) < 500 ? h - 0.05 : null;
  };
  const hang = (x: number, z: number): number | null => {
    if (z > LIP_Z - 2.5 || awayFromPaths(x, z) > 0.8) return null;
    if (Math.hypot(x - PEARL_HALL.x, z - PEARL_HALL.z) < 6 || Math.hypot(x - GROTTO_POOL.x, z - GROTTO_POOL.z) < 3.6) return null;
    const y = caveRoof(x, z);
    return y < 500 ? y : null;
  };
  scatter(95 * k, 0.8, hang, () => { const long = 0.8 + r() ** 2 * 2.6; return (b) => dripstone(b, long, true); }, false);
  scatter(40 * k, 0.9, under(0.15, 1.8), () => { const long = 0.6 + r() ** 2 * 2.2; return (b) => dripstone(b, long, false); });
  scatter(34 * k, 0.8, under(0.1, 1.6), () => { const s = 0.3 + r() * 0.8; return (b) => caveStone(b, s); });
  scatter(44 * k, 0.6, (x, z) => { const a = Math.hypot(Math.max(0, Math.abs(x - GROTTO_POOL.x) - GROTTO_POOL.w / 2), Math.max(0, Math.abs(z - GROTTO_POOL.z) - GROTTO_POOL.d / 2)); return a > 0 && a < 1 ? islesHeight(x, z) - 0.03 : under(0.12, 1.3)(x, z); }, () => { const s = 0.45 + r() * 0.5; return (b) => fern(b, s); }, false);
  for (const list of cells.values()) yard.raise(list, list[0].z < LIP_Z ? (phone ? 45 : 80) : phone ? 75 : 190);
  group.add(yard.group);

  // stone columns from floor to roof
  for (const [x, z, q] of GROTTO_COLUMNS) yard.raise([{ x, z, fn: (b) => column(b, q, caveRoof(x, z)) }], 80);

  // ---- grass: green on the sand, sea grass on the reef, ferns of the dark
  const outside = { count: fine ? 9000 : phone ? 1500 : 3000, land: { minX: LAND.minX, maxX: LAND.maxX, minZ: LIP_Z + 1, maxZ: LAND.maxZ }, size: [0.26, 0.36] as [number, number], grows: (x: number, z: number): boolean => { const l = layAt(x, z); return l.rock < 0.5 && l.h > -0.02 && l.green > 0.45 && awayFromPaths(x, z) < 14 && fbm(x * 0.2 + 30, z * 0.2) > 0.42 && free(x, z, 0) && Math.abs(x - X) > 1.7; } };
  const nothing = { ...outside, count: 0 };
  const lawn = (name: string, ids: string[], seed: number, root: string, tip: string, plume: string, plumes: boolean, loose = nothing) => createTufts({ name, fine, phone, patches: ISLES_PATCHES.filter((p) => ids.includes(p.id)), height: islesHeight, seed, plumes, root, tip, plume, loose });
  const tufts = [
    lawn('isles', ['grass-ps-1', 'grass-ps-2', 'grass-ps-3'], 91, fine ? 'vec3(0.030, 0.062, 0.014)' : 'vec3(0.09, 0.20, 0.045)', fine ? 'vec3(0.130, 0.225, 0.040)' : 'vec3(0.40, 0.60, 0.13)', fine ? 'vec3(0.30, 0.29, 0.13)' : 'vec3(0.86, 0.78, 0.48)', true, outside),
    lawn('reef', ['grass-ps-4'], 92, fine ? 'vec3(0.018, 0.070, 0.058)' : 'vec3(0.05, 0.20, 0.17)', fine ? 'vec3(0.075, 0.260, 0.190)' : 'vec3(0.18, 0.60, 0.46)', 'vec3(0.40, 0.12, 0.16)', false),
    lawn('cave', ['grass-wg-1', 'grass-wg-2'], 93, fine ? 'vec3(0.014, 0.050, 0.070)' : 'vec3(0.04, 0.14, 0.20)', fine ? 'vec3(0.080, 0.260, 0.330)' : 'vec3(0.18, 0.50, 0.60)', fine ? 'vec3(0.30, 0.20, 0.62)' : 'vec3(0.55, 0.42, 0.95)', true),
  ];
  for (const t of tufts) group.add(t.group);
  group.updateMatrixWorld(true);
  group.traverse((o) => { o.matrixAutoUpdate = false; });

  let last = 0;
  return {
    yard,
    crystals: gems.lights,
    applyCave: (q) => sea.applyCave(q),
    update(elapsed, actors) {
      const dt = Math.min(0.1, Math.max(0, elapsed - last));
      last = elapsed;
      islesLight.time.value = elapsed % 1000;
      if (!fine) townLight.time.value = elapsed;
      const pressing: { x: number; z: number }[] = actors.fight ? [] : [actors.hero];
      for (const p of [actors.ally, actors.foe, ...actors.roamers]) if (p && pressing.length < 6) pressing.push(p);
      for (const t of tufts) t.press(elapsed, pressing, actors.fight, dt);
      if (fine) islesFeet.value.forEach((v, i) => {
        const p = i < pressing.length ? pressing[i] : actors.people[i - pressing.length];
        if (p) v.set(p.x, p.z, actors.fight && i < 2 ? 0.75 : 0.42);
        else v.set(1e4, 1e4, 0.4);
      });
    },
    prepareFrame(eye) {
      yard.look(eye);
      gems.prepare(eye);
      for (const t of tufts) t.prepare(eye);
    },
    dispose() {
      ground.dispose();
      sea.dispose();
      gems.dispose();
      yard.dispose();
      for (const t of tufts) t.dispose();
    },
  };
}

/** The middle of a column where the stone of the floor and of the roof have met. */
function column(b: TownBuilder, q: number, high: number): void {
  for (let i = 0; i < (b.fine ? 5 : 2); i++) {
    const a = i * 1.257, w = q * (i ? 0.42 : 0.6), x = i ? Math.sin(a) * q * 0.55 : 0, z = i ? Math.cos(a) * q * 0.55 : 0;
    b.moved(x, 0, z, a, () => dripstone(b, high * 0.62, false));
    b.moved(x, high + 0.4, z, a, () => dripstone(b, high * 0.62, true));
    const n = b.fine ? 24 : 7;
    b.wear({ layer: 7, metres: 4.6, tint: caveTone(0.80, 0.76, 0.72), weather: 0 }).lathe(x, z, Array.from({ length: n + 1 }, (_, j) => { const t = j / n; return [w * (0.62 + 0.75 * Math.abs(t * 2 - 1) ** 2.4 + 0.05 * Math.sin(t * 31 + i)), t * (high + 0.8) - 0.4] as [number, number]; }), b.fine ? 18 : 9);
  }
}

export function createIsles(phone: boolean): Isles {
  const group = new THREE.Group();
  group.name = 'Isles';
  group.visible = false;
  group.userData.noGrassBake = true;
  let built: Built | null = null, job: Promise<void> | null = null, gone = false;
  return {
    group,
    get ready() { return built !== null; },
    get lamps() { return built?.yard.lights ?? []; },
    get windows() { return built?.yard.windows ?? []; },
    get crystals() { return built?.crystals ?? []; },
    prepare() {
      job ??= Promise.resolve().then(() => { if (!gone) built = build(group, phone); }).catch((err) => { console.error('The isles could not be built.', err); });
      return job;
    },
    show(on) { group.visible = on; },
    applyAtmosphere(a, cave) {
      if (!group.visible) return;
      townLight.glow.value = Math.max(a.lamps, cave);
      islesLight.cave.value = cave;
      islesLight.day.value = a.daylight;
      built?.applyCave(cave);
    },
    update(elapsed, actors) { if (group.visible) built?.update(elapsed, actors); },
    prepareFrame(eye) { if (group.visible) built?.prepareFrame(eye); },
    dispose() {
      gone = true;
      built?.dispose();
      built = null;
      group.removeFromParent();
    },
  };
}

/** Lani's boat where it waits at Tidewater's little dock. */
export function createLaniBoat(): { group: THREE.Group; look(eye: THREE.Vector3): void; dispose(): void } {
  const yard = new Yard('Isles');
  yard.raise([{ x: TIDEWATER_BOAT.x, y: -0.1, z: TIDEWATER_BOAT.z, turn: TIDEWATER_BOAT.turn, fn: sailCanoe }], 90);
  yard.group.name = 'LaniBoat';
  return { group: yard.group, look: (eye) => yard.look(eye), dispose: () => { yard.group.removeFromParent(); yard.dispose(); } };
}

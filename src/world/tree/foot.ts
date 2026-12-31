import * as THREE from 'three';
import { ACORN_HOUSES, DECKS, DOOR_HOME, DUG_HOLES, GREAT_MAP, HAT_STAND, HOLLOW_CACTI, isInCrown, LAKE, NOT_HERE, NUT_HEAPS, ROOT_ARCH, TOWEL, TREE_BENCHES, TREE_LAMPS, TREE_LAND, TREE_NPCS, TREE_PATCHES, TREE_SIGNS } from '../../data/tree';
import { wetUniform } from '../../rendering/pbrSurfaces';
import { REALISTIC } from '../../rendering/quality';
import { stone, type Tone } from '../desert/structures';
import { createRealisticTrees, treesReady, type RealisticTrees, type TreeSpot } from '../realisticTrees';
import type { TownBuilder } from '../town/craft';
import { signpost } from '../town/props';
import { townLight, townPhotosReady } from '../town/surfaces';
import { createTufts, type TuftPlan, type Tufts } from '../tufts';
import { Yard } from '../yard';
import { createTreeGround, treeDamp, treeFeet } from './ground';
import { awayFromDecks, awayFromLand, awayFromLevel, bankAt, EARTH, FALLEN, groundAt, onEarth, PATH, noise, pathX, rootAt, ROUND, sandAt, seeded, TAKEN, trunkAt, waterAt, WATER, X, Z } from './land';
import { bush, createFlowers, createLawn, createWoods, fallenAcorn, flowerTone, giantAcorn, GOLD_LEAF, GREEN_LEAF, mushrooms, oakLeaf, plantLook, RUST_LEAF, sapling, type FlowerSpot, type WoodSpot } from './plants';
import type { Built } from './scene';
import { createTrunk } from './trunk';
import { acornHouse, acornLamp, bloomCactus, doorHome, dugHole, greatMap, hatStand, laundry, letterBox, logBench, notHereSign, nutHeap, sleepBasket, sunTowel, twigFence } from './village';
import { boardwalk, bulrush, createTreeWater, decks, knothole, lilies, lilyBeds, treeTime } from './water';

type Thing = { x: number; y: number; z: number; turn?: number; fn: (b: TownBuilder) => void };
type Land = { minX: number; maxX: number; minZ: number; maxZ: number };

/** The foot of the First Tree: Acornwick round the Great Map, the court before the round door, Rootwater and the Warm Hollow. Built in steps, so that the talk at the stump goes on meanwhile. */
export function* buildFoot(group: THREE.Group, phone: boolean): Generator<void, Built, void> {
  const fine = REALISTIC && townPhotosReady(), grown = fine && treesReady();
  plantLook.plain = !fine;
  const ground = yield* createTreeGround(phone), water = createTreeWater(ground.roots[4], fine, phone);
  yield;
  const trunk = yield* createTrunk(fine, phone);
  group.add(ground.group, water.group, trunk.group);
  const yard = new Yard('Tree'), r = seeded(5107), far = phone ? 105 : 1e9, here = phone ? 60 : 130, W = Math.PI / 2; // looking east
  const one = (x: number, z: number, turn: number, fn: (b: TownBuilder) => void, end = far, y = 0): void => yard.raise([{ x, y, z, turn, fn }], end);

  // ---- the way home, and Acornwick
  one(DOOR_HOME.x, DOOR_HOME.z, Math.PI, doorHome);
  yield;
  for (const h of ACORN_HOUSES) { one(h.x, h.z, h.door === 'east' ? W : -W, (b) => acornHouse(b, h)); yield; }
  one(GREAT_MAP.x, GREAT_MAP.z, 0, (b) => greatMap(b, GREAT_MAP.r, GREAT_MAP.h));
  yield;
  for (const [i, [x, z, q]] of NUT_HEAPS.entries()) { one(x, z, i * 2, (b) => nutHeap(b, q), here); yield; }
  yard.raise(DUG_HOLES.map(([x, z, q], i) => ({ x, z, turn: i * 1.9, fn: (b) => dugHole(b, q) })), here);
  TREE_BENCHES.filter(([, z]) => !isInCrown(z)).forEach(([x, z, turn]) => one(x, z, turn, logBench, here));

  // the small things: letter boxes in the corner beside each door, washing and fences behind the houses, boards beside the holes
  for (const h of ACORN_HOUSES) {
    const s = h.door === 'east' ? 1 : -1;
    one(h.x + s * (h.w / 2 - 0.35), h.z + h.d / 2 - 0.4, s * W, letterBox, here);
    if (h.kind === 'elder' || h.kind === 'healer') one(h.x - s * 7.6, h.z, W, (b) => laundry(b, 4.4), here);
    else one(h.x - s * (h.w / 2 + 0.2), h.z + h.d / 2 - 0.6, -s * W, sleepBasket, here);
    yield;
  }
  NOT_HERE.forEach(([x, z]) => one(x, z, 0, notHereSign, here));
  for (const s of [-1, 1]) {
    for (const x of [10.4, 15.2, 20.0]) one(X + s * x, Z + 51.7, 0, (b) => twigFence(b, 4.4), here);
    for (const z of [20.6, 32.6, 37.2, 48.4]) one(X + s * 26.7, Z + z, W, (b) => twigFence(b, 4.2), here);
    for (const x of [9.2, 14.0]) one(X + s * x, Z + 17.5, 0, (b) => twigFence(b, 4.4), here);
    yield;
  }

  // ---- the Warm Hollow
  for (const [i, [x, z, h]] of HOLLOW_CACTI.entries()) { one(x, z, i * 1.7, (b) => bloomCactus(b, h)); yield; }
  one(HAT_STAND.x, HAT_STAND.z, Math.PI, hatStand, here);
  one(TOWEL.x, TOWEL.z, TOWEL.turn, sunTowel, here);
  yield;

  // ---- Rootwater
  for (const d of decks()) { one(d.x, d.z, d.turn, (b) => boardwalk(b, d.long, d.wide, 2.7)); yield; }
  for (const s of water.springs) one(s.x, s.z, 0, (b) => knothole(b, s.w), phone ? 130 : 1e9, s.y);
  yield;
  const clearOfDecks = (x: number, z: number): boolean => awayFromDecks(x, z) > 2.2;
  for (const [x, z, q, n] of lilyBeds(phone ? 14 : 26, water.springs, clearOfDecks)) one(x, z, 0, (b) => lilies(b, q, n), phone ? 70 : 150, WATER + 0.012);
  yield;

  yard.lights.push(...trunk.lamps);
  yard.windows.push(...trunk.windows);

  // ---- lamps look at the way, signs at whoever comes
  /** The nearest place on a path, a boardwalk or in the hollow. */
  const way = (x: number, z: number): number => {
    let best = 1e9, turn = 0;
    const to = (a: number, b: number): void => { const d = Math.hypot(a - x, b - z); if (d > 0.4 && d < best) { best = d; turn = Math.atan2(a - x, b - z); } };
    const fit = (v: number, c: number, half: number): number => Math.min(c + half, Math.max(c - half, v));
    if (z > PATH.from) to(pathX(z), z);
    for (const [cx, cz, w, d] of EARTH) to(fit(x, cx, w * 0.8), fit(z, cz, d * 0.4));
    for (const b of DECKS) to(fit(x, b.x, b.w * 0.3), fit(z, b.z, b.d * 0.3));
    to(ROUND.x, ROUND.z);
    if (sandAt(x, z) > 0.5) { best = 1e9; to((TREE_LAND.hollow.minX + TREE_LAND.hollow.maxX) / 2, (TREE_LAND.hollow.minZ + TREE_LAND.hollow.maxZ) / 2); }
    return turn;
  };
  const lamps = TREE_LAMPS.filter(([, z]) => !isInCrown(z));
  for (const [i, [x, z]] of lamps.entries()) { one(x, z, way(x, z), acornLamp, here); if (i % 5 === 4) yield; }
  const turns: Record<string, number> = { 'sign-acornwick': 0.3, 'sign-great-map': -0.25, 'sign-tree-foot': 0.3, 'sign-rootwater': -W + 0.35, 'sign-warm-hollow': W };
  for (const s of TREE_SIGNS) if (!isInCrown(s.z)) one(s.x, s.z, turns[s.id] ?? 0, signpost, here);

  // ---- what grows and what has fallen, in squares of 24 m
  const cells = new Map<string, Thing[]>();
  const put = (t: Thing): void => { const key = `${Math.floor(t.x / 24)},${Math.floor(t.z / 24)}`, of = cells.get(key) ?? []; cells.set(key, of); of.push(t); };
  const taken: [number, number, number][] = TAKEN.filter(([, z]) => !isInCrown(z)).map(([x, z, q]) => [x, z, q]);
  for (const [x, z] of lamps) taken.push([x, z, 0.5]);
  for (const s of TREE_SIGNS) taken.push([s.x, s.z, 1.0]);
  taken.push([TOWEL.x, TOWEL.z, 1.3]);
  const spread = (count: number, own: number, land: Land, where: (x: number, z: number) => number | null, use: (x: number, y: number, z: number) => void): void => {
    for (let i = 0, tries = 0; i < count && tries < count * 60; tries++) {
      const x = land.minX + r() * (land.maxX - land.minX), z = land.minZ + r() * (land.maxZ - land.minZ), y = where(x, z);
      if (y === null || !taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + own)) continue;
      taken.push([x, z, own]);
      use(x, y, z);
      i++;
    }
  };
  /** Not walked on, `free` to `high` metres from where people walk, clear of roots, trunk and water; `sandy`: only in the sand (else only in the green). */
  const wild = (free: number, high: number, own = 0.6, dry = 1.0, sandy = false) => (x: number, z: number): number | null => {
    const a = awayFromLand(x, z);
    if (a < free || a > high || (sandAt(x, z) > 0.45) !== sandy || waterAt(x, z) < dry || awayFromDecks(x, z) < own + 0.8 || rootAt(x, z).d < own || trunkAt(x, z) < own + 1.5) return null;
    // the root over the path has its feet here, and the way through stays open
    if (Math.abs(z - ROOT_ARCH.z) < 3.4 && Math.abs(x - X) < ROOT_ARCH.half + 5) return null;
    return groundAt(x, z) - 0.05;
  };
  const near: Land = { minX: X - 72, maxX: X + 80, minZ: Z - 60, maxZ: Z + 78 }, village: Land = { minX: X - 42, maxX: X + 42, minZ: Z + 15, maxZ: Z + 74 }, lake: Land = { minX: LAKE.x - LAKE.rx - 4, maxX: LAKE.x + LAKE.rx + 4, minZ: LAKE.z - LAKE.rz - 4, maxZ: LAKE.z + LAKE.rz + 4 }, hollow: Land = { minX: X - 66, maxX: X - 20, minZ: Z - 38, maxZ: Z + 1 };
  const k = phone ? 0.55 : 1, turn = (): number => r() * 6.283, grow = (x: number, y: number, z: number, fn: (b: TownBuilder) => void): void => put({ x, y, z, turn: turn(), fn });
  const BLOOM: readonly Tone[] = [[0.78, 0.20, 0.34], [0.86, 0.80, 0.68], [0.82, 0.42, 0.50], [0.84, 0.56, 0.08], [0.46, 0.26, 0.66]];
  // very large acorns that nobody has found (or managed to carry), and leaves as big as beds
  for (const [x, z, q, a, cup] of FALLEN) { const y = Math.min(...[0, 1, 2, 3].map((i) => groundAt(x + Math.sin(i * W) * q, z + Math.cos(i * W) * q))); put({ x, y, z, turn: a, fn: (b) => fallenAcorn(b, q, cup > 0) }); taken.push([x, z, q * 1.7]); }
  one(X - 8.6, Z + 61.8, 0.6, (b) => b.within(new THREE.Matrix4().makeRotationZ(0.10), () => giantAcorn(b, 1.0, true)), here, -0.2); taken.push([X - 8.6, Z + 61.8, 1.5]);
  spread(46 * k, 1.1, near, wild(0.7, 24, 1.0), (x, y, z) => { const s = 1.3 + r() * 1.9, u = r(); grow(x, y + 0.06, z, (b) => oakLeaf(b, s, u < 0.55 ? GOLD_LEAF : u < 0.8 ? GREEN_LEAF : RUST_LEAF, 0.12)); });
  // shrubs: along the rim of the village and the paths, in bloom; then further out
  spread(34 * k, 1.1, village, wild(0.9, 6, 1.2), (x, y, z) => { const s = 0.75 + r() * 0.6, c = BLOOM[Math.floor(r() * 5)]; grow(x, y, z, (b) => bush(b, s, c)); });
  spread(60 * k, 1.4, near, wild(1.1, 34, 1.4), (x, y, z) => { const s = 0.9 + r() * 1.1, c = r() < 0.4 ? BLOOM[Math.floor(r() * 5)] : undefined; grow(x, y, z, (b) => bush(b, s, c)); });
  // little oaks out of forgotten acorns
  spread(24 * k, 0.8, village, wild(0.6, 9, 0.8), (x, y, z) => { const s = 0.9 + r() * 1.6; grow(x, y, z, (b) => sapling(b, s)); });
  spread(34 * k, 0.9, near, wild(0.7, 24, 0.9), (x, y, z) => { const s = 1.2 + r() * 2.2; grow(x, y, z, (b) => sapling(b, s)); });
  // mushrooms at the foot of the roots
  spread(30 * k, 0.5, near, (x, z) => { const d = rootAt(x, z).d; return d > 0.25 && d < 1.3 && awayFromLand(x, z) > 0.35 && awayFromLand(x, z) < 22 && waterAt(x, z) > 1 && sandAt(x, z) < 0.3 && trunkAt(x, z) > 1.2 ? groundAt(x, z) - 0.02 : null; }, (x, y, z) => { const s = 0.4 + r() * 0.8; grow(x, y, z, (b) => mushrooms(b, s)); });
  yield;
  // the lake: bulrushes with their feet in it, stones at its rim
  const bank = (x: number, z: number): number | null => { const d = waterAt(x, z); return d > -1.6 && d < 0.7 && awayFromLand(x, z) > 1.1 && awayFromDecks(x, z) > 2.0 && rootAt(x, z).d > 0.5 && water.springs.every((s) => Math.hypot(s.x - x, s.foot - z) > s.w) ? Math.max(WATER - 0.35, groundAt(x, z)) : null; };
  spread(84 * k, 0.55, lake, bank, (x, y, z) => { const s = 1.0 + r() * 1.0; grow(x, y, z, (b) => bulrush(b, s)); });
  spread(54 * k, 0.7, lake, (x, z) => { const d = waterAt(x, z); return d > -2.4 && d < 1.6 && awayFromLand(x, z) > 0.9 && awayFromDecks(x, z) > 2.3 && rootAt(x, z).d > 0.4 ? groundAt(x, z) - 0.06 : null; }, (x, y, z) => { const s = 0.24 + r() ** 2 * 0.85; grow(x, y, z, (b) => stone(b, s, 0.72, [1.75, 1.30, 0.92], 0.45)); });
  spread(26 * k, 0.8, near, wild(0.8, 26, 0.8), (x, y, z) => { const s = 0.25 + r() ** 2 * 0.8; grow(x, y, z, (b) => stone(b, s, 0.7, [1.80, 1.38, 0.92], 0.55)); });
  // the hollow: small cacti and warm stones along the bark
  spread(20 * k, 0.6, hollow, wild(0.5, 8, 0.5, 1, true), (x, y, z) => { const s = 0.7 + r() * 1.0; grow(x, y, z, (b) => bloomCactus(b, s)); });
  spread(26 * k, 0.6, hollow, wild(0.4, 8, 0.4, 1, true), (x, y, z) => { const s = 0.2 + r() ** 2 * 0.7; grow(x, y, z, (b) => stone(b, s, 0.66, [1.35, 0.98, 0.62], 0.02)); });
  for (const list of cells.values()) { yield; yard.raise(list, phone ? 70 : 150, 'both', 0.55); }
  yield;
  group.add(yard.group);

  // ---- woods all round: grown trees close by, round ones on the hills
  const trees: TreeSpot[] = [], hills: WoodSpot[] = [];
  /** Metres outside the ring of level ground where trees may stand; the view from the south door stays open. */
  const forest = (lowest: number, high: number) => (x: number, z: number): number | null => { const a = awayFromLevel(x, z); return a < lowest || a > high || rootAt(x, z).d < 3 || trunkAt(x, z) < 9 || waterAt(x, z) < 3 || sandAt(x, z) > 0.1 || (Math.abs(x - X) < 11 && z > Z + 58 && z < Z + 84) ? null : groundAt(x, z) - 0.15; };
  if (grown) {
    spread(64, 4.2, { minX: X - 90, maxX: X + 100, minZ: Z - 80, maxZ: Z + 110 }, forest(7, 34), (x, y, z) => trees.push({ x, y, z, scale: 0.85 + r() * 0.7, turn: turn(), woods: false, kind: r() < 0.22 ? 'birch' : 'oak', tint: [1.05 + r() * 0.5, 1.02 + r() * 0.1, 0.62 + r() * 0.2] }));
    spread(210, 4.6, { minX: X - 160, maxX: X + 170, minZ: Z - 150, maxZ: Z + 170 }, forest(30, 100), (x, y, z) => trees.push({ x, y, z, scale: 1.05 + r() * 0.9, turn: turn(), woods: true, kind: r() < 0.16 ? 'birch' : 'oak', tint: [1.0 + r() * 0.5, 1.0, 0.60 + r() * 0.2] }));
  } else spread(phone ? 70 : 150, 4.6, { minX: X - 120, maxX: X + 130, minZ: Z - 110, maxZ: Z + 130 }, forest(8, 80), (x, y, z) => hills.push({ x, y, z, high: 7 + r() * 6, gold: r() }));
  {
    const first = fine ? 118 : phone ? 60 : 85, last = fine ? 480 : phone ? 190 : 280, count = fine ? 1500 : phone ? 170 : 380;
    for (let i = 0; i < count; i++) { const a = r() * 6.283, d = Math.sqrt(first * first + r() * (last * last - first * first)), x = X + Math.sin(a) * d, z = Z + 10 + Math.cos(a) * d; if (forest(fine ? 96 : 60, 1e9)(x, z) !== null && noise(x * 0.016 + 5, z * 0.016) > 0.28 + r() * 0.25) hills.push({ x, y: groundAt(x, z) - 0.6, z, high: 9 + r() * 9 + d * 0.012, gold: r() * 0.9 }); }
  }
  yield;
  const woods = createWoods(hills, fine, phone);
  group.add(woods.group);
  let wood: RealisticTrees | null = null;
  if (trees.length) { wood = createRealisticTrees(trees); if (wood) group.add(wood.group); }

  yield;

  // ---- flowers: low ones in the meadows people walk through, tall ones beside them
  const flowers: FlowerSpot[] = [];
  const clear = (x: number, z: number): boolean => TREE_NPCS.every((n) => Math.hypot(n.x - x, n.z - z) > 1.0) && taken.every(([a, b, q]) => q < 0.9 || Math.hypot(a - x, b - z) > q * 0.9);
  const inPatch = (x: number, z: number, more = 0.3): boolean => TREE_PATCHES.some((p) => Math.abs(p.x - x) < p.w / 2 + more && Math.abs(p.z - z) < p.d / 2 + more);
  const sow = (count: number, land: Land, high: number, sandy: boolean): void => {
    for (let i = 0; i < count; i++) {
      const x = land.minX + r() * (land.maxX - land.minX), z = land.minZ + r() * (land.maxZ - land.minZ), own = r(), a = awayFromLand(x, z), s = sandAt(x, z);
      if (a > high || (sandy ? s < 0.6 : s > 0.3) || onEarth(x, z) || awayFromDecks(x, z) < 0.45 || bankAt(x, z) < 1.3 || rootAt(x, z).d < 0.3 || trunkAt(x, z) < 1 || inPatch(x, z) || !clear(x, z)) continue;
      // in drifts, and thinner where one walks most
      const drift = Math.sin(x * 0.42 + Math.sin(z * 0.31) * 2) * Math.sin(z * 0.38 + Math.sin(x * 0.27 + 2) * 2);
      if (r() > (sandy ? 0.70 : 0.54) + drift * 0.70) continue;
      const tall = a > 0.8 && !sandy && own < 0.34;
      flowers.push({ x, y: groundAt(x, z), z, kind: tall ? 2 : own < 0.62 ? 0 : 1, size: (tall ? 0.85 : sandy ? 1.0 : 0.80) + r() * 0.55, tone: tall ? ([[0.42, 0.20, 0.62], [0.72, 0.22, 0.46], [0.26, 0.28, 0.72]] as const)[Math.floor(r() * 3)] as unknown as Tone : flowerTone(x, z, r(), sandy) });
    }
  };
  sow(fine ? 7600 : phone ? 620 : 1700, village, 14, false);
  sow(fine ? 5000 : phone ? 420 : 1200, near, 18, false);
  sow(fine ? 1500 : phone ? 130 : 380, hollow, 3, true);
  yield;
  const beds = createFlowers(flowers, fine, phone);
  group.add(beds.group);
  yield;

  // ---- grass: tall where wild creatures hide, low everywhere else
  const lawn = (x: number, z: number): boolean => { const a = awayFromLand(x, z); return a < 26 && !onEarth(x, z) && awayFromDecks(x, z) > 0.3 && sandAt(x, z) < 0.3 && bankAt(x, z) > 1.4 && rootAt(x, z).d > 0.15 && trunkAt(x, z) > 0.8 && !inPatch(x, z, 0) && taken.every(([p, q, s]) => s < 1.3 || s > 6 || Math.hypot(p - x, q - z) > s * 0.8); };
  const sprout = (x: number, z: number): boolean => sandAt(x, z) > 0.55 && awayFromLand(x, z) < 5 && awayFromLand(x, z) > 0.2 && rootAt(x, z).d > 0.2 && trunkAt(x, z) > 1;
  const inHollow = (p: { zone: string }): boolean => p.zone === 'warm-hollow', foot = TREE_PATCHES.filter((p) => !isInCrown(p.z));
  const base: Pick<TuftPlan, 'fine' | 'phone' | 'height' | 'plumes' | 'end'> = { fine, phone, height: groundAt, plumes: false, end: 44 };
  const tufts: Tufts[] = [];
  for (const plan of [
    ({ ...base, name: 'acornwick', patches: foot.filter((p) => !inHollow(p)), seed: 911, root: fine ? 'vec3(0.022, 0.056, 0.008)' : 'vec3(0.080, 0.180, 0.026)', tip: fine ? 'vec3(0.190, 0.330, 0.044)' : 'vec3(0.250, 0.420, 0.070)', plume: 'vec3(0.4, 0.5, 0.1)', loose: { count: fine ? 3300 : phone ? 1100 : 3600, land: village, size: [0.17, 0.26], grows: lawn } }),
    ({ ...base, name: 'rootmeadow', patches: [], seed: 915, root: fine ? 'vec3(0.022, 0.056, 0.008)' : 'vec3(0.080, 0.180, 0.026)', tip: fine ? 'vec3(0.170, 0.310, 0.044)' : 'vec3(0.235, 0.410, 0.070)', plume: 'vec3(0.4, 0.5, 0.1)', loose: { count: fine ? 4000 : phone ? 1200 : 4200, land: near, size: [0.20, 0.36], grows: (x, z) => !(x > village.minX && x < village.maxX && z > village.minZ && z < village.maxZ) && lawn(x, z) } }),
    ({ ...base, name: 'hollow', patches: foot.filter(inHollow), seed: 921, plumes: true, root: fine ? 'vec3(0.075, 0.072, 0.016)' : 'vec3(0.240, 0.220, 0.060)', tip: fine ? 'vec3(0.340, 0.310, 0.055)' : 'vec3(0.500, 0.430, 0.120)', plume: fine ? 'vec3(0.60, 0.33, 0.13)' : 'vec3(0.720, 0.440, 0.220)', loose: { count: fine ? 900 : phone ? 160 : 400, land: hollow, size: [0.3, 0.4], grows: sprout } }),
  ] satisfies TuftPlan[]) { const t = createTufts(plan); tufts.push(t); group.add(t.group); yield; }
  // a real lawn close by (computers)
  const lawns = fine ? yield* createLawn({ minX: X - 62, maxX: X + 62, minZ: Z - 40, maxZ: Z + 72 }, 7.5, (x, z) => awayFromLand(x, z) < 12 && lawn(x, z), groundAt) : null;
  if (lawns) group.add(lawns.group);
  group.updateMatrixWorld(true);
  group.traverse((o) => { if (!(o as THREE.InstancedMesh).isInstancedMesh && !o.userData.moves) o.matrixAutoUpdate = false; });

  let last = 0;
  return {
    yard,
    update(elapsed, actors) {
      const dt = Math.min(0.1, Math.max(0, elapsed - last));
      last = elapsed;
      treeTime.value = elapsed % 9000;
      treeDamp.value = wetUniform.value;
      if (!fine) townLight.time.value = elapsed;
      const pressing: { x: number; z: number }[] = actors.fight ? [] : [actors.hero];
      for (const p of [actors.ally, actors.foe, ...actors.roamers]) if (p && pressing.length < 6) pressing.push(p);
      for (const t of tufts) t.press(elapsed, pressing, actors.fight, dt);
      lawns?.press(elapsed, pressing);
      if (fine) treeFeet.value.forEach((v, i) => {
        const p = i < pressing.length ? pressing[i] : actors.people[i - pressing.length];
        if (p) v.set(p.x, p.z, actors.fight && i < 2 ? 0.75 : 0.42);
        else v.set(1e4, 1e4, 0.4);
      });
    },
    prepareFrame(camera, focus, fight, elapsed) {
      yard.look(camera.position);
      trunk.look(camera.position);
      for (const t of tufts) t.prepare(camera.position);
      beds.prepare(camera.position);
      lawns?.prepare(camera.position);
      wood?.prepare(camera, focus, fight, elapsed);
    },
    dispose() {
      ground.dispose();
      water.dispose();
      trunk.dispose();
      yard.dispose();
      woods.dispose();
      beds.dispose();
      lawns?.dispose();
      wood?.dispose();
      for (const t of tufts) t.dispose();
    },
  };
}

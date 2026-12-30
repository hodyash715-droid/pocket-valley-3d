import * as THREE from 'three';
import { BIG_TENT, BIG_WHEEL, CAROUSEL, CHAIR_SWING, COASTER_STATION, HIGH_STRIKER, LAUGHING_GATE, LOST_SHELF, MIRROR_BACK, MIRROR_TENT, OLD_CARS, PARK_BENCHES, PARK_LAMPS, PARK_PATCHES, PARK_SIGNS, PARK_STALLS, PARK_TREES, PARK_WAGONS, POPCORN_CART, RING, RING_DRUM, RING_MASTS, STANDS, STAR_TENT, TEACUPS, TICKET_BOOTH } from '../../data/park';
import type { NightLamp } from '../../rendering/nightLight';
import { wetUniform } from '../../rendering/pbrSurfaces';
import { REALISTIC } from '../../rendering/quality';
import type { AtmosphereState } from '../atmosphere';
import type { DesertActors } from '../desert';
import { seeded } from '../desert/land';
import { scrub, stone } from '../desert/structures';
import { plainTree } from '../jungle/structures';
import { createRealisticTrees, treesReady, type RealisticTrees, type TreeSpot } from '../realisticTrees';
import { V, type TownBuilder } from '../town/craft';
import { railFence, signpost } from '../town/props';
import { townLight, townPhotosReady } from '../town/surfaces';
import { createTufts } from '../tufts';
import { Yard } from '../yard';
import { LOOP, onTrack, TRACK } from './coaster';
import { CARS, carouselTurn, COUPLED, horseLift, trainClock, wheelTurn } from './seats';
import { createParkGround, parkDamp, parkFeet } from './ground';
import { BLUE, Bulbs, CREAM, GOLDEN, GREEN, parkTime, PINK, RED, SHOW, TAU, TEAL, VIOLET } from './kit';
import { awayFromLand, awayFromLevel, layAt, parkHeight, TAKEN, X, Z } from './land';
import { braces, cabin, carouselBody, carouselFoot, carouselHorses, chain, coasterCar, coasterStation, cupFloor, loopFrame, rails, swingCrown, swingFoot, teacup, trestle, wheelFrame, wheelRing } from './rides';
import { bigTent, drum, gameStall, highStriker, laughingGate, lostShelf, mast, measure, mirrorTent, oldCar, parkBench, parkLamp, pennants, popcornCart, ringCurb, ringGate, ropeFence, showThings, showWagon, stands, starTent, string, ticketBooth } from './structures';

/**
 * Merrymoor: Stubtown round its carousel, the Midway with the big wheel, Loop Meadow with the roller coaster and the
 * ring of the Big Top. Built once, when Usher Smudge first holds the curtain (or when a saved game wakes up there).
 * Phones and the classic look get the same places with fewer corners, rounder trees and plain colours. Every ride
 * really turns; whatever turns stands still while nobody can see it. The coloured bulbs are screwed to the things.
 */

export interface Park {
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
interface Built { yard: Yard; update: Park['update']; prepareFrame: Park['prepareFrame']; dispose(): void }
/** One thing that moves, and how. */
interface Mover { o: THREE.Object3D; move(o: THREE.Object3D, t: number): void }


function build(group: THREE.Group, phone: boolean): Built {
  const fine = REALISTIC && townPhotosReady(), grown = fine && treesReady();
  const ground = createParkGround(phone);
  group.add(ground.group);
  const yard = new Yard('Park'), r = seeded(1886), trees: TreeSpot[] = [], movers: Mover[] = [], fixed = new Bulbs();
  const far = phone ? 105 : 1e9, here = phone ? 60 : 130, W = Math.PI / 2; // looking east
  const one = (x: number, z: number, turn: number, fn: (b: TownBuilder) => void, end = far, y = 0): void => yard.raise([{ x: X + x, y, z: Z + z, turn, fn }], end);
  /** Something that moves, with bulbs of its own. */
  const ride = (x: number, y: number, z: number, fn: (b: TownBuilder, bulbs: Bulbs) => void, move: Mover['move'], end = far): THREE.Object3D => {
    const own = new Bulbs(), o = yard.loose(x, y, z, (b) => fn(b, own), end), m = own.mesh(phone);
    if (m) { m.matrixAutoUpdate = false; o.add(m); }
    movers.push({ o, move });
    return o;
  };

  // ---- the mirror, and the town round the carousel
  yard.raise([{ x: MIRROR_BACK.x, z: MIRROR_BACK.z, turn: Math.PI, fn: (b) => mirrorTent(b, fixed) }], far);
  yard.raise([{ x: TICKET_BOOTH.x, z: TICKET_BOOTH.z, turn: Math.PI, fn: (b) => ticketBooth(b, TICKET_BOOTH.r, fixed) }], here);
  PARK_WAGONS.forEach((h) => yard.raise([{ x: h.x, z: h.z, turn: h.door === 'east' ? W : -W, fn: (b) => showWagon(b, { long: h.d, deep: h.w, h: h.h, paint: h.paint, kind: h.kind }, fixed) }], far));
  yard.raise([{ x: LOST_SHELF.x, z: LOST_SHELF.z, turn: Math.PI, fn: (b) => lostShelf(b, LOST_SHELF.w, LOST_SHELF.d) }], here);
  yard.raise([{ x: POPCORN_CART.x, z: POPCORN_CART.z, fn: (b) => popcornCart(b, POPCORN_CART.w, POPCORN_CART.d, fixed) }], here);
  yard.raise([{ x: LAUGHING_GATE.x, z: LAUGHING_GATE.z, fn: (b) => laughingGate(b, LAUGHING_GATE.half, fixed) }], phone ? 130 : 1e9);
  yard.raise(PARK_BENCHES.map(([x, z, turn]) => ({ x, z, turn, fn: parkBench })), here);
  for (const z of [17.2, 33.6]) one(0, z, 0, (b) => string(b, V(-15.9, 4.0, 0), V(15.9, 4.0, 0), 0.7, fixed, 1.15), here);
  for (const s of [-1, 1]) one(0, 0, 0, (b) => pennants(b, V(s * 15.8, 3.9, 21.2), V(s * 6.6, 6.6, 9.0), 0.8), here);
  yard.raise([{ x: CAROUSEL.x, z: CAROUSEL.z, fn: (b) => carouselFoot(b, CAROUSEL.r) }], far);
  ride(CAROUSEL.x, 0, CAROUSEL.z, (b, bulbs) => carouselBody(b, CAROUSEL.r, CAROUSEL.h, bulbs), (o, t) => { o.rotation.y = carouselTurn(t); });
  for (let k = 0; k < 3; k++) ride(CAROUSEL.x, 0.42, CAROUSEL.z, (b) => carouselHorses(b, k), (o, t) => { o.rotation.y = carouselTurn(t); o.position.y = horseLift(t, k); }, phone ? 70 : 170);

  // computers: the rows of bulbs on the rides throw light as well, a little of it from each side
  const shine = (x: number, z: number, r: number, y: number, count: number, light: [number, number, number], reach: number): void => { for (let i = 0; i < count; i++) { const a = ((i + 0.5) / count) * TAU; yard.windows.push({ x: x + Math.sin(a) * r, y, z: z + Math.cos(a) * r, light, reach }); } };
  shine(CAROUSEL.x, CAROUSEL.z, 5.6, 4.4, 8, [9, 6.0, 2.7], 8);
  shine(CAROUSEL.x, CAROUSEL.z, 1.9, 3.9, 3, [8, 5.4, 2.5], 7);
  shine(TEACUPS.x, TEACUPS.z, 4.1, 1.5, 5, [4.5, 3.0, 1.8], 5);
  shine(CHAIR_SWING.x, CHAIR_SWING.z, 3.2, 5.4, 3, [10, 6.6, 3.2], 9);
  for (const e of [-1, 0, 1]) for (const q of [-2.2, 2.2]) yard.windows.push({ x: BIG_WHEEL.x + e * 5.4, y: 4.6, z: BIG_WHEEL.z + q, light: [9, 6.0, 2.8], reach: 9 });
  yard.windows.push({ x: X + 44.4, y: 3.4, z: Z - 58.8, light: [11, 7.0, 3.0], reach: 10 });

  // behind the wagons: more of them, for show, and fences that keep the heather out
  for (const [x, z, t, c, kind] of [[-31.4, 24.6, W + 0.12, 0xb05a2a, 'healer'], [31.6, 25.8, -W - 0.1, 0x3a7a6a, 'tickets'], [-15.6, 52.6, 2.86, 0x8a3a5a, 'tickets'], [16.4, 53.0, -2.9, 0x34569c, 'healer']] as const) yard.raise([{ x: X + x, y: Math.max(0, parkHeight(X + x, Z + z) - 0.25), z: Z + z, turn: t, fn: (b) => showWagon(b, { long: 7.6, deep: 3.9, h: 4.4, paint: c, kind }, fixed) }], far, 'both');
  for (const s of [-1, 1]) { one(s * 24.8, 25.0, W, (b) => ropeFence(b, 6.8), here); one(s * 15.8, 43.2, 0, (b) => ropeFence(b, 17), here); one(s * 24.8, 41.0, W, (b) => ropeFence(b, 4.4), here); one(s * 16.4, 8.8, 0, (b) => ropeFence(b, 16.6), here); one(s * 7.2, 45.8, W, (b) => ropeFence(b, 5.2), here); }

  // ---- the Midway
  PARK_STALLS.forEach((q) => yard.raise([{ x: q.x, z: q.z, turn: q.kind === 'floss' ? 0 : 0, fn: (b) => gameStall(b, q.w, q.d, q.cloth, q.kind, fixed) }], here));
  yard.raise([{ x: HIGH_STRIKER.x, z: HIGH_STRIKER.z, turn: Math.PI, fn: (b) => highStriker(b, HIGH_STRIKER.h, fixed) }], here);
  for (const s of [-1, 1]) one(0, 0, 0, (b) => { string(b, V(s * 6.4, 5.2, 8.0), V(s * 10.8, 3.9, -5.2), 0.9, fixed); }, here);
  one(0, 0, 0, (b) => string(b, V(-10.6, 3.9, -5.2), V(-11.4, 3.9, -18.8), 0.5, fixed), here);
  const wheel = BIG_WHEEL, roll = wheelTurn;
  yard.raise([{ x: wheel.x, z: wheel.z, fn: (b) => wheelFrame(b, wheel.y, wheel.r, fixed) }], phone ? 170 : 1e9);
  ride(wheel.x, wheel.y, wheel.z, (b, bulbs) => wheelRing(b, wheel.r, wheel.cars, bulbs), (o, t) => { o.rotation.z = roll(t); }, phone ? 170 : 1e9);
  for (let i = 0; i < wheel.cars; i++) {
    const a = (i / wheel.cars) * TAU;
    ride(wheel.x, wheel.y, wheel.z, (b) => cabin(b, SHOW[i % 6], i % 6 === 2 ? BLUE : CREAM), (o, t) => { const q = a - roll(t); o.position.set(wheel.x + Math.sin(q) * wheel.r, wheel.y + Math.cos(q) * wheel.r, wheel.z); o.rotation.z = 0.035 * Math.sin(t * 1.3 + i * 1.9); }, phone ? 130 : 1e9);
  }
  yard.raise([{ x: CHAIR_SWING.x, z: CHAIR_SWING.z, fn: (b) => swingFoot(b, CHAIR_SWING.h, fixed) }], far);
  ride(CHAIR_SWING.x, CHAIR_SWING.h, CHAIR_SWING.z, swingCrown, (o, t) => { o.rotation.set(0.05 * Math.cos(t * 0.21), t * 0.92, 0.05 * Math.sin(t * 0.21)); });
  const cups = (t: number): number => t * 0.30;
  ride(TEACUPS.x, 0, TEACUPS.z, (b, bulbs) => cupFloor(b, TEACUPS.r, bulbs), (o, t) => { o.rotation.y = cups(t); });
  for (let i = 0; i < 6; i++) ride(TEACUPS.x, 0.27, TEACUPS.z, (b) => teacup(b, [RED, BLUE, GOLDEN, TEAL, PINK, VIOLET][i], i % 2 === 1), (o, t) => { const a = (i / 6) * TAU + cups(t); o.position.set(TEACUPS.x + Math.sin(a) * 2.95, 0.27, TEACUPS.z + Math.cos(a) * 2.95); o.rotation.y = -t * (0.7 + (i % 3) * 0.22) + i; }, phone ? 60 : 150);
  for (const s of [-1, 1]) { one(s * 25.0, 2.3, 0, (b) => ropeFence(b, 40), here); one(s * 45.2, -13.8, W, (b) => ropeFence(b, 31.6), here); }
  one(-24.8, -30.2, 0, (b) => ropeFence(b, 40), here); one(12.6, -30.2, 0, (b) => ropeFence(b, 15.8), here); one(39.6, -30.2, 0, (b) => ropeFence(b, 11), here);

  // ---- the roller coaster: rails, trestles under them, station, train
  const n = TRACK.length, piece = 24, top = TRACK.reduce((m, s, i) => (s.y > TRACK[m].y ? i : m), 0);
  for (let i = 0; i < n; i += piece) yard.raise([{ x: 0, z: 0, fn: (b) => rails(b, i, Math.min(n, i + piece), fixed) }], phone ? 150 : 1e9);
  const lift = TRACK.findIndex((s) => s.x > X - 45 && s.z < Z - 76);
  for (let i = lift; i < top; i += 40) yard.raise([{ x: 0, z: 0, fn: (b) => chain(b, i, Math.min(top, i + 40)) }], here);
  const looping = (i: number): boolean => { const s = TRACK[i]; return s.x > X + 43 && s.x < X + 49 && s.z > Z - 65.2 && s.z < Z - 52.4 && s.y > LOOP.y + 0.5; };
  const spots: { i: number; floor: number }[] = [];
  for (let i = 0; i < n; i += 13) {
    const s = TRACK[i], floor = parkHeight(s.x, s.z);
    if (looping(i) || s.y - floor < 1.2 || awayFromLand(s.x, s.z) < 1.3 || (Math.abs(s.z - (Z - 56)) < 2.6 && Math.abs(s.x - (X - 44.4)) < 1)) continue;
    // nothing may stand where the train comes through further down
    if (TRACK.some((q, j) => Math.min(Math.abs(j - i), n - Math.abs(j - i)) > 30 && q.y < s.y && Math.hypot(q.x - s.x, q.z - s.z) < 2.3 + (s.y - q.y) * 0.09)) continue;
    spots.push({ i, floor });
  }
  for (let k = 0; k < spots.length; k += 4) {
    const some = spots.slice(k, k + 5);
    yard.raise([{ x: 0, z: 0, fn: (b) => some.forEach(({ i, floor }, m) => { if (m < 4) trestle(b, i, floor); const to = some[m + 1]; if (m < 4 && to && to.i - i < 28) braces(b, i, to.i, floor, to.floor); }) }], phone ? 150 : 1e9);
  }
  yard.raise([{ x: 0, z: 0, fn: loopFrame }], phone ? 150 : 1e9);
  yard.raise([{ x: COASTER_STATION.x, z: COASTER_STATION.z, turn: W, fn: (b) => coasterStation(b, COASTER_STATION.long, fixed) }], far);
  one(-42.6, -51.6, W, measure, here);
  const basis = new THREE.Matrix4(), bx = V(0, 0, 0), by = V(0, 0, 0), bz = V(0, 0, 0);
  for (let i = 0; i < CARS; i++) ride(X, 5, Z, (b) => coasterCar(b, i === 0, [RED, BLUE, GOLDEN, GREEN][i]), (o, t) => {
    const s = onTrack(trainClock(t) + (1.5 - i) * COUPLED);
    bx.set(-s.r[0], -s.r[1], -s.r[2]); by.set(s.u[0], s.u[1], s.u[2]); bz.set(s.f[0], s.f[1], s.f[2]);
    o.quaternion.setFromRotationMatrix(basis.makeBasis(bx, by, bz));
    o.position.set(s.x + s.u[0] * 0.10, s.y + s.u[1] * 0.10, s.z + s.u[2] * 0.10);
  }, phone ? 170 : 1e9);

  // ---- Loop Meadow
  OLD_CARS.forEach(([x, z, t, kind]) => yard.raise([{ x, z, turn: t, fn: (b) => oldCar(b, kind) }], here));
  yard.raise([{ x: STAR_TENT.x, z: STAR_TENT.z, turn: W * 0.55, fn: (b) => starTent(b, STAR_TENT.r, fixed) }], here);
  for (const s of [-1, 1]) for (const [x, z, long] of [[14.4, -38.6, 19], [32.6, -38.6, 17], [14.4, -70.2, 19], [32.6, -70.2, 17]]) one(s * x, z, 0, (b) => railFence(b, -long / 2, long / 2), here);
  one(41.7, -46.2, W, (b) => railFence(b, -7, 7), here); one(41.7, -62.6, W, (b) => railFence(b, -7, 7), here); one(-41.7, -45.4, W, (b) => railFence(b, -6, 6), here); one(-41.7, -64.6, W, (b) => railFence(b, -5, 5), here);

  // ---- the ring and the big tent
  one(0, -79.4, 0, (b) => ringGate(b, 4.5, 5.6, fixed), far);
  yard.raise([{ x: RING.x, z: RING.z, fn: (b) => ringCurb(b, RING.r, fixed) }], here);
  STANDS.forEach((q) => yard.raise([{ x: q.x, z: q.z, turn: q.x < X ? W : -W, fn: (b) => stands(b, q.d, q.w) }], far));
  RING_MASTS.forEach(([x, z], i) => yard.raise([{ x, z, fn: (b) => { mast(b, 8.6, SHOW[i]); b.lights.push(b.world(V(x < X ? 1.4 : -1.4, 4.4, z > RING.z ? -1.4 : 1.4))); } }], far));
  one(0, 0, 0, (b) => { const p = RING_MASTS.map(([x, z]) => V(x - X, 8.4, z - Z)); for (const [i, j] of [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]]) string(b, p[i], p[j], 1.5, fixed, 1.1); for (const i of [2, 3]) string(b, p[i], V(i === 2 ? -4.6 : 4.6, 17.6, -125 + 1), 0.9, fixed, 1.4); });
  yard.raise([{ x: RING_DRUM.x, z: RING_DRUM.z, fn: (b) => drum(b, RING_DRUM.r) }], here);
  yard.raise([{ x: BIG_TENT.x, z: BIG_TENT.z, fn: (b) => bigTent(b, BIG_TENT.r, BIG_TENT.wall, BIG_TENT.h, fixed) }]);
  one(-7.6, -107.8, 0.3, showThings, here); for (const [x, z, q, h] of [[6.6, -107.6, 0.7, 0.6], [8.2, -107.9, 0.55, 0.45], [7.4, -107.7, 0.45, 1.05]]) one(x, z, 0, (b) => drum(b, q, h), here);
  for (const s of [-1, 1]) one(s * 14.9, -103.4, W, (b) => ropeFence(b, 6), here);

  // ---- lamps, signs
  for (let i = 0; i < PARK_LAMPS.length; i += 2) yard.raise(PARK_LAMPS.slice(i, i + 2).map(([x, z]) => ({ x, z, turn: i, fn: parkLamp })), here);
  PARK_SIGNS.forEach((s) => yard.raise([{ x: s.x, z: s.z, turn: s.x < X ? 0.3 : -0.3, fn: signpost }], here));

  // ---- what grows on the moor, in squares of 24 m
  const cells = new Map<string, Thing[]>();
  const put = (t: Thing): void => { const key = `${Math.floor(t.x / 24)},${Math.floor(t.z / 24)}`, of = cells.get(key) ?? []; cells.set(key, of); of.push(t); };
  const taken: [number, number, number][] = TAKEN.map(([x, z, q]) => [x, z, q]);
  for (let i = 0; i < n; i += 8) taken.push([TRACK[i].x, TRACK[i].z, 2.4]);
  for (const [x, z] of [[-31.4, 24.6], [31.6, 25.8], [-15.6, 52.6], [16.4, 53.0]]) taken.push([X + x, Z + z, 5.5]);
  const spread = (count: number, own: number, land: { minX: number; maxX: number; minZ: number; maxZ: number }, where: (x: number, z: number) => number | null, use: (x: number, y: number, z: number) => void): void => {
    for (let i = 0, tries = 0; i < count && tries < count * 50; tries++) {
      const x = land.minX + r() * (land.maxX - land.minX), z = land.minZ + r() * (land.maxZ - land.minZ), y = where(x, z);
      if (y === null || !taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + own)) continue;
      taken.push([x, z, own]);
      use(x, y, z);
      i++;
    }
  };
  /** On the slopes between `low` and `high` metres from level ground, off the boulders. */
  const slope = (low: number, high: number) => (x: number, z: number): number | null => {
    const a = awayFromLevel(x, z);
    if (a < low || a > high || awayFromLand(x, z) < 1.6) return null;
    const l = layAt(x, z);
    return l.rock < 0.3 ? l.h - 0.06 : null;
  };
  const near = { minX: X - 78, maxX: X + 80, minZ: Z - 150, maxZ: Z + 72 }, wide = { minX: X - 140, maxX: X + 140, minZ: Z - 215, maxZ: Z + 130 };
  if (grown) {
    const green = (): [number, number, number] => { const q = r(); return q < 0.5 ? [1, 1, 1] : q < 0.8 ? [1.12, 1.08, 0.8] : [0.86, 0.95, 0.9]; };
    const plant = (count: number, own: number, where: (x: number, z: number) => number | null, size: [number, number], land: typeof near, woods: boolean): void => spread(count, own, land, where, (x, y, z) => { const q = r(); trees.push({ x, y: y - 0.1, z, scale: size[0] + r() * size[1], turn: r() * 6.283, woods, kind: q < 0.52 ? 'oak' : q < 0.84 ? 'birch' : 'spruce', tint: green() }); });
    for (const [x, z, s] of PARK_TREES) trees.push({ x, y: -0.05, z, scale: 0.75 * s, turn: r() * 6, woods: false, kind: 'birch', tint: [1.05, 1.05, 0.9] });
    plant(60, 2.6, slope(3.5, 24), [0.8, 0.5], near, false);
    plant(170, 2.8, slope(20, 90), [1.0, 0.8], wide, true);
  } else {
    const plant = (count: number, own: number, where: (x: number, z: number) => number | null, low: number, more: number, land: typeof near): void => spread(count, own, land, where, (x, y, z) => { const h = low + r() * more; put({ x, y, z, turn: r() * 6, fn: (b) => plainTree(b, h) }); });
    for (const [x, z, s] of PARK_TREES) put({ x, y: 0, z, turn: r() * 6, fn: (b) => plainTree(b, 5.2 * s) });
    plant(phone ? 40 : 62, 2.4, slope(3.5, 24), 5.0, 4.0, near);
    plant(phone ? 56 : 110, 3.0, slope(20, 70), 7.5, 6, wide);
  }
  const k = phone ? 0.45 : 1;
  spread(80 * k, 1.0, near, slope(1.2, 18), (x, y, z) => { const s = 0.6 + r() * 0.8; put({ x, y, z, turn: r() * 6, fn: (b) => scrub(b, s) }); });
  spread(54 * k, 1.0, near, slope(1.2, 22), (x, y, z) => { const s = 0.3 + r() ** 2 * 1.2; put({ x, y, z, turn: r() * 6, fn: (b) => stone(b, s, 0.75, [0.98, 0.96, 0.92], 0.4) }); });
  for (const list of cells.values()) yard.raise(list, phone ? 78 : 190);
  const bulbs = fixed.mesh(phone);
  if (bulbs) yard.group.add(bulbs);
  group.add(yard.group);

  let wood: RealisticTrees | null = null;
  if (grown && trees.length) {
    wood = createRealisticTrees(trees);
    if (wood) group.add(wood.group);
  }

  // ---- tall grass with purple heads where people walk, heather on the slopes
  const open = (x: number, z: number, low: number, high: number): boolean => { const a = awayFromLand(x, z), l = awayFromLevel(x, z); return a > 0.3 && a < high && l >= low && layAt(x, z).rock < 0.3 && taken.every(([p, q, s]) => s < 5 || Math.hypot(p - x, q - z) > s - 1); };
  const lawn = (name: string, ids: string, seed: number, root: string, tip: string, plume: string, count: number, size: [number, number], grows: (x: number, z: number) => boolean) => createTufts({ name, fine, phone, patches: PARK_PATCHES.filter((p) => ids && p.id.startsWith(ids)), height: parkHeight, seed, plumes: true, root, tip, plume, loose: { count, land: near, size, grows } });
  const tufts = [
    lawn('moor', 'grass-', 301, fine ? 'vec3(0.024, 0.048, 0.012)' : 'vec3(0.09, 0.20, 0.04)', fine ? 'vec3(0.150, 0.235, 0.050)' : 'vec3(0.36, 0.54, 0.13)', fine ? 'vec3(0.34, 0.115, 0.30)' : 'vec3(0.60, 0.21, 0.52)', fine ? 6500 : phone ? 700 : 2000, [0.22, 0.40], (x, z) => open(x, z, 0, 30) && layAt(x, z).heath < 0.4),
    lawn('heather', '', 302, fine ? 'vec3(0.040, 0.034, 0.018)' : 'vec3(0.17, 0.11, 0.10)', fine ? 'vec3(0.200, 0.075, 0.165)' : 'vec3(0.46, 0.20, 0.38)', fine ? 'vec3(0.40, 0.150, 0.330)' : 'vec3(0.62, 0.26, 0.54)', fine ? 9000 : phone ? 900 : 2600, [0.18, 0.30], (x, z) => open(x, z, 0.5, 36) && layAt(x, z).heath > 0.4),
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
      parkTime.value = elapsed % 9000;
      parkDamp.value = wetUniform.value;
      if (!fine) townLight.time.value = elapsed;
      for (const m of movers) {
        if (!m.o.visible) continue;
        m.move(m.o, elapsed);
        m.o.updateMatrix();
        m.o.updateMatrixWorld(true);
      }
      const pressing: { x: number; z: number }[] = actors.fight ? [] : [actors.hero];
      for (const p of [actors.ally, actors.foe, ...actors.roamers]) if (p && pressing.length < 6) pressing.push(p);
      for (const t of tufts) t.press(elapsed, pressing, actors.fight, dt);
      if (fine) parkFeet.value.forEach((v, i) => {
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
      yard.dispose();
      wood?.dispose();
      for (const t of tufts) t.dispose();
    },
  };
}


export function createPark(phone: boolean): Park {
  const group = new THREE.Group();
  group.name = 'Park';
  group.visible = false;
  group.userData.noGrassBake = true;
  let built: Built | null = null, job: Promise<void> | null = null, gone = false;
  return {
    group,
    get ready() { return built !== null; },
    get lamps() { return built?.yard.lights ?? []; },
    get windows() { return built?.yard.windows ?? []; },
    prepare() {
      job ??= Promise.resolve().then(() => { if (!gone) built = build(group, phone); }).catch((err) => { console.error('The park could not be built.', err); });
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

/** The very small tent in Mistfen Marsh with the crooked mirror in it. */
export function createMirrorTent(phone: boolean): { group: THREE.Group; look(eye: THREE.Vector3): void; dispose(): void } {
  const yard = new Yard('Park'), bulbs = new Bulbs();
  yard.raise([{ x: MIRROR_TENT.x, y: 0, z: MIRROR_TENT.z, turn: MIRROR_TENT.turn, fn: (b) => mirrorTent(b, bulbs) }], 95);
  const m = bulbs.mesh(phone);
  if (m) yard.group.add(m);
  yard.group.name = 'MirrorTent';
  return { group: yard.group, look: (eye) => { yard.look(eye); if (m) m.visible = eye.distanceTo(m.boundingSphere!.center) < 95; }, dispose: () => { yard.group.removeFromParent(); yard.dispose(); } };
}

import * as THREE from 'three';
import { BIG_EGG, DALE_BENCHES, DALE_LAMPS, DALE_NESTS, DALE_NPCS, DALE_PATCHES, DALE_SIGNS, DIGS, DOOR_HOME, DOOR_SHELL, EASEL, EGG_HOUSES, FIRE_BOWLS, GREAT_POUR, LOOKOUT, MAIL_SACK, SKELETON, TAR, TOOTHGATE, TREE_FERNS } from '../../data/dale';
import type { NightLamp } from '../../rendering/nightLight';
import { wetUniform } from '../../rendering/pbrSurfaces';
import { REALISTIC } from '../../rendering/quality';
import type { AtmosphereState } from '../atmosphere';
import type { DesertActors } from '../desert';
import { stone, tone } from '../desert/structures';
import { createRealisticTrees, treesReady, type RealisticTrees, type TreeSpot } from '../realisticTrees';
import type { TownBuilder } from '../town/craft';
import { signpost } from '../town/props';
import { townLight, townPhotosReady } from '../town/surfaces';
import { createTufts } from '../tufts';
import { Yard } from '../yard';
import { createDaleGround, daleDamp, daleFeet } from './ground';
import { cycad, groundFern, horsetails, treeFern } from './kit';
import { awayFromLand, awayFromLevel, daleHeight, layAt, onEarth, pathX, seeded, spineY, stepAt, TAKEN, tarAt, TAR_LEVEL, waterAt, X, Z } from './land';
import { bigEgg, boneBench, boneLamp, boots, crutch, digPit, easel, elderEgg, fireBowl, halfDug, healerBoard, healerEgg, hips, kitchenEgg, lookout, mailSack, neckBone, oldPine, ribFence, ribPair, shellStone, shopEgg, shoulder, skull, smallNest, standing, stoneShell, swatches, tailBridge, toothgate } from './structures';
import { createDaleWater, daleTime } from './water';

/**
 * Yesterdale: Stillhere with its houses of eggshell round the Big Egg, Fern Deep, the Long Skeleton that one walks
 * along from the tip of its tail to its teeth, and the Big Step before the Great Pour. Built once, when Bone Finder
 * Scoop first leads somebody through the stone shell (or when a saved game wakes up there). Phones and the classic
 * look get the same places with fewer corners and plain colours. The waterfall throws up no spray, nothing flies.
 */

export interface Dale {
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
interface Built { yard: Yard; update: Dale['update']; prepareFrame: Dale['prepareFrame']; dispose(): void }

function build(group: THREE.Group, phone: boolean): Built {
  const fine = REALISTIC && townPhotosReady(), grown = fine && treesReady();
  const ground = createDaleGround(phone), water = createDaleWater(fine, phone);
  group.add(ground.group, water.group);
  const yard = new Yard('Dale'), r = seeded(3901), trees: TreeSpot[] = [];
  const far = phone ? 105 : 1e9, here = phone ? 60 : 130, sky = phone ? 230 : 1e9, W = Math.PI / 2; // looking east
  const one = (x: number, z: number, turn: number, fn: (b: TownBuilder) => void, end = far, y = 0): void => yard.raise([{ x: X + x, y, z: Z + z, turn, fn }], end);

  // ---- the way home, and Stillhere
  yard.raise([{ x: DOOR_HOME.x, z: DOOR_HOME.z, turn: Math.PI - 0.55, fn: (b) => stoneShell(b, DOOR_SHELL.r) }], far);
  for (const h of EGG_HOUSES) {
    const turn = h.door === 'east' ? W : -W, c = tone(h.paint, 0.80);
    // seen from its own door a house is as wide as it is long on the map
    yard.raise([{ x: h.x, z: h.z, turn, fn: (b) => (h.kind === 'healer' ? healerEgg(b, h.d, h.h, c) : h.kind === 'shop' ? shopEgg(b, h.d, h.w, h.h, c) : h.kind === 'kitchen' ? kitchenEgg(b, h.d, h.h, c) : elderEgg(b, h.d, h.h, c)) }], far);
  }
  one(-14.2, 21.2, 0.9, healerBoard, here);
  yard.raise([{ x: BIG_EGG.x, z: BIG_EGG.z, fn: (b) => bigEgg(b, BIG_EGG.nest, BIG_EGG.r, BIG_EGG.h) }], sky);
  yard.raise([{ x: MAIL_SACK.x, z: MAIL_SACK.z, turn: 0.4, fn: mailSack }], here);
  yard.raise(DALE_BENCHES.map(([x, z, turn]) => ({ x, z, turn, fn: boneBench })), here);
  one(-21.6, 25.6, W, (b) => swatches(b, 9.6, 0.55), here, 4.7); one(21.4, 25.4, W, (b) => swatches(b, 9.0, 0.5), here, 4.3);
  for (const s of [-1, 1]) { one(s * 26.2, 25.6, W, (b) => ribFence(b, 7.4), here); one(s * 16.8, 43.6, 0, (b) => ribFence(b, 17.6), here); one(s * 26.2, 40.6, W, (b) => ribFence(b, 5.4), here); one(s * 15.8, 7.5, 0, (b) => ribFence(b, 19), here); one(s * 7.4, 47.4, W, (b) => ribFence(b, 7), here); }
  yard.raise([{ x: TOOTHGATE.x, z: TOOTHGATE.z, fn: (b) => toothgate(b, TOOTHGATE.half, TOOTHGATE.h) }], sky);

  // ---- Fern Deep
  for (let i = 0; i < TREE_FERNS.length; i += 2) yard.raise(TREE_FERNS.slice(i, i + 2).map(([x, z, h], k) => ({ x, z, turn: i + k, fn: (b: TownBuilder) => treeFern(b, h) })), far);
  DALE_NESTS.forEach(([x, z, q], i) => yard.raise([{ x, z, turn: i, fn: (b) => smallNest(b, q, [6, 4, 3, 5][i], i === 0) }], here));
  yard.raise([{ x: EASEL.x, z: EASEL.z, turn: -0.35, fn: easel }], here);

  // ---- the Long Skeleton
  const bridge = { z: (SKELETON.tailSouth + (Z - 53.2)) / 2, half: (SKELETON.tailSouth - (Z - 53.2)) / 2 };
  yard.raise([{ x: X, z: bridge.z, fn: (b) => tailBridge(b, bridge.half, -bridge.half) }], far);
  yard.raise([{ x: X, z: SKELETON.hips, fn: (b) => { hips(b, spineY(SKELETON.hips)); for (const [z, y, s] of [[3.4, 6.2, 1.15], [4.7, 5.7, 1.0]] as const) b.moved(0, 0, z, 0, () => neckBone(b, y, s, 0.4)); } }], sky);
  for (let i = 0; i < SKELETON.ribCount; i++) { const z = SKELETON.ribs - i * SKELETON.ribStep; yard.raise([{ x: X, z, fn: (b) => { ribPair(b, spineY(z), SKELETON.half, i); b.moved(0, 0, SKELETON.ribStep / 2, 0, () => neckBone(b, spineY(z + SKELETON.ribStep / 2), 1.5, 0)); } }], sky); }
  one(0, -76.4, 0, (b) => { for (const s of [-1, 1]) shoulder(b, s, spineY(Z - 76.4)); }, sky);
  yard.raise([{ x: X, z: Z - 83.4, fn: (b) => { for (const z of [3.5, 1.9, 0.3, -1.3, -2.8]) b.moved(0, 0, z, 0, () => neckBone(b, spineY(Z - 83.4 + z), 1.45, -0.22)); b.moved(0, 0, 1.1, 0, () => crutch(b, spineY(Z - 82.3))); b.moved(0, 0, -2.0, 0, () => crutch(b, spineY(Z - 85.4))); } }], sky);
  yard.raise([{ x: X, z: SKELETON.skull, fn: (b) => skull(b, SKELETON.skull - SKELETON.jaws) }], sky);
  DIGS.forEach(([x, z, w, d, turn]) => yard.raise([{ x, z, turn, fn: (b) => halfDug(b, w, d) }], far));
  yard.raise([{ x: LOOKOUT.x, z: LOOKOUT.z, turn: 0.5, fn: lookout }], here);
  yard.raise([{ x: TAR.x, y: TAR_LEVEL, z: TAR.z, fn: (b) => boots(b, 9, TAR.rx, TAR.rz) }], here);
  const stones = [[-13.6, -58.0, 1.1, 0.4], [16.6, -56.4, 0.8, -0.6], [-39.6, -66.0, 1.5, 1.2], [36.6, -64.4, 1.3, -1.0], [-15.4, -83.8, 1.2, 0.5], [22.4, -76.8, 0.8, -0.5], [-44.6, -77.0, 1.8, 1.5]] as const;
  for (const [x, z, s, turn] of stones) one(x, z, turn, (b) => shellStone(b, s), here);
  // two that never lay down: they stand beyond the river and behind the hills, and look over the trees
  for (const [x, z, turn, s] of [[-70, -84, -0.55, 1.75], [66, -66, Math.PI + 0.35, 1.45]] as const) yard.raise([{ x: X + x, y: daleHeight(X + x, Z + z) - 0.8, z: Z + z, turn, fn: (b) => standing(b, s) }], 1e9, 'simple');

  // ---- the Big Step
  yard.raise(FIRE_BOWLS.map(([x, z]) => ({ x, z, turn: x, fn: fireBowl })), far);

  // ---- lamps (they look at the way), signs
  for (let i = 0; i < DALE_LAMPS.length; i += 2) yard.raise(DALE_LAMPS.slice(i, i + 2).map(([x, z]) => ({ x, z, turn: Math.abs(x - X) < 11 ? (x < X ? W : -W) : z > Z - 40 ? (z > Z - 14 && z < Z ? Math.PI : 0) : x < X ? 0.7 : -0.7, fn: boneLamp })), here);
  DALE_SIGNS.forEach((s) => yard.raise([{ x: s.x, z: s.z, turn: s.x < X ? 0.3 : -0.3, fn: signpost }], here));

  // ---- what grows, in squares of 24 m
  const cells = new Map<string, Thing[]>();
  const put = (t: Thing): void => { const key = `${Math.floor(t.x / 24)},${Math.floor(t.z / 24)}`, of = cells.get(key) ?? []; cells.set(key, of); of.push(t); };
  const taken: [number, number, number][] = TAKEN.map(([x, z, q]) => [x, z, q]);
  taken.push([DOOR_HOME.x, DOOR_HOME.z, 4.4], [X - 70, Z - 84, 13], [X + 66, Z - 66, 12]);
  for (const [x, z, s] of stones) taken.push([X + x, Z + z, s + 0.6]);
  const spread = (count: number, own: number, land: { minX: number; maxX: number; minZ: number; maxZ: number }, where: (x: number, z: number) => number | null, use: (x: number, y: number, z: number) => void): void => {
    for (let i = 0, tries = 0; i < count && tries < count * 50; tries++) {
      const x = land.minX + r() * (land.maxX - land.minX), z = land.minZ + r() * (land.maxZ - land.minZ), y = where(x, z);
      if (y === null || !taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + own)) continue;
      taken.push([x, z, own]);
      use(x, y, z);
      i++;
    }
  };
  /** Between `low` and `high` metres from level ground, off the rock, out of the water, not in front of the Great Pour. */
  const slope = (lowest: number, high: number, dry = 0.8) => (x: number, z: number): number | null => {
    const a = awayFromLevel(x, z);
    if (a < lowest || a > high || awayFromLand(x, z) < 1.4 || waterAt(x, z).d < dry) return null;
    if (z < Z - 118 && z > GREAT_POUR.z - 1 && Math.abs(x - X) < 27) return null;
    const l = layAt(x, z);
    return l.rock < 0.35 && !(l.clay > 0.6 && r() < 0.8) ? l.h - 0.06 : null;
  };
  /** At the water: horsetails with their feet in it. */
  const bank = (x: number, z: number): number | null => { const d = waterAt(x, z).d; return d > -0.5 && d < 1.5 && awayFromLand(x, z) > 1.0 && !(z < Z - 128 && Math.abs(x - X) < 15) && z > Z - 146 ? Math.max(-0.95, daleHeight(x, z)) - 0.05 : null; };
  const near = { minX: X - 74, maxX: X + 74, minZ: Z - 146, maxZ: Z + 70 }, wide = { minX: X - 140, maxX: X + 140, minZ: Z - 225, maxZ: Z + 130 };
  /** Anywhere off the walked ground, level or not: `free` metres from where people walk, at most `high` from level ground. */
  const wild = (free: number, high: number, dry = 1.2) => (x: number, z: number): number | null => { const q = awayFromLand(x, z); return q < free ? null : slope(0, high, dry)(x, z); };
  /** In between, where people do walk: low ferns that one wades through, off the paths and out of the patches. */
  const wade = (x: number, z: number): number | null => (awayFromLand(x, z) > 0 || z < Z - 38 || onEarth(x, z) || Math.abs(x - pathX(z)) < 2.6 || (z > Z + 9 && Math.abs(x - X) < 13 && z < Z + 44) || z > Z + 41.5 || DALE_PATCHES.some((p) => Math.abs(p.x - x) < p.w / 2 + 0.7 && Math.abs(p.z - z) < p.d / 2 + 0.7) || DALE_LAMPS.some(([a, b]) => Math.hypot(a - x, b - z) < 1.2) || DALE_NPCS.some((n) => Math.hypot(n.x - x, n.z - z) < 1.8) || DALE_SIGNS.some((n) => Math.hypot(n.x - x, n.z - z) < 1.5) ? null : 0);
  const k = phone ? 0.62 : 1, forest = { ...near, minZ: Z - 44, maxZ: Z + 10 };
  spread(phone ? 46 : 64, 2.2, forest, wild(1.4, 16), (x, y, z) => { const h = 7.4 + r() * 4.8; put({ x, y, z, turn: r() * 6, fn: (b) => treeFern(b, h) }); });
  spread(fine ? 104 : phone ? 56 : 84, 2.3, near, wild(1.6, 30, 1.6), (x, y, z) => { const h = 6.0 + r() * 5.4; put({ x, y, z, turn: r() * 6, fn: (b) => treeFern(b, h) }); });
  spread(70 * k, 0.8, near, bank, (x, y, z) => { const s = 1.4 + r() * 1.8; put({ x, y, z, turn: r() * 6, fn: (b) => horsetails(b, s) }); });
  spread(44 * k, 1.2, near, wild(0.9, 26), (x, y, z) => { const s = 0.9 + r() * 0.9; put({ x, y, z, turn: r() * 6, fn: (b) => cycad(b, s) }); });
  spread(150 * k, 0.6, forest, wild(0.5, 14), (x, y, z) => { const s = 0.9 + r() * 1.1; put({ x, y, z, turn: r() * 6, fn: (b) => groundFern(b, s) }); });
  spread(170 * k, 0.7, near, wild(0.5, 26), (x, y, z) => { const s = 0.7 + r() * 0.9; put({ x, y, z, turn: r() * 6, fn: (b) => groundFern(b, s) }); });
  spread(120 * k, 0.55, forest, wade, (x, y, z) => { const s = 0.46 + r() * 0.52; put({ x, y, z, turn: r() * 6, fn: (b) => groundFern(b, s) }); });
  spread(46 * k, 1.0, near, wild(0.9, 24, 0), (x, y, z) => { const s = 0.3 + r() ** 2 * 1.3; put({ x, y, z, turn: r() * 6, fn: (b) => stone(b, s, 0.75, [1.02, 0.92, 0.78], 0.5) }); });
  // conifers on the steps of the rock and beyond, so that the edge of the valley is a dark line of trees
  if (grown) spread(330, 2.8, wide, slope(24, 100, 3), (x, y, z) => trees.push({ x, y: y - 0.2, z, scale: 1.05 + r() * 0.95, turn: r() * 6.283, woods: true, kind: 'spruce', tint: [0.92 + r() * 0.2, 1.0, 0.78 + r() * 0.2] }));
  else spread(phone ? 120 : 200, 3.2, wide, slope(24, 84, 3), (x, y, z) => { const h = 11 + r() * 9; put({ x, y, z, turn: r() * 6, fn: (b) => oldPine(b, h) }); });
  for (const list of cells.values()) yard.raise(list, phone ? 84 : 190);
  group.add(yard.group);

  let wood: RealisticTrees | null = null;
  if (grown && trees.length) {
    wood = createRealisticTrees(trees);
    if (wood) group.add(wood.group);
  }

  // ---- low green where people walk; tall and feathery in the patches
  const open = (x: number, z: number): boolean => { const a = awayFromLand(x, z), l = awayFromLevel(x, z), g = layAt(x, z); return a > 0.3 && l < 26 && g.rock < 0.3 && g.clay < 0.45 && g.h > -0.15 && waterAt(x, z).d > 0.8 && tarAt(x, z) > 0.8 && (z > Z - 92 || stepAt(x, z) > 0.4) && Math.abs(x - pathX(z)) > 2 && taken.every(([p, q, s]) => s < 5 || Math.hypot(p - x, q - z) > s - 1); };
  const tufts = [
    createTufts({ name: 'yesterdale', fine, phone, patches: DALE_PATCHES, height: daleHeight, seed: 733, plumes: false, root: fine ? 'vec3(0.014, 0.036, 0.008)' : 'vec3(0.09, 0.20, 0.05)', tip: fine ? 'vec3(0.105, 0.230, 0.040)' : 'vec3(0.34, 0.60, 0.16)', plume: fine ? 'vec3(0.20, 0.26, 0.05)' : 'vec3(0.5, 0.6, 0.2)', loose: { count: fine ? 6500 : phone ? 700 : 2000, land: near, size: [0.24, 0.46], grows: open } }),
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
      daleTime.value = elapsed % 9000;
      daleDamp.value = wetUniform.value;
      if (!fine) townLight.time.value = elapsed;
      const pressing: { x: number; z: number }[] = actors.fight ? [] : [actors.hero];
      for (const p of [actors.ally, actors.foe, ...actors.roamers]) if (p && pressing.length < 6) pressing.push(p);
      for (const t of tufts) t.press(elapsed, pressing, actors.fight, dt);
      if (fine) daleFeet.value.forEach((v, i) => {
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

export function createDale(phone: boolean): Dale {
  const group = new THREE.Group();
  group.name = 'Dale';
  group.visible = false;
  group.userData.noGrassBake = true;
  let built: Built | null = null, job: Promise<void> | null = null, gone = false;
  return {
    group,
    get ready() { return built !== null; },
    get lamps() { return built?.yard.lights ?? []; },
    get windows() { return built?.yard.windows ?? []; },
    prepare() {
      job ??= Promise.resolve().then(() => { if (!gone) built = build(group, phone); }).catch((err) => { console.error('Yesterdale could not be built.', err); });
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

/** The shell of stone in its pit on Starfall Plateau. */
export function createDoorShell(): { group: THREE.Group; look(eye: THREE.Vector3): void; dispose(): void } {
  const yard = new Yard('Dale');
  yard.raise([{ x: DOOR_SHELL.x, y: 0, z: DOOR_SHELL.z, turn: DOOR_SHELL.turn, fn: (b) => { stoneShell(b, DOOR_SHELL.r); digPit(b, DOOR_SHELL.r); } }], 95);
  yard.group.name = 'DoorShell';
  return { group: yard.group, look: (eye) => yard.look(eye), dispose: () => { yard.group.removeFromParent(); yard.dispose(); } };
}

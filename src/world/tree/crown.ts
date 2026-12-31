import * as THREE from 'three';
import { CROWN_DOOR, CROWN_LAND, CROWN_TWIGS, isInCrown, STEM, TOP_NEST, TREE_BENCHES, TREE_LAMPS, TREE_NPCS, TREE_PATCHES, TREE_SIGNS, WING_STAND } from '../../data/tree';
import { wetUniform } from '../../rendering/pbrSurfaces';
import { REALISTIC } from '../../rendering/quality';
import { createRealisticTrees, treesReady, type RealisticTrees, type TreeSpot } from '../realisticTrees';
import { V, type TownBuilder } from '../town/craft';
import { signpost } from '../town/props';
import { townLight, townPhotosReady } from '../town/surfaces';
import { createTufts } from '../tufts';
import { Yard } from '../yard';
import { BarkPiece, crownDamp, crownFeet } from './crownBark';
import { BELLIES, ONWARD } from './crownBoughs';
import { createCrownGround } from './crownGround';
import { canopy, createClumps, createFallen, createSprigs, gold, rises, type Clump } from './crownLeaves';
import { createMist, mistTime } from './crownMist';
import { acorn, blanket, blocks, cushion, dragonCrown, eggBit, eggHalf, flowerCrown, garland, lookout, plankBridge, ropeRail, roundDoor, roundWindow, sharkCrown, toyBall, toyDragon, washing } from './crownThings';
import { awayFromBark, awayFromLand, C, gapAt, layAt, leavesAt, nestAt, noise, seeded, SIDE, STUB, treeHeight, X } from './land';
import type { Built } from './scene';
import { acornLamp, logBench, nutHeap, wingStand } from './village';

/**
 * The Golden Crown: boughs as broad as streets over a hilly country of golden leaves, the stem that goes on up through
 * the Fork, and the Topmost Nest with the crowns of three kings on its rim. Far below lies the morning mist. Everything
 * hangs, stands or lies on something; no leaf is in the air.
 */

/** Boughs overhead: direction from the stem (0 = south, to the east), where they leave it, how far they reach, how much they rise, how thick. */
const OVERHEAD: readonly (readonly [number, number, number, number, number])[] = [
  // low ones that reach out over the ways, with their leaves hanging into the picture
  [0.80, 7.6, 25, 4.8, 1.50], [5.50, 8.3, 26, 5.0, 1.45], [1.26, 6.5, 26, 2.4, 1.35], [5.02, 6.7, 26, 2.6, 1.35], [4.12, 8.4, 26, 5.4, 1.45], [2.45, 8.8, 23, 5.0, 1.30], [3.90, 9.6, 22, 5.0, 1.20],
  [0.75, 15.0, 22, 7.0, 1.30], [2.05, 13.5, 25, 6.0, 1.45], [3.55, 16.5, 23, 6.5, 1.25], [4.55, 14.0, 26, 6.5, 1.40], [5.70, 17.5, 20, 7.0, 1.15], [1.35, 23.0, 19, 8.0, 0.95], [3.0, 25.0, 18, 8.5, 0.95], [4.9, 24.0, 18, 8.0, 0.90], [0.1, 27.0, 14, 8.0, 0.80],
];
const NEST = { x: TOP_NEST.x, z: TOP_NEST.z };
/** A point of the nest: `a` from the north, to the east; `q` metres outside the line of its rim. */
const onRim = (a: number, q: number): { x: number; z: number } => { const s = Math.sin(a), c = -Math.cos(a), r = 20 - nestAt(NEST.x + s * 20, NEST.z + c * 20).q + q; return { x: NEST.x + s * r, z: NEST.z + c * r }; };

/** Leaves this golden must not give back the blue of the sky: takes the shine off them. And their trunks go: these are the leaves of one tree, on its own boughs. */
function golden(wood: THREE.Group): void {
  const done = new Set<THREE.Material>();
  wood.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (!m || done.has(m)) return;
    done.add(m);
    const cut = (x: THREE.Material): void => { const own = x.onBeforeCompile.bind(x), name = x.customProgramCacheKey.bind(x); x.onBeforeCompile = (shader, renderer) => { own(shader, renderer); shader.vertexShader = shader.vertexShader.replace('#include <morphtarget_vertex>', 'if (aLeaf.w < 0.5) transformed = vec3(0.0, 5.0, 0.0);\n#include <morphtarget_vertex>'); }; x.customProgramCacheKey = () => `${name()}-bare`; };
    cut(m);
    const depth = (o as THREE.Mesh).customDepthMaterial;
    if (depth && !done.has(depth)) { done.add(depth); cut(depth); }
    const before = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey.bind(m);
    m.onBeforeCompile = (shader, renderer) => { before(shader, renderer); shader.fragmentShader = shader.fragmentShader.replace('reflectedLight.indirectSpecular *= open * open;', 'reflectedLight.indirectSpecular *= open * open * 0.15;'); };
    m.customProgramCacheKey = () => `${key()}-crown`;
  });
}

export function buildCrown(group: THREE.Group, phone: boolean): Built {
  const fine = REALISTIC && townPhotosReady(), grown = fine && treesReady(), r = seeded(9177);
  const ground = createCrownGround(fine, phone), mist = createMist(fine, phone);
  group.add(ground.group, mist.group);
  const trees: TreeSpot[] = [], clumps: Clump[] = [], close: Clump[] = [];
  /** Leaves close by or overhead, that one sees one by one: a dark heart with sprigs all over it. */
  const mass = (x: number, y: number, z: number, wide: number): void => { const c = { x, y, z, r: wide / 2, tint: gold(r(), x, z), high: true }; close.push(c); };
  /** A mass of leaves whose top is at `top` and that is about `wide` metres across. */
  const leaves = (x: number, top: number, z: number, wide: number): void => {
    const tint = gold(r(), x, z);
    if (grown) { const scale = wide / 5.0; trees.push({ x, y: top - 6.7 * scale * 0.91, z, scale, turn: r() * 6.283, woods: false, kind: 'oak', tint }); }
    else clumps.push({ x, y: top - wide * 0.42, z, r: wide * 0.56, tint });
  };

  // ---- the country of leaves
  const clear = (x: number, z: number): number => { const d = Math.min(awayFromBark(x, z), awayFromLand(x, z)); return z < C - 38 ? Math.min(d, Math.max(0, nestAt(x, z).q)) : d; };
  canopy(grown ? 9.9 : phone ? 10.6 : 8.8, 122, clear, (x, z, away, k) => {
    if (away < 5 || gapAt(x, z) > 0.08) return;
    const wide = (8.4 + 3.6 * k) * (grown ? 1.15 : phone ? 1.12 : 1), up = rises(x, z) * Math.min(1, Math.max(0, (away - 15) / 9)), far_ = Math.min(1, Math.max(0, (away - 9) / 15)), low = leavesAt(x, z) + 3.4 + k * 1.4 + 9.5 * far_ * far_ * (3 - 2 * far_);
    leaves(x, Math.min(low, away < 11 ? -5.4 : -2.2) + up * (6 + 5 * k), z, wide);
  });
  // here and there leaves grow out of the side of a bough, low enough to look out over them
  canopy(grown ? 6.6 : 6.0, 92, clear, (x, z, away, k) => {
    if (away < 3.0 || away > 6.6 || noise(x * 0.085 + 31, z * 0.085 + 12) < 0.56) return;
    leaves(x, -2.5 + k * 0.9 - (away - 3) * 0.3, z, (4.6 + 1.4 * k) * (grown ? 1.25 : 1.1));
  });
  // behind the door the gold rises over one's head
  const RISING = [[-12.6, 39.5, 6.4, 10], [12.8, 39.6, 7.2, 10.5]] as const;
  for (const [x, z, top, wide] of RISING) for (let k = 0; k < 5; k++) { const a = k * 1.257 + x, q = k ? wide * 0.30 : 0; leaves(X + x + Math.sin(a) * q, top - (k ? wide * (0.12 + 0.13 * (k % 2)) : 0), C + z + Math.cos(a) * q, wide * (k ? 0.62 : 0.72)); }

  // ---- the stem, and boughs high above
  const wood = new BarkPiece(fine), ribs = (a: number, t: number): number => 1 + 0.055 * Math.sin(a * 5 + 1 + t * 1.5) + 0.035 * Math.sin(a * 11 + 2 - t * 2) + 0.018 * Math.sin(a * 23 + t * 3), R = STEM.r;
  wood.bough([[STEM.x, -1.2, STEM.z, R + 0.75], [STEM.x, 0.1, STEM.z, R + 0.42], [STEM.x, 1.6, STEM.z, R + 0.02], [STEM.x + 0.1, 6, STEM.z, R - 0.22], [STEM.x + 0.2, 14, STEM.z - 0.2, R - 0.3], [STEM.x - 0.3, 25, STEM.z - 0.5, R * 0.72], [STEM.x + 0.3, 36, STEM.z - 0.2, R * 0.45], [STEM.x, STEM.h, STEM.z, R * 0.16]], 44, 6, { moss: 0.34, shape: ribs });
  for (const [a, y, long, rise, thick] of OVERHEAD) {
    const s = Math.sin(a), c = Math.cos(a), bend = (r() - 0.5) * 5, at = (t: number, lift: number, q: number): [number, number, number, number] => [STEM.x + s * (long * t) + c * bend * t * t, y + rise * lift, STEM.z + c * (long * t) - s * bend * t * t, thick * q];
    wood.bough([at(0.06, -0.10, 1.75), at(0.20, 0.10, 1.25), at(0.42, 0.34, 0.95), at(0.68, 0.62, 0.66), at(1.0, 1.0, 0.24)], 14, 4, { moss: 0.30, shape: (q, t) => 1 + 0.07 * Math.sin(q * 4 + t * 3) });
    for (const [t, side] of [[0.45, 1], [0.62, -1]] as const) { const p = at(t, t * 0.85, 0.5), u = a + side * 0.9, l = long * 0.42; wood.bough([[p[0], p[1], p[2], thick * 0.52], [p[0] + Math.sin(u) * l * 0.5, p[1] + 1.0, p[2] + Math.cos(u) * l * 0.5, thick * 0.34], [p[0] + Math.sin(u) * l, p[1] + 2.6, p[2] + Math.cos(u) * l, thick * 0.14]], 9, 3); mass(p[0] + Math.sin(u) * l * 0.92, p[1] + 2.9, p[2] + Math.cos(u) * l * 0.92, 5.6 + r() * 1.4); }
    for (const [t, w] of [[0.70, 8.4], [1.0, 9.6]] as const) { const p = at(t, t, 0); mass(p[0] + (r() - 0.5) * 1.2, p[1] + 1.1, p[2] + (r() - 0.5) * 1.2, w * 0.76 + r() * 1.4); }
  }
  for (const [dx, y, dz, w] of [[0, 52, 0, 13], [5, 44, 3, 11], [-6, 45, -2, 11], [1, 43, -7, 11]] as const) mass(STEM.x + dx, y - 5, STEM.z + dz, w);

  // ---- the bellies of the boughs, and the great boughs that go on where the level ground ends
  for (const line of BELLIES) {
    const n = line.length - 1, alongX = Math.abs(line[n][0] - line[0][0]) > Math.abs(line[n][1] - line[0][1]), up = alongX ? -Math.sign(line[n][0] - line[0][0]) : Math.sign(line[n][1] - line[0][1]);
    wood.bough(line.map(([x, z, half]) => [X + x, -SIDE.h, C + z, half + SIDE.r + 0.15] as const), 26, 4, { moss: 0.42, shade: 0.86, shape: (a, t) => {
      const k = Math.min(n - 1e-6, t * n), i = Math.floor(k), deep = line[i][3] + (line[i + 1][3] - line[i][3]) * (k - i), half = line[i][2] + (line[i + 1][2] - line[i][2]) * (k - i) + SIDE.r, high = Math.sin(a) * up > 0;
      return (1 + 0.03 * Math.sin(a * 7 + t * 9)) / Math.hypot(Math.cos(a), Math.sin(a) * (half / (high ? SIDE.h - 0.5 : deep)));
    } });
  }
  ONWARD.forEach(({ line, leaves: ends }, i) => {
    wood.bough(line.map(([x, y, z, q]) => [X + x, y, C + z, q] as const), 20, 6, { moss: 0.42, shape: (a, t) => 1 + 0.06 * Math.sin(a * 4 + i + t * 4) + 0.03 * Math.sin(a * 9 - t * 6) });
    const at = (t: number): readonly [number, number, number, number] => { const k = Math.min(line.length - 1.001, t * (line.length - 1)), j = Math.floor(k), e = k - j; return [0, 1, 2, 3].map((c) => line[j][c] + (line[j + 1][c] - line[j][c]) * e) as [number, number, number, number]; };
    // it ends in one great mass of leaves; the side twigs reach into it
    for (const [t, wide] of ends) { const [x, y, z] = at(t); for (let k = 0; k < 3; k++) { const a = i * 1.3 + k * 2.1 + t * 5, q = wide * (0.34 + 0.12 * r()), w = wide * (0.72 + 0.26 * r()); leaves(X + x + Math.sin(a) * q, y + w * 0.46 + (k - 1) * wide * 0.13, C + z + Math.cos(a) * q, w); } }
    for (const [t, side] of [[0.56, 1], [0.70, -1], [0.82, 1]] as const) {
      const [x, y, z, thick] = at(t), [x2, , z2] = at(t + 0.1), a = Math.atan2(x2 - x, z2 - z) + side * (0.7 + 0.3 * r()), l = 5.5 + 2 * r();
      wood.bough([[X + x, y - 0.1, C + z, thick * 0.36], [X + x + Math.sin(a) * l * 0.5, y + 1.2, C + z + Math.cos(a) * l * 0.5, thick * 0.26], [X + x + Math.sin(a) * l, y + 2.9, C + z + Math.cos(a) * l, 0.12]], 8, 3, { moss: 0.4 });
      if (t > 0.6) leaves(X + x + Math.sin(a) * l, y + 4.6, C + z + Math.cos(a) * l, 5.6 + 1.4 * r());
    }
  });
  // the limbs that carry the leaves behind the door
  RISING.forEach(([x, z, top, wide], i) => wood.bough([[X + x * 0.94, leavesAt(X + x, C + z) - 1.5, C + z, 1.15], [X + x + 0.3 * Math.sin(i), (top - wide * 0.6 + leavesAt(X + x, C + z)) / 2, C + z, 0.92], [X + x, top - wide * 0.5, C + z, 0.66]], 10, 3, { moss: 0.4 }));

  // ---- twigs as thick as trees
  CROWN_TWIGS.forEach(([x, z, h], i) => {
    const lean = (r() - 0.5) * 0.8, turn = (r() - 0.5) * 0.8;
    wood.bough([[x, -0.8, z, 0.95], [x, 0.15, z, 0.74], [x + lean * 0.1, 1.4, z + turn * 0.1, 0.60], [x + lean * 0.4, h * 0.36, z + turn * 0.4, 0.46], [x + lean, h * 0.72, z + turn, 0.20]], 12, 4, { moss: 0.36, shape: (q, t) => 1 + 0.08 * Math.sin(q * 5 + t * 4 + i) });
    for (let k = 0; k < 3; k++) { const a = i + k * 2.1, y0 = h * (0.34 + 0.09 * k), l = 2.0 + r(); wood.bough([[x + lean * 0.4, y0, z + turn * 0.4, 0.24], [x + Math.sin(a) * l * 0.6, y0 + 0.8, z + Math.cos(a) * l * 0.6, 0.15], [x + Math.sin(a) * l, y0 + 1.9, z + Math.cos(a) * l, 0.06]], 7, 2); }
    if (grown) leaves(x + lean * 0.6, h, z + turn * 0.6, h * 0.70);
    else { leaves(x + lean, h, z + turn, h * 0.50); leaves(x + 1.7, h * 0.76, z + 0.8, h * 0.40); leaves(x - 1.5, h * 0.80, z - 1.1, h * 0.38); }
  });

  // ---- the broken bough with the door, its torn end full of splinters
  wood.bough([[STUB.x, -2.5, STUB.z + 0.3, STUB.r + 0.7], [STUB.x, 0, STUB.z + 0.2, STUB.r + 0.25], [STUB.x, 2.4, STUB.z + 0.1, STUB.r - 0.15], [STUB.x + 0.1, STUB.h * 0.72, STUB.z + 0.3, STUB.r - 0.35]], 40, 6, { moss: 0.5, shape: (a, t) => {
    const q = 1 + 0.05 * Math.sin(a * 5 + 1) + 0.03 * Math.sin(a * 12 + t * 2), thick = STUB.r + (t < 1 / 3 ? 0.7 - 1.35 * t : 0.25 - 1.2 * (t - 1 / 3));
    // flat where the door is
    return Math.abs(Math.cos(a)) < 0.46 && Math.sin(a) > 0 ? Math.min(q, (STUB.r + 0.12) / (thick * Math.sin(a))) : q;
  } });
  for (let k = 0; k < (fine ? 30 : 13); k++) { const a = (k / (fine ? 30 : 13)) * 6.283, q = STUB.r - 0.55 - r() * 0.3, y = STUB.h * 0.66, h = 1.2 + r() * 2.6 + 0.9 * Math.sin(a * 2 + 1); wood.bough([[STUB.x + Math.sin(a) * q, y, STUB.z + 0.2 + Math.cos(a) * q, 0.62], [STUB.x + Math.sin(a) * (q + 0.05), y + h * 0.5, STUB.z + 0.2 + Math.cos(a) * (q + 0.05), 0.42], [STUB.x + Math.sin(a) * (q + 0.25), y + h, STUB.z + 0.2 + Math.cos(a) * (q + 0.25), 0.03]], 6, 2, { moss: 0.1 }); }
  // two boughs under the bridge to the nest, and two curled ones beside the way in
  for (const s of [-1, 1]) {
    wood.bough([[X + s * 2.9, -1.2, C - 35.2, 0.42], [X + s * 3.0, -0.55, C - 38, 0.30], [X + s * 2.9, -0.62, C - 41, 0.27], [X + s * 3.0, -0.50, C - 44, 0.30], [X + s * 2.8, -1.0, C - 46.5, 0.42]], 9, 4, { moss: 0.55 });
    wood.bough([[X + s * 8.6, 0.2, C - 44.6, 0.62], [X + s * 6.6, 1.5, C - 43.8, 0.52], [X + s * 5.5, 3.2, C - 43.4, 0.40], [X + s * 5.7, 4.8, C - 43.2, 0.27], [X + s * 6.7, 5.7, C - 43.0, 0.16], [X + s * 7.4, 5.3, C - 42.9, 0.09]], 11, 4, { moss: 0.4 });
    mass(X + s * 7.5, 5.5, C - 43.0, 2.7);
  }

  // ---- the nest: boughs and twigs laid round and round, over and under one another
  const woven = new BarkPiece(fine);
  const laid = fine ? 170 : phone ? 40 : 84, way = 0.40;
  for (let k = 0; k < laid; k++) {
    const big = k < laid * 0.32, long = big ? 0.7 + r() * 0.7 : 0.35 + r() * 0.5, a0 = -Math.PI + way + r() * (2 * Math.PI - 2 * way - long), q0 = -2.6 + r() * 5.2, q1 = Math.max(-2.8, Math.min(2.9, q0 + (r() - 0.5) * 2.6)), pile = r() * 0.95, thick = big ? 0.20 + r() * 0.20 : 0.07 + r() * 0.09, m = 6, wave = r() * 6;
    woven.bough(Array.from({ length: m + 1 }, (_, i) => { const t = i / m, q = q0 + (q1 - q0) * t, p = onRim(a0 + long * t, q), y = Math.max(treeHeight(p.x, p.z), TOP_NEST.rim - 5.5); return [p.x, y + thick * 0.35 + 0.16 * Math.sin(t * 9 + wave) + pile * Math.max(0, 1 - Math.abs(q - 0.4) / 2.2) + (q > 1.2 ? 0.3 : 0.05), p.z, thick * (1 - 0.7 * Math.abs(t * 2 - 1) ** 3)] as [number, number, number, number]; }), big ? 8 : 5, fine && big ? 2 : 1, { moss: big ? 0.32 : 0.12 });
  }
  // loose ones that have slid down to the edge of the floor
  for (let k = 0; k < (fine ? 64 : phone ? 12 : 30); k++) { const a = -2.5 + r() * 5.0, p = onRim(a, -5.6 + r() * 3.2), u = a + 1.57 + (r() - 0.5) * 1.1, l = 0.7 + r() * 1.5, q = 0.035 + r() * 0.06, at = (t: number): [number, number, number, number] => { const x = p.x + Math.sin(u) * l * t, z = p.z - Math.cos(u) * l * t; return [x, treeHeight(x, z) + q * 0.6, z, q * (1 - 0.35 * Math.abs(t))]; }; if (awayFromLand(p.x, p.z) > 0.6) woven.bough([at(-1), at(0), at(1)], 6, 2, { moss: 0.1 }); }
  // ends of twigs that stick out
  for (let k = 0; k < (fine ? 210 : phone ? 40 : 90); k++) { const a = -Math.PI + way + r() * (2 * Math.PI - 2 * way), p = onRim(a, -0.9 + r() * 2.6), y = treeHeight(p.x, p.z), l = 0.6 + r() * 1.5, u = a + (r() - 0.5) * 2.6, up = 0.25 + r() * 0.75; woven.bough([[p.x, y - 0.1, p.z, 0.045 + r() * 0.04], [p.x + Math.sin(u) * l, y + up * l, p.z - Math.cos(u) * l, 0.014]], 5, 1, { moss: 0 }); }

  const timber = [wood, woven].flatMap((w) => w.geometry() ?? []);
  for (const g of timber) { const m = new THREE.Mesh(g, ground.bark); m.name = 'CrownWood'; m.castShadow = m.receiveShadow = true; group.add(m); }

  // ---- things the squirrels made
  const yard = new Yard('Tree'), here = phone ? 60 : 130, far = phone ? 105 : 1e9, W = Math.PI / 2; // looking east
  const one = (x: number, z: number, turn: number, fn: (b: TownBuilder) => void, end = here, y = 0): void => yard.raise([{ x: X + x, y, z: C + z, turn, fn }], end);
  yard.raise([{ x: CROWN_DOOR.x, y: 0.02, z: STUB.z - STUB.r - 0.02, turn: Math.PI, fn: (b) => { roundDoor(b, 1.55, [0.30, 0.055, 0.030]); b.moved(-2.7, 4.3, -0.62, -0.62, () => roundWindow(b, 0.42)); acorn(b, 0, 4.15, 0.22, 0.62); } }], far);
  // small doors and windows in the stem, for people who are smaller still
  const onStem = (a: number, y: number, fn: (b: TownBuilder) => void): void => yard.raise([{ x: STEM.x + Math.sin(a) * (R - 0.10 - y * 0.006), y, z: STEM.z + Math.cos(a) * (R - 0.10 - y * 0.006), turn: a, fn }], far);
  onStem(0.16, 5.4, (b) => roundDoor(b, 0.72, [0.045, 0.20, 0.21])); onStem(-0.42, 3.5, (b) => roundWindow(b, 0.36)); onStem(0.27, 9.0, (b) => roundWindow(b, 0.32)); onStem(-0.18, 9.6, (b) => roundWindow(b, 0.38, 0.7));
  onStem(2.75, 5.0, (b) => roundDoor(b, 0.66, [0.40, 0.23, 0.035])); onStem(3.5, 7.4, (b) => roundWindow(b, 0.34)); onStem(-1.7, 6.4, (b) => roundWindow(b, 0.34)); onStem(1.95, 6.2, (b) => roundDoor(b, 0.6, [0.30, 0.06, 0.14], false));
  one(-65.0, 4.1, W, (b) => lookout(b, 6.4), far);
  // washing between the stem and the twigs of the Fork
  const line = (ax: number, ay: number, az: number, cx: number, cy: number, cz: number, sag: number): void => one(ax, az, 0, (b) => washing(b, V(0, ay, 0), V(cx - ax, cy, cz - az), sag), here);
  line(3.2, 6.3, 5.6, 14.6, 6.0, -4.9, 0.7); line(-14.5, 6.2, -5.3, -3.3, 6.6, 5.4, 0.8);
  // rails where a bough is narrow
  const rail = (pts: readonly (readonly [number, number])[], end = far): void => yard.raise([{ x: X, z: C, fn: (b) => ropeRail(b, pts.map(([x, z]) => [x, Math.min(0.05, layAt(X + x, C + z).h), z] as const)) }], end);
  const row = (x0: number, z0: number, x1: number, z1: number, n: number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [x0 + (x1 - x0) * t + Math.sin(i * 2.1) * 0.12, z0 + (z1 - z0) * t + Math.sin(i * 3.3) * 0.12]; });
  rail(row(-40.6, -0.35, -18.6, -0.35, 8)); rail(row(-40.6, 10.95, -18.6, 10.95, 8)); rail(row(18.6, 0.65, 38.6, 0.65, 7)); rail(row(18.6, 11.95, 38.6, 11.95, 7));
  for (const s of [-1, 1]) { rail(row(s * 5.5, -20.0, s * 5.5, -9.2, 4), here); rail(row(s * 7.15, 20.6, s * 7.15, 33.0, 4), here); rail(row(s * 4.15, -36.6, s * 4.15, -45.2, 3), here); rail(row(s * 6.4, -37.7, s * 19.0, -37.7, 5), here); }
  yard.raise([{ x: X, z: C - 41.2, y: 0.015, fn: (b) => plankBridge(b, 7.6, -5.4, 5.4) }], far);
  yard.raise([{ x: WING_STAND.x, z: WING_STAND.z, turn: 0, fn: wingStand }], far);
  yard.raise(TREE_BENCHES.filter(([, z]) => isInCrown(z)).map(([x, z, turn]) => ({ x, z, turn, fn: logBench })), here);
  const lamps = TREE_LAMPS.filter(([, z]) => isInCrown(z));
  for (let i = 0; i < lamps.length; i += 2) yard.raise(lamps.slice(i, i + 2).map(([x, z]) => ({ x, z, turn: z < C - 40 ? (x < X ? W : -W) : Math.abs(x - X) > 20 ? (z > C + 5 ? Math.PI : 0) : x < X ? W : -W, fn: acornLamp })), here);
  TREE_SIGNS.filter((s) => isInCrown(s.z)).forEach((s) => yard.raise([{ x: s.x, z: s.z, turn: s.x < X ? 0.3 : -0.3, fn: signpost }], here));
  // acorns under the twigs, and heaps of nuts where a bough bulges out
  CROWN_TWIGS.forEach(([x, z, h], i) => { const n = phone ? 2 : 5; yard.raise([{ x, z, fn: (b) => { for (let k = 0; k < n; k++) { const a = i + k * 1.35, q = 0.9 + 0.35 * (k % 3) + 0.4, y = h * (0.40 + 0.05 * (k % 3)); b.wear({ layer: 5, metres: 1, tint: [0.8, 0.6, 0.4] }).pole(V(Math.sin(a) * q * 0.5, y + 1.2, Math.cos(a) * q * 0.5), V(Math.sin(a) * q, y + 0.45, Math.cos(a) * q), 0.03, 0.02, 5, false); acorn(b, Math.sin(a) * q, y, Math.cos(a) * q, 0.72 + 0.2 * (k % 2)); } } }], here); });
  for (const [x, z, q] of [[18.2, 17.4, 1.0], [-18.4, -2.6, 0.9]] as const) if (treeHeight(X + x, C + z) > -0.4) one(x, z, x, (b) => nutHeap(b, q), here, -0.05);
  // strings of leaves that hang from the boughs overhead
  if (!phone) OVERHEAD.slice(0, 5).forEach(([a, y, long, rise], i) => yard.raise([{ x: STEM.x, z: STEM.z, fn: (b) => { for (let k = 0; k < 5; k++) { const t = 0.34 + 0.12 * k; b.moved(Math.sin(a) * long * t, y + rise * t * 0.85 - 0.6, Math.cos(a) * long * t, k, () => garland(b, 1.8 + ((k * 3 + i) % 4) * 0.8)); } } }], 1e9));

  // ---- what lies on the rim of the nest
  const inNest = (a: number, q: number, fn: (b: TownBuilder, y: (x: number, z: number) => number) => void, turn: number | null = null, sink = 0.05, end = here): void => {
    const p = onRim(a, q), y = treeHeight(p.x, p.z), face = turn ?? Math.atan2(NEST.x - p.x, NEST.z - p.z), s = Math.sin(face), c = Math.cos(face);
    yard.raise([{ x: p.x, y: y - sink, z: p.z, turn: face, fn: (b) => fn(b, (x, z) => treeHeight(p.x + x * c + z * s, p.z - x * s + z * c) - y + sink) }], end);
  };
  const tip = (b: TownBuilder, a: number, y: number, fn: () => void): void => { b.within(new THREE.Matrix4().makeRotationX(a).setPosition(0, y, 0), fn); };
  inNest(-0.30, -1.1, (b) => { cushion(b, 1.75); tip(b, 0.20, 0.52, () => sharkCrown(b, 0.95)); }, null, -0.02, far);
  inNest(0, -0.9, (b) => { cushion(b, 2.05); tip(b, 0.20, 0.64, () => dragonCrown(b, 1.12)); }, null, -0.02, far);
  inNest(0.30, -1.1, (b) => { cushion(b, 1.75); tip(b, 0.20, 0.52, () => flowerCrown(b, 0.98)); }, null, -0.02, far);
  inNest(-1.32, -2.0, (b) => eggHalf(b, 1.75, 2.3, [0.58, 0.20, 0.075]), 0.6, 0.35, far);
  inNest(1.18, -1.9, (b) => b.within(new THREE.Matrix4().makeRotationZ(-0.55).setPosition(0, 0.25, 0), () => eggHalf(b, 1.55, 2.0, [0.20, 0.30, 0.13])), 0.2, 0.3, far);
  inNest(1.62, -2.6, (b) => b.within(new THREE.Matrix4().makeRotationZ(0.9).setPosition(0, 0.5, 0), () => eggHalf(b, 1.05, 1.3, [0.10, 0.22, 0.33])), 1.1, 0.25);
  for (const [a, q, s] of [[-1.05, -3.6, 0.5], [-1.52, -3.9, 0.34], [1.36, -3.8, 0.42], [1.0, -3.5, 0.3], [-1.2, -4.3, 0.26]] as const) inNest(a, q, (b) => eggBit(b, s, a < 0 ? [0.58, 0.20, 0.075] : [0.20, 0.30, 0.13]), a * 5, 0);
  inNest(-1.78, -2.7, (b, y) => blanket(b, 3.4, 2.5, y, 0), null, 0); inNest(1.95, -2.8, (b, y) => blanket(b, 3.0, 2.3, y, 3), null, 0); inNest(-0.80, -2.4, (b, y) => blanket(b, 2.8, 2.1, y, 2), null, 0);
  inNest(-1.98, -4.2, toyDragon, 0.9, 0.02); inNest(0.78, -1.5, (b) => toyBall(b, 0.52), 0.4, 0.06); inNest(1.75, -4.6, blocks, 0.5, 0.02);
  group.add(yard.group);

  // ---- leaves
  let wild: RealisticTrees | null = null;
  if (grown && trees.length) { wild = createRealisticTrees(trees); if (wild) { golden(wild.group); wild.group.traverse((o) => { if (o.name.endsWith('-wood')) o.visible = false; }); group.add(wild.group); } }
  const round = createClumps([...clumps, ...close.map((c) => ({ ...c, r: c.r * (fine ? 0.76 : 1), tint: (fine ? [3.4, 0.95, 0.03] : c.tint) as [number, number, number] }))], fine, phone);
  const sprigs = phone && !fine ? null : createSprigs(close, fine ? (phone ? 5 : 8) : 4, fine);
  group.add(round.group); if (sprigs) group.add(sprigs.mesh);
  const lands = Object.values(CROWN_LAND), taken = [...CROWN_TWIGS.map(([x, z]) => [x, z, 0.9]), [STEM.x, STEM.z, R + 0.5]];
  const fallen = [false, true].map((far_) => createFallen(fine ? 4200 : phone ? 620 : 1600, fine, (q) => {
    // most of them where nobody walks: along the edges, in the bed of the nest
    const nest = q() < 0.30;
    let x: number, z: number;
    if (nest) { const p = onRim(q() * 6.283, -7 + q() * 7.4); x = p.x; z = p.z; } else { const l = lands[Math.floor(q() * lands.length)]; x = l.minX - 2.2 + q() * (l.maxX - l.minX + 4.4); z = l.minZ - 2.2 + q() * (l.maxZ - l.minZ + 4.4); }
    const d = awayFromLand(x, z), edge = Math.min(...lands.map((l) => { const i = Math.min(x - l.minX, l.maxX - x, z - l.minZ, l.maxZ - z); return i > 0 ? 6 - i : 6; }));
    if (!nest && d <= 0 && q() > 0.16 + Math.max(0, edge - 4) * 0.35) return null;
    if (z < C - 38 !== far_ || (z < C - 36.6 && z > C - 45.6 && Math.abs(x - X) < 7)) return null;
    if (taken.some(([a, b, s]) => Math.hypot(a - x, b - z) < s)) return null;
    const h = layAt(x, z).h;
    return h > -1.2 && h > leavesAt(x, z) + 0.3 ? { x, y: h, z, size: (fine ? 0.17 : 0.26) + q() * 0.16 } : null;
  }));
  group.add(...fallen.map((f) => f.mesh));
  const patches = TREE_PATCHES.filter((p) => isInCrown(p.z)), folk = TREE_NPCS.filter((n) => isInCrown(n.z));
  const grows = (x: number, z: number): boolean => {
    const d = awayFromLand(x, z), h = layAt(x, z).h;
    if (h < -0.7 || h > 2.4 || (z < C - 36 && z > C - 46 && Math.abs(x - X) < 6) || taken.some(([a, b, s]) => Math.hypot(a - x, b - z) < s + 0.3) || folk.some((n) => Math.hypot(n.x - x, n.z - z) < 1.6)) return false;
    if (d > 0.15) return true;
    // on the walked ground only near the edges
    return !lands.some((l) => x > l.minX + 1.5 && x < l.maxX - 1.5 && z > l.minZ + 1.5 && z < l.maxZ - 1.5) && Math.sin(x * 1.7) * Math.cos(z * 1.3) > 0.1;
  };
  const tufts = createTufts({
    name: 'crown', fine, phone, patches, height: treeHeight, seed: 937, plumes: true,
    root: fine ? 'vec3(0.090, 0.058, 0.007)' : 'vec3(0.30, 0.22, 0.05)', tip: fine ? 'vec3(0.430, 0.270, 0.026)' : 'vec3(0.90, 0.56, 0.11)', plume: fine ? 'vec3(0.48, 0.225, 0.026)' : 'vec3(0.96, 0.50, 0.12)',
    loose: { count: fine ? 4500 : phone ? 900 : 2600, land: { minX: X - 66, maxX: X + 64, minZ: C - 79, maxZ: C + 36 }, size: [0.16, 0.30], grows },
  });
  group.add(tufts.group);
  group.updateMatrixWorld(true);
  group.traverse((o) => { if (!(o as THREE.InstancedMesh).isInstancedMesh) o.matrixAutoUpdate = false; });

  let last = 0;
  return {
    yard,
    update(elapsed, actors) {
      const dt = Math.min(0.1, Math.max(0, elapsed - last));
      last = elapsed;
      mistTime.value = elapsed % 9000;
      crownDamp.value = wetUniform.value;
      if (!fine) townLight.time.value = elapsed;
      const pressing: { x: number; z: number }[] = actors.fight ? [] : [actors.hero];
      for (const p of [actors.ally, actors.foe, ...actors.roamers]) if (p && pressing.length < 6) pressing.push(p);
      tufts.press(elapsed, pressing, actors.fight, dt);
      if (fine) crownFeet.value.forEach((v, i) => {
        const p = i < pressing.length ? pressing[i] : actors.people[i - pressing.length];
        if (p) v.set(p.x, p.z, actors.fight && i < 2 ? 0.75 : 0.42);
        else v.set(1e4, 1e4, 0.4);
      });
    },
    prepareFrame(camera, focus, fight, elapsed) {
      yard.look(camera.position);
      tufts.prepare(camera.position);
      wild?.prepare(camera, focus, fight, elapsed);
    },
    dispose() {
      ground.dispose();
      mist.dispose();
      for (const g of timber) g.dispose();
      yard.dispose();
      wild?.dispose();
      round.dispose();
      sprigs?.dispose();
      for (const f of fallen) f.dispose();
      tufts.dispose();
    },
  };
}

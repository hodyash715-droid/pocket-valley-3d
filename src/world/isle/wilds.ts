import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createStones, type StoneSpot } from '../realisticStones';
import type { TreeSpot } from '../realisticTrees';
import { crystalCluster, crystalGeometry, iceMaterial } from './ice';
import type { Shade } from './snow';
import { awayFromPaths, fbm, HALL, inland, isleHeight, noise, seeded } from './land';

/** What grows and stands on Frostveil Isle (computers only): where the spruces are, rocks, ice crystals,
 *  the ice of Frostveil Hall, and bergs and floes out at sea. */

const PIER = (x: number, z: number): boolean => x > -5 && x < 14 && z < 373;
const byCabin = (x: number, z: number): boolean => Math.abs(Math.abs(x) - 11) < 5.6 && Math.abs(z - 374.4) < 4.6;
/** Behind the hall the shard crown and the glacier stay in the open. */
const byHall = (x: number, z: number): boolean => Math.abs(x - HALL.x) < 20 && z > 430 && z < 462;

/** Spruces stand in groves, close to the paths in places, with the coast left open. */
export function spruceSpots(): TreeSpot[] {
  const rnd = seeded(9001);
  const spots: TreeSpot[] = [];
  const far = (x: number, z: number, gap: number): boolean => spots.every((s) => (s.x - x) ** 2 + (s.z - z) ** 2 > (gap * (0.5 + 0.5 * s.scale)) ** 2);
  for (let i = 0; i < 9000 && spots.length < 250; i++) {
    const x = (rnd() - 0.5) * 112, z = 410 + (rnd() - 0.5) * 108;
    const out = awayFromPaths(x, z);
    if (out < 1.9 || inland(x, z) < 3.6 || PIER(x, z) || byCabin(x, z) || byHall(x, z)) continue;
    const grove = fbm(x * 0.052 + 31, z * 0.052 + 7);
    if (rnd() > (grove - 0.30) * 3.4) continue;
    const small = rnd() < 0.24;
    const scale = small ? 0.28 + rnd() * 0.24 : 0.66 + rnd() * 0.62;
    if (!small && out < 2.6) continue;
    if (!far(x, z, small ? 1.3 : 2.9)) continue;
    spots.push({ x, y: isleHeight(x, z) - 0.10, z, scale, turn: rnd() * 6.283, woods: true });
  }
  return spots;
}

export function rockSpots(trees: readonly TreeSpot[]): StoneSpot[] {
  const rnd = seeded(4711);
  const spots: StoneSpot[] = [];
  const put = (x: number, z: number, s: number): void => {
    spots.push({ x, y: isleHeight(x, z) + s * 0.12, z, sx: s * (0.9 + rnd() * 0.4), sy: s * (0.62 + rnd() * 0.3), sz: s * (0.85 + rnd() * 0.4), turn: rnd() * 6.283, moss: 0.75 + rnd() * 0.25 });
  };
  for (let i = 0; i < 1600 && spots.length < 90; i++) {
    const x = (rnd() - 0.5) * 110, z = 410 + (rnd() - 0.5) * 106;
    const s = 0.28 + rnd() ** 2.4 * 1.5;
    if (awayFromPaths(x, z) < 0.5 + s || inland(x, z) < 2.2 || PIER(x, z) || byCabin(x, z) || byHall(x, z)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 0.6 + s)) continue;
    if (noise(x * 0.11 + 50, z * 0.11) < 0.42) continue;
    put(x, z, s);
    // smaller ones broken off beside it
    for (let k = 0; k < 2 && s > 0.8; k++) {
      const a = rnd() * 6.283, d = s * (1.1 + rnd() * 0.5);
      if (awayFromPaths(x + Math.cos(a) * d, z + Math.sin(a) * d) > 0.6) put(x + Math.cos(a) * d, z + Math.sin(a) * d, s * (0.22 + rnd() * 0.22));
    }
  }
  // the shore: a broken line of boulders at the foot of the snow cliff
  for (let i = 0; i < 170; i++) {
    const a = (i / 170) * Math.PI * 2 + rnd() * 0.03;
    if (rnd() < 0.45) continue;
    const s = 0.35 + rnd() ** 2 * 1.2;
    let r = 58;
    while (r > 40 && inland(Math.cos(a) * r, 410 + Math.sin(a) * r) < 0.1 + rnd() * 0.5) r -= 0.2;
    const x = Math.cos(a) * r, z = 410 + Math.sin(a) * r;
    if (PIER(x, z)) continue;
    spots.push({ x, y: -0.06, z, sx: s * 1.15, sy: s * 0.7, sz: s, turn: rnd() * 6.283, moss: 0.35 + rnd() * 0.5 });
  }
  return spots;
}

function convexBerg(seed: number, w: number, h: number, d: number): THREE.BufferGeometry {
  const rnd = seeded(seed);
  const planes: [THREE.Vector3, number][] = [];
  for (let i = 0; i < 34; i++) {
    const n = new THREE.Vector3(rnd() * 2 - 1, (rnd() * 2 - 1) * 0.9, rnd() * 2 - 1).normalize();
    planes.push([n, 0.56 + rnd() ** 1.5 * 0.55]);
  }
  // one long slanting top, as a berg has when it has rolled
  planes.push([new THREE.Vector3(0.35 * (rnd() - 0.5), 1, 0.9 * (rnd() - 0.5)).normalize(), 0.62]);
  const base = new THREE.IcosahedronGeometry(1, 26);
  base.deleteAttribute('uv');
  base.deleteAttribute('normal');
  const g = mergeVertices(base, 1e-4);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let r = 1.25;
    for (const [n, k] of planes) {
      const c = v.dot(n);
      if (c > 0.05) r = Math.min(r, k / c);
    }
    // cracks and hollows, and the notch the waves cut at the waterline
    const rough = noise(v.x * 6 + v.y * 4 + seed, v.z * 6 - v.y * 5);
    r *= 1 + (fbm(v.x * 3 + v.y * 2 + seed, v.z * 3 - v.y * 2) - 0.5) * 0.20 - Math.max(0, 0.32 - Math.abs(rough - 0.5) * 4) * 0.22;
    r *= 1 - 0.10 * Math.exp(-(((v.y * r + 0.10) / 0.05) ** 2));
    p.setXYZ(i, v.x * r * w, v.y * r * h, v.z * r * d);
  }
  g.computeVertexNormals();
  return g;
}

function floeGeometry(seed: number): THREE.BufferGeometry {
  const rnd = seeded(seed);
  const n = 11;
  const pos: number[] = [];
  const ring = Array.from({ length: n }, (_, i) => {
    const a = ((i + (rnd() - 0.5) * 0.7) / n) * Math.PI * 2, r = 0.74 + rnd() * 0.32;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const T = 0.17, B = -0.35;
  for (let i = 0; i < n; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % n];
    const k = 0.93;
    pos.push(0, T + 0.05, 0, bx * k, T, bz * k, ax * k, T, az * k); // top
    pos.push(ax * k, T, az * k, bx * k, T, bz * k, bx, T - 0.07, bz, ax * k, T, az * k, bx, T - 0.07, bz, ax, T - 0.07, az); // rounded edge
    pos.push(ax, T - 0.07, az, bx, T - 0.07, bz, bx * 0.95, B, bz * 0.95, ax, T - 0.07, az, bx * 0.95, B, bz * 0.95, ax * 0.95, B, az * 0.95);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  return g;
}

export interface Wilds { group: THREE.Group; shades: Shade[]; update(eye: THREE.Vector3): void; dispose(): void }

export function createWilds(trees: readonly TreeSpot[]): Wilds {
  const group = new THREE.Group();
  group.name = 'IsleWilds';
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const keep = <T extends THREE.Material>(m: T): T => { mats.push(m); return m; };
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, name: string, shadow = true): THREE.Mesh => {
    geos.push(g);
    const o = new THREE.Mesh(g, m);
    o.name = name;
    o.castShadow = shadow;
    o.receiveShadow = true;
    group.add(o);
    return o;
  };

  const rocks = rockSpots(trees);
  const shades: Shade[] = [
    ...trees.map((t) => ({ x: t.x, z: t.z, r: 1.5 * t.scale, k: 0.5 })),
    ...rocks.map((s) => ({ x: s.x, z: s.z, r: Math.max(s.sx, s.sz), k: 0.42 })),
    ...[[-10, 434], [10, 434], [-10, 448], [10, 448]].map(([x, z]) => ({ x, z, r: 0.9, k: 0.45 })),
  ];
  const stones = createStones(rocks, true);
  group.add(stones.group);

  // ---- crystals growing out of the snow
  const crystalIce = keep(iceMaterial({ glow: 0.85, snow: 0.42, thick: 0.9 }));
  const rnd = seeded(1234);
  const kinds = [0, 1, 2, 3].map((k) => crystalCluster(50 + k, 7 + k, 1.5, 0.24));
  const places: THREE.Matrix4[][] = kinds.map(() => []);
  const e = new THREE.Object3D();
  let count = 0;
  for (let i = 0; i < 3000 && count < 52; i++) {
    const x = (rnd() - 0.5) * 108, z = 410 + (rnd() - 0.5) * 104;
    const big = rnd() < 0.2;
    const s = big ? 1.5 + rnd() * 0.9 : 0.45 + rnd() * 0.65;
    if (awayFromPaths(x, z) < 0.35 + s * 0.75 || inland(x, z) < 3 || PIER(x, z) || byCabin(x, z) || byHall(x, z)) continue;
    if (awayFromPaths(x, z) > 14 && rnd() < 0.7) continue; // most stand where they are seen
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 0.7 + s * 0.7) || rocks.some((t) => Math.hypot(t.x - x, t.z - z) < t.sx + s * 0.4)) continue;
    e.position.set(x, isleHeight(x, z) - 0.05, z);
    e.rotation.set((rnd() - 0.5) * 0.25, rnd() * 6.283, (rnd() - 0.5) * 0.25);
    e.scale.setScalar(s);
    e.updateMatrix();
    places[count % kinds.length].push(e.matrix.clone());
    shades.push({ x, z, r: s * 0.55, k: 0.34 });
    count++;
  }
  kinds.forEach((g, k) => {
    geos.push(g);
    const m = new THREE.InstancedMesh(g, crystalIce, places[k].length);
    places[k].forEach((p, i) => m.setMatrixAt(i, p));
    m.name = 'IsleCrystals';
    m.castShadow = true;
    m.receiveShadow = true;
    m.computeBoundingSphere();
    group.add(m);
  });

  // ---- Frostveil Hall: a floor of polished ice, four pillars, and the crown behind the Warden
  const dais = new THREE.CircleGeometry(7.15, 72);
  dais.rotateX(-Math.PI / 2);
  mesh(dais, keep(iceMaterial({ glow: 0.12, snow: 0.0, thick: 1.6, polished: true, carved: true })), 'IsleDais', false).position.set(HALL.x, 0.05, HALL.z);
  const curb = new THREE.LatheGeometry([[7.12, 0.0], [7.12, 0.085], [7.2, 0.1], [7.52, 0.1], [7.62, 0.075], [7.66, 0.0]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 96);
  curb.deleteAttribute('uv');
  mesh(curb, keep(iceMaterial({ glow: 0.05, snow: 0.55, thick: 1.4 })), 'IsleDais', false).position.set(HALL.x, 0, HALL.z);

  const pillarIce = keep(iceMaterial({ glow: 1.0, snow: 0.34, thick: 1.5 }));
  const pr = seeded(66);
  const pillars: THREE.BufferGeometry[] = [];
  const m4 = new THREE.Matrix4();
  for (const [x, z] of [[-10, 434], [10, 434], [-10, 448], [10, 448]]) {
    const at = (g: THREE.BufferGeometry, dx: number, y: number, dz: number, lean = 0, turn = 0): void => {
      m4.makeRotationFromEuler(new THREE.Euler(Math.sin(turn) * lean, turn, -Math.cos(turn) * lean, 'XZY')).setPosition(x + dx, y, z + dz);
      pillars.push(g.applyMatrix4(m4));
    };
    at(crystalGeometry(7.0 + pr() * 0.5, 0.56, pr), 0, 0, 0, 0.0, pr() * 3);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + pr() * 0.5;
      at(crystalGeometry(1.0 + pr() * 2.6, 0.20 + pr() * 0.14, pr), Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52, 0.10 + pr() * 0.22, a);
    }
  }
  mesh(mergeGeometries(pillars)!, pillarIce, 'IslePillars');

  const crownIce = keep(iceMaterial({ glow: 0.7, snow: 0.36, thick: 2.6 }));
  const shards: THREE.BufferGeometry[] = [];
  const cr = seeded(808);
  const shard = (x: number, z: number, h: number, r: number, lean: number, turn: number): void => {
    m4.makeRotationFromEuler(new THREE.Euler(Math.sin(turn) * lean, turn, -Math.cos(turn) * lean, 'XZY')).setPosition(x, 0, z);
    shards.push(crystalGeometry(h, r, cr).applyMatrix4(m4));
  };
  for (let i = 0; i < 46; i++) {
    const t = i / 45, s = t * 2 - 1;
    const row = i % 3;
    // along the back wall of the hall, then round both corners
    const x = Math.abs(s) < 0.72 ? (s / 0.72) * 15.6 : Math.sign(s) * (16.2 + row * 0.7);
    const z = Math.abs(s) < 0.72 ? 455.4 + row * 1.25 + cr() * 0.5 : 455 - ((Math.abs(s) - 0.72) / 0.28) * 19;
    const rise = Math.cos(s * 1.35);
    const lone = cr();
    const h = (1.6 + 10.2 * rise ** 1.8) * (lone < 0.42 ? 0.28 + lone * 0.5 : 0.62 + (lone - 0.42) * 0.85);
    shard(x + (cr() - 0.5) * 0.7, z, h, 0.30 + h * 0.095, 0.05 + cr() * 0.24, s * 1.2 + Math.PI / 2 + (cr() - 0.5));
  }
  for (let i = 0; i < 60; i++) {
    const s = cr() * 2 - 1;
    const x = Math.abs(s) < 0.72 ? (s / 0.72) * 15.6 : Math.sign(s) * (16.1 + cr());
    const z = Math.abs(s) < 0.72 ? 454.8 + cr() * 0.6 : 455 - ((Math.abs(s) - 0.72) / 0.28) * 19;
    shard(x, z, 0.5 + cr() * 1.7, 0.14 + cr() * 0.2, 0.2 + cr() * 0.45, cr() * 6.283);
  }
  mesh(mergeGeometries(shards)!, crownIce, 'IsleCrown');

  // ---- out at sea
  const bergIce = keep(iceMaterial({ glow: 0.04, snow: 0.80, thick: 4, layered: true }));
  for (const [x, z, w, h, d, k] of [[-74, 352, 9, 8, 6, 1], [58, 330, 13, 11, 9, 2], [-34, 306, 7, 5, 6, 3], [92, 392, 10, 13, 8, 4], [-96, 418, 15, 9, 10, 5], [22, 292, 16, 14, 11, 6], [-128, 330, 20, 17, 14, 7]] as const) {
    const o = mesh(convexBerg(k * 31, w, h, d), bergIce, 'IsleBerg', false);
    o.position.set(x, h * 0.12, z);
    o.rotation.y = k * 1.3;
  }
  const floeIce = keep(iceMaterial({ glow: 0, snow: 0.95, thick: 1.2 }));
  const fr = seeded(321);
  for (let k = 0; k < 3; k++) {
    const g = floeGeometry(70 + k);
    geos.push(g);
    const spots: THREE.Matrix4[] = [];
    for (let i = 0; i < 400 && spots.length < 34; i++) {
      const a = fr() * Math.PI * 2, r = 60 + fr() ** 1.8 * 62;
      const x = Math.cos(a) * r, z = 410 + Math.sin(a) * r;
      if (inland(x, z) > -2.6 || (x > -8 && x < 20 && z < 378 && z > 318) || noise(x * 0.06 + 8, z * 0.06) < 0.46) continue;
      const s = 0.6 + fr() ** 2 * 2.6;
      e.position.set(x, -0.06, z);
      e.rotation.set((fr() - 0.5) * 0.05, fr() * 6.283, (fr() - 0.5) * 0.05);
      e.scale.set(s, 0.8 + s * 0.22, s * (0.8 + fr() * 0.4));
      e.updateMatrix();
      spots.push(e.matrix.clone());
    }
    const m = new THREE.InstancedMesh(g, floeIce, spots.length);
    spots.forEach((p, i) => m.setMatrixAt(i, p));
    m.name = 'IsleFloes';
    m.receiveShadow = true;
    m.computeBoundingSphere();
    group.add(m);
  }

  return {
    group,
    shades,
    update(eye) {
      stones.update(eye);
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      stones.group.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).geometry.dispose(); });
    },
  };
}

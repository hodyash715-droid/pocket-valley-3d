import * as THREE from 'three';
import { CROWN_LAND, CROWN_TWIGS, STEM, TOP_NEST, TREE_LAMPS } from '../../data/tree';
import { barkMaterial, crownDamp, CROWN_NOISE } from './crownBark';
import { piecesAt, wayAt } from './crownBoughs';
import { awayFromBark, awayFromLand, C, HIGH_LAND, layAt, leavesAt, MIST, nestAt, SIDE, smooth, STUB, X } from './land';

/** The boughs one walks on, and the hilly floor of leaves under them that falls away to every side. */

const MID = C - 14;
const NONE = [-1, -1, -1, -1];

/** The floor of leaves, seen between the crowns that stand on it. */
function floorMaterial(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 }), k = fine ? 1 : 1.55;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDamp = crownDamp;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFloor; varying vec3 vFloorN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloor = (modelMatrix * vec4(transformed, 1.0)).xyz; vFloorN = objectNormal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vFloor; varying vec3 vFloorN; uniform float uDamp;\n${CROWN_NOISE}`)
      .replace('#include <map_fragment>', `{
        // down the walls of a gap the leaves go on as they lie above
        vec2 w = vFloor.xz + vFloor.y * vec2(0.72, 0.55); float px = max(length(fwidth(vFloor)), 1e-4), broad = cwNoise(w * 0.05), mid = cwNoise(w * 0.32 + 4.0), fine = cwNoise(w * 1.7), heap = smoothstep(0.25, 0.75, mid * 0.6 + fine * 0.4);
        vec3 c = mix(vec3(0.210, 0.085, 0.008), mix(vec3(0.62, 0.285, 0.016), vec3(0.54, 0.310, 0.024), smoothstep(0.35, 0.7, broad)), heap);
        float near = 1.0 - smoothstep(0.05, 0.40, px);
        for (int i = 0; i < ${fine ? 3 : 2}; i++) { float a = float(i) * 1.3; mat2 m = mat2(cos(a), sin(a), -sin(a), cos(a)); vec3 l = cwLeaf(m * w + float(i) * 5.7, 0.62 + 0.12 * float(i), 0.85, px); c = mix(c, cwGold(l.y) * (0.35 + 0.7 * l.z) * (0.55 + 0.6 * heap), l.x * near); }
        diffuseColor.rgb = c * ${k.toFixed(2)} * (1.0 - 0.3 * uDamp);
      }`);
    if (fine) shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular *= 0.2;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => `pv-crown-floor-${fine ? 3 : 2}`;
  return mat;
}

export interface CrownGround { group: THREE.Group; bark: THREE.MeshStandardMaterial; dispose(): void }

export function createCrownGround(fine: boolean, phone: boolean): CrownGround {
  const group = new THREE.Group(), bark = barkMaterial(fine), level = barkMaterial(fine, true), floor = floorMaterial(fine), geos: THREE.BufferGeometry[] = [];
  group.name = 'CrownGround';
  const cell = fine ? 0.66 : phone ? 1.3 : 0.9, x0 = HIGH_LAND.minX, z0 = HIGH_LAND.minZ, nx = Math.ceil((HIGH_LAND.maxX - x0) / cell) + 1, nz = Math.ceil((HIGH_LAND.maxZ - z0) / cell) + 1;
  const high = new Float32Array(nx * nz), bare = new Uint8Array(nx * nz), far = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * cell, z = z0 + j * cell, at = j * nx + i, d = Math.min(awayFromBark(x, z), z < C - 38 ? Math.max(0, nestAt(x, z).q) : 1e9);
    far[at] = d;
    if (d > 9) { high[at] = leavesAt(x, z); continue; }
    // the stem and the broken bough have shapes of their own
    high[at] = Math.hypot(x - STEM.x, z - STEM.z) < STEM.r + 0.9 || Math.hypot(x - STUB.x, z - STUB.z) < STUB.r + 0.6 ? 0.02 : layAt(x, z).h;
    // under the bridge to the nest the ground gives way a little, or the planks would drown in it
    if (Math.abs(x - X) < 4.6 && z < C - 35.4 && z > C - 47) high[at] -= 0.10;
    bare[at] = high[at] > Math.max(leavesAt(x, z) - 0.02, -SIDE.h - 0.8) ? 1 : 0;
  }
  const posts = [...CROWN_TWIGS.map(([x, z]) => [x, z, 0.75, 1.5] as const), ...TREE_LAMPS.filter(([, z]) => z < C + 60).map(([x, z]) => [x, z, 0.12, 0.7] as const), [STEM.x, STEM.z, STEM.r + 0.2, 2.6] as const, [STUB.x, STUB.z, STUB.r, 1.8] as const];
  const per = Math.ceil(nx / (phone ? 4 : 5)), n = new THREE.Vector3(), box = CROWN_LAND.nest;
  for (let pj = 0; pj < nz - 1; pj += per) for (let pi = 0; pi < nx - 1; pi += per) {
    const pos: number[] = [], nrm: number[] = [], lay: number[] = [], fib: number[] = [], near: number[] = [], idx: number[] = [], seen = new Map<string, number>();
    // the fibres of the nest run round it, those of the boughs along them. Every square names the boughs that meet in it, so between squares with different ones a corner is there twice
    const corner = (i: number, j: number, ring: boolean, pick: readonly number[]): number => {
      const at = j * nx + i, key = `${at}:${pick}`, old = seen.get(key);
      if (old !== undefined) return old;
      const x = x0 + i * cell, z = z0 + j * cell, h = high[at], l = Math.max(0, i - 1), r = Math.min(nx - 1, i + 1), t = Math.max(0, j - 1), b = Math.min(nz - 1, j + 1);
      n.set(-(high[j * nx + r] - high[j * nx + l]) / ((r - l) * cell), 1, -(high[b * nx + i] - high[t * nx + i]) / ((b - t) * cell)).normalize();
      let open = 1 - 0.5 * smooth(-1.5, -8, h);
      for (const [a, c, r1, wide] of posts) { const q = Math.hypot(a - x, c - z) - r1; if (q < wide) open *= 0.42 + 0.58 * Math.max(0, q / wide); }
      const nest = z < C - 41 ? nestAt(x, z) : null, e = Math.max(box.minX - x, x - box.maxX, box.minZ - z, z - box.maxZ), bed = nest && nest.q < 1.2 ? (smooth(-3.5, 1.4, e) * 0.52 + 0.48) * smooth(1.2, 0.1, nest.q) * smooth(C - 43.5, C - 46.5, z) : 0;
      const edge = awayFromLand(x, z), moss = Math.min(1, 0.10 + 0.34 * smooth(0, 2.2, edge) + 0.12 * smooth(-0.5, -4, h) + (nest && nest.q < 0 ? 0.16 * smooth(-1.5, -5, nest.q) + 0.10 * smooth(-4, -1, nest.q) : 0));
      if (ring) { const r2 = Math.hypot(x - TOP_NEST.x, z - TOP_NEST.z); fib.push(Math.abs(nestAt(x, z).a) * 15, r2 - Math.min(0, h), z, x); }
      else fib.push(z, x, x, z);
      near.push(...pick);
      lay.push(bed, open, moss, ring ? 9 : wayAt(x, z));
      pos.push(x, h, z); nrm.push(n.x, n.y, n.z);
      const own = pos.length / 3 - 1;
      seen.set(key, own);
      return own;
    };
    for (let j = pj; j < Math.min(nz - 1, pj + per); j++) for (let i = pi; i < Math.min(nx - 1, pi + per); i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      if (Math.max(far[a], far[b], far[c], far[d]) > 9 || !(bare[a] || bare[b] || bare[c] || bare[d])) continue;
      const mx = x0 + (i + 0.5) * cell, mz = z0 + (j + 0.5) * cell, ring = mz < C - 43 && nestAt(mx, mz).q < 4, pick = ring ? NONE : piecesAt(mx, mz), p = corner(i, j, ring, pick), q = corner(i + 1, j, ring, pick), r = corner(i, j + 1, ring, pick), s = corner(i + 1, j + 1, ring, pick);
      if (Math.abs(high[a] - high[d]) < Math.abs(high[b] - high[c])) idx.push(p, r, s, p, s, q); else idx.push(p, r, q, q, r, s);
    }
    if (!idx.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3));
    g.setAttribute('aLay', new THREE.BufferAttribute(new Float32Array(lay), 4));
    g.setAttribute('aFib', new THREE.BufferAttribute(new Float32Array(fib), 4));
    g.setAttribute('aNear', new THREE.BufferAttribute(new Float32Array(near), 4));
    g.setIndex(idx);
    g.computeBoundingSphere();
    geos.push(g);
    const m = new THREE.Mesh(g, level);
    m.name = 'CrownGround';
    m.receiveShadow = true;
    m.castShadow = false; // what throws a shadow here is wood, leaves and things
    m.renderOrder = 1;
    group.add(m);
  }
  // the floor of leaves: rings round the middle, down into the mist
  const rings = fine ? 60 : phone ? 34 : 46, turns = fine ? 150 : phone ? 76 : 110, pos = new Float32Array((rings + 1) * (turns + 1) * 3), idx: number[] = [];
  for (let i = 0, k = 0; i <= rings; i++) for (let j = 0; j <= turns; j++, k++) {
    const r = 136 * (i / rings) ** 0.8, a = (j / turns) * Math.PI * 2, x = X + Math.sin(a) * r, z = MID + Math.cos(a) * r;
    pos.set([x, Math.max(MIST - 8, leavesAt(x, z)), z], k * 3);
    if (i < rings && j < turns) { const b = k + turns + 1; idx.push(k, b, k + 1, k + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  geos.push(g);
  const m = new THREE.Mesh(g, floor);
  m.name = 'CrownFloor';
  m.receiveShadow = true;
  m.renderOrder = 1;
  group.add(m);
  return { group, bark, dispose() { for (const q of geos) q.dispose(); bark.dispose(); level.dispose(); floor.dispose(); } };
}

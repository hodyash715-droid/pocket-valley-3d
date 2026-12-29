import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISLES_CRYSTALS } from '../../data/isles';
import { crystalCluster } from '../isle/ice';
import { awayFromPaths, caveRoof, islesHeight } from './land';
import { seeded } from '../desert/land';

/**
 * The crystals of the grotto and the hall. They shine from within: brighter at the rim and in the cracks,
 * deeper in the middle. The light stays in the stone, nothing hangs in the air round it.
 */

export interface CrystalLight { x: number; y: number; z: number; light: [number, number, number]; reach: number; colour: number }

const HUES: { deep: [number, number, number]; rim: [number, number, number]; light: [number, number, number]; colour: number }[] = [
  { deep: [0.004, 0.085, 0.115], rim: [0.10, 0.72, 0.80], light: [0.7, 4.6, 5.4], colour: 0x35d8ec },
  { deep: [0.050, 0.018, 0.140], rim: [0.42, 0.26, 0.95], light: [2.9, 1.6, 6.2], colour: 0x9a6bff },
  { deep: [0.130, 0.014, 0.060], rim: [0.95, 0.27, 0.52], light: [5.6, 1.5, 3.0], colour: 0xff6fa8 },
];

function material(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0.05 });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aDeep; attribute vec3 aRim; attribute float aUp; varying vec3 vDeep; varying vec3 vRim; varying float vUp; varying vec3 vAtStone;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDeep = aDeep; vRim = aRim; vUp = aUp; vAtStone = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vDeep; varying vec3 vRim; varying float vUp; varying vec3 vAtStone;
        float gemHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        float gemNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(gemHash(i), gemHash(i + vec3(1,0,0)), f.x), mix(gemHash(i + vec3(0,1,0)), gemHash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(gemHash(i + vec3(0,0,1)), gemHash(i + vec3(1,0,1)), f.x), mix(gemHash(i + vec3(0,1,1)), gemHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', 'diffuseColor.rgb = vDeep * 1.6 + 0.02;')
      .replace('#include <emissivemap_fragment>', `
        {
          vec3 look = normalize(vViewPosition);
          float face = clamp(dot(normal, look), 0.0, 1.0), edge = pow(1.0 - face, 2.2);
          ${fine ? `// what is seen inside the stone lies a little deeper than its face
          vec3 inward = (vec4(-look, 0.0) * viewMatrix).xyz, a = vAtStone * 2.6 + inward * 0.7, b = vAtStone * 6.0 + inward * 2.4;
          float cloud = gemNoise(a), crack = pow(1.0 - abs(gemNoise(b) * 2.0 - 1.0), 9.0);
          ` : 'float cloud = 0.5, crack = 0.0;'}
          float root = mix(1.25, 0.65, vUp);
          totalEmissiveRadiance += vDeep * (0.35 + 1.3 * cloud * cloud) * root + vRim * (0.03 + 0.46 * edge + 0.11 * crack * face + 0.10 * cloud * cloud) * root;
        }`);
  };
  mat.customProgramCacheKey = () => `pv-isles-crystal-${fine ? 1 : 0}`;
  return mat;
}

export function createCrystals(fine: boolean, phone: boolean): { group: THREE.Group; lights: CrystalLight[]; prepare(eye: THREE.Vector3): void; dispose(): void } {
  const group = new THREE.Group(), mat = material(fine), lights: CrystalLight[] = [];
  group.name = 'Crystals';
  const cells = new Map<string, THREE.BufferGeometry[]>(), m = new THREE.Matrix4(), rnd = seeded(515);
  const grow = (x: number, y: number, z: number, high: number, count: number, hue: number, seed: number, tilt: THREE.Quaternion): void => {
    const g = crystalCluster(seed, count, high, Math.min(0.42, 0.10 + high * 0.095)), p = g.attributes.position as THREE.BufferAttribute, n = p.count, h = HUES[hue], up = new Float32Array(n), deep = new Float32Array(n * 3), rim = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { up[i] = THREE.MathUtils.clamp(p.getY(i) / high, 0, 1); deep.set(h.deep, i * 3); rim.set(h.rim, i * 3); }
    g.setAttribute('aUp', new THREE.BufferAttribute(up, 1));
    g.setAttribute('aDeep', new THREE.BufferAttribute(deep, 3));
    g.setAttribute('aRim', new THREE.BufferAttribute(rim, 3));
    g.applyMatrix4(m.makeRotationFromQuaternion(tilt).setPosition(x, y, z));
    const key = `${Math.floor(x / 20)},${Math.floor(z / 16)}`, of = cells.get(key) ?? [];
    cells.set(key, of);
    of.push(g);
  };
  const lean = (dx: number, dz: number, by: number): THREE.Quaternion => { const l = Math.hypot(dx, dz) || 1; return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(dz / l, 0, -dx / l), by); };
  ISLES_CRYSTALS.forEach(([x, z, high, hue], i) => {
    // away from the wall behind it
    const e = 0.6, dx = awayFromPaths(x - e, z) - awayFromPaths(x + e, z), dz = awayFromPaths(x, z - e) - awayFromPaths(x, z + e);
    const floor = Math.min(islesHeight(x, z), 0.5);
    grow(x, floor, z, high, phone ? 7 : 11, hue, 40 + i, lean(dx, dz, dx || dz ? 0.22 : 0));
    lights.push({ x: x + Math.sign(dx) * 0.5, y: floor + high * 0.55, z: z + Math.sign(dz) * 0.5, light: HUES[hue].light, reach: 6.5 + high * 1.4, colour: HUES[hue].colour });
  });
  // small ones in the cracks of the walls and overhead
  for (let i = 0, done = 0; i < 4000 && done < (phone ? 24 : 60); i++) {
    const x = ISLES_CRYSTALS[0][0] - 16 + rnd() * 44, z = -96 + rnd() * 64, away = awayFromPaths(x, z), top = rnd() < 0.3;
    if (top ? away > 0 : away < 0.35 || away > 1.6) continue;
    const roof = caveRoof(x, z), y = top ? roof : islesHeight(x, z);
    if (roof > 500 || (!top && (y > roof - 0.6 || y < 0.05))) continue;
    const e = 0.5, dx = awayFromPaths(x - e, z) - awayFromPaths(x + e, z), dz = awayFromPaths(x, z - e) - awayFromPaths(x, z + e);
    // stones of one colour keep together
    const near = ISLES_CRYSTALS.reduce((a, c) => (Math.hypot(c[0] - x, c[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? c : a));
    grow(x - (top ? 0 : Math.sign(dx) * 0.15), y + (top ? 0.32 : -0.22), z - (top ? 0 : Math.sign(dz) * 0.15), 0.35 + rnd() * 0.65, 5, near[3], 400 + i, top ? lean(1, rnd() - 0.5, Math.PI - 0.2 + rnd() * 0.4) : lean(dx, dz, 0.7 + rnd() * 0.4));
    done++;
  }
  const meshes: THREE.Mesh[] = [];
  for (const list of cells.values()) {
    const g = mergeGeometries(list)!;
    list.forEach((q) => q.dispose());
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = 'Crystals';
    mesh.receiveShadow = false;
    mesh.castShadow = false;
    group.add(mesh);
    meshes.push(mesh);
  }
  return {
    group,
    lights,
    prepare(eye) { for (const q of meshes) { const b = q.geometry.boundingSphere!; q.visible = eye.distanceTo(b.center) - b.radius < 60; } },
    dispose() { for (const q of meshes) q.geometry.dispose(); mat.dispose(); },
  };
}

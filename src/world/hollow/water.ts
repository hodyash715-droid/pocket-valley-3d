import * as THREE from 'three';
import { SKYLIGHTS, STILLMERE } from '../../data/hollow';
import { gridLines } from '../isles/ground';
import { hollowLight } from './ground';
import { hollowHeight, lakeAt, roofShape, WATER, X, Z } from './land';

/**
 * Stillmere: black water that has never felt a breath of wind. What stands round it is there a second time, upside
 * down, under a dark and half clear surface, so the lake mirrors without a second picture of the world being made.
 * Now and then a drop from the roof draws a ring on it.
 */

const f = (n: number): string => n.toFixed(2);

function surface(cell: number): THREE.BufferGeometry {
  const xs = gridLines(X - 56, X + 56, cell, 1.2, 1), zs = gridLines(Z - 98, Z - 38, cell, 1.2, 1), nx = xs.length, nz = zs.length;
  const deep = new Float32Array(nx * nz), pos: number[] = [], own: number[] = [], idx: number[] = [], number = new Int32Array(nx * nz).fill(-1);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) deep[j * nx + i] = lakeAt(xs[i], zs[j]) > 3 ? -1 : WATER - hollowHeight(xs[i], zs[j]);
  const at = (k: number): number => {
    if (number[k] < 0) { number[k] = pos.length / 3; pos.push(xs[k % nx], 0, zs[Math.floor(k / nx)]); own.push(deep[k]); }
    return number[k];
  };
  for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    if (Math.max(deep[a], deep[b], deep[c], deep[d]) < -0.3) continue;
    idx.push(at(a), at(c), at(b), at(b), at(c), at(d));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aBed', new THREE.Float32BufferAttribute(own, 1));
  g.setIndex(idx);
  return g;
}

function material(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 0.05 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHollowTime = hollowLight.time;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aBed; varying float vBed; varying vec2 vLake;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvBed = aBed; vLake = position.xz - vec2(${f(X)}, ${f(Z)});`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vBed; varying vec2 vLake; uniform float uHollowTime;
        float slHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        float slNoise(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(slHash(i), slHash(i + vec2(1.0, 0.0)), f.x), mix(slHash(i + vec2(0.0, 1.0)), slHash(i + vec2(1.0, 1.0)), f.x), f.y); }
        /** Rings where drops fell: the slope of the water, along the way out from the middle. */
        vec2 slRings(vec2 p) {
          vec2 lean = vec2(0.0), cell = floor(p / 7.0);
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 c = cell + vec2(float(i), float(j));
            float own = slHash(c + 3.7), t = uHollowTime * 0.13 + own * 9.0, turn = floor(t), age = fract(t);
            if (slHash(c + turn * 1.37) > 0.42) continue;
            vec2 d = p - (c + 0.2 + 0.6 * vec2(slHash(c + turn), slHash(c + turn + 5.1))) * 7.0;
            float r = length(d), at = age * 5.5, k = exp(-pow((r - at) * 2.6, 2.0)) * (1.0 - age) * (1.0 - age);
            lean += d / max(r, 0.01) * sin((r - at) * 11.0) * k;
          }
          return lean;
        }
        vec2 slLean; float slSee;`)
      .replace('#include <map_fragment>', `
        {
          vec3 eye = normalize(vViewPosition);
          float px = max(length(fwidth(vLake)), 1e-4), up = clamp(dot(eye, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), 0.0, 1.0);
          float slow = slNoise(vLake * 0.35 + vec2(uHollowTime * 0.02, 0.0)) - 0.5, small = slNoise(vLake * 2.2 - vec2(0.0, uHollowTime * 0.05)) - 0.5;
          slLean = slRings(vLake) * (1.0 - smoothstep(0.05, 0.30, px)) + vec2(slow, small) * 0.030;
          // how much of the mirror is seen: little from above, nearly all of it from far off
          slSee = mix(${fine ? '0.74' : '0.86'}, ${fine ? '0.26' : '0.34'}, smoothstep(0.02, 0.62, up)) + dot(slLean, vec2(0.55, 0.35)) + slow * 0.05;
          float shallow = 1.0 - smoothstep(0.05, 0.75, vBed);
          vec3 c = mix(vec3(0.003, 0.020, 0.024), vec3(0.020, 0.046, 0.040), shallow) * ${fine ? '1.0' : '2.2'};
          diffuseColor.rgb = c + vec3(0.05, 0.10, 0.10) * max(0.0, slLean.x + slLean.y) * 0.8;
          diffuseColor.a = smoothstep(-0.05, 0.05, vBed) * clamp(1.0 - slSee, 0.06, 0.92) * mix(1.0, 0.72, shallow);
        }`)
      // (the lamps are there upside down as well: their glint would only be a second picture of them, a crooked one)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.directSpecular = vec3(0.0);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3(-slLean.x * 0.5, 1.0, -slLean.y * 0.5)), 0.0)).xyz);');
  };
  mat.customProgramCacheKey = () => `pv-stillmere-${fine ? 1 : 0}`;
  return mat;
}

export interface Stillmere { group: THREE.Group; prepare(eye: THREE.Vector3): void; dispose(): void }

/** `twice` = the meshes that stand round the lake, each with the material its picture has (its own when none is given), `lamps` = where lamps hang. */
export function createStillmere(fine: boolean, phone: boolean, twice: readonly { mesh: THREE.Mesh; mat?: THREE.Material }[], lamps: readonly THREE.Vector3[]): Stillmere {
  const group = new THREE.Group(), below = new THREE.Group(), geo = surface(fine ? 0.8 : phone ? 1.8 : 1.4), mat = material(fine), water = new THREE.Mesh(geo, mat);
  group.name = 'Stillmere';
  water.name = 'Stillmere';
  water.position.y = WATER;
  water.renderOrder = 2;
  water.updateMatrix();
  below.name = 'StillmereMirror';
  below.scale.y = -1;
  below.position.y = 2 * WATER;
  below.updateMatrix();
  below.matrixAutoUpdate = false;
  for (const { mesh, mat: own } of twice) {
    const m = new THREE.Mesh(mesh.geometry, own ?? mesh.material);
    m.name = 'StillmereMirror';
    m.castShadow = m.receiveShadow = false;
    m.renderOrder = 1;
    m.matrixAutoUpdate = false;
    below.add(m);
  }
  // the sky in the holes of the roof
  const sky = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, side: THREE.DoubleSide }), disc = new THREE.CircleGeometry(1, 24).rotateX(Math.PI / 2);
  for (const [x, z, r] of SKYLIGHTS) {
    if (Math.hypot(x - STILLMERE.x, z - STILLMERE.z) > 40) continue;
    const m = new THREE.Mesh(disc, sky);
    m.name = 'StillmereMirror';
    m.scale.setScalar(r * 1.05);
    m.position.set(x, roofShape(x + r, z) + 8.6, z);
    m.updateMatrix();
    m.matrixAutoUpdate = false;
    below.add(m);
  }
  // the lamps: only their light is seen down there
  const wick = new THREE.MeshBasicMaterial({ color: fine ? new THREE.Color(1.9, 1.15, 0.52) : new THREE.Color(1.0, 0.82, 0.52), fog: false }), drop = new THREE.SphereGeometry(0.15, 8, 6), lit = lamps.filter((l) => l.z < Z - 34 && l.z > Z - 100);
  const lights = new THREE.InstancedMesh(drop, wick, Math.max(1, lit.length)), spot = new THREE.Matrix4();
  lights.name = 'StillmereMirror';
  lights.count = lit.length;
  lit.forEach((l, i) => lights.setMatrixAt(i, spot.makeScale(1, 1.25, 1).setPosition(l)));
  lights.renderOrder = 1;
  lights.matrixAutoUpdate = false;
  lights.computeBoundingSphere();
  below.add(lights);
  // and behind all of it the dark, so that no gap in the mirror shows the sky
  const night = new THREE.MeshBasicMaterial({ color: 0x030506, side: THREE.BackSide, fog: !fine }), hull = new THREE.CylinderGeometry(120, 120, 60, 24, 1, false), deep = new THREE.Mesh(hull, night);
  deep.name = 'StillmereMirror';
  deep.position.set(X, 29.5, Z - 65);
  deep.renderOrder = 1;
  deep.updateMatrix();
  deep.matrixAutoUpdate = false;
  below.add(deep);
  group.add(below, water);
  return {
    group,
    prepare(eye) {
      // from far away the water is only dark, but it is always there: under it nothing hides the sky
      const near = eye.z < Z - 22 && eye.z > Z - 108;
      for (const m of below.children) m.visible = near || m === deep;
      if (near) sky.color.copy(hollowLight.sky.value).multiplyScalar(0.8);
    },
    dispose() { geo.dispose(); mat.dispose(); sky.dispose(); disc.dispose(); night.dispose(); hull.dispose(); wick.dispose(); drop.dispose(); lights.dispose(); },
  };
}

import * as THREE from 'three';
import { gridLines } from '../isles/ground';
import { valeLight } from './ground';
import { canalAt, LAND, valeHeight, WATER, X, Z } from './land';

/** The canal of Tickerby: slow green water between walls of brick, moving from west to east. */

function surface(cell: number, beyond: number): THREE.BufferGeometry {
  const xs = gridLines(LAND.minX, LAND.maxX, cell * 1.8, 1.14, beyond), zs = gridLines(Z - 14, Z + 26, cell, 1.2, 12), nx = xs.length, nz = zs.length;
  const deep = new Float32Array(nx * nz), pos: number[] = [], own: number[] = [], idx: number[] = [], number = new Int32Array(nx * nz).fill(-1);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) deep[j * nx + i] = canalAt(xs[i], zs[j]) > 0.6 ? -1 : WATER - valeHeight(xs[i], zs[j]);
  const at = (k: number): number => {
    if (number[k] < 0) {
      const x = xs[k % nx], z = zs[Math.floor(k / nx)];
      number[k] = pos.length / 3;
      pos.push(x, 0, z);
      own.push(deep[k], Math.max(0, -canalAt(x, z)));
    }
    return number[k];
  };
  for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    if (Math.max(deep[a], deep[b], deep[c], deep[d]) < -0.4) continue;
    idx.push(at(a), at(c), at(b), at(b), at(c), at(d));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aBed', new THREE.Float32BufferAttribute(own, 2));
  g.setIndex(idx);
  return g;
}

function material(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0, transparent: true, envMapIntensity: fine ? 0.5 : 0.5 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uValeTime = valeLight.time;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aBed; varying vec2 vBed; varying vec2 vCanal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBed = aBed; vCanal = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vBed; varying vec2 vCanal; uniform float uValeTime;
        float cwHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        float cwNoise(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(cwHash(i), cwHash(i + vec2(1.0, 0.0)), f.x), mix(cwHash(i + vec2(0.0, 1.0)), cwHash(i + vec2(1.0, 1.0)), f.x), f.y); }
        float cwSwell(vec2 p) { float t = uValeTime; return cwNoise(p * vec2(0.8, 1.5) + vec2(-t * 0.42, t * 0.10)) * 0.62 + cwNoise(p * vec2(2.1, 3.0) + vec2(-t * 0.75, -t * 0.16)) * 0.38; }
        vec2 cwLean;`)
      .replace('#include <map_fragment>', `
        {
          float h = cwSwell(vCanal), e = 0.12;
          cwLean = vec2(cwSwell(vCanal + vec2(e, 0.0)) - h, cwSwell(vCanal + vec2(0.0, e)) - h);
          float wheel = exp(-pow((vCanal.x - ${(X - 32.5).toFixed(1)}) / 4.0, 2.0)) * smoothstep(0.52, 0.80, cwNoise(vCanal * 2.4 - vec2(uValeTime * 1.3, 0.0)));
          vec3 c = mix(vec3(0.085, 0.120, 0.070), vec3(0.018, 0.052, 0.044), smoothstep(0.1, 1.2, vBed.x)) * ${fine ? '1.1' : '2.1'};
          c = mix(c, vec3(0.70, 0.76, 0.72), wheel * 0.75);
          diffuseColor.rgb = c;
          diffuseColor.a = smoothstep(-0.10, 0.06, vBed.x) * mix(0.70, 0.96, smoothstep(0.1, 1.1, vBed.x));
        }`)
      .replace('#include <normal_fragment_maps>', `normal = normalize((viewMatrix * vec4(normalize(vec3(-cwLean.x * ${fine ? '1.1' : '0.9'}, 1.0, -cwLean.y * ${fine ? '1.1' : '0.9'})), 0.0)).xyz);`);
  };
  mat.customProgramCacheKey = () => `pv-vale-water-${fine ? 1 : 0}`;
  return mat;
}

export function createValeWater(fine: boolean, phone: boolean): { mesh: THREE.Mesh; dispose(): void } {
  const geo = surface(fine ? 0.7 : phone ? 1.6 : 1.2, fine ? 170 : 90), mat = material(fine), mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ValeCanal';
  mesh.position.y = WATER;
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  return { mesh, dispose() { geo.dispose(); mat.dispose(); } };
}

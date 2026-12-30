import * as THREE from 'three';
import { JUNGLE_FALLS, JUNGLE_RAVINES } from '../../data/jungle';
import { gridLines } from '../isles/ground';
import { jungleLight } from './ground';
import { BASIN, CLIFF_TOP, jungleHeight, LAND, lipX, noise, RIVER } from './land';

/** The river at the bottom of the ravines, and the three falls that feed it. */

const NOISE = /* glsl */ `
float jwHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float jwNoise(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(jwHash(i), jwHash(i + vec2(1.0, 0.0)), f.x), mix(jwHash(i + vec2(0.0, 1.0)), jwHash(i + vec2(1.0, 1.0)), f.x), f.y); }
`;

/** Which way the water runs at x, z: along the nearest ravine, away from the foot of the falls. */
function flowAt(x: number, z: number): [number, number] {
  let fx = 0, fz = 0;
  for (const { line, half } of JUNGLE_RAVINES) for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], dx = bx - ax, dz = bz - az, long = Math.hypot(dx, dz);
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (long * long))), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    const k = Math.exp(-((d / half) ** 2)) * (1 / (0.2 + d / half));
    fx += (dx / long) * k; fz += (dz / long) * k;
  }
  const e = Math.hypot((x - BASIN.x) / BASIN.rx, (z - BASIN.z) / BASIN.rz);
  if (e < 1.3) { const k = 2 * (1.3 - e); fx = fx * (1 - k / 3) + 0.4 * k; }
  const q = Math.hypot(fx, fz) || 1, s = Math.min(1, q);
  return [(fx / q) * s, (fz / q) * s];
}

function surface(cell: number, beyond: number): THREE.BufferGeometry {
  const xs = gridLines(LAND.minX, LAND.maxX, cell, 1.12, beyond), zs = gridLines(LAND.minZ + 60, LAND.maxZ - 26, cell, 1.12, 24), nx = xs.length, nz = zs.length;
  const deep = new Float32Array(nx * nz), pos: number[] = [], flow: number[] = [], idx: number[] = [], own = new Int32Array(nx * nz).fill(-1);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) deep[j * nx + i] = RIVER - jungleHeight(xs[i], zs[j]);
  const at = (k: number): number => {
    if (own[k] < 0) {
      const x = xs[k % nx], z = zs[Math.floor(k / nx)], [a, b] = flowAt(x, z);
      let foam = 0;
      for (const [fx, fz, w] of JUNGLE_FALLS) { const d = Math.hypot(Math.max(0, x - (lipX(fz) + 3.4)), Math.max(0, Math.abs(z - fz) - w / 2)); foam = Math.max(foam, 1 - d / (1.6 + w * 0.55)); void fx; }
      own[k] = pos.length / 3;
      pos.push(x, 0, z);
      flow.push(a, b, deep[k], Math.max(0, foam));
    }
    return own[k];
  };
  for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    if (Math.max(deep[a], deep[b], deep[c], deep[d]) < -0.4) continue;
    idx.push(at(a), at(c), at(b), at(b), at(c), at(d));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 4));
  g.setIndex(idx);
  return g;
}

/** Clear green water that runs: two layers of ripples carried by the stream, and foam where it breaks. */
function riverMaterial(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0, transparent: true, envMapIntensity: fine ? 0.34 : 0.5 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFlowTime = jungleLight.time;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFlow; varying vec4 vFlow; varying vec2 vRiver;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = aFlow; vRiver = (modelMatrix * vec4(position, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vFlow; varying vec2 vRiver; uniform float uFlowTime;\n${NOISE}
        float jwRipple(vec2 p, vec2 dir) { vec2 q = vec2(dot(p, dir), dot(p, vec2(-dir.y, dir.x))); return jwNoise(q * vec2(1.1, 2.6)) * 0.6 + jwNoise(q * vec2(2.7, 5.4) + 7.0) * 0.4; }
        vec4 jwRun(float phase) { // height, slope, streaks
          float t = uFlowTime * 0.42 + phase, k = fract(t); vec2 dir = normalize(vFlow.xy + vec2(1e-3)), p = vRiver - vFlow.xy * (k - 0.5) * 3.6 + floor(t) * 3.7;
          float e = 0.12, h = jwRipple(p, dir);
          return vec4(h, jwRipple(p + vec2(e, 0.0), dir) - h, jwRipple(p + vec2(0.0, e), dir) - h, 1.0 - abs(k * 2.0 - 1.0));
        }
        vec3 jwSlope; float jwFoam;`)
      .replace('#include <map_fragment>', `
        {
          vec4 a = jwRun(0.0), b = jwRun(0.5);
          vec3 r = (a.xyz * a.w + b.xyz * b.w) / (a.w + b.w);
          float deep = vFlow.z;
          jwSlope = vec3(r.y, 0.0, r.z) * (1.0 + 2.6 * vFlow.w);
          float shore = 1.0 - smoothstep(0.02, 0.42, deep + (r.x - 0.5) * 0.5), rapid = smoothstep(0.66, 0.80, r.x) * 0.55;
          jwFoam = clamp(max(max(shore * 0.75, rapid), smoothstep(0.15, 0.95, vFlow.w + (r.x - 0.5) * 1.1)), 0.0, 1.0);
          vec3 c = mix(vec3(0.120, 0.215, 0.105), vec3(0.016, 0.082, 0.052), smoothstep(0.1, 1.5, deep)) * ${fine ? '1.15' : '2.0'};
          c = mix(c, vec3(0.80, 0.86, 0.84), jwFoam);
          diffuseColor.rgb = c;
          diffuseColor.a = smoothstep(-0.12, 0.10, deep) * max(mix(0.62, 0.95, smoothstep(0.1, 1.2, deep)), jwFoam);
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.07, 0.75, jwFoam);')
      .replace('#include <normal_fragment_maps>', `normal = normalize((viewMatrix * vec4(normalize(vec3(-jwSlope.x * ${fine ? '1.7' : '1.2'}, 1.0, -jwSlope.z * ${fine ? '1.7' : '1.2'})), 0.0)).xyz);`);
  };
  mat.customProgramCacheKey = () => `pv-jungle-river-${fine ? 1 : 0}`;
  return mat;
}

/** The falls: over the lip, down the rock, broken once or twice by a ledge. uv.x = across in metres, uv.y = metres fallen (below 0: still on top). */
function falls(fine: boolean): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], own: number[] = [], idx: number[] = [], cols = fine ? 18 : 7, rows = fine ? 40 : 14;
  JUNGLE_FALLS.forEach(([, fz, w], f) => {
    const first = pos.length / 3, top = CLIFF_TOP - 0.52, drop = top - RIVER;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const u = i / cols - 0.5, t = j / rows, back = 0.24; // the first quarter runs along the top
      const lip = lipX(fz) + (noise(u * 5 + f * 3, 2) - 0.5) * 0.5;
      let x: number, y: number, s: number;
      if (t < back) { const k = 1 - t / back; x = lip - 0.2 - k * 11; y = top + 0.12 * k + 0.02; s = -k * 11; }
      else {
        const k = (t - back) / (1 - back), fall = k * k * 0.35 + k * 0.65, ledge = 0.55 * Math.max(0, Math.sin(k * 9 + u * 3 + f * 2)) * Math.min(1, k * 4);
        y = top - drop * fall; x = lip + 0.2 + 2.9 * Math.sqrt(k) * (0.72 + 0.28 * k) + ledge * 0.35; s = drop * fall;
      }
      const spread = t < back ? 1 : 1 + 0.16 * ((t - back) / (1 - back)), bend = t < back ? Math.sin((1 - t / back) * 11 * 0.22) * 1.5 * Math.min(1, Math.max(0, ((1 - t / back) * 11 - 3) / 6)) : 0;
      pos.push(x, y, fz + bend + u * w * spread * (1 + 0.05 * Math.sin(j * 1.7 + i)));
      uv.push(u * w, s);
      own.push(u * 2, w, f);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = first + j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aOwn', new THREE.Float32BufferAttribute(own, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function fallMaterial(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0, transparent: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFlowTime = jungleLight.time;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aOwn; varying vec3 vOwn; varying vec2 vRun;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = aOwn; vRun = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOwn; varying vec2 vRun; uniform float uFlowTime;\n${NOISE}`)
      .replace('#include <map_fragment>', `
        {
          float down = max(0.0, vRun.y), fast = sqrt(down * 2.0 + 1.0) * 1.9;
          // it speeds up as it falls: the pattern is laid out in time, not in metres
          float t = (sqrt(1.0 + down * 2.0) - 1.0) * 1.15 + min(0.0, vRun.y) * 0.5 - uFlowTime * 1.35;
          float x = vRun.x + vOwn.z * 9.0;
          float thread = jwNoise(vec2(x * 2.4, t * 0.55)) * 0.55 + jwNoise(vec2(x * 6.5 + 3.0, t * 1.5)) * 0.45;
          float veil = jwNoise(vec2(x * 1.1 + 5.0, t * 0.28 + 2.0));
          float white = smoothstep(0.0, 1.6, down);
          float k = smoothstep(0.26, 0.74, thread * 0.72 + veil * 0.36);
          vec3 c = mix(vec3(0.20, 0.36, 0.31), vec3(0.86, 0.92, 0.92), mix(0.18 + 0.4 * k, 0.45 + 0.55 * k, white));
          float edge = 1.0 - smoothstep(0.62, 1.0, abs(vOwn.x) + (thread - 0.5) * 0.7);
          float foot = smoothstep(${(CLIFF_TOP - 0.5 - RIVER - 2.4).toFixed(1)}, ${(CLIFF_TOP - 0.5 - RIVER).toFixed(1)}, down);
          diffuseColor.rgb = mix(c, vec3(0.90, 0.94, 0.94), foot * 0.6);
          diffuseColor.a = edge * mix(0.80, 0.42 + 0.58 * k, white * (1.0 - foot * 0.7));
        }`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix * vec4(normalize(vec3(0.75, 0.62 + 0.3 * step(vRun.y, 0.0), 0.12)), 0.0)).xyz);\nvec3 nonPerturbedNormal = normal;');
  };
  mat.customProgramCacheKey = () => `pv-jungle-falls-${fine ? 1 : 0}`;
  return mat;
}

export function createJungleWater(fine: boolean, phone: boolean): { group: THREE.Group; dispose(): void } {
  const group = new THREE.Group();
  group.name = 'JungleWater';
  const geo = surface(fine ? 0.8 : phone ? 1.9 : 1.4, fine ? 150 : 70), mat = riverMaterial(fine), sheet = falls(fine), sheetMat = fallMaterial(fine);
  const river = new THREE.Mesh(geo, mat);
  river.name = 'JungleRiver';
  river.position.y = RIVER;
  river.receiveShadow = true;
  river.renderOrder = 2;
  const fall = new THREE.Mesh(sheet, sheetMat);
  fall.name = 'JungleFalls';
  fall.receiveShadow = true;
  fall.renderOrder = 3;
  group.add(river, fall);
  return { group, dispose() { geo.dispose(); mat.dispose(); sheet.dispose(); sheetMat.dispose(); } };
}

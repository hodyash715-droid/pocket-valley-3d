import * as THREE from 'three';
import { CRATER, GLASS_POOL, HOT_POOLS, LAVA_FALLS, LAVA_RIVER, VOLCANO_LAND } from '../../data/volcano';
import { GROUND_NOISE } from '../../rendering/groundCover';
import { MOLTEN } from '../town/molten';
import { townLight } from '../town/surfaces';
import { VM_NOISE, volcanoLight } from './ground';
import { LAKE, lavaLevel, POOL, RIVER_LINE, WATER, Z } from './land';

/** What flows on Mount Mumble: the river, the lake and the falls of lava, and the hot water of the springs. */


interface Sheet { pos: number[]; nrm: number[]; flow: number[]; idx: number[] }
const sheet = (): Sheet => ({ pos: [], nrm: [], flow: [], idx: [] });
/** Rows of points become a surface. Each point: place, and [across, along, metres from the bank, kind]. Kinds: 0 lake, 1 river, 2 fall. */
function weave(s: Sheet, rows: { p: [number, number, number]; f: [number, number, number, number] }[][], turnOver = false): void {
  const at = s.pos.length / 3, w = rows[0].length;
  for (const r of rows) for (const q of r) { s.pos.push(...q.p); s.flow.push(...q.f); }
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < w; i++) {
    const a = at + j * w + i, b = a + 1, c = a + w, d = c + 1;
    if (turnOver) s.idx.push(a, b, c, b, d, c); else s.idx.push(a, c, b, b, c, d);
  }
}

function lavaGeometry(fine: boolean, phone: boolean): THREE.BufferGeometry {
  const s = sheet();
  // ---- the river
  {
    const rows: { p: [number, number, number]; f: [number, number, number, number] }[][] = [], half = LAVA_RIVER.half + 0.45, n = fine ? 8 : 4;
    const end = phone ? 90 : 1e9;
    RIVER_LINE.forEach((q, i) => {
      if (Math.abs(q.x) > end) return;
      const a = RIVER_LINE[Math.max(0, i - 1)], b = RIVER_LINE[Math.min(RIVER_LINE.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      rows.push(Array.from({ length: n + 1 }, (_, k) => { const u = (k / n) * 2 - 1, o = u * half; return { p: [q.x - (dz / l) * o, lavaLevel(q.x), q.z + (dx / l) * o], f: [o, q.far, LAVA_RIVER.half - Math.abs(o), 1] }; }));
    });
    weave(s, rows, true);
  }
  // ---- the lake in the crater, and the pool in Blackglass Field: rings round a middle
  const disc = (x: number, z: number, y: number, r: number, rings: number, sides: number): void => weave(s, Array.from({ length: rings + 1 }, (_, j) => Array.from({ length: sides + 1 }, (_v, i) => {
    const a = (i / sides) * Math.PI * 2, q = (j / rings) * r, px = x + Math.sin(a) * q, pz = z + Math.cos(a) * q;
    let bank = r - q;
    if (r > 10) { // the shore of the hall and of the causeway counts as well
      for (const b of [VOLCANO_LAND.hall, VOLCANO_LAND.cleft]) bank = Math.min(bank, Math.hypot(Math.max(b.minX - px, 0, px - b.maxX), Math.max(b.minZ - pz, 0, pz - b.maxZ)));
    }
    return { p: [px, y, pz] as [number, number, number], f: [px, pz - Z, bank, 0] as [number, number, number, number] };
  })));
  disc(CRATER.x, CRATER.z, LAKE, CRATER.r + 0.6, fine ? 16 : 9, fine ? 72 : 36);
  disc(GLASS_POOL.x, GLASS_POOL.z, POOL, GLASS_POOL.r + 0.3, 5, fine ? 40 : 20);
  // ---- the falls: over the edge, down the rock and into the lake
  LAVA_FALLS.forEach((f, k) => {
    const foot = k ? POOL : LAKE, down = fine ? 28 : 12, across = fine ? 12 : 6, sin = Math.sin(f.turn), cos = Math.cos(f.turn), rows: { p: [number, number, number]; f: [number, number, number, number] }[][] = [];
    let far = 0;
    for (let j = -3; j <= down; j++) {
      const t = Math.max(0, j / down), y = f.h - (f.h - foot) * t, out = j < 0 ? j * 1.4 : 0.35 + 0.9 * Math.sqrt(t) + 0.55 * t, wide = f.w * (0.82 + 0.30 * t) * (1 + 0.05 * Math.sin(t * 9 + k)) * 0.5;
      far += j < 0 ? 1.4 : (f.h - foot) / down;
      rows.push(Array.from({ length: across + 1 }, (_, i) => {
        const u = (i / across) * 2 - 1, o = u * wide, z = out + 0.55 * (1 - u * u) + 0.16 * Math.sin(u * 7 + t * 3 + k * 2);
        return { p: [f.x + cos * o + sin * z, y + (j < 0 ? 0.1 - j * 0.12 : 0), f.z - sin * o + cos * z], f: [o, far, wide - Math.abs(o), 2] };
      }));
    }
    weave(s, rows);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
  g.setAttribute('aFlow', new THREE.Float32BufferAttribute(s.flow, 4));
  g.setIndex(s.idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function lavaMaterial(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: volcanoLight.time, uGlow: townLight.glow });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFlow; varying vec4 vFlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = aFlow;');
    const paint = fine ? /* glsl */ `
        {
          float kind = floor(vFlow.w + 0.5), bank = vFlow.z; vec2 p = vFlow.xy; vec3 crust; vec4 m;
          float n = groundNoise(p * 1.7) * 0.6 + groundNoise(p * 5.0) * 0.4;
          if (kind < 0.5) m = molten(p * 0.62, vec2(0.018, 0.012), uTime, crust);
          else if (kind < 1.5) m = molten(p * vec2(0.92, 0.72), vec2(0.0, 0.17), uTime, crust);
          else {
            // falling: long hot threads with rags of crust between them
            float t = uTime * 0.55, a = groundNoise(vec2(p.x * 2.6 + 0.7 * groundNoise(vec2(p.x, p.y * 0.4 - t)), p.y * 0.34 - t)), b = groundNoise(vec2(p.x * 6.5, p.y * 0.8 - t * 1.7));
            float heat = smoothstep(0.24, 0.80, a * 0.68 + b * 0.32) * 0.95 + 0.10;
            crust = vec3(0.045, 0.030, 0.026);
            m = vec4(vec3(0.62, 0.065, 0.001) * smoothstep(0.05, 0.45, heat) + vec3(0.95, 0.42, 0.022) * smoothstep(0.30, 0.95, heat) * 1.25, 1.0 - heat);
          }
          float cold = 1.0 - smoothstep(0.0, kind > 1.5 ? 0.45 : 0.85, bank + (n - 0.5) * (kind > 1.5 ? 0.5 : 1.0));
          // at the bank the crust stands still, and what lies under it only shows in the cracks
          diffuseColor.rgb = mix(crust, vec3(0.040, 0.032, 0.029) * (0.6 + 0.8 * n), cold);
          vec3 seam = vec3(0.90, 0.17, 0.006) * smoothstep(0.10, 0.0, abs(groundNoise(p * 2.3 + 40.0) - 0.5)) * 0.5;
          lavaLight = mix(m.rgb * vec3(0.92, 0.66, 0.5), seam, cold * 0.92) * (1.0 - 0.10 * uGlow);
          // the brighter an orange, the more the colour grade and the film bleach it to peach: this strong and no stronger
          lavaLight = vec3(lavaLight.r * 0.52, lavaLight.g * 0.50, 0.0) * mix(vec3(1.0), kind > 1.5 ? vec3(1.10, 0.72, 1.0) : vec3(0.90, 0.64, 1.0), uGlow); // at night the grade is paler still
        }` : /* glsl */ `
        {
          float kind = floor(vFlow.w + 0.5), bank = vFlow.z; vec2 p = vFlow.xy, q; float t = uTime;
          if (kind < 0.5) q = p * 0.42 + vec2(t * 0.02, t * 0.015); else if (kind < 1.5) q = p * vec2(0.62, 0.40) - vec2(0.0, t * 0.13); else q = vec2(p.x * 1.5, p.y * 0.26 - t * 0.42);
          float a = groundNoise(q + 7.0), b = groundNoise(q * 2.3 + 19.0), v = abs(a * 0.66 + b * 0.34 - 0.5);
          float hot = kind > 1.5 ? smoothstep(0.30, 0.62, a * 0.7 + b * 0.3) : 1.0 - smoothstep(0.02, 0.115, v);
          hot *= smoothstep(-0.1, 0.7, bank + (b - 0.5) * 0.9);
          diffuseColor.rgb = mix(vec3(0.17, 0.085, 0.075), vec3(0.30, 0.10, 0.05), b);
          lavaLight = mix(vec3(0.42, 0.055, 0.010) * smoothstep(0.0, 0.9, bank), mix(vec3(1.0, 0.27, 0.03), vec3(1.0, 0.62, 0.12), smoothstep(0.5, 1.0, hot)), hot) * (1.0 - 0.18 * uGlow);
        }`;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vFlow; uniform float uTime; uniform float uGlow; vec3 lavaLight = vec3(0.0);\n${GROUND_NOISE}\n${fine ? MOLTEN : ''}`)
      .replace('#include <map_fragment>', paint)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lavaLight;');
  };
  mat.customProgramCacheKey = () => `pv-volcano-lava-${fine ? 1 : 0}`;
  return mat;
}

/** The springs: rings of colour from the deep middle to the rim, and a skin of water that hardly moves. */
function springs(fine: boolean): { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial } {
  const pos: number[] = [], pool: number[] = [], idx: number[] = [], sides = fine ? 64 : 28, rings = 5;
  const kinds = { eye: 0, bath: 1, spring: 2, egg: 3 };
  for (const p of HOT_POOLS) {
    const at = pos.length / 3;
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= sides; i++) { const a = (i / sides) * Math.PI * 2, q = (j / rings) * (p.r + 0.35); pos.push(p.x + Math.sin(a) * q, WATER, p.z + Math.cos(a) * q); pool.push(Math.sin(a) * q, Math.cos(a) * q, p.r, kinds[p.kind]); }
    for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) { const a = at + j * (sides + 1) + i, b = a + 1, c = a + sides + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('aPool', new THREE.Float32BufferAttribute(pool, 4));
  geo.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: fine ? 0.07 : 0.16, metalness: 0, envMapIntensity: 0.55 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = volcanoLight.time;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPool; varying vec4 vPool;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPool = aPool;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vPool; uniform float uTime; vec2 vmLean;
        ${VM_NOISE}
        float vmSkin(vec2 p) { return vmNoise(p * 1.3 + vec2(uTime * 0.16, uTime * 0.09)) * 0.6 + vmNoise(p * 3.1 - vec2(uTime * 0.21, uTime * 0.13)) * 0.4; }`)
      .replace('#include <map_fragment>', `
        {
          vec2 p = vPool.xy; float r = vPool.z, kind = floor(vPool.w + 0.5), l = length(p), h = vmSkin(p), e = 0.10;
          vmLean = vec2(vmSkin(p + vec2(e, 0.0)) - h, vmSkin(p + vec2(0.0, e)) - h);
          vec2 way = p / max(l, 0.01) * r;
          float t = l / r + (vmNoise(way * 1.1 + 9.0) - 0.5) * 0.17 * smoothstep(0.30, 0.95, l / r) + (vmNoise(p * 2.1) - 0.5) * 0.05;
          vec3 deep = kind < 0.5 ? vec3(0.004, 0.040, 0.165) : kind < 1.5 ? vec3(0.070, 0.330, 0.390) : kind < 2.5 ? vec3(0.006, 0.150, 0.150) : vec3(0.010, 0.110, 0.260);
          vec3 mid = kind < 0.5 ? vec3(0.010, 0.215, 0.390) : kind < 1.5 ? vec3(0.160, 0.500, 0.500) : kind < 2.5 ? vec3(0.030, 0.360, 0.270) : vec3(0.030, 0.330, 0.460);
          vec3 c = mix(deep, mid, smoothstep(0.16, 0.56, t));
          c = mix(c, vec3(0.090, 0.480, 0.390), smoothstep(0.52, 0.72, t) * (kind == 1.0 ? 0.35 : 1.0));
          c = mix(c, vec3(0.230, 0.440, 0.120), smoothstep(0.70, 0.82, t) * (kind == 1.0 ? 0.25 : 1.0));
          c = mix(c, vec3(0.620, 0.500, 0.080), smoothstep(0.82, 0.93, t));
          c = mix(c, vec3(0.600, 0.230, 0.035), smoothstep(0.95, 1.05, t));
          diffuseColor.rgb = c * ${fine ? '0.80' : '1.15'};
        }`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3(-vmLean.x * 0.55, 1.0, -vmLean.y * 0.55)), 0.0)).xyz);');
  };
  mat.customProgramCacheKey = () => `pv-volcano-springs-${fine ? 1 : 0}`;
  return { geo, mat };
}

export function createVolcanoLiquids(fine: boolean, phone: boolean): { group: THREE.Group; dispose(): void } {
  const group = new THREE.Group(), lava = new THREE.Mesh(lavaGeometry(fine, phone), lavaMaterial(fine)), hot = springs(fine), water = new THREE.Mesh(hot.geo, hot.mat);
  group.name = 'VolcanoLiquids';
  lava.name = 'VolcanoLava';
  water.name = 'VolcanoSprings';
  lava.receiveShadow = false;
  water.receiveShadow = true;
  water.renderOrder = 2;
  group.add(lava, water);
  return { group, dispose() { lava.geometry.dispose(); lava.material.dispose(); hot.geo.dispose(); hot.mat.dispose(); } };
}

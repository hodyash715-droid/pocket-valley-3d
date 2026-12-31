import * as THREE from 'three';
import { DECKS, LAKE, ROOT_FALLS, type Deck } from '../../data/tree';
import { gridLines } from '../isles/ground';
import { ball, limb, paint, ROPE, TAU } from '../dale/kit';
import type { Tone } from '../desert/structures';
import { V, type TownBuilder } from '../town/craft';
import { OAK } from '../town/surfaces';
import { groundAt, noise, seeded, waterAt, WATER } from './land';

/**
 * Rootwater: a clear turquoise lake between the roots, three falls that come out of knotholes in the long root and run
 * down its bark, lilies, bulrushes, and the boardwalks. White where the water lands; nothing of it hangs in the air.
 */

/** Seconds, for everything that runs. */
export const treeTime = { value: 0 };

const NOISE = /* glsl */ `
float rwHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float rwNoise(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(rwHash(i), rwHash(i + vec2(1.0, 0.0)), f.x), mix(rwHash(i + vec2(0.0, 1.0)), rwHash(i + vec2(1.0, 1.0)), f.x), f.y); }
`;

function lakeSkin(cell: number): THREE.BufferGeometry {
  const xs = gridLines(LAKE.x - LAKE.rx - 2, LAKE.x + LAKE.rx + 2, cell, 1.2, 0), zs = gridLines(LAKE.z - LAKE.rz - 2, LAKE.z + LAKE.rz + 2, cell, 1.2, 0), nx = xs.length, nz = zs.length;
  const deep = new Float32Array(nx * nz), own = new Int32Array(nx * nz).fill(-1), pos: number[] = [], depth: number[] = [], idx: number[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) deep[j * nx + i] = WATER - groundAt(xs[i], zs[j]);
  const at = (k: number): number => {
    if (own[k] < 0) { own[k] = pos.length / 3; pos.push(xs[k % nx], 0, zs[Math.floor(k / nx)]); depth.push(deep[k]); }
    return own[k];
  };
  for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    if (Math.max(deep[a], deep[b], deep[c], deep[d]) > -0.3) idx.push(at(a), at(c), at(b), at(b), at(c), at(d));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aDeep', new THREE.Float32BufferAttribute(depth, 1));
  g.setIndex(idx);
  return g;
}

/** Clear water that hardly moves: small ripples, rings where the falls land, a pale rim. */
function lakeMaterial(fine: boolean, feet: THREE.Vector3[]): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0, transparent: true, envMapIntensity: fine ? 0.13 : 0.22 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRunTime = treeTime;
    shader.uniforms.uFalls = { value: feet };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDeep; varying float vDeep; varying vec2 vLake;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDeep = aDeep; vLake = (modelMatrix * vec4(position, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vDeep; varying vec2 vLake; uniform float uRunTime; uniform vec3 uFalls[${feet.length}];\n${NOISE}
        float rwRipple(vec2 p, float t) { return rwNoise(p * 0.9 + vec2(t * 0.22, t * 0.13)) * 0.5 + rwNoise(p * 2.3 + vec2(-t * 0.30, t * 0.26) + 7.0) * 0.32 + rwNoise(p * 5.6 + vec2(t * 0.5, -t * 0.42) + 3.0) * 0.18; }
        vec3 rwSlope; float rwFoam;`)
      .replace('#include <map_fragment>', `
        {
          float t = uRunTime, e = 0.10, h = rwRipple(vLake, t), px = max(length(fwidth(vLake)), 1e-4), calm = 1.0 - 0.75 * smoothstep(0.05, 0.40, px);
          vec2 s = vec2(rwRipple(vLake + vec2(e, 0.0), t) - h, rwRipple(vLake + vec2(0.0, e), t) - h) / e * 0.16 * calm;
          rwFoam = 0.0; float ring = 0.0;
          for (int i = 0; i < ${feet.length}; i++) {
            vec2 to = vLake - uFalls[i].xy, q = to / vec2(uFalls[i].z * 0.62, 1.0); q.x = sign(q.x) * max(0.0, abs(q.x) - 0.75) * uFalls[i].z * 0.62; float d = length(q), k = exp(-d * 0.30), w = sin(d * 4.4 - t * 3.4 + rwNoise(vLake * 0.7) * 2.0);
            s += normalize(to + 1e-3) * cos(d * 4.4 - t * 3.4) * 0.16 * k * calm; ring = max(ring, k * smoothstep(0.80, 1.0, w) * 0.42);
            rwFoam = max(rwFoam, smoothstep(1.9, 0.3, d + (rwNoise(vLake * 2.6 + vec2(0.0, -t * 0.9)) - 0.5) * 1.8));
          }
          float shore = 1.0 - smoothstep(0.02, 0.16, vDeep + (h - 0.5) * 0.22 + 0.02 * sin(t * 0.8 + vLake.x * 0.6));
          rwFoam = clamp(max(max(rwFoam, ring), shore * 0.34), 0.0, 1.0);
          rwSlope = vec3(s.x, 0.0, s.y);
          float down = vDeep + (h - 0.5) * 0.25; vec3 c = mix(mix(vec3(0.085, 0.290, 0.225), vec3(0.008, 0.125, 0.112), smoothstep(0.05, 0.95, down)), vec3(0.002, 0.058, 0.062), smoothstep(0.7, 2.1, down)) * ${fine ? '1.0' : '1.5'};
          c *= 0.90 + 0.22 * smoothstep(0.45, 0.75, h);
          diffuseColor.rgb = mix(c, vec3(0.82, 0.90, 0.90), rwFoam);
          diffuseColor.a = smoothstep(-0.05, 0.05, vDeep) * max(mix(0.38, 0.96, smoothstep(0.05, 1.15, vDeep)), rwFoam);
        }`)
      // it gives the sky back greener than it is, but the sun as it is
      .replace('#include <opaque_fragment>', `outgoingLight *= mix(mix(vec3(0.34, 1.0, 0.72), vec3(1.0, 0.96, 0.84), smoothstep(0.5, 1.6, outgoingLight.g)), vec3(1.0), rwFoam);${fine ? '' : ' outgoingLight = min(outgoingLight, vec3(1.05, 1.0, 0.88));'}\n#include <opaque_fragment>`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(${fine ? '0.07' : '0.24'}, 0.75, rwFoam);`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3(-rwSlope.x, 1.0, -rwSlope.z)), 0.0)).xyz);');
  };
  mat.customProgramCacheKey = () => `pv-tree-lake-${fine ? 1 : 0}-4`;
  return mat;
}

export interface Spring { x: number; y: number; z: number; w: number; /** Where it lands. */ foot: number }

/** One fall: out of its knothole and down over the bark. uv.x = across in metres, uv.y = metres fallen. */
function fallSkin(s: Spring, side: (x: number, y: number) => number, fine: boolean): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], own: number[] = [], idx: number[] = [], cols = fine ? 22 : 8, rows = fine ? 46 : 14, drop = s.y - WATER + 0.15;
  let foot = -1e9;
  for (let i = 0; i <= cols; i++) {
    const u = i / cols - 0.5, lip = side(s.x, s.y) + 0.25; let z0 = lip;
    for (let j = 0; j <= rows; j++) {
      const k = j / rows, broad = 0.74 + 0.26 * k + 0.05 * Math.sin(k * 9 + s.x), x = s.x + u * s.w * broad, y = s.y + 0.10 * (1 - k) - drop * k - 0.18 * (4 * u * u) * (1 - k);
      const free = lip + 0.15 + 0.95 * Math.sqrt(k), bark = side(x, y) + 0.14 + 0.10 * noise(u * 9 + 3, k * 8);
      // water leaves the bark easily and comes back to it slowly
      z0 = Math.max(j ? z0 - 0.04 : free, free, bark);
      pos.push(x, y, z0 - 0.35 * (4 * u * u) * (1 - k) * 0.4);
      uv.push(u * s.w, drop * k);
      own.push(u * 2, k, s.x % 7);
      if (j === rows) foot = Math.max(foot, z0);
    }
  }
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const a = i * (rows + 1) + j, b = a + 1, c = a + rows + 1, d = c + 1; idx.push(a, b, c, c, b, d); }
  s.foot = foot;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aOwn', new THREE.Float32BufferAttribute(own, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function fallMaterial(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0, transparent: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRunTime = treeTime;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aOwn; varying vec3 vOwn; varying vec2 vRun;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = aOwn; vRun = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOwn; varying vec2 vRun; uniform float uRunTime;\n${NOISE}`)
      .replace('#include <map_fragment>', `
        {
          float down = max(0.0, vRun.y);
          // it speeds up as it falls: the pattern is laid out in time, not in metres
          float t = (sqrt(1.0 + down * 2.0) - 1.0) * 1.15 - uRunTime * 1.45, x = vRun.x + vOwn.z * 9.0;
          float thread = rwNoise(vec2(x * 3.2, t * 0.60)) * 0.55 + rwNoise(vec2(x * 8.5 + 3.0, t * 1.6)) * 0.45, veil = rwNoise(vec2(x * 1.5 + 5.0, t * 0.30 + 2.0));
          float white = smoothstep(0.0, 1.4, down), k = smoothstep(0.24, 0.72, thread * 0.72 + veil * 0.36), foot = smoothstep(0.86, 1.0, vOwn.y);
          k = smoothstep(0.10, 0.90, k); vec3 c = mix(vec3(0.040, 0.235, 0.240), vec3(0.55, 0.70, 0.69), mix(0.06 + 0.34 * k, 0.05 + 0.80 * k, white));
          float edge = 1.0 - smoothstep(0.52, 0.98, abs(vOwn.x) + (thread - 0.5) * 0.55 + (veil - 0.5) * 0.25);
          diffuseColor.rgb = mix(c, vec3(0.70, 0.80, 0.78), foot * 0.6);
          diffuseColor.a = edge * mix(0.88, 0.50 + 0.48 * k, white * (1.0 - foot * 0.7));
        }`)
      // running water keeps a little of the light of the night sky
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(0.020, 0.028, 0.034);')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix * vec4(normalize(vec3(0.10, 0.62, 0.75)), 0.0)).xyz);\nvec3 nonPerturbedNormal = normal;');
  };
  mat.customProgramCacheKey = () => `pv-tree-falls-${fine ? 1 : 0}-2`;
  return mat;
}

/**
 * How far to the south the bark of the root reaches at (x, y), asked thousands of times: only the few triangles in the
 * strip behind each fall are looked at (a ray through the whole root took half of the time the foot needs to be built).
 */
function rootFace(root: THREE.Mesh): (x: number, y: number) => number {
  const pos = root.geometry.attributes.position, idx = root.geometry.index!, strips = ROOT_FALLS.map(([x, , w]) => ({ x0: x - w * 0.6, x1: x + w * 0.6, tris: [] as number[] }));
  for (let k = 0; k < idx.count; k += 3) {
    const a = idx.getX(k), b = idx.getX(k + 1), c = idx.getX(k + 2), ax = pos.getX(a), ay = pos.getY(a), bx = pos.getX(b), by = pos.getY(b), cx = pos.getX(c), cy = pos.getY(c), area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (area <= 1e-9 || pos.getZ(a) > LAKE.z) continue; // it looks away
    for (const s of strips) if (Math.max(ax, bx, cx) >= s.x0 && Math.min(ax, bx, cx) <= s.x1) s.tris.push(ax, ay, pos.getZ(a), bx, by, pos.getZ(b), cx, cy, pos.getZ(c), area);
  }
  return (x, y) => {
    let best = -1e9;
    const t = strips.find((s) => x >= s.x0 && x <= s.x1)?.tris ?? [];
    for (let k = 0; k < t.length; k += 10) {
      const u = ((x - t[k]) * (t[k + 7] - t[k + 1]) - (y - t[k + 1]) * (t[k + 6] - t[k])) / t[k + 9], v = ((t[k + 3] - t[k]) * (y - t[k + 1]) - (t[k + 4] - t[k + 1]) * (x - t[k])) / t[k + 9];
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001) best = Math.max(best, t[k + 2] + (t[k + 5] - t[k + 2]) * u + (t[k + 8] - t[k + 2]) * v);
    }
    return best;
  };
}

export interface TreeWater { group: THREE.Group; /** Where the falls come out of the root: for the knotholes. */ springs: Spring[]; dispose(): void }

/** `root`: the long root the falls run down. */
export function createTreeWater(root: THREE.Mesh, fine: boolean, phone: boolean): TreeWater {
  const group = new THREE.Group(), side = rootFace(root);
  group.name = 'TreeWater';
  const springs = ROOT_FALLS.map(([x, , w, h]): Spring => ({ x, y: h, z: side(x, h), w, foot: 0 })), sheets = springs.map((s) => fallSkin(s, side, fine)), sheetMat = fallMaterial(fine);
  for (const g of sheets) {
    const m = new THREE.Mesh(g, sheetMat);
    m.name = 'RootFall';
    m.receiveShadow = true;
    m.renderOrder = 3;
    group.add(m);
  }
  const geo = lakeSkin(fine ? 0.7 : phone ? 1.9 : 1.3), mat = lakeMaterial(fine, springs.map((s) => new THREE.Vector3(s.x, s.foot, s.w)));
  const lake = new THREE.Mesh(geo, mat);
  lake.name = 'Rootwater';
  lake.position.y = WATER;
  lake.receiveShadow = true;
  lake.renderOrder = 2;
  group.add(lake);
  return { group, springs, dispose() { for (const g of sheets) g.dispose(); geo.dispose(); mat.dispose(); sheetMat.dispose(); } };
}

// ------------------------------------------------------------------------------------------------
// What stands and lies in it (made with the town's tools)
// ------------------------------------------------------------------------------------------------

const honey = (k: number): { layer: number; metres: number; tint: Tone; weather: number } => ({ layer: OAK, metres: 1.8, tint: [1.55 * k, 1.12 * k, 0.70 * k], weather: 0.12 });
/** The hole in the bark a fall comes out of: a swollen rim, dark inside, moss and ferns hanging from it. Looks to +z. */
export function knothole(b: TownBuilder, w: number): void {
  const n = b.fine ? 26 : 9, rx = w * 0.60, ry = Math.min(1.3, w * 0.42), r = 0.26 + w * 0.05, rim = (a: number, q: number, z: number): THREE.Vector3 => V(Math.sin(a) * rx * q, 0.35 + Math.cos(a) * ry * q, z);
  b.wear(paint([0.030, 0.018, 0.010], 0.95));
  for (let i = 0; i < n; i++) { const a = -(i / n) * TAU, c = -((i + 1) / n) * TAU; b.vertex(V(0, 0.35, 0.10), V(0, 0, 1), 0, 0); b.vertex(rim(a, 1, 0.16), V(0, 0, 1), 0, 0); b.vertex(rim(c, 1, 0.16), V(0, 0, 1), 0, 0); }
  b.wear(honey(0.9)); limb(b, Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU, p = rim(a, 1.08 + 0.05 * Math.sin(a * 3 + w), 0.12); return [p.x, p.y, p.z, r * (1 + 0.22 * Math.sin(a * 5 + w * 3))] as [number, number, number, number]; }), 9, 1);
  const g: Tone = b.fine ? [0.085, 0.175, 0.030] : [0.20, 0.38, 0.09];
  for (let i = 0; i < (b.fine ? 230 : 34); i++) {
    const a = b.rnd() * TAU, low = Math.abs(Math.sin(a)) > 0.6 || Math.cos(a) > 0, p = rim(a, 1.05 + b.rnd() * 0.42, 0.20 + b.rnd() * 0.28), k = 0.7 + b.rnd() * 0.8;
    if (low) b.leaf(p.add(V(0, -b.rnd() * 0.5 * Math.abs(Math.sin(a)), 0)), V(Math.sin(a) * 0.6, 0.4 + Math.cos(a) * 0.5, 0.8).normalize(), (b.fine ? 0.17 : 0.42) * (0.7 + b.rnd() * 0.7), [g[0] * k, g[1] * k, g[2] * k], Math.PI + (b.rnd() - 0.5));
  }
}

const PETAL: readonly Tone[] = [[0.72, 0.24, 0.36], [0.80, 0.74, 0.66], [0.74, 0.40, 0.46]];
/** Leaves of a water lily lying on the water (y = 0), some with a flower. */
export function lilies(b: TownBuilder, spread: number, count: number): void {
  const r = b.rnd, lie: [number, number, number][] = [];
  for (let k = 0, tries = 0; k < count && tries < 200; tries++) {
    const q = 0.24 + r() * 0.34, a = r() * TAU, d = Math.sqrt(r()) * spread, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (lie.some(([p, o, s]) => Math.hypot(p - x, o - z) < (s + q) * 0.92)) continue;
    lie.push([x, z, q]); k++;
    const n = b.fine ? 26 : 9, cut = 0.30, turn = r() * TAU, g = 0.75 + r() * 0.55, y = 0.010 + r() * 0.012, tip = (r() - 0.5) * 0.03, at = (i: number, s: number): THREE.Vector3 => { const e = turn + cut / 2 + (i / n) * (TAU - cut), c = Math.sin(e), f = Math.cos(e); return V(x + c * q * s, y + (s > 0.9 ? 0.012 + 0.010 * Math.sin(e * 4 + turn) : 0) + tip * c, z + f * q * s); };
    const c: Tone = b.fine ? [0.080 * g, 0.215 * g, 0.045 * g] : [0.17 * g, 0.42 * g, 0.12 * g];
    // pale veins from the stalk outwards, a reddish rim
    const rings = b.fine ? [0.04, 0.35, 0.72, 0.93, 1] : [0.04, 1], tone = (i: number, s: number): Tone => { const e = (i % 2 ? 0.88 : 1.10 + 0.25 * (1 - s)) * (0.85 + 0.2 * s), rim = b.fine && s > 0.98 ? 1 : 0; return [c[0] * e + 0.09 * rim, c[1] * e * (1 - 0.35 * rim), c[2] * e]; };
    for (let i = 0; i < n; i++) for (let g1 = 0; g1 + 1 < rings.length; g1++) {
      const s = rings[g1], o = rings[g1 + 1];
      for (const [j, q1] of [[i, s], [i, o], [i + 1, o], [i, s], [i + 1, o], [i + 1, s]] as const) { const p = at(j, q1); b.softVertex(p, V((p.x - x) * 0.25, 1, (p.z - z) * 0.25).normalize(), 0, 0, tone(j, q1), 0, 0, 0, 0); }
    }
  }
  const up = (x: number, z: number, s: number, c: Tone): void => {
    for (const [ring, m, lean, size] of [[0, 9, 0.95, 1.0], [1, 8, 0.62, 0.86], [2, 6, 0.30, 0.66]] as const) for (let i = 0; i < (b.fine ? m : ring === 1 ? 0 : 6); i++) {
      const a = (i / (b.fine ? m : 6)) * TAU + ring * 0.4, out = V(Math.sin(a), 0, Math.cos(a)), e = V(out.z, 0, -out.x), root = V(x, 0.05 + ring * 0.02, z), tipAt = root.clone().addScaledVector(out, s * size * Math.sin(lean)).add(V(0, s * size * Math.cos(lean) + 0.02, 0)), belly = root.clone().lerp(tipAt, 0.55).add(V(0, -0.10 * s * lean, 0)).addScaledVector(out, 0.06 * s), n = V(-out.x * 0.4, 0.8, -out.z * 0.4).normalize(), k = 0.85 + ring * 0.12;
      const l = belly.clone().addScaledVector(e, 0.20 * s * size), q = belly.clone().addScaledVector(e, -0.20 * s * size), base: Tone = [c[0] * k, c[1] * k, c[2] * k], hot: Tone = [c[0] * 1.25, c[1] * 1.45, c[2] * 1.35];
      for (const [p, t] of [[root, base], [l, base], [tipAt, hot], [root, base], [tipAt, hot], [q, base]] as const) b.softVertex(p, n, 0, 0, t, 0, 0, 0, 1);
    }
    b.wear(paint([0.78, 0.50, 0.06], 0.7)); ball(b, x, 0.10, z, 0.045 * (s / 0.24), 8);
  };
  for (let k = 0; k < Math.max(1, Math.round(count / 4)); k++) { const p = lie[(k * 3) % lie.length]; if (p) up(p[0] + p[2] * 0.4, p[1], 0.20 + r() * 0.09, PETAL[Math.floor(r() * 3)]); }
}

/** Bulrushes: long leaves, and brown heads on some of the stalks. */
export function bulrush(b: TownBuilder, s: number): void {
  const r = b.rnd, n = b.fine ? 22 : 9;
  for (let k = 0; k < n; k++) {
    const a = r() * TAU, q = Math.sqrt(r()) * 0.34, root = V(Math.sin(a) * q, -0.25, Math.cos(a) * q), h = s * (0.65 + r() * 0.55), lean = V((r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7), g = (b.fine ? 0.8 : 1.9) * (0.7 + r() * 0.6), face = r() * TAU, w = (b.fine ? 0.026 : 0.055), e = V(Math.cos(face) * w, 0, Math.sin(face) * w), ph = r() * 6, seg = b.fine ? 4 : 2;
    const at = (t: number): THREE.Vector3 => root.clone().add(V(0, h * t * (1 - 0.10 * t * t), 0)).addScaledVector(lean, t * t * s * 0.32);
    for (let i = 0; i < seg; i++) {
      const t = i / seg, u = (i + 1) / seg, p = at(t), o = at(u), w0 = 1 - t ** 2 * 0.95, w1 = 1 - u ** 2 * 0.98, c0: Tone = [(0.070 + 0.09 * t) * g, (0.155 + 0.13 * t) * g, 0.040 * g], c1: Tone = [(0.070 + 0.09 * u) * g, (0.155 + 0.13 * u) * g, 0.040 * g], nn = V(-Math.sin(face), 0.5, Math.cos(face)).normalize();
      for (const [v, c] of [[p.clone().addScaledVector(e, -w0), c0], [p.clone().addScaledVector(e, w0), c0], [o.clone().addScaledVector(e, w1), c1], [p.clone().addScaledVector(e, -w0), c0], [o.clone().addScaledVector(e, w1), c1], [o.clone().addScaledVector(e, -w1), c1]] as const) b.softVertex(v, nn, 0, 0, c, 0.03 * t, 0, ph, 1);
    }
  }
  for (let k = 0; k < (b.fine ? 4 : 2); k++) {
    const a = k * 2.4 + 1, x = Math.sin(a) * 0.16, z = Math.cos(a) * 0.16, h = s * (0.86 + r() * 0.26), dx = (r() - 0.5) * 0.24;
    b.wear(paint(b.fine ? [0.13, 0.20, 0.05] : [0.30, 0.42, 0.13], 0.8)).pole(V(x, -0.25, z), V(x + dx, h, z), 0.014, 0.010, 5, false); b.wear(paint([0.200, 0.098, 0.040], 0.95)); b.moved(x + dx, h, z, 0, () => b.lathe(0, 0, [[0.012, -0.02], [0.046, 0.02], [0.050, 0.14], [0.044, 0.25], [0.012, 0.29]], 9)); b.wear(paint([0.36, 0.27, 0.12], 0.8)).pole(V(x + dx, h + 0.28, z), V(x + dx, h + 0.42, z), 0.008, 0.003, 4, false);
  }
}

/** A boardwalk along x, its planks level with the ground (y = 0): beams, posts with acorn cups on top, two ropes. */
export function boardwalk(b: TownBuilder, long: number, wide: number, deep: number): void {
  const n = Math.round(long / (b.fine ? 0.27 : 0.9)), step = long / n, half = wide / 2;
  for (let i = 0; i < n; i++) {
    const k = 0.82 + b.rnd() * 0.40, over = (b.rnd() - 0.5) * 0.14; b.wear(honey(k)).within(new THREE.Matrix4().makeRotationY((b.rnd() - 0.5) * 0.018).setPosition(-long / 2 + (i + 0.5) * step, -0.028 - b.rnd() * 0.005, over * 0.4), () => b.box(0, 0, 0, step - (b.fine ? 0.022 : 0.05), 0.056, wide + 0.16 + over));
    if (b.fine && i % 2 === 0) { b.wear(paint([0.10, 0.075, 0.055], 0.5)); for (const s of [-1, 1]) for (const e of [-0.06, 0.06]) b.box(-long / 2 + (i + 0.5) * step + e, 0.0015, s * (half - 0.32), 0.022, 0.006, 0.022, 'y'); }
  }
  b.wear(honey(0.62)); for (const s of [-1, 0, 1]) b.box(0, -0.17, s * (half - 0.30), long, 0.22, 0.16);
  const m = Math.max(2, Math.round(long / 2.1)), at = (i: number): number => -long / 2 + 0.12 + (i * (long - 0.24)) / m;
  for (const s of [-1, 1]) {
    const lean = Array.from({ length: m + 1 }, () => [(b.rnd() - 0.5) * 0.07, 0.98 + b.rnd() * 0.10] as const), z = s * (half + 0.09);
    for (let i = 0; i <= m; i++) {
      const [dx, top] = lean[i]; b.wear(honey(0.78)).pole(V(at(i), -deep, z), V(at(i) + dx, top, z), 0.092, 0.078, 9);
      // an acorn cup keeps the rain out of the end grain
      b.wear(paint([0.215, 0.125, 0.052], 0.9)); b.moved(at(i) + dx, top, z, 0, () => b.lathe(0, 0, [[0.09, -0.05], [0.135, -0.02], [0.128, 0.05], [0.085, 0.105], [0.022, 0.125], [0.016, 0.19], [0.001, 0.20]], 12));
      if (b.fine) { b.wear(ROPE); for (const y of [0.80, 0.42]) limb(b, Array.from({ length: 13 }, (_, q) => { const a = (q / 12) * TAU * 2; return [at(i) + dx * y + Math.sin(a) * 0.10, y - 0.03 + q * 0.005, z + Math.cos(a) * 0.10, 0.017] as [number, number, number, number]; }), 5, 1); }
    }
    b.wear(ROPE);
    for (let i = 0; i < m; i++) for (const y of b.fine ? [0.80, 0.42] : [0.78]) { const sag = 0.09 + b.rnd() * 0.05, seg = b.fine ? 8 : 3; limb(b, Array.from({ length: seg + 1 }, (_, q) => { const t = q / seg; return [at(i + t) + lean[i][0] * (1 - t) * y + lean[i + 1][0] * t * y, y - sag * 4 * t * (1 - t), z, 0.024] as [number, number, number, number]; }), 6, 1); }
  }
}
export const decks = (): { x: number; z: number; turn: number; long: number; wide: number; deck: Deck }[] => DECKS.map((d) => ({ x: d.x, z: d.z, turn: d.along ? Math.PI / 2 : 0, long: d.along ? d.d : d.w, wide: d.along ? d.w : d.d, deck: d }));

/** Places for the lilies: in groups, away from the falls and the boardwalks. x, z, how wide, how many leaves. */
export function lilyBeds(count: number, springs: readonly Spring[], free: (x: number, z: number) => boolean): [number, number, number, number][] {
  const r = seeded(611), out: [number, number, number, number][] = [];
  for (let tries = 0; out.length < count && tries < 1500; tries++) {
    const x = LAKE.x + (r() * 2 - 1) * LAKE.rx, z = LAKE.z + (r() * 2 - 1) * LAKE.rz, q = 0.9 + r() * 1.3, w = waterAt(x, z);
    if (w > -q * 0.7 - 1.6 || w < -9 || !free(x, z) || springs.some((s) => Math.hypot(s.x - x, s.foot - z) < 6 + s.w) || out.some(([a, b, c]) => Math.hypot(a - x, b - z) < c + q + 0.8)) continue;
    out.push([x, z, q, 4 + Math.round(q * 4)]);
  }
  return out;
}

import * as THREE from 'three';
import { getSurfaceTextures, wetUniform } from '../../rendering/pbrSurfaces';
import { REALISTIC } from '../../rendering/quality';
import { townPhotosReady } from '../town/surfaces';
import { awayFromLand, smooth } from './land';
import { TRUNK } from '../../data/tree';
import { coreR } from './trunkShape';

/**
 * The bark of the First Tree: honey-coloured, all fibres, with moss where it lies level or near the ground. Every
 * vertex carries aBark: metres along the limb, metres round it, open sky (0..1), how much moss it likes (0..1).
 */

export const BARK_GLSL = /* glsl */ `
float bkHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float bkNoise(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(bkHash(i), bkHash(i + vec2(1.0, 0.0)), f.x), mix(bkHash(i + vec2(0.0, 1.0)), bkHash(i + vec2(1.0, 1.0)), f.x), f.y); }
/** Fibres: x = height, y = broad strands, z = slow change of tone. p = metres along, metres across. */
vec3 bkFibre(vec2 p, float near) {
  float bend = (bkNoise(p * vec2(0.085, 0.12) + 3.0) - 0.5) * 2.6 + (bkNoise(p * vec2(0.27, 0.34) + 9.0) - 0.5) * 0.6, a = p.y + bend, wide = fwidth(p.y);
  float s1 = bkNoise(vec2(p.x * 0.10, a * 1.15)), s2 = bkNoise(vec2(p.x * 0.24 + 5.0, a * 3.6)), s3 = bkNoise(vec2(p.x * 0.55 + 2.0, a * 10.5)), s4 = near > 0.0 ? bkNoise(vec2(p.x * 1.5, a * 31.0)) : 0.5;
  s3 = mix(s3, 0.5, smoothstep(0.035, 0.12, wide)); s2 = mix(s2, 0.5, smoothstep(0.12, 0.42, wide) * 0.8); // too fine to be seen from here
  float seam = smoothstep(0.0, 0.16, abs(s2 - 0.5)) * smoothstep(0.0, 0.07, abs(s1 - 0.52));
  return vec3(0.30 * s1 + 0.28 * s2 + 0.20 * s3 + 0.10 * mix(0.5, s4, near) + 0.24 * seam, s1 * 0.45 + s2 * 0.55, bkNoise(p * vec2(0.045, 0.14) + 17.0));
}
vec3 bkColour(vec3 f) {
  vec3 c = mix(vec3(0.150, 0.074, 0.026), vec3(0.440, 0.245, 0.082), smoothstep(0.30, 0.62, f.x));
  c = mix(c, vec3(0.690, 0.445, 0.180), smoothstep(0.56, 0.86, f.x * 0.75 + f.y * 0.35));
  return c * mix(vec3(0.80, 0.76, 0.74), vec3(1.10, 1.08, 1.02), f.z);
}
`;

const FINE = /* glsl */ `
uniform highp sampler2DArray uBarkCol; uniform float uBarkWet;
vec3 bkBend; float bkRough; float bkAo;
void bkPaint(inout vec3 albedo) {
  vec2 p = vBark.xy; float px = max(length(fwidth(p)), 1e-4), near = 1.0 - smoothstep(0.012, 0.05, px), mid = 1.0 - smoothstep(0.05, 0.35, px);
  vec3 f = bkFibre(p, near), N = normalize(vBarkN); float e = 0.035;
  float gx = (bkFibre(p + vec2(e * 3.0, 0.0), near).x - f.x) / (e * 3.0), gy = (bkFibre(p + vec2(0.0, e), near).x - f.x) / e;
  bkBend = vec3(gx, gy, 0.0) * 0.16 * mid;
  vec3 photo = texture(uBarkCol, vec3(p.yx / vec2(1.5, 2.6), 5.0)).rgb; float lum = dot(photo, vec3(0.33)) / 0.13;
  vec3 c = bkColour(f) * mix(1.0, clamp(0.62 + 0.38 * lum, 0.45, 1.35), 0.7 * mid);
  // moss: on what lies level, in the seams first
  float lump = bkNoise(vBarkAt.xz * 0.45 + vBarkAt.y * 0.3), small = bkNoise(vBarkAt.xz * 5.0 + vBarkAt.y * 4.0), grain = bkNoise(vBarkAt.xz * 34.0 + vBarkAt.y * 29.0);
  float moss = smoothstep(0.52, 0.80, vBark.w * 0.62 + N.y * 0.28 + (lump - 0.5) * 0.62 + (small - 0.5) * 0.30 + (0.5 - f.x) * 0.28);
  c = mix(c, mix(vec3(0.060, 0.105, 0.018), vec3(0.210, 0.270, 0.050), grain * 0.6 + small * 0.4), moss * 0.92);
  bkBend *= 1.0 - 0.6 * moss;
  bkAo = mix(0.42, 1.0, vBark.z) * mix(0.70, 1.0, smoothstep(0.30, 0.62, f.x)); bkRough = mix(0.82, 0.97, moss) * (1.0 - 0.35 * uBarkWet);
  albedo = c * (1.0 - 0.30 * uBarkWet);
}`;

const PLAIN = /* glsl */ `
{
  vec3 f = bkFibre(vBark.xy, 1.0 - smoothstep(0.010, 0.045, length(fwidth(vBark.xy)))), c = bkColour(f) * 1.22; float lump = bkNoise(vBarkAt.xz * 0.45 + vBarkAt.y * 0.3);
  c = mix(c, mix(vec3(0.16, 0.27, 0.06), vec3(0.30, 0.42, 0.10), f.x), smoothstep(0.50, 0.72, vBark.w * 0.62 + normalize(vBarkN).y * 0.28 + (lump - 0.5) * 0.62));
  diffuseColor.rgb = c * mix(0.5, 1.0, vBark.z);
}`;

export function createBarkMaterial(fine = REALISTIC && townPhotosReady(), side: THREE.Side = THREE.FrontSide): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, side });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aBark; varying vec4 vBark; varying vec3 vBarkN; varying vec3 vBarkAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBark = aBark; vBarkN = mat3(modelMatrix) * objectNormal; vBarkAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    const pars = `#include <common>\nvarying vec4 vBark; varying vec3 vBarkN; varying vec3 vBarkAt;\n${BARK_GLSL}`;
    if (!fine) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', pars).replace('#include <map_fragment>', PLAIN);
      return;
    }
    Object.assign(shader.uniforms, { uBarkCol: getSurfaceTextures().colour, uBarkWet: wetUniform });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `${pars}\n${FINE}`)
      .replace('#include <map_fragment>', 'bkPaint(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = bkRough;')
      .replace('#include <normal_fragment_maps>', `
        {
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 ux = dFdx(vBark.xy), uy = dFdy(vBark.xy); float det = ux.x * uy.y - ux.y * uy.x;
          vec3 T = (px * uy.y - py * ux.y) * sign(det), B = (py * ux.x - px * uy.x) * sign(det); T /= max(length(T), 1e-6); B /= max(length(B), 1e-6);
          normal = normalize(normal - T * bkBend.x - B * bkBend.y);
        }`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= bkAo; reflectedLight.indirectSpecular *= bkAo * bkAo; reflectedLight.directDiffuse *= mix(1.0, bkAo, 0.35);');
  };
  mat.customProgramCacheKey = () => (fine ? 'pv-tree-bark-1' : 'pv-tree-bark-plain-2');
  return mat;
}

/** A skin of bark over a grid of points, seen from the side of (rows x columns); rows run along the limb, columns round it. */
export function barkSkin(rows: THREE.Vector3[][], along: (i: number) => number, across: (i: number, j: number) => number, open: (p: THREE.Vector3) => number, moss: (p: THREE.Vector3) => number): THREE.BufferGeometry {
  const n = rows.length, m = rows[0].length, pos = new Float32Array(n * m * 3), bark = new Float32Array(n * m * 4), idx: number[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const p = rows[i][j], k = i * m + j;
    pos.set([p.x, p.y, p.z], k * 3);
    bark.set([along(i), across(i, j), open(p), moss(p)], k * 4);
    if (i + 1 < n && j + 1 < m) idx.push(k, k + m, k + 1, k + 1, k + m, k + m + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aBark', new THREE.BufferAttribute(bark, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** A root that lies on the ground: [x, z, half width, height of the back]. Strands run along it and slowly round it. */
export function rootSkin(line: readonly (readonly [number, number, number, number])[], fine: boolean, phone: boolean, seed: number): THREE.BufferGeometry {
  const raw = new THREE.CatmullRomCurve3(line.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), long = raw.getLength();
  // bends are drawn out over some metres, or the inner side of a thick root would fold up
  let path = Array.from({ length: 81 }, (_, i) => raw.getPoint(i / 80));
  for (let k = 0, rounds = Math.min(260, Math.round((110 * line[0][2] ** 2) / Math.max(20, long))); k < rounds; k++) path = path.map((p, i) => (i === 0 || i === 80 ? p : p.clone().multiplyScalar(2).add(path[i - 1]).add(path[i + 1]).multiplyScalar(0.25)));
  const curve = new THREE.CatmullRomCurve3(path);
  const step = fine ? 0.8 : phone ? 3.2 : 1.8, m = fine ? 44 : phone ? 10 : 18, dip = 0.30, last = line.length - 1;
  const width = (t: number, k: 2 | 3): number => { const q = t * last, i = Math.min(last - 1, Math.floor(q)), e = q - i, a = line[Math.max(0, i - 1)][k], b = line[i][k], c = line[i + 1][k], d = line[Math.min(last, i + 2)][k]; return Math.max(0.4 * Math.min(b, c), b + 0.5 * e * (c - a + e * (2 * a - 5 * b + 4 * c - d + e * (3 * (b - c) + d - a)))); }; // without a kink at the nodes
  // where the nodes lie by length, so that every width stays where the map has it
  const marks = raw.getLengths(last * 40), node = (s: number): number => { let i = 1; while (i < marks.length - 1 && marks[i] < s) i++; return (i - 1 + (s - marks[i - 1]) / Math.max(1e-6, marks[i] - marks[i - 1])) / (marks.length - 1); };
  const w0 = line[0][2] * 0.8, w1 = line[last][2], stops: number[] = [];
  for (let k = 0; k < 4; k++) stops.push(-w0 * Math.cos((k / 4) * 1.5708));
  const n = Math.max(3, Math.round(long / step));
  for (let i = 0; i <= n; i++) stops.push((i / n) * long);
  for (let k = 1; k <= 5; k++) stops.push(long + w1 * 1.6 * Math.sin((k / 5) * 1.5708));
  const rows: THREE.Vector3[][] = []; let girth = 0;
  for (const s of stops) {
    const t = node(Math.min(long, Math.max(0, s))), p = curve.getPoint(t), d = curve.getTangent(t), over = s < 0 ? -s / w0 : s > long ? (s - long) / (w1 * 1.6) : 0, cap = Math.sqrt(Math.max(0.0004, 1 - over * over));
    p.addScaledVector(d, s < 0 ? s : Math.max(0, s - long));
    // how sharply it bends here: on the inner side no point may lie beyond the middle of the bend
    const dt = 0.03, d0 = curve.getTangent(Math.max(0, t - dt)), d1 = curve.getTangent(Math.min(1, t + dt)), bend = (d0.x * d1.z - d0.z * d1.x) / Math.max(0.1, (Math.min(1, t + dt) - Math.max(0, t - dt)) * long), room = 0.62 / Math.max(1e-4, Math.abs(bend));
    const w = width(t, 2) * cap, h = width(t, 3) * cap, row: THREE.Vector3[] = [];
    for (let j = 0; j <= m; j++) {
      const a = -dip + (j / m) * (Math.PI + 2 * dip), twist = s * 0.055 + seed * 1.7;
      const strand = 1 + 0.055 * Math.sin(a * 5 + twist * 2.0) + 0.040 * Math.sin(a * 9 - twist * 3.1 + 1) + (fine ? 0.022 * Math.sin(a * 17 + twist * 5 + 2) : 0) + 0.05 * Math.sin(s * 0.21 + seed);
      const foot = 1 + 0.13 * Math.exp(-Math.max(0, Math.sin(a)) * 5), q0 = Math.cos(a) * w * strand * foot, q = q0 * bend > 0 && Math.abs(q0) > room * 0.6 ? Math.sign(q0) * room * (0.6 + 0.4 * (1 - Math.exp(-(Math.abs(q0) / room - 0.6) / 0.4))) : q0;
      // where people walk close by it is narrower
      let q1 = q, f = 1; const dry = (k: number): boolean => awayFromLand(p.x - d.z * q * k, p.z + d.x * q * k) >= 1.4;
      while (f > 0.05 && !dry(f)) f -= 0.05;
      if (f < 1 && f > 0.05) { let hi = f + 0.05; for (let i = 0; i < 7; i++) { const mid = (f + hi) / 2; if (dry(mid)) f = mid; else hi = mid; } q1 = q * f; }
      const x = p.x - d.z * q1, z = p.z + d.x * q1;
      let y = Math.max(-2.8, Math.sin(a) * h * strand);
      // and where that is not enough it lies under the ground
      const free = smooth(0.05, 0.95, awayFromLand(x, z));
      if (y > -0.4) y = -0.4 + (y + 0.4) * free;
      const v = new THREE.Vector3(x, y, z);
      if (j) girth += v.distanceTo(row[j - 1]) / stops.length;
      row.push(v);
    }
    rows.push(row);
  }
  // one stands close to them: on the thick ones the pattern is drawn closer than on the trunk
  const close = 1 + 0.75 * smooth(4, 6, line[0][2]);
  /** 0 where it touches the trunk .. 1 a step away from it. */
  const apart = (p: THREE.Vector3): number => { const dx = p.x - TRUNK.x, dz = p.z - TRUNK.z, r = Math.hypot(dx, dz); return r > 46 ? 1 : smooth(-0.2, 2.2, r - coreR(Math.atan2(dx, dz), p.y)); };
  return barkSkin(rows, (i) => stops[i] * close + seed * 31, (_, j) => (j / m - 0.5) * girth * close, // strands run together where a root gets thin
     (p) => (0.42 + 0.58 * smooth(-0.2, 1.5, p.y)) * (0.45 + 0.55 * apart(p)), (p) => 0.40 + 0.45 * smooth(2.4, 0, p.y));
}

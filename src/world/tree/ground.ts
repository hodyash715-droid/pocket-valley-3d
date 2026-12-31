import * as THREE from 'three';
import { ACORN_HOUSES, DOOR_HOME, GREAT_MAP, HAT_STAND, HOLLOW_CACTI, NUT_HEAPS, ROOTS, TREE_BENCHES, TREE_LAMPS, isInCrown } from '../../data/tree';
import { getSurfaceTextures } from '../../rendering/pbrSurfaces';
import { REALISTIC } from '../../rendering/quality';
import { gridLines } from '../isles/ground';
import { townPhotosReady } from '../town/surfaces';
import { rootSkin } from './bark';
import { awayFromLand, bankAt, EARTH, FALLEN, groundAt, LAND, PATH, rootAt, ROUND, sandAt, trunkAt, WATER, X, Z } from './land';
import { warmBark } from './trunkBark';

/**
 * The ground at the foot of the First Tree in one piece: fresh meadow, trodden earth with flat stepping stones, the
 * warm sand of the hollow, the wet rim and the bed of Rootwater, and soft hills to the horizon. The roots lie on it as
 * limbs of their own (see bark.ts). Computers with the realistic picture get photographed grain and relief.
 */

const f = (n: number): string => n.toFixed(3);

const COMMON = /* glsl */ `
varying vec3 vTree; varying vec3 vTreeN; varying vec4 vLay; // near a root, open sky, sand, metres from the water
float trHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float trNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(trHash(i), trHash(i + vec2(1.0, 0.0)), f.x), mix(trHash(i + vec2(0.0, 1.0)), trHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float trBox(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float trPathX(float z) { float s = z - ${f(Z)}; return ${f(X)} + (0.8 * sin(s * 0.15) + 0.3 * sin(s * 0.07 + 1.0)) * smoothstep(8.0, 12.0, s) * (1.0 - smoothstep(18.0, 22.0, s)); }
/** Metres from trodden earth, below zero on it. */
float trEarth(vec2 w) {
  float r = length(w - vec2(${f(ROUND.x)}, ${f(ROUND.z)})) - ${f(ROUND.r)};
  ${EARTH.map(([x, z, w, d]) => `r = min(r, trBox(w, vec2(${f(x)}, ${f(z)}), vec2(${f(w)}, ${f(d)})));`).join('\n  ')}
  float s = w.y - ${f(Z)};
  return min(r, max(abs(w.x - trPathX(w.y)) - ${f(PATH.half)}, max(s - ${f(PATH.to - Z)}, ${f(PATH.from - Z)} - s)));
}
/** Flat stones to step on: x = metres inside the rim (below zero: beside it), y = the lot of the stone, zw = towards its middle. */
vec4 trStones(vec2 w) {
  vec2 q = w / vec2(1.34, 1.08), i = floor(q); vec4 best = vec4(-9.0, 0.0, 0.0, 0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = i + vec2(float(x), float(y)); float lot = trHash(g + 3.0); if (lot < 0.30) continue;
    vec2 c = (g + 0.5 + (vec2(trHash(g + 11.0), trHash(g + 29.0)) - 0.5) * 0.46) * vec2(1.34, 1.08), p = w - c; float a = (trHash(g + 47.0) - 0.5) * 1.3;
    p = vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
    float size = 0.25 + 0.27 * trHash(g + 61.0), t = atan(p.y, p.x), r = size * (1.0 + 0.07 * sin(t * 3.0 + lot * 40.0) + 0.04 * sin(t * 5.0 + lot * 90.0)), d = r - length(p * vec2(0.84, 1.12));
    if (d > best.x) best = vec4(d, lot, w - c);
  }
  return best;
}
/** Pebbles: x = how far from the gap between two, y = the lot, z = how far from the middle. */
vec3 trPebbles(vec2 p) {
  vec2 i = floor(p), f = fract(p); float a = 8.0, b = 8.0, lot = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = vec2(trHash(i + g), trHash(i + g + 71.0)), r = g + o * 0.86 - f; float d = dot(r, r); if (d < a) { b = a; a = d; lot = trHash(i + g + 13.0); } else if (d < b) b = d; }
  return vec3(sqrt(b) - sqrt(a), lot, sqrt(a));
}
/** Daisies and clover far too small to be made: colour, and how much of one there is here. */
vec4 trBloom(vec2 w, float px) {
  vec2 q = w * 2.1, i = floor(q), o = vec2(trHash(i + 7.0), trHash(i + 77.0)) * 0.7 + 0.15; float lot = trHash(i + 31.0), here = smoothstep(0.50, 0.66, trNoise(w * 0.16 + 50.0));
  float r = length(q - i - o) / 2.1, on = step(0.62, lot) * here * (1.0 - smoothstep(0.018, 0.030 + px, r)) * smoothstep(0.012, 0.030, px);
  vec3 c = lot > 0.92 ? vec3(0.80, 0.30, 0.42) : lot > 0.80 ? vec3(0.86, 0.66, 0.10) : vec3(0.86, 0.86, 0.78);
  return vec4(c, on * 0.8 * (1.0 - smoothstep(0.05, 0.16, px)));
}
vec3 trWoods(vec2 w) { float a = trNoise(w * 0.10), b = trNoise(w * 0.27 + 8.0); return mix(vec3(0.100, 0.165, 0.040), vec3(0.260, 0.310, 0.075), a * 0.5 + b * 0.5); }
`;

const PLAIN_GROUND = /* glsl */ `
{
  vec2 w = vTree.xz;
  float broad = trNoise(w * 0.07), mid = trNoise(w * 0.6 + 3.0), fine = trNoise(w * 2.6), px = max(length(fwidth(w)), 1e-4), out1 = length(w - vec2(${f(X)}, ${f(Z)}));
  vec3 c = mix(vec3(0.150, 0.290, 0.045), vec3(0.300, 0.420, 0.070), broad * 0.55 + fine * 0.30 + mid * 0.15);
  c = mix(c, trWoods(w) * 1.5, smoothstep(105.0, 170.0, out1) * 0.85);
  vec4 bl = trBloom(w, px); c = mix(c, bl.rgb, bl.a);
  float sand = smoothstep(0.32, 0.62, vLay.z + (fine - 0.5) * 0.20 + (mid - 0.5) * 0.20);
  c = mix(c, mix(vec3(0.700, 0.410, 0.130), vec3(0.860, 0.570, 0.215), broad * 0.4 + fine * 0.3 + 0.3 * sin(w.x * 0.6 + w.y * 2.4 + mid * 4.0) * 0.5 + 0.15), sand);
  c = mix(c, vec3(0.30, 0.22, 0.11), smoothstep(0.1, 0.9, vLay.x + (mid - 0.5) * 0.5) * 0.6 * (1.0 - 0.6 * sand));
  float earth = trEarth(w), path = 1.0 - smoothstep(-0.35, 0.40, earth + (mid - 0.5) * 1.1);
  c = mix(c, mix(vec3(0.440, 0.260, 0.115), vec3(0.560, 0.355, 0.170), broad * 0.5 + fine * 0.5), path * (1.0 - 0.5 * sand));
  vec4 st = trStones(w); float on = smoothstep(-px, px, st.x) * path * (1.0 - smoothstep(0.06, 0.2, px));
  c = mix(c, c * 0.66, path * smoothstep(-0.10, 0.0, st.x) * (1.0 - on)); c = mix(c, mix(vec3(0.520, 0.430, 0.310), vec3(0.660, 0.560, 0.420), st.y), on);
  float shore = 1.0 - smoothstep(0.1, 1.9, vLay.w + (mid - 0.5) * 1.2);
  c = mix(c, vec3(0.33, 0.245, 0.130) * (0.8 + 0.4 * fine), shore * 0.85);
  c = mix(c, vec3(0.40, 0.48, 0.30), smoothstep(${f(WATER)}, ${f(WATER - 0.9)}, vTree.y) * 0.8);
  diffuseColor.rgb = c * mix(0.5, 1.0, vLay.y);
}`;

/** The same, with photographed turf and earth. */
const FINE_GROUND = /* glsl */ `
uniform highp sampler2DArray uPhoto; uniform highp sampler2DArray uPhotoDat;
uniform vec3 uFeet[20]; uniform float uDamp; uniform vec3 uFallen[${FALLEN.length}];
vec3 trN; float trRough; float trAo;
vec2 trTilt(vec3 d) { return (d.xy * 2.0 - 1.0) * vec2(1.0, -1.0); }
void trGround(inout vec3 albedo) {
  vec2 w = vTree.xz;
  float px = max(length(fwidth(w)), 1e-4), out1 = length(w - vec2(${f(X)}, ${f(Z)}));
  vec3 N = normalize(vTreeN);
  float broad = trNoise(w * 0.05) * 0.6 + trNoise(w * 0.17 + 4.0) * 0.4, mid = trNoise(w * 0.6 + 3.0), fine = trNoise(w * 3.1);
  float far = smoothstep(0.02, 0.30, px), near = 1.0 - smoothstep(0.018, 0.075, px);
  // ---- meadow: sunny and shady greens, clover, a little straw
  vec3 turf = texture(uPhoto, vec3(w * 0.43, 0.0)).rgb, turfDat = texture(uPhotoDat, vec3(w * 0.43, 0.0)).rgb, wide = texture(uPhoto, vec3(w * 0.061 + 0.3, 1.0)).rgb;
  float lum = dot(turf, vec3(0.30, 0.60, 0.10)) / 0.125, wl = dot(wide, vec3(0.33)) / 0.12, soft = smoothstep(0.32, 0.72, trNoise(w * 0.21 + 9.0) + (mid - 0.5) * 0.4);
  vec3 c = mix(turf * vec3(1.22, 1.36, 0.42), mix(vec3(0.120, 0.180, 0.022), vec3(0.235, 0.265, 0.034), broad) * (0.55 + 0.5 * lum) * (0.8 + 0.5 * fine), 0.35 + soft * 0.5);
  c *= mix(1.0, 0.7 + 0.3 * wl, 0.8);
  if (out1 > 105.0) c = mix(c, trWoods(w) * (0.6 + 0.4 * wl), smoothstep(105.0, 170.0, out1) * 0.85);
  vec3 n = normalize(N + vec3(trTilt(turfDat).x, 0.0, trTilt(turfDat).y) * 0.55 * (1.0 - far));
  float rough = 0.95, ao = 1.0, shine = 0.0;
  if (px < 0.16) { vec4 bl = trBloom(w, px); c = mix(c, bl.rgb * 0.7, bl.a); }
  vec3 dirt = texture(uPhoto, vec3(w / 2.5, 2.0)).rgb, dirtDat = texture(uPhotoDat, vec3(w / 2.5, 2.0)).rgb; vec3 dn = normalize(vec3(trTilt(dirtDat).x * 0.55, 1.0, trTilt(dirtDat).y * 0.55));
  // ---- under the roots: brown leaf mould
  float mould = smoothstep(0.15, 0.95, vLay.x + (mid - 0.5) * 0.6 + (fine - 0.5) * 0.25);
  c = mix(c, dirt * vec3(0.92, 0.66, 0.36), mould * 0.75); n = normalize(mix(n, dn, mould * 0.7));
  // ---- the warm sand: fine grain, long low ripples, darker in their hollows
  float sand = smoothstep(0.28, 0.62, vLay.z + (fine - 0.5) * 0.26 + (mid - 0.5) * 0.26);
  if (sand > 0.0) {
    vec2 q = w + (vec2(trNoise(w * 0.35), trNoise(w * 0.35 + 30.0)) - 0.5) * 3.0; float ph = q.x * 3.2 + q.y * 9.4, wave = sin(ph), calm = smoothstep(0.30, 0.70, trNoise(w * 0.14 + 12.0)), seen = calm * (1.0 - smoothstep(0.04, 0.16, px));
    float grain = mix(0.5, trHash(floor(w * 110.0)), near), dl = dot(dirt, vec3(0.33)) / 0.17;
    vec3 sc = mix(vec3(0.590, 0.345, 0.096), vec3(0.775, 0.500, 0.160), broad * 0.5 + 0.25 * fine + 0.25 * mid) * (0.90 + 0.20 * grain) * mix(1.0, 0.78 + 0.22 * dl, 0.8) * (1.0 + 0.10 * wave * seen);
    // blown together against the bark there are bits of leaf in it
    sc = mix(sc, vec3(0.42, 0.26, 0.09), mould * 0.5 * step(0.5, fine));
    vec3 sn = normalize(vec3(-cos(ph) * 0.10 * seen, 1.0, -cos(ph) * 0.26 * seen) + vec3(dn.x, 0.0, dn.z) * 0.35);
    c = mix(c, sc, sand); n = normalize(mix(n, sn, sand)); rough = mix(rough, 0.93, sand);
  }
  // ---- trodden earth and the stones in it
  float earth = trEarth(w), worn = 1.0 - smoothstep(-0.2, 1.1, earth + 0.25 + (mid - 0.5) * 1.5 + (fine - 0.5) * 0.7), trod = 1.0 - smoothstep(-0.9, 0.4, earth + (mid - 0.5) * 1.4);
  if (worn > 0.0) {
    vec3 soil = dirt * mix(vec3(1.02, 0.72, 0.42), vec3(1.72, 1.20, 0.72), trod) * (0.88 + 0.26 * broad);
    // (what costs much is reckoned only where it can be seen)
    if (near * trod > 0.0) { vec3 pb = trPebbles(w * 6.2); float peb = step(0.74, pb.y) * smoothstep(0.08, 0.20, pb.x) * (1.0 - smoothstep(0.30, 0.38, pb.z)) * near * trod; soil = mix(soil, mix(vec3(0.24, 0.19, 0.13), vec3(0.52, 0.45, 0.35), fract(pb.y * 17.0)), peb * 0.85); }
    float cover = worn * mix(0.95, 0.60, sand);
    c = mix(c, soil, cover); n = normalize(mix(n, dn, worn)); rough = mix(rough, 0.90, worn); shine = trod * 0.8;
    if (px < 0.30 && worn > 0.25) {
    vec4 st = trStones(w); float rim = st.x + (fine - 0.5) * 0.03, on = smoothstep(-0.008 - px * 0.5, 0.012 + px * 0.5, rim) * smoothstep(0.25, 0.75, worn) * (1.0 - smoothstep(0.10, 0.30, px)), gap = smoothstep(-0.12, 0.0, rim) * (1.0 - on) * worn * smoothstep(0.25, 0.40, worn);
    c *= 1.0 - 0.52 * gap; ao *= 1.0 - 0.35 * gap;
    float cl = dot(texture(uPhoto, vec3(w / 3.4 + st.y * 3.0, 2.0)).rgb, vec3(0.33)) / 0.12 + 0.35 * trNoise(w * 14.0 + st.y * 90.0);
    vec3 sc = mix(vec3(0.360, 0.270, 0.170), vec3(0.540, 0.425, 0.285), fract(st.y * 9.0)) * mix(0.66, 1.12, clamp(cl * 0.6, 0.0, 1.0)) * (0.88 + 0.24 * mid);
    sc = mix(sc, vec3(0.120, 0.150, 0.040), smoothstep(0.62, 0.80, trNoise(w * 2.2 + 40.0) + (0.10 - min(rim, 0.10)) * 1.6) * 0.75);
    vec2 to = normalize(st.zw + vec2(1e-4)); float bevel = (1.0 - smoothstep(0.0, 0.075, rim));
    c = mix(c, sc, on); n = normalize(mix(n, normalize(vec3(to.x * bevel * 0.85 + (fract(st.y * 5.0) - 0.5) * 0.10 + dn.x * 0.2, 1.0, to.y * bevel * 0.85 + (fract(st.y * 13.0) - 0.5) * 0.10 + dn.z * 0.2)), on)); rough = mix(rough, 0.78, on);
    }
  }
  // ---- the rim of the lake: dark, wet, pebbles; and its bed
  float shore = 1.0 - smoothstep(-0.3, 1.25, vLay.w + (mid - 0.5) * 1.2 + (fine - 0.5) * 0.6);
  if (shore > 0.0) {
    vec3 pb = vec3(0.0, 0.5, 1.0), po = pb; if (near > 0.0) { pb = trPebbles(w * 7.0 + (mid - 0.5) * 0.8); po = trPebbles(w * 15.0 + 7.0); } float big = step(0.48, pb.y) * smoothstep(0.02, 0.12, pb.x) * (1.0 - smoothstep(0.34, 0.44, pb.z)), low = smoothstep(0.02, 0.14, po.x) * (1.0 - smoothstep(0.36, 0.48, po.z)) * (1.0 - big), lot = big > 0.5 ? fract(pb.y * 23.0) : fract(po.y * 23.0), round = big > 0.5 ? pb.z : po.z;
    vec3 peb = mix(mix(vec3(0.150, 0.110, 0.068), vec3(0.390, 0.310, 0.205), lot), vec3(0.42, 0.38, 0.30), step(0.86, lot)) * (1.12 - 0.95 * round * round * 2.0);
    c = mix(c, mix(dirt * vec3(0.72, 0.56, 0.34), peb, near * max(big, low * 0.85)), shore * 0.90); rough = mix(rough, 0.68, shore); n = normalize(mix(n, normalize(N + vec3(pb.y - 0.5, 0.0, fract(pb.y * 5.0) - 0.5) * 0.5 * near), shore));
    float deep = smoothstep(${f(WATER + 0.1)}, ${f(WATER - 1.0)}, vTree.y); c = mix(c, mix(vec3(0.34, 0.33, 0.18), vec3(0.18, 0.27, 0.12), broad) * (0.75 + 0.5 * fine), deep * 0.75);
  }
  ao *= mix(0.30, 1.0, vLay.y);
  for (int i = 0; i < ${FALLEN.length}; i++) { float d = length(w - uFallen[i].xy) / uFallen[i].z; float dark = 1.0 - smoothstep(0.62, 1.22, d); c *= 1.0 - 0.80 * dark; ao *= 1.0 - 0.5 * dark; } // under the great acorns
  for (int i = 0; i < 20; i++) { vec2 k = w - uFeet[i].xy; ao *= 1.0 - 0.55 * exp(-dot(k, k) / (uFeet[i].z * uFeet[i].z)) * step(-0.3, vTree.y); }
  // rain: darker everywhere, and it stands in the hollows of the trodden places
  float pool = uDamp * shine * smoothstep(0.55, 0.68, mid * 0.6 + broad * 0.55);
  c *= 1.0 - 0.30 * uDamp;
  rough = mix(mix(rough, rough * 0.55, uDamp), 0.05, pool);
  n = normalize(mix(n, vec3(0.0, 1.0, 0.0), pool * 0.9));
  albedo = c;
  trN = n; trRough = rough; trAo = ao;
}`;

/** People and creatures: where their feet are, and how wide a shade they leave. */
export const treeFeet = { value: Array.from({ length: 20 }, () => new THREE.Vector3(1e4, 1e4, 0.4)) };
export const treeDamp = { value: 0 };

function material(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const photos = getSurfaceTextures();
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLay; varying vec3 vTree; varying vec3 vTreeN; varying vec4 vLay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTree = (modelMatrix * vec4(transformed, 1.0)).xyz; vTreeN = objectNormal; vLay = aLay;');
    if (!fine) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}`).replace('#include <map_fragment>', PLAIN_GROUND);
      return;
    }
    Object.assign(shader.uniforms, { uPhoto: photos.colour, uPhotoDat: photos.detail, uFeet: treeFeet, uDamp: treeDamp, uFallen: { value: FALLEN.map(([x, z, r]) => new THREE.Vector3(x, z, r)) } });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}\n${FINE_GROUND}`)
      .replace('#include <map_fragment>', 'trGround(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = trRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.0;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(trN, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= trAo; reflectedLight.indirectSpecular *= trAo * trAo; reflectedLight.directDiffuse *= mix(1.0, trAo, 0.25);')
      // wide flat ground turns grey under the contact shadows (see spareGrass in postfx.ts)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => (fine ? 'pv-tree-ground-2' : 'pv-tree-ground-plain-2');
  return mat;
}

export interface TreeGround { group: THREE.Group; /** In the order of ROOTS. */ roots: THREE.Mesh[]; dispose(): void }

export function* createTreeGround(phone: boolean): Generator<void, TreeGround, void> {
  const fine = REALISTIC && townPhotosReady(), mat = material(fine), group = new THREE.Group();
  group.name = 'TreeGround';
  const cell = fine ? 0.62 : phone ? 1.6 : 1.15, grow = fine ? 1.085 : phone ? 1.22 : 1.16, reach = fine ? 520 : phone ? 230 : 330;
  const xs = gridLines(LAND.minX, LAND.maxX, cell, grow, reach), zs = gridLines(LAND.minZ, LAND.maxZ, cell, grow, reach), nx = xs.length, nz = zs.length;
  const high = new Float32Array(nx * nz), stem = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) { if (j % 40 === 39) yield; for (let i = 0; i < nx; i++) { high[j * nx + i] = groundAt(xs[i], zs[j]); stem[j * nx + i] = awayFromLand(xs[i], zs[j]) < 2.5 ? 9 : trunkAt(xs[i], zs[j]); } }
  const small = (list: readonly (readonly [number, number, ...unknown[]])[], w: number) => list.map(([x, z]) => ({ x, z, w, d: w }));
  const blocks = [
    ...ACORN_HOUSES.map((h) => ({ x: h.x, z: h.z, w: h.w * 0.8, d: h.d * 0.8 })), HAT_STAND, ...small([[GREAT_MAP.x, GREAT_MAP.z]], GREAT_MAP.r * 1.4), ...small([[DOOR_HOME.x, DOOR_HOME.z]], 3), ...small(NUT_HEAPS, 1.6), ...FALLEN.map(([x, z, r]) => ({ x, z, w: r * 1.7, d: r * 1.7 })),
    ...small(TREE_BENCHES, 0.9), ...small(HOLLOW_CACTI, 0.8), ...small(TREE_LAMPS.filter(([, z]) => !isInCrown(z)), 0.25),
  ];
  const geos: THREE.BufferGeometry[] = [], per = fine ? 36 : phone ? 40 : 28, n = new THREE.Vector3();
  for (let pj = 0; pj < nz - 1; pj += per) for (let pi = 0; pi < nx - 1; pi += per) {
    const w = Math.min(per, nx - 1 - pi), d = Math.min(per, nz - 1 - pj), count = (w + 1) * (d + 1);
    const pos = new Float32Array(count * 3), nrm = new Float32Array(count * 3), lay = new Float32Array(count * 4);
    const x0 = xs[pi], x1 = xs[pi + w], z0 = zs[pj], z1 = zs[pj + d], here = blocks.filter((q) => q.x + q.w / 2 > x0 - 2 && q.x - q.w / 2 < x1 + 2 && q.z + q.d / 2 > z0 - 2 && q.z - q.d / 2 < z1 + 2);
    let k = 0;
    for (let j = pj; j <= pj + d; j++) for (let i = pi; i <= pi + w; i++, k++) {
      const x = xs[i], z = zs[j], at = j * nx + i;
      const l = Math.max(0, i - 1), r = Math.min(nx - 1, i + 1), t = Math.max(0, j - 1), b = Math.min(nz - 1, j + 1);
      n.set(-(high[j * nx + r] - high[j * nx + l]) / (xs[r] - xs[l]), 1, -(high[b * nx + i] - high[t * nx + i]) / (zs[b] - zs[t])).normalize();
      pos.set([x, high[at], z], k * 3);
      nrm.set([n.x, n.y, n.z], k * 3);
      // dark close to what stands here: roots, the trunk, houses
      const root = rootAt(x, z), wall = Math.min(root.d, stem[at]), tall = root.d < stem[at] ? Math.min(1, root.h / 5) : 1;
      let shade = 1 - (0.42 + 0.20 * tall) * Math.exp(-Math.max(0, wall) / (0.7 + 1.6 * tall));
      for (const q of here) {
        const e = Math.hypot(Math.max(0, Math.abs(x - q.x) - q.w / 2), Math.max(0, Math.abs(z - q.z) - q.d / 2));
        if (e < 1.4) shade *= 0.62 + 0.38 * (e / 1.4);
      }
      lay.set([Math.min(1, Math.max(0, 1 - wall / 2.6)), shade, sandAt(x, z), Math.min(20, bankAt(x, z))], k * 4);
    }
    const idx: number[] = [];
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const at = (pj + j) * nx + pi + i;
      if (Math.max(stem[at], stem[at + 1], stem[at + nx], stem[at + nx + 1]) < -3) continue; // nobody looks inside the trunk
      const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, e = c + 1;
      if (Math.abs(pos[a * 3 + 1] - pos[e * 3 + 1]) < Math.abs(pos[b * 3 + 1] - pos[c * 3 + 1])) idx.push(a, c, e, a, e, b);
      else idx.push(a, c, b, b, c, e);
    }
    yield;
    if (!idx.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('aLay', new THREE.BufferAttribute(lay, 4));
    g.setIndex(idx);
    g.computeBoundingSphere();
    geos.push(g);
    const m = new THREE.Mesh(g, mat);
    m.name = 'TreeGround';
    m.receiveShadow = true;
    m.renderOrder = 1;
    m.matrixAutoUpdate = false;
    group.add(m);
  }
  // the roots
  const bark = warmBark(fine), roots: THREE.Mesh[] = [];
  for (const [i, line] of ROOTS.entries()) {
    const g = rootSkin(line, fine, phone, i);
    geos.push(g);
    const m = new THREE.Mesh(g, bark);
    m.name = 'Root';
    roots.push(m);
    m.castShadow = m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    group.add(m);
    yield;
  }
  return {
    group,
    roots,
    dispose() {
      for (const g of geos) g.dispose();
      mat.dispose();
      bark.dispose();
    },
  };
}

import * as THREE from 'three';
import { BIG_EGG, DALE_LAMPS, DIGS, EGG_HOUSES, FIRE_BOWLS, FOOTPRINT, LOOKOUT, MAIL_SACK, SKELETON, TAR, TOOTHGATE, TREE_FERNS } from '../../data/dale';
import { getSurfaceTextures } from '../../rendering/pbrSurfaces';
import { REALISTIC } from '../../rendering/quality';
import { gridLines } from '../isles/ground';
import { townPhotos, townPhotosReady } from '../town/surfaces';
import { EARTH, LAND, layAt, PATH, ROUND, TAR_LEVEL, waterAt, X, Z } from './land';

/**
 * The ground of Yesterdale in one piece: moss and litter under the tree ferns, the trodden earth of Stillhere, the pale
 * clay of the boneyard with its cracks and its old shells, striped walls of rock, and prints with three toes along the
 * path, much too big for a dodo. Computers with the realistic picture get photographed grain and relief.
 */

const f = (n: number): string => n.toFixed(3);

const COMMON = /* glsl */ `
varying vec3 vDale; varying vec3 vDaleN; varying vec4 vLay; // bare rock, open sky, pale clay, metres from the water
float dlHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float dlNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dlHash(i), dlHash(i + vec2(1.0, 0.0)), f.x), mix(dlHash(i + vec2(0.0, 1.0)), dlHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float dlBox(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float dlPathX(float z) { float s = z - ${f(Z)}; return ${f(X)} + (0.7 * sin(s * 0.17) + 0.4 * sin(s * 0.071 + 1.0)) * smoothstep(-40.0, -34.0, s) * (1.0 - smoothstep(0.0, 8.0, s)); }
/** Metres from trodden earth. */
float dlEarth(vec2 w) {
  float r = length(w - vec2(${f(ROUND.x)}, ${f(ROUND.z)})) - ${f(ROUND.r)};
  ${EARTH.map(([x, z, w, d]) => `r = min(r, dlBox(w, vec2(${f(x)}, ${f(z)}), vec2(${f(w)}, ${f(d)})));`).join('\n  ')}
  float s = w.y - ${f(Z)};
  r = min(r, max(abs(w.x - dlPathX(w.y)) - ${f(PATH.half)}, max(s - ${f(PATH.to - Z)}, ${f(PATH.from - Z)} - s)));
  return r;
}
/** The nearest two cracks of dried mud: x = metres from a crack, y = the lot of its plate. */
vec2 dlCracks(vec2 p) {
  vec2 i = floor(p), f = fract(p), at = vec2(0.0); float a = 8.0, b = 8.0, lot = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = vec2(dlHash(i + g), dlHash(i + g + 71.0)), r = g + o * 0.86 - f; float d = dot(r, r); if (d < a) { b = a; a = d; lot = dlHash(i + g + 13.0); } else if (d < b) b = d; }
  return vec2(sqrt(b) - sqrt(a), lot);
}
/** A print with three toes: below zero inside. p in its own metres, toes to +y, about one across. */
float dlToes(vec2 p) {
  float d = length((p - vec2(0.0, -0.22)) * vec2(1.0, 0.85)) - 0.24;
  for (int i = -1; i <= 1; i++) { float a = float(i) * 0.52; vec2 q = p - vec2(0.0, -0.12); q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); float t = clamp(q.y / 0.62, 0.0, 1.0); d = min(d, length(q - vec2(0.0, 0.62 * t)) - mix(0.17, 0.045, t * t)); }
  return d;
}
/** Somebody large walked along the path: metres from the nearest print, below zero in it. */
float dlPrints(vec2 w) {
  float s = w.y - ${f(Z)}, best = 9.0, k = floor(-s / 2.9);
  for (int i = -1; i <= 1; i++) { float n = k + float(i), side = mod(n, 2.0) * 2.0 - 1.0, z = -(n + 0.5) * 2.9; if (z > 6.0 || z < -95.0 || (z < -37.0 && z > -55.0)) continue; vec2 c = vec2(dlPathX(z + ${f(Z)}) + side * 0.82, z + ${f(Z)}), p = (w - c) * vec2(1.0, -1.0); best = min(best, dlToes(p / 1.12) * 1.12); }
  return best;
}
/** Old shells in the clay, wound up: x = how much of one there is here, y = its ridges. */
vec2 dlShells(vec2 w) {
  vec2 q = w / 3.4, i = floor(q), o = vec2(dlHash(i + 5.0), dlHash(i + 45.0)) * 0.5 + 0.25, p = (q - i - o) * 3.4; float lot = dlHash(i + 90.0);
  if (lot < 0.70) return vec2(0.0);
  float r = length(p), size = 0.20 + 0.30 * dlHash(i + 17.0), a = atan(p.y, p.x) + lot * 40.0, turn = log(max(r, 0.01) / size) / 0.19 - a / 6.2832, w1 = abs(fract(turn) - 0.5) * 2.0;
  return vec2(1.0 - smoothstep(size * 0.94, size, r), (1.0 - w1 * w1) * (0.72 + 0.28 * sin(a * 26.0)));
}
/** The stripes of the rock, by height: every one of them a very long afternoon. */
vec3 dlStrata(float y, vec2 w) {
  float h = y * 0.42 + 0.55 * dlNoise(w * 0.05) + 0.10 * dlNoise(vec2(w.x + w.y, y * 0.4)), k = floor(h), t = fract(h), a = dlHash(vec2(k, 3.0)), b = dlHash(vec2(k + 1.0, 3.0));
  a = mix(a, b, smoothstep(0.86, 1.0, t));
  return a < 0.22 ? vec3(0.420, 0.210, 0.115) : a < 0.45 ? vec3(0.560, 0.420, 0.270) : a < 0.65 ? vec3(0.470, 0.300, 0.170) : a < 0.85 ? vec3(0.620, 0.520, 0.380) : vec3(0.330, 0.250, 0.205);
}
`;

const PLAIN_GROUND = /* glsl */ `
{
  vec2 w = vDale.xz;
  float broad = dlNoise(w * 0.07), mid = dlNoise(w * 0.6 + 3.0), fine = dlNoise(w * 2.6), px = max(length(fwidth(w)), 1e-4), seen = 1.0 - smoothstep(0.03, 0.14, px);
  vec3 c = mix(vec3(0.115, 0.270, 0.085), vec3(0.270, 0.420, 0.120), broad * 0.55 + fine * 0.30 + mid * 0.15);
  c = mix(c, vec3(0.34, 0.27, 0.15), smoothstep(0.62, 0.80, dlNoise(w * 0.33 + 20.0)) * 0.5);
  float clay = smoothstep(0.30, 0.62, vLay.z + (fine - 0.5) * 0.24 + (mid - 0.5) * 0.24);
  vec2 cr = dlCracks(w * 0.9);
  vec3 pale = mix(vec3(0.46, 0.345, 0.215), vec3(0.575, 0.445, 0.285), broad * 0.5 + fine * 0.5) * (0.92 + 0.12 * cr.y) * (1.0 - 0.34 * seen * (1.0 - smoothstep(0.03, 0.10, cr.x)));
  vec2 sh = dlShells(w); pale = mix(pale, pale * mix(0.72, 1.24, sh.y), sh.x * seen);
  c = mix(c, pale, clay);
  float path = 1.0 - smoothstep(-0.35, 0.45, dlEarth(w) + (mid - 0.5) * 1.3);
  c = mix(c, mix(vec3(0.50, 0.36, 0.22), vec3(0.62, 0.47, 0.30), broad * 0.5 + fine * 0.5), path * (1.0 - 0.45 * clay));
  float pr = dlPrints(w); c *= 1.0 - 0.30 * (1.0 - smoothstep(-0.05, 0.03, pr));
  // wet shore
  float shore = 1.0 - smoothstep(0.1, 1.9, vLay.w + (mid - 0.5) * 1.2);
  c = mix(c, vec3(0.30, 0.26, 0.19) * (0.8 + 0.4 * fine), shore * 0.85);
  // tar
  float tar = (length((w - vec2(${f(TAR.x)}, ${f(TAR.z)})) / vec2(${f(TAR.rx)}, ${f(TAR.rz)})) - 1.0) * ${f(TAR.rz)};
  c = mix(c, vec3(0.06, 0.052, 0.045), 1.0 - smoothstep(0.2, 2.0, tar + (mid - 0.5) * 1.6));
  vec3 rock = dlStrata(vDale.y, w) * (0.86 + 0.28 * fine);
  c = mix(c, rock, smoothstep(0.35, 0.65, vLay.x));
  c = mix(c, rock, smoothstep(0.70, 0.52, normalize(vDaleN).y) * step(1.2, vDale.y));
  diffuseColor.rgb = c * mix(0.5, 1.0, vLay.y);
}`;

/** The same, with photographed turf, earth and rock. */
const FINE_GROUND = /* glsl */ `
uniform highp sampler2DArray uPhoto; uniform highp sampler2DArray uPhotoDat; uniform highp sampler2DArray uCliff; uniform highp sampler2DArray uCliffDat;
uniform vec3 uFeet[20]; uniform float uDamp;
vec3 dlN; float dlRough; float dlAo;
vec2 dlTilt(vec3 d) { return (d.xy * 2.0 - 1.0) * vec2(1.0, -1.0); }
void dlGround(inout vec3 albedo) {
  vec2 w = vDale.xz;
  float px = max(length(fwidth(w)), 1e-4);
  vec3 N = normalize(vDaleN);
  float broad = dlNoise(w * 0.05) * 0.6 + dlNoise(w * 0.17 + 4.0) * 0.4, mid = dlNoise(w * 0.6 + 3.0), fine = dlNoise(w * 3.1);
  float far = smoothstep(0.02, 0.30, px), near = 1.0 - smoothstep(0.018, 0.075, px);
  // ---- moss, and what falls from tree ferns
  vec3 turf = texture(uPhoto, vec3(w * 0.43, 0.0)).rgb, turfDat = texture(uPhotoDat, vec3(w * 0.43, 0.0)).rgb, wide = texture(uPhoto, vec3(w * 0.061 + 0.3, 1.0)).rgb;
  float lum = dot(turf, vec3(0.30, 0.60, 0.10)) / 0.125, wl = dot(wide, vec3(0.33)) / 0.12, soft = smoothstep(0.32, 0.72, dlNoise(w * 0.21 + 9.0) + (mid - 0.5) * 0.4);
  vec3 c = mix(turf * vec3(0.66, 1.02, 0.52), vec3(0.052, 0.110, 0.022) * (0.55 + 0.5 * lum) * (0.8 + 0.5 * fine), soft * 0.8);
  c *= mix(1.0, 0.7 + 0.3 * wl, 0.8);
  vec3 n = normalize(N + vec3(dlTilt(turfDat).x, 0.0, dlTilt(turfDat).y) * 0.55 * (1.0 - far));
  float rough = 0.95, ao = 1.0, shine = 0.0;
  vec3 dirt = texture(uPhoto, vec3(w / 2.5, 2.0)).rgb, dirtDat = texture(uPhotoDat, vec3(w / 2.5, 2.0)).rgb;
  float litter = smoothstep(0.52, 0.76, dlNoise(w * 0.31 + 20.0) + (fine - 0.5) * 0.35);
  c = mix(c, dirt * vec3(0.92, 0.66, 0.42), litter * 0.62);
  // ---- the clay of the boneyard: pale, cracked, full of old shells
  float clay = smoothstep(0.26, 0.62, vLay.z + (fine - 0.5) * 0.30 + (mid - 0.5) * 0.28);
  vec3 dn = normalize(vec3(dlTilt(dirtDat).x * 0.55, 1.0, dlTilt(dirtDat).y * 0.55));
  if (clay > 0.0) {
    vec2 cr = dlCracks(w * 0.86 + (fine - 0.5) * 0.10), cs = dlCracks(w * 2.9 + 7.0);
    float gap = (1.0 - smoothstep(0.018, 0.060 + px, cr.x)) * smoothstep(0.35, 0.60, dlNoise(w * 0.12 + 60.0) + 0.12), small = (1.0 - smoothstep(0.03, 0.09, cs.x)) * step(0.55, cr.y) * near;
    vec3 pale = dirt * mix(vec3(1.62, 1.36, 0.98), vec3(2.05, 1.68, 1.20), broad) * (0.90 + 0.16 * cr.y) * mix(vec3(1.0), vec3(1.10, 0.92, 0.76), smoothstep(0.55, 0.8, dlNoise(w * 0.09 + 31.0)));
    pale *= 1.0 - (0.62 * gap + 0.30 * small) * (1.0 - far * 0.7);
    vec3 pn = normalize(dn + vec3((cr.y - 0.5) * 0.10, 0.0, (fract(cr.y * 7.0) - 0.5) * 0.10));
    vec2 sh = dlShells(w); float on = sh.x * near; pale = mix(pale, pale * mix(0.62, 1.18, sh.y), on); pn = normalize(pn + vec3(dFdx(sh.y), 0.0, dFdy(sh.y)) * on * 0.6);
    c = mix(c, pale, clay); n = normalize(mix(n, pn, clay)); rough = mix(rough, 0.92, clay); ao *= 1.0 - 0.4 * gap * clay * near;
  }
  // ---- trodden earth, and the prints of somebody large
  float earth = dlEarth(w), worn = 1.0 - smoothstep(-0.2, 1.3, earth + 0.2 + (mid - 0.5) * 1.6 + (fine - 0.5) * 0.7), trod = 1.0 - smoothstep(-0.9, 0.4, earth + (mid - 0.5) * 1.4);
  vec3 soil = dirt * mix(vec3(1.05, 0.80, 0.54), vec3(1.62, 1.24, 0.84), trod) * (0.88 + 0.26 * broad);
  c = mix(c, soil, worn * mix(0.94, 0.55, clay)); n = normalize(mix(n, dn, worn)); rough = mix(rough, 0.90, worn); shine = max(trod * 0.8, clay * 0.6);
  if (abs(w.x - dlPathX(w.y)) < 2.6 && w.y < ${f(Z + 7)}) {
    float e = 0.035, p0 = dlPrints(w), in0 = 1.0 - smoothstep(-0.10, 0.03, p0), rim = smoothstep(-0.02, 0.05, p0) * (1.0 - smoothstep(0.05, 0.20, p0));
    vec2 g = vec2(dlPrints(w + vec2(e, 0.0)) - p0, dlPrints(w + vec2(0.0, e)) - p0) / e, slope = g * (smoothstep(-0.14, -0.02, p0) * (1.0 - smoothstep(-0.02, 0.04, p0)) * 0.75 - rim * 0.28);
    c *= 1.0 - 0.26 * in0 + 0.10 * rim; n = normalize(n + vec3(-slope.x, 0.0, -slope.y) * near); ao *= 1.0 - 0.30 * in0; shine = max(shine, in0);
  }
  // ---- the shore: wet pebbles
  float shore = 1.0 - smoothstep(0.0, 2.1, vLay.w + (mid - 0.5) * 1.5 + (fine - 0.5) * 0.6);
  if (shore > 0.0) { vec2 pb = dlCracks(w * 4.2); vec3 peb = mix(vec3(0.115, 0.095, 0.070), vec3(0.260, 0.215, 0.160), pb.y) * (0.45 + 0.75 * smoothstep(0.02, 0.30, pb.x)); c = mix(c, mix(dirt * vec3(0.80, 0.66, 0.48), peb, near), shore * 0.92); rough = mix(rough, 0.42, shore); n = normalize(mix(n, normalize(N + vec3(pb.y - 0.5, 0.0, fract(pb.y * 5.0) - 0.5) * 0.5 * near), shore)); }
  // ---- tar that has been running about
  float tar = (length((w - vec2(${f(TAR.x)}, ${f(TAR.z)})) / vec2(${f(TAR.rx)}, ${f(TAR.rz)})) - 1.0) * ${f(TAR.rz)}, black = 1.0 - smoothstep(0.1, 2.2, tar + (mid - 0.5) * 2.2 + (fine - 0.5) * 0.7);
  c = mix(c, vec3(0.010, 0.008, 0.007), black * 0.95); rough = mix(rough, 0.24, black * black); n = normalize(mix(n, N, black * 0.7));
  // ---- rock in stripes
  float steep = max(smoothstep(0.25, 0.75, vLay.x + (fine - 0.5) * 0.4), smoothstep(0.74, 0.56, N.y) * smoothstep(0.9, 1.8, vDale.y));
  if (steep > 0.0) {
    float s = smoothstep(0.36, 0.64, abs(N.x) / (abs(N.x) + abs(N.z) + 1e-4));
    vec2 a = vec2(vDale.z + 3.1, vDale.y) / 5.2, b = vec2(vDale.x, vDale.y + 1.7) / 5.2, t = w / 4.2;
    vec3 ph = mix(mix(texture(uCliff, vec3(b, 7.0)).rgb, texture(uCliff, vec3(a, 7.0)).rgb, s), texture(uCliff, vec3(t, 7.0)).rgb, smoothstep(0.6, 0.85, N.y));
    float pl = dot(ph, vec3(0.33)) / 0.16, edge = fract(vDale.y * 0.42 + 0.55 * dlNoise(w * 0.05) + 0.10 * dlNoise(vec2(w.x + w.y, vDale.y * 0.4)));
    vec3 rock = dlStrata(vDale.y, w) * 0.62 * mix(0.55, 1.15, clamp(pl * 0.6, 0.0, 1.0)) * (0.80 + 0.35 * mid) * (1.0 - 0.35 * smoothstep(0.90, 0.985, edge)), moss = vec3(0.050, 0.095, 0.022);
    c = mix(c, mix(rock, moss, smoothstep(0.52, 0.80, dlNoise(vec2(w.x + w.y, vDale.y * 0.25) * 0.8 + 2.0) * 0.8 + (N.y - 0.45) * 0.7)), steep); rough = mix(rough, 0.90, steep); n = normalize(mix(n, normalize(N + vec3((pl - 1.0) * 0.12, smoothstep(0.5, 0.0, edge) * 0.25, (mid - 0.5) * 0.2)), steep));
  }
  ao *= mix(0.30, 1.0, vLay.y);
  for (int i = 0; i < 20; i++) { vec2 k = w - uFeet[i].xy; ao *= 1.0 - 0.55 * exp(-dot(k, k) / (uFeet[i].z * uFeet[i].z)) * step(0.0, N.y) * step(-0.3, vDale.y); }
  // rain: darker everywhere, and it stands in the hollows of the trodden places
  float pool = uDamp * shine * smoothstep(0.55, 0.68, mid * 0.6 + broad * 0.55);
  c *= 1.0 - 0.30 * uDamp;
  rough = mix(mix(rough, rough * 0.55, uDamp), 0.05, pool);
  n = normalize(mix(n, vec3(0.0, 1.0, 0.0), pool * 0.9));
  albedo = c;
  dlN = n; dlRough = rough; dlAo = ao;
}`;

/** People and creatures: where their feet are, and how wide a shade they leave. */
export const daleFeet = { value: Array.from({ length: 20 }, () => new THREE.Vector3(1e4, 1e4, 0.4)) };
export const daleDamp = { value: 0 };

function material(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const photos = getSurfaceTextures();
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLay; varying vec3 vDale; varying vec3 vDaleN; varying vec4 vLay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDale = (modelMatrix * vec4(transformed, 1.0)).xyz; vDaleN = objectNormal; vLay = aLay;');
    if (!fine) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}`).replace('#include <map_fragment>', PLAIN_GROUND);
      return;
    }
    Object.assign(shader.uniforms, { uPhoto: photos.colour, uPhotoDat: photos.detail, uCliff: townPhotos.col, uCliffDat: townPhotos.dat, uFeet: daleFeet, uDamp: daleDamp });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}\n${FINE_GROUND}`)
      .replace('#include <map_fragment>', 'dlGround(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = dlRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.0;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(dlN, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= dlAo; reflectedLight.indirectSpecular *= dlAo * dlAo; reflectedLight.directDiffuse *= mix(1.0, dlAo, 0.25);')
      // wide flat ground turns grey under the contact shadows (see spareGrass in postfx.ts)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => (fine ? 'pv-dale-ground-1' : 'pv-dale-ground-plain-1');
  return mat;
}

/** Tar: black, thick, and as smooth as glass where nobody has fallen in. */
function tarMaterial(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: fine ? 0x080605 : 0x1c1612, roughness: fine ? 0.09 : 0.2, metalness: 0, envMapIntensity: 0.5 });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTar;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTar = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vTar;')
      .replace('#include <normal_fragment_maps>', `{
        vec2 p = vTar, s = 0.05 * vec2(cos(p.x * 0.9 + sin(p.y * 0.8) * 2.4), cos(p.y * 1.3 + sin(p.x * 0.7 + 2.0) * 2.2)) + 0.05 * vec2(cos(p.x * 3.1 + p.y * 1.4 + sin(p.y * 2.1) * 2.0), sin(p.y * 3.4 - p.x * 1.2));
        normal = normalize((viewMatrix * vec4(normalize(vec3(s.x, 1.0, s.y)), 0.0)).xyz);
      }`)
      // tar is brown to the bottom: it gives the sky back without its blue
      .replace('#include <opaque_fragment>', 'outgoingLight *= vec3(1.05, 0.84, 0.64);\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => `pv-dale-tar-${fine ? 1 : 0}`;
  return mat;
}

export interface DaleGround { group: THREE.Group; dispose(): void }

export function createDaleGround(phone: boolean): DaleGround {
  const fine = REALISTIC && townPhotosReady(), mat = material(fine), group = new THREE.Group();
  group.name = 'DaleGround';
  const cell = fine ? 0.62 : phone ? 1.5 : 1.15, grow = fine ? 1.085 : 1.2, reach = fine ? 220 : 120;
  const xs = gridLines(LAND.minX, LAND.maxX, cell, grow, reach), zs = gridLines(LAND.minZ, LAND.maxZ, cell, grow, reach);
  const nx = xs.length, nz = zs.length, all = nx * nz;
  const high = new Float32Array(all), rock = new Float32Array(all), clay = new Float32Array(all);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const l = layAt(xs[i], zs[j]), at = j * nx + i;
    high[at] = l.h; rock[at] = l.rock; clay[at] = l.clay;
  }
  // how much sky a point sees: its height against the ground round it
  const open = new Float32Array(all).fill(1), span = Math.max(1, Math.round(2.4 / cell));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let more = 0;
    const h = high[j * nx + i];
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) for (const k of [1, 2]) {
      const q = Math.min(nz - 1, Math.max(0, j + Math.round((b * span * k) / 2))) * nx + Math.min(nx - 1, Math.max(0, i + Math.round((a * span * k) / 2)));
      more += Math.min(1, Math.max(0, high[q] - h) / (2.2 * k));
    }
    open[j * nx + i] = 1 - 0.72 * Math.min(1, more / 9);
  }
  const small = (list: readonly (readonly [number, number, ...unknown[]])[], w: number) => list.map(([x, z]) => ({ x, z, w, d: w }));
  const blocks = [
    ...EGG_HOUSES.map((h) => ({ x: h.x, z: h.z, w: h.w * 0.8, d: h.d * 0.8 })), MAIL_SACK, LOOKOUT, ...small([[BIG_EGG.x, BIG_EGG.z]], BIG_EGG.nest * 1.5), ...small(FIRE_BOWLS, 1.0), ...small(DALE_LAMPS, 0.25), ...small(TREE_FERNS, 0.6),
    ...[-1, 1].flatMap((s) => [{ x: TOOTHGATE.x + s * (TOOTHGATE.half + 0.4), z: TOOTHGATE.z, w: 1.2, d: 1.6 }, { x: X + s * 5.6, z: SKELETON.hips, w: 2.4, d: 2.8 }, ...Array.from({ length: SKELETON.ribCount }, (_, i) => ({ x: X + s * SKELETON.half, z: SKELETON.ribs - i * SKELETON.ribStep, w: 0.5, d: 0.5 }))]),
  ];
  const geos: THREE.BufferGeometry[] = [], per = fine ? 34 : 24, n = new THREE.Vector3();
  for (let pj = 0; pj < nz - 1; pj += per) for (let pi = 0; pi < nx - 1; pi += per) {
    const w = Math.min(per, nx - 1 - pi), d = Math.min(per, nz - 1 - pj), count = (w + 1) * (d + 1);
    const pos = new Float32Array(count * 3), nrm = new Float32Array(count * 3), lay = new Float32Array(count * 4);
    const x0 = xs[pi], x1 = xs[pi + w], z0 = zs[pj], z1 = zs[pj + d], here = blocks.filter((q) => q.x + q.w / 2 > x0 - 2 && q.x - q.w / 2 < x1 + 2 && q.z + q.d / 2 > z0 - 2 && q.z - q.d / 2 < z1 + 2);
    let steep = false, k = 0;
    for (let j = pj; j <= pj + d; j++) for (let i = pi; i <= pi + w; i++, k++) {
      const x = xs[i], z = zs[j], at = j * nx + i;
      const l = Math.max(0, i - 1), r = Math.min(nx - 1, i + 1), t = Math.max(0, j - 1), b = Math.min(nz - 1, j + 1);
      n.set(-(high[j * nx + r] - high[j * nx + l]) / (xs[r] - xs[l]), 1, -(high[b * nx + i] - high[t * nx + i]) / (zs[b] - zs[t])).normalize();
      pos.set([x, high[at], z], k * 3);
      nrm.set([n.x, n.y, n.z], k * 3);
      let shade = open[at];
      for (const q of here) {
        const e = Math.hypot(Math.max(0, Math.abs(x - q.x) - q.w / 2), Math.max(0, Math.abs(z - q.z) - q.d / 2));
        if (e < 1.4) shade *= 0.62 + 0.38 * (e / 1.4);
      }
      lay.set([rock[at], shade, clay[at], Math.min(20, waterAt(x, z).d)], k * 4);
      if (n.y < 0.75) steep = true;
    }
    const idx: number[] = [];
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, e = c + 1;
      if (Math.abs(pos[a * 3 + 1] - pos[e * 3 + 1]) < Math.abs(pos[b * 3 + 1] - pos[c * 3 + 1])) idx.push(a, c, e, a, e, b);
      else idx.push(a, c, b, b, c, e);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('aLay', new THREE.BufferAttribute(lay, 4));
    g.setIndex(idx);
    g.computeBoundingSphere();
    geos.push(g);
    const m = new THREE.Mesh(g, mat);
    m.name = 'DaleGround';
    m.receiveShadow = true;
    m.castShadow = steep && Math.abs((x0 + x1) / 2 - X) < 80;
    m.renderOrder = 1;
    m.matrixAutoUpdate = false;
    group.add(m);
  }
  // the tar itself: one flat piece, wider than the hollow it fills
  const flat = new THREE.PlaneGeometry(TAR.rx * 2 + 4, TAR.rz * 2 + 4, 1, 1).rotateX(-Math.PI / 2), wet = tarMaterial(fine), pond = new THREE.Mesh(flat, wet);
  flat.translate(TAR.x, TAR_LEVEL, TAR.z);
  pond.name = 'TarPond';
  pond.receiveShadow = true;
  pond.renderOrder = 1;
  pond.matrixAutoUpdate = false;
  group.add(pond);
  geos.push(flat);
  return {
    group,
    dispose() {
      for (const g of geos) g.dispose();
      mat.dispose();
      wet.dispose();
    },
  };
}

import * as THREE from 'three';
import { BOOK_PRESS, CANDLES, DESK, HUSH_TREE, INK_BOTTLE, INK_LAKE, LEAF_PRESS, LEANING_GATE, LIBRARY_LAMPS, LIBRARY_TREES, LOST_BOOKS, OWL_HOUSES, QUILLS, RULER, SHELF } from '../../data/library';
import { getSurfaceTextures } from '../../rendering/pbrSurfaces';
import { REALISTIC } from '../../rendering/quality';
import { gridLines } from '../isles/ground';
import { townPhotos, townPhotosReady } from '../town/surfaces';
import { EARTH, INK, lakeAt, LAND, layAt, RIBBON, ROUND, X, Z } from './land';

/**
 * The ground of Pagewood in one piece: grass under a carpet of red leaves, the trodden earth of Hushwick, the ribbon
 * of the big bookmark, and the shore that has gone blue from the ink. Computers with the realistic picture get
 * photographed grain and relief, and every leaf has a rib.
 */

const f = (n: number): string => n.toFixed(3);

const COMMON = /* glsl */ `
varying vec3 vWood; varying vec3 vWoodN; varying vec4 vLay; // bare rock, open sky, fallen leaves, metres from the ink
float lbHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float lbNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(lbHash(i), lbHash(i + vec2(1.0, 0.0)), f.x), mix(lbHash(i + vec2(0.0, 1.0)), lbHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float lbBox(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
/** Metres from trodden earth. */
float lbEarth(vec2 w) {
  float r = length(w - vec2(${f(ROUND.x)}, ${f(ROUND.z)})) - ${f(ROUND.r)};
  ${EARTH.map(([x, z, w, d]) => `r = min(r, lbBox(w, vec2(${f(x)}, ${f(z)}), vec2(${f(w)}, ${f(d)})));`).join('\n  ')}
  return r;
}
/** The bookmark: x = across it, from -1 to 1 at its edges; y = metres along it; z = below 0 on it. */
vec3 lbRibbon(vec2 w) {
  float s = w.y - ${f(Z)}, mid = ${f(X)} + (0.62 * sin(s * 0.19) + 0.34 * sin(s * 0.083 + 1.0)) * smoothstep(-87.0, -80.0, s) * (1.0 - smoothstep(2.0, 9.0, s)), x = (w.x - mid) / ${f(RIBBON.half)};
  // its south end is cut like the tail of a swallow
  float tail = s - ${f(RIBBON.to - Z)} + 1.5 * (1.0 - abs(x)), over = max(abs(w.x - ${f(RULER.x)}) - ${f(RULER.w / 2)}, abs(w.y - ${f(RULER.z)}) - ${f(RULER.d / 2)});
  return vec3(x, s, max(max((abs(x) - 1.0) * ${f(RIBBON.half)}, tail), max(${f(RIBBON.from - Z)} - s, -over)));
}
vec3 lbMaple(float h) {
  return h < 0.26 ? vec3(0.330, 0.034, 0.014) : h < 0.52 ? vec3(0.430, 0.088, 0.014) : h < 0.72 ? vec3(0.500, 0.185, 0.020) : h < 0.86 ? vec3(0.500, 0.300, 0.045) : vec3(0.205, 0.075, 0.030);
}
/** One layer of leaves: colour, and in w 0 = none here, else 1 and the lot of the leaf (0..1). tilt = which way it lies. */
vec4 lbLeaf(vec2 w, float per, float seed, out vec2 tilt) {
  vec2 q = w * per, base = floor(q); vec4 best = vec4(0.0); tilt = vec2(0.0); float top = -1.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 id = base + vec2(float(i), float(j)); float h = lbHash(id + seed), g = lbHash(id + seed + 19.0), a = h * 43.0;
    vec2 o = q - id - vec2(0.2) - 0.6 * vec2(lbHash(id + seed + 7.0), lbHash(id + seed + 13.0));
    o = vec2(o.x * cos(a) - o.y * sin(a), o.x * sin(a) + o.y * cos(a)) / (0.62 + 0.34 * g);
    // five points round a middle, as maples have them, and a stalk
    float l = length(o), k = atan(o.x, o.y), r = 0.40 + 0.20 * pow(abs(cos(k * 2.5)), 1.6) * (0.65 + 0.35 * cos(k)) - 0.14 * smoothstep(2.3, 3.1, abs(k));
    float on = 1.0 - smoothstep(-0.03, 0.03, l - r), stalk = (1.0 - smoothstep(0.018, 0.034, abs(o.x))) * step(-0.86, o.y) * step(o.y, 0.0);
    on = max(on, stalk);
    if (on > 0.5 && g > top) {
      top = g;
      float rib = 1.0 - smoothstep(0.0, 0.05, abs(abs(sin(k * 2.5)) * l));
      best = vec4(lbMaple(lbHash(id + seed + 31.0)) * (0.62 + 0.62 * lbHash(id + seed + 3.0)) * mix(1.0, 1.30, rib) * (0.78 + 0.5 * l), 1.0 + 0.99 * lbHash(id + seed + 23.0));
      tilt = (vec2(h, lbHash(id + seed + 5.0)) - 0.5) * 0.7 + o * 0.30;
    }
  }
  return best;
}
`;

const PLAIN_GROUND = /* glsl */ `
{
  vec2 w = vWood.xz;
  float broad = lbNoise(w * 0.07), mid = lbNoise(w * 0.6 + 3.0), fine = lbNoise(w * 2.6), px = max(length(fwidth(w)), 1e-4), seen = 1.0 - smoothstep(0.03, 0.14, px);
  vec3 c = mix(vec3(0.190, 0.265, 0.070), vec3(0.340, 0.345, 0.105), broad * 0.6 + fine * 0.4);
  // the carpet of leaves
  float fall = smoothstep(0.24, 0.66, vLay.z + (fine - 0.5) * 0.34 + (mid - 0.5) * 0.22);
  vec3 carpet = mix(mix(vec3(0.46, 0.095, 0.035), vec3(0.62, 0.235, 0.050), smoothstep(0.3, 0.7, mid)), vec3(0.64, 0.38, 0.09), smoothstep(0.55, 0.85, fine) * 0.38);
  vec2 t; vec4 one = lbLeaf(w, 2.6, 3.0, t);
  carpet = mix(carpet, one.rgb * 1.75, step(0.5, one.a) * seen * 0.85);
  c = mix(c, carpet, fall * 0.92);
  c = mix(c, one.rgb * 1.75, step(1.80, one.a) * seen * (1.0 - fall));
  // trodden earth, leaves on it here and there
  float path = 1.0 - smoothstep(-0.35, 0.45, lbEarth(w) + (mid - 0.5) * 1.5);
  c = mix(c, mix(mix(vec3(0.42, 0.29, 0.18), vec3(0.54, 0.39, 0.245), broad * 0.5 + fine * 0.5), one.rgb * 1.6, one.a * seen * step(0.72, lbHash(floor(w * 1.3) + 9.0))), path);
  // the shore, blue from the ink
  float stain = 1.0 - smoothstep(-0.2, 2.2, vLay.w + (mid - 0.5) * 1.6 + (fine - 0.5) * 0.7);
  c = mix(c, vec3(0.055, 0.075, 0.190), stain * 0.90);
  // the ribbon
  vec3 rb = lbRibbon(w); float on = 1.0 - smoothstep(-0.03, 0.03, rb.z), edge = smoothstep(0.80, 0.84, abs(rb.x)) - smoothstep(0.92, 0.95, abs(rb.x));
  vec3 silk = mix(vec3(0.060, 0.165, 0.345), vec3(0.085, 0.225, 0.430), 0.5 + 0.5 * sin(rb.y * 0.9 + rb.x * 1.4)) * (0.93 + 0.10 * sin(rb.y * 26.0) * seen);
  silk = mix(silk, vec3(0.80, 0.57, 0.20), edge);
  silk = mix(silk, one.rgb * 1.75, one.a * seen * step(0.80, lbHash(floor(w * 1.1) + 4.0)));
  c = mix(c, silk, on); c *= 1.0 - 0.30 * (1.0 - on) * (1.0 - smoothstep(0.0, 0.30, rb.z));
  // rock
  vec3 rock = mix(vec3(0.32, 0.30, 0.28), vec3(0.50, 0.47, 0.43), lbNoise(vec2((vWood.x + vWood.z) * 0.5, vWood.y * 1.4)) * 0.7 + 0.3 * fine);
  c = mix(c, rock, smoothstep(0.35, 0.65, vLay.x));
  diffuseColor.rgb = c * mix(0.5, 1.0, vLay.y);
}`;

/** The same, with photographed turf and earth. */
const FINE_GROUND = /* glsl */ `
uniform highp sampler2DArray uPhoto; uniform highp sampler2DArray uPhotoDat; uniform highp sampler2DArray uCliff; uniform highp sampler2DArray uCliffDat;
uniform vec3 uFeet[20]; uniform float uDamp;
vec3 lbN; float lbRough; float lbAo;
vec2 lbTilt(vec3 d) { return (d.xy * 2.0 - 1.0) * vec2(1.0, -1.0); }
void lbGround(inout vec3 albedo) {
  vec2 w = vWood.xz;
  float px = max(length(fwidth(w)), 1e-4);
  vec3 N = normalize(vWoodN);
  float broad = lbNoise(w * 0.05) * 0.6 + lbNoise(w * 0.17 + 4.0) * 0.4, mid = lbNoise(w * 0.6 + 3.0), fine = lbNoise(w * 3.1);
  float far = smoothstep(0.02, 0.30, px), near = 1.0 - smoothstep(0.018, 0.075, px);
  // ---- turf, tired and yellow at the end of the year
  vec3 turf = texture(uPhoto, vec3(w * 0.43, 0.0)).rgb, turfDat = texture(uPhotoDat, vec3(w * 0.43, 0.0)).rgb, wide = texture(uPhoto, vec3(w * 0.061 + 0.3, 1.0)).rgb;
  float lum = dot(turf, vec3(0.30, 0.60, 0.10)) / 0.125, wl = dot(wide, vec3(0.33)) / 0.12, dry = smoothstep(0.35, 0.75, lbNoise(w * 0.13 + 9.0) + (mid - 0.5) * 0.3);
  vec3 c = mix(turf * vec3(1.05, 0.95, 0.62), vec3(0.190, 0.150, 0.050) * mix(0.5 + 0.5 * lum, 1.0, far), dry * 0.62);
  c *= mix(1.0, 0.7 + 0.3 * wl, 0.8);
  vec3 n = normalize(N + vec3(lbTilt(turfDat).x, 0.0, lbTilt(turfDat).y) * 0.55 * (1.0 - far));
  float rough = 0.95, ao = 1.0, shine = 0.0;
  vec3 dirt = texture(uPhoto, vec3(w / 2.5, 2.0)).rgb, dirtDat = texture(uPhotoDat, vec3(w / 2.5, 2.0)).rgb;
  // ---- leaves: three layers of them where they lie deep, single ones on the grass and the paths
  float fall = smoothstep(0.20, 0.62, vLay.z + (fine - 0.5) * 0.40 + (mid - 0.5) * 0.30), earth = lbEarth(w);
  vec3 rb = lbRibbon(w);
  float trod = 1.0 - smoothstep(-0.9, 0.5, earth + (mid - 0.5) * 1.6), worn = 1.0 - smoothstep(-0.2, 1.4, earth + 0.2 + (mid - 0.5) * 1.7 + (fine - 0.5) * 0.7);
  vec3 soil = dirt * mix(vec3(0.95, 0.76, 0.56), vec3(1.45, 1.12, 0.80), trod) * (0.88 + 0.26 * broad);
  vec3 dn = normalize(vec3(lbTilt(dirtDat).x * mix(0.8, 0.45, trod), 1.0, lbTilt(dirtDat).y * mix(0.8, 0.45, trod)));
  // under the carpet lies last year's, brown
  c = mix(c, soil * vec3(0.72, 0.52, 0.38), fall * 0.9); c = mix(c, soil, worn * 0.94);
  n = normalize(mix(n, dn, max(worn, fall))); rough = mix(rough, 0.90, worn); shine = trod * 0.8;
  float want = mix(mix(0.10, 1.0, fall), 0.09 + 0.10 * fall, trod);
  vec3 mean = mix(vec3(0.200, 0.045, 0.014), vec3(0.290, 0.105, 0.020), smoothstep(0.3, 0.7, lbNoise(w * 0.21 + 3.0))) * (0.75 + 0.5 * mid);
  if (near > 0.0) {
    vec2 t1, t2, t3;
    vec4 a = lbLeaf(w, 3.1, 3.0, t1), b = lbLeaf(w + 0.17, 3.9, 57.0, t2), d = lbLeaf(w - 0.31, 4.7, 101.0, t3);
    // each leaf lies there or not as a whole
    float k = 0.0; vec3 lc = c; vec2 lt = vec2(0.0);
    if (d.a > 0.5 && fall > 0.35 && trod < 0.4) { lc = d.rgb * 0.60; lt = t3; k = 1.0; }
    if (b.a > 0.5 && fract(b.a) < want * 0.95) { lc = b.rgb * 0.82; lt = t2; k = 1.0; }
    if (a.a > 0.5 && fract(a.a) < want * 0.92) { lc = a.rgb; lt = t1; k = 1.0; }
    vec3 leafy = mix(c, lc * (0.72 + 0.4 * fine), k), full = mix(c, mean, want * 0.75);
    c = mix(full, leafy, near); n = normalize(mix(n, normalize(vec3(lt.x, 1.0, lt.y)), k * near)); rough = mix(rough, 0.62, k * near); ao *= 1.0 - 0.26 * (1.0 - k) * fall * near;
  } else c = mix(c, mean, want * 0.75);
  // ---- the shore, blue from the ink
  float stain = 1.0 - smoothstep(-0.3, 2.6, vLay.w + (mid - 0.5) * 2.0 + (fine - 0.5) * 0.9);
  c = mix(c, c * vec3(0.20, 0.26, 0.75) + vec3(0.003, 0.005, 0.020), stain * 0.93); rough = mix(rough, 0.42, stain * stain); shine = max(shine, stain);
  // ---- the ribbon: blue silk with a gold border, lying in folds
  float on = 1.0 - smoothstep(-0.010, 0.012, rb.z);
  if (rb.z < 0.6) {
    float fold = sin(rb.y * 0.74 + sin(rb.x * 1.7) * 0.9), wide2 = sin(rb.y * 0.31 + 2.0 + rb.x * 0.8), weave = sin(rb.y * 190.0) * sin(rb.x * 250.0) * (1.0 - smoothstep(0.004, 0.012, px)), ax = abs(rb.x);
    vec3 silk = mix(vec3(0.016, 0.060, 0.165), vec3(0.030, 0.100, 0.250), 0.5 + 0.35 * fold + 0.15 * wide2) * (1.0 + 0.10 * weave) * (0.86 + 0.22 * mid);
    float gold = (smoothstep(0.795, 0.81, ax) - smoothstep(0.925, 0.94, ax)), line = smoothstep(0.735, 0.742, ax) - smoothstep(0.760, 0.768, ax), dia = step(abs(fract(rb.y * 0.9) - 0.5) + abs(ax - 0.867) * 3.4, 0.24);
    silk = mix(silk, vec3(0.42, 0.250, 0.060) * (0.85 + 0.25 * weave), max(gold * (1.0 - dia * 0.85), line));
    silk *= 1.0 - 0.22 * smoothstep(0.55, 0.85, lbNoise(w * 1.1 + 40.0) * 0.6 + fine * 0.4); // walked on for three hundred years
    vec2 t1; vec4 a = lbLeaf(w, 3.1, 3.0, t1); float k = near * step(1.97 - 0.22 * smoothstep(0.45, 0.65, lbNoise(w * 0.23 + 5.0)), a.a);
    silk = mix(silk, a.rgb, k);
    vec3 sn = normalize(vec3(-rb.x * abs(rb.x) * 0.10, 1.0, -cos(rb.y * 0.74 + sin(rb.x * 1.7) * 0.9) * 0.16 - cos(rb.y * 0.31 + 2.0) * 0.05));
    c = mix(c, silk, on); ao = mix(ao, 1.0, on); n = normalize(mix(n, mix(sn, normalize(vec3(t1.x, 1.0, t1.y)), k), on)); rough = mix(rough, mix(0.46, 0.62, k), on); shine = mix(shine, 0.4, on);
    ao *= 1.0 - 0.5 * (1.0 - on) * exp(-rb.z * 9.0);
  }
  // ---- boulders
  float steep = smoothstep(0.25, 0.75, vLay.x + (fine - 0.5) * 0.4);
  if (steep > 0.0) {
    float s = smoothstep(0.36, 0.64, abs(N.x) / (abs(N.x) + abs(N.z) + 1e-4));
    vec2 a = vec2(vWood.z + 3.1, vWood.y) / 3.6, b = vec2(vWood.x, vWood.y + 1.7) / 3.6, t = w / 3.6;
    vec3 ph = mix(mix(texture(uCliff, vec3(b, 7.0)).rgb, texture(uCliff, vec3(a, 7.0)).rgb, s), texture(uCliff, vec3(t, 7.0)).rgb, smoothstep(0.6, 0.85, N.y));
    vec3 rock = ph * vec3(0.92, 0.90, 0.86) * (0.75 + 0.5 * mid), moss = vec3(0.075, 0.095, 0.030);
    c = mix(c, mix(rock, moss, smoothstep(0.55, 0.78, lbNoise(w * 1.9 + 2.0) + (N.y - 0.7) * 0.5) * 0.7), steep); rough = mix(rough, 0.88, steep);
  }
  ao *= mix(0.30, 1.0, vLay.y);
  for (int i = 0; i < 20; i++) { vec2 k = w - uFeet[i].xy; ao *= 1.0 - 0.55 * exp(-dot(k, k) / (uFeet[i].z * uFeet[i].z)) * step(0.0, N.y) * step(-0.3, vWood.y); }
  // rain: darker everywhere, and it stands in the hollows of the trodden places
  float pool = uDamp * shine * smoothstep(0.55, 0.68, mid * 0.6 + broad * 0.55) * (1.0 - on);
  c *= 1.0 - 0.30 * uDamp;
  rough = mix(mix(rough, rough * 0.55, uDamp), 0.05, pool);
  n = normalize(mix(n, vec3(0.0, 1.0, 0.0), pool * 0.9));
  albedo = c;
  lbN = n; lbRough = rough; lbAo = ao;
}`;

/** People and creatures: where their feet are, and how wide a shade they leave. */
export const libraryFeet = { value: Array.from({ length: 20 }, () => new THREE.Vector3(1e4, 1e4, 0.4)) };
export const libraryDamp = { value: 0 };

function material(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const photos = getSurfaceTextures();
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLay; varying vec3 vWood; varying vec3 vWoodN; varying vec4 vLay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWood = (modelMatrix * vec4(transformed, 1.0)).xyz; vWoodN = objectNormal; vLay = aLay;');
    if (!fine) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}`).replace('#include <map_fragment>', PLAIN_GROUND);
      return;
    }
    Object.assign(shader.uniforms, { uPhoto: photos.colour, uPhotoDat: photos.detail, uCliff: townPhotos.col, uCliffDat: townPhotos.dat, uFeet: libraryFeet, uDamp: libraryDamp });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}\n${FINE_GROUND}`)
      .replace('#include <map_fragment>', 'lbGround(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = lbRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.0;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(lbN, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= lbAo; reflectedLight.indirectSpecular *= lbAo * lbAo; reflectedLight.directDiffuse *= mix(1.0, lbAo, 0.25);')
      // wide flat ground turns grey under the contact shadows (see spareGrass in postfx.ts)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => (fine ? 'pv-library-ground-1' : 'pv-library-ground-plain-1');
  return mat;
}

/** The ink: black with blue in it, as smooth as glass. */
function inkMaterial(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: fine ? 0x04081c : 0x0d1a48, roughness: fine ? 0.045 : 0.16, metalness: 0, envMapIntensity: fine ? 1.15 : 0.8 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uInkTime = inkTime;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vInk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvInk = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vInk; uniform float uInkTime;')
      .replace('#include <normal_fragment_maps>', `{
        vec2 p = vInk; float t = uInkTime;
        vec2 s = 0.020 * vec2(cos(p.x * 0.9 + t * 0.35 + sin(p.y * 0.7) * 1.4), cos(p.y * 1.1 - t * 0.28 + sin(p.x * 0.6 + 2.0) * 1.3)) + 0.010 * vec2(cos(p.x * 2.7 + p.y * 1.9 - t * 0.6), cos(p.y * 3.1 - p.x * 1.4 + t * 0.5));
        normal = normalize((viewMatrix * vec4(normalize(vec3(s.x, 1.0, s.y)), 0.0)).xyz);
      }`);
  };
  mat.customProgramCacheKey = () => `pv-library-ink-${fine ? 1 : 0}`;
  return mat;
}
export const inkTime = { value: 0 };

export interface LibraryGround { group: THREE.Group; dispose(): void }

export function createLibraryGround(phone: boolean): LibraryGround {
  const fine = REALISTIC && townPhotosReady(), mat = material(fine), group = new THREE.Group();
  group.name = 'LibraryGround';
  const cell = fine ? 0.62 : phone ? 1.5 : 1.15, grow = fine ? 1.085 : 1.2, reach = fine ? 220 : 120;
  const xs = gridLines(LAND.minX, LAND.maxX, cell, grow, reach), zs = gridLines(LAND.minZ, LAND.maxZ, cell, grow, reach);
  const nx = xs.length, nz = zs.length, all = nx * nz;
  const high = new Float32Array(all), rock = new Float32Array(all), leaves = new Float32Array(all);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const l = layAt(xs[i], zs[j]), at = j * nx + i;
    high[at] = l.h; rock[at] = l.rock; leaves[at] = l.leaves;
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
  const shelves = [-1, 1].flatMap((s) => { const [a, b] = s < 0 ? SHELF.gapWest : SHELF.gapEast; return [[SHELF.south, b], [a, SHELF.north]].map(([z1, z0]) => ({ x: X + s * (SHELF.face + SHELF.deep / 2 + 0.2), z: Z + (z0 + z1) / 2, w: SHELF.deep, d: z1 - z0 })); });
  const blocks = [
    ...OWL_HOUSES, BOOK_PRESS, DESK, LEAF_PRESS, ...shelves, ...small([[HUSH_TREE.x, HUSH_TREE.z]], 5.0), ...small([[INK_BOTTLE.x, INK_BOTTLE.z]], 5.4), ...small(CANDLES, 1.4), ...LOST_BOOKS.map(([x, z, w, d]) => ({ x, z, w, d })), ...small(QUILLS, 0.4), ...small(LIBRARY_LAMPS, 0.25), ...small(LIBRARY_TREES, 0.6),
    ...[-1, 1].map((s) => ({ x: LEANING_GATE.x + s * (LEANING_GATE.half + 1.3), z: LEANING_GATE.z, w: 1.6, d: LEANING_GATE.long })),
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
      lay.set([rock[at], shade, leaves[at], Math.abs(z - INK_LAKE.z) < 18 && Math.abs(x - INK_LAKE.x) < 40 ? lakeAt(x, z) : 20], k * 4);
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
    m.name = 'LibraryGround';
    m.receiveShadow = true;
    m.castShadow = steep && Math.abs((x0 + x1) / 2 - X) < 80;
    m.renderOrder = 1;
    m.matrixAutoUpdate = false;
    group.add(m);
  }
  // the ink itself: one flat piece, wider than the hollow it fills
  const ink = new THREE.PlaneGeometry(64, 30, 1, 1).rotateX(-Math.PI / 2), wet = inkMaterial(fine), lake = new THREE.Mesh(ink, wet);
  ink.translate(INK_LAKE.x - 2, INK, INK_LAKE.z);
  lake.name = 'InkLake';
  lake.receiveShadow = true;
  lake.renderOrder = 1;
  lake.matrixAutoUpdate = false;
  group.add(lake);
  geos.push(ink);
  return {
    group,
    dispose() {
      for (const g of geos) g.dispose();
      mat.dispose();
      wet.dispose();
    },
  };
}

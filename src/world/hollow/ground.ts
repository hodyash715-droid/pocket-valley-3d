import * as THREE from 'three';
import { ARMCHAIR, GIANTS, HOLLOW_HOUSES, HOLLOW_LAMPS, LIFT_SHAFT, MUSHROOM_BEDS, OLD_UMBRELLA, ORE_CART, RING, RING_CAPS, SKYLIGHTS, SOUP_POT } from '../../data/hollow';
import type { NightLamp } from '../../rendering/nightLight';
import { getSurfaceTextures } from '../../rendering/pbrSurfaces';
import { REALISTIC } from '../../rendering/quality';
import { gridLines } from '../isles/ground';
import { townPhotos, townPhotosReady } from '../town/surfaces';
import { HOLLOW_ROADS, inside, LAND, layAt, roofShape, SQUARE, WATER, X, Z } from './land';

/**
 * Floor, walls and roof of Umber Hollow: dark soil and moss, trodden clay, the round pavement under Old Umbrella,
 * beds of brown and violet rock with threads of gold in it, and the great mushroom laid in the floor of the hall.
 * One material for all of it; computers with the realistic picture get photographed grain and relief.
 */

const f = (n: number): string => n.toFixed(2);

/** Shared by everything of the hollow: time, and the light that falls through the holes in the roof. */
export const hollowLight = { time: { value: 0 }, sky: { value: new THREE.Color(1, 1, 1) } };
/** People and creatures: where their feet are, and how wide a shade they leave. */
export const hollowFeet = { value: Array.from({ length: 20 }, () => new THREE.Vector3(1e4, 1e4, 0.4)) };

/** Places are told from the middle of the region, so that nothing trembles so far from the origin. */
const COMMON = /* glsl */ `
varying vec3 vCave; varying vec3 vCaveN; varying vec4 vLay; varying vec3 vShine; // rock, open air, moss, 1 = overhead
uniform vec3 uSkyIn;
float uhHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float uhNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(uhHash(i), uhHash(i + vec2(1.0, 0.0)), f.x), mix(uhHash(i + vec2(0.0, 1.0)), uhHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float uhBox(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float uhRoad(vec2 o) {
  float r = 1e3;
  ${HOLLOW_ROADS.map(([x, z, w, d]) => `r = min(r, uhBox(o, vec2(${f(x - X)}, ${f(z - Z)}), vec2(${f(w - 0.5)}, ${f(d - 0.5)})) - 0.5);`).join('\n  ')}
  return r;
}
/** Stones laid in rings: x = distance to the joint, y = the stone's own number, z = the ring. */
vec3 uhRings(vec2 p, float wide) {
  float r = length(p) / wide, ring = floor(r), n = max(5.0, floor((ring + 0.5) * 6.2831853 * 0.72));
  float a = (atan(p.x, p.y) / 6.2831853 + 0.5) * n + uhHash(vec2(ring, 3.0));
  float e = min(0.5 - abs(fract(r) - 0.5), (0.5 - abs(fract(a) - 0.5)) * (ring + 0.5) * 6.2831853 / n);
  return vec3(e * wide, uhHash(vec2(floor(a), ring + 7.0)), ring);
}
/** The square of the village: rgb, and in w how far a point lies inside it. */
vec4 uhSquare(vec2 o, float grain, float px, out float joint) {
  vec2 p = o - vec2(${f(SQUARE.x - X)}, ${f(SQUARE.z - Z)});
  float r = length(p);
  joint = 0.0;
  float in_ = 1.0 - smoothstep(-0.35, 0.25, r - ${f(SQUARE.r)} + (grain - 0.5) * 1.4);
  if (in_ <= 0.0) return vec4(0.0);
  vec3 q = uhRings(p, 0.62);
  vec3 c = mix(vec3(0.165, 0.125, 0.098), vec3(0.265, 0.205, 0.155), q.y);
  if (mod(q.z, 5.0) > 3.5) c = mix(vec3(0.135, 0.165, 0.165), vec3(0.190, 0.225, 0.215), q.y);
  joint = (1.0 - smoothstep(0.018, 0.045 + px, q.x)) * (1.0 - smoothstep(0.06, 0.35, px));
  return vec4(c, in_);
}
/** The floor of the hall: a mushroom seen from below, gills all round, in a ring of small caps. */
vec4 uhHall(vec2 o, float grain, float px, out float joint) {
  vec2 p = o - vec2(${f(RING.x - X)}, ${f(RING.z - Z)});
  float r = length(p), a = atan(p.x, p.y), aa = px * 1.2 + 0.010;
  joint = 0.0;
  float in_ = 1.0 - smoothstep(-0.4, 0.3, r - 13.2 + (grain - 0.5) * 2.2);
  if (in_ <= 0.0) return vec4(0.0);
  vec3 q = uhRings(p, 0.95);
  vec3 c = mix(vec3(0.125, 0.105, 0.098), vec3(0.205, 0.172, 0.150), q.y);
  joint = (1.0 - smoothstep(0.018, 0.045 + px, q.x)) * (1.0 - smoothstep(0.06, 0.35, px));
  vec3 cream = vec3(0.56, 0.47, 0.34), rust = vec3(0.400, 0.105, 0.045), teal = vec3(0.030, 0.205, 0.190), gold = vec3(0.58, 0.35, 0.085), deep = vec3(0.050, 0.030, 0.030);
  if (r < 9.3) {
    // gills: long ones and short ones between them
    float n = 48.0, k = a / 6.2831853 * n, id = floor(k), side = abs(fract(k) - 0.5) * 2.0, wide = r * 6.2831853 / n;
    float longer = mod(id, 2.0) < 0.5 ? 2.1 : 4.4;
    vec3 m = mix(deep, mod(id, 4.0) < 1.5 ? cream : mix(cream, gold, 0.45), smoothstep(longer - aa, longer + aa, r) * (1.0 - smoothstep(1.0 - 0.16 - aa / wide, 1.0 - 0.16 + aa / wide, side)));
    m = mix(m, mix(m, rust, 0.6), smoothstep(5.0, 7.2, r) * step(longer, r));
    // the foot of the stem in the middle, with a paw in it: four claws and a palm
    vec3 mid = mix(cream, gold, 0.25);
    float paw = length((p - vec2(0.0, 0.34)) * vec2(0.86, 1.0)) - 0.62;
    for (int i = 0; i < 4; i++) { float t = (float(i) - 1.5) * 0.44; vec2 h = vec2(sin(t), -cos(t)); vec2 g = p - vec2(0.0, 0.34); float u = clamp(dot(g, h), 0.75, 1.42); paw = min(paw, length(g - h * u) - 0.155 * (1.62 - u)); }
    mid = mix(mid, rust * 0.8, 1.0 - smoothstep(-aa, aa, paw));
    m = mix(m, mid, 1.0 - smoothstep(1.86 - aa, 1.86 + aa, r));
    m = mix(m, gold, 1.0 - smoothstep(0.05, 0.07 + aa, abs(r - 1.95)));
    // the rim of the cap, and small caps with white spots all round
    m = mix(m, teal, smoothstep(7.35 - aa, 7.35 + aa, r));
    m = mix(m, gold, 1.0 - smoothstep(0.05, 0.07 + aa, min(abs(r - 7.35), abs(r - 9.2))));
    float u = a / 6.2831853 * 20.0, bx = (fract(u) - 0.5) * 8.28 * 6.2831853 / 20.0, by = r - 8.20;
    float cap = max(length(vec2(bx * 0.92, by + 0.10)) - 0.62, -(by + 0.12)), stem = max(abs(bx) - 0.13 - 0.05 * by, max(by + 0.10, -(by + 0.66)));
    m = mix(m, cream, 1.0 - smoothstep(-aa, aa, stem));
    m = mix(m, mod(floor(u), 2.0) < 0.5 ? rust * 1.25 : gold, 1.0 - smoothstep(-aa, aa, cap));
    float dot_ = min(length(vec2(abs(bx) - 0.24, by - 0.12)) - 0.075, length(vec2(bx, by - 0.30)) - 0.085);
    m = mix(m, vec3(0.70, 0.66, 0.56), 1.0 - smoothstep(-aa, aa, dot_));
    c = mix(c, m, 1.0 - smoothstep(9.2 - aa, 9.2 + aa, r));
    // small tiles hold the picture together
    vec2 t = vec2(a * floor(r * 5.0 + 1.0), r * 5.0), tile = abs(fract(t) - 0.5);
    float seen = 1.0 - smoothstep(0.02, 0.10, px);
    joint = max(tile.x, tile.y) > 0.455 ? 0.5 * seen : 0.0;
    c *= mix(1.0, 0.80 + 0.34 * uhHash(floor(t) + 7.0), 0.3 + 0.7 * seen);
  }
  return vec4(c, in_);
}
/** What the sky throws through the holes in the roof. */
vec3 uhShaft(vec3 at, vec3 n) {
  float d = 0.0;
  ${SKYLIGHTS.map(([x, z, r]) => `{ float q = length(at.xz - vec2(${f(x - X)}, ${f(z - Z)})) + (uhNoise(at.xz * 0.9) - 0.5) * 1.1; d += (1.0 - smoothstep(${f(r - 1.3)}, ${f(r + 1.2)}, q)) * (0.25 + 0.75 * max(n.y, 0.0)) + 0.14 * (1.0 - smoothstep(${f(r)}, ${f(r + 9)}, q)); }`).join('\n  ')}
  return d * uSkyIn;
}
/** Beds of rock, one on the other, brown and violet. */
vec3 uhRock(vec3 at, float along, float mid, out float vein) {
  float wave = at.y * 0.55 + (uhNoise(vec2(along * 0.07, 2.0)) - 0.5) * 4.0, bed = uhNoise(vec2(wave, 5.0 + along * 0.010));
  vec3 rock = mix(vec3(0.150, 0.108, 0.088), vec3(0.265, 0.195, 0.150), uhNoise(vec2(at.y * 1.4 + mid, along * 0.10)));
  rock = mix(rock, vec3(0.185, 0.120, 0.190), smoothstep(0.50, 0.64, bed) * 0.75);
  rock = mix(rock, vec3(0.105, 0.150, 0.165), smoothstep(0.72, 0.80, bed) * 0.70);
  // threads of gold
  float line = abs(uhNoise(vec2(along * 0.33, at.y * 0.42) + 31.0) * 0.65 + uhNoise(vec2(along * 1.1, at.y * 1.3) + 9.0) * 0.35 - 0.5);
  vein = smoothstep(0.012, 0.004, line) * smoothstep(0.55, 0.75, uhNoise(vec2(along * 0.06, at.y * 0.11) + 50.0)) * (1.0 - vLay.w);
  return rock;
}
`;

const PLAIN_GROUND = /* glsl */ `
{
  vec2 o = vCave.xz;
  vec3 n = normalize(vCaveN);
  float broad = uhNoise(o * 0.09), mid = uhNoise(o * 0.6 + 3.0), fine = uhNoise(o * 2.6), px = max(length(fwidth(o)), 1e-4), j1 = 0.0, j2 = 0.0, vein = 0.0;
  vec3 c = mix(vec3(0.225, 0.150, 0.110), vec3(0.325, 0.225, 0.160), fine * 0.5 + broad * 0.5);
  vec3 moss = mix(vec3(0.115, 0.235, 0.175), vec3(0.225, 0.390, 0.250), fine * 0.6 + broad * 0.4);
  float road = uhRoad(o) + (mid - 0.5) * 1.1;
  c = mix(c, moss, smoothstep(0.35, 0.60, vLay.z + (mid - 0.5) * 0.5) * smoothstep(-0.2, 0.9, road));
  c = mix(c, vec3(0.500, 0.375, 0.265) * (0.92 + 0.14 * fine), 1.0 - smoothstep(-0.5, 0.35, road));
  vec4 q = uhSquare(o, mid, px, j1), h = uhHall(o, mid, px, j2);
  c = mix(c, q.rgb * 1.9 * (1.0 - 0.45 * j1), q.a);
  c = mix(c, h.rgb * 1.7 * (1.0 - 0.45 * j2), h.a * step(o.y, -90.0));
  c = mix(c, vec3(0.10, 0.12, 0.13), smoothstep(${f(WATER + 0.16)}, ${f(WATER - 0.05)}, vCave.y));
  float s = step(0.5, abs(n.x) / (abs(n.x) + abs(n.z) + 1e-4)), along = mix(vCave.x, vCave.z, s);
  vec3 rock = uhRock(vCave, mix(along, vCave.x + vCave.z, vLay.w), mid, vein) * 1.75;
  rock = mix(rock, vec3(0.95, 0.68, 0.22), vein * 0.7);
  c = mix(c, rock, smoothstep(0.35, 0.65, vLay.x));
  diffuseColor.rgb = c * mix(0.45, 1.0, vLay.y);
}`;

const FINE_GROUND = /* glsl */ `
uniform highp sampler2DArray uPhoto; uniform highp sampler2DArray uPhotoDat; uniform highp sampler2DArray uCliff; uniform highp sampler2DArray uCliffDat;
uniform vec3 uFeet[20]; uniform vec2 uMid;
vec3 uhN; float uhRough; float uhAo; float uhGold;
void uhGround(inout vec3 albedo) {
  vec2 o = vCave.xz;
  float px = max(length(fwidth(o)), 1e-4), near = 1.0 - smoothstep(0.02, 0.12, px), j1 = 0.0, j2 = 0.0;
  vec3 N = normalize(vCaveN);
  float broad = uhNoise(o * 0.07) * 0.6 + uhNoise(o * 0.19 + 4.0) * 0.4, mid = uhNoise(o * 0.6 + 3.0), fine = uhNoise(o * 3.1), tiny = uhNoise(o * 11.0);
  // ---- soil: dark and crumbly, damp in patches
  vec3 ph = texture(uPhoto, vec3(o / 2.4, 2.0)).rgb, pd = texture(uPhotoDat, vec3(o / 2.4, 2.0)).rgb;
  float lum = dot(ph, vec3(0.33)) / 0.17;
  vec3 c = mix(vec3(0.052, 0.036, 0.028), vec3(0.118, 0.082, 0.060), broad * 0.5 + fine * 0.5) * mix(1.0, lum, 0.8);
  vec3 n = normalize(N + vec3(pd.x - 0.5, 0.0, 0.5 - pd.y) * 1.3 + vec3(uhNoise(o * 5.0) - 0.5, 0.0, uhNoise(o.yx * 5.0 + 3.0) - 0.5) * 0.5 * near);
  float damp = smoothstep(0.50, 0.72, mid * 0.6 + broad * 0.5), rough = mix(0.95, 0.45, damp * 0.8), ao = 1.0;
  c *= 1.0 - 0.30 * damp;
  // ---- moss, deep green with a breath of blue
  float road = uhRoad(o) + (mid - 0.5) * 1.3 + (fine - 0.5) * 0.4;
  float moss = smoothstep(0.38, 0.60, vLay.z + (mid - 0.5) * 0.5 + (fine - 0.5) * 0.35) * smoothstep(-0.3, 0.9, road);
  vec3 turf = texture(uPhoto, vec3(o * 0.62, 0.0)).rgb, td = texture(uPhotoDat, vec3(o * 0.62, 0.0)).rgb;
  float pile = uhNoise(o * 26.0) * 0.6 + uhNoise(o * 9.0) * 0.4;
  vec3 green = mix(vec3(0.028, 0.062, 0.046), vec3(0.092, 0.168, 0.092), pile) * mix(1.0, dot(turf, vec3(0.33)) / 0.12, 0.35);
  c = mix(c, green, moss * 0.94);
  n = normalize(mix(n, normalize(N + vec3(td.x - 0.5, 0.0, 0.5 - td.y) * 1.1 + vec3(uhNoise(o * 21.0) - 0.5, 0.0, uhNoise(o.yx * 21.0) - 0.5) * 1.1 * near), moss));
  rough = mix(rough, 0.97, moss);
  // ---- trodden clay
  float trod = 1.0 - smoothstep(-0.7, 0.4, road);
  vec3 clay = mix(vec3(0.150, 0.106, 0.076), vec3(0.225, 0.165, 0.118), mid * 0.5 + fine * 0.5) * mix(1.0, lum, 0.6);
  c = mix(c, clay, trod * 0.9);
  n = normalize(mix(n, normalize(N + vec3(pd.x - 0.5, 0.0, 0.5 - pd.y) * 0.7), trod));
  rough = mix(rough, 0.82, trod);
  // ---- stones laid by paws: under Old Umbrella, and in the hall
  vec4 sq = uhSquare(o, mid, px, j1), ha = uhHall(o, mid, px, j2);
  ha.a *= step(o.y, -90.0);
  float laid = max(sq.a, ha.a) * step(abs(vCave.y), 0.3);
  if (laid > 0.0) {
    float joint = sq.a > ha.a ? j1 : j2;
    vec3 col = sq.a > ha.a ? sq.rgb : ha.rgb;
    vec3 cp = texture(uCliff, vec3(o / 2.9, 7.0)).rgb, cd = texture(uCliffDat, vec3(o / 2.9, 7.0)).rgb;
    col *= mix(1.0, dot(cp, vec3(0.33)) / 0.34, 0.55) * (0.88 + 0.24 * tiny);
    col = mix(col, vec3(0.030, 0.026, 0.020), joint * 0.85);
    c = mix(c, col, laid);
    n = normalize(mix(n, normalize(vec3((cd.x - 0.5) * 0.30, 1.0, (0.5 - cd.y) * 0.30)), laid));
    rough = mix(rough, mix(0.42 + 0.25 * cd.b + 0.3 * joint, 0.36 + 0.25 * mid, ha.a), laid);
  }
  // ---- the shore: wet, then the bed of the lake
  float line = smoothstep(${f(WATER + 0.22)}, ${f(WATER)}, vCave.y + (fine - 0.5) * 0.08) * (1.0 - vLay.w);
  c *= mix(1.0, 0.42, line); rough = mix(rough, mix(0.34, 0.62, smoothstep(0.004, 0.03, px)), line);
  // ---- rock: walls and roof
  float k = smoothstep(0.30, 0.70, vLay.x + (fine - 0.5) * 0.35);
  uhGold = 0.0;
  if (k > 0.0) {
    float s = smoothstep(0.36, 0.64, abs(N.x) / (abs(N.x) + abs(N.z) + 1e-4)), lies = smoothstep(0.62, 0.90, abs(N.y)), vein;
    vec2 a = vec2(vCave.z + 3.1, vCave.y) / 4.8, b = vec2(vCave.x, vCave.y + 1.7) / 4.8, t = o / 5.3;
    vec3 cp = mix(mix(texture(uCliff, vec3(b, 7.0)).rgb, texture(uCliff, vec3(a, 7.0)).rgb, s), texture(uCliff, vec3(t, 7.0)).rgb, lies);
    vec3 da = texture(uCliffDat, vec3(a, 7.0)).rgb, db = texture(uCliffDat, vec3(b, 7.0)).rgb, dt = texture(uCliffDat, vec3(t, 7.0)).rgb;
    float along = mix(mix(vCave.x, vCave.z, s), vCave.x * 0.8 + vCave.z * 0.6, lies), big = dot(cp, vec3(0.33)) / 0.34;
    vec2 q = mix(s > 0.5 ? a : b, t, step(0.5, lies)) * 4.7;
    float close_ = dot(texture(uCliff, vec3(q, 7.0)).rgb, vec3(0.33)) / 0.34;
    vec3 rock = uhRock(vCave, along, mid, vein) * 0.72 * mix(0.35, 1.0, big) * mix(1.0, close_, 0.55);
    // water that ran down for ten thousand years left curtains of pale stone
    float flow = smoothstep(0.56, 0.78, uhNoise(vec2(along * 0.7, 1.5 + vCave.y * 0.05)) * 0.75 + 0.25 * uhNoise(vec2(along * 4.0, vCave.y * 0.2))) * (1.0 - lies);
    rock = mix(rock, vec3(0.300, 0.225, 0.160) * mix(0.7, 1.15, uhNoise(vec2(along * 7.0, vCave.y * 0.35))) * mix(1.0, big, 0.4), flow * 0.75);
    float creep = smoothstep(0.50, 0.72, N.y * 0.6 + (mid - 0.5) * 0.7 + (fine - 0.5) * 0.4 + 0.30 * smoothstep(5.0, 0.0, vCave.y)) * (1.0 - vLay.w);
    rock = mix(rock, green * 0.9, creep * 0.85);
    rock = mix(rock, vec3(0.80, 0.52, 0.16), vein * 0.8);
    vec2 d = mix(db.xy, da.xy, s) * 2.0 - 1.0;
    vec3 bend = mix(vec3(d.x * sign(N.z), d.y, 0.0), vec3(0.0, d.y, -d.x * sign(N.x)), s);
    vec3 rn = normalize(N + bend * 1.0 * (1.0 - lies) + vec3(dt.x - 0.5, 0.0, 0.5 - dt.y) * 1.6 * lies);
    uhGold = vein * k;
    c = mix(c, rock, k); n = normalize(mix(n, rn, k));
    rough = mix(rough, mix(mix(0.86, 0.40, flow), 0.30, vein), k);
  }
  ao *= mix(0.26, 1.0, vLay.y);
  for (int i = 0; i < 20; i++) { vec2 q = o + uMid - uFeet[i].xy; ao *= 1.0 - 0.55 * exp(-dot(q, q) / (uFeet[i].z * uFeet[i].z)) * step(0.0, N.y) * step(-0.3, vCave.y) * (1.0 - vLay.w); }
  albedo = c;
  uhN = n; uhRough = rough; uhAo = ao;
}`;

/** `mirrored` = as seen in the lake: only what stands above the water. */
function material(fine: boolean, mirrored = false): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  // computers: what lies deep in the black water fades into the dark, not into the grey air of the cave
  mat.fog = !(mirrored && fine);
  const photos = getSurfaceTextures();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSkyIn = hollowLight.sky;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLay; attribute vec3 aShine; varying vec3 vCave; varying vec3 vCaveN; varying vec4 vLay; varying vec3 vShine;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvCave = position - vec3(${f(X)}, 0.0, ${f(Z)}); vCaveN = objectNormal; vLay = aLay; vShine = aShine;`);
    if (mirrored) shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (vCave.y < ${f(WATER)}) discard;`);
    // the bed ends in an even line where the water gets too dark to see it
    else if (fine) shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (vCave.y < ${f(WATER - 0.3)} && vLay.w < 0.5) discard;`);
    const light = 'reflectedLight.directDiffuse += diffuseColor.rgb * uhShaft(vCave, normalize(vCaveN)) * (1.0 - 0.65 * vLay.w);';
    if (!fine) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${COMMON}`)
        .replace('#include <map_fragment>', PLAIN_GROUND)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${light}\nreflectedLight.indirectDiffuse += diffuseColor.rgb * vShine;`);
      return;
    }
    Object.assign(shader.uniforms, { uPhoto: photos.colour, uPhotoDat: photos.detail, uCliff: townPhotos.col, uCliffDat: townPhotos.dat, uFeet: hollowFeet, uMid: { value: new THREE.Vector2(X, Z) } });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}\n${FINE_GROUND}`)
      .replace('#include <map_fragment>', 'uhGround(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = uhRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = uhGold * 0.8;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(uhN, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= uhAo; reflectedLight.indirectSpecular *= uhAo * uhAo; reflectedLight.directDiffuse *= mix(1.0, uhAo, 0.25);\n${light}`)
      // wide flat ground turns grey under the contact shadows (see spareGrass in postfx.ts)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
    if (mirrored) shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', 'gl_FragColor.rgb *= exp(-length(vViewPosition) * 0.022);');
  };
  mat.customProgramCacheKey = () => `pv-hollow-ground-${fine ? 1 : 0}-${mirrored ? 1 : 0}`;
  return mat;
}

export interface HollowGround { group: THREE.Group; /** What is mirrored in the lake: walls and roof round it. */ shore: THREE.Mesh[]; /** How they look there. */ mirrored: THREE.Material; dispose(): void }

/** `glow` = everything that shines, for looks without the map of lamplight. */
export function createHollowGround(phone: boolean, glow: readonly NightLamp[]): HollowGround {
  const fine = REALISTIC && townPhotosReady(), mat = material(fine), mirrored = material(fine, true), group = new THREE.Group(), geos: THREE.BufferGeometry[] = [], shore: THREE.Mesh[] = [];
  group.name = 'HollowGround';
  const cell = fine ? 0.62 : phone ? 1.4 : 1.1;
  const xs = gridLines(LAND.minX, LAND.maxX, cell, 1.2, 1), zs = gridLines(LAND.minZ, LAND.maxZ, cell, 1.2, 1), nx = xs.length, nz = zs.length, all = nx * nz;
  const high = new Float32Array(all), rock = new Float32Array(all), moss = new Float32Array(all), deep = new Float32Array(all), over = new Float32Array(all);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const at = j * nx + i, s = inside(xs[i], zs[j]);
    deep[at] = s;
    if (s < -6) { high[at] = 20; rock[at] = 1; over[at] = 5; continue; }
    const l = layAt(xs[i], zs[j]);
    high[at] = l.h; rock[at] = l.rock; moss[at] = l.moss; over[at] = roofShape(xs[i], zs[j]);
  }
  // the ring of a hole in the roof: corners of the grid near it move onto it
  const hole = new Uint8Array(all), rx = new Float32Array(all), rz = new Float32Array(all);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const at = j * nx + i;
    rx[at] = xs[i]; rz[at] = zs[j];
    for (const [hx, hz, r] of SKYLIGHTS) {
      const d = Math.hypot(xs[i] - hx, zs[j] - hz);
      if (Math.abs(d - r) < cell * 0.71 && d > 0.01) { rx[at] = hx + ((xs[i] - hx) / d) * r; rz[at] = hz + ((zs[j] - hz) / d) * r; hole[at] = 1; over[at] = roofShape(rx[at], rz[at]); } else if (d < r) hole[at] = 1;
    }
  }
  const lights = fine ? [] : glow, shine = (x: number, y: number, z: number): [number, number, number] => {
    const c: [number, number, number] = [0, 0, 0];
    for (const l of lights) {
      const d = Math.hypot(x - l.x, y - l.y, z - l.z) / l.reach;
      if (d >= 1) continue;
      const k = (1 - d * d) ** 2 * 0.13;
      for (let i = 0; i < 3; i++) c[i] += l.light[i] * k;
    }
    const over = Math.max(1, Math.max(...c) / 0.72) ** 0.7;
    return [c[0] / over, c[1] / over, c[2] / over];
  };
  const small = (list: readonly (readonly [number, number])[], w: number) => list.map(([x, z]) => ({ x, z, w, d: w }));
  const blocks = [...HOLLOW_HOUSES, ...MUSHROOM_BEDS, ORE_CART, ARMCHAIR, { ...LIFT_SHAFT, w: 5, d: 2 }, ...[OLD_UMBRELLA, SOUP_POT, ...GIANTS, ...RING_CAPS].map((q) => ({ x: q.x, z: q.z, w: q.r * 1.5, d: q.r * 1.5 })), ...small(HOLLOW_LAMPS, 0.3)];
  const per = fine ? 34 : 24, n = new THREE.Vector3();
  for (const roof of [false, true]) {
    const y = roof ? over : high;
    const span = Math.max(1, Math.round(2.4 / cell));
    for (let pj = 0; pj < nz - 1; pj += per) for (let pi = 0; pi < nx - 1; pi += per) {
      const w = Math.min(per, nx - 1 - pi), d = Math.min(per, nz - 1 - pj), count = (w + 1) * (d + 1);
      let any = false;
      for (let j = pj; j <= pj + d && !any; j++) for (let i = pi; i <= pi + w; i++) if (deep[j * nx + i] > -4.2) { any = true; break; }
      if (!any) continue;
      const pos = new Float32Array(count * 3), nrm = new Float32Array(count * 3), lay = new Float32Array(count * 4), sun = new Float32Array(count * 3);
      const x0 = xs[pi], x1 = xs[pi + w], z0 = zs[pj], z1 = zs[pj + d], here = blocks.filter((q) => q.x + q.w / 2 > x0 - 2 && q.x - q.w / 2 < x1 + 2 && q.z + q.d / 2 > z0 - 2 && q.z - q.d / 2 < z1 + 2);
      let k = 0;
      for (let j = pj; j <= pj + d; j++) for (let i = pi; i <= pi + w; i++, k++) {
        const at = j * nx + i, l = Math.max(0, i - 1), r = Math.min(nx - 1, i + 1), t = Math.max(0, j - 1), b = Math.min(nz - 1, j + 1);
        n.set(-(y[j * nx + r] - y[j * nx + l]) / (xs[r] - xs[l]), 1, -(y[b * nx + i] - y[t * nx + i]) / (zs[b] - zs[t])).normalize();
        if (roof) n.negate();
        const x = roof ? rx[at] : xs[i], z = roof ? rz[at] : zs[j];
        pos.set([x, y[at], z], k * 3);
        nrm.set([n.x, n.y, n.z], k * 3);
        // how much open air a point sees: against the floor or the roof round it, and against the rock on the other side
        let more = 0;
        for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) for (const m of [1, 2]) {
          const q = Math.min(nz - 1, Math.max(0, j + Math.round((c * span * m) / 2))) * nx + Math.min(nx - 1, Math.max(0, i + Math.round((a * span * m) / 2)));
          more += Math.min(1, Math.max(0, roof ? y[at] - y[q] : y[q] - y[at]) / (2.2 * m));
        }
        let shade = 1 - 0.66 * Math.min(1, more / 9);
        shade *= 0.45 + 0.55 * Math.min(1, Math.max(0, over[at] - high[at]) / 6);
        if (roof) shade *= 0.80;
        else for (const q of here) {
          const e = Math.hypot(Math.max(0, Math.abs(x - q.x) - q.w / 2), Math.max(0, Math.abs(z - q.z) - q.d / 2));
          if (e < 1.4) shade *= 0.62 + 0.38 * (e / 1.4);
        }
        lay.set([roof ? 1 : rock[at], shade, moss[at], roof ? 1 : 0], k * 4);
        if (lights.length) sun.set(shine(x, y[at], z), k * 3);
      }
      const idx: number[] = [];
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
        const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, e = c + 1, g = (pj + j) * nx + pi + i, q = [g, g + 1, g + nx, g + nx + 1];
        if (q.every((v) => deep[v] < -3.4)) continue;
        if (!roof && q.every((v) => high[v] > over[v] + 0.8)) continue; // floor that has gone up behind the roof
        if (!roof && q.every((v) => high[v] < WATER - (fine ? 0.9 : 0.4))) continue; // the lake is too dark to see its bed
        if (roof && q.every((v) => over[v] < high[v] - 0.8)) continue;
        const tris = Math.abs(pos[a * 3 + 1] - pos[e * 3 + 1]) < Math.abs(pos[b * 3 + 1] - pos[c * 3 + 1]) ? [[a, c, e], [a, e, b]] : [[a, c, b], [b, c, e]];
        const own = new Map([[a, q[0]], [b, q[1]], [c, q[2]], [e, q[3]]]);
        for (const [p, s, t] of tris) {
          if (roof && [p, s, t].every((v) => hole[own.get(v)!])) continue;
          if (roof) idx.push(p, t, s); else idx.push(p, s, t);
        }
      }
      if (!idx.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      g.setAttribute('aLay', new THREE.BufferAttribute(lay, 4));
      g.setAttribute('aShine', new THREE.BufferAttribute(sun, 3));
      g.setIndex(idx);
      g.computeBoundingSphere();
      geos.push(g);
      const m = new THREE.Mesh(g, mat);
      m.name = roof ? 'HollowRoof' : 'HollowGround';
      m.receiveShadow = true;
      m.renderOrder = 1;
      m.matrixAutoUpdate = false;
      group.add(m);
      if (z0 < Z - 40 && z1 > Z - 100) shore.push(m);
    }
  }
  // ---- the shafts up to the open sky
  {
    const pos: number[] = [], nrm: number[] = [], lay: number[] = [], sun: number[] = [], many = fine ? 40 : 18, rows = fine ? 9 : 4;
    for (const [hx, hz, r] of SKYLIGHTS) {
      const at = (i: number, k: number): THREE.Vector3 => {
        const a = (i / many) * Math.PI * 2, t = k / rows, x = hx + Math.sin(a) * r, z = hz + Math.cos(a) * r, wob = 1 + (t > 0 ? 0.10 * Math.sin(a * 3 + t * 5) + 0.07 * Math.sin(a * 7 + t * 9) - 0.10 * t : 0);
        return new THREE.Vector3(hx + (x - hx) * wob, roofShape(x, z) + t * 9, hz + (z - hz) * wob);
      };
      for (let k = 0; k < rows; k++) for (let i = 0; i < many; i++) {
        const q = [at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)];
        for (const v of [0, 1, 2, 0, 2, 3]) {
          const p = q[v], o = new THREE.Vector3(hx - p.x, -0.6, hz - p.z).normalize();
          pos.push(p.x, p.y, p.z); nrm.push(o.x, o.y, o.z); lay.push(1, 0.85, 0, 1); sun.push(0, 0, 0);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('aLay', new THREE.Float32BufferAttribute(lay, 4));
    g.setAttribute('aShine', new THREE.Float32BufferAttribute(sun, 3));
    geos.push(g);
    const m = new THREE.Mesh(g, mat);
    m.name = 'HollowShafts';
    m.matrixAutoUpdate = false;
    group.add(m);
    shore.push(m);
  }
  return {
    group,
    shore,
    mirrored,
    dispose() {
      for (const g of geos) g.dispose();
      mat.dispose();
      mirrored.dispose();
    },
  };
}

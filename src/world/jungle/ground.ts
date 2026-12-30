import * as THREE from 'three';
import { COURT_PILLARS, DRUM_STAND, HALL_PILLARS, JUNGLE_GIANTS, JUNGLE_HOUSES, JUNGLE_LAMPS, JUNGLE_LAND, JUNGLE_PATCHES, JUNGLE_ROCKS, JUNGLE_STALL, JUNGLE_STATUES, LOOM, TEMPLE_HALL } from '../../data/jungle';
import { REALISTIC } from '../../rendering/quality';
import { getSurfaceTextures } from '../../rendering/pbrSurfaces';
import { townPhotos, townPhotosReady } from '../town/surfaces';
import { gridLines } from '../isles/ground';
import { JUNGLE_ROADS, LAND, layAt, RIVER, X, Z } from './land';

/**
 * The ground of the Emerald Deep in one piece: leaf litter and moss, trodden earth, dark wet rock down to the
 * river, and the hewn stone of the temple with the wheel of leaves in the floor of its hall.
 * One material for all of it; computers with the realistic picture get photographed grain and relief.
 */

const f = (n: number): string => n.toFixed(2);
const H = TEMPLE_HALL;
export const jungleLight = { time: { value: 0 } };
const EARTHY = JUNGLE_PATCHES.filter((p) => p.zone === 'root-court');
const { court: C, hall: HL } = JUNGLE_LAND;

const COMMON = /* glsl */ `
varying vec3 vEarth; varying vec3 vEarthN; varying vec4 vLay; // bare rock, open sky, hewn stone, river bed
float jgHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float jgNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(jgHash(i), jgHash(i + vec2(1.0, 0.0)), f.x), mix(jgHash(i + vec2(0.0, 1.0)), jgHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float jgBox(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float jgRoad(vec2 w) {
  float r = length((w - vec2(${f(X)}, ${f(Z + 14)})) * vec2(0.75, 1.0)) - 3.6;
${JUNGLE_ROADS.map(([x, z, a, b]) => `  r = min(r, jgBox(w, vec2(${f(x)}, ${f(z)}), vec2(${f(a * 0.8)}, ${f(b * 0.96)})));`).join('\n')}
  return r;
}
/** Where the slabs are gone and the wood has come back into the court. */
float jgEarth(vec2 w) {
  float r = 1e3;
${EARTHY.map((p) => `  r = min(r, jgBox(w, vec2(${f(p.x)}, ${f(p.z)}), vec2(${f(p.w / 2 - 0.4)}, ${f(p.d / 2 - 0.4)})));`).join('\n')}
  return r;
}
/** A leaf in a wheel of n: x = signed distance (rough), y = -1..1 across, z = 0..1 along. */
vec3 jgLeaf(float a, float r, float n, float off, float r0, float r1, float wide) {
  float s = 6.2831853 / n, k = (fract(a / s + off) - 0.5) * s, y = k * r, t = clamp((r - r0) / (r1 - r0), 0.0, 1.0);
  float w = wide * pow(sin(3.14159 * pow(t, 0.72)), 0.85);
  return vec3(max(abs(y) - w, max(r0 - r, r - r1)), y / max(w, 1e-3), t);
}
/** The wheel in the floor of the hall: rings of heartwood, twelve leaves, a wreath of roots. */
vec3 jgWheel(vec2 p, float px) {
  float r = length(p), a = atan(p.x, p.y), aa = px * 1.2 + 0.012;
  vec3 cream = vec3(0.58, 0.52, 0.38), jade = vec3(0.040, 0.250, 0.130), moss = vec3(0.150, 0.270, 0.060), deep = vec3(0.012, 0.062, 0.044), ochre = vec3(0.50, 0.250, 0.055), gold = vec3(0.62, 0.38, 0.09), red = vec3(0.36, 0.070, 0.035);
  vec3 m = deep;
  vec3 q = jgLeaf(a, r, 12.0, 0.0, 1.9, 5.15, 0.74), b = jgLeaf(a, r, 12.0, 0.5, 3.0, 6.05, 0.62);
  vec3 lb = mix(ochre, gold, smoothstep(-0.2, 0.6, b.y)) * (0.8 + 0.3 * step(0.5, fract(b.z * 7.0 + abs(b.y) * 0.9)));
  m = mix(m, lb, 1.0 - smoothstep(-aa, aa, b.x));
  m = mix(m, cream, (1.0 - smoothstep(0.03, 0.05 + aa, abs(b.x + 0.02))));
  vec3 la = mix(jade, moss, smoothstep(-0.05, 0.05, q.y)) * (0.86 + 0.34 * step(0.5, fract(q.z * 9.0 + abs(q.y) * 1.1)));
  m = mix(m, deep, 1.0 - smoothstep(0.05, 0.08 + aa, q.x));
  m = mix(m, la, 1.0 - smoothstep(-aa, aa, q.x));
  m = mix(m, cream, (1.0 - smoothstep(0.028, 0.045 + aa, abs(q.y) * 0.5)) * (1.0 - smoothstep(-aa, aa, q.x)));
  // heartwood: rings that are not quite round
  float w = r + 0.05 * sin(a * 3.0 + 1.0) + 0.03 * sin(a * 7.0);
  vec3 wood = mix(red, ochre, 0.5 + 0.5 * sin(w * 19.0)) * (0.85 + 0.25 * step(0.5, fract(a * 6.0 / 6.2831853 + floor(w * 3.0) * 0.37)));
  m = mix(m, wood, 1.0 - smoothstep(-aa, aa, w - 1.72));
  m = mix(m, gold, 1.0 - smoothstep(0.05, 0.07 + aa, abs(w - 1.78)));
  m = mix(m, cream, 1.0 - smoothstep(0.20, 0.22 + aa, r));
  // the wreath: two roots wound round each other
  float band = smoothstep(-aa, aa, r - 6.28), u = r - 6.82, s1 = 0.24 * sin(a * 18.0), s2 = -s1;
  float over = step(0.0, cos(a * 18.0));
  vec3 g = deep;
  float d1 = abs(u - s1), d2 = abs(u - s2);
  vec3 c1 = mix(ochre, cream, 0.35), c2 = mix(jade, cream, 0.12);
  float k1 = 1.0 - smoothstep(0.13, 0.15 + aa, d1), k2 = 1.0 - smoothstep(0.13, 0.15 + aa, d2);
  g = mix(g, mix(c1, c2, over), mix(k1, k2, over));
  g = mix(g, deep, (1.0 - smoothstep(0.17, 0.19 + aa, mix(d2, d1, over))));
  g = mix(g, mix(c2, c1, over), mix(k2, k1, over));
  m = mix(m, g, band);
  m = mix(m, gold, 1.0 - smoothstep(0.04, 0.06 + aa, abs(r - 6.28)));
  m = mix(m, gold, 1.0 - smoothstep(0.05, 0.07 + aa, abs(r - 7.40)));
  // little stones, each its own shade, with dark joints
  vec2 t = vec2(a * floor(r * 7.0 + 1.0), r * 7.0);
  float tone = jgHash(floor(t) + 7.0), gap = max(abs(fract(t.x) - 0.5), abs(fract(t.y) - 0.5)), seen = 1.0 - smoothstep(0.015, 0.09, px);
  return m * mix(1.0, 0.78 + 0.40 * tone, 0.35 + 0.65 * seen) * mix(1.0, 0.60, smoothstep(0.42, 0.49, gap) * seen);
}
/** The floor of the temple: big slabs laid in bond. rgb and the depth of the joint. */
vec4 jgSlabs(vec2 w, float px) {
  vec2 q = w / vec2(2.1, 1.4);
  q.x += 0.5 * mod(floor(q.y), 2.0);
  vec2 id = floor(q), e = (0.5 - abs(fract(q) - 0.5)) * vec2(2.1, 1.4);
  float joint = 1.0 - smoothstep(0.02, 0.07 + px, min(e.x, e.y) + (jgNoise(w * 3.0) - 0.5) * 0.05);
  vec3 c = vec3(0.330, 0.320, 0.265) * (0.74 + 0.46 * jgHash(id + 3.0));
  return vec4(mix(c, c * vec3(1.08, 0.98, 0.84), jgHash(id + 9.0)), joint);
}
`;

const PLAIN_GROUND = /* glsl */ `
{
  vec2 w = vEarth.xz;
  float px = max(length(fwidth(w)), 1e-4);
  float broad = jgNoise(w * 0.09), mid = jgNoise(w * 0.6 + 3.0), fine = jgNoise(w * 2.7);
  vec3 c = mix(vec3(0.17, 0.30, 0.075), vec3(0.27, 0.42, 0.11), fine * 0.5 + broad * 0.5);
  c = mix(c, vec3(0.30, 0.225, 0.115), smoothstep(0.56, 0.72, mid * 0.6 + broad * 0.5) * 0.6);
  float road = 1.0 - smoothstep(-0.5, 0.6, jgRoad(w) + (mid - 0.5) * 1.3);
  c = mix(c, vec3(0.46, 0.335, 0.185) * (0.92 + 0.16 * fine), road * 0.92);
  float up = normalize(vEarthN).y;
  vec3 s = mix(vec3(0.225, 0.235, 0.205), vec3(0.36, 0.355, 0.30), jgNoise(vec2((vEarth.x + vEarth.z) * 0.5, vEarth.y * 1.6)) * 0.7 + 0.3 * fine);
  s = mix(s, vec3(0.17, 0.32, 0.085), smoothstep(0.50, 0.78, up + (mid - 0.5) * 0.5));
  s = mix(vec3(0.085, 0.105, 0.09), s, smoothstep(${f(RIVER)}, ${f(RIVER + 1.3)}, vEarth.y + (mid - 0.5) * 0.5));
  c = mix(c, s, smoothstep(0.35, 0.65, vLay.x));
  if (vLay.z > 0.01) {
    float hall = step(w.y, ${f(C.minZ - 1)});
    vec4 slab = jgSlabs(w, px);
    vec3 t = slab.rgb * 1.55;
    float mossy = smoothstep(0.50, 0.68, broad * 0.5 + mid * 0.6 - 0.10 * hall);
    t = mix(t, vec3(0.20, 0.33, 0.10), max(slab.w * 0.8, mossy * mix(0.75, 0.4, hall)));
    float r = length(w - vec2(${f(H.x)}, ${f(H.z)}));
    t = mix(t, jgWheel(w - vec2(${f(H.x)}, ${f(H.z)}), px) * 1.35, 1.0 - smoothstep(${f(H.r - 0.06)}, ${f(H.r)}, r));
    // walls of the terraces, course over course
    float along = abs(vEarthN.x) > abs(vEarthN.z) ? w.y : w.x, row = floor(vEarth.y / 0.62);
    vec2 bq = vec2(along / 1.5 + 0.5 * mod(row, 2.0), vEarth.y / 0.62);
    vec2 be = (0.5 - abs(fract(bq) - 0.5)) * vec2(1.5, 0.62);
    vec3 wall = mix(vec3(0.42, 0.40, 0.33), vec3(0.55, 0.52, 0.42), jgHash(floor(bq) + 4.0)) * mix(0.5, 1.0, smoothstep(0.02, 0.07 + px, min(be.x, be.y)));
    wall = mix(wall, vec3(0.19, 0.33, 0.09), smoothstep(0.55, 0.78, mid * 0.7 + broad * 0.4));
    t = mix(wall, t, smoothstep(0.55, 0.8, up));
    float earth = 1.0 - smoothstep(-0.6, 0.6, jgEarth(w) + (mid - 0.5) * 1.6);
    t = mix(t, c, earth * step(vEarth.y, 0.3));
    t = mix(t, mix(vec3(0.20, 0.33, 0.10), c, 0.4), smoothstep(0.7, 0.9, up) * smoothstep(0.6, 1.0, vEarth.y));
    c = mix(c, t, smoothstep(0.3, 0.7, vLay.z));
  }
  diffuseColor.rgb = c * mix(0.5, 1.0, vLay.y);
}`;

/** The same, with photographed earth, moss and stone. */
const FINE_GROUND = /* glsl */ `
uniform highp sampler2DArray uPhoto; uniform highp sampler2DArray uPhotoDat; uniform highp sampler2DArray uCliff; uniform highp sampler2DArray uCliffDat;
uniform vec3 uFeet[20]; uniform float uDamp;
vec3 jgN; float jgRough; float jgAo;
/** Fallen leaves: one in each cell, turned and coloured by chance. a = how much of it lies here. */
vec4 jgFallen(vec2 w, float cell, float seed) {
  vec2 q = w / cell, id = floor(q), at = fract(q) - 0.5;
  float h = jgHash(id + seed), t = h * 6.283;
  at -= (vec2(jgHash(id + seed + 4.0), jgHash(id + seed + 8.0)) - 0.5) * 0.5;
  at = mat2(cos(t), -sin(t), sin(t), cos(t)) * at;
  float d = length(at * vec2(1.0, 2.3 + h)) - 0.24;
  vec3 c = mix(vec3(0.235, 0.120, 0.038), vec3(0.330, 0.215, 0.060), jgHash(id + seed + 2.0));
  c = mix(c, vec3(0.150, 0.180, 0.045), step(0.72, jgHash(id + seed + 6.0)));
  c *= 0.75 + 0.5 * smoothstep(0.02, 0.0, abs(at.y)) ;
  return vec4(c, (1.0 - smoothstep(-0.02, 0.01, d)) * step(0.42, jgHash(id + seed + 1.0)));
}
void jgGround(inout vec3 albedo) {
  vec2 w = vEarth.xz;
  float px = max(length(fwidth(w)), 1e-4);
  vec3 N = normalize(vEarthN);
  float broad = jgNoise(w * 0.07) * 0.6 + jgNoise(w * 0.19 + 4.0) * 0.4, mid = jgNoise(w * 0.6 + 3.0), fine = jgNoise(w * 3.1);
  float rockW = smoothstep(0.35, 0.65, vLay.x + (fine - 0.5) * 0.4), hewnW = smoothstep(0.3, 0.7, vLay.z + (fine - 0.5) * 0.3 * step(0.6, vEarth.y));
  // ---- the forest floor: dark earth, moss, creeping green, fallen leaves
  vec3 soil = texture(uPhoto, vec3(w / 2.4, 1.0)).rgb, soilDat = texture(uPhotoDat, vec3(w / 2.4, 1.0)).rgb;
  vec3 dirt = texture(uPhoto, vec3(w / 2.4 + 0.37, 2.0)).rgb, dirtDat = texture(uPhotoDat, vec3(w / 2.4 + 0.37, 2.0)).rgb;
  vec3 turf = texture(uPhoto, vec3(w * 0.46, 0.0)).rgb;
  float lum1 = dot(soil, vec3(0.33));
  vec3 c = soil * vec3(0.82, 0.76, 0.56);
  vec2 tilt = soilDat.xy * 2.0 - 1.0;
  float grow = smoothstep(0.34, 0.62, broad * 0.55 + mid * 0.45 + (fine - 0.5) * 0.35);
  c = mix(c, turf * vec3(0.66, 0.92, 0.42), grow * 0.85);
  float road = 1.0 - smoothstep(-0.8, 0.8, jgRoad(w) + (mid - 0.5) * 1.6 + (fine - 0.5) * 0.7);
  float worn = road * smoothstep(0.18, 0.5, lum1 * 0.5 + mid * 0.35 + road * 0.32);
  vec3 way = mix(dirt, vec3(dot(dirt, vec3(0.34))), 0.35) * vec3(1.02, 0.72, 0.46);
  c = mix(c, way, worn * 0.94);
  tilt = mix(tilt, dirtDat.xy * 2.0 - 1.0, worn);
  float rough = 0.93, ao = 1.0;
  // puddles that never quite dry, in the hollows of the path
  float pool = smoothstep(0.66, 0.74, jgNoise(w * 0.47 + 21.0) * 0.8 + 0.2 * mid) * road * step(vEarth.y, 0.02) * (1.0 - hewnW);
  c *= 1.0 - 0.5 * pool;
  float near = 1.0 - smoothstep(0.012, 0.055, px);
  if (near > 0.0) {
    vec4 l1 = jgFallen(w, 0.19, 0.0), l2 = jgFallen(w * mat2(0.8, 0.6, -0.6, 0.8) + 3.0, 0.27, 20.0);
    float few = near * (1.0 - 0.72 * worn) * smoothstep(0.25, 0.6, jgNoise(w * 0.8 + 8.0));
    c = mix(c, l1.rgb, l1.a * few); c = mix(c, l2.rgb, l2.a * few * 0.9);
    tilt += (vec2(jgHash(floor(w / 0.19)), jgHash(floor(w / 0.19) + 5.0)) - 0.5) * l1.a * few * 0.7;
  }
  vec3 n = normalize(N + vec3(tilt.x, 0.0, -tilt.y) * mix(0.75, 0.1, pool));
  rough = mix(rough, 0.07, pool);
  vec3 floor_ = c;
  // ---- rock: dark, layered, wet at the foot, moss wherever it can lie
  float s = smoothstep(0.36, 0.64, abs(N.x) / (abs(N.x) + abs(N.z) + 1e-4)), lies = smoothstep(0.62, 0.88, abs(N.y));
  float along = mix(vEarth.x, vEarth.z, step(0.5, s));
  if (rockW > 0.0) {
    vec2 a = vec2(vEarth.z + 3.1, vEarth.y) / 4.6, b = vec2(vEarth.x, vEarth.y + 1.7) / 4.6, t = w / 4.6;
    vec3 ph = mix(mix(texture(uCliff, vec3(b, 7.0)).rgb, texture(uCliff, vec3(a, 7.0)).rgb, s), texture(uCliff, vec3(t, 7.0)).rgb, lies);
    vec3 da = texture(uCliffDat, vec3(a, 7.0)).rgb, db = texture(uCliffDat, vec3(b, 7.0)).rgb, dt = texture(uCliffDat, vec3(t, 7.0)).rgb;
    float lum = dot(ph, vec3(0.33)) / 0.34;
    float close_ = dot(texture(uCliff, vec3(mix((s > 0.5 ? a : b), t, step(0.5, lies)) * 4.7, 7.0)).rgb, vec3(0.33)) / 0.34;
    float bed = jgNoise(vec2(vEarth.y * 1.9 + mid * 1.2, along * 0.09));
    vec3 stone = mix(vec3(0.120, 0.118, 0.100), vec3(0.235, 0.215, 0.170), bed) * mix(1.0, lum, 0.95) * mix(1.0, close_, 0.55);
    float drip = smoothstep(0.50, 0.82, jgNoise(vec2(along * 1.6, vEarth.y * 0.10 + 3.0)) * 0.7 + 0.3 * jgNoise(vec2(along * 6.0, vEarth.y * 0.3))) * (1.0 - lies);
    stone *= 1.0 - 0.45 * drip;
    float line = 1.0 - smoothstep(${f(RIVER + 0.25)}, ${f(RIVER + 1.5)}, vEarth.y + (mid - 0.5) * 0.8);
    float moss = smoothstep(0.30, 0.62, N.y * 0.8 + (mid - 0.5) * 0.9 + (fine - 0.5) * 0.5 + 0.28 * drip) * (1.0 - line);
    stone = mix(stone, texture(uPhoto, vec3(w * 0.62 + vEarth.y * vec2(0.45, 0.3), 0.0)).rgb * vec3(0.52, 0.82, 0.32), moss * 0.92);
    stone *= mix(1.0, 0.55, line);
    vec2 d = mix(db.xy, da.xy, s) * 2.0 - 1.0;
    vec3 bend = mix(vec3(d.x * sign(N.z), d.y, 0.0), vec3(0.0, d.y, -d.x * sign(N.x)), s);
    vec3 rn = normalize(N + bend * 0.95 * (1.0 - lies) * (1.0 - 0.5 * moss) + vec3((dt.x - 0.5), 0.0, (0.5 - dt.y)) * 1.6 * lies);
    c = mix(c, stone, rockW);
    n = normalize(mix(n, rn, rockW));
    rough = mix(rough, mix(mix(0.80, 0.34, max(line, drip * 0.8)), 0.95, moss), rockW);
  }
  // ---- hewn stone
  if (hewnW > 0.0) {
    float hall = step(w.y, ${f(C.minZ - 1)}), up = smoothstep(0.55, 0.82, N.y);
    vec4 slab = jgSlabs(w, px);
    vec3 grain = texture(uCliff, vec3(w / 2.9, 7.0)).rgb, gd = texture(uCliffDat, vec3(w / 2.9, 7.0)).rgb;
    vec3 t = slab.rgb * mix(1.0, dot(grain, vec3(0.33)) / 0.34, 0.8);
    float r = length(w - vec2(${f(H.x)}, ${f(H.z)})), wheel = 1.0 - smoothstep(${f(H.r - 0.05)}, ${f(H.r + 0.02)}, r);
    t = mix(t, jgWheel(w - vec2(${f(H.x)}, ${f(H.z)}), px) * mix(1.0, dot(grain, vec3(0.33)) / 0.34, 0.4), wheel);
    float mossy = smoothstep(0.46, 0.70, broad * 0.45 + mid * 0.5 + (fine - 0.5) * 0.4 - 0.12 * hall - 0.16 * wheel + 0.25 * slab.w);
    vec3 green = turf * vec3(0.56, 0.84, 0.34);
    float rr = mix(0.72, 0.30 + 0.3 * gd.b, wheel);
    t = mix(t, vec3(0.045, 0.05, 0.03), slab.w * (1.0 - wheel) * 0.85);
    t = mix(t, green, mossy * mix(0.94, 0.62, hall) * (1.0 - 0.5 * wheel));
    t = mix(t, green, slab.w * (1.0 - wheel) * smoothstep(0.35, 0.55, mid) * 0.8);
    // walls of blocks: the photo of the castle's masonry, older, greener and streaked by nine hundred years of rain
    vec2 bu = vec2(along, vEarth.y) / 3.4;
    vec3 wall = texture(uCliff, vec3(bu, 0.0)).rgb, wd = texture(uCliffDat, vec3(bu, 0.0)).rgb;
    float streak = smoothstep(0.42, 0.78, jgNoise(vec2(along * 1.5, vEarth.y * 0.12 + 7.0)) * 0.7 + 0.3 * jgNoise(vec2(along * 5.0, vEarth.y * 0.3)));
    wall = wall * vec3(0.80, 0.76, 0.60) * (1.0 - 0.42 * streak);
    float cling = smoothstep(0.50, 0.74, jgNoise(vec2(along * 0.55, vEarth.y * 0.7 + 3.0)) * 0.65 + 0.35 * fine + 0.12 * streak);
    wall = mix(wall, green * 0.95, cling * 0.88);
    vec2 wt = wd.xy * 2.0 - 1.0;
    vec3 wn = normalize(N + (s > 0.5 ? vec3(0.0, wt.y, -wt.x * sign(N.x)) : vec3(wt.x * sign(N.z), wt.y, 0.0)) * 0.9 * (1.0 - 0.6 * cling));
    float top = smoothstep(0.5, 0.9, vEarth.y);
    vec3 lid = mix(t, mix(green, floor_, 0.45), top * smoothstep(0.30, 0.52, mid + 0.25 * fine));
    vec3 tn = normalize(vec3((gd.x - 0.5) * 0.5, 1.0, (0.5 - gd.y) * 0.5) + (N - vec3(0.0, 1.0, 0.0)));
    vec3 hc = mix(wall, lid, up), hn = normalize(mix(wn, tn, up));
    float hr = mix(mix(0.82, 0.95, cling), mix(rr, 0.95, mossy * 0.8), up);
    float earth = (1.0 - smoothstep(-0.7, 0.7, jgEarth(w) + (mid - 0.5) * 2.0 + (fine - 0.5) * 0.8)) * step(vEarth.y, 0.3);
    hc = mix(hc, floor_, earth); hn = normalize(mix(hn, normalize(N + vec3(tilt.x, 0.0, -tilt.y) * 0.75), earth)); hr = mix(hr, 0.93, earth);
    c = mix(c, hc, hewnW);
    n = normalize(mix(n, hn, hewnW));
    rough = mix(rough, hr, hewnW);
    ao *= 1.0 - 0.35 * slab.w * up * hewnW * (1.0 - wheel);
  }
  ao *= mix(0.30, 1.0, vLay.y);
  for (int i = 0; i < 20; i++) { vec2 k = w - uFeet[i].xy; ao *= 1.0 - 0.55 * exp(-dot(k, k) / (uFeet[i].z * uFeet[i].z)) * step(0.0, N.y) * step(-0.6, vEarth.y); }
  // rain darkens it and makes it shine
  c *= 1.0 - 0.28 * uDamp * (1.0 - pool);
  rough = mix(rough, rough * 0.55, uDamp * smoothstep(0.2, 0.7, N.y));
  albedo = c;
  jgN = n; jgRough = rough; jgAo = ao;
}`;

/** People and creatures: where their feet are, and how wide a shade they leave. */
export const jungleFeet = { value: Array.from({ length: 20 }, () => new THREE.Vector3(1e4, 1e4, 0.4)) };
export const jungleDamp = { value: 0 };

function material(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const photos = getSurfaceTextures();
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLay; varying vec3 vEarth; varying vec3 vEarthN; varying vec4 vLay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEarth = (modelMatrix * vec4(transformed, 1.0)).xyz; vEarthN = objectNormal; vLay = aLay;');
    if (!fine) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}`).replace('#include <map_fragment>', PLAIN_GROUND);
      return;
    }
    Object.assign(shader.uniforms, { uPhoto: photos.colour, uPhotoDat: photos.detail, uCliff: townPhotos.col, uCliffDat: townPhotos.dat, uFeet: jungleFeet, uDamp: jungleDamp });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}\n${FINE_GROUND}`)
      .replace('#include <map_fragment>', 'jgGround(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = jgRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(jgN, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= jgAo; reflectedLight.indirectSpecular *= jgAo * jgAo; reflectedLight.directDiffuse *= mix(1.0, jgAo, 0.25);')
      // wide flat ground turns grey under the contact shadows (see spareGrass in postfx.ts)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => (fine ? 'pv-jungle-ground-1' : 'pv-jungle-ground-plain-1');
  return mat;
}

export interface JungleGround { group: THREE.Group; dispose(): void }

export function createJungleGround(phone: boolean): JungleGround {
  const fine = REALISTIC && townPhotosReady(), mat = material(fine), group = new THREE.Group();
  group.name = 'JungleGround';
  const cell = fine ? 0.6 : phone ? 1.4 : 1.1, grow = fine ? 1.085 : 1.2, reach = fine ? 190 : 100;
  const xs = gridLines(LAND.minX, LAND.maxX, cell, grow, reach), zs = gridLines(LAND.minZ, LAND.maxZ, cell, grow, reach);
  const nx = xs.length, nz = zs.length, all = nx * nz;
  const high = new Float32Array(all), rock = new Float32Array(all), hewn = new Float32Array(all), wet = new Float32Array(all);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const l = layAt(xs[i], zs[j]), at = j * nx + i;
    high[at] = l.h; rock[at] = l.rock; hewn[at] = l.hewn; wet[at] = l.wet;
  }
  // on a coarse grid the lip of a ravine would be smeared with moss: rock starts one step earlier there
  if (!fine) {
    const first = rock.slice();
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const at = j * nx + i;
      if (first[at] < 0.5 && Math.max(high[at] - high[at + 1], high[at] - high[at - 1], high[at] - high[at + nx], high[at] - high[at - nx]) > cell * 1.1) rock[at] = 0.75;
    }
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
  const blocks = [...JUNGLE_HOUSES, ...JUNGLE_ROCKS, DRUM_STAND, LOOM, JUNGLE_STALL, ...JUNGLE_GIANTS.map(([x, z, r]) => ({ x, z, w: r * 2, d: r * 2 })), ...small(COURT_PILLARS, 1.4), ...small(HALL_PILLARS, 1.5), ...small(JUNGLE_STATUES, 1.6), ...small(JUNGLE_LAMPS, 0.3)];
  const geos: THREE.BufferGeometry[] = [], per = fine ? 34 : 24, n = new THREE.Vector3();
  for (let pj = 0; pj < nz - 1; pj += per) for (let pi = 0; pi < nx - 1; pi += per) {
    const w = Math.min(per, nx - 1 - pi), d = Math.min(per, nz - 1 - pj), count = (w + 1) * (d + 1);
    const pos = new Float32Array(count * 3), nrm = new Float32Array(count * 3), lay = new Float32Array(count * 4);
    const x0 = xs[pi], x1 = xs[pi + w], z0 = zs[pj], z1 = zs[pj + d], here = blocks.filter((q) => q.x > x0 - 4 && q.x < x1 + 4 && q.z > z0 - 4 && q.z < z1 + 4);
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
      lay.set([rock[at], shade, hewn[at], wet[at]], k * 4);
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
    m.name = 'JungleGround';
    m.receiveShadow = true;
    m.castShadow = steep && Math.hypot((x0 + x1) / 2 - X, (z0 + z1) / 2 - (HL.maxZ + 20)) < 95;
    m.renderOrder = 1;
    m.matrixAutoUpdate = false;
    group.add(m);
  }
  return {
    group,
    dispose() {
      for (const g of geos) g.dispose();
      mat.dispose();
    },
  };
}

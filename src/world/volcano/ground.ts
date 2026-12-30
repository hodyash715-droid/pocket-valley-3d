import * as THREE from 'three';
import { COLUMN_CLUMPS, CRATER, EMBER_BOWLS, FIRE_WHEEL, GLASS_SPIRES, HOT_POOLS, KETTLE, LAVA_STALL, SCORIA_MOUTH, SUPPER_FIRE, TEA_TABLE, VOLCANO_HOUSES, VOLCANO_LAMPS, VOLCANO_LAND } from '../../data/volcano';
import { getSurfaceTextures } from '../../rendering/pbrSurfaces';
import { REALISTIC } from '../../rendering/quality';
import { gridLines } from '../isles/ground';
import { townLight, townPhotos, townPhotosReady } from '../town/surfaces';
import { heatAt, KETTLE_PLACE, LAND, layAt, VOLCANO_ROADS, VOLCANO_STREETS, X, Z } from './land';

/**
 * The ground of Mount Mumble in one piece: old lava under moss, streets of six-sided stones, the coloured crust
 * round the hot springs, black sand full of glass, and the columns that make the floor of the crater. Computers
 * with the realistic picture get photographed grain and relief.
 */

const f = (n: number): string => n.toFixed(3);
const box = (r: { minX: number; maxX: number; minZ: number; maxZ: number }): string => `vmBox(w, vec2(${f((r.minX + r.maxX) / 2)}, ${f((r.minZ + r.maxZ) / 2)}), vec2(${f((r.maxX - r.minX) / 2)}, ${f((r.maxZ - r.minZ) / 2)}))`;

/** Shared by everything that moves here. */
export const volcanoLight = { time: { value: 0 } };

export const VM_NOISE = /* glsl */ `
float vmHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float vmNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(vmHash(i), vmHash(i + vec2(1.0, 0.0)), f.x), mix(vmHash(i + vec2(0.0, 1.0)), vmHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`;

const COMMON = /* glsl */ `
varying vec3 vVolc; varying vec3 vVolcN; varying vec4 vLay; // bare rock, open sky, under lava, light of the lava
uniform float uLamps;
${VM_NOISE}
float vmBox(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
/** Six-sided stones, s metres across. xy = from the middle of one, z = 0 middle .. 0.5 edge, w = its number. */
vec4 vmHex(vec2 w, float s) {
  vec2 q = w / s, r = vec2(1.0, 1.7320508), h = r * 0.5;
  vec2 a = mod(q, r) - h, b = mod(q - h, r) - h, g = dot(a, a) < dot(b, b) ? a : b, e = abs(g);
  return vec4(g, max(e.x, dot(e, vec2(0.5, 0.8660254))), vmHash(floor((q - g) * 4.0 + 0.5)));
}
/** Metres from the paved streets, from the trodden ways, from the red moss, from the black sand and from the floor of the hall. */
float vmStreet(vec2 w) {
  float r = length(w - vec2(${f(KETTLE.x)}, ${f(KETTLE.z)})) - ${f(KETTLE_PLACE)};
  ${VOLCANO_STREETS.map(([x, z, w, d]) => `r = min(r, vmBox(w, vec2(${f(x)}, ${f(z)}), vec2(${f(w)}, ${f(d)})));`).join('\n  ')}
  return r;
}
float vmTrail(vec2 w) {
  float r = 1e3;
  ${VOLCANO_ROADS.map(([x, z, w, d]) => `r = min(r, vmBox(w, vec2(${f(x)}, ${f(z)}), vec2(${f(w)}, ${f(d)})));`).join('\n  ')}
  return r;
}
float vmRed(vec2 w) { return ${box(VOLCANO_LAND.moss)}; }
float vmGlass(vec2 w) { return min(${box(VOLCANO_LAND.glass)}, ${box(VOLCANO_LAND.neck)}); }
float vmHall(vec2 w) { return min(${box(VOLCANO_LAND.hall)}, ${box(VOLCANO_LAND.cleft)}); }
const vec3 vmPools[${HOT_POOLS.length}] = vec3[${HOT_POOLS.length}](${HOT_POOLS.map((p) => `vec3(${f(p.x)}, ${f(p.z)}, ${f(p.r)})`).join(', ')});
/** What the hot water leaves on the ground when it dries: yellow, orange, rust, then pale crust. w = how much. */
vec4 vmCrust(vec2 w) {
  float t = 1e3; vec2 way = vec2(1.0, 0.0);
  for (int i = 0; i < ${HOT_POOLS.length}; i++) {
    vec2 d = w - vmPools[i].xy; float l = length(d), q = (l - vmPools[i].z) / (i == 0 ? 7.6 : vmPools[i].z * 0.62 + 0.7);
    if (q < t) { t = q; way = d / max(l, 0.01) * vmPools[i].z; }
  }
  if (t > 1.6) return vec4(0.0);
  float run = vmNoise(way * 1.6 + 31.0) * 0.55 + vmNoise(way * 4.1 + 7.0) * 0.30 + vmNoise(w * 1.7) * 0.15;
  float q = t * (0.62 + 0.76 * run);
  vec3 c = mix(vec3(0.62, 0.50, 0.10), vec3(0.66, 0.27, 0.035), smoothstep(0.02, 0.20, q));
  c = mix(c, vec3(0.36, 0.095, 0.028), smoothstep(0.20, 0.52, q));
  c = mix(c, vec3(0.56, 0.42, 0.28), smoothstep(0.50, 0.66, q));
  c = mix(c, vec3(0.60, 0.56, 0.49), smoothstep(0.64, 0.82, q));
  return vec4(c, 1.0 - smoothstep(0.86, 1.06, q));
}
/** The rim of a flame round the wheel: below 0 inside. */
float vmFlame(vec2 p, float turn, float r0, float r1, float n) {
  float r = length(p), k = (r - r0) / (r1 - r0), a = atan(p.y, p.x) + turn + 0.55 * k + 0.16 * sin(k * 5.0);
  float t = abs(fract(a / 6.2831853 * n) - 0.5) * 6.2831853 / n * r;
  return max(t - (r1 - r0) * 0.34 * pow(max(0.0, 1.0 - k), 0.75) * smoothstep(-0.25, 0.25, k), max(-k, k - 1.0) * (r1 - r0));
}
/** The wheel of fire in the floor of the hall. w = 1 on it; how much of it is metal comes back in "metal". */
vec4 vmWheel(vec2 w, float aa, out float metal) {
  metal = 0.0;
  vec2 p = w - vec2(${f(FIRE_WHEEL.x)}, ${f(FIRE_WHEEL.z)});
  float r = length(p);
  if (r > ${f(FIRE_WHEEL.r + 0.3)}) return vec4(0.0);
  vec3 ash = vec3(0.36, 0.32, 0.29), black = vec3(0.028, 0.025, 0.026), red = vec3(0.40, 0.060, 0.020), ochre = vec3(0.60, 0.27, 0.050), copper = vec3(0.66, 0.30, 0.125);
  vec3 c = ash * (0.90 + 0.20 * vmNoise(p * 1.9));
  float big = vmFlame(p, 0.0, 2.9, 7.0, 12.0), small = vmFlame(p, 0.2618, 2.9, 5.4, 12.0), inner = vmFlame(p, 0.10, 2.9, 5.6, 12.0);
  c = mix(c, ochre, 1.0 - smoothstep(-aa, aa, small));
  c = mix(c, red, 1.0 - smoothstep(-aa, aa, big));
  c = mix(c, ochre, 1.0 - smoothstep(-aa, aa, inner + 0.16));
  // the mountain in the middle
  c = mix(c, black, 1.0 - smoothstep(-aa, aa, r - 2.9));
  float hill = max(p.y - 1.25, abs(p.x) - 0.36 - max(0.0, p.y + 1.0) * 0.72), lip = max(hill, -p.y - 1.0 + 0.16 * cos(p.x * 7.0));
  c = mix(c, ash * 1.25, (1.0 - smoothstep(-aa, aa, lip)) * step(r, 2.6));
  float vein = max(abs(p.x - 0.14 * sin(p.y * 3.4)) - 0.10 - 0.05 * p.y, max(-p.y - 1.05, p.y - 0.9));
  c = mix(c, red * 1.5, (1.0 - smoothstep(-aa, aa, vein)) * step(r, 2.6));
  // rims
  float rim = smoothstep(-aa, aa, r - 7.45);
  c = mix(c, black, rim);
  float tooth = abs(fract(atan(p.y, p.x) / 6.2831853 * 36.0) - 0.5) * 0.1745329 * 2.0 * r;
  c = mix(c, ochre, rim * (1.0 - smoothstep(-aa, aa, max(abs(r - 7.92) - 0.20, tooth - 0.42 + (r - 7.72) * 0.9))));
  float line = min(min(abs(r - 7.45), abs(r - ${f(FIRE_WHEEL.r)})), min(abs(r - 2.9), abs(big) + step(r, 3.0) * 9.0)) - 0.035;
  float gold = 1.0 - smoothstep(-aa, aa, line);
  c = mix(c, copper, gold);
  float in_ = 1.0 - smoothstep(-aa, aa, r - ${f(FIRE_WHEEL.r)});
  metal = gold * in_;
  return vec4(c, in_);
}
`;

const PLAIN_GROUND = /* glsl */ `
{
  vec2 w = vVolc.xz, o = w - vec2(0.0, ${f(Z)});
  float broad = vmNoise(o * 0.07 + 40.0), mid = vmNoise(o * 0.6 + 3.0), fine = vmNoise(o * 2.6), up = normalize(vVolcN).y, px = max(length(fwidth(w)), 1e-4), aa = px * 0.8 + 0.01;
  float seen = 1.0 - smoothstep(0.08, 0.25, px);
  // moss over old lava, red in the east
  vec3 lava = mix(vec3(0.175, 0.155, 0.155), vec3(0.27, 0.235, 0.225), fine * 0.6 + broad * 0.4);
  float red = 1.0 - smoothstep(-2.0, 5.0, vmRed(w) + (mid - 0.5) * 6.0);
  vec3 moss = mix(mix(vec3(0.34, 0.43, 0.12), vec3(0.53, 0.57, 0.18), fine), mix(vec3(0.56, 0.22, 0.12), vec3(0.74, 0.36, 0.17), fine), red);
  vec3 c = mix(lava, moss, smoothstep(0.30, 0.52, mid * 0.45 + broad * 0.55 + 0.06));
  // trodden ways
  c = mix(c, vec3(0.50, 0.44, 0.39) * (0.86 + 0.24 * fine), 1.0 - smoothstep(-0.35, 0.35, vmTrail(w) + (mid - 0.5) * 0.9));
  // black sand
  float sand = 1.0 - smoothstep(-0.5, 2.5, vmGlass(w) + (mid - 0.5) * 2.5);
  vec3 black = mix(vec3(0.165, 0.160, 0.190), vec3(0.25, 0.24, 0.275), fine * 0.6 + broad * 0.4) + vec3(0.12, 0.13, 0.17) * step(0.94, vmHash(floor(o * 6.0))) * (1.0 - smoothstep(0.10, 0.34, length(fract(o * 6.0) - 0.5))) * seen * step(0.9, up);
  float way = 1.0 - smoothstep(-0.4, 0.4, vmTrail(w) + (mid - 0.5) * 0.9);
  c = mix(c, mix(black, vec3(0.36, 0.33, 0.34) * (0.9 + 0.2 * fine), way), sand);
  // streets
  vec4 s = vmHex(o + (vec2(vmNoise(o * 0.7), vmNoise(o * 0.7 + 9.0)) - 0.5) * 0.3, 0.72);
  vec3 pave = vec3(0.40, 0.355, 0.335) * (0.84 + 0.30 * s.w * seen) * (1.0 - 0.34 * smoothstep(0.42, 0.49, s.z) * seen);
  c = mix(c, pave, (1.0 - smoothstep(-0.25, 0.25, vmStreet(w) + (mid - 0.5) * 0.8)));
  vec4 crust = vmCrust(w);
  c = mix(c, crust.rgb * 1.22, crust.a);
  // rock
  float layers = vmNoise(vec2((vVolc.x + vVolc.z) * 0.10, vVolc.y * 0.75));
  vec3 rock = mix(vec3(0.225, 0.195, 0.195), vec3(0.50, 0.255, 0.18), smoothstep(0.48, 0.66, layers) * 0.85) * (0.80 + 0.36 * vmNoise(vec2((vVolc.x - vVolc.z) * 0.9, vVolc.y * 2.0)));
  c = mix(c, rock, max(smoothstep(0.35, 0.65, vLay.x), 1.0 - smoothstep(0.55, 0.72, up)) * (1.0 - smoothstep(0.86, 0.96, up) * step(0.25, vVolc.y) * step(vVolc.y, 9.0)) * step(0.03, abs(vVolc.y)));
  // the hall
  float hall = (1.0 - smoothstep(-0.02, 0.02, vmHall(w))) * step(abs(vVolc.y), 0.3), metal;
  if (hall > 0.0) {
    vec4 q = vmHex(o + 0.36, 1.12);
    vec3 h = mix(vec3(0.285, 0.255, 0.255), vec3(0.40, 0.355, 0.335), q.w);
    vec4 wheel = vmWheel(w, aa, metal);
    h = mix(h, wheel.rgb * 1.35, wheel.a);
    h *= 1.0 - 0.36 * smoothstep(0.44, 0.49, q.z) * seen;
    c = mix(c, h, hall);
  }
  diffuseColor.rgb = c * mix(0.5, 1.0, vLay.y);
  volcGlow = vec3(1.0, 0.30, 0.055) * (diffuseColor.rgb * 1.6 + 0.05) * vLay.w * (0.42 + 0.5 * uLamps);
}`;

/** The same, with photographed stone, turf and grain. */
const FINE_GROUND = /* glsl */ `
uniform highp sampler2DArray uPhoto; uniform highp sampler2DArray uPhotoDat; uniform highp sampler2DArray uCliff; uniform highp sampler2DArray uCliffDat;
uniform vec3 uFeet[20]; uniform float uDamp;
vec3 vmN; float vmRough; float vmAo; float vmMetal;
vec2 vmTilt(vec3 d) { return (d.xy * 2.0 - 1.0) * vec2(1.0, -1.0); }
vec3 vmLift(vec2 q, float k) { float e = 0.05; return vec3(vmNoise(q - vec2(e, 0.0)) - vmNoise(q + vec2(e, 0.0)), e * 2.0 / k, vmNoise(q - vec2(0.0, e)) - vmNoise(q + vec2(0.0, e))); }
void vmGround(inout vec3 albedo) {
  vec2 w = vVolc.xz, o = w - vec2(0.0, ${f(Z)});
  float px = max(length(fwidth(w)), 1e-4), aa = px * 0.9 + 0.006;
  vec3 N = normalize(vVolcN);
  float broad = vmNoise(o * 0.05 + 40.0) * 0.6 + vmNoise(o * 0.17 + 4.0) * 0.4, mid = vmNoise(o * 0.6 + 3.0), fine = vmNoise(o * 3.1), tiny = vmNoise(o * 11.0);
  float far = smoothstep(0.02, 0.30, px), near = 1.0 - smoothstep(0.012, 0.06, px);
  vmMetal = 0.0;
  // ---- old lava: lumps and folds, gone grey, with a thick cushion of moss wherever it is left alone
  vec3 ph = texture(uPhoto, vec3(o / 1.7, 2.0)).rgb, phd = texture(uPhotoDat, vec3(o / 1.7, 2.0)).rgb;
  float pl = dot(ph, vec3(0.33)) / 0.17;
  // the skin of the lava lies in ropes where it was pushed together
  vec2 pull = o + (vec2(vmNoise(o * 0.33), vmNoise(o * 0.33 + 19.0)) - 0.5) * 7.0;
  float rope = sin((pull.x * 0.7 + pull.y) * 4.6 + 2.0 * mid), folds = smoothstep(0.42, 0.62, vmNoise(o * 0.21 + 71.0));
  vec3 c = mix(vec3(0.040, 0.034, 0.031), vec3(0.108, 0.090, 0.080), clamp(fine * 0.5 + tiny * 0.3 + broad * 0.3 + rope * 0.12 * folds * (1.0 - far), 0.0, 1.0)) * mix(1.0, pl, 0.6);
  vec3 n = normalize(N + vec3(vmTilt(phd).x, 0.0, vmTilt(phd).y) * 0.7 * (1.0 - far) + vec3(0.12, 0.0, 0.17) * cos((pull.x * 0.7 + pull.y) * 4.6 + 2.0 * mid) * folds * (1.0 - far) + vmLift(o * 0.9 + 3.0, 1.2) * 0.35 * (1.0 - far));
  float rough = 0.92, ao = 1.0, shine = 0.0;
  float red = 1.0 - smoothstep(-2.0, 5.0, vmRed(w) + (mid - 0.5) * 6.0), lone = min(vmStreet(w), vmTrail(w));
  float cushion = mid * 0.42 + broad * 0.34 + fine * 0.16 + tiny * 0.10 + 0.07 * red - 0.22 * (1.0 - smoothstep(0.0, 1.6, lone));
  float moss = smoothstep(0.36, 0.52, cushion);
  if (moss > 0.0) {
    vec3 turf = texture(uPhoto, vec3(o * 0.62, 1.0)).rgb, td = texture(uPhotoDat, vec3(o * 0.62, 1.0)).rgb;
    float lum = dot(turf, vec3(0.30, 0.60, 0.10)) / 0.075, tall = smoothstep(0.36, 0.80, cushion);
    vec3 green = mix(vec3(0.052, 0.074, 0.016), vec3(0.205, 0.205, 0.042), tall * 0.7 + 0.3 * tiny), rust = mix(vec3(0.105, 0.030, 0.016), vec3(0.340, 0.110, 0.042), tall * 0.65 + 0.35 * tiny);
    vec3 mc = mix(green, rust, red) * mix(0.50 + 0.50 * lum, 1.0, far * 0.7);
    mc = mix(mc, vec3(0.36, 0.28, 0.070), smoothstep(0.62, 0.80, vmNoise(o * 1.3 + 23.0)) * 0.42);
    vec3 mn = normalize(N * 1.1 + vec3(vmTilt(td).x, 0.0, vmTilt(td).y) * 0.55 * (1.0 - far) + vmLift(o * 0.6 + 3.0, 1.5) * 0.6 * (1.0 - far));
    c = mix(c, mc, moss); n = normalize(mix(n, mn, moss)); rough = mix(rough, 0.97, moss);
    ao *= 1.0 - 0.45 * moss * (1.0 - smoothstep(0.36, 0.60, cushion));
  }
  // ---- black sand, full of splinters of glass
  float sand = 1.0 - smoothstep(-0.4, 2.6, vmGlass(w) + (mid - 0.5) * 2.5);
  if (sand > 0.0) {
    vec3 dirt = texture(uPhoto, vec3(o / 2.1, 2.0)).rgb, dd = texture(uPhotoDat, vec3(o / 2.1, 2.0)).rgb;
    vec3 sc = mix(vec3(0.024, 0.023, 0.027), vec3(0.062, 0.057, 0.062), 0.5 * broad + 0.5 * mid) * (0.45 + 0.55 * dot(dirt, vec3(0.33)) / 0.17);
    float ripple = sin((o.y + 1.4 * vmNoise(o * 0.35) * 3.0) * 7.5 + mid * 3.0);
    vec3 sn = normalize(N + vec3(vmTilt(dd).x, 0.0, vmTilt(dd).y) * 0.55 * (1.0 - far) + vec3(0.0, 0.0, ripple * 0.10 * (1.0 - far)));
    float sr = 0.80;
    // splinters: flat, each lying its own way, and bright only when the sun finds it
    vec2 cell = floor(o * 6.5), at = fract(o * 6.5) - 0.5, off = (vec2(vmHash(cell), vmHash(cell + 7.0)) - 0.5) * 0.5;
    float spin = 6.283 * vmHash(cell + 7.0); vec2 splint = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * (at - off); // splinters with three corners, each turned its own way
    float size = 0.10 + 0.26 * vmHash(cell + 13.0), chip = step(0.80, vmHash(cell + 3.0)) * (1.0 - smoothstep(size - 0.06, size, max(-splint.y * 1.8, abs(splint.x) * (1.3 + vmHash(cell + 9.0)) + splint.y * 0.8))) * near;
    sc = mix(sc, vec3(0.012, 0.012, 0.016), chip); sr = mix(sr, 0.10, chip);
    sn = normalize(mix(sn, normalize(vec3(vmHash(cell + 1.0) - 0.5, 1.2, vmHash(cell + 2.0) - 0.5)), chip));
    // grey ash in the hollows
    sc = mix(sc, vec3(0.115, 0.103, 0.100), smoothstep(0.55, 0.78, vmNoise(o * 0.42 + 51.0)) * 0.5 * (1.0 - chip));
    c = mix(c, sc, sand); n = normalize(mix(n, sn, sand)); rough = mix(rough, sr, sand); ao = mix(ao, 1.0, sand);
  }
  // ---- trodden ways: grit and flat stones
  float trail = 1.0 - smoothstep(-0.30, 0.32, vmTrail(w) + (mid - 0.5) * 0.9 + (fine - 0.5) * 0.4);
  if (trail > 0.0) {
    vec3 g = texture(uPhoto, vec3(o / 2.2, 3.0)).rgb, gd = texture(uPhotoDat, vec3(o / 2.2, 3.0)).rgb, e = texture(uPhoto, vec3(o / 1.5, 2.0)).rgb;
    vec3 tc = mix(e * vec3(0.72, 0.62, 0.57), g * vec3(0.50, 0.44, 0.42), smoothstep(0.45, 0.7, mid)) * mix(1.0, 0.50, sand);
    c = mix(c, tc, trail * 0.92);
    n = normalize(mix(n, normalize(vec3(vmTilt(gd).x * 0.7, 1.0, vmTilt(gd).y * 0.7)), trail)); rough = mix(rough, 0.90, trail); ao = mix(ao, 1.0, trail);
  }
  // ---- streets of six-sided stones, sawn off the columns up the hill, moss in the joints
  float paved = 1.0 - smoothstep(-0.10, 0.12, vmStreet(w) + (mid - 0.5) * 0.8 + (fine - 0.5) * 0.3);
  if (paved > 0.0) {
    vec4 s = vmHex(o + (vec2(vmNoise(o * 0.7), vmNoise(o * 0.7 + 9.0)) - 0.5) * 0.3, 0.72);
    vec3 cp = texture(uPhoto, vec3(o / 1.3 + s.w * 5.0, 2.0)).rgb, cd = texture(uPhotoDat, vec3(o / 1.3 + s.w * 5.0, 2.0)).rgb;
    float joint = smoothstep(0.425, 0.485, s.z + (tiny - 0.5) * 0.03), grain = dot(cp, vec3(0.33)) / 0.17;
    vec3 st = mix(vec3(0.086, 0.074, 0.068), vec3(0.168, 0.144, 0.130), s.w) * mix(1.0, grain, 0.42) * (0.88 + 0.24 * fine);
    st = mix(st, vec3(0.190, 0.080, 0.050), step(0.90, vmHash(vec2(s.w * 91.0, 3.0))) * 0.6);
    float ring = abs(length(w - vec2(${f(KETTLE.x)}, ${f(KETTLE.z)})) - 5.9);
    st = mix(st, vec3(0.250, 0.100, 0.050) * mix(1.0, grain, 0.42), 1.0 - smoothstep(0.34, 0.40, ring));
    st = mix(st, mix(vec3(0.030, 0.027, 0.022), vec3(0.070, 0.092, 0.020), smoothstep(0.38, 0.62, broad + (fine - 0.5) * 0.5)), joint * near * 0.92);
    vec2 dome = s.xy * smoothstep(0.24, 0.5, s.z) * near;
    vec3 sn = normalize(vec3(vmTilt(cd).x * 0.24 + dome.x * 0.8 + (s.w - 0.5) * 0.07, 1.0, vmTilt(cd).y * 0.24 + dome.y * 0.8));
    float sr = mix(0.50 + 0.18 * fine, 0.94, joint * near);
    c = mix(c, st, paved); n = normalize(mix(n, sn, paved)); rough = mix(rough, sr, paved); ao = mix(ao, 1.0, paved);
    shine = paved;
  }
  // ---- crust of the springs
  vec4 crust = vmCrust(w);
  if (crust.a > 0.0) {
    float cr = abs(vmNoise(o * 2.1 + 60.0) - 0.5) * 2.0, wet = smoothstep(0.35, 0.10, crust.g) + 0.0;
    vec3 k = crust.rgb * (0.70 + 0.22 * fine + 0.20 * tiny) * mix(0.62, 1.0, smoothstep(0.0, 0.10, cr));
    c = mix(c, k * 0.86, crust.a);
    n = normalize(mix(n, normalize(N + vmLift(o * 3.1, 0.35) * 0.35 * (1.0 - far)), crust.a));
    rough = mix(rough, mix(0.80, 0.42, wet), crust.a); ao = mix(ao, 1.0, crust.a);
    shine = max(shine, crust.a * 0.6);
  }
  // ---- rock on the steep places: beds of black lava and of red ash, one on the other
  float steep = max(smoothstep(0.25, 0.75, vLay.x + (fine - 0.5) * 0.3), smoothstep(0.74, 0.58, N.y)) * step(0.03, abs(vVolc.y));
  if (steep > 0.0) {
    float s = smoothstep(0.36, 0.64, abs(N.x) / (abs(N.x) + abs(N.z) + 1e-4)), along = mix(vVolc.x, vVolc.z, step(0.5, s)), lies = smoothstep(0.72, 0.92, N.y);
    vec2 a = vec2(o.y + 3.1, vVolc.y) / 4.8, b = vec2(o.x, vVolc.y + 1.7) / 4.8;
    vec3 cp = mix(texture(uCliff, vec3(b, 7.0)).rgb, texture(uCliff, vec3(a, 7.0)).rgb, s), dd = mix(texture(uCliffDat, vec3(b, 7.0)).rgb, texture(uCliffDat, vec3(a, 7.0)).rgb, s);
    vec3 top = texture(uCliff, vec3(o / 5.3, 7.0)).rgb;
    cp = mix(cp, top, lies);
    float bed = vmNoise(vec2(vVolc.y * 0.62 + (vmNoise(vec2(along * 0.09, 2.0)) - 0.5) * 3.2, 5.0 + along * 0.012));
    vec3 rock = mix(vec3(0.056, 0.049, 0.048), vec3(0.120, 0.103, 0.096), vmNoise(vec2(vVolc.y * 1.5 + mid, along * 0.11)));
    rock = mix(rock, vec3(0.285, 0.092, 0.052), smoothstep(0.52, 0.64, bed) * 0.85);
    rock = mix(rock, vec3(0.330, 0.215, 0.110), smoothstep(0.72, 0.80, bed) * 0.6);
    rock *= mix(0.45, 1.0, dot(cp, vec3(0.33)) / 0.34) * 1.05;
    vec2 d = dd.xy * 2.0 - 1.0;
    vec3 rn = normalize(N + (s > 0.5 ? vec3(0.0, d.y, -d.x * sign(N.x)) : vec3(d.x * sign(N.z), d.y, 0.0)) * 0.95 * (1.0 - 0.6 * lies));
    // moss climbs up where it is not too steep and not too high
    float k = steep * (1.0 - moss * lies * smoothstep(11.0, 5.0, vVolc.y) * step(0.05, vVolc.y));
    c = mix(c, rock, k); n = normalize(mix(n, rn, k)); rough = mix(rough, 0.88, k); ao = mix(ao, 1.0, k * 0.8);
  }
  // ---- the hall: the heads of the columns, ground flat and polished by feet
  float in_ = (1.0 - smoothstep(-0.02, 0.02, vmHall(w))) * step(abs(vVolc.y), 0.3), ember = 0.0;
  if (in_ > 0.0) {
    vec4 q = vmHex(o + 0.36, 1.12);
    vec3 cp = texture(uPhoto, vec3(o / 1.6 + q.w * 7.0, 2.0)).rgb, cd = texture(uPhotoDat, vec3(o / 1.6 + q.w * 7.0, 2.0)).rgb;
    float joint = smoothstep(0.462 - px * 0.2, 0.487, q.z + (tiny - 0.5) * 0.02), metal, pl2 = dot(cp, vec3(0.33)) / 0.17;
    vec3 slab = mix(vec3(0.056, 0.049, 0.048), vec3(0.122, 0.104, 0.095), q.w) * mix(1.0, pl2, 0.34) * (0.86 + 0.28 * fine);
    vec4 wheel = vmWheel(w, aa, metal);
    slab = mix(slab, wheel.rgb * 0.72 * mix(1.0, pl2, 0.24), wheel.a);
    slab = mix(slab, vec3(0.010, 0.008, 0.008), joint * (1.0 - smoothstep(0.04, 0.2, px)) * 0.9);
    vec2 dome = q.xy * smoothstep(0.40, 0.5, q.z) * near;
    vec3 hn = normalize(vec3((cd.x - 0.5) * 0.12 + dome.x * 0.5 + (q.w - 0.5) * 0.030, 1.0, (0.5 - cd.y) * 0.12 + dome.y * 0.5 + (vmHash(vec2(q.w, 2.0)) - 0.5) * 0.030));
    c = mix(c, slab, in_); n = normalize(mix(n, hn, in_));
    rough = mix(rough, mix(0.40 + 0.22 * fine * mid + 0.3 * joint, 0.46, metal), in_);
    vmMetal = metal * 0.8 * in_;
    ember = joint * smoothstep(0.50, 0.75, vmNoise(o * 0.45 + 12.0)) * in_;
    shine = max(shine, in_); ao = mix(ao, 1.0, in_);
  }
  ao *= mix(0.30, 1.0, vLay.y);
  for (int i = 0; i < 20; i++) { vec2 k = w - uFeet[i].xy; ao *= 1.0 - 0.55 * exp(-dot(k, k) / (uFeet[i].z * uFeet[i].z)) * step(0.0, N.y) * step(-0.3, vVolc.y); }
  // rain: darker everywhere, and it stands in the hollows of the streets
  float pool = uDamp * shine * smoothstep(0.52, 0.66, mid * 0.6 + broad * 0.55) * (1.0 - in_);
  c *= 1.0 - (0.30 - 0.16 * in_) * uDamp;
  rough = mix(mix(rough, rough * 0.55, uDamp), 0.05, pool);
  n = normalize(mix(n, vec3(0.0, 1.0, 0.0), pool * 0.9));
  albedo = c;
  vmN = n; vmRough = rough; vmAo = ao;
  // the light of the lava on what lies beside it, and the last heat in the cracks
  float heat = vLay.w, crack = smoothstep(0.075, 0.0, abs(vmNoise(o * 1.5 + 77.0) * 0.6 + vmNoise(o * 3.7 + 5.0) * 0.4 - 0.5)) * near;
  volcGlow = vec3(1.0, 0.245, 0.030) * (c + 0.012) * heat * (0.45 + 3.2 * uLamps) * 1.5 + vec3(0.95, 0.13, 0.004) * (crack * smoothstep(0.55, 0.98, heat) * (1.0 - in_) * 0.55 + ember * 0.16 * (0.4 + uLamps));
  volcGlow = vec3(volcGlow.r, volcGlow.g * 0.85, volcGlow.b - 0.04 * volcGlow.r); // firelight, where the film would make it pink
}`;

/** People and creatures: where their feet are, and how wide a shade they leave. */
export const volcanoFeet = { value: Array.from({ length: 20 }, () => new THREE.Vector3(1e4, 1e4, 0.4)) };
export const volcanoDamp = { value: 0 };

function material(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const photos = getSurfaceTextures();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLamps = townLight.glow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLay; varying vec3 vVolc; varying vec3 vVolcN; varying vec4 vLay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvVolc = (modelMatrix * vec4(transformed, 1.0)).xyz; vVolcN = objectNormal; vLay = aLay;');
    if (!fine) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvec3 volcGlow = vec3(0.0);\n${COMMON}`)
        .replace('#include <map_fragment>', PLAIN_GROUND)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += volcGlow;');
      return;
    }
    Object.assign(shader.uniforms, { uPhoto: photos.colour, uPhotoDat: photos.detail, uCliff: townPhotos.col, uCliffDat: townPhotos.dat, uFeet: volcanoFeet, uDamp: volcanoDamp });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvec3 volcGlow = vec3(0.0);\n${COMMON}\n${FINE_GROUND}`)
      .replace('#include <map_fragment>', 'vmGround(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vmRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vmMetal;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(vmN, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += volcGlow;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vmAo; reflectedLight.indirectSpecular *= vmAo * vmAo; reflectedLight.directDiffuse *= mix(1.0, vmAo, 0.25);')
      // wide flat ground turns grey under the contact shadows (see spareGrass in postfx.ts)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => (fine ? 'pv-volcano-ground-1' : 'pv-volcano-ground-plain-1');
  return mat;
}

export interface VolcanoGround { group: THREE.Group; dispose(): void }

export function createVolcanoGround(phone: boolean): VolcanoGround {
  const fine = REALISTIC && townPhotosReady(), mat = material(fine), group = new THREE.Group();
  group.name = 'VolcanoGround';
  const cell = fine ? 0.66 : phone ? 1.5 : 1.15, grow = fine ? 1.085 : 1.2, reach = fine ? 220 : 120;
  // on a coarse grid the hill would hang into the mouth of the lava tube: lines right along its edges keep it open
  const addTo = (lines: Float32Array, more: number[]): Float32Array => (fine ? lines : Float32Array.from([...lines, ...more]).sort());
  const xs = addTo(gridLines(LAND.minX, LAND.maxX, cell, grow, reach), [0.22, -0.75, -6.1, -6.5].map((d) => SCORIA_MOUTH.x + d));
  const zs = addTo(gridLines(LAND.minZ, LAND.maxZ, cell, grow, reach), [-2.55, -2.27, 2.27, 2.55].map((d) => SCORIA_MOUTH.z + d));
  const nx = xs.length, nz = zs.length, all = nx * nz;
  const high = new Float32Array(all), rock = new Float32Array(all), hot = new Float32Array(all);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const l = layAt(xs[i], zs[j]), at = j * nx + i;
    high[at] = l.h; rock[at] = l.rock; hot[at] = l.hot;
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
    open[j * nx + i] = 1 - 0.66 * Math.min(1, more / 9);
  }
  const small = (list: readonly (readonly [number, number, ...unknown[]])[], w: number) => list.map(([x, z]) => ({ x, z, w, d: w }));
  const blocks = [
    ...VOLCANO_HOUSES, LAVA_STALL, TEA_TABLE, { x: SUPPER_FIRE.x, z: SUPPER_FIRE.z, w: 2, d: 2 }, ...small(EMBER_BOWLS, 1.1), ...small(VOLCANO_LAMPS, 0.3),
    ...[...COLUMN_CLUMPS, ...GLASS_SPIRES].map(([x, z, r]) => ({ x, z, w: r * 1.5, d: r * 1.5 })),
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
      lay.set([rock[at], shade, hot[at], heatAt(x, z, high[at])], k * 4);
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
    m.name = 'VolcanoGround';
    m.receiveShadow = true;
    m.castShadow = steep && Math.abs((x0 + x1) / 2 - X) < 80;
    m.renderOrder = 1;
    m.matrixAutoUpdate = false;
    group.add(m);
  }
  void CRATER;
  return {
    group,
    dispose() {
      for (const g of geos) g.dispose();
      mat.dispose();
    },
  };
}

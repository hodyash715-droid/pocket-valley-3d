import * as THREE from 'three';
import { GROTTO_POOL, ISLES_HOUSES, ISLES_LAMPS, ISLES_STALLS, NET_RACK, BEACHED_CANOE, PEARL_HALL } from '../../data/isles';
import { REALISTIC } from '../../rendering/quality';
import { getSurfaceTextures } from '../../rendering/pbrSurfaces';
import { townPhotos, townPhotosReady } from '../town/surfaces';
import { caveAway, islesHeight, LAND, layAt, LIP_Z, roofShape, SEA, SKYLIGHTS, X } from './land';

/**
 * The ground of the Coral Isles in one piece: pale sand down to the bed of the sea, low green, grey limestone,
 * the damp floor of the grotto and the mosaic of the great shell in the hall; and the rock overhead.
 * One material for all of it; computers with the realistic picture get photographed grain and relief.
 */

const f = (n: number): string => n.toFixed(2);
const H = PEARL_HALL;

/** Shared by everything of the isles: time, how deep in the cave the player is, and daylight. */
export const islesLight = { time: { value: 0 }, cave: { value: 0 }, day: { value: 1 } };

const COMMON = /* glsl */ `
varying vec3 vSand; varying vec3 vSandN; varying vec4 vLay; // stone, open sky, green, under the rock
uniform float uTide; uniform float uCave; uniform float uDay;
float ciHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float ciNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(ciHash(i), ciHash(i + vec2(1.0, 0.0)), f.x), mix(ciHash(i + vec2(0.0, 1.0)), ciHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float ciBox(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float ciRoad(vec2 w) {
  float r = ciBox(w, vec2(${f(X)}, 31.0), vec2(1.7, 13.0));
  r = min(r, length((w - vec2(${f(X)}, 34.0)) * vec2(0.72, 1.0)) - 4.6);
  r = min(r, ciBox(w, vec2(${f(X)}, 25.8), vec2(13.0, 0.9)));
  r = min(r, ciBox(w, vec2(${f(X)}, -9.0), vec2(1.7, 17.0)));
  r = min(r, ciBox(w, vec2(${f(X - 17)}, -8.0), vec2(16.0, 1.0)));
  return min(r, ciBox(w, vec2(${f(X + 12)}, -3.3), vec2(12.0, 1.0)));
}
/** Fish scales, or waves, laid row over row. x = ring in a scale 0..1, y = its own number. */
vec2 ciScales(vec2 p) {
  float h = 0.5, row = floor(p.y / h);
  for (int i = 0; i < 2; i++) {
    float r = row - 1.0 + float(i);
    float off = mod(r, 2.0);
    vec2 c = vec2((floor((p.x - off) * 0.5) * 2.0) + 1.0 + off, r * h);
    float d = length(p - c);
    if (d < 1.0) return vec2(d, ciHash(c + 5.0));
  }
  float off = mod(row + 1.0, 2.0);
  return vec2(0.99, ciHash(vec2(floor((p.x - off) * 0.5), row)));
}
/** The floor of the hall: slabs, and in the middle a great shell in a sea of scales. w = 1 where it lies. */
vec4 ciCourt(vec2 w, float grain) {
  vec2 p = w - vec2(${f(H.x)}, ${f(H.z)});
  float court = ciBox(w, vec2(${f(X)}, -78.3), vec2(14.4, 14.2));
  float in_ = 1.0 - smoothstep(-0.5, 0.35, court + (grain - 0.5) * 1.5);
  if (in_ <= 0.0) return vec4(0.0);
  float px = max(length(fwidth(w)), 1e-4);
  vec2 q = w / vec2(1.7, 1.7);
  vec2 e = abs(fract(q) - 0.5);
  float joint = smoothstep(0.5 - 0.022 - px * 0.5, 0.5 - 0.006, max(e.x, e.y)) * (1.0 - smoothstep(0.05, 0.3, px));
  vec3 c = vec3(0.150, 0.200, 0.225) * (0.80 + 0.40 * ciHash(floor(q) + 3.0));
  c = mix(c, vec3(0.030, 0.045, 0.055), joint * 0.8);
  float r = length(p), a = atan(p.x, p.y), aa = px * 1.2 + 0.012;
  if (r < ${f(H.r)} + 0.3) {
    vec3 cream = vec3(0.62, 0.57, 0.47), rose = vec3(0.56, 0.22, 0.24), teal = vec3(0.030, 0.230, 0.250), deep = vec3(0.012, 0.055, 0.110), gold = vec3(0.60, 0.36, 0.09);
    // waves
    vec2 s = ciScales(vec2(p.x, -p.y) / 0.92);
    float sp = px / 0.92 + 0.02;
    vec3 m = mix(teal, deep, 0.35 + 0.5 * s.y);
    m = mix(m, cream, smoothstep(0.86 - sp, 0.86, s.x));
    m = mix(m, mix(teal * 1.6, cream, 0.35), smoothstep(0.60 - sp, 0.60, s.x) * (1.0 - smoothstep(0.72, 0.72 + sp, s.x)));
    m = mix(m, teal * 1.4, 1.0 - smoothstep(0.34, 0.34 + sp, s.x));
    // the shell: ribs that open like a fan from the hinge
    vec2 o = p + vec2(0.0, -2.35);
    float rr = length(o), aa2 = atan(o.x, -o.y);
    float rib = aa2 * 5.4, edge = 4.75 + 0.20 * abs(cos(rib * 1.5707963));
    float fan = max(rr - edge, (abs(aa2) - 1.02) * rr);
    vec3 shell = mix(rose, cream, smoothstep(0.7, 4.6, rr) * 0.75 + 0.18 * sin(rr * 5.2));
    shell *= 0.70 + 0.42 * abs(cos(rib * 1.5707963));
    shell = mix(shell, gold, 1.0 - smoothstep(0.0, 0.03 + aa, abs(rr - edge + 0.28)));
    float hinge = max(abs(o.x) - 1.05, abs(o.y - 0.12) - 0.36);
    m = mix(m, deep, 1.0 - smoothstep(0.10, 0.14 + aa, min(fan, hinge)));
    m = mix(m, shell, 1.0 - smoothstep(-aa, aa, fan));
    m = mix(m, mix(rose, cream, 0.4), 1.0 - smoothstep(-aa, aa, hinge));
    // and the pearl in it
    float pr = length(p + vec2(0.0, 0.55));
    vec3 pearl = mix(vec3(0.74, 0.70, 0.66), vec3(0.50, 0.60, 0.68), smoothstep(0.1, 0.9, pr)) + vec3(0.10, 0.02, 0.06) * sin(pr * 9.0 + 1.0);
    m = mix(m, deep, 1.0 - smoothstep(0.92, 0.95 + aa, pr));
    m = mix(m, pearl, 1.0 - smoothstep(0.82 - aa, 0.82 + aa, pr));
    // border: a rolling wave between two lines of gold
    float band = smoothstep(-aa, aa, r - 6.62);
    float wave = r - 7.08 - 0.17 * sin(a * 30.0);
    m = mix(m, mix(deep, cream, smoothstep(-aa, aa, wave)), band);
    m = mix(m, gold, 1.0 - smoothstep(0.045, 0.065 + aa, abs(r - 6.62)));
    m = mix(m, gold, 1.0 - smoothstep(0.045, 0.065 + aa, abs(r - 7.52)));
    vec2 t = vec2(a * floor(r * 7.0 + 1.0), r * 7.0);
    float tone = ciHash(floor(t) + 7.0), gap = max(abs(fract(t.x) - 0.5), abs(fract(t.y) - 0.5)), seen = 1.0 - smoothstep(0.015, 0.09, px);
    m *= mix(1.0, 0.80 + 0.36 * tone, 0.35 + 0.65 * seen) * mix(1.0, 0.62, smoothstep(0.42, 0.49, gap) * seen);
    c = mix(c, m, 1.0 - smoothstep(-aa, aa, r - ${f(H.r)}));
  }
  return vec4(c, in_);
}
/** Daylight that falls through the holes in the roof, and what it throws round itself. */
float ciShaft(vec3 at) {
  float d = 0.0;
  ${SKYLIGHTS.map(([x, z, r]) => `d += 1.0 - smoothstep(${f(r - 1.0)}, ${f(r + 0.9)}, length(at.xz - vec2(${f(x)}, ${f(z)})) + (ciNoise(at.xz * 1.1) - 0.5) * 0.9);\n  d += 0.16 * (1.0 - smoothstep(${f(r)}, ${f(r + 8)}, length(at.xz - vec2(${f(x)}, ${f(z)}))));`).join('\n  ')}
  return d * uDay;
}
/** Light from the pool, dancing over the rock round it. */
float ciDance(vec3 at) {
  float near = 1.0 - smoothstep(4.0, 13.0, length(at.xz - vec2(${f(GROTTO_POOL.x)}, ${f(GROTTO_POOL.z)})));
  if (near <= 0.0) return 0.0;
  vec2 q = at.xz * 0.8 + at.y * vec2(0.55, -0.4);
  float a = ciNoise(q + vec2(uTide * 0.24, uTide * 0.17)), b = ciNoise(q * 1.7 - vec2(uTide * 0.19, uTide * 0.26));
  return pow(1.0 - abs(a + b - 1.0), 9.0) * near;
}
vec3 ciSandTone(float broad, float mid) { return mix(vec3(0.66, 0.525, 0.345), vec3(0.76, 0.645, 0.455), broad * 0.6 + mid * 0.4); }
`;

/** What the light under the rock is like: hardly any from outside, and more to see by once the eyes are in it. */
const CAVE_LIGHT = /* glsl */ `
  float under = vLay.w, seen_ = mix(0.10, 1.0, uCave);
  reflectedLight.indirectDiffuse *= mix(1.0, seen_, under); reflectedLight.indirectSpecular *= mix(1.0, seen_, under);
  reflectedLight.directDiffuse *= mix(1.0, seen_, under); reflectedLight.directSpecular *= mix(1.0, seen_, under);
  reflectedLight.directDiffuse += diffuseColor.rgb * under * seen_ * (ciShaft(vSand) * vec3(0.62, 0.70, 0.72) + ciDance(vSand) * vec3(0.05, 0.15, 0.16) * (0.35 + 0.65 * uDay));
`;

const PLAIN_GROUND = /* glsl */ `
{
  vec2 w = vSand.xz;
  float broad = ciNoise(w * 0.09), mid = ciNoise(w * 0.6 + 3.0), fine = ciNoise(w * 2.7);
  vec3 c = ciSandTone(broad, mid) * (0.95 + 0.1 * fine);
  c = mix(c, vec3(0.62, 0.47, 0.285), (1.0 - smoothstep(-0.6, 0.5, ciRoad(w) + (mid - 0.5) * 1.2)) * 0.55);
  c *= mix(0.60, 1.0, smoothstep(${f(SEA)}, ${f(SEA + 0.17)}, vSand.y + (mid - 0.5) * 0.06));
  vec3 grass = mix(vec3(0.17, 0.33, 0.075), vec3(0.34, 0.48, 0.12), fine * 0.6 + broad * 0.4);
  c = mix(c, grass, smoothstep(0.45, 0.60, vLay.z + (mid - 0.5) * 0.7 + (fine - 0.5) * 0.3 - 0.45 * (1.0 - smoothstep(-0.4, 0.9, ciRoad(w)))));
  float up = normalize(vSandN).y;
  vec3 s = mix(vec3(0.36, 0.35, 0.31), vec3(0.52, 0.50, 0.44), ciNoise(vec2((vSand.x + vSand.z) * 0.5, vSand.y * 1.6)) * 0.7 + 0.3 * fine);
  s = mix(s, vec3(0.20, 0.34, 0.09), smoothstep(0.55, 0.80, up + (mid - 0.5) * 0.4) * (1.0 - vLay.w) * smoothstep(1.2, 3.0, vSand.y));
  s = mix(vec3(0.13, 0.14, 0.125), s, smoothstep(${f(SEA)}, 0.55, vSand.y + (mid - 0.5) * 0.3 + vLay.w * 2.0));
  s = mix(s, mix(vec3(0.17, 0.185, 0.225), vec3(0.27, 0.28, 0.32), fine * 0.5 + mid * 0.5), vLay.w);
  vec4 court = ciCourt(w, mid * 0.6 + fine * 0.4);
  s = mix(s, court.rgb * 1.25, court.a * step(vSand.y, 0.4) * step(0.7, up));
  c = mix(c, s, smoothstep(0.35, 0.65, vLay.x));
  diffuseColor.rgb = c * mix(0.5, 1.0, vLay.y);
}`;

/** The same, with photographed stone, ripples and grain. */
const FINE_GROUND = /* glsl */ `
uniform highp sampler2DArray uPhoto; uniform highp sampler2DArray uPhotoDat; uniform highp sampler2DArray uCliff; uniform highp sampler2DArray uCliffDat;
uniform vec3 uFeet[20];
vec3 ciN; float ciRough; float ciAo;
float ciRipple(vec2 w) {
  vec2 q = vec2(dot(w, vec2(0.42, 0.90)), dot(w, vec2(-0.90, 0.42)));
  q.x += ciNoise(w * 0.5) * 1.7 + ciNoise(w * vec2(1.4, 1.2) + 9.0) * 0.34;
  float t = fract(q.x * 4.4), a = t < 0.6 ? smoothstep(0.0, 0.6, t) : 1.0 - smoothstep(0.6, 1.0, t);
  return a * 0.012 * smoothstep(0.35, 0.75, ciNoise(w * 0.33 + 2.0)) + 0.030 * ciNoise(w * 0.9) + 0.016 * ciNoise(w * 2.3 + 5.0);
}
void ciGround(inout vec3 albedo) {
  vec2 w = vSand.xz;
  float px = max(length(fwidth(w)), 1e-4);
  vec3 N = normalize(vSandN);
  float broad = ciNoise(w * 0.07) * 0.6 + ciNoise(w * 0.19 + 4.0) * 0.4, mid = ciNoise(w * 0.6 + 3.0), fine = ciNoise(w * 3.1);
  float rockW = smoothstep(0.35, 0.65, vLay.x + (fine - 0.5) * 0.3 * (1.0 - vLay.w));
  // ---- sand, darker and smooth where the water has been
  vec3 sand = mix(vec3(0.560, 0.425, 0.262), vec3(0.655, 0.530, 0.352), broad) * (0.94 + 0.10 * mid);
  float road = 1.0 - smoothstep(-0.9, 0.7, ciRoad(w) + (mid - 0.5) * 1.5 + (fine - 0.5) * 0.5);
  float tide = 1.0 - smoothstep(${f(SEA + 0.02)}, ${f(SEA + 0.18)}, vSand.y + (mid - 0.5) * 0.09 + 0.018 * sin(uTide * 0.9 + w.x * 0.35 + w.y * 0.2));
  vec2 slope = vec2(0.0);
  float soft = (1.0 - smoothstep(0.03, 0.16, px)) * (1.0 - rockW), e = max(0.014, px * 0.7);
  if (soft > 0.0) {
    float h0 = ciRipple(w);
    slope = vec2(ciRipple(w + vec2(e, 0.0)) - h0, ciRipple(w + vec2(0.0, e)) - h0) / e * soft * (1.0 - 0.8 * tide);
  }
  float grain = 1.0 - smoothstep(0.003, 0.016, px);
  if (grain > 0.0) {
    float g = ciHash(floor(w * 150.0));
    sand *= 1.0 + (g - 0.5) * 0.34 * grain;
    // crumbs of shell and coral
    vec2 k = floor(w * 34.0);
    float bit = step(0.972, ciHash(k + 11.0));
    sand = mix(sand, mix(vec3(0.80, 0.76, 0.70), vec3(0.72, 0.42, 0.36), step(0.6, ciHash(k + 2.0))), bit * 0.75 * grain * (1.0 - road * 0.6));
    slope += (vec2(ciHash(floor(w * 150.0) + 3.0), ciHash(floor(w * 150.0) + 8.0)) - 0.5) * 0.32 * grain * (1.0 - tide);
  }
  vec3 dirt = texture(uPhoto, vec3(w / 2.4, 2.0)).rgb, dirtDat = texture(uPhotoDat, vec3(w / 2.4, 2.0)).rgb;
  dirt = mix(dirt, vec3(dot(dirt, vec3(0.34))), 0.5) * vec3(1.62, 1.18, 0.80);
  float pressed = road * smoothstep(0.24, 0.56, mid * 0.55 + dot(dirt, vec3(0.25)) + road * 0.20);
  sand = mix(sand, mix(sand * 0.80, dirt, 0.6), pressed * 0.85);
  slope *= 1.0 - 0.7 * road;
  float rough = mix(0.93, 0.30, tide);
  sand *= mix(1.0, 0.50, tide);
  // ---- low green: creeping plants over the sand, thickest inland
  float grow = smoothstep(0.42, 0.62, vLay.z + (mid - 0.5) * 0.7 + (fine - 0.5) * 0.35 - 0.5 * road);
  vec3 turf = texture(uPhoto, vec3(w * 0.46, 0.0)).rgb * vec3(1.02, 1.08, 0.62);
  sand = mix(sand, turf, grow * 0.94);
  slope *= 1.0 - grow;
  vec2 tilt = (dirtDat.xy * 2.0 - 1.0) * vec2(1.0, -1.0);
  vec3 n = normalize(N + vec3(-slope.x, 0.0, -slope.y) + vec3(tilt.x, 0.0, tilt.y) * (0.7 * pressed + 0.5 * grow));
  float ao = 1.0;
  // ---- limestone: swells, pits and seams; green on its shoulders, black at the water line
  if (rockW > 0.0) {
    float s = smoothstep(0.36, 0.64, abs(N.x) / (abs(N.x) + abs(N.z) + 1e-4));
    float lies = smoothstep(0.62, 0.88, abs(N.y));
    vec2 a = vec2(vSand.z + 3.1, vSand.y) / 4.6, b = vec2(vSand.x, vSand.y + 1.7) / 4.6, t = w / 4.6;
    vec3 ph = mix(mix(texture(uCliff, vec3(b, 7.0)).rgb, texture(uCliff, vec3(a, 7.0)).rgb, s), texture(uCliff, vec3(t, 7.0)).rgb, lies);
    vec3 da = texture(uCliffDat, vec3(a, 7.0)).rgb, db = texture(uCliffDat, vec3(b, 7.0)).rgb, dt = texture(uCliffDat, vec3(t, 7.0)).rgb;
    vec2 q = (s > 0.5 ? a : b) * 4.7;
    float close_ = dot(texture(uCliff, vec3(mix(q, t * 4.7, step(0.5, lies)), 7.0)).rgb, vec3(0.33)) / 0.34, lum = dot(ph, vec3(0.33)) / 0.34;
    float along = mix(vSand.x, vSand.z, step(0.5, s));
    float seam = ciNoise(vec2(vSand.y * 1.7 + mid * 1.4, along * 0.10)), pit = ciNoise(vec2(along * 2.3, vSand.y * 2.1) + broad * 3.0);
    vec3 stone = mix(vec3(0.255, 0.245, 0.215), vec3(0.430, 0.415, 0.365), seam) * mix(1.0, lum, 0.9) * mix(1.0, close_, 0.5);
    float drip = smoothstep(0.52, 0.85, ciNoise(vec2(along * 1.7, vSand.y * 0.10 + 3.0)) * 0.7 + 0.3 * ciNoise(vec2(along * 6.0, vSand.y * 0.3)));
    stone *= (1.0 - 0.50 * drip * (1.0 - lies)) * mix(0.62, 1.0, smoothstep(0.20, 0.42, pit));
    float line = 1.0 - smoothstep(${f(SEA + 0.1)}, 0.62, vSand.y + (mid - 0.5) * 0.5);
    stone = mix(stone, vec3(0.050, 0.055, 0.044) * (0.6 + 0.8 * close_), line * (1.0 - vLay.w));
    float moss = smoothstep(0.40, 0.66, N.y * 0.75 + (mid - 0.5) * 0.7 + (fine - 0.5) * 0.4 - 0.10 * lum) * (1.0 - vLay.w) * smoothstep(0.9, 2.6, vSand.y);
    stone = mix(stone, texture(uPhoto, vec3(w * 0.46 + vSand.y * 0.2, 0.0)).rgb * vec3(0.72, 0.86, 0.48), moss * 0.92);
    // ---- under the rock: bluish, wet in places, flowstone down the walls
    vec3 cave = mix(vec3(0.105, 0.112, 0.135), vec3(0.215, 0.215, 0.235), seam * 0.6 + broad * 0.4) * mix(1.0, lum, 0.95) * mix(1.0, close_, 0.55);
    float flow = smoothstep(0.55, 0.78, ciNoise(vec2(along * 0.8, 1.5 + vSand.y * 0.05)) * 0.75 + 0.25 * ciNoise(vec2(along * 4.0, vSand.y * 0.2))) * (1.0 - lies);
    cave = mix(cave, vec3(0.42, 0.37, 0.30) * mix(0.75, 1.15, ciNoise(vec2(along * 7.0, vSand.y * 0.35))) * mix(1.0, lum, 0.35), flow * 0.8);
    float damp = smoothstep(0.42, 0.66, mid * 0.7 + broad * 0.5 - 0.12) * lies * step(0.0, N.y);
    float worn = (1.0 - smoothstep(-1.4, 1.2, ciBox(w, vec2(${f(X)}, -44.0), vec2(1.7, 20.0)) + (mid - 0.5) * 2.2)) * lies * step(0.0, N.y);
    cave = mix(cave, vec3(0.25, 0.215, 0.165) * mix(1.0, lum, 0.5) * (0.86 + 0.28 * fine), worn * 0.7);
    cave *= 1.0 - 0.42 * damp;
    stone = mix(stone, cave, vLay.w);
    vec2 d = mix(db.xy, da.xy, s) * 2.0 - 1.0;
    vec3 bend = mix(vec3(d.x * sign(N.z), d.y, 0.0), vec3(0.0, d.y, -d.x * sign(N.x)), s);
    vec3 rn = normalize(N + bend * 0.9 * (1.0 - lies) + vec3((dt.x - 0.5), 0.0, (0.5 - dt.y)) * 1.5 * lies * (1.0 - 0.6 * damp * vLay.w));
    float rr = mix(mix(0.90, 0.32, line * (1.0 - vLay.w)), mix(mix(0.72, 0.42, flow), 0.10, damp * 0.9), vLay.w);
    // the floor of the hall
    vec4 court = ciCourt(w, mid * 0.6 + fine * 0.4);
    court.a *= step(vSand.y, 0.4) * step(0.7, N.y);
    if (court.a > 0.0) {
      vec3 dd = texture(uCliffDat, vec3(w / 2.9, 7.0)).rgb;
      stone = mix(stone, court.rgb * mix(1.0, dot(texture(uCliff, vec3(w / 2.9, 7.0)).rgb, vec3(0.33)) / 0.34, 0.35), court.a);
      rn = normalize(mix(rn, normalize(vec3((dd.x - 0.5) * 0.22, 1.0, (0.5 - dd.y) * 0.22)), court.a));
      rr = mix(rr, 0.24 + 0.30 * dd.b, court.a);
    }
    sand = mix(sand, stone, rockW);
    n = normalize(mix(n, mix(rn, N, moss * 0.5), rockW));
    rough = mix(rough, mix(rr, 0.95, moss), rockW);
  }
  ao *= mix(0.32, 1.0, vLay.y);
  for (int i = 0; i < 20; i++) { vec2 k = w - uFeet[i].xy; ao *= 1.0 - 0.55 * exp(-dot(k, k) / (uFeet[i].z * uFeet[i].z)) * step(0.0, N.y); }
  albedo = sand;
  ciN = n; ciRough = rough; ciAo = ao;
}`;

/** People and creatures: where their feet are, and how wide a shade they leave. */
export const islesFeet = { value: Array.from({ length: 20 }, () => new THREE.Vector3(1e4, 1e4, 0.4)) };

function material(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const photos = getSurfaceTextures();
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTide: islesLight.time, uCave: islesLight.cave, uDay: islesLight.day });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLay; varying vec3 vSand; varying vec3 vSandN; varying vec4 vLay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSand = (modelMatrix * vec4(transformed, 1.0)).xyz; vSandN = objectNormal; vLay = aLay;');
    if (!fine) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}`).replace('#include <map_fragment>', PLAIN_GROUND)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${CAVE_LIGHT}`);
      return;
    }
    Object.assign(shader.uniforms, { uPhoto: photos.colour, uPhotoDat: photos.detail, uCliff: townPhotos.col, uCliffDat: townPhotos.dat, uFeet: islesFeet });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}\n${FINE_GROUND}`)
      .replace('#include <map_fragment>', 'ciGround(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = ciRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(ciN, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= ciAo; reflectedLight.indirectSpecular *= ciAo * ciAo; reflectedLight.directDiffuse *= mix(1.0, ciAo, 0.25);\n${CAVE_LIGHT}`)
      // wide flat sand turns grey under the contact shadows (see spareGrass in postfx.ts)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => (fine ? 'pv-isles-ground-1' : 'pv-isles-ground-plain-1');
  return mat;
}

/** Lines of a grid: `cell` metres apart over the land, wider and wider beyond it. */
export function gridLines(min: number, max: number, cell: number, grow: number, beyond: number): Float32Array {
  const inner = Math.round((max - min) / cell), side: number[] = [];
  for (let step = cell, d = 0; d < beyond; ) { step *= grow; d += step; side.push(d); }
  return Float32Array.from([...side.map((d) => min - d).reverse(), ...Array.from({ length: inner + 1 }, (_, i) => min + ((max - min) * i) / inner), ...side.map((d) => max + d)]);
}

export interface IslesGround { group: THREE.Group; dispose(): void }

export function createIslesGround(phone: boolean): IslesGround {
  const fine = REALISTIC && townPhotosReady();
  const mat = material(fine);
  const group = new THREE.Group();
  group.name = 'IslesGround';
  const cell = fine ? 0.62 : phone ? 1.5 : 1.15, grow = fine ? 1.075 : 1.18, reach = fine ? 260 : 120;
  const xs = gridLines(LAND.minX, LAND.maxX, cell, grow, reach), zs = gridLines(LAND.minZ, LAND.maxZ, cell, grow, reach);
  const nx = xs.length, nz = zs.length, all = nx * nz;
  const high = new Float32Array(all), rock = new Float32Array(all), green = new Float32Array(all), under = new Float32Array(all);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const l = layAt(xs[i], zs[j]), at = j * nx + i;
    high[at] = l.h; rock[at] = l.rock; green[at] = l.green; under[at] = l.under;
  }
  // on a coarse grid the foot of a wall would be smeared with sand: stone starts one step earlier there
  if (!fine) {
    const first = rock.slice();
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const at = j * nx + i;
      if (!first[at] && (first[at + 1] || first[at - 1] || first[at + nx] || first[at - nx])) rock[at] = 1;
    }
  }
  // how much sky a point sees: its height against the ground round it
  const open = new Float32Array(all).fill(1), span = Math.max(1, Math.round(2.4 / cell));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let more = 0;
    const h = high[j * nx + i];
    if (h < SEA - 0.6) continue;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) for (const k of [1, 2]) {
      const q = Math.min(nz - 1, Math.max(0, j + Math.round((b * span * k) / 2))) * nx + Math.min(nx - 1, Math.max(0, i + Math.round((a * span * k) / 2)));
      more += Math.min(1, Math.max(0, high[q] - h) / (2.2 * k));
    }
    open[j * nx + i] = 1 - 0.72 * Math.min(1, more / 9);
  }
  const blocks = [...ISLES_HOUSES.filter((h) => !h.stilts), ...ISLES_STALLS, NET_RACK, BEACHED_CANOE, ...ISLES_LAMPS.map(([x, z]) => ({ x, z, w: 0.3, d: 0.3 }))];
  const geos: THREE.BufferGeometry[] = [], per = fine ? 34 : 24, n = new THREE.Vector3();
  const show = (g: THREE.BufferGeometry, cast: boolean): void => {
    g.computeBoundingSphere();
    geos.push(g);
    const m = new THREE.Mesh(g, mat);
    m.name = 'IslesGround';
    m.receiveShadow = true;
    m.castShadow = cast;
    m.renderOrder = 1;
    m.matrixAutoUpdate = false;
    group.add(m);
  };
  for (let pj = 0; pj < nz - 1; pj += per) for (let pi = 0; pi < nx - 1; pi += per) {
    const w = Math.min(per, nx - 1 - pi), d = Math.min(per, nz - 1 - pj), count = (w + 1) * (d + 1);
    const pos = new Float32Array(count * 3), nrm = new Float32Array(count * 3), lay = new Float32Array(count * 4);
    let stone = false, dry = false, k = 0;
    for (let j = pj; j <= pj + d; j++) for (let i = pi; i <= pi + w; i++, k++) {
      const x = xs[i], z = zs[j], at = j * nx + i;
      const l = Math.max(0, i - 1), r = Math.min(nx - 1, i + 1), t = Math.max(0, j - 1), b = Math.min(nz - 1, j + 1);
      n.set(-(high[j * nx + r] - high[j * nx + l]) / (xs[r] - xs[l]), 1, -(high[b * nx + i] - high[t * nx + i]) / (zs[b] - zs[t])).normalize();
      pos.set([x, high[at], z], k * 3);
      nrm.set([n.x, n.y, n.z], k * 3);
      let shade = open[at];
      if (z > 12 && z < 50) for (const q of blocks) {
        const e = Math.hypot(Math.max(0, Math.abs(x - q.x) - q.w / 2), Math.max(0, Math.abs(z - q.z) - q.d / 2));
        if (e < 1.4) shade *= 0.62 + 0.38 * (e / 1.4);
      }
      lay.set([rock[at], shade, green[at], under[at]], k * 4);
      if (rock[at] > 0.5 && high[at] > 2) stone = true;
      if (high[at] > SEA - 1.6) dry = true;
    }
    if (!dry) continue; // the bed of the open sea is never seen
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
    show(g, stone && Math.abs(xs[pi] - X) < 80);
  }
  show(roof(fine ? 0.55 : phone ? 1.6 : 1.2), true);
  return {
    group,
    dispose() {
      for (const g of geos) g.dispose();
      mat.dispose();
    },
  };
}

/** The rock overhead: its underside, its top, the edge over the mouth and the rims of the holes in it. */
function roof(cell: number): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], lay: number[] = [];
  const x0 = X - 25, z1 = LIP_Z, nx = Math.ceil(50 / cell), nz = Math.ceil((z1 + 105) / cell);
  const below = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, roofShape(x, z), z);
  const above = (x: number, z: number): THREE.Vector3 => {
    const thick = roofShape(x, z) + 3.4, land = islesHeight(x, z) - 0.6, k = Math.min(1, Math.max(0, (caveAway(x, z) - 1.5) / 3));
    return new THREE.Vector3(x, thick * (1 - k) + Math.max(land, thick * 0.6) * k, z);
  };
  const flat = (at: (x: number, z: number) => THREE.Vector3, x: number, z: number, s: number): THREE.Vector3 => {
    const e = cell * 0.7;
    return new THREE.Vector3((at(x - e, z).y - at(x + e, z).y) * s, 2 * e * s, (at(x, z - e).y - at(x, z + e).y) * s).normalize();
  };
  const push = (p: THREE.Vector3, n: THREE.Vector3, sky: number, under: number): void => { pos.push(p.x, p.y, p.z); nrm.push(n.x, n.y, n.z); lay.push(1, sky, 0, under); };
  // corners near the rim of a hole move onto it
  const corner = (i: number, j: number): { x: number; z: number; hole: boolean } => {
    let x = x0 + i * cell, z = z1 - j * cell, hole = false;
    for (const [hx, hz, r] of SKYLIGHTS) {
      const d = Math.hypot(x - hx, z - hz);
      if (Math.abs(d - r) < cell * 0.71 && d > 0.01) { x = hx + ((x - hx) / d) * r; z = hz + ((z - hz) / d) * r; hole = true; } else if (d < r) hole = true;
    }
    return { x, z, hole };
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const q = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
    if (q.every((c) => caveAway(c.x, c.z) > 4.4)) continue;
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]] as const) {
      if (q[a].hole && q[b].hole && q[c].hole) continue;
      for (const k of [a, c, b]) { const { x, z } = q[k]; push(below(x, z), flat(below, x, z, -1), 0.75, 1); }
      for (const k of [a, b, c]) { const { x, z } = q[k]; push(above(x, z), flat(above, x, z, 1), 1, 0); }
    }
  }
  // the edge over the mouth
  const strip = (at: (t: number) => { x: number; z: number; n: THREE.Vector3 }, n: number, under: number): void => {
    for (let i = 0; i < n; i++) {
      const p = at(i / n), q = at((i + 1) / n), a = below(p.x, p.z), b = below(q.x, q.z), c = above(q.x, q.z), d = above(p.x, p.z), rows = 4;
      for (let k = 0; k < rows; k++) {
        const bulge = (t: number, m: THREE.Vector3): THREE.Vector3 => m.clone().multiplyScalar(0.7 * Math.sin(Math.PI * t) * (under ? -0.3 : 1));
        const l = (u: THREE.Vector3, v: THREE.Vector3, t: number, m: THREE.Vector3): THREE.Vector3 => u.clone().lerp(v, t).add(bulge(t, m));
        const t0 = k / rows, t1 = (k + 1) / rows, A = l(a, d, t0, p.n), B = l(b, c, t0, q.n), C = l(b, c, t1, q.n), D = l(a, d, t1, p.n);
        for (const [v, m] of [[A, p.n], [B, q.n], [C, q.n], [A, p.n], [C, q.n], [D, p.n]] as const) push(v, m, 1, under);
      }
    }
  };
  const front = new THREE.Vector3(0, 0, 1);
  strip((t) => ({ x: x0 + t * 50, z: z1, n: front }), Math.ceil(50 / cell), 0);
  for (const [hx, hz, r] of SKYLIGHTS) strip((t) => { const a = -t * Math.PI * 2; return { x: hx + Math.sin(a) * r, z: hz + Math.cos(a) * r, n: new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a)) }; }, 30, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute('aLay', new THREE.BufferAttribute(new Float32Array(lay), 4));
  return g;
}

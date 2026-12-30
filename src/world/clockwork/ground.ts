import * as THREE from 'three';
import { ARMILLARY, BOILER, CLOCK_TABLE, FURNACE, GEAR_STALL, HAMMER, HOUR_DIAL, HOUR_LAMPS, HOUR_PILLARS, INGOTS, RAILS_Z, SUNKEN_COGS, VALE_HOUSES, VALE_LAMPS, WINDMILLS } from '../../data/clockwork';
import { getSurfaceTextures } from '../../rendering/pbrSurfaces';
import { REALISTIC } from '../../rendering/quality';
import { gridLines } from '../isles/ground';
import { townPhotos, townPhotosReady } from '../town/surfaces';
import { LAND, layAt, VALE_ROADS, X, Z } from './land';

/**
 * The ground of the Winding Vale in one piece: golden meadows, streets of small setts with a cogwheel laid into
 * the square, the iron plates of the foundry and the great clock in the floor of the Hall of Hours, whose hands
 * tell the hour of the day. Computers with the realistic picture get photographed grain and relief.
 */

const f = (n: number): string => n.toFixed(3);

/** Shared by everything that moves here: seconds, and the angles of the two hands (hour, minute). */
export const valeLight = { time: { value: 0 }, hands: { value: new THREE.Vector2() } };

const COMMON = /* glsl */ `
varying vec3 vVale; varying vec3 vValeN; varying vec4 vLay; // bare rock, open sky, canal, -
uniform vec2 uHands;
float cwHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float cwNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cwHash(i), cwHash(i + vec2(1.0, 0.0)), f.x), mix(cwHash(i + vec2(0.0, 1.0)), cwHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float cwBox(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
/** Metres from the streets of setts, from the iron floor of the foundry and from the polished floor of the hall. */
float cwStreet(vec2 w) {
  float r = cwBox(w, vec2(${f(X)}, ${f(Z + 24.9)}), vec2(47.0, 17.4));
  r = min(r, cwBox(w, vec2(${f(X)}, ${f(Z + 46.6)}), vec2(18.0, 5.2)));
  ${VALE_ROADS.map(([x, z, w, d]) => `r = min(r, cwBox(w, vec2(${f(x)}, ${f(z)}), vec2(${f(w)}, ${f(d)})));`).join('\n  ')}
  return r;
}
float cwPlates(vec2 w) { return cwBox(w, vec2(${f(X)}, ${f(Z - 45.3)}), vec2(20.6, 13.4)); }
float cwHall(vec2 w) { return min(cwBox(w, vec2(${f(X)}, ${f(Z - 82.4)}), vec2(15.4, 17.4)), cwBox(w, vec2(${f(X)}, ${f(Z - 63.6)}), vec2(4.0, 3.0))); }
/** Rows of small setts. xy = place inside a stone 0..1, zw = its number. */
vec4 cwSetts(vec2 w) {
  vec2 q = w / vec2(0.30, 0.21);
  q.x += mod(floor(q.y), 2.0) * 0.5 + (cwHash(vec2(floor(q.y), 3.0)) - 0.5) * 0.4;
  return vec4(fract(q), floor(q));
}
/** The rim of a cogwheel round the middle: below 0 inside. */
float cwCog(vec2 p, float r, float teeth, float deep) {
  float a = atan(p.y, p.x), t = abs(fract(a / 6.2831853 * teeth) - 0.5) * 2.0;
  return length(p) - r - deep * (smoothstep(0.36, 0.60, t) - 0.5) * 2.0;
}
/** The cogwheel of dark stones and brass in the middle of the square. x = dark, y = brass. */
vec2 cwSquare(vec2 w, float aa) {
  vec2 p = w - vec2(${f(ARMILLARY.x)}, ${f(ARMILLARY.z)});
  float r = length(p);
  if (r > 8.0) return vec2(0.0);
  float rim = cwCog(p, 6.4, 24.0, 0.42), dark = (1.0 - smoothstep(-aa, aa, rim)) * smoothstep(-aa, aa, r - 5.0);
  float spoke = abs(sin(atan(p.y, p.x) * 3.0)) * r / 3.0;
  dark = max(dark, (1.0 - smoothstep(0.24, 0.24 + aa, spoke)) * step(r, 5.1) * step(3.2, r));
  float ring = min(abs(r - 5.0), min(abs(r - 3.2), abs(rim)));
  return vec2(dark, 1.0 - smoothstep(0.035, 0.035 + aa, ring));
}
/** One hand of the great clock: from the middle to its tip. */
float cwHand(vec2 p, float a, float len, float wide) {
  vec2 d = vec2(sin(a), -cos(a));
  float y = dot(p, d), x = abs(dot(p, vec2(-d.y, d.x)));
  float w = wide * (y < 0.0 ? 1.0 : mix(1.0, 0.30, smoothstep(0.0, len, y))) + wide * 1.5 * (1.0 - smoothstep(0.0, 0.62, abs(y - len * 0.74)));
  return max(x - w, max(y - len, -y - 1.15));
}
/** The clock in the floor. w = 1 on it; how much of it is metal comes back in "metal". */
vec4 cwDial(vec2 w, float aa, out float metal) {
  metal = 0.0;
  vec2 p = w - vec2(${f(HOUR_DIAL.x)}, ${f(HOUR_DIAL.z)});
  float r = length(p);
  if (r > ${f(HOUR_DIAL.r + 0.4)}) return vec4(0.0);
  float a = atan(p.x, -p.y), turn = a / 6.2831853;
  vec3 cream = vec3(0.60, 0.545, 0.43), ink = vec3(0.022, 0.030, 0.060), blue = vec3(0.030, 0.070, 0.165), brass = vec3(0.62, 0.40, 0.13), rust = vec3(0.34, 0.085, 0.035);
  vec3 c = cream * (0.93 + 0.12 * cwNoise(p * 1.7));
  // sun of twelve and twelve rays round a cogwheel
  float ray = abs(fract(turn * 12.0 + 0.5) - 0.5) * 2.0, ray2 = abs(fract(turn * 12.0) - 0.5) * 2.0;
  c = mix(c, brass * 0.9, (1.0 - smoothstep(-aa, aa, (r - 2.3) - 2.5 * (1.0 - ray))) );
  c = mix(c, rust, (1.0 - smoothstep(-aa, aa, (r - 2.3) - 1.5 * (1.0 - ray2))));
  float cog = cwCog(p, 2.25, 20.0, 0.17);
  c = mix(c, blue, 1.0 - smoothstep(-aa, aa, cog));
  float hub = abs(fract(turn * 6.0) - 0.5) * r;
  c = mix(c, brass, (1.0 - smoothstep(0.05, 0.05 + aa, abs(cog))) + step(r, 1.9) * step(1.2, r) * (1.0 - smoothstep(0.10, 0.10 + aa, hub)) + (1.0 - smoothstep(1.2, 1.2 + aa, r)));
  // hours and minutes
  float h = (fract(turn * 12.0 + 0.5) - 0.5) * 0.5235988 * r, quarter = step(abs(fract(turn * 4.0 + 0.5) - 0.5), 0.09);
  float bar = max(abs(h) - mix(0.10, 0.24, quarter), abs(r - 6.02) - mix(0.52, 0.66, quarter));
  float slit = max(abs(h) - 0.085, abs(r - 6.02) - 0.40);
  c = mix(c, ink, 1.0 - smoothstep(-aa, aa, mix(bar, max(bar, -slit), quarter)));
  float m = (fract(turn * 60.0 + 0.5) - 0.5) * 0.1047198 * r;
  c = mix(c, ink, 1.0 - smoothstep(-aa, aa, max(abs(m) - 0.028, abs(r - 7.02) - 0.17)));
  // rim
  float rim = smoothstep(-aa, aa, r - 7.36);
  c = mix(c, blue, rim);
  float stud = length(vec2((fract(turn * 36.0) - 0.5) * 0.1745329 * r, r - 7.78)) - 0.13;
  float line = min(min(abs(r - 7.36), abs(r - ${f(HOUR_DIAL.r)})), abs(r - 5.24)) - 0.045;
  float gold = max(1.0 - smoothstep(-aa, aa, line), rim * (1.0 - smoothstep(-aa, aa, stud)));
  c = mix(c, brass, gold);
  // the hands: steel, let into the stone, and pointing at the hour
  float hand = min(cwHand(p, uHands.x, 4.35, 0.20), cwHand(p, uHands.y, 6.5, 0.13));
  c = mix(c, brass, 1.0 - smoothstep(0.05, 0.05 + aa, hand));
  c = mix(c, vec3(0.018, 0.026, 0.050), 1.0 - smoothstep(-aa, aa, hand));
  c = mix(c, brass, 1.0 - smoothstep(0.34, 0.34 + aa, r));
  metal = clamp(gold + (1.0 - smoothstep(0.05, 0.05 + aa, hand)) + (1.0 - smoothstep(0.34, 0.34 + aa, r)), 0.0, 1.0);
  float in_ = 1.0 - smoothstep(-aa, aa, r - ${f(HOUR_DIAL.r)});
  metal *= in_;
  return vec4(c, in_);
}
`;

const PLAIN_GROUND = /* glsl */ `
{
  vec2 w = vVale.xz;
  float broad = cwNoise(w * 0.07), mid = cwNoise(w * 0.6 + 3.0), fine = cwNoise(w * 2.6), up = normalize(vValeN).y, px = max(length(fwidth(w)), 1e-4), aa = px * 0.8 + 0.01;
  vec3 c = mix(vec3(0.44, 0.40, 0.11), vec3(0.64, 0.49, 0.145), broad * 0.6 + fine * 0.4);
  c = mix(c, vec3(0.30, 0.38, 0.11), smoothstep(0.55, 0.75, cwNoise(w * 0.11 + 9.0)) * 0.7);
  // streets
  float street = 1.0 - smoothstep(-0.25, 0.25, cwStreet(w) + (mid - 0.5) * 0.7);
  vec4 s = cwSetts(w * 0.62);
  float seen = 1.0 - smoothstep(0.05, 0.16, px);
  vec3 pave = vec3(0.62, 0.465, 0.305) * (0.88 + 0.12 * broad + 0.20 * (cwHash(s.zw) - 0.5) * seen);
  vec2 sq = cwSquare(w, aa);
  pave = mix(pave, vec3(0.29, 0.245, 0.225), sq.x * 0.85);
  pave = mix(pave, vec3(0.74, 0.52, 0.20), sq.y);
  pave *= 1.0 - 0.30 * smoothstep(0.38, 0.49, max(abs(s.x - 0.5), abs(s.y - 0.5))) * seen;
  c = mix(c, pave, street);
  // ballast under the rails
  c = mix(c, vec3(0.32, 0.30, 0.28) * (0.8 + 0.4 * fine), 1.0 - smoothstep(-0.3, 0.3, abs(w.y - ${f(RAILS_Z)}) - 2.0 + (mid - 0.5) * 0.5));
  // iron floor of the foundry
  float iron = 1.0 - smoothstep(-0.6, 0.5, cwPlates(w) + (mid - 0.5) * 2.4);
  vec2 q = w / 1.9; float tone = cwHash(floor(q));
  vec3 plate = mix(vec3(0.27, 0.275, 0.29), vec3(0.40, 0.255, 0.165), smoothstep(0.45, 0.80, tone * 0.5 + mid * 0.6));
  plate *= 1.0 - 0.45 * smoothstep(0.47, 0.49, max(abs(fract(q.x) - 0.5), abs(fract(q.y) - 0.5))) * seen;
  c = mix(c, plate, iron);
  // rock
  vec3 rock = mix(vec3(0.42, 0.355, 0.285), vec3(0.60, 0.52, 0.42), cwNoise(vec2((vVale.x + vVale.z) * 0.4, vVale.y * 1.3)) * 0.7 + 0.3 * fine);
  c = mix(c, rock, smoothstep(0.35, 0.65, vLay.x) * (1.0 - smoothstep(0.80, 0.93, up) * step(0.2, vVale.y)));
  c = mix(c, vec3(0.13, 0.15, 0.115), smoothstep(-0.25, -0.75, vVale.y));
  // the hall
  float hall = (1.0 - smoothstep(-0.05, 0.05, cwHall(w))) * step(abs(vVale.y), 0.3), metal;
  if (hall > 0.0) {
    vec2 t = w / 1.6; vec3 h = mix(vec3(0.245, 0.225, 0.245), vec3(0.355, 0.325, 0.315), mod(floor(t.x) + floor(t.y), 2.0)) * (0.92 + 0.16 * cwHash(floor(t)));
    vec4 dial = cwDial(w, aa, metal);
    h = mix(h, dial.rgb * 1.3, dial.a);
    c = mix(c, h, hall);
  }
  diffuseColor.rgb = c * mix(0.5, 1.0, vLay.y);
}`;

/** The same, with photographed stone, turf and grain. */
const FINE_GROUND = /* glsl */ `
uniform highp sampler2DArray uPhoto; uniform highp sampler2DArray uPhotoDat; uniform highp sampler2DArray uCliff; uniform highp sampler2DArray uCliffDat;
uniform vec3 uFeet[20]; uniform float uDamp;
vec3 cwN; float cwRough; float cwAo; float cwMetal;
vec2 cwTilt(vec3 d) { return (d.xy * 2.0 - 1.0) * vec2(1.0, -1.0); }
void cwGround(inout vec3 albedo) {
  vec2 w = vVale.xz;
  float px = max(length(fwidth(w)), 1e-4), aa = px * 0.9 + 0.006;
  vec3 N = normalize(vValeN);
  float broad = cwNoise(w * 0.05) * 0.6 + cwNoise(w * 0.17 + 4.0) * 0.4, mid = cwNoise(w * 0.6 + 3.0), fine = cwNoise(w * 3.1);
  float far = smoothstep(0.02, 0.30, px);
  cwMetal = 0.0;
  // ---- the meadow: turf that a long summer has turned to gold, greener in the hollows
  vec3 turf = texture(uPhoto, vec3(w * 0.43, 0.0)).rgb, turfDat = texture(uPhotoDat, vec3(w * 0.43, 0.0)).rgb, wide = texture(uPhoto, vec3(w * 0.061 + 0.3, 1.0)).rgb;
  float lum = dot(turf, vec3(0.30, 0.60, 0.10)) / 0.125, wl = dot(wide, vec3(0.33)) / 0.12;
  float dry = smoothstep(0.36, 0.76, broad + (mid - 0.5) * 0.3);
  vec3 straw = mix(vec3(0.098, 0.128, 0.028), vec3(0.300, 0.215, 0.050), dry) * mix(0.55 + 0.45 * lum, 0.85 + 0.15 * wl, far * 0.8);
  vec3 c = mix(straw, turf * vec3(0.95, 0.98, 0.60), (1.0 - dry) * 0.45);
  c = mix(c, c * vec3(1.14, 0.92, 0.72), smoothstep(0.58, 0.80, cwNoise(w * 0.33 + 17.0)) * 0.45);
  vec3 n = normalize(N + vec3(cwTilt(turfDat).x, 0.0, cwTilt(turfDat).y) * 0.55 * (1.0 - far));
  float rough = 0.95, ao = 1.0, shine = 0.0;
  // ---- bare earth along the edges of the ways
  float street = cwStreet(w), plates = cwPlates(w), hall = cwHall(w), rail = abs(w.y - ${f(RAILS_Z)}) - 1.9;
  float edge = min(min(street, plates), min(hall, rail));
  vec3 dirt = texture(uPhoto, vec3(w / 2.5, 2.0)).rgb, dirtDat = texture(uPhotoDat, vec3(w / 2.5, 2.0)).rgb;
  float worn = 1.0 - smoothstep(0.1, 1.5, edge + (mid - 0.5) * 1.5 + (fine - 0.5) * 0.7);
  c = mix(c, dirt * vec3(1.16, 0.98, 0.78), worn * 0.85);
  n = normalize(mix(n, normalize(N + vec3(cwTilt(dirtDat).x, 0.0, cwTilt(dirtDat).y) * 0.8), worn));
  // ---- streets of setts, polished in the middle by a hundred years of boots
  float paved = 1.0 - smoothstep(-0.16, 0.12, street + (mid - 0.5) * 0.5 + (fine - 0.5) * 0.3);
  if (paved > 0.0) {
    vec3 st = texture(uPhoto, vec3(w / 1.9, 3.0)).rgb, sd = texture(uPhotoDat, vec3(w / 1.9, 3.0)).rgb;
    vec4 s = cwSetts(w);
    vec2 e = abs(s.xy - 0.5);
    float near = 1.0 - smoothstep(0.012, 0.05, px), joint = smoothstep(0.36, 0.485, max(e.x, e.y));
    vec3 sett = mix(vec3(0.200, 0.158, 0.112), vec3(0.310, 0.255, 0.190), cwHash(s.zw + 2.0)) * mix(1.0, dot(st, vec3(0.33)) / 0.155, 0.45);
    sett = mix(sett, vec3(0.215, 0.120, 0.082), step(0.86, cwHash(s.zw + 9.0)) * 0.7);
    vec2 sq = cwSquare(w, aa);
    sett = mix(sett, vec3(0.066, 0.054, 0.046) * (0.8 + 0.5 * cwHash(s.zw + 4.0)), sq.x);
    sett = mix(sett, sett * (0.80 + 0.36 * broad), 1.0);
    sett = mix(sett, vec3(0.055, 0.047, 0.036), joint * 0.80 * near * (1.0 - sq.y));
    vec2 dome = (s.xy - 0.5) * smoothstep(0.10, 0.5, max(e.x, e.y)) * near;
    vec3 sn = normalize(vec3(cwTilt(sd).x * 0.28 + dome.x * 0.9, 1.0, cwTilt(sd).y * 0.28 + dome.y * 0.9));
    float sr = mix(0.62, 0.92, joint * near) - 0.12 * smoothstep(0.4, 0.8, mid);
    sett = mix(sett, vec3(0.60, 0.38, 0.13), sq.y);
    sr = mix(sr, 0.34, sq.y);
    c = mix(c, sett, paved); n = normalize(mix(n, sn, paved)); rough = mix(rough, sr, paved);
    cwMetal = sq.y * paved;
    shine = paved;
  }
  // ---- broken stone under the rails
  float bed = 1.0 - smoothstep(-0.25, 0.25, rail + (mid - 0.5) * 0.5 + (fine - 0.5) * 0.3);
  if (bed > 0.0) {
    vec3 g = texture(uPhoto, vec3(w / 1.1, 3.0)).rgb, gd = texture(uPhotoDat, vec3(w / 1.1, 3.0)).rgb;
    c = mix(c, g * vec3(0.80, 0.72, 0.64) * (0.6 + 0.8 * cwHash(floor(w * 11.0))), bed);
    n = normalize(mix(n, normalize(vec3(cwTilt(gd).x, 0.7, cwTilt(gd).y)), bed));
    rough = mix(rough, 0.92, bed);
  }
  // ---- the foundry: plates of iron, riveted, rusting, worn bright where people walk
  float iron = 1.0 - smoothstep(-0.12, 0.10, plates + (cwNoise(w * 0.5) - 0.5) * 2.6 + (cwHash(floor(w / 1.9)) - 0.5) * 1.6);
  if (iron > 0.0) {
    vec2 q = w / 1.9, id = floor(q), e = abs(fract(q) - 0.5);
    float gap = smoothstep(0.485 - px * 0.2, 0.494, max(e.x, e.y)), tone = cwHash(id + 5.0);
    vec2 rv = abs(fract(q * 5.0) - 0.5) * 0.38;
    float rivet = (1.0 - smoothstep(0.045, 0.052, length(rv))) * step(0.40, max(e.x, e.y)) * step(max(e.x, e.y), 0.485) * (1.0 - smoothstep(0.02, 0.06, px));
    vec2 d1 = fract((w + w.yx * vec2(1.0, -1.0)) * 5.2) - 0.5;
    float tread = (1.0 - smoothstep(0.05, 0.13, abs(d1.x))) * (1.0 - smoothstep(0.25, 0.36, abs(d1.y))) * (1.0 - smoothstep(0.012, 0.035, px));
    float rust = smoothstep(0.42, 0.70, tone * 0.36 + mid * 0.42 + fine * 0.24 + 0.2 * smoothstep(0.40, 0.49, max(e.x, e.y)));
    vec3 metal = mix(vec3(0.130, 0.128, 0.126), vec3(0.200, 0.192, 0.182), tone);
    vec3 pc = mix(metal, mix(vec3(0.110, 0.056, 0.032), vec3(0.190, 0.096, 0.050), fine), rust);
    pc *= (1.0 - 0.85 * gap) * (0.86 + 0.28 * tread);
    c = mix(c, pc, iron);
    vec3 pn = normalize(vec3(-rv.x * sign(fract(q.x * 5.0) - 0.5) * rivet * -9.0 + (cwNoise(w * 0.9) - 0.5) * 0.05 + tread * 0.16 * sign(d1.x), 1.0, tread * 0.16 * sign(d1.x) + (cwNoise(w * 0.9 + 7.0) - 0.5) * 0.05));
    n = normalize(mix(n, pn, iron));
    rough = mix(rough, mix(0.50 + 0.14 * fine, 0.88, rust), iron);
    cwMetal = mix(cwMetal, 0.45 * (1.0 - rust) * (1.0 - gap), iron);
    shine = max(shine, iron);
  }
  // ---- rock on the steep places
  float steep = smoothstep(0.25, 0.75, vLay.x + (fine - 0.5) * 0.3) * (1.0 - vLay.z);
  if (steep > 0.0) {
    float s = smoothstep(0.36, 0.64, abs(N.x) / (abs(N.x) + abs(N.z) + 1e-4)), along = mix(vVale.x, vVale.z, step(0.5, s)), lies = smoothstep(0.72, 0.92, N.y);
    vec2 a = vec2(vVale.z + 3.1, vVale.y) / 4.6, b = vec2(vVale.x, vVale.y + 1.7) / 4.6;
    vec3 ph = mix(texture(uCliff, vec3(b, 7.0)).rgb, texture(uCliff, vec3(a, 7.0)).rgb, s), dd = mix(texture(uCliffDat, vec3(b, 7.0)).rgb, texture(uCliffDat, vec3(a, 7.0)).rgb, s);
    vec3 rock = mix(vec3(0.235, 0.190, 0.145), vec3(0.380, 0.310, 0.235), cwNoise(vec2(vVale.y * 1.5 + mid, along * 0.11))) * dot(ph, vec3(0.33)) / 0.34;
    vec2 d = dd.xy * 2.0 - 1.0;
    vec3 rn = normalize(N + (s > 0.5 ? vec3(0.0, d.y, -d.x * sign(N.x)) : vec3(d.x * sign(N.z), d.y, 0.0)) * 0.9);
    float k = steep * (1.0 - lies * smoothstep(0.35, 0.6, mid + 0.3));
    c = mix(c, rock, k); n = normalize(mix(n, rn, k)); rough = mix(rough, 0.86, k);
  }
  // ---- slime and silt in the canal
  float deep = smoothstep(-0.30, -0.85, vVale.y);
  c = mix(c, vec3(0.050, 0.058, 0.036) * (0.7 + 0.6 * fine), deep);
  // ---- the hall
  float in_ = (1.0 - smoothstep(-0.02, 0.02, hall)) * step(abs(vVale.y), 0.3);
  if (in_ > 0.0) {
    vec2 t = w / 1.6, e = abs(fract(t) - 0.5);
    float odd = mod(floor(t.x) + floor(t.y), 2.0), joint = smoothstep(0.488 - px * 0.3, 0.496, max(e.x, e.y)) * (1.0 - smoothstep(0.03, 0.2, px));
    vec3 ph = texture(uCliff, vec3(w / 3.4 + floor(t) * 0.37, 7.0)).rgb, dd = texture(uCliffDat, vec3(w / 3.4 + floor(t) * 0.37, 7.0)).rgb;
    float vein = smoothstep(0.90, 1.0, 1.0 - abs(cwNoise(w * 1.3 + floor(t) * 7.0) * 0.7 + cwNoise(w * 4.1 + floor(t) * 3.0) * 0.3 - 0.5) * 2.0);
    vec3 slab = mix(vec3(0.040, 0.040, 0.046), vec3(0.120, 0.112, 0.104), odd) * (0.80 + 0.4 * cwHash(floor(t) + 3.0)) * mix(1.0, dot(ph, vec3(0.33)) / 0.34, 0.5);
    slab = mix(slab, vec3(0.30, 0.27, 0.22), vein * 0.16);
    float metal, border = abs(cwBox(w, vec2(${f(X)}, ${f(Z - 80.3)}), vec2(13.9, 13.6)));
    float inlay = 1.0 - smoothstep(0.05, 0.05 + aa, border);
    slab = mix(slab, vec3(0.010), joint * 0.85);
    slab = mix(slab, vec3(0.60, 0.385, 0.125), inlay);
    vec4 dial = cwDial(w, aa, metal);
    slab = mix(slab, dial.rgb * mix(1.0, dot(ph, vec3(0.33)) / 0.34, 0.22), dial.a);
    metal = max(metal, inlay * (1.0 - dial.a));
    c = mix(c, slab, in_);
    n = normalize(mix(n, normalize(vec3((dd.x - 0.5) * 0.09, 1.0, (0.5 - dd.y) * 0.09)), in_));
    rough = mix(rough, mix(0.34 + 0.20 * fine * mid + 0.25 * joint, 0.52, metal), in_);
    cwMetal = mix(cwMetal, metal * 0.8, in_);
    shine = max(shine, in_);
  }
  ao *= mix(0.30, 1.0, vLay.y);
  for (int i = 0; i < 20; i++) { vec2 k = w - uFeet[i].xy; ao *= 1.0 - 0.55 * exp(-dot(k, k) / (uFeet[i].z * uFeet[i].z)) * step(0.0, N.y) * step(-0.3, vVale.y); }
  // rain: darker everywhere, and it stands in the hollows of the streets
  float pool = uDamp * shine * smoothstep(0.52, 0.66, mid * 0.6 + broad * 0.55) * (1.0 - in_);
  c *= 1.0 - (0.30 - 0.16 * in_) * uDamp;
  rough = mix(mix(rough, rough * 0.55, uDamp), 0.05, pool);
  n = normalize(mix(n, vec3(0.0, 1.0, 0.0), pool * 0.9));
  albedo = c;
  cwN = n; cwRough = rough; cwAo = ao;
}`;

/** People and creatures: where their feet are, and how wide a shade they leave. */
export const valeFeet = { value: Array.from({ length: 20 }, () => new THREE.Vector3(1e4, 1e4, 0.4)) };
export const valeDamp = { value: 0 };

function material(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const photos = getSurfaceTextures();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHands = valeLight.hands;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLay; varying vec3 vVale; varying vec3 vValeN; varying vec4 vLay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvVale = (modelMatrix * vec4(transformed, 1.0)).xyz; vValeN = objectNormal; vLay = aLay;');
    if (!fine) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}`).replace('#include <map_fragment>', PLAIN_GROUND);
      return;
    }
    Object.assign(shader.uniforms, { uPhoto: photos.colour, uPhotoDat: photos.detail, uCliff: townPhotos.col, uCliffDat: townPhotos.dat, uFeet: valeFeet, uDamp: valeDamp });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}\n${FINE_GROUND}`)
      .replace('#include <map_fragment>', 'cwGround(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cwRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = cwMetal;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(cwN, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= cwAo; reflectedLight.indirectSpecular *= cwAo * cwAo; reflectedLight.directDiffuse *= mix(1.0, cwAo, 0.25);')
      // wide flat ground turns grey under the contact shadows (see spareGrass in postfx.ts)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => (fine ? 'pv-vale-ground-1' : 'pv-vale-ground-plain-1');
  return mat;
}

export interface ValeGround { group: THREE.Group; dispose(): void }

export function createValeGround(phone: boolean): ValeGround {
  const fine = REALISTIC && townPhotosReady(), mat = material(fine), group = new THREE.Group();
  group.name = 'ValeGround';
  const cell = fine ? 0.62 : phone ? 1.5 : 1.15, grow = fine ? 1.085 : 1.2, reach = fine ? 220 : 120;
  const xs = gridLines(LAND.minX, LAND.maxX, cell, grow, reach), zs = gridLines(LAND.minZ, LAND.maxZ, cell, grow, reach);
  const nx = xs.length, nz = zs.length, all = nx * nz;
  const high = new Float32Array(all), rock = new Float32Array(all), wet = new Float32Array(all);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const l = layAt(xs[i], zs[j]), at = j * nx + i;
    high[at] = l.h; rock[at] = l.rock; wet[at] = l.wet;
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
    ...VALE_HOUSES, GEAR_STALL, CLOCK_TABLE, FURNACE, BOILER, HAMMER, ...INGOTS, { x: ARMILLARY.x, z: ARMILLARY.z, w: 3, d: 3 }, ...SUNKEN_COGS.map((c) => (c.along ? { x: c.x, z: c.z, w: 0.8, d: c.r * 1.9 } : { x: c.x, z: c.z, w: c.r * 1.9, d: 0.8 })),
    ...small(HOUR_PILLARS, 1.4), ...small(HOUR_LAMPS, 0.9), ...small(VALE_LAMPS, 0.3), ...small(WINDMILLS, 5.4), { x: X - 15.6, z: Z - 80.3, w: 0.8, d: 29 }, { x: X + 15.6, z: Z - 80.3, w: 0.8, d: 29 },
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
      lay.set([rock[at], shade, wet[at], 0], k * 4);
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
    m.name = 'ValeGround';
    m.receiveShadow = true;
    m.castShadow = steep && Math.abs((x0 + x1) / 2 - X) < 80;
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

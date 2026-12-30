import * as THREE from 'three';
import { CASTLE_HOUSES, CASTLES_LAMPS, FROZEN_FOUNTAIN, GATE_TOWERS, GREAT_TOWERS, HALL_PILLARS, HEDGES, ICE_FIGURES, KING_FOUNTAIN, ROSE_BEDS, THRONE, WALL_TOWERS, WIND_HARP, WIND_ROSE } from '../../data/castles';
import { getSurfaceTextures } from '../../rendering/pbrSurfaces';
import { REALISTIC } from '../../rendering/quality';
import { gridLines } from '../isles/ground';
import { townPhotos, townPhotosReady } from '../town/surfaces';
import { CASTLE_STREETS, CASTLE_WAYS, fbm, LAND, layAt, noise, ROUNDS, SEA, smooth, SQUARE, X, Z } from './land';

/**
 * The ground of Loftwhistle: alpine turf, streets of pale slabs, ways of white gravel, gardens under rime, the marble
 * floor of the hall with the rose of the four winds in it, and the rocks that carry everything, white with cloud at
 * their feet. Far needles of rock stand in the clouds as far as one can see. Computers with the realistic picture get
 * photographed grain and relief.
 */

const f = (n: number): string => n.toFixed(3);
const rects = (list: readonly (readonly [number, number, number, number])[], start: string): string => list.map(([x, z, w, d]) => `${start}(r, csBox(w, vec2(${f(x)}, ${f(z)}), vec2(${f(w)}, ${f(d)})));`).join('\n  ');

export const CS_NOISE = /* glsl */ `
float csHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float csNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(csHash(i), csHash(i + vec2(1.0, 0.0)), f.x), mix(csHash(i + vec2(0.0, 1.0)), csHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`;

const COMMON = /* glsl */ `
varying vec3 vLoft; varying vec3 vLoftN; varying vec4 vLay; // bare rock, open sky, rime, -
${CS_NOISE}
float csBox(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
/** Metres from the paved streets, from the ways of gravel, and from the marble floor of the castle. */
float csStreet(vec2 w) {
  float r = length(w - vec2(${f(SQUARE.x)}, ${f(SQUARE.z)})) - ${f(SQUARE.r)};
  ${rects(CASTLE_STREETS, 'r = min')}
  return r;
}
float csGravel(vec2 w) {
  float r = 1e3;
  ${rects(CASTLE_WAYS, 'r = min')}
  ${ROUNDS.map(([x, z, q]) => `r = min(r, length(w - vec2(${f(x)}, ${f(z)})) - ${f(q)});`).join('\n  ')}
  return r;
}
float csHall(vec2 w) { return min(csBox(w, vec2(${f(X)}, ${f(Z - 95.2)}), vec2(14.2, 13.2)), csBox(w, vec2(${f(X)}, ${f(Z - 77.2)}), vec2(4.6, 6.0))); }
/** Slabs in rows, wide and narrow. xy = place inside a slab 0..1, zw = its number. */
vec4 csSlab(vec2 w, vec2 size) {
  vec2 q = w / size;
  q.x += csHash(vec2(floor(q.y), 7.0)) * 3.0;
  float two = step(0.5, fract(q.x * 0.5)) * step(0.55, csHash(vec2(floor(q.x * 0.5), floor(q.y))));
  return vec4(fract(q), floor(q) + vec2(0.0, 0.0 * two));
}
/** One ray of the wind rose: x across, y out. Below 0 inside. */
float csRay(vec2 p, float len, float wide, float base) {
  float y = p.y;
  return abs(p.x) - wide * min(max(y, 0.0) / base, max(len - y, 0.0) / (len - base));
}
/** The rose of the four winds. w = 1 on it; how much of it is gold comes back in "metal". */
vec4 csRose(vec2 w, float aa, out float metal) {
  metal = 0.0;
  vec2 p = w - vec2(${f(WIND_ROSE.x)}, ${f(WIND_ROSE.z)});
  float r = length(p);
  if (r > ${f(WIND_ROSE.r + 0.3)}) return vec4(0.0);
  vec3 cream = vec3(0.64, 0.61, 0.54), blue = vec3(0.030, 0.085, 0.235), sky = vec3(0.20, 0.40, 0.58), gold = vec3(0.62, 0.40, 0.12), white = vec3(0.78, 0.77, 0.74);
  vec3 c = cream * (0.93 + 0.12 * csNoise(p * 1.7));
  // a curl of wind in each quarter
  vec2 q = abs(p) - vec2(3.75);
  float cd = length(q), ca = atan(q.y, q.x) / 6.2831853;
  float curl = abs(fract(cd / 0.52 - ca * sign(p.x * p.y)) - 0.5);
  c = mix(c, sky, (1.0 - smoothstep(0.15, 0.15 + aa * 2.0, curl)) * (1.0 - smoothstep(1.35, 1.38, cd)));
  // eight rays, each half dark and half light
  float a = atan(p.x, -p.y);
  for (int k = 0; k < 2; k++) {
    float turn = 1.5707963, off = k == 0 ? 0.7853982 : 0.0, an = mod(a - off + turn * 0.5, turn) - turn * 0.5;
    vec2 s = vec2(sin(an), cos(an)) * r;
    float len = k == 0 ? 4.5 : 6.25, d = csRay(s, len, k == 0 ? 0.62 : 0.92, k == 0 ? 1.35 : 1.6);
    float in_ = 1.0 - smoothstep(-aa, aa, d * 0.9), edge = (1.0 - smoothstep(0.045, 0.045 + aa, abs(d * 0.9))) * step(0.3, r);
    c = mix(c, s.x > 0.0 ? (k == 0 ? sky : blue) : (k == 0 ? white : white * 0.97), in_);
    c = mix(c, gold, edge); metal = max(metal * (1.0 - in_), edge);
  }
  // the rim, with a wave running round it
  float rim = smoothstep(-aa, aa, r - 6.45), wave = abs(r - 6.92 - 0.17 * sin(a * 24.0)) - 0.05;
  c = mix(c, blue, rim);
  float line = min(min(abs(r - 6.45), abs(r - ${f(WIND_ROSE.r)})), rim > 0.5 ? wave : 1.0) - 0.035;
  float g = max(1.0 - smoothstep(-aa, aa, line), 1.0 - smoothstep(-aa, aa, abs(r - 0.55) - 0.10));
  c = mix(c, gold, g); metal = max(metal, g);
  c = mix(c, blue, 1.0 - smoothstep(-aa, aa, r - 0.45));
  float in_ = 1.0 - smoothstep(-aa, aa, r - ${f(WIND_ROSE.r)});
  metal *= in_;
  return vec4(c, in_);
}
/** The blue carpet: x = on it, y = its golden border. */
vec2 csCarpet(vec2 w, float aa) {
  float r = min(csBox(w, vec2(${f(X)}, ${f(Z - 79.4)}), vec2(1.45, 7.6)), csBox(w, vec2(${f(X)}, ${f(Z - 103.9)}), vec2(1.45, 1.8)));
  return vec2(1.0 - smoothstep(-aa, aa, r), 1.0 - smoothstep(0.035, 0.035 + aa, abs(r + 0.17)));
}
`;

const PLAIN_GROUND = /* glsl */ `
{
  vec2 w = vLoft.xz;
  float broad = csNoise(w * 0.07), mid = csNoise(w * 0.6 + 3.0), fine = csNoise(w * 2.6), up = normalize(vLoftN).y, px = max(length(fwidth(w)), 1e-4), aa = px * 0.8 + 0.01, rime = vLay.z;
  vec3 c = mix(vec3(0.24, 0.42, 0.13), vec3(0.42, 0.56, 0.20), broad * 0.6 + fine * 0.4);
  c = mix(c, mix(vec3(0.46, 0.58, 0.60), vec3(0.76, 0.84, 0.88), broad * 0.5 + fine * 0.5), rime);
  // ways of gravel
  float way = 1.0 - smoothstep(-0.2, 0.2, csGravel(w) + (mid - 0.5) * 0.6);
  c = mix(c, mix(vec3(0.76, 0.70, 0.58), vec3(0.80, 0.83, 0.86), rime) * (0.88 + 0.2 * fine), way);
  // streets
  float street = (1.0 - smoothstep(-0.12, 0.12, csStreet(w) + (mid - 0.5) * 0.3)) * step(${f(Z + 4)}, w.y);
  vec4 s = csSlab(w, vec2(1.15, 0.8));
  float seen = 1.0 - smoothstep(0.08, 0.24, px);
  vec3 pave = vec3(0.80, 0.74, 0.62) * (0.92 + 0.10 * broad + 0.13 * (csHash(s.zw) - 0.5) * seen);
  pave *= 1.0 - 0.22 * smoothstep(0.455, 0.495, max(abs(s.x - 0.5), abs(s.y - 0.5))) * seen;
  c = mix(c, pave, street);
  // rock, white with cloud at its foot
  vec3 rock = mix(vec3(0.42, 0.41, 0.42), vec3(0.66, 0.64, 0.60), csNoise(vec2((vLoft.x + vLoft.z) * 0.4, vLoft.y * 1.3)) * 0.7 + 0.3 * fine);
  rock = mix(rock, vec3(0.86, 0.91, 0.96), smoothstep(0.62, 0.80, up) * max(rime, smoothstep(5.0, 9.0, vLoft.y)));
  c = mix(c, rock, smoothstep(0.35, 0.65, vLay.x));
  c = mix(c, vec3(0.86, 0.90, 0.95), smoothstep(${f(SEA + 3.4)}, ${f(SEA + 0.2)}, vLoft.y + (mid - 0.5) * 1.6));
  // the hall
  float hall = (1.0 - smoothstep(-0.05, 0.05, csHall(w))) * step(abs(vLoft.y), 0.3), metal;
  if (hall > 0.0) {
    vec2 t = w / 1.4; vec3 h = mix(vec3(0.62, 0.66, 0.72), vec3(0.88, 0.86, 0.82), mod(floor(t.x) + floor(t.y), 2.0)) * (0.95 + 0.10 * csHash(floor(t)));
    vec4 rose = csRose(w, aa, metal); vec2 rug = csCarpet(w, aa);
    h = mix(h, rose.rgb * 1.25, rose.a);
    h = mix(h, mix(vec3(0.07, 0.16, 0.42), vec3(0.80, 0.58, 0.20), rug.y), rug.x);
    c = mix(c, h, hall);
  }
  diffuseColor.rgb = c * mix(0.55, 1.0, vLay.y);
}`;

/** The same, with photographed stone, turf and grain. */
const FINE_GROUND = /* glsl */ `
uniform highp sampler2DArray uPhoto; uniform highp sampler2DArray uPhotoDat; uniform highp sampler2DArray uCliff; uniform highp sampler2DArray uCliffDat;
uniform vec3 uFeet[20]; uniform float uDamp;
vec3 csN; float csRough; float csAo; float csMetal;
vec2 csTilt(vec3 d) { return (d.xy * 2.0 - 1.0) * vec2(1.0, -1.0); }
void csGround(inout vec3 albedo) {
  vec2 w = vLoft.xz;
  float px = max(length(fwidth(w)), 1e-4), aa = px * 0.9 + 0.006, rime = vLay.z;
  vec3 N = normalize(vLoftN);
  float broad = csNoise(w * 0.05) * 0.6 + csNoise(w * 0.17 + 4.0) * 0.4, mid = csNoise(w * 0.6 + 3.0), fine = csNoise(w * 3.1);
  float far = smoothstep(0.02, 0.30, px);
  csMetal = 0.0;
  // ---- the short turf of high places; in the gardens every blade wears a coat of ice
  vec3 turf = texture(uPhoto, vec3(w * 0.43, 0.0)).rgb, turfDat = texture(uPhotoDat, vec3(w * 0.43, 0.0)).rgb, wide = texture(uPhoto, vec3(w * 0.061 + 0.3, 1.0)).rgb;
  float lum = dot(turf, vec3(0.30, 0.60, 0.10)) / 0.125, wl = dot(wide, vec3(0.33)) / 0.12, grain = mix(0.45 + 0.55 * lum, 0.85 + 0.15 * wl, far * 0.8);
  vec3 c = mix(vec3(0.062, 0.128, 0.026), vec3(0.145, 0.205, 0.050), smoothstep(0.34, 0.74, broad + (mid - 0.5) * 0.35)) * grain;
  c = mix(c, turf * vec3(0.92, 1.0, 0.66), 0.4);
  float ice = smoothstep(0.42, 0.70, mid * 0.5 + fine * 0.2 + lum * 0.22 + 0.15 * broad);
  vec3 white = mix(vec3(0.130, 0.185, 0.175) * grain, vec3(0.50, 0.565, 0.60) * (0.75 + 0.25 * lum), 0.25 + 0.55 * ice);
  c = mix(c, white, rime);
  vec3 n = normalize(N + vec3(csTilt(turfDat).x, 0.0, csTilt(turfDat).y) * 0.55 * (1.0 - far));
  float rough = mix(0.95, 0.72, rime), ao = 1.0, shine = 0.0;
  // ---- ways of gravel, white under the rime
  float gravel = csGravel(w), way = 1.0 - smoothstep(-0.14, 0.10, gravel + (mid - 0.5) * 0.5 + (fine - 0.5) * 0.35);
  if (way > 0.0) {
    vec3 g = texture(uPhoto, vec3(w / 1.5, 3.0)).rgb, gd = texture(uPhotoDat, vec3(w / 1.5, 3.0)).rgb;
    float gl = dot(g, vec3(0.33)) / 0.155;
    vec3 gc = mix(vec3(0.380, 0.335, 0.262), vec3(0.500, 0.520, 0.535), rime) * (0.45 + 0.55 * gl) * (0.92 + 0.16 * broad);
    c = mix(c, gc, way);
    n = normalize(mix(n, normalize(N + vec3(csTilt(gd).x, 0.0, csTilt(gd).y) * 0.75), way));
    rough = mix(rough, 0.90, way);
  }
  // ---- streets of pale slabs
  float paved = (1.0 - smoothstep(-0.10, 0.08, csStreet(w) + (mid - 0.5) * 0.22)) * step(${f(Z + 4)}, w.y);
  if (paved > 0.0) {
    vec4 s = csSlab(w, vec2(1.15, 0.80));
    vec2 e = abs(s.xy - 0.5) * vec2(1.15, 0.80), o = s.zw * vec2(0.37, 0.61);
    vec3 st = texture(uCliff, vec3(w / 3.0 + o, 7.0)).rgb, sd = texture(uCliffDat, vec3(w / 3.0 + o, 7.0)).rgb;
    float near = 1.0 - smoothstep(0.015, 0.06, px), rim_ = min(0.575 - e.x, 0.40 - e.y) + (fine - 0.5) * 0.012, joint = 1.0 - smoothstep(0.008, 0.022, rim_);
    float tone = csHash(s.zw + 2.0);
    vec3 slab = mix(vec3(0.405, 0.355, 0.275), vec3(0.520, 0.480, 0.400), tone) * mix(1.0, dot(st, vec3(0.33)) / 0.34, 0.55) * (0.88 + 0.20 * broad);
    slab = mix(slab, slab * vec3(0.92, 0.98, 1.05), step(0.72, csHash(s.zw + 11.0)) * 0.6);
    slab = mix(slab, vec3(0.085, 0.092, 0.045), joint * 0.80 * near);
    vec3 sn = normalize(vec3(csTilt(sd).x * 0.20 + (tone - 0.5) * 0.02, 1.0, csTilt(sd).y * 0.20 + (csHash(s.zw + 5.0) - 0.5) * 0.02));
    c = mix(c, slab, paved); n = normalize(mix(n, sn, paved)); rough = mix(rough, mix(0.66, 0.95, joint * near) - 0.10 * smoothstep(0.4, 0.8, mid), paved);
    shine = paved;
  }
  // ---- rock on the steep places: pale, streaked, with turf or snow on its ledges and cloud round its feet
  float steep = smoothstep(0.25, 0.75, vLay.x + (fine - 0.5) * 0.3);
  if (steep > 0.0) {
    float s = smoothstep(0.36, 0.64, abs(N.x) / (abs(N.x) + abs(N.z) + 1e-4)), along = mix(vLoft.x, vLoft.z, step(0.5, s));
    vec2 a = vec2(vLoft.z + 3.1, vLoft.y) / 5.2, b = vec2(vLoft.x, vLoft.y + 1.7) / 5.2;
    vec3 ph = mix(texture(uCliff, vec3(b, 7.0)).rgb, texture(uCliff, vec3(a, 7.0)).rgb, s), dd = mix(texture(uCliffDat, vec3(b, 7.0)).rgb, texture(uCliffDat, vec3(a, 7.0)).rgb, s);
    float band = csNoise(vec2(vLoft.y * 0.8 + mid, along * 0.09)), streak = csNoise(vec2(along * 1.1, vLoft.y * 0.10));
    vec3 rock = mix(vec3(0.205, 0.200, 0.200), vec3(0.420, 0.395, 0.350), band * 0.6 + streak * 0.4) * dot(ph, vec3(0.33)) / 0.34;
    vec2 d = dd.xy * 2.0 - 1.0;
    vec3 rn = normalize(N + (s > 0.5 ? vec3(0.0, d.y, -d.x * sign(N.x)) : vec3(d.x * sign(N.z), d.y, 0.0)) * 0.9);
    float lies = smoothstep(0.60, 0.80, N.y + (fine - 0.5) * 0.25), snow = max(rime, smoothstep(5.0, 9.0, vLoft.y + mid * 3.0)) * smoothstep(0.42, 0.70, rn.y + (fine - 0.5) * 0.2);
    rock = mix(rock, vec3(0.62, 0.67, 0.72), snow * 0.85);
    c = mix(c, rock, steep * (1.0 - lies * 0.8 * (1.0 - snow))); n = normalize(mix(n, rn, steep)); rough = mix(rough, 0.86, steep);
  }
  float cloudy = smoothstep(${f(SEA + 3.6)}, ${f(SEA + 0.1)}, vLoft.y + (mid - 0.5) * 1.8 + (fine - 0.5) * 0.5);
  c = mix(c, vec3(0.78, 0.81, 0.85), cloudy); n = normalize(mix(n, normalize(N + vec3(0.0, 0.8, 0.0)), cloudy)); rough = mix(rough, 1.0, cloudy);
  // ---- the hall: marble in two tones, the rose of the winds and the carpet
  float in_ = (1.0 - smoothstep(-0.02, 0.02, csHall(w))) * step(abs(vLoft.y), 0.3);
  if (in_ > 0.0) {
    vec2 t = w / 1.4, e = abs(fract(t) - 0.5), id = floor(t);
    float odd = mod(id.x + id.y, 2.0), joint = smoothstep(0.490 - px * 0.3, 0.497, max(e.x, e.y)) * (1.0 - smoothstep(0.03, 0.2, px));
    vec2 q = w + id * 3.7;
    float v1 = abs(csNoise(q * 0.9) * 0.65 + csNoise(q * 2.7 + 5.0) * 0.35 - 0.5), vein = smoothstep(0.055, 0.0, v1) * 0.7 + smoothstep(0.02, 0.0, abs(csNoise(q * 1.7 + 9.0) - 0.5)) * 0.35;
    vec3 slab = mix(vec3(0.250, 0.285, 0.335), vec3(0.620, 0.605, 0.575), odd) * (0.92 + 0.14 * csHash(id + 3.0));
    slab = mix(slab, mix(vec3(0.52, 0.55, 0.60), vec3(0.36, 0.37, 0.40), odd), vein * 0.55);
    float metal; vec4 rose = csRose(w, aa, metal); vec2 rug = csCarpet(w, aa);
    float border = 1.0 - smoothstep(0.05, 0.05 + aa, abs(csBox(w, vec2(${f(X)}, ${f(Z - 95.2)}), vec2(12.6, 11.6))));
    slab = mix(slab, vec3(0.62, 0.40, 0.12), border); metal = max(metal, border * (1.0 - rose.a));
    slab = mix(slab, vec3(0.05), joint * 0.7);
    slab = mix(slab, rose.rgb * (1.0 - 0.12 * vein), rose.a);
    float pile = 0.80 + 0.40 * csNoise(w * 42.0) * (1.0 - far), weave = smoothstep(0.35, 0.65, sin(w.x * 14.0) * sin(w.y * 9.0) * 0.5 + 0.5);
    vec3 cloth = mix(mix(vec3(0.030, 0.070, 0.215), vec3(0.042, 0.095, 0.270), weave), vec3(0.52, 0.33, 0.085), rug.y) * pile;
    slab = mix(slab, cloth, rug.x); metal *= 1.0 - rug.x;
    c = mix(c, slab, in_);
    n = normalize(mix(n, normalize(vec3((mid - 0.5) * 0.02, 1.0, (fine - 0.5) * 0.02)), in_));
    rough = mix(rough, mix(mix(0.30 + 0.16 * mid + 0.3 * joint, 0.42, metal), 0.96, rug.x), in_);
    csMetal = mix(csMetal, metal * 0.8, in_);
  }
  ao *= mix(0.34, 1.0, vLay.y);
  for (int i = 0; i < 20; i++) { vec2 k = w - uFeet[i].xy; ao *= 1.0 - 0.55 * exp(-dot(k, k) / (uFeet[i].z * uFeet[i].z)) * step(0.0, N.y) * step(-0.3, vLoft.y); }
  albedo = c;
  csN = n; csRough = rough; csAo = ao;
}`;

/** People and creatures: where their feet are, and how wide a shade they leave. */
export const castlesFeet = { value: Array.from({ length: 20 }, () => new THREE.Vector3(1e4, 1e4, 0.4)) };

function material(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const photos = getSurfaceTextures();
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLay; varying vec3 vLoft; varying vec3 vLoftN; varying vec4 vLay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoft = (modelMatrix * vec4(transformed, 1.0)).xyz; vLoftN = objectNormal; vLay = aLay;');
    if (!fine) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}`).replace('#include <map_fragment>', PLAIN_GROUND);
      return;
    }
    Object.assign(shader.uniforms, { uPhoto: photos.colour, uPhotoDat: photos.detail, uCliff: townPhotos.col, uCliffDat: townPhotos.dat, uFeet: castlesFeet, uDamp: { value: 0 } });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}\n${FINE_GROUND}`)
      .replace('#include <map_fragment>', 'csGround(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = csRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = csMetal;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(csN, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= csAo; reflectedLight.indirectSpecular *= csAo * csAo; reflectedLight.directDiffuse *= mix(1.0, csAo, 0.25);')
      // wide flat ground turns grey under the contact shadows (see spareGrass in postfx.ts)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => (fine ? 'pv-castles-ground-1' : 'pv-castles-ground-plain-1');
  return mat;
}

/** Needles of rock far out in the clouds: x, z, radius of the foot, height of the top. Some of them carry a tower. */
export const FAR_NEEDLES: readonly (readonly [number, number, number, number])[] = [
  [X - 96, Z + 30, 11, 14], [X + 104, Z + 4, 13, 20], [X - 118, Z - 52, 15, 30], [X + 112, Z - 78, 14, 34], [X - 88, Z - 128, 12, 24], [X + 82, Z - 150, 13, 28], [X - 30, Z - 178, 12, 18], [X + 26, Z - 196, 15, 36],
  [X - 150, Z + 66, 20, 26], [X + 152, Z + 70, 18, 34], [X - 46, Z + 108, 11, 9], [X + 62, Z + 112, 13, 16], [X - 172, Z - 120, 24, 52], [X + 176, Z - 150, 26, 58], [X - 96, Z - 220, 22, 44], [X + 110, Z - 236, 24, 40],
  [X + 8, Z + 170, 18, 22], [X - 216, Z - 20, 26, 40], [X + 222, Z - 30, 24, 46],
];

function needle(x: number, z: number, r: number, top: number, fine: boolean): THREE.BufferGeometry {
  const sides = fine ? 40 : 18, rings = fine ? 22 : 9, pos: number[] = [], lay: number[] = [], idx: number[] = [], foot = SEA - 5;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings, y = top - (top - foot) * t ** 1.2, wide = r * (0.16 + 0.34 * smooth(0, 0.18, t) + 0.5 * smooth(0.15, 1, t));
    for (let i = 0; i <= sides; i++) {
      const a = ((i % sides) / sides) * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a);
      const lump = (fbm(sx * 1.7 + x * 0.1 + y * 0.05, sz * 1.7 + z * 0.1 - y * 0.05) - 0.5) * 0.9 + (noise(a * 3.2 + x, y * 0.22) - 0.5) * 0.34 * (i % sides ? 1 : 1);
      const q = j === 0 ? 0.001 : wide * (1 + lump * smooth(0, 0.12, t));
      pos.push(x + sx * q, y + (fine ? (noise(sx * 4 + x, sz * 4 + y * 0.3) - 0.5) * r * 0.10 * smooth(0, 0.2, t) : 0), z + sz * q);
      lay.push(1, 1, 1, 0);
      if (j < rings && i < sides) { const p = j * (sides + 1) + i, b = p + 1, c = p + sides + 1, e = c + 1; idx.push(p, c, b, b, c, e); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aLay', new THREE.BufferAttribute(new Float32Array(lay), 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export interface CastlesGround { group: THREE.Group; dispose(): void }

export function createCastlesGround(phone: boolean): CastlesGround {
  const fine = REALISTIC && townPhotosReady(), mat = material(fine), group = new THREE.Group();
  group.name = 'CastlesGround';
  const cell = fine ? 0.62 : phone ? 1.4 : 1.1, grow = 1.2, reach = 4;
  const xs = gridLines(LAND.minX, LAND.maxX, cell, grow, reach), zs = gridLines(LAND.minZ, LAND.maxZ, cell, grow, reach);
  const nx = xs.length, nz = zs.length, all = nx * nz;
  const high = new Float32Array(all), rock = new Float32Array(all), rime = new Float32Array(all);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const l = layAt(xs[i], zs[j]), at = j * nx + i;
    high[at] = l.h; rock[at] = l.rock; rime[at] = l.rime;
  }
  // how much sky a point sees: its height against the ground round it
  const open = new Float32Array(all).fill(1), span = Math.max(1, Math.round(2.4 / cell));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let more = 0;
    const h = high[j * nx + i];
    if (h < SEA - 3) continue;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) for (const k of [1, 2]) {
      const q = Math.min(nz - 1, Math.max(0, j + Math.round((b * span * k) / 2))) * nx + Math.min(nx - 1, Math.max(0, i + Math.round((a * span * k) / 2)));
      more += Math.min(1, Math.max(0, high[q] - h) / (2.6 * k));
    }
    open[j * nx + i] = 1 - 0.55 * Math.min(1, more / 9);
  }
  const round = (list: readonly (readonly [number, number, ...unknown[]])[], w: (k: number) => number) => list.map(([x, z], k) => ({ x, z, w: w(k), d: w(k) }));
  const blocks = [
    ...CASTLE_HOUSES, ...HEDGES, ...ROSE_BEDS, THRONE, { x: KING_FOUNTAIN.x, z: KING_FOUNTAIN.z, w: 4.8, d: 4.8 }, { x: FROZEN_FOUNTAIN.x, z: FROZEN_FOUNTAIN.z, w: 6, d: 6 }, { x: WIND_HARP.x, z: WIND_HARP.z, w: 2.2, d: 2.2 },
    ...round(HALL_PILLARS, () => 1.2), ...round(CASTLES_LAMPS, () => 0.3), ...round(ICE_FIGURES, () => 1.4), ...round(GATE_TOWERS, (k) => GATE_TOWERS[k][2] * 1.7), ...round(WALL_TOWERS, (k) => WALL_TOWERS[k][2] * 1.7), ...round(GREAT_TOWERS, (k) => GREAT_TOWERS[k][2] * 1.7),
    { x: X - 25.3, z: Z + 25.6, w: 0.9, d: 30 }, { x: X + 25.3, z: Z + 25.6, w: 0.9, d: 30 }, { x: X - 14.8, z: Z - 95, w: 1, d: 27 }, { x: X + 14.8, z: Z - 95, w: 1, d: 27 }, { x: X - 16, z: Z - 77, w: 22, d: 6 }, { x: X + 16, z: Z - 77, w: 22, d: 6 },
  ];
  const geos: THREE.BufferGeometry[] = [], per = fine ? 34 : 24, n = new THREE.Vector3();
  for (let pj = 0; pj < nz - 1; pj += per) for (let pi = 0; pi < nx - 1; pi += per) {
    const w = Math.min(per, nx - 1 - pi), d = Math.min(per, nz - 1 - pj), count = (w + 1) * (d + 1);
    let top = -99;
    for (let j = pj; j <= pj + d; j++) for (let i = pi; i <= pi + w; i++) top = Math.max(top, high[j * nx + i]);
    if (top < SEA - 2.2) continue; // under the clouds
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
      lay.set([rock[at], shade, rime[at], 0], k * 4);
      if (n.y < 0.75) steep = true;
    }
    const idx: number[] = [];
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, e = c + 1;
      if (Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1], pos[e * 3 + 1]) < SEA - 2.6) continue;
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
    m.name = 'CastlesGround';
    m.receiveShadow = true;
    m.castShadow = steep;
    m.renderOrder = 1;
    m.matrixAutoUpdate = false;
    group.add(m);
  }
  for (const [x, z, r, top] of FAR_NEEDLES) {
    const g = needle(x, z, r, top, fine), m = new THREE.Mesh(g, mat);
    geos.push(g);
    m.name = 'FarNeedle';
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

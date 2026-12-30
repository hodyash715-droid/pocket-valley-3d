import * as THREE from 'three';
import { BIG_TENT, CAROUSEL, CHAIR_SWING, COASTER_STATION, LAUGHING_GATE, LOST_SHELF, OLD_CARS, PARK_LAMPS, PARK_STALLS, PARK_TREES, PARK_WAGONS, POPCORN_CART, RING, RING_DRUM, RING_MASTS, STANDS, STAR_TENT, TEACUPS, TICKET_BOOTH } from '../../data/park';
import { getSurfaceTextures } from '../../rendering/pbrSurfaces';
import { REALISTIC } from '../../rendering/quality';
import { gridLines } from '../isles/ground';
import { townPhotos, townPhotosReady } from '../town/surfaces';
import { BOARDWALKS, LAND, layAt, ROUND, SAWDUST, TOWN_STREETS, X } from './land';

/**
 * The ground of Merrymoor in one piece: turf and heather, the trodden earth of Stubtown with forty years of coloured
 * paper in it, boardwalks, and the ring of sawdust with its star. Computers with the realistic picture get
 * photographed grain and relief.
 */

const f = (n: number): string => n.toFixed(3);
const boxes = (list: readonly (readonly [number, number, number, number])[]): string => list.map(([x, z, w, d]) => `r = min(r, pkBox(w, vec2(${f(x)}, ${f(z)}), vec2(${f(w)}, ${f(d)})));`).join('\n  ');

const COMMON = /* glsl */ `
varying vec3 vPark; varying vec3 vParkN; varying vec4 vLay; // bare rock, open sky, heather, -
float pkHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float pkNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(pkHash(i), pkHash(i + vec2(1.0, 0.0)), f.x), mix(pkHash(i + vec2(0.0, 1.0)), pkHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float pkBox(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
/** Metres from the trodden earth of the town, and from the sawdust. */
float pkStreet(vec2 w) {
  float r = length(w - vec2(${f(ROUND.x)}, ${f(ROUND.z)})) - ${f(ROUND.r)};
  ${boxes(TOWN_STREETS)}
  return r;
}
float pkSaw(vec2 w) {
  float r = 1e3;
  ${boxes(SAWDUST)}
  return r;
}
/** The boardwalks: x = metres from them, y = 1 where the boards lie across a way that runs north. */
vec2 pkBoards(vec2 w) {
  vec2 b = vec2(1e3, 0.0); float d;
  ${BOARDWALKS.map(([x, z, w, d]) => `d = pkBox(w, vec2(${f(x)}, ${f(z)}), vec2(${f(w)}, ${f(d)})); if (d < 0.0 ? b.x > 0.0 : d < b.x) b = vec2(d, ${d > w ? '1.0' : '0.0'});`).join('\n  ')}
  return b;
}
/** A star with five points round the origin: below 0 inside. */
float pkStar(vec2 p, float r, float inner) {
  float a = mod(atan(p.x, -p.y) + 0.6283185, 1.2566371) - 0.6283185, l = length(p);
  vec2 q = vec2(cos(a), abs(sin(a))) * l, o = vec2(r, 0.0), i = vec2(cos(0.6283185), sin(0.6283185)) * r * inner, e = i - o;
  return dot(q - o, normalize(vec2(e.y, -e.x))) ;
}
/** What colour the sawdust of the ring has been dyed: rgb and how much of it. */
vec4 pkRing(vec2 w, float soft) {
  vec2 p = w - vec2(${f(RING.x)}, ${f(RING.z)});
  float l = length(p), big = pkStar(p, 5.6, 0.42), small = pkStar(p, 3.4, 0.42);
  vec4 c = vec4(0.0);
  c = mix(c, vec4(0.40, 0.06, 0.045, 1.0), 1.0 - smoothstep(-soft, soft, big));
  c = mix(c, vec4(0.56, 0.36, 0.10, 1.0), 1.0 - smoothstep(-soft, soft, small));
  c = mix(c, vec4(0.07, 0.13, 0.30, 1.0), 1.0 - smoothstep(0.24, 0.24 + soft, abs(l - 6.35)));
  return c;
}
/** Bits of coloured paper trodden into the ground. */
vec4 pkPaper(vec2 w, float px) {
  vec2 q = w * 2.6, id = floor(q); float h = pkHash(id + 3.0), a = h * 40.0;
  vec2 o = fract(q) - 0.5 - (vec2(pkHash(id + 7.0), pkHash(id + 11.0)) - 0.5) * 0.7;
  o = vec2(o.x * cos(a) - o.y * sin(a), o.x * sin(a) + o.y * cos(a));
  float on = step(0.52, h) * (1.0 - smoothstep(0.0, 0.03, max(abs(o.x) - 0.070, abs(o.y) - 0.045))) * (1.0 - smoothstep(0.02, 0.10, px));
  vec3 c = h < 0.62 ? vec3(0.48, 0.07, 0.05) : h < 0.72 ? vec3(0.08, 0.19, 0.42) : h < 0.82 ? vec3(0.60, 0.38, 0.07) : h < 0.90 ? vec3(0.10, 0.32, 0.14) : vec3(0.60, 0.56, 0.48);
  return vec4(c, on);
}
`;

const PLAIN_GROUND = /* glsl */ `
{
  vec2 w = vPark.xz;
  float broad = pkNoise(w * 0.07), mid = pkNoise(w * 0.6 + 3.0), fine = pkNoise(w * 2.6), up = normalize(vParkN).y, px = max(length(fwidth(w)), 1e-4), seen = 1.0 - smoothstep(0.05, 0.16, px);
  vec3 c = mix(vec3(0.150, 0.300, 0.070), vec3(0.270, 0.430, 0.105), broad * 0.6 + fine * 0.4);
  c = mix(c, vec3(0.37, 0.33, 0.13), smoothstep(0.55, 0.78, pkNoise(w * 0.13 + 9.0)) * 0.6);
  vec3 heath = mix(vec3(0.27, 0.13, 0.22), vec3(0.44, 0.24, 0.36), fine * 0.7 + mid * 0.3);
  heath = mix(heath, vec3(0.27, 0.32, 0.11), smoothstep(0.44, 0.66, pkNoise(w * 0.085 + 21.0) * 0.62 + pkNoise(w * 0.45 + 3.0) * 0.38) * 0.6);
  c = mix(c, heath, smoothstep(0.30, 0.62, vLay.z + (fine - 0.5) * 0.5));
  // trodden earth and paper
  float street = 1.0 - smoothstep(-0.35, 0.45, pkStreet(w) + (mid - 0.5) * 1.5);
  vec3 earth = mix(vec3(0.50, 0.35, 0.20), vec3(0.62, 0.46, 0.28), broad * 0.5 + fine * 0.5);
  vec4 bit = pkPaper(w, px);
  c = mix(c, mix(earth, bit.rgb * 1.2, bit.a), street);
  // sawdust
  float saw = 1.0 - smoothstep(-0.3, 0.3, pkSaw(w) + (mid - 0.5) * 0.9);
  vec4 ring = pkRing(w, 0.10);
  c = mix(c, mix(mix(vec3(0.60, 0.42, 0.21), vec3(0.72, 0.53, 0.29), fine), ring.rgb * 1.5, ring.a * 0.85), saw);
  // boards
  vec2 bd = pkBoards(w); vec2 q = bd.y > 0.5 ? w.yx : w;
  float n = floor(q.x / 0.24), wood = 1.0 - smoothstep(-0.02, 0.04, bd.x + (pkHash(vec2(n, 5.0)) - 0.5) * 0.18);
  vec3 plank = mix(vec3(0.30, 0.21, 0.135), vec3(0.47, 0.355, 0.235), pkHash(vec2(n, 1.0))) * (0.92 + 0.16 * pkNoise(vec2(q.x * 6.0, q.y * 0.7)));
  plank *= 1.0 - 0.42 * smoothstep(0.40, 0.48, abs(fract(q.x / 0.24) - 0.5)) * seen;
  c = mix(c, plank, wood);
  // rock
  vec3 rock = mix(vec3(0.32, 0.30, 0.29), vec3(0.50, 0.48, 0.45), pkNoise(vec2((vPark.x + vPark.z) * 0.5, vPark.y * 1.4)) * 0.7 + 0.3 * fine);
  c = mix(c, rock, smoothstep(0.35, 0.65, vLay.x));
  diffuseColor.rgb = c * mix(0.5, 1.0, vLay.y);
}`;

/** The same, with photographed turf, earth and wood. */
const FINE_GROUND = /* glsl */ `
uniform highp sampler2DArray uPhoto; uniform highp sampler2DArray uPhotoDat; uniform highp sampler2DArray uCliff; uniform highp sampler2DArray uCliffDat;
uniform vec3 uFeet[20]; uniform float uDamp;
vec3 pkN; float pkRough; float pkAo;
vec2 pkTilt(vec3 d) { return (d.xy * 2.0 - 1.0) * vec2(1.0, -1.0); }
void pkGround(inout vec3 albedo) {
  vec2 w = vPark.xz;
  float px = max(length(fwidth(w)), 1e-4);
  vec3 N = normalize(vParkN);
  float broad = pkNoise(w * 0.05) * 0.6 + pkNoise(w * 0.17 + 4.0) * 0.4, mid = pkNoise(w * 0.6 + 3.0), fine = pkNoise(w * 3.1);
  float far = smoothstep(0.02, 0.30, px);
  // ---- turf, with heather in bloom on the slopes
  vec3 turf = texture(uPhoto, vec3(w * 0.43, 0.0)).rgb, turfDat = texture(uPhotoDat, vec3(w * 0.43, 0.0)).rgb, wide = texture(uPhoto, vec3(w * 0.061 + 0.3, 1.0)).rgb;
  float lum = dot(turf, vec3(0.30, 0.60, 0.10)) / 0.125, wl = dot(wide, vec3(0.33)) / 0.12, dry = smoothstep(0.50, 0.82, pkNoise(w * 0.13 + 9.0) + (mid - 0.5) * 0.3);
  vec3 c = mix(turf * vec3(0.98, 1.06, 0.72), vec3(0.200, 0.172, 0.060) * mix(0.5 + 0.5 * lum, 1.0, far), dry * 0.55);
  c *= mix(1.0, 0.7 + 0.3 * wl, 0.8);
  float bloom = smoothstep(0.22, 0.62, vLay.z + (fine - 0.5) * 0.45 + (mid - 0.5) * 0.35), tuftn = pkNoise(w * 5.3) * 0.6 + pkNoise(w * 13.0) * 0.4;
  vec3 heath = mix(vec3(0.055, 0.050, 0.028), mix(vec3(0.118, 0.052, 0.092), vec3(0.200, 0.092, 0.152), broad), smoothstep(0.34, 0.66, mix(tuftn, 0.58, far)));
  // between the cushions moor grass and bracken, more of it in some places
  float gaps = smoothstep(0.42, 0.66, pkNoise(w * 0.085 + 21.0) * 0.62 + pkNoise(w * 0.45 + 3.0) * 0.38);
  heath = mix(heath, mix(vec3(0.075, 0.082, 0.026), vec3(0.150, 0.128, 0.046), mid), gaps * 0.72);
  c = mix(c, heath, bloom);
  vec3 n = normalize(N + vec3(pkTilt(turfDat).x, 0.0, pkTilt(turfDat).y) * mix(0.55, 0.95, bloom) * (1.0 - far));
  float rough = 0.95, ao = mix(1.0, 0.80 + 0.30 * tuftn, bloom * (1.0 - far)), shine = 0.0;
  // ---- where feet go: earth, and the coloured paper of forty years
  float street = pkStreet(w), saw = pkSaw(w); vec2 bd = pkBoards(w);
  vec3 dirt = texture(uPhoto, vec3(w / 2.5, 2.0)).rgb, dirtDat = texture(uPhotoDat, vec3(w / 2.5, 2.0)).rgb;
  float worn = 1.0 - smoothstep(-0.2, 1.3, min(street + 0.2, min(bd.x, saw) - 0.1) + (mid - 0.5) * 1.7 + (fine - 0.5) * 0.7), trod = 1.0 - smoothstep(-0.9, 0.4, street + (mid - 0.5) * 1.4);
  vec3 earth = dirt * mix(vec3(1.10, 0.94, 0.72), vec3(1.72, 1.40, 1.02), trod) * (0.90 + 0.24 * broad);
  c = mix(c, earth, worn * 0.92);
  vec3 dn = normalize(vec3(pkTilt(dirtDat).x * mix(0.8, 0.45, trod), 1.0, pkTilt(dirtDat).y * mix(0.8, 0.45, trod)));
  n = normalize(mix(n, dn, worn)); rough = mix(rough, 0.90, worn); shine = trod * 0.8;
  vec4 bit = pkPaper(w, px);
  c = mix(c, bit.rgb * (0.55 + 0.5 * fine) * (0.7 + 0.5 * dot(dirt, vec3(2.0))), bit.a * trod * 0.85);
  // ---- sawdust, dyed in the middle, raked in rounds
  float dust = 1.0 - smoothstep(-0.18, 0.22, saw + (mid - 0.5) * 1.0 + (fine - 0.5) * 0.4);
  if (dust > 0.0) {
    vec2 p = w - vec2(${f(RING.x)}, ${f(RING.z)}); float l = length(p), grain = pkNoise(w * 27.0) * 0.5 + pkNoise(w * 61.0) * 0.5;
    vec3 s = mix(vec3(0.270, 0.170, 0.078), vec3(0.420, 0.290, 0.150), mix(grain, 0.5, smoothstep(0.012, 0.05, px))) * (0.86 + 0.28 * mid) * mix(1.0, dot(dirt, vec3(0.33)) / 0.14, 0.30);
    vec4 r = pkRing(w + (vec2(fine, mid) - 0.5) * 0.14, 0.09);
    s = mix(s, r.rgb * (0.55 + 0.55 * grain) * (0.75 + 0.4 * mid), r.a * (0.86 - 0.5 * smoothstep(0.60, 0.86, pkNoise(w * 1.7 + 4.0))));
    float rake = sin(l * 34.0 + mid * 3.0) * (1.0 - smoothstep(0.02, 0.07, px)) * step(l, 7.2);
    vec2 dir = p / max(l, 0.01);
    c = mix(c, s * (1.0 + 0.09 * rake), dust);
    n = normalize(mix(n, normalize(vec3(dir.x * rake * 0.16 + (grain - 0.5) * 0.3, 1.0, dir.y * rake * 0.16 + (fine - 0.5) * 0.2)), dust)); rough = mix(rough, 0.96, dust);
  }
  // ---- boards, grey with rain, some of them newer than the others
  vec2 q = bd.y > 0.5 ? w.yx : w;
  float id = floor(q.x / 0.24), own = pkHash(vec2(id, 1.0)), wood = 1.0 - smoothstep(-0.006, 0.012, bd.x + (pkHash(vec2(id, 5.0)) - 0.4) * 0.20);
  if (wood > 0.0) {
    float at = fract(q.x / 0.24), e = abs(at - 0.5), near = 1.0 - smoothstep(0.012, 0.05, px), cutAt = pkHash(vec2(id, 9.0)) * 3.0, joint = 1.0 - smoothstep(0.004, 0.012, abs(mod(q.y + cutAt, 3.0) - 1.5));
    vec2 uv = vec2(q.y / 1.7 + own * 7.0, (at + floor(own * 6.0)) / 6.0);
    vec3 ph = texture(uCliff, vec3(uv, 5.0)).rgb, dd = texture(uCliffDat, vec3(uv, 5.0)).rgb;
    vec3 pl = mix(vec3(dot(ph, vec3(0.33))) * vec3(1.02, 0.95, 0.86), ph, 0.45) * mix(0.72, 1.30, own) * (own > 0.9 ? vec3(1.5, 1.22, 0.9) : vec3(1.0)) * (0.85 + 0.3 * mid);
    float gap = smoothstep(0.455, 0.492, e), nail = (1.0 - smoothstep(0.020, 0.030, length(vec2((e - 0.32) * 0.24, abs(abs(bd.x) - 0.16))))) * near;
    pl *= 1.0 - 0.9 * max(gap, joint * 0.7) * mix(0.35, 1.0, near);
    pl = mix(pl, vec3(0.05, 0.035, 0.028), nail * 0.8);
    vec2 tl = (dd.xy * 2.0 - 1.0) * 0.5; vec3 wn = bd.y > 0.5 ? vec3(tl.x, 1.0, tl.y + (at - 0.5) * 0.35 * near) : vec3(tl.y + (at - 0.5) * 0.35 * near, 1.0, tl.x);
    c = mix(c, pl, wood); n = normalize(mix(n, normalize(wn), wood)); rough = mix(rough, 0.80 - 0.12 * own, wood); shine = max(shine, wood * 0.7); ao *= 1.0 - 0.25 * gap * wood;
  }
  // ---- boulders
  float steep = smoothstep(0.25, 0.75, vLay.x + (fine - 0.5) * 0.4);
  if (steep > 0.0) {
    float s = smoothstep(0.36, 0.64, abs(N.x) / (abs(N.x) + abs(N.z) + 1e-4));
    vec2 a = vec2(vPark.z + 3.1, vPark.y) / 3.6, b = vec2(vPark.x, vPark.y + 1.7) / 3.6, t = w / 3.6;
    vec3 ph = mix(mix(texture(uCliff, vec3(b, 7.0)).rgb, texture(uCliff, vec3(a, 7.0)).rgb, s), texture(uCliff, vec3(t, 7.0)).rgb, smoothstep(0.6, 0.85, N.y));
    vec3 rock = ph * vec3(0.92, 0.90, 0.88) * (0.75 + 0.5 * mid), lichen = vec3(0.30, 0.29, 0.13);
    c = mix(c, mix(rock, lichen, smoothstep(0.62, 0.8, pkNoise(w * 1.9 + 2.0)) * 0.35), steep); rough = mix(rough, 0.88, steep);
  }
  ao *= mix(0.30, 1.0, vLay.y);
  for (int i = 0; i < 20; i++) { vec2 k = w - uFeet[i].xy; ao *= 1.0 - 0.55 * exp(-dot(k, k) / (uFeet[i].z * uFeet[i].z)) * step(0.0, N.y) * step(-0.3, vPark.y); }
  // rain: darker everywhere, and it stands in the hollows of the trodden places
  float pool = uDamp * shine * smoothstep(0.55, 0.68, mid * 0.6 + broad * 0.55) * (1.0 - dust);
  c *= 1.0 - 0.30 * uDamp;
  rough = mix(mix(rough, rough * 0.55, uDamp), 0.05, pool);
  n = normalize(mix(n, vec3(0.0, 1.0, 0.0), pool * 0.9));
  albedo = c;
  pkN = n; pkRough = rough; pkAo = ao;
}`;

/** People and creatures: where their feet are, and how wide a shade they leave. */
export const parkFeet = { value: Array.from({ length: 20 }, () => new THREE.Vector3(1e4, 1e4, 0.4)) };
export const parkDamp = { value: 0 };

function material(fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const photos = getSurfaceTextures();
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLay; varying vec3 vPark; varying vec3 vParkN; varying vec4 vLay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPark = (modelMatrix * vec4(transformed, 1.0)).xyz; vParkN = objectNormal; vLay = aLay;');
    if (!fine) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}`).replace('#include <map_fragment>', PLAIN_GROUND);
      return;
    }
    Object.assign(shader.uniforms, { uPhoto: photos.colour, uPhotoDat: photos.detail, uCliff: townPhotos.col, uCliffDat: townPhotos.dat, uFeet: parkFeet, uDamp: parkDamp });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}\n${FINE_GROUND}`)
      .replace('#include <map_fragment>', 'pkGround(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = pkRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.0;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(pkN, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= pkAo; reflectedLight.indirectSpecular *= pkAo * pkAo; reflectedLight.directDiffuse *= mix(1.0, pkAo, 0.25);')
      // wide flat ground turns grey under the contact shadows (see spareGrass in postfx.ts)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => (fine ? 'pv-park-ground-1' : 'pv-park-ground-plain-1');
  return mat;
}

export interface ParkGround { group: THREE.Group; dispose(): void }

export function createParkGround(phone: boolean): ParkGround {
  const fine = REALISTIC && townPhotosReady(), mat = material(fine), group = new THREE.Group();
  group.name = 'ParkGround';
  const cell = fine ? 0.62 : phone ? 1.5 : 1.15, grow = fine ? 1.085 : 1.2, reach = fine ? 220 : 120;
  const xs = gridLines(LAND.minX, LAND.maxX, cell, grow, reach), zs = gridLines(LAND.minZ, LAND.maxZ, cell, grow, reach);
  const nx = xs.length, nz = zs.length, all = nx * nz;
  const high = new Float32Array(all), rock = new Float32Array(all), heath = new Float32Array(all);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const l = layAt(xs[i], zs[j]), at = j * nx + i;
    high[at] = l.h; rock[at] = l.rock; heath[at] = l.heath;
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
    ...PARK_WAGONS, ...PARK_STALLS, LOST_SHELF, POPCORN_CART, ...STANDS, ...small([[TICKET_BOOTH.x, TICKET_BOOTH.z], [RING_DRUM.x, RING_DRUM.z]], 1.8), ...small([[CAROUSEL.x, CAROUSEL.z]], 11.6), ...small([[CHAIR_SWING.x, CHAIR_SWING.z]], 3.0), ...small([[TEACUPS.x, TEACUPS.z]], 8.0), ...small([[STAR_TENT.x, STAR_TENT.z]], 3.6),
    ...small(OLD_CARS, 1.5), ...small(RING_MASTS, 0.6), ...small(PARK_LAMPS, 0.3), ...small(PARK_TREES, 0.6), { x: LAUGHING_GATE.x - 5.9, z: LAUGHING_GATE.z, w: 2.6, d: 1.4 }, { x: LAUGHING_GATE.x + 5.9, z: LAUGHING_GATE.z, w: 2.6, d: 1.4 }, { x: COASTER_STATION.x, z: COASTER_STATION.z, w: 4.4, d: COASTER_STATION.long }, { x: BIG_TENT.x, z: BIG_TENT.z, w: 32, d: 26 },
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
      lay.set([rock[at], shade, heath[at], 0], k * 4);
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
    m.name = 'ParkGround';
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

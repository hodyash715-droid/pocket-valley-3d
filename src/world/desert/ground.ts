import * as THREE from 'three';
import { DESERT_HALL, DESERT_HOUSES, DESERT_LAMPS, DESERT_STALLS, DESERT_WAGON, OASIS } from '../../data/desert';
import { REALISTIC } from '../../rendering/quality';
import { getSurfaceTextures } from '../../rendering/pbrSurfaces';
import { townPhotos, townPhotosReady } from '../town/surfaces';
import { BEDS, LAND, layAt, NICHE, X } from './land';

/**
 * The ground of the desert in one piece: packed paths, wind-rippled sand, the beds of the table mountain
 * and the mosaic of the sun in the hall. One material for all of it; computers with the realistic picture
 * get photographed grain and relief on top of the same colours.
 */

/** Colours of the beds of stone from the foot of the wall up, then once more for the buttes. */
const STONE_TONES = [0x8f4527, 0xa9552e, 0xd2a071, 0x9c4a2a, 0xb9683c, 0xdcb388, 0x8a3f28, 0xc07a48, 0xa04c2c, 0xcf9560];

function bedTexture(): THREE.DataTexture {
  const n = 256, high = 48, data = new Uint8Array(n * 4), a = new THREE.Color(), b = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const y = (i / n) * high;
    let k = BEDS.findIndex((h) => h > y) - 1;
    let t = 0.5;
    if (k < 0) { k = BEDS.length - 1 + Math.floor((y - BEDS[BEDS.length - 1]) / 3.1); t = ((y - BEDS[BEDS.length - 1]) / 3.1) % 1; } else t = (y - BEDS[k]) / (BEDS[k + 1] - BEDS[k]);
    a.setHex(STONE_TONES[k % STONE_TONES.length]);
    b.setHex(STONE_TONES[(k + 1) % STONE_TONES.length]);
    // thin seams inside each bed
    const seam = 1 + 0.10 * Math.sin(y * 9.1) + 0.07 * Math.sin(y * 23.7 + 1);
    a.lerp(b, Math.max(0, t - 0.86) / 0.28).multiplyScalar(seam);
    data.set([Math.min(255, Math.sqrt(a.r) * 255), Math.min(255, Math.sqrt(a.g) * 255), Math.min(255, Math.sqrt(a.b) * 255), 255], i * 4);
  }
  const t = new THREE.DataTexture(data, n, 1);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

const f = (n: number): string => n.toFixed(2);
const H = DESERT_HALL;

const COMMON = /* glsl */ `
varying vec3 vSand; varying vec3 vSandN; varying vec3 vLay; // stone, open sky, damp
uniform sampler2D uBeds;
float dsHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float dsNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dsHash(i), dsHash(i + vec2(1.0, 0.0)), f.x), mix(dsHash(i + vec2(0.0, 1.0)), dsHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float dsBox(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float dsRoad(vec2 w) {
  float r = dsBox(w, vec2(${f(X)}, 7.0), vec2(1.9, 38.0));
  r = min(r, dsBox(w, vec2(${f(X + 14)}, -9.5), vec2(15.0, 1.5)));
  r = min(r, dsBox(w, vec2(${f(X - 16)}, -4.0), vec2(16.0, 1.2)));
  return min(r, length((w - vec2(${f(X)}, 31.0)) * vec2(0.62, 1.0)) - 5.2);
}
/** The court's floor: slabs, and in the middle the sun in coloured stone. w = 1 where it lies. */
vec4 dsCourt(vec2 w, float grain) {
  vec2 p = w - vec2(${f(H.x)}, ${f(H.z)});
  float court = max(dsBox(w, vec2(${f(X)}, -47.0), vec2(15.6, 14.6)), -1e3);
  float gate = dsBox(w, vec2(${f(X)}, -31.0), vec2(4.6, 3.4));
  float in_ = 1.0 - smoothstep(-0.5, 0.35, min(min(court, gate), dsBox(w, vec2(${f(X)}, ${f((NICHE.minZ + NICHE.maxZ) / 2)}), vec2(8.2, 2.4))) + (grain - 0.5) * 1.5);
  vec2 q = w / vec2(1.8, 1.2);
  q.x += 0.5 * mod(floor(q.y), 2.0);
  vec2 e = abs(fract(q) - 0.5);
  float px = max(length(fwidth(w)), 1e-4);
  float joint = smoothstep(0.5 - 0.022 - px * 0.5, 0.5 - 0.006, max(e.x, e.y)) * (1.0 - smoothstep(0.05, 0.3, px));
  vec3 c = vec3(0.50, 0.285, 0.130) * (0.82 + 0.34 * dsHash(floor(q) + 3.0));
  c = mix(c, vec3(0.20, 0.10, 0.055), joint * 0.7);
  float r = length(p), a = atan(p.x, p.y);
  float aa = px * 1.2 + 0.012;
  if (r < ${f(H.r)} + 0.3) {
    vec3 cream = vec3(0.66, 0.54, 0.36), gold = vec3(0.70, 0.40, 0.075), red = vec3(0.42, 0.085, 0.040), blue = vec3(0.035, 0.235, 0.255), dark = vec3(0.13, 0.055, 0.035);
    float ray16 = abs(fract(a * 16.0 / 6.28318 ) - 0.5) * 2.0, ray8 = abs(fract(a * 8.0 / 6.28318) - 0.5) * 2.0;
    vec3 m = cream;
    // long and short rays, narrowing outwards
    float w16 = 1.0 - (r - 2.3) / 3.0, w8 = 1.0 - (r - 2.3) / 4.1;
    m = mix(m, red, step(2.3, r) * smoothstep(-aa, aa, (w16 - ray16) * 0.4));
    m = mix(m, gold, step(2.3, r) * smoothstep(-aa, aa, (w8 - (1.0 - ray8)) * 0.8));
    m = mix(m, dark, 1.0 - smoothstep(0.0, aa + 0.05, abs(r - 2.3)));
    m = mix(m, gold, 1.0 - smoothstep(-aa, aa, r - 2.2));
    m = mix(m, red, (1.0 - smoothstep(-aa, aa, abs(r - 1.55) - 0.10)));
    m = mix(m, cream, (1.0 - smoothstep(-aa, aa, r - (0.95 + 0.16 * cos(a * 12.0)))));
    m = mix(m, blue, (1.0 - smoothstep(-aa, aa, r - 0.55)));
    // border: a band of blue with golden diamonds between two dark lines
    float band = smoothstep(-aa, aa, r - 6.55);
    float dia = abs(fract(a * 24.0 / 6.28318) - 0.5) * 1.9 + abs(r - 7.02) * 1.6;
    m = mix(m, mix(blue, gold, 1.0 - smoothstep(-0.06, 0.06, dia - 0.62)), band);
    m = mix(m, dark, 1.0 - smoothstep(0.03, 0.05 + aa, abs(r - 6.55)));
    m = mix(m, dark, 1.0 - smoothstep(0.06, 0.08 + aa, abs(r - 7.5)));
    // small stones, each a shade of its own
    vec2 t = vec2(a * floor(r * 7.0 + 1.0) * 1.0, r * 7.0);
    float tone = dsHash(floor(t) + 7.0);
    float gap = max(abs(fract(t.x) - 0.5), abs(fract(t.y) - 0.5));
    float seen = 1.0 - smoothstep(0.015, 0.09, px);
    m *= mix(1.0, 0.78 + 0.40 * tone, 0.35 + 0.65 * seen) * mix(1.0, 0.62, smoothstep(0.42, 0.49, gap) * seen);
    c = mix(c, m, 1.0 - smoothstep(-aa, aa, r - ${f(H.r)}));
  }
  // sand blown in from the sides
  c = mix(c, vec3(0.55, 0.31, 0.12), smoothstep(0.62, 0.84, grain + smoothstep(-3.0, 0.5, court) * 0.35) * 0.75);
  return vec4(c, in_);
}
vec3 dsStone(vec3 at, float mid) {
  vec3 c = texture2D(uBeds, vec2((at.y + (mid - 0.5) * 0.7 + dsNoise(at.xz * 0.09) * 0.8) / 48.0, 0.5)).rgb;
  return c * c;
}
`;

const PLAIN_GROUND = /* glsl */ `
{
  vec2 w = vSand.xz;
  float broad = dsNoise(w * 0.09), mid = dsNoise(w * 0.6 + 3.0), fine = dsNoise(w * 2.7);
  vec3 c = mix(vec3(0.62, 0.345, 0.130), vec3(0.76, 0.455, 0.185), broad * 0.6 + mid * 0.4);
  float line = sin(dot(w, vec2(2.6, 1.7)) + mid * 5.0);
  c *= 0.96 + 0.05 * line;
  c = mix(c, vec3(0.50, 0.285, 0.125), (1.0 - smoothstep(-0.6, 0.5, dsRoad(w) + (mid - 0.5) * 1.2)) * 0.62);
  c = mix(c, vec3(0.19, 0.17, 0.07), vLay.z * smoothstep(0.3, 0.6, fine * 0.5 + vLay.z * 0.6));
  vec4 court = dsCourt(w, mid * 0.6 + fine * 0.4);
  c = mix(c, court.rgb, court.a);
  float steep = smoothstep(0.90, 0.72, normalize(vSandN).y);
  vec3 s = dsStone(vSand, mid) * (0.85 + 0.3 * fine);
  c = mix(c, mix(mix(c, s, 0.55), s, steep), smoothstep(0.35, 0.65, vLay.x));
  diffuseColor.rgb = c * mix(0.55, 1.0, vLay.y);
}`;

/** The same, with photographed stone, ripples and grain. */
const FINE_GROUND = /* glsl */ `
uniform highp sampler2DArray uPhoto; uniform highp sampler2DArray uPhotoDat; uniform highp sampler2DArray uCliff; uniform highp sampler2DArray uCliffDat;
uniform vec3 uFeet[20];
vec3 dsN; float dsRough; float dsAo;
// ripples across the wind, steeper on the lee side, broken up where they meet
float dsRipple(vec2 w) {
  vec2 q = vec2(dot(w, vec2(0.86, 0.50)), dot(w, vec2(-0.50, 0.86)));
  q.x += dsNoise(w * 0.42) * 1.5 + dsNoise(w * vec2(1.3, 1.1) + 9.0) * 0.28;
  float t = fract(q.x * 5.2), a = t < 0.68 ? smoothstep(0.0, 0.68, t) : 1.0 - smoothstep(0.68, 1.0, t);
  float big = fract(q.x * 0.72 + dsNoise(q * vec2(0.4, 0.9)) * 0.7);
  big = big < 0.7 ? smoothstep(0.0, 0.7, big) : 1.0 - smoothstep(0.7, 1.0, big);
  return a * 0.017 * (0.35 + 0.9 * dsNoise(w * 0.7 + 2.0)) + big * 0.036;
}
void dsGround(inout vec3 albedo) {
  vec2 w = vSand.xz;
  float px = max(length(fwidth(w)), 1e-4);
  vec3 N = normalize(vSandN);
  float broad = dsNoise(w * 0.07) * 0.6 + dsNoise(w * 0.19 + 4.0) * 0.4, mid = dsNoise(w * 0.6 + 3.0), fine = dsNoise(w * 3.1);
  float rockW = smoothstep(0.35, 0.65, vLay.x + (fine - 0.5) * 0.3);
  // ---- sand
  vec3 sand = mix(vec3(0.475, 0.245, 0.088), vec3(0.580, 0.335, 0.132), broad) * (0.93 + 0.12 * mid);
  float road = 1.0 - smoothstep(-0.9, 0.7, dsRoad(w) + (mid - 0.5) * 1.5 + (fine - 0.5) * 0.5);
  vec2 slope = vec2(0.0);
  float soft = (1.0 - smoothstep(0.03, 0.16, px)) * (1.0 - rockW);
  float e = max(0.014, px * 0.7);
  if (soft > 0.0) {
    float h0 = dsRipple(w);
    slope = vec2(dsRipple(w + vec2(e, 0.0)) - h0, dsRipple(w + vec2(0.0, e)) - h0) / e * soft;
    sand *= mix(1.0, 0.86 + 5.5 * h0, soft * 0.8);
  }
  float grain = 1.0 - smoothstep(0.003, 0.016, px);
  if (grain > 0.0) {
    float g = dsHash(floor(w * 150.0));
    sand *= 1.0 + (g - 0.5) * 0.30 * grain;
    slope += (vec2(dsHash(floor(w * 150.0) + 3.0), dsHash(floor(w * 150.0) + 8.0)) - 0.5) * 0.35 * grain;
  }
  // ---- trodden path: gravel pressed into the sand
  vec3 dirtDat = texture(uPhotoDat, vec3(w / 2.4, 2.0)).rgb;
  vec3 dirt = texture(uPhoto, vec3(w / 2.4, 2.0)).rgb;
  dirt = mix(dirt, vec3(dot(dirt, vec3(0.34))), 0.55) * vec3(1.60, 0.98, 0.52) * 1.02;
  float pressed = road * smoothstep(0.24, 0.56, mid * 0.55 + dot(dirt, vec3(0.33)) + road * 0.22);
  sand = mix(sand, mix(sand * 0.84, dirt, 0.72), pressed);
  slope *= 1.0 - 0.85 * road;
  vec2 tilt = (dirtDat.xy * 2.0 - 1.0) * vec2(1.0, -1.0);
  float rough = 0.93;
  // ---- damp, green shore of the pool
  float damp = vLay.z;
  float shore = smoothstep(0.35, 0.72, damp + (fine - 0.5) * 0.35 + (mid - 0.5) * 0.3);
  vec3 turf = texture(uPhoto, vec3(w * 0.46, 0.0)).rgb * vec3(0.92, 0.95, 0.55);
  sand *= 1.0 - 0.42 * damp;
  sand = mix(sand, turf, shore * 0.88);
  slope *= 1.0 - damp;
  rough = mix(rough, 0.6, damp * (1.0 - shore));
  vec3 n = normalize(N + vec3(-slope.x, 0.0, -slope.y) + vec3(tilt.x, 0.0, tilt.y) * (0.75 * pressed));
  float ao = 1.0;
  // ---- the court
  vec4 court = dsCourt(w, mid * 0.6 + fine * 0.4);
  if (court.a > 0.0) {
    vec3 d = texture(uCliffDat, vec3(w / 2.9, 7.0)).rgb;
    vec3 ph = texture(uCliff, vec3(w / 2.9, 7.0)).rgb;
    vec3 slab = court.rgb * mix(1.0, dot(ph, vec3(0.33)) / 0.34, 0.45);
    sand = mix(sand, slab, court.a);
    n = normalize(mix(n, normalize(vec3((d.x - 0.5) * 0.35, 1.0, (0.5 - d.y) * 0.35)), court.a));
    rough = mix(rough, 0.50 + 0.30 * d.b, court.a);
  }
  // ---- stone
  if (rockW > 0.0) {
    float s = smoothstep(0.36, 0.64, abs(N.x) / (abs(N.x) + abs(N.z) + 1e-4));
    float flat_ = smoothstep(0.62, 0.88, N.y);
    vec2 a = vec2(vSand.z + 3.1, vSand.y) / 5.2, b = vec2(vSand.x, vSand.y + 1.7) / 5.2, t = w / 5.2;
    vec3 ph = mix(mix(texture(uCliff, vec3(b, 7.0)).rgb, texture(uCliff, vec3(a, 7.0)).rgb, s), texture(uCliff, vec3(t, 7.0)).rgb, flat_);
    vec3 da = texture(uCliffDat, vec3(a, 7.0)).rgb, db = texture(uCliffDat, vec3(b, 7.0)).rgb, dt = texture(uCliffDat, vec3(t, 7.0)).rgb;
    vec2 q = (s > 0.5 ? a : b) * 4.7;
    float close_ = dot(texture(uCliff, vec3(q, 7.0)).rgb, vec3(0.33)) / 0.34;
    vec3 stone = dsStone(vSand, mid) * 0.86;
    float lum = dot(ph, vec3(0.33)) / 0.34;
    stone *= mix(1.0, lum, 0.85) * mix(1.0, close_, 0.45);
    // desert varnish: dark streaks from the ledges down
    float along = mix(vSand.x, vSand.z, step(0.5, s));
    float streak = smoothstep(0.55, 0.85, dsNoise(vec2(along * 1.4, vSand.y * 0.10 + 3.0)) * 0.7 + 0.3 * dsNoise(vec2(along * 5.0, vSand.y * 0.3)));
    stone *= 1.0 - 0.42 * streak * (1.0 - flat_);
    // thin bedding lines
    float lines = dsNoise(vec2(vSand.y * 7.5 + mid * 1.6, along * 0.12));
    stone *= 0.80 + 0.36 * lines;
    vec2 d = mix(db.xy, da.xy, s) * 2.0 - 1.0;
    vec3 bend = mix(vec3(d.x * sign(N.z), d.y, 0.0), vec3(0.0, d.y, -d.x * sign(N.x)), s);
    float e2 = 0.05;
    float ridge = dsNoise(vec2((vSand.y + e2) * 7.5 + mid * 1.6, along * 0.12)) - lines;
    vec3 rn = normalize(N + bend * 0.85 * (1.0 - flat_) + vec3((dt.x - 0.5), 0.0, (0.5 - dt.y)) * 1.4 * flat_ + vec3(0.0, -ridge * 1.5, 0.0) * (1.0 - flat_));
    // sand lies on the ledges
    float dust = flat_ * smoothstep(0.30, 0.62, mid * 0.6 + fine * 0.4 + (N.y - 0.85) * 2.0);
    stone = mix(stone, vec3(0.52, 0.285, 0.110), dust * 0.8);
    sand = mix(sand, stone, rockW);
    n = normalize(mix(n, mix(rn, N, dust * 0.7), rockW));
    rough = mix(rough, 0.88, rockW);
  }
  ao *= mix(0.32, 1.0, vLay.y);
  for (int i = 0; i < 20; i++) { vec2 k = w - uFeet[i].xy; ao *= 1.0 - 0.55 * exp(-dot(k, k) / (uFeet[i].z * uFeet[i].z)); }
  albedo = sand;
  dsN = n; dsRough = rough; dsAo = ao;
}`;

/** People and creatures on the sand: where their feet are, and how wide a shade they leave. */
export const desertFeet = { value: Array.from({ length: 20 }, () => new THREE.Vector3(1e4, 1e4, 0.4)) };

function material(beds: THREE.Texture, fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const photos = getSurfaceTextures();
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uBeds: { value: beds } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLay; varying vec3 vSand; varying vec3 vSandN; varying vec3 vLay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSand = (modelMatrix * vec4(transformed, 1.0)).xyz; vSandN = objectNormal; vLay = aLay.xyz;');
    if (!fine) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}`).replace('#include <map_fragment>', PLAIN_GROUND);
      return;
    }
    Object.assign(shader.uniforms, { uPhoto: photos.colour, uPhotoDat: photos.detail, uCliff: townPhotos.col, uCliffDat: townPhotos.dat, uFeet: desertFeet });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}\n${FINE_GROUND}`)
      .replace('#include <map_fragment>', 'dsGround(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = dsRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(dsN, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= dsAo; reflectedLight.indirectSpecular *= dsAo * dsAo; reflectedLight.directDiffuse *= mix(1.0, dsAo, 0.25);')
      // wide flat sand turns grey under the contact shadows (see spareGrass in postfx.ts)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => (fine ? 'pv-desert-ground-1' : 'pv-desert-ground-plain-1');
  return mat;
}

/** Lines of a grid: `cell` metres apart over the land, wider and wider beyond it. */
function lines(min: number, max: number, cell: number, grow: number, out: number): Float32Array {
  const inner = Math.round((max - min) / cell), side: number[] = [];
  for (let step = cell, d = 0; d < out; ) { step *= grow; d += step; side.push(d); }
  return Float32Array.from([...side.map((d) => min - d).reverse(), ...Array.from({ length: inner + 1 }, (_, i) => min + ((max - min) * i) / inner), ...side.map((d) => max + d)]);
}

export interface DesertGround { group: THREE.Group; material: THREE.Material; dispose(): void }

export function createDesertGround(phone: boolean): DesertGround {
  const fine = REALISTIC && townPhotosReady();
  const beds = bedTexture();
  const mat = material(beds, fine);
  const group = new THREE.Group();
  group.name = 'DesertGround';
  const cell = fine ? 0.6 : phone ? 1.5 : 1.1, grow = fine ? 1.085 : 1.2, reach = fine ? 300 : 130;
  const xs = lines(LAND.minX, LAND.maxX, cell, grow, reach), zs = lines(LAND.minZ, LAND.maxZ, cell, grow, reach);
  const nx = xs.length, nz = zs.length;
  const high = new Float32Array(nx * nz), rock = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const l = layAt(xs[i], zs[j]);
    high[j * nx + i] = l.h;
    rock[j * nx + i] = l.rock;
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
  const open = new Float32Array(nx * nz).fill(1);
  const span = Math.max(1, Math.round(2.4 / cell));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let more = 0;
    const h = high[j * nx + i];
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) for (const k of [1, 2]) {
      const q = Math.min(nz - 1, Math.max(0, j + Math.round((b * span * k) / 2))) * nx + Math.min(nx - 1, Math.max(0, i + Math.round((a * span * k) / 2)));
      more += Math.min(1, Math.max(0, high[q] - h) / (2.2 * k));
    }
    open[j * nx + i] = 1 - 0.72 * Math.min(1, more / 9);
  }
  // houses, stalls and lamps stand in a soft shade of their own
  const blocks = [...DESERT_HOUSES, ...DESERT_STALLS, DESERT_WAGON, ...DESERT_LAMPS.map(([x, z]) => ({ x, z, w: 0.3, d: 0.3 }))];
  const geos: THREE.BufferGeometry[] = [];
  const per = fine ? 34 : 24;
  const n = new THREE.Vector3();
  for (let pj = 0; pj < nz - 1; pj += per) for (let pi = 0; pi < nx - 1; pi += per) {
    const w = Math.min(per, nx - 1 - pi), d = Math.min(per, nz - 1 - pj);
    const count = (w + 1) * (d + 1);
    const pos = new Float32Array(count * 3), nrm = new Float32Array(count * 3), lay = new Float32Array(count * 4);
    let stone = false, k = 0;
    for (let j = pj; j <= pj + d; j++) for (let i = pi; i <= pi + w; i++, k++) {
      const x = xs[i], z = zs[j], at = j * nx + i;
      const l = Math.max(0, i - 1), r = Math.min(nx - 1, i + 1), t = Math.max(0, j - 1), b = Math.min(nz - 1, j + 1);
      n.set(-(high[j * nx + r] - high[j * nx + l]) / (xs[r] - xs[l]), 1, -(high[b * nx + i] - high[t * nx + i]) / (zs[b] - zs[t])).normalize();
      pos.set([x, high[at], z], k * 3);
      nrm.set([n.x, n.y, n.z], k * 3);
      let shade = open[at];
      if (z > 8 && z < 50) for (const q of blocks) {
        const e = Math.hypot(Math.max(0, Math.abs(x - q.x) - q.w / 2), Math.max(0, Math.abs(z - q.z) - q.d / 2));
        if (e < 1.4) shade *= 0.62 + 0.38 * (e / 1.4);
      }
      const pool = Math.hypot((x - OASIS.x) / (OASIS.w / 2), (z - OASIS.z) / (OASIS.d / 2));
      const damp = Math.max(0, 1 - Math.max(0, pool - 0.9) / 0.42);
      lay.set([rock[at], shade, damp, 0], k * 4);
      if (rock[at] > 0.5 && high[at] > 2) stone = true;
    }
    const idx: number[] = [];
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, e = c + 1;
      // the diagonal follows the slope, so that ledges do not turn into saw teeth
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
    m.name = 'DesertGround';
    m.receiveShadow = true;
    m.castShadow = stone && Math.abs(xs[pi] - X) < 110;
    m.renderOrder = 1;
    m.matrixAutoUpdate = false;
    group.add(m);
  }
  return {
    group,
    material: mat,
    dispose() {
      for (const g of geos) g.dispose();
      mat.dispose();
      beds.dispose();
    },
  };
}

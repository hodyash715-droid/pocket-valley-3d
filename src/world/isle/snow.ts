import * as THREE from 'three';
import { getSurfaceTextures } from '../../rendering/pbrSurfaces';
import { GRASS_PATCHES, HALL, inland, isleHeight, LAND, ROADS, smooth } from './land';
import type { SnowTracks } from './tracks';

/**
 * The ground of Frostveil Isle (computers only): wind-packed snow with footprints, cobbled roads and
 * the hall's stone floor half buried in it, blue cut snow on the sea cliff and wet rock at the water.
 */

/** Well below white, so that drifts, tracks and sunlight still show on it at noon. */
export const SNOW_COLOUR = 'vec3(0.500, 0.552, 0.628)';
export const SNOW_HEX = new THREE.Color(0.500, 0.552, 0.628).getHex();

/** People and creatures on the snow: where their feet are, and how wide a shade they leave. */
export const isleFeet = { value: Array.from({ length: 20 }, () => new THREE.Vector3(1e4, 1e4, 0.4)) };

/** Something that keeps the light of the sky off the snow round it: middle, radius, strength. */
export interface Shade { x: number; z: number; r: number; k: number }

/** Values that change with the hour, shared by everything on the island that wears snow or ice. */
export const isleLight = {
  time: { value: 0 },
  /** 0 by day .. 1 at night: how brightly the hall's crystals shine. */
  glow: { value: 0 },
  /** Light of the aurora on the snow. */
  aurora: { value: new THREE.Color(0, 0, 0) },
};

/**
 * Tells the contact-shadow pass to leave dry grass and the snow alone (see spareGrass in postfx.ts): it greys
 * wide flat ground and scratches black specks round thin blades. The snow is shaded softly round trees,
 * rocks, walls and feet by its own shader instead.
 */
export const STRAW_ALPHA = 0.08;

export const ISLE_NOISE = /* glsl */ `
float isHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
vec3 isHash3(vec2 q) { vec3 p = fract(vec3(q.xyx) * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yzz) * p.zyx); }
float isNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(isHash(i), isHash(i + vec2(1.0, 0.0)), f.x), mix(isHash(i + vec2(0.0, 1.0)), isHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float isFbm(vec2 q) { return isNoise(q) * 0.55 + isNoise(q * 2.13 + 5.2) * 0.29 + isNoise(q * 4.4 + 2.8) * 0.16; }
`;

/** Snow scatters light inside itself (soft, bluish shade) and its crystals flash. */
export const SNOW_LIGHT = /* glsl */ `
#include <lights_physical_pars_fragment>
#undef RE_Direct
void RE_Direct_Snow(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  float ndl = dot(geometryNormal, directLight.direction);
  float wrap = saturate((ndl + 0.45) / 1.45) - saturate(ndl);
  reflectedLight.directDiffuse += directLight.color * BRDF_Lambert(material.diffuseColor) * vec3(0.30, 0.46, 0.66) * wrap * isleSnow;
  vec3 h = normalize(directLight.direction + geometryViewDir);
  float flash = pow(saturate(dot(isleFlake, h)), 240.0);
  reflectedLight.directSpecular += directLight.color * flash * isleFlash;
}
#define RE_Direct RE_Direct_Snow
`;

const box = (n: number): string => n.toFixed(2);

const GROUND = /* glsl */ `
varying vec3 vIsle; varying vec3 vIsleN; varying vec2 vCoast; // metres from the sea, open sky
uniform sampler2D uTracks; uniform vec3 uTrackAt;
uniform highp sampler2DArray uPhoto; uniform highp sampler2DArray uPhotoDat;
uniform float uIsleTime; uniform float uIsleGlow; uniform vec3 uAurora;
vec3 isleN; float isleRough; float isleAo; float isleSnow; vec3 isleFlake; float isleFlash;
uniform vec3 uFeet[${isleFeet.value.length}];
${ISLE_NOISE}
float isBox(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
// long low ripples the wind leaves, steeper on the lee side
float ripple(vec2 w) {
  vec2 q = vec2(dot(w, vec2(0.82, 0.57)), dot(w, vec2(-0.57, 0.82)));
  q.x += isNoise(w * 0.35) * 2.2;
  float a = isNoise(vec2(q.x * 1.05, q.y * 0.30));
  float b = isNoise(vec2(q.x * 3.4 + 7.0, q.y * 1.1));
  return a * 0.15 + b * 0.034;
}
vec3 stoneGround(float layer, vec2 uv, out vec3 dat) {
  dat = texture(uPhotoDat, vec3(uv, layer)).rgb;
  return texture(uPhoto, vec3(uv, layer)).rgb;
}
void isleGround(inout vec3 albedo) {
  vec2 w = vIsle.xz;
  float eye = distance(vIsle, cameraPosition);
  float px = max(length(fwidth(w)), 1e-4);
  vec3 N = normalize(vIsleN);
  float broad = isFbm(w * 0.09), mid = isFbm(w * 0.55 + 3.0), fine = isFbm(w * 3.3 + 1.0);

  // ---- relief of the snow
  vec2 slope = vec2(0.0);
  float soft = 1.0 - smoothstep(0.05, 0.30, px);
  if (soft > 0.0) {
    float e = max(0.03, px);
    float h0 = ripple(w);
    slope += vec2(ripple(w + vec2(e, 0.0)) - h0, ripple(w + vec2(0.0, e)) - h0) / e * soft;
  }
  float grain = 1.0 - smoothstep(0.004, 0.022, px);
  if (grain > 0.0) {
    vec3 g = isHash3(floor(w * 95.0)) - 0.5;
    float lumps = isNoise(w * 21.0), lx = isNoise(w * 21.0 + vec2(0.4, 0.0)), lz = isNoise(w * 21.0 + vec2(0.0, 0.4));
    slope += (g.xy * 0.16 + vec2(lx - lumps, lz - lumps) * 0.34) * grain;
  }

  // ---- footprints
  vec2 tuv = (w - uTrackAt.xy) / uTrackAt.z;
  float dent = 0.0, rim = 0.0;
  if (tuv.x > 0.0 && tuv.y > 0.0 && tuv.x < 1.0 && tuv.y < 1.0) {
    vec2 rimmed = smoothstep(vec2(0.0), vec2(0.05), tuv) * smoothstep(vec2(0.0), vec2(0.05), 1.0 - tuv);
    float inside = rimmed.x * rimmed.y;
    float e = 1.0 / 1024.0;
    vec2 t = texture2D(uTracks, tuv).rg, tx = texture2D(uTracks, tuv + vec2(e, 0.0)).rg, tz = texture2D(uTracks, tuv + vec2(0.0, e)).rg;
    dent = t.r * inside; rim = t.g * inside;
    float cell = uTrackAt.z / 1024.0;
    slope += vec2((t.r - tx.r) * 0.062 + (tx.g - t.g) * 0.035, (t.r - tz.r) * 0.062 + (tz.g - t.g) * 0.035) / cell * inside * 0.75;
  }

  vec3 snowC = ${SNOW_COLOUR} * (0.94 + 0.10 * broad + 0.05 * mid);
  // old crusted snow is a little greyer and smoother than the fresh drifts over it
  float crust = smoothstep(0.46, 0.62, isFbm(vec2(dot(w, vec2(0.82, 0.57)) * 0.16, dot(w, vec2(-0.57, 0.82)) * 0.42) + 21.0));
  snowC *= mix(vec3(1.0), vec3(0.86, 0.91, 0.97), crust);
  slope *= mix(1.0, 0.55, crust);
  snowC *= mix(vec3(1.0), vec3(0.66, 0.79, 0.93), dent * 0.75);
  snowC *= 1.0 + rim * 0.06;
  float ao = 1.0 - dent * 0.38;

  // ---- what lies under it
  float snowW = 1.0;
  vec3 under = vec3(0.2), dat = vec3(0.5, 0.5, 0.7);
  float underRough = 0.8;
  float road = min(min(isBox(w, vec2(${box(ROADS[0][0])}, ${box(ROADS[0][1])}), vec2(${box(ROADS[0][2])}, ${box(ROADS[0][3])})), isBox(w, vec2(${box(ROADS[1][0])}, ${box(ROADS[1][1])}), vec2(${box(ROADS[1][2])}, ${box(ROADS[1][3])}))),
                   isBox(w, vec2(${box(ROADS[2][0])}, ${box(ROADS[2][1])}), vec2(${box(ROADS[2][2])}, ${box(ROADS[2][3])})));
  float hall = isBox(w, vec2(${box(HALL.x)}, ${box(HALL.z)}), vec2(14.6, 12.6));
  float wander = (mid - 0.5) * 1.1 + (fine - 0.5) * 0.4;
  if (road < 1.0 && hall > -4.5) {
    under = stoneGround(3.0, vec2(w.x, -w.y) / 2.3, dat);
    float lum = dot(under, vec3(0.3, 0.6, 0.1));
    under = mix(under, lum * vec3(0.90, 1.0, 1.12), 0.6) * 0.86;
    // feet keep the crown of the road bare; snow stays in the joints and along the sides
    float cover = smoothstep(-1.7, 0.05, road + wander * 0.9) * 0.85 + smoothstep(0.44, 0.66, isFbm(w * 0.62 + 5.0)) * 0.62;
    snowW = smoothstep(0.40, 0.60, cover + (fine - 0.5) * 0.4 + (0.20 - lum) * 1.5);
    underRough = mix(0.45, 0.9, dat.b);
  }
  if (hall < 1.2) {
    vec3 hallDat;
    vec3 slab = stoneGround(4.0, vec2(w.x, -w.y) / 3.4, hallDat);
    slab = mix(slab, dot(slab, vec3(0.3, 0.6, 0.1)) * vec3(0.62, 0.92, 1.16), 0.72) * 1.05;
    float joint = 1.0 - smoothstep(0.05, 0.16, dot(slab, vec3(0.33)));
    // swept by the wind in the middle, drifts creep in from the sides
    float cover = smoothstep(-5.5, 0.3, hall + wander * 2.6) + smoothstep(0.56, 0.74, isFbm(w * 0.42 + 11.0)) * 0.7;
    float hallSnow = smoothstep(0.42, 0.62, cover + (fine - 0.5) * 0.35 + joint * 0.45);
    // the road runs on for a few steps and is lost under the drift at the entrance
    float in_ = road < 1.0 ? smoothstep(-0.6, -2.6, hall + wander * 1.4) : 1.0;
    under = mix(under, slab, in_);
    dat = mix(dat, hallDat, in_);
    snowW = mix(snowW, hallSnow, in_);
    underRough = mix(underRough, mix(0.30, 0.62, hallDat.b), in_);
  }
  // spindrift: thin veils of snow running over the stones
  float ribbon = isNoise(vec2(dot(w, vec2(0.82, 0.57)) * 0.32 - uIsleTime * 1.5, dot(w, vec2(-0.57, 0.82)) * 1.5)) * isNoise(vec2(dot(w, vec2(0.82, 0.57)) * 0.9 - uIsleTime * 2.6, dot(w, vec2(-0.57, 0.82)) * 0.5 + 4.0));
  snowW = max(snowW, smoothstep(0.30, 0.62, ribbon) * 0.42);

  // ---- brown stalks and soil show through under the tall grass
  float patchy = 1e3;
${GRASS_PATCHES.map((p) => `  patchy = min(patchy, isBox(w, vec2(${box(p.x)}, ${box(p.z)}), vec2(${box(p.w / 2)}, ${box(p.d / 2)})));`).join('\n')}
  float stalks = smoothstep(0.5, -0.5, patchy + wander * 0.9);
  ao *= vCoast.y;
  for (int i = 0; i < ${isleFeet.value.length}; i++) { vec2 f = w - uFeet[i].xy; ao *= 1.0 - 0.62 * exp(-dot(f, f) / (uFeet[i].z * uFeet[i].z)); }
  snowC = mix(snowC, vec3(0.20, 0.155, 0.10) * (0.7 + 0.6 * fine), stalks * smoothstep(0.40, 0.66, mid * 0.6 + fine * 0.4) * 0.55);
  ao *= 1.0 - stalks * 0.22;

  // ---- the sea cliff: blue layers of old snow, then dark wet rock glazed with ice
  float steep = smoothstep(0.86, 0.58, N.y);
  float layer = isNoise(vec2(vIsle.y * 9.0 + mid * 2.0, 3.0));
  snowC = mix(snowC, mix(vec3(0.34, 0.56, 0.70), vec3(0.56, 0.70, 0.79), layer), steep * 0.75);
  float wet = (1.0 - smoothstep(0.02, 0.20, vIsle.y + (mid - 0.5) * 0.18)) * (1.0 - smoothstep(0.6, 1.8, vCoast.x));
  if (wet > 0.0) {
    vec3 d2;
    vec3 rock = stoneGround(2.0, vec2(w.x, -w.y) / 2.6, d2);
    rock = dot(rock, vec3(0.33)) * vec3(0.42, 0.50, 0.58);
    float glaze = smoothstep(0.45, 0.7, mid);
    under = mix(rock, vec3(0.30, 0.46, 0.55), glaze * 0.6);
    dat = mix(d2, vec3(0.5, 0.5, 0.2), glaze);
    underRough = mix(0.35, 0.12, glaze);
    snowW = min(snowW, 1.0 - wet * smoothstep(0.30, 0.55, fine + 0.15));
  }

  albedo = mix(under * 0.92, snowC, snowW);
  vec2 stoneTilt = (dat.xy * 2.0 - 1.0) * vec2(1.0, -1.0) * 1.1;
  isleN = normalize(N + vec3(-slope.x, 0.0, -slope.y) * snowW + vec3(stoneTilt.x, 0.0, stoneTilt.y) * (1.0 - snowW));
  isleRough = mix(underRough, 0.86, snowW);
  isleAo = ao;
  isleSnow = snowW;

  // ---- flakes that catch the light: one per grid cell, the grid grows with distance
  float level = floor(log2(max(eye, 1.6) / 1.6));
  float scale = 110.0 / exp2(level);
  vec3 r = isHash3(floor(w * scale) + level * 17.0);
  vec2 inCell = fract(w * scale) - 0.5 - (r.xy - 0.5) * 0.5;
  isleFlake = normalize(isleN + (isHash3(floor(w * scale) + 91.0) - 0.5) * 1.5);
  isleFlash = snowW * step(0.70, r.z) * (1.0 - smoothstep(0.08, 0.26, length(inCell))) * 9.0 * (1.0 - smoothstep(26.0, 44.0, eye)) * (1.0 - dent);
}
`;

const POOLS: [number, number][] = [[-10, 434], [10, 434], [-10, 448], [10, 448]];

const GROUND_AO = /* glsl */ `
#include <aomap_fragment>
{
  reflectedLight.indirectDiffuse *= isleAo;
  reflectedLight.indirectSpecular *= isleAo;
  vec3 extra = uAurora * (0.35 + 0.65 * isleN.y);
  if (uIsleGlow > 0.01) {
    float pool = 0.0; vec2 d;
${POOLS.map(([x, z]) => `    d = vIsle.xz - vec2(${box(x)}, ${box(z)}); pool += 1.0 / (1.0 + dot(d, d) * 0.22);`).join('\n')}
    d = vec2(length(vIsle.xz - vec2(${box(HALL.x)}, ${box(HALL.z)})) - 6.8, 0.0); pool += 0.55 / (1.0 + d.x * d.x * 0.9);
    extra += vec3(0.16, 0.62, 0.95) * pool * uIsleGlow;
  }
  reflectedLight.indirectDiffuse += extra * BRDF_Lambert(diffuseColor.rgb);
}
`;

function groundMaterial(tracks: SnowTracks): THREE.MeshStandardMaterial {
  const photos = getSurfaceTextures();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, tracks.uniforms, {
      uPhoto: photos.colour,
      uPhotoDat: photos.detail,
      uIsleTime: isleLight.time,
      uFeet: isleFeet,
      uIsleGlow: isleLight.glow,
      uAurora: isleLight.aurora,
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aCoast; varying vec3 vIsle; varying vec3 vIsleN; varying vec2 vCoast;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvIsle = transformed; vIsleN = normal; vCoast = aCoast;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${GROUND}`)
      .replace('#include <map_fragment>', 'isleGround(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = isleRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(isleN, 0.0)).xyz);\nisleFlake = normalize((viewMatrix * vec4(isleFlake, 0.0)).xyz);')
      .replace('#include <lights_physical_pars_fragment>', SNOW_LIGHT)
      .replace('#include <aomap_fragment>', GROUND_AO)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\ngl_FragColor.a = ${STRAW_ALPHA.toFixed(2)};`);
  };
  mat.customProgramCacheKey = () => 'pv-isle-ground-1';
  return mat;
}

const CELLS = 224;
const PARTS = 4;

/** The island's ground, in sixteen parts so that only those in view are drawn. */
export function createSnowGround(tracks: SnowTracks, shades: readonly Shade[]): { group: THREE.Group; material: THREE.Material; dispose(): void } {
  const group = new THREE.Group();
  group.name = 'IsleGround';
  const material = groundMaterial(tracks);
  const cell = LAND.size / CELLS;
  const n = CELLS + 1;
  const heights = new Float32Array((n + 2) * (n + 2));
  for (let j = -1; j <= n; j++) {
    for (let i = -1; i <= n; i++) heights[(j + 1) * (n + 2) + i + 1] = isleHeight(LAND.minX + i * cell, LAND.minZ + j * cell);
  }
  const at = (i: number, j: number): number => heights[(j + 1) * (n + 2) + i + 1];
  const open = new Float32Array(n * n).fill(1);
  for (const s of shades) {
    const reach = s.r * 1.5 + 0.7;
    const i0 = (s.x - LAND.minX) / cell, j0 = (s.z - LAND.minZ) / cell, span = reach / cell;
    for (let j = Math.max(0, Math.ceil(j0 - span)); j <= Math.min(n - 1, j0 + span); j++) {
      for (let i = Math.max(0, Math.ceil(i0 - span)); i <= Math.min(n - 1, i0 + span); i++) {
        const d = Math.hypot(i - i0, j - j0) * cell;
        open[j * n + i] *= 1 - s.k * (1 - smooth(s.r * 0.6, reach, d));
      }
    }
  }
  const per = CELLS / PARTS;
  const v = new THREE.Vector3();
  for (let pj = 0; pj < PARTS; pj++) {
    for (let pi = 0; pi < PARTS; pi++) {
      const pos: number[] = [];
      const nrm: number[] = [];
      const idx: number[] = [];
      const coast: number[] = [];
      for (let j = 0; j <= per; j++) {
        for (let i = 0; i <= per; i++) {
          const gi = pi * per + i, gj = pj * per + j;
          pos.push(LAND.minX + gi * cell, at(gi, gj), LAND.minZ + gj * cell);
          v.set(at(gi - 1, gj) - at(gi + 1, gj), 2 * cell, at(gi, gj - 1) - at(gi, gj + 1)).normalize();
          nrm.push(v.x, v.y, v.z);
          coast.push(inland(LAND.minX + gi * cell, LAND.minZ + gj * cell), open[gj * n + gi]);
        }
      }
      for (let j = 0; j < per; j++) {
        for (let i = 0; i < per; i++) {
          const a = j * (per + 1) + i, b = a + 1, c = a + per + 1, d = c + 1;
          if (Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1], pos[d * 3 + 1]) < -0.5) continue; // under the sea
          idx.push(a, c, b, b, c, d);
        }
      }
      if (idx.length === 0) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3));
      geo.setAttribute('aCoast', new THREE.BufferAttribute(new Float32Array(coast), 2));
      geo.setIndex(idx);
      const mesh = new THREE.Mesh(geo, material);
      mesh.name = 'IsleGround';
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      mesh.renderOrder = 1;
      group.add(mesh);
    }
  }
  return {
    group,
    material,
    dispose() {
      for (const m of group.children) (m as THREE.Mesh).geometry.dispose();
      material.dispose();
    },
  };
}


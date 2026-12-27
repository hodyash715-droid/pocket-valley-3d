import * as THREE from 'three';
import { fetchAgain } from '../assets/fetchAgain';
import { CHANCE_GLSL } from '../rendering/chance';
import { getQualityLevel, onQualityChange, REALISTIC, type QualityLevel } from '../rendering/quality';
import { letGoOnceSent } from '../rendering/letGo';
import { getSurfaceTextures } from '../rendering/pbrSurfaces';
import type { AtmosphereState } from './atmosphere';

/**
 * Realistic picture (computers only): the mountains and forests around the valley.
 *
 * One continuous landscape, eroded offline by running water (see hd-land-*.webp), takes the place of
 * the painted cones and domes. It stays under the ground wherever anyone can walk or anything already
 * stands, rises from there in wooded foothills, and ends in two ranges, one behind the other.
 *
 *  - hd-land-height: height (16 bits in red and green) and distance from the valley floor (blue)
 *  - hd-land-mask:   openness to the sky, where trees can stand, where water runs
 *  - hd-isle-height, hd-isle-mask: the ice mountains round Frostveil Isle, made the same way; the last
 *    mask channel marks its glaciers. They are only fetched when the ferry sails.
 *  - hd-trees-col / hd-trees-nrm: four tree pictures with their normals, drawn as standing cards
 *
 * If any of them is missing (phones, the one-file game, an offline first visit) the valley keeps its
 * painted backdrop.
 */

const urls: Record<string, string> =
  import.meta.env.MODE === 'app' || import.meta.env.DEV
    ? (import.meta.glob('../assets/backdrop/hd-*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>)
    : {};

/** The square the landscape images cover, in metres. */
const SIZE = 680;
const RES = 1024;

/** One landscape: where its images lie in the world. */
interface Region { key: 'valley' | 'isle'; files: string; x: number; z: number; minX: number; minZ: number; icy: boolean }
const region = (key: Region['key'], files: string, x: number, z: number, icy: boolean): Region => ({ key, files, x, z, minX: x - SIZE / 2, minZ: z - SIZE / 2, icy });
const REGIONS = { valley: region('valley', 'hd-land', 22, -58, false), isle: region('isle', 'hd-isle', 0, 410, true) };
export type LandName = keyof typeof REGIONS;
/** Where the first range ends and the far one begins (metres from the centre). */
const FAR_RING = 205;
const SECTORS = 12;
const SUN_RES = 512;

/** Share of the trees each picture level draws. */
const TREE_SHARE: Record<QualityLevel, number> = { ultra: 1, high: 0.7, medium: 0.45, low: 0.25 };

interface LandData {
  height: Float32Array;
  normal: THREE.DataTexture;
  mask: THREE.DataTexture;
  heightTex: THREE.DataTexture;
  forest: Uint8Array;
  away: Uint8Array;
  treeCol: THREE.Texture;
  treeNrm: THREE.Texture;
}
const lands: Partial<Record<LandName, LandData>> = {};
const loading: Partial<Record<LandName, Promise<void>>> = {};
let treePictures: Promise<[THREE.Texture, THREE.Texture]> | null = null;

async function bitmap(name: string): Promise<ImageBitmap> {
  const hit = Object.entries(urls).find(([p]) => p.endsWith(`/${name}.webp`));
  if (!hit) throw new Error(`Missing ${name}`);
  const res = await fetchAgain(hit[1]);
  if (!res.ok) throw new Error(`Could not load ${name}`);
  return createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

function pixels(bmp: ImageBitmap): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
}

/** Three-tap box blur along both axes, `reach` cells each way. */
function boxBlur(src: Float32Array, n: number, reach: number): Float32Array {
  const pass = (from: Float32Array, step: number, line: number): Float32Array => {
    const out = new Float32Array(n * n);
    const w = 1 / (reach * 2 + 1);
    for (let l = 0; l < n; l++) {
      const o = l * line;
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += from[o + Math.min(n - 1, Math.max(0, k)) * step];
      for (let i = 0; i < n; i++) {
        out[o + i * step] = sum * w;
        sum += from[o + Math.min(n - 1, i + reach + 1) * step] - from[o + Math.max(0, i - reach) * step];
      }
    }
    return out;
  };
  return pass(pass(src, 1, n), n, 1);
}

function dataTexture(data: Uint8Array<ArrayBuffer>, mipmaps: boolean): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, RES, RES, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  tex.generateMipmaps = mipmaps;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return letGoOnceSent(tex);
}

function treeTexture(bmp: ImageBitmap, srgb: boolean): THREE.Texture {
  const tex = new THREE.Texture(bmp);
  tex.flipY = false; // an ImageBitmap is never flipped on upload: the shader reads it top-down
  tex.premultiplyAlpha = false;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return letGoOnceSent(tex);
}

/** Loads a landscape (computers with the realistic picture only). Never rejects. */
export function loadBackdrop(name: LandName = 'valley'): Promise<void> {
  if (!REALISTIC || Object.keys(urls).length === 0) return Promise.resolve();
  return (loading[name] ??= (async () => {
    treePictures ??= Promise.all([bitmap('hd-trees-col').then((b) => treeTexture(b, true)), bitmap('hd-trees-nrm').then((b) => treeTexture(b, false))]);
    const [heightPx, maskPx, [treeCol, treeNrm]] = await Promise.all([
      bitmap(`${REGIONS[name].files}-height`).then(pixels),
      bitmap(`${REGIONS[name].files}-mask`).then(pixels),
      treePictures,
    ]);
    const count = RES * RES;
    if (heightPx.length !== count * 4 || maskPx.length !== count * 4) throw new Error('Unexpected landscape size');
    const height = new Float32Array(count);
    const forest = new Uint8Array(count);
    const away = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      height[i] = ((heightPx[i * 4] * 256 + heightPx[i * 4 + 1]) / 65535) * 132 - 4;
      away[i] = heightPx[i * 4 + 2];
      forest[i] = maskPx[i * 4 + 1];
    }
    // slope, openness and hollows, read per pixel by the ground shader
    const broad = boxBlur(boxBlur(height, RES, 4), RES, 4);
    const nrm = new Uint8Array(count * 4);
    const cell = SIZE / RES;
    for (let z = 0; z < RES; z++) {
      const up = Math.max(0, z - 1) * RES;
      const down = Math.min(RES - 1, z + 1) * RES;
      for (let x = 0; x < RES; x++) {
        const i = z * RES + x;
        const gx = (height[z * RES + Math.max(0, x - 1)] - height[z * RES + Math.min(RES - 1, x + 1)]) / (2 * cell);
        const gz = (height[up + x] - height[down + x]) / (2 * cell);
        const len = 1 / Math.sqrt(gx * gx + gz * gz + 1);
        nrm[i * 4] = Math.round((gx * len * 0.5 + 0.5) * 255);
        nrm[i * 4 + 1] = Math.round((gz * len * 0.5 + 0.5) * 255);
        nrm[i * 4 + 2] = maskPx[i * 4];
        nrm[i * 4 + 3] = Math.min(255, Math.max(0, Math.round(127.5 + (height[i] - broad[i]) * 26)));
      }
    }
    const msk = new Uint8Array(count * 4);
    for (let i = 0; i < count; i++) {
      msk[i * 4] = forest[i];
      msk[i * 4 + 1] = maskPx[i * 4 + 2];
      msk[i * 4 + 2] = away[i];
      msk[i * 4 + 3] = 255;
    }
    // half-size heights for the pass that works out which slopes the sun reaches
    const half = RES / 2;
    const coarse = new Uint16Array(half * half);
    for (let z = 0; z < half; z++) {
      for (let x = 0; x < half; x++) {
        const i = z * 2 * RES + x * 2;
        coarse[z * half + x] = THREE.DataUtils.toHalfFloat((height[i] + height[i + 1] + height[i + RES] + height[i + RES + 1]) / 4);
      }
    }
    const heightTex = new THREE.DataTexture(coarse, half, half, THREE.RedFormat, THREE.HalfFloatType);
    heightTex.magFilter = THREE.LinearFilter;
    heightTex.minFilter = THREE.LinearFilter;
    heightTex.needsUpdate = true;
    lands[name] = {
      height, forest, away, heightTex,
      normal: dataTexture(nrm, true),
      mask: dataTexture(msk, true),
      treeCol,
      treeNrm,
    };
    installAirFog();
  })().catch((err) => {
    console.warn('The mountain landscape could not load; keeping the painted backdrop.', err);
  }));
}

/** True when the landscape and the surface photos it wears are both there. */
export function backdropReady(name: LandName = 'valley'): boolean {
  return !!lands[name] && getSurfaceTextures().colour.value !== null;
}

// ---------------------------------------------------------------------------------------------
// Air between the eye and the hills
// ---------------------------------------------------------------------------------------------

/**
 * How much of a far surface is lost in the air: clear close by, then deeper and deeper, never a hard
 * wall. `far` is the weather's fog distance (155 m in clear air, about 90 m in a downpour).
 */
export const AIR_FOG_GLSL = /* glsl */ `
float airFog(float dist, float far) {
  float k = 0.0026 * pow(155.0 / max(far, 1.0), 2.0);
  return 1.0 - exp(-pow(max(dist, 0.0) * k, 1.5));
}
`;

let airFogInstalled = false;
/**
 * The whole world shares that air, or near trees would be paler than the mountains behind them. A
 * negative fog distance on the scene asks for it; Frostveil Isle keeps the plain fog wall, which hides
 * the edge of its sea.
 */
function installAirFog(): void {
  if (airFogInstalled) return;
  airFogInstalled = true;
  THREE.ShaderChunk.fog_pars_fragment = `${THREE.ShaderChunk.fog_pars_fragment}\n#if defined( USE_FOG ) && ! defined( FOG_EXP2 )\n${AIR_FOG_GLSL}\n#endif\n`;
  THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace(
    'float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );',
    'float fogFactor = fogNear < 0.0 ? airFog( vFogDepth, fogFar ) : smoothstep( fogNear, fogFar, vFogDepth );'
  );
}

// ---------------------------------------------------------------------------------------------
// Shared shader pieces
// ---------------------------------------------------------------------------------------------

/** For vertex and fragment shaders: sunlight on the landscape. */
const landCommon = (r: Region): string => /* glsl */ `
${r.icy ? '#define LAND_ICE' : ''}
uniform sampler2D tLandSun;
uniform float uLandTime;
uniform float uLandCloud;
${CHANCE_GLSL}
#define ldNoise chanceNoise
vec2 landUv(vec2 p) { return (p - vec2(${r.minX.toFixed(1)}, ${r.minZ.toFixed(1)})) / ${SIZE.toFixed(1)}; }
// sunlight left after the ridges between here and the sun, and the clouds drifting over
float landSun(vec2 p) {
  float s = texture2D(tLandSun, landUv(p)).r;
  float c = ldNoise(p * 0.017 + vec2(uLandTime * 0.013, uLandTime * 0.008)) * 0.7
          + ldNoise(p * 0.041 + vec2(uLandTime * 0.02, -uLandTime * 0.006)) * 0.3;
  return s * (1.0 - smoothstep(0.46, 0.68, c) * uLandCloud);
}
// Cloud Summit and its drifts lie in snow: the hills right behind it wear some too
float landCold(vec2 p) { vec2 d = p - vec2(84.0, -172.0); return exp(-dot(d, d) / 4200.0); }
`;

const LAND_AIR = /* glsl */ `
uniform vec3 uLandAir;
uniform vec3 uLandSunDir;
uniform vec3 uLandGlow;
uniform float uLandWet;
vec3 landAir(vec3 col, vec3 wp, vec3 air, float far) {
  vec3 ray = wp - cameraPosition;
  float d = length(ray);
  // the air thins with height, so summits stand clearer than their feet
  float f = airFog(d * mix(1.0, 0.74, smoothstep(12.0, 85.0, wp.y)), far);
  float toSun = pow(max(dot(ray / max(d, 0.001), uLandSunDir), 0.0), 5.0);
  // scattered skylight: far shade turns blue before it turns pale
  return mix(col, air * uLandAir + uLandGlow * toSun, f);
}
`;

/** Lets the first directional light (the sun or the moon) be shadowed by the landscape. */
const LIGHTS_WITH_LAND_SUN = (): string =>
  THREE.ShaderChunk.lights_fragment_begin.replace('// before the lights', 'sunPast *= landLit;');

const groundFrag = (r: Region): string => /* glsl */ `
varying vec3 vLandPos;
uniform sampler2D tLandNrm;
uniform sampler2D tLandMask;
uniform highp sampler2DArray tLandCol;
uniform highp sampler2DArray tLandRock;
uniform highp sampler2DArray tLandRockN;
uniform vec3 uGrassTint;
vec3 landN = vec3(0.0, 1.0, 0.0);
float landLit = 1.0;
float landAo = 1.0;
float landRough = 0.95;

float ldFbm(vec2 p) { return ldNoise(p) * 0.52 + ldNoise(p * 2.17 + 5.3) * 0.3 + ldNoise(p * 4.6 + 1.7) * 0.18; }

// rock grain at two sizes; Medium and Low keep only the larger one
const float RK = 5.0;
float rockTone(vec2 q) {
  float t = texture(tLandRock, vec3(q / 34.0 + 0.31, RK)).r;
  #ifdef LAND_FULL
    t = t * 0.45 + texture(tLandRock, vec3(q / 9.0, RK)).r * 0.55;
  #endif
  return t;
}
vec2 rockTilt(vec2 q) {
  vec2 t = (texture(tLandRockN, vec3(q / 34.0 + 0.31, RK)).rg - 0.5) * 1.3;
  #ifdef LAND_FULL
    t += texture(tLandRockN, vec3(q / 9.0, RK)).rg - 0.5;
  #endif
  return t;
}

void landSurface(inout vec3 albedo) {
  vec3 p = vLandPos;
  vec2 uv = landUv(p.xz);
  vec4 nt = texture2D(tLandNrm, uv);
  vec4 mk = texture2D(tLandMask, uv);
  vec3 N;
  N.xz = nt.xy * 2.0 - 1.0;
  N.y = sqrt(max(0.03, 1.0 - dot(N.xz, N.xz)));
  N = normalize(N);
  float camD = length(p - cameraPosition);
  float broad = ldFbm(p.xz * 0.045);
  float mid = ldFbm(p.xz * 0.21 + 9.1);
  float hollow = nt.a * 2.0 - 1.0;          // below 0 in gullies, above 0 on ribs and ridges
  float far = smoothstep(${(FAR_RING - 15).toFixed(1)}, ${(FAR_RING + 35).toFixed(1)}, length(p.xz - vec2(${r.x.toFixed(1)}, ${r.z.toFixed(1)})));

  // ---- rock: photo grain wrapped round the slope at two sizes, tilted beds, stains down the gullies
  vec3 w = pow(abs(N), vec3(4.0)); w /= (w.x + w.y + w.z);
  float lum = 0.0; vec3 tN = vec3(0.0);
  // meadows and shores show no rock; the lake's mirror image (its camera is under water) is too blurred for grain
  bool gentle = N.y > 0.93 || cameraPosition.y < 0.0;
  if (gentle) lum = 0.5;
  if (!gentle && w.x > 0.04) {
    lum += rockTone(p.zy) * w.x;
    vec2 t = rockTilt(p.zy);
    tN += vec3(0.0, t.y, t.x) * w.x;
  }
  if (!gentle && w.y > 0.04) {
    lum += rockTone(p.xz) * w.y;
    vec2 t = rockTilt(p.xz);
    tN += vec3(t.x, 0.0, t.y) * w.y;
  }
  if (!gentle && w.z > 0.04) {
    lum += rockTone(p.xy) * w.z;
    vec2 t = rockTilt(p.xy);
    tN += vec3(t.x, t.y, 0.0) * w.z;
  }
  if (!gentle) lum = clamp(lum / (step(0.04, w.x) * w.x + step(0.04, w.y) * w.y + step(0.04, w.z) * w.z), 0.0, 1.0);
  lum = clamp(0.5 + (lum - 0.5) * 2.3, 0.0, 1.0);
  // beds show only here and there and wander in thickness; upright joints break the faces into blocks
  float beds = p.y * 0.5 + p.x * 0.05 - p.z * 0.035 + broad * 5.0 + mid * 1.1;
  float bed = ldNoise(vec2(beds, 3.7)) * 0.55 + ldNoise(vec2(beds * 3.3, p.x * 0.05 + p.z * 0.04)) * 0.45;
  bed = mix(0.5, bed, 0.2 + 0.55 * smoothstep(0.35, 0.7, ldNoise(p.xz * 0.09 + p.y * 0.06 + 31.0)));
  vec3 rock = mix(vec3(0.125, 0.118, 0.115), vec3(0.285, 0.250, 0.208), smoothstep(0.2, 0.8, broad * 0.45 + bed * 0.35 + mid * 0.2));
  if (!gentle) {
    float along = w.x > w.z ? p.z : p.x;
    float joint = abs(ldNoise(vec2(along * 0.42 + beds * 0.35, p.y * 0.16)) - 0.5);
    float chip = abs(ldNoise(vec2(along * 1.15 + mid * 2.0, p.y * 0.95)) - 0.5);
    rock *= mix(0.58, 1.0, smoothstep(0.0, 0.10, joint)) * mix(0.78, 1.06, smoothstep(0.0, 0.16, chip));
  }
  rock *= 0.84 + 0.32 * bed;
  rock *= mix(0.42, 1.6, lum);
  rock *= 1.0 + hollow * 0.42;
  rock = mix(rock, rock * vec3(0.72, 0.78, 0.66), smoothstep(0.35, 0.75, mid) * smoothstep(48.0, 14.0, p.y) * 0.7); // lichen, low down

#ifdef LAND_ICE
  // ---- the frozen north: cold dark rock, wind-packed snow on everything that can hold it, blue glaciers
  float forest = smoothstep(0.12, 0.6, mk.r);
  rock = mix(rock, dot(rock, vec3(0.3, 0.6, 0.1)) * vec3(0.88, 0.95, 1.08), 0.72) * 0.92;
  float slope = N.y + (mid - 0.5) * 0.16 + (lum - 0.5) * 0.24 - hollow * 0.10 + (bed - 0.5) * 0.10;
  float rockW = smoothstep(0.66, 0.50, slope);
  float fine = ldFbm(p.xz * 1.1 + 3.0);
  vec3 snowC = vec3(0.66, 0.705, 0.765) * (0.93 + 0.10 * broad + 0.05 * fine);
  snowC *= mix(vec3(1.0), vec3(0.78, 0.89, 1.0), smoothstep(0.05, -0.55, hollow) * 0.7);
  albedo = mix(snowC, rock, rockW);
  albedo = mix(albedo, snowC * vec3(0.60, 0.68, 0.74), forest * 0.6 * (1.0 - rockW));
  // glacier: snow lies on its back, clear old ice shows in the crevasses and on the front above the sea
  float ice = smoothstep(0.35, 0.6, mk.g);
  float bare = ice * smoothstep(0.90, 0.66, N.y + hollow * 0.12 + (fine - 0.5) * 0.14);
  float layer = ldNoise(vec2(p.y * 1.3 + broad * 4.0 + mid * 1.4, 7.7)) * 0.6 + ldNoise(vec2(p.y * 4.7 + mid * 3.0, 2.1)) * 0.4;
  vec3 iceC = mix(vec3(0.09, 0.32, 0.50), vec3(0.46, 0.68, 0.79), smoothstep(0.25, 0.8, layer * 0.6 + fine * 0.4));
  iceC = mix(iceC, vec3(0.24, 0.27, 0.29), smoothstep(0.70, 0.78, layer) * 0.45); // bands of dust from old summers
  iceC *= mix(0.62, 1.12, lum);
  albedo = mix(albedo, iceC, bare);
  rockW *= 1.0 - ice;
  float detail = mix(0.10, 1.9, max(rockW, bare * 0.45));
  landN = normalize(N + tN * detail);
  landRough = mix(mix(0.80, 0.93, rockW), 0.28, bare);
  landAo = clamp(pow(nt.b, 0.8) * 1.15, 0.0, 1.0) * mix(1.0, 0.7, forest * (1.0 - rockW));
  landLit = landSun(p.xz) * mix(1.0, 0.72, forest * (1.0 - rockW));
#else
  // ---- soil and plants: meadow, dry alpine turf, forest floor, loose stones under the cliffs
  vec2 g = vec2(p.x, -p.z);
  vec3 photo = mix(texture(tLandCol, vec3(g / 3.1, 0.0)).rgb, texture(tLandCol, vec3(g / 11.0 + 0.4, 0.0)).rgb, 0.45);
  vec3 grass = photo * uGrassTint * (0.72 + 0.56 * broad);
  float gl = dot(grass, vec3(0.3, 0.6, 0.1));
  vec3 turf = vec3(1.32, 1.12, 0.5) * gl * (0.8 + 0.4 * mid);
  grass = mix(grass, turf, smoothstep(8.0, 34.0, p.y + (mid - 0.5) * 16.0) * 0.85);
  float crowns = ldNoise(p.xz * 1.7) * ldNoise(p.xz * 0.83 + 4.0);
  vec3 floorCol = vec3(0.022, 0.036, 0.013) * (0.6 + 2.6 * crowns);
  float forest = smoothstep(0.12, 0.6, mk.r);
  vec3 ground = mix(grass, floorCol, forest * 0.9);
  float slope = N.y + (mid - 0.5) * 0.2 + (lum - 0.5) * 0.12 - hollow * 0.06;
  float scree = smoothstep(0.86, 0.74, slope) * smoothstep(0.10, -0.25, hollow) * smoothstep(10.0, 30.0, p.y) * (1.0 - forest);
  ground = mix(ground, mix(vec3(0.17, 0.155, 0.135), rock, 0.4) * (0.7 + 0.6 * lum), scree * 0.8);
  float rockW = smoothstep(0.70 - forest * 0.12, 0.61 - forest * 0.12, slope);
  albedo = mix(ground, rock, rockW);

  // ---- snow: settles on ledges and in gullies near the tops, slides off the walls
  float cold = landCold(p.xz);
  float line = mix(45.0, 50.0, far) - 48.0 * cold;
  float snow = smoothstep(line - 6.0, line + 8.0, p.y + (broad - 0.5) * 22.0 + (mid - 0.5) * 9.0 - hollow * 2.0)
             * smoothstep(mix(0.45, 0.38, far), mix(0.60, 0.54, far), N.y + (lum - 0.5) * 0.16 + (mid - 0.5) * 0.12);
  albedo = mix(albedo, vec3(0.74, 0.77, 0.82), snow);

  // ---- the relief the mesh is too coarse to carry
  float detail = mix(0.16, 1.9, max(rockW, scree * 0.7)) * (1.0 - snow * 0.7);
  landN = normalize(N + tN * detail);
  landRough = mix(0.96, 0.62, snow * 0.6);
  albedo *= mix(1.0, 0.66, uLandWet * (1.0 - snow));
  landAo = clamp(pow(nt.b, 0.8) * 1.15, 0.0, 1.0) * mix(1.0, 0.62, forest * (1.0 - rockW));
  landLit = landSun(p.xz) * mix(1.0, 0.6, forest * (1.0 - rockW));
#endif
}
`;

const TREE_VERT = /* glsl */ `
attribute vec3 aTree;     // foot of the tree
attribute vec4 aLook;     // height, picture (0..3), tint, mirrored
varying vec2 vTreeUv;
varying vec3 vTreePos;
varying vec3 vTreeRight;
varying vec3 vTreeFace;
varying vec4 vTreeTone;   // sunlight at its foot, tint, height above the snow line, up the trunk
`;

const TREE_FRAG = /* glsl */ `
varying vec2 vTreeUv;
varying vec3 vTreePos;
varying vec3 vTreeRight;
varying vec3 vTreeFace;
varying vec4 vTreeTone;
uniform sampler2D tTreeNrm;
float landLit = 1.0;
float landAo = 1.0;
vec3 landN = vec3(0.0, 1.0, 0.0);
`;

interface SharedUniforms {
  tLandSun: { value: THREE.Texture | null };
  uLandTime: { value: number };
  uLandCloud: { value: number };
  uLandSunDir: { value: THREE.Vector3 };
  uLandGlow: { value: THREE.Color };
  uLandAir: { value: THREE.Color };
  uLandWet: { value: number };
}

const NORMAL_FROM_LAND = 'normal = normalize((viewMatrix * vec4(landN, 0.0)).xyz);\nnonPerturbedNormal = normal;';
const LAND_AO = '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= landAo;\nreflectedLight.indirectSpecular *= landAo;';
const LAND_FOG = '#ifdef USE_FOG\n gl_FragColor.rgb = landAir(gl_FragColor.rgb, LAND_AT, fogColor, fogFar);\n#endif';

function groundMaterial(shared: SharedUniforms, data: LandData, r: Region): THREE.MeshStandardMaterial {
  const photos = getSurfaceTextures();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, {
      tLandNrm: { value: data.normal },
      tLandMask: { value: data.mask },
      tLandCol: photos.colour,
      tLandRock: photos.kitTone,
      tLandRockN: photos.kitNormal,
      uGrassTint: { value: new THREE.Color(0.78, 1.0, 0.5) },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLandPos;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLandPos = transformed;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>\n${landCommon(r)}\n${LAND_AIR}\n${groundFrag(r)}`)
      .replace('#include <map_fragment>', 'landSurface(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = landRough;')
      .replace('#include <normal_fragment_maps>', NORMAL_FROM_LAND)
      .replace('#include <lights_fragment_begin>', LIGHTS_WITH_LAND_SUN())
      .replace('#include <aomap_fragment>', LAND_AO)
      .replace('#include <fog_fragment>', LAND_FOG.replace('LAND_AT', 'vLandPos'));
  };
  mat.customProgramCacheKey = () => `backdrop-ground-${r.key}`;
  return mat;
}

function treeMaterial(shared: SharedUniforms, data: LandData, r: Region): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, map: data.treeCol, alphaTest: 0.42 });
  mat.alphaToCoverage = true; // soft needle edges out of the picture's own edge smoothing
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, { tTreeNrm: { value: data.treeNrm } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${landCommon(r)}\n${TREE_VERT}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', /* glsl */ `
        vec2 away = cameraPosition.xz - aTree.xz;
        vTreeFace = normalize(vec3(away.x, 0.0, away.y));
        vTreeRight = vec3(vTreeFace.z, 0.0, -vTreeFace.x);
        // one picture is 1 wide and 2 high; its tree fills 1.93 of that
        float tall = aLook.x / (aLook.y > 2.5 ? 1.6 : 1.93);
        vec3 transformed = aTree + vTreeRight * position.x * tall + vec3(0.0, position.y * 2.0 * tall - 0.03 * aLook.x, 0.0);
        vTreePos = transformed;
        float side = aLook.w > 0.5 ? 0.5 - position.x : 0.5 + position.x;
        vTreeRight *= aLook.w > 0.5 ? -1.0 : 1.0;
        vTreeUv = vec2((aLook.y + 0.004 + 0.992 * side) * 0.25, 1.0 - (0.002 + 0.996 * position.y));
        vTreeTone = vec4(landSun(aTree.xz), aLook.z, aTree.y, position.y);
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>\n${landCommon(r)}\n${LAND_AIR}\n${TREE_FRAG}`)
      .replace('#include <map_fragment>', /* glsl */ `
        {
          vec4 t = texture2D(map, vTreeUv);
          // small copies of the picture lose their thin branches: give the coverage back
          vec2 px = fwidth(vTreeUv) * vec2(1024.0, 512.0);
          float lod = max(0.0, log2(max(px.x, px.y)));
          diffuseColor.a = t.a * (1.0 + lod * 0.28);
          vec3 n = texture2D(tTreeNrm, vTreeUv).rgb;
          vec2 nxy = n.xy * 2.0 - 1.0;
          landN = normalize(vTreeRight * nxy.x + vec3(0.0, nxy.y + 0.12, 0.0) + vTreeFace * sqrt(max(0.05, 1.0 - dot(nxy, nxy))));
          vec3 c = t.rgb * mix(vec3(0.70, 0.80, 0.66), vec3(1.22, 1.12, 0.86), vTreeTone.y);
          float snow = smoothstep(36.0, 52.0, vTreeTone.z + (vTreeTone.y - 0.5) * 8.0 + 46.0 * landCold(vTreePos.xz)) * smoothstep(0.15, 0.7, landN.y);
          #ifdef LAND_ICE
            // boughs bent under snow: white above, dark needles in the hollows between
            snow = smoothstep(-0.25, 0.45, landN.y + (n.z - 0.55) * 0.9 + (vTreeTone.y - 0.5) * 0.3);
            c *= vec3(0.62, 0.74, 0.80);
          #endif
          diffuseColor.rgb = mix(c, vec3(0.66, 0.705, 0.765), snow * 0.85) * mix(1.0, 0.72, uLandWet);
          // neighbours shade the lower branches
          float up = vTreeTone.w;
          landAo = n.z * mix(0.42, 1.0, smoothstep(0.0, 0.75, up));
          landLit = vTreeTone.x * mix(0.35, 1.0, smoothstep(0.05, 0.6, up)) * mix(0.5, 1.0, n.z);
        }`)
      .replace('#include <normal_fragment_maps>', NORMAL_FROM_LAND)
      .replace('#include <lights_fragment_begin>', LIGHTS_WITH_LAND_SUN())
      .replace('#include <aomap_fragment>', LAND_AO)
      .replace('#include <fog_fragment>', LAND_FOG.replace('LAND_AT', 'vTreePos'));
  };
  mat.customProgramCacheKey = () => `backdrop-trees-${r.key}`;
  return mat;
}

// ---------------------------------------------------------------------------------------------
// Landscape mesh: a triangle mesh that is fine where the relief needs it and coarse elsewhere
// ---------------------------------------------------------------------------------------------

const GRID = RES + 1;

/** Heights at the corners of the image's cells. */
function cornerHeights(height: Float32Array): Float32Array {
  const out = new Float32Array(GRID * GRID);
  for (let z = 0; z < GRID; z++) {
    const z0 = Math.max(0, z - 1) * RES;
    const z1 = Math.min(RES - 1, z) * RES;
    for (let x = 0; x < GRID; x++) {
      const x0 = Math.max(0, x - 1);
      const x1 = Math.min(RES - 1, x);
      out[z * GRID + x] = (height[z0 + x0] + height[z0 + x1] + height[z1 + x0] + height[z1 + x1]) / 4;
    }
  }
  return out;
}

const sectorOf = (r: Region, x: number, z: number): number => {
  const a = Math.atan2(z - r.z, x - r.x) / (Math.PI * 2) + 0.5;
  return (Math.min(SECTORS - 1, Math.floor(a * SECTORS)) % SECTORS) + (Math.hypot(x - r.x, z - r.z) > FAR_RING ? SECTORS : 0);
};

/**
 * Right-triangle mesh (after Evans et al., as in Mapbox's Martini): every split point knows the error
 * of leaving it out, children pass theirs up, so neighbours always agree and no cracks appear.
 */
function buildLandGeometries(height: Float32Array, land: Region): THREE.BufferGeometry[] {
  const h = cornerHeights(height);
  const errors = new Float32Array(GRID * GRID);
  const cell = SIZE / RES;
  // allowed error grows with distance: 12 cm at the foot of the hills, about 70 cm on the far range
  const strict = (mx: number, mz: number): number => {
    const r = Math.hypot(land.minX + mx * cell - land.x, land.minZ + mz * cell - land.z);
    return 1 / (0.12 + Math.max(0, r - 70) * 0.0022);
  };
  // finest triangles first, so both sides of every edge have reported before a larger one is judged
  const triangles = RES * RES * 2 - 2;
  const parents = triangles - RES * RES;
  for (let i = triangles - 1; i >= 0; i--) {
    let id = i + 2;
    let ax = 0, ay = 0, bx = 0, by = 0, cx = 0, cy = 0;
    if (id & 1) bx = by = cx = RES;
    else ax = ay = cy = RES;
    while ((id >>= 1) > 1) {
      const mx = (ax + bx) >> 1;
      const my = (ay + by) >> 1;
      if (id & 1) {
        bx = ax; by = ay; ax = cx; ay = cy;
      } else {
        ax = bx; ay = by; bx = cx; by = cy;
      }
      cx = mx; cy = my;
    }
    const mx = (ax + bx) >> 1;
    const my = (ay + by) >> 1;
    const m = my * GRID + mx;
    let e = Math.max(errors[m], Math.abs((h[ay * GRID + ax] + h[by * GRID + bx]) / 2 - h[m]) * strict(mx, my));
    if (i < parents) {
      e = Math.max(e, errors[((ay + cy) >> 1) * GRID + ((ax + cx) >> 1)], errors[((by + cy) >> 1) * GRID + ((bx + cx) >> 1)]);
    }
    errors[m] = e;
  }
  const vertexOf = new Int32Array(GRID * GRID).fill(-1);
  const verts: number[] = [];
  const buckets: number[][] = Array.from({ length: SECTORS * 2 }, () => []);
  const vertex = (x: number, y: number): number => {
    const i = y * GRID + x;
    if (vertexOf[i] < 0) {
      vertexOf[i] = verts.length / 3;
      verts.push(land.minX + x * cell, h[i], land.minZ + y * cell);
    }
    return vertexOf[i];
  };
  const HIDDEN = -0.6; // wholly under the meadow or the lake bed
  const emit = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): void => {
    const mx = (ax + bx) >> 1;
    const my = (ay + by) >> 1;
    if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && errors[my * GRID + mx] > 1) {
      emit(cx, cy, ax, ay, mx, my);
      emit(bx, by, cx, cy, mx, my);
      return;
    }
    if (h[ay * GRID + ax] < HIDDEN && h[by * GRID + bx] < HIDDEN && h[cy * GRID + cx] < HIDDEN) return;
    const x = land.minX + ((ax + bx + cx) / 3) * cell;
    const z = land.minZ + ((ay + by + cy) / 3) * cell;
    buckets[sectorOf(land, x, z)].push(vertex(ax, ay), vertex(bx, by), vertex(cx, cy));
  };
  emit(0, 0, RES, RES, RES, 0);
  emit(RES, RES, 0, 0, 0, RES);

  const position = new THREE.BufferAttribute(new Float32Array(verts), 3);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  return buckets.filter((b) => b.length > 0).map((b) => {
    // each triangle must face up whichever way the split ran
    const geo = new THREE.BufferGeometry();
    for (let i = 0; i < b.length; i += 3) {
      const [a, c, d] = [b[i] * 3, b[i + 1] * 3, b[i + 2] * 3];
      const up = (verts[c + 2] - verts[a + 2]) * (verts[d] - verts[a]) - (verts[c] - verts[a]) * (verts[d + 2] - verts[a + 2]);
      if (up < 0) [b[i + 1], b[i + 2]] = [b[i + 2], b[i + 1]];
    }
    geo.setAttribute('position', position);
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(b), 1));
    box.makeEmpty();
    for (const i of b) box.expandByPoint(v.fromArray(verts, i * 3));
    geo.boundingBox = box.clone();
    geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    return geo;
  });
}

// ---------------------------------------------------------------------------------------------
// Forests
// ---------------------------------------------------------------------------------------------

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Trees by sector, each list in random order so any leading share of it is an even thinning. */
function plantTrees(data: LandData, land: Region): { geometry: THREE.InstancedBufferGeometry; count: number }[] {
  const rnd = seeded(20261223);
  const lists: number[][] = Array.from({ length: SECTORS * 2 }, () => []);
  const STEP = 1.3;
  const n = Math.floor(SIZE / STEP);
  for (let gz = 0; gz < n; gz++) {
    for (let gx = 0; gx < n; gx++) {
      const x = land.minX + (gx + rnd()) * STEP;
      const z = land.minZ + (gz + rnd()) * STEP;
      const pick = rnd();
      const size = rnd();
      const kind = rnd();
      const tint = rnd();
      const flip = rnd();
      const fx = ((x - land.minX) / SIZE) * RES - 0.5;
      const fz = ((z - land.minZ) / SIZE) * RES - 0.5;
      const ix = Math.floor(fx);
      const iz = Math.floor(fz);
      if (ix < 1 || iz < 1 || ix > RES - 3 || iz > RES - 3) continue;
      const i = iz * RES + ix;
      const wood = data.forest[i] / 255;
      if (wood < 0.08) continue;
      const u = fx - ix;
      const v = fz - iz;
      const y = (data.height[i] * (1 - u) + data.height[i + 1] * u) * (1 - v) + (data.height[i + RES] * (1 - u) + data.height[i + RES + 1] * u) * v;
      if (y < 0.12) continue;
      // full-grown near the valley, smaller with distance and height, which makes the mountains tall
      const reach = Math.min(1, Math.max(0, (data.away[i] - 6) / 80));
      const climb = Math.min(1, Math.max(0, (y - 6) / 34));
      const base = 4.9 - 2.5 * reach - 0.9 * climb;
      const spacing = base * 0.46;
      if (pick > wood * Math.min(1, (STEP * STEP) / (spacing * spacing))) continue;
      const tall = base * (0.68 + 0.6 * size * size + 0.12 * size);
      // broadleaves by the valley floor, spruce and fir above, wind-bent pines near the tree line
      const leafy = land.icy ? 0 : 0.34 * (1 - climb) * (1 - 0.6 * reach);
      const kindIndex = kind < leafy ? 3 : kind < leafy + 0.1 + 0.2 * climb ? 2 : kind < leafy + 0.55 ? 1 : 0;
      lists[sectorOf(land, x, z)].push(x, y, z, tall, kindIndex, tint, flip);
    }
  }
  const quad = new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3);
  const quadIndex = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
  return lists.filter((l) => l.length > 0).map((list) => {
    const count = list.length / 7;
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      for (let k = 0; k < 7; k++) [list[i * 7 + k], list[j * 7 + k]] = [list[j * 7 + k], list[i * 7 + k]];
    }
    const foot = new Float32Array(count * 3);
    const look = new Float32Array(count * 4);
    const box = new THREE.Box3();
    const p = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      foot.set(list.slice(i * 7, i * 7 + 3), i * 3);
      look.set(list.slice(i * 7 + 3, i * 7 + 7), i * 4);
      box.expandByPoint(p.fromArray(foot, i * 3));
    }
    box.max.y += 7;
    box.expandByScalar(3);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', quad);
    geometry.setIndex(quadIndex);
    geometry.setAttribute('aTree', new THREE.InstancedBufferAttribute(foot, 3));
    geometry.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 4));
    geometry.boundingBox = box;
    geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    return { geometry, count };
  });
}

// ---------------------------------------------------------------------------------------------
// Which slopes the sun reaches
// ---------------------------------------------------------------------------------------------

/** The sun creeps on all the time: its light on the slopes is drawn anew a strip a picture, so that no picture has to wait. */
const SUN_STRIPS = 8;

function sunPass(data: LandData): { target: THREE.WebGLRenderTarget; render(renderer: THREE.WebGLRenderer, dir: THREE.Vector3, strip: number | null): void; dispose(): void } {
  const target = new THREE.WebGLRenderTarget(SUN_RES, SUN_RES, { depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  const uniforms = { tH: { value: data.heightTex }, uDir: { value: new THREE.Vector3(0, 1, 0) } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform highp sampler2D tH;
      uniform vec3 uDir;
      void main() {
        float h0 = max(texture2D(tH, vUv).r, 0.0);
        float flatLen = max(length(uDir.xz), 0.02);
        vec2 way = uDir.xz / flatLen;
        float rise = uDir.y / flatLen;
        float lit = 1.0, d = 2.0;
        for (int i = 0; i < 44; i++) {
          vec2 uv = vUv + way * d / ${SIZE.toFixed(1)};
          if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) break;
          float over = h0 + 0.5 + rise * d - texture2D(tH, uv).r;
          // the sun is a disc: far ridges throw softer edges
          lit = min(lit, 0.5 + over / (0.9 + d * 0.05));
          if (lit <= 0.0 || h0 + rise * d > 127.0) break;
          d += 1.3 + d * 0.075;
        }
        lit = clamp(lit, 0.0, 1.0);
        gl_FragColor = vec4(vec3(lit * lit * (3.0 - 2.0 * lit)), 1.0);
      }
    `,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    target,
    render(renderer, dir, strip) {
      uniforms.uDir.value.copy(dir);
      const high = SUN_RES / SUN_STRIPS;
      if (strip === null) target.scissor.set(0, 0, SUN_RES, SUN_RES);
      else target.scissor.set(0, strip * high, SUN_RES, high);
      target.scissorTest = strip !== null;
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(before);
    },
    dispose() {
      target.dispose();
      material.dispose();
      quad.geometry.dispose();
    },
  };
}

// ---------------------------------------------------------------------------------------------

export interface RealisticBackdrop {
  group: THREE.Group;
  /** Colours, haze and sun for the hour and the weather. */
  applyAtmosphere(a: AtmosphereState): void;
  /** Once per frame before drawing: drifting cloud shade, and new mountain shadows when the sun has moved. */
  prepare(renderer: THREE.WebGLRenderer, elapsed: number, wet: number): void;
  setVisible(on: boolean): void;
  dispose(): void;
}

/** Builds a landscape, or returns null when its files are not there. */
export function createRealisticBackdrop(name: LandName = 'valley'): RealisticBackdrop | null {
  const data = lands[name];
  const land = REGIONS[name];
  if (!data || !backdropReady(name)) return null;
  const group = new THREE.Group();
  group.name = 'DistantHorizon';
  const sun = sunPass(data);
  const shared: SharedUniforms = {
    tLandSun: { value: sun.target.texture },
    uLandTime: { value: 0 },
    uLandCloud: { value: 0.4 },
    uLandSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) },
    uLandGlow: { value: new THREE.Color(0, 0, 0) },
    uLandAir: { value: new THREE.Color(0.76, 0.87, 0.98) },
    uLandWet: { value: 0 },
  };
  const groundMat = groundMaterial(shared, data, land);
  const treeMat = treeMaterial(shared, data, land);
  const still = (mesh: THREE.Mesh): void => {
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData.dynamic = true; // already merged: the static batch leaves it alone
    group.add(mesh);
  };
  const ground = buildLandGeometries(data.height, land).map((geo) => {
    const mesh = new THREE.Mesh(geo, groundMat);
    mesh.name = 'BackdropLand';
    mesh.renderOrder = 3; // after everything nearer, so hidden slopes cost nothing
    still(mesh);
    return mesh;
  });
  const woods = plantTrees(data, land);
  for (const w of woods) {
    const mesh = new THREE.Mesh(w.geometry, treeMat);
    mesh.name = 'BackdropTrees';
    mesh.renderOrder = 2;
    mesh.userData.noGrassBake = true; // placed by its own shader: a plain top-down render would misplace it
    still(mesh);
  }
  const thin = (level: QualityLevel): void => {
    for (const w of woods) w.geometry.instanceCount = Math.ceil(w.count * TREE_SHARE[level]);
    const full = level === 'ultra' || level === 'high';
    if (full !== 'LAND_FULL' in groundMat.defines!) {
      if (full) groundMat.defines!.LAND_FULL = '';
      else delete groundMat.defines!.LAND_FULL;
      groundMat.needsUpdate = true;
    }
  };
  thin(getQualityLevel());
  const forgetQuality = onQualityChange((_, level) => thin(level));

  if (import.meta.env.DEV && name === 'valley') {
    (window as unknown as Record<string, unknown>).__pvBackdrop = {
      group, shared,
      triangles: ground.reduce((n, m) => n + (m.geometry.index?.count ?? 0) / 3, 0),
      trees: woods.reduce((n, w) => n + w.count, 0),
    };
  }

  const wanted = new THREE.Vector3(0.4, 0.8, 0.3).normalize();
  const drawn = new THREE.Vector3(0, -1, 0);
  /** Strips still to be drawn for `drawn`. */
  let strips = 0;
  const airLow = new THREE.Color(0.5, 0.6, 1.4);
  const airGrey = new THREE.Color(0.7, 0.71, 0.73);
  return {
    group,
    applyAtmosphere(a) {
      wanted.copy(a.lightDir).normalize();
      shared.uLandSunDir.value.copy(wanted);
      shared.uLandCloud.value = (0.18 + 0.4 * a.daylight) * (1 - a.overcast * 0.8);
      // the tint of the air in front of far slopes: blue by day, violet when the sun is low, grey in cloud
      const low = (1 - THREE.MathUtils.smoothstep(a.sunDir.y, 0.08, 0.42)) * THREE.MathUtils.smoothstep(a.daylight, 0, 0.25);
      shared.uLandAir.value.setRGB(0.76, 0.87, 0.98).lerp(airLow, low).lerp(airGrey, a.overcast);
      shared.uLandGlow.value.copy(a.sunColor).multiplyScalar(a.sunIntensity * 0.055 * (1 - 0.65 * low) * a.daylight * (1 - a.overcast * 0.85));
    },
    prepare(renderer, elapsed, wet) {
      if (!group.visible) return;
      shared.uLandTime.value = elapsed;
      shared.uLandWet.value = wet;
      const same = drawn.dot(wanted);
      if (same < 0.999) {
        drawn.copy(wanted);
        strips = 0;
        sun.render(renderer, drawn, null);
      } else if (strips > 0) {
        sun.render(renderer, drawn, --strips);
      } else if (same < 0.99997) {
        drawn.copy(wanted);
        strips = SUN_STRIPS;
      }
    },
    setVisible(on) {
      group.visible = on;
    },
    dispose() {
      forgetQuality();
      for (const m of ground) m.geometry.dispose();
      for (const w of woods) w.geometry.dispose();
      groundMat.dispose();
      treeMat.dispose();
      sun.dispose();
    },
  };
}

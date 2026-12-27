import { LIES_BELOW } from './drawOrder';
import { fetchAgain } from '../assets/fetchAgain';
import * as THREE from 'three';
import { CHANCE_GLSL } from './chance';
import { REALISTIC } from './quality';
import { GROUND_NOISE, groundCover, MOSS_LIGHT } from './groundCover';
import { letGoOnceSent } from './letGo';

/**
 * Realistic picture (computers only): photo-scanned surfaces (CC0, ambientCG) for the ground,
 * paths, stone, bark and planks, and fine surface detail for the model kit's buildings, rocks and
 * props. Everything is projected in world space (metres), so no model or mesh needs new UVs, and
 * every area keeps its own colours: the photo brings the grain, the light and the roughness.
 *
 * Phones never load or use any of this.
 */

const urls = import.meta.glob('../assets/pbr/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const url = (name: string): string => {
  const hit = Object.entries(urls).find(([p]) => p.endsWith(`/${name}.webp`));
  if (!hit) throw new Error(`Missing surface texture ${name}`);
  return hit[1];
};

/** Full-colour surface layers, in array order. */
const SURFACES = ['meadow', 'forest', 'dirt', 'cobble', 'blocks', 'bark', 'planks'] as const;
export type SurfaceKind = (typeof SURFACES)[number];
/** Second surface mixed into each in natural patches (and how much). */
const PATCHES: Partial<Record<SurfaceKind, [SurfaceKind, number]>> = {
  meadow: ['forest', 0.55], forest: ['dirt', 0.45], dirt: ['cobble', 0.0],
};
/** Metres covered by one repeat of each surface. */
const SURFACE_METRES: Record<SurfaceKind, number> = {
  meadow: 2.4, forest: 2.4, dirt: 2.6, cobble: 2.2, blocks: 3.2, bark: 1.4, planks: 2.2,
};
/** Flat ground gets one top-down projection (with tiling hidden); the rest wraps on all sides. */
const PLANAR: Record<SurfaceKind, boolean> = {
  meadow: true, forest: true, dirt: true, cobble: true, blocks: false, bark: false, planks: false,
};
/** Kit detail layers: wood, stone blocks, plaster, red roof tiles, slate, rock, foliage, dirt. */
const KIT_LAYERS = 8;

const SURF_SIZE = 1024;
const KIT_SIZE = 512;

const surfCol = { value: null as THREE.DataArrayTexture | null };
const surfDat = { value: null as THREE.DataArrayTexture | null };
const kitLum = { value: null as THREE.DataArrayTexture | null };
const kitNrm = { value: null as THREE.DataArrayTexture | null };
/** Average linear colour and roughness of each photo, to keep each area's own colours. */
const surfMean: THREE.Color[] = [];
const surfRoughMean: number[] = [];
/** Strength of the photo detail; Ultra/High share it. */
export const surfaceDetail = { value: 1 };
/** How wet the world is (0 dry .. 1 soaked); rises in rain and dries slowly afterwards. */
export const wetUniform = { value: 0 };
/** Strength of the rain falling right now (ripples in puddles) and a running clock for them. */
export const rainUniform = { value: 0 };
export const rainTimeUniform = { value: 0 };

let loading: Promise<void> | null = null;
let ready = false;

/** True once the surface photos are here: only then do real grass and stones replace the painted ones. */
export function groundPhotosReady(): boolean {
  return REALISTIC && ready;
}

async function decode(name: string, size: number): Promise<Uint8ClampedArray> {
  const res = await fetchAgain(url(name));
  const bmp = await createImageBitmap(await res.blob());
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.drawImage(bmp, 0, 0, size, size);
  bmp.close?.();
  return ctx.getImageData(0, 0, size, size).data;
}

function makeArray(layers: Uint8ClampedArray[], size: number, srgb: boolean): THREE.DataArrayTexture {
  const data = new Uint8Array(size * size * 4 * layers.length);
  layers.forEach((l, i) => data.set(l, i * size * size * 4));
  const tex = new THREE.DataArrayTexture(data, size, size, layers.length);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return letGoOnceSent(tex);
}

/** The loaded photo layers (null until loaded): surfaces with their normals and roughness, kit tone, kit normals. */
export function getSurfaceTextures(): { colour: { value: THREE.DataArrayTexture | null }; detail: { value: THREE.DataArrayTexture | null }; kitTone: { value: THREE.DataArrayTexture | null }; kitNormal: { value: THREE.DataArrayTexture | null } } {
  return { colour: surfCol, detail: surfDat, kitTone: kitLum, kitNormal: kitNrm };
}

const toLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

/** Loads the surface photos (computers only). Safe to call more than once. */
export function loadPbrSurfaces(): Promise<void> {
  if (!REALISTIC) return Promise.resolve();
  loading ??= (async () => {
    const [cols, dats, lums, nrms] = await Promise.all([
      Promise.all(SURFACES.map((k) => decode(`surf-${k}-col`, SURF_SIZE))),
      Promise.all(SURFACES.map((k) => decode(`surf-${k}-dat`, SURF_SIZE))),
      Promise.all(Array.from({ length: KIT_LAYERS }, (_, i) => decode(`kit-${i}-lum`, KIT_SIZE))),
      Promise.all(Array.from({ length: KIT_LAYERS }, (_, i) => decode(`kit-${i}-nrm`, KIT_SIZE))),
    ]);
    cols.forEach((px, i) => {
      let r = 0, g = 0, b = 0, ro = 0, n = 0;
      for (let p = 0; p < px.length; p += 4 * 97) {
        r += toLinear(px[p] / 255); g += toLinear(px[p + 1] / 255); b += toLinear(px[p + 2] / 255);
        ro += dats[i][p + 2] / 255;
        n++;
      }
      surfMean[i] = new THREE.Color(r / n, g / n, b / n);
      surfRoughMean[i] = ro / n;
    });
    surfCol.value = makeArray(cols, SURF_SIZE, true);
    surfDat.value = makeArray(dats, SURF_SIZE, false);
    kitLum.value = makeArray(lums, KIT_SIZE, false);
    kitNrm.value = makeArray(nrms, KIT_SIZE, false);
    ready = true;
  })().catch((err) => {
    console.warn('Realistic surfaces could not load; keeping the painted ones.', err);
  });
  return loading;
}

// ---------------------------------------------------------------------------------------------
// Shader pieces
// ---------------------------------------------------------------------------------------------

const VERT_DECL = /* glsl */ `
varying vec3 vPbrPos;
varying vec3 vPbrNrm;
`;
const VERT_BODY = /* glsl */ `
{
  vec4 pbrWorld = vec4(transformed, 1.0);
  vec3 pbrN = objectNormal;
  #ifdef USE_INSTANCING
    pbrWorld = instanceMatrix * pbrWorld;
    pbrN = mat3(instanceMatrix) * pbrN;
  #endif
  pbrWorld = modelMatrix * pbrWorld;
  vPbrPos = pbrWorld.xyz;
  vPbrNrm = normalize(mat3(modelMatrix) * pbrN);
}
`;

const FRAG_COMMON = /* glsl */ `
varying vec3 vPbrPos;
varying vec3 vPbrNrm;
uniform float uPbrDetail;
vec3 pbrUnpack(vec2 xy) {
  xy = xy * 2.0 - 1.0;
  return vec3(xy, sqrt(max(0.0, 1.0 - dot(xy, xy))));
}
float pbrHash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
${CHANCE_GLSL}
#define pbrNoise chanceNoise
uniform float uWet;
uniform float uRain;
uniform float uRainTime;
// rain drop rings in standing water: returns a tangent-space slope
vec2 pbrRipples(vec2 p, float t) {
  vec2 acc = vec2(0.0);
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    vec2 q = p * (2.4 + fk * 1.7) + fk * 7.13;
    vec2 i = floor(q);
    vec2 f = fract(q) - 0.5;
    float r = pbrHash(i + fk * 3.7);
    float ph = fract(t * (0.9 + r * 0.6) + r);
    vec2 off = (vec2(pbrHash(i + 1.3), pbrHash(i + 8.9)) - 0.5) * 0.5;
    vec2 d = f - off;
    float dist = length(d);
    float radius = ph * 0.45;
    float ring = sin((dist - radius) * 46.0) * (1.0 - ph) * (1.0 - smoothstep(0.0, 0.08, abs(dist - radius)));
    acc += d / max(dist, 1e-3) * ring;
  }
  return acc * 0.35;
}
// wet look: darker, glossier, and on flat ground standing puddles that mirror the sky
float pbrPuddleAmt = 0.0;
float pbrFilm = 0.0; // the thin skin of water on wet stones
void pbrWet(inout vec3 albedo, inout float rough, inout vec3 worldN, vec3 geoN, float porous, float puddles) {
  if (uWet < 0.002) return;
  float up = smoothstep(0.55, 0.95, geoN.y);
  float wet = uWet * mix(0.55, 1.0, up);
  float bright = dot(albedo, vec3(0.3, 0.5, 0.2)); // the gaps between stones are dark, and they fill first
  albedo *= mix(1.0, mix(0.58, 0.29, puddles), wet * porous);
  rough = mix(rough, max(rough * mix(0.42, 0.3, puddles), 0.2), wet);
  pbrFilm = wet * puddles;
  float flatUp = smoothstep(0.93, 0.995, geoN.y) * puddles;
  if (flatUp > 0.0) {
    float pm = pbrNoise(vPbrPos.xz * 0.34 + 11.0) * 0.65 + pbrNoise(vPbrPos.xz * 1.3) * 0.35;
    float lo = 0.69 - 0.08 * uWet;
    float full = flatUp * smoothstep(0.35, 0.9, uWet), level = pm - lo - 0.17 * smoothstep(0.05, 0.42, bright);
    float rim = full * smoothstep(-0.22, 0.0, level);
    float puddle = full * smoothstep(0.0, 0.035, level), deep = smoothstep(0.0, 0.2, level);
    // soaked, darker band around each puddle, then the water itself
    albedo *= 1.0 - 0.3 * rim;
    rough = mix(rough, rough * 0.4, rim);
    pbrPuddleAmt = puddle;
    if (puddle > 0.001) {
      albedo = mix(albedo, albedo * mix(0.7, 0.3, deep), puddle); // the ground still shows through shallow water
      rough = mix(rough, 0.16, puddle); // smoother, and every lamp would burn a white spot into it
      vec2 rip = pbrRipples(vPbrPos.xz, uRainTime) * uRain;
      vec3 still = normalize(vec3(rip.x, 1.0, -rip.y));
      worldN = normalize(mix(worldN, still, puddle));
    }
  }
}

// Golus UDN triplanar normal blend: tangent normals per axis -> one world normal
vec3 pbrTriNormal(vec3 nW, vec3 w, vec3 tX, vec3 tY, vec3 tZ) {
  tX = vec3(tX.xy + nW.zy, abs(nW.x));
  tY = vec3(tY.xy + nW.xz, abs(nW.y));
  tZ = vec3(tZ.xy + nW.xy, abs(nW.z));
  return normalize(tX.zyx * w.x * vec3(sign(nW.x), 1.0, 1.0) + tY.xzy * w.y * vec3(1.0, sign(nW.y), 1.0) + tZ.xyz * w.z * vec3(1.0, 1.0, sign(nW.z)));
}
`;

const SURF_COMMON = /* glsl */ `
uniform highp sampler2DArray uPbrCol;
uniform highp sampler2DArray uPbrDat;
uniform float uPbrLayer;
uniform float uPbrScale;
uniform vec3 uPbrTint;
uniform float uPbrRoughMean;
uniform float uPbrLayer2;
uniform float uPbrMix2;
uniform vec3 uPbrTint2;
uniform vec3 uCanvasMean;
uniform float uPbrPuddles;
`;

/**
 * Planar ground: two samples at different scales and angles, blended by noise, hide the tiling.
 * `skips`: this ground leaves out what is not seen. Windows looks everything up regardless of any question asked,
 * unless a look says by itself how large it is; so here each does.
 */
const surfPlanar = (skips: boolean): string => {
  const look = (tex: string, at: string, layer: string, turn = ''): string =>
    skips ? `textureGrad(${tex}, vec3(${at}, ${layer}), ${turn}uvX, ${turn}uvY)` : `texture(${tex}, vec3(${at}, ${layer}))`;
  return /* glsl */ `
vec3 pbrAlbedo; vec3 pbrWorldN; float pbrRough;
{
  vec2 uv = vec2(vPbrPos.x, -vPbrPos.z) / uPbrScale;
  const mat2 R = mat2(0.8, 0.6, -0.6, 0.8);
  vec2 uv2 = R * uv * 0.61 + vec2(17.3, 5.1);
  float t = smoothstep(0.3, 0.7, pbrNoise(uv * 0.23) * 0.7 + pbrNoise(uv * 0.9) * 0.3);
  vec4 c1 = vec4(0.0), d1 = vec4(0.0), c2 = vec4(0.0), d2 = vec4(0.0);
  ${skips ? 'if (t < 1.0)' : ''} { c1 = ${look('uPbrCol', 'uv', 'uPbrLayer')}; d1 = ${look('uPbrDat', 'uv', 'uPbrLayer')}; }
  ${skips ? 'if (t > 0.0)' : ''} { c2 = ${look('uPbrCol', 'uv2', 'uPbrLayer', '0.61 * R * ')}; d2 = ${look('uPbrDat', 'uv2', 'uPbrLayer', '0.61 * R * ')}; }
  pbrAlbedo = mix(c1.rgb, c2.rgb, t);
  if (uPbrMix2 > 0.0) {
    // natural patches of a second surface (worn earth in the forest, darker turf in the meadow)
    float pm = smoothstep(0.55, 0.8, pbrNoise(vPbrPos.xz * 0.11 + 3.7) * 0.75 + pbrNoise(vPbrPos.xz * 0.5) * 0.25) * uPbrMix2;
    if (pm > 0.001) {
      vec4 c3 = ${look('uPbrCol', 'uv * 0.93 + 0.37', 'uPbrLayer2', '0.93 * ')};
      pbrAlbedo = mix(pbrAlbedo, c3.rgb * uPbrTint2, pm);
    }
  }
  // broad, slow variation so wide fields never look stamped
  pbrAlbedo *= 0.88 + 0.24 * pbrNoise(vPbrPos.xz * 0.045);
  pbrRough = mix(d1.b, d2.b, t);
  vec3 n1 = pbrUnpack(d1.rg);
  vec3 n2 = pbrUnpack(d2.rg);
  n2.xy = transpose(R) * n2.xy;
  vec3 tn = normalize(mix(n1, n2, t));
  tn.xy *= uPbrDetail;
  vec3 N = normalize(vPbrNrm);
  vec3 ref = abs(N.x) > 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  vec3 T = normalize(ref - N * dot(N, ref));
  vec3 B = cross(N, T);
  pbrWorldN = normalize(T * tn.x + B * tn.y + N * tn.z);
}
`;
};

const SURF_TRIPLANAR = /* glsl */ `
vec3 pbrAlbedo; vec3 pbrWorldN; float pbrRough;
{
  vec3 nW = normalize(vPbrNrm);
  vec3 w = pow(abs(nW), vec3(4.0));
  w /= (w.x + w.y + w.z);
  vec3 p = vPbrPos / uPbrScale;
  vec3 tX = vec3(0.0, 0.0, 1.0), tY = tX, tZ = tX;
  pbrAlbedo = vec3(0.0); pbrRough = 0.0;
  if (w.x > 0.02) {
    vec4 c = texture(uPbrCol, vec3(p.zy, uPbrLayer)); vec4 d = texture(uPbrDat, vec3(p.zy, uPbrLayer));
    pbrAlbedo += c.rgb * w.x; pbrRough += d.b * w.x; tX = pbrUnpack(d.rg);
  }
  if (w.y > 0.02) {
    vec4 c = texture(uPbrCol, vec3(p.xz, uPbrLayer)); vec4 d = texture(uPbrDat, vec3(p.xz, uPbrLayer));
    pbrAlbedo += c.rgb * w.y; pbrRough += d.b * w.y; tY = pbrUnpack(d.rg);
  }
  if (w.z > 0.02) {
    vec4 c = texture(uPbrCol, vec3(p.xy, uPbrLayer)); vec4 d = texture(uPbrDat, vec3(p.xy, uPbrLayer));
    pbrAlbedo += c.rgb * w.z; pbrRough += d.b * w.z; tZ = pbrUnpack(d.rg);
  }
  float ws = (w.x > 0.02 ? w.x : 0.0) + (w.y > 0.02 ? w.y : 0.0) + (w.z > 0.02 ? w.z : 0.0);
  pbrAlbedo /= ws; pbrRough /= ws;
  tX.xy *= uPbrDetail; tY.xy *= uPbrDetail; tZ.xy *= uPbrDetail;
  pbrWorldN = pbrTriNormal(nW, w, tX, tY, tZ);
}
`;

const SURF_APPLY_MAP = /* glsl */ `
pbrWet(pbrAlbedo, pbrRough, pbrWorldN, normalize(vPbrNrm), 1.0, uPbrPuddles);
#ifdef GROUND_PLANTS
  // under the blades it is dark; where they are too far away to be drawn the lawn's own photo shows
  {
    float off = distance(vPbrPos, uPlantEye);
    float lawnThere = uPlantReach.x > 0.0 ? 1.0 - smoothstep(uPlantReach.x * 0.35, uPlantReach.x * 0.95, off) : 0.0;
    float tallThere = 1.0 - smoothstep(uPlantReach.y * 0.6, uPlantReach.y, off);
    pbrRough = mix(pbrRough, max(pbrRough, 0.8), plantCover.r * max(lawnThere, tallThere * plantCover.g) * smoothstep(0.0, 0.2, uWet)); // no wet shine down there
    pbrAlbedo *= mix(1.0, 0.5, plantCover.r * lawnThere);
    pbrAlbedo *= mix(1.0, mix(0.62, 0.5, tallThere), plantCover.r * plantCover.g);
  }
#endif
#ifdef USE_MAP
  #ifdef GROUND_PLANTS
    vec4 sampledDiffuseColor = textureGrad(map, vMapUv, mapX, mapY);
  #else
    vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  #endif
  diffuseColor.a *= sampledDiffuseColor.a;
  // painted details far from the painted average (flowers, clover, pebbles) stay on top
  float pbrDev = length(sampledDiffuseColor.rgb - uCanvasMean) / max(length(uCanvasMean), 0.05);
  float pbrKeep = smoothstep(1.1, 1.9, pbrDev);
  #ifdef GROUND_PLANTS
    pbrKeep *= 1.0 - plantCover.r; // real flowers and clover grow here instead of painted ones
  #endif
  vec3 pbrTinted = pbrAlbedo * uPbrTint;
  #ifdef GROUND_PLANTS
    pbrTinted = mix(pbrTinted, dot(pbrTinted, vec3(0.25, 0.65, 0.10)) * vec3(1.05, 1.13, 0.42), 0.55); // the same olive greens as the blades
  #endif
  diffuseColor.rgb *= mix(pbrTinted, sampledDiffuseColor.rgb, pbrKeep);
#else
  diffuseColor.rgb *= pbrAlbedo * uPbrTint;
#endif
`;

/**
 * What grows here. Under the solid middle of a path the ground is painted over completely, so nothing is worked out
 * there. Near the eye only: a point far away covers more than the margin the map leaves (see `solid` in realisticGrass.ts).
 */
const PLANT_COVER = /* glsl */ `
vec2 uvX = dFdx(vec2(vPbrPos.x, -vPbrPos.z)) / uPbrScale, uvY = dFdy(vec2(vPbrPos.x, -vPbrPos.z)) / uPbrScale;
#ifdef USE_MAP
vec2 mapX = dFdx(vMapUv), mapY = dFdy(vMapUv);
#endif
vec2 plantAt = (vPbrPos.xz - uPlantBounds.xy) / uPlantBounds.z;
vec4 plantCover = texture2D(uPlantMap, vec2(plantAt.x, 1.0 - plantAt.y)) * step(0.0, plantAt.x) * step(plantAt.x, 1.0) * step(0.0, plantAt.y) * step(plantAt.y, 1.0);
{
  vec2 wide = fwidth(vPbrPos.xz);
  if (max(wide.x, wide.y) < 0.2 && plantCover.r < 0.004 && min(plantCover.g, min(plantCover.b, plantCover.a)) > 0.996) { gl_FragColor = vec4(0.18, 0.14, 0.09, 1.0); return; }
}
`;

const PLANT_PARS = /* glsl */ `
#define GROUND_PLANTS
uniform sampler2D uPlantMap; uniform vec3 uPlantBounds; uniform vec3 uPlantEye; uniform vec2 uPlantReach;
`;

const TRAIL_COLOUR = /* glsl */ `
#include <color_fragment>
{
  diffuseColor.a = smoothstep(0.42, 0.58, edge);
  diffuseColor.rgb *= mix(vec3(0.60, 0.56, 0.46), vec3(1.0), smoothstep(0.48, 0.92, edge)); // damp, dark soil at the sides
}
`;

/** Beyond its worn border a path is not there: nothing to work out. */
const TRAIL_EDGE = /* glsl */ `
float edge = trailEdge(vColor.a, vPbrPos.xz);
if (edge <= 0.42) discard;
`;

const APPLY_ROUGH_SURF = /* glsl */ `
roughnessFactor = clamp(roughnessFactor * pbrRough / max(uPbrRoughMean, 0.05), 0.04, 1.0);
`;

const APPLY_NORMAL = /* glsl */ `
normal = normalize((viewMatrix * vec4(pbrWorldN, 0.0)).xyz);
#ifdef DOUBLE_SIDED
  normal *= faceDirection;
#endif
`;

function chainCompile(
  mat: THREE.Material,
  key: string,
  patch: (shader: THREE.WebGLProgramParametersWithUniforms) => void
): void {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey;
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    patch(shader);
  };
  mat.customProgramCacheKey = () => `${prevKey.call(mat)}|${key}`;
  mat.needsUpdate = true;
}

function patchVertex(shader: THREE.WebGLProgramParametersWithUniforms): void {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${VERT_DECL}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_BODY}`);
}

/** Turns one painted material into a photo surface of the given kind. */
function upgradeSurface(mat: THREE.MeshStandardMaterial, kind: SurfaceKind, canvasMean: THREE.Color | null): void {
  const layer = SURFACES.indexOf(kind);
  // keep each area's own colour design: pull the photo most of the way toward the painted mean
  const tintFor = (l: number): THREE.Color => {
    const tint = new THREE.Color(1, 1, 1);
    if (!canvasMean || !surfMean[l]) return tint;
    const m = surfMean[l];
    const k = 0.7;
    const ratio = (a: number, b: number) => Math.min(3, Math.max(0.33, a / Math.max(b, 1e-3)));
    return tint.setRGB(
      1 + (ratio(canvasMean.r, m.r) - 1) * k,
      1 + (ratio(canvasMean.g, m.g) - 1) * k,
      1 + (ratio(canvasMean.b, m.b) - 1) * k
    );
  };
  const tint = tintFor(layer);
  const patch = PATCHES[kind];
  const layer2 = patch ? SURFACES.indexOf(patch[0]) : layer;
  // the patch keeps its own photo colour, nudged toward this area's palette
  const tint2 = patch ? tintFor(layer2).lerp(new THREE.Color(1, 1, 1), 0.3) : tint;
  mat.bumpMap = null;
  mat.userData.pbrKind = kind;
  // a path that fades out at its sides: give it a worn, broken edge that the grass grows into
  const trail = kind === 'dirt' && mat.transparent && mat.vertexColors;
  // earth on a slope: wrap the photo round it instead of dropping it from above
  const steep = !!mat.userData.steep;
  const flat = PLANAR[kind] && !steep;
  if (flat) {
    mat.userData[LIES_BELOW] = kind === 'meadow' ? 2 : 1; // the meadow lies under all the others too
    mat.defines = { ...mat.defines, ALWAYS_SEEN: '' }; // the ground never stands in front of a fight (sightline.ts)
  }
  const mossLit = kind === 'forest' || trail;
  const planted = kind === 'meadow' || kind === 'forest';
  // named after what changes the program, not after the photo: bark and planks share one
  chainCompile(mat, `pbr-surf-${flat ? 'flat' : 'round'}${planted ? '-planted' : ''}${mossLit ? '-moss' : ''}${trail ? '-trail' : ''}`, (shader) => {
    shader.uniforms.uPbrCol = surfCol;
    shader.uniforms.uPbrDat = surfDat;
    shader.uniforms.uPbrLayer = { value: layer };
    shader.uniforms.uPbrScale = { value: SURFACE_METRES[kind] };
    shader.uniforms.uPbrTint = { value: tint };
    shader.uniforms.uPbrRoughMean = { value: surfRoughMean[layer] ?? 0.75 };
    shader.uniforms.uPbrLayer2 = { value: layer2 };
    shader.uniforms.uPbrMix2 = { value: patch ? patch[1] : 0 };
    shader.uniforms.uPbrTint2 = { value: tint2 };
    shader.uniforms.uCanvasMean = { value: canvasMean ?? new THREE.Color(0.5, 0.5, 0.5) };
    // puddles collect on paths, plazas and bare ground, not in the grass
    shader.uniforms.uPbrPuddles = { value: kind === 'dirt' || kind === 'cobble' || kind === 'blocks' ? 1 : 0 };
    shader.uniforms.uWet = wetUniform;
    shader.uniforms.uRain = rainUniform;
    shader.uniforms.uRainTime = rainTimeUniform;
    shader.uniforms.uPbrDetail = surfaceDetail;
    Object.assign(shader.uniforms, { uPlantMap: groundCover.map, uPlantBounds: groundCover.bounds, uPlantEye: groundCover.eye, uPlantReach: groundCover.reach, uMossGlow: groundCover.mossGlow });
    const plants = planted ? PLANT_PARS : '';
    if (trail) shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', TRAIL_COLOUR);
    patchVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_COMMON}\n${SURF_COMMON}\n${plants}\n${trail ? GROUND_NOISE : ''}\n${mossLit ? MOSS_LIGHT : ''}`)
      .replace('#include <map_fragment>', `${trail ? TRAIL_EDGE : ''}${planted ? PLANT_COVER : ''}${flat ? surfPlanar(planted) : SURF_TRIPLANAR}\n${SURF_APPLY_MAP}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${APPLY_ROUGH_SURF}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${APPLY_NORMAL}`)
      // still water reflects far more than its grazing Fresnel gives a single env sample credit for
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= 1.0 + max(pbrPuddleAmt * 1.5, pbrFilm * 0.35);${mossLit ? '\nreflectedLight.indirectDiffuse += mossLight(vPbrPos.xz) * BRDF_Lambert(diffuseColor.rgb);' : ''}`);
  });
}

function meanOfImage(img: unknown): THREE.Color | null {
  const src = img as CanvasImageSource & { width: number; height: number };
  if (!src || !src.width) return null;
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 24;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(src, 0, 0, 24, 24);
  const px = ctx.getImageData(0, 0, 24, 24).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) continue;
    r += toLinear(px[i] / 255); g += toLinear(px[i + 1] / 255); b += toLinear(px[i + 2] / 255);
    n++;
  }
  return n ? new THREE.Color(r / n, g / n, b / n) : null;
}

/**
 * Walks the built world and upgrades every material that wears one of the painted surface
 * textures. `sources` maps each painted texture to the photo surface that replaces it.
 */
export function upgradeWorldSurfaces(root: THREE.Object3D, sources: [THREE.Texture, SurfaceKind][]): number {
  if (!REALISTIC || !ready) return 0;
  const byImage = new Map<unknown, { kind: SurfaceKind; mean: THREE.Color | null }>();
  for (const [tex, kind] of sources) byImage.set(tex.image, { kind, mean: meanOfImage(tex.image) });
  const done = new Set<THREE.Material>();
  let count = 0;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const mat = m as THREE.MeshStandardMaterial;
      if (done.has(mat) || !mat.isMeshStandardMaterial || !mat.map) continue;
      const hit = byImage.get(mat.map.image);
      if (!hit) continue;
      done.add(mat);
      upgradeSurface(mat, hit.kind, hit.mean);
      count++;
    }
  });
  return count;
}

// ---------------------------------------------------------------------------------------------
// Model kit: one palette material for every building, rock and prop
// ---------------------------------------------------------------------------------------------

const KIT_FRAG = /* glsl */ `
uniform highp sampler2DArray uKitLum;
uniform highp sampler2DArray uKitNrm;
// metres per repeat for: wood, blocks, plaster, red tiles, slate, rock, foliage, dirt
const float KIT_SCALE[8] = float[8](1.3, 2.0, 2.2, 1.5, 1.4, 3.5, 1.6, 2.4);
float kitLayerFor(vec3 c) {
  vec3 s = sqrt(max(c, vec3(0.0)));          // roughly back to display values
  float mx = max(s.r, max(s.g, s.b));
  float mn = min(s.r, min(s.g, s.b));
  float sat = mx > 0.0 ? (mx - mn) / mx : 0.0;
  float h = 0.0;
  if (mx - mn > 1e-4) {
    if (mx == s.r) h = mod((s.g - s.b) / (mx - mn), 6.0);
    else if (mx == s.g) h = (s.b - s.r) / (mx - mn) + 2.0;
    else h = (s.r - s.g) / (mx - mn) + 4.0;
    h /= 6.0;
  }
  if (sat < 0.16) return mx > 0.72 ? 2.0 : 5.0;              // white plaster / grey stone
  if (h > 0.18 && h < 0.48) return 6.0;                       // greens: foliage
  if (h >= 0.48 && h < 0.75) return sat > 0.3 ? 4.0 : 5.0;    // blues: slate roofs, blue-grey stone
  if ((h < 0.035 || h > 0.93) && sat > 0.45) return 3.0;      // reds: clay roof tiles
  if (h < 0.15 && mx > 0.72 && sat < 0.45) return 7.0;        // pale sand and tan
  return 0.0;                                                 // browns and oranges: wood
}
`;

const KIT_SAMPLE = /* glsl */ `
vec3 kitDetail; vec3 pbrWorldN; float pbrRough;
{
  float layer = kitLayerFor(diffuseColor.rgb);
  int li = int(layer + 0.5);
  float sc = KIT_SCALE[li];
  vec3 nW = normalize(vPbrNrm);
  vec3 w = pow(abs(nW), vec3(4.0));
  w /= (w.x + w.y + w.z);
  vec3 p = vPbrPos / sc;
  vec3 tX = vec3(0.0, 0.0, 1.0), tY = tX, tZ = tX;
  kitDetail = vec3(0.0);
  float ws = 0.0;
  // wood grain runs along the boards: x and z faces read their pattern sideways
  if (w.x > 0.02) { kitDetail += texture(uKitLum, vec3(p.zy, layer)).rgb * w.x; tX = pbrUnpack(texture(uKitNrm, vec3(p.zy, layer)).rg); ws += w.x; }
  if (w.y > 0.02) { kitDetail += texture(uKitLum, vec3(p.xz, layer)).rgb * w.y; tY = pbrUnpack(texture(uKitNrm, vec3(p.xz, layer)).rg); ws += w.y; }
  if (w.z > 0.02) { kitDetail += texture(uKitLum, vec3(p.xy, layer)).rgb * w.z; tZ = pbrUnpack(texture(uKitNrm, vec3(p.xy, layer)).rg); ws += w.z; }
  kitDetail /= ws;
  float k = uPbrDetail;
  tX.xy *= k; tY.xy *= k; tZ.xy *= k;
  pbrWorldN = pbrTriNormal(nW, w, tX, tY, tZ);
  // R: brightness relative to the photo's mean (0.5), G: roughness, B: ambient occlusion
  diffuseColor.rgb *= mix(1.0, kitDetail.r * 2.0, 0.85 * k) * mix(1.0, kitDetail.b, 0.6 * k);
  pbrRough = kitDetail.g;
  { vec3 a = diffuseColor.rgb; pbrWet(a, pbrRough, pbrWorldN, nW, 0.8, 0.0); diffuseColor.rgb = a; }
}
`;

const KIT_ROUGH = /* glsl */ `
roughnessFactor = clamp(mix(roughnessFactor, pbrRough, 0.75), 0.08, 1.0);
`;

/** Adds photo surface detail to the kit's shared palette material (computers only). */
export function upgradeKitMaterial(mat: THREE.MeshStandardMaterial): void {
  if (!REALISTIC || !ready) return;
  chainCompile(mat, 'pbr-kit', (shader) => {
    shader.uniforms.uKitLum = kitLum;
    shader.uniforms.uKitNrm = kitNrm;
    shader.uniforms.uWet = wetUniform;
    shader.uniforms.uRain = rainUniform;
    shader.uniforms.uRainTime = rainTimeUniform;
    shader.uniforms.uPbrDetail = surfaceDetail;
    patchVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_COMMON}\n${KIT_FRAG}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${KIT_SAMPLE}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${KIT_ROUGH}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${APPLY_NORMAL}`);
  });
}

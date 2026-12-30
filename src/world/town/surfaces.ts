import * as THREE from 'three';
import { fetchAgain } from '../../assets/fetchAgain';
import { getQualityLevel, REALISTIC } from '../../rendering/quality';
import { getSurfaceTextures, rainUniform, wetUniform } from '../../rendering/pbrSurfaces';
import { GROUND_NOISE } from '../../rendering/groundCover';
import { letGoOnceSent } from '../../rendering/letGo';

/**
 * What the valley's buildings and cliffs are made of (computers only). Eight photographed surfaces
 * (CC0, Poly Haven) share one material: every vertex says which photo it wears, how many metres the
 * photo covers, how weathered it is and how high above the ground it stands. A whole house, windows
 * and lamps included, is a single draw.
 */

const urls = import.meta.glob('../../assets/town/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const LAYERS = ['castle', 'field', 'plaster', 'clay', 'slate', 'oak', 'boards', 'cliff'] as const;

/** Photo layers. */
export const CASTLE = 0, FIELD = 1, PLASTER = 2, CLAY = 3, SLATE = 4, OAK = 5, BOARDS = 6, CLIFF = 7;
/** Surfaces without a photo: painted or metal, window glass, a lamp's flame, embers that always glow. */
export const PLAIN = -1, GLASS = -2, FLAME = -3, EMBER = -4, /** Milky glass, like the face of a clock: its own colour by day, lit from behind at night. */ OPAL = -5;

/** Night and time, shared by everything here. */
export const townLight = { glow: { value: 0 }, time: { value: 0 } };

/** The eight photos, for the other town materials: colour, and slope + roughness. */
export const townPhotos = { col: { value: null as THREE.DataArrayTexture | null }, dat: { value: null as THREE.DataArrayTexture | null } };
const { col, dat } = townPhotos;
let ready = false;
let loading: Promise<void> | null = null;

async function layerPixels(name: string, size: number): Promise<Uint8ClampedArray> {
  const hit = Object.entries(urls).find(([p]) => p.endsWith(`/${name}.webp`));
  if (!hit) throw new Error(`Missing town photo ${name}`);
  const res = await fetchAgain(hit[1]);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  const bmp = await createImageBitmap(await res.blob());
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.drawImage(bmp, 0, 0, size, size);
  bmp.close?.();
  return ctx.getImageData(0, 0, size, size).data;
}

function stack(layers: Uint8ClampedArray[], size: number, srgb: boolean): THREE.DataArrayTexture {
  const data = new Uint8Array(size * size * 4 * layers.length);
  // photo rows run downwards, texture rows upwards
  layers.forEach((l, i) => { for (let y = 0; y < size; y++) data.set(l.subarray(y * size * 4, (y + 1) * size * 4), (i * size + (size - 1 - y)) * size * 4); });
  const tex = new THREE.DataArrayTexture(data, size, size, layers.length);
  tex.format = THREE.RGBAFormat;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return letGoOnceSent(tex);
}

/** Loads the photos (computers only). Never rejects: without them the simple buildings stay. */
export function loadTownPhotos(): Promise<void> {
  if (!REALISTIC || Object.keys(urls).length === 0) return Promise.resolve();
  loading ??= (async () => {
    const size = getQualityLevel() === 'ultra' || getQualityLevel() === 'high' ? 1024 : 512;
    const [c, d] = await Promise.all([
      Promise.all(LAYERS.map((k) => layerPixels(`hd-town-${k}-col`, size))),
      Promise.all(LAYERS.map((k) => layerPixels(`hd-town-${k}-dat`, size))),
    ]);
    col.value = stack(c, size, true);
    dat.value = stack(d, size, false);
    ready = true;
  })().catch((err) => {
    console.warn('The detailed buildings could not load; keeping the simple ones.', err);
  });
  return loading;
}

/** True once buildings and cliffs can be built (the rock's fine grain comes from the ground photos). */
export function townPhotosReady(): boolean {
  return REALISTIC && ready && getSurfaceTextures().kitNormal.value !== null;
}

/** Stone, timber, plaster, tiles, glass and lamps in one. */
export function createTownMaterial(): THREE.MeshStandardMaterial {
  const fine = getSurfaceTextures();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTownCol: col, uTownDat: dat, uTownFine: fine.kitNormal, uTownTone: fine.kitTone, uTownTurf: fine.colour, uTownGlow: townLight.glow, uTownTime: townLight.time, uWet: wetUniform, uRain: rainUniform });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aMat; attribute vec4 aTint;
        varying vec4 vMat; varying vec4 vTint; varying vec2 vMetres; varying vec3 vAt; varying vec3 vUpN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vMat = vec4(aMat.x - 8.0, aMat.y / 20.0, aMat.z / 200.0, aMat.w / 250.0); vTint = aTint; vMetres = uv; vAt = (modelMatrix * vec4(transformed, 1.0)).xyz; vUpN = mat3(modelMatrix) * objectNormal;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vMat; varying vec4 vTint; varying vec2 vMetres; varying vec3 vAt; varying vec3 vUpN;
        uniform highp sampler2DArray uTownCol; uniform highp sampler2DArray uTownDat; uniform highp sampler2DArray uTownFine; uniform highp sampler2DArray uTownTone; uniform highp sampler2DArray uTownTurf;
        uniform float uTownGlow; uniform float uTownTime; uniform float uWet; uniform float uRain;
        ${GROUND_NOISE}
        vec3 townDat = vec3(0.5, 0.5, 0.8); float townMoss = 0.0; float townBump = 1.0; float townRough = 0.85; vec3 townGlowNow = vec3(0.0);`)
      .replace('#include <map_fragment>', `
        {
          vec3 up = normalize(vUpN + vec3(0.0, 1e-5, 0.0));
          float layer = floor(vMat.x + 0.5);
          vec3 c = vTint.rgb;
          float big = groundNoise(vAt.xz * 0.55 + vAt.y * 0.8), mid = groundNoise(vec2(vAt.x + vAt.z, vAt.y) * 1.9 + 4.0), small = groundNoise(vec2(vAt.x - vAt.z, vAt.y * 1.2) * 9.0);
          townRough = vMat.w;
          if (layer > -0.5) {
            vec3 at = vec3(vMetres / vMat.y, layer);
            vec3 photo = texture(uTownCol, at).rgb;
            townDat = texture(uTownDat, at).rgb;
            townRough = clamp(vMat.w * (0.45 + 0.7 * townDat.b), 0.05, 1.0);
            if (layer < 0.5 && vTint.b > 3.0) photo = mix(vec3(0.157, 0.139, 0.105), photo, 0.52); // the same courses under many coats of lime: a white castle
            if (layer > 4.5 && layer < 5.5) photo *= 1.22;
            if (layer > 1.5 && layer < 2.5) {
              // lime wash: whole on the wall, flaking near the wet ground and here and there above
              float flake = smoothstep(1.5, 0.35, vTint.a + (mid - 0.5) * 1.3 + (small - 0.5) * 0.3) * 0.9 + smoothstep(0.66, 0.80, mid * 0.6 + big * 0.4) * 0.75;
              float lum = dot(photo, vec3(0.3, 0.6, 0.1));
              vec3 whole = vec3(0.625, 0.590, 0.530) * (0.90 + 0.16 * small) * mix(0.93, 1.04, big);
              photo = mix(max(whole, vec3(0.0)), photo * 1.12, clamp(flake, 0.0, 1.0) * step(0.0, lum));
              townBump = mix(0.35, 1.0, clamp(flake, 0.0, 1.0));
            }
            if (layer > 6.5 && vMat.y < 4.0) {
              // the same stone cut and dressed: an even face, the veins only hinted at
              photo = mix(vec3(0.40, 0.385, 0.35), photo, 0.34) * (0.86 + 0.24 * small);
              townBump = 0.55;
            } else if (layer > 6.5) {
              // broken rock: a second, finer photo over the first, and slow changes of tone
              vec2 q = vMetres / 1.15;
              vec3 tone = texture(uTownTone, vec3(q, 5.0)).rgb;
              vec2 g = texture(uTownFine, vec3(q, 5.0)).rg;
              photo *= mix(0.72, 1.24, tone.r) * mix(0.84, 1.12, big);
              townDat.xy = clamp(townDat.xy + (g - 0.5) * 0.7, 0.0, 1.0);
            }
            c *= photo;
          }
          if (layer > -1.5) {
            // rain splashes soil up the foot of a wall; water runs down in streaks under ledges and eaves
            float weather = vMat.z;
            float foot = smoothstep(0.55 + 0.5 * mid, 0.0, vTint.a) * step(0.0, weather);
            c *= mix(vec3(1.0), vec3(0.56, 0.49, 0.38), foot * 0.75 * min(1.0, weather * 2.5));
            float side = 1.0 - abs(up.y);
            float streak = smoothstep(0.52, 0.80, groundNoise(vec2((abs(up.x) > abs(up.z) ? vAt.z : vAt.x) * 5.5, vAt.y * 0.35 + 3.0)));
            c *= 1.0 - 0.34 * streak * side * weather;
            // moss and lichen where rain stays, thicker on what faces north
            float north = clamp(-up.z * 0.5 + 0.5, 0.0, 1.0);
            float lie = up.y * 0.62 + (big - 0.5) * 0.55 + (small - 0.5) * 0.42 + (0.5 - townDat.y) * 0.25 + (weather - 0.62) * 0.9 + north * 0.14 - 0.06 - (layer > 4.5 && layer < 6.5 ? 0.15 : 0.0);
            townMoss = weather <= 0.0 ? 0.0 : smoothstep(0.40, 0.66, lie);
            float grain = groundNoise(vAt.xz * 38.0 + vAt.y * 31.0);
            vec3 moss = mix(vec3(0.050, 0.070, 0.016), vec3(0.155, 0.180, 0.045), grain * 0.7 + 0.3 * mid);
            if (layer > 6.5) moss = mix(moss, texture(uTownTurf, vec3(vAt.xz * 0.55, 0.0)).rgb * vec3(0.85, 0.95, 0.62), 0.55);
            c = mix(c, moss, townMoss * 0.92);
            float li = groundNoise(vMetres * 7.0 + vAt.y);
            c = mix(c, vec3(0.44, 0.44, 0.34), smoothstep(0.70, 0.78, li) * weather * 0.45 * (1.0 - townMoss) * step(-0.5, layer) * step(layer, 1.5));
            townRough = mix(townRough, 0.96, townMoss);
            c *= 1.0 - 0.36 * uWet;
            townRough = mix(townRough, townRough * 0.42, uWet * (0.45 + 0.55 * max(up.y, 0.0)));
          } else if (layer > -2.5) {
            // window glass: small wavy panes, dark by day, lamplight and the shadow of a curtain at night
            vec2 e = vMetres;
            float curtain = smoothstep(0.42, 0.30, abs(e.x - 0.5)) * 0.65 + 0.35;
            float lamp = exp(-dot(e - vec2(0.5 + 0.2 * sin(vMat.y), 0.55), e - vec2(0.5, 0.55)) * 3.2);
            townGlowNow = mix(vec3(1.0, 0.23, 0.035), vec3(1.0, 0.38, 0.08), lamp) * (0.32 + 0.78 * lamp) * curtain * vTint.r * (0.02 + 0.98 * uTownGlow) * (0.95 + 0.05 * sin(uTownTime * 2.3 + vMat.y));
            c = mix(vec3(0.018, 0.024, 0.030), vec3(0.10, 0.085, 0.07), (1.0 - curtain) * 0.8);
            townDat.xy = vec2(0.5) + (vec2(groundNoise(vAt.xy * 7.0 + vAt.z * 7.0), groundNoise(vAt.zy * 7.0 + 9.0 + vAt.x * 7.0)) - 0.5) * 0.09;
            townRough = 0.09;
          } else {
            bool ember = layer < -3.5, opal = layer < -4.5;
            float beat = 0.90 + 0.10 * sin(uTownTime * 7.0 + vAt.x * 3.0) * sin(uTownTime * 4.3 + vAt.z);
            townGlowNow = opal ? vTint.rgb * vec3(1.0, 0.70, 0.36) * vMat.w * 1.15 * uTownGlow : (ember ? vTint.rgb * 2.2 * (0.4 + 0.9 * small) : mix(vTint.rgb * 0.35, vec3(1.0, 0.35, 0.065) * 1.9, uTownGlow)) * beat;
            townRough = 0.4;
          }
          diffuseColor.rgb = c;
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = townRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.x < -0.5 && vMat.x > -1.5 && vMat.w < 0.5 ? 0.75 : 0.0;')
      .replace('#include <normal_fragment_maps>', `
        {
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
          vec2 ux = dFdx(vMetres), uy = dFdy(vMetres);
          float det = ux.x * uy.y - ux.y * uy.x;
          vec3 T = (px * uy.y - py * ux.y) * sign(det), B = (py * ux.x - px * uy.x) * sign(det);
          T /= max(length(T), 1e-6); B /= max(length(B), 1e-6);
          vec2 d = (townDat.xy * 2.0 - 1.0) * townBump * (1.0 - 0.75 * townMoss);
          vec3 n = normal + T * d.x + B * d.y;
          if (townMoss > 0.0) n += (vec3(groundNoise(vAt.xz * 24.0 + vAt.y * 9.0), 0.5, groundNoise(vAt.zx * 21.0 + vAt.y * 9.0 + 5.0)) - 0.5) * 0.9 * townMoss;
          normal = normalize(n);
        }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += townGlowNow;');
  };
  mat.customProgramCacheKey = () => 'pv-town-2';
  return mat;
}

/**
 * Living rock: the cliff photo laid on from two sides so that it never stretches, a finer grain over
 * it, turf on whatever lies level, dark tracks where water runs and soil at the foot.
 */
export function createRockMaterial(): THREE.MeshStandardMaterial {
  const fine = getSurfaceTextures();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTownCol: col, uTownDat: dat, uTownFine: fine.kitNormal, uTownTone: fine.kitTone, uTownTurf: fine.colour, uWet: wetUniform });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aShade; varying vec2 vShade; varying vec3 vAt; varying vec3 vUpN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShade = aShade.xy; vAt = (modelMatrix * vec4(transformed, 1.0)).xyz; vUpN = mat3(modelMatrix) * objectNormal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vShade; varying vec3 vAt; varying vec3 vUpN;
        uniform highp sampler2DArray uTownCol; uniform highp sampler2DArray uTownDat; uniform highp sampler2DArray uTownFine; uniform highp sampler2DArray uTownTone; uniform highp sampler2DArray uTownTurf;
        uniform float uWet;
        ${GROUND_NOISE}
        vec3 rockBend = vec3(0.0); float rockRough = 0.9;`)
      .replace('#include <map_fragment>', `
        {
          vec3 up = normalize(vUpN);
          float w = smoothstep(0.36, 0.64, abs(up.x) / (abs(up.x) + abs(up.z) + 1e-4));
          vec2 a = vec2(vAt.z + 3.1, vAt.y) / 6.2, b = vec2(vAt.x, vAt.y + 1.7) / 6.2;
          vec3 photo = mix(texture(uTownCol, vec3(b, 7.0)).rgb, texture(uTownCol, vec3(a, 7.0)).rgb, w);
          photo = mix(photo, vec3(0.36, 0.35, 0.33), 0.30);
          vec3 da = texture(uTownDat, vec3(a, 7.0)).rgb, db = texture(uTownDat, vec3(b, 7.0)).rgb;
          vec2 q = mix(b, a, step(0.5, w)) * 5.3;
          vec2 g = texture(uTownFine, vec3(q, 5.0)).rg - 0.5;
          float tone = texture(uTownTone, vec3(q, 5.0)).r;
          float big = groundNoise(vAt.xz * 0.16 + vAt.y * 0.21), mid = groundNoise(vec2(vAt.x + vAt.z, vAt.y * 1.4) * 0.8), small = groundNoise(vec2(vAt.x - vAt.z, vAt.y) * 5.0);
          vec3 c = photo * mix(0.74, 1.22, tone) * mix(vec3(0.90, 0.88, 0.86), vec3(1.20, 1.06, 0.88), big);
          // beds of slightly different rock
          float bed = (vAt.y + vAt.x * 0.10 - vAt.z * 0.06) * 0.93 + mid * 0.5;
          c *= 0.88 + 0.22 * groundNoise(vec2(bed * 1.3, 4.0)) + 0.06 * sin(bed * 9.0);
          float side = 1.0 - abs(up.y);
          float along = mix(vAt.x, vAt.z, step(0.5, w));
          float track = smoothstep(0.52, 0.80, groundNoise(vec2(along * 1.7, vAt.y * 0.14 + 3.0)) * 0.72 + 0.28 * groundNoise(vec2(along * 6.0, vAt.y * 0.4)));
          c *= 1.0 - 0.40 * track * side;
          // lichen, then turf
          c = mix(c, vec3(0.42, 0.40, 0.32), smoothstep(0.62, 0.80, groundNoise(vAt.xy * 3.1 + vAt.z * 2.7)) * 0.24);
          float lie = up.y + (small - 0.5) * 0.22 + (mid - 0.5) * 0.26 + (0.5 - mix(db.y, da.y, w)) * 0.14;
          float turf = smoothstep(0.58, 0.74, lie);
          float dry = groundNoise(vAt.xz * 0.45);
          vec3 grass = texture(uTownTurf, vec3(vAt.xz * 0.42, 0.0)).rgb * mix(vec3(0.72, 0.86, 0.46), vec3(0.98, 0.94, 0.56), dry);
          vec3 moss = mix(vec3(0.045, 0.062, 0.016), vec3(0.13, 0.155, 0.040), groundNoise(vAt.xz * 29.0 + vAt.y * 23.0));
          c *= vec3(1.12, 0.955, 0.86); // shade in this valley is lit green by the grass and blue by the sky
          c = mix(c, moss, smoothstep(0.50, 0.68, lie) * 0.5 * smoothstep(0.34, 0.66, mid + 0.04));
          c = mix(c, grass, turf);
          float high = vShade.y * 12.0;
          c = mix(c, c * vec3(0.60, 0.52, 0.40), smoothstep(0.9 + mid, 0.0, high) * 0.7);
          float open = vShade.x;
          c *= mix(0.30, 1.0, smoothstep(0.0, 0.85, open));
          c *= 1.0 - 0.36 * uWet;
          vec2 d = (mix(db.xy, da.xy, w) * 2.0 - 1.0) * 1.15 + g * 0.8;
          d *= 1.0 - 0.8 * turf;
          rockBend = mix(vec3(d.x * sign(up.z), d.y, 0.0), vec3(0.0, d.y, -d.x * sign(up.x)), w);
          rockBend += (vec3(groundNoise(vAt.xz * 17.0), 0.5, groundNoise(vAt.zx * 15.0 + 5.0)) - 0.5) * 0.9 * turf;
          rockRough = mix(mix(0.80, 0.97, tone), 0.97, turf);
          rockRough = mix(rockRough, rockRough * 0.45, uWet * (0.45 + 0.55 * max(up.y, 0.0)));
          diffuseColor.rgb = c;
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rockRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + mat3(viewMatrix) * rockBend);');
  };
  mat.customProgramCacheKey = () => 'pv-town-rock-1';
  return mat;
}

/** Cloth and leaves: thin, lit from both sides, moving in the wind. */
export function createSoftMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTownTime: townLight.time, uWet: wetUniform, uRain: rainUniform });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aSway; attribute vec4 aTint; uniform float uTownTime; uniform float uRain;
        varying vec4 vSway; varying vec4 vTint; varying vec2 vWeave;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSway = aSway; vTint = aTint; vWeave = uv;
        {
          float gust = (0.65 + 0.35 * sin(uTownTime * 0.45 + position.x * 0.1)) * (1.0 + 0.8 * uRain);
          float t = uTownTime * (aSway.w > 0.5 ? 2.6 : 3.4) + aSway.z;
          // cloth ripples along its length; leaves tremble on their own
          float r = aSway.w > 0.5 ? sin(t + position.y * 5.0) : sin(t - aSway.y * 5.0) * 0.7 + sin(t * 1.7 - aSway.y * 9.0) * 0.3;
          transformed += normal * r * aSway.x * gust;
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vSway; varying vec4 vTint; varying vec2 vWeave; uniform float uWet;\n${GROUND_NOISE}`)
      .replace('#include <map_fragment>', `
        {
          vec3 c = vTint.rgb;
          if (vSway.w < 0.5) {
            vec2 th = sin(vWeave * 420.0);
            float fade = clamp(1.0 - fwidth(vWeave.x) * 160.0, 0.0, 1.0);
            c *= (0.92 + 0.08 * th.x * th.y * fade) * mix(0.82, 1.06, groundNoise(vWeave * 3.1 + vSway.z));
          }
          diffuseColor.rgb = c * (1.0 - 0.35 * uWet);
        }`)
      // light that comes through from behind
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * RECIPROCAL_PI * max(0.0, -dot(normal, directionalLights[0].direction)) * (vSway.w > 0.5 ? 0.45 : 0.30);
        #endif`);
  };
  mat.customProgramCacheKey = () => 'pv-town-soft-1';
  return mat;
}

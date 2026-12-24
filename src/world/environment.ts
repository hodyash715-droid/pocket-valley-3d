import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WORLD_LAYOUT } from '../data/worldLayout';
import type { WorldTextureSet } from '../textures/proceduralTextures';
import { getKitBounds, getKitPiece } from '../assets/library';
import type { AtmosphereState } from './atmosphere';
import { isTouchDevice } from '../input/touch';
import { backdropReady } from './realisticBackdrop';
import { createRealisticTrees, type RealisticTrees } from './realisticTrees';
import { groundCover, MOSS_BOULDERS } from '../rendering/groundCover';
import { groundPhotosReady } from '../rendering/pbrSurfaces';
import { meadowState } from './meadowState';
import { shoreSand } from './shoreSand';
import { createStones, earthBank, type StoneSpot } from './realisticStones';
import { REALISTIC } from '../rendering/quality';
import type { Town } from './realisticTown';
import { fallingWater } from './town/fallingWater';
import { notePath } from './soundscape';
import { wovenRug } from './town/rug';
import { fountain, railFence, signpost, stoneLantern, trailPost } from './town/props';
import { createRealisticWaterMaterial, registerWaterArea } from '../rendering/realisticWater';
import { createAmbientLife } from './ambientLife';
import { getGroundHeight, isInsideStoryGate, isWithinWalkableZones } from './terrain';

export interface EnvironmentHandle {
  group: THREE.Group;
  emitGrassRustleBurst(x: number, z: number): void;
  update(dt: number, elapsed: number, playerX: number, playerZ: number, playerMoving: boolean, battle?: THREE.Vector3 | null, camera?: THREE.Vector3, roamers?: THREE.Vector3[]): void;
  /** Recolours sky, clouds, water, lamps and fireflies for the current time of day and weather. */
  applyAtmosphere(a: AtmosphereState, openAir?: boolean): void;
  /** Moves the sky dome (Frostveil Isle lies far outside the valley's dome); no argument puts it back. */
  setSkyCentre(centre?: { x: number; z: number; scale: number }): void;
  /** The sky itself, which stays when the rest of the valley is out of sight. */
  sky: THREE.Object3D;
  /** Where the lanterns of the old valley stand: the world lights the nearest ones at night. */
  lampSpots: THREE.Vector3[];
  /** The detailed trees of the realistic picture, when they loaded (computers only). */
  trees: RealisticTrees | null;
  dispose(): void;
}

interface GrassClumpRecord {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  phase: number;
  rustle: number;
  pushX: number;
  pushZ: number;
}

interface LeafBurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  vrx: number;
  vry: number;
  life: number;
  maxLife: number;
}

interface CloudRecord {
  group: THREE.Group;
  speed: number;
  baseY: number;
  phase: number;
}

interface FlowerRecord {
  x: number;
  y: number;
  z: number;
  scale: number;
  phase: number;
}

interface ButterflyRecord {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  centerX: number;
  centerY: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
  flapSpeed: number;
}

export const OVERWORLD_SUN_DIR = new THREE.Vector3(18, 32, 20).normalize();
export const OVERWORLD_FOG_COLOR = 0xb7e4ff;
export const OVERWORLD_FOG_NEAR = 52;
export const OVERWORLD_FOG_FAR = 155;

function seededRand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cloneTex(tex: THREE.CanvasTexture, rx: number, ry: number): THREE.CanvasTexture {
  const c = tex.clone();
  c.repeat.set(rx, ry);
  c.needsUpdate = true;
  return c;
}

/**
 * GLSL sky dome. Every colour comes from world/atmosphere.ts, so the same shader draws a blue
 * noon, a burning sunset and a starry night with a crescent moon.
 */
/** Computers: how much of the sky storm clouds fill (x), and the lightning in them: from where (xyz) and how bright (w). */
export const stormSky = { cover: { value: 0 }, flash: { value: new THREE.Vector4(0, 1, 0, 0) } };

function createAtmosphericSkyMaterial(sunDir: THREE.Vector3): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    // computers: a physically scattered daytime sky (Rayleigh + Mie, Preetham model)
    defines: REALISTIC ? { PHYSICAL_SKY: '' } : {},
    uniforms: {
      uOvercast: { value: 0 },
      uCloudTop: { value: new THREE.Color(0.9, 0.9, 0.9) },
      uCloudUnder: { value: new THREE.Color(0.5, 0.55, 0.65) },
      uSunDir: { value: sunDir.clone().normalize() },
      uMoonDir: { value: new THREE.Vector3(-0.4, 0.8, -0.3).normalize() },
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color(0.08, 0.36, 0.84) },
      uMid: { value: new THREE.Color(0.28, 0.66, 0.96) },
      uHorizon: { value: new THREE.Color(0.68, 0.88, 0.99) },
      uWarm: { value: new THREE.Color(0.98, 0.89, 0.72) },
      uHaze: { value: new THREE.Color(0.56, 0.78, 0.72) },
      uSunGlow: { value: 1 },
      uMoonGlow: { value: 0 },
      uStars: { value: 0 },
      ...(REALISTIC ? { uStorm: stormSky.cover, uFlash: stormSky.flash } : {}),
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #ifdef FAR_SKY
          gl_Position.z = gl_Position.w * 0.999999;
        #endif
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uWarm;
      uniform vec3 uHaze;
      uniform float uSunGlow;
      uniform float uMoonGlow;
      uniform float uStars;
      uniform float uOvercast;
      uniform vec3 uCloudTop;
      uniform vec3 uCloudUnder;
      varying vec3 vDir;

      #ifdef PHYSICAL_SKY
      uniform float uStorm;
      uniform vec4 uFlash;
      float cHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float cNoise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(cHash(i), cHash(i + vec2(1.0, 0.0)), f.x), mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float cFbm(vec2 p) {
        float a = 0.5, s = 0.0;
        for (int i = 0; i < 6; i++) { s += a * cNoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
        return s;
      }
      #endif

      #ifdef PHYSICAL_SKY
      // Preetham daylight model (after three.js Sky), evaluated per pixel for any sun height.
      const float PI_S = 3.141592653589793;
      const vec3 totalRayleigh = vec3(5.804542996261093E-6, 1.3562911419845635E-5, 3.0265902468824876E-5);
      const vec3 MieConst = vec3(1.8399918514433978E14, 2.7798023919660528E14, 4.0790479543861094E14);
      vec3 physicalSky(vec3 dir, vec3 sunDir, float turbidity) {
        float sunCos = clamp(sunDir.y, -1.0, 1.0);
        float sunE = 1000.0 * max(0.0, 1.0 - exp(-((1.6110731556870734 - acos(sunCos)) / 1.5)));
        float sunfade = 1.0 - clamp(1.0 - exp(sunDir.y * 2.2), 0.0, 1.0);
        vec3 betaR = totalRayleigh * (2.2 - (1.0 - sunfade));
        vec3 betaM = 0.434 * (0.2 * turbidity * 10E-18) * MieConst * 0.004;
        float zenithAngle = acos(max(0.0, dir.y));
        float inv = 1.0 / (cos(zenithAngle) + 0.15 * pow(93.885 - ((zenithAngle * 180.0) / PI_S), -1.253));
        vec3 Fex = exp(-(betaR * 8.4E3 * inv + betaM * 1.25E3 * inv));
        float cosTheta = dot(dir, sunDir);
        float rPhase = 0.05968310365946075 * (1.0 + pow(cosTheta * 0.5 + 0.5, 2.0));
        float g = 0.78;
        float mPhase = 0.07957747154594767 * ((1.0 - g * g) / pow(1.0 - 2.0 * g * cosTheta + g * g, 1.5));
        vec3 scatter = (betaR * rPhase + betaM * mPhase) / (betaR + betaM);
        vec3 Lin = pow(sunE * scatter * (1.0 - Fex), vec3(1.5));
        Lin *= mix(vec3(1.0), pow(sunE * scatter * Fex, vec3(0.5)), clamp(pow(1.0 - sunDir.y, 5.0), 0.0, 1.0));
        vec3 L0 = vec3(0.1) * Fex;
        vec3 c = (Lin + L0) * 0.04 + vec3(0.0, 0.0003, 0.00075);
        return c; // linear radiance; the film curve after it does the rest
      }
      #endif

      float hash3(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 dir = normalize(vDir);
        float h = dir.y;
        float sunDot = max(dot(dir, uSunDir), 0.0001);

        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.24, 0.82, h));

        // Warm horizon scatter, stronger toward the sun's side of the sky
        float horizonBand = exp(-abs(h) * 8.5);
        float sunAzimuth = pow(sunDot, 2.2);
        col = mix(col, uWarm, horizonBand * (0.28 + 0.42 * sunAzimuth));

        #ifdef PHYSICAL_SKY
        {
          // daytime: real scattering takes over from the painted gradient; clouds grey it out
          float physW = smoothstep(-0.12, 0.08, uSunDir.y);
          vec3 phys = physicalSky(normalize(vec3(dir.x, max(dir.y, 0.0), dir.z)), uSunDir, 2.0 + uOvercast * 6.0) * 0.12;
          float lum = dot(phys, vec3(0.2126, 0.7152, 0.0722));
          phys = mix(phys, vec3(lum) * vec3(0.92, 0.95, 1.0), uOvercast * 0.85);
          col = mix(col, phys, physW);
        }
        #endif

        // Soft high cirrus bands, tinted by whatever light is left
        if (h > 0.08) {
          vec2 skyUv = dir.xz / (h + 0.35);
          float wisp = sin(skyUv.x * 2.1 + uTime * 0.025) * cos(skyUv.y * 1.7 - uTime * 0.018);
          float wisp2 = sin((skyUv.x + skyUv.y) * 3.4 + uTime * 0.03);
          float cirrus = smoothstep(0.32, 0.85, wisp * 0.55 + wisp2 * 0.45) * smoothstep(0.08, 0.32, h) * (1.0 - smoothstep(0.58, 0.9, h));
          vec3 cirrusCol = mix(uWarm, vec3(0.92, 0.94, 0.96), 0.45) * (0.35 + 0.65 * uSunGlow) + uHorizon * 0.25;
          col = mix(col, cirrusCol, cirrus * 0.22);
        }

        // Stars: one per cell of a grid wrapped on the dome, each with its own twinkle
        if (uStars > 0.01 && h > -0.02) {
          vec3 sp = dir * 120.0;
          vec3 cell = floor(sp);
          float rnd = hash3(cell);
          float d = length(fract(sp) - 0.5);
          float star = step(0.989, rnd) * smoothstep(0.3, 0.02, d);
          float twinkle = 0.65 + 0.35 * sin(uTime * (1.2 + rnd * 37.0) + rnd * 90.0);
          vec3 starCol = mix(vec3(0.75, 0.85, 1.3), vec3(1.25, 1.1, 0.85), fract(rnd * 57.0));
          col += starCol * star * twinkle * uStars * smoothstep(-0.02, 0.22, h) * 1.9;
        }

        // Crescent moon with a soft halo
        if (uMoonGlow > 0.01) {
          float moonDot = max(dot(dir, uMoonDir), 0.0);
          float disc = smoothstep(0.99905, 0.99935, moonDot);
          float bite = smoothstep(0.99900, 0.99945, dot(dir, normalize(uMoonDir + vec3(0.016, 0.009, 0.004))));
          col += vec3(1.7, 1.75, 1.6) * disc * (1.0 - bite * 0.93) * uMoonGlow;
          col += vec3(0.32, 0.42, 0.7) * (pow(moonDot, 90.0) * 0.5 + pow(moonDot, 12.0) * 0.1) * uMoonGlow;
        }

        // Below the horizon: soft misty transition
        col = mix(uHaze, col, smoothstep(-0.18, 0.02, h));

        // Solar glow and a bloom-ready sun disc
        float wideHalo = pow(sunDot, 8.0) * 0.24;
        float innerHalo = pow(sunDot, 52.0) * 0.52;
        float sunDisc = smoothstep(0.9964, 0.9986, sunDot);
        vec3 sunTint = mix(uWarm, vec3(1.0, 0.92, 0.7), 0.55);
        #ifdef PHYSICAL_SKY
        // a small, very bright disc (the scattering already draws the halo)
        float realDisc = smoothstep(0.99955, 0.99975, sunDot);
        col += vec3(1.0, 0.94, 0.82) * (wideHalo * 0.25 + realDisc * 18.0) * uSunGlow * (1.0 - uOvercast * 0.9) * smoothstep(-0.04, 0.03, uSunDir.y);
        // volumetric-looking cumulus: fbm cover, self-shadowed toward the sun, silver edges
        if (h > 0.0) {
          vec2 cuv = dir.xz / (h + 0.12) * 1.1 + vec2(uTime * 0.006, uTime * 0.0022);
          float cov = mix(0.53, 0.27, uOvercast);
          float n = cFbm(cuv);
          float cloud = smoothstep(cov, cov + 0.13, n) * smoothstep(0.0, 0.14, h);
          if (cloud > 0.001) {
            vec2 toSun = normalize(uSunDir.xz + vec2(1e-4)) * 0.09;
            float shade = smoothstep(cov - 0.05, cov + 0.45, cFbm(cuv + toSun));
            float edge = 1.0 - smoothstep(cov, cov + 0.35, n);
            vec3 lit = uCloudTop * (1.0 + pow(sunDot, 6.0) * edge * 2.2 * uSunGlow);
            vec3 cc = mix(lit, uCloudUnder * 0.85, shade * 0.85);
            cc = mix(cc, uHorizon, smoothstep(0.25, 0.0, h) * 0.6); // distance haze
            col = mix(col, cc, cloud * 0.96);
          }
        }
        // rain clouds: a low, torn ceiling with dark bellies, lighter where it thins out and along the horizon
        if (uStorm > 0.01 && h > -0.05) {
          float up = max(h, 0.0);
          vec2 suv = dir.xz / (up + 0.16) * 0.62 + vec2(uTime * 0.013, uTime * 0.0052);
          vec2 warp = vec2(cNoise(suv * 0.9 + 3.1), cNoise(suv * 0.9 + 17.7)) - 0.5;
          float big = cFbm(suv * 0.55 + warp * 0.5), torn = cFbm(suv * 1.7 + warp * 1.4 + uTime * 0.004);
          float belly = smoothstep(0.26, 0.66, big * 0.72 + torn * 0.36);
          float grey = dot(uHorizon, vec3(0.3, 0.5, 0.2));
          vec3 thin = mix(uHorizon, vec3(grey * 0.94, grey, grey * 1.08), 0.7) * 0.78;
          vec3 dark = mix(uCloudUnder, vec3(dot(uCloudUnder, vec3(0.3, 0.5, 0.2))), 0.4) * mix(0.62, 0.3, uStorm);
          vec3 sc = mix(thin, dark, belly * (0.55 + 0.45 * smoothstep(0.02, 0.3, h)));
          sc *= 0.86 + 0.3 * torn;
          // lightning lights the clouds from inside, most where it is and where they are thin
          float near = max(dot(dir, normalize(uFlash.xyz)), 0.0);
          sc += vec3(0.62, 0.74, 1.05) * uFlash.w * (0.14 + 1.5 * pow(near, 5.0)) * (0.35 + 1.1 * (1.0 - belly)) * (0.6 + 0.8 * torn);
          col = mix(col, sc, smoothstep(0.0, 0.6, uStorm) * smoothstep(-0.05, 0.03, h));
        }
        #else
        col += sunTint * wideHalo * uSunGlow;
        col += sunTint * 1.15 * innerHalo * uSunGlow;
        col += sunTint * 2.3 * sunDisc * step(0.03, uSunGlow) * smoothstep(-0.06, 0.02, uSunDir.y);
        #endif

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/** Two-tone cloud material: lit tops and shaded undersides, both coloured by the time of day. */
function createStorybookCloudMaterial(sunDir: THREE.Vector3): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
      uTop: { value: new THREE.Color(0.9, 0.89, 0.85) },
      uUnder: { value: new THREE.Color(0.56, 0.72, 0.9) },
      uLining: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uTop;
      uniform vec3 uUnder;
      uniform float uLining;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 n = normalize(vWorldNormal);
        float sunLit = dot(n, uSunDir) * 0.5 + 0.5;
        float topFactor = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
        float blend = smoothstep(0.22, 0.86, sunLit * 0.65 + topFactor * 0.35);
        vec3 col = mix(uUnder, uTop, blend);

        // Silver lining when looking toward the light
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float backLight = pow(max(dot(-viewDir, uSunDir), 0.0001), 4.0) * (1.0 - topFactor * 0.4);
        col += uTop * 0.16 * backLight * uLining;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/** Creates a custom GLSL stylized animated water shader with dual-wave sparkles, depth shading & shore foam! */
function createStylizedWaterMaterial(
  sunDir: THREE.Vector3,
  mode: 'lake' | 'pond' | 'fountain'
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: sunDir.clone().normalize() },
      uFogColor: { value: new THREE.Color(OVERWORLD_FOG_COLOR) },
      uFogNear: { value: OVERWORLD_FOG_NEAR },
      uFogFar: { value: OVERWORLD_FOG_FAR },
      uMode: { value: mode === 'lake' ? 0 : mode === 'pond' ? 1 : 2 },
      uLight: { value: new THREE.Color(1, 1, 1) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uMode;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        // Subtle vertical wave breathing on lake & pond
        float amp = uMode < 1.5 ? 0.035 : 0.015;
        wp.y += sin(wp.x * 0.85 + uTime * 1.6) * cos(wp.z * 0.75 + uTime * 1.2) * amp;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform float uMode;
      uniform vec3 uLight;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float hash21(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 q) {
        vec2 i = floor(q); vec2 f = fract(q);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float camDist = length(cameraPosition - vWorldPos);
        // Ripples calm down with distance so the far lake reads as one smooth sheet
        float near = 1.0 - smoothstep(18.0, 70.0, camDist);

        // Dual-direction scrolling stylized wave ripples, broken up by drifting noise
        float drift = vnoise(p * 0.35 + vec2(uTime * 0.12, -uTime * 0.09));
        float w1 = sin(p.x * 1.45 + p.y * 0.95 + uTime * 1.9 + drift * 3.0);
        float w2 = cos(p.x * 1.1 - p.y * 1.65 - uTime * 1.45 - drift * 2.4);
        float w3 = sin(p.x * 2.75 - p.y * 2.3 + uTime * 2.6 + drift * 4.0);
        float wave = (w1 + w2) * 0.5;
        float caustic = smoothstep(0.45, 0.95, sin(p.x * 1.9 + w2 * 0.7 + uTime * 1.4) * cos(p.y * 2.1 + w1 * 0.7 - uTime * 1.1)) * near;

        // Perturbed stylized water normal for sky fresnel & crisp specular sun sparkles
        vec3 n = normalize(vec3(
          (w1 * 0.09 + w3 * 0.05) * (0.35 + 0.65 * near),
          1.0,
          (w2 * 0.09 - w3 * 0.05) * (0.35 + 0.65 * near)
        ));
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(clamp(1.0 - max(dot(n, viewDir), 0.0), 0.0001, 1.0), 4.0);

        // Compute shoreline proximity & depth factor per water body
        float shoreDist = 10.0;
        if (uMode < 0.5) {
          // South Lake: visible beach edge ends at z ~= 21.95 (plus pier at x in [-10.2, -5.8], z <= 25.0)
          shoreDist = max(0.0, vWorldPos.z - 21.85);
          float pierMask = step(-10.6, vWorldPos.x) * step(vWorldPos.x, -5.4) * step(vWorldPos.z, 25.4);
          if (pierMask > 0.5) {
            float dxPier = min(abs(vWorldPos.x + 10.2), abs(vWorldPos.x + 5.8));
            float dzPier = max(0.0, 25.1 - vWorldPos.z);
            shoreDist = min(shoreDist, min(dxPier, dzPier));
          }
        } else if (uMode < 1.5) {
          // Meadow Trail circular pond (UV centered at 0.5, 0.5, radius 0.5 -> ~3.25u)
          float rNorm = length(vUv - vec2(0.5)) * 2.0;
          shoreDist = max(0.0, (1.0 - rNorm) * 3.25);
        } else {
          // Crossroads Fountain circular basin
          float rNorm = length(vUv - vec2(0.5)) * 2.0;
          shoreDist = max(0.0, (1.0 - rNorm) * 1.25);
        }

        float depthT = smoothstep(0.0, 5.5, shoreDist);
        vec3 shallowAqua = vec3(0.20, 0.74, 0.78);
        vec3 deepTurquoise = vec3(0.05, 0.36, 0.72);
        vec3 farBlue = vec3(0.07, 0.30, 0.62);
        vec3 skyReflect = vec3(0.50, 0.76, 0.96);

        vec3 col = mix(shallowAqua, deepTurquoise, depthT);
        col = mix(col, farBlue, smoothstep(14.0, 60.0, shoreDist) * 0.6);
        // Slow bands of lighter and darker water, like wind crossing the lake
        float band = vnoise(p * vec2(0.05, 0.16) + vec2(uTime * 0.03, uTime * 0.05));
        col *= 0.9 + band * 0.22;
        col += vec3(0.08, 0.18, 0.20) * caustic * (1.0 - depthT * 0.45);
        col = mix(col, skyReflect, clamp(fresnel * 0.42, 0.0, 0.34));

        // Animated scalloped white shoreline foam bands
        float foamWave = sin(p.x * 2.4 + p.y * 2.1 + uTime * 2.4) * 0.22 + 0.22;
        float foamEdge = 1.0 - smoothstep(0.15, 0.82 + foamWave, shoreDist);
        float foamRipple = smoothstep(0.55, 0.92, sin(shoreDist * 5.2 - uTime * 2.8 + wave)) * (1.0 - smoothstep(0.6, 2.1, shoreDist));
        float foamMask = clamp(foamEdge * 0.88 + foamRipple * 0.42, 0.0, 1.0);
        col = mix(col, vec3(0.88, 0.94, 0.96), foamMask);

        // Crisp HDR sunlit specular wave sparkles (soft selective bloom glints!)
        vec3 halfVec = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(n, halfVec), 0.0001), 72.0);
        float glint = vnoise(p * 3.1 + vec2(uTime * 0.9, -uTime * 0.7)) * vnoise(p * 1.7 - vec2(uTime * 0.5, uTime * 0.4));
        float sparkle = smoothstep(0.52, 0.7, glint) * near;
        // A soft path of sunlight on the water, toward the sun
        vec2 sunXZ = normalize(uSunDir.xz + vec2(0.0001));
        float sunPath = pow(max(dot(normalize(-viewDir.xz), sunXZ), 0.0), 10.0) * clamp(uSunDir.y * 2.0, 0.0, 1.0);
        col += vec3(1.55, 1.45, 1.15) * (spec * 1.2 + sparkle * (0.10 + sunPath * 0.9 + spec * 1.1)) + vec3(0.9, 0.8, 0.55) * sunPath * 0.10;

        // Time of day: the unlit water follows the light that is left in the sky
        col *= uLight;

        // Distance atmospheric fog blend (matching scene.fog seamlessly!)
        float fogFactor = smoothstep(uFogNear, uFogFar, camDist);
        col = mix(col, uFogColor, fogFactor * 0.85);

        gl_FragColor = vec4(col, 0.95);
      }
    `,
  });
}

/**
 * Builds an organically feathered dirt trail ribbon with soft vertex-alpha edges
 * so paths blend seamlessly into sunlit grass instead of hard rectangular strips.
 */
/** A path with worn, grassy sides (the realistic picture eats into them where the alpha fades). */
export function buildFeatheredPathRibbon(
  points: [number, number][],
  halfWidth: number,
  featherWidth: number,
  y: number,
  segments = 48,
  fadeEnd = 0
): THREE.BufferGeometry {
  const vec3s = points.map(([px, pz]) => new THREE.Vector3(px, y, pz));
  const curve = new THREE.CatmullRomCurve3(vec3s);
  const sampled = curve.getPoints(segments);
  if (REALISTIC) notePath(sampled, halfWidth + featherWidth * 0.4); // for the sound of steps

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let dist = 0;
  const total = fadeEnd ? curve.getLength() : 0;

  const offsets = [
    -(halfWidth + featherWidth),
    -halfWidth,
    halfWidth,
    halfWidth + featherWidth,
  ];
  const uVals = [0, 0.16, 0.84, 1.0];
  const alphas = [0.0, 1.0, 1.0, 0.0];

  for (let i = 0; i < sampled.length; i++) {
    const p = sampled[i];
    if (i > 0) dist += p.distanceTo(sampled[i - 1]);
    const prev = sampled[Math.max(0, i - 1)];
    const next = sampled[Math.min(sampled.length - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;

    const vCoord = dist * 0.24;
    const solid = fadeEnd ? Math.min(1, (total - dist) / fadeEnd) : 1; // a path that ends in the open thins out
    for (let k = 0; k < 4; k++) {
      positions.push(p.x + nx * offsets[k], y, p.z + nz * offsets[k]);
      uvs.push(uVals[k] * 1.4, vCoord);
      colors.push(1.0, 1.0, 1.0, alphas[k] * solid);
    }

    if (i < sampled.length - 1) {
      const row0 = i * 4;
      const row1 = (i + 1) * 4;
      for (let strip = 0; strip < 3; strip++) {
        indices.push(row0 + strip, row0 + strip + 1, row1 + strip);
        indices.push(row0 + strip + 1, row1 + strip + 1, row1 + strip);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Loose stones along both sides of a path, thicker in some places than in others. */
function trailPebbles(points: [number, number][], halfWidth: number): StoneSpot[] {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const roll = (k: number, n: number): number => {
    const v = Math.sin(k * 12.9898 + n * 78.233 + points[0][0] * 3.1 + points[0][1] * 1.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const out: StoneSpot[] = [];
  const n = Math.round(curve.getLength() * 9);
  const at = new THREE.Vector3(), dir = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const t = roll(i, 1);
    if (Math.sin(t * curve.getLength() * 1.1 + points[0][1]) + roll(i, 2) * 1.6 < 0.5) continue;
    curve.getPointAt(t, at);
    curve.getTangentAt(t, dir);
    const side = roll(i, 3) < 0.5 ? -1 : 1;
    const off = halfWidth + 0.42 + (roll(i, 4) + roll(i, 5) - 1) * 0.75;
    const x = at.x - dir.z * side * off, z = at.z + dir.x * side * off;
    const s = 0.022 + 0.075 * roll(i, 6) ** 2.4;
    out.push({ x, y: getGroundHeight(x, z) + 0.03 + s * 0.25, z, sx: s * (0.9 + 0.5 * roll(i, 7)), sy: s * (0.55 + 0.3 * roll(i, 8)), sz: s, turn: roll(i, 9) * 6.28, moss: 0.1 });
  }
  return out;
}

/** Merges multiple non-indexed or indexed BufferGeometries sharing position/normal/uv into one BufferGeometry. */
function mergeSimpleGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) {
    totalVerts += g.getAttribute('position').count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset = 0;
  for (const g of nonIndexed) {
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const norm = g.getAttribute('normal') as THREE.BufferAttribute;
    const uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined;
    const count = pos.count;

    positions.set(pos.array as Float32Array, offset * 3);
    if (norm) {
      normals.set(norm.array as Float32Array, offset * 3);
    }
    if (uv) {
      uvs.set(uv.array as Float32Array, offset * 2);
    }
    offset += count;
    if (!geos.includes(g)) g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return merged;
}

/** Builds a flared sculpted tree trunk with organic spreading root buttresses. */
/** Foliage ball: `light` gives the 20-face version used for far-away trees on phones (same smooth shading). */
function foliageBall(light: boolean): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, light ? 0 : 1);
  // on a unit sphere the smooth normal of a corner is its own position
  if (light) g.setAttribute('normal', g.getAttribute('position').clone());
  return g;
}

function buildSculptedTrunkGeometry(light = false): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.66, 0.0),
    new THREE.Vector2(0.50, 0.24),
    new THREE.Vector2(0.38, 0.65),
    new THREE.Vector2(0.32, 1.35),
    new THREE.Vector2(0.28, 1.95),
    new THREE.Vector2(0.38, 2.32),
  ];
  const trunk = new THREE.LatheGeometry(profile, light ? 5 : 9);

  // Add 3 spreading root ridges around base
  const parts: THREE.BufferGeometry[] = [trunk];
  for (let i = 0; i < (light ? 0 : 3); i++) {
    const a = (i * Math.PI * 2) / 3 + 0.35;
    const rootCone = new THREE.ConeGeometry(0.24, 0.72, 6);
    rootCone.rotateZ(Math.PI * 0.36);
    rootCone.rotateY(a);
    rootCone.translate(Math.cos(a) * 0.42, 0.14, -Math.sin(a) * 0.42);
    parts.push(rootCone);
  }
  const merged = mergeSimpleGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

/** Builds a rich 3-cluster lower shaded foliage canopy geometry. */
function buildLowerCanopyGeometry(light = false): THREE.BufferGeometry {
  const clusters: [number, number, number, number, number, number][] = [
    [0.0, 2.48, 0.0, 1.48, 0.92, 1.48],
    [-0.78, 2.25, 0.56, 1.05, 0.76, 1.05],
    [0.82, 2.30, -0.45, 1.12, 0.78, 1.08],
  ];
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, y, z, sx, sy, sz] of clusters) {
    const g = foliageBall(light);
    g.scale(sx, sy, sz);
    g.translate(x, y, z);
    parts.push(g);
  }
  const merged = mergeSimpleGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

/** Builds a rich 2-cluster upper sunlit crown foliage geometry. */
function buildUpperCanopyGeometry(light = false): THREE.BufferGeometry {
  const clusters: [number, number, number, number, number, number][] = [
    [0.24, 3.45, 0.22, 1.14, 0.86, 1.12],
    [-0.45, 3.22, -0.35, 0.96, 0.76, 0.95],
  ];
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, y, z, sx, sy, sz] of clusters) {
    const g = foliageBall(light);
    g.scale(sx, sy, sz);
    g.translate(x, y, z);
    parts.push(g);
  }
  const merged = mergeSimpleGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

export function buildWorldEnvironment(textures: WorldTextureSet, town: Town | null = null): EnvironmentHandle {
  const root = new THREE.Group();
  root.name = 'WorldEnvironment';
  /** Computers grow real grass, flowers and stones; phones (and a failed download) keep the painted ones. */
  const realGround = groundPhotosReady();

  const rand = seededRand(4242);
  const ownedTextures: THREE.Texture[] = [];
  const shaderMaterials: THREE.ShaderMaterial[] = [];
  const windTimeUniform = { value: 0 };
  const cloudShadeUniform = { value: 0.2 };

  /** Places a ready-made piece from the model kit (buildings, rocks, props) into the world. */
  const addKit = (
    piece: string,
    x: number,
    z: number,
    scale: number | [number, number, number],
    rotY = 0,
    y = getGroundHeight(x, z)
  ): void => {
    if (town?.add(piece, x, y, z, scale, rotY)) return;
    const obj = getKitPiece(piece);
    if (typeof scale === 'number') obj.scale.setScalar(scale);
    else obj.scale.set(scale[0], scale[1], scale[2]);
    obj.position.set(x, y, z);
    obj.rotation.y = rotY;
    obj.traverse((o) => {
      // Geometry and material belong to the model library: never dispose them from here.
      o.userData.sharedAsset = true;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    root.add(obj);
  };

  const trackTex = (tex: THREE.CanvasTexture, rx: number, ry: number): THREE.CanvasTexture => {
    const c = cloneTex(tex, rx, ry);
    ownedTextures.push(c);
    return c;
  };

  const lampSpots: THREE.Vector3[] = [];
  let beamStrength = 1;

  // --- 1. GLSL Atmospheric Sky Dome & Two-Tone Storybook Clouds ---
  const skyMat = createAtmosphericSkyMaterial(OVERWORLD_SUN_DIR);
  shaderMaterials.push(skyMat);
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(245, 32, 20), skyMat);
  skyDome.position.set(-12, 0, -35);
  if (backdropReady()) {
    // the far range stands beyond the dome: draw the sky last, behind everything already drawn
    skyMat.defines.FAR_SKY = '';
    skyDome.renderOrder = 100;
  }
  root.add(skyDome);

  const clouds: CloudRecord[] = [];
  const cloudMat = createStorybookCloudMaterial(OVERWORLD_SUN_DIR);
  shaderMaterials.push(cloudMat);
  const cloudPuffGeo = new THREE.SphereGeometry(1, 12, 10);
  for (let i = 0; i < 22; i++) {
    const cg = new THREE.Group();
    const puffs = 4 + Math.floor(rand() * 3);
    // Each cloud is baked into ONE mesh (its puffs never move relative to each other).
    const puffParts: THREE.BufferGeometry[] = [];
    const puffMatrix = new THREE.Matrix4();
    for (let p = 0; p < puffs; p++) {
      const tNorm = puffs > 1 ? p / (puffs - 1) : 0.5;
      const arch = 1.0 - Math.abs(tNorm - 0.5) * 1.1;
      const r = (1.9 + rand() * 2.1) * (0.7 + arch * 0.45);
      puffMatrix.compose(
        new THREE.Vector3(
          (p - (puffs - 1) * 0.5) * 2.35,
          arch * 1.2 + (rand() - 0.5) * 0.5,
          (rand() - 0.5) * 1.8
        ),
        new THREE.Quaternion(),
        new THREE.Vector3(r * 1.5, r * 0.78, r * 1.15)
      );
      puffParts.push(cloudPuffGeo.clone().applyMatrix4(puffMatrix));
    }
    const cloudGeo = mergeGeometries(puffParts, false);
    for (const part of puffParts) part.dispose();
    cg.add(new THREE.Mesh(cloudGeo, cloudMat));
    cg.visible = !REALISTIC; // computers draw real cumulus in the sky itself
    const baseY = 27 + rand() * 14;
    cg.position.set(-105 + rand() * 195, baseY, -145 + rand() * 215);
    root.add(cg);
    clouds.push({
      group: cg,
      speed: 0.55 + rand() * 0.85,
      baseY,
      phase: rand() * Math.PI * 2,
    });
  }

  // --- 2. Distant Mountain Ranges, Rolling Emerald Foothills & Misty Pine Horizon ---
  const horizonGroup = new THREE.Group();
  horizonGroup.name = 'DistantHorizon';

  // Inner rolling emerald sunlit hills encircling the playable valley (zero flat map edges!)
  const hillGeo = new THREE.SphereGeometry(1, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const hillColors = [0x4c9e44, 0x56a84a, 0x438e42, 0x5fb04f];
  const hillMats = hillColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.94 }));

  const hillSpecs: [number, number, number, number, number][] = [
    // East rolling foothills (pushed past Tidewater Town and Ember Pass)
    [44, 4, 22, 10, 22],
    [40, -28, 16, 9, 12],
    [128, -30, 30, 15, 28],
    [130, -80, 30, 18, 28],
    [124, -128, 28, 20, 26],
    [30, -90, 11, 11, 10],
    [24, -140, 9, 13, 14],
    // West & South-West hills (framing Meadow Trail & Sunlit Forest)
    [-44, 6, 22, 11, 20],
    [-46, -24, 24, 14, 22],
    [-76, -42, 26, 16, 24],
    [-78, -68, 28, 18, 26],
    [-84, -94, 26, 17, 24],
    // North-East & North-West shoulders behind Crossroads / Stonecrest Hall
    [-38, -152, 22, 14, 14],
    [22, -106, 14, 16, 18],
    // Distant scenic bay headlands across the far South Lake
    [-68, 74, 34, 13, 24],
    [58, 72, 32, 12, 22],
    [-10, 96, 42, 10, 20],
  ];
  for (let i = 0; i < hillSpecs.length; i++) {
    const [hx, hz, rx, ry, rz] = hillSpecs[i];
    const hill = new THREE.Mesh(hillGeo, hillMats[i % hillMats.length]);
    hill.position.set(hx, -0.4, hz);
    hill.scale.set(rx, ry, rz);
    hill.receiveShadow = false;
    horizonGroup.add(hill);
  }

  // Outer towering misty mountain ring + dramatic rocky snow-dusted peaks behind Stonecrest Hall!
  const peakGeo = new THREE.ConeGeometry(1, 1, 7);
  peakGeo.translate(0, 0.5, 0);
  const snowCapGeo = new THREE.ConeGeometry(0.42, 0.36, 7);
  snowCapGeo.translate(0, 0.83, 0);

  const mistyMountainMat = new THREE.MeshStandardMaterial({ color: 0x67839c, roughness: 0.94 });
  const gymMountainMat = new THREE.MeshStandardMaterial({ color: 0x7a7066, roughness: 0.92 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xdfe8f0, roughness: 0.85 });

  // 360-degree outer alpine mountain ring
  const ringCenterX = 22;
  const ringCenterZ = -58;
  for (let i = 0; i < 34; i++) {
    const angle = (i / 34) * Math.PI * 2;
    const isNorthSector = Math.sin(angle) < -0.35; // Behind Stonecrest Hall!
    const isSouthBay = Math.sin(angle) > 0.55; // Far across South Lake!
    const dist = isSouthBay ? 150 + rand() * 24 : 136 + rand() * 30;
    const mx = ringCenterX + Math.cos(angle) * dist;
    const mz = ringCenterZ + Math.sin(angle) * dist;
    const radius = 22 + rand() * 22;
    const height = isNorthSector
      ? 42 + rand() * 28
      : isSouthBay
        ? 20 + rand() * 14
        : 28 + rand() * 22;

    const peak = new THREE.Mesh(peakGeo, isNorthSector ? gymMountainMat : mistyMountainMat);
    peak.position.set(mx, -2, mz);
    peak.scale.set(radius, height, radius * (0.85 + rand() * 0.3));
    peak.rotation.y = rand() * Math.PI;
    horizonGroup.add(peak);

    if (height > 38) {
      const cap = new THREE.Mesh(snowCapGeo, snowMat);
      cap.position.set(mx, -2, mz);
      cap.scale.copy(peak.scale);
      cap.rotation.y = peak.rotation.y;
      horizonGroup.add(cap);
    }
  }

  // Dramatic signature mountain crags rising directly behind Stonecrest Hall Summit!
  const northPeaks: [number, number, number, number][] = [
    [-22, -146, 18, 44],
    [0, -132, 30, 62],
    [12, -128, 20, 46],
    [-78, -126, 22, 38],
    [-52, -156, 22, 52],
    [70, -176, 30, 70],
    [100, -170, 26, 58],
    [118, -150, 22, 44],
  ];
  for (const [px, pz, r, h] of northPeaks) {
    const p = new THREE.Mesh(peakGeo, gymMountainMat);
    p.position.set(px, -1, pz);
    p.scale.set(r, h, r * 0.9);
    p.rotation.y = rand() * Math.PI;
    horizonGroup.add(p);

    const cap = new THREE.Mesh(snowCapGeo, snowMat);
    cap.position.set(px, -1, pz);
    cap.scale.copy(p.scale);
    cap.rotation.y = p.rotation.y;
    horizonGroup.add(cap);
  }

  // Instanced distant misty pine silhouettes lining the rolling foothills!
  const pinePositions: { x: number; y: number; z: number; s: number }[] = [];
  for (let i = 0; i < 150; i++) {
    const angle = rand() * Math.PI * 2;
    if (Math.sin(angle) > 0.42 && Math.abs(Math.cos(angle)) < 0.72) continue; // Keep South Lake open!
    const dist = 96 + rand() * 30;
    const px = ringCenterX + Math.cos(angle) * dist;
    const pz = ringCenterZ + Math.sin(angle) * dist;
    if (pz > 22) continue;
    if (px > 20 && px < 112 && pz < -30 && pz > -160) continue; // keep the eastern regions clear
    // Mistfen Marsh and Stormspire Hall: the pine keeps its place in the random sequence but is not drawn
    const inMarsh = px > -58 && px < -20 && pz < -64 && pz > -134;
    const size = 1.4 + rand() * 1.6;
    pinePositions.push({ x: px, y: 0, z: pz, s: inMarsh ? 0 : size });
  }
  const pineGeo = new THREE.ConeGeometry(1.15, 4.6, 6);
  pineGeo.translate(0, 2.3, 0);
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x2f6c47, roughness: 0.92 });
  const pineInst = new THREE.InstancedMesh(pineGeo, pineMat, pinePositions.length);
  const pineDummy = new THREE.Object3D();
  for (let i = 0; i < pinePositions.length; i++) {
    const pt = pinePositions[i];
    pineDummy.position.set(pt.x, pt.y, pt.z);
    pineDummy.rotation.set(0, rand() * Math.PI, 0);
    pineDummy.scale.setScalar(pt.s);
    pineDummy.updateMatrix();
    pineInst.setMatrixAt(i, pineDummy.matrix);
  }
  pineInst.instanceMatrix.needsUpdate = true;
  // Phones: the ring of hills and peaks is ~75 separate draws for a backdrop. Fold it into one
  // mesh per material (7 draws); it looks the same.
  if (isTouchDevice()) {
    const byMat = new Map<THREE.Material, THREE.Mesh[]>();
    for (const child of [...horizonGroup.children]) {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) continue;
      const list = byMat.get(mesh.material as THREE.Material);
      if (list) list.push(mesh);
      else byMat.set(mesh.material as THREE.Material, [mesh]);
    }
    for (const [mat, list] of byMat) {
      const parts = list.map((mesh) => {
        mesh.updateMatrix();
        return mesh.geometry.clone().applyMatrix4(mesh.matrix);
      });
      const merged = mergeGeometries(parts, false);
      for (const part of parts) part.dispose();
      if (!merged) continue;
      const out = new THREE.Mesh(merged, mat);
      out.receiveShadow = list[0].receiveShadow;
      out.castShadow = list[0].castShadow;
      out.userData.dynamic = true; // already merged: the static batch leaves it alone
      for (const mesh of list) horizonGroup.remove(mesh);
      horizonGroup.add(out);
    }
  }
  horizonGroup.add(pineInst);
  // computers with the realistic picture get real mountains instead (see realisticBackdrop.ts); the
  // painted ones above are still laid out, so every random placement after them stays the same
  if (!backdropReady()) root.add(horizonGroup);

  // --- 3. Connected Ground Terrain, Forest Floor, Organic Blended Trails & Plazas ---
  // The meadow stops at the south beach (z 21.4): beyond it lies the open lake.
  const meadowTex = trackTex(textures.grass, 38, 33);
  const meadowBump = trackTex(textures.grassBump, 38, 33);
  const mainGround = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 201.4),
    new THREE.MeshStandardMaterial({
      map: meadowTex,
      bumpMap: meadowBump,
      bumpScale: 0.035,
      roughness: 0.92,
    })
  );
  // A living meadow: broad patches of lighter and deeper green, drifting cloud shadows and
  // faint waves of wind brushing across the grass. All in the fragment shader, no extra draws.
  (mainGround.material as THREE.MeshStandardMaterial).onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTimeUniform;
    shader.uniforms.uCloudShade = cloudShadeUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMeadowPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMeadowPos = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWindTime;
        uniform float uCloudShade;
        varying vec2 vMeadowPos;
        float meadowHash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
        float meadowNoise(vec2 q) {
          vec2 i = floor(q); vec2 f = fract(q);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(meadowHash(i), meadowHash(i + vec2(1.0, 0.0)), f.x), mix(meadowHash(i + vec2(0.0, 1.0)), meadowHash(i + vec2(1.0, 1.0)), f.x), f.y);
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          float tone = meadowNoise(vMeadowPos * 0.09) * 0.65 + meadowNoise(vMeadowPos * 0.31 + 7.0) * 0.35;
          diffuseColor.rgb *= mix(vec3(0.86, 0.93, 0.80), vec3(1.10, 1.07, 0.92), tone);
          float gust = meadowNoise(vec2(vMeadowPos.x * 0.22 + vMeadowPos.y * 0.10 - uWindTime * 0.55, vMeadowPos.y * 0.07 + uWindTime * 0.08));
          diffuseColor.rgb *= 1.0 + smoothstep(0.62, 0.9, gust) * 0.10;
          float cloud = meadowNoise(vMeadowPos * 0.028 + vec2(uWindTime * 0.022, uWindTime * 0.012)) * 0.7
                      + meadowNoise(vMeadowPos * 0.07 + vec2(uWindTime * 0.03, -uWindTime * 0.01)) * 0.3;
          diffuseColor.rgb *= 1.0 - smoothstep(0.5, 0.72, cloud) * uCloudShade;
        }`
      );
  };
  (mainGround.material as THREE.MeshStandardMaterial).customProgramCacheKey = () => 'living-meadow';
  mainGround.rotation.x = -Math.PI / 2;
  mainGround.position.set(-14, 0, -79.3);
  mainGround.receiveShadow = true;
  root.add(mainGround);

  // Sunlit Forest emerald woodland floor
  const forestFloorTex = trackTex(textures.forestGrass, 9, 7);
  const forestFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 28),
    new THREE.MeshStandardMaterial({
      map: forestFloorTex,
      bumpMap: trackTex(textures.grassBump, 9, 7),
      bumpScale: 0.04,
      roughness: 0.94,
    })
  );
  forestFloor.rotation.x = -Math.PI / 2;
  forestFloor.position.set(-41, 0.024, -56);
  forestFloor.receiveShadow = true;
  root.add(forestFloor);

  // Organically feathered 512px pebbled dirt trails with bump relief!
  const dirtMat = new THREE.MeshStandardMaterial({
    map: trackTex(textures.dirtTrail, 1, 1),
    bumpMap: trackTex(textures.dirtBump, 1, 1),
    bumpScale: 0.065,
    vertexColors: true,
    transparent: true,
    roughness: 0.9,
    depthWrite: false,
  });

  /** Stones of the realistic picture (computers only), collected while the valley is laid out. */
  const stones: StoneSpot[] = [];
  const addFeatheredTrail = (pts: [number, number][], halfW: number, y: number, segs: number, fadeEnd = 0) => {
    if (realGround) stones.push(...trailPebbles(pts, halfW));
    const mesh = new THREE.Mesh(buildFeatheredPathRibbon(pts, halfW, 0.72, y, segs, realGround ? fadeEnd : 0), dirtMat);
    mesh.receiveShadow = true;
    root.add(mesh);
  };

  addFeatheredTrail(
    [
      [0, 19.6],
      [0, 12],
      [0, 7.5],
      [0, 0],
      [0, -6.5],
    ],
    2.1,
    0.032,
    24
  );
  addFeatheredTrail(
    [
      [-11.5, 7.8],
      [-5, 7.8],
      [0, 7.8],
      [5, 7.8],
      [11.5, 7.8],
    ],
    1.6,
    0.03,
    20
  );
  addFeatheredTrail(
    [
      [0, 18.4],
      [4.5, 18.6],
      [10, 18.6],
    ],
    1.45,
    0.031,
    14
  );
  addFeatheredTrail(
    [
      [0, 18.6],
      [-4.5, 18.9],
      [-8, 19.5],
    ],
    1.3,
    0.031,
    12
  );
  addFeatheredTrail(
    [
      [0, -6],
      [0.4, -12.5],
      [-0.3, -19.5],
      [0.5, -26.5],
      [-0.4, -33.5],
      [0.2, -39.5],
      [0, -45.5],
    ],
    1.85,
    0.034,
    46
  );
  addFeatheredTrail(
    [
      [-20, -56],
      [-26, -55.4],
      [-32, -56.1],
      [-37.5, -56.4],
    ],
    1.5,
    0.036,
    22,
    2.6
  );

  // Rounded trail-border curb stones & wooden trail guideposts so paths feel handcrafted!
  const trailStoneCoords: [number, number][] = [
    // Willowbrook lane bends
    [-2.5, 10.5], [2.5, 10.5], [-2.5, 4.2], [2.5, 4.2], [-2.5, -2.5], [2.5, -2.5],
    [-6.2, 9.7], [6.2, 9.7], [-2.2, 16.5], [3.0, 19.9],
    // Meadow Trail winding trail edges
    [-2.2, -9.8], [2.5, -13.0], [-2.4, -16.5], [2.4, -22.2], [-2.1, -24.0],
    [2.6, -28.0], [-2.3, -31.5], [2.2, -36.5], [-2.2, -41.0], [2.4, -41.5],
    // Sunlit Forest trail edges
    [-25.2, -57.8], [-28.5, -53.8], [-31.5, -58.2], [-34.5, -54.0],
  ];
  const curbRockGeo = new THREE.DodecahedronGeometry(0.28, 1);
  curbRockGeo.scale(1.25, 0.56, 1.05);
  const curbRockMat = new THREE.MeshStandardMaterial({
    color: 0x9b9485,
    bumpMap: textures.stoneBump,
    bumpScale: 0.04,
    roughness: 0.9,
  });
  const trailRockInst = new THREE.InstancedMesh(curbRockGeo, curbRockMat, trailStoneCoords.length);
  trailRockInst.castShadow = true;
  trailRockInst.receiveShadow = true;
  const rockDummy = new THREE.Object3D();
  for (let i = 0; i < trailStoneCoords.length; i++) {
    const [rx, rz] = trailStoneCoords[i];
    rockDummy.position.set(rx, 0.08, rz);
    rockDummy.rotation.set(0, rand() * Math.PI, 0);
    rockDummy.scale.setScalar(0.75 + rand() * 0.55);
    rockDummy.updateMatrix();
    trailRockInst.setMatrixAt(i, rockDummy.matrix);
    const s = rockDummy.scale.x;
    stones.push({ x: rx, y: 0.05, z: rz, sx: 0.33 * s, sy: 0.24 * s, sz: 0.28 * s, turn: rockDummy.rotation.y, moss: 0.35 + 0.3 * s });
  }
  trailRockInst.instanceMatrix.needsUpdate = true;
  if (!realGround) root.add(trailRockInst);

  // Charming wooden trail guideposts with tiny warm glowing trail lanterns along key bends
  const trailPostMat = new THREE.MeshStandardMaterial({
    color: 0x7b512c,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.85,
  });
  const warmTrailLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c8,
    emissive: 0xffba42,
    emissiveIntensity: 1.95,
    roughness: 0.25,
  });
  const trailPostCoords: [number, number][] = [
    [-2.7, -5.0],
    [2.7, -5.0],
    [-2.4, -22.2],
    [2.5, -39.5],
    [-25.4, -58.0],
  ];
  for (const [px, pz] of trailPostCoords) {
    lampSpots.push(new THREE.Vector3(px, getGroundHeight(px, pz) + 1.5, pz));
    if (town) {
      town.craft(px, getGroundHeight(px, pz), pz, 0, (b) => trailPost(b, px < 0 ? 1 : -1));
      continue;
    }
    const pg = new THREE.Group();
    pg.position.set(px, getGroundHeight(px, pz), pz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.55, 7), trailPostMat);
    post.position.y = 0.78;
    post.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.08), trailPostMat);
    arm.position.set(px < 0 ? 0.16 : -0.16, 1.44, 0);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), warmTrailLampMat);
    lamp.position.set(px < 0 ? 0.32 : -0.32, 1.32, 0);
    pg.add(post, arm, lamp);
    root.add(pg);
  }

  // Crossroads Town Cobblestone Plaza with 512px bump map!
  const cobbleTex = trackTex(textures.cobblestone, 9, 5.5);
  const cobbleBump = trackTex(textures.cobbleBump, 9, 5.5);
  const plazaMat = new THREE.MeshStandardMaterial({
    map: cobbleTex,
    bumpMap: cobbleBump,
    bumpScale: 0.08,
    roughness: 0.84,
  });
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(36, 0.09, 20), plazaMat);
  plaza.position.set(0, 0.02, -55.5);
  plaza.receiveShadow = true;
  root.add(plaza);

  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xb8ae9c,
    bumpMap: textures.stoneBump,
    bumpScale: 0.05,
    roughness: 0.85,
  });
  const northRoadCobble = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.09, 4.5), plazaMat);
  northRoadCobble.position.set(0, 0.02, -66.5);
  northRoadCobble.receiveShadow = true;
  root.add(northRoadCobble);

  // Plaza benches
  const benchWoodMat = new THREE.MeshStandardMaterial({
    color: 0x9e6636,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.78,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x3a424d, roughness: 0.45, metalness: 0.65 });
  const benchSpots: [number, number, number][] = [
    [-6.2, -62.5, 0],
    [6.2, -62.5, 0],
  ];
  for (const [bx, bz, rot] of benchSpots) {
    const bg = new THREE.Group();
    bg.position.set(bx, 0.06, bz);
    bg.rotation.y = rot;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.52), benchWoodMat);
    seat.position.y = 0.44;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.36, 0.08), benchWoodMat);
    back.position.set(0, 0.72, -0.22);
    back.rotation.x = -0.15;
    for (const lx of [-0.75, 0.75]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.46), ironMat);
      leg.position.set(lx, 0.22, 0);
      bg.add(leg);
    }
    bg.add(seat, back);
    bg.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    root.add(bg);
  }

  // --- 4. Custom GLSL Stylized Animated Water (South Lake & Meadow Trail Pond) ---
  // computers with the realistic picture get mirroring water (rendering/realisticWater.ts)
  const makeWater = REALISTIC ? createRealisticWaterMaterial : createStylizedWaterMaterial;
  const lakeWaterMat = makeWater(OVERWORLD_SUN_DIR, 'lake');
  const pondWaterMat = makeWater(OVERWORLD_SUN_DIR, 'pond');
  const fountainWaterMat = makeWater(OVERWORLD_SUN_DIR, 'fountain');
  shaderMaterials.push(lakeWaterMat, pondWaterMat, fountainWaterMat);

  // Expansive sunlit South Bay Lake stretching out toward the misty southern bay headlands!
  const southLakeGeo = new THREE.PlaneGeometry(300, 96, 72, 32);
  const southLake = new THREE.Mesh(southLakeGeo, lakeWaterMat);
  southLake.rotation.x = -Math.PI / 2;
  southLake.position.set(-14, -0.02, 68.5);
  root.add(southLake);
  if (REALISTIC) registerWaterArea({ box: new THREE.Box3(new THREE.Vector3(-164, -0.2, 20.5), new THREE.Vector3(136, 0.2, 116.5)), mat: lakeWaterMat });

  // Warm sandy shoreline beach
  const sandMat = new THREE.MeshStandardMaterial({
    color: 0xe0cc9b,
    bumpMap: trackTex(textures.dirtBump, 10, 1),
    bumpScale: 0.03,
    roughness: 0.92,
  });
  const southBeach = new THREE.Mesh(new THREE.BoxGeometry(72, 0.12, 2.3), realGround ? shoreSand('(21.35 - w.y)', null) : sandMat);
  southBeach.position.set(0, -0.02, 20.8);
  southBeach.receiveShadow = true;
  root.add(southBeach);

  // White picket fence bordering the south shoreline
  const fenceMat = new THREE.MeshStandardMaterial({
    map: trackTex(textures.whiteFence, 2, 1),
    roughness: 0.68,
  });
  const addFenceRun = (xStart: number, xEnd: number, z: number) => {
    const length = xEnd - xStart;
    if (length <= 0.4) return;
    if (town) {
      town.craft(0, 0, z, 0, (b) => railFence(b, xStart, xEnd));
      return;
    }
    const midX = (xStart + xEnd) * 0.5;
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(length, 0.1, 0.08), fenceMat);
    railTop.position.set(midX, 0.72, z);
    const railBot = new THREE.Mesh(new THREE.BoxGeometry(length, 0.1, 0.08), fenceMat);
    railBot.position.set(midX, 0.32, z);
    railTop.castShadow = true;
    railBot.castShadow = true;
    root.add(railTop, railBot);

    const picketCount = Math.max(2, Math.floor(length / 0.45));
    const picketGeo = new THREE.BoxGeometry(0.14, 0.92, 0.09);
    const picketTipGeo = new THREE.ConeGeometry(0.1, 0.16, 4);
    for (let i = 0; i <= picketCount; i++) {
      const px = xStart + (i / picketCount) * length;
      const picket = new THREE.Mesh(picketGeo, fenceMat);
      picket.position.set(px, 0.46, z);
      picket.castShadow = true;
      picket.receiveShadow = true;
      const tip = new THREE.Mesh(picketTipGeo, fenceMat);
      tip.rotation.y = Math.PI / 4;
      tip.position.set(px, 0.99, z);
      root.add(picket, tip);
    }
  };
  addFenceRun(-22.4, -10.3, 20.15);
  addFenceRun(-5.7, 22.4, 20.15);

  // Warm planked Wooden Pier with bump relief & twin glowing HDR pier lanterns!
  const pierGroup = new THREE.Group();
  const pierDeckMat = new THREE.MeshStandardMaterial({
    map: trackTex(textures.woodPlanks, 1.8, 2.5),
    bumpMap: trackTex(textures.woodBump, 1.8, 2.5),
    bumpScale: 0.065,
    roughness: 0.76,
  });
  const pilingMat = new THREE.MeshStandardMaterial({
    map: textures.treeBark,
    bumpMap: textures.barkBump,
    bumpScale: 0.06,
    color: 0x7c5534,
    roughness: 0.85,
  });
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 5.8), pierDeckMat);
  pierDeck.position.set(-8, 0.09, 22.1);
  pierDeck.castShadow = true;
  pierDeck.receiveShadow = true;
  pierGroup.add(pierDeck);

  for (const px of [-9.9, -6.1]) {
    for (const pz of [20.3, 22.4, 24.7]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.48, 8), pilingMat);
      post.position.set(px, 0.44, pz);
      post.castShadow = true;
      pierGroup.add(post);
    }
    const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 4.4), pilingMat);
    sideBeam.position.set(px, 0.88, 22.5);
    pierGroup.add(sideBeam);

    // Twin warm glowing HDR pier lanterns at the end of the dock!
    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 6), ironMat);
    lanternCap.position.set(px, 1.44, 24.7);
    const pierLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.28, 8), warmTrailLampMat);
    pierLantern.position.set(px, 1.25, 24.7);
    pierGroup.add(lanternCap, pierLantern);
  }
  const pierLight = new THREE.PointLight(0xffc966, 2.2, 9.5);
  pierLight.position.set(-8, 1.8, 24.7);
  if (town) town.shine(-8, 1.8, 24.7, 0xffc27a, 14, 9);
  else pierGroup.add(pierLight);
  root.add(pierGroup);

  // Meadow Trail Western Pond (WORLD_LAYOUT.ponds[1]) with GLSL water, lotus flowers & cattails!
  const pondDef = WORLD_LAYOUT.ponds[1];
  const pondGroup = new THREE.Group();
  pondGroup.position.set(pondDef.x, 0, pondDef.z);

  const pondWater = new THREE.Mesh(new THREE.CircleGeometry(3.25, 28), pondWaterMat);
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.position.y = 0.04;
  pondGroup.add(pondWater);
  if (REALISTIC) {
    registerWaterArea({
      box: new THREE.Box3(new THREE.Vector3(pondDef.x - 3.3, -0.2, pondDef.z - 3.3), new THREE.Vector3(pondDef.x + 3.3, 0.2, pondDef.z + 3.3)),
      mat: pondWaterMat,
    });
  }

  const rimRockMat = new THREE.MeshStandardMaterial({
    color: 0x8a8578,
    bumpMap: textures.stoneBump,
    bumpScale: 0.05,
    roughness: 0.9,
  });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = 3.25 + (rand() - 0.5) * 0.25;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38 + rand() * 0.24, 0), rimRockMat);
    rock.scale.set(1.2, 0.52, 1.1);
    rock.position.set(Math.cos(a) * r, 0.12, Math.sin(a) * r);
    rock.rotation.y = rand() * Math.PI;
    rock.castShadow = true;
    rock.receiveShadow = true;
    if (realGround) {
      const size = (rock.geometry as THREE.DodecahedronGeometry).parameters.radius;
      stones.push({ x: pondDef.x + rock.position.x, y: 0.08, z: pondDef.z + rock.position.z, sx: size * 1.15, sy: size * 0.62, sz: size * 1.05, turn: rock.rotation.y, moss: 0.62 });
    } else pondGroup.add(rock);
  }

  // Sculpted floating lily pads + multi-petal pink lotus blossoms
  const lilyMat = new THREE.MeshStandardMaterial({ color: REALISTIC ? 0x47703a : 0x42a44c, roughness: REALISTIC ? 0.38 : 0.62 });
  const lotusPetalMat = new THREE.MeshStandardMaterial({ color: 0xff86a8, roughness: 0.45 });
  const lotusCenterMat = new THREE.MeshStandardMaterial({
    color: 0xffdf6b,
    emissive: 0xffc436,
    emissiveIntensity: 0.5,
  });
  const lilyCoords: [number, number, boolean][] = [
    [-1.1, -0.8, true],
    [1.3, 0.9, false],
    [-0.4, 1.4, true],
    [0.9, -1.2, true],
  ];
  for (const [lx, lz, hasFlower] of lilyCoords) {
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.04, 14, 1, false, 0.32, Math.PI * 1.82),
      lilyMat
    );
    pad.position.set(lx, 0.075, lz);
    pad.rotation.y = rand() * Math.PI * 2;
    if (realGround) {
      meadowState.pads.push({ x: pondDef.x + lx, y: 0.05, z: pondDef.z + lz, bloom: hasFlower });
      continue;
    }
    pondGroup.add(pad);
    if (hasFlower) {
      const lotusG = new THREE.Group();
      lotusG.position.set(lx, 0.12, lz);
      for (let p = 0; p < 6; p++) {
        const pa = (p / 6) * Math.PI * 2;
        const pet = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 5), lotusPetalMat);
        pet.position.set(Math.cos(pa) * 0.1, 0.05, Math.sin(pa) * 0.1);
        pet.rotation.z = -Math.cos(pa) * 0.55;
        pet.rotation.x = Math.sin(pa) * 0.55;
        lotusG.add(pet);
      }
      const stamen = new THREE.Mesh(new THREE.SphereGeometry(0.065, 7, 7), lotusCenterMat);
      stamen.position.y = 0.06;
      lotusG.add(stamen);
      pondGroup.add(lotusG);
    }
  }

  // Lakeside cattail reeds framing the western rim
  const reedStemMat = new THREE.MeshStandardMaterial({ color: 0x458b3c, roughness: 0.85 });
  const cattailTopMat = new THREE.MeshStandardMaterial({ color: 0x6b4322, roughness: 0.9 });
  for (const a of [2.1, 2.5, 2.9, 3.6, 4.1]) {
    const rx = Math.cos(a) * 3.05;
    const rz = Math.sin(a) * 3.05;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 1.35, 5), reedStemMat);
    stem.position.set(rx, 0.68, rz);
    stem.rotation.z = (rand() - 0.5) * 0.18;
    const top = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.22, 4, 6), cattailTopMat);
    top.position.set(rx, 1.25, rz);
    if (!realGround) pondGroup.add(stem, top);
  }
  // computers: clumps in the shallows and behind the stones (waterside.ts), open towards the trail
  if (realGround) {
    for (const [a, r] of [[1.75, 2.7], [2.15, 2.55], [2.5, 2.75], [2.95, 2.5], [3.35, 2.7], [3.8, 2.6], [4.2, 2.7], [4.55, 2.75], [2.0, 4.05], [2.75, 4.1], [3.6, 4.15], [4.35, 4.0]]) {
      meadowState.reeds.push({ x: pondDef.x + Math.cos(a) * r, y: r > 3.2 ? 0.02 : -0.02, z: pondDef.z + Math.sin(a) * r, r: 0.3 });
    }
  }
  root.add(pondGroup);

  // --- 5. Crossroads Town Central Flower Fountain (0, -56) ---
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(0, 0.06, -56);
  const fStoneMat = new THREE.MeshStandardMaterial({
    color: 0xd4cdc0,
    bumpMap: textures.stoneBump,
    bumpScale: 0.045,
    roughness: 0.72,
  });

  const outerBasin = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 0.54, 14), fStoneMat);
  outerBasin.position.y = 0.27;
  outerBasin.castShadow = true;
  outerBasin.receiveShadow = true;
  if (!town) fountainGroup.add(outerBasin);

  const basinWater = new THREE.Mesh(new THREE.CircleGeometry(1.24, 20), fountainWaterMat);
  basinWater.rotation.x = -Math.PI / 2;
  basinWater.position.y = 0.5;
  fountainGroup.add(basinWater);

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.38, 1.3, 12), fStoneMat);
  pedestal.position.y = 0.74;
  pedestal.castShadow = true;
  if (!town) fountainGroup.add(pedestal);

  const upperBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.32, 0.28, 14), fStoneMat);
  upperBowl.position.y = 1.28;
  upperBowl.castShadow = true;
  if (!town) fountainGroup.add(upperBowl);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), fStoneMat);
  finial.position.y = 1.6;
  if (!town) fountainGroup.add(finial);
  if (town) {
    town.craft(0, 0.06, -56, 0, fountain);
    const bowlWater = new THREE.Mesh(new THREE.CircleGeometry(0.69, 24), fountainWaterMat);
    bowlWater.rotation.x = -Math.PI / 2;
    bowlWater.position.y = 1.475;
    fountainGroup.add(bowlWater, fallingWater(0.785, 1.50, 0.90, 0.51));
  }

  const fountainDrops: { mesh: THREE.Mesh; angle: number; phase: number }[] = [];
  const dropMat = new THREE.MeshBasicMaterial({ color: 0xcdf4ff, transparent: true, opacity: 0.85 });
  const dropGeo = new THREE.SphereGeometry(town ? 0.018 : 0.065, 6, 6);
  for (let i = 0; i < 16; i++) {
    const drop = new THREE.Mesh(dropGeo, dropMat);
    fountainGroup.add(drop);
    fountainDrops.push({
      mesh: drop,
      angle: (i / 16) * Math.PI * 2,
      phase: (i % 4) * 0.25,
    });
  }

  const fRingColors = [0xf26382, 0xf2c94c, 0x62dfd2, 0xf4f2e8, 0xf59624];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const petal = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.14, 0),
      new THREE.MeshStandardMaterial({ color: fRingColors[i % fRingColors.length], roughness: 0.58 })
    );
    petal.position.set(Math.cos(a) * 1.58, 0.14, Math.sin(a) * 1.58);
    if (!town) fountainGroup.add(petal);
  }
  root.add(fountainGroup);

  // --- 6. Animated Swaying Wind-Wave Tall Grass Patches (All 8 Patches) ---
  const grassClumps: GrassClumpRecord[] = [];
  const grassPadMat = new THREE.MeshStandardMaterial({ color: 0x226630, roughness: 0.95 });
  // computers grow real blades in the valley's patches (realisticGrass.ts); the island keeps these
  const paintedPatch = (z: number): boolean => !realGround || z > 200;

  for (const patch of WORLD_LAYOUT.grassPatches) {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(patch.w + 0.4, patch.d + 0.4), grassPadMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(patch.x, 0.04, patch.z);
    pad.receiveShadow = true;
    if (paintedPatch(patch.z)) root.add(pad);

    // Denser lush clumps for third-person immersion!
    const spacing = 0.72;
    const cols = Math.max(4, Math.floor(patch.w / spacing));
    const rows = Math.max(4, Math.floor(patch.d / spacing));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const fx = patch.x - patch.w * 0.5 + (c + 0.5) * (patch.w / cols) + (rand() - 0.5) * 0.34;
        const fz = patch.z - patch.d * 0.5 + (r + 0.5) * (patch.d / rows) + (rand() - 0.5) * 0.34;
        const clump: GrassClumpRecord = {
          x: fx,
          y: getGroundHeight(fx, fz) + 0.02,
          z: fz,
          rotY: rand() * Math.PI,
          scale: 0.88 + rand() * 0.38,
          phase: fx * 0.28 + fz * 0.22 + rand() * 0.8,
          rustle: 0,
          pushX: 0,
          pushZ: 0,
        };
        if (paintedPatch(patch.z)) grassClumps.push(clump);
      }
    }
  }

  // Also sprinkle decorative non-encounter meadow grass tufts hugging dirt trail bends!
  const trailTuftSpots: [number, number][] = [
    [-2.6, 13.5], [2.6, 13.5], [-2.8, 1.2], [2.8, 1.2], [-2.5, -8.2],
    [2.6, -15.5], [-2.5, -25.0], [2.7, -33.5], [-2.6, -42.2], [-26.2, -57.2],
  ];
  for (const [tx, tz] of trailTuftSpots) {
    for (let k = 0; k < 3; k++) {
      const fx = tx + (rand() - 0.5) * 0.8;
      const fz = tz + (rand() - 0.5) * 0.8;
      const tuft: GrassClumpRecord = {
        x: fx,
        y: getGroundHeight(fx, fz) + 0.02,
        z: fz,
        rotY: rand() * Math.PI,
        scale: 0.58 + rand() * 0.22,
        phase: fx * 0.3 + fz * 0.2,
        rustle: 0,
        pushX: 0,
        pushZ: 0,
      };
      if (paintedPatch(fz)) grassClumps.push(tuft);
    }
  }

  const bladeH = 0.96;
  const bladeW = 0.98;
  const planeA = new THREE.PlaneGeometry(bladeW, bladeH);
  planeA.translate(0, bladeH * 0.5, 0);
  const planeB = new THREE.PlaneGeometry(bladeW, bladeH);
  planeB.rotateY(Math.PI / 2);
  planeB.translate(0, bladeH * 0.5, 0);
  const crossedGrassGeo = mergeTwoPlaneGeos(planeA, planeB);
  planeA.dispose();
  planeB.dispose();

  const tallGrassMat = new THREE.MeshStandardMaterial({
    map: textures.tallGrassBlade,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });

  const tallGrassMesh = new THREE.InstancedMesh(crossedGrassGeo, tallGrassMat, grassClumps.length);
  tallGrassMesh.castShadow = false;
  tallGrassMesh.receiveShadow = true;
  root.add(tallGrassMesh);

  const leafParticles: LeafBurstParticle[] = [];
  const leafGeo = REALISTIC ? new THREE.PlaneGeometry(0.12, 0.016) : new THREE.PlaneGeometry(0.24, 0.14);
  const leafMat = new THREE.MeshStandardMaterial({
    color: REALISTIC ? 0x6f9440 : 0x62d64c,
    side: THREE.DoubleSide,
    roughness: 0.6,
  });

  // --- 7. Three One-Way South Jumping Ledges (Meadow Trail) ---
  const ledgeDirtMat = new THREE.MeshStandardMaterial({
    color: 0x8a5e34,
    map: trackTex(textures.dirtTrail, 2.5, 0.8),
    bumpMap: trackTex(textures.dirtBump, 2.5, 0.8),
    bumpScale: 0.07,
    roughness: 0.92,
  });
  const ledgeCapMat = new THREE.MeshStandardMaterial({
    color: 0x5eb447,
    map: trackTex(textures.grass, 2.5, 0.8),
    bumpMap: trackTex(textures.grassBump, 2.5, 0.8),
    bumpScale: 0.04,
    roughness: 0.85,
  });
  const ledgeTurfMat = new THREE.MeshStandardMaterial({ map: trackTex(textures.grass, 2.5, 0.8), roughness: 0.92 });
  if (realGround) ledgeDirtMat.userData.steep = true;
  const ledgeShadowMat = new THREE.MeshBasicMaterial({
    color: 0x281e10,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  for (const ledge of WORLD_LAYOUT.ledges) {
    const lg = new THREE.Group();
    lg.position.set(ledge.x, 0, ledge.z);
    if (realGround) {
      // computers: a grown-over earth bank with stones at both ends
      const bank = earthBank(ledge.width, ledge.x + ledge.z);
      for (const [geo, mat] of [[bank.turf, ledgeTurfMat], [bank.soil, ledgeDirtMat]] as const) {
        const part = new THREE.Mesh(geo, mat);
        part.castShadow = true;
        part.receiveShadow = true;
        lg.add(part);
      }
      for (const [dx, dz, s] of [[-0.5, 0.18, 0.44], [0.5, 0.12, 0.4], [-0.5, 0.75, 0.2], [0.5, 0.7, 0.24], [-0.17, 0.62, 0.2], [0.23, 0.66, 0.15], [0.31, 0.72, 0.11]]) {
        stones.push({ x: ledge.x + dx * ledge.width, y: s * 0.32, z: ledge.z + dz, sx: s * 1.1, sy: s * 0.8, sz: s, turn: dx * 9 + ledge.z, moss: 0.6 });
      }
      root.add(lg);
      continue;
    }

    const dropShadow = new THREE.Mesh(new THREE.PlaneGeometry(ledge.width + 0.25, 0.72), ledgeShadowMat);
    dropShadow.rotation.x = -Math.PI / 2;
    dropShadow.position.set(0, 0.025, 0.46);
    lg.add(dropShadow);

    const ridgeShape = new THREE.Shape();
    ridgeShape.moveTo(-0.56, 0);
    ridgeShape.quadraticCurveTo(-0.22, 0.56, 0.28, 0.56);
    ridgeShape.quadraticCurveTo(0.56, 0.52, 0.52, 0);
    ridgeShape.closePath();

    const ridgeGeo = new THREE.ExtrudeGeometry(ridgeShape, {
      depth: ledge.width - 0.16,
      bevelEnabled: true,
      bevelSize: 0.08,
      bevelThickness: 0.08,
      bevelSegments: 2,
    });
    ridgeGeo.rotateY(-Math.PI / 2);
    ridgeGeo.translate((ledge.width - 0.16) * 0.5, 0, 0);
    const dirtMesh = new THREE.Mesh(ridgeGeo, ledgeDirtMat);
    dirtMesh.castShadow = true;
    dirtMesh.receiveShadow = true;
    lg.add(dirtMesh);

    const capMesh = new THREE.Mesh(new THREE.BoxGeometry(ledge.width, 0.15, 0.68), ledgeCapMat);
    capMesh.position.set(0, 0.56, -0.06);
    capMesh.castShadow = true;
    capMesh.receiveShadow = true;
    lg.add(capMesh);

    for (const sx of [-1, 1]) {
      const endBoulder = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 7), ledgeDirtMat);
      endBoulder.scale.set(0.85, 0.68, 1.15);
      endBoulder.position.set(sx * (ledge.width * 0.5), 0.22, 0.02);
      endBoulder.castShadow = true;
      lg.add(endBoulder);
    }

    root.add(lg);
  }

  // --- 8. Sunlit Forest: Diagonal Golden Sunbeams & HDR Glowing Moss Rocks ---
  const sunbeams: { mesh: THREE.Mesh; baseOpacity: number; phase: number }[] = [];
  const sunbeamSpots: [number, number, number][] = [
    [-29.5, -55.2, 2.2],
    [-35.0, -51.5, 2.4],
    [-40.5, -56.0, 2.8],
    [-45.5, -54.5, 2.5],
    [-34.2, -61.0, 2.3],
  ];
  for (let i = 0; i < sunbeamSpots.length; i++) {
    const [sx, sz, radius] = sunbeamSpots[i];
    const baseOpacity = 0.11 + rand() * 0.05;
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffe48c,
      transparent: true,
      opacity: baseOpacity,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.45, radius * 1.18, 17, 12, 1, true),
      beamMat
    );
    beam.position.set(sx + 1.8, 7.6, sz - 1.2);
    beam.rotation.z = -0.26;
    beam.rotation.x = 0.14;
    root.add(beam);
    sunbeams.push({ mesh: beam, baseOpacity, phase: i * 1.4 });
  }

  const mossRockMat = new THREE.MeshStandardMaterial({
    color: 0x566456,
    bumpMap: textures.stoneBump,
    bumpScale: 0.07,
    roughness: 0.92,
  });
  const glowMossMat = new THREE.MeshStandardMaterial({
    color: 0x8ef774,
    emissive: 0x4be06a,
    emissiveIntensity: 1.42,
    roughness: 0.45,
  });
  for (const [rx, rz, sc] of MOSS_BOULDERS) {
    const rg = new THREE.Group();
    rg.position.set(rx, 0, rz);
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75 * sc, 0), mossRockMat);
    boulder.scale.set(1.2, 0.72, 1.0);
    boulder.position.y = 0.34 * sc;
    boulder.rotation.y = rand() * Math.PI;
    boulder.castShadow = true;
    boulder.receiveShadow = true;
    rg.add(boulder);

    const mossCap = new THREE.Mesh(new THREE.SphereGeometry(0.55 * sc, 9, 7), glowMossMat);
    mossCap.scale.set(1.15, 0.38, 0.95);
    mossCap.position.set(0.06, 0.68 * sc, -0.05);
    rg.add(mossCap);
    if (realGround) {
      stones.push({ x: rx, y: 0.22 * sc, z: rz, sx: 0.95 * sc, sy: 0.72 * sc, sz: 0.8 * sc, turn: boulder.rotation.y, moss: 0.95, glow: 1 });
      stones.push({ x: rx + 0.95 * sc, y: 0.06, z: rz + 0.5 * sc, sx: 0.36 * sc, sy: 0.26 * sc, sz: 0.3 * sc, turn: rx, moss: 0.85, glow: 0.8 });
    } else root.add(rg);
  }
  const realStones = realGround ? createStones(stones) : null;
  if (realStones) root.add(realStones.group);

  // --- 9. Stonecrest Hall Summit: Grand Staircase, Canyon Cliffs, Emblem Arena, Dais & HDR Stone Lanterns ---
  const gymStoneMat = new THREE.MeshStandardMaterial({
    map: trackTex(textures.gymStone, 6, 5),
    bumpMap: trackTex(textures.stoneBump, 6, 5),
    bumpScale: 0.08,
    roughness: 0.86,
  });
  const gymStepMat = new THREE.MeshStandardMaterial({
    map: trackTex(textures.gymStone, 3, 1),
    bumpMap: trackTex(textures.stoneBump, 3, 1),
    bumpScale: 0.07,
    color: 0xc2b59e,
    roughness: 0.82,
  });

  const stairSteps = 8;
  for (let i = 0; i < stairSteps; i++) {
    const t = (i + 1) / stairSteps;
    const stepH = t * 1.2;
    const stepZ = -68.5 - (i + 0.5) * (4.0 / stairSteps);
    const stepMesh = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, stepH, 4.0 / stairSteps + 0.08),
      gymStepMat
    );
    stepMesh.position.set(0, stepH * 0.5, stepZ);
    stepMesh.castShadow = true;
    stepMesh.receiveShadow = true;
    root.add(stepMesh);
  }
  for (const sx of [-6.0, 6.0]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.9, 4.4), gymStepMat);
    wall.position.set(sx, 0.95, -70.5);
    wall.castShadow = true;
    wall.receiveShadow = true;
    root.add(wall);
  }

  const courtyard = new THREE.Mesh(new THREE.BoxGeometry(31.6, 1.2, 17.5), gymStoneMat);
  courtyard.position.set(0, 0.6, -81.0);
  courtyard.receiveShadow = true;
  root.add(courtyard);

  const emblemFloor = new THREE.Mesh(
    new THREE.CircleGeometry(5.6, 36),
    new THREE.MeshStandardMaterial({
      map: textures.gymEmblem,
      roughness: 0.78,
      transparent: true,
    })
  );
  emblemFloor.rotation.x = -Math.PI / 2;
  emblemFloor.position.set(0, 1.225, -81.8);
  emblemFloor.receiveShadow = true;
  if (!town) root.add(emblemFloor);
  town?.arena('stone', 0, 1.2, -81.8, 0.025);

  const daisSteps = 4;
  for (let i = 0; i < daisSteps; i++) {
    const t = (i + 1) / daisSteps;
    const h = 1.2 + t * 0.6;
    const sz = -89.5 - (i + 0.5) * (1.7 / daisSteps);
    const sm = new THREE.Mesh(new THREE.BoxGeometry(30.0, h, 1.7 / daisSteps + 0.08), gymStepMat);
    sm.position.set(0, h * 0.5, sz);
    sm.receiveShadow = true;
    root.add(sm);
  }

  const dais = new THREE.Mesh(new THREE.BoxGeometry(31.6, 1.8, 11.2), gymStoneMat);
  dais.position.set(0, 0.9, -96.8);
  dais.receiveShadow = true;
  root.add(dais);

  const runnerMat = new THREE.MeshStandardMaterial({ color: 0xb29052, roughness: 0.72 });
  const daisRunner = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.03, 4.2), runnerMat);
  daisRunner.position.set(0, 1.82, -93.1);
  daisRunner.receiveShadow = true;
  if (town) {
    const rug = wovenRug(2.9, 4.5);
    rug.position.set(0, 1.838, -93.1);
    root.add(rug);
  } else root.add(daisRunner);

  // Towering rocky canyon walls framing Stonecrest Hall Summit
  const cliffPieces = ['mountain_A', 'mountain_B', 'mountain_C', 'mountain_A_grass', 'mountain_B_grass', 'mountain_C_grass'];
  const placeCliffMass = (cx: number, cz: number, sx: number, sy: number, sz: number) => {
    const piece = cliffPieces[Math.floor(rand() * cliffPieces.length)];
    const turn = (Math.floor(rand() * 6) * Math.PI) / 3;
    const jitter = 0.94 + rand() * 0.12;
    addKit(piece, cx, cz, [sx * 1.2 * jitter, sy * 0.78, sz * 1.2 * jitter], turn, -0.3);
  };
  for (let z = -68; z >= -104; z -= 4.2) {
    placeCliffMass(-18.2 - rand() * 2.2, z, 3.8 + rand() * 1.4, 5.4 + rand() * 3.6, 3.8 + rand() * 1.2);
    placeCliffMass(18.2 + rand() * 2.2, z, 3.8 + rand() * 1.4, 5.4 + rand() * 3.6, 3.8 + rand() * 1.2);
  }
  for (let x = -20; x <= 20; x += 4.5) {
    const cz = -104.5 - rand() * 2.0;
    const sx = 4.2 + rand() * 1.5;
    const sy = 7.2 + rand() * 4.5;
    const sz = 4.2 + rand() * 1.5;
    // The castle keep fills the middle of the north wall
    if (Math.abs(x) < 9) {
      rand(); rand(); rand(); // keep the seeded layout of everything placed after this stable
      continue;
    }
    placeCliffMass(x, cz, sx, sy, sz);
  }
  for (const sx of [-9.5, -13.5, 9.5, 13.5]) {
    placeCliffMass(sx, -68.2, 2.8, 3.2 + rand() * 1.4, 2.2);
  }

  // Cliffs closing the west and north sides of Starfall Plateau and the west side of Crown Arena.
  // They use their own seed so nothing placed later in this file shifts.
  {
    const cliffRand = seededRand(7711);
    const cliff = (cx: number, cz: number, sx: number, sy: number, sz: number) => {
      const piece = cliffPieces[Math.floor(cliffRand() * cliffPieces.length)];
      const turn = (Math.floor(cliffRand() * 6) * Math.PI) / 3;
      addKit(piece, cx, cz, [sx * 1.2, sy * 0.78, sz * 1.2], turn, -0.3);
    };
    for (let z = -150; z <= -127; z += 4.4) cliff(32.6 - cliffRand() * 1.4, z, 3.6 + cliffRand(), 5 + cliffRand() * 4, 3.6 + cliffRand());
    for (let x = 37; x <= 69; x += 4.6) cliff(x, -151.2 - cliffRand() * 1.2, 3.6 + cliffRand(), 6 + cliffRand() * 5, 3.6 + cliffRand());
    for (let z = -122.5; z <= -101; z += 4.3) cliff(33.4 - cliffRand(), z, 3.0 + cliffRand() * 0.6, 4 + cliffRand() * 3, 3.2 + cliffRand());
    for (let z = -130.5; z <= -127.5; z += 3) cliff(69.6, z + 0.4, 1.6, 3.2 + cliffRand(), 1.5);
    for (let z = -146.5; z <= -143.5; z += 3) cliff(69.2, z, 1.6, 3.4 + cliffRand(), 1.5);
  }

  // HDR Glowing Stone Lanterns lining Stonecrest Hall Summit & Crossroads Town plaza
  const lanternCoreMat = new THREE.MeshStandardMaterial({
    color: 0xfff2bd,
    emissive: 0xffb338,
    emissiveIntensity: 2.0,
    roughness: 0.22,
  });
  const lanternCoords: [number, number][] = [
    [-6.0, -67.6],
    [6.0, -67.6],
    [-6.0, -73.0],
    [6.0, -73.0],
    [-8.5, -78.5],
    [8.5, -78.5],
    [-8.5, -86.5],
    [8.5, -86.5],
    [-6.2, -91.8],
    [6.2, -91.8],
    [-6.8, -50.2],
    [6.8, -50.2],
    [-6.8, -61.2],
    [6.8, -61.2],
  ];
  for (const [lx, lz] of lanternCoords) {
    const gy = getGroundHeight(lx, lz);
    lampSpots.push(new THREE.Vector3(lx, gy + 1.6, lz));
    if (town) {
      town.craft(lx, gy, lz, 0, stoneLantern);
      continue;
    }
    const lGroup = new THREE.Group();
    lGroup.position.set(lx, gy, lz);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.15, 6), curbMat);
    ped.position.y = 0.58;
    ped.castShadow = true;
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.36), lanternCoreMat);
    core.position.y = 1.36;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.38, 6), curbMat);
    cap.position.y = 1.74;
    cap.castShadow = true;

    lGroup.add(ped, core, cap);
    root.add(lGroup);
  }

  // --- 10. Wooden Signposts at EVERY WORLD_LAYOUT.signs Position ---
  const signPostMat = new THREE.MeshStandardMaterial({
    color: 0x764c26,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.85,
  });
  const signFaceMat = new THREE.MeshStandardMaterial({ map: textures.woodSign, roughness: 0.72 });
  for (const sign of WORLD_LAYOUT.signs) {
    const sy = getGroundHeight(sign.x, sign.z);
    if (town && sign.z < 200) {
      town.craft(sign.x, sy, sign.z, 0, signpost);
      continue;
    }
    const sg = new THREE.Group();
    sg.position.set(sign.x, sy, sign.z);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.35, 8), signPostMat);
    post.position.y = 0.68;
    post.castShadow = true;
    sg.add(post);

    const boardBack = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.78, 0.14), signPostMat);
    boardBack.position.set(0, 1.32, 0);
    boardBack.castShadow = true;
    sg.add(boardBack);

    const boardFront = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.68), signFaceMat);
    boardFront.position.set(0, 1.32, 0.08);
    sg.add(boardFront);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.1, 0.32), signPostMat);
    cap.position.set(0, 1.75, 0.02);
    cap.rotation.x = 0.15;
    cap.castShadow = true;
    sg.add(cap);

    root.add(sg);
  }

  // --- 10b. Set dressing from the model kit: wells, market tents, barrels, crates, training gear ---
  // [piece, x, z, scale, turn]. Pieces big enough to block the way have a matching entry in WORLD_LAYOUT.colliders.
  const dressing: [string, number, number, number, number][] = [
    // Willowbrook
    ['well_blue', -10, 13.6, 6, 0],
    ['barrel', -5.9, 3.6, 7, 0.4],
    ['crate_A_big', -5.7, 2.3, 7, 0.3],
    ['sack', -6.0, 1.1, 7, 1.2],
    ['crate_B_big', 5.8, 0.7, 7, -0.2],
    ['bucket_water', 5.9, 2.0, 7, 0],
    ['flag_blue', 6.2, 4.7, 9, 0],
    ['flag_red', -6.2, 4.7, 9, 0],
    // Meadow Trail camp
    ['tent', -14.5, -17.2, 6, 0.6],
    ['crate_A_small', -12.4, -16.2, 7, 0.9],
    // Crossroads
    ['tavern_yellow', -18.6, -63.2, 5.6, 0],
    ['tent', 19.3, -51.6, 6, -0.5],
    ['crate_long_A', 18.9, -48.9, 7, 0.3],
    ['barrel', -8.6, -50.2, 7, 0],
    ['barrel', -8.4, -51.4, 7, 1.1],
    ['crate_A_small', -8.7, -52.5, 7, 0.5],
    // Stonecrest trial ground
    ['weaponrack', -12.6, -76, 7, Math.PI / 2],
    ['target', 12.6, -76, 7, -Math.PI / 2],
    ['target', 12.6, -79.5, 7, -Math.PI / 2],
    ['flag_red', -7, -94.4, 10, 0],
    ['flag_red', 7, -94.4, 10, 0],
    // Lakeshore
    ['watermill_blue', 41, -69.2, 6.5, 0],
    // Tidewater
    ['barrel', 74.0, -43.4, 7, 0],
    ['crate_B_small', 74.1, -44.6, 7, 0.4],
    ['crate_long_A', 92.3, -44.0, 7, Math.PI / 2],
    ['sack', 92.4, -45.7, 7, 0.7],
    ['flag_green', 73.2, -41.6, 9, 0],
    ['flag_yellow', 92.8, -41.6, 9, 0],
    // Landmarks just outside the paths, one per area
    ['lumbermill_green', -49.6, -68.4, 5.0, Math.PI / 2],
    ['resource_lumber', -32.6, -68.6, 7, 0.3],
    ['trees_A_cut', -29.2, -70.6, 4.5, 0.8],
    // Mistfen Marsh: the guide's camp
    ['tent', -28.8, -74.6, 5, -0.5],
    ['barrel', -27.3, -76.6, 7, 0],
    ['crate_A_small', -27.4, -77.6, 7, 0.4],
    // Stormspire Hall: the warden's spire behind the dais, corner towers, banners and stalls
    ['tower_A_blue', -39, -133.6, 7.2, 0],
    ['tower_A_blue', -47.6, -131.6, 4.6, 0],
    ['tower_A_blue', -30.4, -131.6, 4.6, 0],
    ['tower_A_blue', -53.4, -103.4, 4.4, 0],
    ['tower_A_blue', -24.6, -103.4, 4.4, 0],
    ['flag_blue', -43.0, -101.4, 10, 0],
    ['flag_blue', -35.0, -101.4, 10, 0],
    ['flag_yellow', -44.5, -127.6, 9, 0],
    ['flag_yellow', -33.5, -127.6, 9, 0],
    ['tent', -50.0, -108.0, 4.6, 0.4],
    ['barrel', -27.9, -106.4, 7, 0],
    ['crate_A_big', -28.1, -107.8, 7, 0.3],
    ['blacksmith_red', 105.2, -56, 5.5, -Math.PI / 2],
    ['resource_stone', 103.2, -50.6, 7, 0.5],
    ['tower_A_blue', 104, -69.5, 5.5, -Math.PI / 2],
    ['mine_red', 63.2, -88, 5, Math.PI / 2],
    // Crown Arena: the champion's stage in front of the keep, corner towers, flags and stalls
    ['castle_red', 52, -91.6, 4.6, 0],
    ['stage_A', 52, -98.4, 7, 0],
    ['tower_A_blue', 42.6, -96.6, 4.6, 0],
    ['tower_A_red', 61.4, -96.6, 4.6, 0],
    ['tower_A_blue', 36.4, -126.2, 4.4, 0],
    ['tower_A_red', 67.6, -126.2, 4.4, 0],
    ['flag_yellow', 47.0, -101.3, 10, 0],
    ['flag_yellow', 57.0, -101.3, 10, 0],
    ['crate_A_big', 61.7, -123.9, 7, 0.3],
    ['barrel', 62.2, -122.7, 7, 0],
    ['tent', 41.4, -124.0, 5, 0.5],
    ['flag_green', 43.0, -124.6, 9, 0],
    ['weaponrack', 44.6, -102.0, 7, 0],
    ['target', 59.4, -101.9, 7, 0],
  ];
  // Footprint radius of each piece, so trees keep clear of it.
  const dressingClear: [number, number, number][] = [];
  for (const [piece, px, pz, scale, turn] of dressing) {
    addKit(piece, px, pz, scale, turn);
    const bounds = getKitBounds(piece);
    if (bounds) {
      const size = bounds.getSize(new THREE.Vector3());
      dressingClear.push([px, pz, Math.max(size.x, size.z) * scale * 0.5 + 1.7]);
    }
  }

  // --- 11. Sculpted Storybook Trees (Flared Bark Trunks + 5-Cluster Wind-Swaying Foliage!) ---
  const treePositions: { x: number; y: number; z: number; scale: number; tint: THREE.Color; woods: boolean }[] = [];

  const isTooCloseToFeature = (tx: number, tz: number): boolean => {
    for (const b of WORLD_LAYOUT.buildings) {
      if (Math.abs(tx - b.x) < b.w * 0.5 + 2.4 && Math.abs(tz - b.z) < b.d * 0.5 + 2.4) return true;
    }
    for (const g of WORLD_LAYOUT.grassPatches) {
      if (Math.abs(tx - g.x) < g.w * 0.5 + 1.5 && Math.abs(tz - g.z) < g.d * 0.5 + 1.5) return true;
    }
    for (const n of WORLD_LAYOUT.npcs) {
      if (Math.hypot(tx - n.x, tz - n.z) < 2.6) return true;
    }
    for (const s of WORLD_LAYOUT.signs) {
      if (Math.hypot(tx - s.x, tz - s.z) < 2.2) return true;
    }
    for (const l of WORLD_LAYOUT.ledges) {
      if (Math.abs(tx - l.x) < l.width * 0.5 + 1.4 && Math.abs(tz - l.z) < 2.2) return true;
    }
    for (const [dx, dz, r] of dressingClear) {
      if (Math.hypot(tx - dx, tz - dz) < r) return true;
    }
    if (tz > 20.5) return true;
    if (tz < -68.5 && tx > -22 && tx < 22) return true;
    return false;
  };

  const addTree = (x: number, z: number, scaleBase = 1.0, forestStyle = false) => {
    const shadeRoll = rand();
    const tint = forestStyle
      ? new THREE.Color().setHSL(0.36 + (rand() - 0.5) * 0.04, 0.52, 0.30 + shadeRoll * 0.09)
      : new THREE.Color().setHSL(0.31 + (rand() - 0.5) * 0.05, 0.54, 0.38 + shadeRoll * 0.1);
    treePositions.push({
      x,
      y: getGroundHeight(x, z),
      z,
      scale: scaleBase * (0.88 + rand() * 0.32),
      tint,
      woods: forestStyle,
    });
  };

  for (let x = -23; x <= -7.2; x += 2.8) addTree(x, -6.0, 1.08);
  for (let x = 7.2; x <= 23; x += 2.8) addTree(x, -6.0, 1.08);
  for (let x = -23; x <= -9.2; x += 3.0) addTree(x, -43.6, 0.94);
  for (let x = 9.2; x <= 23; x += 3.0) addTree(x, -43.6, 0.94);
  for (let z = -67; z <= -61.2; z += 2.6) addTree(-24.0, z, 1.2, true);
  for (let z = -49.8; z <= -44.8; z += 2.6) addTree(-24.0, z, 1.2, true);

  for (let gx = -66; gx <= 112; gx += 3.8) {
    for (let gz = gx < -20 ? -140 : -112; gz <= 20; gz += 3.8) {
      const x = gx + (rand() - 0.5) * 1.8;
      const z = gz + (rand() - 0.5) * 1.8;
      if (isWithinWalkableZones(x, z)) continue;
      if (isInsideStoryGate(x, z, 1.2)) continue;
      if (isTooCloseToFeature(x, z)) continue;
      if (x < -64 || x > 110 || z < (x < -21 ? -138 : -108) || z > 20) continue;
      if (x > 38 && z > -36) continue; // open meadow south of the lake trail
      if (x > 30 && x < 62 && z < -63.5 && z > -80) continue; // Lakeshore lake
      if (x > 62 && z < -74) continue; // volcanic pass & summit use rocks instead of trees
      const isForest = x < -23 && z < -40; // Sunlit Forest, and the darker woods round the marsh and the hall
      addTree(x, z, isForest ? 1.28 : 1.08, isForest);
    }
  }

  const forestAccentTrees: [number, number][] = [
    [-27.5, -46.2],
    [-39.8, -46.5],
    [-46.8, -47.2],
    [-51.8, -50.0],
    [-51.8, -56.5],
    [-51.5, -63.0],
    [-44.8, -65.4],
    [-28.2, -65.4],
    [-39.6, -53.2],
  ];
  for (const [fx, fz] of forestAccentTrees) {
    if (!isTooCloseToFeature(fx, fz)) {
      addTree(fx, fz, 1.34, true);
    }
  }

  const treeCount = treePositions.length;
  const treeTurns = treePositions.map(() => rand() * Math.PI * 2);
  // Computers grow detailed trees in the same places; everything below then stays unbuilt.
  const realTrees = createRealisticTrees([
    ...treePositions.map((t, i) => ({ x: t.x, y: t.y, z: t.z, scale: t.scale, turn: treeTurns[i], woods: t.woods })),
    ...(town?.raiseCliffs() ?? []), // spruces on the cliff tops
  ]);
  const trunkGeo = buildSculptedTrunkGeometry();
  const trunkMat = new THREE.MeshStandardMaterial({
    map: trackTex(textures.treeBark, 1.4, 1.4),
    bumpMap: trackTex(textures.barkBump, 1.4, 1.4),
    bumpScale: 0.08,
    roughness: 0.92,
  });

  const crownBotGeo = buildLowerCanopyGeometry();
  const crownTopGeo = buildUpperCanopyGeometry();

  // Inject gentle zero-CPU GPU wind sway into foliage canopy shaders!
  const applyCanopyWindSway = (mat: THREE.MeshStandardMaterial, amp: number): void => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windTimeUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\nuniform float uWindTime;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vec4 instOrigin = vec4(0.0, 0.0, 0.0, 1.0);
           #ifdef USE_INSTANCING
             instOrigin = instanceMatrix * instOrigin;
           #endif
           float swayPhase = uWindTime * 1.45 + instOrigin.x * 0.22 + instOrigin.z * 0.19;
           float swayWeight = smoothstep(1.4, 4.2, transformed.y);
           transformed.x += sin(swayPhase) * ${amp.toFixed(3)} * swayWeight;
           transformed.z += cos(swayPhase * 0.85) * ${(amp * 0.7).toFixed(3)} * swayWeight;`
        );
    };
  };

  // Cool emerald shaded lower canopy vs warm sunlit olive-green upper crown!
  const crownBotMat = new THREE.MeshStandardMaterial({ color: 0xe6f2e8, roughness: 0.86 });
  const crownTopMat = new THREE.MeshStandardMaterial({ color: 0xf7fae2, roughness: 0.8 });
  applyCanopyWindSway(crownBotMat, 0.11);
  applyCanopyWindSway(crownTopMat, 0.16);

  // Trees are instanced per map cell. On a desktop there is a single cell (one draw per part, as
  // always). Phones split the forest into cells so that trees outside the view, and outside the
  // small area that casts shadows, are skipped: that removes most of the triangles of a frame.
  const TREE_CELL = isTouchDevice() ? 32 : Infinity;
  const treeCells = new Map<string, number[]>();
  if (!realTrees) treePositions.forEach((t, i) => {
    const key = `${Math.floor(t.x / TREE_CELL)},${Math.floor(t.z / TREE_CELL)}`;
    const cell = treeCells.get(key);
    if (cell) cell.push(i);
    else treeCells.set(key, [i]);
  });
  const treeSlots: { parts: THREE.InstancedMesh[]; at: number }[] = new Array(treeCount);
  const treeParts: THREE.InstancedMesh[] = [];
  // Phones also draw the cells far from the player with much lighter tree shapes.
  const fullTreeGeos = [trunkGeo, crownBotGeo, crownTopGeo];
  const lightTreeGeos = TREE_CELL === Infinity ? null : [buildSculptedTrunkGeometry(true), buildLowerCanopyGeometry(true), buildUpperCanopyGeometry(true)];
  const treeCellList: { parts: THREE.InstancedMesh[]; x: number; z: number; light: boolean }[] = [];
  for (const members of treeCells.values()) {
    const parts = [
      new THREE.InstancedMesh(trunkGeo, trunkMat, members.length),
      new THREE.InstancedMesh(crownBotGeo, crownBotMat, members.length),
      new THREE.InstancedMesh(crownTopGeo, crownTopMat, members.length),
    ];
    treeCellList.push({
      parts,
      x: members.reduce((sum, i) => sum + treePositions[i].x, 0) / members.length,
      z: members.reduce((sum, i) => sum + treePositions[i].z, 0) / members.length,
      light: false,
    });
    for (const part of parts) {
      part.castShadow = true;
      part.receiveShadow = true;
      treeParts.push(part);
    }
    members.forEach((i, at) => {
      treeSlots[i] = { parts, at };
    });
  }

  if (realTrees) root.add(realTrees.group);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount && !realTrees; i++) {
    const t = treePositions[i];
    const { parts, at } = treeSlots[i];
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, treeTurns[i], 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    for (const part of parts) part.setMatrixAt(at, dummy.matrix);

    // Deeper cool emerald underside vs warm sunlit golden-green top crown!
    parts[1].setColorAt(at, t.tint.clone().offsetHSL(0.025, 0.04, -0.05));
    parts[2].setColorAt(at, t.tint.clone().offsetHSL(-0.028, 0.08, 0.11));
  }
  for (const part of treeParts) {
    part.instanceMatrix.needsUpdate = true;
    if (part.instanceColor) part.instanceColor.needsUpdate = true;
    if (TREE_CELL !== Infinity) part.computeBoundingSphere();
    root.add(part);
  }

  const treeHeights = treePositions.map(() => 1);
  const treeMatrix = new THREE.Matrix4();
  let clearing = 0;

  // --- 12. Blooming Animated Flower Beds ---
  const flowers: FlowerRecord[] = [];
  const flowerBedCenters: [number, number, number][] = [
    [-15.4, 4.8, 13],
    [-4.8, 4.5, 11],
    [4.8, 4.5, 11],
    [15.4, 4.8, 13],
    [-16.0, 14.5, 14],
    [-4.5, 14.0, 11],
    [16.8, 16.5, 11],
    [-12.5, -8.5, 11],
    [13.5, -22.5, 12],
    [-12.5, -34.0, 11],
    [13.0, -40.5, 11],
    [-19.2, -58.5, 13],
    [19.2, -58.5, 13],
    [-28.8, -58.0, 11],
    [-38.2, -59.5, 11],
    [-47.5, -49.5, 11],
    // Extra roadside trail wildflower sprays
    [-3.1, 12.2],
    [3.1, -11.5],
    [-3.0, -28.0],
    [3.2, -41.5],
  ].map((entry) => (entry.length === 2 ? [entry[0], entry[1], 7] : entry) as [number, number, number]);

  for (const [cx, cz, count] of flowerBedCenters) {
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = 0.25 + rand() * 1.45;
      const fx = cx + Math.cos(a) * r;
      const fz = cz + Math.sin(a) * r;
      flowers.push({
        x: fx,
        y: getGroundHeight(fx, fz),
        z: fz,
        scale: 0.78 + rand() * 0.45,
        phase: rand() * Math.PI * 2,
      });
    }
  }

  const flowerStemGeo = new THREE.CylinderGeometry(0.03, 0.035, 0.34, 5);
  flowerStemGeo.translate(0, 0.17, 0);
  const flowerHeadGeo = new THREE.DodecahedronGeometry(0.135, 0);
  flowerHeadGeo.translate(0, 0.36, 0);

  const flowerStemInst = new THREE.InstancedMesh(
    flowerStemGeo,
    new THREE.MeshStandardMaterial({ color: 0x459e44, roughness: 0.8 }),
    flowers.length
  );
  const flowerHeadInst = new THREE.InstancedMesh(
    flowerHeadGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }),
    flowers.length
  );
  const bloomColors = [
    new THREE.Color(0xf26382),
    new THREE.Color(0xf2c94c),
    new THREE.Color(0xf4f2e8),
    new THREE.Color(0x7ad5e8),
    new THREE.Color(0xc286e8),
  ];
  for (let i = 0; i < flowers.length; i++) {
    flowerHeadInst.setColorAt(i, bloomColors[i % bloomColors.length]);
  }
  if (flowerHeadInst.instanceColor) flowerHeadInst.instanceColor.needsUpdate = true;
  if (realGround) meadowState.flowers = flowers; // real flowers grow there instead (realisticFlowers.ts)
  else root.add(flowerStemInst, flowerHeadInst);

  // --- 13. Fluttering Painted Butterflies Dancing Across Meadows & Glades! ---
  const butterflies: ButterflyRecord[] = [];
  const wingGeo = new THREE.PlaneGeometry(0.22, 0.18);
  wingGeo.translate(0.11, 0, 0); // Pivot along butterfly spine!
  const butterflyColors = [0xffa938, 0x62d4ff, 0xffe45e, 0xff82b2];
  const butterflySpots: [number, number][] = [
    [-8.5, 9.5],
    [4.5, 11.0],
    [-14.5, 14.2],
    [0.5, -12.5],
    [-6.5, -14.5],
    [7.2, -17.5],
    [-5.8, -26.8],
    [7.5, -29.2],
    [-6.2, -38.0],
    [-1.5, -55.0],
    [2.2, -57.2],
    [-32.5, -49.5],
    [-43.5, -55.8],
    [-35.0, -61.8],
    [-29.5, -55.2],
    [13.2, -59.0],
  ];

  for (let i = 0; i < butterflySpots.length; i++) {
    const [bx, bz] = butterflySpots[i];
    const col = butterflyColors[i % butterflyColors.length];
    const wingMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.4,
    });
    const bg = new THREE.Group();
    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.rotation.y = Math.PI;
    bg.add(leftWing, rightWing);
    const by = getGroundHeight(bx, bz) + 1.15 + rand() * 1.1;
    bg.position.set(bx, by, bz);
    if (!REALISTIC) root.add(bg);

    butterflies.push({
      group: bg,
      leftWing,
      rightWing,
      centerX: bx,
      centerY: by,
      centerZ: bz,
      radiusX: 1.4 + rand() * 1.6,
      radiusZ: 1.4 + rand() * 1.6,
      speed: 0.55 + rand() * 0.45,
      phase: rand() * Math.PI * 2,
      flapSpeed: 12.0 + rand() * 5.0,
    });
  }

  // --- 14. Floating HDR Golden Pollen / Firefly Atmospheric Particles ---
  const pollenCount = 220;
  const pollenPositions = new Float32Array(pollenCount * 3);
  const pollenBase = new Float32Array(pollenCount * 3);
  const pollenPhases = new Float32Array(pollenCount);

  for (let i = 0; i < pollenCount; i++) {
    let px: number;
    let pz: number;
    if (i < 85) {
      px = -52 + rand() * 28;
      pz = -66 + rand() * 20;
    } else if (i < 155) {
      px = -18 + rand() * 36;
      pz = -66 + rand() * 60;
    } else {
      px = -22 + rand() * 44;
      pz = i < 192 ? -6 + rand() * 26 : -95 + rand() * 26;
    }
    const py = getGroundHeight(px, pz) + 0.7 + rand() * 4.4;
    pollenBase[i * 3] = px;
    pollenBase[i * 3 + 1] = py;
    pollenBase[i * 3 + 2] = pz;
    pollenPositions[i * 3] = px;
    pollenPositions[i * 3 + 1] = py;
    pollenPositions[i * 3 + 2] = pz;
    pollenPhases[i] = rand() * Math.PI * 2;
  }

  const pollenGeo = new THREE.BufferGeometry();
  pollenGeo.setAttribute('position', new THREE.BufferAttribute(pollenPositions, 3));
  const pollenMat = new THREE.PointsMaterial({
    map: textures.pollenSprite,
    size: 0.44,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    color: new THREE.Color(1.45, 1.24, 0.7),
  });
  const pollenPoints = new THREE.Points(pollenGeo, pollenMat);
  root.add(pollenPoints);

  // Butterflies near the player and a flock of birds high over the valley (daytime only)
  const ambientLife = createAmbientLife(isTouchDevice(), REALISTIC);
  root.add(ambientLife.group);

  const matrixDummy = new THREE.Object3D();

  const waterMats = [lakeWaterMat, pondWaterMat, fountainWaterMat];
  const pollenDay = new THREE.Color(1.45, 1.24, 0.7);
  const pollenNight = new THREE.Color(1.5, 2.1, 0.75);

  return {
    group: root,
    lampSpots,
    trees: realTrees,
    sky: skyDome,

    setSkyCentre(centre) {
      if (centre) {
        skyDome.position.set(centre.x, 0, centre.z);
        skyDome.scale.setScalar(centre.scale);
      } else {
        skyDome.position.set(-12, 0, -35);
        skyDome.scale.setScalar(1);
      }
      skyDome.updateMatrixWorld();
    },

    applyAtmosphere(a, openAir) {
      const sky = skyMat.uniforms;
      sky.uSunDir.value.copy(a.sunDir);
      sky.uMoonDir.value.copy(a.moonDir);
      sky.uZenith.value.copy(a.zenith);
      sky.uMid.value.copy(a.mid);
      sky.uHorizon.value.copy(a.horizon);
      sky.uWarm.value.copy(a.warm);
      sky.uHaze.value.copy(a.haze);
      sky.uSunGlow.value = a.sunGlow;
      sky.uMoonGlow.value = a.moonGlow;
      sky.uStars.value = a.stars;
      sky.uOvercast.value = a.overcast;
      sky.uCloudTop.value.copy(a.cloudTop).multiplyScalar(0.55 + 0.45 * a.daylight);
      sky.uCloudUnder.value.copy(a.cloudUnder).multiplyScalar(0.45 + 0.4 * a.daylight);
      cloudMat.uniforms.uSunDir.value.copy(a.lightDir);
      cloudMat.uniforms.uTop.value.copy(a.cloudTop);
      cloudMat.uniforms.uUnder.value.copy(a.cloudUnder);
      cloudMat.uniforms.uLining.value = 0.3 + a.sunGlow * 0.7;
      for (const mat of waterMats) {
        mat.uniforms.uSunDir.value.copy(a.lightDir);
        mat.uniforms.uFogColor.value.copy(a.fogColor);
        mat.uniforms.uFogNear.value = openAir ? -1 : a.fogNear;
        mat.uniforms.uFogFar.value = a.fogFar;
        mat.uniforms.uLight.value.copy(a.waterLight);
        // realistic water: the glitter uses the same sun (or moon) the world is lit by
        mat.uniforms.uSunColor?.value.copy(a.sunColor).multiplyScalar(a.sunIntensity * (1.1 + 1.4 * a.daylight));
      }
      // Lanterns smoulder by day and burn bright at night; fireflies take over from pollen.
      warmTrailLampMat.emissiveIntensity = 0.7 + a.lamps * 2.3;
      lanternCoreMat.emissiveIntensity = 0.7 + a.lamps * 2.4;
      glowMossMat.emissiveIntensity = 1.0 + a.lamps * 1.3;
      groundCover.mossGlow.value = a.lamps * 1.1;
      pollenMat.color.copy(pollenDay).lerp(pollenNight, a.lamps);
      pollenMat.size = 0.44 + a.lamps * 0.22;
      if (REALISTIC) pollenMat.opacity = 0.86 * Math.max(0, 1 - a.fall * 2.5); // nothing flies in the rain
      cloudShadeUniform.value = 0.06 + a.daylight * 0.2;
      ambientLife.setDaylight(a.daylight * (1 - a.lamps) * (REALISTIC ? Math.max(0, 1 - a.fall * 2.5) : 1)); // butterflies shelter from the rain
      beamStrength = Math.max(0, a.sunGlow - 0.25) / 0.75;
      // realistic picture: the volumetric haze draws true shafts, so the painted cones stay hidden
      for (const sb of sunbeams) sb.mesh.visible = !REALISTIC && beamStrength > 0.02;
    },

    emitGrassRustleBurst(x: number, z: number): void {
      const gy = getGroundHeight(x, z);
      for (let i = 0; i < 6; i++) {
        const mesh = new THREE.Mesh(leafGeo, leafMat);
        mesh.position.set(
          x + (Math.random() - 0.5) * 0.6,
          gy + 0.35 + Math.random() * 0.25,
          z + (Math.random() - 0.5) * 0.6
        );
        mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        root.add(mesh);
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.1 + Math.random() * 1.4;
        leafParticles.push({
          mesh,
          vx: Math.cos(angle) * speed,
          vy: 1.8 + Math.random() * 1.5,
          vz: Math.sin(angle) * speed,
          vrx: (Math.random() - 0.5) * 9,
          vry: (Math.random() - 0.5) * 9,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.25,
        });
      }
    },

    update(dt: number, elapsed: number, playerX: number, playerZ: number, playerMoving: boolean, battle?: THREE.Vector3 | null, camera?: THREE.Vector3, roamers: THREE.Vector3[] = []): void {
      if (camera) realStones?.update(camera);
      if (realGround) Object.assign(meadowState, { fight: clearing, x: playerX, z: playerZ, roamers });
      // Lower only trees between the lens and the action. Restore the original
      // scale smoothly as the camera moves or the player returns to exploration.
      clearing += ((battle ? 1 : 0) - clearing) * Math.min(1,dt*10);
      if (lightTreeGeos) {
        for (const cell of treeCellList) {
          const away = Math.hypot(cell.x - playerX, cell.z - playerZ);
          const light = away > (cell.light ? 46 : 52); // two thresholds so a cell on the line does not flicker
          if (light === cell.light) continue;
          cell.light = light;
          cell.parts.forEach((part, k) => {
            part.geometry = light ? lightTreeGeos[k] : fullTreeGeos[k];
          });
        }
      }
      for (let i=0;i<treeCount;i++) {
        const t=treePositions[i];
        let goal=1;
        if (battle && camera) {
          const dx=camera.x-battle.x, dz=camera.z-battle.z;
          const u=THREE.MathUtils.clamp(((t.x-battle.x)*dx+(t.z-battle.z)*dz)/(dx*dx+dz*dz+.001),0,1);
          const d=Math.hypot(t.x-battle.x-u*dx,t.z-battle.z-u*dz);
          if (d<5 && camera.y*u<6) goal=.12;
        }
        if(Math.abs(goal-treeHeights[i])<.001) continue;
        treeHeights[i]+=(goal-treeHeights[i])*Math.min(1,dt*12);
        if (realTrees) { realTrees.setKeep(i, treeHeights[i]); continue; }
        const slot=treeSlots[i];
        slot.parts[0].getMatrixAt(slot.at,treeMatrix);
        treeMatrix.elements[5]=t.scale*treeHeights[i];
        for(const mesh of slot.parts){mesh.setMatrixAt(slot.at,treeMatrix);mesh.instanceMatrix.needsUpdate=true;}
      }
      // 1. Drive GLSL sky, water & tree-wind shaders
      windTimeUniform.value = elapsed;
      ambientLife.update(elapsed, playerX, playerZ);
      skyMat.uniforms.uTime.value = elapsed;
      lakeWaterMat.uniforms.uTime.value = elapsed;
      pondWaterMat.uniforms.uTime.value = elapsed;
      fountainWaterMat.uniforms.uTime.value = elapsed;

      // 2. Drift sculpted two-tone clouds across the valley sky
      for (const c of clouds) {
        c.group.position.x += c.speed * dt;
        if (c.group.position.x > 95) c.group.position.x = -110;
        c.group.position.y = c.baseY + Math.sin(elapsed * 0.38 + c.phase) * 0.38;
      }

      // 3. Animate Crossroads Town sparkling fountain spray arcs
      for (const d of fountainDrops) {
        const t = (elapsed * 1.15 + d.phase) % 1;
        const r = t * 0.92;
        const h = (town ? 1.86 : 1.62) + t * 0.72 - t * t * 1.85;
        d.mesh.position.set(Math.cos(d.angle) * r, Math.max(0.52, h), Math.sin(d.angle) * r);
        const s = 0.7 + Math.sin(t * Math.PI) * 0.6;
        d.mesh.scale.setScalar(s);
      }

      // 4. Shimmer Sunlit Forest diagonal golden sunbeam shafts
      for (const sb of sunbeams) {
        const mat = sb.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = sb.baseOpacity * beamStrength * (0.78 + Math.sin(elapsed * 0.9 + sb.phase) * 0.22);
      }

      // 5. Sway & rustle instanced tall grass clumps with travelling wind waves
      for (let i = 0; i < grassClumps.length; i++) {
        const cl = grassClumps[i];
        const dx = cl.x - playerX;
        const dz = cl.z - playerZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < 2.0) {
          const dist = Math.sqrt(distSq) || 0.001;
          const strength = (1 - dist / 1.42) * (playerMoving ? 0.6 : 0.34);
          cl.pushX += ((dx / dist) * strength - cl.pushX) * Math.min(1, dt * 12);
          cl.pushZ += ((dz / dist) * strength - cl.pushZ) * Math.min(1, dt * 12);
          if (playerMoving) cl.rustle = Math.min(1, cl.rustle + dt * 5.5);
        } else {
          cl.pushX *= Math.max(0, 1 - dt * 5.0);
          cl.pushZ *= Math.max(0, 1 - dt * 5.0);
          cl.rustle = Math.max(0, cl.rustle - dt * 2.8);
        }

        const gust = Math.sin(elapsed * 2.15 + cl.phase) * 0.13 + Math.sin(elapsed * 0.9 + cl.x * 0.14) * 0.06;
        const flutter = cl.rustle * Math.sin(elapsed * 24 + cl.phase * 3) * 0.15;
        matrixDummy.position.set(cl.x, cl.y, cl.z);
        matrixDummy.rotation.set(gust + cl.pushZ + flutter, cl.rotY, -cl.pushX + gust * 0.55);
        matrixDummy.scale.setScalar(cl.scale);
        if (distSq<42) matrixDummy.scale.y *= 1-.8*clearing*(1-THREE.MathUtils.smoothstep(distSq,14,42));
        for(const p of roamers) {
          const d=(cl.x-p.x)**2+(cl.z-p.z)**2;
          if(d<2.56) matrixDummy.scale.y *= .24+.76*THREE.MathUtils.smoothstep(d,.45,2.56);
        }
        matrixDummy.updateMatrix();
        tallGrassMesh.setMatrixAt(i, matrixDummy.matrix);
      }
      tallGrassMesh.instanceMatrix.needsUpdate = true;

      // 6. Update leaf rustle burst particles
      for (let i = leafParticles.length - 1; i >= 0; i--) {
        const p = leafParticles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          root.remove(p.mesh);
          leafParticles.splice(i, 1);
          continue;
        }
        p.vy -= 5.8 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += p.vrx * dt;
        p.mesh.rotation.y += p.vry * dt;
        const fade = 1 - p.life / p.maxLife;
        p.mesh.scale.setScalar(fade);
      }

      // 7. Gentle breeze sway on blooming flower beds
      for (let i = 0; i < flowers.length && !realGround; i++) {
        const fl = flowers[i];
        const swayX = Math.sin(elapsed * 2.2 + fl.phase) * 0.12;
        const swayZ = Math.cos(elapsed * 1.8 + fl.phase) * 0.08;
        matrixDummy.position.set(fl.x, fl.y, fl.z);
        matrixDummy.rotation.set(swayX, fl.phase, swayZ);
        matrixDummy.scale.setScalar(fl.scale);
        matrixDummy.updateMatrix();
        flowerStemInst.setMatrixAt(i, matrixDummy.matrix);
        flowerHeadInst.setMatrixAt(i, matrixDummy.matrix);
      }
      flowerStemInst.instanceMatrix.needsUpdate = true;
      flowerHeadInst.instanceMatrix.needsUpdate = true;

      // 8. Animate fluttering painted butterflies along playful figure-eight paths
      for (const b of butterflies) {
        const t = elapsed * b.speed + b.phase;
        const nx = b.centerX + Math.sin(t) * b.radiusX;
        const nz = b.centerZ + Math.sin(t * 2) * 0.5 * b.radiusZ;
        const ny = b.centerY + Math.sin(t * 2.7) * 0.34;
        const dx = Math.cos(t) * b.radiusX;
        const dz = Math.cos(t * 2) * b.radiusZ;
        b.group.position.set(nx, ny, nz);
        b.group.rotation.y = Math.atan2(dx, dz);

        const flap = Math.sin(elapsed * b.flapSpeed + b.phase * 5) * 0.85;
        b.leftWing.rotation.z = flap;
        b.rightWing.rotation.z = flap;
      }

      // 9. Float golden pollen & firefly motes
      const posAttr = pollenGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pollenCount; i++) {
        const ph = pollenPhases[i];
        posAttr.setXYZ(
          i,
          pollenBase[i * 3] + Math.sin(elapsed * 0.55 + ph) * 0.85,
          pollenBase[i * 3 + 1] + Math.sin(elapsed * 0.9 + ph * 1.7) * 0.45,
          pollenBase[i * 3 + 2] + Math.cos(elapsed * 0.5 + ph * 1.3) * 0.85
        );
      }
      posAttr.needsUpdate = true;
    },

    dispose(): void {
      ambientLife.dispose();
      for (const p of leafParticles) {
        root.remove(p.mesh);
      }
      leafParticles.length = 0;
      leafGeo.dispose();
      leafMat.dispose();

      for (const tex of ownedTextures) {
        tex.dispose();
      }
      for (const sm of shaderMaterials) {
        sm.dispose();
      }
      realTrees?.dispose();
      root.traverse((obj) => {
        if (obj.userData.sharedAsset) return;
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            for (const m of obj.material) m.dispose();
          } else {
            obj.material.dispose();
          }
        }
      });
    },
  };
}

/** Merges two simple indexed PlaneGeometries into a single crossed-quad geometry for instancing. */
function mergeTwoPlaneGeos(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const posA = a.getAttribute('position') as THREE.BufferAttribute;
  const posB = b.getAttribute('position') as THREE.BufferAttribute;
  const normA = a.getAttribute('normal') as THREE.BufferAttribute;
  const normB = b.getAttribute('normal') as THREE.BufferAttribute;
  const uvA = a.getAttribute('uv') as THREE.BufferAttribute;
  const uvB = b.getAttribute('uv') as THREE.BufferAttribute;
  const idxA = a.getIndex()!;
  const idxB = b.getIndex()!;

  const vertCountA = posA.count;
  const totalVerts = vertCountA + posB.count;
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  positions.set(posA.array as Float32Array, 0);
  positions.set(posB.array as Float32Array, vertCountA * 3);
  normals.set(normA.array as Float32Array, 0);
  normals.set(normB.array as Float32Array, vertCountA * 3);
  uvs.set(uvA.array as Float32Array, 0);
  uvs.set(uvB.array as Float32Array, vertCountA * 2);

  const indices = new Uint16Array(idxA.count + idxB.count);
  for (let i = 0; i < idxA.count; i++) indices[i] = idxA.getX(i);
  for (let i = 0; i < idxB.count; i++) indices[idxA.count + i] = idxB.getX(i) + vertCountA;

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

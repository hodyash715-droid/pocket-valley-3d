import * as THREE from 'three';

/**
 * Phones, light picture: a little more depth for next to no speed. One small picture, painted once at the start,
 * gives woods, mountains, clouds and the meadow their structure. A look into a picture costs a phone far less than
 * working numbers out, so the meadow, which did the latter, pays for the rest.
 *
 * red: soft clouds · green: leaves, lit from above · blue: plain chance, one number a point
 */
const SIZE = 256;
let grain: { value: THREE.DataTexture } | null = null;

export function lightGrain(): { value: THREE.DataTexture } {
  if (grain) return grain;
  const data = new Uint8Array(SIZE * SIZE * 4);
  let seed = 1931;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const chance = Float32Array.from({ length: SIZE * SIZE }, rnd);
  const soft = new Float32Array(SIZE * SIZE);
  for (let cells = 4, weight = 0.5; cells <= 128; cells *= 2, weight *= 0.52) {
    const step = SIZE / cells;
    for (let y = 0; y < SIZE; y++) {
      const v = y / step, j = Math.floor(v), t = v - j, ty = t * t * (3 - 2 * t);
      for (let x = 0; x < SIZE; x++) {
        const u = x / step, i = Math.floor(u), s = u - i, tx = s * s * (3 - 2 * s);
        const at = (a: number, b: number): number => chance[(((b % cells) * 7 + cells) % SIZE) * SIZE + (((a % cells) * 5 + cells) % SIZE)];
        const top = at(i, j) + (at(i + 1, j) - at(i, j)) * tx, low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * tx;
        soft[y * SIZE + x] += (top + (low - top) * ty) * weight;
      }
    }
  }
  // leaves: small rounded tufts laid over one another, each light at its top and dark where it tucks under the next
  const leaves = new Float32Array(SIZE * SIZE).fill(0.2);
  for (let n = 0; n < 1500; n++) {
    const cx = rnd() * SIZE, cy = rnd() * SIZE, r = 5 + rnd() * 8, tone = 0.78 + rnd() * 0.3;
    for (let y = -Math.ceil(r); y <= r; y++)
      for (let x = -Math.ceil(r); x <= r; x++) {
        const d = Math.hypot(x, y * 1.25) / r;
        if (d > 1) continue;
        const at = ((Math.floor(cy + y) + SIZE) % SIZE) * SIZE + ((Math.floor(cx + x) + SIZE) % SIZE);
        leaves[at] = tone * (0.62 + 0.38 * (y / r)) * (1 - 0.45 * d * d * d);
      }
  }
  for (let i = 0; i < SIZE * SIZE; i++) {
    data[i * 4] = Math.min(255, soft[i] * 255);
    data[i * 4 + 1] = Math.min(255, Math.max(0, leaves[i] * 255));
    data[i * 4 + 2] = chance[i] * 255;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  grain = { value: tex };
  return grain;
}

/** Smooth chance from the small picture, in place of worked-out noise. */
export const GRAIN_NOISE = /* glsl */ `
  uniform sampler2D uGrain;
  float grainNoise(vec2 q) {
    vec2 i = floor(q), f = q - i;
    return textureLod(uGrain, (i + f * f * (3.0 - 2.0 * f) + 0.5) / ${SIZE}.0, 0.0).b;
  }
`;

type Shader = THREE.WebGLProgramParametersWithUniforms;

/** Leaves on the round crowns of trees and on wooded hills: `size` = repeats a metre, `depth` = how dark it is underneath. */
export function dressLeaves(shader: Shader, size: number, depth: number): void {
  shader.uniforms.uGrain = lightGrain();
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vLeafAt; varying vec3 vLeafUp;')
    .replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      {
        vec4 leafAt = vec4(transformed, 1.0); vec3 leafUp = objectNormal;
        #ifdef USE_INSTANCING
          leafAt = instanceMatrix * leafAt; leafUp = mat3(instanceMatrix) * leafUp;
        #endif
        vLeafAt = (modelMatrix * leafAt).xyz; vLeafUp = mat3(modelMatrix) * leafUp;
      }`
    );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; varying vec3 vLeafAt; varying vec3 vLeafUp;')
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        vec3 up = normalize(vLeafUp);
        float across = smoothstep(0.38, 0.62, abs(up.x) / (abs(up.x) + abs(up.z) + 1e-4));
        float side = mix(texture2D(uGrain, vLeafAt.xy * ${size.toFixed(3)}).g, texture2D(uGrain, vLeafAt.zy * ${size.toFixed(3)}).g, across);
        float leaf = mix(side, texture2D(uGrain, vLeafAt.xz * ${size.toFixed(3)}).g, smoothstep(0.35, 0.8, abs(up.y)));
        float lit = smoothstep(-0.75, 0.8, up.y);
        diffuseColor.rgb *= mix(${(1 - depth).toFixed(2)}, 1.08, lit) * (0.52 + 0.80 * leaf);
        // cool in the shade underneath, warm where the sun reaches
        diffuseColor.rgb *= mix(vec3(0.84, 0.98, 1.06), vec3(1.10, 1.02, 0.80), lit * (0.4 + 0.6 * leaf));
      }`
    );
}

/** The ring of mountains: rock with folds, standing in mist at its feet, and never lost in it altogether. */
export function dressMountains(mat: THREE.MeshStandardMaterial): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrain = lightGrain();
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRockAt;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRockAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; varying vec3 vRockAt;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float along = vRockAt.x + vRockAt.z * 0.8;
          float folds = texture2D(uGrain, vec2(along * 0.011 + vRockAt.y * 0.004, vRockAt.y * 0.0045)).r * 0.6 + texture2D(uGrain, vec2(along * 0.034, vRockAt.y * 0.012 + 0.3)).r * 0.4;
          diffuseColor.rgb *= 0.30 + 1.45 * folds;
          // old snow lies in the high folds
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.86, 0.93), smoothstep(0.50, 0.58, folds + (vRockAt.y - 34.0) * 0.006) * smoothstep(15.0, 30.0, vRockAt.y));
        }`
      )
      .replace(
        '#include <fog_fragment>',
        `#ifdef USE_FOG
          float mist = smoothstep(fogNear, fogFar, vFogDepth) * mix(0.60, 0.98, 1.0 - smoothstep(-2.0, 24.0, vRockAt.y));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, mist);
        #endif`
      );
  };
  mat.customProgramCacheKey = () => 'light-mountains';
}

/** Clouds for the sky dome: three looks into the small picture, bright towards the sun and shaded underneath. */
export const LIGHT_CLOUDS = /* glsl */ `
  if (h > 0.015) {
    vec2 cuv = dir.xz / (h + 0.22) * 0.085 + vec2(uTime * 0.0006, uTime * 0.0002);
    vec2 toSun = normalize(uSunDir.xz + uMoonDir.xz * 0.001) * 0.012;
    float big = texture2D(uGrain, cuv).r, here = big * 0.72 + texture2D(uGrain, cuv * 3.1 + 0.37).r * 0.28;
    float there = texture2D(uGrain, cuv + toSun).r;
    float cover = mix(0.475, 0.34, uOvercast);
    float cloud = smoothstep(cover, cover + 0.095, here) * smoothstep(0.015, 0.16, h);
    float shade = clamp(0.5 + (there - big) * 5.0 + (here - cover - 0.1) * 1.6, 0.0, 1.0);
    float rim = pow(sunDot, 5.0) * (1.0 - smoothstep(cover, cover + 0.2, here));
    vec3 cc = mix(uCloudTop * 1.12, mix(uCloudUnder, uHorizon, 0.35), shade * 0.8) + uWarm * rim * 0.7 * uSunGlow;
    col = mix(col, mix(uHorizon, cc, smoothstep(0.02, 0.22, h)), cloud * 0.93);
  }
`;

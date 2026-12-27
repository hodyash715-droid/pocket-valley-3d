import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/**
 * Realistic picture (computers only): light travelling through the air.
 *
 * Each pixel marches its view ray through a low-lying layer of haze. At every step the sun's shadow
 * map says whether that bit of air is lit, so sunlight breaking past trees, roofs and cliffs draws
 * visible shafts, while shaded air stays dim. The haze thickens at dawn, in the rain and in low
 * hollows, and drifts slowly with the wind.
 *
 * Haze is soft, so it is worked out at half size: a picture of its own says for each spot how much light the
 * air adds (colour) and how much of what stands behind still comes through (alpha). joinedPicture.ts lays it
 * over the world.
 */

export interface VolumetricState {
  /** Direction toward the light (sun by day, moon by night), world space. */
  lightDir: THREE.Vector3;
  /** Light colour times its strength. */
  lightColor: THREE.Color;
  /** Colour of the haze in shade (sky light). */
  ambient: THREE.Color;
  /** Haze density at ground level (per metre). */
  density: number;
  /** Strength of the light scattered toward the camera (shafts). */
  shafts: number;
}

/** The chance numbers of the billows, a cube that repeats after this many metres of its grid. */
const BILLOWS = 32;
function billows(): THREE.Data3DTexture {
  const n = BILLOWS, data = new Uint8Array(n * n * n), part = (v: number): number => v - Math.floor(v);
  for (let i = 0, z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const [a, b, c] = [x, y, z].map((v) => part(v * 0.3183099 + 0.1) * 17);
        data[i++] = Math.min(255, Math.floor(part(a * b * c * (a + b + c)) * 256));
      }
  const cube = new THREE.Data3DTexture(data, n, n, n);
  cube.format = THREE.RedFormat;
  cube.minFilter = cube.magFilter = THREE.LinearFilter;
  cube.wrapS = cube.wrapT = cube.wrapR = THREE.RepeatWrapping;
  cube.needsUpdate = true;
  return cube;
}

const FogShader = {
  uniforms: {
    tDepth: { value: null as THREE.Texture | null },
    tShadow: { value: null as THREE.Texture | null },
    tBillows: { value: null as THREE.Texture | null },
    uShadowMatrix: { value: new THREE.Matrix4() },
    uHasShadow: { value: 0 },
    uProjInv: { value: new THREE.Matrix4() },
    uCamWorld: { value: new THREE.Matrix4() },
    uCamPos: { value: new THREE.Vector3() },
    uLightDir: { value: new THREE.Vector3(0, 1, 0) },
    uLightColor: { value: new THREE.Color() },
    uAmbient: { value: new THREE.Color() },
    uDensity: { value: 0.01 },
    uShafts: { value: 1 },
    uSteps: { value: 12 },
    uTime: { value: 0 },
    uMaxDist: { value: 90 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    #include <common>
    uniform highp sampler2D tDepth;
    uniform highp sampler2DShadow tShadow;
    uniform highp sampler3D tBillows;
    uniform mat4 uShadowMatrix;
    uniform float uHasShadow;
    uniform mat4 uProjInv;
    uniform mat4 uCamWorld;
    uniform vec3 uCamPos;
    uniform vec3 uLightDir;
    uniform vec3 uLightColor;
    uniform vec3 uAmbient;
    uniform float uDensity;
    uniform float uShafts;
    uniform float uSteps;
    uniform float uTime;
    uniform float uMaxDist;
    varying vec2 vUv;

    // chance numbers on a grid, eased from one to the next: eight of them in a single look
    float vNoise(vec3 x) {
      vec3 i = floor(x), f = x - i;
      return textureLod(tBillows, (i + f * f * (3.0 - 2.0 * f) + 0.5) / ${BILLOWS.toFixed(1)}, 0.0).r;
    }
    float density(vec3 p) {
      // thick near the ground, thinning with height; slow drifting billows
      float h = exp(-max(p.y, 0.0) * 0.18);
      float n = vNoise(p * 0.07 + vec3(uTime * 0.05, 0.0, uTime * 0.03)) * 0.7 + vNoise(p * 0.21 - vec3(uTime * 0.04, 0.0, 0.0)) * 0.3;
      return uDensity * h * (0.45 + 1.1 * n);
    }
    float lit(vec3 p) {
      if (uHasShadow < 0.5) return 1.0;
      vec4 sc = uShadowMatrix * vec4(p, 1.0);
      sc.xyz /= sc.w;
      // beyond the shadow map nothing is known: treat that air as half lit, and fade into it softly,
      // so the map's edge never draws a hard wedge of light across the sky
      float edge = min(min(sc.x, 1.0 - sc.x), min(sc.y, 1.0 - sc.y));
      if (edge <= 0.0 || sc.z > 1.0) return 0.5;
      float s = textureLod(tShadow, vec3(sc.xy, sc.z - 0.002), 0.0);
      return mix(0.5, s, smoothstep(0.0, 0.12, edge));
    }
    float hgPhase(float c, float g) { float g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }

    void main() {
      float d = texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).x;
      vec4 ndc = vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
      vec4 vp = uProjInv * ndc; vp /= vp.w;
      vec3 wp = (uCamWorld * vec4(vp.xyz, 1.0)).xyz;
      vec3 ray = wp - uCamPos;
      float dist = length(ray);
      vec3 rd = ray / max(dist, 1e-4);
      bool sky = d >= 0.99999;
      float L = sky ? uMaxDist * 0.5 : min(dist, uMaxDist);

      float steps = uSteps;
      float stepLen = L / steps;
      // interleaved gradient noise hides the banding of so few steps
      float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uTime * 7.123);
      float cosT = dot(rd, normalize(uLightDir));
      float phase = mix(hgPhase(cosT, 0.45), 1.0 / (4.0 * PI), 0.4) * 4.0 * PI;
      float trans = 1.0;
      vec3 inscat = vec3(0.0);
      for (int i = 0; i < 32; i++) {
        if (float(i) >= steps) break;
        vec3 p = uCamPos + rd * (float(i) + jitter) * stepLen;
        float rho = density(p);
        if (rho < 1e-5) continue;
        float s = lit(p);
        vec3 light = uLightColor * s * phase * uShafts + uAmbient;
        float ext = rho * stepLen;
        inscat += trans * light * (1.0 - exp(-ext));
        trans *= exp(-ext);
      }
      // the sky already carries its own haze: only the light shafts reach it
      gl_FragColor = sky ? vec4(inscat * 0.35, mix(1.0, trans, 0.5)) : vec4(inscat, trans);
    }
  `,
};

export interface HazePass {
  setSteps(n: number): void;
  update(camera: THREE.Camera, scene: THREE.Scene, state: VolumetricState, time: number): void;
  /** Works out the haze in front of what `depth` shows, one spot for each of its pixels. */
  render(renderer: THREE.WebGLRenderer, depth: THREE.Texture | null, width: number, height: number): THREE.Texture;
  dispose(): void;
}

export function createHazePass(): HazePass {
  const material = new THREE.ShaderMaterial({ ...FogShader, uniforms: THREE.UniformsUtils.clone(FogShader.uniforms), depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const u = material.uniforms as typeof FogShader.uniforms;
  u.tBillows.value = billows();
  const quad = new FullScreenQuad(material);
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  let sun: THREE.DirectionalLight | null = null;
  let sunScene: THREE.Scene | null = null;
  return {
    setSteps(n) {
      u.uSteps.value = n;
    },
    render(renderer, depth, width, height) {
      if (target.width !== width || target.height !== height) target.setSize(Math.max(1, width), Math.max(1, height));
      u.tDepth.value = depth;
      renderer.setRenderTarget(target);
      quad.render(renderer);
      return target.texture;
    },
    dispose() {
      target.dispose();
      material.dispose();
      quad.dispose();
    },
    update(camera, scene, state, time) {
      if (sunScene !== scene) {
        sunScene = scene;
        sun = null;
        scene.traverse((o) => {
          const l = o as THREE.DirectionalLight;
          if (!sun && l.isDirectionalLight && l.castShadow) sun = l;
        });
      }
      const cam = camera as THREE.PerspectiveCamera;
      u.uProjInv.value.copy(cam.projectionMatrixInverse);
      u.uCamWorld.value.copy(cam.matrixWorld);
      u.uCamPos.value.setFromMatrixPosition(cam.matrixWorld);
      u.uLightDir.value.copy(state.lightDir);
      u.uLightColor.value.copy(state.lightColor);
      u.uAmbient.value.copy(state.ambient);
      u.uDensity.value = state.density;
      u.uShafts.value = state.shafts;
      u.uTime.value = time;
      const s = sun as THREE.DirectionalLight | null;
      if (s && s.castShadow && s.shadow.map) {
        u.tShadow.value = s.shadow.map.texture;
        u.uShadowMatrix.value.copy(s.shadow.matrix);
        u.uHasShadow.value = 1;
      } else {
        u.uHasShadow.value = 0;
      }
    },
  };
}

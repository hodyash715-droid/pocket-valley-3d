import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * Realistic picture (computers only): light travelling through the air.
 *
 * Each pixel marches its view ray through a low-lying layer of haze. At every step the sun's shadow
 * map says whether that bit of air is lit, so sunlight breaking past trees, roofs and cliffs draws
 * visible shafts, while shaded air stays dim. The haze thickens at dawn, in the rain and in low
 * hollows, and drifts slowly with the wind.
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

const FogShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.Texture | null },
    tShadow: { value: null as THREE.Texture | null },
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
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    #include <common>
    #include <packing>
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform sampler2D tShadow;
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

    float vHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float vNoise(vec3 x) {
      vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(vHash(i), vHash(i + vec3(1,0,0)), f.x), mix(vHash(i + vec3(0,1,0)), vHash(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(vHash(i + vec3(0,0,1)), vHash(i + vec3(1,0,1)), f.x), mix(vHash(i + vec3(0,1,1)), vHash(i + vec3(1,1,1)), f.x), f.y), f.z);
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
      float s = step(sc.z - 0.002, unpackRGBAToDepth(texture2D(tShadow, sc.xy)));
      return mix(0.5, s, smoothstep(0.0, 0.12, edge));
    }
    float hgPhase(float c, float g) { float g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }

    void main() {
      vec4 scene = texture2D(tDiffuse, vUv);
      float d = texture2D(tDepth, vUv).x;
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
      vec3 trans = vec3(1.0);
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
      vec3 col = sky ? scene.rgb * mix(1.0, trans.g, 0.5) + inscat * 0.35 : scene.rgb * trans + inscat;
      gl_FragColor = vec4(col, scene.a);
    }
  `,
};

export interface VolumetricPass {
  pass: ShaderPass;
  setDepth(tex: THREE.Texture | null): void;
  setSteps(n: number): void;
  update(camera: THREE.Camera, scene: THREE.Scene, state: VolumetricState, time: number): void;
}

export function createVolumetricPass(): VolumetricPass {
  const pass = new ShaderPass(FogShader);
  const u = pass.uniforms as typeof FogShader.uniforms;
  let sun: THREE.DirectionalLight | null = null;
  let sunScene: THREE.Scene | null = null;
  return {
    pass,
    setDepth(tex) {
      u.tDepth.value = tex;
    },
    setSteps(n) {
      u.uSteps.value = n;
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

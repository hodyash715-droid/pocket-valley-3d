import * as THREE from 'three';
import { getDrawScale } from './quality';
import { withoutTiny } from './tooSmall';
import { AIR_FOG_GLSL } from '../world/realisticBackdrop';

/**
 * Realistic picture (computers only): water that mirrors the world around it.
 *
 * One mirror image of the scene is drawn each frame (when any water is close and in view) from a
 * camera flipped under the water line, and every lake, pond, pool and sea samples it, bent by the
 * waves. Far away, on the lower quality levels and on the raised fountain basin the water mirrors
 * the sky reflection map instead. On top: wind waves made of several wave trains, depth colour,
 * shallow sand with dancing light, soft shore foam, a sharp sun (or moon) glitter and rain rings.
 * Phones never load any of this: they keep the painted water.
 */

export type RealisticWaterMode = 'lake' | 'pond' | 'fountain' | 'sea' | 'marsh' | 'mere' | 'lagoon';

const MODE_INDEX: Record<RealisticWaterMode, number> = { lake: 0, pond: 1, fountain: 2, sea: 3, marsh: 4, mere: 5, lagoon: 3 };

/** All the realistic water materials, so the shared mirror and sky map reach each one. */
const waterMaterials = new Set<THREE.ShaderMaterial>();
const sharedReflect = {
  texture: { value: null as THREE.Texture | null },
  matrix: { value: new THREE.Matrix4() },
  on: { value: 0 },
};
const sharedEnv = { texture: { value: null as THREE.Texture | null }, intensity: { value: 1 } };
const sharedRain = { value: 0 };
const waterAreas: WaterArea[] = [];

/** True for every surface made of the realistic water. */
export function isWaterMaterial(m: THREE.Material): boolean {
  return waterMaterials.has(m as THREE.ShaderMaterial);
}

/** Marks where water lies, so the mirror is drawn only when some of it is near and in view. */
export function registerWaterArea(area: WaterArea): void {
  waterAreas.push(area);
}

function cubeUvDefines(tex: THREE.Texture | null): Record<string, string | number> {
  // same numbers three.js derives for a PMREM map (WebGLPrograms.generateCubeUVSize)
  const h = (tex?.image as { height?: number } | undefined)?.height ?? 256 * 4;
  const maxMip = Math.log2(h) - 2;
  const texelHeight = 1 / h;
  const texelWidth = 1 / (3 * Math.max(Math.pow(2, maxMip), 7 * 16));
  return {
    ENVMAP_TYPE_CUBE_UV: '',
    CUBEUV_TEXEL_WIDTH: texelWidth.toFixed(10),
    CUBEUV_TEXEL_HEIGHT: texelHeight.toFixed(10),
    CUBEUV_MAX_MIP: maxMip.toFixed(1),
  };
}
let envHeight = -1;

/** Hands the current sky reflection map to every water surface (called when it is re-baked). */
export function setWaterEnvironment(tex: THREE.Texture | null, intensity: number): void {
  sharedEnv.texture.value = tex;
  sharedEnv.intensity.value = intensity;
  const h = (tex?.image as { height?: number } | undefined)?.height ?? -1;
  if (tex && h > 0 && h !== envHeight) {
    envHeight = h;
    const defs = cubeUvDefines(tex);
    for (const m of waterMaterials) {
      Object.assign(m.defines, defs);
      m.needsUpdate = true;
    }
  }
}

/** Rain on the water: 0 = none, 1 = downpour. */
export function setWaterRain(v: number): void {
  sharedRain.value = v;
}

const sharedSky = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() },
  uFogColor: { value: new THREE.Color(0xbfd6e6) },
  uFogNear: { value: 60 },
  uFogFar: { value: 220 },
  uLight: { value: new THREE.Color(1, 1, 1) },
  uSunColor: { value: new THREE.Color(3, 2.9, 2.6) },
};

export function createRealisticWaterMaterial(sunDir: THREE.Vector3, mode: RealisticWaterMode): THREE.ShaderMaterial {
  sharedSky.uSunDir.value.copy(sunDir).normalize();
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    // colour blends as usual; the alpha left behind tells the contact-shadow pass to skip open water
    // (it would draw black lines between lily pads and round every reed)
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    // a lagoon is sea whose shore can have any shape: its geometry says how far away the shore is (uv.x, metres)
    defines: { ...cubeUvDefines(sharedEnv.texture.value), ...(mode === 'lagoon' ? { LAGOON: '' } : {}) },
    uniforms: {
      // time, sun and fog are one shared set: the valley's water updates them for every sea and pool
      ...sharedSky,
      uMode: { value: MODE_INDEX[mode] },
      uCenter: { value: new THREE.Vector2(0, 0) },
      uEnv: sharedEnv.texture,
      uEnvIntensity: sharedEnv.intensity,
      uReflect: sharedReflect.texture,
      uReflectMatrix: sharedReflect.matrix,
      uReflectOn: sharedReflect.on,
      uRain: sharedRain,
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uMode;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        // a slow swell on the open water only (the mirror plane stays put, so keep it small)
        float amp = uMode > 2.5 && uMode < 3.5 ? 0.06 : (uMode < 0.5 ? 0.025 : 0.0);
        #ifdef LAGOON
          amp *= 0.4;
        #endif
        wp.y += sin(wp.x * 0.21 + uTime * 0.9) * cos(wp.z * 0.17 + uTime * 0.7) * amp;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <cube_uv_reflection_fragment>
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform float uMode;
      uniform vec3 uLight;
      uniform vec2 uCenter;
      uniform sampler2D uEnv;
      uniform float uEnvIntensity;
      uniform sampler2D uReflect;
      uniform mat4 uReflectMatrix;
      uniform float uReflectOn;
      uniform float uRain;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      ${AIR_FOG_GLSL}
      float h21(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 q) {
        vec2 i = floor(q); vec2 f = fract(q);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      // slope of a value-noise layer (finite difference), for fine wind ruffles
      vec2 noiseSlope(vec2 q) {
        float e = 0.08;
        float c = vnoise(q);
        return vec2(vnoise(q + vec2(e, 0.0)) - c, vnoise(q + vec2(0.0, e)) - c) / e;
      }

      // One deep-water wave train: adds its height slope at p. len = wavelength (m).
      void waveTrain(inout vec2 g, vec2 p, vec2 dir, float len, float steep, float phase, float fp) {
        float k = 6.2831853 / len;
        float w = sqrt(9.81 * k);
        float a = steep / k;
        // trains finer than the pixel footprint fade out instead of shimmering
        float keep = 1.0 - smoothstep(0.18, 0.6, fp / len);
        dir = normalize(dir);
        g += dir * (a * k * cos(k * dot(dir, p) - w * uTime + phase)) * keep;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / camDist;
        float fp = max(length(fwidth(p)), 0.002);

        // ---- how far from the shore (also stands in for depth) ----
        float shoreDist = 10.0;
        float bodyScale = 1.0;
        if (uMode < 0.5) {
          shoreDist = max(0.0, vWorldPos.z - 21.85);
        } else if (uMode < 1.5) {
          shoreDist = max(0.0, (1.0 - length(vUv - 0.5) * 2.0) * 3.25);
          bodyScale = 0.45;
        } else if (uMode < 2.5) {
          shoreDist = max(0.0, (1.0 - length(vUv - 0.5) * 2.0) * 1.25);
          bodyScale = 0.2;
        } else if (uMode < 3.5) {
          #ifdef LAGOON
          shoreDist = max(0.0, vUv.x);
          #else
          vec2 e = (p - uCenter) / vec2(58.0, 56.0);
          shoreDist = max(0.0, (length(e) - 1.0) * 57.0);
          #endif
          bodyScale = 1.8;
        } else if (uMode < 4.5) {
          shoreDist = max(0.0, (1.0 - length(vUv - 0.5) * 2.0) * 2.2);
          bodyScale = 0.28;
        } else {
          vec2 e = (vUv - 0.5) * 2.0;
          float l = max(length(e), 0.001);
          shoreDist = max(0.0, (1.0 - l) * length(e / l * vec2(17.0, 8.0)));
          bodyScale = 0.7;
        }
        float depthT = smoothstep(0.0, uMode > 2.5 && uMode < 3.5 ? 7.0 : 3.6, shoreDist);

        // ---- waves: a few wind-driven trains plus fine ruffles, calmer on small water ----
        vec2 g = vec2(0.0);
        float wind = uMode < 0.5 ? 1.0 : uMode < 1.5 ? 0.55 : uMode < 2.5 ? 0.35 : uMode < 3.5 ? 1.35 : uMode < 4.5 ? 0.3 : 0.62;
        float waveLen = uMode > 2.5 && uMode < 3.5 ? 1.8 : 1.0;
        waveTrain(g, p, vec2(1.0, 0.35), 9.0 * waveLen, 0.05 * wind, 0.0, fp);
        waveTrain(g, p, vec2(0.8, -0.6), 5.3 * waveLen, 0.06 * wind, 1.7, fp);
        waveTrain(g, p, vec2(0.3, 1.0), 3.1 * waveLen, 0.07 * wind, 4.1, fp);
        waveTrain(g, p, vec2(1.0, -0.15), 1.9 * waveLen, 0.08 * wind, 2.3, fp);
        waveTrain(g, p, vec2(-0.45, 1.0), 1.1 * waveLen, 0.08 * wind, 5.2, fp);
        waveTrain(g, p, vec2(0.95, 0.6), 0.62 * waveLen, 0.07 * wind, 0.9, fp);
        waveTrain(g, p, vec2(-0.2, -1.0), 0.37 * waveLen, 0.06 * wind, 3.3, fp);
        float fine = 1.0 - smoothstep(0.03, 0.12, fp);
        vec2 drift = vec2(uTime * 0.21, -uTime * 0.13);
        g += (noiseSlope(p * 2.3 + drift) - 0.5 * noiseSlope(p * 5.1 - drift * 1.7)) * 0.035 * wind * fine;
        // gusts: patches of rougher and glassier water drifting across
        float gust = smoothstep(0.25, 0.8, vnoise(p * 0.045 + vec2(uTime * 0.02, uTime * 0.012)));
        g *= mix(0.55, 1.25, gust);

        // rain: expanding rings in little cells
        if (uRain > 0.01) {
          for (int i = 0; i < 2; i++) {
            vec2 q = p * (i == 0 ? 1.6 : 2.3) + float(i) * 17.3;
            vec2 cell = floor(q);
            vec2 f = fract(q) - 0.5;
            float r = h21(cell + float(i) * 3.1);
            vec2 off = (vec2(h21(cell + 7.7), h21(cell + 1.9)) - 0.5) * 0.5;
            float t = fract(uTime * (0.9 + r * 0.6) + r);
            vec2 d = f - off;
            float dist = length(d);
            float ring = sin((dist - t * 0.45) * 60.0) * smoothstep(0.08, 0.0, abs(dist - t * 0.45)) * (1.0 - t);
            g += (dist > 0.001 ? d / dist : vec2(0.0)) * ring * 0.9 * uRain * fine * step(r, 0.35 + uRain * 0.6);
          }
        }

        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        float nv = max(dot(n, V), 0.0);

        // ---- light from the sky right now ----
        vec3 skyIrr = textureCubeUV(uEnv, vec3(0.0, 1.0, 0.0), 1.0).rgb * uEnvIntensity;
        vec3 L = normalize(uSunDir);
        float sunUp = clamp(L.y * 3.0, 0.0, 1.0);
        vec3 sunE = uSunColor * max(L.y, 0.0);

        // ---- the water body: sand under the shallows, deep green-blue further out ----
        bool marsh = uMode > 3.5 && uMode < 4.5;
        vec3 deepAlb = marsh ? vec3(0.006, 0.011, 0.006) : uMode > 2.5 ? vec3(0.004, 0.02, 0.03) : vec3(0.005, 0.026, 0.032);
        vec3 shallowAlb = marsh ? vec3(0.022, 0.026, 0.013) : uMode > 1.5 && uMode < 2.5 ? vec3(0.08, 0.1, 0.1) : vec3(0.085, 0.12, 0.095);
        // light dancing on the sand bottom
        float caus = vnoise(p * 1.7 + g * 2.0 + vec2(uTime * 0.3, -uTime * 0.2));
        caus = pow(1.0 - abs(caus * 2.0 - 1.0), 6.0) * (1.0 - depthT) * fine;
        vec3 alb = mix(shallowAlb * (1.0 + caus * 0.8 * sunUp), deepAlb, depthT);
        #ifdef LAGOON
        {
          // white sand under clear water: green glass near the beach, turquoise, then blue; dark patches are coral
          float net = pow(1.0 - abs(vnoise(p * 1.1 + g * 1.5 + vec2(uTime * 0.21, -uTime * 0.16)) + vnoise(p * 1.9 - vec2(uTime * 0.17, uTime * 0.23)) - 1.0), 7.0) * fine;
          alb = mix(vec3(0.36, 0.40, 0.27), vec3(0.030, 0.225, 0.225), smoothstep(0.0, 11.0, shoreDist));
          alb *= 1.0 + net * 0.7 * sunUp * (1.0 - smoothstep(4.0, 22.0, shoreDist));
          float grown = vnoise(p * 0.13 + 3.0) * 0.5 + vnoise(p * 0.41) * 0.32 + vnoise(p * 1.3 + g) * 0.18;
          float reef = smoothstep(0.50, 0.60, grown) * smoothstep(3.0, 9.0, shoreDist) * (1.0 - smoothstep(28.0, 44.0, shoreDist));
          alb = mix(alb, alb * vec3(0.30, 0.42, 0.42) + vec3(0.010, 0.004, 0.0), reef * 0.85);
          alb = mix(alb, vec3(0.004, 0.040, 0.078), smoothstep(13.0, 46.0, shoreDist));
        }
        #endif
        vec3 body = alb * (skyIrr + sunE * 0.9);

        // ---- reflection: the mirrored world where we have it, the sky map elsewhere ----
        vec3 R = reflect(-V, n);
        R.y = abs(R.y);
        vec3 envRefl = textureCubeUV(uEnv, R, 0.04).rgb * uEnvIntensity;
        vec3 refl = envRefl;
        if (uReflectOn > 0.001 && (uMode < 1.5 || uMode > 2.5)) {
          vec4 pr = uReflectMatrix * vec4(vWorldPos.x, 0.0, vWorldPos.z, 1.0);
          vec2 ruv = pr.xy / pr.w;
          // waves bend the mirror image, less so far away where the waves look small
          ruv += n.xz * vec2(0.7, 1.0) * 0.14 / (1.0 + camDist * 0.012);
          vec2 inside = smoothstep(vec2(0.0), vec2(0.04), ruv) * smoothstep(vec2(0.0), vec2(0.04), 1.0 - ruv);
          vec3 planar = texture2D(uReflect, clamp(ruv, 0.001, 0.999)).rgb;
          refl = mix(envRefl, planar, uReflectOn * inside.x * inside.y);
        }

        float F = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
        vec3 col = mix(body, refl, F);

        // ---- sun (or moon) glitter: a sharp highlight on every wave facet that catches it ----
        vec3 H = normalize(L + V);
        float nh = max(dot(n, H), 0.0);
        float rough = mix(0.07, 0.11, gust);
        float a2 = rough * rough * rough * rough;
        float dd = nh * nh * (a2 - 1.0) + 1.0;
        float D = a2 / (PI * dd * dd);
        float Fh = 0.02 + 0.98 * pow(1.0 - max(dot(V, H), 0.0), 5.0);
        float spec = min(D * Fh / (4.0 * max(nv, 0.08)), 80.0);
        col += uSunColor * spec * step(0.0, L.y) * max(dot(n, L), 0.0);

        // ---- shore foam: thin lacy line on the beach edge, gone a metre out ----
        float lace = vnoise(p * 3.2 + vec2(uTime * 0.25, uTime * 0.1)) * vnoise(p * 7.0 - vec2(uTime * 0.2, 0.0));
        float surge = 0.35 + 0.35 * sin(uTime * 0.9 + p.x * 0.35 + p.y * 0.2);
        float foamBand = 1.0 - smoothstep(0.0, 0.25 + surge * 0.45, shoreDist);
        float foamTrail = smoothstep(0.6, 0.85, sin(shoreDist * 4.0 - uTime * 1.4 + lace * 3.0)) * (1.0 - smoothstep(0.3, 1.6, shoreDist)) * 0.5;
        float foam = clamp((foamBand * 0.9 + foamTrail) * smoothstep(0.08, 0.32, lace + foamBand * 0.3), 0.0, 1.0);
        foam *= marsh ? 0.0 : uMode > 4.5 ? 0.3 : uMode > 1.5 && uMode < 2.5 ? 0.35 : 1.0;
        col = mix(col, vec3(0.72) * (skyIrr + sunE * 0.8), foam * 0.85);

        // ---- distance fog, as the rest of the world gets ----
        float fogFactor = uFogNear < 0.0 ? airFog(camDist, uFogFar) : smoothstep(uFogNear, uFogFar, camDist) * 0.85;
        col = mix(col, uFogColor, fogFactor);

        #ifdef LAGOON
        float alpha = mix(0.16, 1.0, max(max(F, foam), smoothstep(0.0, 6.5, shoreDist)));
        #else
        float alpha = mix(0.9, 1.0, max(F, depthT));
        #endif
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  waterMaterials.add(mat);
  mat.addEventListener('dispose', () => waterMaterials.delete(mat));
  return mat;
}

/** A spot where water lies (near y = 0), so the mirror is only drawn when water can be seen. */
export interface WaterArea {
  box: THREE.Box3;
  /** The water's material: once it is disposed the area is dropped. */
  mat: THREE.Material;
}

export interface WaterMirror {
  /** Other materials to leave out of the mirror image (the water itself is always left out). */
  hide: Set<THREE.Material>;
  /**
   * Draws the mirror image for this frame if water is near and in view; scale 0 turns it off.
   * `blurred` = the background is out of focus (a fight), so distant water does without.
   * `rest` = every other frame keeps the last image, which stays where it was in the world, unless the view jumped.
   */
  render(scene: THREE.Scene, camera: THREE.Camera, scale: number, blurred?: boolean, rest?: boolean): void;
  dispose(): void;
}

/** How much wider than the view the mirror image is. */
const WIDER = 1.15;

/** The flipped-camera mirror at water level (Reflector-style oblique clipping). */
export function createWaterMirror(renderer: THREE.WebGLRenderer): WaterMirror {
  const planeY = 0.0;
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 });
  target.texture.generateMipmaps = false;
  target.texture.minFilter = THREE.LinearFilter;
  sharedReflect.texture.value = target.texture;

  const hide = new Set<THREE.Material>();
  const areas = waterAreas;
  const virtualCam = new THREE.PerspectiveCamera();
  const frustum = new THREE.Frustum();
  const projView = new THREE.Matrix4();
  const camPos = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  const rot = new THREE.Matrix4();
  const normal = new THREE.Vector3(0, 1, 0);
  const planePoint = new THREE.Vector3(0, planeY, 0);
  const view = new THREE.Vector3();
  const tgt = new THREE.Vector3();
  const plane = new THREE.Plane();
  const clipPlane = new THREE.Vector4();
  const q = new THREE.Vector4();
  const size = new THREE.Vector2();
  const span = new THREE.Vector3();
  const hiddenState: THREE.Material[] = [];
  let fade = 0;
  let rested = true;
  const lastPos = new THREE.Vector3();
  const lastTurn = new THREE.Quaternion();
  const turn = new THREE.Quaternion();

  /** How clearly the mirror shows on the water in view: 1 near by .. 0 too far away to tell. */
  const pickVisible = (camera: THREE.Camera, blurred: boolean): number => {
    projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projView);
    camPos.setFromMatrixPosition(camera.matrixWorld);
    let best = 0;
    for (let i = areas.length - 1; i >= 0; i--) {
      const a = areas[i];
      if (!waterMaterials.has(a.mat as THREE.ShaderMaterial)) {
        areas.splice(i, 1);
        continue;
      }
      if (!frustum.intersectsBox(a.box)) continue;
      // a pond is a sliver of light long before a lake is
      a.box.getSize(span);
      const reach = THREE.MathUtils.clamp(Math.max(span.x, span.z) * 3.8, 20, 85) * (blurred ? 0.5 : 1);
      best = Math.max(best, 1 - THREE.MathUtils.smoothstep(a.box.distanceToPoint(camPos), reach * 0.65, reach));
    }
    return best;
  };

  return {
    hide,
    render(scene, camera, scale, blurred = false, rest = false) {
      const cam = camera as THREE.PerspectiveCamera;
      if (scale <= 0 || !cam.isPerspectiveCamera) {
        sharedReflect.on.value = 0;
        return;
      }
      // fades out with distance rather than popping
      fade = pickVisible(cam, blurred);
      sharedReflect.on.value = fade;
      if (fade <= 0.001) {
        rested = true; // the image is old by the time water comes into view again
        return;
      }
      if (camPos.y <= planeY + 0.05) {
        sharedReflect.on.value = 0;
        rested = true;
        return;
      }

      renderer.getDrawingBufferSize(size);
      const w = Math.max(64, Math.round(size.x * scale * getDrawScale()));
      const h = Math.max(64, Math.round(size.y * scale * getDrawScale()));
      const resized = target.width !== w || target.height !== h;
      if (resized) target.setSize(w, h);

      turn.setFromRotationMatrix(cam.matrixWorld);
      if (rest && !rested && !resized && lastPos.distanceTo(camPos) < 0.2 && lastTurn.angleTo(turn) < 0.02) {
        rested = true;
        return;
      }
      rested = false;
      lastPos.copy(camPos);
      lastTurn.copy(turn);

      // camera flipped under the water line (as three.js Reflector does it)
      view.subVectors(planePoint.set(camPos.x, planeY, camPos.z), camPos);
      view.reflect(normal).negate().add(planePoint);
      rot.extractRotation(cam.matrixWorld);
      lookAt.set(0, 0, -1).applyMatrix4(rot).add(camPos);
      tgt.subVectors(planePoint, lookAt).reflect(normal).negate().add(planePoint);
      virtualCam.position.copy(view);
      virtualCam.up.set(0, 1, 0).applyMatrix4(rot).reflect(normal);
      virtualCam.lookAt(tgt);
      virtualCam.near = cam.near;
      virtualCam.far = Math.min(cam.far, 260);
      virtualCam.updateMatrixWorld();
      // a little wider than the view: ripples look past its edges, and so does a turning head while the image rests
      virtualCam.projectionMatrix.copy(cam.projectionMatrix);
      virtualCam.projectionMatrix.elements[0] /= WIDER;
      virtualCam.projectionMatrix.elements[5] /= WIDER;
      virtualCam.projectionMatrixInverse.copy(virtualCam.projectionMatrix).invert();
      virtualCam.layers.mask = cam.layers.mask;

      const tm = sharedReflect.matrix.value;
      tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
      tm.multiply(virtualCam.projectionMatrix).multiply(virtualCam.matrixWorldInverse);

      // oblique near plane = the water surface, so nothing under it shows in the mirror
      plane.setFromNormalAndCoplanarPoint(normal, planePoint);
      plane.applyMatrix4(virtualCam.matrixWorldInverse);
      clipPlane.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const pm = virtualCam.projectionMatrix;
      q.x = (Math.sign(clipPlane.x) + pm.elements[8]) / pm.elements[0];
      q.y = (Math.sign(clipPlane.y) + pm.elements[9]) / pm.elements[5];
      q.z = -1.0;
      q.w = (1.0 + pm.elements[10]) / pm.elements[14];
      clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
      pm.elements[2] = clipPlane.x;
      pm.elements[6] = clipPlane.y;
      pm.elements[10] = clipPlane.z + 1.0 - 0.003;
      pm.elements[14] = clipPlane.w;

      hiddenState.length = 0;
      for (const set of [hide, waterMaterials] as Set<THREE.Material>[]) {
        for (const m of set) {
          if (m.visible) {
            hiddenState.push(m);
            m.visible = false;
          }
        }
      }
      const prevTarget = renderer.getRenderTarget();
      const prevShadow = renderer.shadowMap.autoUpdate;
      const prevNeeds = renderer.shadowMap.needsUpdate;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(target);
      renderer.clear();
      withoutTiny(cam, true, () => renderer.render(scene, virtualCam));
      renderer.setRenderTarget(prevTarget);
      renderer.shadowMap.autoUpdate = prevShadow;
      renderer.shadowMap.needsUpdate = prevNeeds;
      for (const m of hiddenState) m.visible = true;
    },
    dispose() {
      target.dispose();
      if (sharedReflect.texture.value === target.texture) sharedReflect.texture.value = null;
      sharedReflect.on.value = 0;
    },
  };
}

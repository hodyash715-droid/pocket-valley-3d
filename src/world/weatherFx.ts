import * as THREE from 'three';
import type { AtmosphereState } from './atmosphere';

/*
 * Rain, snow and drifting ash. Each is one draw call: the drops live in a box that wraps around
 * the camera, and the fall itself runs in the vertex shader, so the CPU cost is two uniforms.
 */

export interface WeatherFx {
  group: THREE.Group;
  update(elapsed: number, camera: THREE.Camera, atmosphere: AtmosphereState): void;
  dispose(): void;
}

const RAIN_COUNT = 2600;
const FLAKE_COUNT = 1500;
const BOX = 46;
const HEIGHT = 24;

const WRAP = /* glsl */ `
  uniform vec3 uCam;
  uniform float uTime;
  uniform float uAmount;
  attribute vec3 aSeed;
  vec3 wrapAroundCamera(vec3 base, float fallSpeed, vec2 drift) {
    vec2 xz = fract(base.xz + drift - uCam.xz / ${BOX.toFixed(1)}) - 0.5;
    float y = fract(base.y - uTime * fallSpeed / ${HEIGHT.toFixed(1)});
    return vec3(uCam.x + xz.x * ${BOX.toFixed(1)}, y * ${HEIGHT.toFixed(1)} - 1.0, uCam.z + xz.y * ${BOX.toFixed(1)});
  }
`;

export function createWeatherFx(): WeatherFx {
  const group = new THREE.Group();
  group.name = 'WeatherFx';

  // ---- Rain: short slanted streaks ----
  const rainPos = new Float32Array(RAIN_COUNT * 2 * 3);
  const rainSeed = new Float32Array(RAIN_COUNT * 2 * 3);
  const rainEnd = new Float32Array(RAIN_COUNT * 2);
  for (let i = 0; i < RAIN_COUNT; i++) {
    const x = Math.random();
    const y = Math.random();
    const z = Math.random();
    const s = Math.random();
    for (let k = 0; k < 2; k++) {
      rainPos.set([x, y, z], (i * 2 + k) * 3);
      rainSeed.set([s, Math.random(), i / RAIN_COUNT], (i * 2 + k) * 3);
      rainEnd[i * 2 + k] = k;
    }
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  rainGeo.setAttribute('aSeed', new THREE.BufferAttribute(rainSeed, 3));
  rainGeo.setAttribute('aEnd', new THREE.BufferAttribute(rainEnd, 1));
  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uCam: { value: new THREE.Vector3() },
      uTime: { value: 0 },
      uAmount: { value: 0 },
      uColor: { value: new THREE.Color(0xcfe4ff) },
    },
    vertexShader: /* glsl */ `
      ${WRAP}
      attribute float aEnd;
      varying float vAlpha;
      void main() {
        float speed = 30.0 + aSeed.x * 10.0;
        vec3 p = wrapAroundCamera(position, speed, vec2(0.0));
        p += vec3(0.16, 1.0, 0.05) * aEnd * (0.75 + aSeed.x * 0.5);
        vAlpha = (aSeed.z < uAmount ? 1.0 : 0.0) * (0.25 + aEnd * 0.45);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.01) discard;
        gl_FragColor = vec4(uColor, vAlpha);
      }
    `,
  });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  rain.renderOrder = 5;
  group.add(rain);

  // ---- Snow and ash: soft round flakes ----
  const flakePos = new Float32Array(FLAKE_COUNT * 3);
  const flakeSeed = new Float32Array(FLAKE_COUNT * 3);
  for (let i = 0; i < FLAKE_COUNT; i++) {
    flakePos.set([Math.random(), Math.random(), Math.random()], i * 3);
    flakeSeed.set([Math.random(), Math.random(), i / FLAKE_COUNT], i * 3);
  }
  const flakeGeo = new THREE.BufferGeometry();
  flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
  flakeGeo.setAttribute('aSeed', new THREE.BufferAttribute(flakeSeed, 3));
  const flakeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uCam: { value: new THREE.Vector3() },
      uTime: { value: 0 },
      uAmount: { value: 0 },
      uColor: { value: new THREE.Color(0xffffff) },
      uSpeed: { value: 2.4 },
      uSize: { value: 1 },
      uRise: { value: 0 },
    },
    vertexShader: /* glsl */ `
      ${WRAP}
      uniform float uSpeed;
      uniform float uSize;
      uniform float uRise;
      varying float vAlpha;
      void main() {
        float sway = uTime * (0.25 + aSeed.x * 0.3) + aSeed.y * 6.28;
        vec2 drift = vec2(sin(sway), cos(sway * 0.8)) * 0.012 + vec2(uTime * 0.004, 0.0);
        // ash rises on the heat, snow falls
        vec3 p = wrapAroundCamera(position, mix(uSpeed, -uSpeed * 0.5, uRise) * (0.7 + aSeed.x * 0.6), drift);
        vAlpha = aSeed.z < uAmount ? 0.55 + aSeed.y * 0.4 : 0.0;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_PointSize = min(uSize * (0.6 + aSeed.y * 0.8) * 150.0 / max(1.0, -mv.z), 11.0 * uSize);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.15, d) * vAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
  const flakes = new THREE.Points(flakeGeo, flakeMat);
  flakes.frustumCulled = false;
  flakes.renderOrder = 5;
  group.add(flakes);

  const snowColor = new THREE.Color(0xffffff);
  const ashColor = new THREE.Color(2.2, 1.0, 0.35); // glowing embers, bright enough to bloom
  const camPos = new THREE.Vector3();

  return {
    group,
    update(elapsed, camera, a) {
      camera.getWorldPosition(camPos);
      const rainAmount = a.precipitation === 'rain' ? a.fall : 0;
      const flakeAmount = a.precipitation === 'rain' ? 0 : a.fall;
      rain.visible = rainAmount > 0.01;
      flakes.visible = flakeAmount > 0.01;
      if (rain.visible) {
        rainMat.uniforms.uCam.value.copy(camPos);
        rainMat.uniforms.uTime.value = elapsed;
        rainMat.uniforms.uAmount.value = rainAmount;
        rainMat.uniforms.uColor.value.setRGB(0.55 + a.daylight * 0.3, 0.66 + a.daylight * 0.26, 0.86 + a.daylight * 0.14);
      }
      if (flakes.visible) {
        const ash = a.precipitation === 'ash';
        flakeMat.uniforms.uCam.value.copy(camPos);
        flakeMat.uniforms.uTime.value = elapsed;
        flakeMat.uniforms.uAmount.value = flakeAmount * (ash ? 0.5 : 1);
        flakeMat.uniforms.uColor.value.copy(ash ? ashColor : snowColor);
        if (!ash) flakeMat.uniforms.uColor.value.multiplyScalar(0.55 + a.daylight * 0.45);
        flakeMat.uniforms.uSpeed.value = ash ? 1.6 : 2.4;
        flakeMat.uniforms.uSize.value = ash ? 0.7 : 1;
        flakeMat.uniforms.uRise.value = ash ? 1 : 0;
        flakeMat.blending = ash ? THREE.AdditiveBlending : THREE.NormalBlending;
      }
    },
    dispose() {
      group.removeFromParent();
      rainGeo.dispose();
      rainMat.dispose();
      flakeGeo.dispose();
      flakeMat.dispose();
    },
  };
}

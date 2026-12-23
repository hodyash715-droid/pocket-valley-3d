import * as THREE from 'three';
import type { AtmosphereState } from '../atmosphere';
import { ISLE } from './land';
import { ISLE_NOISE, isleLight } from './snow';

/** The air over Frostveil Isle (computers only): northern lights on clear nights, and by day fine ice
 *  dust that glitters in the sun. */

function auroraMesh(strength: THREE.IUniform<number>): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    uniforms: { uIsleTime: isleLight.time, uStrength: strength },
    vertexShader: /* glsl */ `
      varying vec3 vRay;
      void main() {
        vRay = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position.z = gl_Position.w * 0.99995; // behind the mountains
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vRay;
      uniform float uIsleTime; uniform float uStrength;
      ${ISLE_NOISE}
      // how close this point of the sheet is to a curtain (1 = on it)
      float curtain(vec2 p, float t) {
        vec2 q = p;
        q.x += (isFbm(p * 0.55 + vec2(t * 0.05, 0.0)) - 0.5) * 3.4;
        q.y += (isFbm(p * 0.40 + vec2(9.0, t * 0.04)) - 0.5) * 2.6;
        float line = abs(isNoise(vec2(q.x * 0.34 + q.y * 0.55, q.y * 0.07 - t * 0.012)) - 0.5);
        float fold = exp(-line * line * 420.0) + 0.10 * exp(-line * line * 40.0);
        return fold * smoothstep(0.16, 0.50, isNoise(p * 0.22 + vec2(t * 0.03, 3.0)));
      }
      void main() {
        vec3 d = normalize(vRay);
        if (d.y < 0.035) discard;
        float t = uIsleTime;
        vec3 sum = vec3(0.0);
        float jitter = isHash(gl_FragCoord.xy);
        const int N = 20;
        for (int i = 0; i < N; i++) {
          float h = (float(i) + jitter) / float(N);     // height within the curtain
          float up = 1.0 + h * 1.15;
          vec2 p = d.xz / (d.y + 0.16) * up * 1.9;
          float c = curtain(p, t);
          float rays = 0.45 + 0.55 * isNoise(vec2(p.x * 5.0 + p.y * 3.0, t * 0.35));
          float body = smoothstep(0.0, 0.07, h) * exp(-h * 3.4);
          vec3 col = mix(vec3(0.10, 1.0, 0.50), vec3(0.16, 0.55, 0.95), smoothstep(0.12, 0.55, h));
          col = mix(col, vec3(0.62, 0.20, 0.80), smoothstep(0.45, 1.0, h));
          col = mix(vec3(0.75, 0.35, 0.55), col, smoothstep(0.0, 0.06, h));
          sum += col * c * body * rays;
        }
        sum *= 9.0 / float(N) * smoothstep(0.03, 0.14, d.y) * (1.0 - 0.45 * smoothstep(0.6, 1.0, d.y));
        gl_FragColor = vec4(sum * uStrength, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2 + 0.05), mat);
  mesh.name = 'NorthernLights';
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.position.set(ISLE.x, 0, ISLE.z);
  mesh.updateMatrixWorld();
  return mesh;
}

const DUST = 700;

function iceDust(sun: THREE.IUniform<THREE.Vector3>, strength: THREE.IUniform<number>): THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const geo = new THREE.BufferGeometry();
  const seeds = new Float32Array(DUST * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = (Math.sin(i * 91.7 + 3.1) * 43758.5453) % 1;
  geo.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uIsleTime: isleLight.time, uSun: sun, uStrength: strength },
    vertexShader: /* glsl */ `
      uniform float uIsleTime; uniform vec3 uSun; uniform float uStrength;
      varying float vShine;
      void main() {
        vec3 size = vec3(22.0, 9.0, 22.0);
        vec3 p = fract(position) * size + vec3(0.55, -0.16, 0.38) * uIsleTime + sin(uIsleTime * 0.5 + position * 40.0) * 0.25;
        p = mod(p - cameraPosition + size * 0.5, size) - size * 0.5 + cameraPosition;
        vec3 toEye = normalize(cameraPosition - p);
        // each flake turns; it flashes when it happens to mirror the sun
        float turn = sin(uIsleTime * (2.0 + 3.0 * fract(position.x * 17.0)) + position.y * 90.0);
        float towards = pow(max(0.0, dot(-toEye, uSun)), 5.0);
        vShine = pow(max(0.0, turn), 14.0) * (0.35 + 2.4 * towards) * uStrength;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vShine *= smoothstep(1.0, 2.5, -mv.z) * (1.0 - smoothstep(8.0, 11.0, -mv.z));
        gl_PointSize = clamp(projectionMatrix[1][1] * 14.0 / max(0.5, -mv.z), 1.5, 5.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vShine;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float a = smoothstep(0.5, 0.0, length(q));
        gl_FragColor = vec4(vec3(1.0, 0.97, 0.90) * a * a * vShine, 1.0);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'IceDust';
  points.frustumCulled = false;
  points.renderOrder = 8;
  return points;
}

export interface PolarSky { group: THREE.Group; applyAtmosphere(a: AtmosphereState): void; update(elapsed: number): void; dispose(): void }

export function createPolarSky(): PolarSky {
  const group = new THREE.Group();
  group.name = 'PolarSky';
  const lights = { value: 0 }, glitter = { value: 0 }, sun = { value: new THREE.Vector3(0, 1, 0) };
  const aurora = auroraMesh(lights);
  const dust = iceDust(sun, glitter);
  group.add(aurora, dust);
  let clear = 0;
  return {
    group,
    applyAtmosphere(a) {
      clear = THREE.MathUtils.smoothstep(a.stars, 0.35, 0.95);
      sun.value.copy(a.sunDir);
      glitter.value = a.daylight * a.sunGlow * (1 - a.overcast) * (1 - a.fall);
    },
    update(elapsed) {
      const pulse = 0.72 + 0.2 * Math.sin(elapsed * 0.11) + 0.08 * Math.sin(elapsed * 0.37 + 1);
      lights.value = clear * pulse;
      aurora.visible = lights.value > 0.01;
      dust.visible = glitter.value > 0.02;
      isleLight.aurora.value.setRGB(0.07, 0.42, 0.26).multiplyScalar(lights.value * (0.9 + 0.1 * Math.sin(elapsed * 0.9)));
    },
    dispose() {
      for (const m of [aurora, dust]) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    },
  };
}

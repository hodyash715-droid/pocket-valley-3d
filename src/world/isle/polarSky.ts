import * as THREE from 'three';
import type { AtmosphereState } from '../atmosphere';
import { ISLE } from './land';
import { ISLE_NOISE, isleLight } from './snow';

/** The air over Frostveil Isle (computers only): northern lights on clear nights, and by day fine ice
 *  dust that glitters in the sun. */

function auroraMesh(strength: THREE.IUniform<number>): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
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
      // Three bands of curtains, one behind the other. Each is a line on the ground plan that wanders and
      // folds back on itself; we look at it from the side, so a fold shows as a brighter pleat.
      vec3 band(vec3 d, float away, float base, float tall, float seed, float t) {
        vec2 a = d.xz / max(length(d.xz), 1e-3); // the direction as a point on a circle: no seam anywhere
        float e = d.y / max(length(d.xz), 1e-3);
        // the whole band sways, higher in some directions than in others
        float sway = isNoise(a * 1.1 + seed + t * 0.020) + 0.5 * isNoise(a * 3.1 + seed * 2.0 - t * 0.016);
        float foot = base + (sway - 0.72) * 0.26;
        float fold = isNoise(a * 5.0 + seed + 3.0 + sway * 1.7 + t * 0.030) * 0.6 + isNoise(a * 13.0 + seed + 7.0 - t * 0.055) * 0.4;
        foot += (fold - 0.5) * 0.085;
        float h = (e - foot) / (tall * (0.65 + 0.7 * fold));
        if (h < -0.12) return vec3(0.0);
        float pleat = pow(smoothstep(0.22, 0.85, fold), 1.6);
        float rays = isNoise(a * 40.0 + seed + fold * 3.5 + t * 0.10) * 0.6 + isNoise(a * 100.0 + seed + 5.0 + fold * 6.0 - t * 0.16) * 0.4;
        rays = mix(0.55, smoothstep(0.15, 0.95, rays) * 1.5, smoothstep(0.02, 0.5, h));
        // a sharp lower edge, then fading upwards, further up where the rays are strong
        float body = smoothstep(-0.05, 0.05, h) * exp(-max(h, 0.0) * (3.6 - 1.5 * rays));
        float where = smoothstep(0.14, 0.50, isNoise(a * 0.95 + seed * 3.0 - t * 0.010));
        vec3 col = mix(vec3(0.02, 0.95, 0.34), vec3(0.02, 0.52, 0.72), smoothstep(0.15, 0.75, h));
        col = mix(col, vec3(0.42, 0.16, 0.78), smoothstep(0.45, 1.25, h) * 0.8);
        col += vec3(0.55, 0.10, 0.28) * exp(-abs(h) * 26.0) * 0.5;
        return col * body * rays * (0.16 + pleat * 1.25) * where * away;
      }
      void main() {
        vec3 d = normalize(vRay);
        if (d.y < 0.01) discard;
        float t = uIsleTime;
        vec3 sum = band(d, 1.0, 0.17, 0.30, 2.0, t) + band(d, 0.6, 0.34, 0.42, 11.0, t * 1.2) + band(d, 0.40, 0.11, 0.16, 23.0, t * 0.8);
        // the arc behind them, faint and still
        sum += vec3(0.05, 0.42, 0.26) * 0.10 * exp(-pow((d.y - 0.24) / 0.17, 2.0));
        sum *= smoothstep(0.01, 0.07, d.y) * 0.50;
        gl_FragColor = vec4(sum * uStrength, 0.0); // the picture's alpha is a message to the contact-shadow pass: leave it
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
    transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.AdditiveBlending, fog: false,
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
        gl_FragColor = vec4(vec3(1.0, 0.97, 0.90) * a * a * vShine, 0.0);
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
      isleLight.aurora.value.setRGB(0.05, 0.22, 0.19).multiplyScalar(lights.value * (0.9 + 0.1 * Math.sin(elapsed * 0.9)));
    },
    dispose() {
      for (const m of [aurora, dust]) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    },
  };
}

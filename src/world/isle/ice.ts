import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISLE_NOISE, isleLight, SNOW_COLOUR } from './snow';
import { seeded } from './land';

/**
 * Clear old ice (computers only). It shows the sky bent through its body, bluer the thicker it is, with
 * white cracks and trails of bubbles inside, a sharp shine on its faces and snow on whatever faces up.
 */
export interface IceOptions {
  /** How much light the ice gives off at night, and by day. */
  glow?: number;
  snow?: number;
  /** Metres of ice the light crosses: small for icicles, large for bergs. */
  thick?: number;
  polished?: boolean;
}

export function iceMaterial({ glow = 0, snow = 0.6, thick = 1, polished = false }: IceOptions = {}): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uIsleTime: isleLight.time,
      uIsleGlow: isleLight.glow,
      uIce: { value: new THREE.Vector4(glow, snow, thick, polished ? 1 : 0) },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vIceAt; varying vec3 vIceN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec4 iceP = vec4(transformed, 1.0); vec3 iceN = objectNormal;
          #ifdef USE_INSTANCING
            iceP = instanceMatrix * iceP; iceN = mat3(instanceMatrix) * iceN;
          #endif
          vIceAt = (modelMatrix * iceP).xyz; vIceN = normalize(mat3(modelMatrix) * iceN);
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vIceAt; varying vec3 vIceN;
        uniform vec4 uIce; uniform float uIsleTime; uniform float uIsleGlow;
        vec3 iceWorldN; float iceSnow; float iceFacing; vec3 iceInside; float iceFog;
        ${ISLE_NOISE}
        float ice3(vec3 q) { // smooth noise in space
          float i = floor(q.y), f = fract(q.y); f = f * f * (3.0 - 2.0 * f);
          return mix(isNoise(q.xz + i * 17.31), isNoise(q.xz + (i + 1.0) * 17.31), f);
        }`)
      .replace('#include <map_fragment>', `
        {
          vec3 V = normalize(vIceAt - cameraPosition);
          vec3 N = normalize(vIceN);
          float near = 1.0 - smoothstep(14.0, 50.0, distance(vIceAt, cameraPosition));
          // faces are never quite flat: shallow scoops from wind and melting
          vec3 q = vIceAt * 2.1;
          vec3 wave = vec3(ice3(q), ice3(q + 9.7), ice3(q + 21.3)) - 0.5;
          iceWorldN = normalize(N + wave * mix(0.34, 0.10, uIce.w));
          iceFacing = saturate(dot(iceWorldN, -V));
          vec3 R = refract(V, iceWorldN, 0.76);
          float white = 0.0, milk = 0.0;
          float reach = 0.10 * uIce.z;
          vec3 p = vIceAt;
          for (int i = 0; i < 4; i++) {
            p += R * reach * (0.6 + float(i));
            float fade = 1.0 - float(i) * 0.2;
            // cracks: thin curved sheets seen edge on
            float c = abs(ice3(p * vec3(1.9, 0.9, 1.9) / max(0.6, uIce.z * 0.7) + float(i) * 3.1) - 0.5);
            white += (1.0 - smoothstep(0.0, 0.030, c)) * fade * 0.42;
            float b = ice3(p * 13.0 / max(0.7, uIce.z * 0.6));
            white += smoothstep(0.80, 0.92, b) * fade * 0.35 * near;
            milk += ice3(p * 1.1 / max(0.8, uIce.z) + 40.0) * 0.25;
          }
          iceFog = smoothstep(0.46, 0.72, milk);
          float depth = uIce.z * (0.35 + 0.9 * iceFacing) * (1.0 - 0.45 * iceFog);
          vec3 through = vec3(0.4, 0.55, 0.7);
          #ifdef USE_ENVMAP
            through = textureCubeUV(envMap, envMapRotation * normalize(R + vec3(0.0, 0.25, 0.0)), 0.35).rgb * envMapIntensity;
          #endif
          vec3 tint = exp(-depth * vec3(1.55, 0.50, 0.24));
          iceInside = through * tint * 0.95;
          float shine = max(max(through.r, through.g), through.b);
          iceInside += shine * vec3(0.72, 0.90, 1.0) * min(white, 1.0) * 0.55;
          iceSnow = uIce.y <= 0.0 ? 0.0 : smoothstep(0.42, 0.62, N.y * 0.75 + (isFbm(vIceAt.xz * 2.4) - 0.5) * 0.7 + (uIce.y - 0.5) * 0.5);
          diffuseColor.rgb = mix(mix(vec3(0.10, 0.24, 0.32), vec3(0.42, 0.60, 0.70), iceFog * 0.8 + min(white, 1.0) * 0.3), ${SNOW_COLOUR}, iceSnow);
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(0.07, 0.34, iceFog), 0.88, iceSnow);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(iceWorldN, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', `
        {
          float clear = (1.0 - iceSnow) * (0.25 + 0.75 * iceFacing);
          float beat = 0.85 + 0.15 * sin(uIsleTime * 1.1 + vIceAt.x);
          totalEmissiveRadiance += iceInside * clear;
          totalEmissiveRadiance += vec3(0.07, 0.42, 0.72) * uIce.x * (0.10 + uIsleGlow) * beat * clear * (0.45 + iceFog * 0.9 + dot(iceInside, vec3(0.3)));
        }`);
  };
  const key = `pv-ice-1`;
  mat.customProgramCacheKey = () => key;
  return mat;
}

/** One ice crystal: six uneven sides, a little narrower at the foot, a slanting point. Stands on y = 0. */
export function crystalGeometry(height: number, radius: number, rnd: () => number, sides = 6): THREE.BufferGeometry {
  const ring = Array.from({ length: sides }, (_, i) => {
    const a = ((i + (rnd() - 0.5) * 0.45) / sides) * Math.PI * 2;
    const r = radius * (0.82 + rnd() * 0.36);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const shoulder = height * (0.62 + rnd() * 0.18);
  const tip = [(rnd() - 0.5) * radius * 0.9, height, (rnd() - 0.5) * radius * 0.9];
  const pos: number[] = [];
  const tri = (a: number[], b: number[], c: number[]): void => { pos.push(...a, ...b, ...c); };
  const cut = ring.map(() => shoulder + (rnd() - 0.5) * radius * 0.9);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    const a0 = [ring[i][0] * 0.86, -0.25, ring[i][1] * 0.86], b0 = [ring[j][0] * 0.86, -0.25, ring[j][1] * 0.86];
    const a1 = [ring[i][0], cut[i], ring[i][1]], b1 = [ring[j][0], cut[j], ring[j][1]];
    tri(a0, a1, b0);
    tri(b0, a1, b1);
    tri(a1, tip, b1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.computeVertexNormals();
  return geo;
}

/** Crystals growing from one spot, the tallest in the middle, the rest leaning outwards. */
export function crystalCluster(seed: number, count: number, height: number, radius: number): THREE.BufferGeometry {
  const rnd = seeded(seed);
  const parts: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  const e = new THREE.Euler();
  for (let i = 0; i < count; i++) {
    const far = i === 0 ? 0 : 0.35 + 0.65 * (i / count);
    const a = i * 2.4 + rnd() * 0.8;
    const h = height * (i === 0 ? 1 : 0.86 - 0.62 * far + rnd() * 0.22);
    const g = crystalGeometry(h, radius * (i === 0 ? 1 : 0.85 - 0.4 * far + rnd() * 0.2), rnd);
    const lean = far * (0.35 + rnd() * 0.4);
    e.set(Math.sin(a) * lean, rnd() * 6.28, -Math.cos(a) * lean, 'XZY');
    m.makeRotationFromEuler(e).setPosition(Math.cos(a) * far * radius * 2.1, 0, Math.sin(a) * far * radius * 2.1);
    parts.push(g.applyMatrix4(m));
  }
  return mergeGeometries(parts)!;
}

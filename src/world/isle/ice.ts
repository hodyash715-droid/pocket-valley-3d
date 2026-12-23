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
  /** A glowing snowflake and rings cut into the face, round the middle of the hall. */
  carved?: boolean;
  /** Old glacier ice: thin blue layers from hundreds of winters. */
  layered?: boolean;
}

export function iceMaterial({ glow = 0, snow = 0.6, thick = 1, polished = false, carved = false, layered = false }: IceOptions = {}): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uIsleTime: isleLight.time,
      uIsleGlow: isleLight.glow,
      uAurora: isleLight.aurora,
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
        uniform vec4 uIce; uniform float uIsleTime; uniform float uIsleGlow; uniform vec3 uAurora;
        float iceCut = 0.0;
        float iceVein = 0.0;
        vec3 iceWorldN; float iceSnow; float iceFacing; vec3 iceInside; float iceFog;
        ${ISLE_NOISE}
        #ifdef ICE_CARVED
        float iceArm(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }
        float iceFlake(vec2 p) { // metres from the nearest cut line
          float r = length(p);
          float d = min(abs(r - 6.75), min(abs(r - 6.35) + 0.02, abs(r - 1.05)));
          float a = atan(p.y, p.x) + 0.5235988;
          a = abs(mod(a, 1.0471976) - 0.5235988);
          vec2 q = r * vec2(cos(a), sin(a));
          d = min(d, iceArm(q, vec2(1.05, 0.0), vec2(5.75, 0.0)));
          d = min(d, iceArm(q, vec2(2.0, 0.0), vec2(2.85, 0.95)));
          d = min(d, iceArm(q, vec2(3.2, 0.0), vec2(4.25, 1.15)));
          d = min(d, iceArm(q, vec2(4.4, 0.0), vec2(5.15, 0.80)));
          vec2 k = abs(q - vec2(5.75, 0.0));
          d = min(d, abs(k.x + k.y - 0.24));
          return d;
        }
        #endif
        float ice3(vec3 q) { // smooth noise in space
          float i = floor(q.y), f = fract(q.y); f = f * f * (3.0 - 2.0 * f);
          return mix(isNoise(q.xz + i * 17.31), isNoise(q.xz + (i + 1.0) * 17.31), f);
        }`)
      .replace('#include <map_fragment>', `
        {
          vec3 V = normalize(vIceAt - cameraPosition);
          vec3 N = normalize(vIceN + vec3(0.0, 1e-4, 0.0));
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
            vec3 k = p / max(0.6, uIce.z * 0.75);
            float c = abs(dot(k, i == 1 ? vec3(0.9, 0.5, -0.7) : i == 2 ? vec3(-0.6, 0.35, 0.9) : vec3(0.8, -0.45, 0.6)) + (ice3(k * 0.8 + float(i) * 3.1) - 0.5) * 1.1);
            c = abs(fract(c * 0.8) - 0.5);
            float some = smoothstep(0.50, 0.72, ice3(k * 1.3 + float(i) * 11.0));
            white += (1.0 - smoothstep(0.0, 0.05, c)) * (0.25 + 0.75 * ice3(k * 9.0)) * some * fade * 0.60;
            float b = ice3(p * 13.0 / max(0.7, uIce.z * 0.6));
            white += smoothstep(0.80, 0.92, b) * fade * 0.35 * near;
            milk += ice3(p * 1.1 / max(0.8, uIce.z) + 40.0) * 0.25;
          }
          iceFog = smoothstep(0.46, 0.72, milk);
          iceVein = min(white, 1.0);
          #ifdef ICE_LAYERED
          {
            float y = vIceAt.y * 1.6 + vIceAt.x * 0.16 + (ice3(vIceAt * 0.25) - 0.5) * 2.2;
            float seam = smoothstep(0.62, 0.80, isNoise(vec2(y * 2.3, 4.0))) * 0.7 + smoothstep(0.55, 0.7, isNoise(vec2(y * 0.7, 9.0))) * 0.5;
            iceFog = clamp(0.75 - seam * 0.75, 0.0, 1.0);
            iceWorldN = normalize(iceWorldN + vec3(0.0, (isNoise(vec2(y * 2.3, 4.0)) - 0.5) * 0.5, 0.0));
          }
          #endif
          float edge = pow(1.0 - iceFacing, 2.2);
          float depth = uIce.z * (0.25 + 1.15 * iceFacing) * (1.0 - 0.45 * iceFog);
          vec3 through = vec3(0.4, 0.55, 0.7);
          #ifdef USE_ENVMAP
            through = textureCubeUV(envMap, envMapRotation * normalize(R + vec3(0.0, 0.25, 0.0)), 0.35).rgb * envMapIntensity;
          #endif
          vec3 tint = exp(-depth * vec3(1.55, 0.50, 0.24));
          iceInside = through * tint * (0.62 + 0.55 * iceFog);
          float shine = max(max(through.r, through.g), through.b);
          iceInside += shine * vec3(0.72, 0.90, 1.0) * min(white, 1.0) * 0.50;
          iceInside += shine * vec3(0.55, 0.74, 0.88) * edge * 0.30;
          #ifdef ICE_CARVED
          {
            vec2 at = vIceAt.xz - vec2(0.0, 441.0);
            float d = iceFlake(at);
            float px = max(length(fwidth(at)), 0.004);
            vec2 g = vec2(iceFlake(at + vec2(0.012, 0.0)) - d, iceFlake(at + vec2(0.0, 0.012)) - d) / 0.012;
            // a groove with slanting walls and a frosted bottom
            float wall = smoothstep(0.022, 0.042, d) * (1.0 - smoothstep(0.058, 0.078, d)) * (1.0 - smoothstep(0.03, 0.09, px));
            iceWorldN = normalize(iceWorldN - vec3(g.x, 0.0, g.y) * wall * 1.1);
            iceCut = (1.0 - smoothstep(0.050 - px * 0.5, 0.050 + px, d)) * (0.72 + 0.28 * isNoise(at * 23.0));
            float r = length(at);
            float hoar = smoothstep(5.6, 7.15, r + (isFbm(at * 1.7) - 0.5) * 1.6) * 0.7;
            // light comes back up from deep ice: evenly, with darker water-clear windows in it
            float sky = dot(textureCubeUV(envMap, vec3(0.0, 1.0, 0.0), 1.0).rgb * envMapIntensity, vec3(0.3333));
            float deep = isFbm(at * 0.42 + R.xz * 1.3);
            iceInside = mix(vec3(0.05, 0.19, 0.27), vec3(0.24, 0.52, 0.62), smoothstep(0.30, 0.70, deep)) * sky * 1.25;
            iceInside += sky * vec3(0.62, 0.84, 0.95) * iceVein * 0.55;
            iceFog = max(iceFog * 0.25, max(iceCut, hoar));
                    }
          #endif
          iceInside += uAurora * 0.10;
          iceSnow = uIce.y <= 0.0 ? 0.0 : smoothstep(0.42, 0.62, N.y * 0.75 + (isFbm(vIceAt.xz * 2.4) - 0.5) * 0.7 + (uIce.y - 0.5) * 0.5);
          diffuseColor.rgb = mix(mix(vec3(0.05, 0.14, 0.20), vec3(0.34, 0.49, 0.58), iceFog * 0.8 + edge * 0.4 + min(white, 1.0) * 0.3), ${SNOW_COLOUR}, iceSnow);
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(0.07, 0.34, iceFog), 0.88, iceSnow);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(iceWorldN, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', `
        {
          float clear = (1.0 - iceSnow) * (0.25 + 0.75 * iceFacing);
          float beat = 0.85 + 0.15 * sin(uIsleTime * 1.1 + vIceAt.x);
          totalEmissiveRadiance += iceInside * clear;
          #ifdef ICE_CARVED
            totalEmissiveRadiance += vec3(0.10, 0.62, 1.0) * (iceCut * (0.06 + 2.2 * uIsleGlow) + 0.10 * uIsleGlow) * (0.8 + 0.2 * sin(uIsleTime * 1.6 - length(vIceAt.xz - vec2(0.0, 441.0)) * 0.9)) * (1.0 - iceSnow * 0.9);
          #endif
          // light from within: strongest near the foot and in the milky veins
          float foot = exp(-max(vIceAt.y, 0.0) * 0.32);
          totalEmissiveRadiance += mix(vec3(0.02, 0.20, 0.62), vec3(0.10, 0.62, 0.85), foot * 0.6 + iceFog * 0.4) * uIce.x * (0.05 + 0.50 * uIsleGlow) * beat * clear * (0.22 + iceFog * 0.5 + foot * 0.8);
          totalEmissiveRadiance += vec3(0.30, 0.78, 1.0) * iceVein * uIce.x * uIsleGlow * 0.42 * (1.0 - iceSnow) * beat;
        }`);
    // a mirror image of the sun can be brighter than the picture can hold
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = min(outgoingLight, vec3(12.0));\n#include <opaque_fragment>');
  };
  if (carved) mat.defines = { ...mat.defines, ICE_CARVED: '' };
  if (layered) mat.defines = { ...mat.defines, ICE_LAYERED: '' };
  const key = `pv-ice-1${carved ? '-carved' : ''}${layered ? '-layered' : ''}`;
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

import * as THREE from 'three';
import { fetchAgain } from '../assets/fetchAgain';
import { REALISTIC } from '../rendering/quality';
import { GROUND_NOISE } from '../rendering/groundCover';
import { letGoOnceSent } from '../rendering/letGo';
import type { AtmosphereState } from './atmosphere';

/**
 * Low clouds round the summit and the plateau (computers only). Eight clouds were grown as volumes and
 * photographed six times each, with the light coming from the right, the left, above, below, in front
 * and behind. The picture mixes those six by where the sun stands now, so a cloud has a lit side, a
 * dark foot and a bright rim at sunset, and turns with the hours like a real one.
 */

const urls = import.meta.glob('../assets/clouds/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
let photos: [THREE.Texture, THREE.Texture] | null = null;
let loading: Promise<void> | null = null;

async function photo(name: string): Promise<THREE.Texture> {
  const hit = Object.entries(urls).find(([p]) => p.endsWith(`/${name}.webp`));
  if (!hit) throw new Error(`Missing cloud photo ${name}`);
  const res = await fetchAgain(hit[1]);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  // the light is stored under the transparent part too, so it must not be multiplied away
  const bmp = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY' });
  const tex = new THREE.Texture(bmp);
  tex.flipY = false;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return letGoOnceSent(tex);
}

/** Never rejects: without the photos the round clouds stay. */
export function loadCloudPhotos(): Promise<void> {
  if (!REALISTIC || Object.keys(urls).length === 0) return Promise.resolve();
  loading ??= Promise.all([photo('hd-clouds-a'), photo('hd-clouds-b')]).then((p) => { photos = p; }).catch((err) => {
    console.warn('The clouds could not load; keeping the simple ones.', err);
  });
  return loading;
}

export interface CloudSpot {
  /** Half its height in metres; a cloud is one and a half times as wide as it is high. */
  size: number;
  /** 0..7: heaped (0, 1, 3, 4, 6), long (2) or thin (5, 7). */
  shape: number;
  /** Where its foot is at a given time. */
  at(t: number, out: THREE.Vector3): void;
}

export interface CloudBank {
  mesh: THREE.Mesh;
  applyAtmosphere(a: AtmosphereState): void;
  update(eye: THREE.Vector3, t: number): void;
  dispose(): void;
}

export function createCloudBank(spots: CloudSpot[]): CloudBank | null {
  if (!photos) return null;
  const n = spots.length;
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const place = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const look = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aPlace', place);
  geo.setAttribute('aLook', look);
  geo.instanceCount = n;
  const uniforms = {
    ...THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog]),
    uA: { value: photos[0] }, uB: { value: photos[1] }, uTime: { value: 0 }, uTop: { value: new THREE.Color() }, uUnder: { value: new THREE.Color() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, lights: true, fog: true, transparent: true, depthWrite: false,
    // the picture's alpha is a mask for contact shadows: leave it alone
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */ `
      attribute vec4 aPlace; attribute vec3 aLook;
      varying vec2 vUv; varying vec3 vLook; varying float vHigh; varying float vNear; varying vec3 vR; varying vec3 vU; varying vec3 vF;
      #include <common>
      #include <fog_pars_vertex>
      void main() {
        vec3 foot = aPlace.xyz, mid = foot + vec3(0.0, aPlace.w * 0.62, 0.0);
        vec3 toEye = cameraPosition - mid; float d = length(toEye);
        vec3 F = toEye / max(d, 0.01), R = normalize(cross(vec3(0.0, 1.0, 0.0), vec3(F.x, F.y * 0.5, F.z) + vec3(1e-4, 0.0, 0.0))), U = normalize(cross(normalize(vec3(F.x, F.y * 0.5, F.z)), R));
        vec3 at = mid + (R * position.x * 1.5 + U * position.y) * aPlace.w;
        vUv = position.xy * 0.5 + 0.5; vLook = aLook; vHigh = at.y; vNear = smoothstep(3.0, 9.0, d);
        vR = mat3(viewMatrix) * R; vU = mat3(viewMatrix) * U; vF = mat3(viewMatrix) * F;
        vec4 mvPosition = viewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uA; uniform sampler2D uB; uniform float uTime; uniform vec3 uTop; uniform vec3 uUnder;
      varying vec2 vUv; varying vec3 vLook; varying float vHigh; varying float vNear; varying vec3 vR; varying vec3 vU; varying vec3 vF;
      #include <common>
      #include <packing>
      #include <lights_pars_begin>
      #include <fog_pars_fragment>
      ${GROUND_NOISE}
      void main() {
        // it never stops boiling, very slowly
        vec2 q = vUv, w = vec2(groundNoise(q * 5.0 + vLook.z + uTime * 0.05), groundNoise(q * 5.0 + vLook.z + 31.0 - uTime * 0.04)) - 0.5;
        q += w * 0.035 * smoothstep(0.0, 0.2, min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y)));
        bool turned = vLook.y > 0.5; if (turned) q.x = 1.0 - q.x;
        float c = floor(vLook.x + 0.5); q = clamp(q, 0.004, 0.996);
        vec2 at = (q + vec2(mod(c, 4.0), 1.0 - floor(c / 4.0))) / vec2(4.0, 2.0);
        vec4 a = texture2D(uA, at); vec3 b = texture2D(uB, at).rgb;
        if (turned) a.rg = a.gr;
        float cover = a.a * smoothstep(-0.05, 1.3, vHigh) * vNear;
        if (cover < 0.004) discard;
        vec3 sun = vec3(0.0);
        #if NUM_DIR_LIGHTS > 0
        for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
          vec3 L = directionalLights[i].direction, s = vec3(dot(L, vR), dot(L, vU), dot(L, vF)), k = s * s;
          float lit = k.x * (s.x > 0.0 ? a.r : a.g) + k.y * (s.y > 0.0 ? a.b : b.r) + k.z * (s.z > 0.0 ? b.g : b.b);
          // thin edges shine when the sun stands behind them
          lit += pow(max(-s.z, 0.0), 6.0) * (1.0 - a.a) * 1.3;
          sun += directionalLights[i].color * lit;
        }
        #endif
        vec3 col = sun * 0.34 + mix(uUnder, uTop, smoothstep(0.05, 0.75, a.b * 0.7 + b.g * 0.3)) * 0.42;
        gl_FragColor = vec4(col, cover);
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'CloudBank';
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  mesh.userData.dynamic = true;
  mesh.userData.noShadow = true;
  const p = new THREE.Vector3();
  const order = spots.map((s, i) => ({ s, d: 0, x: 0, y: 0, z: 0, turned: i % 2, seed: i * 3.7 }));
  return {
    mesh,
    applyAtmosphere(a) {
      uniforms.uTop.value.copy(a.cloudTop);
      uniforms.uUnder.value.copy(a.cloudUnder);
    },
    update(eye, t) {
      uniforms.uTime.value = t;
      for (const o of order) { o.s.at(t, p); o.x = p.x; o.y = p.y; o.z = p.z; o.d = p.distanceToSquared(eye); }
      order.sort((a, b) => b.d - a.d); // far ones first
      order.forEach((o, i) => { place.setXYZW(i, o.x, o.y, o.z, o.s.size); look.setXYZ(i, o.s.shape, o.turned, o.seed); });
      place.needsUpdate = look.needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

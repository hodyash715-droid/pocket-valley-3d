import * as THREE from 'three';
import { gridLines } from '../isles/ground';
import { castlesHeight, LAND, SEA, X, Z } from './land';

/**
 * The sea of clouds round Loftwhistle: one solid, soft surface that swells and drifts very slowly, all the way to the
 * horizon. It is a floor, not mist: nothing of it is in the air, and nothing is drawn twice. Computers shape its folds
 * for every point of the picture, phones for every corner of the net.
 */

export const cloudTime = { value: 0 };

/** Heaps with creases between them: height, and how it changes to the east and to the south. */
const HEAPS = /* glsl */ `
uniform float uCloud;
float clHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
vec3 clNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = clHash(i), b = clHash(i + vec2(1.0, 0.0)), c = clHash(i + vec2(0.0, 1.0)), d = clHash(i + vec2(1.0, 1.0));
  return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx));
}
vec3 clHeap(vec2 q, float high) {
  vec3 n = clNoise(q);
  float t = n.x * 2.0 - 1.0, s = sqrt(t * t + 0.012);
  return vec3(s * high, (t / s) * 2.0 * n.yz * high);
}
vec3 clSea(vec2 w, int octaves) {
  float t = uCloud;
  vec3 n = clNoise(w * 0.013 + 9.0 + t * 0.0010); // long swells
  vec3 h = vec3((n.x - 0.5) * 3.4, n.yz * 3.4 * 0.013), k;
  k = clHeap(w * 0.047 + vec2(t * 0.0060, t * 0.0021), 2.5); h += vec3(k.x, k.yz * 0.047);
  k = clHeap(w * 0.117 + vec2(t * 0.0110, -t * 0.0050) + 3.7, 1.05); h += vec3(k.x, k.yz * 0.117);
  if (octaves > 3) { k = clHeap(w * 0.29 + vec2(t * 0.0190, t * 0.0110) + 8.1, 0.42); h += vec3(k.x, k.yz * 0.29); }
  if (octaves > 4) { k = clHeap(w * 0.71 + vec2(-t * 0.0260, t * 0.0210) + 1.9, 0.150); h += vec3(k.x, k.yz * 0.71); }
  if (octaves > 5) { k = clHeap(w * 1.73 + vec2(t * 0.0420, t * 0.0300) + 5.3, 0.050); h += vec3(k.x, k.yz * 1.73); }
  return h;
}`;

export function createCloudSea(fine: boolean, phone: boolean): { group: THREE.Group; dispose(): void } {
  const group = new THREE.Group();
  group.name = 'CloudSea';
  const cell = fine ? 1.3 : phone ? 3.4 : 2.4, xs = gridLines(LAND.minX, LAND.maxX, cell, fine ? 1.06 : 1.16, fine ? 780 : 300), zs = gridLines(LAND.minZ, LAND.maxZ, cell, fine ? 1.06 : 1.16, fine ? 780 : 300);
  const nx = xs.length, nz = zs.length, pos = new Float32Array(nx * nz * 3), near = new Float32Array(nx * nz), idx: number[] = [], rock = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = xs[i], z = zs[j], inside = x > LAND.minX && x < LAND.maxX && z > LAND.minZ && z < LAND.maxZ;
    rock[k] = inside ? castlesHeight(x, z) : -30;
    pos.set([x, SEA, z], k * 3);
    // the clouds rise a little where they lie against a rock
    near[k] = inside ? Math.exp(-Math.max(0, SEA - rock[k]) / 7) : 0;
  }
  for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    if (Math.min(rock[a], rock[b], rock[c], rock[d]) > SEA + 4.5) continue; // inside the rocks
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nx * nz * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('aNear', new THREE.BufferAttribute(near, 1));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(X, SEA, Z), 1400);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCloud = cloudTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aNear; varying vec3 vSea; varying vec2 vFold;\n${HEAPS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec3 h = clSea(position.xz, ${fine ? 4 : 3});
          transformed.y += h.x - 1.9 + aNear * 0.9;
          vSea = vec3(position.x, h.x, position.z);
          vFold = h.yz;
        }`);
    if (!fine) shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal; { vec3 h = clSea(position.xz, 4); objectNormal = normalize(vec3(-h.y, 1.0, -h.z)); }');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSea; varying vec2 vFold;\n${fine ? HEAPS : ''}`)
      .replace('#include <map_fragment>', `
        float clHigh = vSea.y;
        ${fine ? `float clPx = length(fwidth(vSea.xz));
        vec3 clH = clSea(vSea.xz, clPx > 1.4 ? 3 : clPx > 0.35 ? 5 : 6);
        clHigh = clH.x;` : ''}
        // folds lie in the blue shade of the heaps round them
        float clOpen = smoothstep(-0.6, 3.3, clHigh);
        diffuseColor.rgb = mix(vec3(0.50, 0.60, 0.76), vec3(0.93, 0.935, 0.95), clOpen);`);
    if (fine) shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3(-clH.y, 1.0, -clH.z)), 0.0)).xyz);')
      // light goes through a cloud: its dark side is never black
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= mix(0.62, 1.18, clOpen); reflectedLight.indirectSpecular *= 0.0; reflectedLight.directSpecular *= 0.0;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => (fine ? 'pv-cloud-sea-1' : 'pv-cloud-sea-plain-1');
  const sea = new THREE.Mesh(geo, mat);
  sea.name = 'CloudSea';
  sea.receiveShadow = true;
  sea.renderOrder = 1;
  group.add(sea);
  return { group, dispose() { geo.dispose(); mat.dispose(); } };
}

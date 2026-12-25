import * as THREE from 'three';
import { GROUND_NOISE } from '../rendering/groundCover';
import { getSurfaceTextures, groundPhotosReady } from '../rendering/pbrSurfaces';
import { stoneGeometry } from '../world/realisticStones';

/**
 * Realistic picture (computers only): the stuff that attacks throw about. Broken stones with the grain
 * of real rock instead of plain polygons, and clouds of dust instead of see-through balls.
 */

/** How bright the world is for things that carry no light of their own (0 night .. 1 noon). */
export const matterLight = { value: new THREE.Color(1, 1, 1) };

/** Three broken stones, as large as the simple boulder they stand in for (radius 0.28). */
export function brokenStones(): THREE.BufferGeometry[] {
  return [3, 8, 14].map((seed) => stoneGeometry(seed, 6, 11).scale(0.25, 0.25, 0.25));
}

/** A bent thorn or root that breaks out of the ground, thick at its foot; about as long as the simple one (0.28). */
export function rootThorn(): THREE.BufferGeometry {
  const rows = 9, sides = 9;
  const at = (t: number): THREE.Vector3 => new THREE.Vector3(0.05 * Math.sin(t * 2.4) - 0.02 * t, t * 0.28 - 0.14, 0.03 * Math.sin(t * 4.1));
  const position: number[] = [], index: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, p = at(t), w = 0.052 * (1 - t) ** 0.8 + 0.001;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * 6.2832 + t * 0.9, r = w * (1 + 0.16 * Math.sin(k * 2.1 + i * 0.7));
      position.push(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r);
      if (i) index.push((i - 1) * sides + k, i * sides + k, i * sides + ((k + 1) % sides), (i - 1) * sides + k, i * sides + ((k + 1) % sides), (i - 1) * sides + ((k + 1) % sides));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Gives a standard material the grain, cracks and tone of rock; keeps its own colour as the tint. */
export function dressRock(mat: THREE.MeshStandardMaterial): void {
  if (!groundPhotosReady()) return;
  const tex = getSurfaceTextures();
  mat.flatShading = false;
  mat.bumpMap = null;
  mat.roughness = 0.92;
  mat.metalness = 0;
  mat.color.lerp(new THREE.Color(0x8d8272), 0.5).multiplyScalar(0.92);
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uStoneTone: tex.kitTone, uStoneNrm: tex.kitNormal });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRock; varying vec3 vRockN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRock = position; vRockN = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform highp sampler2DArray uStoneTone; uniform highp sampler2DArray uStoneNrm; uniform mat3 normalMatrix;
        varying vec3 vRock; varying vec3 vRockN; vec3 rockBent;
        ${GROUND_NOISE}`)
      .replace('#include <map_fragment>', `
        {
          vec3 up = normalize(vRockN), w = pow(abs(up), vec3(4.0)); w /= w.x + w.y + w.z;
          vec3 q = vRock * 1.5;
          vec3 tone = texture(uStoneTone, vec3(q.zy, 5.0)).rgb * w.x + texture(uStoneTone, vec3(q.xz, 5.0)).rgb * w.y + texture(uStoneTone, vec3(q.xy, 5.0)).rgb * w.z;
          vec2 a = texture(uStoneNrm, vec3(q.zy, 5.0)).rg * 2.0 - 1.0, b = texture(uStoneNrm, vec3(q.xz, 5.0)).rg * 2.0 - 1.0, c = texture(uStoneNrm, vec3(q.xy, 5.0)).rg * 2.0 - 1.0;
          rockBent = normalize(up + (vec3(0.0, a.y, a.x) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.x, c.y, 0.0) * w.z) * 0.95);
          diffuseColor.rgb *= pow(tone.r * 2.0, 1.3) * mix(0.5, 1.0, tone.b) * (0.8 + 0.4 * groundNoise(vRock.xz * 14.0 + vRock.y * 9.0));
        }`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normalMatrix * rockBent) * faceDirection;');
  };
  mat.defines = { ...mat.defines, ALWAYS_SEEN: '' }; // part of the fight, not in front of it
  mat.customProgramCacheKey = () => 'pv-thrown-rock-1';
}

/** A flat card that always faces the camera; `dressDust` draws a ragged little cloud on it. */
export function dustCard(radius: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(radius * 4.4, radius * 4.4);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius * 3.2);
  return geo;
}

/** A cloud of dust: lit from above, torn at the rim. Needs vDust, vGrown, uSpin and uMatter. */
export const DUST_FRAGMENT = /* glsl */ `{
  float c = cos(uSpin), s = sin(uSpin); vec2 p = mat2(c, -s, s, c) * vDust + uSpin * 7.0;
  vec2 roll = vec2(groundNoise(p * 1.6 + vGrown * 0.35), groundNoise(p * 1.6 + 9.0 - vGrown * 0.3)) - 0.5;
  float n = groundNoise(p * 2.1 + roll * 1.3) * 0.55 + groundNoise(p * 4.6 + roll * 2.0) * 0.29 + groundNoise(p * 10.0) * 0.16;
  float r = length(vDust), body = smoothstep(1.0, 0.12, r + (n - 0.5) * 0.85) * smoothstep(1.0, 0.78, r);
  float lit = 0.66 + 0.30 * vDust.y + 0.34 * (n - 0.5);
  diffuseColor.rgb *= uMatter * lit;
  diffuseColor.a *= body * 1.25;
}`;

/** Turns a plain see-through material into rolling dust: lit from above, torn at the rim. */
export function dressDust(mat: THREE.MeshBasicMaterial): void {
  mat.depthWrite = false;
  const spin = { value: Math.random() * 6.283 };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uSpin: spin, uMatter: matterLight });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDust; varying float vGrown;')
      .replace('#include <project_vertex>', `
        vDust = uv * 2.0 - 1.0;
        vec4 mvPosition = viewMatrix * vec4(modelMatrix[3].xyz, 1.0);
        float grown = length(modelMatrix[0].xyz);
        vGrown = grown; // it rolls as it swells
        mvPosition.xy += position.xy * grown;
        mvPosition.z += 0.22 * grown; // in front of the ground it rolls over, so no hard line shows
        gl_Position = projectionMatrix * mvPosition;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vDust; varying float vGrown; uniform float uSpin; uniform vec3 uMatter;
        ${GROUND_NOISE}`)
      .replace('#include <color_fragment>', `
        ${DUST_FRAGMENT}`);
  };
  mat.customProgramCacheKey = () => 'pv-dust-1';
}

/** Turns the bright green blade of the simple picture into a leaf: veins, a pale underside, light shining through. */
export function dressLeaf(mat: THREE.MeshStandardMaterial): void {
  const hsl = { h: 0, s: 0, l: 0 };
  mat.color.getHSL(hsl);
  // petals keep their colour, greens become those of real leaves
  if (hsl.h > 0.17 && hsl.h < 0.45) mat.color.setHSL(0.21 + (hsl.h - 0.17) * 0.35, 0.55, 0.16 + hsl.l * 0.22);
  mat.blending = THREE.NormalBlending;
  mat.depthWrite = true;
  mat.emissive.copy(mat.color).multiplyScalar(0.25);
  mat.emissiveIntensity = 0.2;
  mat.roughness = 0.5;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLeaf;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = position.xy;\ntransformed.z += position.x * position.x * 2.6 - position.y * position.y * 0.9;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLeaf;')
      .replace('#include <map_fragment>', `
        {
          float mid = smoothstep(0.007, 0.002, abs(vLeaf.x));
          float side = abs(fract((vLeaf.y - abs(vLeaf.x) * 0.9) * 26.0) - 0.5);
          diffuseColor.rgb *= mix(0.86, 1.12, smoothstep(0.02, 0.35, side)) * (gl_FrontFacing ? 1.0 : 1.25);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.7 + 0.02, max(mid, smoothstep(0.10, 0.02, side) * 0.35));
        }`);
  };
  mat.defines = { ...mat.defines, ALWAYS_SEEN: '' };
  mat.customProgramCacheKey = () => 'pv-leaf-1';
}

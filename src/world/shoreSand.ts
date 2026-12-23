import * as THREE from 'three';
import { wetUniform } from '../rendering/pbrSurfaces';
import { GROUND_NOISE } from '../rendering/groundCover';

/**
 * Realistic picture (computers only): the sand at the water's edge. Dry and rippled on land, dark and
 * smooth where the water has just been, with coarse grains, bits of shell and an uneven outer rim.
 *
 * `shore` = GLSL, metres from the waterline at world place `w` (positive on land);
 * `rim` = GLSL, metres to the outer edge of the sand (the sand thins out there), or null for a hard edge.
 */
export function shoreSand(shore: string, rim: string | null): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWet = wetUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSand;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSand = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSand; uniform float uWet; float sandRough; vec3 sandNormal;
        ${GROUND_NOISE}
        float sandHeight(vec2 w, float land) {
          float bendy = groundNoise(w * 0.9) * 2.4 + groundNoise(w * 2.3) * 0.7;
          float ripple = sin(land * 34.0 + bendy * 5.0) * 0.5 + 0.5;
          return ripple * ripple * 0.012 * smoothstep(0.35, 0.9, land) + groundNoise(w * 3.1) * 0.030 + groundNoise(w * 11.0) * 0.007;
        }`)
      .replace('#include <map_fragment>', `
        {
          vec2 w = vSand.xz; float px = max(length(dFdx(w)), length(dFdy(w)));
          float land = (${shore}) + (groundNoise(w * 0.7 + 3.0) - 0.5) * 0.35, calm = 1.0 / (1.0 + px * 40.0);
          ${rim ? `float left = (${rim}) - groundNoise(w * 1.7) * 0.42 - groundNoise(w * 7.0) * 0.16; if (left < 0.0) discard;` : 'float left = 1.0;'}
          float e = max(0.008, px), h = sandHeight(w, land);
          sandNormal = normalize(vec3((h - sandHeight(w + vec2(e, 0.0), land + e * 0.7)) / e * calm, 1.0, (h - sandHeight(w + vec2(0.0, e), land - e * 0.7)) / e * calm));
          float tone = groundNoise(w * 0.5 + 11.0) * 0.6 + groundNoise(w * 2.7) * 0.4, grain = groundHash(floor(w * 260.0)), near = 1.0 - smoothstep(0.002, 0.007, px);
          vec3 c = mix(vec3(0.43, 0.315, 0.165), vec3(0.57, 0.445, 0.265), tone);
          c *= 1.0 + (grain - 0.5) * 0.42 * near + (h - 0.018) * 5.0 * calm;
          // pebbles and bits of shell, washed together in a line above the water
          vec2 cell = floor(w * 17.0), in_ = fract(w * 17.0) - 0.5; float pick = groundHash(cell + 7.0), lane = 1.0 - smoothstep(0.0, 0.30, abs(land - 0.62 - 0.35 * (groundNoise(w * 0.6) - 0.5)));
          vec2 off = in_ + (vec2(groundHash(cell), groundHash(cell + 3.0)) - 0.5) * 0.45; float turn = pick * 40.0; off = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * off; off.y *= 1.5;
          float size = 0.10 + 0.17 * groundHash(cell + 23.0), stone = (1.0 - smoothstep(size - 0.03, size + px * 17.0, length(off))) * step(0.965 - 0.38 * lane, pick) * (1.0 - smoothstep(0.012, 0.04, px));
          c *= 1.0 - 0.45 * (1.0 - smoothstep(size, size + 0.12, length(off))) * step(0.965 - 0.38 * lane, pick) * near; // each sits in its own hollow
          c = mix(c, mix(vec3(0.17, 0.15, 0.13), vec3(0.50, 0.41, 0.31), groundHash(cell + 19.0)) * (0.75 + 0.5 * groundNoise(w * 90.0)), stone * 0.92);
          sandNormal = normalize(sandNormal + vec3(off.x, 0.0, off.y) * stone * 3.2);
          // earth and needles from the meadow side
          c = mix(c, vec3(0.115, 0.090, 0.050), smoothstep(0.42, 0.0, left) * 0.65 * (0.5 + 0.5 * groundNoise(w * 5.0)));
          float damp = max(1.0 - smoothstep(0.10, 0.42, land), uWet * 0.8);
          c *= mix(vec3(1.0), vec3(0.42, 0.40, 0.40), damp);
          sandNormal = normalize(mix(sandNormal, vec3(0.0, 1.0, 0.0), damp * 0.55));
          sandRough = mix(0.96, 0.34, damp * (1.0 - 0.4 * groundNoise(w * 4.0)));
          diffuseColor.rgb = c;
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sandRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(mat3(viewMatrix) * sandNormal);');
  };
  mat.customProgramCacheKey = () => `pv-shore-${shore}-${rim}`;
  return mat;
}

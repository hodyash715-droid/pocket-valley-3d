import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/**
 * Computers: soft chance patterns for less work. Ground, far land, clouds and snow are all mottled by the same rule:
 * a chance number at every corner of a grid, eased from one to the next. Working out four corners at every spot, ten
 * times over for a spot of meadow, is much of what the ground costs. Here the numbers lie ready in a small table,
 * and the card eases between four of them in a single look.
 */
const CORNERS = 512;

/** For drawing programs that are written whole; those of three's own kind get it by `installChance`. In a list, or three would copy the picture for each of them. */
export const chance: { value: THREE.Texture[] } = { value: [] };

/** `chanceNoise( q )`: 0 to 1, one hill or hollow for every whole step of q. May stand in a program more than once. */
export const CHANCE_GLSL = /* glsl */ `
#ifndef CHANCE
#define CHANCE
uniform sampler2D uChance[ 1 ];
float chanceNoise( vec2 q ) {
  vec2 i = floor( q ), f = q - i;
  return textureLod( uChance[ 0 ], ( i + f * f * ( 3.0 - 2.0 * f ) + 0.5 ) / ${CORNERS.toFixed(1)}, 0.0 ).r;
}
#endif
`;

let table: THREE.WebGLRenderTarget | null = null;

/** Before the first material is built. */
export function installChance(): void {
  table = new THREE.WebGLRenderTarget(CORNERS, CORNERS, {
    format: THREE.RedFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    generateMipmaps: false,
    depthBuffer: false,
  });
  chance.value.push(table.texture);
  const lib = THREE.ShaderLib as unknown as Record<string, { uniforms: Record<string, { value: unknown }> }>;
  for (const kind of ['physical', 'standard']) lib[kind].uniforms.uChance = { value: chance.value };
}

/** Before the first picture. The card works the numbers out itself: each make rounds them in its own way, and so every patch stays where it was. */
export function drawChance(renderer: THREE.WebGLRenderer): void {
  if (!table) return;
  const quad = new FullScreenQuad(
    new THREE.ShaderMaterial({
      vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: /* glsl */ `
        void main() {
          vec2 q = floor( gl_FragCoord.xy );
          q -= step( ${(CORNERS / 2).toFixed(1)}, q ) * ${CORNERS.toFixed(1)}; // the middle of the world first, then what lies west and north of it
          gl_FragColor = vec4( fract( sin( dot( q, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ), 0.0, 0.0, 1.0 );
        }`,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(table);
  quad.render(renderer);
  renderer.setRenderTarget(before);
  (quad.material as THREE.Material).dispose();
  quad.dispose();
}

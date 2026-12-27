import * as THREE from 'three';

/**
 * Computers: the way of film (AgX) from light to the colours of the screen, looked up instead of worked out. The rule
 * is three's own: the light is spread over the three layers of the film, each answers by a curve, and the answers are
 * turned back into screen colours. All that follows the spreading depends on three numbers between 0 and 1 and never
 * changes, so it lies ready in a cube; for two million points a picture that is a third of the work of the last step.
 * The cube is fine enough that a colour differs from the worked-out one by a sixth of a step of the screen's 256.
 */
const STEPS = 64;
const LEAST = -12.47393, MOST = 4.026069; // the darkest and the brightest the film can tell apart, in powers of two

const M = THREE.Matrix3;
// written row by row
const TO_WIDE = new M().set(0.6274, 0.3293, 0.0433, 0.0691, 0.9195, 0.0113, 0.0164, 0.088, 0.8956);
const SPREAD = new M().set(0.856627153315983, 0.0951212405381588, 0.0482516061458583, 0.137318972929847, 0.761241990602591, 0.101439036467562, 0.11189821299995, 0.0767994186031903, 0.811302368396859);
const GATHER = new M().set(1.1271005818144368, -0.11060664309660323, -0.016493938717834573, -0.1413297634984383, 1.157823702216272, -0.016493938717834257, -0.14132976349843826, -0.11060664309660294, 1.2519364065950405);
const FROM_WIDE = new M().set(1.6605, -0.5876, -0.0728, -0.1246, 1.1329, -0.0083, -0.0182, -0.1006, 1.1187);

const curve = (x: number): number => {
  const x2 = x * x, x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
};
const toScreen = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 0.41666) - 0.055);

/** The cube, made when the first picture asks for it. */
export function filmCube(): THREE.Data3DTexture {
  const n = STEPS, data = new Uint32Array(n * n * n), c = new THREE.Vector3();
  const answer = Array.from({ length: n }, (_, i) => curve(i / (n - 1)));
  const part = (v: number): number => Math.round(toScreen(Math.min(1, Math.max(0, v))) * 1023);
  let o = 0;
  for (let b = 0; b < n; b++)
    for (let g = 0; g < n; g++)
      for (let r = 0; r < n; r++) {
        c.set(answer[r], answer[g], answer[b]).applyMatrix3(GATHER);
        c.set(Math.pow(Math.max(0, c.x), 2.2), Math.pow(Math.max(0, c.y), 2.2), Math.pow(Math.max(0, c.z), 2.2)).applyMatrix3(FROM_WIDE);
        data[o++] = ((3 << 30) | (part(c.z) << 20) | (part(c.y) << 10) | part(c.x)) >>> 0;
      }
  const cube = new THREE.Data3DTexture(data as unknown as BufferSource, n, n, n);
  cube.format = THREE.RGBAFormat;
  cube.type = 'UNSIGNED_INT_2_10_10_10_REV' as unknown as THREE.TextureDataType; // three has no name of its own for it
  cube.internalFormat = 'RGB10_A2';
  cube.minFilter = cube.magFilter = THREE.LinearFilter;
  cube.needsUpdate = true;
  return cube;
}

const spread = new M().multiplyMatrices(SPREAD, TO_WIDE).elements.map((v) => v.toFixed(9)).join(', ');

/** `filmLook( light )`: linear light to finished screen colour. Needs `toneMappingExposure`. */
export const FILM_LOOK_GLSL = /* glsl */ `
uniform highp sampler3D tFilm;
vec3 filmLook( vec3 light ) {
  vec3 layers = mat3( ${spread} ) * ( light * toneMappingExposure );
  layers = clamp( ( log2( max( layers, 1e-10 ) ) - ( ${LEAST.toFixed(5)} ) ) / ${(MOST - LEAST).toFixed(6)}, 0.0, 1.0 );
  return textureLod( tFilm, layers * ${((STEPS - 1) / STEPS).toFixed(6)} + ${(0.5 / STEPS).toFixed(7)}, 0.0 ).rgb;
}
`;

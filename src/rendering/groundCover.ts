import * as THREE from 'three';

/**
 * What the ground knows about the plants on it (computers only). The grass fills these in at start-up;
 * until then the map is empty and the ground looks as if nothing grew on it.
 */
const empty = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
empty.needsUpdate = true;

export const groundCover = {
  /** r = grass grows here, g = tall patch, b = distance from the next edge. */
  map: { value: empty as THREE.Texture },
  /** World x and z of the map's corner, and its size in metres. */
  bounds: { value: new THREE.Vector3(0, 0, 1) },
  eye: { value: new THREE.Vector3() },
  /** Metres to which the short lawn and the tall patches are drawn as blades. */
  reach: { value: new THREE.Vector2(0, 0) },
  /** How brightly the forest's moss glows now (0 by day). */
  mossGlow: { value: 0 },
};

/** Boulders with glowing moss in the Sunlit Forest: x, z, size. */
export const MOSS_BOULDERS: [number, number, number][] = [
  [-27.8, -50.2, 0.9],
  [-31.2, -57.2, 0.72],
  [-40.5, -48.5, 1.05],
  [-49.8, -51.2, 1.15],
  [-49.5, -62.5, 1.1],
  [-29.0, -64.0, 0.85],
  [-42.2, -64.2, 0.95],
];

/** The pools of green light those boulders throw on the grass and the ground at night. */
export const MOSS_LIGHT = /* glsl */ `
uniform float uMossGlow;
vec3 mossLight(vec2 w) {
  if (uMossGlow < 0.01 || distance(w, vec2(-39.0, -57.0)) > 34.0) return vec3(0.0);
  float sum = 0.0;
  vec3 m;
${MOSS_BOULDERS.map(([x, z, s]) => `  m = vec3(${x.toFixed(2)}, ${z.toFixed(2)}, ${s.toFixed(2)}); { vec2 d = w - m.xy; sum += m.z / (1.0 + dot(d, d) * 0.16); }`).join('\n')}
  return vec3(0.34, 1.90, 1.05) * sum * uMossGlow * (1.0 - smoothstep(24.0, 34.0, distance(w, vec2(-39.0, -57.0))));
}
`;

/** Tells the contact-shadow pass that this pixel is grass (see spareGrass in postfx.ts). */
export const GRASS_ALPHA = 0.2;

/** Shared noise, and where a path ends: the ground and the grass must agree on it to the centimetre. */
export const GROUND_NOISE = /* glsl */ `
float groundHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float groundNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(groundHash(i), groundHash(i + vec2(1.0, 0.0)), f.x), mix(groundHash(i + vec2(0.0, 1.0)), groundHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
/** Solid in the middle of a path, eaten away towards its border. 0.5 = the edge. */
float trailEdge(float border, vec2 w) {
  float n = groundNoise(w * 0.8 + 2.0) * 0.45 + groundNoise(w * 2.6) * 0.35 + groundNoise(w * 7.5 + 4.0) * 0.2;
  return border + (n - 0.5) * 0.95 * (1.0 - smoothstep(0.86, 1.0, border));
}
`;

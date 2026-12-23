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
};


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

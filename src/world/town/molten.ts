/**
 * Slow lava (computers only): a dark crust that breaks into plates and drifts, the melt glowing in the
 * gaps. Shared by the ring of Ember Hall and the streams beside the pass.
 */
export const MOLTEN = /* glsl */ `
vec2 moltenHash(vec2 q) { return vec2(groundHash(q), groundHash(q + 41.7)); }
/** x: metres from the nearest gap between plates, y: which plate. */
vec2 moltenPlates(vec2 q) {
  vec2 i = floor(q), f = fract(q); float a = 9.0, b = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = vec2(float(x), float(y)), o = moltenHash(i + c), d = c + o - f; float l = dot(d, d);
    if (l < a) { b = a; a = l; id = o.x + o.y; } else if (l < b) b = l;
  }
  return vec2(sqrt(b) - sqrt(a), id);
}
/** xyz: light given off, w: height of the crust above the melt (0..1). \`crust\` receives the cold rock's colour. */
vec4 molten(vec2 p, vec2 flow, float t, out vec3 crust) {
  vec2 q = p - flow * t;
  vec2 bend = vec2(groundNoise(q * 0.9), groundNoise(q * 0.9 + 17.0)) - 0.5;
  vec2 big = moltenPlates(q * 1.15 + bend * 1.6), few = moltenPlates(q * 3.4 + bend * 3.0 + 9.0);
  float gap = min(big.x * 1.5, few.x * 1.1 + 0.10 + 0.25 * groundNoise(q * 0.8 + 5.0));
  float skin = groundNoise(q * 9.0) * 0.6 + groundNoise(q * 23.0) * 0.4;
  float cold = smoothstep(0.03, 0.26, gap + (skin - 0.5) * 0.10);
  float slow = groundNoise(p * 0.55 + vec2(0.0, t * 0.05));
  float heat = (1.0 - cold) * (0.65 + 0.5 * slow) + (1.0 - smoothstep(0.0, 0.42, gap)) * 0.22 + smoothstep(0.70, 0.95, slow) * 0.25;
  heat *= 0.92 + 0.08 * sin(t * 1.7 + big.y * 6.0);
  crust = mix(vec3(0.020, 0.016, 0.015), vec3(0.060, 0.049, 0.043), skin) * (0.7 + 0.6 * fract(big.y * 3.1));
  // from dull red to orange; never white, the picture's own tone curve bleaches enough
  vec3 light = vec3(0.62, 0.065, 0.001) * smoothstep(0.02, 0.45, heat) + vec3(0.95, 0.42, 0.022) * smoothstep(0.30, 0.95, heat) * 1.25;
  return vec4(light, cold * (0.75 + 0.25 * skin));
}`;

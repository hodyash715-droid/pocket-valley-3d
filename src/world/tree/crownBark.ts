import * as THREE from 'three';
import { getSurfaceTextures } from '../../rendering/pbrSurfaces';
import { V } from '../town/craft';
import { SEG_COUNT, segUniform } from './crownBoughs';

/**
 * The bark of the crown: honey-coloured, full of long fibres that run along every bough, with furrows, moss, a trodden
 * way and golden leaves that lie on it. One material for the boughs one walks on, the stem, the boughs overhead and the
 * twigs of the nest: every corner says how far along and how far across its bough it lies.
 */

/** People and creatures: where their feet are, and how wide a shade they leave. */
export const crownFeet = { value: Array.from({ length: 20 }, () => new THREE.Vector3(1e4, 1e4, 0.4)) };
export const crownDamp = { value: 0 };

export const CROWN_NOISE = /* glsl */ `
float cwHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float cwNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cwHash(i), cwHash(i + vec2(1.0, 0.0)), f.x), mix(cwHash(i + vec2(0.0, 1.0)), cwHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
/** Leaves that lie about, one at most to a square of side s: x = how much of a leaf is here, y = its lot, z = how high it curls. */
vec3 cwLeaf(vec2 w, float s, float share, float px) {
  vec2 q = w / s, i = floor(q), p = q - i - 0.5; float lot = cwHash(i + 3.7);
  if (lot > share) return vec3(0.0);
  float a = cwHash(i + 19.0) * 6.283, l = 0.30 + 0.12 * cwHash(i + 41.0); p -= (vec2(cwHash(i + 7.0), cwHash(i + 29.0)) - 0.5) * 0.22;
  p = vec2(p.x * cos(a) + p.y * sin(a), p.y * cos(a) - p.x * sin(a));
  float t = p.x / l, wide = 0.46 * l * (1.0 - t * t) * (1.0 - 0.35 * t), e = wide - abs(p.y), soft = max(px / s, 0.02);
  return vec3(smoothstep(0.0, soft, e) * step(abs(t), 1.0), cwHash(i + 57.0), smoothstep(0.0, 0.05, abs(p.y)) * (0.6 + 0.4 * t));
}
vec3 cwGold(float lot) { return lot < 0.46 ? vec3(0.56, 0.245, 0.004) : lot < 0.66 ? vec3(0.50, 0.120, 0.003) : lot < 0.86 ? vec3(0.44, 0.270, 0.010) : vec3(0.27, 0.060, 0.005); }
`;

/** Straw and thin twigs laid over one another, more or less round the middle: colour, and how much of them is here. */
const STRAW = /* glsl */ `
vec4 cwStraw(vec2 w, float px) {
  vec3 c = vec3(0.0); float on = 0.0;
  for (int i = 0; i < 5; i++) {
    float turn = float(i) * 0.62 - 1.2, s = 0.44 + 0.05 * float(i); mat2 m = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)); vec2 q = m * w / vec2(s * 2.7, s * 0.27) + float(i) * 9.1; q.x += cwHash(vec2(floor(q.y), float(i))) * 5.0;
    vec2 k = floor(q), p = q - k - 0.5; float lot = cwHash(k + 3.1), bow = (cwHash(k + 8.0) - 0.5) * 0.9 * (p.x * p.x - 0.1), e = abs(p.y - bow - (lot - 0.5) * 0.3) / (0.30 * (1.0 - 1.6 * p.x * p.x)), here = (1.0 - smoothstep(0.75, 1.0 + px * 6.0, e)) * step(0.22, lot);
    vec3 t = mix(vec3(0.200, 0.080, 0.012), vec3(0.620, 0.340, 0.048), cwHash(k + 17.0)) * (0.55 + 0.6 * sqrt(max(0.0, 1.0 - e * e)));
    c = mix(c * (1.0 - 0.35 * here), t, here); on = max(on, here);
  }
  float thin = smoothstep(0.035, 0.16, px); // from afar straw is one colour
  float mat_ = cwNoise(w * vec2(1.1, 0.9)) * 0.55 + cwNoise(w * 2.9 + 5.0) * 0.45; // but lies in heaps, with leaves in between
  return vec4(mix(c, mix(vec3(0.250, 0.108, 0.014), mix(vec3(0.480, 0.265, 0.034), vec3(0.560, 0.240, 0.012), smoothstep(0.45, 0.7, cwNoise(w * 0.6 + 30.0))), smoothstep(0.28, 0.66, mat_)), thin), mix(on, 0.8, thin));
}
`;
const COMMON = /* glsl */ `
varying vec3 vCrown; varying vec3 vCrownN; varying vec4 vCrownLay; // the soft bed of the nest, open sky, moss, metres from the trodden way
varying vec4 vFib;
${CROWN_NOISE}${STRAW}
/** The bough this place in the ground belongs to: xy = along and across, z = metres from the joint with the next one, w = its own lot; tilt = which way its round back leans here. */
vec4 cwGrown(vec2 w, vec2 rough, float deep, out vec2 tilt) {
  tilt = vec2(0.0);
#ifdef CW_GROUND
  if (vNear.x < -0.5) return vec4(vFib.xy, 9.0, 0.5); // the nest: round and round
  w += (vec2(cwNoise(w * 0.21), cwNoise(w * 0.21 + 40.0)) - 0.5) * 1.5 + (rough - 0.5) * 0.60;
  float best = 1e6, next = 1e6, id = -1.0, wide = 4.0; vec4 r = vec4(0.0); vec2 out_ = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    int k = int(vNear[i] + 0.5) * 2; vec4 s = uGrown[k], m = uGrown[k + 1]; vec2 d = s.zw - s.xy, p = w - s.xy; float l = dot(d, d), t = clamp(dot(p, d) / l, 0.0, 1.0); vec2 q = p - d * t; float far_ = length(q), half_ = mix(m.x, m.y, t), n = far_ - half_;
    if (n < best) { if (m.w != id) next = best; best = n; id = m.w; wide = half_; out_ = q / max(far_, 1e-3); float side = sign(d.x * p.y - d.y * p.x); r.xy = vec2(m.z + sqrt(l) * t, side * (far_ + deep) * (0.35 + 3.0 / half_)); }
    else if (m.w != id) next = min(next, n);
  }
  float g = (next - best) * 0.5, e = clamp(1.0 + best / wide, 0.0, 1.2);
  tilt = out_ * (0.42 * smoothstep(0.30, 1.0, e) + 0.75 * exp(-g * g * 2.6));
  return vec4(r.xy, g, cwHash(vec2(id, 3.3)));
#else
  return vec4(vFib.xy, 9.0, 0.5);
#endif
}
/** Fibres: u along the bough, v across. x = height, y = tone, z = furrow. */
vec3 cwBark(vec2 q, float px) {
  // knots, where a twig once grew: the fibres run round them
  vec2 kc = vec2(6.5, 3.4), ki = floor(q / kc), kp = q - (ki + 0.5 + (vec2(cwHash(ki + 5.0), cwHash(ki + 77.0)) - 0.5) * 0.36) * kc; float ks = 0.16 + 0.34 * cwHash(ki + 31.0) * cwHash(ki + 31.0), kr = length(kp * vec2(0.52, 1.0)) / ks, on = step(cwHash(ki + 13.0), 0.60), eye = on * (1.0 - smoothstep(0.86, 1.05, kr));
  q.y -= on * kp.y * 0.92 * exp(-kr * kr * 0.42);
  q.y += 1.15 * (cwNoise(vec2(q.x * 0.13, q.y * 0.26)) - 0.5) + 0.26 * (cwNoise(vec2(q.x * 0.42 + 9.0, q.y * 0.8)) - 0.5);
  float a = 1.0 - smoothstep(0.05, 0.30, px), b = 1.0 - smoothstep(0.012, 0.070, px);
  float broad = cwNoise(vec2(q.x * 0.10 + 3.0, q.y * 0.85)), rope = sqrt(abs(2.0 * cwNoise(vec2(q.x * 0.11, q.y * 3.1 + 7.0)) - 1.0)), fib = 0.5, hair = 0.5, rope2 = 0.5; // the fine ones only where one can see them
  if (a > 0.0) { fib = mix(0.5, cwNoise(vec2(q.x * 0.55, q.y * 9.5)), a); rope2 = mix(0.5, sqrt(abs(2.0 * cwNoise(vec2(q.x * 0.24 + 60.0, q.y * 6.7)) - 1.0)), a); }
  if (b > 0.0) hair = mix(0.5, cwNoise(vec2(q.x * 1.7, q.y * 34.0)), b);
  float line = abs(cwNoise(vec2(q.x * 0.115 + 21.0, q.y * 1.9)) - 0.5), crack = (1.0 - smoothstep(0.006, 0.075 + px * 0.3, line)) * smoothstep(0.34, 0.60, cwNoise(vec2(q.x * 0.26 + 40.0, q.y * 0.6)));
  rope = mix(rope, rope2, 0.42);
  if (eye > 0.0) { float ring = 0.5 + 0.5 * sin(kr * 15.0 + 2.0 * cwNoise(kp * 5.0)); rope = mix(rope, ring * 0.7, eye); broad = mix(broad, 0.15 + 0.3 * kr, eye); crack = max(crack * (1.0 - eye), eye * (1.0 - smoothstep(0.10, 0.34, kr))); }
  return vec3(broad * 0.30 + rope * 0.42 + (fib - 0.5) * 0.34 + (hair - 0.5) * 0.14 - crack * 0.55, broad * 0.34 + rope * 0.30 + fib * 0.26 + hair * 0.20, crack);
}
`;

const FINE = /* glsl */ `
uniform highp sampler2DArray uPhoto; uniform vec3 uFeet[20]; uniform float uDamp;
vec3 cwN; float cwRough; float cwAo;
vec3 cwBend(vec3 N, float h) { // relief from a height, in metres
  vec3 px = dFdx(vCrown), py = dFdy(vCrown), r1 = cross(py, N), r2 = cross(N, px); float det = dot(px, r1);
  return normalize(abs(det) * N - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * 1.0);
}
void cwGround(inout vec3 albedo) {
  vec2 w = vCrown.xz; vec3 N = normalize(vCrownN);
  float px = max(length(fwidth(vCrown)), 1e-4), near = 1.0 - smoothstep(0.012, 0.075, px), broad = cwNoise(w * 0.07 + vCrown.y * 0.05), mid = cwNoise(w * 0.62 + vCrown.y * 0.5 + 3.0), fine = cwNoise(w * 3.3 + vCrown.y * 2.0), flat_ = smoothstep(0.55, 0.85, N.y);
  vec2 tilt; vec4 grown = cwGrown(w, vec2(mid, 0.5), -min(0.0, vCrown.y), tilt); vec2 fq = grown.xy; float joint = grown.z;
  N = normalize(N + vec3(tilt.x, 0.0, tilt.y) * flat_);
  vec3 b = cwBark(fq, px);
  vec3 photo = textureGrad(uPhoto, vec3(fq.y * 0.55, fq.x * 0.30, 5.0), dFdx(vCrown.xz) * 0.42, dFdy(vCrown.xz) * 0.42).rgb; float grain = dot(photo, vec3(0.33)) / 0.12;
  float h = b.x, t = clamp(b.y + (grain - 1.0) * 0.10 * near, 0.0, 1.2);
  vec3 c = mix(vec3(0.120, 0.050, 0.012), vec3(0.400, 0.194, 0.042), smoothstep(0.16, 0.76, t)); c = mix(c, vec3(0.590, 0.335, 0.090), smoothstep(0.56, 0.97, t) * 0.86);
  c *= mix(vec3(0.86, 0.80, 0.80), vec3(1.12, 1.06, 0.92), broad); c *= 1.0 - 0.52 * b.z; c *= 0.88 + 0.24 * grown.w; float crease = exp(-joint * joint * 14.0), dip = exp(-joint * joint * 1.5); c *= (1.0 - 0.55 * crease) * (1.0 - 0.18 * dip);
  float rough = 0.84, ao = (1.0 - 0.40 * b.z) * (1.0 - 0.45 * crease) * (1.0 - 0.15 * dip), bump = h * 0.055;
  // the trodden way: worn smooth, paler
  float way = vCrownLay.w, worn = flat_ * (1.0 - dip) * (1.0 - smoothstep(-0.7, 0.9, way + (mid - 0.5) * 1.3 + (fine - 0.5) * 0.4)) * step(abs(vCrown.y), 0.3);
  c = mix(c, mix(vec3(0.38, 0.198, 0.062), vec3(0.60, 0.362, 0.130), smoothstep(0.25, 0.85, t)) * (0.90 + 0.2 * broad), worn * 0.50); bump *= 1.0 - 0.45 * worn; rough = mix(rough, 0.70, worn);
  // moss, thick in the hollows and along the edges
  float green = vCrownLay.z * (0.45 + 0.55 * flat_) + (mid - 0.5) * 0.75 + (cwNoise(w * 0.23 + 11.0) - 0.5) * 0.9 - (h - 0.4) * 0.45 - worn * 0.7 + 0.42 * exp(-(joint - 0.42) * (joint - 0.42) * 6.0); float moss = smoothstep(0.42, 0.66, green) * (1.0 - vCrownLay.x * 0.35);
  float tuft = near > 0.0 ? cwNoise(w * 21.0 + vCrown.y * 17.0) * near + 0.5 * (1.0 - near) : 0.5;
  c = mix(c, mix(vec3(0.050, 0.056, 0.006), vec3(0.240, 0.205, 0.016), tuft * 0.65 + 0.35 * fine), moss * 0.93); bump = mix(bump, tuft * 0.022 + mid * 0.05, moss); rough = mix(rough, 0.96, moss);
  // the bed of the nest: moss, down and dry leaves
  float bed = vCrownLay.x;
  if (bed > 0.0) { float broad2 = cwNoise(w * 0.21 + 60.0); vec4 s = cwStraw(w, px); float on = smoothstep(0.12, 0.48, bed + (broad2 - 0.5) * 0.5) * (1.0 - moss * 0.75) * s.w; c = mix(mix(c, vec3(0.060, 0.022, 0.005), min(1.0, bed * 1.3) * (1.0 - moss) * 0.7), s.rgb * (0.75 + 0.5 * mid), on); bump = mix(bump, 0.022 * s.w, on); ao = mix(ao, 0.55 + 0.45 * s.w, bed * (1.0 - moss)); }
  // golden leaves that have come to rest
  float share = clamp(0.10 + 0.34 * smoothstep(0.38, 0.72, cwNoise(w * 0.35 + 50.0)) + 0.22 * smoothstep(0.2, 1.6, way) + 0.5 * dip + bed * 0.42, 0.0, 0.95) * mix(0.5, 1.0, flat_) * smoothstep(0.25, 0.6, N.y);
  for (int i = 0; i < 3; i++) {
    float a = float(i) * 1.1 + 0.4, s = 0.30 + 0.07 * float(i); mat2 m = mat2(cos(a), sin(a), -sin(a), cos(a)); vec2 q = m * w + float(i) * 7.3;
    vec3 l = cwLeaf(q, s, share * (i == 2 ? 1.0 : 0.72), px);
    if (near > 0.0) c *= 1.0 - 0.45 * cwLeaf(q + 0.02, s, share * (i == 2 ? 1.0 : 0.72), px + 0.02).x * near; vec3 g = cwGold(l.y) * (0.62 + 0.55 * l.z) * (0.85 + 0.3 * mid);
    c = mix(c, g, l.x * 0.95); bump = mix(bump, 0.010 + 0.012 * l.z, l.x); rough = mix(rough, 0.62, l.x); ao = mix(ao, 1.0, l.x);
  }
  vec3 n = cwBend(N, bump * mix(0.25, 1.0, 1.0 - smoothstep(0.03, 0.25, px)));
  ao *= mix(0.34, 1.0, vCrownLay.y);
  for (int i = 0; i < 20; i++) { vec2 q = w - uFeet[i].xy; ao *= 1.0 - 0.55 * exp(-dot(q, q) / (uFeet[i].z * uFeet[i].z)) * step(-0.3, vCrown.y) * step(vCrown.y, 0.6); }
  c *= 1.0 - 0.30 * uDamp; rough = mix(rough, rough * 0.55, uDamp);
  albedo = c; cwN = n; cwRough = rough; cwAo = ao;
}`;

const PLAIN = /* glsl */ `
{
  vec2 w = vCrown.xz; vec3 N = normalize(vCrownN); float px = max(length(fwidth(vCrown)), 1e-4), mid = cwNoise(w * 0.62 + vCrown.y * 0.5 + 3.0), broad = cwNoise(w * 0.07), flat_ = smoothstep(0.55, 0.85, N.y);
  vec2 tilt; vec4 grown = cwGrown(w, vec2(mid, 0.5), -min(0.0, vCrown.y), tilt); float joint = grown.z, dip = exp(-joint * joint * 1.5); cwTilt = tilt * flat_; vec3 b = cwBark(grown.xy, px * 0.7);
  vec3 c = mix(vec3(0.25, 0.092, 0.030), vec3(0.68, 0.310, 0.088), smoothstep(0.22, 0.84, b.y)) * mix(0.90, 1.10, broad) * (1.0 - 0.5 * b.z) * (0.90 + 0.20 * grown.w) * (1.0 - 0.58 * exp(-joint * joint * 12.0)) * (1.0 - 0.26 * dip);
  float way = vCrownLay.w, worn = flat_ * (1.0 - dip) * (1.0 - smoothstep(-0.7, 0.9, way + (mid - 0.5) * 1.3)) * step(abs(vCrown.y), 0.3); c = mix(c, vec3(0.80, 0.440, 0.185) * (0.86 + 0.24 * b.y), worn * 0.5);
  float moss = smoothstep(0.42, 0.66, vCrownLay.z * (0.45 + 0.55 * flat_) + (mid - 0.5) * 0.9 + (cwNoise(w * 0.23 + 11.0) - 0.5) * 0.9 - worn * 0.7 + 0.36 * exp(-(joint - 0.42) * (joint - 0.42) * 6.0)); c = mix(c, vec3(0.36, 0.330, 0.060) * (0.70 + 0.6 * mid), moss * 0.85);
  if (vCrownLay.x > 0.0) { // straw, laid round and across
    vec2 v = w + (vec2(cwNoise(w * 0.7 + 5.0), cwNoise(w * 0.7 + 25.0)) - 0.5) * 1.1;
    float straw = max(cwNoise(vec2(v.x * 0.9 + v.y * 0.5, (v.y - v.x * 0.55) * 9.0)), cwNoise(vec2(v.x * 0.8 - v.y * 1.1 + 30.0, (v.y * 0.6 + v.x) * 8.0)));
    c = mix(c, mix(vec3(0.34, 0.150, 0.030), vec3(0.86, 0.480, 0.110), smoothstep(0.12, 1.0, mix(0.62, straw, 1.0 - smoothstep(0.05, 0.22, px)))) * (0.72 + 0.5 * mid), min(1.0, vCrownLay.x * 1.4) * 0.85 * (1.0 - moss * 0.7));
  }
  float share = clamp(0.12 + 0.24 * smoothstep(0.2, 1.6, way) + 0.45 * dip + vCrownLay.x * 0.35, 0.0, 0.9) * smoothstep(0.25, 0.6, N.y);
  vec3 l = cwLeaf(w, 0.34, share, px); c = mix(c, min(cwGold(l.y) * 1.8 + 0.02, vec3(1.0)), l.x); l = cwLeaf(mat2(0.6, 0.8, -0.8, 0.6) * w + 7.0, 0.42, share, px); c = mix(c, min(cwGold(l.y) * 1.8 + 0.02, vec3(1.0)), l.x);
  diffuseColor.rgb = c * mix(0.5, 1.0, vCrownLay.y);
}`;

/** `ground` = for the boughs one walks on, whose corners say which boughs meet there (aNear); otherwise for round things. */
export function barkMaterial(fine: boolean, ground = false): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 }), more = ground ? `#define CW_GROUND\nflat varying vec4 vNear; uniform vec4 uGrown[${SEG_COUNT * 2}];\n` : '';
  mat.onBeforeCompile = (shader) => {
    if (ground) { shader.uniforms.uGrown = segUniform; shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aNear; flat varying vec4 vNear;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNear = aNear;'); }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLay; attribute vec4 aFib; varying vec3 vCrown; varying vec3 vCrownN; varying vec4 vCrownLay; varying vec4 vFib;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCrown = (modelMatrix * vec4(transformed, 1.0)).xyz; vCrownN = objectNormal; vCrownLay = aLay; vFib = aFib;');
    if (!fine) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${more}${COMMON}\nvec2 cwTilt;`).replace('#include <map_fragment>', PLAIN)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(normal + mat3(viewMatrix) * vec3(cwTilt.x, 0.0, cwTilt.y));');
      return;
    }
    Object.assign(shader.uniforms, { uPhoto: getSurfaceTextures().colour, uFeet: crownFeet, uDamp: crownDamp });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${more}${COMMON}\n${FINE}`)
      .replace('#include <map_fragment>', 'cwGround(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cwRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.0;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(cwN, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= cwAo; reflectedLight.indirectSpecular *= cwAo * cwAo * mix(0.25, 1.0, uDamp); reflectedLight.directSpecular *= mix(0.5, 1.0, uDamp); reflectedLight.directDiffuse *= mix(1.0, cwAo, 0.3);')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => `pv-crown-bark-${fine ? 4 : 'plain-3'}${ground ? '-ground' : ''}`;
  return mat;
}

/** Boughs, twigs and the stem: round things of bark, all in one piece. */
export class BarkPiece {
  private readonly pos: number[] = [];
  private readonly nrm: number[] = [];
  private readonly fib: number[] = [];
  private readonly lay: number[] = [];
  private readonly idx: number[] = [];
  constructor(private readonly fine: boolean) {}
  get triangles(): number { return this.idx.length / 3; }

  /**
   * A bough through points [x, y, z, radius]. `shape(a, t)` swells or hollows it (a from the top, t along it);
   * `moss` 0..1; `cap` closes its far end.
   */
  bough(nodes: readonly (readonly [number, number, number, number])[], sides: number, steps: number, o: { moss?: number; shade?: number; cap?: boolean; shape?: (a: number, t: number) => number } = {}): void {
    const curve = new THREE.CatmullRomCurve3(nodes.map(([x, y, z]) => V(x, y, z)), false, 'centripetal'), n = Math.max(1, Math.round((nodes.length - 1) * (this.fine ? steps : Math.max(1, steps * 0.5)))), m = this.fine ? sides : Math.max(5, Math.round(sides * 0.6));
    const first = this.pos.length / 3, p = V(0, 0, 0), ahead = V(0, 0, 0), side = V(0, 0, 0), up = V(0, 0, 0), start = this.fib.length / 4 * 1.37 % 50, rings: THREE.Vector3[][] = [];
    let u = start; const before = V(0, 0, 0);
    curve.getTangent(0, ahead); side.set(1, 0, 0).addScaledVector(ahead, -ahead.x); if (side.lengthSq() < 0.05) side.set(0, 0, 1).addScaledVector(ahead, -ahead.z); side.normalize();
    for (let i = 0; i <= n; i++) {
      const t = i / n, k = t * (nodes.length - 1), j = Math.min(nodes.length - 2, Math.floor(k)), e = k - j, r = nodes[j][3] + (nodes[j + 1][3] - nodes[j][3]) * e * e * (3 - 2 * e);
      curve.getPoint(t, p); curve.getTangent(t, ahead);
      // the bearings are carried along, so that a bough never twists
      side.addScaledVector(ahead, -side.dot(ahead)).normalize(); up.crossVectors(ahead, side);
      if (i) u += p.distanceTo(before); before.copy(p);
      const ring: THREE.Vector3[] = [];
      for (let q = 0; q <= m; q++) { const a = (q / m) * Math.PI * 2, rr = r * (o.shape ? o.shape(q === m ? 0 : a, t) : 1); ring.push(p.clone().addScaledVector(side, Math.cos(a) * rr).addScaledVector(up, Math.sin(a) * rr)); this.fib.push(u, Math.abs(((a / Math.PI + 1) % 2) - 1) * Math.PI * Math.max(r, 0.12) * 1.0 + start * 3, 0, 0); this.lay.push(0, o.shade ?? 1, o.moss ?? 0.25, 0); }
      rings.push(ring);
    }
    const na = V(0, 0, 0), e1 = V(0, 0, 0), e2 = V(0, 0, 0);
    for (let i = 0; i <= n; i++) for (let q = 0; q <= m; q++) {
      const c = rings[i][q], l = rings[i][(q + m - 1) % m], r = rings[i][(q + 1) % m], a = rings[Math.max(0, i - 1)][q], b = rings[Math.min(n, i + 1)][q];
      na.crossVectors(e1.subVectors(r, l), e2.subVectors(b, a)).normalize();
      this.pos.push(c.x, c.y, c.z); this.nrm.push(na.x, na.y, na.z);
      if (i < n && q < m) { const at = first + i * (m + 1) + q; this.idx.push(at, at + 1, at + m + 1, at + 1, at + m + 2, at + m + 1); }
    }
    if (o.cap) {
      const at = this.pos.length / 3, end = rings[n]; this.pos.push(p.x, p.y, p.z); this.nrm.push(ahead.x, ahead.y, ahead.z); this.fib.push(u, 0, 0, 0); this.lay.push(0, 0.8, 0, 0);
      for (let q = 0; q <= m; q++) { this.pos.push(end[q].x, end[q].y, end[q].z); this.nrm.push(ahead.x, ahead.y, ahead.z); this.fib.push(u, (q / m) * 2, 0, 0); this.lay.push(0, 0.8, 0, 0); if (q < m) this.idx.push(at, at + 1 + q, at + 2 + q); }
    }
  }

  /** The finished shape, or null when there is nothing in it. */
  geometry(): THREE.BufferGeometry | null {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nrm), 3));
    g.setAttribute('aFib', new THREE.BufferAttribute(new Float32Array(this.fib), 4));
    g.setAttribute('aLay', new THREE.BufferAttribute(new Float32Array(this.lay), 4));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

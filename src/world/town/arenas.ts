import * as THREE from 'three';
import { GROUND_NOISE } from '../../rendering/groundCover';
import { getSurfaceTextures, wetUniform } from '../../rendering/pbrSurfaces';
import { V, type TownBuilder } from './craft';
import { MOLTEN } from './molten';
import { CLIFF, PLAIN, townLight, townPhotos } from './surfaces';

/**
 * The floors that creatures fight on (computers only). A battle is seen from above, so this is most of
 * the picture: laid stone with worn edges and dirt in the joints, brass and coloured stone let into it,
 * and in each hall its own element: a channel of water, a ring of lava, running sparks, raked sand.
 * Each floor is one flat disc; everything on it is drawn by the material, measured in metres.
 */
export type ArenaKind = 'stone' | 'tide' | 'ember' | 'storm' | 'crown' | 'sky';

const RADIUS: Record<ArenaKind, number> = { stone: 5.6, tide: 6.86, ember: 7.95, storm: 7.1, crown: 8.3, sky: 3.3 };

const COMMON = /* glsl */ `
  uniform highp sampler2DArray uTownCol; uniform highp sampler2DArray uTownDat; uniform highp sampler2DArray uTurf;
  uniform float uGlow; uniform float uTime; uniform float uWet;
  varying vec2 vFloor; varying vec3 vWorld;
  ${GROUND_NOISE}
  vec3 fNormal = vec3(0.0, 1.0, 0.0); float fRough = 0.8; float fMetal = 0.0; vec3 fLight = vec3(0.0);
  float arc(vec2 p) { return atan(p.y, p.x); }
  float box(vec2 p, vec2 h) { vec2 d = abs(p) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }
  /** Regular polygon round the origin, r = distance of its sides. */
  float ngon(vec2 p, float n, float r, float turn) { float s = 6.2831853 / n, a = mod(arc(p) + turn, s) - s * 0.5; return length(p) * cos(a) - r; }
  /** Slabs laid in rings: distance to the joint, a number per slab, the ring. */
  vec3 paved(vec2 p, float w, float l) {
    float r = length(p), k = floor(r / w), n = max(5.0, floor(6.2831853 * (k + 0.5) * w / l + 0.5));
    float s = fract(arc(p) / 6.2831853 + 0.5 + groundHash(vec2(k, 3.0))) * n, j = floor(s), f = s - j;
    return vec3(min(min(r - k * w, (k + 1.0) * w - r), min(f, 1.0 - f) * 6.2831853 * r / n), groundHash(vec2(k * 7.0 + 1.0, j)), k);
  }
  /** Six-sided stones, s = distance between opposite sides. */
  vec3 honey(vec2 p, float s) {
    vec2 q = p / s, r = vec2(1.0, 1.7320508), h = r * 0.5, a = mod(q, r) - h, b = mod(q - h, r) - h, g = dot(a, a) < dot(b, b) ? a : b, id = q - g;
    vec2 e = abs(g); return vec3((0.5 - max(dot(e, h), e.x)) * s, groundHash(floor(id * 7.3 + 0.5)), length(id) * s);
  }
  vec3 slab(vec2 p, float id, float layer, float metres, out vec2 lean, out float rough) {
    float a = floor(id * 4.0) * 1.5707963 + (fract(id * 13.0) - 0.5) * 0.5, c = cos(a), s = sin(a);
    mat2 m = mat2(c, s, -s, c); vec2 q = m * p / metres + vec2(id * 7.13, fract(id * 91.7) * 3.0);
    vec2 dx = m * dFdx(p) / metres, dy = m * dFdy(p) / metres;
    vec3 d = textureGrad(uTownDat, vec3(q, layer), dx, dy).rgb;
    lean = (d.xy * 2.0 - 1.0) * m; rough = d.b;
    return textureGrad(uTownCol, vec3(q, layer), dx, dy).rgb;
  }
  float joint(float d, float w, float px) { return (1.0 - smoothstep(w - px * 0.6, w + px, d)) * min(1.0, w * 1.6 / px); }`;

/** What each floor adds: `bump(p)` is its height in metres, `paint(...)` its colour and shine. */
const PAINT: Record<ArenaKind, string> = {
  // The stone hall: pale slabs in rings, a slate band edged with brass, and the crest's cut gem let into the middle.
  stone: /* glsl */ `
    float gem(vec2 p) { return ngon(p, 8.0, 2.30, 0.3926991); }
    float heart(vec2 p) { return ngon(p, 8.0, 1.34, 0.3926991); }
    float spokes(vec2 p) { float a = mod(arc(p) + 0.3926991, 0.7853982) - 0.3926991; return abs(sin(a - 0.3926991 * sign(a))) * length(p); }
    float star(vec2 p) { float a = mod(arc(p), 1.5707963) - 0.7853982; vec2 q = length(p) * vec2(cos(a + 0.7853982 * (a < 0.0 ? 1.0 : -1.0)), abs(sin(a + 0.7853982 * (a < 0.0 ? 1.0 : -1.0)))); return max(dot(q, vec2(0.13, 1.0)) - 0.60, 2.30 - q.x * 1.0) ; }
    float brass(vec2 p) {
      float r = length(p), g = gem(p), h = heart(p), d = min(abs(r - 5.02), abs(r - 5.46));
      d = min(d, abs(g)); d = min(d, abs(h));
      if (g < 0.0 && h > 0.0) d = min(d, spokes(p));
      float s = star(p); if (g > 0.0 && r < 5.0) d = min(d, abs(s));
      return d;
    }
    float bump(vec2 p) {
      float r = length(p), b = brass(p), g = gem(p), h = heart(p);
      float j = g < 0.0 ? 1.0 : r > 5.02 ? min(abs(fract(arc(p) / 6.2831853 * 40.0) - 0.5) * 0.86, 0.5) : star(p) < 0.0 ? 1.0 : paved(p, 0.56, 0.86).x;
      // the gem's facets lean outwards a little, so each side catches the light differently
      float lean = g < 0.0 ? (h > 0.0 ? -h * 0.055 : 0.0) : -0.052;
      return smoothstep(0.0, 0.034, j) * 0.013 - (1.0 - smoothstep(0.020, 0.034, b)) * 0.007 + lean;
    }
    vec3 paint(vec2 p, float px, float worn, out vec2 lean) {
      float r = length(p), g = gem(p), h = heart(p), b = brass(p), id, rough; vec3 c;
      vec3 pv = paved(p, 0.56, 0.86);
      if (g < 0.0) {
        float side = floor((arc(p) + 0.3926991 + 6.2831853) / 0.7853982);
        id = groundHash(vec2(side, 5.0)) * 0.9; vec3 ph = slab(p, id, 7.0, 3.4, lean, rough);
        float lum = dot(ph, vec3(0.33));
        c = h < 0.0 ? mix(vec3(0.62, 0.55, 0.40), vec3(0.74, 0.69, 0.55), smoothstep(0.2, 0.6, lum)) : mix(vec3(0.36, 0.205, 0.055), vec3(0.60, 0.40, 0.14), smoothstep(0.15, 0.6, lum)) * (0.78 + 0.34 * fract(side * 0.37));
        c *= 0.86 + 0.28 * groundNoise(p * 5.0 + 3.0 * groundNoise(p * 2.0));
        fRough = 0.30 + 0.28 * worn; lean *= 0.35;
      } else if (r > 5.02) {
        id = groundHash(vec2(floor(arc(p) / 6.2831853 * 40.0 + 0.5), 9.0)); c = (0.045 + slab(p, id, 7.0, 2.8, lean, rough) * 0.27) * vec3(0.90, 0.96, 1.08) * (0.8 + 0.4 * id); fRough = 0.5 + 0.35 * rough; lean *= 0.6;
        c = mix(c, vec3(0.05, 0.045, 0.035), joint(abs(fract(arc(p) / 6.2831853 * 40.0) - 0.5) * 0.86, 0.008, px));
      } else if (star(p) < 0.0) {
        c = (0.03 + slab(p, 0.4, 7.0, 2.8, lean, rough) * 0.42) * vec3(1.0, 0.50, 0.36); fRough = 0.42 + 0.3 * rough; lean *= 0.5;
      } else {
        id = pv.y; vec3 ph = slab(p, id, 7.0, 3.2, lean, rough);
        c = mix(vec3(0.44, 0.415, 0.365), ph, 0.42) * (0.80 + 0.36 * id) * mix(vec3(1.08, 1.0, 0.87), vec3(1.14, 0.98, 0.80), fract(id * 9.0));
        fRough = 0.62 + 0.25 * rough; lean *= 0.55;
        float j = joint(pv.x, 0.010, px); c = mix(c, vec3(0.07, 0.062, 0.045), j * 0.92);
        c *= mix(0.80, 1.0, smoothstep(0.0, 0.07, pv.x));
      }
      float m = 1.0 - smoothstep(0.022 - px * 0.3, 0.024 + px, b);
      c = mix(c, vec3(0.70, 0.40, 0.105) * (0.50 + 0.60 * groundNoise(p * 14.0)), m); fMetal = m * 0.74; fRough = mix(fRough, 0.26 + 0.25 * groundNoise(p * 9.0), m); lean *= 1.0 - m;
      return c;
    }`,
  // The tide hall: a mosaic of small glazed stones, ringed by a channel of clear running water.
  tide: /* glsl */ `
    float wave(vec2 p) { // the crest of the hall: one wave curling over
      float r = length(p), a = arc(p), s = r * exp(-0.36 * (a + 3.1415927)) ;
      float turn = log(max(s, 1e-3) / 0.30) / 2.2619467; float f = abs(fract(turn) - 0.5) * 2.0;
      return (f - 0.52) * r * 0.42;
    }
    float crest(vec2 p) { float c = abs(fract(arc(p) / 6.2831853 * 18.0) - 0.5) * 2.0; return 4.68 + 0.52 * pow(c, 1.7); } // a row of small waves near the edge
    float bump(vec2 p) {
      float r = length(p);
      if (r > 5.60) return 0.0;
      float line = min(min(abs(r - 5.50), abs(r - 4.34)), abs(r - 2.36));
      float j = (r < 2.36 || (r > 4.34 && r < 5.50)) ? paved(p, 0.062, 0.070).x * 2.2 : paved(p, 0.66, 0.92).x;
      return smoothstep(0.0, 0.030, j) * ((r < 2.36 || r > 4.34) ? 0.004 : 0.012) - (1.0 - smoothstep(0.018, 0.030, line)) * 0.006;
    }
    vec3 paint(vec2 p, float px, float worn, out vec2 lean) {
      float r = length(p), rough; vec3 c; lean = vec2(0.0);
      vec3 V = normalize(vWorld - cameraPosition);
      if (r > 5.60) {
        // water a hand deep over a tiled bottom: bent by ripples, darker where it is deeper, light dancing on the floor
        vec2 dir = vec2(-p.y, p.x) / r; float al = arc(p) * r;
        vec2 q = vec2(al - uTime * 0.42, r);
        vec2 rip = vec2(groundNoise(q * vec2(2.6, 5.0)) + 0.5 * groundNoise(q * vec2(6.5, 11.0) + uTime * 0.5), groundNoise(q * vec2(2.6, 5.0) + 31.0) + 0.5 * groundNoise(q * vec2(6.5, 11.0) + 17.0 - uTime * 0.4)) - 0.75;
        float depth = 0.36; vec2 at = p + V.xz / max(-V.y, 0.25) * depth * 0.75 + rip * 0.07; float ar = length(at);
        float walls = smoothstep(5.60, 5.64, ar) * smoothstep(6.86, 6.82, ar);
        vec3 t = paved(at, 0.105, 0.115); float k = t.y;
        vec3 tile = mix(vec3(0.075, 0.155, 0.165), vec3(0.170, 0.300, 0.300), k) * (0.8 + 0.4 * fract(k * 17.0)); tile = mix(tile, vec3(0.46, 0.50, 0.44), step(0.90, fract(k * 5.7)));
        tile = mix(tile, vec3(0.16, 0.19, 0.18), joint(t.x, 0.006, px));
        tile = mix(vec3(0.20, 0.235, 0.22), tile, walls);
        vec2 u = at * 3.1 + rip * 1.1; float ca = groundNoise(u + uTime * 0.35) - groundNoise(u * 1.31 - uTime * 0.29 + 7.0); ca = pow(1.0 - min(abs(ca) * 3.2, 1.0), 3.0);
        c = tile * (0.70 + 0.95 * ca) * exp(-vec3(1.25, 0.34, 0.26) * depth * (0.7 + 0.8 / max(-V.y, 0.3)));
        fLight = vec3(0.03, 0.22, 0.28) * (0.05 + 0.60 * uGlow) * (0.6 + 0.9 * ca) * walls;
        fRough = 0.045; lean = rip * 0.16;
        float foam = smoothstep(0.075, 0.0, min(r - 5.60, 6.86 - r) + (rip.x) * 0.05); c = mix(c, vec3(0.55, 0.62, 0.62), foam * 0.45); fRough = mix(fRough, 0.5, foam * 0.6);
        return c;
      }
      if (r < 2.36 || (r > 4.34 && r < 5.50)) {
        vec3 t = paved(p, 0.062, 0.070); float k = t.y, s;
        if (r < 2.36) s = wave(p); else { s = crest(p) - r; s = abs(s) < 0.05 ? 0.0 : -s; }
        vec3 deep = mix(vec3(0.012, 0.070, 0.155), vec3(0.030, 0.185, 0.290), fract(k * 7.0)), light = mix(vec3(0.085, 0.390, 0.420), vec3(0.200, 0.560, 0.540), fract(k * 11.0)), white = vec3(0.70, 0.70, 0.64) * (0.8 + 0.25 * fract(k * 3.0));
        c = s < -0.05 ? deep : s < 0.05 ? white : light;
        if (r < 2.36 && r > 2.20) c = white;
        fRough = 0.16 + 0.30 * fract(k * 23.0) + 0.25 * worn; lean = (vec2(fract(k * 31.0), fract(k * 47.0)) - 0.5) * 0.16;
        float fine = 1.0 - smoothstep(0.020, 0.055, px);
        c = mix(c, vec3(0.34, 0.33, 0.29), joint(t.x, 0.005, px) * mix(0.35, 0.95, fine));
        c = mix(c, vec3(0.30, 0.30, 0.26), step(0.985, fract(k * 63.0)) * 0.8); // a few stones have gone
      } else {
        vec3 pv = paved(p, 0.66, 0.92); vec3 ph = slab(p, pv.y, 7.0, 3.2, lean, rough);
        c = mix(vec3(0.56, 0.565, 0.54), ph * 1.15, 0.36) * (0.86 + 0.24 * pv.y); fRough = 0.42 + 0.3 * rough; lean *= 0.45;
        c = mix(c, vec3(0.10, 0.12, 0.105), joint(pv.x, 0.009, px) * 0.9); c *= mix(0.84, 1.0, smoothstep(0.0, 0.07, pv.x));
      }
      float line = min(min(abs(r - 5.50), abs(r - 4.34)), abs(r - 2.36)), m = 1.0 - smoothstep(0.018 - px * 0.3, 0.020 + px, line);
      c = mix(c, vec3(0.64, 0.39, 0.13) * (0.6 + 0.5 * groundNoise(p * 9.0)), m); fMetal = m * 0.72; fRough = mix(fRough, 0.3, m);
      // splashed near the water
      float damp = smoothstep(4.7, 5.6, r + (groundNoise(p * 1.7) - 0.5) * 1.6); c *= 1.0 - 0.30 * damp; fRough *= 1.0 - 0.6 * damp;
      return c;
    }`,
  // The ember hall: a floor of basalt columns worn flat, split by heat, inside a ring of lava.
  ember: /* glsl */ `
    float sun(vec2 p) {
      float r = length(p), a = mod(arc(p) + 0.1963495, 0.3926991) - 0.1963495, k = mod(floor((arc(p) + 0.1963495 + 6.2831853) / 0.3926991), 2.0);
      vec2 q = r * vec2(cos(a), abs(sin(a))); float tip = k < 0.5 ? 3.05 : 2.25, w = k < 0.5 ? 0.26 : 0.17;
      float ray = max(dot(q - vec2(tip, 0.0), normalize(vec2(w, tip - 1.25))), 1.32 - q.x);
      return min(abs(r - 1.12) - 0.11, ray);
    }
    float split(vec2 p) { // cracks run in from the lava and die out towards the middle
      vec2 q = p * 0.55 + (vec2(groundNoise(p * 1.3), groundNoise(p * 1.3 + 9.0)) - 0.5) * 0.9; return moltenPlates(q).x * 1.1 + smoothstep(7.0, 3.0, length(p) + (groundNoise(p * 0.7) - 0.5) * 3.5) * 0.35;
    }
    float bump(vec2 p) {
      float r = length(p); if (r > 7.2) return 0.0;
      vec3 h = honey(p, 0.62); float s = sun(p), c = split(p);
      return smoothstep(0.0, 0.05, h.x) * 0.018 + (h.y - 0.5) * 0.004 - (1.0 - smoothstep(-0.03, 0.03, s)) * 0.010 - (1.0 - smoothstep(0.0, 0.055, c)) * 0.03;
    }
    vec3 paint(vec2 p, float px, float worn, out vec2 lean) {
      float r = length(p), rough; vec3 c; lean = vec2(0.0);
      if (r > 7.2) {
        vec3 crust; vec2 at = vec2(arc(p) * 7.55, r); vec4 m = molten(at, vec2(0.09, 0.0), uTime, crust);
        float bank = smoothstep(0.13, 0.0, min(r - 7.2, 7.95 - r)); c = crust; fLight = m.rgb * (1.0 - bank * 0.4) * 1.15; fRough = mix(0.35, 0.95, m.w);
        return c;
      }
      vec3 h = honey(p, 0.62); vec3 ph = slab(p, h.y, 7.0, 2.6, lean, rough);
      c = mix(vec3(0.050, 0.043, 0.039), ph * vec3(0.150, 0.125, 0.110), 0.45) * (0.68 + 0.70 * h.y); fRough = 0.34 + 0.34 * rough + 0.15 * worn; lean *= 0.55;
      c = mix(c, vec3(0.020, 0.016, 0.014), joint(h.x, 0.010, px) * 0.9);
      // grey ash gathers in the joints and in hollows
      float ash = smoothstep(0.56, 0.80, groundNoise(p * 0.9) * 0.6 + groundNoise(p * 4.0) * 0.4 + (1.0 - smoothstep(0.0, 0.10, h.x)) * 0.16); c = mix(c, vec3(0.115, 0.098, 0.086), ash * 0.5); fRough = mix(fRough, 0.95, ash * 0.7);
      float cr = split(p), beat = 0.75 + 0.25 * sin(uTime * 0.9 + groundNoise(p * 0.8) * 9.0), hot = 1.0 - smoothstep(0.0, 0.040 + px * 0.5, cr);
      fLight = vec3(1.0, 0.30, 0.015) * hot * 1.15 * beat + vec3(1.0, 0.13, 0.004) * (1.0 - smoothstep(0.0, 0.22, cr)) * 0.13 * beat;
      c = mix(c, vec3(0.03, 0.02, 0.018), 1.0 - smoothstep(0.02, 0.09, cr));
      float s = sun(p), in0 = 1.0 - smoothstep(-px, px * 0.5, s), rim = (1.0 - smoothstep(0.028 - px * 0.3, 0.030 + px, abs(s - 0.022)));
      vec3 crust; vec4 m = molten(p * 1.7, vec2(0.02, 0.03), uTime, crust);
      c = mix(c, crust, in0); fLight = mix(fLight, m.rgb * 0.85 + vec3(1.0, 0.22, 0.008) * 0.16, in0); fRough = mix(fRough, 0.7, in0);
      c = mix(c, vec3(0.50, 0.27, 0.075), rim); fMetal = rim * 0.6; fRough = mix(fRough, 0.5, rim); fLight *= 1.0 - rim;
      // the lava lights the stones nearest to it
      fLight += c * vec3(1.0, 0.34, 0.05) * smoothstep(4.9, 7.2, r) * (1.6 + 0.6 * uGlow);
      return c;
    }`,
  // The storm hall: blue slate, copper rails in rings with sparks running along them, a bronze bolt.
  storm: /* glsl */ `
    float bolt(vec2 p) {
      p = vec2(p.x, -p.y); vec2 v[6]; v[0] = vec2(0.35, 2.0); v[1] = vec2(-0.9, -0.15); v[2] = vec2(-0.05, -0.15); v[3] = vec2(-0.45, -2.0); v[4] = vec2(0.95, 0.35); v[5] = vec2(0.08, 0.35);
      float d = dot(p - v[0], p - v[0]), s = 1.0;
      for (int i = 0, j = 5; i < 6; j = i, i++) { vec2 e = v[j] - v[i], w = p - v[i], b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0); d = min(d, dot(b, b)); bvec3 c = bvec3(p.y >= v[i].y, p.y < v[j].y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s = -s; }
      return s * sqrt(d);
    }
    float rails(vec2 p) { float r = length(p), d = min(min(abs(r - 6.30), abs(r - 6.72)), min(abs(r - 2.62), abs(r - 4.40))); float a = mod(arc(p) + 0.7853982, 1.5707963) - 0.7853982; if (r > 2.62 && r < 6.30) d = min(d, abs(r * sin(a))); return d; }
    float bump(vec2 p) {
      float r = length(p), b = bolt(p), d = rails(p), j = r > 6.30 && r < 6.72 ? 1.0 : paved(p, 0.64, 0.80).x;
      return smoothstep(0.0, 0.032, j) * 0.014 * smoothstep(-0.01, 0.02, b) + (1.0 - smoothstep(-0.05, 0.0, b)) * 0.030 - (1.0 - smoothstep(0.022, 0.050, d)) * 0.014;
    }
    vec3 paint(vec2 p, float px, float worn, out vec2 lean) {
      float r = length(p), rough; vec3 pv = paved(p, 0.64, 0.80), ph = slab(p, pv.y, 7.0, 2.8, lean, rough);
      vec3 c = mix(vec3(0.098, 0.108, 0.140), ph * vec3(0.27, 0.30, 0.38), 0.42) * (0.74 + 0.50 * pv.y); fRough = 0.36 + 0.40 * rough + 0.1 * worn; lean *= 0.7;
      c = mix(c, vec3(0.025, 0.027, 0.035), joint(pv.x, 0.010, px) * 0.9); c *= mix(0.80, 1.0, smoothstep(0.0, 0.08, pv.x));
      if (r > 6.30 && r < 6.72) { c = vec3(0.045, 0.050, 0.075) * (0.7 + 0.6 * groundNoise(p * 3.0)); fRough = 0.28; lean *= 0.4; }
      float d = rails(p), groove = 1.0 - smoothstep(0.045 - px * 0.3, 0.050 + px, d), wire = 1.0 - smoothstep(0.013 - px * 0.2, 0.016 + px, d);
      c = mix(c, vec3(0.62, 0.27, 0.11) * (0.7 + 0.5 * groundNoise(p * 11.0)), groove); c = mix(c, vec3(0.10, 0.24, 0.19), groove * smoothstep(0.58, 0.72, groundNoise(p * 4.5)) * 0.6); fMetal = groove * 0.6; fRough = mix(fRough, 0.36, groove);
      // sparks run round the rails, brighter at night
      float a = arc(p) / 6.2831853, sp = 0.0; for (int i = 0; i < 3; i++) { float k = float(i), dir = i == 1 ? -1.0 : 1.0, f = fract(a * dir - uTime * (0.11 + 0.05 * k) + k * 0.37); sp += exp(-(1.0 - f) * 16.0) * (i == 0 ? step(6.5, r) : i == 1 ? step(6.0, r) * step(r, 6.5) : step(r, 3.0)); }
      float hum = 0.62 + 0.38 * groundNoise(vec2(a * 40.0, uTime * 6.0));
      fLight = (vec3(1.0, 0.60, 0.12) * wire * (0.30 + 0.50 * uGlow) * hum + vec3(0.55, 0.80, 1.0) * (wire * 2.6 + groove * 0.35) * sp);
      float b = bolt(p), in0 = 1.0 - smoothstep(-px, px * 0.5, b), edge = 1.0 - smoothstep(0.030 - px * 0.3, 0.032 + px, abs(b - 0.045));
      vec3 bronze = vec3(0.74, 0.40, 0.085) * (0.72 + 0.45 * groundNoise(p * vec2(3.0, 9.0) + 4.0)); c = mix(c, bronze, in0); fMetal = mix(fMetal, 0.76, in0); fRough = mix(fRough, 0.24 + 0.22 * groundNoise(p * 7.0), in0); lean *= 1.0 - in0 * 0.8;
      c = mix(c, vec3(0.03), edge * (1.0 - in0)); fLight = mix(fLight, vec3(1.0, 0.62, 0.14) * (0.45 + 0.75 * uGlow) * (0.8 + 0.2 * sin(uTime * 2.3)), edge * (1.0 - in0));
      return c;
    }`,
  // The champions' ring: sand raked in circles and scuffed by fights, half over a crown of gold and pale stone.
  crown: /* glsl */ `
    float crown(vec2 p) { float r = length(p), a = mod(arc(p) + 1.5707963 + 0.6283185, 1.2566371) - 0.6283185; vec2 q = r * vec2(cos(a), abs(sin(a))); float pt = max(dot(q - vec2(2.95, 0.0), normalize(vec2(0.42, 0.95))), 1.98 - q.x); return min(abs(r - 1.66) - 0.20, min(pt, length(q - vec2(3.12, 0.0)) - 0.11)); }
    float raked(vec2 p) { float r = length(p); float w = groundNoise(p * 0.9) * 0.6 + groundNoise(p * 2.3) * 0.25; float s = sin((r + w * 0.55) * 34.0) * 0.5 + 0.5; float calm = smoothstep(0.62, 0.30, groundNoise(p * 0.42 + 11.0)) ; return s * calm; }
    float dents(vec2 p) { vec2 q = p * 1.55, i = floor(q); float h = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = i + vec2(float(x), float(y)); vec2 o = c + vec2(groundHash(c), groundHash(c + 7.7)) - q; float k = groundHash(c + 19.0); if (k > 0.62) { float t = k * 40.0, l = length(vec2(o.x * cos(t) + o.y * sin(t), (o.y * cos(t) - o.x * sin(t)) * 1.7)) / (0.15 + 0.16 * k) + (groundNoise(p * 6.0) - 0.5) * 0.7; h += (-exp(-l * l * 1.5) + 0.35 * exp(-(l - 1.4) * (l - 1.4) * 5.0)) * (0.35 + 0.65 * groundHash(c + 3.3)); } } return h; }
    float cover(vec2 p) { float r = length(p); return smoothstep(-0.12, 0.16, groundNoise(p * 0.75 + 3.0) * 0.62 + groundNoise(p * 2.4) * 0.28 + groundNoise(p * 7.0) * 0.10 - 0.66 + smoothstep(3.0, 4.1, r) * 0.55); }
    float bump(vec2 p) {
      float cv = cover(p), s = raked(p) * 0.012 + dents(p) * 0.020 + groundNoise(p * 5.0) * 0.010 + groundNoise(p * 26.0) * 0.0022;
      float stone = smoothstep(0.0, 0.03, paved(p, 0.52, 0.70).x) * 0.010 + (1.0 - smoothstep(-0.03, 0.0, crown(p))) * 0.010;
      return mix(stone, s + 0.02, cv);
    }
    vec3 paint(vec2 p, float px, float worn, out vec2 lean) {
      float r = length(p), rough; vec3 pv = paved(p, 0.52, 0.70), ph = slab(p, pv.y, 7.0, 3.0, lean, rough);
      vec3 c = mix(vec3(0.50, 0.45, 0.35), ph, 0.4) * (0.84 + 0.28 * pv.y); fRough = 0.6 + 0.2 * rough; lean *= 0.5;
      c = mix(c, vec3(0.22, 0.17, 0.10), joint(pv.x, 0.009, px) * 0.85);
      float k = crown(p), g = 1.0 - smoothstep(-px, px * 0.5, k); c = mix(c, vec3(0.80, 0.45, 0.085) * (0.55 + 0.6 * groundNoise(p * 8.0)), g); fMetal = g * 0.76; fRough = mix(fRough, 0.25 + 0.2 * groundNoise(p * 6.0), g); lean *= 1.0 - g * 0.8;
      fLight = vec3(1.0, 0.52, 0.10) * g * (0.03 + 0.22 * uGlow) * (0.85 + 0.15 * sin(uTime * 2.0));
      float cv = cover(p), grain = groundHash(floor(p * 210.0)); float damp = groundNoise(p * 0.6 + 40.0);
      vec3 sand = mix(vec3(0.42, 0.285, 0.135), vec3(0.60, 0.435, 0.225), groundNoise(p * 1.6) * 0.5 + groundNoise(p * 9.0) * 0.5) * mix(1.0, 0.80 + 0.40 * grain, 1.0 - smoothstep(0.003, 0.02, px)) * mix(0.88, 1.06, damp);
      sand *= 0.90 + 0.14 * raked(p) + 0.10 * clamp(dents(p), -1.0, 0.6);
      c = mix(c, sand, cv); fMetal *= 1.0 - cv; fRough = mix(fRough, 0.96, cv); fLight *= 1.0 - cv; lean *= 1.0 - cv;
      // white lime for the middle line, mostly trodden away
      float lime = (1.0 - smoothstep(0.075, 0.10, abs(p.y) + (groundNoise(p * 9.0) - 0.5) * 0.05)) * smoothstep(3.3, 3.5, r) * smoothstep(8.0, 7.8, r) * smoothstep(0.30, 0.62, groundNoise(p * 3.1) * 0.6 + groundNoise(p * 13.0) * 0.4);
      c = mix(c, vec3(0.74, 0.71, 0.64), lime * 0.85);
      return c;
    }`,
  // The shrine on the summit: white stone with a ring of light let into it and eight lines to its pillars.
  sky: /* glsl */ `
    float ways(vec2 p) { float r = length(p), a = mod(arc(p) + 0.3926991, 0.7853982) - 0.3926991, d = abs(r - 2.60); d = min(d, abs(r - 0.92)); if (r > 0.92) d = min(d, abs(r * sin(a))); return d; }
    float bump(vec2 p) { return smoothstep(0.0, 0.030, paved(p, 0.52, 0.74).x) * 0.012 - (1.0 - smoothstep(0.020, 0.045, ways(p))) * 0.014; }
    vec3 paint(vec2 p, float px, float worn, out vec2 lean) {
      float rough; vec3 pv = paved(p, 0.52, 0.74), ph = slab(p, pv.y, 7.0, 3.2, lean, rough);
      vec3 c = mix(vec3(0.60, 0.605, 0.62), ph * 1.2, 0.30) * (0.88 + 0.20 * pv.y); fRough = 0.45 + 0.3 * rough; lean *= 0.45; c = mix(c, vec3(0.15, 0.15, 0.17), joint(pv.x, 0.009, px) * 0.85);
      float d = ways(p), g = 1.0 - smoothstep(0.026 - px * 0.3, 0.030 + px, d), w = 1.0 - smoothstep(0.010, 0.014 + px, d); c = mix(c, vec3(0.52, 0.45, 0.42), g); fMetal = g * 0.8; fRough = mix(fRough, 0.3, g);
      fLight = vec3(1.0, 0.62, 0.86) * w * (0.35 + 0.9 * uGlow) * (0.8 + 0.2 * sin(uTime * 1.3 - length(p) * 2.0));
      return c;
    }`,
};

/** Dirt and moss that gather towards the edge of floors in the open air. */
const MOSS: Record<ArenaKind, number> = { stone: 0.6, tide: 0.35, ember: 0, storm: 0.55, crown: 0, sky: 0.25 };

export function createArenaFloor(kind: ArenaKind): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  const fine = getSurfaceTextures();
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTownCol: townPhotos.col, uTownDat: townPhotos.dat, uTurf: fine.colour, uGlow: townLight.glow, uTime: townLight.time, uWet: wetUniform });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFloor; varying vec3 vWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloor = position.xz; vWorld = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}\n${kind === 'ember' ? MOLTEN : ''}\n${PAINT[kind]}`)
      .replace('#include <map_fragment>', `
        {
          vec2 p = vFloor; float px = max(length(dFdx(p)), length(dFdy(p)));
          float worn = groundNoise(p * 0.8 + 21.0) * 0.6 + groundNoise(p * 3.3) * 0.4;
          vec2 lean; vec3 c = paint(p, px, worn, lean);
          float e = max(0.006, px * 0.75), h = bump(p);
          vec2 g = vec2(bump(p + vec2(e, 0.0)) - h, bump(p + vec2(0.0, e)) - h) / e;
          g *= 1.0 / (1.0 + px * 26.0); // far away the joints blur into the stone
          fNormal = normalize(vec3(-g.x * 1.3 + lean.x * 0.8, 1.0, -g.y * 1.3 + lean.y * 0.8));
          // old scratches, stains, and moss coming in from the edge
          float still = step(0.1, fRough); // not on water
          c *= mix(1.0, 0.80 + 0.32 * worn, still * (1.0 - fMetal * 0.5));
          float moss = ${MOSS[kind].toFixed(2)} * smoothstep(0.42, 0.75, groundNoise(p * 1.1 + 5.0) * 0.45 + groundNoise(p * 5.0) * 0.30 + smoothstep(${(RADIUS[kind] * 0.45).toFixed(2)}, ${RADIUS[kind].toFixed(2)}, length(p)) * 0.22 + clamp(-h * 9.0 + 0.10, 0.0, 0.2)) * still * step(fRough, 0.94) * (1.0 - fMetal);
          c = mix(c, texture(uTurf, vec3(p * 0.6, 0.0)).rgb * vec3(0.60, 0.70, 0.40), moss * 0.8); fRough = mix(fRough, 0.95, moss);
          c *= 1.0 - 0.34 * uWet * step(0.06, fRough); fRough = mix(fRough, max(0.05, fRough * 0.35), uWet);
          diffuseColor.rgb = c;
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = fRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = fMetal;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(mat3(viewMatrix) * fNormal);')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += fLight${kind === 'ember' ? ' * (1.0 - 0.52 * uGlow)' : ''};`);
  };
  mat.customProgramCacheKey = () => `pv-arena-${kind}`;
  const geo = new THREE.CircleGeometry(RADIUS[kind], 96).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = `arena-${kind}`;
  mesh.receiveShadow = true;
  return mesh;
}

/** The ring of dressed stones that holds a floor in place; y = 0 is the ground, `top` the floor's height. */
export function arenaKerb(kind: ArenaKind, top: number): (b: TownBuilder) => void {
  const rings: Record<ArenaKind, { r0: number; r1: number; up: number; n: number; tint: [number, number, number]; metres: number; weather: number }[]> = {
    stone: [],
    tide: [{ r0: 6.82, r1: 7.42, up: 0.07, n: 44, tint: [1.22, 1.24, 1.20], metres: 3, weather: 0.35 }, { r0: 5.50, r1: 5.64, up: 0.012, n: 60, tint: [1.15, 1.17, 1.14], metres: 3, weather: 0.1 }],
    ember: [{ r0: 7.92, r1: 8.74, up: 0.07, n: 46, tint: [0.34, 0.30, 0.285], metres: 3, weather: 0.12 }, { r0: 7.02, r1: 7.24, up: 0.03, n: 54, tint: [0.30, 0.265, 0.25], metres: 3, weather: 0 }],
    storm: [{ r0: 7.06, r1: 7.62, up: 0.035, n: 44, tint: [0.50, 0.54, 0.70], metres: 3, weather: 0.4 }],
    crown: [{ r0: 8.22, r1: 8.80, up: 0.09, n: 52, tint: [1.22, 1.08, 0.80], metres: 3, weather: 0.25 }],
    sky: [{ r0: 3.26, r1: 3.62, up: 0.05, n: 26, tint: [1.30, 1.31, 1.34], metres: 3, weather: 0.2 }, { r0: 3.60, r1: 4.02, up: -0.24, n: 28, tint: [1.22, 1.23, 1.26], metres: 3, weather: 0.35 }],
  };
  return (b) => {
    for (const g of rings[kind]) {
      const n = b.fine ? g.n : Math.round(g.n / 2), w = (g.r1 - g.r0), mid = (g.r0 + g.r1) / 2, y = top + g.up;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, gap = b.fine ? 0.006 / mid : 0, k = 0.84 + b.rnd() * 0.30, dy = b.fine ? (b.rnd() - 0.5) * 0.012 : 0;
        b.wear({ layer: CLIFF, metres: g.metres, tint: [g.tint[0] * k, g.tint[1] * k, g.tint[2] * k], weather: g.weather, rough: 0.9 });
        kerbStone(b, a0 + gap, a1 - gap, g.r0, g.r1, y + dy, Math.min(0.05, w * 0.12), w);
      }
    }
    if (kind === 'crown' && b.fine) b.wear({ layer: PLAIN, tint: [0.55, 0.37, 0.12], rough: 0.32, weather: 0.1 }).lathe(0, 0, [[8.42, top + 0.092], [8.44, top + 0.104], [8.56, top + 0.104], [8.58, top + 0.092]], 120);
  };
}

/** One curved stone with softened upper edges. */
function kerbStone(b: TownBuilder, a0: number, a1: number, r0: number, r1: number, y: number, bevel: number, w: number): void {
  const at = (a: number, r: number, h: number): THREE.Vector3 => V(Math.cos(a) * r, h, Math.sin(a) * r), low = -0.12, mid = (a0 + a1) / 2, ba = bevel / r1;
  const n = (a: number, o: number, u: number): THREE.Vector3 => V(Math.cos(a) * o, u, Math.sin(a) * o).normalize();
  const face = (p: THREE.Vector3[], q: THREE.Vector3, uv: [number, number][]): void => { b.vertex(p[0], q, ...uv[0]); b.vertex(p[1], q, ...uv[1]); b.vertex(p[2], q, ...uv[2]); b.vertex(p[0], q, ...uv[0]); b.vertex(p[2], q, ...uv[2]); b.vertex(p[3], q, ...uv[3]); };
  for (const [s, e] of [[a0, mid], [mid, a1]]) {
    const s1 = s === a0 ? s + ba : s, e1 = e === a1 ? e - ba : e, u0 = (s - a0) * r1, u1 = (e - a0) * r1;
    face([at(s1, r0 + bevel, y), at(e1, r0 + bevel, y), at(e1, r1 - bevel, y), at(s1, r1 - bevel, y)], V(0, 1, 0), [[u0, 0], [u1, 0], [u1, w], [u0, w]]);
    face([at(e1, r1 - bevel, y), at(e, r1, y - bevel), at(s, r1, y - bevel), at(s1, r1 - bevel, y)], n((s + e) / 2, 1, 1), [[u1, w], [u1, w + bevel], [u0, w + bevel], [u0, w]]);
    face([at(s1, r0 + bevel, y), at(s, r0, y - bevel), at(e, r0, y - bevel), at(e1, r0 + bevel, y)], n((s + e) / 2, -1, 1), [[u0, 0], [u0, -bevel], [u1, -bevel], [u1, 0]]);
    face([at(e, r1, y - bevel), at(e, r1, low), at(s, r1, low), at(s, r1, y - bevel)], n((s + e) / 2, 1, 0), [[u1, w], [u1, w + y - low], [u0, w + y - low], [u0, w]]);
    face([at(s, r0, y - bevel), at(s, r0, low), at(e, r0, low), at(e, r0, y - bevel)], n((s + e) / 2, -1, 0), [[u0, 0], [u0, low - y], [u1, low - y], [u1, 0]]);
  }
  if (b.fine) for (const [a, s] of [[a0, 1], [a1, -1]]) {
    const q = V(Math.sin(a) * s, 1, -Math.cos(a) * s).normalize(), c = a + s * ba, p = [at(c, r0 + bevel, y), at(c, r1 - bevel, y), at(a, r1, y - bevel), at(a, r0, y - bevel)];
    face(s > 0 ? p : [p[3], p[2], p[1], p[0]], q, [[0, 0], [w, 0], [w, bevel], [0, bevel]]);
  }
}

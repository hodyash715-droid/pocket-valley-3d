import * as THREE from 'three';
import { dressFieldFragment, FIELD_VERT, seeded, type FieldUniforms } from './realisticGrass';

/**
 * Realistic picture (computers only): wild flowers and seed heads, petal by petal. Every plant is
 * a curved stem that sways with the grass around it, with leaves and a flower that follow its tip.
 */

/** Growing list of triangles. `at` = place along the stem (0 = ground .. 1 = tip) the corner hangs on. */
export class PlantMesh {
  /** Coarse plants (seen from afar) use far fewer triangles for the same shape. */
  constructor(private coarse = false) {}
  pos: number[] = [];
  nrm: number[] = [];
  col: number[] = [];
  at: number[] = [];
  get count(): number {
    return this.at.length;
  }
  corner(p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color, at: number): void {
    this.pos.push(p.x, p.y, p.z);
    this.nrm.push(n.x, n.y, n.z);
    this.col.push(c.r, c.g, c.b);
    this.at.push(at);
  }
  /** A grid of corners (rows x cols) as triangles with smooth normals. */
  sheet(rows: number, cols: number, point: (r: number, c: number) => THREE.Vector3, colour: (r: number, c: number) => THREE.Color, at: (r: number) => number, up = 0.35): void {
    if (this.coarse) {
      rows = Math.max(1, Math.round(rows / 3));
      cols = cols > 2 ? Math.max(3, Math.round(cols / 2)) : cols;
    }
    const pts = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: cols + 1 }, (_, c) => point(r / rows, c / cols)));
    const normal = (r: number, c: number): THREE.Vector3 => {
      const a = pts[Math.min(rows, r + 1)][c].clone().sub(pts[Math.max(0, r - 1)][c]);
      const b = pts[r][Math.min(cols, c + 1)].clone().sub(pts[r][Math.max(0, c - 1)]);
      const n = b.cross(a);
      if (n.lengthSq() < 1e-14) n.set(0, 1, 0);
      n.normalize();
      if (up > 0 && n.y < 0) n.negate();
      return n.lerp(new THREE.Vector3(0, 1, 0), up).normalize();
    };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        for (const [i, j] of [[r, c], [r, c + 1], [r + 1, c], [r + 1, c], [r, c + 1], [r + 1, c + 1]]) {
          this.corner(pts[i][j], normal(i, j), colour(i / rows, j / cols), at(i / rows));
        }
      }
    }
  }
}

export const rgb = (hex: number, k = 1): THREE.Color => new THREE.Color(hex).multiplyScalar(k);
const STEM = rgb(0x4d7a2c);
const LEAF = rgb(0x4a7d2d);

/** Three-sided stem from the ground to the flower. */
function stem(m: PlantMesh, thick: number, rows: number, colour = STEM): void {
  m.sheet(rows, 3, (r, c) => {
    const a = c * Math.PI * 2, w = thick * (1 - 0.45 * r);
    return new THREE.Vector3(Math.cos(a) * w, 0, Math.sin(a) * w);
  }, (r) => colour.clone().multiplyScalar(0.7 + 0.4 * r), (r) => r, 0.2);
}

/** Long leaves that leave the stem low down. */
function leaves(m: PlantMesh, n: number, len: number, width: number, from: number, rnd: () => number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd(), at = from * (0.3 + rnd() * 0.9), l = len * (0.75 + rnd() * 0.5), lift = 0.5 + rnd() * 0.5;
    const d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), s = new THREE.Vector3(-d.z, 0, d.x);
    m.sheet(4, 2, (r, c) => {
      const w = width * Math.sin(Math.PI * Math.pow(Math.min(1, r * 0.93 + 0.07), 0.75)) * (c - 0.5) * 2;
      return d.clone().multiplyScalar(l * r * (1 - 0.25 * r)).add(s.clone().multiplyScalar(w)).setY(l * (lift * r - (0.35 + lift * 0.55) * r * r) + Math.abs(c - 0.5) * width * 0.5);
    }, (r, c) => LEAF.clone().multiplyScalar((0.8 + 0.35 * r) * (c === 0.5 ? 0.85 : 1.05)), () => at);
  }
}

interface Petals {
  n: number; len: number; width: number; from: number;
  /** Angle above the horizontal at the base, and how much it changes towards the tip (radians). */
  rise: number; curl: number; blunt?: number; rows?: number; y?: number; turn?: number; at?: number;
  inner: THREE.Color; outer: THREE.Color;
}
export function petals(m: PlantMesh, p: Petals, rnd: () => number): void {
  const rows = p.rows ?? 3;
  for (let i = 0; i < p.n; i++) {
    const a = (i / p.n) * Math.PI * 2 + (p.turn ?? 0) + (rnd() - 0.5) * (1.6 / p.n), len = p.len * (0.9 + rnd() * 0.2), rise = p.rise + (rnd() - 0.5) * 0.25;
    const shade = 0.92 + rnd() * 0.16;
    const d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), s = new THREE.Vector3(-d.z, 0, d.x);
    m.sheet(rows, 2, (r, c) => {
      // walk along the bent petal
      let x = p.from, y = p.y ?? 0;
      const steps = 6;
      for (let k = 0; k < steps; k++) {
        const t = (k + 0.5) / steps;
        if (t > r) break;
        x += (len / steps) * Math.cos(rise + p.curl * t);
        y += (len / steps) * Math.sin(rise + p.curl * t);
      }
      const open = Math.pow(Math.sin(Math.PI * (0.08 + 0.92 * r * (1 - (p.blunt ?? 0.25)))), 0.8);
      const w = p.width * open * (c - 0.5) * 2 * (r > 0.999 && !p.blunt ? 0.35 : 1);
      return d.clone().multiplyScalar(x).add(s.clone().multiplyScalar(w)).setY(y + Math.abs(c - 0.5) * p.width * 0.35);
    }, (r, c) => p.inner.clone().lerp(p.outer, Math.min(1, r * 1.3)).multiplyScalar(shade * (c === 0.5 ? 0.9 : 1.03)), () => p.at ?? 1, 0.45);
  }
}

/** Round heart of a flower. */
export function dome(m: PlantMesh, radius: number, height: number, low: THREE.Color, high: THREE.Color, rows: number, sides: number, y = 0, at = 1): void {
  m.sheet(rows, sides, (r, c) => {
    const a = c * Math.PI * 2, t = (1 - r) * Math.PI * 0.55;
    return new THREE.Vector3(Math.cos(a) * Math.sin(t) * radius, y + Math.cos(t) * height, Math.sin(a) * Math.sin(t) * radius);
  }, (r, c) => low.clone().lerp(high, r).multiplyScalar(0.85 + 0.3 * ((Math.sin(c * 57 + r * 31) + 1) / 2)), () => at, 0.2);
}

export const FLOWER_KINDS = 5;
/** The five flowers of the beds, in the order of the old bed colours: pink, yellow, white, blue, violet. */
function bedFlower(kind: number, seed: number, coarse: boolean): PlantMesh {
  const m = new PlantMesh(coarse), rnd = seeded(seed * 7919 + kind * 104729 + 17);
  if (kind === 0) { // poppy: a wide, soft cup
    stem(m, 0.0045, 6, rgb(0x5b7f3c));
    leaves(m, 6, 0.15, 0.02, 0.35, rnd);
    const inner = rgb(0x5c1024), outer = rgb(0xe0415f);
    petals(m, { n: 3, len: 0.062, width: 0.05, from: 0.004, rise: 0.75, curl: -0.55, blunt: 0.42, rows: 5, inner, outer }, rnd);
    petals(m, { n: 3, len: 0.056, width: 0.046, from: 0.004, rise: 1.0, curl: -0.5, blunt: 0.42, rows: 5, turn: 1.05, y: 0.002, inner, outer: rgb(0xec5a74) }, rnd);
    dome(m, 0.012, 0.016, rgb(0x20180f), rgb(0x7a8a48), 3, 8, 0.004);
  } else if (kind === 1) { // black-eyed Susan
    stem(m, 0.004, 6);
    leaves(m, 7, 0.17, 0.02, 0.4, rnd);
    petals(m, { n: 13, len: 0.05, width: 0.0115, from: 0.012, rise: 0.1, curl: -0.5, blunt: 0.22, rows: 4, inner: rgb(0xd98a10), outer: rgb(0xf5bf2a) }, rnd);
    dome(m, 0.016, 0.017, rgb(0x1d0f08), rgb(0x4d2a14), 4, 9);
  } else if (kind === 2) { // oxeye daisy
    stem(m, 0.0035, 6);
    leaves(m, 7, 0.12, 0.014, 0.3, rnd);
    petals(m, { n: 19, len: 0.042, width: 0.0072, from: 0.011, rise: 0.12, curl: -0.3, blunt: 0.3, rows: 3, inner: rgb(0xdcdcc8), outer: rgb(0xf3f2ea) }, rnd);
    dome(m, 0.0145, 0.009, rgb(0xb8780c), rgb(0xf0bd22), 3, 9, 0.001);
  } else if (kind === 3) { // cornflower
    stem(m, 0.0032, 6, rgb(0x6b8a5e));
    leaves(m, 8, 0.16, 0.008, 0.5, rnd);
    petals(m, { n: 10, len: 0.036, width: 0.012, from: 0.006, rise: 0.55, curl: -0.2, blunt: 0.6, rows: 3, inner: rgb(0x2f55c4), outer: rgb(0x5a9ae8) }, rnd);
    petals(m, { n: 11, len: 0.021, width: 0.005, from: 0.003, rise: 1.1, curl: -0.2, rows: 2, turn: 0.3, inner: rgb(0x40257e), outer: rgb(0x6d48b8) }, rnd);
    dome(m, 0.008, 0.02, rgb(0x55703c), rgb(0x3b2a66), 3, 7, -0.012);
  } else { // meadow sage: whorls of small lips up the stem
    stem(m, 0.0036, 7);
    leaves(m, 6, 0.14, 0.024, 0.3, rnd);
    for (let w = 0; w < 9; w++) {
      const at = 0.5 + w * 0.06, k = 1 - w * 0.075;
      petals(m, { n: 6, len: 0.022 * k, width: 0.0078 * k, from: 0.002, rise: 0.5, curl: -1.3, blunt: 0.4, rows: 2, turn: w * 0.55, at, inner: rgb(0x5a3a9a), outer: rgb(0xa074dc) }, rnd);
    }
  }
  return m;
}

/** Small plants among the grass: 0 = seed head, 1 daisy, 2 buttercup, 3 clover, 4 speedwell. */
function meadowPlant(kind: number, rnd: () => number, coarse: boolean): PlantMesh {
  const m = new PlantMesh(coarse);
  if (kind === 0) {
    const straw = rgb([0xb79a5c, 0xa8925c, 0x9a7f66][Math.floor(rnd() * 3)]);
    stem(m, 0.0024, 4, rgb(0x7d8a45));
    const fat = 0.006 + rnd() * 0.005, from = 0.8 + rnd() * 0.05;
    if (coarse) {
      m.sheet(4, 4, (r, c) => {
        const a = c * Math.PI * 2, w = fat * Math.sin(Math.PI * (0.06 + 0.9 * r));
        return new THREE.Vector3(Math.cos(a) * w, 0, Math.sin(a) * w);
      }, (r) => straw.clone().multiplyScalar(0.75 + 0.35 * r), (r) => from + (1.0 - from) * r, 0.2);
    } else {
      // two rows of small husks up the stalk, each a little boat with a paler keel
      const n = 13, face = rnd() * Math.PI;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), at = from + (1 - from) * t * 0.93, a = face + (i % 2) * Math.PI + (rnd() - 0.5) * 0.7, size = fat * (1.5 - 0.75 * t) * (0.85 + rnd() * 0.3);
        const d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), side = new THREE.Vector3(-d.z, 0, d.x), tone = 0.8 + rnd() * 0.35;
        m.sheet(2, 2, (r, c) => {
          const open = r === 0 ? 0.25 : r === 1 ? 0 : 1, mid = c === 0.5;
          return d.clone().multiplyScalar(size * (0.25 + 1.1 * r + (mid ? 0.55 * open : 0))).add(side.clone().multiplyScalar(size * 0.8 * open * (c - 0.5) * 2)).setY(size * 3.4 * r);
        }, (r, c) => straw.clone().multiplyScalar(tone * (c === 0.5 ? 1.2 : 0.8) * (0.75 + 0.4 * r)), () => at, 0.25);
      }
    }
    for (let i = 0; i < (coarse ? 4 : 11); i++) { // awns, marked by a height below nothing
      const a = rnd() * Math.PI * 2, at = from + (1 - from) * rnd() * 0.95, l = 0.028 + rnd() * 0.022;
      const d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), s = new THREE.Vector3(-d.z, 0, d.x);
      const n = d.clone().setY(0.7).normalize(), c = straw.clone().multiplyScalar(1.05 + rnd() * 0.3);
      m.corner(s.clone().multiplyScalar(0.0022), n, c, -at);
      m.corner(s.clone().multiplyScalar(-0.0022), n, c, -at);
      m.corner(d.clone().multiplyScalar(l * 0.5).setY(l), n, c, -at);
    }
  } else if (kind === 1) {
    stem(m, 0.0022, 2);
    petals(m, { n: 11, len: 0.015, width: 0.0042, from: 0.005, rise: 0.25, curl: -0.2, blunt: 0.3, rows: 1, inner: rgb(0xe4e2d6), outer: rgb(0xf4f3ee) }, rnd);
    dome(m, 0.0062, 0.005, rgb(0xc98a10), rgb(0xf0c02a), 2, 6);
  } else if (kind === 2) {
    stem(m, 0.002, 2);
    petals(m, { n: 5, len: 0.0135, width: 0.0085, from: 0.002, rise: 0.75, curl: -0.4, blunt: 0.45, rows: 2, inner: rgb(0xc98f0c), outer: rgb(0xf2ca1c) }, rnd);
  } else if (kind === 3) {
    stem(m, 0.002, 2);
    dome(m, 0.0115, 0.012, rgb(0xcfc3bd), rgb(0xc77f9b), 3, 6, 0.0);
    for (const a of [0.4, 2.5, 4.6]) {
      const d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), s = new THREE.Vector3(-d.z, 0, d.x);
      m.sheet(2, 2, (r, c) => d.clone().multiplyScalar(0.004 + r * 0.024).add(s.clone().multiplyScalar(0.012 * Math.sin(Math.PI * (0.12 + 0.75 * r)) * (c - 0.5) * 2)).setY(0.004 * r), (r) => LEAF.clone().multiplyScalar(r > 0.4 && r < 0.6 ? 1.35 : 0.95), () => 0.55);
    }
  } else {
    stem(m, 0.0018, 2);
    petals(m, { n: 4, len: 0.0095, width: 0.0072, from: 0.001, rise: 0.35, curl: -0.2, blunt: 0.4, rows: 1, inner: rgb(0xd6dcf0), outer: rgb(0x4d74d8) }, rnd);
  }
  return m;
}

/** Corners that neighbouring triangles share are kept once: the card bends every corner in the wind only once, too. */
function toGeometry(parts: { mesh: PlantMesh; place: number[]; shape: number[] }[]): THREE.InstancedBufferGeometry {
  const most = parts.reduce((s, p) => s + p.mesh.count, 0), index = new Uint32Array(most), from: [part: number, corner: number][] = [];
  let o = 0;
  parts.forEach(({ mesh: { pos, nrm, col, at } }, k) => {
    const known = new Map<string, number>();
    for (let i = 0; i < at.length; i++) {
      const key = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2], col[i * 3], col[i * 3 + 1], col[i * 3 + 2], at[i]].map((v) => Math.round(v * 1e6)).join();
      let n = known.get(key);
      if (n === undefined) {
        known.set(key, (n = from.length));
        from.push([k, i]);
      }
      index[o++] = n;
    }
  });
  const n = from.length;
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), col = new Float32Array(n * 3), at = new Float32Array(n), place = new Float32Array(n * 4), shape = new Float32Array(n * 4);
  from.forEach(([k, i], to) => {
    const { mesh, place: pl, shape: sh } = parts[k];
    for (let c = 0; c < 3; c++) {
      pos[to * 3 + c] = mesh.pos[i * 3 + c];
      nrm[to * 3 + c] = mesh.nrm[i * 3 + c];
      col[to * 3 + c] = mesh.col[i * 3 + c];
    }
    at[to] = mesh.at[i];
    place.set(pl, to * 4);
    shape.set(sh, to * 4);
  });
  const geo = new THREE.InstancedBufferGeometry();
  geo.setIndex(new THREE.BufferAttribute(n > 65535 ? index : new Uint16Array(index), 1));
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('aColour', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aAt', new THREE.BufferAttribute(at, 1));
  geo.setAttribute('aPlace', new THREE.BufferAttribute(place, 4));
  geo.setAttribute('aShape', new THREE.BufferAttribute(shape, 4));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  geo.instanceCount = 0;
  return geo;
}

/** One tile of small plants (seed heads for the tall patches, or flowers for the lawn), drawn once per visible tile. */
export function buildMeadowPlants(tiles: THREE.InstancedBufferAttribute, what: 'heads' | 'flowers', coarse: boolean): THREE.InstancedBufferGeometry {
  const rnd = seeded(what === 'heads' ? 90210 : 4711);
  const parts: { mesh: PlantMesh; place: number[]; shape: number[] }[] = [];
  const sow = (kind: number, n: number): void => {
    for (let i = 0; i < n; i++) parts.push({ mesh: meadowPlant(kind, seeded(kind * 7001 + i * 131 + 3), coarse), place: [rnd(), rnd(), rnd() * Math.PI * 2, rnd()], shape: [rnd(), 0.08 + rnd() * 0.3, rnd(), kind] });
  };
  if (what === 'heads') sow(0, 44);
  else [9, 8, 8, 7].forEach((n, i) => sow(i + 1, n));
  const geo = toGeometry(parts);
  geo.setAttribute('aTile', tiles);
  return geo;
}

const PLANT_PARS = /* glsl */ `
attribute vec3 aColour; attribute float aAt; uniform float uPixel; uniform float uThin;
#ifdef BED
  attribute vec4 aSpot; // x, y, z, turn
  attribute vec2 aGrow; // height, seed
#endif
`;

const PLANT_BODY = /* glsl */ `
#ifdef BED
  vec2 gw = aSpot.xz;
  float floorY = aSpot.y, turn = aSpot.w, seed = aGrow.y, tall = 0.0, calm = 1.0, stand = 1.0;
  float gh = aGrow.x;
  float lean = 0.10 + 0.16 * seed;
#else
  vec2 gw = fieldSpot();
  vec2 guv = fieldUv(gw);
  vec4 gg = textureLod(uGround, guv, 0.0);
  vec4 gi = textureLod(uInfo, guv, 0.0);
  float floorY = gg.a, turn = aPlace.z, seed = aPlace.w, tall = gi.g, calm = gi.b, kind = aShape.w;
  float lean = aShape.y;
  float off = distance(vec3(gw.x, floorY, gw.y), uEye);
  // every kind keeps to its own patches of the meadow
  float here = groundNoise(gw * 0.16 + kind * 17.3) * 0.7 + groundNoise(gw * 0.5 + kind * 5.1) * 0.3;
  float stand = kind < 0.5 ? step(0.55, tall) : step(tall, 0.25) * step(0.35, calm) * step(0.60 - 0.15 * aShape.z + 0.06 * smoothstep(6.0, 18.0, off), here) * uField.w;
  stand *= step(0.6, gi.r) * smoothstep(0.9, 2.2, off) * (1.0 - smoothstep(uPlants * 0.7, uPlants, off + seed * uPlants * 0.2));
  float gh = kind < 0.5 ? 0.70 + 0.36 * aShape.x : 0.15 + 0.12 * aShape.x;
#endif
vec3 press = fieldPress(gw);
gh *= stand * (1.0 - press.z * mix(0.35, 0.78, tall));
vec2 lead = vec2(cos(turn), sin(turn));
vec2 bend = lead * lean + fieldWind(gw, seed) * mix(0.55, 0.9, tall) + press.xy * 1.2;
float bb = dot(bend, bend);
bend /= sqrt(1.0 + bb * 0.35);
bb = dot(bend, bend);
float tt = abs(aAt);
mat3 spin = mat3(lead.x, 0.0, lead.y, 0.0, 1.0, 0.0, -lead.y, 0.0, lead.x);
// the flower leans the way its stem does
vec3 tip = normalize(vec3(bend.x * 1.6 * tt, 1.0, bend.y * 1.6 * tt));
vec3 sideX = normalize(cross(tip, vec3(0.0, 0.0, 1.0)));
mat3 tilt = mat3(sideX, tip, cross(sideX, tip));
vec3 objectNormal = tilt * (spin * normal);
vec3 look = normalize(uEye - vec3(gw.x, floorY + gh, gw.y));
if (dot(objectNormal, look) < -0.15) objectNormal = -objectNormal;
objectNormal = normalize(objectNormal + vec3(0.0, 0.25, 0.0));
vBlade = vec4(aColour, mix(tt, 1.0, tall * 0.0));
vLook = vec4(1.0, seed, tall, calm);
`;

const PLANT_PLACE = /* glsl */ `
#ifdef BED
  float swell = PLANT_SWELL * gh / 0.42;
#else
  float swell = step(0.001, gh) * (kind < 0.5 ? 1.25 : 1.9) * max(1.0, off * 0.08);
  // without extra samples at the edges a hair thinner than a pixel falls apart into dots: leave it out, and keep the stalk whole
  float dot_ = off * uPixel;
  swell *= kind < 0.5 && aAt < 0.0 ? 1.0 - uThin * smoothstep(0.0011, 0.0019, dot_) : 1.0 + uThin * clamp(dot_ / 0.0034 - 1.0, 0.0, 0.3);
  if (aAt >= 0.0 && length(position) < 0.0026) swell = max(swell, uThin * step(0.001, gh) * dot_ * 0.62 / max(length(position), 1e-4));
#endif
vec3 transformed = vec3(gw.x, floorY - 0.01, gw.y)
  + vec3(bend.x * tt, 1.0 - 0.36 * bb * tt, bend.y * tt) * (gh * tt)
  + tilt * (spin * position) * swell;
`;

const PLANT_COLOUR = /* glsl */ `
diffuseColor.rgb = vBlade.rgb * (0.9 + 0.2 * vLook.y) * (1.0 - 0.25 * uWet);
`;

export function plantMaterial(uniforms: FieldUniforms, bed = false): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
  if (bed) mat.defines = { ...mat.defines, BED: '' };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${FIELD_VERT}\n${PLANT_PARS}\nuniform float uPlants;\n#define PLANT_SWELL 1.75`)
      .replace('#include <beginnormal_vertex>', PLANT_BODY)
      .replace('#include <begin_vertex>', PLANT_PLACE);
    dressFieldFragment(shader, PLANT_COLOUR);
  };
  mat.customProgramCacheKey = () => `pv-field-plants-${bed ? 'bed' : 'wild'}-3`;
  return mat;
}

export interface FlowerSpot { x: number; y: number; z: number; scale: number; phase: number }

export const roll = (x: number, z: number, k: number): number => {
  const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

/** One plant of a bed: where it stands, how tall it grows and which of the bed's shapes it has. */
export interface BedPlant { x: number; y: number; z: number; turn: number; tall: number; seed: number; shape: number }
export interface Beds { group: THREE.Group; materials: THREE.Material[]; update(eye: THREE.Vector3, view: THREE.Frustum): void; dispose(): void }

/**
 * Plants that keep to their spots, drawn once per shape. `reach` = metres to the last plant,
 * `fine` = metres to the last one in full detail.
 */
export function createBeds(name: string, plants: BedPlant[], shapeCount: number, shapeOf: (shape: number, coarse: boolean) => PlantMesh, uniforms: FieldUniforms, reach: number, fine: number): Beds {
  const group = new THREE.Group();
  group.name = `${name}s`;
  const mat = plantMaterial(uniforms, true);
  const make = (shape: number, coarse: boolean) => {
    const n = Math.max(1, plants.filter((p) => p.shape === shape).length);
    const geo = toGeometry([{ mesh: shapeOf(shape, coarse), place: [0, 0, 0, 0], shape: [0, 0, 0, 0] }]);
    const spot = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    const grow = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    geo.setAttribute('aSpot', spot);
    geo.setAttribute('aGrow', grow);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `${name}${shape}${coarse ? 'Far' : ''}`;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    return { geo, mesh, spot, grow, count: 0 };
  };
  const shapes = Array.from({ length: shapeCount }, (_, k) => [make(k, false), make(k, true)]);
  const ball = new THREE.Sphere();
  return {
    group,
    materials: [mat],
    update(eye, view) {
      for (const pair of shapes) for (const d of pair) d.count = 0;
      for (const p of plants) {
        const off = Math.hypot(p.x - eye.x, p.z - eye.z);
        if (off > reach || off < 1.5) continue;
        ball.center.set(p.x, p.y + p.tall * 0.5, p.z);
        ball.radius = Math.max(0.4, p.tall * 0.7);
        if (!view.intersectsSphere(ball)) continue;
        const d = shapes[p.shape][off < fine ? 0 : 1];
        // the last ones shrink away instead of vanishing
        const grown = p.tall * (1 - THREE.MathUtils.smoothstep(off, reach * 0.8, reach)) * THREE.MathUtils.smoothstep(off, 1.5, 3);
        d.spot.setXYZW(d.count, p.x, p.y, p.z, p.turn);
        d.grow.setXY(d.count++, grown, p.seed);
      }
      for (const pair of shapes) {
        for (const d of pair) {
          d.geo.instanceCount = d.count;
          d.mesh.visible = d.count > 0;
          if (!d.count) continue;
          d.spot.needsUpdate = true;
          d.grow.needsUpdate = true;
        }
      }
    },
    dispose() {
      group.removeFromParent();
      for (const pair of shapes) for (const d of pair) d.geo.dispose();
      mat.dispose();
    },
  };
}

/** The flower beds: three plants per flower of the painted beds, grouped by kind as gardeners sow them. */
export function createFlowerBeds(spots: FlowerSpot[], uniforms: FieldUniforms, height: (x: number, z: number) => number): Beds {
  const plants: BedPlant[] = [];
  spots.forEach((s, i) => {
    for (let k = 0; k < 3; k++) {
      const a = roll(s.x, s.z, k) * Math.PI * 2, r = k === 0 ? 0 : 0.12 + roll(s.x, s.z, k + 5) * 0.3;
      const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
      // neighbours mostly share a kind
      const kind = roll(s.x, s.z, 11 + k) < 0.3 ? Math.floor(roll(x, z, 21) * FLOWER_KINDS) : i % FLOWER_KINDS;
      const shape = (kind % FLOWER_KINDS) * 2 + (roll(x, z, 31) < 0.5 ? 0 : 1);
      plants.push({ x, y: height(x, z), z, turn: roll(x, z, 41) * Math.PI * 2, tall: 0.38 + 0.2 * roll(x, z, 51) * s.scale, seed: roll(x, z, 61), shape });
    }
  });
  return createBeds('FlowerBed', plants, FLOWER_KINDS * 2, (shape, coarse) => bedFlower(Math.floor(shape / 2), shape, coarse), uniforms, 60, 13);
}

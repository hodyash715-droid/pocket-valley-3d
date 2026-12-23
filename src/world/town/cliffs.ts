import * as THREE from 'three';
import type { TreeSpot } from '../realisticTrees';
import { getGroundHeight } from '../terrain';

/**
 * Rock faces (computers only). The world names a mass of rock for every simple mountain piece; masses
 * that touch grow into one cliff: a field says how deep inside the rock a point lies, cracks, broken
 * blocks and ledges are cut into it, and its surface is then drawn as one skin. The same field tells
 * how open each place is to the sky, so that clefts are dark.
 */

export interface RockMass {
  x: number; z: number;
  /** Half sizes at the foot, height above y = 0, and turn round the y axis. */
  hx: number; hz: number; h: number; turn: number;
}
/** A room cut out of the rock, such as the mouth of a mine. */
export interface Hollow { x: number; y: number; z: number; hx: number; hy: number; hz: number }

export interface Cliff {
  /** Seen from afar; ready at once. */
  far: THREE.BufferGeometry[];
  /** The fine version, box by box: some 20 ms of work each, so that they can be spread over many frames. */
  near: (() => THREE.BufferGeometry | null)[];
  /** Room for trees on top. */
  perches: TreeSpot[];
  /** Room for bushes on the ledges of a finished box. */
  ledges(geo: THREE.BufferGeometry): THREE.Vector3[];
}

// --- noise ------------------------------------------------------------------------------------
const hash = (x: number, y: number, z: number): number => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const ease = (t: number): number => t * t * (3 - 2 * t);
function noise(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const u = ease(x - i), v = ease(y - j), w = ease(z - k);
  const a = hash(i, j, k), b = hash(i + 1, j, k), c = hash(i, j + 1, k), d = hash(i + 1, j + 1, k);
  const e = hash(i, j, k + 1), f = hash(i + 1, j, k + 1), g = hash(i, j + 1, k + 1), h = hash(i + 1, j + 1, k + 1);
  const p = a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  const q = e + (f - e) * u + (g - e) * v + (e - f - g + h) * u * v;
  return p + (q - p) * w;
}
/** The broken block a point belongs to: how far it stands out, and how near the crack beside it is. */
function block(x: number, y: number, z: number): [number, number] {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let best = 9, second = 9, id = 0;
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (let c = k - 1; c <= k + 1; c++) {
    const h = hash(a, b, c);
    const dx = a + 0.15 + 0.7 * h - x, dy = b + 0.15 + 0.7 * ((h * 57.31) % 1) - y, dz = c + 0.15 + 0.7 * ((h * 131.7) % 1) - z;
    const d = dx * dx + dy * dy + dz * dz;
    if (d < best) { second = best; best = d; id = (h * 977.13) % 1; } else if (d < second) second = d;
  }
  return [id, Math.sqrt(second) - Math.sqrt(best)];
}

type Mass = RockMass & { c: number; s: number; reach: number };
const prepare = (m: RockMass): Mass => ({ ...m, c: Math.cos(m.turn), s: Math.sin(m.turn), reach: Math.hypot(m.hx, m.hz) + 2.6 });

/** Depth of the bare masses at a point: negative inside. */
function bulk(masses: readonly Mass[], x: number, y: number, z: number): number {
  let d = 9;
  for (const m of masses) {
    const top = y - m.h;
    if (top > d + 1.1) continue; // too far off to change anything
    const px = x - m.x, pz = z - m.z;
    const a = Math.abs(px * m.c - pz * m.s), b = Math.abs(px * m.s + pz * m.c);
    // nearly upright: a little wider at the foot
    const t = Math.max(0, Math.min(1.1, y / m.h));
    const k = 1.03 - 0.20 * t * t;
    const u = a / (m.hx * k), v = b / (m.hz * k), thin = m.hx < m.hz ? m.hx : m.hz;
    if (((u > v ? u : v) - 1) * thin > d + 1.1) continue;
    const e = Math.sqrt(Math.sqrt(u * u * u * u + v * v * v * v));
    const side = (e - 1) * thin;
    // rounded shoulder between side and top
    const r = 0.9, sx = side > -r ? side + r : 0, sy = top > -r ? top + r : 0;
    const di = sx === 0 && sy === 0 ? Math.max(side, top) : Math.sqrt(sx * sx + sy * sy) - r;
    // melt into the neighbour
    const q = Math.max(0, 1.1 - Math.abs(d - di)) / 1.1;
    d = Math.min(d, di) - q * q * 0.275;
  }
  return d;
}

function carve(hollows: readonly Hollow[], x: number, y: number, z: number, d: number): number {
  for (const h of hollows) {
    const q = Math.max(Math.abs(x - h.x) - h.hx, Math.abs(y - h.y) - h.hy, Math.abs(z - h.z) - h.hz);
    d = Math.max(d, -q);
  }
  return d;
}

/** Cracks, blocks and ledges, by `amount`. `coarse` leaves out what the far version cannot show. */
function broken(bare: number, x: number, y: number, z: number, coarse: boolean, amount: number): number {
  if (bare > 1.7 || bare < -2.6) return bare;
  let d = 0;
  // buttresses and gullies that run down the face
  const g = noise(x * 0.30 + y * 0.035, 3.7, z * 0.30 - y * 0.02);
  d += (Math.abs(g * 2 - 1) - 0.42) * -1.5;
  // beds of rock, tilted a little: each juts out at its top and falls back below
  const bed = (y + x * 0.10 - z * 0.06 + (noise(x * 0.16, 9.1, z * 0.16) - 0.5) * 2.4) / 2.15;
  const f = bed - Math.floor(bed), layer = hash(Math.floor(bed), 5, 1);
  d -= (ease(Math.min(1, f / 0.82)) - (f > 0.82 ? (f - 0.82) / 0.18 : 0) - 0.45) * (0.32 + 0.5 * layer);
  // far from the surface the rest cannot matter
  if (Math.abs(bare + d * amount) > 1.0) return bare + d * amount;
  // blocks
  const wx = x + (noise(x * 0.7, y * 0.7, z * 0.7) - 0.5) * 0.9, wz = z + (noise(x * 0.7 + 9, y * 0.7, z * 0.7) - 0.5) * 0.9;
  const [out, crack] = block(wx / 1.75, bed * 1.15, wz / 1.75);
  d += (out - 0.5) * 0.95 * Math.min(1, crack * 5) + Math.max(0, 0.20 - crack) * 1.2; // no sudden steps, or the skin gets pits
  if (coarse || Math.abs(bare + d * amount) > 0.45) return bare + d * amount;
  const [o2, c2] = block(wx / 0.72 + 31, bed * 2.6, wz / 0.72);
  d += (o2 - 0.5) * 0.26 * Math.min(1, c2 * 5) + Math.max(0, 0.16 - c2) * 0.4;
  return bare + (d + (noise(x * 2.6, y * 2.6, z * 2.6) - 0.5) * 0.16) * amount;
}

// --- skin ---------------------------------------------------------------------------------------
/** Draws the surface inside one box of the lattice (surface nets: one point per crossed cell). */
function skin(field: (x: number, y: number, z: number) => number, bare: (x: number, y: number, z: number) => number, lo: THREE.Vector3, n: [number, number, number], cell: number): THREE.BufferGeometry | null {
  // one more cell on the low side, whose points the quads on the border need
  const nx = n[0] + 2, ny = n[1] + 2, nz = n[2] + 2;
  const x0 = lo.x - cell, y0 = lo.y - cell, z0 = lo.z - cell;
  const val = new Float32Array(nx * ny * nz);
  // in bricks of 4 x 4 x 4: one look at the middle settles those deep in the rock or high in the air
  const B = 4, slack = B * cell * 0.87 * 1.35;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const mid = bare(x0 + (i + 1.5) * cell, y0 + (j + 1.5) * cell, z0 + (k + 1.5) * cell);
    const settled = mid > 2.0 + slack || mid < -2.3 - slack;
    for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i, o = i + b * nx + c * nx * ny; a < Math.min(nx, i + B); a++, o++) val[o] = settled ? mid : field(x0 + a * cell, y0 + b * cell, z0 + c * cell);
  }
  const at = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [], index: number[] = [];
  const X = 1, Y = nx, Z = nx * ny;
  const corner = [0, X, Y, X + Y, Z, X + Z, Y + Z, X + Y + Z];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + j * Y + k * Z;
    let inside = 0;
    for (let c = 0; c < 8; c++) if (val[o + corner[c]] < 0) inside++;
    if (inside === 0 || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (const [a, b] of edges) {
      const p = val[o + corner[a]], q = val[o + corner[b]];
      if (p < 0 === q < 0) continue;
      const t = p / (p - q);
      sx += (a & 1) + t * ((b & 1) - (a & 1)); sy += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); sz += (a >> 2) + t * ((b >> 2) - (a >> 2)); m++;
    }
    at[o] = pos.length / 3;
    pos.push(x0 + (i + sx / m) * cell, y0 + (j + sy / m) * cell, z0 + (k + sz / m) * cell);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean): void => {
    if (flip) index.push(a, b, c, a, c, d); else index.push(a, c, b, a, d, c);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + j * Y + k * Z, v = val[o] < 0;
    if (v !== val[o + X] < 0) quad(at[o], at[o - Y], at[o - Y - Z], at[o - Z], v);
    if (v !== val[o + Y] < 0) quad(at[o], at[o - Z], at[o - X - Z], at[o - X], v);
    if (v !== val[o + Z] < 0) quad(at[o], at[o - X], at[o - X - Y], at[o - Y], v);
  }
  if (index.length === 0) return null;

  const count = pos.length / 3, nrm = new Int8Array(count * 4), shade = new Uint8Array(count * 4);
  // between lattice points the field is read off the lattice; past its border it is worked out afresh
  const read = (x: number, y: number, z: number): number => {
    const fx = (x - x0) / cell, fy = (y - y0) / cell, fz = (z - z0) / cell;
    const i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz);
    if (i < 0 || j < 0 || k < 0 || i > nx - 2 || k > nz - 2) return field(x, y, z);
    if (j > ny - 2) return 2;
    const u = fx - i, v = fy - j, w = fz - k, o = i + j * Y + k * Z;
    const p = (val[o] * (1 - u) + val[o + X] * u) * (1 - v) + (val[o + Y] * (1 - u) + val[o + X + Y] * u) * v;
    const q = (val[o + Z] * (1 - u) + val[o + X + Z] * u) * (1 - v) + (val[o + Y + Z] * (1 - u) + val[o + X + Y + Z] * u) * v;
    return p + (q - p) * w;
  };
  const e = cell * 0.5;
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    // points on the border of two boxes must agree, so the field decides
    let a = read(x + e, y, z) - read(x - e, y, z), b = read(x, y + e, z) - read(x, y - e, z), c = read(x, y, z + e) - read(x, y, z - e);
    const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
    nrm[i * 4] = a * 127; nrm[i * 4 + 1] = b * 127; nrm[i * 4 + 2] = c * 127;
    // how far the rock steps back along the way out: 0 in a cleft, 1 in the open
    const u = b + 0.35;
    const o1 = read(x + a * 0.5, y + u * 0.5, z + c * 0.5) / 0.5, o2 = read(x + a * 1.5, y + u * 1.5, z + c * 1.5) / 1.5;
    shade[i * 4] = Math.max(0, Math.min(1, 0.12 + 0.5 * Math.min(1, Math.max(0, o1)) + 0.5 * Math.min(1, Math.max(0, o2)))) * 255;
    shade[i * 4 + 1] = Math.max(0, Math.min(1, (y - getGroundHeight(x, z)) / 12)) * 255;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 4, true));
  geo.setAttribute('aShade', new THREE.BufferAttribute(shade, 4, true));
  geo.setIndex(count > 65535 ? new THREE.BufferAttribute(new Uint32Array(index), 1) : new THREE.BufferAttribute(new Uint16Array(index), 1));
  geo.computeBoundingSphere();
  return geo;
}

/** Masses that touch belong to one cliff. */
function clusters(all: Mass[]): Mass[][] {
  const left = new Set(all), out: Mass[][] = [];
  while (left.size) {
    const first = left.values().next().value as Mass;
    left.delete(first);
    const group = [first];
    for (let i = 0; i < group.length; i++) for (const m of [...left]) {
      if (Math.hypot(m.x - group[i].x, m.z - group[i].z) < Math.max(m.hx, m.hz) + Math.max(group[i].hx, group[i].hz) + 0.5) { left.delete(m); group.push(m); }
    }
    out.push(group);
  }
  return out;
}

const FINE = 0.38, COARSE = 0.95, SPAN = 15;

/** Builds every cliff. `free(x, z)` is false where people walk, so that nothing hangs over them. */
export function raiseCliffs(masses: RockMass[], hollows: readonly Hollow[], free: (x: number, z: number) => boolean): Cliff[] {
  return clusters(masses.map(prepare)).map((group) => {
    const lo = new THREE.Vector3(1e9, -0.72, 1e9), hi = new THREE.Vector3(-1e9, 0, -1e9);
    for (const m of group) {
      const r = m.reach;
      lo.x = Math.min(lo.x, m.x - r); lo.z = Math.min(lo.z, m.z - r); hi.x = Math.max(hi.x, m.x + r); hi.z = Math.max(hi.z, m.z + r);
    }
    // a thin mass must not be cut right through
    const amount = Math.max(0.35, Math.min(1, Math.min(...group.map((m) => Math.min(m.hx, m.hz))) / 3.2));
    const cutsX = Math.max(1, Math.round((hi.x - lo.x) / SPAN)), cutsZ = Math.max(1, Math.round((hi.z - lo.z) / SPAN));
    const boxes = (cell: number, coarse: boolean): (() => THREE.BufferGeometry | null)[] => {
      const out: (() => THREE.BufferGeometry | null)[] = [];
      const wide = Math.ceil((hi.x - lo.x) / cutsX / cell), deep = Math.ceil((hi.z - lo.z) / cutsZ / cell);
      for (let a = 0; a < cutsX; a++) for (let b = 0; b < cutsZ; b++) {
        const at = new THREE.Vector3(lo.x + a * wide * cell, lo.y, lo.z + b * deep * cell);
        const mx = at.x + (wide * cell) / 2, mz = at.z + (deep * cell) / 2, half = Math.hypot(wide, deep) * cell * 0.5;
        const here = group.filter((m) => Math.hypot(m.x - mx, m.z - mz) < half + m.reach);
        if (!here.length) continue;
        const high = Math.ceil((Math.max(...here.map((m) => m.h)) + 2 - lo.y) / cell);
        const bare = (x: number, y: number, z: number): number => carve(hollows, x, y, z, bulk(here, x, y, z));
        const full = (x: number, y: number, z: number): number => carve(hollows, x, y, z, broken(bulk(here, x, y, z), x, y, z, coarse, amount));
        out.push(() => skin(full, bare, at, [wide, high, deep], cell));
      }
      return out;
    };
    let seed = 1;
    const rnd = (): number => hash(seed++, Math.round(group[0].x * 10), Math.round(group[0].z * 10));
    /** Level, open places in a skin that lie clear of the paths. */
    const level = (geo: THREE.BufferGeometry, share: number): THREE.Vector3[] => {
      const p = geo.getAttribute('position'), n = geo.getAttribute('normal'), s = geo.getAttribute('aShade');
      const out: THREE.Vector3[] = [];
      for (let i = 0; i < p.count; i++) {
        if (n.getY(i) < 0.80 || s.getX(i) < 0.62 || rnd() > share) continue;
        const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i));
        if (v.y > 1.2 && free(v.x, v.z)) out.push(v);
      }
      return out;
    };
    const far = boxes(COARSE, true).flatMap((build) => build() ?? []);
    const perches: TreeSpot[] = [];
    for (const geo of far) for (const v of level(geo, 0.6)) {
      if (v.y < 4 || bulk(group, v.x, v.y - 1.6, v.z) > -1.25 || perches.some((q) => Math.hypot(q.x - v.x, q.z - v.z) < 3.1)) continue;
      perches.push({ x: v.x, y: v.y - 0.38, z: v.z, scale: 0.50 + rnd() * 0.42, turn: rnd() * 6.28, woods: true, kind: 'spruce' });
    }
    return {
      far,
      near: boxes(FINE, false),
      perches,
      ledges(geo) {
        const out: THREE.Vector3[] = [];
        for (const v of level(geo, 0.10)) if (out.every((q) => q.distanceToSquared(v) > 0.65) && perches.every((q) => Math.hypot(q.x - v.x, q.z - v.z) > 0.6)) out.push(v);
        return out;
      },
    };
  });
}

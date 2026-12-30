import * as THREE from 'three';
import type { Tone } from '../desert/structures';
import { stone, tone } from '../desert/structures';
import { archFace, archStones, COPPER, DARK, deal, IRON, oak, paint, pipe } from '../clockwork/kit';
import { leafBall } from '../jungle/structures';
import { doorOn, lantern, V, windowOn, type Look, type TownBuilder } from '../town/craft';
import { awning, counter, onWall, produce } from '../town/houses';
import { healerSign } from '../town/props';
import { CASTLE, CLIFF, EMBER, FIELD, FLAME, GLASS, PLAIN } from '../town/surfaces';

/** What people built on Mount Mumble, and what the mountain built by itself: columns, spires of glass, arches. */

const TAU = Math.PI * 2;
/** Black stone: from the wall of a house, dressed, and as the mountain broke it. */
const wall = (k = 1): Look => ({ layer: FIELD, metres: 2.0, tint: [0.36 * k, 0.325 * k, 0.315 * k], weather: 0.42 });
const block = (k = 1): Look => ({ layer: CASTLE, metres: 2.2, tint: [0.42 * k, 0.375 * k, 0.36 * k], weather: 0.30 });
const basalt = (k = 1, weather = 0.12): Look => ({ layer: CLIFF, metres: 3.2, tint: [0.38 * k, 0.335 * k, 0.32 * k], weather });
export const LAVA_ROCK: Tone = [0.42, 0.35, 0.325];
const TURF = (b: TownBuilder): Look => (b.fine ? { layer: PLAIN, tint: [0.075, 0.085, 0.026], rough: 0.98, weather: 0.95 } : { layer: PLAIN, tint: [0.36, 0.44, 0.13], rough: 1, weather: 0.2 });
const CREAM: Tone = [0.62, 0.56, 0.45];
const COAL = (k = 1): Look => ({ layer: PLAIN, tint: [0.030 * k, 0.024 * k, 0.022 * k], rough: 0.95, weather: 0 });

// ------------------------------------------------------------------------------------------------
// Columns and glass
// ------------------------------------------------------------------------------------------------

/** A six-sided column of basalt, r from its middle to a corner, broken off flat (or a little aslant) at y1. */
export function column(b: TownBuilder, x: number, z: number, r: number, y0: number, y1: number, k = 1, turn = 0, tip = 0): void {
  const c = b.fine ? r * 0.10 : 0, up = V(0, 1, 0), at = (i: number, q: number, y: number): THREE.Vector3 => { const a = (i / 6) * TAU + turn, dx = Math.sin(a) * q, dz = Math.cos(a) * q; return V(x + dx, y + (y > y0 ? tip * dx : 0), z + dz); };
  b.wear(basalt(k));
  for (let i = 0; i < 6; i++) {
    b.quad(at(i, r, y0), at(i + 1, r, y0), at(i + 1, r, y1 - c), at(i, r, y1 - c), i * 0.7 + x, y0);
    if (c) b.quad(at(i, r, y1 - c), at(i + 1, r, y1 - c), at(i + 1, r - c, y1), at(i, r - c, y1), 0, 0, 1.15);
  }
  b.wear(basalt(k * 1.25, 0.3));
  for (let i = 1; i < 5; i++) for (const q of [0, i, i + 1]) { const p = at(q, r - c, y1); b.vertex(p, up, p.x, p.z); }
  // columns break across, one drum above the other
  if (b.fine && y1 - y0 > 1) { b.wear(COAL(1.3)); for (let y = y0 + 0.5 + b.rnd() * 0.5; y < y1 - 0.4; y += 0.55 + b.rnd() * 0.5) for (let i = 0; i < 6; i++) b.quad(at(i, r + 0.004, y), at(i + 1, r + 0.004, y), at(i + 1, r + 0.004, y + 0.022), at(i, r + 0.004, y + 0.022)); }
}
/** Columns side by side like cells of a honeycomb inside radius r, highest in the middle. */
export function clump(b: TownBuilder, r: number, h: number, size = 0.34): void {
  const step = size * Math.sqrt(3) * 0.985, ph = b.rnd() * 9, rows = Math.ceil(r / (size * 1.5)) + 1;
  for (let j = -rows; j <= rows; j++) for (let i = -rows; i <= rows; i++) {
    const x = (i + (j & 1) * 0.5) * step, z = j * size * 1.5 * 0.985, q = Math.hypot(x, z);
    if (q > r - size * 0.4) continue;
    const t = 1 - (q / r) ** 1.7, y = h * (0.24 + 0.76 * t) * (0.80 + 0.28 * Math.sin(x * 2.3 + ph) * Math.cos(z * 2.9 + ph)) - 0.02 * i;
    column(b, x, z, size, -0.3, Math.max(0.16, y), 0.84 + b.rnd() * 0.32, 0, (b.rnd() - 0.5) * 0.12);
  }
}
/** Rows of columns along x: `low` in front (at z = 0), `high` in the last row behind it. */
export function columnBank(b: TownBuilder, long: number, low: number, high: number, deep = 3, size = 0.42): void {
  const step = size * Math.sqrt(3) * 0.985, n = Math.round(long / step), ph = b.rnd() * 20, rows = b.fine ? deep : Math.max(1, deep - 1);
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2 + (j & 1) * 0.5) * step, t = rows > 1 ? j / (rows - 1) : 1;
    const y = (low + (high - low) * t) * (0.78 + 0.26 * Math.sin(x * 0.8 + ph) + 0.20 * b.rnd());
    column(b, x, -size * 0.87 - j * size * 1.48, size, -1.4, Math.max(0.12, y), 0.80 + b.rnd() * 0.36, 0, (b.rnd() - 0.5) * 0.1);
  }
}

/** Splinters of black glass standing on end. */
export function spire(b: TownBuilder, r: number, h: number): void {
  const shard = (x: number, z: number, q: number, y: number, lean: number, way: number): void => {
    const n = 5 + Math.floor(b.rnd() * 2), turn = b.rnd() * 6, tip = V(Math.sin(way) * lean * y, y, Math.cos(way) * lean * y), rings: THREE.Vector3[][] = [];
    const wob = Array.from({ length: n }, () => 0.72 + b.rnd() * 0.5);
    for (const [t, k] of [[-0.04, 1.06], [0.34, 0.96], [0.72, 0.62]]) rings.push(Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + turn + t * 0.35; return V(x + tip.x * t + Math.sin(a) * q * k * wob[i], y * t * (0.96 + 0.08 * wob[(i + 1) % n]), z + tip.z * t + Math.cos(a) * q * k * wob[i]); }));
    const top = V(x + tip.x + q * 0.12, y, z + tip.z), tri = (p: THREE.Vector3, s: THREE.Vector3, t: THREE.Vector3): void => {
      const m = s.clone().sub(p).cross(t.clone().sub(p)).normalize();
      if (b.fine) b.wear({ layer: GLASS, metres: 3, tint: [0, 0, 0], weather: 0 });
      else { const l = Math.max(0, m.x * 0.45 + m.y * 0.75 + m.z * 0.35); b.wear({ layer: PLAIN, tint: [0.075 + 0.20 * l * l, 0.070 + 0.22 * l * l, 0.105 + 0.30 * l * l], rough: 0.55, weather: 0 }); }
      for (const v of [p, s, t]) b.vertex(v, m, 0.5, 0.5);
    };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      for (let k = 0; k < 2; k++) { tri(rings[k][i], rings[k][j], rings[k + 1][j]); tri(rings[k][i], rings[k + 1][j], rings[k + 1][i]); }
      tri(rings[2][i], rings[2][j], top);
    }
  };
  shard(0, 0, r * 0.62, h, 0.10, b.rnd() * 6);
  const many = b.fine ? 9 : 4;
  for (let i = 0; i < many; i++) { const a = (i / many) * TAU + b.rnd() * 0.5, q = r * (0.48 + 0.36 * b.rnd()); shard(Math.sin(a) * q, Math.cos(a) * q, r * (0.20 + 0.16 * b.rnd()), h * (0.20 + 0.42 * b.rnd()), 0.22 + 0.25 * b.rnd(), a); }
  if (b.fine) for (let i = 0; i < 16; i++) { const a = b.rnd() * TAU, q = r * (0.9 + b.rnd() * 0.6); shard(Math.sin(a) * q, Math.cos(a) * q, 0.05 + b.rnd() * 0.09, 0.10 + b.rnd() * 0.3, 0.5, a); }
}
/** Black lava rock with sharp corners. */
export const lump = (b: TownBuilder, s: number, tall = 0.75, k = 1): void => stone(b, s, tall, [LAVA_ROCK[0] * k, LAVA_ROCK[1] * k, LAVA_ROCK[2] * k], 0.25);

// ------------------------------------------------------------------------------------------------
// The village
// ------------------------------------------------------------------------------------------------

/** Grass that grows on a roof: blades, and a few flowers. `at` gives a place on it and the way up there. */
function thatch(b: TownBuilder, many: number, at: () => [THREE.Vector3, THREE.Vector3], flowers: number, k = 1): void {
  const r = b.rnd, n = b.fine ? many : Math.round(many * 0.2);
  for (let i = 0; i < n; i++) {
    const [p, up] = at(), g = 0.75 + r() * 0.5, h = (0.10 + r() * 0.16) * k * (b.fine ? 1 : 1.5), a = r() * TAU, side = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(b.fine ? 0.016 : 0.05), tip = p.clone().addScaledVector(up, h).add(V((r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.12)), ph = r() * 6;
    const dry = r() < 0.3, c: Tone = dry ? [0.23 * g, 0.185 * g, 0.055 * g] : [0.085 * g, 0.125 * g, 0.030 * g], m = up.clone().add(V((r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5)).normalize();
    b.softVertex(p.clone().sub(side), m, 0, 0, [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6], 0, 0, ph, 1); b.softVertex(p.clone().add(side), m, 0, 0, [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6], 0, 0, ph, 1); b.softVertex(tip, m, 0, 0, c, 0.016, 0, ph, 1);
  }
  for (let i = 0; i < (b.fine ? flowers : Math.round(flowers * 0.3)); i++) { const [p, up] = at(), h = 0.10 + r() * 0.10; b.leaf(p.addScaledVector(up, h), up, b.fine ? 0.035 : 0.08, r() < 0.55 ? [0.80, 0.55, 0.06] : r() < 0.6 ? [0.75, 0.72, 0.62] : [0.55, 0.16, 0.30]); }
}

export type Trade = 'healer' | 'shop' | 'kitchen' | 'home';
export interface TurfHouse { w: number; d: number; h: number; paint: number; trade: Trade; k: number }
/** A house of black stone under a roof of turf, with a front of painted boards. Front to +z, ridge along z. */
export function turfHouse(b: TownBuilder, o: TurfHouse): void {
  const half = o.w / 2 - 0.45, front = o.d / 2 - 0.75, back = -o.d / 2 + 0.35, eave = 1.85, ridge = o.h - 0.3, colour = tone(o.paint, 0.62), r = b.rnd;
  const roofY = (x: number): number => eave + (ridge - eave) * (1 - Math.min(1, Math.abs(x) / half) ** 1.12);
  // thick walls of stone, leaning in, and round at the corners
  for (const s of [-1, 1]) { b.wear(wall(0.95 + 0.1 * r())).masonry(s > 0 ? half - 0.75 : -half - 0.05, s > 0 ? half + 0.05 : -half + 0.75, -0.4, eave + 0.15, back, front + 0.22, 0.14); }
  b.wear(wall()).masonry(-half + 0.5, half - 0.5, -0.4, eave + 0.1, back, back + 0.6, 0.10, false);
  { // the gable at the back, of stone up to the turf
    const n = b.fine ? 12 : 6; b.wear(wall(0.92)); for (let i = 0; i < n; i++) { const x0 = -half + (2 * half * i) / n, x1 = x0 + (2 * half) / n, p = (x: number, y: number): THREE.Vector3 => V(-x, y, back + 0.05); b.quad(p(x0, eave), p(x1, eave), p(x1, roofY(x1) + 0.02), p(x0, roofY(x0) + 0.02), x0, eave); }
  }
  // the front: boards on end, each in the colour of the house
  const wide = half - 0.62, n = b.fine ? Math.round((wide * 2) / 0.21) : 6;
  for (let i = 0; i < n; i++) {
    const x0 = -wide + (2 * wide * i) / n, x1 = x0 + (2 * wide) / n - (b.fine ? 0.010 : 0), k = 0.88 + r() * 0.26, z = front + (i % 2 ? 0.020 : 0);
    b.wear({ layer: PLAIN, tint: [colour[0] * k, colour[1] * k, colour[2] * k], rough: 0.72, weather: 0.12 });
    b.quad(V(x0, 0.1, z), V(x1, 0.1, z), V(x1, roofY(x1) - 0.02, z), V(x0, roofY(x0) - 0.02, z), 0, 0);
  }
  b.wear(COAL()).box(0, 0.5, front - 0.06, wide * 2, 1.0, 0.04, 'xXyYz'); 
  b.wear(block()).box(0, 0.06, front + 0.10, wide * 2 + 0.1, 0.22, 0.28);
  const trim: Tone = CREAM;
  b.moved(0, 0, front + 0.03, 0, () => {
    doorOn(b, { x: 0, y: 0.12, w: 1.08, h: 1.95, kind: 'door' }, tone(o.trade === 'home' ? [0x2f6a78, 0xb8432c, 0x3f7a4a, 0xd89a2c][o.k % 4] : 0x2a2e36, 0.6), 0.12);
    for (const s of [-1, 1]) windowOn(b, { x: s * (wide * 0.66), y: 0.86, w: 0.82, h: 0.92, kind: 'window' }, trim, 0.09);
    if (ridge > 4) windowOn(b, { x: 0, y: 2.78, w: 0.72, h: 0.78, kind: 'window' }, trim, 0.09);
  });
  // barge boards, crossed over the ridge
  b.wear(paint(trim, 0.7));
  for (const s of [-1, 1]) { const m = b.fine ? 7 : 3; for (let i = 0; i < m; i++) { const x0 = s * (half + 0.05) * (1 - i / m), x1 = s * (half + 0.05) * (1 - (i + 1) / m) - (i === m - 1 ? s * 0.42 : 0), y1 = i === m - 1 ? ridge + 0.42 * 0.85 : roofY(x1); b.timber(V(x0, roofY(x0) + 0.10, front + 0.20), V(x1, y1 + 0.10, front + 0.20 + (s > 0 ? 0.04 : 0)), V(0, 0, 1), 0.20, 0.06); } }
  // the roof: turf laid thick, sagging, hanging over the edge
  {
    const nz = b.fine ? 22 : 7, nx = b.fine ? 24 : 9, ph = r() * 9, deep = front + 0.16 - back, bump = (x: number, z: number): number => 0.055 * Math.sin(x * 2.1 + ph + z * 0.7) + 0.045 * Math.sin(z * 2.7 + ph * 2) - 0.12 * Math.sin((Math.PI * (z - back)) / deep);
    const top = (x: number, z: number): THREE.Vector3 => { const q = Math.min(1, Math.abs(x) / (half + 0.16)); return V(x, roofY(Math.min(half, Math.abs(x))) + 0.30 * (1 - q ** 8) + bump(x, z) * (1 - q ** 4) - 0.10 * q ** 8, z); };
    const rows = Array.from({ length: nz + 1 }, (_, i) => { const z = back - 0.10 + (deep * i) / nz + (i === nz ? 0.02 : 0); return Array.from({ length: nx + 1 }, (_v, j) => { const u = 1 - (2 * j) / nx; return top((half + 0.16) * Math.sign(u) * Math.abs(u) ** 0.92, z); }); });
    b.wear(TURF(b)).skin(rows, 0.4, 0.4);
    // its thick edge, front and back
    for (const [row, s] of [[rows[nz], 1], [rows[0], -1]] as const) { b.wear(b.fine ? { layer: PLAIN, tint: [0.060, 0.040, 0.022], rough: 1, weather: 0.6 } : { layer: PLAIN, tint: [0.30, 0.26, 0.12], rough: 1, weather: 0 }); const low = row.map((p) => V(p.x * 0.995, Math.min(p.y - 0.05, roofY(Math.min(half, Math.abs(p.x))) - 0.04), p.z)); b.skin(s > 0 ? [low, row] : [row, low], 0.4, 0.4); }
    const area = deep * half * 2.4;
    thatch(b, area * 26, () => { const x = (r() * 2 - 1) * (half + 0.1), z = back + r() * deep, p = top(x, z); return [p, V(Math.sign(x) * 0.45, 1, 0).normalize()]; }, area * 0.9, 1);
    // tufts hang over the front edge
    if (b.fine) thatch(b, 260, () => { const x = (r() * 2 - 1) * half; return [top(x, front + 0.15), V(0, -0.15, 1).normalize()]; }, 0, 0.9);
  }
  // a chimney of columns
  b.moved(half * 0.42, 0, back + deep01(o.d) , 0, () => { for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.5; column(b, Math.sin(a) * 0.20, Math.cos(a) * 0.20, 0.17, ridge - 1.4, ridge + 0.45 + 0.13 * i, 0.95, 0.3); } });
  // logs along the wall, a bench by the door
  if (b.fine || o.trade === 'home') for (let i = 0; i < (b.fine ? 14 : 5); i++) { b.wear(oak(b, 0.9)); const row = i % 5, up = Math.floor(i / 5); b.pole(V(-half - 0.34, 0.10 + up * 0.17, -0.9 + row * 0.19 + up * 0.09), V(-half - 1.0, 0.10 + up * 0.17, -0.9 + row * 0.19 + up * 0.09), 0.085, 0.08, 8); }
  b.wear(block(1.1)).box(wide * 0.66, 0.24, front + 0.44, 1.15, 0.44, 0.40);
  lantern(b, -0.92, 2.02, front + 0.40, 0.34);
  if (o.trade === 'home') { if (o.k % 2) b.moved(wide * 0.62, 0.46, front + 0.46, 0.3, () => pot(b, 0.15)); return; }
  if (o.trade === 'healer') { b.moved(half + 0.1, 0, front + 0.85, 0, () => healerSign(b, 2.1, 0.42)); return; }
  awning(b, -wide, -0.72, front + 0.10, 2.42, front + 1.0, 2.02, tone(o.paint, 0.85)); awning(b, 0.72, wide, front + 0.10, 2.42, front + 1.0, 2.02, tone(o.paint, 0.85));
  if (o.trade === 'shop') { produce(b, wide * 0.68, front + 0.52, 0.46, 0.18, [0.24, 0.20, 0.18], 0.085); produce(b, -wide * 0.68, front + 0.52, 0.30, 0.18, [0.60, 0.26, 0.05]); }
  else { // the kitchen: pans on hooks, and eggs, eggs, eggs
    for (let i = 0; i < 4; i++) { const x = (i < 2 ? -1 : 1) * (0.95 + (i % 2) * 0.42); b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, 1.72 - (i % 2) * 0.12, front + 0.10), () => { b.wear(COPPER).lathe(0, 0, [[0.15, 0.10], [0.17, 0.02], [0.001, 0]], 14); }); b.wear(COPPER).box(x, 1.96 - (i % 2) * 0.12, front + 0.09, 0.03, 0.24, 0.015); }
    produce(b, wide * 0.68, front + 0.52, 0.46, 0.18, [0.70, 0.60, 0.46], 0.062); produce(b, -wide * 0.68, front + 0.52, 0.30, 0.18, [0.66, 0.44, 0.27], 0.062);
  }
}
const deep01 = (d: number): number => d * 0.22;

/** A pot of iron with a lid. */
export function pot(b: TownBuilder, s: number, look: Look = IRON): void {
  b.wear(look).lathe(0, 0, ([[0.001, 0.02], [0.7, 0.06], [1.0, 0.5], [0.98, 0.95], [0.84, 1.12], [0.92, 1.2], [0.7, 1.3], [0.12, 1.42], [0.10, 1.5], [0.18, 1.58], [0.001, 1.68]] as [number, number][]).map(([q, y]) => [q * s, y * s]), 16);
  for (const e of [-1, 1]) b.pole(V(e * s * 0.98, s * 0.86, -s * 0.22), V(e * s * 1.18, s * 0.86, 0), s * 0.06, s * 0.06, 5).pole(V(e * s * 1.18, s * 0.86, 0), V(e * s * 0.98, s * 0.86, s * 0.22), s * 0.06, s * 0.06, 5);
}
/** Glowing coals in a heap. */
export function coals(b: TownBuilder, r: number, y: number, many = 26, bright = 1): void {
  for (let i = 0; i < (b.fine ? many : Math.round(many / 3)); i++) {
    const a = b.rnd() * TAU, q = Math.sqrt(b.rnd()) * r, s = r * (b.fine ? 0.13 : 0.22) * (0.7 + b.rnd() * 0.7), hot = b.rnd() < 0.62;
    b.wear(hot ? { layer: EMBER, tint: [0.85 * bright, 0.19 * bright, 0.018 * bright], weather: 0 } : COAL(1.4));
    b.lathe(Math.sin(a) * q, Math.cos(a) * q, [[0.001, y - s * 0.3], [s, y + s * 0.2 + (r - q) * 0.22], [s * 0.6, y + s * 0.9 + (r - q) * 0.25], [0.001, y + s * 1.1 + (r - q) * 0.25]], 6, { smooth: false });
  }
}

/** The great kettle: copper, as high as a house, on three stones over a crack that never goes out. */
export function greatKettle(b: TownBuilder, r: number): void {
  const n = 40, R = r * 0.90, y0 = 0.78;
  // the crack and the stones
  b.wear(COAL(1.2)).lathe(0, 0, [[r * 1.04, -0.05], [r * 0.98, 0.10], [r * 0.62, 0.05], [0.001, 0.02]], 26);
  coals(b, r * 0.80, 0.07, 60, 1.05);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; b.moved(Math.sin(a) * r * 0.72, 0, Math.cos(a) * r * 0.72, a, () => { column(b, 0, 0, 0.44, -0.2, y0 + 0.22, 0.95); column(b, 0.42, 0.24, 0.30, -0.2, y0 - 0.12, 1.1); column(b, -0.40, 0.28, 0.28, -0.2, y0 - 0.26, 0.85); }); }
  const belly: [number, number][] = [[0.001, y0], [R * 0.62, y0 + 0.02], [R * 0.90, y0 + 0.26], [R, y0 + 0.72], [R * 0.985, y0 + 1.10], [R * 0.88, y0 + 1.52], [R * 0.70, y0 + 1.82], [R * 0.52, y0 + 1.98]];
  b.wear({ ...COPPER, tint: [0.55, 0.215, 0.098], rough: 0.38 }).lathe(0, 0, belly, n);
  // soot below, a band of iron with rivets, the lid
  b.wear(COAL(1.6)).lathe(0, 0, [[R * 0.63, y0 + 0.015], [R * 0.905, y0 + 0.255], [R * 0.955, y0 + 0.44], [R * 0.95, y0 + 0.45]], n);
  b.wear(IRON).lathe(0, 0, [[R * 1.0, y0 + 0.86], [R * 1.018, y0 + 0.88], [R * 1.018, y0 + 1.02], [R * 0.996, y0 + 1.04]], n);
  if (b.fine) for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; b.pole(V(Math.sin(a) * R, y0 + 0.95, Math.cos(a) * R), V(Math.sin(a) * R * 1.035, y0 + 0.95, Math.cos(a) * R * 1.035), 0.045, 0.03, 6); }
  b.wear({ ...COPPER, tint: [0.64, 0.26, 0.12] }).lathe(0, 0, [[R * 0.56, y0 + 1.96], [R * 0.56, y0 + 2.04], [R * 0.44, y0 + 2.14], [R * 0.18, y0 + 2.24], [0.12, y0 + 2.27], [0.10, y0 + 2.34], [0.20, y0 + 2.44], [0.20, y0 + 2.52], [0.001, y0 + 2.62]], n);
  // the spout, to +x, and the handle over the top
  const spout = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return V(R * 0.88 + 1.02 * t + 0.10 * Math.sin(t * 5), y0 + 0.62 + 1.25 * t * t + 0.16 * t, 0); });
  b.wear({ ...COPPER, tint: [0.58, 0.23, 0.105] }); for (let i = 1; i < spout.length; i++) b.pole(spout[i - 1], spout[i], 0.36 - 0.025 * (i - 1), 0.36 - 0.025 * i, 16, i === spout.length - 1);
  b.wear(DARK).pole(spout[8], spout[8].clone().add(V(0.03, 0.04, 0)), 0.13, 0.13, 12);
  b.wear(IRON);
  const bow = (t: number): THREE.Vector3 => V(0, y0 + 1.40 + Math.sin(t) * 2.05, Math.cos(t) * R * 0.92), m = b.fine ? 22 : 9;
  for (let i = 0; i < m; i++) { const mid = Math.abs(i + 0.5 - m / 2) < m * 0.16; b.wear(mid ? oak(b, 0.8) : IRON).pole(bow((i / m) * Math.PI), bow(((i + 1) / m) * Math.PI), mid ? 0.115 : 0.07, mid ? 0.115 : 0.07, 9); }
  for (const s of [-1, 1]) b.wear(IRON).box(0, y0 + 1.36, s * R * 0.92, 0.34, 0.30, 0.10);
  // a ladder up to the lid, and the ladle that belongs to it
  const la = -2.35; b.moved(Math.sin(la) * (R + 0.42), 0, Math.cos(la) * (R + 0.42), la, () => { b.wear(oak(b)); for (const s of [-1, 1]) b.timber(V(s * 0.26, 0, 0.32), V(s * 0.22, y0 + 1.95, -0.62), V(0, 0, 1), 0.08, 0.07); for (let i = 1; i < 8; i++) { const t = i / 8; b.pole(V(-0.28, (y0 + 1.95) * t, 0.32 - 0.94 * t), V(0.28, (y0 + 1.95) * t, 0.32 - 0.94 * t), 0.028, 0.028, 6); } });
  b.lights.push(b.world(V(0, 0.5, r * 1.02)));
}

/** A table of things that came out of the mountain, under a striped cloth. Front to +x. */
export function lavaStall(b: TownBuilder, w: number, d: number, colour: number): void {
  b.moved(0, 0, 0, -Math.PI / 2, () => {
    counter(b, 0, 0.3, w, [0.7, 0.52, 0.40]);
    const z = d / 2;
    for (const i of [-1, 1]) for (const j of [-1, 1]) { b.wear(oak(b, 0.9)); b.pole(V((i * w) / 2, 0, j * z), V((i * w) / 2, j > 0 ? 2.15 : 2.6, j * z), 0.055, 0.05, 8); }
    awning(b, -w / 2 - 0.15, w / 2 + 0.15, -z - 0.05, 2.62, z + 0.2, 2.12, tone(colour, 0.8));
    for (let i = 0; i < (b.fine ? 11 : 5); i++) {
      const x = -w / 2 + 0.28 + ((w - 0.56) * i) / (b.fine ? 10 : 4), q = i % 3;
      b.moved(x, 0.97, 0.16 + 0.24 * (i % 2), b.rnd() * 6, () => { if (q === 0) lump(b, 0.12, 0.8, 1.5); else if (q === 1) spire(b, 0.09, 0.30); else { b.wear(paint([0.40, 0.33, 0.27], 0.95)); b.lathe(0, 0, [[0.001, 0], [0.10, 0.02], [0.12, 0.08], [0.07, 0.15], [0.001, 0.17]], 8); } });
    }
    b.wear(oak(b)).box(0, 1.98, -z + 0.12, w - 0.1, 0.07, 0.06);
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * (w * 0.22); b.wear(IRON).box(x, 1.84, -z + 0.14, 0.01, 0.22, 0.01); b.moved(x, 1.42, -z + 0.14, 0, () => pot(b, 0.15, i % 2 ? COPPER : IRON)); }
  });
}
/** The fire where the village has supper: a ring of stones, pots on a chain, and stumps to sit on. */
export function supperFire(b: TownBuilder, r: number): void {
  const n = 11; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; column(b, Math.sin(a) * r * 0.72, Math.cos(a) * r * 0.72, 0.23, -0.1, 0.28 + 0.07 * (i % 3), 0.8 + 0.3 * b.rnd(), a); }
  coals(b, r * 0.58, 0.10, 40);
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; b.wear(oak(b, 0.5)).pole(V(Math.sin(a) * r * 0.55, 0.12, Math.cos(a) * r * 0.55), V(-Math.sin(a) * 0.12, 0.46, -Math.cos(a) * 0.12), 0.075, 0.06, 7); }
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.4, x = Math.sin(a) * 0.14, z = Math.cos(a) * 0.14, h = 0.46 + 0.15 * k; b.wear({ layer: FLAME, tint: [1.0, 0.55 + 0.1 * k, 0.16], weather: 0 }).lathe(x, z, [[0.02, 0.24], [0.14, 0.34], [0.15, 0.44], [0.08, 0.24 + h * 0.75], [0.001, 0.24 + h]], 9); }
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.3; b.wear(oak(b, 0.8)).pole(V(Math.sin(a) * r * 0.95, 0, Math.cos(a) * r * 0.95), V(0, 2.25, 0), 0.05, 0.04, 7); }
  b.wear(IRON).pole(V(0, 2.2, 0), V(0, 1.42, 0), 0.014, 0.014, 4); b.moved(0, 0.98, 0, 0.3, () => pot(b, 0.30));
  b.lights.push(b.world(V(0, 0.9, 0)));
}
/** A six-sided post with a lantern on an iron arm. Its light hangs at 2.45 m like the valley's. */
export function hexLamp(b: TownBuilder): void {
  column(b, 0, 0, 0.27, -0.2, 0.30, 0.95, 0.2); column(b, 0, 0, 0.15, 0.2, 2.62, 1.1, 0.1);
  b.wear(IRON).box(0, 2.66, 0.14, 0.05, 0.05, 0.66).box(0, 2.52, 0.13, 0.03, 0.26, 0.03);
  lantern(b, 0, 2.45, 0.42, 0); b.wear(IRON).box(0, 2.62, 0.42, 0.014, 0.08, 0.014);
}
/** A dry wall of black stone along x, turf on top. */
export function dryWall(b: TownBuilder, long: number, h = 0.75): void {
  const n = b.fine ? Math.max(3, Math.round(long / 0.7)) : 2, rows = Array.from({ length: n + 1 }, (_, i) => { const x = -long / 2 + (long * i) / n, y = h * (0.94 + 0.12 * Math.sin(i * 2.3 + long)); return [V(x, -0.3, -0.34), V(x, y * 0.6, -0.25), V(x, y, -0.20), V(x, y + 0.05, 0), V(x, y, 0.20), V(x, y * 0.6, 0.25), V(x, -0.3, 0.34)]; });
  b.wear(wall(1.05)).skin([...rows].reverse().map((r) => r.slice(0, 3)), 0.7, 0.4).skin([...rows].reverse().map((r) => r.slice(4)), 0.7, 0.4);
  b.wear(TURF(b)).skin([...rows].reverse().map((r) => r.slice(2, 5)), 0.7, 0.4);
  for (const s of [-1, 1]) column(b, s * (long / 2), 0, 0.30, -0.3, h + 0.16, 0.95, 0.4);
  thatch(b, long * 34, () => [V((b.rnd() - 0.5) * long, h + 0.02, (b.rnd() - 0.5) * 0.36), V(0, 1, 0)], long * 0.7, 0.8);
}
/** The bridge of black stone: a level road on one arch, a wall of columns on both sides. Runs along z. */
export function basaltBridge(b: TownBuilder, w: number, d: number): void {
  const n = b.fine ? Math.round(d / 0.6) : 3;
  for (let i = 0; i < n; i++) for (let j = 0; j < (b.fine ? 6 : 1); j++) { const q = b.fine ? w / 6 : w; b.wear({ layer: CLIFF, metres: 2.4, tint: [0.40 * (0.8 + b.rnd() * 0.4), 0.36 * (0.8 + b.rnd() * 0.3), 0.34], weather: 0.1 }); b.box(-w / 2 + (j + 0.5) * q, -0.075, -d / 2 + ((i + 0.5) * d) / n, q - 0.014, 0.17, d / n - 0.014); }
  for (const s of [-1, 1]) {
    const x = s * (w / 2 + 0.22), m = b.fine ? Math.round(d / 0.50) : 5;
    for (let i = 0; i < m; i++) { const z = -d / 2 + 0.25 + ((d - 0.5) * i) / (m - 1), end = i === 0 || i === m - 1; column(b, x, z, b.fine ? 0.285 : (d / m) * 0.62, -0.62, end ? 1.35 : 0.72 + 0.12 * (i % 3), 0.85 + b.rnd() * 0.35, 0); }
    // the side of the arch, and the light of the lava under it
    const k = b.fine ? 14 : 6, side = (z: number): number => -0.30 - 1.7 * Math.min(1, Math.abs(z) / (d / 2)) ** 2.6; b.wear(block(0.85));
    for (let i = 0; i < k; i++) { const z0 = -d / 2 + (d * i) / k, z1 = z0 + d / k, p = (z: number, y: number): THREE.Vector3 => V(x + s * 0.10, y, z); if (s > 0) b.quad(p(z1, side(z1)), p(z0, side(z0)), p(z0, 0), p(z1, 0), z0, 0); else b.quad(p(z0, side(z0)), p(z1, side(z1)), p(z1, 0), p(z0, 0), z0, 0); }
  }
}
/** The arch that the lava left behind: rough, narrow, and good for another thousand years. Runs along z. */
export function wildArch(b: TownBuilder, w: number, d: number): void {
  const nz = b.fine ? 26 : 9, ph = 2.4, h = w / 2 + 0.05;
  const rows = Array.from({ length: nz + 1 }, (_, i) => {
    const z = -d / 2 - 0.5 + ((d + 1) * i) / nz, t = Math.min(1, Math.abs(z) / (d / 2)), low = -0.42 - 1.7 * t ** 2.4, e = 0.16 * Math.sin(z * 2.1 + ph) + 0.10 * Math.sin(z * 4.7 + 1), g = 0.14 * Math.sin(z * 1.7 + 4) + 0.10 * Math.sin(z * 5.1);
    return [V(-h * 0.5 + g, low, z), V(-h - 0.30 + g, low * 0.6, z), V(-h - 0.46 + g, -0.06, z), V(-h - 0.24 + g, 0.13 + 0.05 * Math.sin(z * 3.3), z), V(-h + 0.02 + g * 0.4, 0.02, z), V(-h * 0.4, 0.0, z), V(h * 0.4, 0.0, z), V(h - 0.02 + e * 0.4, 0.02, z), V(h + 0.24 + e, 0.13 + 0.05 * Math.sin(z * 2.9 + 1), z), V(h + 0.46 + e, -0.06, z), V(h + 0.30 + e, low * 0.6, z), V(h * 0.5 + e, low, z), V(-h * 0.5 + g, low, z)];
  });
  b.wear({ layer: CLIFF, metres: 4.4, tint: [0.46, 0.385, 0.355], weather: 0.35 }).skin([...rows].reverse(), 0.5, 0.45);
  for (const s of [-1, 1]) for (const q of [-1, 1]) b.moved(q * (h + 0.35), -0.15, s * (d / 2 - 0.1), b.rnd() * 6, () => lump(b, 0.42, 0.9));
  // a rope on iron pins, for guests
  for (const s of [-1, 1]) { const m = 5, x = s * (h + 0.14), p = (i: number): THREE.Vector3 => V(x, 0.92, -d / 2 + 0.5 + ((d - 1) * i) / (m - 1)); for (let i = 0; i < m; i++) { b.wear(IRON).pole(V(x, -0.1, p(i).z), p(i), 0.028, 0.024, 6); if (!i) continue; b.wear(paint([0.42, 0.30, 0.17], 0.95)); const u = 5; for (let k = 0; k < u; k++) { const f = (t: number): THREE.Vector3 => p(i - 1).lerp(p(i), t).add(V(0, -0.06 - 0.5 * t * (1 - t), 0)); b.pole(f(k / u), f((k + 1) / u), 0.024, 0.024, 5, false); } } }
}

// ------------------------------------------------------------------------------------------------
// The springs
// ------------------------------------------------------------------------------------------------

/** A walk of planks round a pool: from angle a0 to a1, between radius r0 and r1, with a rope on the side of the water. */
export function boardwalk(b: TownBuilder, r0: number, r1: number, a0: number, a1: number): void {
  const n = Math.round(((a1 - a0) * r1) / (b.fine ? 0.26 : 1.2));
  for (let i = 0; i < n; i++) { const a = a0 + ((i + 0.5) * (a1 - a0)) / n, w = ((a1 - a0) * r1) / n - 0.018, j = b.rnd() * 0.10; b.within(new THREE.Matrix4().makeRotationY(a), () => { b.wear(deal(b, 0.62)).box(0, 0.006, (r0 + r1) / 2 + j * 0.5, w, 0.05, r1 - r0 + j); }); }
  const m = Math.round(((a1 - a0) * r0) / 1.5), at = (i: number, y: number): THREE.Vector3 => { const a = a0 + (i * (a1 - a0)) / m; return V(Math.sin(a) * (r0 - 0.10), y, Math.cos(a) * (r0 - 0.10)); };
  for (let i = 0; i <= m; i++) {
    b.wear(oak(b, 0.75)).pole(at(i, -0.2), at(i, 0.88), 0.055, 0.05, 7);
    if (!i) continue;
    b.wear(paint([0.46, 0.34, 0.20], 0.95)); const u = b.fine ? 6 : 2; for (const y of b.fine ? [0.80, 0.42] : [0.8]) for (let k = 0; k < u; k++) { const f = (t: number): THREE.Vector3 => at(i - 1 + t, y - 0.34 * t * (1 - t)); b.pole(f(k / u), f((k + 1) / u), 0.022, 0.022, 5, false); }
  }
}
/** What belongs to a bath: buckets, towels on a rack, fruit in the water. The pool has radius r. */
export function bathThings(b: TownBuilder, r: number): void {
  for (let i = 0; i < (b.fine ? 26 : 13); i++) { const n = b.fine ? 26 : 13, a = (i / n) * TAU; if (Math.sin(a) < -0.86) continue; b.moved(Math.sin(a) * (r + 0.18), 0, Math.cos(a) * (r + 0.18), a, () => { b.wear(basalt(0.95 + b.rnd() * 0.5, 0.25)); b.box(0, 0.06, 0, (r * TAU) / n - 0.03, 0.22 + b.rnd() * 0.08, 0.40 + b.rnd() * 0.1); }); }
  for (let i = 0; i < (b.fine ? 13 : 6); i++) { const a = b.rnd() * TAU, q = Math.sqrt(b.rnd()) * r * 0.78; b.wear(paint(i % 4 ? [0.72, 0.42, 0.04] : [0.62, 0.22, 0.03], 0.55)).lathe(Math.sin(a) * q, Math.cos(a) * q, [[0.001, -0.14], [0.09, -0.08], [0.10, -0.01], [0.06, 0.06], [0.001, 0.08]], 10); }
  b.moved(r * 0.35, -0.10, -r * 0.4, 0.5, () => { b.wear(deal(b, 0.8)).lathe(0, 0, [[0.001, 0], [0.30, 0], [0.34, 0.26], [0.29, 0.26], [0.26, 0.05], [0.001, 0.05]], 16); b.wear(paint([0.70, 0.66, 0.58], 0.9)).box(0, 0.24, 0, 0.30, 0.10, 0.20); });
  b.moved(-r - 1.0, 0, 0, Math.PI / 2, () => {
    for (const s of [-1, 1]) { b.wear(oak(b, 0.85)); b.timber(V(s * 0.95, 0, 0), V(s * 0.95, 1.5, 0), V(0, 0, 1), 0.09, 0.09); }
    for (const y of [1.46, 1.0]) b.wear(oak(b)).box(0, y, 0, 2.0, 0.06, 0.06);
    ([[0.62, 0.56, 0.46], [0.07, 0.24, 0.26], [0.62, 0.20, 0.06]] as Tone[]).forEach((c, i) => { const rows = Array.from({ length: 5 }, (_, k) => Array.from({ length: 6 }, (_v, j) => { const t = j / 5; return V(-0.72 + i * 0.52 + k * 0.10, 1.50 - Math.abs(t - 0.42) * 0.95, 0.05 * (t < 0.42 ? 1 : -1) + 0.012 * Math.sin(k * 2 + j)); })); b.cloth(rows, (_, j) => (j === 1 || j === 4 ? [c[0] * 0.55, c[1] * 0.55, c[2] * 0.55] : c), 0.02, (_, j) => Math.abs(j - 2) / 3); });
    for (let i = 0; i < 2; i++) b.moved(0.3 + i * 0.42, 0, 0.42, 0, () => { b.wear(deal(b, 0.75)).lathe(0, 0, [[0.001, 0], [0.13, 0], [0.16, 0.24], [0.13, 0.24], [0.11, 0.04], [0.001, 0.04]], 12); b.wear(IRON).lathe(0, 0, [[0.150, 0.16], [0.156, 0.17], [0.158, 0.19], [0.153, 0.20]], 12); });
  });
}
/** Baskets of eggs on hooks over the pool where they are boiled. */
export function eggRack(b: TownBuilder, r: number): void {
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.moved(Math.sin(a) * (r + 0.16), 0, Math.cos(a) * (r + 0.16), a, () => { b.wear(basalt(0.9 + b.rnd() * 0.5, 0.25)); b.box(0, 0.05, 0, (r * TAU) / 12 - 0.03, 0.24, 0.36); }); }
  for (const s of [-1, 1]) { b.wear(oak(b, 0.85)).pole(V(s * (r + 0.24), -0.1, 0.35), V(s * (r + 0.24), 1.55, 0), 0.055, 0.05, 7).pole(V(s * (r + 0.24), -0.1, -0.35), V(s * (r + 0.24), 1.55, 0), 0.055, 0.05, 7); }
  b.wear(oak(b)).pole(V(-r - 0.4, 1.52, 0), V(r + 0.4, 1.52, 0), 0.05, 0.05, 7);
  for (let i = 0; i < 3; i++) { const x = (i - 1) * r * 0.62, y = i === 1 ? 0.55 : 0.10; b.wear(paint([0.42, 0.30, 0.17], 0.95)).box(x, (y + 1.72) / 2, 0, 0.015, 1.32 - y, 0.015); b.moved(x, y, 0, 0, () => { b.wear(paint([0.36, 0.235, 0.11], 0.9)).lathe(0, 0, [[0.001, 0], [0.16, 0.02], [0.21, 0.18], [0.18, 0.18], [0.14, 0.05]], 12); for (let k = 0; k < (b.fine ? 7 : 3); k++) { const a = k * 0.9, q = k ? 0.10 : 0; b.wear(paint(k % 2 ? [0.70, 0.60, 0.46] : [0.60, 0.40, 0.25], 0.6)).lathe(Math.sin(a) * q, Math.cos(a) * q, [[0.001, 0.08], [0.045, 0.12], [0.05, 0.16], [0.03, 0.22], [0.001, 0.24]], 8); } }); }
}

// ------------------------------------------------------------------------------------------------
// The crater
// ------------------------------------------------------------------------------------------------

/** A bowl of embers on a clump of columns. */
export function emberBowl(b: TownBuilder): void {
  for (let i = 0; i < 7; i++) { const a = (i / 6) * TAU, q = i === 6 ? 0 : 0.30; column(b, Math.sin(a) * q, Math.cos(a) * q, 0.165, -0.2, i === 6 ? 0.95 : 0.52 + 0.12 * (i % 3), 0.85 + 0.3 * b.rnd(), 0.52); }
  b.wear(IRON).lathe(0, 0, [[0.10, 0.92], [0.26, 0.98], [0.44, 1.14], [0.50, 1.32], [0.45, 1.32], [0.38, 1.18], [0.001, 1.12]], 18);
  coals(b, 0.36, 1.20, 22, 1.1);
  b.lights.push(b.world(V(0, 1.7, 0)));
}
/** A low table of one slab, a copper kettle, three cups and two cushions. */
export function teaTable(b: TownBuilder, w: number, d: number): void {
  b.wear({ layer: CLIFF, metres: 2.4, tint: [0.44, 0.37, 0.34], weather: 0.05 }).box(0, 0.50, 0, w, 0.13, d);
  for (const s of [-1, 1]) for (const q of [-1, 1]) column(b, s * (w / 2 - 0.32), q * (d / 2 - 0.30), 0.19, -0.1, 0.44, 1, 0.3);
  b.wear(paint([0.34, 0.055, 0.030], 0.9)).box(0, 0.571, 0, w * 0.46, 0.012, d + 0.02);
  b.moved(0, 0.58, 0, 0.7, () => {
    b.wear(COPPER).lathe(0, 0, [[0.001, 0], [0.14, 0.01], [0.19, 0.09], [0.17, 0.19], [0.10, 0.25], [0.10, 0.27], [0.05, 0.30], [0.02, 0.31], [0.03, 0.34], [0.001, 0.36]], 18);
    pipe2(b, [V(0.15, 0.09, 0), V(0.24, 0.13, 0), V(0.28, 0.22, 0)], 0.026);
    const m = 8; for (let i = 0; i < m; i++) { const p = (t: number): THREE.Vector3 => V(0, 0.18 + Math.sin(t) * 0.26, Math.cos(t) * 0.15); b.wear(IRON).pole(p((i / m) * Math.PI), p(((i + 1) / m) * Math.PI), 0.010, 0.010, 5); }
  });
  for (const [x, z, k] of [[-0.62, 0.30, 0], [0.62, -0.25, 1], [0.44, 0.36, 2]] as const) b.moved(x, 0.57, z, 0, () => { b.wear(paint(([[0.05, 0.16, 0.18], [0.46, 0.18, 0.05], [0.55, 0.50, 0.42]] as Tone[])[k], 0.5)).lathe(0, 0, [[0.03, 0], [0.055, 0.03], [0.062, 0.09], [0.052, 0.09], [0.045, 0.05]], 12); b.wear(paint([0.10, 0.035, 0.012], 0.55)).lathe(0, 0, [[0.052, 0.075], [0.001, 0.075]], 12); });
  for (const s of [-1, 1]) b.moved(s * 0.55, 0, d / 2 + 0.02, 0, () => { b.wear(paint(s > 0 ? [0.36, 0.05, 0.03] : [0.42, 0.21, 0.05], 0.95)).lathe(0, 0, [[0.001, 0.01], [0.24, 0.02], [0.28, 0.08], [0.22, 0.14], [0.001, 0.15]], 14); });
}
const pipe2 = (b: TownBuilder, line: THREE.Vector3[], r: number): void => { b.wear(COPPER); for (let i = 1; i < line.length; i++) b.pole(line[i - 1], line[i], r * (1.15 - 0.25 * i), r * (0.95 - 0.2 * i), 8); };
/** Two rows of columns with a slab of black glass laid across: the way into the cleft. Opening `half` to each side. */
export function craterGate(b: TownBuilder, half: number, h: number): void {
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const a = (i / 6) * TAU, q = i === 6 ? 0 : 0.80; column(b, s * (half + 0.95) + Math.sin(a) * q, Math.cos(a) * q, 0.44, -0.3, i === 6 ? h + 0.35 : h * (0.45 + 0.14 * ((i * 5) % 4)), 0.85 + 0.3 * b.rnd(), 0.52, 0); }
  b.wear({ layer: CLIFF, metres: 4.4, tint: [0.44, 0.36, 0.33], weather: 0.3 }).box(0, h + 0.62, 0, half * 2 + 3.4, 0.62, 1.15);
  if (b.fine) b.wear(basalt(1.2)).box(0, h + 0.98, 0, half * 2 + 2.4, 0.18, 0.9);
  // the sign of the mountain in copper
  b.wear({ ...COPPER, tint: [0.66, 0.30, 0.12] });
  for (const [x0, y0, x1, y1] of [[-0.85, -0.22, -0.24, 0.20], [-0.24, 0.20, -0.10, 0.12], [-0.10, 0.12, 0.10, 0.12], [0.10, 0.12, 0.24, 0.20], [0.24, 0.20, 0.85, -0.22]]) b.pole(V(x0, h + 0.62 + y0, 0.60), V(x1, h + 0.62 + y1, 0.60), 0.045, 0.045, 7);
  b.wear({ layer: EMBER, tint: [0.80, 0.16, 0.015], weather: 0 }).pole(V(0, h + 0.70, 0.60), V(0.05, h + 0.52, 0.61), 0.035, 0.035, 6).pole(V(0.05, h + 0.52, 0.61), V(-0.02, h + 0.42, 0.61), 0.035, 0.02, 6);
  for (const s of [-1, 1]) lantern(b, s * (half + 0.2), h - 0.5, 0.62, 0.3);
}

// ------------------------------------------------------------------------------------------------
// The lava tube
// ------------------------------------------------------------------------------------------------

/** The mouth of the old lava tube, looking to +z: a hole in black rock, lanterns, and Bruna's things beside it. */
export function tubeMouth(b: TownBuilder, w = 3.9, h = 3.7, deep = 6): void {
  const r = w / 2, y0 = h - r;
  // rings of rock, each a little smaller than the one before it
  const n = b.fine ? 15 : 8, rings = b.fine ? 7 : 3, ph = b.rnd() * 9;
  const rows = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: rings + 1 }, (_v, j) => { const t = i / n, z = -deep * (j / rings) ** 1.2, q = r * (1.08 - 0.16 * (j / rings)) + 0.13 * Math.sin(i * 2.3 + j * 1.9 + ph), a = (t - 0.5) * (Math.PI + 1.05); const x = Math.sin(a) * q, y = Math.max(-0.1, y0 + Math.cos(a) * q); return V(x, y, z); }));
  b.wear({ layer: CLIFF, metres: 3.6, tint: [0.20, 0.155, 0.14], weather: 0 }).skin(rows, 0.5, 0.8);
  b.moved(0, 0, -deep + 0.05, 0, () => archFace(b, w * 1.05, h, 0, DARK));
  archStones(b, w * 1.02, h + 0.02, 0.62, 0.7, (k) => ({ layer: CLIFF, metres: 3.0, tint: [0.44 * k, 0.37 * k, 0.345 * k], weather: 0.35 }));
  for (const s of [-1, 1]) { lantern(b, s * (r + 0.75), 2.35, 0.36, 0.42); b.moved(s * (r + 0.95), -0.05, 0.35, s, () => lump(b, 0.62, 1.0)); }
  // coils of rope, a crate, a staff leaning on the rock
  b.moved(-r - 1.55, 0, 0.95, 0.3, () => { b.wear(deal(b, 0.75)).box(0, 0.26, 0, 0.70, 0.52, 0.52); b.wear(paint([0.46, 0.33, 0.18], 0.95)); for (let i = 0; i < 3; i++) b.lathe(0.02, 0, [[0.16, 0.53 + i * 0.05], [0.21, 0.55 + i * 0.05], [0.16, 0.58 + i * 0.05], [0.12, 0.55 + i * 0.05]], 14); });
}
/** Black rock heaped up round the mouth of the tube, as wide as `w` and as deep as `d` (towards -z). */
export function mound(b: TownBuilder, w: number, d: number, h: number, gap: number, tint: Tone, moss: number): void {
  const nx = b.fine ? 34 : 13, nz = b.fine ? 18 : 7, ph = b.rnd() * 9;
  const rows = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: nz + 1 }, (_v, j) => {
    const u = i / nx - 0.5, v = j / nz, x = u * w, k = Math.max(0, 1 - Math.abs(u * 2) ** 2.3) * Math.sqrt(Math.max(0, 1 - Math.max(0, v - 0.2) ** 2 * 1.6));
    const bump = 0.4 * Math.sin(x * 1.5 + ph) + 0.35 * Math.sin(v * 9 + x * 0.8 + ph * 2) + 0.2 * Math.sin(x * 3.4 + v * 14);
    return V(x + 0.4 * Math.sin(v * 7 + ph), Math.max(-0.3, h * k + bump * k * 0.8 - 0.2), -v * d + (j === 0 ? 0 : 0.35 * Math.sin(x * 1.7 + ph)));
  }));
  b.wear({ layer: CLIFF, metres: 5.5, tint, weather: moss });
  b.skin([...rows].reverse(), 1, 1);
  for (const s of [-1, 1]) { const list = rows.map((r) => r[0]).filter((p) => p.x * s > gap - 0.6), base = list.map((p) => V(p.x, -0.3, p.z + 0.25)), strip = list.map((p, i) => [base[i], base[i].clone().lerp(p, 0.5).add(V(0, 0, 0.25)), p]); b.skin(strip, 1, 1); }
  for (let i = 0; i < (b.fine ? 14 : 5); i++) { const s = i % 2 ? 1 : -1, x = s * (gap + 0.4 + b.rnd() * (w / 2 - gap - 0.4)); b.moved(x, -0.1, 0.35 + b.rnd() * 1.0, b.rnd() * 6, () => lump(b, 0.35 + b.rnd() * 0.65, 0.8)); }
}

// ------------------------------------------------------------------------------------------------
// What grows
// ------------------------------------------------------------------------------------------------

/** A small crooked birch with leaves like embers, for looks without grown trees. */
export function emberTree(b: TownBuilder, high: number): void {
  const r = b.rnd, w = high * 0.024 + 0.06, lean = (r() - 0.5) * 1.2, hue = r();
  b.wear({ layer: PLAIN, tint: [0.40, 0.36, 0.32], rough: 0.95, weather: 0 });
  for (let i = 0; i < 4; i++) { const p = (t: number): THREE.Vector3 => V(lean * t * t, -0.3 + high * 0.72 * t, 0.3 * Math.sin(t * 3)); b.pole(p(i / 4), p((i + 1) / 4), w * (1.4 - 0.22 * i), w * (1.18 - 0.22 * i), 8, false); }
  const c: Tone = hue < 0.45 ? [0.60, 0.20, 0.06] : hue < 0.75 ? [0.62, 0.36, 0.08] : [0.36, 0.40, 0.11];
  for (let k = 0; k < 3; k++) { const a = r() * 6.283, q = k ? high * 0.17 : 0; leafBall(b, V(lean + Math.sin(a) * q, high * (0.72 + 0.10 * k), Math.cos(a) * q), high * (0.24 - k * 0.04), 0.68, -1, c); }
}
/** A cushion of moss, or of small red succulents, on a lump of lava. */
export function cushion(b: TownBuilder, s: number, red: boolean): void {
  lump(b, s * 0.8, 0.55);
  const c: Tone = red ? [0.34, 0.085, 0.035] : [0.14, 0.165, 0.035];
  b.wear(b.fine ? { layer: PLAIN, tint: c, rough: 1, weather: red ? 0 : 0.7 } : { layer: PLAIN, tint: red ? [0.66, 0.27, 0.14] : [0.44, 0.52, 0.16], rough: 1, weather: 0 });
  b.lathe(0, 0, [[s * 0.92, 0.0], [s * 0.86, s * 0.24], [s * 0.58, s * 0.46], [0.001, s * 0.55]], 12);
  thatch(b, s * 60, () => { const a = b.rnd() * TAU, q = Math.sqrt(b.rnd()) * 0.8, y = s * 0.55 * Math.sqrt(1 - q * q); return [V(Math.sin(a) * q * s, y - 0.02, Math.cos(a) * q * s), V(Math.sin(a) * q, 1, Math.cos(a) * q).normalize()]; }, s * 8, 0.6);
}
export { onWall, pipe };

import * as THREE from 'three';
import { REALISTIC } from '../../rendering/quality';
import { archStones, archWall, archWindow, deal, facing, oak, paint, spun } from '../clockwork/kit';
import { stem, tone, type Tone } from '../desert/structures';
import { banner, flag } from '../town/castle';
import { spire, V, type Look, type Opening, type TownBuilder } from '../town/craft';
import { awning, counter, house, produce } from '../town/houses';
import { healerSign, table } from '../town/props';
import { CASTLE, CLIFF, FLAME, GLASS, OAK, PLAIN, PLASTER, SLATE } from '../town/surfaces';

/** What was built on the rocks of Loftwhistle: white walls, blue roofs, marble bridges, and what the goats left of it. */

const TAU = Math.PI * 2;
/** Computers lay the tint over photographs of stone, the simple picture over plain tones. */
export const white = (k = 1, weather = REALISTIC ? 0.05 : 0.10): Look => ({ layer: CASTLE, metres: 2.6, tint: REALISTIC ? [3.45 * k, 3.80 * k, Math.max(3.05, 4.92 * k)] : [1.66 * k, 1.70 * k, 1.90 * k], weather });
export const dressed = (k = 1, weather = REALISTIC ? 0.05 : 0.14): Look => ({ layer: CLIFF, metres: 2.6, tint: REALISTIC ? [1.56 * k, 1.54 * k, 1.52 * k] : [1.50 * k, 1.46 * k, 1.36 * k], weather });
export const marble = (k = 1): Look => ({ layer: PLAIN, tint: [0.66 * k, 0.65 * k, 0.62 * k], rough: 0.52, weather: 0 });
export const GOLD: Look = { layer: PLAIN, tint: [0.78, 0.48, 0.13], rough: 0.30, weather: 0 };
export const ICE: Look = { layer: PLAIN, tint: [0.50, 0.70, 0.82], rough: 0.09, weather: 0 };
const FROST: Look = { layer: PLAIN, tint: [0.74, 0.80, 0.85], rough: 0.85, weather: 0 };
const IRON: Look = { layer: PLAIN, tint: [0.075, 0.078, 0.086], rough: 0.46, weather: 0 };
const DARK: Look = { layer: PLAIN, tint: [0.010, 0.012, 0.018], rough: 1, weather: 0 };
export const BLUE: Tone = [0.040, 0.115, 0.36];
export const ROOF = { kind: 'slate' as const, tint: [0.34, 0.60, 1.12] as Tone };
export const WINDS: readonly Tone[] = [[0.040, 0.115, 0.36], [0.46, 0.045, 0.060], [0.60, 0.37, 0.055], [0.060, 0.30, 0.245]];

const round = (b: TownBuilder, r: number, n: number, fn: (a: number, i: number) => void): void => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; b.within(new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, 0, r)), () => fn(a, i)); } };
const ball = (b: TownBuilder, x: number, y: number, z: number, r: number, sides = 12, flat = 1): void => { b.moved(x, 0, z, 0, () => { const n = b.fine ? 7 : 4; b.lathe(0, 0, Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [Math.max(0.001, Math.sin(a) * r), y - Math.cos(a) * r * flat] as [number, number]; }), sides); }); };
/** A ball at the end of a gold pin. */
const finial = (b: TownBuilder, x: number, y: number, z: number, s: number): void => { b.moved(x, y, z, 0, () => { b.wear(GOLD).lathe(0, 0, [[0.10 * s, 0], [0.05 * s, 0.10 * s], [0.04 * s, 0.24 * s], [0.15 * s, 0.34 * s], [0.18 * s, 0.46 * s], [0.13 * s, 0.58 * s], [0.03 * s, 0.68 * s], [0.02 * s, 0.95 * s], [0.001, 1.15 * s]], 10); }); };

// ------------------------------------------------------------------------------------------------
// Walls and towers
// ------------------------------------------------------------------------------------------------

/** Merlons with coping along a wall `long` metres long, on its outer edge (+z). Its top is at y = 0. */
function merlons(b: TownBuilder, long: number, z = 0): void {
  b.wear(white()).masonry(-long / 2, long / 2, -0.02, 0.5, z - 0.32, z, 0, false);
  const n = Math.max(2, Math.round(long / 1.15)), w = (long / n) * 0.58;
  b.wear(dressed(0.95)).box(0, 0.53, z - 0.16, long, 0.07, 0.42);
  for (let i = 0; i < n; i++) {
    const c = ((i + 0.5) / n - 0.5) * long;
    b.wear(white(0.94 + b.rnd() * 0.12)).masonry(c - w / 2, c + w / 2, 0.55, 1.12, z - 0.32, z, 0, false);
    b.wear(dressed(0.94 + b.rnd() * 0.12)).box(c, 1.16, z - 0.16, w + 0.10, 0.10, 0.44);
  }
  if (!b.fine) return;
  const m = Math.round(long / 0.62);
  for (let i = 0; i <= m; i++) { b.wear(dressed(0.92)); const x = ((i / m) - 0.5) * long; b.box(x, -0.14, z - 0.10, 0.2, 0.26, 0.40).box(x, -0.34, z - 0.18, 0.2, 0.16, 0.26); }
}

/** A piece of the town's wall along x, `long` metres, its outer side to +z, with a walk on top. */
export function cityWall(b: TownBuilder, long: number, h = 4.2, foot = 3): void {
  b.wear(white()).masonry(-long / 2, long / 2, -foot, h, -0.55, 0.55, 0.02, true);
  b.wear(dressed(0.95)).box(0, h * 0.62, 0, long, 0.16, 1.22).box(0, 0.12, -0.02, long, 0.30, 1.30);
  b.moved(0, h, 0.62, 0, () => merlons(b, long));
  const n = Math.max(1, Math.round(long / 5));
  for (let i = 0; i < n; i++) for (const s of [1, -1]) b.moved(((i + 0.5) / n - 0.5) * long, 0, 0, s > 0 ? 0 : Math.PI, () => { b.wear(DARK).box(0, h * 0.40, 0.57, 0.14, 0.95, 0.02, 'z'); if (b.fine) { b.wear(dressed()); for (const e of [-1, 1]) b.box(e * 0.17, h * 0.40, 0.58, 0.18, 1.05, 0.07, 'z'); b.box(0, h * 0.40 + 0.6, 0.58, 0.54, 0.16, 0.08, 'z'); } });
}

/** Battlements of white stone round a tower of radius r, the walk at y. */
function crown(b: TownBuilder, r: number, y: number, over: number): void {
  const R = r + over, n = Math.max(8, Math.round((R * TAU) / 1.1)), w = ((R * TAU) / n) * 0.57;
  b.wear(white()).lathe(0, 0, [[r, y - 0.6], [R, y - 0.05], [R, y + 0.5]], 32).lathe(0, 0, [[R - 0.30, y + 0.5], [R - 0.30, y]], 32, { inside: true });
  b.wear(dressed(0.96)).lathe(0, 0, [[R + 0.04, y - 0.10], [R + 0.09, y - 0.04], [R + 0.09, y + 0.05], [R, y + 0.10]], 32).lathe(0, 0, [[R, y + 0.5], [R - 0.30, y + 0.5]], 32);
  round(b, 0, n, () => { b.wear(white(0.94 + b.rnd() * 0.12)).masonry(-w / 2, w / 2, y + 0.5, y + 1.08, R - 0.30, R, 0, false); b.wear(dressed(0.94 + b.rnd() * 0.12)).box(0, y + 1.12, R - 0.15, w + 0.09, 0.10, 0.40); });
  if (b.fine) round(b, 0, Math.round((R * TAU) / 0.6), () => { b.wear(dressed(0.92)).box(0, y - 0.18, r + over * 0.42, 0.18, 0.28, over).box(0, y - 0.42, r + over * 0.18, 0.18, 0.18, over * 0.6); });
}

export interface Tower { /** Radius and height of the shaft, height of the roof over it. */ r: number; h: number; roof: number; foot?: number; /** Tall windows: how high, and at what angles. */ windows?: readonly (readonly [number, number])[]; balcony?: number; flag?: Tone; banners?: readonly [number, number, number][] }
/** A white tower with battlements and a pointed blue roof that stands on a drum of its own, so it looks light. */
export function whiteTower(b: TownBuilder, o: Tower): void {
  const { r, h, roof, foot = 4 } = o, over = 0.28 + r * 0.05, top = h + 0.55 + r * 0.55;
  b.wear(white()).lathe(0, 0, [[r + 0.5, -foot], [r + 0.34, 0.2], [r + 0.10, 1.6], [r, 2.6], [r * 0.97, h]], 34);
  b.wear(dressed()).lathe(0, 0, [[r + 0.33, 0.2], [r + 0.42, 0.24], [r + 0.42, 0.46], [r + 0.26, 0.56]], 34);
  for (const y of [h * 0.34, h * 0.68]) if (h > 7) b.lathe(0, 0, [[r * 0.98, y - 0.12], [r + 0.10, y - 0.06], [r + 0.10, y + 0.07], [r * 0.98, y + 0.12]], 34);
  crown(b, r * 0.97, h, over);
  // the drum under the roof, with a ring of small windows
  const q = r * 0.86;
  b.wear(white(1.02)).lathe(0, 0, [[q, h], [q, top]], 30);
  b.wear(dressed(0.8)).lathe(0, 0, [[r + over - 0.3, h + 0.03], [q, h + 0.05]], 30);
  spire(b, 0, 0, top - 0.05, top + roof, q + 0.42 + r * 0.05, 16, ROOF.kind, ROOF.tint, 0.18, 0.18);
  finial(b, 0, top + roof - 0.05, 0, 0.7 + r * 0.14);
  if (b.fine) for (let i = 0; i < 12; i++) { const t = (i % 2) * 0.10 + 0.16, a = (i / 12) * TAU, y = top + roof * t, s = (q + 0.42) * (1 - t) * 0.95; if (i % 4 === 1) b.within(new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, y, s)), () => { b.wear(white()).box(0, 0.25, -0.12, 0.46, 0.62, 0.5); b.wear({ layer: GLASS, metres: 2, tint: [0.9, 0.9, 0.9], weather: 0 }).box(0, 0.26, 0.135, 0.24, 0.36, 0.01, 'z'); b.wear({ layer: PLAIN, tint: [0.06, 0.14, 0.34], rough: 0.7, weather: 0 }); for (const e of [-1, 1]) spun(b, e * 0.14, 0.66, -0.05, -e * 0.85, () => { b.box(0, 0, 0, 0.44, 0.05, 0.72); }); }); }
  for (const [y, a] of o.windows ?? []) b.within(new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, 0, r * (y > 2 ? 0.985 : 1.05) - 0.02)), () => archWindow(b, 0, y, Math.min(1.1, r * 0.34 + 0.16), Math.min(2.5, r * 0.72 + 0.4), b.fine));
  if (o.balcony) round(b, 0, 1, () => {
    const y = o.balcony!, R = r + 1.0;
    b.wear(dressed()).lathe(0, 0, [[r * 0.98, y - 0.8], [R - 0.1, y - 0.14], [R, y - 0.10], [R, y], [r * 0.95, y]], 32);
    round(b, 0, Math.round((R * TAU) / 0.36), () => { b.wear(marble()).lathe(0, R - 0.12, [[0.06, y], [0.035, y + 0.14], [0.07, y + 0.32], [0.035, y + 0.52], [0.06, y + 0.68]], 6); });
    b.wear(marble(1.04)).lathe(0, 0, [[R - 0.22, y + 0.68], [R - 0.01, y + 0.68], [R - 0.01, y + 0.78], [R - 0.22, y + 0.78]], 32);
  });
  for (const [y, a, w] of o.banners ?? []) b.within(new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, 0, r)), () => banner(b, 0, y, w, w * 3.4, BLUE, 0.16));
  if (o.flag) flag(b, 0, top + roof + 0.5, 0, 2.1 + r * 0.2, o.flag, 1.7 + r * 0.25, 0.8 + r * 0.1);
}

/** The inside of an arch `deep` metres long, from z = 0 back to -deep. */
function vault(b: TownBuilder, w: number, h: number, deep: number, look: Look): void {
  const r = w / 2, y0 = h - r, n = b.fine ? 14 : 7;
  b.wear(look).quad(V(-r, 0, 0), V(-r, 0, -deep), V(-r, y0, -deep), V(-r, y0, 0)); b.quad(V(r, 0, -deep), V(r, 0, 0), V(r, y0, 0), V(r, y0, -deep));
  for (let i = 0; i < n; i++) { const a = Math.PI - (i / n) * Math.PI, c = Math.PI - ((i + 1) / n) * Math.PI; b.quad(V(Math.cos(a) * r, y0 + Math.sin(a) * r, 0), V(Math.cos(a) * r, y0 + Math.sin(a) * r, -deep), V(Math.cos(c) * r, y0 + Math.sin(c) * r, -deep), V(Math.cos(c) * r, y0 + Math.sin(c) * r, 0), 0, i * 0.4); }
}
/** A portcullis pulled up into its arch. */
function portcullis(b: TownBuilder, w: number, h: number, low: number, z: number): void {
  const r = w / 2, n = b.fine ? 11 : 5;
  b.wear(IRON);
  for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * w * 0.96, top = h - r + Math.sqrt(Math.max(0, r * r - x * x)); if (top - low > 0.1) { b.box(x, (low + top) / 2, z, 0.07, top - low, 0.07); b.pole(V(x, low, z), V(x, low - 0.24, z), 0.05, 0.004, 5, false); } }
  for (const y of [low + 0.15, low + 0.6]) { const q = Math.sqrt(Math.max(0, r * r - Math.max(0, y - h + r) ** 2)); b.box(0, y, z, q * 2, 0.07, 0.05); }
}

/** The north gate of the town, between its two round towers; both sides look alike. The towers are raised apart. */
export function townGate(b: TownBuilder, half: number, w: number, h: number): void {
  const deep = 2.4, top = h + 1.5;
  for (const s of [1, -1]) b.moved(0, 0, (s * deep) / 2, s > 0 ? 0 : Math.PI, () => {
    archWall(b, -half, half, top, w, h, white());
    archStones(b, w, h, 0.42, 0.2, dressed);
    b.wear(dressed()).box(0, h + 0.62, 0.06, half * 2, 0.16, 0.14);
    b.moved(0, top, 0.16, 0, () => merlons(b, half * 2));
    // the arms of the castle: a gold feather on blue
    b.moved(0, h + 0.18, 0.12, 0, () => arms(b, 0.62));
  });
  b.moved(0, 0, deep / 2, 0, () => vault(b, w, h, deep, white(0.9)));
  b.wear(dressed(0.8)).quad(V(-half, top, deep / 2), V(half, top, deep / 2), V(half, top, -deep / 2), V(-half, top, -deep / 2));
  portcullis(b, w, h, h - 1.35, 0);
}

/** A shield with a feather on it, on a wall that looks to +z. `s` is half its height. */
export function arms(b: TownBuilder, s: number): void {
  const line = (k: number): [number, number][] => [[-0.78, 0.95], [0, 1.02], [0.78, 0.95], [0.80, 0.1], [0.62, -0.42], [0, -1.05], [-0.62, -0.42], [-0.80, 0.1]].map(([x, y]) => [x * s * k, y * s * k]);
  const plate = (k: number, z0: number, z1: number, look: Look): void => {
    const p = line(k), n = V(0, 0, 1);
    b.wear(look);
    for (let i = 0; i < p.length; i++) { const [ax, ay] = p[(i + 1) % p.length], [cx, cy] = p[i]; b.vertex(V(0, 0, z1), n, 0, 0); b.vertex(V(ax, ay, z1), n, 0, 0); b.vertex(V(cx, cy, z1), n, 0, 0); b.quad(V(ax, ay, z0), V(cx, cy, z0), V(cx, cy, z1), V(ax, ay, z1)); }
  };
  // the points of `line` run clockwise: seen from +z the triangles above look towards the eye
  plate(1.12, -0.05, 0.05, GOLD);
  plate(1, 0, 0.09, paint([0.045, 0.13, 0.40], 0.4));
  spun(b, 0, 0, 0.10, -0.5, () => plume(b, s * 1.5, GOLD));
}
/** One feather lying in the x-y plane, `long` metres, its quill at the bottom. */
function plume(b: TownBuilder, long: number, look: Look): void {
  const n = b.fine ? 12 : 4;
  b.wear(look).pole(V(0, -long / 2, 0), V(0, long / 2, 0), long * 0.018, long * 0.006, 5, false);
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const t = i / n, u = (i + 0.86) / n, w = (k: number): number => long * 0.17 * Math.sin(Math.PI * Math.min(1, 0.12 + k * 0.88)) ** 0.7, y = (k: number): number => -long * 0.30 + long * 0.80 * k;
    const A = V(0, y(t), 0.004), B = V(s * w(t), y(t) + long * 0.10, 0.012), C = V(s * w(u), y(u) + long * 0.10, 0.012), D = V(0, y(u), 0.004);
    if (s > 0) b.quad(A, B, C, D); else b.quad(B, A, D, C);
  }
}

// ------------------------------------------------------------------------------------------------
// Feathergate
// ------------------------------------------------------------------------------------------------

export function castleHouse(b: TownBuilder, w: number, d: number, kind: 'healer' | 'shop' | 'bakery' | 'armoury', colour: number): void {
  const c = tone(colour), win = (x: number, y = 0.85, ww = 0.85, hh = 1.15): Opening => ({ x, y, w: ww, h: hh, kind: 'window', shutters: true });
  const f = d / 2 - 0.42, half = w / 2 - 0.46;
  house(b, {
    half, front: f, back: -d / 2 + 0.3, foot: 0.62, storeys: [2.75, 2.45], jetty: 0.32, ridge: 9.4, over: 0.5, roof: ROOF,
    trim: [c[0] * 0.55, c[1] * 0.55, c[2] * 0.55], door: c, wash: [1.12, 1.12, 1.14],
    frontHoles: [[{ x: 0, y: 0.4, w: 1.15, h: 2.15, kind: 'door' }, win(-2.5), win(2.5)], [win(-2.3, 0.8), { ...win(0, 0.75, 1.1, 1.25), flowers: true }, win(2.3, 0.8)]],
    sideHoles: [[win(-1.7), win(1.5)], [win(-1.7, 0.8), win(1.5, 0.8)]],
    attic: { x: 0, y: 0.55, w: 0.8, h: 0.95, kind: 'window' }, chimney: { x: half * 0.45, z: -1.2 }, lamp: 1.15, ivy: kind === 'healer' || kind === 'armoury' ? 'right' : undefined,
  });
  b.moved(0, 0, f + 0.32, 0, () => {
    if (kind === 'healer') b.moved(-2.6, 0, 1.0, 0, () => { healerSign(b, 2.3, 0.44); facing(b, 0, 2.3, 0.06, () => { b.wear(paint([0.70, 0.68, 0.64])).lathe(0, 0, [[0.36, 0.01], [0.001, 0.01]], 20); }); b.wear(paint([0.05, 0.36, 0.24])).box(0, 2.3, 0.085, 0.14, 0.46, 0.02).box(0, 2.3, 0.087, 0.46, 0.14, 0.02); });
    if (kind === 'shop') { awning(b, -3.6, -1.2, -0.3, 2.75, 0.95, 2.35, c); counter(b, -2.4, 0.25, 2.1, [1.0, 0.8, 0.62]); produce(b, -2.8, 0.35, 1.02, 0.12, [0.50, 0.05, 0.03]); produce(b, -1.95, 0.35, 1.02, 0.12, [0.62, 0.34, 0.03]); banner(b, 2.45, 5.2, 0.7, 1.7, c, 0.32); }
    if (kind === 'bakery') { awning(b, 1.2, 3.6, -0.3, 2.75, 0.95, 2.35, c); counter(b, 2.4, 0.25, 2.1, [1.0, 0.8, 0.62]); for (let i = 0; i < 5; i++) b.moved(1.7 + i * 0.35, 1.02, 0.25, 0.3 * i, () => loaf(b, 0.17)); }
    if (kind === 'armoury') { shield(b, -2.5, 3.35, 0.36, 0.42, WINDS[0]); shield(b, 2.5, 3.35, 0.36, 0.42, WINDS[1]); weaponRack(b, 2.4, 0.35); }
  });
}
function shield(b: TownBuilder, x: number, y: number, z: number, r: number, colour: Tone): void {
  facing(b, x, y, z, () => { b.wear(GOLD).lathe(0, 0, [[r * 1.08, -0.03], [r * 1.08, 0.03], [r * 0.95, 0.06]], 20); b.wear(paint(colour, 0.4)).lathe(0, 0, [[r * 0.98, 0.035], [r * 0.3, 0.10], [0.001, 0.12]], 20); b.wear(GOLD).lathe(0, 0, [[r * 0.24, 0.10], [r * 0.2, 0.16], [0.001, 0.19]], 12); });
}
/** Lances and wooden swords in a rack, for practice. */
function weaponRack(b: TownBuilder, x: number, z: number): void {
  b.moved(x, 0, z, 0, () => {
    for (const s of [-1, 1]) b.wear(oak(b)).box(s * 0.75, 0.55, 0, 0.10, 1.1, 0.10);
    for (const y of [0.35, 1.0]) b.wear(oak(b)).box(0, y, 0, 1.6, 0.08, 0.10);
    for (let i = 0; i < 4; i++) { const px = -0.54 + i * 0.36; b.wear(paint(WINDS[i], 0.5)).pole(V(px, 0.05, 0.12), V(px + 0.05, 2.3 + (i % 2) * 0.3, 0.02), 0.035, 0.025, 7); b.wear(GOLD).pole(V(px + 0.05, 2.3 + (i % 2) * 0.3, 0.02), V(px + 0.055, 2.55 + (i % 2) * 0.3, 0.01), 0.045, 0.004, 7); }
  });
}
export function loaf(b: TownBuilder, s: number): void {
  const n = b.fine ? 9 : 5;
  b.wear(paint([0.46, 0.235, 0.075], 0.75)).skin(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_v, j) => { const u = (i / n) * Math.PI, v = (j / n) * Math.PI; return V(-Math.cos(u) * s * 1.7, Math.sin(u) ** 0.6 * Math.sin(v) * s * 0.95, Math.sin(u) ** 0.6 * Math.cos(v) * s); })));
  if (b.fine) { b.wear(paint([0.68, 0.48, 0.24], 0.8)); for (const x of [-0.7, 0, 0.7]) b.box(x * s, s * 0.88 - Math.abs(x) * s * 0.12, 0, s * 0.12, s * 0.12, s * 0.9); }
}

/** The fountain with the king who went out for bread: marble, eight sides, water, and he with a loaf under his arm. */
export function kingFountain(b: TownBuilder, r: number): void {
  b.wear(dressed()).lathe(0, 0, [[r + 0.32, -0.1], [r + 0.32, 0.14], [r + 0.02, 0.15]], 8, { smooth: false });
  b.wear(marble()).lathe(0, 0, [[r, 0.10], [r - 0.04, 0.20], [r - 0.10, 0.52], [r + 0.04, 0.60], [r + 0.05, 0.70], [r - 0.28, 0.70], [r - 0.32, 0.62]], 8, { smooth: false });
  b.wear(marble(0.8)).lathe(0, 0, [[r - 0.30, 0.15], [r - 0.30, 0.64]], 8, { inside: true, smooth: false });
  b.wear(paint([0.070, 0.225, 0.270], 0.05)).lathe(0, 0, [[r - 0.28, 0.52], [0.001, 0.52]], b.fine ? 32 : 16);
  if (b.fine) round(b, r - 0.06, 8, (_a, i) => { b.wear(GOLD); b.moved(0, 0.36, -0.10, 0, () => { spun(b, 0, 0, 0.02, 0.4 * (i % 2 ? 1 : -1), () => plume(b, 0.42, GOLD)); }); });
  b.wear(marble()).lathe(0, 0, [[0.95, 0.30], [0.95, 0.72], [0.80, 0.80], [0.62, 0.90], [0.56, 1.45], [0.72, 1.58], [0.78, 1.66], [0.78, 1.74], [0.001, 1.74]], 8, { smooth: false });
  // four goats' heads that pour water
  round(b, 0.60, 4, () => { b.wear(marble(0.95)); ball(b, 0, 1.25, 0.06, 0.13, 10); b.pole(V(0, 1.22, 0.12), V(0, 1.15, 0.32), 0.075, 0.05, 8); for (const s of [-1, 1]) b.wear(GOLD).pole(V(s * 0.06, 1.34, 0.04), V(s * 0.12, 1.48, -0.06), 0.028, 0.008, 6); b.wear(paint([0.42, 0.62, 0.68], 0.08)).pole(V(0, 1.14, 0.33), V(0, 0.95, 0.48), 0.035, 0.03, 6, false).pole(V(0, 0.95, 0.48), V(0, 0.52, 0.56), 0.03, 0.045, 6, false); });
  b.moved(0, 1.74, 0, 0, () => king(b, 1.0));
}
/** The king: a cloak, a beard, a crown, a loaf, and one foot already on the way. */
function king(b: TownBuilder, s: number): void {
  const m = marble(1.02), at = (x: number, y: number, z: number): THREE.Vector3 => V(x * s, y * s, z * s);
  b.wear(m).lathe(0, 0, [[0.42 * s, 0], [0.38 * s, 0.10 * s], [0.30 * s, 0.7 * s], [0.27 * s, 1.0 * s], [0.31 * s, 1.35 * s], [0.24 * s, 1.52 * s], [0.10 * s, 1.60 * s]], 16);
  b.wear(marble(0.94)).skin(Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (0.62 + (i / 8) * 0.76); return [0, 0.35, 0.8, 1.2, 1.5].map((y, j) => at(Math.sin(a) * [0.58, 0.50, 0.42, 0.36, 0.28][j], y, Math.cos(a) * [0.62, 0.50, 0.40, 0.33, 0.24][j])); }));
  b.wear(m).pole(at(0.14, 0.45, 0.10), at(0.17, 0.10, 0.42), 0.12 * s, 0.10 * s, 9).pole(at(0.17, 0.06, 0.36), at(0.17, 0.06, 0.62), 0.09 * s, 0.07 * s, 9);
  ball(b, 0, 1.78 * s, 0.02 * s, 0.19 * s, 14); b.lathe(0, 0.10 * s, [[0.001, 1.38 * s], [0.13 * s, 1.55 * s], [0.17 * s, 1.72 * s]], 12);
  b.wear(marble(0.9)).pole(at(0, 1.80, 0.18), at(0, 1.74, 0.27), 0.03 * s, 0.045 * s, 7);
  b.wear(GOLD).lathe(0, 0.0, [[0.185 * s, 1.88 * s], [0.20 * s, 2.02 * s], [0.17 * s, 2.02 * s]], 16); round(b, 0.19 * s, 7, () => { b.pole(V(0, 2.0 * s, 0), V(0, 2.14 * s, 0.03 * s), 0.035 * s, 0.006 * s, 6); });
  b.wear(m).pole(at(0.28, 1.42, 0), at(0.42, 1.12, 0.12), 0.09 * s, 0.075 * s, 8).pole(at(0.42, 1.12, 0.12), at(0.22, 1.02, 0.32), 0.07 * s, 0.055 * s, 8);
  b.moved(0.30 * s, 1.02 * s, 0.22 * s, 1.0, () => loaf(b, 0.15 * s));
  b.wear(m).pole(at(-0.28, 1.42, 0), at(-0.50, 1.22, 0.10), 0.09 * s, 0.075 * s, 8).pole(at(-0.50, 1.22, 0.10), at(-0.62, 1.55, 0.26), 0.065 * s, 0.05 * s, 8); ball(b, -0.63 * s, 1.60 * s, 0.28 * s, 0.065 * s, 8);
}

/** Hats the wind has brought, on a rack of three rails. Front to +z. */
export function hatRack(b: TownBuilder, w: number): void {
  for (const s of [-1, 1]) { b.wear(oak(b)).box(s * (w / 2 - 0.08), 0.95, 0, 0.11, 1.9, 0.11).box(s * (w / 2 - 0.08), 0.04, 0, 0.13, 0.08, 0.85); finial(b, s * (w / 2 - 0.08), 1.9, 0, 0.16); }
  for (const y of [0.62, 1.15, 1.68]) b.wear(oak(b, 1.05)).box(0, y, 0, w - 0.2, 0.07, 0.07);
  b.wear(deal(b)).box(0, 2.12, 0, w * 0.72, 0.34, 0.05); b.wear(paint([0.02, 0.05, 0.16])).box(-0.4, 2.12, 0.03, 0.9, 0.05, 0.01).box(0.55, 2.12, 0.03, 0.5, 0.05, 0.01);
  const dyes: Tone[] = [[0.42, 0.05, 0.05], [0.05, 0.14, 0.36], [0.55, 0.36, 0.06], [0.07, 0.24, 0.10], [0.06, 0.05, 0.06], [0.50, 0.40, 0.26], [0.32, 0.08, 0.28], [0.60, 0.56, 0.48]];
  let k = 0;
  for (const y of [0.62, 1.15, 1.68]) for (let i = 0; i < 5; i++, k++) {
    if (k === 7) continue; // somebody has found theirs
    const x = ((i + 0.5) / 5 - 0.5) * (w - 0.5), z = 0.10;
    b.wear(paint(dyes[k % 8], 0.85));
    b.within(new THREE.Matrix4().makeRotationX(1.15).setPosition(x, y + 0.02, z), () => {
      const kind = k % 4;
      if (kind === 0) b.lathe(0, 0, [[0.24, 0], [0.245, 0.02], [0.13, 0.04], [0.12, 0.17], [0.10, 0.20], [0.001, 0.19]], 16); // felt
      else if (kind === 1) b.lathe(0, 0, [[0.19, 0], [0.195, 0.02], [0.12, 0.03], [0.12, 0.34], [0.001, 0.34]], 16); // top hat
      else if (kind === 2) b.lathe(0, 0, [[0.14, 0], [0.145, 0.06], [0.10, 0.18], [0.02, 0.36], [0.001, 0.40]], 14); // pointed
      else b.lathe(0, 0, [[0.30, 0.0], [0.30, 0.015], [0.13, 0.03], [0.11, 0.12], [0.001, 0.15]], 18); // straw
      b.wear(paint(dyes[(k + 3) % 8], 0.7)).lathe(0, 0, [[0.127, 0.04], [0.127, 0.075]], 14);
    });
  }
}
export function breadTable(b: TownBuilder, w: number, d: number): void {
  b.moved(0, 0, 0, Math.PI / 2, () => table(b, d, w, 0.86));
  for (let i = 0; i < 7; i++) b.moved((i % 2 ? 0.28 : -0.28), 0.86 + (i > 4 ? 0.16 : 0), -d / 2 + 0.42 + (i % 5) * 0.52, 0.3 + i * 0.9, () => loaf(b, 0.15 + (i % 3) * 0.03));
  // one with a bite in it as large as a goat
  b.moved(0.1, 0.86, d / 2 - 0.35, 0.4, () => { loaf(b, 0.2); });
  b.wear(deal(b)).box(0, 0.35, -d / 2 - 0.45, 0.7, 0.6, 0.5); b.wear(paint([0.70, 0.66, 0.58], 0.95)); ball(b, 0, 0.62, -d / 2 - 0.45, 0.28, 12, 0.5);
}
/** A lantern on a slender post of marble with a gold collar. */
export function castleLamp(b: TownBuilder): void {
  b.wear(marble()).box(0, 0.14, 0, 0.46, 0.30, 0.46).lathe(0, 0, [[0.20, 0.29], [0.16, 0.36], [0.10, 0.46], [0.075, 0.6], [0.062, 2.2], [0.09, 2.26]], 12);
  b.wear(GOLD).lathe(0, 0, [[0.09, 0.60], [0.115, 0.64], [0.09, 0.70]], 12).lathe(0, 0, [[0.07, 2.24], [0.20, 2.32], [0.20, 2.36], [0.001, 2.36]], 8, { smooth: false });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.785; b.wear(GOLD).pole(V(Math.sin(a) * 0.165, 2.35, Math.cos(a) * 0.165), V(Math.sin(a) * 0.20, 2.74, Math.cos(a) * 0.20), 0.014, 0.014, 5, false); }
  b.wear({ layer: PLAIN, tint: [0.05, 0.13, 0.36], rough: 0.4, weather: 0 }).lathe(0, 0, [[0.30, 2.74], [0.22, 2.84], [0.08, 2.96], [0.001, 3.0]], 8, { smooth: false }); finial(b, 0, 2.97, 0, 0.22);
  b.wear({ layer: FLAME, tint: [1.0, 0.62, 0.28], weather: 0 }).lathe(0, 0, [[0.10, 2.37], [0.13, 2.50], [0.13, 2.62], [0.08, 2.72]], 8);
  b.lights.push(b.world(V(0, 2.55, 0)));
}
/** A bench of marble with goats' feet. */
export function bench(b: TownBuilder): void { b.wear(marble()).box(0, 0.46, 0, 1.7, 0.10, 0.46); for (const s of [-1, 1]) b.wear(marble(0.9)).box(s * 0.62, 0.21, 0, 0.16, 0.42, 0.38); }

// ------------------------------------------------------------------------------------------------
// Bridges and stairs
// ------------------------------------------------------------------------------------------------

/** A railing of turned marble along x, `long` metres, with posts at its ends. */
export function balustrade(b: TownBuilder, long: number, posts = true, frost = false): void {
  const inner = long - (posts ? 0.44 : 0), n = Math.max(2, Math.round(inner / (b.fine ? 0.30 : 0.62)));
  b.wear(marble(0.96)).box(0, 0.09, 0, long, 0.18, 0.36); b.wear(frost ? FROST : marble(1.04)).box(0, 0.88, 0, long, 0.13, 0.36);
  for (let i = 0; i < n; i++) { b.wear(marble(0.95 + b.rnd() * 0.08)); b.lathe(((i + 0.5) / n - 0.5) * inner, 0, b.fine ? [[0.085, 0.18], [0.05, 0.25], [0.095, 0.42], [0.045, 0.62], [0.045, 0.70], [0.085, 0.76], [0.085, 0.82]] : [[0.09, 0.18], [0.05, 0.82]], b.fine ? 8 : 8); }
  if (posts) for (const s of [-1, 1]) { b.wear(marble()).box(s * (long / 2 - 0.2), 0.56, 0, 0.44, 1.12, 0.46); b.wear(marble(1.04)).box(s * (long / 2 - 0.2), 1.15, 0, 0.54, 0.09, 0.56); ball(b, s * (long / 2 - 0.2), 1.38, 0, 0.19, 12); }
}

/** A bridge of white marble along z: slabs, railings, and arches whose legs go down into the clouds. */
export function marbleSpan(b: TownBuilder, w: number, d: number, bays: number, deep: number): void {
  const m = b.fine ? Math.round(d / 0.7) : 4, k = b.fine ? 4 : 1;
  for (let i = 0; i < m; i++) for (let j = 0; j < k; j++) { b.wear(dressed(0.90 + b.rnd() * 0.16)); b.box(((j + 0.5) / k - 0.5) * w, -0.07, ((i + 0.5) / m - 0.5) * d, w / k - 0.012, 0.15, d / m - 0.012, 'y'); }
  const bay = d / bays, pier = 0.85, r = (bay - pier) / 2, spring = -1.15 - r, n = b.fine ? 14 : 6, h = w / 2 + 0.22;
  for (const s of [-1, 1]) b.moved(s * h, 0, 0, (s * Math.PI) / 2, () => {
    const N = V(0, 0, 1);
    b.wear(dressed()).box(0, -0.12, 0.02, d, 0.28, 0.36);
    for (let q = 0; q < bays; q++) {
      const c = (q + 0.5) * bay - d / 2;
      b.wear(white());
      for (const e of [-1, 1]) b.panel(c + (e > 0 ? r : -bay / 2), c + (e > 0 ? bay / 2 : -r), spring, -0.2, -0.05);
      const P = (i: number): [number, number] => { const a = Math.PI * (1 - i / n); return [c + Math.cos(a) * r, spring + Math.sin(a) * r * 0.98]; };
      for (let i = 0; i < n; i++) { const [ax, ay] = P(i), [bx, by] = P(i + 1); for (const [x, y] of [[ax, ay], [bx, by], [bx, -0.2], [ax, ay], [bx, -0.2], [ax, -0.2]]) b.vertex(V(x, y, -0.05), N, x, y); }
      b.moved(c, 0, 0.02, 0, () => { const v = b.fine ? 13 : 7; for (let i = 0; i < v; i++) { const a = (i / v - 0.5) * Math.PI, e = ((i + 1) / v - 0.5) * Math.PI, pt = (g: number, o: number): THREE.Vector3 => V(Math.sin(g) * (r + o), spring + Math.cos(g) * (r + o), 0.05); b.wear(dressed(0.90 + b.rnd() * 0.2)); b.quad(pt(a, 0), pt(e, 0), pt(e, 0.36), pt(a, 0.36)); } b.wear(GOLD); if (b.fine) b.moved(0, spring + r + 0.32, 0.10, 0, () => arms(b, 0.26)); });
    }
    b.moved(0, 0, -0.18, 0, () => balustrade(b, d, true));
  });
  for (let q = 0; q < bays; q++) {
    const c = (q + 0.5) * bay - d / 2;
    b.wear(white(0.82));
    for (let i = 0; i < n; i++) { const a = Math.PI * (1 - i / n), e = Math.PI * (1 - (i + 1) / n); b.quad(V(-h, spring + Math.sin(a) * r, c - Math.cos(a) * r), V(h, spring + Math.sin(a) * r, c - Math.cos(a) * r), V(h, spring + Math.sin(e) * r, c - Math.cos(e) * r), V(-h, spring + Math.sin(e) * r, c - Math.cos(e) * r)); b.quad(V(h, spring + Math.sin(a) * r, c - Math.cos(a) * r), V(-h, spring + Math.sin(a) * r, c - Math.cos(a) * r), V(-h, spring + Math.sin(e) * r, c - Math.cos(e) * r), V(h, spring + Math.sin(e) * r, c - Math.cos(e) * r)); }
  }
  for (let q = 0; q <= bays; q++) {
    const z = q * bay - d / 2, t = pier / 2;
    b.wear(white()).masonry(-h, h, -deep, spring + 0.02, z - t, z + t, 0.10, false);
    b.wear(dressed()).box(0, spring - 0.02, z, h * 2 + 0.24, 0.20, pier + 0.24);
  }
}

/** Steps that lead down to -z into the clouds: the upper end of the Long Stair. */
export function stairHead(b: TownBuilder, w: number, down: number): void {
  const n = Math.round(down / 0.24), run = 0.42;
  for (let i = 0; i < n; i++) { b.wear(dressed(0.92 + b.rnd() * 0.14)); b.box(0, -0.12 - (i + 0.5) * 0.24 - 0.4, -(i + 0.5) * run, w, 1.05, run + 0.02, 'yz'); if (b.fine) { b.wear(marble(1.05)).box(0, -0.14 - i * 0.24 - 0.21, -(i + 0.5) * run - run / 2 + 0.05, w, 0.06, 0.10); } }
  for (const s of [-1, 1]) for (let i = 0; i < n; i += 4) { const y = -i * 0.24, z = -i * run; b.wear(marble()).masonry(s * (w / 2 + 0.2) - 0.2, s * (w / 2 + 0.2) + 0.2, y - 3.2, y + 0.72, z - run * 4, z, 0, true); b.wear(marble(1.05)).box(s * (w / 2 + 0.2), y + 0.77, z - run * 2, 0.52, 0.10, run * 4 + 0.06); if (i % 8 === 0) ball(b, s * (w / 2 + 0.2), y + 0.99, z - run * 2, 0.18, 12); }
}
/** Two posts with goats' horns of gold on them and an arch between: both ends of the Long Stair have one. */
export function stairGate(b: TownBuilder, w: number): void {
  for (const s of [-1, 1]) {
    const x = s * (w / 2 + 0.35);
    b.wear(marble()).box(x, 0.2, 0, 0.95, 0.42, 0.95); b.wear(white(1.05)).masonry(x - 0.34, x + 0.34, 0.4, 3.3, -0.34, 0.34, 0.03, false);
    b.wear(marble(1.05)).box(x, 3.38, 0, 0.94, 0.18, 0.94);
    b.wear(GOLD); for (const e of [-1, 1]) horn(b, V(x + e * 0.14, 3.46, 0), e, 0.62);
    banner(b, x, 3.05, 0.44, 1.7, s > 0 ? WINDS[0] : WINDS[1], 0.44);
  }
  const n = b.fine ? 13 : 7, r = w / 2 + 0.05;
  for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * Math.PI, c = ((i + 1) / n - 0.5) * Math.PI, P = (g: number, o: number, z: number): THREE.Vector3 => V(Math.sin(g) * (r + o), 3.3 + Math.cos(g) * (r + o) * 0.62, z); b.wear(dressed(0.95 + b.rnd() * 0.12)); for (const z of [0.24, -0.24]) z > 0 ? b.quad(P(a, 0, z), P(c, 0, z), P(c, 0.34, z), P(a, 0.34, z)) : b.quad(P(c, 0, z), P(a, 0, z), P(a, 0.34, z), P(c, 0.34, z)); b.quad(P(a, 0.34, 0.24), P(c, 0.34, 0.24), P(c, 0.34, -0.24), P(a, 0.34, -0.24)); b.quad(P(c, 0, 0.24), P(a, 0, 0.24), P(a, 0, -0.24), P(c, 0, -0.24)); }
  for (const z of [0.26, -0.26]) b.moved(0, 3.3 + r * 0.62 + 0.16, z, z > 0 ? 0 : Math.PI, () => arms(b, 0.36));
}
/** A curved horn, as goats wear them. */
function horn(b: TownBuilder, at: THREE.Vector3, side: number, s: number): void {
  const n = b.fine ? 10 : 5, p = (t: number): THREE.Vector3 => at.clone().add(V(side * (0.18 * t + 0.42 * t * t) * s, (1.25 * Math.sin(t * 2.2)) * s, -0.75 * t * t * s));
  for (let i = 0; i < n; i++) b.pole(p(i / n), p((i + 1) / n), 0.13 * s * (1 - (i / n) * 0.85), 0.13 * s * (1 - ((i + 1) / n) * 0.85), 8, i === 0 || i === n - 1);
}
/** The lower end of the Long Stair, on Cloud Summit: a gate, and steps that climb into a cloud. Front to +z. */
export function longStair(b: TownBuilder): void {
  stairGate(b, 3.4);
  const n = 15, rise = 0.27, run = 0.42;
  for (let i = 0; i < n; i++) { b.wear(dressed(0.92 + b.rnd() * 0.14)); b.masonry(-1.7, 1.7, -0.4, (i + 1) * rise, -0.4 - (i + 1) * run, -0.4 - i * run, 0, true); }
  for (const s of [-1, 1]) for (let i = 0; i < n; i += 3) { const y = (i + 1.5) * rise; b.wear(marble()).masonry(s * 1.92 - 0.2, s * 1.92 + 0.2, -0.4, y + 0.75, -0.4 - (i + 3) * run, -0.4 - i * run, 0, true); b.wear(marble(1.05)).box(s * 1.92, y + 0.8, -0.4 - (i + 1.5) * run, 0.52, 0.10, run * 3 + 0.06); }
}

/** The jetty of the cloud fisher, along x, its head to +x: planks on beams that lean against the rock. */
export function cloudJetty(b: TownBuilder, long: number, wide: number): void {
  const n = b.fine ? Math.round(long / 0.27) : 5;
  for (let i = 0; i < n; i++) b.wear(deal(b, 1.0)).box(((i + 0.5) / n - 0.5) * long, -0.02, (b.fine ? (b.rnd() - 0.5) * 0.08 : 0), long / n - 0.014, 0.07, wide);
  for (const s of [-1, 1]) {
    b.wear(oak(b)).box(0, -0.16, s * (wide / 2 - 0.25), long, 0.2, 0.18);
    for (const x of [-0.5, 1.4, 3.1]) b.wear(oak(b)).timber(V(x, -0.2, s * (wide / 2 - 0.25)), V(-long / 2 - 0.4, -2.6 - x * 0.35, s * (wide / 2 - 0.35)), V(0, 0, s), 0.18, 0.16);
    for (let i = 0; i < 4; i++) { const x = -long / 2 + 0.5 + i * (long - 0.7) / 3; b.wear(oak(b)).box(x, 0.48, s * (wide / 2 - 0.08), 0.11, 1.0, 0.11); }
    b.wear(oak(b, 1.1)).box(0.1, 0.92, s * (wide / 2 - 0.08), long - 0.5, 0.09, 0.09); b.wear({ layer: PLAIN, tint: [0.30, 0.215, 0.105], rough: 0.95, weather: 0 }).box(0.1, 0.52, s * (wide / 2 - 0.08), long - 0.5, 0.035, 0.035);
  }
  // the crane the boat hangs from
  b.moved(1.2, 0, wide / 2 - 0.08, 0, () => { for (const x of [-1.3, 1.3]) { b.wear(oak(b)).box(x, 1.4, 0, 0.16, 2.8, 0.16).timber(V(x, 2.72, 0), V(x, 2.72, 2.4), V(0, 1, 0), 0.14, 0.16).timber(V(x, 1.7, 0), V(x, 2.66, 1.2), V(1, 0, 0), 0.10, 0.10); b.wear({ layer: PLAIN, tint: [0.34, 0.25, 0.13], rough: 0.95, weather: 0 }).pole(V(x, 2.66, 2.3), V(x, 0.45, 2.3), 0.025, 0.025, 6); } });
  // a rod in its fork, the line goes down into the white
  b.wear(oak(b)).pole(V(long / 2 - 0.3, 0.1, -0.5), V(long / 2 - 0.3, 1.0, -0.5), 0.04, 0.04, 6); b.wear(paint([0.36, 0.20, 0.07], 0.5)).pole(V(long / 2 - 1.3, 0.6, -0.5), V(long / 2 + 1.7, 2.1, -0.5), 0.035, 0.010, 7); b.wear(paint([0.6, 0.6, 0.6])).pole(V(long / 2 + 1.7, 2.1, -0.5), V(long / 2 + 1.72, -9, -0.5), 0.006, 0.006, 4, false);
  b.wear(oak(b, 0.9)).lathe(long / 2 - 0.55, 0.45, [[0.20, 0.02], [0.25, 0.36], [0.22, 0.36], [0.19, 0.08], [0.001, 0.08]], 14); b.wear(paint([0.72, 0.77, 0.83], 0.95)); ball(b, long / 2 - 0.55, 0.36, 0.45, 0.19, 12, 0.8);
}

/** The stone harp of the middle rock: two horns of marble, a yoke of gold and eleven strings that the wind plays. */
export function windHarp(b: TownBuilder, r: number): void {
  b.wear(dressed()).lathe(0, 0, [[r + 0.35, -0.1], [r + 0.35, 0.16], [r + 0.05, 0.17]], 8, { smooth: false }).lathe(0, 0, [[r + 0.05, 0.16], [r, 0.36], [0.001, 0.36]], 8, { smooth: false });
  b.wear(marble()).box(0, 0.62, 0, 1.75, 0.56, 0.72); b.wear(marble(1.05)).box(0, 0.93, 0, 1.92, 0.10, 0.86);
  for (const z of [0.38, -0.38]) b.moved(0, 0.62, z, z > 0 ? 0 : Math.PI, () => { for (const x of [-0.55, 0.55]) b.moved(x, 0, 0, 0, () => arms(b, 0.20)); });
  const side = (s: number): THREE.Vector3[] => { const n = b.fine ? 16 : 7; return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return V(s * (0.62 + 0.62 * Math.sin(t * 2.4) - 0.30 * t), 0.95 + 3.7 * t, 0); }); };
  for (const s of [-1, 1]) { b.wear(marble(1.04)); const p = side(s); for (let i = 0; i + 1 < p.length; i++) b.pole(p[i], p[i + 1], 0.21 - 0.10 * (i / p.length), 0.21 - 0.10 * ((i + 1) / p.length), 12, i === 0 || i + 2 === p.length); b.wear(GOLD); ball(b, p[p.length - 1].x, 4.75, 0, 0.17, 12); b.lathe(s * 0.62, 0, [[0.27, 0.96], [0.29, 1.06], [0.23, 1.16]], 14); }
  b.wear(GOLD).pole(V(-0.92, 4.38, 0), V(0.92, 4.38, 0), 0.075, 0.075, 10); b.moved(0, 4.45, 0, 0, () => { b.moved(0, 0.35, 0, 0, () => arms(b, 0.30)); b.moved(0, 0.35, 0, Math.PI, () => arms(b, 0.30)); });
  for (let i = 0; i < 11; i++) { const x = (i / 10 - 0.5) * 1.34; b.wear(GOLD).pole(V(x * 0.62, 0.97, 0), V(x, 4.36, 0), 0.009, 0.009, 5, false); }
}

// ------------------------------------------------------------------------------------------------
// The Kite Rock and the Cloud Pasture
// ------------------------------------------------------------------------------------------------

/** A knight's tent of striped cloth with a pennant. */
export function pavilion(b: TownBuilder, r: number, h: number, colour: Tone): void {
  const n = b.fine ? 24 : 12, pale: Tone = [0.68, 0.65, 0.58], P = (a: number, q: number, y: number): THREE.Vector3 => V(Math.sin(a) * q, y, Math.cos(a) * q);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, c = ((i + 1) / n) * TAU, open = Math.abs(((i + 0.5) / n) * TAU - Math.PI) > Math.PI - 0.38, look = paint(Math.floor((i / n) * 12) % 2 ? pale : colour, 0.9);
    b.wear(look);
    if (!open) b.quad(P(a, r, 0), P(c, r, 0), P(c, r * 0.94, h), P(a, r * 0.94, h));
    const steps = [[r * 1.04, h - 0.02], [r * 0.60, h + r * 0.42], [r * 0.26, h + r * 0.92], [0.04, h + r * 1.5]];
    for (let k = 0; k < 3; k++) b.quad(P(a, steps[k][0], steps[k][1]), P(c, steps[k][0], steps[k][1]), P(c, steps[k + 1][0], steps[k + 1][1]), P(a, steps[k + 1][0], steps[k + 1][1]));
    b.wear(paint(Math.floor((i / n) * 12) % 2 ? colour : pale, 0.9)).quad(P(a, r * 1.045, h - 0.28), P(c, r * 1.045, h - 0.28), P(c, r * 1.045, h), P(a, r * 1.045, h));
  }
  b.wear(DARK); for (let i = 0; i < 3; i++) { const a = -0.4 + i * 0.27; b.quad(P(a, r * 0.80, 0), P(a + 0.27, r * 0.80, 0), P(a + 0.27, r * 0.80, h), P(a, r * 0.80, h)); }
  finial(b, 0, h + r * 1.46, 0, 0.42); flag(b, 0, h + r * 1.46, 0, 1.1, colour, 0.95, 0.42);
  if (b.fine) round(b, r * 1.04, 8, () => { b.wear({ layer: PLAIN, tint: [0.34, 0.25, 0.13], rough: 0.95, weather: 0 }).pole(V(0, h - 0.05, 0), V(0, 0.02, 0.85), 0.012, 0.012, 5, false); });
}
/** The post of the quintain; what turns on it is `quintainArm`. */
export function quintainPost(b: TownBuilder): void {
  b.wear(oak(b)).box(0, 0.10, 0, 1.3, 0.16, 0.24).box(0, 0.10, 0, 0.24, 0.16, 1.3); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.wear(oak(b)).timber(V(x * 0.58, 0.14, z * 0.58), V(x * 0.08, 0.85, z * 0.08), V(z, 0, x), 0.09, 0.09);
  b.wear(oak(b, 1.05)).pole(V(0, 0.1, 0), V(0, 2.15, 0), 0.12, 0.10, 10); b.wear(IRON).lathe(0, 0, [[0.13, 2.05], [0.14, 2.16], [0.05, 2.18], [0.045, 2.5]], 10);
}
/** The turning arm: a shield at one end, a sack of sand at the other, and a wooden knight in the middle. Built round its axis. */
export function quintainArm(b: TownBuilder): void {
  b.wear(oak(b, 1.1)).box(0, 0, 0, 2.6, 0.13, 0.15); b.wear(paint([0.42, 0.44, 0.47], 0.3)); ball(b, 0, 0.42, 0, 0.24, 14); b.lathe(0, 0, [[0.17, 0.06], [0.24, 0.12], [0.18, 0.24]], 12); b.wear(DARK).box(0, 0.42, 0.225, 0.30, 0.05, 0.05); b.wear(paint(WINDS[1], 0.8)); for (let i = 0; i < 5; i++) b.pole(V(0, 0.62 + i * 0.02, -0.04 - i * 0.05), V(0, 0.86 - i * 0.05, -0.14 - i * 0.07), 0.05, 0.02, 6);
  shield(b, 1.25, -0.22, 0.12, 0.42, WINDS[0]); b.wear({ layer: PLAIN, tint: [0.40, 0.31, 0.17], rough: 0.95, weather: 0 }).pole(V(-1.22, 0, 0), V(-1.22, -0.42, 0), 0.02, 0.02, 5); b.lathe(-1.22, 0, [[0.001, -1.08], [0.20, -1.02], [0.24, -0.78], [0.10, -0.50], [0.05, -0.42]], 12);
}
/** The barrier of the lists, along x: boards in two colours. */
export function tiltRail(b: TownBuilder, long: number): void {
  const n = Math.round(long / 1.2);
  for (let i = 0; i <= n; i++) b.wear(oak(b)).box((i / n - 0.5) * long, 0.5, 0, 0.12, 1.06, 0.12);
  for (let i = 0; i < n; i++) b.wear(paint(i % 2 ? [0.66, 0.63, 0.56] : WINDS[Math.floor(i / 2) % 2], 0.75)).box(((i + 0.5) / n - 0.5) * long, 0.66, 0, long / n - 0.02, 0.52, 0.06);
  b.wear(oak(b, 1.1)).box(0, 1.03, 0, long + 0.1, 0.09, 0.16);
}
/** The shepherd's hut on four wheels, with a ladder and a telescope for telling clouds apart. */
export function shepherdHut(b: TownBuilder): void {
  for (const x of [-1.05, 1.05]) for (const z of [-0.95, 0.95]) b.within(new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(x, 0.42, z), () => { b.wear(oak(b, 0.9)).lathe(0, 0, [[0.42, -0.05], [0.42, 0.05], [0.34, 0.05], [0.34, -0.05], [0.42, -0.05]], 16); for (let k = 0; k < 4; k++) b.within(new THREE.Matrix4().makeRotationY((k / 4) * Math.PI), () => { b.box(0, 0, 0, 0.72, 0.05, 0.06); }); b.lathe(0, 0, [[0.09, -0.10], [0.09, 0.10], [0.001, 0.11]], 8); });
  b.wear(oak(b)).box(0, 0.78, 0, 2.1, 0.16, 2.9);
  const n = b.fine ? 12 : 1;
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) b.wear({ layer: PLASTER, tint: [0.62, 0.92, 1.05], weather: 0.1 }).box(s * 0.98, 1.72, ((i + 0.5) / n - 0.5) * 2.8, 0.06, 1.75, 2.8 / n - 0.01);
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * 1.96; b.wear({ layer: PLASTER, tint: [0.62, 0.92, 1.05], weather: 0.1 }).box(x, 1.72 + (0.42 * (1 - (x / 0.98) ** 2)) / 2, s * 1.38, 1.96 / n - 0.008, 1.75 + 0.42 * (1 - (x / 0.98) ** 2), 0.06); }
  const m = b.fine ? 12 : 6; b.wear({ layer: PLAIN, tint: [0.06, 0.14, 0.30], rough: 0.75, weather: 0.1 });
  for (let i = 0; i < m; i++) { const f = (k: number): [number, number] => { const u = (k / m) * 2 - 1; return [u * 1.14, 2.58 + 0.52 * (1 - u * u)]; }, [x0, y0] = f(i), [x1, y1] = f(i + 1); b.quad(V(x0, y0, 1.62), V(x1, y1, 1.62), V(x1, y1, -1.62), V(x0, y0, -1.62)); b.quad(V(x1, y1 - 0.06, 1.62), V(x0, y0 - 0.06, 1.62), V(x0, y0 - 0.06, -1.62), V(x1, y1 - 0.06, -1.62)); b.quad(V(x0, y0 - 0.06, 1.62), V(x1, y1 - 0.06, 1.62), V(x1, y1, 1.62), V(x0, y0, 1.62)); }
  b.wear(paint([0.50, 0.12, 0.05], 0.6)).box(0, 1.62, 1.42, 0.74, 1.5, 0.05); b.wear(GOLD); ball(b, 0.26, 1.6, 1.47, 0.035, 8); b.wear({ layer: GLASS, metres: 1, tint: [0.9, 0.9, 0.9], weather: 0 }).box(0, 2.02, 1.452, 0.34, 0.34, 0.01, 'z');
  for (const s of [-1, 1]) b.wear(oak(b)).timber(V(s * 0.28, 0, 2.1), V(s * 0.28, 0.85, 1.46), V(s, 0, 0), 0.07, 0.08); for (let i = 0; i < 3; i++) b.wear(oak(b, 1.1)).box(0, 0.22 + i * 0.22, 1.93 - i * 0.165, 0.6, 0.05, 0.16);
  b.wear(paint([0.14, 0.14, 0.15], 0.5)).pole(V(0.6, 2.9, -0.8), V(0.6, 3.6, -0.8), 0.08, 0.08, 8);
  b.moved(1.9, 0, 1.5, 0.5, () => { b.wear(oak(b)); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; b.pole(V(Math.sin(a) * 0.42, 0, Math.cos(a) * 0.42), V(0, 1.05, 0), 0.03, 0.025, 6); } b.wear(GOLD).pole(V(0, 0.98, -0.5), V(0, 1.32, 0.42), 0.06, 0.085, 10); });
}
/** A bundle of hay as large as a goat's appetite. */
export function hay(b: TownBuilder, s: number): void {
  b.wear(paint([0.42, 0.31, 0.10], 0.98)); ball(b, 0, s * 0.42, 0, s * 0.72, 14, 0.82);
  if (b.fine) for (let i = 0; i < 120; i++) { const a = b.rnd() * TAU, e = b.rnd() * 1.5, n = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); b.leaf(V(n.x * s * 0.72, s * 0.42 + n.y * s * 0.60, n.z * s * 0.72), n, 0.16, [0.42 + b.rnd() * 0.14, 0.31 + b.rnd() * 0.08, 0.09]); }
}

/** A pine that has grown up in the wind: it leans to the east, in flat tiers, white on top where there is rime. */
export function windPine(b: TownBuilder, s: number, rime: boolean): void {
  const line = [V(0, -0.3, 0), V(0.05 * s, 1.0 * s, 0.05), V(0.28 * s, 2.1 * s, 0), V(0.72 * s, 3.2 * s, 0.10 * s), V(1.18 * s, 4.1 * s, 0.05 * s)];
  b.wear({ layer: OAK, metres: 1.8, tint: [0.92, 0.70, 0.54], weather: 0.25 }); stem(b, line, (t) => 0.23 * s * (1 - t * 0.72), 9);
  const tiers: [number, number, number, number][] = [[-0.55, 2.0, 0.55, 0.85], [0.95, 2.45, -0.35, 1.0], [0.15, 3.05, -0.55, 0.85], [1.45, 3.35, 0.35, 1.1], [0.75, 3.95, 0.15, 1.0], [1.75, 4.25, -0.12, 0.8]];
  for (const [x, y, z, r] of tiers) {
    const c = V(x * s, y * s, z * s), R = r * s; b.wear({ layer: OAK, metres: 1.8, tint: [0.8, 0.62, 0.48], weather: 0.2 }).pole(V(Math.min(0.9, x * 0.45 + 0.2) * s, (y - 0.42) * s, 0), c, 0.055 * s, 0.03 * s, 6);
    b.wear(paint(rime ? [0.16, 0.24, 0.23] : [0.028, 0.072, 0.040], 0.95)); b.moved(c.x, c.y, c.z, 0, () => ball(b, 0, 0, 0, R * 0.88, 11, 0.30));
    if (rime) { b.wear(FROST); b.moved(c.x, c.y + R * 0.10, c.z, 0, () => ball(b, 0, 0, 0, R * 0.80, 11, 0.24)); }
    if (b.fine) for (let i = 0; i < 95; i++) { const a = b.rnd() * TAU, q = Math.sqrt(b.rnd()) * R, up = Math.sqrt(1 - (q / R) ** 2) * R * 0.32, g = 0.7 + b.rnd() * 0.7, n = V(Math.sin(a) * 0.7, 0.9, Math.cos(a) * 0.7).normalize(); b.leaf(V(c.x + Math.sin(a) * q, c.y + up * (b.rnd() < 0.25 ? -0.8 : 1), c.z + Math.cos(a) * q), n, 0.21 * s, rime && b.rnd() < 0.72 ? [0.44 * g, 0.52 * g, 0.55 * g] : [0.040 * g, 0.098 * g, 0.046 * g]); }
  }
}

// ------------------------------------------------------------------------------------------------
// Rime Gardens
// ------------------------------------------------------------------------------------------------

/** A clipped hedge with frost on it. */
export function hedge(b: TownBuilder, w: number, d: number, h = 1.15): void {
  b.wear(paint([0.045, 0.115, 0.085], 0.95)).box(0, h / 2 - 0.03, 0, w - 0.12, h, d - 0.12, 'y'); b.wear(FROST).box(0, h - 0.02, 0, w - 0.16, 0.06, d - 0.16, 'y');
  if (b.fine) {
    const put = (p: THREE.Vector3, n: THREE.Vector3, frost: number): void => { const g = 0.7 + b.rnd() * 0.7; b.leaf(p, n.clone().add(V((b.rnd() - 0.5) * 0.9, (b.rnd() - 0.3) * 0.6, (b.rnd() - 0.5) * 0.9)).normalize(), 0.12, b.rnd() < frost ? [0.46 * g, 0.54 * g, 0.56 * g] : [0.040 * g, 0.115 * g, 0.070 * g]); };
    const side = (long: number, at: (u: number, y: number) => THREE.Vector3, n: THREE.Vector3): void => { for (let i = 0; i < long * h * 46; i++) { const y = b.rnd() * h; put(at((b.rnd() - 0.5) * long, y), n, 0.16 + 0.5 * (y / h) ** 3); } };
    side(w, (u, y) => V(u, y, d / 2 - 0.05), V(0, 0, 1)); side(w, (u, y) => V(u, y, -d / 2 + 0.05), V(0, 0, -1)); side(d, (u, y) => V(w / 2 - 0.05, y, u), V(1, 0, 0)); side(d, (u, y) => V(-w / 2 + 0.05, y, u), V(-1, 0, 0));
    for (let i = 0; i < w * d * 60; i++) put(V((b.rnd() - 0.5) * w, h, (b.rnd() - 0.5) * d), V(0, 1, 0), 0.80);
  }
  // a clipped ball at both ends
  const along = w > d;
  for (const s of [-1, 1]) { const x = along ? s * (w / 2 - 0.5) : 0, z = along ? 0 : s * (d / 2 - 0.5); b.wear(paint([0.10, 0.17, 0.145], 0.95)); ball(b, x, h + 0.36, z, 0.42, 14); b.wear(FROST); b.moved(x, 0, z, 0, () => { b.lathe(0, 0, [[0.36, h + 0.60], [0.24, h + 0.75], [0.001, h + 0.80]], 14); }); if (b.fine) for (let i = 0; i < 150; i++) { const a = b.rnd() * TAU, y = b.rnd() * 2 - 1, q = Math.sqrt(1 - y * y), n = V(Math.sin(a) * q, y, Math.cos(a) * q), g = 0.7 + b.rnd() * 0.7; b.leaf(V(x + n.x * 0.42, h + 0.36 + y * 0.42, z + n.z * 0.42), n, 0.11, b.rnd() < 0.3 + y * 0.55 ? [0.46 * g, 0.54 * g, 0.56 * g] : [0.040 * g, 0.115 * g, 0.070 * g]); } }
}
const icicles = (b: TownBuilder, r: number, y: number, n: number, long: number): void => { b.wear(ICE); round(b, r, n, () => { const l = long * (0.4 + b.rnd() * 0.8); b.pole(V(0, y, 0), V(0, y - l, 0), 0.035 + l * 0.03, 0.003, 6, false); }); };
/** The fountain that froze in the middle of a splash. */
export function frozenFountain(b: TownBuilder, r: number): void {
  b.wear(dressed()).lathe(0, 0, [[r + 0.35, -0.1], [r + 0.35, 0.13], [r, 0.14]], 36);
  b.wear(marble()).lathe(0, 0, [[r, 0.10], [r - 0.12, 0.30], [r - 0.10, 0.50], [r + 0.06, 0.60], [r + 0.06, 0.70], [r - 0.26, 0.72], [r - 0.32, 0.55]], 40); b.wear(ICE).lathe(0, 0, [[r - 0.28, 0.58], [r * 0.5, 0.62], [0.001, 0.70]], 36);
  b.wear(marble()).lathe(0, 0, [[0.62, 0.5], [0.40, 0.8], [0.30, 1.3], [0.42, 1.6], [1.35, 1.86], [1.52, 2.02], [1.46, 2.08], [1.30, 1.98], [0.3, 1.94]], 32).lathe(0, 0, [[0.30, 1.9], [0.20, 2.3], [0.26, 2.6], [0.78, 2.78], [0.88, 2.90], [0.82, 2.94], [0.2, 2.86]], 26);
  b.wear(ICE).lathe(0, 0, [[1.36, 2.0], [0.7, 2.07], [0.001, 2.10]], 26).lathe(0, 0, [[0.78, 2.88], [0.30, 2.98], [0.17, 3.3], [0.24, 3.62], [0.14, 3.9], [0.05, 4.05], [0.001, 4.1]], 16);
  // arcs of water that stand still
  const arc = (r0: number, y0: number, r1: number, y1: number, up: number, n: number, t: number, off: number): void => { for (let i = 0; i < n; i++) b.within(new THREE.Matrix4().makeRotationY(((i + off) / n) * TAU), () => { const m = b.fine ? 9 : 5, p = (k: number): THREE.Vector3 => V(0, y0 + (y1 - y0) * k + up * 4 * k * (1 - k), r0 + (r1 - r0) * k); b.wear(ICE); for (let k = 0; k < m; k++) b.pole(p(k / m), p((k + 1) / m), t * (0.6 + (k / m) * 0.9), t * (0.6 + ((k + 1) / m) * 0.9), 7, false); if (b.fine) for (let k = 3; k < m; k++) { const q = p(k / m); b.pole(q, V(0, q.y - 0.16 - b.rnd() * 0.26, q.z), t * 0.6, 0.003, 5, false); } }); };
  arc(0.16, 3.7, 0.98, 2.15, 0.42, 7, 0.045, 0); arc(0.80, 2.92, 2.2, 0.66, 0.32, 10, 0.055, 0.5);
  icicles(b, 1.47, 2.02, b.fine ? 34 : 14, 0.62); icicles(b, 0.85, 2.88, b.fine ? 20 : 9, 0.42);
}
/** Figures carved from ice, on blocks of marble: a swan, a goat that stands on its hind legs, a star of snow, and one not finished. */
export function iceFigure(b: TownBuilder, kind: number): void {
  b.wear(marble()).box(0, 0.10, 0, 1.36, 0.24, 1.36).box(0, 0.52, 0, 1.05, 0.66, 1.05); b.wear(marble(1.05)).box(0, 0.88, 0, 1.22, 0.10, 1.22);
  b.moved(0, 0.93, 0, 0, () => {
    b.wear(ICE);
    if (kind === 0) {
      const n = b.fine ? 12 : 6; b.skin(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_v, j) => { const u = (i / n) * Math.PI, v = (j / n) * TAU, q = Math.sin(u); return V(q * Math.cos(v) * 0.30, 0.34 + q * Math.sin(v) * 0.27 + Math.cos(u) ** 2 * 0.10 * (Math.cos(u) < 0 ? 1.5 : 0.4), -Math.cos(u) * 0.56); })));
      const neck = [V(0, 0.42, 0.40), V(0, 0.72, 0.60), V(0, 1.02, 0.56), V(0, 1.26, 0.40), V(0, 1.36, 0.46), V(0, 1.33, 0.60)]; for (let i = 0; i + 1 < neck.length; i++) b.pole(neck[i], neck[i + 1], 0.12 - i * 0.012, 0.108 - i * 0.012, 9); b.pole(V(0, 1.33, 0.60), V(0, 1.27, 0.80), 0.065, 0.012, 8);
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.pole(V(s * 0.24, 0.42 + i * 0.05, 0.22 - i * 0.06), V(s * (0.34 + i * 0.03), 0.66 + i * 0.11, -0.42 - i * 0.09), 0.075, 0.018, 7);
    } else if (kind === 1) {
      b.pole(V(0, 0.55, -0.10), V(0, 1.15, 0.12), 0.24, 0.20, 12).pole(V(0, 1.12, 0.10), V(0, 1.42, 0.26), 0.15, 0.10, 10).pole(V(0, 1.46, 0.22), V(0, 1.40, 0.52), 0.12, 0.07, 10); ball(b, 0, 0.55, -0.10, 0.25, 12);
      for (const s of [-1, 1]) { b.pole(V(s * 0.14, 0.55, -0.08), V(s * 0.17, 0.28, 0.10), 0.12, 0.08, 9).pole(V(s * 0.17, 0.28, 0.10), V(s * 0.17, 0.0, -0.06), 0.075, 0.05, 8).pole(V(s * 0.16, 1.06, 0.16), V(s * 0.18, 0.96, 0.46), 0.075, 0.055, 8).pole(V(s * 0.18, 0.96, 0.46), V(s * 0.16, 0.74, 0.52), 0.05, 0.045, 8); horn(b, V(s * 0.06, 1.54, 0.20), s, 0.42); } b.pole(V(0, 1.36, 0.46), V(0, 1.14, 0.48), 0.05, 0.004, 6);
    } else if (kind === 2) {
      b.lathe(0, 0, [[0.30, 0], [0.14, 0.14], [0.07, 0.34]], 12); for (let i = 0; i < 6; i++) spun(b, 0, 0.98, 0, (i / 6) * TAU, () => { b.pole(V(0, 0, 0), V(0, 0.64, 0), 0.055, 0.030, 6); for (const s of [-1, 1]) for (const y of [0.28, 0.46]) b.pole(V(0, y, 0), V(s * 0.17, y + 0.15, 0), 0.032, 0.012, 6); }); ball(b, 0, 0.98, 0, 0.12, 12);
    } else {
      b.box(0, 0.42, 0, 0.86, 0.84, 0.86).pole(V(0.05, 0.8, 0), V(0.30, 1.75, 0), 0.10, 0.045, 9); b.within(new THREE.Matrix4().makeRotationZ(-0.26).setPosition(0.36, 1.94, 0), () => { b.lathe(0, 0, [[0.001, -0.24], [0.13, -0.10], [0.15, 0.04], [0.09, 0.20], [0.001, 0.26]], 12); }); // now it is a teaspoon
      b.wear(IRON).pole(V(-0.62, -0.02, 0.62), V(-0.38, 0.06, 0.62), 0.03, 0.03, 7); b.wear(FROST); for (let i = 0; i < 8; i++) b.box(-0.5 + b.rnd(), 0.03, 0.44 + b.rnd() * 0.15, 0.10, 0.06, 0.08);
    }
  });
}
/** A bed of roses that bloom in ice. */
export function roseBed(b: TownBuilder, w: number, d: number): void {
  b.wear(paint([0.10, 0.085, 0.075], 1)).box(0, 0.12, 0, w - 0.2, 0.2, d - 0.2, 'y'); b.wear(FROST).box(0, 0.225, 0, w - 0.5, 0.02, d - 0.5, 'y');
  for (const s of [-1, 1]) { b.wear(marble()).box(s * (w / 2 - 0.08), 0.15, 0, 0.18, 0.34, d); b.box(0, 0.15, s * (d / 2 - 0.08), w - 0.3, 0.34, 0.18); }
  const n = Math.round(d / 0.62);
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const x = s * w * 0.24 + (b.rnd() - 0.5) * 0.15, z = ((i + 0.5) / n - 0.5) * (d - 0.5), h = 0.62 + b.rnd() * 0.34; b.wear(paint([0.05, 0.10, 0.045], 0.9)).pole(V(x, 0.2, z), V(x + (b.rnd() - 0.5) * 0.16, h, z), 0.022, 0.014, 5);
    if (!b.fine) { b.wear(paint([0.13, 0.24, 0.20], 0.95)); b.moved(x, 0, z, 0, () => ball(b, 0, h * 0.72, 0, 0.27, 8)); } else for (let k = 0; k < 24; k++) { const a = b.rnd() * TAU, q = 0.10 + b.rnd() * 0.20, y = 0.28 + b.rnd() * (h - 0.24), g = 0.7 + b.rnd() * 0.6; b.leaf(V(x + Math.sin(a) * q, y, z + Math.cos(a) * q), V(Math.sin(a), 0.7, Math.cos(a)).normalize(), 0.13, b.rnd() < 0.4 ? [0.42 * g, 0.50 * g, 0.52 * g] : [0.035 * g, 0.105 * g, 0.060 * g]); }
    for (let k = 0; k < (b.fine ? 4 : 2); k++) rose(b, V(x + (b.rnd() - 0.5) * 0.34, h - 0.08 + b.rnd() * 0.20, z + (b.rnd() - 0.5) * 0.32), 0.085, i % 3 === 1 ? [0.62, 0.34, 0.42] : [0.46, 0.030, 0.070]);
  }
}
function rose(b: TownBuilder, at: THREE.Vector3, s: number, colour: Tone): void {
  b.wear(paint(colour, 0.55)); b.moved(at.x, at.y, at.z, 0, () => { b.lathe(0, 0, [[0.001, -s * 0.7], [s * 0.7, -s * 0.35], [s * 0.95, s * 0.2], [s * 0.72, s * 0.62], [s * 0.45, s * 0.35], [0.001, s * 0.55]], 9); });
  if (b.fine) for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; b.leaf(V(at.x + Math.sin(a) * s * 0.85, at.y + s * 0.10, at.z + Math.cos(a) * s * 0.85), V(Math.sin(a), 0.75, Math.cos(a)).normalize(), s * 1.7, [colour[0] * 0.7 + 0.20, colour[1] * 0.7 + 0.24, colour[2] * 0.7 + 0.27], a); }
}
/** An arch of roses over the way into the gardens. Runs across x. */
export function roseArch(b: TownBuilder, w: number, h: number): void {
  const n = b.fine ? 18 : 9, r = w / 2, p = (t: number, o = 0): THREE.Vector3 => { const u = t * (2 * (h - r) + Math.PI * r), s = h - r; if (u < s) return V(-r - o, u, 0); if (u > s + Math.PI * r) return V(r + o, s * 2 + Math.PI * r - u, 0); const a = Math.PI - (u - s) / r; return V(Math.cos(a) * (r + o), s + Math.sin(a) * (r + o), 0); };
  for (const z of [-0.36, 0.36]) { b.wear(paint([0.52, 0.56, 0.60], 0.4)); for (let i = 0; i < n; i++) b.pole(p(i / n).add(V(0, 0, z)), p((i + 1) / n).add(V(0, 0, z)), 0.045, 0.045, 7, false); } for (let i = 1; i < n; i++) b.pole(p(i / n).add(V(0, 0, -0.36)), p(i / n).add(V(0, 0, 0.36)), 0.022, 0.022, 5, false);
  for (let i = 0; i < (b.fine ? 520 : 34); i++) { const t = b.rnd(), c = p(t, 0.04 + b.rnd() * 0.14).add(V(0, 0, (b.rnd() - 0.5) * 0.9)), g = 0.7 + b.rnd() * 0.7, mid = V(0, Math.min(c.y, h - r), 0), o = c.clone().sub(mid).setZ(0).normalize(); if (b.fine) b.leaf(c, o.add(V((b.rnd() - 0.5), (b.rnd() - 0.5), (b.rnd() - 0.5) * 1.6)).normalize(), 0.16, b.rnd() < 0.45 ? [0.42 * g, 0.50 * g, 0.52 * g] : [0.035 * g, 0.105 * g, 0.060 * g]); else { b.wear(paint(i % 2 ? [0.42, 0.54, 0.54] : [0.12, 0.25, 0.19], 0.95)); b.moved(c.x, c.y, c.z, 0, () => ball(b, 0, 0, 0, 0.20, 6)); } }
  for (let i = 0; i < (b.fine ? 40 : 16); i++) { const t = b.rnd(); rose(b, p(t, 0.20).add(V(0, 0, (b.rnd() < 0.5 ? -1 : 1) * (0.30 + b.rnd() * 0.18))), 0.095, i % 3 === 1 ? [0.62, 0.34, 0.42] : [0.46, 0.030, 0.070]); }
}

// ------------------------------------------------------------------------------------------------
// The castle and the Hall of Four Winds
// ------------------------------------------------------------------------------------------------

/** The front of the castle, looking to +z: the great gate, the round window over it, and wings on both sides. `half` wide, `deep` back. */
export function castleFront(b: TownBuilder, half: number, w: number, h: number, high: number, deep: number): void {
  const mid = w / 2 + 2.4;
  for (const s of [1, -1]) b.moved(0, 0, s > 0 ? 0 : -deep, s > 0 ? 0 : Math.PI, () => {
    archWall(b, -mid, mid, high + 3.4, w, h, white()); archStones(b, w, h, 0.5, 0.25, dressed);
    b.wear(dressed()).box(0, h + 0.92, 0.07, mid * 2, 0.18, 0.18);
    // the window of the four winds
    b.moved(0, high + 0.15, 0.04, 0, () => {
      facing(b, 0, 0, 0, () => { b.wear(dressed(1.02)).lathe(0, 0, [[1.62, 0], [1.62, 0.18], [1.34, 0.20], [1.30, 0.04]], 32); }); facing(b, 0, 0, 0.03, () => { b.wear({ layer: GLASS, metres: 3, tint: [1, 1, 1], weather: 0 }).lathe(0, 0, [[1.31, 0], [0.001, 0]], 32); });
      b.wear(marble()); for (let i = 0; i < 8; i++) spun(b, 0, 0, 0.09, (i / 8) * TAU, () => { b.box(0, 0.78, 0, 0.075, 1.02, 0.09); }); facing(b, 0, 0, 0.06, () => { b.wear(GOLD).lathe(0, 0, [[0.34, 0], [0.34, 0.10], [0.24, 0.10], [0.24, 0]], 20); });
      b.panes.push({ at: b.world(V(0, 0, 0.2)), before: b.world(V(0, 0, 1.4)), lit: 1.4 });
    });
    for (const e of [-1, 1]) { banner(b, e * (mid - 0.85), high + 1.8, 1.0, 4.6, WINDS[e > 0 ? 0 : 3], 0.18); archWindow(b, e * (mid + (half - mid) * 0.36), 1.6, 1.15, 3.0); archWindow(b, e * (mid + (half - mid) * 0.74), 1.6, 1.15, 3.0); archWindow(b, e * (mid + (half - mid) * 0.36), 6.0, 0.95, 2.1); archWindow(b, e * (mid + (half - mid) * 0.74), 6.0, 0.95, 2.1); }
    b.moved(0, high + 3.4, 0.28, 0, () => merlons(b, mid * 2));
    for (const e of [-1, 1]) { b.wear(white()).panel(e > 0 ? mid : -half, e > 0 ? half : -mid, -4, high); b.wear(dressed()).box(e * (mid + half) / 2, high * 0.56, 0.05, half - mid, 0.20, 0.16).box(e * (mid + half) / 2, 0.2, 0.08, half - mid, 0.5, 0.20); b.moved((e * (mid + half)) / 2, high, 0.28, 0, () => merlons(b, half - mid)); }
  });
  vault(b, w, h, deep, white(0.95)); portcullis(b, w, h, h - 1.6, -0.8);
  b.wear(dressed(0.8)); for (const e of [-1, 1]) b.quad(V(e > 0 ? mid : -half, high, 0), V(e > 0 ? half : -mid, high, 0), V(e > 0 ? half : -mid, high, -deep), V(e > 0 ? mid : -half, high, -deep)); b.quad(V(-mid, high + 3.4, 0), V(mid, high + 3.4, 0), V(mid, high + 3.4, -deep), V(-mid, high + 3.4, -deep));
  b.wear(white()); for (const e of [-1, 1]) { const x = e * mid; e > 0 ? b.quad(V(x, high, 0), V(x, high, -deep), V(x, high + 3.4, -deep), V(x, high + 3.4, 0)) : b.quad(V(x, high, -deep), V(x, high, 0), V(x, high + 3.4, 0), V(x, high + 3.4, -deep)); const o = e * half; e > 0 ? b.quad(V(o, -4, 0), V(o, -4, -deep), V(o, high, -deep), V(o, high, 0)) : b.quad(V(o, -4, -deep), V(o, -4, 0), V(o, high, 0), V(o, high, -deep)); }
  // a saddle of blue over each wing, behind the battlements
  for (const e of [-1, 1]) { const x0 = e > 0 ? mid + 0.6 : -half + 0.6, x1 = e > 0 ? half - 0.6 : -mid - 0.6, z = -deep / 2, q = deep / 2 - 0.75; b.wear({ layer: SLATE, metres: 4.2, tint: ROOF.tint, weather: 0.15 }).quad(V(x0, high + 0.1, z + q), V(x1, high + 0.1, z + q), V(x1 - 1.2, high + 3.2, z), V(x0 + 1.2, high + 3.2, z)); b.quad(V(x1, high + 0.1, z - q), V(x0, high + 0.1, z - q), V(x0 + 1.2, high + 3.2, z), V(x1 - 1.2, high + 3.2, z)); b.quad(V(x1, high + 0.1, z + q), V(x1, high + 0.1, z - q), V(x1 - 1.2, high + 3.2, z), V(x1 - 1.2, high + 3.2, z)); b.quad(V(x0, high + 0.1, z - q), V(x0, high + 0.1, z + q), V(x0 + 1.2, high + 3.2, z), V(x0 + 1.2, high + 3.2, z)); b.wear(GOLD).pole(V(x0 + 1.2, high + 3.24, z), V(x1 - 1.2, high + 3.24, z), 0.07, 0.07, 6); }
}

/** An open side of the hall along x: tall arches through which the sky comes in, on a low wall with a railing. */
export function arcade(b: TownBuilder, long: number, bays: number, high: number): void {
  const bay = long / bays, w = bay - 1.15, h = high - 1.35;
  for (let i = 0; i < bays; i++) b.moved(((i + 0.5) / bays - 0.5) * long, 0, 0, 0, () => {
    for (const s of [1, -1]) b.moved(0, 0, s * 0.45, s > 0 ? 0 : Math.PI, () => { archWall(b, -bay / 2, bay / 2, high, w, h, white()); archStones(b, w, h, 0.34, 0.12, dressed); });
    b.moved(0, 0, 0.45, 0, () => vault(b, w, h, 0.9, white(0.92))); balustrade(b, w, false);
  });
  for (let i = 0; i <= bays; i++) { const x = (i / bays - 0.5) * long; for (const s of [-1, 1]) { b.wear(marble()).lathe(x, s * 0.52, [[0.36, 0], [0.36, 0.22], [0.25, 0.32], [0.22, 0.5], [0.20, high - 1.9], [0.27, high - 1.8], [0.36, high - 1.62], [0.36, high - 1.5]], 14); } }
  b.wear(dressed()).box(0, high + 0.10, 0, long + 0.5, 0.22, 1.34); b.wear(white()).box(0, -1.6, 0, long, 3.1, 1.1, 'Y');
  const n = Math.round(long / 2.2); for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * long; b.wear(marble()).box(x, high + 0.36, 0, 0.42, 0.32, 0.42); finial(b, x, high + 0.52, 0, 0.55); }
}
/** The wall behind the throne: the sign of the castle in gold as high as a house, between long banners of the four winds. */
export function throneWall(b: TownBuilder, long: number, high: number): void {
  b.wear(white()).masonry(-long / 2, long / 2, -4, high, -0.6, 0.6, 0, true); b.wear(dressed()).box(0, high * 0.86, 0, long + 0.1, 0.24, 1.36).box(0, 0.3, 0, long + 0.1, 0.7, 1.4); b.moved(0, high, 0.68, 0, () => merlons(b, long));
  b.moved(0, 0, 0.62, 0, () => {
    for (let i = 0; i < 4; i++) banner(b, [-6.4, -4.1, 4.1, 6.4][i], high * 0.80, 1.35, high * 0.62, WINDS[i], 0.14);
    b.moved(0, high * 0.60, 0.05, 0, () => { facing(b, 0, 0, 0, () => { b.wear(GOLD).lathe(0, 0, [[2.35, 0], [2.35, 0.10], [2.12, 0.14], [2.10, 0.02]], 36); b.wear(paint([0.045, 0.13, 0.40], 0.4)).lathe(0, 0, [[2.12, 0.03], [0.001, 0.03]], 36); }); for (let i = 0; i < 8; i++) spun(b, 0, 0, 0.07, (i / 8) * TAU, () => { b.moved(0, i % 2 ? 1.05 : 1.20, 0, 0, () => plume(b, i % 2 ? 1.5 : 1.85, i % 2 ? marble(1.05) : GOLD)); }); facing(b, 0, 0, 0.05, () => { b.wear(GOLD).lathe(0, 0, [[0.36, 0], [0.32, 0.14], [0.001, 0.2]], 18); }); });
  });
}
/** A pillar of the hall with a banner in the colours of one of the winds; its weathercock is raised apart. */
export function hallPillar(b: TownBuilder, k: number, turn: number): void {
  b.wear(dressed()).box(0, 0.16, 0, 1.3, 0.34, 1.3); b.wear(marble()).lathe(0, 0, [[0.60, 0.32], [0.62, 0.42], [0.50, 0.56], [0.46, 0.70]], 24);
  const n = b.fine ? 20 : 10; b.wear(marble(1.03)).skin(Array.from({ length: n * 2 + 1 }, (_, i) => { const a = (i / (n * 2)) * TAU, q = i % 2 ? 0.385 : 0.44; return [0.7, 2.6, 4.4, 5.3].map((y, j) => V(Math.sin(a) * q * [1, 0.98, 0.92, 0.88][j], y, Math.cos(a) * q * [1, 0.98, 0.92, 0.88][j])); }));
  b.wear(GOLD).lathe(0, 0, [[0.40, 5.26], [0.45, 5.34], [0.40, 5.42]], 24); b.wear(marble()).lathe(0, 0, [[0.38, 5.42], [0.42, 5.6], [0.62, 5.86], [0.64, 5.92]], 20).box(0, 6.0, 0, 1.24, 0.18, 1.24);
  if (b.fine) round(b, 0.45, 8, () => { b.wear(GOLD); b.moved(0, 5.66, 0.03, 0, () => plume(b, 0.46, GOLD)); });
  b.moved(0, 0, 0, turn, () => banner(b, 0, 4.9, 0.72, 2.7, WINDS[k % 4], 0.52));
}
/** A weathercock, though it is a goat: gold, on a pin. Built round its axis, looking to +x. */
export function weatherGoat(b: TownBuilder): void {
  b.wear(GOLD).pole(V(0, -0.02, 0), V(0, 0.55, 0), 0.025, 0.02, 7).pole(V(-0.62, 0.38, 0), V(0.62, 0.38, 0), 0.018, 0.018, 6).pole(V(0.60, 0.38, 0), V(0.80, 0.38, 0), 0.07, 0.004, 6); b.box(-0.58, 0.38, 0, 0.2, 0.20, 0.02);
  b.moved(0, 0.56, 0, 0, () => { b.pole(V(-0.20, 0.30, 0), V(0.16, 0.34, 0), 0.10, 0.09, 9).pole(V(0.15, 0.36, 0), V(0.26, 0.56, 0), 0.06, 0.05, 8).pole(V(0.24, 0.57, 0), V(0.40, 0.52, 0), 0.055, 0.03, 8); for (const [x, y] of [[-0.18, -0.03], [-0.10, 0.0], [0.10, 0.0], [0.22, 0.05]]) b.pole(V(x > 0 ? 0.12 : -0.16, 0.28, 0), V(x, y, 0), 0.032, 0.018, 6); b.pole(V(0.24, 0.62, 0), V(0.14, 0.78, 0), 0.028, 0.020, 6).pole(V(0.14, 0.78, 0), V(0.02, 0.76, 0), 0.020, 0.004, 6).pole(V(0.36, 0.49, 0), V(0.34, 0.38, 0), 0.02, 0.003, 5).pole(V(-0.22, 0.34, 0), V(-0.32, 0.46, 0), 0.03, 0.008, 5); });
}
/** The throne: marble and gold, blue cushions, with a back like a fan of feathers. Front to +z. */
export function throne(b: TownBuilder): void {
  b.wear(marble()).box(0, 0.07, 0.15, 3.3, 0.16, 2.3); b.wear(marble(1.04)).box(0, 0.22, 0.0, 2.7, 0.16, 1.8);
  b.wear(marble()).box(0, 0.62, -0.12, 1.5, 0.66, 1.05); b.wear(paint([0.045, 0.12, 0.36], 0.9)).box(0, 1.0, -0.08, 1.2, 0.18, 0.96);
  for (const s of [-1, 1]) { b.wear(marble(1.03)).box(s * 0.80, 0.95, -0.10, 0.26, 1.3, 1.1); b.wear(GOLD).pole(V(s * 0.80, 1.64, -0.6), V(s * 0.80, 1.64, 0.50), 0.13, 0.13, 10); horn(b, V(s * 0.80, 1.66, 0.46), s, 0.40); }
  b.wear(marble()).box(0, 1.65, -0.62, 1.86, 2.7, 0.24); b.wear(paint([0.045, 0.12, 0.36], 0.9)).box(0, 1.75, -0.49, 1.18, 1.35, 0.06);
  for (let i = 0; i < 7; i++) spun(b, 0, 2.5, -0.58, (i - 3) * -0.40, () => { b.moved(0, 0.95 - Math.abs(i - 3) * 0.05, 0.05, 0, () => { plume(b, 1.7 - Math.abs(i - 3) * 0.12, i % 2 ? marble(1.06) : GOLD); }); b.moved(0, 0.95 - Math.abs(i - 3) * 0.05, -0.05, Math.PI, () => { plume(b, 1.7 - Math.abs(i - 3) * 0.12, i % 2 ? marble(1.06) : GOLD); }); });
  b.moved(0, 2.55, -0.44, 0, () => arms(b, 0.36));
}
/** The Queen's knitting: a basket, balls of wool, needles, and a scarf that has crept across the floor. */
export function knitting(b: TownBuilder): void {
  b.wear(paint([0.40, 0.26, 0.11], 0.95)).lathe(0, 0, [[0.34, 0], [0.42, 0.22], [0.46, 0.44], [0.41, 0.45], [0.36, 0.2]], 18); if (b.fine) for (let i = 0; i < 5; i++) b.lathe(0, 0, [[0.36 + i * 0.022, 0.05 + i * 0.085], [0.385 + i * 0.022, 0.08 + i * 0.085], [0.365 + i * 0.022, 0.11 + i * 0.085]], 18);
  for (let i = 0; i < 5; i++) { b.wear(paint(WINDS[(i + 1) % 4], 0.95)); ball(b, Math.sin(i * 1.3) * 0.19, 0.44 + (i === 4 ? 0.14 : 0), Math.cos(i * 1.3) * 0.19, 0.16, 12); }
  b.wear(marble()).pole(V(-0.1, 0.4, 0), V(0.25, 1.05, 0.12), 0.014, 0.010, 6).pole(V(0.12, 0.4, -0.05), V(-0.28, 1.02, 0.10), 0.014, 0.010, 6); b.wear(paint(WINDS[2], 0.95)); ball(b, 0.72, 0.14, 0.42, 0.14, 12);
  const n = 26, p = (t: number): [number, number] => [-0.2 - t * 5.6, 0.65 + Math.sin(t * 7) * 0.40 + t * 0.6]; for (let i = 0; i < n; i++) { const [x0, z0] = p(i / n), [x1, z1] = p((i + 1) / n), y = 0.035, l = Math.hypot(x1 - x0, z1 - z0) || 1, ox = (-(z1 - z0) / l) * 0.17, oz = ((x1 - x0) / l) * 0.17; b.wear(paint(WINDS[Math.floor(i / 2) % 4], 0.97)).quad(V(x0 + ox, y, z0 + oz), V(x1 + ox, y, z1 + oz), V(x1 - ox, y, z1 - oz), V(x0 - ox, y, z0 - oz)); b.quad(V(x0 - ox, y, z0 - oz), V(x1 - ox, y, z1 - oz), V(x1 + ox, y, z1 + oz), V(x0 + ox, y, z0 + oz)); }
}
/** A line of little flags from one house to the other, along x, tied at both ends at y = 0. */
export function bunting(b: TownBuilder, long: number, sag: number): void {
  const n = b.fine ? 26 : 13, p = (t: number): THREE.Vector3 => V((t - 0.5) * long, -4 * sag * t * (1 - t), 0);
  for (let i = 0; i < n; i++) {
    const a = p(i / n), c = p((i + 1) / n); b.wear({ layer: PLAIN, tint: [0.40, 0.33, 0.22], rough: 0.95, weather: 0 }).pole(a, c, 0.012, 0.012, 4, false);
    const q = a.clone().lerp(c, 0.2), e = a.clone().lerp(c, 0.8), rows = [0, 0.5, 1].map((u) => [0, 1].map((v) => { const top = q.clone().lerp(e, u), tip = q.clone().lerp(e, 0.5).add(V(0, -0.52, 0)); return tip.lerp(top, v); }));
    b.cloth(rows, () => WINDS[i % 4], 0.05, (_i, j) => 1 - j);
  }
}


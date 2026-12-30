import * as THREE from 'three';
import type { Tone } from '../desert/structures';
import { stem, stone, tone } from '../desert/structures';
import { healerSign } from '../town/props';
import { awning, counter, house, onWall } from '../town/houses';
import { doorOn, lantern, spire, V, windowOn, type TownBuilder } from '../town/craft';
import { CLIFF, EMBER, FLAME, GLASS, PLAIN } from '../town/surfaces';
import { leafBall } from '../jungle/structures';
import { archFace, archStones, archWall, archWindow, BRASS, brick, cog, COPPER, cut, DARK, deal, dial, facing, gauge, hand, IRON, oak, paint, pipe, rivets, ROOFS, RUST, spun, STEEL, valve, type RoofName } from './kit';

/** What people built in the Winding Vale, from the workshops round the square to the great clock tower. */

const TAU = Math.PI * 2;
const WASH: Tone[] = [[1.06, 1.0, 0.86], [1.05, 0.70, 0.55], [1.10, 0.92, 0.62], [0.86, 0.93, 0.92], [1.0, 0.82, 0.72]];

// ------------------------------------------------------------------------------------------------
// Houses
// ------------------------------------------------------------------------------------------------

export type Trade = 'healer' | 'shop' | 'clocks' | 'bakery' | 'home';
export interface Workshop { w: number; d: number; storeys: 1 | 2 | 3; paint: number; roof: RoofName; trade: Trade; wash: number; hours: number }
/** A timbered house with a clock in its gable, cogwheels on its walls and a copper pipe or two. Front to +z. */
export function workshop(b: TownBuilder, o: Workshop): void {
  const half = o.w / 2 - 0.5, front = o.d / 2 - 0.62, back = -o.d / 2 + 0.4, trim = tone(o.paint, 0.55), up = [2.55, 2.1, 1.95].slice(0, o.storeys), jetty = o.storeys > 1 ? 0.2 : 0;
  const top = 0.47 + up.reduce((s, v) => s + v + 0.08, -0.08), ridge = top + half * 1.02, wide = half > 3;
  const win = (x: number, w = 0.85): { x: number; y: number; w: number; h: number; kind: 'window'; flowers: boolean } => ({ x, y: 0.72, w, h: 1.0, kind: 'window', flowers: o.trade === 'home' && b.rnd() < 0.5 });
  house(b, {
    half, front, back, foot: 0.42, storeys: up, jetty, ridge, over: 0.5, roof: ROOFS[o.roof], trim, door: trim, wash: WASH[o.wash % WASH.length],
    frontHoles: [[{ x: 0, y: 0.3, w: 1.15, h: 2.05, kind: 'door' }, { x: -half + 1.0, y: 0.78, w: 1.1, h: 1.05, kind: 'window' }, { x: half - 1.0, y: 0.78, w: 1.1, h: 1.05, kind: 'window' }], ...up.slice(1).map(() => (wide ? [win(-half + 1.0), win(0), win(half - 1.0)] : [win(-half + 1.0), win(half - 1.0)]))],
    sideHoles: up.map(() => [win(-(front - back) / 4), win((front - back) / 4)]),
    chimney: { x: -half * 0.5, z: back * 0.45, w: 0.85 }, lamp: 1.12,
  });
  const out = front + jetty * (o.storeys > 1 ? o.storeys : 0);
  b.moved(0, top + half * 0.42, out + 0.02, 0, () => dial(b, half * 0.20 + 0.06, o.hours, BRASS, 0.7));
  // cogwheels that catch each other, on the wall between the storeys
  const y = 0.47 + up[0] + 0.02, z = front + 0.14;
  if (b.fine || o.trade !== 'home') for (const s of o.trade === 'home' ? [1] : [-1, 1]) {
    b.moved(s * (half - 0.35), y, z + jetty, 0, () => {
      cog(b, { r: 0.52, teeth: 16, thick: 0.10, flat: true });
      spun(b, -s * 0.76, 0.18, 0.0, 0, () => cog(b, { r: 0.26, teeth: 8, thick: 0.10, look: COPPER, flat: true, turn: 0.2 }));
      if (o.trade !== 'home') spun(b, -s * 1.13, -0.03, 0.02, 0, () => cog(b, { r: 0.165, teeth: 6, thick: 0.08, look: STEEL, flat: true, spokes: 0 }));
    });
  }
  // copper pipes up the corner and under the eaves
  const px = -half - 0.12, pz = front - 0.5;
  pipe(b, [V(px, 0.2, pz), V(px, top - 0.55, pz), V(px, top - 0.55, pz - 1.4), V(px, top - 0.1, pz - 1.4)], 0.075);
  if (b.fine) { onWall(b, 3, half + 0.1, () => { gauge(b, pz - 0.0, 1.5, 0.1, 0.13); valve(b, pz, 1.05, 0.16, 0.14); }); }
  if (o.trade === 'home') return;
  // the sign of the trade, on an iron arm over the door
  const sy = 2.95, sz = front + 0.1;
  if (o.trade === 'healer') { b.moved(half + 0.05, 0, front + 0.75, 0, () => healerSign(b, 2.2, 0.42)); }
  else {
    b.wear(IRON).box(-0.95, sy + 0.42, sz + 0.62, 0.05, 0.05, 1.3).box(-0.95, sy + 0.3, sz + 0.05, 0.05, 0.5, 0.05);
    b.within(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-0.95, sy - 0.02, sz + 0.82), () => {
      if (o.trade === 'shop') cog(b, { r: 0.33, teeth: 11, thick: 0.09, spokes: 4 });
      else if (o.trade === 'clocks') for (const s of [0, 1]) b.moved(0, 0, 0, s * Math.PI, () => dial(b, 0.36, 10.15, BRASS, 0.7));
      else { b.wear(paint([0.42, 0.20, 0.06], 0.6)); const n = 26; const at = (t: number): THREE.Vector3 => { const a = t * TAU; return V(0.36 * Math.sin(a) + 0.11 * Math.sin(2 * a + Math.PI) * 1.4, 0.26 * Math.cos(a) + 0.12 * Math.cos(3 * a) - 0.02, 0.04 * Math.sin(3 * a)); }; for (let i = 0; i < n; i++) b.pole(at(i / n), at((i + 1) / n), 0.055, 0.055, 7, false); }
    });
    awning(b, -half + 0.1, -0.75, front + 0.06, 2.5, front + 1.0, 2.12, tone(o.paint, 0.9));
    awning(b, 0.75, half - 0.1, front + 0.06, 2.5, front + 1.0, 2.12, tone(o.paint, 0.9));
  }
  if (o.trade === 'bakery' && b.fine) for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, x = s * (half - 1.0) + (b.rnd() - 0.5) * 0.7; b.wear(paint([0.46, 0.22, 0.07], 0.7)); b.lathe(x, front + 0.2, [[0.001, 1.22], [0.11, 1.25], [0.12, 1.31], [0.001, 1.38]], 9); }
  if (o.trade === 'clocks') for (let i = 0; i < 3; i++) b.moved((i - 1) * 1.7 + 0.85, 3.05 + 1.2, front + jetty + 0.06, 0, () => { if (i < 2) dial(b, 0.24, 1.6 + i * 3.37, i ? COPPER : BRASS, 0.5); });
}

/** The little station: a waiting room under a roof on iron columns, with the station clock. Front to +z. */
export function station(b: TownBuilder, w: number, d: number, colour: number): void {
  const half = w / 2 - 0.25, front = d / 2 - 1.05, back = -d / 2 + 0.2, trim = tone(colour, 0.6), h = 2.7;
  b.wear(brick()).masonry(-half, half, 0, 0.75, back, front, 0, false);
  const walls: [number, number, number][] = [[0, front, half], [2, -back, half], [1, half, (front - back) / 2], [3, half, (front - back) / 2]];
  for (const [side, out, reach] of walls) onWall(b, side, out, () => b.moved(side % 2 ? (side === 1 ? -1 : 1) * ((front + back) / 2) : 0, 0, 0, 0, () => {
    b.wear({ layer: PLAIN, tint: [0.46, 0.40, 0.29], rough: 0.8, weather: 0.1 }).panel(-reach, reach, 0.75, h, -0.02);
    for (let i = 0; i <= Math.round(reach * 2 / 0.9); i++) { const x = -reach + (reach * 2 * i) / Math.round(reach * 2 / 0.9); b.wear(paint(trim, 0.6)).box(x, h / 2 + 0.38, 0.03, 0.1, h - 0.75, 0.1); }
    b.wear(paint(trim, 0.6)).box(0, 0.78, 0.05, reach * 2 + 0.1, 0.09, 0.14).box(0, h - 0.06, 0.05, reach * 2 + 0.1, 0.14, 0.14);
    if (side === 0) { doorOn(b, { x: 0, y: 0.1, w: 1.0, h: 2.0, kind: 'door' }, trim, 0); for (const s of [-1, 1]) windowOn(b, { x: s * (half * 0.6), y: 1.0, w: 0.95, h: 1.15, kind: 'window' }, trim, 0.08); }
    else windowOn(b, { x: 0, y: 1.0, w: 0.9, h: 1.15, kind: 'window' }, trim, 0.08);
  }));
  // roof: green copper on iron brackets, out over the platform
  const e = 0.35, x1 = half + 0.6, z0 = back - 0.45, z1 = d / 2 + 0.75, y0 = h + 0.12, mid = (z0 + z1) / 2 - 0.4, y1 = h + 1.35;
  b.wear({ layer: 4, tint: ROOFS.patina.tint, weather: 0.3 });
  b.quad(V(-x1, y0, z1), V(x1, y0, z1), V(x1 - 0.7, y1, mid), V(-x1 + 0.7, y1, mid));
  b.quad(V(x1, y0, z0), V(-x1, y0, z0), V(-x1 + 0.7, y1, mid), V(x1 - 0.7, y1, mid));
  b.quad(V(x1, y0, z1), V(x1, y0, z0), V(x1 - 0.7, y1, mid), V(x1 - 0.7, y1, mid));
  b.quad(V(-x1, y0, z0), V(-x1, y0, z1), V(-x1 + 0.7, y1, mid), V(-x1 + 0.7, y1, mid));
  b.wear(deal(b, 0.6)).quad(V(-x1, y0 - 0.05, z0), V(x1, y0 - 0.05, z0), V(x1, y0 - 0.05, z1), V(-x1, y0 - 0.05, z1));
  b.wear(paint(trim, 0.6)).box(0, y0 - 0.02, z1, x1 * 2, 0.18, 0.07).box(x1, y0 - 0.02, (z0 + z1) / 2, 0.07, 0.18, z1 - z0).box(-x1, y0 - 0.02, (z0 + z1) / 2, 0.07, 0.18, z1 - z0);
  if (b.fine) for (let i = 0; i < 26; i++) { const x = -x1 + ((i + 0.5) / 26) * x1 * 2; b.wear(paint([0.46, 0.40, 0.29], 0.7)).box(x, y0 - 0.17, z1, 0.14, 0.16 + 0.05 * (i % 2), 0.03); }
  for (const s of [-1, 0, 1]) if (s || w > 9) ironColumn(b, s * (half + 0.2), z1 - e, y0 - 0.1);
  b.moved(half * 0.0, y0 + 0.62, z1 - 0.55, 0, () => { b.wear(cut()).box(0, 0, -0.12, 1.15, 1.15, 0.2); dial(b, 0.44, 0.933, BRASS, 0.9); });
  lantern(b, -half * 0.55, 2.2, z1 - 0.7, 0); lantern(b, half * 0.55, 2.2, z1 - 0.7, 0);
  b.wear(IRON).box(-half * 0.55, 2.55, z1 - 0.7, 0.014, 0.5, 0.014).box(half * 0.55, 2.55, z1 - 0.7, 0.014, 0.5, 0.014);
}
function ironColumn(b: TownBuilder, x: number, z: number, h: number): void {
  b.wear(paint([0.05, 0.11, 0.085], 0.45)).lathe(x, z, [[0.17, 0], [0.17, 0.18], [0.10, 0.28], [0.065, 0.5], [0.058, h - 0.55], [0.10, h - 0.42], [0.075, h - 0.35], [0.16, h - 0.06], [0.16, h]], 10);
  if (b.fine) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = (i / 6) * 1.57, c = ((i + 1) / 6) * 1.57; b.pole(V(x + s * (1 - Math.cos(a)) * 0.6, h - 0.62 + Math.sin(a) * 0.56, z), V(x + s * (1 - Math.cos(c)) * 0.6, h - 0.62 + Math.sin(c) * 0.56, z), 0.025, 0.025, 5, false); }
}

// ------------------------------------------------------------------------------------------------
// The railway
// ------------------------------------------------------------------------------------------------

/** Sleepers and rails along x, `long` metres of them. */
export function track(b: TownBuilder, long: number): void {
  const n = b.fine ? Math.round(long / 0.62) : Math.round(long / 1.5);
  for (let i = 0; i < n; i++) { b.wear(oak(b, 0.62)); b.box(-long / 2 + ((i + 0.5) * long) / n, 0.055, (b.rnd() - 0.5) * 0.05, b.fine ? 0.24 : 0.4, 0.13, 2.1); }
  for (const s of [-1, 1]) { b.wear(IRON).box(0, 0.15, s * 0.62, long, 0.09, 0.09); b.wear(STEEL).box(0, 0.205, s * 0.62, long, 0.035, 0.06); }
}
function wheel(b: TownBuilder, x: number, z: number, r: number, spokes: number, rim: Tone): void {
  b.moved(x, r + 0.22, z, z < 0 ? Math.PI : 0, () => {
    const n = b.fine ? 26 : 12;
    facing(b, 0, 0, 0, () => { b.wear(STEEL).lathe(0, 0, [[r, -0.05], [r, 0.05], [r * 0.9, 0.055]], n); b.wear(paint(rim, 0.5)).lathe(0, 0, [[r * 0.9, 0.055], [r * 0.8, 0.05], [r * 0.8, -0.03]], n); b.wear(DARK).lathe(0, 0, [[r * 0.82, -0.03], [0.001, -0.03]], n); });
    for (let i = 0; i < spokes; i++) spun(b, 0, 0, 0.02, (i / spokes) * TAU, () => { b.wear(paint(rim, 0.5)).box(0, r * 0.45, 0, r * 0.09, r * 0.8, 0.045); });
    b.wear(BRASS).pole(V(0, 0, -0.05), V(0, 0, 0.09), r * 0.17, r * 0.14, 10);
  });
}
const barrel = (b: TownBuilder, x0: number, x1: number, y: number, profile: [number, number][], n = 26): void => { b.within(new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(x0, y, 0), () => { b.lathe(0, 0, profile.map(([r, t]) => [r, t * (x1 - x0)]), n); }); };

/** Old Punctual, front to +x: 5.4 m from her buffers to the back of the cab; the middle of the cab's floor at the origin. */
export function engine(b: TownBuilder): void {
  const GREEN: Tone = [0.030, 0.115, 0.070], RED: Tone = [0.36, 0.035, 0.022];
  for (const s of [-1, 1]) {
    for (const x of [0.75, 2.1]) wheel(b, x, s * 0.72, 0.56, 10, RED);
    wheel(b, 3.55, s * 0.72, 0.32, 8, RED);
    b.wear(STEEL).box(1.42, 0.62, s * 0.86, 1.75, 0.09, 0.05).box(2.75, 0.78, s * 0.90, 1.3, 0.06, 0.05);
    b.wear(paint([0.07, 0.07, 0.075], 0.4)).pole(V(3.1, 0.80, s * 0.84), V(3.85, 0.80, s * 0.84), 0.19, 0.19, 14);
    b.wear(BRASS).pole(V(3.84, 0.80, s * 0.84), V(3.9, 0.80, s * 0.84), 0.21, 0.21, 14);
    // running board
    b.wear(paint(RED, 0.5)).box(2.0, 1.0, s * 0.80, 4.2, 0.06, 0.36);
    if (b.fine) { b.wear(BRASS); for (const x of [1.25, 2.4, 3.5]) b.pole(V(x, 1.7, s * 0.66), V(x, 1.7, s * 0.78), 0.02, 0.02, 5); b.pole(V(0.95, 1.7, s * 0.78), V(3.85, 1.7, s * 0.78), 0.018, 0.018, 6); }
  }
  b.wear(IRON).box(1.8, 0.78, 0, 4.6, 0.26, 1.0);
  b.wear(paint(GREEN, 0.34)); barrel(b, 0.75, 3.15, 1.72, [[0.62, 0], [0.62, 1]]);
  b.wear(IRON); barrel(b, 3.15, 4.0, 1.72, [[0.64, 0], [0.64, 0.92], [0.56, 0.98], [0.001, 1]]);
  b.wear(BRASS); for (const x of [0.78, 1.55, 2.35, 3.12]) barrel(b, x, x + 0.07, 1.72, [[0.62, 0], [0.645, 0.1], [0.645, 0.9], [0.62, 1]]);
  // the smoke box door with its handle and number
  b.within(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(4.01, 1.72, 0), () => { facing(b, 0, 0, 0, () => { b.wear(paint([0.09, 0.09, 0.095], 0.4)).lathe(0, 0, [[0.46, 0], [0.42, 0.05], [0.001, 0.09]], 22); }); b.wear(BRASS).box(0, 0, 0.11, 0.34, 0.04, 0.04).pole(V(0, 0, 0.06), V(0, 0, 0.16), 0.05, 0.04, 10); });
  // chimney, dome, whistle
  b.wear(IRON).lathe(3.6, 0, [[0.26, 2.28], [0.19, 2.42], [0.18, 2.95]], 18); b.wear(COPPER).lathe(3.6, 0, [[0.18, 2.92], [0.28, 3.10], [0.29, 3.18], [0.24, 3.20], [0.2, 3.05]], 18);
  b.wear(BRASS).lathe(2.1, 0, [[0.32, 2.26], [0.27, 2.40], [0.27, 2.60], [0.20, 2.76], [0.001, 2.84]], 18);
  b.lathe(1.15, 0, [[0.05, 2.3], [0.05, 2.5], [0.08, 2.52], [0.08, 2.72], [0.001, 2.80]], 9);
  // lamp, buffers, cow catcher
  b.wear(BRASS).box(4.08, 2.42, 0, 0.26, 0.30, 0.26); b.wear({ layer: FLAME, tint: [1.0, 0.62, 0.26], weather: 0 }).box(4.22, 2.42, 0, 0.02, 0.2, 0.2);
  b.lights.push(b.world(V(4.4, 2.42, 0)));
  b.wear(paint(RED, 0.5)).box(4.15, 0.86, 0, 0.14, 0.3, 1.7);
  for (const s of [-1, 1]) { b.wear(STEEL).pole(V(4.2, 0.88, s * 0.62), V(4.42, 0.88, s * 0.62), 0.05, 0.05, 8); b.wear(IRON).pole(V(4.42, 0.88, s * 0.62), V(4.47, 0.88, s * 0.62), 0.15, 0.15, 14); }
  b.wear(paint(RED, 0.5)); for (let i = 0; i < 9; i++) { const z = (i / 8 - 0.5) * 1.5; b.timber(V(4.18, 0.7, z), V(4.18 + 0.62 * (1 - Math.abs(z) * 0.9), 0.26, z * 0.96), V(1, 0.6, 0), 0.06, 0.05); }
  // the cab
  b.wear(paint(GREEN, 0.4));
  for (const s of [-1, 1]) { b.box(0.05, 1.45, s * 0.88, 1.5, 0.95, 0.06); for (const x of [-0.66, 0.76]) b.box(x, 2.35, s * 0.88, 0.09, 0.95, 0.06); b.box(0.05, 2.76, s * 0.88, 1.5, 0.14, 0.06); }
  b.box(0.78, 1.75, 0, 0.06, 1.6, 1.76); b.wear({ layer: GLASS, metres: 2, tint: [0.7, 0.7, 0.7], weather: 0 }); for (const s of [-1, 1]) { const x = 0.82, y = 2.42, z = s * 0.55, q = 0.19; b.quad(V(x, y - q, z + q), V(x, y - q, z - q), V(x, y + q, z - q), V(x, y + q, z + q)); }
  b.wear(IRON).box(0.05, 1.0, 0, 1.55, 0.08, 1.8);
  b.wear({ layer: EMBER, tint: [1.0, 0.30, 0.05], weather: 0 }).box(0.72, 1.35, 0, 0.03, 0.26, 0.36);
  const rows = Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - 0.5) * 1.5, z = Math.sin(a) * 1.5 * 0.86, y = 2.80 + (Math.cos(a) - Math.cos(0.75)) * 0.95; return [V(-0.95, y, z), V(1.05, y, z)]; });
  b.wear(paint([0.07, 0.07, 0.075], 0.6)).skin(rows, 1, 1).skin([...rows].reverse(), 1, 1);
}
/** Her tender with the coal, and one carriage with lamps in it; the coupling to the engine at x = 0, running to -x. */
export function carriages(b: TownBuilder, many = 1): void {
  const GREEN: Tone = [0.030, 0.115, 0.070], RED: Tone = [0.36, 0.035, 0.022], PLUM: Tone = [0.155, 0.030, 0.034];
  for (const s of [-1, 1]) for (const x of [-0.6, -1.65]) wheel(b, x, s * 0.72, 0.36, 8, RED);
  b.wear(IRON).box(-1.1, 0.72, 0, 2.0, 0.2, 1.0);
  b.wear(paint(GREEN, 0.4)).box(-1.1, 1.35, 0, 1.95, 0.95, 1.78);
  b.wear(BRASS).box(-1.1, 1.82, 0, 2.0, 0.05, 1.84);
  for (let i = 0; i < (b.fine ? 46 : 10); i++) { b.wear(paint([0.018, 0.018, 0.021], 0.35)); const s = 0.12 + b.rnd() * 0.13, x = -1.1 + (b.rnd() - 0.5) * 1.6, z = (b.rnd() - 0.5) * 1.4, y = 1.84 + 0.42 * (1 - (z / 0.8) ** 2) * b.rnd(); b.moved(x, y, z, b.rnd() * 6, () => b.box(0, 0, 0, s, s * 0.8, s * 1.2)); }
  for (let c = 0; c < many; c++) {
    const L = 5.6, x0 = -2.45 - L / 2 - c * (L + 0.4);
    for (const s of [-1, 1]) for (const x of [-1.9, -1.25, 1.25, 1.9]) wheel(b, x0 + x, s * 0.72, 0.32, 8, RED);
    b.wear(IRON).box(x0, 0.76, 0, L, 0.18, 1.2);
    b.wear(paint(PLUM, 0.35)).box(x0, 1.32, 0, L, 0.94, 1.9).box(x0, 2.66, 0, L, 0.18, 1.9);
    const n = 6;
    for (let i = 0; i <= n; i++) { b.wear(paint(PLUM, 0.35)).box(x0 - L / 2 + 0.05 + ((L - 0.1) * i) / n, 2.2, 0, 0.14, 0.9, 1.9); }
    for (const s of [-1, 1]) {
      b.moved(x0, 0, s * 0.93, s < 0 ? Math.PI : 0, () => {
        for (let i = 0; i < n; i++) { const w = (L - 0.1) / n, x = -L / 2 + 0.05 + (i + 0.5) * w; b.wear({ layer: GLASS, metres: b.rnd() * 6, tint: [0.8, 0.8, 0.8], weather: 0 }); const u = (p: number, q: number): void => b.vertex(V(x + (p - 0.5) * w, 1.78 + q * 0.8, -0.02), V(0, 0, 1), p, q); u(0, 0); u(1, 0); u(1, 1); u(0, 0); u(1, 1); u(0, 1); if (b.fine) b.wear(BRASS).box(x, 1.79, 0.02, w - 0.14, 0.03, 0.03); }
        b.wear(BRASS).box(0, 1.72, 0.03, L, 0.035, 0.03).box(0, 0.92, 0.03, L, 0.035, 0.03);
        b.panes.push({ at: b.world(V(0, 2.1, 0.1)), before: b.world(V(0, 2.1, 1.1)), lit: 1.4 });
      });
    }
    b.wear({ layer: PLAIN, tint: [0.34, 0.30, 0.24], rough: 0.7, weather: 0.2 }); const rows = Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - 0.5) * 1.7, z = Math.sin(a) * 1.42, y = 2.74 + (Math.cos(a) - Math.cos(0.85)) * 0.9; return [V(x0 - L / 2 - 0.15, y, z), V(x0 + L / 2 + 0.15, y, z)]; });
    b.skin(rows, 1, 1).skin([...rows].reverse(), 1, 1);
    b.wear(BRASS); for (const x of [-1.6, 0, 1.6]) b.lathe(x0 + x, 0, [[0.10, 3.02], [0.10, 3.15], [0.16, 3.18], [0.001, 3.28]], 8);
  }
}

/** The mouth of a railway tunnel in a front of brick, looking to +z, with a cogwheel for its keystone. */
export function tunnel(b: TownBuilder, w = 4.4, h = 4.7, deep = 6): void {
  const W = w / 2 + 2.3, H = h + 1.5, r = w / 2, y0 = h - r;
  archWall(b, -W, W, H, w, h, brick());
  archStones(b, w, h, 0.62, 0.5, cut);
  for (const s of [-1, 1]) { b.wear(cut(0.92)).masonry(s > 0 ? W - 0.55 : -W - 0.35, s > 0 ? W + 0.35 : -W + 0.55, 0, H + 0.1, -0.5, 0.38); b.wear(cut()).box(s * (W - 0.1), H + 0.2, -0.06, 1.15, 0.22, 1.15); b.wear(cut(1.04)).lathe(s * (W - 0.1), -0.06, [[0.34, H + 0.3], [0.42, H + 0.55], [0.30, H + 0.85], [0.001, H + 0.98]], 12); }
  b.wear(cut()).box(0, H + 0.02, 0.02, W * 2, 0.26, 0.5).box(0, H + 0.24, -0.06, W * 2, 0.22, 0.75);
  // the bore
  b.wear({ ...brick(0.34), weather: 0 });
  const n = b.fine ? 14 : 7;
  for (const s of [-1, 1]) { const A = V(s * r, 0, 0), B = V(s * r, 0, -deep), C = V(s * r, y0, -deep), D = V(s * r, y0, 0); if (s > 0) b.quad(B, A, D, C); else b.quad(A, B, C, D); }
  for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * Math.PI, c = ((i + 1) / n - 0.5) * Math.PI, p = (q: number, z: number): THREE.Vector3 => V(Math.sin(q) * r, y0 + Math.cos(q) * r, z); b.quad(p(c, 0), p(a, 0), p(a, -deep), p(c, -deep)); }
  archFace(b, w, h, -deep, DARK);
  b.moved(0, h + 0.62, 0.18, 0, () => cog(b, { r: 0.62, teeth: 14, thick: 0.14, flat: true }));
  for (const s of [-1, 1]) lantern(b, s * (r + 0.95), 2.55, 0.42, 0.42);
}
/** The front of a heap of rock with an opening `r` wide on each side and `top` high in the middle: down to the ground beside it, down to its arch above it. */
export function heapFront(b: TownBuilder, edge: THREE.Vector3[], r: number, top: number, out = 0.25): void {
  const at = (x: number): number => { for (let i = 1; i < edge.length; i++) if (x <= edge[i].x) return THREE.MathUtils.lerp(edge[i - 1].y, edge[i].y, (x - edge[i - 1].x) / (edge[i].x - edge[i - 1].x)); return edge[edge.length - 1].y; };
  const y0 = top - r, xs = [...edge.map((p) => p.x), ...Array.from({ length: b.fine ? 17 : 9 }, (_, i, l = b.fine ? 16 : 8) => (i / l * 2 - 1) * r * 0.999), -r * 1.001, r * 1.001].sort((a, c) => a - c);
  b.skin(xs.map((x) => { const y = at(x), low = Math.abs(x) < r ? y0 + Math.sqrt(r * r - x * x) : -0.3, k = Math.min(1, Math.abs(x) / r) ** 6 * out; return [V(x, Math.min(low, y - 0.05), k), V(x, (Math.min(low, y - 0.05) + y) / 2, k * 1.4), V(x, y, 0)]; }), 1, 1);
}
/** Grown-over rock heaped up round a tunnel's mouth, as wide as `w` and as deep as `d` (towards -z). */
export function bank(b: TownBuilder, w: number, d: number, h: number, gap: number): void {
  const nx = b.fine ? 34 : 13, nz = b.fine ? 18 : 7, ph = b.rnd() * 9;
  const rows = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: nz + 1 }, (_v, j) => {
    const u = i / nx - 0.5, v = j / nz, x = u * w, k = Math.max(0, 1 - Math.abs(u * 2) ** 2.6) * Math.sqrt(Math.max(0, 1 - Math.max(0, v - 0.25) ** 2 * 1.75));
    const bump = 0.35 * Math.sin(x * 1.3 + ph) + 0.3 * Math.sin(v * 9 + x * 0.7 + ph * 2) + 0.16 * Math.sin(x * 3.1 + v * 14);
    return V(x + 0.4 * Math.sin(v * 7 + ph), Math.max(-0.3, h * k + bump * k * 0.8 - 0.2), -v * d + (j ? 0 : 0) + (j === 0 ? 0 : 0.35 * Math.sin(x * 1.7 + ph)));
  }));
  b.wear({ layer: CLIFF, metres: 5.5, tint: b.fine ? [0.98, 0.92, 0.80] : [0.62, 0.74, 0.34], weather: 0.95 });
  b.skin(rows, 1, 1);
  b.moved(0, 0, -0.35, 0, () => heapFront(b, rows.map((r) => r[0]), 2.6, 5.4, 0)); // behind the brick
  for (let i = 0; i < (b.fine ? 14 : 5); i++) { const s = i % 2 ? 1 : -1, x = s * (gap + 0.3 + b.rnd() * (w / 2 - gap - 0.4)); b.moved(x, -0.1, 0.4 + b.rnd() * 1.1, b.rnd() * 6, () => stone(b, 0.4 + b.rnd() * 0.75, 0.75, [0.98, 0.90, 0.76], 0.7)); }
}
/** Two beams across the end of the rails. */
export function bufferStop(b: TownBuilder): void {
  for (const s of [-1, 1]) { b.wear(oak(b, 0.7)); b.timber(V(-0.1, 0, s * 0.62), V(-0.1, 1.05, s * 0.62), V(1, 0, 0), 0.2, 0.2).timber(V(-1.1, 0.1, s * 0.62), V(-0.15, 0.95, s * 0.62), V(0, 0, s), 0.16, 0.14); }
  b.wear(paint([0.40, 0.04, 0.025], 0.6)).box(0.03, 0.92, 0, 0.2, 0.3, 1.9);
}

// ------------------------------------------------------------------------------------------------
// The square and the canal
// ------------------------------------------------------------------------------------------------

/** The foot of the armillary sphere: three round steps and a stem of brass. */
export function armillaryFoot(b: TownBuilder, r: number): void {
  b.wear(cut()).lathe(0, 0, [[r, 0], [r, 0.20], [r * 0.80, 0.21], [r * 0.80, 0.42], [r * 0.60, 0.43], [r * 0.60, 0.64], [r * 0.42, 0.65]], 32);
  b.wear(cut(1.05)).lathe(0, 0, [[r * 0.42, 0.64], [r * 0.34, 0.78], [r * 0.24, 0.95], [r * 0.22, 1.25], [r * 0.32, 1.38], [r * 0.32, 1.46], [0.001, 1.48]], 20);
  b.wear(BRASS).lathe(0, 0, [[0.30, 1.46], [0.16, 1.60], [0.10, 1.80], [0.09, 2.0]], 14);
  // the fork that holds the outer ring
  const R = r * 0.84, y = 1.98 + R, n = b.fine ? 22 : 9;
  for (let i = 0; i < n; i++) { const a = Math.PI * (0.5 + i / n), c = Math.PI * (0.5 + (i + 1) / n); const p = (q: number): THREE.Vector3 => V(Math.sin(q - Math.PI / 2 - Math.PI / 2 + Math.PI) * (R + 0.09), y - Math.cos(q - Math.PI) * (R + 0.09), 0); b.pole(p(a), p(c), 0.055, 0.055, 7, false); }
  for (const s of [-1, 1]) b.lathe(s * (R + 0.09), 0, [[0.001, y - 0.12], [0.11, y], [0.001, y + 0.12]], 10);
}
/** One flat ring of the sphere, round the origin in the x-y plane, with a star or a planet on it. */
export function armillaryRing(b: TownBuilder, r: number, look = BRASS, ball: Tone | null = null, wide = 0.16): void {
  facing(b, 0, 0, 0, () => { b.wear(look).lathe(0, 0, [[r, -wide / 2], [r, wide / 2], [r - 0.05, wide / 2], [r - 0.05, -wide / 2], [r, -wide / 2]], b.fine ? 56 : 40, { smooth: true }); });
  if (b.fine) for (let i = 0; i < 24; i++) spun(b, 0, 0, 0, (i / 24) * TAU, () => { b.wear(IRON).box(0, r + 0.004, 0, 0.02, 0.01, wide * (i % 6 ? 0.45 : 0.9)); });
  if (ball) b.wear(paint(ball, 0.3)).lathe(r - 0.02, 0, [[0.001, -0.15], [0.11, -0.09], [0.15, 0], [0.11, 0.09], [0.001, 0.15]], 14);
}
export function armillaryCore(b: TownBuilder, r: number): void {
  b.wear(BRASS).lathe(0, 0, [[0.001, -r], [r * 0.7, -r * 0.7], [r, 0], [r * 0.7, r * 0.7], [0.001, r]], 20);
  for (let i = 0; i < 12; i++) spun(b, 0, 0, 0, (i / 12) * TAU, () => { b.wear(BRASS); b.pole(V(0, r * 0.8, 0), V(0, r * (i % 2 ? 1.45 : 1.8), 0), r * 0.13, 0.004, 6); });
}

/** Cogwheels, springs and hands for sale under striped cloth. Faces west. */
export function gearStall(b: TownBuilder, w: number, d: number, colour: number): void {
  const z = d / 2;
  b.moved(0, 0, 0, -Math.PI / 2, () => {
    counter(b, 0, 0.3, w, [0.9, 0.62, 0.42]);
    for (const i of [-1, 1]) for (const j of [-1, 1]) { b.wear(IRON); b.pole(V((i * w) / 2, 0, j * z), V((i * w) / 2, j > 0 ? 2.15 : 2.6, j * z), 0.045, 0.04, 8); }
    awning(b, -w / 2 - 0.15, w / 2 + 0.15, -z - 0.05, 2.62, z + 0.2, 2.12, tone(colour, 0.8));
    const looks = [BRASS, COPPER, STEEL];
    for (let i = 0; i < (b.fine ? 14 : 5); i++) { const x = -w / 2 + 0.3 + b.rnd() * (w - 0.6), q = 0.10 + b.rnd() * 0.12; b.within(new THREE.Matrix4().makeRotationX(-Math.PI / 2 + 0.05).setPosition(x, 1.04 + (i % 3) * 0.03, 0.12 + b.rnd() * 0.4), () => cog(b, { r: q, teeth: 9 + Math.floor(b.rnd() * 6), thick: 0.035, look: looks[i % 3], spokes: 4 })); }
    // the big ones hang behind the counter
    b.wear(oak(b)); b.box(0, 1.95, -z + 0.12, w - 0.1, 0.08, 0.06);
    for (let i = 0; i < 3; i++) b.moved((i - 1) * (w * 0.3), 1.62 - (i % 2) * 0.12, -z + 0.2, 0, () => cog(b, { r: 0.30 - (i % 2) * 0.06, teeth: 14, thick: 0.05, look: looks[i], flat: false }));
  });
}
/** A bench full of clocks that somebody is still mending. Long side along z. */
export function clockTable(b: TownBuilder, w: number, d: number): void {
  b.wear(oak(b, 0.95)); for (let i = 0; i < 4; i++) { b.wear(oak(b)); b.box(-w / 2 + ((i + 0.5) * w) / 4, 0.86, 0, w / 4 - 0.012, 0.08, d); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) { b.wear(oak(b, 0.8)); b.timber(V(x * (w / 2 - 0.12), 0, z * (d / 2 - 0.15)), V(x * (w / 2 - 0.12), 0.84, z * (d / 2 - 0.15)), V(x, 0, 0), 0.13, 0.13); }
  const n = b.fine ? 7 : 4;
  for (let i = 0; i < n; i++) {
    const z = -d / 2 + 0.3 + ((d - 0.6) * i) / (n - 1), x = (i % 2 ? 0.28 : -0.30), h = 0.32 + b.rnd() * 0.28, c: Tone = ([[0.10, 0.045, 0.02], [0.05, 0.09, 0.13], [0.16, 0.03, 0.025], [0.09, 0.075, 0.04]] as Tone[])[i % 4], t = b.rnd() * 12;
    b.moved(x, 0.9, z, 0.2 - b.rnd() * 0.4, () => {
      b.wear(paint(c, 0.4)).box(0, h / 2, 0, 0.18, h, h * 0.8).box(0, 0.02, 0, 0.24, 0.05, h * 0.95);
      b.wear(BRASS).lathe(0, 0, [[0.06, h], [0.03, h + 0.05], [0.001, h + 0.10]], 8);
      for (const s of [0, 1]) b.moved((s ? -1 : 1) * 0.09, h * 0.58, 0, s ? -Math.PI / 2 : Math.PI / 2, () => dial(b, h * 0.27, t, BRASS, 0.3));
    });
  }
  if (b.fine) for (let i = 0; i < 12; i++) b.within(new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition((b.rnd() - 0.5) * (w - 0.3), 0.92, (b.rnd() - 0.5) * (d - 0.3)), () => cog(b, { r: 0.05 + b.rnd() * 0.05, teeth: 8, thick: 0.02, spokes: 0, look: i % 2 ? BRASS : STEEL }));
}

/** Wall of the canal along x, its top at the origin and the water towards +z; an iron rail stands on it. */
export function quay(b: TownBuilder, long: number, rail: boolean): void {
  b.wear(brick(0.92)).masonry(-long / 2, long / 2, -2.0, -0.02, -0.7, 0.42, 0, false);
  const n = b.fine ? Math.round(long / 1.05) : 1;
  for (let i = 0; i < n; i++) { b.wear(cut(0.88 + b.rnd() * 0.2)); b.box(-long / 2 + ((i + 0.5) * long) / n, 0.04, -0.12, long / n - (b.fine ? 0.012 : 0), 0.18, 1.2); }
  if (!rail) return;
  const posts = Math.max(2, Math.round(long / 2.2) + 1);
  for (let i = 0; i < posts; i++) { const x = -long / 2 + 0.12 + ((long - 0.24) * i) / (posts - 1); b.wear(IRON).lathe(x, -0.1, [[0.09, 0.12], [0.05, 0.2], [0.035, 0.3], [0.035, 0.95], [0.06, 1.0]], 8); b.wear(BRASS).lathe(x, -0.1, [[0.05, 1.0], [0.075, 1.06], [0.001, 1.14]], 8); }
  b.wear(IRON).box(0, 0.92, -0.1, long - 0.2, 0.045, 0.045).box(0, 0.36, -0.1, long - 0.2, 0.03, 0.03);
  if (b.fine) for (let i = 0; i < Math.round(long / 0.17); i++) b.box(-long / 2 + 0.2 + i * 0.17, 0.63, -0.1, 0.018, 0.55, 0.018, 'yY');
}
/** A humped look without a hump: two arches of cut stone under a level road. Runs along z. */
export function stoneBridge(b: TownBuilder, w: number, d: number): void {
  const n = b.fine ? Math.round(d / 0.55) : 3;
  for (let i = 0; i < n; i++) for (let j = 0; j < (b.fine ? 5 : 1); j++) { b.wear(cut(0.84 + b.rnd() * 0.26)); const q = b.fine ? w / 5 : w; b.box(-w / 2 + (j + 0.5) * q, -0.075, -d / 2 + ((i + 0.5) * d) / n, q - 0.012, 0.17, d / n - 0.012); }
  for (const s of [-1, 1]) b.moved(s * (w / 2 + 0.05), 0, 0, (s * Math.PI) / 2, () => {
    // the side of the bridge: an arch in brick over the water
    b.moved(0, -2.0, 0.12, 0, () => { archWall(b, -d / 2, d / 2, 2.0, 5.6, 2.8 - 1.12, brick(0.95)); });
    b.wear(cut()).box(0, 0.02, 0.08, d, 0.2, 0.42);
    b.wear(brick()).masonry(-d / 2, d / 2, 0.1, 0.78, -0.12, 0.2, 0, false);
    const m = b.fine ? Math.round(d / 0.95) : 1; for (let i = 0; i < m; i++) { b.wear(cut(0.92 + b.rnd() * 0.2)); b.box(-d / 2 + ((i + 0.5) * d) / m, 0.84, 0.04, d / m - 0.012, 0.13, 0.5); }
    for (const e of [-1, 1]) { b.wear(cut()).box(e * (d / 2 - 0.28), 0.55, 0.04, 0.62, 1.1, 0.62).box(e * (d / 2 - 0.28), 1.14, 0.04, 0.76, 0.12, 0.76); }
    b.moved(0, 0.44, 0.24, 0, () => cog(b, { r: 0.24, teeth: 12, thick: 0.06, flat: true }));
  });
  b.wear(brick(0.5)).quad(V(-w / 2, -0.35, -d / 2), V(w / 2, -0.35, -d / 2), V(w / 2, -0.35, d / 2), V(-w / 2, -0.35, d / 2));
}
/** Plates of iron between two riveted girders. Runs along z. */
export function ironBridge(b: TownBuilder, w: number, d: number): void {
  const n = b.fine ? Math.round(d / 0.8) : 2;
  for (let i = 0; i < n; i++) { const k = 0.8 + b.rnd() * 0.5; b.wear(paint([0.15 * k, 0.15 * k, 0.16 * k], 0.48)).box(0, -0.03, -d / 2 + ((i + 0.5) * d) / n, w - 0.1, 0.07, d / n - 0.015); }
  for (const s of [-1, 1]) {
    const x = s * (w / 2), GREEN: Tone = [0.05, 0.125, 0.10], m = 7;
    b.wear(paint(GREEN, 0.5)).box(x, 0.02, 0, 0.14, 0.34, d).box(x, 1.02, 0, 0.14, 0.12, d);
    for (let i = 0; i <= m; i++) { const z = -d / 2 + 0.1 + ((d - 0.2) * i) / m; b.box(x, 0.55, z, 0.09, 0.95, 0.09); if (i < m) { const z1 = z + (d - 0.2) / m; b.timber(V(x, 0.18, z), V(x, 0.98, z1), V(s, 0, 0), 0.07, 0.04).timber(V(x, 0.98, z), V(x, 0.18, z1), V(s, 0, 0), 0.07, 0.04); } }
    rivets(b, V(x + s * 0.07, 0.10, -d / 2 + 0.2), V(x + s * 0.07, 0.10, d / 2 - 0.2), V(s, 0, 0), 30);
  }
}

/** A gas lamp of cast iron. Its light hangs at 2.52 m like the valley's. */
export function valeLamp(b: TownBuilder): void {
  b.wear(IRON).lathe(0, 0, [[0.20, 0], [0.20, 0.10], [0.13, 0.16], [0.12, 0.42], [0.075, 0.55], [0.055, 0.7], [0.045, 2.35], [0.08, 2.40], [0.05, 2.46], [0.05, 2.95], [0.09, 2.99], [0.001, 3.12]], 10);
  b.wear(BRASS).lathe(0, 0, [[0.125, 0.42], [0.14, 0.46], [0.10, 0.52]], 10);
  b.moved(0, 2.86, 0.03, 0, () => cog(b, { r: 0.15, teeth: 9, thick: 0.05, spokes: 4 }));
  b.wear(IRON);
  for (let i = 0; i < (b.fine ? 7 : 3); i++) { const m = b.fine ? 7 : 3, a = (i / m) * 1.57, c = ((i + 1) / m) * 1.57; b.pole(V(0, 2.45 + Math.sin(a) * 0.42, 0.05 + (1 - Math.cos(a)) * 0.36), V(0, 2.45 + Math.sin(c) * 0.42, 0.05 + (1 - Math.cos(c)) * 0.36), 0.022, 0.022, 6, false); }
  lantern(b, 0, 2.52, 0.42, 0); b.wear(IRON).box(0, 2.81, 0.42, 0.014, 0.14, 0.014);
}

// ------------------------------------------------------------------------------------------------
// The fields
// ------------------------------------------------------------------------------------------------

/** A cogwheel as high as a house that nobody ever came back for: rusty, half sunk in the ground. */
export function sunkenCog(b: TownBuilder, r: number, k: number): void {
  b.within(new THREE.Matrix4().makeRotationX(0.06 - 0.12 * b.rnd()).setPosition(0, r * 0.12, 0), () => {
    cog(b, { r, teeth: Math.round(r * 8), thick: 0.46, spokes: 5 + (k % 2), look: { ...RUST, weather: 0.6 }, hub: IRON, turn: b.rnd() });
    for (const s of [-1, 1]) facing(b, 0, 0, 0, () => { if (s > 0) b.wear({ ...RUST, tint: [0.30, 0.16, 0.08] }).lathe(0, 0, [[r * 0.98, 0.25], [r * 0.95, 0.30], [r * 0.90, 0.30], [r * 0.87, 0.25]], Math.round(r * 16)); });
  });
  for (let i = 0; i < (b.fine ? 7 : 3); i++) { const s = i % 2 ? 1 : -1; b.moved((b.rnd() - 0.5) * r * 2.2, -0.05, s * (0.35 + b.rnd() * 0.4), b.rnd() * 6, () => stone(b, 0.18 + b.rnd() * 0.28, 0.7, [0.95, 0.85, 0.68], 0.4)); }
}
/** The bearing block a turning wheel of the meadow runs in. */
export function bearing(b: TownBuilder, h: number): void {
  for (const s of [-1, 1]) { b.wear(oak(b, 0.8)); b.timber(V(-0.7, 0, s * 0.45), V(0, h, s * 0.45), V(0, 0, s), 0.2, 0.18).timber(V(0.7, 0, s * 0.45), V(0, h, s * 0.45), V(0, 0, s), 0.2, 0.18); b.wear(IRON).box(0, h, s * 0.45, 0.36, 0.3, 0.24); }
}
/** Golden trees for looks without grown ones. */
export function goldTree(b: TownBuilder, high: number): void {
  const r = b.rnd, w = high * 0.03 + 0.08, lean = (r() - 0.5) * 0.8, hue = r();
  b.wear({ layer: PLAIN, tint: [0.20, 0.145, 0.095], rough: 0.95, weather: 0 });
  stem(b, Array.from({ length: 5 }, (_, i) => { const t = i / 4; return V(lean * t * t, -0.4 + high * 0.72 * t, 0.25 * Math.sin(t * 3)); }), (t) => w * (1.5 - 0.8 * t), 8);
  const c: Tone = hue < 0.4 ? [0.62, 0.36, 0.07] : hue < 0.75 ? [0.60, 0.225, 0.06] : [0.42, 0.40, 0.10];
  for (let k = 0; k < 3; k++) { const a = r() * 6.283, q = k ? high * 0.17 : 0; leafBall(b, V(lean + Math.sin(a) * q, high * (0.72 + 0.10 * k), Math.cos(a) * q), high * (0.27 - k * 0.045), 0.68, -1, c); }
}

// ------------------------------------------------------------------------------------------------
// The foundry
// ------------------------------------------------------------------------------------------------

/** A works' hall of brick: tall arched windows, roofs like the teeth of a saw, a stack or two. Front to +z. */
export function works(b: TownBuilder, w: number, d: number, h: number, stack: number, wheel = 0): void {
  const hw = w / 2, hd = d / 2, bays = Math.max(2, Math.round(w / 3.6)), side = Math.max(2, Math.round(d / 3.8));
  b.wear(brick()).masonry(-hw, hw, -0.6, h, -hd, hd, 0, false);
  b.wear(cut(0.9)).masonry(-hw - 0.12, hw + 0.12, -0.6, 0.55, -hd - 0.12, hd + 0.12, 0);
  b.wear(cut()).box(0, h + 0.08, 0, w + 0.5, 0.3, d + 0.5);
  for (const [k, long, out, n] of [[0, w, hd, bays], [2, w, hd, bays], [1, d, hw, side], [3, d, hw, side]] as const) onWall(b, k, out, () => {
    const step = long / n;
    for (let i = 0; i <= n; i++) { b.wear(brick(0.92)).box(-long / 2 + i * step + (i === 0 ? 0.3 : i === n ? -0.3 : 0), h / 2, 0.1, 0.62, h, 0.28, 'yY'); }
    for (let i = 0; i < n; i++) if (!(k === 0 && wheel && i === Math.floor(n / 2))) archWindow(b, -long / 2 + (i + 0.5) * step, 1.5, step * 0.5, h - 2.6);
  });
  // saw-toothed roof: glass to the north, copper to the south
  const teeth = Math.max(2, Math.round(d / 3.6)), q = d / teeth;
  for (let i = 0; i < teeth; i++) {
    const z0 = hd - i * q, z1 = z0 - q, y = h + 0.22, top = y + q * 0.52;
    b.wear({ layer: 4, tint: ROOFS.copper.tint.map((c) => c * 0.8) as Tone, weather: 0.35 }).quad(V(-hw - 0.15, y, z0), V(hw + 0.15, y, z0), V(hw + 0.15, top, z1 + 0.12), V(-hw - 0.15, top, z1 + 0.12));
    b.wear({ layer: GLASS, metres: 3, tint: [0.5, 0.5, 0.5], weather: 0 }).quad(V(hw + 0.1, y, z1), V(-hw - 0.1, y, z1), V(-hw - 0.1, top, z1 + 0.12), V(hw + 0.1, top, z1 + 0.12));
    b.wear(brick(0.95)); for (const s of [-1, 1]) { const a = V(s * hw, y - 0.1, z0), c = V(s * hw, y - 0.1, z1), e = V(s * hw, top - 0.03, z1 + 0.1), nn = V(s, 0, 0), list = s > 0 ? [a, c, e] : [c, a, e]; for (const p of list) b.vertex(p, nn, p.z, p.y); }
  }
  if (stack) smokestack(b, -hw + 1.6, -hd + 1.4, stack);
  if (wheel) b.moved(0, h * 0.56, hd + 0.12, 0, () => { facing(b, 0, 0, 0, () => { b.wear(cut()).lathe(0, 0, [[wheel * 1.28, 0], [wheel * 1.28, 0.12], [wheel * 1.12, 0.12], [wheel * 1.12, 0.02]], 32); b.wear(DARK).lathe(0, 0, [[wheel * 1.13, 0.02], [0.001, 0.02]], 32); }); });
}
export function smokestack(b: TownBuilder, x: number, z: number, h: number): void {
  b.wear(cut(0.9)).box(x, 1.2, z, 2.3, 2.6, 2.3);
  const n = 7;
  for (let i = 0; i < n; i++) { b.wear(brick(0.86 + (i % 2) * 0.12)); const y0 = 2.4 + ((h - 2.4) * i) / n, y1 = 2.4 + ((h - 2.4) * (i + 1)) / n, r = (y: number): number => 0.95 - 0.38 * ((y - 2.4) / (h - 2.4)); b.lathe(x, z, [[r(y0), y0], [r(y1), y1]], 18); }
  b.wear(IRON); for (const t of [0.25, 0.5, 0.75]) { const y = 2.4 + (h - 2.4) * t, r = 0.97 - 0.38 * t; b.lathe(x, z, [[r, y - 0.07], [r + 0.03, y], [r, y + 0.07]], 18); }
  b.wear(cut()).lathe(x, z, [[0.57, h - 0.1], [0.78, h + 0.15], [0.80, h + 0.5], [0.62, h + 0.62], [0.45, h + 0.6], [0.45, h - 0.4]], 18);
}
/** The old furnace: a tower of brick in iron bands, its mouth full of embers. The mouth looks to -x. */
export function furnace(b: TownBuilder, w: number, d: number, h: number): void {
  b.moved(0, 0, 0, -Math.PI / 2, () => {
    const W = d, D = w, r0 = W * 0.44, r1 = W * 0.30, top = h + 3.6;
    b.wear(cut(0.86)).masonry(-W / 2, W / 2, 0, 0.5, -D / 2, D / 2, 0.02);
    const at = (y: number): number => r0 + (r1 - r0) * ((y - 0.5) / (top - 0.5));
    b.wear(brick(0.82)).lathe(0, -0.2, [[r0, 0.5], [at(h * 0.6), h * 0.6], [r1, top]], 24);
    b.wear(IRON); for (let i = 0; i < 7; i++) { const y = 1.1 + (top - 1.6) * (i / 6), r = at(y); b.lathe(0, -0.2, [[r, y - 0.13], [r + 0.06, y - 0.10], [r + 0.06, y + 0.10], [r, y + 0.13]], 24); }
    b.wear(cut()).lathe(0, -0.2, [[r1, top - 0.1], [r1 + 0.35, top + 0.1], [r1 + 0.35, top + 0.5], [r1 * 0.7, top + 0.52], [r1 * 0.7, top - 0.4]], 24);
    // the porch with the mouth
    const f = D / 2 - 0.05, mw = 2.3, mh = 2.35;
    b.moved(0, 0, f, 0, () => { archWall(b, -W * 0.36, W * 0.36, 4.0, mw, mh, brick(0.9)); archStones(b, mw, mh, 0.42, 0.3, cut); });
    b.wear(brick(0.85)); for (const s of [-1, 1]) b.quad(V(s * W * 0.36, 0, s > 0 ? f : f - 2.6), V(s * W * 0.36, 0, s > 0 ? f - 2.6 : f), V(s * W * 0.36, 4.0, s > 0 ? f - 2.6 : f), V(s * W * 0.36, 4.0, s > 0 ? f : f - 2.6));
    b.wear({ layer: 4, tint: ROOFS.copper.tint, weather: 0.2 }).quad(V(-W * 0.40, 3.95, f + 0.25), V(W * 0.40, 3.95, f + 0.25), V(W * 0.40, 5.0, f - 2.4), V(-W * 0.40, 5.0, f - 2.4));
    b.wear({ ...brick(0.22), weather: 0 }); const z1 = f - 1.5;
    b.quad(V(-mw / 2, 0, f), V(-mw / 2, 0, z1), V(-mw / 2, mh, z1), V(-mw / 2, mh, f));
    b.quad(V(mw / 2, 0, z1), V(mw / 2, 0, f), V(mw / 2, mh, f), V(mw / 2, mh, z1));
    archFace(b, mw + 0.1, mh + 0.05, z1, { layer: EMBER, tint: [1.0, 0.20, 0.025], weather: 0 });
    for (let i = 0; i < (b.fine ? 60 : 14); i++) { const s = 0.10 + b.rnd() * 0.17, hot = b.rnd() < 0.6; b.wear(hot ? { layer: EMBER, tint: [1.0, 0.22 + b.rnd() * 0.2, 0.03], weather: 0 } : paint([0.03, 0.026, 0.024], 0.8)); const x = (b.rnd() - 0.5) * (mw - 0.4), zz = z1 + 0.1 + b.rnd() * 1.1; b.moved(x, 0.25 + b.rnd() * 0.42 * (1 - (zz - z1) / 1.5), zz, b.rnd() * 6, () => b.box(0, 0, 0, s, s * 0.8, s * 1.1)); }
    b.lights.push(b.world(V(0, 1.0, f + 0.6)));
    // channel where the iron runs out, with a last glow in it
    b.wear(cut(0.6)).box(-0.32, 0.08, f + 0.62, 0.16, 0.2, 1.3).box(0.32, 0.08, f + 0.62, 0.16, 0.2, 1.3); b.wear({ layer: EMBER, tint: [1.0, 0.24, 0.03], weather: 0 }).box(0, 0.05, f + 0.6, 0.48, 0.08, 1.2);
    // blast pipes
    pipe(b, [V(-W * 0.52, 0.2, -D * 0.2), V(-W * 0.52, 2.4, -D * 0.2), V(-W * 0.36, 2.4, -D * 0.1)], 0.24); pipe(b, [V(W * 0.52, 0.2, -D * 0.2), V(W * 0.52, h, -D * 0.2), V(W * 0.2, h, -D * 0.1)], 0.24);
    if (b.fine) { gauge(b, -W * 0.27, 2.2, f + 0.04, 0.2); gauge(b, W * 0.27, 2.2, f + 0.04, 0.2); valve(b, W * 0.27, 1.45, f + 0.2, 0.24); }
  });
}
/** A riveted boiler on its cradle of brick, long side along x, its fire door to +z. */
export function boiler(b: TownBuilder, w: number, d: number, h: number): void {
  const r = h * 0.37, y = h - r - 0.2, L = w - 1.0;
  b.wear(brick()).masonry(-w / 2, w / 2, 0, 0.95, -d / 2 + 0.2, d / 2 - 0.2, 0.02);
  b.wear(paint([0.17, 0.066, 0.042], 0.52)); barrel(b, -L / 2, L / 2, y, [[0.001, -0.07], [r * 0.6, -0.045], [r * 0.92, -0.012], [r, 0.02], [r, 0.98], [r * 0.92, 1.012], [r * 0.6, 1.045], [0.001, 1.07]], 28);
  b.wear(BRASS); for (const x of [-0.42, -0.14, 0.14, 0.42]) barrel(b, x * L - 0.06, x * L + 0.06, y, [[r, 0], [r + 0.035, 0.1], [r + 0.035, 0.9], [r, 1]], 28);
  if (b.fine) for (const x of [-0.28, 0, 0.28]) for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; b.wear(paint([0.13, 0.05, 0.034], 0.5)); const p = V(x * L, y + Math.cos(a) * r, Math.sin(a) * r), o = V(0, Math.cos(a), Math.sin(a)); b.pole(p, p.clone().addScaledVector(o, 0.035), 0.035, 0.022, 6); }
  b.wear(IRON).box(0, 0.62, d / 2 - 0.18, 1.0, 0.7, 0.08); b.wear({ layer: EMBER, tint: [1.0, 0.24, 0.03], weather: 0 }); for (let i = 0; i < 4; i++) b.box(-0.3 + i * 0.2, 0.62, d / 2 - 0.13, 0.07, 0.4, 0.02);
  gauge(b, -0.75, y + 0.15, r * 0.94 + 0.04, 0.24); gauge(b, 0.2, y + 0.3, r * 0.92 + 0.02, 0.18); valve(b, 0.95, y + 0.05, r + 0.22, 0.27);
  b.wear(BRASS).lathe(L * 0.2, 0, [[0.36, y + r - 0.12], [0.30, y + r + 0.15], [0.30, y + r + 0.42], [0.2, y + r + 0.6], [0.001, y + r + 0.68]], 16);
  b.wear(IRON).lathe(-L * 0.32, 0, [[0.34, y + r - 0.15], [0.27, y + r + 0.1], [0.25, y + r + 2.6], [0.36, y + r + 2.75], [0.36, y + r + 2.95], [0.2, y + r + 2.95]], 16);
  pipe(b, [V(L * 0.2, y + r + 0.35, 0), V(L * 0.2, y + r + 0.35, -d / 2 - 0.1), V(L * 0.2, 0.1, -d / 2 - 0.1)], 0.13); pipe(b, [V(L / 2 + 0.1, y, 0), V(w / 2 + 0.3, y, 0), V(w / 2 + 0.3, 0.1, 0)], 0.15);
}
/** The frame of the steam hammer; the block that moves is `hammerRam`. */
export function hammerFrame(b: TownBuilder, w: number, d: number, h: number): void {
  const G: Tone = [0.075, 0.115, 0.115];
  b.wear(cut(0.8)).box(0, 0.12, 0, w, 0.3, d);
  for (const s of [-1, 1]) for (const z of [-0.34, 0.34]) { b.wear(paint(G, 0.45)); b.timber(V(s * (w / 2 - 0.2), 0.25, z), V(s * 0.55, h - 1.5, z), V(s, 0, 0), 0.26, 0.24); }
  for (const s of [-1, 1]) { b.wear(paint(G, 0.45)).box(s * 0.62, h - 1.35, 0, 0.35, 0.5, 1.0); b.box(s * (w / 2 - 0.42), 1.2, 0, 0.12, 0.14, 0.7); }
  b.wear(paint(G, 0.45)).lathe(0, 0, [[0.62, h - 1.45], [0.66, h - 1.3], [0.52, h - 1.2], [0.50, h - 0.25], [0.60, h - 0.15], [0.60, h - 0.02], [0.35, h + 0.06], [0.001, h + 0.1]], 22);
  b.wear(BRASS).lathe(0, 0, [[0.51, h - 0.95], [0.54, h - 0.9], [0.54, h - 0.78], [0.51, h - 0.73]], 22);
  b.wear(STEEL).box(0, 0.55, 0, 1.15, 0.6, 0.8); b.wear({ layer: EMBER, tint: [1.0, 0.28, 0.04], weather: 0 }).box(0, 0.93, 0, 0.62, 0.16, 0.26);
  pipe(b, [V(0.45, h - 0.4, 0), V(1.15, h - 0.4, 0), V(1.15, h - 0.4, -d / 2 - 0.1), V(1.15, 0.1, -d / 2 - 0.1)], 0.09);
  gauge(b, 0, h - 0.5, 0.52, 0.17);
}
/** The part of the hammer that moves: its underside at the origin. */
export function hammerRam(b: TownBuilder, long: number): void {
  b.wear(IRON).box(0, 0.32, 0, 0.78, 0.64, 0.66); b.wear(STEEL).box(0, 0.05, 0, 0.62, 0.12, 0.5).pole(V(0, 0.6, 0), V(0, long, 0), 0.14, 0.14, 14);
}
/** Bars of metal, stacked crosswise. */
export function ingots(b: TownBuilder, w: number, d: number, k: number): void {
  const look = [COPPER, BRASS, STEEL][k % 3], layers = 4;
  b.wear(oak(b, 0.7)).box(-w * 0.3, 0.06, 0, 0.14, 0.12, d).box(w * 0.3, 0.06, 0, 0.14, 0.12, d);
  for (let i = 0; i < layers; i++) {
    const along = i % 2 === 0, n = b.fine ? (along ? Math.round(d / 0.32) : Math.round(w / 0.32)) : 2, y = 0.22 + i * 0.2, shrink = 1 - i * 0.06;
    for (let j = 0; j < n; j++) { const t = ((j + 0.5) / n - 0.5) * shrink; b.wear({ ...look, tint: look.tint!.map((c) => c * (0.8 + b.rnd() * 0.35)) as Tone }); if (along) b.box((b.rnd() - 0.5) * 0.04, y, t * d, w * shrink, 0.17, (d / n) * 0.8 * shrink); else b.box(t * w, y, (b.rnd() - 0.5) * 0.04, (w / n) * 0.8 * shrink, 0.17, d * shrink); }
  }
}
/** A low wall of brick with piers and an iron rail on it, along x. */
export function yardWall(b: TownBuilder, long: number, h = 1.7): void {
  b.wear(brick()).masonry(-long / 2, long / 2, -0.5, h, -0.18, 0.18, 0, false);
  const m = b.fine ? Math.max(1, Math.round(long / 0.9)) : 1; for (let i = 0; i < m; i++) { b.wear(cut(0.86 + b.rnd() * 0.24)); b.box(-long / 2 + ((i + 0.5) * long) / m, h + 0.05, 0, long / m - 0.012, 0.13, 0.52); }
  const n = Math.max(1, Math.round(long / 4.2));
  for (let i = 0; i <= n; i++) { const x = -long / 2 + 0.3 + ((long - 0.6) * i) / n; b.wear(brick(0.9)).box(x, h / 2 + 0.05, 0, 0.62, h + 0.6, 0.62); b.wear(cut()).box(x, h + 0.42, 0, 0.78, 0.14, 0.78).lathe(x, 0, [[0.27, h + 0.49], [0.30, h + 0.68], [0.20, h + 0.86], [0.001, h + 0.94]], 12); }
}
/** Gate posts of iron with an arch of cogwheels over the way into the foundry. Runs along x, `half` metres to each post. */
export function foundryGate(b: TownBuilder, half: number, h: number): void {
  for (const s of [-1, 1]) {
    b.wear(cut(0.85)).box(s * half, 0.25, 0, 1.0, 0.6, 1.0);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.wear(paint([0.06, 0.10, 0.09], 0.5)).box(s * half + i * 0.3, h / 2 + 0.3, j * 0.3, 0.1, h - 0.5, 0.1);
    for (let k = 0; k < 6; k++) { const y0 = 0.6 + ((h - 0.8) * k) / 6, y1 = 0.6 + ((h - 0.8) * (k + 1)) / 6; for (const z of [-0.3, 0.3]) b.timber(V(s * half - 0.3, k % 2 ? y0 : y1, z), V(s * half + 0.3, k % 2 ? y1 : y0, z), V(0, 0, z), 0.07, 0.04); }
    b.wear(cut()).box(s * half, h + 0.1, 0, 0.95, 0.16, 0.95);
  }
  const n = b.fine ? 22 : 9, P = (t: number, r: number): THREE.Vector3 => V(Math.sin((t - 0.5) * 1.9) * r * 1.22, h - 0.9 + Math.cos((t - 0.5) * 1.9) * r * 0.62, 0), R = half / (Math.sin(0.95) * 1.22);
  for (const z of [-0.28, 0.28]) for (let i = 0; i < n; i++) for (const r of [R, R + 0.7]) { b.wear(paint([0.06, 0.10, 0.09], 0.5)); b.pole(P(i / n, r).setZ(z), P((i + 1) / n, r).setZ(z), 0.06, 0.06, 6, false); if (r === R) b.pole(P(i / n, R).setZ(z), P((i + (i % 2 ? 0 : 1)) / n, R + 0.7).setZ(z), 0.03, 0.03, 5, false); }
}
/** A travelling crane: two lattice legs and a beam high over the yard, with a hook. Runs along x. */
export function crane(b: TownBuilder, half: number, h: number, hook: number): void {
  const C: Tone = [0.42, 0.24, 0.035];
  for (const s of [-1, 1]) for (const z of [-0.6, 0.6]) { b.wear(paint(C, 0.55)); b.timber(V(s * half, 0, z * 1.7), V(s * half, h, z * 0.7), V(s, 0, 0), 0.2, 0.2); }
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const t0 = k / 6, t1 = (k + 1) / 6, q = (t: number): number => 0.6 * (1.7 - t); b.wear(paint(C, 0.55)); b.timber(V(s * half, h * t0, -q(t0)), V(s * half, h * t1, q(t1)), V(s, 0, 0), 0.08, 0.06).timber(V(s * half, h * t0, q(t0)), V(s * half, h * t1, -q(t1)), V(s, 0, 0), 0.08, 0.06); }
  for (const z of [-0.42, 0.42]) for (const y of [h, h + 0.85]) b.wear(paint(C, 0.55)).box(0, y, z, half * 2 + 0.6, 0.16, 0.12);
  const n = Math.round(half * 2 / 1.1);
  for (const z of [-0.42, 0.42]) for (let i = 0; i < n; i++) { const x0 = -half + (half * 2 * i) / n, x1 = -half + (half * 2 * (i + 1)) / n; b.timber(V(x0, i % 2 ? h : h + 0.85, z), V(x1, i % 2 ? h + 0.85 : h, z), V(0, 0, z), 0.07, 0.05); }
  b.wear(IRON).box(hook, h - 0.2, 0, 1.0, 0.4, 1.1); for (const s of [-0.2, 0.2]) b.pole(V(hook + s, h - 0.4, 0), V(hook + s * 0.4, h - 2.0, 0), 0.02, 0.02, 5, false);
  b.wear(paint([0.36, 0.035, 0.02], 0.5)).box(hook, h - 2.15, 0, 0.34, 0.4, 0.2); b.wear(IRON); for (let i = 0; i < 8; i++) { const a = -0.6 + (i / 8) * 4.2, c = -0.6 + ((i + 1) / 8) * 4.2; b.pole(V(hook + Math.sin(a) * 0.2, h - 2.62 + Math.cos(a) * 0.2, 0), V(hook + Math.sin(c) * 0.2, h - 2.62 + Math.cos(c) * 0.2, 0), 0.05, 0.05 - (i > 5 ? 0.02 : 0), 6, false); }
}
/** Heaps of coal, ore and scrap wheels against the walls. */
export function scrapHeap(b: TownBuilder, s: number): void {
  const n = b.fine ? 46 : 12;
  for (let i = 0; i < n; i++) { const a = b.rnd() * TAU, q = Math.sqrt(b.rnd()) * s, y = (1 - q / s) * s * 0.5; b.wear(b.rnd() < 0.5 ? RUST : b.rnd() < 0.5 ? IRON : paint([0.12, 0.07, 0.045], 0.8)); const k = 0.12 + b.rnd() * 0.22; b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(b.rnd() * 6, b.rnd() * 6, 0)).setPosition(Math.sin(a) * q, y * (0.5 + b.rnd() * 0.5) + 0.05, Math.cos(a) * q), () => { b.box(0, 0, 0, k, k * 0.7, k * 1.5); }); }
  for (let i = 0; i < (b.fine ? 5 : 2); i++) { const a = b.rnd() * TAU, q = s * (0.3 + b.rnd() * 0.6); b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-1.2 + b.rnd() * 0.7, b.rnd() * 6, 0)).setPosition(Math.sin(a) * q, 0.3 + s * 0.2, Math.cos(a) * q), () => cog(b, { r: 0.28 + b.rnd() * 0.35, teeth: 12, thick: 0.1, look: i % 2 ? RUST : { ...BRASS, tint: [0.34, 0.20, 0.07] } })); }
}

// ------------------------------------------------------------------------------------------------
// The Hall of Hours and the tower
// ------------------------------------------------------------------------------------------------

/** One bay of the hall's side wall, `w` wide, looking to +z: brick between piers of stone, a round recess for the wheels. */
export function hallBay(b: TownBuilder, w: number, h: number, r: number, y: number): void {
  b.wear(brick(0.82)).masonry(-w / 2, w / 2, 0, h, -1.0, 0, 0, false);
  b.wear(cut(0.84)).masonry(-w / 2, w / 2, 0, 0.7, -1.0, 0.16, 0.0);
  for (const s of [-1, 1]) { b.wear(cut(0.92)).box(s * (w / 2 - 0.36), h / 2, 0.06, 0.72, h, 0.5, 'yY'); b.wear(BRASS).box(s * (w / 2 - 0.36), h - 0.72, 0.33, 0.8, 0.12, 0.06).box(s * (w / 2 - 0.36), 1.0, 0.33, 0.8, 0.08, 0.05); }
  b.wear(cut()).box(0, h + 0.1, -0.35, w, 0.28, 1.7).box(0, h + 0.38, -0.35, w, 0.3, 1.35);
  b.wear(BRASS).box(0, h - 0.10, 0.09, w - 1.4, 0.12, 0.1);
  b.moved(0, y, 0.01, 0, () => facing(b, 0, 0, 0, () => { b.wear(cut()).lathe(0, 0, [[r * 1.30, 0], [r * 1.30, 0.14], [r * 1.14, 0.16], [r * 1.14, 0.01]], b.fine ? 44 : 32); b.wear(paint([0.030, 0.034, 0.050], 0.7)).lathe(0, 0, [[r * 1.15, 0.012], [0.001, 0.012]], b.fine ? 44 : 32); }));
  if (b.fine) { b.wear(BRASS); for (let i = 0; i < 12; i++) spun(b, 0, y, 0.14, (i / 12) * TAU, () => { b.box(0, r * 1.22, 0, 0.05 + (i % 3 ? 0 : 0.05), r * 0.13, 0.03); }); }
}
/** A column of brass that ends in a cogwheel and carries a globe of light. */
export function hourPillar(b: TownBuilder, h: number): void {
  b.wear(cut(0.9)).box(0, 0.16, 0, 1.45, 0.34, 1.45).box(0, 0.42, 0, 1.15, 0.2, 1.15);
  b.wear(BRASS).lathe(0, 0, [[0.50, 0.52], [0.52, 0.62], [0.38, 0.78], [0.33, 0.95], [0.29, h - 0.85], [0.36, h - 0.72], [0.30, h - 0.62], [0.46, h - 0.30]], 20);
  if (b.fine) { b.wear({ ...BRASS, tint: [0.40, 0.235, 0.07] }); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.pole(V(Math.sin(a) * 0.325, 1.0, Math.cos(a) * 0.325), V(Math.sin(a) * 0.285, h - 0.9, Math.cos(a) * 0.285), 0.022, 0.02, 5, false); } }
  b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, h - 0.16, 0), () => cog(b, { r: 0.62, teeth: 16, thick: 0.22, look: COPPER, spokes: 0 }));
  globe(b, h + 0.34, 0.30);
}
function globe(b: TownBuilder, y: number, r: number): void {
  b.wear(IRON).lathe(0, 0, [[0.16, y - r - 0.12], [0.20, y - r + 0.06]], 12);
  b.wear({ layer: FLAME, tint: [1.0, 0.72, 0.36], weather: 0 }).lathe(0, 0, [[0.001, y - r], [r * 0.7, y - r * 0.72], [r, y], [r * 0.7, y + r * 0.72], [0.001, y + r]], 16);
  b.wear(BRASS); for (let i = 0; i < 4; i++) spun(b, 0, y, 0, 0, () => { b.moved(0, 0, 0, (i / 4) * Math.PI, () => { const n = b.fine ? 14 : 6; for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI, c = ((k + 1) / n) * Math.PI; b.pole(V(Math.sin(a) * r * 1.05, Math.cos(a) * r * 1.05, 0), V(Math.sin(c) * r * 1.05, Math.cos(c) * r * 1.05, 0), 0.014, 0.014, 4, false); } }); });
  b.lathe(0, 0, [[0.07, y + r], [0.05, y + r + 0.08], [0.001, y + r + 0.2]], 8);
  b.lights.push(b.world(V(0, y, 0)));
}
export function hourLamp(b: TownBuilder): void {
  b.wear(cut(0.95)).lathe(0, 0, [[0.50, 0], [0.50, 0.16], [0.34, 0.26], [0.24, 0.45], [0.22, 1.05], [0.34, 1.18], [0.34, 1.28], [0.001, 1.30]], 14);
  globe(b, 1.72, 0.25);
}
/** The way into the hall: two towers of brick with clocks that agree for once. Runs along x, looks to +z. */
export function hourGate(b: TownBuilder, half: number, h: number, hours: number | null): void {
  for (const s of [-1, 1]) b.moved(s * (half + 1.7), 0, 0, 0, () => {
    b.wear(brick(0.86)).masonry(-1.6, 1.6, 0, h + 1.4, -1.6, 1.6, 0.02, false);
    b.wear(cut(0.86)).masonry(-1.75, 1.75, 0, 0.9, -1.75, 1.75);
    for (const i of [-1, 1]) for (const j of [-1, 1]) b.wear(cut(0.95)).box(i * 1.38, h / 2 + 0.7, j * 1.38, 0.55, h + 1.4, 0.55);
    b.wear(cut()).box(0, h + 1.5, 0, 3.7, 0.3, 3.7); spire(b, 0, 0, h + 1.65, h + 5.2, 1.95, b.fine ? 8 : 8, 'slate', ROOFS.patina.tint, 0.3, 0.14);
    b.wear(BRASS).lathe(0, 0, [[0.06, h + 5.1], [0.16, h + 5.3], [0.001, h + 6.0]], 8);
    b.moved(0, h * 0.62, 1.64, 0, () => dial(b, 0.92, hours, BRASS, 1));
    b.moved(0, 0, 1.61, 0, () => archWindow(b, 0, 1.4, 0.8, 1.7));
    lantern(b, -s * 1.2, 2.5, 2.05, 0.42);
  });
  // the arch between them
  b.moved(0, 0, 0.55, 0, () => {
    const w = half * 2 - 0.3, y = h - 0.4;
    archStones(b, w, y, 0.6, 1.1, cut, 0.0);
    b.moved(0, y + 0.75, 0.08, 0, () => cog(b, { r: 0.8, teeth: 18, thick: 0.2, flat: true }));
  });
  b.wear(cut()).box(0, h + 1.35, 0, half * 2 + 0.4, 0.22, 1.5);
}

/** The great clock tower; its foot at the origin, its front (with the niche of the pendulum) to +z. */
export function clockTower(b: TownBuilder, o: { half: number; dial: number; r: number; top: number }): void {
  const H = o.half, y1 = o.dial - o.r - 2.2, y2 = o.dial + o.r + 1.9, nw = 6.4, nh = 15.5, deep = 3.2;
  const sides = [0, 1, 2, 3];
  // shaft: the front has the niche, the others tall windows
  b.moved(0, 0, H, 0, () => archWall(b, -H, H, y1, nw, nh, brick(0.9)));
  for (const k of sides.slice(1)) onWall(b, k, H, () => { b.wear(brick(0.9)).panel(-H, H, 0, y1); for (const x of [-3.0, 0, 3.0]) { archWindow(b, x, 3.2, 1.3, 5.2); archWindow(b, x, 11.5, 1.3, 5.2); } });
  onWall(b, 0, H, () => { archStones(b, nw, nh, 0.75, 0.6, cut); for (const s of [-1, 1]) archWindow(b, s * 4.9, 4.0, 0.8, 3.4); });
  // niche
  b.wear({ ...brick(0.42), weather: 0 });
  const r = nw / 2, ny = nh - r, z0 = H, z1 = H - deep;
  b.quad(V(-r, 0, z0), V(-r, 0, z1), V(-r, ny, z1), V(-r, ny, z0));
  b.quad(V(r, 0, z1), V(r, 0, z0), V(r, ny, z0), V(r, ny, z1));
  const n = b.fine ? 16 : 8; for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * Math.PI, c = ((i + 1) / n - 0.5) * Math.PI, p = (q: number, z: number): THREE.Vector3 => V(Math.sin(q) * r, ny + Math.cos(q) * r, z); b.quad(p(c, z0), p(a, z0), p(a, z1), p(c, z1)); }
  b.moved(0, 0, z1, 0, () => { archFace(b, nw, nh, 0, paint([0.030, 0.034, 0.052], 0.8)); b.wear(BRASS); for (let i = 0; i < 11; i++) { const a = ((i / 10) - 0.5) * 1.5; b.box(Math.sin(a) * 2.75, 3.3 - (Math.cos(a) - 1) * -1.2 - 1.0, 0.03, 0.08, i % 5 ? 0.3 : 0.55, 0.05); } });
  // piers at the corners, courses of stone
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    const m = b.fine ? Math.round(y1 / 1.1) : 1;
    for (let k = 0; k < m; k++) { b.wear(cut(0.84 + b.rnd() * 0.22)); const w = 1.5 + (k % 2 ? 0.22 : 0); b.box(i * (H - 0.55), (k + 0.5) * (y1 / m), j * (H - 0.55), w, y1 / m - 0.02, w, 'yY'); }
  }
  const course = (y: number, out: number, tall: number, look = cut()): void => { b.wear(look).box(0, y, 0, (H + out) * 2, tall, (H + out) * 2); };
  course(y1 * 0.70, 0.28, 0.5); course(y1, 0.55, 0.6); course(y1 + 0.42, 0.8, 0.3);
  b.wear(cut(0.86)); for (const i of [-1, 1]) for (const j of [-1, 1]) b.masonry(i > 0 ? H - 1.3 : -H - 0.5, i > 0 ? H + 0.5 : -H + 1.3, 0, 1.3, j > 0 ? H - 1.3 : -H - 0.5, j > 0 ? H + 0.5 : -H + 1.3);
  // the storey of the dials
  const K = H + 0.35; b.wear(cut(0.92)).masonry(-K, K, y1 + 0.55, y2, -K, K, 0, false);
  for (const k of sides) onWall(b, k, K, () => {
    b.moved(0, o.dial, 0.02, 0, () => { dial(b, o.r, null, BRASS, 1); for (let i = 0; i < 4; i++) spun(b, 0, 0, 0, (i / 4) * TAU + Math.PI / 4, () => { b.moved(0, o.r * 1.32, 0.1, 0, () => cog(b, { r: 0.62, teeth: 12, thick: 0.2, look: COPPER, flat: true })); }); });
    b.wear(BRASS).box(0, y1 + 1.1, 0.08, K * 2 - 0.6, 0.12, 0.12).box(0, y2 - 0.6, 0.08, K * 2 - 0.6, 0.12, 0.12);
  });
  course(y2 + 0.15, 0.8, 0.5); course(y2 + 0.55, 1.1, 0.35);
  // turrets at the corners
  for (const i of [-1, 1]) for (const j of [-1, 1]) b.moved(i * (H + 0.35), 0, j * (H + 0.35), 0, () => { b.wear(cut(0.95)).lathe(0, 0, [[0.35, y2 - 2.0], [0.95, y2 - 0.4], [0.95, y2 + 2.6], [1.08, y2 + 2.7], [1.08, y2 + 2.95]], 12); spire(b, 0, 0, y2 + 2.9, y2 + 6.0, 1.2, 8, 'slate', ROOFS.patina.tint, 0.2, 0.1); b.wear(BRASS).lathe(0, 0, [[0.05, y2 + 5.9], [0.15, y2 + 6.15], [0.001, y2 + 6.7]], 8); });
  // belfry: open arches and the great bell
  const B = H - 1.1, by = y2 + 0.7, bh = 4.6;
  for (const k of sides) onWall(b, k, B, () => { for (const s of [-1, 1]) b.moved(s * B / 2, by, 0, 0, () => { archWall(b, -B / 2, B / 2, bh, B - 1.5, bh - 0.8, brick(0.95)); archStones(b, B - 1.5, bh - 0.8, 0.3, 0.7, cut); }); });
  b.wear(brick(0.5)); for (const k of sides) onWall(b, k, B - 0.72, () => { for (const x of [-B + 0.36, 0, B - 0.36]) b.box(x, by + bh / 2, 0.3, 0.72, bh, 0.6, 'yYZ'); });
  b.wear(DARK).box(0, by + bh, 0, B * 2, 0.1, B * 2);
  b.wear(BRASS).lathe(0, 0, [[1.75, by + 0.55], [1.80, by + 0.75], [1.35, by + 1.35], [1.1, by + 2.4], [0.85, by + 3.0], [0.001, by + 3.2]], 26).lathe(0, 0, [[0.001, by + 0.3], [0.25, by + 0.45], [0.001, by + 0.8]], 10);
  b.wear(oak(b)).box(0, by + 3.5, 0, B * 2 - 0.6, 0.4, 0.45);
  course(by + bh + 0.1, -0.6, 0.45);
  spire(b, 0, 0, by + bh + 0.3, o.top, B * 1.28, 8, 'slate', ROOFS.patina.tint, 0.3, 0.16);
  b.wear(BRASS).lathe(0, 0, [[0.16, o.top - 0.6], [0.10, o.top + 0.4], [0.32, o.top + 0.7], [0.07, o.top + 1.0], [0.05, o.top + 2.6]], 10);
  b.moved(0, o.top + 2.9, 0, 0, () => cog(b, { r: 0.75, teeth: 12, thick: 0.14, spokes: 6 }));
}
/** The pendulum of the tower, hung at the origin. */
export function pendulum(b: TownBuilder, long: number): void {
  b.wear(BRASS).pole(V(0, 0, 0), V(0, -long, 0), 0.09, 0.09, 10);
  b.wear(STEEL); for (const s of [-1, 1]) b.pole(V(s * 0.24, -0.4, 0), V(s * 0.24, -long + 1.2, 0), 0.035, 0.035, 6); for (const t of [0.05, 0.35, 0.65, 0.87]) b.box(0, -long * t, 0, 0.62, 0.12, 0.12);
  b.moved(0, -long, 0, 0, () => { facing(b, 0, 0, 0, () => { b.wear(BRASS).lathe(0, 0, [[0.001, -0.22], [0.8, -0.16], [1.02, 0], [0.8, 0.16], [0.001, 0.22]], 34); }); b.moved(0, 0, 0.2, 0, () => cog(b, { r: 0.5, teeth: 14, thick: 0.06, look: COPPER, flat: true })); });
}
export { hand };

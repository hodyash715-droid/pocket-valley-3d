import * as THREE from 'three';
import type { Tone } from '../desert/structures';
import { stem, stone, tone } from '../desert/structures';
import { archFace, archStones, archWall, COPPER, DARK, deal, facing, IRON, oak, paint, spun } from '../clockwork/kit';
import { lantern, V, type Look, type TownBuilder } from '../town/craft';
import { produce } from '../town/houses';
import { healerSign } from '../town/props';
import { BOARDS, CASTLE, CLIFF, EMBER, FIELD, FLAME, GLASS, PLAIN, PLASTER } from '../town/surfaces';

/** What the moles of Diggleby built: burrows with round doors, stairs, a bucket lift, jars with mushrooms in them. */

const TAU = Math.PI * 2;
const HIDDEN = Math.PI / 2;
/** The rock of the caves, brown with a little violet in it. */
export const CAVE_ROCK: Tone = [0.60, 0.50, 0.47];
const rock = (k = 1, weather = 0.1): Look => ({ layer: CLIFF, metres: 3.4, tint: [0.62 * k, 0.52 * k, 0.48 * k], weather });
const cobble = (k = 1): Look => ({ layer: FIELD, metres: 1.8, tint: [0.80 * k, 0.70 * k, 0.62 * k], weather: 0.25 });
const block = (k = 1): Look => ({ layer: CASTLE, metres: 2.0, tint: [0.86 * k, 0.76 * k, 0.66 * k], weather: 0.18 });
const SOIL = (k = 1): Look => ({ layer: PLAIN, tint: [0.105 * k, 0.066 * k, 0.040 * k], rough: 1, weather: 0 });
const MOSS = (b: TownBuilder, k = 1): Look => (b.fine ? { layer: PLAIN, tint: [0.050 * k, 0.082 * k, 0.026 * k], rough: 1, weather: 0.5 } : { layer: PLAIN, tint: [0.20 * k, 0.32 * k, 0.12 * k], rough: 1, weather: 0 });
const ROPE = paint([0.42, 0.31, 0.17], 0.95);
const TURNIP: readonly Tone[] = [[0.52, 0.42, 0.40], [0.34, 0.075, 0.20]];

/** Blades and small leaves of moss on whatever `at` gives: a place and the way up there. */
function fuzz(b: TownBuilder, many: number, at: () => [THREE.Vector3, THREE.Vector3], k = 1): void {
  const r = b.rnd, n = b.fine ? many : Math.round(many * 0.14);
  for (let i = 0; i < n; i++) {
    const [p, up] = at(), g = 0.7 + r() * 0.6, h = (0.05 + r() * 0.10) * k * (b.fine ? 1 : 1.8), a = r() * TAU, side = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(b.fine ? 0.015 : 0.06), ph = r() * 6;
    const c: Tone = r() < 0.2 ? [0.17 * g, 0.17 * g, 0.045 * g] : [0.060 * g, 0.125 * g, 0.040 * g], low: Tone = [c[0] * 0.55, c[1] * 0.55, c[2] * 0.55], tip = p.clone().addScaledVector(up, h).add(V((r() - 0.5) * 0.08, 0, (r() - 0.5) * 0.08));
    b.softVertex(p.clone().sub(side), up, 0, 0, low, 0, 0, ph, 1); b.softVertex(p.clone().add(side), up, 0, 0, low, 0, 0, ph, 1); b.softVertex(tip, up, 0, 0, c, 0, 0, ph, 1);
  }
}

/** A ring of cut stones round a circle of radius r, front at z = 0 (round doors and portholes). */
function ring(b: TownBuilder, r: number, t: number, d: number, look: (k: number) => Look, from = 0, to = TAU): void {
  const n = Math.max(7, Math.round(((to - from) * r) / (b.fine ? 0.30 : 0.7))), P = (a: number, q: number, z: number): THREE.Vector3 => V(Math.sin(a) * q, Math.cos(a) * q, z), gap = b.fine ? 0.012 / r : 0;
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * i) / n + gap, c = from + ((to - from) * (i + 1)) / n - gap, out = r + t * (0.92 + 0.16 * b.rnd()), z = b.fine ? (b.rnd() - 0.5) * 0.03 : 0;
    b.wear(look(0.84 + b.rnd() * 0.3));
    b.quad(P(a, r, z), P(c, r, z), P(c, out, z), P(a, out, z));
    b.quad(P(c, r, z), P(a, r, z), P(a, r, -d), P(c, r, -d));
    b.quad(P(a, out, z), P(c, out, z), P(c, out, -d), P(a, out, -d));
  }
}
/** A flat disc that looks to +z. */
function disc(b: TownBuilder, r: number, z: number, look: Look, unit = false): void {
  const n = b.fine ? 26 : 12, out = V(0, 0, 1);
  b.wear(look);
  const put = (x: number, y: number): void => b.vertex(V(x, y, z), out, unit ? x / r / 2 + 0.5 : x, unit ? y / r / 2 + 0.5 : y);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = ((i + 1) / n) * TAU; put(0, 0); put(Math.sin(c) * r, Math.cos(c) * r); put(Math.sin(a) * r, Math.cos(a) * r); }
}
/** A round window with lamplight behind it; its middle is at x, y in a wall that looks to +z. */
export function porthole(b: TownBuilder, x: number, y: number, r: number, stones = true): void {
  const lit = b.rnd() < 0.85 ? 0.6 + b.rnd() * 0.5 : 0.05;
  b.moved(x, y, 0, 0, () => {
    disc(b, r, 0.015, { layer: GLASS, metres: b.rnd() * 6, tint: [lit, lit, lit], weather: 0 }, true);
    if (lit > 0.2) b.panes.push({ at: b.world(V(0, 0, 0.15)), before: b.world(V(0, 0, 1.15)), lit: lit * Math.min(1.5, r * r * 5) });
    if (stones) ring(b, r, 0.17, 0.4, cobble);
    b.wear(oak(b, 0.85));
    const n = b.fine ? 22 : 10, P = (a: number, q: number, z: number): THREE.Vector3 => V(Math.sin(a) * q, Math.cos(a) * q, z);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = ((i + 1) / n) * TAU; b.quad(P(a, r * 0.86, 0.06), P(c, r * 0.86, 0.06), P(c, r * 1.02, 0.06), P(a, r * 1.02, 0.06)); b.quad(P(c, r * 0.86, 0.06), P(a, r * 0.86, 0.06), P(a, r * 0.86, 0), P(c, r * 0.86, 0)); }
    b.box(0, 0, 0.04, r * 1.8, 0.045, 0.05).box(0, 0, 0.045, 0.045, r * 1.8, 0.05);
  });
}
/** A round door of boards with iron bands and a paw for a handle: foot at y = 0, radius r. */
export function roundDoor(b: TownBuilder, r: number, colour: Tone, look: (k: number) => Look = cobble): void {
  b.moved(0, r + 0.02, 0, 0, () => {
    ring(b, r, 0.26, 0.5, look);
    if (b.fine) {
      const n = 9;
      for (let i = 0; i < n; i++) {
        const x0 = -r + (2 * r * i) / n + 0.006, x1 = -r + (2 * r * (i + 1)) / n - 0.006, y = (x: number): number => Math.sqrt(Math.max(0, r * r - x * x)), k = 0.86 + b.rnd() * 0.28;
        b.wear({ layer: BOARDS, metres: 1.6, tint: [colour[0] * 4.2 * k, colour[1] * 5.2 * k, colour[2] * 6.6 * k], weather: 0.12 });
        b.quad(V(x0, -y(x0), 0.02), V(x1, -y(x1), 0.02), V(x1, y(x1), 0.02), V(x0, y(x0), 0.02));
      }
      disc(b, r, 0, DARK);
    } else disc(b, r, 0.02, paint(colour, 0.7));
    b.wear(IRON);
    for (const y of [-0.42, 0.42]) { const w = Math.sqrt(1 - y * y) * r; b.box(-w * 0.12, y * r, 0.045, w * 1.66, 0.07, 0.03, 'z'); }
    // the handle: a paw of brass
    b.moved(r * 0.56, -0.02, 0.05, 0, () => facing(b, 0, 0, 0, () => { b.wear({ layer: PLAIN, tint: [0.70, 0.44, 0.145], rough: 0.32, weather: 0 }); b.lathe(0, 0, [[0.075, 0], [0.07, 0.04], [0.001, 0.055]], 10); for (let i = 0; i < 4; i++) { const a = Math.PI + (i - 1.5) * 0.5; b.lathe(Math.sin(a) * 0.115, Math.cos(a) * 0.115, [[0.030, 0], [0.028, 0.035], [0.001, 0.045]], 7); } }));
  });
}
/** Half a mushroom cap on a wall that looks to +z, over a door: its rim stands out `r`, its middle is at y. */
export function capAwning(b: TownBuilder, y: number, r: number, colour: Tone, dots = true): void {
  const n = 40, top = r * 0.62;
  const at = (t: number): [number, number] => { const a = t * Math.PI * 0.5; return [r * Math.cos(a) ** 0.9, y + top * Math.sin(a) ** 0.9]; };
  b.wear({ layer: PLAIN, tint: colour, rough: 0.42, weather: 0.05 }).lathe(0, 0, Array.from({ length: 11 }, (_, i) => at(i / 10)), n, { from: -HIDDEN, to: HIDDEN });
  b.wear(paint([0.56, 0.48, 0.36], 0.9)).lathe(0, 0, [[0.05, y + 0.16], [r * 0.6, y + 0.07], [r, y]], n, { from: -HIDDEN, to: HIDDEN });
  if (b.fine) { b.wear(paint([0.32, 0.25, 0.17], 1)); for (let i = 1; i < 36; i++) { const a = -HIDDEN + (i / 36) * Math.PI; b.timber(V(Math.sin(a) * 0.12, y + 0.13, Math.cos(a) * 0.12), V(Math.sin(a) * r * 0.97, y - 0.005, Math.cos(a) * r * 0.97), V(0, 1, 0), 0.016, 0.03); } }
  if (dots) for (let i = 0; i < (b.fine ? 17 : 7); i++) { const t = 0.10 + 0.78 * ((i * 0.37) % 1), a = -1.35 + ((i * 0.618) % 1) * 2.7, [q, h] = at(t), s = r * (0.055 + 0.05 * b.rnd()), up = V(Math.sin(a) * Math.cos(t * 1.57), Math.sin(t * 1.57), Math.cos(a) * Math.cos(t * 1.57)).normalize(), p = V(Math.sin(a) * q, h, Math.cos(a) * q); b.wear(paint([0.66, 0.60, 0.48], 0.85)).pole(p.clone().addScaledVector(up, -0.03), p.clone().addScaledVector(up, 0.035), s, s * 0.7, 8); }
  for (const s of [-1, 1]) { b.wear(oak(b, 0.8)); b.timber(V(s * r * 0.78, y - 0.55, 0.05), V(s * r * 0.60, y + 0.04, r * 0.55), V(0, 0, 1), 0.08, 0.08, 0.05); }
}

export type Trade = 'healer' | 'shop' | 'kitchen' | 'home';
export interface Burrow { w: number; d: number; h: number; paint: number; trade: Trade; k: number }
/** A house under a hill of its own: a front of clay in an arch of stones, a round door, moss up to the chimney. Front to +z. */
export function burrow(b: TownBuilder, o: Burrow): void {
  const r = b.rnd, front = o.d / 2 - 0.85, back = -o.d / 2 + 0.1, half = o.w / 2 - 0.55, rise = o.h - 0.75, arch = { w: half * 1.62, h: rise * 0.90 }, colour = tone(o.paint, 0.62), deep = front - back;
  // the hill
  const nz = b.fine ? 20 : 7, nx = b.fine ? 30 : 11, ph = r() * 9;
  const at = (u: number, v: number): THREE.Vector3 => { // u across, -1 to 1; v from the front to the back
    const a = u * Math.PI * 0.5, e = Math.max(0, 1 - Math.max(0, (v - 0.35) / 0.65) ** 2.6) ** 0.5, s = 0.10 + 0.90 * e, q = Math.sin(a), swell = 0.10 * Math.sin(a * 5 + ph) + 0.08 * Math.sin(v * 9 + a * 3 + ph);
    return V(Math.sign(q) * Math.abs(q) ** 0.86 * (half + 0.5 * (1 - v * 0.3)) * s + swell * 0.6, (Math.cos(a) ** 0.72) * rise * e + swell * Math.cos(a) - 0.25 * (Math.abs(u) > 0.98 ? 1 : 0), front + 0.12 - v * deep);
  };
  const rows = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: nz + 1 }, (_v, j) => at((i / nx) * 2 - 1, j / nz)));
  b.wear(MOSS(b)).skin(rows, 0.3, 0.3);
  // its thick edge of soil round the front
  { const edge = rows.map((c) => c[0]), inner = edge.map((p) => V(p.x * 0.94, Math.max(-0.2, p.y - 0.30), p.z + 0.02)), low = edge.map((p) => V(p.x * 0.93, Math.max(-0.2, p.y - 0.34), p.z - 0.5)); b.wear(SOIL(1.1)).skin([edge, inner].map((l) => [...l]), 0.4, 0.4).skin([inner, low], 0.4, 0.4); }
  fuzz(b, 1500, () => { const u = r() * 2 - 1, v = r() ** 1.3 * 0.95, p = at(u, v), q = at(u * 0.98, v), a = u * Math.PI * 0.5; return [p, V(Math.sin(a), Math.cos(a) + 0.2, 0).add(q.sub(p).multiplyScalar(0)).normalize()]; });
  if (b.fine) fuzz(b, 260, () => { const u = r() * 2 - 1, p = at(u, 0); return [p, V(0, -0.2, 1).normalize()]; }, 1.5);
  // the front of clay
  b.moved(0, -0.05, front, 0, () => {
    archWall(b, -half * 0.99, half * 0.99, 0.02, 0.1, 0.05, cobble());
    archFace(b, arch.w, arch.h, -0.04, { layer: PLASTER, metres: 3, tint: b.fine ? [1.22, 0.96, 0.68] : [0.98, 0.76, 0.54], weather: 0.24 });
    b.wear(cobble(0.9)).box(0, 0.24, 0.0, arch.w, 0.52, 0.16, 'z');
    archStones(b, arch.w, arch.h, 0.36, 0.75, cobble);
    // timbers from the door up into the arch, like the gills of a cap
    const gills = b.fine ? 5 : 3;
    for (let i = 0; i < gills; i++) { const a = ((i / (gills - 1)) - 0.5) * 1.9, R = arch.w / 2 - 0.06, y0 = arch.h - arch.w / 2; b.wear(oak(b, 0.8)).timber(V(Math.sin(a) * 1.15, 1.35 + Math.cos(a) * 1.15, 0.0), V(Math.sin(a) * R, y0 + Math.cos(a) * R, 0.0), V(0, 0, 1), 0.13, 0.10); }
  });
  const doors: Tone[] = [tone(0x2f6a78, 0.6), tone(0xb8432c, 0.6), tone(0x4a7a3a, 0.6), tone(0xc8882c, 0.6)];
  b.moved(0, 0, front + 0.10, 0, () => {
    roundDoor(b, 1.02, o.trade === 'home' ? doors[o.k % 4] : tone(0x3a4a3a, 0.6));
    for (const s of [-1, 1]) porthole(b, s * (arch.w * 0.355), 1.30, 0.44);
    if (rise > 3.8) porthole(b, 0, arch.h - 0.78, 0.34);
    capAwning(b, 2.36, 1.28, colour, o.trade !== 'healer');
  });
  // a chimney of clay, crooked like all of them
  b.moved(half * 0.45, 0, front - deep * 0.45, 0, () => {
    const y0 = rise * 0.72; b.wear(cobble(0.95)).lathe(0, 0, [[0.42, y0], [0.36, y0 + 0.7], [0.33, rise + 0.55]], 10);
    b.wear(paint([0.40, 0.155, 0.075], 0.9)).lathe(0.02, 0, [[0.30, rise + 0.5], [0.24, rise + 0.95], [0.33, rise + 1.0], [0.33, rise + 1.1], [0.20, rise + 1.1]], 14); b.wear(DARK).lathe(0.02, 0, [[0.21, rise + 1.08], [0.001, rise + 1.07]], 10);
  });
  // steps, a bench of half a log, a lantern beside the door
  b.wear(block(1.05)); b.box(0, 0.03, front + 0.55, 1.9, 0.14, 0.7); 
  lantern(b, -1.42, 1.98, front + 0.52, 0.42);
  if (o.trade === 'home') { b.moved(1.75, 0, front + 0.62, 0, () => logSeat(b, 1.1)); b.moved(-2.0, 0, front + 0.62, 0.4, () => (o.k % 2 ? tools(b) : crate(b, 0))); return; }
  if (o.trade === 'healer') { b.moved(half - 0.2, 0, front + 0.75, 0, () => healerSign(b, 2.0, 0.42)); b.moved(1.85, 0, front + 0.62, 0, () => logSeat(b, 1.1)); return; }
  if (o.trade === 'shop') {
    produce(b, 1.95, front + 0.62, 0.42, 0.18, [0.34, 0.10, 0.20], 0.085); produce(b, -2.15, front + 0.62, 0.42, 0.18, [0.50, 0.30, 0.08], 0.08); b.moved(2.75, 0, front + 0.95, 0.5, () => jars(b));
    for (const x of [1.95, -2.15]) { b.wear(deal(b, 0.7)).box(x, 0.2, front + 0.62, 0.8, 0.4, 0.5); }
  } else {
    for (let i = 0; i < 4; i++) { const x = (i < 2 ? -1 : 1) * (1.55 + (i % 2) * 0.40); b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, 2.02 - (i % 2) * 0.12, front + 0.16), () => { b.wear(COPPER).lathe(0, 0, [[0.14, 0.10], [0.16, 0.02], [0.001, 0]], 14); }); b.wear(COPPER).box(x, 2.24 - (i % 2) * 0.12, front + 0.15, 0.03, 0.22, 0.015); }
    b.moved(2.0, 0, front + 0.75, 0, () => { b.wear(deal(b, 0.8)).box(0, 0.62, 0, 1.3, 0.06, 0.6); for (const s of [-1, 1]) b.box(s * 0.55, 0.3, 0, 0.08, 0.6, 0.5); for (let i = 0; i < 4; i++) b.moved(-0.45 + i * 0.3, 0.65, 0.05 * (i % 2), 0, () => turnip(b, 0.10 + 0.02 * (i % 2))); });
    b.moved(-2.15, 0, front + 0.75, 0.3, () => crate(b, 1));
  }
}

/** A front in the wall of the cave, for those who dug straight into the rock: door, porthole, a small cap over the door. */
export function caveFront(b: TownBuilder, k: number): void {
  const caps: Tone[] = [[0.50, 0.050, 0.024], [0.48, 0.20, 0.035], [0.13, 0.20, 0.34], [0.30, 0.14, 0.05]], doors: Tone[] = [tone(0x2f6a78, 0.6), tone(0xc8882c, 0.6), tone(0x8a3a4a, 0.6), tone(0x4a7a3a, 0.6)];
  archFace(b, 5.0, 3.7, -0.3, { layer: PLASTER, metres: 3, tint: b.fine ? [1.16, 0.90, 0.62] : [0.92, 0.70, 0.50], weather: 0.3 });
  archStones(b, 5.0, 3.7, 0.5, 2.2, (q) => rock(1.15 * q, 0.3));
  b.moved(0, 0, -0.18, 0, () => { b.moved(-0.7, 0, 0, 0, () => { roundDoor(b, 0.95, doors[k % 4]); capAwning(b, 2.2, 1.15, caps[k % 4]); }); porthole(b, 1.35, 1.45, 0.42); });
  lantern(b, 0.62, 1.95, 0.22, 0.42);
  b.wear(block()).box(-0.7, 0.03, 0.3, 1.8, 0.14, 0.7);
  if (k % 2) b.moved(1.5, 0, 0.5, 0, () => logSeat(b, 1.0)); else b.moved(1.6, 0, 0.55, 0.3, () => crate(b, 0));
}
/** A window high up in the rock. */
export function wallWindow(b: TownBuilder, r: number): void {
  ring(b, r + 0.02, 0.34, 1.6, (q) => rock(1.2 * q, 0.3));
  b.moved(0, 0, -0.25, 0, () => { porthole(b, 0, 0, r, false); });
  b.wear(deal(b, 0.7)).box(0, -r - 0.10, 0.16, r * 2 + 0.3, 0.06, 0.34); 
}

export function logSeat(b: TownBuilder, long: number): void {
  b.wear(oak(b, 0.9)); const n = b.fine ? 9 : 5;
  for (let i = 0; i < n; i++) { const a = Math.PI * (i / n), c = Math.PI * ((i + 1) / n), p = (q: number, x: number): THREE.Vector3 => V(x, 0.46 - Math.sin(q) * 0.22, Math.cos(q) * 0.22); b.quad(p(a, long / 2), p(a, -long / 2), p(c, -long / 2), p(c, long / 2)); }
  b.wear(deal(b, 0.95)).box(0, 0.465, 0, long, 0.03, 0.45);
  for (const s of [-1, 1]) { b.wear(oak(b, 0.75)).pole(V(s * long * 0.34, 0, 0.16), V(s * long * 0.32, 0.34, 0.06), 0.05, 0.05, 7).pole(V(s * long * 0.34, 0, -0.16), V(s * long * 0.32, 0.34, -0.06), 0.05, 0.05, 7); }
}
/** One turnip lying on its side or standing, its leaves on top. */
export function turnip(b: TownBuilder, s: number): void {
  b.wear(paint(TURNIP[0], 0.7)).lathe(0, 0, [[0.001, -s * 0.2], [s * 0.35, 0.02], [s * 0.92, s * 0.6]], 12); b.wear(paint(TURNIP[1], 0.6)).lathe(0, 0, [[s * 0.92, s * 0.6], [s, s * 0.95], [s * 0.72, s * 1.4], [s * 0.2, s * 1.5]], 12);
  for (let i = 0; i < (b.fine ? 7 : 4); i++) { const a = (i / (b.fine ? 7 : 4)) * TAU + b.rnd(), n = V(Math.sin(a), 0.8, Math.cos(a)).normalize(); b.leaf(V(Math.sin(a) * s * 0.3, s * 1.75, Math.cos(a) * s * 0.3), n, s * 1.3, [0.10, 0.22, 0.05], 0.2); }
}
/** A box of boards: empty (0) or full of turnips (1). */
export function crate(b: TownBuilder, full: number): void {
  for (const y of b.fine ? [0.09, 0.26, 0.43] : [0.26]) { const h = b.fine ? 0.15 : 0.5; for (const s of [-1, 1]) { b.wear(deal(b, 0.8)).box(0, y, s * 0.27, 0.80, h, 0.03).wear(deal(b, 0.8)).box(s * 0.385, y, 0, 0.03, h, 0.52); } }
  b.wear(SOIL(0.8)).box(0, 0.36, 0, 0.74, 0.02, 0.50, 'xXzZy');
  if (full) for (let i = 0; i < 7; i++) b.moved(-0.25 + (i % 4) * 0.17, 0.40, -0.13 + (i % 2) * 0.24, b.rnd() * 6, () => turnip(b, 0.09)); 
}
/** Shovel, pick and a wheelbarrow of earth. */
export function tools(b: TownBuilder): void {
  b.wear(oak(b)).pole(V(-0.35, 0, 0.15), V(-0.42, 1.35, -0.25), 0.022, 0.022, 6); b.within(new THREE.Matrix4().makeRotationX(0.3).setPosition(-0.35, 0.16, 0.13), () => b.wear(IRON).box(0, 0, 0, 0.22, 0.32, 0.025));
  b.wear(oak(b)).pole(V(-0.05, 0, 0.12), V(0.05, 1.2, -0.25), 0.024, 0.024, 6); b.wear(IRON).timber(V(-0.28, 1.12, -0.24), V(0.05, 1.22, -0.25), V(0, 0, 1), 0.05, 0.05, 0.03).timber(V(0.05, 1.22, -0.25), V(0.38, 1.10, -0.24), V(0, 0, 1), 0.05, 0.05, 0.03);
  b.moved(0.85, 0, 0.1, 0.5, () => {
    b.wear(deal(b, 0.85)); const p = (x: number, y: number, z: number): THREE.Vector3 => V(x, y, z);
    b.quad(p(-0.3, 0.32, 0.22), p(0.3, 0.32, 0.22), p(0.42, 0.62, 0.34), p(-0.42, 0.62, 0.34)); b.quad(p(0.3, 0.32, -0.22), p(-0.3, 0.32, -0.22), p(-0.42, 0.62, -0.34), p(0.42, 0.62, -0.34)); b.quad(p(0.3, 0.32, 0.22), p(0.3, 0.32, -0.22), p(0.42, 0.62, -0.34), p(0.42, 0.62, 0.34)); b.quad(p(-0.3, 0.32, -0.22), p(-0.3, 0.32, 0.22), p(-0.42, 0.62, 0.34), p(-0.42, 0.62, -0.34));
    b.wear(SOIL(1.2)).lathe(0, 0, [[0.36, 0.56], [0.22, 0.74], [0.001, 0.80]], 10);
    for (const s of [-1, 1]) b.wear(oak(b)).pole(V(-0.55, 0.30, s * 0.12), V(0.75, 0.42, s * 0.26), 0.024, 0.024, 6).pole(V(0.35, 0, s * 0.24), V(0.30, 0.36, s * 0.20), 0.022, 0.022, 6);
    b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(-0.58, 0.19, 0), () => b.wear(oak(b, 0.7)).lathe(0, 0, [[0.001, -0.03], [0.19, -0.03], [0.19, 0.03], [0.001, 0.03]], 14));
  });
}
/** Three jars on a crate, a glowing mushroom in each. */
export function jars(b: TownBuilder): void {
  crate(b, 0);
  for (let i = 0; i < 3; i++) b.moved(-0.24 + i * 0.24, 0.52, 0.02 * (i % 2), 0, () => jarLight(b, 0.095, i === 1));
}
/** A jar with a shining mushroom in it: iron foot, lid and ribs, the light in the cap. */
function jarLight(b: TownBuilder, r: number, light = true): void {
  b.wear(IRON).lathe(0, 0, [[0.001, 0], [r * 1.12, 0], [r * 1.12, r * 0.22], [r * 0.9, r * 0.30]], 12).lathe(0, 0, [[r * 1.05, r * 2.72], [r * 1.05, r * 2.92], [r * 0.4, r * 3.12], [0.001, r * 3.14]], 12);
  const ribs = b.fine ? 6 : 3; for (let i = 0; i < ribs; i++) { const a = (i / ribs) * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r; b.pole(V(x, r * 0.2, z), V(x, r * 2.8, z), r * 0.055, r * 0.055, 4, false); }
  b.wear(paint([0.52, 0.42, 0.28], 0.8)).lathe(0, 0, [[r * 0.22, r * 0.25], [r * 0.15, r * 1.3]], 8);
  b.wear({ layer: FLAME, tint: [1.0, 0.58, 0.22], weather: 0 }).lathe(0, 0, [[r * 0.15, r * 1.22], [r * 0.80, r * 1.12], [r * 0.78, r * 1.45], [r * 0.52, r * 1.95], [r * 0.18, r * 2.22], [0.001, r * 2.26]], 14);
  if (light) b.lights.push(b.world(V(0, r * 1.6, 0)));
}
/** A crook of iron with a jar hanging from it. Its light hangs at 2.4 m like the valley's. */
export function crook(b: TownBuilder): void {
  b.wear(cobble(1.05)).lathe(0, 0, [[0.30, -0.1], [0.27, 0.10], [0.10, 0.20]], 9);
  b.wear(IRON);
  stem(b, Array.from({ length: 16 }, (_, i) => { const t = i / 15; return t < 0.66 ? V(0.02 * Math.sin(t * 9), t * 3.9, 0) : V(0, 2.574 + 0.36 * Math.sin((t - 0.66) * 9.24), 0.36 * (1 - Math.cos((t - 0.66) * 9.24))); }), (t) => 0.050 - 0.020 * t, 8);
  b.wear(IRON).pole(V(0, 2.60, 0.72), V(0, 2.46, 0.72), 0.010, 0.010, 4, false);
  b.moved(0, 2.10, 0.72, 0, () => jarLight(b, 0.125));
}

/** What the moles built round Old Umbrella: a stair of planks round the stem, a landing under the cap, a ring of seats. */
export function umbrellaStairs(b: TownBuilder, r: number, rise: number): void {
  const n = 26, a0 = 0.7, turn = 5.0, at = (t: number): number => a0 + turn * t, y = (t: number): number => 0.25 + (rise - 0.25) * t, R = (t: number): number => r * (1.30 - 0.52 * Math.min(1, t * 1.5));
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), a = at(t), q = R(t);
    b.within(new THREE.Matrix4().makeRotationY(a), () => { b.wear(deal(b, 0.95)).box(0, y(t), q + 0.36, 0.40, 0.07, 1.0); if (b.fine) b.wear(oak(b, 0.8)).timber(V(0, y(t) - 0.45, q - 0.02), V(0, y(t) - 0.03, q + 0.52), V(0, 1, 0), 0.07, 0.07); if (i % 3 === 0) b.wear(oak(b, 0.85)).pole(V(0, y(t), q + 0.80), V(0, y(t) + 0.92, q + 0.80), 0.032, 0.030, 6); });
    if (i % 3 === 0 && i + 3 < n) { const t2 = (i + 3) / (n - 1), p = (k: number, h: number): THREE.Vector3 => V(Math.sin(at(k)) * (R(k) + 0.80), y(k) + h, Math.cos(at(k)) * (R(k) + 0.80)), m = b.fine ? 5 : 2; b.wear(ROPE); for (let k = 0; k < m; k++) { const g = (u: number): THREE.Vector3 => { const v = p(t + (t2 - t) * u, 0.88); v.y -= 0.35 * u * (1 - u); return v; }; b.pole(g(k / m), g((k + 1) / m), 0.018, 0.018, 5, false); } }
  }
  // the landing: half a ring of planks with a rail
  const from = at(1) - 0.1, wide = 3.6, m = b.fine ? 26 : 10, q0 = r * 0.72, q1 = r * 0.72 + 1.75;
  for (let i = 0; i < m; i++) { const a = from + ((i + 0.5) * wide) / m; b.within(new THREE.Matrix4().makeRotationY(a), () => { b.wear(deal(b, 0.9)).box(0, rise, (q0 + q1) / 2, (wide * q1) / m - 0.02, 0.07, q1 - q0 + (b.fine ? b.rnd() * 0.1 : 0)); if (i % 5 === 2 || !b.fine) b.wear(oak(b, 0.8)).timber(V(0, rise - 1.1, q0 - 0.05), V(0, rise - 0.05, q1 - 0.25), V(0, 1, 0), 0.10, 0.10); }); }
  for (let i = 0; i <= 8; i++) { const p = (k: number, h: number): THREE.Vector3 => { const a = from + (k / 8) * wide; return V(Math.sin(a) * (q1 - 0.08), rise + h, Math.cos(a) * (q1 - 0.08)); }; b.wear(oak(b, 0.85)).pole(p(i, 0), p(i, 0.95), 0.035, 0.032, 6); if (i < 8) { b.wear(oak(b)).pole(p(i, 0.92), p(i + 1, 0.92), 0.026, 0.026, 6); if (b.fine) b.wear(ROPE).pole(p(i, 0.5), p(i + 1, 0.5), 0.016, 0.016, 5); } }
  // somebody lives in the stem: a small door on the landing, portholes on the way up
  const face = (a: number, h: number, q: number, fn: () => void): void => { b.within(new THREE.Matrix4().makeRotationY(a), () => { b.moved(0, h, q, 0, fn); }); };
  face(from + wide * 0.45, rise + 0.02, r * 0.80, () => roundDoor(b, 0.72, tone(0xc8882c, 0.6)));
  face(-0.55, 2.9, r * 0.95, () => porthole(b, 0, 0, 0.30)); face(2.4, 1.9, r * 1.06, () => porthole(b, 0, 0, 0.26)); face(from + wide * 0.16, rise + 1.15, r * 0.80, () => porthole(b, 0, 0, 0.26));
  // jars on strings from the cap
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.35, q = 4.3 + (i % 2) * 0.7, h = 4.5 + (i % 3) * 0.45; b.moved(Math.sin(a) * q, h, Math.cos(a) * q, 0, () => { jarLight(b, 0.13); b.wear(ROPE).pole(V(0, 0.4, 0), V(0, 3.4 - (i % 3) * 0.3, 0), 0.010, 0.010, 4, false); }); }
  // seats round the foot
  for (const a of [0.0, 1.35, 2.3, 3.6, 4.6]) b.moved(Math.sin(a) * (r + 1.5), 0, Math.cos(a) * (r + 1.5), a, () => logSeat(b, 1.5));
}

/** The bucket lift at the foot of its shaft: a frame of beams, a wheel, and a bucket with room for two. Front to -z after turning. */
export function bucketLift(b: TownBuilder, up: number): void {
  const w = 2.3, h = 4.3;
  for (const s of [-1, 1]) for (const e of [-1, 1]) b.wear(oak(b, 0.9)).timber(V(s * w, 0, e * 0.75), V(s * w * 0.92, h, e * 0.25), V(0, 0, 1), 0.20, 0.20);
  b.wear(oak(b, 0.85)).box(0, h + 0.05, 0, w * 2.3, 0.26, 0.28);
  for (const s of [-1, 1]) { b.wear(oak(b, 0.9)).timber(V(s * w * 0.95, h * 0.62, 0), V(s * w * 0.35, h, 0), V(0, 0, 1), 0.14, 0.14); b.wear(cobble()).box(s * w, 0.08, 0, 0.9, 0.36, 2.1); }
  // the wheel over which the rope runs
  b.moved(0, h - 0.62, 0, 0, () => { spun(b, 0, 0, 0, 0.2, () => { facing(b, 0, 0, -0.06, () => { b.wear(oak(b, 0.8)).lathe(0, 0, [[0.52, 0], [0.60, 0], [0.56, 0.06], [0.60, 0.12], [0.52, 0.12], [0.50, 0.06], [0.52, 0]], 24); b.wear(IRON).lathe(0, 0, [[0.001, -0.03], [0.09, -0.03], [0.09, 0.15], [0.001, 0.15]], 10); }); for (let i = 0; i < 3; i++) spun(b, 0, 0, 0, (i * Math.PI) / 3, () => b.wear(oak(b)).box(0, 0, 0, 1.06, 0.07, 0.06)); }); b.wear(IRON).box(0, 0.32, 0, 0.10, 0.72, 0.22); });
  b.wear(ROPE).pole(V(0.56, 1.7, 0), V(0.56, h - 0.62, 0), 0.030, 0.030, 6, false).pole(V(-0.56, h - 0.62, 0), V(-0.56, up, 0), 0.030, 0.030, 6, false).pole(V(0.10, h + 0.1, 0.05), V(0.10, up, 0.05), 0.030, 0.030, 6, false);
  // the bucket
  b.moved(0.56, 0.12, 0, 0, () => {
    b.wear(deal(b, 0.9)).lathe(0, 0, [[0.001, 0], [0.62, 0], [0.80, 0.92], [0.74, 0.92], [0.58, 0.10], [0.001, 0.10]], 22); b.wear(IRON); for (const [y, q] of [[0.16, 0.655], [0.72, 0.765]]) b.lathe(0, 0, [[q, y], [q + 0.012, y + 0.02], [q + 0.02, y + 0.09], [q + 0.008, y + 0.11]], 22);
    const bow = (t: number): THREE.Vector3 => V(Math.cos(t) * 0.78, 0.86 + Math.sin(t) * 0.78, 0), m = b.fine ? 12 : 6; for (let i = 0; i < m; i++) b.pole(bow((i / m) * Math.PI), bow(((i + 1) / m) * Math.PI), 0.026, 0.026, 6, false);
    b.wear(paint([0.42, 0.10, 0.06], 0.9)).lathe(0, 0, [[0.55, 0.40], [0.52, 0.50], [0.001, 0.53]], 16); 
  });
  // the hole in the roof through which it goes
  b.wear(DARK).lathe(0.2, 0, [[1.25, up - 0.1], [0.001, up - 0.05]], 18, { inside: true }); b.wear(rock(0.9)).lathe(0.2, 0, [[1.25, up - 0.1], [1.35, up - 0.35], [1.75, up - 0.15], [2.1, up + 0.6]], 18, { inside: true });
  b.moved(-1.5, 0, -0.5, 0.4, () => crate(b, 1)); b.moved(1.95, 0, -1.05, -0.3, () => crate(b, 0));
  lantern(b, -w * 0.97, 2.7, -0.75, 0.42);
}

/** Soup for everybody: a pot of iron on stones over a small fire, a table with bowls. */
export function soupPot(b: TownBuilder, r: number): void {
  const n = 9; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; b.moved(Math.sin(a) * r * 0.80, 0, Math.cos(a) * r * 0.80, a, () => stone(b, 0.26, 0.9, CAVE_ROCK, 0.1)); }
  b.wear(paint([0.03, 0.022, 0.018], 1)).lathe(0, 0, [[r * 0.8, 0], [r * 0.5, 0.06], [0.001, 0.08]], 14);
  for (let i = 0; i < (b.fine ? 26 : 9); i++) { const a = b.rnd() * TAU, q = Math.sqrt(b.rnd()) * r * 0.58, s = r * (b.fine ? 0.09 : 0.16) * (0.7 + b.rnd() * 0.6), hot = b.rnd() < 0.65; b.wear(hot ? { layer: EMBER, tint: [0.85, 0.20, 0.02], weather: 0 } : paint([0.04, 0.03, 0.026], 1)).lathe(Math.sin(a) * q, Math.cos(a) * q, [[0.001, 0.04], [s, 0.10], [s * 0.6, 0.10 + s], [0.001, 0.12 + s]], 6, { smooth: false }); }
  const R = r * 0.78; b.wear(paint([0.060, 0.058, 0.060], 0.5)).lathe(0, 0, [[0.001, 0.34], [R * 0.55, 0.38], [R * 0.92, 0.62], [R, 0.95], [R * 0.94, 1.22], [R * 0.86, 1.32], [R * 0.95, 1.38], [R * 0.95, 1.43], [R * 0.80, 1.40]], 28);
  b.wear(paint([0.40, 0.155, 0.035], 0.25)).lathe(0, 0, [[R * 0.84, 1.30], [0.001, 1.31]], 24);
  for (let i = 0; i < (b.fine ? 12 : 5); i++) { const a = b.rnd() * TAU, q = Math.sqrt(b.rnd()) * R * 0.7; b.wear(paint(i % 3 ? [0.56, 0.36, 0.12] : [0.50, 0.44, 0.36], 0.4)).lathe(Math.sin(a) * q, Math.cos(a) * q, [[0.07, 1.29], [0.055, 1.33], [0.001, 1.345]], 8); }
  for (const s of [-1, 1]) b.wear(IRON).pole(V(s * R * 0.98, 1.15, -0.14), V(s * R * 1.14, 1.15, 0), 0.03, 0.03, 6).pole(V(s * R * 1.14, 1.15, 0), V(s * R * 0.98, 1.15, 0.14), 0.03, 0.03, 6);
  b.wear(oak(b, 1.05)).pole(V(R * 0.2, 1.1, R * 0.2), V(R * 1.0, 2.25, R * 0.75), 0.035, 0.03, 7);
  b.lights.push(b.world(V(0, 0.35, -r * 0.9)));
}
/** A long table with bowls and spoons, seats on both sides. Runs along x. */
export function supperTable(b: TownBuilder, long: number): void {
  for (let i = 0; i < 3; i++) b.wear(deal(b, 0.9)).box(0, 0.70, -0.26 + i * 0.26, long, 0.06, 0.25);
  for (const s of [-1, 1]) { for (const e of [-1, 1]) b.wear(oak(b, 0.8)).timber(V(s * (long / 2 - 0.3), 0, e * 0.34), V(s * (long / 2 - 0.3), 0.68, e * 0.12), V(1, 0, 0), 0.09, 0.09); b.moved(0, 0, s * 0.85, 0, () => logSeat(b, long * 0.86)); }
  for (let i = 0; i < 5; i++) b.moved((-0.4 + i * 0.2) * long, 0.73, i % 2 ? 0.18 : -0.18, 0, () => { b.wear(paint([[0.40, 0.13, 0.05], [0.10, 0.24, 0.27], [0.52, 0.42, 0.27]][i % 3] as Tone, 0.6)).lathe(0, 0, [[0.05, 0], [0.12, 0.07], [0.11, 0.07], [0.04, 0.02], [0.001, 0.02]], 12); });
  b.moved(long * 0.02, 0.73, 0, 0, () => jarLight(b, 0.10));
}

/** An ore cart that has not seen ore for years, on its bit of rail along x. */
export function oreCart(b: TownBuilder, w: number, d: number): void {
  const long = w + 3.4;
  for (let i = 0; i < 8; i++) b.wear(oak(b, 0.7)).box(-long / 2 + 0.3 + ((long - 0.6) * i) / 7, 0.03, 0, 0.20, 0.09, d + 0.35);
  for (const s of [-1, 1]) b.wear({ layer: PLAIN, tint: [0.16, 0.12, 0.10], rough: 0.5, weather: 0.3 }).box(0, 0.11, s * d * 0.36, long, 0.08, 0.07);
  for (const x of [-0.72, 0.72]) for (const s of [-1, 1]) b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, 0.36, s * d * 0.36), () => b.wear(IRON).lathe(0, 0, [[0.001, -0.05], [0.24, -0.05], [0.24, 0.02], [0.28, 0.03], [0.28, 0.05], [0.001, 0.05]], 16));
  const p = (x: number, y: number, z: number): THREE.Vector3 => V(x, y, z), X0 = w * 0.36, X1 = w * 0.48, Z0 = d * 0.34, Z1 = d * 0.48, side = (k: number): Look => ({ layer: PLAIN, tint: [0.215 * k, 0.105 * k, 0.055 * k], rough: 0.8, weather: 0.35 });
  b.wear(side(1)); b.quad(p(-X0, 0.45, Z0), p(X0, 0.45, Z0), p(X1, 1.25, Z1), p(-X1, 1.25, Z1)); b.quad(p(X0, 0.45, -Z0), p(-X0, 0.45, -Z0), p(-X1, 1.25, -Z1), p(X1, 1.25, -Z1));
  b.wear(side(0.85)); b.quad(p(X0, 0.45, Z0), p(X0, 0.45, -Z0), p(X1, 1.25, -Z1), p(X1, 1.25, Z1)); b.quad(p(-X0, 0.45, -Z0), p(-X0, 0.45, Z0), p(-X1, 1.25, Z1), p(-X1, 1.25, -Z1));
  b.wear(IRON).box(0, 1.25, Z1, X1 * 2 + 0.08, 0.07, 0.07).box(0, 1.25, -Z1, X1 * 2 + 0.08, 0.07, 0.07).box(X1, 1.25, 0, 0.07, 0.07, Z1 * 2).box(-X1, 1.25, 0, 0.07, 0.07, Z1 * 2).box(0, 0.42, 0, X0 * 2 + 0.3, 0.10, 0.3);
  b.wear(SOIL()).box(0, 1.08, 0, X1 * 1.9, 0.02, Z1 * 1.9, 'xXzZy');
  const many = b.fine ? 26 : 11; for (let i = 0; i < many; i++) { const x = (b.rnd() - 0.5) * X1 * 1.7, z = (b.rnd() - 0.5) * Z1 * 1.6, k = 1 - Math.hypot(x / X1, z / Z1) * 0.7; b.moved(x, 1.08 + k * 0.30 * b.rnd() + 0.08 * k, z, b.rnd() * 6, () => turnip(b, 0.13 + b.rnd() * 0.05)); }
}
/** A bed of dark soil between boards; the mushrooms in it are grown by the wood. */
export function bed(b: TownBuilder, w: number, d: number): void {
  for (const y of b.fine ? [0.10, 0.28] : [0.19]) { const h = b.fine ? 0.17 : 0.36; for (const s of [-1, 1]) { b.wear(deal(b, 0.75)).box(0, y, s * (d / 2 - 0.03), w, h, 0.05).wear(deal(b, 0.75)).box(s * (w / 2 - 0.03), y, 0, 0.05, h, d - 0.1); } }
  for (const i of [-1, 0, 1]) for (const s of [-1, 1]) b.wear(oak(b, 0.8)).pole(V((i * (w - 0.1)) / 2, 0, s * (d / 2 + 0.03)), V((i * (w - 0.1)) / 2, 0.46, s * (d / 2 + 0.03)), 0.045, 0.04, 6);
  const n = b.fine ? 16 : 6, m = b.fine ? 5 : 3; b.wear(SOIL(0.75)).skin(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => { const x = -w / 2 + 0.05 + ((w - 0.1) * i) / n, z = d / 2 - 0.05 - ((d - 0.1) * j) / m; return V(x, 0.30 + 0.07 * Math.sin((j / m) * Math.PI) + 0.03 * Math.sin(x * 5 + z * 7), z); })), 0.5, 0.5);
}

/** The gate of the hall: a wall across the passage with one great arch, and the ring of caps cut into its stones. */
export function ringGate(b: TownBuilder, half: number, h: number, high: number): void {
  const w = half * 2 - 0.5;
  for (const s of [1, -1]) b.within(new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI).setPosition(0, 0, s * 0.55), () => {
    archWall(b, -half - 3.2, half + 3.2, high, w, h, block(0.95));
    b.moved(0, 0, 0.16, 0, () => archStones(b, w, h, 0.85, 0.6, (k) => rock(1.35 * k, 0.12)));
  });
  // caps in the stones of the arch, small and shining, on both sides
  const r = w / 2, y0 = h - r;
  // without photographs of stone the wall is one flat colour: single blocks stand out of it
  if (!b.fine) for (const s of [1, -1]) b.within(new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI), () => {
    for (let row = 0; row < 11; row++) for (let i = 0; i < 9; i++) {
      const y = 0.75 + row * 0.95, x = -half - 2.7 + i * 1.7 + (row % 2) * 0.8, k = b.rnd();
      if (b.rnd() > 0.42 || x > half + 2.5 || Math.hypot(x, Math.max(0, y - y0)) < r + 1.7) continue;
      b.wear(block(0.72 + k * 0.5)).box(x, y, 0.55, 1.15 + k * 0.35, 0.62, 0.22, 'z');
    }
  });
  for (const s of [1, -1]) b.within(new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI), () => { for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.5; b.moved(Math.sin(a) * (r + 0.42), y0 + Math.cos(a) * (r + 0.42) - 0.12, 0.72, 0, () => { b.wear(paint([0.50, 0.42, 0.30], 0.8)).box(0, 0.05, 0, 0.09, 0.18, 0.05); b.wear({ layer: FLAME, tint: [0.80, 0.46, 0.20], weather: 0 }).lathe(0, 0, [[0.17, 0.13], [0.15, 0.22], [0.08, 0.30], [0.001, 0.32]], 12, { from: -HIDDEN, to: HIDDEN }); }); } });
  // the inside of the arch
  { const n = b.fine ? 18 : 8, line: THREE.Vector3[] = [V(-r, -0.1, 0), ...Array.from({ length: n + 1 }, (_, i) => { const a = (i / n - 0.5) * Math.PI; return V(Math.sin(a) * r, y0 + Math.cos(a) * r, 0); }), V(r, -0.1, 0)]; b.wear(block(0.8)).skin([-0.55, 0.55].map((z) => line.map((p) => V(p.x, p.y, z))), 0.7, 0.7); }
  for (const s of [-1, 1]) lantern(b, s * (half + 0.55), 2.6, 1.15, 0.5);
}

/** Where the Mole Warden reads: a wing chair with patches, a shelf of books in a stump, a lamp, tea. Front to +z. */
export function armchair(b: TownBuilder): void {
  const cloth: Tone = [0.10, 0.20, 0.13], seam: Tone = [0.38, 0.22, 0.06], soft = (k = 1): Look => paint([cloth[0] * k, cloth[1] * k, cloth[2] * k], 0.95);
  const pad = (x: number, y: number, z: number, w: number, h: number, d: number, look: Look): void => { // a box with round edges
    const n = b.fine ? 4 : 1, e = Math.min(w, h, d) * 0.32; b.wear(look);
    b.box(x, y, z, w - 2 * e, h, d - 2 * e, 'xXzZ').box(x, y, z, w, h - 2 * e, d - 2 * e, 'yYzZ').box(x, y, z, w - 2 * e, h - 2 * e, d, 'xXyY');
    const arc = (i: number): [number, number] => { const a = (i / n) * HIDDEN; return [Math.sin(a) * e, Math.cos(a) * e]; };
    for (let i = 0; i < n; i++) { const [a0, b0] = arc(i), [a1, b1] = arc(i + 1); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const px = x + sx * (w / 2 - e), pz = z + sz * (d / 2 - e), P = (u: number, v: number, q: number): THREE.Vector3 => V(px + sx * u, q, pz + sz * v), lo = y - h / 2 + e, hi = y + h / 2 - e; if (sx * sz > 0) b.quad(P(a0, b0, lo), P(a1, b1, lo), P(a1, b1, hi), P(a0, b0, hi)); else b.quad(P(a1, b1, lo), P(a0, b0, lo), P(a0, b0, hi), P(a1, b1, hi)); }
      for (const sy of [-1, 1]) { for (const sx of [-1, 1]) { const Q = (u: number, v: number, zz: number): THREE.Vector3 => V(x + sx * (w / 2 - e + u), y + sy * (h / 2 - e + v), zz), z0 = z - d / 2 + e, z1 = z + d / 2 - e; if (sx * sy > 0) b.quad(Q(a1, b1, z1), Q(a1, b1, z0), Q(a0, b0, z0), Q(a0, b0, z1)); else b.quad(Q(a1, b1, z0), Q(a1, b1, z1), Q(a0, b0, z1), Q(a0, b0, z0)); }
        for (const sz of [-1, 1]) { const Q = (u: number, v: number, xx: number): THREE.Vector3 => V(xx, y + sy * (h / 2 - e + v), z + sz * (d / 2 - e + u)), x0 = x - w / 2 + e, x1 = x + w / 2 - e; if (sz * sy > 0) b.quad(Q(a1, b1, x0), Q(a1, b1, x1), Q(a0, b0, x1), Q(a0, b0, x0)); else b.quad(Q(a1, b1, x1), Q(a1, b1, x0), Q(a0, b0, x0), Q(a0, b0, x1)); } } }
  };
  pad(0, 0.34, 0.0, 1.50, 0.34, 1.30, soft(0.9)); pad(0, 0.58, 0.08, 1.02, 0.24, 1.10, soft(1.25)); pad(0, 1.18, -0.52, 1.46, 1.56, 0.36, soft());
  for (const s of [-1, 1]) { pad(s * 0.66, 0.68, 0.04, 0.32, 0.46, 1.26, soft(0.95)); pad(s * 0.70, 1.46, -0.30, 0.22, 0.80, 0.56, soft(0.9)); b.wear(oak(b, 0.7)).lathe(s * 0.60, 0.50, [[0.07, 0], [0.09, 0.10], [0.05, 0.20]], 10).lathe(s * 0.60, -0.50, [[0.07, 0], [0.09, 0.10], [0.05, 0.20]], 10); }
  // patches, and the cushion he always loses
  for (const [x, y, z, c] of [[-0.35, 1.5, -0.335, seam], [0.30, 1.05, -0.335, [0.36, 0.09, 0.07]], [0.12, 1.70, -0.335, [0.12, 0.16, 0.30]]] as [number, number, number, Tone][]) b.wear(paint(c, 0.95)).box(x, y, z, 0.26, 0.24, 0.012, 'z');
  b.within(new THREE.Matrix4().makeRotationX(-0.35).setPosition(-0.2, 0.92, -0.18), () => pad(0, 0, 0, 0.52, 0.46, 0.20, paint([0.42, 0.24, 0.06], 0.95)));
  // the stump with books
  b.moved(-1.95, 0, -0.35, 0.35, () => {
    b.wear(oak(b, 0.8)); for (const s of [-1, 1]) b.box(s * 0.72, 1.1, 0, 0.10, 2.2, 0.46); for (const y of [0.10, 0.75, 1.40, 2.16]) b.wear(oak(b, 0.9)).box(0, y, 0, 1.44, 0.07, 0.46); b.wear(oak(b, 0.5)).box(0, 1.1, -0.21, 1.4, 2.1, 0.03);
    const books: Tone[] = [[0.36, 0.07, 0.05], [0.07, 0.15, 0.27], [0.10, 0.22, 0.10], [0.42, 0.27, 0.07], [0.26, 0.10, 0.25], [0.40, 0.34, 0.24]];
    for (const y of [0.135, 0.785, 1.435]) for (let x = -0.62; x < 0.56;) { const t = b.fine ? 0.05 + b.rnd() * 0.06 : 0.16, h = 0.34 + b.rnd() * 0.18, k = 0.7 + b.rnd() * 0.6, c = books[Math.floor(b.rnd() * 6)]; b.wear(paint([c[0] * k, c[1] * k, c[2] * k], 0.7)).box(x + t / 2, y + h / 2, 0.02 + b.rnd() * 0.03, t - 0.006, h, 0.30, 'yz'); x += t; }
    b.moved(0.3, 2.2, 0, 0, () => jarLight(b, 0.14));
  });
  // tea on a small mushroom of wood
  b.moved(1.45, 0, 0.30, 0, () => { b.wear(oak(b, 0.9)).lathe(0, 0, [[0.24, 0], [0.09, 0.08], [0.07, 0.50], [0.36, 0.56], [0.38, 0.60], [0.36, 0.63], [0.001, 0.64]], 20); b.wear(paint([0.52, 0.44, 0.33], 0.35)).lathe(-0.06, 0.02, [[0.08, 0.64], [0.14, 0.72], [0.12, 0.84], [0.05, 0.88], [0.001, 0.92]], 14); b.pole(V(-0.18, 0.74, 0.02), V(-0.27, 0.84, 0.02), 0.022, 0.014, 6); b.lathe(0.18, 0.08, [[0.03, 0.64], [0.055, 0.71], [0.045, 0.71], [0.001, 0.66]], 10); });
  // the rug under all of it
  b.wear(paint([0.30, 0.09, 0.06], 1)).lathe(0, 0.6, [[2.1, 0.012], [1.85, 0.030]], 40).wear(paint([0.44, 0.29, 0.10], 1)).lathe(0, 0.6, [[1.85, 0.030], [1.60, 0.030]], 40).wear(paint([0.12, 0.17, 0.13], 1)).lathe(0, 0.6, [[1.60, 0.030], [0.001, 0.030]], 40);
}

/** A column of stone from the floor to the roof, grown together from above and from below. */
export function cavePillar(b: TownBuilder, r: number, h: number): void {
  const m = b.fine ? 22 : 8, ph = b.rnd() * 9;
  b.wear(rock(1.0, 0.14)); stem(b, Array.from({ length: m + 1 }, (_, i) => { const t = i / m; return V(0.18 * Math.sin(t * 4 + ph) * r, -0.8 + (h + 2.2) * t, 0.18 * Math.cos(t * 3 + ph) * r); }), (t) => r * (0.62 + 1.5 * Math.abs(t - 0.46) ** 1.9 * 2.2 + (b.fine ? 0.06 * Math.sin(t * h * 5 + ph) + 0.05 * Math.sin(t * h * 2.3) : 0)), 26, 7, 0.13);
}
/** Roots of the trees far above, coming out of the roof at the origin and hanging down. */
export function hangingRoots(b: TownBuilder, long: number): void {
  const r = b.rnd, n = b.fine ? 5 + Math.floor(r() * 4) : 3;
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, q = r() * 0.9, L = long * (i ? 0.35 + 0.55 * r() : 1), w = (0.03 + 0.045 * r()) * (b.fine ? 1 : 1.5) * (1 + long * 0.08), ph = r() * 9, m = b.fine ? 12 : 5;
    b.wear({ layer: PLAIN, tint: [0.20 + 0.06 * r(), 0.135, 0.080], rough: 1, weather: 0 });
    stem(b, Array.from({ length: m + 1 }, (_, k) => { const t = k / m; return V(Math.sin(a) * q * (1 + 0.5 * t) + 0.10 * Math.sin(t * 7 + ph), 0.8 - (L + 0.8) * t, Math.cos(a) * q * (1 + 0.5 * t) + 0.10 * Math.cos(t * 6 + ph)); }), (t) => w * (1 - t) ** 0.8 + 0.004, 6);
  }
}
/** The boat of the lake: broad, brown, with a jar on a stick at the bow. Runs along z. */
export function puntBoat(b: TownBuilder): void {
  const n = b.fine ? 14 : 7, L = 3.6, half = (t: number): number => 0.62 * Math.max(0.02, 1 - Math.abs(t * 2 - 1) ** 3.2) ** 0.6, keel = (t: number): number => -0.16 + 0.42 * Math.abs(t * 2 - 1) ** 3, top = (t: number): number => 0.38 + 0.20 * Math.abs(t * 2 - 1) ** 2.4;
  const cut = (i: number): THREE.Vector3[] => { const t = i / n, z = -L / 2 + L * t, w = half(t), y0 = keel(t), y1 = top(t); return [V(-w, y1, z), V(-w * 0.92, (y0 + y1) / 2, z), V(-w * 0.5, y0, z), V(w * 0.5, y0, z), V(w * 0.92, (y0 + y1) / 2, z), V(w, y1, z)]; };
  const rows = Array.from({ length: n + 1 }, (_, i) => cut(i));
  b.wear({ layer: BOARDS, metres: 1.6, tint: [1.0, 0.72, 0.50], weather: 0.2 }).skin(rows, 0.3, 0.3); b.wear({ layer: BOARDS, metres: 1.6, tint: [1.5, 1.15, 0.82], weather: 0.1 }).skin([...rows].reverse().map((r) => r.map((p) => V(p.x * 0.93, p.y + 0.03, p.z * 0.97))), 0.3, 0.3);
  for (const s of [-1, 1]) { b.wear(oak(b, 0.9)); for (let i = 0; i < n; i++) b.pole(V(s * half(i / n), top(i / n), -L / 2 + (L * i) / n), V(s * half((i + 1) / n), top((i + 1) / n), -L / 2 + (L * (i + 1)) / n), 0.035, 0.035, 6); }
  for (const z of [-0.7, 0.65]) b.wear(deal(b, 0.9)).box(0, 0.30, z, 1.12, 0.05, 0.30);
  b.wear(oak(b, 0.9)).pole(V(0, 0.3, -L / 2 + 0.1), V(0, 1.55, -L / 2 - 0.12), 0.028, 0.024, 6).pole(V(0, 1.55, -L / 2 - 0.12), V(0, 1.50, -L / 2 - 0.42), 0.020, 0.020, 6); b.moved(0, 1.12, -L / 2 - 0.42, 0, () => jarLight(b, 0.105));
  b.wear(oak(b, 1.05)).pole(V(0.3, 0.34, -1.1), V(0.42, 0.46, 1.6), 0.026, 0.026, 6); b.moved(0.43, 0.46, 1.75, 0, () => { b.box(0, 0, 0, 0.18, 0.025, 0.42); });
}

/** The molehill in Willowbrook: fresh soil on the lawn, a round door in it, and the hoist of the lift on top. Front to +z. */
export function molehill(b: TownBuilder): void {
  const nx = b.fine ? 30 : 13, nz = b.fine ? 18 : 8, ph = 2.3, W = 3.3, H = 3.2, D = 4.9;
  const at = (u: number, v: number): THREE.Vector3 => { const a = u * HIDDEN, e = Math.max(0, 1 - Math.max(0, (v - 0.28) / 0.72) ** 2.2) ** 0.5, s = 0.16 + 0.84 * e, swell = 0.13 * Math.sin(a * 6 + ph + v * 5) + 0.10 * Math.sin(v * 13 + a * 4); return V(Math.sin(a) * W * s * (1 + 0.12 * v) + swell, Math.max(-0.2, Math.cos(a) ** 0.85 * H * e + swell * Math.cos(a) - 0.12), -v * D); };
  const rows = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: nz + 1 }, (_v, j) => at((i / nx) * 2 - 1, j / nz)));
  b.wear({ layer: PLAIN, tint: b.fine ? [0.150, 0.088, 0.050] : [0.36, 0.23, 0.14], rough: 1, weather: 0.25 }).skin(rows, 0.5, 0.5);
  { const edge = rows.map((c) => c[0].clone().setZ(0.02)), inner = edge.map((_, i) => { const a = ((i / nx) * 2 - 1) * HIDDEN * 1.02; return V(Math.sin(a) * 1.9, Math.max(-0.2, 0.95 + Math.cos(a) * 1.9 - (Math.abs(a) > 1.4 ? 1 : 0)), 0.02); }); b.skin([edge, inner], 0.5, 0.5); }
  // clods on it and round it, and grass that came up with them
  for (let i = 0; i < (b.fine ? 120 : 26); i++) { const p = at(b.rnd() * 2 - 1, b.rnd() * 0.95), s = 0.07 + b.rnd() ** 2 * 0.20; b.moved(p.x, p.y - s * 0.2, p.z, b.rnd() * 6, () => stone(b, s, 0.8, b.fine ? [0.34, 0.21, 0.13] : [0.52, 0.33, 0.20], 0.1)); }
  for (let i = 0; i < (b.fine ? 46 : 10); i++) { const a = b.rnd() * TAU, x = Math.sin(a) * (W + 0.2 + b.rnd() * 0.9), z = -D * 0.45 + Math.cos(a) * (D * 0.5 + 0.2 + b.rnd() * 0.8); if (z > -0.4 && Math.abs(x) < 1.6) continue; b.moved(x, -0.03, z, b.rnd() * 6, () => stone(b, 0.06 + b.rnd() * 0.13, 0.8, b.fine ? [0.34, 0.21, 0.13] : [0.52, 0.33, 0.20], 0.1)); }
  fuzz(b, 420, () => { const p = at(b.rnd() * 2 - 1, 0.25 + b.rnd() * 0.7); return [p, V((b.rnd() - 0.5) * 0.6, 1, (b.rnd() - 0.5) * 0.6).normalize()]; }, 2.2);
  // the front
  b.moved(0, 0, 0.10, 0, () => { archFace(b, 3.5, 2.75, -0.05, { layer: PLASTER, metres: 3, tint: b.fine ? [1.22, 0.96, 0.68] : [0.98, 0.76, 0.54], weather: 0.24 }); archStones(b, 3.5, 2.75, 0.34, 0.8, cobble); roundDoor(b, 1.0, tone(0xc8882c, 0.6)); capAwning(b, 2.28, 1.22, [0.50, 0.050, 0.024]); });
  lantern(b, -1.35, 1.85, 0.52, 0.42);
  b.wear(block(1.05)).box(0, 0.02, 0.6, 1.9, 0.12, 0.8);
  b.moved(1.75, 0, 0.75, -0.3, () => crate(b, 1)); b.moved(-2.35, 0, 0.7, 0.35, () => tools(b));
  // the hoist: two posts, a wheel, a rope that goes down into the hill
  b.moved(0, H - 0.35, -1.9, 0, () => { for (const s of [-1, 1]) { b.wear(oak(b, 0.95)).timber(V(s * 0.95, -0.4, 0.35), V(s * 0.12, 1.75, 0), V(0, 0, 1), 0.13, 0.13).timber(V(s * 0.95, -0.4, -0.35), V(s * 0.12, 1.75, 0), V(0, 0, 1), 0.13, 0.13); } facing(b, 0, 1.38, -0.05, () => b.wear(oak(b, 0.8)).lathe(0, 0, [[0.26, 0], [0.32, 0], [0.29, 0.05], [0.32, 0.10], [0.26, 0.10], [0.24, 0.05], [0.26, 0]], 18)); b.wear(IRON).box(0, 1.38, 0, 0.62, 0.05, 0.05); b.wear(ROPE).pole(V(0.29, 1.38, 0), V(0.29, -0.3, 0), 0.025, 0.025, 6, false).pole(V(-0.29, 1.38, 0), V(-0.29, -0.3, 0), 0.025, 0.025, 6, false); });
}
/** Stone of the caves lying about. */
export const caveLump = (b: TownBuilder, s: number, tall = 0.8, k = 1): void => stone(b, s, tall, [CAVE_ROCK[0] * k, CAVE_ROCK[1] * k, CAVE_ROCK[2] * k], 0.18);
/** Socks and a waistcoat on a line between two poles, along x. */
export function washing(b: TownBuilder, long: number): void {
  for (const s of [-1, 1]) b.wear(oak(b, 0.85)).pole(V((s * long) / 2, 0, 0), V((s * long) / 2, 2.0, 0), 0.05, 0.04, 7); const y = (x: number): number => 1.92 - 0.16 * (1 - (2 * x / long) ** 2), m = 8; b.wear(ROPE); for (let i = 0; i < m; i++) { const x0 = -long / 2 + (long * i) / m, x1 = x0 + long / m; b.pole(V(x0, y(x0), 0), V(x1, y(x1), 0), 0.010, 0.010, 4, false); }
  const cols: Tone[] = [[0.42, 0.10, 0.06], [0.50, 0.42, 0.30], [0.08, 0.20, 0.24], [0.46, 0.28, 0.06], [0.16, 0.24, 0.11]], n = Math.floor(long / 0.62);
  for (let i = 0; i < n; i++) { const x = -long / 2 + 0.45 + ((long - 0.9) * i) / (n - 1), c = cols[i % 5], big = i % 3 === 1, w = big ? 0.42 : 0.17, h = big ? 0.62 : 0.46; const rows = Array.from({ length: 4 }, (_, k) => Array.from({ length: 5 }, (_v, j) => { const t = j / 4; return V(x - w / 2 + (w * k) / 3 + (!big && t > 0.7 ? 0.10 : 0), y(x) - h * t, 0.01 * Math.sin(k * 2 + j)); })); b.cloth(rows, (_, j) => (!big && j === 0 ? [0.5, 0.45, 0.36] : c), 0, () => 0); }
}

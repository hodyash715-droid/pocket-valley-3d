import * as THREE from 'three';
import { facing, IRON, paint, spun, STEEL } from '../clockwork/kit';
import type { Tone } from '../desert/structures';
import { flag } from '../town/castle';
import { V, type TownBuilder } from '../town/craft';
import { PARK } from '../../data/park';
import { LOOP, onTrack, TRACK, type TrackSpot } from './coaster';
import { parkHeight } from './land';
import { ball, BLACK, BLUE, BULBS, Bulbs, CREAM, cutout, finial, GOLD, GOLDEN, GREEN, limb, lit, MIRROR, old, oval, PINK, planks, polar, RED, round, SHOW, shiny, star, stickOfRock, stripedRoof, TAU, TEAL, valance, VIOLET } from './kit';

/** The rides of Merrymoor. What turns is made round its own origin; the caller turns it (see index.ts). */

// ------------------------------------------------------------------------------------------------
// The carousel
// ------------------------------------------------------------------------------------------------

/** What stands still: a round step and the skirt under the floor. */
/** Cream seen from below: the light from the ground is green, so the paint leans the other way. */
const SHADED: Tone = [0.64, 0.46, 0.90];
export function carouselFoot(b: TownBuilder, r: number): void {
  const n = b.fine ? 48 : 20;
  b.wear(old(CREAM, 0.7)).lathe(0, 0, [[r + 0.34, 0], [r + 0.34, 0.16], [r - 0.3, 0.16]], n, { smooth: false });
  b.wear(old(RED, 0.7)).lathe(0, 0, [[r - 0.02, 0.1], [r - 0.02, 0.36]], n);
}
/** The floor with the drum of mirrors in its middle, and the roof that hangs from it. Turns. */
export function carouselBody(b: TownBuilder, r: number, h: number, bulbs: Bulbs): void {
  const n = b.fine ? 48 : 24, rim = r + 0.45, eaves = h - 2.75;
  // floor: boards laid like slices, with a gold edge
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = ((i + 1) / n) * TAU, k = 0.84 + b.rnd() * 0.3; b.wear({ ...planks(b, 1.05), rough: 0.6 }).shade(k); b.quad(polar(a, r, 0.42), polar(c, r, 0.42), polar(c, 1.4, 0.42), polar(a, 1.4, 0.42)); }
  b.wear(GOLD).lathe(0, 0, [[r + 0.02, 0.30], [r + 0.07, 0.36], [r + 0.02, 0.43], [r - 0.10, 0.43]], n);
  // drum: twelve panels, painted ones and old mirrors by turns
  const sides = 12, q = 1.52;
  round(b, q * Math.cos(Math.PI / sides), sides, (_a, i) => {
    const w = 2 * q * Math.sin(Math.PI / sides), z = 0;
    b.wear(shiny(i % 2 ? TEAL : RED, 0.9)).panel(-w / 2, w / 2, 0.42, eaves + 0.9, z);
    b.wear(GOLD).box(0, 1.0, z + 0.02, w * 0.86, 0.05, 0.05).box(0, eaves - 0.2, z + 0.02, w * 0.86, 0.05, 0.05).box(-w / 2, eaves / 2 + 0.3, z, 0.06, eaves, 0.08);
    b.wear(MIRROR); cutoutArch(b, w * 0.34, 1.2, eaves - 0.45, z + 0.03);
    if (b.fine) { b.wear(GOLD); for (let k = 0; k < 3; k++) ball(b, (k - 1) * w * 0.24, 0.72, z + 0.02, 0.05, 8); }
  });
  // roof: striped, with rounding boards, mirrors in oval frames and bulbs all the way round
  const ribs = 18;
  stripedRoof(b, rim, eaves + 0.62, h - eaves - 1.0, ribs, [RED, CREAM], { sag: 0.035, curl: 0.5 });
  b.wear(paint(SHADED, 0.7)); b.lathe(0, 0, [[rim - 0.04, eaves + 0.60], [1.5, eaves + 0.86]], n, { inside: true });
  round(b, rim * Math.cos(Math.PI / ribs), ribs, (_a, i) => {
    const w = 2 * rim * Math.sin(Math.PI / ribs);
    cutout(b, [[-w / 2, eaves + 0.02], [w / 2, eaves + 0.02], [w / 2, eaves + 0.62], [w * 0.30, eaves + 0.70], [0, eaves + 0.98], [-w * 0.30, eaves + 0.70], [-w / 2, eaves + 0.62]], 0, eaves + 0.36, -0.07, 0, shiny(i % 2 ? CREAM : TEAL), true);
    cutout(b, oval(0, eaves + 0.40, w * 0.25, 0.22, b.fine ? 18 : 8), 0, eaves + 0.40, 0, 0.035, GOLD);
    cutout(b, oval(0, eaves + 0.40, w * 0.19, 0.165, b.fine ? 18 : 8), 0, eaves + 0.40, 0, 0.05, i % 3 ? MIRROR : shiny(SHOW[(i / 3) % 6 | 0]));
    b.wear(GOLD).box(0, eaves + 0.0, 0.01, w, 0.07, 0.10);
    for (let k = 0; k < 4; k++) bulbs.put(b, V((-0.5 + (k + 0.5) / 4) * w, eaves - 0.0, 0.09), (i * 4 + k) / 6, undefined, 0.055);
    bulbs.put(b, V(0, eaves + 1.0, 0.0), i / 2, BULBS[i % 5], 0.075);
  });
  valance(b, rim * 0.985, eaves - 0.02, ribs * 2, 0.34, [RED, GOLDEN, TEAL]);
  finial(b, 0, h - 0.42, 0, 0.62); flag(b, 0, h - 0.1, 0, 1.7, RED, 1.2, 0.5);
  // brass rods for the animals
  for (const [q2, m, off] of [[4.75, 12, 0], [3.25, 9, 0.2]] as const) round(b, q2, m, () => { b.wear(GOLD).pole(V(0, 0.42, 0), V(0, eaves + 0.75, 0), 0.032, 0.032, 8, false); }, off);
  if (b.fine) round(b, r - 0.12, 6, () => { b.wear(GOLD).pole(V(0, 0.42, 0), V(0, eaves + 0.6, 0), 0.045, 0.045, 8, false); }, 0.26);
}
function cutoutArch(b: TownBuilder, half: number, y0: number, y1: number, z: number): void {
  const n = b.fine ? 10 : 4, spring = y1 - half, line: [number, number][] = [[half, y0], ...Array.from({ length: n + 1 }, (_, i): [number, number] => { const a = (i / n) * Math.PI; return [Math.cos(a) * half, spring + Math.sin(a) * half]; }), [-half, y0]];
  cutout(b, line, 0, (y0 + y1) / 2, z - 0.02, z, MIRROR);
}
/** Every third animal of both rings; their floor is at y = 0. They look the way the carousel turns. */
export function carouselHorses(b: TownBuilder, which: number): void {
  const coats: Tone[] = [CREAM, [0.10, 0.075, 0.06], [0.62, 0.50, 0.34], [0.30, 0.30, 0.31], [0.05, 0.20, 0.10], [0.62, 0.40, 0.06]];
  for (const [r, m, off] of [[4.75, 12, 0], [3.25, 9, 0.2]] as const) for (let i = which; i < m; i += 3) {
    const a = off + (i / m) * TAU, k = i + (r < 4 ? 5 : 0);
    b.within(new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, 0, r)), () => { b.moved(0, 0, 0, Math.PI / 2, () => { horse(b, coats[k % 6], SHOW[(k * 5 + 1) % 6], r < 4 ? 0.82 : 0.96); }); });
  }
}
export function horse(b: TownBuilder, coat: Tone, cloth: Tone, s: number): void {
  b.within(new THREE.Matrix4().makeScale(s, s, s), () => {
    const c = shiny(coat), light = coat[0] + coat[1] > 0.6, hair: Tone = light ? [0.60, 0.36, 0.07] : [0.66, 0.60, 0.48];
    b.wear(c);
    limb(b, [[0, 1.05, -0.74, 0.03], [0, 1.09, -0.62, 0.20], [0, 1.08, -0.36, 0.265], [0, 1.03, 0.02, 0.235], [0, 1.07, 0.36, 0.25], [0, 1.14, 0.58, 0.16], [0, 1.18, 0.66, 0.02]], 14, 3, 0.86);
    limb(b, [[0, 1.10, 0.36, 0.20], [0, 1.38, 0.58, 0.15], [0, 1.64, 0.70, 0.112], [0, 1.77, 0.82, 0.115], [0, 1.68, 1.00, 0.10], [0, 1.54, 1.16, 0.075], [0, 1.47, 1.23, 0.03]], 12, 3, 0.72);
    for (const e of [-1, 1]) limb(b, [[e * 0.055, 1.82, 0.76, 0.035], [e * 0.075, 1.93, 0.75, 0.03], [e * 0.075, 1.99, 0.77, 0.004]], 6, 1);
    // legs at a gallop
    for (const [x, line] of [
      [0.13, [[0.96, 0.42, 0.11], [0.74, 0.70, 0.068], [0.50, 0.66, 0.048], [0.36, 0.54, 0.05]]], [-0.13, [[0.96, 0.42, 0.11], [0.68, 0.62, 0.068], [0.46, 0.84, 0.046], [0.38, 1.00, 0.05]]],
      [0.13, [[1.0, -0.44, 0.15], [0.74, -0.60, 0.085], [0.54, -0.90, 0.052], [0.50, -1.10, 0.05]]], [-0.13, [[1.0, -0.44, 0.15], [0.70, -0.50, 0.085], [0.46, -0.76, 0.052], [0.34, -0.90, 0.05]]],
    ] as [number, number[][]][]) {
      limb(b, line.map(([y, z, r]) => [x, y, z, r] as const), 8, 2);
      const [y, z] = line[3]; b.wear(GOLD); ball(b, x, y - 0.02, z + 0.02, 0.066, 8); b.wear(c);
    }
    // mane, forelock and tail
    b.wear(shiny(hair));
    for (let i = 0; i < 6; i++) { const t = i / 5, y = 1.30 + t * 0.52, z = 0.34 + t * 0.34; limb(b, [[0, y, z, 0.05], [0.09, y + 0.03, z - 0.12, 0.055], [0.12, y - 0.13, z - 0.16, 0.035], [0.13, y - 0.24, z - 0.10, 0.004]], 6, 2); }
    limb(b, [[0, 1.86, 0.80, 0.03], [0, 1.88, 0.92, 0.035], [0, 1.78, 1.02, 0.006]], 6, 2);
    limb(b, [[0, 1.12, -0.70, 0.05], [0, 1.18, -0.90, 0.085], [0, 0.96, -1.08, 0.095], [0, 0.72, -1.10, 0.05], [0, 0.60, -1.20, 0.004]], 8, 3);
    // cloth, saddle, bridle
    b.wear(shiny(cloth)); limb(b, [[0, 1.075, -0.30, 0.276], [0, 1.045, -0.02, 0.252], [0, 1.075, 0.22, 0.262]], 14, 2, 0.88);
    b.wear(GOLD); for (const [z, y, r] of [[-0.30, 1.075, 0.284], [0.22, 1.075, 0.270]] as const) limb(b, [[0, y, z - 0.02, r], [0, y, z + 0.02, r]], 14, 1, 0.88);
    limb(b, [[0, 1.12, 0.52, 0.225], [0, 1.15, 0.555, 0.21]], 12, 1, 0.80); limb(b, [[0, 1.60, 1.085, 0.10], [0, 1.585, 1.11, 0.096]], 10, 1, 0.76); limb(b, [[0, 1.725, 0.955, 0.118], [0, 1.71, 0.985, 0.116]], 10, 1, 0.74);
    b.wear(shiny([0.20, 0.07, 0.03])); limb(b, [[0, 1.33, -0.20, 0.10], [0, 1.31, 0.0, 0.085], [0, 1.36, 0.17, 0.07]], 10, 2, 1.5);
    b.wear(BLACK); for (const e of [-1, 1]) ball(b, e * 0.077, 1.76, 0.88, 0.022, 6);
    if (b.fine) for (let i = 0; i < 5; i++) { b.wear(shiny(SHOW[i % 6])); const a = -0.9 + i * 0.45; ball(b, Math.sin(a) * 0.20, 1.12 - Math.cos(a) * 0.20 + 0.02, 0.60, 0.03, 8); }
  });
}

// ------------------------------------------------------------------------------------------------
// The big wheel
// ------------------------------------------------------------------------------------------------

/** What stands still: four legs each side of the wheel, the engine in its shed, the platform and a gate. Hub at (0, y). */
export function wheelFrame(b: TownBuilder, y: number, r: number, bulbs: Bulbs): void {
  for (const s of [-1, 1]) {
    const hub = V(0, y, s * 1.35);
    for (const e of [-1, 1]) {
      const foot = V(e * 6.2, 0, s * 3.0);
      b.wear(shiny(TEAL)).pole(foot, hub, 0.20, 0.15, 10);
      b.wear(old(CREAM, 0.55)).box(foot.x, 0.18, foot.z, 1.1, 0.42, 1.1);
      if (b.fine) for (let i = 1; i < 6; i++) { const p = foot.clone().lerp(hub, i / 6); b.wear(GOLD).pole(p.clone().add(V(-e * 0.045, -0.10, 0)), p.clone().add(V(e * 0.045, 0.10, 0)), 0.215, 0.21, 10); }
      bulbs.row(b, (t) => foot.clone().lerp(hub, 0.10 + t * 0.86).add(V(0, 0.02, s * 0.2)), 14, BULBS, 0.075, 0.12);
    }
    for (const t of [0.26, 0.52, 0.76]) { const p = V(-6.2, 0, s * 3.0).lerp(hub, t), q = V(6.2, 0, s * 3.0).lerp(hub, t); b.wear(shiny(TEAL, 0.9)).pole(p, q, 0.085, 0.085, 8); }
    for (const [t, u] of [[0.0, 0.26], [0.26, 0.52]] as const) for (const e of [-1, 1]) { const p = V(e * -6.2, 0, s * 3.0).lerp(hub, t), q = V(e * 6.2, 0, s * 3.0).lerp(hub, u); b.wear(shiny(CREAM, 0.9)).pole(p, q, 0.045, 0.045, 6, false); }
    spun(b, 0, y, s * 1.42, 0, () => { b.wear(GOLD); facing(b, 0, 0, 0, () => { b.lathe(0, 0, [[0.62, -0.12], [0.62, 0.12], [0.42, 0.20], [0.001, 0.20]], 20); if (s < 0) b.lathe(0, 0, [[0.001, -0.20], [0.62, -0.12]], 20); }); });
    if (s > 0) spun(b, 0, y, 1.66, 0, () => { cutout(b, star(0, 0, 0.9, 8, 0.52), 0, 0, 0, 0.07, shiny(RED), true); cutout(b, star(0, 0, 0.55, 8, 0.52, 0.39), 0, 0, 0.07, 0.12, GOLD); });
  }
  b.wear(IRON).pole(V(0, y, -1.5), V(0, y, 1.5), 0.24, 0.24, 14);
  // platform with a striped gate, and the shed with the engine that has never been switched off
  for (let i = 0; i < (b.fine ? 14 : 3); i++) { const n = b.fine ? 14 : 3; b.wear(planks(b)); b.box(-3.3 + ((i + 0.5) * 6.6) / n, 0.07, 3.2, 6.6 / n - 0.012, 0.14, 1.9); }
  for (const s of [-1, 1]) { stickAt(b, s * 1.35, 4.1, 2.5, RED); stickAt(b, s * 3.25, 4.1, 1.15, BLUE); for (const h of [0.5, 0.95]) b.wear(shiny(RED)).pole(V(s * 1.35, h, 4.1), V(s * 3.25, h, 4.1), 0.035, 0.035, 6, false); }
  cutout(b, [[-1.75, 2.45], [1.75, 2.45], [1.62, 2.95], [0.8, 3.2], [0, 3.42], [-0.8, 3.2], [-1.62, 2.95]], 0, 2.8, 4.05, 4.15, shiny(BLUE), true);
  cutout(b, star(0, 2.88, 0.30), 0, 2.88, 4.15, 4.18, GOLD);
  bulbs.row(b, (t) => { const a = Math.PI * (1 - t); return V(Math.cos(a) * 1.66, 2.58 + Math.sin(a) * 0.72, 4.18); }, 13, undefined, 0.06, 0.16);
  b.lights.push(b.world(V(0, 2.3, 4.6)));
  b.moved(8.2, 0, -0.2, 0, () => {
    b.wear(old(GREEN, 0.8)).box(0, 0.95, 0, 1.9, 1.9, 1.6); b.wear(old(RED, 0.7)); b.quad(V(-1.1, 1.85, 0.95), V(1.1, 1.85, 0.95), V(1.1, 2.25, -0.95), V(-1.1, 2.25, -0.95)); b.quad(V(1.1, 1.8, 0.95), V(-1.1, 1.8, 0.95), V(-1.1, 2.2, -0.95), V(1.1, 2.2, -0.95));
    b.wear(STEEL).pole(V(-1.1, 0.7, 0), V(-2.6, 0.7, 0), 0.06, 0.06, 8); facing(b, -0.3, 1.1, 0.82, () => { b.wear(IRON).lathe(0, 0, [[0.34, 0], [0.34, 0.05], [0.27, 0.07], [0.27, 0.0]], 18); }); b.wear(GOLD).pole(V(0.55, 1.0, 0.85), V(0.72, 1.45, 1.0), 0.025, 0.025, 6); b.wear(shiny(RED)); ball(b, 0.72, 1.47, 1.0, 0.07, 8);
  });
}
const stickAt = (b: TownBuilder, x: number, z: number, h: number, c: Tone): void => { b.moved(x, 0, z, 0, () => { stickOfRock(b, h, 0.075, c); b.wear(GOLD); ball(b, 0, h + 0.07, 0, 0.12, 10); }); };

/** The wheel itself round its hub, in the x-y plane. */
export function wheelRing(b: TownBuilder, r: number, cars: number, bulbs: Bulbs): void {
  const n = b.fine ? cars * 4 : cars * 2, P = (a: number, q: number, z: number): THREE.Vector3 => V(Math.sin(a) * q, Math.cos(a) * q, z);
  for (const s of [-1, 1]) {
    const z = s * 0.92;
    for (const [q, w, c] of [[r + 0.34, 0.075, RED], [r - 0.75, 0.055, CREAM], [r * 0.52, 0.05, RED]] as [number, number, Tone][]) { b.wear(shiny(c)); for (let i = 0; i < n; i++) b.pole(P((i / n) * TAU, q, z), P(((i + 1) / n) * TAU, q, z), w, w, 6, false); }
    for (let i = 0; i < cars; i++) {
      const a = (i / cars) * TAU, h = a + Math.PI / cars, g = a - Math.PI / cars;
      b.wear(shiny(i % 2 ? CREAM : TEAL)).pole(P(a, 0.35, z * 0.86), P(a, r + 0.34, z), 0.06, 0.05, 6, false);
      b.wear(shiny(CREAM, 0.9)).pole(P(a, r - 0.75, z), P(h, r + 0.34, z), 0.032, 0.032, 5, false).pole(P(a, r - 0.75, z), P(g, r + 0.34, z), 0.032, 0.032, 5, false);
      b.pole(P(h, 0.35, z * 0.86), P(h, r - 0.75, z), 0.026, 0.026, 5, false);
      if (b.fine || s > 0) b.pole(P(a, r * 0.52, z), P(h, r - 0.75, z), 0.026, 0.026, 5, false).pole(P(a, r * 0.52, z), P(g, r - 0.75, z), 0.026, 0.026, 5, false);
      if (s > 0) {
        spun(b, 0, 0, z + 0.05, -h, () => { cutout(b, star(0, r - 0.2, 0.36, 5), 0, r - 0.2, 0, 0.03, GOLD, true); });
        bulbs.row(b, (t) => P(a, 1.6 + t * (r - 2.6), z + 0.08), 12, BULBS[i % 5], 0.085, 0.085);
        for (let k = 0; k < 4; k++) bulbs.put(b, P(a + (k / 4) * (TAU / cars), r + 0.34, z + 0.09), (i * 4 + k) / 8, undefined, 0.095);
      }
    }
    b.wear(GOLD); facing(b, 0, 0, s * 0.80, () => { b.lathe(0, 0, [[0.52, -0.08], [0.52, 0.08]], 18).lathe(0, 0, [[0.52, 0.08], [0.22, 0.10]], 18).lathe(0, 0, [[0.22, -0.10], [0.52, -0.08]], 18); });
  }
  for (let i = 0; i < cars; i++) { const a = (i / cars) * TAU; b.wear(IRON).pole(P(a, r, -0.92), P(a, r, 0.92), 0.05, 0.05, 8); if (b.fine) { b.wear(shiny(RED)); b.pole(P(a + Math.PI / cars, r - 0.75, -0.92), P(a + Math.PI / cars, r - 0.75, 0.92), 0.035, 0.035, 6, false); } }
}
/** A cabin that hangs from its axle (the origin): a round tub with a bench, four rods and a striped roof. */
export function cabin(b: TownBuilder, c: Tone, dark: Tone = CREAM): void {
  const n = b.fine ? 20 : 10;
  b.wear(shiny(c)).lathe(0, 0, [[0.001, -1.93], [0.42, -1.92], [0.60, -1.80], [0.70, -1.56], [0.735, -1.22]], n);
  b.wear(shiny(dark)).lathe(0, 0, [[0.66, -1.20], [0.62, -1.50], [0.001, -1.55]], n, { inside: true }); b.wear(GOLD).lathe(0, 0, [[0.735, -1.24], [0.775, -1.19], [0.735, -1.13], [0.66, -1.17]], n);
  b.wear(shiny(dark)); round(b, 0.70, 10, (_a, i) => { if (i % 2) return; b.quad(V(-0.13, -1.62, 0.0), V(0.13, -1.62, 0.0), V(0.13, -1.28, 0.035), V(-0.13, -1.28, 0.035)); });
  for (let i = 0; i < 4; i++) b.wear(GOLD).pole(polar(i * 1.571 + 0.785, 0.68, -1.18), polar(i * 1.571 + 0.785, 0.62, -0.1), 0.022, 0.022, 6, false);
  stripedRoof(b, 0.88, -0.14, 0.52, 10, [c, dark], { sag: 0.05 }); b.wear(shiny(dark, 0.6)).lathe(0, 0, [[0.86, -0.15], [0.001, -0.06]], n, { inside: true }); valance(b, 0.86, -0.13, 10, 0.15, [dark, c]); finial(b, 0, 0.34, 0, 0.22);
  b.wear(planks(b)).box(0, -1.38, -0.30, 0.95, 0.06, 0.34);
}

// ------------------------------------------------------------------------------------------------
// The flying chairs and the teacups
// ------------------------------------------------------------------------------------------------

export function swingFoot(b: TownBuilder, h: number, bulbs: Bulbs): void {
  b.wear(old(CREAM, 0.6)).lathe(0, 0, [[4.6, 0], [4.6, 0.12], [1.5, 0.12]], b.fine ? 40 : 16, { smooth: false });
  const sides = 8, q = 1.62;
  round(b, q * Math.cos(Math.PI / sides), sides, (_a, i) => {
    const w = 2 * q * Math.sin(Math.PI / sides);
    b.wear(shiny(i % 2 ? BLUE : CREAM)).panel(-w / 2, w / 2, 0.12, 2.5, 0); b.wear(GOLD).box(0, 0.24, 0.01, w, 0.10, 0.08).box(0, 2.46, 0.02, w + 0.03, 0.12, 0.14).box(-w / 2, 1.3, 0, 0.06, 2.4, 0.09);
    if (i % 2) cutoutArch(b, w * 0.32, 0.6, 2.15, 0.03); else cutout(b, star(0, 1.4, 0.36, 5), 0, 1.4, 0, 0.04, shiny(RED));
    for (let k = 0; k < 3; k++) bulbs.put(b, V((k - 1) * w * 0.32, 2.55, 0.08), (i * 3 + k) / 6, BULBS[(i + k) % 5], 0.06);
  });
  b.wear(shiny(CREAM)).lathe(0, 0, [[1.66, 2.5], [0.9, 2.72], [0.55, 3.1], [0.36, 3.7], [0.30, h - 1.6], [0.44, h - 1.3]], 16);
  for (let i = 0; i < 6; i++) { b.wear(GOLD).lathe(0, 0, [[0.36 - i * 0.008, 3.9 + i * 0.5], [0.42 - i * 0.008, 3.96 + i * 0.5], [0.36 - i * 0.008, 4.02 + i * 0.5]], 16); }
}
/** The crown with everything that flies from it. Origin at its middle, where the mast ends; turns round y. */
export function swingCrown(b: TownBuilder, bulbs: Bulbs): void {
  const r = 3.9, n = b.fine ? 32 : 16;
  stripedRoof(b, r + 0.15, 0.25, 1.75, 16, [BLUE, CREAM], { sag: 0.04, curl: 0.55 }); b.wear(paint(SHADED, 0.7)).lathe(0, 0, [[r, 0.22], [0.4, 0.5]], n, { inside: true });
  round(b, (r + 0.14) * Math.cos(Math.PI / 16), 16, (_a, i) => { const w = 2 * (r + 0.14) * Math.sin(Math.PI / 16); cutout(b, [[-w / 2, -0.30], [w / 2, -0.30], [w / 2, 0.24], [0, 0.52], [-w / 2, 0.24]], 0, 0.05, -0.06, 0, shiny(i % 2 ? GOLDEN : RED), true); cutout(b, oval(0, 0.02, w * 0.22, 0.17, b.fine ? 16 : 7), 0, 0.02, 0, 0.03, i % 2 ? MIRROR : shiny(BLUE)); for (let k = 0; k < 3; k++) bulbs.put(b, V((-0.5 + (k + 0.5) / 3) * w, -0.30, 0.05), (i * 3 + k) / 6, undefined, 0.06); });
  valance(b, r + 0.06, -0.28, 32, 0.26, [CREAM, BLUE]); finial(b, 0, 1.95, 0, 0.55);
  b.wear(IRON).lathe(0, 0, [[0.5, -0.7], [0.5, 0.2]], 14); for (let i = 0; i < 8; i++) b.wear(shiny(RED)).pole(polar((i / 8) * TAU, 0.45, -0.5), polar((i / 8) * TAU, r - 0.2, 0.05), 0.045, 0.045, 6, false);
  // the chairs lean out as far as the speed carries them
  const lean = 0.55, long = 4.5;
  for (const [q, m, l, off] of [[r - 0.15, 16, long, 0], [r - 1.35, 10, long * 0.86, 0.17]] as const) round(b, q, m, (_a, i) => {
    b.within(new THREE.Matrix4().makeRotationX(-lean).setPosition(0, -0.05, 0), () => {
      const y = -l; for (const s of [-1, 1]) for (const z of [-0.16, 0.16]) b.wear(STEEL).pole(V(s * 0.12, 0, 0), V(s * 0.24, y + 0.46, z), 0.010, 0.010, 4, false);
      const c = SHOW[i % 6]; b.wear(shiny(c)).box(0, y, 0, 0.52, 0.06, 0.44).box(0.26, y + 0.36, 0, 0.05, 0.66, 0.42); b.wear(GOLD).box(0, y + 0.44, 0.21, 0.52, 0.035, 0.035).box(0, y + 0.44, -0.21, 0.52, 0.035, 0.035).box(-0.24, y + 0.44, 0, 0.04, 0.05, 0.44); b.wear(shiny(CREAM)).box(0.29, y + 0.46, 0, 0.02, 0.28, 0.26);
    });
  }, off);
}

export function cupFloor(b: TownBuilder, r: number, bulbs: Bulbs): void {
  const n = b.fine ? 40 : 18;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = ((i + 1) / n) * TAU; b.wear(old(Math.floor((i / n) * 10) % 2 ? CREAM : PINK, 0.75)); b.quad(polar(a, r, 0.26), polar(c, r, 0.26), polar(c, 0.3, 0.26), polar(a, 0.3, 0.26)); }
  b.wear(GOLD).lathe(0, 0, [[r + 0.02, 0.05], [r + 0.08, 0.16], [r, 0.27]], n);
  // the pot
  b.wear(shiny(CREAM)).lathe(0, 0, [[0.55, 0.26], [0.95, 0.42], [1.18, 0.86], [1.16, 1.36], [0.90, 1.78], [0.52, 1.94]], 24); b.wear(shiny(TEAL)).lathe(0, 0, [[1.185, 0.80], [1.20, 1.02], [1.19, 1.24]], 24);
  b.wear(shiny(PINK)).lathe(0, 0, [[0.62, 1.92], [0.56, 2.04], [0.30, 2.22], [0.10, 2.28]], 20); b.wear(GOLD); ball(b, 0, 2.38, 0, 0.14, 10);
  b.wear(shiny(CREAM)); limb(b, [[1.05, 0.86, 0, 0.20], [1.45, 1.10, 0, 0.14], [1.62, 1.52, 0, 0.10], [1.86, 1.74, 0, 0.085]], 10, 3); limb(b, [[-0.92, 1.62, 0, 0.07], [-1.45, 1.66, 0, 0.075], [-1.62, 1.24, 0, 0.075], [-1.42, 0.82, 0, 0.07], [-1.06, 0.74, 0, 0.06]], 8, 3);
  round(b, 1.19, 8, (_a, i) => { cutout(b, star(0, 1.02, 0.13, 5), 0, 1.02, 0, 0.03, i % 2 ? GOLD : shiny(RED)); });
  round(b, r - 0.08, 18, (_a, i) => { bulbs.put(b, V(0, 0.32, 0), i / 6, BULBS[i % 5], 0.055); });
}
export function teacup(b: TownBuilder, c: Tone, spots = false): void {
  const n = b.fine ? 24 : 12;
  b.wear(shiny(CREAM)).lathe(0, 0, [[0.98, 0.10], [0.92, 0.04], [0.5, 0.0]], n).lathe(0, 0, [[0.98, 0.10], [0.45, 0.07]], n);
  b.wear(shiny(c)).lathe(0, 0, [[0.36, 0.06], [0.50, 0.12], [0.74, 0.34], [0.86, 0.66], [0.93, 1.0]], n); b.wear(GOLD).lathe(0, 0, [[0.93, 0.98], [0.96, 1.02], [0.90, 1.04], [0.86, 1.0]], n);
  b.wear(shiny(CREAM)).lathe(0, 0, [[0.86, 1.0], [0.78, 0.60], [0.60, 0.42], [0.001, 0.40]], n, { inside: true });
  b.wear(shiny(c)); limb(b, [[0.86, 0.86, 0, 0.05], [1.16, 0.86, 0, 0.055], [1.22, 0.56, 0, 0.055], [0.94, 0.38, 0, 0.055], [0.72, 0.38, 0, 0.04]], 8, 3);
  b.wear(GOLD).pole(V(0, 0.4, 0), V(0, 0.80, 0), 0.04, 0.04, 8).lathe(0, 0, [[0.24, 0.78], [0.27, 0.81], [0.24, 0.84], [0.001, 0.83]], 16); if (!b.fine) return;
  round(b, 0.80, 7, (_a, i) => { b.within(new THREE.Matrix4().makeRotationX(-0.30), () => { cutout(b, spots ? oval(0, 0.56, 0.10, 0.10, 12) : star(0, 0.56, 0.13), 0, 0.56, 0, 0.045, i % 2 ? shiny(CREAM) : GOLD); }); });
}

// ------------------------------------------------------------------------------------------------
// The roller coaster
// ------------------------------------------------------------------------------------------------

const at = (s: TrackSpot, side: number, up: number): THREE.Vector3 => V(s.x + s.r[0] * side + s.u[0] * up, s.y + s.r[1] * side + s.u[1] * up, s.z + s.r[2] * side + s.u[2] * up);
/** Rails, sleepers and the tube below them between two spots of the track, in the coordinates of the world. */
export function rails(b: TownBuilder, from: number, to: number, bulbs: Bulbs | null): void {
  const n = TRACK.length, step = b.fine ? 2 : 4, G = 0.46;
  for (let i = from; i < to; i += step) {
    const a = TRACK[i % n], c = TRACK[Math.min(to, i + step) % n];
    b.wear(shiny(CREAM, 0.95)); for (const s of [-1, 1]) b.pole(at(a, s * G, 0), at(c, s * G, 0), 0.062, 0.062, 7, false);
    b.wear(shiny(RED)).pole(at(a, 0, -0.34), at(c, 0, -0.34), 0.115, 0.115, 8, false);
    if (((i - from) / step) % 2 === 0) { b.wear(shiny(RED)); for (const s of [-1, 1]) b.pole(at(a, 0, -0.34), at(a, s * G, -0.03), 0.034, 0.034, 5, false); b.pole(at(a, -G, -0.05), at(a, G, -0.05), 0.030, 0.030, 5, false); }
  }
  if (bulbs) for (let i = from; i < to; i += 5) bulbs.put(b, at(TRACK[i % n], 0.62, -0.05), i / 40, BULBS[Math.floor(i / 5) % 5], 0.065);
}
/** A chain between the rails of the lift. */
export function chain(b: TownBuilder, from: number, to: number): void { b.wear(IRON); for (let i = from; i < to; i += 4) b.pole(at(TRACK[i], 0, 0.02), at(TRACK[i + 4], 0, 0.02), 0.03, 0.03, 4, false); }
/** One trestle under the track: two legs, ledgers and crosses, down to the ground at `floor`. */
export function trestle(b: TownBuilder, i: number, floor: number): void {
  const s = TRACK[i], rx = s.r[0], rz = s.r[2], l = Math.hypot(rx, rz) || 1, ux = rx / l, uz = rz / l, top = s.y - 0.42, high = top - floor;
  if (high < 0.35) return;
  const half = 0.62, spread = half + high * 0.085, P = (e: number, y: number): THREE.Vector3 => { const k = (top - y) / high, w = half + (spread - half) * k; return V(s.x + e * ux * w, y, s.z + e * uz * w); };
  const out = V(s.f[0], 0, s.f[2]).normalize(), c: Tone = [CREAM[0] * 0.92, CREAM[1] * 0.92, CREAM[2] * 0.92], levels = Math.max(1, Math.round(high / 2.7));
  b.wear(old(c, 0.8)); for (const e of [-1, 1]) b.timber(P(e, floor - 0.3), P(e, top), out, 0.19, 0.19);
  b.wear(shiny(RED)).timber(P(-1, top + 0.02).add(V(-ux * 0.2, 0, -uz * 0.2)), P(1, top + 0.02).add(V(ux * 0.2, 0, uz * 0.2)), V(0, 1, 0), 0.20, 0.16);
  for (let k = 0; k < levels; k++) {
    const y0 = floor + (k / levels) * high, y1 = floor + ((k + 1) / levels) * high;
    b.wear(old(c, 0.72)); if (k) b.timber(P(-1, y0), P(1, y0), out, 0.13, 0.10);
    if (high > 1.6) { b.timber(P(-1, y0 + 0.08), P(1, y1 - 0.08), out, 0.10, 0.07); if (b.fine) b.timber(P(1, y0 + 0.08), P(-1, y1 - 0.08), out, 0.10, 0.07); }
  }
  b.wear({ layer: 7, metres: 3, tint: [0.8, 0.78, 0.74], weather: 0.3 }); for (const e of [-1, 1]) { const f = P(e, floor); b.box(f.x, floor + 0.06, f.z, 0.55, 0.30, 0.55); }
}
/** Braces along the track from one trestle to the next. */
export function braces(b: TownBuilder, i: number, j: number, f0: number, f1: number): void {
  const s = TRACK[i], q = TRACK[j], h = Math.min(s.y - f0, q.y - f1); if (h < 3.4) return;
  const levels = Math.floor(h / 2.9), c = old([CREAM[0] * 0.9, CREAM[1] * 0.9, CREAM[2] * 0.9], 0.7);
  for (const e of [-1, 1]) for (let k = 1; k <= levels; k++) {
    const p = (t: TrackSpot, y: number): THREE.Vector3 => { const l = Math.hypot(t.r[0], t.r[2]) || 1, w = 0.62 + (t.y - 0.42 - y) * 0.085; return V(t.x + (e * t.r[0] * w) / l, y, t.z + (e * t.r[2] * w) / l); };
    b.wear(c).timber(p(s, f0 + k * 2.9 - 0.2), p(q, f1 + k * 2.9 - 0.2), V(s.r[0] * e, 0, s.r[2] * e), 0.12, 0.08);
    if (b.fine && k < levels) b.timber(p(s, f0 + k * 2.9), p(q, f1 + (k + 1) * 2.9 - 0.4), V(s.r[0] * e, 0, s.r[2] * e), 0.09, 0.06);
  }
}
/** The frame that carries the loop from outside: two tall legs with a bow over them. In the coordinates of the world. */
export function loopFrame(b: TownBuilder): void {
  // the part of the line that lies above the middle of the loop, and a tube that runs along outside it
  const over = TRACK.filter((s) => s.x > PARK.x + 43 && s.x < PARK.x + 49.8 && Math.abs(s.z - LOOP.z) < LOOP.r * 1.4 && s.y > LOOP.y + LOOP.r * 0.92 && s.u[1] < 0.25);
  if (over.length < 6) return;
  const m = b.fine ? 18 : 9, at = Array.from({ length: m + 1 }, (_, i) => over[Math.round((i / m) * (over.length - 1))]);
  const bow = at.map((s) => V(s.x - s.u[0] * 1.05, s.y - s.u[1] * 1.05, s.z - s.u[2] * 1.05));
  b.wear(shiny(BLUE)); limb(b, bow.map((p) => [p.x, p.y, p.z, 0.15] as const), b.fine ? 12 : 6, 2);
  at.forEach((s, i) => { if (i % (b.fine ? 3 : 2)) return; const p = bow[i]; b.wear(shiny(BLUE)); for (const e of [-1, 1]) b.pole(p, V(s.x + s.r[0] * e * 0.42 - s.u[0] * 0.1, s.y + s.r[1] * e * 0.42 - s.u[1] * 0.1, s.z + s.r[2] * e * 0.42 - s.u[2] * 0.1), 0.055, 0.055, 8, false); });
  for (const p of [bow[0], bow[m]]) {
    const s = Math.sign(p.z - LOOP.z), foot = (dx: number): THREE.Vector3 => V(p.x + dx, parkHeight(p.x + dx, p.z + s * 2.6), p.z + s * 2.6);
    for (const dx of [-1.5, 1.5]) { const f = foot(dx); b.wear(shiny(BLUE)).pole(f, p, 0.15, 0.13, 10); b.wear(old(CREAM, 0.55)).box(f.x, f.y + 0.12, f.z, 0.9, 0.44, 0.9); }
    const l = foot(-1.5).lerp(p, 0.45), q = foot(1.5).lerp(p, 0.45); b.wear(shiny(BLUE)).pole(l, q, 0.08, 0.08, 8);
  }
}

/** A car, its middle on the rails at the origin, front to +z. The first one has the face of a raccoon. */
export function coasterCar(b: TownBuilder, first: boolean, c: Tone): void {
  const L = 0.98, W = 0.62, line = (y: number, w: number, z0: number, z1: number, r: number): THREE.Vector3[] => { const m = b.fine ? 5 : 2, out: THREE.Vector3[] = []; for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const) for (let k = 0; k <= m; k++) { const a = (a0 + k / m) * (Math.PI / 2); out.push(V(sx * (w - r) + Math.cos(a) * r, y, (sz > 0 ? z1 - r : z0 + r) + Math.sin(a) * r)); } return out; };
  const wall = (lines: THREE.Vector3[][], inside = false): void => { const rows = lines[0].map((_, i) => lines.map((l) => l[i])); rows.push(rows[0]); if (inside) rows.reverse(); else rows.reverse(); b.skin(inside ? rows.reverse() : rows); };
  b.wear(shiny(c)); wall([line(0.10, W * 0.80, -L, L, 0.2), line(0.24, W, -L, L + 0.05, 0.28), line(0.62, W * 1.04, -L, L + 0.10, 0.32), line(0.80, W, -L, L + 0.05, 0.30)]);
  b.wear(BLACK); wall([line(0.80, W * 0.92, -L * 0.94, L * 0.96, 0.26), line(0.32, W * 0.86, -L * 0.90, L * 0.90, 0.24)], true); b.box(0, 0.32, 0, W * 1.5, 0.03, L * 1.7);
  b.wear(GOLD); { const p = line(0.81, W * 0.985, -L * 0.995, L * 1.03, 0.30), n = p.length; for (let i = 0; i < n; i++) b.pole(p[i], p[(i + 1) % n], 0.035, 0.035, 6, false); }
  for (const z of [-0.42, 0.30]) { b.wear(shiny([0.16, 0.05, 0.03])).box(0, 0.52, z, W * 1.6, 0.16, 0.42).box(0, 0.86, z - 0.24, W * 1.56, 0.62, 0.12); b.wear(STEEL).pole(V(-W * 0.8, 0.88, z + 0.34), V(W * 0.8, 0.88, z + 0.34), 0.028, 0.028, 6); }
  for (const s of [-1, 1]) for (const z of [-0.62, 0.62]) { b.wear(IRON).box(s * 0.46, 0.02, z, 0.12, 0.24, 0.42); if (b.fine) b.pole(V(s * 0.38, 0.09, z), V(s * 0.56, 0.09, z), 0.10, 0.10, 10); }
  if (b.fine) for (const s of [-1, 1]) b.moved(s * (W * 1.035 + 0.002), 0, 0, (s * Math.PI) / 2, () => { cutout(b, star(0, 0.46, 0.17), 0, 0.46, 0, 0.025, shiny(CREAM)); });
  if (!first) return;
  b.moved(0, 0, L + 0.02, 0, () => {
    const g: Tone = [0.23, 0.22, 0.21], pale: Tone = [0.60, 0.56, 0.48];
    b.wear(shiny(g)); limb(b, [[0, 0.56, -0.24, 0.46], [0, 0.56, 0.04, 0.44], [0, 0.52, 0.24, 0.30], [0, 0.47, 0.42, 0.14], [0, 0.46, 0.52, 0.02]], 16, 3, 1.18);
    for (const s of [-1, 1]) {
      limb(b, [[s * 0.34, 0.92, -0.02, 0.15], [s * 0.42, 1.10, -0.03, 0.12], [s * 0.45, 1.22, -0.03, 0.02]], 9, 2); b.wear(shiny(PINK, 0.7)); limb(b, [[s * 0.36, 0.95, 0.07, 0.09], [s * 0.43, 1.10, 0.05, 0.05], [s * 0.44, 1.14, 0.04, 0.01]], 7, 2);
      b.wear(BLACK); limb(b, [[s * 0.05, 0.66, 0.22, 0.05], [s * 0.22, 0.66, 0.17, 0.13], [s * 0.42, 0.56, 0.02, 0.11], [s * 0.54, 0.48, -0.12, 0.02]], 9, 2); b.wear(lit([1.0, 0.86, 0.5], 0.9)); ball(b, s * 0.20, 0.70, 0.245, 0.088, 12); b.wear(BLACK); ball(b, s * 0.19, 0.70, 0.31, 0.042, 8);
      b.wear(shiny(pale)); limb(b, [[s * 0.07, 0.84, 0.18, 0.03], [s * 0.24, 0.87, 0.12, 0.055], [s * 0.42, 0.76, 0.0, 0.03]], 7, 2); limb(b, [[s * 0.08, 0.42, 0.36, 0.10], [s * 0.20, 0.36, 0.20, 0.11], [s * 0.36, 0.34, 0.04, 0.05]], 8, 2); b.wear(shiny(g));
    }
    b.wear(BLACK); ball(b, 0, 0.55, 0.47, 0.085, 10, 0.8);
  });
}

/** The platform where people get in: along x, `long` metres; the track runs behind it at z = -3.6. Looks to +z. */
export function coasterStation(b: TownBuilder, long: number, bulbs: Bulbs): void {
  const n = b.fine ? Math.round(long / 0.32) : 6, y = 1.15, d = 4.2, h = long / 2;
  for (let i = 0; i < n; i++) { b.wear(planks(b, 1.05)); b.box(-h + ((i + 0.5) * long) / n, y - 0.05, -0.55, long / n - 0.012, 0.10, d); }
  scallopFront(b, h, y, d / 2 - 0.55 + 0.0);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const x = -h + 0.4 + (k / 3) * (long - 0.8), z = s > 0 ? 1.35 : -2.45; b.moved(x, y, z, 0, () => stickOfRock(b, 2.9, 0.085, k % 2 ? BLUE : RED)); }
  // roof: long stripes across
  const m = 20, R = b.fine ? 7 : 3, P = (i: number, j: number): THREE.Vector3 => { const t = j / R, z = 2.0 - t * 5.1; return V(-h - 0.4 + (i / m) * (long + 0.8), y + 2.9 + 0.85 * Math.sin(Math.PI * t) + 0.12, z); };
  for (let i = 0; i < m; i++) { b.wear(paint(i % 2 ? CREAM : RED, 0.85)); b.skin([Array.from({ length: R + 1 }, (_, j) => P(i, j)), Array.from({ length: R + 1 }, (_, j) => P(i + 1, j))], 0.3, 0.3); b.wear(paint(i % 2 ? [0.40, 0.36, 0.28] : [0.24, 0.02, 0.018], 0.95)); b.skin([Array.from({ length: R + 1 }, (_, j) => P(i + 1, j).add(V(0, -0.03, 0))), Array.from({ length: R + 1 }, (_, j) => P(i, j).add(V(0, -0.03, 0)))], 0.3, 0.3); }
  scallopRow(b, -h - 0.4, h + 0.4, y + 3.02, 2.02, 20);
  // name board without a name: a cart that climbs a hill of bulbs
  cutout(b, [[-2.6, y + 3.4], [2.6, y + 3.4], [2.5, y + 4.2], [1.5, y + 5.0], [0.2, y + 5.35], [-1.2, y + 4.8], [-2.5, y + 4.2]], 0, y + 4.2, 1.9, 2.02, shiny(BLUE), true);
  bulbs.row(b, (t) => V(-2.2 + t * 4.4, y + 3.75 + 1.0 * Math.sin(Math.PI * Math.min(1, t * 1.25)) ** 2, 2.08), 18, [1.0, 0.72, 0.3], 0.07, 0.11);
  b.moved(-0.5, y + 4.62, 2.10, 0, () => { spun(b, 0, 0, 0, 0.62, () => { b.wear(shiny(RED)).box(0, 0.16, 0, 0.72, 0.26, 0.10); b.wear(GOLD).box(0, 0.31, 0.01, 0.78, 0.05, 0.12); for (const e of [-1, 1]) facing(b, e * 0.22, 0.02, 0, () => { b.wear(BLACK).lathe(0, 0, [[0.09, -0.05], [0.09, 0.06], [0.001, 0.07]], 10); }); }); });
  // steps down, railings, and the lever that nobody may touch
  for (let k = 0; k < 4; k++) { b.wear(planks(b)); b.box(0, 0.14 + k * 0.29, 2.75 - k * 0.32, 2.8, 0.09, 0.36); }
  for (const s of [-1, 1]) { b.wear(planks(b, 0.9)).timber(V(s * 1.4, 0, 3.0), V(s * 1.4, y - 0.02, 1.6), V(s, 0, 0), 0.26, 0.07); b.wear(shiny(RED)); for (const q of [0.45, 0.9]) b.pole(V(s * 1.5, y + q, 1.42), V(s * (h - 0.4), y + q, 1.42), 0.035, 0.035, 6, false); b.pole(V(s * 1.45, y + 0.9, 1.42), V(s * 1.45, 0.95, 3.0), 0.035, 0.035, 6); b.pole(V(s * 1.45, 0, 3.0), V(s * 1.45, 0.95, 3.0), 0.045, 0.045, 6); }
  b.moved(h - 1.1, y, 0.2, 0, () => { b.wear(old(GREEN)).box(0, 0.45, 0, 0.6, 0.9, 0.5); b.wear(STEEL).pole(V(0, 0.85, 0), V(0.22, 1.45, 0), 0.03, 0.03, 6); b.wear(shiny(RED)); ball(b, 0.23, 1.5, 0, 0.09, 10); });
  b.lights.push(b.world(V(-h * 0.5, y + 2.4, 0.4)), b.world(V(h * 0.5, y + 2.4, 0.4)));
}
function scallopFront(b: TownBuilder, h: number, y: number, z: number): void { b.wear(old(TEAL, 0.8)); for (const s of [-1, 1]) b.panel(s < 0 ? -h : 1.42, s < 0 ? -1.42 : h, 0, y - 0.1, z); b.wear(old(TEAL, 0.6)); for (const s of [-1, 1]) b.quad(V(s * h, 0, s > 0 ? z : z - 4.2), V(s * h, 0, s > 0 ? z - 4.2 : z), V(s * h, y - 0.1, s > 0 ? z - 4.2 : z), V(s * h, y - 0.1, s > 0 ? z : z - 4.2)); b.wear(GOLD).box(0, y - 0.02, z + 0.03, h * 2, 0.07, 0.06); }
function scallopRow(b: TownBuilder, x0: number, x1: number, y: number, z: number, n: number): void { const w = (x1 - x0) / n; for (let k = 0; k < n; k++) { const m = b.fine ? 6 : 2; b.wear(paint(k % 2 ? RED : CREAM, 0.8)); for (let i = 0; i < m; i++) { const f = (t: number): number => y - 0.36 * (0.4 + 0.6 * Math.sin(Math.PI * t)), s = i / m, e = (i + 1) / m; b.quad(V(x0 + (k + s) * w, f(s), z), V(x0 + (k + e) * w, f(e), z), V(x0 + (k + e) * w, y, z), V(x0 + (k + s) * w, y, z)); } } }
export { onTrack, VIOLET };

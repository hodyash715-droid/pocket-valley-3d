import * as THREE from 'three';
import { deal, facing, IRON, paint, spun, STEEL } from '../clockwork/kit';
import { tone, type Tone } from '../desert/structures';
import { flag } from '../town/castle';
import { V, type TownBuilder } from '../town/craft';
import { awning, counter, produce } from '../town/houses';
import { healerSign, table } from '../town/props';
import { FLAME, GLASS } from '../town/surfaces';
import { ball, BLACK, BLUE, BULBS, Bulbs, CREAM, cutout, finial, GOLD, GOLDEN, GREEN, limb, lit, MIRROR, old, oval, PINK, planks, polar, RED, ROPE, round, scallops, SHOW, shiny, star, stickOfRock, stripedRoof, TAU, TEAL, valance, VIOLET } from './kit';

/** What was left standing on the moor and what the raccoons made of it: wagons, stalls, tents, the laughing gate and the ring. */

const FUR: Tone = [0.24, 0.225, 0.21], FUR_DARK: Tone = [0.030, 0.028, 0.030], FUR_PALE: Tone = [0.58, 0.545, 0.47];

// ------------------------------------------------------------------------------------------------
// Stubtown
// ------------------------------------------------------------------------------------------------

/** A tub or a sack of popcorn. */
function popcorn(b: TownBuilder, r: number, h: number, stripes: Tone = RED): void {
  const n = 16;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = ((i + 1) / n) * TAU; b.wear(paint(i % 2 ? CREAM : stripes, 0.6)); b.quad(polar(a, r * 0.74, 0), polar(c, r * 0.74, 0), polar(c, r, h), polar(a, r, h)); }
  const m = b.fine ? 46 : 12;
  for (let i = 0; i < m; i++) { const q = Math.sqrt(b.rnd()) * r * 0.92, a = b.rnd() * TAU, s = r * (0.16 + b.rnd() * 0.10) * (b.fine ? 1 : 1.9), k = 0.85 + b.rnd() * 0.25; b.wear(paint([0.70 * k, 0.60 * k, 0.36 * k * (0.7 + b.rnd() * 0.5)], 0.9)); ball(b, Math.sin(a) * q, h + (1 - (q / r) ** 2) * r * 0.52 + b.rnd() * 0.04, Math.cos(a) * q, s, 7); }
}
export interface WagonLook { long: number; deep: number; h: number; paint: number; kind: 'healer' | 'shop' | 'popcorn' | 'tickets' }
/** A showman's wagon that has become a house. Its long side with the door looks to +z; `long` runs along x. */
export function showWagon(b: TownBuilder, o: WagonLook, bulbs: Bulbs): void {
  const L = o.long, D = o.deep, c = tone(o.paint, 0.8), floor = 0.92, wall = 2.35, top = floor + wall, z = D / 2, h = L / 2, dark: Tone = [c[0] * 0.62, c[1] * 0.62, c[2] * 0.62];
  // wheels that have sunk in, the frame and the coupling
  for (const x of [-h + 1.1, h - 1.1]) for (const s of [-1, 1]) b.moved(x, 0.50, s * (z - 0.10), s < 0 ? Math.PI : 0, () => {
    const r = 0.62; facing(b, 0, 0, 0, () => { b.wear(IRON).lathe(0, 0, [[r, -0.06], [r, 0.06], [r * 0.93, 0.07]], 22); b.wear(shiny(GOLDEN)).lathe(0, 0, [[r * 0.93, 0.07], [r * 0.80, 0.05], [r * 0.80, -0.05]], 22); });
    for (let i = 0; i < 10; i++) spun(b, 0, 0, 0, (i / 10) * TAU, () => { b.wear(shiny(GOLDEN)).box(0, r * 0.45, 0, 0.055, r * 0.8, 0.05); }); b.wear(shiny(RED)).pole(V(0, 0, -0.05), V(0, 0, 0.13), 0.12, 0.09, 10);
  });
  b.wear(planks(b, 0.7)).box(0, floor - 0.10, 0, L, 0.16, D * 0.86).box(-h - 0.5, 0.62, 0, 1.1, 0.10, 0.12);
  // walls of upright boards with a dado and gold mouldings
  const side = (w: number): void => {
    const n = b.fine ? Math.round(w / 0.24) : 3;
    for (let i = 0; i < n; i++) { const k = 0.88 + b.rnd() * 0.2; b.wear(old(c, k)).panel(-w / 2 + (i * w) / n, -w / 2 + ((i + 1) * w) / n, floor + 0.62, top, 0); b.wear(old(dark, k)).panel(-w / 2 + (i * w) / n, -w / 2 + ((i + 1) * w) / n, floor - 0.05, floor + 0.62, 0.012); }
    b.wear(GOLD).box(0, floor + 0.62, 0.02, w + 0.02, 0.06, 0.06).box(0, floor - 0.03, 0.03, w + 0.04, 0.07, 0.07).box(0, top - 0.03, 0.03, w + 0.04, 0.08, 0.10);
    for (const s of [-1, 1]) b.wear(shiny(CREAM)).box(s * (w / 2 - 0.05), floor + wall / 2, 0.02, 0.11, wall, 0.07);
    if (b.fine) for (let i = 0; i < Math.round(w / 1.1); i++) { const x = -w / 2 + ((i + 0.5) * w) / Math.round(w / 1.1); b.wear(GOLD); cutout(b, star(x, floor + 0.29, 0.14, 4, 0.34), x, floor + 0.29, 0.012, 0.04, GOLD); }
  };
  b.moved(0, 0, z, 0, () => side(L)); b.moved(0, 0, -z, Math.PI, () => side(L)); b.moved(h, 0, 0, Math.PI / 2, () => side(D)); b.moved(-h, 0, 0, -Math.PI / 2, () => side(D));
  // the round roof with a raised lantern of windows
  const m = b.fine ? 14 : 6, arc = (t: number, out: number): THREE.Vector3 => { const a = Math.PI * t; return V(0, top - 0.02 + Math.sin(a) * (0.72 + out), -Math.cos(a) * (z + 0.28 + out)); };
  const bands = 7;
  for (let i = 0; i < bands; i++) { const x0 = -h - 0.30 + (i * (L + 0.6)) / bands, x1 = x0 + (L + 0.6) / bands; b.wear(paint(i % 2 ? CREAM : c, 0.8)); b.skin([Array.from({ length: m + 1 }, (_, j) => arc(j / m, 0).setX(x1)), Array.from({ length: m + 1 }, (_, j) => arc(j / m, 0).setX(x0))], 0.4, 0.4); }
  for (const s of [-1, 1]) { b.wear(old(CREAM, 0.8)); for (let j = 0; j < m; j++) { const p = arc(j / m, -0.05), q = arc((j + 1) / m, -0.05), x = s * h; const tri = s > 0 ? [V(x, top - 0.04, 0), q.setX(x), p.setX(x)] : [V(x, top - 0.04, 0), p.setX(x), q.setX(x)]; for (const v of tri) b.vertex(v, V(s, 0, 0), v.z, v.y); } b.moved(s * (h + 0.01), 0, 0, (s * Math.PI) / 2, () => { cutout(b, star(0, top + 0.28, 0.26, 8, 0.55), 0, top + 0.28, 0, 0.05, GOLD); }); }
  scallops(b, -h - 0.3, h + 0.3, top + 0.0, z + 0.30, 14, 0.22, [CREAM, c]); b.wear(GOLD).box(0, top + 0.01, z + 0.29, L + 0.6, 0.05, 0.05);
  b.moved(0, 0, 0, Math.PI, () => scallops(b, -h - 0.3, h + 0.3, top + 0.0, z + 0.30, 14, 0.22, [CREAM, c]));
  b.wear(IRON).pole(V(h * 0.6, top + 0.5, -0.5), V(h * 0.6, top + 1.45, -0.5), 0.09, 0.09, 10).lathe(h * 0.6, -0.5, [[0.18, top + 1.42], [0.20, top + 1.50], [0.001, top + 1.66]], 12);
  // door with steps
  const dx = o.kind === 'popcorn' || o.kind === 'shop' ? -h + 1.35 : 0;
  b.wear(shiny(CREAM)).box(dx, floor + 1.02, z + 0.03, 1.22, 2.06, 0.08); b.wear(old([c[2] + 0.05, c[0] * 0.5 + 0.05, c[1] + 0.05], 0.8)).box(dx, floor + 0.98, z + 0.06, 0.98, 1.92, 0.08);
  b.wear(BLACK); cutout(b, oval(dx, floor + 1.42, 0.30, 0.34, b.fine ? 18 : 8), dx, floor + 1.42, 0, z + 0.115, { layer: GLASS, tint: [0.9, 0.9, 0.9], weather: 0 }); b.wear(GOLD); ball(b, dx + 0.36, floor + 0.88, z + 0.15, 0.045, 8);
  b.panes.push({ at: b.world(V(dx, floor + 1.4, z + 0.12)), before: b.world(V(dx, floor + 1.4, z + 1.12)), lit: 0.5 });
  for (let k = 0; k < 3; k++) b.wear(planks(b)).box(dx, 0.17 + k * 0.26, z + 0.98 - k * 0.30, 1.35, 0.07, 0.34); for (const s of [-1, 1]) b.wear(planks(b, 0.8)).timber(V(dx + s * 0.66, 0.02, z + 1.1), V(dx + s * 0.66, floor - 0.1, z + 0.1), V(s, 0, 0), 0.16, 0.05);
  // windows with open shutters and a flower box
  const win = (x: number): void => {
    b.wear(shiny(CREAM)).box(x, floor + 1.42, z + 0.03, 0.96, 1.06, 0.08); b.wear({ layer: GLASS, tint: [0.95, 0.95, 0.95], weather: 0 }).box(x, floor + 1.42, z + 0.055, 0.78, 0.88, 0.05); b.wear(shiny(CREAM)).box(x, floor + 1.42, z + 0.09, 0.05, 0.88, 0.03).box(x, floor + 1.50, z + 0.09, 0.78, 0.05, 0.03);
    b.panes.push({ at: b.world(V(x, floor + 1.4, z + 0.12)), before: b.world(V(x, floor + 1.4, z + 1.12)), lit: 0.8 });
    for (const s of [-1, 1]) b.moved(x + s * 0.51, 0, z + 0.05, s * -0.35, () => { b.wear(old(TEAL)).box(s * 0.21, floor + 1.42, 0, 0.42, 1.0, 0.04); if (b.fine) { b.wear(GOLD); cutout(b, oval(s * 0.21, floor + 1.5, 0.09, 0.15, 12), s * 0.21, floor + 1.5, 0.02, 0.035, GOLD); } });
    b.wear(old(RED)).box(x, floor + 0.80, z + 0.17, 1.0, 0.20, 0.24); if (b.fine) for (let i = 0; i < 26; i++) b.leaf(V(x + (b.rnd() - 0.5) * 0.92, floor + 0.92 + b.rnd() * 0.16, z + 0.10 + b.rnd() * 0.20), V(b.rnd() - 0.5, 1, 0.8).normalize(), 0.11, i % 3 ? [0.06, 0.16, 0.035] : SHOW[(i * 5) % 6].map((q) => q * 1.4) as Tone);
  };
  if (o.kind === 'healer') { win(-h + 1.5); win(h - 1.5); b.moved(-2.1, 0, z + 1.2, 0, () => { healerSign(b, 2.35, 0.42); b.wear(paint([0.62, 0.05, 0.05], 0.6)); for (const s of [-1, 1]) b.box(0, 2.35, s * 0.058, 0.14, 0.46, 0.015).box(0, 2.35, s * 0.058, 0.46, 0.14, 0.015); }); }
  if (o.kind === 'tickets') { win(-h + 1.5); win(h - 1.5); ticketRoll(b, -1.2, top + 0.62, 0.3); }
  if (o.kind === 'shop' || o.kind === 'popcorn') {
    win(-h + 3.35);
    const x0 = -0.05, x1 = h - 0.45, mid = (x0 + x1) / 2;
    b.wear(BLACK).box(mid, floor + 1.35, z + 0.01, x1 - x0, 1.3, 0.06); b.wear(shiny(CREAM)); b.box(mid, floor + 0.68, z + 0.05, x1 - x0 + 0.16, 0.10, 0.14).box(mid, floor + 2.02, z + 0.05, x1 - x0 + 0.16, 0.10, 0.14); for (const x of [x0 - 0.04, x1 + 0.04]) b.box(x, floor + 1.35, z + 0.05, 0.10, 1.4, 0.14);
    counter(b, mid, z + 0.72, x1 - x0, [0.95, 0.66, 0.44]); awning(b, x0 - 0.2, x1 + 0.2, z + 0.10, top - 0.08, z + 1.45, top - 0.78, c);
    b.panes.push({ at: b.world(V(mid, floor + 1.4, z + 0.12)), before: b.world(V(mid, floor + 1.4, z + 1.12)), lit: 0.9 });
    if (o.kind === 'shop') { for (let i = 0; i < 3; i++) produce(b, x0 + 0.55 + i * ((x1 - x0 - 1.1) / 2), z + 0.72, 1.02, 0.10, SHOW[i * 2], 0.07); b.wear(shiny(RED)); for (let i = 0; i < 5; i++) { const x = x0 + 0.4 + i * 0.75; b.wear(shiny(SHOW[(i * 3) % 6])).pole(V(x, floor + 1.72, z + 0.16), V(x, floor + 1.32, z + 0.18), 0.02, 0.11, 8); } }
    else for (let i = 0; i < 3; i++) b.moved(x0 + 0.6 + i * 1.2, 1.0, z + 0.7, 0, () => popcorn(b, 0.17, 0.32, SHOW[i % 3]));
  }
  if (o.kind === 'popcorn') b.moved(-0.4, top + 0.60, 0, 0, () => popcorn(b, 0.72, 1.05));
  bulbs.row(b, (t) => V(-h - 0.2 + t * (L + 0.4), top - 0.02, z + 0.36), 16, BULBS, 0.055);
  b.lights.push(b.world(V(dx + 1.0, floor + 2.0, z + 0.9)));
}
/** A roll of tickets as big as a cartwheel, with a strip hanging down. */
function ticketRoll(b: TownBuilder, x: number, y: number, z: number): void {
  b.moved(x, y, z, 0.2, () => { facing(b, 0, 0.55, 0, () => { b.wear(paint(PINK, 0.85)).lathe(0, 0, [[0.55, -0.24], [0.55, 0.24]], 26).lathe(0, 0, [[0.55, 0.24], [0.16, 0.24]], 26); b.wear(paint([0.40, 0.09, 0.14], 0.9)).lathe(0, 0, [[0.16, -0.24], [0.55, -0.24]], 26); for (const q of [0.28, 0.40]) b.lathe(0, 0, [[q, 0.243], [q - 0.02, 0.243]], 26); });
    for (let i = 0; i < 5; i++) { b.wear(paint(i % 2 ? PINK : [0.60, 0.20, 0.27], 0.85)).box(0.56 + 0.05 * Math.sin(i * 1.3), 0.42 - i * 0.24, 0, 0.02, 0.23, 0.46); } });
}
/** The booth between the mirror and the town: eight sides, a window to all of them and a roof like a hat. */
export function ticketBooth(b: TownBuilder, r: number, bulbs: Bulbs): void {
  const q = r * 0.86, w = 2 * q * Math.tan(Math.PI / 8);
  round(b, q, 8, (_a, i) => {
    b.wear(old(i % 2 ? CREAM : RED)).panel(-w / 2, w / 2, 0, 1.05, 0); b.wear(GOLD).box(0, 1.07, 0.03, w + 0.06, 0.08, 0.14).box(0, 0.06, 0.02, w + 0.04, 0.12, 0.08).box(-w / 2, 1.2, 0, 0.07, 2.3, 0.09);
    if (i % 2 === 0) { b.wear({ layer: GLASS, tint: [0.9, 0.9, 0.9], weather: 0 }).panel(-w / 2, w / 2, 1.1, 2.1, -0.03); } else b.wear(old(TEAL)).panel(-w / 2, w / 2, 1.1, 2.1, -0.02);
    b.wear(shiny(CREAM)).box(0, 2.2, 0.01, w + 0.04, 0.22, 0.10); bulbs.put(b, V(0, 2.2, 0.09), i / 4, undefined, 0.06); bulbs.put(b, V(w / 2, 2.2, 0.07), i / 4 + 0.12, undefined, 0.06);
  });
  stripedRoof(b, r * 1.28, 2.28, 1.35, 16, [RED, CREAM], { curl: 0.75 }); valance(b, r * 1.26, 2.29, 16, 0.2, [CREAM, RED]); finial(b, 0, 3.55, 0, 0.42);
  b.panes.push({ at: b.world(V(0, 1.6, r)), before: b.world(V(0, 1.6, r + 1)), lit: 0.8 }); b.lights.push(b.world(V(0, 2.0, r * 1.5)));
}
/** Everything that anybody ever forgot here, sorted by nothing. Along x, looks to +z. */
export function lostShelf(b: TownBuilder, w: number, d: number): void {
  for (const x of [-w / 2, -w / 6, w / 6, w / 2]) b.wear(planks(b, 0.8)).box(x, 1.15, 0, 0.07, 2.3, d * 0.8);
  for (const y of [0.18, 0.86, 1.54, 2.24]) b.wear(planks(b)).box(0, y, 0, w + 0.1, 0.06, d * 0.85);
  b.wear(old(TEAL, 0.7)).panel(-w / 2, w / 2, 0.1, 2.3, -d * 0.4); b.moved(0, 0, -d * 0.4, Math.PI, () => { b.wear(old(TEAL, 0.6)).panel(-w / 2, w / 2, 0.1, 2.3, 0); });
  // umbrellas in a row, all of them different
  for (let i = 0; i < 9; i++) { const x = -w / 2 + 0.35 + i * 0.14, c = SHOW[(i * 5) % 6]; b.wear(shiny(c)).pole(V(x, 0.26, 0.1), V(x + 0.03, 0.70, -0.05), 0.02, 0.055, 7); b.wear(planks(b)); limb(b, [[x + 0.03, 0.70, -0.05, 0.014], [x + 0.03, 0.80, -0.06, 0.014], [x + 0.07, 0.82, -0.04, 0.014], [x + 0.09, 0.77, -0.02, 0.01]], 5, 2); }
  for (let i = 0; i < 4; i++) hat(b, -0.45 + i * 0.36, 0.89, 0.05, 0.62, SHOW[(i * 2 + 1) % 6], i % 2 === 0);
  // a trunk, a wooden leg, a globe, a stack of books and a horn
  b.wear(old([0.30, 0.13, 0.05])).box(w / 2 - 0.45, 0.42, 0, 0.7, 0.42, 0.5); b.wear(GOLD).box(w / 2 - 0.45, 0.45, 0.255, 0.12, 0.14, 0.03).box(w / 2 - 0.45, 0.60, 0, 0.72, 0.03, 0.52);
  b.wear(planks(b)).pole(V(w / 6 + 0.25, 0.24, 0.05), V(w / 6 + 0.20, 0.72, -0.02), 0.035, 0.09, 8);
  b.wear(shiny(BLUE)); ball(b, w / 2 - 0.4, 1.20, 0, 0.20, 14); b.wear(GOLD).lathe(w / 2 - 0.4, 0, [[0.14, 0.89], [0.04, 0.95], [0.03, 1.02]], 10);
  for (let i = 0; i < 5; i++) b.wear(paint(SHOW[(i * 3 + 1) % 6], 0.8)).box(w / 6 + 0.32, 0.92 + i * 0.075, 0, 0.42 - i * 0.03, 0.07, 0.3);
  facing(b, -0.2, 1.78, 0.05, () => { b.wear(GOLD).lathe(0, 0, [[0.03, -0.22], [0.035, -0.02], [0.08, 0.10], [0.19, 0.18]], 14).lathe(0, 0, [[0.18, 0.18], [0.03, 0.02]], 14, { inside: true }); });
  for (let i = 0; i < 6; i++) { b.wear(paint(SHOW[i], 0.9)); ball(b, -w / 2 + 0.35 + i * 0.17, 1.66, 0.05, 0.085, 8); } // single gloves, rolled up
  hat(b, 0.7, 1.57, 0, 0.9, [0.03, 0.03, 0.035], true); b.wear(shiny(CREAM)); limb(b, [[1.25, 1.62, 0, 0.12], [1.28, 1.86, 0, 0.09], [1.22, 2.04, 0.05, 0.10], [1.22, 2.14, 0.12, 0.03]], 8, 2);
}
function hat(b: TownBuilder, x: number, y: number, z: number, s: number, c: Tone, tall: boolean): void {
  b.moved(x, y, z, 0, () => { b.wear(paint(c, 0.7)).lathe(0, 0, [[0.24 * s, 0.0], [0.245 * s, 0.03 * s], [0.14 * s, 0.03 * s], [0.13 * s, tall ? 0.30 * s : 0.15 * s], [0.10 * s, tall ? 0.33 * s : 0.19 * s], [0.001, tall ? 0.33 * s : 0.20 * s]], 14); b.wear(paint(tall ? RED : GOLDEN, 0.7)).lathe(0, 0, [[0.146 * s, 0.03 * s], [0.143 * s, 0.09 * s]], 14); });
}
/** The cart of the popcorn maker: a glass box on two wheels, along z, its front to -x. */
export function popcornCart(b: TownBuilder, w: number, d: number, bulbs: Bulbs): void {
  b.wear(old(RED)).box(0, 0.78, 0, w * 0.8, 0.62, d * 0.8); b.wear(GOLD).box(0, 1.10, 0, w * 0.86, 0.06, d * 0.86).box(0, 0.48, 0, w * 0.84, 0.05, d * 0.84);
  for (const s of [-1, 1]) b.moved(s * w * 0.44, 0.45, -d * 0.12, Math.PI / 2, () => { facing(b, 0, 0, 0, () => { b.wear(IRON).lathe(0, 0, [[0.45, -0.04], [0.45, 0.04], [0.40, 0.04], [0.40, -0.04], [0.45, -0.04]], 22); }); for (let i = 0; i < 10; i++) spun(b, 0, 0, 0, (i / 10) * TAU, () => { b.wear(shiny(GOLDEN)).box(0, 0.21, 0, 0.035, 0.40, 0.035); }); });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.wear(GOLD).pole(V(x * w * 0.36, 1.1, z * d * 0.34), V(x * w * 0.36, 2.0, z * d * 0.34), 0.03, 0.03, 6);
  // the heap behind the glass, and the pot that hangs over it
  b.moved(0, 1.10, 0, 0, () => { const n = b.fine ? 120 : 22; for (let i = 0; i < n; i++) { const x = (b.rnd() - 0.5) * w * 0.68, z = (b.rnd() - 0.5) * d * 0.64, k = 0.85 + b.rnd() * 0.25; b.wear(paint([0.70 * k, 0.60 * k, 0.34 * k], 0.9)); ball(b, x, 0.10 + 0.30 * (1 - (2 * x / w) ** 2) * (1 - (2 * z / d) ** 2) + b.rnd() * 0.05, z, b.fine ? 0.055 : 0.13, 6); } });
  b.wear(STEEL).lathe(0, 0.2, [[0.05, 1.62], [0.20, 1.66], [0.22, 1.86], [0.001, 1.88]], 14);
  awningRoof(b, w * 0.56, d * 0.54, 2.0); finial(b, 0, 2.55, 0, 0.32); b.wear(planks(b)).pole(V(-w * 0.3, 0.75, d * 0.4), V(-w * 0.3, 0.85, d * 0.62), 0.03, 0.03, 6).pole(V(w * 0.3, 0.75, d * 0.4), V(w * 0.3, 0.85, d * 0.62), 0.03, 0.03, 6);
  b.lights.push(b.world(V(-w * 0.6, 1.9, 0))); for (const z of [-1, 0, 1]) bulbs.put(b, V(-w * 0.57, 2.0, z * d * 0.42), z / 3, undefined, 0.06);
  b.moved(-0.05, 1.12, d * 0.30, 0, () => popcorn(b, 0.12, 0.22));
}
function awningRoof(b: TownBuilder, hx: number, hz: number, y: number): void {
  const n = 10, tip = V(0, y + 0.62, 0), ring: THREE.Vector3[] = [];
  for (const [ax, az, cx, cz] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]] as const) for (let i = 0; i < n / 2; i++) { const t = i / (n / 2); ring.push(V((ax + (cx - ax) * t) * hx, y, (az + (cz - az) * t) * hz)); }
  ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], m0 = p.clone().lerp(tip, 0.5).add(V(0, -0.08, 0)), m1 = q.clone().lerp(tip, 0.5).add(V(0, -0.08, 0)); b.wear(paint(i % 2 ? CREAM : RED, 0.8)); b.quad(p, q, m1, m0); b.quad(m0, m1, tip, tip.clone().add(V(0, 0.001, 0))); b.quad(p.clone().add(V(0, -0.2, 0)), q.clone().add(V(0, -0.2, 0)), q, p); });
}

/** The head of a very big raccoon; people walk through its mouth. `half` = half the width of the mouth. Looks to +z. */
export function laughingGate(b: TownBuilder, half: number, bulbs: Bulbs): void {
  const n = b.fine ? 36 : 16, inner = (a: number, k = 1): [number, number] => [Math.cos(a) * half * k, 1.7 + Math.sin(a) * 3.1 * k], outer = (a: number): [number, number] => { const s = Math.sin(a), c = Math.cos(a), cheek = 1 + 0.10 * Math.exp(-(((Math.abs(c) - 0.86) / 0.22) ** 2)); return [c * 7.0 * cheek, 2.5 + s * 6.5]; };
  for (const s of [1, -1]) b.moved(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
    const z = 0.55, P = ([x, y]: [number, number], q = z): THREE.Vector3 => V(x, y, q);
    b.wear(paint(FUR, 0.92));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI, c = ((i + 1) / n) * Math.PI, steps = b.fine ? 4 : 2;
      for (let j = 0; j < steps; j++) { const mix = (an: number, t: number): THREE.Vector3 => { const [ix, iy] = inner(an), [ox, oy] = outer(an); return V(ix + (ox - ix) * t, iy + (oy - iy) * t, z + 0.55 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.85))); }; const A = mix(a, j / steps), B = mix(a, (j + 1) / steps), C = mix(c, (j + 1) / steps), D = mix(c, j / steps); b.quad(A, B, C, D); }
      b.quad(P(outer(a), z + 0.25), P(outer(a), -z), P(outer(c), -z), P(outer(c), z + 0.25), 0, 0, 0.8);
    }
    for (const e of [-1, 1]) { b.panel(e < 0 ? -7.0 : half, e < 0 ? -half : 7.0, 0, 2.52, z + 0.06); }
    // brows and cheeks of pale fur, the dark mask, the muzzle round the mouth
    const lay = (nodes: readonly (readonly [number, number, number, number])[], look: Tone, flat = 0.4): void => { b.wear(paint(look, 0.9)); b.within(new THREE.Matrix4().makeRotationY(Math.PI / 2), () => limb(b, nodes.map(([x, y, q, r]) => [-q, y, x, r] as const), 12, 3, flat)); };
    for (const e of [-1, 1]) {
      lay([[e * 0.55, 6.25, 1.02, 0.25], [e * 1.9, 6.75, 1.0, 1.02], [e * 3.7, 6.2, 0.92, 1.10], [e * 5.4, 4.9, 0.74, 0.95], [e * 6.8, 3.7, 0.5, 0.22]], FUR_DARK, 0.28);
      lay([[e * 0.7, 7.55, 0.98, 0.10], [e * 2.4, 8.05, 0.92, 0.34], [e * 4.4, 7.45, 0.80, 0.32], [e * 5.9, 6.2, 0.62, 0.10]], FUR_PALE, 0.6);
      lay([[e * 5.0, 3.2, 0.86, 0.35], [e * 5.5, 2.2, 0.86, 0.80], [e * 5.4, 0.9, 0.82, 0.72], [e * 5.3, 0.1, 0.8, 0.5]], FUR_PALE, 0.35);
      // eyes: one of them winks when you leave the town for the rides
      b.within(new THREE.Matrix4().makeTranslation(e * 2.35, 6.62, 1.14), () => {
        if (s < 0 && e > 0) { b.wear(paint(FUR_PALE, 0.8)); b.within(new THREE.Matrix4().makeRotationY(Math.PI / 2), () => limb(b, [[-0.1, -0.1, -0.85, 0.04], [-0.14, 0.14, -0.4, 0.11], [-0.14, 0.2, 0, 0.12], [-0.14, 0.14, 0.4, 0.11], [-0.1, -0.1, 0.85, 0.04]], 8, 3)); return; }
        facing(b, 0, 0, 0, () => { b.wear(lit([0.92, 0.84, 0.60], 0.55)).lathe(0, 0, [[0.86, 0.0], [0.80, 0.16], [0.52, 0.30], [0.001, 0.35]], 24); b.wear(GOLD).lathe(0, 0, [[0.93, -0.04], [0.95, 0.06], [0.85, 0.08]], 24); });
        facing(b, -e * 0.12, -0.10, 0.0, () => { b.wear(BLACK).lathe(0, 0, [[0.42, 0.30], [0.36, 0.38], [0.001, 0.42]], 18); }); b.wear(shiny([0.8, 0.8, 0.76])); ball(b, -e * 0.12 + 0.14, 0.08, 0.40, 0.09, 8);
      });
      // ears
      b.wear(paint(FUR, 0.92)); b.within(new THREE.Matrix4().makeRotationY(Math.PI / 2), () => { limb(b, [[0, 7.6, e * 4.3, 1.1], [0.05, 8.9, e * 5.0, 1.0], [0.05, 9.9, e * 5.4, 0.55], [0, 10.3, e * 5.5, 0.05]], 14, 3, 0.35); b.wear(paint([0.40, 0.16, 0.16], 0.9)); limb(b, [[-0.32, 8.2, e * 4.6, 0.6], [-0.30, 9.0, e * 5.0, 0.62], [-0.16, 9.7, e * 5.3, 0.25], [-0.1, 9.9, e * 5.35, 0.03]], 10, 3, 0.25); });
      for (let k = 0; k < 3; k++) b.wear(paint(FUR_PALE, 0.7)).pole(V(e * 4.7, 4.3 - k * 0.42, 1.0), V(e * (8.4 - k * 0.2), 4.95 - k * 0.75, 1.3), 0.035, 0.012, 5, false);
    }
    // lips, teeth, bulbs
    const lip = Array.from({ length: 13 }, (_, i): [number, number, number, number] => { const a = -0.16 + (i / 12) * (Math.PI + 0.32), [x, y] = inner(Math.max(0, Math.min(Math.PI, a)), 1.06); return [x, a < 0 || a > Math.PI ? y - 0.7 : y, z + 0.10, 0.27]; });
    b.wear(shiny(RED)); limb(b, [[lip[0][0], 0, z + 0.1, 0.27], ...lip, [lip[12][0], 0, z + 0.1, 0.27]], 10, 2);
    for (const e of [-1, 1]) for (const [x, w, h] of [[0.42, 0.78, 0.62], [1.30, 0.5, 0.4], [1.95, 0.42, 0.34]]) { const y = 1.7 + 3.1 * Math.sqrt(Math.max(0, 1 - (x / half) ** 2)); b.wear(shiny(CREAM, 1.05)).box(e * x, y - h / 2 + 0.10, z - 0.12, w, h, 0.22); }
    bulbs.row(b, (t) => { const [x, y] = inner(0.04 + t * (Math.PI - 0.08), 1.14); return V(x, y, z + 0.40); }, 27, undefined, 0.10, 0.17);
    // nose and hat
    b.wear(BLACK); b.within(new THREE.Matrix4().makeRotationY(Math.PI / 2), () => limb(b, [[-1.35, 5.42, -0.62, 0.05], [-1.50, 5.46, -0.3, 0.36], [-1.52, 5.44, 0, 0.42], [-1.50, 5.46, 0.3, 0.36], [-1.35, 5.42, 0.62, 0.05]], 14, 3)); b.wear(shiny([0.6, 0.6, 0.6])); ball(b, -0.18, 5.68, 1.86, 0.09, 8);
    lay([[-0.7, 5.2, 0.95, 0.3], [-0.35, 5.7, 1.1, 0.62], [0.35, 5.7, 1.1, 0.62], [0.7, 5.2, 0.95, 0.3]], FUR_PALE, 0.7);
  });
  b.moved(0, 8.75, 0, 0, () => { b.within(new THREE.Matrix4().makeRotationZ(0.10), () => { b.wear(shiny([0.05, 0.045, 0.06])).lathe(0, 0, [[2.1, 0.0], [2.15, 0.10], [1.25, 0.12], [1.12, 1.9], [1.18, 2.0], [0.001, 2.0]], 26).lathe(0, 0, [[0.001, 0.0], [2.1, 0.0]], 26); b.wear(shiny(RED)).lathe(0, 0, [[1.28, 0.12], [1.24, 0.62]], 26); cutout(b, star(0, 1.15, 0.42), 0, 1.15, 1.1, 1.2, GOLD); }); });
  for (const e of [-1, 1]) b.lights.push(b.world(V(e * 3.4, 4.4, 1.8)));
}

// ------------------------------------------------------------------------------------------------
// The Midway
// ------------------------------------------------------------------------------------------------

export function gameStall(b: TownBuilder, w: number, d: number, colour: number, kind: 'rings' | 'ducks' | 'prizes' | 'floss', bulbs: Bulbs): void {
  const c = tone(colour, 0.8), z = d / 2, x = w / 2, top = 2.75;
  for (const e of [-1, 1]) for (const s of [-1, 1]) b.moved(e * x, 0, s * z, 0, () => stickOfRock(b, top, 0.07, c));
  b.wear(old([c[0] * 0.8, c[1] * 0.8, c[2] * 0.8])).panel(-x, x, 0.05, top, -z + 0.02); b.moved(0, 0, -z, Math.PI, () => { b.wear(old(c, 0.7)).panel(-x, x, 0.05, top, 0); });
  counter(b, 0, z - 0.32, w, [0.95, 0.66, 0.44]); b.wear(paint(c, 0.85)); scallops(b, -x, x, 0.92, z + 0.02, 9, 0.30, [c, CREAM]);
  // roof: striped, up to a ridge
  const m = 11, R = b.fine ? 6 : 2;
  for (let i = 0; i < m; i++) for (const s of [-1, 1]) {
    const x0 = -x - 0.35 + (i * (w + 0.7)) / m, x1 = x0 + (w + 0.7) / m, P = (q: number, j: number): THREE.Vector3 => { const t = j / R; return V(q, top + 0.02 + 1.05 * (0.55 * t + 0.45 * t * t), s * (z + 0.35) * (1 - t)); };
    const A = Array.from({ length: R + 1 }, (_, j) => P(x0, j)), C = Array.from({ length: R + 1 }, (_, j) => P(x1, j)); b.wear(paint(i % 2 ? CREAM : c, 0.85)); b.skin(s > 0 ? [A, C] : [C, A], 0.3, 0.3);
  }
  for (const e of [-1, 1]) { b.wear(paint(CREAM, 0.85)); const p = [V(e * (x + 0.33), top, z + 0.33), V(e * (x + 0.33), top, -z - 0.33), V(e * (x + 0.33), top + 1.05, 0)]; for (const q of e > 0 ? p : [p[1], p[0], p[2]]) b.vertex(q, V(e, 0, 0), q.z, q.y); finial(b, e * (x + 0.2), top + 1.0, 0, 0.3); }
  scallops(b, -x - 0.35, x + 0.35, top + 0.02, z + 0.36, 11, 0.30, [CREAM, c]); b.moved(0, 0, 0, Math.PI, () => scallops(b, -x - 0.35, x + 0.35, top + 0.02, z + 0.36, 11, 0.30, [CREAM, c]));
  bulbs.row(b, (t) => V(-x - 0.3 + t * (w + 0.6), top + 0.06, z + 0.42), 15, BULBS, 0.06); b.lights.push(b.world(V(0, 2.35, z + 0.4)));
  // the shelf at the back, and what it is about
  for (const y of [1.25, 1.95]) b.wear(planks(b)).box(0, y, -z + 0.28, w * 0.94, 0.05, 0.42);
  if (kind === 'rings') {
    for (let i = 0; i < 11; i++) for (let j = 0; j < 2; j++) { const px = -x + 0.45 + i * ((w - 0.9) / 10); b.wear(shiny(SHOW[(i + j * 2) % 6])).lathe(px, -z + 0.7 + j * 0.42, [[0.07, 0.55], [0.085, 0.62], [0.085, 0.82], [0.03, 0.98], [0.03, 1.12], [0.04, 1.14]], 9); }
    b.wear(planks(b)).box(0, 0.5, -z + 0.9, w * 0.9, 0.08, 0.95); for (const [px, r] of [[-1.0, 0.13], [-0.72, 0.13], [0.6, 0.13]]) b.moved(px, 1.03, z - 0.3, 0, () => { b.wear(shiny(GOLDEN)); ringOf(b, r, 0.018); }); spoons(b, w, z, 1.28, 9); spoons(b, w, z, 1.98, 9);
  } else if (kind === 'ducks') {
    b.wear(old(BLUE)).box(0, 0.55, -z + 0.95, w * 0.92, 0.5, 1.0); b.wear({ layer: -1, tint: [0.05, 0.17, 0.20], rough: 0.06, weather: 0 }).box(0, 0.80, -z + 0.95, w * 0.88, 0.02, 0.94);
    for (let i = 0; i < 8; i++) b.moved(-x + 0.6 + i * ((w - 1.2) / 7), 0.80, -z + 0.72 + (i % 2) * 0.46, 1.4 + (i % 3) * 0.3, () => duck(b, i % 5 === 3 ? SHOW[0] : [0.66, 0.42, 0.04])); for (let i = 0; i < 6; i++) b.moved(-x + 0.7 + i * ((w - 1.4) / 5), 1.28, -z + 0.28, 0, () => plush(b, SHOW[(i * 2 + 1) % 6], i));
    for (const px of [-1.6, 0.3, 1.5]) b.wear(planks(b)).pole(V(px, 1.02, z - 0.1), V(px + 0.5, 1.05, z - 0.55), 0.014, 0.010, 5);
  } else if (kind === 'prizes') { for (let j = 0; j < 2; j++) for (let i = 0; i < 7; i++) b.moved(-x + 0.5 + i * ((w - 1.0) / 6), 1.28 + j * 0.70, -z + 0.28, 0, () => plush(b, SHOW[(i * 5 + j * 3) % 6], i + j)); b.moved(-x + 0.8, 1.0, z - 0.35, 0.2, () => plush(b, RED, 1, 1.5)); spoons(b, w * 0.5, z, 1.02, 5, w * 0.2, z - 0.35); b.moved(0, 0.05, 0.1, 0, () => plush(b, GOLDEN, 2, 3.0)); }
  else {
    b.wear(STEEL).lathe(x - 1.1, z - 0.36, [[0.16, 1.0], [0.42, 1.06], [0.46, 1.26]], 20).lathe(x - 1.1, z - 0.36, [[0.44, 1.26], [0.36, 1.10], [0.10, 1.08]], 20, { inside: true }); b.wear(paint([0.62, 0.22, 0.34], 0.95)); for (let i = 0; i < 6; i++) ball(b, x - 1.1 + Math.sin(i * 1.05) * 0.18, 1.16, z - 0.36 + Math.cos(i * 1.05) * 0.18, 0.13, 8, 0.6);
    for (let i = 0; i < 5; i++) floss(b, -x + 0.55 + i * 0.52, 1.02, z - 0.34, [[0.62, 0.22, 0.34], [0.30, 0.46, 0.58], [0.60, 0.52, 0.30]][i % 3] as Tone, 0.24 + (i % 2) * 0.05); for (let i = 0; i < 5; i++) { b.wear(shiny(SHOW[i])).lathe(-x + 0.6 + i * 0.85, -z + 0.28, [[0.11, 1.28], [0.12, 1.55], [0.07, 1.62], [0.075, 1.66], [0.001, 1.68]], 12); }
    b.moved(0, top + 0.95, 0, 0, () => floss(b, 0, 0, 0, [0.62, 0.22, 0.34], 0.95));
  }
}
const ringOf = (b: TownBuilder, r: number, t: number): void => { b.lathe(0, 0, [[r, -t], [r + t, 0], [r, t], [r - t, 0], [r, -t]], 20); };
function spoons(b: TownBuilder, w: number, z: number, y: number, n: number, cx = 0, at = -z + 0.24): void { for (let i = 0; i < n; i++) { const x = cx - w * 0.42 + (i * w * 0.84) / (n - 1); b.wear(STEEL).pole(V(x, y, at), V(x, y + 0.24, at - 0.05), 0.012, 0.010, 5); cutout(b, oval(x, y + 0.31, 0.045, 0.07, 10), x, y + 0.31, at - 0.07, at - 0.05, STEEL); } }
function duck(b: TownBuilder, c: Tone): void { b.wear(shiny(c)); limb(b, [[0, 0.03, -0.15, 0.02], [0, 0.05, -0.08, 0.075], [0, 0.04, 0.03, 0.085], [0, 0.07, 0.12, 0.03]], 8, 2, 1.1); ball(b, 0, 0.17, 0.09, 0.062, 8); b.wear(shiny([0.62, 0.20, 0.03])).box(0, 0.16, 0.16, 0.05, 0.02, 0.07); }
/** A small stuffed animal that sits: bear, rabbit or cat. */
export function plush(b: TownBuilder, c: Tone, kind: number, s = 1): void {
  b.within(new THREE.Matrix4().makeScale(s, s, s), () => {
    const p: Tone = [Math.min(0.66, c[0] * 0.5 + 0.34), Math.min(0.6, c[1] * 0.5 + 0.30), Math.min(0.5, c[2] * 0.5 + 0.22)];
    b.wear(paint(c, 0.95)); ball(b, 0, 0.13, 0, 0.125, 10, 1.05); ball(b, 0, 0.33, 0.02, 0.105, 10); for (const e of [-1, 1]) { ball(b, e * 0.09, 0.05, 0.10, 0.052, 7); limb(b, [[e * 0.10, 0.22, 0.02, 0.04], [e * 0.16, 0.15, 0.07, 0.035], [e * 0.17, 0.10, 0.10, 0.03]], 6, 1); if (kind % 3 === 1) limb(b, [[e * 0.05, 0.40, 0, 0.03], [e * 0.07, 0.53, -0.01, 0.036], [e * 0.10, 0.60, 0.02, 0.01]], 6, 1); else ball(b, e * 0.08, 0.42, 0, kind % 3 ? 0.03 : 0.04, 7); }
    b.wear(paint(p, 0.95)); ball(b, 0, 0.31, 0.10, 0.045, 7); ball(b, 0, 0.13, 0.055, 0.09, 8); b.wear(BLACK); for (const e of [-1, 1]) ball(b, e * 0.04, 0.36, 0.115, 0.014, 5); ball(b, 0, 0.325, 0.143, 0.014, 5);
  });
}
function floss(b: TownBuilder, x: number, y: number, z: number, c: Tone, s: number): void { b.wear(paint(CREAM, 0.8)).pole(V(x, y, z), V(x, y + s * 1.2, z), 0.010 + s * 0.02, 0.012 + s * 0.02, 6); b.wear(paint(c, 1)); for (let i = 0; i < (b.fine ? 9 : 4); i++) { const a = i * 2.4, q = s * 0.24 * (i ? 1 : 0); ball(b, x + Math.sin(a) * q, y + s * (1.3 + 0.10 * i * 0.6), z + Math.cos(a) * q, s * (0.40 - i * 0.018), 9, 1.1); } }

/** Hit the button with the hammer, and the bell on top may ring. Looks to +z. */
export function highStriker(b: TownBuilder, h: number, bulbs: Bulbs): void {
  b.wear(old(RED)).box(0, 0.22, 0, 1.1, 0.44, 0.9); b.wear(GOLD).box(0, 0.45, 0, 1.16, 0.05, 0.96); b.wear(IRON).lathe(0, 0.55, [[0.24, 0.30], [0.24, 0.42], [0.20, 0.46], [0.001, 0.47]], 14); b.wear(old(RED)).box(0, 0.16, 0.55, 0.7, 0.32, 0.55);
  b.wear(old(CREAM)).box(0, h / 2 + 0.3, -0.05, 0.62, h - 0.4, 0.10); b.wear(shiny(BLUE)); for (const e of [-1, 1]) b.box(e * 0.34, h / 2 + 0.3, -0.03, 0.09, h - 0.3, 0.16);
  for (let i = 0; i < 9; i++) { const y = 1.0 + (i * (h - 1.7)) / 8.5; b.wear(shiny(SHOW[(8 - i) % 6])).box(0, y, 0.02, 0.50 - i * 0.022, 0.12, 0.03); for (const e of [-1, 1]) bulbs.put(b, V(e * 0.35, y, 0.08), -i / 6, BULBS[i % 5], 0.055); }
  b.wear(STEEL).box(0, h / 2 + 0.3, 0.05, 0.05, h - 1.0, 0.03); b.wear(shiny(RED)); ball(b, 0, 1.25, 0.08, 0.09, 8);
  cutout(b, star(0, h + 0.1, 0.72, 8, 0.66), 0, h + 0.1, -0.12, -0.04, shiny(RED), true); facing(b, 0, h + 0.1, 0.0, () => { b.wear(GOLD).lathe(0, 0, [[0.36, 0], [0.33, 0.10], [0.20, 0.18], [0.001, 0.21]], 20); });
  b.moved(0.95, 0, 0.35, 0.3, () => { b.wear(planks(b)).pole(V(0, 0.02, 0), V(0.1, 1.05, -0.25), 0.03, 0.03, 7); b.wear(old(RED)).pole(V(-0.10, 1.05, -0.25), V(0.30, 1.05, -0.25), 0.13, 0.13, 10); }); b.lights.push(b.world(V(0, 2.6, 0.9)));
}
/** The tent of the fortune teller: violet, with stars, and a table with a very round doorknob on it. Opens to +z. */
export function starTent(b: TownBuilder, r: number, bulbs: Bulbs): void {
  const h = 2.35, n = 16;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = ((i + 1) / n) * TAU, mid = (a + c) / 2, open = Math.cos(mid) > 0.86; b.wear(paint(i % 2 ? VIOLET : [0.20, 0.08, 0.34], 0.9)); if (!open) { b.quad(polar(a, r, 0), polar(c, r, 0), polar(c, r * 0.95, h), polar(a, r * 0.95, h)); b.quad(polar(c, r - 0.03, 0), polar(a, r - 0.03, 0), polar(a, r * 0.95 - 0.03, h), polar(c, r * 0.95 - 0.03, h), 0, 0, 0.4); } }
  round(b, r * 0.985, 9, (a, i) => { if (Math.cos(a) > 0.8) return; for (const y of [0.7, 1.5]) cutout(b, star((i % 2) * 0.2 - 0.1, y + (i % 3) * 0.14, 0.15 + (i % 2) * 0.05, 5), (i % 2) * 0.2 - 0.1, y + (i % 3) * 0.14, 0, 0.03, GOLD); }, 0.2);
  stripedRoof(b, r * 1.08, h - 0.02, 2.0, 16, [VIOLET, [0.20, 0.08, 0.34]], { curl: 0.7 }); valance(b, r * 1.07, h, 16, 0.30, [GOLDEN, VIOLET]); finial(b, 0, h + 1.9, 0, 0.42);
  cutout(b, oval(0, h + 2.65, 0.34, 0.34, 20), 0, h + 2.65, -0.04, 0.04, GOLD, true); cutout(b, oval(0.13, h + 2.72, 0.27, 0.27, 18), 0.13, h + 2.72, -0.05, 0.05, paint(VIOLET, 0.9), true);
  for (const s of [-1, 1]) { b.wear(paint([0.42, 0.10, 0.30], 0.9)); limb(b, [[s * 0.50, h - 0.05, r * 0.90, 0.26], [s * 0.72, 1.35, r * 0.88, 0.14], [s * 0.80, 1.15, r * 0.88, 0.09], [s * 0.76, 0.6, r * 0.88, 0.18], [s * 0.74, 0.02, r * 0.86, 0.24]], 8, 3, 0.8); }
  b.wear(paint([0.30, 0.03, 0.10], 0.9)).lathe(0, 0.1, [[0.66, 0.02], [0.52, 0.5], [0.48, 0.78], [0.001, 0.80]], 16); b.wear(GOLD).lathe(0, 0.1, [[0.16, 0.80], [0.10, 0.88], [0.13, 0.94]], 12); b.wear(lit([0.62, 0.80, 0.92], 0.65)); ball(b, 0, 1.07, 0.1, 0.17, 16); for (let i = 0; i < 3; i++) b.wear(paint(CREAM, 0.7)).box(-0.28 + i * 0.12, 0.815, 0.34, 0.09, 0.008, 0.14);
  bulbs.row(b, (t) => { const a = -0.55 + t * 1.1; return polar(a, r * 1.10, h + 0.02); }, 9, [0.75, 0.45, 1.0], 0.06); b.lights.push(b.world(V(0, 1.9, r + 0.5)));
}

// ------------------------------------------------------------------------------------------------
// Lamps, fences, benches, forgotten cars
// ------------------------------------------------------------------------------------------------

/** A stick of rock with three milky globes. */
export function parkLamp(b: TownBuilder): void {
  b.wear(IRON).lathe(0, 0, [[0.26, 0], [0.26, 0.10], [0.15, 0.20], [0.12, 0.34]], 12); stickOfRock(b, 2.35, 0.075, RED, CREAM, 0.3);
  b.wear(GOLD).lathe(0, 0, [[0.08, 2.60], [0.14, 2.68], [0.08, 2.76], [0.05, 2.92]], 12);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.4, p = polar(a, 0.40, 2.92); b.wear(GOLD); limb(b, [[0, 2.70, 0, 0.022], [p.x * 0.6, 2.62, p.z * 0.6, 0.022], [p.x, 2.70, p.z, 0.022], [p.x, 2.82, p.z, 0.03]], 5, 2); b.wear(lit([1.0, 0.90, 0.72], 0.85)); ball(b, p.x, 2.95, p.z, 0.135, 12); }
  b.wear(lit([1.0, 0.90, 0.72], 0.85)); ball(b, 0, 3.08, 0, 0.17, 14); b.lights.push(b.world(V(0, 2.9, 0)));
}
/** A low fence of striped pegs and red rope along x. */
export function ropeFence(b: TownBuilder, long: number): void {
  const n = Math.max(1, Math.round(long / 1.9)), p = (i: number): number => -long / 2 + (i * long) / n;
  for (let i = 0; i <= n; i++) b.moved(p(i), 0, 0, 0, () => { stickOfRock(b, 0.86, 0.05, i % 2 ? BLUE : RED); b.wear(GOLD); ball(b, 0, 0.90, 0, 0.075, 8); });
  for (let i = 0; i < n; i++) { b.wear(paint([0.36, 0.045, 0.04], 0.9)); const a = p(i), c = p(i + 1), m = (a + c) / 2; limb(b, [[a, 0.78, 0, 0.022], [(a + m) / 2, 0.62, 0, 0.022], [m, 0.56, 0, 0.022], [(c + m) / 2, 0.62, 0, 0.022], [c, 0.78, 0, 0.022]], 6, 2); }
}
export function parkBench(b: TownBuilder): void {
  for (const s of [-1, 1]) { b.wear(IRON); limb(b, [[s * 0.72, 0, 0.24, 0.03], [s * 0.72, 0.26, 0.20, 0.03], [s * 0.72, 0.44, 0.05, 0.03], [s * 0.72, 0.46, -0.18, 0.03], [s * 0.72, 0.92, -0.34, 0.03], [s * 0.72, 1.0, -0.40, 0.02]], 6, 2); b.pole(V(s * 0.72, 0.44, -0.12), V(s * 0.72, 0, -0.30), 0.028, 0.028, 6); }
  for (let i = 0; i < 4; i++) b.wear(old(i % 2 ? CREAM : TEAL)).box(0, 0.485, 0.20 - i * 0.125, 1.75, 0.035, 0.105); for (let i = 0; i < 3; i++) b.wear(old(i % 2 ? CREAM : TEAL)).box(0, 0.64 + i * 0.14, -0.245 - i * 0.052, 1.75, 0.11, 0.032);
}
/** A car of a ride that nobody drives any more: 0 a swan, 1 a dodgem, 2 a rocket. Half sunk; grass grows out of it. */
export function oldCar(b: TownBuilder, kind: number): void {
  const n = b.fine ? 20 : 9;
  b.within(new THREE.Matrix4().makeRotationZ(0.10 + kind * 0.03).multiply(new THREE.Matrix4().makeRotationX(-0.06)).setPosition(0, -0.10, 0), () => {
    if (kind === 0) {
      b.wear(old(CREAM, 0.95)); limb(b, [[0, 0.42, -0.95, 0.05], [0, 0.45, -0.70, 0.40], [0, 0.40, 0, 0.55], [0, 0.42, 0.62, 0.40], [0, 0.55, 0.88, 0.12]], 14, 3, 1.05); limb(b, [[0, 0.55, 0.70, 0.17], [0, 1.02, 0.98, 0.115], [0, 1.45, 0.86, 0.10], [0, 1.66, 0.92, 0.13], [0, 1.60, 1.14, 0.09], [0, 1.52, 1.28, 0.03]], 10, 3); b.wear(shiny([0.62, 0.22, 0.03])); limb(b, [[0, 1.57, 1.22, 0.06], [0, 1.50, 1.36, 0.045], [0, 1.46, 1.46, 0.01]], 7, 2);
      for (const e of [-1, 1]) { b.wear(old(CREAM, 0.85)); for (let i = 0; i < 3; i++) limb(b, [[e * 0.52, 0.72 - i * 0.10, 0.30, 0.10], [e * (0.66 + i * 0.03), 0.74 - i * 0.12, -0.2, 0.16], [e * 0.62, 0.78 - i * 0.16, -0.85 + i * 0.16, 0.03]], 8, 2, 0.45); b.wear(BLACK); ball(b, e * 0.10, 1.68, 1.02, 0.025, 6); } b.wear(BLACK).lathe(0, -0.05, [[0.40, 0.86], [0.36, 0.80], [0.001, 0.78]], n);
    } else if (kind === 1) {
      b.wear(old([0.12, 0.12, 0.13])).lathe(0, 0, [[0.86, 0.12], [0.94, 0.22], [0.86, 0.34]], n); b.wear(shiny(BLUE)); limb(b, [[0, 0.44, -0.85, 0.06], [0, 0.50, -0.6, 0.42], [0, 0.46, 0.1, 0.52], [0, 0.44, 0.62, 0.36], [0, 0.42, 0.88, 0.05]], 14, 3, 1.35); b.wear(BLACK).box(0, 0.86, -0.18, 0.76, 0.16, 0.62); b.wear(shiny(RED)).box(0, 0.98, -0.50, 0.80, 0.42, 0.10); b.wear(STEEL).pole(V(0, 0.9, 0.18), V(0, 1.12, 0.02), 0.02, 0.02, 6); b.within(new THREE.Matrix4().makeRotationX(-0.8).setPosition(0, 1.13, 0.01), () => ringOf(b, 0.15, 0.02)); b.wear(STEEL).pole(V(0, 0.7, -0.68), V(0.1, 2.3, -0.80), 0.022, 0.016, 6); for (const e of [-1, 1]) { b.wear(lit([1, 0.85, 0.55], 0.5)); ball(b, e * 0.34, 0.60, 0.66, 0.085, 10); } cutout(b, star(0, 0.62, 0.17), 0, 0.62, 0.80, 0.84, GOLD);
    } else {
      b.wear(shiny(RED)); limb(b, [[0, 0.58, -1.05, 0.20], [0, 0.60, -0.5, 0.42], [0, 0.60, 0.25, 0.42], [0, 0.62, 0.90, 0.24], [0, 0.64, 1.25, 0.02]], 16, 3); b.wear(GOLD); limb(b, [[0, 0.59, -0.92, 0.27], [0, 0.59, -0.84, 0.30]], 14, 1); b.wear(BLACK).lathe(0, 0.0, [[0.26, 1.01], [0.001, 0.92]], n); for (let i = 0; i < 3; i++) spun(b, 0, 0.6, -0.85, (i / 3) * TAU, () => { cutout(b, [[-0.03, 0.2], [0.03, 0.2], [0.05, 0.75], [-0.05, 0.75]], 0, 0.45, -0.35, 0.15, shiny(CREAM), true); }); b.wear(lit([0.7, 0.85, 0.95], 0.4)); for (const e of [-1, 1]) ball(b, e * 0.37, 0.70, 0.42, 0.10, 10);
    }
  });
  if (b.fine) for (let i = 0; i < 70; i++) { const a = b.rnd() * TAU, r = 0.75 + b.rnd() * 0.5; b.leaf(V(Math.sin(a) * r, 0.06 + b.rnd() * 0.32, Math.cos(a) * r), V(Math.sin(a), 0.8, Math.cos(a)).normalize(), 0.15 + b.rnd() * 0.10, i % 6 ? [0.07, 0.16, 0.035] : [0.32, 0.12, 0.34]); }
}
/** A mast with a pennant that lamps hang from. */
export function mast(b: TownBuilder, h: number, c: Tone): void { b.wear(old(CREAM, 0.6)).box(0, 0.12, 0, 0.7, 0.24, 0.7); stickOfRock(b, h, 0.11, c, CREAM, 0.2, h * 0.6); b.wear(GOLD).lathe(0, 0, [[0.12, h + 0.1], [0.22, h + 0.2], [0.12, h + 0.32]], 12); flag(b, 0, h + 0.2, 0, 1.6, c, 1.3, 0.55); }
/** A wire with coloured bulbs from a to c, in the coordinates of the caller. */
export function string(b: TownBuilder, a: THREE.Vector3, c: THREE.Vector3, sag: number, bulbs: Bulbs, step = 1.0): void {
  const long = a.distanceTo(c), n = b.fine ? 14 : 6, p = (t: number): THREE.Vector3 => a.clone().lerp(c, t).add(V(0, -4 * sag * t * (1 - t), 0)); b.wear(ROPE); for (let i = 0; i < n; i++) b.pole(p(i / n), p((i + 1) / n), 0.014, 0.014, 4, false);
  const m = Math.max(2, Math.round(long / step)); for (let i = 1; i < m; i++) { const q = p(i / m).add(V(0, -0.10, 0)); b.wear(BLACK).pole(q, q.clone().add(V(0, 0.10, 0)), 0.026, 0.02, 5, false); bulbs.put(b, q.add(V(0, -0.06, 0)), i / 4, BULBS[i % 5], 0.085); }
}
/** Little flags on a cord from a to c. */
export function pennants(b: TownBuilder, a: THREE.Vector3, c: THREE.Vector3, sag: number): void {
  const n = Math.round(a.distanceTo(c) / (b.fine ? 0.75 : 1.5)), p = (t: number): THREE.Vector3 => a.clone().lerp(c, t).add(V(0, -4 * sag * t * (1 - t), 0));
  for (let i = 0; i < n; i++) { const u = p(i / n), v = p((i + 1) / n); b.wear(ROPE).pole(u, v, 0.012, 0.012, 4, false); const q = u.clone().lerp(v, 0.15), e = u.clone().lerp(v, 0.85); b.cloth([0, 0.5, 1].map((s) => [0, 1].map((t) => { const top = q.clone().lerp(e, s); return q.clone().lerp(e, 0.5).add(V(0, -0.50, 0)).lerp(top, t); })), () => SHOW[i % 5], 0.05, (_i, j) => 1 - j); }
}

// ------------------------------------------------------------------------------------------------
// The Big Top
// ------------------------------------------------------------------------------------------------

/** The way into the ring: two masts and a cut-out sky full of bulbs over them. Looks to +z. */
export function ringGate(b: TownBuilder, half: number, h: number, bulbs: Bulbs): void {
  for (const e of [-1, 1]) { b.moved(e * half, 0, 0, 0, () => { b.wear(old(RED)).box(0, 0.45, 0, 0.9, 0.9, 0.9); b.wear(GOLD).box(0, 0.93, 0, 1.0, 0.08, 1.0); stickOfRock(b, h - 0.6, 0.20, RED, CREAM, 0.9, 3); b.wear(GOLD); ball(b, 0, h + 0.55, 0, 0.34, 14); }); b.lights.push(b.world(V(e * half, 2.6, 1.2))); }
  const line: [number, number][] = [[-half - 0.6, h - 0.3], [half + 0.6, h - 0.3], [half + 0.7, h + 0.5], [half * 0.72, h + 0.85], [half * 0.42, h + 1.75], [0, h + 2.15], [-half * 0.42, h + 1.75], [-half * 0.72, h + 0.85], [-half - 0.7, h + 0.5]];
  cutout(b, line, 0, h + 0.4, -0.10, 0.10, shiny(BLUE), true); for (const s of [0, Math.PI]) b.moved(0, 0, 0, s, () => { cutout(b, star(0, h + 0.95, 0.72, 5), 0, h + 0.95, 0.10, 0.18, GOLD); for (const e of [-1, 1]) { cutout(b, star(e * half * 0.42, h + 0.55, 0.36, 5), e * half * 0.42, h + 0.55, 0.10, 0.16, shiny(CREAM)); cutout(b, star(e * half * 0.80, h + 0.25, 0.24, 5), e * half * 0.80, h + 0.25, 0.10, 0.15, shiny(RED)); } scallops(b, -half - 0.6, half + 0.6, h - 0.28, 0.11, 15, 0.42, [RED, CREAM]); });
  const edge = [...line.slice(2), line[0], line[1]]; for (let i = 0; i < edge.length - 1; i++) { const [ax, ay] = edge[i], [cx, cy] = edge[i + 1], m = Math.max(1, Math.round(Math.hypot(cx - ax, cy - ay) / 0.42)); for (let k = 0; k < m; k++) bulbs.put(b, V(ax + ((cx - ax) * k) / m, ay + ((cy - ay) * k) / m, 0.16), (i * 5 + k) / 6, undefined, 0.085); }
}
/** The low wall round the ring, red and cream with stars, open to the north and the south. */
export function ringCurb(b: TownBuilder, r: number, bulbs: Bulbs): void {
  const n = 32, gap = 0.24;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU; if (Math.abs(Math.sin(a)) < gap) continue; const w = (TAU / n) * r + 0.04;
    b.within(new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, 0, r)), () => { b.wear(old(i % 2 ? CREAM : RED)).box(0, 0.19, 0, w, 0.38, 0.40); b.wear(GOLD).box(0, 0.40, 0, w, 0.05, 0.50); for (const s of [0, Math.PI]) b.moved(0, 0, 0, s, () => { cutout(b, star(0, 0.19, 0.12), 0, 0.19, 0.20, 0.225, i % 2 ? shiny(RED) : GOLD); }); bulbs.put(b, V(0, 0.45, 0.0), i / 8, BULBS[i % 5], 0.06); });
  }
}
/** Rows of benches in steps. Along x, `w` wide, looks to +z; every seat has a cushion that is dusted on Mondays. */
export function stands(b: TownBuilder, w: number, d: number): void {
  const rows = 4;
  for (let k = 0; k < rows; k++) {
    const y = 0.42 + k * 0.50, z = d / 2 - 0.45 - k * (d / rows); b.wear(old(k % 2 ? BLUE : RED, 0.8)).box(0, y - 0.24, z + 0.32, w, 0.46, 0.05); b.wear(planks(b, 1.05)).box(0, y, z, w, 0.07, 0.70); const n = Math.floor(w / 0.72);
    for (let i = 0; i < n; i++) { if (b.rnd() < 0.08) continue; b.wear(paint(SHOW[(i + k * 2) % 5], 0.95)).box(-w / 2 + ((i + 0.5) * w) / n, y + 0.075, z + 0.02, 0.44, 0.08, 0.40); }
    for (let i = 0; i <= 4; i++) b.wear(planks(b, 0.7)).box(-w / 2 + (i * w) / 4, y / 2 - 0.05, z - 0.22, 0.12, y, 0.12);
  }
  const top = 0.42 + rows * 0.5; b.wear(old(RED, 0.7)).box(0, top / 2 - 0.1, -d / 2 - 0.05, w, top, 0.08); for (const e of [-1, 1]) { b.wear(shiny(CREAM)).pole(V((e * w) / 2, 0.5, d / 2), V((e * w) / 2, top + 0.6, -d / 2), 0.05, 0.05, 7); for (let k = 0; k <= 3; k++) { const t = k / 3; b.pole(V((e * w) / 2, t * top * 0.9, d / 2 - t * d), V((e * w) / 2, 0.5 + t * (top + 0.1), d / 2 - t * d), 0.04, 0.04, 6); } }
  b.wear(shiny(CREAM)).box(0, top + 0.62, -d / 2, w, 0.08, 0.08); for (let i = 0; i <= 10; i++) b.pole(V(-w / 2 + (i * w) / 10, top - 0.1, -d / 2), V(-w / 2 + (i * w) / 10, top + 0.6, -d / 2), 0.03, 0.03, 5, false); scallops(b, -w / 2, w / 2, top + 0.58, -d / 2 + 0.05, 16, 0.34, [CREAM, RED]);
}
/** A drum with a star on it, high enough to stand on. */
export function drum(b: TownBuilder, r: number, h = 0.72): void { const n = 18; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = ((i + 1) / n) * TAU; b.wear(shiny(i % 2 ? CREAM : BLUE)); b.quad(polar(a, r, 0.06), polar(c, r, 0.06), polar(c, r * 0.88, h - 0.05), polar(a, r * 0.88, h - 0.05)); } b.wear(GOLD).lathe(0, 0, [[r + 0.04, 0], [r + 0.05, 0.10], [r, 0.12]], 24).lathe(0, 0, [[r * 0.88, h - 0.10], [r * 0.92, h - 0.02], [r * 0.86, h]], 24); b.wear(shiny(RED)).lathe(0, 0, [[r * 0.86, h - 0.01], [0.001, h - 0.01]], 24); b.within(new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, h - 0.01, 0), () => { cutout(b, star(0, 0, r * 0.62), 0, 0, 0, 0.012, GOLD); }); }
/** The tent in which the show has been getting ready for forty years. Two peaks along x; its curtain looks to +z. */
export function bigTent(b: TownBuilder, r: number, wall: number, h: number, bulbs: Bulbs): void {
  const ribs = 36, per = b.fine ? 3 : 1, up = b.fine ? 12 : 5, peak = 4.6, n = ribs * per;
  const P = (i: number, t: number): THREE.Vector3 => { const a = (i / n) * TAU, c = Math.sin(a), s = Math.cos(a), e = V(c * (r + 2.2), 0, s * r), top = V(Math.max(-peak, Math.min(peak, c * 60)), 0, 0), dip = Math.abs(Math.sin((i / per) * Math.PI)); const q = e.lerp(top, t); q.y = wall + (h - wall) * (0.52 * t + 0.48 * t ** 2.4) - 0.42 * dip * Math.sin(Math.PI * Math.min(1, t + 0.05)) - (Math.abs(c) < 0.5 ? 0 : 0); return q; };
  // between the peaks the cloth hangs in a saddle
  const sag = (p: THREE.Vector3, t: number): THREE.Vector3 => { p.y -= 1.7 * t ** 3 * Math.max(0, 1 - (p.x / peak) ** 2); return p; };
  for (let k = 0; k < ribs; k++) {
    b.wear(paint(k % 2 ? CREAM : RED, 0.88)); b.skin(Array.from({ length: per + 1 }, (_, i) => Array.from({ length: up + 1 }, (_, j) => sag(P(k * per + i, j / up), j / up))), 0.4, 0.4);
    const open = Math.cos(((k + 0.5) / ribs) * TAU) > 0.975; if (open) continue; b.wear(paint(k % 2 ? RED : CREAM, 0.9));
    b.skin(Array.from({ length: per + 1 }, (_, i) => [0, 1].map((j) => { const p = P(k * per + i, 0), g = 1 + 0.018 * Math.sin((k * per + i) * 2.1); return V(p.x * (j ? 1 : 1.03) * g, j ? wall : -1.2, p.z * (j ? 1 : 1.03) * g); })), 0.4, 0.4);
  }
  for (let k = 0; k < ribs * 2; k++) { const m = b.fine ? 5 : 2; b.wear(paint(k % 2 ? GOLDEN : BLUE, 0.85)); for (let i = 0; i < m; i++) { const s = i / m, e = (i + 1) / m, q = (t: number, y: number): THREE.Vector3 => { const a = ((k + t) / (ribs * 2)) * TAU; return V(Math.sin(a) * (r + 2.3), y, Math.cos(a) * (r + 0.1)); }, f = (t: number): number => wall + 0.05 - 0.75 * (0.4 + 0.6 * Math.sin(Math.PI * t)); b.quad(q(s, f(s)), q(e, f(e)), q(e, wall + 0.05), q(s, wall + 0.05)); } bulbs.put(b, V(Math.sin((k / (ribs * 2)) * TAU) * (r + 2.36), wall + 0.10, Math.cos((k / (ribs * 2)) * TAU) * (r + 0.16)), k / 8, k % 2 ? undefined : BULBS[(k >> 1) % 5], 0.12); }
  for (const s of [-1, 1]) { b.wear(GOLD).lathe(s * peak, 0, [[0.5, h - 0.7], [0.28, h - 0.1], [0.12, h + 0.3]], 14); flag(b, s * peak, h, 0, 4.0, s < 0 ? BLUE : RED, 3.6, 1.5); bulbs.row(b, (t) => sag(P(s > 0 ? n * 0.25 : n * 0.75, t), t).add(V(0, 0.12, 0)), 22, BULBS, 0.12, 0.13); }
  // the curtain, drawn a little to the side, dark behind it
  b.wear(BLACK); b.quad(V(-2.6, -0.1, r - 0.7), V(2.6, -0.1, r - 0.7), V(2.6, wall, r - 0.7), V(-2.6, wall, r - 0.7)); for (const s of [-1, 1]) { b.wear(paint([0.36, 0.02, 0.05], 0.85)); for (let i = 0; i < 4; i++) limb(b, [[s * (0.35 + i * 0.55), wall - 0.1, r + 0.02, 0.32], [s * (0.95 + i * 0.42), 2.6, r + 0.04, 0.22], [s * (1.55 + i * 0.26), 1.7, r + 0.05, 0.14], [s * (1.45 + i * 0.30), 0.9, r + 0.05, 0.20], [s * (1.4 + i * 0.34), 0, r + 0.05, 0.26]], 8, 3); b.wear(GOLD); limb(b, [[s * 1.3, 1.8, r + 0.12, 0.05], [s * 1.95, 1.62, r + 0.26, 0.06], [s * 2.5, 1.8, r + 0.12, 0.05]], 7, 3); b.moved(s * 3.0, 0, r + 0.5, 0, () => { stickOfRock(b, wall + 0.6, 0.16, BLUE); b.wear(GOLD); ball(b, 0, wall + 0.75, 0, 0.28, 12); }); }
  // guy ropes on pegs
  if (b.fine) for (let k = 0; k < ribs; k += 2) { const a = (k / ribs) * TAU; if (Math.cos(a) > 0.9) continue; const p = V(Math.sin(a) * (r + 2.2), wall - 0.05, Math.cos(a) * r), q = V(Math.sin(a) * (r + 5.6), 0.05, Math.cos(a) * (r + 3.4)); b.wear(ROPE).pole(p, q, 0.025, 0.025, 5, false); b.wear(planks(b)).pole(q.clone().add(V(0, -0.3, 0)), q.clone().add(V(Math.sin(a) * 0.12, 0.3, Math.cos(a) * 0.12)), 0.05, 0.05, 6); }
  b.lights.push(b.world(V(0, 3.4, r + 1.6)));
}
/** What waits outside the tent: a cannon, balls, hoops and a trunk. */
export function showThings(b: TownBuilder): void {
  b.moved(-1.2, 0, 0, 0.5, () => { b.within(new THREE.Matrix4().makeRotationX(-0.55).setPosition(0, 0.85, 0), () => { facing(b, 0, 0, 0, () => { b.wear(shiny(RED)).lathe(0, 0, [[0.30, -0.75], [0.36, -0.4], [0.34, 0.7], [0.42, 0.9], [0.42, 1.0], [0.30, 1.02]], 18); b.wear(BLACK).lathe(0, 0, [[0.30, 1.02], [0.26, 0.5], [0.001, 0.4]], 16); for (const y of [-0.4, 0.15, 0.68]) b.wear(GOLD).lathe(0, 0, [[0.365, y - 0.04], [0.385, y], [0.36, y + 0.04]], 18); }); }); for (const s of [-1, 1]) b.moved(s * 0.46, 0.48, 0, Math.PI / 2, () => { facing(b, 0, 0, 0, () => { b.wear(shiny(GOLDEN)).lathe(0, 0, [[0.48, -0.05], [0.48, 0.05], [0.38, 0.05], [0.38, -0.05], [0.48, -0.05]], 20); }); for (let i = 0; i < 8; i++) spun(b, 0, 0, 0, (i / 8) * TAU, () => { b.wear(shiny(GOLDEN)).box(0, 0.2, 0, 0.05, 0.4, 0.05); }); }); });
  for (const [x, z, r, c] of [[1.0, 0.3, 0.42, 0], [1.7, -0.2, 0.30, 1], [1.4, 0.75, 0.20, 2]] as const) for (let i = 0; i < 8; i++) { b.wear(shiny(i % 2 ? CREAM : SHOW[c])); b.moved(x, 0, z, 0, () => { b.lathe(0, 0, Array.from({ length: 7 }, (_, j): [number, number] => { const a = (j / 6) * Math.PI; return [Math.max(0.001, Math.sin(a) * r), r - Math.cos(a) * r]; }), 3, { from: (i / 8) * TAU, to: ((i + 1) / 8) * TAU }); }); }
  b.wear(old([0.22, 0.10, 0.20])).box(0.3, 0.32, -0.9, 1.3, 0.62, 0.7); b.wear(GOLD).box(0.3, 0.64, -0.9, 1.34, 0.05, 0.74).box(0.3, 0.42, -0.54, 0.16, 0.18, 0.04); hat(b, 0.45, 0.67, -0.9, 1.1, [0.03, 0.03, 0.035], true);
}

// ------------------------------------------------------------------------------------------------
// The mirror
// ------------------------------------------------------------------------------------------------

/** A very small striped tent with a very crooked mirror in it. Opens to +z. */
export function mirrorTent(b: TownBuilder, bulbs: Bulbs): void {
  const r = 1.75, h = 2.7, n = 16;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = ((i + 1) / n) * TAU; if (Math.cos((a + c) / 2) > 0.80) continue; b.wear(paint(i % 2 ? CREAM : TEAL, 0.9)); b.quad(polar(a, r, 0), polar(c, r, 0), polar(c, r * 0.96, h), polar(a, r * 0.96, h)); b.quad(polar(c, r - 0.03, 0), polar(a, r - 0.03, 0), polar(a, r * 0.96 - 0.03, h), polar(c, r * 0.96 - 0.03, h), 0, 0, 0.45); }
  stripedRoof(b, r * 1.12, h - 0.02, 1.9, 16, [TEAL, CREAM], { curl: 0.75 }); valance(b, r * 1.11, h, 16, 0.32, [RED, CREAM]); finial(b, 0.0, h + 1.8, 0, 0.45); flag(b, 0, h + 1.9, 0, 1.0, RED, 0.9, 0.4);
  const m = b.fine ? 18 : 8, bend = (t: number): [number, number] => [0.14 * Math.sin(t * 7.2), 0.50 + 0.16 * Math.sin(t * 6.283 + 0.6) - 0.14 * t * t], rows = [-1, -0.5, 0, 0.5, 1].map((s) => Array.from({ length: m + 1 }, (_, j) => { const t = j / m, [c, w] = bend(t); return V(c + s * w, 0.18 + t * 2.15, 0.66 + 0.10 * Math.sin(t * 9) * (1 - s * s)); }));
  b.wear(MIRROR); b.skin(rows); b.wear(GOLD); for (const s of [-1, 1]) limb(b, Array.from({ length: 9 }, (_, j) => { const t = j / 8, [c, w] = bend(t); return [c + s * (w + 0.05), 0.12 + t * 2.24, 0.64, 0.075] as const; }), 8, 2); limb(b, [[bend(1)[0] - bend(1)[1] - 0.05, 2.34, 0.64, 0.075], [bend(1)[0], 2.56, 0.64, 0.10], [bend(1)[0] + bend(1)[1] + 0.05, 2.34, 0.64, 0.075]], 8, 3); limb(b, [[-0.6, 0.12, 0.64, 0.08], [0.1, 0.05, 0.64, 0.09], [0.75, 0.12, 0.64, 0.08]], 8, 2); cutout(b, star(bend(1)[0], 2.66, 0.2), bend(1)[0], 2.66, 0.62, 0.72, GOLD);
  for (const s of [-1, 1]) { b.wear(paint([0.36, 0.03, 0.05], 0.88)); limb(b, [[s * 0.72, h - 0.08, r * 0.80, 0.24], [s * 1.02, 1.5, r * 0.80, 0.12], [s * 1.04, 1.3, r * 0.80, 0.09], [s * 1.02, 0.7, r * 0.80, 0.17], [s * 1.0, 0.02, r * 0.78, 0.22]], 8, 3, 0.8); }
  bulbs.row(b, (t) => polar(-0.72 + t * 1.44, r * 1.13, h + 0.03), 11, undefined, 0.06); b.lights.push(b.world(V(0, 2.1, r + 0.3)));
}
/** How tall one has to be for the coaster. The mark has been moved down with a claw. */
export function measure(b: TownBuilder): void { cutout(b, [[-0.42, 0.1], [0.42, 0.1], [0.48, 1.1], [0.36, 1.75], [0, 1.95], [-0.36, 1.75], [-0.48, 1.1]], 0, 1.0, -0.04, 0.04, shiny(GOLDEN), true); b.wear(planks(b)).box(0, 0.5, -0.09, 0.1, 1.0, 0.09); for (const s of [-1, 1]) { cutout(b, oval(s * 0.15, 1.55, 0.075, 0.09, 12), s * 0.15, 1.55, 0.04, 0.06, shiny(CREAM)); b.wear(BLACK); ball(b, s * 0.15, 1.54, 0.06, 0.03, 6); } for (let i = 0; i < 4; i++) b.wear(shiny(RED)).box(0, 1.22 - i * 0.24, 0.05, 0.62 - i * 0.05, 0.035, 0.02); b.wear(shiny(BLUE)).box(0.55, 0.50, 0.05, 0.5, 0.09, 0.05); }
export { deal, FLAME, GREEN, table };

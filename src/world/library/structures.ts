import * as THREE from 'three';
import { deal, facing, IRON, oak, spun } from '../clockwork/kit';
import { stem } from '../desert/structures';
import { capAwning, porthole, roundDoor } from '../hollow/structures';
import { leafBall } from '../jungle/structures';
import { ball, ROPE } from '../park/kit';
import { lantern, V, type Look, type TownBuilder } from '../town/craft';
import { awning, counter, produce } from '../town/houses';
import { healerSign, table } from '../town/props';
import { FLAME, GLASS, OAK, PLAIN } from '../town/surfaces';
import type { Tone } from '../desert/structures';
import { BINDINGS, candle, CREAM, cutout, dim, figure, GOLD, INKY, leafTone, leather, limb, litter, lying, MAPLE, NAVY, OCHRE, oval, owlFace, OXBLOOD, paint, paper, pencil, pile, plate, polar, star, TAU, TEAL, tome, WIRE, words } from './kit';

/** What the big readers left lying in the forest, and what the owls made of it. */

const timberRing = (b: TownBuilder) => (k: number): Look => ({ layer: OAK, tint: [0.70 * k, 0.56 * k, 0.44 * k], weather: 0.2 });
/** A lantern on a bent paper clip that somebody pushed into a wall looking to +z. */
function clipLamp(b: TownBuilder, x: number, y: number, z: number, out = 0.5): void {
  b.wear(WIRE); limb(b, [[x, y - 0.25, z, 0.02], [x, y + 0.22, z + 0.03, 0.02], [x, y + 0.34, z + out * 0.45, 0.02], [x, y + 0.26, z + out, 0.02], [x, y + 0.12, z + out, 0.02]], 6, 4);
  lantern(b, x, y - 0.12, z + out, 0);
}

// ------------------------------------------------------------------------------------------------
// The way in: a book like a barn door
// ------------------------------------------------------------------------------------------------

/** The big book that stands on its edge, its cover ajar; light comes out of the gap. It looks to +z. */
export function doorBook(b: TownBuilder): void {
  const w = 3.7, h = 5.0, t = 0.95, c = OXBLOOD;
  // the block with the back cover, spine to the left
  b.wear(leather(c)).box(0, h / 2, -t / 2, w, h, 0.14).box(-w / 2 - 0.02, h / 2, 0, 0.16, h, t);
  for (const k of [0.12, 0.31, 0.5, 0.69, 0.88]) b.wear(leather(c, 0.8)).box(-w / 2 - 0.06, h * k, 0, 0.18, 0.18, t + 0.02);
  const n = b.fine ? 9 : 3; for (let i = 0; i < n; i++) b.wear(paper(0.84 + b.rnd() * 0.24)).box(0.02, h / 2 + 0.02, -t / 2 + 0.10 + ((i + 0.5) * (t - 0.34)) / n, w - 0.2 - b.rnd() * 0.04, h - 0.26 - b.rnd() * 0.03, (t - 0.34) / n, '');
  // the first page: a deep doorway of light with letters round it
  b.wear(paper(1.05)).box(0.05, h / 2, t / 2 - 0.20, w - 0.32, h - 0.34, 0.03);
  const door: [number, number][] = [[-0.92, 0.06], [0.92, 0.06], [0.92, 2.5], ...Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return [Math.cos(a) * 0.92, 2.5 + Math.sin(a) * 0.92] as [number, number]; }), [-0.92, 2.5]];
  cutout(b, door.map(([x, y]) => [x * 1.10 + 0.1, y * 1.02] as [number, number]), 0.1, 1.6, t / 2 - 0.19, t / 2 - 0.15, GOLD);
  cutout(b, door.map(([x, y]) => [x + 0.1, y] as [number, number]), 0.1, 1.6, t / 2 - 0.16, t / 2 - 0.135, { layer: FLAME, tint: [0.75, 0.40, 0.14], weather: 0 });
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) words(b, s < 0 ? -1.62 : 1.24, 0.5 + i * 0.36, 0.42, 0.10, t / 2 - 0.18);
  words(b, -1.0, 4.05, 2.2, 0.26, t / 2 - 0.18, paint(OXBLOOD, 0.8)); words(b, -0.7, 3.72, 1.6, 0.12, t / 2 - 0.18);
  // the cover, standing open to the left like a door
  b.moved(-w / 2 - 0.02, 0, t / 2 - 0.02, -1.95, () => {
    b.wear(leather(c)).box(w / 2, h / 2, 0, w, h, 0.14); b.wear(paper(0.9)).box(w / 2, h / 2, -0.08, w - 0.3, h - 0.3, 0.02);
    b.moved(w / 2, 0, 0.07, 0, () => { plate(b, w, h, c, 1); words(b, -0.95, 4.02, 1.9, 0.24, 0.02, GOLD); });
  });
  for (const e of [0.09, 0.91]) b.wear(GOLD).box(w / 2 - 0.12, h * e, -t / 2, 0.30, 0.34, 0.18);
  b.panes.push({ at: b.world(V(0.1, 1.6, t / 2)), before: b.world(V(0.1, 1.6, t / 2 + 1)), lit: 1.6 });
  b.lights.push(b.world(V(0.1, 1.9, 1.5)));
  // a step of two small books and leaves that blew against it
  b.moved(0.1, 0, t / 2 + 0.42, 0, () => { b.wear(leather(TEAL)).box(0, 0.05, 0, 2.3, 0.10, 0.7); b.wear(paper()).box(0, 0.12, -0.02, 2.2, 0.06, 0.62); });
  litter(b, -2.2, 2.4, 0.5, 2.0, 0.0, 42, 0.20);
}

// ------------------------------------------------------------------------------------------------
// Hushwick
// ------------------------------------------------------------------------------------------------

/** A book somebody put down open, face down, so as not to lose the place. Its gable with the door looks to +z; `w` along x. */
export function tentHouse(b: TownBuilder, w: number, d: number, h: number, c: Tone): void {
  const foot = w / 2 + 0.25, thick = 0.20, half = d / 2, n = b.fine ? 8 : 4;
  // the slope of a cover: a little hollow, as covers get
  const at = (t: number, sink = 0): [number, number] => { const x = foot * (1 - t) + 0.34 * t, y = h * (t - 0.10 * Math.sin(Math.PI * t)); return [x - sink * 0.78, y - sink * 0.62]; };
  for (const s of [-1, 1]) {
    const row = (z: number, sink: number): THREE.Vector3[] => Array.from({ length: n + 1 }, (_, i) => { const [x, y] = at(i / n, sink); return V(s * x, y, z); });
    const sheet = (z0: number, z1: number, sink: number, look: Look, down = false): void => { b.wear(look); const A = row(z0, sink), C = row(z1, sink); b.skin((s > 0) !== down ? [C, A] : [A, C], d, h / n); };
    sheet(-half - 0.3, half + 0.3, 0, leather(c, 1, 0.18)); sheet(-half - 0.3, half + 0.3, thick, leather(c, 0.6), true);
    // its edge
    for (const z of [half + 0.3, -half - 0.3]) { b.wear(leather(c, 0.9)); const A = row(z, 0), C = row(z, thick); b.skin((s > 0) === (z > 0) ? [A, C] : [C, A], 0.2, 0.4); }
    { const [x0, y0] = at(0, 0), [x1, y1] = at(0, thick); b.wear(leather(c, 0.7)); b.quad(V(s * x0, y0 - 0.1, s * (half + 0.3)), V(s * x0, y0 - 0.1, -s * (half + 0.3)), V(s * x1, y1, -s * (half + 0.3)), V(s * x1, y1, s * (half + 0.3))); }
    // the pages under it, sheet by sheet
    const m = b.fine ? 11 : 3;
    for (let k = 0; k < m; k++) { const sink = thick + 0.03 + k * (b.fine ? 0.062 : 0.22), z = half + 0.06 - k * 0.012 - (k % 3) * 0.03; b.wear(paper(0.84 + b.rnd() * 0.24, 0.02)); const A = row(z, sink), C = row(z, sink + (b.fine ? 0.055 : 0.21)); b.skin(s > 0 ? [A, C] : [C, A], 0.1, 0.3); const A2 = row(-z, sink), C2 = row(-z, sink + (b.fine ? 0.055 : 0.21)); b.skin(s > 0 ? [C2, A2] : [A2, C2], 0.1, 0.3); }
    // gold lines and an ornament on the cover, as on a roof
    const lean = Math.atan2(h, foot - 0.34), mid = at(0.5);
    b.within(new THREE.Matrix4().makeRotationY((s * Math.PI) / 2).setPosition(s * (mid[0] + 0.03), mid[1] + 0.02, 0).multiply(new THREE.Matrix4().makeRotationX(-(Math.PI / 2 - lean))), () => { const H = Math.hypot(h, foot) * 0.74; b.moved(0, -H / 2, 0, 0, () => plate(b, Math.min(d * 0.86, H * 1.2), H, c, s > 0 ? 0 : 1)); });
  }
  // the back, along the ridge
  const ridge = Array.from({ length: (b.fine ? 10 : 5) + 1 }, (_, i) => { const q = (i / (b.fine ? 10 : 5) - 0.5) * Math.PI * 1.1; return [Math.sin(q) * 0.62, h - 0.30 + Math.cos(q) * 0.44] as const; });
  const back = (z0: number, z1: number, more: number, look: Look): void => { b.wear(look); b.skin([...ridge].map(([x, y]) => [V(x * (1 + more), y + more * 0.4, z1), V(x * (1 + more), y + more * 0.4, z0)]), 0.2, 0.2); };
  back(-half - 0.3, half + 0.3, 0, leather(c, 0.92, 0.2));
  for (const k of [-0.8, -0.4, 0, 0.4, 0.8]) { back(k * half - 0.09, k * half + 0.09, 0.10, leather(c, 0.75)); for (const e of [-1, 1]) back(k * half + e * 0.17 - 0.02, k * half + e * 0.17 + 0.02, 0.012, GOLD); }
  // gables of boards between the pages
  for (const [z, turn] of [[half - 0.55, 0], [-half + 0.55, Math.PI]] as const) b.moved(0, 0, z, turn, () => {
    const k = b.fine ? 18 : 6, inner = (x: number): number => { let lo = 0, hi = 1; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (at(m, 0.85)[0] > Math.abs(x)) lo = m; else hi = m; } return at(lo, 0.80)[1]; };
    const W = foot - 0.70;
    for (let i = 0; i < k; i++) { const x0 = -W + (2 * W * i) / k, x1 = -W + (2 * W * (i + 1)) / k; b.wear(deal(b, 0.82)); b.quad(V(x0, -0.1, 0), V(x1, -0.1, 0), V(x1, Math.max(0, inner(x1)), 0), V(x0, Math.max(0, inner(x0)), 0)); }
    b.wear(oak(b, 0.8)).box(0, 0.10, 0.04, W * 2, 0.22, 0.14).box(0, 3.05, 0.04, 3.0, 0.16, 0.12);
    if (!turn) return;
    porthole(b, 0, 2.0, 0.5, false);
  });
  b.moved(0, 0, half - 0.53, 0, () => { roundDoor(b, 1.02, TEAL, timberRing(b)); for (const s of [-1, 1]) porthole(b, s * 2.05, 1.15, 0.40, false); porthole(b, 0, 3.72, 0.46, false); b.moved(0, 2.62, 0.02, 0, () => owlFace(b, 0, 0, 0.02, 0.32)); for (const s of [-1, 1]) clipLamp(b, s * 1.42, 2.0, 0.02, 0.42); });
  litter(b, -foot, foot, -half, half, 0.0, 0);
  for (let i = 0, m = b.fine ? 46 : 9; i < m; i++) { const s = i % 2 ? 1 : -1, [x, y] = at(b.rnd() * 0.9); b.leaf(V(s * (x + 0.03), y + 0.05, (b.rnd() - 0.5) * d), V(s * 0.6, 0.8, 0), (b.fine ? 0.30 : 0.55) * (0.7 + b.rnd() * 0.5), leafTone(b)); }
}
/** The healer's sign, in front of the tent house. */
export function healerBoard(b: TownBuilder): void { healerSign(b, 2.35, 0.42); b.wear(paint([0.62, 0.05, 0.05], 0.6)); for (const s of [-1, 1]) b.box(0, 2.35, s * 0.058, 0.14, 0.46, 0.015).box(0, 2.35, s * 0.058, 0.46, 0.14, 0.015); }

/** The trader's house: three thick volumes on top of each other, the lowest with a door and a counter in its pages. Looks to +z. */
export function pileHouse(b: TownBuilder, w: number, d: number, h: number, c: Tone): void {
  const parts: [number, number, number, Tone, number][] = [[0, h * 0.46, 0, c, 1], [h * 0.46, h * 0.30, 0.10, NAVY, 0.93], [h * 0.76, h * 0.24, -0.13, OCHRE, 0.86]];
  for (const [y, t, turn, col, k] of parts) b.moved(0, y, 0, turn, () => {
    const W = w * k, D = d * k, cov = 0.20;
    // covers above and below, the round back to -z, pages to the other three sides
    for (const q of [cov / 2, t - cov / 2]) { b.wear(leather(col, 1, q > 1 ? 0.2 : 0.05)).box(0, q, 0.1, W, cov, D - 0.1); }
    const n = b.fine ? 12 : 5, arc = (i: number, x: number): THREE.Vector3 => { const a = (i / n - 0.5) * Math.PI; return V(x, t / 2 + Math.sin(a) * t * 0.5, -D / 2 + 0.2 - Math.cos(a) * 0.5); };
    b.wear(leather(col)).skin(Array.from({ length: n + 1 }, (_, i) => [arc(i, W / 2), arc(i, -W / 2)]).reverse(), 0.3, 1);
    const m = b.fine ? Math.round((t - cov * 2) / 0.085) : 4;
    for (let i = 0; i < m; i++) { const lay = (t - cov * 2) / m, low = b.rnd() * 0.05; b.wear(paper(0.82 + b.rnd() * 0.26, 0.04)).box(0, cov + (i + 0.5) * lay, 0.06, W - 0.5 - low, lay * (b.fine ? 0.96 : 1), D - 0.5 - low); }
    for (const s of [-1, 1]) for (const e of [cov / 2, t - cov / 2]) b.wear(GOLD).box(s * (W / 2 - 0.16), e, D / 2 - 0.12, 0.42, cov + 0.05, 0.42);
  });
  const z = d / 2 - 0.20, x0 = -0.15, x1 = w / 2 - 0.55, mid = (x0 + x1) / 2;
  b.moved(-w / 2 + 1.75, 0, z + 0.10, 0, () => { roundDoor(b, 1.0, OXBLOOD, timberRing(b)); clipLamp(b, 1.32, 1.95, 0.02, 0.45); });
  b.wear(paint([0.03, 0.022, 0.018], 0.9)).box(mid, 1.60, z + 0.04, x1 - x0, 1.30, 0.10); b.wear(oak(b, 0.9)).box(mid, 0.92, z + 0.08, x1 - x0 + 0.2, 0.12, 0.18).box(mid, 2.28, z + 0.08, x1 - x0 + 0.2, 0.12, 0.18); for (const x of [x0 - 0.04, x1 + 0.04]) b.box(x, 1.6, z + 0.08, 0.12, 1.4, 0.18);
  counter(b, mid, z + 0.80, x1 - x0, [0.95, 0.66, 0.44]); awning(b, x0 - 0.2, x1 + 0.2, z + 0.14, 2.62, z + 1.5, 2.05, dim(OXBLOOD, 1.2));
  for (let i = 0; i < 3; i++) produce(b, x0 + 0.5 + i * ((x1 - x0 - 1.0) / 2), z + 0.80, 1.02, 0.10, [OXBLOOD, OCHRE, TEAL][i], 0.07);
  b.panes.push({ at: b.world(V(mid, 1.6, z + 0.2)), before: b.world(V(mid, 1.6, z + 1.2)), lit: 0.9 });
  b.moved(0, 0, z - 0.30, 0, () => { porthole(b, -1.5, h * 0.61, 0.42, false); porthole(b, 1.3, h * 0.61, 0.42, false); });
  litter(b, -w * 0.38, w * 0.38, -d * 0.35, d * 0.35, h, 36, 0.32);
}

/** Thimble's house: the pot the big readers made their tea in. Its door looks to +z. */
export function teapotHouse(b: TownBuilder, r: number, h: number, c: Tone): void {
  const glaze: Look = paint([0.50, 0.50, 0.46], 0.22), blue: Look = paint(c, 0.25), belly = h * 0.74;
  const body = (t: number): [number, number] => [r * (0.62 + 0.42 * Math.sin(Math.PI * (0.10 + t * 0.78))) * (t > 0.96 ? 0.98 : 1), belly * t];
  b.wear(glaze).lathe(0, 0, [[r * 0.70, -0.1], [r * 0.72, 0.16], ...Array.from({ length: 13 }, (_, i) => { const [q, y] = body(i / 12); return [q, y + 0.12] as [number, number]; })], 40);
  // bands and a wreath of leaves, painted on
  for (const t of [0.10, 0.90]) for (const e of [0, 0.05]) { const [q, y] = body(t + e), [q2, y2] = body(t + e + 0.025); b.wear(blue).lathe(0, 0, [[q + 0.014, y + 0.12], [q2 + 0.014, y2 + 0.12]], 40); }
  const n = b.fine ? 22 : 10;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, t = 0.70 + 0.05 * Math.sin(i * 2.1), [q, y] = body(t); if (Math.abs(Math.sin(a / 2)) < 0.24) continue; b.within(new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, y + 0.12, q + 0.005)), () => { cutout(b, oval(0, 0, 0.14, 0.34, 10, (i % 2 ? 1 : -1) * 0.6), 0, 0, 0, 0.02, blue); }); }
  // lid with a knob, handle and spout
  const [rim, top] = body(1);
  b.wear(glaze).lathe(0, 0, [[rim * 0.99, top + 0.10], [rim * 1.03, top + 0.18], [rim * 0.98, top + 0.28], [rim * 0.72, top + 0.62], [rim * 0.30, top + 0.90], [0.20, top + 0.95]], 36).wear(blue).lathe(0, 0, [[rim * 1.035, top + 0.17], [rim * 1.0, top + 0.27]], 36); ball(b, 0, top + 1.20, 0, 0.34, 14, 0.9);
  b.wear(glaze); limb(b, [[r * 0.90, belly * 0.30, 0, 0.62], [r * 1.22, belly * 0.44, 0, 0.44], [r * 1.42, belly * 0.72, 0, 0.32], [r * 1.66, belly * 0.98, 0, 0.27]], 16, 4);
  b.wear(blue); limb(b, [[r * 1.63, belly * 0.955, 0, 0.29], [r * 1.68, belly * 1.0, 0, 0.29]], 16, 1); b.wear(paint([0.03, 0.02, 0.016], 1)); limb(b, [[r * 1.675, belly * 0.995, 0, 0.22], [r * 1.69, belly * 1.012, 0, 0.001]], 12, 1);
  b.wear(glaze); limb(b, [[-r * 0.86, belly * 0.82, 0, 0.26], [-r * 1.30, belly * 0.90, 0, 0.24], [-r * 1.50, belly * 0.60, 0, 0.22], [-r * 1.28, belly * 0.30, 0, 0.22], [-r * 0.92, belly * 0.22, 0, 0.26]], 14, 5);
  // door and windows cut into it
  const face = (a: number, t: number, fn: () => void, more = 0.02): void => { const [q, y] = body(t); b.within(new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, y, q + more)), fn); };
  b.moved(0, 0, r * 0.94, 0, () => { b.wear(glaze).lathe(0, -0.62, Array.from({ length: 5 }, (_, i) => [1.32 - i * 0.002, i * 0.62] as [number, number]), 20, { from: -1.3, to: 1.3 }).lathe(0, -0.62, [[1.32, 2.48], [0.9, 2.86], [0.001, 3.0]], 20, { from: -1.3, to: 1.3 }); });
  b.moved(0, 0, r * 0.94 + 0.66, 0, () => { roundDoor(b, 0.98, OCHRE, timberRing(b)); capAwning(b, 2.24, 1.10, dim(OXBLOOD, 1.1), false); clipLamp(b, 1.12, 1.7, -0.10, 0.45); });
  for (const a of [-0.95, 0.95]) face(a, 0.50, () => porthole(b, 0, 0, 0.42, false), -0.02);
  face(0, 0.82, () => porthole(b, 0, 0, 0.36, false), 0.0);
  // the board in front: a cup
  b.moved(-2.6, 0, r + 1.0, 0.2, () => { b.wear(oak(b, 0.8)).box(0, 1.0, 0, 0.12, 2.2, 0.12).box(0.36, 1.98, 0, 0.8, 0.09, 0.09); b.wear(ROPE).pole(V(0.55, 1.95, 0), V(0.55, 1.72, 0), 0.012, 0.012, 4); b.wear(glaze).lathe(0.55, 0, [[0.10, 1.40], [0.19, 1.50], [0.21, 1.72]], 16).lathe(0.55, 0, [[0.20, 1.72], [0.17, 1.52], [0.001, 1.44]], 16, { inside: true }); b.wear(blue).lathe(0.55, 0, [[0.213, 1.66], [0.215, 1.70]], 16); });
}

/** Old Footnote's house: volume one, on end, its cover a wall with a door in it. Looks to +z. */
export function volumeHouse(b: TownBuilder, w: number, d: number, h: number, c: Tone): void {
  // the book stands with its cover to +z and its back to -x
  b.moved(0, 0, 0, -Math.PI / 2, () => tome(b, { t: d, h: h * 0.86, d: w, c, kind: 2, moss: 0.16 }));
  const z = d / 2;
  b.moved(0.35, 0, z, 0, () => {
    for (const [q, s] of [[0.055, 0.06], [0.085, 0.03]] as const) { const a = (w - 0.9) * (0.5 - q), y0 = 0.3, y1 = h * 0.86 - 0.35 - q; b.wear(GOLD).box(0, y1, 0.01, a * 2, s, 0.03).box(-a, (y0 + y1) / 2, 0.01, s, y1 - y0, 0.03).box(a, (y0 + y1) / 2, 0.01, s, y1 - y0, 0.03); }
    roundDoor(b, 1.02, [0.04, 0.10, 0.09], timberRing(b)); capAwning(b, 2.34, 1.16, dim(OCHRE, 0.9), false);
    for (const s of [-1, 1]) { porthole(b, s * 1.62, 3.35, 0.40, false); clipLamp(b, s * 1.40, 1.92, 0.02, 0.46); }
    cutout(b, oval(0, 5.35, 0.92, 0.92, 28), 0, 5.35, 0, 0.03, GOLD); cutout(b, oval(0, 5.35, 0.80, 0.80, 28), 0, 5.35, 0.02, 0.045, leather(c, 0.55)); figure(b, 1, -0.16, 4.98, 0.74, 0.06, GOLD);
  });
  // a smaller one for a roof, face down
  b.moved(0.2, h * 0.86 - 0.12, 0, Math.PI / 2, () => {
    const foot = w * 0.60, up = h * 0.20, q = d * 0.60;
    for (const s of [-1, 1]) { b.wear(leather(OXBLOOD, 1, 0.2)); const a = [V(s * foot * 0 + s * q, 0.05, foot), V(s * q, 0.05, -foot)], e = [V(s * 0.12, up, foot), V(s * 0.12, up, -foot)]; if (s > 0) b.quad(a[0], a[1], e[1], e[0]); else b.quad(a[1], a[0], e[0], e[1]); b.wear(paper(0.86)); if (s > 0) b.quad(a[1], a[0], e[0], e[1], 0, 0, 0.6); else b.quad(a[0], a[1], e[1], e[0], 0, 0, 0.6); }
    b.wear(paper(0.95)); for (const z1 of [foot - 0.25, -foot + 0.25]) { const f = z1 > 0 ? 1 : -1; const P = [V(-q * 0.86, 0.12, z1), V(q * 0.86, 0.12, z1), V(0, up - 0.12, z1)]; for (const p of f > 0 ? P : [P[1], P[0], P[2]]) b.vertex(p, V(0, 0, f), p.x, p.y); }
    b.wear(leather(OXBLOOD, 0.8)).pole(V(0, up - 0.02, foot), V(0, up - 0.02, -foot), 0.2, 0.2, 10);
    litter(b, -q * 0.5, q * 0.5, -foot, foot, up * 0.5, 0);
  });
}

/** The old oak of the village: roots, a trunk with small round doors all the way up, balconies, lamps, and a crown in red and gold. */
export function hushTree(b: TownBuilder, r: number, high: number): void {
  const rnd = b.rnd, n = b.fine ? 64 : 18, m = b.fine ? 26 : 8, trunk = high * 0.62;
  const at = (a: number, y: number): number => { const flare = Math.max(0, 1 - Math.max(0, y) / 4.2), root = Math.max(0, Math.cos(a * 7 + 0.6 * Math.sin(a * 3))) ** 3; return r * (0.66 + 0.16 * flare + 0.62 * root * flare ** 2 - 0.14 * Math.min(1, Math.max(0, y) / trunk) + 0.025 * Math.sin(a * 11 + y * 0.9) + 0.02 * Math.sin(a * 5 - y * 0.6)); };
  b.wear({ layer: OAK, metres: 2.8, tint: [0.86, 0.70, 0.54], weather: 0.30 });
  b.skin(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => { const a = ((i % n) / n) * TAU, y = -0.4 + (trunk + 0.4) * (j / m) ** 1.35, q = at(a, y); return V(Math.sin(a) * q, y, Math.cos(a) * q); })), (TAU * r * 0.7) / n, trunk / m);
  // boughs
  const tips: THREE.Vector3[] = [], many = 8;
  for (let k = 0; k < many; k++) {
    const a = (k / many) * TAU + rnd() * 0.3, y0 = trunk * (0.78 + 0.18 * rnd()), out = r * (2.0 + rnd() * 0.9), up = 2.6 + rnd() * 2.6;
    const line = Array.from({ length: 6 }, (_, i) => { const t = i / 5; return V(Math.sin(a + 0.25 * t) * (r * 0.4 + out * t), y0 + up * t ** 1.3, Math.cos(a + 0.25 * t) * (r * 0.4 + out * t)); });
    b.wear({ layer: OAK, metres: 2.2, tint: [0.80, 0.66, 0.52], weather: 0.2 }); stem(b, line, (t) => r * (0.26 - 0.17 * t), 10); tips.push(line[3], line[5]);
  }
  for (const [i, t] of tips.entries()) leafBall(b, t.clone().add(V(0, 0.9, 0)), i % 2 ? 3.1 + rnd() * 0.9 : 2.7 + rnd() * 0.6, 0.62, -1, leafyTone(b, i));
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5; leafBall(b, V(Math.sin(a) * 2.2, high - 2.6 + i * 0.35, Math.cos(a) * 2.2), 3.3, 0.66, -1, leafyTone(b, i * 3 + 1)); }
  // doors, windows, balconies, one above the other round the trunk
  const doors: [number, number, number][] = [[0.35, 0.1, 0.86], [2.5, 2.9, 0.66], [4.55, 1.7, 0.62], [-0.9, 4.7, 0.64], [1.25, 5.6, 0.60], [3.5, 6.2, 0.58], [5.5, 7.2, 0.55], [0.4, 8.0, 0.55]];
  for (const [i, [a, y, s]] of doors.entries()) b.within(new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, y, at(a, y + s) * 1.0 - 0.02)), () => {
    b.wear({ layer: OAK, metres: 2, tint: [0.62, 0.50, 0.39], weather: 0.1 }).box(0, s, -0.35, s * 2.5, s * 2.5, 0.72);
    roundDoor(b, s, BINDINGS[(i * 2) % 9], timberRing(b)); b.moved(0, s * 2 + 0.24, 0.02, 0, () => owlFace(b, 0, 0, 0.03, 0.18));
    if (y > 1) {
      const w = s * 2.7, dd = 0.95; b.wear(oak(b, 0.9)); for (let q = 0; q < (b.fine ? 7 : 1); q++) b.box(0, -0.06, 0.06 + ((q + 0.5) * dd) / (b.fine ? 7 : 1), w, 0.07, dd / (b.fine ? 7 : 1) - 0.01);
      for (const e of [-1, 1]) { b.wear(oak(b, 0.75)).timber(V(e * w * 0.4, -0.1, dd), V(e * w * 0.3, -0.9, 0), V(e, 0, 0), 0.10, 0.10); }
      for (let q = 0; q <= 4; q++) { const x = -w / 2 + (q * w) / 4; pencilRail(b, x, dd, BINDINGS[(q + i) % 9]); } b.wear(oak(b, 1.0)).box(0, 0.74, dd, w + 0.1, 0.07, 0.08);
      clipLamp(b, s * 1.25, s * 1.6, 0.0, 0.4);
    } else clipLamp(b, s * 1.35, s * 1.8, 0.0, 0.45);
  });
  for (const [a, y] of [[1.0, 3.2], [3.3, 3.6], [5.4, 4.4], [2.1, 7.4]] as const) b.within(new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, y, at(a, y) + 0.02)), () => porthole(b, 0, 0, 0.32, false));
  // a rope ladder and moss on the roots
  const lad = 5.1, q = at(lad, 3) + 0.10; b.within(new THREE.Matrix4().makeRotationY(lad).multiply(new THREE.Matrix4().makeTranslation(0, 0, q + 0.25)), () => { for (const s of [-1, 1]) b.wear(ROPE).pole(V(s * 0.24, 0.1, 0.1), V(s * 0.24, 7.1, -0.4), 0.022, 0.022, 5); for (let i = 0; i < 18; i++) b.wear(oak(b, 1)).pole(V(-0.27, 0.35 + i * 0.38, 0.09 - i * 0.027), V(0.27, 0.35 + i * 0.38, 0.09 - i * 0.027), 0.028, 0.028, 5); });
  const seat = r * 1.42; for (let i = 0, m2 = b.fine ? 150 : 24; i < m2; i++) { const a = rnd() * TAU, d = seat + rnd() * 2.2; b.leaf(V(Math.sin(a) * d, 0.02 + rnd() * 0.05, Math.cos(a) * d), V(rnd() - 0.5, 1.6, rnd() - 0.5).normalize(), (b.fine ? 0.24 : 0.5) * (0.7 + rnd() * 0.6), leafTone(b)); }
}
const leafyTone = (b: TownBuilder, i: number): Tone => { const c = MAPLE[(i * 2 + (i >> 2)) % 5], k = b.fine ? 0.9 : 0.62; return dim(c, k * (0.85 + b.rnd() * 0.3)); };
function pencilRail(b: TownBuilder, x: number, z: number, c: Tone): void { b.wear(paint(c, 0.5)).pole(V(x, -0.04, z), V(x, 0.70, z), 0.045, 0.045, 6); }

/** Gluebell's press: two posts, a screw, and a book that is not going anywhere today. Looks to +z. */
export function bookPress(b: TownBuilder, w: number, d: number): void {
  for (const s of [-1, 1]) b.wear(oak(b, 0.9)).box(s * (w / 2 - 0.15), 1.15, 0, 0.26, 2.3, 0.34).box(s * (w / 2 - 0.15), 0.08, 0, 0.36, 0.16, d);
  b.wear(oak(b, 0.8)).box(0, 0.42, 0, w - 0.3, 0.22, d * 0.9).box(0, 2.28, 0, w, 0.28, 0.42).box(0, 1.32, 0, w - 0.62, 0.16, d * 0.8);
  b.moved(0, 0.53, 0, 0.04, () => lying(b, { t: 0.34, h: 1.25, d: 1.0, c: OXBLOOD, kind: 1, moss: 0 })); b.moved(0.05, 0.88, 0, -0.05, () => lying(b, { t: 0.34, h: 1.15, d: 0.95, c: TEAL, kind: 3, moss: 0 }));
  b.wear(paint([0.36, 0.22, 0.12], 0.6)).lathe(0, 0, Array.from({ length: b.fine ? 27 : 2 }, (_, i) => [0.115 + (b.fine && i % 2 ? 0.03 : 0), 1.40 + (i * 1.35) / (b.fine ? 26 : 1)] as [number, number]), 14); b.wear(oak(b, 1.05)).pole(V(-0.72, 2.78, 0.1), V(0.72, 2.78, -0.1), 0.05, 0.05, 8); ball(b, 0, 2.78, 0, 0.17, 12);
  // the glue
  b.moved(w / 2 + 0.05, 0, d * 0.36, 0, () => { b.wear(WIRE).lathe(0, 0, [[0.19, 0], [0.20, 0.40]], 16).lathe(0, 0, [[0.185, 0.40], [0.18, 0.30], [0.001, 0.29]], 16, { inside: true }); b.wear(paint([0.52, 0.42, 0.26], 0.3)); limb(b, [[0.12, 0.42, 0.10, 0.05], [0.18, 0.30, 0.14, 0.045], [0.21, 0.12, 0.16, 0.05], [0.24, 0.02, 0.22, 0.10]], 8, 2); b.wear(oak(b, 1)).pole(V(-0.02, 0.3, 0), V(-0.16, 0.80, -0.06), 0.02, 0.02, 6); });
  litter(b, -w * 0.7, w * 0.7, d * 0.5, d * 0.9, 0, 8, 0.2);
}

/** A heap of leaves with a flag in it, for the letter. */
export function leafHeap(b: TownBuilder, r: number, k: number): void {
  const c = MAPLE[[0, 2, 3][k % 3]], h = r * 0.82, n = b.fine ? 16 : 8;
  b.wear(paint(dim(c, 0.55), 1)).lathe(0, 0, Array.from({ length: 6 }, (_, i) => { const t = i / 5; return [r * Math.cos(t * 1.5) ** 0.8, h * Math.sin(t * 1.57)] as [number, number]; }), n);
  for (let i = 0, m = b.fine ? 340 : 50; i < m; i++) { const a = b.rnd() * TAU, t = b.rnd(), q = r * Math.cos(t * 1.5) ** 0.8 * (0.95 + b.rnd() * 0.14), g = 0.75 + b.rnd() * 0.6; b.leaf(V(Math.sin(a) * q, h * Math.sin(t * 1.57) + 0.03, Math.cos(a) * q), V(Math.sin(a) * (1 - t) + (b.rnd() - 0.5) * 0.8, 0.4 + t, Math.cos(a) * (1 - t) + (b.rnd() - 0.5) * 0.8).normalize(), (b.fine ? 0.20 : 0.42) * (0.7 + b.rnd() * 0.6), dim(c, g)); }
  b.wear(oak(b, 1)).pole(V(0, h * 0.6, 0), V(0, h + 0.85, 0), 0.025, 0.02, 6); b.wear(paper(1.05)).box(0.24, h + 0.66, 0, 0.46, 0.34, 0.02);
  // the letter: M, every time
  b.wear(paint([0.10, 0.03, 0.02], 0.9)); for (const s of [-1, 1]) b.moved(0.24, h + 0.66, s * 0.016, s < 0 ? Math.PI : 0, () => { for (const e of [-1, 1]) { b.box(e * 0.085, 0, 0, 0.03, 0.20, 0.006); spun(b, e * 0.042, 0.03, 0.002, e * 0.55, () => b.box(0, 0, 0, 0.028, 0.16, 0.006)); } });
}

/** Two books as big as barns, leaning on each other like cards. The way leads through under them along z. */
export function leaningGate(b: TownBuilder, half: number, h: number, long: number): void {
  const t = 1.25, foot = half + 0.75, a = Math.atan2(foot - 0.72, h);
  for (const s of [-1, 1]) b.within(new THREE.Matrix4().makeRotationZ(s * a).setPosition(s * foot, -0.15, 0), () => tome(b, { t, h: Math.hypot(h, foot) * 0.985, d: long, c: s < 0 ? TEAL : OXBLOOD, kind: s < 0 ? 0 : 3, plate: true, moss: 0.20 }));
  // a line with a lamp under the ridge, and one on each side of the way in
  b.wear(ROPE).pole(V(0, h * 0.86, 0), V(0, h * 0.56, 0), 0.025, 0.025, 5); lantern(b, 0, h * 0.56 - 0.24, 0, 0);
  litter(b, -foot - 2.2, -foot + 0.8, -long * 0.5, long * 0.5, 0.0, 40, 0.3); litter(b, foot - 0.8, foot + 2.2, -long * 0.5, long * 0.5, 0.0, 40, 0.3);
}

/** A pencil in the ground with a lantern on a bent paper clip. */
export function pencilLamp(b: TownBuilder): void {
  const c = BINDINGS[Math.floor(b.rnd() * 7)];
  pencil(b, 3.25, 0.115, dim(c, 1.25));
  b.wear(WIRE); limb(b, [[0, 2.05, 0.12, 0.022], [0, 2.52, 0.13, 0.022], [0, 2.68, 0.34, 0.022], [0, 2.60, 0.56, 0.022], [0, 2.42, 0.56, 0.022]], 6, 4); for (const y of [2.12, 2.42]) b.box(0, y, 0.02, 0.27, 0.035, 0.27);
  lantern(b, 0, 2.18, 0.56, 0);
  litter(b, -0.7, 0.7, -0.7, 0.7, 0, 9, 0.2);
}
/** A fence of short pencils with a ribbon through it, `long` metres along x. */
export function pencilFence(b: TownBuilder, long: number): void {
  const n = Math.max(2, Math.round(long / 1.5));
  for (let i = 0; i <= n; i++) b.moved(-long / 2 + (i * long) / n, 0, (b.rnd() - 0.5) * 0.06, b.rnd(), () => pencil(b, 1.05 + b.rnd() * 0.35, 0.075, dim(BINDINGS[Math.floor(b.rnd() * 9)], 1.15)));
  for (const y of [0.42, 0.78]) { const c = y < 0.6 ? NAVY : OXBLOOD, rows: THREE.Vector3[][] = Array.from({ length: n * (b.fine ? 4 : 2) + 1 }, (_, i) => { const t = i / (n * (b.fine ? 4 : 2)), x = -long / 2 + t * long, sag = 0.07 * Math.abs(Math.sin(t * n * Math.PI)), z = 0.09 * Math.cos(t * n * Math.PI + (y < 0.6 ? 0 : Math.PI)); return [V(x, y - 0.06 - sag, z), V(x, y + 0.06 - sag, z)]; }); b.cloth(rows, () => dim(c, 0.8), 0.012, () => 1); }
}

// ------------------------------------------------------------------------------------------------
// Redleaf Row and the glade
// ------------------------------------------------------------------------------------------------

/** Books that somebody put down on the ground, `n` of them: w along x, d along z. */
export function lostBooks(b: TownBuilder, w: number, d: number, n: number): void {
  let y = 0;
  for (let i = 0; i < n; i++) { const t = 0.55 + b.rnd() * 0.35, k = 1 - i * 0.07; b.moved((b.rnd() - 0.5) * 0.2, y - (i ? 0 : 0.08), 0, (b.rnd() - 0.5) * 0.3 + (i % 2 ? Math.PI : 0), () => lying(b, { t, h: w * k, d: d * k, c: BINDINGS[Math.floor(b.rnd() * 9)], kind: i, moss: 0.25 })); y += t - (i ? 0 : 0.08); }
}
/** The ruler across the ink: `d` metres of pear wood with every tenth of a metre marked. */
export function rulerBridge(b: TownBuilder, w: number, d: number): void {
  const wood: Look = { layer: OAK, metres: 2.2, tint: [2.0, 1.45, 0.86], weather: 0.10, rough: 0.6 }, mark = paint([0.045, 0.030, 0.022], 0.9), y = 0.03;
  b.wear(wood).box(0, y - 0.10, 0, w, 0.20, d); b.wear(GOLD).box(-w / 2 + 0.05, y - 0.02, 0, 0.12, 0.075, d); 
  for (const e of [-1, 1]) b.wear(GOLD).box(0, y - 0.06, e * (d / 2 - 0.06), w + 0.02, 0.19, 0.14);
  const n = b.fine ? Math.round(d * 10) : Math.round(d * 2);
  b.wear(mark); for (let i = 1; i < n; i++) { const z = d / 2 - (i * d) / n, big = b.fine ? i % 10 === 0 : i % 2 === 0, mid = b.fine && i % 5 === 0, long = big ? 0.95 : mid ? 0.62 : 0.36; b.box(w / 2 - long / 2 - 0.03, y + 0.003, z, long, 0.008, big ? 0.035 : 0.018, 'yxX'); }
  // the figures lie on it, to be read when walking north
  for (let i = 1; i < d; i++) b.within(new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(w / 2 - 1.35, y, d / 2 - i), () => { if (i > 9) figure(b, 1, -0.20, -0.17, 0.36, 0.0, mark); figure(b, i % 10, i > 9 ? 0.10 : 0, -0.17, 0.36, 0.0, mark); });
  // what carries it: rubbers and corks in the ink
  for (const z of [-0.22 * d, 0.02 * d, 0.24 * d]) for (const s of [-1, 1]) b.wear(paint(s > 0 ? [0.40, 0.09, 0.07] : [0.42, 0.29, 0.17], 0.95)).box(s * w * 0.32, -0.55, z, 0.8, 0.85, 1.1);
}
/** A quill stuck in the ground: a shaft that bends, and a vane that the wind moves a little. `h` high. */
export function quill(b: TownBuilder, h: number, kind: number): void {
  const lean = 0.13 * h, shaft = (t: number): THREE.Vector3 => V(lean * t * t * 1.4 - lean * 0.5 * t, h * t, 0.03 * h * Math.sin(t * 2.4)), n = b.fine ? 46 : 14, m = b.fine ? 5 : 2;
  // the nib in the ground, ink on it
  b.wear(paint([0.52, 0.42, 0.26], 0.5)); limb(b, [0, 0.12, 0.3, 0.55, 0.8, 1].map((t) => { const p = shaft(t); return [p.x, p.y - 0.15, p.z, 0.017 * h * (1 - t * 0.86)] as const; }), 8, 4);
  b.wear(INKY).lathe(0, 0, [[0.030 * h, -0.1], [0.021 * h, 0.05 * h], [0.018 * h, 0.075 * h]], 10);
  const base: Tone[] = [[0.50, 0.46, 0.38], [0.30, 0.13, 0.045], [0.07, 0.13, 0.24], [0.44, 0.36, 0.22]], dark: Tone[] = [[0.16, 0.13, 0.11], [0.07, 0.035, 0.018], [0.42, 0.42, 0.40], [0.22, 0.075, 0.03]], c = base[kind % 4], e = dark[kind % 4];
  for (const s of [-1, 1]) {
    const wide = (t: number): number => h * (s > 0 ? 0.155 : 0.105) * Math.min(1, (t - 0.20) * 9) * Math.max(0, 1 - ((t - 0.2) / 0.83) ** 3.2) ** 0.5;
    const notch = (i: number): number => (b.fine && ((i * 7 + kind * 3 + (s > 0 ? 0 : 5)) % 17 === 0) ? 0.5 : 1);
    const rows = Array.from({ length: n + 1 }, (_, i) => { const t = 0.20 + (0.82 * i) / n, p = shaft(Math.min(1.0, t)); return Array.from({ length: m + 1 }, (_v, j) => { const u = j / m, w = wide(t) * u * (j === m ? notch(i) : 1); return p.clone().add(V(s * w, w * 0.62 - 0.15, 0.10 * w * (1 - u) * 2 + 0.05 * Math.sin(u * 3) * w)); }); });
    b.cloth(s > 0 ? rows : [...rows].reverse(), (i, j) => { const q = s > 0 ? i : n - 1 - i, bar = Math.sin(q * (b.fine ? 0.62 : 1.9) + j * 0.5) > (kind % 4 === 1 ? -0.1 : 0.45), k = 0.9 + 0.14 * Math.sin(q * 2.7); return dim(bar ? e : c, k * (b.fine ? 0.85 : 1)); }, 0.02, (_i, j) => j / m);
  }
  litter(b, -0.8, 0.8, -0.8, 0.8, 0, 8, 0.22);
}
/** The bottle the ink came from, on its side, its mouth to +x. */
export function inkBottle(b: TownBuilder, r: number): void {
  const glass: Look = { layer: PLAIN, tint: [0.040, 0.075, 0.110], rough: 0.05, weather: 0 };
  b.within(new THREE.Matrix4().makeRotationZ(-Math.PI / 2 - 0.05).setPosition(0, r * 0.94 - 0.35, 0), () => {
    b.wear(glass).lathe(0, 0, [[0.001, -r * 1.0], [r * 0.90, -r * 1.0], [r * 1.0, -r * 0.90], [r * 1.02, r * 0.35], [r * 0.94, r * 0.62], [r * 0.50, r * 0.86], [r * 0.40, r * 0.98], [r * 0.40, r * 1.18], [r * 0.50, r * 1.20], [r * 0.52, r * 1.34], [r * 0.44, r * 1.36]], 44);
    b.wear(paint([0.008, 0.009, 0.030], 0.2)).lathe(0, 0, [[r * 0.44, r * 1.36], [r * 0.34, r * 1.1], [0.001, r * 1.0]], 24, { inside: true });
    // its label
    for (const [q, look] of [[1.032, paper(0.95)], [1.040, paint(OXBLOOD, 0.7)]] as const) b.wear(look).lathe(0, 0, q < 1.035 ? [[r * q, -r * 0.62], [r * q, r * 0.18]] : [[r * q, -r * 0.55], [r * q, -r * 0.50]], 40, { from: 1.2, to: 3.6 });
  });
  b.wear(INKY); limb(b, [[r * 1.02, r * 0.62, 0, r * 0.22], [r * 1.42, r * 0.34, 0.05, r * 0.24], [r * 1.62, -0.05, 0.1, r * 0.30], [r * 1.9, -0.30, 0.1, r * 0.34]], 14, 4, 1);
  // the cork
  b.moved(r * 0.7, 0, r * 1.55, 0.7, () => { b.wear(paint([0.42, 0.28, 0.15], 0.95)); b.within(new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0.6, r * 0.33, 0), () => b.lathe(0, 0, [[0.001, 0], [r * 0.34, 0], [r * 0.40, 1.5], [0.001, 1.5]], 22)); });
  litter(b, -r, r, r * 0.9, r * 1.5, 0, 24, 0.26);
}
/** Blot's desk with four generations of letters round it. Looks to +x (the writer sits there). */
export function writingDesk(b: TownBuilder, w: number, d: number): void {
  table(b, w, d, 0.98); b.wear(leather([0.05, 0.12, 0.08])).box(0, 1.0, 0, w * 0.6, 0.02, d * 0.7);
  b.moved(-w * 0.12, 1.01, 0, 0.12, () => pile(b, 0.55, 0.42, 0.06)); b.moved(w * 0.34, 1.0, -0.2, 0, () => pile(b, 0.5, 0.4, 0.42)); b.moved(-w * 0.38, 0.99, 0.3, 0.2, () => candle(b, 0.42, 0.06));
  b.wear(INKY).lathe(w * 0.18, 0.38, [[0.13, 1.0], [0.14, 1.12], [0.06, 1.18], [0.07, 1.22]], 14); b.wear(FLAMEY).lathe(-w * 0.38, 0.3, [[0.001, 1.40], [0.035, 1.46], [0.001, 1.58]], 8); b.lights.push(b.world(V(-w * 0.38, 1.6, 0.3)));
  for (const [x, z, h, t] of [[-w * 0.8, 0.2, 1.15, 0.2], [-w * 0.82, -0.7, 0.72, -0.3], [w * 0.84, 0.3, 0.9, 0.1], [w * 0.55, -1.2, 0.5, 0.6], [-w * 0.2, -1.25, 1.4, -0.1]] as const) b.moved(x, 0, z, t, () => { pile(b, 0.62, 0.48, h); if (h > 0.8) for (const e of [0.2, 0.7]) b.wear(paint(OXBLOOD, 0.8)).box(0, h * e, 0, 0.66, 0.03, 0.52); });
}
const FLAMEY: Look = { layer: FLAME, tint: [1.0, 0.62, 0.24], weather: 0 };
/** Linnea's press: a leaf as big as a door between two volumes, and a line with the ones that are done. */
export function leafPress(b: TownBuilder, w: number, d: number): void {
  b.moved(0, -0.05, 0, 0, () => lying(b, { t: 0.72, h: w, d, c: [0.030, 0.115, 0.060], kind: 1, moss: 0.05 }));
  maple(b, 0, 0.74, d * 0.30, 1.9, MAPLE[1], 0.1);
  b.moved(0.1, 0.78, -0.1, 0.07, () => lying(b, { t: 0.66, h: w * 0.94, d: d * 0.94, c: OCHRE, kind: 4, moss: 0.02 }));
  b.moved(-0.5, 1.44, 0.1, 0.4, () => lying(b, { t: 0.3, h: 1.4, d: 1.05, c: OXBLOOD, kind: 2, moss: 0 }));
  for (const x of [-2.6, 2.6]) b.moved(x, 0, 2.7, 0, () => pencil(b, 2.35, 0.08, dim(OCHRE, 1.1))); b.wear(ROPE).pole(V(-2.6, 2.05, 2.7), V(2.6, 2.0, 2.7), 0.012, 0.012, 4);
  for (let i = 0; i < 6; i++) { const x = -2.1 + i * 0.84; b.wear(WIRE).box(x, 2.0, 2.7, 0.03, 0.12, 0.05); b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.06).setPosition(x, 1.62, 2.72), () => maple(b, 0, 0, 0, 0.62, MAPLE[(i * 2 + 1) % 5], Math.PI)); }
}
/** One maple leaf lying flat at y, `s` metres long, its tip to +z before it is turned by `a`. */
export function maple(b: TownBuilder, x: number, y: number, z: number, s: number, c: Tone, a = 0): void {
  const half: [number, number][] = [[0, 0.52], [0.09, 0.32], [0.20, 0.36], [0.17, 0.18], [0.38, 0.26], [0.36, 0.14], [0.52, 0.10], [0.36, -0.04], [0.38, -0.14], [0.18, -0.13], [0.20, -0.24], [0.04, -0.20]], line = [...half, ...half.slice(1).reverse().map(([p, q]) => [-p, q] as [number, number])];
  const at = ([p, q]: [number, number], up = 0): THREE.Vector3 => { const u = p * s, v = q * s; return V(x + u * Math.cos(a) + v * Math.sin(a), y + up * s, z - u * Math.sin(a) + v * Math.cos(a)); }, mid = at([0, -0.02], 0.03), up = V(0, 1, 0), dn = V(0, -1, 0);
  for (let i = 0; i < line.length; i++) { const p = at(line[i]), q = at(line[(i + 1) % line.length]), g = 0.86 + 0.24 * ((i * 5) % 3) / 2; b.wear(paint(dim(c, g), 0.8)); for (const v of [mid, q, p]) b.vertex(v, up, v.x, v.z); for (const v of [mid, p, q]) b.vertex(v, dn, v.x, v.z); }
  b.wear(paint(dim(c, 0.45), 0.8)); for (const t of [[0, 0.48], [0.34, 0.22], [-0.34, 0.22], [0.46, 0.09], [-0.46, 0.09], [0, -0.46]] as [number, number][]) b.pole(at([0, -0.05], 0.032), at(t, 0.012), 0.010 * s, 0.004 * s, 4, false);
}

// ------------------------------------------------------------------------------------------------
// The Open Page
// ------------------------------------------------------------------------------------------------

/** Cover and pages of the open book, from the ground up to its two leaves (which are drawn in sheets.ts). `drop` = how thick it is. */
export function openBook(b: TownBuilder, w: number, d: number, drop: number): void {
  const c = OXBLOOD, y0 = -drop - 0.12;
  b.wear(leather(c, 1, 0.15)).box(0, y0 + 0.11, 0, w + 2.6, 0.22, d + 1.8); b.wear(GOLD); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * (w / 2 + 0.9), y0 + 0.12, sz * (d / 2 + 0.5), 1.1, 0.27, 1.1);
  const n = b.fine ? 13 : 4, lay = (drop - 0.17) / n; // the written sheet lies on top and dips 4 cm into the fold
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const k = 0.82 + b.rnd() * 0.28, low = b.rnd() * 0.12 + (n - i) * 0.02; b.wear(paper(k, 0.04)).box(s * (w / 4 + 0.05), y0 + 0.22 + (i + 0.5) * lay, 0, w / 2 - low, lay * (b.fine ? 0.94 : 1), d - low * 0.6); }
  litter(b, -w / 2 - 1.1, -w / 2 - 0.1, -d / 2, d / 2, y0 + 0.22, 60, 0.32); litter(b, w / 2 + 0.1, w / 2 + 1.1, -d / 2, d / 2, y0 + 0.22, 60, 0.32); litter(b, -w / 2, w / 2, d / 2 + 0.05, d / 2 + 0.8, y0 + 0.22, 60, 0.32);
}
export function bigCandle(b: TownBuilder, h: number): void {
  candle(b, h, 0.72); b.wear(FLAMEY).lathe(0.02, 0, [[0.001, h + 0.08], [0.11, h + 0.24], [0.13, h + 0.36], [0.06, h + 0.62], [0.001, h + 0.86]], 12); b.lights.push(b.world(V(0, h + 0.5, 0)));
}
/** A cushion or an arm of the big chair: a box with round edges. */
function pad(b: TownBuilder, x: number, y: number, z: number, w: number, h: number, d: number, look: Look, soft = 0.30): void {
  const n = b.fine ? 24 : 12, m = b.fine ? 12 : 6, rows: THREE.Vector3[][] = [], pow = (v: number, e: number): number => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i <= n; i++) { const a = ((i % n) / n) * TAU; rows.push(Array.from({ length: m + 1 }, (_, j) => { const e = (j / m - 0.5) * Math.PI, q = Math.max(0, Math.cos(e)) ** soft; return V(x + (w / 2) * pow(Math.sin(a), soft) * q, y + (h / 2) * pow(Math.sin(e), soft), z + (d / 2) * pow(Math.cos(a), soft) * q); })); }
  b.wear(look); b.skin(rows, w * 0.1, h * 0.08);
}
/** The chair of somebody very big, who only got up for a moment. It looks to +z; `w` wide, `h` high. */
export function bigChair(b: TownBuilder, w: number, h: number): void {
  const cloth: Tone = [0.030, 0.105, 0.075], soft = (k = 1): Look => leather(cloth, k * 1.15, 0.22), y = -0.9;
  for (const sx of [-1, 1]) for (const z of [-7.4, 8.2]) b.wear({ layer: OAK, metres: 3, tint: [0.62, 0.42, 0.30], weather: 0.2 }).lathe(sx * w * 0.38, z, [[1.1, y - 0.4], [1.25, y + 0.4], [0.8, y + 1.1], [1.35, y + 2.6]], 18);
  pad(b, 0, y + 4.6, 0.2, w * 0.86, 4.6, 19, soft(0.85), 0.22); pad(b, 0, y + 7.9, 1.8, w * 0.56, 3.0, 16.6, soft(1.15), 0.34);
  pad(b, 0, y + 15.4, -7.2, w * 0.80, 19.5, 5.4, soft(1), 0.30); pad(b, 0, y + 15.6, -4.7, w * 0.54, 14.8, 2.6, soft(1.12), 0.36);
  for (const s of [-1, 1]) { pad(b, s * w * 0.36, y + 7.8, 0.6, w * 0.17, 8.2, 18.6, soft(0.95), 0.32); pad(b, s * w * 0.385, y + 17.4, -4.6, w * 0.10, 12.6, 6.8, soft(0.92), 0.40); b.wear(GOLD); facing(b, s * w * 0.36, y + 10.2, 9.95, () => b.lathe(0, 0, [[0.8, 0], [0.7, 0.2], [0.001, 0.3]], 16)); }
  // buttons in the back
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - (i % 2); j++) { const x = (j - (2 - (i % 2)) / 2) * 4.0, yy = y + 12.4 + i * 3.4; b.wear(soft(0.6)); ball(b, x, yy, -3.36, 0.42, 10); }
  // a blanket over one arm, its fringe in the leaves
  const n = b.fine ? 26 : 10, m = b.fine ? 14 : 7, cl = (i: number, j: number): Tone => { const a = (i >> 1) % 4, q = (j >> 1) % 3; return a === 0 ? [0.42, 0.30, 0.14] : q === 1 ? [0.30, 0.050, 0.030] : [0.34, 0.095, 0.035]; };
  const over = (t: number, u: number): THREE.Vector3 => { const x0 = w * 0.36, z = 1.0 + (u - 0.5) * 9.6, fold = 0.18 * Math.sin(u * 19 + t * 3); if (t < 0.38) { const q = t / 0.38; return V(x0 + w * 0.088 + 0.5 + fold, y + 1.4 + q * 9.6 + 0.6 * Math.sin(u * 4), z); } if (t < 0.62) { const q = (t - 0.38) / 0.24, a = Math.PI * q; return V(x0 + Math.cos(a) * (w * 0.088 + 0.5), y + 11.0 + Math.sin(a) * 1.4 + fold * 0.3, z); } const q = (t - 0.62) / 0.38; return V(x0 - w * 0.088 - 0.5 - q * 1.4, y + 11.0 - q * 3.2, z + fold); };
  b.cloth(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => over(i / n, j / m))), cl, 0.02, (i) => (i < n * 0.3 ? 1 : 0));
  litter(b, -w * 0.25, w * 0.25, -2, 9, y + 9.35, 110, 0.7); litter(b, -w * 0.46, -w * 0.28, -6, 9, y + 11.9, 60, 0.6);
  // a book on the seat, left open
  b.moved(-3.2, y + 9.4, 3.0, 0.5, () => { b.wear(leather(NAVY)).box(0, 0.15, 0, 7.4, 0.3, 5.0); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.wear(paper(0.9 + b.rnd() * 0.15)).box(s * 1.75, 0.36 + i * 0.13, 0, 3.4 - i * 0.05, 0.12, 4.7 - i * 0.05); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) b.within(new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(s * 1.75 - 1.35, 0.95, -1.7 + i * 0.55), () => words(b, 0, 0, 2.7, 0.26, 0.0)); });
}
/** The lamp they left on: a stem with a bend, a green shade, light under it. */
export function readingLamp(b: TownBuilder, h: number): void {
  const y = -0.9; b.wear(GOLD).lathe(0, 0, [[3.4, y - 0.1], [3.4, y + 0.5], [2.6, y + 0.9], [0.7, y + 1.5], [0.42, y + 2.4]], 34);
  b.wear(GOLD); limb(b, [[0, y + 2, 0, 0.36], [0, y + h * 0.55, 0, 0.34], [-1.2, y + h * 0.90, 1.0, 0.32], [-5.2, y + h * 0.985, 4.2, 0.30], [-8.0, y + h * 0.90, 6.4, 0.30]], 12, 6);
  b.moved(-8.2, y + h * 0.90, 6.6, 0, () => { b.wear(paint([0.020, 0.150, 0.085], 0.25)).lathe(0, 0, [[4.6, -4.2], [4.3, -2.9], [3.0, -1.1], [1.2, -0.2], [0.5, 0.2]], 36); b.wear({ layer: PLAIN, tint: [0.62, 0.56, 0.42], rough: 0.6, weather: 0 }).lathe(0, 0, [[0.5, 0.1], [1.2, -0.35], [2.9, -1.25], [4.2, -3.0], [4.5, -4.2]].reverse() as [number, number][], 36, { inside: true }); b.wear(FLAMEY); ball(b, 0, -2.4, 0, 1.0, 16); b.wear(GOLD).lathe(0, 0, [[4.62, -4.3], [4.66, -4.1]], 36); });
}
/** A mug of tea, long cold, with a leaf in it. */
export function teaMug(b: TownBuilder, r: number, h: number): void {
  const y = -0.95, glaze: Look = paint([0.46, 0.40, 0.30], 0.28), blue: Look = paint([0.045, 0.110, 0.21], 0.3);
  b.wear(glaze).lathe(0, 0, [[r * 0.86, y - 0.2], [r * 0.96, y + 0.3], [r, y + h * 0.6], [r * 1.02, y + h], [r * 0.95, y + h + 0.05]], 40).lathe(0, 0, [[r * 0.95, y + h + 0.05], [r * 0.92, y + h * 0.5]], 40, { inside: true }); b.wear(blue).lathe(0, 0, [[r * 1.012, y + h * 0.70], [r * 1.022, y + h * 0.84]], 40);
  b.wear(paint([0.10, 0.032, 0.010], 0.06)).lathe(0, 0, [[r * 0.94, y + h * 0.86], [0.001, y + h * 0.86]], 32); maple(b, 0.6, y + h * 0.87, 0.4, 2.6, MAPLE[1], 0.7);
  b.wear(glaze); limb(b, [[r * 0.96, y + h * 0.82, 0, 0.42], [r * 1.5, y + h * 0.80, 0, 0.42], [r * 1.72, y + h * 0.52, 0, 0.40], [r * 1.46, y + h * 0.26, 0, 0.40], [r * 0.94, y + h * 0.22, 0, 0.44]], 12, 5);
  b.moved(0, y + h * 0.40, r * 1.0, 0, () => owlFace(b, 0, 0, 0.02, 1.5, blue)); litter(b, -r * 1.6, r * 1.6, r * 0.9, r * 1.8, y, 50, 0.4);
}
/** Glasses, put down carefully. Lying along x, `s` = width of one lens. */
export function spectacles(b: TownBuilder, s: number): void {
  const ring = (cx: number): void => { b.wear(GOLD); limb(b, Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return [cx + Math.cos(a) * s * 0.5, s * 0.46 + Math.sin(a) * s * 0.44, 0, 0.055 * s] as const; }), 8, 2); b.wear({ layer: GLASS, tint: [0.02, 0.02, 0.02], weather: 0 }); cutout(b, oval(cx, s * 0.46, s * 0.47, s * 0.42, b.fine ? 26 : 12), cx, s * 0.46, -0.01, 0.01, { layer: PLAIN, tint: [0.10, 0.14, 0.17], rough: 0.04, weather: 0 }, true); };
  ring(-s * 0.62); ring(s * 0.62); b.wear(GOLD); limb(b, [[-s * 0.13, s * 0.5, 0, 0.045 * s], [0, s * 0.62, 0, 0.045 * s], [s * 0.13, s * 0.5, 0, 0.045 * s]], 8, 3);
  for (const e of [-1, 1]) limb(b, [[e * s * 1.12, s * 0.56, 0, 0.04 * s], [e * s * 1.14, s * 0.50, -s * 0.9, 0.035 * s], [e * s * 1.10, s * 0.34, -s * 1.7, 0.035 * s], [e * s * 1.06, 0.02 * s, -s * 2.1, 0.05 * s]], 8, 3);
}

// ------------------------------------------------------------------------------------------------
// Far off
// ------------------------------------------------------------------------------------------------

/** A bookcase as high as a hill, seen from afar between the trees: `w` wide, `h` high, `rows` shelves, looking to +z. */
export function farCase(b: TownBuilder, w: number, h: number, rows: number): void {
  const wood: Look = { layer: OAK, metres: 6, tint: [0.60, 0.40, 0.27], weather: 0.35 }, d = 7, t = 1.6, gap = (h - t) / rows;
  b.wear(wood); for (const s of [-1, 1]) b.box(s * (w / 2 - t / 2), h / 2, 0, t, h, d); b.wear({ ...wood, tint: [0.22, 0.14, 0.09] }).box(0, h / 2, -d / 2 + 0.3, w, h, 0.6); for (let i = 0; i <= rows; i++) b.wear(wood).box(0, t / 2 + i * gap, 0, w, t, d + (i === rows ? 1.4 : 0)); b.wear(wood).box(0, h + 0.6, 0.2, w + 2.4, 1.2, d + 1.8);
  for (let i = 0; i < rows; i++) for (let x = -w / 2 + t; x < w / 2 - t - 0.8;) {
    const wide = 1.0 + b.rnd() * 1.7, high = (gap - t) * (0.62 + b.rnd() * 0.33), y = t + i * gap, c = BINDINGS[Math.floor(b.rnd() * 9)], k = 0.75 + b.rnd() * 0.5;
    if (b.rnd() < 0.09) { x += wide * 1.5; continue; }
    if (x + wide > w / 2 - t) break;
    const lean = b.rnd() < 0.07 ? 0.12 : 0; spun(b, x + wide / 2, y, 0.6, lean, () => { b.wear(leather(c, k, 0.25)).box(0, high / 2, 0, wide - 0.08, high, d * 0.72); if (b.rnd() < 0.7) b.wear(GOLD).box(0, high * 0.78, d * 0.36 + 0.02, wide - 0.1, high * 0.03, 0.05).box(0, high * 0.22, d * 0.36 + 0.02, wide - 0.1, high * 0.03, 0.05).box(0, high * 0.62, d * 0.36 + 0.02, wide * 0.6, high * 0.10, 0.05); }); x += wide;
  }
  // leaves and ivy that found a place on it
  for (let i = 0; i < 26; i++) { const s = Math.floor(b.rnd() * (rows + 1)), x = (b.rnd() - 0.5) * w; leafBall(b, V(x, t + s * gap + 0.4, d * 0.45), 1.2 + b.rnd() * 2.0, 0.55, -1, dim(MAPLE[i % 5], b.fine ? 0.9 : 0.6)); }
}
/** A tower of books nobody dared to touch, far off in the woods. */
export function farPile(b: TownBuilder, h: number): void {
  let y = -0.6; const n = Math.max(3, Math.round(h / 2.4));
  for (let i = 0; i < n; i++) { const t = (h / n) * (0.7 + b.rnd() * 0.6), w = 11 - i * 0.55 + b.rnd() * 2, d = 8 - i * 0.35 + b.rnd() * 1.4; b.moved((b.rnd() - 0.5) * 1.3, y, (b.rnd() - 0.5) * 1.3, b.rnd() * 6.28, () => lying(b, { t, h: w, d, c: BINDINGS[Math.floor(b.rnd() * 9)], kind: i % 5, moss: 0.3 })); y += t; }
}
export { IRON, star, polar, CREAM };

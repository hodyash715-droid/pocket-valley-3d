import * as THREE from 'three';
import { V, type TownBuilder } from '../town/craft';
import { PLAIN } from '../town/surfaces';
import { ball, bark, board, BRASS, cushion, cutout, DARK, dim, disc, GREENS, hide, honey, hoop, IRON, limb, moss, nutWindow, oaken, oakLeaf, onWall, oval, own, paint, polar, ROPE, TAU, toadstool, turned, wavy, type Tone } from './villageKit';
import { lampOn, lightNut, nut, porch, slice, type NutKind } from './villageBits';

/** What stands about in Acornwick: the two ends of the little door, the Great Map, heaps, holes, benches, lanterns. */

const FLAGS: readonly Tone[] = [[0.60, 0.045, 0.035], [0.62, 0.38, 0.05], [0.06, 0.24, 0.42], [0.10, 0.32, 0.10], [0.58, 0.20, 0.36], [0.66, 0.60, 0.48]];
const three = (b: TownBuilder, p: THREE.Vector3, q: THREE.Vector3, s: THREE.Vector3, n: THREE.Vector3): void => { for (const v of [p, q, s]) b.vertex(v, n, v.x, v.z); };
/** A flat piece of colour lying on something, a line of [x, z] round (cx, cz). */
function patch(b: TownBuilder, line: readonly (readonly [number, number])[], cx: number, cz: number, y: number, c: Tone, rough = 0.8): void {
  b.wear(paint(c, rough)); const up = V(0, 1, 0), n = line.length; for (let i = 0; i < n; i++) { const [ax, az] = line[i], [ex, ez] = line[(i + 1) % n], turn = (ax - cx) * (ez - cz) - (az - cz) * (ex - cx); if (turn < 0) three(b, V(cx, y, cz), V(ax, y, az), V(ex, y, ez), up); else three(b, V(cx, y, cz), V(ex, y, ez), V(ax, y, az), up); }
}
/** A broad line drawn on something flat. */
function stroke(b: TownBuilder, line: readonly (readonly [number, number])[], y: number, w: number): void {
  for (let i = 0; i + 1 < line.length; i++) { const p = V(line[i][0], y, line[i][1]), q = V(line[i + 1][0], y, line[i + 1][1]), d = q.clone().sub(p).normalize(), s = V(-d.z, 0, d.x).multiplyScalar(w / 2); b.quad(p.clone().add(s), q.clone().addScaledVector(d, w * 0.3).add(s), q.clone().addScaledVector(d, w * 0.3).sub(s), p.clone().sub(s)); }
}
/** A shelf of fungus on bark that looks to +z, `q` deep. */
function bracket(b: TownBuilder, q: number): void {
  { const x = 0, y = 0, m = b.fine ? 12 : 6; for (const [r0, y0, r1, y1, c] of [[q, 0, q * 0.86, q * 0.13, [0.62, 0.46, 0.24]], [q * 0.86, q * 0.13, q * 0.5, q * 0.20, [0.46, 0.26, 0.10]], [q * 0.5, q * 0.20, 0.001, q * 0.22, [0.30, 0.15, 0.06]], [0.001, -q * 0.10, q, 0, [0.60, 0.52, 0.38]]] as const) b.wear(paint(c as unknown as Tone, 0.7)).lathe(x, -0.05, [[r0, y + y0], [r1, y + y1]], m, { from: -1.57, to: 1.57 }); }
}

// ------------------------------------------------------------------------------------------------
// Both ends of the little door
// ------------------------------------------------------------------------------------------------

/** The stump in Willowbrook. Everybody walks past it. */
export function doorStump(b: TownBuilder, r: number): void {
  const n = b.fine ? 96 : 22, m = b.fine ? 15 : 6, R = r * 0.90, top = (a: number): number => 1.80 + 0.16 * wavy(a, 2, 1.2) + (b.fine ? 0.07 * wavy(a, 9, 3) : 0) - 0.10 * Math.cos(a), front = (a: number): number => Math.max(0, Math.cos(a)) ** 3;
  const rad = (a: number, y: number): number => { const e = Math.exp(-Math.max(0, y) * 3.0), lobe = 0.5 + 0.5 * Math.sin(a * 5 + 0.9 + 0.5 * Math.sin(a * 2)); return R * (1 + 0.52 * e * lobe * (1 - 0.9 * front(a)) + 0.05 * wavy(a, 3, 2) + (b.fine ? 0.030 * Math.abs(Math.sin(a * 15 + 1.6 * Math.sin(y * 1.7 + a * 3))) : 0)); };
  turned(b, n, m, (a, t) => { const y = -0.12 + (top(a) + 0.12) * t; return polar(a, rad(a, y) * (1 - 0.03 * t), y); }, bark(b, b.fine ? 0.92 : 1.0, 0.46), (a, t) => { const k = (b.fine ? 0.62 + 0.62 * Math.abs(Math.sin(a * 15 + 1.6 * Math.sin(t * 3.2 + a * 3))) : 0.9 + 0.1 * Math.sin(a * 7)) * (0.72 + 0.28 * Math.min(1, t * 4)), g = Math.min(1, Math.max(0, wavy(a, 4, 2) * 0.8 + 1.5 * Math.max(0, t - 0.62) + 1.6 * Math.max(0, 0.30 - t) - 0.25 - 0.5 * front(a))); return [k * (1 - 0.42 * g), k * (1 + 0.16 * g), k * (1 - 0.40 * g)]; });
  // bark, sapwood, rings, and the hollow in the middle that one cannot see the bottom of
  const at = (a: number, k: number): THREE.Vector3 => polar(a, rad(a, 1.8) * k * 0.97, top(a) - 0.05 * (1 - k) - (k < 0.95 ? 0.06 : 0)), k0 = b.fine ? 22 : 7;
  turned(b, b.fine ? 60 : 22, k0, (a, t) => at(a, 1 - 0.60 * t), oaken(b, [0.40, 0.265, 0.13], 1, 0.34, 0.9, 1.1), (_a, t) => { const j = Math.round(t * k0); return j < 2 ? 0.42 : (0.80 + 0.32 * (j % 2)) * (1 - 0.35 * t); }, true);
  turned(b, b.fine ? 40 : 16, 4, (a, t) => { const p = at(a, 0.40); return polar(a, Math.hypot(p.x, p.z) * (1 - 0.25 * t), p.y - 0.9 * t); }, paint([0.17, 0.095, 0.042], 0.95), (_a, t) => 1 - 0.93 * t); b.wear(DARK).lathe(0, 0, [[R * 0.42, 1.02], [0.001, 1.01]], 16);
  // the door, and who lives behind it has left a light on
  porch(b, 0.46, r * 1.06, 0.42, [0.30, 0.085, 0.035], false); lampOn(b, 0.60, 0.98, r * 0.98, 0.095);
  const wall = (a: number) => (y: number): number => rad(a, y); onWall(b, wall(0.78), 0.78, 1.18, () => nutWindow(b, 0.165, bark(b, 1.9, 0.04), { curtain: [[0.55, 0.12, 0.05], [0.62, 0.55, 0.42]], lit: 1.05 }), 0.03, true); onWall(b, wall(-0.66), -0.66, 1.42, () => nutWindow(b, 0.125, bark(b, 1.9, 0.04), { lit: 0.95 }), 0.03, true);
  // steps for small feet, a scraper, a watering can that is a hazelnut
  for (const [x, z, s] of [[0.06, r * 1.06 + 0.66, 0.20], [-0.10, r * 1.06 + 0.98, 0.17], [0.05, r * 1.06 + 1.27, 0.14]] as const) b.wear({ layer: PLAIN, tint: [0.30, 0.28, 0.24], rough: 0.9, weather: 0.4 }).lathe(x, z, [[s * 1.05, -0.02], [s, 0.035], [s * 0.7, 0.05], [0.001, 0.052]], 10);
  // fungus, moss, ferns of the wood, and a shoot that has not given up
  for (const [a, y, s] of [[1.62, 0.74, 0.27], [1.50, 0.92, 0.23], [1.66, 1.06, 0.19], [-1.42, 0.52, 0.24], [-1.26, 0.68, 0.19], [-1.48, 0.82, 0.15]] as const) onWall(b, wall(a), a, y, () => bracket(b, s), -0.02, true);
  for (const [a, q, s, red] of [[0.62, 1.32, 0.30, 1], [0.76, 1.46, 0.19, 1], [0.50, 1.48, 0.14, 1], [-0.72, 1.36, 0.22, 0], [-0.86, 1.28, 0.30, 0], [-0.62, 1.52, 0.15, 0], [2.4, 1.40, 0.26, 1]] as const) { const p = polar(a, q * r * 0.98, 0); b.moved(p.x, 0, p.z, a, () => toadstool(b, s, red ? [0.50, 0.065, 0.035] : [0.50, 0.28, 0.11], red === 1)); }
  const rr = b.rnd; moss(b, 1200, () => { const a = rr() * TAU, k = 0.42 + 0.56 * Math.sqrt(rr()); if (rr() < 0.5) return [at(a, k), V(0, 1, 0)]; const lo = rr() < 0.6, y = lo ? 0.5 * rr() ** 1.6 : 1.78 - 0.5 * rr() ** 2; const aa = Math.abs(Math.sin(a / 2)) < 0.3 ? a + Math.PI : a; return [polar(aa, rad(aa, y) * 0.99, y), V(Math.sin(aa) * 0.8, 0.6, Math.cos(aa) * 0.8).normalize()]; }, 0.72);
  for (const [a, k, s] of [[2.6, 0.80, 0.24], [-2.0, 0.84, 0.20], [1.5, 0.86, 0.16], [-0.9, 0.88, 0.15], [0.45, 0.90, 0.13], [3.0, 0.92, 0.14]] as const) { const p = at(a, k); b.moved(p.x, p.y - 0.02, p.z, a, () => cushion(b, s, 0.42)); }
  { const p = at(-2.7, 0.72); b.wear(paint([0.16, 0.13, 0.05], 0.8)); limb(b, [[p.x, p.y - 0.05, p.z, 0.030], [p.x + 0.05, p.y + 0.25, p.z, 0.022], [p.x + 0.02, p.y + 0.55, p.z + 0.05, 0.014], [p.x + 0.10, p.y + 0.78, p.z + 0.04, 0.007]], 6, 3); for (let i = 0; i < 9; i++) { const t = 0.35 + 0.65 * (i / 8), a = i * 2.4, d = V(Math.sin(a), 0.35, Math.cos(a)).normalize(), nn = V(-Math.sin(a) * 0.35, 1, -Math.cos(a) * 0.35).normalize(); oakLeaf(b, V(p.x + 0.05 + 0.05 * t, p.y + 0.78 * t, p.z + 0.04 * t), d, nn, 0.30 - 0.10 * t, dim(GREENS[1 + (i % 3)], 1.1), 0.01); } }
}

/** The end of a hollow root with the other side of the same door in it. The root goes back into the bank along -z. */
export function doorHome(b: TownBuilder): void {
  const n = b.fine ? 64 : 18, m = b.fine ? 14 : 5, R = 1.62, L = 6.2, cy = 1.18, mid = (t: number): THREE.Vector3 => V(0.35 * Math.sin(t * 2.2), cy + 0.55 * t * t + 0.12 * Math.sin(t * 5), 0.95 - L * t);
  const at = (a: number, t: number): THREE.Vector3 => { const rag = t === 0 ? 0.16 * wavy(a, 4, 2) : 0, w = R * (1 + 0.22 * t + 0.05 * wavy(a, 3, 1)) * (1 + (b.fine ? 0.035 * Math.abs(Math.sin(a * 11 + 2 * Math.sin(t * 4))) : 0)), c = mid(t); return V(c.x + Math.sin(a) * w * 1.10, Math.max(-0.3, c.y + Math.cos(a) * w), c.z + rag); };
  hide(b, Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => at(((i % n) / n) * TAU, j / m))), bark(b, 1.45, 0.25), (i, j) => { const a = ((i % n) / n) * TAU, k = 0.68 + 0.50 * Math.abs(Math.sin(a * 11 + 2 * Math.sin((j / m) * 4))), g = Math.min(1, Math.max(0, Math.cos(a) * 1.5 - 0.55 + 0.45 * wavy(a, 3, j))); return [k * (1.08 - 0.62 * g), k * (1 + 0.12 * g), k * (0.94 - 0.50 * g)]; });
  // the broken edge, pale wood, and a wall of boards a little way in
  const rim = (a: number, k: number, z: number): THREE.Vector3 => { const p = at(a, 0); return V(p.x * k, Math.max(-0.05, cy + (p.y - cy) * k), p.z + z); };
  for (const [k0, z0, k1, z1, c, s] of [[1, 0, 0.93, 0.03, [0.26, 0.14, 0.055], 1], [0.93, 0.03, 0.84, 0.0, [0.58, 0.36, 0.14], 1], [0.84, 0.0, 0.80, -0.55, [0.46, 0.26, 0.095], 0.8]] as const) hide(b, Array.from({ length: n + 1 }, (_, i) => { const a = -((i % n) / n) * TAU; return [rim(a, k0, z0), rim(a, k1, z1)]; }), oaken(b, c as unknown as Tone, 1, 0.08), (i, j) => (0.94 + 0.09 * Math.sin(i * 0.9)) * (j ? s : 1), true);
  const zw = 0.46, rw = R * 0.84, k = b.fine ? 14 : 5; for (let i = 0; i < k; i++) { const x0 = -rw * 1.08 + (2.16 * rw * i) / k, x1 = x0 + (2.16 * rw) / k - (b.fine ? 0.012 : 0), y = (x: number): number => Math.sqrt(Math.max(0, 1 - (x / (rw * 1.1)) ** 2)) * rw; b.wear(board(b, [0.42, 0.24, 0.10])); b.quad(V(x0, Math.max(0, cy - y(x0)), zw), V(x1, Math.max(0, cy - y(x1)), zw), V(x1, cy + y(x1), zw), V(x0, cy + y(x0), zw)); } b.moved(0, cy, 0, 0, () => disc(b, rw * 1.06, zw - 0.03, DARK));
  porch(b, 0.72, zw + 0.30, 0.30, [0.30, 0.085, 0.035], false);
  // what one hangs up beside a door: a lantern, a cap, a scarf
  lampOn(b, -1.12, 1.50, zw + 0.30, 0.12); b.wear(honey(b, 1.2)).box(1.02, 1.72, zw + 0.03, 0.52, 0.07, 0.05); for (const x of [0.86, 1.02, 1.18]) b.wear(BRASS).pole(V(x, 1.70, zw + 0.05), V(x, 1.74, zw + 0.15), 0.014, 0.018, 5);
  b.cloth(Array.from({ length: 4 }, (_, i) => Array.from({ length: 7 }, (_v, j) => V(0.80 + i * 0.045, 1.72 - j * 0.11, zw + 0.16 + 0.02 * (i % 2)))), (_i, j) => (j % 2 ? [0.60, 0.40, 0.06] : [0.10, 0.26, 0.28]), 0.008, (_i, j) => j / 6);
  // moss along its back, fungus on its side
  const r = b.rnd; moss(b, 900, () => { const t = r() * 0.9, a = (r() + r() + r() - 1.5) * 1.1, p = at(a, t); return [p, V(Math.sin(a), Math.cos(a), 0)]; }, 1.4); for (const [a, t, s] of [[0.2, 0.10, 0.34], [-0.5, 0.26, 0.46], [0.5, 0.40, 0.44], [0, 0.03, 0.22], [-0.15, 0.50, 0.50], [0.75, 0.18, 0.30]] as const) { const p = at(a, t); b.within(new THREE.Matrix4().makeRotationZ(-a).setPosition(p.x, p.y - 0.03, p.z), () => cushion(b, s, 0.36)); }
  for (const [x, z, s] of [[1.95, 0.9, 0.34], [2.2, 1.05, 0.22], [1.85, 1.2, 0.17], [-2.0, 0.8, 0.28], [-2.2, 1.0, 0.18]] as const) b.moved(x, 0, z, 0, () => toadstool(b, s, x > 0 ? [0.50, 0.065, 0.035] : [0.50, 0.28, 0.11], x > 0));
  // fine roots that hold on to the ground on both sides
  b.wear(bark(b, 1.3, 0.4)); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) limb(b, [[s * 1.5, 1.3 - i * 0.2, 0.1 - i * 1.3, 0.22], [s * 2.1, 0.75, 0.25 - i * 1.3, 0.16], [s * 2.5, 0.15, 0.55 - i * 1.4, 0.11], [s * 2.9, -0.15, 0.7 - i * 1.5, 0.05]], 8, 3);
}

// ------------------------------------------------------------------------------------------------
// The Great Map
// ------------------------------------------------------------------------------------------------

/** Everything that has ever been buried, on a slice of a tree. North is at the back. */
export function greatMap(b: TownBuilder, r: number, h: number): void {
  const n = b.fine ? 72 : 26, edge = (a: number): number => r * (0.965 + 0.022 * wavy(a, 3, 0.7) + (b.fine ? 0.010 * Math.abs(Math.sin(a * 17)) : 0)), y = h + 0.012, rnd = own(b);
  // feet: three stumps and a post in the middle
  for (let i = 0; i < 4; i++) { const p = polar(i * 2.094 + 0.5, i === 3 ? 0 : r * 0.62, 0); b.wear(bark(b, 1.25, 0.3)); limb(b, [[p.x * 1.08, -0.1, p.z * 1.08, 0.50], [p.x, h * 0.4, p.z, 0.34], [p.x, h - 0.25, p.z, 0.42]], 11, 2); }
  turned(b, n, b.fine ? 4 : 2, (a, t) => polar(a, edge(a) * (1.0 - 0.05 * (1 - t)), h - 0.34 + 0.34 * t), bark(b, 1.2, 0.16), (a, t) => (0.72 + 0.45 * Math.abs(Math.sin(a * 17))) * (0.8 + 0.2 * t)); b.wear(oaken(b, [0.12, 0.07, 0.03])).lathe(0, 0, [[0.001, h - 0.34], [r * 0.94, h - 0.34]], n >> 1);
  const k0 = b.fine ? 30 : 6; turned(b, n, k0, (a, t) => { const p = polar(a, edge(a) * (1 - t) + 0.001, h); return p; }, oaken(b, [0.345, 0.200, 0.080], 1, 0.02, 0.75, 2.2), (a, t) => { const j = Math.round(t * k0); return j === 0 ? 0.45 : 1.0 + (b.fine ? (j % 3 === 0 ? -0.30 : 0.06) + 0.05 * wavy(a, 3, j) : 0); }, true);
  // two lanterns lean over it, for those who remember something in the night
  for (const a of [2.55, 5.55]) { const p = polar(a, r * 0.97, 0), q = polar(a, r * 0.78, 0), u = polar(a, r * 0.60, 0); b.wear(bark(b, 1.5, 0.1)); limb(b, [[p.x, h - 0.30, p.z, 0.075], [p.x * 1.03, h + 0.55, p.z * 1.03, 0.055], [q.x * 1.10, h + 1.22, q.z * 1.10, 0.044], [q.x, h + 1.34, q.z, 0.032], [u.x, h + 1.22, u.z, 0.018]], 7, 4); lightNut(b, u.x, h + 0.84, u.z, 0.15, h + 1.22); }
  // cracks that every slice of wood gets, with butterflies of darker wood so that they go no further
  b.wear(paint([0.09, 0.048, 0.020], 0.95)); for (const a of [0.9, 3.7]) { const p = polar(a, edge(a) - 0.02, y), q = polar(a + 0.05, r * 0.52, y), s = polar(a + 1.57, 0.035, 0); three(b, p.clone().add(s), p.clone().sub(s), q, V(0, 1, 0)); three(b, p.clone().sub(s), p.clone().add(s), q, V(0, 1, 0)); }
  // the land: grass round the village, the lake, the sand of the hollow, the tree and its roots
  const blob = (cx: number, cz: number, rx: number, rz: number, ph: number, m = b.fine ? 26 : 10): [number, number][] => Array.from({ length: m }, (_, i) => { const a = (i / m) * TAU, w = 1 + 0.07 * wavy(a, 3, ph); return [cx + Math.cos(a) * rx * w, cz + Math.sin(a) * rz * w]; });
  const DEEP: Tone = [0.125, 0.066, 0.026]; patch(b, blob(0, 1.35, 2.15, 1.05, 1), 0, 1.35, y, [0.170, 0.220, 0.045]); patch(b, blob(1.72, -0.72, 0.98, 0.98, 2), 1.72, -0.72, y, [0.085, 0.235, 0.270], 0.55); patch(b, blob(1.72, -0.72, 0.66, 0.66, 3), 1.72, -0.72, y + 0.003, [0.055, 0.180, 0.235], 0.55); patch(b, blob(1.62, -0.25, 0.22, 0.16, 5, 10), 1.62, -0.25, y + 0.006, [0.170, 0.220, 0.045]); patch(b, blob(-1.72, -0.72, 0.95, 0.72, 4), -1.72, -0.72, y, [0.60, 0.42, 0.19]);
  b.wear(paint([0.22, 0.115, 0.045], 0.8)); for (const l of [[[-0.3, -1.6], [-1.3, -1.75], [-2.3, -1.3], [-2.75, -0.4]], [[0.3, -1.6], [1.4, -1.85], [2.4, -1.5], [2.85, -0.5]], [[-0.4, -1.3], [-0.85, -0.6], [-1.0, 0.1], [-2.2, 0.25]], [[0.4, -1.3], [0.7, -0.6], [0.85, 0.05], [2.4, 0.42]], [[-0.25, 0.45], [-1.4, 0.42], [-2.4, 0.75]], [[0.25, 0.45], [1.3, 0.50], [2.3, 0.80]]] as [number, number][][]) stroke(b, l, y + 0.007, 0.13);
  for (const [q, c] of [[0.86, [0.22, 0.115, 0.045]], [0.72, [0.44, 0.275, 0.12]], [0.54, [0.28, 0.155, 0.065]], [0.40, [0.48, 0.31, 0.14]], [0.22, [0.28, 0.155, 0.065]]] as const) patch(b, blob(0, -1.75, q, q, 6), 0, -1.75, y + 0.010 + (0.86 - q) * 0.012, c as unknown as Tone);
  // carved: the edge of the map, the path in dots, a rose of the winds
  b.wear(paint(DEEP, 0.9)); for (const q of [0.925, 0.890]) stroke(b, Array.from({ length: (b.fine ? 60 : 24) + 1 }, (_, i) => { const a = (i / (b.fine ? 60 : 24)) * TAU; return [Math.sin(a) * r * q, Math.cos(a) * r * q] as [number, number]; }), y, 0.022); for (let i = 0; i < (b.fine ? 72 : 0); i++) { const a = (i / 72) * TAU, p = polar(a, r * 0.890, 0), q = polar(a, r * (i % 6 ? 0.905 : 0.925), 0); stroke(b, [[p.x, p.z], [q.x, q.z]], y + 0.001, 0.014); }
  for (let i = 0; i < 15; i++) { const z = 2.85 - i * 0.25; b.wear(paint([0.60, 0.48, 0.28], 0.9)); stroke(b, [[0.07 * Math.sin(i * 1.1), z], [0.07 * Math.sin(i * 1.1 + 0.4), z - 0.12]], y + 0.012, 0.055); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, long = i % 2 ? 0.17 : 0.34, c = V(-2.05, y + 0.004, 2.0), t = c.clone().add(polar(a, long, 0)), u = c.clone().add(polar(a + 0.39, 0.075, 0)), w = c.clone().add(polar(a - 0.39, 0.075, 0)); b.wear(paint(i % 2 ? [0.34, 0.19, 0.08] : DEEP, 0.9)); three(b, c, w, t, V(0, 1, 0)); b.wear(paint(i % 2 ? DEEP : [0.42, 0.08, 0.04], 0.9)); three(b, c, t, u, V(0, 1, 0)); }
  // where they all live
  for (const [x, z] of [[-0.95, 1.0], [0.95, 1.0], [0.95, 1.75], [-0.95, 1.75]] as const) b.moved(x, y + 0.11, z, 0, () => nut(b, 'acorn', 0.10, 0));
  // things that lie on it; no flags there
  const free: [number, number, number][] = [[-0.6, 2.62, 0.42], [2.10, 1.55, 0.62], [1.35, 2.45, 0.34], [-2.05, 2.0, 0.40], [-2.55, -1.6, 0.40], [-0.95, 1.0, 0.2], [0.95, 1.0, 0.2], [0.95, 1.75, 0.2], [-0.95, 1.75, 0.2]];
  const flags = b.fine ? 330 : 84, spots: THREE.Vector3[] = [];
  for (let i = 0; i < flags; i++) { const a = i * 2.39996 + rnd() * 0.35, q = r * 0.875 * Math.sqrt((i + 0.6) / flags), x = Math.sin(a) * q, z = Math.cos(a) * q; if (free.some(([fx, fz, fr]) => Math.hypot(x - fx, z - fz) < fr)) continue;
    const g = 0.15 + rnd() * 0.16, lean = V((rnd() - 0.5) * 0.10, g, (rnd() - 0.5) * 0.10), p = V(x, h, z), t = p.clone().add(lean), c = dim(FLAGS[Math.floor(rnd() * 6)], 0.8 + rnd() * 0.4), w = (0.095 + rnd() * 0.055) * (b.fine ? 1 : 1.5), e = 0.9 + (rnd() - 0.5) * 0.9, d = V(Math.sin(e), 0, Math.cos(e)); if (i % 9 === 4) spots.push(t);
    b.wear(paint([0.52, 0.42, 0.28], 0.7)); if (b.fine) b.pole(p, t, 0.0075, 0.006, 3, false); else { const s = V(0.012, 0, 0), u = V(0, 0, 1); three(b, p.clone().sub(s), p.clone().add(s), t, u); three(b, p.clone().add(s), p.clone().sub(s), t, u.clone().negate()); }
    b.wear(paint(c, 0.8)); const lo = t.clone().add(V(0, -w * 0.85, 0)), far = t.clone().addScaledVector(d, w * 1.5).add(V(0, -w * 0.45, 0)), nn = V(d.z * 0.35, 1, -d.x * 0.35).normalize(); three(b, t, lo, far, nn); three(b, lo, t, far, nn); }
  // crosses: looked there, it is not there
  b.wear(paint([0.46, 0.035, 0.025], 0.8)); for (let i = 0; i < (b.fine ? 46 : 14); i++) { const a = i * 2.4 + 1.1, q = r * 0.84 * Math.sqrt((i + 0.5) / (b.fine ? 46 : 14)), x = Math.sin(a) * q, z = Math.cos(a) * q, s = 0.055 + 0.03 * rnd(); if (free.some(([fx, fz, fr]) => Math.hypot(x - fx, z - fz) < fr)) continue; stroke(b, [[x - s, z - s], [x + s, z + s]], y + 0.024, 0.022); stroke(b, [[x + s, z - s], [x - s, z + s]], y + 0.026, 0.022); }
  // threads from one guess to the next, and the eleven that have been found: they are of gold leaf
  for (let i = 0; i + 1 < spots.length; i += b.fine ? 1 : 3) { if (i % 5 === 4) continue; b.wear(paint(FLAGS[(i >> 2) % 5], 0.85)); const p = spots[i], q = spots[i + 1]; if (p.distanceTo(q) > 2.6) continue; const mm = p.clone().lerp(q, 0.5).add(V(0, -0.03, 0)); b.pole(p, mm, 0.005, 0.005, 3, false).pole(mm, q, 0.005, 0.005, 3, false); }
  for (let i = 0; i < 11; i++) { const a = i * 2.4 + 0.2, q = i < 9 ? 0.22 + 0.05 * i : 2.2, x = Math.sin(a) * q * 0.5 + (i < 9 ? 0.42 : 0), z = Math.cos(a) * q * 0.5 + (i < 9 ? 1.38 : -0.2); b.moved(x, y + 0.055, z, a, () => { b.wear(BRASS); if (b.fine) b.lathe(0, 0, [[0.001, -0.05], [0.035, -0.02], [0.040, 0.02], [0.001, 0.05]], 7); else b.box(0, 0, 0, 0.06, 0.08, 0.06, 'y'); }); }
  // tea on its coaster, the magnifying glass, pencils, a biscuit somebody has begun, a scroll
  b.moved(-0.6, h, 2.62, 0.4, () => { b.moved(0, 0, 0, 0, () => slice(b, 0, 0, 0.24, 0.035)); b.wear(paint([0.60, 0.56, 0.47], 0.52)).lathe(0, 0, [[0.09, 0.035], [0.115, 0.06], [0.145, 0.16], [0.150, 0.235], [0.135, 0.235], [0.125, 0.19]], 16); b.wear(paint([0.20, 0.075, 0.020], 0.5)).lathe(0, 0, [[0.132, 0.205], [0.001, 0.205]], 14); b.wear(paint([0.10, 0.26, 0.30], 0.55)).lathe(0, 0, [[0.1485, 0.155], [0.1525, 0.185]], 16); b.wear(paint([0.60, 0.56, 0.47], 0.52)); limb(b, [[0.13, 0.20, 0, 0.014], [0.215, 0.195, 0, 0.015], [0.225, 0.12, 0, 0.015], [0.13, 0.085, 0, 0.014]], 6, 3); });
  b.moved(2.10, h, 1.55, -0.7, () => { b.moved(0, 0.13, 0, 0, () => { const m = b.fine ? 30 : 12; hide(b, Array.from({ length: 7 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => { const a = ((j % m) / m) * TAU, e = -((i % 6) / 6) * TAU; return polar(a, 0.36 + Math.cos(e) * 0.032, Math.sin(e) * 0.036); })), BRASS); b.wear({ layer: PLAIN, tint: [0.36, 0.46, 0.46], rough: 0.05, weather: 0 }).lathe(0, 0, [[0.34, 0.0], [0.18, 0.016], [0.001, 0.02]], 22); b.wear(BRASS).pole(V(0, 0, 0.38), V(0, -0.015, 0.50), 0.028, 0.034, 8); b.wear(oaken(b, [0.24, 0.07, 0.03], 1, 0, 0.5)); limb(b, [[0, -0.015, 0.49, 0.036], [0, -0.03, 0.66, 0.052], [0, -0.05, 0.88, 0.046], [0, -0.055, 0.96, 0.02]], 8, 3); }); b.wear(paint([0.5, 0.4, 0.2], 0.9)).lathe(0.1, -0.1, [[0.20, 0.0], [0.20, 0.10], [0.001, 0.10]], 10); });
  for (const [x, z, a, c] of [[1.35, 2.42, 0.9, [0.58, 0.36, 0.05]], [1.52, 2.36, 1.25, [0.10, 0.26, 0.38]]] as const) b.moved(x, h + 0.03, z, a, () => { b.wear(paint(c as unknown as Tone, 0.55)).pole(V(-0.24, 0, 0), V(0.18, 0, 0), 0.024, 0.024, 6); b.wear(paint([0.62, 0.46, 0.28], 0.8)).pole(V(0.18, 0, 0), V(0.25, 0, 0), 0.024, 0.006, 6); });
  b.moved(1.12, h, 2.70, 0, () => { b.wear(paint([0.46, 0.27, 0.10], 0.9)).lathe(0, 0, [[0.115, 0], [0.12, 0.03], [0.001, 0.036]], 14, { from: 0.9, to: 6.0 }); });
  b.moved(-2.52, h + 0.075, -1.60, 0.75, () => { b.wear(paint([0.60, 0.50, 0.32], 0.9)).pole(V(-0.36, 0, 0), V(0.36, 0, 0), 0.075, 0.075, 12); b.wear(paint([0.46, 0.05, 0.03], 0.7)).pole(V(-0.03, 0, 0), V(0.03, 0, 0), 0.080, 0.080, 12, false); });
}

// ------------------------------------------------------------------------------------------------
// Heaps, holes, benches, lanterns
// ------------------------------------------------------------------------------------------------

/** A heap of nuts that somebody has found again, `r` in radius. */
export function nutHeap(b: TownBuilder, r: number): void {
  const kinds: NutKind[] = ['acorn', 'acorn', 'hazel', 'chestnut', 'walnut', 'acorn', 'hazel'], H = r * 0.70, top = (q: number): number => H * (1 - (q / r) ** 1.7), n = b.fine ? 60 : 34, s0 = b.fine ? 0.17 : 0.21;
  turned(b, b.fine ? 26 : 10, b.fine ? 6 : 3, (a, t) => { const q = r * 0.93 * (1 - t) * (1 + 0.05 * wavy(a, 4)); return polar(a, q + 0.001, Math.max(-0.02, top(q) - 0.07) * (t === 0 ? 0 : 1)); }, paint([0.13, 0.070, 0.028], 0.95), (a, t) => 0.8 + 0.35 * Math.sin(a * 9 + t * 11));
  for (let i = 0; i < n; i++) { const a = i * 2.39996, q = r * 0.97 * Math.sqrt((i + 0.35) / n), s = s0 * (0.85 + 0.35 * b.rnd()) * (r / 1.3); b.moved(Math.sin(a) * q, top(q) + s * 0.25 + (q > r * 0.9 ? s * 0.4 : 0), Math.cos(a) * q, a, () => nut(b, kinds[i % 7], s, 0.7 + b.rnd() * 1.6)); }
  // oak leaves that came along, and a flag, so that it is not forgotten again
  for (let i = 0; i < (b.fine ? 9 : 4); i++) { const a = i * 2.4 + 0.7, q = r * (0.5 + 0.55 * ((i * 0.37) % 1)), d = V(Math.sin(a + 1), 0.15, Math.cos(a + 1)).normalize(); oakLeaf(b, V(Math.sin(a) * q, Math.max(0.03, top(Math.min(q, r)) + 0.12), Math.cos(a) * q), d, V(0, 1, 0).addScaledVector(d, -0.15).normalize(), 0.42, dim([0.36, 0.19, 0.04], 0.8 + 0.4 * b.rnd()), 0.004); }
  b.wear(honey(b, 1.2)).pole(V(0.1, H * 0.7, 0), V(0.16, H + 0.75, 0.02), 0.020, 0.015, 6); b.cloth(Array.from({ length: 5 }, (_, i) => Array.from({ length: 3 }, (_v, j) => V(0.17 + i * 0.10, H + 0.74 - 0.27 * (1 - i / 5.5) * (1 - j / 2) - i * 0.028, 0.02))), () => [0.58, 0.05, 0.035], 0.05, (i) => i / 4);
}
/** A hole in the grass where nothing was, the earth beside it, and what was used to dig it. */
export function dugHole(b: TownBuilder, r: number): void {
  const n = b.fine ? 30 : 12, rnd = own(b), E: Tone = b.fine ? [0.155, 0.092, 0.046] : [0.27, 0.17, 0.09], odd = Math.floor(rnd() * 3), hx = r * 1.05, hz = -r * 0.42;
  // a wall of earth round it and the dark in the middle
  turned(b, n, b.fine ? 7 : 4, (a, t) => { const q = r * (1.02 - 0.64 * t) * (1 + 0.06 * wavy(a, 4, 1)), y = t < 0.36 ? 0.115 * Math.sin((t / 0.36) * 1.57) * (1 + 0.35 * wavy(a, 5, 2)) : 0.115 * (1 - (t - 0.36) / 0.64) * (1 + 0.35 * wavy(a, 5, 2)) + 0.022; return polar(a, q, t === 0 ? -0.02 : y); }, paint(E, 1), (a, t) => (0.85 + 0.25 * Math.sin(a * 13 + t * 21)) * (t < 0.42 ? 1 : Math.max(0.05, 1 - (t - 0.42) * 1.75)));
  b.wear(paint([0.007, 0.004, 0.003], 1)).lathe(0, 0, [[r * 0.44, 0.021], [0.001, 0.020]], n);
  // the heap, with clods
  b.moved(hx, 0, hz, 0, () => { const H = r * 0.55, R = r * 0.62; turned(b, b.fine ? 22 : 9, b.fine ? 6 : 3, (a, t) => polar(a, R * (1 - t) * (1 + 0.12 * wavy(a, 4, 3)) + 0.001, H * (1 - (1 - t) ** 1.6) - 0.02), paint(E, 1), (a, t) => 0.82 + 0.34 * Math.sin(a * 11 + t * 17)); for (let i = 0; i < (b.fine ? 26 : 5); i++) { const a = i * 2.4, q = R * (0.35 + 0.9 * rnd()), s = 0.035 + 0.05 * rnd(); b.wear(paint(dim(E, 0.7 + 0.7 * rnd()), 1)); b.moved(Math.sin(a) * q, Math.max(0.01, H * (1 - Math.min(1, q / R) ** 1.6)), Math.cos(a) * q, a, () => b.lathe(0, 0, [[s, 0], [s * 0.8, s * 0.7], [0.001, s]], 6, { smooth: false })); } });
  // the spade, still in it
  b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.30, 0.5, -0.16)).setPosition(hx - 0.05, r * 0.42, hz + 0.10), () => { b.wear({ layer: PLAIN, tint: [0.34, 0.35, 0.36], rough: 0.40, weather: 0 }); const w = 0.12; b.quad(V(-w, -0.02, 0.012), V(w, -0.02, 0.012), V(w, 0.20, 0.012), V(-w, 0.20, 0.012)); b.quad(V(w, -0.02, -0.012), V(-w, -0.02, -0.012), V(-w, 0.20, -0.012), V(w, 0.20, -0.012)); b.wear(honey(b, 1.2)).pole(V(0, 0.14, 0), V(0, 0.86, 0), 0.022, 0.019, 7).pole(V(-0.09, 0.87, 0), V(0.09, 0.87, 0), 0.020, 0.020, 7); });
  // and what else lay there: a boot, a teapot, a key without a lock
  b.moved(-r * 0.92, 0, r * 0.52, 0.7 + rnd(), () => {
    if (odd === 0) { b.within(new THREE.Matrix4().makeRotationZ(1.35).setPosition(0.10, 0.10, 0), () => { const L: Tone = [0.21, 0.105, 0.045]; b.wear(paint(L, 0.6)); limb(b, [[0, 0.44, 0, 0.098], [0, 0.28, 0, 0.088], [0, 0.12, 0, 0.092], [0.02, 0.03, 0, 0.098]], 10, 2); limb(b, [[-0.03, 0.02, 0, 0.09], [0.10, 0.015, 0, 0.082], [0.22, 0, 0, 0.078], [0.30, -0.01, 0, 0.03]], 9, 3); b.wear(DARK).pole(V(0, 0.438, 0), V(0, 0.452, 0), 0.082, 0.082, 10); b.wear(paint(dim(L, 0.4), 0.9)).box(0.10, -0.075, 0, 0.38, 0.035, 0.17); b.wear(ROPE); for (let i = 0; i < 3; i++) b.pole(V(0.085, 0.14 + i * 0.07, -0.05), V(0.085, 0.16 + i * 0.07, 0.05), 0.008, 0.008, 4, false); }); }
    else if (odd === 1) { b.within(new THREE.Matrix4().makeRotationX(0.45).setPosition(0, 0.02, 0), () => { const c: Tone = [0.13, 0.27, 0.34]; b.wear(paint(c, 0.52)).lathe(0, 0, [[0.08, 0], [0.16, 0.07], [0.175, 0.15], [0.12, 0.24], [0.07, 0.26], [0.03, 0.27], [0.035, 0.31], [0.001, 0.325]], 14); limb(b, [[0.13, 0.10, 0, 0.040], [0.24, 0.15, 0, 0.026], [0.29, 0.25, 0, 0.018]], 7, 2); limb(b, [[-0.12, 0.21, 0, 0.016], [-0.25, 0.20, 0, 0.018], [-0.24, 0.09, 0, 0.018], [-0.15, 0.07, 0, 0.014]], 6, 3); }); }
    else { b.within(new THREE.Matrix4().makeRotationX(-1.45).setPosition(0, 0.045, 0), () => { b.wear(BRASS); b.moved(0, 0.30, 0, 0, () => hoop(b, 0.085, 0.032, BRASS)); b.wear(BRASS).pole(V(0, 0.19, 0), V(0, -0.14, 0), 0.020, 0.018, 7).box(0.05, -0.12, 0, 0.09, 0.035, 0.02).box(0.045, -0.06, 0, 0.07, 0.035, 0.02); }); }
  });
}
/** A bench: half a log on two short ones, along x. */
export function logBench(b: TownBuilder): void {
  const L = 0.80, R = 0.26, m = b.fine ? 16 : 6, y0 = 0.50, P = (a: number, x: number): THREE.Vector3 => V(x, y0 - Math.sin(a) * R * (1 + 0.05 * Math.sin(a * 7)), Math.cos(a) * R);
  hide(b, Array.from({ length: m + 1 }, (_, i) => { const a = Math.PI * (i / m); return Array.from({ length: 6 }, (_v, j) => P(a, L - (2 * L * j) / 5)); }), bark(b, 1.25, 0.2), (i) => 0.74 + 0.4 * (i % 2)); b.wear(oaken(b, [0.47, 0.31, 0.15], 1, 0.06, 0.6)).box(0, y0 + 0.005, 0, L * 2, 0.02, R * 1.9);
  for (const s of [-1, 1]) for (const [k, c] of [[1, [0.24, 0.14, 0.065]], [0.90, [0.46, 0.31, 0.15]], [0.66, [0.34, 0.21, 0.09]], [0.58, [0.46, 0.31, 0.15]], [0.32, [0.34, 0.21, 0.09]], [0.24, [0.46, 0.31, 0.15]]] as const) { b.wear(paint(c as unknown as Tone, 0.85)); const h = b.fine ? 12 : 6; for (let i = 0; i < h; i++) { const x = s * (L + 0.002 + (1 - k) * 0.006), p = (a: number): THREE.Vector3 => V(x, y0 - Math.sin(a) * R * k, Math.cos(a) * R * k), A = p(Math.PI * (i / h)), B = p(Math.PI * ((i + 1) / h)), O = V(x, y0, 0); if (s > 0) three(b, O, A, B, V(1, 0, 0)); else three(b, O, B, A, V(-1, 0, 0)); } }
  for (const s of [-1, 1]) { b.wear(bark(b, 1.05, 0.3)); b.pole(V(s * 0.50, 0.13, -0.32), V(s * 0.50, 0.13, 0.32), 0.15, 0.15, 12, false); for (const e of [-1, 1]) b.moved(s * 0.50, 0.13, e * 0.322, e > 0 ? 0 : Math.PI, () => { disc(b, 0.148, 0, paint([0.24, 0.14, 0.065], 0.9)); disc(b, 0.125, 0.003, paint([0.46, 0.31, 0.15], 0.85)); if (b.fine) { disc(b, 0.075, 0.006, paint([0.34, 0.21, 0.09], 0.85)); disc(b, 0.055, 0.009, paint([0.46, 0.31, 0.15], 0.85)); } }); }
  // a cushion of moss at one end, two toadstools below
  b.moved(-0.60, y0 - 0.02, -0.12, 0.4, () => cushion(b, 0.17, 0.4)); b.moved(0.92, 0, 0.18, 0, () => toadstool(b, 0.20, [0.50, 0.28, 0.11], false)); b.moved(0.98, 0, 0.02, 0, () => toadstool(b, 0.13, [0.50, 0.28, 0.11], false));
}
/** A lantern: a bent twig in the ground, an acorn with a light in it hanging from its end (towards +z). */
export function acornLamp(b: TownBuilder): void {
  b.wear(bark(b, 1.5, 0.22)); limb(b, [[0.02, -0.3, -0.10, 0.092], [-0.03, 0.75, -0.14, 0.070], [0.04, 1.65, -0.10, 0.056], [0.0, 2.38, 0.04, 0.044], [0.03, 2.72, 0.32, 0.032], [0.0, 2.62, 0.62, 0.020]], 9, 4);
  limb(b, [[0.0, 1.95, -0.05, 0.034], [0.16, 2.28, -0.12, 0.022], [0.22, 2.62, -0.10, 0.012]], 6, 3); limb(b, [[-0.02, 1.28, -0.12, 0.034], [-0.13, 1.42, -0.06, 0.022], [-0.16, 1.44, -0.04, 0.026]], 6, 2);
  const lv = (p: THREE.Vector3, a: number, s: number, k: number): void => { const d = V(Math.sin(a), 0.1, Math.cos(a)).normalize(); oakLeaf(b, p, d, V(0, 1, 0).addScaledVector(d, -0.1).normalize(), s, GREENS[k], 0.02); }; lv(V(0.22, 2.60, -0.10), 0.5, 0.30, 2); lv(V(0.21, 2.55, -0.10), 2.6, 0.28, 1); lv(V(0.20, 2.46, -0.11), 4.4, 0.26, 3); lv(V(0.03, 2.72, 0.34), 1.5, 0.24, 2);
  // stones round its foot
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.3, s = 0.10 + 0.03 * (i % 3); b.wear({ layer: PLAIN, tint: dim([0.30, 0.27, 0.22], 0.8 + 0.12 * (i % 3)), rough: 0.9, weather: 0.35 }); b.moved(Math.sin(a) * 0.16, 0, -0.10 + Math.cos(a) * 0.16, i, () => ball(b, 0, 0.03, 0, s, 8, 0.7)); }
  lightNut(b, 0, 2.16, 0.62, 0.20, 2.62);
}

// ------------------------------------------------------------------------------------------------
// Amadou's wings
// ------------------------------------------------------------------------------------------------

/** Wings of canvas and ash on their stand. They reach from -z to +z (4.2 m), so the stand needs no turn at WING_STAND; whoever comes from -x or +x sees them whole. */
export function wingStand(b: TownBuilder): void {
  const ash: Tone = [0.52, 0.375, 0.20], sail: Tone = [0.60, 0.50, 0.33];
  // the stand: a cross on the ground, a post, a yoke
  b.wear(honey(b, 0.9)); b.box(0, 0.06, 0, 1.35, 0.11, 0.17).box(0, 0.07, 0, 0.17, 0.11, 1.5); b.wear(honey(b, 1.0)).box(0, 0.90, 0, 0.13, 1.68, 0.13); for (const s of [-1, 1]) { b.timber(V(s * 0.52, 0.10, 0), V(s * 0.05, 0.66, 0), V(0, 0, 1), 0.07, 0.07).timber(V(0, 0.10, s * 0.55), V(0, 0.66, s * 0.05), V(1, 0, 0), 0.07, 0.07); } b.box(0, 1.60, 0, 0.09, 0.09, 1.1);
  for (const s of [-1, 1]) {
    // the arm of the wing: up from the shoulder, over the elbow, out and down to the tip
    const arm = [[0.02, 1.52, 0.20], [0.10, 2.02, 0.62], [0.14, 2.30, 1.10], [0.10, 2.16, 1.62], [0.0, 1.72, 2.08]] as const, curve = new THREE.CatmullRomCurve3(arm.map(([x, y, z]) => V(x, y, s * z)), false, 'centripetal');
    b.wear(oaken(b, ash, 1.05, 0, 0.6)); limb(b, arm.map(([x, y, z], i) => [x, y, s * z, 0.036 - 0.005 * i] as [number, number, number, number]), 7, 4);
    // ribs from the elbow like fingers; canvas between them, hanging in, its hem in bows
    const tips = [V(0.02, 0.98, s * 0.26), V(-0.05, 0.62, s * 0.72), V(-0.07, 0.56, s * 1.16), V(-0.05, 0.78, s * 1.58), V(-0.01, 1.20, s * 1.92), V(0.0, 1.70, s * 2.09)], roots = [0.02, 0.30, 0.46, 0.60, 0.76, 0.98].map((t) => curve.getPoint(t));
    for (let i = 0; i < 5; i++) { b.wear(oaken(b, ash, 0.92 + 0.05 * i, 0, 0.6)); const p = roots[i], q = tips[i], mm = p.clone().lerp(q, 0.5).add(V(0.07, 0, 0)); limb(b, [[p.x, p.y, p.z, 0.020], [mm.x, mm.y, mm.z, 0.017], [q.x, q.y, q.z, 0.010]], 6, 3); b.wear(ROPE); ball(b, p.x, p.y, p.z, 0.036, 7); ball(b, q.x, q.y, q.z, 0.018, 6); }
    const u = b.fine ? 7 : 2, v = b.fine ? 8 : 3;
    for (let i = 0; i < 5; i++) { const spot = i === 2 ? (s > 0 ? 1 : 2) : i === 4 && s < 0 ? 3 : 0; b.cloth(Array.from({ length: u + 1 }, (_, k) => { const f = k / u, p = roots[i].clone().lerp(roots[i + 1], f), q = tips[i].clone().lerp(tips[i + 1], f).add(V(0, 0.13 * Math.sin(Math.PI * f), 0)); if (i < 5) p.copy(curve.getPoint([0.02, 0.30, 0.46, 0.60, 0.76, 0.98][i] + ([0.30, 0.46, 0.60, 0.76, 0.98, 1][i] - [0.02, 0.30, 0.46, 0.60, 0.76, 0.98][i]) * f)); return Array.from({ length: v + 1 }, (_v, j) => { const t = j / v, w = p.clone().lerp(q, t); w.x += 0.07 * Math.sin(Math.PI * t) - 0.07 * Math.sin(Math.PI * f) * Math.sin(Math.PI * Math.min(1, t * 1.1)); return w; }); }), (k, j) => { const patchy = spot && b.fine && k >= 2 && k < 5 && j >= 3 && j < 6; const c: Tone = patchy ? FLAGS[[0, 1, 2, 4][spot]] : j === v - 1 ? [0.50, 0.13, 0.05] : sail; return dim(c, (0.90 + 0.08 * ((k + i) % 2)) * (b.fine ? 1 : 1.05)); }, 0.012, (_k, j) => j / v); }
  }
  // the harness: a board for the back, belts with buckles, a cap and goggles on top of the post
  b.wear(oaken(b, [0.40, 0.25, 0.11], 1, 0, 0.6)).box(0.10, 1.28, 0, 0.05, 0.62, 0.34); b.wear(paint([0.20, 0.085, 0.034], 0.6)); for (const s of [-1, 1]) { limb(b, [[0.13, 1.54, s * 0.11, 0.022], [0.30, 1.50, s * 0.13, 0.022], [0.34, 1.26, s * 0.14, 0.022], [0.24, 1.04, s * 0.13, 0.022], [0.13, 1.02, s * 0.11, 0.022]], 6, 3); b.wear(BRASS).box(0.345, 1.28, s * 0.14, 0.02, 0.07, 0.07); b.wear(paint([0.20, 0.085, 0.034], 0.6)); }
  b.moved(0, 1.74, 0, Math.PI / 2, () => { b.wear(paint([0.26, 0.125, 0.050], 0.65)).lathe(0, 0, [[0.150, 0.0], [0.165, 0.07], [0.155, 0.17], [0.10, 0.25], [0.001, 0.28]], 14); b.wear(paint([0.055, 0.035, 0.022], 0.8)).lathe(0, 0, [[0.168, 0.06], [0.170, 0.11]], 14); for (const s of [-1, 1]) b.moved(s * 0.068, 0.09, 0.158, s * 0.38, () => { hoop(b, 0.046, 0.020, BRASS); disc(b, 0.05, 0.004, { layer: PLAIN, tint: [0.20, 0.33, 0.36], rough: 0.08, weather: 0 }, false, 12); }); });
  // ropes to the tips, and a small ladder of notches for whoever is not tall
  b.wear(ROPE); for (const s of [-1, 1]) b.pole(V(0, 1.68, s * 0.05), V(0.12, 2.30, s * 1.08), 0.009, 0.009, 4, false);
  // a lantern under the yoke, for flights that take longer than planned
  b.wear(IRON).pole(V(0.04, 1.40, 0), V(0.34, 1.62, 0), 0.012, 0.010, 5); lightNut(b, 0.34, 1.30, 0, 0.11, 1.62);
}

// ------------------------------------------------------------------------------------------------
// Small things
// ------------------------------------------------------------------------------------------------

/** "It is not here": a board on a stick with a nut on it, crossed out. 1.15 m high. */
export function notHereSign(b: TownBuilder): void {
  const r = own(b), a = (r() - 0.5) * 0.24; b.wear(bark(b, 1.5, 0.2)); limb(b, [[0, -0.2, 0, 0.040], [0.02, 0.5, -0.01, 0.034], [-0.01, 1.02, -0.02, 0.028]], 7, 2);
  b.within(new THREE.Matrix4().makeRotationZ(a).setPosition(0, 0.84, 0.03), () => {
    for (const [y, w, x] of [[0.115, 0.60, 0.01], [-0.115, 0.55, -0.02]] as const) b.wear(board(b, [0.46, 0.31, 0.15], 1, 0.2)).box(x, y, 0, w, 0.22, 0.035); b.wear(IRON); if (b.fine) for (const y of [0.115, -0.115]) b.box(0, y, 0.022, 0.024, 0.024, 0.012, 'z');
    cutout(b, oval(0, -0.030, 0.085, 0.105, b.fine ? 14 : 8), 0, -0.03, 0.018, 0.026, paint([0.40, 0.205, 0.055], 0.7)); cutout(b, oval(0, 0.055, 0.108, 0.055, b.fine ? 14 : 8), 0, 0.055, 0.020, 0.032, paint([0.17, 0.095, 0.040], 0.9)); b.wear(paint([0.17, 0.095, 0.040], 0.9)).box(0.008, 0.13, 0.027, 0.022, 0.05, 0.010, 'z');
    for (const s of [-1, 1]) b.within(new THREE.Matrix4().makeRotationZ(s * 0.80).setPosition(0, 0, 0.040 + s * 0.003), () => { b.wear(paint([0.52, 0.045, 0.030], 0.8)).box(0, 0, 0, 0.42, 0.048, 0.010, 'z'); });
  });
}
/** A little fence of woven twigs, knee-high, along x. */
export function twigFence(b: TownBuilder, long: number): void {
  const n = Math.max(2, Math.round(long / 0.55)), at = (i: number): number => (i / n - 0.5) * long; for (let i = 0; i <= n; i++) { const h = 0.62 + b.rnd() * 0.18; b.wear(bark(b, 1.2 + b.rnd() * 0.5, 0.2)); limb(b, [[at(i), -0.12, 0, 0.034], [at(i) + 0.01, h * 0.6, 0.01, 0.030], [at(i) + (b.rnd() - 0.5) * 0.08, h, 0, 0.020]], 6, 2); }
  const rows = b.fine ? 5 : 2; for (let k = 0; k < rows; k++) { b.wear(bark(b, 1.3 + 0.3 * (k % 2), 0.12)); limb(b, Array.from({ length: n + 1 }, (_, i) => [at(i) + (i === 0 ? -0.10 : i === n ? 0.10 : 0), 0.14 + (k / rows) * 0.52 + 0.015 * Math.sin(i * 2 + k), ((i + k) % 2 ? 1 : -1) * 0.046, 0.020] as [number, number, number, number]), 5, 3); }
}
/** A letter box: a hazelnut with a slot, on a twig, its flag up. */
export function letterBox(b: TownBuilder): void {
  b.wear(bark(b, 1.5, 0.2)); limb(b, [[0, -0.2, 0, 0.050], [-0.03, 0.5, 0, 0.042], [0.0, 0.95, 0, 0.040]], 8, 2); limb(b, [[-0.02, 0.62, 0, 0.026], [0.10, 0.82, 0.02, 0.020], [0.10, 0.94, 0.03, 0.020]], 6, 2);
  b.wear(paint([0.36, 0.175, 0.055], 0.52)).lathe(0, 0, [[0.140, 0.965], [0.183, 1.03], [0.202, 1.12], [0.190, 1.20], [0.150, 1.28], [0.095, 1.335], [0.045, 1.365], [0.001, 1.39]], 18); b.wear(paint([0.52, 0.38, 0.22], 0.9)).lathe(0, 0, [[0.03, 0.915], [0.12, 0.930], [0.160, 0.975], [0.158, 0.99]], 18);
  b.wear(DARK).box(0, 1.15, 0.192, 0.17, 0.022, 0.02, 'z'); b.wear(BRASS).box(0, 1.172, 0.194, 0.20, 0.016, 0.03, 'z').box(0, 1.128, 0.196, 0.20, 0.014, 0.03, 'z'); b.wear(paint([0.66, 0.60, 0.48], 0.9)); b.within(new THREE.Matrix4().makeRotationX(-0.9).setPosition(0.01, 1.165, 0.22), () => b.box(0, 0, 0, 0.13, 0.09, 0.008));
  b.wear(IRON).pole(V(0.195, 1.10, 0), V(0.225, 1.36, 0), 0.008, 0.008, 5); b.wear(paint([0.52, 0.045, 0.030], 0.7)).box(0.255, 1.33, 0, 0.075, 0.055, 0.008);
}
/** Washing on a line between two forked twigs, along x: socks (one of each), a shirt, a very small scarf, a tail warmer. 1.7 m high. */
export function laundry(b: TownBuilder, long: number): void {
  for (const s of [-1, 1]) { b.wear(bark(b, 1.5, 0.2)); limb(b, [[s * long / 2, -0.2, 0, 0.050], [s * (long / 2 + 0.04), 0.9, 0, 0.040], [s * (long / 2 + 0.02), 1.62, 0, 0.032], [s * (long / 2 + 0.12), 1.84, 0, 0.018]], 7, 2); limb(b, [[s * (long / 2 + 0.03), 1.48, 0, 0.028], [s * (long / 2 - 0.08), 1.72, 0, 0.020], [s * (long / 2 - 0.10), 1.82, 0, 0.012]], 6, 2); }
  const p = (x: number): number => 1.64 - 0.16 * (1 - (2 * x / long) ** 2); b.wear(ROPE); const m = b.fine ? 14 : 5; for (let i = 0; i < m; i++) { const x0 = (i / m - 0.5) * long, x1 = ((i + 1) / m - 0.5) * long; b.pole(V(x0, p(x0), 0), V(x1, p(x1), 0), 0.010, 0.010, 4, false); }
  const piece = (x: number, w: number, h: number, c: Tone, d: Tone, shape: (t: number) => number, off: (t: number) => number = () => 0): void => { const u = b.fine ? 6 : 2, v = b.fine ? 8 : 3; b.cloth(Array.from({ length: u + 1 }, (_, i) => Array.from({ length: v + 1 }, (_v, j) => { const t = 1 - j / v; return V(x + (i / u - 0.5) * w * shape(t) + off(t) * w, p(x) + 0.015 - h * t, 0.012 * Math.sin(i * 2)); })), (_i, j) => ((v - j) % 3 === 0 ? d : c), 0.035, (_i, j) => 1 - j / v); b.wear(honey(b, 1.3)); for (const e of [-0.35, 0.35]) b.box(x + e * w, p(x) + 0.01, 0, 0.016, 0.06, 0.03); };
  const T: Tone[] = [[0.52, 0.08, 0.05], [0.62, 0.55, 0.42], [0.08, 0.25, 0.30], [0.60, 0.38, 0.06], [0.42, 0.13, 0.28], [0.16, 0.32, 0.12]], n = Math.max(3, Math.floor(long / 0.42)), sock = (t: number): number => (t > 0.62 ? 1.5 : 1), toe = (t: number): number => (t > 0.62 ? 0.32 : 0);
  for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * long * 0.92, c = T[(i * 5 + 1) % 6], d = T[(i * 5 + 2) % 6]; if (i % 4 === 1) piece(x, 0.30, 0.42, c, c, (t) => (t < 0.34 ? 1.35 : 0.86)); else if (i % 4 === 3) piece(x, 0.12, 0.62, c, d, () => 1); else piece(x, 0.12, 0.34, c, d, sock, toe); }
}
/** A basket to sleep in: willow, a cushion and a blanket, 1.1 m across. */
export function sleepBasket(b: TownBuilder): void {
  const n = b.fine ? 40 : 14, at = (a: number, y: number): number => 0.42 + 0.13 * y / 0.34 - (Math.cos(a) > 0.72 ? 0.0 : 0), top = (a: number): number => 0.34 - 0.14 * Math.max(0, Math.cos(a)) ** 6, rows = b.fine ? 9 : 3;
  turned(b, n, rows, (a, t) => polar(a, at(a, top(a) * t) + (b.fine ? 0.012 * (((Math.round((a / TAU) * n) >> 1) + Math.round(t * rows)) % 2) : 0), top(a) * t), paint([0.36, 0.23, 0.095], 0.9), (_a, t) => 0.78 + 0.25 * (Math.round(t * rows) % 2)); turned(b, n, 2, (a, t) => polar(-a, (at(a, top(a) * t)) - 0.05, 0.05 + (top(a) - 0.05) * t), paint([0.22, 0.13, 0.055], 0.95));
  b.wear(paint([0.42, 0.27, 0.11], 0.85)); { const m = b.fine ? 40 : 14; hide(b, Array.from({ length: 6 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => { const a = ((j % m) / m) * TAU, e = -((i % 5) / 5) * TAU, y = top(a); return polar(a, at(a, y) - 0.02 + Math.cos(e) * 0.045, y + Math.sin(e) * 0.045); })), paint([0.42, 0.27, 0.11], 0.85), (_i, j) => 0.8 + 0.3 * (j % 2)); }
  turned(b, b.fine ? 24 : 10, 4, (a, t) => polar(a, 0.42 * Math.cos(t * 1.57) + 0.001, 0.06 + 0.13 * Math.sin(t * 1.57)), paint([0.60, 0.53, 0.40], 0.97)); const W: Tone[] = [[0.42, 0.13, 0.28], [0.60, 0.38, 0.06], [0.62, 0.55, 0.42], [0.08, 0.25, 0.30]], k = b.fine ? 10 : 4;
  b.cloth(Array.from({ length: k + 1 }, (_, i) => Array.from({ length: k + 1 }, (_v, j) => { const x = (i / k - 0.5) * 0.74, z = -0.10 + (j / k) * 0.66, q = Math.hypot(x, z); return V(x, q < 0.40 ? 0.215 + 0.03 * Math.sin(i + j * 0.7) : 0.215 + Math.min(0.14, (q - 0.40) * 1.5) - Math.max(0, q - 0.54) * 1.5, z); })).reverse(), (i) => W[(b.fine ? i >> 1 : i) % 4], 0.002, () => 1);
}

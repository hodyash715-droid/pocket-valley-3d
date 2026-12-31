import * as THREE from 'three';
import { V, type TownBuilder } from '../town/craft';
import { FLAME } from '../town/surfaces';
import { ball, bark, board, CUP, cup, dim, hide, honey, IRON, limb, mix, nutDoor, oaken, paint, polar, ROPE, TAU, wavy, type Tone } from './villageKit';

/** Small things that lie about everywhere in Acornwick: nuts of four kinds, jars, sacks, boxes, barrels, lanterns. */

const HONEY2: Tone = [0.40, 0.26, 0.12];
export type NutKind = 'acorn' | 'hazel' | 'walnut' | 'chestnut';
const PLAINNUT: Record<NutKind, [Tone, Tone]> = { acorn: [[0.52, 0.29, 0.09], [0.30, 0.19, 0.09]], hazel: [[0.58, 0.42, 0.22], [0.52, 0.29, 0.11]], walnut: [[0.44, 0.30, 0.15], [0.52, 0.36, 0.19]], chestnut: [[0.52, 0.34, 0.18], [0.30, 0.095, 0.035]] };
/** A nut from afar: eight faces, two colours. */
function gem(b: TownBuilder, s: number, low: Tone, high: Tone): void {
  for (const [y, c] of [[-s * 1.15, low], [s * 1.15, high]] as const) { b.wear(paint(c, 0.6)); for (let i = 0; i < 4; i++) { const p = polar((i / 4) * TAU, s, 0), q = polar(((i + 1) / 4) * TAU, s, 0), t = V(0, y, 0), m = (v: THREE.Vector3): THREE.Vector3 => v.clone().add(p.clone().add(q).multiplyScalar(0.12)).normalize(); for (const v of y > 0 ? [p, q, t] : [q, p, t]) b.vertex(v, m(v), 0, 0); } }
}
/** One nut, `s` in radius, its middle at the origin; it lies on its side as far as `tip` says (radians). */
export function nut(b: TownBuilder, kind: NutKind, s: number, tip: number, k = 1): void {
  const v = k * (b.fine ? 0.80 : 1.15) * (0.82 + b.rnd() * 0.36), f = b.fine && s > 0.07, n = f ? (s > 0.1 ? 10 : 7) : 5;
  if (!b.fine) { b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tip, b.rnd() * 6, tip * 0.6)), () => gem(b, s, dim(PLAINNUT[kind][0], v), dim(PLAINNUT[kind][1], v))); return; }
  b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tip, b.rnd() * 6, tip * 0.6)), () => {
    if (kind === 'acorn') {
      b.wear(paint(dim([0.40, 0.205, 0.055], v), 0.52)).lathe(0, 0, f ? [[0.001, -s * 1.42], [s * 0.10, -s * 1.28], [s * 0.60, -s * 0.94], [s * 0.86, -s * 0.30], [s * 0.76, s * 0.4]] : [[0.001, -s * 1.4], [s * 0.76, -s * 0.6], [s * 0.8, s * 0.3]], n);
      b.wear(paint(dim([0.215, 0.125, 0.055], v), 0.95)).lathe(0, 0, f ? [[s * 0.7, s * 0.12], [s * 0.98, s * 0.16], [s * 0.86, s * 0.62], [s * 0.18, s * 0.96], [s * 0.10, s * 1.32]] : [[s * 0.98, s * 0.15], [s * 0.72, s * 0.75], [0.001, s * 1.0]], n);
    } else if (kind === 'hazel') {
      b.wear(paint(dim([0.44, 0.235, 0.085], v), 0.55)).lathe(0, 0, f ? [[s * 0.62, -s * 0.62], [s * 0.96, -s * 0.10], [s * 0.66, s * 0.70], [0.001, s * 1.12]] : [[s * 0.5, -s * 0.7], [s * 0.95, 0], [0.001, s * 1.1]], n);
      b.wear(paint(dim([0.55, 0.40, 0.23], v), 0.9)).lathe(0, 0, [[0.001, -s * 0.86], [s * 0.42, -s * 0.80], [s * 0.64, -s * 0.60]], n);
    } else if (kind === 'chestnut') {
      const c = dim([0.215, 0.062, 0.022], v); b.within(new THREE.Matrix4().makeScale(1.08, 0.94, 0.82), () => { b.wear(paint(c, 0.50)).lathe(0, 0, f ? [[s * 0.60, -s * 0.52], [s * 0.98, 0], [s * 0.62, s * 0.70], [0.001, s * 1.06]] : [[s * 0.6, -s * 0.5], [s * 0.98, 0.1 * s], [0.001, s * 1.05]], n); b.wear(paint(dim([0.52, 0.36, 0.20], v), 0.92)).lathe(0, 0, [[0.001, -s * 0.74], [s * 0.42, -s * 0.66], [s * 0.61, -s * 0.51]], n); });
    } else {
      // two halves with a seam that stands out, wrinkled all over
      const N = f ? 10 : 6, M = f ? 5 : 3; hide(b, Array.from({ length: N + 1 }, (_, i) => Array.from({ length: M + 1 }, (_v, j) => { const a = ((i % N) / N) * TAU, t = (j / M) * Math.PI, seam = 1 + 0.10 * Math.max(0, Math.cos(a * 2)) ** 8, wr = f ? 1 + 0.07 * Math.sin(a * 5 + j * 2.2) * Math.sin(t) : 1; return polar(a, Math.max(0.001, Math.sin(t) * s * 0.94 * seam * wr), -Math.cos(t) * s * 1.06 * (1 + 0.10 * (j === M ? 1 : 0))); })), paint(dim([0.40, 0.265, 0.130], v), 0.85), (i, j) => 0.86 + 0.24 * ((i + j) % 2));
    }
  });
}
/** A round slice of a branch, lying down. */
export function slice(b: TownBuilder, x: number, z: number, r: number, h: number, flat = 1): void {
  b.within(new THREE.Matrix4().makeScale(1, 1, flat).setPosition(x, 0, z), () => { b.wear(bark(b, 1.3, 0.2)).lathe(0, 0, [[r, -0.05], [r * 1.02, h * 0.6], [r * 0.98, h]], 18); const rings = b.fine ? 7 : 2; for (let k = 0; k < rings; k++) b.wear(oaken(b, [0.44, 0.29, 0.14], k % 2 ? 0.8 : 1.08, 0.1)).lathe(0, 0, [[r * 0.98 * (1 - k / rings), h], [Math.max(0.001, r * 0.98 * (1 - (k + 1) / rings)), h]], 18); });
}
/** An acorn with a light in it, on a hook. */
export function lampOn(b: TownBuilder, x: number, y: number, z: number, s = 0.17): void {
  b.wear(bark(b, 1.3, 0)); limb(b, [[x - 0.12, y + 0.06, z - 0.16, 0.035], [x + 0.02, y + 0.20, z + 0.02, 0.030], [x + 0.10, y + 0.24, z + 0.22, 0.024], [x + 0.08, y + 0.18, z + 0.30, 0.014]], 6, 3);
  lightNut(b, x + 0.09, y - s * 1.4, z + 0.27, s, y + 0.20);
}
/** The lantern of Acornwick: an acorn of honey glass under its own cup, on a cord up to `hang`. */
export function lightNut(b: TownBuilder, x: number, y: number, z: number, s: number, hang: number): void {
  b.wear({ layer: FLAME, tint: [0.98, 0.52, 0.13], weather: 0 }).lathe(x, z, [[0.001, y - s * 1.22], [s * 0.10, y - s * 1.12], [s * 0.45, y - s * 0.86], [s * 0.80, y - s * 0.35], [s * 0.88, y + s * 0.15], [s * 0.80, y + s * 0.5]], 14);
  if (b.fine) { b.wear(bark(b, 0.9, 0)); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3, p = (q: number, h: number): THREE.Vector3 => V(x + Math.sin(a) * q * s, y + h * s, z + Math.cos(a) * q * s); for (const [q, w] of [[[0.90, 0.5], [0.94, 0.1]], [[0.94, 0.1], [0.84, -0.38]], [[0.84, -0.38], [0.46, -0.92]], [[0.46, -0.92], [0.05, -1.24]]] as const) b.pole(p(q[0], q[1]), p(w[0], w[1]), s * 0.05, s * 0.05, 4, false); } ball(b, x, y - s * 1.28, z, s * 0.11, 8); }
  if (!b.fine) b.wear(paint(dim(CUP, 1.25), 0.9)).lathe(x, z, [[s * 0.80, y + s * 0.36], [s * 1.18, y + s * 0.26], [s * 1.12, y + s * 0.62], [s * 0.66, y + s * 0.98], [0.001, y + s * 1.10]], 9);
  else b.moved(x, y, z, 0, () => cup(b, s * 1.12, s * 0.34, s * 1.02, dim(CUP, 1.2), { rows: b.fine ? 5 : 2, stem: 0, inner: 0.8, weather: 0 }));
  b.wear(ROPE).pole(V(x, y + s, z), V(x, hang, z), 0.012, 0.012, 5, false);
  b.lights.push(b.world(V(x, y, z)));
}
/** A jar with something in it, its lid a piece of cloth. */
export function jar(b: TownBuilder, x: number, y: number, z: number, r: number, h: number, c: Tone, lid: Tone): void {
  if (!b.fine) { b.wear(paint(c, 0.6)).box(x, y + h * 0.42, z, r * 1.7, h * 0.84, r * 1.7, 'yzY').wear(paint(lid, 0.9)).box(x, y + h * 0.92, z, r * 1.9, h * 0.18, r * 1.9, 'yz'); return; }
  b.wear(paint(mix(c, [0.55, 0.55, 0.5], 0.12), 0.5)).lathe(x, z, [[r * 0.8, y], [r, y + h * 0.12], [r, y + h * 0.70], [r * 0.74, y + h * 0.84]], 8); b.wear(paint(lid, 0.9)).lathe(x, z, [[r * 1.12, y + h * 0.80], [r * 0.80, y + h * 0.97], [0.001, y + h * 1.03]], 8);
}
/** A sack of sacking, open at the top and full of `kind`. */
export function sack(b: TownBuilder, x: number, z: number, s: number, kind: NutKind, k = 1): void {
  b.moved(x, 0, z, b.rnd() * 6, () => {
    const n = b.fine ? 22 : 8, line = [[0.40, -0.02], [0.52, 0.10], [0.53, 0.36], [0.45, 0.62], [0.42, 0.70], [0.50, 0.80], [0.47, 0.83], [0.38, 0.72]] as const;
    hide(b, Array.from({ length: n + 1 }, (_, i) => line.map(([r, y], j) => polar(((i % n) / n) * TAU, r * s * (1 + 0.045 * Math.sin((i % n) * 2.2 + j)), y * s))), paint(dim([0.42, 0.31, 0.17], k), 0.97), (i, j) => (j > 4 && j < 7 ? 1.15 : 0.92) + 0.08 * (i % 2)); b.wear(paint([0.15, 0.09, 0.045], 1)).lathe(0, 0, [[0.42 * s, 0.66 * s], [0.001, 0.70 * s]], 10);
    const m = b.fine ? 10 : 3; for (let i = 0; i < m; i++) { const a = i * 2.4, q = 0.35 * s * Math.sqrt((i + 0.3) / m); b.moved(Math.sin(a) * q, 0.68 * s + (0.35 * s - q) * 0.25, Math.cos(a) * q, a, () => nut(b, kind, s * (b.fine ? 0.115 : 0.19), 0.6 + b.rnd())); }
  });
}
/** A box of thin boards. */
export function crate(b: TownBuilder, x: number, z: number, y: number, w: number, h: number, d: number, turn = 0, fill?: Tone): void {
  b.moved(x, y, z, turn, () => { const n = b.fine ? 3 : 1; for (let i = 0; i < n; i++) { const yy = (h * (i + 0.5)) / n, t = h / n - (b.fine ? 0.02 : 0); for (const s of [-1, 1]) { b.wear(board(b, HONEY2)).box(0, yy, (s * d) / 2, w, t, 0.025); b.wear(board(b, HONEY2)).box((s * w) / 2, yy, 0, 0.025, t, d); } } b.wear(paint(fill ?? [0.10, 0.062, 0.03], 0.95)).box(0, h * (fill ? 0.80 : 0.4), 0, w - 0.03, 0.02, d - 0.03, 'xXyzZ'); });
}
export const heapIn = (b: TownBuilder, x: number, y: number, z: number, w: number, d: number, kind: NutKind): void => { for (let k = 0; k < (b.fine ? 14 : 4); k++) b.moved(x + (b.rnd() * 2 - 1) * w, y + b.rnd() * 0.10, z + (b.rnd() * 2 - 1) * d, b.rnd() * 6, () => nut(b, kind, b.fine ? 0.10 : 0.16, b.rnd() * 2)); };
export function barrel(b: TownBuilder, x: number, z: number, r: number, h: number): void {
  b.wear(honey(b, 0.8)).lathe(x, z, Array.from({ length: 7 }, (_, i) => [r * (0.80 + 0.20 * Math.sin(Math.PI * (i / 6))), h * (i / 6)] as [number, number]), 18); b.wear(honey(b, 0.6)).lathe(x, z, [[r * 0.8, h], [r * 0.72, h], [r * 0.72, h - 0.06], [0.001, h - 0.06]], 18); b.wear(IRON); for (const t of [0.10, 0.30, 0.70, 0.90]) { const q = r * (0.80 + 0.20 * Math.sin(Math.PI * t)) + 0.012; b.lathe(x, z, [[q, h * t - 0.03], [q, h * t + 0.03]], 18); }
}
/** Roots and bark round the door, standing out from the shell as far as z. */
export function porch(b: TownBuilder, r: number, z: number, deep: number, c: Tone, lamp = true): void {
  const n = b.fine ? 26 : 10, k = b.fine ? 6 : 2, R = r * 1.30, cy = r * 1.10;
  hide(b, Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1.28 - 2.56 * (i / n)), w = 1 + 0.035 * wavy(a, 5, 2); return Array.from({ length: k + 1 }, (_v, j) => { const t = j / k, q = R * w * (1.16 - 0.16 * t); return V(Math.sin(a) * q, Math.max(-0.15, cy + Math.cos(a) * q), z - deep + deep * t); }); }), bark(b, 1.25, 0.22), (i, j) => (0.84 + 0.30 * Math.abs(Math.sin(i * 1.9))) * (0.7 + 0.3 * (j / k)));
  b.moved(0, 0, z, 0, () => nutDoor(b, r, c, bark(b, 1.7, 0.05), true));
  { const q0 = r * 1.18, q1 = R * 1.03; const m = b.fine ? 30 : 12; b.wear(bark(b, 1.45, 0.08)); for (let i = 0; i < m; i++) { const a = Math.PI * (1.2 - 2.4 * (i / m)), e = Math.PI * (1.2 - 2.4 * ((i + 1) / m)), p = (x: number, q: number): THREE.Vector3 => V(Math.sin(x) * q, Math.max(0, cy + Math.cos(x) * q), z); b.quad(p(e, q0), p(a, q0), p(a, q1), p(e, q1)); } }
  // a step of a slice of wood and a mat
  slice(b, 0, z + 0.44, r * 0.92, 0.10, 0.52);
  if (lamp) lampOn(b, R + 0.10, cy + r * 0.62, z - 0.12);
}

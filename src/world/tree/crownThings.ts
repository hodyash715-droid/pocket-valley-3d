import * as THREE from 'three';
import { facing } from '../clockwork/kit';
import { cutout, dim, GOLD, limb, oval, paint, polar, ROPE, round, shell, star, TAU } from '../dale/kit';
import type { Tone } from '../desert/structures';
import { ball } from '../park/kit';
import { lantern, V, type Look, type TownBuilder } from '../town/craft';
import { GLASS, OAK } from '../town/surfaces';

/** What the squirrels, a dragon and three kings have left up here. Everything stands at 0,0,0 and looks to +z. */

/** Peeled twigs, honey-coloured like the tree itself. */
export const twig = (k = 1): Look => ({ layer: OAK, metres: 1.5, tint: [1.30 * k, 0.96 * k, 0.60 * k], weather: 0.12 });
const board = (b: TownBuilder, k = 1): Look => { const v = k * (0.82 + b.rnd() * 0.36); return { layer: OAK, metres: 1.7, tint: [1.18 * v, 0.92 * v, 0.62 * v], weather: 0.16 }; };
const tones = (b: TownBuilder, c: Tone, k = 1): Tone => dim(c, k * (b.fine ? 1 : 1.35));
const CLOTH: readonly Tone[] = [[0.50, 0.055, 0.040], [0.66, 0.58, 0.42], [0.60, 0.33, 0.045], [0.040, 0.23, 0.24], [0.30, 0.10, 0.24], [0.10, 0.22, 0.07]];

export const leafGold = (b: TownBuilder): Tone => { const q = b.rnd(), v = (0.66 + b.rnd() * 0.5) * (b.fine ? 1 : 0.9); return q < 0.5 ? [0.60 * v, 0.34 * v, 0.045 * v] : q < 0.72 ? [0.62 * v, 0.215 * v, 0.03 * v] : [0.42 * v, 0.36 * v, 0.055 * v]; };

/** An acorn of `s` metres, point down, hung up or lying: its cup is at the top. */
export function acorn(b: TownBuilder, x: number, y: number, z: number, s: number): void {
  b.moved(x, y, z, b.rnd() * 6, () => {
    b.wear(paint(tones(b, [0.42, 0.205, 0.050]), 0.34)).lathe(0, 0, [[0.001, -0.62 * s], [0.03 * s, -0.56 * s], [0.17 * s, -0.46 * s], [0.29 * s, -0.24 * s], [0.31 * s, 0], [0.29 * s, 0.10 * s]], 14);
    b.wear(paint(tones(b, [0.190, 0.105, 0.040]), 0.92)).lathe(0, 0, [[0.30 * s, -0.02 * s], [0.37 * s, 0.02 * s], [0.36 * s, 0.12 * s], [0.25 * s, 0.25 * s], [0.08 * s, 0.31 * s], [0.03 * s, 0.33 * s], [0.025 * s, 0.52 * s], [0.001, 0.53 * s]], 14);
    if (b.fine) for (let k = 0; k < 34; k++) { const t = (k + 0.5) / 34, a = k * 2.4, r = (0.36 - 0.24 * t * t) * s, y1 = (0.04 + 0.21 * t) * s; b.wear(paint(dim([0.25, 0.145, 0.060], 0.7 + b.rnd() * 0.6), 0.95)).pole(polar(a, r * 0.97, y1), polar(a, r * 1.12, y1 + 0.05 * s), 0.045 * s, 0.012 * s, 4, false); }
  });
}

/** A rail of twigs and rope through points [x, z] at the edge of a bough, `y` the ground at each. */
export function ropeRail(b: TownBuilder, line: readonly (readonly [number, number, number])[]): void {
  const tops: THREE.Vector3[] = [];
  line.forEach(([x, y, z], i) => {
    const lean = (b.rnd() - 0.5) * 0.14, h = 1.06 + b.rnd() * 0.12;
    b.wear(twig(0.86 + b.rnd() * 0.3)); limb(b, [[x, y - 0.35, z, 0.085], [x + lean * 0.3, y + h * 0.5, z + lean * 0.2, 0.066], [x + lean, y + h, z + lean * 0.5, 0.060]], 7, 2);
    ball(b, x + lean, y + h + 0.02, z + lean * 0.5, 0.092, 8, 0.75);
    if (b.fine) for (const q of [0.94, 0.56]) b.wear(ROPE).lathe(x + lean * q * q, z + lean * 0.5 * q, [[0.075, y + h * q - 0.05], [0.094, y + h * q - 0.03], [0.094, y + h * q + 0.02], [0.075, y + h * q + 0.04]], 7);
    tops.push(V(x + lean, y + h, z + lean * 0.5));
    if (i === 0) return;
    for (const [q, sag, r] of [[0.94, 0.15, 0.026], [0.56, 0.11, 0.020]] as const) {
      const n = b.fine ? 7 : 2, a = tops[i - 1].clone(), c = tops[i].clone(); a.y -= (1 - q) * 1.1; c.y -= (1 - q) * 1.1;
      const at = (t: number): THREE.Vector3 => a.clone().lerp(c, t).add(V(0, -4 * sag * t * (1 - t), 0));
      b.wear(ROPE); for (let k = 0; k < n; k++) b.pole(at(k / n), at((k + 1) / n), r, r, 5, false);
    }
  });
}

/** The bridge to the nest: planks from side to side, laid over ropes. It lies along z, `w` wide. */
export function plankBridge(b: TownBuilder, w: number, z0: number, z1: number): void {
  const n = Math.round((z1 - z0) / 0.36), step = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    const z = z0 + (i + 0.5) * step, long = w + 0.5 + b.rnd() * 0.5, off = (b.rnd() - 0.5) * 0.18, turn = (b.rnd() - 0.5) * 0.022;
    b.moved(off, 0, z, turn, () => { b.wear(board(b)); b.box(0, -0.055 + (b.rnd() - 0.5) * 0.012, 0, long, 0.09, step - (b.fine ? 0.045 : 0.03)); });
    if (b.fine) for (const s of [-1, 1]) b.wear(ROPE).pole(V(s * w * 0.42, 0.0, z - step * 0.42), V(s * w * 0.42 + 0.05, 0.0, z + step * 0.42), 0.022, 0.022, 5, false);
  }
  b.wear(ROPE); for (const s of [-1, 1]) b.pole(V(s * w * 0.42, -0.14, z0), V(s * w * 0.42, -0.14, z1), 0.05, 0.05, 6, false);
}

/** A small round door with a frame, a knob and a light over it; `r` its radius. It hangs on a wall that looks to +z. */
export function roundDoor(b: TownBuilder, r: number, c: Tone, light = true): void {
  facing(b, 0, r, 0, () => {
    b.wear(twig(0.92)).lathe(0, 0, [[r * 1.02, -0.3], [r * 1.26, -0.3], [r * 1.28, 0.10], [r * 1.18, 0.17], [r * 1.02, 0.13], [r * 0.98, 0.0]], 28);
    b.wear(paint(tones(b, c), 0.62)).lathe(0, 0, [[r, 0.045], [0.001, 0.05]], 28);
  });
  if (b.fine) {
    b.wear(paint(dim(c, 0.35), 0.8)); for (let i = -3; i <= 3; i++) { const x = (i / 4) * r, h = Math.sqrt(r * r - x * x) * 0.97; b.box(x, r, 0.052, 0.022, h * 2, 0.012, 'z'); }
    b.wear(paint([0.10, 0.075, 0.045], 0.5)); for (const s of [-0.5, 0.5]) b.box(-r * 0.16, r + s * r, 0.064, r * 1.36, 0.075, 0.03, 'z');
  }
  b.wear(GOLD); ball(b, r * 0.56, r * 0.96, 0.11, 0.062, 10);
  b.wear(board(b, 0.9)).box(0, -0.06, 0.28, r * 1.7, 0.13, 0.62);
  if (light) lantern(b, r * 1.62, r * 1.72, 0.34, 0.34);
}
/** A little round window with a cross in it. */
export function roundWindow(b: TownBuilder, r: number, lit = 0.9): void {
  facing(b, 0, 0, 0, () => { b.wear(twig(0.95)).lathe(0, 0, [[r * 0.98, -0.2], [r * 1.30, -0.2], [r * 1.30, 0.08], [r * 0.98, 0.08], [r * 0.95, 0]], 18); });
  b.wear({ layer: GLASS, metres: b.rnd() * 6, tint: [lit, lit, lit], weather: 0 });
  const n = b.fine ? 18 : 8, at = (i: number): THREE.Vector3 => V(Math.cos((i / n) * TAU) * r, Math.sin((i / n) * TAU) * r, 0.02), put = (p: THREE.Vector3): void => b.vertex(p, V(0, 0, 1), p.x / r / 2 + 0.5, p.y / r / 2 + 0.5);
  for (let i = 0; i < n; i++) { put(V(0, 0, 0.02)); put(at(i)); put(at(i + 1)); }
  b.panes.push({ at: b.world(V(0, 0, 0.15)), before: b.world(V(0, 0, 1.15)), lit: lit * r * 2 });
  b.wear(twig(0.8)).box(0, 0, 0.045, 0.045, r * 2, 0.04, 'z').box(0, 0, 0.045, r * 2, 0.045, 0.04, 'z');
}

/** Washing on a line from a to c: squirrels wear small things. */
export function washing(b: TownBuilder, a: THREE.Vector3, c: THREE.Vector3, sag: number): void {
  const p = (t: number): THREE.Vector3 => a.clone().lerp(c, t).add(V(0, -4 * sag * t * (1 - t), 0)), n = b.fine ? 20 : 6, long = a.distanceTo(c);
  for (let i = 0; i < n; i++) b.wear(ROPE).pole(p(i / n), p((i + 1) / n), 0.016, 0.016, 5, false);
  let at = 0.35;
  for (let i = 0; at < long - 1; i++) {
    const kind = (i * 7 + 2) % 4, w = [0.62, 1.30, 0.34, 0.80][kind], h = [0.62, 0.95, 0.46, 0.36][kind], t0 = at / long, t1 = (at + w) / long, u = tones(b, CLOTH[(i * 2 + (i % 3)) % 6]), v = tones(b, CLOTH[(i * 5 + 1) % 6]), m = b.fine ? 8 : 3, q0 = p(t0), q1 = p(t1);
    const wide = (y: number): number => (kind === 0 ? (y > 0.62 ? 1.45 : 0.82) : kind === 2 ? 0.8 + 0.4 * (1 - y) : 1); // a shirt has sleeves, a sock a foot
    b.cloth(Array.from({ length: m + 1 }, (_, x) => Array.from({ length: m + 1 }, (_v, y) => { const f = y / m; return q0.clone().lerp(q1, 0.5 + (x / m - 0.5) * wide(f)).add(V(0, -h * (1 - f), 0)); })), (x, y) => (kind === 1 ? (x >> 1) % 2 ? u : v : kind === 0 && Math.abs(y - m * 0.4) < 1 ? v : u) as Tone, 0.05, (_x, y) => 1 - y / m);
    if (b.fine) for (const q of [q0, q1]) b.wear(twig(1.1)).box(q.x, q.y - 0.02, q.z, 0.03, 0.13, 0.03);
    at += w + 0.24 + b.rnd() * 0.3;
  }
}

/** A look-out: a barrel on a bare twig, with a ladder, a spyglass and a pennant. */
export function lookout(b: TownBuilder, h: number): void {
  b.wear(twig(0.95)); limb(b, [[0, -0.8, 0, 0.42], [0.10, h * 0.35, 0, 0.30], [-0.06, h * 0.75, 0.04, 0.25], [0, h, 0, 0.23], [0.05, h + 3.0, 0, 0.10], [0.0, h + 4.4, 0, 0.05]], 10, 3);
  const n = 14, w = 1.0;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, q = V(Math.sin(a), 0, Math.cos(a)); b.wear(board(b)); b.timber(q.clone().multiplyScalar(w * 0.86).add(V(0, h - 0.05, 0)), q.clone().multiplyScalar(w).add(V(0, h + 0.5, 0)), q, TAU / n - 0.02, 0.05); b.timber(q.clone().multiplyScalar(w).add(V(0, h + 0.48, 0)), q.clone().multiplyScalar(w * 0.92).add(V(0, h + 1.05, 0)), q, TAU / n - 0.02, 0.05); }
  b.wear(paint([0.16, 0.10, 0.05], 0.6)); for (const [y, r] of [[h + 0.14, w * 0.93], [h + 0.84, w * 0.985]] as const) b.lathe(0, 0, [[r, y], [r + 0.03, y], [r + 0.03, y + 0.09], [r, y + 0.09]], n);
  b.wear(board(b)).lathe(0, 0, [[w * 0.9, h - 0.06], [0.001, h + 0.02]], n); b.lathe(0, 0, [[0.001, h - 0.12], [w * 0.9, h - 0.08]], n);
  for (const a of [0.4, 2.5, 4.6]) b.wear(twig(0.8)).pole(polar(a, 0.24, h - 1.2), polar(a, w * 0.8, h - 0.08), 0.05, 0.05, 6, false);
  // the ladder, on the side of the bough
  for (const s of [-1, 1]) b.wear(twig()).pole(V(s * 0.24, 0, 0.98), V(s * 0.20, h + 0.55, 1.05), 0.042, 0.035, 6, false);
  for (let y = 0.35; y < h + 0.4; y += b.fine ? 0.36 : 0.8) b.wear(twig(0.9)).pole(V(-0.25, y, 1.02), V(0.25, y, 1.02), 0.026, 0.026, 5, false);
  // the spyglass looks out over the leaves
  b.wear(paint([0.70, 0.44, 0.145], 0.32)).pole(V(-0.62, h + 1.10, -0.70), V(-0.95, h + 1.24, -1.25), 0.055, 0.075, 10).pole(V(-0.50, h + 1.05, -0.50), V(-0.64, h + 1.11, -0.73), 0.040, 0.048, 10);
  b.wear(twig()).pole(V(-0.62, h + 0.95, -0.72), V(-0.64, h + 1.10, -0.74), 0.03, 0.03, 6);
  const c = tones(b, [0.60, 0.33, 0.045]), m = b.fine ? 9 : 3; b.cloth(Array.from({ length: m + 1 }, (_, x) => [V(0.04 + (x / m) * 1.5, h + 3.55 + (x / m) * 0.33, 0), V(0.04 + (x / m) * 1.5, h + 4.25 - (x / m) * 0.33, 0)]), () => c, 0.13, (x) => x / m);
  // a lantern for the late watch
  lantern(b, 0.0, h + 1.62, 0.52, 0.34);
}

/** Leaves on a string that hangs from a bough: `long` metres down from the origin. */
export function garland(b: TownBuilder, long: number): void {
  const n = Math.round(long * (b.fine ? 9 : 4)), dx = (b.rnd() - 0.5) * 0.3;
  b.wear(ROPE).pole(V(0, 0.1, 0), V(dx, -long, 0), 0.014, 0.008, 4, false);
  for (let i = 0; i < n; i++) { const t = (i + 0.6) / n, a = i * 2.4; b.leaf(V(dx * t + Math.sin(a) * 0.10, -t * long, Math.cos(a) * 0.10), V(Math.sin(a), 0.35, Math.cos(a)).normalize(), (b.fine ? 0.26 : 0.40) * (1.1 - t * 0.4), leafGold(b), Math.PI + (b.rnd() - 0.5)); }
}

// ------------------------------------------------------------------------------------------------
// The Topmost Nest
// ------------------------------------------------------------------------------------------------

/** A cushion of moss, `r` wide. */
export function cushion(b: TownBuilder, r: number): void {
  const n = b.fine ? 26 : 12, m = b.fine ? 7 : 3, c: Tone = b.fine ? [0.130, 0.092, 0.007] : [0.42, 0.36, 0.08];
  const rows = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => { const a = ((i % n) / n) * TAU, t = j / m, w = r * (1 - t ** 2.6) * (1 + 0.07 * Math.sin(a * 5 + 1) + 0.04 * Math.sin(a * 11)); return V(Math.sin(a) * w, -0.35 + (0.35 + r * 0.36) * Math.sin((t * Math.PI) / 2) + (j && j < m ? 0.025 * Math.sin(a * 9 + j * 4) : 0), Math.cos(a) * w); }));
  b.wear(paint(c, 0.97)).skin(rows);
  if (b.fine) for (let k = 0; k < 620; k++) { const a = b.rnd() * TAU, t = Math.sqrt(b.rnd()) * 0.98, y = r * 0.36 * Math.sqrt(1 - t ** 3), g = 0.7 + b.rnd() * 0.8; b.leaf(V(Math.sin(a) * r * t, y + 0.02, Math.cos(a) * r * t), V(Math.sin(a) * t, 0.7, Math.cos(a) * t).normalize(), 0.10, [0.200 * g, 0.140 * g, 0.008 * g]); }
}
/** The band of a crown with points, `r` wide: the look, how many points, how high they are. */
function band(b: TownBuilder, r: number, look: Look, points: number, h: number, low: number): void {
  const n = b.fine ? points * 8 : points * 2, rows: THREE.Vector3[][] = [], back: THREE.Vector3[][] = [];
  for (let i = 0; i <= n; i++) {
    const a = ((i % n) / n) * TAU, t = Math.abs(((i / n) * points) % 1 - 0.5) * 2, top = low + (h - low) * (1 - Math.min(1, (1 - t) * 1.15)) ** 1.5, out = (y: number): number => r * (1 + 0.13 * (y / h) ** 1.4), line = [0, 0.10 * h, 0.16 * h, top * 0.5 + 0.08 * h, top];
    rows.push(line.map((y, j) => polar(a, out(y) + (j === 1 ? 0.03 * r : 0), y))); back.push(line.map((y) => polar(a, out(y) - 0.05 * r, y)).reverse());
  }
  b.wear(look).skin(rows).skin(back);
}
/** The crown of the king of dragons: old gold, with a stone as red as a flame. */
export function dragonCrown(b: TownBuilder, r: number): void {
  const gold: Look = { ...GOLD, tint: b.fine ? [0.82, 0.50, 0.12] : [0.95, 0.66, 0.20], rough: 0.24 }, plate: Look = paint(b.fine ? [0.86, 0.400, 0.020] : [0.95, 0.62, 0.14], 0.5);
  band(b, r, plate, 7, r * 1.05, r * 0.42);
  round(b, r * 1.14, 7, () => { b.wear(gold); ball(b, 0, r * 1.09, 0, r * 0.075, 10); }, 0);
  b.wear(gold).lathe(0, 0, [[r * 1.02, 0], [r * 1.07, 0.03 * r], [r * 1.07, 0.09 * r], [r * 1.02, 0.12 * r]], 36);
  // the stone, in a setting of its own on the front
  const gem = (s: number, c: Tone): void => { b.wear(paint(c, 0.08)).lathe(0, 0, [[0.001, -0.10 * s], [0.26 * s, 0], [0.18 * s, 0.13 * s], [0.001, 0.15 * s]], 6, { smooth: false }); };
  b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.1).setPosition(0, r * 0.40, r * 1.05), () => { b.wear(gold).lathe(0, 0, [[0.22 * r, -0.04 * r], [0.27 * r, 0.03 * r], [0.22 * r, 0.06 * r]], 18); gem(r * 0.85, [0.88, 0.055, 0.012]); });
  round(b, r * 1.04, 6, (_a, i) => { if (i !== 0) b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, r * 0.27, 0), () => gem(r * 0.40, i % 2 ? [0.90, 0.28, 0.02] : [0.80, 0.05, 0.02])); });
}
/** The crown of the king of sharks: coral, with pearls. */
export function sharkCrown(b: TownBuilder, r: number): void {
  const coral = (k: number): Look => paint(tones(b, [0.74 * k, 0.150 * k, 0.095 * k]), 0.55), pearl: Look = paint([0.80, 0.74, 0.68], 0.5);
  b.wear(coral(0.9)).lathe(0, 0, [[r * 0.92, 0], [r * 1.08, 0.02 * r], [r * 1.12, 0.13 * r], [r * 1.05, 0.25 * r], [r * 0.94, 0.23 * r], [r * 0.90, 0.06 * r]], 30);
  round(b, r * 1.0, 9, (_a, i) => { const h = r * (i % 2 ? 0.72 : 1.05); b.wear(coral(0.9 + b.rnd() * 0.3)); limb(b, [[0, r * 0.12, 0, r * 0.105], [r * 0.04, h * 0.5, r * 0.05, r * 0.085], [-r * 0.03, h, r * 0.15, r * 0.05]], 8, 2); for (const s of [-1, 1]) { limb(b, [[r * 0.02, h * 0.46, r * 0.05, r * 0.07], [s * r * 0.17, h * 0.70, r * 0.09, r * 0.055], [s * r * 0.20, h * 0.92, r * 0.13, r * 0.032]], 6, 2); } b.wear(pearl); ball(b, -r * 0.03, h + r * 0.05, r * 0.16, r * (i % 2 ? 0.06 : 0.085), 12); });
  b.wear(pearl); round(b, r * 1.12, b.fine ? 26 : 10, () => ball(b, 0, r * 0.13, 0, r * 0.062, 8));
  b.wear(paint(tones(b, [0.70, 0.42, 0.26]), 0.4)); b.within(new THREE.Matrix4().makeRotationX(-0.15).setPosition(0, r * 0.20, r * 1.10), () => { for (let k = -3; k <= 3; k++) limb(b, [[0, 0, 0.02, r * 0.03], [Math.sin(k * 0.34) * r * 0.20, Math.cos(k * 0.34) * r * 0.22, 0.05, r * 0.062], [Math.sin(k * 0.34) * r * 0.34, Math.cos(k * 0.34) * r * 0.38, 0.03, r * 0.05]], 7, 2); });
}
/** A flower with `n` petals, looking to +z. */
export function flower(b: TownBuilder, s: number, c: Tone, n = 6): void {
  for (const [k, z, t] of [[1, 0, 0], [0.66, 0.05, 0.5]] as const) for (let i = 0; i < n; i++) { const a = ((i + t) / n) * TAU, u = V(Math.sin(a), Math.cos(a), 0), v = V(Math.cos(a), -Math.sin(a), 0), l = s * k, p0 = u.clone().multiplyScalar(l * 0.1).setZ(z * s), p1 = u.clone().multiplyScalar(l * 0.62).addScaledVector(v, l * 0.30).setZ((z + 0.12) * s), p2 = u.clone().multiplyScalar(l * 1.05).setZ((z + 0.06) * s), p3 = u.clone().multiplyScalar(l * 0.62).addScaledVector(v, -l * 0.30).setZ((z + 0.12) * s), q = tones(b, c, 0.8 + b.rnd() * 0.35); for (const [e, g] of [[p0, 0.6], [p1, 1], [p2, 1.15], [p0, 0.6], [p2, 1.15], [p3, 1]] as const) b.softVertex(e, V(0, 0.15, 1), 0, 0, dim(q, g), 0.004, 0, a, 1); }
  b.wear(paint(tones(b, [0.70, 0.40, 0.04]), 0.8)); ball(b, 0, 0, 0.07 * s, 0.16 * s, 8, 1);
}
/** The crown of the king of cacti: a plaited ring full of flowers. */
export function flowerCrown(b: TownBuilder, r: number): void {
  for (const k of [0, 1, 2]) { const n = b.fine ? 40 : 14; b.wear(paint(tones(b, [[0.085, 0.165, 0.045], [0.13, 0.21, 0.05], [0.16, 0.14, 0.05]][k] as Tone), 0.8)); const at = (i: number): THREE.Vector3 => { const a = (i / n) * TAU, q = a * 7 + (k * TAU) / 3; return polar(a, r + Math.cos(q) * r * 0.10, r * 0.16 + Math.sin(q) * r * 0.10); }; for (let i = 0; i < n; i++) b.pole(at(i), at(i + 1), r * 0.075, r * 0.075, 6, false); }
  const C: readonly Tone[] = [[0.80, 0.070, 0.24], [0.88, 0.46, 0.05], [0.86, 0.72, 0.62], [0.78, 0.12, 0.06], [0.62, 0.10, 0.42]];
  round(b, r * 1.10, b.fine ? 17 : 11, (_a, i) => { const big = i % 3 === 0; b.within(new THREE.Matrix4().makeRotationX(-0.55 - 0.3 * b.rnd()).setPosition(0, r * (0.20 + 0.10 * b.rnd() + (big ? 0.16 : 0)), 0), () => flower(b, r * (big ? 0.36 : 0.24), C[(i * 3) % 5])); });
  round(b, r * 1.02, b.fine ? 40 : 14, () => b.leaf(V(0, r * (0.05 + 0.3 * b.rnd()), 0.06 * r), V(0, 0.5, 1).normalize(), r * 0.24, tones(b, [0.075, 0.16, 0.035]), b.rnd() * 6));
  // three tall blossoms where other crowns have points
  for (const [a, h] of [[-0.62, 0.86], [0, 1.12], [0.62, 0.86]] as const) { const p = polar(a, r * 1.02, 0); b.wear(paint(tones(b, [0.10, 0.18, 0.05]), 0.8)); limb(b, [[p.x, r * 0.2, p.z, r * 0.05], [p.x * 1.04, h * r * 0.6, p.z * 1.04, r * 0.045], [p.x * 1.1, h * r, p.z * 1.1, r * 0.05]], 7, 2); b.moved(p.x * 1.14, h * r, p.z * 1.14, a, () => flower(b, r * 0.40, C[a === 0 ? 0 : 1], 8)); }
}

/** Half an egg as big as a hut, broken open: `r` wide, its jagged rim `h` high. */
export function eggHalf(b: TownBuilder, r: number, h: number, c: Tone): void {
  const n = b.fine ? 44 : 14, m = b.fine ? 9 : 4, lot = Array.from({ length: n }, () => b.rnd()), top = (i: number): number => h * (0.80 + 0.34 * lot[i % n] * (i % 2 ? 1 : 0.3) + 0.10 * Math.sin(((i % n) / n) * TAU * 2));
  const at = (i: number, j: number, k: number): THREE.Vector3 => { const a = ((i % n) / n) * TAU, y = (j / m) * top(i), t = Math.min(1, y / (r * 2.5)), q = r * Math.sqrt(Math.max(0.0, 1 - (1 - 2 * t) ** 2)) * k * (1 - 0.12 * t); return V(Math.sin(a) * Math.max(q, 0.02), y + (1 - k) * 0.6, Math.cos(a) * Math.max(q, 0.02)); };
  const rows = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => at(i, j, 1))), inner = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => at(i, m - j, 0.965)));
  b.wear(shell(c, b.fine ? 1 : 1.2)).skin(rows); b.wear(shell([0.60, 0.52, 0.40], 1.1)).skin(inner);
  for (let i = 0; i < n; i++) b.quad(at(i, m, 1), at(i + 1, m, 1), at(i + 1, m, 0.965), at(i, m, 0.965));
  if (b.fine) for (let k = 0; k < 40; k++) { const a = b.rnd() * TAU, i = Math.floor((a / TAU) * n), j = 1 + b.rnd() * (m - 2), p = at(i, j, 1.0), nn = V(p.x, (j / m - 0.45) * r, p.z).normalize(), s = 0.05 + 0.13 * b.rnd() ** 2 * r, u = V(nn.z, 0, -nn.x).normalize(), v = nn.clone().cross(u); b.wear(paint(dim(c, 0.42), 0.6)); const q = (e: number): THREE.Vector3 => p.clone().addScaledVector(nn, 0.022).addScaledVector(u, Math.cos(e) * s).addScaledVector(v, Math.sin(e) * s * 1.2); for (let e = 0; e < 8; e++) { b.vertex(p.clone().addScaledVector(nn, 0.024), nn, 0, 0); b.vertex(q((e / 8) * TAU), nn, 1, 0); b.vertex(q(((e + 1) / 8) * TAU), nn, 0, 1); } }
}
/** A splinter of shell that lies about. */
export function eggBit(b: TownBuilder, s: number, c: Tone): void {
  const n = 7, p = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, q = s * (0.55 + 0.6 * b.rnd()); return V(Math.sin(a) * q, 0.10 * s + 0.22 * q * q / s, Math.cos(a) * q); }), m = V(0, 0.03, 0);
  for (let i = 0; i < n; i++) { const a = p[i], d = p[(i + 1) % n]; b.wear(shell([0.60, 0.52, 0.40], 1.1)); for (const v of [m, a, d]) b.vertex(v, V(0, 1, 0), v.x, v.z); b.wear(shell(c)); for (const v of [m, d, a]) b.vertex(v.clone().add(V(0, -0.02, 0)), V(0, -1, 0), v.x, v.z); }
}

/** A knitted blanket of `w` by `d` metres that lies over whatever is there: `y(x, z)` = the ground under it. */
export function blanket(b: TownBuilder, w: number, d: number, y: (x: number, z: number) => number, k: number): void {
  const n = b.fine ? 22 : 7, m = b.fine ? 16 : 5, u = tones(b, CLOTH[k % 6]), v = tones(b, CLOTH[(k + 2) % 6]), c = tones(b, CLOTH[1]), at = (i: number, j: number): THREE.Vector3 => { const x = (i / n - 0.5) * w * (1 + 0.03 * Math.sin(j * 1.3)), z = (j / m - 0.5) * d * (1 + 0.03 * Math.sin(i * 0.9)); return V(x, y(x, z) + 0.12 + 0.055 * Math.max(0, Math.sin(x * 3.1 + z * 1.3 + k)) + 0.03 * Math.sin(z * 5 + k), z); };
  b.cloth(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => at(i, m - j))), (i, j) => { const q = Math.floor((i / n) * 7), p = Math.floor((j / m) * 5); return (q % 2 && p % 2 ? c : (q + p) % 2 ? v : u) as Tone; }, 0, () => 0);
  if (b.fine) for (const i of [0, n]) for (let j = 0; j < 24; j++) { const p = at(i, 0).lerp(at(i, m), (j + 0.5) / 24); b.wear(paint(c, 0.95)).pole(p, p.clone().add(V((i ? 1 : -1) * 0.15, -0.03, (b.rnd() - 0.5) * 0.05)), 0.014, 0.018, 4, false); }
}

/** What a small dragon plays with: a wooden dragon on wheels. */
export function toyDragon(b: TownBuilder): void {
  const red = paint(tones(b, [0.58, 0.075, 0.035]), 0.4), yellow = paint(tones(b, [0.72, 0.42, 0.05]), 0.42), line: [number, number][] = [[-1.05, 0.62], [-0.78, 0.50], [-0.55, 0.38], [0.45, 0.38], [0.62, 0.62], [0.80, 0.90], [1.10, 0.92], [1.16, 1.06], [0.98, 1.24], [0.82, 1.42], [0.76, 1.22], [0.58, 1.16], [0.42, 0.98], [0.18, 0.92], [0.02, 1.08], [-0.14, 0.90], [-0.30, 1.0], [-0.44, 0.80], [-0.62, 0.86], [-0.78, 0.68]];
  b.moved(0, 0, 0, 0, () => cutout(b, line, 0.05, 0.68, -0.14, 0.14, red, true));
  for (const s of [-1, 1]) { b.moved(-0.05, 0.86, s * 0.15, 0, () => b.within(new THREE.Matrix4().makeRotationX(s * 0.5), () => cutout(b, [[-0.36, 0], [0.24, 0], [0.12, 0.42], [-0.10, 0.36], [-0.24, 0.66], [-0.52, 0.62]], -0.12, 0.25, -0.025, 0.025, yellow, true))); b.wear(paint([0.9, 0.86, 0.74], 0.4)).pole(V(0.92, 1.10, s * 0.13), V(0.92, 1.10, s * 0.16), 0.06, 0.05, 10); b.wear(paint([0.02, 0.02, 0.02], 0.3)).pole(V(0.93, 1.10, s * 0.15), V(0.93, 1.10, s * 0.175), 0.03, 0.03, 8); }
  b.wear(board(b)).box(0, 0.32, 0, 1.5, 0.09, 0.46);
  for (const x of [-0.52, 0.52]) { b.wear(paint([0.10, 0.09, 0.08], 0.5)).pole(V(x, 0.22, -0.34), V(x, 0.22, 0.34), 0.03, 0.03, 6); for (const s of [-1, 1]) { b.wear(yellow).pole(V(x, 0.22, s * 0.27), V(x, 0.22, s * 0.36), 0.22, 0.22, 18); b.wear(red).pole(V(x, 0.22, s * 0.36), V(x, 0.22, s * 0.38), 0.08, 0.08, 10); } }
  b.wear(ROPE); limb(b, [[0.74, 0.32, 0, 0.018], [1.2, 0.10, 0.1, 0.018], [1.7, 0.05, 0.4, 0.018], [2.1, 0.06, 0.3, 0.018]], 5, 3); b.wear(twig()).pole(V(2.1, 0.06, 0.14), V(2.1, 0.06, 0.46), 0.03, 0.03, 6);
}
/** A ball of six stripes. */
export function toyBall(b: TownBuilder, r: number): void {
  const n = b.fine ? 24 : 12, C: readonly Tone[] = [CLOTH[0], CLOTH[1], CLOTH[3]];
  for (let k = 0; k < 6; k++) { b.wear(paint(tones(b, C[k % 3]), 0.35)); b.lathe(0, 0, Array.from({ length: b.fine ? 11 : 6 }, (_, i) => { const a = (i / (b.fine ? 10 : 5)) * Math.PI; return [Math.max(0.001, Math.sin(a) * r), r - Math.cos(a) * r] as [number, number]; }), n / 6, { from: (k / 6) * TAU, to: ((k + 1) / 6) * TAU }); }
}
/** Three wooden blocks with a star, a moon and an acorn's round belly on them. */
export function blocks(b: TownBuilder): void {
  const cube = (x: number, y: number, z: number, a: number, k: number): void => { b.moved(x, y, z, a, () => { b.wear(board(b, 1.15)).box(0, 0.22, 0, 0.44, 0.44, 0.44); const c = paint(tones(b, CLOTH[[0, 3, 2][k]]), 0.45); round(b, 0.222, 4, () => cutout(b, k === 0 ? star(0, 0.22, 0.17) : k === 1 ? oval(0, 0.22, 0.10, 0.15, 14) : oval(0, 0.22, 0.14, 0.14, 14), 0, 0.22, -0.01, 0.012, c)); }); };
  cube(0, 0, 0, 0.3, 0); cube(0.62, 0, 0.12, -0.4, 1); cube(0.28, 0.44, 0.05, 0.8, 2);
}

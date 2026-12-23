import * as THREE from 'three';
import { BOARDS, CASTLE, CLIFF, OAK, PLAIN, PLASTER } from './surfaces';
import { lantern, spire, V, windowOn, type RoofKind, type TownBuilder } from './craft';

/** Castles and watch towers (computers only), inside the outline of the simple models they replace. */

type Tone = [number, number, number];
const STONE: Tone = [1.0, 0.98, 0.95];
const DRESSED: Tone = [1.0, 0.97, 0.90];
export const CLOTH = { red: [0.40, 0.030, 0.030] as Tone, blue: [0.045, 0.12, 0.34] as Tone, green: [0.05, 0.20, 0.07] as Tone, yellow: [0.60, 0.36, 0.05] as Tone };
const SPIRE = { red: { kind: 'clay' as RoofKind, tint: [1.0, 0.86, 0.80] as Tone }, blue: { kind: 'slate' as RoofKind, tint: [0.40, 0.53, 0.75] as Tone } };

const stone = (b: TownBuilder, weather = 0.42): void => { b.wear({ layer: CASTLE, tint: STONE, weather }); };
const dressed = (b: TownBuilder, k = 1, weather = 0.4): void => { b.wear({ layer: CLIFF, metres: 2.6, tint: [DRESSED[0] * k, DRESSED[1] * k, DRESSED[2] * k], weather }); };

/** Battlements along a straight wall: merlons with coping stones, and corbels below that carry the parapet. */
export function battlements(b: TownBuilder, x0: number, z0: number, x1: number, z1: number, y: number, out: THREE.Vector3): void {
  const len = Math.hypot(x1 - x0, z1 - z0), turn = Math.atan2(-(z1 - z0), x1 - x0);
  b.within(new THREE.Matrix4().makeRotationY(turn).setPosition(x0, y, z0), () => {
    // now the wall runs along +x; which side is outside?
    const s = Math.sign(out.x * Math.sin(turn) + out.z * Math.cos(turn)) || 1;
    const t = 0.34, over = 0.26, zc = s * (over - t / 2);
    stone(b);
    b.masonry(-0.02, len + 0.02, 0, 0.55, zc - t / 2, zc + t / 2);
    const n = Math.max(2, Math.round(len / 1.02));
    for (let i = 0; i < n; i++) {
      const c = ((i + 0.5) / n) * len, w = (len / n) * 0.58;
      stone(b, 0.45);
      b.masonry(c - w / 2, c + w / 2, 0.55, 1.18, zc - t / 2, zc + t / 2, 0, false);
      dressed(b, 0.92 + b.rnd() * 0.16, 0.62);
      b.box(c, 1.225, zc, w + 0.09, 0.10, t + 0.10);
    }
    if (!b.fine) return;
    dressed(b, 0.95, 0.35);
    const m = Math.round(len / 0.62);
    for (let i = 0; i <= m; i++) b.box((i / m) * len, -0.14, s * over * 0.42, 0.2, 0.28, over * 0.95).box((i / m) * len, -0.34, s * over * 0.2, 0.2, 0.16, over * 0.5);
  });
}

/** Battlements round a tower. */
function crown(b: TownBuilder, x: number, z: number, r: number, y: number, over = 0.26): void {
  const R = r + over;
  stone(b);
  b.lathe(x, z, [[r, y - 0.42], [R, y - 0.02], [R, y + 0.55]], 26).lathe(x, z, [[R - 0.32, y + 0.55], [R - 0.32, y]], 26, { inside: true });
  b.lathe(x, z, [[R, y + 0.55], [R - 0.32, y + 0.55]], 26);
  b.wear({ layer: BOARDS, tint: [0.9, 0.85, 0.8], weather: 0.3 }).lathe(x, z, [[R - 0.3, y + 0.05], [0.001, y + 0.08]], 14);
  const n = Math.max(6, Math.round((R * 6.2832) / 1.0));
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.2832, w = ((R * 6.2832) / n) * 0.56;
    b.within(new THREE.Matrix4().makeRotationY(a).premultiply(new THREE.Matrix4().makeTranslation(x, 0, z)), () => {
      stone(b, 0.45);
      b.masonry(-w / 2, w / 2, y + 0.55, y + 1.16, R - 0.32, R, 0, false);
      dressed(b, 0.92 + b.rnd() * 0.16, 0.62);
      b.box(0, y + 1.2, R - 0.16, w + 0.09, 0.1, 0.42);
    });
  }
  if (b.fine) {
    dressed(b, 0.95, 0.35);
    const m = Math.round((R * 6.2832) / 0.55);
    for (let k = 0; k < m; k++) b.within(new THREE.Matrix4().makeRotationY((k / m) * 6.2832).premultiply(new THREE.Matrix4().makeTranslation(x, 0, z)), () => { b.box(0, y - 0.13, r + over * 0.45, 0.18, 0.24, over * 0.95).box(0, y - 0.32, r + over * 0.2, 0.18, 0.16, over * 0.5); });
  }
}

/** An arrow slit with a dressed frame, on a wall that looks to +z. */
function slit(b: TownBuilder, x: number, y: number, h = 0.95): void {
  b.wear({ layer: PLAIN, tint: [0.008, 0.008, 0.009], weather: 0 }).box(x, y, 0.004, 0.12, h, 0.012, 'z');
  if (!b.fine) return;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { dressed(b, 0.88 + b.rnd() * 0.22); b.box(x + s * (0.14 + (i % 2) * 0.03), y + (i - 1) * (h / 3), 0.02, 0.16 + (i % 2) * 0.06, h / 3 - 0.012, 0.07, 'z'); }
  dressed(b, 0.95); b.box(x, y + h / 2 + 0.08, 0.025, 0.5, 0.16, 0.08, 'z').box(x, y - h / 2 - 0.07, 0.03, 0.5, 0.13, 0.1, 'z');
}

/** Corner stones, long and short in turn. */
function quoins(b: TownBuilder, x: number, z: number, sx: number, sz: number, y0: number, y1: number): void {
  if (!b.fine) return;
  const h = 0.36, n = Math.floor((y1 - y0) / h);
  for (let i = 0; i < n; i++) {
    const long = i % 2 ? 0.62 : 0.36, short = i % 2 ? 0.36 : 0.62;
    dressed(b, 0.86 + b.rnd() * 0.26, 0.36);
    b.box(x - sx * (long / 2 - 0.03), y0 + (i + 0.5) * h, z - sz * (short / 2 - 0.03), long, h - 0.016, short, i ? 'y' : '');
  }
}

/** A cloth banner hanging from a pole, on a wall that looks to +z: a coloured field with a gold border and a crest. */
export function banner(b: TownBuilder, x: number, y: number, w: number, h: number, colour: Tone, z = 0.12): void {
  b.wear({ layer: OAK, tint: [0.7, 0.57, 0.46], weather: 0.1 }).pole(V(x - w / 2 - 0.12, y, z), V(x + w / 2 + 0.12, y, z), 0.035, 0.035, 7);
  const nx = b.fine ? 8 : 2, ny = b.fine ? 14 : 3;
  const rows = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: ny + 1 }, (_, j) => {
    const s = i / nx, t = j / ny; // from the swallow-tailed foot up to the pole
    const tail = t < 0.001 ? 0.22 * (1 - Math.abs(s - 0.5) * 2) : 0;
    return V(x - w / 2 + w * s, y - h * (1 - t) + tail, z + 0.02 + 0.03 * Math.sin(s * 9 + 1) * (1 - t));
  }));
  b.cloth(rows, (i, j) => {
    if (!b.fine) return colour;
    if (i === 0 || i === nx - 1 || j === 0) return [0.52, 0.34, 0.07];
    const s = (i + 0.5) / nx - 0.5, t = (j + 0.5) / ny - 0.62;
    return Math.abs(s) * 1.7 + Math.abs(t) * 2.3 < 0.36 ? [0.58, 0.40, 0.10] : colour;
  }, 0.05, (_i, j) => 1 - j / ny);
}

/** A flag that streams from a pole. */
export function flag(b: TownBuilder, x: number, y0: number, z: number, h: number, colour: Tone, long = 1.7, tall = 0.85): void {
  b.wear({ layer: OAK, tint: [0.74, 0.6, 0.48], weather: 0.25 }).pole(V(x, y0, z), V(x, y0 + h, z), 0.055, 0.035, 8);
  b.wear({ layer: PLAIN, tint: [0.55, 0.38, 0.10], rough: 0.4, weather: 0 }).lathe(x, z, [[0.001, y0 + h - 0.02], [0.07, y0 + h + 0.05], [0.001, y0 + h + 0.13]], 8);
  const nx = b.fine ? 14 : 4, ny = b.fine ? 6 : 2;
  const rows = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: ny + 1 }, (_, j) => {
    const s = i / nx, t = j / ny;
    const w = tall * (1 - s * 0.35);
    return V(x + 0.05 + s * long * 0.94, y0 + h - 0.1 - tall * 0.5 + (t - 0.5) * w - s * s * 0.28, z + 0.10 * Math.sin(s * 7) * s);
  }));
  b.cloth(rows, (i, j) => (b.fine && (j === 0 || j === ny - 1 || i === nx - 1) ? [0.52, 0.36, 0.08] : colour), 0.16, (i) => i / nx);
}

/** A wall with a round-arched gateway: voussoirs, oak doors and a raised portcullis behind. Looks to +z at z = 0. */
function gateway(b: TownBuilder, x0: number, x1: number, y0: number, y1: number, r: number, spring: number): void {
  stone(b);
  b.panel(x0, -r, y0, y1); b.panel(r, x1, y0, y1);
  const n = b.fine ? 16 : 6;
  const arch = (k: number): [number, number] => { const a = Math.PI * (1 - k / n); return [Math.cos(a) * r, spring + Math.sin(a) * r]; };
  const N = V(0, 0, 1);
  for (let k = 0; k < n; k++) {
    const [ax, ay] = arch(k), [bx, by] = arch(k + 1);
    for (const [x, y] of [[ax, ay], [bx, by], [bx, y1], [ax, ay], [bx, y1], [ax, y1]]) b.vertex(V(x, y, 0), N, x, y);
    b.quad(V(bx, by, 0), V(ax, ay, 0), V(ax, ay, -1.0), V(bx, by, -1.0), k * 0.3, 0, 0.7);
  }
  b.quad(V(-r, y0, 0), V(-r, y0, -1.0), V(-r, spring, -1.0), V(-r, spring, 0), 0, y0, 0.75);
  b.quad(V(r, y0, -1.0), V(r, y0, 0), V(r, spring, 0), V(r, spring, -1.0), 0, y0, 0.75);
  // voussoirs and jamb stones stand a little proud
  const m = b.fine ? 13 : 5;
  for (let k = 0; k < m; k++) {
    const a = Math.PI * ((k + 0.5) / m), key = k === (m - 1) / 2;
    dressed(b, 0.88 + b.rnd() * 0.22);
    b.within(new THREE.Matrix4().makeRotationZ(a - Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(0, spring, 0)), () => { b.box(0, r + (key ? 0.27 : 0.21), 0.03, ((Math.PI * (r + 0.1)) / m) - 0.012, key ? 0.58 : 0.44, key ? 0.26 : 0.16, 'z'); });
  }
  const j = Math.floor((spring - y0) / 0.4);
  for (const s of [-1, 1]) for (let i = 0; i < (b.fine ? j : 0); i++) { dressed(b, 0.88 + b.rnd() * 0.22); const w = i % 2 ? 0.52 : 0.34; b.box(s * (r + w / 2 - 0.01), y0 + (i + 0.5) * ((spring - y0) / j), 0.03, w, (spring - y0) / j - 0.014, 0.15, 'z'); }
  // leaves of the gate
  b.within(new THREE.Matrix4().makeTranslation(0, 0, -0.9), () => {
    const planks = b.fine ? 10 : 2;
    for (let k = 0; k < planks; k++) {
      const x = -r + ((k + 0.5) / planks) * 2 * r, h = spring + Math.sqrt(Math.max(0, r * r - x * x)) - y0 + 0.1, v = 0.85 + b.rnd() * 0.3;
      b.wear({ layer: BOARDS, metres: 1.7, tint: [0.95 * v, 0.78 * v, 0.62 * v], weather: 0.25 }).box(x, y0 + h / 2, 0, (2 * r) / planks - 0.012, h, 0.08, 'z');
    }
    b.wear({ layer: PLAIN, tint: [0.07, 0.07, 0.075], rough: 0.42, weather: 0 });
    for (const y of [0.35, 1.25, 2.1]) for (const s of [-1, 1]) b.box(s * r * 0.5, y0 + y, 0.05, r * 0.9, 0.09, 0.02, 'z');
    if (b.fine) for (const y of [0.35, 1.25, 2.1]) for (let k = 0; k < 10; k++) b.box(-r * 0.92 + (k / 9) * r * 1.84, y0 + y, 0.068, 0.045, 0.045, 0.02, 'z');
  });
  // the portcullis hangs above
  b.wear({ layer: PLAIN, tint: [0.085, 0.082, 0.08], rough: 0.46, weather: 0 });
  const bars = b.fine ? 9 : 5, low = spring + r * 0.30;
  for (let k = 0; k < bars; k++) {
    const x = -r * 0.9 + (k / (bars - 1)) * r * 1.8, top = spring + Math.sqrt(Math.max(0, r * r - x * x));
    if (top - low < 0.1) continue;
    b.box(x, (low + top) / 2, -0.42, 0.06, top - low, 0.06).pole(V(x, low, -0.42), V(x, low - 0.2, -0.42), 0.045, 0.004, 5, false);
  }
  for (const y of [low + 0.12, low + 0.5]) { const hw = Math.sqrt(Math.max(0, r * r - (y - spring) ** 2)); b.box(0, y, -0.42, hw * 2, 0.06, 0.045); }
}

function roundTower(b: TownBuilder, x: number, z: number, r: number, y0: number, y1: number, top: number, roof: { kind: RoofKind; tint: Tone }, slits: number[]): void {
  stone(b);
  if (y0 <= 0) b.lathe(x, z, [[r + 0.22, y0], [r + 0.16, 0.5], [r, 1.5], [r, y1]], 26);
  else b.lathe(x, z, [[0.25, y0 - r * 1.1], [r, y0], [r, y1]], 26);
  dressed(b, 0.96);
  for (const y of [y1 * 0.55 + Math.max(0, y0) * 0.45]) b.lathe(x, z, [[r, y - 0.09], [r + 0.07, y - 0.05], [r + 0.07, y + 0.05], [r, y + 0.09]], 26);
  for (const a of slits) b.within(new THREE.Matrix4().makeRotationY(a).premultiply(new THREE.Matrix4().makeTranslation(x, 0, z)).multiply(new THREE.Matrix4().makeTranslation(0, 0, r - 0.01)), () => { slit(b, 0, y1 - 1.7); if (y1 - Math.max(0, y0) > 6) slit(b, 0, y1 * 0.33); });
  crown(b, x, z, r, y1);
  spire(b, x, z, y1 + 0.72, top, r * 0.98, 14, roof.kind, roof.tint, 0.42, 0.12);
}

/** The keep: a walled court with four round towers, a gatehouse and a great tower. `s` is 1 at Stonecrest. */
export function castle(b: TownBuilder, k: number): void {
  const s = k / 6, roof = SPIRE.red;
  const X = 4.55 * s, Z = 5.25 * s, H = 7.0 * s;
  // curtain walls
  stone(b);
  b.masonry(-X, X, -1.2, H, -Z, Z, 0.16, false);
  b.wear({ layer: CLIFF, metres: 3, tint: [0.8, 0.78, 0.74], weather: 0.7 }).quad(V(-X, H, Z), V(X, H, Z), V(X, H, -Z), V(-X, H, -Z));
  dressed(b, 0.96);
  for (const y of [H * 0.52]) for (const [a, c, d] of [[X * 2 + 0.16, 0.16, 0], [0.16, Z * 2 + 0.16, 1]] as const) for (const e of [-1, 1]) b.box(d ? e * X : 0, y, d ? 0 : e * Z, a, 0.16, c);
  const side = V(1, 0, 0);
  battlements(b, -X, Z, X, Z, H, V(0, 0, 1)); battlements(b, X, -Z, -X, -Z, H, V(0, 0, -1));
  battlements(b, X, Z, X, -Z, H, side); battlements(b, -X, -Z, -X, Z, H, side.clone().negate());
  const wall = (turn: number, out: number, fn: () => void): void => { b.within(new THREE.Matrix4().makeRotationY(turn).multiply(new THREE.Matrix4().makeTranslation(0, 0, out)), fn); };
  for (const t of [1, 3]) wall((t * Math.PI) / 2, X, () => { for (const x of [-2.4, 0, 2.4]) slit(b, x * s, H * 0.72); for (const x of [-1.6, 1.6]) windowOn(b, { x: x * s, y: H * 0.26, w: 0.7 * s, h: 1.3 * s, kind: 'window' }, [0.10, 0.07, 0.05]); });
  // four towers
  for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
    const back = z < 0 ? 1.12 : 1;
    roundTower(b, x * X, z * Z, 1.32 * s, -1.2, 9.0 * s * back, 13.6 * s * back, roof, [Math.atan2(x, z), Math.atan2(x, z) + 1.1, Math.atan2(x, z) - 1.1]);
  }
  // gatehouse
  const gx = 2.15 * s, gz = Z + 1.0 * s, gh = 8.3 * s, r = 1.12 * s, spring = 1.75 * s;
  b.within(new THREE.Matrix4().makeTranslation(0, 0, gz), () => {
    gateway(b, -gx, gx, -0.8, gh, r, spring);
    banner(b, -gx * 0.70, gh - 2.0 * s, 0.75 * s, 2.7 * s, CLOTH.red); banner(b, gx * 0.70, gh - 2.0 * s, 0.75 * s, 2.7 * s, CLOTH.red);
    windowOn(b, { x: 0, y: spring + r + 1.05 * s, w: 0.8 * s, h: 1.25 * s, kind: 'window', lit: 1 }, [0.10, 0.07, 0.05]);
    dressed(b, 0.98); b.box(0, spring + r + 0.75 * s, 0.05, gx * 2 + 0.12, 0.16, 0.16);
    for (const e of [-1, 1]) lantern(b, e * (r + 0.72), 2.25, 0.42);
  });
  stone(b);
  b.quad(V(gx, -0.8, gz), V(gx, -0.8, Z), V(gx, gh, Z), V(gx, gh, gz), 3, -0.8); b.quad(V(-gx, -0.8, Z), V(-gx, -0.8, gz), V(-gx, gh, gz), V(-gx, gh, Z), 5, -0.8);
  b.quad(V(gx, H, Z - 0.6), V(-gx, H, Z - 0.6), V(-gx, gh, Z - 0.6), V(gx, gh, Z - 0.6), 0, H);
  b.quad(V(gx, H, Z), V(gx, H, Z - 0.6), V(gx, gh, Z - 0.6), V(gx, gh, Z), 0, H); b.quad(V(-gx, H, Z - 0.6), V(-gx, H, Z), V(-gx, gh, Z), V(-gx, gh, Z - 0.6), 0, H);
  b.wear({ layer: CLIFF, metres: 3, tint: [0.8, 0.78, 0.74], weather: 0.7 }).quad(V(-gx, gh, gz), V(gx, gh, gz), V(gx, gh, Z - 0.6), V(-gx, gh, Z - 0.6));
  for (const e of [-1, 1]) quoins(b, e * gx, gz, e, 1, 0, gh - 0.3);
  battlements(b, -gx, gz, gx, gz, gh, V(0, 0, 1)); battlements(b, gx, gz, gx, Z - 0.6, gh, side); battlements(b, -gx, Z - 0.6, -gx, gz, gh, side.clone().negate());
  // the hall and the great tower behind
  const kx = 2.9 * s, k0 = -3.9 * s, k1 = 2.0 * s, kh = 13.2 * s;
  stone(b);
  b.masonry(-kx, kx, H - 0.1, kh, k0, k1, 0.05, false);
  b.wear({ layer: CLIFF, metres: 3, tint: [0.8, 0.78, 0.74], weather: 0.7 }).quad(V(-kx, kh, k1), V(kx, kh, k1), V(kx, kh, k0), V(-kx, kh, k0));
  for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) quoins(b, x * kx, z > 0 ? k1 : k0, x, z, H + 0.2, kh - 0.4);
  dressed(b, 0.96); b.box(0, H + (kh - H) * 0.42, (k0 + k1) / 2, kx * 2 + 0.18, 0.18, k1 - k0 + 0.18);
  battlements(b, -kx, k1, kx, k1, kh, V(0, 0, 1)); battlements(b, kx, k0, -kx, k0, kh, V(0, 0, -1)); battlements(b, kx, k1, kx, k0, kh, side); battlements(b, -kx, k0, -kx, k1, kh, side.clone().negate());
  wall(0, k1, () => { for (const x of [-1.5, 0, 1.5]) windowOn(b, { x: x * s, y: H + 0.8 * s, w: 0.75 * s, h: 1.35 * s, kind: 'window' }, [0.10, 0.07, 0.05]); for (const x of [-1.6, 1.6]) slit(b, x * s, kh - 1.6 * s); banner(b, 0, kh - 0.9 * s, 1.25 * s, 2.5 * s, CLOTH.red); });
  for (const t of [1, 3]) wall((t * Math.PI) / 2, kx, () => { for (const x of [-0.8, 1.8]) windowOn(b, { x: x * s, y: H + 1.0 * s, w: 0.7 * s, h: 1.25 * s, kind: 'window' }, [0.10, 0.07, 0.05]); slit(b, 0.5 * s, kh - 1.6 * s); });
  for (const [x, z] of [[-1, k1], [1, k1]] as const) roundTower(b, x * kx, z, 0.72 * s, H + 3.0 * s, kh + 0.9 * s, kh + 3.7 * s, roof, [x * 0.8]);
  const tz = -1.5 * s, tr = 1.75 * s, th = 18.6 * s;
  stone(b);
  b.lathe(0, tz, [[tr, kh - 0.1], [tr, th]], 28);
  dressed(b, 0.96); b.lathe(0, tz, [[tr, kh + 2.4 * s], [tr + 0.08, kh + 2.45 * s], [tr + 0.08, kh + 2.6 * s], [tr, kh + 2.65 * s]], 28);
  for (let i = 0; i < 6; i++) b.within(new THREE.Matrix4().makeRotationY((i * Math.PI) / 3).premultiply(new THREE.Matrix4().makeTranslation(0, 0, tz)).multiply(new THREE.Matrix4().makeTranslation(0, 0, tr - 0.02)), () => { if (i % 2) slit(b, 0, th - 1.6 * s); else windowOn(b, { x: 0, y: kh + 3.2 * s, w: 0.55 * s, h: 1.15 * s, kind: 'window', lit: 1 }, [0.10, 0.07, 0.05]); });
  crown(b, 0, tz, tr, th, 0.34);
  spire(b, 0, tz, th + 0.75, 23.0 * s, tr * 1.0, 16, roof.kind, roof.tint, 0.4, 0.12);
  flag(b, 0, 23.4 * s, tz, 1.9, CLOTH.red, 1.5, 0.7);
}

/** A round watch tower with a timber lookout under a pointed roof. `k` is the scale of the simple model. */
export const tower = (colour: 'red' | 'blue') => (b: TownBuilder, k: number): void => {
  const r = 0.385 * k, h = 1.42 * k, top = 1.80 * k, R = 0.485 * k;
  const roof = SPIRE[colour];
  stone(b);
  b.lathe(0, 0, [[r + 0.3, -1.4], [r + 0.2, 0.4], [r, 1.6], [r * 0.97, h]], 30);
  dressed(b, 0.96);
  for (const y of [1.62, h * 0.62]) b.lathe(0, 0, [[r * 0.98, y - 0.1], [r + 0.08, y - 0.05], [r + 0.08, y + 0.06], [r * 0.98, y + 0.1]], 30);
  const face = (a: number, out: number, fn: () => void): void => { b.within(new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, 0, out)), fn); };
  // door
  face(0, r + 0.27, () => {
    dressed(b, 0.98);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { dressed(b, 0.88 + b.rnd() * 0.22); const w = i % 2 ? 0.44 : 0.3; b.box(s * (0.56 + w / 2), 0.21 + i * 0.42, -0.06, w, 0.405, 0.34, 'z'); }
    dressed(b, 0.97); b.box(0, 2.27, -0.05, 1.9, 0.36, 0.38, 'z').box(0, 0.02, 0.18, 1.7, 0.18, 0.7);
    for (let i = 0; i < 5; i++) { const v = 0.86 + b.rnd() * 0.26; b.wear({ layer: BOARDS, metres: 1.7, tint: [1.0 * v, 0.82 * v, 0.66 * v], weather: 0.2 }).box(-0.45 + i * 0.225, 1.1, -0.04, 0.217, 2.0, 0.06, 'z'); }
    b.wear({ layer: PLAIN, tint: [0.07, 0.07, 0.075], rough: 0.42, weather: 0 });
    for (const y of [0.5, 1.65]) b.box(-0.05, y, 0.0, 0.95, 0.07, 0.02, 'z');
    lantern(b, 0.98, 2.1, 0.32);
  });
  // slits spiral up with the stair, windows above
  const turns = Math.max(4, Math.round(h / 1.5));
  for (let i = 1; i < turns; i++) face(i * 1.9, r * (1 - 0.03 * (i / turns)) - 0.01, () => slit(b, 0, (h * (i + 0.3)) / turns));
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) face(a, r * 0.98, () => windowOn(b, { x: 0, y: h * 0.70, w: 0.62, h: 1.0, kind: 'window' }, [0.10, 0.07, 0.05]));
  if (h > 5.6) for (const a of [0.75, -0.75]) face(a, r + 0.02, () => banner(b, 0, h * 0.93, 0.8, Math.min(3.4, h * 0.42), CLOTH[colour], 0.14));
  // lookout: brackets, a timbered storey of eight sides, the roof
  const eight = Math.PI / 4;
  const p = (a: number, q: number, y: number): THREE.Vector3 => V(Math.sin(a) * q, y, Math.cos(a) * q);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832, o = V(Math.sin(a), 0, Math.cos(a)); b.wear({ layer: OAK, tint: [0.78, 0.65, 0.54], weather: 0.2 }).timber(p(a, r - 0.1, h - 0.75), p(a, R - 0.06, h - 0.02), o, 0.15, 0.15).timber(p(a, r - 0.3, h - 0.02), p(a, R + 0.08, h - 0.02), V(0, 1, 0), 0.15, 0.16); }
  const Rf = R / Math.cos(eight / 2);
  b.wear({ layer: BOARDS, tint: [0.8, 0.75, 0.68], weather: 0 }).lathe(0, 0, [[r - 0.1, h + 0.04], [Rf, h + 0.06]], 8, { smooth: false, from: eight / 2, to: eight / 2 + 6.2832 });
  for (let i = 0; i < 8; i++) {
    const w = 2 * Rf * Math.sin(eight / 2);
    face(i * eight, R, () => {
      const y0 = h + 0.05, y1 = top;
      b.wear({ layer: PLASTER, tint: [1.02, 1.0, 0.95], weather: 0.25 }).panel(-w / 2, w / 2, y0, y1);
      const oak = (): void => { const v = 0.86 + b.rnd() * 0.24; b.wear({ layer: OAK, tint: [0.86 * v, 0.72 * v, 0.6 * v], weather: 0.25 }); };
      const O = V(0, 0, 1);
      for (const s of [-1, 1]) { oak(); b.timber(V(s * w / 2, y0, 0.02), V(s * w / 2, y1, 0.02), V(s * 0.38, 0, 0.92), 0.2, 0.16); }
      for (const y of [y0 + 0.08, y1 - 0.08]) { oak(); b.timber(V(-w / 2, y, 0.03), V(w / 2, y, 0.03), O, 0.18, 0.13); }
      windowOn(b, { x: 0, y: y0 + (y1 - y0) * 0.36, w: Math.min(0.72, w * 0.5), h: (y1 - y0) * 0.46, kind: 'window', lit: 1 }, [0.10, 0.07, 0.05]);
      if (b.fine) for (const s of [-1, 1]) { oak(); b.timber(V(s * (w / 2 - 0.06), y0 + 0.15, 0.022), V(s * 0.12, y0 + (y1 - y0) * 0.33, 0.022), O, 0.11, 0.09); }
    });
  }
  spire(b, 0, 0, top - 0.02, 2.34 * k, Rf + 0.38, 16, roof.kind, roof.tint, 0.45, 0.16);
};

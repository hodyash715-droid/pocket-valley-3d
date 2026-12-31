import * as THREE from 'three';
import { STAIR_DOOR, TRUNK } from '../../data/tree';
import { paint } from '../clockwork/kit';
import type { Tone } from '../desert/structures';
import { ball, cutout, GOLD, oval, polar, ROPE, TAU } from '../park/kit';
import { lantern, V, type Look, type TownBuilder } from '../town/craft';
import { BOARDS, GLASS, OAK, PLAIN } from '../town/surfaces';
import type { Yard } from '../yard';
import { smooth, X } from './land';
import { DOOR, HOLES, SUNK, NICHE, onBark, STAIR, STAIR_DOORS, stairAt, stairR } from './trunkShape';
import { ARCH, BOUGHS, limbCurve } from './trunkWood';

/** What the squirrels built on the trunk: the round door, the Winding Stair, little doors, windows, balconies, washing, letter boxes; and what grows on the hood and hangs from the arch. */

const COLOURS: readonly Tone[] = [[0.36, 0.055, 0.035], [0.040, 0.200, 0.190], [0.055, 0.140, 0.290], [0.520, 0.290, 0.045], [0.120, 0.210, 0.050]];
const plank = (b: TownBuilder, k = 1): Look => { const v = k * (0.84 + b.rnd() * 0.34); return { layer: OAK, metres: 1.6, tint: [1.95 * v, 1.42 * v, 0.88 * v], weather: 0.16 }; };
const beam = (k = 1): Look => ({ layer: OAK, metres: 1.8, tint: [1.45 * k, 1.02 * k, 0.62 * k], weather: 0.2 });
const painted = (c: Tone, k = 1): Look => ({ layer: BOARDS, metres: 1.7, tint: [c[0] * 3.6 * k, c[1] * 4.8 * k, c[2] * 6.4 * k], weather: 0.12, rough: 0.75 });
const IRON: Look = { layer: PLAIN, tint: [0.060, 0.056, 0.052], rough: 0.5, weather: 0.1 };
const OUT = V(0, 0, 1);
/** Turns the lathe so that it stands out of the wall: its height is the way out. */
const outwards = (b: TownBuilder, x: number, y: number, z: number, fn: () => void): void => { b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, z), fn); };
const facing = (b: TownBuilder, a: number, y: number, out: number, fn: () => void): void => { const s = onBark(a, y, out - SUNK); b.moved(s.x, s.y, s.z, a, fn); };

/** A lantern on an arm that one also sees in the simple version. */
function lamp(b: TownBuilder, x: number, y: number, z: number, arm: number): void {
  lantern(b, x, y, z, arm);
  if (!b.fine) b.wear(IRON).box(x, y + 0.30, z - arm * 0.62, 0.05, 0.05, arm * 1.3).box(x, y + 0.26, z, 0.03, 0.12, 0.03);
}
function glass(b: TownBuilder, r: number, y: number, z: number, lit: number): void {
  b.wear({ layer: GLASS, metres: b.rnd() * 6, tint: [lit, lit, lit], weather: 0 });
  const n = b.fine ? 18 : 8, put = (a: number, q: number): void => b.vertex(V(Math.sin(a) * r * q, y + Math.cos(a) * r * q, z), OUT, 0.5 + Math.sin(a) * 0.5 * q, 0.5 + Math.cos(a) * 0.5 * q);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = ((i + 1) / n) * TAU; put(0, 0); put(c, 1); put(a, 1); }
}
/** A round window in a fat wooden ring; its light goes into the list of the night. */
function roundWindow(b: TownBuilder, r: number, c: Tone): void {
  const lit = 0.75 + b.rnd() * 0.45;
  glass(b, r * 0.94, 0, 0.10, lit);
  b.panes.push({ at: b.world(V(0, 0, 0.2)), before: b.world(V(0, 0, 1.2)), lit: lit * Math.min(1.4, r * r * 2.6) });
  b.wear(beam(1.15));
  outwards(b, 0, 0, 0, () => b.lathe(0, 0, [[r * 1.30, -0.5], [r * 1.34, 0.10], [r * 1.24, 0.24], [r * 1.02, 0.26], [r * 0.90, 0.20], [r * 0.90, 0.06]], 20));
  b.wear(paint([c[0] * 0.7 + 0.1, c[1] * 0.7 + 0.09, c[2] * 0.7 + 0.06], 0.7));
  b.box(0, 0, 0.13, 0.075, r * 1.84, 0.06, 'z').box(0, 0, 0.13, r * 1.84, 0.075, 0.06, 'z');
  if (!b.fine) return;
  // a sill with something in bloom
  b.wear(plank(b)).box(0, -r * 1.36, 0.22, r * 2.0, 0.07, 0.36);
  const petal: Tone = b.rnd() < 0.5 ? [0.70, 0.10, 0.18] : [0.80, 0.52, 0.06];
  for (let i = 0; i < 34; i++) { const p = V((b.rnd() - 0.5) * r * 1.9, -r * 1.28 + b.rnd() * 0.20, 0.12 + b.rnd() * 0.30), n = V(b.rnd() - 0.5, 0.6, 0.7).normalize(); b.leaf(p, n, 0.12, i % 3 ? [0.09, 0.19, 0.035] : petal); }
}
/** A small round door with a ring of wood, a knob and a pane; the floor lies r below its middle. */
function smallDoor(b: TownBuilder, r: number, c: Tone): void {
  b.wear(beam(1.1));
  outwards(b, 0, 0, 0, () => b.lathe(0, 0, [[r * 1.26, -0.6], [r * 1.28, 0.12], [r * 1.16, 0.26], [r * 1.0, 0.26], [r * 0.95, 0.10]], 22));
  if (b.fine) for (let k = 0; k < 5; k++) {
    const x0 = -r + (k / 5) * 2 * r, x1 = -r + ((k + 1) / 5) * 2 * r - 0.018, h = (x: number): number => Math.sqrt(Math.max(0, r * r - x * x));
    b.wear(painted(c, 0.88 + b.rnd() * 0.24)).quad(V(x0, -h(x0), 0.12), V(x1, -h(x1), 0.12), V(x1, h(x1), 0.12), V(x0, h(x0), 0.12), x0, 0);
  } else cutout(b, oval(0, 0, r, r, 10), 0, 0, 0.02, 0.12, painted(c));
  b.wear(GOLD); ball(b, r * 0.56, -r * 0.05, 0.19, 0.075, 8);
  glass(b, r * 0.24, r * 0.38, 0.135, 0.9);
  if (!b.fine) return;
  b.wear(beam()); outwards(b, 0, r * 0.38, 0.12, () => b.lathe(0, 0, [[r * 0.31, 0], [r * 0.30, 0.05], [r * 0.23, 0.05]], 14));
  b.wear(IRON); for (const e of [-0.42, 0.05]) b.box(-r * 0.38, r * e, 0.135, r * 0.9, 0.06, 0.02, 'z');
}
/** A letter box on a peg: a nut shell with a slot. */
function letterBox(b: TownBuilder, x: number, y: number, z: number, c: Tone): void {
  b.wear(beam()).box(x, y - 0.5, z, 0.09, 1.0, 0.09);
  b.wear(painted(c, 1.1)).box(x, y + 0.10, z + 0.02, 0.36, 0.28, 0.24);
  b.wear(beam(0.8)).box(x, y + 0.27, z + 0.03, 0.44, 0.05, 0.34);
  b.wear(IRON).box(x, y + 0.14, z + 0.145, 0.22, 0.03, 0.01, 'z');
}
/** A rope from a to b that hangs through by `sag`. */
function rope(b: TownBuilder, p: THREE.Vector3, q: THREE.Vector3, sag: number, r = 0.028): void {
  const n = b.fine ? 5 : 1; let from = p;
  for (let i = 1; i <= n; i++) { const t = i / n, to = p.clone().lerp(q, t); to.y -= sag * 4 * t * (1 - t); b.pole(from, to, r, r, 5, false); from = to; }
}
const WASH: readonly Tone[] = [[0.60, 0.10, 0.09], [0.72, 0.66, 0.52], [0.10, 0.26, 0.42], [0.72, 0.44, 0.08], [0.16, 0.34, 0.12]];
/** Shirts and socks in the sun, on a rope between two points. */
function washing(b: TownBuilder, p: THREE.Vector3, q: THREE.Vector3, n: number): void {
  b.wear(ROPE); rope(b, p, q, 0.16, 0.02);
  const dir = q.clone().sub(p), side = dir.clone().setY(0).normalize();
  for (let i = 0; i < n; i++) {
    const t = (i + 0.7) / (n + 0.4), at = p.clone().lerp(q, t); at.y -= 0.16 * 4 * t * (1 - t);
    const w = 0.34 + b.rnd() * 0.3, h = 0.5 + b.rnd() * 0.5, c = WASH[Math.floor(b.rnd() * WASH.length)], m = b.fine ? 3 : 1;
    b.cloth(Array.from({ length: m + 1 }, (_, k) => Array.from({ length: m + 1 }, (_, j) => at.clone().addScaledVector(side, (k / m - 0.5) * w).add(V(0, -(j / m) * h, 0)))), (_, j) => (j === 1 ? [c[0] * 1.3, c[1] * 1.3, c[2] * 1.3] : c), 0.07, (_, j) => j / m);
  }
}
/** A half-round balcony under a door: r = how far it stands out. */
function balcony(b: TownBuilder, r: number, c: Tone): void {
  const n = b.fine ? 9 : 4;
  b.wear(plank(b)).lathe(0, 0, [[0.02, -0.12], [r, -0.12], [r, 0], [0.02, 0]], 14, { from: -Math.PI / 2 - 0.15, to: Math.PI / 2 + 0.15 });
  for (const x of [-0.6, 0.6]) b.wear(beam()).timber(V(x * r, -0.14, r * 0.62), V(x * r * 0.6, -1.25, -0.5), OUT, 0.13, 0.13);
  let last: THREE.Vector3 | null = null;
  for (let i = 0; i <= n; i++) {
    const p = polar(-Math.PI / 2 + (i / n) * Math.PI, r - 0.07, 0), top = p.clone().add(V(0, 0.92, 0));
    b.wear(beam(1.1)).pole(p, top, 0.04, 0.035, 6);
    if (last) { b.wear(beam(1.2)).pole(last, top, 0.045, 0.045, 6, false); if (b.fine) b.wear(ROPE).pole(last.clone().add(V(0, -0.45, 0)), top.clone().add(V(0, -0.45, 0)), 0.02, 0.02, 5, false); }
    last = top;
  }
  if (!b.fine) return;
  b.wear(painted(c, 0.9)).lathe(r * 0.5, r * 0.45, [[0.13, 0], [0.19, 0.30], [0.16, 0.30]], 10);
  for (let i = 0; i < 26; i++) b.leaf(V(r * 0.5 + (b.rnd() - 0.5) * 0.4, 0.34 + b.rnd() * 0.36, r * 0.45 + (b.rnd() - 0.5) * 0.4), V(b.rnd() - 0.5, 0.7, b.rnd() - 0.2).normalize(), 0.13, i % 4 ? [0.09, 0.20, 0.04] : [0.78, 0.30, 0.38]);
}

/** The round door of the Winding Stair, as wide as two people, with everything a door needs. Stands at 0,0,0 and looks to +z. */
function greatDoor(b: TownBuilder): void {
  const { y, r } = DOOR, sill = y - r + 0.12;
  // the frame: a fat ring, bent out of one piece, with a second, thinner one in it
  b.wear(beam(1.05));
  outwards(b, 0, y, 0, () => b.lathe(0, 0, [[r * 1.42, -0.9], [r * 1.45, 0.42], [r * 1.38, 0.66], [r * 1.20, 0.74], [r * 1.10, 0.62], [r * 1.06, 0.40]], 40));
  b.wear(plank(b, 1.1));
  outwards(b, 0, y, 0, () => b.lathe(0, 0, [[r * 1.10, 0.36], [r * 1.09, 0.50], [r * 0.99, 0.50], [r * 0.985, 0.20]], 40));
  if (b.fine) for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU + 0.2; b.wear(GOLD); ball(b, Math.sin(a) * r * 1.30, y + Math.cos(a) * r * 1.30, 0.70, 0.045, 7); }
  // seven boards, painted green long ago
  const c: Tone = [0.065, 0.250, 0.145], h = (x: number): number => Math.sqrt(Math.max(0, r * r - x * x)), n = b.fine ? 7 : 1;
  if (b.fine) for (let k = 0; k < n; k++) {
    const x0 = -r + (k / n) * 2 * r + 0.012, x1 = -r + ((k + 1) / n) * 2 * r - 0.012, m = 4;
    b.wear(painted(c, 0.86 + b.rnd() * 0.28));
    for (let j = 0; j < m; j++) { const p = x0 + ((x1 - x0) * j) / m, q = x0 + ((x1 - x0) * (j + 1)) / m; b.quad(V(p, y - h(p), 0.26), V(q, y - h(q), 0.26), V(q, y + h(q), 0.26), V(p, y + h(p), 0.26), p, 0); }
    if (k) b.wear({ layer: PLAIN, tint: [0.012, 0.016, 0.012], rough: 0.9 }).box(x0 - 0.012, y, 0.245, 0.03, 2 * h(x0), 0.02, 'z');
  } else cutout(b, oval(0, y, r, r, 14), 0, y, 0.1, 0.26, painted(c));
  // straps, a pane, a knob in the middle where a round door has it
  b.wear(IRON); for (const e of [-0.52, 0.50]) { const w = h(r * e) * 1.5; b.box(-(h(r * e) - w / 2) + 0.03, y + r * e, 0.285, w, 0.11, 0.03, 'z'); if (b.fine) { ball(b, -(h(r * e) - w) + 0.03, y + r * e, 0.29, 0.10, 8); for (let k = 0; k < 4; k++) ball(b, -h(r * e) + 0.2 + k * w * 0.24, y + r * e, 0.305, 0.03, 6); } }
  glass(b, 0.30, y + 0.02 + r * 0.30 * 0, 0.292, 1.1);
  b.wear(GOLD); outwards(b, 0, y + 0.02, 0.26, () => b.lathe(0, 0, [[0.40, 0], [0.40, 0.05], [0.36, 0.08], [0.30, 0.06], [0.295, 0.02]], 24));
  b.panes.push({ at: b.world(V(0, y, 0.4)), before: b.world(V(0, y, 1.4)), lit: 0.8 });
  b.wear(GOLD); ball(b, 0.86, y - 0.05, 0.38, 0.10, 12); b.pole(V(0.86, y - 0.05, 0.26), V(0.86, y - 0.05, 0.36), 0.05, 0.05, 8);
  // three round steps of sliced wood
  const slice = (q: number, y0: number, y1: number, k: number): void => { b.wear(beam(0.8 * k)).lathe(0, 0, [[q, y0], [q + 0.02, y1 - 0.04], [q - 0.03, y1]], 26, { from: -Math.PI / 2, to: Math.PI / 2 }); b.wear(plank(b, k)).lathe(0, 0, [[q - 0.03, y1], [0.02, y1]], 26, { from: -Math.PI / 2, to: Math.PI / 2 }); };
  slice(1.95, -0.1, sill * 0.34, 0.95); slice(1.55, -0.1, sill * 0.68, 1.05); slice(1.15, -0.1, sill, 1.12);
  // a handrail on both sides
  for (const s of [-1, 1]) {
    const foot = V(s * 1.72, 0, 1.55), top = V(s * 1.86, 1.02, 1.55), wall = V(s * 2.02, 1.50, 0.42);
    b.wear(beam(1.1)).pole(foot, top, 0.07, 0.055, 9); b.wear(GOLD); ball(b, top.x, top.y + 0.07, top.z, 0.085, 10);
    b.wear(ROPE); rope(b, top.clone().add(V(0, -0.08, 0)), wall, 0.14, 0.035);
  }
  // the lamp to the left, the bell to the right
  b.moved(-1.95, 3.55, 0.95, 0, () => b.within(new THREE.Matrix4().makeScale(1.75, 1.75, 1.75), () => lamp(b, 0, 0, 0, 0.42)));
  b.wear(IRON).box(1.92, 4.18, 0.74, 0.06, 0.06, 0.86).timber(V(1.92, 3.66, 0.40), V(1.92, 4.14, 0.94), V(1, 0, 0), 0.05, 0.05);
  b.wear(GOLD).lathe(1.92, 1.06, [[0.30, 3.40], [0.27, 3.46], [0.20, 3.64], [0.175, 3.84], [0.10, 3.97], [0.02, 4.03]], 18); b.box(1.92, 4.09, 1.06, 0.03, 0.14, 0.03);
  b.wear(ROPE).pole(V(1.92, 3.42, 1.06), V(1.90, 2.45, 1.08), 0.022, 0.022, 5); b.wear(painted([0.4, 0.06, 0.04])); ball(b, 1.90, 2.40, 1.08, 0.075, 8);
  // a mat, and a pair of very small boots
  b.wear({ layer: PLAIN, tint: [0.30, 0.20, 0.09], rough: 1 }).box(0, sill + 0.02, 0.72, 1.1, 0.03, 0.46);
}

/** Metres round the trunk that one plank of the stair covers. */
const TREAD = 0.60;
/** Balls of wood that the stair has to go round: the feet of the great boughs. */
const KNEES = BOUGHS.slice(0, 4).flatMap((l) => { const c = limbCurve(l); return Array.from({ length: 28 }, (_, i) => c.at(i / 62)); });
function stairEdge(a: number, y: number): number {
  let r = stairR(a, y);
  if (y > 14 && y < 46) for (const { p, r: q } of KNEES) {
    const dy = Math.max(0, p.y - y - 2.2, y - 1.2 - p.y); if (dy > q) continue;
    const w = Math.sqrt(q * q - dy * dy) * 1.08, x = p.x - TRUNK.x, z = p.z - TRUNK.z, on = x * Math.sin(a) + z * Math.cos(a), off = Math.abs(x * Math.cos(a) - z * Math.sin(a));
    if (off < w) r = Math.max(r, on + Math.sqrt(w * w - off * off));
  }
  return r;
}
/** A piece of the Winding Stair between two angles: planks on struts, a rail of ropes on the outer side. */
function stairPiece(b: TownBuilder, from: number, to: number): void {
  const w = from > 3 ? STAIR.wide * 1.35 : STAIR.wide, at = (a: number, r: number, y: number): THREE.Vector3 => V(TRUNK.x + Math.sin(a) * r, y, TRUNK.z + Math.cos(a) * r), k = b.fine ? 1 : 1.7, big = from > 3 ? 1.55 : 1;
  const list: { a: number; y: number; r: number }[] = [];
  for (let a = from; a < to + 1e-6;) { const y = stairAt(a), r = stairEdge(a, y); list.push({ a, y, r }); a += (TREAD * k) / r; }
  // no sudden steps to the side
  for (let n = 0; n < 12; n++) for (let i = 1; i + 1 < list.length; i++) list[i].r = Math.max(list[i].r, (list[i - 1].r + list[i + 1].r) / 2);
  list.forEach(({ a, y, r }, i) => {
    const o = at(a, r, y);
    b.moved(o.x, o.y, o.z, a, () => { b.wear(plank(b, big > 1 ? 1.45 : 1.05)).box((b.rnd() - 0.5) * 0.02, 0, w / 2 - 0.12 + (b.fine ? (b.rnd() - 0.5) * 0.08 : 0), TREAD * k * 0.94, 0.09 * big, w + 0.24, b.fine ? '' : 'z'); });
    const next = list[i + 1];
    if (next) for (const q of b.fine ? [0.16, w - 0.12] : [w - 0.12]) b.wear(beam(big > 1 ? 1.5 : 1)).timber(at(a, r + q, y - 0.15), at(next.a, next.r + q, next.y - 0.15), at(a, 1, 0).sub(V(TRUNK.x, 0, TRUNK.z)), 0.26 * big, 0.12 * big);
    const every = b.fine ? 4 : 2;
    if (i % every === 0) {
      b.wear(beam(big > 1 ? 1.4 : 0.95)).timber(at(a, r + w - 0.15, y - 0.26), at(a, r - 1.7, y - 2.5), V(Math.cos(a), 0, -Math.sin(a)), 0.15, 0.17);
      if (b.fine) b.wear(beam(0.85)).timber(at(a, r + w, y - 0.22), at(a, r - 1.4, y - 0.22), V(Math.cos(a), 0, -Math.sin(a)), 0.15, 0.13);
      const top = at(a, r + w - 0.03, y + 1.06), n = list[i + every];
      b.wear(beam(1.15)).pole(at(a, r + w - 0.03, y - 0.1), top, 0.066 * big, 0.055 * big, 7);
      if (b.fine) { b.wear(GOLD); if (i % 16 === 0) ball(b, top.x, top.y + 0.05, top.z, 0.075, 7); }
      if (i % (every * 4) === every * 2) b.moved(top.x, top.y + 0.22, top.z, a, () => b.within(new THREE.Matrix4().makeScale(1.25 * big, 1.25 * big, 1.25 * big), () => lantern(b, 0, 0.02, 0, 0)));
      if (n) { const far = at(n.a, n.r + w - 0.03, n.y + 1.06); b.wear(ROPE); rope(b, top.clone().add(V(0, -0.07, 0)), far.clone().add(V(0, -0.07, 0)), 0.10, 0.036 * big); if (b.fine) rope(b, top.clone().add(V(0, -0.5, 0)), far.clone().add(V(0, -0.5, 0)), 0.08, 0.024); }
    }
  });
}

/** Strands of ivy that hang from p. */
function strand(b: TownBuilder, p: THREE.Vector3, long: number): void {
  const n = Math.round(long * (b.fine ? 9 : 2.6)), size = b.fine ? 0.17 : 0.34, w = b.rnd() * 6;
  if (b.fine) b.wear({ layer: PLAIN, tint: [0.10, 0.075, 0.03], rough: 0.9 }).pole(p, p.clone().add(V(Math.sin(w + long) * 0.06, -long, 0)), 0.018, 0.008, 4, false);
  for (let i = 0; i < n; i++) { const t = i / n, g = 0.75 + b.rnd() * 0.6; b.leaf(V(p.x + Math.sin(w + t * long) * 0.06 * t + (b.rnd() - 0.5) * 0.24, p.y - t * long, p.z + (b.rnd() - 0.5) * 0.24), V((b.rnd() - 0.5) * 1.2, 0.35, b.rnd() < 0.7 ? 1 : -1).normalize(), size * (1.15 - t * 0.5), [0.115 * g, 0.205 * g, 0.030 * g], Math.PI + (b.rnd() - 0.5) * 1.2); }
}
const BLOOM: readonly Tone[] = [[0.82, 0.25, 0.36], [0.85, 0.72, 0.62], [0.88, 0.55, 0.06], [0.72, 0.10, 0.20]];
/** A blossom of five petals that looks to n. */
function bloom(b: TownBuilder, p: THREE.Vector3, n: THREE.Vector3, r: number): void {
  const c = BLOOM[Math.floor(b.rnd() * BLOOM.length)], s = V(0, 1, 0).cross(n).normalize(), u = n.clone().cross(s), turn = b.rnd() * 6;
  for (let k = 0; k < 5; k++) { const a = turn + (k / 5) * TAU, d = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a)), q = n.clone().addScaledVector(d, -0.35).normalize(); const e = V(0, 1, 0).cross(q).normalize(), f = q.clone().cross(e); b.leaf(p.clone().addScaledVector(d, r * 0.52), q, r * 0.95, c, Math.atan2(-d.dot(e), d.dot(f))); }
  b.leaf(p.clone().addScaledVector(n, 0.03), n, r * 0.42, [0.90, 0.62, 0.08]);
}

export function raiseStair(yard: Yard, rim: readonly THREE.Vector3[], phone: boolean): void {
  const D = Math.PI / 180;
  yard.raise([{ x: STAIR_DOOR.x, z: STAIR_DOOR.z - 0.35, fn: greatDoor }], phone ? 120 : 1e9);
  // the stair: the first flight and the two rounds one sees; behind the trunk there is nobody to see it
  const loops: [number, number, 'both' | 'simple'][] = [[STAIR.from, 0.95, 'both'], [0.95, 1.95, 'both'], [TAU - 1.9, TAU - 0.2, 'both'], [TAU - 0.2, TAU + 1.7, 'both'], [2 * TAU - 0.5, 2 * TAU + 0.55, 'simple']];
  for (const [a, c, how] of loops) yard.raise([{ x: 0, z: 0, fn: (b) => stairPiece(b, a, c) }], phone ? 150 : 1e9, how);
  // little doors one reaches from it
  yard.raise(STAIR_DOORS.map(([a, r, c], i) => ({ x: 0, z: 0, fn: (b: TownBuilder) => facing(b, a, stairAt(a) + r + 0.12, 0.06, () => { b.wear(plank(b)).box(0, -r - 0.10, 0.55, r * 2.1, 0.10, 1.3); smallDoor(b, r, COLOURS[c]); if (i % 2 === 0) letterBox(b, -r * 1.7, -r + 0.95, 0.35, COLOURS[(c + 2) % 5]); if (b.fine || i < 3) lamp(b, r * 1.45, r * 0.8, 0.42, 0.36); }) })), phone ? 120 : 1e9);
  // windows and homes with a balcony, all over the front
  const near = HOLES.filter((h) => h[1] < 15), high = HOLES.filter((h) => h[1] >= 15);
  for (const list of [near, high]) yard.raise(list.map(([deg, y, r, kind, c]) => ({ x: 0, z: 0, fn: (b: TownBuilder) => facing(b, deg * D, y, 0.05, () => {
    if (kind === 'window') { roundWindow(b, r, COLOURS[c]); return; }
    smallDoor(b, r, COLOURS[c]);
    b.moved(0, -r - 0.05, 0, 0, () => balcony(b, 1.5, COLOURS[(c + 1) % 5]));
    letterBox(b, 1.02, -r + 0.9, 0.55, COLOURS[(c + 3) % 5]);
    washing(b, V(-1.45, -r + 0.95 + 0.55, 0.45), V(-4.6, -r + 1.7, 0.55), b.fine ? 6 : 4);
    b.wear(beam()).box(-4.6, -r + 1.7, 0.0, 0.10, 0.10, 1.2).pole(V(-1.45, -r - 0.05, 0.42), V(-1.45, -r + 1.6, 0.45), 0.045, 0.04, 6);
  }) })), phone ? 120 : 1e9);

  // ---- the root over the path: lanterns, ivy
  const c = limbCurve(ARCH), under = (x: number): THREE.Vector3 => { let best = 0, d = 1e9; for (let i = 20; i <= 80; i++) { const q = Math.abs(c.at(i / 100).p.x - X - x); if (q < d) { d = q; best = i / 100; } } const { p, r } = c.at(best); return p.add(V(0, -r * 0.93, 0)); };
  yard.raise([{ x: 0, z: 0, fn: (b) => {
    for (const x of [-2.5, 2.6]) {
      const p = under(x), y = 5.9;
      b.wear(IRON).pole(p.clone().add(V(0, 1.5, 0.9)), V(p.x, y + 0.2, p.z + 0.9), 0.035, 0.035, 5);
      b.moved(p.x, y, p.z + 0.9, x, () => b.within(new THREE.Matrix4().makeScale(1.7, 1.7, 1.7), () => lantern(b, 0, 0, 0, 0)));
    }
    for (const [x, z, l] of [[-4.2, 1.8, 3.0], [-3.2, 1.9, 2.4], [-1.9, 1.9, 1.5], [-0.2, 1.9, 2.3], [1.7, 1.9, 1.3], [3.4, 1.9, 1.9], [4.4, 1.8, 3.2], [5.4, 1.5, 2.3], [-5.6, 1.4, 1.9], [-4.4, 1.5, 2.2], [-3.7, 1.7, 1.3], [-1.3, 1.6, 1.9], [-0.7, 1.7, 1.1], [0.9, 1.6, 1.6], [3.9, 1.6, 2.6], [4.7, 1.4, 1.5], [-5.2, 0.6, 1.4], [1.6, -1.5, 1.4], [-2.0, -1.6, 1.8], [4.4, -1.4, 1.9]] as const) { const p = under(x); strand(b, V(p.x, p.y + 0.35 + z * z * 0.32, p.z + z), l + 0.9); }
    // blossoms in the moss on its back
    for (let i = 0; i < (b.fine ? 90 : 30); i++) { const t = 0.16 + b.rnd() * 0.68, { p, r } = c.at(t), side = (b.rnd() - 0.35) * 1.5, n = V(0, Math.cos(side), Math.sin(side)); bloom(b, p.addScaledVector(n, r * 1.04), n.clone().add(V(0, 0.1, 0.5)).normalize(), b.fine ? 0.22 : 0.4); }
  } }], phone ? 130 : 1e9);

  // ---- the rim of the hood: a garland that grew there by itself; windows and a door in the back wall
  if (phone) rim = new THREE.CatmullRomCurve3([...rim]).getSpacedPoints(75); // the simple hood has too few points for a garland
  yard.raise([{ x: 0, z: 0, fn: (b) => {
    const step = b.fine ? 1 : 3, some = b.fine ? 26 : 7;
    for (let i = 3; i < rim.length - 3; i += step) {
      const p = rim[i], thick = 0.45 + 0.55 * smooth(0.35, 0.7, Math.abs(Math.sin(i * 0.31 + 1)) * 0.7 + b.rnd() * 0.3);
      for (let k = 0; k < some * thick; k++) { const g = 0.7 + b.rnd() * 0.7, o = V((b.rnd() - 0.5) * 1.7, (b.rnd() - 0.5) * 1.6, b.rnd() * 0.55 - 0.1); b.leaf(p.clone().add(o), V(b.rnd() - 0.5, 0.2 + b.rnd() * 0.4, 1).normalize(), b.fine ? 0.26 : 0.62, [0.110 * g, 0.200 * g, 0.032 * g]); }
      for (let k = 0; k < (b.fine ? 3 : 1); k++) if (b.rnd() < thick) bloom(b, p.clone().add(V((b.rnd() - 0.5) * 1.5, (b.rnd() - 0.5) * 1.3, 0.55 + b.rnd() * 0.15)), V((b.rnd() - 0.5) * 0.5, 0.15, 1).normalize(), b.fine ? 0.26 + b.rnd() * 0.14 : 0.55);
      if (i % 5 === 0 && p.y > 6) strand(b, p.clone().add(V(0, -0.6, 0.15)), 0.8 + b.rnd() * 1.7);
    }
  } }], phone ? 130 : 1e9);
  const back = NICHE.front - NICHE.deep + 0.42;
  yard.raise([{ x: 0, z: 0, fn: (b) => {
    ([[-37.2, 6.4, 0.72, 3], [-41.4, 8.0, 0.62, 1], [-45.4, 6.6, 0.68, 0]] as const).forEach(([x, y, r, k]) => b.moved(X + x, y, back + (y > 7 ? 0.55 : 0.25), 0, () => roundWindow(b, r, COLOURS[k])));
  } }], phone ? 90 : 1e9);
}

import * as THREE from 'three';
import type { Tone } from '../desert/structures';
import { V, type Look, type TownBuilder } from '../town/craft';
import { BOARDS, CASTLE, CLIFF, GLASS, OAK, OPAL, PLAIN } from '../town/surfaces';

/** What everything in Tickerby is put together from: metals, brick, cogwheels, dials, arches and lit windows. */

export const BRASS: Look = { layer: PLAIN, tint: [0.70, 0.44, 0.145], rough: 0.32, weather: 0 };
export const COPPER: Look = { layer: PLAIN, tint: [0.62, 0.245, 0.115], rough: 0.36, weather: 0 };
export const STEEL: Look = { layer: PLAIN, tint: [0.36, 0.38, 0.41], rough: 0.34, weather: 0 };
export const IRON: Look = { layer: PLAIN, tint: [0.075, 0.078, 0.086], rough: 0.46, weather: 0 };
export const RUST: Look = { layer: PLAIN, tint: [0.235, 0.098, 0.044], rough: 0.88, weather: 0.35 };
export const DARK: Look = { layer: PLAIN, tint: [0.012, 0.012, 0.014], rough: 1, weather: 0 };
export const brick = (k = 1, metres = 1.5): Look => ({ layer: CASTLE, metres, tint: [1.42 * k, 0.70 * k, 0.50 * k], weather: 0.22 });
export const cut = (k = 1): Look => ({ layer: CLIFF, metres: 2.4, tint: [1.0 * k, 0.94 * k, 0.82 * k], weather: 0.35 });
export const paint = (c: Tone, rough = 0.5): Look => ({ layer: PLAIN, tint: c, rough, weather: 0 });
export const oak = (b: TownBuilder, k = 1): Look => { const v = k * (0.86 + b.rnd() * 0.28); return { layer: OAK, tint: [0.9 * v, 0.75 * v, 0.62 * v], weather: 0.1 }; };
export const deal = (b: TownBuilder, k = 1): Look => { const v = k * (0.84 + b.rnd() * 0.3); return { layer: BOARDS, metres: 1.6, tint: [1.45 * v, 1.2 * v, 0.95 * v], weather: 0.1 }; };
/** Roofs: new copper, copper that rain has turned green, and slate. */
export const ROOFS = { copper: { kind: 'slate' as const, tint: [2.0, 0.95, 0.56] as Tone }, patina: { kind: 'slate' as const, tint: [0.62, 1.22, 0.92] as Tone }, slate: { kind: 'slate' as const, tint: [0.62, 0.66, 0.82] as Tone } };
export type RoofName = keyof typeof ROOFS;

const TAU = Math.PI * 2;
/** Turns a thing built round the y axis so that it looks to +z. */
export const facing = (b: TownBuilder, x: number, y: number, z: number, fn: () => void): void => { b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, z), fn); };
export const spun = (b: TownBuilder, x: number, y: number, z: number, a: number, fn: () => void): void => { b.within(new THREE.Matrix4().makeRotationZ(a).setPosition(x, y, z), fn); };

export interface Cog { r: number; teeth: number; thick: number; spokes?: number; look?: Look; hub?: Look; /** Only its front will ever be seen. */ flat?: boolean; turn?: number }
/** A cogwheel round the origin in the x-y plane. `r` is where its teeth meet those of the next wheel. */
export function cog(b: TownBuilder, o: Cog): void {
  const { r, teeth, thick, spokes = 5, look = BRASS, hub = IRON, flat = false, turn = 0 } = o;
  const step = TAU / teeth, high = step * r * 0.62, r0 = r - high / 2, r1 = r + high / 2, ri = r0 - Math.max(0.11 * r, high * 0.7), t = thick / 2;
  const P = (a: number, q: number, z: number): THREE.Vector3 => V(Math.sin(a + turn) * q, Math.cos(a + turn) * q, z);
  const side = (a: number, qa: number, c: number, qc: number): void => b.quad(P(a, qa, t), P(c, qc, t), P(c, qc, -t), P(a, qa, -t));
  b.wear(look);
  for (let k = 0; k < teeth; k++) {
    const a = k * step, m = a + step * 0.46, e = a + step;
    for (const [p, q] of [[a, m], [m, e]]) {
      b.quad(P(p, ri, t), P(q, ri, t), P(q, r0, t), P(p, r0, t));
      if (!flat) b.quad(P(q, ri, -t), P(p, ri, -t), P(p, r0, -t), P(q, r0, -t));
    }
    b.quad(P(e, ri, t), P(a, ri, t), P(a, ri, -t), P(e, ri, -t));
    const u = m + step * 0.10, w = e - step * 0.10;
    b.quad(P(m, r0, t), P(e, r0, t), P(w, r1, t), P(u, r1, t));
    if (!flat) b.quad(P(e, r0, -t), P(m, r0, -t), P(u, r1, -t), P(w, r1, -t));
    side(a, r0, m, r0); side(m, r0, u, r1); side(u, r1, w, r1); side(w, r1, e, r0);
  }
  const core = Math.max(0.16 * r, 0.05);
  if (spokes > 0) for (let i = 0; i < spokes; i++) spun(b, 0, 0, 0, -(i / spokes) * TAU - turn, () => { b.box(0, (core * 0.8 + ri) / 2 + 0.01, 0, 0.15 * r, ri - core * 0.8 + 0.04, thick * 0.72, 'yY'); });
  else { facing(b, 0, 0, 0, () => { b.lathe(0, 0, [[ri + 0.01, thick * 0.22], [0.001, thick * 0.22]], teeth); }); if (!flat) facing(b, 0, 0, 0, () => { b.lathe(0, 0, [[0.001, -thick * 0.22], [ri + 0.01, -thick * 0.22]], teeth); }); }
  b.pole(V(0, 0, -thick * 0.62), V(0, 0, thick * 0.62), core * 1.45, core * 1.45, 14);
  b.wear(hub).pole(V(0, 0, -thick * 0.8), V(0, 0, thick * 0.85), core * 0.7, core * 0.62, 10);
  if (b.fine && r > 0.5) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.pole(V(Math.sin(a) * core * 1.1, Math.cos(a) * core * 1.1, thick * 0.5), V(Math.sin(a) * core * 1.1, Math.cos(a) * core * 1.1, thick * 0.74), core * 0.15, core * 0.13, 6); }
}

/** One hand of a clock, from the origin up; the caller turns it. */
export function hand(b: TownBuilder, long: number, wide: number, look: Look = IRON): void {
  b.wear(look);
  const z = wide * 0.35;
  const p = (x: number, y: number): THREE.Vector3 => V(x * wide, y * long, z);
  const face = (list: [number, number][]): void => { for (let i = 1; i + 1 < list.length; i++) for (const q of [list[0], list[i], list[i + 1]]) b.vertex(p(q[0], q[1]), V(0, 0, 1), 0, 0); };
  face([[-0.8, -0.18], [0.8, -0.18], [0.45, 0.60], [-0.45, 0.60]]);
  face([[-0.45, 0.60], [0.45, 0.60], [1.35, 0.74], [0, 1.0], [-1.35, 0.74]]);
  facing(b, 0, 0, 0, () => { b.lathe(0, 0, [[wide * 1.5, 0], [wide * 1.5, z * 1.1], [0.001, z * 1.5]], 12); });
}
export const handAngle = (hours: number): [number, number] => [((hours % 12) / 12) * TAU, (hours % 1) * TAU];

/** The face of a clock on a wall that looks to +z, and its hands when `hours` is given. Lit from behind at night. */
export function dial(b: TownBuilder, r: number, hours: number | null, frame: Look = BRASS, lit = 0.8): void {
  const deep = 0.05 + r * 0.05, n = r > 2 ? 48 : r > 0.8 ? 30 : 20;
  facing(b, 0, 0, 0, () => {
    b.wear(frame).lathe(0, 0, [[r * 1.16, 0], [r * 1.16, deep * 0.9], [r * 1.10, deep * 1.5], [r * 1.02, deep * 1.3], [r * 1.0, deep * 0.6]], n);
    b.wear({ layer: OPAL, tint: [0.74, 0.69, 0.57], rough: lit, weather: 0 }).lathe(0, 0, [[r * 1.02, deep * 0.62], [0.001, deep * 0.62]], n);
  });
  const z = deep * 0.7;
  for (let i = 0; i < (b.fine && r > 0.4 ? 60 : 12); i++) {
    const five = !(b.fine && r > 0.4) || i % 5 === 0, a = b.fine && r > 0.4 ? i / 60 : i / 12, big = five && Math.round(a * 12) % 3 === 0;
    spun(b, 0, 0, z, -a * TAU, () => { b.wear(IRON).box(0, r * (five ? 0.80 : 0.92), 0, r * (big ? 0.085 : five ? 0.05 : 0.014), r * (big ? 0.24 : five ? 0.18 : 0.06), 0.008 + r * 0.004, 'Z'); });
  }
  if (b.fine && r > 0.8) facing(b, 0, 0, z, () => { b.wear(IRON); for (const q of [0.67, 0.965]) b.lathe(0, 0, [[r * q, 0.004], [r * (q - 0.012), 0.004]], n); });
  if (hours === null) return;
  const [h, m] = handAngle(hours);
  spun(b, 0, 0, z + 0.012, -h, () => hand(b, r * 0.56, r * 0.055));
  spun(b, 0, 0, z + 0.03 + r * 0.02, -m, () => hand(b, r * 0.86, r * 0.036));
}

const P2 = (r: number, y0: number) => (a: number, q: number, z: number): THREE.Vector3 => V(Math.sin(a) * (r + q), y0 + Math.cos(a) * (r + q), z);
/** Cut stones round an opening `w` wide whose crown stands at y = h: `t` broad, `d` deep, their front at z = 0. */
export function archStones(b: TownBuilder, w: number, h: number, t: number, d: number, look: (k: number) => Look = cut, foot = 0): void {
  const r = w / 2, y0 = h - r, P = P2(r, y0), n = b.fine ? Math.max(9, Math.round((r * 3.14) / 0.42) | 1) : 7, rows = b.fine ? Math.max(1, Math.round((y0 - foot) / 0.5)) : 1;
  for (const s of [-1, 1]) for (let i = 0; i < rows; i++) { b.wear(look(0.86 + b.rnd() * 0.26)); const y = foot + ((y0 - foot) * (i + 0.5)) / rows; b.box(s * (r + t / 2), y, -d / 2, t + (i % 2 ? 0.05 : 0), (y0 - foot) / rows - (b.fine ? 0.014 : 0), d, i ? 'y' : ''); }
  for (let i = 0; i < n; i++) {
    const a = (i / n - 0.5) * Math.PI + (b.fine ? 0.006 : 0), c = ((i + 1) / n - 0.5) * Math.PI - (b.fine ? 0.006 : 0), key = i === (n - 1) / 2, q = t + (key ? 0.12 * t + 0.04 : 0), z = key ? 0.05 : 0;
    b.wear(look(0.86 + b.rnd() * 0.26));
    b.quad(P(a, 0, z), P(c, 0, z), P(c, q, z), P(a, q, z));
    b.quad(P(c, 0, z), P(a, 0, z), P(a, 0, -d), P(c, 0, -d));
    b.quad(P(a, q, z), P(c, q, z), P(c, q, -d), P(a, q, -d));
  }
}
/** A flat face the shape of an arched opening, looking to +z. For glass u and v run from 0 to 1. */
export function archFace(b: TownBuilder, w: number, h: number, z: number, look: Look, unit = false): void {
  const r = w / 2, y0 = h - r, n = b.fine ? 12 : 6, out = V(0, 0, 1);
  b.wear(look);
  const put = (x: number, y: number): void => b.vertex(V(x, y, z), out, unit ? x / w + 0.5 : x, unit ? y / h : y);
  put(-r, 0); put(r, 0); put(r, y0); put(-r, 0); put(r, y0); put(-r, y0);
  for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * Math.PI, c = ((i + 1) / n - 0.5) * Math.PI; put(0, y0); put(Math.sin(c) * r, y0 + Math.cos(c) * r); put(Math.sin(a) * r, y0 + Math.cos(a) * r); }
}
/** The wall round an arched opening: x0..x1, 0..y1, looking to +z. */
export function archWall(b: TownBuilder, x0: number, x1: number, y1: number, w: number, h: number, look: Look): void {
  const r = w / 2, y0 = h - r, n = b.fine ? 14 : 6, out = V(0, 0, 1);
  b.wear(look).panel(x0, -r, 0, y1); b.wear(look).panel(r, x1, 0, y1);
  const put = (x: number, y: number): void => b.vertex(V(x, y, 0), out, x, y);
  for (let i = 0; i < n; i++) { const xa = -r * Math.cos((i / n) * Math.PI), xb = -r * Math.cos(((i + 1) / n) * Math.PI), ya = y0 + Math.sqrt(Math.max(0, r * r - xa * xa)), yb = y0 + Math.sqrt(Math.max(0, r * r - xb * xb)); put(xa, ya); put(xb, yb); put(xb, y1); put(xa, ya); put(xb, y1); put(xa, y1); }
}
/** A tall arched window of small panes in a wall that looks to +z, with lamplight behind it at night. */
export function archWindow(b: TownBuilder, x: number, y: number, w: number, h: number, stoneRing = true): void {
  const lit = b.rnd() < 0.75 ? 0.6 + b.rnd() * 0.5 : 0.04;
  b.moved(x, y, 0, 0, () => {
    archFace(b, w, h, 0.02, { layer: GLASS, metres: b.rnd() * 6, tint: [lit, lit, lit], weather: 0 }, true);
    if (lit > 0.2) b.panes.push({ at: b.world(V(0, h / 2, 0.15)), before: b.world(V(0, h / 2, 1.15)), lit: lit * Math.min(1.8, w * h * 0.6) });
    if (stoneRing) archStones(b, w, h, 0.2, 0.12, cut); 
    b.wear(cut(0.96)).box(0, -0.07, 0.08, w + 0.56, 0.14, 0.26);
    b.wear(IRON);
    const nx = b.fine ? Math.max(3, Math.round(w / 0.42)) : 2, ny = b.fine ? Math.max(3, Math.round(h / 0.5)) : 2, r = w / 2;
    for (let i = 1; i < nx; i++) { const q = -r + (w * i) / nx, top = h - r + Math.sqrt(Math.max(0, r * r - q * q)); b.box(q, top / 2, 0.04, 0.035, top, 0.03, 'zyY'); }
    for (let i = 1; i < ny; i++) { const q = (h * i) / ny, half = q < h - r ? r : Math.sqrt(Math.max(0, r * r - (q - h + r) ** 2)); b.box(0, q, 0.04, half * 2, 0.035, 0.03, 'zxX'); }
  });
}

/** A pipe through a list of points, with a collar at every bend. */
export function pipe(b: TownBuilder, line: THREE.Vector3[], r: number, look: Look = COPPER): void {
  for (let i = 1; i < line.length; i++) {
    b.wear(look).pole(line[i - 1], line[i], r, r, 10, i === 1 || i === line.length - 1);
    const d = line[i].clone().sub(line[i - 1]).normalize();
    b.wear(BRASS);
    for (const [p, s] of [[line[i - 1], 1], [line[i], -1]] as const) { const q = p.clone().addScaledVector(d, s * r * 1.2); b.pole(q.clone().addScaledVector(d, -r * 0.35), q.clone().addScaledVector(d, r * 0.35), r * 1.32, r * 1.32, 10); }
  }
  b.wear(look);
  for (let i = 1; i + 1 < line.length; i++) { const p = line[i]; b.lathe(p.x, p.z, [[0.001, p.y - r * 1.12], [r * 0.8, p.y - r * 0.8], [r * 1.12, p.y], [r * 0.8, p.y + r * 0.8], [0.001, p.y + r * 1.12]], 10); }
}
/** A round gauge with a needle, looking to +z. */
export function gauge(b: TownBuilder, x: number, y: number, z: number, r: number): void {
  b.moved(x, y, z, 0, () => {
    facing(b, 0, 0, 0, () => { b.wear(BRASS).lathe(0, 0, [[r * 1.15, 0], [r * 1.15, 0.06], [r, 0.07], [r, 0.04]], 16); b.wear(paint([0.72, 0.68, 0.58])).lathe(0, 0, [[r, 0.045], [0.001, 0.045]], 16); });
    spun(b, 0, 0, 0.055, 0.5 - b.rnd() * 2.2, () => { b.wear(paint([0.45, 0.03, 0.02])).box(0, r * 0.35, 0, r * 0.09, r * 0.8, 0.006); });
  });
}
/** A hand wheel on a spindle, looking to +z. */
export function valve(b: TownBuilder, x: number, y: number, z: number, r: number): void {
  b.wear(IRON).pole(V(x, y, z - 0.16), V(x, y, z + 0.03), r * 0.16, r * 0.16, 8);
  facing(b, x, y, z, () => { b.wear(paint([0.36, 0.035, 0.02])); const n = 18; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = ((i + 1) / n) * TAU; b.pole(V(Math.sin(a) * r, 0, Math.cos(a) * r), V(Math.sin(c) * r, 0, Math.cos(c) * r), r * 0.13, r * 0.13, 6, false); } for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; b.pole(V(0, 0, 0), V(Math.sin(a) * r, 0, Math.cos(a) * r), r * 0.08, r * 0.08, 5, false); } });
}
/** A row of rivets from a to b. */
export function rivets(b: TownBuilder, a: THREE.Vector3, c: THREE.Vector3, out: THREE.Vector3, n: number, r = 0.03): void {
  if (!b.fine) return;
  for (let i = 0; i < n; i++) { const p = a.clone().lerp(c, n > 1 ? i / (n - 1) : 0.5); b.pole(p, p.clone().addScaledVector(out, r * 0.8), r, r * 0.6, 6); }
}

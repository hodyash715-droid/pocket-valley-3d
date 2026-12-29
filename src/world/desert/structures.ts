import * as THREE from 'three';
import type { DesertHouse } from '../../data/desert';
import { V, doorOn, lantern, windowOn, type TownBuilder } from '../town/craft';
import { awning, counter, onWall, produce } from '../town/houses';
import { healerSign } from '../town/props';
import { BOARDS, CLAY, CLIFF, OAK, PLAIN, PLASTER } from '../town/surfaces';

/** What people built and what grows in the desert: earth houses, market, caravan, palms, cacti, sun gate. */

export type Tone = [number, number, number];
const GOLD = { layer: PLAIN, tint: [1.05, 0.58, 0.11] as Tone, rough: 0.52, weather: 0 };
const EARTH: Tone[] = [[0.98, 0.60, 0.33], [1.06, 0.72, 0.42], [0.90, 0.50, 0.28], [1.12, 0.84, 0.54], [1.00, 0.64, 0.37]];
const TEAL: Tone = [0.035, 0.17, 0.19];
const sand = (b: TownBuilder, k = 1): void => { b.wear({ layer: CLIFF, metres: 3, tint: [1.62 * k, 0.94 * k, 0.46 * k], weather: 0.04 }); };
export const tone = (hex: number, k = 1): Tone => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };

/** Walls of earth with every corner rounded off by hand, a little wider at the foot. */
function earthBody(b: TownBuilder, w: number, d: number, h: number, tint: Tone, y0 = -0.2): void {
  const per = b.fine ? 5 : 2, r = 0.42, rows: THREE.Vector3[][] = [];
  const levels: [number, number][] = [[-0.16, y0], [-0.10, h * 0.2], [-0.03, h * 0.55], [0, h * 0.86], [0.02, h - 0.12], [0.10, h - 0.02], [0.24, h], [0.36, h - 0.05], [0.42, h - 0.3]];
  const ring: { x: number; z: number; nx: number; nz: number }[] = [];
  for (let q = 0; q < 4; q++) {
    const cx = (q === 0 || q === 1 ? 1 : -1) * (w / 2 - r), cz = (q === 0 || q === 3 ? 1 : -1) * (d / 2 - r);
    for (let k = 0; k <= per; k++) {
      const a = (q + k / per) * (Math.PI / 2);
      ring.push({ x: cx, z: cz, nx: Math.sin(a), nz: Math.cos(a) });
    }
    if (b.fine) {
      const here = ring[ring.length - 1], n = (q + 1) % 4;
      const tx = (n === 0 || n === 1 ? 1 : -1) * (w / 2 - r), tz = (n === 0 || n === 3 ? 1 : -1) * (d / 2 - r);
      for (const t of [0.25, 0.5, 0.75]) ring.push({ x: here.x + (tx - here.x) * t, z: here.z + (tz - here.z) * t, nx: here.nx, nz: here.nz });
    }
  }
  ring.push(ring[0]);
  const s = b.rnd() * 9;
  for (const p of ring) {
    rows.push(levels.map(([inset, y], j) => {
      const wob = b.fine ? 0.035 * Math.sin(p.x * 1.9 + p.z * 1.3 + j * 1.7 + s) : 0;
      const o = r - inset + (j < 6 ? wob : 0);
      return V(p.x + p.nx * o, y + (j > 3 ? wob * 0.8 : 0), p.z + p.nz * o);
    }));
  }
  b.wear({ layer: PLASTER, metres: 3.2, tint, weather: 0.05 }).skin(rows, 0.42, 0.42);
  b.quad(V(-w / 2 + 0.3, h - 0.3, d / 2 - 0.3), V(w / 2 - 0.3, h - 0.3, d / 2 - 0.3), V(w / 2 - 0.3, h - 0.3, -d / 2 + 0.3), V(-w / 2 + 0.3, h - 0.3, -d / 2 + 0.3), 0, 0, 0.85);
}

/** A jar turned on the wheel. */
export function jar(b: TownBuilder, x: number, z: number, s: number, tint: Tone, y = 0): void {
  b.wear({ layer: CLAY, metres: 1.4, tint, weather: 0 });
  b.lathe(x, z, ([[0.16, 0], [0.27, 0.16], [0.31, 0.36], [0.25, 0.56], [0.13, 0.68], [0.12, 0.76], [0.18, 0.82], [0.13, 0.80], [0.10, 0.6]] as [number, number][]).map(([r, h]) => [r * s, y + h * s]), 14);
}

/** A woven carpet, hung on a wall or spread on the ground (`flat`). */
export function carpet(b: TownBuilder, x: number, y: number, z: number, w: number, h: number, colour: Tone, flat = false): void {
  const nx = b.fine ? 12 : 4, ny = b.fine ? 18 : 6, rows: THREE.Vector3[][] = [];
  for (let i = 0; i <= nx; i++) {
    const row: THREE.Vector3[] = [];
    for (let j = 0; j <= ny; j++) {
      const u = (i / nx - 0.5) * w, v = (j / ny) * h;
      row.push(flat ? V(x + u, y + 0.02 + 0.008 * Math.sin(i * 1.3 + j), z + h / 2 - v) : V(x + u, y + v, z + 0.015 * Math.sin(j * 0.9)));
    }
    rows.push(row);
  }
  const cream: Tone = [0.60, 0.50, 0.34], dark: Tone = [0.10, 0.035, 0.03];
  b.cloth(rows, (i, j) => {
    const edge = Math.min(i, nx - 1 - i, j, ny - 1 - j);
    if (edge === 0) return dark;
    if (edge === 1 && b.fine) return cream;
    const k = Math.abs(i - (nx - 1) / 2) + Math.abs(((j + 1) % 6) - 2.5);
    return k < 1.6 ? cream : k < 3.1 ? TEAL.map((q) => q * 1.6) as Tone : colour;
  }, flat ? 0 : 0.01, (_i, j) => (flat ? 0 : 1 - j / ny));
}

export function earthHouse(b: TownBuilder, h: DesertHouse, k: number): void {
  const side = h.door !== 'south', w = side ? h.d : h.w, d = side ? h.w : h.d, turn = h.door === 'west' ? -Math.PI / 2 : h.door === 'east' ? Math.PI / 2 : 0;
  const tint = EARTH[k % EARTH.length], cloth = tone(h.cloth, 0.8);
  b.moved(0, 0, 0, turn, () => {
    earthBody(b, w, d, h.h, tint);
    // beams of the roof look out over the door
    const n = b.fine ? Math.round(w / 0.85) : 4;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.6 + ((w - 1.2) * i) / (n - 1);
      b.wear({ layer: OAK, tint: [0.95, 0.72, 0.52], weather: 0.05 });
      b.pole(V(x, h.h - 0.62, d / 2 - 0.3), V(x + (b.rnd() - 0.5) * 0.05, h.h - 0.64, d / 2 + 0.34 + b.rnd() * 0.1), 0.085, 0.075, 9);
    }
    onWall(b, 0, d / 2 + 0.05, () => {
      // the door sits in a rounded frame of darker earth
      b.wear({ layer: PLASTER, metres: 2, tint: [tint[0] * 0.74, tint[1] * 0.68, tint[2] * 0.64], weather: 0 });
      for (const s of [-1, 1]) b.box(s * 0.78, 1.0, 0.04, 0.22, 2.1, 0.2);
      b.box(0, 2.16, 0.04, 1.78, 0.24, 0.24);
      doorOn(b, { x: 0, y: 0.06, w: 1.12, h: 1.92, kind: 'door' }, TEAL, 0.02);
      for (const s of [-1, 1]) {
        const x = s * (w / 2 - 1.15);
        if (w > 5) windowOn(b, { x, y: 1.05, w: 0.72, h: 0.86, kind: 'window', shutters: b.fine }, TEAL, 0.1);
      }
      lantern(b, 1.2, 2.05, 0.42, 0.34);
      awning(b, -1.15, 1.15, 0.12, 2.75, 1.55, 2.32, cloth);
      b.wear({ layer: OAK, tint: [0.95, 0.74, 0.55], weather: 0 });
      for (const s of [-1, 1]) b.pole(V(s * 1.12, 0, 1.52), V(s * 1.12, 2.34, 1.52), 0.045, 0.04, 7);
    });
    onWall(b, 1, w / 2 + 0.05, () => { windowOn(b, { x: 0, y: 1.15, w: 0.7, h: 0.8, kind: 'window' }, TEAL, 0.1); if (b.fine) carpet(b, 1.3 * (d > 5 ? 1 : 0.9), 0.75, 0.1, 0.9, 1.5, cloth); });
    onWall(b, 3, w / 2 + 0.05, () => { windowOn(b, { x: 0.6, y: 1.15, w: 0.7, h: 0.8, kind: 'window' }, TEAL, 0.1); });
    if (h.dome) {
      const r = Math.min(w, d) * 0.33;
      b.wear({ layer: PLASTER, metres: 3, tint: [tint[0] * 1.12, tint[1] * 1.18, tint[2] * 1.25], weather: 0 });
      const pts: [number, number][] = [[r * 1.08, h.h - 0.4], [r * 1.08, h.h + 0.32], [r * 1.0, h.h + 0.38]];
      for (let i = 1; i <= 9; i++) { const a = (i / 9) * (Math.PI / 2); pts.push([Math.max(0.001, r * Math.cos(a) * (1 + 0.05 * Math.sin(a * 2))), h.h + 0.38 + r * 1.06 * Math.sin(a)]); }
      b.lathe(0, 0, pts, 26);
      b.wear(GOLD).lathe(0, 0, [[0.07, h.h + 0.34 + r * 1.06], [0.05, h.h + 0.55 + r * 1.06], [0.13, h.h + 0.68 + r * 1.06], [0.02, h.h + 0.82 + r * 1.06], [0.001, h.h + 1.1 + r * 1.06]], 10);
      for (let i = 0; i < 4; i++) b.moved(0, 0, 0, (i * Math.PI) / 2 + 0.785, () => { windowOn(b, { x: 0, y: h.h + 0.0, w: 0.3, h: 0.26, kind: 'window', lit: 0.7 }, TEAL, 0.05); });
    } else {
      // a roof terrace: a shade of palm mats on poles, cushions, and the stair up to it
      const y = h.h - 0.3;
      b.wear({ layer: OAK, tint: [0.95, 0.74, 0.55], weather: 0 });
      for (const i of [-1, 1]) for (const j of [-1, 1]) b.pole(V(i * w * 0.24, y, -0.3 + j * d * 0.2), V(i * w * 0.24, y + 1.95, -0.3 + j * d * 0.2), 0.05, 0.045, 7);
      for (const j of [-1, 1]) b.pole(V(-w * 0.28, y + 1.95, -0.3 + j * d * 0.2), V(w * 0.28, y + 1.95, -0.3 + j * d * 0.2), 0.045, 0.045, 7);
      const rows: THREE.Vector3[][] = [];
      for (let i = 0; i <= 8; i++) rows.push(Array.from({ length: 7 }, (_, j) => V((i / 8 - 0.5) * w * 0.58, y + 2.0 - 0.14 * Math.sin((i / 8) * Math.PI) * Math.sin((j / 6) * Math.PI), -0.3 + (0.5 - j / 6) * d * 0.5)));
      b.cloth(rows, (i) => (i % 2 ? cloth : [0.62, 0.55, 0.42]), 0.03, (i) => Math.sin((i / 8) * Math.PI));
      b.wear({ layer: PLASTER, metres: 2.4, tint: [tint[0] * 0.9, tint[1] * 0.86, tint[2] * 0.84], weather: 0 });
      const st = 9;
      for (let i = 0; i < st; i++) b.box(-w / 2 - 0.42, ((i + 1) / st) * (h.h - 0.1) * 0.5, d / 2 - 0.5 - i * 0.42, 0.8, ((i + 1) / st) * (h.h - 0.1), 0.42);
    }
    // jars by the door
    for (let i = 0; i < 3; i++) jar(b, -1.65 - i * 0.42 + b.rnd() * 0.1, d / 2 + 0.42 + b.rnd() * 0.18, 0.62 + b.rnd() * 0.45, i % 2 ? [1.0, 0.85, 0.7] : [0.75, 0.55, 0.45]);
  });
}

export function signOfTheHealer(b: TownBuilder): void {
  healerSign(b, 2.2, 0.42);
}

export function stall(b: TownBuilder, w: number, d: number, colour: number, k: number): void {
  const z = d / 2;
  b.moved(0, 0, 0, -Math.PI / 2, () => {
    counter(b, 0, 0.3, w, [0.9, 0.62, 0.42]);
    b.wear({ layer: OAK, tint: [0.95, 0.74, 0.55], weather: 0 });
    for (const i of [-1, 1]) for (const j of [-1, 1]) b.pole(V((i * w) / 2, 0, j * z), V((i * w) / 2, j > 0 ? 2.15 : 2.6, j * z), 0.05, 0.045, 8);
    awning(b, -w / 2 - 0.15, w / 2 + 0.15, -z - 0.05, 2.62, z + 0.2, 2.12, tone(colour, 0.8));
    const goods: Tone[] = k ? [[0.62, 0.10, 0.03], [0.62, 0.40, 0.05], [0.20, 0.30, 0.05]] : [[0.38, 0.05, 0.10], [0.66, 0.30, 0.04], [0.30, 0.13, 0.05]];
    goods.forEach((g, i) => produce(b, -w / 2 + 0.55 + i * ((w - 1.1) / 2), 0.32, 1.02, 0.14, g, 0.07));
    for (const s of [-1, 1]) jar(b, s * (w / 2 - 0.4), -z + 0.2, 0.75, [0.95, 0.8, 0.62]);
  });
}

/** The caravan's covered wagon: high spoked wheels, a painted body and a bow of striped cloth. Runs along x. */
export function wagon(b: TownBuilder, colour = 0xc8503c): void {
  const L = 3.5, W = 1.7;
  b.wear({ layer: OAK, tint: [0.8, 0.62, 0.48], weather: 0 });
  for (const s of [-1, 1]) b.box(0, 0.78, s * 0.5, L + 0.5, 0.14, 0.14);
  b.pole(V(L / 2, 0.75, 0), V(L / 2 + 1.0, 0.42, 0), 0.06, 0.05, 8);
  b.wear({ layer: BOARDS, tint: [2.6, 0.75, 0.55], weather: 0 });
  b.box(0, 0.88, 0, L, 0.08, W);
  for (const s of [-1, 1]) for (let i = 0; i < (b.fine ? 4 : 1); i++) b.shade(0.92 + b.rnd() * 0.16).box(0, 1.0 + i * 0.17 + (b.fine ? 0 : 0.25), s * (W / 2 + 0.02 + i * 0.02), L, b.fine ? 0.16 : 0.66, 0.045);
  for (const s of [-1, 1]) b.box((s * L) / 2, 1.24, 0, 0.05, 0.6, W);
  b.wear(GOLD);
  for (const s of [-1, 1]) b.box(0, 1.62, s * (W / 2 + 0.1), L + 0.08, 0.05, 0.05);
  // wheels
  for (const x of [-L / 2 + 0.55, L / 2 - 0.55]) for (const s of [-1, 1]) {
    const r = 0.62;
    b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, r, s * (W / 2 + 0.2)), () => {
      b.wear({ layer: OAK, tint: [0.75, 0.56, 0.42], weather: 0 });
      b.lathe(0, 0, [[r - 0.10, -0.05], [r, -0.05], [r, 0.05], [r - 0.10, 0.05], [r - 0.10, -0.05]], 26, { smooth: false });
      b.lathe(0, 0, [[0.001, -0.13], [0.11, -0.11], [0.11, 0.11], [0.001, 0.13]], 12);
      for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.2832; b.pole(V(Math.sin(a) * 0.09, 0, Math.cos(a) * 0.09), V(Math.sin(a) * (r - 0.08), 0, Math.cos(a) * (r - 0.08)), 0.028, 0.024, 5, false); }
    });
  }
  // the cover over its hoops
  const c = tone(colour, 0.8), rows: THREE.Vector3[][] = [], nx = b.fine ? 20 : 8, na = b.fine ? 14 : 7;
  for (let i = 0; i <= nx; i++) {
    const x = (i / nx - 0.5) * (L + 0.3), sag = 0.05 * Math.abs(Math.sin((i / nx) * Math.PI * 4));
    rows.push(Array.from({ length: na + 1 }, (_, j) => { const a = -0.12 + (j / na) * (Math.PI + 0.24); return V(x, 1.62 + Math.sin(a) * (1.28 - sag), Math.cos(a) * (W / 2 + 0.12 - sag)); }));
  }
  b.cloth(rows, (i) => (Math.floor(i / (b.fine ? 2 : 1)) % 2 ? [0.62, 0.55, 0.42] : c), 0.012, () => 1);
  b.wear({ layer: PLAIN, tint: [0.03, 0.018, 0.012], weather: 0 }).box(0, 1.9, 0, L - 0.1, 1.2, 1.2);
  // bundles
  b.wear({ layer: CLAY, metres: 1.2, tint: [0.9, 0.7, 0.5], weather: 0 });
  jar(b, L / 2 + 0.45, 0.75, 0.8, [0.95, 0.75, 0.55]);
  jar(b, L / 2 + 0.85, 0.45, 0.6, [0.7, 0.52, 0.42]);
  lantern(b, -L / 2 - 0.18, 1.72, 0, 0);
}

/** A stem that follows a line of points; `ribs` > 0 gives it pleats. Closed at the top. */
export function stem(b: TownBuilder, line: THREE.Vector3[], r: (t: number) => number, sides: number, ribs = 0, deep = 0): void {
  const n = b.fine ? sides : Math.max(6, Math.round(sides / 3)), rows: THREE.Vector3[][] = Array.from({ length: n + 1 }, () => []);
  line.forEach((p, k) => {
    const dir = line[Math.min(line.length - 1, k + 1)].clone().sub(line[Math.max(0, k - 1)]).normalize();
    const s = V(1, 0, 0).addScaledVector(dir, -dir.x).normalize(), t = dir.clone().cross(s).negate();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, q = r(k / (line.length - 1)) * (ribs && b.fine ? 1 - deep * (0.5 - 0.5 * Math.cos(a * ribs)) : 1);
      rows[i].push(p.clone().addScaledVector(t, Math.cos(a) * q).addScaledVector(s, Math.sin(a) * q));
    }
  });
  b.skin(rows, 0.1, 0.2);
}

export function palm(b: TownBuilder, high: number): void {
  const r = b.rnd, lean = 0.5 + r() * 1.1, dirA = r() * 6.283, line: THREE.Vector3[] = [], n = b.fine ? 16 : 5;
  for (let i = 0; i <= n; i++) { const t = i / n; line.push(V(Math.sin(dirA) * lean * t * t, high * t - 0.15, Math.cos(dirA) * lean * t * t)); }
  b.wear({ layer: OAK, metres: 1.1, tint: [1.15, 0.92, 0.72], weather: 0 });
  stem(b, line, (t) => (0.20 - 0.07 * t + 0.09 * Math.max(0, 1 - t * 9)) * (b.fine ? 1 + 0.10 * (Math.round(t * n) % 2) : 1), 12);
  const top = line[n].clone(), fronds = b.fine ? 19 : 11;
  // dates under the crown
  if (b.fine) for (let k = 0; k < 3; k++) {
    const a = r() * 6.283;
    b.wear({ layer: PLAIN, tint: [0.42, 0.17, 0.035], rough: 0.5, weather: 0 });
    for (let i = 0; i < 22; i++) { const q = V(Math.sin(a) * 0.36 + (r() - 0.5) * 0.22, -0.3 - r() * 0.55, Math.cos(a) * 0.36 + (r() - 0.5) * 0.22).add(top); b.lathe(q.x, q.z, [[0.001, q.y - 0.045], [0.035, q.y], [0.001, q.y + 0.045]], 6); }
  }
  for (let k = 0; k < fronds; k++) {
    const a = (k / fronds) * 6.283 * 2.618 + r() * 0.3, up = 1 - (k / fronds) * 1.35, long = 2.3 + r() * 0.7, seg = b.fine ? 15 : 4;
    const side = V(Math.cos(a), 0, -Math.sin(a)), ph = r() * 6, g = 0.75 + r() * 0.5, old = k > fronds * 0.86;
    const c: Tone = old ? [0.24 * g, 0.155 * g, 0.065 * g] : [0.075 * g, 0.125 * g, 0.030 * g];
    const at = (t: number): THREE.Vector3 => top.clone().add(V(Math.sin(a) * long * (t - 0.12 * t * t), long * (up * 0.75 * t - (0.62 + up * 0.25) * t * t), Math.cos(a) * long * (t - 0.12 * t * t)));
    for (let i = 0; i < seg; i++) {
      const t0 = i / seg, t1 = (i + 1) / seg, p = at(t0), q = at(t1), dir = q.clone().sub(p).normalize(), nrm = side.clone().cross(dir).normalize();
      if (nrm.y < 0) nrm.negate();
      const w = 0.62 * Math.sin(Math.PI * Math.min(1, 0.10 + t0 * 0.92)) ** 0.7;
      if (!b.fine) {
        for (const s of [-1, 1]) {
          const e0 = p.clone().addScaledVector(side, s * w * 0.8).addScaledVector(nrm, -w * 0.3), e1 = q.clone().addScaledVector(side, s * w * 0.75).addScaledVector(nrm, -w * 0.3);
          for (const v of i === seg - 1 ? [p, q, e0] : [p, q, e1, p, e1, e0]) b.softVertex(v, nrm, 0, 0, c, 0.05 * t1, 0, ph, 1);
        }
        continue;
      }
      // leaflets, folded down from the rib
      for (const s of [-1, 1]) for (const h of [0.2, 0.7]) {
        const o = p.clone().lerp(q, h), tip = o.clone().addScaledVector(side, s * w).addScaledVector(dir, w * 0.75).addScaledVector(nrm, -w * (0.28 + r() * 0.25)), wide = dir.clone().multiplyScalar(0.032);
        const mid = o.clone().lerp(tip, 0.45).addScaledVector(nrm, 0.03), m2 = nrm.clone().addScaledVector(side, s * 0.4).normalize(), k2 = 0.85 + r() * 0.3, cc: Tone = [c[0] * k2, c[1] * k2, c[2] * k2];
        for (const v of [o.clone().sub(wide), o.clone().add(wide), mid.clone().add(wide), o.clone().sub(wide), mid.clone().add(wide), mid.clone().sub(wide), mid.clone().sub(wide), mid.clone().add(wide), tip]) b.softVertex(v, m2, 0, 0, v === tip ? [cc[0] * 1.3, cc[1] * 1.15, cc[2]] : cc, 0.04 * t1, 0, ph, 1);
      }
    }
  }
}

export function saguaro(b: TownBuilder, high: number): void {
  const r = b.rnd, g = 0.85 + r() * 0.35, wide = 0.24 + high * 0.022;
  const green = (): void => { b.wear({ layer: PLAIN, tint: [0.105 * g, 0.165 * g, 0.062 * g], rough: 0.8, weather: 0 }); };
  const trunk = (from: THREE.Vector3[], w: number): void => { stem(b, from, (t) => w * (t > 0.86 ? Math.sqrt(Math.max(0.0004, 1 - ((t - 0.86) / 0.14) ** 2)) : 0.88 + 0.12 * Math.sin(t * 3)), 40, 13, 0.22); };
  green();
  const n = b.fine ? 18 : 7;
  trunk(Array.from({ length: n + 1 }, (_, i) => V(0, (i / n) * high - 0.1, 0)), wide);
  const arms = 1 + Math.floor(r() * 3), turn = r() * 6.283;
  for (let k = 0; k < arms; k++) {
    const a = turn + k * 2.3 + r() * 0.5, y = high * (0.34 + r() * 0.2), out = 0.62 + r() * 0.2, up = high * (0.24 + r() * 0.22), pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, bend = Math.min(1, t / 0.4), e = bend * Math.PI * 0.5;
      pts.push(V(Math.sin(a) * out * Math.sin(e), y + out * 0.55 * (1 - Math.cos(e)) + Math.max(0, t - 0.4) / 0.6 * up, Math.cos(a) * out * Math.sin(e)));
    }
    green();
    trunk(pts, wide * 0.7);
  }
  // a crown of pale flowers
  if (b.fine) for (let i = 0; i < 9; i++) { const a = r() * 6.283; b.leaf(V(Math.sin(a) * wide * 0.5, high - 0.12, Math.cos(a) * wide * 0.5), V(Math.sin(a) * 0.6, 0.8, Math.cos(a) * 0.6), 0.13, [0.72, 0.62, 0.50]); }
}

export function barrelCactus(b: TownBuilder, s: number): void {
  const g = 0.8 + b.rnd() * 0.4, n = b.fine ? 9 : 4;
  b.wear({ layer: PLAIN, tint: [0.13 * g, 0.175 * g, 0.055 * g], rough: 0.8, weather: 0 });
  stem(b, Array.from({ length: n + 1 }, (_, i) => V(0, (i / n) * s * 0.95 - 0.05, 0)), (t) => s * 0.5 * Math.sqrt(Math.max(0.002, 1 - (2 * Math.min(1, 0.14 + t * 0.86) - 1) ** 2)), 44, 15, 0.2);
  if (b.fine) for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; b.leaf(V(Math.sin(a) * s * 0.16, s * 0.9, Math.cos(a) * s * 0.16), V(Math.sin(a) * 0.5, 0.8, Math.cos(a) * 0.5), 0.13, [0.62, 0.11, 0.12]); }
}

/** A rosette of thick blades. */
export function agave(b: TownBuilder, s: number): void {
  const r = b.rnd, n = b.fine ? 22 : 11;
  for (let k = 0; k < n; k++) {
    const a = k * 2.4, up = 0.25 + (k / n) * 0.95, long = s * (0.75 + r() * 0.3), g = 0.8 + r() * 0.4, d = V(Math.sin(a), 0, Math.cos(a)), side = V(Math.cos(a), 0, -Math.sin(a));
    const at = (t: number): THREE.Vector3 => V(0, 0.03, 0).addScaledVector(d, long * t * (1 - up * 0.45)).add(V(0, long * (up * t - 0.25 * t * t), 0));
    const w = (t: number): number => s * (b.fine ? 0.085 : 0.15) * (1 - t) * (0.7 + 1.6 * t * (1 - t) * 1.8) + 0.004, seg = b.fine ? 4 : 2, c: Tone = [0.12 * g, 0.18 * g, 0.115 * g];
    for (let i = 0; i < seg; i++) {
      const t0 = i / seg, t1 = (i + 1) / seg, p = at(t0), q = at(t1), nn = V(0, 1, 0).addScaledVector(d, -up * 0.7).normalize();
      for (const e of [-1, 1]) {
        const p1 = p.clone().addScaledVector(side, e * w(t0)).add(V(0, w(t0) * 0.5, 0)), q1 = q.clone().addScaledVector(side, e * w(t1)).add(V(0, w(t1) * 0.5, 0)), m = nn.clone().addScaledVector(side, -e * 0.5).normalize();
        for (const v of [p, q, q1, p, q1, p1]) b.softVertex(v, m, 0, 0, t1 === 1 && v === q ? [0.3, 0.2, 0.08] : c, 0.0, 0, 0, 1);
      }
    }
  }
}

/** A dry, twiggy bush with a few grey-green leaves. */
export function scrub(b: TownBuilder, s: number): void {
  const r = b.rnd, n = b.fine ? 26 : 9, green = r() < 0.5;
  for (let k = 0; k < n; k++) {
    const a = r() * 6.283, e = 0.35 + r() * 0.9, d = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), g = 0.7 + r() * 0.6;
    if (b.fine && k < 14) { b.wear({ layer: PLAIN, tint: [0.20 * g, 0.135 * g, 0.075 * g], rough: 1, weather: 0 }).pole(V(0, -0.02, 0), d.clone().multiplyScalar(s * (0.6 + r() * 0.4)), 0.014, 0.005, 4, false); }
    for (let i = 0; i < (b.fine ? 5 : 2); i++) {
      const p = d.clone().multiplyScalar(s * (0.45 + r() * 0.6)).add(V((r() - 0.5) * 0.22 * s, (r() - 0.5) * 0.18 * s, (r() - 0.5) * 0.22 * s));
      b.leaf(p, V(r() - 0.5, r(), r() - 0.5).normalize(), (b.fine ? 0.09 : 0.24) * (0.8 + r() * 0.5), green ? [0.17 * g, 0.185 * g, 0.085 * g] : [0.36 * g, 0.25 * g, 0.115 * g]);
    }
  }
}

/** Reeds and flowers at the water. */
export function reeds(b: TownBuilder, s: number): void {
  const r = b.rnd, n = b.fine ? 26 : 9;
  for (let k = 0; k < n; k++) {
    const a = r() * 6.283, q = r() * 0.32, base = V(Math.sin(a) * q, -0.05, Math.cos(a) * q), h = s * (0.7 + r() * 0.6), lean = V((r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5), g = 0.7 + r() * 0.6, side = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(0.022), ph = r() * 6;
    const c: Tone = [0.105 * g, 0.16 * g, 0.042 * g];
    let p = base;
    for (let i = 1; i <= 3; i++) {
      const t = i / 3, q1 = base.clone().add(V(0, h * t, 0)).addScaledVector(lean, t * t), w = 1 - t * 0.9;
      for (const v of [p.clone().sub(side), p.clone().add(side), q1.clone().addScaledVector(side, w), p.clone().sub(side), q1.clone().addScaledVector(side, w), q1.clone().addScaledVector(side, -w)]) b.softVertex(v, V(lean.x, 0.6, lean.z + 0.4).normalize(), 0, 0, c, 0.03 * t, 0, ph, 1);
      p = q1;
    }
  }
}

/** Broken stone: a ball cut by flat planes, in the colour of the canyon. */
export function stone(b: TownBuilder, s: number, tall = 0.7, tint?: Tone, weather = 0.02): void {
  const r = b.rnd, planes = Array.from({ length: 13 }, () => ({ n: V(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize(), h: 0.66 + r() * 0.34 }));
  const geo = new THREE.IcosahedronGeometry(1, b.fine ? 4 : 1).attributes.position, k = 0.85 + r() * 0.35, turn = r() * 6.28;
  sand(b, k);
  const g = 0.88 + r() * 0.2;
  b.wear({ layer: CLIFF, metres: 4.6, tint: tint ? [tint[0] * k, tint[1] * k, tint[2] * k] : [1.75 * k, g * k, 0.50 * k], weather });
  const at = (d: THREE.Vector3): THREE.Vector3 => { let q = 1.05; for (const p of planes) { const c = d.dot(p.n); if (c > 0.05) q = Math.min(q, p.h / c); } q *= 1 + 0.03 * Math.sin(d.x * 9 + d.y * 7); return V(d.x * q * s, (d.y * q + 0.45) * s * tall, d.z * q * s * 0.85); };
  b.moved(0, 0, 0, turn, () => {
    const p = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
    for (let i = 0; i < geo.count; i += 3) {
      for (let j = 0; j < 3; j++) p[j].copy(at(V(geo.getX(i + j), geo.getY(i + j), geo.getZ(i + j)).normalize()));
      const n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize(), ay = Math.abs(n.y), ax = Math.abs(n.x);
      for (const q of p) b.vertex(q, n, ay > 0.7 ? q.x : ax > 0.7 ? q.z : q.x, ay > 0.7 ? q.z : q.y);
    }
  });
}

/** A disc of beaten gold with rays, facing +z. */
function sunDisc(b: TownBuilder, x: number, y: number, z: number, r: number): void {
  b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, z), () => {
    b.wear(GOLD).lathe(0, 0, [[r, -0.05], [r, 0.06], [r * 0.9, 0.10], [r * 0.86, 0.05], [r * 0.6, 0.06], [r * 0.56, 0.13], [r * 0.3, 0.2], [0.001, 0.22]], 40);
    const n = b.fine ? 16 : 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832, long = i % 2 ? 1.34 : 1.62, w = 0.10;
      const p = (an: number, q: number, h: number): THREE.Vector3 => V(Math.sin(an) * q * r, h, Math.cos(an) * q * r);
      const tip = p(a, long, 0.02), l = p(a - w, 1.02, 0.01), rr = p(a + w, 1.02, 0.01), m = p(a, 1.02, 0.09);
      for (const [q0, q1, q2] of [[l, m, tip], [m, rr, tip]]) { const nn = q1.clone().sub(q0).cross(q2.clone().sub(q0)).normalize(); if (nn.y < 0) { nn.negate(); b.vertex(q0, nn, 0, 0); b.vertex(q2, nn, 0, 1); b.vertex(q1, nn, 1, 0); } else { b.vertex(q0, nn, 0, 0); b.vertex(q1, nn, 1, 0); b.vertex(q2, nn, 0, 1); } }
    }
  });
}

/** A free-standing pillar of the court, its sun looking towards the middle (`face`). */
export function sunPillar(b: TownBuilder, face: number): void {
  b.moved(0, 0, 0, face, () => {
    sand(b, 0.92); b.box(0, 0.2, 0, 1.7, 0.55, 1.7).box(0, 0.58, 0, 1.4, 0.22, 1.4);
    sand(b); b.lathe(0, 0, [[0.62, 0.68], [0.60, 1.4], [0.55, 4.3], [0.52, 4.4]], 20);
    b.wear({ layer: PLAIN, tint: TEAL, rough: 0.5, weather: 0 }).lathe(0, 0, [[0.605, 1.5], [0.63, 1.54], [0.625, 1.72], [0.60, 1.76]], 20).lathe(0, 0, [[0.555, 3.92], [0.585, 3.96], [0.58, 4.12], [0.55, 4.16]], 20);
    b.wear(GOLD).lathe(0, 0, [[0.60, 1.80], [0.625, 1.83], [0.60, 1.86]], 20).lathe(0, 0, [[0.56, 3.82], [0.585, 3.85], [0.56, 3.88]], 20);
    sand(b, 1.05); b.lathe(0, 0, [[0.52, 4.38], [0.60, 4.6], [0.82, 4.85], [0.001, 4.86]], 20); b.box(0, 5.02, 0, 1.75, 0.34, 1.75).box(0, 5.28, 0, 1.45, 0.18, 1.45);
    sunDisc(b, 0, 2.85, 0.6, 0.40);
    lantern(b, 0, 2.1, 0.98, 0.36);
  });
}

/** Two leaning towers and a beam: the way into the court. */
export function hallGate(b: TownBuilder): void {
  for (const s of [-1, 1]) {
    sand(b); b.moved(s * 7.5, 0, 0, 0, () => {
      b.masonry(-1.25, 1.25, -0.3, 6.4, -1.0, 1.0, 0.45);
      sand(b, 1.06); b.box(0, 6.55, 0, 3.0, 0.4, 2.5).box(0, 6.88, 0, 2.6, 0.28, 2.1);
      b.wear({ layer: PLAIN, tint: TEAL, rough: 0.5, weather: 0 }).box(0, 5.75, 0, 2.7, 0.3, 2.2);
      b.wear(GOLD).box(0, 5.52, 0, 2.74, 0.07, 2.24).box(0, 5.98, 0, 2.7, 0.07, 2.2);
      sunDisc(b, 0, 3.6, 1.2, 0.62);
      b.cloth(Array.from({ length: 7 }, (_, i) => Array.from({ length: 9 }, (_v, j) => V((i / 6 - 0.5) * 0.9, 0.7 + j * 0.24, 1.42 - j * 0.03))), (i, j) => (i === 0 || i === 5 ? [0.66, 0.40, 0.08] : j === 1 ? [0.66, 0.40, 0.08] : [0.42, 0.05, 0.035]), 0.03, (_i, j) => 1 - j / 8);
    });
  }
  sand(b, 1.04); b.box(0, 7.25, 0, 18.2, 0.8, 1.9); sand(b, 0.95); b.box(0, 7.78, 0, 18.9, 0.28, 2.4);
  b.wear({ layer: PLAIN, tint: TEAL, rough: 0.5, weather: 0 }).box(0, 7.25, 0, 11.4, 0.42, 1.96);
  b.wear(GOLD); for (let i = 0; i < 13; i++) b.box(-5.1 + i * 0.85, 7.25, 0.985, 0.34, 0.1, 0.02);
  sunDisc(b, 0, 7.35, 0.98, 0.92);
  // steps of broken stone at the feet
  for (const s of [-1, 1]) b.moved(s * 9.4, 0, 0.9, 0, () => stone(b, 0.8));
}

/** The front of the sun gate, carved out of the rock behind the Warden. */
export function sunGate(b: TownBuilder): void {
  sand(b); b.masonry(-8.6, 8.6, -0.4, 9.4, -2.6, -0.6, 0.1);
  // steps
  for (let i = 0; i < 4; i++) { sand(b, 0.96 + i * 0.03); b.box(0, 0.12 + i * 0.22, 0.75 - i * 0.36, 7.6 - i * 0.7, 0.24, 2.4 - i * 0.6); }
  // the closed gate: dark, with golden bands
  b.wear({ layer: PLAIN, tint: [0.045, 0.026, 0.018], rough: 0.7, weather: 0 }).box(0, 2.75, -0.55, 3.3, 3.9, 0.12);
  b.wear(GOLD); for (const y of [1.3, 2.3, 3.3, 4.3]) b.box(0, y, -0.47, 3.2, 0.09, 0.05);
  b.box(0, 2.75, -0.47, 0.08, 3.9, 0.05);
  sand(b, 0.86); for (const s of [-1, 1]) b.box(s * 1.95, 2.7, -0.42, 0.6, 4.2, 0.5);
  b.box(0, 4.98, -0.42, 4.9, 0.5, 0.56);
  // half columns and what they carry
  for (const x of [-7.3, -4.4, 4.4, 7.3]) {
    sand(b, 0.92); b.box(x, 0.3, -0.35, 1.7, 0.7, 1.3);
    sand(b, 1.03); b.lathe(x, -0.45, [[0.66, 0.6], [0.60, 1.6], [0.56, 6.6], [0.66, 6.9], [0.86, 7.2]], 18);
    b.wear({ layer: PLAIN, tint: TEAL, rough: 0.5, weather: 0 }).lathe(x, -0.45, [[0.565, 6.0], [0.60, 6.04], [0.60, 6.34], [0.565, 6.38]], 18).lathe(x, -0.45, [[0.635, 1.1], [0.665, 1.14], [0.65, 1.42], [0.615, 1.46]], 18);
    b.wear(GOLD).lathe(x, -0.45, [[0.565, 5.86], [0.60, 5.9], [0.565, 5.94]], 18);
    sand(b, 0.95); b.box(x, 7.32, -0.35, 1.8, 0.3, 1.4);
  }
  sand(b, 1.05); b.box(0, 7.85, -0.45, 17.4, 0.8, 1.4); sand(b, 0.95); b.box(0, 8.4, -0.35, 18, 0.32, 1.8);
  b.wear({ layer: PLAIN, tint: TEAL, rough: 0.5, weather: 0 }).box(0, 7.85, 0.26, 16.4, 0.34, 0.04);
  b.wear(GOLD); for (let i = 0; i < 27; i++) b.box(-7.8 + i * 0.6, 7.85, 0.29, 0.24, 0.1, 0.02);
  sunDisc(b, 0, 6.35, -0.5, 0.95);
  for (const s of [-1, 1]) b.cloth(Array.from({ length: 9 }, (_, i) => Array.from({ length: 13 }, (_v, j) => V(s * 5.85 + (i / 8 - 0.5) * 1.5, 1.6 + j * 0.42, -0.42 - 0.01 * Math.sin(i)))), (i, j) => (i === 0 || i === 7 || j === 0 ? [0.66, 0.40, 0.08] : (i + j) % 5 === 0 ? [0.60, 0.50, 0.34] : [0.42, 0.05, 0.035]), 0.05, (_i, j) => 1 - j / 12);
}

/** A waymarker: a slab of stone on edge with lines cut into it. */
export function marker(b: TownBuilder): void {
  sand(b, 0.9); b.box(0, 0.08, 0, 1.3, 0.26, 0.7);
  sand(b, 1.05); b.box(0, 0.95, 0, 1.1, 1.6, 0.26);
  b.wear({ layer: PLAIN, tint: TEAL, rough: 0.6, weather: 0 }).box(0, 1.55, 0.12, 0.86, 0.10, 0.04);
  b.wear({ layer: PLAIN, tint: [0.10, 0.045, 0.025], rough: 0.9, weather: 0 });
  for (let i = 0; i < 4; i++) b.box(-0.05 * (i % 2), 1.34 - i * 0.17, 0.125, 0.78 - (i % 3) * 0.14, 0.05, 0.02);
  b.wear(GOLD).lathe(0, 0, [[0.12, 1.75], [0.16, 1.82], [0.001, 1.98]], 10);
}

/** A lamp on a twisted pole, wrapped with a strip of cloth. Its light hangs at 2.52 m like the valley's. */
export function desertLamp(b: TownBuilder): void {
  sand(b, 0.9); b.lathe(0, 0, [[0.30, -0.05], [0.27, 0.16], [0.12, 0.24]], 10);
  b.wear({ layer: OAK, tint: [0.95, 0.72, 0.52], weather: 0 }).pole(V(0, 0, 0), V(0.03, 2.95, 0.02), 0.075, 0.055, 9);
  b.wear({ layer: PLAIN, tint: [0.42, 0.05, 0.035], rough: 0.9, weather: 0 }).lathe(0.02, 0.01, [[0.085, 1.5], [0.09, 1.52], [0.088, 1.78], [0.08, 1.80]], 9);
  b.wear({ layer: PLAIN, tint: [0.09, 0.06, 0.04], rough: 0.5, weather: 0 }).box(0.02, 2.86, 0.24, 0.035, 0.035, 0.5);
  lantern(b, 0.02, 2.52, 0.44, 0);
}

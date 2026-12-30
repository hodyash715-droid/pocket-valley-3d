import * as THREE from 'three';
import type { JungleHouse } from '../../data/jungle';
import { V, doorOn, lantern, windowOn, type TownBuilder } from '../town/craft';
import { onWall } from '../town/houses';
import { BOARDS, CLIFF, FLAME, OAK, PLAIN } from '../town/surfaces';
import { carpet, jar, stem, stone, tone, type Tone } from '../desert/structures';

/** What people built in the Emerald Deep, what they left behind, and the greatest of its trees. */

const ROPE = { layer: PLAIN, tint: [0.30, 0.215, 0.105] as Tone, rough: 0.95, weather: 0 };
const GOLD = { layer: PLAIN, tint: [1.0, 0.60, 0.16] as Tone, rough: 0.4, weather: 0 };
const JADE: Tone = [0.035, 0.24, 0.125];
export const MOSSROCK: Tone = [0.62, 0.62, 0.50];
const OLDSTONE: Tone = [0.86, 0.82, 0.66];
const wood = (b: TownBuilder, k = 1): void => { const v = k * (0.84 + b.rnd() * 0.3); b.wear({ layer: OAK, tint: [0.98 * v, 0.80 * v, 0.60 * v], weather: 0.16 }); };
const bark = (b: TownBuilder, k = 1): void => { b.wear({ layer: OAK, metres: 2.6, tint: [0.88 * k, 0.80 * k, 0.66 * k], weather: 0.42 }); };
const plank = (b: TownBuilder, k = 1): void => { const v = k * (0.76 + b.rnd() * 0.42); b.wear({ layer: BOARDS, metres: 1.6, tint: [1.7 * v, 1.38 * v, 1.0 * v], weather: 0.16 }); };
/** Hewn stone of the temple, mossy where the rain gets at it. */
const hewn = (b: TownBuilder, k = 1, weather = 0.5): void => { const v = k * (0.88 + b.rnd() * 0.2); b.wear({ layer: CLIFF, metres: 3.2, tint: [OLDSTONE[0] * v, OLDSTONE[1] * v, OLDSTONE[2] * v], weather }); };
const LEAVES: Tone[] = [[0.055, 0.130, 0.026], [0.075, 0.165, 0.030], [0.040, 0.110, 0.038], [0.105, 0.175, 0.032]];
const green = (b: TownBuilder, k = 1): Tone => { const c = LEAVES[Math.floor(b.rnd() * 4)], v = k * (0.75 + b.rnd() * 0.5); return [c[0] * v, c[1] * v, c[2] * v]; };

/** A rope that hangs between two points. */
function rope(b: TownBuilder, a: THREE.Vector3, c: THREE.Vector3, sag: number, r: number, seg = b.fine ? 9 : 3): void {
  let p = a;
  for (let k = 1; k <= seg; k++) { const t = k / seg, q = a.clone().lerp(c, t); q.y -= sag * 4 * t * (1 - t); b.wear(ROPE).pole(p, q, r, r, 5, false); p = q; }
}

/** A hanging bridge: boards on two cables, a net of ropes to hold on to, posts at both ends. Runs along z, its boards at y = 0. */
export function ropeBridge(b: TownBuilder, w: number, d: number, turn = false): void {
  b.moved(0, 0, 0, turn ? Math.PI / 2 : 0, () => {
    const n = Math.round(d / (b.fine ? 0.27 : 0.8)), half = w / 2;
    for (let i = 0; i < n; i++) {
      const z = -d / 2 + ((i + 0.5) * d) / n, off = b.fine ? (b.rnd() - 0.5) * 0.16 : 0, tilt = b.fine ? (b.rnd() - 0.5) * 0.05 : 0;
      plank(b);
      b.moved(off, 0, z, tilt, () => b.box(0, -0.018 + (b.fine ? b.rnd() * 0.012 : 0), 0, w - 0.25 + (b.fine ? b.rnd() * 0.14 : 0), 0.06, d / n - (b.fine ? 0.035 : -0.02)));
    }
    for (const s of [-1, 1]) {
      const x = s * (half - 0.16), post = (z: number): THREE.Vector3 => V(s * (half + 0.05), 1.62, z);
      // cables under the boards
      b.wear(ROPE).pole(V(x, -0.085, -d / 2 - 0.4), V(x, -0.085, d / 2 + 0.4), 0.05, 0.05, 6, false);
      for (const e of [-1, 1]) {
        const z = e * (d / 2 + 0.12);
        wood(b, 0.9);
        b.pole(V(s * (half + 0.09), -0.9, z), V(s * (half + 0.04), 1.86, z), 0.13, 0.10, 10);
        for (let k = 0; k < 3; k++) b.wear(ROPE).lathe(s * (half + 0.05), z, [[0.12, 1.50 + k * 0.07], [0.145, 1.535 + k * 0.07], [0.12, 1.57 + k * 0.07]], 9);
        // stays back into the ground
        b.wear(ROPE).pole(V(s * (half + 0.05), 1.62, z), V(s * (half + 0.42), 0.0, z + e * 1.15), 0.026, 0.026, 5, false);
        wood(b); b.pole(V(s * (half + 0.40), -0.2, z + e * 1.12), V(s * (half + 0.48), 0.24, z + e * 1.26), 0.05, 0.045, 7);
      }
      // hand rope and the net below it
      const sag = 0.30 + d * 0.022, top = (t: number): THREE.Vector3 => { const p = post(-d / 2 - 0.12).lerp(post(d / 2 + 0.12), t); p.y -= sag * 4 * t * (1 - t) * 0.92; return p; };
      const seg = b.fine ? Math.round(d / 0.5) : Math.round(d / 1.7);
      for (let k = 0; k < seg; k++) {
        const a = top(k / seg), c = top((k + 1) / seg), za = a.z, zc = c.z;
        b.wear(ROPE).pole(a, c, 0.034, 0.034, 6, false);
        b.pole(V(a.x, a.y * 0.52, za), V(c.x, c.y * 0.52, zc), 0.017, 0.017, 4, false);
        b.pole(a, V(x, -0.05, za), 0.016, 0.016, 4, false);
        if (b.fine) { b.pole(V(a.x, a.y, za), V(c.x, c.y * 0.52, zc), 0.010, 0.010, 3, false).pole(V(a.x, a.y * 0.52, za), V(x, -0.03, zc), 0.010, 0.010, 3, false).pole(V(c.x, c.y, zc), V(a.x, a.y * 0.52, za), 0.010, 0.010, 3, false); }
      }
      // moss and small creepers that hang from the boards
      const hang = b.fine ? Math.round(d * 2.6) : Math.round(d * 0.8);
      for (let k = 0; k < hang; k++) vine(b, V(s * (half - 0.1 - b.rnd() * 0.25), -0.08, (b.rnd() - 0.5) * (d - 0.4)), 0.3 + b.rnd() ** 2 * 1.5, b.fine ? 0.9 : 1.6);
    }
  });
}

/** A creeper that hangs straight down, with leaves along it. `s` = size of the leaves. */
export function vine(b: TownBuilder, from: THREE.Vector3, long: number, s = 1): void {
  const seg = b.fine ? Math.max(2, Math.round(long / 0.32)) : Math.max(1, Math.round(long / 1.4)), ph = b.rnd() * 6, c = green(b);
  let p = from;
  for (let k = 1; k <= seg; k++) {
    const t = k / seg, q = V(from.x + 0.05 * Math.sin(ph + t * 5), from.y - long * t, from.z + 0.05 * Math.cos(ph + t * 4));
    if (b.fine) b.wear({ layer: PLAIN, tint: [0.055, 0.075, 0.022], rough: 0.9, weather: 0 }).pole(p, q, 0.009, 0.009, 3, false);
    for (let i = 0; i < (b.fine ? 2 : 1); i++) { const a = b.rnd() * 6.283, n = V(Math.sin(a), 0.35, Math.cos(a)).normalize(), v = 0.8 + b.rnd() * 0.5; b.leaf(p.clone().lerp(q, b.rnd()).addScaledVector(n, 0.04), n, (0.11 + b.rnd() * 0.07) * s * (b.fine ? 1 : 2.2) * (1 - t * 0.35), [c[0] * v, c[1] * v, c[2] * v], 3.1 + (b.rnd() - 0.5) * 0.8); }
    p = q;
  }
}

/** A liana from point to point, thick as an arm, with leaves in tufts. */
export function liana(b: TownBuilder, a: THREE.Vector3, c: THREE.Vector3, sag: number, r = 0.06): void {
  const n = b.fine ? 16 : 5, ph = b.rnd() * 6, line = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = a.clone().lerp(c, t); p.y -= sag * 4 * t * (1 - t); return p.add(V(0.12 * Math.sin(ph + t * 8), 0, 0.12 * Math.cos(ph + t * 7))); });
  bark(b, 0.8);
  stem(b, line, () => r, 7);
  for (let i = 1; i < n; i++) if (b.rnd() < 0.55) vine(b, line[i].clone().add(V(0, -r * 0.5, 0)), 0.3 + b.rnd() * 0.9);
}

/** Leaves laid in rings on a cone: the roof of a round house. */
function leafCone(b: TownBuilder, r: number, eave: number, top: number): void {
  const straw: Tone = [0.34, 0.235, 0.095], rows = b.fine ? 11 : 4;
  b.wear({ layer: PLAIN, tint: [0.12, 0.08, 0.035], rough: 1, weather: 0 });
  const core = (t: number, down: number): [number, number] => [Math.max(0.02, r * (1 - t) - 0.1), eave + (top - eave) * (t - 0.10 * Math.sin(Math.PI * t)) - down];
  b.lathe(0, 0, [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => core(t, 0.03)), 24);
  b.lathe(0, 0, [0, 0.5, 1].map((t) => core(t, 0.09)), 24, { inside: true });
  // a little hollow: steep at the top, shallower at the eaves
  const at = (a: number, t: number): THREE.Vector3 => { const q = r * (1 - t), y = eave + (top - eave) * (t + 0.10 * Math.sin(Math.PI * t) * -1); return V(Math.sin(a) * q, y, Math.cos(a) * q); };
  for (let j = 0; j < rows; j++) {
    const t = j / rows, n = Math.max(6, Math.round((b.fine ? 78 : 15) * (1 - t) + 4));
    for (let i = 0; i < n; i++) {
      const a = ((i + b.rnd() * 0.8) / n) * 6.2832, p = at(a, Math.min(0.99, t + 0.03)), q = at(a + (b.rnd() - 0.5) * 0.05, t - (1.3 / rows) * (0.9 + b.rnd() * 0.5)), out = V(Math.sin(a), 0, Math.cos(a)), nn = out.clone().multiplyScalar(top - eave).add(V(0, r, 0)).normalize();
      const side = V(out.z, 0, -out.x).multiplyScalar(((r * (1 - t) * 6.2832) / n) * (b.fine ? 0.85 : 0.62) * (0.8 + b.rnd() * 0.5)), k = 0.66 + b.rnd() * 0.52, fresh = b.rnd() < 0.12, c: Tone = fresh ? [0.13 * k, 0.19 * k, 0.05 * k] : [straw[0] * k, straw[1] * k, straw[2] * k], dark: Tone = [c[0] * 0.5, c[1] * 0.46, c[2] * 0.4], ph = b.rnd() * 6;
      p.addScaledVector(nn, 0.03); q.addScaledVector(nn, 0.06 + b.rnd() * 0.07);
      const a0 = p.clone().sub(side), a1 = p.clone().add(side), b0 = q.clone().addScaledVector(side, b.fine ? -0.45 : -0.85), b1 = q.clone().addScaledVector(side, b.fine ? 0.45 : 0.85);
      for (const [v, col, sway] of [[a0, dark, 0], [b0, c, 0.012], [b1, c, 0.012], [a0, dark, 0], [b1, c, 0.012], [a1, dark, 0]] as const) b.softVertex(v, nn, 0, 0, col, sway, 0, ph, 1);
    }
  }
  // the bound tip, with a knob of wood
  wood(b); b.lathe(0, 0, [[0.20, top - 0.22], [0.16, top + 0.12], [0.09, top + 0.2], [0.13, top + 0.32], [0.05, top + 0.46], [0.001, top + 0.52]], 12);
  for (let k = 0; k < 3; k++) b.wear(ROPE).lathe(0, 0, [[0.19 - k * 0.02, top - 0.14 + k * 0.08], [0.22 - k * 0.02, top - 0.10 + k * 0.08], [0.19 - k * 0.02, top - 0.06 + k * 0.08]], 12);
}

/** A round house of woven cane on a ring of stones, under a pointed roof of leaves. */
export function roundHouse(b: TownBuilder, h: JungleHouse, k: number): void {
  const r = Math.min(h.w, h.d) / 2 - 0.42, turn = h.door === 'west' ? -Math.PI / 2 : h.door === 'east' ? Math.PI / 2 : 0, cloth = tone(h.cloth, 0.8), y0 = 0.18;
  b.moved(0, 0, 0, turn, () => {
    b.wear({ layer: CLIFF, metres: 2.4, tint: [0.82, 0.80, 0.68], weather: 0.4 }).lathe(0, 0, [[r + 0.24, -0.2], [r + 0.22, y0 - 0.04], [r + 0.05, y0], [0.01, y0]], 28);
    // the weave: bands of cane, over and under
    const rows = b.fine ? Math.round(h.h / 0.085) : 6, n = b.fine ? 72 : 20, uprights = 18;
    const cane: Tone[] = [[0.42, 0.285, 0.125], [0.36, 0.235, 0.095], [0.50, 0.36, 0.17]];
    for (let j = 0; j < rows; j++) {
      const ya = y0 + (j / rows) * h.h, yb = y0 + ((j + 1) / rows) * h.h, bandOf = (y: number): Tone | null => { const t = (y - y0) / h.h; return t > 0.52 && t < 0.62 ? cloth : (t > 0.49 && t < 0.52) || (t > 0.62 && t < 0.65) ? [0.10, 0.06, 0.03] : null; };
      const c = bandOf((ya + yb) / 2) ?? cane[(j * 7) % 3], v = 0.85 + b.rnd() * 0.3;
      b.wear({ layer: PLAIN, tint: [c[0] * v, c[1] * v, c[2] * v], rough: 0.8, weather: 0.1 });
      const rowsOf: THREE.Vector3[][] = [];
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * 6.2832, wob = b.fine ? 0.035 * Math.cos(a * uprights + (j % 2) * Math.PI) : 0, q = r + wob;
        rowsOf.push([V(Math.sin(a) * (q - 0.02), ya, Math.cos(a) * (q - 0.02)), ...(b.fine ? [V(Math.sin(a) * (q + 0.035), (ya + yb) / 2, Math.cos(a) * (q + 0.035))] : []), V(Math.sin(a) * (q - 0.02), yb, Math.cos(a) * (q - 0.02))]);
      }
      b.skin(rowsOf, 0.1, 0.1);
    }
    // posts that carry the roof, a little outside
    const posts = 8;
    for (let i = 0; i < posts; i++) { const a = ((i + 0.5) / posts) * 6.2832, q = r + 0.10; wood(b, 0.92); b.pole(V(Math.sin(a) * (q + 0.06), -0.2, Math.cos(a) * (q + 0.06)), V(Math.sin(a) * q, y0 + h.h + 0.15, Math.cos(a) * q), 0.095, 0.08, 9); }
    for (const y of [y0 + h.h, y0 + h.h * 0.03]) { wood(b); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832, c = ((i + 1) / 16) * 6.2832, q = r + 0.10; b.pole(V(Math.sin(a) * q, y, Math.cos(a) * q), V(Math.sin(c) * q, y, Math.cos(c) * q), 0.05, 0.05, 6, false); } }
    onWall(b, 0, r + 0.02, () => {
      wood(b, 0.85);
      for (const s of [-1, 1]) b.pole(V(s * 0.70, 0, 0.12), V(s * 0.66, y0 + 2.16, 0.12), 0.085, 0.075, 8);
      b.pole(V(-0.86, y0 + 2.14, 0.12), V(0.86, y0 + 2.14, 0.12), 0.08, 0.08, 8);
      doorOn(b, { x: 0, y: y0, w: 1.1, h: 1.96, kind: 'door' }, k % 2 ? [0.17, 0.10, 0.03] : JADE, 0.02);
      lantern(b, 1.12, y0 + 2.0, 0.26, 0.32);
      // a skirt of cloth over the door
      const rowsOf: THREE.Vector3[][] = [], m = b.fine ? 14 : 5;
      for (let i = 0; i <= m; i++) { const x = (i / m - 0.5) * 1.6; rowsOf.push([V(x, y0 + 2.36, 0.16), V(x, y0 + 2.2, 0.52), V(x, y0 + 1.98 + 0.07 * Math.sin(i * 2.4), 0.74)]); }
      b.cloth(rowsOf, (i) => (i % 2 ? cloth : [0.60, 0.52, 0.36]), 0.02, (_i, j) => j * 0.5);
      plank(b); b.box(0, 0.07, 0.36, 1.5, 0.12, 0.5);
    });
    for (const a of [1.35, -1.35, Math.PI]) b.moved(0, 0, 0, a, () => { windowOn(b, { x: 0, y: y0 + 0.78, w: 0.66, h: 0.66, kind: 'window' }, k % 2 ? [0.20, 0.12, 0.05] : JADE, r + 0.05); });
    leafCone(b, r + 0.98, y0 + h.h - 0.34, y0 + h.h + 2.5);
    // things by the door: jars, a gourd, a mat, bundles that dry under the roof
    for (const s of [0, 1]) jar(b, -1.32 - s * 0.42, r - 0.05 - s * 0.36, 0.62 + b.rnd() * 0.25, s ? [0.55, 0.75, 0.5] : [0.95, 0.62, 0.4]);
    if (b.fine) {
      carpet(b, 0, 0.0, r + 1.15, 1.3, 0.9, cloth, true);
      for (let i = 0; i < 9; i++) {
        const a = -0.95 + i * 0.235; if (Math.abs(a) < 0.34) continue;
        const q = r + 0.5, x = Math.sin(a) * q, z = Math.cos(a) * q, y = y0 + h.h - 0.22;
        b.wear(ROPE).pole(V(x, y + 0.2, z), V(x, y - 0.1, z), 0.008, 0.008, 3, false);
        if (i % 3 === 0) b.wear({ layer: PLAIN, tint: [0.62, 0.30, 0.05], rough: 0.4, weather: 0 }).lathe(x, z, [[0.001, y - 0.42], [0.07, y - 0.38], [0.085, y - 0.3], [0.04, y - 0.2], [0.03, y - 0.13], [0.001, y - 0.09]], 10);
        else for (let j = 0; j < 8; j++) { const e = j * 0.8; b.leaf(V(x + Math.sin(e) * 0.05, y - 0.22 - b.rnd() * 0.12, z + Math.cos(e) * 0.05), V(Math.sin(e), 0.2, Math.cos(e)).normalize(), 0.2, i % 2 ? [0.40, 0.07, 0.05] : green(b, 1.3), 3.14); }
      }
    }
  });
}

/** A tree of a hundred metres' worth of years: board roots, a pale trunk, lianas, and a crown far up. */
export function giant(b: TownBuilder, r: number, high: number, crown = true): void {
  const rnd = b.rnd, fins = 5 + Math.floor(rnd() * 3), ph = rnd() * 6, n = b.fine ? 72 : 20, m = b.fine ? 34 : 9, rows: THREE.Vector3[][] = [];
  const lean = V((rnd() - 0.5) * high * 0.05, 0, (rnd() - 0.5) * high * 0.05);
  const at = (a: number, y: number): number => {
    const flare = Math.max(0, 1 - Math.max(0, y) / (r * 3.6)), fin = Math.max(0, Math.cos(a * fins + ph + 0.35 * Math.sin(a * 2 + ph))) ** 5;
    return r * (0.60 + 0.12 * flare + 0.52 * fin * flare ** 1.7 - 0.16 * smoothUp(y, 0.3 * high, high) + 0.02 * Math.sin(a * 9 + y * 0.7));
  };
  for (let i = 0; i <= n; i++) { const a = (i / n) * 6.2832; rows.push(Array.from({ length: m + 1 }, (_, j) => { const y = -0.4 + (high + 0.4) * (j / m) ** 1.5, q = at(a, y), l = Math.max(0, y / high) ** 1.6; return V(Math.sin(a) * q + lean.x * l, y, Math.cos(a) * q + lean.z * l); })); }
  b.wear({ layer: OAK, metres: 3.0, tint: [1.02, 0.96, 0.82], weather: 0.38 });
  b.skin(rows, (6.2832 * r * 0.7) / n, high / m);
  // big boughs that carry the crown
  const boughs = b.fine ? 9 : 6, tips: THREE.Vector3[] = [];
  for (let k = 0; k < boughs; k++) {
    const a = (k / boughs) * 6.283 + rnd() * 0.5, from = high * (0.80 + 0.18 * rnd()), out = r * (2.6 + rnd() * 2.6), up = r * (1.1 + rnd() * 1.6), base = V(lean.x * 0.9, from, lean.z * 0.9);
    const line = Array.from({ length: 7 }, (_, i) => { const t = i / 6; return base.clone().add(V(Math.sin(a) * out * t, up * t ** 1.5 + 0.2 * Math.sin(t * 5), Math.cos(a) * out * t)); });
    bark(b, 1.05);
    stem(b, line, (t) => r * 0.24 * (1 - t * 0.72), 9);
    tips.push(line[4], line[6]);
  }
  // lianas and ferns that live on it
  const hanging = b.fine ? 10 : 4;
  for (let k = 0; k < hanging; k++) { const p = tips[Math.floor(rnd() * tips.length)].clone(), long = Math.min(p.y - 2.6, high * (0.25 + rnd() * 0.45)); b.wear({ layer: OAK, metres: 1.4, tint: [0.72, 0.66, 0.46], weather: 0.3 }).pole(p, V(p.x + 0.2, p.y - long, p.z), 0.028, 0.02, 4, false); vine(b, V(p.x + 0.16, p.y - long * 0.55, p.z), long * 0.45, 1.3); }
  const shelves = b.fine ? 14 : 5;
  for (let k = 0; k < shelves; k++) {
    const a = rnd() * 6.283, y = 1.2 + rnd() * high * 0.6, q = at(a, y) - 0.05, out = V(Math.sin(a), 0, Math.cos(a)), p = V(out.x * q, y, out.z * q);
    for (let i = 0; i < (b.fine ? 9 : 4); i++) { const e = a + (rnd() - 0.5) * 2.2; b.leaf(p.clone().add(V(Math.sin(e) * 0.1, -rnd() * 0.15, Math.cos(e) * 0.1)), V(Math.sin(e), 0.7, Math.cos(e)).normalize(), 0.24 + rnd() * 0.22, green(b, 1.15), 3.1 + (rnd() - 0.5)); }
    if (b.fine && k % 3 === 0) for (let i = 0; i < 3; i++) { const yy = y - 0.5 - i * 0.16, w = 0.24 - i * 0.05; b.wear({ layer: PLAIN, tint: i % 2 ? [0.62, 0.34, 0.12] : [0.72, 0.52, 0.28], rough: 0.7, weather: 0 }); b.moved(out.x * (at(a, yy) - 0.04) + (i - 1) * 0.12 * out.z, yy, out.z * (at(a, yy) - 0.04) - (i - 1) * 0.12 * out.x, a, () => b.lathe(0, 0, [[0.02, -0.05], [w, 0], [w * 0.96, 0.03], [0.01, 0.05]], 14, { from: -1.6, to: 1.6 })); }
  }
  if (crown) for (const t of tips) leafBall(b, t.clone().add(V(0, r * 0.5, 0)), r * (1.25 + rnd() * 0.6));
}
const smoothUp = (y: number, a: number, c: number): number => { const t = Math.min(1, Math.max(0, (y - a) / (c - a))); return t * t * (3 - 2 * t); };

/** A lump of leaves: phones see it as a round green cloud, computers as a cloud with leaves on it. */
export function leafBall(b: TownBuilder, at: THREE.Vector3, r: number, flat = 0.62, hue = -1, own?: Tone): void {
  const c = own ?? (hue < 0 ? green(b, 1.1) : LEAVES[hue]), ph = b.rnd() * 9, n = b.fine ? 14 : 9, m = b.fine ? 8 : 5, dark: Tone = [c[0] * (b.fine ? 0.7 : 2.4), c[1] * (b.fine ? 0.7 : 2.2), c[2] * (b.fine ? 0.7 : 2.0)];
  b.wear({ layer: PLAIN, tint: dark, rough: 0.95, weather: 0 });
  const p = (i: number, j: number): THREE.Vector3 => { const a = (i / n) * 6.2832, e = (j / m - 0.5) * 3.1416, q = r * (1 + 0.13 * Math.sin(a * 3 + ph) * Math.cos(e * 2 + ph) + 0.08 * Math.sin(a * 5 + e * 4 + ph)); return V(at.x + Math.sin(a) * Math.cos(e) * q, at.y + Math.sin(e) * q * flat, at.z + Math.cos(a) * Math.cos(e) * q); };
  b.skin(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => p(i % n, j))), 0.2, 0.2);
  if (!b.fine) return;
  const leaves = Math.round(150 * Math.min(1.6, r));
  for (let k = 0; k < leaves; k++) { const u = b.rnd() * n, j = 1.2 + b.rnd() * (m - 1.6), q = p(Math.floor(u), Math.round(j)), out = q.clone().sub(at).normalize(), v = 0.8 + b.rnd() * 0.6 + 0.35 * out.y; q.add(V((b.rnd() - 0.5) * r * 0.45, (b.rnd() - 0.5) * r * 0.2, (b.rnd() - 0.5) * r * 0.45)); b.leaf(q.addScaledVector(out, 0.05), out.add(V(0, 0.6, 0)).normalize(), 0.42 + b.rnd() * 0.34, [c[0] * v, c[1] * v, c[2] * v]); }
}

/** A tree of the wood for looks without grown trees: trunk and three round clouds of leaves. */
export function plainTree(b: TownBuilder, high: number): void {
  const r = b.rnd, w = high * 0.032 + 0.08, lean = (r() - 0.5) * 0.9, hue = Math.floor(r() * 4);
  bark(b, 0.95);
  stem(b, Array.from({ length: 5 }, (_, i) => { const t = i / 4; return V(lean * t * t, -0.4 + high * 0.72 * t, 0.3 * Math.sin(t * 3)); }), (t) => w * (1.5 - 0.8 * t), 8);
  for (let k = 0; k < 3; k++) { const a = r() * 6.283, q = k ? high * 0.17 : 0; leafBall(b, V(lean + Math.sin(a) * q, high * (0.72 + 0.10 * k), Math.cos(a) * q), high * (0.27 - k * 0.045), 0.68, hue); }
}

/** A root as thick as a man, over whatever lies in its way. */
export function root(b: TownBuilder, line: THREE.Vector3[], r0: number, r1 = r0 * 0.3): void {
  const pts: THREE.Vector3[] = [], n = b.fine ? 5 : 2, curve = new THREE.CatmullRomCurve3(line);
  for (let i = 0; i <= n * (line.length - 1); i++) pts.push(curve.getPoint(i / (n * (line.length - 1))));
  b.wear({ layer: OAK, metres: 2.4, tint: [0.86, 0.76, 0.60], weather: 0.5 });
  stem(b, pts, (t) => (r0 + (r1 - r0) * t) * (1 + (b.fine ? 0.06 * Math.sin(t * 23) : 0)), 12);
}

/** Two roots that grew together over the old path, and the dark way under them. Opens to +z, its light hangs inside. */
export function rootArch(b: TownBuilder, deep = 5): void {
  const r = b.rnd;
  for (let k = 0; k < deep; k++) {
    const z = -k * 1.25, w = 1.72 - k * 0.1, h = 3.25 - k * 0.16, thick = 0.44 - k * 0.03;
    for (const s of [-1, 1]) root(b, [V(s * (w + 1.1), -0.5, z + 0.5), V(s * (w + 0.36), 0.5, z + 0.16), V(s * (w + 0.12), 1.5, z), V(s * (w * 0.72), h - 0.5, z - 0.1), V(-s * 0.12, h + 0.12, z + 0.05 * s), V(-s * w * 0.72, h + 0.42, z - 0.2), V(-s * (w + 0.5), h + 0.1, z - 0.5)], thick, thick * 0.6);
    if (k) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) root(b, [V(s * (w + 0.2), 0.5 + i * 0.85, z + 0.8), V(s * (w + 0.35 - i * 0.12), 0.9 + i * 0.8, z), V(s * (w + 0.15 - i * 0.2), 0.7 + i * 0.95, z - 0.9)], 0.24, 0.2);
  }
  // earth and leaves over it, darkness at its end
  b.wear({ layer: PLAIN, tint: [0.012, 0.014, 0.008], rough: 1, weather: 0 });
  const far = -(deep - 0.6) * 1.25, seg = 12, shell: THREE.Vector3[][] = [];
  for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI, q = 2.1, p = (z: number, g: number): THREE.Vector3 => V(-Math.cos(a) * q * g, -0.2 + Math.sin(a) * 3.5 * g, z); shell.push([p(-0.2, 1.05), p(far * 0.5, 1.0), p(far, 0.92), V(0, 0.6, far)]); }
  b.skin([...shell].reverse(), 0.3, 0.3);
  const mound: THREE.Vector3[][] = [], mm = b.fine ? 26 : 10, dd = b.fine ? 12 : 5;
  for (let i = 0; i <= mm; i++) { const a = (i / mm) * Math.PI; mound.push(Array.from({ length: dd + 1 }, (_, j) => { const t = j / dd, z = 0.1 - t * (deep * 1.25 + 1.6), q = 2.75 + 1.1 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.7)) + 0.22 * Math.sin(a * 7 + t * 9), y = 3.75 + 0.9 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.7)) + 0.2 * Math.sin(a * 5 + t * 7); return V(-Math.cos(a) * q, -0.5 + Math.sin(a) * y * (1 - 0.35 * Math.max(0, t - 0.75) * 4), z); })); }
  b.wear({ layer: PLAIN, tint: b.fine ? [0.045, 0.080, 0.022] : [0.14, 0.27, 0.07], rough: 0.95, weather: 0 }).skin(mound, 0.3, 0.3);
  for (let i = 0; i < (b.fine ? 260 : 46); i++) { const a = r() * Math.PI, t = r(), q = mound[Math.round((a / Math.PI) * mm)][Math.round(t * dd)], out = V(-Math.cos(a), Math.sin(a) * 1.2, 0.25).normalize(), v = green(b, 1.25); b.leaf(q.clone().addScaledVector(out, 0.05).add(V((r() - 0.5) * 0.4, (r() - 0.5) * 0.3, (r() - 0.5) * 0.4)), out, (b.fine ? 0.26 : 0.62) + r() * 0.2, v); }
  for (let i = 0; i < (b.fine ? 22 : 8); i++) { const x = (r() - 0.5) * 3.2; vine(b, V(x, 3.55 - x * x * 0.24, 0.42 + r() * 0.2), 0.35 + r() * 0.7 + Math.abs(x) * 0.35, 1.15); }
  // a lamp and marks cut into the root: a leaf, three times
  lantern(b, -1.42, 2.36, 0.72, 0);
  for (let i = 0; i < 3; i++) { b.wear(GOLD); b.moved(2.02, 1.05 + i * 0.42, 0.52, 0.35, () => { const s = 0.15; b.quad(V(-s * 0.5, 0, 0), V(0, -s, 0.02), V(s * 0.5, 0, 0), V(0, s, 0.02)); }); }
}

/** A pillar of the temple. Whole ones carry a bowl with a fire. */
export function pillar(b: TownBuilder, whole: boolean, high = 3.4, face = 0): void {
  const r = b.rnd, top = whole ? high : high * (0.45 + r() * 0.2), drums = Math.max(2, Math.round(top / 0.86));
  hewn(b, 1.0, 0.6); b.masonry(-0.72, 0.72, -0.2, 0.30, -0.72, 0.72, 0.03);
  for (let k = 0; k < drums; k++) {
    const y = 0.30 + ((top - 0.30) * k) / drums, h = (top - 0.30) / drums, w = 0.50 - 0.012 * k, off = b.fine ? (r() - 0.5) * 0.05 : 0;
    hewn(b, 1.04);
    b.lathe(off, off * 0.6, [[w * 0.95, y + 0.01], [w, y + 0.05], [w, y + h - 0.05], [w * 0.95, y + h - 0.005]], 18);
    // a band of leaves cut round every second drum
    if (b.fine && k % 2 === 0) for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.2832; b.moved(Math.sin(a) * (w + 0.005) + off, y + h * 0.5, Math.cos(a) * (w + 0.005) + off * 0.6, a, () => { hewn(b, 1.22, 0.2); b.skin([[V(-0.1, 0, 0), V(-0.1, 0.01, 0)], [V(0, -0.24, 0.0), V(0, 0.24, 0.0)], [V(0.1, 0, 0), V(0.1, 0.01, 0)]].map((q, j) => q.map((v) => V(v.x, v.y, j === 1 ? 0.05 : 0.005)))); }); }
  }
  if (whole) {
    hewn(b, 1.05); b.masonry(-0.62, 0.62, top, top + 0.24, -0.62, 0.62, -0.06);
    bowl(b, top + 0.24, 0.62);
  } else {
    // the break: a slanting jagged top and what fell from it
    hewn(b, 0.92); b.moved(0, top - 0.12, 0, r() * 6, () => stone(b, 0.46, 0.55, OLDSTONE, 0.5));
    for (let k = 0; k < 3; k++) { const a = face + r() * 6.283; b.moved(Math.sin(a) * 1.0, -0.06, Math.cos(a) * 1.0, r() * 6, () => stone(b, 0.2 + r() * 0.18, 0.7, OLDSTONE, 0.6)); }
    for (let k = 0; k < (b.fine ? 7 : 3); k++) { const a = r() * 6.283; vine(b, V(Math.sin(a) * 0.52, top + 0.05, Math.cos(a) * 0.52), 0.5 + r() * 1.1, 1.1); }
  }
}

/** A stone bowl with a fire in it. */
export function bowl(b: TownBuilder, y: number, r: number): void {
  hewn(b, 0.95, 0.3);
  b.lathe(0, 0, [[r * 0.42, y], [r * 0.72, y + 0.12], [r, y + 0.36], [r * 0.98, y + 0.44], [r * 0.82, y + 0.43], [r * 0.62, y + 0.26], [0.01, y + 0.2]], 20);
  for (let k = 0; k < 5; k++) { const a = k * 1.26; b.wear({ layer: OAK, tint: [0.35, 0.26, 0.2], weather: 0 }).pole(V(Math.sin(a) * r * 0.55, y + 0.34, Math.cos(a) * r * 0.55), V(-Math.sin(a) * r * 0.12, y + 0.62, -Math.cos(a) * r * 0.12), 0.055, 0.045, 6); }
  // a flame of three tongues
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.4, x = Math.sin(a) * r * 0.18, z = Math.cos(a) * r * 0.18, h = 0.52 + 0.16 * k; b.wear({ layer: FLAME, tint: [1.0, 0.55 + 0.1 * k, 0.16], weather: 0 }).lathe(x, z, [[0.02, y + 0.36], [0.13, y + 0.46], [0.15, y + 0.56], [0.08, y + 0.36 + h * 0.75], [0.001, y + 0.36 + h]], 9); }
  b.lights.push(b.world(V(0, y + 0.9, 0)));
}

/** Blocks that fell long ago, with grass over them. */
export function rubble(b: TownBuilder, w: number, d: number, h: number): void {
  const r = b.rnd, n = b.fine ? 7 : 4;
  for (let k = 0; k < n; k++) {
    const s = 0.55 + r() * 0.6, x = (r() - 0.5) * (w - s), z = (r() - 0.5) * (d - s), y = k < 4 ? 0 : h * 0.42;
    b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5)).setPosition(x, y + s * 0.3, z), () => { hewn(b, 1, 0.65); b.masonry(-s * 0.75, s * 0.75, -s * 0.42, s * 0.42, -s * 0.5, s * 0.5, 0.02); });
  }
  b.moved(0, 0, 0, r() * 6, () => stone(b, Math.min(w, d) * 0.5, (h / (Math.min(w, d) * 0.5)) * 0.62, OLDSTONE, 0.65));
  for (let k = 0; k < (b.fine ? 8 : 3); k++) vine(b, V((r() - 0.5) * w * 0.8, h * (0.7 + r() * 0.25), (r() - 0.5) * d * 0.8), 0.4 + r() * 0.6, 1.1);
}

/** The gateway in the wall between the court and the hall: a face of leaves over it, roots down both sides. Spans x, opens to z. */
export function templeGate(b: TownBuilder, half: number, deep: number): void {
  const h = 4.5;
  for (const s of [-1, 1]) { hewn(b); b.masonry(s > 0 ? half : -half - 1.35, s > 0 ? half + 1.35 : -half, -0.3, h, -deep / 2, deep / 2, 0.05); }
  hewn(b, 1.05); b.masonry(-half - 1.75, half + 1.75, h, h + 1.0, -deep / 2 - 0.2, deep / 2 + 0.2, -0.03);
  hewn(b, 0.98); b.masonry(-half - 1.1, half + 1.1, h + 1.0, h + 1.75, -deep / 2 + 0.2, deep / 2 - 0.2);
  hewn(b, 1.02); b.masonry(-1.9, 1.9, h + 1.75, h + 2.6, -deep / 2 + 0.6, deep / 2 - 0.6);
  // the green face: brow, eyes, mouth, and a mane of stone leaves
  b.moved(0, h + 0.75, deep / 2 + 0.2, 0, () => {
    const n = b.fine ? 15 : 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832, l = 0.78 + 0.14 * (i % 2);
      hewn(b, i % 2 ? 1.12 : 0.94, 0.45);
      const d = V(Math.sin(a), Math.cos(a), 0), e = V(d.y, -d.x, 0), p = (t: number, w: number, z: number): THREE.Vector3 => V(0, 0, z).addScaledVector(d, 0.52 + t * l).addScaledVector(e, w);
      b.skin([[p(0, -0.16, 0.05), p(0.5, -0.24, 0.03), p(1, 0, 0.06)], [p(0, 0, 0.14), p(0.5, 0, 0.20), p(1, 0, 0.08)], [p(0, 0.16, 0.05), p(0.5, 0.24, 0.03), p(1, 0, 0.06)]].reverse(), 0.2, 0.2);
    }
    hewn(b, 1.1, 0.35); b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2), () => b.lathe(0, 0, [[0.80, -0.02], [0.78, 0.14], [0.60, 0.30], [0.3, 0.38], [0.001, 0.40]], 24));
    for (const s of [-1, 1]) {
      b.wear({ layer: PLAIN, tint: [0.02, 0.022, 0.015], rough: 0.9, weather: 0 }); b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(s * 0.29, 0.12, 0.30), () => b.lathe(0, 0, [[0.17, 0.0], [0.15, 0.05], [0.001, 0.06]], 16));
      b.wear({ layer: PLAIN, tint: JADE.map((q) => q * 1.6) as Tone, rough: 0.2, weather: 0 }); b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(s * 0.29, 0.12, 0.34), () => b.lathe(0, 0, [[0.10, 0.0], [0.08, 0.05], [0.001, 0.07]], 14));
      hewn(b, 0.9, 0.3); b.moved(s * 0.29, 0.34, 0.36, 0, () => b.within(new THREE.Matrix4().makeRotationZ(-s * 0.35), () => b.box(0, 0, 0, 0.46, 0.09, 0.14)));
    }
    hewn(b, 1.0, 0.3); b.box(0, -0.06, 0.42, 0.16, 0.34, 0.12);
    b.wear({ layer: PLAIN, tint: [0.02, 0.022, 0.015], rough: 0.9, weather: 0 }).box(0, -0.38, 0.33, 0.62, 0.13, 0.06);
  });
  // roots of the wood hold it together
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const x = s * (half + 0.5 + k * 0.42), z = deep / 2 + 0.24; root(b, [V(s * (1.2 + k * 0.7), h + 2.6 - k * 0.5, 0), V(x - s * 0.3, h + 1.3, z), V(x, h - 0.7, z + 0.12), V(x + s * 0.12, 2.1, z + 0.02), V(x - s * 0.1 + s * k * 0.2, 0.7, z + 0.22), V(x + s * 0.35, -0.3, z + 1.0)], 0.26 - k * 0.05, 0.10); }
  for (let i = 0; i < (b.fine ? 30 : 9); i++) { const x = (b.rnd() - 0.5) * 2 * (half + 1.4), front = b.rnd() < 0.6 ? 1 : -1; vine(b, V(x, h + 1.0, front * (deep / 2 + 0.26)), 0.5 + b.rnd() * 1.4, 1.25); }
}

/** A round body from rings: [z, y, half width, half height], nose at the end. For the stone beasts. */
function body(b: TownBuilder, rings: readonly (readonly [number, number, number, number])[], x = 0): void {
  const n = b.fine ? 18 : 9;
  b.skin(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * 6.2832; return rings.map(([z, y, w, h]) => V(x + Math.sin(a) * w, y + Math.cos(a) * h, z)); }), 0.16, 0.2);
}

/** The guardians of stone. kind 0: an elephant with ears of leaves; 1: a cat with skin between its legs. Looks to +z. */
export function guardian(b: TownBuilder, kind: number): void {
  hewn(b, 0.95, 0.6); b.masonry(-0.85, 0.85, -0.2, 0.62, -1.02, 1.02, 0.05);
  b.moved(0, 0.62, 0, 0, () => {
    hewn(b, 1.1, 0.5);
    if (kind === 0) {
      body(b, [[-0.86, 0.55, 0.02, 0.02], [-0.78, 0.55, 0.42, 0.5], [-0.3, 0.68, 0.60, 0.68], [0.25, 0.84, 0.54, 0.66], [0.5, 1.0, 0.36, 0.46], [0.62, 1.06, 0.02, 0.02]]);
      body(b, [[0.22, 1.42, 0.02, 0.02], [0.32, 1.44, 0.34, 0.36], [0.58, 1.44, 0.42, 0.44], [0.82, 1.36, 0.30, 0.32], [0.93, 1.3, 0.02, 0.02]]);
      stem(b, [V(0, 1.34, 0.80), V(0, 1.14, 1.0), V(0, 0.80, 1.06), V(0, 0.48, 1.0), V(0, 0.36, 0.84), V(0, 0.44, 0.76)], (t) => 0.19 - 0.10 * t, 12);
      for (const s of [-1, 1]) {
        hewn(b, 1.02, 0.55);
        for (const z of [0.42, -0.4]) b.lathe(s * 0.36, z, [[0.24, 0], [0.22, 0.1], [0.20, 0.5], [0.23, 0.9]], 12);
        // the ear: a leaf with ribs
        const e = (t: number, w: number, y: number): THREE.Vector3 => V(s * (0.36 + t * 0.78), 1.52 - 0.22 * t * t + w * 0.52 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)), 0.46 - 0.30 * t + y);
        const rows = [-1, -0.5, 0, 0.5, 1].map((w) => Array.from({ length: 7 }, (_, i) => e(i / 6, w, w === 0 ? 0.05 : 0)));
        hewn(b, 1.14, 0.4); b.skin(s > 0 ? rows : [...rows].reverse(), 0.12, 0.1); b.skin(s > 0 ? [...rows].reverse() : rows, 0.12, 0.1);
        b.wear({ layer: PLAIN, tint: [0.02, 0.022, 0.016], rough: 0.8, weather: 0 }); b.moved(s * 0.31, 1.52, 0.80, s * 0.5, () => b.box(0, 0, 0, 0.09, 0.05, 0.05));
        b.wear({ layer: CLIFF, metres: 3, tint: [1.05, 1.0, 0.86], weather: 0.1 }); stem(b, [V(s * 0.20, 1.18, 0.86), V(s * 0.27, 1.0, 1.06), V(s * 0.28, 1.0, 1.26)], (t) => 0.065 * (1.05 - t), 8);
      }
    } else {
      body(b, [[-0.72, 0.42, 0.02, 0.02], [-0.6, 0.42, 0.40, 0.40], [-0.2, 0.62, 0.42, 0.60], [0.18, 0.92, 0.34, 0.52], [0.36, 1.12, 0.24, 0.30], [0.44, 1.2, 0.02, 0.02]]);
      body(b, [[0.10, 1.52, 0.02, 0.02], [0.18, 1.53, 0.28, 0.27], [0.42, 1.52, 0.33, 0.30], [0.64, 1.44, 0.20, 0.18], [0.74, 1.41, 0.02, 0.02]]);
      for (const s of [-1, 1]) {
        hewn(b, 1.06, 0.5);
        stem(b, [V(s * 0.24, 1.05, 0.30), V(s * 0.27, 0.5, 0.48), V(s * 0.27, 0.06, 0.52)], (t) => 0.15 - 0.04 * t, 10);
        b.box(s * 0.27, 0.07, 0.62, 0.24, 0.14, 0.34);
        stem(b, [V(s * 0.30, 0.42, -0.30), V(s * 0.46, 0.34, 0.02), V(s * 0.40, 0.08, 0.16)], (t) => 0.24 - 0.10 * t, 10);
        // the skin between its legs, spread a little
        const p = (i: number, j: number): THREE.Vector3 => { const t = i / 4, q = j / 4; return V(s * (0.30 + 0.62 * Math.sin(Math.PI * t) * q), 1.10 - 0.72 * t + 0.05 * Math.sin(j * 3), 0.26 - 0.62 * t - 0.14 * q); };
        const rows = Array.from({ length: 5 }, (_, i) => Array.from({ length: 5 }, (_v, j) => p(i, j)));
        hewn(b, 1.16, 0.3); b.skin(rows, 0.15, 0.15); b.skin([...rows].reverse(), 0.15, 0.15);
        hewn(b, 1.0, 0.4); stem(b, [V(s * 0.20, 1.70, 0.34), V(s * 0.27, 1.88, 0.31), V(s * 0.30, 2.02, 0.28)], (t) => 0.12 * (1.04 - t), 8);
        b.wear({ layer: PLAIN, tint: [0.02, 0.022, 0.016], rough: 0.8, weather: 0 }); b.moved(s * 0.17, 1.58, 0.70, s * 0.35, () => b.box(0, 0, 0, 0.11, 0.05, 0.05));
      }
      hewn(b, 1.0, 0.5); stem(b, [V(0, 0.32, -0.62), V(0.4, 0.2, -0.7), V(0.66, 0.22, -0.3), V(0.62, 0.3, 0.1)], (t) => 0.09 - 0.02 * t, 8);
    }
    // creepers over its back
    for (let k = 0; k < (b.fine ? 9 : 3); k++) { const a = b.rnd() * 6.283; vine(b, V(Math.sin(a) * 0.5, 1.0 + b.rnd() * 0.3, -0.3 + Math.cos(a) * 0.4), 0.5 + b.rnd() * 0.6, 1.0); }
  });
}

/** Three drums cut from one fallen tree, on a stand of logs. Runs along x. */
export function drumStand(b: TownBuilder): void {
  for (const s of [-1, 1]) { wood(b, 0.85); b.pole(V(-1.5, 0.1, s * 0.5), V(1.5, 0.1, s * 0.5), 0.12, 0.12, 9); }
  ([[-1.0, 0.44, 0.92, 0.0], [0.05, 0.58, 1.22, -0.1], [1.12, 0.34, 0.78, 0.05]] as const).forEach(([x, r, h, z], k) => {
    const c: Tone = ([[0.52, 0.11, 0.05], [0.07, 0.24, 0.13], [0.62, 0.36, 0.06]] as Tone[])[k];
    b.wear({ layer: OAK, tint: [1.0, 0.72, 0.5], weather: 0.05 }).lathe(x, z, [[r * 0.80, 0.14], [r * 0.9, 0.2], [r * 1.02, 0.14 + h * 0.6], [r * 0.98, 0.14 + h]], 20);
    b.wear({ layer: PLAIN, tint: c, rough: 0.6, weather: 0 }).lathe(x, z, [[r * 1.0, 0.14 + h * 0.36], [r * 1.05, 0.14 + h * 0.5], [r * 1.05, 0.14 + h * 0.66], [r * 1.0, 0.14 + h * 0.7]], 20);
    b.wear({ layer: PLAIN, tint: [0.66, 0.55, 0.38], rough: 0.7, weather: 0 }).lathe(x, z, [[r * 1.02, 0.08 + h], [r * 1.03, 0.16 + h], [r * 0.9, 0.18 + h], [0.001, 0.17 + h]], 20);
    if (b.fine) for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832, e = ((i + 0.5) / 12) * 6.2832, y0 = 0.14 + h * 0.34, y1 = 0.12 + h; b.wear(ROPE).pole(V(x + Math.sin(a) * r * 1.05, y1, z + Math.cos(a) * r * 1.05), V(x + Math.sin(e) * r * 0.99, y0, z + Math.cos(e) * r * 0.99), 0.012, 0.012, 4, false).pole(V(x + Math.sin(e) * r * 0.99, y0, z + Math.cos(e) * r * 0.99), V(x + Math.sin(a + 0.5236) * r * 1.05, y1, z + Math.cos(a + 0.5236) * r * 1.05), 0.012, 0.012, 4, false); }
  });
  for (const s of [-1, 1]) { wood(b, 1.1); b.pole(V(0.05 + s * 0.2, 1.42, -0.32), V(0.05 + s * 0.05, 1.44, 0.24), 0.022, 0.022, 6); b.wear({ layer: PLAIN, tint: [0.52, 0.11, 0.05], rough: 0.8, weather: 0 }).lathe(0.05 + s * 0.05, 0.27, [[0.001, 1.38], [0.06, 1.42], [0.06, 1.47], [0.001, 1.51]], 8); }
}

/** A loom with half a blanket on it. Runs along x, worked from the front (+z). */
export function loom(b: TownBuilder): void {
  for (const s of [-1, 1]) { wood(b); b.pole(V(s * 1.2, -0.1, 0.1), V(s * 1.2, 2.05, -0.12), 0.075, 0.065, 8); b.pole(V(s * 1.2, 0, 0.5), V(s * 1.2, 1.1, 0.0), 0.05, 0.045, 7); }
  for (const y of [0.42, 1.92]) { wood(b, 1.05); b.pole(V(-1.36, y, y > 1 ? -0.1 : 0.06), V(1.36, y, y > 1 ? -0.1 : 0.06), 0.06, 0.06, 8); }
  const rows: THREE.Vector3[][] = [], nx = b.fine ? 26 : 8, ny = b.fine ? 20 : 6, C: Tone[] = [[0.05, 0.28, 0.30], [0.62, 0.52, 0.32], [0.56, 0.10, 0.20], [0.60, 0.32, 0.05], [0.12, 0.30, 0.10]];
  for (let i = 0; i <= nx; i++) rows.push(Array.from({ length: ny + 1 }, (_, j) => V((i / nx - 0.5) * 2.0, 0.46 + (j / ny) * 0.92, 0.06 - 0.10 * (j / ny))));
  b.cloth(rows, (i, j) => { const k = Math.abs(((i + j * 2) % 12) - 6) + (j % 5); return C[k % 5]; }, 0, () => 0);
  if (b.fine) for (let i = 0; i <= 40; i++) { const x = (i / 40 - 0.5) * 2.0; b.wear({ layer: PLAIN, tint: [0.6, 0.52, 0.38], rough: 0.9, weather: 0 }).pole(V(x, 1.36, -0.03), V(x, 1.92, -0.09), 0.005, 0.005, 3, false); }
  // baskets with wool
  for (let k = 0; k < 3; k++) { const x = -0.8 + k * 0.75, c = C[(k * 2) % 5]; b.wear({ layer: PLAIN, tint: [0.40, 0.27, 0.12], rough: 0.9, weather: 0 }).lathe(x, 0.42, [[0.18, 0], [0.24, 0.12], [0.22, 0.26], [0.18, 0.26]], 12); b.wear({ layer: PLAIN, tint: c, rough: 0.95, weather: 0 }).lathe(x, 0.42, [[0.19, 0.24], [0.15, 0.33], [0.001, 0.37]], 12); }
}

/** A crooked pole with a gourd that glows. Its light hangs at 2.52 m like the valley's. */
export function jungleLamp(b: TownBuilder): void {
  bark(b, 1.05);
  stem(b, Array.from({ length: 9 }, (_, i) => { const t = i / 8; return V(0.06 * Math.sin(t * 6), t * 3.0 - 0.1, 0.46 * Math.max(0, t - 0.7) ** 2 * 10.8 + 0.04 * Math.sin(t * 5)); }), (t) => 0.085 - 0.035 * t, 9);
  b.wear(ROPE).pole(V(0.0, 2.86, 0.42), V(0.0, 2.74, 0.44), 0.012, 0.012, 4, false);
  lantern(b, 0.0, 2.52, 0.44, 0);
  for (let k = 0; k < (b.fine ? 6 : 2); k++) vine(b, V(0.05, 2.2 - k * 0.34, 0.06), 0.4, 0.9);
  b.moved(0.1, 0, 0.1, 1, () => stone(b, 0.17, 0.8, MOSSROCK, 0.6));
}

/** A board tied between two living stakes. */
export function sign(b: TownBuilder): void {
  for (const s of [-1, 1]) { bark(b); b.pole(V(s * 0.6, -0.1, 0), V(s * 0.55, 1.72, 0), 0.07, 0.05, 8); for (let k = 0; k < 5; k++) { const a = b.rnd() * 6.283; b.leaf(V(s * 0.55 + Math.sin(a) * 0.07, 1.7 + b.rnd() * 0.12, Math.cos(a) * 0.07), V(Math.sin(a), 0.7, Math.cos(a)).normalize(), 0.18, green(b, 1.3), 3.1); } }
  for (let i = 0; i < 3; i++) { plank(b, 1.1); b.box((b.rnd() - 0.5) * 0.06, 0.84 + i * 0.23, 0.06, 1.38, 0.21, 0.05); }
  b.wear({ layer: PLAIN, tint: [0.05, 0.17, 0.09], rough: 0.7, weather: 0 });
  for (let i = 0; i < 3; i++) b.box(-0.04 * (i % 2), 1.27 - i * 0.21, 0.094, 0.94 - (i % 3) * 0.18, 0.05, 0.012);
  for (const s of [-1, 1]) for (const y of [0.9, 1.26]) b.wear(ROPE).lathe(s * 0.57, 0, [[0.07, y - 0.05], [0.095, y - 0.02], [0.095, y + 0.03], [0.07, y + 0.06]], 8);
}

/** Orchids: a tuft of long leaves and stalks of flowers. */
export function orchid(b: TownBuilder, s: number): void {
  const r = b.rnd, C: Tone[] = [[0.62, 0.10, 0.36], [0.70, 0.52, 0.62], [0.72, 0.38, 0.06], [0.40, 0.16, 0.58], [0.74, 0.68, 0.52]], c = C[Math.floor(r() * 5)], n = b.fine ? 9 : 5;
  for (let k = 0; k < n; k++) { const a = k * 2.4, d = V(Math.sin(a), 0, Math.cos(a)), side = V(d.z, 0, -d.x), g = green(b, 1.2), L = s * (0.45 + r() * 0.25), p = (t: number, w: number): THREE.Vector3 => V(0, L * (0.95 * t - 0.75 * t * t), 0).addScaledVector(d, L * t).addScaledVector(side, w * s * 0.045 * Math.sin(Math.PI * Math.min(1, t + 0.12))); for (const [t0, t1] of [[0, 0.5], [0.5, 1]]) for (const v of [p(t0, -1), p(t0, 1), p(t1, 1), p(t0, -1), p(t1, 1), p(t1, -1)]) b.softVertex(v, V(0, 1, 0), 0, 0, g, 0.01, 0, a, 1); }
  for (let k = 0; k < (b.fine ? 3 : 2); k++) {
    const a = r() * 6.283, h = s * (0.7 + r() * 0.4), d = V(Math.sin(a), 0, Math.cos(a)), at = (t: number): THREE.Vector3 => V(0, h * (1.15 * t - 0.25 * t * t), 0).addScaledVector(d, s * 0.42 * t * t);
    if (b.fine) for (let i = 0; i < 5; i++) b.wear({ layer: PLAIN, tint: [0.10, 0.16, 0.04], rough: 0.8, weather: 0 }).pole(at(i / 5), at((i + 1) / 5), 0.010, 0.008, 4, false);
    for (let i = 0; i < (b.fine ? 6 : 3); i++) {
      const p = at(0.45 + (i / 6) * 0.55), f = r() * 6.283, out = V(Math.sin(f), 0.25, Math.cos(f)).normalize(), sz = s * (b.fine ? 0.10 : 0.2) * (1.1 - i * 0.08);
      if (!b.fine) { b.leaf(p, out, sz * 1.5, c); continue; }
      for (let q = 0; q < 5; q++) { const e = (q / 5) * 6.283, u = V(out.z, 0, -out.x), v = V(0, 1, 0), m = u.multiplyScalar(Math.sin(e)).addScaledVector(v, Math.cos(e)); b.leaf(p.clone().addScaledVector(m, sz * 0.55), out.clone().addScaledVector(m, 0.35).normalize(), sz, q === 0 ? [c[0] * 1.1, c[1] * 0.6, c[2] * 0.7] : c); }
      b.wear({ layer: PLAIN, tint: [0.72, 0.48, 0.05], rough: 0.5, weather: 0 }).lathe(p.x + out.x * 0.02, p.z + out.z * 0.02, [[0.001, p.y - sz * 0.2], [sz * 0.16, p.y], [0.001, p.y + sz * 0.2]], 6);
    }
  }
}

/** Mushrooms on a rotting log. */
export function deadLog(b: TownBuilder, long: number): void {
  const r = b.rnd, w = 0.22 + r() * 0.16;
  b.moved(0, 0, 0, r() * 6.28, () => {
    b.wear({ layer: OAK, metres: 1.8, tint: [0.70, 0.60, 0.44], weather: 0.7 });
    stem(b, Array.from({ length: 6 }, (_, i) => V((i / 5 - 0.5) * long, w * 0.75 + 0.04 * Math.sin(i * 2), 0.08 * Math.sin(i))), (t) => w * (1 - 0.2 * t), 12);
    for (let k = 0; k < (b.fine ? 13 : 5); k++) { const x = (r() - 0.5) * long * 0.9, z = (r() - 0.5) * w * 1.2, y = w * 1.6, s = 0.05 + r() * 0.07; b.wear({ layer: PLAIN, tint: [0.7, 0.62, 0.48], rough: 0.8, weather: 0 }).pole(V(x, y - 0.05, z), V(x, y + s, z), s * 0.25, s * 0.2, 6, false); b.wear({ layer: PLAIN, tint: k % 3 ? [0.62, 0.16, 0.06] : [0.66, 0.42, 0.10], rough: 0.4, weather: 0 }).lathe(x, z, [[s * 0.2, y + s * 0.85], [s * 0.95, y + s * 0.8], [s * 0.85, y + s * 1.15], [s * 0.4, y + s * 1.5], [0.001, y + s * 1.58]], 10); }
  });
}

/** Broad steps up the great terraces, worn in the middle. From z = 0 (y = 0) back to -z, `rise` high, `n` steps. */
export function stairs(b: TownBuilder, w: number, rise: number, run: number, n: number): void {
  for (let i = 0; i < n; i++) { const y = ((i + 1) / n) * rise, z = -(i / n) * run; hewn(b, 0.92 + (i % 2) * 0.1, 0.35); b.masonry(-w / 2, w / 2, y - rise / n - 0.5, y, z - run / n - 0.3, z); }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const y0 = (k / 4) * rise, z0 = -(k / 4) * run; hewn(b, 1.0, 0.55); b.masonry(s * (w / 2 + 0.35) - 0.35, s * (w / 2 + 0.35) + 0.35, y0 - 0.6, y0 + rise / 4 + 0.35, z0 - run / 4, z0, 0.02); }
}

/** The top course of a wall: heavy blocks, some shifted, some gone. Runs along x, its foot at y = 0. */
export function capstones(b: TownBuilder, long: number, keep: (x: number) => number): void {
  const n = Math.max(1, Math.round(long / 1.5));
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * (long / n) - long / 2, y = keep(x);
    if (y < 0.8) continue;
    b.moved(x, y, (b.rnd() - 0.5) * 0.12, (b.rnd() - 0.5) * 0.07, () => { hewn(b, 0.96, 0.62); b.masonry(-long / n / 2 + 0.02, long / n / 2 - 0.02, -0.72, 0.16 + b.rnd() * 0.14, -0.42, 0.5, 0.02); if (b.rnd() < 0.55) for (let k = 0; k < 3; k++) vine(b, V((b.rnd() - 0.5) * 1.3, 0.12, 0.54), 0.6 + b.rnd() * 1.3, 1.2); });
  }
}

/** Low stones along an edge, some missing. Runs along x. */
export function parapet(b: TownBuilder, long: number): void {
  const n = Math.round(long / 1.25);
  for (let i = 0; i < n; i++) { if (b.rnd() < 0.24) continue; const x = (i + 0.5) * (long / n) - long / 2, h = 0.45 + b.rnd() * 0.28; b.moved(x, 0, (b.rnd() - 0.5) * 0.1, (b.rnd() - 0.5) * 0.12, () => { hewn(b, 1, 0.65); b.masonry(-long / n / 2 + 0.03, long / n / 2 - 0.03, -0.3, h, -0.24, 0.24, 0.02); }); if (b.rnd() < 0.5) for (let k = 0; k < 3; k++) vine(b, V(x + (b.rnd() - 0.5), h, -0.26), 0.5 + b.rnd() * 0.8, 1.1); }
}

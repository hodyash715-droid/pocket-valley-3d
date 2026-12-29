import * as THREE from 'three';
import type { IslesHouse } from '../../data/isles';
import { V, doorOn, lantern, windowOn, type TownBuilder } from '../town/craft';
import { awning, counter, onWall } from '../town/houses';
import { REALISTIC } from '../../rendering/quality';
import { BOARDS, CLIFF, OAK, PLAIN, townPhotosReady } from '../town/surfaces';
import { carpet, jar, stem, stone, tone, type Tone } from '../desert/structures';

/** What people built and what grows on the Coral Isles: huts under palm thatch, piers, boats, corals, the shell hall. */

const TEAL: Tone = [0.030, 0.190, 0.200];
const PEARL = { layer: PLAIN, tint: [0.78, 0.74, 0.70] as Tone, rough: 0.16, weather: 0 };
const GOLD = { layer: PLAIN, tint: [1.0, 0.60, 0.16] as Tone, rough: 0.4, weather: 0 };
const ROPE = { layer: PLAIN, tint: [0.34, 0.255, 0.145] as Tone, rough: 0.95, weather: 0 };
export const LIMESTONE: Tone = [0.98, 0.96, 0.86];
const CAVESTONE: Tone = [0.50, 0.52, 0.60];
/** Without the photos the rock under the roof is painted dark blue (see ground.ts): what hangs from it follows. */
export const caveTone = (r: number, g: number, b: number): Tone => (REALISTIC && townPhotosReady() ? [r, g, b] : [r * 0.34, g * 0.42, b * 0.56]);
const wood = (b: TownBuilder, k = 1): void => { const v = k * (0.86 + b.rnd() * 0.28); b.wear({ layer: OAK, tint: [1.12 * v, 0.96 * v, 0.80 * v], weather: 0.06 }); };
const plank = (b: TownBuilder, k = 1, c: Tone = [2.3, 2.0, 1.64]): void => { const v = k * (0.80 + b.rnd() * 0.36); b.wear({ layer: BOARDS, metres: 1.6, tint: [c[0] * v, c[1] * v, c[2] * v], weather: 0.06 }); };

/** Silvery planks on posts that stand in the water, a rope along both sides; runs along z, its top at y = 0. */
export function jetty(b: TownBuilder, w: number, d: number, open: { side?: number; from?: number; to?: number }[] = [], turn = false): void {
  b.moved(0, 0, 0, turn ? Math.PI / 2 : 0, () => {
    const n = Math.round(d / (b.fine ? 0.26 : 0.9));
    for (let i = 0; i < n; i++) {
      const z = -d / 2 + ((i + 0.5) * d) / n, out = b.fine ? (b.rnd() - 0.5) * 0.14 : 0;
      plank(b, 0.98);
      b.box(out, 0.012 + (b.fine ? b.rnd() * 0.012 : 0), z, w + (b.fine ? b.rnd() * 0.1 : 0), 0.06, d / n - (b.fine ? 0.016 : 0));
    }
    for (const s of [-1, 1]) { wood(b, 0.8); b.timber(V(s * (w / 2 - 0.3), -0.10, -d / 2), V(s * (w / 2 - 0.3), -0.10, d / 2), V(s, 0, 0), 0.15, 0.15); }
    const posts = Math.max(2, Math.round(d / 2.5) + 1);
    for (const s of [-1, 1]) {
      let before: THREE.Vector3 | null = null;
      for (let i = 0; i < posts; i++) {
        const z = -d / 2 + 0.25 + ((d - 0.5) * i) / (posts - 1), x = s * (w / 2 - 0.02), gap = open.some((o) => (o.side ?? s) === s && z > (o.from ?? -1e9) && z < (o.to ?? 1e9)), top = gap ? 0.10 : 0.86 + b.rnd() * 0.08;
        wood(b, 0.86);
        b.pole(V(x, -2.2, z), V(x + (b.rnd() - 0.5) * 0.05, top, z), 0.10, 0.085, 9);
        b.wear({ layer: PLAIN, tint: [0.075, 0.085, 0.055], rough: 0.7, weather: 0 }).lathe(x, z, [[0.104, -0.7], [0.112, -0.2], [0.100, -0.08]], 9); // weed at the water line
        if (gap) { before = null; continue; }
        b.wear(ROPE).lathe(x, z, [[0.09, top - 0.2], [0.115, top - 0.17], [0.115, top - 0.11], [0.09, top - 0.08]], 8);
        const at = V(x, top - 0.14, z);
        if (before) {
          const seg = b.fine ? 7 : 2, a = before;
          let p = a;
          for (let k = 1; k <= seg; k++) { const t = k / seg, q = a.clone().lerp(at, t); q.y -= 0.17 * Math.sin(Math.PI * t); b.wear(ROPE).pole(p, q, 0.022, 0.022, 5, false); p = q; }
        }
        before = at;
      }
    }
  });
}

/** A roof of palm leaves laid in rows, steep, with a crest of bound leaves. The ridge runs along x. */
function thatch(b: TownBuilder, w: number, d: number, eave: number, ridge: number): void {
  const rows = b.fine ? 11 : 4, per = b.fine ? 58 : 7, straw: Tone = [0.40, 0.285, 0.135];
  // a closed core, so that no sky shows between the leaves
  b.wear({ layer: PLAIN, tint: [0.15, 0.10, 0.05], rough: 1, weather: 0 });
  for (const s of [-1, 1]) {
    const A = V(-w / 2 + 0.2, eave + 0.02, s * (d / 2 - 0.1)), B = V(w / 2 - 0.2, eave + 0.02, s * (d / 2 - 0.1)), C = V(w / 2 - 0.75, ridge - 0.05, 0), D = V(-w / 2 + 0.75, ridge - 0.05, 0);
    if (s > 0) b.quad(A, B, C, D); else b.quad(B, A, D, C);
    if (s > 0) b.quad(D, C, B, A); else b.quad(C, D, A, B);
    b.quad(V(s * (w / 2 - 0.2), eave, s * (d / 2 - 0.1)), V(s * (w / 2 - 0.2), eave, -s * (d / 2 - 0.1)), V(s * (w / 2 - 0.75), ridge - 0.05, 0), V(s * (w / 2 - 0.75), ridge - 0.05, 0));
  }
  const leafRow = (from: (u: number, t: number) => THREE.Vector3, n: THREE.Vector3, wide: number, long: number): void => {
    for (let j = 0; j < rows; j++) {
      const t = j / rows;
      for (let i = 0; i < per * wide; i++) {
        const u = (i + b.rnd() * 0.8) / (per * wide), p = from(u, t), q = from(u + (b.rnd() - 0.5) * 0.02, t - (long / rows) * (0.9 + b.rnd() * 0.5)), lift = 0.05 + b.rnd() * 0.07, k = 0.70 + b.rnd() * 0.5, half = ((w / (per * wide)) * (b.fine ? 1.15 : 0.75)) * (0.7 + b.rnd() * 0.6);
        const side = V(n.z, 0, -n.x).normalize().multiplyScalar(half), c: Tone = [straw[0] * k, straw[1] * k * (0.94 + b.rnd() * 0.1), straw[2] * k], dark: Tone = [c[0] * 0.55, c[1] * 0.5, c[2] * 0.45], nn = n.clone().add(V((b.rnd() - 0.5) * 0.5, 0, (b.rnd() - 0.5) * 0.5)).normalize(), ph = b.rnd() * 6;
        p.addScaledVector(n, 0.03); q.addScaledVector(n, lift);
        const a0 = p.clone().sub(side), a1 = p.clone().add(side), b0 = q.clone().addScaledVector(side, b.fine ? -0.42 : -0.8), b1 = q.clone().addScaledVector(side, b.fine ? 0.42 : 0.8);
        for (const [v, col, sway] of [[a0, dark, 0], [b0, c, 0.012], [b1, c, 0.012], [a0, dark, 0], [b1, c, 0.012], [a1, dark, 0]] as const) b.softVertex(v, nn, 0, 0, col, sway, 0, ph, 1);
      }
    }
  };
  const rise = ridge - eave;
  for (const s of [-1, 1]) leafRow((u, t) => V((u - 0.5) * (w - 1.3 * Math.max(0, t)), eave + rise * t, s * (d / 2) * (1 - t)), V(0, d / 2, s * rise).normalize(), 1, 1.25);
  for (const s of [-1, 1]) leafRow((u, t) => V(s * (w / 2 - 0.65 * t), eave + rise * t, (u - 0.5) * d * (1 - t)), V(s * rise, 0.65, 0).normalize(), d / w, 1.25);
  wood(b); b.pole(V(-w / 2 + 0.35, ridge + 0.05, 0), V(w / 2 - 0.35, ridge + 0.05, 0), 0.07, 0.07, 8);
  for (const s of [-1, 1]) for (const e of [-1, 1]) { wood(b); b.pole(V(s * (w / 2 - 0.62), ridge - 0.28, -e * 0.22), V(s * (w / 2 - 0.42), ridge + 0.52, e * 0.34), 0.05, 0.035, 7); }
}

/** A hut of planks on posts, with a porch towards the door. Those over the water stand on long legs. */
export function hut(b: TownBuilder, h: IslesHouse, k: number): void {
  const side = h.door !== 'south', w = side ? h.d : h.w, d = side ? h.w : h.d, turn = h.door === 'west' ? -Math.PI / 2 : h.door === 'east' ? Math.PI / 2 : 0;
  const y0 = 0.34, porch = 1.25, back = -d / 2 + 0.35, front = d / 2 - porch, paint = ([[3.4, 2.95, 2.3], [1.7, 3.0, 3.0], [3.5, 2.2, 1.7], [2.9, 2.9, 2.6]] as Tone[])[k % 4], cloth = tone(h.cloth, 0.8), xw = w / 2 - 0.45;
  b.moved(0, 0, 0, turn, () => {
    // floor and legs
    const n = b.fine ? Math.round(d / 0.3) : 4;
    for (let i = 0; i < n; i++) { plank(b, 0.92); b.box(0, y0 - 0.03, -d / 2 + ((i + 0.5) * d) / n, w, 0.06, d / n - (b.fine ? 0.012 : 0)); }
    for (const x of [-w / 2 + 0.25, 0, w / 2 - 0.25]) for (const z of [-d / 2 + 0.25, 0, d / 2 - 0.2]) { wood(b, 0.8); b.pole(V(x * (h.stilts ? 1.04 : 1), h.stilts ? -2.6 : -0.3, z), V(x, y0, z), 0.12, 0.11, 9); }
    for (const z of [-d / 2 + 0.25, d / 2 - 0.2]) { wood(b, 0.85); b.timber(V(-w / 2, y0 - 0.14, z), V(w / 2, y0 - 0.14, z), V(0, 0, 1), 0.16, 0.13); }
    if (h.stilts && b.fine) for (const s of [-1, 1]) { wood(b, 0.8); b.timber(V(-w / 2 + 0.25, -0.9, s * (d / 2 - 0.2)), V(0, y0 - 0.2, s * (d / 2 - 0.2)), V(0, 0, s), 0.1, 0.08); wood(b, 0.8); b.timber(V(w / 2 - 0.25, -0.9, s * (d / 2 - 0.2)), V(0, y0 - 0.2, s * (d / 2 - 0.2)), V(0, 0, s), 0.1, 0.08); }
    // walls of upright boards between corner posts
    const wall = (x0: number, z0: number, x1: number, z1: number): void => {
      const long = Math.hypot(x1 - x0, z1 - z0), m = b.fine ? Math.round(long / 0.22) : 1, dir = V(x1 - x0, 0, z1 - z0).normalize(), out = V(-dir.z, 0, dir.x).negate();
      for (let i = 0; i < m; i++) {
        const p = V(x0, 0, z0).addScaledVector(dir, ((i + 0.5) * long) / m), v = 0.82 + b.rnd() * 0.32;
        b.wear({ layer: BOARDS, metres: 1.5, tint: [paint[0] * v, paint[1] * v, paint[2] * v], weather: 0.08 });
        b.timber(V(p.x, y0, p.z), V(p.x, y0 + h.h, p.z), out, long / m - (b.fine ? 0.012 : 0), 0.05 + (b.fine ? b.rnd() * 0.02 : 0));
      }
      wood(b); b.pole(V(x0, y0, z0), V(x0, y0 + h.h + 0.05, z0), 0.095, 0.09, 9);
    };
    wall(-xw, front, xw, front); wall(xw, front, xw, back); wall(xw, back, -xw, back); wall(-xw, back, -xw, front);
    onWall(b, 0, front + 0.04, () => {
      doorOn(b, { x: 0, y: y0, w: 1.05, h: 1.95, kind: 'door' }, k % 2 ? [0.20, 0.11, 0.03] : TEAL, 0);
      for (const s of [-1, 1]) windowOn(b, { x: s * (xw - 0.95), y: y0 + 0.85, w: 0.7, h: 0.8, kind: 'window', shutters: b.fine }, TEAL, 0.09);
      lantern(b, 1.0, y0 + 2.05, 0.36, 0.32);
    });
    onWall(b, 1, xw + 0.04, () => { windowOn(b, { x: 0, y: y0 + 0.85, w: 0.8, h: 0.8, kind: 'window' }, TEAL, 0.09); });
    onWall(b, 3, xw + 0.04, () => { windowOn(b, { x: 0, y: y0 + 0.85, w: 0.8, h: 0.8, kind: 'window' }, TEAL, 0.09); });
    // porch
    for (const s of [-1, 1]) { wood(b); b.pole(V(s * (w / 2 - 0.2), y0, d / 2 - 0.16), V(s * (w / 2 - 0.2), y0 + h.h - 0.1, d / 2 - 0.16), 0.075, 0.07, 8); }
    wood(b); b.pole(V(-w / 2 + 0.1, y0 + h.h - 0.1, d / 2 - 0.16), V(w / 2 - 0.1, y0 + h.h - 0.1, d / 2 - 0.16), 0.07, 0.07, 8);
    for (const s of [-1, 1]) { wood(b); b.timber(V(s * (w / 2 - 0.2), y0 + 0.82, d / 2 - 0.16), V(s * 0.95, y0 + 0.82, d / 2 - 0.16), V(0, 1, 0), 0.09, 0.07); if (b.fine) for (let i = 1; i < 6; i++) { const x = s * (0.95 + ((w / 2 - 1.15) * i) / 6); wood(b, 0.95); b.pole(V(x, y0, d / 2 - 0.16), V(x, y0 + 0.8, d / 2 - 0.16), 0.022, 0.022, 5, false); } }
    for (let i = 0; i < 2; i++) { plank(b, 0.95); b.box(0, y0 - 0.12 - i * 0.14, d / 2 + 0.16 + i * 0.26, 1.5, 0.06, 0.28); }
    thatch(b, w + 0.9, d + 0.9, y0 + h.h - 0.16, y0 + h.h + 2.1);
    // cloth drying, floats and a string of shells
    if (b.fine) {
      carpet(b, -w / 2 + 1.0, y0 + 0.05, d / 2 - 0.10, 0.8, 0.95, cloth);
      for (let i = 0; i < 5; i++) { const c: Tone = i % 2 ? [0.62, 0.07, 0.03] : [0.62, 0.55, 0.42]; b.wear({ layer: PLAIN, tint: c, rough: 0.5, weather: 0 }).lathe(w / 2 - 0.42 + (i % 2) * 0.12, d / 2 + 0.02, [[0.001, y0 + 0.62 - i * 0.12], [0.07, y0 + 0.68 - i * 0.12], [0.075, y0 + 0.72 - i * 0.12], [0.001, y0 + 0.79 - i * 0.12]], 10); }
      for (let i = 0; i < 14; i++) { const x = (i / 13 - 0.5) * (w - 0.6), y = y0 + h.h - 0.24 - 0.22 * Math.sin((i / 13) * Math.PI); shell(b, x, y, d / 2 - 0.14, 0.05, i); }
    }
    for (const s of [0, 1]) jar(b, w / 2 - 0.75 - s * 0.45, front + 0.35, 0.55 + b.rnd() * 0.25, s ? [0.7, 0.9, 0.9] : [0.95, 0.75, 0.6], y0);
  });
}

/** A ribbed shell that hangs or lies there, opening upwards. */
export function shell(b: TownBuilder, x: number, y: number, z: number, s: number, k = 0, lie = false): void {
  const c = ([[0.78, 0.62, 0.50], [0.74, 0.36, 0.30], [0.80, 0.76, 0.68], [0.62, 0.44, 0.54]] as Tone[])[k % 4], ribs = b.fine ? 7 : 4;
  b.wear({ layer: PLAIN, tint: c, rough: 0.35, weather: 0 });
  b.within(new THREE.Matrix4().makeRotationX(lie ? -1.35 : 0).setPosition(x, y, z), () => {
    const rows: THREE.Vector3[][] = [];
    for (let i = 0; i <= ribs * 2; i++) {
      const a = (i / (ribs * 2) - 0.5) * 2.3, out = i % 2 ? 1 : 0.90, lift = i % 2 ? 0.16 : 0.06;
      rows.push([V(0, 0, 0), V(Math.sin(a) * s * 0.55 * out, Math.cos(a) * s * 0.55 * out, s * (0.30 + lift)), V(Math.sin(a) * s * out, Math.cos(a) * s * out, s * (0.10 + lift))]);
    }
    b.skin(rows, 0.05, 0.05);
    b.skin([...rows].reverse(), 0.05, 0.05);
  });
}

/** Starfish, shells and a bit of wood that the tide left. */
export function flotsam(b: TownBuilder): void {
  const r = b.rnd;
  const star = (x: number, z: number, s: number): void => {
    const c: Tone = r() < 0.5 ? [0.66, 0.16, 0.05] : [0.62, 0.32, 0.08], turn = r() * 6;
    b.wear({ layer: PLAIN, tint: c, rough: 0.8, weather: 0 });
    for (let k = 0; k < 5; k++) { const a = turn + k * 1.2566, d = V(Math.sin(a), 0, Math.cos(a)), e = V(d.z, 0, -d.x), p = V(x, 0.045 * s * 4, z), tip = V(x, 0.008, z).addScaledVector(d, s); for (const q of [-1, 1]) { const m = V(x, 0.006, z).addScaledVector(d, s * 0.36).addScaledVector(e, q * s * 0.27), nn = V(e.x * q * 0.6, 0.8, e.z * q * 0.6).normalize(); const t = q > 0 ? [p, m, tip] : [p, tip, m]; const g = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])); for (const v of g.y > 0 ? t : [t[0], t[2], t[1]]) b.vertex(v, nn, v.x, v.z); } }
  };
  for (let i = 0; i < 3; i++) star((r() - 0.5) * 1.8, (r() - 0.5) * 1.8, 0.11 + r() * 0.09);
  for (let i = 0; i < 6; i++) shell(b, (r() - 0.5) * 2.4, 0.01, (r() - 0.5) * 2.4, 0.06 + r() * 0.08, i, true);
  if (r() < 0.6) { const a = r() * 6; b.wear({ layer: OAK, tint: [1.35, 1.25, 1.12], weather: 0 }).pole(V(Math.sin(a) * -0.9, 0.05, Math.cos(a) * -0.9), V(Math.sin(a) * 0.9, 0.09, Math.cos(a) * 0.9), 0.075, 0.035, 8); }
}

/** The fish market: a counter with the morning's catch under striped cloth. Faces west. */
export function fishStall(b: TownBuilder, colour: number, k: number): void {
  const w = 2.6, z = 0.85, r = b.rnd;
  b.moved(0, 0, 0, -Math.PI / 2, () => {
    counter(b, 0, 0.3, w, [1.05, 0.86, 0.66]);
    for (const i of [-1, 1]) for (const j of [-1, 1]) { wood(b); b.pole(V((i * w) / 2, 0, j * z), V((i * w) / 2, j > 0 ? 2.15 : 2.6, j * z), 0.05, 0.045, 8); }
    awning(b, -w / 2 - 0.15, w / 2 + 0.15, -z - 0.05, 2.62, z + 0.2, 2.12, tone(colour, 0.8));
    // broad leaves with fish on them, or shells and corals
    for (let i = 0; i < 3; i++) {
      const x = -w / 2 + 0.55 + i * ((w - 1.1) / 2);
      b.wear({ layer: PLAIN, tint: [0.06, 0.13, 0.035], rough: 0.6, weather: 0 }).box(x, 1.015, 0.32, 0.72, 0.012, 0.50);
      const n = b.fine ? 6 : 3;
      for (let j = 0; j < n; j++) {
        const zz = 0.12 + (j / (n - 1)) * 0.4;
        if (k) shell(b, x - 0.18 + r() * 0.36, 1.03, zz, 0.09 + r() * 0.05, j + i, true);
        else fish(b, x + (r() - 0.5) * 0.08, 1.055, zz, 0.42 + r() * 0.12, i);
      }
    }
    for (const s of [-1, 1]) jar(b, s * (w / 2 - 0.4), -z + 0.2, 0.75, [0.75, 0.9, 0.9]);
    if (b.fine) for (let i = 0; i < 5; i++) { const x = -0.9 + i * 0.45; b.wear(ROPE).pole(V(x, 2.25, -0.1), V(x, 2.0, -0.1), 0.008, 0.008, 4, false); b.within(new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(x, 1.78, -0.1), () => fish(b, 0, 0, 0, 0.4, i)); }
  });
}

function fish(b: TownBuilder, x: number, y: number, z: number, s: number, k: number): void {
  const c = ([[0.42, 0.50, 0.55], [0.62, 0.20, 0.12], [0.20, 0.38, 0.46]] as Tone[])[k % 3];
  b.wear({ layer: PLAIN, tint: c, rough: 0.22, weather: 0 });
  b.moved(x, y, z, 0, () => {
    const n = b.fine ? 8 : 5, rows: THREE.Vector3[][] = [];
    for (let i = 0; i <= n; i++) { const a = (i / n) * 6.2832; rows.push(Array.from({ length: 7 }, (_, j) => { const t = j / 6, q = s * 0.17 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.86)) ** 0.8; return V((t - 0.5) * s, Math.sin(a) * q * 0.45, Math.cos(a) * q); })); }
    b.skin(rows, 0.1, 0.1);
    for (const q of [-1, 1]) b.quad(V(s * 0.42, 0.012 * q, 0), V(s * 0.6, 0.012 * q, q * s * 0.15), V(s * 0.55, 0.012 * q, 0), V(s * 0.6, 0.012 * q, -q * s * 0.15));
  });
}

/** A fishing net hung over two trestles to dry, with cork floats. Runs along x. */
export function netRack(b: TownBuilder): void {
  const L = 4.2;
  for (const s of [-1, 1]) { for (const e of [-1, 1]) { wood(b); b.pole(V(s * L * 0.46, 0, e * 0.42), V(s * L * 0.46, 1.82, -e * 0.06), 0.055, 0.045, 8); } }
  wood(b); b.pole(V(-L / 2 - 0.1, 1.72, 0), V(L / 2 + 0.1, 1.72, 0), 0.055, 0.05, 9);
  const nx = b.fine ? 30 : 9, ny = b.fine ? 11 : 4;
  for (const s of [-1, 1]) {
    const p = (i: number, j: number): THREE.Vector3 => { const t = j / ny, x = (i / nx - 0.5) * (L - 0.5); return V(x + 0.05 * Math.sin(j * 1.3 + i), 1.76 - t * (1.25 + 0.18 * Math.sin(i * 0.9 + s)), s * (0.05 + 0.32 * t + 0.05 * Math.sin(i * 1.7 + j * 0.6))); };
    b.wear({ layer: PLAIN, tint: s > 0 ? [0.10, 0.26, 0.27] : [0.32, 0.26, 0.16], rough: 0.95, weather: 0 });
    // knots of a real net: two families of slanting cords
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = p(i, j), c = p(i + 1, j + 1), e = p(i + 1, j), g = p(i, j + 1); b.pole(a, c, 0.0075, 0.0075, 3, false).pole(e, g, 0.0075, 0.0075, 3, false); }
    b.wear({ layer: PLAIN, tint: [0.60, 0.30, 0.10], rough: 0.7, weather: 0 });
    for (let i = 0; i <= nx; i += 3) { const q = p(i, ny); b.lathe(q.x, q.z, [[0.001, q.y - 0.07], [0.055, q.y - 0.05], [0.055, q.y + 0.03], [0.001, q.y + 0.05]], 8); }
  }
}

/** The hull of a boat from its ribs: `wide` and `deep` at the middle, pointed at both ends. Runs along x. */
function hull(b: TownBuilder, long: number, wide: number, deep: number, sheer: number, out: Tone, inside: Tone, band: Tone): void {
  const nx = b.fine ? 26 : 10, na = b.fine ? 12 : 6;
  const at = (i: number, j: number, k: number): THREE.Vector3 => {
    const u = (i / nx) * 2 - 1, full = Math.max(0.0, 1 - Math.abs(u) ** 2.4), a = (j / na) * Math.PI, lift = sheer * Math.abs(u) ** 3;
    return V((u * long) / 2, lift + deep * (1 - Math.sin(a) ** 0.72 * (0.25 + 0.75 * full ** 0.6)) + k * 0.05, Math.cos(a) * (wide / 2 - k * 0.055) * full ** 0.75);
  };
  const grid = (k: number, j0: number, j1: number): THREE.Vector3[][] => Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: j1 - j0 + 1 }, (_v, j) => at(i, j0 + j, k)));
  b.wear({ layer: BOARDS, metres: 1.4, tint: out, weather: 0.04 }).skin(grid(0, 0, na).reverse(), long / nx, 0.18);
  b.wear({ layer: BOARDS, metres: 1.4, tint: inside, weather: 0 }).skin(grid(1, 0, na), long / nx, 0.18);
  // the painted plank under the gunwale, and the gunwale
  for (const s of [0, na]) {
    const m = Math.max(1, Math.round(na * 0.14));
    const strip = Array.from({ length: nx + 1 }, (_, i) => [at(i, s, -0.25), at(i, s ? s - m : m, -0.25)]);
    b.wear({ layer: PLAIN, tint: band, rough: 0.55, weather: 0 }).skin(s ? strip : [...strip].reverse(), 0.1, 0.1).skin(s ? [...strip].reverse() : strip, 0.1, 0.1);
    for (let i = 0; i < nx; i++) { wood(b, 1.05); b.pole(at(i, s, 0.4), at(i + 1, s, 0.4), 0.045, 0.045, 6, false); }
  }
}

/** Lani's boat: a long hull, an outrigger, a mast with its sail rolled up, baskets and a lamp. Its water line is at y = 0; runs along x. */
export function sailCanoe(b: TownBuilder): void {
  b.moved(0, -0.42, 0, 0, () => hull(b, 6.4, 1.5, 0.95, 0.75, [0.85, 1.35, 1.32], [1.7, 1.4, 1.05], [0.62, 0.52, 0.34]));
  for (const x of [-1.5, 1.3]) { wood(b); b.pole(V(x, 0.62, -0.75), V(x, 0.50, 2.35), 0.05, 0.045, 7); wood(b); b.pole(V(x, 0.5, 2.35), V(x, 0.12, 2.4), 0.04, 0.04, 6); }
  b.wear({ layer: OAK, tint: [1.25, 1.0, 0.76], weather: 0 });
  { const at = [-2.45, -2.1, -1.4, 0, 1.4, 1.95, 2.3], up = [0.10, 0.08, 0.08, 0.08, 0.08, 0.12, 0.26], w = [0.04, 0.11, 0.14, 0.15, 0.13, 0.10, 0.03]; for (let i = 0; i + 1 < at.length; i++) b.pole(V(at[i], up[i], 2.4), V(at[i + 1], up[i + 1], 2.4), w[i], w[i + 1], 10, i === 0 || i === 5); }
  for (const x of [-1.7, -0.2, 1.5]) { plank(b); b.box(x, 0.38, 0, 0.32, 0.05, 1.25); }
  wood(b); b.pole(V(0.5, -0.2, 0), V(0.62, 4.5, 0), 0.075, 0.05, 9);
  wood(b); b.pole(V(-1.9, 1.35, 0.05), V(1.1, 3.75, 0.05), 0.045, 0.035, 7);
  // the sail, rolled round its yard and tied
  const rows: THREE.Vector3[][] = [], n = b.fine ? 24 : 8;
  for (let i = 0; i <= n; i++) { const t = i / n, p = V(-1.9 + 3 * t, 1.33 + 2.4 * t, 0.05), q = 0.20 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.86)) * (0.8 + 0.2 * Math.abs(Math.sin(t * 15))); rows.push(Array.from({ length: 9 }, (_, j) => { const a = (j / 8) * 6.2832; return V(p.x + Math.sin(a) * q * 0.62, p.y - Math.sin(a) * q * 0.78 - q * 0.5, p.z + Math.cos(a) * q); })); }
  b.cloth(rows, (i) => (i % 5 === 2 ? [0.30, 0.22, 0.13] : [0.64, 0.57, 0.43]), 0, () => 0);
  for (const [x, z, s] of [[-2.2, 0.1, 0.55], [-1.05, 0.25, 0.7], [2.2, 0, 0.5]] as const) jar(b, x, z, s, [0.95, 0.8, 0.6], 0.12);
  b.wear(ROPE); for (let i = 0; i < 3; i++) b.lathe(0.95, 0.25, [[0.16, 0.42 + i * 0.05], [0.21, 0.445 + i * 0.05], [0.16, 0.47 + i * 0.05]], 14);
  wood(b); b.pole(V(-2.75, 0.4, 0), V(-2.95, 1.5, 0), 0.04, 0.035, 7);
  lantern(b, -2.96, 1.36, 0.16, 0);
}

/** A dug-out canoe pulled up on the sand, with its paddle. Runs along x. */
export function canoe(b: TownBuilder, colour: Tone = [1.75, 0.95, 0.62]): void {
  b.within(new THREE.Matrix4().makeRotationX(0.12), () => hull(b, 4.6, 1.02, 0.62, 0.36, colour, [1.6, 1.3, 1.0], [0.05, 0.22, 0.24]));
  for (const x of [-0.9, 1.0]) { plank(b); b.box(x, 0.50, 0, 0.26, 0.05, 0.86); }
  wood(b, 1.1); b.pole(V(-1.5, 0.05, 0.75), V(0.9, 0.58, 0.45), 0.03, 0.03, 6);
  wood(b, 1.1); b.moved(1.05, 0.62, 0.42, 0, () => b.box(0.1, 0, 0, 0.6, 0.03, 0.2));
}

/** A lamp on a bent pole with a rope round its foot. Its light hangs at 2.52 m like the valley's. */
export function islesLamp(b: TownBuilder): void {
  b.wear(ROPE).lathe(0, 0, [[0.11, -0.05], [0.13, 0.05], [0.12, 0.12], [0.13, 0.19], [0.11, 0.26], [0.08, 0.30]], 9);
  b.wear({ layer: OAK, tint: [1.25, 1.02, 0.78], weather: 0 });
  stem(b, Array.from({ length: 8 }, (_, i) => { const t = i / 7; return V(0.02, t * 2.98, 0.46 * Math.max(0, t - 0.72) ** 2 * 12); }), (t) => 0.075 - 0.03 * t, 9);
  b.wear(ROPE).pole(V(0.02, 2.94, 0.42), V(0.02, 2.74, 0.44), 0.012, 0.012, 4, false);
  lantern(b, 0.02, 2.52, 0.44, 0);
  shell(b, 0.02, 1.62, 0.07, 0.13, 2);
}

/** A board on two posts with a big shell over it. */
export function board(b: TownBuilder): void {
  for (const s of [-1, 1]) { wood(b, 0.95); b.pole(V(s * 0.56, -0.1, 0), V(s * 0.54, 1.55, 0), 0.065, 0.055, 8); }
  for (let i = 0; i < 3; i++) { plank(b, 1.1); b.box((b.rnd() - 0.5) * 0.06, 0.86 + i * 0.22, 0.05, 1.36, 0.205, 0.05); }
  b.wear({ layer: PLAIN, tint: TEAL, rough: 0.7, weather: 0 });
  for (let i = 0; i < 3; i++) b.box(-0.04 * (i % 2), 1.27 - i * 0.2, 0.082, 0.94 - (i % 3) * 0.18, 0.05, 0.012);
  shell(b, 0, 1.44, 0.06, 0.34, 1);
}

// ---------------------------------------------------------------------------------------------- what grows

/** Broad leaves of the forest floor, some with red flowers. */
export function jungle(b: TownBuilder, s: number): void {
  const r = b.rnd, n = b.fine ? 24 : 9, red = r() < 0.35, g0 = 0.75 + r() * 0.5;
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + r() * 0.4, up = 0.45 + (k / n) * 0.95, long = s * (0.8 + r() * 0.5), d = V(Math.sin(a), 0, Math.cos(a)), side = V(d.z, 0, -d.x), g = g0 * (0.75 + r() * 0.5), seg = b.fine ? 6 : 3, ph = r() * 6;
    const at = (t: number): THREE.Vector3 => V(0, 0.02, 0).addScaledVector(d, long * t * (1.05 - up * 0.45)).add(V(0, long * (up * t * 1.15 - 0.72 * t * t), 0));
    const w = (t: number): number => long * 0.19 * Math.sin(Math.PI * Math.min(1, 0.03 + t * 0.97)) ** 0.8 + 0.006, c: Tone = [0.060 * g, 0.135 * g, 0.030 * g], rib: Tone = [c[0] * 1.8, c[1] * 1.45, c[2] * 1.6];
    for (let i = 0; i < seg; i++) {
      const t0 = i / seg, t1 = (i + 1) / seg, p = at(t0), q = at(t1), nn = V(0, 1, 0).addScaledVector(d, -(up - 1.1 * t0)).normalize();
      for (const e of [-1, 1]) {
        const p1 = p.clone().addScaledVector(side, e * w(t0)).addScaledVector(nn, w(t0) * 0.28), q1 = q.clone().addScaledVector(side, e * w(t1)).addScaledVector(nn, w(t1) * 0.28), m = nn.clone().addScaledVector(side, -e * 0.35).normalize();
        for (const v of [p, q, q1, p, q1, p1]) b.softVertex(v, m, 0, 0, v === p || v === q ? rib : c, 0.03 * t1, 0, ph, 1);
      }
    }
  }
  if (red && b.fine) for (let i = 0; i < 5; i++) { const a = r() * 6.283, c = V(Math.sin(a) * s * 0.34, s * (0.55 + r() * 0.3), Math.cos(a) * s * 0.34); for (let k = 0; k < 6; k++) { const e = (k / 6) * 6.283; b.leaf(c.clone().add(V(Math.sin(e) * 0.06, 0, Math.cos(e) * 0.06)), V(Math.sin(e) * 0.7, 0.7, Math.cos(e) * 0.7), 0.13, [0.62, 0.05, 0.10]); } }
}

/** Coral, dry at low tide. kind 0: antlers, 1: a brain, 2: fans and tubes. */
export function coral(b: TownBuilder, s: number, kind: number, hue: number): void {
  const r = b.rnd, c = ([[0.70, 0.17, 0.14], [0.72, 0.34, 0.10], [0.50, 0.14, 0.34], [0.16, 0.34, 0.42], [0.74, 0.56, 0.36]] as Tone[])[hue % 5], pale: Tone = [c[0] * 0.6 + 0.30, c[1] * 0.6 + 0.28, c[2] * 0.6 + 0.24];
  stone(b, s * 0.52, 0.35, [0.70, 0.66, 0.58], 0);
  if (kind === 1) {
    const n = b.fine ? 72 : 14, m = b.fine ? 26 : 6;
    for (const [x, z, q] of [[0, 0, 0.62], [0.52, 0.2, 0.34], [-0.42, 0.42, 0.28]] as const) {
      const rows: THREE.Vector3[][] = [];
      for (let i = 0; i <= n; i++) { const a = (i / n) * 6.2832; rows.push(Array.from({ length: m + 1 }, (_, j) => { const e = (j / m) * 1.5708, wob = b.fine ? 0.030 * Math.sin((a + 0.5 * Math.sin(e * 5 + x * 9)) * 14 + 2.2 * Math.sin(e * 7)) : 0, k = q * s * (1 + wob); return V(x * s + Math.sin(a) * Math.cos(e) * k, 0.02 + Math.sin(e) * k * 0.82, z * s + Math.cos(a) * Math.cos(e) * k); })); }
      b.wear({ layer: PLAIN, tint: x ? pale : c, rough: 0.85, weather: 0 }).skin(rows, 0.1, 0.1);
    }
    return;
  }
  if (kind === 2) {
    for (let k = 0; k < (b.fine ? 9 : 5); k++) { const a = r() * 6.283, q = s * (0.15 + r() * 0.42), h = s * (0.35 + r() * 0.75), w = s * (0.07 + r() * 0.05); b.wear({ layer: PLAIN, tint: k % 2 ? c : pale, rough: 0.8, weather: 0 }); b.lathe(Math.sin(a) * q, Math.cos(a) * q, [[w * 0.8, 0], [w * 0.95, h * 0.6], [w * 1.15, h * 0.96], [w * 1.05, h], [w * 0.75, h * 0.94], [w * 0.55, h * 0.5]], 12); }
    for (let k = 0; k < 2; k++) {
      const turn = r() * 3, x = (k - 0.5) * s * 0.7;
      b.moved(x, 0.05, -s * 0.15, turn, () => { const n = b.fine ? 15 : 7; b.wear({ layer: PLAIN, tint: hue % 2 ? [0.52, 0.12, 0.36] : [0.66, 0.36, 0.08], rough: 0.85, weather: 0 }); for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2.2, L = s * (0.95 + 0.12 * Math.sin(i * 2.3)); let p = V(0, 0, 0); for (let j = 1; j <= 3; j++) { const t = j / 3, q = V(Math.sin(a * (0.6 + 0.4 * t)) * L * t, Math.cos(a * (0.6 + 0.4 * t)) * L * t, 0.03 * Math.sin(i + j)); b.pole(p, q, 0.022 * (1.3 - t) + 0.006, 0.022 * (1 - t) + 0.006, 5, false); if (b.fine && j < 3) for (const e of [-1, 1]) b.pole(q, q.clone().add(V(Math.sin(a + e * 0.7) * 0.13 * s, Math.cos(a + e * 0.7) * 0.13 * s, 0)), 0.008, 0.005, 4, false); p = q; } } });
    }
    return;
  }
  const branch = (from: THREE.Vector3, dir: THREE.Vector3, len: number, w: number, left: number): void => {
    const to = from.clone().addScaledVector(dir, len);
    b.wear({ layer: PLAIN, tint: left ? c : pale, rough: 0.85, weather: 0 }).pole(from, to, w, w * 0.78, 7, left === 0);
    if (left === 0) return;
    const m = left > 2 ? 3 : 2;
    for (let i = 0; i < m; i++) branch(to, dir.clone().add(V((r() - 0.5) * 1.5, 0.35 + r() * 0.3, (r() - 0.5) * 1.5)).normalize(), len * (0.68 + r() * 0.25), w * 0.74, left - 1);
  };
  const arms = b.fine ? 7 : 4;
  for (let k = 0; k < arms; k++) { const a = (k / arms) * 6.283 + r() * 0.5; branch(V(Math.sin(a) * s * 0.12, 0.1, Math.cos(a) * s * 0.12), V(Math.sin(a) * 0.8, 0.75, Math.cos(a) * 0.8).normalize(), s * 0.28, s * 0.062, b.fine ? 3 : 2); }
}

/** Boulders of limestone, with green on top where it is dry. */
export const boulder = (b: TownBuilder, s: number, tall = 0.8): void => stone(b, s, tall, LIMESTONE, 0.42);
export const caveStone = (b: TownBuilder, s: number, tall = 0.7): void => stone(b, s, tall, caveTone(...CAVESTONE), 0);

/** Icicles of stone: hanging (`down`) or standing. A few of different length, close together. */
export function dripstone(b: TownBuilder, long: number, down: boolean): void {
  const r = b.rnd, n = b.fine ? 3 + Math.floor(r() * 4) : 3, s = down ? -1 : 1;
  for (let k = 0; k < n; k++) {
    const a = r() * 6.283, q = k ? 0.25 + r() * 0.5 : 0, L = long * (k ? 0.25 + r() * 0.5 : 1), w = (0.10 + L * 0.085) * (down ? 1 : 1.35), v = 0.85 + r() * 0.35, x = Math.sin(a) * q, z = Math.cos(a) * q;
    b.wear({ layer: CLIFF, metres: 4.6, tint: caveTone(0.80 * v, 0.76 * v, 0.72 * v), weather: 0 });
    const m = b.fine ? 11 : 4;
    stem(b, Array.from({ length: m + 1 }, (_, i) => { const t = i / m; return V(x + 0.03 * Math.sin(t * 5 + k), s * (t * L - 0.45), z + 0.03 * Math.cos(t * 4 + k)); }), (t) => w * (1 - t) ** (down ? 1.25 : 0.8) * (1 + (b.fine ? 0.10 * Math.sin(t * L * 9 + k) : 0)) + 0.008, 12);
  }
}

/** Ferns of the dark: fronds with small leaflets, blue-green. */
export function fern(b: TownBuilder, s: number): void {
  const r = b.rnd, n = b.fine ? 13 : 7;
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + r() * 0.5, long = s * (0.7 + r() * 0.45), d = V(Math.sin(a), 0, Math.cos(a)), side = V(d.z, 0, -d.x), up = 0.75 + r() * 0.5, g = 0.75 + r() * 0.5, seg = b.fine ? 12 : 4, ph = r() * 6;
    const at = (t: number): THREE.Vector3 => V(0, 0, 0).addScaledVector(d, long * t).add(V(0, long * (up * t - 0.85 * t * t), 0));
    for (let i = 0; i < seg; i++) {
      const t = (i + 0.4) / seg, p = at(t), q = at(Math.min(1, t + 0.8 / seg)), w = long * 0.24 * (1 - t) ** 0.8 * Math.min(1, t * 6 + 0.25), nn = V(0, 1, 0).addScaledVector(d, -(up - 1.6 * t) * 0.7).normalize(), c: Tone = [0.045 * g, 0.150 * g, 0.115 * g];
      for (const e of [-1, 1]) { const tip = p.clone().addScaledVector(side, e * w).addScaledVector(d, w * 0.45).add(V(0, -w * 0.2, 0)); for (const v of [p, q, tip]) b.softVertex(v, nn, 0, 0, v === tip ? [c[0] * 1.5, c[1] * 1.35, c[2] * 1.3] : c, 0.015 * t, 0, ph, 1); }
    }
  }
}

// ---------------------------------------------------------------------------------------------- the hall

const court = (b: TownBuilder, k = 1): void => { b.wear({ layer: CLIFF, metres: 3, tint: [0.62 * k, 0.72 * k, 0.78 * k], weather: 0 }); };

/** A pearl as big as a head, held by a half shell. */
function pearlIn(b: TownBuilder, x: number, y: number, z: number, r: number): void {
  b.wear(PEARL).lathe(x, z, Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * Math.PI; return [Math.max(0.001, Math.cos(a) * r), y + Math.sin(a) * r] as [number, number]; }), 22);
}

/** A free-standing pillar of the court, wound about by a wave and crowned with a pearl. */
export function pearlPillar(b: TownBuilder, face: number): void {
  b.moved(0, 0, 0, face, () => {
    court(b, 0.9); b.lathe(0, 0, [[0.85, -0.1], [0.85, 0.24], [0.74, 0.32], [0.74, 0.5], [0.60, 0.62]], 24);
    const n = b.fine ? 34 : 10, rows: THREE.Vector3[][] = [], m = b.fine ? 40 : 14;
    for (let i = 0; i <= m; i++) { const a = (i / m) * 6.2832; rows.push(Array.from({ length: n + 1 }, (_, j) => { const t = j / n, q = (0.50 - 0.08 * t) * (1 + 0.10 * Math.cos(a * 5 - t * 7.5)); return V(Math.sin(a) * q, 0.6 + t * 3.1, Math.cos(a) * q); })); }
    court(b, 1.12); b.skin(rows, 0.1, 0.1);
    b.wear(GOLD).lathe(0, 0, [[0.50, 0.60], [0.60, 0.64], [0.60, 0.72], [0.52, 0.76]], 24).lathe(0, 0, [[0.42, 3.62], [0.50, 3.66], [0.50, 3.74], [0.42, 3.78]], 24);
    court(b, 0.95); b.lathe(0, 0, [[0.42, 3.7], [0.62, 3.98], [0.70, 4.02], [0.70, 4.12], [0.30, 4.12]], 24);
    const ribs = b.fine ? 14 : 8;
    b.wear({ layer: PLAIN, tint: [0.62, 0.50, 0.46], rough: 0.4, weather: 0 });
    for (let k = 0; k < ribs; k++) { const a = (k / ribs) * 6.2832, c = ((k + 1) / ribs) * 6.2832, h = (a + c) / 2, P = (q: number, w: number, y: number): THREE.Vector3 => V(Math.sin(q) * w, y, Math.cos(q) * w); const A = P(a, 0.30, 4.12), B = P(c, 0.30, 4.12), C = P(c, 0.56, 4.46), D = P(a, 0.56, 4.46), T = P(h, 0.66, 4.60), M = P(h, 0.34, 4.12); for (const tri of [[A, M, D], [M, T, D], [M, B, C], [M, C, T]]) { const nn = tri[1].clone().sub(tri[0]).cross(tri[2].clone().sub(tri[0])).normalize(); for (const v of tri) b.vertex(v, nn, v.x, v.y); for (const v of [tri[0], tri[2], tri[1]]) b.vertex(v, nn.clone().negate(), v.x, v.y); } }
    pearlIn(b, 0, 4.52, 0, 0.36);
    lantern(b, 0, 2.2, 0.86, 0.36);
  });
}

/** Two waves of stone that lean towards each other over the way in; a pearl between them. Spans the passage along x. */
export function hallGate(b: TownBuilder): void {
  for (const s of [-1, 1]) {
    const n = b.fine ? 30 : 10, line: THREE.Vector3[] = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return V(s * (3.75 - 3.1 * t ** 2.2 + 0.25 * Math.sin(t * 3)), 5.1 * Math.sin((t * Math.PI) / 2) ** 0.9 - 0.3, 0); });
    court(b, 1.05); stem(b, line, (t) => 0.66 - 0.36 * t, 18, 4, 0.16);
    b.wear(GOLD);
    stem(b, line.map((p) => p.clone().add(V(0, 0, 0.60 - 0.34 * ((p.y + 0.3) / 5.1)))), () => 0.045, 8);
    // the curl of the wave
    court(b, 1.05); stem(b, Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = t * 4.4, q = 0.62 * (1 - t * 0.78); return V(s * (0.62 + 0.6 - Math.cos(a) * q - 0.0), 5.02 - Math.sin(a) * q * 0.95 - 0.12, 0.02); }), (t) => 0.28 * (1 - t * 0.72), 12);
    court(b, 0.9); b.box(s * 3.75, 0.16, 0, 1.7, 0.6, 1.7);
    lantern(b, s * 2.9, 2.35, 0.95, 0.4);
  }
  pearlIn(b, 0, 4.4, 0.1, 0.42);
  b.wear(GOLD).lathe(0, 0.1, [[0.30, 4.66], [0.36, 4.72], [0.26, 4.84], [0.05, 5.02]], 16);
}

/** The great shell behind the Warden: open, as high as a house, with steps up to it. */
export function greatShell(b: TownBuilder): void {
  for (let i = 0; i < 3; i++) { court(b, 0.95 + i * 0.05); b.lathe(0, -0.6, [[4.6 - i * 0.55, -0.1 + i * 0.2], [4.6 - i * 0.55, 0.2 + i * 0.2], [0.001, 0.2 + i * 0.2]], 44, { from: -Math.PI / 2, to: Math.PI / 2 }); }
  court(b, 1.05); b.lathe(0, -0.4, [[1.7, 0.55], [1.15, 0.64], [1.0, 0.74], [1.5, 0.9], [0.001, 0.9]], 30);
  const ribs = 11, per = b.fine ? 8 : 3, rows = b.fine ? 26 : 9;
  // both halves share a hinge at the back; the upper one stands, the lower one lies
  for (const [tilt, size, k] of [[0.20, 5.2, 0], [1.36, 3.9, 1]] as const) {
    const P = (i: number, j: number, inside: number): THREE.Vector3 => {
      const u = i / (ribs * per), a = (u - 0.5) * 2.55, t = j / rows, fold = Math.abs(Math.sin(u * ribs * Math.PI)), out = size * t * (0.94 + 0.09 * fold), cup = (0.95 * Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.02)) - 0.55 * t ** 3 + (0.16 * t + 0.03) * fold) * size * 0.26 - inside * 0.09;
      const p = V(Math.sin(a) * out, Math.cos(a) * out, -cup);
      if (k) return V(p.x * 1.05, 0.74 + 0.72 * t ** 2.4 + 0.16 * t * fold + inside * 0.08, -1.7 + p.y * 1.02);
      return V(p.x, 0.62 + p.y * Math.cos(tilt) - p.z * Math.sin(tilt) * (k ? 1 : 0.4), -1.6 + p.y * Math.sin(tilt) + p.z * Math.cos(tilt) * (k ? -1 : 1));
    };
    const grid = (inside: number): THREE.Vector3[][] => Array.from({ length: ribs * per + 1 }, (_, i) => Array.from({ length: rows + 1 }, (_v, j) => P(i, j, inside)));
    const a = grid(0), c = grid(1);
    b.wear({ layer: PLAIN, tint: k ? [0.70, 0.62, 0.56] : [0.72, 0.58, 0.54], rough: 0.2, weather: 0 }).skin(k ? [...c].reverse() : c.slice().reverse(), 0.1, 0.1);
    b.wear({ layer: CLIFF, metres: 3, tint: [0.85, 0.74, 0.70], weather: 0 }).skin(a, 0.2, 0.2);
    // a rim of gold
    b.wear(GOLD);
    for (let i = 0; i < ribs * per; i++) b.pole(P(i, rows, 0.5), P(i + 1, rows, 0.5), 0.07, 0.07, 6, false);
  }
  pearlIn(b, 0, 1.55, 0.35, 0.78);
  for (const s of [-1, 1]) { b.moved(s * 5.2, 0, 0.6, 0, () => { court(b, 0.95); b.lathe(0, 0, [[0.42, 0], [0.36, 0.2], [0.22, 0.4], [0.20, 1.1], [0.34, 1.3], [0.42, 1.36]], 16); lantern(b, 0, 1.62, 0, 0); }); }
}

import * as THREE from 'three';
import { flag, CLOTH } from './castle';
import { lantern, saddleRoof, V, type TownBuilder } from './craft';
import { logs } from './houses';
import { BOARDS, CASTLE, CLIFF, FIELD, OAK, PLAIN } from './surfaces';

/**
 * Belongings that stand about the valley (computers only): what the simple model kit calls barrel,
 * crate or tent, and the posts, signs, fences and tables that used to be plain boxes. `k` is the
 * scale the simple piece was given, so that every thing keeps its size and its place.
 */

type Tone = [number, number, number];
const N = V(0, 0, 1), UP = V(0, 1, 0);
const IRON = { layer: PLAIN, tint: [0.075, 0.072, 0.070] as Tone, rough: 0.46, weather: 0.12 };
const oak = (b: TownBuilder, tone = 1, weather = 0.3): void => { const v = tone * (0.84 + b.rnd() * 0.3); b.wear({ layer: OAK, tint: [0.92 * v, 0.76 * v, 0.62 * v], weather }); };
const deal = (b: TownBuilder, tone = 1, weather = 0.25): void => { const v = tone * (0.80 + b.rnd() * 0.38); b.wear({ layer: BOARDS, metres: 1.6, tint: [1.42 * v, 1.18 * v, 0.95 * v], weather }); };
const spin = (b: TownBuilder, x: number, y: number, z: number, turn: number, fn: () => void): void => { b.moved(x, y, z, turn, fn); };

function barrel(b: TownBuilder, k: number): void {
  const h = 0.185 * k, r = 0.076 * k, belly = 0.092 * k, staves = b.fine ? 18 : 8, rows = b.fine ? 7 : 3;
  const rad = (t: number): number => r + (belly - r) * Math.sin(Math.PI * t);
  for (let i = 0; i < staves; i++) {
    const a = (i / staves) * 6.2832, c = ((i + 1) / staves) * 6.2832;
    oak(b, 1.02);
    for (let j = 0; j < rows; j++) {
      const t0 = j / rows, t1 = (j + 1) / rows, P = (q: number, t: number): THREE.Vector3 => V(Math.sin(q) * rad(t), h * t, Math.cos(q) * rad(t));
      b.quad(P(c, t0), P(c, t1), P(a, t1), P(a, t0), h * t0 + i * 0.7, i * 0.4); // the grain runs up the stave
    }
  }
  b.wear(IRON);
  for (const t of [0.05, 0.27, 0.73, 0.95]) { const y = h * t, q = rad(t) + 0.012; b.lathe(0, 0, [[q - 0.012, y - 0.034], [q, y - 0.032], [q, y + 0.032], [q - 0.012, y + 0.034]], 20); }
  for (let i = 0; i < 5; i++) { const x = -r * 0.78 + i * r * 0.39, o = Math.abs(x) + r * 0.17, d = Math.sqrt(r * r - o * o) * 0.97; deal(b, 0.8); b.box(x, h - 0.045, 0, r * 0.39, 0.03, d * 2); }
  oak(b); b.lathe(0, 0, [[r, h], [r - 0.045, h], [r - 0.045, h - 0.05]], 20);
}

function crate(b: TownBuilder, w: number, h: number, d: number): void {
  const e = Math.min(0.12, h * 0.13), slats = Math.max(3, Math.round(h / 0.24));
  for (const [turn, a, o] of [[0, w, d], [Math.PI / 2, d, w], [Math.PI, w, d], [-Math.PI / 2, d, w]] as const) spin(b, 0, 0, 0, turn, () => {
    for (let i = 0; i < slats; i++) { deal(b); b.box(0, ((i + 0.5) * h) / slats, o / 2 - 0.035, a - 0.03, h / slats - 0.018, 0.03, 'z'); }
    for (const s of [-1, 1]) { deal(b, 0.84); b.timber(V(s * (a / 2 - e / 2), 0, o / 2 - 0.005), V(s * (a / 2 - e / 2), h, o / 2 - 0.005), N, e, 0.035); }
    if (a > 1.2 && b.fine) { deal(b, 0.84); b.timber(V(-a / 2 + e, e * 0.5, o / 2 - 0.005), V(a / 2 - e, h - e * 0.5, o / 2 - 0.005), N, e * 0.9, 0.03); }
    if (!b.fine) return;
    b.wear(IRON);
    for (const s of [-1, 1]) for (let i = 0; i < slats; i++) b.box(s * (a / 2 - e / 2), ((i + 0.5) * h) / slats, o / 2 + 0.016, 0.018, 0.018, 0.012, 'z');
  });
  const lid = Math.max(3, Math.round(d / 0.26));
  for (let i = 0; i < lid; i++) { deal(b, 1.05, 0.4); b.box(0, h + 0.012, -d / 2 + ((i + 0.5) * d) / lid, w + 0.03, 0.034, d / lid - 0.016); }
  for (const s of [-1, 1]) { deal(b, 0.86, 0.4); b.box(s * (w / 2 - e), h + 0.045, 0, e, 0.03, d); }
}

function sack(b: TownBuilder, k: number): void {
  // two full sacks, one leaning on the other
  for (const [x, z, h, lean, turn] of [[0.02 * k, 0.03 * k, 0.108 * k, 0.05, 0.4], [-0.015 * k, -0.04 * k, 0.088 * k, -0.32, 1.9]] as const) b.within(new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z).multiply(new THREE.Matrix4().makeRotationX(lean)), () => {
    const v = 0.9 + b.rnd() * 0.2, R = h * 0.40;
    b.wear({ layer: PLAIN, tint: [0.36 * v, 0.265 * v, 0.155 * v], rough: 0.97, weather: 0.25 });
    const n = b.fine ? 20 : 8, prof: [number, number][] = [[0.55, 0], [0.92, 0.05], [1.02, 0.20], [0.98, 0.42], [0.86, 0.62], [0.60, 0.77], [0.24, 0.85], [0.20, 0.88], [0.34, 0.97], [0.30, 1.0], [0.05, 0.95]];
    const rows = Array.from({ length: n + 1 }, (_, i) => prof.map(([q, y]) => {
      const a = ((i % n) / n) * 6.2832, fold = 1 + 0.045 * Math.sin(a * 3 + y * 5) + (y > 0.7 ? 0.10 * Math.sin(a * 7) : 0.018 * Math.sin(a * 9 + y * 11));
      return V(Math.sin(a) * R * q * fold, h * y, Math.cos(a) * R * q * fold * 0.86);
    }));
    b.skin(rows, 0.1, 0.1);
    b.wear({ layer: PLAIN, tint: [0.20, 0.13, 0.07], rough: 0.95, weather: 0 }).lathe(0, 0, [[R * 0.20, h * 0.845], [R * 0.27, h * 0.86], [R * 0.27, h * 0.885], [R * 0.20, h * 0.90]], 10);
  });
}

function bucket(b: TownBuilder, k: number): void {
  const h = 0.082 * k, r0 = 0.046 * k, r1 = 0.060 * k, n = b.fine ? 14 : 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832, c = ((i + 1) / n) * 6.2832, P = (q: number, r: number, y: number): THREE.Vector3 => V(Math.sin(q) * r, y, Math.cos(q) * r);
    oak(b, 1.05);
    b.quad(P(c, r0, 0), P(c, r1, h), P(a, r1, h), P(a, r0, 0), i * 0.7, i * 0.3);
    b.quad(P(c, r0, 0), P(a, r0, 0), P(a, r1 - 0.04, h), P(c, r1 - 0.04, h), i * 0.3, 0, 0.6);
    b.quad(P(a, r1, h), P(c, r1, h), P(c, r1 - 0.04, h), P(a, r1 - 0.04, h), i * 0.3);
  }
  b.wear(IRON);
  for (const t of [0.2, 0.8]) { const q = r0 + (r1 - r0) * t; b.lathe(0, 0, [[q, h * t - 0.026], [q + 0.012, h * t - 0.024], [q + 0.014, h * t + 0.024], [q, h * t + 0.026]], 16); }
  for (let i = 0; i < 8; i++) { const a = -0.2 + (i / 8) * 1.9, c = -0.2 + ((i + 1) / 8) * 1.9, q = r1 * 1.02; b.pole(V(Math.cos(a) * q, h + Math.sin(a) * q * 0.4 + 0.05, Math.sin(a) * q * 0.9), V(Math.cos(c) * q, h + Math.sin(c) * q * 0.4 + 0.05, Math.sin(c) * q * 0.9), 0.012, 0.012, 5, false); }
  b.wear({ layer: PLAIN, tint: [0.05, 0.085, 0.095], rough: 0.05, weather: 0 }).lathe(0, 0, [[r1 - 0.05, h * 0.84], [0.001, h * 0.84]], 14);
}

function target(b: TownBuilder, k: number): void {
  const R = 0.105 * k, y = 0.185 * k, tilt = -0.14;
  // a trestle of three legs
  for (const s of [-1, 1]) { oak(b); b.timber(V(s * R * 0.95, 0, 0.06), V(s * R * 0.2, y + R * 1.12, -0.18), N, 0.11, 0.10); }
  oak(b); b.timber(V(0, 0, -0.95), V(0, y + R * 1.0, -0.22), V(0, 0, -1), 0.11, 0.10);
  oak(b); b.timber(V(-R * 0.86, y - R * 0.96, 0.05), V(R * 0.86, y - R * 0.96, 0.05), N, 0.10, 0.09);
  b.within(new THREE.Matrix4().makeRotationX(tilt).setPosition(0, y, 0.12), () => b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2), () => {
    // coiled straw, painted on its face
    b.wear({ layer: PLAIN, tint: [0.42, 0.30, 0.13], rough: 0.95, weather: 0.1 });
    b.lathe(0, 0, [[R * 0.98, -0.16], [R * 1.03, -0.10], [R * 1.03, 0.02], [R * 0.985, 0.06]], 32);
    b.lathe(0, 0, [[0.001, -0.16], [R * 0.98, -0.16]], 24);
    const rings: [number, Tone][] = [[1, [0.52, 0.47, 0.36]], [0.8, [0.07, 0.10, 0.17]], [0.6, [0.52, 0.47, 0.36]], [0.4, [0.36, 0.045, 0.035]], [0.2, [0.55, 0.36, 0.07]]];
    const coils = b.fine ? 4 : 1;
    rings.forEach(([q, tone]) => {
      for (let c = 0; c < coils; c++) {
        const o = R * (q - (0.2 * c) / coils) * 0.985, i = Math.max(0.001, R * (q - (0.2 * (c + 1)) / coils) * 0.985), v = 0.86 + b.rnd() * 0.24;
        b.wear({ layer: PLAIN, tint: [tone[0] * v, tone[1] * v, tone[2] * v], rough: 0.93, weather: 0.08 });
        b.lathe(0, 0, [[o, 0.058], [(o + i) / 2, 0.076], [i, 0.058]], 32);
      }
    });
  }));
  if (!b.fine) return;
  for (const [x, yy, r] of [[0.13, 0.10, 0.12], [-0.22, -0.05, -0.1], [0.04, -0.3, 0.05]] as const) {
    const at = V(x, y + yy, 0.22), tail = at.clone().add(V(r * 0.5, 0.05 - r * 0.2, 0.72));
    b.wear({ layer: PLAIN, tint: [0.30, 0.20, 0.10], rough: 0.8, weather: 0 }).pole(at, tail, 0.012, 0.012, 5);
    for (const f of [0, 2.1, 4.2]) { const o = V(Math.cos(f), Math.sin(f), 0); b.leaf(tail.clone().addScaledVector(o, 0.035).add(V(0, 0, -0.08)), V(-Math.sin(f), Math.cos(f), 0), 0.12, [0.5, 0.46, 0.40], Math.PI / 2); }
  }
}

function weaponRack(b: TownBuilder, k: number): void {
  const w = 0.17 * k, h = 0.2 * k;
  for (const s of [-1, 1]) { oak(b); b.timber(V(s * w / 2, 0, -0.1), V(s * w / 2, h, -0.1), N, 0.12, 0.11); oak(b); b.timber(V(s * w / 2, 0.05, -0.45), V(s * w / 2, 0.05, 0.38), UP, 0.13, 0.10); oak(b); b.timber(V(s * w / 2, 0.42, -0.1), V(s * w / 2, 0.08, 0.28), V(0, 0.7, 0.7), 0.09, 0.08); }
  for (const y of [h * 0.40, h * 0.86]) { oak(b, 0.95); b.timber(V(-w / 2 - 0.1, y, -0.02), V(w / 2 + 0.1, y, -0.02), N, 0.11, 0.09); }
  const steel = (): void => { b.wear({ layer: PLAIN, tint: [0.40, 0.41, 0.43], rough: 0.30, weather: 0.05 }); };
  for (let i = 0; i < 5; i++) {
    const x = -w * 0.38 + (i / 4) * w * 0.76, z = 0.10, foot = V(x, 0.05, z + 0.2), lean = V(x + (b.rnd() - 0.5) * 0.05, 1, z).sub(V(x, 0, z + 0.2)).normalize();
    const p = (t: number): THREE.Vector3 => foot.clone().addScaledVector(lean, t);
    if (i % 2 === 0) { // spears
      const L = h * 1.32;
      oak(b, 1.15, 0.05); b.pole(p(0), p(L), 0.021, 0.018, 7);
      steel(); b.pole(p(L - 0.02), p(L + 0.13), 0.04, 0.045, 4, false).pole(p(L + 0.13), p(L + 0.42), 0.045, 0.003, 4, false);
      b.wear({ layer: PLAIN, tint: CLOTH.red, rough: 0.9, weather: 0 }).pole(p(L - 0.12), p(L - 0.03), 0.03, 0.024, 6, false);
    } else { // swords, points down
      const L = h * 0.62;
      steel(); b.timber(p(0), p(L), V(0, 0.2, 1), 0.075, 0.018);
      b.wear({ layer: PLAIN, tint: [0.42, 0.29, 0.10], rough: 0.4, weather: 0.05 }).timber(p(L).add(V(-0.17, 0, 0)), p(L).add(V(0.17, 0, 0)), N, 0.045, 0.05);
      b.wear({ layer: PLAIN, tint: [0.11, 0.055, 0.03], rough: 0.8, weather: 0 }).pole(p(L), p(L + 0.25), 0.024, 0.021, 7);
      b.wear({ layer: PLAIN, tint: [0.42, 0.29, 0.10], rough: 0.4, weather: 0.05 }).pole(p(L + 0.24), p(L + 0.31), 0.042, 0.03, 8);
    }
  }
}

function tent(b: TownBuilder, k: number): void {
  // a bell tent: canvas on one pole, low walls, guy ropes
  const R = 0.235 * k, wall = 0.13 * k, top = 0.50 * k, sides = 12, nx = b.fine ? 4 : 1, ny = b.fine ? 7 : 2;
  const canvas = (i: number): Tone => { const s = Math.floor(i) % 2 ? 0.92 : 1.0; return [0.50 * s, 0.44 * s, 0.33 * s]; };
  oak(b); b.pole(V(0, 0, 0), V(0, top + 0.35, 0), 0.06, 0.045, 8);
  b.wear({ layer: PLAIN, tint: [0.55, 0.38, 0.10], rough: 0.4, weather: 0 }).lathe(0, 0, [[0.02, top + 0.33], [0.075, top + 0.40], [0.001, top + 0.50]], 8);
  const open = 0.36; // radians left open towards +z
  const span = 6.2832 - open * 2, cols = sides * nx;
  const slope = Array.from({ length: cols + 1 }, (_, i) => Array.from({ length: ny + 1 }, (_, j) => {
    const a = open + (span * i) / cols, t = j / ny, seam = Math.abs(Math.sin((i / nx) * Math.PI));
    const q = R * (1 - t) * (1 - 0.16 * Math.sin(Math.PI * t)) * (1 - 0.035 * seam * (1 - t)) + 0.05;
    return V(Math.sin(a) * q, wall + (top - wall) * t - 0.05 * seam * (1 - t), Math.cos(a) * q);
  }));
  b.cloth(slope, (i) => canvas(i / nx), 0.02, (_i, j) => Math.sin((j / ny) * Math.PI));
  const low = b.fine ? 3 : 1;
  const walls = Array.from({ length: cols + 1 }, (_, i) => Array.from({ length: low + 1 }, (_, j) => {
    const a = open + (span * i) / cols, seam = Math.abs(Math.sin((i / nx) * Math.PI)), q = R * (0.985 - 0.03 * seam) + (1 - j / low) * 0.05;
    return V(Math.sin(a) * q, (wall - 0.02) * (j / low), Math.cos(a) * q);
  }));
  b.cloth(walls, (i) => canvas(i / nx), 0.015, (_i, j) => (j === 0 ? 0 : 1));
  // the valance, with a coloured hem
  const hem = Array.from({ length: cols + 1 }, (_, i) => { const a = open + (span * i) / cols, q = R + 0.09, dip = 0.05 * Math.abs(Math.sin((i / nx) * Math.PI)); return [V(Math.sin(a) * (q + 0.02), wall - 0.20 + dip, Math.cos(a) * (q + 0.02)), V(Math.sin(a) * q, wall + 0.02, Math.cos(a) * q)]; });
  b.cloth(hem, () => [0.30, 0.055, 0.04], 0.03, (_i, j) => (j === 0 ? 1 : 0));
  // the flaps, tied back
  for (const s of [-1, 1]) {
    const flap = Array.from({ length: 3 }, (_, i) => Array.from({ length: 5 }, (_, j) => {
      const t = j / 4, a = s * open, edge = V(Math.sin(a) * R, 0, Math.cos(a) * R), o = i / 2;
      return V(edge.x * (1 - t) + s * o * 0.32 * (1 - t) * (0.6 + 0.8 * Math.abs(t - 0.35)), t * top * 0.72, edge.z * (1 - t * 0.70) + o * 0.20 * (1 - t));
    }));
    if (s < 0) flap.reverse();
    b.cloth(flap, () => [0.46, 0.40, 0.30], 0.02, () => 0.6);
  }
  // inside: a dark floor cloth and a bedroll
  b.wear({ layer: PLAIN, tint: [0.10, 0.075, 0.05], rough: 1, weather: 0 }).lathe(0, 0, [[R * 0.97, 0.03], [0.001, 0.035]], 14);
  if (!b.fine) return;
  b.wear({ layer: PLAIN, tint: [0.16, 0.06, 0.05], rough: 0.95, weather: 0 }).pole(V(-0.55, 0.17, -0.5), V(0.45, 0.17, -0.55), 0.15, 0.15, 12);
  for (let i = 0; i < 8; i++) {
    const a = open + 0.25 + (span - 0.5) * (i / 7), p = V(Math.sin(a) * (R + 0.09), wall, Math.cos(a) * (R + 0.09)), q = V(Math.sin(a) * (R + 0.85), 0.05, Math.cos(a) * (R + 0.85));
    b.wear({ layer: PLAIN, tint: [0.42, 0.34, 0.21], rough: 0.95, weather: 0 }).pole(p, q, 0.010, 0.010, 4, false);
    oak(b); b.pole(q.clone().add(V(-Math.sin(a) * 0.06, 0.14, -Math.cos(a) * 0.06)), q.clone().add(V(Math.sin(a) * 0.04, -0.12, Math.cos(a) * 0.04)), 0.026, 0.018, 5);
  }
}

function well(b: TownBuilder, k: number): void {
  const r = 0.215 * k, h = 0.155 * k;
  b.wear({ layer: FIELD, metres: 1.9, tint: [0.98, 0.96, 0.92], weather: 0.5 });
  b.lathe(0, 0, [[r + 0.09, -0.3], [r + 0.05, 0.12], [r, h]], 24).lathe(0, 0, [[r - 0.30, h], [r - 0.30, -0.3]].reverse() as [number, number][], 20, { inside: true });
  // coping stones
  const n = 13;
  for (let i = 0; i < n; i++) {
    const v = 0.86 + b.rnd() * 0.24;
    b.wear({ layer: CLIFF, metres: 2.4, tint: [0.98 * v, 0.95 * v, 0.90 * v], weather: 0.6 });
    const a = ((i + 0.5) / n) * 6.2832;
    b.moved(0, 0, 0, a, () => { b.box(0, h + 0.055 + b.rnd() * 0.012, r - 0.13, (6.2832 * (r - 0.02)) / n - 0.02, 0.13, 0.43); });
  }
  b.wear({ layer: PLAIN, tint: [0.010, 0.016, 0.018], rough: 0.04, weather: 0 }).lathe(0, 0, [[r - 0.30, 0.10], [0.001, 0.10]], 18);
  // posts, a windlass and a little roof
  const eave = 0.60 * k, ridge = 0.80 * k, half = 0.29 * k, len = 0.31 * k;
  for (const s of [-1, 1]) {
    oak(b); b.timber(V(0, h * 0.4, s * r), V(0, eave + 0.45, s * r), V(0, 0, s), 0.17, 0.16);
    oak(b); b.timber(V(-half * 0.92, eave + 0.02, s * r), V(half * 0.92, eave + 0.02, s * r), V(0, 0, s), 0.13, 0.12);
    for (const e of [-1, 1]) { oak(b); b.timber(V(0, eave - 0.62, s * r), V(e * half * 0.62, eave, s * r), V(0, 0, s), 0.10, 0.09, e * 0.04); }
  }
  oak(b, 1.05); b.pole(V(0, h + 0.62, -r - 0.05), V(0, h + 0.62, r + 0.05), 0.095, 0.095, 12);
  b.wear({ layer: PLAIN, tint: [0.40, 0.31, 0.18], rough: 0.95, weather: 0 });
  for (let i = 0; i < (b.fine ? 9 : 2); i++) b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, h + 0.62, 0), () => { b.lathe(0, 0, [[0.09, -0.2 + i * 0.045], [0.122, -0.178 + i * 0.045], [0.09, -0.156 + i * 0.045]], 12); });
  b.pole(V(0.11, h + 0.62, 0), V(0.11, h + 0.20, 0), 0.014, 0.014, 5, false);
  b.wear(IRON).pole(V(0, h + 0.62, r + 0.05), V(0, h + 0.62, r + 0.24), 0.022, 0.022, 6).pole(V(0, h + 0.62, r + 0.23), V(0.26, h + 0.44, r + 0.23), 0.022, 0.022, 6).pole(V(0.26, h + 0.44, r + 0.21), V(0.26, h + 0.44, r + 0.44), 0.026, 0.026, 6);
  b.moved(0.11, h - 0.12, 0, 0.6, () => bucket(b, 3.6));
  saddleRoof(b, { half: half + 0.10, z0: -len - 0.25, z1: len + 0.25, eave, ridge, kind: 'slate', tint: [0.62, 0.70, 0.80], weather: 0.65, sag: 0.05, kick: 0.08, barge: [0.72, 0.60, 0.50] });
}

function cutStones(b: TownBuilder): void {
  for (const [x, y, z, w, h, d, t] of [[-0.75, 0.3, -0.35, 1.05, 0.6, 0.8, 0.1], [0.45, 0.28, -0.42, 1.0, 0.56, 0.78, -0.12], [-0.1, 0.26, 0.5, 1.15, 0.52, 0.7, 0.2], [-0.3, 0.84, -0.25, 1.0, 0.5, 0.75, 0.35], [0.95, 0.2, 0.45, 0.62, 0.4, 0.55, 0.8]] as const) b.moved(x, y, z, t, () => {
    const v = 0.84 + b.rnd() * 0.28;
    b.wear({ layer: CLIFF, metres: 3.2, tint: [v, 0.97 * v, 0.92 * v], weather: 0.5 }).box(0, 0, 0, w, h, d);
  });
}

function stumps(b: TownBuilder, k: number): void {
  for (const [x, z, r, h] of [[-0.55, -0.42, 0.36, 0.62], [0.42, -0.55, 0.30, 0.45], [0.02, 0.05, 0.42, 0.50], [0.60, 0.40, 0.33, 0.70], [-0.48, 0.52, 0.28, 0.40]]) {
    const X = x * k, Z = z * k;
    b.wear({ layer: OAK, metres: 0.9, tint: [0.60, 0.47, 0.37], weather: 0.65 });
    const n = b.fine ? 18 : 8;
    const rows = Array.from({ length: n + 1 }, (_, i) => [[1.75, -0.12], [1.32, 0.08], [1.08, 0.24], [1.0, h]].map(([q, y]) => { const a = ((i % n) / n) * 6.2832, f = 1 + (0.13 * Math.sin(a * 5 + X) + 0.05 * Math.sin(a * 9)) * Math.max(0, q - 0.9) * 1.6; return V(X + Math.sin(a) * r * q * f, y, Z + Math.cos(a) * r * q * f); }));
    b.skin(rows, 0.12, 0.3);
    for (const [f0, f1, tone] of [[1.0, 0.9, [0.15, 0.10, 0.065]], [0.9, 0.62, [0.50, 0.36, 0.21]], [0.62, 0.34, [0.45, 0.31, 0.17]], [0.34, 0.001, [0.37, 0.24, 0.12]]] as [number, number, Tone][]) b.wear({ layer: PLAIN, tint: tone, rough: 0.95, weather: 0.35 }).lathe(X, Z, [[r * f0 * (f0 === 1 ? 1.03 : 1), h], [r * f1, h + 0.004]], n);
  }
}

const pennant = (colour: keyof typeof CLOTH) => (b: TownBuilder, k: number): void => {
  b.wear({ layer: CLIFF, metres: 2.6, tint: [0.92, 0.90, 0.85], weather: 0.5 }).lathe(0, 0, [[0.30, -0.1], [0.28, 0.16], [0.20, 0.24], [0.06, 0.25]], 10, { smooth: false });
  b.moved(0, 0, 0, Math.PI / 2, () => flag(b, 0, 0.1, 0, 0.315 * k, CLOTH[colour], 0.19 * k, 0.105 * k));
};

/** By the names of the model kit. */
export const PROPS: Record<string, (b: TownBuilder, k: number) => void> = {
  barrel, sack, tent, target,
  bucket_water: bucket,
  weaponrack: weaponRack,
  well_blue: well,
  crate_A_big: (b, k) => crate(b, 0.19 * k, 0.185 * k, 0.19 * k),
  crate_B_big: (b, k) => crate(b, 0.19 * k, 0.185 * k, 0.19 * k),
  crate_A_small: (b, k) => crate(b, 0.13 * k, 0.12 * k, 0.13 * k),
  crate_B_small: (b, k) => crate(b, 0.13 * k, 0.12 * k, 0.13 * k),
  crate_long_A: (b, k) => crate(b, 0.36 * k, 0.13 * k, 0.18 * k),
  resource_lumber: (b, k) => b.moved(0, 0, 0, Math.PI / 2, () => logs(b, 0, 0, 0, 4, 0.62 * k, 0.034 * k)),
  resource_stone: cutStones,
  trees_A_cut: (b, k) => stumps(b, k * 0.8),
  flag_red: pennant('red'), flag_blue: pennant('blue'), flag_green: pennant('green'), flag_yellow: pennant('yellow'),
};

// ------------------------------------------------------------------------------------------------
// Things that never came from the model kit
// ------------------------------------------------------------------------------------------------

/** A stone lantern beside steps and squares. */
export function stoneLantern(b: TownBuilder): void {
  const cut = (k = 1): void => { b.wear({ layer: CLIFF, metres: 2.4, tint: [0.98 * k, 0.95 * k, 0.88 * k], weather: 0.55 }); };
  cut(0.92); b.box(0, 0.09, 0, 0.74, 0.22, 0.74);
  cut(); b.box(0, 0.25, 0, 0.56, 0.12, 0.56);
  b.lathe(0, 0, [[0.27, 0.31], [0.21, 0.40], [0.185, 0.98], [0.24, 1.06]], 8, { smooth: false });
  cut(0.95); b.box(0, 1.11, 0, 0.56, 0.10, 0.56);
  b.wear(IRON);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(x * 0.19, 1.36, z * 0.19, 0.035, 0.40, 0.035);
  if (b.fine) for (const [x, z, w, d] of [[0, 0.19, 0.38, 0.02], [0, -0.19, 0.38, 0.02], [0.19, 0, 0.02, 0.38], [-0.19, 0, 0.02, 0.38]]) b.box(x, 1.36, z, w, 0.02, d).box(x, 1.36, z, d > w ? 0.02 : 0.02, 0.38, 0.02);
  b.wear({ layer: -3, tint: [1.0, 0.56, 0.20], weather: 0 }).box(0, 1.35, 0, 0.27, 0.34, 0.27);
  cut(1.02); b.lathe(0, 0, [[0.36, 1.56], [0.44, 1.60], [0.27, 1.74], [0.12, 1.84], [0.05, 1.88]], 4, { smooth: false, from: Math.PI / 4, to: Math.PI / 4 + 6.2832 });
  b.lathe(0, 0, [[0.44, 1.60], [0.36, 1.56], [0.001, 1.56]].reverse() as [number, number][], 4, { smooth: false, from: Math.PI / 4, to: Math.PI / 4 + 6.2832 });
  b.lathe(0, 0, [[0.05, 1.86], [0.075, 1.92], [0.001, 1.99]], 8);
}

/** A street lamp: an oak post with an iron bracket and a hanging lantern. `turn` is up to the caller. */
export function lampPost(b: TownBuilder): void {
  b.wear({ layer: CLIFF, metres: 2.4, tint: [0.92, 0.89, 0.83], weather: 0.55 }).box(0, 0.05, 0, 0.42, 0.3, 0.42);
  oak(b, 1, 0.35); b.timber(V(0, 0.1, 0), V(0, 2.98, 0), N, 0.15, 0.15);
  b.wear(IRON).lathe(0, 0, [[0.12, 0.20], [0.12, 0.34]], 4, { smooth: false, from: Math.PI / 4, to: Math.PI / 4 + 6.2832 });
  b.lathe(0, 0, [[0.13, 2.97], [0.12, 3.02], [0.03, 3.13], [0.001, 3.22]], 4, { smooth: false, from: Math.PI / 4, to: Math.PI / 4 + 6.2832 });
  lantern(b, 0, 2.52, 0.46, 0.40);
  if (b.fine) for (let i = 0; i < 6; i++) { const a = (i / 6) * 1.57, c = ((i + 1) / 6) * 1.57; b.wear(IRON).pole(V(0, 2.42 + Math.sin(a) * 0.42, 0.08 + (1 - Math.cos(a)) * 0.34), V(0, 2.42 + Math.sin(c) * 0.42, 0.08 + (1 - Math.cos(c)) * 0.34), 0.013, 0.013, 5, false); }
}

/** A guidepost along the trail with a small lantern on its arm; `side` is where the arm points along x. */
export function trailPost(b: TownBuilder, side: number): void {
  oak(b, 0.95, 0.5); b.pole(V(0, -0.1, 0), V(0.02, 1.62, 0.01), 0.085, 0.07, 9);
  oak(b); b.timber(V(-side * 0.06, 1.46, 0), V(side * 0.42, 1.50, 0), UP, 0.07, 0.07);
  oak(b); b.timber(V(side * 0.02, 1.16, 0), V(side * 0.28, 1.46, 0), N, 0.05, 0.05);
  lantern(b, side * 0.34, 1.22, 0, 0);
  b.wear(IRON).box(side * 0.34, 1.46, 0, 0.012, 0.10, 0.012);
}

/** A sign to read: planks on an oak post, a small roof, and lines of lettering burnt into the wood. */
export function signpost(b: TownBuilder): void {
  oak(b, 0.95, 0.45); b.timber(V(0, -0.1, -0.05), V(0, 1.98, -0.05), N, 0.15, 0.13);
  b.wear({ layer: FIELD, metres: 1.6, tint: [0.9, 0.88, 0.85], weather: 0.6 }).lathe(0, -0.05, [[0.32, -0.05], [0.27, 0.08], [0.11, 0.13]], 9);
  const w = 1.42;
  for (let i = 0; i < 4; i++) { deal(b, 1.05, 0.12); b.box((b.rnd() - 0.5) * 0.03, 1.04 + i * 0.185, 0.05, w + (b.rnd() - 0.5) * 0.05, 0.178, 0.045); }
  for (const s of [-1, 1]) { oak(b); b.timber(V(s * w * 0.40, 0.90, 0.09), V(s * w * 0.40, 1.74, 0.09), N, 0.07, 0.03); }
  // lettering: words of uneven length
  b.wear({ layer: PLAIN, tint: [0.055, 0.034, 0.02], rough: 0.95, weather: 0 });
  for (let i = 0; i < 4; i++) {
    let x = -w * 0.33 + (i === 0 ? 0.12 : 0);
    const end = w * 0.33 - (i === 0 ? 0.12 : i === 3 ? 0.35 : b.rnd() * 0.16), h = i === 0 ? 0.095 : 0.062;
    while (x < end) {
      const word = Math.min(end - x, 0.07 + b.rnd() * 0.16);
      if (word > 0.03) for (let q = 0; q < (b.fine ? word / 0.030 : 1); q++) b.box(b.fine ? x + q * 0.030 : x + word / 2, 1.60 - i * 0.185, 0.074, b.fine ? 0.011 + b.rnd() * 0.013 : word, h * (0.7 + b.rnd() * 0.5), 0.004, 'z');
      x += word + 0.05;
    }
  }
  // a cap of shingles keeps the rain off
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { deal(b, 0.75, 0.55); b.within(new THREE.Matrix4().makeRotationX(s * 0.62).setPosition(-0.75 + i * 0.25, 1.93, -0.0 + s * 0.145), () => { b.box(0, 0, 0, 0.243, 0.028, 0.36); }); }
}

/** A cleft-oak fence from x0 to x1: posts let into the ground, three rails, none quite straight. */
export function railFence(b: TownBuilder, x0: number, x1: number): void {
  const n = Math.max(1, Math.round((x1 - x0) / 2.1)), step = (x1 - x0) / n;
  const tops = Array.from({ length: n + 1 }, () => [(b.rnd() - 0.5) * 0.06, 1.06 + b.rnd() * 0.12, (b.rnd() - 0.5) * 0.07]);
  for (let i = 0; i <= n; i++) {
    const x = x0 + i * step, [lx, h, lz] = tops[i];
    b.wear({ layer: OAK, tint: [0.98, 0.90, 0.80], weather: 0.5 }); b.shade(0.8 + b.rnd() * 0.3);
    b.timber(V(x, -0.2, 0), V(x + lx, h, lz), N, 0.15 + b.rnd() * 0.03, 0.12);
    if (i === n) break;
    for (const y of [0.30, 0.60, 0.90]) {
      const v = 0.78 + b.rnd() * 0.36;
      b.wear({ layer: OAK, tint: [1.0 * v, 0.92 * v, 0.82 * v], weather: 0.5 });
      const [l2, , z2] = tops[i + 1], a = V(x + lx * y - 0.07, y + (b.rnd() - 0.5) * 0.07, lz * y + 0.02), c = V(x + step + l2 * y + 0.07, y + (b.rnd() - 0.5) * 0.07, z2 * y - 0.02);
      const mid = a.clone().lerp(c, 0.5).add(V(0, -0.02 - b.rnd() * 0.03, (b.rnd() - 0.5) * 0.05)), d = 0.085 + b.rnd() * 0.025;
      b.timber(a, mid, N, d, 0.055).timber(mid, c, N, d, 0.055);
    }
  }
}

/** A deck of planks laid along x, its top at y. */
export function deck(b: TownBuilder, w: number, d: number, y: number): void {
  const n = b.fine ? Math.round(d / 0.24) : 3;
  for (let i = 0; i < n; i++) {
    const z = -d / 2 + ((i + 0.5) * d) / n, parts = b.fine ? 2 + (i % 2) : 1;
    let x = -w / 2;
    for (let p = 0; p < parts; p++) { const e = p === parts - 1 ? w / 2 : -w / 2 + (w * (p + 1)) / parts + (b.rnd() - 0.5) * 0.6; deal(b, 0.92, 0.35); b.box((x + e) / 2, y - 0.03, z, e - x - 0.008, 0.06, d / n - 0.010); x = e; }
  }
  for (const s of [-1, 1]) { oak(b, 0.9); b.timber(V(-w / 2, y - 0.11, (s * d) / 2 - s * 0.04), V(w / 2, y - 0.11, (s * d) / 2 - s * 0.04), V(0, 0, s), 0.13, 0.09); oak(b, 0.9); b.timber(V((s * w) / 2 - s * 0.04, y - 0.11, -d / 2), V((s * w) / 2 - s * 0.04, y - 0.11, d / 2), V(s, 0, 0), 0.13, 0.09); }
}

/** A long trestle table of oak, w by d, its top at y = h. */
export function table(b: TownBuilder, w: number, d: number, h: number): void {
  const n = b.fine ? 5 : 1;
  for (let i = 0; i < n; i++) { const v = 0.9 + b.rnd() * 0.24; b.wear({ layer: OAK, tint: [1.18 * v, 0.96 * v, 0.76 * v], weather: 0.04, rough: 0.6 }); b.timber(V(-w / 2, h - 0.045, -d / 2 + ((i + 0.5) * d) / n), V(w / 2, h - 0.045, -d / 2 + ((i + 0.5) * d) / n), UP, d / n - 0.006, 0.09); }
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.42);
    for (const e of [-1, 1]) { oak(b); b.timber(V(x, 0, e * d * 0.40), V(x, h - 0.09, e * d * 0.26), V(s, 0, 0), 0.14, 0.12); }
    oak(b); b.timber(V(x, h - 0.16, -d * 0.42), V(x, h - 0.16, d * 0.42), V(s, 0, 0), 0.13, 0.12);
    oak(b); b.timber(V(x, 0.20, -d * 0.38), V(x, 0.20, d * 0.38), V(s, 0, 0), 0.11, 0.10);
  }
  oak(b); b.timber(V(-w / 2 + 0.3, 0.27, 0), V(w / 2 - 0.3, 0.27, 0), UP, 0.12, 0.10);
}

/** The healer's sign: a round board in an iron ring, hung from the arm of a post. The painted face is the caller's. */
export function healerSign(b: TownBuilder, h: number, r: number): void {
  oak(b, 1, 0.35); b.timber(V(-r - 0.34, -0.1, 0), V(-r - 0.34, h + r + 0.42, 0), N, 0.16, 0.15);
  oak(b); b.timber(V(-r - 0.50, h + r + 0.24, 0), V(r * 0.8, h + r + 0.24, 0), N, 0.13, 0.12);
  oak(b); b.timber(V(-r - 0.34, h + r - 0.36, 0), V(-r * 0.4, h + r + 0.2, 0), N, 0.09, 0.08, 0.05);
  b.wear(IRON);
  for (const s of [-1, 1]) b.box(s * r * 0.45, h + r + 0.04, 0, 0.016, 0.32, 0.016);
  b.within(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, h, 0), () => {
    b.wear({ layer: BOARDS, tint: [1.2, 1.0, 0.8], weather: 0.1 }).lathe(0, 0, [[0.001, -0.05], [r, -0.05], [r, 0.05]], 28).lathe(0, 0, [[r, 0.05], [0.001, 0.05]], 28);
    b.wear(IRON).lathe(0, 0, [[r - 0.03, -0.075], [r + 0.035, -0.06], [r + 0.035, 0.06], [r - 0.03, 0.078]], 32);
  });
}

/** A fire bowl of iron on a stone foot; its rim is at y = 1.38. */
export function brazier(b: TownBuilder): void {
  const cut = (k: number): void => { b.wear({ layer: CLIFF, metres: 2.6, tint: [0.96 * k, 0.93 * k, 0.86 * k], weather: 0.45 }); };
  cut(0.9); b.lathe(0, 0, [[0.62, -0.05], [0.60, 0.16], [0.40, 0.23]], 8, { smooth: false });
  b.wear({ layer: CASTLE, metres: 2.6, tint: [1, 0.98, 0.94], weather: 0.4 }).lathe(0, 0, [[0.44, 0.20], [0.36, 0.78]], 8, { smooth: false });
  cut(1); b.lathe(0, 0, [[0.36, 0.76], [0.50, 0.84], [0.50, 0.94], [0.30, 0.95]], 8, { smooth: false });
  b.wear(IRON).lathe(0, 0, [[0.24, 0.94], [0.50, 1.08], [0.66, 1.34], [0.68, 1.38]], 16).lathe(0, 0, [[0.60, 1.38], [0.45, 1.16], [0.02, 1.10]].reverse() as [number, number][], 16, { inside: true }).lathe(0, 0, [[0.68, 1.38], [0.60, 1.38]], 16);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832; b.wear(IRON).timber(V(Math.sin(a) * 0.52, 1.08, Math.cos(a) * 0.52), V(Math.sin(a) * 0.71, 1.44, Math.cos(a) * 0.71), V(Math.sin(a), 0, Math.cos(a)), 0.05, 0.03); }
  // charred logs and embers
  for (let i = 0; i < 7; i++) { const a = b.rnd() * 6.28, q = b.rnd() * 0.2; b.wear({ layer: PLAIN, tint: [0.03, 0.022, 0.018], rough: 1, weather: 0 }).pole(V(Math.sin(a) * 0.42, 1.24, Math.cos(a) * 0.42), V(-Math.sin(a) * q, 1.42 + b.rnd() * 0.12, -Math.cos(a) * q), 0.065, 0.045, 7); }
  b.wear({ layer: -4, tint: [1.0, 0.30, 0.05], weather: 0 }).lathe(0, 0, [[0.50, 1.24], [0.25, 1.33], [0.001, 1.35]], 12);
}

/** A pillar of the tide hall: a fluted shaft on a square foot, with a ring of bronze that holds the light. */
export function tidePillar(b: TownBuilder): void {
  const cut = (k: number): void => { b.wear({ layer: CLIFF, metres: 3, tint: [1.20 * k, 1.22 * k, 1.20 * k], weather: 0.3 }); };
  cut(0.9); b.box(0, 0.10, 0, 1.02, 0.28, 1.02);
  cut(1); b.lathe(0, 0, [[0.46, 0.24], [0.48, 0.32], [0.38, 0.42]], 20);
  const n = b.fine ? 20 : 10, rows = Array.from({ length: n * 2 + 1 }, (_, i) => [[1, 0.40], [0.985, 1.0], [0.92, 1.7], [0.84, 2.30]].map(([q, y]) => { const a = ((i % (n * 2)) / (n * 2)) * 6.2832, r = 0.365 * q * (i % 2 ? 0.925 : 1); return V(Math.sin(a) * r, y, Math.cos(a) * r); }));
  b.skin(rows, 0.06, 0.6);
  cut(1); b.lathe(0, 0, [[0.31, 2.28], [0.42, 2.40], [0.42, 2.48]], 20); b.box(0, 2.53, 0, 0.88, 0.12, 0.88);
  b.wear({ layer: PLAIN, tint: [0.34, 0.22, 0.09], rough: 0.36, weather: 0.12 }).lathe(0, 0, [[0.30, 2.58], [0.34, 2.62], [0.30, 2.67], [0.22, 2.64]], 18);
}

/** A stand of basalt: six-sided columns that broke off at different heights; `h` is the tallest. */
export function basalt(b: TownBuilder, h: number): void {
  const R = 0.36;
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1], [2, -1], [-2, 1], [1, 1], [-1, 2], [-2, 0], [2, 0], [0, -2], [1, -2], [0, 2], [-1, -1]]) {
    const x = (i + j * 0.5) * R * 1.72, z = j * R * 1.49, d = Math.hypot(x, z);
    const top = Math.max(0.4, h * (1 - d * 0.42) * (0.74 + b.rnd() * 0.40)), v = 0.76 + b.rnd() * 0.42;
    b.wear({ layer: CLIFF, metres: 3.6, tint: [0.50 * v, 0.43 * v, 0.375 * v], weather: 0.40 });
    // cross joints here and there; the drums are never quite in line
    let y = -0.3;
    while (y < top) {
      const e = Math.min(top, y + 1.3 + b.rnd() * 2.2), r = R * (0.97 + b.rnd() * 0.05), ox = x + (b.rnd() - 0.5) * 0.035, oz = z + (b.rnd() - 0.5) * 0.035;
      b.lathe(ox, oz, [[r * 0.975, y], [r, y + 0.03], [r, e - 0.03], [r * 0.96, e]], 6, { smooth: false });
      if (e === top) b.within(new THREE.Matrix4().makeRotationZ((b.rnd() - 0.5) * 0.42).setPosition(ox, e, oz), () => { b.lathe(0, 0, [[r * 0.99, -0.08], [0.001, 0.02]], 6, { smooth: false }); });
      y = e;
    }
  }
}

/** The fountain of the market square, as wide and as high as its simple forerunner. The water is the caller's. */
export function fountain(b: TownBuilder): void {
  const cut = (k = 1, weather = 0.42): void => { b.wear({ layer: CLIFF, metres: 3, tint: [1.02 * k, 0.98 * k, 0.90 * k], weather }); };
  const n = 12;
  // a step, a wall of dressed stones, a rim worn round by elbows
  for (let i = 0; i < n; i++) b.moved(0, 0, 0, ((i + 0.5) / n) * 6.2832, () => {
    cut(0.80 + b.rnd() * 0.18, 0.5); b.box(0, 0.05, 1.52, 0.898, 0.14, 0.34);
    cut(0.88 + b.rnd() * 0.2, 0.45); b.box(0, 0.30, 1.36, 0.776, 0.38, 0.20);
  });
  cut(1, 0.5); b.lathe(0, 0, [[1.45, 0.48], [1.53, 0.52], [1.54, 0.58], [1.49, 0.63], [1.30, 0.63], [1.25, 0.58]], 40);
  cut(0.6, 0.2); b.lathe(0, 0, [[1.25, 0.20], [1.25, 0.60]], 32, { inside: true });
  // a turned baluster carries the bowl
  cut(1, 0.45); b.box(0, 0.42, 0, 0.72, 0.42, 0.72);
  b.lathe(0, 0, [[0.33, 0.62], [0.35, 0.68], [0.24, 0.76], [0.18, 0.84], [0.24, 0.98], [0.26, 1.06], [0.17, 1.17], [0.20, 1.22]], 22);
  b.lathe(0, 0, [[0.20, 1.21], [0.44, 1.26], [0.66, 1.35], [0.76, 1.46], [0.79, 1.49], [0.77, 1.52], [0.70, 1.51], [0.66, 1.44]], 34);
  // the crown: a bud of stone with leaves
  b.lathe(0, 0, [[0.17, 1.42], [0.13, 1.50], [0.085, 1.58], [0.08, 1.62], [0.125, 1.65], [0.13, 1.67], [0.10, 1.69], [0.135, 1.74], [0.14, 1.79], [0.11, 1.85], [0.055, 1.90], [0.03, 1.93], [0.001, 1.96]], 20);
  if (!b.fine) return;
  // flowers planted round the foot
  const petals: Tone[] = [[0.62, 0.10, 0.17], [0.66, 0.42, 0.05], [0.50, 0.46, 0.42], [0.36, 0.16, 0.50], [0.66, 0.22, 0.04]];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * 6.2832 + b.rnd() * 0.1, q = 1.76 + b.rnd() * 0.13, p = V(Math.sin(a) * q, 0, Math.cos(a) * q), tone = petals[Math.floor(b.rnd() * 5)];
    for (let k = 0; k < 9; k++) { const c = b.rnd() * 6.28, g = 0.7 + b.rnd() * 0.6; b.leaf(p.clone().add(V(Math.cos(c) * 0.09, 0.05 + b.rnd() * 0.10, Math.sin(c) * 0.09)), V(Math.cos(c), 0.9, Math.sin(c)).normalize(), 0.10 + b.rnd() * 0.05, [0.055 * g, 0.105 * g, 0.026 * g]); }
    for (let f = 0; f < 3; f++) {
      const c = b.rnd() * 6.28, at = p.clone().add(V(Math.cos(c) * 0.07, 0.17 + b.rnd() * 0.10, Math.sin(c) * 0.07)), v = 0.8 + b.rnd() * 0.35;
      for (let k = 0; k < 5; k++) { const e = (k / 5) * 6.28; b.leaf(at.clone().add(V(Math.cos(e) * 0.026, 0, Math.sin(e) * 0.026)), V(Math.cos(e) * 0.35, 1, Math.sin(e) * 0.35).normalize(), 0.052, [tone[0] * v, tone[1] * v, tone[2] * v], e); }
    }
  }
}

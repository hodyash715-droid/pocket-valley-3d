import * as THREE from 'three';
import { BOARDS, CASTLE, CLIFF, EMBER, FIELD, OAK, PLAIN, PLASTER } from './surfaces';
import { chimney, doorOn, gable, ivy, lantern, saddleRoof, spire, tiledSlope, timberWall, V, windowOn, type Opening, type RoofKind, type TownBuilder } from './craft';

/**
 * The houses of the valley (computers only). Each function builds one house round its own origin with
 * its front to +z, inside the outline of the simple model it replaces, so that nobody's way changes.
 */

type Tone = [number, number, number];
/** Paint for shutters and doors (linear colour). */
const RED: Tone = [0.24, 0.045, 0.035], BLUE: Tone = [0.055, 0.10, 0.17], GREEN: Tone = [0.055, 0.12, 0.06], OCHRE: Tone = [0.27, 0.15, 0.04], BROWN: Tone = [0.12, 0.07, 0.042];
const ROOF = {
  red: { kind: 'clay' as RoofKind, tint: [1.0, 0.92, 0.88] as Tone },
  blue: { kind: 'slate' as RoofKind, tint: [0.42, 0.55, 0.76] as Tone },
  green: { kind: 'slate' as RoofKind, tint: [0.40, 0.60, 0.42] as Tone },
  yellow: { kind: 'clay' as RoofKind, tint: [1.15, 1.75, 1.6] as Tone },
  brown: { kind: 'slate' as RoofKind, tint: [0.72, 0.60, 0.48] as Tone },
};
const STONE: Tone = [0.95, 0.93, 0.90];

export interface HouseSpec {
  /** Half width of the walls; front and back of the walls; height of the stone foot. */
  half: number; front: number; back: number; foot: number;
  /** Height of each storey; how far each upper storey stands out over the one below, at the front. */
  storeys: number[]; jetty: number;
  ridge: number; over: number;
  roof: { kind: RoofKind; tint: Tone };
  trim: Tone; door: Tone; wash?: Tone;
  frontHoles: Opening[][]; sideHoles: Opening[][];
  attic?: Opening;
  chimney?: { x: number; z: number; w?: number };
  ivy?: 'left' | 'right';
  lamp?: number;
  boards?: boolean;
}

/** Puts `fn` on a wall: 0 front (+z), 1 right (+x), 2 back, 3 left. On it x runs to the right, z outwards. */
export function onWall(b: TownBuilder, side: number, out: number, fn: () => void): void {
  const turn = (side * Math.PI) / 2;
  b.within(new THREE.Matrix4().makeRotationY(turn).multiply(new THREE.Matrix4().makeTranslation(0, 0, out)), fn);
}

export function house(b: TownBuilder, h: HouseSpec): void {
  const cz = (h.front + h.back) / 2, deep = (h.front - h.back) / 2;
  b.moved(0, 0, cz, 0, () => {
    // field stone up to the sill, with a ledge of flat slabs
    b.wear({ layer: FIELD, tint: STONE, weather: 0.45 });
    b.masonry(-h.half - 0.05, h.half + 0.05, -0.8, h.foot, -deep - 0.05, deep + 0.05, 0.06, false);
    b.wear({ layer: CLIFF, metres: 2.6, tint: [0.92, 0.9, 0.86], weather: 0.45 });
    const door = h.frontHoles[0].find((o) => o.kind === 'door');
    const slab = (x0: number, x1: number, z0: number, z1: number): void => {
      const long = Math.max(x1 - x0, z1 - z0), n = b.fine ? Math.max(1, Math.round(long / 0.8)) : 1;
      for (let i = 0; i < n; i++) {
        const k = 0.86 + b.rnd() * 0.24;
        b.shade(k);
        if (x1 - x0 > z1 - z0) b.box(x0 + ((x1 - x0) * (i + 0.5)) / n, h.foot + 0.02, (z0 + z1) / 2, (x1 - x0) / n - 0.012, 0.085, z1 - z0, 'y');
        else b.box((x0 + x1) / 2, h.foot + 0.02, z0 + ((z1 - z0) * (i + 0.5)) / n, x1 - x0, 0.085, (z1 - z0) / n - 0.012, 'y');
        b.shade(1 / k);
      }
    };
    const e = 0.14;
    if (door) { slab(-h.half - e, door.x - door.w / 2 - 0.2, deep - 0.1, deep + e); slab(door.x + door.w / 2 + 0.2, h.half + e, deep - 0.1, deep + e); } else slab(-h.half - e, h.half + e, deep - 0.1, deep + e);
    slab(-h.half - e, h.half + e, -deep - e, -deep + 0.1);
    slab(-h.half - e, -h.half + 0.1, -deep, deep); slab(h.half - 0.1, h.half + e, -deep, deep);

    let y = h.foot + 0.05;
    const paint = { trim: h.trim, door: h.door, wash: h.wash };
    h.storeys.forEach((tall, i) => {
      const y1 = y + tall, f = deep + h.jetty * i;
      const shift = (list: Opening[]): Opening[] => list.map((o) => ({ ...o, y: o.kind === 'door' ? Math.min(y, o.y) : y + o.y }));
      onWall(b, 0, f, () => timberWall(b, -h.half, h.half, y, y1, shift(h.frontHoles[i] ?? []), paint));
      onWall(b, 2, deep, () => timberWall(b, -h.half, h.half, y, y1, i === 0 ? [] : shift([{ x: 0, y: 0.75, w: 0.8, h: 0.95, kind: 'window' }]), paint));
      // side walls are measured from the middle of the house; the jetty makes the upper ones longer at the front
      const j = h.jetty * i;
      onWall(b, 1, h.half, () => timberWall(b, -deep - j, deep, y, y1, shift(h.sideHoles[i] ?? []), paint));
      onWall(b, 3, h.half, () => timberWall(b, -deep, deep + j, y, y1, shift((h.sideHoles[i] ?? []).map((o) => ({ ...o, x: -o.x }))), paint));
      if (h.jetty > 0 && i + 1 < h.storeys.length + (h.attic ? 1 : 0)) { // ends of the floor beams that carry the storey above
        const z0 = f + 0.02, z1 = f + h.jetty;
        b.wear({ layer: BOARDS, tint: [0.75, 0.7, 0.66], weather: 0 });
        b.quad(V(-h.half, y1 + 0.08, z0 - 0.1), V(h.half, y1 + 0.08, z0 - 0.1), V(h.half, y1 + 0.08, z1), V(-h.half, y1 + 0.08, z1));
        const n = b.fine ? Math.round((h.half * 2) / 0.55) : 0;
        for (let k = 0; k <= n && n; k++) {
          const x = -h.half + 0.1 + ((h.half * 2 - 0.2) * k) / n;
          b.wear({ layer: OAK, tint: [0.72, 0.6, 0.5], weather: 0.1 });
          b.timber(V(x, y1 + 0.0, f - 0.2), V(x, y1 + 0.0, z1 + 0.05), V(0, 1, 0), 0.13, 0.17);
        }
      }
      y = y1 + (i + 1 < h.storeys.length ? 0.08 : 0);
    });
    const top = h.storeys.length - 1, zf = deep + h.jetty * (h.attic && h.jetty ? top + 1 : top);
    // the saddle roof, its gables to the front and back
    const roofHalf = h.half + h.over, slope = (h.ridge - y) / h.half;
    const eave = y - h.over * slope * 0.92;
    saddleRoof(b, { half: roofHalf, z0: -deep - 0.42, z1: zf + 0.5, eave, ridge: h.ridge, kind: h.roof.kind, tint: h.roof.tint, barge: [h.trim[0] * 1.6 + 0.35, h.trim[1] * 1.6 + 0.32, h.trim[2] * 1.6 + 0.28] });
    onWall(b, 0, zf, () => gable(b, h.half, y, h.ridge - 0.14, { trim: h.trim, wash: h.wash, window: h.attic ? { ...h.attic, y: y + h.attic.y } : undefined, boards: h.boards }));
    onWall(b, 2, deep, () => gable(b, h.half, y, h.ridge - 0.14, { trim: h.trim, wash: h.wash, boards: h.boards }));
    if (h.chimney) chimney(b, h.chimney.x, h.chimney.z, eave, h.ridge + 0.75, h.chimney.w ?? 0.75, 0.75);
    if (h.ivy) onWall(b, h.ivy === 'right' ? 1 : 3, h.half + 0.02, () => ivy(b, h.ivy === 'right' ? -deep + 1.0 : deep - 1.0, 1.7, h.foot + h.storeys[0] * 1.1));
    if (h.lamp !== undefined) onWall(b, 0, deep, () => lantern(b, h.lamp!, h.foot + 1.95, 0.42));
  });
}

const cottage = (roof: { kind: RoofKind; tint: Tone }, paint: Tone, wash: Tone, k: number, vine: 'left' | 'right') => (b: TownBuilder): void => {
  // k: 1 in Willowbrook, a little smaller in Tidewater
  const front = 0.36 * 8 * k - 0.35;
  house(b, {
    half: 2.55 * k, front, back: -0.45 * 8 * k + 0.35, foot: 0.42, storeys: [2.25 * Math.sqrt(k)], jetty: 0.24, ridge: 6.1 * k, over: 0.55,
    roof, trim: paint, door: paint, wash,
    frontHoles: [[{ x: 0.75 * k, y: 0.3, w: 0.98, h: 1.98, kind: 'door' }, { x: -1.15 * k, y: 0.78, w: 0.92, h: 0.95, kind: 'window', shutters: true, flowers: true }]],
    sideHoles: [[{ x: -1.35 * k, y: 0.8, w: 0.8, h: 0.9, kind: 'window', flowers: true }, { x: 1.35 * k, y: 0.8, w: 0.8, h: 0.9, kind: 'window' }]],
    attic: { x: 0, y: 0.55, w: 0.8, h: 0.9, kind: 'window', shutters: true, flowers: true },
    chimney: { x: 1.15 * k, z: -0.9 * k }, ivy: vine, lamp: 0.75 * k + 0.98,
  });
};

/** The healing houses of Crossroads and Tidewater: two storeys, a porch over the counter. */
const healing = (roof: { kind: RoofKind; tint: Tone }, paint: Tone) => (b: TownBuilder): void => {
  house(b, {
    half: 2.25, front: 2.55, back: -3.1, foot: 0.45, storeys: [2.35, 2.05], jetty: 0.22, ridge: 7.35, over: 0.5,
    roof, trim: paint, door: paint, wash: [1.05, 1.04, 1.0],
    frontHoles: [[{ x: 0, y: 0.3, w: 1.3, h: 2.05, kind: 'door' }, { x: -1.5, y: 0.85, w: 0.6, h: 0.9, kind: 'window' }, { x: 1.5, y: 0.85, w: 0.6, h: 0.9, kind: 'window' }], [{ x: -1.0, y: 0.62, w: 0.95, h: 1.0, kind: 'window', flowers: true }, { x: 1.0, y: 0.62, w: 0.95, h: 1.0, kind: 'window', flowers: true }]],
    sideHoles: [[{ x: -1.5, y: 0.8, w: 0.8, h: 0.95, kind: 'window' }, { x: 1.4, y: 0.8, w: 0.8, h: 0.95, kind: 'window' }], [{ x: -1.5, y: 0.62, w: 0.8, h: 0.95, kind: 'window', flowers: true }, { x: 1.4, y: 0.62, w: 0.8, h: 0.95, kind: 'window' }]],
    attic: { x: 0, y: 0.5, w: 0.7, h: 0.8, kind: 'window' },
    chimney: { x: -0.95, z: -1.2 }, ivy: 'left',
  });
  porch(b, 2.1, 2.62, 4.32, 2.62, 2.02, roof);
};

/** A lean-to roof on two posts over a counter in front of the house. */
export function porch(b: TownBuilder, half: number, z0: number, z1: number, y0: number, y1: number, roof: { kind: RoofKind; tint: Tone }): void {
  const w = half * 2 + 0.5;
  const at = (s: number, t: number): THREE.Vector3 => V(-w / 2 + s * w, y1 + 0.16 + (y0 - y1) * t - 0.05 * Math.sin(Math.PI * s), z1 + 0.28 + (z0 - z1 - 0.28) * t);
  tiledSlope(b, roof.kind, roof.tint, 0.5, at, () => w, Math.hypot(z1 - z0 + 0.28, y0 - y1));
  b.wear({ layer: BOARDS, tint: [0.8, 0.76, 0.7], weather: 0 });
  b.quad(at(1, 0).add(V(0, -0.06, 0)), at(0, 0).add(V(0, -0.06, 0)), at(0, 1).add(V(0, -0.06, 0)), at(1, 1).add(V(0, -0.06, 0)));
  b.wear({ layer: OAK, tint: [0.8, 0.68, 0.57], weather: 0.25 });
  for (const s of [-1, 1]) {
    b.timber(V(s * half, 0, z1), V(s * half, y1 + 0.02, z1), V(0, 0, 1), 0.17, 0.17);
    b.timber(V(s * half, y1 - 0.62, z1), V(s * (half - 0.55), y1 - 0.03, z1), V(0, 0, 1), 0.12, 0.11, -s * 0.07);
    b.timber(V(s * half, y1 - 0.05, z1 + 0.2), V(s * half, y0 - 0.02, z0), V(1, 0, 0), 0.13, 0.12);
    b.wear({ layer: CLIFF, metres: 2, tint: [0.9, 0.88, 0.84], weather: 0.4 }).box(s * half, 0.08, z1, 0.36, 0.28, 0.36, 'y').wear({ layer: OAK, tint: [0.8, 0.68, 0.57], weather: 0.25 });
  }
  b.timber(V(-w / 2 + 0.05, y1 + 0.02, z1), V(w / 2 - 0.05, y1 + 0.02, z1), V(0, 0, 1), 0.17, 0.17);
  if (b.fine) for (let i = 0; i <= 6; i++) { const x = -w / 2 + 0.2 + ((w - 0.4) * i) / 6; b.timber(V(x, y1 + 0.07, z1 + 0.24), V(x, y0 + 0.05, z0), V(0, -1, 0), 0.08, 0.1); }
  lantern(b, -half + 0.45, y1 - 0.30, z1, 0);
  b.wear({ layer: PLAIN, tint: [0.07, 0.07, 0.075], rough: 0.45, weather: 0 }).box(-half + 0.45, y1 - 0.02, z1, 0.014, 0.14, 0.014);
}

/** A stout counter of oak, where the kit had a painted box. */
export function counter(b: TownBuilder, x: number, z: number, w: number, top: Tone): void {
  b.wear({ layer: BOARDS, tint: [1.25, 1.1, 0.95], weather: 0.2 });
  const n = b.fine ? 14 : 1;
  for (let i = 0; i < n; i++) {
    const k = 0.86 + b.rnd() * 0.28;
    const cx = x - w / 2 + (w * (i + 0.5)) / n;
    b.shade(k);
    b.within(new THREE.Matrix4().makeTranslation(cx, 0.46, z + 0.29), () => { b.box(0, 0, 0, w / n - 0.008, 0.86, 0.035); });
    b.shade(1 / k);
  }
  b.box(x, 0.46, z - 0.29, w, 0.86, 0.035).box(x - w / 2, 0.46, z, 0.035, 0.86, 0.6).box(x + w / 2, 0.46, z, 0.035, 0.86, 0.6);
  b.wear({ layer: OAK, tint: [0.82, 0.69, 0.57], weather: 0.2 });
  for (const s of [-1, 1]) b.timber(V(x + s * (w / 2 - 0.02), 0, z + 0.3), V(x + s * (w / 2 - 0.02), 0.94, z + 0.3), V(0, 0, 1), 0.13, 0.1);
  b.timber(V(x - w / 2, 0.09, z + 0.31), V(x + w / 2, 0.09, z + 0.31), V(0, 0, 1), 0.16, 0.08).timber(V(x - w / 2, 0.86, z + 0.31), V(x + w / 2, 0.86, z + 0.31), V(0, 0, 1), 0.11, 0.07);
  b.wear({ layer: OAK, tint: top, weather: 0.05, rough: 0.6 });
  for (const e of [-0.21, 0, 0.21]) b.timber(V(x - w / 2 - 0.1, 0.965, z + e), V(x + w / 2 + 0.1, 0.965, z + e), V(0, 1, 0), 0.265, 0.075);
}

/** Striped cloth stretched on poles from a wall. */
export function awning(b: TownBuilder, x0: number, x1: number, z0: number, y0: number, z1: number, y1: number, colour: Tone): void {
  const w = x1 - x0, stripes = Math.round(w / 0.42) | 1, per = b.fine ? 3 : 1, nx = stripes * per, nz = b.fine ? 8 : 3;
  const rows: THREE.Vector3[][] = [];
  for (let i = 0; i <= nx; i++) {
    const s = i / nx, row: THREE.Vector3[] = [];
    const bays = 3, dip = Math.abs(Math.sin(Math.PI * bays * s));
    for (let j = 0; j <= nz; j++) {
      const t = j / nz; // from the front edge back up to the wall
      row.push(V(x0 + w * s, y1 + (y0 - y1) * t - 0.10 * dip * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.35)) , z1 + (z0 - z1) * t));
    }
    // the valance hangs from the front edge
    const f = row[0];
    row.unshift(V(f.x, f.y - 0.22 - 0.05 * Math.abs(Math.sin(Math.PI * stripes * s)), f.z + 0.02));
    rows.push(row);
  }
  b.cloth(rows, (i) => (Math.floor(i / per) % 2 ? [0.62, 0.58, 0.49] : colour), 0.035, (_i, j) => (j === 0 ? 1 : 0.25));
}

/** Fruit and vegetables heaped in a slatted crate that leans towards the customer. */
export function produce(b: TownBuilder, x: number, z: number, y: number, tilt: number, colour: Tone, size = 0.075): void {
  b.within(new THREE.Matrix4().makeRotationX(tilt).setPosition(x, y, z), () => {
    b.wear({ layer: BOARDS, tint: [1.7, 1.45, 1.2], weather: 0.1 });
    for (const s of [-1, 1]) { b.box(0, 0.09, s * 0.27, 0.78, 0.17, 0.02).box(s * 0.39, 0.09, 0, 0.02, 0.17, 0.54); }
    b.box(0, 0.01, 0, 0.78, 0.02, 0.54);
    const r = b.rnd;
    if (!b.fine) { b.wear({ layer: PLAIN, tint: colour, rough: 0.6, weather: 0 }).box(0, 0.12, 0, 0.74, 0.12, 0.5, 'y'); return; }
    for (let i = 0; i < 42; i++) {
      const k = 0.75 + r() * 0.5;
      b.wear({ layer: PLAIN, tint: [colour[0] * k, colour[1] * k * (0.8 + r() * 0.5), colour[2] * k], rough: 0.55, weather: 0 });
      const px = (r() - 0.5) * 0.66, pz = (r() - 0.5) * 0.42, s = size * (0.85 + r() * 0.3);
      const py = 0.08 + (0.10 + r() * 0.05) * (1 - (Math.abs(px) / 0.5) ** 2);
      b.lathe(px, pz, [[0.001, py - s], [s * 0.7, py - s * 0.68], [s, py], [s * 0.72, py + s * 0.66], [0.001, py + s * 0.86]], 8);
    }
  });
}

/** The trail shops: a low house with an open front, an awning and goods on show. */
const market = (roof: { kind: RoofKind; tint: Tone }, paint: Tone) => (b: TownBuilder): void => {
  house(b, {
    half: 2.35, front: 1.3, back: -2.95, foot: 0.42, storeys: [2.3], jetty: 0, ridge: 4.75, over: 0.5,
    roof, trim: paint, door: paint, wash: [1.04, 1.0, 0.92],
    frontHoles: [[{ x: -0.95, y: 0.3, w: 0.98, h: 1.95, kind: 'door' }, { x: 0.95, y: 0.72, w: 1.5, h: 1.05, kind: 'window' }]],
    sideHoles: [[{ x: 0, y: 0.8, w: 0.9, h: 0.9, kind: 'window', shutters: true, flowers: true }]],
    attic: { x: 0, y: 0.35, w: 0.62, h: 0.62, kind: 'window' }, chimney: { x: -1.0, z: -1.1, w: 0.7 },
  });
  // the awning over the counter, on poles
  awning(b, -2.7, 2.7, 1.42, 3.05, 4.15, 2.36, paint.map((c) => c * 1.5) as Tone);
  b.wear({ layer: OAK, tint: [0.84, 0.7, 0.58], weather: 0.25 });
  for (const s of [-1, 1]) {
    b.pole(V(s * 2.62, 0, 4.1), V(s * 2.62, 2.4, 4.1), 0.06, 0.05, 8);
    b.pole(V(s * 2.62, 2.36, 4.12), V(s * 2.62, 3.02, 1.42), 0.035, 0.035, 6);
  }
  b.pole(V(-2.78, 2.35, 4.12), V(2.78, 2.35, 4.12), 0.035, 0.035, 6).pole(V(-2.78, 3.05, 1.44), V(2.78, 3.05, 1.44), 0.035, 0.035, 6);
  // stands at both sides of the counter
  for (const s of [-1, 1]) {
    b.wear({ layer: OAK, tint: [0.8, 0.67, 0.55], weather: 0.2 });
    const x = s * 3.35;
    for (const z of [0.55, 2.05]) b.timber(V(x - 0.75, 0, z), V(x - 0.75, z < 1 ? 1.12 : 0.62, z), V(0, 0, 1), 0.09, 0.09).timber(V(x + 0.75, 0, z), V(x + 0.75, z < 1 ? 1.12 : 0.62, z), V(0, 0, 1), 0.09, 0.09);
    for (const e of [-0.75, 0.75]) b.timber(V(x + e, 1.0, 0.5), V(x + e, 0.5, 2.1), V(0, 1, 0), 0.08, 0.09);
    const goods: Tone[] = s < 0 ? [[0.50, 0.045, 0.03], [0.55, 0.24, 0.03], [0.17, 0.26, 0.05], [0.42, 0.13, 0.30]] : [[0.58, 0.40, 0.06], [0.23, 0.30, 0.07], [0.48, 0.07, 0.05], [0.36, 0.22, 0.10]];
    goods.forEach((c, i) => produce(b, x + (i % 2 ? 0.4 : -0.4), 0.9 + Math.floor(i / 2) * 0.72, 0.98 - Math.floor(i / 2) * 0.225, 0.302, c, 0.06 + (i % 3) * 0.012));
  }
  // things that hang from the pole: baskets, garlic, herbs
  if (b.fine) for (let i = 0; i < 6; i++) {
    const x = -2.2 + i * 0.88, y = 2.95;
    b.wear({ layer: PLAIN, tint: [0.10, 0.08, 0.05], weather: 0 }).box(x, y - 0.12, 1.62, 0.01, 0.3, 0.01);
    if (i % 3 === 0) { b.wear({ layer: BOARDS, metres: 0.7, tint: [2.0, 1.6, 1.1], weather: 0 }); b.lathe(x, 1.62, [[0.07, y - 0.48], [0.15, y - 0.42], [0.17, y - 0.28], [0.15, y - 0.26]], 10); }
    else for (let k = 0; k < 10; k++) {
      b.wear({ layer: PLAIN, tint: i % 3 === 1 ? [0.55, 0.50, 0.42] : [0.38, 0.06, 0.03], rough: 0.6, weather: 0 });
      const a = b.rnd() * 6.28, py = y - 0.26 - k * 0.026, r = 0.04;
      b.lathe(x + Math.sin(a) * 0.045, 1.62 + Math.cos(a) * 0.045, [[0.001, py - r], [r, py], [0.001, py + r * 1.3]], 6);
    }
  }
  lantern(b, 0.0, 2.32, 1.72);
};

/** Dr. Maren's laboratory: a stone-footed windmill with a gallery. Its sails are built apart, because they turn. */
export function windmill(b: TownBuilder): void {
  b.moved(0, 0, -0.32, 0, () => {
    const R = 2.7;
    b.wear({ layer: FIELD, tint: STONE, weather: 0.42 });
    b.lathe(0, 0, [[R + 0.18, -0.8], [R + 0.12, 0.2], [R, 2.55]], 28);
    b.wear({ layer: CLIFF, metres: 2.4, tint: [0.92, 0.9, 0.86], weather: 0.4 });
    b.lathe(0, 0, [[R + 0.02, 2.5], [R + 0.14, 2.52], [R + 0.14, 2.66], [R - 0.2, 2.68]], 28);
    // tower: eight limewashed faces between oak ribs, leaning in
    const y0 = 2.66, y1 = 8.0, r0 = 2.42, r1 = 1.55;
    const at = (a: number, y: number, out = 0): THREE.Vector3 => { const r = r0 + ((r1 - r0) * (y - y0)) / (y1 - y0) + out; return V(Math.sin(a) * r, y, Math.cos(a) * r); };
    for (let k = 0; k < 8; k++) {
      const a0 = ((k - 0.5) * Math.PI) / 4, a1 = ((k + 0.5) * Math.PI) / 4, am = (k * Math.PI) / 4;
      const out = V(Math.sin(am), 0.16, Math.cos(am)).normalize(), rib = V(Math.sin(a1), 0.16, Math.cos(a1)).normalize();
      const face = Math.cos(Math.PI / 8);
      b.wear({ layer: PLASTER, tint: [1.02, 1.01, 0.98], weather: 0.3 });
      const rows = b.fine ? 4 : 1;
      for (let i = 0; i < rows; i++) { const ya = y0 + ((y1 - y0) * i) / rows, yb = y0 + ((y1 - y0) * (i + 1)) / rows; b.quad(at(a0, ya), at(a1, ya), at(a1, yb), at(a0, yb), k * 2, ya); }
      const wood = (): void => { const s = 0.85 + b.rnd() * 0.25; b.wear({ layer: OAK, tint: [0.86 * s, 0.72 * s, 0.6 * s], weather: 0.3 }); };
      wood(); b.timber(at(a1, y0), at(a1, y1), rib, 0.24, 0.17);
      for (const y of [y0 + 0.1, y0 + 1.75, y0 + 3.5, y1 - 0.1]) { wood(); b.timber(at(a0, y), at(a1, y), out, 0.17, 0.12); }
      if (b.fine) for (const [ya, yb] of [[y0 + 0.2, y0 + 1.65], [y0 + 1.85, y0 + 3.4]]) if (k % 2) {
        wood(); b.timber(at(a0 + 0.06, ya, -0.02), at(a1 - 0.06, yb, -0.02), out, 0.13, 0.09, 0.05);
      }
      if (k % 2 === 0) {
        for (const [y, w, h] of [[y0 + 0.62, 0.72, 0.85], [y0 + 2.2, 0.62, 0.78]] as const) {
          const mid = at(am, y + h / 2), r = Math.hypot(mid.x, mid.z) * face;
          b.within(new THREE.Matrix4().makeRotationY(am).multiply(new THREE.Matrix4().makeTranslation(0, y + h / 2, r + 0.015)).multiply(new THREE.Matrix4().makeRotationX(-0.16)), () => windowOn(b, { x: 0, y: -h / 2, w, h, kind: 'window' }, BLUE));
        }
      }
    }
    // the gallery all round, on brackets
    b.wear({ layer: BOARDS, tint: [1.2, 1.08, 0.95], weather: 0.35 });
    const G = 3.5, n = b.fine ? 64 : 12;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * 6.2832 + 0.004, a1 = ((k + 1) / n) * 6.2832 - 0.004, s = 0.86 + b.rnd() * 0.26;
      b.shade(s);
      const p = (a: number, r: number, y: number): THREE.Vector3 => V(Math.sin(a) * r, y, Math.cos(a) * r);
      b.quad(p(a0, G, 2.98), p(a1, G, 2.98), p(a1, r0 - 0.1, 2.98), p(a0, r0 - 0.1, 2.98), b.rnd() * 4, b.rnd() * 4);
      b.quad(p(a1, G, 2.92), p(a0, G, 2.92), p(a0, r0 - 0.1, 2.92), p(a1, r0 - 0.1, 2.92), b.rnd() * 4, b.rnd() * 4, 0.7);
      b.quad(p(a0, G, 2.92), p(a1, G, 2.92), p(a1, G, 2.98), p(a0, G, 2.98), b.rnd() * 4, 0);
      b.shade(1 / s);
    }
    b.wear({ layer: OAK, tint: [0.84, 0.7, 0.58], weather: 0.3 });
    const posts = 16;
    for (let k = 0; k < posts; k++) {
      const a = (k / posts) * 6.2832, c = ((k + 1) / posts) * 6.2832, o = V(Math.sin(a), 0, Math.cos(a));
      const p = (q: number, y: number, r = G - 0.08): THREE.Vector3 => V(Math.sin(q) * r, y, Math.cos(q) * r);
      b.timber(p(a, 2.95), p(a, 3.98), o, 0.1, 0.1).timber(p(a, 3.98), p(c, 3.98), V(0, 1, 0), 0.12, 0.08);
      if (b.fine) b.timber(p(a, 3.45), p(c, 3.45), o, 0.07, 0.05);
      b.timber(p(a, 2.86, G - 0.15), p(a, 2.86, R - 0.2), V(0, -1, 0), 0.13, 0.15).timber(p(a, 2.8, G - 0.35), p(a, 1.95, R - 0.02), o, 0.11, 0.12);
    }
    // the cap that turns to face the wind
    b.wear({ layer: BOARDS, tint: [1.05, 0.95, 0.84], weather: 0.35 });
    b.lathe(0, 0, [[1.5, 7.98], [1.72, 8.02], [1.72, 8.5]], 24);
    spire(b, 0, 0, 8.42, 10.1, 1.95, 16, 'slate', ROOF.blue.tint, 0.5, 0.12);
    // door
    b.within(new THREE.Matrix4().makeTranslation(0, 0, R + 0.02), () => {
      doorOn(b, { x: 0, y: 0.2, w: 1.15, h: 2.02, kind: 'door' }, BLUE, 0);
    });
    lantern(b, 1.05, 2.2, R + 0.12);
  });
}

/** The mill's four sails, round their hub at the origin, looking to +z. */
export function millSails(b: TownBuilder): void {
  b.wear({ layer: OAK, tint: [0.8, 0.67, 0.55], weather: 0.3 });
  b.pole(V(0, 0, -0.9), V(0, 0, 0.22), 0.17, 0.15, 10);
  b.wear({ layer: PLAIN, tint: [0.09, 0.09, 0.095], rough: 0.45, weather: 0 }).pole(V(0, 0, 0.2), V(0, 0, 0.27), 0.2, 0.17, 12);
  const L = 3.55;
  for (let k = 0; k < 4; k++) {
    b.within(new THREE.Matrix4().makeRotationZ((k * Math.PI) / 2 + 0.3), () => {
      b.wear({ layer: OAK, tint: [0.84, 0.7, 0.58], weather: 0.35 });
      b.timber(V(0, -0.2, 0.08), V(0, L, 0.08), V(0, 0, 1), 0.13, 0.12);
      const tilt = 0.16;
      for (let i = 0; i <= 9; i++) { const y = 0.75 + ((L - 0.8) * i) / 9; b.timber(V(-0.12, y, 0.1 + tilt * 0.1), V(0.78, y, 0.1 - tilt), V(0, 0, 1), 0.045, 0.045); }
      for (const x of [0.4, 0.78]) b.timber(V(x, 0.72, 0.1 - tilt * (x / 0.78)), V(x, L, 0.1 - tilt * (x / 0.78)), V(0, 0, 1), 0.045, 0.05);
      const rows = Array.from({ length: 7 }, (_, i) => Array.from({ length: 11 }, (_, j) => { const s = i / 6, t = j / 10; return V(0.04 + s * 0.72, 0.8 + t * (L - 0.9), 0.13 - tilt * s - 0.05 * Math.sin(Math.PI * s) * Math.sin(Math.PI * t)); }));
      b.cloth(rows, (i, j) => { const g = 0.92 + ((i * 7 + j * 3) % 5) * 0.02; return [0.60 * g, 0.55 * g, 0.44 * g]; }, 0.012, () => 1);
    });
  }
}

/** The inn at Crossroads. */
function tavern(b: TownBuilder): void {
  house(b, {
    half: 2.75, front: 2.6, back: -3.5, foot: 0.5, storeys: [2.4, 2.1], jetty: 0.32, ridge: 7.7, over: 0.45,
    roof: ROOF.yellow, trim: GREEN, door: GREEN, wash: [1.08, 0.98, 0.80],
    frontHoles: [[{ x: -0.1, y: 0.3, w: 1.15, h: 2.05, kind: 'door' }, { x: -1.75, y: 0.72, w: 1.0, h: 1.0, kind: 'window', flowers: true }, { x: 1.6, y: 0.72, w: 1.0, h: 1.0, kind: 'window', flowers: true }], [{ x: -1.6, y: 0.62, w: 0.9, h: 1.0, kind: 'window', shutters: true, flowers: true }, { x: 1.6, y: 0.62, w: 0.9, h: 1.0, kind: 'window', shutters: true, flowers: true }]],
    sideHoles: [[{ x: -1.7, y: 0.8, w: 0.9, h: 0.95, kind: 'window' }, { x: 1.5, y: 0.8, w: 0.9, h: 0.95, kind: 'window' }], [{ x: -1.7, y: 0.62, w: 0.9, h: 0.95, kind: 'window', shutters: true }, { x: 1.5, y: 0.62, w: 0.9, h: 0.95, kind: 'window', shutters: true }]],
    attic: { x: 0, y: 0.5, w: 0.9, h: 0.85, kind: 'window', flowers: true }, chimney: { x: 1.2, z: -1.6, w: 0.95 }, ivy: 'left', lamp: 0.95,
  });
  // the sign: a tankard on a board that hangs from an iron arm
  b.wear({ layer: PLAIN, tint: [0.075, 0.075, 0.08], rough: 0.42, weather: 0 });
  b.box(2.62, 3.05, 3.35, 0.04, 0.04, 1.1).timber(V(2.62, 2.7, 2.72), V(2.62, 3.04, 3.3), V(1, 0, 0), 0.03, 0.03);
  for (const z of [3.2, 3.72]) b.box(2.62, 2.96, z, 0.012, 0.16, 0.012);
  b.wear({ layer: BOARDS, tint: [2.0, 1.75, 1.3], weather: 0.15 }).box(2.62, 2.55, 3.46, 0.05, 0.68, 0.72);
  for (const s of [-1, 1]) {
    b.wear({ layer: PLAIN, tint: [0.42, 0.24, 0.05], rough: 0.6, weather: 0 }).box(2.62 + s * 0.035, 2.5, 3.44, 0.02, 0.34, 0.26).box(2.62 + s * 0.035, 2.5, 3.63, 0.02, 0.2, 0.05);
    b.wear({ layer: PLAIN, tint: [0.72, 0.68, 0.58], rough: 0.7, weather: 0 }).box(2.62 + s * 0.035, 2.71, 3.44, 0.024, 0.1, 0.3);
  }
}

/** A house on the lake with a water wheel; the wheel is built apart, because it turns. */
function watermill(b: TownBuilder): void {
  b.wear({ layer: CASTLE, tint: STONE, weather: 0.5 });
  b.masonry(-2.7, 2.7, -2.4, 0.75, -2.3, 2.75, 0.14);
  b.moved(0, 0.6, 0.1, 0, () => house(b, {
    half: 2.3, front: 2.2, back: -2.15, foot: 0.4, storeys: [2.2, 1.95], jetty: 0.2, ridge: 6.8, over: 0.48,
    roof: ROOF.blue, trim: BLUE, door: BLUE,
    frontHoles: [[{ x: 0.95, y: 0.3, w: 1.0, h: 1.95, kind: 'door' }, { x: -0.95, y: 0.75, w: 0.95, h: 0.95, kind: 'window', shutters: true, flowers: true }], [{ x: -1.05, y: 0.55, w: 0.85, h: 0.95, kind: 'window', flowers: true }, { x: 1.05, y: 0.55, w: 0.85, h: 0.95, kind: 'window', flowers: true }]],
    sideHoles: [[{ x: 1.0, y: 0.8, w: 0.75, h: 0.9, kind: 'window' }], [{ x: 0, y: 0.55, w: 0.85, h: 0.95, kind: 'window' }]],
    attic: { x: 0, y: 0.45, w: 0.7, h: 0.75, kind: 'window' }, chimney: { x: -0.95, z: -0.8 }, ivy: 'right', lamp: 1.85,
  }));
  // bearing for the wheel's axle on the west side
  b.wear({ layer: OAK, tint: [0.78, 0.65, 0.54], weather: 0.4 });
  for (const z of [-0.55, 0.35]) b.timber(V(-3.85, -1.8, z), V(-3.85, 1.35, z), V(-1, 0, 0), 0.2, 0.2);
  b.timber(V(-3.85, 1.3, -0.75), V(-3.85, 1.3, 0.55), V(0, 1, 0), 0.2, 0.18);
}

/** The mill wheel round its axle at the origin; the axle lies along x. */
export function millWheel(b: TownBuilder): void {
  const R = 1.95, W = 0.72;
  b.wear({ layer: OAK, tint: [0.62, 0.53, 0.44], weather: 0.55 });
  b.pole(V(-0.85, 0, 0), V(1.1, 0, 0), 0.14, 0.14, 10);
  for (const x of [-W / 2, W / 2]) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * 6.2832, c = ((k + 1) / 16) * 6.2832, p = (q: number, r: number): THREE.Vector3 => V(x, Math.cos(q) * r, Math.sin(q) * r);
      b.timber(p(a, R), p(c, R), V(x, 0, 0).normalize(), 0.2, 0.07);
      if (k % 2 === 0) b.timber(p(a, 0.1), p(a, R), V(x, 0, 0).normalize(), 0.12, 0.08);
    }
  }
  b.wear({ layer: BOARDS, tint: [0.85, 0.8, 0.72], weather: 0.6 });
  for (let k = 0; k < 24; k++) {
    b.within(new THREE.Matrix4().makeRotationX((k / 24) * 6.2832), () => { b.box(0, R - 0.02, 0, W, 0.5, 0.035); });
  }
}

/** The sawmill at the edge of the forest: weatherboarded, with an open saw shed. */
function lumbermill(b: TownBuilder): void {
  b.moved(-1.0, 0, -0.4, 0, () => house(b, {
    half: 2.1, front: 1.5, back: -1.7, foot: 0.45, storeys: [2.3, 1.9], jetty: 0.0, ridge: 7.4, over: 0.5,
    roof: ROOF.green, trim: GREEN, door: BROWN, wash: [1.0, 0.95, 0.85], boards: true,
    frontHoles: [[{ x: 0.6, y: 0.3, w: 1.1, h: 2.0, kind: 'door' }, { x: -1.05, y: 0.8, w: 0.8, h: 0.9, kind: 'window' }], [{ x: 0, y: 0.6, w: 1.1, h: 0.95, kind: 'window', shutters: true }]],
    sideHoles: [[{ x: 0, y: 0.8, w: 0.9, h: 0.9, kind: 'window' }], [{ x: 0, y: 0.6, w: 0.9, h: 0.9, kind: 'window' }]],
    chimney: { x: -0.9, z: -0.7 }, lamp: 1.5,
  }));
  // lean-to over the saw bench
  const x0 = 1.15, x1 = 3.3;
  const at = (s: number, t: number): THREE.Vector3 => V(x1 + 0.3 + (x0 - x1 - 0.3) * t, 2.25 + 1.2 * t - 0.05 * Math.sin(Math.PI * s), 1.45 - 3.4 * s);
  tiledSlope(b, 'slate', ROOF.green.tint, 0.6, at, () => 3.4, 2.7);
  b.wear({ layer: BOARDS, tint: [0.8, 0.76, 0.7], weather: 0 });
  b.quad(at(1, 0).add(V(0, -0.06, 0)), at(0, 0).add(V(0, -0.06, 0)), at(0, 1).add(V(0, -0.06, 0)), at(1, 1).add(V(0, -0.06, 0)));
  b.wear({ layer: OAK, tint: [0.8, 0.68, 0.57], weather: 0.3 });
  for (const z of [1.25, -0.25, -1.75]) b.timber(V(x1, -0.2, z), V(x1, 2.3, z), V(1, 0, 0), 0.18, 0.18).timber(V(x1, 2.28, z), V(x0, 3.35, z), V(0, 0, 1), 0.14, 0.12);
  b.timber(V(x1, 2.26, 1.45), V(x1, 2.26, -1.95), V(1, 0, 0), 0.17, 0.17);
  // bench, blade and the log on it
  b.timber(V(2.3, 0.72, 1.35), V(2.3, 0.72, -1.7), V(0, 1, 0), 0.7, 0.1);
  for (const z of [1.1, -1.4]) for (const x of [2.05, 2.55]) b.timber(V(x, 0, z), V(x, 0.7, z), V(1, 0, 0), 0.12, 0.12);
  b.wear({ layer: PLAIN, tint: [0.34, 0.34, 0.35], rough: 0.35, weather: 0 });
  const teeth = b.fine ? 40 : 14;
  for (let k = 0; k < teeth; k++) {
    const a = (k / teeth) * 6.283, c = ((k + 1) / teeth) * 6.283, p = (q: number, r: number, x: number): THREE.Vector3 => V(x, 0.82 + Math.cos(q) * r, 0.1 + Math.sin(q) * r);
    for (const s of [-1, 1]) { const x = 2.3 + s * 0.008, o = [p(a, 0.62, x), p(c, 0.68, x), V(x, 0.82, 0.1)]; if (s > 0) o.reverse(); for (const q of o) b.vertex(q, V(s, 0, 0), q.y, q.z); }
  }
  logs(b, 2.3, 0.98, -0.95, 1, 1.5, 0.2);
  b.wear({ layer: PLAIN, tint: [0.42, 0.30, 0.16], rough: 1, weather: 0 });
  b.lathe(2.55, 0.2, [[0.75, -0.02], [0.5, 0.13], [0.2, 0.28], [0.01, 0.33]], 12); // saw dust
}

/** Logs lying along z, piled up. */
export function logs(b: TownBuilder, x: number, y: number, z: number, base: number, len: number, r = 0.17): void {
  for (let row = 0; row < base; row++) for (let i = 0; i < base - row; i++) {
    const px = x + (i - (base - row - 1) / 2) * r * 2.04, py = y + r + row * r * 1.76, j = (b.rnd() - 0.5) * 0.24, k = 0.8 + b.rnd() * 0.4, rr = r * (0.9 + b.rnd() * 0.16);
    b.wear({ layer: OAK, metres: 0.9, tint: [0.62 * k, 0.48 * k, 0.37 * k], weather: 0.3 });
    b.pole(V(px, py, z - len / 2 + j), V(px, py, z + len / 2 + j), rr, rr * 0.94, 12, false);
    for (const s of [-1, 1]) {
      const zz = z + (s * len) / 2 + j + s * 0.002, N = b.fine ? 12 : 6;
      for (let q = 0; q < N; q++) {
        const a = (q / N) * 6.2832, c = ((q + 1) / N) * 6.2832, P = (t: number, f: number): THREE.Vector3 => V(px + Math.cos(t) * rr * f, py + Math.sin(t) * rr * f, zz);
        const ring = (f0: number, f1: number, tone: Tone): void => {
          b.wear({ layer: PLAIN, tint: tone, rough: 0.95, weather: 0.1 });
          const F = [P(a, f0), P(c, f0), P(c, f1), P(a, f1)];
          if (s > 0) b.quad(F[0], F[3], F[2], F[1]); else b.quad(F[0], F[1], F[2], F[3]);
        };
        ring(0.02, 0.35, [0.40, 0.25, 0.13]); ring(0.35, 0.62, [0.50, 0.34, 0.19]); ring(0.62, 0.88, [0.55, 0.39, 0.23]); ring(0.88, 1, [0.14, 0.095, 0.06]);
      }
    }
  }
}

/** The smithy at Tidewater: a stone forge under a great chimney, an open shed, an anvil. */
function smithy(b: TownBuilder): void {
  b.moved(-1.85, 0, -0.3, 0, () => house(b, {
    half: 1.5, front: 1.35, back: -1.9, foot: 0.42, storeys: [2.15], jetty: 0, ridge: 4.6, over: 0.42,
    roof: ROOF.red, trim: RED, door: BROWN,
    frontHoles: [[{ x: 0, y: 0.3, w: 0.95, h: 1.9, kind: 'door' }]], sideHoles: [[{ x: 0, y: 0.8, w: 0.7, h: 0.85, kind: 'window' }]],
    attic: { x: 0, y: 0.35, w: 0.55, h: 0.55, kind: 'window' }, lamp: 0.95,
  }));
  // forge
  b.moved(1.5, 0, -0.7, 0, () => {
    b.wear({ layer: CASTLE, tint: STONE, weather: 0.35 });
    b.masonry(-1.35, 1.35, -0.6, 0.85, -1.35, 1.1, 0.06);
    b.masonry(-1.35, -0.8, 0.85, 2.1, -1.35, 0.9, 0, true).masonry(0.8, 1.35, 0.85, 2.1, -1.35, 0.9, 0, true).masonry(-0.8, 0.8, 0.85, 2.1, -1.35, -0.75);
    b.wear({ layer: CLIFF, metres: 2.4, tint: [0.8, 0.78, 0.74], weather: 0.35 }).box(0, 2.2, 0.75, 2.8, 0.26, 0.42);
    b.wear({ layer: CASTLE, tint: STONE, weather: 0.35 });
    const A = [V(-1.4, 2.1, 0.95), V(1.4, 2.1, 0.95), V(1.4, 2.1, -1.4), V(-1.4, 2.1, -1.4)], B = [V(-0.55, 4.0, 0.1), V(0.55, 4.0, 0.1), V(0.55, 4.0, -1.0), V(-0.55, 4.0, -1.0)];
    for (let i = 0; i < 4; i++) b.quad(A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i], i * 2, 2);
    b.masonry(-0.55, 0.55, 4.0, 5.1, -1.0, 0.1);
    b.wear({ layer: CLIFF, metres: 2, tint: [0.9, 0.88, 0.84], weather: 0.5 }).box(0, 5.13, -0.45, 1.35, 0.12, 1.35);
    b.wear({ layer: PLAIN, tint: [0.012, 0.011, 0.010], weather: 0 }).box(0, 5.2, -0.45, 0.8, 0.02, 0.8);
    b.smoke.push(b.world(V(0, 5.3, -0.45)));
    // coals
    b.wear({ layer: PLAIN, tint: [0.02, 0.018, 0.016], weather: 0 }).box(0, 0.88, 0.05, 1.6, 0.1, 1.5, 'y');
    for (let i = 0; i < (b.fine ? 60 : 12); i++) {
      const hot = b.rnd() < 0.7, s = 0.05 + b.rnd() * 0.07;
      b.wear(hot ? { layer: EMBER, tint: [1.0, 0.24 + b.rnd() * 0.16, 0.04], weather: 0 } : { layer: PLAIN, tint: [0.03, 0.028, 0.026], weather: 0 });
      b.box((b.rnd() - 0.5) * 1.3, 0.94 + b.rnd() * 0.09, (b.rnd() - 0.6) * 1.0, s, s, s);
    }
    b.lights.push(b.world(V(0, 1.4, 1.2)));
  });
  // anvil on its block, tub, tools
  b.wear({ layer: OAK, tint: [0.7, 0.57, 0.45], weather: 0.25 }).pole(V(1.2, -0.1, 1.9), V(1.2, 0.55, 1.9), 0.3, 0.27, 12);
  b.wear({ layer: PLAIN, tint: [0.12, 0.12, 0.125], rough: 0.4, weather: 0 });
  b.box(1.2, 0.6, 1.9, 0.34, 0.1, 0.24).box(1.2, 0.7, 1.9, 0.2, 0.14, 0.15).box(1.22, 0.83, 1.9, 0.52, 0.14, 0.2).pole(V(0.97, 0.85, 1.9), V(0.68, 0.88, 1.9), 0.075, 0.015, 8);
}

/** An old mine: a timbered mouth in a heap of broken rock (the rock itself comes from cliffs.ts). */
function mine(b: TownBuilder): void {
  b.moved(0, 0, 2.3, 0, () => {
    b.wear({ layer: PLAIN, tint: [0.006, 0.006, 0.006], weather: 0 }).box(0, 1.3, -1.2, 2.3, 2.7, 0.05);
    b.wear({ layer: OAK, tint: [0.76, 0.62, 0.5], weather: 0.4 });
    for (const z of [0.6, -0.35]) {
      for (const s of [-1, 1]) b.timber(V(s * 1.3, -0.2, z), V(s * 1.1, 2.5, z), V(0, 0, 1), 0.3, 0.3).timber(V(s * 1.17, 1.75, z), V(s * 0.6, 2.45, z), V(0, 0, 1), 0.18, 0.18);
      b.timber(V(-1.55, 2.62, z), V(1.55, 2.62, z), V(0, 0, 1), 0.32, 0.32);
    }
    for (let i = 0; i < 9; i++) b.timber(V(-1.4 + i * 0.35, 2.82, 0.8), V(-1.4 + i * 0.35, 2.86, -1.2), V(0, 1, 0), 0.32, 0.08);
    for (let i = 0; i < 6; i++) b.timber(V(-0.75, 0.03, 2.4 - i * 0.6), V(0.75, 0.03, 2.4 - i * 0.6), V(0, 1, 0), 0.18, 0.1);
    b.wear({ layer: PLAIN, tint: [0.22, 0.15, 0.11], rough: 0.48, weather: 0 });
    for (const s of [-1, 1]) b.box(s * 0.42, 0.12, 0.7, 0.07, 0.09, 4.0);
    lantern(b, 1.18, 2.1, 0.95, 0.2);
  });
}

/** The champion's platform in the Crown Arena. */
function stage(b: TownBuilder): void {
  b.wear({ layer: CASTLE, tint: STONE, weather: 0.3 });
  b.masonry(-3.3, 3.9, -0.4, 0.75, -2.3, 2.5, 0.04, false);
  b.wear({ layer: BOARDS, tint: [1.3, 1.15, 1.0], weather: 0.2 });
  const n = b.fine ? 26 : 1;
  for (let i = 0; i < n; i++) { const k = 0.86 + b.rnd() * 0.26; b.shade(k).box(0.3, 0.79, -2.3 + (4.8 * (i + 0.5)) / n, 7.35, 0.08, 4.8 / n - 0.01, 'y').shade(1 / k); }
  b.wear({ layer: OAK, tint: [0.8, 0.66, 0.54], weather: 0.25 });
  for (const z of [-2.35, 2.55]) b.timber(V(-3.4, 0.72, z), V(4.0, 0.72, z), V(0, 0, Math.sign(z)), 0.18, 0.12);
  for (const x of [-3.35, 3.95]) b.timber(V(x, 0.72, -2.4), V(x, 0.72, 2.6), V(Math.sign(x), 0, 0), 0.18, 0.12);
}

/** Every kit house and the one that takes its place. */
export const HOUSES: Record<string, (b: TownBuilder) => void> = {
  home_A_red: cottage(ROOF.red, RED, [1.03, 1.0, 0.94], 1, 'left'),
  home_A_blue: cottage(ROOF.blue, BLUE, [1.03, 1.02, 0.99], 1, 'right'),
  home_A_green: cottage(ROOF.green, GREEN, [1.05, 0.98, 0.84], 0.875, 'right'),
  home_A_yellow: cottage(ROOF.yellow, OCHRE, [1.04, 1.02, 0.96], 0.875, 'left'),
  home_B_green: healing(ROOF.green, GREEN),
  home_B_blue: healing(ROOF.blue, BLUE),
  market_yellow: market(ROOF.yellow, OCHRE),
  market_blue: market(ROOF.blue, BLUE),
  windmill_blue: windmill,
  tavern_yellow: tavern,
  watermill_blue: watermill,
  lumbermill_green: lumbermill,
  blacksmith_red: smithy,
  mine_red: mine,
  stage_A: stage,
};

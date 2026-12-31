import * as THREE from 'three';
import type { AcornHouse } from '../../data/tree';
import { tone } from '../desert/structures';
import { V, type TownBuilder } from '../town/craft';
import { awning } from '../town/houses';
import { healerSign } from '../town/props';
import { EMBER, FIELD, PLAIN, PLASTER } from '../town/surfaces';
import { ball, bark, board, BRASS, COPPER, CUP, cup, cupAt, cushion, cutout, DARK, dim, disc, GREENS, herbs, hide, honey, hoop, limb, mix, moss, nutGrain, nutShell, nutWindow, oakLeaf, onWall, oval, own, paint, polar, ROPE, scales, TAU, toadstool, turned, wavy, type Tone } from './villageKit';
import { barrel, crate, heapIn, jar, lightNut, nut, porch, sack, slice, type NutKind } from './villageBits';

/** The houses of Acornwick: acorns as big as houses, each in its own trade. The door looks to +z. */

/** The body of an acorn that stands on its point, `r` wide at its waist (height `waist`), a good piece of it in the ground. */
const bodyAt = (r: number, waist: number) => (y: number): number => { const u = (y - waist) / (y < waist ? waist / 0.72 : waist / 0.40); return r * Math.sqrt(Math.max(0.02, 1 - u * u)); };
function body(b: TownBuilder, rad: (y: number) => number, top: number, c: Tone, ph: number): void {
  const n = b.fine ? 80 : 18, m = b.fine ? 11 : 5;
  turned(b, n, m, (a, t) => { const y = -0.3 + (top + 0.3) * t, R = rad(Math.max(0, y)) * (y < 0 ? 1 + y * 0.1 : 1) * (1 + 0.006 * wavy(a, 11, ph)); return polar(a, R, y); }, nutShell(b, c), (a, t) => { const k = nutGrain(a, 0.2 + t * 0.8, ph), pale = Math.max(0, 1 - Math.abs(t - 0.42) / 0.4) * 0.12, foot = 0.62 + 0.38 * Math.min(1, t * 5); return [k * foot * (1 + pale), k * foot * (1 + pale * 1.3), k * foot * (1 + pale * 1.2)]; });
}
/** Healer Linden's: an acorn that stands as straight as a candle. */
function healer(b: TownBuilder, h: number, c: Tone): void {
  const R = 3.18, rad = bodyAt(R, h * 0.38), rim = h * 0.60, top = h * 0.93, cr = R * 1.15;
  body(b, rad, rim + 0.35, c, 1.3); cup(b, cr, rim, top, CUP, { moss: 0.10, stem: 0.24, weather: 0.45 });
  porch(b, 1.02, 3.62, 1.5, [0.10, 0.22, 0.13]);
  for (const s of [-1, 1]) onWall(b, rad, s * 0.86, 3.05, () => nutWindow(b, 0.46, bark(b, 1.6, 0.05), { curtain: [[0.60, 0.56, 0.46], [0.16, 0.34, 0.20]], sill: false }), 0.02);
  onWall(b, rad, 0, 4.1, () => nutWindow(b, 0.36, bark(b, 1.6, 0.05)), 0.02); for (const a of [2.3, -2.4]) onWall(b, rad, a, 2.8, () => nutWindow(b, 0.44, bark(b, 1.6, 0.05)), 0.02);
  // what grows in the forest hangs under the rim to dry
  const kinds: [Tone, Tone | undefined][] = [[[0.16, 0.25, 0.07], [0.42, 0.22, 0.50]], [[0.24, 0.24, 0.10], [0.66, 0.44, 0.08]], [[0.12, 0.22, 0.10], undefined], [[0.22, 0.20, 0.08], [0.62, 0.20, 0.16]], [[0.15, 0.24, 0.12], [0.66, 0.60, 0.46]]];
  for (let i = 0; i < 12; i++) { const a = -1.32 + (i / 11) * 2.64; if (Math.abs(a) < 0.15) continue; const p = polar(a, cr * 0.945, rim - 0.36), [g, f] = kinds[i % 5]; b.moved(p.x, p.y, p.z, a, () => herbs(b, 0.42 + 0.16 * ((i * 0.37) % 1), g, f)); }
  // the sign: a leaf, and on it what every healer has on the sign
  b.moved(2.95, 0, 3.2, 0, () => { healerSign(b, 2.35, 0.42); for (const s of [0, Math.PI]) b.moved(0, 2.35, 0, s, () => { b.within(new THREE.Matrix4().makeRotationZ(-0.62).setPosition(-0.02, -0.02, 0), () => { const line: [number, number][] = [[-0.40, 0.02], [-0.29, 0.05], [-0.23, 0.20], [-0.13, 0.155], [-0.02, 0.28], [0.08, 0.19], [0.18, 0.24], [0.26, 0.13], [0.37, 0.0]]; cutout(b, [...line.map(([x, y]) => [x, -y] as [number, number]), ...line.slice(1, -1).reverse()], 0, 0, 0.05, 0.075, paint([0.12, 0.25, 0.055], 0.7)); }); b.wear(paint([0.70, 0.66, 0.56], 0.6)).box(0, 0, 0.080, 0.085, 0.26, 0.016, 'z').box(0, 0, 0.080, 0.26, 0.085, 0.016, 'z'); }); });
  hammock(b, V(-3.62, 0, 1.0), V(-1.75, 0, 3.72));
  for (const [x, z, s] of [[1.75, 3.25, 0.30], [2.0, 2.98, 0.20]] as const) b.moved(x, 0, z, 0, () => toadstool(b, s, [0.52, 0.30, 0.13], false));
  // a mortar and a basket of leaves beside the door
  b.wear(paint([0.30, 0.29, 0.27], 0.8)).lathe(-1.52, 3.95 - 0.45, [[0.13, 0], [0.10, 0.06], [0.19, 0.18], [0.21, 0.34], [0.17, 0.34], [0.10, 0.16]], 12); b.wear(honey(b)).pole(V(-1.55, 0.18, 3.5), V(-1.36, 0.55, 3.46), 0.035, 0.028, 7);
  footMoss(b, rad, 130);
}
/** Moss and a few blades where the shell goes into the ground. */
function footMoss(b: TownBuilder, rad: (y: number) => number, many: number): void { const r = b.rnd; moss(b, many, () => { const a = r() * TAU, y = 0.30 * r() ** 2.4; return [polar(a, rad(y) + 0.02, y), V(Math.sin(a) * 0.8, 0.8, Math.cos(a) * 0.8).normalize()]; }, 1.7); }
/** A hammock of cloth between two forked posts, for tired legs. */
function hammock(b: TownBuilder, p: THREE.Vector3, q: THREE.Vector3): void {
  const d = q.clone().sub(p), long = d.length(), a = Math.atan2(-d.z, d.x);
  b.moved((p.x + q.x) / 2, 0, (p.z + q.z) / 2, a, () => {
    const L = long / 2; for (const s of [-1, 1]) { b.wear(bark(b, 1.5, 0.15)); limb(b, [[s * L, -0.2, 0, 0.085], [s * (L + 0.05), 0.8, 0.02, 0.07], [s * (L + 0.02), 1.42, 0, 0.06], [s * (L + 0.14), 1.72, 0.05, 0.03]], 7, 2); limb(b, [[s * (L + 0.03), 1.25, 0, 0.045], [s * (L - 0.10), 1.48, 0.02, 0.035], [s * (L - 0.12), 1.64, 0.0, 0.02]], 6, 2); }
    const n = b.fine ? 20 : 6, m = b.fine ? 8 : 3, H = 1.34, lie = L * 0.80, y = (x: number): number => H - 0.80 * (1 - (x / L) ** 2), T: Tone[] = [[0.62, 0.55, 0.42], [0.16, 0.36, 0.30], [0.62, 0.55, 0.42], [0.55, 0.24, 0.10]];
    b.cloth(Array.from({ length: n + 1 }, (_, i) => { const x = -lie + (2 * lie * i) / n, w = 0.36 * (1 - 0.35 * Math.abs(x / lie) ** 4); return Array.from({ length: m + 1 }, (_v, j) => { const e = (j / m) * 2 - 1; return V(x, y(x) + 0.13 * e * e, e * w); }); }), (i) => dim(T[(i >> (b.fine ? 1 : 0)) % 4], b.fine ? 1 : 1.2), 0.012, () => 1);
    b.wear(ROPE); for (const s of [-1, 1]) for (let k = 0; k < (b.fine ? 6 : 2); k++) { const e = b.fine ? k / 2.5 - 1 : k * 2 - 1; b.pole(V(s * lie, y(lie) + 0.13 * e * e, e * 0.24), V(s * L * 0.99, H + 0.02, 0), 0.010, 0.010, 4, false); }
    // a cushion at the head of it
    b.wear(paint([0.60, 0.30, 0.12], 0.95)); b.within(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, 0, 0.42)).setPosition(-lie * 0.68, y(lie * 0.68) + 0.10, 0), () => { const g = b.fine ? 12 : 5; hide(b, Array.from({ length: g + 1 }, (_, i) => Array.from({ length: 5 }, (_v, j) => { const w = ((i % g) / g) * TAU, t = (j / 4) * Math.PI; return V(-Math.sin(w) * Math.sin(t) * 0.20 * (1 + 0.2 * Math.abs(Math.sin(2 * w))), -Math.cos(t) * 0.075, Math.cos(w) * Math.sin(t) * 0.27 * (1 + 0.2 * Math.abs(Math.sin(2 * w)))); })), paint([0.60, 0.30, 0.12], 0.95)); });
  });
}

/** Trader Cob's: an acorn that lies on its side, its cup to the street, and in the cup a shop. */
function shop(b: TownBuilder, w: number, deep: number, h: number, c: Tone): void {
  const R = h * 0.5, cy = R * 0.93, z1 = deep / 2 - 0.35, ry = R * 0.99;
  // the nut behind: its axis along z, its point to the back
  const axis = new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, cy, 0), L = deep * 0.52 + z1 - 1.0, prof = (t: number): number => ry * 0.94 * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.18) / 0.82) ** 2.3));
  b.within(axis, () => { // here y runs to the back
    const Y0 = -(z1 - 0.9), n = b.fine ? 72 : 16, m = b.fine ? 11 : 5;
    turned(b, n, m, (a, t) => { const s = 1 - (1 - t) ** 1.25; return polar(a, Math.max(0.02, prof(s) * (1 + 0.006 * wavy(a, 11, 2))), Y0 + L * s); }, nutShell(b, c), (a, t) => nutGrain(a, 1 - t, 2.2) * 1.02);
    b.wear(nutShell(b, c, 0.7)).lathe(0, 0, [[0.10, Y0 + L - 0.02], [0.05, Y0 + L + 0.16], [0.001, Y0 + L + 0.34]], 8);
    // the cup, open at the front: from the hole to the rim that holds the nut
    const at = (a: number, q: number): THREE.Vector3 => { const e = 0.02 + q * 0.80; return polar(-a, ry * 1.05 * Math.cos(e) ** 0.9, -z1 + 1.9 - 2.56 * Math.sin(e) ** 0.95); };
    turned(b, b.fine ? 46 : 18, b.fine ? 8 : 4, at, { layer: PLAIN, tint: dim(CUP, b.fine ? 0.34 : 0.62), rough: 0.95, weather: 0.1 });
    scales(b, at, b.fine ? 8 : 4, 0.66, CUP, { to: 0.84, moss: 0.05, weather: 0.12 });
  });
  // the opening: a hoop of bark, and a room behind it
  const hole = ry * 0.72, zf = z1 - 0.02, yo = cy + 0.05;
  b.moved(0, yo, zf, 0, () => hoop(b, hole, 0.24, bark(b, 1.7, 0.06), 0));
  const back = zf - 1.75; b.moved(0, yo, 0, 0, () => {
    const n = b.fine ? 30 : 12; hide(b, Array.from({ length: n + 1 }, (_, i) => { const a = -((i % n) / n) * TAU; return [0, 1].map((t) => V(Math.sin(a) * hole * (1 - 0.06 * t), Math.cos(a) * hole * (1 - 0.06 * t), zf - t * 1.75)); }), { layer: PLAIN, tint: [0.62, 0.34, 0.135], rough: 0.85, weather: 0 }, (_i, j) => (j ? 0.42 : 1));
    disc(b, hole * 0.95, back, { layer: PLAIN, tint: [0.36, 0.18, 0.066], rough: 0.9, weather: 0 }, false, 30);
    b.panes.push({ at: b.world(V(0, 0.5, zf)), before: b.world(V(0, 0.5, zf + 1)), lit: 1.5 });
  });
  shelves(b, yo, back, hole); lightNut(b, -0.95, yo + hole * 0.60, zf - 0.55, 0.17, yo + hole * 0.80); lightNut(b, 0.95, yo + hole * 0.60, zf - 0.55, 0.17, yo + hole * 0.80);
  // the counter: a plank on two stumps, scales, a bell, bowls of nuts
  const cz = zf + 0.10, cw = hole * 2.0; b.wear(honey(b, 1.15)).box(0, 1.02, cz, cw + 0.5, 0.10, 0.74); for (let i = 0; i < (b.fine ? 11 : 1); i++) { const m = b.fine ? 11 : 1, bw = (cw + 0.1) / m; b.wear(board(b, [0.46, 0.26, 0.105])).box(-cw / 2 - 0.05 + bw * (i + 0.5), 0.48, cz + 0.22, bw - (b.fine ? 0.012 : 0), 0.98, 0.05, 'z'); }
  for (const s of [-1, 1]) { b.wear(bark(b, 1.4, 0.2)); limb(b, [[s * (cw / 2 + 0.16), -0.1, cz + 0.10, 0.27], [s * (cw / 2 + 0.16), 0.5, cz + 0.10, 0.21], [s * (cw / 2 + 0.16), 0.98, cz + 0.10, 0.23]], 10, 2); }
  const bowls: NutKind[] = ['hazel', 'chestnut', 'walnut', 'acorn']; bowls.forEach((kind, i) => { const x = -1.72 + i * 0.62 + (i > 1 ? 1.0 : 0); b.wear(paint([[0.16, 0.30, 0.34], [0.52, 0.42, 0.26], [0.42, 0.13, 0.07], [0.24, 0.30, 0.13]][i] as Tone, 0.5)).lathe(x, cz + 0.05, [[0.12, 1.07], [0.24, 1.19], [0.27, 1.27], [0.24, 1.27], [0.14, 1.15]], 14); for (let k = 0; k < (b.fine ? 7 : 2); k++) { const a = k * 2.4, q = 0.16 * Math.sqrt(k / 7); b.moved(x + Math.sin(a) * q, 1.235 + (0.16 - q) * 0.4, cz + 0.05 + Math.cos(a) * q, a, () => nut(b, kind, b.fine ? 0.062 : 0.09, 0.9)); } });
  balance(b, 0, 1.07, cz + 0.02);
  // the awning
  b.moved(0, 0, 0, 0, () => { const x = hole * 1.12; awning(b, -x, x, zf + 0.02, yo + hole * 0.98, zf + 1.45, yo + hole * 0.52, [0.46, 0.10, 0.045]); for (const s of [-1, 1]) { b.wear(bark(b, 1.7, 0.1)); limb(b, [[s * x * 0.98, yo + hole * 0.55, zf + 1.40, 0.035], [s * x * 0.99, yo + hole * 0.42, zf + 0.75, 0.05], [s * x * 0.93, yo + hole * 0.12, zf + 0.08, 0.055]], 7, 3); } });
  // left and right of the shop: what did not fit in
  const sx = w / 2 - 0.62; crate(b, -sx, z1 - 0.15, 0, 1.0, 0.52, 0.8, 0.1, [0.20, 0.11, 0.05]); crate(b, -sx - 0.02, z1 - 0.22, 0.54, 0.86, 0.46, 0.68, -0.16, [0.30, 0.16, 0.06]); heapIn(b, -sx - 0.02, 0.54 + 0.36, z1 - 0.22, 0.32, 0.24, 'chestnut');
  sack(b, -sx + 0.05, z1 - 1.35, 0.92, 'hazel'); sack(b, sx - 0.05, z1 - 0.10, 0.98, 'walnut', 1.1); sack(b, sx + 0.12, z1 - 1.12, 0.86, 'acorn', 0.9); barrel(b, sx - 0.35, z1 - 2.15, 0.44, 1.05);
  // the price list: a slate with small pictures
  b.moved(w / 2 - 0.30, 0, z1 + 0.52, -0.35, () => { b.wear(honey(b)); for (const s of [-1, 1]) b.pole(V(s * 0.30, 0, 0.12), V(s * 0.24, 1.12, -0.06), 0.028, 0.024, 6).pole(V(s * 0.28, 0, -0.32), V(s * 0.24, 1.10, -0.06), 0.026, 0.022, 6); b.within(new THREE.Matrix4().makeRotationX(-0.16).setPosition(0, 0.68, 0.04), () => { b.wear(paint([0.045, 0.055, 0.05], 0.85)).box(0, 0, 0, 0.56, 0.66, 0.03); b.wear(paint([0.66, 0.62, 0.52], 0.95)); for (let k = 0; k < 4; k++) { const y = 0.22 - k * 0.145; cutout(b, oval(-0.17, y, 0.045, 0.036 + 0.01 * (k % 2), 8), -0.17, y, 0.012, 0.018, paint([[0.55, 0.36, 0.16], [0.42, 0.16, 0.07], [0.60, 0.46, 0.26], [0.50, 0.34, 0.12]][k] as Tone, 0.9)); b.wear(paint([0.66, 0.62, 0.52], 0.95)); for (let i = 0; i <= k % 3; i++) b.box(0.02 + i * 0.08, y, 0.017, 0.045, 0.05, 0.004, 'z'); } }); });
}
/** Scales with two pans: a hazelnut weighs exactly as much as a hazelnut. */
function balance(b: TownBuilder, x: number, y: number, z: number): void {
  b.wear(BRASS).lathe(x, z, [[0.13, y], [0.11, y + 0.03], [0.025, y + 0.06], [0.020, y + 0.46], [0.035, y + 0.49], [0.001, y + 0.52]], 12).pole(V(x - 0.30, y + 0.40, z), V(x + 0.30, y + 0.46, z), 0.012, 0.012, 6);
  for (const s of [-1, 1]) { const q = y + 0.43 + s * 0.03, low = q - 0.26; for (let i = 0; i < 3; i++) { const a = i * 2.1; b.pole(V(x + s * 0.30, q, z), V(x + s * 0.30 + Math.sin(a) * 0.10, low, z + Math.cos(a) * 0.10), 0.005, 0.005, 3, false); } b.wear(BRASS).lathe(x + s * 0.30, z, [[0.001, low - 0.035], [0.08, low - 0.02], [0.12, low + 0.01], [0.08, low - 0.01], [0.001, low - 0.022]], 12); b.moved(x + s * 0.30, low, z, 0, () => nut(b, 'hazel', 0.045, 0)); b.wear(BRASS); }
}
/** Shelves in a round room: jars, nuts in rows, boxes, a clock that is a nut. */
function shelves(b: TownBuilder, cy: number, z: number, R: number): void {
  const T: Tone[] = [[0.68, 0.34, 0.07], [0.46, 0.15, 0.07], [0.62, 0.48, 0.24], [0.27, 0.40, 0.11], [0.72, 0.44, 0.11], [0.52, 0.07, 0.10]], L: Tone[] = [[0.52, 0.09, 0.06], [0.62, 0.56, 0.44], [0.10, 0.26, 0.28], [0.60, 0.40, 0.08]], kinds: NutKind[] = ['acorn', 'chestnut', 'hazel', 'walnut'];
  let n = 0; for (const y of [-1.14, -0.52, 0.10, 0.72, 1.30]) {
    const half = Math.sqrt(Math.max(0, R * R * 0.86 - (y + 0.2) ** 2)); if (half < 0.5) continue;
    b.wear(honey(b, 1.35)).box(0, cy + y, z + 0.19, half * 2, 0.05, 0.38); let x = -half + 0.18;
    while (x < half - 0.12) { const k = n++ % 7, s = 0.10 + 0.03 * b.rnd(), room = Math.min(0.44, Math.sqrt(Math.max(0.01, R * R * 0.86 - x * x)) - y - 0.05); if (room < 0.22) { x += 0.2; continue; }
      if (k === 2 || k === 5) { b.moved(x + 0.06, cy + y + 0.025, z + 0.22, b.rnd() * 6, () => b.moved(0, 0.12, 0, 0, () => nut(b, kinds[n % 4], 0.13, 0))); x += 0.38; }
      else if (k === 4) { b.wear(board(b, T[n % 6], 1)).box(x + 0.10, cy + y + 0.12, z + 0.2, 0.30, 0.19, 0.24); b.wear(paint(L[n % 4], 0.9)).box(x + 0.10, cy + y + 0.12, z + 0.325, 0.12, 0.10, 0.006); x += 0.40; }
      else { jar(b, x, cy + y + 0.025, z + 0.2, s, Math.min(room * 0.86, 0.24 + b.rnd() * 0.13), T[n % 6], L[(n * 3) % 4]); x += s * 2.4; } if (!b.fine) x += 0.40; }
  }
}

/** Nut Roaster Praline's: an acorn that has leaned over to the side its chimney pulls to. */
function roaster(b: TownBuilder, h: number, paintOf: Tone): void {
  const c = mix(paintOf, [0.60, 0.215, 0.060], 0.50);
  const R = 3.0, rad = bodyAt(R, h * 0.40), rim = h * 0.60, top = h * 0.93, cr = R * 1.13, lean = new THREE.Matrix4().makeRotationZ(-0.075).setPosition(0.12, -0.12, 0);
  b.within(lean, () => { body(b, rad, rim + 0.35, c, 4.1); cup(b, cr, rim, top, mix(CUP, [0.36, 0.20, 0.10], 0.5), { stem: 0, moss: 0.02, weather: 0.32 }); for (const a of [-0.95, 0.80, 2.5, -2.3]) onWall(b, rad, a, 2.55, () => nutWindow(b, 0.42, bark(b, 1.6, 0.05), { curtain: Math.abs(a) < 1 ? [[0.55, 0.12, 0.05], [0.62, 0.55, 0.42]] : undefined }), 0.02); });
  porch(b, 0.98, 3.5, 1.5, [0.36, 0.12, 0.05]);
  // the chimney: field stone below, clay pipes on top that never met quite straight; nothing burns when Praline is out here
  const pipe: [number, number, number, number][] = [[-1.35, h * 0.62, -0.9, 0.46], [-1.55, h * 0.92, -0.95, 0.40]]; b.wear({ layer: FIELD, metres: 1.6, tint: [0.86, 0.72, 0.60], weather: 0.3 }); limb(b, pipe, 12, 3);
  const clay: Tone = [0.40, 0.165, 0.080], at: [number, number, number][] = [[-1.55, h * 0.90, -0.95], [-1.50, h * 1.02, -0.93], [-1.22, h * 1.10, -0.90], [-1.16, h * 1.22, -0.9]]; for (let i = 0; i < 3; i++) { const p = V(...at[i]), q = V(...at[i + 1]), d = q.clone().sub(p).normalize(); b.wear(paint(dim(clay, 0.85 + 0.14 * i), 0.85)).pole(p.clone().addScaledVector(d, -0.06), q.clone().addScaledVector(d, 0.05), 0.33 - i * 0.03, 0.30 - i * 0.03, 14, false); b.wear(paint(dim(clay, 1.2), 0.85)).pole(q.clone().addScaledVector(d, -0.05), q.clone().addScaledVector(d, 0.07), 0.36 - i * 0.03, 0.36 - i * 0.03, 14); }
  { const [x, y, z] = at[3]; b.moved(x, 0, z, 0, () => { b.wear(DARK).lathe(0, 0, [[0.23, y + 0.082], [0.001, y + 0.083]], 12); b.wear(COPPER).lathe(0, 0, [[0.42, y + 0.30], [0.22, y + 0.46], [0.001, y + 0.54]], 14); for (let i = 0; i < 3; i++) { const a = i * 2.1; b.pole(polar(a, 0.26, y + 0.05), polar(a, 0.30, y + 0.35), 0.018, 0.018, 5, false); } }); }
  // the roasting place: a hearth of clay and stones, embers, and the great copper pan
  b.moved(2.72, 0, 2.95, -0.18, () => {
    const s = 0.80, n = b.fine ? 26 : 10; turned(b, n, b.fine ? 6 : 3, (a, t) => polar(a, s * (1.02 - 0.18 * t) * (1 + 0.03 * wavy(a, 4)), 0.80 * t - 0.04), { layer: PLASTER, metres: 2.4, tint: [0.98, 0.66, 0.42], rough: 0.95, weather: 0.12 }, (_a, t) => 0.75 + 0.3 * t);
    b.wear({ layer: FIELD, metres: 1.4, tint: [0.80, 0.68, 0.58], weather: 0.15 }).lathe(0, 0, [[s * 1.12, -0.05], [s * 1.10, 0.16], [s * 1.0, 0.20]], 16);
    b.moved(0, 0, s * 0.90, 0, () => { cutout(b, Array.from({ length: 13 }, (_, i): [number, number] => { const a = (i / 12) * Math.PI; return [Math.cos(a) * 0.30, 0.14 + Math.sin(a) * 0.30]; }), 0, 0.22, -0.1, 0.08, paint([0.030, 0.016, 0.010], 1)); b.wear({ layer: EMBER, tint: [0.75, 0.16, 0.025], weather: 0 }); for (let i = 0; i < (b.fine ? 7 : 3); i++) b.box(-0.19 + i * (b.fine ? 0.065 : 0.17), 0.18 + 0.025 * (i % 2), 0.10, 0.075, 0.06, 0.05); });
    b.moved(0, 0.80, 0, 0, () => { b.wear(COPPER).lathe(0, 0, [[0.30, 0.0], [0.62, 0.05], [0.84, 0.20], [0.90, 0.32], [0.93, 0.33], [0.90, 0.35], [0.84, 0.31]], 30); b.wear(paint([0.34, 0.12, 0.055], 0.55)).lathe(0, 0, [[0.84, 0.30], [0.74, 0.17], [0.4, 0.15], [0.001, 0.15]], 26); for (const e of [-1, 1]) b.wear(BRASS).pole(V(e * 0.90, 0.27, -0.12), V(e * 1.05, 0.33, -0.10), 0.022, 0.022, 6).pole(V(e * 1.05, 0.33, -0.12), V(e * 1.05, 0.33, 0.12), 0.026, 0.026, 6).pole(V(e * 0.90, 0.27, 0.12), V(e * 1.05, 0.33, 0.10), 0.022, 0.022, 6); const m = b.fine ? 26 : 9; for (let i = 0; i < m; i++) { const a = i * 2.4, q = 0.66 * Math.sqrt((i + 0.4) / m); b.moved(Math.sin(a) * q, 0.21 + 0.06 * (1 - q) + 0.03 * b.rnd(), Math.cos(a) * q, a, () => nut(b, i % 5 === 0 ? 'hazel' : 'chestnut', b.fine ? 0.086 : 0.15, b.rnd() * 2, 0.8)); }
      // her spoon, longer than she is
      b.wear(honey(b, 1.2)); limb(b, [[-0.28, 0.22, 0.05, 0.075], [-0.38, 0.30, 0.10, 0.030], [-0.92, 0.86, 0.30, 0.028], [-1.12, 1.08, 0.38, 0.034]], 7, 2); });
  });
  // a table of a slice of wood with paper bags, and sacks
  b.moved(-2.55, 0, 2.98, 0, () => { b.wear(bark(b, 1.3)); limb(b, [[0, -0.05, 0, 0.24], [0, 0.35, 0, 0.16], [0, 0.66, 0, 0.22]], 9, 2); b.moved(0, 0.62, 0, 0, () => slice(b, 0, 0, 0.62, 0.10)); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, q = i === 5 ? 0 : 0.40; b.moved(Math.sin(a) * q, 0.72, Math.cos(a) * q, a * 1.7, () => paperBag(b, 0.115 + 0.02 * (i % 2), i)); } });
  sack(b, -3.12, 1.80, 0.80, 'chestnut'); sack(b, -3.28, 1.02, 0.66, 'hazel', 0.85);
  footMoss(b, rad, 90);
}
/** A cone of striped paper with roasted nuts in it. */
function paperBag(b: TownBuilder, r: number, i: number): void {
  const n = b.fine ? 16 : 6, h = r * 2.7, S: Tone[] = [[0.68, 0.62, 0.50], i % 2 ? [0.55, 0.10, 0.06] : [0.10, 0.28, 0.32]]; for (let k = 0; k < n; k++) { const a = (k / n) * TAU, e = ((k + 1) / n) * TAU, z = (t: number): number => h + (t % 2 ? 0.018 : 0); b.wear(paint(S[(k >> (b.fine ? 1 : 0)) % 2], 0.9)); b.quad(polar(a, r * 0.62, 0), polar(e, r * 0.62, 0), polar(e, r, z(k + 1)), polar(a, r, z(k))); }
  b.wear(DARK).lathe(0, 0, [[r * 0.97, h * 0.92], [0.001, h * 0.94]], 8); for (let k = 0; k < (b.fine ? 4 : 1); k++) { const a = k * 2.4, q = r * 0.6 * Math.sqrt(k / 4); b.moved(Math.sin(a) * q, h * 0.97, Math.cos(a) * q, a, () => nut(b, 'chestnut', r * 0.42, b.rnd(), 0.8)); }
}

/** Great-Aunt Filberta's: an acorn so old that it has sprouted. She lives under the tree that comes out of it. */
function elder(b: TownBuilder, h: number, c: Tone): void {
  const R = 2.98, rad = bodyAt(R, h * 0.38), rim = h * 0.57, top = h * 0.86, cr = R * 1.15, r = own(b), at = cupAt(cr, rim, top);
  body(b, rad, rim + 0.35, mix(c, [0.34, 0.20, 0.10], 0.40), 6.0); cup(b, cr, rim, top, mix(CUP, [0.20, 0.17, 0.10], 0.5), { stem: 0, moss: 0.42, weather: 0.62 });
  // cracks in the shell
  b.wear(paint([0.060, 0.036, 0.018], 0.95)); for (const [a0, y0, m] of [[1.35, rim - 0.2, 6], [-1.7, rim - 0.1, 8], [2.6, rim, 7]] as const) { let a: number = a0, y: number = y0, p = polar(a, rad(y) + 0.004, y); for (let k = 0; k < m; k++) { a += (k % 2 ? 1 : -1) * (0.04 + r() * 0.05); y -= 0.26 + r() * 0.2; const q = polar(a, rad(y) + 0.004, y); b.pole(p, q, 0.030 * (1 - k / m) + 0.008, 0.030 * (1 - (k + 1) / m) + 0.006, 4, false); p = q; } }
  porch(b, 0.96, 3.42, 1.45, [0.24, 0.10, 0.24]);
  const wool: Tone[] = [[0.62, 0.55, 0.42], [0.42, 0.12, 0.28], [0.62, 0.55, 0.42], [0.56, 0.32, 0.06], [0.18, 0.28, 0.36]];
  for (const s of [-1, 1]) onWall(b, rad, s * 0.90, 2.7, () => nutWindow(b, 0.48, bark(b, 1.5, 0.1), { curtain: wool }), 0.02); onWall(b, rad, 0, 3.62, () => nutWindow(b, 0.34, bark(b, 1.5, 0.1), { curtain: wool }), 0.02); for (const a of [2.35, -2.5]) onWall(b, rad, a, 2.5, () => nutWindow(b, 0.42, bark(b, 1.5, 0.1)), 0.02);
  // the young oak: roots that hold on to the roof, a trunk with a bend in it, four boughs, leaves
  const foot = V(0.1, top - 0.15, -0.1), n = 5; b.wear(bark(b, 1.35, 0.3)); limb(b, [[foot.x, foot.y - 0.5, foot.z, 0.50], [foot.x + 0.02, foot.y + 0.35, foot.z, 0.34], [foot.x - 0.16, foot.y + 1.05, foot.z + 0.05, 0.27], [foot.x + 0.05, foot.y + 1.75, foot.z, 0.22]], 11, 3);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.5, w = a + 0.35 * (r() - 0.5), q = [0.93, 0.78, 0.58, 0.36].map((v) => at(a + (w - a) * (1 - v) * 2, v)); b.wear(bark(b, 1.25, 0.35)); limb(b, [[foot.x + Math.sin(a) * 0.12, foot.y + 0.34, foot.z + Math.cos(a) * 0.12, 0.17], ...q.map((p, k) => [p.x, p.y + 0.05, p.z, 0.15 - 0.036 * k] as [number, number, number, number])], 7, 2); }
  const crown = V(foot.x + 0.05, foot.y + 1.7, foot.z), blobs: [THREE.Vector3, number][] = [[V(0.1, 1.55, 0), 1.05], [V(1.15, 0.85, 0.35), 0.90], [V(-1.15, 0.95, 0.25), 0.92], [V(0.15, 0.80, -1.10), 0.88], [V(-0.1, 0.75, 1.05), 0.84]];
  for (const [d, s] of blobs) { b.wear(bark(b, 1.3, 0.15)); limb(b, [[crown.x, crown.y - 0.25, crown.z, 0.17], [crown.x + d.x * 0.35, crown.y + d.y * 0.42, crown.z + d.z * 0.35, 0.11], [crown.x + d.x * 0.9, crown.y + d.y * 0.92, crown.z + d.z * 0.9, 0.045]], 7, 3);
    const m = b.fine ? 64 : 22; for (let k = 0; k < m; k++) { const t = 1 - (1.75 * (k + 0.5)) / m, a = k * 2.4 + b.rnd() * 0.5, q = Math.sqrt(Math.max(0, 1 - t * t)), out = V(Math.sin(a) * q, t, Math.cos(a) * q), p = crown.clone().add(d).addScaledVector(out, s * (0.62 + 0.34 * b.rnd())), dir = out.clone().multiplyScalar(0.7).add(V((b.rnd() - 0.5) * 1.2, -0.15 - 0.5 * b.rnd(), (b.rnd() - 0.5) * 1.2)).normalize(), nn = out.clone().add(V(0, 0.75, 0)).normalize(); nn.addScaledVector(dir, -nn.dot(dir)).normalize(); oakLeaf(b, p, dir, nn, (b.fine ? 0.52 : 0.92) * (0.8 + 0.4 * b.rnd()), dim(mix(GREENS[Math.floor(b.rnd() * 3)], GREENS[3], 0.35 * b.rnd() + (t > 0.3 ? 0.2 : 0)), 0.75 + 0.5 * (t + 1) / 2)); } }
  // moss on the roof and at the foot
  for (let i = 0; i < (b.fine ? 6 : 4); i++) { const a = i * 2.4 + 0.4, q = 0.20 + 0.62 * ((i * 0.618) % 1), p = at(a, q), nn = V(Math.sin(a) * Math.cos(q * 1.57), Math.sin(q * 1.57) + 0.2, Math.cos(a) * Math.cos(q * 1.57)).normalize(); b.within(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), nn)).setPosition(p.addScaledVector(nn, 0.10)), () => cushion(b, 0.42 + 0.22 * ((i * 0.37) % 1), 0.34)); }
  footMoss(b, rad, 240); for (const [x, z, s] of [[2.0, 2.72, 0.36], [2.28, 2.45, 0.24], [1.72, 2.98, 0.20]] as const) b.moved(x, 0, z, 0, () => toadstool(b, s, [0.44, 0.075, 0.035]));
  b.moved(-2.62, 0, 2.78, 0.42, () => rockingChair(b));
}
/** A rocking chair of bent twigs, a blanket over its back and the knitting on the seat. */
function rockingChair(b: TownBuilder): void {
  b.wear(bark(b, 1.7, 0.04)); for (const s of [-1, 1]) { limb(b, Array.from({ length: 7 }, (_, i) => { const t = i / 6 - 0.5; return [s * 0.32, 0.045 + 0.62 * t * t, 0.06 + t * 1.16, 0.030] as [number, number, number, number]; }), 6, 2); b.pole(V(s * 0.32, 0.06, 0.34), V(s * 0.30, 0.74, 0.32), 0.030, 0.026, 7); limb(b, [[s * 0.32, 0.08, -0.24, 0.030], [s * 0.30, 0.55, -0.24, 0.030], [s * 0.28, 1.05, -0.40, 0.028], [s * 0.20, 1.42, -0.52, 0.026], [0, 1.52, -0.55, 0.026]], 7, 3); limb(b, [[s * 0.30, 0.76, 0.36, 0.030], [s * 0.35, 0.78, 0.02, 0.030], [s * 0.29, 0.80, -0.30, 0.028]], 6, 2); }
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.10; b.pole(V(x, 0.48, -0.24), V(x * 0.9, 1.44 - Math.abs(x) * 0.4, -0.53), 0.013, 0.012, 5, false); } b.wear(honey(b, 1.1)).box(0, 0.46, 0.04, 0.64, 0.05, 0.62);
  const wool: Tone[] = [[0.44, 0.12, 0.28], [0.62, 0.55, 0.42], [0.18, 0.28, 0.36], [0.56, 0.32, 0.06]], n = b.fine ? 12 : 4, m = b.fine ? 12 : 4; // the blanket
  b.cloth(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_v, j) => { const x = (i / n - 0.5) * 0.52, t = j / m; return t < 0.5 ? V(x, 0.78 + t * 1.34, -0.265 - t * 0.44) : V(x, 1.45 - (t - 0.5) * 1.5, -0.545 - 0.07 * Math.sin((t - 0.5) * 6)); })), (_i, j) => wool[(b.fine ? j >> 1 : j) % 4], 0.006, () => 1);
  b.wear(paint(wool[3], 0.97)); ball(b, 0.12, 0.60, 0.10, 0.12, 12); b.wear(honey(b, 1.4)).pole(V(-0.02, 0.64, 0.02), V(0.30, 0.70, 0.18), 0.010, 0.010, 4).pole(V(0.26, 0.64, 0.0), V(0.0, 0.72, 0.20), 0.010, 0.010, 4); b.wear(paint(wool[0], 0.97)).box(-0.14, 0.505, 0.14, 0.22, 0.04, 0.26);
}

/** A house in an acorn. Its door looks to +z; seen from there it is `house.d` wide and `house.w` deep. */
export function acornHouse(b: TownBuilder, house: AcornHouse): void {
  const c = tone(house.paint);
  if (house.kind === 'healer') healer(b, house.h, c); else if (house.kind === 'shop') shop(b, house.d, house.w, house.h, c); else if (house.kind === 'roaster') roaster(b, house.h, c); else elder(b, house.h, c);
}

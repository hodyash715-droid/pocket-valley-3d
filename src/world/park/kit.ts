import * as THREE from 'three';
import { paint } from '../clockwork/kit';
import type { Tone } from '../desert/structures';
import { V, type Look, type TownBuilder } from '../town/craft';
import { BOARDS, OAK, OPAL, PLAIN, townLight } from '../town/surfaces';

/** What everything in Merrymoor is put together from: faded show colours, gold, stripes, limbs of carved wood and coloured bulbs. */

export const TAU = Math.PI * 2;
export const RED: Tone = [0.40, 0.030, 0.026], CREAM: Tone = [0.62, 0.55, 0.42], TEAL: Tone = [0.028, 0.19, 0.18], BLUE: Tone = [0.045, 0.12, 0.33], GOLDEN: Tone = [0.60, 0.35, 0.05], PINK: Tone = [0.52, 0.13, 0.20], VIOLET: Tone = [0.13, 0.045, 0.24], GREEN: Tone = [0.06, 0.21, 0.065];
export const SHOW: readonly Tone[] = [RED, BLUE, GOLDEN, TEAL, PINK, VIOLET];
export const GOLD: Look = { layer: PLAIN, tint: [0.74, 0.45, 0.12], rough: 0.32, weather: 0 };
export const BLACK: Look = { layer: PLAIN, tint: [0.018, 0.017, 0.020], rough: 0.55, weather: 0 };
export const MIRROR: Look = { layer: PLAIN, tint: [0.50, 0.58, 0.63], rough: 0.06, weather: 0 };
export const ROPE: Look = { layer: PLAIN, tint: [0.36, 0.27, 0.15], rough: 0.95, weather: 0 };
/** Painted wood that has stood outside for a long time. */
export const old = (c: Tone, k = 1): Look => ({ layer: BOARDS, metres: 1.8, tint: [c[0] * 3.1 * k, c[1] * 4.1 * k, c[2] * 5.6 * k], weather: 0.14, rough: 0.7 });
export const planks = (b: TownBuilder, k = 1): Look => { const v = k * (0.80 + b.rnd() * 0.36); return { layer: OAK, tint: [0.92 * v, 0.80 * v, 0.70 * v], weather: 0.12 }; };
export const lit = (c: Tone, k = 0.8): Look => ({ layer: OPAL, tint: c, rough: k, weather: 0 });
export const shiny = (c: Tone, k = 1): Look => paint([c[0] * k, c[1] * k, c[2] * k], 0.42);

/** Does something at `n` places round a circle; every place looks outwards (+z). */
export const round = (b: TownBuilder, r: number, n: number, fn: (a: number, i: number) => void, from = 0): void => {
  for (let i = 0; i < n; i++) { const a = from + (i / n) * TAU; b.within(new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, 0, r)), () => fn(a, i)); }
};
export const polar = (a: number, r: number, y: number): THREE.Vector3 => V(Math.sin(a) * r, y, Math.cos(a) * r);
export function ball(b: TownBuilder, x: number, y: number, z: number, r: number, sides = 12, flat = 1): void {
  const n = b.fine ? 7 : 4;
  b.moved(x, 0, z, 0, () => { b.lathe(0, 0, Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [Math.max(0.001, Math.sin(a) * r), y - Math.cos(a) * r * flat] as [number, number]; }), sides); });
}
/** A ball at the end of a gold pin. */
export function finial(b: TownBuilder, x: number, y: number, z: number, s: number): void {
  b.moved(x, y, z, 0, () => { b.wear(GOLD).lathe(0, 0, [[0.10 * s, 0], [0.05 * s, 0.10 * s], [0.04 * s, 0.24 * s], [0.15 * s, 0.34 * s], [0.18 * s, 0.46 * s], [0.13 * s, 0.58 * s], [0.03 * s, 0.68 * s], [0.02 * s, 0.95 * s], [0.001, 1.15 * s]], 10); });
}

/** A smooth carved limb through points with a radius each: [x, y, z, r]. `flat` presses it together across. */
export function limb(b: TownBuilder, nodes: readonly (readonly [number, number, number, number])[], sides = 10, steps = 3, flat = 1): void {
  const at = nodes.map(([x, y, z]) => V(x, y, z)), curve = new THREE.CatmullRomCurve3(at, false, 'centripetal');
  const n = (nodes.length - 1) * (b.fine ? steps : 1), m = b.fine ? sides : Math.max(5, sides >> 1), rows: THREE.Vector3[][] = Array.from({ length: m + 1 }, () => []);
  const side = V(1, 0, 0), ahead = V(0, 0, 0);
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = curve.getPoint(t); curve.getTangent(t, ahead);
    const k = t * (nodes.length - 1), j = Math.min(nodes.length - 2, Math.floor(k)), s = k - j, e = s * s * (3 - 2 * s), r = nodes[j][3] + (nodes[j + 1][3] - nodes[j][3]) * e;
    const out = side.clone().addScaledVector(ahead, -side.dot(ahead)); if (out.lengthSq() < 0.02) out.set(0, 0, 1).addScaledVector(ahead, -ahead.z); out.normalize();
    const up = out.clone().cross(ahead);
    for (let q = 0; q <= m; q++) { const a = -(q / m) * TAU; rows[q].push(p.clone().addScaledVector(out, Math.cos(a) * r * flat).addScaledVector(up, Math.sin(a) * r)); }
  }
  b.skin(rows);
}

/** A round roof of stripes that sags a little between its ribs: from the rim (r, y) to the point (y + high). */
export function stripedRoof(b: TownBuilder, r: number, y: number, high: number, ribs: number, colours: readonly Tone[], o: { sag?: number; tip?: number; curl?: number; rough?: number } = {}): void {
  const { sag = 0.03, tip = 0.05, curl = 0.35, rough = 0.85 } = o, per = b.fine ? 3 : 1, rise = b.fine ? 9 : 4, n = ribs * per;
  const P = (i: number, j: number): THREE.Vector3 => {
    const a = (i / n) * TAU, t = j / rise, q = r * (1 - t) + tip * t, dip = Math.abs(Math.sin((i / per) * Math.PI));
    return polar(a, q * (1 - sag * 0.4 * dip), y + high * (t * (1 - curl) + curl * t * t) - sag * r * dip * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)));
  };
  for (let k = 0; k < ribs; k++) {
    b.wear(paint(colours[k % colours.length], rough));
    b.skin(Array.from({ length: per + 1 }, (_, i) => Array.from({ length: rise + 1 }, (_, j) => P(k * per + i, j))), 0.3, 0.3);
  }
}
/** Scallops that hang from a round edge, each in its own colour with a gold hem. */
export function valance(b: TownBuilder, r: number, y: number, n: number, drop: number, colours: readonly Tone[]): void {
  const m = b.fine ? 6 : 2;
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * TAU, a1 = ((k + 1) / n) * TAU, foot = (t: number): number => y - drop * (0.45 + 0.55 * Math.sin(Math.PI * t));
    b.wear(paint(colours[k % colours.length], 0.8));
    for (let i = 0; i < m; i++) { const s = i / m, e = (i + 1) / m, A = a0 + (a1 - a0) * s, C = a0 + (a1 - a0) * e; b.quad(polar(A, r, foot(s)), polar(C, r, foot(e)), polar(C, r, y), polar(A, r, y)); b.quad(polar(C, r - 0.02, foot(e)), polar(A, r - 0.02, foot(s)), polar(A, r - 0.02, y), polar(C, r - 0.02, y), 0, 0, 0.6); }
    if (b.fine) { b.wear(GOLD); for (let i = 0; i < m; i++) { const s = i / m, e = (i + 1) / m; b.pole(polar(a0 + (a1 - a0) * s, r + 0.01, foot(s)), polar(a0 + (a1 - a0) * e, r + 0.01, foot(e)), 0.018, 0.018, 4, false); } }
  }
}
/** The same along a straight edge from x0 to x1, looking to +z. */
export function scallops(b: TownBuilder, x0: number, x1: number, y: number, z: number, n: number, drop: number, colours: readonly Tone[]): void {
  const m = b.fine ? 6 : 2, w = (x1 - x0) / n;
  for (let k = 0; k < n; k++) {
    b.wear(paint(colours[k % colours.length], 0.8));
    for (let i = 0; i < m; i++) { const s = i / m, e = (i + 1) / m, X = x0 + (k + s) * w, C = x0 + (k + e) * w, f = (t: number): number => y - drop * (0.45 + 0.55 * Math.sin(Math.PI * t)); b.quad(V(X, f(s), z), V(C, f(e), z), V(C, y, z), V(X, y, z)); b.quad(V(C, f(e), z - 0.02), V(X, f(s), z - 0.02), V(X, y, z - 0.02), V(C, y, z - 0.02)); }
  }
}
/** A flat shape cut out of board, standing in the x-y plane: a star-shaped outline round (cx, cy), from z0 to z1. */
export function cutout(b: TownBuilder, line: readonly (readonly [number, number])[], cx: number, cy: number, z0: number, z1: number, look: Look, back = false): void {
  b.wear(look);
  const n = line.length;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = line[i], [cx1, cy1] = line[(i + 1) % n];
    for (const q of [V(cx, cy, z1), V(ax, ay, z1), V(cx1, cy1, z1)]) b.vertex(q, V(0, 0, 1), q.x, q.y);
    if (back) for (const q of [V(cx, cy, z0), V(cx1, cy1, z0), V(ax, ay, z0)]) b.vertex(q, V(0, 0, -1), q.x, q.y);
    b.quad(V(ax, ay, z1), V(ax, ay, z0), V(cx1, cy1, z0), V(cx1, cy1, z1), 0, 0, 0.8);
  }
}
export const oval = (cx: number, cy: number, rx: number, ry: number, n = 20, tilt = 0): [number, number][] => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry; return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]; });
export const star = (cx: number, cy: number, r: number, points = 5, inner = 0.42, turn = 0): [number, number][] => Array.from({ length: points * 2 }, (_, i) => { const a = Math.PI / 2 + turn + (i / (points * 2)) * TAU, q = i % 2 ? r * inner : r; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; });

/** A pole with a spiral stripe, like a stick of rock. */
export function stickOfRock(b: TownBuilder, h: number, r: number, a: Tone = RED, c: Tone = CREAM, y0 = 0, turns = h * 0.9): void {
  const n = b.fine ? 12 : 6, m = Math.max(Math.ceil(turns * (b.fine ? 14 : 6)), 3), turn = (turns * TAU) / m;
  for (let i = 0; i < n; i++) {
    b.wear(shiny(i < n / 2 ? a : c));
    for (let j = 0; j < m; j++) {
      const A = (i / n) * TAU + j * turn, C = ((i + 1) / n) * TAU + j * turn, y = y0 + (j / m) * h, e = y0 + ((j + 1) / m) * h;
      const put = (an: number, yy: number): void => b.vertex(polar(an, r, yy), polar(an, 1, 0), 0, 0);
      put(A, y); put(C, y); put(C + turn, e); put(A, y); put(C + turn, e); put(A + turn, e);
    }
  }
}

// ------------------------------------------------------------------------------------------------
// Bulbs
// ------------------------------------------------------------------------------------------------

export const parkTime = { value: 0 };
const WARM: Tone = [1.0, 0.66, 0.30];
export const BULBS: readonly Tone[] = [[1.0, 0.18, 0.10], [1.0, 0.62, 0.16], [0.30, 0.85, 0.30], [0.22, 0.52, 1.0], [1.0, 0.34, 0.62]];
/**
 * Small coloured bulbs screwed into the things of the park, gathered while the things are built and drawn all at once.
 * They only shine in the dusk, one after the other, and here and there one has given up.
 */
export class Bulbs {
  private readonly list: { p: THREE.Vector3; c: Tone; phase: number; r: number }[] = [];
  /** `phase` in turns: neighbours a little apart make the light run. */
  put(b: TownBuilder, p: THREE.Vector3, phase: number, c: Tone = WARM, r = 0.07): void {
    if (b.fine) return; // everything is built twice; the bulbs once
    this.list.push({ p: b.world(p), c, phase: b.rnd() < 0.045 ? -9 : phase, r });
  }
  /** A row of `n` along a line. */
  row(b: TownBuilder, at: (t: number) => THREE.Vector3, n: number, c: Tone | readonly Tone[] = WARM, r = 0.07, step = 0.2): void {
    for (let i = 0; i < n; i++) this.put(b, at(n > 1 ? i / (n - 1) : 0), i * step, typeof c[0] === 'number' ? (c as Tone) : (c as readonly Tone[])[i % c.length], r);
  }
  mesh(phone: boolean): THREE.InstancedMesh | null {
    if (!this.list.length) return null;
    const geo = new THREE.IcosahedronGeometry(1, phone ? 0 : 1), mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }), n = this.list.length;
    const m = new THREE.InstancedMesh(geo, mat, n), phase = new Float32Array(n), o = new THREE.Matrix4(), c = new THREE.Color();
    this.list.forEach((q, i) => { const r = q.r * (phone ? 1.35 : 1); m.setMatrixAt(i, o.makeScale(r, r, r).setPosition(q.p)); m.setColorAt(i, c.setRGB(...q.c)); phase[i] = q.phase; });
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
    mat.onBeforeCompile = (s) => {
      s.uniforms.uTownGlow = townLight.glow; s.uniforms.uParkTime = parkTime;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPhase; varying float vOn; uniform float uParkTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = aPhase < -5.0 ? 0.0 : 0.30 + 0.70 * smoothstep(0.25, 0.75, 0.5 + 0.5 * sin(6.2832 * (aPhase - uParkTime * 0.55)));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOn; uniform float uTownGlow;')
        .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 bulb = diffuseColor.rgb; diffuseColor.rgb = mix(vec3(0.55, 0.52, 0.46), bulb * 0.7, 0.55) * (vOn > 0.01 ? 1.0 : 0.35);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += bulb * (0.06 + 2.3 * uTownGlow * vOn);');
    };
    mat.customProgramCacheKey = () => 'pv-park-bulbs-1';
    m.castShadow = false; m.receiveShadow = false; m.name = 'ParkBulbs';
    m.computeBoundingSphere();
    return m;
  }
}

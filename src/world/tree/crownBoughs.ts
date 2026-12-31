import * as THREE from 'three';
import { C, STUB, X } from './land';

/**
 * How the crown has grown. The ground people walk on is level, but it is not one floor: great boughs come out of the
 * stem and lie side by side, grown into one another, with a joint of moss and leaves between them. Every place in the
 * ground belongs to the bough it is nearest to; the fibres run along that bough, and the light treats its back as round.
 */

/** Boughs in the level ground: the points of their middle line from the stem outwards, [x, z from the Fork, half width]. */
type Line = readonly (readonly [number, number, number])[];
const GROWN: readonly Line[] = [
  // to the landing and the door, and a thinner one that has lain down beside it
  [[0, 8.6, 5.6], [-0.4, 16, 6.0], [-1.2, 25, 5.4], [-0.6, 34, 5.6], [0, 46, 5.2]], [[13.5, 13.0, 2.6], [8.6, 18.0, 2.6], [6.2, 24, 2.3], [6.6, 31, 1.9], [9.5, 38, 1.2]], [[-7.6, 38, 1.3], [-7.0, 31, 1.7], [-7.4, 25, 1.9], [-9.4, 19, 2.3]],
  // west, and the fingers in which it ends
  [[0, 8.6, 5.2], [-9, 7.0, 4.4], [-19, 5.2, 4.6], [-32, 4.8, 4.8], [-44, 4.4, 5.0], [-56, 3.6, 4.6], [-72, 3.4, 3.4]], [[-33, 8.0, 2.4], [-41, 10.6, 3.6], [-51, 13.6, 4.4], [-60, 16.4, 4.2], [-72, 21, 2.8]], [[-34, 1.6, 2.2], [-42, -1.2, 3.4], [-51, -5.4, 4.2], [-60, -8.6, 4.0], [-72, -13, 2.8]],
  // east
  [[0, 8.6, 5.2], [9, 7.6, 4.4], [19, 6.2, 4.6], [31, 6.0, 4.8], [42, 5.2, 5.0], [54, 4.6, 4.6], [70, 5.0, 3.4]], [[31, 9.4, 2.4], [39, 11.6, 3.6], [49, 14.6, 4.4], [58, 17.4, 4.2], [70, 22, 2.8]], [[32, 2.8, 2.2], [40, 0, 3.4], [49, -4.4, 4.2], [58, -7.6, 4.0], [70, -12, 2.8]],
  // out of the four corners of the Fork
  [[0, 8.6, 4.0], [-7, 13.0, 4.2], [-15, 17.6, 4.2], [-26, 25, 3.0]], [[0, 8.6, 4.0], [7, 13.2, 4.2], [15, 17.4, 4.2], [26, 24.5, 3.0]], [[0, 8.6, 4.0], [-6.5, 1.4, 4.0], [-14.5, -5.0, 4.2], [-26, -13, 3.0]], [[0, 8.6, 4.0], [6.5, 1.4, 4.0], [14.5, -4.8, 4.2], [26, -12.5, 3.0]],
  // north, and the two pairs that carry the terrace
  [[0, 8.6, 5.0], [0.2, -3, 4.2], [-0.4, -14, 4.6], [0.6, -24, 4.4], [0, -33, 4.2], [0, -48, 4.2]],
  [[-1.5, -18.5, 2.6], [-7, -23.2, 3.8], [-14, -25.0, 4.2], [-28, -26.5, 3.4]], [[-2, -30, 2.6], [-8, -32.6, 3.6], [-15, -33.6, 3.8], [-28, -36, 3.0]], [[1.5, -18.5, 2.6], [7, -23.6, 3.8], [14, -25.4, 4.2], [28, -26, 3.4]], [[2, -30, 2.6], [8, -32.8, 3.6], [15, -33.9, 3.8], [28, -36.5, 3.0]],
];

interface Seg { ax: number; az: number; bx: number; bz: number; wa: number; wb: number; u: number; bough: number }
const SEGS: Seg[] = GROWN.flatMap((line, bough) => { let u = bough * 13.7; return line.slice(1).map(([x, z, w], i) => { const [ax, az, wa] = line[i], s: Seg = { ax: X + ax, az: C + az, bx: X + x, bz: C + z, wa, wb: w, u, bough }; u += Math.hypot(x - ax, z - az); return s; }); });
export const SEG_COUNT = SEGS.length;
/** For the ground's own drawing program: both ends of a piece, and its half widths, where it lies along its bough, and which bough it is. */
export const segUniform = { value: SEGS.flatMap((s) => [new THREE.Vector4(s.ax, s.az, s.bx, s.bz), new THREE.Vector4(s.wa, s.wb, s.u, s.bough)]) };

const off = (s: Seg, x: number, z: number): number => { const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.min(1, Math.max(0, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - s.ax - dx * t, z - s.az - dz * t) - (s.wa + (s.wb - s.wa) * t); };
/** The four pieces that count at a place, nearest first: more than that never meet. */
export function piecesAt(x: number, z: number): [number, number, number, number] {
  const near = SEGS.map((s, i) => [off(s, x, z), i] as const).sort((a, b) => a[0] - b[0]);
  // the nearest, and then others: of its own bough one more is enough, so that the neighbours are never left out
  const own = SEGS[near[0][1]].bough, pick = [near[0][1]]; let same = 0;
  for (const [, i] of near.slice(1)) { if (pick.length === 4) break; if (SEGS[i].bough === own && ++same > 1) continue; pick.push(i); }
  return pick as [number, number, number, number];
}

/** The way people take over the boughs: from, to, half width. */
const WAYS: readonly (readonly [number, number, number, number, number])[] = [
  [0, 34, 0.3, 20, 1.3], [0.3, 20, -6.6, 13.5, 1.0], [0.3, 20, 6.6, 13.5, 1.0], [-6.6, 13.5, -7.0, 2.6, 1.0], [6.6, 13.5, 7.0, 2.6, 1.0], [-7.0, 2.6, 0, -8, 1.1], [7.0, 2.6, 0, -8, 1.1],
  [-7, 5, -26, 5.2, 1.1], [-26, 5.2, -45, 5.0, 1.0], [7, 5, 26, 6.4, 1.1], [26, 6.4, 42, 5.4, 1.0], [0, -8, 0.4, -24, 1.2], [0.4, -24, 0, -37, 1.3],
];
/** Metres from the trodden way. */
export function wayAt(x: number, z: number): number {
  let r = 9;
  for (const [ax, az, bx, bz, w] of WAYS) { const dx = bx - ax, dz = bz - az, px = x - X - ax, pz = z - C - az, t = Math.min(1, Math.max(0, (px * dx + pz * dz) / (dx * dx + dz * dz))); r = Math.min(r, Math.hypot(px - dx * t, pz - dz * t) - w); }
  return r;
}

/** Under the level ground: the bellies of the boughs, round all the way down. Middle line [x, z from the Fork], half width of the level part there, how deep. */
export const BELLIES: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [[STUB.x, 47, 1.6, 4.0], [0, 40, 5.4, 6.6], [0, 30, 6.4, 7.6], [0, 20, 6.8, 8.4], [0, 8, 7.4, 9.0]],
  [[-27, 5.5, 3.0, 5.0], [-15, 5.5, 13.0, 9.4], [0, 5.5, 13.6, 10.6], [15, 5.5, 13.0, 9.4], [27, 6, 3.0, 5.0]],
  [[-12, 5.4, 5.2, 7.0], [-29, 5.3, 4.9, 6.4], [-45, 4.8, 9.0, 7.4], [-53, 4, 13.0, 8.0], [-63, 4, 12.4, 6.4], [-70, 4, 3.0, 3.0]],
  [[12, 6.2, 5.2, 7.0], [28, 6.3, 4.9, 6.4], [43, 5.8, 9.0, 7.4], [51, 5, 13.0, 8.0], [61, 5, 12.4, 6.4], [68, 5, 3.0, 3.0]],
  [[0, 0, 5.2, 7.6], [0, -14, 4.8, 6.6], [0, -29, 5.4, 7.0], [0, -38.5, 4.0, 4.0]],
  [[-26, -30, 3.0, 4.2], [-19, -29, 8.0, 6.6], [-8, -29, 8.2, 7.8], [8, -29, 8.2, 7.8], [19, -29, 8.0, 6.6], [26, -30, 3.0, 4.2]],
];

/** Great boughs that go on where the level ground ends, down into the gold or up over it: points [x, height, z from the Fork, radius]. The last ones carry leaves: how wide. */
export const ONWARD: readonly { line: readonly (readonly [number, number, number, number])[]; leaves: readonly (readonly [number, number])[] }[] = [
  // out of the corners of the Fork
  { line: [[-10, -3.9, 14.4, 3.5], [-18, -3.4, 20.0, 2.9], [-26, -1.4, 26.2, 2.1], [-33, 2.6, 31, 1.4], [-39, 7.4, 34, 0.7]], leaves: [[0.72, 7.4], [1, 10.5]] },
  { line: [[10, -3.9, 14.2, 3.5], [18, -3.5, 19.6, 2.9], [27, -2.4, 25.6, 2.1], [36, 0.2, 31, 1.4], [44, 4.4, 34, 0.7]], leaves: [[0.76, 7.0], [1, 10.0]] },
  { line: [[-9, -3.9, -1.0, 3.3], [-18, -3.4, -8.4, 2.7], [-27, -2.2, -15, 1.9], [-35, 1.2, -20, 1.3], [-41, 6.0, -23, 0.6]], leaves: [[0.74, 7.0], [1, 9.6]] },
  { line: [[9, -3.9, -1.0, 3.3], [18, -3.4, -8.2, 2.7], [28, -3.0, -14.6, 1.9], [38, -1.2, -20, 1.3], [46, 2.6, -24, 0.6]], leaves: [[0.76, 7.0], [1, 9.4]] },
  // the ends of the two long ones, spread like fingers
  { line: [[-55, -4.4, 4, 4.0], [-65, -3.7, 3.6, 3.2], [-77, -2.6, 3.0, 2.1], [-89, 0.4, 1, 1.3], [-98, 4.6, -1, 0.6]], leaves: [[0.80, 6.4], [1, 9.0]] },
  { line: [[-53, -4.4, 13, 3.5], [-62, -3.6, 18.0, 2.7], [-71, -1.6, 24, 1.8], [-79, 2.4, 29, 1.1], [-85, 7, 32, 0.5]], leaves: [[0.76, 6.8], [1, 9.4]] },
  { line: [[-52, -4.4, -5, 3.5], [-61, -3.7, -10.6, 2.7], [-71, -2.6, -17, 1.8], [-80, 0.4, -22, 1.1], [-87, 4.6, -25, 0.5]], leaves: [[0.78, 6.4], [1, 9.0]] },
  { line: [[53, -4.4, 5, 4.0], [63, -3.7, 5, 3.2], [75, -3.2, 6, 2.1], [87, -0.8, 9, 1.3], [96, 3.4, 12, 0.6]], leaves: [[0.80, 6.4], [1, 9.0]] },
  { line: [[51, -4.4, 14, 3.5], [60, -3.7, 19.4, 2.7], [69, -2.2, 25.6, 1.8], [77, 1.2, 31, 1.1], [83, 5.6, 34, 0.5]], leaves: [[0.76, 6.6], [1, 9.2]] },
  { line: [[50, -4.4, -4, 3.5], [59, -3.6, -9.8, 2.7], [69, -1.6, -15.6, 1.8], [77, 2.4, -20, 1.1], [83, 7, -23, 0.5]], leaves: [[0.76, 6.8], [1, 9.4]] },
  // the terrace
  { line: [[-13, -4.0, -28, 3.6], [-23, -3.4, -29.6, 2.8], [-34, -1.2, -33, 1.9], [-43, 3.0, -37.6, 1.2], [-49, 8.0, -41, 0.6]], leaves: [[0.76, 7.0], [1, 9.8]] },
  { line: [[13, -4.0, -29, 3.6], [23, -3.5, -31.0, 2.8], [34, -2.2, -34.6, 1.9], [44, 1.4, -39, 1.2], [51, 6.0, -42, 0.6]], leaves: [[0.76, 7.0], [1, 9.6]] },
];

import { PARK } from '../../data/park';

/**
 * The track of the roller coaster round Loop Meadow, as numbers only: a closed line, how it leans, and where the
 * train is after so many seconds (the chain pulls it up, then gravity has it, then the brakes at the station).
 * The train, the rails, the shape of the ground below and the boards of the map all read it from here.
 */

const X = PARK.x, Z = PARK.z;
type P3 = [number, number, number];

/** The middle of the vertical loop; its two ends lie `shift` apart, so that the train misses itself. */
export const LOOP = { x: X + 47.4, y: 1.9, z: Z - 58.6, r: 5.4, shift: 3.0 };

const POINTS: P3[] = [];
const at = (x: number, y: number, z: number): void => { POINTS.push([X + x, y, Z + z]); };
// ---- station, northwards
at(-55, 1.7, -47.5); at(-55, 1.7, -52); at(-55, 1.7, -56); at(-55, 1.7, -60); at(-55, 1.7, -65);
at(-54.2, 1.75, -70.2); at(-51.0, 2.0, -74.6); at(-46.0, 2.8, -76.8);
// ---- the chain
for (let i = 1; i <= 7; i++) at(-46 + i * 6.2, 2.8 + i * 2.0, -77);
at(2.2, 18.1, -77); at(6.4, 17.9, -77); at(10.6, 15.9, -77);
at(15.6, 11.6, -77); at(20.6, 6.9, -77); at(25.6, 3.3, -76.9); at(31.2, 1.7, -76.5);
at(37.2, 1.7, -75.0); at(41.6, 1.8, -71.8); at(43.8, 1.9, -67.6); at(44.6, 1.9, -63.0);
// ---- the loop: southwards in, over the head, southwards out, always a little further east
{
  const { x, y, z, r, shift } = LOOP, n = 18;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, k = i / n;
    // tighter at the top than at the bottom, as real ones are
    const q = r * (1.0 - 0.10 * Math.cos(a) * -1 - 0.06);
    POINTS.push([x - 1.5 + shift * (k * k * (3 - 2 * k)) - 1.4 + 0.1, y + r * (1 - Math.cos(a)), z + q * Math.sin(a) * 0.94]);
  }
}
at(48.0, 1.9, -54.2); at(48.8, 2.2, -49.8); at(51.0, 2.9, -46.2); at(54.8, 3.6, -44.8); at(58.6, 4.4, -46.6);
at(60.4, 5.6, -50.6); at(60.7, 7.6, -55.6); at(60.7, 9.4, -61.0); at(60.5, 9.0, -66.4); at(58.8, 7.8, -71.2); at(55.0, 7.2, -73.4);
at(49.6, 7.5, -73.2); at(43.6, 8.2, -72.2);
// ---- over the way to the ring, in hops
at(36.8, 8.0, -71.9); at(30.0, 6.0, -71.9); at(23.2, 4.9, -71.9); at(16.6, 6.3, -71.9); at(10.4, 7.6, -71.9); at(4.0, 7.5, -71.9); at(-2.6, 7.0, -71.9); at(-9.4, 5.6, -71.9); at(-16.0, 4.4, -71.9); at(-22.6, 5.0, -71.9); at(-29.0, 6.3, -71.8);
at(-35.2, 6.9, -71.2); at(-40.6, 6.7, -69.2); at(-43.6, 6.4, -65.2); at(-44.4, 6.1, -60.6); at(-44.4, 5.8, -55.6); at(-44.4, 5.4, -50.2); at(-44.8, 4.7, -45.4); at(-46.8, 3.7, -41.2); at(-50.2, 2.7, -39.4); at(-53.6, 2.0, -41.0);

export interface TrackSpot { x: number; y: number; z: number; /** forward, up and right, all of length 1 */ f: P3; u: P3; r: P3 }
const STEP = 0.25;

const add = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** A smooth closed line through the points (centripetal Catmull-Rom), cut into equal steps. */
function lay(): { spots: TrackSpot[]; long: number } {
  const n = POINTS.length, raw: P3[] = [];
  for (let i = 0; i < n; i++) {
    const p = [POINTS[(i + n - 1) % n], POINTS[i], POINTS[(i + 1) % n], POINTS[(i + 2) % n]];
    const t = [0, 0, 0, 0];
    for (let k = 1; k < 4; k++) t[k] = t[k - 1] + Math.sqrt(Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1], p[k][2] - p[k - 1][2]));
    for (let k = 0; k < 24; k++) {
      const s = t[1] + ((t[2] - t[1]) * k) / 24;
      const mix = (a: P3, b: P3, ta: number, tb: number): P3 => [0, 1, 2].map((q) => (a[q] * (tb - s) + b[q] * (s - ta)) / (tb - ta)) as P3;
      const a1 = mix(p[0], p[1], t[0], t[1]), a2 = mix(p[1], p[2], t[1], t[2]), a3 = mix(p[2], p[3], t[2], t[3]);
      raw.push(mix(mix(a1, a2, t[0], t[2]), mix(a2, a3, t[1], t[3]), t[1], t[2]));
    }
  }
  const way = [0];
  for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; way.push(way[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); }
  const long = way[raw.length], count = Math.round(long / STEP), line: P3[] = [];
  for (let i = 0, j = 0; i < count; i++) {
    const s = (i * long) / count;
    while (way[j + 1] < s) j++;
    const k = (s - way[j]) / (way[j + 1] - way[j]), a = raw[j], b = raw[(j + 1) % raw.length];
    line.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);
  }
  // how fast it goes, and from that how it has to lean
  const h = long / count, fast = speeds(line, h), wide = 6, up: P3[] = [];
  for (let i = 0; i < count; i++) {
    const a = line[(i + count - wide) % count], b = line[i], c = line[(i + wide) % count];
    const bend = add(add(a, c), b, -2).map((q) => q / (wide * h) ** 2) as P3; // points to the inside of the bend
    const f = unit(add(c, a, -1)), v = Math.min(fast[i], 9), want = add([0, 9.8, 0], bend, v * v * 0.9);
    up.push(add(want, f, -dot(want, f)));
  }
  const spots = line.map((p, i): TrackSpot => {
    const a = line[(i + count - 1) % count], c = line[(i + 1) % count], f = unit(add(c, a, -1));
    let u: P3 = [0, 0, 0];
    for (let k = -7; k <= 7; k++) u = add(u, up[(i + k + count) % count], 8 - Math.abs(k));
    // in the loop the inside is up, whatever the weight says
    const loop = Math.hypot(p[1] - LOOP.y - LOOP.r, p[2] - LOOP.z), inside = p[0] > X + 43.4 && p[0] < X + 49.4 && p[1] > LOOP.y + 1.2 && loop < LOOP.r * 1.35 && p[2] > Z - 66 ? Math.min(1, (p[1] - LOOP.y - 1.2) / 2) : 0;
    if (inside > 0) { const m = unit([0, LOOP.y + LOOP.r - p[1], LOOP.z - p[2]]); u = add(unit(u), m, inside * 6); }
    u = unit(add(u, f, -dot(u, f)));
    return { x: p[0], y: p[1], z: p[2], f, u, r: cross(f, u) };
  });
  return { spots, long };
}

const CHAIN = 2.6, G = 5.2;
/** Metres a second at every point of the line. */
function speeds(line: P3[], h: number): number[] {
  const n = line.length, v: number[] = [], top = line.reduce((m, p, i) => (p[1] > line[m][1] ? i : m), 0);
  let now = 0.6;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = line[i], next = line[(i + 1) % n], home = x < X - 53 && z < Z - 42;
    if (i < top) now = home && z > Z - 66 ? Math.min(now + 0.02, CHAIN) : CHAIN;
    else {
      now = Math.sqrt(Math.max(9, now * now + 2 * G * (y - next[1]) - 0.0062 * now * now * h));
      if (x < X - 43 && z > Z - 62) now = Math.max(1.2, now - 0.09 * (now - 1.0) * h * 1.6); // brakes
    }
    v.push(now);
  }
  return v;
}

const { spots, long } = lay();
export const TRACK: readonly TrackSpot[] = spots;
export const TRACK_LONG = long;
const FAST = speeds(spots.map((s) => [s.x, s.y, s.z]), long / spots.length);
const WAIT = 9;
/** Seconds since the start at every point. */
const CLOCK = ((): number[] => { const t = [0]; for (let i = 0; i < spots.length; i++) t.push(t[i] + long / spots.length / FAST[i]); return t; })();
export const RIDE_TIME = CLOCK[spots.length] + WAIT;
/** Where the middle of the train stands while people get in, in metres along the line. */
export const STATION_AT = ((): number => { let best = 0; spots.forEach((s, i) => { if (s.x < X - 54 && Math.abs(s.z - (Z - 56)) < Math.abs(spots[best].z - (Z - 56)) + (spots[best].x < X - 54 ? 0 : 1e9)) best = i; }); return (best * long) / spots.length; })();

/** Metres along the line after `t` seconds; the train waits at the station once a round. */
export function trainAt(t: number): number {
  const s0 = clockAt(STATION_AT), q = ((t % RIDE_TIME) + RIDE_TIME) % RIDE_TIME;
  if (q < WAIT) return STATION_AT;
  const c = (s0 + q - WAIT) % CLOCK[spots.length];
  let lo = 0, hi = spots.length;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (CLOCK[m] <= c) lo = m; else hi = m; }
  return ((lo + (c - CLOCK[lo]) / (CLOCK[hi] - CLOCK[lo])) * long) / spots.length;
}
function clockAt(s: number): number { return CLOCK[Math.min(spots.length, Math.round((s / long) * spots.length))]; }
/** How fast it goes there. */
export const speedAt = (s: number): number => FAST[Math.floor((((s % long) + long) % long / long) * spots.length) % spots.length];

const seen: TrackSpot = { x: 0, y: 0, z: 0, f: [0, 0, 1], u: [0, 1, 0], r: [1, 0, 0] };
/** The line `s` metres from its start. The answer is reused by the next call. */
export function onTrack(s: number): TrackSpot {
  const n = spots.length, q = ((((s % long) + long) % long) / long) * n, i = Math.floor(q) % n, k = q - Math.floor(q), a = spots[i], b = spots[(i + 1) % n];
  seen.x = a.x + (b.x - a.x) * k; seen.y = a.y + (b.y - a.y) * k; seen.z = a.z + (b.z - a.z) * k;
  for (let c = 0; c < 3; c++) { seen.f[c] = a.f[c] + (b.f[c] - a.f[c]) * k; seen.u[c] = a.u[c] + (b.u[c] - a.u[c]) * k; seen.r[c] = a.r[c] + (b.r[c] - a.r[c]) * k; }
  return seen;
}
/** Metres (seen from above) from the nearest rail, and how high that rail is. */
export function nearTrack(x: number, z: number): { d: number; y: number } {
  let d = 1e9, y = 0;
  for (let i = 0; i < spots.length; i += 3) { const s = spots[i], q = (s.x - x) ** 2 + (s.z - z) ** 2; if (q < d) { d = q; y = s.y; } }
  return { d: Math.sqrt(d), y };
}

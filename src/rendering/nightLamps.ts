/** What lamps are and how their light runs out: shared by the pictures of the night light and by the shadows in it. */
export interface NightLamp {
  x: number;
  y: number;
  z: number;
  /** Linear colour times strength; 20 is a good street lamp. */
  light: [number, number, number];
  /** Metres after which nothing is left of it. */
  reach: number;
  /** 0 = steady, 1 = an open fire. */
  flicker?: number;
  /** A window: shines only to this side (unit vector on the ground). */
  facing?: [number, number];
}

export interface Wall { x: number; z: number; w: number; d: number }

/** The walls of a house are met this far inside its collider, so that its own face stays lit. */
export const SKIN = 0.45;
/** Keeps the spot right beside a lamp from burning out (square metres). */
export const NEAR = 1.8;

/** What is left of a lamp at a spot on the ground, before walls: 1 / square metres. */
export function fallAt(l: NightLamp, x: number, z: number): number {
  const dx = l.x - x, dz = l.z - z, d2 = dx * dx + dz * dz, r2 = l.reach * l.reach;
  if (d2 >= r2) return 0;
  const e = (1 - (d2 * d2) / (r2 * r2)) ** 2 / (d2 + NEAR);
  return l.facing ? e * Math.max(0, -(dx * l.facing[0] + dz * l.facing[1]) / Math.sqrt(d2 + 0.05)) : e;
}

/** How bright a colour looks. */
export const brightness = (c: readonly [number, number, number]): number => c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1;

/** The walls that can stand in the light of a lamp; never the house it is in itself. */
export const wallsNear = (l: NightLamp, walls: readonly Wall[]): Wall[] =>
  walls.filter((w) => Math.abs(w.x - l.x) < l.reach + w.w / 2 && Math.abs(w.z - l.z) < l.reach + w.d / 2 && !(Math.abs(w.x - l.x) < w.w / 2 - SKIN && Math.abs(w.z - l.z) < w.d / 2 - SKIN));

/** How much of a lamp gets past the walls to a spot: 0..1, soft at the edge. */
export function unblocked(lx: number, lz: number, x: number, z: number, walls: readonly Wall[]): number {
  if (!walls.length) return 1;
  let through = 0;
  for (const [jx, jz] of [[0.17, 0.06], [-0.06, 0.17], [-0.17, -0.06], [0.06, -0.17]]) {
    const ax = lx + jx, az = lz + jz, dx = x - ax, dz = z - az;
    let free = 1;
    for (const w of walls) {
      const hx = w.w / 2 - SKIN, hz = w.d / 2 - SKIN;
      let t0 = 0, t1 = 1;
      for (const [o, d, c, h] of [[ax, dx, w.x, hx], [az, dz, w.z, hz]]) {
        if (Math.abs(d) < 1e-6) { if (Math.abs(o - c) > h) t1 = -1; continue; }
        const p = (c - h - o) / d, q = (c + h - o) / d;
        t0 = Math.max(t0, Math.min(p, q));
        t1 = Math.min(t1, Math.max(p, q));
      }
      if (t0 >= t1) continue;
      // a gate or a niche lies inside the outline of its house: light still gets a little way in
      const deep = (t1 - t0) * Math.hypot(dx, dz);
      free = Math.min(free, t1 > 0.999 ? Math.max(0, 1 - deep / 4) : 0);
      if (free === 0) break;
    }
    through += free / 4;
  }
  return through;
}

import type { Motion, Motions } from './files';

/**
 * Moves one body: picks and blends motions and turns them into one matrix per bone.
 * All bodies rest with every joint unturned, so the arithmetic stays small.
 */
const HIPS = 0;
const lerpAngle = (t: number): number => t * t * (3 - 2 * t);

export class PoseMixer {
  /** Ready for the graphics card: 16 numbers per bone, in the body's own space. */
  readonly matrices: Float32Array;
  private readonly n: number;
  private readonly pose: Float32Array;
  private readonly from: Float32Array;
  private readonly turn: Float32Array;
  private readonly place: Float32Array;
  private clip: Motion | null = null;
  private time = 0;
  private fade = 1;
  private fadeTime = 0.2;
  /** Extra turn of the head in radians (left positive) and nod. */
  look = 0;
  nod = 0;
  private readonly neck: number;
  private readonly head: number;
  private readonly legs: number[];

  constructor(
    private readonly motions: Motions,
    private readonly sex: 'm' | 'f',
    private readonly joints: Float32Array
  ) {
    this.n = motions.parents.length;
    this.pose = new Float32Array(this.n * 4 + 3);
    this.from = new Float32Array(this.n * 4 + 3);
    this.turn = new Float32Array(this.n * 4);
    this.place = new Float32Array(this.n * 3);
    this.matrices = new Float32Array(this.n * 16);
    for (let i = 0; i < this.n; i++) this.pose[i * 4 + 3] = 1;
    this.neck = motions.names.indexOf('neck');
    this.head = motions.names.indexOf('head');
    this.legs = motions.names.flatMap((name, i) => (/^(hips|thigh|shin|foot|toe)/.test(name) ? [i] : []));
  }

  motion(name: string): Motion {
    const m = this.motions.clips.get(`${this.sex}-${name}`);
    if (!m) throw new Error(`No motion ${name}`);
    return m;
  }

  /** Start easing out of whatever the body is doing now. */
  ease(seconds: number): void {
    this.from.set(this.pose);
    this.fade = 0;
    this.fadeTime = Math.max(0.001, seconds);
  }

  /** Copy one moment of a motion (0..1 of its length) into the pose, or mix it in by `weight`. */
  sample(m: Motion, phase: number, weight = 1): void {
    const { pose, n } = this;
    const at = Math.min(Math.max(phase, 0), 1) * (m.frames - 1);
    const a = Math.min(Math.floor(at), m.frames - 1);
    const b = Math.min(a + 1, m.frames - 1);
    const t = at - a;
    const ia = a * n * 4;
    const ib = b * n * 4;
    const q = m.turns;
    for (let i = 0; i < n * 4; i += 4) {
      const x = (q[ia + i] * (1 - t) + q[ib + i] * t) / 32767;
      const y = (q[ia + i + 1] * (1 - t) + q[ib + i + 1] * t) / 32767;
      const z = (q[ia + i + 2] * (1 - t) + q[ib + i + 2] * t) / 32767;
      const w = (q[ia + i + 3] * (1 - t) + q[ib + i + 3] * t) / 32767;
      if (weight >= 1) {
        pose[i] = x;
        pose[i + 1] = y;
        pose[i + 2] = z;
        pose[i + 3] = w;
      } else {
        const s = pose[i] * x + pose[i + 1] * y + pose[i + 2] * z + pose[i + 3] * w < 0 ? -weight : weight;
        pose[i] += (x * Math.sign(s) - pose[i]) * weight;
        pose[i + 1] += (y * Math.sign(s) - pose[i + 1]) * weight;
        pose[i + 2] += (z * Math.sign(s) - pose[i + 2]) * weight;
        pose[i + 3] += (w * Math.sign(s) - pose[i + 3]) * weight;
      }
    }
    const h = n * 4;
    for (let k = 0; k < 3; k++) {
      const v = m.hips[a * 3 + k] * (1 - t) + m.hips[b * 3 + k] * t;
      pose[h + k] = weight >= 1 ? v : pose[h + k] + (v - pose[h + k]) * weight;
    }
  }

  /** Bring the feet under the hips: 0 leaves the stance alone, 1 stands to attention. */
  gather(amount: number): void {
    const { pose } = this;
    for (const i of this.legs) {
      const o = i * 4;
      const s = pose[o + 3] < 0 ? -1 : 1;
      pose[o] *= 1 - amount;
      pose[o + 1] *= 1 - amount;
      pose[o + 2] *= 1 - amount;
      pose[o + 3] += (s - pose[o + 3]) * amount;
    }
    const h = this.n * 4;
    for (let k = 0; k < 3; k++) pose[h + k] *= 1 - amount;
  }

  /** Finish the pose: ease from the old one, then build the bone matrices. */
  build(dt: number): void {
    const { pose, from, turn, place, joints, n } = this;
    const parents = this.motions.parents;
    const h = n * 4;
    if (this.fade < 1) {
      this.fade = Math.min(1, this.fade + dt / this.fadeTime);
      const t = lerpAngle(this.fade);
      for (let i = 0; i < h; i += 4) {
        const s = from[i] * pose[i] + from[i + 1] * pose[i + 1] + from[i + 2] * pose[i + 2] + from[i + 3] * pose[i + 3] < 0 ? -1 : 1;
        for (let k = 0; k < 4; k++) pose[i + k] = from[i + k] * (1 - t) + pose[i + k] * t * s;
      }
      for (let k = 0; k < 3; k++) pose[h + k] = from[h + k] * (1 - t) + pose[h + k] * t;
    }
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      let x = pose[o];
      let y = pose[o + 1];
      let z = pose[o + 2];
      let w = pose[o + 3];
      const l = 1 / (Math.hypot(x, y, z, w) || 1);
      x *= l;
      y *= l;
      z *= l;
      w *= l;
      if ((i === this.neck || i === this.head) && (this.look !== 0 || this.nod !== 0)) {
        // half of the turn in the neck, half in the head
        const sy = Math.sin(this.look * 0.25);
        const cy = Math.cos(this.look * 0.25);
        const sx = Math.sin(this.nod * 0.25);
        const cx = Math.cos(this.nod * 0.25);
        const ax = cy * sx;
        const ay = sy * cx;
        const az = -sy * sx;
        const aw = cy * cx;
        const bx = aw * x + ax * w + ay * z - az * y;
        const by = aw * y - ax * z + ay * w + az * x;
        const bz = aw * z + ax * y - ay * x + az * w;
        const bw = aw * w - ax * x - ay * y - az * z;
        x = bx;
        y = by;
        z = bz;
        w = bw;
      }
      const p = parents[i];
      let px: number;
      let py: number;
      let pz: number;
      if (p < 0) {
        px = joints[HIPS] + pose[h];
        py = joints[HIPS + 1] + pose[h + 1];
        pz = joints[HIPS + 2] + pose[h + 2];
      } else {
        const po = p * 4;
        const ax = turn[po];
        const ay = turn[po + 1];
        const az = turn[po + 2];
        const aw = turn[po + 3];
        const lx = x;
        const ly = y;
        const lz = z;
        const lw = w;
        x = aw * lx + ax * lw + ay * lz - az * ly;
        y = aw * ly - ax * lz + ay * lw + az * lx;
        z = aw * lz + ax * ly - ay * lx + az * lw;
        w = aw * lw - ax * lx - ay * ly - az * lz;
        const dx = joints[i * 3] - joints[p * 3];
        const dy = joints[i * 3 + 1] - joints[p * 3 + 1];
        const dz = joints[i * 3 + 2] - joints[p * 3 + 2];
        const tx = 2 * (ay * dz - az * dy);
        const ty = 2 * (az * dx - ax * dz);
        const tz = 2 * (ax * dy - ay * dx);
        px = place[p * 3] + dx + aw * tx + ay * tz - az * ty;
        py = place[p * 3 + 1] + dy + aw * ty + az * tx - ax * tz;
        pz = place[p * 3 + 2] + dz + aw * tz + ax * ty - ay * tx;
      }
      turn[o] = x;
      turn[o + 1] = y;
      turn[o + 2] = z;
      turn[o + 3] = w;
      place[i * 3] = px;
      place[i * 3 + 1] = py;
      place[i * 3 + 2] = pz;
      const m = this.matrices;
      const e = i * 16;
      const jx = joints[i * 3];
      const jy = joints[i * 3 + 1];
      const jz = joints[i * 3 + 2];
      const m00 = 1 - 2 * (y * y + z * z);
      const m01 = 2 * (x * y - z * w);
      const m02 = 2 * (x * z + y * w);
      const m10 = 2 * (x * y + z * w);
      const m11 = 1 - 2 * (x * x + z * z);
      const m12 = 2 * (y * z - x * w);
      const m20 = 2 * (x * z - y * w);
      const m21 = 2 * (y * z + x * w);
      const m22 = 1 - 2 * (x * x + y * y);
      m[e] = m00;
      m[e + 1] = m10;
      m[e + 2] = m20;
      m[e + 4] = m01;
      m[e + 5] = m11;
      m[e + 6] = m21;
      m[e + 8] = m02;
      m[e + 9] = m12;
      m[e + 10] = m22;
      m[e + 12] = px - (m00 * jx + m01 * jy + m02 * jz);
      m[e + 13] = py - (m10 * jx + m11 * jy + m12 * jz);
      m[e + 14] = pz - (m20 * jx + m21 * jy + m22 * jz);
      m[e + 15] = 1;
    }
  }

  /** Play a motion from its start. */
  start(m: Motion, seconds: number, offset = 0): void {
    this.ease(seconds);
    this.clip = m;
    this.time = offset * this.length(m);
  }

  length(m: Motion): number {
    return (m.frames - 1) / this.motions.fps;
  }

  /** Move the running motion on; true once a single play is over. */
  play(dt: number, speed: number, loop: boolean): boolean {
    const m = this.clip;
    if (!m) return true;
    const length = this.length(m);
    this.time += dt * speed;
    const over = this.time >= length;
    if (over) this.time = loop ? this.time % length : length;
    this.sample(m, this.time / length);
    return over && !loop;
  }

  get playing(): Motion | null {
    return this.clip;
  }

  stop(): void {
    this.clip = null;
  }
}

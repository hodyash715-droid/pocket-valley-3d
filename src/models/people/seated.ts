import * as THREE from 'three';
import type { Motion, Motions } from './files';

/**
 * What people on a stand do: sit, lean forward, talk, clap, jump up and cheer. The recorded motions only
 * know standing people, so these are built from them: the body keeps its recorded sway, while legs and
 * arms are bent so that feet, seat and hands are where they belong.
 */
export type SeatMotion = 'sit' | 'lean' | 'chat' | 'clap' | 'ovation' | 'cheer' | 'pump';

/** Height of the seat above the feet, and how far the hips are behind them, for a body of its own size. */
const SEAT = 0.5;
const BEHIND = 0.4;

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const X = V(1, 0, 0);
const basis = new THREE.Matrix4();

/** The turn that brings one pair of directions onto another; the first of each pair is matched exactly. */
function turnTo(fromA: THREE.Vector3, fromB: THREE.Vector3, toA: THREE.Vector3, toB: THREE.Vector3): THREE.Quaternion {
  const frame = (a: THREE.Vector3, b: THREE.Vector3): THREE.Quaternion => {
    const x = a.clone().normalize();
    const y = b.clone().addScaledVector(x, -b.dot(x)).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(x, y, x.clone().cross(y)));
  };
  return frame(toA, toB).multiply(frame(fromA, fromB).invert());
}

/** Where the middle joint of a two-part limb goes when its end is held at `to` and it bends towards `pole`. */
function bend(root: THREE.Vector3, to: THREE.Vector3, a: number, b: number, pole: THREE.Vector3): { mid: THREE.Vector3; end: THREE.Vector3 } {
  const line = to.clone().sub(root);
  const d = THREE.MathUtils.clamp(line.length(), Math.abs(a - b) + 0.01, (a + b) * 0.996);
  line.normalize();
  const side = pole.clone().addScaledVector(line, -pole.dot(line)).normalize();
  const along = (a * a + d * d - b * b) / (2 * d);
  const out = Math.sqrt(Math.max(0, a * a - along * along));
  return { mid: root.clone().addScaledVector(line, along).addScaledVector(side, out), end: root.clone().addScaledVector(line, d) };
}

interface HandGoal {
  at: THREE.Vector3;
  fingers: THREE.Vector3;
  palm: THREE.Vector3;
  elbow: THREE.Vector3;
}

interface Moment {
  /** Hips above the ground and behind the feet. */
  height: number;
  behind: number;
  /** Feet off the ground. */
  hop: number;
  /** Forward bend of the back, and of the neck to look up again. */
  stoop: number;
  /** Goals for the left hand; the right one is mirrored unless given. Null = as recorded. */
  hand: ((knee: THREE.Vector3, shoulder: THREE.Vector3) => HandGoal) | null;
  right?: (knee: THREE.Vector3, shoulder: THREE.Vector3) => HandGoal;
  /** Slow sideways sway of the whole body, radians. */
  sway: number;
}

const mirror = (v: THREE.Vector3): THREE.Vector3 => V(-v.x, v.y, v.z);

function build(motions: Motions, joints: Float32Array, base: Motion, frames: number, moment: (t: number) => Moment): Motion {
  const { names, parents } = motions;
  const n = names.length;
  const id = (name: string): number => names.indexOf(name);
  const rest = (i: number): THREE.Vector3 => V(joints[i * 3], joints[i * 3 + 1], joints[i * 3 + 2]);
  const turns = new Int16Array(frames * n * 4);
  const hips = new Float32Array(frames * 3);
  const local = Array.from({ length: n }, () => new THREE.Quaternion());
  const world = Array.from({ length: n }, () => new THREE.Quaternion());
  const place = Array.from({ length: n }, () => new THREE.Vector3());
  const carry = (i: number): void => {
    const p = parents[i];
    if (p < 0) {
      world[i].copy(local[i]);
      return;
    }
    world[i].copy(world[p]).multiply(local[i]);
    place[i].copy(rest(i)).sub(rest(p)).applyQuaternion(world[p]).add(place[p]);
  };
  const hold = (i: number, w: THREE.Quaternion): void => {
    local[i].copy(world[parents[i]]).invert().multiply(w);
    carry(i);
  };
  const pitch = (i: number, a: number): void => void local[i].premultiply(new THREE.Quaternion().setFromAxisAngle(X, a));
  const floor = rest(0).y;

  for (let f = 0; f < frames; f++) {
    // the last frame is the first one again
    const t = f / (frames - 1);
    const m = moment(t);
    const from = Math.round(t * (base.frames - 1)) * n * 4;
    for (let i = 0; i < n; i++) local[i].set(base.turns[from + i * 4], base.turns[from + i * 4 + 1], base.turns[from + i * 4 + 2], base.turns[from + i * 4 + 3]).normalize();
    const h = V(m.sway * 0.25, m.height - floor + m.hop, -m.behind - rest(0).z);
    hips.set([h.x, h.y, h.z], f * 3);
    local[0].setFromAxisAngle(X, m.stoop * 0.25).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -m.sway));
    pitch(id('spine1'), m.stoop * 0.35);
    pitch(id('spine2'), m.stoop * 0.25);
    pitch(id('spine3'), m.stoop * 0.15);
    pitch(id('neck'), -m.stoop * 0.35);
    pitch(id('head'), -m.stoop * 0.4);
    place[0].copy(rest(0)).add(h);
    for (let i = 0; i < n; i++) carry(i);

    const knees: THREE.Vector3[] = [];
    for (const [k, s] of [['L', 1], ['R', -1]] as const) {
      const thigh = id(`thigh.${k}`);
      const shin = id(`shin.${k}`);
      const foot = id(`foot.${k}`);
      const upper = rest(shin).sub(rest(thigh));
      const lower = rest(foot).sub(rest(shin));
      const to = rest(foot);
      to.x = s * Math.min(Math.abs(to.x), 0.135);
      to.y += m.hop;
      const leg = bend(place[thigh], to, upper.length(), lower.length(), V(s * 0.16, 0.25, 1));
      const down = leg.mid.clone().sub(place[thigh]);
      const on = leg.end.clone().sub(leg.mid);
      // the knee turns about the axis across the leg
      const across = on.clone().cross(down).normalize();
      if (across.x < 0) across.negate();
      hold(thigh, turnTo(upper, X, down, across));
      hold(shin, turnTo(lower, X, on, across));
      hold(foot, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), s * 0.12).multiply(new THREE.Quaternion().setFromAxisAngle(X, m.hop * 5)));
      hold(id(`toe.${k}`), world[foot].clone());
      knees.push(leg.mid);
    }

    for (const [k, s, knee] of [['L', 1, knees[0]], ['R', -1, knees[1]]] as const) {
      if (!m.hand) break;
      const shoulder = id(`upperarm.${k}`);
      const elbow = id(`forearm.${k}`);
      const twist = id(`twist.${k}`);
      const hand = id(`hand.${k}`);
      const goal = s < 0 && m.right ? m.right(mirror(knee), mirror(place[shoulder])) : m.hand(s > 0 ? knee : mirror(knee), s > 0 ? place[shoulder] : mirror(place[shoulder]));
      const side = (v: THREE.Vector3): THREE.Vector3 => (s > 0 ? v.clone() : mirror(v));
      const upper = rest(elbow).sub(rest(shoulder));
      const lower = rest(hand).sub(rest(elbow));
      const arm = bend(place[shoulder], side(goal.at), upper.length(), lower.length(), side(goal.elbow));
      const down = arm.mid.clone().sub(place[shoulder]);
      const on = arm.end.clone().sub(arm.mid);
      const axis = upper.clone().cross(lower);
      const across = down.clone().cross(on);
      const fingers = rest(id(`mid1.${k}`)).sub(rest(hand));
      const palm = rest(id(`index1.${k}`)).sub(rest(hand)).cross(rest(id(`pinky1.${k}`)).sub(rest(hand))).multiplyScalar(-s);
      const facing = side(goal.palm);
      hold(shoulder, turnTo(upper, axis, down, across));
      hold(elbow, turnTo(lower, axis, on, across));
      hold(twist, world[elbow].clone().slerp(turnTo(lower, palm, on, facing), 0.6));
      hold(hand, turnTo(fingers, palm, side(goal.fingers), facing));
    }
    for (let i = 0; i < n; i++) {
      const q = local[i];
      const at = (f * n + i) * 4;
      // neighbouring frames keep the same sign, so that they can be mixed
      const flip = f > 0 && q.x * turns[at - n * 4] + q.y * turns[at - n * 4 + 1] + q.z * turns[at - n * 4 + 2] + q.w * turns[at - n * 4 + 3] < 0 ? -32767 : 32767;
      turns.set([Math.round(q.x * flip), Math.round(q.y * flip), Math.round(q.z * flip), Math.round(q.w * flip)], at);
    }
  }
  return { frames, turns, hips, speed: 0, foot: 0 };
}

const wave = (t: number, times: number, phase = 0): number => Math.sin((t * times + phase) * Math.PI * 2);

/** Adds the stand's motions for one sex; `joints` is any body of that sex. */
export function addSeatMotions(motions: Motions, sex: 'm' | 'f', joints: Float32Array): void {
  if (motions.clips.has(`${sex}-sit`)) return;
  const idle = motions.clips.get(`${sex}-idle`)!;
  const talk = motions.clips.get(`${sex}-talking`)!;
  const tall = joints[1];
  const low = SEAT + 0.1;
  const seated = { height: low, behind: BEHIND, hop: 0, sway: 0 };
  const add = (name: SeatMotion, base: Motion, frames: number, moment: (t: number) => Moment): void =>
    void motions.clips.set(`${sex}-${name}`, build(motions, joints, base, frames, moment));

  add('sit', idle, 76, (t) => ({
    ...seated,
    stoop: 0.1 + 0.02 * wave(t, 1),
    hand: (knee) => ({ at: V(knee.x * 0.92, knee.y + 0.118, knee.z - 0.13), fingers: V(-0.25, -0.25, 1), palm: V(-0.1, -1, -0.1), elbow: V(1, -0.3, -0.7) }),
  }));
  add('lean', idle, 76, (t) => ({
    ...seated,
    stoop: 0.72 + 0.03 * wave(t, 1),
    hand: (knee) => ({ at: V(0.045, knee.y + 0.10, knee.z + 0.10), fingers: V(-0.35, -0.35, 1), palm: V(-1, -0.1, -0.2), elbow: V(1, -0.6, -0.1) }),
  }));
  add('chat', talk, 89, (t) => ({ ...seated, stoop: 0.12 + 0.03 * wave(t, 1), hand: null }));
  const clapping = (t: number, times: number, high: number) => (_: THREE.Vector3, shoulder: THREE.Vector3): HandGoal => {
    const apart = Math.abs(Math.sin(t * times * Math.PI));
    return { at: V(0.028 + 0.10 * apart, shoulder.y - 0.17 + high, shoulder.z + 0.31), fingers: V(-0.10 + 0.2 * apart, 0.85, 0.62), palm: V(-1, 0, 0.12), elbow: V(1, -0.75, -0.2) };
  };
  add('clap', idle, 61, (t) => ({ ...seated, stoop: 0.14 + 0.02 * wave(t, 1), hand: clapping(t, 5, 0) }));
  add('ovation', idle, 61, (t) => ({ height: tall - 0.02, behind: 0.02, hop: 0, sway: 0.03 * wave(t, 1), stoop: 0.05, hand: clapping(t, 5, 0.08) }));
  add('cheer', idle, 61, (t) => {
    const beat = Math.abs(Math.sin(t * 4 * Math.PI));
    return {
      height: tall - 0.075 + 0.055 * beat,
      behind: 0.03,
      hop: 0.11 * Math.max(0, beat - 0.35),
      sway: 0,
      stoop: -0.08,
      hand: (_, shoulder) => ({ at: V(shoulder.x + 0.17 + 0.05 * wave(t, 2), shoulder.y + 0.40 + 0.07 * beat, shoulder.z + 0.10), fingers: V(0.1 + 0.12 * wave(t, 2), 1, 0.06), palm: V(-0.55, 0, 1), elbow: V(1, -0.1, 0.25) }),
    };
  });
  add('pump', idle, 61, (t) => {
    const beat = 0.5 - 0.5 * Math.cos(t * 3 * Math.PI * 2);
    return {
      height: tall - 0.05 + 0.03 * beat,
      behind: 0.03,
      hop: 0,
      sway: 0.05 * wave(t, 1),
      stoop: 0,
      hand: () => ({ at: V(0.2, tall + 0.16, 0.16), fingers: V(-0.8, 0.1, 0.6), palm: V(-0.4, -0.6, -0.5), elbow: V(1, -0.5, -0.4) }),
      right: (_, shoulder) => ({ at: V(shoulder.x + 0.09, shoulder.y + 0.18 + 0.27 * beat, shoulder.z + 0.17 - 0.08 * beat), fingers: V(0, 1, 0.12), palm: V(-0.8, 0, 0.6), elbow: V(1, -0.5, 0.3) }),
    };
  });
}

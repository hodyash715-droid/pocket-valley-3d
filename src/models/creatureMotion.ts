import * as THREE from 'three';
import type { CreatureAnimState, CreatureAttackStyle } from '../types/game';

/**
 * Realistic picture (computers only): how a creature carries its body.
 *
 * The clips say what a step, a wing beat or a punch looks like. This decides when and how much:
 *  - Steps: the legs move by the distance really covered, so feet stay where they are put. Slow
 *    travel walks, fast travel runs, turning on the spot takes small steps, small bodies hop.
 *  - Weight: the spine leans into a start, a stop and a turn; the chest breathes, faster after effort.
 *  - Attention: the head turns to whoever the creature is watching, or looks round when it is alone;
 *    now and then it sniffs at the ground or shakes its coat.
 *  - Loose parts: arms, fingers, wings, tails and hair are pulled along by the body and swing after it.
 */

export type MotionKind = 'blob' | 'big' | 'flying';

export interface MotionClips {
  idle: THREE.AnimationAction | null;
  /** big: a walk; blob: a hop. */
  walk: THREE.AnimationAction | null;
  /** big: a run; flying: fast flight. */
  run: THREE.AnimationAction | null;
  celebrate: THREE.AnimationAction | null;
}

interface MotionParts {
  kind: MotionKind;
  group: THREE.Group;
  rigRoot: THREE.Group;
  model: THREE.Object3D;
  /** The body whose space the hair sways in. */
  body: THREE.Object3D | undefined;
  mixer: THREE.AnimationMixer;
  clips: MotionClips;
  /** Species size (1 = ordinary). */
  size: number;
  /** Shared with the materials, see rendering/creatureSkin.ts. */
  sway: Float32Array;
  wind: Float32Array;
  gone: Float32Array;
  tail: Float32Array;
  tailWave: Float32Array;
  /** How high it hangs in the air at rest (metres). */
  hover: number;
  /** It wears a tail, cape or scarf without bones. */
  trailing: boolean;
}

export interface MotionFrame {
  state: CreatureAnimState;
  /** 0..1 through the attack or the blow being taken, 0 when there is none. */
  attack: number;
  hit: number;
}

export interface CreatureMotion {
  strike(clip: THREE.AnimationAction | null, seconds: number, reach: number, style: CreatureAttackStyle): void;
  flinch(clip: THREE.AnimationAction | null, seconds: number): void;
  fall(clip: THREE.AnimationAction | null): void;
  rise(): void;
  setBody(pitch: number, roll: number, squash: number): void;
  setFocus(target: THREE.Vector3 | null, alert: boolean): void;
  update(dt: number, elapsed: number, frame: MotionFrame): void;
  /** How far the head could not turn towards what it watches: the eyes do the rest (radians). */
  readonly gaze: { x: number; y: number };
  /** Height of the body above its rest place, and how much of it is still there (for the ground shadow). */
  readonly rise01: number;
}

/** Wind over the valley, metres a hair tip gives way; the weather may raise it. */
export const creatureWind = { x: 0.35, z: 0.2, force: 0.012 };

const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;
const toward = (from: number, to: number, rate: number, dt: number): number => from + (to - from) * (1 - Math.exp(-rate * dt));
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Moves in a straight line by at most `step`. */
const creep = (from: number, to: number, step: number): number => (from < to ? Math.min(to, from + step) : Math.max(to, from - step));

/** A damped spring; `ring` 1 settles at once, lower values swing longer. */
class Spring {
  x = 0;
  v = 0;
  constructor(private readonly speed: number, private readonly ring: number) {}
  step(want: number, dt: number): number {
    const n = Math.max(1, Math.ceil(dt * 90));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += ((want - this.x) * this.speed * this.speed - this.v * 2 * this.ring * this.speed) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

/** Loose parts by bone name: how quickly they return (rad/s), how long they swing, how far they may bend. */
const LOOSE: readonly [RegExp, number, number, number][] = [
  [/^Head$/, 17, 0.45, 0.13],
  [/^UpperArm/, 15, 0.5, 0.22],
  [/^LowerArm/, 12.5, 0.38, 0.42],
  [/^(Middle|Index|Pinky|Thumb)1/, 14, 0.35, 0.4],
  [/^Wing2/, 19, 0.45, 0.22],
  [/^Wing3/, 15, 0.38, 0.34],
  [/^Wing4/, 12, 0.32, 0.5],
  [/^Body2$/, 11, 0.34, 0.4],
  [/^Body3$/, 9.5, 0.3, 0.5],
  [/^Body4$/, 8, 0.28, 0.6],
];
/** Small round bodies: the tuft, hat or horn on top. */
const LOOSE_BLOB: typeof LOOSE = [
  [/^Head2$/, 13, 0.32, 0.3],
  [/^Head3$/, 11, 0.28, 0.42],
];

interface LooseBone {
  bone: THREE.Bone;
  tip: THREE.Vector3;
  k: number;
  c: number;
  most: number;
  /** World place and speed of the tip, and where the clip had it a frame ago. */
  x: THREE.Vector3;
  v: THREE.Vector3;
  was: THREE.Vector3;
}

const q0 = new THREE.Quaternion();
const q1 = new THREE.Quaternion();
const q2 = new THREE.Quaternion();
const q3 = new THREE.Quaternion();
const e0 = new THREE.Euler(0, 0, 0, 'YXZ');
const v0 = new THREE.Vector3();
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const v3 = new THREE.Vector3();
const goal = new THREE.Vector3();
const goalSpeed = new THREE.Vector3();
const m0 = new THREE.Matrix4();
const back = new THREE.Matrix3();

/**
 * How a clip's feet meet the ground: for every moment of the round, how fast (skeleton units a round) the
 * planted foot slides back under the body. 0 = nothing touches the ground. Moving the clip on by the
 * ground covered divided by this keeps the planted foot exactly where it was put.
 */
interface Tread {
  grip: Float32Array;
  /** Units covered in a round, and the part of the round spent on the ground. */
  stride: number;
  ground: number;
}
const MOMENTS = 64;
const treads = new WeakMap<THREE.AnimationClip, Tread | null>();

function treadOf(action: THREE.AnimationAction | null, feet: readonly string[]): Tread | null {
  if (!action) return null;
  const clip = action.getClip();
  const known = treads.get(clip);
  if (known !== undefined) return known;
  const paths = feet.flatMap((name) => {
    const track = clip.tracks.find((t) => t.name === `${name}.position`);
    if (!track) return [];
    const at = (track as unknown as { createInterpolant(out: Float32Array): { evaluate(t: number): Float32Array } }).createInterpolant(new Float32Array(3));
    return [Array.from({ length: MOMENTS }, (_, i) => {
      const p = at.evaluate((clip.duration * i) / MOMENTS);
      return [p[1], p[2]] as const;
    })];
  });
  let tread: Tread | null = null;
  if (paths.length) {
    const ys = paths.flatMap((p) => p.map(([y]) => y));
    const low = Math.min(...ys);
    const band = low + (Math.max(...ys) - low) * 0.14;
    const raw = new Float32Array(MOMENTS);
    for (let i = 0; i < MOMENTS; i++) {
      const j = (i + 1) % MOMENTS;
      // the foot that bears the weight is the lowest one
      const p = paths.reduce((m, q) => (q[i][0] + q[j][0] < m[i][0] + m[j][0] ? q : m));
      raw[i] = (p[i][0] + p[j][0]) / 2 < band ? Math.max(0, p[i][1] - p[j][1]) * MOMENTS : 0;
    }
    const held = raw.filter((v) => v > 0);
    const mean = held.reduce((sum, v) => sum + v, 0) / Math.max(1, held.length);
    const grip = raw.map((v, i) => {
      if (v === 0) return 0;
      const near = (v + (raw[(i + 1) % MOMENTS] || v) + (raw[(i + MOMENTS - 1) % MOMENTS] || v)) / 3;
      return Math.max(near, mean * 0.4);
    });
    if (held.length) tread = { grip, stride: mean, ground: held.length / MOMENTS };
  }
  treads.set(clip, tread);
  return tread;
}

type Act = 'none' | 'look' | 'sniff' | 'shake' | 'stretch';
const ACT_TIME: Record<Act, number> = { none: 0, look: 2.6, sniff: 2.4, shake: 1.15, stretch: 1.9 };

export function createCreatureMotion(parts: MotionParts): CreatureMotion {
  const { kind, group, rigRoot, model, body, mixer, clips, size, sway, wind, gone, tail, tailWave, trailing, hover } = parts;
  const { idle, walk, run, celebrate } = clips;

  // ---- bones ----
  const bones = new Map<string, THREE.Bone>();
  model.traverse((o) => void ((o as THREE.Bone).isBone && bones.set(o.name, o as THREE.Bone)));
  const bone = (name: string): THREE.Bone | undefined => bones.get(name);
  const trunk = kind === 'big' ? bone('Body') : undefined;
  const belly = bone('Abdomen');
  const chest = bone('Torso');
  const neck = bone('Neck');
  const head = kind === 'blob' ? undefined : bone('Head');
  const hub = chest ?? bone('Body') ?? model;
  const chestParts = (chest?.children.filter((c) => (c as THREE.Bone).isBone) ?? []) as THREE.Bone[];
  model.updateWorldMatrix(true, true);
  // metres in a unit of the skeleton's own space, with the group at its natural size
  const armature = bone('Root')?.parent ?? bone('Body')?.parent ?? model;
  const unit = v0.setFromMatrixColumn(armature.matrixWorld, 0).length() / Math.max(1e-4, group.scale.x);

  const loose: LooseBone[] = [];
  model.traverse((o) => {
    if (!(o as THREE.Bone).isBone) return;
    const rule = (kind === 'blob' ? LOOSE_BLOB : LOOSE).find(([name]) => name.test(o.name));
    if (!rule) return;
    const next = o.children.find((c) => (c as THREE.Bone).isBone);
    const tip = next ? next.position.clone() : new THREE.Vector3(0, Math.max(o.position.length(), 0.05), 0);
    if (tip.lengthSq() < 1e-6) return;
    const [, speed, ring, most] = rule;
    // big bodies are heavy and slow, small ones quick
    const quick = speed / Math.sqrt(clamp(size, 0.6, 1.8));
    loose.push({ bone: o as THREE.Bone, tip, k: quick * quick, c: 2 * ring * quick, most, x: new THREE.Vector3(), v: new THREE.Vector3(), was: new THREE.Vector3() });
  });

  // Bones this file moves on top of the clip. The mixer only writes what changed, so they go back first.
  const touched = [...new Set([trunk, belly, chest, neck, head, ...chestParts, ...loose.map((l) => l.bone)])].filter((b): b is THREE.Bone => !!b);
  const kept = touched.map((b) => ({ b, p: b.position.clone(), q: b.quaternion.clone(), s: b.scale.clone() }));

  // ---- clips ----
  const feet = kind === 'big' ? ['FootL', 'FootR', 'PawL', 'PawR'] : ['Body'];
  const walkTread = treadOf(walk, feet);
  const runTread = kind === 'big' ? treadOf(run, feet) : null;
  for (const a of [idle, walk, run, celebrate]) {
    if (!a) continue;
    a.enabled = true;
    a.setEffectiveWeight(0);
    a.play();
  }
  idle?.setEffectiveWeight(1);
  if (idle) idle.time = Math.random() * idle.getClip().duration;
  let phase = Math.random();
  let moving = 0;
  let running = 0;
  let joy = 0;

  const shots = new Map<THREE.AnimationAction, number>();
  let shot: THREE.AnimationAction | null = null;
  const fire = (clip: THREE.AnimationAction | null, seconds: number): void => {
    shot = clip;
    if (!clip) return;
    clip.enabled = true;
    clip.reset();
    clip.setEffectiveTimeScale(clip.getClip().duration / seconds);
    clip.setEffectiveWeight(shots.get(clip) ?? 0);
    clip.play();
    if (!shots.has(clip)) shots.set(clip, 0);
  };

  // ---- travel ----
  let fresh = true;
  const last = new THREE.Vector3();
  let lastFace = 0;
  const speed = new THREE.Vector3();
  let turning = 0;
  let push = 0; // forward acceleration

  // ---- body ----
  const heavy = 1 / Math.sqrt(clamp(size, 0.6, 1.8));
  const pitch = new Spring(11 * heavy, 0.55);
  const roll = new Spring(10 * heavy, 0.5);
  const squash = new Spring(15 * heavy, 0.42);
  const lungeZ = new Spring(13 * heavy, 0.6);
  const headYaw = new Spring(8.5 * heavy, 0.8);
  const headPitch = new Spring(8.5 * heavy, 0.8);
  const hair = [new Spring(13, 0.26), new Spring(13, 0.26), new Spring(13, 0.26)];
  const tailSide = new Spring(6.5 * heavy, 0.28);
  const tailUp = new Spring(8 * heavy, 0.3);
  let tailBeat = Math.random() * 6;
  if (trailing && body) {
    // begins a quarter of a body length behind the middle, in the units the mesh was modelled in
    const skinned = body as THREE.SkinnedMesh;
    const { skeleton } = skinned;
    const metre = skeleton ? v0.setFromMatrixColumn(m0.multiplyMatrices(skeleton.bones[0].matrixWorld, skeleton.boneInverses[0]), 0).length() : 1;
    tail[3] = (0.27 * size) / Math.max(1e-4, metre);
  }
  const hubWas = new THREE.Vector3();
  const hubSpeed = new THREE.Vector3();
  let looseFresh = true;
  let fedPitch = 0;
  let fedRoll = 0;
  let fedSquash = 0;
  let fed = 0;
  let effort = 0;
  let breath = Math.random() * 6;
  let reach = 0;
  let style: CreatureAttackStyle = 'melee';
  let fallen = -1;
  let landed = false;
  let floor = 0;
  let drop = 0;
  let spin = 0;

  // ---- attention ----
  const focus = new THREE.Vector3();
  let watching = false;
  let alert = false;
  let calm = 0;
  let act: Act = 'none';
  let actTime = 0;
  let nextAct = 2 + Math.random() * 4;
  let actSide = 1;
  const gaze = { x: 0, y: 0 };
  let rise01 = 0;

  // ---- how near the eye is ----
  let away = 0;
  let unseen = 0;
  const seer = body as THREE.Mesh | undefined;
  if (seer) {
    seer.onBeforeRender = (_r, _s, camera) => {
      away = v0.setFromMatrixPosition(group.matrixWorld).distanceTo(v1.setFromMatrixPosition(camera.matrixWorld));
      unseen = 0;
    };
  }

  /** How far a fallen body still is from lying on the ground, in its own units: above it, or sunk into it (negative). */
  const restGap = (): number => {
    const skinned = body as THREE.SkinnedMesh | undefined;
    if (!skinned?.isSkinnedMesh) return 0;
    const count = skinned.geometry.attributes.position.count;
    const hop = Math.max(1, Math.floor(count / 140));
    const heights: number[] = [];
    for (let i = 0; i < count; i += hop) heights.push(skinned.getVertexPosition(i, v0).applyMatrix4(skinned.matrixWorld).y);
    heights.sort((x, y) => x - y);
    // a wing tip or a claw may dip into the grass, the body may not
    const low = heights[0] - group.position.y > 0 ? heights[0] : Math.min(group.position.y, heights[Math.floor(heights.length * 0.14)]);
    return (low - group.position.y) / Math.max(1e-4, group.scale.y);
  };

  /** Turns a bone about the body's own axes: yaw left, pitch down, roll. */
  const turnBone = (b: THREE.Bone | undefined, yaw: number, down: number, tilt: number): void => {
    if (!b?.parent) return;
    // the body's axes as the bone's parent sees them
    b.parent.matrixWorld.decompose(v0, q0, v1);
    rigRoot.matrixWorld.decompose(v0, q1, v1);
    q0.invert().multiply(q1);
    q2.setFromEuler(e0.set(down, yaw, tilt));
    q3.copy(q0).multiply(q2).multiply(q0.invert());
    b.quaternion.premultiply(q3);
  };

  const measure = (dt: number): void => {
    const p = group.position;
    const face = group.rotation.y;
    const dx = p.x - last.x;
    const dy = p.y - last.y;
    const dz = p.z - last.z;
    if (fresh || Math.hypot(dx, dz) > Math.max(0.6, dt * 24)) {
      // put down somewhere new: no lurch
      fresh = false;
      looseFresh = true;
      speed.set(0, 0, 0);
      turning = 0;
      push = 0;
    } else {
      const f = 1 - Math.exp(-16 * dt);
      const sin = Math.sin(face);
      const cos = Math.cos(face);
      const before = speed.x * sin + speed.z * cos;
      speed.x += (dx / dt - speed.x) * f;
      speed.y += (dy / dt - speed.y) * f;
      speed.z += (dz / dt - speed.z) * f;
      turning += (clamp(wrap(face - lastFace) / dt, -9, 9) - turning) * f;
      push = toward(push, clamp((speed.x * sin + speed.z * cos - before) / dt, -30, 30), 14, dt);
    }
    last.copy(p);
    lastFace = face;
  };

  /** Chooses between standing, walking and running, and moves the legs by the ground covered. */
  const steps = (dt: number, state: CreatureAnimState, forward: number, across: number): void => {
    const scale = group.scale.x;
    const pace = Math.hypot(forward, across);
    const own = state === 'walk' || pace < 0.7; // thrown back or dashing: the feet do not run along
    if (kind === 'flying') {
      running = toward(running, own || pace > 1 ? smooth(pace, 0.6, 3.4) : 0, 5, dt);
      moving = 0;
      const work = 1 + clamp(speed.y, 0, 2) * 0.35 + clamp(push, 0, 12) * 0.03 + effort * 0.2;
      idle?.setEffectiveTimeScale(work);
      run?.setEffectiveTimeScale((0.95 + 0.12 * Math.min(pace, 5)) * (0.7 + 0.3 * work));
      return;
    }
    const turnPace = kind === 'big' ? Math.abs(turning) * 0.24 * size * scale : Math.abs(turning) * 0.14 * size * scale;
    const legs = own ? Math.max(pace, turnPace) : 0;
    if (!walkTread) return;
    const metres = unit * scale;
    const natural = walkTread.stride * metres; // covered in a round of the walk, about one second long
    moving = toward(moving, smooth(legs / natural, 0.06, 0.42), legs > 0.05 ? 13 : 8, dt);
    running = toward(running, runTread ? smooth(legs / natural, 1.25, 2.3) : 0, 7, dt);
    const backwards = forward < -0.12 && -forward > Math.abs(across) ? -1 : 1;
    const fastest = kind === 'blob' ? 3.4 : 5.5;
    // legs that stop finish their step instead of freezing in the air
    const idleBeat = moving > 0.05 && legs < 0.05 ? 0.9 : 0;
    const bits = Math.max(1, Math.ceil(dt * 120));
    for (let i = 0; i < bits; i++) {
      const a = walkTread.grip[Math.floor(phase * MOMENTS) % MOMENTS];
      let beat: number;
      if (kind === 'blob') beat = a > 0 ? legs / (a * metres) : legs > 0.05 ? (1 - walkTread.ground) / 0.26 : 0; // a hop is in the air as long as it falls
      else {
        const b = runTread?.grip[Math.floor(((phase + 0.15) % 1) * MOMENTS) % MOMENTS] ?? 0;
        const walkBeat = legs / ((a || walkTread.stride) * metres);
        // running, both feet leave the ground between steps: faster means longer leaps, not only quicker legs
        const runBeat = b > 0 ? legs / (b * metres) : 1.9 + legs * 0.1;
        beat = THREE.MathUtils.lerp(walkBeat, runBeat, running);
      }
      phase = (phase + (backwards * clamp(beat, idleBeat, fastest) * dt) / bits + 1) % 1;
    }
    if (walk) {
      walk.setEffectiveTimeScale(0);
      walk.time = phase * walk.getClip().duration;
    }
    if (run && runTread) {
      run.setEffectiveTimeScale(0);
      run.time = ((phase + 0.15) % 1) * run.getClip().duration;
    }
  };

  const weigh = (dt: number, state: CreatureAnimState): void => {
    let total = 0;
    for (const [a, w] of shots) {
      const on = a === shot;
      const next = creep(w, on ? 1 : 0, dt / (on ? 0.07 : 0.2));
      shots.set(a, next);
      total += next;
    }
    const over = total > 1 ? 1 / total : 1;
    for (const [a, w] of shots) {
      a.setEffectiveWeight(w * over);
      if (w === 0 && a !== shot) {
        a.stop();
        shots.delete(a);
      }
    }
    const rest = Math.max(0, 1 - total);
    joy = creep(joy, state === 'celebrate' && celebrate !== idle ? 1 : 0, dt / 0.2);
    const base = rest * (1 - joy);
    celebrate?.setEffectiveWeight(celebrate === idle ? 0 : rest * joy);
    if (celebrate && celebrate !== idle) celebrate.setEffectiveTimeScale(1.15);
    if (kind === 'flying') {
      run?.setEffectiveWeight(base * running);
      idle?.setEffectiveWeight(base * (run ? 1 - running : 1));
      return;
    }
    idle?.setEffectiveWeight(base * (walk ? 1 - moving : 1));
    walk?.setEffectiveWeight(base * moving * (runTread ? 1 - running : 1));
    if (runTread) run?.setEffectiveWeight(base * moving * running);
  };

  /** Where the head wants to be: on what it watches, or on nothing much. */
  const attend = (dt: number, still: boolean): { yaw: number; down: number } => {
    let yaw = 0;
    let down = 0;
    if (watching && fallen < 0) {
      const eye = v0.setFromMatrixPosition((head ?? hub).matrixWorld);
      const dx = focus.x - eye.x;
      const dz = focus.z - eye.z;
      yaw = wrap(Math.atan2(dx, dz) - group.rotation.y);
      down = clamp(Math.atan2(eye.y - focus.y, Math.max(0.4, Math.hypot(dx, dz))), -0.5, 0.45);
      if (Math.abs(yaw) > 2) yaw = down = 0; // behind its back
    }
    calm = still && !alert ? calm + dt : 0;
    if (act === 'none') {
      nextAct -= calm > 0.8 ? dt : 0;
      if (nextAct <= 0) {
        const roll01 = Math.random();
        act = watching ? (roll01 < 0.5 ? 'look' : roll01 < 0.75 ? 'shake' : 'stretch') : roll01 < 0.42 ? 'look' : roll01 < 0.7 ? 'sniff' : roll01 < 0.87 ? 'shake' : 'stretch';
        actTime = 0;
        actSide = Math.random() < 0.5 ? -1 : 1;
      }
    } else {
      actTime += dt;
      if (actTime >= ACT_TIME[act] || (!still && act !== 'shake') || alert) {
        act = 'none';
        nextAct = 2.5 + Math.random() * 5;
      }
    }
    if (act === 'look') {
      yaw += actSide * 0.75 * (actTime < 1.2 ? 1 : actTime < 2.2 ? -0.7 : 0);
      down += -0.08;
    } else if (act === 'sniff') {
      yaw *= 0.2;
      down = 0.55 + 0.07 * Math.sin(actTime * 15) * smooth(actTime, 0.4, 0.7);
    } else if (act === 'stretch') down -= 0.3 * Math.sin((Math.PI * actTime) / ACT_TIME.stretch);
    return { yaw, down };
  };

  const swing = (dt: number): void => {
    const steps90 = Math.max(1, Math.ceil(dt * 90));
    const h = dt / steps90;
    for (const l of loose) {
      const { bone: b, x, v, was } = l;
      const parent = b.parent as THREE.Object3D;
      b.updateMatrix();
      b.matrixWorld.multiplyMatrices(parent.matrixWorld, b.matrix);
      const from = v0.setFromMatrixPosition(b.matrixWorld);
      goal.copy(l.tip).applyMatrix4(b.matrixWorld);
      const length = goal.distanceTo(from);
      if (looseFresh || length < 1e-4) {
        x.copy(goal);
        v.set(0, 0, 0);
        was.copy(goal);
        continue;
      }
      goalSpeed.copy(goal).sub(was).divideScalar(dt);
      for (let i = 1; i <= steps90; i++) {
        const t = i / steps90;
        // pulled to where the clip has it, and dragged a little by the air
        v.x += ((was.x + (goal.x - was.x) * t - x.x) * l.k - (v.x - goalSpeed.x * 0.94) * l.c) * h;
        v.y += ((was.y + (goal.y - was.y) * t - x.y) * l.k - (v.y - goalSpeed.y * 0.94) * l.c) * h;
        v.z += ((was.z + (goal.z - was.z) * t - x.z) * l.k - (v.z - goalSpeed.z * 0.94) * l.c) * h;
        x.addScaledVector(v, h);
      }
      was.copy(goal);
      const rest = v1.copy(goal).sub(from).normalize();
      const now = v2.copy(x).sub(from).normalize();
      const bend = Math.acos(clamp(rest.dot(now), -1, 1));
      if (bend > 1e-4) {
        q0.setFromUnitVectors(rest, now);
        // a soft stop, so nothing snaps at the end of its reach
        const allowed = l.most * Math.tanh(bend / l.most);
        q1.identity().slerp(q0, allowed / bend);
        parent.matrixWorld.decompose(v3, q2, v1);
        q3.copy(q2).invert().multiply(q1).multiply(q2);
        b.quaternion.premultiply(q3);
        b.updateMatrix();
        b.matrixWorld.multiplyMatrices(parent.matrixWorld, b.matrix);
        x.copy(l.tip).applyMatrix4(b.matrixWorld);
      }
    }
    looseFresh = false;
  };

  /** Hair tips trail the chest, give way to the air, and ripple in the wind. */
  const blow = (dt: number, elapsed: number): void => {
    const at = v0.setFromMatrixPosition(hub.matrixWorld);
    v1.copy(at).sub(hubWas).divideScalar(dt);
    if (looseFresh || v1.lengthSq() > 900) v1.set(0, 0, 0);
    hubWas.copy(at);
    const f = 1 - Math.exp(-22 * dt);
    const ax = clamp((v1.x - hubSpeed.x) * f / dt, -40, 40);
    const ay = clamp((v1.y - hubSpeed.y) * f / dt, -40, 40);
    const az = clamp((v1.z - hubSpeed.z) * f / dt, -40, 40);
    hubSpeed.lerp(v1, f);
    const pull = 0.0021;
    v2.set(
      hair[0].step(clamp(-ax * pull - hubSpeed.x * 0.0085, -0.05, 0.05), dt),
      hair[1].step(clamp(-ay * pull - hubSpeed.y * 0.0085, -0.05, 0.05), dt),
      hair[2].step(clamp(-az * pull - hubSpeed.z * 0.0085, -0.05, 0.05), dt)
    );
    if (v2.length() > 0.055) v2.setLength(0.055);
    if (!body) return;
    back.setFromMatrix4(m0.copy(body.matrixWorld).invert());
    v2.applyMatrix3(back);
    sway[0] = v2.x;
    sway[1] = v2.y;
    sway[2] = v2.z;
    sway[3] = elapsed;
    const gust = creatureWind.force * (0.7 + 0.3 * Math.sin(elapsed * 0.7) + 0.35 * Math.sin(elapsed * 1.9 + 1.3));
    v2.set(creatureWind.x, 0.12, creatureWind.z).normalize().multiplyScalar(gust).applyMatrix3(back);
    wind[0] = v2.x;
    wind[1] = v2.y;
    wind[2] = v2.z;
    if (!tail[3]) return;
    // the end of a tail comes round late in a turn and swings past; walking makes it wag
    const lively = fallen < 0 ? 1 : 0;
    const side = tailSide.step(clamp(turning * 0.05, -0.2, 0.2) * size * lively, dt);
    const up = tailUp.step(clamp(-hubSpeed.y * 0.05, -0.08, 0.08) * size * lively, dt);
    tailBeat = (tailBeat + dt * (1.5 + 3.4 * moving + 1.8 * effort)) % (Math.PI * 2);
    v1.setFromMatrixColumn(group.matrixWorld, 0).normalize();
    v2.copy(v1).multiplyScalar(side).applyMatrix3(back);
    v3.set(0, up, 0).applyMatrix3(back);
    tail[0] = v2.x + v3.x;
    tail[1] = v2.y + v3.y;
    tail[2] = v2.z + v3.z;
    v2.copy(v1).multiplyScalar((0.05 + 0.035 * Math.max(moving, running)) * size * lively).applyMatrix3(back);
    tailWave[0] = v2.x;
    tailWave[1] = v2.y;
    tailWave[2] = v2.z;
    tailWave[3] = tailBeat;
  };

  return {
    gaze,
    get rise01() {
      return rise01;
    },
    strike(clip, seconds, far, how) {
      fire(clip, seconds);
      reach = far;
      style = how;
      effort = Math.min(1, effort + 0.35);
      act = 'none';
    },
    flinch(clip, seconds) {
      if (fallen < 0) fire(clip, seconds);
      // knocked back and off its line, then the body finds its feet again
      lungeZ.v -= 3.4 * Math.sqrt(size);
      pitch.v -= 3.6;
      roll.v += (Math.random() < 0.5 ? -1 : 1) * 2.4;
      squash.v += 2.2;
      effort = Math.min(1, effort + 0.35);
      act = 'none';
    },
    fall(clip) {
      fire(clip, kind === 'blob' ? 0.5 : 0.78);
      fallen = 0;
      landed = false;
      drop = 0;
    },
    rise() {
      if (fallen < 0) return;
      fallen = -1;
      gone[0] = 0;
      shot = null;
    },
    setBody(p, r, s) {
      fedPitch = p;
      fedRoll = r;
      fedSquash = s;
      fed = 0.25;
    },
    setFocus(target, isAlert) {
      watching = !!target;
      alert = isAlert;
      if (target) focus.copy(target);
    },
    update(dt, elapsed, { state, attack, hit }) {
      if (dt <= 0) return;
      unseen++;
      const near = away < 30 && unseen < 45;
      measure(dt);
      fed -= dt;
      const sin = Math.sin(group.rotation.y);
      const cos = Math.cos(group.rotation.y);
      const forward = speed.x * sin + speed.z * cos;
      const across = speed.x * cos - speed.z * sin;
      const pace = Math.hypot(forward, across);
      if (attack <= 0 && hit <= 0 && fallen < 0) shot = null;

      // 1. the clips
      for (const { b, p, q, s } of kept) {
        b.position.copy(p);
        b.quaternion.copy(q);
        b.scale.copy(s);
      }
      steps(dt, state, forward, across);
      weigh(dt, state);
      mixer.update(dt);
      for (const { b, p, q, s } of kept) {
        p.copy(b.position);
        q.copy(b.quaternion);
        s.copy(b.scale);
      }

      // 2. weight and effort
      effort = clamp(effort + (pace > 2 ? 0.16 : -0.09) * dt, alert ? 0.35 : 0, 1);
      breath += dt * (1.9 + 5.2 * effort);
      const air = Math.sin(breath) * (0.011 + 0.014 * effort) * (fallen > 0.6 ? 0 : 1);
      const lean = clamp(forward * 0.028 + push * 0.012, -0.2, 0.26);
      const bank = clamp(-across * 0.03 - turning * (0.012 + 0.03 * Math.min(pace, 3)), -0.26, 0.26);
      const p = pitch.step(fed > 0 ? fedPitch : lean * (kind === 'flying' ? 1.3 : 1), dt);
      const r = roll.step(fed > 0 ? fedRoll : bank, dt);
      const sq = squash.step(fed > 0 ? fedSquash : 0, dt);
      const z = lungeZ.step(0, dt);

      let posX = 0;
      let posY = 0;
      let posZ = clamp(z, -0.5, 0.5);
      let rotX = 0;
      let rotY = 0;
      let rotZ = 0;
      let press = sq;
      let scale = 1;

      if (state === 'evolve') {
        spin = (spin + (2.6 + 6 * Math.min(1, elapsed)) * dt) % (Math.PI * 2);
        posY += (0.24 + Math.sin(elapsed * 6.5) * 0.08) * size;
        rotY = spin;
        scale = 1 + Math.sin(elapsed * 16) * 0.06;
      } else spin = 0;
      if (state === 'celebrate') {
        const beat = Math.sin((elapsed + phase) * 5.6);
        posY += Math.abs(beat) * 0.17 * size;
        press += 0.1 * (1 - smooth(Math.abs(beat), 0, 0.45)) - 0.03;
      }
      if (kind === 'flying' && fallen < 0) {
        // held up by moving air: never quite still
        const t = elapsed + phase * 9;
        posY += (Math.sin(t * 1.9) * 0.034 + Math.sin(t * 3.1 + 1) * 0.016) * size;
        posX += Math.sin(t * 0.83) * 0.045 * size;
        rotZ -= Math.cos(t * 0.83) * 0.035;
      }

      if (attack > 0 && fallen < 0) {
        const k = size * reach;
        if (attack < 0.26) {
          const t = smooth(attack, 0, 0.26);
          posZ -= t * 0.2 * k;
          rotX -= t * 0.1 * reach;
          press += t * 0.1 * Math.max(reach, 0.4);
        } else if (attack < 0.62) {
          const t = (attack - 0.26) / 0.36;
          const burst = Math.sin(t * Math.PI);
          posZ += (-0.2 * (1 - t) + burst * 0.72) * k;
          posY += burst * 0.14 * k;
          rotX += burst * 0.16 * reach;
          press += (0.1 * (1 - t) - 0.13 * burst) * Math.max(reach, 0.4);
        } else {
          const t = (attack - 0.62) / 0.38;
          posZ -= Math.sin(t * Math.PI) * (1 - t) * 0.1 * k;
          press += Math.sin(t * Math.PI) * 0.07 * reach;
        }
        if (style === 'ranged') rotX -= 0.05 * Math.sin(attack * Math.PI * 2);
      }

      if (fallen >= 0) {
        fallen += dt;
        if (!landed && fallen > (kind === 'blob' ? 0.36 : 0.6)) {
          landed = true;
          squash.v += 3.4;
        }
        // nothing holds a flyer up any more: down onto the ground, and never into it
        if (hover) {
          if (fallen < 0.9) floor = restGap() - drop;
          drop = floor < 0 ? Math.min(-floor, hover) : -Math.min(floor, hover) * Math.min(1, (Math.max(0, fallen - 0.2) / 0.42) ** 2);
          posY += drop;
        }
        gone[0] = clamp((fallen - 0.9) / 0.8, 0, 1);
      }

      // the spine takes most of a lean where there is one; round bodies tip as a whole
      const share = kind === 'big' ? 0.38 : 1;
      if (state !== 'evolve' && fallen < 0) {
        rotX += p * share;
        rotZ += r * (kind === 'big' ? 0.5 : 1);
      }
      if (kind === 'blob' && fallen < 0) press -= air * 2.2;
      press = clamp(press, -0.3, 0.3);

      // 3. attention
      const still = pace < 0.12 && Math.abs(turning) < 0.5 && state === 'idle' && attack <= 0 && hit <= 0 && fallen < 0;
      const { yaw, down } = attend(dt, still);
      const reachYaw = kind === 'blob' ? 0.42 : 1.05;
      const y = headYaw.step(clamp(yaw, -reachYaw, reachYaw), dt);
      const d = headPitch.step(clamp(down, kind === 'blob' ? -0.12 : -0.4, kind === 'blob' ? 0.22 : 0.6), dt);
      gaze.x = toward(gaze.x, clamp(yaw - y, -0.4, 0.4), 12, dt);
      gaze.y = toward(gaze.y, clamp(down - d, -0.25, 0.25), 12, dt);
      const quiver = act === 'shake' ? Math.sin(actTime * 34) * Math.sin((Math.PI * actTime) / ACT_TIME.shake) : 0;
      if (kind === 'blob') {
        rotY += y;
        rotX += d;
        rotZ += quiver * 0.12;
        rotY += quiver * 0.1;
      }

      rigRoot.position.set(posX, posY, posZ);
      rigRoot.rotation.set(rotX, rotY, rotZ);
      const wide = scale * (1 + press * 0.5);
      rigRoot.scale.set(wide, scale * (1 - press), wide);
      rise01 = posY;

      if (near && fallen < 0) {
        group.updateMatrixWorld(true);
        const up = down < 0 ? 1 : 0.8;
        if (trunk) {
          // the weight goes from one leg to the other, and sinks when it expects a blow
          const t = elapsed * (alert ? 2.3 : 0.62) + phase * 6;
          const stand = (1 - moving) * (state === 'idle' ? 1 : 0);
          trunk.position.x += (Math.sin(t) * (alert ? 0.03 : 0.022) * size * stand) / unit;
          trunk.position.y -= ((alert ? 0.03 : 0) * size * stand) / unit;
          turnBone(belly, 0, p * 0.32, r * 0.25 - Math.sin(t) * 0.035 * stand);
        }
        turnBone(chest, y * 0.2 + quiver * 0.2, (kind === 'big' ? p * 0.3 : 0) + d * 0.18 + (alert ? 0.05 : 0) - (act === 'stretch' ? 0.22 * Math.sin((Math.PI * actTime) / ACT_TIME.stretch) : 0), r * (kind === 'big' ? 0.25 : 0) + quiver * 0.1);
        turnBone(neck, y * 0.35 + quiver * 0.16, d * 0.4 - p * 0.3, -r * 0.2);
        // the head stays level while the body works under it
        turnBone(head, y * 0.45 * up + quiver * 0.22, d * 0.42 - p * 0.3, -r * 0.4 + y * 0.08);
        if (chest) {
          chest.scale.multiplyScalar(1 + air);
          for (const c of chestParts) c.scale.multiplyScalar(1 / (1 + air));
        }
      }

      // 4. what hangs from the body
      if (near) {
        group.updateMatrixWorld(true);
        blow(dt, elapsed);
        swing(dt);
      } else looseFresh = true;
    },
  };
}

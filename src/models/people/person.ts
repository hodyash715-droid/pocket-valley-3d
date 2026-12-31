import * as THREE from 'three';
import type { Motion, Motions, PersonMesh, PersonPart } from './files';
import { extraPieces, type Extra } from './extras';
import { personMaterial, type PersonDyes } from './materials';
import { PoseMixer } from './pose';
import { throwsLampShadow, throwsNoLampShadow } from '../../rendering/lampShadow';
import { simplerInSunShadow } from '../../rendering/sunShadow';

export type Gesture = 'interact' | 'cheer' | 'throw' | 'land' | 'use' | 'flinch' | 'command' | 'call' | 'slump';

const GESTURE_SPEED: Record<Gesture, number> = { interact: 1.5, cheer: 1.1, throw: 1.35, land: 1.7, use: 1.4, flinch: 1.0, command: 0.5, call: 1, slump: 1 };
/** Distance in metres, for a 45 degree lens, at which the next plainer body takes over. */
const LEVEL_AT = [9, 24];
/** The hat band lies this far above the head joint. */
const HAT_LINE = 0.092;

/** Bones as plain numbers: no scene objects, and uploaded only when the pose changed. */
class PoseSkeleton extends THREE.Skeleton {
  dirty = true;
  constructor(matrices: Float32Array) {
    super(Array.from({ length: matrices.length / 16 }, () => new THREE.Bone()));
    this.boneMatrices.set(matrices);
    this.computeBoneTexture();
  }
  override update(): void {
    if (!this.dirty || !this.boneTexture) return;
    this.boneTexture.needsUpdate = true;
    this.dirty = false;
  }
}

/** A skinned mesh whose bones already live in the body's own space. */
class BodyMesh extends THREE.SkinnedMesh {
  override updateMatrixWorld(force?: boolean): void {
    THREE.Mesh.prototype.updateMatrixWorld.call(this, force);
  }
}

export interface PersonState {
  moving: boolean;
  running: boolean;
  airborne: boolean;
}

export interface PersonPieces {
  sex: 'm' | 'f';
  outfit: PersonPart;
  head: PersonPart;
  hair: PersonMesh | null;
  /** Fur on collars and mantles: hair that belongs to the outfit. */
  fur: PersonMesh | null;
  furColour?: THREE.Color;
  hat: PersonPart | null;
  hatDyes?: PersonDyes;
  /** How far the hat leans back, in radians. */
  hatTilt?: number;
  /** Something small worn over the clothes. */
  extra?: Extra;
  strands: THREE.Texture;
  motions: Motions;
  dyes: PersonDyes;
  scale: number;
  idle: 'idle' | 'folded' | 'talking';
  /** 0..1: shifts the idle so that a crowd does not breathe as one. */
  offset: number;
  isPlayer: boolean;
  /** 0..1: how close together the feet stand; long skirts need it. */
  stance: number;
}

/** Where the player stands: people turn their heads towards whoever comes close. */
export const visitor = new THREE.Vector3(0, -1000, 0);
/** While creatures fight, everybody near looks at them; `thrill` (0..1) jumps up when a blow lands. */
export const stage: { fight: THREE.Vector3 | null; thrill: number } = { fight: null, thrill: 0 };
/** A foot that comes down: where, how hard (0..1), and whether it is the player's own. */
export interface Footfall {
  x: number;
  y: number;
  z: number;
  force: number;
  /** A jump that lands on both feet. */
  landing: boolean;
  player: boolean;
}
/** Whoever wants to hear the steps of people (main.ts). */
export const footfalls: { heard: ((step: Footfall) => void) | null } = { heard: null };
const foot: Footfall = { x: 0, y: 0, z: 0, force: 0, landing: false, player: false };
/** The heel meets the ground just after the foot was farthest ahead (part of a stride). */
const HEEL = 0.11;
/** Which foot came down last. */
const side = (stride: number): number => Math.floor(((stride - HEEL + 1) % 1) * 2);
const here = new THREE.Vector3();
const eye = new THREE.Vector3();

export class Person {
  readonly root = new THREE.Group();
  private readonly pose: PoseMixer;
  private readonly skeleton: PoseSkeleton;
  private readonly bodies: { mesh: BodyMesh; levels: THREE.BufferGeometry[] }[] = [];
  private readonly last = new THREE.Vector3(NaN, 0, 0);
  private speed = 0;
  private stride = 0;
  /** Seconds since a foot came down. */
  private trodden = 0;
  private mode: 'idle' | 'move' | 'air' | 'gesture' = 'idle';
  private gesture: Gesture | null = null;
  private seen = 0;
  private level = 0;
  private wait = 0;
  private readonly walk: Motion;
  private readonly jog: Motion;
  private readonly sprint: Motion;

  constructor(private readonly p: PersonPieces) {
    this.root.name = 'person';
    this.root.scale.setScalar(p.scale);
    this.pose = new PoseMixer(p.motions, p.sex, p.outfit.mesh.joints);
    this.walk = this.pose.motion('walk');
    this.jog = this.pose.motion('jog');
    this.sprint = this.pose.motion('sprint');
    this.pose.start(this.pose.motion(p.idle), 0.001, p.offset);
    this.pose.play(0, 1, true);
    this.pose.gather(p.stance);
    this.pose.build(1);
    this.skeleton = new PoseSkeleton(this.pose.matrices);
    const add = (mesh: PersonMesh, material: THREE.MeshStandardMaterial): BodyMesh => {
      const body = new BodyMesh(mesh.levels[0], material);
      body.skeleton = this.skeleton;
      body.bindMatrix.copy(mesh.unpack);
      body.boundingSphere = mesh.levels[0].boundingSphere!.clone();
      body.boundingBox = mesh.levels[0].boundingBox!.clone();
      body.castShadow = true;
      body.receiveShadow = true;
      this.bodies.push({ mesh: body, levels: mesh.levels });
      simplerInSunShadow(body, () => mesh.levels[Math.min(Math.max(1, this.level), mesh.levels.length - 1)]);
      this.root.add(body);
      return body;
    };
    add(p.outfit.mesh, personMaterial('outfit', p.outfit, p.dyes));
    add(p.head.mesh, personMaterial('skin', p.head));
    const top = p.motions.names.indexOf('head') * 3;
    const joints = p.outfit.mesh.joints;
    // under a hat the hair ends at the hat band
    const band = p.hat ? { y: joints[top + 1] + HAT_LINE + 0.012, z: joints[top + 2] + 0.012, lean: Math.tan(p.hatTilt ?? 0.1) } : undefined;
    if (p.hair) add(p.hair, personMaterial('hair', { colour: p.strands }, p.dyes, band));
    if (p.hat) {
      const hat = add(p.hat.mesh, personMaterial('outfit', p.hat, p.hatDyes));
      // hats are made for one head and sit on every other one in the same place
      const own = p.hat.mesh.joints;
      const e = hat.bindMatrix.elements;
      for (let k = 0; k < 3; k++) e[12 + k] += joints[top + k] - own[top + k];
    }
    if (p.extra) for (const e of extraPieces(p.extra, p.outfit.mesh, p.hat?.mesh ?? null, p.motions.names)) add(e.mesh, e.material);
    if (p.fur) add(p.fur, personMaterial('hair', { colour: p.strands }, { hair: p.furColour }));
    this.bodies[0].mesh.onBeforeRender = (_renderer, _scene, camera) => {
      if (camera.userData.lampShadow) return;
      this.seen = 3;
      const lens = camera as THREE.PerspectiveCamera;
      eye.setFromMatrixPosition(camera.matrixWorld);
      const distance = eye.distanceTo(here.setFromMatrixPosition(this.root.matrixWorld)) * (lens.isPerspectiveCamera ? Math.tan((lens.fov * Math.PI) / 360) / 0.414 : 1);
      this.level = distance < LEVEL_AT[0] ? 0 : distance < LEVEL_AT[1] ? 1 : 2;
    };
    throwsLampShadow(this.root, (ball) => {
      const size = this.root.getWorldScale(eye).y;
      ball.center.setFromMatrixPosition(this.root.matrixWorld).y += 0.95 * size;
      ball.radius = 1.12 * size;
    }, (on, close) => {
      const level = this.seen > 0 ? this.level : 2;
      for (const b of this.bodies) b.mesh.geometry = b.levels[Math.min(on ? (close ? Math.max(1, level) : 2) : level, b.levels.length - 1)];
    });
  }

  play(kind: Gesture): void {
    this.mode = 'gesture';
    this.gesture = kind;
    this.pose.start(this.pose.motion(kind), 0.12);
  }

  update(dt: number, state: PersonState): void {
    const { pose, p } = this;
    this.root.getWorldPosition(here);
    if (p.isPlayer) visitor.copy(here);
    // the feet follow the ground really covered, so they do not slide
    const moved = Number.isNaN(this.last.x) || dt <= 0 ? 0 : Math.hypot(here.x - this.last.x, here.z - this.last.z) / dt;
    this.last.copy(here);
    const pace = moved > 25 ? this.speed : moved;
    this.speed += (pace - this.speed) * Math.min(1, dt * 12);
    this.trodden += dt;

    if (state.airborne) this.enter('air', 0.12);
    else if (state.moving) this.enter('move', 0.16);
    else if (this.mode !== 'gesture') this.enter('idle', 0.28);

    // whoever is out of sight still throws a shadow: the roughest shape is enough for that
    const level = this.seen > 0 ? this.level : 2;
    for (const b of this.bodies) b.mesh.geometry = b.levels[Math.min(level, b.levels.length - 1)];

    // out of sight: keep time, but move only now and then
    this.wait += dt;
    if (this.seen <= 0 && this.wait < 0.4 && this.mode !== 'gesture') return;
    if (this.level === 2 && this.wait < 0.05) return;
    const step = this.wait;
    this.wait = 0;
    this.seen--;

    if (this.mode === 'move') {
      this.move(step, state.running);
      // under a long skirt the steps stay short
      if (p.stance > 0.6) pose.gather(0.55);
    } else if (this.mode === 'gesture' && this.gesture) {
      if (pose.play(step, GESTURE_SPEED[this.gesture], false)) {
        this.gesture = null;
        this.enter('idle', 0.3);
        pose.play(0, 1, true);
        pose.gather(p.stance);
      }
    } else {
      pose.play(step, 1, true);
      if (this.mode === 'idle') pose.gather(p.stance);
    }

    this.glance(step);
    pose.build(step);
    this.skeleton.boneMatrices.set(pose.matrices);
    this.skeleton.dirty = true;
  }

  private enter(mode: 'idle' | 'move' | 'air', seconds: number): void {
    if (this.mode === mode) return;
    if (this.mode === 'air') this.tread(0.9, true);
    // the foot that is still in the air comes down when somebody stops
    else if (this.mode === 'move' && mode === 'idle' && this.speed > 0.6 && this.trodden > 0.22) this.tread(0.28);
    const { pose } = this;
    this.mode = mode;
    this.gesture = null;
    if (mode === 'move') {
      pose.ease(seconds);
      pose.stop();
      this.stride = 0;
    } else pose.start(pose.motion(mode === 'air' ? 'air' : this.p.idle), seconds);
  }

  private tread(force: number, landing = false): void {
    if (!footfalls.heard || (this.seen <= 0 && !this.p.isPlayer)) return;
    this.trodden = 0;
    foot.x = here.x;
    foot.y = here.y;
    foot.z = here.z;
    foot.force = force;
    foot.landing = landing;
    foot.player = this.p.isPlayer;
    footfalls.heard(foot);
  }

  /** Walk, jog and sprint share one stride and melt into each other with the speed. */
  private move(dt: number, running: boolean): void {
    const { pose, walk, jog, sprint } = this;
    const v = Math.max(this.speed / this.p.scale, running ? 4 : 1);
    const cycle = (m: Motion): number => m.speed * pose.length(m);
    const low = v < jog.speed ? walk : jog;
    const high = v < jog.speed ? jog : sprint;
    const t = Math.min(1, Math.max(0, (v - low.speed) / (high.speed - low.speed)));
    // a person hurries into a jog early instead of walking absurdly fast
    const mix = low === walk ? Math.min(1, t * 1.7) : t;
    const reach = cycle(low) * (1 - mix) + cycle(high) * mix;
    const before = this.stride;
    this.stride = (this.stride + (dt * v) / reach) % 1;
    // one foot at the start of the stride, the other half a stride later
    if (side(before) !== side(this.stride)) this.tread(Math.min(1, 0.3 + v * 0.085));
    pose.sample(low, (this.stride + low.foot) % 1);
    if (mix > 0.01) pose.sample(high, (this.stride + high.foot) % 1, mix);
  }

  /** Look at a visitor who stands close and in front. */
  private glance(dt: number): void {
    const { pose, p } = this;
    let turn = 0;
    const at = stage.fight ?? (p.isPlayer ? null : visitor);
    if (at && this.mode === 'idle') {
      const dx = at.x - here.x;
      const dz = at.z - here.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < (stage.fight ? 200 : 64) && d2 > 0.2) {
        const e = this.root.matrixWorld.elements;
        const across = dx * e[0] + dz * e[2];
        const front = dx * e[8] + dz * e[10];
        const angle = Math.atan2(across, front);
        if (Math.abs(angle) < 1.9) turn = Math.max(-1.05, Math.min(1.05, angle));
      }
    }
    pose.look += (turn - pose.look) * Math.min(1, dt * 4);
    if (Math.abs(pose.look) < 0.002) pose.look = 0;
  }

  dispose(): void {
    throwsNoLampShadow(this.root);
    this.root.removeFromParent();
    this.skeleton.dispose();
    for (const b of this.bodies) (b.mesh.material as THREE.Material).dispose();
  }
}

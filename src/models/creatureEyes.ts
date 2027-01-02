import * as THREE from 'three';
import type { CreatureSkin } from '../rendering/creatureSkin';
import { atOnce, type Steps } from '../rendering/inSlices';
import { CREATURE_ANATOMY } from './creatureAnatomy';

/**
 * Living eyes (computers only). The eyeballs in the models are plain balls: here every vertex of one
 * learns where on the ball it sits, so the skin shader can paint lids, iris and pupil on it; and every
 * creature gets a small life of its own behind them: it blinks, glances about, frowns in a fight,
 * winces when it is hit and shuts its eyes when it faints.
 */

const marked = new WeakSet<THREE.BufferGeometry>();

/**
 * Bakes onto a model's meshes 'lsEye' (place on the eyeball in the eye's own axes, side of the head)
 * and, where the shine is not baked into a map, 'lsWear' (the shine of the paint, see creatureAnatomy.ts).
 */
export const markBody = (model: THREE.Object3D, asset: string): void => atOnce(markSteps(model, asset));

/** The same a little at a time, see inSlices.ts. */
export function* markSteps(model: THREE.Object3D, asset: string): Steps {
  const { eyes = [], wear } = CREATURE_ANATOMY[asset] ?? {};
  const bodies: THREE.BufferGeometry[] = [];
  model.traverse((o) => void ((o as THREE.Mesh).isMesh && bodies.push((o as THREE.Mesh).geometry)));
  for (const geo of bodies) {
    if (marked.has(geo)) continue;
    const out = new Float32Array(geo.attributes.position.count * 4);
    let any = false;
    for (let e = 0; e < eyes.length; e += 8) {
      any = markEye(geo, eyes.slice(e, e + 8), out) || any;
      yield;
    }
    if (any) geo.setAttribute('lsEye', new THREE.BufferAttribute(out, 4));
    if (wear) {
      const uv = geo.attributes.uv;
      const shine = new Float32Array(uv.count);
      for (let i = 0; i < uv.count; i++) shine[i] = wear[`${Math.min(31, Math.floor(uv.getX(i) * 32))},${Math.min(31, Math.floor(uv.getY(i) * 32))}`] ?? 0.5;
      geo.setAttribute('lsWear', new THREE.BufferAttribute(shine, 1));
    }
    marked.add(geo);
    yield;
  }
}

function markEye(geo: THREE.BufferGeometry, eye: readonly number[], out: Float32Array): boolean {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const [cx, cy, cz, r, fx, fy, fz, side] = eye;
  // everything that lies on the ball (and the bead that some have for a pupil)...
  const [near, far] = Math.abs(side) > 1 ? [0.5, 1.4] : [0.9, 1.08];
  const on = new Map<number, number>();
  for (let i = 0; i < pos.count; i++) {
    const d = Math.hypot(pos.getX(i) - cx, pos.getY(i) - cy, pos.getZ(i) - cz) / r;
    if (d > near && d < far) on.set(i, i);
  }
  if (on.size < 100) return false;
  // ...except skin that only happens to touch it: that belongs to triangles that lead away
  const find = (a: number): number => {
    while (on.get(a) !== a) a = on.get(a)!;
    return a;
  };
  const join = (a: number, b: number): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) on.set(ra, rb);
  };
  const spots = new Map<string, number>();
  for (const i of on.keys()) {
    const key = `${Math.round((pos.getX(i) / r) * 2e3)},${Math.round((pos.getY(i) / r) * 2e3)},${Math.round((pos.getZ(i) / r) * 2e3)}`;
    const other = spots.get(key);
    if (other === undefined) spots.set(key, i);
    else join(i, other);
  }
  const leads = new Set<number>();
  const idx = geo.index;
  const n = idx ? idx.count : pos.count;
  const away: number[] = [];
  for (let t = 0; t < n; t += 3) {
    const tri = [0, 1, 2].map((k) => (idx ? idx.getX(t + k) : t + k));
    const inside = tri.filter((v) => on.has(v));
    for (let k = 1; k < inside.length; k++) join(inside[0], inside[k]);
    if (inside.length > 0 && inside.length < 3) away.push(inside[0]);
  }
  for (const v of away) leads.add(find(v));
  // the eye's own axes: out through the pupil, up, and to its left
  const f = new THREE.Vector3(fx, fy, fz).normalize();
  const x = new THREE.Vector3(0, 1, 0).cross(f).normalize();
  const y = new THREE.Vector3().crossVectors(f, x);
  const v = new THREE.Vector3();
  let count = 0;
  for (const i of on.keys()) {
    if (leads.has(find(i))) continue;
    v.set(pos.getX(i) - cx, pos.getY(i) - cy, pos.getZ(i) - cz);
    out[i * 4] = v.dot(x);
    out[i * 4 + 1] = v.dot(y);
    out[i * 4 + 2] = v.dot(f);
    out[i * 4 + 3] = Math.sign(side);
    count++;
  }
  return count > 0;
}

type Rgb = readonly [number, number, number];
/** Iris: colour at the rim, colour round the pupil. */
const IRIS: Record<string, readonly [Rgb, Rgb]> = {
  fire: [[0.62, 0.17, 0.01], [0.95, 0.55, 0.04]],
  water: [[0.55, 0.32, 0.03], [0.85, 0.66, 0.18]],
  grass: [[0.42, 0.2, 0.02], [0.72, 0.5, 0.07]],
  electric: [[0.1, 0.25, 0.42], [0.4, 0.72, 0.8]],
  metal: [[0.55, 0.3, 0.03], [0.95, 0.68, 0.16]],
  rock: [[0.5, 0.2, 0.03], [0.82, 0.48, 0.08]],
  wind: [[0.62, 0.3, 0.02], [0.92, 0.66, 0.1]],
  normal: [[0.16, 0.07, 0.025], [0.42, 0.21, 0.06]],
};

const SLIT = ['dragon', 'solarw', 'sunsov', 'fish', 'tidal', 'abyss', 'demon', 'cinder', 'infern', 'volcan', 'hywirl', 'shard', 'prism', 'diamon', 'squidle', 'nimbray', 'zeph', 'aether'];
const BAR = ['frog', 'tadbit', 'venoleap', 'toxileap', 'miasmaw', 'alpaking', 'volt'];
/** Lightning with a warm look: amber eyes. */
const AMBER = ['jerbolt', 'wattaby', 'voltaroo', 'boomeroo', 'marsupiter'];

export function creatureSkin(asset: string, type: string, fold: number): CreatureSkin {
  const a = CREATURE_ANATOMY[asset] ?? {};
  const has = (list: string[]): boolean => list.some((k) => asset.includes(k));
  const [rim, inner] = has(AMBER) ? IRIS.wind : IRIS[type] ?? IRIS.normal;
  return {
    unit: 1,
    fold,
    scaled: !!a.scaled,
    metal: !!a.metal,
    coated: !!(a.fur || a.down),
    eyeLive: new Float32Array([OPEN, LOWER, 0, 0]),
    eyeLook: new Float32Array([0.12, 0.4, has(SLIT) ? 1 : has(BAR) && !asset.includes('evo-voltemp') && !has(AMBER) ? 2 : 0, 0]),
    iris: new THREE.Color(...rim),
    irisInner: new THREE.Color(...inner),
    lid: new THREE.Color(a.lid ?? 0x808080),
    sway: new Float32Array(4),
    wind: new Float32Array(3),
    gone: new Float32Array(1),
    tail: new Float32Array(4),
    tailWave: new Float32Array(4),
  };
}

/** Lids at rest: how far the upper and lower one stand from the middle of the eye (radians). */
const OPEN = 0.56;
const LOWER = 0.52;

export interface EyeMood {
  /** 0 calm .. 1 fighting. */
  temper: number;
  /** 0..1 how far the eyes are pinched shut (a hit), 1 = closed (fainted). */
  shut: number;
  /** 0 day .. 1 night: pupils widen. */
  dark: number;
  /** What the head could not turn far enough for (radians): left, down. */
  gaze?: { x: number; y: number };
}

/** Drives one creature's eyes; call `update` every frame. */
export function createEyeLife(skin: CreatureSkin): { update(dt: number, mood: EyeMood): void } {
  const { eyeLive, eyeLook } = skin;
  let nextBlink = 0.6 + Math.random() * 4;
  let blink = 1; // 0 starts a blink, 1 done
  let nextGlance = Math.random() * 2;
  let gx = 0, gy = 0, tx = 0, ty = 0;
  let temper = 0;
  let shut = 0;
  let pupil = 0.4;
  const toward = (from: number, to: number, rate: number, dt: number): number => from + (to - from) * (1 - Math.exp(-rate * dt));
  return {
    update(dt, mood) {
      nextBlink -= dt;
      if (nextBlink <= 0) {
        blink = 0;
        // now and then twice in a row
        nextBlink = Math.random() < 0.16 ? 0.32 : 2.2 + Math.random() * 4.5;
      }
      blink = Math.min(1, blink + dt / 0.26);
      nextGlance -= dt;
      if (nextGlance <= 0) {
        // small jumps, as real eyes make them; in a fight they stay on the opponent
        const wide = mood.temper > 0.5 ? 0.05 : 0.24;
        tx = (Math.random() - 0.5) * 2 * wide;
        ty = (Math.random() - 0.55) * wide;
        nextGlance = Math.random() < 0.4 ? 0.25 : 0.8 + Math.random() * 2.6;
      }
      gx = toward(gx, tx, 38, dt);
      gy = toward(gy, ty, 38, dt);
      temper = toward(temper, mood.temper, 5, dt);
      shut = toward(shut, mood.shut, mood.shut > shut ? 30 : 7, dt);
      pupil = toward(pupil, 0.36 + 0.17 * mood.dark - 0.06 * mood.temper, 3, dt);
      // down fast, up a little slower
      const lids = blink < 0.4 ? 1 - blink / 0.4 : Math.min(1, (blink - 0.4) / 0.6);
      const open = Math.min(lids * lids * (3 - 2 * lids), 1 - shut);
      const upper = OPEN - 0.05 * temper + gy * 0.5;
      const lower = LOWER - 0.12 * temper;
      eyeLive[0] = -lower * 0.55 + (upper + lower * 0.55) * open;
      eyeLive[1] = lower * (0.55 + 0.45 * open);
      eyeLive[2] = gx + (mood.gaze?.x ?? 0);
      eyeLive[3] = gy - (mood.gaze?.y ?? 0);
      eyeLook[0] = 0.1 + 0.34 * temper;
      eyeLook[1] = pupil;
    },
  };
}

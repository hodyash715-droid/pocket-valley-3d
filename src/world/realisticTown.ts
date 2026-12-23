import * as THREE from 'three';
import { getQualityLevel, onQualityChange, type QualityLevel } from '../rendering/quality';
import type { AtmosphereState } from './atmosphere';
import { isleLight } from './isle/snow';
import { chimneySmoke } from './isle/timber';
import { seeded, TownBuilder } from './town/craft';
import { castle, tower } from './town/castle';
import { HOUSES, millSails, millWheel } from './town/houses';
import { createSoftMaterial, createTownMaterial, townLight, townPhotosReady } from './town/surfaces';

/**
 * Realistic picture (computers only): the houses, castles, cliffs and belongings of the valley.
 * The world is laid out once, with the names of the simple model kit; this module takes those names
 * and raises a detailed building in the same place. Everything the game itself relies on (colliders,
 * doors, counters, people) stays where it is.
 */

/** What stands for each piece of the model kit; `scale` is the size the piece was given in the world. */
const PIECES: Record<string, (b: TownBuilder, scale: number) => void> = { ...HOUSES, castle_red: castle, tower_A_blue: tower('blue'), tower_A_red: tower('red') };

interface Site { near: THREE.Object3D[]; far: THREE.Object3D[]; at: THREE.Vector3; reach: number; hideFar: boolean }
interface Turning { mesh: THREE.Object3D; axis: 'x' | 'z'; speed: number }

export interface Town {
  group: THREE.Group;
  /** Lanterns and hearths, for the pool of real lights. */
  lights: THREE.Vector3[];
  /** Raises what stands for a piece of the model kit. False: there is nothing better, use the kit. */
  add(piece: string, x: number, y: number, z: number, scale: number, turn: number): boolean;
  /** Any other thing built with the same tools, placed by the caller. */
  craft(name: string, x: number, y: number, z: number, turn: number, fn: (b: TownBuilder) => void): void;
  /** Call once everything has been added. */
  finish(): void;
  applyAtmosphere(a: AtmosphereState): void;
  update(eye: THREE.Vector3, elapsed: number): void;
  dispose(): void;
}

/** Metres (from the edge of a building) up to which its detailed version is drawn. */
const NEAR: Record<QualityLevel, number> = { ultra: 60, high: 40, medium: 26, low: 14 };

export function createTown(): Town | null {
  if (!townPhotosReady()) return null;
  const group = new THREE.Group();
  group.name = 'RealisticTown';
  const hard = createTownMaterial(), soft = createSoftMaterial();
  const sites: Site[] = [];
  const turning: Turning[] = [];
  const lights: THREE.Vector3[] = [];
  const smoke: THREE.Vector3[] = [];
  let near = NEAR[getQualityLevel()];
  let seed = 1;

  const meshes = (b: TownBuilder, name: string): THREE.Mesh[] => {
    const out: THREE.Mesh[] = [];
    for (const [geo, mat] of [[b.solid(), hard], [b.soft(), soft]] as const) {
      if (!geo) continue;
      const m = new THREE.Mesh(geo, mat);
      m.name = name;
      m.castShadow = m.receiveShadow = true;
      out.push(m);
      group.add(m);
    }
    return out;
  };

  const raise = (name: string, x: number, y: number, z: number, turn: number, fn: (b: TownBuilder) => void, hideFar = false): void => {
    const s = seed++;
    const place = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
    const make = (fine: boolean): { list: THREE.Mesh[]; b: TownBuilder } => {
      const b = new TownBuilder(fine, seeded(s * 7 + Math.round(x * 13 + z * 31)), y);
      b.within(place, () => fn(b));
      return { list: meshes(b, name), b };
    };
    const n = make(true), f = make(false);
    lights.push(...n.b.lights);
    smoke.push(...n.b.smoke);
    const ball = new THREE.Sphere();
    n.list.forEach((m, i) => { const q = m.geometry.boundingSphere!; if (i === 0) ball.copy(q); else ball.union(q); });
    for (const m of n.list) m.visible = false;
    sites.push({ near: n.list, far: f.list, at: ball.center, reach: ball.radius, hideFar });
  };

  /** A part that turns: built round the origin, hung at a place. */
  const hang = (name: string, m: THREE.Matrix4, axis: 'x' | 'z', speed: number, fn: (b: TownBuilder) => void): void => {
    const b = new TownBuilder(true, seeded(seed++), -20);
    fn(b);
    const holder = new THREE.Group(), pivot = new THREE.Group();
    m.decompose(holder.position, holder.quaternion, holder.scale);
    for (const mesh of meshes(b, name)) pivot.add(mesh);
    holder.add(pivot);
    group.add(holder);
    turning.push({ mesh: pivot, axis, speed });
  };

  const stop = onQualityChange((_s, l) => { near = NEAR[l]; });

  return {
    group,
    lights,
    add(piece, x, y, z, scale, turn) {
      const fn = PIECES[piece];
      if (!fn) return false;
      raise(piece, x, y, z, turn, (b) => fn(b, scale));
      const place = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
      if (piece === 'windmill_blue') hang('sails', place.clone().multiply(new THREE.Matrix4().makeTranslation(0, 8.35, 2.05)), 'z', -0.42, millSails);
      if (piece === 'watermill_blue') hang('wheel', place.clone().multiply(new THREE.Matrix4().makeTranslation(-3.3, 1.3, -0.1)), 'x', 0.5, millWheel);
      return true;
    },
    craft(name, x, y, z, turn, fn) {
      raise(name, x, y, z, turn, fn);
    },
    finish() {
      if (smoke.length) group.add(chimneySmoke(smoke));
      group.updateMatrixWorld(true);
    },
    applyAtmosphere(a) {
      townLight.glow.value = a.lamps;
    },
    update(eye, elapsed) {
      townLight.time.value = elapsed;
      isleLight.time.value = elapsed; // the smoke's clock
      if (!group.visible) return;
      for (const t of turning) t.mesh.rotation[t.axis] = t.speed * elapsed;
      for (const s of sites) {
        const d = Math.hypot(eye.x - s.at.x, eye.y - s.at.y, eye.z - s.at.z) - s.reach;
        const close = d < near;
        for (const m of s.near) m.visible = close;
        for (const m of s.far) m.visible = !close && !(s.hideFar && d > near * 2.2);
      }
    },
    dispose() {
      stop();
      group.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose(); });
      hard.dispose();
      soft.dispose();
      group.removeFromParent();
    },
  };
}

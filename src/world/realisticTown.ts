import * as THREE from 'three';
import { getQualityLevel, onQualityChange, type QualityLevel } from '../rendering/quality';
import type { NightLamp } from '../rendering/nightLight';
import type { AtmosphereState } from './atmosphere';
import { isleLight } from './isle/snow';
import { chimneySmoke } from './isle/timber';
import { seeded, TownBuilder, V } from './town/craft';
import type { TreeSpot } from './realisticTrees';
import { isWithinWalkableZones } from './terrain';
import { arenaKerb, createArenaFloor, type ArenaKind } from './town/arenas';
import { castle, tower } from './town/castle';
import { raiseCliffs, type Hollow, type RockMass } from './town/cliffs';
import { HOUSES, millSails, millWheel } from './town/houses';
import { noteFire } from './soundscape';
import { flames } from './town/fire';
import { PROPS } from './town/props';
import { createRockMaterial, createSoftMaterial, createTownMaterial, townLight, townPhotosReady } from './town/surfaces';

/**
 * Realistic picture (computers only): the houses, castles, cliffs and belongings of the valley.
 * The world is laid out once, with the names of the simple model kit; this module takes those names
 * and raises a detailed building in the same place. Everything the game itself relies on (colliders,
 * doors, counters, people) stays where it is.
 */

/** What stands for each piece of the model kit; `scale` is the size the piece was given in the world. */
const PIECES: Record<string, (b: TownBuilder, scale: number) => void> = { ...HOUSES, castle_red: castle, tower_A_blue: tower('blue'), tower_A_red: tower('red') };

/** Height of the simple mountain pieces, before scaling. */
const ROCK: Record<string, number> = { mountain_A: 1.43, mountain_B: 1.77, mountain_C: 1.51 };

/** A low bush or a tuft of long grass. */
function bush(b: TownBuilder, p: THREE.Vector3): void {
  const r = b.rnd, size = 0.22 + r() * 0.34, g = 0.7 + r() * 0.6, tuft = r() < 0.55;
  const n = tuft ? 16 : 26;
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, q = Math.sqrt(r());
    const shade = g * (0.62 + r() * 0.7);
    if (tuft) {
      const out = V(Math.cos(a), 0.55 + r() * 0.5, Math.sin(a)).normalize();
      b.leaf(p.clone().add(V(Math.cos(a) * q * 0.14, 0.13 + r() * 0.06, Math.sin(a) * q * 0.14)), V(-Math.sin(a), 0.25, Math.cos(a)), 0.34 + r() * 0.16, [0.115 * shade, 0.135 * shade, 0.034 * shade], out.y * 0.4 - 0.2);
    } else {
      const out = V(Math.cos(a) * q, 0.25 + r() * 0.9, Math.sin(a) * q).normalize();
      b.leaf(p.clone().addScaledVector(out, size * (0.7 + r() * 0.3)), out, 0.11 + r() * 0.07, [0.060 * shade, 0.100 * shade, 0.026 * shade]);
    }
  }
}

interface Site { near: THREE.Object3D[]; far: THREE.Object3D[]; at: THREE.Vector3; reach: number; hideFar: boolean }
interface Turning { mesh: THREE.Object3D; axis: 'x' | 'z'; speed: number }

export interface Town {
  group: THREE.Group;
  /** Lanterns and hearths, for the pool of real lights. */
  lights: THREE.Vector3[];
  /** Everything else that shines at night: windows, fires, and what callers name with `shine`. */
  glow: NightLamp[];
  /** Raises what stands for a piece of the model kit. False: there is nothing better, use the kit. */
  add(piece: string, x: number, y: number, z: number, scale: number | [number, number, number], turn: number): boolean;
  /** Draws the cliffs from every mass of rock named so far; returns places for trees on top of them. */
  raiseCliffs(): TreeSpot[];
  /** Any other small thing built with the same tools. Its lamps do not count: the caller lights those places already. */
  craft(x: number, y: number, z: number, turn: number, fn: (b: TownBuilder) => void): void;
  /** Something the caller hangs in a group of its own (a gate that opens): built once, in full. */
  piece(fn: (b: TownBuilder) => void): THREE.Mesh[];
  /** The floor of a battle arena, `top` metres above the ground at `y`. */
  arena(kind: ArenaKind, x: number, y: number, z: number, top: number): void;
  /** An open fire, `size` = 1 for a flame about two metres high. */
  fire(x: number, y: number, z: number, size: number): void;
  /** Something bright (an orb, a crystal, lava): `power` 20 is a street lamp. */
  shine(x: number, y: number, z: number, colour: number, power: number, reach: number, flicker?: number): void;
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
  const hard = createTownMaterial(), soft = createSoftMaterial(), rock = createRockMaterial();
  const masses: RockMass[] = [], hollows: Hollow[] = [];
  /** Building that can wait until the game is on the screen; one piece is done per frame. */
  const work: (() => void)[] = [];
  const sites: Site[] = [];
  const turning: Turning[] = [];
  const lights: THREE.Vector3[] = [];
  const glow: NightLamp[] = [];
  const shine = (x: number, y: number, z: number, colour: number, power: number, reach: number, flicker = 0): void => {
    const c = new THREE.Color(colour);
    glow.push({ x, y, z, light: [c.r * power, c.g * power, c.b * power], reach, flicker });
  };
  const smoke: THREE.Vector3[] = [];
  /** Small things, gathered by neighbourhood so that each neighbourhood is one or two draws. */
  const small = new Map<string, { place: THREE.Matrix4; y: number; fn: (b: TownBuilder) => void }[]>();
  const fires: { p: THREE.Vector3; size: number }[] = [];
  const floors: THREE.Mesh[] = [], pieces: THREE.Mesh[] = [];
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
    for (const { at, before, lit } of n.b.panes) {
      if (at.y - y > 6) continue; // too high up to reach the ground
      const fx = before.x - at.x, fz = before.z - at.z, long = Math.hypot(fx, fz) || 1;
      glow.push({ x: at.x, y: at.y, z: at.z, light: [lit * 7, lit * 3.9, lit * 1.5], reach: 7, facing: [fx / long, fz / long] });
    }
    const ball = new THREE.Sphere();
    n.list.forEach((m, i) => { const q = m.geometry.boundingSphere!; if (i === 0) ball.copy(q); else ball.union(q); });
    for (const m of n.list) m.visible = false;
    sites.push({ near: n.list, far: f.list, at: ball.center, reach: ball.radius, hideFar });
  };

  const put = (x: number, y: number, z: number, turn: number, fn: (b: TownBuilder) => void): void => {
    const key = `${Math.round(x / 24)},${Math.round(z / 24)}`;
    if (!small.has(key)) small.set(key, []);
    small.get(key)!.push({ place: new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z), y, fn });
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
    glow,
    shine,
    add(piece, x, y, z, scale, turn) {
      const tall = ROCK[piece.replace('_grass', '')];
      if (tall && typeof scale !== 'number') {
        masses.push({ x, z, hx: scale[0] * 0.86, hz: scale[2] * 0.92, h: scale[1] * tall + y, turn });
        return true;
      }
      if (typeof scale !== 'number') return false;
      const prop = PROPS[piece];
      if (prop) { put(x, y, z, turn, (b) => prop(b, scale)); return true; }
      const fn = PIECES[piece];
      if (!fn) return false;
      raise(piece, x, y, z, turn, (b) => fn(b, scale));
      const place = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
      if (piece === 'windmill_blue') hang('sails', place.clone().multiply(new THREE.Matrix4().makeTranslation(0, 8.35, 2.05)), 'z', -0.42, millSails);
      if (piece === 'mine_red') {
        // the hill the gallery runs into
        for (const [a, b, hx, hz, h] of [[-0.4, -3.4, 4.4, 2.6, 6.2], [-3.6, -1.6, 2.2, 2.4, 4.3], [3.5, -1.7, 2.1, 2.3, 4.9]]) { const p = V(a, 0, b).applyMatrix4(place); masses.push({ x: p.x, z: p.z, hx, hz, h, turn }); }
        const m = V(0, 0, -1.2).applyMatrix4(place), side = Math.abs(Math.sin(turn)) > 0.5;
        hollows.push({ x: m.x, y: 1.0, z: m.z, hx: side ? 2.6 : 1.25, hy: 1.75, hz: side ? 1.25 : 2.6 });
      }
      if (piece === 'watermill_blue') hang('wheel', place.clone().multiply(new THREE.Matrix4().makeTranslation(-3.3, 1.3, -0.1)), 'x', 0.5, millWheel);
      return true;
    },
    craft: put,
    piece(fn) {
      const b = new TownBuilder(true, seeded(seed++), 0);
      fn(b);
      const list = meshes(b, 'piece');
      for (const m of list) m.removeFromParent();
      pieces.push(...list);
      return list;
    },
    arena(kind, x, y, z, top) {
      const floor = createArenaFloor(kind);
      floor.position.set(x, y + top, z);
      group.add(floor);
      floors.push(floor);
      put(x, y, z, 0, arenaKerb(kind, top));
    },
    fire(x, y, z, size) {
      fires.push({ p: V(x, y, z), size });
      noteFire(x, z);
      shine(x, y + 0.9 * size, z, 0xffa856, 50 * size, 15, 1);
    },
    raiseCliffs() {
      const perches: TreeSpot[] = [];
      const free = (x: number, z: number): boolean => !isWithinWalkableZones(x, z);
      const stone = (g: THREE.BufferGeometry): THREE.Mesh => {
        const m = new THREE.Mesh(g, rock);
        m.name = 'cliff';
        m.castShadow = m.receiveShadow = true;
        group.add(m);
        return m;
      };
      for (const c of raiseCliffs(masses, hollows, free)) {
        const far = c.far.map(stone);
        const ball = new THREE.Sphere();
        far.forEach((m, i) => { const q = m.geometry.boundingSphere!; if (i === 0) ball.copy(q); else ball.union(q); });
        const site: Site = { near: [], far, at: ball.center, reach: ball.radius, hideFar: false };
        sites.push(site);
        perches.push(...c.perches);
        // the fine version follows, one box a frame
        const done: THREE.Mesh[] = [];
        for (const build of c.near) work.push(() => {
          const geo = build();
          if (!geo) return;
          const b = new TownBuilder(true, seeded(done.length + 77), 0);
          for (const p of c.ledges(geo)) bush(b, p);
          done.push(stone(geo), ...meshes(b, 'cliff-bushes'));
          for (const m of done) m.visible = false;
        });
        work.push(() => { site.near = done; });
      }
      return perches;
    },
    finish() {
      for (const list of small.values()) {
        const s = seed++;
        const make = (fine: boolean): THREE.Mesh[] => {
          const b = new TownBuilder(fine, seeded(s), list[0].y);
          for (const { place, fn } of list) b.within(place, () => fn(b));
          return meshes(b, 'belongings');
        };
        const n = make(true), f = make(false), ball = new THREE.Sphere();
        n.forEach((m, i) => { m.visible = false; const q = m.geometry.boundingSphere!; if (i === 0) ball.copy(q); else ball.union(q); });
        sites.push({ near: n, far: f, at: ball.center, reach: ball.radius, hideFar: true });
      }
      if (fires.length) group.add(flames(fires));
      if (smoke.length) group.add(chimneySmoke(smoke));
      group.updateMatrixWorld(true);
    },
    applyAtmosphere(a) {
      townLight.glow.value = a.lamps;
    },
    update(eye, elapsed) {
      townLight.time.value = elapsed;
      isleLight.time.value = elapsed; // the smoke's clock
      work.shift()?.();
      if (!group.visible) return;
      for (const t of turning) t.mesh.rotation[t.axis] = t.speed * elapsed;
      for (const s of sites) {
        const d = Math.hypot(eye.x - s.at.x, eye.y - s.at.y, eye.z - s.at.z) - s.reach;
        const close = d < near && s.near.length > 0;
        for (const m of s.near) m.visible = close;
        for (const m of s.far) m.visible = !close && !(s.hideFar && d > near * 2.6);
      }
    },
    dispose() {
      stop();
      group.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose(); });
      for (const p of pieces) p.geometry.dispose();
      for (const f of floors) (f.material as THREE.Material).dispose();
      hard.dispose();
      rock.dispose();
      soft.dispose();
      group.removeFromParent();
    },
  };
}

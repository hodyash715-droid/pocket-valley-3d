import * as THREE from 'three';
import type { NightLamp } from '../rendering/nightLight';
import { groundPhotosReady } from '../rendering/pbrSurfaces';
import { createRealisticWaterMaterial, registerWaterArea } from '../rendering/realisticWater';
import type { AtmosphereState } from './atmosphere';
import { ISLE } from './isle/land';
import { createSnowGround, isleFeet, isleLight } from './isle/snow';
import { createSnowTracks } from './isle/tracks';
import { createFrostGrass } from './isle/frostGrass';
import { iceMaterial } from './isle/ice';
import { createPolarSky } from './isle/polarSky';
import { createVillage } from './isle/timber';
import { createWilds, spruceSpots } from './isle/wilds';
import { createRealisticBackdrop, loadBackdrop } from './realisticBackdrop';
import { createRealisticTrees, loadTrees, treesReady } from './realisticTrees';

/**
 * Realistic picture (computers only): Frostveil Isle. Nothing of it is fetched or built until the ferry
 * first sails there; until it is ready, or if a file is missing, the plain island (frostveil.ts) shows.
 * The game's own rules (walkable land, colliders, people, wild creatures) are the same on both.
 */

export interface IsleActors {
  hero: { x: number; z: number };
  roamers: readonly THREE.Vector3[];
  /** People standing on the island. */
  people: readonly { x: number; z: number }[];
  /** Middle of the fight that is going on, if any, and the two who take part in it. */
  fight: { x: number; z: number } | null;
  ally: { x: number; z: number } | null;
  foe: { x: number; z: number } | null;
}

export interface RealisticIsle {
  group: THREE.Group;
  /** Fetches and builds the island once. Never rejects; `ready` tells whether it worked. */
  prepare(): Promise<void>;
  readonly ready: boolean;
  /** Lanterns, and the hall's glowing ice, for the pool of real lights. Empty until it is ready. */
  readonly lights: { warm: readonly THREE.Vector3[]; cold: readonly THREE.Vector3[]; windows: readonly NightLamp[] };
  show(on: boolean): void;
  applyAtmosphere(a: AtmosphereState): void;
  update(elapsed: number, actors: IsleActors): void;
  prepareFrame(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, focus: { x: number; y: number; z: number }, fight: boolean, elapsed: number, wet: number): void;
  dispose(): void;
}

/** Sea all the way to the horizon: fine near the shore, coarse far out. */
function seaGeometry(): THREE.BufferGeometry {
  const rings: number[] = [38];
  while (rings[rings.length - 1] < 860) rings.push(rings[rings.length - 1] * 1.055 + 0.6);
  const around = 120;
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  rings.forEach((r, k) => {
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      nrm.push(0, 1, 0);
      uv.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
      if (k > 0 && i < around) {
        const p = (k - 1) * (around + 1) + i, q = p + around + 1;
        idx.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  geo.setIndex(idx);
  return geo;
}

interface Built {
  lanterns: readonly THREE.Vector3[];
  windows: readonly NightLamp[];
  applyAtmosphere(a: AtmosphereState): void;
  update(elapsed: number, actors: IsleActors): void;
  prepareFrame: RealisticIsle['prepareFrame'];
  dispose(): void;
}

function build(group: THREE.Group): Built | null {
  const mountains = createRealisticBackdrop('isle');
  if (!mountains) return null;
  group.add(mountains.group);

  const seaMat = createRealisticWaterMaterial(new THREE.Vector3(0.4, 0.8, 0.3), 'sea');
  seaMat.uniforms.uCenter.value.set(ISLE.x, ISLE.z);
  registerWaterArea({ box: new THREE.Box3(new THREE.Vector3(ISLE.x - 260, -0.2, ISLE.z - 260), new THREE.Vector3(ISLE.x + 260, 0.2, ISLE.z + 260)), mat: seaMat });
  const sea = new THREE.Mesh(seaGeometry(), seaMat);
  sea.name = 'IsleSea';
  sea.position.set(ISLE.x, -0.06, ISLE.z);
  group.add(sea);

  const tracks = createSnowTracks();

  const spots = spruceSpots();
  const trees = createRealisticTrees(spots, true);
  if (trees) group.add(trees.group);
  const standing = new Float32Array(spots.length).fill(1);
  const wilds = createWilds(spots);
  const grass = createFrostGrass();
  // cabins and their walls count as rows of round shades
  const walls = [-11, 11].flatMap((x) => [-2.4, -0.8, 0.8, 2.4].flatMap((dx) => [-1.3, 1.3].map((dz) => ({ x: x + dx, z: 374.4 + dz, r: 1.5, k: 0.3 }))));
  const ground = createSnowGround(tracks, [...wilds.shades, ...walls]);
  group.add(ground.group);
  const icicleIce = iceMaterial({ snow: 0, thick: 0.35 });
  const village = createVillage(icicleIce);
  const sky = createPolarSky();
  group.add(wilds.group, village.group, grass.group, sky.group);
  let last = 0;
  let step = 0;

  let lastTrample = 0;
  const walkers = { hero: {}, ally: {}, foe: {} };
  return {
    lanterns: village.lanterns,
    windows: village.windows,
    applyAtmosphere(a) {
      mountains.applyAtmosphere(a);
      isleLight.glow.value = a.lamps;
      sky.applyAtmosphere(a);
    },
    update(elapsed, actors) {
      isleLight.time.value = elapsed;
      step = Math.min(0.1, Math.max(0, elapsed - last));
      last = elapsed;
      sky.update(elapsed);
      village.update(elapsed);
      const pressing: { x: number; z: number }[] = actors.fight ? [] : [actors.hero];
      for (const w of [actors.ally, actors.foe, ...actors.roamers]) if (w && pressing.length < 10) pressing.push(w);
      grass.press(pressing, actors.fight, step);
      isleFeet.value.forEach((v, i) => {
        const p = i < pressing.length ? pressing[i] : actors.people[i - pressing.length];
        if (p) v.set(p.x, p.z, actors.fight && i < 2 ? 0.75 : 0.42);
        else v.set(1e4, 1e4, 0.4);
      });
      if (!actors.fight) tracks.walk(walkers.hero, actors.hero.x, actors.hero.z, 'boot', 0.17);
      for (const p of actors.roamers) {
        if (Math.abs(p.x - actors.hero.x) < 14 && Math.abs(p.z - actors.hero.z) < 14) tracks.walk(p, p.x, p.z, 'paw', 0.2);
      }
      if (actors.ally) tracks.walk(walkers.ally, actors.ally.x, actors.ally.z, 'paw', 0.3);
      if (actors.foe) tracks.walk(walkers.foe, actors.foe.x, actors.foe.z, 'paw', 0.3);
      if (actors.fight && elapsed - lastTrample > 9) {
        lastTrample = elapsed;
        tracks.trample(actors.fight.x, actors.fight.z, 3.6);
      }
      if (!actors.fight) lastTrample = 0;
    },
    prepareFrame(renderer, camera, focus, fight, elapsed, wet) {
      // in a fight the trees between the lens and the fighters sink into the snow, as in the valley
      const eye = camera.position;
      spots.forEach((t, i) => {
        let goal = 1;
        if (fight) {
          const dx = eye.x - focus.x, dz = eye.z - focus.z;
          const u = THREE.MathUtils.clamp(((t.x - focus.x) * dx + (t.z - focus.z) * dz) / (dx * dx + dz * dz + 0.001), 0, 1);
          if (Math.hypot(t.x - focus.x - u * dx, t.z - focus.z - u * dz) < 5 && eye.y * u < 6) goal = 0.12;
        }
        if (Math.abs(goal - standing[i]) < 0.001) return;
        standing[i] += (goal - standing[i]) * Math.min(1, step * 12);
        trees?.setKeep(i, standing[i]);
      });
      trees?.prepare(camera, focus, fight, elapsed);
      wilds.update(eye);
      grass.prepare(eye);
      mountains.prepare(renderer, elapsed, wet);
      tracks.render(renderer, focus.x, focus.z, elapsed);
    },
    dispose() {
      mountains.dispose();
      sea.geometry.dispose();
      seaMat.dispose();
      ground.dispose();
      trees?.dispose();
      wilds.dispose();
      village.dispose();
      icicleIce.dispose();
      grass.dispose();
      sky.dispose();
      tracks.dispose();
    },
  };
}

export function createRealisticIsle(): RealisticIsle {
  const group = new THREE.Group();
  group.name = 'RealisticIsle';
  group.visible = false;
  group.userData.noGrassBake = true;
  let built: Built | null = null;
  let job: Promise<void> | null = null;
  let gone = false;
  let air: AtmosphereState | null = null;
  return {
    group,
    get ready() {
      return built !== null;
    },
    get lights() {
      return { warm: built?.lanterns ?? [], cold: built ? [[-10, 434], [10, 434], [-10, 448], [10, 448]].map(([x, z]) => new THREE.Vector3(x * 0.88, 2.4, z)) : [], windows: built?.windows ?? [] };
    },
    prepare() {
      job ??= (async () => {
        await Promise.all([loadBackdrop('isle'), loadTrees()]);
        if (gone || !groundPhotosReady() || !treesReady()) return;
        built = build(group);
        if (air) built?.applyAtmosphere(air);
      })().catch((err) => {
        console.warn('The detailed island could not be built; keeping the plain one.', err);
        built = null;
      });
      return job;
    },
    show(on) {
      group.visible = on;
    },
    applyAtmosphere(a) {
      air = a;
      if (group.visible) built?.applyAtmosphere(a);
    },
    update(elapsed, actors) {
      if (group.visible) built?.update(elapsed, actors);
    },
    prepareFrame(renderer, camera, focus, fight, elapsed, wet) {
      if (group.visible) built?.prepareFrame(renderer, camera, focus, fight, elapsed, wet);
    },
    dispose() {
      gone = true;
      built?.dispose();
      built = null;
      group.removeFromParent();
    },
  };
}

import * as THREE from 'three';
import { groundPhotosReady } from '../rendering/pbrSurfaces';
import { createRealisticWaterMaterial, registerWaterArea } from '../rendering/realisticWater';
import type { AtmosphereState } from './atmosphere';
import { ISLE } from './isle/land';
import { createSnowGround, isleLight } from './isle/snow';
import { createSnowTracks } from './isle/tracks';
import { createRealisticBackdrop, loadBackdrop } from './realisticBackdrop';
import { loadTrees, treesReady } from './realisticTrees';

/**
 * Realistic picture (computers only): Frostveil Isle. Nothing of it is fetched or built until the ferry
 * first sails there; until it is ready, or if a file is missing, the plain island (frostveil.ts) shows.
 * The game's own rules (walkable land, colliders, people, wild creatures) are the same on both.
 */

export interface IsleActors {
  hero: { x: number; z: number };
  roamers: readonly THREE.Vector3[];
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
  const ground = createSnowGround(tracks);
  group.add(ground.group);

  let lastTrample = 0;
  const walkers = { hero: {}, ally: {}, foe: {} };
  return {
    applyAtmosphere(a) {
      mountains.applyAtmosphere(a);
      isleLight.glow.value = a.lamps;
    },
    update(elapsed, actors) {
      isleLight.time.value = elapsed;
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
    prepareFrame(renderer, _camera, focus, _fight, elapsed, wet) {
      mountains.prepare(renderer, elapsed, wet);
      tracks.render(renderer, focus.x, focus.z, elapsed);
    },
    dispose() {
      mountains.dispose();
      sea.geometry.dispose();
      seaMat.dispose();
      ground.dispose();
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

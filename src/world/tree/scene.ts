import * as THREE from 'three';
import type { NightLamp } from '../../rendering/nightLight';
import type { AtmosphereState } from '../atmosphere';
import type { DesertActors } from '../desert';
import { townLight } from '../town/surfaces';
import type { Yard } from '../yard';

/** What one half of the First Tree (its foot, its crown) is once it stands. */
export interface Built {
  yard: Yard;
  update(elapsed: number, actors: DesertActors): void;
  prepareFrame(camera: THREE.PerspectiveCamera, focus: { x: number; y: number; z: number }, fight: boolean, elapsed: number): void;
  dispose(): void;
}

export interface TreePart {
  group: THREE.Group;
  /** Builds it, once. Never rejects. */
  prepare(): Promise<void>;
  readonly ready: boolean;
  readonly lamps: readonly THREE.Vector3[];
  readonly windows: readonly NightLamp[];
  show(on: boolean): void;
  applyAtmosphere(a: AtmosphereState): void;
  update(elapsed: number, actors: DesertActors): void;
  prepareFrame(camera: THREE.PerspectiveCamera, focus: { x: number; y: number; z: number }, fight: boolean, elapsed: number): void;
  dispose(): void;
}

/** Built when somebody first goes there, or when a saved game wakes up there; out of sight otherwise. */
export function createTreePart(name: string, build: (group: THREE.Group, phone: boolean) => Built, phone: boolean): TreePart {
  const group = new THREE.Group();
  group.name = name;
  group.visible = false;
  group.userData.noGrassBake = true;
  let built: Built | null = null, job: Promise<void> | null = null, gone = false;
  return {
    group,
    get ready() { return built !== null; },
    get lamps() { return built?.yard.lights ?? []; },
    get windows() { return built?.yard.windows ?? []; },
    prepare() {
      job ??= Promise.resolve().then(() => { if (!gone) built = build(group, phone); }).catch((err) => { console.error(`${name} could not be built.`, err); });
      return job;
    },
    show(on) { group.visible = on; },
    applyAtmosphere(a) { if (group.visible) townLight.glow.value = a.lamps; },
    update(elapsed, actors) { if (group.visible) built?.update(elapsed, actors); },
    prepareFrame(camera, focus, fight, elapsed) { if (group.visible) built?.prepareFrame(camera, focus, fight, elapsed); },
    dispose() {
      gone = true;
      built?.dispose();
      built = null;
      group.removeFromParent();
    },
  };
}

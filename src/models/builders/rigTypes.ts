import type * as THREE from 'three';
import type { CreatureAnimState, CreatureSpecies } from '../../types/game';

export interface CustomAnimContext {
  dt: number;
  elapsed: number;
  state: CreatureAnimState;
  attackProgress: number; // 0..1 when attacking, 0 otherwise
  hitProgress: number; // 0..1 when hit, 0 otherwise
}

export interface BuiltCreatureRig {
  /** Root holding all sculpted creature body parts, standing on y = 0, facing +Z */
  rigRoot: THREE.Group;
  /** Suggested contact shadow radii (unscaled; multiplied by species.scale) */
  shadowRadiusX: number;
  shadowRadiusZ: number;
  /** Optional head pivot for subtle nod / look breathing */
  head?: THREE.Object3D;
  /** Optional tail pivot for wagging / swishing */
  tail?: THREE.Object3D;
  /** Optional left/right wing pivots for flapping */
  leftWing?: THREE.Object3D;
  rightWing?: THREE.Object3D;
  /** Optional articulated legs (even indices = left, odd = right) */
  legs?: THREE.Object3D[];
  /** Optional articulated arms/fists */
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  /** Base Y offset for floating/hovering species (e.g. Pebblor) */
  baseHoverY?: number;
  /** Species-specific continuous & reactive procedural animation */
  onAnimate?: (ctx: CustomAnimContext) => void;
}

export type CreatureBuilderFn = (species: CreatureSpecies) => BuiltCreatureRig;

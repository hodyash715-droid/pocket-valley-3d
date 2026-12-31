import * as THREE from 'three';
import { DOOR_STUMP } from '../../data/tree';
import { Yard } from '../yard';
import { buildCrown } from './crown';
import { buildFoot } from './foot';
import { createTreePart, type TreePart } from './scene';
import { doorStump } from './village';

/**
 * The First Tree: its foot (Acornwick, Rootwater, the Warm Hollow) and its crown, each built when somebody first goes
 * there. Phones and the classic look get the same places with fewer corners and plain colours. Leaves lie or hang on
 * twigs; nothing floats in the air.
 */
export const createFoot = (phone: boolean): TreePart => createTreePart('TreeFoot', buildFoot, phone);
export const createCrown = (phone: boolean): TreePart => createTreePart('TreeCrown', buildCrown, phone);

/** The stump with the little round door, beside Dr. Maren's table in Willowbrook. */
export function createDoorStump(): { group: THREE.Group; look(eye: THREE.Vector3): void; dispose(): void } {
  const yard = new Yard('Tree');
  yard.raise([{ x: DOOR_STUMP.x, y: 0, z: DOOR_STUMP.z, turn: DOOR_STUMP.turn, fn: (b) => doorStump(b, DOOR_STUMP.r) }], 95);
  yard.group.name = 'DoorStump';
  return { group: yard.group, look: (eye) => yard.look(eye), dispose: () => { yard.group.removeFromParent(); yard.dispose(); } };
}

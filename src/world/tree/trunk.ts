import * as THREE from 'three';
import type { NightLamp } from '../../rendering/nightLight';
import { Yard } from '../yard';
import { warmBark } from './trunkBark';
import { raiseStair } from './trunkStair';
import { createLeaves } from './trunkLeaves';
import { ARCH, BOUGHS, hoodSkin, limbSkin, Skins, trunkSkin, TWIGS, twigLimb, vaultSkin } from './trunkWood';

/**
 * What rises out of the ground at the foot: the trunk with the Winding Stair round it, the hood of bark over the Warm
 * Hollow, the root over the path, the boughs and the crown seen from below.
 */
export interface Trunk {
  group: THREE.Group;
  /** Lamps and lit windows near the ground: they belong into the lists of whoever builds the foot. */
  readonly lamps: readonly THREE.Vector3[];
  readonly windows: readonly NightLamp[];
  /** Chooses between the detailed and the simple version of door, stair and windows: once per frame. */
  look(eye: THREE.Vector3): void;
  dispose(): void;
}

export function* createTrunk(fine: boolean, phone: boolean): Generator<void, Trunk, void> {
  const group = new THREE.Group(), yard = new Yard('TreeTrunk'), bark = warmBark(fine), light = warmBark(fine, 'vault'), meshes: THREE.Mesh[] = [];
  group.name = 'Trunk';
  const put = (s: Skins, mat: THREE.Material, name: string, shade: boolean): void => { const m = s.mesh(mat, name); m.castShadow = shade; m.matrixAutoUpdate = false; meshes.push(m); group.add(m); };

  const low = new Skins(), high = new Skins(), vault = new Skins();
  trunkSkin(low, fine, phone, -3, 37);
  yield;
  const rim = hoodSkin(low, fine, phone);
  limbSkin(low, ARCH, fine ? 0.7 : phone ? 3 : 1.6, fine ? 36 : phone ? 9 : 16);
  yield;
  trunkSkin(high, fine, phone, 37, 112);
  yield;
  for (const l of BOUGHS) limbSkin(high, l, fine ? 2 : phone ? 9 : 5, fine ? 30 : phone ? 7 : 12);
  for (const t of TWIGS) limbSkin(high, twigLimb(t), fine ? 2.2 : 6, fine ? 9 : phone ? 4 : 6);
  vaultSkin(vault, fine, phone);
  yield;
  put(low, bark, 'TrunkLow', true);
  put(high, bark, 'TrunkHigh', false);
  put(vault, light, 'TrunkVault', false);

  yield;
  const leaves = createLeaves(fine, phone);
  group.add(leaves.mesh);
  yield;
  raiseStair(yard, rim, phone);
  group.add(yard.group);
  return {
    group,
    lamps: yard.lights.filter((l) => l.y < 7),
    windows: yard.windows.filter((w) => w.y < 7),
    look(eye) { yard.look(eye); },
    dispose() {
      for (const m of meshes) m.geometry.dispose();
      bark.dispose();
      light.dispose();
      leaves.dispose();
      yard.dispose();
      group.removeFromParent();
    },
  };
}

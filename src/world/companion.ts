import * as THREE from 'three';
import type { CreatureModelHandle } from '../types/game';
import type { ModelsAndVfxContract } from '../types/modules';
import { getGroundHeight } from './terrain';
import { REALISTIC } from '../rendering/quality';
import { cries } from '../audio/cries';

// Follow the trainer's actual path around corners and over ledges.
// The queue contains only the last stride, sampled by distance, not frame count.
export function createCompanion(scene: THREE.Scene, models: ModelsAndVfxContract,
  free: (x: number, z: number) => boolean) {
  const gap = 1.85;
  const path: THREE.Vector3[] = [];
  let model: CreatureModelHandle | null = null;
  let size = 1;
  const target = new THREE.Vector3();
  const face = new THREE.Vector3();
  let waited = 0;
  let turning = false;
  let word = 9;
  const reset = () => { path.length = 0; };
  const dispose = () => {
    model?.group.removeFromParent();
    model?.dispose();
    model = null;
    reset();
  };
  return {
    reset, dispose,
    take() { const lead = model; model = null; reset(); return lead; },
    update(species: string | undefined, player: THREE.Vector3, facing: number, dt: number, time: number) {
      // its high-detail model arrived after it was built: rebuild it where it stands
      const upgrade = !!model && species === model.speciesId && models.creatureUpgradeReady(model);
      const stood = upgrade && model ? { position: model.group.position.clone(), turn: model.group.rotation.y, trail: path.slice() } : null;
      if (species !== model?.speciesId || upgrade) {
        dispose();
        if (species) {
          model = models.createCreatureModel(species);
          const bounds = new THREE.Box3().setFromObject(model.group).getSize(new THREE.Vector3());
          size = model.group.userData.fitted ? 0.92 : Math.min(1, 1.55 / Math.max(bounds.x, bounds.y, bounds.z, 0.01));
          scene.add(model.group);
          if (stood) {
            model.group.position.copy(stood.position);
            model.group.rotation.y = stood.turn;
            path.push(...stood.trail);
          }
        }
      }
      if (!model) return;
      const g = model.group;
      if (!path.length) {
        g.position.copy(player);
        for (const offset of [2.15, -2.15, Math.PI, 1.57, -1.57, 0]) {
          const x = player.x + gap * Math.sin(facing + offset);
          const z = player.z + gap * Math.cos(facing + offset);
          if (!free(x, z) || !free((x + player.x) / 2, (z + player.z) / 2)) continue;
          g.position.set(x, getGroundHeight(x, z), z);
          break;
        }
        g.rotation.y = facing;
        path.push(g.position.clone(), player.clone());
      }
      if (path[path.length - 1].distanceToSquared(player) > 0.0064) path.push(player.clone());
      let remaining = gap;
      target.copy(player);
      for (let i = path.length - 1; i >= 0; i--) {
        const length = target.distanceTo(path[i]);
        if (length >= remaining && length > 0) {
          target.lerp(path[i], remaining / length);
          if (i > 0) path.splice(0, i);
          break;
        }
        remaining -= length;
        target.copy(path[i]);
      }
      const dx = target.x - g.position.x, dz = target.z - g.position.z;
      const walking = Math.hypot(dx, dz) > 0.015;
      if (walking) {
        const turn = Math.atan2(dx, dz) - g.rotation.y;
        g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-18 * dt));
      }
      g.position.copy(target);
      if (REALISTIC) {
        // left standing, it looks at the trainer, and turns round when they are behind it
        waited = walking ? 0 : waited + dt;
        const off = Math.atan2(player.x - target.x, player.z - target.z) - g.rotation.y;
        const wide = Math.atan2(Math.sin(off), Math.cos(off));
        // and now and then it has a word to say
        if ((word -= walking ? dt * 0.4 : dt) <= 0) {
          word = 16 + Math.random() * 24;
          cries.on?.cry(model.speciesId, 'soft', target);
        }
        turning = waited > 0.9 && Math.abs(wide) > (turning ? 0.35 : 1.15);
        if (turning) g.rotation.y += THREE.MathUtils.clamp(wide * 3, -2.6, 2.6) * dt;
        model.setFocus?.(waited > 0.35 ? face.copy(player).setY(player.y + 1.5) : null);
      }
      // Tuck away on tight reversals so the trainer remains visible.
      const separation = Math.hypot(player.x - target.x, player.z - target.z);
      g.scale.setScalar(size * THREE.MathUtils.smoothstep(separation, 0.38, 1.32));
      g.visible = g.scale.x > 0.01;
      model.setAnim(walking ? 'walk' : 'idle');
      model.update(dt, time);
    },
  };
}

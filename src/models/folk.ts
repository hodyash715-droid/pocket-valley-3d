import * as THREE from 'three';
import type { CharacterModelHandle } from '../types/game';
import { createAlertBubble } from './characters';
import { createCreatureModel } from './creatures';

/** How long a gesture that has no end of its own is held. */
const CHEER_TIME = 1.7;

/** Someone of the village who is not a human being: the body of a creature that behaves like a person. */
export function createFolkModel(folk: string): CharacterModelHandle {
  const body = createCreatureModel(folk);
  const group = new THREE.Group();
  group.name = 'character-npc';
  group.add(body.group);

  const box = new THREE.Box3().setFromObject(body.group);
  const height = Math.max(0.9, box.max.y - box.min.y);
  /** Where a mark over the head belongs. */
  group.userData.markHeight = height + 0.42;

  // whoever is out of sight is not drawn; a ball a third bigger than its body leaves room for every gesture
  body.group.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh || !mesh.boundingBox) return;
    mesh.boundingSphere = mesh.boundingBox.getBoundingSphere(new THREE.Sphere());
    mesh.boundingSphere.radius *= 1.3;
    mesh.frustumCulled = true;
  });

  const bubble = createAlertBubble();
  bubble.position.y = height + 0.45;
  group.add(bubble);

  let moving = false;
  let cheer = 0;
  let pop = 0;
  let hop = 0;
  const settle = (): void => body.setAnim(cheer > 0 ? 'celebrate' : moving ? 'walk' : 'idle');

  return {
    group,
    setMoving(on): void {
      if (on === moving) return;
      moving = on;
      if (on) cheer = 0;
      settle();
    },
    emote(kind): void {
      if (kind === 'cheer') {
        cheer = CHEER_TIME;
        settle();
      } else if (kind === 'flinch' || kind === 'slump') body.triggerHit();
      else if (kind === 'throw' || kind === 'command' || kind === 'call') body.triggerAttack('ranged');
      else body.triggerAttack('boost');
    },
    setAlert(on): void {
      if (on && !bubble.visible) pop = 0;
      bubble.visible = on;
      if (!on) bubble.scale.setScalar(0.001);
    },
    triggerHop(): void {
      hop = 0.42;
    },
    update(dt, elapsed): void {
      if (cheer > 0) {
        cheer -= dt;
        if (cheer <= 0) settle();
      }
      if (hop > 0) {
        hop = Math.max(0, hop - dt);
        body.group.position.y = Math.sin((1 - hop / 0.42) * Math.PI) * 0.34;
      }
      if (bubble.visible) {
        pop = Math.min(1, pop + dt * 6);
        bubble.scale.setScalar(Math.max(0.001, pop * (1 + Math.sin(pop * Math.PI) * 0.35)));
      }
      body.update(dt, elapsed);
    },
    dispose(): void {
      body.dispose();
      group.clear();
    },
  };
}

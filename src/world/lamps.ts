import * as THREE from 'three';
import { getGroundHeight } from './terrain';
import { LAMP_POSTS } from '../data/lamps';

/*
 * Street lamps for the towns and trails, plus the small pool of real lights that follows the
 * player at night. The lamp heads only glow (bloom does the rest); the three point lights are
 * moved to whichever lamps are nearest, so a whole lit town costs three lights.
 */

export interface Lamps {
  group: THREE.Group;
  /** More places that shine, for scenery that is built later. A spot may have its own colour. */
  add(spots: readonly THREE.Vector3[], colour?: number): void;
  /** Call every frame with the player's position and how lit the lamps are (0..1). */
  update(x: number, z: number, lamps: number): void;
  dispose(): void;
}

const LIGHT_COUNT = 3;

/** `bare`: only the lights; the posts themselves are built elsewhere. */
export function createLamps(extraSpots: readonly THREE.Vector3[], lightCount = LIGHT_COUNT, bare = false): Lamps {
  const group = new THREE.Group();
  group.name = 'Lamps';

  const iron = new THREE.MeshStandardMaterial({ color: 0x2e3440, roughness: 0.6, metalness: 0.5 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffb347, emissiveIntensity: 0.6, roughness: 0.3 });
  const postGeo = new THREE.CylinderGeometry(0.06, 0.1, 2.7, 7);
  postGeo.translate(0, 1.35, 0);
  const headGeo = new THREE.BoxGeometry(0.34, 0.4, 0.34);
  headGeo.translate(0, 2.86, 0);
  const capGeo = new THREE.ConeGeometry(0.34, 0.26, 4);
  capGeo.rotateY(Math.PI / 4);
  capGeo.translate(0, 3.2, 0);

  const n = LAMP_POSTS.length;
  const posts = new THREE.InstancedMesh(postGeo, iron, n);
  const heads = new THREE.InstancedMesh(headGeo, glow, n);
  const caps = new THREE.InstancedMesh(capGeo, iron, n);
  posts.castShadow = true;
  const m = new THREE.Matrix4();
  const spots: THREE.Vector3[] = [...extraSpots];
  LAMP_POSTS.forEach(([x, z], i) => {
    const y = getGroundHeight(x, z);
    m.makeTranslation(x, y, z);
    posts.setMatrixAt(i, m);
    heads.setMatrixAt(i, m);
    caps.setMatrixAt(i, m);
    spots.push(new THREE.Vector3(x, y + 2.8, z));
  });
  for (const mesh of [posts, heads, caps]) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    if (!bare) group.add(mesh);
  }

  const lights: THREE.PointLight[] = [];
  for (let i = 0; i < lightCount; i++) {
    const light = new THREE.PointLight(0xffc27a, 0, 15, 1.5);
    light.position.set(0, -50, 0);
    lights.push(light);
    group.add(light);
  }
  const nearest: { spot: THREE.Vector3; d: number }[] = [];
  const tints = new Map<THREE.Vector3, number>();

  return {
    group,
    add(more, colour) {
      spots.push(...more);
      if (colour !== undefined) for (const s of more) tints.set(s, colour);
    },
    update(x, z, lamps) {
      glow.emissiveIntensity = 0.6 + lamps * 2.6;
      if (lamps < 0.02) {
        for (const light of lights) light.intensity = 0;
        return;
      }
      nearest.length = 0;
      for (const spot of spots) {
        const d = (spot.x - x) ** 2 + (spot.z - z) ** 2;
        if (d > 30 * 30) continue;
        nearest.push({ spot, d });
      }
      nearest.sort((p, q) => p.d - q.d);
      lights.forEach((light, i) => {
        const hit = nearest[i];
        if (!hit) {
          light.intensity = 0;
          return;
        }
        light.position.copy(hit.spot);
        if (tints.size > 0) light.color.setHex(tints.get(hit.spot) ?? 0xffc27a);
        // fade out with distance so a lamp handing its light to another never pops
        light.intensity = lamps * 16 * Math.max(0, 1 - Math.sqrt(hit.d) / 30);
      });
    },
    dispose() {
      group.removeFromParent();
      for (const g of [postGeo, headGeo, capGeo]) g.dispose();
      iron.dispose();
      glow.dispose();
    },
  };
}

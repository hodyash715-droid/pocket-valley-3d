import * as THREE from 'three';
import { REALISTIC } from '../rendering/quality';
import { batchRigidModel } from '../world/staticBatch';
import { createClearcoatMat, createHdrGlowMat, createStdMat, enableShadows } from './materials';

/**
 * High-clearcoat sculpted Bond Seed / Star Seed centered at (0, 0, 0), radius 0.28, latch facing +Z.
 * Uses MeshPhysicalMaterial (clearcoat: 1.0) for crisp PMREM sky reflections and an HDR center LED button
 * that softly blooms under UnrealBloomPass!
 */
export function createCaptureOrbModel(kind: 'capture-orb' | 'super-orb' = 'capture-orb'): THREE.Group {
  // "Bond Seed": a glowing glass seed-pod under a carved wooden cap with a sprout handle.
  // Pocket Valley's own catching device; the gold-capped Star Seed is the stronger one.
  const group = new THREE.Group();
  group.name = `prop-${kind}`;
  const radius = 0.28;
  const isSuper = kind === 'super-orb';

  const glassMat = createHdrGlowMat(isSuper ? 0xb8f3ff : 0xc9ffd8, isSuper ? 0x4cc9f0 : 0x52d68a, 0.55, {
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.88,
  });
  const capMat = createClearcoatMat(isSuper ? 0xe9b949 : 0x8a5a35, {
    roughness: isSuper ? 0.2 : 0.55,
    metalness: isSuper ? 0.85 : 0.05,
    clearcoat: 0.6,
  });
  const ribMat = createStdMat(isSuper ? 0xfff1b8 : 0x5e3b22, { roughness: 0.5, metalness: isSuper ? 0.6 : 0 });
  const leafMat = createClearcoatMat(isSuper ? 0x5ee1ff : 0x5cc96b, { roughness: 0.3 });
  const coreMat = createHdrGlowMat(0xffffff, isSuper ? 0x9be7ff : 0xd8ff9b, 2.0);

  // Teardrop glass pod
  const pod = new THREE.Mesh(new THREE.SphereGeometry(radius, 28, 20), glassMat);
  pod.scale.set(1, 1.08, 1);
  pod.position.y = -0.02;
  group.add(pod);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.32, radius * 0.5, 16), glassMat);
  tip.rotation.x = Math.PI;
  tip.position.y = -radius * 1.12;
  group.add(tip);

  // Glowing seed core
  const core = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.34, 16, 12), coreMat);
  core.position.y = -0.03;
  group.add(core);

  // Carved cap with ribs
  const cap = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.06, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), capMat);
  cap.position.y = 0.02;
  cap.scale.set(1, 0.85, 1);
  group.add(cap);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.0, 0.024, 10, 32), ribMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.08;
  group.add(rim);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.9, 0.012, 6, 16, Math.PI * 0.42), ribMat);
    rib.rotation.set(0, a, Math.PI / 2 - Math.PI * 0.42 + 0.05);
    rib.position.y = 0.02;
    group.add(rib);
  }

  // Sprout handle: stem + two leaves
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.12, 8), ribMat);
  stem.position.y = radius * 0.95;
  group.add(stem);
  for (const side of [-1, 1]) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), leafMat);
    leaf.scale.set(1.5, 0.25, 0.7);
    leaf.position.set(side * 0.07, radius * 1.02, 0);
    leaf.rotation.z = side * 0.45;
    group.add(leaf);
  }
  if (isSuper) {
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), coreMat);
    star.position.y = radius * 1.2;
    group.add(star);
  }

  enableShadows(group);
  // the pod and its cap throw the shadow; the ribs and the rim lie inside it, and the sprout is a few centimetres
  for (const part of group.children) {
    if (part === pod || part === cap) continue;
    part.castShadow = false;
    part.userData.noCast = true;
  }
  if (REALISTIC) {
    // sixteen little parts that never move against each other: one piece for each of their materials is enough
    batchRigidModel(group, () => undefined);
    for (const part of group.children) if (!part.castShadow) part.userData.noCast = true;
  }
  return group;
}

/**
 * Valley Crest: a round gold medallion with a three-leaf emblem around a glowing gem.
 * Centered at (0, 0, 0), finished on both sides.
 */
export function createGymBadgeModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'prop-valley-crest';
  const goldMat = createClearcoatMat(0xf2c14e, { roughness: 0.16, metalness: 0.92, clearcoat: 0.9 });
  const enamelMat = createClearcoatMat(0x2a9d8f, { roughness: 0.25, clearcoat: 1.0 });
  const gemMat = createHdrGlowMat(0xffffff, 0x9be7ff, 1.6, { clearcoat: 1.0 });

  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.07, 48), goldMat);
  disc.rotation.x = Math.PI / 2;
  group.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.035, 12, 48), goldMat);
  group.add(rim);
  for (const side of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), enamelMat);
    face.position.z = side * 0.037;
    if (side < 0) face.rotation.y = Math.PI;
    group.add(face);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10), goldMat);
      leaf.scale.set(0.55, 1.25, 0.25);
      leaf.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, side * 0.05);
      leaf.rotation.z = a - Math.PI / 2;
      group.add(leaf);
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), gemMat);
    gem.position.z = side * 0.06;
    group.add(gem);
  }
  enableShadows(group);
  return group;
}

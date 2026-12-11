import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Static batching: the world is assembled from thousands of tiny meshes (a single cottage is
 * ~100 draw calls). Everything that never moves is merged into a few big meshes per material
 * and per map cell, which cuts draw calls (and shadow-pass draw calls) by an order of magnitude.
 *
 * Usage:
 *   const batch = beginStaticBatch(root);   // snapshot every transform
 *   ...run the module's update() a few times with different clocks...
 *   batch.finish();                          // whatever did not move gets merged
 *
 * Anything that moved between snapshot and finish, is hidden, is transparent, uses a custom
 * shader, or is flagged with `userData.dynamic = true` (itself or an ancestor) is left alone.
 */
export interface StaticBatch {
  finish(cellSize?: number): { merged: number; into: number };
}

interface Snap {
  px: number; py: number; pz: number;
  qx: number; qy: number; qz: number; qw: number;
  sx: number; sy: number; sz: number;
  visible: boolean;
}

const baseOnBeforeCompile = THREE.Material.prototype.onBeforeCompile;

/**
 * Two different material objects that render identically can share a batch. Glowing materials
 * are kept apart (keyed by identity) because those are the ones the game pulses individually.
 */
function materialKey(mat: THREE.Material): string {
  const m = mat as THREE.MeshStandardMaterial;
  if (!m.isMeshStandardMaterial || m.type !== 'MeshStandardMaterial') return mat.uuid;
  if (m.emissive.getHex() !== 0 || m.emissiveMap || m.alphaMap || m.alphaTest > 0) return mat.uuid;
  const tex = (t: THREE.Texture | null) =>
    t ? `${t.source.uuid}:${t.repeat.x},${t.repeat.y}:${t.offset.x},${t.offset.y}:${t.rotation}:${t.wrapS}${t.wrapT}:${t.colorSpace}` : '-';
  return [
    'std', m.color.getHex(), tex(m.map), tex(m.normalMap), tex(m.roughnessMap), tex(m.metalnessMap), tex(m.aoMap), tex(m.bumpMap),
    m.roughness, m.metalness, m.side, m.flatShading ? 1 : 0, m.vertexColors ? 1 : 0, m.envMapIntensity,
    m.normalScale.x, m.normalScale.y, m.bumpScale, m.fog ? 1 : 0, m.toneMapped ? 1 : 0, m.wireframe ? 1 : 0,
    m.polygonOffset ? `${m.polygonOffsetFactor},${m.polygonOffsetUnits}` : 0,
  ].join('/');
}

export function beginStaticBatch(root: THREE.Object3D): StaticBatch {
  const snaps = new Map<THREE.Object3D, Snap>();
  root.traverse((o) => {
    snaps.set(o, {
      px: o.position.x, py: o.position.y, pz: o.position.z,
      qx: o.quaternion.x, qy: o.quaternion.y, qz: o.quaternion.z, qw: o.quaternion.w,
      sx: o.scale.x, sy: o.scale.y, sz: o.scale.z,
      visible: o.visible,
    });
  });

  const moved = (o: THREE.Object3D): boolean => {
    const s = snaps.get(o);
    if (!s) return true; // created after the snapshot: treat as dynamic
    const e = 1e-6;
    return (
      Math.abs(o.position.x - s.px) > e || Math.abs(o.position.y - s.py) > e || Math.abs(o.position.z - s.pz) > e ||
      Math.abs(o.quaternion.x - s.qx) > e || Math.abs(o.quaternion.y - s.qy) > e ||
      Math.abs(o.quaternion.z - s.qz) > e || Math.abs(o.quaternion.w - s.qw) > e ||
      Math.abs(o.scale.x - s.sx) > e || Math.abs(o.scale.y - s.sy) > e || Math.abs(o.scale.z - s.sz) > e ||
      o.visible !== s.visible
    );
  };

  return {
    finish(cellSize = 26) {
      root.updateMatrixWorld(true);
      const rootInverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
      const dynamicCache = new Map<THREE.Object3D, boolean>();
      const isDynamic = (o: THREE.Object3D): boolean => {
        if (o === root) return false;
        const cached = dynamicCache.get(o);
        if (cached !== undefined) return cached;
        const result =
          !o.visible || o.userData.dynamic === true || moved(o) || (o.parent ? isDynamic(o.parent) : true);
        dynamicCache.set(o, result);
        return result;
      };

      const groups = new Map<string, THREE.Mesh[]>();
      const world = new THREE.Vector3();
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || o === root) return;
        if ((mesh as unknown as THREE.InstancedMesh).isInstancedMesh) return;
        if ((mesh as unknown as THREE.SkinnedMesh).isSkinnedMesh) return;
        if (mesh.children.length > 0 || Array.isArray(mesh.material)) return;
        const mat = mesh.material as THREE.Material;
        if (!mat || mat.transparent || !mat.depthWrite || (mat as THREE.ShaderMaterial).isShaderMaterial) return;
        if (mat.onBeforeCompile !== baseOnBeforeCompile) return;
        if (mesh.renderOrder !== 0 || mesh.customDepthMaterial || mesh.customDistanceMaterial) return;
        const geo = mesh.geometry;
        if (!geo?.attributes.position || Object.keys(geo.morphAttributes).length > 0) return;
        if (mesh.matrixWorld.determinant() <= 0) return;
        if (isDynamic(mesh)) return;

        world.setFromMatrixPosition(mesh.matrixWorld);
        const cell = `${Math.floor(world.x / cellSize)}:${Math.floor(world.z / cellSize)}`;
        const attrs = Object.keys(geo.attributes)
          .sort()
          .map((k) => `${k}${geo.attributes[k].itemSize}`)
          .join(',');
        const key = [cell, materialKey(mat), mesh.castShadow ? 1 : 0, mesh.receiveShadow ? 1 : 0, attrs].join('|');
        const list = groups.get(key);
        if (list) list.push(mesh);
        else groups.set(key, [mesh]);
      });

      let merged = 0;
      let into = 0;
      const local = new THREE.Matrix4();
      for (const list of groups.values()) {
        if (list.length < 2) continue;
        const parts: THREE.BufferGeometry[] = [];
        for (const mesh of list) {
          let g = mesh.geometry.clone();
          if (g.index) g = g.toNonIndexed();
          for (const name of Object.keys(g.attributes)) {
            // Interleaved / instanced attributes cannot be merged naively: flatten to plain arrays.
            const a = g.attributes[name];
            if ((a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) {
              g.setAttribute(name, (a as THREE.InterleavedBufferAttribute).clone() as unknown as THREE.BufferAttribute);
            }
          }
          local.multiplyMatrices(rootInverse, mesh.matrixWorld);
          g.applyMatrix4(local);
          parts.push(g);
        }
        let combined: THREE.BufferGeometry | null = null;
        try {
          combined = mergeGeometries(parts, false);
        } catch {
          combined = null;
        }
        for (const p of parts) p.dispose();
        if (!combined) continue;
        combined.computeBoundingSphere();
        combined.computeBoundingBox();
        const first = list[0];
        const out = new THREE.Mesh(combined, first.material);
        out.castShadow = first.castShadow;
        out.receiveShadow = first.receiveShadow;
        out.name = 'static-batch';
        out.matrixAutoUpdate = false;
        root.add(out);
        for (const mesh of list) mesh.removeFromParent();
        merged += list.length;
        into += 1;
      }
      snaps.clear();
      return { merged, into };
    },
  };
}

/** Reverses triangle winding of a non-indexed geometry (needed after baking a mirrored transform). */
function flipWinding(g: THREE.BufferGeometry): void {
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name] as THREE.BufferAttribute;
    const n = a.itemSize;
    const arr = a.array as unknown as number[];
    for (let v = 0; v + 2 < a.count; v += 3) {
      for (let k = 0; k < n; k++) {
        const i1 = (v + 1) * n + k;
        const i2 = (v + 2) * n + k;
        const tmp = arr[i1];
        arr[i1] = arr[i2];
        arr[i2] = tmp;
      }
    }
  }
}

/**
 * Rigid batching for animated models (people, creatures). A model is ~60 little meshes hanging
 * off a dozen animated pivots (head, arms, legs, tail...). Meshes that never move relative to
 * their nearest animated pivot are merged per pivot and material, so a character costs roughly
 * 15 draw calls instead of 60 while animating exactly as before.
 *
 * `exercise` must play every animation the model has; any node it moves becomes a pivot.
 */
export function batchRigidModel(root: THREE.Object3D, exercise: (sample: () => void) => void, pivots: THREE.Object3D[] = []): void {
  const snaps = new Map<THREE.Object3D, number[]>();
  const read = (o: THREE.Object3D) => [
    o.position.x, o.position.y, o.position.z,
    o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w,
    o.scale.x, o.scale.y, o.scale.z, o.visible ? 1 : 0,
  ];
  root.traverse((o) => snaps.set(o, read(o)));
  const animated = new Set<THREE.Object3D>(pivots);
  const sample = () => {
    for (const [o, before] of snaps) {
      if (animated.has(o)) continue;
      const now = read(o);
      for (let i = 0; i < now.length; i++) {
        if (Math.abs(now[i] - before[i]) > 1e-6) {
          animated.add(o);
          break;
        }
      }
    }
  };
  // The exercise callback is expected to call the returned sampler between poses; we also
  // sample once at the end so single-step exercises still work.
  exercise(sample);
  sample();

  root.updateMatrixWorld(true);
  const groups = new Map<string, { pivot: THREE.Object3D; meshes: THREE.Mesh[] }>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || o === root || animated.has(o)) return;
    if ((mesh as unknown as THREE.InstancedMesh).isInstancedMesh || (mesh as unknown as THREE.SkinnedMesh).isSkinnedMesh) return;
    if (mesh.children.length > 0 || Array.isArray(mesh.material)) return;
    const mat = mesh.material as THREE.Material;
    if (!mat || mat.transparent || !mat.depthWrite || (mat as THREE.ShaderMaterial).isShaderMaterial) return;
    if (mat.onBeforeCompile !== baseOnBeforeCompile) return;
    if (mesh.renderOrder !== 0 || mesh.customDepthMaterial) return;
    const geo = mesh.geometry;
    if (!geo?.attributes.position || Object.keys(geo.morphAttributes).length > 0) return;
    let pivot: THREE.Object3D = root;
    let hidden = !mesh.visible;
    for (let p = mesh.parent; p && p !== root; p = p.parent) {
      if (!p.visible) hidden = true;
      if (animated.has(p)) {
        pivot = p;
        break;
      }
    }
    if (hidden || !snaps.has(mesh)) return;
    const attrs = Object.keys(geo.attributes).sort().map((k) => `${k}${geo.attributes[k].itemSize}`).join(',');
    const key = [pivot.uuid, mat.uuid, mesh.castShadow ? 1 : 0, mesh.receiveShadow ? 1 : 0, attrs].join('|');
    const entry = groups.get(key);
    if (entry) entry.meshes.push(mesh);
    else groups.set(key, { pivot, meshes: [mesh] });
  });

  const local = new THREE.Matrix4();
  const pivotInverse = new THREE.Matrix4();
  for (const { pivot, meshes } of groups.values()) {
    if (meshes.length < 2) continue;
    pivotInverse.copy(pivot.matrixWorld).invert();
    const parts: THREE.BufferGeometry[] = [];
    for (const mesh of meshes) {
      let g = mesh.geometry.clone();
      if (g.index) g = g.toNonIndexed();
      local.multiplyMatrices(pivotInverse, mesh.matrixWorld);
      g.applyMatrix4(local);
      if (local.determinant() < 0) flipWinding(g);
      parts.push(g);
    }
    let combined: THREE.BufferGeometry | null = null;
    try {
      combined = mergeGeometries(parts, false);
    } catch {
      combined = null;
    }
    for (const p of parts) p.dispose();
    if (!combined) continue;
    const first = meshes[0];
    const out = new THREE.Mesh(combined, first.material);
    out.castShadow = first.castShadow;
    out.receiveShadow = first.receiveShadow;
    out.name = 'rigid-batch';
    pivot.add(out);
    for (const mesh of meshes) mesh.removeFromParent();
  }
}

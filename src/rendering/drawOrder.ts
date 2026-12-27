import * as THREE from 'three';
import type { Pass } from 'three/examples/jsm/postprocessing/Pass.js';

/** How low a surface lies under everything else: 1 = plazas, forest floor and the like, 2 = the meadow under them. */
export const LIES_BELOW = 'liesBelow';

interface Drawn {
  groupOrder: number;
  renderOrder: number;
  material: THREE.Material;
  z: number;
  id: number;
}

/** Rough distance: things of one ring keep their order by material, so the card is not asked to change programs all the time. */
const ring = (z: number): number => (z < 7 ? 0 : z < 16 ? 1 : z < 34 ? 2 : z < 70 ? 3 : 4);

/**
 * three draws solid things sorted by material, whatever is in front. The ground, made first, was so painted whole and
 * then covered by grass, trees and houses. Drawn near things first and the ground after them, whatever is hidden
 * is thrown away by the depth test before its colour is worked out. The picture is the same.
 */
export function drawNearFirst(renderer: THREE.WebGLRenderer): void {
  renderer.setOpaqueSort(((a: Drawn, b: Drawn): number => {
    if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
    if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
    const below = (a.material.userData[LIES_BELOW] ?? 0) - (b.material.userData[LIES_BELOW] ?? 0);
    if (below) return below;
    const far = ring(a.z) - ring(b.z);
    if (far) return far;
    if (a.material.id !== b.material.id) return a.material.id - b.material.id;
    return a.z - b.z || a.id - b.id;
  }) as unknown as Parameters<THREE.WebGLRenderer['setOpaqueSort']>[0]);
}

/** A step over the whole screen writes every pixel: emptying the picture first is work for nothing. */
export function spareClears(renderer: THREE.WebGLRenderer): void {
  const render = renderer.render;
  const covers = (scene: THREE.Object3D): boolean => {
    const mesh = scene as THREE.Mesh;
    if (!mesh.isMesh || mesh.frustumCulled !== false && mesh.geometry.attributes.position.count !== 3) return false;
    const m = mesh.material as THREE.ShaderMaterial;
    return m.isShaderMaterial && !m.transparent && (m.blending === THREE.NoBlending || m.blending === THREE.NormalBlending);
  };
  renderer.render = function (this: THREE.WebGLRenderer, scene: THREE.Object3D, camera: THREE.Camera): void {
    const auto = renderer.autoClear;
    if (auto && covers(scene)) renderer.autoClear = false;
    try {
      render.call(renderer, scene, camera);
    } finally {
      renderer.autoClear = auto;
    }
  };
}

/** The same for a pass that empties its pictures by hand, each right before it writes the whole of it. */
export function withoutClears(renderer: THREE.WebGLRenderer, pass: Pass): void {
  const { clear } = renderer, render = pass.render;
  pass.render = (...all) => {
    renderer.clear = () => {};
    try {
      render.apply(pass, all);
    } finally {
      renderer.clear = clear;
    }
  };
}

/** So many draws are given to the card at a time. */
const AT_A_TIME = 40;
/**
 * The browser hands the card its work in one piece, when a picture is complete. The card stood idle until then, and
 * the page waited for the card afterwards: on a laptop three of sixteen thousandths of a second. Told every now and
 * then to begin with what there is, the card works while the rest of the picture is still being put together.
 */
export function beginEarly(renderer: THREE.WebGLRenderer): void {
  const gl = renderer.getContext(), draw = renderer.renderBufferDirect;
  let given = 0;
  renderer.renderBufferDirect = function (this: THREE.WebGLRenderer, ...all) {
    draw.apply(this, all);
    if (++given % AT_A_TIME === 0) gl.flush();
  };
}

import * as THREE from 'three';
import { getQualityLevel, REALISTIC, type QualityLevel } from './quality';

/**
 * Computers: what is too small to be seen from here is not drawn. Every single thing in the world costs the
 * computer the same trouble to draw, a castle as much as a door handle a hundred metres away, and the valley has
 * hundreds of door handles. The test is made where three.js already asks whether a thing is in view, so it costs
 * next to nothing. Sparks and leaves that wait, shrunk to nothing, for their turn are left out as well. Whatever
 * shines (lamps, windows, glows) is kept much longer: a light shows from far away.
 */

/** Size of a thing over its distance under which it is left out: 0.001 is about a pixel each way on a full HD screen. */
const PICTURE: Record<QualityLevel, number> = { ultra: 0.0008, high: 0.0012, medium: 0.002, low: 0.003 };
/** The mirror in the water is half as sharp, and it trembles. */
const MIRROR: Record<QualityLevel, number> = { ultra: 0.004, high: 0.01, medium: 0.01, low: 0.01 };

const lens = new THREE.Vector3();
const sphere = new THREE.Sphere();
let least = 0;
/** The same for things that shine. */
let leastBright = 0;

const shines = (material: THREE.Material | THREE.Material[]): boolean => {
  const m = (Array.isArray(material) ? material[0] : material) as THREE.MeshStandardMaterial;
  return m.transparent || !m.isMeshStandardMaterial || (m.emissiveIntensity > 0 && m.emissive.r + m.emissive.g + m.emissive.b > 0.01);
};

if (REALISTIC) {
  const inView = THREE.Frustum.prototype.intersectsObject;
  THREE.Frustum.prototype.intersectsObject = function (object) {
    if (least > 0) {
      const mesh = object as THREE.Mesh;
      const ball = mesh.isMesh && !(mesh as THREE.InstancedMesh).isInstancedMesh && !(mesh as THREE.SkinnedMesh).isSkinnedMesh ? mesh.geometry.boundingSphere : null;
      if (ball) {
        sphere.copy(ball).applyMatrix4(mesh.matrixWorld);
        const size = sphere.radius / Math.max(0.1, sphere.center.distanceTo(lens));
        if (size < least && (size < leastBright || !shines(mesh.material))) return false;
      }
    }
    return inView.call(this, object);
  };
}

/** Draws something with the smallest things left out, as seen by `camera`. */
export function withoutTiny(camera: THREE.Camera, mirror: boolean, draw: () => void): void {
  if (!REALISTIC) return draw();
  const before = [least, leastBright];
  lens.setFromMatrixPosition(camera.matrixWorld);
  least = (mirror ? MIRROR : PICTURE)[getQualityLevel()];
  leastBright = mirror ? least * 0.4 : 0.0003;
  try {
    draw();
  } finally {
    [least, leastBright] = before;
  }
}

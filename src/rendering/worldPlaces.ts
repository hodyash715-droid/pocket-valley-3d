import * as THREE from 'three';
import { REALISTIC } from './quality';
import { prepareNewcomers } from './warmUp';

/**
 * Computers: where everything stands is worked out once a picture. three.js does it anew every time the world is
 * drawn (the mirror in the water, the picture itself, the pass for see-through things) and for every single thing,
 * although almost nothing in the valley ever moves: thousands of matrices a picture that come out as they were.
 * Here a thing is only worked out again when it, or something that carries it, has moved. What is hidden waits;
 * it remembers which place of its carrier it last knew, so it is right again the moment it is seen.
 */

/** What a thing looked like when its place was last worked out. */
interface Known {
  px: number; py: number; pz: number;
  qx: number; qy: number; qz: number; qw: number;
  sx: number; sy: number; sz: number;
  carrier: THREE.Object3D | null;
  /** The carrier's `turn` back then. */
  carrierTurn: number;
  /** A new number whenever the place changes. */
  turn: number;
  /** Someone else has touched the matrices since (a pose tried out, a bone led by hand): work it out again. */
  touched: boolean;
}
type Thing = THREE.Object3D & { pvKnown?: Known };

const plainWalk = THREE.Object3D.prototype.updateMatrixWorld;
const plainUpdate = THREE.Object3D.prototype.updateMatrix;
let turns = 0;
const lights: THREE.Light[] = [];
let lightsOf: THREE.Scene | null = null;
/** What is drawn for the first time in this picture. */
const newcomers: THREE.Object3D[] = [];

if (REALISTIC) {
  THREE.Object3D.prototype.updateMatrix = function (this: Thing) {
    plainUpdate.call(this);
    if (this.pvKnown) this.pvKnown.touched = true;
  };
}

function place(o: Thing, carrier: THREE.Object3D, carrierTurn: number): void {
  if (!o.visible) return;
  if ((o as unknown as THREE.Light).isLight) lights.push(o as unknown as THREE.Light);
  let k = o.pvKnown;
  if (!k) {
    k = { px: 0, py: 0, pz: 0, qx: 0, qy: 0, qz: 0, qw: 0, sx: 0, sy: 0, sz: 0, carrier: null, carrierTurn: -1, turn: 0, touched: true };
    o.pvKnown = k;
    if ((o as THREE.Mesh).material) newcomers.push(o);
  }
  // skinned bodies and the like have their own way of doing it
  if (o.updateMatrixWorld !== plainWalk || !o.matrixWorldAutoUpdate) {
    o.updateMatrixWorld(true);
    return;
  }
  const p = o.position;
  const q = o.quaternion;
  const s = o.scale;
  let moved = k.touched || o.matrixWorldNeedsUpdate;
  if (
    o.matrixAutoUpdate &&
    (moved || p.x !== k.px || p.y !== k.py || p.z !== k.pz || q.x !== k.qx || q.y !== k.qy || q.z !== k.qz || q.w !== k.qw || s.x !== k.sx || s.y !== k.sy || s.z !== k.sz)
  ) {
    o.matrix.compose(p, q, s);
    k.px = p.x; k.py = p.y; k.pz = p.z;
    k.qx = q.x; k.qy = q.y; k.qz = q.z; k.qw = q.w;
    k.sx = s.x; k.sy = s.y; k.sz = s.z;
    moved = true;
  }
  if (moved || k.carrier !== carrier || k.carrierTurn !== carrierTurn) {
    o.matrixWorld.multiplyMatrices(carrier.matrixWorld, o.matrix);
    o.matrixWorldNeedsUpdate = false;
    k.touched = false;
    k.carrier = carrier;
    k.carrierTurn = carrierTurn;
    k.turn = ++turns;
  }
  const children = o.children;
  for (let i = 0, l = children.length; i < l; i++) place(children[i], o, k.turn);
}

/** Works out where everything stands, and holds it so while `draw` draws the world as often as it needs. */
export function withPlacesSet(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, draw: () => void): void {
  if (!REALISTIC) return draw();
  lights.length = 0;
  lightsOf = scene;
  scene.updateMatrix();
  scene.matrixWorld.copy(scene.matrix);
  scene.matrixWorldNeedsUpdate = false;
  for (const child of scene.children) place(child, scene, 0);
  prepareNewcomers(renderer, scene, camera, newcomers);
  newcomers.length = 0;
  const before = scene.matrixWorldAutoUpdate;
  scene.matrixWorldAutoUpdate = false;
  try {
    draw();
  } finally {
    scene.matrixWorldAutoUpdate = before;
  }
}

/** Every light that shines in the scene, as found on the last walk. */
export function lightsIn(scene: THREE.Scene): THREE.Light[] {
  if (lightsOf !== scene) {
    lights.length = 0;
    lightsOf = scene;
    scene.traverseVisible((o) => {
      if ((o as THREE.Light).isLight) lights.push(o as THREE.Light);
    });
  }
  return lights;
}

const view = new THREE.Frustum();
const viewMatrix = new THREE.Matrix4();
const reach = new THREE.Sphere();

/**
 * Draws something with those lamps put out whose light ends before anything in view: every point of the picture asks
 * each burning lamp for its share.
 */
export function withoutLampsOutOfView(scene: THREE.Scene, camera: THREE.Camera, draw: () => void): void {
  if (!REALISTIC) return draw();
  camera.updateMatrixWorld();
  view.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const out: [THREE.PointLight, number][] = [];
  for (const light of lightsIn(scene) as THREE.PointLight[]) {
    if (!light.isPointLight || !(light.distance > 0) || !(light.intensity > 0)) continue;
    reach.center.setFromMatrixPosition(light.matrixWorld);
    reach.radius = light.distance;
    if (view.intersectsSphere(reach)) continue;
    out.push([light, light.intensity]);
    light.intensity = 0;
  }
  try {
    draw();
  } finally {
    for (const [light, intensity] of out) light.intensity = intensity;
  }
}

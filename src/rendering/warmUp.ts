import * as THREE from 'three';
import { REALISTIC } from './quality';

/**
 * Computers: everything the graphics card has to prepare is prepared before it is needed. Every kind of surface is
 * a small program that the card must build first, and three.js only asks for it at the very moment the surface is
 * drawn, one after the other, with the whole game standing still until each is done: a hundred of them on the way
 * in, and a few more whenever something new comes into view. Here they are all ordered at once behind the loading
 * note, so the card builds them side by side. What joins the world later is ordered as soon as it is there, and a
 * creature or a person waits out of sight for the blink it takes instead of stopping the game. Photos that lie
 * packed until their first use are unpacked one at a time in the background.
 */

/** Longest wait behind the loading note, and longest time something stays out of sight (ms). */
const LOADING_CAP = 12000;
const WAITING_CAP = 900;

interface Drawn extends THREE.Object3D {
  material?: THREE.Material | THREE.Material[];
}
interface Program {
  isReady(): boolean;
}
interface Kept {
  currentProgram?: Program;
  uniforms?: Record<string, { value: unknown } | undefined>;
  __webglTexture?: unknown;
  __version?: number;
}

/** What a material has been prepared for: the same one makes different programs for a crowd, a body, a wall. */
const prepared = new WeakMap<THREE.Material, number>();
const waiting = new Map<THREE.Material, number>();
const photos: THREE.Texture[] = [];
const known = new WeakSet<THREE.Texture>();
/** The programs depend on whether they paint into a target or onto the screen: the world is always painted into one. */
const nowhere = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });

const materialsOf = (o: Drawn): THREE.Material[] => (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []);

function flavour(o: Drawn): number {
  const crowd = o as THREE.InstancedMesh;
  return 1 << ((crowd.isInstancedMesh ? (crowd.instanceColor ? 2 : 1) : (o as THREE.SkinnedMesh).isSkinnedMesh ? 3 : 0) * 2 + (o.receiveShadow ? 1 : 0));
}

const kept = (renderer: THREE.WebGLRenderer, of: object): Kept => renderer.properties.get(of) as Kept;

/** Orders the programs of these things; comes back at once, the card builds them meanwhile. */
function order(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, things: Drawn[]): void {
  const fresh = things.filter((o) => {
    let asked = false;
    for (const m of materialsOf(o)) {
      const done = prepared.get(m) ?? 0;
      const f = flavour(o);
      if (done & f) continue;
      prepared.set(m, done | f);
      asked = true;
    }
    return asked;
  });
  if (!fresh.length) return;
  const list = { traverse: (visit: (o: THREE.Object3D) => void) => fresh.forEach(visit), traverseVisible: () => {} };
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(nowhere);
  renderer.compile(list as unknown as THREE.Object3D, camera, scene);
  renderer.setRenderTarget(before);
  for (const o of fresh) for (const m of materialsOf(o)) notePhotos(renderer, m);
}

const isPhoto = (t: THREE.Texture): boolean => {
  const image = t.image as unknown;
  return (typeof HTMLImageElement !== 'undefined' && image instanceof HTMLImageElement && image.complete) || (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap);
};

function notePhotos(renderer: THREE.WebGLRenderer, m: THREE.Material): void {
  const uniforms = kept(renderer, m).uniforms ?? {};
  const values = [...Object.values(m as unknown as Record<string, unknown>), ...Object.values(uniforms).map((u) => u?.value)];
  for (const v of values) {
    const t = v as THREE.Texture | null;
    if (!t || !t.isTexture || known.has(t) || !isPhoto(t)) continue;
    known.add(t);
    photos.push(t);
  }
}

/** Behind the loading note: every surface in the world, seen or not. Resolves when the card has them all. */
export function warmUpWorld(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): Promise<void> {
  const things: Drawn[] = [];
  scene.traverse((o) => {
    if ((o as Drawn).material) things.push(o as Drawn);
  });
  order(renderer, scene, camera, things);
  const programs = (renderer.info.programs ?? []) as unknown as Program[];
  const started = performance.now();
  return new Promise((done) => {
    const look = (): void => {
      if (performance.now() - started > LOADING_CAP || programs.every((p) => p.isReady())) done();
      else window.setTimeout(look, 25);
    };
    look();
  });
}

/** Things seen for the first time in this picture, before it is drawn. */
export function prepareNewcomers(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, newcomers: THREE.Object3D[]): void {
  if (!REALISTIC) return;
  const now = performance.now();
  if (newcomers.length) {
    order(renderer, scene, camera, newcomers as Drawn[]);
    for (const o of newcomers as Drawn[]) {
      if (!(o as THREE.SkinnedMesh).isSkinnedMesh && !o.userData.mayWait) continue;
      for (const m of materialsOf(o)) {
        if (!m.visible || kept(renderer, m).currentProgram?.isReady() !== false) continue;
        m.visible = false;
        waiting.set(m, now);
      }
    }
  }
  for (const [m, since] of waiting) {
    if (now - since < WAITING_CAP && kept(renderer, m).currentProgram?.isReady() === false) continue;
    m.visible = true;
    waiting.delete(m);
  }
  const photo = photos.shift();
  if (!photo) return;
  const state = kept(renderer, photo);
  if (photo.version > 0 && state.__version !== photo.version) renderer.initTexture(photo);
}

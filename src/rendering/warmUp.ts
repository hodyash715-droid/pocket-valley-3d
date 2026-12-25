import * as THREE from 'three';
import { REALISTIC } from './quality';

/**
 * Computers: everything the graphics card has to prepare is prepared before it is needed. Every kind of surface is
 * a small program that the card must build first, and three.js only asks for it at the very moment the surface is
 * drawn, one after the other, with the whole game standing still until each is done: a hundred of them on the way
 * in, and a few more whenever something new comes into view. Here they are all ordered at once behind the loading
 * note, the nearest first, so the card builds them side by side. The note stays until everything around the player is
 * ready, however long the very first visit takes (on a laptop with graphics built into the processor the programs
 * need a minute or two; the browser then keeps them for the next visits), and says how far it is. What stands far
 * off is finished during play, and stays out of sight until it is. What joins the world later is ordered as soon as
 * it is there, and a creature or a person waits out of sight for the blink it takes instead of stopping the game.
 * Photos that lie packed until their first use are unpacked meanwhile, and later ones one at a time in the background.
 */

/** Longest wait behind the loading note, longest time a newcomer stays out of sight, and something far off (ms). */
const LOADING_CAP = 150000;
const WAITING_CAP = 900;
const FAR_CAP = 240000;
/** Everything nearer to the player than this (metres) is ready before the game begins. */
const AROUND = 95;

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
/** Materials kept out of sight, each with the moment after which it is shown whatever happens. */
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

/**
 * three.js draws a see-through surface with two sides twice, back and front, and works its program out anew for each of
 * the two in every picture. Light that is only added, and flat cards, look the same drawn once.
 */
function onceIsEnough(o: Drawn, m: THREE.Material): void {
  if (!m.transparent || m.side !== THREE.DoubleSide || m.forceSinglePass) return;
  const { geometry } = o as unknown as { geometry?: THREE.BufferGeometry };
  if (m.blending === THREE.AdditiveBlending || /^(Plane|Circle|Ring)Geometry$/.test(geometry?.type ?? '')) m.forceSinglePass = true;
}

/** Orders the programs of these things; comes back at once, the card builds them meanwhile. */
function order(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, things: Drawn[]): void {
  const fresh = things.filter((o) => {
    let asked = false;
    for (const m of materialsOf(o)) {
      onceIsEnough(o, m);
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

/** What the shadow pass sets on its shared materials for each thing: it decides which program they become. */
const SHADOW_KEYS = ['map', 'alphaMap', 'alphaTest', 'side', 'displacementMap', 'visible', 'wireframe'] as const;
let rehearsing = false;
/** Things first seen in a rehearsal: they are looked after in the next real picture. */
const late: THREE.Object3D[] = [];

/**
 * A picture played through without drawing it: nothing reaches the card, but every program it would ask for is
 * ordered: shadows, the mirror in the water, every trip over the whole screen.
 */
export function rehearse(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, picture: () => void): void {
  const asked: { o: THREE.Object3D; m: THREE.Material; eye: THREE.Camera; place: THREE.Scene; screen: boolean; shadow: Record<string, unknown> | null }[] = [];
  const seen = new Set<string>();
  const draw = renderer.renderBufferDirect;
  rehearsing = true;
  renderer.renderBufferDirect = (eye, from, _geometry, m, o) => {
    const inShadow = (from as THREE.Scene | null) === null;
    const shadow = inShadow ? Object.fromEntries(SHADOW_KEYS.map((k) => [k, (m as unknown as Record<string, unknown>)[k]])) : null;
    const place = inShadow ? scene : (from as THREE.Scene).isScene ? (from as THREE.Scene) : empty;
    const screen = renderer.getRenderTarget() === null;
    const key = `${m.uuid} ${flavour(o as Drawn)} ${place.id} ${eye.layers.mask} ${screen} ${shadow ? `${!!shadow.map} ${!!shadow.alphaMap} ${(shadow.alphaTest as number) > 0} ${shadow.side}` : ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    asked.push({ o, m, eye: inShadow ? camera : eye, place, screen, shadow });
  };
  try {
    picture();
  } finally {
    renderer.renderBufferDirect = draw;
    rehearsing = false;
  }
  const before = renderer.getRenderTarget();
  const { fog } = scene;
  for (const { o, m, eye, place, screen, shadow } of asked) {
    if (shadow) Object.assign(m, shadow);
    scene.fog = shadow ? null : fog; // shadows know nothing of the haze
    const one = Object.create(o, { material: { value: m } }) as THREE.Object3D;
    const list = { traverse: (visit: (o: THREE.Object3D) => void) => visit(one), traverseVisible: () => {} } as unknown as THREE.Object3D;
    renderer.setRenderTarget(screen ? null : nowhere);
    renderer.compile(list, eye, place);
  }
  scene.fog = fog;
  renderer.setRenderTarget(before);
}
const empty = new THREE.Scene();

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

const middle = new THREE.Vector3();

/** How far the nearest part of a thing is from a place. */
function distanceFrom(place: THREE.Vector3, o: Drawn): number {
  const { geometry } = o as unknown as { geometry?: THREE.BufferGeometry };
  if (!geometry) return 0;
  const ball = (o as THREE.InstancedMesh).boundingSphere ?? geometry.boundingSphere ?? (geometry.computeBoundingSphere(), geometry.boundingSphere);
  if (!ball || !(ball.radius >= 0)) return 0;
  return middle.copy(ball.center).applyMatrix4(o.matrixWorld).distanceTo(place) - ball.radius * o.matrixWorld.getMaxScaleOnAxis();
}

/**
 * Behind the loading note: every surface in the world, seen or not. Resolves when the card has all that stand around
 * the player, and what the samples (things that will join later) and the given pictures need besides; `tell` hears how
 * many of those are ready.
 */
export function warmUpWorld(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  player: THREE.Vector3,
  samples: THREE.Object3D[],
  pictures: (() => void)[],
  tell: (ready: number, of: number) => void,
): Promise<void> {
  const drawn: Drawn[] = [];
  const joining: Drawn[] = [];
  for (const s of samples) s.traverse((o) => void ((o as Drawn).material && joining.push(o as Drawn)));
  /** A surface shared by near and far things counts as near for all of them. */
  const away = new Map<THREE.Material, number>();
  scene.updateMatrixWorld();
  scene.traverse((thing) => {
    const o = thing as Drawn;
    if (!o.material) return;
    drawn.push(o);
    const d = Math.min(distanceFrom(player, o), distanceFrom(camera.position, o));
    for (const m of materialsOf(o)) away.set(m, Math.min(d, away.get(m) ?? Infinity));
  });
  const things = drawn.map((o) => ({ o, away: Math.min(...materialsOf(o).map((m) => away.get(m)!)) })).sort((a, b) => a.away - b.away);
  const border = things.findIndex((t) => t.away > AROUND);
  const near = border < 0 ? things.length : border;
  const programs = (renderer.info.programs ?? []) as unknown as Program[];
  order(renderer, scene, camera, [...joining, ...things.slice(0, near).map((t) => t.o)]);
  for (const picture of pictures) rehearse(renderer, scene, camera, picture);
  const needed = [...programs];
  const started = performance.now();
  order(renderer, scene, camera, things.slice(near).map((t) => t.o));
  return new Promise((done) => {
    const look = (): void => {
      const ready = needed.reduce((n, p) => n + (p.isReady() ? 1 : 0), 0);
      tell(ready, needed.length);
      const now = performance.now();
      // the photos of the surfaces are unpacked meanwhile
      const some = now + 30;
      do unpackPhoto(renderer);
      while (photos.length && performance.now() < some);
      if ((ready < needed.length || photos.length) && now - started < LOADING_CAP) return void window.setTimeout(look, 20);
      for (const { o } of things.slice(near)) for (const m of materialsOf(o)) if (away.get(m)! > AROUND) hideUntilReady(renderer, m, now + FAR_CAP);
      done();
    };
    look();
  });
}

/** A place the player is on the way to: orders all that stands there, and resolves when it is ready, or after `cap` ms. */
export async function prepareAhead(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, place: THREE.Object3D, cap: number): Promise<void> {
  const there: Drawn[] = [];
  place.updateMatrixWorld();
  place.traverse((o) => void ((o as Drawn).material && there.push(o as Drawn)));
  const before = new Set(renderer.info.programs as unknown as Program[]);
  order(renderer, scene, camera, there);
  const fresh = (renderer.info.programs as unknown as Program[]).filter((p) => !before.has(p));
  const until = performance.now() + cap;
  while (!fresh.every((p) => p.isReady()) && performance.now() < until) await new Promise((next) => window.setTimeout(next, 50));
}

function hideUntilReady(renderer: THREE.WebGLRenderer, m: THREE.Material, until: number): void {
  if (!m.visible || kept(renderer, m).currentProgram?.isReady() !== false) return;
  m.visible = false;
  waiting.set(m, until);
}

/** Things seen for the first time in this picture, before it is drawn. */
export function prepareNewcomers(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, newcomers: THREE.Object3D[]): void {
  if (!REALISTIC) return;
  if (rehearsing) return void late.push(...newcomers);
  if (late.length) newcomers = [...late.splice(0), ...newcomers];
  const now = performance.now();
  if (newcomers.length) {
    order(renderer, scene, camera, newcomers as Drawn[]);
    for (const o of newcomers as Drawn[]) {
      if (!(o as THREE.SkinnedMesh).isSkinnedMesh && !o.userData.mayWait) continue;
      for (const m of materialsOf(o)) hideUntilReady(renderer, m, now + WAITING_CAP);
    }
  }
  for (const [m, until] of waiting) {
    if (now < until && kept(renderer, m).currentProgram?.isReady() === false) continue;
    m.visible = true;
    waiting.delete(m);
  }
  unpackPhoto(renderer);
}

function unpackPhoto(renderer: THREE.WebGLRenderer): void {
  const photo = photos.shift();
  if (photo && photo.version > 0 && kept(renderer, photo).__version !== photo.version) renderer.initTexture(photo);
}

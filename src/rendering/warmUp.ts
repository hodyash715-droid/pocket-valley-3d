import * as THREE from 'three';
import { unpackAhead } from './letGo';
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
const AROUND = 60;
/** So many programs draw for the first time between two looks at the loading note. */
const AT_ONCE = 3;

interface Drawn extends THREE.Object3D {
  material?: THREE.Material | THREE.Material[];
}
interface Program {
  isReady(): boolean;
  program: WebGLProgram;
}
interface Kept {
  currentProgram?: Program;
  programs?: Map<string, Program>;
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
/** Those being unpacked from their files right now. */
const opening = new WeakSet<THREE.Texture>();
/** The photos a material wears that have not been sent yet. */
const unsent = new WeakMap<THREE.Material, THREE.Texture[]>();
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
  for (const o of fresh)
    for (const m of materialsOf(o)) {
      notePhotos(renderer, m);
      noteWearer(renderer, m, o);
    }
}

/** For every program one thing that wears it. */
const wearers = new WeakMap<Program, THREE.Object3D>();
function noteWearer(renderer: THREE.WebGLRenderer, m: THREE.Material, o: THREE.Object3D): void {
  for (const p of kept(renderer, m).programs?.values() ?? []) if (!wearers.has(p)) wearers.set(p, o);
}

/** What the shadow pass sets on its shared materials for each thing: it decides which program they become. */
const SHADOW_KEYS = ['map', 'alphaMap', 'alphaTest', 'side', 'displacementMap', 'visible', 'wireframe'] as const;
let rehearsing = false;
export const isRehearsing = (): boolean => rehearsing;
/** Things first seen in a rehearsal: they are looked after in the next real picture. */
const late: THREE.Object3D[] = [];

/**
 * A picture played through without drawing it: nothing reaches the card, but every program it would ask for is
 * ordered: shadows, the mirror in the water, every trip over the whole screen. `mayCome` can leave surfaces out.
 */
export function rehearse(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, picture: () => void, mayCome = (_m: THREE.Material): boolean => true): void {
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
    if (seen.has(key) || !mayCome(m)) return;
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
    noteWearer(renderer, m, o);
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
    if (!t || !t.isTexture || !isPhoto(t) || isSent(renderer, t)) continue;
    unsent.set(m, [...(unsent.get(m) ?? []), t]);
    if (known.has(t)) continue;
    known.add(t);
    photos.push(t);
  }
}
const isSent = (renderer: THREE.WebGLRenderer, photo: THREE.Texture): boolean => photo.version === 0 || kept(renderer, photo).__version === photo.version;

/** Whether all a material needs has reached the card: its program and its photos. */
const isPrepared = (renderer: THREE.WebGLRenderer, m: THREE.Material): boolean =>
  kept(renderer, m).currentProgram?.isReady() !== false && !(unsent.get(m) ?? []).some((t) => photos.includes(t) && !isSent(renderer, t));

/**
 * A program that is built is not yet ready to draw: the driver does its own part of the work when the program draws for
 * the first time, about a tenth of a second for each and the game standing still (fifteen seconds for all of them on a
 * laptop, right after the loading note had gone). So each draws one triangle without a size, a few at a time, while
 * the others are still being built.
 */
function drawNothingWith(renderer: THREE.WebGLRenderer, programs: Program[]): WebGLSync | null {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(nowhere);
  gl.bindVertexArray(null);
  const zeros = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, zeros);
  gl.bufferData(gl.ARRAY_BUFFER, 256, gl.STATIC_DRAW);
  for (const p of programs) {
    const { program } = p;
    gl.useProgram(program);
    // every kind of picture needs a place of its own
    const kinds: number[] = [];
    for (let i = (gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number) - 1; i >= 0; i--) {
      const u = gl.getActiveUniform(program, i);
      if (!u || !SAMPLERS.has(u.type)) continue;
      if (!kinds.includes(u.type)) kinds.push(u.type);
      gl.uniform1iv(gl.getUniformLocation(program, u.name), new Int32Array(u.size).fill(kinds.indexOf(u.type)));
    }
    // numbers that are not plain floats change the program once more: they have to come as they will later
    const { attributes } = (wearers.get(p) as THREE.Mesh | undefined)?.geometry ?? { attributes: {} as THREE.NormalBufferAttributes };
    const open: number[] = [];
    for (let i = (gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES) as number) - 1; i >= 0; i--) {
      const name = gl.getActiveAttrib(program, i)?.name ?? '', a = attributes[name] as THREE.BufferAttribute | undefined;
      const type = a && KINDS.find(([kind]) => a.array instanceof kind)?.[1], at = gl.getAttribLocation(program, name);
      if (!a || !type || at < 0) continue;
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, a.itemSize, type, a.normalized, 0, 0);
      open.push(at);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    for (const at of open) gl.disableVertexAttribArray(at);
  }
  gl.deleteBuffer(zeros);
  renderer.resetState();
  renderer.setRenderTarget(before);
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  return sync;
}
/** 2D, cube, 3D, shadow, array pictures of floats, whole numbers. */
const SAMPLERS = new Set([0x8b5e, 0x8b5f, 0x8b60, 0x8b62, 0x8dc1, 0x8dc4, 0x8dc5, 0x8dca, 0x8dcb, 0x8dcc, 0x8dcf, 0x8dd2, 0x8dd3, 0x8dd4, 0x8dd7]);
const KINDS: [new (n: number) => THREE.TypedArray, number][] = [[Uint8Array, 0x1401], [Int8Array, 0x1400], [Uint16Array, 0x1403], [Int16Array, 0x1402]];

/** Whether the card has done all it was given before this mark. */
function isDone(renderer: THREE.WebGLRenderer, sync: WebGLSync | null): boolean {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (sync && !gl.isContextLost() && gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED) return false;
  if (sync) gl.deleteSync(sync);
  return true;
}

/** Resolves when the card has done all it was given so far. */
export async function cardAtRest(renderer: THREE.WebGLRenderer, cap: number): Promise<void> {
  const gl = renderer.getContext() as WebGL2RenderingContext, sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), until = performance.now() + cap;
  gl.flush();
  do await new Promise((next) => window.setTimeout(next, 10));
  while (!isDone(renderer, sync) && performance.now() < until);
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
 * far that is.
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
  // (the floor of an arena behind its walls is in the picture too, and takes the longest of all: it comes with the far things)
  for (const picture of pictures) rehearse(renderer, scene, camera, picture, (m) => !(away.get(m)! > AROUND));
  const needed = [...programs];
  const started = performance.now();
  order(renderer, scene, camera, things.slice(near).map((t) => t.o));
  return new Promise((done) => {
    const untried = new Set(needed);
    // on the workbench without a graphics card this would take minutes
    if (import.meta.env.DEV && (window as unknown as { __pvQuick?: boolean }).__pvQuick) untried.clear();
    let sync: WebGLSync | null = null;
    let trying = 0;
    // the card first has to read all those programs; a photo given to it now would make the page stand still until then
    const gl = renderer.getContext() as WebGL2RenderingContext;
    let reading = true;
    const read = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const look = (): void => {
      const ready = needed.filter((p) => p.isReady());
      if (trying && isDone(renderer, sync)) trying = 0;
      tell(ready.length + needed.length - untried.size - trying, needed.length * 2);
      if (!trying) {
        const next = ready.filter((p) => untried.has(p)).slice(0, AT_ONCE);
        for (const p of next) untried.delete(p);
        trying = next.length;
        if (trying) sync = drawNothingWith(renderer, next);
      }
      const now = performance.now();
      // the photos of the surfaces are unpacked meanwhile
      const some = now + 30;
      if (reading && isDone(renderer, read)) reading = false;
      while (!reading && performance.now() < some && unpackPhoto(renderer));
      if ((ready.length < needed.length || untried.size || trying || reading || photos.length) && now - started < LOADING_CAP) return void window.setTimeout(look, 5);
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
  if (!m.visible || isPrepared(renderer, m)) return;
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
    if (now < until && !isPrepared(renderer, m)) continue;
    m.visible = true;
    waiting.delete(m);
    unsent.delete(m);
  }
  unpackPhoto(renderer);
}

/** Sends one photo to the card. False when there is none that could go now. */
function unpackPhoto(renderer: THREE.WebGLRenderer): boolean {
  const next = photos.findIndex((t) => !opening.has(t));
  if (next < 0) return false;
  const photo = photos[next];
  const opened = isSent(renderer, photo) ? null : unpackAhead(photo);
  if (opened) {
    opening.add(photo);
    void opened.then(() => opening.delete(photo));
    return true;
  }
  photos.splice(next, 1);
  if (!isSent(renderer, photo)) renderer.initTexture(photo);
  return true;
}

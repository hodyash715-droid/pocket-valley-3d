import * as THREE from 'three';
import { getQualitySettings } from './quality';
import { fallAt, NEAR, unblocked, type NightLamp, type Wall } from './nightLamps';

/**
 * Computers: people and creatures throw shadows in the light of lanterns, windows and fires.
 *
 * The light itself is a picture worked out beforehand (nightLight.ts), so moving bodies are not in it. For the
 * bodies nearest to the player, the lamps that matter most to them each take a small picture of the body from
 * where they hang. The night light looks a spot up in those pictures and takes away the part of the light that
 * comes from that lamp: a dark, sharp shadow at the feet that grows long and soft further away.
 *
 * The one light over a fight (moonlight, and the flash of every blow) gets pictures of its own.
 */
const LAMP_SLOTS = 8;
const FIGHT_SLOTS = 4; // one more than are thrown at a time, for the change from one body to another
/** During a fight its own light throws the shadows that count, so fewer lamps do. */
const LAMPS_IN_FIGHT = 3;
const SLOTS = LAMP_SLOTS + FIGHT_SLOTS;
const TILE = 256;
const ACROSS = 4;
/** Softer than this no shadow gets: the smaller sizes of the pictures are never looked at, and not made. */
const SOFTEST = 5;
/** Bodies further from the player than this throw none (metres). */
const RANGE = 24;
/** Bodies further than this get a rough shape, and a new picture only every third frame. */
const CLOSE = 6;
/** Lamps that give less than this part of the light at a body throw no shadow of it. */
const LEAST = 0.13;

/** A lamp and the walls near it. */
export interface StandingLamp { lamp: NightLamp; bright: number; walls: readonly Wall[] }

interface Caster {
  root: THREE.Object3D;
  /** A ball round the body as it stands now. */
  around(ball: THREE.Sphere): void;
  /** Swaps in a simpler shape, which is enough for a shadow, and back. */
  simple?(on: boolean, close?: boolean): void;
  parts: THREE.Mesh[];
}
interface Slot { caster: Caster; lamp: StandingLamp; amount: number; wanted: boolean; drawn: boolean }

const casters = new Map<THREE.Object3D, Caster>();
const slots: (Slot | null)[] = new Array<Slot | null>(SLOTS).fill(null);

/** One row of pictures for the lamps, two where more of them may throw shadows, and one for a fight while there is one. */
const target = new THREE.WebGLRenderTarget(TILE * ACROSS, TILE, {
  type: THREE.HalfFloatType,
  format: THREE.RGFormat,
  minFilter: THREE.LinearMipmapLinearFilter,
  magFilter: THREE.LinearFilter,
  generateMipmaps: false,
});
target.scissorTest = true;

/** Numbers for each picture, five times four: see the shader. */
const NUMBERS = 20;
/** What the night light reads: the pictures, the numbers (lamps first, without gaps, then the fight) and how many of each. */
export const lampShade = { target, picture: target.texture, slots: new Float32Array(SLOTS * NUMBERS), used: 0, fight: 0 };
/** The same numbers by picture. */
const byPicture = new Float32Array(SLOTS * NUMBERS);

/** r = a body is here, g = how far it is from the lamp. */
const paint = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    #include <common>
    #include <morphtarget_pars_vertex>
    #include <skinning_pars_vertex>
    varying vec3 vFromLamp;
    void main() {
      #include <skinbase_vertex>
      #include <begin_vertex>
      #include <morphtarget_vertex>
      #include <skinning_vertex>
      #include <project_vertex>
      vFromLamp = mvPosition.xyz;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vFromLamp;
    void main() { gl_FragColor = vec4( 1.0, length( vFromLamp ), 0.0, 1.0 ); }`,
});

export const LAMP_SHADE_GLSL = /* glsl */ `
  // for each: 0 = where the lamp hangs, cosine squared of half the opening; 1 = the way to the body, tangent of the same;
  // 2 = sideways, strength; 3 = side the lamp shines to, its size, distance of the body; 4 = 1 / reach, place of the picture, rows of pictures
  uniform vec4 uLampShade[ ${SLOTS * 5} ];
  // most spots lie outside: this has to be cheap
  bool bodyBetween( int i, vec3 at, out vec3 d, out float z ) {
    vec4 lamp = uLampShade[ i ];
    vec4 ahead = uLampShade[ i + 1 ];
    d = at - lamp.xyz;
    z = dot( d, ahead.xyz );
    return z > 0.05 && z * z > lamp.w * dot( d, d );
  }
  // how much of a lamp a body keeps from a spot; d = the way from the lamp to the spot, z = the part of it towards the body
  float bodyShade( sampler2D bodies, int i, vec3 d, float z ) {
    vec4 ahead = uLampShade[ i + 1 ];
    vec3 right = uLampShade[ i + 2 ].xyz;
    vec4 more = uLampShade[ i + 3 ];
    float number = uLampShade[ i + 4 ].y, rows = uLampShade[ i + 4 ].z;
    vec2 p = vec2( dot( d, right ), dot( d, cross( right, ahead.xyz ) ) ) / ( z * ahead.w );
    float wide = clamp( more.z * ( z - more.w ) / ( more.w * z * ahead.w ) * ${(TILE / 2).toFixed(1)}, 1.6, 44.0 );
    float level = log2( wide * 0.6 );
    float edge = 0.5 - 0.5 * exp2( ceil( level ) ) / ${TILE.toFixed(1)};
    vec2 middle = vec2( mod( number, ${ACROSS.toFixed(1)} ), floor( number / ${ACROSS.toFixed(1)} ) ) + 0.5;
    // four looks, turned a little against the grid
    vec2 o = vec2( 0.26, 0.1 ) * wide / ${TILE.toFixed(1)}, turned = vec2( - o.y, o.x ), all = vec2( ${ACROSS.toFixed(1)}, rows );
    p *= 0.5;
    vec2 seen = 0.25 * ( textureLod( bodies, ( middle + clamp( p + o, - edge, edge ) ) / all, level ).rg + textureLod( bodies, ( middle + clamp( p + turned, - edge, edge ) ) / all, level ).rg
      + textureLod( bodies, ( middle + clamp( p - o, - edge, edge ) ) / all, level ).rg + textureLod( bodies, ( middle + clamp( p - turned, - edge, edge ) ) / all, level ).rg );
    // a body does not darken its own lit side
    return seen.x < 0.004 ? 0.0 : seen.x * smoothstep( 0.08, 0.3, length( d ) - seen.y / seen.x );
  }
  // what still arrives of the lamps (x) and of the light over a fight (y); total = brightness of all lamps here.
  // One loop for both: Windows takes its time to build it into every program
  vec2 pastBodies( sampler2D bodies, vec3 at, float total, int lamps, int fight ) {
    vec2 lit = vec2( 1.0 );
    vec3 d;
    float z;
    for ( int n = 0; n < lamps + fight; n ++ ) {
      int i = ( n < lamps ? n : n - lamps + ${LAMP_SLOTS} ) * 5;
      if ( bodyBetween( i, at, d, z ) ) {
        float shade = bodyShade( bodies, i, d, z ), strength = uLampShade[ i + 2 ].w;
        if ( n >= lamps ) lit.y *= 1.0 - 0.88 * strength * shade;
        else {
          vec2 side = uLampShade[ i + 3 ].xy;
          float d2 = dot( d.xz, d.xz ), gone = d2 * uLampShade[ i + 4 ].x * uLampShade[ i + 4 ].x, own = max( 0.0, 1.0 - gone * gone );
          own *= own / ( d2 + ${NEAR.toFixed(1)} );
          if ( dot( side, side ) > 0.0 ) own *= max( 0.0, dot( d.xz, side ) / sqrt( d2 + 0.05 ) );
          // a little more is taken away than the lamp gave: the eye expects it
          lit.x -= min( 1.0, 1.35 * strength * own / total ) * shade;
        }
      }
    }
    return max( lit, 0.0 );
  }
  bool isFightLight( vec3 light ) {
    vec3 d = light - uLampShade[ ${LAMP_SLOTS * 5} ].xyz;
    return dot( d, d ) <= 0.04;
  }
`;

/** A person or creature that throws shadows from now on. `around` measures it; without it the bones do. */
export function throwsLampShadow(root: THREE.Object3D, around?: (ball: THREE.Sphere) => void, simple?: (on: boolean, close?: boolean) => void): void {
  const parts: THREE.Mesh[] = [];
  const bones: THREE.Object3D[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh || (o as THREE.Sprite).isSprite || (o as THREE.Points).isPoints) parts.push(o as THREE.Mesh);
    if ((o as THREE.Bone).isBone) bones.push(o);
  });
  const box = new THREE.Box3(), p = new THREE.Vector3();
  casters.set(root, {
    root,
    parts,
    simple,
    around: around ?? ((ball) => {
      box.makeEmpty();
      for (const b of bones) box.expandByPoint(p.setFromMatrixPosition(b.matrixWorld));
      if (box.isEmpty()) box.expandByPoint(p.setFromMatrixPosition(root.matrixWorld)).expandByScalar(0.8);
      box.getBoundingSphere(ball);
      // the skin lies outside the bones
      ball.radius = ball.radius * 1.12 + 0.22;
    }),
  });
}

export function throwsNoLampShadow(root: THREE.Object3D): void {
  casters.delete(root);
}

/** In sight of nobody, or in another picture altogether (the creature book). */
function standsIn(scene: THREE.Scene, o: THREE.Object3D): boolean {
  let at: THREE.Object3D | null = o;
  for (; at; at = at.parent) {
    if (!at.visible) return false;
    if (at === scene) return true;
  }
  return false;
}

const stand = new THREE.Vector3();
const ball = new THREE.Sphere();
/** Into `stand`. The game has moved it since the last picture was drawn. */
const whereStands = (c: Caster): void => {
  c.root.updateWorldMatrix(true, false);
  stand.setFromMatrixPosition(c.root.matrixWorld);
};
const view = new THREE.Frustum();
const viewMatrix = new THREE.Matrix4();
const lens = new THREE.PerspectiveCamera(60, 1, 0.05, 60);
lens.userData.lampShadow = true;
const room = new THREE.Scene();
room.matrixWorldAutoUpdate = false;
room.overrideMaterial = paint;
const black = new THREE.Color(0, 0, 0);
const wasColour = new THREE.Color();
let last = 0;
let frame = 0;
/** By picture: its body is close to the player; it is drawn anew this time. */
const isClose = new Array<boolean>(SLOTS).fill(false);
const again = new Array<boolean>(SLOTS).fill(false);

interface Wish { caster: Caster; lamp: StandingLamp; score: number }

/** The strongest light on the nearest bodies, three lamps for each at most. */
function wishes(scene: THREE.Scene, lamps: readonly StandingLamp[], focus: { x: number; z: number }): Wish[] {
  const list: Wish[] = [];
  for (const caster of casters.values()) {
    whereStands(caster);
    const away = Math.hypot(stand.x - focus.x, stand.z - focus.z);
    if (away > RANGE || !caster.parts.some((m) => m.castShadow) || !standsIn(scene, caster.root)) continue;
    // neither the body nor its shadow in the picture
    if (!view.intersectsSphere(ball.set(stand, 6))) continue;
    let all = 0;
    const here: { lamp: StandingLamp; e: number }[] = [];
    for (const s of lamps) {
      let e = fallAt(s.lamp, stand.x, stand.z) * s.bright;
      if (e < 0.004) continue;
      if (s.walls.length) e *= unblocked(s.lamp.x, s.lamp.z, stand.x, stand.z, s.walls);
      all += e;
      here.push({ lamp: s, e });
    }
    here.sort((a, b) => b.e - a.e);
    for (const h of here.slice(0, 3)) if (h.e > 0.01 && h.e > all * LEAST) list.push({ caster, lamp: h.lamp, score: ((h.e / all) * Math.min(1, h.e * 4)) / (1 + away / 7) });
  }
  return list;
}

/** Gives the pictures `from`..`to` to the best wishes, `most` of them at the same time. */
function grant(from: number, to: number, most: number, list: Wish[]): void {
  const mine = slots.slice(from, to), holds = (w: Wish) => (s: Slot | null): boolean => !!s && s.caster === w.caster && s.lamp === w.lamp;
  // whoever has a picture keeps it unless another is clearly more important, or shadows would come and go
  for (const w of list) if (mine.some(holds(w))) w.score *= 1.35;
  list.sort((a, b) => b.score - a.score);
  for (const s of mine) if (s) s.wanted = false;
  for (const w of list.slice(0, most)) {
    const has = mine.find(holds(w));
    if (has) { has.wanted = true; continue; }
    const free = slots.findIndex((s, i) => i >= from && i < to && !s);
    if (free >= 0) slots[free] = { caster: w.caster, lamp: w.lamp, amount: 0, wanted: true, drawn: false };
  }
}

/** The light over a fight: moves with the camera and jumps to every blow. */
export interface FightLight { position: THREE.Vector3; intensity: number }
const overFight: StandingLamp = { lamp: { x: 0, y: 0, z: 0, light: [1, 1, 1], reach: 100 }, bright: 1, walls: [] };

/** Goes through the drawing of every body, near and far, without lamps and without keeping anything (see warmUp.ts). */
export function rehearseLampShadows(renderer: THREE.WebGLRenderer): void {
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  for (const caster of casters.values()) {
    room.children = [caster.root];
    for (const close of [false, true]) {
      caster.simple?.(true, close);
      renderer.render(room, lens);
      caster.simple?.(false);
    }
  }
  room.children = [];
  renderer.render(room, lens);
  renderer.setRenderTarget(before);
}

/** Every frame before the picture is drawn. */
export function castLampShadows(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, lamps: readonly StandingLamp[], focus: { x: number; z: number }, fight: FightLight | null, elapsed: number): void {
  const most = getQualitySettings().lampShadows;
  const dt = Math.min(0.1, Math.max(0, elapsed - last));
  last = elapsed;
  lampShade.used = lampShade.fight = 0;
  const flash = fight && fight.intensity > 1.5 ? fight : null;
  if (!most || (!lamps.length && !flash) || !casters.size) { slots.fill(null); return; }
  view.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const forLamps = Math.min(LAMP_SLOTS, Math.ceil((most + 1) / ACROSS) * ACROSS); // one spare, for the change from one lamp to another
  slots.fill(null, forLamps, LAMP_SLOTS); // left over from a higher level
  grant(0, forLamps, flash ? Math.min(most, LAMPS_IN_FIGHT) : most, lamps.length ? wishes(scene, lamps, focus) : []);
  const near: Wish[] = [];
  if (flash) {
    Object.assign(overFight.lamp, { x: flash.position.x, y: flash.position.y, z: flash.position.z });
    for (const caster of casters.values()) {
      whereStands(caster);
      const away = Math.hypot(stand.x - focus.x, stand.z - focus.z);
      if (away < 9 && caster.parts.some((m) => m.castShadow) && standsIn(scene, caster.root)) near.push({ caster, lamp: overFight, score: 1 / (1 + away) });
    }
  }
  grant(LAMP_SLOTS, SLOTS, most < 6 ? 2 : 3, near);

  let final = -1;
  for (let i = 0; i < SLOTS; i++) {
    const s = slots[i];
    if (!s) continue;
    s.amount = Math.min(1, Math.max(0, s.amount + (s.wanted ? dt : -dt) * 4));
    if ((!s.wanted && s.amount === 0) || !casters.has(s.caster.root) || !standsIn(scene, s.caster.root)) slots[i] = null;
    else final = i;
  }
  const data = byPicture;
  for (let i = 0; i < SLOTS; i++) data[i * NUMBERS + 11] = 0;
  if (final < 0) return;

  const before = renderer.getRenderTarget(), auto = renderer.autoClear, alpha = renderer.getClearAlpha();
  renderer.getClearColor(wasColour);
  renderer.autoClear = false;
  renderer.setClearColor(black, 0);
  const lampRows = forLamps / ACROSS, rows = lampRows + (final >= LAMP_SLOTS ? 1 : 0);
  if (target.height !== rows * TILE) {
    target.setSize(TILE * ACROSS, rows * TILE);
    for (const s of slots) if (s) s.drawn = false;
  }
  frame++;
  let fresh = false, keeps = false;
  for (let i = 0; i <= final; i++) {
    const s = slots[i];
    if (!s) continue;
    whereStands(s.caster);
    isClose[i] = s.lamp === overFight || Math.hypot(stand.x - focus.x, stand.z - focus.z) < CLOSE;
    again[i] = isClose[i] || !s.drawn || (frame + i) % 3 === 0;
    if (!again[i]) keeps = true;
  }
  // nothing to keep, as nearly always: emptied in one go, which costs a card next to nothing
  target.scissorTest = keeps;
  if (!keeps) {
    target.viewport.set(0, 0, target.width, target.height);
    renderer.setRenderTarget(target);
    renderer.clear(true, true, false);
  }
  for (let i = 0; i <= final; i++) {
    const s = slots[i];
    if (!s) continue;
    const { lamp, bright } = s.lamp, { caster } = s, f = lamp.flicker ?? 0, close = isClose[i];
    const place = i < LAMP_SLOTS ? i : lampRows * ACROSS + i - LAMP_SLOTS;
    if (!again[i]) {
      data[i * NUMBERS + 11] = s.amount * bright;
      continue;
    }
    // the whole way, skins included: they keep a matrix of their own up to date in here
    caster.root.updateMatrixWorld(true);
    caster.around(ball);
    lens.position.set(lamp.x, lamp.y, lamp.z);
    // an open fire never stands still, and neither do the shadows it throws
    if (f > 0) lens.position.add(stand.set(Math.sin(elapsed * 7.3 + lamp.x) + 0.6 * Math.sin(elapsed * 17.1), 0.8 * Math.sin(elapsed * 11.7 + lamp.z), Math.sin(elapsed * 8.9 + lamp.z) + 0.6 * Math.sin(elapsed * 13.3)).multiplyScalar(0.035 * f));
    const far = Math.max(0.2, lens.position.distanceTo(ball.center));
    // a flash inside a body
    if (far < ball.radius * 0.8 && s.lamp === overFight) continue;
    // whole body with a margin for the soft edge
    const half = Math.min(1.25, Math.asin(Math.min(0.94, ball.radius / far)) * 1.18);
    lens.fov = THREE.MathUtils.radToDeg(half * 2);
    lens.near = Math.max(0.04, far - ball.radius * 1.3);
    lens.far = far + ball.radius * 1.3;
    lens.lookAt(ball.center);
    lens.updateProjectionMatrix();
    lens.updateMatrixWorld(true);
    const e = lens.matrixWorld.elements;
    data.set([lens.position.x, lens.position.y, lens.position.z, Math.cos(half) ** 2, -e[8], -e[9], -e[10], Math.tan(half), e[0], e[1], e[2], s.amount * bright, lamp.facing?.[0] ?? 0, lamp.facing?.[1] ?? 0, lamp.facing ? 0.4 : 0.1 + 0.16 * f, far, 1 / lamp.reach, place, rows], i * NUMBERS);
    const hidden = caster.parts.filter((m) => m.visible && !m.castShadow);
    for (const m of hidden) m.visible = false;
    room.children = [caster.root];
    target.scissor.set((place % ACROSS) * TILE, Math.floor(place / ACROSS) * TILE, TILE, TILE);
    target.viewport.copy(target.scissor);
    renderer.setRenderTarget(target);
    if (keeps) renderer.clear(true, true, false);
    caster.simple?.(true, close);
    renderer.render(room, lens);
    caster.simple?.(false);
    for (const m of hidden) m.visible = true;
    s.drawn = fresh = true;
  }
  room.children = [];
  if (fresh) {
    // only once, after the last body
    target.texture.generateMipmaps = true;
    renderer.setRenderTarget(target);
    const gl = renderer.getContext() as WebGL2RenderingContext;
    renderer.state.bindTexture(gl.TEXTURE_2D, (renderer.properties.get(target.texture) as { __webglTexture: WebGLTexture }).__webglTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, SOFTEST);
    renderer.render(room, lens);
    target.texture.generateMipmaps = false;
  }
  renderer.setRenderTarget(before);
  renderer.autoClear = auto;
  renderer.setClearColor(wasColour, alpha);
  // without gaps, so that the picture has as little as possible to look through
  for (let i = 0; i < SLOTS; i++) {
    if (data[i * NUMBERS + 11] <= 0) continue;
    const to = i < LAMP_SLOTS ? lampShade.used++ : LAMP_SLOTS + lampShade.fight++;
    lampShade.slots.set(data.subarray(i * NUMBERS, (i + 1) * NUMBERS), to * NUMBERS);
  }
}

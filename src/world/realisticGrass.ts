import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { getDrawScale, getQualityLevel, getQualitySettings, onQualityChange, type QualityLevel } from '../rendering/quality';
import { wetUniform } from '../rendering/pbrSurfaces';
import { windClock, windForce } from './wind';
import { GROUND_NOISE, groundCover, MOSS_LIGHT, GRASS_ALPHA } from '../rendering/groundCover';
import { isWaterMaterial } from '../rendering/realisticWater';
import { WORLD_LAYOUT } from '../data/worldLayout';
import { getGroundHeight } from './terrain';
import { meadowState } from './meadowState';
import { buildMeadowPlants, createFlowerBeds, plantMaterial } from './realisticFlowers';
import { createWaterside } from './waterside';

/**
 * Realistic picture (computers only): the valley's grass, blade by blade.
 *
 * - Where grass grows comes from one top-down bake of the world made at start-up: every surface that
 *   wears a grass photo paints its own colour, everything else paints nothing, and heights ride along.
 *   A second map says how tall the grass is (the tall patches where wild creatures live), and how
 *   close the next path or wall is, where grass stays short.
 * - The field is cut into 2 m tiles. Only tiles the camera can see are drawn. All tiles share the same
 *   blades, sorted so that any first part of the list is an even, thinner lawn: far tiles draw fewer,
 *   wider blades, and single blades grow in as the camera comes closer, so nothing pops.
 * - Whoever walks through leaves a trail: a small map of pressed grass follows the hero, and the
 *   grass rises again within a few seconds. In a fight the tall grass round the fighters lies down.
 */

const BOUNDS = { minX: -150, minZ: -220, size: 280 };
const MASK_RES = 2048;
const TILE = 2;
const TILES = BOUNDS.size / TILE;
/** Blades in one full tile: the densest lawn is this many per 4 square metres. */
const BLADES = 1680;
const MAX_TILES = 2600;
const MAX_PLANT_TILES = 400;
/** Metres to which the small plants are drawn in full detail. */
const PLANTS_FINE = 7;

/** share = part of the full blade count, reach = metres to the last blade, near = metres of full density. */
const PRESETS: Record<QualityLevel, { share: number; near: number; reach: number; lawn: number; plants: number }> = {
  ultra: { share: 1, near: 8, reach: 48, lawn: 1, plants: 26 },
  high: { share: 0.62, near: 7, reach: 38, lawn: 1, plants: 20 },
  medium: { share: 0.34, near: 6, reach: 28, lawn: 1, plants: 13 },
  low: { share: 0.16, near: 6, reach: 26, lawn: 0, plants: 0 },
};
const FALL = 1.65; // how fast the lawn thins out with distance
/** Metres at which a tile switches to the next lighter blade. */
const STEPS = [9, 15, 23];

const PRESS_RES = 128;
const PRESS_CELL = 0.3;

export interface RealisticGrass {
  group: THREE.Group;
  materials: THREE.Material[];
  /** Call once a frame with the final camera, before anything is drawn. */
  update(camera: THREE.PerspectiveCamera, heroX: number, heroZ: number, elapsed: number): void;
  setVisible(on: boolean): void;
  dispose(): void;
}

function isGrassMaterial(m: THREE.Material): boolean {
  const k = (m.userData as { pbrKind?: string }).pbrKind;
  return k === 'meadow' || k === 'forest';
}

const makeTarget = (res: number, type: THREE.TextureDataType, filter: THREE.MagnificationTextureFilter, depth = false): THREE.WebGLRenderTarget =>
  new THREE.WebGLRenderTarget(res, res, { type, magFilter: filter, minFilter: filter, depthBuffer: depth, generateMipmaps: false });

/** Top-down picture of the world: grass colour (0 where nothing grows) and height. */
function bakeRaw(renderer: THREE.WebGLRenderer, scene: THREE.Scene): THREE.WebGLRenderTarget {
  const target = makeTarget(MASK_RES, THREE.HalfFloatType, THREE.NearestFilter, true);
  const half = BOUNDS.size / 2;
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 1, 600);
  cam.position.set(BOUNDS.minX + half, 300, BOUNDS.minZ + half);
  cam.up.set(0, 0, -1);
  cam.lookAt(BOUNDS.minX + half, 0, BOUNDS.minZ + half);
  cam.updateMatrixWorld();

  const vert = /* glsl */ `
    varying vec3 vP;
    varying vec2 vUv;
    varying float vA;
    #ifdef TRAIL
      attribute vec4 color;
    #endif
    void main() {
      vec4 p = vec4(position, 1.0);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
      p = modelMatrix * p;
      vP = p.xyz;
      vUv = uv;
      vA = 1.0;
      #ifdef TRAIL
        vA = color.a;
      #endif
      gl_Position = projectionMatrix * viewMatrix * p;
    }
  `;
  const blockFrag = /* glsl */ `
    varying vec3 vP; varying float vA;
    ${GROUND_NOISE}
    void main() {
      float solid = 0.0;
      #ifdef TRAIL
        if (trailEdge(vA, vP.xz) < 0.5) discard; // grass creeps in where the path has worn thin
        // -1 = the path is solid all over this spot, and hides the ground under it
        vec3 across = vec3(dFdx(vP.xz), dFdx(vA)) / 5.0, along = vec3(dFdy(vP.xz), dFdy(vA)) / 5.0;
        float least = 1.0;
        for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) { vec3 o = float(x) * across + float(y) * along; least = min(least, trailEdge(vA + o.z, vP.xz + o.xy)); }
        if (least > 0.62) solid = -1.0;
      #endif
      gl_FragColor = vec4(vec3(solid), vP.y);
    }`;
  const blocker = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: blockFrag, side: THREE.DoubleSide });
  const trail = new THREE.ShaderMaterial({ defines: { TRAIL: '' }, vertexShader: vert, fragmentShader: blockFrag, side: THREE.DoubleSide });
  const grassMats = new Map<THREE.Material, THREE.ShaderMaterial>();
  const grassFor = (m: THREE.MeshStandardMaterial): THREE.ShaderMaterial => {
    let g = grassMats.get(m);
    if (!g) {
      const map = m.map;
      map?.updateMatrix();
      g = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: map },
          uMapMatrix: { value: map ? map.matrix.clone() : new THREE.Matrix3() },
          uColor: { value: m.color.clone() },
          uHasMap: { value: map ? 1 : 0 },
        },
        vertexShader: vert,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap; uniform mat3 uMapMatrix; uniform vec3 uColor; uniform float uHasMap;
          varying vec3 vP; varying vec2 vUv;
          void main() {
            vec3 c = uColor;
            if (uHasMap > 0.5) c *= texture2D(uMap, (uMapMatrix * vec3(vUv, 1.0)).xy, 3.0).rgb;
            gl_FragColor = vec4(max(c, vec3(0.004)), vP.y);
          }
        `,
        side: THREE.DoubleSide,
      });
      grassMats.set(m, g);
    }
    return g;
  };

  const swapped: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
  const hidden: THREE.Object3D[] = [];
  const hide = (o: THREE.Object3D): void => {
    hidden.push(o);
    o.visible = false;
  };
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!o.visible) return;
    if (o.userData.noGrassBake || (o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite || (o as THREE.SkinnedMesh).isSkinnedMesh) {
      hide(o);
      return;
    }
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.Material;
    if (!Array.isArray(mesh.material) && isWaterMaterial(mat)) {
      swapped.push([mesh, mat]);
      mesh.material = blocker;
      return;
    }
    // sky, clouds and effects never stop grass from growing; paths and plazas do, even when feathered
    const paved = !!(mat.userData as { pbrKind?: string }).pbrKind;
    if (Array.isArray(mesh.material) || (mat as THREE.ShaderMaterial).isShaderMaterial || (mat.transparent && !paved)) {
      hide(o);
      return;
    }
    swapped.push([mesh, mat]);
    mesh.material = isGrassMaterial(mat) ? grassFor(mat as THREE.MeshStandardMaterial) : paved && mat.transparent && mat.vertexColors ? trail : blocker;
  });

  const bg = scene.background;
  const fog = scene.fog;
  const override = scene.overrideMaterial;
  scene.background = null;
  scene.fog = null;
  scene.overrideMaterial = null;
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, cam);
  scene.background = bg;
  scene.fog = fog;
  scene.overrideMaterial = override;

  for (const [mesh, mat] of swapped) mesh.material = mat;
  for (const o of hidden) o.visible = true;
  blocker.dispose();
  trail.dispose();
  for (const g of grassMats.values()) g.dispose();
  return target;
}

interface GrassMaps {
  /** rgb = colour of the grass, a = height of the ground under it. */
  ground: THREE.WebGLRenderTarget;
  /**
   * r = grass grows here, g = tall patch, b = how far from the next edge (0 at the edge .. 1), a = steepness.
   * Nothing grows and g, b and a are full: the solid middle of a path, which hides the ground.
   */
  info: THREE.WebGLRenderTarget;
  /** Per tile: [0 = bare, 1 = some lawn, 2 = tall patch all over; lowest, highest, tall]. */
  tiles: Float32Array;
}

function bakeMaps(renderer: THREE.WebGLRenderer, scene: THREE.Scene): GrassMaps {
  const prevTarget = renderer.getRenderTarget();
  const prevTone = renderer.toneMapping;
  const prevClear = renderer.getClearColor(new THREE.Color());
  const prevAlpha = renderer.getClearAlpha();
  const prevShadow = renderer.shadowMap.autoUpdate;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.autoUpdate = false;

  const raw = bakeRaw(renderer, scene);
  const ground = makeTarget(MASK_RES, THREE.HalfFloatType, THREE.LinearFilter);
  const info = makeTarget(MASK_RES, THREE.UnsignedByteType, THREE.LinearFilter);
  const stats = makeTarget(TILES, THREE.FloatType, THREE.NearestFilter); // (the one float type every browser can read back)

  const patches = WORLD_LAYOUT.grassPatches.filter((p) => Math.abs(p.x) < 300 && p.z > -330).map((p) => new THREE.Vector4(p.x, p.z, p.w / 2, p.d / 2));
  const vert = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const pass = (frag: string, uniforms: Record<string, THREE.IUniform>, to: THREE.WebGLRenderTarget): void => {
    const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, depthTest: false, depthWrite: false });
    const quad = new FullScreenQuad(mat);
    renderer.setRenderTarget(to);
    quad.render(renderer);
    quad.dispose();
    mat.dispose();
  };

  // 1. even the colour out, and give the texels next to the grass its colour and height too, so that
  //    nothing dark or floating appears where the map is read between two texels
  pass(
    /* glsl */ `
    uniform sampler2D uRaw; varying vec2 vUv;
    void main() {
      ivec2 at = ivec2(gl_FragCoord.xy); ivec2 top = textureSize(uRaw, 0) - 1;
      vec4 c = texelFetch(uRaw, at, 0);
      bool own = c.r + c.g + c.b > 0.001;
      vec4 sum = vec4(0.0); float n = 0.0; float low = 1e5;
      for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
        vec4 s = texelFetch(uRaw, clamp(at + ivec2(x, y), ivec2(0), top), 0);
        if (s.r + s.g + s.b > 0.001 && (!own || abs(s.a - c.a) < 0.3)) { sum += s; n += 1.0; low = min(low, s.a); }
      }
      gl_FragColor = n > 0.0 ? vec4(sum.rgb / n, own ? c.a : low) : vec4(0.0, 0.0, 0.0, c.a);
    }`,
    { uRaw: { value: raw.texture } },
    ground
  );
  // 2. where it grows, how tall, how near the edge
  pass(
    /* glsl */ `
    uniform sampler2D uRaw; uniform vec4 uPatch[${patches.length}]; uniform vec3 uBounds; varying vec2 vUv;
    ${GROUND_NOISE}
    float grows(ivec2 at, float h) {
      vec4 s = texelFetch(uRaw, clamp(at, ivec2(0), textureSize(uRaw, 0) - 1), 0);
      return s.r + s.g + s.b > 0.001 && abs(s.a - h) < 0.4 ? 1.0 : 0.0;
    }
    void main() {
      ivec2 at = ivec2(gl_FragCoord.xy);
      vec4 c = texelFetch(uRaw, at, 0);
      float cover = 0.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) cover += grows(at + ivec2(x, y), c.a);
      cover = c.r + c.g + c.b > 0.001 ? cover / 9.0 : 0.0;
      float calm = 0.0;
      for (int i = 0; i < 24; i++) {
        float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 24.0) * 9.0;
        calm += grows(at + ivec2(round(vec2(cos(a), sin(a)) * r)), c.a);
      }
      calm = smoothstep(0.42, 1.0, calm / 24.0);
      vec2 w = uBounds.xy + vec2(vUv.x, 1.0 - vUv.y) * uBounds.z;
      float rough = groundNoise(w * 1.15) * 0.6 + groundNoise(w * 3.1 + 5.0) * 0.4;
      float tall = 0.0;
      for (int i = 0; i < ${patches.length}; i++) {
        vec2 q = abs(w - uPatch[i].xy) - uPatch[i].zw;
        float d = length(max(q + 0.7, 0.0)) + min(max(q.x, q.y) + 0.7, 0.0) - 0.7; // rounded corners
        tall = max(tall, 1.0 - smoothstep(-0.35, 0.3, d + (rough - 0.5) * 1.5));
      }
      vec2 slope = vec2(0.0);
      for (int k = 0; k < 2; k++) {
        ivec2 o = k == 0 ? ivec2(2, 0) : ivec2(0, 2);
        vec4 a = texelFetch(uRaw, clamp(at + o, ivec2(0), textureSize(uRaw, 0) - 1), 0), b = texelFetch(uRaw, clamp(at - o, ivec2(0), textureSize(uRaw, 0) - 1), 0);
        if (abs(a.a - c.a) < 0.45 && abs(b.a - c.a) < 0.45) slope[k] = (a.a - b.a) * ${(MASK_RES / BOUNDS.size / 4).toFixed(4)};
      }
      gl_FragColor = vec4(cover, tall, calm, min(1.0, length(slope)));
      // in the middle of a path, two spots or more from its border: nothing grows and yet g, b and a are full
      float most = -1.0;
      for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) most = max(most, texelFetch(uRaw, clamp(at + ivec2(x, y), ivec2(0), textureSize(uRaw, 0) - 1), 0).r);
      if (most < -0.5) gl_FragColor = vec4(0.0, 1.0, 1.0, 1.0);
    }`,
    { uRaw: { value: raw.texture }, uPatch: { value: patches }, uBounds: { value: new THREE.Vector3(BOUNDS.minX, BOUNDS.minZ, BOUNDS.size) } },
    info
  );
  // 3. what each tile holds, so empty ones are never drawn
  pass(
    /* glsl */ `
    uniform sampler2D uGround; uniform sampler2D uInfo; varying vec2 vUv;
    void main() {
      ivec2 from = ivec2(floor((gl_FragCoord.xy - 0.5) * ${(MASK_RES / TILES).toFixed(6)}));
      vec4 o = vec4(0.0, 1e4, -1e4, 0.0); float least = 1.0;
      for (int y = 0; y < 16; y++) for (int x = 0; x < 16; x++) {
        ivec2 at = min(from + ivec2(x, y), ivec2(${MASK_RES - 1}));
        vec4 i = texelFetch(uInfo, at, 0);
        if (i.r < 0.05) continue;
        float h = texelFetch(uGround, at, 0).a;
        o = vec4(1.0, min(o.y, h), max(o.z, h), max(o.w, i.g));
        least = min(least, i.g);
      }
      if (o.x > 0.5 && least > 0.3) o.x = 2.0; // nothing but tall grass
      gl_FragColor = o;
    }`,
    { uGround: { value: ground.texture }, uInfo: { value: info.texture } },
    stats
  );
  const tiles = new Float32Array(TILES * TILES * 4);
  renderer.readRenderTargetPixels(stats, 0, 0, TILES, TILES, tiles);
  // nothing came back: draw every tile and let the blades themselves find out where they grow
  if (!tiles.some((v) => v > 0)) for (let i = 0; i < tiles.length; i += 4) tiles.set([1, -1, 9, 1], i);

  raw.dispose();
  stats.dispose();
  renderer.setRenderTarget(prevTarget);
  renderer.setClearColor(prevClear, prevAlpha);
  renderer.toneMapping = prevTone;
  renderer.shadowMap.autoUpdate = prevShadow;
  return { ground, info, tiles };
}

// ---------------------------------------------------------------------------------------------
// Blades
// ---------------------------------------------------------------------------------------------

export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Per blade: place in the tile, facing and rank; then height, bend, hue and stiffness. */
function layBlades(): { place: Float32Array; shape: Float32Array } {
  const rnd = seeded(20261223);
  const place = new Float32Array(BLADES * 4);
  const shape = new Float32Array(BLADES * 4);
  // most blades grow in tufts and lean away from their middle; the rest stands in between
  const tufts = Array.from({ length: 74 }, () => ({ x: rnd(), z: rnd(), h: rnd(), hue: rnd(), size: 0.022 + rnd() * 0.03 }));
  for (let b = 0; b < BLADES; b++) {
    let x = rnd(), z = rnd(), ang = rnd() * Math.PI * 2, h = rnd(), hue = rnd(), bend = 0.15 + rnd() * 0.45;
    if (rnd() < 0.68) {
      const t = tufts[Math.floor(rnd() * tufts.length)];
      const a = rnd() * Math.PI * 2, r = Math.sqrt(-2 * Math.log(1 - rnd() * 0.93)) * t.size;
      x = t.x + Math.cos(a) * r;
      z = t.z + Math.sin(a) * r;
      ang = a + (rnd() - 0.5) * 1.3;
      h = Math.min(1, Math.max(0, t.h * 0.6 + h * 0.5 - (r / t.size) * 0.05));
      hue = Math.min(1, Math.max(0, t.hue * 0.55 + hue * 0.45));
      bend = 0.12 + (r / t.size) * 0.2 + rnd() * 0.3;
    }
    place.set([x - Math.floor(x), z - Math.floor(z), ang, (b + 0.5) / BLADES], b * 4);
    shape.set([h, bend, hue, rnd()], b * 4);
  }
  return { place, shape };
}

/** All blades of a tile, each `rows` pieces tall and ending in a tip. */
function bladeGeometry(laid: ReturnType<typeof layBlades>, rows: number, tiles: THREE.InstancedBufferAttribute): THREE.InstancedBufferGeometry {
  const perBlade = rows * 2 + 1;
  const pos = new Float32Array(BLADES * perBlade * 3);
  const place = new Float32Array(BLADES * perBlade * 4);
  const shape = new Float32Array(BLADES * perBlade * 4);
  const index: number[] = [];
  for (let b = 0; b < BLADES; b++) {
    for (let v = 0; v < perBlade; v++) {
      const i = b * perBlade + v;
      const t = v === perBlade - 1 ? 1 : (Math.floor(v / 2) / rows) * (rows > 1 ? 0.94 : 1);
      // widest a third of the way up, then a long taper
      const w = v === perBlade - 1 ? 0 : (0.62 + 0.38 * Math.sin(Math.min(1, t / 0.6) * Math.PI)) * (1 - Math.max(0, t - 0.35) ** 1.35);
      pos[i * 3] = (v % 2 ? 1 : -1) * w;
      pos[i * 3 + 1] = t;
      place.set(laid.place.subarray(b * 4, b * 4 + 4), i * 4);
      shape.set(laid.shape.subarray(b * 4, b * 4 + 4), i * 4);
    }
    const o = b * perBlade;
    for (let r = 0; r < rows - 1; r++) index.push(o + r * 2, o + r * 2 + 1, o + r * 2 + 2, o + r * 2 + 2, o + r * 2 + 1, o + r * 2 + 3);
    index.push(o + rows * 2 - 2, o + rows * 2 - 1, o + rows * 2);
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aPlace', new THREE.BufferAttribute(place, 4));
  geo.setAttribute('aShape', new THREE.BufferAttribute(shape, 4));
  geo.setAttribute('aTile', tiles);
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  geo.instanceCount = 0;
  return geo;
}

/** Shared by the blades and the small plants among them: where a plant stands and how it moves. */
export const FIELD_VERT = /* glsl */ `
uniform sampler2D uGround; uniform sampler2D uInfo; uniform sampler2D uPress;
uniform vec3 uBounds; uniform vec3 uEye; uniform vec4 uField; uniform vec2 uHeroAt; uniform float uGrassTime; uniform float uBlow;
attribute vec4 aTile; attribute vec4 aPlace; attribute vec4 aShape;
varying vec4 vBlade; // colour, height along the blade
varying vec4 vLook;  // side, hue, tall, thickness of the grass round it
${GROUND_NOISE}
vec2 fieldSpot() {
  vec2 q = aPlace.xy - 0.5;
  q = aTile.z < 0.5 ? q : aTile.z < 1.5 ? vec2(-q.y, q.x) : aTile.z < 2.5 ? -q : vec2(q.y, -q.x);
  return aTile.xy + q * ${TILE.toFixed(1)};
}
vec2 fieldUv(vec2 w) { vec2 m = (w - uBounds.xy) / uBounds.z; return vec2(m.x, 1.0 - m.y); }
/** xy = push away from whoever stands here, z = how flat it lies. */
vec3 fieldPress(vec2 w) {
  float reach = 1.0 - smoothstep(15.0, 18.0, max(abs(w.x - uHeroAt.x), abs(w.y - uHeroAt.y)));
  vec4 p = textureLod(uPress, w / ${(PRESS_RES * PRESS_CELL).toFixed(4)}, 0.0);
  return vec3(p.xy * 2.0 - 1.0, p.z) * reach * step(0.03, max(p.z, 0.0));
}
vec2 fieldWind(vec2 w, float seed) {
  float gust = groundNoise(w * 0.09 - vec2(uGrassTime * 0.42, uGrassTime * 0.15));
  float ripple = groundNoise(w * 0.55 - vec2(uGrassTime * 1.5, uGrassTime * 0.6));
  float push = (0.06 + gust * gust * 0.62 + ripple * 0.16 * gust) * (1.0 + 0.75 * uBlow) + 0.12 * uBlow;
  return vec2(0.92, 0.38) * push + vec2(sin(uGrassTime * 2.6 + seed * 19.0 + w.x), cos(uGrassTime * 2.1 + seed * 31.0 + w.y)) * (0.035 + 0.06 * gust);
}
`;

const BLADE_BODY = /* glsl */ `
vec2 gw = fieldSpot();
vec2 guv = fieldUv(gw);
vec4 gg = textureLod(uGround, guv, 0.0);
vec4 gi = textureLod(uInfo, guv, 0.0);
float away = distance(vec3(gw.x, gg.a, gw.y), uEye);
float tall = gi.g;
// how many of the blades stand at this distance, and how much wider the rest must be
vec3 press = fieldPress(gw);
float share = uField.x * pow(min(1.0, uField.y / away), ${FALL.toFixed(2)}) * mix(uField.w, mix(0.72, 1.0, press.z), step(0.5, tall));
float live = smoothstep(0.0, 0.22 * share + 1e-4, share - aPlace.w);
live *= 1.0 - smoothstep(uField.z * 0.82, uField.z, away);
live *= step(0.08 + aShape.w * 0.8, gi.r) * smoothstep(0.7, 1.9, away);
float wild = groundNoise(gw * 0.11 + 3.0);
float lawn = mix(0.095, 0.145 + 0.13 * wild * wild, gi.b) * (0.6 + aShape.x * 0.9) * (0.72 + 0.56 * groundNoise(gw * 0.9)) * (1.0 + 0.9 * gi.a);
float reed = (0.44 + aShape.x * 0.44) * (0.82 + 0.36 * groundNoise(gw * 0.6 + 9.0));
float gh = mix(lawn, reed, tall);
float down = press.z * mix(0.4, 1.0, tall); // pressed blades keep most of their length but lie on the ground
gh *= live * (1.0 - down * mix(0.25, 0.42, tall));
vec2 lead = vec2(cos(aPlace.z), sin(aPlace.z));
vec2 bend = lead * aShape.y * mix(1.45, 0.8, tall) + fieldWind(gw, aShape.w) * mix(0.75, 1.0, tall) * (1.0 - 0.7 * down) + press.xy * 1.5;
float bb = dot(bend, bend);
bend /= sqrt(1.0 + bb * 0.35);
float swirl = groundNoise(gw * 0.35 + 21.0) * 12.6 + aPlace.z * 0.32;
bend = mix(bend, vec2(cos(swirl), sin(swirl)) * (0.75 + 0.35 * aShape.w), down * mix(0.55, 0.95, tall));
bb = dot(bend, bend);
float lay = 1.0 - down * mix(0.35, 0.72, tall) * (0.75 + 0.5 * aShape.x * aShape.w);
float tt = position.y;
// far blades turn their flat side to the camera: fewer of them cover the same ground
vec2 across = vec2(-lead.y, lead.x);
vec2 toEye = normalize(uEye.xz - gw + 1e-4);
vec2 facing = vec2(-toEye.y, toEye.x);
across = normalize(mix(across, facing * (dot(across, facing) < 0.0 ? -1.0 : 1.0), 0.25 + 0.6 * smoothstep(8.0, 22.0, away)));
float wide = (0.0046 + 0.0030 * aShape.w) * mix(1.0, 1.4, tall) * pow(max(share, 1e-3), -0.66) * (1.0 + 0.5 * gi.a);
wide = max(wide, away * uPixel * 0.62) * smoothstep(0.0, 0.04, gh);
if (uThin > 0.5) {
  // a blade seen from its edge would fall apart into dots: turn it just enough to stay a line
  float need = min(1.0, away * uPixel * 0.62 / max(wide, 1e-5)), shown = dot(across, facing);
  if (abs(shown) < need) across = facing * (shown < 0.0 ? -need : need) + toEye * (dot(across, toEye) < 0.0 ? -1.0 : 1.0) * sqrt(1.0 - need * need);
}
vec3 along = normalize(vec3(bend.x * 2.0 * tt, max(0.12, 1.0 - 0.72 * bb * tt) * lay, bend.y * 2.0 * tt) + vec3(0.0, 1e-3, 0.0));
vec3 flank = vec3(across.x, 0.0, across.y);
vec3 face = normalize(cross(flank, along));
vec3 look = normalize(uEye - vec3(gw.x, gg.a + gh * tt, gw.y));
if (dot(face, look) < 0.0) face = -face;
vec3 objectNormal = normalize(mix(face + flank * sign(position.x) * 0.5, vec3(0.0, 1.0, 0.0), 0.42 + 0.33 * smoothstep(6.0, 26.0, away)));
vBlade = vec4(gg.rgb, tt);
vLook = vec4(sign(position.x), aShape.z, tall * (1.0 - press.z * 0.7), gi.b);
`;

const BLADE_PLACE = /* glsl */ `
vec3 transformed = vec3(gw.x, gg.a - 0.012, gw.y)
  + vec3(bend.x * tt, (1.0 - 0.36 * bb * tt) * lay, bend.y * tt) * (gh * tt)
  + flank * position.x * wide;
`;

const FIELD_FRAG = /* glsl */ `
varying vec4 vBlade; varying vec4 vLook; varying vec3 vGlow; uniform float uWet;
`;

const BLADE_COLOUR = /* glsl */ `
{
  float t = vBlade.w, hue = vLook.y;
  vec3 g = max(vBlade.rgb, vec3(0.012));
  float lum = dot(g, vec3(0.25, 0.65, 0.10));
  g = mix(g, lum * vec3(0.98, 1.16, 0.30), 0.55);              // painted lawns are far too emerald
  g *= mix(vec3(0.72, 0.86, 0.72), vec3(1.30, 1.12, 0.74), hue); // blue-green to yellow-green
  float dry = smoothstep(0.86, 0.97, hue);
  g = mix(g, lum * vec3(2.3, 1.75, 0.80), dry * 0.75);            // last year's straw
  g = mix(g, g * vec3(1.55, 1.2, 0.72), smoothstep(0.72, 1.0, t) * (0.25 + 0.5 * hue)); // sun-bleached tips
  g = mix(g * vec3(0.80, 0.78, 0.62), g, smoothstep(0.0, 0.35, t));
  g *= 1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.35, abs(vLook.x)));   // crease along the middle
  diffuseColor.rgb = g * mix(0.90, 0.60, vLook.z) * (1.0 - 0.32 * uWet);
}
`;

const BLADE_NORMAL = /* glsl */ `
float faceDirection = 1.0; // the vertex shader already turned every blade to the camera
vec3 normal = normalize(vNormal);
vec3 nonPerturbedNormal = normal;
`;

const FIELD_LIGHT = /* glsl */ `
#include <lights_physical_pars_fragment>
#undef RE_Direct
/** Low sun shines through grass from behind. */
void RE_Direct_Grass(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  float into = saturate(-dot(geometryViewDir, directLight.direction));
  float behind = saturate(0.3 - 0.7 * dot(geometryNormal, directLight.direction));
  reflectedLight.directDiffuse += directLight.color * BRDF_Lambert(material.diffuseColor) * vec3(1.12, 1.10, 0.45) * vBlade.w * (into * into * 1.5 + behind * 0.8);
}
#define RE_Direct RE_Direct_Grass
`;

const FIELD_AO = /* glsl */ `
{
  // the foot of a blade sits in the shade of its neighbours, deeper in tall grass
  float up = vBlade.w;
  float open = mix(mix(0.30, 0.16, vLook.z), 1.0, smoothstep(0.0, mix(0.85, 1.05, vLook.z), up));
  open = mix(1.0, open, 0.35 + 0.65 * vLook.w);
  reflectedLight.indirectDiffuse += vGlow * BRDF_Lambert(diffuseColor.rgb);
  reflectedLight.indirectDiffuse *= open;
  reflectedLight.indirectSpecular *= open * open * 0.7;
  reflectedLight.directDiffuse *= mix(0.42, 1.0, open);
  reflectedLight.directSpecular *= open * open * 0.8;
}
`;

/** Applies the grass light to a standard material whose vertex code fills vBlade and vLook. */
export function dressFieldFragment(shader: THREE.WebGLProgramParametersWithUniforms, colour: string): void {
  shader.uniforms.uMossGlow = groundCover.mossGlow;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${MOSS_LIGHT}\nvarying vec3 vGlow;`)
    .replace('#include <project_vertex>', '#include <project_vertex>\nvGlow = mossLight((modelMatrix * vec4(transformed, 1.0)).xz);');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${FIELD_FRAG}`)
    .replace('#include <color_fragment>', `#include <color_fragment>\n${colour}`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.3, uWet);')
    .replace('#include <normal_fragment_begin>', BLADE_NORMAL)
    .replace('#include <normal_fragment_maps>', '')
    .replace('#include <lights_physical_pars_fragment>', FIELD_LIGHT)
    .replace('#include <aomap_fragment>', FIELD_AO)
    .replace('#include <dithering_fragment>', `#include <dithering_fragment>\ngl_FragColor.a = ${GRASS_ALPHA};`);
}

export type FieldUniforms = Record<string, THREE.IUniform>;

function bladeMaterial(uniforms: FieldUniforms): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${FIELD_VERT}\nuniform float uPixel; uniform float uThin;`)
      .replace('#include <beginnormal_vertex>', BLADE_BODY)
      .replace('#include <begin_vertex>', BLADE_PLACE);
    dressFieldFragment(shader, BLADE_COLOUR);
  };
  mat.customProgramCacheKey = () => 'pv-grass-blades-2';
  return mat;
}

// ---------------------------------------------------------------------------------------------
// The field
// ---------------------------------------------------------------------------------------------

export function createRealisticGrass(renderer: THREE.WebGLRenderer, scene: THREE.Scene): RealisticGrass {
  const maps = bakeMaps(renderer, scene);
  groundCover.map.value = maps.info.texture;
  groundCover.bounds.value.set(BOUNDS.minX, BOUNDS.minZ, BOUNDS.size);

  const pressData = new Uint8Array(PRESS_RES * PRESS_RES * 4).fill(128);
  for (let i = 2; i < pressData.length; i += 4) pressData[i] = 0;
  const pressMap = new THREE.DataTexture(pressData, PRESS_RES, PRESS_RES, THREE.RGBAFormat, THREE.UnsignedByteType);
  pressMap.magFilter = pressMap.minFilter = THREE.LinearFilter;
  pressMap.wrapS = pressMap.wrapT = THREE.RepeatWrapping;
  pressMap.needsUpdate = true;
  /** Per cell: push x, push z, flatness. */
  const press = new Float32Array(PRESS_RES * PRESS_RES * 3);

  const uniforms = {
    uGround: { value: maps.ground.texture },
    uInfo: { value: maps.info.texture },
    uPress: { value: pressMap },
    uBounds: { value: new THREE.Vector3(BOUNDS.minX, BOUNDS.minZ, BOUNDS.size) },
    uEye: { value: new THREE.Vector3() },
    /** share of blades, metres of full density, reach, whether the short lawn is drawn */
    uField: { value: new THREE.Vector4(1, 7, 36, 1) },
    uHeroAt: { value: new THREE.Vector2() },
    uGrassTime: windClock,
    uBlow: windForce,
    /** Size of one pixel at one metre. */
    uPixel: { value: 0.001 },
    /** 1 = the edges get no extra samples while the world is drawn (Medium, Low). */
    uThin: { value: 0 },
    /** Metres to which the small plants are drawn. */
    uPlants: { value: 20 },
    uWet: wetUniform,
  };

  const group = new THREE.Group();
  group.name = 'RealisticGrass';
  group.userData.dynamic = true;
  group.userData.noGrassBake = true;
  const laid = layBlades();
  const mat = bladeMaterial(uniforms);
  const rowsPerStep = [3, 2, 2, 1];
  const tileData = rowsPerStep.map(() => new THREE.InstancedBufferAttribute(new Float32Array(MAX_TILES * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute);
  const meshes = rowsPerStep.map((rows, k) => {
    const mesh = new THREE.Mesh(bladeGeometry(laid, rows, tileData[k]), mat);
    mesh.name = `GrassBlades${k}`;
    return mesh;
  });
  const plantMat = plantMaterial(uniforms);
  // seed heads near and far, flowers near and far
  const plants = (['heads', 'heads', 'flowers', 'flowers'] as const).map((what, k) => {
    const tiles = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PLANT_TILES * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    const mesh = new THREE.Mesh(buildMeadowPlants(tiles, what, k % 2 === 1), plantMat);
    mesh.name = `MeadowPlants${k}`;
    return { mesh, tiles, count: 0 };
  });
  const all = [...meshes, ...plants.map((p) => p.mesh)];
  for (const m of all) {
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.castShadow = false;
    m.matrixAutoUpdate = false;
    group.add(m);
  }
  const beds = createFlowerBeds(meadowState.flowers, uniforms, getGroundHeight);
  group.add(beds.group);
  // not listed under `materials`, so the water mirrors it
  const waterside = createWaterside(meadowState.reeds, meadowState.pads, uniforms);
  group.add(waterside.group);
  scene.add(group);
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__pvGrass = { maps, uniforms, group, BOUNDS, MASK_RES };

  let preset = PRESETS[getQualityLevel()];
  let shown = true;
  const apply = (level: QualityLevel): void => {
    preset = PRESETS[level];
    uniforms.uField.value.set(preset.share, preset.near, preset.reach, preset.lawn);
    groundCover.reach.value.set(preset.lawn ? preset.reach : 0, preset.reach);
    uniforms.uPlants.value = preset.plants;
    // a tile that starts at distance d never shows more blades than this
    meshes.forEach((m, k) => {
      const from = k === 0 ? 0 : STEPS[k - 1];
      const share = preset.share * Math.min(1, Math.pow(preset.near / Math.max(from, 0.01), FALL));
      const n = Math.min(BLADES, Math.ceil(BLADES * share));
      m.geometry.setDrawRange(0, n * (rowsPerStep[k] * 2 - 1) * 3);
    });
  };
  apply(getQualityLevel());
  const off = onQualityChange((_, level) => apply(level));

  const frustum = new THREE.Frustum();
  const viewProj = new THREE.Matrix4();
  const ball = new THREE.Sphere();
  let lastTime = 0;

  /** Lets pressed grass rise, then presses it under everyone who stands in it. */
  const updatePress = (dt: number, heroX: number, heroZ: number): void => {
    const rise = Math.exp(-dt * 0.42);
    for (let i = 0; i < press.length; i++) press[i] *= rise;
    const push = (x: number, z: number, radius: number, flat: number, core: number, shove: number): void => {
      const quick = Math.min(1, dt * 11);
      const r = Math.ceil(radius / PRESS_CELL);
      const ci = Math.floor(x / PRESS_CELL), cj = Math.floor(z / PRESS_CELL);
      for (let j = cj - r; j <= cj + r; j++) {
        for (let i = ci - r; i <= ci + r; i++) {
          const dx = (i + 0.5) * PRESS_CELL - x, dz = (j + 0.5) * PRESS_CELL - z;
          const d = Math.hypot(dx, dz);
          if (d > radius) continue;
          const k = 1 - THREE.MathUtils.smoothstep(d, core, radius);
          const at = (((j % PRESS_RES) + PRESS_RES) % PRESS_RES) * PRESS_RES * 3 + (((i % PRESS_RES) + PRESS_RES) % PRESS_RES) * 3;
          const want = k * flat;
          if (want > press[at + 2]) press[at + 2] += (want - press[at + 2]) * quick;
          if (shove > 0 && d > 0.02) {
            press[at] += ((dx / d) * k * shove - press[at]) * quick * k;
            press[at + 1] += ((dz / d) * k * shove - press[at + 1]) * quick * k;
          }
        }
      }
    };
    if (meadowState.fight > 0.02) push(meadowState.x, meadowState.z, 6.6, meadowState.fight, 3.7, 0);
    push(heroX, heroZ, 0.85, 0.62, 0.2, 0.9);
    for (const p of meadowState.roamers) {
      if (Math.abs(p.x - heroX) < 18 && Math.abs(p.z - heroZ) < 18) push(p.x, p.z, 1.2, 0.85, 0.45, 0.8);
    }
    for (let i = 0, o = 0; i < press.length; i += 3, o += 4) {
      pressData[o] = 128 + press[i] * 127;
      pressData[o + 1] = 128 + press[i + 1] * 127;
      pressData[o + 2] = press[i + 2] * 255;
    }
    pressMap.needsUpdate = true;
  };

  const counts = [0, 0, 0, 0];
  const sow = (p: (typeof plants)[number], x: number, z: number, turn: number): void => {
    if (p.count < MAX_PLANT_TILES) p.tiles.setXYZW(p.count++, x, z, turn, 0);
  };
  const pickTiles = (camera: THREE.PerspectiveCamera): void => {
    const eye = uniforms.uEye.value;
    viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProj);
    counts.fill(0);
    for (const p of plants) p.count = 0;
    const r = Math.ceil(preset.reach / TILE);
    const ci = Math.floor((eye.x - BOUNDS.minX) / TILE), cj = Math.floor((eye.z - BOUNDS.minZ) / TILE);
    for (let j = Math.max(0, cj - r); j <= Math.min(TILES - 1, cj + r); j++) {
      for (let i = Math.max(0, ci - r); i <= Math.min(TILES - 1, ci + r); i++) {
        const s = ((TILES - 1 - j) * TILES + i) * 4; // the maps are stored bottom row first
        if (maps.tiles[s] < 0.5 || (!preset.lawn && maps.tiles[s + 3] < 0.1)) continue;
        const x = BOUNDS.minX + (i + 0.5) * TILE, z = BOUNDS.minZ + (j + 0.5) * TILE;
        const low = maps.tiles[s + 1], high = maps.tiles[s + 2] + (maps.tiles[s + 3] > 0.1 ? 1.1 : 0.35);
        const dx = Math.max(0, Math.abs(eye.x - x) - TILE / 2), dz = Math.max(0, Math.abs(eye.z - z) - TILE / 2);
        const d = Math.hypot(dx, dz, Math.max(0, eye.y - high));
        if (d > preset.reach) continue;
        ball.center.set(x, (low + high) / 2, z);
        ball.radius = 1.75 + (high - low) / 2;
        if (!frustum.intersectsSphere(ball)) continue;
        const k = d < STEPS[0] ? 0 : d < STEPS[1] ? 1 : d < STEPS[2] ? 2 : 3;
        const turn = Math.abs((i * 7 + j * 13 + ((i * j) % 5)) % 4);
        if (counts[k] < MAX_TILES) tileData[k].setXYZW(counts[k]++, x, z, turn, ((i * 131 + j * 71) % 97) / 97);
        if (d < preset.plants) {
          const far = d < PLANTS_FINE ? 0 : 1, patch = maps.tiles[s + 3];
          if (patch > 0.5) sow(plants[far], x, z, turn);
          if (maps.tiles[s] < 1.5) sow(plants[2 + far], x, z, turn);
        }
      }
    }
    meshes.forEach((m, k) => {
      (m.geometry as THREE.InstancedBufferGeometry).instanceCount = counts[k];
      m.visible = counts[k] > 0;
      tileData[k].clearUpdateRanges();
      tileData[k].addUpdateRange(0, counts[k] * 4);
      tileData[k].needsUpdate = true;
    });
    for (const p of plants) {
      (p.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = p.count;
      p.mesh.visible = p.count > 0;
      p.tiles.clearUpdateRanges();
      p.tiles.addUpdateRange(0, p.count * 4);
      p.tiles.needsUpdate = true;
    }
  };

  return {
    group,
    materials: [mat, plantMat, ...beds.materials],
    update(camera, heroX, heroZ, elapsed) {
      const dt = Math.min(0.1, Math.max(0, elapsed - lastTime));
      lastTime = elapsed;
      if (!shown) return;
      camera.updateMatrixWorld();
      camera.getWorldPosition(uniforms.uEye.value);
      uniforms.uHeroAt.value.set(heroX, heroZ);
      // blades never get thinner than what one drawn pixel can hold; without extra samples at the edges they need a little more
      uniforms.uThin.value = getQualitySettings().msaa ? 0 : 1;
      uniforms.uPixel.value = ((1 + 0.25 * uniforms.uThin.value) * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / Math.max(1, renderer.domElement.height * getDrawScale());
      groundCover.eye.value.copy(uniforms.uEye.value);
      updatePress(dt, heroX, heroZ);
      pickTiles(camera);
      beds.update(uniforms.uEye.value, frustum);
      waterside.update(uniforms.uEye.value, frustum);
    },
    setVisible(on) {
      shown = on;
      group.visible = on;
    },
    dispose() {
      off();
      scene.remove(group);
      for (const m of all) m.geometry.dispose();
      mat.dispose();
      plantMat.dispose();
      beds.dispose();
      waterside.dispose();
      pressMap.dispose();
      maps.ground.dispose();
      maps.info.dispose();
    },
  };
}


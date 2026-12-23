import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getSurfaceTextures, wetUniform } from '../rendering/pbrSurfaces';
import { GROUND_NOISE, groundCover } from '../rendering/groundCover';

/**
 * Realistic picture (computers only): stones and earth banks. A stone starts as a ball, has pieces
 * split off along flat faces the way real rock breaks, and is worn smooth again; its surface comes
 * from the rock photo, with moss where rain stays and a soiled foot.
 */

export interface StoneSpot {
  x: number; y: number; z: number;
  /** Half sizes in metres. */
  sx: number; sy: number; sz: number;
  turn: number;
  /** 0 = bare .. 1 = a thick cap of moss. */
  moss: number;
  /** Moss that glows at night, as in the Sunlit Forest. */
  glow?: number;
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Smooth random bumps in space, -1 .. 1. */
function bumps(rnd: () => number): (p: THREE.Vector3, scale: number) => number {
  const waves = Array.from({ length: 7 }, () => ({ d: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), f: 0.8 + rnd() * 1.6, o: rnd() * 6.283 }));
  return (p, scale) => waves.reduce((s, w) => s + Math.sin(p.dot(w.d) * scale * w.f + w.o), 0) / waves.length;
}

export function stoneGeometry(seed: number, detail: number, cuts: number): THREE.BufferGeometry {
  const rnd = seeded(seed * 9973 + 5);
  const ball = new THREE.IcosahedronGeometry(1, detail);
  ball.deleteAttribute('uv');
  ball.deleteAttribute('normal');
  const geo = mergeVertices(ball, 1e-4);
  ball.dispose();
  const faces = Array.from({ length: cuts }, () => {
    const n = new THREE.Vector3(rnd() * 2 - 1, rnd() * 1.7 - 0.7, rnd() * 2 - 1).normalize();
    return { n, d: 0.62 + rnd() * 0.3 };
  });
  const rough = bumps(rnd);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    p.multiplyScalar(1 + rough(p, 2.2) * 0.09);
    for (const f of faces) {
      const over = p.dot(f.n) - f.d;
      if (over > 0) p.addScaledVector(f.n, -over * 0.93);
    }
    p.multiplyScalar(1 + rough(p, 7) * 0.022 + rough(p, 17) * 0.009);
    pos.setXYZ(i, p.x * 1.18, p.y * 1.18, p.z * 1.18);
  }
  geo.computeVertexNormals();
  return geo;
}

function stoneMaterial(snow: boolean): THREE.MeshStandardMaterial {
  const tex = getSurfaceTextures();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uStoneTone: tex.kitTone, uStoneNrm: tex.kitNormal, uStoneTurf: tex.colour, uWet: wetUniform, uMossGlow: groundCover.mossGlow });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aStone; // moss, glow, seed, height of the foot
        varying vec3 vStoneAt; varying vec3 vStoneOwn; varying vec3 vStoneUp; varying vec4 vStone; varying float vStoneTall;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vStoneAt = (instanceMatrix * vec4(transformed, 1.0)).xyz;
        vStoneOwn = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) * transformed + aStone.z * 37.0;
        vStoneUp = normalize(mat3(instanceMatrix) * (objectNormal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))));
        vStoneTall = length(instanceMatrix[1].xyz);
        vStone = aStone;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform highp sampler2DArray uStoneTone; uniform highp sampler2DArray uStoneNrm; uniform highp sampler2DArray uStoneTurf;
        uniform float uWet; uniform float uMossGlow;
        varying vec3 vStoneAt; varying vec3 vStoneOwn; varying vec3 vStoneUp; varying vec4 vStone; varying float vStoneTall;
        float stoneMoss; vec3 stoneN; vec3 stoneTone;
        ${GROUND_NOISE}`)
      .replace('#include <map_fragment>', `
        {
          vec3 up = normalize(vStoneUp), w = pow(abs(up), vec3(4.0)); w /= w.x + w.y + w.z;
          vec3 q = vStoneOwn / 0.85;
          stoneTone = texture(uStoneTone, vec3(q.zy, 5.0)).rgb * w.x + texture(uStoneTone, vec3(q.xz, 5.0)).rgb * w.y + texture(uStoneTone, vec3(q.xy, 5.0)).rgb * w.z;
          vec2 a = texture(uStoneNrm, vec3(q.zy, 5.0)).rg * 2.0 - 1.0, b = texture(uStoneNrm, vec3(q.xz, 5.0)).rg * 2.0 - 1.0, c = texture(uStoneNrm, vec3(q.xy, 5.0)).rg * 2.0 - 1.0;
          stoneN = up + (vec3(0.0, a.y, a.x) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.x, c.y, 0.0) * w.z) * 0.9;
          float tint = vStone.z;
          vec3 rock = mix(vec3(0.36, 0.315, 0.25), vec3(0.37, 0.36, 0.335), tint) * mix(0.8, 1.15, fract(tint * 7.7));
          rock = mix(vec3(0.60, 0.49, 0.36) * mix(0.62, 1.12, fract(tint * 5.3)), rock, smoothstep(0.05, 0.14, vStoneTall)); // pebbles are the gravel of the path
          rock *= pow(stoneTone.r * 2.0, 1.25) * mix(0.55, 1.0, stoneTone.b);
          // pale rings of lichen
          float li = groundNoise(vStoneOwn.xz * 9.0 + vStoneOwn.y * 7.0), sp = groundNoise(vStoneOwn.xy * 31.0 + 7.0);
          rock = mix(rock, vec3(0.42, 0.43, 0.34), smoothstep(0.66, 0.74, li) * (0.35 + 0.4 * sp) * smoothstep(-0.1, 0.5, up.y));
          // moss holds where rain stays: on top, in hollows, never evenly
          float n = groundNoise(vStoneOwn.xz * 5.0) * 0.38 + groundNoise(vStoneOwn.zy * 13.0 + 3.0) * 0.26 + groundNoise(vStoneOwn.xz * 47.0) * 0.2 + (1.0 - stoneTone.r) * 0.32;
          stoneMoss = smoothstep(0.36, 0.66, up.y * 0.62 + (n - 0.5) * 0.85 + (vStone.x - 0.62) * 0.85);
          vec3 turf = texture(uStoneTurf, vec3(vStoneAt.xz * 1.7, 1.0)).rgb;
          vec3 moss = mix(vec3(0.055, 0.085, 0.018), vec3(0.15, 0.19, 0.045), sp * 0.6 + dot(turf, vec3(0.8)));
          #ifdef STONE_SNOW
            // cold bare rock, with snow in place of the moss
            rock = dot(rock, vec3(0.3, 0.6, 0.1)) * vec3(0.82, 0.92, 1.06);
            stoneMoss = smoothstep(0.42, 0.56, up.y * 0.66 + (n - 0.5) * 0.55 + (vStone.x - 0.62) * 0.85);
            moss = vec3(0.500, 0.552, 0.628) * (0.95 + 0.08 * sp);
          #endif
          rock = mix(rock, moss, stoneMoss);
          stoneN = normalize(mix(stoneN, up + (vec3(sp, 0.5, li) - 0.5) * 0.7, stoneMoss));
          // splashed soil and shade round the foot
          float foot = smoothstep(-0.25, 0.75, (vStoneAt.y - vStone.w) / max(vStoneTall, 0.01));
          #ifndef STONE_SNOW
          rock *= mix(vec3(0.42, 0.37, 0.29), vec3(1.0), foot);
          #endif
          diffuseColor.rgb = rock * (1.0 - 0.4 * uWet);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(0.62 + 0.35 * stoneTone.g, 0.97, stoneMoss), 0.3, uWet * 0.75);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(stoneN, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float cell = 0.55 + 0.45 * groundNoise(vStoneOwn.xz * 26.0 + vStoneOwn.y * 19.0);
          float drift = groundNoise(vStoneOwn.xz * 2.6 + 11.0);
          totalEmissiveRadiance += vec3(0.03, 0.72, 0.25) * stoneMoss * stoneMoss * vStone.y * cell * cell * smoothstep(0.1, 0.9, drift) * uMossGlow;
        }`);
  };
  if (snow) mat.defines = { ...mat.defines, STONE_SNOW: '' };
  mat.customProgramCacheKey = () => `pv-stone-1${snow ? '-snow' : ''}`;
  return mat;
}

export interface Stones {
  group: THREE.Group;
  /** Hides loose pebbles too far away to be seen. */
  update(eye: THREE.Vector3): void;
}

const CELL = 24;
const PEBBLES_REACH = 38;

/** Builds every stone of the list: instanced by shape and by map cell, so that only what is in view is drawn. */
export function createStones(spots: StoneSpot[], snow = false): Stones {
  const group = new THREE.Group();
  group.name = 'RealisticStones';
  const mat = stoneMaterial(snow);
  const roll = (s: StoneSpot, k = 1): number => {
    const v = Math.sin(s.x * 12.9898 + s.z * 78.233 + k * 37.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const cells = new Map<string, { shape: number; pebble: boolean; of: StoneSpot[] }>();
  for (const s of spots) {
    const pebble = Math.max(s.sx, s.sz) < 0.13;
    const cx = Math.floor(s.x / CELL), cz = Math.floor(s.z / CELL);
    // two of the shapes in each cell are enough: every stone is turned and stretched its own way
    const shape = pebble ? 21 + (Math.abs(cx + cz) % 3) : 1 + ((Math.abs(cx * 3 + cz) + Math.floor(roll(s) * 2)) % 4);
    const key = `${cx},${cz},${shape}`;
    const cell = cells.get(key) ?? { shape, pebble, of: [] };
    cell.of.push(s);
    cells.set(key, cell);
  }
  const shapes = new Map<number, THREE.BufferGeometry>();
  const pebbles: THREE.InstancedMesh[] = [];
  const at = new THREE.Object3D();
  for (const { shape, pebble, of } of cells.values()) {
    const base = shapes.get(shape) ?? (pebble ? stoneGeometry(shape, 1, 6) : stoneGeometry(shape, 6, 15));
    shapes.set(shape, base);
    const geo = new THREE.BufferGeometry();
    geo.setIndex(base.index);
    for (const name of ['position', 'normal']) geo.setAttribute(name, base.getAttribute(name));
    const data = new Float32Array(of.length * 4);
    const mesh = new THREE.InstancedMesh(geo, mat, of.length);
    of.forEach((s, i) => {
      const r = roll(s, 2);
      at.position.set(s.x, s.y, s.z);
      at.rotation.set((r - 0.5) * 0.35, s.turn, (((r * 13) % 1) - 0.5) * 0.35);
      at.scale.set(s.sx, s.sy, s.sz);
      at.updateMatrix();
      mesh.setMatrixAt(i, at.matrix);
      data.set([s.moss, s.glow ?? 0, r, s.y - s.sy * 0.25], i * 4);
    });
    geo.setAttribute('aStone', new THREE.InstancedBufferAttribute(data, 4));
    mesh.castShadow = !pebble;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    if (pebble) pebbles.push(mesh);
    group.add(mesh);
  }
  return {
    group,
    update(eye) {
      for (const m of pebbles) {
        const b = m.boundingSphere;
        m.visible = !b || Math.hypot(eye.x - b.center.x, eye.z - b.center.z) - b.radius < PEBBLES_REACH;
      }
    },
  };
}

/**
 * An earth bank to jump off: turf over the top and down the gentle side, bare soil on the steep one.
 * Runs along x, `width` metres long, with the drop towards +z.
 */
export function earthBank(width: number, seed: number): { turf: THREE.BufferGeometry; soil: THREE.BufferGeometry } {
  const rough = bumps(seeded(seed * 577 + 3));
  // [z, y] from the back foot over the top to the front foot; soil begins at the lip
  const profile: [number, number][] = [[-1.0, -0.03], [-0.78, 0.1], [-0.56, 0.27], [-0.34, 0.44], [-0.1, 0.55], [0.12, 0.6], [0.3, 0.6], [0.42, 0.55], [0.47, 0.42], [0.46, 0.28], [0.52, 0.13], [0.66, -0.03]];
  const lip = 7;
  const cols = Math.ceil(width / 0.14);
  const p = new THREE.Vector3();
  const point = (c: number, r: number): THREE.Vector3 => {
    const t = c / cols, x = (t - 0.5) * (width + 0.5);
    const ends = THREE.MathUtils.smoothstep(Math.min(t, 1 - t) * width, 0, 0.75);
    const [z, y] = profile[r];
    p.set(x, y * 1.7, z * 1.7);
    const swing = rough(p.clone().setY(0).setZ(0), 1.3) * 0.12; // the whole edge wanders a little
    const grain = r > lip - 1 ? rough(p, 6.5) * 0.055 : rough(p, 3) * 0.03;
    return new THREE.Vector3(x, y * (0.18 + 0.82 * ends) * (1 + rough(p.clone().setY(2).setZ(0), 0.9) * 0.14), z + swing + (r > lip - 1 ? grain : 0)).add(new THREE.Vector3(0, r > 0 && r < profile.length - 1 ? grain * 0.5 : 0, 0));
  };
  const strip = (from: number, to: number): THREE.BufferGeometry => {
    const pos: number[] = [], uv: number[] = [], index: number[] = [];
    const rows = to - from;
    for (let c = 0; c <= cols; c++) {
      for (let r = from; r <= to; r++) {
        const v = point(c, r);
        pos.push(v.x, v.y, v.z);
        uv.push(c / cols, (r - from) / rows);
      }
    }
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const a = c * (rows + 1) + r, b = a + rows + 1;
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return geo;
  };
  return { turf: strip(0, lip), soil: strip(lip, profile.length - 1) };
}

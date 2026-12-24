import * as THREE from 'three';
import type { NightLamp } from '../../rendering/nightLight';
import { getSurfaceTextures } from '../../rendering/pbrSurfaces';
import { fbm, ISLE_LAMP_POSTS, seeded, smooth } from './land';
import { ISLE_NOISE, isleLight, SNOW_COLOUR, SNOW_HEX } from './snow';

/**
 * What people built on Frostveil Isle (computers only): log cabins under heavy snow, the landing stage,
 * Captain Merrow's ship and the lanterns. One builder gathers the parts; the photo each part wears,
 * its scale and how much snow lies on it travel with the vertices, so a whole house is a single draw.
 */

/** Photo layers of the surface array (pbrSurfaces.ts). */
export const WOOD = 6, BARK = 5, STONE = 4, PLAIN = -1;

export interface Look { layer: number; metres?: number; colour?: number; snow?: number; rough?: number }

export class Builder {
  private pos: number[] = [];
  private nrm: number[] = [];
  private uv: number[] = [];
  private mat: number[] = [];
  private col: number[] = [];
  private readonly at = new THREE.Matrix4();
  private readonly turn = new THREE.Matrix3();
  private look: Required<Look> = { layer: WOOD, metres: 2.2, colour: 0xffffff, snow: 0, rough: 0.85 };
  private readonly c = new THREE.Color();

  /** Everything added next is placed by this. */
  place(m: THREE.Matrix4): this {
    this.at.copy(m);
    this.turn.getNormalMatrix(m);
    return this;
  }
  wear(l: Look): this {
    this.look = { metres: 2.2, colour: 0xffffff, snow: 0, rough: 0.85, ...l };
    this.c.setHex(this.look.colour);
    return this;
  }
  vertex(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, shade = 1): void {
    const q = p.clone().applyMatrix4(this.at);
    const m = n.clone().applyMatrix3(this.turn).normalize();
    this.pos.push(q.x, q.y, q.z);
    if (!(m.lengthSq() > 0.5)) m.set(0, 1, 0); // a corner squeezed to a point has no direction of its own
    this.nrm.push(m.x, m.y, m.z);
    this.uv.push(u, v);
    this.mat.push(this.look.layer, this.look.metres, this.look.snow, this.look.rough);
    this.col.push(this.c.r * shade, this.c.g * shade, this.c.b * shade);
  }
  /** A face a-b-c-d (counter-clockwise from outside); u runs along a-b. */
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, shift = 0, shade = 1): void {
    const ab = b.clone().sub(a), ad = d.clone().sub(a);
    const n = ab.clone().cross(ad).normalize();
    const w = ab.length(), h = ad.length();
    // the plank photo holds fourteen rows of boards: each narrow board wears one row of its own
    const one = this.look.layer === WOOD && h < 0.4;
    const row = Math.floor(Math.abs(shift * 7.3 + a.x * 3.1 + a.z * 5.7)) % 14;
    const across = (v: number): number => (one ? ((row + 0.09 + 0.82 * (v / h)) * this.look.metres) / 14 : v + shift * 0.37);
    const put = (p: THREE.Vector3, u: number, v: number): void => this.vertex(p, n, u + shift, across(v), shade);
    put(a, 0, 0); put(b, w, 0); put(c, w, h);
    put(a, 0, 0); put(c, w, h); put(d, 0, h);
  }
  /** A box; the photo's grain runs along its longest side. */
  box(cx: number, cy: number, cz: number, w: number, h: number, d: number, shift = 0): this {
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
    const faces: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
      [v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1)],
      [v(x1, y0, z0), v(x0, y0, z0), v(x0, y1, z0), v(x1, y1, z0)],
      [v(x1, y0, z1), v(x1, y0, z0), v(x1, y1, z0), v(x1, y1, z1)],
      [v(x0, y0, z0), v(x0, y0, z1), v(x0, y1, z1), v(x0, y1, z0)],
      [v(x0, y1, z1), v(x1, y1, z1), v(x1, y1, z0), v(x0, y1, z0)],
      [v(x0, y0, z0), v(x1, y0, z0), v(x1, y0, z1), v(x0, y0, z1)],
    ];
    for (const [a, b, c, e] of faces) {
      // turn the face so that a-b is its long side
      if (a.distanceTo(b) >= b.distanceTo(c)) this.quad(a, b, c, e, shift);
      else this.quad(b, c, e, a, shift);
    }
    return this;
  }
  /** A round beam from a to b. */
  beam(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1 = r0, sides = 10, ends = 0xb5906a): this {
    const dir = b.clone().sub(a);
    const len = dir.length();
    dir.normalize();
    const side = new THREE.Vector3(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0).cross(dir).normalize();
    const up = dir.clone().cross(side);
    const shift = a.x * 1.7 + a.y * 3.1 + a.z * 2.3;
    const on = (k: number, t: number): [THREE.Vector3, THREE.Vector3] => {
      const an = (k / sides) * Math.PI * 2;
      const n = side.clone().multiplyScalar(Math.cos(an)).addScaledVector(up, Math.sin(an));
      return [a.clone().addScaledVector(dir, len * t).addScaledVector(n, r0 + (r1 - r0) * t), n];
    };
    for (let k = 0; k < sides; k++) {
      const [p0, n0] = on(k, 0), [p1, n1] = on(k + 1, 0), [q0] = on(k, 1), [q1] = on(k + 1, 1);
      const v0 = (k / sides) * Math.PI * 2 * r0, v1 = ((k + 1) / sides) * Math.PI * 2 * r0;
      this.vertex(p0, n0, shift, v0); this.vertex(p1, n1, shift, v1); this.vertex(q1, n1, shift + len, v1);
      this.vertex(p0, n0, shift, v0); this.vertex(q1, n1, shift + len, v1); this.vertex(q0, n0, shift + len, v0);
    }
    if (ends) {
      const was = this.look, tone = this.c.clone();
      this.wear({ layer: PLAIN, colour: ends, snow: 0, rough: 0.9 });
      for (const [t, s] of [[0, -1], [1, 1]] as const) {
        const mid = a.clone().addScaledVector(dir, len * t);
        const n = dir.clone().multiplyScalar(s);
        for (let k = 0; k < sides; k++) {
          const [p] = on(k, t), [q] = on(k + 1, t);
          this.vertex(mid, n, 0, 0, 0.75);
          if (s > 0) { this.vertex(p, n, 0, 0); this.vertex(q, n, 0, 0); } else { this.vertex(q, n, 0, 0); this.vertex(p, n, 0, 0); }
        }
      }
      this.look = was;
      this.c.copy(tone);
    }
    return this;
  }
  /** A rope hanging between two points. */
  rope(a: THREE.Vector3, b: THREE.Vector3, sag: number, r = 0.022): this {
    const n = 8;
    let from = a;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const to = a.clone().lerp(b, t);
      to.y -= sag * 4 * t * (1 - t);
      this.beam(from, to, r, r, 5, 0);
      from = to;
    }
    return this;
  }
  /** A closed skin over a grid of points, smooth. */
  /** `inside`: the side to be seen is the hollow one. */
  skin(rows: THREE.Vector3[][], metresU = 1, closedV = false, inside = false): this {
    const R = rows.length, C = rows[0].length;
    const n: THREE.Vector3[][] = rows.map((row) => row.map(() => new THREE.Vector3()));
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    const quads: [number, number, number, number][] = [];
    for (let i = 0; i < R - 1; i++) {
      for (let j = 0; j < (closedV ? C : C - 1); j++) {
        const k = (j + 1) % C;
        quads.push([i, j, i + 1, k]);
        e1.subVectors(rows[i + 1][k], rows[i][j]);
        e2.subVectors(rows[i][k], rows[i + 1][j]);
        const f = e1.clone().cross(e2);
        for (const [a, b] of [[i, j], [i + 1, j], [i, k], [i + 1, k]]) n[a][b].add(f);
      }
    }
    // whichever way the points run, the normals point away from the middle (or towards it)
    const mid = new THREE.Vector3();
    for (const row of rows) for (const p of row) mid.addScaledVector(p, 1 / (R * C));
    let away = 0;
    rows.forEach((row, i) => row.forEach((p, j) => { away += e1.subVectors(p, mid).dot(n[i][j]); }));
    const turn = away < 0 !== inside ? -1 : 1;
    for (const row of n) for (const v of row) v.normalize().multiplyScalar(turn);
    const put = (i: number, j: number): void => this.vertex(rows[i][j], n[i][j], i * metresU, j * metresU);
    for (const [i, j, p, k] of quads) {
      put(i, j); put(p, k); put(p, j);
      put(i, j); put(i, k); put(p, k);
    }
    return this;
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nrm), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(this.mat), 4));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
    g.computeBoundingSphere();
    return g;
  }
}

/** Wears the photo each vertex asks for, with rime in the grain and snow on whatever faces up. */
export function timberMaterial(): THREE.MeshStandardMaterial {
  const photos = getSurfaceTextures();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uPhoto: photos.colour, uPhotoDat: photos.detail });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aMat; varying vec4 vMat; varying vec2 vMetres; varying vec3 vWoodAt; varying vec3 vWoodN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat; vMetres = uv; vWoodAt = (modelMatrix * vec4(transformed, 1.0)).xyz; vWoodN = mat3(modelMatrix) * normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vMat; varying vec2 vMetres; varying vec3 vWoodAt; varying vec3 vWoodN;
        uniform highp sampler2DArray uPhoto; uniform highp sampler2DArray uPhotoDat;
        vec3 woodDat = vec3(0.5, 0.5, 0.8); float woodSnow = 0.0;
        ${ISLE_NOISE}`)
      .replace('#include <color_fragment>', `
        {
          vec3 up = normalize(vWoodN);
          vec3 c = vec3(1.0);
          if (vMat.x > -0.5) {
            // bark runs up its photo, planks run across theirs
            vec3 at = vec3((vMat.x > 5.5 ? vMetres.xy : vMetres.yx) / vMat.y, vMat.x);
            c = texture(uPhoto, at).rgb;
            c *= vMat.x > 5.5 ? vec3(2.3, 2.15, 2.05) : vMat.x > 4.5 ? vec3(1.45, 1.05, 1.15) : vec3(1.0);
            woodDat = texture(uPhotoDat, at).rgb;
            // two winters of weather: greyer, darker in the grain
            float lum = dot(c, vec3(0.3, 0.6, 0.1));
            c = mix(c, vec3(lum) * vec3(1.04, 1.0, 0.95), 0.35);
          }
          diffuseColor.rgb = c * vColor;
          float n = isFbm(vWoodAt.xz * 1.3 + vWoodAt.y) * 0.62 + isFbm(vWoodAt.xz * 7.0 + vWoodAt.y * 7.0) * 0.38 + (isNoise(vWoodAt.xz * 52.0) - 0.5) * 0.10;
          // on the landing stage boots keep a lane clear
          float lie = vMat.z > 1.0 ? vMat.z - 1.0 + smoothstep(1.7, 3.3, abs(vWoodAt.x - 2.0)) * 0.62 : vMat.z;
          woodSnow = vMat.z <= 0.0 ? 0.0 : smoothstep(0.47, 0.56, up.y * 0.58 + (n - 0.5) * 0.62 + (lie - 0.5) * 0.62);
          float crumbs = isNoise(vWoodAt.xz * 38.0 + vWoodAt.y * 31.0);
          float rime = vMat.z <= 0.0 ? 0.0 : smoothstep(-0.2, 0.7, up.y) * smoothstep(0.35, 0.9, crumbs) * 0.20;
          diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOW_COLOUR}, max(woodSnow, rime));
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vMat.w * (0.7 + 0.4 * woodDat.b), 0.88, woodSnow);')
      // both faces of thin boards are lit by the way they were built to face
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal + vec3(0.0, 1e-4, 0.0));\nvec3 nonPerturbedNormal = normal;')
      .replace('#include <normal_fragment_maps>', `
        {
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
          vec2 ux = dFdx(vMetres), uy = dFdy(vMetres);
          float det = ux.x * uy.y - ux.y * uy.x;
          vec3 T = (px * uy.y - py * ux.y) * sign(det), B = (py * ux.x - px * uy.x) * sign(det);
          T /= max(length(T), 1e-6); B /= max(length(B), 1e-6);
          vec2 d = (woodDat.xy * 2.0 - 1.0) * 1.15 * (1.0 - woodSnow);
          normal = normalize(normal + (vMat.x > 5.5 ? T * d.x + B * d.y : T * d.y + B * d.x));
        }`);
  };
  mat.customProgramCacheKey = () => 'pv-isle-timber-3';
  return mat;
}

/** Warm light behind frosted glass; brighter as it gets dark. */
export function paneMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0x1b1510, roughness: 0.25, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uIsleGlow = isleLight.glow;
    shader.uniforms.uIsleTime = isleLight.time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPane; varying vec2 vPaneUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPane = (modelMatrix * vec4(transformed, 1.0)).xyz; vPaneUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPane; varying vec2 vPaneUv; uniform float uIsleGlow; uniform float uIsleTime;\n${ISLE_NOISE}`)
      .replace('#include <emissivemap_fragment>', `
        {
          vec2 e = min(vPaneUv, 1.0 - vPaneUv);
          float frost = smoothstep(0.34, 0.02, min(e.x, e.y) + (isFbm(vPane.xy * 9.0 + vPane.z * 5.0) - 0.5) * 0.34);
          float flicker = 0.92 + 0.08 * sin(uIsleTime * 3.1 + vPane.x * 2.0) * sin(uIsleTime * 1.7);
          vec3 fire = mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.66, 0.32), 1.0 - vPaneUv.y);
          totalEmissiveRadiance += fire * flicker * (0.30 + 1.9 * uIsleGlow) * mix(1.0, 0.45, frost);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.70, 0.78), frost * 0.75);
        }`);
  };
  mat.customProgramCacheKey = () => 'pv-isle-pane-1';
  return mat;
}

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export interface Village { group: THREE.Group; update(elapsed: number): void; lanterns: THREE.Vector3[]; windows: NightLamp[]; dispose(): void }

/** Where lanterns hang; the world's lamp lights use the same places. */
export const ISLE_LANTERNS: readonly [number, number, number][] = [
  [-9.35, 2.18, 377.25], [12.65, 2.18, 377.25], // by the cabin doors
  [-1.75, 2.3, 363.4], [5.75, 2.3, 353.4], // on the landing stage
];

/** The fire in the hearth shines out through every window: `size` = square metres of glass. */
const shiningWindow = (x: number, y: number, z: number, facing: [number, number], size: number): NightLamp => ({ x, y, z, light: [23 * size, 10.2 * size, 2.9 * size], reach: 9, facing, flicker: 0.35 });

/** A log cabin 6 m wide with its door to the south (+z). */
function cabin(b: Builder, panes: Builder, ice: { x: number; y: number; z: number; r: number; l: number }[], x: number, z: number, sign: number, medic: boolean, seed: number): void {
  const rnd = seeded(seed);
  const at = (px: number, py: number, pz: number): THREE.Vector3 => V(x + px, py, z + pz);
  const W = 2.86, D = 2.24, H = 2.56, r = 0.155;
  // log walls, notched at the corners
  const rowsN = Math.round(H / (r * 1.84));
  for (let i = 0; i < rowsN; i++) {
    const y = 0.12 + i * r * 1.84 + r;
    const tone = 0.82 + rnd() * 0.3;
    b.wear({ layer: BARK, metres: 1.5, colour: new THREE.Color(0.95 * tone, 0.78 * tone, 0.62 * tone).getHex(), snow: 0.32, rough: 0.9 });
    const over = 0.26 + rnd() * 0.08;
    const lift = r * 0.92;
    // openings: the door in the middle, a window on each side
    const front: [number, number][] = y < 2.1 ? (y > 1.12 && y < 2.02 ? [[-W - over, -2.18], [-1.12, -0.58], [0.58, 1.12], [2.18, W + over]] : [[-W - over, -0.58], [0.58, W + over]]) : [[-W - over, W + over]];
    for (const [p, q] of front) b.beam(at(p, y, D), at(q, y, D), r, r * (0.94 + rnd() * 0.08), 10, 0xb88f66);
    b.beam(at(-W - over, y, -D), at(W + over, y, -D), r, r, 10, 0xb88f66);
    const side = y + lift < H + 0.1 ? y + lift : y;
    b.beam(at(-W, side, -D - over), at(-W, side, D + over), r, r, 10, 0xb88f66);
    b.beam(at(W, side, -D - over), at(W, side, D + over), r, r, 10, 0xb88f66);
  }
  // stone footing
  b.wear({ layer: STONE, metres: 1.5, colour: 0xb9c0c8, snow: 0.5, rough: 0.9 });
  b.box(x, 0.06, z, W * 2 + 0.46, 0.24, D * 2 + 0.46);
  // gables of upright boards under the ridge (the ridge runs along x)
  const eave = H + 0.08, top = 4.32, half = D + 0.62;
  for (const s of [-1, 1]) {
    for (let k = -9; k <= 9; k++) {
      const pz = (k / 9.5) * (D + 0.1);
      const up = eave + (1 - Math.abs(pz) / half) * (top - eave) - 0.1;
      const tone = 0.8 + rnd() * 0.32;
      b.wear({ layer: WOOD, metres: 1.6, colour: new THREE.Color(tone * 0.74, tone * 0.60, tone * 0.48).getHex(), snow: 0.15 });
      b.box(x + s * (W + 0.02), (eave - 0.25 + up) / 2, z + pz, 0.07, up - eave + 0.25, 0.235, rnd() * 5);
    }
  }
  // rafters' ends, ridge beam and roof boards
  const slope = Math.atan2(top - eave, half);
  const roofLen = W * 2 + 1.5;
  b.wear({ layer: BARK, metres: 1.2, colour: 0xc9a883, snow: 0.2 });
  for (const [yy, zz] of [[top - 0.18, 0], [eave - 0.03, D + 0.02], [eave - 0.03, -D - 0.02]] as const) b.beam(at(-roofLen / 2 - 0.1, yy, zz), at(roofLen / 2 + 0.1, yy, zz), 0.13, 0.13, 9, 0xb88f66);
  for (const s of [-1, 1]) {
    b.wear({ layer: WOOD, metres: 2.2, colour: 0x8d7a68, snow: 0.1 });
    const m = new THREE.Matrix4().makeRotationX(s * slope).setPosition(x, (eave + top) / 2 + 0.02, z + s * half / 2);
    b.place(m).box(0, 0, 0, roofLen, 0.09, Math.hypot(half, top - eave) + 0.14).place(new THREE.Matrix4());
    // barge boards on the gable ends
    for (const e of [-1, 1]) {
      b.wear({ layer: WOOD, metres: 1.8, colour: 0xa68a6b, snow: 0.35 });
      b.place(m).box(e * (roofLen / 2 + 0.03), -0.03, 0, 0.07, 0.24, Math.hypot(half, top - eave) + 0.2).place(new THREE.Matrix4());
    }
  }
  // the snow: half a metre thick on the ridge, bulging and sagging over the eaves
  b.wear({ layer: PLAIN, colour: SNOW_HEX, snow: 0, rough: 0.9 });
  const rows: THREE.Vector3[][] = [];
  const NU = 30, NV = 22;
  for (let i = 0; i <= NU; i++) {
    const u = i / NU;
    const end = Math.min(1, Math.min(u, 1 - u) * 9);
    const round = Math.sqrt(Math.max(0, 1 - (1 - end) ** 2));
    const px = (u - 0.5) * (roofLen + 0.18);
    const row: THREE.Vector3[] = [];
    for (let j = 0; j < NV; j++) {
      const v = j / (NV - 1); // from one eave over the ridge to the other
      const s = (v - 0.5) * 2;
      const lump = fbm(px * 0.8 + seed, s * 2.2 + seed) - 0.5;
      const thick = (0.40 + 0.30 * lump) * round * Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 7)) + 0.015;
      const reach = half + 0.12 + 0.16 * (fbm(px * 1.1 + 9, seed) - 0.3) * round;
      const base = eave + 0.075 + (1 - Math.min(1, Math.abs(s) * 1.02)) * (top - eave) + 0.06 - smooth(0.86, 1, Math.abs(s)) * 0.10;
      const soften = 0.12 * Math.exp(-((s / 0.12) ** 2)); // the ridge is rounded off
      row.push(at(px, base + thick - soften * round, s * reach));
    }
    // back under the edge
    row.push(at(px, eave + 0.05, half + 0.02), at(px, top + 0.04, 0), at(px, eave + 0.05, -half - 0.02));
    rows.push(row);
  }
  b.skin(rows, 0.3, true);
  // icicles along both eaves
  for (const s of [-1, 1]) {
    for (let k = 0; k < 34; k++) {
      const px = (rnd() - 0.5) * (roofLen - 0.2);
      const len = 0.10 + rnd() * rnd() * 0.62;
      ice.push({ x: x + px, y: eave - 0.02, z: z + s * (half + 0.06 + rnd() * 0.05), r: 0.018 + len * 0.045, l: len });
    }
  }
  // chimney
  b.wear({ layer: STONE, metres: 0.95, colour: 0xa9a7a4, snow: 0.42, rough: 0.92 });
  b.box(x + 1.7, 3.95, z - 0.95, 0.62, 2.1, 0.62).box(x + 1.7, 5.02, z - 0.95, 0.78, 0.16, 0.78);
  b.wear({ layer: PLAIN, colour: SNOW_HEX, rough: 0.9 });
  b.skin(Array.from({ length: 7 }, (_, i) => Array.from({ length: 12 }, (_, j) => {
    const a = (j / 12) * Math.PI * 2, t = i / 6;
    const rr = 0.40 * Math.sqrt(1 - t * t * 0.98) * (1 + 0.18 * Math.abs(Math.sin(a * 2)));
    return V(x + 1.7 + Math.cos(-a) * rr, 5.09 + t * 0.2, z - 0.95 + Math.sin(-a) * rr);
  })), 0.3, true);
  // door: planks, iron bands, a frame and a step
  b.wear({ layer: WOOD, metres: 1.4, colour: medic ? 0xb0705a : 0x7088a8, snow: 0.1 });
  for (let k = 0; k < 5; k++) b.box(x - 0.42 + k * 0.21, 1.1, z + D + 0.03, 0.2, 1.92, 0.07, k * 1.3);
  b.wear({ layer: PLAIN, colour: 0x24272c, rough: 0.5 });
  for (const y of [0.55, 1.62]) b.box(x, y, z + D + 0.075, 1.0, 0.07, 0.03);
  b.box(x + 0.36, 1.1, z + D + 0.11, 0.05, 0.16, 0.05);
  b.wear({ layer: WOOD, metres: 1.6, colour: 0xc2a27c, snow: 0.4 });
  for (const s of [-1, 1]) b.box(x + s * 0.6, 1.14, z + D + 0.06, 0.16, 2.1, 0.3);
  b.box(x, 2.2, z + D + 0.08, 1.5, 0.17, 0.36);
  b.wear({ layer: STONE, metres: 1.1, colour: 0xaeb6bf, snow: 0.55 });
  b.box(x, 0.08, z + D + 0.42, 1.5, 0.16, 0.6);
  // windows with a cross of bars, sills full of snow
  for (const s of [-1, 1]) {
    const wx = x + s * 1.65;
    panes.quad(V(wx - 0.46, 1.16, z + D + 0.02), V(wx + 0.46, 1.16, z + D + 0.02), V(wx + 0.46, 1.98, z + D + 0.02), V(wx - 0.46, 1.98, z + D + 0.02));
    b.wear({ layer: WOOD, metres: 1.3, colour: 0xc7a985, snow: 0.3 });
    for (const e of [-1, 1]) {
      b.box(wx + e * 0.5, 1.57, z + D + 0.09, 0.1, 1.0, 0.2);
      b.box(wx, 1.57 + e * 0.46, z + D + 0.09, 1.1, 0.1, 0.2);
    }
    b.box(wx, 1.57, z + D + 0.07, 0.045, 0.86, 0.05).box(wx, 1.57, z + D + 0.07, 0.94, 0.045, 0.05);
    b.wear({ layer: PLAIN, colour: SNOW_HEX, rough: 0.9 });
    b.skin(Array.from({ length: 9 }, (_, i) => Array.from({ length: 5 }, (_, j) => {
      const t = i / 8, a = (j / 4) * Math.PI;
      const hgt = 0.13 * Math.sin(Math.PI * Math.min(1, Math.max(0, 0.06 + t * 0.88))) ** 0.4 * (0.8 + 0.4 * fbm(t * 5 + wx, seed));
      return V(wx - 0.55 + t * 1.1, 1.155 + Math.sin(a) * hgt, z + D + 0.12 - Math.cos(a) * -0.11);
    })), 0.2);
  }
  // the sign hangs from a post at the corner: a cross for the medic, a coin for the trader
  const px = 2.62, pz = D + 0.46;
  b.wear({ layer: BARK, metres: 1.2, colour: 0xc9a883, snow: 0.4 });
  b.beam(at(px - 0.62, -0.2, pz), at(px - 0.62, 2.72, pz), 0.07, 0.06, 8, 0xb5906a);
  b.beam(at(px - 0.75, 2.56, pz), at(px + 0.62, 2.6, pz), 0.045, 0.04, 7, 0xb5906a);
  b.wear({ layer: PLAIN, colour: 0x24272c, rough: 0.5 });
  for (const s of [-0.36, 0.36]) b.beam(at(px + 0.04 + s, 2.3, pz), at(px + 0.04 + s, 2.57, pz), 0.012, 0.012, 5, 0);
  b.wear({ layer: WOOD, metres: 1.4, colour: sign, snow: 0.18, rough: 0.7 });
  for (let k = 0; k < 3; k++) b.box(x + px + 0.04, 1.72 + k * 0.23, z + pz, 0.96, 0.225, 0.06, k * 1.9 + seed);
  b.wear({ layer: PLAIN, colour: 0xf1f3f4, rough: 0.6 });
  if (medic) b.box(x + px + 0.04, 1.95, z + pz + 0.04, 0.15, 0.46, 0.03).box(x + px + 0.04, 1.95, z + pz + 0.04, 0.46, 0.15, 0.03);
  else b.beam(at(px + 0.04, 1.95, pz + 0.02), at(px + 0.04, 1.95, pz + 0.06), 0.22, 0.22, 22, 0xf0c860);
  // firewood under the eaves at the back, out of everyone's way
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 11 - i; k++) {
      const tone = 0.8 + rnd() * 0.35;
      b.wear({ layer: BARK, metres: 0.9, colour: new THREE.Color(tone, tone * 0.85, tone * 0.7).getHex(), snow: i === 2 ? 0.55 : 0.2 });
      b.beam(at(-1.6 + k * 0.2 + i * 0.1, 0.12 + i * 0.18, -D - 0.62), at(-1.6 + k * 0.2 + i * 0.1, 0.12 + i * 0.18, -D - 0.24), 0.095, 0.095, 8, 0xd3b283);
    }
  }
}

function lantern(b: Builder, glow: Builder, p: THREE.Vector3): void {
  b.wear({ layer: PLAIN, colour: 0x23272d, rough: 0.45, snow: 0.5 });
  b.box(p.x, p.y + 0.17, p.z, 0.24, 0.035, 0.24).box(p.x, p.y - 0.15, p.z, 0.22, 0.03, 0.22);
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(p.x + i * 0.095, p.y, p.z + j * 0.095, 0.02, 0.32, 0.02);
  b.box(p.x, p.y + 0.23, p.z, 0.13, 0.09, 0.13);
  glow.box(p.x, p.y, p.z, 0.15, 0.27, 0.15);
}

function landingStage(b: Builder, glow: Builder): void {
  const rnd = seeded(77);
  // planks laid across, each a little different
  for (let z = 350.2; z < 370.1; z += 0.29) {
    const tone = 0.78 + rnd() * 0.36;
    b.wear({ layer: WOOD, metres: 2.0, colour: new THREE.Color(tone * 0.92, tone * 0.80, tone * 0.68).getHex(), snow: 1.12 + rnd() * 0.12 });
    b.box(2 + (rnd() - 0.5) * 0.12, 0.05 + (rnd() - 0.5) * 0.012, z, 7.1, 0.07, 0.278, rnd() * 9);
  }
  b.wear({ layer: BARK, metres: 1.6, colour: 0xa38a72, snow: 0.2 });
  for (const x of [-1.2, 2, 5.2]) b.beam(V(x, -0.1, 350), V(x, -0.1, 370), 0.13, 0.13, 8);
  const posts: THREE.Vector3[][] = [[], []];
  for (let z = 350.6; z <= 368; z += 3.2) {
    for (const [k, x] of [[0, -1.75], [1, 5.75]] as const) {
      const lit = ISLE_LANTERNS.some(([lx, , lz]) => Math.abs(lx - x) < 0.1 && Math.abs(lz - z) < 1.7);
      const top = lit ? 2.75 : 1.15 + rnd() * 0.12;
      const p = V(x + (rnd() - 0.5) * 0.05, top, z);
      b.wear({ layer: BARK, metres: 1.4, colour: 0xb59a7e, snow: 0.45 });
      b.beam(V(x, -2.4, z), p, 0.15, 0.13, 10, 0xb5906a);
      b.wear({ layer: PLAIN, colour: SNOW_HEX, rough: 0.9 });
      b.skin(Array.from({ length: 5 }, (_, i) => Array.from({ length: 9 }, (_, j) => {
        const a = (-j / 9) * Math.PI * 2, t = i / 4;
        return V(p.x + Math.cos(a) * 0.155 * Math.sqrt(1 - t * t * 0.97), top - 0.01 + t * 0.12, z + Math.sin(a) * 0.155 * Math.sqrt(1 - t * t * 0.97));
      })), 0.2, true);
      posts[k].push(V(x, 1.0, z));
    }
  }
  b.wear({ layer: PLAIN, colour: 0x9a8461, rough: 0.95, snow: 0.45 });
  for (const row of posts) for (let i = 0; i + 1 < row.length; i++) if (!(row === posts[1] && row[i].z > 344 && row[i].z < 353)) b.rope(row[i], row[i + 1], 0.2, 0.026);
  for (const [x, y, z] of ISLE_LANTERNS.slice(2)) {
    const nearest = (x < 0 ? posts[0] : posts[1]).reduce((a, p) => (Math.abs(p.z - z) < Math.abs(a.z - z) ? p : a));
    const out = x < 0 ? 0.42 : -0.42;
    b.wear({ layer: BARK, metres: 1, colour: 0xb59a7e, snow: 0.5 }).beam(V(nearest.x, 2.6, nearest.z), V(nearest.x + out, 2.62, nearest.z), 0.045, 0.04, 7);
    lantern(b, glow, V(nearest.x + out, y, nearest.z));
  }
  // barrels and crates waiting for the ship
  const barrel = (x: number, z: number, y = 0.09): void => {
    b.wear({ layer: WOOD, metres: 1.2, colour: 0xb08a62, snow: 0.35 });
    b.skin(Array.from({ length: 7 }, (_, i) => Array.from({ length: 14 }, (_, j) => {
      const a = (-j / 14) * Math.PI * 2, t = i / 6, rr = 0.29 + 0.07 * Math.sin(t * Math.PI);
      return V(x + Math.cos(a) * rr, y + t * 0.86, z + Math.sin(a) * rr);
    })), 0.13, true);
    b.beam(V(x, y + 0.82, z), V(x, y + 0.87, z), 0.27, 0.27, 14, 0xc4a27a);
    b.wear({ layer: PLAIN, colour: 0x2b2e33, rough: 0.5 });
    for (const t of [0.16, 0.7]) b.beam(V(x, y + t, z), V(x, y + t + 0.045, z), 0.345, 0.345, 14, 0);
  };
  barrel(-0.95, 352.0); barrel(-0.5, 352.75); barrel(-1.05, 353.2);
  b.wear({ layer: WOOD, metres: 1.3, colour: 0xc09a6e, snow: 0.42 });
  b.box(5.0, 0.5, 357.6, 0.8, 0.8, 0.8, 1).box(4.9, 0.42, 358.6, 0.66, 0.66, 0.66, 3).box(4.95, 1.2, 357.65, 0.56, 0.56, 0.56, 5);
}

/** Captain Merrow's ship, moored east of the landing stage. */
function ship(b: Builder, panes: Builder, glow: Builder): void {
  const cx = 8.75, stern = 353.8, bow = 342.2;
  const L = stern - bow;
  // hull: cross sections from stern to bow
  const rows: THREE.Vector3[][] = [];
  const inner: THREE.Vector3[][] = [];
  const N = 26, M = 9;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const z = stern - t * L;
    const full = Math.pow(Math.sin(Math.PI * Math.min(1, 0.30 + t * 0.70)), 0.62);
    const beam = 1.72 * (t > 0.985 ? 0.04 : full);
    const sheer = 1.18 + 0.62 * Math.pow(Math.max(0, (t - 0.45) / 0.55), 2) + 0.34 * Math.pow(Math.max(0, (0.35 - t) / 0.35), 2);
    const keel = -0.75 + 0.75 * Math.pow(Math.max(0, (t - 0.72) / 0.28), 2);
    const row: THREE.Vector3[] = [], back: THREE.Vector3[] = [];
    for (let j = 0; j <= M * 2; j++) {
      const s = (j - M) / M; // -1 port rail .. 0 keel .. 1 starboard rail
      const w = beam * Math.pow(Math.abs(s), 0.55) * Math.sign(s);
      const y = keel + (sheer - keel) * Math.pow(Math.abs(s), 1.9);
      row.push(V(cx + w, y, z - 0.35 * Math.max(0, t - 0.8) * 5 * Math.abs(s)));
      back.push(V(cx + w * 0.93, Math.max(y, 0.62), z - 0.35 * Math.max(0, t - 0.8) * 5 * Math.abs(s) + (t > 0.9 ? 0.1 : 0)));
    }
    rows.push(row);
    inner.push(back.reverse());
  }
  b.wear({ layer: WOOD, metres: 2.4, colour: 0x9a6248, snow: 0.12, rough: 0.75 });
  b.skin(rows, 0.45);
  b.wear({ layer: WOOD, metres: 2.0, colour: 0xc0a07c, snow: 0.5 });
  b.skin(inner, 0.45, false, true);
  // stern board, rails and rubbing strakes
  const last = rows[0];
  for (let j = 0; j < M; j++) b.wear({ layer: WOOD, metres: 1.8, colour: 0x8a5640, snow: 0.1 }).quad(last[j], last[j + 1], last[M * 2 - j - 1], last[M * 2 - j]);
  for (const k of [0, M * 2]) {
    for (let i = 0; i < N; i++) {
      b.wear({ layer: WOOD, metres: 1.5, colour: 0xd9c8a6, snow: 0.6 }).beam(rows[i][k].clone().add(V(0, 0.05, 0)), rows[i + 1][k].clone().add(V(0, 0.05, 0)), 0.075, 0.075, 7, 0);
      const l = k === 0 ? 2 : M * 2 - 2;
      b.wear({ layer: WOOD, metres: 1.5, colour: 0xd9c8a6, snow: 0.3 }).beam(rows[i][l], rows[i + 1][l], 0.05, 0.05, 6, 0);
    }
  }
  // wheelhouse aft
  const hz = 351.2;
  b.wear({ layer: WOOD, metres: 1.8, colour: 0xd8c39a, snow: 0.15 });
  b.box(cx, 1.42, hz, 1.9, 1.6, 2.1, 2);
  b.wear({ layer: WOOD, metres: 1.6, colour: 0x5b6f86, snow: 0.2 });
  b.box(cx, 2.27, hz, 2.3, 0.12, 2.5, 4);
  b.wear({ layer: PLAIN, colour: SNOW_HEX, rough: 0.9 });
  b.skin(Array.from({ length: 11 }, (_, i) => Array.from({ length: 11 }, (_, j) => {
    const u = i / 10 - 0.5, v = 0.5 - j / 10;
    const edge = Math.pow(Math.max(0, 1 - (Math.abs(u) * 2) ** 6), 0.5) * Math.pow(Math.max(0, 1 - (Math.abs(v) * 2) ** 6), 0.5);
    return V(cx + u * 2.36, 2.32 + edge * (0.24 + 0.12 * (fbm(u * 4 + 3, v * 4) - 0.5)), hz + v * 2.56);
  })), 0.3);
  for (const s of [-1, 1]) panes.place(new THREE.Matrix4().makeRotationY((s * Math.PI) / 2).setPosition(cx + s * 0.96, 1.62, hz)).quad(V(-0.42, -0.25, 0), V(0.42, -0.25, 0), V(0.42, 0.25, 0), V(-0.42, 0.25, 0));
  panes.place(new THREE.Matrix4());
  // mast, yard with the sail furled under snow, rigging
  const mz = 347.2;
  b.wear({ layer: BARK, metres: 2, colour: 0xb7966f, snow: 0.2 });
  b.beam(V(cx, 0.6, mz), V(cx, 9.2, mz), 0.15, 0.08, 10);
  b.beam(V(cx - 2.6, 6.7, mz + 0.16), V(cx + 2.6, 6.7, mz + 0.16), 0.075, 0.075, 8);
  b.beam(V(cx, 1.75, bow - 0.1), V(cx, 2.65, bow - 2.6), 0.10, 0.05, 8);
  b.wear({ layer: PLAIN, colour: 0xd8d2c2, rough: 0.95, snow: 0.62 });
  b.skin(Array.from({ length: 23 }, (_, i) => Array.from({ length: 10 }, (_, j) => {
    const t = i / 22, a = (-j / 10) * Math.PI * 2;
    const rr = 0.20 * (0.72 + 0.28 * Math.abs(Math.sin(t * Math.PI * 7))) * Math.sqrt(Math.max(0.05, 1 - (Math.abs(t - 0.5) * 2) ** 8));
    return V(cx - 2.45 + t * 4.9, 6.52 + Math.sin(a) * rr * 1.15 - 0.05 * Math.sin(t * Math.PI * 7) ** 2, mz + 0.16 + Math.cos(a) * rr);
  })), 0.2, true);
  b.wear({ layer: PLAIN, colour: 0x6c5b45, rough: 0.95 });
  const top = V(cx, 8.7, mz);
  for (const s of [-1, 1]) {
    for (const dz of [-0.5, 0.3, 1.1]) b.rope(top.clone(), V(cx + s * 1.62, 1.2, mz + dz + 0.6), 0.03, 0.017);
    b.rope(V(cx + s * 2.6, 6.7, mz + 0.16), top.clone(), 0.03, 0.014);
    for (let k = 1; k < 7; k++) {
      const t = 1 - k * 0.085;
      b.rope(top.clone().lerp(V(cx + s * 1.62, 1.2, mz + 0.1), t), top.clone().lerp(V(cx + s * 1.62, 1.2, mz + 1.7), t), 0.01, 0.011);
    }
  }
  b.rope(top.clone(), V(cx, 2.62, bow - 2.5), 0.12, 0.017);
  b.rope(top.clone(), V(cx, 1.5, stern - 0.2), 0.12, 0.017);
  // mooring lines to the landing stage
  b.wear({ layer: PLAIN, colour: 0x9a8461, rough: 0.95, snow: 0.3 });
  b.rope(V(cx - 1.3, 1.5, 344.6), V(5.8, 0.75, 350.6), 0.35, 0.03);
  b.rope(V(cx - 1.4, 1.35, 352.9), V(5.8, 0.75, 353.8), 0.12, 0.03);
  // cargo on deck
  b.wear({ layer: WOOD, metres: 1.3, colour: 0xb58d63, snow: 0.55 });
  b.box(cx + 0.5, 0.95, 348.9, 0.7, 0.62, 0.7, 2).box(cx - 0.55, 0.9, 348.7, 0.6, 0.54, 0.6, 6);
  // stern lantern
  b.wear({ layer: PLAIN, colour: 0x23272d, rough: 0.5 }).beam(V(cx, 1.5, stern - 0.05), V(cx, 2.5, stern + 0.25), 0.03, 0.03, 6, 0);
  lantern(b, glow, V(cx, 2.68, stern + 0.27));
}

/** Smoke from the chimneys: soft puffs that rise, spread and drift with the wind. */
export function chimneySmoke(from: THREE.Vector3[]): THREE.Mesh {
  const PER = 16;
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); // lit from above
  const at: number[] = [];
  for (const p of from) for (let i = 0; i < PER; i++) at.push(p.x, p.y, p.z, i / PER);
  geo.setAttribute('aFrom', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  geo.instanceCount = from.length * PER;
  const mat = new THREE.MeshLambertMaterial({ color: 0xb9c2cc, transparent: true, depthWrite: false });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uIsleTime = isleLight.time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aFrom; uniform float uIsleTime; varying vec3 vPuff; varying float vSeed;')
      .replace('#include <project_vertex>', `
        float age = fract(uIsleTime * 0.085 + aFrom.w);
        vec3 at = aFrom.xyz + vec3(0.82, 0.0, 0.57) * (age * age * 5.2 + age * 0.4) + vec3(sin(aFrom.w * 40.0 + uIsleTime * 0.6) * 0.12, age * 4.4 + 0.1, cos(aFrom.w * 31.0) * 0.12);
        float size = 0.16 + age * 1.25;
        vPuff = vec3(position.xy, smoothstep(0.0, 0.10, age) * (1.0 - smoothstep(0.35, 1.0, age)));
        vSeed = aFrom.w * 19.0;
        vec4 mvPosition = viewMatrix * vec4(at, 1.0);
        mvPosition.xy += position.xy * size;
        gl_Position = projectionMatrix * mvPosition;`)
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(at, 1.0);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPuff; varying float vSeed; uniform float uIsleTime;\n${ISLE_NOISE}`)
      .replace('#include <map_fragment>', `
        float r = length(vPuff.xy);
        float n = isFbm(vPuff.xy * 1.5 + vSeed + uIsleTime * 0.12);
        diffuseColor.a = smoothstep(1.0, 0.15, r + (n - 0.5) * 0.9) * vPuff.z * 0.30;
        if (diffuseColor.a < 0.004) discard;`);
  };
  mat.customProgramCacheKey = () => 'pv-isle-smoke-1';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.name = 'ChimneySmoke';
  mesh.renderOrder = 6;
  return mesh;
}

/** The harbour's sign. */
function signpost(b: Builder, x: number, z: number): void {
  b.wear({ layer: BARK, metres: 1.2, colour: 0xb59a7e, snow: 0.4 });
  for (const s of [-1, 1]) b.beam(V(x + s * 0.62, -0.3, z), V(x + s * 0.62, 1.62, z), 0.075, 0.065, 8, 0xb5906a);
  for (let i = 0; i < 3; i++) b.wear({ layer: WOOD, metres: 1.4, colour: [0xc49c6c, 0xb68d5e, 0xcba374][i], snow: 0.22 }).box(x, 0.86 + i * 0.235, z + 0.02, 1.52, 0.225, 0.07, i * 2.3);
  b.wear({ layer: PLAIN, colour: 0x3a2c1e, rough: 0.9 });
  for (const [y, w] of [[1.31, 0.95], [1.1, 1.15], [0.87, 0.7]]) b.box(x - (1.15 - w) * 0.4, y, z + 0.06, w, 0.05, 0.012);
  b.wear({ layer: PLAIN, colour: SNOW_HEX, rough: 0.9 });
  b.skin(Array.from({ length: 13 }, (_, i) => Array.from({ length: 6 }, (_, j) => {
    const t = i / 12, a = (j / 5) * Math.PI, r = Math.sqrt(Math.max(0, 1 - (Math.abs(t - 0.5) * 2) ** 5));
    return V(x - 0.8 + t * 1.6, 1.445 + Math.sin(a) * (0.13 + 0.05 * fbm(t * 6, 3)) * r, z + 0.02 - Math.cos(a) * 0.075);
  })), 0.2);
}

/** A lantern post beside the road. */
function lampPost(b: Builder, glow: Builder, x: number, z: number, side: number): void {
  b.wear({ layer: BARK, metres: 1.2, colour: 0xb59a7e, snow: 0.45 });
  b.beam(V(x, -0.3, z), V(x, 2.62, z), 0.095, 0.075, 9, 0xb5906a);
  b.beam(V(x, 2.45, z), V(x + side * 0.62, 2.52, z), 0.05, 0.04, 7);
  b.beam(V(x, 2.05, z), V(x + side * 0.42, 2.47, z), 0.035, 0.03, 6);
  b.wear({ layer: PLAIN, colour: 0x23272d, rough: 0.5 }).beam(V(x + side * 0.52, 2.5, z), V(x + side * 0.52, 2.36, z), 0.012, 0.012, 5, 0);
  lantern(b, glow, V(x + side * 0.52, 2.1, z));
}

export function createVillage(ice: THREE.Material): Village {
  const group = new THREE.Group();
  group.name = 'IsleVillage';
  const wood = timberMaterial();
  const pane = paneMaterial();
  const geos: THREE.BufferGeometry[] = [];
  const add = (b: Builder, mat: THREE.Material, name: string, shadow = true): void => {
    const g = b.geometry();
    geos.push(g);
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    m.castShadow = shadow;
    m.receiveShadow = true;
    group.add(m);
  };
  const panes = new Builder(), glow = new Builder();
  const drops: { x: number; y: number; z: number; r: number; l: number }[] = [];
  const west = new Builder(), east = new Builder(), stage = new Builder(), boat = new Builder();
  cabin(west, panes, drops, -11, 374.4, 0xc8483c, true, 3);
  cabin(east, panes, drops, 11, 374.4, 0x3c66b8, false, 11);
  for (const [i, [x, y, z]] of ISLE_LANTERNS.slice(0, 2).entries()) {
    const b = i ? east : west;
    b.wear({ layer: PLAIN, colour: 0x23272d, rough: 0.5 }).beam(V(x, y + 0.42, z - 0.55), V(x, y + 0.42, z), 0.022, 0.022, 6, 0).beam(V(x, y + 0.42, z), V(x, y + 0.24, z), 0.012, 0.012, 5, 0);
    lantern(b, glow, V(x, y, z));
  }
  landingStage(stage, glow);
  signpost(stage, -3.2, 382.5);
  for (const [x, z] of ISLE_LAMP_POSTS) lampPost(stage, glow, x, z, x < 0 ? 1 : -1);
  ship(boat, panes, glow);
  add(west, wood, 'IsleCabin');
  add(east, wood, 'IsleCabin');
  add(stage, wood, 'IslePier');
  add(boat, wood, 'IsleShip');
  // panes keep their own 0..1 corners for the frost
  const pg = panes.geometry();
  const uv = pg.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i += 6) [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].forEach(([u, v], k) => uv.setXY(i + k, u, v));
  geos.push(pg);
  const paneMesh = new THREE.Mesh(pg, pane);
  paneMesh.name = 'IslePanes';
  group.add(paneMesh);
  const flame = new THREE.MeshStandardMaterial({ color: 0x3a2a18, emissive: 0xffa646, emissiveIntensity: 1, roughness: 0.4 });
  add(glow, flame, 'IsleLanterns', false);
  const icicle = new THREE.ConeGeometry(1, 1, 6, 1);
  icicle.translate(0, -0.5, 0);
  icicle.rotateX(Math.PI);
  icicle.translate(0, -1, 0);
  geos.push(icicle);
  const hang = new THREE.InstancedMesh(icicle, ice, drops.length);
  const m = new THREE.Matrix4();
  drops.forEach((d, i) => hang.setMatrixAt(i, m.makeScale(d.r, d.l, d.r).setPosition(d.x, d.y, d.z)));
  hang.name = 'Icicles';
  hang.computeBoundingSphere();
  group.add(hang);
  const smoke = chimneySmoke([V(-11 + 1.7, 5.25, 374.4 - 0.95), V(11 + 1.7, 5.25, 374.4 - 0.95)]);
  group.add(smoke);
  geos.push(smoke.geometry);
  return {
    group,
    windows: [
      ...[-11, 11].flatMap((x) => [-1.65, 1.65].map((dx) => shiningWindow(x + dx, 1.57, 374.4 + 2.4, [0, 1], 0.75))),
      ...[-1, 1].map((s) => shiningWindow(8.75 + s * 1.06, 1.62, 351.2, [s, 0], 0.42)),
    ],
    lanterns: [...ISLE_LANTERNS.map(([x, y, z]) => V(x, y, z)), ...ISLE_LAMP_POSTS.map(([x, z]) => V(x + (x < 0 ? 0.52 : -0.52), 2.1, z))],
    update() {
      flame.emissiveIntensity = 0.55 + isleLight.glow.value * 3.0;
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const mm of [wood, pane, flame, smoke.material as THREE.Material]) mm.dispose();
    },
  };
}

import * as THREE from 'three';
import { createBeds, dome, petals, PlantMesh, rgb, roll, type BedPlant, type Beds } from './realisticFlowers';
import { GRASS_ALPHA } from '../rendering/groundCover';
import { seeded, type FieldUniforms } from './realisticGrass';

/**
 * Realistic picture (computers only): what grows at the edge of still water. Cattails, common reed
 * with its plumes, yellow flags and sedge in clumps, and water lilies with veined pads.
 */

/** Sideways measures of a bed plant that is one unit tall (see PLANT_SWELL in realisticFlowers.ts). */
const SIDE = 0.24;

/** A long strap leaf from the root: leans out, thins to a point and may break over near the tip. */
function strap(m: PlantMesh, turn: number, foot: number, len: number, out: number, droop: number, width: number, low: THREE.Color, high: THREE.Color): void {
  const d = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn)), s = new THREE.Vector3(-d.z, 0, d.x);
  m.sheet(9, 2, (r, c) => {
    const w = width * Math.min(1, 1.6 - 1.55 * r) * (0.65 + 0.35 * Math.min(1, r * 5));
    const x = foot + out * Math.pow(r, 1.7) + droop * 0.5 * r ** 5;
    return d.clone().multiplyScalar(x * SIDE).add(s.clone().multiplyScalar(w * (c - 0.5) * 2 * SIDE)).setY((-droop * r ** 5 - Math.abs(c - 0.5) * width * 0.5) * SIDE);
  }, (r, c) => low.clone().lerp(high, Math.max(0, r * 1.4 - 0.4)).multiplyScalar((0.72 + 0.4 * r) * (c === 0.5 ? 0.82 : 1.04)), (r) => len * r, 0.2);
}

/** Round stem that leans out a little; `thick` at the foot. */
function cane(m: PlantMesh, turn: number, foot: number, len: number, out: number, thick: number, colour: THREE.Color): (at: number) => THREE.Vector3 {
  const along = (at: number): THREE.Vector3 => new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn)).multiplyScalar((foot + out * (at / len) ** 1.6) * SIDE);
  m.sheet(6, 4, (r, c) => {
    const a = c * Math.PI * 2, w = thick * (1 - 0.4 * r) * SIDE;
    return along(len * r).add(new THREE.Vector3(Math.cos(a) * w, 0, Math.sin(a) * w));
  }, (r) => colour.clone().multiplyScalar(0.7 + 0.4 * r), (r) => len * r, 0.15);
  return along;
}

/** Turned shape round a stem between two heights. */
function sleeve(m: PlantMesh, along: (at: number) => THREE.Vector3, from: number, to: number, radius: (r: number) => number, colour: (r: number, c: number) => THREE.Color): void {
  m.sheet(8, 9, (r, c) => {
    const a = c * Math.PI * 2, w = radius(r) * SIDE;
    return along(from + (to - from) * r).add(new THREE.Vector3(Math.cos(a) * w, 0, Math.sin(a) * w));
  }, colour, (r) => from + (to - from) * r, 0.1);
}

const CATTAIL_LEAF = rgb(0x56762f), CATTAIL_TIP = rgb(0x8d9148);
const REED_LEAF = rgb(0x5f7d3c), REED_TIP = rgb(0x99934f), STRAW = rgb(0xa9905c);

const KINDS = 4;
function waterPlant(kind: number, seed: number, coarse: boolean): PlantMesh {
  const m = new PlantMesh(coarse), rnd = seeded(seed * 6151 + kind * 97 + 5);
  if (kind === 0) { // cattail
    const n = 11;
    for (let i = 0; i < n; i++) strap(m, (i / n) * Math.PI * 2 + rnd() * 0.6, 0.02 + rnd() * 0.05, 0.72 + rnd() * 0.36, 0.08 + rnd() * 0.3, rnd() < 0.35 ? 0.12 + rnd() * 0.18 : 0.02, 0.0125, CATTAIL_LEAF, CATTAIL_TIP);
    for (let i = 0; i < 2 + (seed % 2); i++) {
      const top = 0.98 - i * 0.12 - rnd() * 0.05, along = cane(m, rnd() * 6.28, 0.02 + rnd() * 0.04, top, 0.05 + rnd() * 0.1, 0.0052, rgb(0x71803f));
      const brown = rgb(0x432610), pale = rgb(0x61401f);
      sleeve(m, along, top - 0.2, top - 0.075, (r) => 0.0155 * Math.min(1, Math.sin(Math.PI * (0.05 + 0.9 * r)) * 2.6), (r, c) => brown.clone().lerp(pale, 0.5 + 0.5 * Math.sin(c * 40 + r * 23)).multiplyScalar(0.8 + 0.3 * r));
      sleeve(m, along, top - 0.07, top, (r) => 0.0056 * (1 - 0.7 * r), () => rgb(0xa88a52));
    }
  } else if (kind === 1) { // common reed: leaves up the cane, a feathery plume on top
    for (let i = 0; i < 5; i++) {
      const turn = (i / 5) * Math.PI * 2 + rnd(), top = 0.92 - rnd() * 0.26, along = cane(m, turn, 0.03 + rnd() * 0.07, top, 0.06 + rnd() * 0.16, 0.0046, rgb(0x8c8a4c));
      for (let k = 0; k < 6; k++) {
        const at = top * (0.22 + k * 0.125), a = turn + k * 2.6 + rnd() * 0.6, l = (0.17 + rnd() * 0.12) * (1 - k * 0.05);
        const d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), s = new THREE.Vector3(-d.z, 0, d.x), root = along(at);
        m.sheet(5, 2, (r, c) => root.clone().add(d.clone().multiplyScalar(l * r * (1 - 0.18 * r) * SIDE)).add(s.clone().multiplyScalar(0.0135 * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * r)) * (c - 0.5) * 2 * SIDE)).add(new THREE.Vector3(0, (l * (0.75 * r - 0.85 * r * r) - Math.abs(c - 0.5) * 0.006) * SIDE, 0)),
          (r, c) => REED_LEAF.clone().lerp(REED_TIP, r * 0.8).multiplyScalar((0.85 + 0.25 * r) * (c === 0.5 ? 0.85 : 1.03)), () => at, 0.35);
      }
      const nod = rnd() * 6.28, n = coarse ? 10 : 46;
      for (let k = 0; k < n; k++) { // plume
        const t = k / n, at = top - 0.02 + t * 0.15, a = rnd() * 6.28, l = (0.052 - 0.036 * t) * (0.7 + rnd() * 0.6);
        const c0 = along(top).add(new THREE.Vector3(Math.cos(nod), -0.6, Math.sin(nod)).multiplyScalar(0.05 * t * t * SIDE));
        const d = new THREE.Vector3(Math.cos(a) + Math.cos(nod) * 0.5, 0, Math.sin(a) + Math.sin(nod) * 0.5), s = new THREE.Vector3(-d.z, 0.4, d.x), w = coarse ? 0.0085 : 0.0036;
        const nr = d.clone().setY(0.6).normalize(), col = STRAW.clone().lerp(rgb(0x6d4c43), rnd() * 0.6).multiplyScalar(0.85 + rnd() * 0.4);
        m.corner(c0.clone().addScaledVector(s, w * SIDE), nr, col, at);
        m.corner(c0.clone().addScaledVector(s, -w * SIDE), nr, col, at);
        m.corner(c0.clone().addScaledVector(d, l * 0.75 * SIDE).add(new THREE.Vector3(0, l * 0.9 * SIDE, 0)), nr, col, at);
      }
    }
  } else if (kind === 2) { // yellow flag: a fan of swords and one or two flowers
    for (let i = 0; i < 9; i++) strap(m, (i % 2) * Math.PI + (rnd() - 0.5) * 1.1, 0.01 + i * 0.012, 0.62 + rnd() * 0.36, 0.08 + rnd() * 0.3, rnd() < 0.2 ? 0.15 : 0.01, 0.019, rgb(0x4c7338), rgb(0x7f9446));
    for (let i = 0; i < 2; i++) {
      const top = 0.99 - i * 0.16, along = cane(m, rnd() * 6.28, 0.02, top, 0.05 + i * 0.1, 0.006, rgb(0x5d8140)), head = new PlantMesh(coarse);
      const gold = rgb(0xe9b80f), pale = rgb(0xf6d33c);
      petals(head, { n: 3, len: 0.07 * SIDE, width: 0.03 * SIDE, from: 0.004 * SIDE, rise: 0.7, curl: -2.3, blunt: 0.35, rows: 6, inner: rgb(0xb8740a), outer: gold }, rnd);
      petals(head, { n: 3, len: 0.045 * SIDE, width: 0.013 * SIDE, from: 0.003 * SIDE, rise: 1.35, curl: -0.5, blunt: 0.2, rows: 3, turn: 1.05, inner: gold, outer: pale }, rnd);
      for (let k = 0; k < head.count; k++) {
        const o = along(top);
        m.corner(new THREE.Vector3(head.pos[k * 3], head.pos[k * 3 + 1], head.pos[k * 3 + 2]).add(o), new THREE.Vector3(head.nrm[k * 3], head.nrm[k * 3 + 1], head.nrm[k * 3 + 2]), new THREE.Color(head.col[k * 3], head.col[k * 3 + 1], head.col[k * 3 + 2]), top);
      }
    }
  } else { // sedge: a fountain of thin blades
    for (let i = 0; i < 30; i++) strap(m, i * 2.4 + rnd(), 0.01 + rnd() * 0.05, 0.55 + rnd() * 0.45, 0.25 + rnd() * 0.55, 0.05 + rnd() * 0.3, 0.012, rgb(0x5a7430), rgb(0xa39a55));
  }
  return m;
}

/** Sprouts for one spot: a clump of one tall kind with sedge at its feet. */
function clump(out: BedPlant[], s: { x: number; y: number; z: number; r: number }, i: number): void {
  const pick = roll(s.x, s.z, 3), kind = pick < 0.5 ? 0 : pick < 0.82 ? 1 : 2;
  const n = 3 + Math.floor(roll(s.x, s.z, 4) * 3);
  for (let k = 0; k < n + 2; k++) {
    const a = roll(s.x, s.z, k + 20) * Math.PI * 2, r = Math.sqrt(roll(s.x, s.z, k + 40)) * s.r, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
    const low = k >= n, kd = low ? 3 : kind, grow = roll(x, z, 7);
    const tall = [1.25 + grow * 0.55, 1.6 + grow * 0.75, 0.75 + grow * 0.3, 0.38 + grow * 0.3][kd];
    out.push({ x, y: s.y, z, turn: roll(x, z, 8) * Math.PI * 2, tall, seed: roll(x, z, 9), shape: kd * 2 + ((i + k) % 2) });
  }
}

/** Flat things on the water get no contact shadows: those would draw black scratches along their rims. */
const NO_CONTACT = `#include <dithering_fragment>\ngl_FragColor.a = ${GRASS_ALPHA};`;

/** A floating leaf: a disc with a slit, its rim a little raised and wavy. */
function padGeometry(): THREE.BufferGeometry {
  const rings = 5, segs = 34, pos: number[] = [], nrm: number[] = [], index: number[] = [];
  const point = (r: number, t: number): THREE.Vector3 => {
    const slit = 0.13 * (1.15 - r) + 0.05, a = slit + t * (Math.PI * 2 - slit * 2), rr = r * (1 + 0.025 * Math.sin(a * 5) + 0.015 * Math.sin(a * 11));
    return new THREE.Vector3(Math.cos(a) * rr, 0.012 + 0.05 * r ** 6 + 0.016 * r * r * Math.sin(a * 4 + 1) + 0.012 * r * r * Math.sin(a * 9), Math.sin(a) * rr);
  };
  for (let i = 0; i <= rings; i++) {
    for (let k = 0; k <= segs; k++) {
      const r = (i / rings) ** 0.8, t = k / segs, p = point(r, t), e = 0.01;
      const n = point(Math.min(1, r + e), t).sub(point(Math.max(0.001, r - e), t)).cross(point(Math.max(0.05, r), t + e).sub(point(Math.max(0.05, r), t - e))).normalize();
      if (n.y < 0) n.negate();
      pos.push(p.x, p.y, p.z);
      nrm.push(n.x, n.y, n.z);
      if (i < rings && k < segs) {
        const a = i * (segs + 1) + k, b = a + segs + 1;
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setIndex(index);
  return geo;
}

function padMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.34, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPad;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPad = vec3(position.xz, fract(instanceMatrix[3][0] * 3.17 + instanceMatrix[3][2] * 5.31));');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPad;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float r = length(vPad.xy), a = atan(vPad.y, vPad.x), px = fwidth(r) * 1.2;
          // veins fork once on their way to the rim
          float k = abs(fract(a * 2.2282 + 0.5) - 0.5) / 2.2282 * r;
          float f = abs(abs(fract(a * 2.2282 + 0.5) - 0.5) / 2.2282 - 0.11 * smoothstep(0.45, 1.0, r)) * r;
          float vein = max(1.0 - smoothstep(0.004, 0.012 + px, k), (1.0 - smoothstep(0.003, 0.010 + px, f)) * step(0.45, r) * 0.7) * (1.0 - 0.5 * r);
          float blot = sin(vPad.x * 7.0 + vPad.z * 40.0) * sin(vPad.y * 8.0 + vPad.z * 23.0) + 0.5 * sin(vPad.x * 19.0 - vPad.y * 15.0 + vPad.z * 9.0);
          vec3 c = mix(vec3(0.052, 0.118, 0.030), vec3(0.105, 0.170, 0.040), vPad.z);
          c *= 1.0 + 0.16 * blot;
          c = mix(c, vec3(0.20, 0.27, 0.09), vein * 0.55);
          c = mix(c, vec3(0.17, 0.085, 0.030), smoothstep(0.90, 1.0, r) * 0.55 + smoothstep(0.75, 1.4, blot) * step(0.6, vPad.z) * 0.45);
          if (!gl_FrontFacing) c = vec3(0.16, 0.06, 0.045);
          diffuseColor.rgb = c;
        }`)
      .replace('#include <dithering_fragment>', NO_CONTACT);
  };
  mat.customProgramCacheKey = () => 'pv-lily-pad-1';
  return mat;
}

/** Water lily, a quarter of a metre across before scaling. */
function lilyGeometry(seed: number): THREE.BufferGeometry {
  const m = new PlantMesh(), rnd = seeded(seed * 331 + 9), blush = rgb(0xe58aa8), pale = rgb(0xf6dfe6), white = rgb(0xf7eff0);
  petals(m, { n: 4, len: 0.118, width: 0.026, from: 0.012, rise: 0.12, curl: 0.1, rows: 5, inner: rgb(0x5f7a3a), outer: rgb(0x8a8f56), blunt: 0.12 }, rnd);
  petals(m, { n: 9, len: 0.115, width: 0.025, from: 0.012, rise: 0.3, curl: 0.25, rows: 5, y: 0.004, turn: 0.3, inner: blush, outer: pale, blunt: 0.12 }, rnd);
  petals(m, { n: 8, len: 0.1, width: 0.022, from: 0.01, rise: 0.62, curl: 0.4, rows: 5, y: 0.006, turn: 0.7, inner: blush, outer: white, blunt: 0.12 }, rnd);
  petals(m, { n: 7, len: 0.07, width: 0.018, from: 0.010, rise: 0.82, curl: 0.2, rows: 4, y: 0.008, turn: 0.1, inner: rgb(0xdb7c9c), outer: pale, blunt: 0.12 }, rnd);
  petals(m, { n: 18, len: 0.046, width: 0.0052, from: 0.005, rise: 1.1, curl: 0.2, rows: 2, y: 0.008, inner: rgb(0xd98c12), outer: rgb(0xf4c531), blunt: 0.4 }, rnd);
  dome(m, 0.014, 0.014, rgb(0xb97a10), rgb(0xeab72a), 3, 10, 0.008);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(m.nrm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(m.col, 3));
  return geo;
}

export function createWaterside(reeds: { x: number; y: number; z: number; r: number }[], pads: { x: number; y: number; z: number; bloom: boolean }[], uniforms: FieldUniforms): Beds {
  const plants: BedPlant[] = [];
  reeds.forEach((s, i) => clump(plants, s, i));
  const beds = createBeds('Reed', plants, KINDS * 2, (shape, coarse) => waterPlant(Math.floor(shape / 2), shape, coarse), uniforms, 95, 15);
  const group = new THREE.Group();
  group.name = 'Waterside';
  group.add(beds.group);

  // every old pad becomes a small raft of leaves that do not cover each other
  const leaves: { x: number; y: number; z: number; r: number }[] = [], blooms: { x: number; y: number; z: number }[] = [];
  for (const s of pads) {
    if (s.bloom) blooms.push({ x: s.x, y: s.y + 0.012, z: s.z });
    for (let k = 0; k < 26; k++) {
      const a = roll(s.x, s.z, k) * Math.PI * 2, far = (s.bloom ? 0.14 : 0) + Math.sqrt(roll(s.x, s.z, k + 50)) * 0.85, r = 0.13 + 0.17 * roll(s.x, s.z, k + 90);
      const x = s.x + Math.cos(a) * far, z = s.z + Math.sin(a) * far;
      if (leaves.some((l) => Math.hypot(l.x - x, l.z - z) < (l.r + r) * 0.93) || blooms.some((b) => Math.hypot(b.x - x, b.z - z) < r + 0.05)) continue;
      leaves.push({ x, y: s.y, z, r });
    }
  }
  const padMat = padMaterial(), padGeo = padGeometry();
  const lilyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.5, side: THREE.DoubleSide });
  lilyMat.onBeforeCompile = (shader) => {
    // the petals' normals already point up and outwards on both sides
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
      .replace('#include <dithering_fragment>', NO_CONTACT);
  };
  lilyMat.customProgramCacheKey = () => 'pv-water-lily-1';
  const at = new THREE.Object3D(), meshes: THREE.InstancedMesh[] = [];
  const place = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, spots: { x: number; y: number; z: number; r: number }[]): void => {
    if (!spots.length) return;
    const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
    mesh.name = name;
    mesh.receiveShadow = true;
    spots.forEach((s, i) => {
      at.position.set(s.x, s.y, s.z);
      at.rotation.set((roll(s.x, s.z, 70) - 0.5) * 0.05, roll(s.x, s.z, 71) * Math.PI * 2, (roll(s.x, s.z, 72) - 0.5) * 0.05);
      at.scale.setScalar(s.r);
      at.updateMatrix();
      mesh.setMatrixAt(i, at.matrix);
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
    meshes.push(mesh);
  };
  // one mesh per stretch of water, so that those out of sight cost nothing
  const cells = new Map<string, typeof leaves>();
  for (const l of leaves) {
    const key = `${Math.floor(l.x / 14)},${Math.floor(l.z / 14)}`;
    cells.set(key, [...(cells.get(key) ?? []), l]);
  }
  for (const [key, list] of cells) place(padGeo, padMat, `LilyPads${key}`, list);
  const lilies = [lilyGeometry(1), lilyGeometry(2)];
  lilies.forEach((geo, k) => place(geo, lilyMat, `WaterLilies${k}`, blooms.filter((_, i) => i % 2 === k).map((b) => ({ ...b, r: 1.0 + 0.3 * roll(b.x, b.z, 5) }))));

  return {
    group,
    materials: [...beds.materials, padMat, lilyMat],
    update(eye, view) {
      beds.update(eye, view);
      for (const m of meshes) m.visible = (m.boundingSphere?.distanceToPoint(eye) ?? 0) < 75;
    },
    dispose() {
      beds.dispose();
      group.removeFromParent();
      for (const m of meshes) m.dispose();
      for (const g of [padGeo, ...lilies]) g.dispose();
      padMat.dispose();
      lilyMat.dispose();
    },
  };
}

import * as THREE from 'three';
import { townLight } from '../town/surfaces';
import { C, fbm, leavesAt, noise, seeded, X } from './land';

/** The leaves of the crown: round golden clumps for phones and the classic look, and single leaves that lie on the bark. */

/** A clump of leaves: middle of its foot, how wide, its colour. */
export interface Clump { x: number; y: number; z: number; r: number; tint: readonly [number, number, number]; high?: boolean }

/** Golds between ripe pears and copper, a few still green. */
export function gold(k: number, x: number, z: number): [number, number, number] {
  const green = noise(x * 0.045 + 60, z * 0.045 + 8), v = 0.88 + 0.24 * noise(x * 0.3, z * 0.3);
  const c: [number, number, number] = green > 0.74 ? [3.5, 1.32, 0.04] : k < 0.60 ? [5.2, 1.36, 0.01] : k < 0.80 ? [5.3, 1.06, 0.01] : k < 0.95 ? [4.6, 1.42, 0.02] : [5.0, 0.72, 0.02];
  return [c[0] * v, c[1] * v, c[2] * v];
}

/** A round heart of leaves with `loose` single ones standing out of it all over, so that its edge is one of leaves. */
function clumpShape(detail: number, loose: number, below = true): THREE.BufferGeometry {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, detail), p = g.getAttribute('position'), v = new THREE.Vector3(), lay = new Float32Array(p.count);
  const lumps = (d: THREE.Vector3): number => 0.70 + 0.46 * noise(d.x * 2.3 + 5, d.z * 2.3 + d.y * 1.9) + 0.18 * noise(d.x * 5 + 9, d.z * 5 - d.y * 4);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const lump = lumps(v);
    v.multiplyScalar(lump); v.y *= 0.78;
    p.setXYZ(i, v.x, v.y, v.z);
    lay[i] = Math.min(1, Math.max(0, 0.42 + v.y * 0.62 + (lump - 0.98) * 1.1));
  }
  g.computeVertexNormals();
  // rounder light than the corners would give
  const n = g.getAttribute('normal'), q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); q.fromBufferAttribute(n, i).lerp(v, 0.80).normalize(); n.setXYZ(i, q.x, q.y, q.z); }
  g.setAttribute('aOpen', new THREE.BufferAttribute(lay, 1));
  g.deleteAttribute('uv');
  if (!below) {
    // of what stands on the floor of leaves nobody sees the underside
    const keep: number[] = [];
    for (let i = 0; i < p.count; i += 3) if (Math.max(p.getY(i), p.getY(i + 1), p.getY(i + 2)) > -0.22) keep.push(i, i + 1, i + 2);
    const cut = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'aOpen']) { const a = g.getAttribute(name); cut.setAttribute(name, new THREE.BufferAttribute(new Float32Array(keep.flatMap((i) => Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i, k)))), a.itemSize)); }
    g.dispose(); g = cut;
  }
  if (loose) {
    const r = seeded(4117), pos = Array.from(g.getAttribute('position').array), nrm = Array.from(g.getAttribute('normal').array), open = Array.from(g.getAttribute('aOpen').array), out = new THREE.Vector3(), along = new THREE.Vector3(), side = new THREE.Vector3(), at = new THREE.Vector3();
    for (let k = 0; k < loose; k++) {
      const y = below ? 1 - 2 * r() : 1 - 1.25 * r(), a = r() * 6.283, s = Math.sqrt(1 - y * y), l = 0.20 + 0.13 * r(), w = l * 0.36, own = r();
      out.set(Math.cos(a) * s, y, Math.sin(a) * s); at.copy(out).multiplyScalar(lumps(out) * 0.95); at.y *= 0.78;
      along.set(r() - 0.5, r() - 0.6, r() - 0.5).normalize().addScaledVector(out, 0.75).normalize(); side.crossVectors(along, out).normalize();
      const c = [at.clone(), at.clone().addScaledVector(along, l * 0.45).addScaledVector(side, w), at.clone().addScaledVector(along, l), at.clone().addScaledVector(along, l * 0.45).addScaledVector(side, -w)];
      for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(c[i].x, c[i].y, c[i].z); nrm.push(out.x, out.y, out.z); open.push(Math.min(1, Math.max(0.1, 0.34 + y * 0.34 + own * 0.42 + (i === 2 ? 0.1 : 0)))); }
    }
    g.dispose(); g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3)); g.setAttribute('aOpen', new THREE.BufferAttribute(new Float32Array(open), 1));
  }
  return g;
}

export function createClumps(list: readonly Clump[], fine: boolean, phone: boolean): { group: THREE.Group; dispose(): void } {
  const group = new THREE.Group(), loose = fine ? 0 : phone ? 90 : 170, whole = clumpShape(2, loose), upper = clumpShape(2, loose, false), mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
  group.name = 'CrownClumps';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uClumpTime = townLight.time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aOpen; varying float vOpen; varying vec3 vLeafAt; uniform float uClumpTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOpen = aOpen; { vec3 o = instanceMatrix[3].xyz; transformed.xz += 0.035 * aOpen * vec2(sin(uClumpTime * 1.1 + o.x * 0.3 + position.y * 2.0), cos(uClumpTime * 0.9 + o.z * 0.3)); vLeafAt = (instanceMatrix * vec4(position, 1.0)).xyz; }');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vOpen; varying vec3 vLeafAt;
        float cpHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }`)
      // leaves: small patches that catch the light or do not
      .replace('#include <color_fragment>', fine ? '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.40, 1.12, smoothstep(0.05, 0.85, vOpen));' : `#include <color_fragment>
        { float fade = 1.0 - smoothstep(0.08, 0.40, length(fwidth(vLeafAt))), light = 0.0;
          for (int i = 0; i < 2; i++) { // two layers of round leaves, each with a shade of its own
            vec3 q = (i == 0 ? mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60) : mat3(0.60, 0.0, 0.80, 0.64, 0.60, -0.48, -0.48, 0.80, 0.36)) * vLeafAt * (i == 0 ? 2.1 : 3.3), k = floor(q), f = q - k - 0.5;
            float leaf = smoothstep(0.52, 0.34, length(f * vec3(1.0, 1.35, 1.0))); light = mix(light, (cpHash(k + 5.0) - 0.42) * 0.62 + 0.10 - 0.5 * dot(f, f), leaf * 0.85);
          }
          diffuseColor.rgb *= mix(0.40, 1.12, smoothstep(0.05, 0.85, vOpen)) * (1.0 + light * fade); }`);
  };
  // the light sees a clump as one round thing, whichever side of a leaf shows
  const lit = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => { lit(shader, renderer); shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;'); };
  mat.customProgramCacheKey = () => `pv-crown-clumps-${fine ? 3 : 2}`;
  // overhead the sun comes through between the leaves: the shade of a clump is full of holes
  const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  shade.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHoleAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHoleAt = (instanceMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHoleAt; float cpHole(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }')
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 q = vHoleAt * 1.15 + 0.35 * sin(vHoleAt.yzx * 2.3), k = floor(q), f = q - k - 0.5; if (length(f) > 0.30 + 0.34 * cpHole(k)) discard; }');
  };
  shade.customProgramCacheKey = () => 'pv-crown-clump-shade';
  // in quarters, so that what is behind one's back is not drawn
  const parts: Clump[][] = [[], [], [], [], [], [], []], e = new THREE.Object3D(), c = new THREE.Color();
  for (const q of list) parts[q.high ? 6 : (q.x < X ? 0 : 1) + (q.z < C - 40 ? 0 : q.z < C + 8 ? 2 : 4)].push(q);
  const meshes: THREE.InstancedMesh[] = [];
  for (const part of parts) {
    if (!part.length) continue;
    const m = new THREE.InstancedMesh(part[0].high ? whole : upper, mat, part.length);
    part.forEach((q, i) => {
      e.position.set(q.x, q.y, q.z); e.rotation.set(0, q.x * 3.1 + q.z, 0); e.scale.set(q.r, q.r * (0.86 + 0.2 * noise(q.x, q.z)), q.r); e.updateMatrix();
      m.setMatrixAt(i, e.matrix); m.setColorAt(i, c.setRGB(q.tint[0] * 0.165, q.tint[1] * (fine ? 0.285 : 0.255), q.tint[2] * 0.30));
    });
    m.name = 'CrownClumps'; m.receiveShadow = !phone; m.castShadow = !phone; if (part[0].high) m.customDepthMaterial = shade; m.computeBoundingSphere();
    group.add(m); meshes.push(m);
  }
  return { group, dispose() { whole.dispose(); upper.dispose(); mat.dispose(); shade.dispose(); for (const m of meshes) m.dispose(); } };
}

/** Where the clumps and crowns of the canopy stand: tops of the hills of leaves, in no order. `free` keeps them off the boughs. */
export function canopy(gap: number, reach: number, free: (x: number, z: number) => number, use: (x: number, z: number, d: number, k: number) => void): void {
  const r = seeded(8123), n = Math.ceil(reach / gap);
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const x = X + (i + (j % 2 ? 0.5 : 0) + (r() - 0.5) * 0.62) * gap, z = C - 14 + (j + (r() - 0.5) * 0.62) * gap * 0.92, k = r();
    if (Math.hypot((x - X) * 0.86, z - (C - 14)) > reach * 0.9) continue;
    const d = free(x, z);
    if (d < 1.6) continue;
    use(x, z, d, k);
  }
}
/** Where the hills rise above the boughs, 0..1. */
export const rises = (x: number, z: number): number => { const n = fbm(x * 0.03 + 90, z * 0.03 + 15); return Math.min(1, Math.max(0, (n - 0.5) * 6)); };
export { leavesAt };

/** A sprig: big leaves of the First Tree on one stalk, looking to +y. */
function sprig(n: number): THREE.BufferGeometry {
  const r = seeded(77), pos: number[] = [], nrm: number[] = [], lot: number[] = [], idx: number[] = [];
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + r() * 0.5, out = 0.10 + 0.34 * Math.sqrt(k / n), up = 0.95 - 0.75 * (k / n), l = 0.62 + r() * 0.26, w = l * 0.29, s = Math.sin(a), c = Math.cos(a), first = pos.length / 3, own = r();
    // foot, two sides, tip that hangs over
    for (const [t, e, h] of [[0, 0, 0], [0.42, -1, 0.10], [0.42, 1, 0.10], [1, 0, -0.10]] as const) { const q = out + l * t * 0.86, y = 0.10 + up * 0.25 + l * (h + up * 0.35 * t - 0.22 * t * t); pos.push(s * q + c * e * w, y, c * q - s * e * w); nrm.push(s * 0.55 + c * e * 0.25, 0.85, c * 0.55 - s * e * 0.25); lot.push(own, t); }
    idx.push(first, first + 1, first + 3, first, first + 3, first + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3)); g.setAttribute('aLot', new THREE.BufferAttribute(new Float32Array(lot), 2)); g.setIndex(idx);
  return g;
}
/** Sprigs all over the clumps in `list`: leaves one can see one by one, close to where people walk. */
export function createSprigs(list: readonly Clump[], per: number, fine: boolean): { mesh: THREE.InstancedMesh; dispose(): void } {
  const geo = sprig(fine ? 7 : 4), mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, side: THREE.DoubleSide }), r = seeded(6337), many = (c: Clump): number => Math.round(per * c.r * Math.max(c.r, 3) * (c.y > 30 ? 0.4 : 1)), n = list.reduce((q, c) => q + many(c), 0), mesh = new THREE.InstancedMesh(geo, mat, n), e = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), spin = new THREE.Quaternion(), c = new THREE.Color();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uClumpTime = townLight.time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aLot; varying vec2 vLot; uniform float uClumpTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLot = aLot; { vec3 o = instanceMatrix[3].xyz; float g = 0.6 + 0.4 * sin(uClumpTime * 0.5 + o.x * 0.12); transformed += (vec3(sin(uClumpTime * 1.9 + o.x + aLot.x * 9.0), 0.6 * sin(uClumpTime * 2.7 + o.z * 1.3 + aLot.x * 20.0), cos(uClumpTime * 1.7 + o.y * 1.1)) * 0.075 * aLot.y) * g; }');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLot;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= (0.62 + 0.62 * vLot.x) * mix(0.55, 1.1, vLot.y);')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
      // the sun shines through a leaf
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(1.15, 1.0, 0.5) * RECIPROCAL_PI * (0.30 + 0.55 * max(0.0, -dot(normal, directionalLights[0].direction)));
        #endif`);
  };
  mat.customProgramCacheKey = () => 'pv-crown-sprigs-1';
  let i = 0;
  for (const q of list) for (let k = many(q); k > 0; k--, i++) {
    const y = 1 - 2 * r(), a = r() * 6.283, s = Math.sqrt(1 - y * y);
    v.set(Math.cos(a) * s, y, Math.sin(a) * s);
    const lump = 0.80 + 0.24 * noise(v.x * 2.3 + 5 + q.x, v.z * 2.3 + v.y * 1.9);
    e.position.set(q.x + v.x * q.r * lump, q.y + v.y * q.r * lump * 0.72, q.z + v.z * q.r * lump);
    v.y = v.y * 0.8 + 0.35; e.quaternion.setFromUnitVectors(up, v.normalize()).multiply(spin.setFromAxisAngle(up, r() * 6.283));
    e.scale.setScalar((fine ? 1.05 : 1.6) * Math.min(1, 0.35 + q.r * 0.24) * (0.8 + r() * 0.5)); e.updateMatrix(); mesh.setMatrixAt(i, e.matrix);
    const m = r(), w = 0.85 * (0.72 + 0.42 * r()) * (0.62 + 0.42 * (y * 0.5 + 0.5)) * (fine ? 1 : 1.3); mesh.setColorAt(i, m < 0.52 ? c.setRGB(0.80 * w, 0.40 * w, 0.020 * w) : m < 0.76 ? c.setRGB(0.80 * w, 0.27 * w, 0.014 * w) : m < 0.93 ? c.setRGB(0.66 * w, 0.44 * w, 0.040 * w) : c.setRGB(0.70 * w, 0.15 * w, 0.014 * w));
  }
  mesh.name = 'CrownSprigs'; mesh.receiveShadow = true; mesh.computeBoundingSphere();
  return { mesh, dispose() { geo.dispose(); mat.dispose(); mesh.dispose(); } };
}

/** Single leaves: they lie on the bark, a little curled. */
export function createFallen(count: number, fine: boolean, where: (r: () => number) => { x: number; y: number; z: number; size: number } | null): { mesh: THREE.InstancedMesh; dispose(): void } {
  const r = seeded(5521), geo = new THREE.BufferGeometry(), pts: number[] = [], idx: number[] = [], rows = fine ? [[-0.5, 0, 0.05], [-0.18, 0.27, 0.02], [0.16, 0.24, 0.02], [0.5, 0.015, 0.09]] : [[-0.5, 0, 0.05], [0, 0.29, 0.015], [0.5, 0.015, 0.08]];
  for (const [x, w, y] of rows) pts.push(x, y + w * 0.34, -w, x, y * 0.6, 0, x, y + w * 0.34, w);
  for (let i = 0; i + 1 < rows.length; i++) for (const s of [0, 1]) { const a = i * 3 + s, b = a + 1, c = a + 3, d = a + 4; idx.push(a, b, d, a, d, c); }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }), spots: THREE.Matrix4[] = [], e = new THREE.Object3D(), k = fine ? 1 : 1.5;
  for (let i = 0; i < count; i++) {
    const p = where(r);
    if (!p) continue;
    e.position.set(p.x, p.y + 0.012 + r() * 0.02, p.z); e.rotation.set((r() - 0.5) * 0.7, r() * 6.283, (r() - 0.5) * 0.5, 'YXZ'); e.scale.setScalar(p.size); e.updateMatrix(); spots.push(e.matrix.clone());
  }
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length), c = new THREE.Color();
  spots.forEach((m, i) => { const q = r(), v = (0.5 + r() * 0.42) * k; mesh.setMatrixAt(i, m); mesh.setColorAt(i, q < 0.42 ? c.setRGB(0.80 * v, 0.38 * v, 0.018 * v) : q < 0.66 ? c.setRGB(0.80 * v, 0.215 * v, 0.012 * v) : q < 0.86 ? c.setRGB(0.66 * v, 0.42 * v, 0.030 * v) : c.setRGB(0.46 * v, 0.11 * v, 0.014 * v)); });
  mesh.name = 'CrownFallen'; mesh.receiveShadow = true; mesh.computeBoundingSphere();
  return { mesh, dispose() { geo.dispose(); mat.dispose(); mesh.dispose(); } };
}

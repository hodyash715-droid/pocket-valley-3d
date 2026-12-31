import * as THREE from 'three';
import { getQualityLevel, onQualityChange, type QualityLevel } from '../../rendering/quality';
import { ball, limb, paint, TAU } from '../dale/kit';
import type { Tone } from '../desert/structures';
import { leafBall } from '../jungle/structures';
import { townLight } from '../town/surfaces';
import { V, type TownBuilder } from '../town/craft';
import { OAK } from '../town/surfaces';
import { noise, seeded, X, Z } from './land';

/** What grows at the foot of the First Tree, and what has fallen from it: acorns as big as barrels, leaves as big as beds. */

/** Computers look at the simple version from afar: it keeps the deep colours there, and is bright only where nothing has photos. */
export const plantLook = { plain: false };
const deep = (b: TownBuilder): boolean => b.fine || !plantLook.plain;
const mul = (c: Tone, k: number): Tone => [c[0] * k, c[1] * k, c[2] * k];
const wood = (k = 1): { layer: number; metres: number; tint: Tone; weather: number } => ({ layer: OAK, metres: 1.2, tint: [1.10 * k, 0.86 * k, 0.60 * k], weather: 0.3 });

// ------------------------------------------------------------------------------------------------
// Flowers of the meadow: thousands of them, so they are drawn many at a time
// ------------------------------------------------------------------------------------------------

/** A tuft of flowers. kind 0: daisies with narrow petals; 1: five broad petals; 2: tall spikes. Petals take the colour of the plant. */
function flowerShape(kind: number, fine: boolean): THREE.BufferGeometry {
  const r = seeded(77 + kind), pos: number[] = [], nrm: number[] = [], part: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, n: THREE.Vector3, p: number, k: readonly [number, number, number]): void => { [a, b, c].forEach((v, i) => { pos.push(v.x, v.y, v.z); nrm.push(n.x, n.y, n.z); part.push(p, k[i]); }); };
  const up = V(0, 1, 0), heads = kind === 2 ? 3 : 6;
  // leaves at the foot
  for (let i = 0; i < (fine ? 9 : 5); i++) { const a = i * 2.4 + r(), l = 0.09 + r() * 0.09, o = V(Math.sin(a), 0, Math.cos(a)), e = V(o.z, 0, -o.x).multiplyScalar(0.022), m = o.clone().multiplyScalar(l * 0.55).add(V(0, l * 0.45, 0)); tri(V(0, 0, 0), m.clone().add(e), o.clone().multiplyScalar(l).add(V(0, l * 0.5, 0)), up, 0, [0.4, 0.8, 1]); tri(V(0, 0, 0), o.clone().multiplyScalar(l).add(V(0, l * 0.5, 0)), m.clone().sub(e), up, 0, [0.4, 1, 0.8]); }
  for (let h = 0; h < heads; h++) {
    const a = h * 2.4 + kind, q = h ? 0.06 + 0.13 * Math.sqrt(h / heads) : 0.02, tall = kind === 2 ? 0.55 + r() * 0.3 : 0.17 + r() * 0.13, top = V(Math.sin(a) * q * 1.3, tall, Math.cos(a) * q * 1.3), foot = V(Math.sin(a) * q * 0.4, 0, Math.cos(a) * q * 0.4), w = 0.0045, face = a + 1.2, e = V(Math.cos(face) * w, 0, Math.sin(face) * w);
    tri(foot.clone().sub(e), foot.clone().add(e), top, up, 0, [0.3, 0.3, 0.9]);
    if (kind === 2) {
      // a spike of little bells, pale at the tip
      const rows = fine ? 11 : 4;
      for (let i = 0; i < rows; i++) { const t = i / rows, y = tall * (0.42 + 0.60 * t), s = (fine ? 0.036 : 0.075) * (1.05 - 0.75 * t), m = fine ? 5 : 3; for (let j = 0; j < m; j++) { const b = (j / m) * TAU + i * 1.1, o = V(Math.sin(b), 0, Math.cos(b)), c = foot.clone().lerp(top, y / tall), side = V(o.z, 0, -o.x).multiplyScalar(s * 0.62), n = o.clone().add(V(0, 0.5, 0)).normalize(); tri(c.clone().add(V(0, s * 0.5, 0)), c.clone().addScaledVector(o, s).sub(side), c.clone().addScaledVector(o, s).add(side), n, 1, [0.75, 1 + t * 0.3, 1 + t * 0.3]); } }
      continue;
    }
    const lean = V(Math.sin(a) * 0.35 * (h ? 1 : 0), 1, Math.cos(a) * 0.35 * (h ? 1 : 0)).normalize(), s1 = V(lean.y, -lean.x, 0).normalize(), s2 = lean.clone().cross(s1), size = (kind ? 0.060 : 0.052) * (0.85 + r() * 0.35), petals = fine ? (kind ? 5 : 11) : kind ? 5 : 6, at = (b: number, q1: number, y: number): THREE.Vector3 => top.clone().addScaledVector(s1, Math.cos(b) * q1).addScaledVector(s2, Math.sin(b) * q1).addScaledVector(lean, y);
    for (let i = 0; i < petals; i++) { const b = (i / petals) * TAU, d = (kind ? 0.60 : 0.22) * (fine ? 1 : 1.25), p0 = at(b, 0.006, 0.002), l = at(b - d, size * 0.72, 0.006 * (kind ? 2 : 1)), m = at(b, size, kind ? 0.016 : 0.004), o = at(b + d, size * 0.72, 0.006 * (kind ? 2 : 1)); if (fine) { tri(p0, l, m, lean, 1, [0.72, 1, 1.08]); tri(p0, m, o, lean, 1, [0.72, 1.08, 1]); } else tri(p0, l, o, lean, 1, [0.8, 1, 1]); }
    const c = fine ? 6 : 4; for (let i = 0; i < c; i++) tri(at(0, 0, 0.013), at((i / c) * TAU, size * 0.30, 0.007), at(((i + 1) / c) * TAU, size * 0.30, 0.007), lean, 2, [1.1, 0.8, 0.8]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 2));
  g.computeBoundingSphere();
  return g;
}

export interface FlowerSpot { x: number; y: number; z: number; kind: number; size: number; tone: Tone }
export interface Flowers { group: THREE.Group; prepare(eye: THREE.Vector3): void; dispose(): void }

export function createFlowers(spots: readonly FlowerSpot[], fine: boolean, phone: boolean): Flowers {
  const group = new THREE.Group(), near = [0, 1, 2].map((k) => flowerShape(k, fine)), far = fine ? [0, 1, 2].map((k) => flowerShape(k, false)) : near;
  group.name = 'Flowers';
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSway = townLight.time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aPart; varying vec2 vPart; varying vec3 vPetal; uniform float uSway;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvPart = aPart; vPetal = instanceColor;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 o = instanceMatrix[3].xyz; float up = position.y; transformed.xz += vec2(0.8, 0.5) * up * up * (0.5 + 0.5 * sin(uSway * 1.3 + o.x * 0.35 + o.z * 0.22)) * 0.5 + vec2(sin(uSway * 2.9 + o.x * 9.0 + up * 4.0), cos(uSway * 2.6 + o.z * 9.0)) * up * 0.035; }');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPart; varying vec3 vPetal;')
      .replace('#include <color_fragment>', `diffuseColor.rgb = vPart.x < 0.5 ? ${fine ? 'mix(vec3(0.030, 0.075, 0.012), vec3(0.120, 0.230, 0.040), vPart.y)' : 'mix(vec3(0.12, 0.26, 0.06), vec3(0.32, 0.55, 0.14), vPart.y)'} : vPart.x < 1.5 ? vPetal * vPart.y : vec3(0.80, 0.47, 0.05) * vPart.y;`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => `pv-tree-flowers-${fine ? 1 : 0}`;
  const cells = new Map<string, FlowerSpot[]>(), side = phone ? 24 : 18;
  for (const s of spots) { const key = `${Math.floor(s.x / side)},${Math.floor(s.z / side)},${s.kind}`, of = cells.get(key) ?? []; cells.set(key, of); of.push(s); }
  const all: { mesh: THREE.InstancedMesh; kind: number; full: number }[] = [], e = new THREE.Object3D(), c = new THREE.Color(), r = seeded(9);
  for (const list of cells.values()) {
    const kind = list[0].kind, mesh = new THREE.InstancedMesh(far[kind], mat, list.length);
    list.forEach((s, i) => { e.position.set(s.x, s.y - 0.01, s.z); e.rotation.set((r() - 0.5) * 0.2, r() * TAU, (r() - 0.5) * 0.2); e.scale.setScalar(s.size); e.updateMatrix(); mesh.setMatrixAt(i, e.matrix); mesh.setColorAt(i, c.setRGB(...s.tone)); });
    mesh.name = 'Flowers';
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    all.push({ mesh, kind, full: list.length });
  }
  const share: Record<QualityLevel, number> = { ultra: 1, high: 0.85, medium: 0.65, low: 0.4 }, apply = (l: QualityLevel): void => { if (fine) for (const q of all) q.mesh.count = Math.round(q.full * share[l]); };
  apply(getQualityLevel());
  const forget = onQualityChange((_, l) => apply(l));
  return {
    group,
    prepare(eye) { for (const { mesh, kind } of all) { const b = mesh.boundingSphere!, away = eye.distanceTo(b.center) - b.radius; mesh.geometry = away < 9 ? near[kind] : far[kind]; mesh.visible = away < (phone ? 30 : 46); } },
    dispose() { forget(); for (const g of new Set([...near, ...far])) g.dispose(); mat.dispose(); for (const { mesh } of all) mesh.dispose(); },
  };
}

// ------------------------------------------------------------------------------------------------
// The lawn: short grass close by, so many blades that each is one triangle
// ------------------------------------------------------------------------------------------------

export interface Lawn { group: THREE.Group; prepare(eye: THREE.Vector3): void; press(elapsed: number, walkers: readonly { x: number; z: number }[]): void; dispose(): void }

/** `per` tufts on every square metre where `grows` says yes; they get shorter with distance until the painted ground takes over. */
export function* createLawn(land: { minX: number; maxX: number; minZ: number; maxZ: number }, per: number, grows: (x: number, z: number) => boolean, height: (x: number, z: number) => number): Generator<void, Lawn, void> {
  const group = new THREE.Group(), r = seeded(1207), pos: number[] = [], blade: number[] = [];
  group.name = 'Lawn';
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, q = 0.25 * Math.sqrt((i + 0.5) / 13), x = Math.sin(a) * q, z = Math.cos(a) * q, h = 0.13 + r() * 0.13, f = r() * TAU, w = 0.0085, lean = 0.03 + r() * 0.07, b = r() * TAU, own = r();
    pos.push(x - Math.cos(f) * w, 0, z - Math.sin(f) * w, x + Math.cos(f) * w, 0, z + Math.sin(f) * w, x + Math.sin(b) * lean, h, z + Math.cos(b) * lean);
    blade.push(0, own, 0, own, 1, own);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('aBlade', new THREE.Float32BufferAttribute(blade, 2));
  const time = { value: 0 }, eyeAt = { value: new THREE.Vector3() }, pressed = { value: Array.from({ length: 6 }, () => new THREE.Vector2(1e4, 1e4)) }, reach = { value: 30 };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uLawnTime: time, uLawnEye: eyeAt, uLawnPress: pressed, uLawnReach: reach });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aBlade; varying vec4 vBlade; uniform float uLawnTime; uniform vec3 uLawnEye; uniform vec2 uLawnPress[6]; uniform float uLawnReach;')
      .replace('#include <project_vertex>', `
        vec4 at = instanceMatrix * vec4(transformed, 1.0); vec3 root = instanceMatrix[3].xyz; float own = fract(root.x * 7.13 + root.z * 3.71 + aBlade.y), away = distance(root, uLawnEye), up = at.y - root.y;
        up *= 1.0 - smoothstep(0.55 + 0.35 * own, 0.70 + 0.35 * own, away / uLawnReach);
        for (int i = 0; i < 6; i++) { vec2 d = root.xz - uLawnPress[i]; float k = 1.0 - smoothstep(0.15, 0.6, length(d)); at.xz += normalize(d + 0.001) * k * up * 0.7; up *= 1.0 - 0.6 * k; }
        at.y = root.y + up; at.xz += (vec2(0.86, 0.5) * (0.10 + 0.30 * (0.5 + 0.5 * sin(uLawnTime * 1.1 + root.x * 0.33 + root.z * 0.21))) + vec2(sin(uLawnTime * 3.1 + own * 40.0), cos(uLawnTime * 2.7 + own * 31.0)) * 0.06) * aBlade.x * up;
        vBlade = vec4(aBlade.x, own, root.x, root.z);
        vec4 mvPosition = viewMatrix * at;
        gl_Position = projectionMatrix * mvPosition;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vBlade;')
      .replace('#include <color_fragment>', '{ float broad = 0.5 + 0.5 * sin(vBlade.z * 0.21 + sin(vBlade.w * 0.17) * 2.0) * sin(vBlade.w * 0.19 + 1.0); diffuseColor.rgb = mix(vec3(0.078, 0.140, 0.016), mix(vec3(0.165, 0.295, 0.034), vec3(0.300, 0.370, 0.052), broad * 0.6 + 0.4 * vBlade.y), smoothstep(0.0, 0.9, vBlade.x)) * (0.78 + 0.42 * vBlade.y); }')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
      .replace('#include <aomap_fragment>', 'float open = mix(0.45, 1.0, vBlade.x); reflectedLight.indirectDiffuse *= open; reflectedLight.directDiffuse *= mix(0.6, 1.0, open); reflectedLight.indirectSpecular *= open * 0.4; reflectedLight.directSpecular *= open * 0.4;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => 'pv-tree-lawn-1';
  const cells = new Map<string, THREE.Matrix4[]>(), e = new THREE.Object3D(), all: THREE.InstancedMesh[] = [], side = 10;
  for (let i = 0, n = (land.maxX - land.minX) * (land.maxZ - land.minZ) * per; i < n; i++) {
    const x = land.minX + r() * (land.maxX - land.minX), z = land.minZ + r() * (land.maxZ - land.minZ), s = 0.65 + r() * 0.4 + 0.5 * noise(x * 0.4 + 7, z * 0.4);
    if (i % 4000 === 3999) yield;
    if (!grows(x, z)) continue;
    const key = `${Math.floor(x / side)},${Math.floor(z / side)}`, of = cells.get(key) ?? [];
    cells.set(key, of);
    e.position.set(x, height(x, z) - 0.01, z); e.rotation.y = r() * TAU; e.scale.set(1, s, 1); e.updateMatrix();
    of.push(e.matrix.clone());
  }
  for (const list of cells.values()) {
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.name = 'Lawn';
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    all.push(mesh);
  }
  const REACH: Record<QualityLevel, number> = { ultra: 46, high: 36, medium: 27, low: 17 }, apply = (l: QualityLevel): void => { reach.value = REACH[l]; };
  apply(getQualityLevel());
  const forget = onQualityChange((_, l) => apply(l));
  return {
    group,
    prepare(eye) { eyeAt.value.copy(eye); for (const m of all) m.visible = eye.distanceTo(m.boundingSphere!.center) - m.boundingSphere!.radius < reach.value; },
    press(elapsed, walkers) { time.value = elapsed % 1000; pressed.value.forEach((v, i) => { const w = walkers[i]; if (w) v.set(w.x, w.z); else v.set(1e4, 1e4); }); },
    dispose() { forget(); geo.dispose(); mat.dispose(); for (const m of all) m.dispose(); },
  };
}

/** Colours of the meadow: neighbours mostly share one. */
const MEADOW: readonly Tone[] = [[0.86, 0.84, 0.76], [0.78, 0.22, 0.36], [0.85, 0.56, 0.06], [0.80, 0.42, 0.50], [0.42, 0.24, 0.66], [0.86, 0.84, 0.76], [0.80, 0.30, 0.10]];
const WARM: readonly Tone[] = [[0.82, 0.20, 0.34], [0.86, 0.58, 0.05], [0.84, 0.40, 0.46], [0.86, 0.80, 0.66], [0.82, 0.28, 0.06]];
export function flowerTone(x: number, z: number, own: number, warm: boolean): Tone {
  const list = warm ? WARM : MEADOW, k = Math.floor((noise(x * 0.09 + 11, z * 0.09 + 3) * 1.4 + (own < 0.3 ? own * 3 : 0)) * list.length) % list.length;
  return mul(list[k], 0.85 + own * 0.3);
}

// ------------------------------------------------------------------------------------------------
// Woods: round trees for the hills all round (and for phones close by), all in one draw
// ------------------------------------------------------------------------------------------------

export interface WoodSpot { x: number; y: number; z: number; high: number; gold: number }

export function createWoods(spots: readonly WoodSpot[], fine: boolean, phone: boolean): { group: THREE.Group; dispose(): void } {
  const r = seeded(31), make = (detail: number): THREE.BufferGeometry => {
  const pos: number[] = [], nrm: number[] = [], tone: number[] = [], put = (p: THREE.Vector3, n: THREE.Vector3, k: number, leaf: number): void => { pos.push(p.x, p.y, p.z); nrm.push(n.x, n.y, n.z); tone.push(k, leaf); };
  // one metre high: a stem and five clouds of leaves
  for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU, c = ((k + 1) / 5) * TAU, p = (q: number, w: number, y: number): THREE.Vector3 => V(Math.sin(q) * w, y, Math.cos(q) * w), n = (q: number): THREE.Vector3 => V(Math.sin(q), 0, Math.cos(q)); for (const [q, w, y] of [[a, 0.045, -0.06], [c, 0.045, -0.06], [c, 0.024, 0.46], [a, 0.045, -0.06], [c, 0.024, 0.46], [a, 0.024, 0.46]] as const) put(p(q, w, y), n(q), 1, 0); }
  const geo0 = new THREE.IcosahedronGeometry(1, detail).toNonIndexed().attributes.position, middle = V(0, 0.60, 0);
  for (const [x, y, z, q] of [[0, 0.76, 0, 0.23], [0.17, 0.60, 0.05, 0.21], [-0.15, 0.62, 0.10, 0.20], [-0.04, 0.60, -0.17, 0.21], [0.03, 0.50, 0.17, 0.20]] as const) for (let i = 0; i < geo0.count; i++) {
    const d = V(geo0.getX(i), geo0.getY(i), geo0.getZ(i)), w = q * (1 + 0.16 * Math.sin(d.x * 6 + x * 40) * Math.cos(d.z * 5 + y * 30) + 0.08 * Math.sin(d.y * 11 + z * 20)), p = V(x + d.x * w, y + d.y * w * 0.86, z + d.z * w);
    put(p, p.clone().sub(middle).multiply(V(1, 0.9, 1)).normalize().lerp(d, 0.55).normalize(), 0.55 + 0.75 * Math.min(1, Math.max(0, (p.y - 0.34) / 0.62)) + (r() - 0.5) * 0.10, 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('aTone', new THREE.Float32BufferAttribute(tone, 2));
  return geo;
  }, near = make(phone ? 0 : 1), rough = phone ? near : make(0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aTone; varying vec2 vTone; varying vec3 vOwnT; varying vec3 vLeafAt;').replace('#include <color_vertex>', '#include <color_vertex>\nvTone = aTone; vOwnT = instanceColor; vLeafAt = (instanceMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vTone; varying vec3 vOwnT; varying vec3 vLeafAt;\nfloat wdHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (vTone.y > 0.5) { vec3 lf = floor(vLeafAt * 1.9); normal = normalize(normal + (vec3(wdHash(lf), wdHash(lf + 17.0), wdHash(lf + 41.0)) - 0.5) * 0.9); }')
      .replace('#include <color_fragment>', `{ float px = length(fwidth(vLeafAt)), g = mix(wdHash(floor(vLeafAt * 2.6)) * 0.5 + wdHash(floor(vLeafAt * 5.4)) * 0.5, 0.5, smoothstep(0.10, 0.5, px)); diffuseColor.rgb = vTone.y > 0.5 ? vOwnT * vTone.x * (0.66 + 0.68 * g) : vec3(${fine ? '0.13, 0.085, 0.05' : '0.34, 0.23, 0.13'}); }`);
  };
  mat.customProgramCacheKey = () => `pv-tree-woods-${fine ? 1 : 0}`;
  // in slices round the tree, so that only those in view are drawn
  const group = new THREE.Group(), e = new THREE.Object3D(), c = new THREE.Color(), k = fine ? 1 : 2.0, parts = phone ? 4 : 10, slices: WoodSpot[][] = Array.from({ length: parts * 2 }, () => []), far = (s: WoodSpot): boolean => Math.hypot(s.x - X, s.z - Z) > 165, all: THREE.InstancedMesh[] = [];
  for (const s of spots) slices[Math.min(parts - 1, Math.floor(((Math.atan2(s.x - X, s.z - Z) + Math.PI) / TAU) * parts)) + (!phone && far(s) ? parts : 0)].push(s);
  for (const list of slices) {
    if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(!phone && far(list[0]) ? rough : near, mat, list.length);
    list.forEach((s, i) => { e.position.set(s.x, s.y, s.z); e.rotation.y = r() * TAU; e.scale.set(s.high * (0.95 + r() * 0.35), s.high, s.high * (0.95 + r() * 0.35)); e.updateMatrix(); mesh.setMatrixAt(i, e.matrix); const v = k * (0.8 + r() * 0.4); mesh.setColorAt(i, c.setRGB((0.115 + 0.170 * s.gold) * v, (0.180 + 0.055 * s.gold) * v, (0.032 + 0.004 * s.gold) * v)); });
    mesh.name = 'Woods';
    mesh.receiveShadow = !fine;
    mesh.computeBoundingSphere();
    group.add(mesh);
    all.push(mesh);
  }
  return { group, dispose() { near.dispose(); rough.dispose(); mat.dispose(); for (const m of all) m.dispose(); } };
}

// ------------------------------------------------------------------------------------------------
// Shrubs, saplings, and what fell from the tree
// ------------------------------------------------------------------------------------------------

const LEAF: Tone = [0.100, 0.200, 0.032];
/** A round bush; with `bloom` it is covered in flowers. */
/** A cloud of small pointed leaves round a dark middle. */
function clump(b: TownBuilder, at: THREE.Vector3, q: number, c: Tone): void {
  const r = b.rnd, n = 10, m = 6, k = b.fine ? 0.42 : 1, ph = r() * 9, on = (a: number, e: number): THREE.Vector3 => { const w = q * (0.88 + 0.10 * Math.sin(a * 3 + ph) * Math.cos(e * 2 + ph) + 0.06 * Math.sin(a * 5 + e * 4)); return V(at.x + Math.sin(a) * Math.cos(e) * w, at.y + Math.sin(e) * w * 0.86, at.z + Math.cos(a) * Math.cos(e) * w); };
  const put = (p: THREE.Vector3, o: THREE.Vector3, t: Tone): void => b.softVertex(p, o, 0, 0, t, 0.02, 0, ph, 1);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) { const p = on(((i + u) / n) * TAU, ((j + v) / m - 0.5) * Math.PI); put(p, p.clone().sub(at).normalize(), mul(c, k)); }
  for (let i = 0, count = Math.round(250 * Math.min(1.5, q) ** 1.5) + 50; i < count; i++) {
    const a = r() * TAU, e = Math.asin(-0.35 + r() * 1.35 > 1 ? 1 : -0.35 + r() * 1.35), p = on(a, e), out = p.clone().sub(at).normalize(), side = V(Math.cos(a), 0, -Math.sin(a)), down = side.clone().cross(out), turn = (r() - 0.5) * 2.4, along = down.multiplyScalar(Math.cos(turn)).addScaledVector(side, Math.sin(turn)).addScaledVector(out, 0.25 + r() * 0.75).normalize(), over = along.clone().cross(out).normalize(), long = 0.17 + r() * 0.10, wide = long * 0.28;
    p.addScaledVector(out, (r() - 0.35) * 0.10 * q);
    const tip = p.clone().addScaledVector(along, long), mid = p.clone().addScaledVector(along, long * 0.45), l = mid.clone().addScaledVector(over, wide).addScaledVector(out, 0.02), g = mid.clone().addScaledVector(over, -wide).addScaledVector(out, 0.02), v = (0.72 + r() * 0.55) * (0.72 + 0.42 * Math.max(0, out.y)), t: Tone = [c[0] * v * (1 + r() * 0.25), c[1] * v, c[2] * v], hot = mul(t, 1.28), up = out.clone().add(V(0, 0.45, 0)).normalize();
    for (const [w, s] of [[p, t], [l, t], [tip, hot], [p, t], [tip, hot], [g, t]] as const) put(w, up, s);
  }
}

export function bush(b: TownBuilder, s: number, bloom?: Tone): void {
  const r = b.rnd, k = 0.8 + r() * 0.45, own: Tone = [LEAF[0] * k * (0.8 + r() * 0.7), LEAF[1] * k, LEAF[2] * k];
  const balls: [number, number, number, number][] = [[0, 0.42 * s, 0, 0.62 * s]];
  for (let i = 0; i < (b.fine ? 3 : 1); i++) { const a = r() * TAU, q = s * (0.35 + r() * 0.2); balls.push([Math.sin(a) * q, s * (0.24 + r() * 0.12), Math.cos(a) * q, s * (0.34 + r() * 0.12)]); }
  if (b.fine) for (const [x, y, z, q] of balls) clump(b, V(x, y, z), q, own);
  else for (const [x, y, z, q] of balls) leafBall(b, V(x, y, z), q, 0.86, -1, b.fine || !deep(b) ? own : mul(own, 0.46));
  if (bloom) for (const [x, y, z, q] of balls) for (let i = 0; i < (b.fine ? 17 : 7) * q * 1.6; i++) {
    const a = r() * TAU, t = 0.05 + r() * 0.9, w = Math.sqrt(1 - t * t), n = V(Math.sin(a) * w, t, Math.cos(a) * w), p = V(x, y, z).addScaledVector(n, q * (b.fine ? 1.09 : 1.04)), c = mul(bloom, 0.8 + r() * 0.4);
    if (b.fine) { const u = V(n.y, -n.x, 0.01).normalize(), v = n.clone().cross(u); for (let j = 0; j < 5; j++) { const g = (j / 5) * TAU, d = u.clone().multiplyScalar(Math.cos(g)).addScaledVector(v, Math.sin(g)); b.leaf(p.clone().addScaledVector(d, 0.045), n.clone().addScaledVector(d, 0.35).normalize(), 0.085, c); } b.leaf(p.clone().addScaledVector(n, 0.02), n, 0.045, [0.85, 0.60, 0.10]); } else b.leaf(p, n, 0.20, mul(c, 1.0));
  }
}

/** Half the width of an oak leaf (1 long) at t from its stalk: lobes, broadest towards the tip. */
const lobes = (t: number): number => { const e = 0.05 + 0.25 * Math.sin(Math.PI * Math.min(1, t ** 1.25 * 1.02)) ** 0.8; return t > 0.985 ? 0.02 : e * (0.76 + 0.30 * Math.cos(t * 25 + 0.6)) * Math.min(1, (1 - t) * 7 + 0.25); };
export const GOLD_LEAF: Tone = [0.62, 0.34, 0.045], GREEN_LEAF: Tone = [0.24, 0.30, 0.045], RUST_LEAF: Tone = [0.42, 0.165, 0.035];
/** One leaf of the First Tree, as long as `long`, lying on the ground: veins, lobes, its edges turned up a little. */
export function oakLeaf(b: TownBuilder, long: number, c: Tone, curl = 0.10): void {
  const n = b.fine ? 56 : 14, m = b.fine ? 5 : 1, ph = b.rnd() * 6, bow = 0.6 + b.rnd() * 0.8, lit: Tone = deep(b) ? c : mul(c, 1.25);
  const at = (i: number, j: number): THREE.Vector3 => { const t = i / n, u = j / m, w = lobes(t) * long, rib = b.fine ? 0.012 * long * Math.exp(-((u * 3.4) ** 2)) : 0; return V(u * w, 0.03 + rib + long * curl * (bow * (t - 0.45) ** 2 * 1.5 + 0.55 * (u * w / (0.3 * long)) ** 2 * (0.7 + 0.5 * Math.sin(t * 9 + ph))) , (0.5 - t) * long * -1); };
  const tone = (i: number, j: number): Tone => { const t = i / n, u = Math.abs(j / m), vein = b.fine ? Math.max(Math.exp(-((u * 9) ** 2)), 0.6 * Math.exp(-((((t * 8 - u * 0.75) % 1 + 1) % 1 - 0.5) ** 2) * 90)) : 0, k = 0.80 + 0.28 * u + 0.14 * Math.sin(t * 7 + u * 5 + ph); return [lit[0] * (k + vein * 0.55), lit[1] * (k + vein * 0.60), lit[2] * (k + vein * 0.8)]; };
  for (let i = 0; i < n; i++) for (let j = -m; j < m; j++) {
    const p = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], q = [tone(i, j), tone(i + 1, j), tone(i + 1, j + 1), tone(i, j + 1)], nn = p[1].clone().sub(p[0]).cross(p[3].clone().sub(p[0])).normalize(); if (nn.y < 0) nn.negate();
    for (const k of [0, 1, 2, 0, 2, 3]) b.softVertex(p[k], nn, 0, 0, q[k], 0, 0, 0, 1);
  }
  b.wear(paint(mul(lit, 0.7), 0.8)); limb(b, [[0, at(0, 0).y + 0.03, -long * 0.42, 0.020 * long], [0, at(0, 0).y + 0.01, -long * 0.52, 0.016 * long], [0.05 * long, at(0, 0).y + 0.05 * long, -long * 0.68, 0.020 * long]], 6, 2);
}

/** An acorn `r` metres thick, standing on its tip at the origin; tilt it from outside. With `cup`, its cup is still on. */
export function giantAcorn(b: TownBuilder, r: number, cup: boolean, k = 1): void {
  const h = r * 2.7, n = b.fine ? 30 : 11, prof = (t: number): number => r * Math.min(1, Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, t * 1.9)) ** 2))) * (1 - 0.10 * t);
  b.wear({ layer: OAK, metres: 2.2, tint: deep(b) ? [1.75 * k, 1.02 * k, 0.46 * k] : [1.9 * k, 1.12 * k, 0.55 * k], weather: 0.06, rough: 0.62 });
  b.skin(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: (b.fine ? 14 : 6) + 1 }, (_v, j) => { const t = j / (b.fine ? 14 : 6), a = (i / n) * TAU, q = prof(t) * (1 + 0.006 * Math.cos(a * 9)); return V(Math.sin(a) * q, h * t * 0.86, Math.cos(a) * q); })), 0.5, 0.5);
  b.wear(paint([0.17, 0.10, 0.045], 0.7)).lathe(0, 0, [[0.001, -0.10 * r], [0.05 * r, -0.02 * r], [0.10 * r, 0.03 * r]], 8);
  if (!cup) { b.wear(paint([0.42, 0.29, 0.14], 0.9)).lathe(0, 0, [[r * 0.90, h * 0.86], [r * 0.62, h * 0.885], [0.001, h * 0.89]], n); return; }
  const y0 = h * 0.60, R = r * 1.10, cupR = (t: number): number => R * Math.sqrt(Math.max(0, 1 - Math.max(0, t - 0.10) ** 2 * 1.22)), high = r * 1.05;
  b.wear({ layer: OAK, metres: 0.9, tint: [0.80 * k, 0.60 * k, 0.40 * k], weather: 0.25 }).lathe(0, 0, [[r * 0.96, y0 + 0.02], [R, y0], ...Array.from({ length: b.fine ? 8 : 4 }, (_, i) => { const t = (i + 1) / (b.fine ? 8 : 4); return [Math.max(0.05 * r, cupR(t)), y0 + high * t] as [number, number]; })], n);
  if (b.fine) for (let row = 0; row < 8; row++) { const t = row / 8, q = cupR(t), m = Math.max(8, Math.round(26 * (q / R))); for (let i = 0; i < m; i++) { const a = ((i + (row % 2) / 2) / m) * TAU, o = V(Math.sin(a), 0, Math.cos(a)), e = V(o.z, 0, -o.x).multiplyScalar(0.62 * (TAU * q) / m), v = 0.7 + b.rnd() * 0.5, p = o.clone().multiplyScalar(q + 0.012 * r).add(V(0, y0 + high * t - 0.01, 0)), tip = o.clone().multiplyScalar(q + 0.075 * r).add(V(0, y0 + high * (t - 0.045), 0)), top = o.clone().multiplyScalar(cupR(Math.min(0.99, t + 0.17)) + 0.004).add(V(0, y0 + high * Math.min(0.99, t + 0.17), 0)), nn = o.clone().add(V(0, 0.5, 0)).normalize(); b.wear(paint(mul([0.225, 0.140, 0.066], v), 0.95)); for (const w of [tip, p.clone().add(e), top, tip, top, p.clone().sub(e)]) b.vertex(w, nn, 0, 0); } }
  b.wear(wood(0.7)); limb(b, [[0, y0 + high * 0.94, 0, 0.09 * r], [0.03 * r, y0 + high * 1.2, 0, 0.075 * r], [0.14 * r, y0 + high * 1.45, 0.02 * r, 0.09 * r]], 8, 2);
}
/** One that lies on its side, half sunk; its tip points to +z. */
export function fallenAcorn(b: TownBuilder, r: number, cup: boolean): void {
  b.within(new THREE.Matrix4().makeRotationX(-Math.PI / 2 + 0.03).setPosition(0, r * 0.74, r * 1.25), () => giantAcorn(b, r, cup, 0.85 + b.rnd() * 0.25));
}

/** A little oak out of a forgotten acorn: the split nut still lies at its foot. */
export function sapling(b: TownBuilder, h: number): void {
  const r = b.rnd, lean = (r() - 0.5) * 0.3, w = 0.022 + h * 0.012, at = (t: number): THREE.Vector3 => V(lean * t * t + 0.06 * Math.sin(t * 6), h * t, 0.05 * Math.sin(t * 8 + 1));
  b.wear(paint(deep(b) ? [0.150, 0.135, 0.050] : [0.36, 0.30, 0.13], 0.8)); limb(b, Array.from({ length: 6 }, (_, i) => { const p = at(i / 5); return [p.x, p.y - (i ? 0 : 0.1), p.z, w * (1 - 0.75 * (i / 5))] as [number, number, number, number]; }), 7, 2);
  const q = 0.13 + h * 0.03; for (const s of [-1, 1]) b.within(new THREE.Matrix4().makeRotationZ(s * 0.75).setPosition(s * q * 0.75, 0.02, 0), () => { b.wear(paint(deep(b) ? [0.36, 0.175, 0.050] : [0.62, 0.36, 0.15], 0.45)).lathe(0, 0, [[0.001, -q * 0.7], [q * 0.62, -q * 0.3], [q * 0.75, q * 0.3], [q * 0.45, q * 1.0], [0.001, q * 1.3]], 12); });
  const twigs = b.fine ? 16 : 7;
  for (let i = 0; i < twigs; i++) {
    const t = 0.34 + 0.66 * (i / (twigs - 1)), a = i * 2.4, p = at(t), long = h * (0.34 - 0.20 * t) + 0.08, e = p.clone().add(V(Math.sin(a) * long, long * 0.55, Math.cos(a) * long));
    b.wear(paint([0.13, 0.12, 0.045], 0.8)).pole(p, e, w * 0.35, w * 0.16, 5, false);
    // a bunch of lobed leaves at its end
    const m = b.fine ? 6 : 3; for (let j = 0; j < m; j++) { const g = a + (j - (m - 1) / 2) * 0.72 + (r() - 0.5) * 0.3, l = (0.23 + 0.055 * h) * (0.8 + r() * 0.4) * (b.fine ? 1 : 1.6), k = 0.75 + r() * 0.6, c: Tone = deep(b) ? [0.180 * k, 0.290 * k, 0.034 * k] : [0.34 * k, 0.54 * k, 0.10 * k], o = V(Math.sin(g), 0.15 + r() * 0.25, Math.cos(g)).normalize(), side = V(o.z, 0, -o.x).normalize(), nn = V(-o.x * 0.2, 1, -o.z * 0.2).normalize(), seg = b.fine ? 10 : 2, ph = r() * 6; for (let s = 0; s < seg; s++) { const f = (x: number, u: number): THREE.Vector3 => e.clone().addScaledVector(o, x * l).addScaledVector(side, u * (b.fine ? lobes(x) : 0.30 * Math.sin(Math.PI * (0.12 + 0.8 * x))) * l * 1.25).add(V(0, -0.35 * l * x * x, 0)), x0 = s / seg, x1 = (s + 1) / seg; for (const v of [f(x0, -1), f(x0, 1), f(x1, 1), f(x0, -1), f(x1, 1), f(x1, -1)]) b.softVertex(v, nn, 0, 0, mul(c, 0.8 + 0.4 * x0), 0.02 * x0, 0, ph, 1); } }
  }
}

/** Mushrooms at the foot of a root, in a family. */
export function mushrooms(b: TownBuilder, s: number): void {
  const n = b.fine ? 7 : 4, hue: Tone = b.rnd() < 0.5 ? [0.46, 0.175, 0.055] : [0.56, 0.40, 0.20];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, d = s * 0.55 * Math.sqrt(i / n), h = s * (0.75 - 0.45 * (i / n)) * (0.8 + b.rnd() * 0.4), q = h * 0.46, lean = 0.12;
    b.moved(Math.sin(a) * d, 0, Math.cos(a) * d, 0, () => { b.wear(paint([0.62, 0.54, 0.40], 0.85)); limb(b, [[0, -0.08, 0, h * 0.13], [Math.sin(a) * lean * h * 0.4, h * 0.5, Math.cos(a) * lean * h * 0.4, h * 0.085], [Math.sin(a) * lean * h, h * 0.92, Math.cos(a) * lean * h, h * 0.10]], 8, 2); b.moved(Math.sin(a) * lean * h, h * 0.86, Math.cos(a) * lean * h, 0, () => { b.wear(paint(mul(hue, (deep(b) ? 0.85 : 1.2) + b.rnd() * 0.3), 0.5)).lathe(0, 0, [[q, 0], [q * 1.02, q * 0.10], [q * 0.86, q * 0.36], [q * 0.52, q * 0.58], [0.001, q * 0.66]], 16); b.wear(paint([0.50, 0.41, 0.28], 0.95)).lathe(0, 0, [[0.001, q * 0.12], [q * 0.98, 0]], 16); if (b.fine) { b.wear(paint([0.70, 0.63, 0.50], 0.8)); for (let k = 0; k < 7; k++) { const g = k * 2.4, e = 0.25 + 0.6 * (k / 7), y = q * (0.64 - 0.60 * e * e); ball(b, Math.sin(g) * q * e, y + 0.004, Math.cos(g) * q * e, q * 0.075, 6, 0.5); } } }); });
  }
}

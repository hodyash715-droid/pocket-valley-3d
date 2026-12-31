import * as THREE from 'three';
import { getQualityLevel, onQualityChange, type QualityLevel } from '../rendering/quality';
import type { GrassPatchDefinition } from '../types/game';
import { noise, seeded } from './desert/land';

/** Tall grass where wild creatures hide beyond the valley, and loose tufts round it. It parts for whoever walks through. */

export interface TuftPlan {
  name: string;
  fine: boolean;
  phone: boolean;
  patches: readonly GrassPatchDefinition[];
  height(x: number, z: number): number;
  seed: number;
  /** Every fourth blade carries a feathery head. */
  plumes: boolean;
  /** Colours at the root, at the tip and of the feathery heads (GLSL). */
  root: string;
  tip: string;
  plume: string;
  /** Computers: metres at which the loose tufts are no longer drawn (else 62). */
  end?: number;
  loose: { count: number; land: { minX: number; maxX: number; minZ: number; maxZ: number }; size: [number, number]; grows(x: number, z: number): boolean };
}

function tuft(blades: number, seg: number, wide: number, plumes: boolean): THREE.BufferGeometry {
  const rnd = seeded(41), pos: number[] = [], nrm: number[] = [], dat: number[] = [], idx: number[] = [];
  for (let b = 0; b < blades; b++) {
    const a = b * 2.39996, spread = Math.sqrt((b + 0.5) / blades), x0 = Math.cos(a) * spread * 0.17, z0 = Math.sin(a) * spread * 0.17;
    const h = (0.66 + rnd() * 0.5) * (1.1 - spread * 0.3), lean = 0.10 + spread * 0.38 + rnd() * 0.16, plume = plumes && b % 4 === 0;
    const w = (0.009 + rnd() * 0.005) * wide, face = a + 1.57 + (rnd() - 0.5) * 1.4, own = rnd(), first = pos.length / 3;
    for (let s = 0; s <= seg; s++) {
      const t = s / seg, out = lean * t * t * h, cx = x0 + Math.cos(a) * out, cz = z0 + Math.sin(a) * out, cy = h * t * (1 - lean * 0.28 * t * t);
      const ww = plume && t > 0.6 ? w * 2.6 * Math.sin(Math.PI * Math.min(1, (t - 0.5) * 1.95)) + 0.002 : w * (1 - t * 0.88);
      for (const e of [-1, 1]) {
        pos.push(cx + Math.cos(face) * ww * e, cy, cz + Math.sin(face) * ww * e);
        nrm.push(Math.cos(a) * 0.5 + Math.cos(face) * e * 0.3, 0.8, Math.sin(a) * 0.5 + Math.sin(face) * e * 0.3);
        dat.push(t, own, plume ? 1 : 0);
      }
      if (s > 0) { const k = first + s * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute('aBlade', new THREE.BufferAttribute(new Float32Array(dat), 3));
  g.setIndex(idx);
  return g;
}

const SHARE: Record<QualityLevel, number> = { ultra: 1, high: 0.8, medium: 0.6, low: 0.35 };
const WALKERS = 6;

export interface Tufts {
  group: THREE.Group;
  prepare(eye: THREE.Vector3): void;
  press(elapsed: number, walkers: readonly { x: number; z: number }[], fight: { x: number; z: number } | null, dt: number): void;
  dispose(): void;
}

export function createTufts({ name, fine, phone, patches, height, seed, plumes, root, tip, plume, end = 62, loose }: TuftPlan): Tufts {
  const group = new THREE.Group();
  group.name = 'Tufts';
  const near = fine ? tuft(26, 5, 1, plumes) : tuft(phone ? 7 : 10, 2, 2.4, plumes), far = fine ? tuft(9, 2, 2.4, plumes) : near;
  const rnd = seeded(seed);
  const time = { value: 0 }, pressed = { value: Array.from({ length: WALKERS }, () => new THREE.Vector3(1e4, 1e4, 0)) }, fightAt = { value: new THREE.Vector3(1e4, 1e4, 0) };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uDryTime: time, uPressed: pressed, uFight: fightAt });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aBlade; varying vec4 vDry; uniform float uDryTime; uniform vec3 uPressed[${WALKERS}]; uniform vec3 uFight;`)
      .replace('#include <project_vertex>', `
        vec4 at = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        vec3 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float t = aBlade.x, up = at.y - root.y, own = fract(root.x * 7.13 + root.z * 3.71);
        float gust = sin(uDryTime * 1.1 + root.x * 0.33 + root.z * 0.21) * 0.5 + 0.5;
        vec2 bend = vec2(0.86, 0.5) * (0.04 + 0.15 * gust) + vec2(sin(uDryTime * 3.3 + own * 40.0 + aBlade.y * 6.0), cos(uDryTime * 2.9 + own * 31.0)) * 0.02;
        float down = 0.0;
        for (int i = 0; i < ${WALKERS}; i++) {
          vec2 d = root.xz - uPressed[i].xy;
          float k = 1.0 - smoothstep(0.25, 0.95, length(d));
          bend += normalize(d + vec2(0.001)) * k * 0.75;
          down = max(down, k * 0.6);
        }
        vec2 f = root.xz - uFight.xy;
        float k = (1.0 - smoothstep(3.0, 5.4, length(f) + own * 0.8)) * uFight.z;
        bend += (normalize(f + vec2(0.001)) + (vec2(own, fract(own * 7.0)) - 0.5) * 1.2) * k * 0.9;
        down = max(down, k * 0.82);
        at.xz += bend * t * t * up;
        at.y -= up * down * t * 0.9;
        vDry = vec4(t, aBlade.y, own, aBlade.z);
        vec4 mvPosition = viewMatrix * at;
        gl_Position = projectionMatrix * mvPosition;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vDry;')
      .replace('#include <color_fragment>', `
        {
          vec3 straw = mix(${root}, ${tip}, smoothstep(0.0, 0.75, vDry.x));
          straw = mix(straw, straw * vec3(0.72, 0.88, 0.6), step(0.78, vDry.z) * (1.0 - vDry.x * 0.6));
          straw = mix(straw, ${plume}, vDry.w * smoothstep(0.55, 0.75, vDry.x));
          diffuseColor.rgb = straw * (0.74 + 0.5 * vDry.y);
        }`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
      .replace('#include <aomap_fragment>', `
        {
          float open = mix(0.36, 1.0, smoothstep(0.0, 0.55, vDry.x));
          reflectedLight.indirectDiffuse *= open;
          reflectedLight.indirectSpecular *= open * open * 0.5;
          reflectedLight.directDiffuse *= mix(0.45, 1.0, open);
          reflectedLight.directSpecular *= open * 0.5;
        }`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => `pv-tufts-${name}-${fine ? 1 : 0}`;

  const all: { mesh: THREE.InstancedMesh; full: number; patch: boolean }[] = [];
  const field = (spots: THREE.Matrix4[], patch: boolean): void => {
    if (!spots.length) return;
    const mesh = new THREE.InstancedMesh(far, mat, spots.length);
    spots.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.name = 'Tufts';
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    all.push({ mesh, full: spots.length, patch });
  };
  const e = new THREE.Object3D();
  const spot = (x: number, z: number, s: number): THREE.Matrix4 => {
    e.position.set(x, height(x, z) - 0.03, z);
    e.rotation.set((rnd() - 0.5) * 0.2, rnd() * 6.283, (rnd() - 0.5) * 0.2);
    e.scale.set(s * (0.9 + rnd() * 0.3), s, s * (0.9 + rnd() * 0.3));
    e.updateMatrix();
    return e.matrix.clone();
  };
  const per = fine ? 17 : phone ? 5 : 8;
  for (const p of patches) {
    const spots: THREE.Matrix4[] = [], n = Math.round(p.w * p.d * per);
    for (let i = 0; i < n; i++) {
      const x = p.x + (rnd() - 0.5) * (p.w + 0.9), z = p.z + (rnd() - 0.5) * (p.d + 0.9);
      const edge = Math.min(p.w / 2 + 0.45 - Math.abs(x - p.x), p.d / 2 + 0.45 - Math.abs(z - p.z)), lumps = noise(x * 0.9 + 4, z * 0.9);
      if (rnd() > 0.4 + lumps || rnd() > 0.25 + edge * 1.3) continue;
      spots.push(spot(x, z, (0.72 + lumps * 0.5 + rnd() * 0.2) * Math.min(1, 0.6 + edge * 0.5)));
    }
    field(spots, true);
  }
  const parts = new Map<string, THREE.Matrix4[]>();
  const { land } = loose;
  for (let i = 0; i < loose.count; i++) {
    const x = land.minX + rnd() * (land.maxX - land.minX), z = land.minZ + rnd() * (land.maxZ - land.minZ);
    if (!loose.grows(x, z)) continue;
    const key = `${Math.floor(x / 20)},${Math.floor(z / 20)}`, of = parts.get(key) ?? [];
    parts.set(key, of);
    of.push(spot(x, z, loose.size[0] + rnd() * loose.size[1]));
  }
  for (const p of parts.values()) field(p, false);

  const apply = (l: QualityLevel): void => { if (fine) for (const { mesh, full } of all) mesh.count = Math.round(full * SHARE[l]); };
  apply(getQualityLevel());
  const forget = onQualityChange((_, l) => apply(l));
  return {
    group,
    prepare(eye) {
      for (const { mesh, patch } of all) {
        const b = mesh.boundingSphere!, away = eye.distanceTo(b.center) - b.radius;
        mesh.geometry = away < (mesh.geometry === near ? 14.5 : 13) ? near : far;
        mesh.visible = patch ? away < (phone ? 50 : 160) : away < (phone ? 26 : end);
      }
    },
    press(elapsed, walkers, fight, dt) {
      time.value = elapsed % 1000;
      pressed.value.forEach((v, i) => { const w = walkers[i]; if (w) v.set(w.x, w.z, 0); else v.set(1e4, 1e4, 0); });
      const f = fightAt.value;
      if (fight) {
        if (f.z < 0.02) f.set(fight.x, fight.z, 0.02);
        f.x += (fight.x - f.x) * Math.min(1, dt * 2);
        f.y += (fight.z - f.y) * Math.min(1, dt * 2);
        f.z += (1 - f.z) * Math.min(1, dt * 3);
      } else f.z *= Math.max(0, 1 - dt * 0.8);
    },
    dispose() {
      forget();
      near.dispose();
      if (far !== near) far.dispose();
      mat.dispose();
      for (const { mesh } of all) mesh.dispose();
    },
  };
}

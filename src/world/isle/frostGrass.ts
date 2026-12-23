import * as THREE from 'three';
import { getQualityLevel, onQualityChange, type QualityLevel } from '../../rendering/quality';
import { awayFromPaths, GRASS_PATCHES, inland, isleHeight, noise, seeded } from './land';
import { isleLight, STRAW_ALPHA } from './snow';

/**
 * Dead winter grass on Frostveil Isle (computers only): straw-coloured tufts stiff with hoarfrost, tall
 * and close where wild creatures hide, a few loose tufts elsewhere. It bends away from whoever walks
 * through and lies down round a fight.
 */

/** One tuft: thin curved blades leaning out from the middle; a third of them carry a seed head.
 *  The light version for a distance has a third of the blades, wider and with fewer bends. */
function tuftGeometry(light: boolean): THREE.BufferGeometry {
  const BLADES = light ? 8 : 22;
  const SEG = light ? 2 : 4;
  const WIDE = light ? 2.2 : 1;
  const rnd = seeded(99);
  const pos: number[] = [];
  const nrm: number[] = [];
  const dat: number[] = []; // height along the blade 0..1, own number, seed head
  const idx: number[] = [];
  for (let b = 0; b < BLADES; b++) {
    const a = (b / BLADES) * Math.PI * 2 * 2.618, spread = Math.sqrt((b + 0.5) / BLADES);
    const x0 = Math.cos(a) * spread * 0.15, z0 = Math.sin(a) * spread * 0.15;
    const h = (0.62 + rnd() * 0.5) * (1.08 - spread * 0.3);
    const lean = 0.12 + spread * 0.42 + rnd() * 0.16;
    const head = b % 3 === 0;
    const w = (head ? 0.0055 : 0.0085 + rnd() * 0.004) * WIDE;
    const face = a + 1.57 + (rnd() - 0.5) * 1.4;
    const own = rnd();
    const first = pos.length / 3;
    for (let s = 0; s <= SEG; s++) {
      const t = s / SEG;
      const out = lean * t * t * h;
      const cx = x0 + Math.cos(a) * out, cz = z0 + Math.sin(a) * out, cy = h * t * (1 - lean * 0.28 * t * t);
      let ww = w * (1 - t * 0.86);
      if (head && s === SEG) ww = 0.003;
      for (const e of [-1, 1]) {
        pos.push(cx + Math.cos(face) * ww * e, cy, cz + Math.sin(face) * ww * e);
        nrm.push(Math.cos(a) * 0.5 + Math.cos(face) * e * 0.35, 0.75, Math.sin(a) * 0.5 + Math.sin(face) * e * 0.35);
        dat.push(t, own, 0);
      }
      if (s > 0) {
        const k = first + s * 2;
        idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
      }
    }
    if (!head) continue;
    // feathery head: two crossed slim diamonds along the tip
    const tip = [x0 + Math.cos(a) * lean * h, h * (1 - lean * 0.28), z0 + Math.sin(a) * lean * h];
    for (const turn of light ? [0] : [0, Math.PI / 2]) {
      const k = pos.length / 3;
      const dx = Math.cos(face + turn), dz = Math.sin(face + turn);
      for (const [up, side, t] of [[-0.10, 0, 0.88], [0.0, 0.017 * WIDE, 0.96], [0.0, -0.017 * WIDE, 0.96], [0.11, 0, 1]] as const) {
        pos.push(tip[0] + dx * side + Math.cos(a) * up * lean * 1.4, tip[1] + up, tip[2] + dz * side + Math.sin(a) * up * lean * 1.4);
        nrm.push(Math.cos(a) * 0.4, 0.8, Math.sin(a) * 0.4);
        dat.push(t, own, 1);
      }
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute('aBlade', new THREE.BufferAttribute(new Float32Array(dat), 3));
  g.setIndex(idx);
  return g;
}

const SHARE: Record<QualityLevel, number> = { ultra: 1, high: 0.75, medium: 0.5, low: 0.3 };
const WALKERS = 10;
/** Loose tufts are drawn in squares this wide. */
const CELL = 13;
/** Metres at which tufts switch to the light version, and at which loose ones end. */
const FINE = 13, LOOSE_END = 62;

export interface FrostGrass {
  group: THREE.Group;
  /** Call once a frame with the final camera. */
  prepare(eye: THREE.Vector3): void;
  /** Who presses the grass down: the hero and the creatures, and a fight with its reach. */
  press(walkers: readonly { x: number; z: number }[], fight: { x: number; z: number } | null, dt: number): void;
  dispose(): void;
}

export function createFrostGrass(): FrostGrass {
  const group = new THREE.Group();
  group.name = 'IsleGrass';
  const fine = tuftGeometry(false), light = tuftGeometry(true);
  const rnd = seeded(515);
  const press = { value: Array.from({ length: WALKERS }, () => new THREE.Vector3(1e4, 1e4, 0)) };
  const fightAt = { value: new THREE.Vector3(1e4, 1e4, 0) };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uIsleTime: isleLight.time, uPressed: press, uFight: fightAt, uAurora: isleLight.aurora });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aBlade; varying vec4 vStraw;
        uniform float uIsleTime; uniform vec3 uPressed[${WALKERS}]; uniform vec3 uFight;`)
      .replace('#include <project_vertex>', `
        vec4 at = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        vec3 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float t = aBlade.x, up = at.y - root.y;
        float own = fract(root.x * 7.13 + root.z * 3.71);
        float gust = sin(uIsleTime * 1.3 + root.x * 0.35 + root.z * 0.22) * 0.5 + 0.5;
        vec2 bend = vec2(0.82, 0.57) * (0.03 + 0.12 * gust) + vec2(sin(uIsleTime * 3.7 + own * 40.0 + aBlade.y * 6.0), cos(uIsleTime * 3.1 + own * 31.0)) * 0.018;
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
        vStraw = vec4(t, aBlade.y, own, aBlade.z);
        vec4 mvPosition = viewMatrix * at;
        gl_Position = projectionMatrix * mvPosition;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vStraw; uniform vec3 uAurora;')
      .replace('#include <color_fragment>', `
        {
          vec3 straw = mix(vec3(0.175, 0.125, 0.075), vec3(0.42, 0.315, 0.175), smoothstep(0.0, 0.7, vStraw.x));
          straw *= 0.72 + 0.55 * vStraw.y;
          straw = mix(straw, vec3(0.36, 0.235, 0.135), vStraw.w * 0.6);
          float rime = smoothstep(0.25, 1.0, vStraw.x + (vStraw.y - 0.5) * 0.7 + (vStraw.z - 0.5) * 0.4) * 0.55;
          straw = mix(straw, vec3(0.54, 0.59, 0.66), max(rime, vStraw.w * 0.35));
          diffuseColor.rgb = mix(vec3(0.48, 0.53, 0.60), straw, smoothstep(0.02, 0.13, vStraw.x));
        }`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
      .replace('#include <aomap_fragment>', `
        {
          float open = mix(0.34, 1.0, smoothstep(0.0, 0.55, vStraw.x));
          reflectedLight.indirectDiffuse *= open;
          reflectedLight.indirectSpecular *= open * open * 0.6;
          reflectedLight.directDiffuse *= mix(0.45, 1.0, open);
          reflectedLight.directSpecular *= open * 0.6;
          reflectedLight.indirectDiffuse += uAurora * 0.7 * BRDF_Lambert(diffuseColor.rgb) * open;
        }`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\ngl_FragColor.a = ${STRAW_ALPHA.toFixed(2)};`);
  };
  mat.customProgramCacheKey = () => 'pv-isle-grass-1';

  const all: { mesh: THREE.InstancedMesh; full: number }[] = [];
  const field = (spots: THREE.Matrix4[]): void => {
    const mesh = new THREE.InstancedMesh(light, mat, spots.length);
    spots.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.name = 'IsleGrass';
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    all.push({ mesh, full: spots.length });
  };
  const e = new THREE.Object3D();
  const spot = (x: number, z: number, s: number): THREE.Matrix4 => {
    e.position.set(x, isleHeight(x, z) - 0.03, z);
    e.rotation.set((rnd() - 0.5) * 0.2, rnd() * 6.283, (rnd() - 0.5) * 0.2);
    e.scale.set(s * (0.9 + rnd() * 0.3), s, s * (0.9 + rnd() * 0.3));
    e.updateMatrix();
    return e.matrix.clone();
  };
  for (const p of GRASS_PATCHES) {
    const spots: THREE.Matrix4[] = [];
    const n = Math.round(p.w * p.d * 17);
    for (let i = 0; i < n; i++) {
      const x = p.x + (rnd() - 0.5) * (p.w + 0.9), z = p.z + (rnd() - 0.5) * (p.d + 0.9);
      const edge = Math.min(p.w / 2 + 0.45 - Math.abs(x - p.x), p.d / 2 + 0.45 - Math.abs(z - p.z));
      const lumps = noise(x * 0.9 + 4, z * 0.9);
      if (rnd() > 0.35 + lumps * 1.0 || rnd() > 0.25 + edge * 1.3) continue;
      spots.push(spot(x, z, (0.62 + lumps * 0.55 + rnd() * 0.2) * Math.min(1, 0.6 + edge * 0.5)));
    }
    field(spots);
  }
  // loose tufts in the lee of drifts, thicker in some places
  const parts = new Map<string, THREE.Matrix4[]>();
  for (let i = 0; i < 5200; i++) {
    const x = (rnd() - 0.5) * 104, z = 410 + (rnd() - 0.5) * 100;
    if (awayFromPaths(x, z) < 0.25 && Math.abs(x) < 14) continue; // the harbour, the road and the hall stay swept
    if (inland(x, z) < 2.4 || noise(x * 0.16 + 77, z * 0.16) + noise(x * 0.7, z * 0.7) * 0.35 < 0.86) continue;
    const cell = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    const of = parts.get(cell) ?? [];
    parts.set(cell, of);
    of.push(spot(x, z, 0.30 + rnd() * 0.42));
  }
  for (const p of parts.values()) field(p);

  const apply = (level: QualityLevel): void => {
    for (const { mesh, full } of all) mesh.count = Math.round(full * SHARE[level]);
  };
  apply(getQualityLevel());
  const forget = onQualityChange((_, level) => apply(level));

  return {
    group,
    prepare(eye) {
      all.forEach(({ mesh }, i) => {
        const b = mesh.boundingSphere!;
        const away = Math.hypot(eye.x - b.center.x, eye.y - b.center.y, eye.z - b.center.z) - b.radius;
        // two limits, so that a patch on the line does not switch to and fro
        const near = away < (mesh.geometry === fine ? FINE + 1.5 : FINE);
        mesh.geometry = near ? fine : light;
        mesh.visible = i < GRASS_PATCHES.length || away < LOOSE_END;
      });
    },
    press(walkers, fight, dt) {
      press.value.forEach((v, i) => {
        const w = walkers[i];
        if (w) v.set(w.x, w.z, 0);
        else v.set(1e4, 1e4, 0);
      });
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
      fine.dispose();
      light.dispose();
      mat.dispose();
      for (const { mesh } of all) mesh.dispose();
    },
  };
}

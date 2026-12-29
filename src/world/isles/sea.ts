import * as THREE from 'three';
import { GROTTO_POOL, ISLES } from '../../data/isles';
import { createRealisticWaterMaterial, registerWaterArea } from '../../rendering/realisticWater';
import { gridLines, islesLight } from './ground';
import { islesHeight, LAND, SEA } from './land';

/** The lagoon and the sea round the Coral Isles, to the horizon, and the still pool in the grotto. */

function surface(cell: number, grow: number, beyond: number): THREE.BufferGeometry {
  const xs = gridLines(LAND.minX, LAND.maxX, cell, grow, beyond), zs = gridLines(LAND.minZ, LAND.maxZ, cell, grow, beyond), nx = xs.length, nz = zs.length;
  const pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), nrm = new Float32Array(nx * nz * 3), deep = new Float32Array(nx * nz), idx: number[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, far = Math.max(Math.abs(xs[i] - ISLES.x), Math.abs(zs[j] - ISLES.z)) > 340;
    deep[k] = far ? 9 : SEA - islesHeight(xs[i], zs[j]);
    pos.set([xs[i], 0, zs[j]], k * 3);
    nrm[k * 3 + 1] = 1;
    // the bed falls about one metre in seven: depth tells how far away the shore is
    uv[k * 2] = Math.min(60, deep[k] * 7.4);
  }
  for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    if (Math.max(deep[a], deep[b], deep[c], deep[d]) < -0.25) continue; // dry land
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Phones and the classic look: clear green shallows, blue depths, and foam that comes and goes. */
function plainSea(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.16, metalness: 0.1, transparent: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTide = islesLight.time;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vShore; varying vec2 vAtSea;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShore = uv.x; vAtSea = (modelMatrix * vec4(position, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vShore; varying vec2 vAtSea; uniform float uTide;')
      .replace('#include <map_fragment>', `
        {
          float wob = sin(vAtSea.x * 0.7 + uTide * 0.8) * sin(vAtSea.y * 0.6 - uTide * 0.6);
          vec3 c = mix(vec3(0.42, 0.78, 0.66), vec3(0.055, 0.50, 0.56), smoothstep(0.0, 9.0, vShore));
          c = mix(c, vec3(0.018, 0.150, 0.330), smoothstep(8.0, 34.0, vShore));
          float reef = smoothstep(0.35, 0.75, sin(vAtSea.x * 0.19 + 1.3 * sin(vAtSea.y * 0.13)) * sin(vAtSea.y * 0.23 + 1.1 * sin(vAtSea.x * 0.11)));
          c = mix(c, c * vec3(0.42, 0.62, 0.66), reef * smoothstep(3.0, 8.0, vShore) * (1.0 - smoothstep(26.0, 40.0, vShore)));
          c *= 1.0 + 0.05 * wob;
          float edge = 0.55 + 0.35 * sin(uTide * 0.9 + vAtSea.x * 0.35 + vAtSea.y * 0.2);
          float foam = (1.0 - smoothstep(edge, edge + 0.35, vShore)) + 0.45 * (1.0 - smoothstep(0.0, 0.22, abs(vShore - edge - 1.3 - 0.3 * wob)));
          c = mix(c, vec3(0.92, 0.97, 0.95), min(1.0, foam) * 0.85);
          diffuseColor.rgb = c;
          diffuseColor.a = max(mix(0.45, 1.0, smoothstep(0.0, 6.0, vShore)), min(1.0, foam) * 0.9);
        }`)
      .replace('#include <normal_fragment_maps>', '{ vec2 q = vAtSea; vec2 s = vec2(sin(q.x * 1.7 + q.y * 0.6 + uTide * 1.3), sin(q.y * 1.9 - q.x * 0.5 + uTide * 1.1)) * 0.05; normal = normalize((viewMatrix * vec4(s.x, 1.0, s.y, 0.0)).xyz); }');
  };
  mat.customProgramCacheKey = () => 'pv-isles-sea-plain-1';
  return mat;
}

export function createSea(fine: boolean, phone: boolean): { group: THREE.Group; applyCave(k: number): void; dispose(): void } {
  const group = new THREE.Group();
  group.name = 'IslesSea';
  const geo = surface(fine ? 1.5 : phone ? 3 : 2.2, fine ? 1.075 : 1.3, fine ? 780 : 240);
  let sea: THREE.Material, still: THREE.Material;
  if (fine) {
    const a = createRealisticWaterMaterial(new THREE.Vector3(0.4, 0.8, 0.3), 'lagoon'), b = createRealisticWaterMaterial(new THREE.Vector3(0.4, 0.8, 0.3), 'mere');
    a.uniforms.uCenter.value.set(ISLES.x, ISLES.z);
    b.uniforms.uCenter.value.set(GROTTO_POOL.x, GROTTO_POOL.z);
    registerWaterArea({ box: new THREE.Box3(new THREE.Vector3(ISLES.x - 260, -0.4, -26), new THREE.Vector3(ISLES.x + 260, 0.2, 280)), mat: a });
    registerWaterArea({ box: new THREE.Box3(new THREE.Vector3(GROTTO_POOL.x - GROTTO_POOL.w / 2, -0.4, GROTTO_POOL.z - GROTTO_POOL.d / 2), new THREE.Vector3(GROTTO_POOL.x + GROTTO_POOL.w / 2, 0.2, GROTTO_POOL.z + GROTTO_POOL.d / 2)), mat: b });
    sea = a;
    still = b;
  } else {
    sea = plainSea();
    still = new THREE.MeshStandardMaterial({ color: 0x1c7f96, emissive: 0x06303c, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.88 });
  }
  const water = new THREE.Mesh(geo, sea);
  water.name = 'Lagoon';
  water.position.y = SEA;
  water.receiveShadow = !fine;
  water.renderOrder = 2;
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 48), still);
  pool.name = 'StillPool';
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(GROTTO_POOL.w * 0.56, GROTTO_POOL.d * 0.56, 1);
  pool.position.set(GROTTO_POOL.x, -0.13, GROTTO_POOL.z);
  pool.renderOrder = 2;
  group.add(water, pool);
  return {
    group,
    applyCave(k) { pool.visible = k > 0.02; },
    dispose() {
      geo.dispose();
      pool.geometry.dispose();
      sea.dispose();
      still.dispose();
    },
  };
}

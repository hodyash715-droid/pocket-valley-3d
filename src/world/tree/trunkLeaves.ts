import * as THREE from 'three';
import { townLight } from '../town/surfaces';
import { noise, seeded, smooth, Z } from './land';
import { BOUGHS, limbCurve, TWIGS, twigLimb } from './trunkWood';

/**
 * The crown as one sees it from the ground: heaps of leaves round the ends of the boughs, golden where the sun shines
 * through them, with sky between. One mesh of cards; every card shows a twig with some thirty leaves.
 */

const SIZE = 512;
/** Four twigs full of leaves, drawn once. Transparent spots carry the colour of the leaves, so that small copies stay clean. */
function twigPicture(): THREE.DataTexture {
  const canvas = document.createElement('canvas'), rnd = seeded(77);
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d', { willReadFrequently: true })!, h = SIZE / 2;
  for (let q = 0; q < 4; q++) {
    c.save();
    c.beginPath(); c.rect((q % 2) * h, (q >> 1) * h, h, h); c.clip();
    c.translate((q % 2) * h + h / 2, (q >> 1) * h + h / 2);
    const n = 40;
    c.shadowColor = 'rgba(38, 44, 4, 0.75)'; c.shadowBlur = 9; c.shadowOffsetY = 5;
    for (let i = n - 1; i >= 0; i--) {
      const a = i * 2.39996 + q, r = Math.sqrt((i + 0.4) / n) * h * 0.40, x = Math.cos(a) * r * (0.92 + rnd() * 0.2), y = Math.sin(a) * r * (0.92 + rnd() * 0.2);
      const size = h * (0.078 + rnd() * 0.046), top = i / n, l = 0.50 + 0.42 * rnd() + 0.12 * (1 - top), warm = rnd();
      c.save();
      c.translate(x, y);
      c.rotate(a + Math.PI / 2 + (rnd() - 0.5) * 1.7);
      const g = c.createLinearGradient(-size, 0, size, 0), tone = (k: number): string => `rgb(${Math.round(255 * Math.min(1, l * k * (0.86 + 0.14 * warm)))},${Math.round(235 * Math.min(1, l * k))},${Math.round(150 * Math.min(1, l * k * (1 - 0.3 * warm)))})`;
      g.addColorStop(0, tone(0.80)); g.addColorStop(0.49, tone(0.94)); g.addColorStop(0.51, tone(1.10)); g.addColorStop(1, tone(0.98));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, -size * 1.45);
      c.bezierCurveTo(size * 0.95, -size * 0.55, size * 0.72, size * 0.75, 0, size * 1.15);
      c.bezierCurveTo(-size * 0.72, size * 0.75, -size * 0.95, -size * 0.55, 0, -size * 1.45);
      c.fill();
      c.restore();
    }
    c.restore();
  }
  const px = c.getImageData(0, 0, SIZE, SIZE).data, data = new Uint8Array(px.length);
  for (let i = 0; i < px.length; i += 4) {
    const bare = px[i + 3] < 8;
    data[i] = bare ? 178 : px[i]; data[i + 1] = bare ? 172 : px[i + 1]; data[i + 2] = bare ? 98 : px[i + 2]; data[i + 3] = px[i + 3];
  }
  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function leafMaterial(map: THREE.Texture, fine: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.8, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.45 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTownTime = townLight.time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLeaf; varying vec4 vLeaf; varying vec3 vLeafAt; uniform float uTownTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = aLeaf; vLeafAt = position;\ntransformed += vec3(1.0, 0.35, 0.6) * sin(uTownTime * 0.9 + aLeaf.w * 40.0 + position.x * 0.06) * 0.16 * aLeaf.z;')
      // the haze of a phone is close: the crown of this tree must not turn blue in it
      .replace('#include <fog_vertex>', `#include <fog_vertex>\n#ifdef USE_FOG\n  vFogDepth *= ${fine ? '1.0' : '0.6'};\n#endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vLeaf; varying vec3 vLeafAt; float leafThin;')
      .replace('#include <map_fragment>', `
        {
          vec4 t = texture2D(map, vMapUv);
          vec2 e = fwidth(vMapUv) * ${SIZE.toFixed(1)};
          t.a *= 1.0 + 0.20 * max(0.0, log2(max(e.x, e.y))); // small copies lose their thin leaves: give them back
          float g = vLeaf.y;
          vec3 c = mix(vec3(0.130, 0.170, 0.014), vec3(0.460, 0.400, 0.028), smoothstep(0.10, 0.62, g));
          c = mix(c, vec3(1.000, 0.640, 0.040), smoothstep(0.50, 0.92, g));
          diffuseColor.rgb = c * t.rgb * 1.75 * mix(0.55, 1.0, vLeaf.x);
          diffuseColor.a = t.a;
          leafThin = vLeaf.x;
        }`)
      // a heap of leaves is lit as one round thing, whichever side of a card shows
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.012, 0.015, 0.020);
        #if NUM_DIR_LIGHTS > 0
        {
          vec3 l = directionalLights[0].direction; float into = max(0.0, dot(-geometryViewDir, l)), under = max(0.0, 0.45 - 0.55 * dot(normal, l));
          reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(1.15, 1.05, 0.55) * RECIPROCAL_PI * leafThin * (1.25 * under + 1.5 * into * into);
        }
        #endif`);
  };
  mat.customProgramCacheKey = () => `pv-first-tree-leaf-${fine ? 1 : 0}`;
  return mat;
}

interface Heap { x: number; y: number; z: number; r: number; flat: number; gold: number }
/** Where the heaps of leaves hang: at the ends of the twigs and boughs, and a high round roof over everything. */
function heaps(phone: boolean): Heap[] {
  const rnd = seeded(5), out: Heap[] = [];
  const put = (x: number, y: number, z: number, r: number, flat = 0.62): void => { out.push({ x, y, z, r, flat, gold: rnd() }); };
  TWIGS.forEach((t) => {
    const c = limbCurve(twigLimb(t)), end = c.at(1).p, mid = c.at(0.66).p, low = t[3] < 0 ? 0.75 : 1;
    put(end.x, end.y + 1.5, end.z, (9.4 + rnd() * 4) * low);
    put(mid.x + (rnd() - 0.5) * 5, mid.y + 3.2, mid.z + (rnd() - 0.5) * 5, (7.6 + rnd() * 3) * low);
  });
  BOUGHS.forEach((l, i) => {
    const c = limbCurve(l);
    for (const t of i < 4 ? [0.64, 0.76, 0.87, 0.97] : [0.5, 0.66, 0.82, 0.96]) { const { p, r } = c.at(t); put(p.x + (rnd() - 0.5) * 6, p.y + r + 3.4 + rnd() * 3, p.z + (rnd() - 0.5) * 6, 9.5 + rnd() * 5.5); }
  });
  // in front of the stem, where it goes up into the leaves
  for (const [x, y, z, r] of [[-10, 65.5, -18, 7], [0, 66.5, -15.5, 7.5], [9.5, 66, -17, 7], [-6, 70, -15, 9], [5, 71.5, -14, 9.5], [-1, 78, -13, 12], [14, 77, -12, 11], [-16, 79, -12, 12], [3, 86, -6, 13]]) put(x, y, Z + z, r);
  // the roof: rings of heaps that get higher towards the middle, with holes where the sky looks in
  for (const [n, far, high, big] of [[5, 14, 82, 16], [8, 28, 98, 19], [13, 48, 90, 19], [18, 70, 80, 17], [24, 90, 67, 14.5]] as const) for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + far, q = far * (0.88 + rnd() * 0.24), x = Math.sin(a) * q, z = Z - 38 + Math.cos(a) * q * 0.92;
    if (rnd() < 0.27 && far > 40) continue;
    put(x, high + (rnd() - 0.5) * 13, z, big * (0.72 + rnd() * 0.6), 0.58);
  }
  return phone ? out.filter((_, i) => i % 5 !== 4) : out;
}

export interface Leaves { mesh: THREE.Mesh; dispose(): void }
export function createLeaves(fine: boolean, phone: boolean): Leaves {
  const rnd = seeded(19), pos: number[] = [], nrm: number[] = [], uv: number[] = [], leaf: number[] = [], idx: number[] = [];
  const n = new THREE.Vector3(), s = new THREE.Vector3(), t = new THREE.Vector3(), f = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const card = (x: number, y: number, z: number, size: number, open: number, gold: number, own: number): void => {
    // whoever sees it stands below and to the south: the cards look there, more or less, so that their leaves can be told apart
    f.set(n.x * 0.5 + (rnd() - 0.5) * 0.9, n.y * 0.35 + (rnd() - 0.5) * 0.8 - 0.42, n.z * 0.5 + (rnd() - 0.5) * 0.8 + 0.62).normalize();
    s.crossVectors(Math.abs(f.y) > 0.95 ? s.set(1, 0, 0) : UP, f).normalize();
    t.crossVectors(f, s);
    const a = rnd() * 6.283, c = Math.cos(a) * size, d = Math.sin(a) * size, q = Math.floor(rnd() * 4), u0 = (q % 2) * 0.5, v0 = (q >> 1) * 0.5, k = pos.length / 3;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = i * c - j * d, o = i * d + j * c;
      pos.push(x + s.x * p + t.x * o, y + s.y * p + t.y * o, z + s.z * p + t.z * o);
      nrm.push(n.x, n.y, n.z);
      uv.push(u0 + 0.005 + (i * 0.5 + 0.5) * 0.49, v0 + 0.005 + (j * 0.5 + 0.5) * 0.49);
      leaf.push(open, gold, 0.5 + 0.5 * open, own);
    }
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  for (const h of heaps(phone)) {
    const size = fine ? 2.5 : phone ? 4.6 : 3.4, count = Math.round((fine ? 1.05 : phone ? 0.42 : 0.75) * h.r * h.r * 1.25 * (6.2 / (size * size)) * 1.0) + 6;
    for (let i = 0; i < count; i++) {
      const v = 1 - ((i + 0.5) / count) * 2, a = i * 2.39996 + h.gold * 9, w = Math.sqrt(1 - v * v);
      n.set(Math.sin(a) * w, v, Math.cos(a) * w);
      const lump = 0.62 + 0.80 * noise(n.x * 2.3 + h.x, n.z * 2.3 + n.y * 2.1 + h.z), deep = i % 4 === 0 ? 0.55 : 1, r = h.r * lump * deep;
      const x = h.x + n.x * r, y = h.y + n.y * r * h.flat, z = h.z + n.z * r;
      card(x, y, z, size * (0.8 + rnd() * 0.5), deep < 1 ? 0.25 : smooth(0.62, 1.15, lump) * 0.6 + 0.4 * smooth(-0.9, 0.5, v), h.gold * 0.40 + rnd() * 0.34 + 0.26 * smooth(-0.4, 0.9, v), h.gold);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('aLeaf', new THREE.BufferAttribute(new Float32Array(leaf), 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const map = twigPicture(), mat = leafMaterial(map, fine), mesh = new THREE.Mesh(g, mat);
  mesh.name = 'TreeLeaves';
  mesh.matrixAutoUpdate = false;
  return { mesh, dispose() { g.dispose(); mat.dispose(); map.dispose(); } };
}

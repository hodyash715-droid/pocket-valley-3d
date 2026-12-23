import * as THREE from 'three';
import { getQualityLevel, onQualityChange, type QualityLevel } from '../rendering/quality';
import { wetUniform } from '../rendering/pbrSurfaces';

/**
 * Realistic picture (computers only): a dense field of real grass blades around the camera.
 *
 * Where grass may grow, its height and its colour come from one top-down bake of the world made at
 * start-up: every surface that wears a grass photo paints its own colour, everything else paints
 * black, and the top surface's height rides along in alpha. The blades themselves are one mesh
 * that follows the camera; each blade is anchored in the world (it wraps round the patch), sways in
 * the wind, parts around the hero and fades out at the edge.
 */

const BOUNDS = { minX: -150, minZ: -220, size: 280 };
const MASK_RES = 2048;

const PRESETS: Record<QualityLevel, { blades: number; radius: number }> = {
  ultra: { blades: 170_000, radius: 26 },
  high: { blades: 90_000, radius: 18 },
  medium: { blades: 45_000, radius: 13 },
  low: { blades: 0, radius: 1 },
};

export interface DenseGrass {
  mesh: THREE.Mesh;
  /** Centre of the field (usually just ahead of the camera), hero position for parting, time. */
  update(centreX: number, centreZ: number, heroX: number, heroZ: number, time: number, camX?: number, camZ?: number): void;
  setVisible(on: boolean): void;
  dispose(): void;
}

function isGrassMaterial(m: THREE.Material): boolean {
  const k = (m.userData as { pbrKind?: string }).pbrKind;
  return k === 'meadow' || k === 'forest';
}

/** Renders the top-down colour + height map the blades grow from. */
function bakeMask(renderer: THREE.WebGLRenderer, scene: THREE.Scene): THREE.WebGLRenderTarget {
  const target = new THREE.WebGLRenderTarget(MASK_RES, MASK_RES, {
    type: THREE.HalfFloatType,
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearFilter,
    depthBuffer: true,
  });
  const half = BOUNDS.size / 2;
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 1, 600);
  cam.position.set(BOUNDS.minX + half, 300, BOUNDS.minZ + half);
  cam.up.set(0, 0, -1);
  cam.lookAt(BOUNDS.minX + half, 0, BOUNDS.minZ + half);
  cam.updateMatrixWorld();

  const vert = /* glsl */ `
    varying float vY;
    varying vec2 vUv;
    void main() {
      vec4 p = vec4(position, 1.0);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
      p = modelMatrix * p;
      vY = p.y;
      vUv = uv;
      gl_Position = projectionMatrix * viewMatrix * p;
    }
  `;
  const blocker = new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: 'varying float vY; varying vec2 vUv; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, vY); }',
    side: THREE.DoubleSide,
  });
  const grassMats = new Map<THREE.Material, THREE.ShaderMaterial>();
  const grassFor = (m: THREE.MeshStandardMaterial): THREE.ShaderMaterial => {
    let g = grassMats.get(m);
    if (!g) {
      const map = m.map;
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
          varying float vY; varying vec2 vUv;
          void main() {
            vec3 c = uColor;
            if (uHasMap > 0.5) c *= texture2D(uMap, (uMapMatrix * vec3(vUv, 1.0)).xy).rgb;
            gl_FragColor = vec4(max(c, vec3(0.004)), vY);
          }
        `,
        side: THREE.DoubleSide,
      });
      if (map) map.updateMatrix();
      g.uniforms.uMapMatrix.value = map ? map.matrix.clone() : new THREE.Matrix3();
      grassMats.set(m, g);
    }
    return g;
  };

  const swapped: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
  const hidden: THREE.Object3D[] = [];
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!o.visible) return;
    if (o.userData.noGrassBake) {
      hidden.push(o);
      o.visible = false;
      return;
    }
    if ((o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite || (mesh as unknown as THREE.SkinnedMesh).isSkinnedMesh) {
      hidden.push(o);
      o.visible = false;
      return;
    }
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.Material;
    // sky, clouds, water and effects never stop grass from growing
    const paved = !!(mat.userData as { pbrKind?: string }).pbrKind; // paths, plazas, stone: block even when feathered
    if (Array.isArray(mesh.material) || (mat as THREE.ShaderMaterial).isShaderMaterial || (mat.transparent && !paved)) {
      hidden.push(o);
      o.visible = false;
      return;
    }
    swapped.push([mesh, mesh.material]);
    mesh.material = isGrassMaterial(mat) ? grassFor(mat as THREE.MeshStandardMaterial) : blocker;
  });

  const prevTarget = renderer.getRenderTarget();
  const prevTone = renderer.toneMapping;
  const prevBg = scene.background;
  const prevFog = scene.fog;
  const prevOverride = scene.overrideMaterial;
  const prevClear = renderer.getClearColor(new THREE.Color());
  const prevAlpha = renderer.getClearAlpha();
  scene.background = null;
  scene.fog = null;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, cam);
  renderer.setRenderTarget(prevTarget);
  renderer.setClearColor(prevClear, prevAlpha);
  renderer.toneMapping = prevTone;
  scene.background = prevBg;
  scene.fog = prevFog;
  scene.overrideMaterial = prevOverride;

  for (const [mesh, mat] of swapped) mesh.material = mat;
  for (const o of hidden) o.visible = true;
  blocker.dispose();
  for (const g of grassMats.values()) g.dispose();
  return target;
}

function buildBlades(count: number): THREE.BufferGeometry {
  // one blade: 2 segments and a tip, tapering (x = half width, y = 0..1 along the blade)
  const shape: [number, number][] = [[-1, 0], [1, 0], [-0.72, 0.45], [0.72, 0.45], [0, 1]];
  const shapeIdx = [0, 1, 2, 2, 1, 3, 2, 3, 4];
  const pos = new Float32Array(count * shape.length * 3);
  const offset = new Float32Array(count * shape.length * 2);
  const rand = new Float32Array(count * shape.length * 4);
  const index = new Uint32Array(count * shapeIdx.length);
  let seed = 1234567;
  const rnd = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let b = 0; b < count; b++) {
    const ox = rnd();
    const oz = rnd();
    const r = [rnd(), rnd(), rnd(), rnd()];
    const width = 0.018 + r[1] * 0.014;
    for (let v = 0; v < shape.length; v++) {
      const i = b * shape.length + v;
      pos[i * 3] = shape[v][0] * width;
      pos[i * 3 + 1] = shape[v][1];
      pos[i * 3 + 2] = 0;
      offset[i * 2] = ox;
      offset[i * 2 + 1] = oz;
      rand.set(r, i * 4);
    }
    for (let k = 0; k < shapeIdx.length; k++) index[b * shapeIdx.length + k] = b * shape.length + shapeIdx[k];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aOffset', new THREE.BufferAttribute(offset, 2));
  geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  return geo;
}

export function createDenseGrass(renderer: THREE.WebGLRenderer, scene: THREE.Scene): DenseGrass {
  const mask = bakeMask(renderer, scene);
  const geo = buildBlades(PRESETS.ultra.blades);
  const uniforms = {
    uMask: { value: mask.texture },
    uBounds: { value: new THREE.Vector4(BOUNDS.minX, BOUNDS.minZ, BOUNDS.size, BOUNDS.size) },
    uCentre: { value: new THREE.Vector2() },
    uHero: { value: new THREE.Vector2(1e5, 1e5) },
    uRadius: { value: PRESETS.high.radius },
    uTime: { value: 0 },
    uCam: { value: new THREE.Vector2(1e5, 1e5) },
    uWet: wetUniform,
  };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform sampler2D uMask; uniform vec4 uBounds; uniform vec2 uCentre; uniform vec2 uHero;
        uniform float uRadius; uniform float uTime; uniform vec2 uCam;
        attribute vec2 aOffset; attribute vec4 aRand;
        varying vec3 vGrassCol;
        varying float vGrassT;
        float gHash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
        float gNoise(vec2 q) {
          vec2 i = floor(q); vec2 f = fract(q); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y);
        }`
      )
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `
        float patchSize = uRadius * 2.0;
        vec2 corner = uCentre - patchSize * 0.5;
        vec2 gw = corner + mod(aOffset * patchSize - corner, patchSize);
        vec2 muv = (gw - uBounds.xy) / uBounds.zw;
        vec4 gm = textureLod(uMask, vec2(muv.x, 1.0 - muv.y), 0.0);
        float inside = step(0.0, muv.x) * step(muv.x, 1.0) * step(0.0, muv.y) * step(muv.y, 1.0);
        float isGrass = step(0.01, gm.r + gm.g + gm.b) * inside;
        float gd = distance(gw, uCentre);
        float keep = step(aRand.w, 1.0 - smoothstep(uRadius * 0.35, uRadius, gd) * 0.75);
        float edge = 1.0 - smoothstep(uRadius * 0.7, uRadius, gd);
        float clump = 0.55 + 0.9 * gNoise(gw * 0.35);
        float nearCam = smoothstep(0.9, 2.2, distance(gw, uCam)); // no blades brushing the lens
        float gh = (0.13 + aRand.y * 0.22) * clump * edge * keep * isGrass * nearCam;
        float ang = aRand.x * 6.2831853;
        vec2 dir = vec2(cos(ang), sin(ang));
        vec3 objectNormal = normalize(vec3(-dir.y * 0.35, 1.0, dir.x * 0.35));
        vGrassT = position.y;
        vGrassCol = gm.rgb;`
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        float tt = position.y;
        float gust = gNoise(gw * 0.08 + vec2(uTime * 0.35, uTime * 0.12));
        vec2 wind = vec2(0.6, 0.25) * (0.25 + gust * 0.9) + vec2(sin(uTime * 2.1 + gw.x * 0.9 + aRand.z * 6.0), cos(uTime * 1.7 + gw.y * 0.8)) * 0.12;
        vec2 away = gw - uHero;
        float near = 1.0 - smoothstep(0.25, 0.9, length(away));
        vec2 part = normalize(away + 1e-4) * near * 1.1;
        vec2 lean = vec2(aRand.z - 0.5, aRand.x - 0.5) * 0.5;
        vec2 bend = (lean + wind + part) * tt * tt * gh;
        float droop = 1.0 - 0.35 * dot(bend, bend) / max(gh * gh, 1e-4) * 0.2;
        vec3 transformed = vec3(gw.x, gm.a, gw.y)
          + vec3(dir.x, 0.0, dir.y) * position.x * (gh > 0.0 ? 1.0 : 0.0)
          + vec3(bend.x, tt * gh * droop, bend.y);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrassCol;\nvarying float vGrassT;\nuniform float uWet;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.35, uWet);')
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          // darker at the root, sunlit and a little yellower at the tip, from the ground's own colour
          vec3 g = max(vGrassCol, vec3(0.01));
          vec3 rootCol = g * 0.45;
          vec3 tipCol = g * vec3(1.35, 1.4, 1.05) + vec3(0.02, 0.025, 0.0);
          diffuseColor.rgb *= mix(rootCol, tipCol, smoothstep(0.0, 1.0, vGrassT)) * (1.0 - 0.3 * uWet);
        }`
      );
  };
  mat.customProgramCacheKey = () => 'dense-grass';

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'DenseGrass';
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.matrixAutoUpdate = false;
  scene.add(mesh);

  const indicesPerBlade = 9;
  let hidden = false;
  const apply = (level: QualityLevel): void => {
    const p = PRESETS[level];
    uniforms.uRadius.value = p.radius;
    geo.setDrawRange(0, p.blades * indicesPerBlade);
    if (p.blades === 0) mesh.visible = false;
    else if (!hidden) mesh.visible = true;
  };
  apply(getQualityLevel());
  const off = onQualityChange((_, level) => apply(level));

  return {
    mesh,
    update(cx, cz, hx, hz, time, camX = 1e5, camZ = 1e5) {
      uniforms.uCam.value.set(camX, camZ);
      uniforms.uCentre.value.set(cx, cz);
      uniforms.uHero.value.set(hx, hz);
      uniforms.uTime.value = time;
    },
    setVisible(on) {
      hidden = !on;
      mesh.visible = on && PRESETS[getQualityLevel()].blades > 0;
    },
    dispose() {
      off();
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
      mask.dispose();
    },
  };
}

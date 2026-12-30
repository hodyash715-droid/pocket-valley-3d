import * as THREE from 'three';
import { fetchAgain } from '../assets/fetchAgain';
import { getQualityLevel, onQualityChange, QUALITY_SETTINGS, REALISTIC, type QualityLevel } from '../rendering/quality';
import { letGoOnceSent } from '../rendering/letGo';
import { windClock, windForce } from './wind';

/**
 * Realistic picture (computers only): the trees of the valley.
 *
 * Seven grown trees (three broadleaf, two birches, two spruces; see hd-trees-geo.bin) stand where the
 * round storybook trees stand on phones. Each has a full version for close by, a lighter one, and a
 * very light one for far away. All leaves are small cards cut from one picture of real little twigs.
 *
 * Changing from one version to the next is never a jump: every leaf card carries a number, and the
 * cards of one version shrink away one by one while those of the next grow in. The same trick opens a
 * gap in the leaves between the camera and the hero, and strips a tree that would hide a battle.
 *
 * If any file is missing (phones, the one-file game, an offline first visit) the round trees stay.
 */

const urls: Record<string, string> =
  import.meta.env.MODE === 'app' || import.meta.env.DEV
    ? (import.meta.glob(['../assets/trees/hd-*.webp', '../assets/trees/hd-*.bin'], { query: '?url', import: 'default', eager: true }) as Record<string, string>)
    : {};

type Bark = 'oak' | 'birch' | 'spruce';
interface PartInfo { n: number; i: number; us: number; pos: number; nrm: number; uv: number; a: number; off: number; idx: number }
interface TreeInfo { name: string; bark: Bark; top: number; wide: number; wood: PartInfo; leaf: PartInfo; mid: PartInfo; far: PartInfo }
interface TreeShape { bark: Bark; wood: THREE.BufferGeometry; leaf: THREE.BufferGeometry; mid: THREE.BufferGeometry; far: THREE.BufferGeometry }

interface TreeAssets {
  shapes: TreeShape[];
  leafCol: THREE.Texture;
  leafDat: THREE.Texture;
  bark: Record<Bark, { col: THREE.Texture; nrm: THREE.Texture }>;
}
let assets: TreeAssets | null = null;
let loading: Promise<void> | null = null;

async function fetchFile(file: string): Promise<Response> {
  const hit = Object.entries(urls).find(([p]) => p.endsWith(`/${file}`));
  if (!hit) throw new Error(`Missing ${file}`);
  const res = await fetchAgain(hit[1]);
  if (!res.ok) throw new Error(`Could not load ${file}`);
  return res;
}

async function picture(name: string, srgb: boolean, repeat: boolean): Promise<THREE.Texture> {
  const blob = await (await fetchFile(`${name}.webp`)).blob();
  const tex = new THREE.Texture(await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
  tex.flipY = false; // an ImageBitmap is never flipped on upload: the shapes count v from the top
  tex.premultiplyAlpha = false;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = repeat ? 8 : 1; // leaf cards face every way: sharper filtering costs a lot and shows nothing
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return letGoOnceSent(tex);
}

function readShape(buf: ArrayBuffer, base: number, p: PartInfo): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const packed = new Int16Array(buf, base + p.pos, p.n * 3);
  const pos = new Float32Array(p.n * 3);
  for (let i = 0; i < pos.length; i++) pos[i] = (packed[i] / 32767) * 9;
  const packedUv = new Uint16Array(buf, base + p.uv, p.n * 2);
  const uv = new Float32Array(p.n * 2);
  for (let i = 0; i < p.n; i++) {
    uv[i * 2] = (packedUv[i * 2] / 65535) * p.us;
    uv[i * 2 + 1] = 1 - (packedUv[i * 2 + 1] / 65535) * p.us;
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, base + p.nrm, p.n * 4), 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aLeaf', new THREE.BufferAttribute(new Uint8Array(buf, base + p.a, p.n * 4), 4, true));
  g.setAttribute('aOff', new THREE.BufferAttribute(new Int8Array(buf, base + p.off, p.n * 4), 4, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, base + p.idx, p.i), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4, 0), 6);
  return g;
}

/** Loads the trees (computers with the realistic picture only). Never rejects. */
export function loadTrees(): Promise<void> {
  if (!REALISTIC || Object.keys(urls).length === 0) return Promise.resolve();
  loading ??= (async () => {
    const bark = async (kind: Bark): Promise<{ col: THREE.Texture; nrm: THREE.Texture }> => {
      const [col, nrm] = await Promise.all([picture(`hd-bark-${kind}-col`, true, true), picture(`hd-bark-${kind}-nrm`, false, true)]);
      return { col, nrm };
    };
    const [buf, leafCol, leafDat, oak, birch, spruce] = await Promise.all([
      fetchFile('hd-trees-geo.bin').then((r) => r.arrayBuffer()),
      picture('hd-leaf-col', true, false),
      picture('hd-leaf-dat', false, false),
      bark('oak'), bark('birch'), bark('spruce'),
    ]);
    const headerBytes = new DataView(buf).getUint32(0, true);
    const list = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, headerBytes))) as TreeInfo[];
    const base = 4 + headerBytes;
    const shapes = list.map((t): TreeShape => ({
      bark: t.bark,
      wood: readShape(buf, base, t.wood),
      leaf: readShape(buf, base, t.leaf),
      mid: readShape(buf, base, t.mid),
      far: readShape(buf, base, t.far),
    }));
    assets = { shapes, leafCol, leafDat, bark: { oak, birch, spruce } };
  })().catch((err) => {
    console.warn('The detailed trees could not load; keeping the simple ones.', err);
  });
  return loading;
}

export function treesReady(): boolean {
  return assets !== null;
}

// ---------------------------------------------------------------------------------------------
// Shaders
// ---------------------------------------------------------------------------------------------

const VERT_PARS = /* glsl */ `
attribute vec4 aLeaf; // openness to the sky, how freely it sways, card number, leaf (1) or wood (0)
attribute vec4 aOff;  // from the foot of the card to this corner
uniform float uTreeTime; uniform float uBlow;
uniform vec3 uTreeSpan; // this version is drawn from .x to .y metres away, changing over +-.z
uniform vec3 uTreeCam;
uniform vec4 uTreeFocus; // the hero (or the fight), and how wide a view to keep open
varying vec3 vTree;
#ifdef TREE_SNOW
varying float vTreeTop;
#endif
float treeGrow(float t, float id) { return clamp((t * 1.25 - id) * 8.0, 0.0, 1.0); }
`;

const VERT_BODY = /* glsl */ `
vec3 transformed = position;
{
  vec3 off = aOff.xyz * 2.4;
  vec3 at = instanceMatrix[3].xyz;
  float keep = length(instanceMatrix[1].xyz) / length(instanceMatrix[0].xyz);
  float k = 1.0;
  #ifndef TREE_SHADOW
    float away = distance(uTreeCam.xz, at.xz);
    if (aLeaf.w > 0.5) {
      k = treeGrow(smoothstep(uTreeSpan.x - uTreeSpan.z, uTreeSpan.x + uTreeSpan.z, away), aLeaf.z)
        * (1.0 - treeGrow(smoothstep(uTreeSpan.y - uTreeSpan.z, uTreeSpan.y + uTreeSpan.z, away), aLeaf.z));
      if (uTreeFocus.w > 0.0) {
        vec3 foot = (instanceMatrix * vec4(position - off * 0.5, 1.0)).xyz;
        vec3 line = uTreeFocus.xyz - uTreeCam;
        float h = clamp(dot(foot - uTreeCam, line) / dot(line, line), 0.0, 0.94);
        k *= treeGrow(smoothstep(uTreeFocus.w * 0.75, uTreeFocus.w * 1.45, distance(foot, uTreeCam + line * h)), aLeaf.z);
      }
    } else {
      k = step(uTreeSpan.x, away) * step(away, uTreeSpan.y);
    }
  #else
    // a crown throws the same shade with a good part of its cards left out
    if (aLeaf.w > 0.5) k = step(fract(aLeaf.z * 61.7), TREE_SHADOW);
  #endif
  if (aLeaf.w > 0.5) {
    k *= treeGrow(clamp((keep - 0.14) / 0.8, 0.0, 1.0), aLeaf.z);
    transformed = position - off * (1.0 - k);
    transformed.y /= max(keep, 0.05); // leaves stay in their place while the trunk sinks
  } else {
    // a tree that would hide a fight loses its boughs and sinks to a stump
    if (aLeaf.y > 0.004) transformed.xz *= smoothstep(0.13, 0.7, keep);
    transformed *= k;
  }
  // wind: the whole tree leans a little, boughs nod, leaves tremble
  float ph = at.x * 0.22 + at.z * 0.19;
  float gust = (0.75 + 0.45 * sin(uTreeTime * 0.37 + at.x * 0.05 + at.z * 0.04)) * (1.0 + 1.35 * uBlow);
  float y = transformed.y;
  transformed.xz += (y * y * 0.0016) * gust * vec2(sin(uTreeTime * 1.1 + ph) + 0.5 * sin(uTreeTime * 2.3 + ph * 1.7), 0.7 * cos(uTreeTime * 0.9 + ph));
  transformed.xz += (y * y * 0.0034) * uBlow * vec2(0.92, 0.38) * (0.7 + 0.5 * sin(uTreeTime * 0.8 + at.x * 0.11)); // a storm bends them
  transformed += aLeaf.y * aLeaf.y * 0.055 * gust * vec3(sin(uTreeTime * 1.9 + position.x * 1.3 + ph), 0.7 * sin(uTreeTime * 2.3 + position.z * 1.1 + ph), cos(uTreeTime * 1.7 + position.y * 0.9 + ph));
  transformed += normal * aLeaf.w * k * dot(off, off) * 0.030 * gust * sin(uTreeTime * 5.3 + aLeaf.z * 47.0 + ph);
  vTree = vec3(aLeaf.x, aLeaf.w, aLeaf.z);
  #ifdef USE_INSTANCING_COLOR
    if (aLeaf.w < 0.5 && vColor.r > vColor.b * 2.0) vColor.rgb = vec3(0.92); // autumn paints the leaves, not the trunk
  #endif
  #ifdef TREE_SNOW
    vTreeTop = smoothstep(3.8, 6.2, position.y); // the slim leader is white all over
  #endif
}
`;

const FRAG_PARS = /* glsl */ `
varying vec3 vTree;
uniform sampler2D uLeafDat;
uniform vec4 uTreeLook; // light that reaches the heart of a crown, sun through leaves, brightness, sun kept in hollows
float treeSnow = 0.0;
#ifdef TREE_SNOW
varying float vTreeTop;
#endif
`;

/** Small leaves vanish when the picture shrinks: give them back what the averaging took. */
const LEAF_MAP = /* glsl */ `
{
  vec4 leafTex = texture2D(map, vMapUv);
  vec2 tx = dFdx(vMapUv) * vec2(2048.0, 1024.0), ty = dFdy(vMapUv) * vec2(2048.0, 1024.0);
  leafTex.a *= 1.0 + 0.24 * max(0.0, 0.5 * log2(max(dot(tx, tx), dot(ty, ty))));
  float own = fract(vTree.z * 7.31);
  leafTex.rgb *= uTreeLook.z * mix(vec3(1.0), vec3(0.90, 0.95, 0.92) + own * vec3(0.26, 0.13, 0.04), vTree.y);
  diffuseColor *= leafTex;
}
`;

const LEAF_NORMAL = /* glsl */ `
float faceDirection = 1.0; // a crown is lit as one rounded mass, whichever side of a card shows
vec3 normal = normalize(vNormal);
vec3 nonPerturbedNormal = normal;
vec3 leafDat = texture2D(uLeafDat, vMapUv).xyz;
{
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
  vec2 ux = dFdx(vMapUv), uy = dFdy(vMapUv);
  float det = ux.x * uy.y - ux.y * uy.x;
  vec3 T = (px * uy.y - py * ux.y) * sign(det), B = (py * ux.x - px * uy.x) * sign(det);
  T = T / max(length(T), 1e-6); B = B / max(length(B), 1e-6);
  vec2 d = (leafDat.xy * 2.0 - 1.0) * (gl_FrontFacing ? 1.0 : -1.0) * mix(1.0, 0.85, vTree.y);
  normal = normalize(normal + T * d.x - B * d.y); // v runs downwards
}
#ifdef TREE_SNOW
{
  // snow lies on every bough that faces the sky, thickest at the tips
  float up = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
  float clump = fract(vTree.z * 13.7);
  treeSnow = smoothstep(0.10, 0.50, up * 0.80 + (leafDat.z - 0.5) * 0.85 + (clump - 0.5) * 0.95 + (vTree.x - 0.62) * 0.85 + vTreeTop * 0.75);
  diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.52, 0.68, 0.74), vec3(0.500, 0.552, 0.628) * (0.92 + 0.16 * clump), treeSnow * 0.95);
}
#endif
`;

const LEAF_LIGHT = /* glsl */ `
#include <lights_physical_pars_fragment>
#undef RE_Direct
/** Sun behind a leaf shines through it, yellower and brighter the more we look into the light. */
void RE_Direct_Leaf(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  float behind = saturate(0.35 - 0.65 * dot(geometryNormal, directLight.direction));
  float into = saturate(-dot(geometryViewDir, directLight.direction));
  into *= into;
  reflectedLight.directDiffuse += directLight.color * BRDF_Lambert(material.diffuseColor) * mix(vec3(1.10, 1.12, 0.42), vec3(0.30, 0.42, 0.55), treeSnow) * uTreeLook.y * (vTree.y * vTree.x * (behind * 0.55 + into * 0.95));
}
#define RE_Direct RE_Direct_Leaf
`;

const LEAF_AO = /* glsl */ `
{
  float open = mix(uTreeLook.x, 1.0, vTree.x) * mix(1.0, leafDat.z, 0.7 * vTree.y);
  #ifdef TREE_FAR
    // beyond the reach of the shadow map a crown has to shade itself
    float hollow = smoothstep(0.15, 0.95, vTree.x * mix(1.0, leafDat.z, vTree.y));
    reflectedLight.directDiffuse *= mix(0.30, 0.86, hollow);
    open *= 0.92;
  #endif
  reflectedLight.indirectDiffuse *= open;
  reflectedLight.indirectSpecular *= open * open;
  reflectedLight.directDiffuse *= mix(uTreeLook.w, 1.0, open);
  reflectedLight.directSpecular *= open;
}
`;

type Shared = Record<'uTreeTime' | 'uBlow' | 'uTreeCam' | 'uTreeFocus' | 'uLeafDat' | 'uTreeLook', THREE.IUniform>;

function patchVertex(shader: THREE.WebGLProgramParametersWithUniforms, shared: Shared, span: THREE.IUniform<THREE.Vector3>): void {
  Object.assign(shader.uniforms, shared, { uTreeSpan: span });
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
    .replace('#include <begin_vertex>', VERT_BODY);
}

/**
 * A crown is many see-through cards one behind the other, and each used to be lit in full where it is holes or hidden
 * by the next. So the cards are drawn twice: first only their outlines (`outline` = this material), then the light,
 * where the depth is exactly that of the outline. Both by one and the same drawing program, or the depths would differ.
 */
const OUTLINE_ONLY = /* glsl */ `
#include <alphatest_fragment>
if ( uOutline > 0.5 ) { gl_FragColor = vec4( 0.0, 0.0, 0.0, diffuseColor.a ); return; }
`;

function leafMaterial(a: TreeAssets, shared: Shared, span: THREE.IUniform<THREE.Vector3>, far = false, snow = false, outline = false): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ map: a.leafCol, roughness: 0.66, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true });
  mat.defines = { ...mat.defines, WET_BODY: '' };
  mat.shadowSide = THREE.DoubleSide;
  if (outline) mat.colorWrite = false;
  mat.onBeforeCompile = (shader) => {
    patchVertex(shader, shared, span);
    shader.uniforms.uOutline = { value: outline ? 1 : 0 };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}uniform float uOutline;\n`)
      .replace('#include <map_fragment>', LEAF_MAP)
      .replace('#include <alphatest_fragment>', OUTLINE_ONLY)
      .replace('#include <normal_fragment_begin>', LEAF_NORMAL)
      .replace('#include <normal_fragment_maps>', '')
      .replace('#include <lights_physical_pars_fragment>', LEAF_LIGHT)
      .replace('#include <aomap_fragment>', LEAF_AO);
  };
  mat.defines = { ...mat.defines, ...(far ? { TREE_FAR: '' } : {}), ...(snow ? { TREE_SNOW: '' } : {}) };
  mat.customProgramCacheKey = () => `pv-tree-leaf-${far ? 'far' : 'near'}${snow ? '-snow' : ''}`;
  return mat;
}

function woodMaterial(a: TreeAssets, bark: Bark, shared: Shared, span: THREE.IUniform<THREE.Vector3>): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ map: a.bark[bark].col, normalMap: a.bark[bark].nrm, roughness: 0.92 });
  mat.defines = { ...mat.defines, WET_BODY: '' };
  mat.normalScale.set(1.25, -1.25); // v runs downwards
  mat.onBeforeCompile = (shader) => {
    patchVertex(shader, shared, span);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <aomap_fragment>', LEAF_AO.replace('leafDat.z', '1.0'));
  };
  mat.customProgramCacheKey = () => 'pv-tree-wood-1';
  return mat;
}

function shadowMaterial(shared: Shared, span: THREE.IUniform<THREE.Vector3>, share: string): THREE.MeshDepthMaterial {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  mat.defines = { TREE_SHADOW: share };
  mat.onBeforeCompile = (shader) => patchVertex(shader, shared, span);
  mat.customProgramCacheKey = () => 'pv-tree-shadow-1';
  return mat;
}

// ---------------------------------------------------------------------------------------------
// The trees of the world
// ---------------------------------------------------------------------------------------------

export interface TreeSpot { x: number; y: number; z: number; scale: number; turn: number; woods: boolean; /** Left out: whatever grows in this part of the wood. */ kind?: Bark; /** Autumn: what its green is multiplied with. */ tint?: readonly [number, number, number] }

export interface RealisticTrees {
  group: THREE.Group;
  /** 1 = standing, down to 0.12 = bare stump while a fight goes on behind it. */
  setKeep(i: number, keep: number): void;
  /** Call once per frame with the final camera, before anything is drawn. */
  prepare(camera: THREE.PerspectiveCamera, focus: { x: number; y: number; z: number }, fight: boolean, elapsed: number): void;
  dispose(): void;
}

/**
 * Metres from the camera at which the full version ends and the very light one begins, and metres from
 * the hero within which trees cast shadows: finely drawn ones first, then from the very light version.
 */
const RANGES: Record<QualityLevel, { full: number; light: number; fineShadow: number; shadow: number }> = {
  ultra: { full: 26, light: 62, fineShadow: 22, shadow: 42 },
  high: { full: 18, light: 44, fineShadow: 11, shadow: 35 },
  medium: { full: 11, light: 34, fineShadow: 0, shadow: 30 },
  low: { full: 0, light: 30, fineShadow: 0, shadow: 24 },
};

const roll = (x: number, z: number, k: number): number => {
  const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

/** Which tree grows here: spruces and birches keep to their own patches, as in a real wood. */
function pickShape(s: TreeSpot, shapes: TreeShape[]): number {
  const patch = Math.sin(s.x * 0.085 + 1.3) * Math.cos(s.z * 0.072 - 0.6) + 0.45 * Math.sin(s.x * 0.21 + s.z * 0.17);
  const r = roll(s.x, s.z, 1);
  const spruce = THREE.MathUtils.clamp((s.woods ? 0.40 : -0.04) + patch * (s.woods ? 0.5 : 0.28), 0, 0.85);
  const birch = THREE.MathUtils.clamp(0.20 - patch * 0.30, 0.04, 0.5);
  const kind: Bark = s.kind ?? (r < spruce ? 'spruce' : r < spruce + birch * (1 - spruce) ? 'birch' : 'oak');
  const of = shapes.flatMap((t, i) => (t.bark === kind ? [i] : []));
  return of[Math.floor(roll(s.x, s.z, 2) * of.length) % of.length];
}

/** `snow`: a wood of spruces under fresh snow, for Frostveil Isle. */
export function createRealisticTrees(spots: TreeSpot[], snow = false): RealisticTrees | null {
  if (!assets) return null;
  const a = assets;
  const group = new THREE.Group();
  group.name = 'ValleyTrees';
  group.userData.noGrassBake = true; // grass grows right up to the trunks

  const shared: Shared = {
    uTreeTime: windClock,
    uBlow: windForce,
    uTreeCam: { value: new THREE.Vector3() },
    uTreeFocus: { value: new THREE.Vector4() },
    uLeafDat: { value: a.leafDat },
    uTreeLook: { value: new THREE.Vector4(0.66, 2.1, 1.6, 0.85) },
  };
  const spans = { full: { value: new THREE.Vector3() }, light: { value: new THREE.Vector3() }, far: { value: new THREE.Vector3() } };
  const leafFull = leafMaterial(a, shared, spans.full, false, snow);
  const leafLight = leafMaterial(a, shared, spans.light, false, snow);
  const leafFar = leafMaterial(a, shared, spans.far, true, snow);
  const leaves = [leafFull, leafLight, leafFar];
  const outlines = [spans.full, spans.light, spans.far].map((span, k) => leafMaterial(a, shared, span, k === 2, snow, true));
  const woods: Record<Bark, THREE.MeshStandardMaterial> = {
    oak: woodMaterial(a, 'oak', shared, spans.full),
    birch: woodMaterial(a, 'birch', shared, spans.full),
    spruce: woodMaterial(a, 'spruce', shared, spans.full),
  };
  const depthFine = shadowMaterial(shared, spans.light, '0.7');
  const depthFar = shadowMaterial(shared, spans.light, '0.5');
  const materials: THREE.Material[] = [...leaves, ...outlines, ...Object.values(woods), depthFine, depthFar];

  // one record per tree
  const matrices = new Float32Array(spots.length * 16);
  const colours = new Float32Array(spots.length * 3);
  const heights = new Float32Array(spots.length); // full height scale
  const byShape: number[][] = a.shapes.map(() => []);
  const dummy = new THREE.Object3D();
  const spruces = a.shapes.flatMap((t, i) => (t.bark === 'spruce' ? [i] : []));
  spots.forEach((s, i) => {
    const shape = snow ? spruces[Math.floor(roll(s.x, s.z, 2) * spruces.length) % spruces.length] : pickShape(s, a.shapes);
    byShape[shape].push(i);
    const size = s.scale * (0.80 + 0.22 * roll(s.x, s.z, 3));
    dummy.position.set(s.x, s.y, s.z);
    dummy.rotation.set((roll(s.x, s.z, 4) - 0.5) * 0.07, s.turn, (roll(s.x, s.z, 5) - 0.5) * 0.07);
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    dummy.matrix.toArray(matrices, i * 16);
    heights[i] = 1;
    const v = 0.86 + 0.26 * roll(s.x, s.z, 6);
    const warm = (roll(s.x, s.z, 7) - 0.5) * 0.16;
    colours[i * 3] = v * (1 + warm);
    colours[i * 3 + 1] = v;
    colours[i * 3 + 2] = v * (1 - warm * 0.6);
    if (s.tint) for (let k = 0; k < 3; k++) colours[i * 3 + k] *= s.tint[k];
  });

  interface Batch { mesh: THREE.InstancedMesh; outline: THREE.InstancedMesh; extra: THREE.InstancedMesh | null; level: 0 | 1 | 2; shape: number }
  const batches: Batch[] = [];
  const casters: { mesh: THREE.InstancedMesh; shape: number; fine: boolean; ready: number }[] = [];
  const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, count: number, name: string, order: number): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.name = name;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false; // each tree is tested on its own below
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    mesh.receiveShadow = true;
    mesh.userData.sharedAsset = true;
    mesh.renderOrder = order;
    group.add(mesh);
    return mesh;
  };
  a.shapes.forEach((shape, k) => {
    const n = byShape[k].length;
    if (n === 0) return;
    for (const level of [0, 1, 2] as const) {
      const mesh = instanced([shape.leaf, shape.mid, shape.far][level], leaves[level], n, `Tree-${k}-${level}`, level - 4);
      const colour = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      colour.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = colour;
      const outline = instanced(mesh.geometry, outlines[level], n, `Tree-${k}-${level}-outline`, level - 8);
      outline.instanceMatrix = mesh.instanceMatrix; // same trees, same places
      outline.instanceColor = colour;
      outline.receiveShadow = false;
      let extra: THREE.InstancedMesh | null = null;
      if (level === 0) {
        extra = instanced(shape.wood, woods[shape.bark], n, `Tree-${k}-wood`, -5);
        extra.instanceMatrix = mesh.instanceMatrix; // same trees, same places
      }
      batches.push({ mesh, outline, extra, level, shape: k });
    }
    // Shadows come from the lighter versions of every tree near the hero, seen or not. The meshes have no
    // trees in them except while the shadow map is drawn, so they cost nothing in the picture itself.
    for (const fine of [true, false]) {
      const caster = instanced(fine ? shape.mid : shape.far, leafLight, n, `Tree-${k}-shadow-${fine ? 'fine' : 'far'}`, 0);
      caster.castShadow = true;
      caster.receiveShadow = false;
      caster.customDepthMaterial = fine ? depthFine : depthFar;
      const record = { mesh: caster, shape: k, fine, ready: 0 };
      caster.onBeforeShadow = () => { caster.count = record.ready; };
      caster.onAfterShadow = () => { caster.count = 0; };
      casters.push(record);
    }
  });

  let range = RANGES[getQualityLevel()];
  let stale = true;
  const applyLevel = (level: QualityLevel): void => {
    range = RANGES[level];
    const b0 = Math.min(3, range.full * 0.25);
    spans.full.value.set(-1e3, range.full, b0);
    spans.light.value.set(range.full > 0 ? range.full : -1e3, range.light, 3);
    spans.far.value.set(range.light, 1e5, 3);
    // with extra samples at the edges one point can lie half on a card: there the crowns are drawn as before
    const twice = QUALITY_SETTINGS[level].msaa === 0;
    for (const m of leaves) {
      m.depthFunc = twice ? THREE.EqualDepth : THREE.LessEqualDepth;
      m.depthWrite = !twice;
    }
    for (const b of batches) {
      b.outline.visible = twice;
      b.mesh.renderOrder = twice ? 0.5 : b.level - 4; // after all that may stand in front
    }
    stale = true;
  };
  applyLevel(getQualityLevel());
  const forgetQuality = onQualityChange((_, level) => applyLevel(level));

  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>)[snow ? '__pvIsleTrees' : '__pvTrees'] = { group, shared, spans, materials, batches };
  const near: number[] = [];
  const distance = new Float32Array(spots.length);
  const frustum = new THREE.Frustum();
  const viewProj = new THREE.Matrix4();
  const lastView = new THREE.Matrix4();
  const ball = new THREE.Sphere(new THREE.Vector3(), 9);
  const lastHero = new THREE.Vector2(1e6, 0);
  const upload = (attr: THREE.BufferAttribute, items: number): void => {
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, items);
    attr.needsUpdate = true;
  };

  return {
    group,
    setKeep(i, keep) {
      const o = i * 16 + 4;
      const f = keep / heights[i];
      matrices[o] *= f;
      matrices[o + 1] *= f;
      matrices[o + 2] *= f;
      heights[i] = keep;
      stale = true;
    },
    prepare(camera, focus, fight, elapsed) {
      if (!group.visible) return;
      camera.updateMatrixWorld();
      const eye = camera.position;
      (shared.uTreeCam.value as THREE.Vector3).copy(eye);
      const reach = Math.hypot(eye.x - focus.x, eye.z - focus.z);
      (shared.uTreeFocus.value as THREE.Vector4).set(focus.x, focus.y + 1.1, focus.z, reach > 30 ? 0 : fight ? 2.1 : 1.25);

      if (Math.hypot(focus.x - lastHero.x, focus.z - lastHero.y) > 1 || stale) {
        lastHero.set(focus.x, focus.z);
        for (const c of casters) {
          const out = c.mesh.instanceMatrix.array as Float32Array;
          let n = 0;
          for (const i of byShape[c.shape]) {
            const d = Math.hypot(matrices[i * 16 + 12] - focus.x, matrices[i * 16 + 14] - focus.z);
            if (d > range.shadow || d < range.fineShadow !== c.fine) continue;
            out.set(matrices.subarray(i * 16, i * 16 + 16), n++ * 16);
          }
          c.ready = n;
          upload(c.mesh.instanceMatrix, n * 16);
        }
      }

      viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      if (!stale && viewProj.equals(lastView)) return;
      lastView.copy(viewProj);
      stale = false;
      frustum.setFromProjectionMatrix(viewProj);
      for (const b of batches) {
        const from = b.level === 0 ? -1 : (b.level === 1 ? range.full : range.light) - 3;
        const to = b.level === 0 ? range.full + (range.full > 0 ? 3 : -1) : b.level === 1 ? range.light + 3 : 1e5;
        const out = b.mesh.instanceMatrix.array as Float32Array;
        const tint = b.mesh.instanceColor!.array as Float32Array;
        near.length = 0;
        for (const i of byShape[b.shape]) {
          const o = i * 16;
          const x = matrices[o + 12];
          const z = matrices[o + 14];
          const d = Math.hypot(x - eye.x, z - eye.z);
          if (d < from || d > to || d > camera.far) continue;
          const size = Math.hypot(matrices[o + 4], matrices[o + 5], matrices[o + 6]);
          ball.center.set(x, matrices[o + 13] + 3 * size, z);
          ball.radius = Math.max(9, 8 * size);
          if (!frustum.intersectsSphere(ball)) continue;
          distance[i] = d;
          near.push(i);
        }
        // nearest first: what stands behind is then skipped instead of painted over
        near.sort((p, q) => distance[p] - distance[q]);
        const n = near.length;
        near.forEach((i, k) => {
          out.set(matrices.subarray(i * 16, i * 16 + 16), k * 16);
          tint.set(colours.subarray(i * 3, i * 3 + 3), k * 3);
        });
        b.mesh.count = b.outline.count = n;
        if (b.extra) b.extra.count = n;
        if (n > 0) {
          upload(b.mesh.instanceMatrix, n * 16);
          upload(b.mesh.instanceColor!, n * 3);
        }
      }
    },
    dispose() {
      forgetQuality();
      group.removeFromParent();
      for (const m of materials) m.dispose();
      group.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); });
    },
  };
}

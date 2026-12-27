import * as THREE from 'three';
import { fetchAgain } from './fetchAgain';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { REALISTIC } from '../rendering/quality';
import { keepAsFile } from '../rendering/letGo';

/**
 * Real, rigged and animated 3D models (glTF binaries in ./models).
 * Everything is loaded once before the game starts so models can be instanced synchronously.
 * Credits and licences: see CREDITS.md (all CC0).
 */
export interface ModelAsset {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
}

const baseUrls = import.meta.glob('./models/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
/**
 * Computers with the realistic picture also load the rebuilt high-detail creatures (hd-<model>.glb).
 * Only the app build and the dev server carry them: the one-file game stays its old size.
 */
const hdUrls: Record<string, string> =
  import.meta.env.MODE === 'app' || import.meta.env.DEV
    ? (import.meta.glob('./models-hd/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>)
    : {};
const urls: Record<string, string> = baseUrls;
const assets = new Map<string, ModelAsset>();
let loading: Promise<void> | null = null;

async function fetchBuffer(url: string): Promise<ArrayBuffer> {
  if (url.startsWith('data:')) {
    // The single-file build inlines models as base64; decode without touching the network.
    const binary = atob(url.slice(url.indexOf(',') + 1));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }
  const response = await fetchAgain(url);
  if (!response.ok) throw new Error(`Could not load model ${url}`);
  return response.arrayBuffer();
}

function makeLoader(): GLTFLoader {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

/** Computers: pictures stay the small files they are until something wears them. Most creatures are never met in one visit. */
function unpackWhenWorn(loader: GLTFLoader): GLTFLoader {
  return loader.register((parser) => {
    (parser as unknown as { textureLoader: THREE.TextureLoader }).textureLoader = new THREE.TextureLoader();
    return { name: 'unpack-when-worn' };
  });
}

/** Computers: a detailed model's pictures are unpacked ahead, off the main thread, and stay in memory as small files once sent. */
async function keepPicturesSmall({ parser }: GLTF): Promise<void> {
  const { textures = [], images = [] } = parser.json as { textures?: { source?: number; extensions?: Record<string, { source?: number } | undefined> }[]; images?: { bufferView?: number; mimeType?: string }[] };
  for (const [thing, { textures: index }] of parser.associations) {
    if (!(thing as THREE.Texture).isTexture || index === undefined) continue;
    const def = textures[index], image = images[def?.extensions?.EXT_texture_webp?.source ?? def?.source ?? -1];
    if (image?.bufferView === undefined) continue;
    const bytes = (await parser.getDependency('bufferView', image.bufferView)) as ArrayBuffer;
    keepAsFile(thing as THREE.Texture, new Blob([bytes], { type: image.mimeType }));
  }
}

function store(name: string, gltf: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }): void {
  gltf.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (mat.map) mat.map.anisotropy = 4;
  });
  if (name === KIT) prepareKit(gltf.scene);
  assets.set(name, { scene: gltf.scene, clips: gltf.animations });
}

const modelName = (path: string): string => path.slice(path.lastIndexOf('/') + 1).replace(/\.glb$/, '');

export function loadModelLibrary(onProgress?: (done: number, total: number) => void): Promise<void> {
  loading ??= (async () => {
    const loader = REALISTIC ? unpackWhenWorn(makeLoader()) : makeLoader();
    const entries = Object.entries(urls);
    let done = 0;
    await Promise.all(
      entries.map(async ([path, url]) => {
        store(modelName(path), await loader.parseAsync(await fetchBuffer(url), ''));
        onProgress?.(++done, entries.length);
      })
    );
  })();
  return loading;
}

/**
 * The high-detail creatures are fetched one by one, and only the ones the game asks for: a party member,
 * a creature roaming nearby, a rival's team. All of them together would hold over a gigabyte of textures.
 * A model that fails (offline, say) is not tried again: the creature simply keeps its usual look.
 */
const hdByName = new Map(Object.entries(hdUrls).map(([path, url]) => [modelName(path), url]));
const hdPending = new Map<string, Promise<void>>();
const hdFailed = new Set<string>();
const HD_NOTHING = Promise.resolve();
let hdQueue: Promise<void> = HD_NOTHING;
let hdLoader: GLTFLoader | null = null;

/** What a high-detail model needs done to it before anything may wear it. */
let beforeWorn: (name: string, scene: THREE.Object3D) => Promise<void> = () => HD_NOTHING;
export function prepareHighDetail(work: typeof beforeWorn): void {
  beforeWorn = work;
}

/** Starts fetching a high-detail model unless it is here, on its way or unavailable; resolves when settled. */
export function requestHighDetail(name: string): Promise<void> {
  const url = REALISTIC ? hdByName.get(name) : undefined;
  if (!url || assets.has(name) || hdFailed.has(name)) return HD_NOTHING;
  let job = hdPending.get(name);
  if (!job) {
    job = hdQueue = hdQueue.then(async () => {
      try {
        hdLoader ??= makeLoader();
        const gltf = await hdLoader.parseAsync(await fetchBuffer(url), '');
        await keepPicturesSmall(gltf);
        await beforeWorn(name, gltf.scene);
        store(name, gltf);
      } catch {
        hdFailed.add(name);
      } finally {
        hdPending.delete(name);
      }
    });
    hdPending.set(name, job);
  }
  return job;
}

/** Whether there is a high-detail model at all (some creatures only have their plain one). */
export const hasHighDetail = (name: string): boolean => hdByName.has(name);

/** True while a requested high-detail model is still on its way. */
export function highDetailPending(name: string): boolean {
  return hdPending.has(name);
}

export function hasModelAsset(name: string): boolean {
  return assets.has(name);
}

export function getModelAsset(name: string): ModelAsset {
  const asset = assets.get(name);
  if (!asset) throw new Error(`Model "${name}" is not loaded. Call loadModelLibrary() first.`);
  return asset;
}

/** A fresh, independently posable copy. Geometry and materials stay shared with the library. */
export function instantiateModel(name: string): THREE.Object3D {
  return cloneSkinned(getModelAsset(name).scene);
}

// --------------------------------------------------------------------------
// Environment kit: buildings, trees, rocks and props that share one palette texture.
// --------------------------------------------------------------------------
const KIT = 'env-kit';
const kitBounds = new Map<string, THREE.Box3>();

/** The kit is stored with compact integer vertex data; world batching wants plain floats. */
let kitMaterial: THREE.MeshStandardMaterial | null = null;
/** The palette material every kit piece shares (null until the library has loaded). */
export function getKitMaterial(): THREE.MeshStandardMaterial | null {
  return kitMaterial;
}

function prepareKit(scene: THREE.Object3D): void {
  let shared: THREE.MeshStandardMaterial | null = null;
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geo = mesh.geometry;
    for (const key of Object.keys(geo.attributes)) {
      const src = geo.attributes[key];
      const out = new Float32Array(src.count * src.itemSize);
      for (let i = 0; i < src.count; i++) {
        for (let c = 0; c < src.itemSize; c++) out[i * src.itemSize + c] = src.getComponent(i, c);
      }
      geo.setAttribute(key, new THREE.BufferAttribute(out, src.itemSize));
    }
    if (!shared) {
      shared = mesh.material as THREE.MeshStandardMaterial;
      shared.roughness = 0.86;
      shared.metalness = 0;
      if (shared.map) {
        // Palette texture: mip levels would bleed neighbouring swatches into each other.
        shared.map.generateMipmaps = false;
        shared.map.minFilter = THREE.LinearFilter;
        shared.map.needsUpdate = true;
      }
    }
    mesh.material = shared;
  });
  kitMaterial = shared;
}

export function hasKitPiece(name: string): boolean {
  return !!assets.get(KIT)?.scene.getObjectByName(name);
}

/** A copy of one kit piece (origin at its base centre). Geometry and material are shared. */
export function getKitPiece(name: string): THREE.Object3D {
  const source = getModelAsset(KIT).scene.getObjectByName(name);
  if (!source) throw new Error(`Environment piece "${name}" is missing from the kit.`);
  const copy = source.clone(true);
  copy.position.set(0, 0, 0);
  return copy;
}

/** Unscaled bounding box of a kit piece. */
export function getKitBounds(name: string): THREE.Box3 {
  let box = kitBounds.get(name);
  if (!box) {
    const piece = getKitPiece(name);
    piece.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(piece);
    kitBounds.set(name, box);
  }
  return box;
}

export function findClip(clips: THREE.AnimationClip[], ...names: string[]): THREE.AnimationClip | undefined {
  for (const name of names) {
    const exact = clips.find((c) => c.name === name);
    if (exact) return exact;
  }
  for (const name of names) {
    const lower = name.toLowerCase();
    const loose = clips.find((c) => c.name.toLowerCase().includes(lower));
    if (loose) return loose;
  }
  return undefined;
}

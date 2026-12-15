import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * Real, rigged and animated 3D models (glTF binaries in ./models).
 * Everything is loaded once before the game starts so models can be instanced synchronously.
 * Credits and licences: see CREDITS.md (all CC0).
 */
export interface ModelAsset {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
}

const urls = import.meta.glob('./models/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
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
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load model ${url}`);
  return response.arrayBuffer();
}

export function loadModelLibrary(onProgress?: (done: number, total: number) => void): Promise<void> {
  loading ??= (async () => {
    const loader = new GLTFLoader();
    const entries = Object.entries(urls);
    let done = 0;
    await Promise.all(
      entries.map(async ([path, url]) => {
        const name = path.slice(path.lastIndexOf('/') + 1).replace(/\.glb$/, '');
        const gltf = await loader.parseAsync(await fetchBuffer(url), '');
        gltf.scene.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (mat.map) mat.map.anisotropy = 4;
        });
        if (name === KIT) prepareKit(gltf.scene);
        assets.set(name, { scene: gltf.scene, clips: gltf.animations });
        onProgress?.(++done, entries.length);
      })
    );
  })();
  return loading;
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

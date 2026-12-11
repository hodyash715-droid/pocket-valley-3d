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

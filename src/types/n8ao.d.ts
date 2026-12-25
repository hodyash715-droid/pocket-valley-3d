declare module 'n8ao' {
  import type * as THREE from 'three';
  import { Pass } from 'three/examples/jsm/postprocessing/Pass.js';
  export class N8AOPass extends Pass {
    constructor(scene: THREE.Scene, camera: THREE.Camera, width?: number, height?: number);
    scene: THREE.Scene;
    camera: THREE.Camera;
    beautyRenderTarget: THREE.WebGLRenderTarget;
    configuration: Record<string, unknown>;
    transparencyRenderTargetDWFalse: THREE.WebGLRenderTarget;
    transparencyRenderTargetDWTrue: THREE.WebGLRenderTarget;
    depthCopyPass: { material: THREE.ShaderMaterial; render(renderer: THREE.WebGLRenderer): void };
    renderTransparency(renderer: THREE.WebGLRenderer): void;
    setDisplayMode(mode: string): void;
    setQualityMode(mode: string): void;
    dispose(): void;
  }
}

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/**
 * Subtle Nintendo-Switch / Ghibli-inspired sunlit vibrancy & soft vignette grade.
 * Runs in linear space right before OutputPass (tone mapping + sRGB conversion).
 */
const SunlitGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uSaturation: { value: 1.11 },
    uWarmth: { value: 0.025 },
    uVignette: { value: 0.16 },
    uTint: { value: new THREE.Color(1, 1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uSaturation;
    uniform float uWarmth;
    uniform float uVignette;
    uniform vec3 uTint;
    varying vec2 vUv;

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // Gentle sunlit vibrancy boost
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // Subtle warm sunlight lift in midtones/highlights, crisp cool balance in shadows
      float hiMask = smoothstep(0.15, 0.85, luma);
      col += vec3(uWarmth, uWarmth * 0.55, -uWarmth * 0.45) * hiMask;

      // Time-of-day colour grade (warm at sunset, cool under the moon)
      col *= uTint;

      // Very gentle edge vignette for diorama & third-person cinematic framing
      vec2 centered = vUv - 0.5;
      float dist = dot(centered, centered) * 2.15;
      col *= 1.0 - clamp(dist * uVignette, 0.0, 0.24);

      gl_FragColor = vec4(max(col, vec3(0.0)), tex.a);
    }
  `,
};

export interface PostFxPipeline {
  render(scene: THREE.Scene, camera: THREE.Camera): void;
  resize(width: number, height: number, pixelRatio?: number): void;
  setBloomStrength(strength: number): void;
  /** Colour grade multiplier for the time of day. */
  setTint(tint: THREE.Color): void;
  /** Turns the glow pass on or off (phones drop it when the frame rate sags). */
  setBloomEnabled(on: boolean): void;
  dispose(): void;
}

export function createPostFxPipeline(
  renderer: THREE.WebGLRenderer,
  initialScene: THREE.Scene,
  initialCamera: THREE.Camera,
  width: number,
  height: number,
  /** Phone profile: no multisampling, glow blurred at half size. Looks close, costs far less. */
  lite = false
): PostFxPipeline {
  try {
    const isWebGL2 = renderer.capabilities.isWebGL2;
    const renderTarget = new THREE.WebGLRenderTarget(
      Math.max(1, width),
      Math.max(1, height),
      {
        type: THREE.HalfFloatType,
        samples: isWebGL2 && !lite ? 4 : 0,
      }
    );

    const composer = new EffectComposer(renderer, renderTarget);
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    composer.setSize(width, height);

    const renderPass = new RenderPass(initialScene, initialCamera);
    // High threshold (0.94) ensures ONLY genuine emissive glows (flames, electric sparks,
    // orbs, gym torches, water glints, battle VFX) bloom softly while sunlit grass stays crisp.
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, width), Math.max(1, height)),
      0.34, // strength
      0.52, // radius
      0.94  // threshold
    );
    const gradePass = new ShaderPass(SunlitGradeShader);
    const outputPass = new OutputPass();

    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(gradePass);
    composer.addPass(outputPass);

    return {
      render(scene: THREE.Scene, camera: THREE.Camera): void {
        renderPass.scene = scene;
        renderPass.camera = camera;
        composer.render();
      },
      resize(w: number, h: number, pixelRatio?: number): void {
        const safeW = Math.max(1, w);
        const safeH = Math.max(1, h);
        const ratio = pixelRatio ?? Math.min(window.devicePixelRatio || 1, 2);
        composer.setPixelRatio(ratio);
        composer.setSize(safeW, safeH);
        bloomPass.resolution.set(safeW, safeH);
        if (lite) bloomPass.setSize(Math.max(1, (safeW * ratio) / 2), Math.max(1, (safeH * ratio) / 2));
      },
      setBloomStrength(strength: number): void {
        bloomPass.strength = strength;
      },
      setTint(tint: THREE.Color): void {
        (gradePass.uniforms.uTint.value as THREE.Color).copy(tint);
      },
      setBloomEnabled(on: boolean): void {
        bloomPass.enabled = on;
      },
      dispose(): void {
        bloomPass.dispose();
        composer.dispose();
        renderTarget.dispose();
      },
    };
  } catch {
    // Graceful direct fallback if HalfFloat / multisampled FBO isn't supported
    return {
      render(scene: THREE.Scene, camera: THREE.Camera): void {
        renderer.render(scene, camera);
      },
      resize(): void {
        // renderer already resized by caller
      },
      setBloomStrength(): void {
        // no-op
      },
      setTint(): void {
        // no-op
      },
      setBloomEnabled(): void {
        // no-op
      },
      dispose(): void {
        // no-op
      },
    };
  }
}

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { N8AOPass } from 'n8ao';
import { getQualitySettings, onQualityChange, type QualitySettings } from './quality';
import { createBattleLens, type BattleLens } from './battleLens';
import { forgetView, keepMirror, rememberView, wetMirrorWanted } from './weatherSurfaces';
import { createVolumetricPass, type VolumetricPass, type VolumetricState } from './volumetricFog';
import { lightenSeeThrough } from './seeThrough';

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

/**
 * Filmic grade for the realistic (computer) picture: calmer colours, a gentle contrast curve
 * around middle grey, cool shadows and warm highlights, a soft vignette and a fine moving grain.
 * Runs in linear light before tone mapping, like the painted grade it replaces.
 */
const FilmGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uSaturation: { value: 1.06 },
    uContrast: { value: 1.24 },
    uVignette: { value: 0.34 },
    uGrain: { value: 0.018 },
    uTime: { value: 0 },
    uTint: { value: new THREE.Color(1, 1, 1) },
  },
  vertexShader: SunlitGradeShader.vertexShader,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uTime;
    uniform vec3 uTint;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = max(tex.rgb, vec3(0.0));

      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // calmer, more natural colour: strong primaries lose a little more than soft ones
      float chroma = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));
      // (limited: in the heart of a flash the pull would turn colours negative, and those end as black holes)
      col = max(mix(vec3(luma), col, uSaturation - min(chroma, 4.0) * 0.12), vec3(0.0));

      // contrast around middle grey, in a log-like space so highlights do not clip
      vec3 lg = log2(col + 1e-4) - log2(0.18);
      col = exp2(lg * uContrast + log2(0.18)) - 1e-4;

      // split tone: cool shadows, warm highlights
      float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float hi = smoothstep(0.05, 0.9, l2);
      col *= mix(vec3(0.94, 0.99, 1.06), vec3(1.05, 1.0, 0.93), hi);

      col *= uTint;

      vec2 c = vUv - 0.5;
      float v = smoothstep(0.85, 0.2, length(c * vec2(1.0, 0.82)));
      col *= mix(1.0 - uVignette, 1.0, v);

      // grain, stronger in the darks the way film is
      float n = hash12(gl_FragCoord.xy + fract(uTime * 13.7) * 431.0) - 0.5;
      col += n * uGrain * (0.35 + 0.65 * (1.0 - smoothstep(0.0, 0.6, l2))) * (l2 + 0.03);

      gl_FragColor = vec4(max(col, vec3(0.0)), 1.0); // grass and snow used the alpha for a message to the contact shadows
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
  /** Realistic picture: haze and light shafts for this frame. */
  setVolumetrics(state: VolumetricState): void;
  /** Realistic picture: colour fades at night the way eyes and cameras see it. */
  setDaylight(daylight: number): void;
  /** Turns the contact-shadow pass on or off (realistic picture only; a slow computer drops it). */
  setAoEnabled(on: boolean): void;
  /** Realistic picture: battle depth of field (distance to keep sharp, or null) and lens timing. */
  setLens(camera: THREE.PerspectiveCamera, focus: number | null, dt: number): void;
  /** Realistic picture: a heavy blow bends the lens at this screen point (0..1 uv). */
  lensHit(uv: THREE.Vector2, power: number, color: number): void;
  dispose(): void;
}

/**
 * Contact shadows are worked out from the depth picture, which turns blades of grass a pixel wide into
 * black scratches. Grass shades its own foot instead and marks its pixels with a low alpha (GRASS_ALPHA);
 * the pass that mixes the contact shadows in goes easy on those.
 */
function spareGrass(pass: N8AOPass): void {
  const ao = pass as unknown as { configureEffectCompositer(...a: unknown[]): void; standardCompositerMaterial?: THREE.ShaderMaterial };
  const patch = (): void => {
    const mat = ao.standardCompositerMaterial;
    if (!mat || mat.fragmentShader.includes('grassPixel')) return;
    // several flashes on top of each other pass the largest number a pixel can hold; what follows would
    // turn that into black holes in the middle of the light. And one lone pixel now and then comes out broken
    // or blinding, and would hang in the air as a glowing dot: it may be no brighter than those around it
    mat.fragmentShader = mat.fragmentShader.replace(
      'void main() {',
      `vec3 whole(vec3 c) {
        for (int i = 0; i < 3; i++) c[i] = isnan(c[i]) || isinf(c[i]) ? 100.0 : clamp(c[i], 0.0, 100.0);
        return c;
      }
      void main() {`
    ).replace(
      'vec4 sceneTexel = texture2D(sceneDiffuse, vUv);',
      `vec4 sceneTexel = texture2D(sceneDiffuse, vUv);
        sceneTexel.rgb = whole(sceneTexel.rgb);
        if (max(sceneTexel.r, max(sceneTexel.g, sceneTexel.b)) > 20.0) {
          vec2 px = 2.0 / vec2(textureSize(sceneDiffuse, 0));
          vec3 around = max(max(whole(texture2D(sceneDiffuse, vUv + vec2(px.x, 0.0)).rgb), whole(texture2D(sceneDiffuse, vUv - vec2(px.x, 0.0)).rgb)),
            max(whole(texture2D(sceneDiffuse, vUv + vec2(0.0, px.y)).rgb), whole(texture2D(sceneDiffuse, vUv - vec2(0.0, px.y)).rgb)));
          sceneTexel.rgb = min(sceneTexel.rgb, around);
        }`
    ).replace(
      'finalAo = mix(finalAo, 1.0, fogFactor);',
      `finalAo = mix(finalAo, 1.0, fogFactor);
        float grassPixel = 1.0 - smoothstep(0.2, 0.42, sceneTexel.a);
        finalAo = mix(finalAo, 1.0, grassPixel * mix(1.0, 0.7, smoothstep(0.10, 0.19, sceneTexel.a)));`
    );
    mat.needsUpdate = true;
  };
  const configure = ao.configureEffectCompositer.bind(pass);
  ao.configureEffectCompositer = (...a) => {
    configure(...a);
    patch();
  };
  patch();
}

export function createPostFxPipeline(
  renderer: THREE.WebGLRenderer,
  initialScene: THREE.Scene,
  initialCamera: THREE.Camera,
  width: number,
  height: number,
  /** Phone profile: no multisampling, glow blurred at half size. Looks close, costs far less. */
  lite = false,
  /** Computer profile: contact shadows (ambient occlusion) and the filmic grade. */
  realistic = false
): PostFxPipeline {
  try {
    const isWebGL2 = renderer.capabilities.isWebGL2;
    const renderTarget = new THREE.WebGLRenderTarget(
      Math.max(1, width),
      Math.max(1, height),
      {
        type: THREE.HalfFloatType,
        // the realistic picture smooths its edges where the world is drawn; the passes after it only paint
        // whole screens, which have no edges to smooth and cost four times the memory traffic for nothing
        samples: isWebGL2 && !lite && !realistic ? 4 : 0,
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
    const gradePass = new ShaderPass(realistic ? FilmGradeShader : SunlitGradeShader);
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__pvGrade = gradePass;
    const outputPass = new OutputPass();

    // Realistic picture: the contact-shadow pass draws the scene itself (multisampled, with a depth
    // texture it reads back), so it takes the place of the plain render pass.
    let aoPass: N8AOPass | null = null;
    let volPass: VolumetricPass | null = null;
    let volState: VolumetricState | null = null;
    let lens: BattleLens | null = null;
    let volSteps = 12;
    let pixelW = Math.max(1, width) * Math.min(window.devicePixelRatio || 1, 2);
    let pixelH = Math.max(1, height) * Math.min(window.devicePixelRatio || 1, 2);
    if (realistic) {
      aoPass = new N8AOPass(initialScene, initialCamera, Math.max(1, width), Math.max(1, height));
      if (isWebGL2) aoPass.beautyRenderTarget.samples = getQualitySettings().msaa;
      spareGrass(aoPass);
      lightenSeeThrough(aoPass);
      Object.assign(aoPass.configuration, {
        aoRadius: 2.4,
        distanceFalloff: 1.0,
        intensity: 3.6,
        depthAwareUpsampling: true,
        color: new THREE.Color(0x0b0d10),
        gammaCorrection: false,
      });
      const applyAoQuality = (q: QualitySettings): void => {
        if (!aoPass) return;
        if (isWebGL2 && aoPass.beautyRenderTarget.samples !== q.msaa) {
          aoPass.beautyRenderTarget.samples = q.msaa;
          aoPass.beautyRenderTarget.dispose(); // rebuilt with the new edge smoothing on the next frame
        }
        Object.assign(aoPass.configuration, {
          aoSamples: q.aoSamples,
          denoiseSamples: q.aoDenoise,
          denoiseRadius: q.aoHalfRes ? 10 : 12,
          halfRes: q.aoHalfRes,
        });
      };
      applyAoQuality(getQualitySettings());
      onQualityChange(applyAoQuality);
      composer.addPass(aoPass);
      volPass = createVolumetricPass();
      volPass.setDepth(aoPass.beautyRenderTarget.depthTexture);
      const applyVolQuality = (q: QualitySettings): void => {
        volSteps = q.volSteps;
        if (q.volSteps > 0) volPass?.setSteps(q.volSteps);
      };
      applyVolQuality(getQualitySettings());
      onQualityChange(applyVolQuality);
      composer.addPass(volPass.pass);
      lens = createBattleLens();
      lens.setDepth(aoPass.beautyRenderTarget.depthTexture);
      const applyLensQuality = (q: QualitySettings): void =>
        lens?.setMaxBlur(q.dofBlur, q.dofBlur > 10 ? 0.6 : 0.85);
      applyLensQuality(getQualitySettings());
      onQualityChange(applyLensQuality);
      composer.addPass(lens.dof);
      if (import.meta.env.DEV) Object.assign(window as unknown as Record<string, unknown>, { __pvAo: aoPass, __pvVol: volPass.pass, __pvDof: lens.dof });
    } else {
      composer.addPass(renderPass);
    }
    composer.addPass(bloomPass);
    if (lens) composer.addPass(lens.impact);
    composer.addPass(gradePass);
    composer.addPass(outputPass);

    return {
      render(scene: THREE.Scene, camera: THREE.Camera): void {
        renderPass.scene = scene;
        renderPass.camera = camera;
        if (aoPass) {
          aoPass.scene = scene;
          aoPass.camera = camera;
        }
        if (realistic) gradePass.uniforms.uTime.value = performance.now() / 1000;
        if (volPass) {
          volPass.pass.enabled = !!volState && volSteps > 0;
          if (volPass.pass.enabled && volState) {
            volPass.setDepth(aoPass?.beautyRenderTarget.depthTexture ?? null);
            volPass.update(camera, scene, volState, performance.now() / 1000);
          }
        }
        lens?.setDepth(aoPass?.beautyRenderTarget.depthTexture ?? null);
        const eye = camera as THREE.PerspectiveCamera;
        if (aoPass?.enabled) keepMirror(renderer, aoPass.beautyRenderTarget, eye, wetMirrorWanted());
        composer.render();
        if (aoPass?.enabled) rememberView(eye, aoPass.beautyRenderTarget);
      },
      resize(w: number, h: number, pixelRatio?: number): void {
        const safeW = Math.max(1, w);
        const safeH = Math.max(1, h);
        const ratio = pixelRatio ?? Math.min(window.devicePixelRatio || 1, 2);
        composer.setPixelRatio(ratio);
        composer.setSize(safeW, safeH);
        forgetView();
        pixelW = safeW * ratio;
        pixelH = safeH * ratio;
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
      setAoEnabled(on: boolean): void {
        if (aoPass) aoPass.enabled = on;
      },
      setVolumetrics(state: VolumetricState): void {
        volState = state;
      },
      setLens(camera: THREE.PerspectiveCamera, focus: number | null, dt: number): void {
        lens?.update(camera, focus, dt, pixelW, pixelH);
      },
      lensHit(uv: THREE.Vector2, power: number, color: number): void {
        lens?.hit(uv, power, color);
      },
      setDaylight(daylight: number): void {
        if (realistic) gradePass.uniforms.uSaturation.value = 0.72 + 0.34 * daylight;
      },
      dispose(): void {
        aoPass?.dispose();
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
      setAoEnabled(): void {
        // no-op
      },
      setDaylight(): void {
        // no-op
      },
      setVolumetrics(): void {
        // no-op
      },
      setLens(): void {
        // no-op
      },
      lensHit(): void {
        // no-op
      },
      dispose(): void {
        // no-op
      },
    };
  }
}

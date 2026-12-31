import * as THREE from 'three';

/**
 * Generates a warm, sunlit studio-sky PMREM IBL environment texture procedurally
 * (zero external HDRIs). Applying this as `scene.environment` gives PBR materials
 * realistic sky-blue top reflections, golden sun specular highlights, and lush
 * meadow ground bounce instead of flat dark shadows.
 */
export function createSunlitEnvironmentMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  // Gradient sky sphere with warm sunlit zenith, crisp horizon, and lush green bounce below
  const skyGeo = new THREE.SphereGeometry(20, 32, 20);
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 512;
  skyCanvas.height = 256;
  const ctx = skyCanvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#1e74d8');
    grad.addColorStop(0.24, '#5eb8ff');
    grad.addColorStop(0.46, '#ccecff');
    grad.addColorStop(0.51, '#fff3d6');
    grad.addColorStop(0.57, '#8bc368');
    grad.addColorStop(0.76, '#568d45');
    grad.addColorStop(1.0, '#365c30');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Bright golden sun disc + warm solar halo in upper-right sky
    const sunHalo = ctx.createRadialGradient(360, 76, 4, 360, 76, 78);
    sunHalo.addColorStop(0, 'rgba(255, 254, 240, 1.0)');
    sunHalo.addColorStop(0.18, 'rgba(255, 244, 205, 0.92)');
    sunHalo.addColorStop(0.48, 'rgba(255, 230, 170, 0.35)');
    sunHalo.addColorStop(1, 'rgba(255, 225, 160, 0.0)');
    ctx.fillStyle = sunHalo;
    ctx.fillRect(0, 0, 512, 256);

    // Soft bright cloud bands for glossy reflections on orbs, shells & eyes
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    const clouds = [
      [85, 92, 54, 16],
      [215, 84, 66, 18],
      [445, 98, 48, 14],
      [150, 108, 40, 11],
    ];
    for (const [cx, cy, rx, ry] of clouds) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.mapping = THREE.EquirectangularReflectionMapping;

  const skyMat = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  // Extra emissive sun key orb so metallic/clearcoat specular highlights sparkle cleanly
  const sunBall = new THREE.Mesh(
    new THREE.SphereGeometry(2.4, 16, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 4.1, 3.2) })
  );
  sunBall.position.set(9.5, 11.5, 8.5);
  envScene.add(sunBall);

  // Soft sky-blue fill panel opposite the sun
  const fillPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 10),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.4, 1.8, 2.3),
      side: THREE.DoubleSide,
    })
  );
  fillPanel.position.set(-11, 7, -8);
  fillPanel.lookAt(0, 0, 0);
  envScene.add(fillPanel);

  const envRT = pmrem.fromScene(envScene, 0.035);
  skyTex.dispose();
  skyGeo.dispose();
  skyMat.dispose();
  sunBall.geometry.dispose();
  (sunBall.material as THREE.Material).dispose();
  fillPanel.geometry.dispose();
  (fillPanel.material as THREE.Material).dispose();
  pmrem.dispose();

  return envRT.texture;
}

/** The parts of the sky the reflection map follows (the world's atmosphere state has them all). */
export interface SkyLightState {
  hour: number;
  zenith: THREE.Color;
  horizon: THREE.Color;
  hemiGround: THREE.Color;
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  sunGlow: number;
  overcast: number;
  daylight: number;
}

export interface DynamicSkyEnvironment {
  texture: THREE.Texture;
  /** Re-bakes the reflection map when the sky has moved on enough to notice. */
  update(sky: SkyLightState, dt: number): void;
  dispose(): void;
}

/** The parts of three's reflection maker that soften the finished map, sharp to blurred. */
interface Softener {
  _cubeSize: number;
  _sceneToCubeUV(scene: THREE.Scene, near: number, far: number, map: THREE.WebGLRenderTarget): void;
  _applyPMREM(map: THREE.WebGLRenderTarget): void;
  _blur(map: THREE.WebGLRenderTarget, from: number, to: number, sigma: number, axis: THREE.Vector3): void;
  _halfBlur(from: THREE.WebGLRenderTarget, into: THREE.WebGLRenderTarget, lodIn: number, lodOut: number, sigma: number, way: string, axis: THREE.Vector3): void;
}

/**
 * The six sides of the sky, as three paints them, but without the plain box it lays behind them: the box is hidden
 * completely, and three builds its program anew for every map and throws it away again.
 */
function paintSides(renderer: THREE.WebGLRenderer, side: number, sky: THREE.Scene, near: number, far: number, map: THREE.WebGLRenderTarget): void {
  const eye = new THREE.PerspectiveCamera(90, 1, near, far);
  const { autoClear, toneMapping } = renderer;
  renderer.autoClear = false;
  renderer.toneMapping = THREE.NoToneMapping;
  for (let i = 0; i < 6; i++) {
    const axis = i % 3;
    const up = i === 1 ? -1 : 1;
    const ahead = i < 3 ? 1 : -1;
    eye.up.set(0, axis === 1 ? 0 : up, axis === 1 ? up : 0);
    eye.lookAt(axis === 0 ? ahead : 0, axis === 1 ? ahead : 0, axis === 2 ? ahead : 0);
    map.viewport.set(axis * side, i > 2 ? side : 0, side, side);
    map.scissor.copy(map.viewport);
    renderer.setRenderTarget(map);
    renderer.render(sky, eye);
  }
  renderer.toneMapping = toneMapping;
  renderer.autoClear = autoClear;
}

/** What `_applyPMREM` does in one go, cut into its single drawings. */
function softening(renderer: THREE.WebGLRenderer, maker: Softener, map: THREE.WebGLRenderTarget): (() => void)[] {
  const drawings: (() => void)[] = [];
  const now = maker._applyPMREM;
  const half = maker._halfBlur;
  maker._halfBlur = (...all) => {
    all[6] = all[6].clone();
    drawings.push(() => {
      const before = renderer.getRenderTarget();
      const clearing = renderer.autoClear;
      renderer.autoClear = false;
      half.apply(maker, all);
      renderer.autoClear = clearing;
      renderer.setRenderTarget(before);
    });
  };
  delete (maker as Partial<Softener>)._applyPMREM;
  maker._applyPMREM(map);
  maker._applyPMREM = now;
  delete (maker as Partial<Softener>)._halfBlur;
  return drawings;
}

/**
 * Realistic picture: the light that bounces off every surface comes from the sky as it is right
 * now (blue noon, orange dusk, dark night, grey rain) instead of one fixed sunny studio. The map is
 * baked from a tiny gradient sky with a sun disc, and only again when the sky has changed.
 */
export function createDynamicSkyEnvironment(renderer: THREE.WebGLRenderer): DynamicSkyEnvironment {
  const pmrem = new THREE.PMREMGenerator(renderer);
  // a soft sky needs no more than half of three's usual size, and working it out anew takes a quarter of the time:
  // it happens in the middle of play, whenever the hour has moved on
  const inside = pmrem as unknown as { _setSize(side: number): void }, setSize = inside._setSize.bind(pmrem);
  inside._setSize = () => setSize(128);
  const envScene = new THREE.Scene();
  const uniforms = {
    uZenith: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uGround: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color() },
    uSun: { value: 1 },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uGround;
      uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uSun;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float up = clamp(d.y, -1.0, 1.0);
        vec3 sky = mix(uHorizon, uZenith, pow(max(up, 0.0), 0.55));
        // the ground below the horizon is the lit valley floor, darker than the sky
        vec3 ground = mix(uHorizon * 0.55, uGround * 0.6, smoothstep(0.0, 0.25, -up));
        vec3 col = up >= 0.0 ? sky : ground;
        float s = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunColor * (pow(s, 900.0) * 60.0 + pow(s, 12.0) * 0.6) * uSun;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyGeo = new THREE.SphereGeometry(10, 48, 24);
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  let target: THREE.WebGLRenderTarget | null = null;
  const proxy = new THREE.Texture();
  const api: DynamicSkyEnvironment = {
    texture: proxy,
    update: () => undefined,
    dispose: () => undefined,
  };

  let lastHour = -99;
  let lastOvercast = -1;
  /** How green the ground was: somebody who comes from the meadows into a valley of clay stands on another ground at once. */
  let lastLean = 0;
  let cooldown = 0;
  /** What is left to do for the next map: it is softened step by step, one a picture, so that no picture has to wait. */
  let steps: (() => void)[] = [];
  const softener = pmrem as unknown as Softener;
  softener._sceneToCubeUV = (scene, near, far, map) => paintSides(renderer, softener._cubeSize, scene, near, far, map);
  const softenAtOnce = softener._applyPMREM.bind(pmrem);
  const bake = (atOnce: boolean): void => {
    softener._applyPMREM = atOnce ? softenAtOnce : (map) => void (steps = softening(renderer, softener, map));
    const next = pmrem.fromScene(envScene, 0, 0.1, 100);
    const show = (): void => {
      target?.dispose();
      target = next;
      api.texture = next.texture;
    };
    if (atOnce) show();
    else steps.push(show);
  };

  api.update = (sky: SkyLightState, dt: number): void => {
    cooldown -= dt;
    if (steps.length) return steps.shift()!();
    const hourMove = Math.abs(sky.hour - lastHour);
    const { r, g, b } = sky.hemiGround;
    const lean = (g - r) / (r + g + b + 1e-3);
    const moved = Math.min(hourMove, 24 - hourMove) > 0.2 || Math.abs(sky.overcast - lastOvercast) > 0.08 || Math.abs(lean - lastLean) > 0.2;
    if (!moved || cooldown > 0) return;
    cooldown = 1.2;
    const jump = lastHour < 0 || Math.min(hourMove, 24 - hourMove) > 0.6; // the first one, and after a night's sleep
    lastHour = sky.hour;
    lastOvercast = sky.overcast;
    lastLean = lean;
    uniforms.uZenith.value.copy(sky.zenith);
    uniforms.uHorizon.value.copy(sky.horizon);
    uniforms.uGround.value.copy(sky.hemiGround);
    uniforms.uSunDir.value.copy(sky.sunDir);
    uniforms.uSunColor.value.copy(sky.sunColor);
    uniforms.uSun.value = sky.sunGlow * (1 - sky.overcast * 0.85) * Math.max(0, Math.min(1, sky.sunDir.y * 4));
    bake(jump);
  };
  api.dispose = (): void => {
    target?.dispose();
    skyGeo.dispose();
    skyMat.dispose();
    pmrem.dispose();
  };
  return api;
}

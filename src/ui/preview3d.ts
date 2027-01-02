import { createTrophyModel } from '../models/trophy';
import * as THREE from 'three';
import { REALISTIC } from '../rendering/quality';
import { indoors } from '../rendering/weatherSurfaces';
import { getSpecies } from '../data/creatures';
import type { CreatureModelHandle, ElementType } from '../types/game';
import type { ModelsAndVfxContract } from '../types/modules';

const ELEMENT_ACCENT_COLORS: Record<ElementType, number> = {
  grass: 0x4fd972,
  fire: 0xff7b36,
  water: 0x45b5ff,
  electric: 0xffd93b,
  metal: 0x9fb4c4,
  rock: 0xc9b08a,
  wind: 0x8be2f2,
  normal: 0xe6dcc8,
};

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        for (const m of mat) m.dispose();
      } else if (mat) {
        mat.dispose();
      }
    }
  });
}

/**
 * Generates a lightweight procedural sunlit studio PMREM environment target
 * so clearcoat creatures and metallic badges display rich sky & studio reflections
 * with zero external assets. Caller owns and disposes the returned RenderTarget.
 */
function createStudioEnvRT(
  renderer: THREE.WebGLRenderer,
  variant: 'creature' | 'badge'
): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 256;
  skyCanvas.height = 128;
  const ctx = skyCanvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    if (variant === 'creature') {
      grad.addColorStop(0.0, '#2c84e2');
      grad.addColorStop(0.28, '#81ceff');
      grad.addColorStop(0.49, '#fff7e2');
      grad.addColorStop(0.56, '#c7dba8');
      grad.addColorStop(0.78, '#7ea86d');
      grad.addColorStop(1.0, '#4f6e49');
    } else {
      grad.addColorStop(0.0, '#fff7dc');
      grad.addColorStop(0.26, '#bfefff');
      grad.addColorStop(0.48, '#fff1be');
      grad.addColorStop(0.56, '#c99438');
      grad.addColorStop(0.8, '#6e4c1d');
      grad.addColorStop(1.0, '#36230d');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    // Bright overhead softbox highlight band for crisp specular catchlights
    const sunGrad = ctx.createRadialGradient(184, 38, 3, 184, 38, 44);
    sunGrad.addColorStop(0, 'rgba(255, 254, 244, 1)');
    sunGrad.addColorStop(0.35, 'rgba(255, 245, 208, 0.72)');
    sunGrad.addColorStop(1, 'rgba(255, 240, 190, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, 256, 128);

    // Secondary cool rim studio strip
    ctx.fillStyle = 'rgba(220, 244, 255, 0.55)';
    ctx.fillRect(28, 34, 52, 16);
    if (variant === 'badge') {
      ctx.fillStyle = 'rgba(255, 248, 220, 0.75)';
      ctx.fillRect(108, 26, 44, 14);
    }
  }

  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.mapping = THREE.EquirectangularReflectionMapping;

  const domeGeo = new THREE.SphereGeometry(18, 24, 16);
  const domeMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  // Warm studio key softbox orb
  const keyOrbGeo = new THREE.SphereGeometry(2.2, 14, 10);
  const keyOrbMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(variant === 'badge' ? 5.2 : 4.2, 4.4, 3.3),
  });
  const keyOrb = new THREE.Mesh(keyOrbGeo, keyOrbMat);
  keyOrb.position.set(8.5, 10.5, 8.0);
  envScene.add(keyOrb);

  // Cool sky-blue studio rim softbox panel
  const rimPanelGeo = new THREE.PlaneGeometry(12, 8);
  const rimPanelMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.5, 2.1, 2.8),
    side: THREE.DoubleSide,
  });
  const rimPanel = new THREE.Mesh(rimPanelGeo, rimPanelMat);
  rimPanel.position.set(-10, 6.5, -7.5);
  rimPanel.lookAt(0, 0, 0);
  envScene.add(rimPanel);

  // Warm floor bounce card
  const bounceGeo = new THREE.PlaneGeometry(14, 14);
  const bounceMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(variant === 'badge' ? 1.8 : 1.25, variant === 'badge' ? 1.35 : 1.22, 0.95),
    side: THREE.DoubleSide,
  });
  const bounceCard = new THREE.Mesh(bounceGeo, bounceMat);
  bounceCard.position.set(0, -9, 2);
  bounceCard.lookAt(0, 0, 0);
  envScene.add(bounceCard);

  const envRT = pmrem.fromScene(envScene, 0.032);

  skyTex.dispose();
  domeGeo.dispose();
  domeMat.dispose();
  keyOrbGeo.dispose();
  keyOrbMat.dispose();
  rimPanelGeo.dispose();
  rimPanelMat.dispose();
  bounceGeo.dispose();
  bounceMat.dispose();
  pmrem.dispose();

  return envRT;
}

/** Soft radial pedestal glow sprite texture */
function createPedestalGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.42, 'rgba(255, 255, 255, 0.42)');
    g.addColorStop(0.78, 'rgba(255, 255, 255, 0.1)');
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A little to the side, so that the tail shows too. */
const FRONT = 0.3;

export interface StarterPreviewController {
  setSpecies(speciesId: string): void;
  dispose(): void;
}

/** Dedicated mini WebGL studio viewport: a live 3D starter creature on a glowing pedestal. It looks at the player; a drag turns it round. */
export function createStarterPreview3D(
  canvas: HTMLCanvasElement,
  models: ModelsAndVfxContract
): StarterPreviewController {
  let renderer: THREE.WebGLRenderer | null = null;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });
  } catch {
    return {
      setSpecies() {},
      dispose() {},
    };
  }

  const width = canvas.clientWidth || 276;
  const height = canvas.clientHeight || 248;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  // computers: living skin scatters light, so the studio lamps are turned down
  const soft = REALISTIC ? 0.55 : 0.8;
  const scene = new THREE.Scene();
  const envRT = createStudioEnvRT(renderer, 'creature');
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.85 * soft;

  const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 40);
  camera.position.set(0, 1.42, 3.85);
  camera.lookAt(0, 0.7, 0);

  // 3-Point Studio + Elemental Bounce Lighting
  const hemi = new THREE.HemisphereLight(0xfffef6, 0x82a37a, 0.78 * soft);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff4d6, REALISTIC ? 1.5 : 1.8);
  keyLight.position.set(3.2, 5.4, 4.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x88ccff, 1.15);
  rimLight.position.set(-3.6, 3.0, -3.2);
  scene.add(rimLight);

  const bounceLight = new THREE.PointLight(0x4fd972, 1.35 * soft * soft, 6.5);
  bounceLight.position.set(0, 0.42, 0.95);
  scene.add(bounceLight);

  // Multi-tier glowing showcase turntable pedestal
  const pedestalGroup = new THREE.Group();

  const baseGeo = new THREE.CylinderGeometry(1.06, 1.24, 0.24, 36);
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0xf6f1e4,
    roughness: 0.36,
    metalness: 0.12,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = -0.12;
  pedestalGroup.add(baseMesh);

  const inlayGeo = new THREE.CylinderGeometry(0.92, 0.96, 0.04, 36);
  const inlayMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.55,
  });
  const inlayMesh = new THREE.Mesh(inlayGeo, inlayMat);
  inlayMesh.position.y = 0.01;
  pedestalGroup.add(inlayMesh);

  const ringGeo = new THREE.TorusGeometry(1.04, 0.048, 16, 44);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x4fd972,
    emissive: 0x4fd972,
    emissiveIntensity: 0.65,
    roughness: 0.28,
    metalness: 0.2,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.y = 0.025;
  pedestalGroup.add(ringMesh);

  const glowTex = createPedestalGlowTexture();
  const glowGeo = new THREE.PlaneGeometry(2.1, 2.1);
  const glowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0x4fd972,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glowDisc = new THREE.Mesh(glowGeo, glowMat);
  glowDisc.rotation.x = -Math.PI / 2;
  glowDisc.position.y = 0.036;
  pedestalGroup.add(glowDisc);

  scene.add(pedestalGroup);

  const turntable = new THREE.Group();
  scene.add(turntable);

  let currentHandle: CreatureModelHandle | null = null;
  let currentPivot: THREE.Group | null = null;
  let disposed = false;
  let rafId: number | null = null;
  let lastTime = performance.now();
  let elapsed = 0;

  // Interactive horizontal drag-to-spin
  let dragging = false;
  let dragStartX = 0;
  let dragSpinVelocity = 0;
  /** Seconds since the player let go: after a moment it turns back to face them. */
  let released = 9;

  const onPointerDown = (e: PointerEvent) => {
    dragging = true;
    dragStartX = e.clientX;
    dragSpinVelocity = 0;
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - dragStartX;
    dragStartX = e.clientX;
    turntable.rotation.y += dx * 0.014;
    dragSpinVelocity = dx * 0.014;
  };
  const onPointerUp = (e: PointerEvent) => {
    dragging = false;
    released = 0;
    canvas.releasePointerCapture?.(e.pointerId);
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  let lastW = width;
  let lastH = height;

  const tick = (now: number) => {
    if (disposed || !renderer) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    elapsed += dt;

    if (!dragging) {
      released += dt;
      turntable.rotation.y += dragSpinVelocity;
      dragSpinVelocity *= 0.9;
      if (released > 2.5) {
        const front = FRONT + Math.sin(elapsed * 0.7) * 0.32;
        const off = Math.atan2(Math.sin(front - turntable.rotation.y), Math.cos(front - turntable.rotation.y));
        turntable.rotation.y += off * Math.min(1, dt * 3);
      }
    }
    glowMat.opacity = 0.32 + Math.sin(elapsed * 2.4) * 0.09;
    ringMat.emissiveIntensity = 0.58 + Math.sin(elapsed * 2.4) * 0.16;

    // computers: the detailed model arrived while the plain one was on show
    if (currentHandle && models.creatureUpgradeReady(currentHandle)) {
      const turn = turntable.rotation.y;
      api.setSpecies(currentHandle.speciesId);
      turntable.rotation.y = turn;
    }
    currentHandle?.update(dt, elapsed);

    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (cw > 0 && ch > 0 && (cw !== lastW || ch !== lastH)) {
      lastW = cw;
      lastH = ch;
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch, false);
    }

    indoors(() => renderer?.render(scene, camera));
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);

  const api = {
    setSpecies(speciesId: string) {
      if (disposed) return;
      if (currentPivot) {
        turntable.remove(currentPivot);
        currentPivot = null;
      }
      if (currentHandle) {
        currentHandle.dispose();
        currentHandle = null;
      }

      const sp = getSpecies(speciesId);
      const accent = ELEMENT_ACCENT_COLORS[sp.type] ?? 0xf5b935;
      bounceLight.color.setHex(accent);
      ringMat.color.setHex(accent);
      ringMat.emissive.setHex(accent);
      glowMat.color.setHex(accent);

      const handle = models.createCreatureModel(speciesId);
      handle.setAnim('idle');

      // Wrap handle.group in a pivot so handle.update() animations never overwrite our framing
      const pivot = new THREE.Group();
      pivot.add(handle.group);
      pivot.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(pivot);
      const size = new THREE.Vector3();
      box.getSize(size);

      const maxDim = Math.max(size.x, size.y, size.z * 0.72, 0.5); // on four legs they are long: that is no reason to show them small
      const targetScale = 1.56 / maxDim;
      pivot.scale.setScalar(targetScale);

      // Re-ground at pedestal surface y = 0.03 and center X/Z
      pivot.updateMatrixWorld(true);
      const scaledBox = new THREE.Box3().setFromObject(pivot);
      const scaledCenter = new THREE.Vector3();
      scaledBox.getCenter(scaledCenter);
      pivot.position.x -= scaledCenter.x;
      pivot.position.z -= scaledCenter.z;
      pivot.position.y += 0.03 - scaledBox.min.y;

      turntable.add(pivot);
      turntable.rotation.y = FRONT;
      dragSpinVelocity = 0;
      released = 9;
      currentPivot = pivot;
      currentHandle = handle;
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);

      if (currentPivot) {
        turntable.remove(currentPivot);
        currentPivot = null;
      }
      if (currentHandle) {
        currentHandle.dispose();
        currentHandle = null;
      }
      glowTex.dispose();
      disposeObject3D(pedestalGroup);
      scene.environment = null;
      envRT.dispose();
      scene.clear();
      renderer?.dispose();
      renderer = null;
    },
  };
  return api;
}

export interface BadgePreviewController {
  dispose(): void;
}

/** Dedicated mini WebGL jewel-studio viewport that spins the gleaming 3D Stonecrest Hall Badge */
export function createBadgePreview3D(
  canvas: HTMLCanvasElement,
  models: ModelsAndVfxContract,
  kind: 'crest' | 'cup' = 'crest'
): BadgePreviewController {
  let renderer: THREE.WebGLRenderer | null = null;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });
  } catch {
    return { dispose() {} };
  }

  const width = canvas.clientWidth || 226;
  const height = canvas.clientHeight || 210;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const envRT = createStudioEnvRT(renderer, 'badge');
  scene.environment = envRT.texture;
  scene.environmentIntensity = 1.22;

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
  camera.position.set(0, 0.25, 3.65);
  camera.lookAt(0, 0, 0);

  // Jewel-box 3-point + orbiting highlight rig
  const hemi = new THREE.HemisphereLight(0xfffbe6, 0x7a5620, 0.9);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff3c4, 2.0);
  keyLight.position.set(3.2, 4.4, 5.0);
  scene.add(keyLight);

  const coolRimLight = new THREE.DirectionalLight(0x88e6ff, 1.3);
  coolRimLight.position.set(-3.4, 2.6, -3.0);
  scene.add(coolRimLight);

  const bounceLight = new THREE.PointLight(0xffbd42, 1.25, 9);
  bounceLight.position.set(0, -2.0, 1.8);
  scene.add(bounceLight);

  const sparkleLight = new THREE.PointLight(0xfff6d1, 2.5, 11);
  sparkleLight.position.set(-2.2, 1.6, 2.5);
  scene.add(sparkleLight);

  // Subtle decorative golden halo ring behind the badge
  const haloGeo = new THREE.TorusGeometry(1.06, 0.025, 12, 48);
  const haloMat = new THREE.MeshStandardMaterial({
    color: 0xffe280,
    emissive: 0xf5b935,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.85,
  });
  const haloRing = new THREE.Mesh(haloGeo, haloMat);
  haloRing.position.z = -0.35;
  scene.add(haloRing);

  const holder = new THREE.Group();
  const badgeGroup = kind === 'cup' ? createTrophyModel() : models.createGymBadgeModel();

  // Center and scale nicely to fill stage
  badgeGroup.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(badgeGroup);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.25);
  const fitScale = 1.68 / maxDim;
  badgeGroup.scale.multiplyScalar(fitScale);
  badgeGroup.position.set(-center.x * fitScale, -center.y * fitScale, -center.z * fitScale);

  holder.add(badgeGroup);
  scene.add(holder);

  let disposed = false;
  let rafId: number | null = null;
  let lastTime = performance.now();
  let elapsed = 0;

  let lastW = width;
  let lastH = height;

  const tick = (now: number) => {
    if (disposed || !renderer) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    elapsed += dt;

    holder.rotation.y = elapsed * 1.1;
    holder.rotation.x = Math.sin(elapsed * 1.4) * 0.16;
    holder.position.y = Math.sin(elapsed * 2.2) * 0.08;

    haloRing.rotation.z = -elapsed * 0.35;
    haloRing.rotation.y = Math.sin(elapsed * 0.8) * 0.25;

    sparkleLight.position.x = Math.cos(elapsed * 2.1) * 2.6;
    sparkleLight.position.y = 1.2 + Math.sin(elapsed * 1.7) * 0.9;

    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (cw > 0 && ch > 0 && (cw !== lastW || ch !== lastH)) {
      lastW = cw;
      lastH = ch;
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch, false);
    }

    indoors(() => renderer?.render(scene, camera));
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);

  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      haloGeo.dispose();
      haloMat.dispose();
      disposeObject3D(holder);
      scene.environment = null;
      envRT.dispose();
      scene.clear();
      renderer?.dispose();
      renderer = null;
    },
  };
}

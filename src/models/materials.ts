import * as THREE from 'three';

/**
 * Next-Gen PBR, Clearcoat, Fresnel Sunlit Sheen, Procedural Canvas Micro-Textures,
 * Expressive Eyes, Grounded Contact Shadows, and Safe Disposal Utilities for Pocket Valley 3D.
 *
 * Calibrated for:
 * - Sunlit PMREM environment map (`scene.environment`, intensity ~0.75)
 * - Selective UnrealBloomPass (`threshold: 0.94`) -> emissiveIntensity >= 1.4 blooms softly,
 *   while diffuse surfaces stay cleanly below 0.9 for razor-sharp sunlit daylight!
 */

export interface MaterialOptions {
  roughness?: number;
  metalness?: number;
  emissive?: number;
  emissiveIntensity?: number;
  flatShading?: boolean;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  map?: THREE.Texture;
  bumpMap?: THREE.Texture;
  bumpScale?: number;
  envMapIntensity?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  sheen?: number;
  sheenRoughness?: number;
  sheenColor?: number;
  reflectivity?: number;
  ior?: number;
}

/** Shared immutable procedural textures — never disposed per model instance */
const SHARED_TEXTURES = new Set<THREE.Texture>();

function registerSharedTexture(tex: THREE.CanvasTexture): THREE.CanvasTexture {
  tex.needsUpdate = true;
  SHARED_TEXTURES.add(tex);
  return tex;
}

/**
 * Stylized PBR material with optional Fresnel sunlit rim sheen, micro-bump, and clearcoat.
 * Always returns MeshPhysicalMaterial (subclass of MeshStandardMaterial) so glow-white
 * blending and PMREM sky reflections work uniformly across every model.
 */
export function createStdMat(color: number, opts: MaterialOptions = {}): THREE.MeshPhysicalMaterial {
  const hasSheen = opts.sheen !== undefined ? opts.sheen > 0 : (opts.metalness ?? 0) < 0.35;
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: opts.roughness ?? 0.54,
    metalness: opts.metalness ?? 0.04,
    emissive: opts.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    flatShading: opts.flatShading ?? false,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    map: opts.map ?? null,
    bumpMap: opts.bumpMap ?? null,
    bumpScale: opts.bumpScale ?? (opts.bumpMap ? 0.018 : 0),
    envMapIntensity: opts.envMapIntensity ?? 0.92,
    clearcoat: opts.clearcoat ?? 0,
    clearcoatRoughness: opts.clearcoatRoughness ?? 0.16,
    sheen: opts.sheen ?? (hasSheen ? 0.28 : 0),
    sheenRoughness: opts.sheenRoughness ?? 0.68,
    sheenColor: new THREE.Color(opts.sheenColor ?? 0xfff5dc),
    reflectivity: opts.reflectivity ?? 0.55,
  });
}

/**
 * High-gloss clearcoat PBR material for eyes, shells, metallic cannons, crystal spikes,
 * Bond Seeds, and the golden Stone Crest — catches crisp sunlit PMREM sky reflections!
 */
export function createClearcoatMat(
  color: number,
  opts: MaterialOptions = {}
): THREE.MeshPhysicalMaterial {
  return createStdMat(color, {
    roughness: 0.18,
    metalness: 0.08,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.28,
    sheen: 0.08,
    ...opts,
  });
}

/** Backwards-compatible glossy helper backed by clearcoat MeshPhysicalMaterial */
export function createGlossyMat(
  color: number,
  opts: MaterialOptions = {}
): THREE.MeshPhysicalMaterial {
  return createClearcoatMat(color, {
    roughness: 0.16,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    ...opts,
  });
}

/**
 * Creature organic skin/fur material with warm sunlit Fresnel rim sheen and tactile micro-bump.
 */
export function createCreatureSkinMat(
  color: number,
  opts: MaterialOptions = {}
): THREE.MeshPhysicalMaterial {
  return createStdMat(color, {
    roughness: 0.52,
    metalness: 0.02,
    sheen: 0.36,
    sheenRoughness: 0.62,
    sheenColor: 0xfff3d1,
    bumpMap: getOrganicScaleBumpTexture() ?? undefined,
    bumpScale: 0.011,
    envMapIntensity: 0.88,
    ...opts,
  });
}

/**
 * HDR bloom-ready elemental energy/core material (linear luminance cleanly > 0.94 bloom threshold).
 */
export function createHdrGlowMat(
  color: number,
  emissive: number,
  emissiveIntensity = 2.0,
  opts: MaterialOptions = {}
): THREE.MeshPhysicalMaterial {
  return createStdMat(color, {
    roughness: 0.18,
    metalness: 0.02,
    emissive,
    emissiveIntensity,
    clearcoat: 0.4,
    clearcoatRoughness: 0.14,
    sheen: 0,
    ...opts,
  });
}

/* =========================================================================
 * PROCEDURAL CANVAS MICRO-DETAIL TEXTURES & BUMP MAPS
 * ========================================================================= */

let cachedShadowTex: THREE.CanvasTexture | null = null;
let cachedSpiralTex: THREE.CanvasTexture | null = null;
let cachedOrganicBumpTex: THREE.CanvasTexture | null = null;
let cachedCragBumpTex: THREE.CanvasTexture | null = null;
let cachedFeatherBumpTex: THREE.CanvasTexture | null = null;
let cachedFabricBumpTex: THREE.CanvasTexture | null = null;
let cachedShellScuteSet: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;

/** Deterministic pseudo-random helper for clean repeatable procedural textures */
function seededHash(x: number, y: number, seed = 13): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/** Organic subtle speckled / soft-scale micro-bump map for starters & stylized creatures */
export function getOrganicScaleBumpTexture(): THREE.CanvasTexture | null {
  if (cachedOrganicBumpTex) return cachedOrganicBumpTex;
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Soft overlapping organic dimple/scale cells
  for (let i = 0; i < 220; i++) {
    const cx = seededHash(i, 1, 7) * size;
    const cy = seededHash(i, 2, 7) * size;
    const r = 6 + seededHash(i, 3, 7) * 12;
    const bright = seededHash(i, 4, 7) > 0.42;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = cx + ox;
        const py = cy + oy;
        if (px < -r || px > size + r || py < -r || py > size + r) continue;
        const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
        if (bright) {
          grad.addColorStop(0, 'rgba(178, 178, 178, 0.34)');
          grad.addColorStop(1, 'rgba(128, 128, 128, 0)');
        } else {
          grad.addColorStop(0, 'rgba(84, 84, 84, 0.28)');
          grad.addColorStop(1, 'rgba(128, 128, 128, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  cachedOrganicBumpTex = registerSharedTexture(tex);
  return cachedOrganicBumpTex;
}

/** Hexagonal tortoise scute pattern (neutral tinted color + relief bump map) for Aquashell & Tidaltort */
export function getShellScuteTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} | null {
  if (cachedShellScuteSet) return cachedShellScuteSet;
  if (typeof document === 'undefined') return null;

  const size = 256;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const colCtx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bumpCtx = bumpCanvas.getContext('2d');

  if (!colCtx || !bumpCtx) return null;

  // Base warm highlight neutral (multiplied by material.color)
  colCtx.fillStyle = '#e8dfd6';
  colCtx.fillRect(0, 0, size, size);

  bumpCtx.fillStyle = '#505050';
  bumpCtx.fillRect(0, 0, size, size);

  const hexR = 32;
  const dx = hexR * 1.5;
  const dy = hexR * Math.sqrt(3);

  const drawHex = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  for (let row = -1; row <= Math.ceil(size / dy) + 1; row++) {
    for (let col = -1; col <= Math.ceil(size / dx) + 1; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 !== 0 ? dy * 0.5 : 0);

      // Subtle shaded scute plate on color canvas
      const gradC = colCtx.createRadialGradient(cx, cy, 4, cx, cy, hexR * 0.92);
      gradC.addColorStop(0, '#ffffff');
      gradC.addColorStop(0.75, '#e6dcd2');
      gradC.addColorStop(1, '#b59d8a');
      drawHex(colCtx, cx, cy, hexR * 0.9);
      colCtx.fillStyle = gradC;
      colCtx.fill();
      colCtx.lineWidth = 3.5;
      colCtx.strokeStyle = '#826b58';
      colCtx.stroke();

      // Raised pillowed hexagonal bump on bump canvas
      const gradB = bumpCtx.createRadialGradient(cx, cy, 2, cx, cy, hexR * 0.92);
      gradB.addColorStop(0, '#f2f2f2');
      gradB.addColorStop(0.78, '#c2c2c2');
      gradB.addColorStop(1, '#343434');
      drawHex(bumpCtx, cx, cy, hexR * 0.92);
      bumpCtx.fillStyle = gradB;
      bumpCtx.fill();
      bumpCtx.lineWidth = 4;
      bumpCtx.strokeStyle = '#1c1c1c';
      bumpCtx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  cachedShellScuteSet = {
    map: registerSharedTexture(map),
    bumpMap: registerSharedTexture(bumpMap),
  };
  return cachedShellScuteSet;
}

/** Rugged rocky crag & fissure bump map for Pebblor & Granitox */
export function getCragRockBumpTexture(): THREE.CanvasTexture | null {
  if (cachedCragBumpTex) return cachedCragBumpTex;
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#848484';
  ctx.fillRect(0, 0, size, size);

  // Chiseled stone facets & mineral speckles
  for (let i = 0; i < 160; i++) {
    const cx = seededHash(i, 1, 29) * size;
    const cy = seededHash(i, 2, 29) * size;
    const r = 10 + seededHash(i, 3, 29) * 24;
    const shade = Math.floor(72 + seededHash(i, 4, 29) * 125);
    const sides = 5 + Math.floor(seededHash(i, 5, 29) * 3);
    const rot = seededHash(i, 6, 29) * Math.PI * 2;

    ctx.beginPath();
    for (let s = 0; s < sides; s++) {
      const a = rot + (s / sides) * Math.PI * 2;
      const rr = r * (0.72 + seededHash(i * 11 + s, s, 31) * 0.45);
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.36)`;
    ctx.fill();
  }

  // Crisp dark mineral cracks / rock fissures
  ctx.strokeStyle = 'rgba(28, 28, 28, 0.58)';
  ctx.lineWidth = 2.2;
  for (let c = 0; c < 22; c++) {
    let px = seededHash(c, 1, 41) * size;
    let py = seededHash(c, 2, 41) * size;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let step = 0; step < 5; step++) {
      px += (seededHash(c * 7 + step, 3, 41) - 0.5) * 44;
      py += (seededHash(c * 7 + step, 4, 41) - 0.5) * 44;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  cachedCragBumpTex = registerSharedTexture(tex);
  return cachedCragBumpTex;
}

/** Soft directional plumage feather-sheen bump texture for Breezeling */
export function getFeatherSheenBumpTexture(): THREE.CanvasTexture | null {
  if (cachedFeatherBumpTex) return cachedFeatherBumpTex;
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#7e7e7e';
  ctx.fillRect(0, 0, size, size);

  // Scalloped layered plumage arcs + fine barb strokes
  const rows = 10;
  const cols = 8;
  const rw = size / cols;
  const rh = size / rows;
  for (let r = -1; r <= rows + 1; r++) {
    for (let c = -1; c <= cols + 1; c++) {
      const cx = (c + (r % 2 === 0 ? 0 : 0.5)) * rw;
      const cy = r * rh;
      const grad = ctx.createRadialGradient(cx, cy - rh * 0.2, 2, cx, cy, rw * 0.72);
      grad.addColorStop(0, 'rgba(218, 218, 218, 0.55)');
      grad.addColorStop(0.75, 'rgba(145, 145, 145, 0.35)');
      grad.addColorStop(1, 'rgba(55, 55, 55, 0.45)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rw * 0.56, rh * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  cachedFeatherBumpTex = registerSharedTexture(tex);
  return cachedFeatherBumpTex;
}

/** Crisp fine woven canvas / jacket fabric bump map for Hero & NPC outfits */
export function getFabricWeaveBumpTexture(): THREE.CanvasTexture | null {
  if (cachedFabricBumpTex) return cachedFabricBumpTex;
  if (typeof document === 'undefined') return null;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  const step = 4;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const checker = ((x / step) + (y / step)) % 2 === 0;
      ctx.fillStyle = checker ? '#989898' : '#6c6c6c';
      ctx.fillRect(x, y, step - 1, step - 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  cachedFabricBumpTex = registerSharedTexture(tex);
  return cachedFabricBumpTex;
}

function getContactShadowTexture(): THREE.CanvasTexture | null {
  if (cachedShadowTex) return cachedShadowTex;
  if (typeof document === 'undefined') return null;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(14, 24, 34, 0.48)');
  grad.addColorStop(0.56, 'rgba(16, 26, 36, 0.24)');
  grad.addColorStop(1, 'rgba(18, 28, 36, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  cachedShadowTex = registerSharedTexture(tex);
  return cachedShadowTex;
}

/** Grounded soft circular contact shadow disc sitting cleanly at y = 0.02 */
export function createContactShadow(radiusX = 0.55, radiusZ = radiusX): THREE.Mesh {
  const geo = new THREE.CircleGeometry(1, 24);
  const tex = getContactShadowTexture();
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    color: tex ? new THREE.Color(0.32, 0.24, 0.18) : 0x1a222b, // nearly black: this disc takes no light, and at night anything brighter would shine
    transparent: true,
    opacity: tex ? 0.94 : 0.3,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(geo, mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.02;
  disc.scale.set(radiusX, radiusZ, 1);
  disc.renderOrder = 1;
  disc.userData.isContactShadow = true;
  return disc;
}

export interface EyeOptions {
  size?: number;
  irisColor?: number;
  glowIris?: boolean;
  glowIntensity?: number;
  scaleY?: number;
  scaleX?: number;
  angryTilt?: number;
}

/**
 * Expressive clearcoat glossy dark eye with vibrant colored iris accent, live sky reflections,
 * and twin crisp white specular catchlight dots. Faces +Z in local space.
 */
export function createExpressiveEye(opts: EyeOptions = {}): THREE.Group {
  const size = opts.size ?? 0.085;
  const scaleX = opts.scaleX ?? 1.0;
  const scaleY = opts.scaleY ?? 1.15;
  const eyeGroup = new THREE.Group();

  // Main high-clearcoat glossy dark eyeball that reflects the sunlit PMREM sky!
  const baseGeo = new THREE.SphereGeometry(size, 16, 12);
  const baseMat = createClearcoatMat(0x11151d, {
    roughness: 0.07,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.45,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.scale.set(scaleX, scaleY, 0.56);
  eyeGroup.add(baseMesh);

  // Colored iris ring / lower crescent highlight if non-black iris provided
  if (
    opts.irisColor !== undefined &&
    opts.irisColor !== 0x181818 &&
    opts.irisColor !== 0x1b1f23 &&
    opts.irisColor !== 0x1a1a1a
  ) {
    const irisGeo = new THREE.SphereGeometry(size * 0.79, 14, 10);
    const irisMat = createClearcoatMat(opts.irisColor, {
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      emissive: opts.glowIris ? opts.irisColor : 0x000000,
      emissiveIntensity: opts.glowIris ? (opts.glowIntensity ?? 1.45) : 0,
    });
    const irisMesh = new THREE.Mesh(irisGeo, irisMat);
    irisMesh.scale.set(scaleX * 0.95, scaleY * 0.92, 0.46);
    irisMesh.position.set(0, -size * 0.07, size * 0.22);
    eyeGroup.add(irisMesh);

    // Inner dark pupil over iris
    const pupilGeo = new THREE.SphereGeometry(size * 0.45, 10, 8);
    const pupilMat = createClearcoatMat(0x0d0f15, {
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    });
    const pupilMesh = new THREE.Mesh(pupilGeo, pupilMat);
    pupilMesh.scale.set(scaleX * 0.84, scaleY * 0.94, 0.4);
    pupilMesh.position.set(0, 0, size * 0.43);
    eyeGroup.add(pupilMesh);
  }

  // Primary bright white upper-left specular catchlight dot (clean un-bloomed crisp white)
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xf4f8ff });
  const bigGlint = new THREE.Mesh(new THREE.SphereGeometry(size * 0.27, 8, 8), glintMat);
  bigGlint.scale.set(1, 1, 0.45);
  bigGlint.position.set(-size * 0.24 * scaleX, size * 0.3 * scaleY, size * 0.55);
  eyeGroup.add(bigGlint);

  // Secondary tiny white lower-right catchlight dot
  const smallGlint = new THREE.Mesh(new THREE.SphereGeometry(size * 0.13, 8, 8), glintMat);
  smallGlint.scale.set(1, 1, 0.45);
  smallGlint.position.set(size * 0.22 * scaleX, -size * 0.24 * scaleY, size * 0.53);
  eyeGroup.add(smallGlint);

  if (opts.angryTilt) {
    eyeGroup.rotation.z = opts.angryTilt;
  }

  return eyeGroup;
}

/** Crisp 256x256 spiral belly texture for Ripploon */
export function getRipploonSpiralTexture(): THREE.CanvasTexture | null {
  if (cachedSpiralTex) return cachedSpiralTex;
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;

  // Transparent background outside the crisp white belly disc
  ctx.clearRect(0, 0, size, size);

  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
  ctx.fillStyle = '#f2f7ff';
  ctx.fill();

  // Subtle soft blue inner rim
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#c5ddff';
  ctx.stroke();

  // Iconic bold navy-blue Archimedean spiral
  ctx.beginPath();
  const turns = 2.85;
  const maxR = size * 0.36;
  const steps = 160;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2 - Math.PI * 0.35;
    const r = t * maxR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#18376b';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedSpiralTex = registerSharedTexture(tex);
  return cachedSpiralTex;
}

/** Enable shadow casting & receiving for sculpted solid meshes in a subtree */
export function enableShadows(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.userData.isContactShadow || obj.userData.noShadow) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      } else {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    }
  });
}

/** Tracked material snapshot for smooth radiant white glow blending (hit flash + evolution) */
export interface GlowMaterialEntry {
  mat: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  baseEmissive: THREE.Color;
  baseEmissiveIntensity: number;
}

const WHITE_COLOR = new THREE.Color(0xffffff);

export function collectGlowMaterials(root: THREE.Object3D): GlowMaterialEntry[] {
  const seen = new Set<THREE.MeshStandardMaterial>();
  const entries: GlowMaterialEntry[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !obj.userData.isContactShadow) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial && !seen.has(m)) {
          seen.add(m);
          entries.push({
            mat: m,
            baseColor: m.color.clone(),
            baseEmissive: m.emissive.clone(),
            baseEmissiveIntensity: m.emissiveIntensity,
          });
        }
      }
    }
  });
  return entries;
}

export function applyGlowWhite(entries: GlowMaterialEntry[], amount: number): void {
  const t = Math.max(0, Math.min(1, amount));
  for (const e of entries) {
    e.mat.color.copy(e.baseColor).lerp(WHITE_COLOR, t * 0.92);
    e.mat.emissive.copy(e.baseEmissive).lerp(WHITE_COLOR, t);
    // Boost into glorious HDR bloom during evolution peak & crisp hit flash!
    e.mat.emissiveIntensity = e.baseEmissiveIntensity + (2.35 - e.baseEmissiveIntensity * 0.35) * t;
  }
}

/** Create a symmetric curved 3D leaf mesh pointing upward/outward */
export function createLeafGeometry(length = 0.45, width = 0.22, thickness = 0.03): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.85, length * 0.22, width * 0.72, length * 0.72, 0, length);
  shape.bezierCurveTo(-width * 0.72, length * 0.72, -width * 0.85, length * 0.22, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.45,
    bevelSize: thickness * 0.35,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -thickness / 2);
  return geo;
}

/** Safely dispose geometries, materials, and non-shared textures of an Object3D tree */
export function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      if (obj.geometry) geometries.add(obj.geometry);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m) materials.add(m);
      }
    }
  });

  for (const g of geometries) {
    g.dispose();
  }
  for (const m of materials) {
    const std = m as THREE.MeshStandardMaterial;
    if (std.map && !SHARED_TEXTURES.has(std.map)) {
      std.map.dispose();
    }
    if (std.bumpMap && !SHARED_TEXTURES.has(std.bumpMap)) {
      std.bumpMap.dispose();
    }
    m.dispose();
  }
}

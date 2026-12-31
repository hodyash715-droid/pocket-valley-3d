import * as THREE from 'three';
import { findClip, getModelAsset, instantiateModel } from '../assets/library';
import type { CharacterModelHandle, NpcRole } from '../types/game';
import { createContactShadow, createHdrGlowMat, createStdMat } from './materials';
import { addOutline, applyToonShading } from './toon';
import { REALISTIC } from '../rendering/quality';
import { makeLivingMaterial } from '../rendering/livingSurfaces';
import { whenPersonReady } from './people/cast';
import type { Person } from './people/person';

export interface CharacterModelOptions {
  isPlayer?: boolean;
  /** Stable id of the person, used to pick a consistent look. */
  id?: string;
  role?: NpcRole;
  shirtColor: number;
  hatColor?: number;
  hairColor: number;
}

type BodyKind = 'rogue' | 'rogue-hooded' | 'knight' | 'mage' | 'barbarian';

interface Look {
  body: BodyKind;
  hat: boolean;
  cape: boolean;
  /** Keep the artist's original outfit colours instead of the person's palette. */
  original?: boolean;
}

const BODY_SCALE = 0.85;
const HOP_DURATION = 0.42;

// Everyday looks handed out to trainers and villagers by a hash of their id.
const COMMON_LOOKS: Look[] = [
  { body: 'rogue', hat: false, cape: false },
  { body: 'mage', hat: false, cape: false },
  { body: 'knight', hat: false, cape: false },
  { body: 'rogue-hooded', hat: false, cape: true },
  { body: 'barbarian', hat: false, cape: false },
  { body: 'mage', hat: true, cape: true },
  { body: 'rogue', hat: false, cape: true },
  { body: 'barbarian', hat: true, cape: false },
];

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

function pickLook(o: CharacterModelOptions): Look {
  if (o.isPlayer) return { body: 'rogue', hat: false, cape: false, original: true };
  const id = o.id ?? `${o.shirtColor}-${o.hairColor}`;
  // The wardens and Kai look the same when they return for the Champions' Cup.
  if (id === 'leader-brockton' || id === 'cup-tessa') return { body: 'barbarian', hat: true, cape: true };
  if (id === 'warden-nilo' || id === 'cup-nilo') return { body: 'mage', hat: true, cape: true };
  if (id === 'warden-sol' || id === 'cup-sol') return { body: 'knight', hat: false, cape: true };
  if (id === 'cup-kai') return { body: 'rogue-hooded', hat: false, cape: true };
  if (id === 'cup-oriel') return { body: 'mage', hat: false, cape: true };
  if (id === 'warden-vesna') return { body: 'mage', hat: false, cape: true };
  if (id === 'warden-azhar') return { body: 'mage', hat: false, cape: true };
  if (id.startsWith('zuri')) return { body: 'rogue', hat: false, cape: true };
  if (id.startsWith('caravan-nima')) return { body: 'rogue-hooded', hat: false, cape: true };
  if (id === 'warden-marisol') return { body: 'mage', hat: false, cape: true };
  if (id === 'warden-kapok') return { body: 'mage', hat: false, cape: true };
  if (id === 'warden-horatia') return { body: 'mage', hat: true, cape: true };
  if (id === 'warden-brann') return { body: 'barbarian', hat: false, cape: true };
  if (id.startsWith('vika-')) return { body: 'rogue', hat: false, cape: true };
  if (id === 'volcano-kid-timo') return { body: 'rogue', hat: false, cape: false };
  if (id === 'glass-walker-dunya') return { body: 'rogue-hooded', hat: false, cape: true };
  if (id === 'lava-fisher-rurik') return { body: 'barbarian', hat: true, cape: false };
  if (id.startsWith('tunnel-guide-bruna')) return { body: 'rogue-hooded', hat: false, cape: false };
  if (id.startsWith('nico-')) return { body: 'knight', hat: false, cape: true };
  if (id === 'mushroom-picker-wilma') return { body: 'mage', hat: true, cape: false };
  if (id === 'echo-singer-lina') return { body: 'rogue', hat: false, cape: false };
  if (id === 'drip-counter-edda') return { body: 'mage', hat: false, cape: true };
  if (id === 'cave-swimmer-marlo') return { body: 'barbarian', hat: false, cape: false };
  if (id.startsWith('tilda-')) return { body: 'knight', hat: true, cape: false };
  if (id === 'marble-polisher-otis') return { body: 'barbarian', hat: false, cape: false };
  if (id === 'cloud-fisher-cormac') return { body: 'barbarian', hat: true, cape: false };
  if (id === 'ice-sculptor-anouk') return { body: 'mage', hat: false, cape: true };
  if (id === 'flag-seamstress-philippa') return { body: 'rogue', hat: false, cape: false };
  if (id.startsWith('magnus-')) return { body: 'mage', hat: true, cape: true };
  if (id === 'ring-tosser-greta') return { body: 'rogue', hat: false, cape: false };
  if (id === 'floss-spinner-mirek') return { body: 'barbarian', hat: false, cape: false };
  if (id === 'coaster-tester-rudi') return { body: 'knight', hat: true, cape: false };
  if (id === 'stilt-walker-lena') return { body: 'rogue', hat: false, cape: true };
  if (id.startsWith('penny-')) return { body: 'rogue', hat: false, cape: true };
  if (id === 'bookworm-bette') return { body: 'mage', hat: false, cape: false };
  if (id === 'overdue-oscar') return { body: 'rogue-hooded', hat: false, cape: false };
  if (id === 'leaf-presser-linnea') return { body: 'rogue', hat: false, cape: false };
  if (id === 'crossword-casimir') return { body: 'mage', hat: true, cape: false };
  if (id.startsWith('hugo-')) return { body: 'rogue', hat: false, cape: false };
  if (id === 'fern-counter-ilse') return { body: 'mage', hat: true, cape: false };
  if (id === 'monster-painter-paolo') return { body: 'rogue', hat: false, cape: true };
  if (id === 'bone-polisher-bruno') return { body: 'barbarian', hat: true, cape: false };
  if (id === 'tar-wader-tuula') return { body: 'rogue-hooded', hat: false, cape: false };
  if (id.startsWith('ida-')) return { body: 'rogue', hat: false, cape: false };
  if (id === 'ripple-reader-selma') return { body: 'mage', hat: true, cape: false };
  if (id === 'pebble-skipper-jonne') return { body: 'rogue-hooded', hat: false, cape: false };
  if (id === 'hat-maker-rosalba') return { body: 'mage', hat: true, cape: false };
  if (id === 'sunbather-ingo') return { body: 'barbarian', hat: false, cape: false };
  if (id === 'wing-tester-amadou') return { body: 'rogue', hat: false, cape: true };
  if (id.startsWith('felix-')) return { body: 'knight', hat: false, cape: true };
  if (id.startsWith('driver-dot')) return { body: 'mage', hat: false, cape: false };
  if (id.startsWith('juno-')) return { body: 'rogue', hat: false, cape: true };
  if (id.startsWith('pathfinder-wren')) return { body: 'rogue-hooded', hat: false, cape: true };
  if (id.startsWith('rio-')) return { body: 'rogue', hat: false, cape: true };
  if (id.startsWith('skipper-lani')) return { body: 'rogue-hooded', hat: false, cape: false };
  if (id === 'cup-steward') return { body: 'knight', hat: true, cape: true };
  if (id.includes('guard')) return { body: 'knight', hat: true, cape: true };
  switch (o.role) {
    case 'professor':
      return { body: 'mage', hat: true, cape: true };
    case 'rival':
      return { body: 'rogue-hooded', hat: false, cape: true };
    case 'nurse':
      return { body: 'mage', hat: false, cape: false };
    case 'merchant':
      return { body: 'barbarian', hat: false, cape: false };
    case 'gym-leader':
      return { body: 'knight', hat: true, cape: true };
    default:
      if (id.startsWith('kai')) return { body: 'rogue-hooded', hat: false, cape: true };
      return COMMON_LOOKS[hashId(id) % COMMON_LOOKS.length];
  }
}

// --------------------------------------------------------------------------
// Outfit recolouring: every character shares one swatch-atlas layout
// (8 x 4 gradient cells), so hair and clothing can be repainted per person.
// --------------------------------------------------------------------------
const ATLAS = 512;
const CELL_W = ATLAS / 8;
const CELL_H = ATLAS / 4;
const HAIR_CELL: [number, number] = [1, 0];
const CLOTH_CELL: [number, number] = [0, 1];
const TRIM_CELL: [number, number] = [1, 1];

const variantTextures = new Map<string, THREE.Texture>();

function repaintCell(data: Uint8ClampedArray, cell: [number, number], color: number): void {
  const x0 = cell[0] * CELL_W;
  const y0 = cell[1] * CELL_H;
  let sum = 0;
  for (let y = y0; y < y0 + CELL_H; y++) {
    for (let x = x0; x < x0 + CELL_W; x++) {
      const i = (y * ATLAS + x) * 4;
      sum += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
    }
  }
  const mean = Math.max(1, sum / (CELL_W * CELL_H));
  const r = (color >> 16) & 255;
  const g = (color >> 8) & 255;
  const b = color & 255;
  for (let y = y0; y < y0 + CELL_H; y++) {
    for (let x = x0; x < x0 + CELL_W; x++) {
      const i = (y * ATLAS + x) * 4;
      const lum = data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
      // Keep the painted gradient: scale the new colour by the old relative brightness.
      const f = 0.25 + 0.75 * (lum / mean);
      data[i] = Math.min(255, r * f);
      data[i + 1] = Math.min(255, g * f);
      data[i + 2] = Math.min(255, b * f);
    }
  }
}

function shade(color: number, factor: number): number {
  const r = Math.min(255, Math.round(((color >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((color >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((color & 255) * factor));
  return (r << 16) | (g << 8) | b;
}

function getVariantTexture(base: THREE.Texture, body: BodyKind, o: CharacterModelOptions): THREE.Texture {
  const trim = o.hatColor ?? shade(o.shirtColor, 0.72);
  const key = `${body}|${o.hairColor}|${o.shirtColor}|${trim}`;
  const cached = variantTextures.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS;
  canvas.height = ATLAS;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return base;
  ctx.drawImage(base.image as CanvasImageSource, 0, 0, ATLAS, ATLAS);
  const image = ctx.getImageData(0, 0, ATLAS, ATLAS);
  repaintCell(image.data, HAIR_CELL, o.hairColor);
  repaintCell(image.data, CLOTH_CELL, o.shirtColor);
  repaintCell(image.data, TRIM_CELL, trim);
  ctx.putImageData(image, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = base.wrapS;
  tex.wrapT = base.wrapT;
  tex.anisotropy = 4;
  variantTextures.set(key, tex);
  return tex;
}

/** Builds a crisp double-sided 3D retro speech bubble with a glowing HDR red '!' mark */
export function createAlertBubble(): THREE.Group {
  const bubble = new THREE.Group();
  bubble.position.set(0, 2.04, 0);

  const outlineMat = createStdMat(0x1f2630, { roughness: 0.4, sheen: 0 });
  const whiteMat = createStdMat(0xf8fafc, {
    roughness: 0.25,
    emissive: 0xffffff,
    emissiveIntensity: 0.3,
    sheen: 0,
  });
  const redMat = createHdrGlowMat(0xff2e2e, 0xff2222, 1.65);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 20), outlineMat);
  rim.rotation.x = Math.PI / 2;
  rim.userData.noShadow = true;
  bubble.add(rim);

  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.072, 20), whiteMat);
  face.rotation.x = Math.PI / 2;
  face.userData.noShadow = true;
  bubble.add(face);

  const pointer = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.14, 4), outlineMat);
  pointer.rotation.z = Math.PI;
  pointer.position.set(0, -0.29, 0);
  pointer.scale.set(1, 1, 0.45);
  pointer.userData.noShadow = true;
  bubble.add(pointer);

  const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.145, 6, 8), redMat);
  bar.scale.set(1, 1, 1.45);
  bar.position.set(0, 0.05, 0);
  bar.userData.noShadow = true;
  bubble.add(bar);

  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), redMat);
  dot.scale.set(1, 1, 1.35);
  dot.position.set(0, -0.115, 0);
  dot.userData.noShadow = true;
  bubble.add(dot);

  bubble.visible = false;
  bubble.scale.setScalar(0.001);
  return bubble;
}

type OneShot = 'interact' | 'cheer' | 'throw' | 'land' | 'use' | 'flinch';

/** Gestures only the realistic people know. */
type TrainerMood = 'command' | 'call' | 'slump';

const ONE_SHOT_CLIPS: Record<OneShot, { clip: string; speed: number }> = {
  interact: { clip: 'Interact', speed: 1.5 },
  cheer: { clip: 'Cheer', speed: 1.1 },
  throw: { clip: 'Throw', speed: 1.7 },
  land: { clip: 'Jump_Land', speed: 1.8 },
  use: { clip: 'Use_Item', speed: 1.5 },
  flinch: { clip: 'Hit_A', speed: 1.1 },
};

export function createCharacterModel(options: CharacterModelOptions): CharacterModelHandle {
  const look = pickLook(options);
  const group = new THREE.Group();
  group.name = options.isPlayer ? 'character-player' : 'character-npc';

  const body = instantiateModel(`char-${look.body}`);
  body.scale.setScalar(BODY_SCALE);
  group.add(body);

  // One private material per person (shared geometry, optional repainted outfit).
  let material: THREE.MeshStandardMaterial | null = null;
  const dress = (): void => {
    if (!look.original && material?.map) material.map = getVariantTexture(material.map, look.body, options);
  };
  body.updateMatrixWorld(true);
  const meshScale = new THREE.Vector3();
  body.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (!material) {
      if (REALISTIC) {
        // real surfaces: skin, cloth, leather and armour told apart by colour
        const living = makeLivingMaterial(mesh.material as THREE.MeshStandardMaterial, {
          family: 'skin',
          person: { worldScale: mesh.getWorldScale(meshScale).x, metalLook: look.body === 'knight' || look.body === 'barbarian' ? 1 : 0.25 },
        });
        living.sheen = 0.6;
        living.sheenRoughness = 0.55;
        living.roughness = 0.8;
        living.clearcoat = 0.001; // no lacquer on people: only eyes and dark leather catch a glint
        material = living;
      } else {
        material = (mesh.material as THREE.MeshStandardMaterial).clone();
        material.roughness = 0.82;
        material.metalness = 0;
        applyToonShading(material, 0.25);
      }
      if (!REALISTIC) dress();
    }
    mesh.material = material;
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    if (/_(Hat|Helmet)$/.test(mesh.name)) mesh.visible = look.hat;
    if (/_Cape$/.test(mesh.name)) mesh.visible = look.cape;
  });

  // The hero gets an ink outline; townsfolk keep the painted shading only (one draw per mesh saved).
  if (options.isPlayer && !REALISTIC) addOutline(body);
  const baseShadowRadius = 0.52;
  const shadowDisc = createContactShadow(baseShadowRadius);
  group.add(shadowDisc);

  const alertBubble = createAlertBubble();
  let alertHeight = look.hat && look.body === 'mage' ? 2.75 : 2.3;
  alertBubble.position.y = alertHeight;
  group.add(alertBubble);

  // ==========================
  // SKELETAL ANIMATION
  // ==========================
  const clips = getModelAsset('char-anims').clips;
  const mixer = new THREE.AnimationMixer(body);
  const actionFor = (name: string): THREE.AnimationAction | null => {
    const clip = findClip(clips, name);
    return clip ? mixer.clipAction(clip) : null;
  };
  const idle = actionFor('Idle');
  const walk = actionFor(options.isPlayer ? 'Running_A' : 'Walking_A');
  const run = actionFor('Running_A');
  const air = actionFor('Jump_Idle');
  const oneShots = new Map<OneShot, THREE.AnimationAction>();
  for (const kind of Object.keys(ONE_SHOT_CLIPS) as OneShot[]) {
    const action = actionFor(ONE_SHOT_CLIPS[kind].clip);
    if (!action) continue;
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    oneShots.set(kind, action);
  }

  let current: THREE.AnimationAction | null = null;
  let activeOneShot: THREE.AnimationAction | null = null;
  const fadeTo = (next: THREE.AnimationAction | null, fade: number, speed = 1): void => {
    if (!next) return;
    next.timeScale = speed;
    if (next === current) return;
    next.enabled = true;
    next.reset();
    next.timeScale = speed;
    next.play();
    if (current) next.crossFadeFrom(current, fade, false);
    current = next;
  };

  let isMoving = false;
  let isRunning = false;
  let airborne = false;
  let hopTimer = 0;
  let alertVisible = false;
  let alertPop = 0;
  let disposed = false;

  if (idle) {
    fadeTo(idle, 0);
    // Stagger idles so a crowd does not breathe in unison.
    idle.time = ((hashId(options.id ?? 'hero') % 100) / 100) * idle.getClip().duration;
  }
  mixer.addEventListener('finished', (event) => {
    if (event.action === activeOneShot) activeOneShot = null;
  });

  // Computers: a real person takes the figure's place as soon as their files are here.
  let person: Person | null = null;
  let awaitPerson: (() => void) | null = null;
  if (REALISTIC) {
    awaitPerson = whenPersonReady(options, group, (real) => {
      awaitPerson = null;
      if (disposed) return real.dispose();
      person = real;
      mixer.stopAllAction();
      body.removeFromParent();
      group.add(real.root);
      alertHeight = 2.45;
      shadowDisc.visible = true;
    }, () => {
      dress();
      body.visible = shadowDisc.visible = true;
    });
    // nobody is seen changing from one figure into the other, and this one's clothes are only painted when it stays
    if (awaitPerson) body.visible = shadowDisc.visible = false;
    else if (!person) dress();
  }

  const setMoving = (moving: boolean, running = false): void => {
    isMoving = moving;
    isRunning = running;
  };

  const setAirborne = (on: boolean): void => {
    if (airborne && !on && !isMoving) emote('land');
    airborne = on;
  };

  const emote = (kind: OneShot | TrainerMood): void => {
    if (person) return person.play(kind);
    const action = oneShots.get(kind as OneShot);
    if (!action) return;
    activeOneShot = action;
    current = null;
    fadeTo(action, 0.1, ONE_SHOT_CLIPS[kind as OneShot].speed);
  };

  const setAlert = (visible: boolean): void => {
    if (visible && !alertVisible) alertPop = 0;
    alertVisible = visible;
    alertBubble.visible = visible;
    if (!visible) alertBubble.scale.setScalar(0.001);
  };

  const triggerHop = (): void => {
    hopTimer = HOP_DURATION;
  };

  const update = (dt: number, elapsed: number): void => {
    if (disposed) return;
    awaitPerson?.();
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    if (hopTimer > 0) hopTimer = Math.max(0, hopTimer - safeDt);
    const inAir = airborne || hopTimer > 0;

    if (person) {
      person.update(safeDt, { moving: isMoving, running: isRunning, airborne: inAir });
    } else if (inAir) {
      activeOneShot = null;
      fadeTo(air, 0.1);
    } else if (isMoving) {
      activeOneShot = null;
      if (isRunning) fadeTo(run, 0.14, 1.55);
      else fadeTo(walk, 0.16, options.isPlayer ? 1.18 : 1.35);
    } else if (!activeOneShot) {
      fadeTo(idle, 0.22);
    }
    if (!person) mixer.update(safeDt);

    const shadowScale = baseShadowRadius * (inAir ? 0.78 : 1);
    shadowDisc.scale.set(shadowScale, shadowScale, 1);

    if (alertVisible) {
      alertPop = Math.min(1, alertPop + safeDt * 6.5);
      const overshoot = alertPop < 0.7 ? (alertPop / 0.7) * 1.22 : 1.22 - ((alertPop - 0.7) / 0.3) * 0.22;
      alertBubble.scale.setScalar(Math.max(0.01, overshoot));
      alertBubble.position.y = alertHeight + Math.sin(elapsed * 8.5) * 0.07;
    }
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    mixer.stopAllAction();
    mixer.uncacheRoot(body);
    group.removeFromParent();
    // Geometry and outfit textures belong to the shared library; only the private material goes.
    (material as THREE.MeshStandardMaterial | null)?.dispose();
    person?.dispose();
  };

  return { group, setMoving, setAirborne, emote, setAlert, triggerHop, update, dispose };
}

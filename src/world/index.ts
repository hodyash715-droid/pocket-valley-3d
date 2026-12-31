import * as THREE from 'three';
import { getSpecies, isRareFamily } from '../data/creatures';
import { getZoneAt, WORLD_LAYOUT } from '../data/worldLayout';
import { gameStore } from '../state/gameStore';
import { createWorldTextures } from '../textures/proceduralTextures';
import type {
  CameraMode,
  CharacterModelHandle,
  CreatureModelHandle,
  GrassPatchDefinition,
  InteractableHint,
  NpcDefinition,
  SignDefinition,
  StarterOrbPedestal,
  ZoneId,
} from '../types/game';
import type {
  ModelsAndVfxContract,
  OverworldController,
  WorldCallbacks,
} from '../types/modules';
import { buildAllBuildings } from './buildings';
import { createCompanion } from './companion';
import { createWildlife, type Roamer } from './wildlife';
import type { FieldAccess } from '../types/modules';
import {
  buildWorldEnvironment,
  OVERWORLD_FOG_COLOR,
  OVERWORLD_FOG_FAR,
  OVERWORLD_FOG_NEAR,
  stormSky,
} from './environment';
import {
  buildStaticAabbColliders,
  type CircleCollider,
  clampCameraPosition,
  detectLedgeHop,
  getGroundHeight,
  isPositionFree,
  type LedgeHopPlan,
  resolvePlayerMovement,
} from './terrain';
import { gateTokens, setHeldCrests } from './terrain';
import { type Atmosphere, createAtmosphere, isNightHour } from './atmosphere';
import { createLamps } from './lamps';
import { lampHalos } from './town/halos';
import { townLight } from './town/surfaces';
import { createDuel } from './duel';
import { stage } from '../models/people/person';
import { rehearseLampShadows } from '../rendering/lampShadow';
import { bakeNightLight, setNightLight, shadeNightLight, showNightLight, type NightLamp } from '../rendering/nightLight';
import { aimSightline } from '../rendering/sightline';
import { isTouchDevice, STICK_RUN, touchStick } from '../input/touch';
import { buildEasternRegions } from './regions';
import { buildMistfen } from './mistfen';
import { DESERT, isInDesert } from '../data/desert';
import { createCaravan, createDesert } from './desert';
import { ISLES, isInIsles, isUnderground } from '../data/isles';
import { createIsles, createLaniBoat } from './isles';
import { isInJungle, JUNGLE } from '../data/jungle';
import { createForestArch, createJungle } from './jungle';
import { isInVale, VALE } from '../data/clockwork';
import { createHalt, createVale } from './clockwork';
import { isInVolcano, VOLCANO } from '../data/volcano';
import { createLavaTube, createVolcano } from './volcano';
import { HOLLOW, isInHollow } from '../data/hollow';
import { createHollow, createMolehill } from './hollow';
import { CASTLES, isInCastles } from '../data/castles';
import { createCastles, createLongStair } from './castles';
import { BIG_WHEEL, CAROUSEL, CHAIR_SWING, isInPark, MIRROR_TENT, PARK, TEACUPS } from '../data/park';
import { lookFromSeat, sitDown, standUp, type RideKind } from './park/seats';
import { createMirrorTent, createPark } from './park';
import { DOOR_BOOK, INK_LAKE, isInLibrary, LIBRARY } from '../data/library';
import { createDoorBook, createLibrary } from './library';
import { CROWN, DOOR_STUMP, isInCrown, isInTree, TREE } from '../data/tree';
import { createCrown, createDoorStump, createFoot } from './tree';
import { DALE, DOOR_SHELL, isInDale, TAR } from '../data/dale';
import { createDale, createDoorShell } from './dale';
import { buildFrostveil, FROSTVEIL_CENTER, isOnFrostveil } from './frostveil';
import { isQuestGiver, questBeacon } from '../data/quests';

/** Beacon colours over quest givers. */
const QUEST_NEW_COLOR = 0x6ee05a;
const QUEST_READY_COLOR = 0xffc300;
import { createWeatherFx } from './weatherFx';
import { createRealWeather } from './realWeather';
import { createShelter } from './shelter';
import { soundsAt } from './soundscape';
import { blowWind } from './wind';
import { beginStaticBatch } from './staticBatch';
import { upgradeKitMaterial, upgradeWorldSurfaces, wetUniform } from '../rendering/pbrSurfaces';
import { getKitMaterial, wearLight } from '../assets/library';
import { toonRimUniform } from '../models/toon';
import { livingFillUniform } from '../rendering/livingSurfaces';
import { lensEvents } from '../rendering/battleLens';
import { REALISTIC, getDrawScale, getQualitySettings, onQualityChange } from '../rendering/quality';
import { creatureWind } from '../models/creatureMotion';
import { dressEnergy, Energy, energyCard } from '../vfx/realEnergy';
import { dressDust, dustCard, matterLight } from '../vfx/realMatter';
import { createRealisticBackdrop } from './realisticBackdrop';
import { createRealisticIsle } from './realisticIsle';
import { createTown } from './realisticTown';
import { lampPost } from './town/props';
import { LAMP_POSTS } from '../data/lamps';
import { ISLE_LAMP_POSTS } from './isle/land';

export { createWorldTextures } from '../textures/proceduralTextures';
export { getGroundHeight } from './terrain';

interface NpcRuntime {
  def: NpcDefinition;
  model: CharacterModelHandle;
  x: number;
  z: number;
  facing: number;
  indicator: THREE.Mesh | null;
  alertActive: boolean;
  spottedCooldown: number;
}

interface ActiveNpcWalk {
  npc: NpcRuntime;
  targetX: number;
  targetZ: number;
  resolve: () => void;
}

interface ActiveHopState {
  plan: LedgeHopPlan;
  elapsed: number;
  duration: number;
  startY: number;
  endY: number;
}

type InteractTarget =
  | { kind: 'wild'; animal: Roamer; hint: InteractableHint }
  | { kind: 'starter-orb'; pedestal: StarterOrbPedestal; hint: InteractableHint }
  | { kind: 'heal-station'; hint: InteractableHint }
  | { kind: 'mart-counter'; hint: InteractableHint }
  | { kind: 'npc'; npc: NpcRuntime; hint: InteractableHint }
  | { kind: 'sign'; sign: SignDefinition; hint: InteractableHint };

const PLAYER_RADIUS = 0.45;
const WALK_SPEED = 6.2;
const SPRINT_SPEED = 9.4;
const INTERACT_RANGE = 2.9;
const GROUND_ACCEL = 11.5;
const GROUND_BRAKE = 13.5;
const AIR_CONTROL = 3.2;
const JUMP_VELOCITY = 7.4;
const GRAVITY = 21;
const HOP_DURATION = 0.42;
const HOP_HEIGHT = 0.65; // Pairs cleanly with CharacterModelHandle.triggerHop() (+0.72 local arc) over the 0.58 ledge crest

const BATTLE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyQ', 'KeyE']);
const NPC_DRAW_RANGE = 62;
const NPC_DRAW_RANGE_PHONE = 48; // each person is ~6 skinned draws plus a skeleton to animate
const NPC_SHADOW_RANGE = 24;
/** From here on townsfolk wear their lighter shape, where they have one: on phones as soon as nobody can tell. */
const NPC_FINE_RANGE_PHONE = 10;

/**
 * Turns real-time shadow casting on/off for a whole model; only touches the scene graph when the state flips.
 * The ink line goes with it: on somebody that small it is a black smudge, and it doubles what is drawn.
 */
function setShadowDetail(group: THREE.Object3D, on: boolean): void {
  if (group.userData.shadowDetail === on) return;
  group.userData.shadowDetail = on;
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.userData.castShadowBase === undefined) mesh.userData.castShadowBase = mesh.castShadow;
    mesh.castShadow = on && mesh.userData.castShadowBase === true;
    mesh.userData.farAway = !on; // creatures set their shadow anew in every picture
    if (mesh.userData.isOutline) {
      mesh.userData.shownBase ??= mesh.visible;
      mesh.visible = on && mesh.userData.shownBase === true;
    }
  });
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

/** Distance culling for static scenery (phones only). */
function createFarCull(roots: THREE.Object3D[]) {
  const FAR = 112;
  const TINY_FAR = 58;
  const items: { mesh: THREE.Object3D; x: number; z: number; r: number; hidden: boolean }[] = [];
  const sphere = new THREE.Sphere();
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      for (let q: THREE.Object3D | null = o; q; q = q.parent) if (q.name === 'DistantHorizon') return;
      const inst = o as THREE.InstancedMesh;
      if (inst.isInstancedMesh) {
        if (!inst.boundingSphere) inst.computeBoundingSphere();
        sphere.copy(inst.boundingSphere!);
      } else {
        if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
        sphere.copy(mesh.geometry.boundingSphere!);
      }
      sphere.applyMatrix4(o.matrixWorld);
      if (sphere.radius > 26) return; // ground, water, sky, world-wide batches: always drawn
      items.push({ mesh: o, x: sphere.center.x, z: sphere.center.z, r: sphere.radius, hidden: false });
    });
  }
  let wait = 0;
  return {
    update(dt: number, x: number, z: number): void {
      wait -= dt;
      if (wait > 0) return;
      wait = 0.2;
      for (const item of items) {
        const away = Math.hypot(item.x - x, item.z - z) - item.r;
        const far = item.r < 0.7 ? TINY_FAR : FAR; // a butterfly-sized thing is under a pixel long before the haze
        const hidden = away > (item.hidden ? far - 5 : far);
        if (hidden === item.hidden) continue;
        item.hidden = hidden;
        item.mesh.layers.set(hidden ? 1 : 0);
      }
    },
  };
}

export function createOverworld(
  canvas: HTMLCanvasElement,
  callbacks: WorldCallbacks,
  models: ModelsAndVfxContract
): OverworldController {
  // --- 1. Scene, Camera & Warm Sunlit Lighting Rig (Harmonized with PMREM Sky IBL + Selective Bloom) ---
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fd3fe);
  scene.fog = new THREE.Fog(OVERWORLD_FOG_COLOR, OVERWORLD_FOG_NEAR, OVERWORLD_FOG_FAR);

  const initialWidth = canvas.clientWidth || window.innerWidth || 1280;
  const initialHeight = canvas.clientHeight || window.innerHeight || 720;
  const camera = new THREE.PerspectiveCamera(45, initialWidth / initialHeight, 0.2, 480);

  // Tuned cleanly alongside scene.environment PMREM IBL for crisp sunlit contrast
  const hemiLight = new THREE.HemisphereLight(0xc2e8ff, 0x6ba353, 0.62);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff3d4, 1.48);
  sunLight.castShadow = true;
  // Computers: a 4096 map over a wider square gives crisp, far-reaching shadows.
  const shadowSize = REALISTIC ? getQualitySettings().shadowMap : 1024;
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  if (REALISTIC) {
    onQualityChange((q) => {
      const cam = sunLight.shadow.camera;
      cam.left = cam.bottom = -q.shadowExtent;
      cam.right = cam.top = q.shadowExtent;
      cam.updateProjectionMatrix();
      sunLight.shadow.mapSize.set(q.shadowMap, q.shadowMap);
      sunLight.shadow.map?.dispose();
      sunLight.shadow.map = null; // rebuilt at the new size on the next frame
    });
  }
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = REALISTIC ? 120 : 96;
  const shadowExtent = REALISTIC ? getQualitySettings().shadowExtent : 24;
  if (REALISTIC) sunLight.shadow.radius = 2;
  sunLight.shadow.camera.left = -shadowExtent;
  sunLight.shadow.camera.right = shadowExtent;
  sunLight.shadow.camera.top = shadowExtent;
  sunLight.shadow.camera.bottom = -shadowExtent;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Cool sky-blue rim fill opposite the sun so 3rd-person silhouettes & roofs pop crisply
  const skyRimLight = new THREE.DirectionalLight(0x8bcaff, 0.34);
  skyRimLight.position.set(-18, 16, -20);
  scene.add(skyRimLight);

  // --- 2. Build Procedural Textures, Buildings & Connected World Diorama ---
  const textures = createWorldTextures();
  // Computers: detailed houses, castles and cliffs stand where the model kit's simple ones would
  const town = REALISTIC ? createTown() : null;
  const buildings = buildAllBuildings(textures, models, town);
  const environment = buildWorldEnvironment(textures, town);
  scene.add(environment.group);
  // Computers with the realistic picture: eroded mountains and forests round the valley (null = painted ones)
  const backdrop = createRealisticBackdrop();
  if (backdrop) scene.add(backdrop.group);
  scene.add(buildings.group);
  const regions = buildEasternRegions(textures, town);
  scene.add(regions.group);
  const mistfen = buildMistfen(textures, town);
  scene.add(mistfen.group);
  if (town) {
    LAMP_POSTS.forEach(([x, z], i) => town.craft(x, getGroundHeight(x, z), z, i * 2.4, lampPost));
    town.finish();
    scene.add(town.group);
    environment.lampSpots.push(...town.lights);
  }
  const frostveil = buildFrostveil(textures);
  scene.add(frostveil.group);
  // Computers: the detailed island, built when the ferry first sails there (until then the plain one shows)
  const realIsle = REALISTIC ? createRealisticIsle() : null;
  if (realIsle) scene.add(realIsle.group);
  if (import.meta.env.DEV && realIsle) (window as unknown as Record<string, unknown>).__pvIsle = realIsle;

  // The desert, built when the caravan first goes there; its wagon waits in Crossroads Town
  const desert = createDesert(isTouchDevice());
  scene.add(desert.group);
  const caravan = createCaravan();
  scene.add(caravan.group);
  if (isInDesert(gameStore.getState().playerPos.x)) void desert.prepare();
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__pvDesert = desert;
  // The Coral Isles, built when Lani's boat first sails there; the boat waits at Tidewater's little dock
  const isles = createIsles(isTouchDevice());
  scene.add(isles.group);
  const laniBoat = createLaniBoat();
  scene.add(laniBoat.group);
  if (isInIsles(gameStore.getState().playerPos.x)) void isles.prepare();
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__pvIsles = isles;

  // The jungle, built when Pathfinder Wren first leads there; the old path begins under an arch of roots in Sunlit Forest
  const jungle = createJungle(isTouchDevice());
  scene.add(jungle.group);
  const forestArch = createForestArch(!REALISTIC);
  scene.add(forestArch.group);
  if (isInJungle(gameStore.getState().playerPos.z)) void jungle.prepare();
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__pvJungle = jungle;

  // The Winding Vale, built when Engine Driver Dot first drives there; her train waits in a tunnel beside Meadow Trail
  const vale = createVale(isTouchDevice());
  scene.add(vale.group);
  const halt = createHalt();
  scene.add(halt.group);
  if (isInVale(gameStore.getState().playerPos.z)) void vale.prepare();
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__pvVale = vale;

  // Mount Mumble, built when Tunnel Guide Bruna first leads there; her lava tube opens beside the road through Ember Pass
  const volcano = createVolcano(isTouchDevice());
  scene.add(volcano.group);
  const lavaTube = createLavaTube();
  scene.add(lavaTube.group);
  if (isInVolcano(gameStore.getState().playerPos.z)) void volcano.prepare();
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__pvVolcano = volcano;

  // Umber Hollow, built when Digger Dibble first lets the bucket down; his molehill stands on the lawn in Willowbrook
  const hollow = createHollow(isTouchDevice());
  scene.add(hollow.group);
  const molehill = createMolehill();
  scene.add(molehill.group);
  if (isInHollow(gameStore.getState().playerPos.z)) void hollow.prepare();
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__pvHollow = hollow;

  // Loftwhistle, built when Herald Pim first leads up the Long Stair; its foot stands on Cloud Summit
  const castles = createCastles(isTouchDevice());
  scene.add(castles.group);
  const longStair = createLongStair();
  scene.add(longStair.group);
  // Merrymoor, built when Usher Smudge first holds the curtain; its mirror stands in Mistfen Marsh
  const park = createPark(isTouchDevice());
  scene.add(park.group);
  const mirrorTent = createMirrorTent(isTouchDevice());
  let rideClock = 0;
  scene.add(mirrorTent.group);
  if (isInPark(gameStore.getState().playerPos.z)) void park.prepare();
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__pvPark = park;
  // Pagewood, built when Lending Owl Tuffet first opens the cover; the book stands on Lakeshore Trail
  const library = createLibrary(isTouchDevice());
  scene.add(library.group);
  const doorBook = createDoorBook();
  scene.add(doorBook.group);
  if (isInLibrary(gameStore.getState().playerPos.z)) void library.prepare();
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__pvLibrary = library;
  // Yesterdale, built when Bone Finder Scoop first leads the way; the stone shell lies in its pit on Starfall Plateau
  const dale = createDale(isTouchDevice());
  scene.add(dale.group);
  const doorShell = createDoorShell();
  scene.add(doorShell.group);
  if (isInDale(gameStore.getState().playerPos.z)) void dale.prepare();
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__pvDale = dale;
  // the First Tree: its foot is built when Doorkeeper Burr first opens the door in the stump, its crown at the first climb
  const treeFoot = createFoot(isTouchDevice());
  const treeCrown = createCrown(isTouchDevice());
  scene.add(treeFoot.group, treeCrown.group);
  const doorStump = createDoorStump();
  scene.add(doorStump.group);
  if (isInTree(gameStore.getState().playerPos.z)) queueMicrotask(() => void (isInCrown(gameStore.getState().playerPos.z) ? treeCrown : treeFoot).prepare(true)); // whoever wakes up there sees it at once
  if (import.meta.env.DEV) Object.assign(window as unknown as Record<string, unknown>, { __pvFoot: treeFoot, __pvCrown: treeCrown });
  if (isInCastles(gameStore.getState().playerPos.z)) void castles.prepare();
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__pvCastles = castles;

  // Time of day and weather. The save keeps the hour, so the valley wakes up where it left off.
  const atmosphere: Atmosphere = createAtmosphere(gameStore.getState().timeOfDay ?? 9);
  // Computers: every lamp, window and fire lights its surroundings at once, so no real lights have to follow the player
  const lantern = (p: { x: number; y: number; z: number }, light: NightLamp['light'] = [22, 13.8, 5.4]): NightLamp => ({ x: p.x, y: p.y, z: p.z, light, reach: 13 });
  if (town) {
    const posts = LAMP_POSTS.map(([x, z]) => new THREE.Vector3(x, getGroundHeight(x, z) + 2.8, z));
    // houses and other high things throw shadows; the stands, the fountain and the fallen star are too low for that
    const walls = [...WORLD_LAYOUT.buildings.map((b) => b.collider), ...WORLD_LAYOUT.colliders.filter((c) => c.w * c.d > 8 && c.d < 15 && !(c.x === 0 && c.z === -56) && !(c.x === 53.5 && c.z === -139.5))];
    const shining = [...[...environment.lampSpots, ...posts].map((p) => lantern(p)), ...town.glow];
    bakeNightLight('valley', [...shining, lantern(new THREE.Vector3(MIRROR_TENT.x - 2.1, 2.2, MIRROR_TENT.z)), lantern(new THREE.Vector3(DOOR_BOOK.x, 1.9, DOOR_BOOK.z - 1.6)), lantern(new THREE.Vector3(DOOR_SHELL.x - 2.2, 1.6, DOOR_SHELL.z + 1.3)), lantern(new THREE.Vector3(DOOR_STUMP.x - 1.6, 1.3, DOOR_STUMP.z))], walls); // the last four are the row of bulbs on the mirror tent and the light out of the big book, the stone shell and the stump
    town.group.add(lampHalos(shining, townLight.glow));
  }
  const lamps = createLamps(environment.lampSpots, isTouchDevice() ? 1 : town ? 0 : 3, !!town); // each real light costs every lit pixel
  scene.add(lamps.group);

  const phoneView = isTouchDevice();
  const shelter = REALISTIC ? createShelter() : null;
  const realWeather = shelter ? createRealWeather(shelter) : null;
  const weatherFx = realWeather ? null : createWeatherFx();
  scene.add((realWeather ?? weatherFx)!.group);
  if (realWeather) {
    realWeather.setAmounts(getQualitySettings());
    onQualityChange((q) => realWeather.setAmounts(q));
  }
  const lightOffset = new THREE.Vector3(18, 32, 20);
  const lookAhead = new THREE.Vector3();
  let inDesert = false;
  let onIsles = false;
  let inJungle = false;
  let inVale = false;
  let onVolcano = false;
  let inHollow = false;
  let inCastles = false;
  let inPark = false;
  let inLibrary = false;
  let inDale = false;
  let onTree: 'foot' | 'crown' | null = null;
  /** 0 under the open sky .. 1 deep in the grotto of the Coral Isles, and everywhere in Umber Hollow. */
  let cave = 0;
  const caveSky = new THREE.Color(0.26, 0.45, 0.58);
  const caveGround = new THREE.Color(0.16, 0.12, 0.26);
  const caveAir = new THREE.Color(0.018, 0.040, 0.066);
  // Umber Hollow: cool light from the mushrooms above, brown soil below, and dark behind everything
  const hollowSky = new THREE.Color(0.50, 0.60, 0.62);
  const hollowGround = new THREE.Color(0.58, 0.42, 0.33);
  const hollowAir = new THREE.Color(0.044, 0.056, 0.064);
  const sandAir = new THREE.Color(0.86, 0.66, 0.44);
  const sandBounce = new THREE.Color(0.78, 0.50, 0.27);
  const leafAir = new THREE.Color(0.56, 0.72, 0.58);
  const leafBounce = new THREE.Color(0.34, 0.46, 0.16);
  const goldAir = new THREE.Color(0.90, 0.76, 0.56);
  const goldBounce = new THREE.Color(0.62, 0.48, 0.24);
  const emberAir = new THREE.Color(0.80, 0.66, 0.60);
  const emberBounce = new THREE.Color(0.50, 0.33, 0.25);
  // over the sea of clouds the air is thin and clear, and the clouds throw the light of the sun back up
  const highAir = new THREE.Color(0.74, 0.85, 0.98);
  const cloudBounce = new THREE.Color(0.66, 0.70, 0.78);
  // a floor of red and golden leaves throws its colour up under everything
  const redBounce = new THREE.Color(0.64, 0.42, 0.29);
  // moss, ferns and old bone: green light from below, but a warm green
  const fernBounce = new THREE.Color(0.54, 0.49, 0.36);
  // meadow, bark and dry leaves at the foot of the First Tree; in its crown the gold of the leaves comes up from below
  const rootBounce = new THREE.Color(0.68, 0.51, 0.31);
  const crownBounce = new THREE.Color(0.70, 0.54, 0.26);
  const leafSun = new THREE.Color(1.12, 0.97, 0.76), leafLight = new THREE.Color();
  // heather in bloom and pale earth: the shade of the park is warm
  const heatherBounce = new THREE.Color(0.56, 0.47, 0.43);
  const strokeColor = new THREE.Color(0.74, 0.84, 1);
  const weatherAround = { wind: 0, cover: 0, strokes: 0, away: 0, side: 0 };
  const soundsAround = { scene: soundsAt(0, 0), x: 0, z: 0, rightX: 1, rightZ: 0 };
  let clockOnHold = false;
  const applyAtmosphere = (): void => {
    const a = atmosphere.state;
    sunLight.color.copy(a.sunColor);
    hemiLight.color.copy(a.hemiSky);
    hemiLight.groundColor.copy(a.hemiGround);
    // snow throws the light of the sky back up into the shade; the valley's ground colour is meadow green
    if (onRealIsle) hemiLight.groundColor.copy(a.hemiSky).multiplyScalar(0.75);
    // sunlit sand throws a warm light up into the shade
    if (inDesert) hemiLight.groundColor.copy(a.sunColor).multiply(sandBounce).multiplyScalar(0.12 + 0.75 * a.daylight);
    if (onIsles && !cave) hemiLight.groundColor.copy(a.sunColor).multiply(sandBounce).multiplyScalar(0.12 + 0.7 * a.daylight);
    // under great trees the shade is green
    if (inJungle) hemiLight.groundColor.copy(a.sunColor).multiply(leafBounce).multiplyScalar(0.12 + 0.75 * a.daylight);
    // golden grass and brick give the shade of the vale some warmth
    if (inVale) hemiLight.groundColor.copy(a.sunColor).multiply(goldBounce).multiplyScalar(0.12 + 0.7 * a.daylight);
    // black rock and a river of lava: little light comes back, and what does is warm
    if (onVolcano) hemiLight.groundColor.copy(a.sunColor).multiply(emberBounce).multiplyScalar(0.18 + 0.72 * a.daylight);
    if (inCastles) hemiLight.groundColor.copy(a.sunColor).multiply(cloudBounce).multiplyScalar(0.14 + 0.76 * a.daylight);
    if (inLibrary) hemiLight.groundColor.copy(a.sunColor).multiply(redBounce).multiplyScalar(0.14 + 0.72 * a.daylight);
    // the reflections see the ground too: as bright as the valley's, but clay and bone instead of meadow
    if (inDale) { const l = a.hemiGround.r * 0.3 + a.hemiGround.g * 0.6 + a.hemiGround.b * 0.1; a.hemiGround.setRGB(l * 1.13, l * 0.96, l * 0.84); }
    if (inDale) hemiLight.groundColor.copy(a.sunColor).multiply(fernBounce).multiplyScalar(0.14 + 0.72 * a.daylight);
    if (onTree) hemiLight.groundColor.copy(a.sunColor).multiply(onTree === 'crown' ? crownBounce : rootBounce).multiplyScalar(0.14 + 0.74 * a.daylight);
    if (inPark) hemiLight.groundColor.copy(a.sunColor).multiply(heatherBounce).multiplyScalar(0.14 + 0.72 * a.daylight);
    skyRimLight.color.copy(a.rimColor);
    if (REALISTIC) {
      // real light: a strong sun and much less flat fill, so form and shadow read like daylight;
      // the sky reflection map and contact shadows give the shade its depth
      // the boost belongs to sunlight: moonlight stays soft so nights stay dark
      sunLight.intensity = a.sunIntensity * (1.1 + 1.4 * a.daylight);
      hemiLight.intensity = a.hemiIntensity * (0.62 - 0.3 * a.daylight); // more sky fill at night keeps creatures readable
      skyRimLight.intensity = a.rimIntensity * (1.1 - 0.85 * a.daylight); // cool moon fill at night
    } else {
      sunLight.intensity = a.sunIntensity;
      hemiLight.intensity = a.hemiIntensity;
      skyRimLight.intensity = a.rimIntensity;
    }
    lightOffset.copy(a.lightDir).multiplyScalar(42);
    const stroke = realWeather?.bolt;
    if (realWeather) {
      // under rain clouds light comes from the whole sky: soft shade, no hard shadows
      const veil = Math.min(1, Math.max(0, (a.overcast - 0.4) / 0.45)) * (0.5 + 0.5 * a.fall);
      sunLight.intensity *= 1 - 0.55 * veil * a.daylight;
      hemiLight.intensity *= 1 + 0.75 * veil * a.daylight;
      sunLight.shadow.intensity = 1 - 0.6 * veil;
    }
    if (cave > 0) {
      // under the rock no sun arrives, only what the water and the crystals throw back
      sunLight.intensity *= 1 - 0.97 * cave;
      skyRimLight.intensity *= 1 - 0.7 * cave;
      hemiLight.intensity += ((REALISTIC ? (inHollow ? 0.88 : 0.62) : inHollow ? 1.0 : 0.72) - hemiLight.intensity) * cave;
      hemiLight.color.lerp(inHollow ? hollowSky : caveSky, cave);
      hemiLight.groundColor.lerp(inHollow ? hollowGround : caveGround, cave);
    }
    // the sun comes through a whole tree of golden leaves
    if (onTree === 'crown') {
      sunLight.color.multiply(leafLight.setRGB(1, 1, 1).lerp(leafSun, a.daylight));
      // the red sun of the evening on wood and leaves this golden would leave no other colour
      for (const c of [sunLight.color, hemiLight.color, hemiLight.groundColor]) c.g = Math.max(c.g, c.r * 0.58);
    }
    if (stroke?.power && cave < 0.5) {
      hemiLight.intensity += stroke.power * 0.7;
      sunLight.shadow.intensity = 1;
      // for a moment the lightning is the sun: hard blue-white light and long shadows from where it struck
      sunLight.intensity = Math.max(sunLight.intensity, stroke.power * 3.9);
      sunLight.color.lerp(strokeColor, Math.min(1, stroke.power * 1.4));
      if (stroke.power > 0.12) lightOffset.copy(stroke.from).multiplyScalar(42);
    }
    const fog = scene.fog as THREE.Fog;
    fog.color.copy(a.fogColor);
    if (inDesert) fog.color.lerp(sandAir, 0.42 * a.daylight);
    if (inJungle) fog.color.lerp(leafAir, 0.40 * a.daylight);
    if (inVale) fog.color.lerp(goldAir, 0.30 * a.daylight);
    if (onVolcano) fog.color.lerp(emberAir, 0.34 * a.daylight);
    if (onTree === 'crown') fog.color.lerp(goldAir, 0.26 * a.daylight);
    if (inCastles) fog.color.lerp(highAir, 0.30 * a.daylight);
    if (cave > 0) fog.color.lerp(inHollow ? hollowAir : caveAir, cave);
    // phones draw a shorter distance (see farCull), so their haze closes in a little sooner
    // the vale is wide and its tower is to be seen from everywhere in it, and so is the mountain
    const wide = inVale || onVolcano || inCastles || inPark || inLibrary || inDale || !!onTree;
    fog.near = a.fogNear * (phoneView ? 0.9 : 1) * (wide ? 1.35 : 1);
    fog.far = a.fogFar * (phoneView ? 0.8 : 1) * (inLibrary || inDale || onTree ? 2.6 : wide ? 1.9 : 1); // the far shelves are to be shelves and the waterfall a waterfall, not a white wall
    if (inHollow) { fog.near = phoneView ? 14 : 18; fog.far = phoneView ? 78 : 128; }
    (scene.background as THREE.Color).copy(fog.color);
    scene.environmentIntensity = a.envIntensity * (REALISTIC ? 1.15 : 1) * (1 - (inHollow ? 0.92 : 0.70) * cave);
    // the valley's air grows hazier with distance, with no hard wall; the isle keeps the plain fog
    // that hides the edge of its sea (a negative distance is the signal, see realisticBackdrop.ts)
    const openAir = !!backdrop?.group.visible || !!realIsle?.group.visible || (!!town && (inDesert || onIsles || inJungle || inVale || onVolcano || inCastles || inPark || inLibrary || inDale || !!onTree));
    if (openAir) fog.near = -1;
    environment.applyAtmosphere(a, openAir);
    backdrop?.applyAtmosphere(a);
    realIsle?.applyAtmosphere(a);
    desert.applyAtmosphere(a);
    isles.applyAtmosphere(a, inHollow ? 0 : cave);
    jungle.applyAtmosphere(a);
    vale.applyAtmosphere(a);
    volcano.applyAtmosphere(a);
    hollow.applyAtmosphere(a);
    castles.applyAtmosphere(a);
    park.applyAtmosphere(a);
    library.applyAtmosphere(a);
    dale.applyAtmosphere(a);
    treeFoot.applyAtmosphere(a);
    treeCrown.applyAtmosphere(a);
    if (!town && mirrorTent.group.visible) townLight.glow.value = a.lamps;
    town?.applyAtmosphere(a);
    regions.clouds?.applyAtmosphere(a);
    toonRimUniform.value = 0.3 + a.daylight * 0.7;
    livingFillUniform.value = REALISTIC ? Math.max((1 - a.daylight) * 0.34, 0.34 * cave) : 0;
  };
  setHeldCrests(gateTokens(gameStore.getState()));

  // Sync taken starter orb if resuming a saved game
  const initState = gameStore.getState();
  if (initState.starterChosen && initState.starterSpeciesId) {
    buildings.setStarterOrbTaken(initState.starterSpeciesId);
  }

  // --- 3. Player & NPC Character Models ---
  let playerX = initState.playerPos.x;
  let playerZ = initState.playerPos.z;

  // Merge everything in the world that never moves into a handful of big meshes.
  // The three modules are ticked a few times first so anything animated is detected and kept apart.
  {
    const batches = [environment.group, buildings.group, regions.group, mistfen.group, frostveil.group].map((g) => beginStaticBatch(g));
    for (let i = 1; i <= 3; i++) {
      const t = i * 1.37;
      environment.update(0.1, t, playerX, playerZ, false);
      buildings.update(0.1, t);
      regions.update(0.1, t, initState.badges);
      mistfen.update(t);
      frostveil.update(t);
    }
    for (const b of batches) b.finish();
  }
  // Computers: photo-scanned ground, stone, bark and planks; fine surface detail on the model kit.
  if (REALISTIC) {
    upgradeWorldSurfaces(scene, [
      [textures.grass, 'meadow'], [textures.forestGrass, 'forest'], [textures.dirtTrail, 'dirt'],
      [textures.cobblestone, 'cobble'], [textures.gymStone, 'blocks'], [textures.treeBark, 'bark'],
      [textures.woodPlanks, 'planks'],
    ]);
    const kitMat = getKitMaterial();
    if (kitMat) upgradeKitMaterial(kitMat);
  }
  // Phones skip small scenery that is far away and almost lost in the haze: every object costs
  // a draw call, and draw calls are what a phone's processor runs out of first. Objects are moved
  // to a camera layer that is never drawn, so nothing else that shows or hides them is disturbed.
  // (Built after the merge above, so it sees the merged meshes.)
  const farCull = phoneView ? createFarCull([environment.group, buildings.group, regions.group, mistfen.group, frostveil.group]) : null;
  let playerFacing = initState.playerFacing;
  let currentZoneId: ZoneId = getZoneAt(playerX, playerZ).id;
  let onIsland = false;
  let onRealIsle = false;
  let isleFurnished = false;
  const islanders = WORLD_LAYOUT.npcs.filter((n) => n.z > 300);
  const desertFolk = WORLD_LAYOUT.npcs.filter((n) => isInDesert(n.x));
  let desertFurnished = false;
  const islesFolk = WORLD_LAYOUT.npcs.filter((n) => isInIsles(n.x));
  let islesFurnished = false;
  const jungleFolk = WORLD_LAYOUT.npcs.filter((n) => isInJungle(n.z));
  let jungleFurnished = false;
  const valeFolk = WORLD_LAYOUT.npcs.filter((n) => isInVale(n.z));
  let valeFurnished = false;
  const volcanoFolk = WORLD_LAYOUT.npcs.filter((n) => isInVolcano(n.z));
  let volcanoFurnished = false;
  const hollowFolk = WORLD_LAYOUT.npcs.filter((n) => isInHollow(n.z));
  let hollowFurnished = false;
  const castlesFolk = WORLD_LAYOUT.npcs.filter((n) => isInCastles(n.z));
  let castlesFurnished = false;
  const parkFolk = WORLD_LAYOUT.npcs.filter((n) => isInPark(n.z));
  let parkFurnished = false;
  const libraryFolk = WORLD_LAYOUT.npcs.filter((n) => isInLibrary(n.z));
  let libraryFurnished = false;
  const daleFolk = WORLD_LAYOUT.npcs.filter((n) => isInDale(n.z));
  let daleFurnished = false;
  const footFolk = WORLD_LAYOUT.npcs.filter((n) => isInTree(n.z) && !isInCrown(n.z));
  const crownFolk = WORLD_LAYOUT.npcs.filter((n) => isInCrown(n.z));
  const treeFurnished = { foot: false, crown: false };
  /** Everything of the valley except its sky: out of sight (but still running) while the hero is on the detailed island. */
  let valleyParts: THREE.Object3D[] | null = null;
  const showValley = (on: boolean): void => {
    if (!valleyParts) {
      valleyParts = [];
      for (const g of [environment.group, buildings.group, regions.group]) {
        g.traverse((o) => {
          if (o !== environment.sky && ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite || (o as THREE.Line).isLine)) valleyParts!.push(o);
        });
      }
    }
    for (const o of valleyParts) {
      if (on) o.layers.enable(0);
      else o.layers.disable(0);
    }
    if (environment.trees) environment.trees.group.visible = on;
    if (town) town.group.visible = on;
    caravan.group.visible = on;
    laniBoat.group.visible = on;
    forestArch.group.visible = on;
    halt.group.visible = on;
    lavaTube.group.visible = on;
    molehill.group.visible = on;
    longStair.group.visible = on;
    mirrorTent.group.visible = on;
    doorBook.group.visible = on;
    doorShell.group.visible = on;
    doorStump.group.visible = on;
  };

  const playerModel = models.createCharacterModel({
    isPlayer: true,
    shirtColor: 0xe9a23b,
    hatColor: 0x2f8a5a,
    hairColor: 0x221d1a,
  });
  playerModel.group.position.set(playerX, getGroundHeight(playerX, playerZ), playerZ);
  playerModel.group.rotation.y = playerFacing;
  scene.add(playerModel.group);

  // Spawn every NPC from WORLD_LAYOUT with subtle quest/role floating beacon
  const npcs = new Map<string, NpcRuntime>();
  const indicatorGeo = new THREE.OctahedronGeometry(0.18, 0);
  const indicatorMats: THREE.Material[] = [];

  for (const def of WORLD_LAYOUT.npcs) {
    const model = def.folk
      ? models.createFolkModel(def.folk)
      : models.createCharacterModel({
          isPlayer: false,
          id: def.id,
          role: def.role,
          shirtColor: def.shirtColor,
          hatColor: def.hatColor,
          hairColor: def.hairColor,
        });
    const ny = getGroundHeight(def.x, def.z);
    model.group.position.set(def.x, ny, def.z);
    model.group.rotation.y = def.facing;
    scene.add(model.group);
    if (isTouchDevice()) {
      // Phones: a person hidden by the level of detail below still costs ~60 matrix updates a frame
      // (bones and all), and most of the valley's people are hidden at any moment. Skip them.
      const group = model.group;
      const updateWorld = group.updateMatrixWorld.bind(group);
      group.updateMatrixWorld = (force?: boolean): void => {
        if (group.visible) updateWorld(force);
      };
    }
    if (def.role === 'legend') {
      // The guardian of the valley floats above its shrine instead of a person model.
      for (const child of model.group.children) child.visible = false;
      const guardian = models.createCreatureModel('nimbuluma');
      guardian.group.scale.setScalar(2.2);
      guardian.group.position.y = 1.4;
      model.group.add(guardian.group);
      model.group.userData.guardian = guardian;
    }

    let indicator: THREE.Mesh | null = null;
    if (
      def.role === 'professor' ||
      def.role === 'gym-leader' ||
      def.role === 'trainer' ||
      def.role === 'rival' ||
      def.role === 'nurse' ||
      def.role === 'merchant' ||
      def.role === 'legend' ||
      isQuestGiver(def.id)
    ) {
      const colorByRole: Record<string, number> = {
        professor: 0xffd166,
        'gym-leader': 0xffc300,
        trainer: 0xff6b57,
        rival: 0x56cfe1,
        nurse: 0xff7aa2,
        merchant: 0x4ea8ff,
        legend: 0xffd6f6,
      };
      const col = isQuestGiver(def.id) && def.role === 'villager' ? QUEST_NEW_COLOR : colorByRole[def.role] ?? 0xffd166;
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.75,
        roughness: 0.25,
      });
      indicatorMats.push(mat);
      indicator = new THREE.Mesh(indicatorGeo, mat);
      indicator.position.set(0, (model.group.userData.markHeight as number | undefined) ?? 2.38, 0);
      model.group.add(indicator);
    }

    npcs.set(def.id, {
      def,
      model,
      x: def.x,
      z: def.z,
      facing: def.facing,
      indicator,
      alertActive: false,
      spottedCooldown: 0,
    });
  }

  // --- 4. Static & Sign Colliders ---
  const staticAabbs = buildStaticAabbColliders();
  const signCircles: CircleCollider[] = WORLD_LAYOUT.signs.map((s) => ({
    id: s.id,
    x: s.x,
    z: s.z,
    radius: 0.34,
  }));

  // --- 5. Runtime Gameplay & Camera State ---
  let titleFlyover = initState.mode === 'title';
  let inputEnabled = initState.mode === 'overworld';
  let cameraMode: CameraMode = initState.cameraMode;
  let disposed = false;

  // Orbit & Third-Person Adventure camera parameters
  let orbitYaw = 0;
  let orbitPitch = 0.62;
  let orbitDist = 14.5;
  let tpYaw = playerFacing + Math.PI;
  let tpPitch = 0.36;
  let tpDist = 7.4;
  let timeSinceManualLook = 4.0;
  let pointerDownActive = false;
  let cameraPointerId = -1;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let isDraggingCamera = false;
  let lastPointerX = 0;
  let lastPointerY = 0;

  // Smooth camera tracking vectors (reused per frame to avoid GC churn)
  const camTarget = new THREE.Vector3(playerX, getGroundHeight(playerX, playerZ) + 0.9, playerZ);
  const camDesiredTarget = new THREE.Vector3();
  const camGoalPos = new THREE.Vector3(playerX, 13.5, playerZ + 13.5);
  camera.position.copy(camGoalPos);
  camera.lookAt(camTarget);

  // Movement, ledge hop, wild encounter & Dr. Maren guard state
  const keys = new Set<string>();
  let activeHop: ActiveHopState | null = null;
  let activeNpcWalk: ActiveNpcWalk | null = null;
  let lastProfWarningTime = -10;
  let grassStepAccum = 0;
  // Battle: direct partner control + lock-on camera state
  let battleDashRequested = false;
  let inputEnabledAt = 0;
  let battleCamActive = false;
  let battleYaw = 0;
  let battleYawOffset = 0;
  let battlePitch = 0.5;
  let battleZoom = 0;
  let cameraShake = 0;
  const WHITE_HOT = new THREE.Color(1, 0.95, 0.85);
  let cameraPunch = 0;
  // Realistic picture: a blow lights its surroundings for a split second (one light, always present,
  // so no shader ever has to be rebuilt when it fires)
  const impactLight = REALISTIC ? new THREE.PointLight(0xffffff, 0, 11, 2) : null;
  if (impactLight) {
    impactLight.castShadow = false;
    scene.add(impactLight);
  }
  /** The latest blow: how bright, where and which colour. */
  const blow = { power: 0, at: new THREE.Vector3(), tint: new THREE.Color() };
  /** Between blows the same light hangs over a night fight like moonlight through a gap in the clouds. */
  const moonPool = { power: 0, at: new THREE.Vector3(), side: 0 };
  const MOON_POOL = new THREE.Color(0xc9d8ff);
  let punchApplied = 0;
  let battleBulk = 1;
  /** How far the present close-up was turned aside, so that the other fighter does not stand in the lens. */
  let closeUpTurn = 0;
  const clearCloseUp = (yaw: number, reach: number, last: number): number => {
    const at = field.cine!.at;
    const others = [field.target, field.lookAt].filter((o): o is THREE.Vector3 => !!o && Math.hypot(o.x - at.x, o.z - at.z) > 0.6);
    const clear = (turn: number, room: number): boolean => others.every((o) => {
      const dx = Math.sin(yaw + turn), dz = Math.cos(yaw + turn);
      const along = THREE.MathUtils.clamp((o.x - at.x) * dx + (o.z - at.z) * dz, 0, reach + 1);
      return Math.hypot(o.x - at.x - dx * along, o.z - at.z - dz * along) > room;
    });
    if (last !== 0 && clear(last, 1.5)) return last;
    for (const turn of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.8, -1.8]) if (clear(turn, 1.9)) return turn;
    return 0;
  };
  let shakeClock = 0;
  const battleAnchor = new THREE.Vector3();
  let tpAutoPitch = 0;
  const camProbe = new THREE.Vector3();
  /** How far (0..1 of the wanted distance) a third-person camera at this yaw/pitch can sit before hitting something. */
  const tpClearance = (yaw: number, pitch: number): number => {
    const gy = getGroundHeight(playerX, playerZ);
    const horiz = Math.cos(pitch) * tpDist;
    const rawX = playerX + Math.sin(yaw) * horiz;
    const rawZ = playerZ + Math.cos(yaw) * horiz;
    clampCameraPosition(playerX, gy + 1.4, playerZ, rawX, gy + 1.45 + Math.sin(pitch) * tpDist, rawZ, 0.65, camProbe);
    return Math.hypot(camProbe.x - playerX, camProbe.z - playerZ) / Math.max(0.01, horiz);
  };
  /** Behind the hero if there is room; otherwise the nearest direction with a clear view. */
  const clearTpYaw = (): number => {
    const behind = playerFacing + Math.PI;
    for (const offset of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, Math.PI]) {
      if (tpClearance(behind + offset, tpPitch) > 0.85) return behind + offset;
    }
    return behind;
  };
  // Momentum-based hero movement state
  let velX = 0;
  let velZ = 0;
  let jumpHeight = 0;
  let jumpVelocity = 0;
  let jumpBuffer = 0;
  let squash = 0;
  let dustAccum = 0;

  let elapsedClock = 0;
  const takenStarterIds = new Set<string>();
  if (initState.starterSpeciesId) {
    takenStarterIds.add(initState.starterSpeciesId);
  }

  let currentInteractTarget: InteractTarget | null = null;
  let lastHintKey = '';

  const emitHint = (hint: InteractableHint | null): void => {
    const key = hint ? `${hint.label}|${hint.actionText}` : '';
    if (key !== lastHintKey) {
      lastHintKey = key;
      callbacks.onHintChanged(hint);
    }
  };

  /** Builds dynamic circle colliders for signs + NPCs (excluding any actively walking NPC). */
  const collectCircleColliders = (): CircleCollider[] => {
    const circles: CircleCollider[] = [...signCircles];
    for (const npc of npcs.values()) {
      if (activeNpcWalk && activeNpcWalk.npc === npc) continue;
      circles.push({ id: npc.def.id, x: npc.x, z: npc.z, radius: 0.5 });
    }
    return circles;
  };

  const companion = createCompanion(scene, models, (x, z) =>
    isPositionFree(x, z, PLAYER_RADIUS, staticAabbs, collectCircleColliders()));

  const free = (x:number,z:number) => isPositionFree(x,z,0.4,staticAabbs,collectCircleColliders());
  const wildlife = createWildlife(scene,models,free);
  /** Computers: trainers step apart for a duel, watch it and come back to talk. */
  const duel = REALISTIC
    ? createDuel({
        player: () => ({ x: playerX, z: playerZ, facing: playerFacing }),
        placePlayer(x, z, facing) {
          playerX = x;
          playerZ = z;
          playerFacing = facing;
          playerModel.group.position.set(x, getGroundHeight(x, z), z);
          playerModel.group.rotation.y = facing;
        },
        ground: getGroundHeight,
        clear: (x, z, npc) =>
          isPositionFree(x, z, 0.45, staticAabbs, collectCircleColliders().filter((c) => Math.hypot(c.x - npc.x, c.z - npc.z) > 0.05)),
      })
    : null;
  let challenged: Roamer | null = null;
  let companionOut = false;

  // --- 5b. Live Overworld Bond Seed Pull-Out, Aim Arc & Monster Lock-On Visuals ---
  const WILD_LOCK_RANGE = 12.5;
  const TRAINER_THROW_RANGE = 7.0;

  const heldOrb = models.createCaptureOrbModel('capture-orb');
  heldOrb.scale.setScalar(0.28);
  heldOrb.visible = false;
  scene.add(heldOrb);

  const lockRingGeo = REALISTIC ? energyCard : new THREE.RingGeometry(0.76, 0.94, 40);
  const lockRingMat = new THREE.MeshBasicMaterial({
    color: 0xffc83d,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  if (REALISTIC) dressEnergy(lockRingMat, { kind: Energy.Mark, size: 0.85 / 0.86, power: 1.15, light: false, lift: 0.16 });
  const targetLockRing = new THREE.Mesh(lockRingGeo, lockRingMat);
  targetLockRing.rotation.x = -Math.PI / 2;
  targetLockRing.renderOrder = 8;
  targetLockRing.visible = false;
  scene.add(targetLockRing);

  const aimArcGroup = new THREE.Group();
  aimArcGroup.visible = false;
  const aimDotGeo = new THREE.SphereGeometry(0.085, 10, 8);
  const aimDotMat = new THREE.MeshBasicMaterial({
    color: 0xffe066,
    transparent: true,
    opacity: 0.92,
  });
  const aimDots: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const dot = new THREE.Mesh(aimDotGeo, aimDotMat);
    aimArcGroup.add(dot);
    aimDots.push(dot);
  }
  const aimLandGeo = REALISTIC ? energyCard : new THREE.RingGeometry(0.45, 0.62, 32);
  const aimLandMat = new THREE.MeshBasicMaterial({
    color: 0xff5a45,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  if (REALISTIC) dressEnergy(aimLandMat, { kind: Energy.Mark, size: 0.54 / 0.86, power: 1.15, light: false, lift: 0.16 });
  const aimLandRing = new THREE.Mesh(aimLandGeo, aimLandMat);
  aimLandRing.rotation.x = -Math.PI / 2;
  aimArcGroup.add(aimLandRing);
  scene.add(aimArcGroup);

  let aimingBall = false;
  let lockedWild: Roamer | null = null;
  const aimLandPos = new THREE.Vector3();

  const getPlayerThrowOrigin = (): THREE.Vector3 => {
    const py = getGroundHeight(playerX, playerZ);
    const rightX = Math.cos(playerFacing) * 0.42;
    const rightZ = -Math.sin(playerFacing) * 0.42;
    const fwdX = Math.sin(playerFacing) * 0.36;
    const fwdZ = Math.cos(playerFacing) * 0.36;
    return new THREE.Vector3(playerX + rightX + fwdX, py + 1.12, playerZ + rightZ + fwdZ);
  };

  const findNearestChallengeableTrainer = (maxRange: number): NpcRuntime | null => {
    const state = gameStore.getState();
    let best: NpcRuntime | null = null;
    let bestDist = maxRange;
    for (const npc of npcs.values()) {
      if (npc.def.role !== 'trainer' && npc.def.role !== 'gym-leader' && npc.def.role !== 'rival') {
        continue;
      }
      if (state.defeatedTrainers.includes(npc.def.id)) continue;
      if (npc.def.role === 'rival' && state.rivalDefeated) continue;
      const d = Math.hypot(npc.x - playerX, npc.z - playerZ);
      if (d < bestDist) {
        bestDist = d;
        best = npc;
      }
    }
    return best;
  };

  const executeLiveSeedThrow = (): void => {
    aimingBall = false;
    heldOrb.visible = false;
    aimArcGroup.visible = false;
    const state = gameStore.getState();
    if (!state.starterChosen || gameStore.getFirstHealthyPartyIndex() === -1) {
      return;
    }

    // 1. If a wild monster is locked within throw range, throw Bond Seed live to start combat!
    const targetWild = lockedWild ?? wildlife.nearest(field.player, WILD_LOCK_RANGE);
    if (targetWild) {
      const wp = targetWild.model.group.position;
      const dx = wp.x - playerX;
      const dz = wp.z - playerZ;
      if (Math.hypot(dx, dz) > 0.05) {
        playerFacing = Math.atan2(dx, dz);
        playerModel.group.rotation.y = playerFacing;
      }
      keys.clear();
      playerModel.setMoving(false);
      challenged = targetWild;
      callbacks.onWildEncounter(
        targetWild.model.speciesId,
        targetWild.level,
        getZoneAt(playerX, playerZ).name
      );
      return;
    }

    // 2. If a challengeable trainer / gym leader is right in front of you, initiate live trainer battle!
    const nearbyTrainer = findNearestChallengeableTrainer(TRAINER_THROW_RANGE);
    if (nearbyTrainer) {
      const dx = nearbyTrainer.x - playerX;
      const dz = nearbyTrainer.z - playerZ;
      if (Math.hypot(dx, dz) > 0.05) {
        playerFacing = Math.atan2(dx, dz);
        playerModel.group.rotation.y = playerFacing;
      }
      keys.clear();
      playerModel.setMoving(false);
      callbacks.onInteractNpc(nearbyTrainer.def);
      return;
    }

    // 3. Open field with no opponent: toss out / recall your lead buddy to walk with you!
    companionOut = !companionOut;
    if (!companionOut) {
      companion.dispose();
    } else {
      companion.reset();
    }
  };

  // --- Dust puffs (sprint footsteps, jump landings, battle dashes) ---
  const dustGeo: THREE.BufferGeometry = REALISTIC ? dustCard(0.16) : new THREE.SphereGeometry(0.16, 7, 5);
  const dustPool: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; life: number; max: number; vx: number; vy: number; vz: number }[] = [];
  for (let i = 0; i < 28; i++) {
    const mesh = new THREE.Mesh(
      dustGeo,
      new THREE.MeshBasicMaterial({ color: 0xf1e4c6, transparent: true, opacity: 0, depthWrite: false })
    );
    if (REALISTIC) dressDust(mesh.material);
    mesh.visible = false;
    scene.add(mesh);
    dustPool.push({ mesh, life: 0, max: 0, vx: 0, vy: 0, vz: 0 });
  }
  let dustCursor = 0;
  const spawnDust = (x: number, z: number, count: number, power: number): void => {
    const y = getGroundHeight(x, z) + 0.12;
    for (let i = 0; i < count; i++) {
      const d = dustPool[dustCursor];
      dustCursor = (dustCursor + 1) % dustPool.length;
      const a = Math.random() * Math.PI * 2;
      d.vx = Math.cos(a) * power * (0.5 + Math.random() * 0.7);
      d.vz = Math.sin(a) * power * (0.5 + Math.random() * 0.7);
      d.vy = 0.5 + Math.random() * 0.8;
      d.max = 0.38 + Math.random() * 0.22;
      d.life = d.max;
      d.mesh.position.set(x + d.vx * 0.08, y, z + d.vz * 0.08);
      d.mesh.visible = true;
    }
  };
  const updateDust = (dt: number): void => {
    for (const d of dustPool) {
      if (d.life <= 0) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.mesh.visible = false;
        continue;
      }
      const t = 1 - d.life / d.max;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.vx *= 1 - 3 * dt;
      d.vz *= 1 - 3 * dt;
      d.mesh.scale.setScalar(0.6 + t * 1.5);
      d.mesh.material.opacity = (1 - t) * 0.5;
    }
  };

  const field: FieldAccess = {
    focus: null,
    spread: 0,
    player: playerModel.group.position,
    free,
    takeLead: () => {
      companionOut = false;
      return companion.take();
    },
    takeWild() {
      const animal = challenged;
      challenged = null;
      return animal ? wildlife.take(animal) : null;
    },
    getThrowOrigin: getPlayerThrowOrigin,
    heroEmote: (kind) => playerModel.emote?.(kind),
    npcEmote: REALISTIC ? (npcId, kind) => npcs.get(npcId)?.model.emote?.(kind) : undefined,
    getNpcPos(npcId: string) {
      const npc = npcs.get(npcId);
      if (!npc) return null;
      return new THREE.Vector3(npc.x, getGroundHeight(npc.x, npc.z) + 1.15, npc.z);
    },
    facePlayerToward(x: number, z: number) {
      const dx = x - playerX;
      const dz = z - playerZ;
      if (Math.hypot(dx, dz) > 0.05) {
        playerFacing = Math.atan2(dx, dz);
        playerModel.group.rotation.y = playerFacing;
      }
    },
    moveInput: { x: 0, z: 0 },
    takeDash() {
      const requested = battleDashRequested;
      battleDashRequested = false;
      return requested;
    },
    target: null,
    lookAt: null,
    cine: null,
    shake(amount: number) {
      cameraShake = Math.min(1, Math.max(cameraShake, amount));
    },
    bulk: 1,
    punch(amount: number) {
      cameraPunch = Math.min(1, Math.max(cameraPunch, amount));
    },
    dust: spawnDust,
    impact(pos: THREE.Vector3, color: number, power: number) {
      if (!impactLight) return;
      blow.at.set(pos.x, pos.y + 0.4, pos.z);
      blow.tint.setHex(color).lerp(WHITE_HOT, 0.35);
      blow.power = Math.max(blow.power, 26 + 60 * power);
      stage.thrill = Math.min(1, stage.thrill + 0.3 + 0.6 * power);
      lensEvents.pending = { pos: pos.clone(), color, power };
    },
  };

  /** Finds the closest valid interactable within INTERACT_RANGE (2.9 units). */
  const findClosestInteractable = (): InteractTarget | null => {
    const state = gameStore.getState();
    let bestTarget: InteractTarget | null = null;
    let bestScore = Infinity;

    // 1. Starter Orbs on Dr. Maren's Lab Table (available before starter is chosen)
    if (!state.starterChosen) {
      for (const ped of WORLD_LAYOUT.starterOrbs) {
        if (takenStarterIds.has(ped.speciesId)) continue;
        const d = Math.hypot(playerX - ped.x, playerZ - ped.z);
        if (d <= INTERACT_RANGE && d - 0.35 < bestScore) {
          const sp = getSpecies(ped.speciesId);
          bestScore = d - 0.35;
          bestTarget = {
            kind: 'starter-orb',
            pedestal: ped,
            hint: { label: `${sp.name} Seed`, actionText: 'Inspect Starter' },
          };
        }
      }
    }

    // 2. Crossroads Healing Station
    const healDist = Math.hypot(
      playerX - WORLD_LAYOUT.healStationPos.x,
      playerZ - WORLD_LAYOUT.healStationPos.z
    );
    if (healDist <= INTERACT_RANGE && healDist - 0.8 < bestScore) {
      bestScore = healDist - 0.8;
      bestTarget = {
        kind: 'heal-station',
        hint: { label: 'Healing Grove', actionText: 'Heal Party' },
      };
    }

    // 3. Crossroads Trail Shop Counter
    const martDist = Math.hypot(
      playerX - WORLD_LAYOUT.martCounterPos.x,
      playerZ - WORLD_LAYOUT.martCounterPos.z
    );
    if (martDist <= INTERACT_RANGE && martDist - 0.8 < bestScore) {
      bestScore = martDist - 0.8;
      bestTarget = {
        kind: 'mart-counter',
        hint: { label: 'Trail Shop', actionText: 'Open Shop' },
      };
    }

    // 4. NPCs (skip desk attendants while right in front of their service station)
    for (const npc of npcs.values()) {
      if (npc.def.role === 'nurse' && healDist <= INTERACT_RANGE) continue;
      if (npc.def.role === 'merchant' && martDist <= INTERACT_RANGE) continue;
      const d = Math.hypot(playerX - npc.x, playerZ - npc.z);
      if (d <= INTERACT_RANGE && d < bestScore) {
        const defeated = state.defeatedTrainers.includes(npc.def.id);
        let actionText = 'Talk';
        if (npc.def.role === 'gym-leader' && !defeated) {
          actionText = npc.def.name.startsWith('Warden') ? 'Challenge' : 'Challenge Warden';
        } else if (npc.def.role === 'trainer' && !defeated) {
          actionText = 'Battle Trainer';
        } else if (npc.def.role === 'nurse') {
          actionText = 'Heal Party';
        } else if (npc.def.role === 'merchant') {
          actionText = 'Open Shop';
        }
        bestScore = d;
        bestTarget = {
          kind: 'npc',
          npc,
          hint: { label: npc.def.name, actionText },
        };
      }
    }

    // 5. Town & Route Signposts
    for (const sign of WORLD_LAYOUT.signs) {
      const d = Math.hypot(playerX - sign.x, playerZ - sign.z);
      if (d <= INTERACT_RANGE && d + 0.15 < bestScore) {
        bestScore = d + 0.15;
        bestTarget = {
          kind: 'sign',
          sign,
          hint: { label: sign.title, actionText: 'Read Sign' },
        };
      }
    }

    if (state.starterChosen && gameStore.getFirstHealthyPartyIndex() !== -1) {
      const animal = wildlife.nearest(field.player, WILD_LOCK_RANGE);
      if (animal) {
        const wildDist = animal.model.group.position.distanceTo(field.player);
        // Prefer nearby NPC/station/sign only when directly standing right next to them
        if (!bestTarget || wildDist <= bestScore + 1.2) {
          return {
            kind: 'wild',
            animal,
            hint: {
              actionText: 'Hold/Tap [F] Throw Bond Seed',
              label: `${getSpecies(animal.model.speciesId).name} Lv.${animal.level}`,
              rare: isRareFamily(animal.model.speciesId),
            },
          };
        }
      }
    }
    return bestTarget;
  };

  /** Executes the active context-sensitive interaction. */
  const triggerInteract = (): boolean => {
    const target = findClosestInteractable();
    if (!target) return false;
    keys.clear();
    playerModel.setMoving(false);

    switch (target.kind) {
      case 'wild':
        challenged=target.animal;
        callbacks.onWildEncounter(target.animal.model.speciesId,target.animal.level,getZoneAt(playerX,playerZ).name);
        return true;
      case 'starter-orb':
        playerModel.emote?.('interact');
        callbacks.onInteractStarterOrb(target.pedestal);
        return true;
      case 'heal-station':
        callbacks.onInteractHealStation();
        return true;
      case 'mart-counter':
        callbacks.onInteractMart();
        return true;
      case 'npc': {
        // Turn both player and NPC to face each other naturally
        const dx = target.npc.x - playerX;
        const dz = target.npc.z - playerZ;
        if (Math.hypot(dx, dz) > 0.05) {
          playerFacing = Math.atan2(dx, dz);
          playerModel.group.rotation.y = playerFacing;
          target.npc.facing = Math.atan2(-dx, -dz);
          target.npc.model.group.rotation.y = target.npc.facing;
        }
        if (target.npc.def.role === 'nurse') {
          callbacks.onInteractHealStation(target.npc.def);
        } else if (target.npc.def.role === 'merchant') {
          callbacks.onInteractMart();
        } else {
          playerModel.emote?.('interact');
          callbacks.onInteractNpc(target.npc.def);
        }
        return true;
      }
      case 'sign':
        playerModel.emote?.('interact');
        callbacks.onInteractSign(target.sign);
        return true;
    }
  };

  /** Finds the tall grass patch containing (x, z), if any. */
  const findGrassPatchAt = (x: number, z: number): GrassPatchDefinition | null => {
    for (const patch of WORLD_LAYOUT.grassPatches) {
      if (
        Math.abs(x - patch.x) <= patch.w * 0.5 &&
        Math.abs(z - patch.z) <= patch.d * 0.5
      ) {
        return patch;
      }
    }
    return null;
  };

  /** Checks line-of-sight trainers along their facing cone. */
  const checkTrainerLineOfSight = (dt: number): void => {
    const state = gameStore.getState();
    for (const npc of npcs.values()) {
      if (npc.spottedCooldown > 0) {
        npc.spottedCooldown = Math.max(0, npc.spottedCooldown - dt);
      }
    }
    if (!state.starterChosen || state.party.length === 0 || gameStore.getFirstHealthyPartyIndex() === -1) {
      return;
    }
    for (const npc of npcs.values()) {
      const range = npc.def.sightRange;
      if (!range) continue;
      if (npc.spottedCooldown > 0) continue;
      if (state.defeatedTrainers.includes(npc.def.id)) continue;
      if (npc.def.requiresBadges && state.badges.length < npc.def.requiresBadges) continue;

      const dx = playerX - npc.x;
      const dz = playerZ - npc.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range || dist < 0.35) continue;

      const fx = Math.sin(npc.facing);
      const fz = Math.cos(npc.facing);
      const forwardProj = dx * fx + dz * fz;
      const lateralOffset = Math.abs(dx * fz - dz * fx);

      if (forwardProj > 0.25 && forwardProj <= range && lateralOffset <= 1.55) {
        npc.spottedCooldown = 6.0;
        keys.clear();
        playerModel.setMoving(false);
        emitHint(null);
        callbacks.onTrainerSpotted(npc.def);
        return;
      }
    }
  };

  /** Keeps directional sun shadow frustum centered cleanly around focus point. */
  const updateSunShadowFrustum = (focusX: number, focusY: number, focusZ: number): void => {
    // Texel-snap to prevent shimmering shadows while moving smoothly
    const snap = 0.5;
    const sx = Math.round(focusX / snap) * snap;
    const sz = Math.round(focusZ / snap) * snap;
    sunLight.target.position.set(sx, focusY, sz);
    sunLight.position.set(sx + lightOffset.x, focusY + lightOffset.y, sz + lightOffset.z);
    sunLight.target.updateMatrixWorld();
  };

  // --- 6. Input Listeners (Keyboard + Orbit Mouse/Wheel + Live Bond Seed Aim/Throw) ---
  const onKeyDown = (e: KeyboardEvent): void => {
    if (disposed || titleFlyover) return;

    const code = e.code;

    // Allow cycling camera mode (Diorama / 3rd Person / Orbit) even during live field battles!
    if (code === 'KeyC' && !e.repeat && (inputEnabled || field.focus)) {
      const nextMode: CameraMode =
        cameraMode === 'diorama'
          ? 'third-person'
          : cameraMode === 'third-person'
            ? 'orbit'
            : 'diorama';
      gameStore.setCameraMode(nextMode);
      if (cameraMode !== nextMode) {
        if (nextMode === 'third-person') {
          tpYaw = clearTpYaw();
          tpPitch = 0.36;
          tpDist = 7.4;
          timeSinceManualLook = 0;
        } else if (nextMode === 'orbit') {
          orbitYaw = 0;
          orbitPitch = 0.62;
          orbitDist = 14.5;
        }
        cameraMode = nextMode;
      }
      return;
    }

    // During a live battle the movement keys steer the selected partner and Space dodges
    if (field.focus && !inputEnabled) {
      if (code === 'Space') {
        e.preventDefault();
        if (!e.repeat) battleDashRequested = true;
      } else if (BATTLE_KEYS.has(code)) {
        if (code.startsWith('Arrow')) e.preventDefault();
        keys.add(code);
      }
      return;
    }

    if (!inputEnabled) return;

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    keys.add(code);

    if (e.repeat) return;

    // Pull out & aim Bond Seed LIVE with F (release to throw!)
    if (code === 'KeyF') {
      const st = gameStore.getState();
      if (!activeHop && st.starterChosen && gameStore.getFirstHealthyPartyIndex() !== -1) {
        e.preventDefault();
        aimingBall = true;
      }
      return;
    }

    // Toggle walking companion buddy out/in of Bond Seed
    if (code === 'KeyV') {
      const st = gameStore.getState();
      if (st.starterChosen && gameStore.getFirstHealthyPartyIndex() !== -1) {
        companionOut = !companionOut;
        if (!companionOut) companion.dispose();
        else companion.reset();
      }
      return;
    }

    if (code === 'Space') {
      // Space talks/interacts when something is in reach, otherwise it jumps
      // (the key press that closes a dialogue must not also make the hero jump)
      if (performance.now() - inputEnabledAt < 280) return;
      if (!activeHop && !(currentInteractTarget && currentInteractTarget.kind !== 'wild' && triggerInteract())) {
        jumpBuffer = 0.14;
      }
      return;
    }

    if (code === 'Enter') {
      if (!activeHop) {
        triggerInteract();
      }
      return;
    }

    if (code === 'KeyE') {
      if (!activeHop && currentInteractTarget) {
        triggerInteract();
      }
      return;
    }
  };

  const onKeyUp = (e: KeyboardEvent): void => {
    keys.delete(e.code);
    if (e.code === 'KeyF' && aimingBall && inputEnabled && !titleFlyover) {
      executeLiveSeedThrow();
    }
  };

  const onWindowBlur = (): void => {
    keys.clear();
    pointerDownActive = false;
    isDraggingCamera = false;
    aimingBall = false;
    heldOrb.visible = false;
    aimArcGroup.visible = false;
  };

  const onContextMenu = (e: MouseEvent): void => {
    if (inputEnabled && !titleFlyover && gameStore.getState().starterChosen) {
      e.preventDefault();
    }
  };

  const onPointerDown = (e: PointerEvent): void => {
    if (disposed || titleFlyover || (!inputEnabled && !field.focus)) return;
    // Right-click in overworld pulls out & aims the Bond Seed live!
    if (e.button === 2 && inputEnabled && !field.focus) {
      const st = gameStore.getState();
      if (!activeHop && st.starterChosen && gameStore.getFirstHealthyPartyIndex() !== -1) {
        e.preventDefault();
        aimingBall = true;
        return;
      }
    }
    if (e.button !== 0 || pointerDownActive) return;
    pointerDownActive = true;
    cameraPointerId = e.pointerId;
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    isDraggingCamera = cameraMode === 'orbit' || cameraMode === 'third-person';
  };

  const onPointerMove = (e: PointerEvent): void => {
    if (!pointerDownActive || e.pointerId !== cameraPointerId || disposed || titleFlyover || (!inputEnabled && !field.focus)) return;

    if (field.focus) {
      // Lock-on battle camera: dragging swings the view around the fight
      battleYawOffset -= (e.clientX - lastPointerX) * 0.0068;
      battlePitch = Math.max(REALISTIC ? 0.1 : 0.22, Math.min(1.05, battlePitch + (e.clientY - lastPointerY) * 0.0052));
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      return;
    }

    if (!isDraggingCamera) {
      const dragDist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (dragDist < 8) return;
      // Seamlessly initialize orbit angles from the current diorama offset (0, 13.5, 13.5)
      orbitYaw = 0;
      orbitPitch = Math.atan2(12.3, 13.5);
      orbitDist = Math.hypot(12.3, 13.5);
      cameraMode = 'orbit';
      isDraggingCamera = true;
      gameStore.setCameraMode('orbit');
    }

    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;

    if (cameraMode === 'third-person') {
      tpYaw -= dx * 0.0068;
      tpPitch = Math.max(0.08, Math.min(0.82, tpPitch + dy * 0.0052));
      timeSinceManualLook = 0;
    } else if (cameraMode === 'orbit') {
      orbitYaw -= dx * 0.0075;
      orbitPitch = Math.max(0.24, Math.min(1.22, orbitPitch + dy * 0.0065));
    }
  };

  const onPointerUp = (e: PointerEvent): void => {
    if (e.button === 2 && aimingBall && inputEnabled && !titleFlyover) {
      executeLiveSeedThrow();
    }
    if (pointerDownActive && e.pointerId !== cameraPointerId) return; // another finger lifted
    pointerDownActive = false;
    isDraggingCamera = false;
  };

  const onWheel = (e: WheelEvent): void => {
    if (disposed || titleFlyover || (!inputEnabled && !field.focus)) return;
    if (field.focus) {
      e.preventDefault();
      battleZoom = Math.max(-2.5, Math.min(6, battleZoom + e.deltaY * 0.008));
      return;
    }
    if (cameraMode === 'third-person') {
      e.preventDefault();
      tpDist = Math.max(4.0, Math.min(11, tpDist + e.deltaY * 0.006));
    } else if (cameraMode === 'orbit') {
      e.preventDefault();
      orbitDist = Math.max(7.5, Math.min(24.0, orbitDist + e.deltaY * 0.012));
    }
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onWindowBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  // Run one initial tick so instanced grass/flowers and sun shadows are primed before frame 1
  environment.update(0, 0, playerX, playerZ, false);
  updateSunShadowFrustum(playerX, getGroundHeight(playerX, playerZ), playerZ);

  // --- 7. OverworldController Implementation ---
  return {
    scene,
    camera,
    field,

    setTitleFlyover(active: boolean): void {
      titleFlyover = active;
      if (active) {
        keys.clear();
        pointerDownActive = false;
        isDraggingCamera = false;
        playerModel.setMoving(false);
        emitHint(null);
      } else {
        // Snap camera smoothly behind player when leaving title screen
        const py = getGroundHeight(playerX, playerZ);
        if (cameraMode === 'third-person') {
          tpYaw = clearTpYaw();
          const horiz = Math.cos(tpPitch) * tpDist;
          const vert = Math.sin(tpPitch) * tpDist;
          clampCameraPosition(
            playerX,
            py + 1.4,
            playerZ,
            playerX + Math.sin(tpYaw) * horiz,
            py + 1.45 + vert,
            playerZ + Math.cos(tpYaw) * horiz,
            0.65,
            camera.position
          );
          camTarget.set(playerX, py + 1.45, playerZ);
        } else {
          camTarget.set(playerX, py + 0.9, playerZ);
          camera.position.set(playerX, py + 13.5, playerZ + 13.5);
        }
        camera.lookAt(camTarget);
      }
    },

    setInputEnabled(enabled: boolean): void {
      if (enabled && !inputEnabled) inputEnabledAt = performance.now();
      inputEnabled = enabled;
      if (!enabled) {
        keys.clear();
        pointerDownActive = false;
        isDraggingCamera = false;
        aimingBall = false;
        heldOrb.visible = false;
        aimArcGroup.visible = false;
        targetLockRing.visible = false;
        playerModel.setMoving(false);
        emitHint(null);
      }
    },

    setShadows(on: boolean): void {
      sunLight.castShadow = on;
    },

    setCameraMode(mode: CameraMode): void {
      if (cameraMode === mode) return;
      cameraMode = mode;
      if (mode === 'third-person') {
        tpYaw = clearTpYaw();
        tpPitch = 0.36;
        tpDist = 7.4;
        timeSinceManualLook = 0;
      } else if (mode === 'orbit') {
        orbitYaw = 0;
        orbitPitch = 0.62;
        orbitDist = 14.5;
      }
    },

    prepareIsle(): Promise<THREE.Object3D> | null {
      return realIsle ? realIsle.prepare().then(() => realIsle.group) : null;
    },

    prepareIsles(): Promise<THREE.Object3D> {
      return isles.prepare().then(() => isles.group);
    },
    prepareJungle(): Promise<THREE.Object3D> {
      return jungle.prepare().then(() => jungle.group);
    },
    prepareVale(): Promise<THREE.Object3D> {
      return vale.prepare().then(() => vale.group);
    },
    prepareVolcano(): Promise<THREE.Object3D> {
      return volcano.prepare().then(() => volcano.group);
    },
    prepareHollow(): Promise<THREE.Object3D> {
      return hollow.prepare().then(() => hollow.group);
    },
    prepareCastles(): Promise<THREE.Object3D> {
      return castles.prepare().then(() => castles.group);
    },

    preparePark(): Promise<THREE.Object3D> {
      return park.prepare().then(() => park.group);
    },

    prepareLibrary(): Promise<THREE.Object3D> {
      return library.prepare().then(() => library.group);
    },

    prepareDale(): Promise<THREE.Object3D> {
      return dale.prepare().then(() => dale.group);
    },

    prepareTree(): Promise<THREE.Object3D> {
      return treeFoot.prepare().then(() => treeFoot.group);
    },

    finishPlaces(): void {
      treeFoot.hurry();
      treeCrown.hurry();
    },

    prepareCrown(): Promise<THREE.Object3D> {
      return treeCrown.prepare().then(() => treeCrown.group);
    },

    prepareDesert(): Promise<THREE.Object3D> {
      return desert.prepare().then(() => desert.group);
    },

    teleportPlayer(x: number, z: number, facing?: number): void {
      companion.reset();
      activeHop = null;
      keys.clear();
      playerX = x;
      playerZ = z;
      if (facing !== undefined) {
        playerFacing = facing;
      }
      const py = getGroundHeight(playerX, playerZ);
      playerModel.group.position.set(playerX, py, playerZ);
      playerModel.group.rotation.y = playerFacing;
      playerModel.setMoving(false);

      const zone = getZoneAt(playerX, playerZ);
      gameStore.setPlayerPosition(playerX, playerZ, playerFacing, zone.id);
      if (zone.id !== currentZoneId) {
        currentZoneId = zone.id;
        callbacks.onZoneChanged(zone);
      }

      if (!titleFlyover) {
        if (cameraMode === 'diorama') {
          camTarget.set(playerX, py + 0.9, playerZ);
          camera.position.set(playerX, py + 13.5, playerZ + 13.5);
        } else if (cameraMode === 'third-person') {
          tpYaw = clearTpYaw();
          const horiz = Math.cos(tpPitch) * tpDist;
          const vert = Math.sin(tpPitch) * tpDist;
          clampCameraPosition(
            playerX,
            py + 1.4,
            playerZ,
            playerX + Math.sin(tpYaw) * horiz,
            py + 1.45 + vert,
            playerZ + Math.cos(tpYaw) * horiz,
            0.65,
            camera.position
          );
          camTarget.set(playerX, py + 1.45, playerZ);
        } else {
          const horiz = Math.cos(orbitPitch) * orbitDist;
          const vert = Math.sin(orbitPitch) * orbitDist;
          clampCameraPosition(
            playerX,
            py + 1.2,
            playerZ,
            playerX + Math.sin(orbitYaw) * horiz,
            py + 1.2 + vert,
            playerZ + Math.cos(orbitYaw) * horiz,
            1.4,
            camera.position
          );
          camTarget.set(playerX, py + 1.15, playerZ);
        }
        camera.lookAt(camTarget);
      }
      updateSunShadowFrustum(playerX, py, playerZ);
    },

    atmosphere,

    getPlayerPosition(): { x: number; z: number; facing: number } {
      return { x: playerX, z: playerZ, facing: playerFacing };
    },

    setStarterOrbTaken(speciesId: string | null): void {
      if (speciesId === null) {
        takenStarterIds.clear();
      } else {
        takenStarterIds.add(speciesId);
      }
      buildings.setStarterOrbTaken(speciesId);
      // On New Game reset (speciesId === null), restore NPCs to their initial coordinates & facings
      if (speciesId === null) {
        if (activeNpcWalk) {
          activeNpcWalk.npc.model.setMoving(false);
          activeNpcWalk.resolve();
          activeNpcWalk = null;
        }
        for (const npc of npcs.values()) {
          npc.x = npc.def.x;
          npc.z = npc.def.z;
          npc.facing = npc.def.facing;
          npc.spottedCooldown = 0;
          npc.alertActive = false;
          npc.model.setAlert(false);
          npc.model.setMoving(false);
          npc.model.group.position.set(npc.x, getGroundHeight(npc.x, npc.z), npc.z);
          npc.model.group.rotation.y = npc.facing;
        }
      }
    },

    playHealingTrayAnimation(orbCount: number): Promise<void> {
      return buildings.playHealingTrayAnimation(orbCount);
    },

    walkNpcTowardPlayer(npcId: string): Promise<void> {
      const npc = npcs.get(npcId);
      if (!npc) return Promise.resolve();

      // Resolve any previous walk cleanly
      if (activeNpcWalk) {
        activeNpcWalk.npc.model.setMoving(false);
        activeNpcWalk.resolve();
        activeNpcWalk = null;
      }

      const dx = playerX - npc.x;
      const dz = playerZ - npc.z;
      const dist = Math.hypot(dx, dz);

      // Face player and NPC toward each other immediately
      if (dist > 0.05) {
        npc.facing = Math.atan2(dx, dz);
        npc.model.group.rotation.y = npc.facing;
        playerFacing = Math.atan2(-dx, -dz);
        playerModel.group.rotation.y = playerFacing;
      }

      const stopDist = 1.85;
      if (dist <= stopDist + 0.15) {
        return Promise.resolve();
      }

      const ratio = (dist - stopDist) / dist;
      const targetX = npc.x + dx * ratio;
      const targetZ = npc.z + dz * ratio;

      return new Promise<void>((resolve) => {
        npc.model.setMoving(true, false);
        activeNpcWalk = {
          npc,
          targetX,
          targetZ,
          resolve,
        };
      });
    },

    takePlaces(npcId: string): Promise<void> {
      const npc = npcs.get(npcId);
      if (!duel || !npc) return Promise.resolve();
      wildlife.scatter((npc.x + playerX) / 2, (npc.z + playerZ) / 2, 10);
      return duel.open(npc, npc.def.role === 'gym-leader');
    },

    leavePlaces(walkBack: boolean): void {
      duel?.close(walkBack);
    },

    showNpcAlert(npcId: string, visible: boolean): void {
      const npc = npcs.get(npcId);
      if (npc) {
        npc.alertActive = visible;
        npc.model.setAlert(visible);
      }
    },

    update(rawDt: number, elapsed: number): void {
      if (disposed) return;
      const dt = Math.min(rawDt, 0.05);
      elapsedClock = elapsed;

      let playerMoving = false;
      let playerSprinting = false;

      // --- A. Active NPC Walk-Toward-Player Choreography ---
      if (activeNpcWalk) {
        const { npc, targetX, targetZ } = activeNpcWalk;
        const dx = targetX - npc.x;
        const dz = targetZ - npc.z;
        const remain = Math.hypot(dx, dz);
        const step = 4.6 * dt;
        if (remain <= step + 0.04) {
          npc.x = targetX;
          npc.z = targetZ;
          npc.model.group.position.set(npc.x, getGroundHeight(npc.x, npc.z), npc.z);
          npc.model.setMoving(false);
          const done = activeNpcWalk.resolve;
          activeNpcWalk = null;
          done();
        } else {
          npc.x += (dx / remain) * step;
          npc.z += (dz / remain) * step;
          npc.facing = Math.atan2(dx, dz);
          npc.model.group.position.set(npc.x, getGroundHeight(npc.x, npc.z), npc.z);
          npc.model.group.rotation.y = npc.facing;
        }
      }

      if (duel?.update(dt, !!field.focus, field.target ?? null, field.lookAt ?? null)) playerMoving = true;

      // --- B. Active One-Way Ledge Hop Parabolic Arc ---
      if (activeHop) {
        activeHop.elapsed += dt;
        const t = Math.min(1, activeHop.elapsed / activeHop.duration);
        playerX = activeHop.plan.startX + (activeHop.plan.endX - activeHop.plan.startX) * t;
        playerZ = activeHop.plan.startZ + (activeHop.plan.endZ - activeHop.plan.startZ) * t;
        const baseH = activeHop.startY + (activeHop.endY - activeHop.startY) * t;
        const arcY = Math.sin(t * Math.PI) * HOP_HEIGHT;
        playerModel.group.position.set(playerX, baseH + arcY, playerZ);
        playerMoving = true;

        if (t >= 1) {
          activeHop = null;
          const landY = getGroundHeight(playerX, playerZ);
          playerModel.group.position.set(playerX, landY, playerZ);
          gameStore.setPlayerPosition(playerX, playerZ, playerFacing, getZoneAt(playerX, playerZ).id);
        }
      } else if (inputEnabled && !titleFlyover) {
        // --- C. Standard Player Movement & Camera Q/E Look Rotation ---
        timeSinceManualLook += dt;
        if (cameraMode === 'third-person') {
          if (keys.has('KeyQ')) {
            tpYaw += dt * 1.95;
            timeSinceManualLook = 0;
          }
          if (keys.has('KeyE') && !currentInteractTarget) {
            tpYaw -= dt * 1.95;
            timeSinceManualLook = 0;
          }
        } else if (cameraMode === 'orbit') {
          if (keys.has('KeyQ')) orbitYaw += dt * 1.9;
          if (keys.has('KeyE') && !currentInteractTarget) orbitYaw -= dt * 1.9;
        }

        let inX = 0;
        let inZ = 0;
        if (keys.has('KeyW') || keys.has('ArrowUp')) inZ -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) inZ += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) inX -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) inX += 1;
        // thumb stick (touch screens): analog direction, a full push runs
        inX += touchStick.x;
        inZ += touchStick.y;
        const stickPush = Math.hypot(touchStick.x, touchStick.y);

        const inLen = Math.hypot(inX, inZ);
        const hasInput = inLen > 0.01;
        let worldMoveX = 0;
        let worldMoveZ = 0;
        if (hasInput) {
          inX /= inLen;
          inZ /= inLen;
          worldMoveX = inX;
          worldMoveZ = inZ;
          // Camera-relative planar movement in both Third-Person and Orbit modes
          if (cameraMode === 'third-person' || cameraMode === 'orbit') {
            const activeYaw = cameraMode === 'third-person' ? tpYaw : orbitYaw;
            const cosY = Math.cos(activeYaw);
            const sinY = Math.sin(activeYaw);
            // Forward (W: inZ = -1) moves straight along camera forward (-sinY, -cosY); A/D strafe cleanly
            worldMoveX = inX * cosY + inZ * sinY;
            worldMoveZ = -inX * sinY + inZ * cosY;
          }
        }

        // Momentum: the hero accelerates into a run and eases to a stop instead of snapping
        // between 0 and full speed. Less control in the air, snappier on the ground.
        playerSprinting = hasInput && (keys.has('ShiftLeft') || keys.has('ShiftRight') || stickPush > STICK_RUN);
        const targetSpeed = hasInput ? (playerSprinting ? SPRINT_SPEED : WALK_SPEED) : 0;
        const grounded = jumpHeight <= 0.0001 && jumpVelocity <= 0;
        const response = !grounded ? AIR_CONTROL : hasInput ? GROUND_ACCEL : GROUND_BRAKE;
        const blend = 1 - Math.exp(-response * dt);
        velX += (worldMoveX * targetSpeed - velX) * blend;
        velZ += (worldMoveZ * targetSpeed - velZ) * blend;
        if (!hasInput && Math.hypot(velX, velZ) < 0.12) {
          velX = 0;
          velZ = 0;
        }
        const planarSpeed = Math.hypot(velX, velZ);

        // Jump (Space): a quick, weighty hop with squash & stretch
        jumpBuffer = Math.max(0, jumpBuffer - dt);
        if (jumpBuffer > 0 && grounded) {
          jumpBuffer = 0;
          jumpVelocity = JUMP_VELOCITY;
          squash = -0.22;
          callbacks.onLedgeHop();
        }
        if (!grounded || jumpVelocity > 0) {
          jumpVelocity -= GRAVITY * dt * (jumpVelocity < 0 ? 1.35 : 1);
          jumpHeight += jumpVelocity * dt;
          if (jumpHeight <= 0) {
            jumpHeight = 0;
            jumpVelocity = 0;
            squash = 0.3;
            spawnDust(playerX, playerZ, 7, 1.5);
          }
        }

        const circleColliders = planarSpeed > 0.001 ? collectCircleColliders() : [];

        // Check One-Way Ledge Hop trigger before standard collision blocking!
        const hopPlan =
          hasInput && grounded
            ? detectLedgeHop(playerX, playerZ, worldMoveX, worldMoveZ, PLAYER_RADIUS, staticAabbs, circleColliders)
            : null;

        if (hopPlan) {
          const hopDx = hopPlan.endX - hopPlan.startX;
          const hopDz = hopPlan.endZ - hopPlan.startZ;
          playerFacing = Math.atan2(hopDx, hopDz);
          playerModel.group.rotation.y = playerFacing;
          activeHop = {
            plan: hopPlan,
            elapsed: 0,
            duration: HOP_DURATION,
            startY: getGroundHeight(hopPlan.startX, hopPlan.startZ),
            endY: getGroundHeight(hopPlan.endX, hopPlan.endZ),
          };
          playerModel.triggerHop();
          callbacks.onLedgeHop();
          playerMoving = true;
        } else if (planarSpeed > 0.001 || jumpHeight > 0) {
          let candX = playerX + velX * dt;
          let candZ = playerZ + velZ * dt;

          // Dr. Maren's Meadow Trail guard (cannot venture into tall grass without a partner!)
          const state = gameStore.getState();
          if (!state.starterChosen && candZ < -5.2) {
            candZ = -5.1;
            velZ = 0;
            if (elapsedClock - lastProfWarningTime >= 2.5) {
              lastProfWarningTime = elapsedClock;
              keys.clear();
              velX = 0;
              callbacks.onInteractSign({
                id: 'prof-warning',
                x: 0,
                z: -5.5,
                title: 'DR. MAREN',
                lines: [
                  "Wait! Don't go out into the tall grass without a partner!",
                  'Come choose one of the 3 Bond Seeds at my lab table first!',
                ],
              });
            }
          }

          const prevX = playerX;
          const prevZ = playerZ;
          const resolved = resolvePlayerMovement(
            playerX,
            playerZ,
            candX,
            candZ,
            PLAYER_RADIUS,
            staticAabbs,
            circleColliders
          );
          playerX = resolved.x;
          playerZ = resolved.z;
          // Sliding along a wall keeps only the velocity that actually moved us
          if (dt > 0.0001) {
            if (Math.abs(playerX - prevX) < Math.abs(velX * dt) * 0.5) velX *= 0.2;
            if (Math.abs(playerZ - prevZ) < Math.abs(velZ * dt) * 0.5) velZ *= 0.2;
          }

          const movedDist = Math.hypot(playerX - prevX, playerZ - prevZ);
          playerMoving = movedDist > 0.002 && planarSpeed > 0.5;
          playerSprinting = playerSprinting && planarSpeed > WALK_SPEED + 0.6;

          if (hasInput) {
            const targetFacing = Math.atan2(worldMoveX, worldMoveZ);
            playerFacing = lerpAngle(playerFacing, targetFacing, Math.min(1, dt * (grounded ? 13 : 7)));
          }
          playerModel.group.position.set(playerX, getGroundHeight(playerX, playerZ) + jumpHeight, playerZ);
          playerModel.group.rotation.y = playerFacing;

          // Kick up dust while sprinting
          if (grounded && playerSprinting) {
            dustAccum += movedDist;
            if (dustAccum > 1.15) {
              dustAccum = 0;
              spawnDust(playerX - Math.sin(playerFacing) * 0.3, playerZ - Math.cos(playerFacing) * 0.3, 2, 0.8);
            }
          }

          // Lazy follow camera: steering sideways gently swings the view behind the hero
          if (
            cameraMode === 'third-person' &&
            playerMoving &&
            !isDraggingCamera &&
            timeSinceManualLook > 1.2 &&
            Math.abs(inX) > 0.25 &&
            inZ <= 0.05
          ) {
            tpYaw = lerpAngle(tpYaw, playerFacing + Math.PI, Math.min(1, dt * 1.15));
          }

          // Zone detection & store sync
          const zone = getZoneAt(playerX, playerZ);
          gameStore.setPlayerPosition(playerX, playerZ, playerFacing, zone.id);
          if (zone.id !== currentZoneId) {
            currentZoneId = zone.id;
            callbacks.onZoneChanged(zone);
          }

          // Tall grass rustles without forcing combat
          if (movedDist > 0.001 && grounded) {
            const patch = findGrassPatchAt(playerX, playerZ);
            const curState = gameStore.getState();
            if (
              patch &&
              curState.starterChosen &&
              curState.party.length > 0 &&
              gameStore.getFirstHealthyPartyIndex() !== -1
            ) {
              grassStepAccum += movedDist;
              if (grassStepAccum >= 0.95) {
                grassStepAccum = 0;
                environment.emitGrassRustleBurst(playerX, playerZ);
                callbacks.onGrassStep();
              }
            }
          }
        }
      } else if (!activeHop) {
        // Input is locked (dialogue, battle, menus): come to rest and land any jump in progress
        velX = 0;
        velZ = 0;
        if (jumpHeight > 0 || jumpVelocity > 0) {
          jumpVelocity -= GRAVITY * dt;
          jumpHeight = Math.max(0, jumpHeight + jumpVelocity * dt);
          if (jumpHeight === 0) jumpVelocity = 0;
          playerModel.group.position.y = getGroundHeight(playerX, playerZ) + jumpHeight;
        }
      }

      // Squash & stretch spring on the whole hero (jump take-off stretch, landing squash)
      squash += (0 - squash) * (1 - Math.exp(-11 * dt));
      playerModel.group.scale.set(1 + squash * 0.55, 1 - squash, 1 + squash * 0.55);
      updateDust(dt);

      playerModel.setMoving(playerMoving && !activeHop && jumpHeight < 0.05, playerSprinting);
      playerModel.setAirborne?.(jumpHeight > 0.05);
      playerModel.update(dt, elapsed);

      // --- D. Update NPCs, Floating Role Beacons, Wildlife & Live Bond Seed Aiming ---
      const storeState = gameStore.getState();
      const lead = storeState.party.find((mon) => mon.currentHp > 0);
      if (!field.focus) {
        companion.update(companionOut ? lead?.speciesId : undefined, field.player, playerFacing, dt, elapsed);
        const air = atmosphere.state;
        creatureWind.force = 0.011 + 0.02 * air.fall;
        wildlife.update(dt, elapsed, field.player, {
          night: isNightHour(air.hour),
          wet: air.precipitation === 'rain' && air.fall > 0.3,
        });
      }

      // Live battle: Q/E swing the camera, WASD steer the selected partner relative to the view
      if (REALISTIC && field.focus) wildlife.updateFlight(dt, elapsed);
      if (field.focus && !inputEnabled && !titleFlyover) {
        if (keys.has('KeyQ')) battleYawOffset += dt * 1.9;
        if (keys.has('KeyE')) battleYawOffset -= dt * 1.9;
        let bx = 0;
        let bz = 0;
        if (keys.has('KeyW') || keys.has('ArrowUp')) bz -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) bz += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) bx -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) bx += 1;
        bx += touchStick.x;
        bz += touchStick.y;
        const bl = Math.hypot(bx, bz);
        if (bl > 0.01) {
          bx /= bl;
          bz /= bl;
          const yaw = battleYaw + battleYawOffset;
          field.moveInput!.x = bx * Math.cos(yaw) + bz * Math.sin(yaw);
          field.moveInput!.z = -bx * Math.sin(yaw) + bz * Math.cos(yaw);
        } else {
          field.moveInput!.x = 0;
          field.moveInput!.z = 0;
        }
      } else {
        field.moveInput!.x = 0;
        field.moveInput!.z = 0;
        battleDashRequested = false;
      }

      // Live Lock-On Ring & Curved 3D Bond Seed Aim Trajectory in Overworld
      if (
        inputEnabled &&
        !titleFlyover &&
        !field.focus &&
        storeState.starterChosen &&
        gameStore.getFirstHealthyPartyIndex() !== -1
      ) {
        lockedWild = wildlife.nearest(field.player, WILD_LOCK_RANGE);
        if (lockedWild) {
          const wp = lockedWild.model.group.position;
          targetLockRing.visible = true;
          targetLockRing.position.set(wp.x, wp.y + 0.06, wp.z);
          const pulse = 1.0 + Math.sin(elapsed * 5.2) * 0.1;
          targetLockRing.scale.setScalar(pulse);
          targetLockRing.rotation.z = elapsed * 1.4;
          lockRingMat.color.setHex(aimingBall ? 0xff523b : 0xffd24c);
        } else {
          targetLockRing.visible = false;
        }

        if (aimingBall) {
          const origin = getPlayerThrowOrigin();
          if (lockedWild) {
            const wp = lockedWild.model.group.position;
            const dx = wp.x - playerX;
            const dz = wp.z - playerZ;
            const dist = Math.hypot(dx, dz);
            if (dist > 0.05) {
              playerFacing = lerpAngle(playerFacing, Math.atan2(dx, dz), Math.min(1, dt * 16));
              playerModel.group.rotation.y = playerFacing;
            }
            // Land your partner Bond Seed cleanly right in front of the wild monster!
            const stopRatio = dist > 2.3 ? (dist - 1.8) / dist : 0.45;
            const lx = playerX + dx * stopRatio;
            const lz = playerZ + dz * stopRatio;
            aimLandPos.set(lx, getGroundHeight(lx, lz), lz);
          } else {
            const aimDist = 4.2;
            const lx = playerX + Math.sin(playerFacing) * aimDist;
            const lz = playerZ + Math.cos(playerFacing) * aimDist;
            aimLandPos.set(lx, getGroundHeight(lx, lz), lz);
          }

          heldOrb.visible = true;
          heldOrb.position.copy(origin);
          heldOrb.rotation.y = elapsed * 3.8;
          heldOrb.position.y += Math.sin(elapsed * 7) * 0.03;

          aimArcGroup.visible = true;
          const arcPeak = Math.min(2.6, 1.15 + origin.distanceTo(aimLandPos) * 0.16);
          for (let i = 0; i < aimDots.length; i++) {
            const frac = (i + 1) / (aimDots.length + 1);
            const dot = aimDots[i];
            dot.position.lerpVectors(origin, aimLandPos, frac);
            dot.position.y += Math.sin(frac * Math.PI) * arcPeak;
            dot.scale.setScalar(0.75 + Math.sin(frac * Math.PI) * 0.45);
          }
          aimLandRing.position.set(aimLandPos.x, aimLandPos.y + 0.07, aimLandPos.z);
          aimLandRing.scale.setScalar(1.0 + Math.sin(elapsed * 7) * 0.08);
        } else {
          heldOrb.visible = false;
          aimArcGroup.visible = false;
        }
      } else {
        lockedWild = null;
        targetLockRing.visible = false;
        heldOrb.visible = false;
        aimArcGroup.visible = false;
      }

      setHeldCrests(gateTokens(storeState));
      regions.update(dt, elapsed, storeState.badges);
      mistfen.setPlayer(playerX, playerZ);
      if (mistfen.group.visible) mistfen.update(elapsed);
      frostveil.setPlayer(playerX, playerZ);
      if (frostveil.group.visible) frostveil.update(elapsed);
      // Frostveil Isle lies far across the sea: the sky goes with the player, and the short view
      // distance there keeps the whole valley out of the picture (and out of the draw calls).
      const island = isOnFrostveil(playerX, playerZ);
      if (island !== onIsland) {
        onIsland = island;
        environment.setSkyCentre(island ? { x: FROSTVEIL_CENTER.x, z: FROSTVEIL_CENTER.z, scale: 0.75 } : undefined);
        camera.far = island ? 240 : 480;
        backdrop?.setVisible(!island);
        camera.updateProjectionMatrix();
        if (island) void realIsle?.prepare();
      }
      const real = island && !!realIsle?.ready;
      if (realIsle && real !== onRealIsle) {
        onRealIsle = real;
        realIsle.show(real);
        if (real && !isleFurnished) {
          // lantern posts exist only on the detailed island, so they join the lights and the obstacles with it
          isleFurnished = true;
          lamps.add(realIsle.lights.warm);
          lamps.add(realIsle.lights.cold, 0x86d2ff);
          if (town) {
            const { warm, cold, windows } = realIsle.lights;
            const shining = [...warm.map((p) => lantern(p)), ...cold.map((p) => lantern(p, [6, 14, 24])), ...windows];
            bakeNightLight('isle', shining, WORLD_LAYOUT.colliders.filter((c) => c.z > 300 && c.w > 4));
            realIsle.group.add(lampHalos(shining, townLight.glow));
          }
          for (const [x, z] of ISLE_LAMP_POSTS) staticAabbs.push({ x, z, w: 0.3, d: 0.3 });
        }
        showValley(!real);
        showNightLight(real ? 'isle' : 'valley');
        // the ice mountains stand up to 340 m away, and the sea reaches the horizon
        camera.far = real ? 900 : island ? 240 : 480;
        camera.updateProjectionMatrix();
        if (real) environment.setSkyCentre({ x: FROSTVEIL_CENTER.x, z: FROSTVEIL_CENTER.z, scale: 1 });
        else if (island) environment.setSkyCentre({ x: FROSTVEIL_CENTER.x, z: FROSTVEIL_CENTER.z, scale: 0.75 });
      }
      if (real) {
        frostveil.group.visible = false;
        realIsle!.update(elapsed, {
          hero: { x: playerX, z: playerZ },
          roamers: wildlife.positions(),
          people: islanders,
          fight: field.focus,
          ally: field.focus ? field.target ?? null : null,
          foe: field.focus ? field.lookAt ?? null : null,
        });
      }
      // the desert, far to the east: the sky goes with the player here too
      const sands = isInDesert(playerX);
      if (sands !== inDesert) {
        inDesert = sands;
        if (sands) void desert.prepare();
        desert.show(sands);
        environment.setSkyCentre(sands ? { x: DESERT.x, z: DESERT.z, scale: town ? 1 : 0.86 } : undefined);
        camera.far = sands ? (town ? 700 : 260) : 480;
        camera.updateProjectionMatrix();
        backdrop?.setVisible(!sands);
        if (town) {
          showValley(!sands);
          if (!sands) showNightLight('valley');
        }
      }
      if (sands && desert.ready) {
        if (!desertFurnished) {
          desertFurnished = true;
          lamps.add(desert.lamps);
          if (town) bakeNightLight('desert', [...desert.lamps.map((p) => lantern(p)), ...desert.windows], WORLD_LAYOUT.colliders.filter((c) => isInDesert(c.x) && c.w * c.d > 8));
        }
        if (town) showNightLight('desert');
        desert.update(elapsed, {
          hero: { x: playerX, z: playerZ },
          roamers: wildlife.positions(),
          people: desertFolk,
          fight: field.focus,
          ally: field.focus ? field.target ?? null : null,
          foe: field.focus ? field.lookAt ?? null : null,
        });
      }
      // the Coral Isles, far to the west
      const west = isInIsles(playerX);
      if (west !== onIsles) {
        onIsles = west;
        if (west) void isles.prepare();
        isles.show(west);
        environment.setSkyCentre(west ? { x: ISLES.x, z: ISLES.z, scale: town ? 1 : 0.86 } : undefined);
        camera.far = west ? (town ? 800 : 260) : 480;
        camera.updateProjectionMatrix();
        backdrop?.setVisible(!west);
        if (town) {
          showValley(!west);
          if (!west) showNightLight('valley');
        }
        cave = west && isUnderground(playerX, playerZ) ? 1 : 0;
      }
      if (west) {
        const under = THREE.MathUtils.smoothstep(-playerZ, 24.5, 33);
        cave = Math.abs(under - cave) < 0.004 ? under : cave + (under - cave) * Math.min(1, dt * 5);
      }
      if (west && isles.ready) {
        if (!islesFurnished) {
          islesFurnished = true;
          lamps.add(isles.lamps);
          for (const c of isles.crystals) lamps.add([new THREE.Vector3(c.x, c.y, c.z)], c.colour);
          if (town) bakeNightLight('isles', [...isles.lamps.map((p) => lantern(p)), ...isles.windows, ...isles.crystals.map((c) => ({ x: c.x, y: c.y, z: c.z, light: c.light, reach: c.reach }))], WORLD_LAYOUT.colliders.filter((c) => isInIsles(c.x) && c.w * c.d > 8));
        }
        if (town) showNightLight('isles');
        isles.update(elapsed, {
          hero: { x: playerX, z: playerZ },
          roamers: wildlife.positions(),
          people: islesFolk,
          fight: field.focus,
          ally: field.focus ? field.target ?? null : null,
          foe: field.focus ? field.lookAt ?? null : null,
        });
      }
      // the Emerald Deep, far to the south
      const deep = isInJungle(playerZ);
      if (deep !== inJungle) {
        inJungle = deep;
        if (deep) void jungle.prepare();
        jungle.show(deep);
        environment.setSkyCentre(deep ? { x: JUNGLE.x, z: JUNGLE.z, scale: town ? 1 : 0.86 } : undefined);
        camera.far = deep ? (town ? 620 : 240) : 480;
        camera.updateProjectionMatrix();
        backdrop?.setVisible(!deep);
        if (town) {
          showValley(!deep);
          if (!deep) showNightLight('valley');
        }
      }
      if (deep && jungle.ready) {
        if (!jungleFurnished) {
          jungleFurnished = true;
          lamps.add(jungle.lamps);
          if (town) bakeNightLight('jungle', [...jungle.lamps.map((p) => lantern(p)), ...jungle.windows], WORLD_LAYOUT.colliders.filter((c) => isInJungle(c.z) && c.w * c.d > 8));
        }
        if (town) showNightLight('jungle');
        jungle.update(elapsed, {
          hero: { x: playerX, z: playerZ },
          roamers: wildlife.positions(),
          people: jungleFolk,
          fight: field.focus,
          ally: field.focus ? field.target ?? null : null,
          foe: field.focus ? field.lookAt ?? null : null,
        });
      }
      // the Winding Vale, further south still
      const wound = isInVale(playerZ);
      if (wound !== inVale) {
        inVale = wound;
        if (wound) void vale.prepare();
        vale.show(wound);
        environment.setSkyCentre(wound ? { x: VALE.x, z: VALE.z, scale: town ? 1 : 0.86 } : undefined);
        camera.far = wound ? (town ? 700 : 260) : 480;
        camera.updateProjectionMatrix();
        backdrop?.setVisible(!wound);
        if (town) {
          showValley(!wound);
          if (!wound) showNightLight('valley');
        }
      }
      if (wound && vale.ready) {
        if (!valeFurnished) {
          valeFurnished = true;
          lamps.add(vale.lamps);
          if (town) bakeNightLight('vale', [...vale.lamps.map((p) => lantern(p)), ...vale.windows], WORLD_LAYOUT.colliders.filter((c) => isInVale(c.z) && c.w * c.d > 8));
        }
        if (town) showNightLight('vale');
        vale.update(elapsed, {
          hero: { x: playerX, z: playerZ },
          roamers: wildlife.positions(),
          people: valeFolk,
          fight: field.focus,
          ally: field.focus ? field.target ?? null : null,
          foe: field.focus ? field.lookAt ?? null : null,
        });
      }
      // Mount Mumble, the furthest south of all
      const fiery = isInVolcano(playerZ);
      if (fiery !== onVolcano) {
        onVolcano = fiery;
        if (fiery) void volcano.prepare();
        volcano.show(fiery);
        environment.setSkyCentre(fiery ? { x: VOLCANO.x, z: VOLCANO.z, scale: town ? 1 : 0.86 } : undefined);
        camera.far = fiery ? (town ? 700 : 260) : 480;
        camera.updateProjectionMatrix();
        backdrop?.setVisible(!fiery);
        if (town) {
          showValley(!fiery);
          if (!fiery) showNightLight('valley');
        }
      }
      if (fiery && volcano.ready) {
        if (!volcanoFurnished) {
          volcanoFurnished = true;
          lamps.add(volcano.lamps);
          if (town) bakeNightLight('volcano', [...volcano.lamps.map((p) => lantern(p)), ...volcano.windows], WORLD_LAYOUT.colliders.filter((c) => isInVolcano(c.z) && c.w * c.d > 8));
        }
        if (town) showNightLight('volcano');
        volcano.update(elapsed, {
          hero: { x: playerX, z: playerZ },
          roamers: wildlife.positions(),
          people: volcanoFolk,
          fight: field.focus,
          ally: field.focus ? field.target ?? null : null,
          foe: field.focus ? field.lookAt ?? null : null,
        });
      }
      // Umber Hollow, under everything
      const buried = isInHollow(playerZ);
      if (buried !== inHollow) {
        inHollow = buried;
        if (buried) void hollow.prepare();
        hollow.show(buried);
        environment.setSkyCentre(buried ? { x: HOLLOW.x, z: HOLLOW.z, scale: town ? 0.36 : 0.30 } : undefined);
        camera.far = buried ? (town ? 260 : 190) : 480;
        camera.updateProjectionMatrix();
        backdrop?.setVisible(!buried);
        if (town) {
          showValley(!buried);
          if (!buried) showNightLight('valley');
        }
        cave = buried ? 1 : 0;
      }
      if (buried && hollow.ready) {
        if (!hollowFurnished) {
          hollowFurnished = true;
          lamps.add(hollow.lamps);
          if (town) bakeNightLight('hollow', [...hollow.lamps.map((p) => lantern(p, [15, 8.4, 3.0])), ...hollow.windows], WORLD_LAYOUT.colliders.filter((c) => isInHollow(c.z) && c.w * c.d > 8));
        }
        if (town) showNightLight('hollow');
        hollow.update(elapsed, {
          hero: { x: playerX, z: playerZ },
          roamers: wildlife.positions(),
          people: hollowFolk,
          fight: field.focus,
          ally: field.focus ? field.target ?? null : null,
          foe: field.focus ? field.lookAt ?? null : null,
        });
      }
      // Loftwhistle, above everything
      const aloft = isInCastles(playerZ);
      if (aloft !== inCastles) {
        inCastles = aloft;
        if (aloft) void castles.prepare();
        castles.show(aloft);
        environment.setSkyCentre(aloft ? { x: CASTLES.x, z: CASTLES.z, scale: town ? 1 : 0.86 } : undefined);
        camera.far = aloft ? (town ? 700 : 260) : 480;
        camera.updateProjectionMatrix();
        backdrop?.setVisible(!aloft);
        if (town) {
          showValley(!aloft);
          if (!aloft) showNightLight('valley');
        }
      }
      if (aloft && castles.ready) {
        if (!castlesFurnished) {
          castlesFurnished = true;
          lamps.add(castles.lamps);
          if (town) bakeNightLight('castles', [...castles.lamps.map((p) => lantern(p)), ...castles.windows], WORLD_LAYOUT.colliders.filter((c) => isInCastles(c.z) && c.w * c.d > 14));
        }
        if (town) showNightLight('castles');
        castles.update(elapsed, {
          hero: { x: playerX, z: playerZ },
          roamers: wildlife.positions(),
          people: castlesFolk,
          fight: field.focus,
          ally: field.focus ? field.target ?? null : null,
          foe: field.focus ? field.lookAt ?? null : null,
        });
      }

      // Merrymoor, behind the mirror
      const merry = isInPark(playerZ);
      if (merry !== inPark) {
        inPark = merry;
        if (merry) void park.prepare();
        park.show(merry);
        environment.setSkyCentre(merry ? { x: PARK.x, z: PARK.z, scale: town ? 1 : 0.86 } : undefined);
        camera.far = merry ? (town ? 700 : 260) : 480;
        camera.updateProjectionMatrix();
        backdrop?.setVisible(!merry);
        if (town) {
          showValley(!merry);
          if (!merry) showNightLight('valley');
        }
      }
      if (merry && park.ready) {
        if (!parkFurnished) {
          parkFurnished = true;
          lamps.add(park.lamps);
          if (town) bakeNightLight('park', [...park.lamps.map((p) => lantern(p)), ...park.windows], WORLD_LAYOUT.colliders.filter((c) => isInPark(c.z) && c.w * c.d > 14 && ![CAROUSEL, TEACUPS, CHAIR_SWING, BIG_WHEEL].some((r) => Math.hypot(r.x - c.x, r.z - c.z) < 4)));
        }
        if (town) showNightLight('park');
        rideClock = elapsed;
        park.update(elapsed, {
          hero: { x: playerX, z: playerZ },
          roamers: wildlife.positions(),
          people: parkFolk,
          fight: field.focus,
          ally: field.focus ? field.target ?? null : null,
          foe: field.focus ? field.lookAt ?? null : null,
        });
      }
      // Pagewood, in the very big book
      const reading = isInLibrary(playerZ);
      if (reading !== inLibrary) {
        inLibrary = reading;
        if (reading) void library.prepare();
        library.show(reading);
        environment.setSkyCentre(reading ? { x: LIBRARY.x, z: LIBRARY.z, scale: town ? 1 : 0.86 } : undefined);
        camera.far = reading ? (town ? 700 : 260) : 480;
        camera.updateProjectionMatrix();
        backdrop?.setVisible(!reading);
        if (town) {
          showValley(!reading);
          if (!reading) showNightLight('valley');
        }
      }
      if (reading && library.ready) {
        if (!libraryFurnished) {
          libraryFurnished = true;
          lamps.add(library.lamps);
          if (town) bakeNightLight('library', [...library.lamps.map((p) => lantern(p)), ...library.windows], WORLD_LAYOUT.colliders.filter((c) => isInLibrary(c.z) && c.w * c.d > 14 && c.z !== INK_LAKE.z)); // the ink lies flat and throws no shadow
        }
        if (town) showNightLight('library');
        library.update(elapsed, {
          hero: { x: playerX, z: playerZ },
          roamers: wildlife.positions(),
          people: libraryFolk,
          fight: field.focus,
          ally: field.focus ? field.target ?? null : null,
          foe: field.focus ? field.lookAt ?? null : null,
        });
      }

      // Yesterdale, round and round through the stone shell
      const longAgo = isInDale(playerZ);
      if (longAgo !== inDale) {
        inDale = longAgo;
        if (longAgo) void dale.prepare();
        dale.show(longAgo);
        environment.setSkyCentre(longAgo ? { x: DALE.x, z: DALE.z - 40, scale: town ? 1 : 0.86 } : undefined);
        camera.far = longAgo ? (town ? 700 : 260) : 480;
        camera.updateProjectionMatrix();
        backdrop?.setVisible(!longAgo);
        if (town) {
          showValley(!longAgo);
          if (!longAgo) showNightLight('valley');
        }
      }
      if (longAgo && dale.ready) {
        if (!daleFurnished) {
          daleFurnished = true;
          lamps.add(dale.lamps);
          if (town) bakeNightLight('dale', [...dale.lamps.map((p) => lantern(p)), ...dale.windows], WORLD_LAYOUT.colliders.filter((c) => isInDale(c.z) && c.w * c.d > 14 && c.z !== TAR.z && c.w < 9.5)); // tar and pits lie flat and throw no shadow
        }
        if (town) showNightLight('dale');
        dale.update(elapsed, {
          hero: { x: playerX, z: playerZ },
          roamers: wildlife.positions(),
          people: daleFolk,
          fight: field.focus,
          ally: field.focus ? field.target ?? null : null,
          foe: field.focus ? field.lookAt ?? null : null,
        });
      }

      // the First Tree: along a root to its foot, round and round to its crown
      const atTree = isInCrown(playerZ) ? 'crown' : isInTree(playerZ) ? 'foot' : null;
      if (atTree !== onTree) {
        const before = onTree;
        onTree = atTree;
        if (atTree) void (atTree === 'crown' ? treeCrown : treeFoot).prepare(true);
        treeFoot.show(atTree === 'foot');
        treeCrown.show(atTree === 'crown');
        environment.setSkyCentre(atTree ? { x: TREE.x, z: atTree === 'crown' ? CROWN.z - 14 : TREE.z, scale: town ? 1 : 0.86 } : undefined);
        camera.far = atTree ? (town ? 700 : 280) : 480;
        camera.updateProjectionMatrix();
        backdrop?.setVisible(!atTree);
        if (town && !before !== !atTree) {
          showValley(!atTree);
          if (!atTree) showNightLight('valley');
        }
      }
      if (atTree) {
        const part = atTree === 'crown' ? treeCrown : treeFoot, area = atTree === 'crown' ? 'treeCrown' : 'treeFoot';
        if (part.ready) {
          if (!treeFurnished[atTree]) {
            treeFurnished[atTree] = true;
            lamps.add(part.lamps);
            if (town) bakeNightLight(area, [...part.lamps.map((p) => lantern(p)), ...part.windows], WORLD_LAYOUT.colliders.filter((c) => isInTree(c.z) && isInCrown(c.z) === (atTree === 'crown') && c.w * c.d > 14));
          }
          if (town) showNightLight(area);
          part.update(elapsed, {
            hero: { x: playerX, z: playerZ },
            roamers: wildlife.positions(),
            people: atTree === 'crown' ? crownFolk : footFolk,
            fight: field.focus,
            ally: field.focus ? field.target ?? null : null,
            foe: field.focus ? field.lookAt ?? null : null,
          });
        }
      }

      camera.getWorldDirection(lookAhead);
      for (const npc of npcs.values()) {
        // Level of detail: people far from the camera are neither animated nor drawn,
        // and only nearby people cast real-time shadows (each character is ~60 meshes).
        const camDist = Math.hypot(npc.x - camera.position.x, npc.z - camera.position.z);
        const guardian = npc.model.group.userData.guardian as CreatureModelHandle | undefined;
        const inRange = camDist < (phoneView ? NPC_DRAW_RANGE_PHONE : NPC_DRAW_RANGE) && !(guardian && storeState.storyComplete);
        npc.model.group.visible = inRange;
        if (!inRange) continue;
        setShadowDetail(npc.model.group, camDist < NPC_SHADOW_RANGE);
        // behind the camera only the shadow is seen
        const behind = (npc.x - camera.position.x) * lookAhead.x + (npc.z - camera.position.z) * lookAhead.z < -1.5;
        const light = behind || camDist > (phoneView ? NPC_FINE_RANGE_PHONE : NPC_SHADOW_RANGE);
        if (npc.def.folk && npc.model.group.userData.light !== light) wearLight(npc.model.group, (npc.model.group.userData.light = light));
        npc.model.update(dt, elapsed);
        if (guardian) guardian.update(dt, elapsed);
        if (npc.indicator) {
          const isDefeated = storeState.defeatedTrainers.includes(npc.def.id);
          let showBeacon = true;
          if (npc.def.role === 'trainer' || npc.def.role === 'gym-leader') {
            showBeacon = !isDefeated;
          } else if (npc.def.role === 'professor') {
            showBeacon = !storeState.starterChosen;
          } else if (npc.def.role === 'rival') {
            showBeacon = !storeState.rivalDefeated;
          } else if (npc.def.role === 'legend') {
            showBeacon = !storeState.storyComplete && storeState.defeatedTrainers.includes('kai-summit');
          } else if (isQuestGiver(npc.def.id)) {
            // green: a new quest; gold: a reward is waiting
            const beacon = questBeacon(npc.def.id, storeState);
            showBeacon = beacon !== null;
            const mat = npc.indicator.material as THREE.MeshStandardMaterial;
            const col = beacon === 'ready' ? QUEST_READY_COLOR : QUEST_NEW_COLOR;
            if (mat.color.getHex() !== col) {
              mat.color.setHex(col);
              mat.emissive.setHex(col);
            }
          }
          if (npc.alertActive || (REALISTIC && field.focus)) {
            showBeacon = false;
          }
          npc.indicator.visible = showBeacon;
          if (showBeacon) {
            npc.indicator.position.y = ((npc.model.group.userData.markHeight as number | undefined) ?? 2.4) + Math.sin(elapsed * 3.0 + npc.x) * 0.14;
            npc.indicator.rotation.y = elapsed * 2.0;
          }
        }
      }

      if (inputEnabled && !titleFlyover && !activeHop && !activeNpcWalk && !duel?.busy) {
        // No forced Handheld trainer ambushes: player chooses when to challenge via E or Bond Seed throw [F]!
        currentInteractTarget = findClosestInteractable();
        emitHint(currentInteractTarget ? currentInteractTarget.hint : null);
      } else {
        currentInteractTarget = null;
        emitHint(null);
      }

      // --- E. Update Animated Environment & Buildings ---
      // The title screen holds a bright morning; once the adventure runs, so does the clock.
      atmosphere.setPaused(titleFlyover);
      if (titleFlyover) {
        atmosphere.setHour(9.5);
        clockOnHold = true;
      } else if (clockOnHold) {
        atmosphere.setHour(storeState.timeOfDay ?? 9);
        clockOnHold = false;
      }
      atmosphere.update(dt, currentZoneId);
      if (!titleFlyover) storeState.timeOfDay = atmosphere.state.hour;
      applyAtmosphere();
      lamps.update(field.focus?.x ?? playerX, field.focus?.z ?? playerZ, Math.max(atmosphere.state.lamps, cave));
      if (town) setNightLight(Math.max(atmosphere.state.lamps, cave), elapsed);
      farCull?.update(dt, camera.position.x, camera.position.z);
      weatherFx?.update(elapsed, camera, atmosphere.state);
      if (realWeather) {
        realWeather.update(dt, elapsed, camera, atmosphere.state, canvas.height * getDrawScale());
        blowWind(dt, Math.hypot(realWeather.wind.x, realWeather.wind.z));
        const { fall, precipitation } = atmosphere.state, { from, power } = realWeather.bolt;
        stormSky.cover.value = precipitation === 'none' ? 0 : fall;
        stormSky.flash.value.set(from.x, from.y * 0.35, from.z, power);
      }
      buildings.update(dt, elapsed);
      environment.update(dt, elapsed, field.focus?.x ?? playerX, field.focus?.z ?? playerZ, playerMoving, field.focus, camera.position, wildlife.positions());

      // --- F. Update Camera (Title Flyover / Diorama / Third-Person / Free Orbit) & Sun Shadows ---
      const focusX = field.focus?.x ?? playerX, focusZ = field.focus?.z ?? playerZ;
      const extra = field.focus ? Math.max(0,field.spread-3)*0.55 : 0;
      const playerGroundY = getGroundHeight(focusX, focusZ);
      const targetFov = titleFlyover
        ? 46
        : field.focus
          ? (field.cine?.fov ?? 50)
          : (cameraMode === 'third-person' ? 54 : cameraMode === 'orbit' ? 48 : 45) +
            (playerSprinting ? 5 : 0);
      // A heavy hit punches the lens in for a moment, on top of the eased field of view
      const punchNow = field.focus && cameraPunch > 0.004 ? cameraPunch * cameraPunch * 4.2 : 0;
      cameraPunch *= Math.exp(-6.5 * dt);
      if (REALISTIC) {
        const day = atmosphere.state.daylight;
        matterLight.value.setRGB(0.10 + 0.95 * day, 0.12 + 0.88 * day, 0.17 + 0.78 * day);
      }
      if (impactLight) {
        blow.power *= Math.exp(-13 * dt);
        if (blow.power < 0.05) blow.power = 0;
        const night = field.focus ? THREE.MathUtils.clamp(1 - atmosphere.state.daylight * 1.6, 0, 1) : 0;
        moonPool.power += (night * 74 - moonPool.power) * (1 - Math.exp(-2.2 * dt));
        if (moonPool.power < 0.05) moonPool.power = 0;
        if (field.focus) {
          // it stands to the side and a little behind the fighters, so that their shadows lie across the ground towards the viewer;
          // it stays where it is while the camera moves, and only comes along when it would end up in front or right behind
          const f = field.focus, look = Math.atan2(camera.position.x - f.x, camera.position.z - f.z);
          const off = Math.atan2(Math.sin(moonPool.side - look), Math.cos(moonPool.side - look));
          const good = Math.sign(off || 1) * THREE.MathUtils.clamp(Math.abs(off), 1.5, 2.15);
          moonPool.side = look + (moonPool.power === 0 ? good : off + (good - off) * (1 - Math.exp(-2.4 * dt)));
          moonPool.at.set(f.x + Math.sin(moonPool.side) * 3.9, f.y + 4.9, f.z + Math.cos(moonPool.side) * 3.9);
        }
        const share = blow.power / Math.max(0.001, blow.power + moonPool.power * 0.25);
        impactLight.position.lerpVectors(moonPool.at, blow.at, share);
        impactLight.color.lerpColors(MOON_POOL, blow.tint, share);
        impactLight.intensity = blow.power * share + moonPool.power * (1 - share);
        impactLight.distance = 11 + 6 * (1 - share);
      }
      const easedFov = camera.fov + punchApplied;
      if (Math.abs(easedFov - targetFov) > 0.02 || punchNow !== punchApplied) {
        const next = easedFov + (targetFov - easedFov) * (1 - Math.exp(-7.5 * dt));
        camera.fov = next - punchNow;
        punchApplied = punchNow;
        camera.updateProjectionMatrix();
      }

      if (titleFlyover) {
        const angle = elapsed * 0.16;
        const focusX = 0;
        const focusY = 2.2;
        const focusZ = 5.5;
        const radius = 26.5;
        const camX = focusX + Math.sin(angle) * radius;
        const camZ = focusZ + Math.cos(angle) * radius;
        const camY = 14.8 + Math.sin(elapsed * 0.45) * 2.2;
        camera.position.set(camX, camY, camZ);
        camera.lookAt(focusX, focusY, focusZ);
        updateSunShadowFrustum(focusX, 0, focusZ);
      } else if (field.focus) {
        // --- Lock-on action camera: sits behind the partner you control, framing the opponent ---
        if (field.target) battleAnchor.copy(field.target);
        if (!battleCamActive) {
          battleCamActive = true;
          if (!field.target) battleAnchor.copy(field.focus);
          battleYaw = Math.atan2(camera.position.x - battleAnchor.x, camera.position.z - battleAnchor.z);
          battleYawOffset = 0.42; // over-the-shoulder: partner and opponent never hide each other
          battlePitch = REALISTIC ? 0.3 : 0.6; // computers: low enough to see the trainer and the land behind
          battleZoom = 0;
          battleBulk = field.bulk ?? 1;
        }
        // Big partners need room: back off, swing wider round the shoulder and look a little higher
        battleBulk += ((field.bulk ?? 1) - battleBulk) * (1 - Math.exp(-2.2 * dt));
        const big = Math.max(0, Math.min(1.2, battleBulk - 1));
        let centerX = battleAnchor.x;
        let centerZ = battleAnchor.z;
        let separation = 4;
        const foePos = field.lookAt;
        if (foePos) {
          const lx = foePos.x - battleAnchor.x;
          const lz = foePos.z - battleAnchor.z;
          separation = Math.hypot(lx, lz);
          if (separation > 1.3) {
            battleYaw = lerpAngle(battleYaw, Math.atan2(-lx, -lz), 1 - Math.exp(-2.3 * dt));
          }
          const lead = Math.min(0.45, 3.6 / Math.max(separation, 0.01));
          centerX += lx * lead;
          centerZ += lz * lead;
        }
        const cine = field.cine ?? null;
        if (cine) {
          centerX = cine.at.x;
          centerZ = cine.at.z;
        }
        const centerY = getGroundHeight(centerX, centerZ);
        let yaw = cine?.face ?? battleYaw + battleYawOffset + (cine ? cine.yaw : big * 0.3);
        if (REALISTIC && cine && cine.face === undefined) yaw += closeUpTurn = clearCloseUp(yaw, cine.dist * Math.cos(cine.pitch), closeUpTurn);
        else closeUpTurn = 0;
        const dist = cine ? cine.dist : Math.max(4.8, Math.min(17, 5.4 + separation * 0.5 + big * 3.2 + battleZoom));
        const pitch = cine ? cine.pitch : battlePitch;
        const horiz = Math.cos(pitch) * dist;
        const vert = Math.sin(pitch) * dist;
        clampCameraPosition(
          centerX,
          centerY + 1.3,
          centerZ,
          centerX + Math.sin(yaw) * horiz,
          centerY + 1.1 + vert,
          centerZ + Math.cos(yaw) * horiz,
          0.65,
          camGoalPos
        );
        camDesiredTarget.set(centerX, centerY + 0.85 + (cine ? (cine.lift ?? 0) : big * 0.7), centerZ);
        // The trainer steps out of frame whenever they would stand between the lens and the action
        {
          const cx = camera.position.x;
          const cz = camera.position.z;
          const ax = centerX - cx;
          const az = centerZ - cz;
          const u = THREE.MathUtils.clamp(((playerX - cx) * ax + (playerZ - cz) * az) / (ax * ax + az * az + 0.001), 0, 1);
          const off = Math.hypot(playerX - cx - ax * u, playerZ - cz - az * u);
          const nearLens = Math.hypot(playerX - cx, playerZ - cz) < 3.2;
          if (playerModel.group.visible) {
            if ((off < 1.25 && u > 0.02 && u < 0.98) || nearLens) playerModel.group.visible = false;
          } else if (off > 1.9 && !nearLens) {
            playerModel.group.visible = true;
          }
        }
        camera.position.lerp(camGoalPos, 1 - Math.exp(-(cine ? 5.2 : 6.5) * dt));
        camTarget.lerp(camDesiredTarget, 1 - Math.exp(-9 * dt));
        camera.lookAt(camTarget);
        if (REALISTIC) {
          // a hand-held lens: a slow, barely-there drift so the duel never looks like a locked tripod
          camera.rotateX(Math.sin(elapsed * 0.53) * 0.0032 + Math.sin(elapsed * 1.31 + 1.7) * 0.0014);
          camera.rotateY(Math.sin(elapsed * 0.41 + 0.6) * 0.0038 + Math.sin(elapsed * 1.07 + 2.9) * 0.0012);
          camera.rotateZ(Math.sin(elapsed * 0.37 + 4.1) * 0.0022);
        }
        updateSunShadowFrustum(centerX, centerY, centerZ);
      } else if (cameraMode === 'diorama') {
        const lookAheadX = field.focus ? focusX : focusX + Math.sin(playerFacing) * 0.9;
        const lookAheadZ = field.focus ? focusZ : focusZ + Math.cos(playerFacing) * 0.9;
        const damp = 1 - Math.exp(-7.5 * dt);
        camGoalPos.set(focusX, playerGroundY + 13.5 + extra, focusZ + 13.5 + extra);
        camDesiredTarget.set(lookAheadX, playerGroundY + 0.9, lookAheadZ);
        camera.position.lerp(camGoalPos, damp);
        camTarget.lerp(camDesiredTarget, damp);
        camera.lookAt(camTarget);
        updateSunShadowFrustum(focusX, playerGroundY, focusZ);
      } else if (cameraMode === 'third-person') {
        // True Behind-the-Shoulder Third-Person Adventure Camera (preserved cleanly during live combat!)
        const tpExtra = field.focus ? Math.min(3.2, extra * 0.48) : 0;
        // Backed against a wall? Rise up and look over the hero instead of zooming into their hat.
        const blocked = tpClearance(tpYaw, tpPitch) < 0.62;
        tpAutoPitch += ((blocked ? 0.62 : 0) - tpAutoPitch) * (1 - Math.exp(-3.5 * dt));
        const livePitch = Math.min(1.2, tpPitch + tpAutoPitch);
        const horiz = Math.cos(livePitch) * (tpDist + tpExtra);
        const vert = Math.sin(livePitch) * (tpDist + tpExtra);
        const rawCamX = focusX + Math.sin(tpYaw) * horiz;
        const rawCamZ = focusZ + Math.cos(tpYaw) * horiz;
        const rawCamY = playerGroundY + 1.45 + vert;

        clampCameraPosition(
          focusX,
          playerGroundY + 1.4,
          focusZ,
          rawCamX,
          rawCamY,
          rawCamZ,
          0.65,
          camGoalPos
        );

        // Faster pull-in if colliding with a wall, silky glide-out when unobstructed
        const goalDistSq =
          (camGoalPos.x - focusX) ** 2 + (camGoalPos.z - focusZ) ** 2;
        const curDistSq =
          (camera.position.x - focusX) ** 2 + (camera.position.z - focusZ) ** 2;
        const posDamp = 1 - Math.exp(-(goalDistSq < curDistSq ? 16.0 : 9.5) * dt);
        const targetDamp = 1 - Math.exp(-11.5 * dt);

        const leadX = Math.sin(playerFacing) * 0.55;
        const leadZ = Math.cos(playerFacing) * 0.55;
        camDesiredTarget.set(field.focus ? focusX : focusX + leadX, playerGroundY + 1.45 + jumpHeight * 0.55, field.focus ? focusZ : focusZ + leadZ);

        camera.position.lerp(camGoalPos, posDamp);
        camTarget.lerp(camDesiredTarget, targetDamp);
        camera.lookAt(camTarget);
        updateSunShadowFrustum(focusX, playerGroundY, focusZ);
      } else {
        // Free 3rd-person orbit camera clamped safely above ground & outside buildings
        const horiz = Math.cos(orbitPitch) * (orbitDist + extra);
        const vert = Math.sin(orbitPitch) * (orbitDist + extra);
        const rawCamX = focusX + Math.sin(orbitYaw) * horiz;
        const rawCamZ = focusZ + Math.cos(orbitYaw) * horiz;
        const rawCamY = playerGroundY + 1.2 + vert;

        clampCameraPosition(
          focusX,
          playerGroundY + 1.2,
          focusZ,
          rawCamX,
          rawCamY,
          rawCamZ,
          1.4,
          camGoalPos
        );

        const damp = 1 - Math.exp(-10.0 * dt);
        camDesiredTarget.set(focusX, playerGroundY + 1.15, focusZ);
        camera.position.lerp(camGoalPos, damp);
        camTarget.lerp(camDesiredTarget, damp);
        camera.lookAt(camTarget);
        updateSunShadowFrustum(focusX, playerGroundY, focusZ);
      }
      if (REALISTIC) aimSightline(camera, field.focus ? camTarget : null, dt);
      if (!field.focus && battleCamActive) {
        battleCamActive = false;
        playerModel.group.visible = true;
      }

      // Impact camera shake (battle hits, heavy landings)
      if (cameraShake > 0.002) {
        // A smooth, decaying rumble instead of per-frame noise, so the picture stays readable
        const amp = cameraShake * cameraShake * 0.3;
        shakeClock += dt;
        const st = shakeClock;
        camera.position.x += (Math.sin(st * 47) * 0.6 + Math.sin(st * 83.1 + 1.3) * 0.4) * amp;
        camera.position.y += (Math.sin(st * 55.7 + 0.7) * 0.6 + Math.sin(st * 97.3) * 0.4) * amp;
        camera.position.z += (Math.sin(st * 41.3 + 2.1) * 0.6 + Math.sin(st * 71.9 + 0.4) * 0.4) * amp;
        camera.rotation.z += Math.sin(st * 38.5) * amp * 0.035;
        cameraShake *= Math.exp(-7.5 * dt);
      }
    },

    resize(width: number, height: number): void {
      if (height <= 0) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },

    /** Computers: in the caves under the ground, 0 to 1: no daylight reaches the air there. */
    get buried(): number {
      return inHollow ? cave : 0;
    },

    /** Computers: how bright the lightning is right now, 0 to 1. */
    get lightning(): number {
      return realWeather?.bolt.power ?? 0;
    },

    get weatherAround() {
      if (!realWeather || !shelter) return null;
      const { wind, bolt } = realWeather, at = field.focus ?? playerModel.group.position;
      const eye = camera.matrixWorld.elements; // its first column points to the right of the picture
      weatherAround.wind = Math.hypot(wind.x, wind.z);
      weatherAround.cover = atmosphere.state.fall > 0.01 ? shelter.over(at.x, at.y, at.z) : 0;
      weatherAround.strokes = bolt.count;
      weatherAround.away = bolt.away;
      weatherAround.side = (bolt.from.x * eye[0] + bolt.from.z * eye[2]) / Math.max(0.01, Math.hypot(bolt.from.x, bolt.from.z));
      return weatherAround;
    },

    get soundsAround() {
      if (!REALISTIC) return null;
      const at = field.focus ?? playerModel.group.position;
      const eye = camera.matrixWorld.elements, flat = Math.hypot(eye[0], eye[2]) || 1;
      soundsAround.scene = soundsAt(at.x, at.z);
      soundsAround.x = at.x;
      soundsAround.z = at.z;
      soundsAround.rightX = eye[0] / flat;
      soundsAround.rightZ = eye[2] / flat;
      return soundsAround;
    },

    rehearseFrame(renderer: THREE.WebGLRenderer): void {
      shelter?.rehearse(renderer, scene);
      rehearseLampShadows(renderer);
    },

    takeSeat(kind: RideKind): number {
      playerModel.group.visible = false;
      return sitDown(kind, rideClock);
    },

    leaveSeat(): void {
      standUp();
      playerModel.group.visible = true;
    },

    prepareFrame(renderer: THREE.WebGLRenderer, elapsed: number): void {
      if (lookFromSeat(camera, rideClock)) playerModel.group.visible = false;
      backdrop?.prepare(renderer, elapsed, wetUniform.value);
      const at = field.focus ?? playerModel.group.position;
      environment.trees?.prepare(camera, at, !!field.focus, elapsed);
      environment.keepSkyInSight(camera);
      town?.update(camera.position, elapsed);
      if (town?.group.visible) regions.clouds?.update(camera.position, elapsed);
      realIsle?.prepareFrame(renderer, camera, at, !!field.focus, elapsed, wetUniform.value);
      desert.prepareFrame(camera.position);
      isles.prepareFrame(camera.position);
      jungle.prepareFrame(camera, at, !!field.focus, elapsed);
      vale.prepareFrame(camera, at, !!field.focus, elapsed);
      volcano.prepareFrame(camera, at, !!field.focus, elapsed);
      hollow.prepareFrame(camera, elapsed);
      castles.prepareFrame(camera);
      park.prepareFrame(camera, at, !!field.focus, elapsed);
      library.prepareFrame(camera, at, !!field.focus, elapsed);
      dale.prepareFrame(camera, at, !!field.focus, elapsed);
      treeFoot.prepareFrame(camera, at, !!field.focus, elapsed);
      treeCrown.prepareFrame(camera, at, !!field.focus, elapsed);
      if (halt.group.visible) halt.look(camera.position);
      if (lavaTube.group.visible) lavaTube.look(camera.position);
      if (molehill.group.visible) molehill.look(camera.position);
      if (longStair.group.visible) longStair.look(camera.position);
      if (mirrorTent.group.visible) mirrorTent.look(camera.position);
      if (doorBook.group.visible) doorBook.look(camera.position);
      if (doorShell.group.visible) doorShell.look(camera.position);
      if (doorStump.group.visible) doorStump.look(camera.position);
      if (forestArch.group.visible) forestArch.look(camera.position);
      if (laniBoat.group.visible) laniBoat.look(camera.position);
      if (caravan.group.visible) caravan.look(camera.position);
      if (atmosphere.state.fall > 0.01) shelter?.update(renderer, scene, at);
      if (town) shadeNightLight(renderer, scene, camera, at, impactLight, elapsed);
    },

    dispose(): void {
      if (disposed) return;
      disposed = true;
      town?.dispose();

      if (activeNpcWalk) {
        activeNpcWalk.resolve();
        activeNpcWalk = null;
      }

      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);

      heldOrb.removeFromParent();
      targetLockRing.removeFromParent();
      aimArcGroup.removeFromParent();
      lockRingGeo.dispose();
      lockRingMat.dispose();
      aimDotGeo.dispose();
      aimDotMat.dispose();
      aimLandGeo.dispose();
      aimLandMat.dispose();

      playerModel.dispose();
      companion.dispose();
      wildlife.dispose();
      for (const npc of npcs.values()) {
        npc.model.dispose();
      }
      npcs.clear();
      indicatorGeo.dispose();
      for (const m of indicatorMats) {
        m.dispose();
      }

      buildings.dispose();
      environment.dispose();
      backdrop?.dispose();
      regions.dispose();
      mistfen.dispose();
      frostveil.dispose();
      realIsle?.dispose();
      desert.dispose();
      isles.dispose();
      jungle.dispose();
      vale.dispose();
      volcano.dispose();
      hollow.dispose();
      castles.dispose();
      halt.dispose();
      lavaTube.dispose();
      molehill.dispose();
      longStair.dispose();
      park.dispose();
      library.dispose();
      doorBook.dispose();
      dale.dispose();
      doorShell.dispose();
      treeFoot.dispose();
      treeCrown.dispose();
      doorStump.dispose();
      mirrorTent.dispose();
      forestArch.dispose();
      laniBoat.dispose();
      caravan.dispose();
      lamps.dispose();
      weatherFx?.dispose();
      realWeather?.dispose();
      shelter?.dispose();
      textures.dispose();
    },
  };
}

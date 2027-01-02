import * as THREE from 'three';
import { WORLD_LAYOUT } from '../data/worldLayout';
import type { WorldTextureSet } from '../textures/proceduralTextures';
import type { BuildingDefinition } from '../types/game';
import type { ModelsAndVfxContract } from '../types/modules';
import { getKitBounds, getKitPiece } from '../assets/library';
import { getGroundHeight } from './terrain';
import type { Town } from './realisticTown';
import { counter } from './town/houses';
import { brazier, deck as plankDeck, healerSign, table } from './town/props';

export interface BuildingsHandle {
  group: THREE.Group;
  setStarterOrbTaken(speciesId: string | null): void;
  playHealingTrayAnimation(orbCount: number): Promise<void>;
  update(dt: number, elapsed: number): void;
  dispose(): void;
}

const SAME_ELEMENT: Record<string, string> = { sproutling: 'panglet', emberkit: 'coalf', aquashell: 'hippuddle' };

interface StarterOrbEntry {
  speciesId: string;
  orbWrapper: THREE.Group;
  baseY: number;
  ringMat: THREE.MeshStandardMaterial;
  haloMesh: THREE.Mesh;
  taken: boolean;
}

interface HealingOrbSlot {
  orbWrapper: THREE.Group;
  ringMat: THREE.MeshStandardMaterial;
  baseY: number;
}

interface ActiveHealAnim {
  orbCount: number;
  elapsed: number;
  duration: number;
  resolve: () => void;
}

interface ChimneySmokePuff {
  mesh: THREE.Mesh;
  originX: number;
  originY: number;
  originZ: number;
  phase: number;
  speed: number;
}

interface BrazierFireUnit {
  outerFlame: THREE.Mesh;
  innerFlame: THREE.Mesh;
  light: THREE.PointLight;
  embers: { mesh: THREE.Mesh; originX: number; originY: number; originZ: number; phase: number }[];
}

function cloneRepeatedTexture(tex: THREE.CanvasTexture, rx: number, ry: number): THREE.CanvasTexture {
  const cloned = tex.clone();
  cloned.repeat.set(rx, ry);
  cloned.needsUpdate = true;
  return cloned;
}

/** Auto-normalizes a model group to a consistent visual diameter and centers it at local origin. */
function normalizeModelToDiameter(model: THREE.Group, targetDiameter: number): THREE.Group {
  const wrapper = new THREE.Group();
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z);
  const scale = maxDim > 0.0001 ? targetDiameter / maxDim : 1;
  model.scale.multiplyScalar(scale);
  model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
  wrapper.add(model);
  return wrapper;
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh && !child.userData.noShadow) {
      child.castShadow = cast && !child.userData.noCast;
      child.receiveShadow = receive;
    }
  });
}

export function buildAllBuildings(
  textures: WorldTextureSet,
  models: ModelsAndVfxContract,
  town: Town | null = null
): BuildingsHandle {
  const root = new THREE.Group();
  root.name = 'WorldBuildings';

  const ownedTextures: THREE.Texture[] = [];
  const starterEntries: StarterOrbEntry[] = [];
  const healingSlots: HealingOrbSlot[] = [];
  const smokePuffs: ChimneySmokePuff[] = [];
  const brazierUnits: BrazierFireUnit[] = [];
  let healTrayLight: THREE.PointLight | null = null;
  let healEmblemMat: THREE.MeshStandardMaterial | null = null;
  let healCrystalRingMat: THREE.MeshPhysicalMaterial | null = null;
  let labFan: THREE.Object3D | null = null;
  let activeHealAnim: ActiveHealAnim | null = null;

  const trackTex = (tex: THREE.CanvasTexture, rx: number, ry: number): THREE.CanvasTexture => {
    const c = cloneRepeatedTexture(tex, rx, ry);
    ownedTextures.push(c);
    return c;
  };

  // Shared tactile architectural materials (calibrated for PMREM IBL + selective UnrealBloom)
  const woodTrimMat = new THREE.MeshStandardMaterial({
    color: 0x734926,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.78,
  });
  const creamTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf2ece0,
    roughness: 0.62,
  });
  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0be48,
    roughness: 0.24,
    metalness: 0.78,
    clearcoat: 0.6,
  });
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xdce4ee,
    roughness: 0.18,
    metalness: 0.82,
    clearcoat: 0.7,
  });
  const smokeGeo = new THREE.DodecahedronGeometry(0.28, 1);
  const smokeBaseMat = new THREE.MeshStandardMaterial({
    color: 0xebe6dd,
    roughness: 0.95,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  /** Builds a deeply recessed framed mullioned window with warm glowing glass & optional flower box. */
  /** Drops a ready-made kit building into `g`: base on the ground, front (south) face on `frontZ`. */
  const placeShell = (g: THREE.Group, piece: string, scale: number, frontZ: number): THREE.Object3D | null => {
    const box = getKitBounds(piece);
    if (town?.add(piece, g.position.x - ((box.min.x + box.max.x) / 2) * scale, g.position.y, g.position.z + frontZ - box.max.z * scale, scale, 0)) return null;
    const shell = getKitPiece(piece);
    shell.scale.setScalar(scale);
    shell.position.set(-((box.min.x + box.max.x) / 2) * scale, 0, frontZ - box.max.z * scale);
    // Kit geometry and material belong to the model library, not to this module.
    shell.traverse((o) => {
      o.userData.sharedAsset = true;
    });
    g.add(shell);
    return shell;
  };

  /** Highest point of a placed shell, in the building group's space (the chimney top on houses). */
  const shellPeak = (g: THREE.Group, shell: THREE.Object3D): THREE.Vector3 => {
    const peak = new THREE.Vector3(0, -Infinity, 0);
    const v = new THREE.Vector3();
    g.updateMatrixWorld(true);
    const toGroup = new THREE.Matrix4().copy(g.matrixWorld).invert();
    shell.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const pos = mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(toGroup);
        if (v.y > peak.y) peak.copy(v);
      }
    });
    return peak;
  };

  // Which house model each home uses (same cottage, four roof colours).
  const COTTAGE_LOOKS: Record<string, { piece: string; scale: number }> = {
    'player-home': { piece: 'home_A_red', scale: 8 },
    'rival-home': { piece: 'home_A_blue', scale: 8 },
    'tide-house-1': { piece: 'home_A_green', scale: 7 },
    'tide-house-2': { piece: 'home_A_yellow', scale: 7 },
  };

  /** A cottage from the model kit, with smoke curling out of its chimney. */
  const buildCottage = (b: BuildingDefinition, isHeroHome: boolean): THREE.Group => {
    const g = new THREE.Group();
    const baseY = getGroundHeight(b.x, b.z);
    g.position.set(b.x, baseY, b.z);

    const look = COTTAGE_LOOKS[b.id] ?? { piece: 'home_A_blue', scale: 7 };
    const shell = placeShell(g, look.piece, look.scale, b.d * 0.5);
    if (!shell) return g; // the detailed house has a chimney of its own
    const chimneyTop = shellPeak(g, shell);

    for (let i = 0; i < 5; i++) {
      const puffMat = smokeBaseMat.clone();
      const puff = new THREE.Mesh(smokeGeo, puffMat);
      puff.userData.noShadow = true;
      puff.position.copy(chimneyTop);
      g.add(puff);
      smokePuffs.push({
        mesh: puff,
        originX: chimneyTop.x,
        originY: chimneyTop.y + 0.2,
        originZ: chimneyTop.z,
        phase: i / 5 + (isHeroHome ? 0 : 0.37),
        speed: 0.22,
      });
    }

    enableShadows(g, true, true);
    return g;
  };


  /** Builds Dr. Maren's Lab with glass skylight, visible glowing research console inside, sunlit veranda & 3 Starter Orbs. */
  const buildProfLab = (b: BuildingDefinition): THREE.Group => {
    const g = new THREE.Group();
    const baseY = getGroundHeight(b.x, b.z);
    g.position.set(b.x, baseY, b.z);


    // The lab is a windmill: its sails turn slowly over the starter table.
    const frontZ = 2.55;
    const mill = placeShell(g, 'windmill_blue', 7, frontZ);
    const fan = mill?.getObjectByName('building_windmill_top_fan_blue');
    if (mill && fan?.parent) {
      // Spin around the hub: re-parent the sails under a pivot placed at their centre.
      mill.updateMatrixWorld(true);
      const hub = new THREE.Box3().setFromObject(fan).getCenter(new THREE.Vector3());
      const pivot = new THREE.Group();
      fan.parent.add(pivot);
      pivot.position.copy(fan.parent.worldToLocal(hub.clone()));
      pivot.attach(fan);
      labFan = pivot;
    }

    // --- Open Sunlit Wooden Front Veranda ---
    const deckW = 10.6;
    const deckD = 4.0;
    const deckCenterLocalZ = frontZ + deckD * 0.5;
    const deckMat = new THREE.MeshStandardMaterial({
      map: trackTex(textures.woodPlanks, 3.6, 1.8),
      bumpMap: trackTex(textures.woodBump, 3.6, 1.8),
      bumpScale: 0.06,
      roughness: 0.76,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.18, deckD), deckMat);
    deck.position.set(0, 0.09, deckCenterLocalZ);
    if (town) {
      town.craft(b.x, baseY, b.z + deckCenterLocalZ, 0, (t) => plankDeck(t, deckW, deckD, 0.18));
      town.craft(b.x, baseY, b.z + deckCenterLocalZ + deckD * 0.5 + 0.22, 0, (t) => plankDeck(t, 6.8, 0.48, 0.09));
    } else g.add(deck);

    const stepFront = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.09, 0.48), deckMat);
    stepFront.position.set(0, 0.045, deckCenterLocalZ + deckD * 0.5 + 0.22);
    if (!town) g.add(stepFront);


    // --- Professor Cedar's Lab Table (world: x=10, z=16.4) ---
    const tableLocalX = 10 - b.x;
    const tableLocalZ = 16.4 - b.z;
    const tableGroup = new THREE.Group();
    tableGroup.position.set(tableLocalX, 0.18, tableLocalZ);

    const tableTop = new THREE.Mesh(
      new THREE.BoxGeometry(5.05, 0.14, 1.34),
      new THREE.MeshPhysicalMaterial({
        color: 0xf4efe4,
        roughness: 0.34,
        clearcoat: 0.5,
        clearcoatRoughness: 0.2,
      })
    );
    tableTop.position.y = 0.86;
    tableGroup.add(tableTop);

    const tableApron = new THREE.Mesh(
      new THREE.BoxGeometry(4.74, 0.28, 1.08),
      new THREE.MeshStandardMaterial({ color: 0x4f708e, roughness: 0.62 })
    );
    tableApron.position.y = 0.66;
    tableGroup.add(tableApron);

    for (const lx of [-2.2, 2.2]) {
      for (const lz of [-0.46, 0.46]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.82, 0.18), woodTrimMat);
        leg.position.set(lx, 0.41, lz);
        tableGroup.add(leg);
      }
    }
    if (town) town.craft(b.x + tableLocalX, baseY + 0.18, b.z + tableLocalZ, 0, (t) => table(t, 5.05, 1.34, 0.93));
    else g.add(tableGroup);

    // --- 4 Glowing HDR Starter Pedestals & 3D Bond Seeds ---
    const starterGlowColors: Record<string, number> = {
      panglet: 0x42e877,
      coalf: 0xff7830,
      hippuddle: 0x3bb8ff,
      jerbolt: 0xffd93b,
    };

    for (const ped of WORLD_LAYOUT.starterOrbs) {
      const localX = ped.x - b.x;
      const localZ = ped.z - b.z;
      const tableSurfaceY = 0.18 + 0.93;
      const accent = starterGlowColors[ped.speciesId] ?? 0xffd166;

      const cradle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.48, 0.12, 18),
        chromeMat
      );
      cradle.position.set(localX, tableSurfaceY + 0.06, localZ);
      g.add(cradle);

      const ringMat = new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 1.55,
        roughness: 0.22,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 10, 24), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(localX, tableSurfaceY + 0.13, localZ);
      ring.userData.noShadow = true;
      g.add(ring);

      const haloMat = new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const haloMesh = new THREE.Mesh(new THREE.CircleGeometry(0.56, 20), haloMat);
      haloMesh.rotation.x = -Math.PI / 2;
      haloMesh.position.set(localX, tableSurfaceY + 0.145, localZ);
      haloMesh.userData.noShadow = true;
      g.add(haloMesh);

      const rawOrb = models.createCaptureOrbModel('capture-orb');
      const orbWrapper = normalizeModelToDiameter(rawOrb, 0.56);
      const orbBaseY = tableSurfaceY + 0.46;
      orbWrapper.position.set(localX, orbBaseY, localZ);
      g.add(orbWrapper);

      starterEntries.push({
        speciesId: ped.speciesId,
        orbWrapper,
        baseY: orbBaseY,
        ringMat,
        haloMesh,
        taken: false,
      });
    }

    enableShadows(g, true, true);
    return g;
  };

  /** Builds Crossroads Town Red-Roof Healing Center with crystal emblem, glass entry & 6-Orb Tray. */
  const buildHealingCenter = (b: BuildingDefinition): THREE.Group => {
    const g = new THREE.Group();
    const baseY = getGroundHeight(b.x, b.z);
    g.position.set(b.x, baseY, b.z);

    const frontZ = b.d * 0.5;
    placeShell(g, b.id === 'healing-center' ? 'home_B_green' : 'home_B_blue', 6, frontZ);

    // Glowing healing emblem on a signpost beside the counter
    const signX = 2.75;
    const signY = 3.05;
    const signZ = 3.92;
    const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, signY, 8), woodTrimMat);
    signPost.position.set(signX, signY * 0.5, signZ);
    if (town) town.craft(b.x + signX, baseY, b.z + signZ, 0, (t) => healerSign(t, signY + 0.55, 0.74));
    else g.add(signPost);

    healCrystalRingMat = new THREE.MeshPhysicalMaterial({
      color: 0xff8ea6,
      emissive: 0xff5a7a,
      emissiveIntensity: 1.45,
      roughness: 0.12,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const crystalHalo = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.08, 10, 28), healCrystalRingMat);
    crystalHalo.position.set(signX, signY + 0.55, signZ + 0.1);
    crystalHalo.userData.noShadow = true;
    if (!town) g.add(crystalHalo);

    healEmblemMat = new THREE.MeshStandardMaterial({
      map: textures.healEmblem,
      emissive: 0xff6b80,
      emissiveMap: textures.healEmblem,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    });
    const emblemMount = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.16, 24), chromeMat);
    emblemMount.rotation.x = Math.PI / 2;
    emblemMount.position.set(signX, signY + 0.55, signZ);
    if (!town) g.add(emblemMount);

    const emblemFace = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), healEmblemMat);
    emblemFace.position.set(signX, signY + 0.55, signZ + 0.09);
    g.add(emblemFace);

    // Open Front Counter Desk
    const counterLocalZ = 3.92;
    const counterMat = new THREE.MeshStandardMaterial({ color: 0xf7eee8, roughness: 0.45 });
    const counterTopMat = new THREE.MeshPhysicalMaterial({
      color: 0xea5666,
      roughness: 0.34,
      clearcoat: 0.55,
    });
    const counterBase = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.92, 0.62), counterMat);
    counterBase.position.set(0, 0.46, counterLocalZ);
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.84, 0.1, 0.78), counterTopMat);
    counterTop.position.set(0, 0.96, counterLocalZ);
    if (town) town.craft(b.x, baseY, b.z + counterLocalZ, 0, (t) => counter(t, 0, 0, 3.65, [1.30, 0.98, 0.76]));
    else g.add(counterBase, counterTop);

    // --- Visible 6-Orb Glowing Healing Machine Tray ---
    const trayGroup = new THREE.Group();
    trayGroup.position.set(0, 1.03, counterLocalZ + 0.04);
    trayGroup.rotation.x = 0.14;

    const trayChassis = new THREE.Mesh(
      new THREE.BoxGeometry(1.56, 0.12, 0.64),
      chromeMat
    );
    trayGroup.add(trayChassis);

    const trayRim = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.06, 0.74), brassMat);
    trayRim.position.y = -0.02;
    trayGroup.add(trayRim);

    healTrayLight = new THREE.PointLight(0xffcf70, 0.35, 6.2);
    healTrayLight.position.set(0, 0.58, 0.12);
    trayGroup.add(healTrayLight);

    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const sx = (col - 1) * 0.45;
      const sz = (row - 0.5) * 0.28;

      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xffe49e,
        emissive: 0xffb732,
        emissiveIntensity: 0.32,
        roughness: 0.25,
      });
      const socketRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.024, 8, 18), ringMat);
      socketRing.rotation.x = Math.PI / 2;
      socketRing.position.set(sx, 0.068, sz);
      socketRing.userData.noShadow = true;
      trayGroup.add(socketRing);

      const socketWell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.095, 0.02, 12),
        new THREE.MeshStandardMaterial({ color: 0x354252, roughness: 0.55 })
      );
      socketWell.position.set(sx, 0.062, sz);
      trayGroup.add(socketWell);

      const miniRawOrb = models.createCaptureOrbModel('capture-orb');
      const miniOrb = normalizeModelToDiameter(miniRawOrb, 0.185);
      const baseOrbY = 0.14;
      miniOrb.position.set(sx, baseOrbY, sz);
      miniOrb.visible = false;
      trayGroup.add(miniOrb);

      healingSlots.push({
        orbWrapper: miniOrb,
        ringMat,
        baseY: baseOrbY,
      });
    }
    g.add(trayGroup);

    enableShadows(g, true, true);
    return g;
  };

  /** Builds Crossroads Town Blue-Roof Trail Shop with "MART" signage, striped awning & display crates. */
  const buildPocketMart = (b: BuildingDefinition): THREE.Group => {
    const g = new THREE.Group();
    const baseY = getGroundHeight(b.x, b.z);
    g.position.set(b.x, baseY, b.z);

    const frontZ = b.d * 0.5;
    placeShell(g, b.id === 'item-mart' ? 'market_yellow' : 'market_blue', 4.8, frontZ);

    // Open front shop counter
    const counterLocalZ = 3.92;
    const counterBase = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.92, 0.62), creamTrimMat);
    counterBase.position.set(0, 0.46, counterLocalZ);
    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.84, 0.1, 0.78),
      new THREE.MeshPhysicalMaterial({ color: 0x2970cf, roughness: 0.36, clearcoat: 0.55 })
    );
    counterTop.position.set(0, 0.96, counterLocalZ);
    if (town) town.craft(b.x, baseY, b.z + counterLocalZ, 0, (t) => counter(t, 0, 0, 3.65, [1.22, 1.0, 0.80]));
    else g.add(counterBase, counterTop);

    // Clearcoat glossy Berry Tonic bottles & wooden display crates stocked with orbs!
    const potionColors = [0xff6082, 0x3ec8f5, 0x62e88a];
    for (let i = 0; i < 3; i++) {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.095, 0.25, 10),
        new THREE.MeshPhysicalMaterial({
          color: potionColors[i],
          emissive: potionColors[i],
          emissiveIntensity: 0.45,
          roughness: 0.15,
          clearcoat: 1.0,
        })
      );
      bottle.position.set(-1.38 + i * 0.22, 1.14, counterLocalZ + 0.05);
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 8), woodTrimMat);
      cork.position.set(-1.38 + i * 0.22, 1.29, counterLocalZ + 0.05);
      g.add(bottle, cork);
    }

    const crateMat = new THREE.MeshStandardMaterial({
      map: trackTex(textures.woodPlanks, 1.0, 1.0),
      bumpMap: trackTex(textures.woodBump, 1.0, 1.0),
      bumpScale: 0.05,
      roughness: 0.76,
    });
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.3, 0.44), crateMat);
    crate.position.set(1.28, 1.16, counterLocalZ);
    g.add(crate);

    const displayOrb = normalizeModelToDiameter(models.createCaptureOrbModel('super-orb'), 0.24);
    displayOrb.position.set(1.28, 1.42, counterLocalZ);
    g.add(displayOrb);

    enableShadows(g, true, true);
    return g;
  };

  /** Builds the grand stone Stonecrest Trial Hall with carved pillars & HDR blazing braziers! */
  const buildGymSanctuary = (b: BuildingDefinition): THREE.Group => {
    const g = new THREE.Group();
    const baseY = getGroundHeight(b.x, b.z);
    g.position.set(b.x, baseY, b.z);

    const trimStoneMat = new THREE.MeshStandardMaterial({
      map: trackTex(textures.gymStone, 3.0, 1.0),
      bumpMap: trackTex(textures.stoneBump, 3.0, 1.0),
      bumpScale: 0.07,
      color: 0xc4b7a0,
      roughness: 0.82,
    });

    // The hall is a castle keep; its gate faces the trial ground.
    placeShell(g, 'castle_red', 6, b.d * 0.5);


    // --- Twin Flickering HDR Blazing Braziers (emissiveIntensity 2.2-2.9 for dramatic bloom!) ---
    const outerFlameMat = new THREE.MeshStandardMaterial({
      color: 0xff8c24,
      emissive: 0xff6210,
      emissiveIntensity: 2.15,
      roughness: 0.2,
    });
    const innerFlameMat = new THREE.MeshStandardMaterial({
      color: 0xfff6b8,
      emissive: 0xffdc55,
      emissiveIntensity: 2.85,
      roughness: 0.15,
    });
    const emberMat = new THREE.MeshStandardMaterial({
      color: 0xffe07a,
      emissive: 0xff9422,
      emissiveIntensity: 2.6,
    });
    const emberGeo = new THREE.OctahedronGeometry(0.065, 0);

    for (const bx of [-3.6, 3.6]) {
      const bz = b.d * 0.5 + 0.78;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.9, 8), trimStoneMat);
      ped.position.set(bx, 0.45, bz);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.36, 0.55, 8), trimStoneMat);
      bowl.position.set(bx, 1.11, bz);
      if (town) {
        town.craft(b.x + bx, baseY, b.z + bz, 0, brazier);
        town.fire(b.x + bx, baseY + 1.32, b.z + bz, 0.8);
      } else g.add(ped, bowl);

      const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.05, 8), outerFlameMat);
      outerFlame.position.set(bx, 1.82, bz);
      outerFlame.userData.noShadow = true;
      const innerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 7), innerFlameMat);
      innerFlame.position.set(bx, 1.71, bz);
      innerFlame.userData.noShadow = true;
      if (!town) g.add(outerFlame, innerFlame);

      const fireLight = new THREE.PointLight(0xff9b3a, 3.6, 11.5);
      fireLight.position.set(bx, 2.32, bz + 0.25);
      if (!town) g.add(fireLight); // with the detailed town its light is part of rendering/nightLight.ts

      const embers: BrazierFireUnit['embers'] = [];
      for (let e = 0; e < 5; e++) {
        const em = new THREE.Mesh(emberGeo, emberMat);
        em.userData.noShadow = true;
        em.position.set(bx, 1.77, bz);
        g.add(em);
        embers.push({
          mesh: em,
          originX: bx,
          originY: 1.62,
          originZ: bz,
          phase: e / 5 + (bx > 0 ? 0.35 : 0),
        });
      }

      brazierUnits.push({
        outerFlame,
        innerFlame,
        light: fireLight,
        embers,
      });
    }

    enableShadows(g, true, true);
    return g;
  };

  for (const b of WORLD_LAYOUT.buildings) {
    switch (b.kind) {
      case 'player-home':
        root.add(buildCottage(b, true));
        break;
      case 'rival-home':
        root.add(buildCottage(b, false));
        break;
      case 'prof-lab':
        root.add(buildProfLab(b));
        break;
      case 'healing-center':
        root.add(buildHealingCenter(b));
        break;
      case 'item-mart':
        root.add(buildPocketMart(b));
        break;
      case 'gym-arena':
        root.add(buildGymSanctuary(b));
        break;
    }
  }

  return {
    group: root,

    setStarterOrbTaken(speciesId: string | null): void {
      if (speciesId === null) {
        for (const entry of starterEntries) {
          entry.taken = false;
          entry.orbWrapper.visible = true;
          entry.haloMesh.visible = true;
          entry.ringMat.emissiveIntensity = 1.55;
        }
        return;
      }
      for (const entry of starterEntries) {
        // (an older save began with a seed that is no longer on the table: the one of the same element is gone then)
        if (entry.speciesId === speciesId || entry.speciesId === SAME_ELEMENT[speciesId]) {
          entry.taken = true;
          entry.orbWrapper.visible = false;
          entry.haloMesh.visible = false;
          entry.ringMat.emissiveIntensity = 0.14;
        }
      }
    },

    playHealingTrayAnimation(orbCount: number): Promise<void> {
      if (activeHealAnim) {
        activeHealAnim.resolve();
        activeHealAnim = null;
      }
      const clamped = Math.max(1, Math.min(6, Math.round(orbCount)));
      return new Promise<void>((resolve) => {
        activeHealAnim = {
          orbCount: clamped,
          elapsed: 0,
          duration: 2.05,
          resolve,
        };
      });
    },

    update(dt: number, elapsed: number): void {
      // The lab windmill's sails turn slowly
      if (labFan) {
        labFan.rotation.z += dt * 0.55;
      }

      // Gentle rising translucent chimney smoke puffs drifting on the sunlit breeze
      for (const puff of smokePuffs) {
        const cycle = (elapsed * puff.speed + puff.phase) % 1;
        puff.mesh.position.set(
          puff.originX + Math.sin(elapsed * 0.9 + puff.phase * 6) * 0.35 + cycle * 1.1,
          puff.originY + cycle * 3.1,
          puff.originZ - cycle * 0.45
        );
        const sc = 0.55 + cycle * 1.35;
        puff.mesh.scale.setScalar(sc);
        const mat = puff.mesh.material as THREE.MeshStandardMaterial;
        mat.opacity = Math.sin(cycle * Math.PI) * 0.42;
      }

      // Bob & shimmer untaken Starter Bond Seeds with HDR bloom rings
      for (let i = 0; i < starterEntries.length; i++) {
        const entry = starterEntries[i];
        if (entry.taken) continue;
        const phase = elapsed * 2.4 + i * 1.3;
        entry.orbWrapper.position.y = entry.baseY + Math.sin(phase) * 0.065;
        entry.orbWrapper.rotation.y = elapsed * 0.85 + i * 0.9;
        entry.ringMat.emissiveIntensity = 1.35 + Math.sin(phase * 1.5) * 0.45;
        const haloScale = 0.95 + Math.sin(phase) * 0.1;
        entry.haloMesh.scale.set(haloScale, haloScale, 1);
      }

      // Animate flickering HDR Stonecrest Hall blazing braziers & rising embers!
      for (let i = 0; i < brazierUnits.length; i++) {
        const u = brazierUnits[i];
        const flick1 =
          0.9 + Math.sin(elapsed * 13.5 + i * 2.7) * 0.14 + Math.cos(elapsed * 21.0 + i) * 0.07;
        const flick2 = 0.92 + Math.cos(elapsed * 16.2 + i * 3.1) * 0.16;
        u.outerFlame.scale.set(1.0 + (1 - flick1) * 0.25, flick1, 1.0 + (1 - flick1) * 0.25);
        u.outerFlame.rotation.y = elapsed * 2.4 + i;
        u.innerFlame.scale.set(1.0, flick2, 1.0);
        u.innerFlame.rotation.y = -elapsed * 3.2 + i;
        u.light.intensity = 3.2 + Math.sin(elapsed * 15 + i * 2.1) * 0.95;

        for (const em of u.embers) {
          const c = (elapsed * 0.65 + em.phase) % 1;
          em.mesh.position.set(
            em.originX + Math.sin(elapsed * 4.5 + em.phase * 12) * 0.34,
            em.originY + c * 2.1,
            em.originZ + Math.cos(elapsed * 3.8 + em.phase * 10) * 0.34
          );
          em.mesh.scale.setScalar(Math.max(0.01, (1 - c) * 1.1));
        }
      }

      // Healing Center 6-Orb Tray HDR glow animation sequence
      if (activeHealAnim) {
        activeHealAnim.elapsed += dt;
        const t = activeHealAnim.elapsed;
        const count = activeHealAnim.orbCount;

        const pulsePhase = Math.max(0, t - 0.65);
        const pulseBeat =
          t >= 0.65 && t <= 1.75 ? Math.max(0, Math.sin(pulsePhase * Math.PI * 7.2)) : 0;

        for (let i = 0; i < healingSlots.length; i++) {
          const slot = healingSlots[i];
          if (i < count) {
            const appearTime = i * 0.095;
            const visible = t >= appearTime && t < activeHealAnim.duration;
            slot.orbWrapper.visible = visible;
            if (visible) {
              const popProgress = Math.min(1, (t - appearTime) / 0.14);
              const popScale = 0.4 + popProgress * 0.6 + pulseBeat * 0.15;
              slot.orbWrapper.scale.setScalar(popScale);
              slot.orbWrapper.position.y = slot.baseY + pulseBeat * 0.055;
              slot.orbWrapper.rotation.y = elapsed * 2.5 + i;
              slot.ringMat.emissiveIntensity = 1.0 + pulseBeat * 2.4;
            }
          } else {
            slot.orbWrapper.visible = false;
            slot.ringMat.emissiveIntensity = 0.25;
          }
        }

        if (healTrayLight) {
          healTrayLight.intensity = 1.0 + pulseBeat * 2.8;
        }
        if (healEmblemMat) {
          healEmblemMat.emissiveIntensity = 0.75 + pulseBeat * 1.1;
        }
        if (healCrystalRingMat) {
          healCrystalRingMat.emissiveIntensity = 1.55 + pulseBeat * 1.5;
        }

        if (t >= activeHealAnim.duration) {
          for (const slot of healingSlots) {
            slot.orbWrapper.visible = false;
            slot.orbWrapper.scale.setScalar(1);
            slot.orbWrapper.position.y = slot.baseY;
            slot.ringMat.emissiveIntensity = 0.32;
          }
          if (healTrayLight) healTrayLight.intensity = 0.35;
          if (healEmblemMat) healEmblemMat.emissiveIntensity = 0.65;
          if (healCrystalRingMat) healCrystalRingMat.emissiveIntensity = 1.45;

          const done = activeHealAnim.resolve;
          activeHealAnim = null;
          done();
        }
      } else if (healCrystalRingMat) {
        healCrystalRingMat.emissiveIntensity = 1.38 + Math.sin(elapsed * 2.2) * 0.24;
      }
    },

    dispose(): void {
      if (activeHealAnim) {
        activeHealAnim.resolve();
        activeHealAnim = null;
      }
      for (const tex of ownedTextures) {
        tex.dispose();
      }
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh && !obj.userData.sharedAsset) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            for (const m of obj.material) m.dispose();
          } else {
            obj.material.dispose();
          }
        }
      });
    },
  };
}

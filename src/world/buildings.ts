import * as THREE from 'three';
import { WORLD_LAYOUT } from '../data/worldLayout';
import type { WorldTextureSet } from '../textures/proceduralTextures';
import type { BuildingDefinition } from '../types/game';
import type { ModelsAndVfxContract } from '../types/modules';
import { getGroundHeight } from './terrain';

export interface BuildingsHandle {
  group: THREE.Group;
  setStarterOrbTaken(speciesId: string | null): void;
  playHealingTrayAnimation(orbCount: number): Promise<void>;
  update(dt: number, elapsed: number): void;
  dispose(): void;
}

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
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

export function buildAllBuildings(
  textures: WorldTextureSet,
  models: ModelsAndVfxContract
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
  let labVane: THREE.Object3D | null = null;
  let labMonitorMat: THREE.MeshStandardMaterial | null = null;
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
  const stonePlinthMat = new THREE.MeshStandardMaterial({
    map: trackTex(textures.gymStone, 3.0, 0.5),
    bumpMap: trackTex(textures.stoneBump, 3.0, 0.5),
    bumpScale: 0.06,
    color: 0xb6afa0,
    roughness: 0.88,
  });
  // Warm softly glowing clearcoat window glass (gently kisses selective HDR bloom!)
  const warmWindowGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffe4a8,
    emissive: 0xffc666,
    emissiveIntensity: 1.28,
    roughness: 0.12,
    metalness: 0.08,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  });
  // Translucent reflective architectural glass for Lab & Healing Center
  const clearBayGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x9be2ff,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.42,
  });
  const doorMat = new THREE.MeshStandardMaterial({
    color: 0x844e29,
    bumpMap: textures.woodBump,
    bumpScale: 0.045,
    roughness: 0.72,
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
  // HDR porch lantern glow (soft warm bloom!)
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d4,
    emissive: 0xffc048,
    emissiveIntensity: 1.85,
    roughness: 0.25,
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
  const createWindow = (
    width: number,
    height: number,
    withFlowerBox: boolean,
    shutterColor?: number
  ): THREE.Group => {
    const g = new THREE.Group();
    const outerFrame = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.22, height + 0.22, 0.18),
      creamTrimMat
    );
    g.add(outerFrame);

    // Top lintel & projecting bottom sill
    const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.34, 0.1, 0.28), creamTrimMat);
    sill.position.set(0, -(height * 0.5 + 0.09), 0.07);
    g.add(sill);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.14), warmWindowGlassMat);
    glass.position.z = 0.035;
    g.add(glass);

    // Crisp recessed mullions
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.075, height + 0.02, 0.18), creamTrimMat);
    vBar.position.z = 0.04;
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.02, 0.075, 0.18), creamTrimMat);
    hBar.position.z = 0.04;
    g.add(vBar, hBar);

    if (shutterColor !== undefined) {
      const shutterMat = new THREE.MeshStandardMaterial({
        color: shutterColor,
        bumpMap: textures.woodBump,
        bumpScale: 0.03,
        roughness: 0.68,
      });
      const sw = width * 0.36;
      const leftShutter = new THREE.Mesh(new THREE.BoxGeometry(sw, height + 0.08, 0.1), shutterMat);
      leftShutter.position.set(-(width * 0.5 + sw * 0.5 + 0.1), 0, 0.05);
      const rightShutter = leftShutter.clone();
      rightShutter.position.x = -leftShutter.position.x;
      g.add(leftShutter, rightShutter);
    }

    if (withFlowerBox) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 0.28, 0.34), woodTrimMat);
      box.position.set(0, -(height * 0.5 + 0.22), 0.18);
      g.add(box);

      const leafMat = new THREE.MeshStandardMaterial({ color: 0x3e9642, roughness: 0.8 });
      const foliage = new THREE.Mesh(new THREE.BoxGeometry(width + 0.18, 0.2, 0.26), leafMat);
      foliage.position.set(0, -(height * 0.5 + 0.06), 0.18);
      g.add(foliage);

      const flowerColors = [0xf26382, 0xf2c94c, 0xf6f3e8, 0xf2845c, 0x86d6f5];
      for (let i = 0; i < 5; i++) {
        const fx = -width * 0.38 + (i / 4) * (width * 0.76);
        const fMesh = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.1, 0),
          new THREE.MeshStandardMaterial({
            color: flowerColors[i % flowerColors.length],
            roughness: 0.55,
          })
        );
        fMesh.position.set(fx, -(height * 0.5 - 0.08), 0.2);
        g.add(fMesh);
      }
    }
    return g;
  };

  /** Builds a storybook Willowbrook cottage (Hero's House or Rival's House) with chimney smoke! */
  const buildCottage = (b: BuildingDefinition, isHeroHome: boolean): THREE.Group => {
    const g = new THREE.Group();
    const baseY = getGroundHeight(b.x, b.z);
    g.position.set(b.x, baseY, b.z);

    const wallW = b.w - 0.4;
    const wallD = b.d - 0.4;
    const wallH = 3.25;

    // Raised chiseled stone foundation plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(wallW + 0.42, 0.52, wallD + 0.42),
      stonePlinthMat
    );
    plinth.position.y = 0.26;
    g.add(plinth);

    // Cream hand-plastered stucco body with bump relief
    const stuccoMat = new THREE.MeshStandardMaterial({
      map: trackTex(textures.stuccoWall, 2.2, 1.2),
      bumpMap: trackTex(textures.stuccoBump, 2.2, 1.2),
      bumpScale: 0.04,
      roughness: 0.84,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(wallW, wallH, wallD), stuccoMat);
    body.position.y = 0.52 + wallH * 0.5;
    g.add(body);

    // Heavy timber corner beams & half-timber horizontal belt
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, wallH + 0.14, 0.28), woodTrimMat);
        post.position.set(sx * (wallW * 0.5), 0.52 + wallH * 0.5, sz * (wallD * 0.5));
        g.add(post);
      }
    }
    const eaveBelt = new THREE.Mesh(
      new THREE.BoxGeometry(wallW + 0.16, 0.18, wallD + 0.16),
      woodTrimMat
    );
    eaveBelt.position.y = 0.52 + wallH - 0.08;
    g.add(eaveBelt);

    // Steep overhanging scalloped shingled roof with bump relief
    const roofTex = isHeroHome
      ? trackTex(textures.roofTerracotta, 3.2, 2.0)
      : trackTex(textures.roofBlue, 3.2, 2.0);
    const roofBump = trackTex(textures.roofBump, 3.2, 2.0);
    const roofMat = new THREE.MeshStandardMaterial({
      map: roofTex,
      bumpMap: roofBump,
      bumpScale: 0.085,
      roughness: 0.64,
    });
    const roofRise = 2.25;
    const roofOverhangX = 0.72;
    const roofOverhangZ = 0.72;
    const halfSpanZ = wallD * 0.5 + roofOverhangZ;
    const slopeLen = Math.hypot(halfSpanZ, roofRise);
    const slopeAngle = Math.atan2(roofRise, halfSpanZ);
    const roofBaseY = 0.52 + wallH;

    const frontSlope = new THREE.Mesh(
      new THREE.BoxGeometry(wallW + roofOverhangX * 2, 0.24, slopeLen),
      roofMat
    );
    frontSlope.position.set(0, roofBaseY + roofRise * 0.5 - 0.1, halfSpanZ * 0.5);
    frontSlope.rotation.x = slopeAngle;
    g.add(frontSlope);

    const backSlope = new THREE.Mesh(
      new THREE.BoxGeometry(wallW + roofOverhangX * 2, 0.24, slopeLen),
      roofMat
    );
    backSlope.position.set(0, roofBaseY + roofRise * 0.5 - 0.1, -halfSpanZ * 0.5);
    backSlope.rotation.x = -slopeAngle;
    g.add(backSlope);

    // Sculpted white bargeboard gable fascia trim & ridge beam cap
    const ridgeCap = new THREE.Mesh(
      new THREE.BoxGeometry(wallW + roofOverhangX * 2 + 0.22, 0.3, 0.36),
      creamTrimMat
    );
    ridgeCap.position.set(0, roofBaseY + roofRise - 0.02, 0);
    g.add(ridgeCap);

    // Exposed decorative timber rafter tails under front eaves
    for (let rx = -wallW * 0.44; rx <= wallW * 0.45; rx += 1.05) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.62), woodTrimMat);
      rafter.position.set(rx, roofBaseY - 0.04, wallD * 0.5 + 0.32);
      g.add(rafter);
    }

    // Triangular stucco gable ends + vertical half-timber gable strut
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-wallD * 0.5, 0);
    gableShape.lineTo(wallD * 0.5, 0);
    gableShape.lineTo(0, roofRise - 0.06);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
      depth: wallW - 0.04,
      bevelEnabled: false,
    });
    gableGeo.rotateY(Math.PI / 2);
    gableGeo.translate(-(wallW - 0.04) * 0.5, roofBaseY, 0);
    g.add(new THREE.Mesh(gableGeo, stuccoMat));

    for (const sx of [-1, 1]) {
      const kingPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, roofRise - 0.2, 0.18), woodTrimMat);
      kingPost.position.set(sx * (wallW * 0.5 + 0.02), roofBaseY + (roofRise - 0.2) * 0.5, 0);
      g.add(kingPost);
    }

    // Stone-capped brick chimney + gentle rising translucent chimney smoke puffs!
    const chimneyMat = new THREE.MeshStandardMaterial({
      map: trackTex(textures.gymBrick, 1.0, 1.4),
      bumpMap: trackTex(textures.brickBump, 1.0, 1.4),
      bumpScale: 0.06,
      color: 0xc26e58,
      roughness: 0.86,
    });
    const chimX = isHeroHome ? 2.15 : -2.15;
    const chimZ = -1.0;
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.35, 0.96), chimneyMat);
    chimney.position.set(chimX, roofBaseY + 1.5, chimZ);
    g.add(chimney);
    const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 1.18), stonePlinthMat);
    chimneyCap.position.set(chimX, roofBaseY + 2.72, chimZ);
    g.add(chimneyCap);

    // 5 rising chimney smoke puffs per cottage
    for (let i = 0; i < 5; i++) {
      const puffMat = smokeBaseMat.clone();
      const puff = new THREE.Mesh(smokeGeo, puffMat);
      puff.userData.noShadow = true;
      const ox = chimX;
      const oy = roofBaseY + 2.95;
      const oz = chimZ;
      puff.position.set(ox, oy, oz);
      g.add(puff);
      smokePuffs.push({
        mesh: puff,
        originX: ox,
        originY: oy,
        originZ: oz,
        phase: i / 5 + (isHeroHome ? 0 : 0.37),
        speed: 0.22,
      });
    }

    // Front door facing South (+Z) with timber porch overhang & glowing lantern
    const frontZ = wallD * 0.5;
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.62, 2.3, 0.22), creamTrimMat);
    doorFrame.position.set(0, 1.58, frontZ + 0.02);
    g.add(doorFrame);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.34, 2.12, 0.24), doorMat);
    door.position.set(0, 1.52, frontZ + 0.04);
    g.add(door);
    // Tiny cute arched transom window pane in the door
    const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.26), warmWindowGlassMat);
    doorGlass.position.set(0, 2.02, frontZ + 0.05);
    g.add(doorGlass);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), brassMat);
    knob.position.set(0.46, 1.44, frontZ + 0.19);
    g.add(knob);

    // Chiseled stone steps & vibrant woven welcome mat
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.3, 0.96), stonePlinthMat);
    step.position.set(0, 0.15, frontZ + 0.48);
    g.add(step);
    const matColor = isHeroHome ? 0xc03c32 : 0x327e96;
    const welcomeMat = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.045, 0.58),
      new THREE.MeshStandardMaterial({ color: matColor, roughness: 0.9 })
    );
    welcomeMat.position.set(0, 0.32, frontZ + 0.5);
    g.add(welcomeMat);

    // Angled porch awning with side timber brackets
    const awning = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.14, 1.15), roofMat);
    awning.position.set(0, 2.88, frontZ + 0.52);
    awning.rotation.x = 0.24;
    g.add(awning);
    for (const bx of [-0.95, 0.95]) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.12), woodTrimMat);
      bracket.position.set(bx, 2.6, frontZ + 0.26);
      bracket.rotation.x = 0.65;
      g.add(bracket);
    }

    // Glowing HDR porch lantern
    const lanternHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.08, 6), brassMat);
    lanternHousing.position.set(1.06, 2.42, frontZ + 0.2);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.28, 6), lanternGlowMat);
    lantern.position.set(1.06, 2.24, frontZ + 0.2);
    lantern.userData.noShadow = true;
    g.add(lanternHousing, lantern);

    // Front & side warm glowing windows with shutters & lush flower boxes
    const shutterCol = isHeroHome ? 0xa93e2e : 0x26657a;
    const leftWin = createWindow(1.26, 1.18, true, shutterCol);
    leftWin.position.set(-2.28, 2.12, frontZ + 0.04);
    const rightWin = createWindow(1.26, 1.18, true, shutterCol);
    rightWin.position.set(2.28, 2.12, frontZ + 0.04);
    g.add(leftWin, rightWin);

    const eastWin = createWindow(1.3, 1.15, true, shutterCol);
    eastWin.position.set(wallW * 0.5 + 0.04, 2.12, 0);
    eastWin.rotation.y = Math.PI / 2;
    const westWin = createWindow(1.3, 1.15, true, shutterCol);
    westWin.position.set(-(wallW * 0.5 + 0.04), 2.12, 0);
    westWin.rotation.y = -Math.PI / 2;
    g.add(eastWin, westWin);

    enableShadows(g, true, true);
    return g;
  };

  /** Builds Dr. Maren's Lab with glass skylight, visible glowing research console inside, sunlit veranda & 3 Starter Orbs. */
  const buildProfLab = (b: BuildingDefinition): THREE.Group => {
    const g = new THREE.Group();
    const baseY = getGroundHeight(b.x, b.z);
    g.position.set(b.x, baseY, b.z);

    const wallW = 10.2;
    const wallD = 5.1;
    const wallH = 3.65;

    // Raised stone foundation
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(wallW + 0.36, 0.5, wallD + 0.36),
      stonePlinthMat
    );
    plinth.position.y = 0.25;
    g.add(plinth);

    const labWallMat = new THREE.MeshStandardMaterial({
      map: trackTex(textures.labWall, 3.0, 1.4),
      bumpMap: trackTex(textures.woodBump, 3.0, 1.4),
      bumpScale: 0.02,
      roughness: 0.72,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(wallW, wallH, wallD), labWallMat);
    body.position.y = 0.5 + wallH * 0.5;
    g.add(body);

    // Slate-blue architectural corner pilasters
    const slateTrimMat = new THREE.MeshStandardMaterial({ color: 0x4b6884, roughness: 0.65 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.32, wallH + 0.1, 0.32), slateTrimMat);
        pilaster.position.set(sx * (wallW * 0.5), 0.5 + wallH * 0.5, sz * (wallD * 0.5));
        g.add(pilaster);
      }
    }

    // Slate-blue pitched roof with bump map & eaves
    const slateRoofMat = new THREE.MeshStandardMaterial({
      map: trackTex(textures.roofSlateLab, 4.0, 2.0),
      bumpMap: trackTex(textures.roofBump, 4.0, 2.0),
      bumpScale: 0.075,
      roughness: 0.58,
    });
    const roofRise = 2.15;
    const halfSpanZ = wallD * 0.5 + 0.72;
    const slopeLen = Math.hypot(halfSpanZ, roofRise);
    const slopeAngle = Math.atan2(roofRise, halfSpanZ);
    const roofBaseY = 0.5 + wallH;

    const frontSlope = new THREE.Mesh(new THREE.BoxGeometry(wallW + 1.35, 0.24, slopeLen), slateRoofMat);
    frontSlope.position.set(0, roofBaseY + roofRise * 0.5 - 0.1, halfSpanZ * 0.5);
    frontSlope.rotation.x = slopeAngle;
    g.add(frontSlope);

    const backSlope = new THREE.Mesh(new THREE.BoxGeometry(wallW + 1.35, 0.24, slopeLen), slateRoofMat);
    backSlope.position.set(0, roofBaseY + roofRise * 0.5 - 0.1, -halfSpanZ * 0.5);
    backSlope.rotation.x = -slopeAngle;
    g.add(backSlope);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(wallW + 1.45, 0.28, 0.36), creamTrimMat);
    ridge.position.set(0, roofBaseY + roofRise - 0.03, 0);
    g.add(ridge);

    // Gable end walls
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-wallD * 0.5, 0);
    gableShape.lineTo(wallD * 0.5, 0);
    gableShape.lineTo(0, roofRise - 0.08);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: wallW - 0.04, bevelEnabled: false });
    gableGeo.rotateY(Math.PI / 2);
    gableGeo.translate(-(wallW - 0.04) * 0.5, roofBaseY, 0);
    g.add(new THREE.Mesh(gableGeo, labWallMat));

    // Prominent Clearcoat Glass Rooftop Skylight Cupola + Spinning Weather Vane
    const skylightBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.62, 1.75), creamTrimMat);
    skylightBase.position.set(-1.8, roofBaseY + 1.82, 0.1);
    g.add(skylightBase);
    const skylightGlass = new THREE.Mesh(
      new THREE.BoxGeometry(2.85, 0.26, 1.48),
      warmWindowGlassMat
    );
    skylightGlass.position.set(-1.8, roofBaseY + 2.22, 0.1);
    g.add(skylightGlass);
    // Skylight mullion crossbars
    const skyBarX = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.08, 0.08), creamTrimMat);
    skyBarX.position.set(-1.8, roofBaseY + 2.36, 0.1);
    const skyBarZ = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.54), creamTrimMat);
    skyBarZ.position.set(-1.8, roofBaseY + 2.36, 0.1);
    g.add(skyBarX, skyBarZ);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.9, 8), brassMat);
    mast.position.set(2.95, roofBaseY + 2.25, -0.2);
    g.add(mast);
    const vaneGroup = new THREE.Group();
    vaneGroup.position.set(2.95, roofBaseY + 3.12, -0.2);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.055, 0.055), chromeMat);
      arm.rotation.y = a;
      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), brassMat);
      cup.position.set(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5);
      vaneGroup.add(arm, cup);
    }
    labVane = vaneGroup;
    g.add(vaneGroup);

    // Double lab doors with glass transoms
    const frontZ = wallD * 0.5;
    const doorTrim = new THREE.Mesh(new THREE.BoxGeometry(2.38, 2.42, 0.2), creamTrimMat);
    doorTrim.position.set(0, 1.62, frontZ + 0.02);
    g.add(doorTrim);
    const doubleDoor = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.24, 0.22), doorMat);
    doubleDoor.position.set(0, 1.54, frontZ + 0.04);
    g.add(doubleDoor);
    const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 0.24), creamTrimMat);
    doorSeam.position.set(0, 1.54, frontZ + 0.05);
    g.add(doorSeam);

    // --- Visible Research Console & Lab Specimen Alcoves Behind Clearcoat Observation Bays! ---
    labMonitorMat = new THREE.MeshStandardMaterial({
      color: 0x8ef2ff,
      emissive: 0x3ec8ff,
      emissiveIntensity: 1.55,
      roughness: 0.2,
    });
    const interiorBackMat = new THREE.MeshStandardMaterial({
      color: 0xdce7f2,
      emissive: 0x9ec6e8,
      emissiveIntensity: 0.35,
      roughness: 0.75,
    });
    const consoleDeskMat = new THREE.MeshStandardMaterial({ color: 0x5c6e80, roughness: 0.5 });

    for (const side of [-1, 1]) {
      const bx = side * 3.15;
      const bayGroup = new THREE.Group();
      bayGroup.position.set(bx, 2.22, frontZ);

      // Exterior window bay surround
      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.16, 0.28), creamTrimMat);
      frameTop.position.set(0, 0.78, 0.08);
      const frameBot = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.16, 0.32), creamTrimMat);
      frameBot.position.set(0, -0.78, 0.1);
      const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.66, 0.28), creamTrimMat);
      frameL.position.set(-1.24, 0, 0.08);
      const frameR = frameL.clone();
      frameR.position.x = 1.24;
      bayGroup.add(frameTop, frameBot, frameL, frameR);

      // Softly illuminated interior backdrop recessed slightly behind glass
      const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 1.44), interiorBackMat);
      backdrop.position.set(0, 0, -0.02);
      bayGroup.add(backdrop);

      if (side === -1) {
        // Left Bay: Research Computer Console with glowing dual monitors & colorful status LEDs!
        const desk = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 0.28), consoleDeskMat);
        desk.position.set(0, -0.52, 0.04);
        bayGroup.add(desk);

        const mainScreen = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.62, 0.06), labMonitorMat);
        mainScreen.position.set(-0.38, 0.08, 0.05);
        mainScreen.userData.noShadow = true;
        const sideScreen = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.06), labMonitorMat);
        sideScreen.position.set(0.54, 0.02, 0.05);
        sideScreen.userData.noShadow = true;
        bayGroup.add(mainScreen, sideScreen);

        const ledColors = [0x4cff88, 0xffd166, 0xff5a7a];
        for (let l = 0; l < 3; l++) {
          const led = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.07, 0.06),
            new THREE.MeshStandardMaterial({
              color: ledColors[l],
              emissive: ledColors[l],
              emissiveIntensity: 1.8,
            })
          );
          led.position.set(-0.7 + l * 0.28, -0.34, 0.14);
          led.userData.noShadow = true;
          bayGroup.add(led);
        }
      } else {
        // Right Bay: Lab Bookshelf & Glowing Creature Specimen Flasks!
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.24), woodTrimMat);
        shelf.position.set(0, -0.14, 0.04);
        const shelfLow = shelf.clone();
        shelfLow.position.y = -0.56;
        bayGroup.add(shelf, shelfLow);

        const flaskColors = [0x50e884, 0xff8244, 0x4cc4ff, 0xffe066];
        for (let f = 0; f < 4; f++) {
          const flask = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.13, 0.34, 8),
            new THREE.MeshStandardMaterial({
              color: flaskColors[f],
              emissive: flaskColors[f],
              emissiveIntensity: 1.45,
              roughness: 0.2,
            })
          );
          flask.position.set(-0.72 + f * 0.48, 0.08, 0.06);
          flask.userData.noShadow = true;
          bayGroup.add(flask);
        }
      }

      // Clearcoat reflective bay window glass pane + slim center divider
      const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 1.46), clearBayGlassMat);
      glassPane.position.set(0, 0, 0.18);
      glassPane.userData.noShadow = true;
      const divider = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.46, 0.08), creamTrimMat);
      divider.position.set(0, 0, 0.19);
      bayGroup.add(glassPane, divider);

      g.add(bayGroup);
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
    g.add(deck);

    const stepFront = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.09, 0.48), deckMat);
    stepFront.position.set(0, 0.045, deckCenterLocalZ + deckD * 0.5 + 0.22);
    g.add(stepFront);

    // Veranda pergola pillars & side rails
    const pillarZ = deckCenterLocalZ + deckD * 0.5 - 0.25;
    for (const px of [-deckW * 0.5 + 0.28, deckW * 0.5 - 0.28]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.55, 0.26), creamTrimMat);
      pillar.position.set(px, 1.85, pillarZ);
      g.add(pillar);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, deckD - 0.5), creamTrimMat);
      rail.position.set(px, 0.98, deckCenterLocalZ);
      g.add(rail);
    }
    const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.24, 0.26), creamTrimMat);
    frontBeam.position.set(0, 3.62, pillarZ);
    g.add(frontBeam);
    for (const sx of [-4.6, -3.5, 3.5, 4.6]) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, deckD + 0.2), creamTrimMat);
      rafter.position.set(sx, 3.74, deckCenterLocalZ);
      g.add(rafter);
    }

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
    g.add(tableGroup);

    // --- 3 Glowing HDR Starter Pedestals & 3D Bond Seeds ---
    const starterGlowColors: Record<string, number> = {
      sproutling: 0x42e877,
      emberkit: 0xff7830,
      aquashell: 0x3bb8ff,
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

    const wallW = b.w - 0.35;
    const wallD = b.d - 0.35;
    const wallH = 3.4;

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(wallW + 0.36, 0.45, wallD + 0.36),
      stonePlinthMat
    );
    plinth.position.y = 0.225;
    g.add(plinth);

    const wallMat = new THREE.MeshStandardMaterial({
      map: trackTex(textures.stuccoWall, 2.6, 1.2),
      bumpMap: trackTex(textures.stuccoBump, 2.6, 1.2),
      bumpScale: 0.035,
      color: 0xf7eee8,
      roughness: 0.72,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(wallW, wallH, wallD), wallMat);
    body.position.y = 0.45 + wallH * 0.5;
    g.add(body);

    const roseTrimMat = new THREE.MeshStandardMaterial({ color: 0x3f9e6e, roughness: 0.5 });
    const upperBand = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.14, 0.3, wallD + 0.14), roseTrimMat);
    upperBand.position.y = 0.45 + wallH - 0.25;
    g.add(upperBand);

    // Vaulted red scalloped shingled dome roof with bump map
    const redRoofMat = new THREE.MeshStandardMaterial({
      map: trackTex(textures.roofRed, 3.6, 2.2),
      bumpMap: trackTex(textures.roofBump, 3.6, 2.2),
      bumpScale: 0.085,
      roughness: 0.54,
    });
    const roofBaseY = 0.45 + wallH;
    const roofSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(wallW * 0.44, wallW * 0.63, 0.94, 4),
      redRoofMat
    );
    roofSkirt.rotation.y = Math.PI / 4;
    roofSkirt.scale.set(1.06, 1, wallD / wallW);
    roofSkirt.position.y = roofBaseY + 0.44;
    g.add(roofSkirt);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(wallW * 0.43, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      redRoofMat
    );
    dome.scale.set(1.05, 0.58, (wallD / wallW) * 1.05);
    dome.position.y = roofBaseY + 0.78;
    g.add(dome);

    // Glowing Crystal Healing Emblem Medallion on roof brow!
    healCrystalRingMat = new THREE.MeshPhysicalMaterial({
      color: 0xff8ea6,
      emissive: 0xff5a7a,
      emissiveIntensity: 1.45,
      roughness: 0.12,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const crystalHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.02, 0.11, 10, 28),
      healCrystalRingMat
    );
    crystalHalo.position.set(0, roofBaseY + 0.96, wallD * 0.5 + 0.24);
    crystalHalo.userData.noShadow = true;
    g.add(crystalHalo);

    healEmblemMat = new THREE.MeshStandardMaterial({
      map: textures.healEmblem,
      emissive: 0xff6b80,
      emissiveMap: textures.healEmblem,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    });
    const emblemMount = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.2, 24), chromeMat);
    emblemMount.rotation.x = Math.PI / 2;
    emblemMount.position.set(0, roofBaseY + 0.96, wallD * 0.5 + 0.16);
    g.add(emblemMount);

    const emblemFace = new THREE.Mesh(new THREE.CircleGeometry(0.88, 24), healEmblemMat);
    emblemFace.position.set(0, roofBaseY + 0.96, wallD * 0.5 + 0.28);
    g.add(emblemFace);

    // Automatic Sliding-Style Glass Entry Doors behind Caretaker Lin's open reception counter!
    const frontZ = wallD * 0.5;
    const entryFrame = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.55, 0.22), chromeMat);
    entryFrame.position.set(0, 1.72, frontZ + 0.02);
    g.add(entryFrame);

    // Warm sunlit healing lobby interior backdrop
    const lobbyBack = new THREE.Mesh(
      new THREE.PlaneGeometry(2.58, 2.34),
      new THREE.MeshStandardMaterial({
        color: 0xffe9dc,
        emissive: 0xffcb9c,
        emissiveIntensity: 0.95,
        roughness: 0.6,
      })
    );
    lobbyBack.position.set(0, 1.7, frontZ + 0.06);
    g.add(lobbyBack);

    // Twin clearcoat automatic sliding glass panels + rose safety stripe
    for (const sx of [-0.64, 0.64]) {
      const doorPane = new THREE.Mesh(new THREE.BoxGeometry(1.22, 2.32, 0.06), clearBayGlassMat);
      doorPane.position.set(sx, 1.7, frontZ + 0.14);
      doorPane.userData.noShadow = true;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.14, 0.08), roseTrimMat);
      stripe.position.set(sx, 1.56, frontZ + 0.15);
      g.add(doorPane, stripe);
    }
    // Overhead automatic door sensor bar
    const sensorBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.1, 0.16),
      new THREE.MeshStandardMaterial({
        color: 0x2a3340,
        emissive: 0x45ff9a,
        emissiveIntensity: 1.4,
      })
    );
    sensorBar.position.set(0, 2.94, frontZ + 0.18);
    g.add(sensorBar);

    const leftWin = createWindow(1.5, 1.35, true);
    leftWin.position.set(-2.9, 2.08, frontZ + 0.04);
    const rightWin = createWindow(1.5, 1.35, true);
    rightWin.position.set(2.9, 2.08, frontZ + 0.04);
    g.add(leftWin, rightWin);

    // Curved red & white reception portico canopy
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xe24250, roughness: 0.5 });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.16, 1.96), canopyMat);
    canopy.position.set(0, 3.12, frontZ + 0.94);
    canopy.rotation.x = 0.14;
    g.add(canopy);
    for (const px of [-2.1, 2.1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.02, 12), chromeMat);
      col.position.set(px, 1.52, frontZ + 1.68);
      g.add(col);
    }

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
    g.add(counterBase);
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.84, 0.1, 0.78), counterTopMat);
    counterTop.position.set(0, 0.96, counterLocalZ);
    g.add(counterTop);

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

    const wallW = b.w - 0.35;
    const wallD = b.d - 0.35;
    const wallH = 3.35;

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(wallW + 0.36, 0.44, wallD + 0.36),
      stonePlinthMat
    );
    plinth.position.y = 0.22;
    g.add(plinth);

    const wallMat = new THREE.MeshStandardMaterial({
      map: trackTex(textures.labWall, 2.8, 1.2),
      color: 0xeef4fc,
      roughness: 0.7,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(wallW, wallH, wallD), wallMat);
    body.position.y = 0.44 + wallH * 0.5;
    g.add(body);

    const martBlueMat = new THREE.MeshStandardMaterial({ color: 0x266cc9, roughness: 0.5 });
    const accentStripe = new THREE.Mesh(
      new THREE.BoxGeometry(wallW + 0.14, 0.34, wallD + 0.14),
      martBlueMat
    );
    accentStripe.position.y = 0.44 + wallH - 0.24;
    g.add(accentStripe);

    const blueRoofMat = new THREE.MeshStandardMaterial({
      map: trackTex(textures.roofBlue, 3.6, 2.2),
      bumpMap: trackTex(textures.roofBump, 3.6, 2.2),
      bumpScale: 0.085,
      roughness: 0.56,
    });
    const roofBaseY = 0.44 + wallH;
    const roofPyramid = new THREE.Mesh(
      new THREE.CylinderGeometry(wallW * 0.32, wallW * 0.65, 1.9, 4),
      blueRoofMat
    );
    roofPyramid.rotation.y = Math.PI / 4;
    roofPyramid.scale.set(1.06, 1, wallD / wallW);
    roofPyramid.position.y = roofBaseY + 0.94;
    g.add(roofPyramid);

    // Illuminated "MART" rooftop billboard with sleek chrome mount
    const signFrame = new THREE.Mesh(new THREE.BoxGeometry(3.48, 1.6, 0.26), chromeMat);
    signFrame.position.set(0, roofBaseY + 1.22, wallD * 0.5 - 0.14);
    g.add(signFrame);

    const signFace = new THREE.Mesh(
      new THREE.PlaneGeometry(3.24, 1.4),
      new THREE.MeshStandardMaterial({
        map: textures.martSign,
        emissive: 0x4ea3ff,
        emissiveMap: textures.martSign,
        emissiveIntensity: 0.58,
        roughness: 0.3,
      })
    );
    signFace.position.set(0, roofBaseY + 1.22, wallD * 0.5 + 0.01);
    g.add(signFace);

    // Striped blue & white scalloped shop awning
    const frontZ = wallD * 0.5;
    const stripeCount = 7;
    const awningW = 5.05;
    const stripeW = awningW / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      const mat = i % 2 === 0 ? martBlueMat : creamTrimMat;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(stripeW, 0.14, 1.9), mat);
      seg.position.set(-awningW * 0.5 + stripeW * (i + 0.5), 3.0, frontZ + 0.9);
      seg.rotation.x = 0.22;
      g.add(seg);

      // Cute scalloped front valance drop tab
      const valance = new THREE.Mesh(new THREE.CylinderGeometry(stripeW * 0.48, stripeW * 0.48, 0.1, 10), mat);
      valance.rotation.x = Math.PI / 2;
      valance.position.set(-awningW * 0.5 + stripeW * (i + 0.5), 2.74, frontZ + 1.82);
      g.add(valance);
    }

    const leftWin = createWindow(1.58, 1.4, false);
    leftWin.position.set(-2.95, 2.02, frontZ + 0.04);
    const rightWin = createWindow(1.58, 1.4, false);
    rightWin.position.set(2.95, 2.02, frontZ + 0.04);
    g.add(leftWin, rightWin);

    // Open front shop counter
    const counterLocalZ = 3.92;
    const counterBase = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.92, 0.62), creamTrimMat);
    counterBase.position.set(0, 0.46, counterLocalZ);
    g.add(counterBase);
    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.84, 0.1, 0.78),
      new THREE.MeshPhysicalMaterial({ color: 0x2970cf, roughness: 0.36, clearcoat: 0.55 })
    );
    counterTop.position.set(0, 0.96, counterLocalZ);
    g.add(counterTop);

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

    // Side wooden market display crates beside the shopfront!
    for (const cx of [-2.45, 2.45]) {
      const floorCrate = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.64), crateMat);
      floorCrate.position.set(cx, 0.28, frontZ + 0.45);
      g.add(floorCrate);

      const miniOrb = normalizeModelToDiameter(
        models.createCaptureOrbModel(cx < 0 ? 'capture-orb' : 'super-orb'),
        0.22
      );
      miniOrb.position.set(cx - 0.14, 0.67, frontZ + 0.45);
      const miniOrb2 = normalizeModelToDiameter(models.createCaptureOrbModel('capture-orb'), 0.22);
      miniOrb2.position.set(cx + 0.14, 0.67, frontZ + 0.45);
      g.add(miniOrb, miniOrb2);
    }

    enableShadows(g, true, true);
    return g;
  };

  /** Builds the grand stone Stonecrest Trial Hall with carved pillars & HDR blazing braziers! */
  const buildGymSanctuary = (b: BuildingDefinition): THREE.Group => {
    const g = new THREE.Group();
    const baseY = getGroundHeight(b.x, b.z);
    g.position.set(b.x, baseY, b.z);

    const brickMat = new THREE.MeshStandardMaterial({
      map: trackTex(textures.gymBrick, 4.5, 1.6),
      bumpMap: trackTex(textures.brickBump, 4.5, 1.6),
      bumpScale: 0.09,
      roughness: 0.88,
    });
    const trimStoneMat = new THREE.MeshStandardMaterial({
      map: trackTex(textures.gymStone, 3.0, 1.0),
      bumpMap: trackTex(textures.stoneBump, 3.0, 1.0),
      bumpScale: 0.07,
      color: 0xc4b7a0,
      roughness: 0.82,
    });
    const darkArchMat = new THREE.MeshStandardMaterial({ color: 0x26201a, roughness: 0.95 });

    // Stepped monumental sanctuary base
    const base = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.9, 0.64, b.d + 0.9), trimStoneMat);
    base.position.y = 0.32;
    g.add(base);

    const wallH = 5.5;
    const body = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.6, wallH, b.d - 0.4), brickMat);
    body.position.y = 0.64 + wallH * 0.5;
    g.add(body);

    // Shadowed recessed sanctuary archway with carved stone keystone frame
    const archBack = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.7, 0.45), darkArchMat);
    archBack.position.set(0, 2.45, b.d * 0.5 - 0.25);
    g.add(archBack);
    const archLintel = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.52, 0.62), trimStoneMat);
    archLintel.position.set(0, 4.42, b.d * 0.5 - 0.16);
    g.add(archLintel);

    // Six grand fluted stone colonnade pillars with bases & stepped capitals
    for (const px of [-7.6, -5.0, -2.5, 2.5, 5.0, 7.6]) {
      const colBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.38, 1.18), trimStoneMat);
      colBase.position.set(px, 0.82, b.d * 0.5 - 0.12);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.52, wallH - 0.2, 12), trimStoneMat);
      col.position.set(px, 0.64 + wallH * 0.5, b.d * 0.5 - 0.12);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.42, 1.22), trimStoneMat);
      cap.position.set(px, 0.64 + wallH - 0.1, b.d * 0.5 - 0.12);
      g.add(colBase, col, cap);
    }

    // Heavy stone entablature & triangular carved temple pediment
    const entablature = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.0, 0.74, b.d + 0.9), trimStoneMat);
    entablature.position.y = 0.64 + wallH + 0.37;
    g.add(entablature);

    const pedShape = new THREE.Shape();
    pedShape.moveTo(-(b.w * 0.5 + 0.55), 0);
    pedShape.lineTo(b.w * 0.5 + 0.55, 0);
    pedShape.lineTo(0, 2.75);
    pedShape.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: b.d + 0.45, bevelEnabled: false });
    pedGeo.translate(0, 0.64 + wallH + 0.72, -(b.d + 0.45) * 0.5);
    g.add(new THREE.Mesh(pedGeo, brickMat));

    // Gleaming Clearcoat & HDR Golden Boulder Emblem Crest
    const crestBack = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 0.24, 8), brassMat);
    crestBack.rotation.x = Math.PI / 2;
    crestBack.position.set(0, 0.64 + wallH + 1.6, b.d * 0.5 + 0.18);
    g.add(crestBack);

    const crestFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.98, 24),
      new THREE.MeshPhysicalMaterial({
        map: textures.gymEmblem,
        emissive: 0xe6ae3a,
        emissiveMap: textures.gymEmblem,
        emissiveIntensity: 0.72,
        roughness: 0.28,
        clearcoat: 0.85,
      })
    );
    crestFace.position.set(0, 0.64 + wallH + 1.6, b.d * 0.5 + 0.32);
    g.add(crestFace);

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
      ped.position.set(bx, 0.88, bz);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.36, 0.55, 8), trimStoneMat);
      bowl.position.set(bx, 1.54, bz);
      g.add(ped, bowl);

      const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.05, 8), outerFlameMat);
      outerFlame.position.set(bx, 2.25, bz);
      outerFlame.userData.noShadow = true;
      const innerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 7), innerFlameMat);
      innerFlame.position.set(bx, 2.14, bz);
      innerFlame.userData.noShadow = true;
      g.add(outerFlame, innerFlame);

      const fireLight = new THREE.PointLight(0xff9b3a, 3.6, 11.5);
      fireLight.position.set(bx, 2.75, bz + 0.25);
      g.add(fireLight);

      const embers: BrazierFireUnit['embers'] = [];
      for (let e = 0; e < 5; e++) {
        const em = new THREE.Mesh(emberGeo, emberMat);
        em.userData.noShadow = true;
        em.position.set(bx, 2.2, bz);
        g.add(em);
        embers.push({
          mesh: em,
          originX: bx,
          originY: 2.05,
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
        if (entry.speciesId === speciesId) {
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
      // Gently spin lab weather vane & pulse lab research monitor screen
      if (labVane) {
        labVane.rotation.y += dt * 1.4;
      }
      if (labMonitorMat) {
        labMonitorMat.emissiveIntensity = 1.45 + Math.sin(elapsed * 2.8) * 0.2;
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
        if (obj instanceof THREE.Mesh) {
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

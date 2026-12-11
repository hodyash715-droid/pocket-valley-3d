import * as THREE from 'three';
import { batchRigidModel } from '../world/staticBatch';
import type { CharacterModelHandle } from '../types/game';
import {
  createClearcoatMat,
  createContactShadow,
  createExpressiveEye,
  createHdrGlowMat,
  createStdMat,
  disposeObject3D,
  enableShadows,
  getFabricWeaveBumpTexture,
} from './materials';
import { createCaptureOrbModel } from './props';

export interface CharacterModelOptions {
  isPlayer?: boolean;
  shirtColor: number;
  hatColor?: number;
  hairColor: number;
}

type NpcArchetype = 'player' | 'professor' | 'nurse' | 'rival' | 'gym-leader' | 'merchant' | 'standard';

function detectArchetype(options: CharacterModelOptions): NpcArchetype {
  if (options.isPlayer) return 'player';
  if (options.hatColor === 0xffffff) return 'nurse';
  if (options.shirtColor === 0xf5f5f5 && options.hatColor === undefined) return 'professor';
  if (options.shirtColor === 0x2b4c7e && options.hairColor === 0x6b4423) return 'rival';
  if (options.shirtColor === 0x5e503f && options.hairColor === 0x26201c) return 'gym-leader';
  if (options.shirtColor === 0x2f76d2 && options.hatColor === 0x1d4f91) return 'merchant';
  return 'standard';
}

const HOP_DURATION = 0.42;

/** Builds a crisp double-sided 3D retro speech bubble with a glowing HDR red '!' mark */
function createAlertBubble(): THREE.Group {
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

export function createCharacterModel(options: CharacterModelOptions): CharacterModelHandle {
  const { isPlayer = false, shirtColor, hatColor, hairColor } = options;
  const archetype = detectArchetype(options);

  const group = new THREE.Group();
  group.name = isPlayer ? 'character-player' : `character-${archetype}`;

  const rigRoot = new THREE.Group();
  group.add(rigRoot);

  // Grounded soft contact shadow disc cleanly at y = 0.02
  const baseShadowRadius = 0.45;
  const shadowDisc = createContactShadow(baseShadowRadius, baseShadowRadius);
  group.add(shadowDisc);

  const fabricBump = getFabricWeaveBumpTexture() ?? undefined;

  // Upgraded PBR materials with subtle fabric weave & sunlit Fresnel sheen
  const skinMat = createStdMat(0xffd7ba, {
    roughness: 0.52,
    sheen: 0.3,
    sheenColor: 0xffe8d1,
  });
  const blushMat = createStdMat(0xf497a3, {
    roughness: 0.45,
    transparent: true,
    opacity: 0.62,
  });
  const hairMat = createStdMat(hairColor, {
    roughness: 0.48,
    sheen: 0.42,
    sheenColor: 0xfff0d4,
  });
  const shirtMat = createStdMat(isPlayer ? (shirtColor || 0x2663c4) : shirtColor, {
    roughness: 0.58,
    bumpMap: fabricBump,
    bumpScale: 0.012,
    sheen: 0.34,
  });
  const whiteMat = createStdMat(0xf4f6f9, {
    roughness: 0.5,
    bumpMap: fabricBump,
    bumpScale: 0.009,
    sheen: 0.2,
  });
  const pantsColor =
    archetype === 'player'
      ? 0x243b61
      : archetype === 'professor'
        ? 0x5d5750
        : archetype === 'gym-leader'
          ? 0x4b463d
          : archetype === 'rival'
            ? 0x212938
            : 0x384354;
  const pantsMat = createStdMat(pantsColor, {
    roughness: 0.66,
    bumpMap: fabricBump,
    bumpScale: 0.014,
  });
  const shoeColor =
    archetype === 'player'
      ? 0x2f6f73
      : archetype === 'nurse'
        ? 0xf4a0b5
        : archetype === 'gym-leader'
          ? 0x5c3e26
          : 0x453b34;
  const shoeMat = createClearcoatMat(shoeColor, { roughness: 0.34, clearcoat: 0.45 });
  const rubberMat = createStdMat(0x22262e, { roughness: 0.85, sheen: 0 });
  const beltMat = createStdMat(0x2a2628, { roughness: 0.48, clearcoat: 0.2 });
  const brassMat = createClearcoatMat(0xf4c542, {
    roughness: 0.2,
    metalness: 0.88,
    clearcoat: 0.85,
    envMapIntensity: 1.45,
  });
  const silverMat = createClearcoatMat(0xdce5f0, {
    roughness: 0.18,
    metalness: 0.9,
    clearcoat: 0.85,
  });

  // ==========================
  // LEGS & SCULPTED TREADED SHOES (Hip pivots -> y = 0)
  // ==========================
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.125, 0.42, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.125, 0.42, 0);

  for (const leg of [leftLeg, rightLeg]) {
    const trouser = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.16, 8, 12), pantsMat);
    trouser.position.y = -0.145;
    leg.add(trouser);

    // Rolled denim/trouser ankle cuff (reads super cleanly from behind in Third-Person View!)
    const ankleCuff = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.018, 8, 14), pantsMat);
    ankleCuff.rotation.x = Math.PI / 2;
    ankleCuff.position.y = -0.27;
    leg.add(ankleCuff);

    // Sculpted sneaker/boot upper
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.096, 14, 10), shoeMat);
    shoe.scale.set(0.96, 0.62, 1.42);
    shoe.position.set(0, -0.35, 0.042);
    leg.add(shoe);

    // Player gets crisp white sneaker toe cap, side stripe & heel tab!
    if (archetype === 'player') {
      const toeCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.082, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
        whiteMat
      );
      toeCap.rotation.x = Math.PI / 2;
      toeCap.scale.set(0.98, 0.72, 0.62);
      toeCap.position.set(0, -0.355, 0.125);
      leg.add(toeCap);

      const heelTab = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.048, 0.025), whiteMat);
      heelTab.position.set(0, -0.315, -0.075);
      leg.add(heelTab);
    }

    // Crisp white sneaker midsole
    const midsole = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.097, 0.03, 14), whiteMat);
    midsole.scale.set(0.95, 1, 1.38);
    midsole.position.set(0, -0.39, 0.04);
    leg.add(midsole);

    // Dark sculpted rubber tread outsole resting cleanly at y = 0 (-0.42 local)
    const outsole = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.094, 0.018, 14), rubberMat);
    outsole.scale.set(0.96, 1, 1.4);
    outsole.position.set(0, -0.411, 0.04);
    leg.add(outsole);

    // Sculpted rubber tread bars underneath/edges
    for (const tz of [-0.04, 0.04, 0.11]) {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.028), rubberMat);
      tread.position.set(0, -0.414, tz);
      leg.add(tread);
    }

    rigRoot.add(leg);
  }

  // ==========================
  // TORSO, OUTFITS & THIRD-PERSON BACKPACK
  // ==========================
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.66, 0);
  rigRoot.add(torsoGroup);

  // Rounded chibi torso core
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.228, 0.2, 12, 16), shirtMat);
  torso.scale.set(1.06, 1.0, 0.88);
  torsoGroup.add(torso);

  // Crisp folded collar
  const collarMat = archetype === 'rival' ? createStdMat(0x1f365c, { roughness: 0.5 }) : whiteMat;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.044, 8, 18), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.215, 0.01);
  torsoGroup.add(collar);

  // Waist belt + gleaming brass buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.232, 0.056, 18), beltMat);
  belt.scale.set(1.04, 1, 0.88);
  belt.position.set(0, -0.17, 0);
  torsoGroup.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.06, 0.044), brassMat);
  buckle.position.set(0, -0.17, 0.198);
  torsoGroup.add(buckle);

  // Optional animated props attached to torso (backpack & clipped orb for Player!)
  let backpackGroup: THREE.Group | null = null;
  let clippedOrbPivot: THREE.Group | null = null;
  const headbandTails: THREE.Mesh[] = [];

  if (archetype === 'player') {
    // Open collared blue adventure jacket with crisp white lapels, zipper track, hem flare & trim!
    const innerTee = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.35, 0.058), whiteMat);
    innerTee.position.set(0, 0.01, 0.178);
    torsoGroup.add(innerTee);

    // Metallic zipper track & pull tab
    const zipTrack = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.32, 0.018), silverMat);
    zipTrack.position.set(0.058, 0.01, 0.205);
    torsoGroup.add(zipTrack);

    const zipPull = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.04, 0.022), brassMat);
    zipPull.position.set(0.058, 0.12, 0.216);
    torsoGroup.add(zipPull);

    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.35, 0.052), whiteMat);
      lapel.position.set(side * 0.088, 0.01, 0.176);
      torsoGroup.add(lapel);

      // Sporty white & red shoulder piping stripes visible from both front & behind!
      const shoulderTrim = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.022, 0.14, 6, 8),
        whiteMat
      );
      shoulderTrim.rotation.x = Math.PI / 2;
      shoulderTrim.position.set(side * 0.18, 0.175, 0);
      torsoGroup.add(shoulderTrim);
    }

    // Crisp white ribbed jacket bottom hem visible cleanly from behind in Third-Person View!
    const jacketHem = new THREE.Mesh(new THREE.TorusGeometry(0.228, 0.024, 8, 22), whiteMat);
    jacketHem.rotation.x = Math.PI / 2;
    jacketHem.scale.set(1.05, 0.89, 1);
    jacketHem.position.set(0, -0.142, 0);
    torsoGroup.add(jacketHem);

    // ============================================================
    // DETAILED THIRD-PERSON EXPLORER BACKPACK + CLIPPED MINI ORB!
    // ============================================================
    const packMat = createStdMat(0x3a8b52, {
      roughness: 0.64,
      bumpMap: fabricBump,
      bumpScale: 0.018,
      sheen: 0.32,
      sheenColor: 0xdff5c6,
    });
    const leatherMat = createStdMat(0xd49c5d, {
      roughness: 0.5,
      clearcoat: 0.22,
      bumpMap: fabricBump,
      bumpScale: 0.01,
    });
    const strapDarkMat = createStdMat(0x6b4423, { roughness: 0.56 });

    backpackGroup = new THREE.Group();
    backpackGroup.position.set(0, 0.02, -0.255);
    torsoGroup.add(backpackGroup);

    // Main sculpted explorer pack body
    const packBody = new THREE.Mesh(new THREE.SphereGeometry(0.195, 16, 14), packMat);
    packBody.scale.set(1.12, 1.24, 0.72);
    backpackGroup.add(packBody);

    // Overlapping tan leather top flap + vertical buckle strap + brass clasp!
    const packFlap = new THREE.Mesh(new THREE.SphereGeometry(0.178, 14, 12), leatherMat);
    packFlap.scale.set(1.1, 0.58, 0.76);
    packFlap.position.set(0, 0.13, -0.022);
    backpackGroup.add(packFlap);

    const centerStrap = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.24, 0.03), strapDarkMat);
    centerStrap.position.set(0, 0.01, -0.132);
    backpackGroup.add(centerStrap);

    const packClasp = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.062, 0.042), brassMat);
    packClasp.position.set(0, 0.035, -0.145);
    backpackGroup.add(packClasp);

    // Rolled sleeping mat / canvas bedroll strapped cleanly atop the explorer pack!
    const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.3, 12), whiteMat);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.24, 0.02);
    backpackGroup.add(bedroll);
    for (const sx of [-0.09, 0.09]) {
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 6, 12), strapDarkMat);
      tie.rotation.y = Math.PI / 2;
      tie.position.set(sx, 0.24, 0.02);
      backpackGroup.add(tie);
    }

    // Twin rounded explorer side pouches with miniature leather straps!
    for (const side of [-1, 1]) {
      const pouch = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.085, 8, 10), packMat);
      pouch.position.set(side * 0.215, -0.045, -0.01);
      backpackGroup.add(pouch);

      const pouchLid = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), leatherMat);
      pouchLid.scale.set(1, 0.55, 1);
      pouchLid.position.set(side * 0.215, 0.02, -0.01);
      backpackGroup.add(pouchLid);

      // Padded leather shoulder straps looping cleanly over the hero's shoulders
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.026, 8, 16), leatherMat);
      strap.rotation.y = Math.PI / 2;
      strap.position.set(side * 0.148, 0.065, 0.155);
      backpackGroup.add(strap);
    }

    // Mini gleaming Bond Seed clipped on a brass carabiner ring on the right side of the pack!
    clippedOrbPivot = new THREE.Group();
    clippedOrbPivot.position.set(0.24, -0.1, -0.075);
    backpackGroup.add(clippedOrbPivot);

    const carabiner = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.007, 6, 12), brassMat);
    carabiner.position.y = -0.015;
    clippedOrbPivot.add(carabiner);

    const miniOrb = createCaptureOrbModel('capture-orb');
    miniOrb.scale.setScalar(0.24);
    miniOrb.position.set(0, -0.078, 0);
    // Point button backward (-Z) so the player sees the iconic glossy orb & glowing button in 3rd-person!
    miniOrb.rotation.y = Math.PI;
    clippedOrbPivot.add(miniOrb);
  } else if (archetype === 'professor') {
    // Dr. Maren: Long white lab coat tails, teal inner shirt, red tie & pocket pens!
    const innerShirtMat = createStdMat(0x2f6a70, { roughness: 0.55 });
    const tieMat = createStdMat(0xb83333, { roughness: 0.45 });

    const shirtV = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.055), innerShirtMat);
    shirtV.position.set(0, 0.02, 0.178);
    torsoGroup.add(shirtV);

    const tie = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.22, 4), tieMat);
    tie.rotation.z = Math.PI;
    tie.position.set(0, 0.02, 0.21);
    torsoGroup.add(tie);

    // Flared lower lab coat skirt panels wrapping neatly around hips
    const coatSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.235, 0.285, 0.24, 16, 1, true, 0.38, Math.PI * 2 - 0.76),
      whiteMat
    );
    coatSkirt.position.set(0, -0.22, 0);
    torsoGroup.add(coatSkirt);

    // Breast pocket + tiny colored research pens!
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.07, 0.025), createStdMat(0xe2e6ec));
    pocket.position.set(0.115, 0.06, 0.195);
    torsoGroup.add(pocket);
    const penRed = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6), tieMat);
    penRed.position.set(0.105, 0.105, 0.2);
    torsoGroup.add(penRed);
    const penBlue = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6),
      createStdMat(0x2563eb)
    );
    penBlue.position.set(0.125, 0.105, 0.2);
    torsoGroup.add(penBlue);
  } else if (archetype === 'nurse') {
    // Caretaker Lin: Crisp white Healing Center apron + flared pink dress skirt + back bow!
    const dressSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.2, 18), shirtMat);
    dressSkirt.position.set(0, -0.19, 0);
    torsoGroup.add(dressSkirt);

    const apronBib = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.32, 0.05), whiteMat);
    apronBib.position.set(0, -0.02, 0.19);
    torsoGroup.add(apronBib);

    const apronSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.232, 0.312, 0.21, 14, 1, true, -0.78, 1.56),
      whiteMat
    );
    apronSkirt.position.set(0, -0.19, 0.005);
    torsoGroup.add(apronSkirt);

    // Cute white bow tied in back!
    const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), whiteMat);
    bowKnot.position.set(0, -0.15, -0.22);
    torsoGroup.add(bowKnot);
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), whiteMat);
      loop.scale.set(1.2, 0.65, 0.55);
      loop.position.set(side * 0.07, -0.15, -0.23);
      loop.rotation.z = side * 0.25;
      torsoGroup.add(loop);
    }
  } else if (archetype === 'rival') {
    // Kai: High popped jacket collar + cool cyan trim stripe + metallic pendant!
    const cyanTrimMat = createClearcoatMat(0x38bdf8, { roughness: 0.28, clearcoat: 0.65 });
    const highCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.175, 0.1, 16, 1, true, 0.55, Math.PI * 2 - 1.1),
      shirtMat
    );
    highCollar.position.set(0, 0.25, -0.01);
    torsoGroup.add(highCollar);

    const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.048, 0.045), cyanTrimMat);
    chestStripe.position.set(0, 0.09, 0.192);
    torsoGroup.add(chestStripe);

    const zipLine = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.36, 0.025), silverMat);
    zipLine.position.set(0, 0.0, 0.205);
    torsoGroup.add(zipLine);

    const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), brassMat);
    pendant.position.set(0, 0.155, 0.215);
    torsoGroup.add(pendant);
  } else if (archetype === 'gym-leader') {
    // Warden Tessa: Rugged stone-guardian vest over dark olive undershirt + brass rivets + belt pouches!
    const underMat = createStdMat(0x2d3326, { roughness: 0.65 });
    const innerPanel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.35, 0.055), underMat);
    innerPanel.position.set(0, 0.01, 0.18);
    torsoGroup.add(innerPanel);

    const vestRimMat = createStdMat(0x7c6852, { roughness: 0.62 });
    for (const side of [-1, 1]) {
      const shoulderPad = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), vestRimMat);
      shoulderPad.scale.set(1.15, 0.58, 1.05);
      shoulderPad.position.set(side * 0.22, 0.18, 0);
      torsoGroup.add(shoulderPad);

      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), brassMat);
      rivet.position.set(side * 0.12, 0.13, 0.198);
      torsoGroup.add(rivet);

      const beltPouch = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.065), vestRimMat);
      beltPouch.position.set(side * 0.23, -0.175, 0.04);
      torsoGroup.add(beltPouch);
    }
  } else {
    // Merchant / Trainers / Villagers: clean button placket + optional Mart nametag badge
    for (const by of [0.09, -0.02]) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), whiteMat);
      btn.position.set(0, by, 0.202);
      torsoGroup.add(btn);
    }
    if (archetype === 'merchant') {
      const tag = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.048, 0.02), brassMat);
      tag.position.set(0.105, 0.085, 0.2);
      torsoGroup.add(tag);
    }
  }

  // ==========================
  // ARMS (Shoulder pivots)
  // ==========================
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.295, 0.8, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.295, 0.8, 0);

  const sleeveMat =
    archetype === 'gym-leader'
      ? createStdMat(0x2d3326, { roughness: 0.65 })
      : archetype === 'merchant'
        ? whiteMat
        : shirtMat;

  for (const [arm, side] of [
    [leftArm, -1],
    [rightArm, 1],
  ] as const) {
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.16, 8, 12), sleeveMat);
    sleeve.position.set(side * 0.02, -0.11, 0);
    sleeve.rotation.z = side * 0.14;
    arm.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.038, 12), whiteMat);
    cuff.position.set(side * 0.035, -0.21, 0);
    arm.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 8), skinMat);
    hand.position.set(side * 0.04, -0.26, 0.01);
    arm.add(hand);

    rigRoot.add(arm);
  }

  // ==========================
  // CHIBI HEAD, FACE, BESPOKE HAIR, GLASSES & HATS
  // ==========================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.24, 0.01);
  rigRoot.add(headGroup);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 18), skinMat);
  headSphere.scale.set(1.03, 0.96, 0.98);
  headGroup.add(headSphere);

  // Cute round chibi ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), skinMat);
    ear.scale.set(0.62, 0.95, 0.8);
    ear.position.set(side * 0.355, -0.02, -0.02);
    headGroup.add(ear);
  }

  // Expressive clearcoat chibi eyes + subtle rosy cheeks + cute smile!
  for (const side of [-1, 1]) {
    const eyeObj = createExpressiveEye({
      size: 0.068,
      irisColor: archetype === 'rival' ? 0x2d6aa6 : 0x1a1e26,
      scaleX: 0.9,
      scaleY: archetype === 'gym-leader' ? 0.88 : 1.18,
    });
    eyeObj.position.set(side * 0.135, -0.015, 0.326);
    eyeObj.rotation.y = side * 0.24;
    headGroup.add(eyeObj);

    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), blushMat);
    blush.scale.set(1.25, 0.65, 0.35);
    blush.position.set(side * 0.21, -0.09, 0.296);
    blush.rotation.y = side * 0.42;
    headGroup.add(blush);
  }

  const smileGeo = new THREE.TorusGeometry(0.052, 0.01, 6, 12, Math.PI * 0.72);
  const smileMesh = new THREE.Mesh(smileGeo, createStdMat(0x7c3e3a, { roughness: 0.45, sheen: 0 }));
  smileMesh.rotation.z = Math.PI + Math.PI * 0.14;
  smileMesh.position.set(0, -0.125, 0.342);
  headGroup.add(smileMesh);

  // Sculpted hair cap + layered back hair & bangs
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.384, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCap.scale.set(1.04, 0.98, 1.02);
  hairCap.rotation.x = -0.16;
  hairCap.position.y = 0.02;
  headGroup.add(hairCap);

  // Sideburn/cheek hair locks
  for (const side of [-1, 1]) {
    const sideLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.17, 6, 10), hairMat);
    sideLock.position.set(side * 0.312, -0.06, 0.08);
    sideLock.rotation.z = side * 0.16;
    headGroup.add(sideLock);
  }

  // Layered hair tufts peeking cleanly out the back nape (-Z) — looks super detailed in 3rd-person view!
  const napeTufts: [number, number, number, number][] = [
    [-0.18, -0.12, -0.33, 0.38],
    [-0.06, -0.14, -0.355, 0.12],
    [0.06, -0.14, -0.355, -0.12],
    [0.18, -0.12, -0.33, -0.38],
  ];
  for (const [nx, ny, nz, rz] of napeTufts) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.16, 8), hairMat);
    tuft.rotation.z = Math.PI + rz;
    tuft.rotation.x = -0.35;
    tuft.position.set(nx, ny, nz);
    headGroup.add(tuft);
  }

  // Stylized forehead bangs
  const bangCoords: [number, number, number, number][] = [
    [-0.14, 0.15, 0.305, 0.32],
    [0.0, 0.17, 0.335, 0.04],
    [0.14, 0.15, 0.305, -0.32],
  ];
  // Under a cap the fringe sits lower and tighter so it peeks out below the brim
  // instead of poking through the crown.
  const wearsHat = isPlayer || hatColor !== undefined;
  for (const [bx, by, bz, rz] of bangCoords) {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(wearsHat ? 0.06 : 0.072, wearsHat ? 0.13 : 0.16, 8), hairMat);
    bang.rotation.z = Math.PI + rz;
    bang.rotation.x = wearsHat ? 0.12 : 0.25;
    bang.position.set(bx, wearsHat ? by - 0.11 : by, wearsHat ? bz - 0.015 : bz);
    headGroup.add(bang);
  }

  // Bespoke NPC head details!
  if (archetype === 'professor') {
    // Round metallic-rimmed professor glasses + translucent clearcoat lenses + distinguished brows!
    const lensMat = createClearcoatMat(0xdff4ff, {
      roughness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.34,
    });
    for (const side of [-1, 1]) {
      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.011, 8, 20), brassMat);
      frame.position.set(side * 0.135, -0.01, 0.365);
      frame.rotation.y = side * 0.18;
      headGroup.add(frame);

      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.088, 18), lensMat);
      lens.position.set(side * 0.135, -0.01, 0.364);
      lens.rotation.y = side * 0.18;
      lens.userData.noShadow = true;
      headGroup.add(lens);

      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.075, 6, 8), hairMat);
      brow.rotation.z = Math.PI / 2;
      brow.position.set(side * 0.135, 0.105, 0.345);
      headGroup.add(brow);
    }
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.085, 6), brassMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.0, 0.375);
    headGroup.add(bridge);
  } else if (archetype === 'rival') {
    // Kai's signature spiky dynamic anime hair crown!
    const spikeData: [number, number, number, number, number][] = [
      [0, 0.39, 0.08, 0.25, 0],
      [-0.22, 0.33, 0.02, 0.1, 0.65],
      [0.22, 0.33, 0.02, 0.1, -0.65],
      [-0.16, 0.28, -0.26, -0.68, 0.42],
      [0.16, 0.28, -0.26, -0.68, -0.42],
      [0, 0.32, -0.3, -0.82, 0],
    ];
    for (const [sx, sy, sz, rx, rz] of spikeData) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.27, 8), hairMat);
      spike.position.set(sx, sy, sz);
      spike.rotation.set(rx, 0, rz);
      headGroup.add(spike);
    }
  } else if (archetype === 'gym-leader') {
    // Warden Tessa's athletic headband with twin fluttering tails + spiky hair + strong brows!
    const bandMat = createStdMat(0xc99c62, { roughness: 0.56, bumpMap: fabricBump });
    const headband = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.044, 10, 26), bandMat);
    headband.rotation.x = Math.PI / 2;
    headband.position.y = 0.13;
    headGroup.add(headband);

    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), bandMat);
    knot.position.set(0, 0.12, -0.37);
    headGroup.add(knot);

    for (const side of [-1, 1]) {
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.24, 0.016), bandMat);
      ribbon.position.set(side * 0.05, 0.01, -0.41);
      ribbon.rotation.z = side * 0.22;
      ribbon.rotation.x = 0.28;
      headGroup.add(ribbon);
      headbandTails.push(ribbon);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.035), hairMat);
      brow.position.set(side * 0.135, 0.085, 0.345);
      brow.rotation.z = -side * 0.18;
      headGroup.add(brow);
    }

    // Bold rock-trainer spiky hair crest above the headband
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.24, 7), hairMat);
      spike.position.set(Math.sin(a) * 0.18, 0.36, Math.cos(a) * 0.18);
      spike.rotation.z = -Math.sin(a) * 0.45;
      spike.rotation.x = Math.cos(a) * 0.45;
      headGroup.add(spike);
    }
  } else if (archetype === 'nurse') {
    // Caretaker Lin's iconic twin looped rosy side-buns!
    for (const side of [-1, 1]) {
      const bun = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.042, 10, 16), hairMat);
      bun.rotation.y = Math.PI / 2;
      bun.position.set(side * 0.37, 0.02, -0.02);
      headGroup.add(bun);
    }
  }

  // ==========================
  // HATS & THIRD-PERSON CLASSIC TRAINER CAP
  // ==========================
  const effectiveHatColor = isPlayer ? (hatColor ?? 0x2f8a5a) : hatColor;
  if (effectiveHatColor !== undefined) {
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 0.075, 0);
    headGroup.add(hatGroup);

    if (archetype === 'nurse') {
      // Crisp white Healing Center Nurse Cap with gleaming HDR-touched red cross emblem!
      const capBand = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.17, 0.15), whiteMat);
      capBand.position.set(0, 0.34, 0.04);
      hatGroup.add(capBand);

      const crossMat = createClearcoatMat(0x3fa66b, { roughness: 0.25, clearcoat: 0.8 });
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.105, 0.034), crossMat);
      crossV.position.set(0, 0.34, 0.112);
      hatGroup.add(crossV);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.038, 0.034), crossMat);
      crossH.position.set(0, 0.34, 0.112);
      hatGroup.add(crossH);
    } else {
      const capMat = createStdMat(effectiveHatColor, {
        roughness: 0.46,
        bumpMap: fabricBump,
        bumpScale: 0.011,
        sheen: 0.35,
      });

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.398, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
        capMat
      );
      dome.scale.set(1.03, 0.94, 1.04);
      dome.position.y = 0.03;
      hatGroup.add(dome);

      if (isPlayer) {
        // Explorer cap: a stitched leaf badge on the front
        const leafBadgeMat = createClearcoatMat(0xf6d36b, { roughness: 0.3, clearcoat: 0.6 });
        const leafBadge = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), leafBadgeMat);
        leafBadge.scale.set(0.7, 1.25, 0.25);
        leafBadge.rotation.z = 0.5;
        leafBadge.position.set(0, 0.17, 0.39);
        hatGroup.add(leafBadge);

        // Back snapback white rim + red adjustment strap (visible up close in Third-Person View!)
        const backArch = new THREE.Mesh(
          new THREE.TorusGeometry(0.095, 0.018, 8, 14, Math.PI),
          whiteMat
        );
        backArch.position.set(0, 0.07, -0.395);
        hatGroup.add(backArch);

        const backStrap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.034, 0.03), whiteMat);
        backStrap.position.set(0, 0.068, -0.398);
        hatGroup.add(backStrap);
      } else {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.388, 0.028, 8, 22), whiteMat);
        band.rotation.x = Math.PI / 2;
        band.position.y = 0.07;
        hatGroup.add(band);
      }

      // Top cap button
      const topButton = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), whiteMat);
      topButton.position.y = 0.402;
      hatGroup.add(topButton);

      // Sculpted curved visor brim facing +Z with crisp white edge trim!
      const brimGeo = new THREE.CylinderGeometry(0.365, 0.385, 0.042, 20, 1, false, -0.96, 1.92);
      const brim = new THREE.Mesh(brimGeo, capMat);
      brim.scale.set(1.0, 1, 1.3);
      brim.position.set(0, 0.045, 0.16);
      brim.rotation.x = 0.13;
      hatGroup.add(brim);
    }
  }

  // Enable clean shadows on character geometry
  enableShadows(rigRoot);

  // Floating animated '!' alert bubble
  const alertBubble = createAlertBubble();
  group.add(alertBubble);

  // ==========================
  // ANIMATION STATE & LOOP
  // ==========================
  let isMoving = false;
  let isRunning = false;
  let walkPhase = 0;
  let hopTimer = 0;
  let alertVisible = false;
  let alertPop = 0;
  let disposed = false;

  const setMoving = (moving: boolean, running = false): void => {
    isMoving = moving;
    isRunning = running;
  };

  const setAlert = (visible: boolean): void => {
    if (visible && !alertVisible) {
      alertPop = 0;
    }
    alertVisible = visible;
    alertBubble.visible = visible;
    if (!visible) {
      alertBubble.scale.setScalar(0.001);
    }
  };

  const triggerHop = (): void => {
    hopTimer = HOP_DURATION;
  };

  const update = (dt: number, elapsed: number): void => {
    if (disposed) return;
    const safeDt = Math.min(Math.max(dt, 0), 0.1);

    // 1. Lively Walk / Sprint cycle with torso twist, backpack bounce & orb sway!
    let strideAmp = 0;
    let bounceY = 0;
    let forwardLean = 0;
    let swayZ = 0;
    let torsoTwistY = 0;

    if (isMoving) {
      const cadence = isRunning ? 15.0 : 10.2;
      walkPhase += safeDt * cadence;
      strideAmp = isRunning ? 0.84 : 0.54;
      bounceY = Math.abs(Math.sin(walkPhase)) * (isRunning ? 0.115 : 0.068);
      forwardLean = isRunning ? 0.15 : 0.06;
      swayZ = Math.sin(walkPhase) * (isRunning ? 0.072 : 0.042);
      torsoTwistY = Math.sin(walkPhase) * (isRunning ? 0.14 : 0.075);
    } else {
      bounceY = Math.sin(elapsed * 2.6) * 0.015;
    }

    const targetLegSwing = isMoving ? Math.sin(walkPhase) * strideAmp : 0;
    const targetArmSwing = isMoving
      ? Math.sin(walkPhase) * strideAmp * 0.94
      : Math.sin(elapsed * 2.6) * 0.05;
    const lerpRate = Math.min(1, safeDt * 15);

    leftLeg.rotation.x += (targetLegSwing - leftLeg.rotation.x) * lerpRate;
    rightLeg.rotation.x += (-targetLegSwing - rightLeg.rotation.x) * lerpRate;
    leftArm.rotation.x += (-targetArmSwing - leftArm.rotation.x) * lerpRate;
    rightArm.rotation.x += (targetArmSwing - rightArm.rotation.x) * lerpRate;
    torsoGroup.rotation.y += (torsoTwistY - torsoGroup.rotation.y) * lerpRate;

    // Explorer backpack subtle bounce + clipped mini Bond Seed cheerful pendulum swing!
    if (backpackGroup) {
      const packBounce = isMoving ? Math.abs(Math.cos(walkPhase)) * (isRunning ? 0.028 : 0.014) : 0;
      backpackGroup.position.y = 0.02 + packBounce;
      backpackGroup.rotation.x = isMoving ? (isRunning ? -0.07 : -0.03) : 0;
    }
    if (clippedOrbPivot) {
      const orbSwayZ = isMoving
        ? Math.sin(walkPhase - 0.5) * (isRunning ? 0.36 : 0.18)
        : Math.sin(elapsed * 2.2) * 0.05;
      const orbSwayX = isMoving ? Math.cos(walkPhase) * (isRunning ? 0.24 : 0.1) : 0;
      clippedOrbPivot.rotation.z += (orbSwayZ - clippedOrbPivot.rotation.z) * lerpRate;
      clippedOrbPivot.rotation.x += (orbSwayX - clippedOrbPivot.rotation.x) * lerpRate;
    }

    // Subtle wind flutter on Warden Tessa's headband tails!
    if (headbandTails.length > 0) {
      for (let i = 0; i < headbandTails.length; i++) {
        headbandTails[i].rotation.x = 0.28 + Math.sin(elapsed * 4.5 + i * 1.4) * 0.14;
      }
    }

    // 2. Cute vertical parabolic hop arc on triggerHop()
    let hopY = 0;
    let hopScaleY = 1;
    let hopScaleXZ = 1;
    if (hopTimer > 0) {
      hopTimer = Math.max(0, hopTimer - safeDt);
      const t = 1 - hopTimer / HOP_DURATION;
      hopY = 4 * t * (1 - t) * 0.72;
      if (t < 0.18) {
        hopScaleY = 1.14;
        hopScaleXZ = 0.92;
      } else if (t > 0.82) {
        hopScaleY = 0.88;
        hopScaleXZ = 1.1;
      }
      leftArm.rotation.z = -0.55 * Math.sin(t * Math.PI);
      rightArm.rotation.z = 0.55 * Math.sin(t * Math.PI);
    } else {
      leftArm.rotation.z += (0 - leftArm.rotation.z) * lerpRate;
      rightArm.rotation.z += (0 - rightArm.rotation.z) * lerpRate;
    }

    rigRoot.position.y = bounceY + hopY;
    rigRoot.rotation.x += (forwardLean - rigRoot.rotation.x) * lerpRate;
    rigRoot.rotation.z += (swayZ - rigRoot.rotation.z) * lerpRate;
    rigRoot.scale.set(hopScaleXZ, hopScaleY, hopScaleXZ);

    // Subtle head idle curiosity bob & gentle counter-stabilization during run
    headGroup.rotation.z = Math.sin(elapsed * 1.9) * (isMoving ? 0.022 : 0.035);
    headGroup.rotation.y += (-torsoTwistY * 0.5 - headGroup.rotation.y) * lerpRate;

    // Grounded contact shadow responds gently to jump height
    const shadowScale = baseShadowRadius * Math.max(0.52, 1 - hopY * 0.45);
    shadowDisc.scale.set(shadowScale, shadowScale, 1);

    // 3. Animated '!' alert bubble pop-in & bounce
    if (alertVisible) {
      alertPop = Math.min(1, alertPop + safeDt * 6.5);
      const overshoot =
        alertPop < 0.7
          ? (alertPop / 0.7) * 1.22
          : 1.22 - ((alertPop - 0.7) / 0.3) * 0.22;
      alertBubble.scale.setScalar(Math.max(0.01, overshoot));
      alertBubble.position.y = 2.04 + Math.sin(elapsed * 8.5) * 0.07;
    }
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    disposeObject3D(group);
  };

  // Bake the ~60 little sculpted meshes into a few meshes per animated limb (see staticBatch.ts).
  batchRigidModel(
    group,
    (sample) => {
      setAlert(true);
      triggerHop();
      for (let i = 0; i < 24; i++) {
        setMoving(i % 12 < 8, i % 2 === 0);
        update(1 / 30, 3.1 + i * 0.37);
        sample();
      }
      setAlert(false);
      setMoving(false);
      hopTimer = 0;
      walkPhase = 0;
      for (let i = 0; i < 30; i++) update(1 / 30, 0);
    },
    [rigRoot, leftLeg, rightLeg, leftArm, rightArm, torsoGroup, headGroup, alertBubble, shadowDisc]
  );

  return {
    group,
    setMoving,
    setAlert,
    triggerHop,
    update,
    dispose,
  };
}

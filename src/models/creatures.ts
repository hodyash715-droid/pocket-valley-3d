import * as THREE from 'three';
import { batchRigidModel } from '../world/staticBatch';
import { getSpecies } from '../data/creatures';
import type { CreatureAnimState, CreatureModelHandle } from '../types/game';
import {
  applyGlowWhite,
  collectGlowMaterials,
  createContactShadow,
  disposeObject3D,
  enableShadows,
} from './materials';
import type { CreatureBuilderFn } from './builders/rigTypes';
import * as originals from './builders/originals';
import * as wild from './builders/originals2';

// species id -> builder; ids stay stable for saves, designs are Pocket Valley originals.
const CREATURE_BUILDERS: Record<string, CreatureBuilderFn> = {
  sproutling: originals.buildFawnlet,
  floradon: originals.buildGrovestag,
  emberkit: originals.buildEmberkit,
  pyrodrake: originals.buildPyrovix,
  aquashell: originals.buildPaddlotl,
  tidaltort: originals.buildTidalotl,
  breezeling: wild.buildBreezeling,
  galeplume: wild.buildGaleplume,
  acornip: wild.buildAcornip,
  oakquill: wild.buildOakquill,
  mossbug: wild.buildMossnail,
  shroomshell: wild.buildCapshell,
  sparkmouse: wild.buildGlowbug,
  lumimoth: wild.buildLumimoth,
  ripploon: wild.buildRipploon,
  brinewal: wild.buildBrinewal,
  cinderpup: wild.buildCindersnout,
  magmaboar: wild.buildMagmaboar,
  pebblor: wild.buildPebblor,
  bouldillo: wild.buildBouldillo,
  granitox: wild.buildGranitox,
  voltpaca: wild.buildVoltpaca,
  zephyray: wild.buildZephyray,
  cactoad: wild.buildCactoad,
  wispflame: wild.buildWispwick,
  shockeel: wild.buildZapeel,
  crystalynx: wild.buildCrystalynx,
  nimbuluma: wild.buildNimbuluma,
};

const ATTACK_DURATION = 0.46;
const HIT_DURATION = 0.42;
const FAINT_DURATION = 0.55;

export function createCreatureModel(speciesId: string): CreatureModelHandle {
  const species = getSpecies(speciesId);
  const builder = CREATURE_BUILDERS[species.id] ?? originals.buildEmberkit;

  const group = new THREE.Group();
  group.name = `creature-${species.id}`;

  const rig = builder(species);
  const { rigRoot } = rig;

  // Apply species scale on inner scaleRoot so external callers can freely animate group.scale!
  const scaleRoot = new THREE.Group();
  scaleRoot.scale.setScalar(species.scale);
  scaleRoot.add(rigRoot);
  group.add(scaleRoot);

  // Grounded soft circular contact shadow disc at y = 0.02 (scales with species.scale)
  const baseShadowX = rig.shadowRadiusX * species.scale;
  const baseShadowZ = rig.shadowRadiusZ * species.scale;
  const shadowDisc = createContactShadow(baseShadowX, baseShadowZ);
  group.add(shadowDisc);

  // Enable clean shadow casting/receiving across sculpted parts
  enableShadows(scaleRoot);

  // Track all materials for smooth radiant emissive white blending (hit flash + evolution)
  const glowEntries = collectGlowMaterials(scaleRoot);

  // Capture base rest poses of articulated sub-parts so animations compose cleanly
  const baseHeadRot = rig.head ? rig.head.rotation.clone() : null;
  const baseTailRot = rig.tail ? rig.tail.rotation.clone() : null;
  const baseLeftWingRot = rig.leftWing ? rig.leftWing.rotation.clone() : null;
  const baseRightWingRot = rig.rightWing ? rig.rightWing.rotation.clone() : null;
  const baseLeftArmRot = rig.leftArm ? rig.leftArm.rotation.clone() : null;
  const baseRightArmRot = rig.rightArm ? rig.rightArm.rotation.clone() : null;
  const baseLegRots = (rig.legs ?? []).map((l) => l.rotation.clone());

  let animState: CreatureAnimState = 'idle';
  let attackTimer = 0;
  let hitTimer = 0;
  let faintProgress = 0;
  let evolveTime = 0;
  let manualGlowWhite = 0;
  let lastAppliedGlow = 0;
  let disposed = false;

  const setAnim = (state: CreatureAnimState): void => {
    animState = state;
    if (state === 'attack') {
      attackTimer = ATTACK_DURATION;
    } else if (state === 'hit') {
      hitTimer = HIT_DURATION;
    } else if (state !== 'faint') {
      faintProgress = 0;
    }
    if (state !== 'evolve') {
      evolveTime = 0;
    }
  };

  const triggerAttack = (): void => {
    attackTimer = ATTACK_DURATION;
  };

  const triggerHit = (): void => {
    hitTimer = HIT_DURATION;
  };

  const setGlowWhite = (amount: number): void => {
    manualGlowWhite = Math.max(0, Math.min(1, amount));
    if (hitTimer <= 0) {
      applyGlowWhite(glowEntries, manualGlowWhite);
      lastAppliedGlow = manualGlowWhite;
    }
  };

  const update = (dt: number, elapsed: number): void => {
    if (disposed) return;
    const safeDt = Math.min(Math.max(dt, 0), 0.1);

    // Advance one-shot timers
    let attackProgress = 0;
    if (attackTimer > 0) {
      attackTimer = Math.max(0, attackTimer - safeDt);
      attackProgress = 1 - attackTimer / ATTACK_DURATION;
      if (attackTimer === 0 && animState === 'attack') {
        animState = 'idle';
      }
    }

    let hitProgress = 0;
    let hitFlashWhite = 0;
    if (hitTimer > 0) {
      hitTimer = Math.max(0, hitTimer - safeDt);
      hitProgress = 1 - hitTimer / HIT_DURATION;
      // Crisp double-pulse white hit flash
      hitFlashWhite =
        hitProgress < 0.25
          ? 0.92
          : hitProgress < 0.45
            ? 0.25
            : hitProgress < 0.68
              ? 0.78
              : Math.max(0, (1 - hitProgress) * 1.4);
      if (hitTimer === 0 && animState === 'hit') {
        animState = 'idle';
      }
    }

    // Reset rigRoot transform before composing state + one-shot impulses
    let posX = 0;
    let posY = rig.baseHoverY ?? 0;
    let posZ = 0;
    let rotX = 0;
    let rotY = 0;
    let rotZ = 0;
    let scaleX = 1;
    let scaleY = 1;
    let scaleZ = 1;

    // 1. Base animation state
    if (animState === 'faint') {
      faintProgress = Math.min(1, faintProgress + safeDt / FAINT_DURATION);
      const ease = faintProgress * faintProgress;
      posY -= ease * 0.42;
      rotX += ease * 0.95;
      rotZ += ease * 0.48;
      const shrink = Math.max(0.02, 1 - ease * 0.94);
      scaleX = shrink;
      scaleY = shrink * (1 - ease * 0.35);
      scaleZ = shrink;
    } else if (animState === 'evolve') {
      evolveTime += safeDt;
      const spinSpeed = 2.6 + Math.min(evolveTime * 2.2, 12);
      posY += 0.24 + Math.sin(elapsed * 6.5) * 0.08;
      rotY = (rigRoot.rotation.y + spinSpeed * safeDt) % (Math.PI * 2);
      const pulse = 1 + Math.sin(elapsed * 16) * 0.06;
      scaleX = pulse;
      scaleY = 1 / Math.sqrt(pulse);
      scaleZ = pulse;
    } else if (animState === 'celebrate') {
      const hopPhase = Math.abs(Math.sin(elapsed * 7.2));
      posY += hopPhase * 0.36;
      rotZ += Math.sin(elapsed * 7.2) * 0.14;
      scaleY = 0.92 + hopPhase * 0.16;
      scaleX = 1.05 - hopPhase * 0.07;
      scaleZ = 1.05 - hopPhase * 0.07;
    } else if (animState === 'walk') {
      const stride = Math.sin(elapsed * 9.5);
      posY += Math.abs(stride) * 0.095;
      rotZ += stride * 0.075;
      rotX += 0.06;
    } else {
      // Lively idle breathing + subtle grounded bob
      const breath = Math.sin(elapsed * 2.9);
      scaleY = 1 + breath * 0.032;
      scaleX = 1 - breath * 0.018;
      scaleZ = 1 - breath * 0.018;
      posY += Math.max(0, breath) * 0.022;
    }

    // 2. Snappy forward attack lunge overlay
    if (attackProgress > 0 && animState !== 'faint') {
      if (attackProgress < 0.26) {
        // Quick wind-up crouch
        const t = attackProgress / 0.26;
        posZ -= t * 0.2;
        rotX -= t * 0.14;
        scaleY *= 1 - t * 0.12;
        scaleZ *= 1 + t * 0.1;
      } else if (attackProgress < 0.62) {
        // Explosive forward strike lunge (+Z)
        const t = (attackProgress - 0.26) / 0.36;
        const burst = Math.sin(t * Math.PI);
        posZ += -0.2 * (1 - t) + burst * 0.72;
        posY += burst * 0.2;
        rotX += burst * 0.24;
        scaleZ *= 1 + burst * 0.16;
        scaleY *= 1 - burst * 0.08;
      } else {
        // Elastic spring settle
        const t = (attackProgress - 0.62) / 0.38;
        const settle = Math.sin(t * Math.PI) * (1 - t) * 0.1;
        posZ -= settle;
      }
    }

    // 3. Crisp hit recoil & rattle overlay
    if (hitProgress > 0 && animState !== 'faint') {
      const decay = 1 - hitProgress;
      const knock = Math.sin(Math.min(1, hitProgress * 2.2) * Math.PI) * 0.34;
      posZ -= knock;
      posX += Math.sin(hitProgress * Math.PI * 10) * 0.12 * decay;
      rotX -= knock * 0.72;
      rotZ += Math.sin(hitProgress * Math.PI * 8) * 0.18 * decay;
    }

    rigRoot.position.set(posX, posY, posZ);
    rigRoot.rotation.set(rotX, rotY, rotZ);
    rigRoot.scale.set(scaleX, scaleY, scaleZ);

    // 4. Articulated head, tail, limbs, and wings
    if (rig.head && baseHeadRot) {
      rig.head.rotation.x =
        baseHeadRot.x +
        Math.sin(elapsed * 2.4) * 0.045 +
        (animState === 'celebrate' ? -0.14 : 0) -
        (hitProgress > 0 ? Math.sin(hitProgress * Math.PI) * 0.22 : 0);
      rig.head.rotation.y = baseHeadRot.y + Math.sin(elapsed * 1.5) * 0.07;
    }

    if (rig.tail && baseTailRot) {
      const wagSpeed = animState === 'celebrate' ? 11 : animState === 'walk' ? 8 : 3.4;
      const wagAmp = animState === 'celebrate' ? 0.32 : 0.16;
      rig.tail.rotation.y = baseTailRot.y + Math.sin(elapsed * wagSpeed) * wagAmp;
    }

    if (rig.leftWing && rig.rightWing && baseLeftWingRot && baseRightWingRot) {
      const flapFreq = animState === 'celebrate' || attackProgress > 0 ? 13 : 4.2;
      const flapAmp = animState === 'celebrate' || attackProgress > 0 ? 0.42 : 0.18;
      const flap = Math.sin(elapsed * flapFreq) * flapAmp;
      rig.leftWing.rotation.y = baseLeftWingRot.y + flap;
      rig.rightWing.rotation.y = baseRightWingRot.y - flap;
      rig.leftWing.rotation.z = baseLeftWingRot.z + flap * 0.35;
      rig.rightWing.rotation.z = baseRightWingRot.z - flap * 0.35;
    }

    if (rig.leftArm && rig.rightArm && baseLeftArmRot && baseRightArmRot) {
      if (animState === 'celebrate') {
        const wave = Math.sin(elapsed * 10) * 0.42;
        rig.leftArm.rotation.x = baseLeftArmRot.x - 0.65 + wave;
        rig.rightArm.rotation.x = baseRightArmRot.x - 0.65 - wave;
      } else if (animState === 'walk') {
        const swing = Math.sin(elapsed * 9.5) * 0.38;
        rig.leftArm.rotation.x = baseLeftArmRot.x + swing;
        rig.rightArm.rotation.x = baseRightArmRot.x - swing;
      } else {
        const idleSwing = Math.sin(elapsed * 2.9) * 0.08;
        rig.leftArm.rotation.x = baseLeftArmRot.x + idleSwing - attackProgress * 0.45;
        rig.rightArm.rotation.x = baseRightArmRot.x + idleSwing - attackProgress * 0.45;
      }
    }

    if (rig.legs && rig.legs.length > 0) {
      const walkSwing = animState === 'walk' ? Math.sin(elapsed * 9.5) * 0.48 : 0;
      for (let i = 0; i < rig.legs.length; i++) {
        const sign = i % 2 === 0 ? 1 : -1;
        // Diagonal gait for quadrupeds (4 legs), alternating stride for bipeds (2 legs)
        const phaseSign = rig.legs.length === 4 && i >= 2 ? -sign : sign;
        rig.legs[i].rotation.x = baseLegRots[i].x + walkSwing * phaseSign;
      }
    }

    // 5. Run species-specific custom procedural animation (flames, bubbles, sparks, cannons, sway)
    if (rig.onAnimate) {
      rig.onAnimate({
        dt: safeDt,
        elapsed,
        state: animState,
        attackProgress,
        hitProgress,
      });
    }

    // 6. Keep contact shadow grounded cleanly at y = 0.02 and respond to height/fainting
    const heightShrink = Math.max(0.45, 1 - Math.max(0, rigRoot.position.y) * 0.32);
    const faintFade = animState === 'faint' ? Math.max(0.01, 1 - faintProgress * 0.92) : 1;
    shadowDisc.scale.set(
      baseShadowX * heightShrink * faintFade,
      baseShadowZ * heightShrink * faintFade,
      1
    );
    shadowDisc.position.set(rigRoot.position.x * species.scale, 0.02, rigRoot.position.z * species.scale);

    // 7. Apply combined white glow (evolution glow OR hit flash)
    const targetGlow = Math.max(manualGlowWhite, hitFlashWhite);
    if (Math.abs(targetGlow - lastAppliedGlow) > 0.004 || targetGlow === 0 && lastAppliedGlow !== 0) {
      applyGlowWhite(glowEntries, targetGlow);
      lastAppliedGlow = targetGlow;
    }
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    disposeObject3D(group);
  };

  // Bake static sculpted parts into a few meshes per animated pivot (see staticBatch.ts).
  {
    const explicit = [rigRoot, rig.head, rig.tail, rig.leftWing, rig.rightWing, rig.leftArm, rig.rightArm, ...(rig.legs ?? []), shadowDisc]
      .filter((o): o is THREE.Object3D => !!o);
    batchRigidModel(
      group,
      (sample) => {
        const states: CreatureAnimState[] = ['idle', 'walk', 'attack', 'hit', 'celebrate', 'faint', 'evolve'];
        let t = 2.3;
        for (const state of states) {
          setAnim(state);
          for (let i = 0; i < 8; i++) {
            t += 0.173;
            update(1 / 20, t);
            sample();
          }
        }
        setAnim('idle');
        attackTimer = 0;
        hitTimer = 0;
        faintProgress = 0;
        evolveTime = 0;
        rigRoot.rotation.set(0, 0, 0);
        update(1 / 60, 0);
      },
      explicit
    );
  }

  return {
    group,
    speciesId: species.id,
    setAnim,
    triggerAttack,
    triggerHit,
    setGlowWhite,
    update,
    dispose,
  };
}

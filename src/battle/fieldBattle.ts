import * as THREE from 'three';
import { getEvolutionFamily, getSpecies, isRareFamily } from '../data/creatures';
import { getMove } from '../data/moves';
import { battleLine, type BattleMoment } from '../data/talks';
import { ITEMS } from '../data/items';
import { disposeObject3D } from '../models/materials';
import { gameStore } from '../state/gameStore';
import {
  calculateCatchChecks,
  calculateDamage,
  calculateXpReward,
  getEffectiveSpeed,
  useFieldHealingItem,
} from '../systems';
import type {
  AudioEngineAPI,
  BattleContext,
  CreatureInstance,
  CreatureModelHandle,
  EffectKind,
  ItemId,
  MoveDefinition,
  TimedEffect,
} from '../types/game';
import type { BattleResult, ModelsAndVfxContract, OverworldController } from '../types/modules';
import { getGroundHeight } from '../world/terrain';
import { fitFieldModel } from '../world/wildlife';
import { TYPE_COLORS } from '../data/typesChart';
import { DETAIL_IN_BATTLE, REALISTIC } from '../rendering/quality';
import { cries } from '../audio/cries';
import { dressEnergy, Energy, energyCard, energyMaterial } from '../vfx/realEnergy';
import { SIGNATURE_IMPACT_TIME } from '../vfx/signature';
import { canEvolve, cooldown, effectsOf, isForSelf, range, techniques } from './fieldRules';
import type { Passive } from '../data/skills';
import { openPicks, passiveOf } from '../systems/skills';
import { ATTACKERS_AT_ONCE, STYLE_MOVES, TEAM_ON_FIELD } from '../systems/trainerTeams';
import { createCommandBar, type FieldTagView } from './fieldHud';
import { BURST_MAX, SIGNATURE_RADIUS, SIGNATURE_RANGE, signatureMove, signatureName } from './signature';

const V = THREE.Vector3;
const name = (m: CreatureInstance) => m.nickname ?? getSpecies(m.speciesId).name;
const center = (p: THREE.Vector3) => p.clone().add(new V(0, 0.78, 0));
const ground = (x: number, z: number) => new V(x, getGroundHeight(x, z), z);
const remove = (model: CreatureModelHandle) => {
  model.group.removeFromParent();
  model.dispose();
};

interface Fighter {
  mon: CreatureInstance;
  model: CreatureModelHandle;
  baseScale: number;
  spawnAnim: number; // 0..1 elastic pop-out from Bond Seed
  pos: THREE.Vector3;
  ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** Boosts, weakenings and wounds that wear off. */
  effects: Lasting[];
  /** What its skill cards give it all the time. */
  always: Passive;
  /** After a stop it cannot be stopped again for a while (clock time). */
  steadyUntil: number;
  /** Small amounts of healing add up here until they make a whole point. */
  mending: number;
  /** Two rings on the ground that run down with the time of its boosts and its troubles. */
  timers: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[];
  moves: MoveDefinition[];
  ready: number[];
  next: number;
  evadeAt: number;
  dodgeUntil: number;
  side: number;
  order: number | null;
  orderAt: number;
  cast: {
    move: MoveDefinition;
    index: number;
    target: Fighter;
    aim: THREE.Vector3;
    hit: number;
    lock: number; // seconds before impact at which the aim point stops tracking the target
    fired: boolean;
    leapFrom: THREE.Vector3 | null;
    signature: boolean;
  } | null;
  face: number;
  dashUntil: number;
  dashReady: number;
  dashX: number;
  dashZ: number;
  knockX: number;
  knockZ: number;
  counter: boolean;
  chase: number;
  /** Signature meter, 0..BURST_MAX. Fills by landing and taking hits and by perfect dodges. */
  burst: number;
  /** Body language: smoothed velocity and the springs that lean, roll and squash the body. */
  dyn: BodyDyn;
  /** Fighters that decide for themselves: the one they are after, for a few seconds at a time. */
  quarry: Fighter | null;
  quarryUntil: number;
}

interface Lasting {
  kind: EffectKind;
  amount: number;
  seconds: number;
  /** Seconds of fighting that are left: it stands still during cut-ins and pauses. */
  left: number;
}

/** A further strike of a move that hits more than once. */
interface Volley {
  f: Fighter;
  target: Fighter;
  move: MoveDefinition;
  /** Seconds until it lands. */
  left: number;
  aim: THREE.Vector3;
  shown: boolean;
}

interface BodyDyn {
  px: number;
  pz: number;
  py: number;
  vx: number;
  vz: number;
  face: number;
  pitch: number;
  pitchV: number;
  roll: number;
  rollV: number;
  squash: number;
  squashV: number;
  /** 1 for a starter-sized creature, more for the big ones: heavy bodies sway less and slower. */
  bulk: number;
  dustAt: number;
  airborne: boolean;
}

const newDyn = (pos: THREE.Vector3, face: number, bulk: number): BodyDyn => ({
  px: pos.x,
  pz: pos.z,
  py: pos.y,
  vx: 0,
  vz: 0,
  face,
  pitch: 0,
  pitchV: 0,
  roll: 0,
  rollV: 0,
  squash: 0,
  squashV: 0,
  bulk,
  dustAt: 0,
  airborne: false,
});
const bulkOf = (speciesId: string) => Math.max(0.8, getSpecies(speciesId).scale ?? 1);

// --- Action-battle tuning ---
const BATTLE_SCALE = 1.28;
const HIT_RADIUS = 1.45; // an attack lands if its target is still this close to the aim point
const DASH_TIME = 0.22;
const DASH_SPEED = 13.5;
const DASH_IFRAMES = 0.34;
const DASH_COOLDOWN = 0.95;
const ARENA_RADIUS = 11.5;
/** Seconds between the strikes of one move, and from the shot to the hit. */
const VOLLEY_GAP = 0.16;
const SHOT_TIME = 0.38;
/** Nobody can be stopped twice within this time. */
const STEADY_TIME = 6;
/** Boosts that are shared reach partners this close. */
const SHARE_RADIUS = 6;
const TIMER_STEPS = 48;
const TIMER_WIDTH = REALISTIC ? 0.025 : 0.045;
const EFFECT_WORDS: Record<EffectKind, [good: string, bad: string]> = {
  power: ['Stronger', 'Weaker'],
  guard: ['Protected', 'Exposed'],
  speed: ['Faster', 'Slowed'],
  thorns: ['Thorny', 'Thorny'],
  mend: ['Mending', 'Mending'],
  burn: ['Burning', 'Burning'],
  poison: ['Poisoned', 'Poisoned'],
  mark: ['Marked', 'Marked'],
  stun: ['Stunned', 'Stunned'],
};
const TROUBLE: EffectKind[] = ['burn', 'poison', 'mark', 'stun'];
const isTrouble = (e: { kind: EffectKind; amount: number }) => e.amount < 0 || TROUBLE.includes(e.kind);
const ENEMY_LOCK = 0.42;
const ALLY_LOCK = 0.12;
// Signature moves: a cut-in holds the fight, then the set piece plays out
const ALLY_CUTIN = 0.95;
const ENEMY_CUTIN = 0.75;
const ENEMY_SIGNATURE_WINDUP = 1.3;
const INTRO_TIME = 1.3;
// Evolution ceremony: light gathers, the new form breaks out, then a result card waits for the player
const EVO_CHARGE = 3.2;
const EVO_REVEAL = 1.7;
const EVO_CARD_MAX = 12;

interface EvolutionScene {
  f: Fighter;
  from: string;
  to: string;
  stage: 'charge' | 'reveal' | 'card' | 'pick';
  /** Seconds into the current stage. */
  t: number;
  cocoon: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  before: { hp: number; atk: number; def: number; spd: number };
  movesBefore: string[];
  /** Height of the creature and of its middle above the ground, so the camera can frame any size. */
  height: number;
  mid: number;
}

interface SummonThrow {
  orb: THREE.Group;
  from: THREE.Vector3;
  to: THREE.Vector3;
  startAt: number;
  duration: number;
  launched: boolean;
  onLand: () => void;
}

interface BurstFlash {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  elapsed: number;
  duration: number;
}

export function createFieldBattle(
  world: OverworldController,
  models: ModelsAndVfxContract,
  audio: AudioEngineAPI,
  root: HTMLElement,
  makeHud = createCommandBar
) {
  const { scene, field } = world;
  const fx = new models.BattleVfxManager(scene);
  const ringGeo = REALISTIC ? energyCard : new THREE.RingGeometry(0.56, 0.62, 40);
  const burstGeo = REALISTIC ? energyCard : new THREE.SphereGeometry(0.65, 16, 12);
  /** Computers: the marks are drawn as light on the ground; their line stands at 0.86 of the card. */
  const markLook = (radius: number, shape?: { value: number }) => ({ kind: Energy.Mark, size: radius / 0.86, power: 1.15, light: false, lift: 0.16, shape });
  const warnRingGeo = REALISTIC ? energyCard : new THREE.RingGeometry(HIT_RADIUS - 0.09, HIT_RADIUS, 56);
  const warnFillGeo = new THREE.CircleGeometry(HIT_RADIUS, 40);

  // Enemy attack telegraph: the outer ring is the real blast radius, the disc fills up until impact.
  // One for each opponent that may attack at the same time, and one more for a move that only weakens.
  const warnings = Array.from({ length: TEAM_ON_FIELD }, () => {
    const filled = { value: 0 };
    const group = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff9a3c,
      transparent: true,
      opacity: 0.95,
      depthTest: REALISTIC, // on computers it lies on the ground, under whoever stands in it
      depthWrite: false,
    });
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0xff5a3c,
      transparent: true,
      opacity: 0.3,
      depthTest: false,
      depthWrite: false,
    });
    if (REALISTIC) dressEnergy(ringMat, markLook(HIT_RADIUS, filled));
    const ring = new THREE.Mesh(warnRingGeo, ringMat);
    const fill = new THREE.Mesh(warnFillGeo, fillMat);
    ring.renderOrder = 10;
    fill.renderOrder = 9;
    fill.visible = !REALISTIC; // there the ring card fills itself
    group.add(fill, ring);
    group.rotation.x = -Math.PI / 2;
    group.visible = false;
    scene.add(group);
    return { group, ringMat, fill, fillMat, filled };
  });
  const hideWarnings = () => warnings.forEach((w) => (w.group.visible = false));

  let ctx: BattleContext;
  let finish: ((result: BattleResult) => void) | null = null;
  let allies: Fighter[] = [];
  let selected: Fighter | null = null;
  /** Everybody on the other side, and the one the player is aiming at. */
  let foes: Fighter[] = [];
  let foe: Fighter | null = null;
  const pendingThrows: SummonThrow[] = [];
  const pendingDeployUids = new Set<string>();
  const pendingFoes = new Set<string>();
  const burstFlashes: BurstFlash[] = [];

  let clock = 0;
  let paused = false;
  let itemReady = 0;
  let freeze = 0;
  let notice = '';
  let noticeUntil = 0;
  let phase: 'fight' | 'faint' | 'capture' | 'end' | 'evolve' = 'fight';
  let until = 0;
  let outcome: BattleResult['outcome'] = 'run';
  let orb: THREE.Group | null = null;
  let caught = false;
  let shakes = 0;
  let shakeIndex = 0;
  let evo: EvolutionScene | null = null;

  // Drama state: slow motion, signature cut-in, the fighter acting alone, and camera beats
  let slowLeft = 0;
  let slowScale = 1;
  let sigHold: { f: Fighter; target: Fighter; left: number } | null = null;
  let solo: Fighter | null = null;
  let fainting: Fighter | null = null;
  /** Computers: when the beaten body comes down. */
  let thudAt = Infinity;
  let orbLanded = false;
  let introUntil = 0;
  /** When each trainer may call out the next attack. */
  const nextCall = { foe: 0, hero: 0 };
  let introLength = INTRO_TIME;
  let cineSpin = 0;
  const cine = { at: new V(), dist: 4, pitch: 0.3, yaw: 0, fov: 50, lift: 0, face: undefined as number | undefined };

  let volleys: Volley[] = [];
  /** Who has already got up again in this battle. */
  const risen = new Set<string>();

  const memory = new Map<string, { ready: number[]; next: number; evadeAt: number; burst: number }>();
  const party = () => gameStore.getState().party;
  /** Until then nobody talks over what was just said. */
  let sayHeld = 0;
  const say = (text: string, seconds = 1.6) => {
    if (clock < sayHeld) return;
    notice = text;
    noticeUntil = clock + seconds;
  };
  // --- The trainer on the other side talks during the battle, now and then
  let barkAt = 0;
  let quietUntil = 0;
  let barkMoment: BattleMoment | null = null;
  const bark = (moment: BattleMoment, wait = 0) => {
    if (ctx.kind === 'wild' || !ctx.trainerName || ctx.trainerName === 'Practice') return;
    const matters = moment === 'start' || moment === 'last';
    if (!matters && (barkMoment || clock < quietUntil)) return;
    barkMoment = moment;
    barkAt = clock + wait;
  };
  const sayBark = () => {
    if (!barkMoment || clock < barkAt || phase === 'evolve') return;
    const line = battleLine(ctx.trainerName ?? '', barkMoment);
    barkMoment = null;
    quietUntil = clock + 9;
    if (line) hud.bark?.(ctx.trainerName ?? '', line);
  };
  const all = (): Fighter[] => [...allies, ...foes];
  const isFoe = (f: Fighter) => foes.includes(f);
  const onField = () => ctx.onField ?? 1;
  const isPractice = () => ctx.trainerName === 'Practice';
  /** Battles between trainers are fair: no side has more than three on the field. */
  const mayField = () => (ctx.kind === 'wild' ? 6 : TEAM_ON_FIELD);
  const reserves = () => ctx.enemyParty.filter((m) => m.currentHp > 0 && !pendingFoes.has(m.uid) && !foes.some((f) => f.mon === m));
  const aimAt = (f: Fighter | null) => {
    foe = f;
    if (f) ctx.enemyActiveIndex = ctx.enemyParty.indexOf(f.mon);
  };
  const nearestFoe = (from: THREE.Vector3) => foes.filter((f) => f.mon.currentHp > 0).sort((a, b) => a.pos.distanceTo(from) - b.pos.distanceTo(from))[0] ?? null;

  function spawnFlash(pos: THREE.Vector3, colorHex = 0xfff3cc) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(1.25),
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    if (REALISTIC) dressEnergy(mat, { kind: Energy.Flash, size: 1.5, power: 2 });
    const mesh = new THREE.Mesh(burstGeo, mat);
    mesh.position.copy(center(pos));
    mesh.scale.setScalar(0.35);
    scene.add(mesh);
    burstFlashes.push({ mesh, elapsed: 0, duration: 0.32 });
  }

  function clearThrowsAndFlashes() {
    while (pendingThrows.length) {
      const t = pendingThrows.pop()!;
      t.orb.removeFromParent();
      disposeObject3D(t.orb);
    }
    pendingDeployUids.clear();
    pendingFoes.clear();
    while (burstFlashes.length) {
      const b = burstFlashes.pop()!;
      b.mesh.removeFromParent();
      b.mesh.material.dispose();
    }
  }

  function vacant(preferred: THREE.Vector3, others: Fighter[]) {
    const valid = (p: THREE.Vector3) =>
      field.free(p.x, p.z) &&
      p.distanceTo(field.player) > 1.1 &&
      others.every((f) => f.pos.distanceTo(p) > 1.45);
    if (valid(preferred)) return preferred.clone();
    for (let r = 1.8; r <= 8.5; r += 0.65) {
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        const p = ground(preferred.x + Math.sin(a) * r, preferred.z + Math.cos(a) * r);
        if (valid(p)) return p;
      }
    }
    return preferred.clone();
  }

  function pickAllyLandingPos(others: Fighter[]): THREE.Vector3 {
    const enemyPos = foe ? foe.pos : field.player.clone().add(new V(0, 0, -4));
    const opponent = field.npcEmote && ctx.trainerId ? field.getNpcPos(ctx.trainerId) : null;
    if (!foe && opponent) {
      // the foe is still in the air: it will land a few steps in front of its trainer
      const way = Math.max(0.1, Math.hypot(opponent.x - field.player.x, opponent.z - field.player.z));
      enemyPos.copy(field.player).lerp(opponent, Math.max(0.2, 1 - 2.8 / way));
    }
    const dx = enemyPos.x - field.player.x;
    const dz = enemyPos.z - field.player.z;
    const dist = Math.hypot(dx, dz) || 1;
    const baseAngle = Math.atan2(dx, dz);
    // Spread up to 6 partners naturally in a heroic arc between Hero and enemy
    const fanOffsets = [0, -0.58, 0.58, -1.12, 1.12, -1.55, 1.55];
    const slotIdx = Math.min(allies.length + pendingThrows.length, fanOffsets.length - 1);
    // Duels on computers stand close together: the first two partners take their places beside the hero,
    // so the low camera behind them sees hero, foe and opponent side by side (it swings to the left,
    // hence the hero's left first)
    if (opponent && slotIdx < 2 && dist < 5.4) {
      const fx = dx / dist, fz = dz / dist;
      const clear = [-1, 1].map((side) => ground(field.player.x + fx * 0.5 + fz * 2.3 * side, field.player.z + fz * 0.5 - fx * 2.3 * side))
        .filter((p) => field.free(p.x, p.z) && field.free(p.x - fx * 1.5, p.z - fz * 1.5) && others.every((f) => f.pos.distanceTo(p) > 1.45));
      if (clear.length) return clear[0];
    }
    const angle = baseAngle + fanOffsets[slotIdx];
    const landDist = Math.min(Math.max(3.1, dist * 0.55), 5.0);
    const preferred = ground(
      field.player.x + Math.sin(angle) * landDist,
      field.player.z + Math.cos(angle) * landDist
    );
    return vacant(preferred, others);
  }

  /** Computers and phones alike: a thin line on the ground, drawn only while something is running. */
  function timerRing(color: number, radius: number) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(radius - TIMER_WIDTH, radius + TIMER_WIDTH, TIMER_STEPS, 1, Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthTest: REALISTIC, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 10;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  }

  function spawn(
    mon: CreatureInstance,
    existing: CreatureModelHandle | null,
    others: Fighter[],
    preferredPos?: THREE.Vector3,
    animatePop = false
  ): Fighter {
    const model = existing ?? models.createCreatureModel(mon.speciesId);
    if (!existing) fitFieldModel(model); // a roaming wild creature is already fitted
    model.group.scale.multiplyScalar(BATTLE_SCALE); // fighters read a little larger than roamers
    const baseScale = model.group.scale.x;
    scene.add(model.group);
    model.group.visible = true;
    const pos = model.group.position;
    if (existing) {
      pos.copy(vacant(pos, others));
    } else {
      pos.copy(vacant(preferredPos ?? field.player, others));
    }
    if (animatePop) {
      model.group.scale.setScalar(baseScale * 0.14);
      model.setGlowWhite(1);
    }
    const ring = new THREE.Mesh(
      ringGeo,
      REALISTIC
        ? energyMaterial(0xffffff, markLook(0.59))
        : new THREE.MeshBasicMaterial({
            transparent: true,
            opacity: 0.95,
            depthWrite: false,
            depthTest: false,
          })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.renderOrder = 9;
    scene.add(ring);
    const old = memory.get(mon.uid);
    return {
      mon,
      model,
      baseScale,
      spawnAnim: animatePop ? 0 : 1,
      pos,
      ring,
      effects: [],
      always: passiveOf(mon),
      steadyUntil: 0,
      mending: 0,
      timers: [timerRing(0x43e08a, 0.8), timerRing(0xc77bff, 0.92)],
      moves: techniques(mon),
      ready: old?.ready ?? [0, 0, 0, 0],
      next: Math.max(clock + 0.5, old?.next ?? 0),
      evadeAt: old?.evadeAt ?? clock + 1,
      dodgeUntil: 0,
      side: 1,
      order: null,
      orderAt: 0,
      cast: null,
      face: model.group.rotation.y,
      dashUntil: 0,
      dashReady: 0,
      dashX: 0,
      dashZ: 0,
      knockX: 0,
      knockZ: 0,
      counter: false,
      chase: 0,
      burst: old?.burst ?? 0,
      dyn: newDyn(pos, model.group.rotation.y, bulkOf(mon.speciesId)),
      quarry: null,
      quarryUntil: 0,
    };
  }

  const gazeAt = new THREE.Vector3();
  function retire(f: Fighter, withRecallFlash = false) {
    if (withRecallFlash) {
      spawnFlash(f.pos, 0xff5555);
    }
    memory.set(f.mon.uid, { ready: f.ready, next: f.next, evadeAt: f.evadeAt, burst: f.burst });
    remove(f.model);
    f.ring.removeFromParent();
    f.ring.material.dispose();
    for (const t of f.timers) {
      t.removeFromParent();
      t.geometry.dispose();
      t.material.dispose();
    }
  }

  function select(f: Fighter) {
    if (selected !== f) f.order = null;
    selected = f;
    ctx.playerActiveIndex = party().indexOf(f.mon);
  }

  function queueBallThrow(
    from: THREE.Vector3,
    to: THREE.Vector3,
    delay: number,
    onLand: () => void
  ) {
    const ball = models.createCaptureOrbModel('capture-orb');
    ball.scale.setScalar(0.32);
    ball.position.copy(from);
    ball.visible = delay <= 0;
    scene.add(ball);
    pendingThrows.push({
      orb: ball,
      from: from.clone(),
      to: to.clone(),
      startAt: clock + delay,
      duration: 0.36,
      launched: false,
      onLand,
    });
  }

  function deploy(index: number, control: boolean, staggerDelay = 0) {
    const mon = party()[index];
    if (!mon?.currentHp) return;
    const existingAlly = allies.find((a) => a.mon === mon);
    if (existingAlly) {
      if (control) select(existingAlly);
      return;
    }
    if (pendingDeployUids.has(mon.uid)) return;
    pendingDeployUids.add(mon.uid);

    const landPos = pickAllyLandingPos(all());
    field.facePlayerToward(landPos.x, landPos.z);
    const origin = field.getThrowOrigin();
    getReady(mon);
    say(`Go, ${name(mon)}!`, 1.2);

    queueBallThrow(origin, landPos, staggerDelay, () => {
      pendingDeployUids.delete(mon.uid);
      if (!finish || mon.currentHp <= 0 || allies.some((a) => a.mon === mon)) return;
      const fighter = spawn(mon, null, all(), landPos, true);
      if (foe) {
        fighter.model.group.rotation.y = Math.atan2(
          foe.pos.x - fighter.pos.x,
          foe.pos.z - fighter.pos.z
        );
      }
      allies.push(fighter);
      spawnFlash(fighter.pos, 0xfff0c0);
      field.dust?.(fighter.pos.x, fighter.pos.z, 5, 1.3);
      audio.playSfx('orb-absorb');
      cries.on?.cry(mon.speciesId, 'call', fighter.pos, 0.22);
      if (control || !selected) select(fighter);
      paint();
    });
  }

  const freeHands = () => mayField() - allies.length - pendingDeployUids.size;

  /** The player meets a team with a team: as many partners step in as there are opponents. */
  function answer(delay = 0) {
    party().forEach((mon, i) => {
      if (allies.length + pendingDeployUids.size >= onField() || mon.currentHp <= 0) return;
      if (allies.some((a) => a.mon === mon) || pendingDeployUids.has(mon.uid)) return;
      deploy(i, false, delay);
      delay += 0.2;
    });
  }

  /** Computers: its voice and the sounds of its attacks are fetched while the seed is still in the air. */
  function getReady(mon: CreatureInstance) {
    cries.on?.ready(mon.speciesId, [...techniques(mon), signatureMove(mon, false)]);
  }

  /** Where the next opponent lands: in front of its trainer, or a few steps to a side that is still free. */
  const foeSpots: THREE.Vector3[] = [];
  function summonEnemy(enemyMon: CreatureInstance, wildModel: CreatureModelHandle | null, delay = 0) {
    getReady(enemyMon);
    if (wildModel) {
      // Wild monster is ALREADY standing right there live in the 3D overworld!
      const wildOne = spawn(enemyMon, wildModel, allies, undefined, false);
      foes.push(wildOne);
      aimAt(wildOne);
      announceEnemy(wildOne);
      return;
    }

    // Trainer / Rival / Hall Warden physically throws their 3D Bond Seed onto the grass!
    const trainerOrigin =
      (ctx.trainerId ? field.getNpcPos(ctx.trainerId) : null) ??
      field.player.clone().add(new V(0, 1.15, -5.2));
    const dx = field.player.x - trainerOrigin.x;
    const dz = field.player.z - trainerOrigin.z;
    const dist = Math.hypot(dx, dz) || 1;
    const landDist = Math.min(2.8, Math.max(1.8, dist * 0.45));
    const spot = (side: number) =>
      ground(
        trainerOrigin.x + (dx / dist) * (landDist - Math.abs(side) * 0.35) + (dz / dist) * side,
        trainerOrigin.z + (dz / dist) * (landDist - Math.abs(side) * 0.35) - (dx / dist) * side
      );
    const taken = [...foes.map((f) => f.pos), ...foeSpots];
    const side = [0, -2.5, 2.5].find((x) => taken.every((p) => p.distanceTo(spot(x)) > 1.6)) ?? 0;
    const enemyLand = vacant(spot(side), all());
    foeSpots.push(enemyLand);
    pendingFoes.add(enemyMon.uid);

    if (ctx.trainerId && !delay) field.npcEmote?.(ctx.trainerId, 'throw');
    queueBallThrow(trainerOrigin, enemyLand, (field.npcEmote ? 0.42 : 0.05) + delay, () => {
      pendingFoes.delete(enemyMon.uid);
      foeSpots.splice(foeSpots.indexOf(enemyLand), 1);
      if (!finish) return;
      const came = spawn(enemyMon, null, all(), enemyLand, true);
      came.model.group.rotation.y = Math.atan2(field.player.x - came.pos.x, field.player.z - came.pos.z);
      if (ctx.style) {
        // the manner of its trainer: one more move, in the place of a common one
        const at = came.moves.length < 4 ? came.moves.length : came.moves.reduce((low, m, i) => (m.power < came.moves[low].power ? i : low), 0);
        came.moves[at] = STYLE_MOVES[ctx.style];
      }
      foes.push(came);
      if (!foe) aimAt(came);
      spawnFlash(came.pos, 0xff8a70);
      field.dust?.(came.pos.x, came.pos.z, 5, 1.3);
      audio.playSfx('orb-absorb');
      announceEnemy(came);
      paint();
    });
  }

  /** Fills the other side up to the number its trainer fights with. */
  function summonReserves() {
    let delay = 0;
    let coming = 0;
    for (const mon of reserves().slice(0, Math.max(0, onField() - foes.length - pendingFoes.size))) {
      summonEnemy(mon, null, delay);
      delay += 0.3;
      coming++;
    }
    return coming;
  }

  function announceEnemy(f: Fighter) {
    gameStore.registerSeen(f.mon.speciesId);
    f.next = clock + 2.2 + (foes.length - 1) * 0.7;
    cries.on?.cry(f.mon.speciesId, 'war', f.pos, 0.25);
    const rareOne = ctx.kind === 'wild' && isRareFamily(f.mon.speciesId);
    if (rareOne) {
      say('A rare one! Go gently, and offer it a Bond Seed.', 6);
      sayHeld = clock + 0.8;
    } else say((ctx.trainerName ?? 'Wild') + ' · ' + name(f.mon) + ' joined the battle!', 2);
    if (!isPractice() && f === foe) {
      // Opening beat: the camera swings in on the opponent under a title card
      const first = ctx.enemyParty.every((m) => m.currentHp > 0) && clock < 1.5;
      introLength = first ? INTRO_TIME : 0.9;
      introUntil = clock + introLength;
      if (first) bark('start', introLength);
      hud.title?.(
        rareOne ? 'A rare one appears' : ctx.kind === 'wild' ? 'A wild creature appears' : `${ctx.trainerName ?? 'Opponent'} sends out`,
        name(f.mon),
        rareOne ? '#ffcf4d' : TYPE_COLORS[getSpecies(f.mon.speciesId).type]
      );
    }
  }

  function start(context: BattleContext): Promise<BattleResult> {
    if (finish) throw Error('Battle already active');
    ctx = context;
    clock = 0;
    barkMoment = null;
    quietUntil = 0;
    sayHeld = 0;
    itemReady = 0;
    freeze = 0;
    paused = false;
    phase = 'fight';
    evo = null;
    slowLeft = 0;
    sigHold = null;
    solo = null;
    fainting = null;
    thudAt = Infinity;
    orbLanded = false;
    nextCall.foe = nextCall.hero = 1.5;
    introUntil = 0;
    cineSpin = 0;
    memory.clear();
    risen.clear();
    volleys = [];
    clearThrowsAndFlashes();

    field.focus = field.player.clone();
    allies = [];
    selected = null;
    foes = [];
    foe = null;
    foeSpots.length = 0;

    // Recall walking buddy silently if it happened to be outside, so it bursts fresh from the thrown Bond Seed!
    const existingLead = field.takeLead();
    if (existingLead) remove(existingLead);

    const wildModel = ctx.kind === 'wild' ? field.takeWild() : null;
    if (ctx.kind === 'wild') summonEnemy(ctx.enemyParty[ctx.enemyActiveIndex], wildModel);
    else summonReserves();

    // Ensure valid starting healthy partner index
    if (!party()[ctx.playerActiveIndex]?.currentHp) {
      const healthyIdx = gameStore.getFirstHealthyPartyIndex();
      if (healthyIdx >= 0) ctx.playerActiveIndex = healthyIdx;
    }

    // Face the wild creature / trainer and physically hurl your Bond Seed LIVE!
    const lookTarget = wildModel
      ? wildModel.group.position
      : (ctx.trainerId ? field.getNpcPos(ctx.trainerId) : null) ??
        field.player.clone().add(new V(0, 0, -4));
    field.facePlayerToward(lookTarget.x, lookTarget.z);

    // computers: the hero's arm really throws, so the seed leaves a little later
    if (field.npcEmote) field.heroEmote?.('throw');
    gameStore.setActiveBattle(ctx);
    audio.playMusic(ctx.kind === 'wild' ? 'wild-battle' : 'trainer-battle');

    deploy(ctx.playerActiveIndex, true, field.npcEmote ? 0.42 : 0);
    answer((field.npcEmote ? 0.42 : 0) + 0.25);

    if (ctx.trainerName === 'Practice') {
      let stagger = 0.14;
      party().forEach((_, i) => {
        if (i !== ctx.playerActiveIndex) {
          deploy(i, false, stagger);
          stagger += 0.14;
        }
      });
      say('Practice · WASD moves your partner · Space dodges · 1–4 attacks · 5 signature when the meter is full!', 5);
    }

    return new Promise((resolve) => {
      finish = resolve;
      paint();
    });
  }

  function end(result: BattleResult['outcome'], message: string) {
    phase = 'end';
    outcome = result;
    sigHold = null;
    solo = null;
    cineSpin = 0;
    if (result === 'win' || result === 'caught') field.heroEmote?.('cheer');
    else if (result === 'lose') {
      field.heroEmote?.('slump');
      if (ctx.trainerId) field.npcEmote?.(ctx.trainerId, 'cheer');
    }
    until = clock + 1.65;
    say(message, 2);
    for (const f of all()) {
      f.cast = null;
      f.order = null;
    }
    hideWarnings();
    if (result === 'win' && selected?.mon.currentHp) cries.on?.cry(selected.mon.speciesId, 'cheer', selected.pos, 0.5);
    if (result === 'win') {
      gameStore.addCoins(ctx.rewardCoins);
      if (ctx.trainerId) gameStore.markTrainerDefeated(ctx.trainerId);
      if (ctx.badgeReward) gameStore.awardBadge(ctx.badgeReward);
      audio.playMusic('victory');
    }
  }

  function evolveOrFinish() {
    const mon =
      outcome === 'lose'
        ? undefined
        : party().find((m) => {
            const sp = getSpecies(m.speciesId);
            return sp.evolvesTo && canEvolve(m, sp.evolveLevel);
          });
    if (mon) {
      beginEvolution(mon);
      return;
    }
    clearThrowsAndFlashes();
    for (const f of all()) retire(f, false);
    allies = [];
    selected = null;
    foes = [];
    foe = null;
    fx.clear();
    hideWarnings();
    field.focus = null;
    field.target = null;
    field.lookAt = null;
    field.cine = null;
    field.spread = 0;
    gameStore.setPendingEvolution(null);
    gameStore.setActiveBattle(null);
    hud.hide();
    const done = finish!;
    finish = null;
    done({ outcome });
  }

  const smooth = (x: number) => {
    const t = Math.min(1, Math.max(0, x));
    return t * t * (3 - 2 * t);
  };

  const sizeBox = new THREE.Box3();
  function measure(f: Fighter) {
    const g = f.model.group;
    const shown = g.scale.x;
    g.scale.setScalar(f.baseScale);
    g.updateMatrixWorld(true);
    sizeBox.setFromObject(g);
    g.scale.setScalar(shown);
    const height = Math.max(1, sizeBox.max.y - sizeBox.min.y);
    return { height, mid: Math.max(0.6, (sizeBox.min.y + sizeBox.max.y) / 2 - f.pos.y) };
  }

  function beginEvolution(mon: CreatureInstance) {
    let ally = allies.find((a) => a.mon === mon);
    if (!ally) {
      ally = spawn(mon, null, all(), pickAllyLandingPos(all()), true);
      allies.push(ally);
    }
    const species = getSpecies(mon.speciesId);
    const cocoon = new THREE.Mesh(
      burstGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(TYPE_COLORS[species.type]).lerp(new THREE.Color(0xffffff), 0.45),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    if (REALISTIC) dressEnergy(cocoon.material, { kind: Energy.Flash, size: 1.15, power: 1.7 });
    cocoon.position.copy(center(ally.pos));
    cocoon.scale.setScalar(0.01);
    scene.add(cocoon);
    evo = {
      f: ally,
      from: mon.speciesId,
      to: species.evolvesTo!,
      stage: 'charge',
      t: 0,
      cocoon,
      before: { hp: mon.maxHp, atk: mon.stats.atk, def: mon.stats.def, spd: mon.stats.spd },
      movesBefore: mon.moves.map((m) => m.moveId),
      ...measure(ally),
    };
    if (species.evolvesTo) askDetail(species.evolvesTo);
    phase = 'evolve';
    cineSpin = 0;
    // The stage belongs to the evolving partner: a foe that is still around steps out of the picture
    for (const f of foes) f.model.group.visible = false;
    ally.cast = null;
    ally.order = null;
    ally.model.setAnim('evolve');
    cries.on?.ready(species.evolvesTo ?? mon.speciesId);
    audio.playMusic('evolution');
    audio.playSfx('burst-charge');
    fx.spawnEvolutionCharge(species.type, center(ally.pos), EVO_CHARGE);
    hud.evolveCaption?.(`Something is happening to ${name(mon)}!`, TYPE_COLORS[species.type]);
  }

  /** Phones: the foe and one partner fight in their detailed models, as soon as those have arrived. */
  function wearDetail() {
    const partner = allies.find((a) => a.model.group.userData.highDetail) ?? selected;
    const rival = foes.find((a) => a.model.group.userData.highDetail) ?? foe;
    const f = [rival, partner].find((f) => f && f.mon.currentHp > 0 && f.spawnAnim >= 1 && !f.cast && f.model.group.visible && models.fightDetailReady(f.model));
    if (!f) return;
    const old = f.model;
    const pos = f.pos.clone();
    f.model = models.inDetail(() => models.createCreatureModel(f.mon.speciesId));
    f.model.group.userData.highDetail = true; // whatever came of it, one try is enough
    fitFieldModel(f.model);
    f.model.group.scale.multiplyScalar(BATTLE_SCALE);
    f.baseScale = f.model.group.scale.x;
    f.pos = f.model.group.position;
    f.pos.copy(pos);
    f.model.group.rotation.copy(old.group.rotation);
    f.dyn = newDyn(f.pos, f.face, bulkOf(f.mon.speciesId));
    scene.add(f.model.group);
    remove(old);
  }
  /** Phones: someone new steps in; whoever is not fighting any more gives up their place in the memory. */
  function askDetail(speciesId: string) {
    if (!DETAIL_IN_BATTLE) return;
    void models.detailForFight([speciesId, ...all().filter((f) => f.mon.currentHp > 0 && f.model.group.userData.highDetail).map((f) => f.mon.speciesId)], 0);
  }

  /** The moment of change: swap the model inside the burst of light. */
  function revealEvolution() {
    const e = evo!;
    const f = e.f;
    const pos = f.pos.clone();
    gameStore.applyEvolution({ creatureUid: f.mon.uid, fromSpeciesId: e.from, toSpeciesId: e.to });
    remove(f.model);
    const changed = () => models.createCreatureModel(e.to);
    f.model = DETAIL_IN_BATTLE ? models.inDetail(changed) : changed();
    fitFieldModel(f.model);
    f.model.group.scale.multiplyScalar(BATTLE_SCALE);
    f.baseScale = f.model.group.scale.x;
    f.pos = f.model.group.position;
    f.pos.copy(pos);
    f.dyn = newDyn(f.pos, f.face, bulkOf(e.to));
    f.spawnAnim = 1;
    f.moves = techniques(f.mon);
    f.always = passiveOf(f.mon);
    // Show off towards the trainer
    f.face = Math.atan2(field.player.x - pos.x, field.player.z - pos.z);
    f.model.group.rotation.y = f.face;
    scene.add(f.model.group);
    Object.assign(e, measure(f));
    f.model.group.scale.setScalar(f.baseScale * 0.25);
    f.model.setGlowWhite(1);
    f.model.setAnim('celebrate');
    const type = getSpecies(e.to).type;
    fx.spawnEvolutionBurst(type, center(pos));
    hud.flash?.('#ffffff', 0.9);
    if (!cries.on?.body('change', pos)) audio.playSfx('burst-hit');
    audio.playSfx('level-up');
    field.heroEmote?.('cheer');
    cries.on?.cry(e.to, 'war', pos, 0.55);
    hud.evolveCaption?.(`${getSpecies(e.from).name} evolved into ${getSpecies(e.to).name}!`, TYPE_COLORS[type]);
    e.stage = 'reveal';
    e.t = 0;
  }

  function showEvolutionCard() {
    const e = evo!;
    const mon = e.f.mon;
    const sp = getSpecies(e.to);
    const family = getEvolutionFamily(e.to);
    const stage = family.findIndex((s) => s.id === e.to) + 1;
    const learned = mon.moves.map((m) => m.moveId).find((id) => !e.movesBefore.includes(id));
    hud.evolveCard?.({
      fromId: e.from,
      toId: e.to,
      fromName: getSpecies(e.from).name,
      toName: sp.name,
      kicker: `Evolution · Stage ${stage} of ${family.length} · Lv ${mon.level}`,
      color: TYPE_COLORS[sp.type],
      stats: [
        { label: 'HP', before: e.before.hp, after: mon.maxHp },
        { label: 'ATK', before: e.before.atk, after: mon.stats.atk },
        { label: 'DEF', before: e.before.def, after: mon.stats.def },
        { label: 'SPD', before: e.before.spd, after: mon.stats.spd },
      ],
      signature: signatureName(e.to),
      learned: learned ? getMove(learned).name : undefined,
      next: sp.evolvesTo && sp.evolveLevel ? `One more form awaits at level ${sp.evolveLevel}` : 'This is its final form',
    });
    e.stage = 'card';
    e.t = 0;
  }

  function finishEvolution() {
    const e = evo;
    if (!e) return;
    if (e.stage === 'card' && hud.skillChoice && openPicks(e.f.mon).length) {
      // the new form brings two picks; nothing is running, so the player can take all the time in the world
      e.stage = 'pick';
      hud.evolveClear?.();
      hud.skillChoice(e.f.mon, (picks) => {
        if (picks.length) {
          gameStore.pickSkills(e.f.mon, picks);
          e.f.moves = techniques(e.f.mon);
          e.f.always = passiveOf(e.f.mon);
          audio.playSfx('level-up');
        }
        paused = false;
        finishEvolution();
      });
      return;
    }
    e.cocoon.removeFromParent();
    e.cocoon.material.dispose();
    e.f.model.setGlowWhite(0);
    e.f.model.group.scale.setScalar(e.f.baseScale);
    hud.evolveClear?.();
    evo = null;
    cineSpin = 0;
    phase = 'end';
    until = clock + 0.35;
    audio.playMusic('victory');
  }

  function updateEvolution(dt: number) {
    const e = evo!;
    const f = e.f;
    e.t += dt;
    if (e.stage === 'charge') {
      const k = Math.min(1, e.t / EVO_CHARGE);
      f.model.setGlowWhite(Math.min(1, k * 1.8));
      // The creature draws in on itself while a cocoon of light closes around it
      if (f.spawnAnim >= 1) f.model.group.scale.setScalar(f.baseScale * (1 - 0.4 * smooth((k - 0.55) / 0.45)));
      const grow = smooth((k - 0.28) / 0.72);
      e.cocoon.position.copy(center(f.pos));
      e.cocoon.scale.setScalar((0.3 + 1.5 * grow) * (1 + 0.05 * Math.sin(clock * 24)));
      e.cocoon.material.opacity = 0.8 * grow;
      if (k >= 1) revealEvolution();
    } else if (e.stage === 'reveal') {
      const burst = Math.min(1, e.t / 0.4);
      e.cocoon.scale.setScalar(1.8 + 3.4 * burst);
      e.cocoon.material.opacity = 0.8 * (1 - burst);
      // The new form unfolds with a little overshoot
      const t = Math.min(1, e.t / 0.85);
      const pop = 1 + Math.pow(2, -9 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) * (t < 1 ? 1 : 0);
      f.model.group.scale.setScalar(f.baseScale * (0.25 + 0.75 * Math.max(0, pop)));
      f.model.setGlowWhite(Math.max(0, 1 - e.t / 1.15));
      if (e.t >= EVO_REVEAL) showEvolutionCard();
    } else if (e.stage === 'card' && e.t >= EVO_CARD_MAX) {
      finishEvolution();
    }
  }

  function faint(f: Fighter) {
    phase = 'faint';
    const lastOne = teamOf(f).length < 2;
    until = clock + (REALISTIC ? (lastOne ? 1.6 : 1.1) : 0.85); // there it falls, lies still and goes to dust
    // Finishing blow: a beat of slow motion while the camera closes in on the fallen creature
    fainting = f;
    volleys = [];
    sigHold = null;
    solo = null;
    slowLeft = Math.max(slowLeft, 0.55);
    slowScale = 0.3;
    hud.flash?.('#ffffff', 0.3);
    for (const actor of all()) {
      actor.cast = null;
      actor.order = null;
    }
    hideWarnings();
    f.model.setAnim('faint');
    if (!isFoe(f)) field.heroEmote?.('flinch');
    else if (ctx.trainerId) field.npcEmote?.(ctx.trainerId, ctx.enemyParty.some((m) => m.currentHp > 0) ? 'flinch' : 'slump');
    if (cries.on) {
      cries.on.cry(f.mon.speciesId, 'faint', f.pos, 0.06);
      thudAt = clock + 0.6;
    } else audio.playSfx('faint');
    say(`${name(f.mon)} fainted!`);
    if (!isFoe(f)) bark('proud', 0.7);
  }

  function afterFaint() {
    const beaten = foes.find((f) => !f.mon.currentHp);
    if (beaten) {
      // a team shares, but fighting side by side is worth more than taking turns
      const shares = ctx.kind === 'wild' ? allies.length : 1 + (allies.length - 1) * 0.5;
      const xp = Math.max(1, Math.round(calculateXpReward(beaten.mon, ctx.kind) / Math.max(1, shares)));
      const levels: string[] = [];
      for (const f of allies) {
        const { gains } = gameStore.grantXp(f.mon, xp);
        if (gains.length) levels.push(`${name(f.mon)} Lv.${f.mon.level}`);
      }
      if (levels.length) audio.playSfx('level-up');
      const reward =
        `+${xp} XP` +
        (allies.length > 1 ? ' each' : '') +
        (levels.length ? ` · ${levels.join(', ')}` : '');
      if (!ctx.enemyParty.some((m) => m.currentHp > 0)) {
        end('win', `Victory · ${reward} · +${ctx.rewardCoins} G`);
        return;
      }
      retire(beaten, true);
      foes = foes.filter((f) => f !== beaten);
      if (foe === beaten) aimAt(nearestFoe((selected ?? beaten).pos));
      const next = reserves()[0];
      if (summonReserves()) {
        if (!foe) askDetail(next.speciesId);
        bark(ctx.enemyParty.filter((m) => m.currentHp > 0).length === 1 ? 'last' : 'down', 1.2);
        say(`${reward} · Next: ${name(next)}`, 2.3);
      } else {
        if (foes.length === 1 && !pendingFoes.size) bark('last', 0.8);
        say(reward, 2);
      }
    } else {
      const down = allies.find((a) => !a.mon.currentHp);
      if (down) {
        retire(down, true);
        allies = allies.filter((a) => a !== down);
        if (selected === down) selected = allies[0] ?? null;
      }
      const index = gameStore.getFirstHealthyPartyIndex();
      if (index < 0 && allies.length === 0) {
        end('lose', 'Your team needs to rest');
        return;
      }
      if (!allies.length && index >= 0) {
        askDetail(party()[index].speciesId);
        deploy(index, true, 0);
      } else if (selected) {
        select(selected);
      }
      answer(0.15);
      for (const f of foes) f.next = Math.max(f.next, clock + 1.5);
    }
    phase = 'fight';
  }

  function throwOrb(item: 'capture-orb' | 'super-orb') {
    if (!foe || !ctx.canCatch || !gameStore.useItemCount(item, -1)) return;
    ({ caught, shakes } = calculateCatchChecks(foe.mon, ITEMS[item]));
    shakeIndex = 0;
    orbLanded = false;
    phase = 'capture';
    field.heroEmote?.('throw');
    until = clock + 0.55 + shakes * 0.46;
    for (const f of all()) {
      f.cast = null;
      f.order = null;
    }
    hideWarnings();
    field.facePlayerToward(foe.pos.x, foe.pos.z);
    orb = models.createCaptureOrbModel(item);
    orb.scale.setScalar(0.36);
    scene.add(orb);
    if (!cries.on?.body('throw', field.getThrowOrigin())) audio.playSfx('orb-throw');
    say(`You threw a ${ITEMS[item].name}!`, 3);
  }

  function updateOrb() {
    if (!orb || !foe) return;
    const t = clock - until + 0.55 + shakes * 0.46;
    const flight = Math.min(1, t / 0.55);
    const origin = field.getThrowOrigin();
    const target = center(foe.pos);
    orb.position.lerpVectors(origin, target, flight);
    orb.position.y += Math.sin(flight * Math.PI) * 1.75;
    orb.rotation.x += 0.25;
    if (flight >= 1) {
      orbLanded = true;
      if (foe.model.group.visible) {
        spawnFlash(foe.pos, 0xff5a5a);
        audio.playSfx('orb-absorb');
      }
      foe.model.group.visible = false;
      orb.position.y = getGroundHeight(foe.pos.x, foe.pos.z) + 0.34;
      orb.rotation.x = 0;
      orb.rotation.z = Math.sin(((t - 0.55) * Math.PI * 2) / 0.46) * 0.48;
      if (1 + Math.floor((t - 0.55) / 0.46) > shakeIndex && shakeIndex < shakes) {
        shakeIndex++;
        audio.playSfx('orb-shake');
      }
    }
    if (clock < until) return;
    orb.removeFromParent();
    disposeObject3D(orb);
    orb = null;
    if (caught) {
      const dest = gameStore.addCreature(foe.mon);
      fx.spawnCatchSparkles(center(foe.pos));
      audio.playSfx('catch-success');
      end(
        'caught',
        `Bonded! ${name(foe.mon)} was caught! Sent to ${dest === 'party' ? 'party' : 'storage'}.`
      );
    } else {
      foe.model.group.visible = true;
      spawnFlash(foe.pos, 0xff8a65);
      audio.playSfx('catch-fail');
      cries.on?.cry(foe.mon.speciesId, 'attack', foe.pos, 0.1);
      say(`Oh no! ${name(foe.mon)} broke free!`);
      phase = 'fight';
      foe.next = clock + 0.65;
    }
  }

  function updateThrowsAndFlashes(dt: number) {
    for (let i = pendingThrows.length - 1; i >= 0; i--) {
      const tr = pendingThrows[i];
      if (clock < tr.startAt) continue;
      if (!tr.launched) {
        tr.launched = true;
        tr.orb.visible = true;
        if (!cries.on?.body('throw', tr.from)) audio.playSfx('orb-throw');
      }
      const p = Math.min(1, (clock - tr.startAt) / tr.duration);
      tr.orb.position.lerpVectors(tr.from, tr.to, p);
      const peak = Math.min(2.4, 1.15 + tr.from.distanceTo(tr.to) * 0.16);
      tr.orb.position.y += Math.sin(p * Math.PI) * peak;
      tr.orb.rotation.x += dt * 16;
      tr.orb.rotation.y += dt * 9;
      if (p >= 1) {
        tr.orb.removeFromParent();
        disposeObject3D(tr.orb);
        pendingThrows.splice(i, 1);
        tr.onLand();
      }
    }

    for (let i = burstFlashes.length - 1; i >= 0; i--) {
      const b = burstFlashes[i];
      b.elapsed += dt;
      const p = Math.min(1, b.elapsed / b.duration);
      b.mesh.scale.setScalar(0.3 + p * 1.25);
      b.mesh.material.opacity = (1 - p) * 0.6;
      if (p >= 1) {
        b.mesh.removeFromParent();
        b.mesh.material.dispose();
        burstFlashes.splice(i, 1);
      }
    }
  }

  // Each actor owns its cooldown clock. Switching manual control never resets a cooldown.
  function command(key: string) {
    if (!finish) return;
    if (key === 'pause') {
      paused = !paused;
      paint();
      return;
    }
    if (phase === 'evolve') {
      if (!paused && evo?.stage === 'card' && evo.t > 0.5) finishEvolution();
      return;
    }
    if (paused || phase !== 'fight' || sigHold || solo) return;

    if (key === 'burst') {
      if (selected && foe && selected.burst >= BURST_MAX && !selected.cast) {
        if (selected.pos.distanceTo(foe.pos) > SIGNATURE_RANGE) say('Too far away!', 0.8);
        else startSignature(selected, foe);
      }
    } else if (key === 'next') {
      if (allies.length > 1 && selected) {
        select(allies[(allies.indexOf(selected) + 1) % allies.length]);
      }
    } else if (key === 'target' || key.startsWith('target:')) {
      const standing = foes.filter((f) => f.mon.currentHp > 0);
      const wanted = key === 'target' ? standing[(standing.indexOf(foe!) + 1) % standing.length] : standing.find((f) => f.mon.uid === key.slice(7));
      if (wanted && wanted !== foe) {
        aimAt(wanted);
        audio.playSfx('ui-select');
      }
    } else if (key.startsWith('party:')) {
      const mon = party()[Number(key.slice(6))];
      const fresh = !!mon?.currentHp && !allies.some((a) => a.mon === mon) && !pendingDeployUids.has(mon.uid);
      if (fresh && freeHands() <= 0) {
        // three is the limit here: the one in command makes room
        if (!selected || pendingDeployUids.size) return;
        const back = selected;
        allies = allies.filter((f) => f !== back);
        selected = null;
        retire(back, true);
      }
      deploy(Number(key.slice(6)), true, 0);
    } else if (key === 'all') {
      let stagger = 0;
      party().forEach((mon, i) => {
        if (freeHands() > 0 && mon.currentHp > 0 && !allies.some((a) => a.mon === mon) && !pendingDeployUids.has(mon.uid)) {
          deploy(i, false, stagger);
          stagger += 0.13;
        }
      });
    } else if (key === 'recall' && allies.length > 1 && selected) {
      const back = selected;
      allies = allies.filter((f) => f !== back);
      select(allies[0]);
      audio.playSfx('ui-cancel');
      retire(back, true);
      say(`Come back, ${name(back.mon)}!`, 1.1);
    } else if (key.startsWith('move:')) {
      const i = Number(key.slice(5));
      if (selected && selected.moves[i] && selected.ready[i] <= clock) {
        selected.order = i;
        selected.orderAt = clock;
        say(`${name(selected.mon)} · ${selected.moves[i].name}!`, 0.9);
      }
    } else if (key === 'run' && ctx.canRun) {
      audio.playSfx('run-away');
      end('run', 'Returned to the trail');
    } else if (key.startsWith('item:') && itemReady <= clock) {
      const id = key.slice(5) as ItemId;
      if (id === 'capture-orb' || id === 'super-orb') {
        throwOrb(id);
      } else if (selected) {
        const result = useFieldHealingItem(id, party().indexOf(selected.mon));
        say(result.message);
        if (result.ok) {
          field.heroEmote?.('use');
          audio.playSfx('heal-jingle');
          itemReady = clock + 2;
        }
      }
    }
    paint();
  }

  const hud = makeHud(root, command);
  window.addEventListener('blur', () => {
    if (finish && !paused) command('pause');
  });
  window.addEventListener('keydown', (e) => {
    if (!finish) return;
    // Shift + 1..6 throws out / switches straight to party member 1..6!
    if (e.shiftKey && e.code.startsWith('Digit')) {
      const idx = Number(e.code.slice(5)) - 1;
      if (idx >= 0 && idx < 6) {
        e.preventDefault();
        if (!e.repeat) command('party:' + idx);
        return;
      }
    }
    if (evo?.stage === 'pick') return; // the cards listen to the keys themselves
    if (phase === 'evolve' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE')) {
      e.preventDefault();
      if (!e.repeat) command('confirm');
      return;
    }
    const key = (
      {
        Escape: 'pause',
        Tab: 'next',
        Digit1: 'move:0',
        Digit2: 'move:1',
        Digit3: 'move:2',
        Digit4: 'move:3',
        Digit5: 'burst',
        KeyR: 'recall',
        KeyF: 'all',
        KeyT: 'target',
        KeyB: 'item:capture-orb',
        KeyH: 'item:potion',
      } as Record<string, string>
    )[e.code];
    if (!key) return;
    e.preventDefault();
    if (!e.repeat) command(key);
  });

  const isAim = (f: Fighter) => f === foe;
  function paint() {
    const enemyMon = foe?.mon ?? ctx.enemyParty[ctx.enemyActiveIndex];
    const selectedMon = selected?.mon ?? party()[ctx.playerActiveIndex] ?? party()[0];
    const activeMoves = selected ? selected.moves : selectedMon ? techniques(selectedMon) : [];
    const remaining = selected ? selected.ready.map((t) => Math.max(0, t - clock)) : [0, 0, 0, 0];
    const maxCooldowns = selected
      ? selected.moves.map((m) => waitFor(selected!, m))
      : [1, 1, 1, 1];

    const tags: FieldTagView[] = [];
    for (const foe of foes) {
      if (!foe.model.group.visible || foe.mon.currentHp <= 0) continue;
      tags.push({
        id: isAim(foe) ? 'foe' : foe.mon.uid,
        other: !isAim(foe),
        label: name(foe.mon),
        level: foe.mon.level,
        role: ctx.kind === 'wild' ? 'wild' : 'trainer',
        hp: foe.mon.currentHp,
        maxHp: foe.mon.maxHp,
        pos: foe.pos.clone(),
        effects: chips(foe),
      });
    }
    for (const a of allies) {
      if (a.model.group.visible && a.mon.currentHp > 0) {
        tags.push({
          id: a.mon.uid,
          label: name(a.mon),
          level: a.mon.level,
          role: a === selected ? 'you' : 'auto',
          hp: a.mon.currentHp,
          maxHp: a.mon.maxHp,
          pos: a.pos.clone(),
          effects: chips(a),
        });
      }
    }

    hud.render({
      ctx,
      party: party(),
      active: allies.map((a) => a.mon),
      selected: selectedMon,
      enemy: enemyMon,
      others: foes.filter((f) => f !== foe && f.mon.currentHp > 0).map((f) => f.mon),
      mayField: mayField(),
      moves: activeMoves,
      remaining,
      maxCooldowns,
      queued: selected?.order ?? null,
      inventory: gameStore.getState().inventory,
      itemsLocked: itemReady > clock,
      paused,
      locked: phase !== 'fight' || !selected || !foe || !!sigHold || !!solo,
      message: paused
        ? 'Paused · Esc to resume'
        : clock < noticeUntil
          ? notice
          : foes.length > 1
            ? 'WASD move · Space dodge · 1–4 attack · 5 signature · Tab switch partner · T switch target'
            : 'WASD move · Space dodge · 1–4 attack · 5 signature · Tab switch partner · F send everyone',
      tags,
      camera: world.camera,
      dash: selected ? Math.max(0, selected.dashReady - clock) / dashWait(selected) : 0,
      counter: !!selected?.counter,
      burst: selected ? selected.burst / BURST_MAX : 0,
      burstName: selectedMon ? signatureName(selectedMon.speciesId) : undefined,
      burstType: selectedMon ? getSpecies(selectedMon.speciesId).type : undefined,
    });
  }

  function step(f: Fighter, dx: number, dz: number, distance: number) {
    if (Math.hypot(dx, dz) < 0.001) return false;
    const angle = Math.atan2(dx, dz);
    for (const offset of [0, 0.55, -0.55, 1, -1, 1.45, -1.45]) {
      const x = f.pos.x + Math.sin(angle + offset) * distance;
      const z = f.pos.z + Math.cos(angle + offset) * distance;
      if (Math.hypot(x - field.player.x, z - field.player.z) > 10.5 || !field.free(x, z)) {
        continue;
      }
      const closer = (p: THREE.Vector3, r: number) =>
        Math.hypot(p.x - x, p.z - z) < Math.min(r, Math.hypot(p.x - f.pos.x, p.z - f.pos.z));
      if (closer(field.player, 0.85) || all().some((a) => a !== f && closer(a.pos, 1.05))) {
        continue;
      }
      f.pos.copy(ground(x, z));
      return true;
    }
    return false;
  }

  /** Free movement for the directly controlled partner, dashes and knockback: slides along obstacles. */
  function slide(f: Fighter, mx: number, mz: number) {
    const ok = (x: number, z: number) => {
      if (!field.free(x, z)) return false;
      const leash = Math.hypot(x - field.player.x, z - field.player.z);
      if (leash > ARENA_RADIUS && leash > Math.hypot(f.pos.x - field.player.x, f.pos.z - field.player.z)) return false;
      for (const a of all()) {
        if (a === f) continue;
        const now = Math.hypot(a.pos.x - f.pos.x, a.pos.z - f.pos.z);
        const then = Math.hypot(a.pos.x - x, a.pos.z - z);
        if (then < 0.95 && then < now) return false;
      }
      return true;
    };
    let moved = false;
    if (ok(f.pos.x + mx, f.pos.z + mz)) {
      f.pos.copy(ground(f.pos.x + mx, f.pos.z + mz));
      return true;
    }
    if (Math.abs(mx) > 1e-5 && ok(f.pos.x + mx, f.pos.z)) {
      f.pos.copy(ground(f.pos.x + mx, f.pos.z));
      moved = true;
    }
    if (Math.abs(mz) > 1e-5 && ok(f.pos.x, f.pos.z + mz)) {
      f.pos.copy(ground(f.pos.x, f.pos.z + mz));
      moved = true;
    }
    return moved;
  }

  function turn(f: Fighter, angle: number, dt: number, rate = 14) {
    let diff = ((angle - f.face + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    f.face += diff * Math.min(1, dt * rate);
    f.model.group.rotation.y = f.face;
  }

  // --- What wears off ---
  const sumOf = (f: Fighter, kind: EffectKind) => f.effects.reduce((sum, e) => (e.kind === kind ? sum + e.amount : sum), 0);
  /** How fast it runs and strikes (1 = as usual). */
  const pace = (f: Fighter) => Math.max(0.4, 1 + sumOf(f, 'speed'));
  const speedOf = (f: Fighter) => getEffectiveSpeed(f.mon) * pace(f);
  const waitFor = (f: Fighter, move: MoveDefinition) => cooldown(move, f.mon) / (move.fx?.wait || move.category === 'status' ? 1 : pace(f));
  const dashWait = (f: Fighter) => DASH_COOLDOWN / (f.always.dodge ?? 1);
  const rivalsOf = (f: Fighter): Fighter[] => (isFoe(f) ? allies : foes);
  const teamOf = (f: Fighter): Fighter[] => (isFoe(f) ? foes : allies);
  const auraOf = (f: Fighter, key: 'auraPower' | 'auraGuard') => Math.max(0, ...teamOf(f).map((a) => (a.mon.currentHp > 0 ? (a.always[key] ?? 0) : 0)));
  const chips = (f: Fighter) =>
    f.effects.map((e) => ({ kind: e.kind, bad: isTrouble(e), left: e.left / e.seconds, word: EFFECT_WORDS[e.kind][isTrouble(e) ? 1 : 0] }));

  function lay(f: Fighter, e: TimedEffect) {
    const bad = isTrouble(e);
    if (e.kind === 'stun') {
      if (clock < f.steadyUntil) return;
      f.steadyUntil = clock + e.seconds + STEADY_TIME;
      f.order = null;
      if (f.cast && !f.cast.fired && !f.cast.signature) f.cast = null;
    }
    // used again it starts over; it never adds up
    const running = f.effects.find((x) => x.kind === e.kind && isTrouble(x) === bad);
    if (running) {
      if (Math.abs(e.amount) > Math.abs(running.amount)) running.amount = e.amount;
      running.seconds = running.left = Math.max(running.left, e.seconds);
    } else f.effects.push({ kind: e.kind, amount: e.amount, seconds: e.seconds, left: e.seconds });
    hud.popup?.(f.pos.clone(), EFFECT_WORDS[e.kind][bad ? 1 : 0], bad ? 'debuff' : 'buff', world.camera);
  }

  /** Lays the effects of a move on the ones they are meant for. */
  function layAll(f: Fighter, move: MoveDefinition, victims: Fighter[]) {
    for (const e of effectsOf(move)) {
      if (e.on === 'enemy') {
        for (const v of victims) if (v.mon.currentHp > 0) lay(v, e);
        continue;
      }
      lay(f, e);
      if (f.always.share || move.fx?.team) for (const a of teamOf(f)) if (a !== f && a.mon.currentHp > 0 && (move.fx?.team || a.pos.distanceTo(f.pos) < SHARE_RADIUS)) lay(a, e);
    }
  }

  function wearOff(dt: number) {
    for (const f of all()) {
      if (f.mon.currentHp <= 0) continue;
      f.mending += f.mon.maxHp * (sumOf(f, 'mend') + (f.always.regen ?? 0)) * dt;
      const whole = Math.floor(f.mending);
      if (whole > 0) {
        f.mending -= whole;
        f.mon.currentHp = Math.min(f.mon.maxHp, f.mon.currentHp + whole);
      }
      for (const e of f.effects) {
        const before = Math.ceil(e.left);
        e.left -= dt;
        if ((e.kind === 'burn' || e.kind === 'poison') && Math.ceil(e.left) < before) {
          // once a second; it hurts, but the last point has to be taken by an attack
          const loss = Math.min(f.mon.currentHp - 1, Math.max(1, Math.round(f.mon.maxHp * e.amount)));
          if (loss > 0) {
            f.mon.currentHp -= loss;
            hud.damage(f.pos.clone(), loss, false, world.camera);
          }
        }
      }
      f.effects = f.effects.filter((e) => e.left > 0);
    }
    for (const v of volleys) {
      v.left -= dt;
      if (!v.shown && v.left <= SHOT_TIME) {
        v.shown = true;
        v.aim.copy(v.target.pos);
        void fx.spawnMoveVfx(v.move.vfx, center(v.f.pos), center(v.aim));
      }
    }
    const landing = volleys.filter((v) => v.left <= 0);
    volleys = volleys.filter((v) => v.left > 0);
    for (const v of landing) {
      if (phase !== 'fight' || !all().includes(v.f) || !all().includes(v.target) || v.f.mon.currentHp <= 0) continue;
      strike(v.f, v.target, v.move, v.move.fx?.homing ? v.target.pos.clone() : v.aim, false, true);
    }
  }

  /** Nothing left: it faints, unless it has a card for that. */
  function fall(f: Fighter) {
    if (f.always.phoenix && !risen.has(f.mon.uid)) {
      risen.add(f.mon.uid);
      f.mon.currentHp = Math.max(1, Math.round(f.mon.maxHp * f.always.phoenix));
      f.effects = f.effects.filter((e) => !isTrouble(e));
      hud.popup?.(f.pos.clone(), 'UP AGAIN!', 'perfect', world.camera);
      say(`${name(f.mon)} gets up again!`, 1.6);
      cries.on?.cry(f.mon.speciesId, 'war', f.pos, 0.2);
      spawnFlash(f.pos, 0xffd27a);
      return;
    }
    faint(f);
  }

  function gainBurst(f: Fighter, amount: number) {
    if (isFoe(f) && ctx.kind === 'wild') return; // wild creatures never use a signature move
    const before = f.burst;
    f.burst = Math.min(BURST_MAX, f.burst + amount * (isFoe(f) ? 0.7 / Math.sqrt(foes.length) : 1) * (1 + (f.always.burst ?? 0)));
    if (before < BURST_MAX && f.burst >= BURST_MAX && !isFoe(f)) {
      hud.popup?.(f.pos.clone(), 'SIGNATURE READY!', 'perfect', world.camera);
      if (f === selected) audio.playSfx('burst-ready');
    }
  }

  /** Pushes everyone else's timers back so a cut-in never eats their wind-ups or cooldowns. */
  function delayOthers(except: Fighter, seconds: number) {
    for (const a of all()) {
      if (a === except) continue;
      if (a.cast) a.cast.hit += seconds;
      a.next += seconds;
      a.evadeAt += seconds;
    }
  }

  /**
   * Cinematic = the fight holds for a close-up cut-in first (the partner you control, and opponents).
   * Auto partners skip the hold so their signatures never take control away from the player.
   */
  function startSignature(f: Fighter, target: Fighter, cinematic = true) {
    if (sigHold || solo || f.cast || phase !== 'fight') return;
    const enemy = isFoe(f);
    const move = signatureMove(f.mon, enemy);
    const hold = enemy ? ENEMY_CUTIN : ALLY_CUTIN;
    f.burst = 0;
    f.order = null;
    f.face = Math.atan2(target.pos.x - f.pos.x, target.pos.z - f.pos.z);
    f.model.group.rotation.y = f.face;
    f.model.setAnim('idle');
    if (cries.on) {
      cries.on.cry(f.mon.speciesId, 'war', f.pos);
      audio.hush((cinematic ? hold : 0.05) + SIGNATURE_IMPACT_TIME + 1.3, 0.4);
    } else audio.playSfx('burst-charge');
    hud.cutIn?.(
      f.mon.speciesId,
      enemy ? `${ctx.trainerName ?? 'Opponent'} · ${name(f.mon)}` : name(f.mon),
      move.name,
      TYPE_COLORS[move.type],
      enemy
    );
    say(`${name(f.mon)} · ${move.name}!`, 2.4);
    if (!cinematic) {
      fx.spawnCharge(move.type, center(f.pos), 0.5, true);
      castSignature(f, target, false);
      return;
    }
    sigHold = { f, target, left: hold };
    delayOthers(f, hold + (enemy ? 0 : SIGNATURE_IMPACT_TIME + 0.05));
    f.model.triggerAttack('boost');
    fx.spawnCharge(move.type, center(f.pos), hold, true);
  }

  function launchSignature() {
    const { f, target } = sigHold!;
    sigHold = null;
    if (!all().includes(f) || !all().includes(target) || !f.mon.currentHp || !target.mon.currentHp) return;
    castSignature(f, target, !isFoe(f)); // the player's own signature plays out uninterrupted
  }

  function castSignature(f: Fighter, target: Fighter, alone: boolean) {
    const enemy = isFoe(f);
    const windup = enemy ? ENEMY_SIGNATURE_WINDUP : SIGNATURE_IMPACT_TIME + 0.05;
    f.cast = {
      move: signatureMove(f.mon, enemy),
      index: -1,
      target,
      aim: target.pos.clone(),
      hit: clock + windup,
      lock: SIGNATURE_IMPACT_TIME, // the aim commits when the set piece starts
      fired: false,
      leapFrom: null,
      signature: true,
    };
    f.next = clock + windup + (enemy ? 1.6 : 0.8);
    f.chase = 0;
    nextCall[enemy ? 'foe' : 'hero'] = 0;
    callOut(f);
    if (alone) solo = f;
  }

  function impact(f: Fighter) {
    const { move, aim, target, leapFrom, signature } = f.cast!;
    f.cast = null;
    if (signature) solo = null;
    if (leapFrom) field.dust?.(f.pos.x, f.pos.z, 6, 1.6);
    if (!all().includes(target) || !target.mon.currentHp) return;
    if (move.power <= 0) {
      if (target !== f && isFoe(f) && (target.dodgeUntil > clock || target.pos.distanceTo(aim) > HIT_RADIUS)) {
        hud.popup?.(target.pos.clone(), 'DODGE', 'dodge', world.camera);
        return;
      }
      layAll(f, move, move.fx?.team && target !== f ? rivalsOf(f) : [target]);
      return;
    }
    // a wide blast catches everybody who stands in it
    const radius = move.fx?.radius;
    const victims = radius && !signature ? rivalsOf(f).filter((v) => v !== target && v.pos.distanceTo(aim) <= radius) : [];
    for (const v of [target, ...victims]) {
      if (phase !== 'fight') return;
      strike(f, v, move, aim, signature, false);
    }
  }

  function strike(f: Fighter, target: Fighter, move: MoveDefinition, aim: THREE.Vector3, signature: boolean, further: boolean) {
    if (!target.mon.currentHp) return;
    const hit = calculateDamage(f.mon, target.mon, move);
    const radius = move.fx?.radius ?? HIT_RADIUS;
    // the small hop of an automatic fighter does not carry it out of a wide blast
    const slipped = target.dodgeUntil > clock && (target === selected || radius <= HIT_RADIUS);
    // A partner's signature cannot be avoided; an opponent's can be outrun or dashed through
    const avoided = signature
      ? isFoe(f) && (target.dodgeUntil > clock || target.pos.distanceTo(aim) > SIGNATURE_RADIUS)
      : slipped || target.pos.distanceTo(aim) > radius || hit.missed;
    if (avoided) {
      if (further) return;
      say(`${name(target.mon)} dodged!`, 0.95);
      hud.popup?.(target.pos.clone(), 'DODGE', 'dodge', world.camera);
      return;
    }
    const prey = f.always.prey && target.effects.some((e) => e.kind === 'burn' || e.kind === 'poison' || (e.kind === 'speed' && e.amount < 0)) ? f.always.prey : 0;
    let damage = Math.max(1, Math.round(
      hit.damage * Math.max(0.3, 1 + sumOf(f, 'power')) * (1 + auraOf(f, 'auraPower')) * (1 + prey) *
      Math.max(0.3, 1 - sumOf(target, 'guard')) * (1 + sumOf(target, 'mark')) * (1 - auraOf(target, 'auraGuard'))
    ));
    const countered = f.counter && !further;
    if (countered) {
      damage = Math.round(damage * 1.5);
      f.counter = false;
    }
    // nobody is allowed to knock out a wild rare one: the last blow holds back and leaves it a single point
    const spared = isFoe(target) && ctx.kind === 'wild' && isRareFamily(target.mon.speciesId) && damage >= target.mon.currentHp;
    if (spared) damage = target.mon.currentHp - 1;
    const half = target.mon.maxHp / 2;
    const wasWell = target.mon.currentHp > half;
    target.mon.currentHp = Math.max(0, target.mon.currentHp - damage);
    if (move.fx?.drain) f.mon.currentHp = Math.min(f.mon.maxHp, f.mon.currentHp + Math.round(damage * move.fx.drain));
    const thorns = range(move) < 4 ? sumOf(target, 'thorns') : 0;
    if (thorns) {
      const back = Math.min(f.mon.currentHp - 1, Math.round(damage * thorns));
      if (back > 0) {
        f.mon.currentHp -= back;
        hud.damage(f.pos.clone(), back, false, world.camera);
      }
    }
    if (!further || move.fx?.effects) layAll(f, move, [target]);
    if (isFoe(target) && wasWell && target.mon.currentHp > 0 && target.mon.currentHp <= half) bark('hurt', 0.5);
    target.model.triggerHit();
    const strong = signature || hit.effectiveness > 1 || hit.isCritical || countered;
    fx.spawnHitBurst(center(target.pos), strong);
    const blow = signature ? 'signature' : hit.effectiveness < 1 && !hit.isCritical ? 'weak' : strong ? 'strong' : 'plain';
    const heard = cries.on?.hit(move, f.mon.speciesId, target.pos, blow);
    if (target.mon.currentHp && (strong || Math.random() < 0.6)) cries.on?.cry(target.mon.speciesId, 'hurt', target.pos, 0.07);
    if (signature) {
      if (!heard) audio.playSfx('burst-hit');
      hud.flash?.(move.type === 'normal' || move.type === 'wind' ? '#fff2c4' : TYPE_COLORS[move.type], 0.26);
      slowLeft = Math.max(slowLeft, 0.5);
      slowScale = 0.3;
    } else {
      fx.spawnTypeImpact(move.type, center(target.pos), strong);
      if (!heard) {
        audio.playSfx(
          hit.effectiveness > 1 ? 'hit-super' : hit.effectiveness < 1 ? 'hit-weak' : 'hit-normal'
        );
      }
      if (strong) hud.flash?.('#ffffff', 0.1);
      const share = further ? 0.25 : 1;
      gainBurst(f, (strong ? 30 : 22) * share);
      gainBurst(target, 12 * share);
    }
    if (damage) hud.damage(target.pos.clone(), damage, strong, world.camera, signature);

    // Impact feel: a beat of hit-stop, camera shake and knockback away from the attacker
    freeze = Math.max(freeze, signature ? 0.2 : further ? 0.03 : strong ? 0.11 : 0.06);
    field.shake?.(signature ? 1 : strong ? 0.55 : 0.28);
    if (strong) field.punch?.(signature ? 1 : 0.7);
    const kx = target.pos.x - f.pos.x;
    const kz = target.pos.z - f.pos.z;
    const kl = Math.hypot(kx, kz) || 1;
    {
      // The body takes the blow from the side it came from: it rocks away, squashes and wobbles back
      const d = target.dyn;
      const power = (signature ? 1.5 : strong ? 1.1 : 0.7) / Math.sqrt(d.bulk);
      const sin = Math.sin(target.face);
      const cos = Math.cos(target.face);
      const fwd = (kx / kl) * sin + (kz / kl) * cos;
      const side = (kx / kl) * cos - (kz / kl) * sin;
      d.pitchV += fwd * 5.5 * power;
      d.rollV -= side * 5.5 * power;
      d.squashV += 3.4 * power;
      fx.spawnImpactStreaks?.(center(target.pos), kx / kl, kz / kl, new THREE.Color(TYPE_COLORS[move.type]).getHex(), strong);
      field.impact?.(center(target.pos), new THREE.Color(TYPE_COLORS[move.type]).getHex(), signature ? 1 : strong ? 0.7 : 0.35);
    }
    const push = (move.fx?.push ? move.fx.push * 6 : signature ? 8 : further ? 1.6 : strong ? 5.2 : 3.4) * (isFoe(target) && ctx.kind !== 'wild' ? 0.7 : 1);
    target.knockX = (kx / kl) * push;
    target.knockZ = (kz / kl) * push;
    if (isFoe(target)) target.next += 0.12;

    if (spared) {
      say('Enough! Now offer it a Bond Seed.', 2.4);
      sayHeld = clock + 1.6;
    } else say(
      `${move.name} · −${damage}` +
        (countered
          ? ' counter!'
          : hit.isCritical
            ? ' critical!'
            : hit.effectiveness > 1
              ? ' strong match-up!'
              : ''),
      0.9
    );
    if (!target.mon.currentHp) fall(target);
  }

  /** Trainers call out the attacks of their own creature, but not every single one. */
  function callOut(f: Fighter) {
    if (!field.npcEmote || clock < nextCall[isFoe(f) ? 'foe' : 'hero']) return;
    if (isFoe(f)) {
      if (!ctx.trainerId) return;
      nextCall.foe = clock + 3.2;
      field.npcEmote(ctx.trainerId, 'command');
    } else {
      nextCall.hero = clock + 3.2;
      field.heroEmote?.('command');
    }
  }

  function beginCast(f: Fighter, index: number, target: Fighter, windup: number, leap = false) {
    const move = f.moves[index];
    const enemy = isFoe(f);
    const victim = isForSelf(move) ? f : target;
    f.cast = {
      move,
      index,
      target: victim,
      aim: victim.pos.clone(),
      hit: clock + windup,
      lock: enemy ? ENEMY_LOCK : ALLY_LOCK,
      fired: false,
      leapFrom: leap ? f.pos.clone() : null,
      signature: false,
    };
    callOut(f);
    if (move.power > 0) fx.spawnCharge(move.type, center(f.pos), windup); // gathering energy sells the wind-up
    f.dyn.squashV += 2.2; // a short crouch before the strike
    f.ready[index] = clock + waitFor(f, move);
    f.next = clock + (enemy ? 1.95 * (1 + 0.3 * (foes.length - 1)) : 1.0) / pace(f);
    // and they do not all strike in the same breath
    if (enemy) for (const a of foes) if (a !== f) a.next = Math.max(a.next, clock + 0.6);
    f.order = null;
    f.chase = 0;
  }

  /** How much a fighter that decides for itself likes a move right now. */
  function worth(f: Fighter, target: Fighter, move: MoveDefinition) {
    if (move.power > 0) return move.power * (1 + (move.fx?.extra?.reduce((a, b) => a + b, 0) ?? 0));
    const effects = effectsOf(move);
    const useful = effects.filter((e) => {
      const on = e.on === 'self' ? f : target;
      if (on.effects.some((x) => x.kind === e.kind && isTrouble(x) === isTrouble(e))) return false;
      if (e.kind === 'mend') return (move.fx?.team ? teamOf(f) : [f]).some((a) => a.mon.currentHp < a.mon.maxHp * 0.6);
      if (e.kind === 'stun') return clock >= on.steadyUntil;
      return on.mon.currentHp > on.mon.maxHp * 0.3 || !!move.fx?.team; // no use in preparing for the last blow
    });
    // helping the whole team comes first, but one voice is enough
    if (move.fx?.team) return useful.length && !teamOf(f).some((a) => a !== f && a.cast?.move === move) ? 130 : 0;
    // the common techniques stay a rare choice; what somebody picked for it is used
    return useful.length ? (move.fx ? 78 : Math.random() < 0.12 ? 40 : 0) : 0;
  }

  /** Whom a fighter that decides for itself goes for: near, and not where all the others already are. */
  function choose(f: Fighter): Fighter {
    const enemy = isFoe(f);
    if (f.quarry && f.quarryUntil > clock && f.quarry.mon.currentHp > 0 && all().includes(f.quarry)) return f.quarry;
    const mates = teamOf(f);
    const cost = (r: Fighter) =>
      r.pos.distanceTo(f.pos) +
      mates.filter((m) => m !== f && m.quarry === r).length * (enemy ? 2.5 : 0.5) -
      (!enemy && r === foe ? 2 : 0) -
      (r.effects.some((e) => e.kind === 'mark') ? 3 : 0);
    const best = rivalsOf(f).filter((r) => r.mon.currentHp > 0).sort((a, b) => cost(a) - cost(b))[0] ?? rivalsOf(f)[0];
    f.quarry = best;
    f.quarryUntil = clock + 3;
    return best;
  }
  /** Opponents take turns: while two of them strike, the others hold back. */
  const mayStrike = (f: Fighter) => !isFoe(f) || foes.filter((a) => a !== f && a.cast && a.cast.move.power > 0).length < ATTACKERS_AT_ONCE;

  function act(f: Fighter, dt: number) {
    if (!foe || allies.length === 0) return;
    const enemy = isFoe(f);
    const manual = f === selected;
    const target = manual ? foe : choose(f);
    const dx = target.pos.x - f.pos.x;
    const dz = target.pos.z - f.pos.z;
    const distance = Math.hypot(dx, dz);
    const toTarget = Math.atan2(dx, dz);

    // Knockback from the last hit bleeds off quickly
    if (Math.abs(f.knockX) + Math.abs(f.knockZ) > 0.05) {
      slide(f, f.knockX * dt, f.knockZ * dt);
      const decay = Math.exp(-9 * dt);
      f.knockX *= decay;
      f.knockZ *= decay;
    }

    if (f.effects.some((e) => e.kind === 'stun') && !f.cast) {
      if (manual) field.takeDash?.();
      f.order = null;
      f.model.setAnim('idle');
      return;
    }

    // --- Direct control: dodge dash (Space) with invulnerability frames ---
    const dashPressed = manual && !!field.takeDash?.();
    if (dashPressed && !f.cast?.signature && clock >= f.dashReady) {
      const input = field.moveInput;
      let ddx = input?.x ?? 0;
      let ddz = input?.z ?? 0;
      if (Math.hypot(ddx, ddz) < 0.1) {
        // No direction held: hop straight back from the opponent
        ddx = -dx / (distance || 1);
        ddz = -dz / (distance || 1);
      }
      const dl = Math.hypot(ddx, ddz) || 1;
      f.dashX = ddx / dl;
      f.dashZ = ddz / dl;
      f.dashUntil = clock + DASH_TIME;
      f.dashReady = clock + dashWait(f);
      f.dodgeUntil = clock + DASH_IFRAMES;
      f.order = null;
      if (f.cast && !f.cast.fired) {
        f.ready[f.cast.index] = clock; // an interrupted wind-up is refunded
        f.cast = null;
      }
      if (!cries.on?.body('dash', f.pos)) audio.playSfx('run-away');
      field.dust?.(f.pos.x, f.pos.z, 5, 1.4);
      f.dyn.squashV -= 4.2; // stretch into the dash
      // Perfect dodge: slipping an attack at the last moment powers up the next hit
      const slipped = foes.some(
        ({ cast }) => cast && cast.move.power > 0 && cast.hit - clock < 0.36 && cast.aim.distanceTo(f.pos) < HIT_RADIUS + 0.3
      );
      if (slipped) {
        f.counter = true;
        gainBurst(f, 34);
        say('Perfect dodge! Next hit is a counter!', 1.4);
        bark('dodge', 0.6);
        hud.popup?.(f.pos.clone(), 'PERFECT!', 'perfect', world.camera);
        audio.playSfx('level-up');
      }
    }
    if (clock < f.dashUntil) {
      slide(f, f.dashX * DASH_SPEED * dt, f.dashZ * DASH_SPEED * dt);
      turn(f, Math.atan2(f.dashX, f.dashZ), dt, 30);
      f.model.setAnim('walk');
      return;
    }

    // Autonomous dodging of incoming telegraphed attacks (auto partners and opponents only)
    if (!manual) {
      const threat = all().find(
        (a) => a.cast?.target === f && a.cast.move.power > 0 && a.cast.hit - clock < 0.25
      );
      if (threat && clock >= f.evadeAt && !f.cast) {
        f.evadeAt = clock + 4.8 / (f.always.dodge ?? 1);
        if (Math.random() < Math.min(0.55, 0.2 + speedOf(f) * 0.006)) {
          f.dodgeUntil = clock + 0.34;
          f.side *= -1;
        }
      }
      if (f.dodgeUntil > clock) {
        step(f, dz * f.side, -dx * f.side, dt * 6.2);
        turn(f, toTarget, dt);
        f.model.setAnim('walk');
        return;
      }
    }

    if (f.cast) {
      const cast = f.cast;
      // The aim point tracks its target until shortly before impact, then commits
      if (cast.hit - clock > cast.lock && cast.target !== f && cast.target.mon.currentHp > 0) {
        cast.aim.copy(cast.target.pos);
      }
      if (cast.leapFrom) {
        // Pouncing opponent: arcs from where it stood to just short of the aim point
        const total = Math.max(0.01, cast.lock);
        const t = THREE.MathUtils.clamp(1 - (cast.hit - clock) / total, 0, 1);
        if (t > 0) {
          const ax = cast.aim.x - cast.leapFrom.x;
          const az = cast.aim.z - cast.leapFrom.z;
          const al = Math.hypot(ax, az) || 1;
          const stop = Math.max(0, al - 1.15);
          const x = cast.leapFrom.x + (ax / al) * stop * t;
          const z = cast.leapFrom.z + (az / al) * stop * t;
          if (field.free(x, z)) {
            f.pos.copy(ground(x, z));
            f.pos.y += Math.sin(t * Math.PI) * 0.9;
          }
        }
      }
      turn(f, Math.atan2(cast.aim.x - f.pos.x, cast.aim.z - f.pos.z) || toTarget, dt, 18);
      if (cast.signature) {
        if (!cast.fired && cast.hit - clock <= SIGNATURE_IMPACT_TIME) {
          cast.fired = true;
          f.model.triggerAttack('ranged');
          fx.spawnSignature(cast.move.type, center(f.pos), center(cast.aim));
          if (cries.on && !cries.on.cast(cast.move, f.mon.speciesId, f.pos)) audio.playSfx('burst-charge');
        }
      } else if (!cast.fired && cast.hit - clock <= SHOT_TIME) {
        cast.fired = true;
        f.model.triggerAttack(
          cast.move.category === 'status' ? 'boost' : cast.move.category === 'special' ? 'ranged' : 'melee'
        );
        f.dyn.squashV -= 3.2; // and the body springs out of it
        void fx.spawnMoveVfx(cast.move.vfx, center(f.pos), center(cast.aim));
        cast.move.fx?.extra?.forEach((share, i) =>
          volleys.push({
            f,
            target: cast.target,
            move: { ...cast.move, power: cast.move.power * share },
            left: cast.hit - clock + (i + 1) * VOLLEY_GAP,
            aim: cast.aim.clone(),
            shown: false,
          })
        );
        cries.on?.cast(cast.move, f.mon.speciesId, f.pos);
        // it shouts with about every other blow, and always when shouting is all it does
        if (cast.move.power <= 0) cries.on?.cry(f.mon.speciesId, cast.move.id === 'growl' ? 'war' : 'attack', f.pos);
        else if (Math.random() < 0.45) cries.on?.cry(f.mon.speciesId, 'attack', f.pos);
      }
      if (clock >= cast.hit) impact(f);
      return;
    }

    // Auto partners and trainers' creatures unleash their signature as soon as the meter is full
    if (!manual && f.burst >= BURST_MAX && mayStrike(f) && clock >= f.next && distance <= SIGNATURE_RANGE) {
      startSignature(f, target, enemy);
      return;
    }

    // All non-selected active partners (and enemy) choose & fire moves autonomously!
    // An opponent whose turn to strike has not come can still help its own side.
    if (!manual && f.order === null && clock >= f.next) {
      const strikes = mayStrike(f);
      const available = f.moves
        .map((move, i) => ({ move, i, score: worth(f, target, move) * (range(move) >= distance ? 1 : 0.65) * (0.65 + Math.random() * 0.7) }))
        .filter((o) => f.ready[o.i] <= clock && o.score > 0 && (strikes || o.move.power <= 0));
      f.order = available.sort((a, b) => b.score - a.score)[0]?.i ?? null;
      f.orderAt = clock;
    }

    const index = f.order;
    const move = index === null ? null : f.moves[index];
    const reach = move ? range(move) : 3.8;
    const speed = Math.min(5.2, 2.5 + speedOf(f) * 0.045);
    let moving = false;
    let faceAngle = toTarget;

    if (manual) {
      const input = field.moveInput;
      const ix = input?.x ?? 0;
      const iz = input?.z ?? 0;
      const steering = Math.hypot(ix, iz) > 0.1;
      if (move && index !== null) {
        if (distance <= reach - 0.15) {
          if (clock >= f.next && f.ready[index] <= clock) {
            beginCast(f, index, target, move.vfx === 'tackle' ? 0.34 : 0.55);
          }
        } else if (clock - f.orderAt > 2.6) {
          f.order = null; // could not get in range: give control back
          say('Too far away!', 0.8);
        } else {
          // Ordered a move out of range: charge in to strike
          moving = step(f, dx, dz, Math.min(dt * speed * 1.55, distance - reach + 0.16));
        }
      } else if (steering) {
        const runSpeed = Math.min(6.6, 4.3 + speedOf(f) * 0.03);
        moving = slide(f, ix * runSpeed * dt, iz * runSpeed * dt);
        faceAngle = Math.atan2(ix, iz);
      }
    } else if (distance > reach - 0.15) {
      moving = step(f, dx, dz, Math.min(dt * speed, distance - reach + 0.16));
      // A melee opponent that cannot catch its target pounces instead of trailing forever
      if (enemy && move && index !== null && reach < 4) {
        f.chase += dt;
        if (f.chase > 1.1 && mayStrike(f) && distance < 6.2 && clock >= f.next && f.ready[index] <= clock) {
          beginCast(f, index, target, 0.95, true);
          return;
        }
      }
    } else if (move && index !== null && clock >= f.next && f.ready[index] <= clock && (move.power <= 0 || mayStrike(f))) {
      beginCast(f, index, target, enemy ? 0.87 : 0.55);
    } else if (enemy && foes.length > 1 && (!move || !mayStrike(f))) {
      // waiting for its turn, it circles
      moving = step(f, dz * f.side - dx * (distance < 3 ? 0.8 : 0), -dx * f.side - dz * (distance < 3 ? 0.8 : 0), dt * 1.5);
      if (!moving) f.side *= -1;
    } else if (!enemy && distance < 1.9) {
      // Gentle battle strafing so multiple allies fan around the enemy smoothly
      moving = step(f, dz * f.side * 0.5, -dx * f.side * 0.5, dt * 1.4);
    }

    turn(f, faceAngle, dt);
    f.model.setAnim(moving ? 'walk' : 'idle');
  }

  /** Leans a fighter into its run, rolls it through turns and plays the squash springs. Looks only, no rules. */
  function bodyLanguage(f: Fighter, dt: number) {
    const d = f.dyn;
    if (!f.model.setBody) return;
    if (phase === 'evolve' || f.mon.currentHp <= 0 || f.spawnAnim < 1) {
      d.px = f.pos.x;
      d.pz = f.pos.z;
      d.py = f.pos.y;
      d.vx = d.vz = d.pitch = d.pitchV = d.roll = d.rollV = d.squash = d.squashV = 0;
      d.face = f.face;
      f.model.setBody(0, 0, 0);
      return;
    }
    if (dt <= 0.0001 || freeze > 0 || sigHold) {
      // hit-stop: the pose holds; only forget the travel so nothing lurches afterwards
      d.px = f.pos.x;
      d.pz = f.pos.z;
      return;
    }
    const h = Math.min(dt, 0.05);
    const blend = 1 - Math.exp(-10 * h);
    d.vx += (THREE.MathUtils.clamp((f.pos.x - d.px) / h, -16, 16) - d.vx) * blend;
    d.vz += (THREE.MathUtils.clamp((f.pos.z - d.pz) / h, -16, 16) - d.vz) * blend;
    d.px = f.pos.x;
    d.pz = f.pos.z;
    let turnRate = ((f.face - d.face + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    turnRate = THREE.MathUtils.clamp(turnRate / h, -9, 9);
    d.face = f.face;

    const sin = Math.sin(f.face);
    const cos = Math.cos(f.face);
    const fwd = d.vx * sin + d.vz * cos;
    const side = d.vx * cos - d.vz * sin;
    const light = 1 / Math.sqrt(d.bulk);
    const wantPitch = THREE.MathUtils.clamp(fwd * 0.036, -0.2, 0.26) * light;
    const wantRoll = THREE.MathUtils.clamp(-side * 0.04 - turnRate * 0.022, -0.24, 0.24) * light;

    // Landing from a pounce or a throw lands with weight
    const up = f.pos.y - getGroundHeight(f.pos.x, f.pos.z) > 0.12;
    if (d.airborne && !up) {
      d.squashV += 5 * light;
      field.dust?.(f.pos.x, f.pos.z, 4, 1.2);
    }
    d.airborne = up;

    // Damped springs: quick for small bodies, slower and heavier for the giants
    const stiff = 150 * light;
    const damp = 15 * Math.sqrt(light);
    d.pitchV += ((wantPitch - d.pitch) * stiff - d.pitchV * damp) * h;
    d.pitch += d.pitchV * h;
    d.rollV += ((wantRoll - d.roll) * stiff - d.rollV * damp) * h;
    d.roll += d.rollV * h;
    d.squashV += (-d.squash * 210 * light - d.squashV * 13) * h;
    d.squash += d.squashV * h;
    f.model.setBody(
      THREE.MathUtils.clamp(d.pitch, -0.42, 0.42),
      THREE.MathUtils.clamp(d.roll, -0.42, 0.42),
      THREE.MathUtils.clamp(d.squash, -0.24, 0.24)
    );

    // Feet throw dust: a trail while skidding from a blow or dashing, light puffs on a hard run
    const speed = Math.hypot(d.vx, d.vz);
    const skid = Math.hypot(f.knockX, f.knockZ) > 1.6 || clock < f.dashUntil;
    if (!up && clock >= d.dustAt && (skid || speed > 4.4)) {
      d.dustAt = clock + (skid ? 0.07 : 0.24);
      field.dust?.(f.pos.x - d.vx * 0.05, f.pos.z - d.vz * 0.05, skid ? 2 : 1, skid ? 1.0 : 0.6);
    }
  }

  /** Camera direction for the dramatic beats. Yaw 0 looks from the partner's side, PI from the opponent's. */
  function stageCamera(dt: number) {
    const shot = (at: THREE.Vector3, dist: number, pitch: number, yaw: number, fov: number, lift = 0) => {
      cine.lift = lift;
      cine.at.copy(at);
      cine.dist = dist;
      cine.pitch = pitch;
      cine.yaw = yaw;
      cine.fov = fov;
      cine.face = undefined;
      return cine;
    };
    const front = (f: Fighter) => (isFoe(f) ? 0.85 : Math.PI * 0.82); // a side-on angle keeps the partner out of the way
    if (sigHold) return shot(sigHold.f.pos, 3.7, 0.16, front(sigHold.f), 40); // close-up on the caster
    if (solo?.cast) return shot(solo.cast.aim, 7.6, 0.36, 0.5, 54); // pull wide for the set piece
    if (phase === 'faint' && fainting) return shot(fainting.pos, 4.3, 0.28, front(fainting), 42);
    if (phase === 'capture' && foe && orbLanded) return shot(foe.pos, 3.0, 0.42, 0.9, 38);
    if (phase === 'evolve' && evo) {
      // Circle in while the light gathers, drop low for the reveal, then hold the new form above the card
      const yaw = Math.PI * 0.8 + cineSpin;
      const eye = evo.mid - 0.85; // the camera looks at a point 0.85 above the ground by default
      const wide = evo.height / 0.5; // distance at which the creature fills about half the frame
      if (evo.stage === 'charge') {
        const k = evo.t / EVO_CHARGE;
        cineSpin += dt * (0.35 + 0.7 * k);
        return shot(evo.f.pos, Math.max(5.8 - 1.7 * k, wide), 0.26 - 0.06 * k, yaw, 46 - 5 * k, eye);
      }
      cineSpin += dt * 0.22;
      if (evo.stage === 'reveal') return shot(evo.f.pos, Math.max(4.9, wide), 0.1, yaw, 48, eye);
      // The card fills the lower third: back off and aim low so the new form stands clear above it
      const dist = Math.max(6.3, evo.height / 0.36);
      return shot(evo.f.pos, dist, 0.16, yaw, 46, eye - 0.17 * dist);
    }
    if (phase === 'end' && (outcome === 'win' || outcome === 'caught')) {
      const star = outcome === 'caught' && foe ? foe : (selected ?? allies[0]);
      if (star) {
        cineSpin += dt * 0.45;
        return shot(star.pos, 4.5, 0.2, (isFoe(star) ? 0.2 : Math.PI * 0.8) + cineSpin, 44);
      }
    }
    // computers: the duel opens on the opposing trainer, who throws the seed
    if (!foes.length && ctx.trainerId && field.npcEmote && clock < 1.1 && phase === 'fight') {
      const stand = field.getNpcPos(ctx.trainerId);
      if (stand) {
        const opening = shot(stand, 3.5 - clock * 0.5, 0.1, 0, 40, 0.35);
        opening.face = Math.atan2(field.player.x - stand.x, field.player.z - stand.z) + 0.5;
        return opening;
      }
    }
    if (clock < introUntil && foe) {
      const t = 1 - (introUntil - clock) / introLength;
      return shot(foe.pos, 3.8 + t * 1.3, 0.16 + t * 0.1, 0.9 - t * 0.9, 42);
    }
    return null;
  }

  function update(dt: number, _elapsed: number) {
    if (finish && (paused || phase !== 'fight')) field.takeDash?.(); // never bank a dodge press
    if (!finish || paused) return;
    if (slowLeft > 0) {
      slowLeft -= dt; // measured in real time
      dt *= slowScale;
    }
    clock += dt;
    if (clock >= thudAt) {
      thudAt = Infinity;
      if (fainting) cries.on?.body('fall', fainting.pos);
    }
    gameStore.getState().playTimeSeconds += dt;

    updateThrowsAndFlashes(dt);
    sayBark();
    if (phase === 'fight' && !sigHold && !solo && DETAIL_IN_BATTLE) wearDetail();

    if (phase === 'fight') {
      if (sigHold) {
        sigHold.left -= dt; // signature cut-in: everything waits on the caster
        if (sigHold.left <= 0) launchSignature();
      } else if (freeze > 0) {
        freeze -= dt; // hit-stop: the whole skirmish holds its breath for a beat
      } else if (foes.length > 0 && allies.length > 0) {
        if (!foe) aimAt(nearestFoe(allies[0].pos));
        if (solo && !solo.cast) solo = null;
        if (!solo) wearOff(dt);
        for (const f of all()) {
          if (phase !== 'fight') break;
          if (solo && f !== solo) continue;
          act(f, dt);
        }
      }
    } else if (phase === 'capture') {
      updateOrb();
    } else if (phase === 'faint' && clock >= until) {
      afterFaint();
    } else if (phase === 'end' && clock >= until) {
      evolveOrFinish();
    } else if (phase === 'evolve' && evo) {
      updateEvolution(dt);
    }

    if (!finish) return;

    const threats = phase === 'fight' && !sigHold && !solo ? foes.filter((f) => f.cast && !isForSelf(f.cast.move)) : [];
    warnings.forEach((w, i) => {
      const cast = threats[i]?.cast;
      w.group.visible = !!cast;
      if (!cast) return;
      const remaining = Math.max(0, cast.hit - clock);
      const locked = remaining <= cast.lock;
      w.group.position.set(cast.aim.x, getGroundHeight(cast.aim.x, cast.aim.z) + 0.06, cast.aim.z);
      w.group.scale.setScalar((cast.signature ? SIGNATURE_RADIUS : (cast.move.fx?.radius ?? HIT_RADIUS)) / HIT_RADIUS);
      const total = cast.signature ? ENEMY_SIGNATURE_WINDUP : cast.leapFrom ? 0.95 : 0.87;
      w.fill.scale.setScalar(Math.max(0.05, 1 - remaining / total));
      w.filled.value = w.fill.scale.x;
      w.ringMat.color.setHex(locked ? 0xff3524 : 0xffa53c);
      w.fillMat.color.setHex(locked ? 0xff3524 : 0xff8a3c);
      w.fillMat.opacity = locked ? 0.42 + 0.2 * Math.sin(clock * 40) : 0.26;
    });

    // Feed the lock-on battle camera
    field.target = selected && selected.model.group.visible ? selected.pos : null;
    field.bulk = selected ? selected.dyn.bulk : 1;
    field.lookAt = foe && foe.mon.currentHp > 0 ? foe.pos : null;
    field.cine = stageCamera(dt);
    hud.cinema?.(!!sigHold || !!solo || phase === 'evolve');

    const bounds = new THREE.Box3().expandByPoint(field.player);
    for (const f of all()) {
      // Elastic burst-out pop-in animation from thrown Bond Seed!
      if (f.spawnAnim < 1) {
        f.spawnAnim = Math.min(1, f.spawnAnim + dt * 3.6);
        const s = 0.14 + 0.86 * (1 - Math.pow(1 - f.spawnAnim, 3));
        f.model.group.scale.setScalar(f.baseScale * s);
        f.model.setGlowWhite(Math.max(0, 1 - f.spawnAnim * 1.4));
      }

      bodyLanguage(f, dt);
      bounds.expandByPoint(f.pos);
      f.ring.visible = f.mon.currentHp > 0 && f.model.group.visible && phase !== 'evolve';
      f.ring.position.copy(f.pos);
      f.ring.position.y += 0.04;
      f.ring.material.color.setHex(isFoe(f) ? 0xff4b3e : f === selected ? 0xffda35 : 0x25e7fa);
      f.ring.material.opacity = f === selected ? 0.95 : f === foe ? 0.85 : isFoe(f) ? 0.45 : 0.38;
      f.ring.scale.setScalar(f === selected ? 1.2 + 0.07 * Math.sin(clock * 5.2) : f === foe ? 1.25 : isFoe(f) ? 0.95 : 0.8);
      f.timers.forEach((ring, bad) => {
        const left = Math.max(0, ...f.effects.map((e) => (isTrouble(e) === !!bad ? e.left / e.seconds : 0)));
        ring.visible = f.ring.visible && left > 0 && phase === 'fight';
        if (!ring.visible) return;
        ring.position.copy(f.pos);
        ring.position.y += REALISTIC ? 0.2 : 0.06; // above the relief of the ground, which the light of the other marks ignores
        ring.scale.setScalar(Math.min(1.6, 1.15 * Math.sqrt(f.dyn.bulk)));
        ring.geometry.setDrawRange(0, Math.ceil(left * TIMER_STEPS) * 6);
      });
      if (phase === 'end' && !isFoe(f) && f.mon.currentHp > 0) f.model.setAnim('celebrate');
      if (REALISTIC) {
        // eyes on the opponent, and ready for it
        const rival = f.quarry && all().includes(f.quarry) && f !== selected ? f.quarry : isFoe(f) ? (selected ?? allies[0]) : foe;
        const seen = !!rival && rival.mon.currentHp > 0 && rival.model.group.visible && phase !== 'evolve' && phase !== 'end';
        f.model.setFocus?.(seen ? gazeAt.copy(rival.pos).setY(rival.pos.y + 0.75 * rival.dyn.bulk) : null, phase === 'fight');
      }
      f.model.update(dt, clock);
    }

    for (const tr of pendingThrows) {
      bounds.expandByPoint(tr.to);
    }

    bounds.getCenter(field.focus!);
    field.spread = bounds.getSize(new V()).length();
    fx.seenBy?.(world.camera);
    fx.update(dt, clock);
    paint();
  }

  /** Dev and test helper: fills every fighter's signature meter. */
  function fillBurst() {
    for (const f of all()) if (!isFoe(f) || ctx.kind !== 'wild') f.burst = BURST_MAX;
  }

  /** Dev and test helper: leaves every opposing creature on 1 HP. */
  function weakenFoes() {
    for (const mon of ctx.enemyParty) if (mon.currentHp > 1) mon.currentHp = 1;
  }

  /** Dev helper: the lead partner's first damaging move lands on the opponent right now. */
  function testHit() {
    const f = allies[0];
    if (!f || !foe) return false;
    const index = Math.max(0, f.moves.findIndex((m) => m.power > 0));
    const move = f.moves[index];
    f.cast = { move, index, target: foe, aim: foe.pos.clone(), hit: clock, lock: ALLY_LOCK, fired: true, leapFrom: null, signature: false };
    impact(f);
    return true;
  }

  return { start, update, fillBurst, weakenFoes, testHit };
}

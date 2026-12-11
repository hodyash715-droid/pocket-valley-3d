import * as THREE from 'three';
import { getSpecies } from '../data/creatures';
import { ITEMS } from '../data/items';
import { disposeObject3D } from '../models/materials';
import { gameStore } from '../state/gameStore';
import {
  calculateCatchChecks,
  calculateDamage,
  calculateXpReward,
  clampStatStage,
  createStatStages,
  getEffectiveSpeed,
  useFieldHealingItem,
  type StatStages,
} from '../systems';
import type {
  AudioEngineAPI,
  BattleContext,
  CreatureInstance,
  CreatureModelHandle,
  ItemId,
  MoveDefinition,
} from '../types/game';
import type { BattleResult, ModelsAndVfxContract, OverworldController } from '../types/modules';
import { getGroundHeight } from '../world/terrain';
import { fitFieldModel } from '../world/wildlife';
import { TYPE_COLORS } from '../data/typesChart';
import { SIGNATURE_IMPACT_TIME } from '../vfx/signature';
import { canEvolve, cooldown, range, techniques } from './fieldRules';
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
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  stages: StatStages;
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
}

// --- Action-battle tuning ---
const BATTLE_SCALE = 1.28;
const HIT_RADIUS = 1.45; // an attack lands if its target is still this close to the aim point
const DASH_TIME = 0.22;
const DASH_SPEED = 13.5;
const DASH_IFRAMES = 0.34;
const DASH_COOLDOWN = 0.95;
const ARENA_RADIUS = 11.5;
const ENEMY_LOCK = 0.42;
const ALLY_LOCK = 0.12;
// Signature moves: a cut-in holds the fight, then the set piece plays out
const ALLY_CUTIN = 0.95;
const ENEMY_CUTIN = 0.75;
const ENEMY_SIGNATURE_WINDUP = 1.3;
const INTRO_TIME = 1.3;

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
  mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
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
  const ringGeo = new THREE.RingGeometry(0.56, 0.62, 40);
  const burstGeo = new THREE.SphereGeometry(0.65, 16, 12);

  // Enemy attack telegraph: the outer ring is the real blast radius, the disc fills up until impact.
  const warning = new THREE.Group();
  const warnMat = new THREE.MeshBasicMaterial({
    color: 0xff9a3c,
    transparent: true,
    opacity: 0.95,
    depthTest: false,
    depthWrite: false,
  });
  const warnFillMat = new THREE.MeshBasicMaterial({
    color: 0xff5a3c,
    transparent: true,
    opacity: 0.3,
    depthTest: false,
    depthWrite: false,
  });
  const warnRing = new THREE.Mesh(new THREE.RingGeometry(HIT_RADIUS - 0.09, HIT_RADIUS, 56), warnMat);
  const warnFill = new THREE.Mesh(new THREE.CircleGeometry(HIT_RADIUS, 40), warnFillMat);
  warnRing.renderOrder = 10;
  warnFill.renderOrder = 9;
  warning.add(warnFill, warnRing);
  warning.rotation.x = -Math.PI / 2;
  warning.visible = false;
  scene.add(warning);

  let ctx: BattleContext;
  let finish: ((result: BattleResult) => void) | null = null;
  let allies: Fighter[] = [];
  let selected: Fighter | null = null;
  let foe: Fighter | null = null;
  const pendingThrows: SummonThrow[] = [];
  const pendingDeployUids = new Set<string>();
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
  let evolving: Fighter | null = null;

  // Drama state: slow motion, signature cut-in, the fighter acting alone, and camera beats
  let slowLeft = 0;
  let slowScale = 1;
  let sigHold: { f: Fighter; target: Fighter; left: number } | null = null;
  let solo: Fighter | null = null;
  let fainting: Fighter | null = null;
  let orbLanded = false;
  let introUntil = 0;
  let introLength = INTRO_TIME;
  let cineSpin = 0;
  const cine = { at: new V(), dist: 4, pitch: 0.3, yaw: 0, fov: 50 };

  const memory = new Map<string, { ready: number[]; next: number; evadeAt: number; burst: number }>();
  const party = () => gameStore.getState().party;
  const say = (text: string, seconds = 1.6) => {
    notice = text;
    noticeUntil = clock + seconds;
  };
  const all = (): Fighter[] => (foe ? [...allies, foe] : [...allies]);

  function spawnFlash(pos: THREE.Vector3, colorHex = 0xfff3cc) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(1.25),
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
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
    const dx = enemyPos.x - field.player.x;
    const dz = enemyPos.z - field.player.z;
    const dist = Math.hypot(dx, dz) || 1;
    const baseAngle = Math.atan2(dx, dz);
    // Spread up to 6 partners naturally in a heroic arc between Hero and enemy
    const fanOffsets = [0, -0.58, 0.58, -1.12, 1.12, -1.55, 1.55];
    const slotIdx = Math.min(allies.length + pendingThrows.length, fanOffsets.length - 1);
    const angle = baseAngle + fanOffsets[slotIdx];
    const landDist = Math.min(Math.max(3.1, dist * 0.55), 5.0);
    const preferred = ground(
      field.player.x + Math.sin(angle) * landDist,
      field.player.z + Math.cos(angle) * landDist
    );
    return vacant(preferred, others);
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
      new THREE.MeshBasicMaterial({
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
      stages: createStatStages(),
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
    };
  }

  function retire(f: Fighter, withRecallFlash = false) {
    if (withRecallFlash) {
      spawnFlash(f.pos, 0xff5555);
    }
    memory.set(f.mon.uid, { ready: f.ready, next: f.next, evadeAt: f.evadeAt, burst: f.burst });
    remove(f.model);
    f.ring.removeFromParent();
    f.ring.material.dispose();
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
      if (control || !selected) select(fighter);
      paint();
    });
  }

  function summonEnemy(enemyMon: CreatureInstance, wildModel: CreatureModelHandle | null) {
    if (wildModel) {
      // Wild monster is ALREADY standing right there live in the 3D overworld!
      foe = spawn(enemyMon, wildModel, allies, undefined, false);
      announceEnemy();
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
    const enemyLand = vacant(
      ground(trainerOrigin.x + (dx / dist) * landDist, trainerOrigin.z + (dz / dist) * landDist),
      allies
    );

    queueBallThrow(trainerOrigin, enemyLand, 0.05, () => {
      if (!finish) return;
      foe = spawn(enemyMon, null, allies, enemyLand, true);
      foe.model.group.rotation.y = Math.atan2(
        field.player.x - foe.pos.x,
        field.player.z - foe.pos.z
      );
      spawnFlash(foe.pos, 0xff8a70);
      field.dust?.(foe.pos.x, foe.pos.z, 5, 1.3);
      audio.playSfx('orb-absorb');
      announceEnemy();
      paint();
    });
  }

  function announceEnemy() {
    if (!foe) return;
    gameStore.registerSeen(foe.mon.speciesId);
    foe.next = clock + 2.2;
    say((ctx.trainerName ?? 'Wild') + ' · ' + name(foe.mon) + ' joined the battle!', 2);
    if (ctx.trainerName !== 'Practice') {
      // Opening beat: the camera swings in on the opponent under a title card
      const first = ctx.enemyParty.every((m) => m.currentHp > 0 || m === foe!.mon) && clock < 1.5;
      introLength = first ? INTRO_TIME : 0.9;
      introUntil = clock + introLength;
      hud.title?.(
        ctx.kind === 'wild' ? 'A wild creature appears' : `${ctx.trainerName ?? 'Opponent'} sends out`,
        name(foe.mon),
        TYPE_COLORS[getSpecies(foe.mon.speciesId).type]
      );
    }
  }

  function start(context: BattleContext): Promise<BattleResult> {
    if (finish) throw Error('Battle already active');
    ctx = context;
    clock = 0;
    itemReady = 0;
    freeze = 0;
    paused = false;
    phase = 'fight';
    evolving = null;
    slowLeft = 0;
    sigHold = null;
    solo = null;
    fainting = null;
    orbLanded = false;
    introUntil = 0;
    cineSpin = 0;
    memory.clear();
    clearThrowsAndFlashes();

    field.focus = field.player.clone();
    allies = [];
    selected = null;
    foe = null;

    // Recall walking buddy silently if it happened to be outside, so it bursts fresh from the thrown Bond Seed!
    const existingLead = field.takeLead();
    if (existingLead) remove(existingLead);

    const wildModel = ctx.kind === 'wild' ? field.takeWild() : null;
    const enemyMon = ctx.enemyParty[ctx.enemyActiveIndex];
    summonEnemy(enemyMon, wildModel);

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

    gameStore.setActiveBattle(ctx);
    audio.playMusic(ctx.kind === 'wild' ? 'wild-battle' : 'trainer-battle');

    deploy(ctx.playerActiveIndex, true, 0);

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
    until = clock + 1.65;
    say(message, 2);
    for (const f of all()) {
      f.cast = null;
      f.order = null;
    }
    warning.visible = false;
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
      let ally = allies.find((a) => a.mon === mon);
      if (!ally) {
        ally = spawn(mon, null, all(), pickAllyLandingPos(all()), true);
        allies.push(ally);
      }
      evolving = ally;
      phase = 'evolve';
      until = clock + 1.6;
      evolving.model.setAnim('evolve');
      audio.playMusic('evolution');
      fx.spawnEvolutionSparkles(center(evolving.pos));
      say(`${name(mon)} is glowing... it is blooming into a new form!`, 2);
      return;
    }
    clearThrowsAndFlashes();
    for (const f of all()) retire(f, false);
    allies = [];
    selected = null;
    foe = null;
    fx.clear();
    warning.visible = false;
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

  function transform() {
    const f = evolving!;
    const from = f.mon.speciesId;
    const to = getSpecies(from).evolvesTo!;
    const pos = f.pos.clone();
    gameStore.applyEvolution({ creatureUid: f.mon.uid, fromSpeciesId: from, toSpeciesId: to });
    remove(f.model);
    f.model = models.createCreatureModel(to);
    fitFieldModel(f.model);
    f.model.group.scale.multiplyScalar(BATTLE_SCALE);
    f.baseScale = f.model.group.scale.x;
    f.pos = f.model.group.position;
    f.pos.copy(pos);
    scene.add(f.model.group);
    spawnFlash(pos, 0xfff5d6);
    fx.spawnEvolutionSparkles(center(pos));
    audio.playSfx('level-up');
    say(`${getSpecies(from).name} evolved into ${name(f.mon)}!`, 2.2);
    evolving = null;
    phase = 'end';
    until = clock + 1.5;
  }

  function faint(f: Fighter) {
    phase = 'faint';
    until = clock + 0.85;
    // Finishing blow: a beat of slow motion while the camera closes in on the fallen creature
    fainting = f;
    sigHold = null;
    solo = null;
    slowLeft = Math.max(slowLeft, 0.55);
    slowScale = 0.3;
    hud.flash?.('#ffffff', 0.3);
    for (const actor of all()) {
      actor.cast = null;
      actor.order = null;
    }
    warning.visible = false;
    f.model.setAnim('faint');
    if (f !== foe) field.heroEmote?.('flinch');
    audio.playSfx('faint');
    say(`${name(f.mon)} fainted!`);
  }

  function afterFaint() {
    if (foe && !foe.mon.currentHp) {
      const xp = Math.max(
        1,
        Math.round(calculateXpReward(foe.mon, ctx.kind) / Math.max(1, allies.length))
      );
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
      const next = ctx.enemyParty.findIndex((m) => m.currentHp > 0);
      if (next < 0) {
        end('win', `Victory · ${reward} · +${ctx.rewardCoins} G`);
        return;
      }
      retire(foe, true);
      foe = null;
      ctx.enemyActiveIndex = next;
      summonEnemy(ctx.enemyParty[next], null);
      say(`${reward} · Next: ${name(ctx.enemyParty[next])}`, 2.3);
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
        deploy(index, true, 0);
      } else if (selected) {
        select(selected);
      }
      if (foe) foe.next = clock + 1.5;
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
    warning.visible = false;
    field.facePlayerToward(foe.pos.x, foe.pos.z);
    orb = models.createCaptureOrbModel(item);
    orb.scale.setScalar(0.36);
    scene.add(orb);
    audio.playSfx('orb-throw');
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
        audio.playSfx('orb-throw');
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
    } else if (key.startsWith('party:')) {
      deploy(Number(key.slice(6)), true, 0);
    } else if (key === 'all') {
      let stagger = 0;
      party().forEach((mon, i) => {
        if (mon.currentHp > 0 && !allies.some((a) => a.mon === mon) && !pendingDeployUids.has(mon.uid)) {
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
        KeyB: 'item:capture-orb',
        KeyH: 'item:potion',
      } as Record<string, string>
    )[e.code];
    if (!key) return;
    e.preventDefault();
    if (!e.repeat) command(key);
  });

  function paint() {
    const enemyMon = foe?.mon ?? ctx.enemyParty[ctx.enemyActiveIndex];
    const selectedMon = selected?.mon ?? party()[ctx.playerActiveIndex] ?? party()[0];
    const activeMoves = selected ? selected.moves : selectedMon ? techniques(selectedMon) : [];
    const remaining = selected ? selected.ready.map((t) => Math.max(0, t - clock)) : [0, 0, 0, 0];
    const maxCooldowns = selected
      ? selected.moves.map((m) => cooldown(m, selected!.mon, selected!.stages))
      : [1, 1, 1, 1];

    const tags: FieldTagView[] = [];
    if (foe && foe.model.group.visible && foe.mon.currentHp > 0) {
      tags.push({
        id: 'foe',
        label: name(foe.mon),
        level: foe.mon.level,
        role: ctx.kind === 'wild' ? 'wild' : 'trainer',
        hp: foe.mon.currentHp,
        maxHp: foe.mon.maxHp,
        pos: foe.pos.clone(),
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
        });
      }
    }

    hud.render({
      ctx,
      party: party(),
      active: allies.map((a) => a.mon),
      selected: selectedMon,
      enemy: enemyMon,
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
          : 'WASD move · Space dodge · 1–4 attack · 5 signature · Tab switch partner · F send everyone',
      tags,
      camera: world.camera,
      dash: selected ? Math.max(0, selected.dashReady - clock) / DASH_COOLDOWN : 0,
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

  function gainBurst(f: Fighter, amount: number) {
    if (f === foe && ctx.kind === 'wild') return; // wild creatures never use a signature move
    const before = f.burst;
    f.burst = Math.min(BURST_MAX, f.burst + amount * (f === foe ? 0.7 : 1));
    if (before < BURST_MAX && f.burst >= BURST_MAX && f !== foe) {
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
    const enemy = f === foe;
    const move = signatureMove(f.mon, enemy);
    const hold = enemy ? ENEMY_CUTIN : ALLY_CUTIN;
    f.burst = 0;
    f.order = null;
    f.face = Math.atan2(target.pos.x - f.pos.x, target.pos.z - f.pos.z);
    f.model.group.rotation.y = f.face;
    f.model.setAnim('idle');
    audio.playSfx('burst-charge');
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
    castSignature(f, target, f !== foe); // the player's own signature plays out uninterrupted
  }

  function castSignature(f: Fighter, target: Fighter, alone: boolean) {
    const enemy = f === foe;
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
    if (alone) solo = f;
  }

  function impact(f: Fighter) {
    const { move, target, aim, leapFrom, signature } = f.cast!;
    f.cast = null;
    if (signature) solo = null;
    if (leapFrom) field.dust?.(f.pos.x, f.pos.z, 6, 1.6);
    if (!all().includes(target) || !target.mon.currentHp) return;
    if (move.statusEffect) {
      const { stat, stages } = move.statusEffect;
      target.stages[stat] = clampStatStage(target.stages[stat] + stages);
      say(`${name(target.mon)} · ${stat.toUpperCase()}${stages > 0 ? ' ↑' : ' ↓'}`, 0.9);
      hud.popup?.(target.pos.clone(), `${stat.toUpperCase()} ${stages > 0 ? '▲' : '▼'}`, stages > 0 ? 'buff' : 'debuff', world.camera);
      return;
    }
    const hit = calculateDamage(f.mon, target.mon, move, f.stages, target.stages);
    // A partner's signature cannot be avoided; an opponent's can be outrun or dashed through
    const avoided = signature
      ? f === foe && (target.dodgeUntil > clock || target.pos.distanceTo(aim) > SIGNATURE_RADIUS)
      : target.dodgeUntil > clock || target.pos.distanceTo(aim) > HIT_RADIUS || hit.missed;
    if (avoided) {
      say(`${name(target.mon)} dodged!`, 0.95);
      hud.popup?.(target.pos.clone(), 'DODGE', 'dodge', world.camera);
      return;
    }
    let damage = hit.damage;
    const countered = f.counter;
    if (countered) {
      damage = Math.round(damage * 1.5);
      f.counter = false;
    }
    target.mon.currentHp = Math.max(0, target.mon.currentHp - damage);
    target.model.triggerHit();
    const strong = signature || hit.effectiveness > 1 || hit.isCritical || countered;
    fx.spawnHitBurst(center(target.pos), strong);
    if (signature) {
      audio.playSfx('burst-hit');
      hud.flash?.(move.type === 'normal' || move.type === 'wind' ? '#fff2c4' : TYPE_COLORS[move.type], 0.42);
      slowLeft = Math.max(slowLeft, 0.5);
      slowScale = 0.3;
    } else {
      fx.spawnTypeImpact(move.type, center(target.pos), strong);
      audio.playSfx(
        hit.effectiveness > 1 ? 'hit-super' : hit.effectiveness < 1 ? 'hit-weak' : 'hit-normal'
      );
      if (strong) hud.flash?.('#ffffff', 0.2);
      gainBurst(f, strong ? 30 : 22);
      gainBurst(target, 12);
    }
    hud.damage(target.pos.clone(), damage, strong, world.camera, signature);

    // Impact feel: a beat of hit-stop, camera shake and knockback away from the attacker
    freeze = Math.max(freeze, signature ? 0.2 : strong ? 0.11 : 0.06);
    field.shake?.(signature ? 1 : strong ? 0.55 : 0.28);
    const kx = target.pos.x - f.pos.x;
    const kz = target.pos.z - f.pos.z;
    const kl = Math.hypot(kx, kz) || 1;
    const push = (signature ? 8 : strong ? 5.2 : 3.4) * (target === foe && ctx.kind !== 'wild' ? 0.7 : 1);
    target.knockX = (kx / kl) * push;
    target.knockZ = (kz / kl) * push;
    if (target === foe) target.next += 0.12;

    say(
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
    if (!target.mon.currentHp) faint(target);
  }

  function beginCast(f: Fighter, index: number, target: Fighter, windup: number, leap = false) {
    const move = f.moves[index];
    const enemy = f === foe;
    const victim = move.statusEffect?.target === 'self' ? f : target;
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
    if (move.power > 0) fx.spawnCharge(move.type, center(f.pos), windup); // gathering energy sells the wind-up
    f.ready[index] = clock + cooldown(move, f.mon, f.stages);
    f.next = clock + (enemy ? 1.95 : 1.0);
    f.order = null;
    f.chase = 0;
  }

  function act(f: Fighter, dt: number) {
    if (!foe || allies.length === 0) return;
    const enemy = f === foe;
    const manual = f === selected;
    const target = enemy
      ? allies.reduce((a, b) => (a.pos.distanceTo(f.pos) < b.pos.distanceTo(f.pos) ? a : b))
      : foe;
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
      f.dashReady = clock + DASH_COOLDOWN;
      f.dodgeUntil = clock + DASH_IFRAMES;
      f.order = null;
      if (f.cast && !f.cast.fired) {
        f.ready[f.cast.index] = clock; // an interrupted wind-up is refunded
        f.cast = null;
      }
      audio.playSfx('run-away');
      field.dust?.(f.pos.x, f.pos.z, 5, 1.4);
      // Perfect dodge: slipping an attack at the last moment powers up the next hit
      const incoming = foe.cast;
      if (
        incoming &&
        incoming.move.power > 0 &&
        incoming.hit - clock < 0.36 &&
        incoming.aim.distanceTo(f.pos) < HIT_RADIUS + 0.3
      ) {
        f.counter = true;
        gainBurst(f, 34);
        say('Perfect dodge! Next hit is a counter!', 1.4);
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
        f.evadeAt = clock + 4.8;
        if (Math.random() < Math.min(0.55, 0.2 + getEffectiveSpeed(f.mon, f.stages) * 0.006)) {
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
        }
      } else if (!cast.fired && cast.hit - clock <= 0.38) {
        cast.fired = true;
        f.model.triggerAttack(
          cast.move.category === 'status' ? 'boost' : cast.move.category === 'special' ? 'ranged' : 'melee'
        );
        void fx.spawnMoveVfx(cast.move.vfx, center(f.pos), center(cast.aim));
      }
      if (clock >= cast.hit) impact(f);
      return;
    }

    // Auto partners and trainers' creatures unleash their signature as soon as the meter is full
    if (!manual && f.burst >= BURST_MAX && clock >= f.next && distance <= SIGNATURE_RANGE) {
      startSignature(f, target, enemy);
      return;
    }

    // All non-selected active partners (and enemy) choose & fire moves autonomously!
    if (!manual && f.order === null && clock >= f.next) {
      const available = f.moves
        .map((move, i) => ({
          move,
          i,
          score: (move.power || 12) * (range(move) >= distance ? 1 : 0.65) * (0.65 + Math.random() * 0.7),
        }))
        .filter((o) => f.ready[o.i] <= clock && (o.move.power > 0 || Math.random() < 0.12));
      f.order = available.sort((a, b) => b.score - a.score)[0]?.i ?? null;
      f.orderAt = clock;
    }

    const index = f.order;
    const move = index === null ? null : f.moves[index];
    const reach = move ? range(move) : 3.8;
    const speed = Math.min(5.2, 2.5 + getEffectiveSpeed(f.mon, f.stages) * 0.045);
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
        const runSpeed = Math.min(6.6, 4.3 + getEffectiveSpeed(f.mon, f.stages) * 0.03);
        moving = slide(f, ix * runSpeed * dt, iz * runSpeed * dt);
        faceAngle = Math.atan2(ix, iz);
      }
    } else if (distance > reach - 0.15) {
      moving = step(f, dx, dz, Math.min(dt * speed, distance - reach + 0.16));
      // A melee opponent that cannot catch its target pounces instead of trailing forever
      if (enemy && move && index !== null && move.vfx === 'tackle') {
        f.chase += dt;
        if (f.chase > 1.1 && distance < 6.2 && clock >= f.next && f.ready[index] <= clock) {
          beginCast(f, index, target, 0.95, true);
          return;
        }
      }
    } else if (move && index !== null && clock >= f.next && f.ready[index] <= clock) {
      beginCast(f, index, target, enemy ? 0.87 : 0.55);
    } else if (!enemy && distance < 1.9) {
      // Gentle battle strafing so multiple allies fan around the enemy smoothly
      moving = step(f, dz * f.side * 0.5, -dx * f.side * 0.5, dt * 1.4);
    }

    turn(f, faceAngle, dt);
    f.model.setAnim(moving ? 'walk' : 'idle');
  }

  /** Camera direction for the dramatic beats. Yaw 0 looks from the partner's side, PI from the opponent's. */
  function stageCamera(dt: number) {
    const shot = (at: THREE.Vector3, dist: number, pitch: number, yaw: number, fov: number) => {
      cine.at.copy(at);
      cine.dist = dist;
      cine.pitch = pitch;
      cine.yaw = yaw;
      cine.fov = fov;
      return cine;
    };
    const front = (f: Fighter) => (f === foe ? 0.85 : Math.PI * 0.82); // a side-on angle keeps the partner out of the way
    if (sigHold) return shot(sigHold.f.pos, 3.7, 0.16, front(sigHold.f), 40); // close-up on the caster
    if (solo?.cast) return shot(solo.cast.aim, 7.6, 0.36, 0.5, 54); // pull wide for the set piece
    if (phase === 'faint' && fainting) return shot(fainting.pos, 4.3, 0.28, front(fainting), 42);
    if (phase === 'capture' && foe && orbLanded) return shot(foe.pos, 3.0, 0.42, 0.9, 38);
    if (phase === 'evolve' && evolving) {
      cineSpin += dt * 0.5;
      return shot(evolving.pos, 4.7, 0.25, Math.PI * 0.8 + cineSpin, 42);
    }
    if (phase === 'end' && (outcome === 'win' || outcome === 'caught')) {
      const star = outcome === 'caught' && foe ? foe : (selected ?? allies[0]);
      if (star) {
        cineSpin += dt * 0.45;
        return shot(star.pos, 4.5, 0.2, (star === foe ? 0.2 : Math.PI * 0.8) + cineSpin, 44);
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
    gameStore.getState().playTimeSeconds += dt;

    updateThrowsAndFlashes(dt);

    if (phase === 'fight') {
      if (sigHold) {
        sigHold.left -= dt; // signature cut-in: everything waits on the caster
        if (sigHold.left <= 0) launchSignature();
      } else if (freeze > 0) {
        freeze -= dt; // hit-stop: the whole skirmish holds its breath for a beat
      } else if (foe && allies.length > 0) {
        if (solo && !solo.cast) solo = null;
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
    } else if (phase === 'evolve' && evolving) {
      evolving.model.setGlowWhite(1 - Math.max(0, until - clock) / 1.6);
      if (clock >= until) transform();
    }

    if (!finish) return;

    warning.visible = phase === 'fight' && !sigHold && !solo && !!foe?.cast && foe.cast.move.power > 0;
    if (warning.visible && foe?.cast) {
      const cast = foe.cast;
      const remaining = Math.max(0, cast.hit - clock);
      const locked = remaining <= cast.lock;
      warning.position.set(cast.aim.x, getGroundHeight(cast.aim.x, cast.aim.z) + 0.06, cast.aim.z);
      warning.scale.setScalar(cast.signature ? SIGNATURE_RADIUS / HIT_RADIUS : 1);
      const total = cast.signature ? ENEMY_SIGNATURE_WINDUP : cast.leapFrom ? 0.95 : 0.87;
      warnFill.scale.setScalar(Math.max(0.05, 1 - remaining / total));
      warnMat.color.setHex(locked ? 0xff3524 : 0xffa53c);
      warnFillMat.color.setHex(locked ? 0xff3524 : 0xff8a3c);
      warnFillMat.opacity = locked ? 0.42 + 0.2 * Math.sin(clock * 40) : 0.26;
    }

    // Feed the lock-on battle camera
    field.target = selected && selected.model.group.visible ? selected.pos : null;
    field.lookAt = foe && foe.mon.currentHp > 0 ? foe.pos : null;
    field.cine = stageCamera(dt);
    hud.cinema?.(!!sigHold || !!solo);

    const bounds = new THREE.Box3().expandByPoint(field.player);
    for (const f of all()) {
      // Elastic burst-out pop-in animation from thrown Bond Seed!
      if (f.spawnAnim < 1) {
        f.spawnAnim = Math.min(1, f.spawnAnim + dt * 3.6);
        const s = 0.14 + 0.86 * (1 - Math.pow(1 - f.spawnAnim, 3));
        f.model.group.scale.setScalar(f.baseScale * s);
        f.model.setGlowWhite(Math.max(0, 1 - f.spawnAnim * 1.4));
      }

      bounds.expandByPoint(f.pos);
      f.ring.visible = f.mon.currentHp > 0 && f.model.group.visible;
      f.ring.position.copy(f.pos);
      f.ring.position.y += 0.04;
      f.ring.material.color.setHex(f === foe ? 0xff4b3e : f === selected ? 0xffda35 : 0x25e7fa);
      f.ring.material.opacity = f === selected ? 0.95 : f === foe ? 0.8 : 0.38;
      f.ring.scale.setScalar(f === selected ? 1.2 + 0.07 * Math.sin(clock * 5.2) : f === foe ? 1.25 : 0.8);
      if (phase === 'end' && f !== foe && f.mon.currentHp > 0) f.model.setAnim('celebrate');
      f.model.update(dt, clock);
    }

    for (const tr of pendingThrows) {
      bounds.expandByPoint(tr.to);
    }

    bounds.getCenter(field.focus!);
    field.spread = bounds.getSize(new V()).length();
    fx.update(dt, clock);
    paint();
  }

  /** Dev and test helper: fills every fighter's signature meter. */
  function fillBurst() {
    for (const f of all()) if (f !== foe || ctx.kind !== 'wild') f.burst = BURST_MAX;
  }

  return { start, update, fillBurst };
}

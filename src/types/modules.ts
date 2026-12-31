import type { Soundscape } from '../world/soundscape';
import type { Atmosphere } from '../world/atmosphere';
import type * as THREE from 'three';
import type {
  NpcRole,
  AudioEngineAPI,
  BattleContext,
  CameraMode,
  CharacterModelHandle,
  CreatureInstance,
  CreatureModelHandle,
  ElementType,
  EvolutionEvent,
  GameState,
  InteractableHint,
  ItemId,
  NpcDefinition,
  SignDefinition,
  StarterOrbPedestal,
  StatGainSummary,
  VfxType,
  ZoneBounds,
} from './game';
import type { TrainerStyle } from './game';

/** Contract for `src/models/` and `src/vfx/` (creature-artist) */
export interface ModelsAndVfxContract {
  createCreatureModel(speciesId: string): CreatureModelHandle;
  /** Computers only (no-ops elsewhere): high-detail creature models are fetched when the game asks for them. */
  warmCreatureDetail(speciesIds: readonly string[], withEvolution?: boolean): void;
  creatureDetailPending(speciesId: string): boolean;
  creatureUpgradeReady(handle: CreatureModelHandle): boolean;
  whenCreatureDetail(speciesId: string, capMs: number): Promise<void>;
  /** Phones: detailed models for the two who fight, and only for the fight. */
  inDetail<T>(make: () => T): T;
  detailForFight(speciesIds: readonly string[], capMs: number): Promise<void>;
  fightDetailReady(handle: CreatureModelHandle): boolean;
  createCharacterModel(options: {
    isPlayer?: boolean;
    id?: string;
    role?: NpcRole;
    shirtColor: number;
    hatColor?: number;
    hairColor: number;
  }): CharacterModelHandle;
  /** People who are not human beings (data/folk.ts). */
  createFolkModel(folk: string): CharacterModelHandle;
  createCaptureOrbModel(kind?: 'capture-orb' | 'super-orb'): THREE.Group;
  createGymBadgeModel(): THREE.Group;
  BattleVfxManager: new (scene: THREE.Scene) => BattleVfxController;
}

export interface BattleVfxController {
  spawnMoveVfx(vfx: VfxType, from: THREE.Vector3, to: THREE.Vector3): Promise<void>;
  spawnHitBurst(pos: THREE.Vector3, superEffective: boolean): void;
  spawnCharge(type: ElementType, pos: THREE.Vector3, duration: number, big?: boolean): void;
  spawnTypeImpact(type: ElementType, pos: THREE.Vector3, strong: boolean): void;
  spawnImpactStreaks?(pos: THREE.Vector3, dx: number, dz: number, color: number, strong: boolean): void;
  spawnSignature(type: ElementType, from: THREE.Vector3, to: THREE.Vector3): void;
  spawnCatchSparkles(pos: THREE.Vector3): void;
  spawnEvolutionSparkles(pos: THREE.Vector3): void;
  spawnEvolutionCharge(type: ElementType, pos: THREE.Vector3, duration: number): void;
  spawnEvolutionBurst(type: ElementType, pos: THREE.Vector3): void;
  /** From whose eyes the effects are seen. */
  seenBy?(camera: THREE.Camera): void;
  update(dt: number, elapsed: number): void;
  clear(): void;
}

/** Callbacks from `src/world/` (world-builder) to `src/main.ts` */
export interface WorldCallbacks {
  onInteractNpc(npc: NpcDefinition): void;
  onInteractSign(sign: SignDefinition): void;
  onInteractStarterOrb(pedestal: StarterOrbPedestal): void;
  /** `carer`: the healer spoken to; none at the healing tray itself. */
  onInteractHealStation(carer?: NpcDefinition): void;
  onInteractMart(): void;
  onWildEncounter(speciesId: string, level: number, zoneName: string): void;
  onTrainerSpotted(npc: NpcDefinition): void;
  onZoneChanged(zone: ZoneBounds): void;
  onLedgeHop(): void;
  onGrassStep(): void;
  onHintChanged(hint: InteractableHint | null): void;
}

export interface FieldAccess {
  focus: THREE.Vector3 | null;
  spread: number;
  player: THREE.Vector3;
  free(x: number, z: number): boolean;
  takeLead(): CreatureModelHandle | null;
  takeWild(): CreatureModelHandle | null;
  getThrowOrigin(): THREE.Vector3;
  getNpcPos(npcId: string): THREE.Vector3 | null;
  facePlayerToward(x: number, z: number): void;
  /** Camera-relative WASD direction on the ground plane while a battle is running (zero when idle). */
  moveInput?: { x: number; z: number };
  /** Returns true once per dodge press (Space) during battle. */
  takeDash?(): boolean;
  /** The partner under direct control and the opponent: drives the lock-on battle camera. */
  target?: THREE.Vector3 | null;
  lookAt?: THREE.Vector3 | null;
  /**
   * Cinematic override of the battle camera: orbit `at` from `dist` away at `pitch`,
   * `yaw` radians round from the usual behind-the-partner angle. Null hands control back.
   */
  cine?: { at: THREE.Vector3; dist: number; pitch: number; yaw: number; fov?: number; lift?: number; /** Compass direction of the camera instead of `yaw`. */ face?: number } | null;
  /** Size of the partner under control (1 = starter sized): the battle camera backs off for big ones. */
  bulk?: number;
  /** Quick zoom punch on a heavy hit (0..1). */
  punch?(amount: number): void;
  /** Camera shake impulse (0..1). */
  shake?(amount: number): void;
  /** A blow lands here: lights the spot and bends the lens (realistic picture; power 0..1). */
  impact?(pos: THREE.Vector3, color: number, power: number): void;
  /** Ground dust puff. */
  dust?(x: number, z: number, count: number, power: number): void;
  /** Short gesture on the hero (throwing a seed, cheering a win). */
  heroEmote?(kind: 'interact' | 'cheer' | 'throw' | 'use' | 'flinch' | 'command' | 'slump'): void;
  /** Computers: gesture on the opposing trainer. */
  npcEmote?(npcId: string, kind: 'cheer' | 'throw' | 'flinch' | 'command' | 'call' | 'slump'): void;
}
export interface OverworldController {
  readonly field: FieldAccess;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  /** Clock and weather of the valley (see world/atmosphere.ts). */
  readonly atmosphere: Atmosphere;
  setTitleFlyover(active: boolean): void;
  setInputEnabled(enabled: boolean): void;
  setCameraMode(mode: CameraMode): void;
  /** Real-time sun and moon shadows on or off (phones turn them off when the frame rate sags). */
  setShadows(on: boolean): void;
  teleportPlayer(x: number, z: number, facing?: number): void;
  /** Computers: fetches and builds the detailed Frostveil Isle ahead of the crossing, and gives it. Null where there is none. */
  prepareIsle(): Promise<THREE.Object3D> | null;
  /** The desert, built the first time somebody goes there. */
  prepareDesert(): Promise<THREE.Object3D>;
  /** The Coral Isles, built the first time somebody sails there. */
  prepareIsles(): Promise<THREE.Object3D>;
  /** The jungle, built the first time somebody walks there. */
  prepareJungle(): Promise<THREE.Object3D>;
  /** The vale of Tickerby, built the first time the train goes there. */
  prepareVale(): Promise<THREE.Object3D>;
  /** The village on Mount Mumble, built the first time somebody walks through the lava tube. */
  prepareVolcano(): Promise<THREE.Object3D>;
  /** The caves of the moles, built the first time the bucket goes down. */
  prepareHollow(): Promise<THREE.Object3D>;
  /** The castle above the clouds, built the first time the player climbs the Long Stair. */
  prepareCastles(): Promise<THREE.Object3D>;
  /** The old park on the moor, built the first time the player steps through the crooked mirror. */
  preparePark(): Promise<THREE.Object3D>;
  /** The big library in the red forest, built the first time the player walks into the book. */
  prepareLibrary(): Promise<THREE.Object3D>;
  /** The valley of the dinosaurs, built the first time the player goes round and round through the stone shell. */
  prepareDale(): Promise<THREE.Object3D>;
  /** The foot of the First Tree, built the first time the player goes through the little door in the stump. */
  prepareTree(): Promise<THREE.Object3D>;
  /** Its crown, built the first time the player climbs the Winding Stair. */
  prepareCrown(): Promise<THREE.Object3D>;
  /** What is still being built between the pictures is finished at once: for the moment behind the veil. */
  finishPlaces(): void;
  /** Merrymoor: the hero gets on a ride and the picture is seen from the seat. Gives the seconds of one ride. */
  takeSeat(kind: 'coaster' | 'wheel' | 'carousel'): number;
  leaveSeat(): void;
  getPlayerPosition(): { x: number; z: number; facing: number };
  setStarterOrbTaken(speciesId: string | null): void;
  playHealingTrayAnimation(orbCount: number): Promise<void>;
  walkNpcTowardPlayer(npcId: string): Promise<void>;
  showNpcAlert(npcId: string, visible: boolean): void;
  /** Computers: hero and trainer step apart before their duel. Resolves at once where there is nothing to do. */
  takePlaces(npcId: string): Promise<void>;
  /** The trainer walks up to the hero again, or is simply put back when the hero has left. */
  leavePlaces(walkBack: boolean): void;
  update(dt: number, elapsed: number): void;
  /** Computers: anything the world must draw off-screen before the frame (mountain shadows). */
  /** Computers: in the caves under the ground, 0 to 1: no daylight reaches the air there. */
  readonly buried: number;
  /** Computers: how bright the lightning is right now, 0 to 1. */
  readonly lightning: number;
  /** Computers: what the ear needs to know. Wind in metres a second, cover 0 (open sky) to 1 (roof), the last stroke of lightning. */
  readonly weatherAround: { wind: number; cover: number; strokes: number; away: number; side: number } | null;
  /** Computers: what there is to hear where the player stands, and which way is right in the picture. */
  readonly soundsAround: { scene: Soundscape; x: number; z: number; rightX: number; rightZ: number } | null;
  prepareFrame?(renderer: THREE.WebGLRenderer, elapsed: number): void;
  /** Computers: goes through what is only drawn in the rain and by lamplight. */
  rehearseFrame?(renderer: THREE.WebGLRenderer): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

/** Callbacks from `src/battle/` (battle-engineer) to UI and main */
export interface BattleUiBridge {
  showMessage(text: string): Promise<void>;
  promptPlayerAction(ctx: BattleContext, activeMon: CreatureInstance): Promise<BattlePlayerCommand>;
  showStatGains(summary: StatGainSummary): Promise<void>;
  updateBattleHud(ctx: BattleContext): void;
  playScreenFlash(): Promise<void>;
}

export type BattlePlayerCommand =
  | { type: 'move'; moveIndex: number }
  | { type: 'item'; itemId: ItemId; targetPartyIndex?: number }
  | { type: 'switch'; partyIndex: number }
  | { type: 'run' };

export interface BattleResult {
  outcome: 'win' | 'caught' | 'run' | 'lose';
  caughtCreature?: CreatureInstance;
  evolution?: EvolutionEvent | null;
}

export interface BattleController {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  startBattle(ctx: BattleContext, ui: BattleUiBridge, audio: AudioEngineAPI): Promise<BattleResult>;
  playEvolutionScene(
    evo: EvolutionEvent,
    ui: BattleUiBridge,
    audio: AudioEngineAPI
  ): Promise<void>;
  update(dt: number, elapsed: number): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

/** Callbacks from `src/ui/` (ui-designer) to `src/main.ts` */
export interface UiCallbacks {
  onNewGame(): void;
  onPractice(): void;
  onContinueGame(): void;
  onChooseStarter(speciesId: string): void;
  onToggleCamera(): void;
  onSetCameraMode(mode: CameraMode): void;
  onToggleRetroFilter(): void;
  onToggleMute(): void;
  /** The language was just changed: every panel is built again in the new one. */
  onLanguageChanged(): void;
  onOpenParty(): void;
  onOpenQuests(): void;
  onOpenDex(): void;
  onOpenSettings(): void;
  onSwapParty(idxA: number, idxB: number): void;
  onTransfer(partyIndex: number | null, boxIndex: number | null): void;
  onUseFieldPotion(itemId: ItemId, partyIndex: number): void;
  /** Skill tree: cards taken, a waiting move changed for one in use, everything given back. */
  onPickSkills(partyIndex: number, picks: { tier: number; row: 'attack' | 'strategy'; id: string }[]): void;
  onSwapSkill(partyIndex: number, outId: string, inId: string): void;
  onFreshStart(partyIndex: number): void;
  onBuyItem(itemId: ItemId): boolean;
  onCloseOverlay(): void;
  onContinueAfterVictory(): void;
}

export interface UiController {
  syncState(state: GameState, hasSave: boolean): void;
  showZoneBanner(title: string, subtitle: string): void;
  setInteractHint(hint: InteractableHint | null): void;
  updateMinimap(playerX: number, playerZ: number, playerFacing: number): void;
  /** With `answers`, the player picks one after the last line; resolves with its index (-1 without answers). */
  /** A sign beside the speaker's name: how this trainer's team fights. Null takes it away. */
  showTeamSign(sign: { style: TrainerStyle; atOnce: number } | null): void;
  showDialogue(speaker: string | null, lines: string[], answers?: string[]): Promise<number>;
  openStarterSelector(initialSpeciesId?: string): void;
  closeStarterSelector(): void;
  openMart(): void;
  openParty(): void;
  openDex(): void;
  openQuests(): void;
  openSettings(): void;
  showGymVictory(badgeName: string): void;
  showToast(message: string): void;
  /** Clock and weather chip of the overworld HUD. */
  setSky(hour: number, icon: 'sun' | 'moon' | 'cloud' | 'rain' | 'storm' | 'snow', label: string): void;

  dispose(): void;
}

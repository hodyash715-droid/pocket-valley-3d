import type * as THREE from 'three';

export type ElementType =
  | 'fire'
  | 'water'
  | 'grass'
  | 'electric'
  | 'rock'
  | 'wind'
  | 'metal'
  | 'normal';

export type MoveCategory = 'physical' | 'special' | 'status';

export type VfxType =
  | 'fireball'
  | 'waterjet'
  | 'leafstorm'
  | 'lightning'
  | 'rocksmash'
  | 'windslash'
  | 'cogstrike'
  | 'tackle'
  | 'buff'
  | 'debuff';

export interface StatBlock {
  hp: number;
  atk: number;
  def: number;
  spd: number;
}

/** What lasts for a while. An amount below zero makes it weaker. */
export type EffectKind = 'power' | 'guard' | 'speed' | 'thorns' | 'mend' | 'burn' | 'poison' | 'mark' | 'stun';

export interface TimedEffect {
  on: 'self' | 'enemy';
  kind: EffectKind;
  amount: number;
  /** Seconds of fighting. Used again it starts over, it never adds up. */
  seconds: number;
}

/** What makes a move of a skill tree more than its power. */
export interface MoveFx {
  effects?: TimedEffect[];
  /** Further strikes right after the first, each with this share of its power. */
  extra?: number[];
  /** The further strikes cannot be dodged. */
  homing?: boolean;
  /** Blast radius (a normal attack has 1.45). */
  radius?: number;
  /** From how far it can be used (metres). */
  reach?: number;
  /** Times the usual knock-back; below zero it drags the foe in. */
  push?: number;
  /** Share of the damage that comes back as HP. */
  drain?: number;
  /** It works on the whole side: all partners, or all opponents. */
  team?: boolean;
  /** Fixed wait before it can be used again (seconds). */
  wait?: number;
}

export interface MoveDefinition {
  id: string;
  name: string;
  type: ElementType;
  category: MoveCategory;
  power: number;
  accuracy: number;
  maxPp: number;
  vfx: VfxType;
  description: string;
  statusEffect?: {
    target: 'self' | 'enemy';
    stat: 'atk' | 'def' | 'spd';
    stages: number;
  };
  fx?: MoveFx;
}

export interface MoveSlot {
  moveId: string;
  pp: number;
  maxPp: number;
}

export interface CreatureSpecies {
  id: string;
  dexNumber: number;
  name: string;
  type: ElementType;
  secondaryType?: ElementType;
  title: string;
  description: string;
  baseStats: StatBlock;
  catchRate: number; // 0.15 (hard) to 0.75 (easy)
  baseXpYield: number;
  learnset: { level: number; moveId: string }[];
  evolvesTo?: string;
  evolveLevel?: number;
  palette: {
    primary: number;
    secondary: number;
    accent: number;
    eye: number;
  };
  scale: number;
  isStarter?: boolean;
}

export interface CreatureInstance {
  uid: string;
  speciesId: string;
  nickname?: string;
  level: number;
  xp: number;
  nextLevelXp: number;
  currentHp: number;
  maxHp: number;
  stats: StatBlock;
  moves: MoveSlot[];
  /** Families with a skill tree. Missing on a creature from before the trees, until its first pick. */
  skills?: {
    /** Card ids, two to an evolution: attack, strategy (null = still open). */
    picks: (string | null)[];
    /** Order of the moves; the first four are the buttons. */
    order?: string[];
    /** It had its second element before the trees and keeps it until another is picked. */
    keepsElement?: boolean;
  };
}

export type ItemId = 'capture-orb' | 'super-orb' | 'potion' | 'super-potion' | 'growth-drop' | 'growth-elixir' | 'fresh-start';

export interface ItemDefinition {
  id: ItemId;
  name: string;
  description: string;
  price: number;
  kind: 'orb' | 'heal' | 'xp' | 'reset';
  /** Levels gained at once (kind 'xp') */
  levels?: number;
  catchMultiplier?: number;
  healAmount?: number;
  color: string;
}

export type Inventory = Record<ItemId, number>;

export type ZoneId =
  | 'starter-town'
  | 'route-1'
  | 'crossroads-town'
  | 'sunlit-forest'
  | 'boulder-gym'
  | 'lakeshore-trail'
  | 'tidewater-town'
  | 'ember-pass'
  | 'ember-hall'
  | 'cloud-summit'
  | 'starfall-plateau'
  | 'crown-arena'
  | 'mistfen-marsh'
  | 'stormspire-hall'
  | 'frostveil-harbor'
  | 'frostveil-wilds'
  | 'frostveil-hall'
  | 'sunwell-oasis'
  | 'amber-dunes'
  | 'echo-canyon'
  | 'sun-hall'
  | 'coralhaven'
  | 'palm-shallows'
  | 'whisper-grotto'
  | 'pearl-hall'
  | 'lianaford'
  | 'emerald-tangle'
  | 'root-court'
  | 'heartwood-hall'
  | 'tickerby'
  | 'cogwheel-fields'
  | 'old-foundry'
  | 'hall-of-hours'
  | 'scoria'
  | 'painted-springs'
  | 'blackglass-field'
  | 'crater-hall'
  | 'diggleby'
  | 'toadstool-wood'
  | 'stillmere'
  | 'ring-hall'
  | 'feathergate'
  | 'marble-spans'
  | 'rime-gardens'
  | 'loft-hall'
  | 'stubtown'
  | 'the-midway'
  | 'loop-meadow'
  | 'big-top'
  | 'hushwick'
  | 'redleaf-row'
  | 'inkwell-glade'
  | 'open-page'
  | 'stillhere'
  | 'fern-deep'
  | 'long-skeleton'
  | 'big-step'
  | 'acornwick'
  | 'tree-foot'
  | 'rootwater'
  | 'warm-hollow'
  | 'golden-crown'
  | 'topmost-nest';

export interface Vec2 {
  x: number;
  z: number;
}

export interface Rect2D {
  x: number; // center x
  z: number; // center z
  w: number; // full width
  d: number; // full depth
}

export interface LedgeDefinition {
  id: string;
  x: number;
  z: number;
  width: number;
  /** Direction allowed to jump across: currently '+z' (South) */
  jumpDir: '+z' | '-z' | '+x' | '-x';
}

export interface GrassPatchDefinition {
  id: string;
  zone: ZoneId;
  x: number;
  z: number;
  w: number;
  d: number;
  encounters: { speciesId: string; minLevel: number; maxLevel: number; weight: number }[];
}

export type BuildingKind =
  | 'player-home'
  | 'rival-home'
  | 'prof-lab'
  | 'healing-center'
  | 'item-mart'
  | 'gym-arena';

export interface BuildingDefinition {
  id: string;
  kind: BuildingKind;
  name: string;
  x: number;
  z: number;
  w: number;
  d: number;
  roofColor: number;
  wallColor: number;
  collider: Rect2D;
}

export type NpcRole =
  | 'professor'
  | 'rival'
  | 'nurse'
  | 'merchant'
  | 'villager'
  | 'trainer'
  | 'gym-leader'
  | 'legend';

export interface TrainerPartySpec {
  speciesId: string;
  level: number;
}

export interface NpcDefinition {
  id: string;
  name: string;
  role: NpcRole;
  zone: ZoneId;
  x: number;
  z: number;
  facing: number; // radians, 0 = +Z (South), Math.PI = -Z (North), Math.PI/2 = +X (East), -Math.PI/2 = -X (West)
  sightRange?: number;
  shirtColor: number;
  hatColor?: number;
  hairColor: number;
  dialogueBefore: string[];
  dialogueAfter?: string[];
  party?: TrainerPartySpec[];
  rewardCoins?: number;
  badgeReward?: string;
  /** Trainer only reacts once the player holds this many crests (story gating). */
  requiresBadges?: number;
  /** This opponent only battles once the named opponent has been beaten (Champions' Cup, Zuri in the desert, Rio on the isles, Juno in the jungle). */
  requiresDefeated?: string;
  /** Frostveil Isle, the desert, the Coral Isles and the jungle: the team always grows to this many levels above the player's best creature (max 50). */
  scaleToPlayer?: number;
  /** Not a human being: the model from data/folk.ts that is drawn instead of a person (the moles of Diggleby, the goats of Loftwhistle, the raccoons of Stubtown, the owls of Hushwick, the dodos of Stillhere, the squirrels of Acornwick). */
  folk?: string;
}

export interface SignDefinition {
  id: string;
  x: number;
  z: number;
  title: string;
  lines: string[];
}

export interface StarterOrbPedestal {
  index: number;
  speciesId: string;
  x: number;
  z: number;
}

export interface ZoneBounds {
  id: ZoneId;
  name: string;
  subtitle: string;
  music: MusicTrackId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WorldLayout {
  worldBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  playerSpawn: Vec2;
  zones: ZoneBounds[];
  buildings: BuildingDefinition[];
  grassPatches: GrassPatchDefinition[];
  ledges: LedgeDefinition[];
  ponds: Rect2D[];
  colliders: Rect2D[];
  npcs: NpcDefinition[];
  signs: SignDefinition[];
  starterOrbs: StarterOrbPedestal[];
  healStationPos: Vec2;
  martCounterPos: Vec2;
}

export type GameMode =
  | 'title'
  | 'overworld'
  | 'dialogue'
  | 'starter-select'
  | 'battle'
  | 'evolution'
  | 'mart'
  | 'party'
  | 'dex'
  | 'quests'
  | 'settings'
  | 'victory';

export type CameraMode = 'diorama' | 'third-person' | 'orbit';

export type MusicTrackId =
  | 'title'
  | 'town'
  | 'route'
  | 'wild-battle'
  | 'trainer-battle'
  | 'victory'
  | 'evolution';

export type SfxId =
  | 'ui-select'
  | 'ui-confirm'
  | 'ui-cancel'
  | 'text-blip'
  | 'ledge-hop'
  | 'grass-rustle'
  | 'alert-bang'
  | 'battle-start'
  | 'orb-throw'
  | 'orb-absorb'
  | 'orb-shake'
  | 'catch-success'
  | 'catch-fail'
  | 'hit-normal'
  | 'hit-super'
  | 'hit-weak'
  | 'faint'
  | 'level-up'
  | 'heal-jingle'
  | 'coin'
  | 'run-away'
  | 'badge-fanfare'
  | 'burst-ready'
  | 'burst-charge'
  | 'burst-hit';

export interface AudioEngineAPI {
  unlock(): void;
  playMusic(track: MusicTrackId): void;
  stopMusic(): void;
  playSfx(sfx: SfxId): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  setVolume(vol: number): void;
  getVolume(): number;
  /** Computers: where the sounds of the weather are played into. Nothing before the first key or click. */
  openAir(): { ctx: AudioContext; out: AudioNode } | null;
  /** Computers: the music steps back to `level` (0 to 1) for a while. */
  hush(seconds: number, level: number): void;
  /** Computers: from now on a band plays the music and the fanfares; the synthesizer only stands in for it. */
  hire(band: Band | null): void;
}

export interface Band {
  /** Plays a track through `into`; `failed` is called when it cannot. */
  play(track: MusicTrackId, into: { ctx: AudioContext; out: AudioNode }, failed: () => void): void;
  rest(): void;
  /** Plays a short fanfare in place of the sound effect: for how many seconds the music should make room, or 0 when it has none. */
  fanfare(sfx: SfxId, into: { ctx: AudioContext; out: AudioNode }): number;
}

export type CreatureAnimState =
  | 'idle'
  | 'walk'
  | 'attack'
  | 'hit'
  | 'faint'
  | 'celebrate'
  | 'evolve';

/** Picks the attack animation: a lunge, a launch from where it stands, or a self-boost. */
export type CreatureAttackStyle = 'melee' | 'ranged' | 'boost';

export interface CreatureModelHandle {
  group: THREE.Group;
  speciesId: string;
  setAnim(state: CreatureAnimState): void;
  triggerAttack(style?: CreatureAttackStyle): void;
  triggerHit(): void;
  /** Battle body language: forward lean and sideways roll (radians) plus squash (+) or stretch (-). */
  setBody?(pitch: number, roll: number, squash: number): void;
  /** Computers: who the creature is watching (world place of their face), and whether it expects a blow. */
  setFocus?(target: THREE.Vector3 | null, alert?: boolean): void;
  setGlowWhite(amount: number): void; // 0..1 for evolution morph & hit flash
  update(dt: number, elapsed: number): void;
  dispose(): void;
}

export interface CharacterModelHandle {
  group: THREE.Group;
  setMoving(moving: boolean, running?: boolean): void;
  /** Mid-air pose while jumping (optional: not every model has one). */
  setAirborne?(on: boolean): void;
  /** Plays a short one-off gesture, then returns to idle. */
  emote?(kind: 'interact' | 'cheer' | 'throw' | 'land' | 'use' | 'flinch' | 'command' | 'call' | 'slump'): void;
  setAlert(visible: boolean): void;
  triggerHop(): void;
  update(dt: number, elapsed: number): void;
  dispose(): void;
}

/** How a trainer's team fights together. */
export type TrainerStyle = 'attacker' | 'defender' | 'weakener' | 'healer';

export interface BattleContext {
  kind: 'wild' | 'rival' | 'trainer' | 'gym-leader';
  trainerId?: string;
  trainerName?: string;
  trainerDialogueAfter?: string[];
  rewardCoins: number;
  badgeReward?: string;
  enemyParty: CreatureInstance[];
  enemyActiveIndex: number;
  /** So many opponents stand on the field at the same time (1 when missing). */
  onField?: number;
  style?: TrainerStyle;
  playerActiveIndex: number;
  canRun: boolean;
  canCatch: boolean;
}

export interface StatGainSummary {
  creatureName: string;
  oldLevel: number;
  newLevel: number;
  hpGain: number;
  atkGain: number;
  defGain: number;
  spdGain: number;
  learnedMoveName?: string;
}

export interface EvolutionEvent {
  creatureUid: string;
  fromSpeciesId: string;
  toSpeciesId: string;
}

export interface SaveData {
  version: number;
  playerPos: Vec2;
  playerFacing: number;
  currentZone: ZoneId;
  starterChosen: boolean;
  starterSpeciesId: string | null;
  rivalDefeated: boolean;
  defeatedTrainers: string[];
  badges: string[];
  coins: number;
  party: CreatureInstance[];
  storage: CreatureInstance[];
  inventory: Inventory;
  seenSpecies: string[];
  caughtSpecies: string[];
  retroFilter: boolean;
  cameraMode: CameraMode;
  playTimeSeconds: number;
  /** Set once the valley's story has been finished (Nimbuluma met at Cloud Summit). */
  storyComplete?: boolean;
  /** How many times the Champions' Cup has been won (each win starts a harder season). */
  cupWins?: number;
  /** Side quests taken from people around the valley (ids from data/quests.ts). */
  questsTaken?: string[];
  /** Side quests whose reward has been collected. */
  questsDone?: string[];
  /** Hour of the valley's clock (0..24) when the game was saved. */
  timeOfDay?: number;
  /** Which journey through the valley this is (1 = the story; 2+ = harder rematch journeys). */
  journey?: number;
  /** Trainers beaten in earlier journeys (defeatedTrainers holds only the current journey). */
  pastDefeated?: string[];
  /** The skill trees have been here before (an older save gets a present the first time). */
  knowsSkills?: boolean;
}

export interface GameState extends SaveData {
  mode: GameMode;
  activeBattle: BattleContext | null;
  pendingEvolution: EvolutionEvent | null;
}

export interface InteractableHint {
  label: string;
  actionText: string;
  /** One of the rare ones is meant: its mark stands beside the words. */
  rare?: boolean;
}

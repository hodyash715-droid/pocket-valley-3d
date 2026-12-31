import * as THREE from 'three';
import './styles/main.css';

import { createAudioEngine } from './audio';
import { createFieldBattle } from './battle/fieldBattle';
import { getRivalStarterId, getSpecies } from './data/creatures';
import { getZoneAt, getZoneById, WORLD_LAYOUT } from './data/worldLayout';
import { loadModelLibrary } from './assets/library';
import { loadHero } from './models/people/cast';
import { groundPhotosReady, loadPbrSurfaces, rainTimeUniform, rainUniform, wetUniform } from './rendering/pbrSurfaces';
import { createRealisticGrass } from './world/realisticGrass';
import { loadBackdrop } from './world/realisticBackdrop';
import { loadTrees } from './world/realisticTrees';
import { loadCloudPhotos } from './world/cloudBank';
import { loadTownPhotos } from './world/town/surfaces';
import { loadCreatureHides } from './rendering/creatureSkin';
import { createWaterMirror, setWaterEnvironment, setWaterRain } from './rendering/realisticWater';
import { startApp } from './app/install';
import { modelsAndVfx } from './models';
import { creatureSamples, DETAIL_SAMPLE, whenCreatureDetail } from './models/creatures';
import { createDynamicSkyEnvironment, createSunlitEnvironmentMap } from './rendering/environment';
import { FullPace } from './rendering/fullPace';
import { PhonePace } from './rendering/phonePace';
import { PHONE_HIGH, PHONE_LIGHT, REALISTIC, choosePhoneLook, getQualityLevel, getQualitySettings, isQualityManual, lowerQualityLevel, onQualityChange, phoneLoad, rememberRatio, setDrawScale, setQualityLevel, settledRatio } from './rendering/quality';
import { lensEvents } from './rendering/battleLens';
import { installLeanLight } from './rendering/leanLight';
import { installSunShadowRules, leanSunShadow } from './rendering/sunShadow';
import { drawChance, installChance } from './rendering/chance';
import { beginEarly } from './rendering/drawOrder';
import { installNightLight } from './rendering/nightLight';
import { installSightline, withoutSightline } from './rendering/sightline';
import { skyLight } from './world/realWeather';
import { createWeatherSound } from './audio/weatherSound';
import { createWorldSound } from './audio/worldSound';
import { createCreatureSound } from './audio/creatureSound';
import { createOrchestra } from './audio/orchestra';
import { cries } from './audio/cries';
import { groundAt } from './world/soundscape';
import { footfalls } from './models/people/person';
import { installWeatherSurfaces, onHeights, setSurfaceWeather } from './rendering/weatherSurfaces';
import { createPostFxPipeline } from './rendering/postfx';
import { withoutTiny } from './rendering/tooSmall';
import { withoutLampsOutOfView, withPlacesSet } from './rendering/worldPlaces';
import { openAgainAfterLoss } from './rendering/letGo';
import { cardAtRest, prepareAhead, warmUpWorld } from './rendering/warmUp';
import { gameStore } from './state/gameStore';
import {
  buyItem,
  createRivalBattleContext,
  createTrainerBattleContext,
  createWildBattleContext,
  useFieldHealingItem,
  useFieldXpItem,
  isRematchJourney,
  isRematchTrainer,
  desertOpen,
  frostveilOpen,
  islesOpen,
  jungleOpen,
  valeOpen,
  volcanoOpen,
  hollowOpen,
  castlesOpen,
  parkOpen,
  libraryOpen,
  daleOpen,
  treeOpen,
  rematchBefore,
  rematchAfter,
  journeyProgress,
  shouldStartNextJourney,
  JOURNEY_TRAINER_IDS,
} from './systems';
import { questForNpc, questProgress, questStatus, rewardText, type QuestDefinition } from './data/quests';
import { ITEMS } from './data/items';
import { TALKS } from './data/talks';
import { missing as untranslated, t } from './i18n';
import { objective } from './systems/fieldGuide';
import { FROSTVEIL_ARRIVAL, TIDEWATER_DOCK } from './world/frostveil';

import { BOAT_HOME, BOAT_OUT, ISLES_ARRIVAL, TIDEWATER_LANDING } from './data/isles';
import { FOREST_LANDING, JUNGLE_ARRIVAL, PATH_HOME, PATH_OUT } from './data/jungle';
import { HALT_LANDING, RAIL_HOME, RAIL_OUT, VALE_ARRIVAL } from './data/clockwork';
import { PASS_LANDING, TUBE_HOME, TUBE_OUT, VOLCANO_ARRIVAL } from './data/volcano';
import { CASTLES_ARRIVAL, STAIR_HOME, STAIR_OUT, SUMMIT_LANDING } from './data/castles';
import { MARSH_LANDING, MIRROR_HOME, MIRROR_OUT, PARK_ARRIVAL, RIDE_SIGNS } from './data/park';
import { BOOK_HOME, BOOK_OUT, LAKESHORE_LANDING, LIBRARY_ARRIVAL } from './data/library';
import { CROWN_ARRIVAL, FOOT_LANDING, isInCrown, STAIR_DOWN, STAIR_UP, STUMP_HOME, STUMP_OUT, TREE_ARRIVAL, WILLOWBROOK_LANDING } from './data/tree';
import { DALE_ARRIVAL, PLATEAU_LANDING, SHELL_HOME, SHELL_OUT } from './data/dale';
import { HOLLOW_ARRIVAL, LIFT_HOME, LIFT_OUT, MOLEHILL_LANDING } from './data/hollow';
import { CARAVAN_HOME, CARAVAN_OUT, CROSSROADS_STOP, DESERT_ARRIVAL } from './data/desert';

const FERRY_TO_ISLE = 'frost-captain';
const FERRY_HOME = 'frost-captain-isle';
import { CUP_FINAL_ID, CUP_NAME, CUP_ROUND_IDS, CUP_ROUND_TITLES, CUP_STEWARD_ID, cupLevelBonus, cupOpponent, cupRound, isCupOpponent } from './data/cup';
import type {
  BattleContext,
  CameraMode,
  ElementType,
  ItemId,
  NpcDefinition,
  SignDefinition,
  StarterOrbPedestal,
  ZoneBounds,
} from './types/game';
import type { BattleResult, UiCallbacks, WorldCallbacks } from './types/modules';
import { createUiController } from './ui';
import { isTouchDevice } from './input/touch';
import { createOverworld } from './world';
import { openPicks } from './systems/skills';
import './styles/touch.css'; // last, so its phone rules win over the HUD stylesheets
import './styles/language.css'; // the Hebrew layout turns the panels round after everything else

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** How people greet the partner at the player's side, by its element. */
const MEETS_PARTNER: Record<ElementType, readonly [string, string]> = {
  fire: ['Oh, how warm it is! Better than a campfire, and with much nicer eyes.', 'Careful, my sleeve! ...No, it is fine. It only wanted to say hello.'],
  water: ['Ha! It splashed me! I think that means it likes me.', 'It smells like rain. I love that smell.'],
  grass: ['There is a tiny flower behind its ear. Did you know that?', 'It leaned on my leg! That is how plants say hello.'],
  electric: ['Ouch! ...A little spark. Now my hair is standing up, right?', 'It hums! Do you hear it? Like a kettle that is happy.'],
  rock: ['It is heavier than it looks. No, no, it can stay on my foot. I do not mind.', 'So calm. With a friend like that, nothing can knock you over.'],
  wind: ['There goes my hat! It is laughing. It did that on purpose!', 'It never stands still for a moment, does it? Just like you.'],
  metal: ['It is ticking! No, wait, that is my watch. ...No, it is not my watch.', 'So shiny! I can see my face in it. I should have combed my hair.'],
  normal: ['What a good friend. You can see that it trusts you.', 'Look at that face! I want one too.'],
};

/** AgX sits darker than ACES at the same exposure. */
const REALISTIC_EXPOSURE = 1.12;

async function initGame(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const uiRoot = document.getElementById('ui-root');
  if (!canvas || !uiRoot) {
    throw new Error('Pocket Valley 3D failed to find #game-canvas or #ui-root.');
  }

  // --- Shared WebGL Renderer ---
  // Phones and tablets run a lighter picture (see the quality governor below); desktops are untouched.
  const phone = isTouchDevice();
  if (REALISTIC) {
    document.body.classList.add('is-realistic');
    installSightline();
    installNightLight();
    installLeanLight();
    installSunShadowRules();
    installWeatherSurfaces();
    installChance();
  }
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !phone && !REALISTIC, // the picture goes through the post-processing target either way
    powerPreference: 'high-performance',
  });
  // asking each program for its faults makes the page wait for the card; worth it only while building the game
  if (REALISTIC) renderer.debug.checkShaderErrors = import.meta.env.DEV;
  if (REALISTIC) openAgainAfterLoss(renderer.domElement);
  if (REALISTIC) leanSunShadow(renderer);
  if (REALISTIC) drawChance(renderer);
  if (REALISTIC) beginEarly(renderer);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PHONE_LIGHT ? 1.5 : REALISTIC ? getQualitySettings().maxPixelRatio : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PHONE_LIGHT ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  // AgX keeps bright colours from turning into flat neon and rolls highlights off like a camera
  renderer.toneMapping = REALISTIC ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const audio = createAudioEngine();
  const weatherSound = REALISTIC ? createWeatherSound(audio) : null;
  const worldSound = REALISTIC ? createWorldSound(audio) : null;
  const creatureSound = REALISTIC ? createCreatureSound(audio) : null;
  cries.on = creatureSound;
  const orchestra = REALISTIC ? createOrchestra() : null;
  if (orchestra) audio.hire(orchestra);
  let strokesHeard = 0;

  // Unlock Web Audio cleanly on the very first user gesture anywhere
  let audioUnlocked = false;
  const unlockAudioOnce = (): void => {
    if (audioUnlocked) return;
    audioUnlocked = true;
    audio.unlock();
    const st = gameStore.getState();
    if (st.mode === 'title') {
      audio.playMusic('title');
    } else if (st.mode === 'overworld' || st.mode === 'dialogue' || st.mode === 'mart') {
      audio.playMusic(getZoneById(st.currentZone).music);
    }
  };
  window.addEventListener('pointerdown', unlockAudioOnce, { passive: true });
  window.addEventListener('keydown', unlockAudioOnce, { passive: true });

  // Prevent overlapping async event sequences (battles, dialogues, healing)
  let sequenceBusy = false;
  let lastCameraMode: CameraMode = gameStore.getState().cameraMode;
  let lastZoneBannerId: string | null = null;

  // --- Overworld Callbacks ---
  const worldCallbacks: WorldCallbacks = {
    onInteractNpc(npc: NpcDefinition): void {
      if (sequenceBusy || gameStore.getState().mode !== 'overworld') return;
      void handleNpcInteraction(npc);
    },

    onInteractSign(sign: SignDefinition): void {
      if (sequenceBusy || gameStore.getState().mode !== 'overworld') return;
      void handleSign(sign);
    },

    onInteractStarterOrb(pedestal: StarterOrbPedestal): void {
      if (sequenceBusy || gameStore.getState().mode !== 'overworld') return;
      const st = gameStore.getState();
      if (st.starterChosen) {
        void runDialogue(
          'Lab Table',
          ['The remaining Bond Seed rests safely on its cushion.']
        );
        return;
      }
      openStarterSelection(pedestal.speciesId);
    },

    onInteractHealStation(carer?: NpcDefinition): void {
      if (sequenceBusy || gameStore.getState().mode !== 'overworld') return;
      void handleHealingSequence(carer);
    },

    onInteractMart(): void {
      if (sequenceBusy || gameStore.getState().mode !== 'overworld') return;
      audio.playSfx('ui-confirm');
      overworld.setInputEnabled(false);
      gameStore.setMode('mart');
      ui.openMart();
    },

    onWildEncounter(speciesId: string, level: number): void {
      if (sequenceBusy || gameStore.getState().mode !== 'overworld') return;
      const ctx = createWildBattleContext(speciesId, level);
      void runBattleSequence(ctx);
    },

    onTrainerSpotted(npc: NpcDefinition): void {
      if (sequenceBusy || gameStore.getState().mode !== 'overworld') return;
      void handleTrainerSightEncounter(npc);
    },

    onZoneChanged(zone: ZoneBounds): void {
      const st = gameStore.getState();
      if (st.mode === 'title') return;
      if (lastZoneBannerId !== zone.id) {
        lastZoneBannerId = zone.id;
        ui.showZoneBanner(zone.name, zone.subtitle);
      }
      if (st.mode === 'overworld') {
        audio.playMusic(zone.music);
      }
      gameStore.notify();
    },

    onLedgeHop(): void {
      audio.playSfx('ledge-hop');
    },

    onGrassStep(): void {
      audio.playSfx('grass-rustle');
    },

    onHintChanged(hint): void {
      ui.setInteractHint(hint);
    },
  };

  // --- UI Callbacks ---
  const uiCallbacks: UiCallbacks = {
    async onPractice() {
      audio.unlock();
      sequenceBusy = true;
      gameStore.startPractice();
      overworld.setTitleFlyover(false);
      overworld.setInputEnabled(false);
      overworld.teleportPlayer(0, 5, Math.PI);
      const ctx = createWildBattleContext('granitox', 15);
      ctx.canCatch = false;
      ctx.trainerName = 'Practice';
      gameStore.setMode('battle');
      await battle.start(ctx);
      window.location.reload();
    },

    onNewGame(): void {
      audio.unlock();
      gameStore.resetNewGame();
      overworld.setStarterOrbTaken(null);
      overworld.setTitleFlyover(false);
      overworld.setCameraMode(gameStore.getState().cameraMode);
      overworld.teleportPlayer(
        WORLD_LAYOUT.playerSpawn.x,
        WORLD_LAYOUT.playerSpawn.z,
        0
      );
      lastZoneBannerId = 'starter-town';
      audio.playMusic('town');
      ui.showZoneBanner('Willowbrook', 'Shades of Your Journey Await');
      void runOpeningWelcome();
    },

    onContinueGame(): void {
      audio.unlock();
      if (!gameStore.load()) {
        ui.showToast('Could not open this save. Your original save is unchanged.');
        return;
      }
      const st = gameStore.getState();
      overworld.setStarterOrbTaken(null);
      if (st.starterChosen && st.starterSpeciesId) {
        overworld.setStarterOrbTaken(st.starterSpeciesId);
        overworld.setStarterOrbTaken(getRivalStarterId(st.starterSpeciesId));
      }
      overworld.setTitleFlyover(false);
      overworld.setCameraMode(st.cameraMode);
      overworld.teleportPlayer(st.playerPos.x, st.playerPos.z, st.playerFacing);
      overworld.setInputEnabled(true);
      const zone = getZoneById(st.currentZone);
      lastZoneBannerId = zone.id;
      audio.playMusic(zone.music);
      ui.showZoneBanner(zone.name, zone.subtitle);
      if (gameStore.getFirstHealthyPartyIndex() < 0 && st.party.length) {
        gameStore.healAllParty();
      }
      if (st.party.some((mon) => openPicks(mon).length)) ui.showToast('Your partners can choose skills now! Open the Party screen.');
      if (shouldStartNextJourney(gameStore.getState())) {
        void beginNextJourney();
        return;
      }
      ui.showToast(`Welcome back to ${zone.name}!`);
    },

    onChooseStarter(speciesId: string): void {
      if (sequenceBusy) return;
      void handleStarterChosen(speciesId);
    },

    onToggleCamera(): void {
      const cur = gameStore.getState().cameraMode;
      const next: CameraMode =
        cur === 'diorama' ? 'third-person' : cur === 'third-person' ? 'orbit' : 'diorama';
      gameStore.setCameraMode(next);
    },

    onSetCameraMode(mode: CameraMode): void {
      gameStore.setCameraMode(mode);
    },

    onToggleRetroFilter(): void {
      const active = gameStore.toggleRetroFilter();
      ui.showToast(active ? 'Retro Handheld Filter: ON' : 'Retro Handheld Filter: OFF');
    },

    onToggleMute(): void {
      const muted = !audio.isMuted();
      audio.setMuted(muted);
      ui.showToast(muted ? 'Audio Muted' : 'Audio On');
    },

    onLanguageChanged(): void {
      ui.dispose();
      ui = createUiController(uiRoot, uiCallbacks, audio, modelsAndVfx);
      syncAll();
      if (gameStore.getState().mode === 'settings') ui.openSettings(); // the menu stays open, in the new language
    },

    onOpenParty(): void {
      if (sequenceBusy || gameStore.getState().mode !== 'overworld') return;
      overworld.setInputEnabled(false);
      gameStore.setMode('party');
      ui.openParty();
    },

    onOpenQuests(): void {
      if (sequenceBusy || gameStore.getState().mode !== 'overworld') return;
      overworld.setInputEnabled(false);
      gameStore.setMode('quests');
      ui.openQuests();
    },

    onOpenDex(): void {
      if (sequenceBusy || gameStore.getState().mode !== 'overworld') return;
      overworld.setInputEnabled(false);
      gameStore.setMode('dex');
      ui.openDex();
    },

    onOpenSettings(): void {
      if (sequenceBusy || gameStore.getState().mode !== 'overworld') return;
      overworld.setInputEnabled(false);
      gameStore.setMode('settings');
      ui.openSettings();
    },

    onTransfer(partyIndex, boxIndex): void {
      const ok = gameStore.moveBetweenTeams(partyIndex, boxIndex);
      audio.playSfx(ok ? 'ui-confirm' : 'ui-cancel');
      if (!ok) ui.showToast('Keep at least one healthy partner in your party.');
    },

    onSwapParty(idxA: number, idxB: number): void {
      gameStore.swapPartyOrder(idxA, idxB);
      ui.showToast('Party order updated!');
    },

    onUseFieldPotion(itemId: ItemId, partyIndex: number): void {
      if (ITEMS[itemId]?.kind === 'xp') {
        const grow = useFieldXpItem(itemId, partyIndex);
        audio.playSfx(!grow.ok ? 'ui-cancel' : grow.evolvedTo?.length ? 'badge-fanfare' : 'level-up');
        ui.showToast(grow.message);
        return;
      }
      const res = useFieldHealingItem(itemId, partyIndex);
      if (res.ok) {
        audio.playSfx('heal-jingle');
      } else {
        audio.playSfx('ui-cancel');
      }
      ui.showToast(res.message);
    },

    onPickSkills(partyIndex, picks): void {
      const mon = gameStore.getState().party[partyIndex];
      if (mon && picks.length && gameStore.pickSkills(mon, picks)) audio.playSfx('level-up');
    },

    onSwapSkill(partyIndex, outId, inId): void {
      const mon = gameStore.getState().party[partyIndex];
      audio.playSfx(mon && gameStore.swapSkill(mon, outId, inId) ? 'ui-confirm' : 'ui-cancel');
    },

    onFreshStart(partyIndex): void {
      const mon = gameStore.getState().party[partyIndex];
      const ok = !!mon && gameStore.freshStart(mon);
      audio.playSfx(ok ? 'heal-jingle' : 'ui-cancel');
      if (ok) ui.showToast(`${mon.nickname ?? getSpecies(mon.speciesId).name} is ready to choose again!`);
    },

    onBuyItem(itemId: ItemId): boolean {
      const res = buyItem(itemId);
      if (res.ok) {
        audio.playSfx('coin');
      } else {
        audio.playSfx('ui-cancel');
      }
      ui.showToast(res.message);
      return res.ok;
    },

    onCloseOverlay(): void {
      const mode = gameStore.getState().mode;
      if (
        mode === 'party' ||
        mode === 'dex' ||
        mode === 'quests' ||
        mode === 'settings' ||
        mode === 'mart' ||
        mode === 'starter-select'
      ) {
        gameStore.setMode('overworld');
        overworld.setInputEnabled(true);
      }
    },

    onContinueAfterVictory(): void {
      gameStore.setMode('overworld');
      overworld.setInputEnabled(true);
      const zone = getZoneById(gameStore.getState().currentZone);
      audio.playMusic(zone.music);
    },
  };

  // --- Instantiate Modules ---
  // Computers light the world from the sky as it is right now; phones keep the fixed sunny map.
  const skyEnv = REALISTIC ? createDynamicSkyEnvironment(renderer) : null;
  const overworld = createOverworld(canvas, worldCallbacks, modelsAndVfx);
  if (skyEnv) skyEnv.update(overworld.atmosphere.state, 0);
  overworld.scene.environment = skyEnv ? skyEnv.texture : createSunlitEnvironmentMap(renderer);
  overworld.scene.environmentIntensity = 0.72;

  const battle = createFieldBattle(overworld, modelsAndVfx, audio, uiRoot);
  // Computers: real grass blades around the camera, grown from the world's own grass surfaces
  const grass = groundPhotosReady() ? createRealisticGrass(renderer, overworld.scene) : null;
  // Computers: lakes, ponds and the sea mirror the world (one flipped render a frame, when water is near)
  const waterMirror = REALISTIC ? createWaterMirror(renderer) : null;
  if (waterMirror && grass) for (const m of grass.materials) waterMirror.hide.add(m);
  const volState = {
    lightDir: new THREE.Vector3(0, 1, 0),
    lightColor: new THREE.Color(),
    ambient: new THREE.Color(),
    density: 0.003,
    shafts: 1,
  };

  const postFx = createPostFxPipeline(
    renderer,
    overworld.scene,
    overworld.camera,
    window.innerWidth,
    window.innerHeight,
    PHONE_LIGHT,
    REALISTIC
  );
  if (PHONE_LIGHT) postFx.resize(window.innerWidth, window.innerHeight, renderer.getPixelRatio());
  let ui = createUiController(uiRoot, uiCallbacks, audio, modelsAndVfx);

  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__pv = {
      weatherSound, worldSound, creatureSound, orchestra,
      renderer, overworld, battle, gameStore, audio, postFx, grass,
      get ui() { return ui; }, untranslated,
      fightWild: (id: string, level: number) => runBattleSequence(createWildBattleContext(id, level)),
      setHour: (hour: number) => overworld.atmosphere.setHour(hour),
      setWet: (v: number) => { wetUniform.value = v; },
      setSnow: (v: number) => { snowDepth = v; },
      setWeather: (kind: 'clear' | 'cloudy' | 'rain' | 'storm' | null) => overworld.atmosphere.setWeather(kind, true),
      talkTo: (npcId: string) => {
        const npc = WORLD_LAYOUT.npcs.find((n) => n.id === npcId);
        return npc && handleNpcInteraction(npc);
      },
      fightTrainer: (npcId: string) => {
        const npc = WORLD_LAYOUT.npcs.find((n) => n.id === npcId);
        return npc && runBattleSequence(createTrainerBattleContext(npc));
      },
    };
  }

  // Start in Title Flyover mode
  overworld.setInputEnabled(false);
  overworld.setTitleFlyover(true);

  // Sync UI & camera whenever store updates
  const syncAll = (): void => {
    const st = gameStore.getState();
    ui.syncState(st, st.mode === 'title' && gameStore.hasSaveData());
    // computers: the party's detailed models (and what they evolve into) are fetched ahead of the first fight
    modelsAndVfx.warmCreatureDetail(st.party.map((mon) => mon.speciesId), true);
    if (st.cameraMode !== lastCameraMode) {
      lastCameraMode = st.cameraMode;
      overworld.setCameraMode(st.cameraMode);
      if (st.mode === 'overworld') {
        const msg =
          st.cameraMode === 'third-person'
            ? 'Camera: Third-Person View (Drag / Q-E Look • Scroll Zoom)'
            : st.cameraMode === 'orbit'
              ? 'Camera: Free Orbit (Drag / Q-E / Scroll)'
              : 'Camera: Classic 3/4 Diorama';
        ui.showToast(msg);
      }
    }
  };
  gameStore.subscribe(syncAll);
  syncAll();

  // --- Choreographed Sequences ---

  async function runOpeningWelcome(): Promise<void> {
    sequenceBusy = true;
    overworld.setInputEnabled(false);
    gameStore.setMode('dialogue');
    try {
      await sleep(350);
      await ui.showDialogue('Willowbrook', [
        'Welcome to Willowbrook! Your grand 3D adventure begins today!',
        "Pick a partner at Dr. Maren's Lab to the south-east. In the wild, approach a creature and press E to challenge it.",
      ]);
    } finally {
      sequenceBusy = false;
      gameStore.setMode('overworld');
      overworld.setInputEnabled(true);
    }
  }

  async function runDialogue(speaker: string | null, lines: string[], answers?: string[]): Promise<number> {
    sequenceBusy = true;
    overworld.setInputEnabled(false);
    gameStore.setMode('dialogue');
    try {
      return await ui.showDialogue(speaker, lines, answers);
    } finally {
      sequenceBusy = false;
      gameStore.setMode('overworld');
      overworld.setInputEnabled(true);
    }
  }

  type Say = (speaker: string | null, lines: string[], answers?: string[]) => Promise<number>;

  /**
   * The person proposes something (a battle, a journey) and the player may ask a few things first.
   * Resolves true once the player agrees. Without `no` there is no way out: they walked up to the player.
   */
  async function propose(npc: NpcDefinition, lines: string[], say: Say, yes: string, no?: { answer: string; reply: string }): Promise<boolean> {
    const topics = [...(TALKS[npc.id] ?? [])];
    for (;;) {
      if (!topics.length && !no) {
        await say(npc.name, lines);
        return true;
      }
      const picked = await say(npc.name, lines, [yes, ...topics.map((topic) => topic.ask), ...(no ? [no.answer] : [])]);
      if (picked <= 0) return true;
      if (picked > topics.length) {
        await say(npc.name, [no!.reply]);
        return false;
      }
      lines = [topics.splice(picked - 1, 1)[0].answer];
    }
  }

  /** While a trainer talks before a battle, a sign tells how many creatures will come at once and how they fight. */
  async function challenge<T>(ctx: BattleContext, talk: () => Promise<T>): Promise<T> {
    ui.showTeamSign(ctx.style ? { style: ctx.style, atOnce: ctx.onField ?? 1 } : null);
    try {
      return await talk();
    } finally {
      ui.showTeamSign(null);
    }
  }

  const NOT_YET = { answer: 'Not yet.', reply: 'Take your time. I will be right here.' };
  const LATER = { answer: 'Not now.', reply: 'No hurry. You know where to find me.' };

  /** Small talk: the player asks about this and that, or introduces the partner who walks along. */
  async function chat(npc: NpcDefinition, lines: string[]): Promise<void> {
    const topics = [...(TALKS[npc.id] ?? [])];
    if (!topics.length) {
      await runDialogue(npc.name, lines);
      return;
    }
    let greeted = false;
    let advised = npc.role !== 'professor';
    for (;;) {
      const st = gameStore.getState();
      const partner = st.party[gameStore.getFirstHealthyPartyIndex()];
      const answers = topics.map((topic) => ({ text: topic.ask, topic }) as { text: string; topic?: (typeof topics)[number]; kind?: 'tip' | 'hello' });
      if (!advised) answers.push({ text: 'What should I do now?', kind: 'tip' });
      if (partner && !greeted) answers.push({ text: `Say hello to ${getSpecies(partner.speciesId).name}!`, kind: 'hello' });
      if (!answers.length) {
        await runDialogue(npc.name, lines);
        return;
      }
      const picked = await runDialogue(npc.name, lines, [...answers.map((a) => a.text), 'Goodbye!']);
      const chosen = answers[picked];
      if (!chosen) {
        if (picked >= 0) await runDialogue(npc.name, ['See you around!']);
        return;
      }
      if (chosen.topic) {
        topics.splice(topics.indexOf(chosen.topic), 1);
        lines = [chosen.topic.answer];
      } else if (chosen.kind === 'tip') {
        advised = true;
        const goal = objective(st);
        lines = [`Let me look at my notes... ${goal.label}. That is at: ${goal.place}.`];
      } else {
        greeted = true;
        const type = getSpecies(partner!.speciesId).type;
        lines = [MEETS_PARTNER[type][Math.floor(Math.random() * 2)]];
        overworld.field.npcEmote?.(npc.id, 'cheer');
        cries.on?.cry(partner!.speciesId, 'cheer', overworld.field.player, 0.1);
      }
    }
  }

  function openStarterSelection(initialSpeciesId?: string): void {
    audio.playSfx('ui-confirm');
    overworld.setInputEnabled(false);
    gameStore.setMode('starter-select');
    ui.openStarterSelector(initialSpeciesId);
  }

  async function handleStarterChosen(speciesId: string): Promise<void> {
    sequenceBusy = true;
    overworld.setInputEnabled(false);
    ui.closeStarterSelector();

    const starter = gameStore.chooseStarter(speciesId);
    const sp = getSpecies(starter.speciesId);
    const rivalStarterId = getRivalStarterId(speciesId);
    const rivalSp = getSpecies(rivalStarterId);

    overworld.setStarterOrbTaken(speciesId);
    overworld.setStarterOrbTaken(rivalStarterId);

    gameStore.setMode('dialogue');
    audio.playSfx('level-up');
    await ui.showDialogue('Dr. Maren', [
      `Wonderful choice! You received ${sp.name}, the ${sp.title}!`,
      'Here are 6 Bond Seeds and 4 Berry Tonics to start your journey. Treat your partner well!',
    ]);

    // Iconic Rival Challenge right after choosing starter!
    audio.playSfx('alert-bang');
    overworld.showNpcAlert('rival-kai', true);
    await sleep(650);
    await overworld.walkNpcTowardPlayer('rival-kai');
    overworld.showNpcAlert('rival-kai', false);

    await ui.showDialogue('Kai', [
      `Hold it! I grabbed ${rivalSp.name} from the table — it has the edge over your ${sp.name}!`,
      "Choose attacks with 1–4. Landing hits fills the signature meter: press 5 when it is full. Your partner moves and dodges. When you have more partners, press F to send them all and Tab to switch control.",
    ]);

    sequenceBusy = false;
    const rivalCtx = createRivalBattleContext(speciesId);
    await runBattleSequence(rivalCtx);
  }

  async function handleNpcInteraction(npc: NpcDefinition): Promise<void> {
    const st = gameStore.getState();

    if (npc.role === 'nurse') {
      await handleHealingSequence(npc);
      return;
    }

    if (npc.role === 'merchant') {
      audio.playSfx('ui-confirm');
      overworld.setInputEnabled(false);
      gameStore.setMode('mart');
      ui.openMart();
      return;
    }

    if (npc.role === 'professor') {
      if (!st.starterChosen) {
        await runDialogue(npc.name, npc.dialogueBefore);
        openStarterSelection('emberkit');
      } else {
        await chat(npc, npc.dialogueAfter ?? npc.dialogueBefore);
      }
      return;
    }

    if (npc.role === 'rival') {
      if (!st.starterChosen) {
        await runDialogue(npc.name, npc.dialogueBefore);
      } else if (!st.rivalDefeated && st.starterSpeciesId) {
        const agreed = await propose(npc, ['Ready for our first battle? Show me what your new partner can do!'], runDialogue, "Let's battle!", NOT_YET);
        if (!agreed) return;
        await runBattleSequence(createRivalBattleContext(st.starterSpeciesId));
      } else {
        await chat(npc, npc.dialogueAfter ?? npc.dialogueBefore);
      }
      return;
    }

    if (npc.role === 'legend') {
      await handleGuardianEncounter(npc);
      return;
    }

    if (npc.id === FERRY_TO_ISLE || npc.id === FERRY_HOME) {
      await handleFerry(npc);
      return;
    }

    if (npc.id === CARAVAN_OUT || npc.id === CARAVAN_HOME) {
      await handleCaravan(npc);
      return;
    }

    if (npc.id === BOAT_OUT || npc.id === BOAT_HOME) {
      await handleBoat(npc);
      return;
    }

    if (npc.id === RAIL_OUT || npc.id === RAIL_HOME) {
      await handleRailway(npc);
      return;
    }

    if (npc.id === TUBE_OUT || npc.id === TUBE_HOME) {
      await handleLavaTube(npc);
      return;
    }

    if (npc.id === STAIR_OUT || npc.id === STAIR_HOME) {
      await handleLongStair(npc);
      return;
    }

    if (npc.id === MIRROR_OUT || npc.id === MIRROR_HOME) {
      await handleMirror(npc);
      return;
    }

    if (npc.id === BOOK_OUT || npc.id === BOOK_HOME) {
      await handleBook(npc);
      return;
    }

    if (npc.id === SHELL_OUT || npc.id === SHELL_HOME) {
      await handleShell(npc);
      return;
    }

    if (npc.id === STUMP_OUT || npc.id === STUMP_HOME) {
      await handleStump(npc);
      return;
    }

    if (npc.id === STAIR_UP || npc.id === STAIR_DOWN) {
      await handleWindingStair(npc);
      return;
    }

    if (npc.id === LIFT_OUT || npc.id === LIFT_HOME) {
      await handleBucketLift(npc);
      return;
    }

    if (npc.id === PATH_OUT || npc.id === PATH_HOME) {
      await handleRootPath(npc);
      return;
    }

    if (npc.id === CUP_STEWARD_ID) {
      await handleCupSteward(npc);
      return;
    }

    if (npc.requiresDefeated && !st.defeatedTrainers.includes(npc.requiresDefeated) && !st.defeatedTrainers.includes(npc.id)) {
      const before = WORLD_LAYOUT.npcs.find((n) => n.id === npc.requiresDefeated);
      await runDialogue(npc.name, [
        npc.name === before?.name
          ? 'Not here, not yet. We have a battle to finish somewhere else first. Come and find me!'
          : `The steward has not called our match yet. Win your round against ${before?.name ?? 'your next opponent'} first.`,
      ]);
      return;
    }

    if (npc.requiresBadges && st.badges.length < npc.requiresBadges) {
      await runDialogue(npc.name, ['Come back once you hold every crest in the valley.']);
      return;
    }

    if (npc.role === 'trainer' || npc.role === 'gym-leader') {
      if (!st.starterChosen) {
        await runDialogue(npc.name, [
          'Pick a partner from Dr. Maren first before challenging trainers!',
        ]);
        return;
      }
      if (st.defeatedTrainers.includes(npc.id)) {
        const afterLines = isRematchJourney(st) && isRematchTrainer(npc) ? rematchAfter(npc) : npc.dialogueAfter;
        await chat(npc, afterLines ?? ['Great battle earlier!']);
        return;
      }
      const ctx = createTrainerBattleContext(npc);
      if (!(await challenge(ctx, () => propose(npc, trainerOpening(npc), runDialogue, "Let's battle!", NOT_YET)))) return;
      await runBattleSequence(ctx);
      return;
    }

    const quest = questForNpc(npc.id, st);
    if (quest) {
      await handleQuest(npc, quest);
      return;
    }

    await chat(npc, npc.dialogueBefore);
  }

  /** Side quests: a person offers one, checks on it, or pays the reward. */
  async function handleQuest(npc: NpcDefinition, quest: QuestDefinition): Promise<void> {
    const st = gameStore.getState();
    const status = questStatus(quest, st);
    const reward = rewardText(quest, (id) => ITEMS[id].name);
    if (status === 'available') {
      await runDialogue(npc.name, [...quest.intro, `New quest: ${quest.title}. ${quest.summary} Reward: ${reward}.`]);
      gameStore.acceptQuest(quest.id);
      audio.playSfx('ui-confirm');
      ui.showToast(`Quest added: ${quest.title}  [J] Quests`);
    } else if (status === 'active') {
      const p = questProgress(quest, st);
      await chat(npc, [`(${quest.title}: ${p.have} / ${p.need})`, quest.reminder]);
    } else if (status === 'ready') {
      await runDialogue(npc.name, [...quest.done, `Quest complete: ${quest.title}! You received ${reward}.`]);
      gameStore.completeQuest(quest.id, quest.reward);
      audio.playSfx('coin');
      ui.showToast(`Quest complete: ${quest.title}`);
    }
  }

  /** Crown Arena: the steward explains the Champions' Cup and names the next opponent. */
  async function handleCupSteward(npc: NpcDefinition): Promise<void> {
    const st = gameStore.getState();
    const wins = st.cupWins ?? 0;
    const round = cupRound(st.defeatedTrainers);
    const next = cupOpponent(round);
    const lines: string[] = [];
    if (wins === 0 && round === 0) {
      lines.push(
        `Welcome to Crown Arena, home of the ${CUP_NAME}! Only a Valley Champion may enter, and here you are.`,
        'Five rounds, each harder than the last. Every challenger brings partners in their final forms.',
        'Our medics heal your team after every round you win. Lose, and you simply try that round again.'
      );
    } else if (wins > 0 && round === 0) {
      lines.push(
        `The reigning champion returns! You have lifted the Cup ${wins === 1 ? 'once' : `${wins} times`}.`,
        `A new season has begun, and the whole field trained hard: every team is ${cupLevelBonus(wins)} levels stronger.`
      );
    } else {
      lines.push(`You are ${round} ${round === 1 ? 'round' : 'rounds'} into the ${CUP_NAME}. The crowd is on its feet!`);
    }
    if (next) lines.push(`${CUP_ROUND_TITLES[round]}: ${next.name} is waiting for you in the ring.`);
    await chat(npc, lines);
  }

  /** After the cup final: trophy, prize and a fresh season. */
  async function runCupVictory(): Promise<void> {
    gameStore.setMode('dialogue');
    await ui.showDialogue('Steward Halden', [
      `Ladies and gentlemen, the ${CUP_NAME} has a new holder!`,
      'Your prize: 5 Star Seeds and 5 Grand Tonics. The Cup itself stays in the arena, with your name on it.',
    ]);
    gameStore.winCup(CUP_ROUND_IDS, { 'super-orb': 5, 'super-potion': 5 });
    gameStore.healAllParty();
    audio.playMusic('victory');
    audio.playSfx('badge-fanfare');
    gameStore.setMode('victory');
    ui.showGymVictory(CUP_NAME);
  }

  /** Cloud Summit: meet Nimbuluma once Kai has been beaten, then roll the ending. */
  async function handleGuardianEncounter(npc: NpcDefinition): Promise<void> {
    const st = gameStore.getState();
    if (st.storyComplete) {
      await runDialogue(null, ['The clouds above the shrine drift quietly. The valley feels peaceful.']);
      return;
    }
    if (!st.defeatedTrainers.includes('kai-summit')) {
      await runDialogue(null, [...npc.dialogueBefore, 'Kai is calling to you from the summit path. Talk to Kai first.']);
      return;
    }
    await runDialogue(npc.name, [
      ...npc.dialogueBefore,
      'Nimbuluma sings, and the clouds swirl down around you. It wants to see your bond for itself!',
    ]);
    const ctx = createWildBattleContext('nimbuluma', 30);
    ctx.trainerName = 'Guardian';
    ctx.trainerId = npc.id;
    const outcome = await runBattleSequence(ctx);
    if (outcome !== 'win' && outcome !== 'caught') return;
    await runEnding(outcome === 'caught');
  }

  async function runEnding(caught: boolean): Promise<void> {
    sequenceBusy = true;
    overworld.setInputEnabled(false);
    gameStore.setMode('dialogue');
    try {
      await ui.showDialogue(null, [
        caught
          ? 'Nimbuluma settles into your Bond Seed with a gentle hum. The guardian has chosen you.'
          : 'Nimbuluma bows its great head, then rises back into the clouds, singing softly.',
        'Rain begins to fall over the whole valley, warm and bright.',
      ]);
      await ui.showDialogue('Kai', [
        'Did you see that?! Nobody is going to believe us.',
        'Hey... thanks for being my rival. Same time next adventure?',
      ]);
      await ui.showDialogue('Dr. Maren', [
        'I heard everything over the radio! You and your partners did something wonderful today.',
        'The Field Guide still has empty pages. The valley is yours to explore!',
        "One more thing: the Sky Keepers have opened the old road west of the shrine. Starfall Plateau and the Champions' Cup are waiting for you!",
      ]);
    } finally {
      sequenceBusy = false;
    }
    gameStore.completeStory();
    audio.playMusic('victory');
    audio.playSfx('badge-fanfare');
    gameStore.setMode('victory');
    ui.showGymVictory('Valley Champion');
  }

  /** Captain Merrow's ferry between Tidewater and Frostveil Isle. */
  async function handleFerry(npc: NpcDefinition): Promise<void> {
    const st = gameStore.getState();
    const toIsle = npc.id === FERRY_TO_ISLE;
    if (toIsle && !frostveilOpen(st)) {
      await runDialogue(npc.name, [
        ...npc.dialogueBefore,
        st.storyComplete
          ? 'The northern sea is wild this season. Come back once your next journey has begun.'
          : 'Only champions of the valley sail there. Finish your journey first, then come and find me.',
      ]);
      return;
    }
    // built while they talk, and then its surfaces are made ready for the graphics card
    const scenery = toIsle ? overworld.prepareIsle() : null;
    const surfaces = scenery?.then((isle) => prepareAhead(renderer, overworld.scene, overworld.camera, isle, 60000)) ?? null;
    const lines = toIsle
      ? [...npc.dialogueBefore, 'Champions sail free. Hold on tight, the crossing is rough!']
      : [...npc.dialogueBefore, 'Back to Tidewater it is. Hold on!'];
    if (!(await propose(npc, lines, runDialogue, "Let's go!", LATER))) return;
    await sailTo(toIsle ? FROSTVEIL_ARRIVAL : TIDEWATER_DOCK, scenery, surfaces);
  }

  /** Nima's caravan between Crossroads Town and the desert oasis. */
  async function handleCaravan(npc: NpcDefinition): Promise<void> {
    const st = gameStore.getState();
    const out = npc.id === CARAVAN_OUT;
    if (out && !desertOpen(st)) {
      await runDialogue(npc.name, [...npc.dialogueBefore, 'The dunes are no place for beginners. Bring me the Ember Crest, and there is a seat for you on the wagon.']);
      return;
    }
    const scenery = out ? overworld.prepareDesert() : null;
    const surfaces = scenery?.then((desert) => prepareAhead(renderer, overworld.scene, overworld.camera, desert, 60000)) ?? null;
    if (!(await propose(npc, out ? [...npc.dialogueBefore, 'You carry the Ember Crest, so the heat will not bother you. Climb up, we leave at once!'] : [...npc.dialogueBefore, 'Hold on to your hat!'], runDialogue, "Let's go!", LATER))) return;
    await sailTo(out ? DESERT_ARRIVAL : CROSSROADS_STOP, scenery, surfaces, out ? '~ rolling east with the caravan ~' : '~ rolling home with the caravan ~');
  }

  /** Skipper Lani's boat between Tidewater Town and the Coral Isles. */
  async function handleBoat(npc: NpcDefinition): Promise<void> {
    const st = gameStore.getState();
    const out = npc.id === BOAT_OUT;
    if (out && !islesOpen(st)) {
      await runDialogue(npc.name, [...npc.dialogueBefore, 'The currents out there are strong, and so is everything that swims in them. Come back with the Sun Crest from the desert, and I will take you.']);
      return;
    }
    const scenery = out ? overworld.prepareIsles() : null;
    const surfaces = scenery?.then((isles) => prepareAhead(renderer, overworld.scene, overworld.camera, isles, 60000)) ?? null;
    if (!(await propose(npc, out ? [...npc.dialogueBefore, 'The Sun Crest! Then you will not mind a bit of sun on the way. Jump in, and keep your hands out of the water. Things nibble.'] : [...npc.dialogueBefore, 'Hold on, she jumps a little over the reef!'], runDialogue, "Let's go!", LATER))) return;
    await sailTo(out ? ISLES_ARRIVAL : TIDEWATER_LANDING, scenery, surfaces, out ? '~ sailing west to the Coral Isles ~' : '~ sailing home to Tidewater ~');
  }

  /** The old root path between Sunlit Forest and the Emerald Deep, on foot behind Pathfinder Wren. */
  async function handleRootPath(npc: NpcDefinition): Promise<void> {
    const st = gameStore.getState();
    const out = npc.id === PATH_OUT;
    if (out && !jungleOpen(st)) {
      await runDialogue(npc.name, [...npc.dialogueBefore, 'It is a long walk, and what lives at the other end is stronger than anything here. Bring me the Pearl Crest from the Coral Isles, and I will show you the way.']);
      return;
    }
    const scenery = out ? overworld.prepareJungle() : null;
    const surfaces = scenery?.then((jungle) => prepareAhead(renderer, overworld.scene, overworld.camera, jungle, 60000)) ?? null;
    if (!(await propose(npc, out ? [...npc.dialogueBefore, 'The Pearl Crest! Good. Then stay close behind me, mind your head, and if something hums, hum back.'] : [...npc.dialogueBefore, 'Mind the third root. It moves.'], runDialogue, "Let's go!", LATER))) return;
    await sailTo(out ? JUNGLE_ARRIVAL : FOREST_LANDING, scenery, surfaces, out ? '~ following Wren along the old root path ~' : '~ walking home along the old root path ~');
  }

  /** Old Punctual, the little train between Meadow Trail and Tickerby. */
  async function handleRailway(npc: NpcDefinition): Promise<void> {
    const st = gameStore.getState();
    const out = npc.id === RAIL_OUT;
    if (out && !valeOpen(st)) {
      await runDialogue(npc.name, [...npc.dialogueBefore, 'And today she does not feel like it. She only pulls for people who hold the Jade Crest from the Emerald Deep. Do not ask me why. I only drive.']);
      return;
    }
    const scenery = out ? overworld.prepareVale() : null;
    const surfaces = scenery?.then((vale) => prepareAhead(renderer, overworld.scene, overworld.camera, vale, 60000)) ?? null;
    if (!(await propose(npc, out ? [...npc.dialogueBefore, 'The Jade Crest! Hear that? She whistled. All aboard for Tickerby, and mind your head in the tunnel.'] : [...npc.dialogueBefore, 'All aboard! Four minutes, more or less.'], runDialogue, "Let's go!", LATER))) return;
    await sailTo(out ? VALE_ARRIVAL : HALT_LANDING, scenery, surfaces, out ? '~ through the mountain with Old Punctual ~' : '~ riding home with Old Punctual ~');
  }

  /** The old lava tube between Ember Pass and Scoria, on foot behind Tunnel Guide Bruna. */
  async function handleLavaTube(npc: NpcDefinition): Promise<void> {
    const st = gameStore.getState();
    const out = npc.id === TUBE_OUT;
    if (out && !volcanoOpen(st)) {
      await runDialogue(npc.name, [...npc.dialogueBefore, 'It comes out in Scoria, half way up a volcano. What lives there bathes in fire. Bring me the Brass Crest from Tickerby, and I will take you through.']);
      return;
    }
    const scenery = out ? overworld.prepareVolcano() : null;
    const surfaces = scenery?.then((volcano) => prepareAhead(renderer, overworld.scene, overworld.camera, volcano, 60000)) ?? null;
    if (!(await propose(npc, out ? [...npc.dialogueBefore, 'The Brass Crest! Then in you go. Keep a hand on the wall. If the wall is warm, everything is fine. If it is hot, walk faster.'] : [...npc.dialogueBefore, 'Hand on the wall, and off we go!'], runDialogue, "Let's go!", LATER))) return;
    await sailTo(out ? VOLCANO_ARRIVAL : PASS_LANDING, scenery, surfaces, out ? '~ through the old lava tube behind Bruna ~' : '~ back through the old lava tube ~');
  }

  /** Digger Dibble's bucket, between the molehill in Willowbrook and Diggleby. */
  async function handleBucketLift(npc: NpcDefinition): Promise<void> {
    const st = gameStore.getState();
    const out = npc.id === LIFT_OUT;
    if (out && !hollowOpen(st)) {
      await runDialogue(npc.name, [...npc.dialogueBefore, 'Down there is Diggleby, where I live, and further on it gets deep. What lives there digs through stone for breakfast. Show me the Crater Crest from Scoria, and there is a place in my bucket.']);
      return;
    }
    const scenery = out ? overworld.prepareHollow() : null;
    const surfaces = scenery?.then((hollow) => prepareAhead(renderer, overworld.scene, overworld.camera, hollow, 60000)) ?? null;
    if (!(await propose(npc, out ? [...npc.dialogueBefore, 'The Crater Crest! Then in you get. It is a long way down, and it smells of mushrooms. That means we are nearly home.'] : [...npc.dialogueBefore, 'Hold on to the rim, and up we go!'], runDialogue, "Let's go!", LATER))) return;
    await sailTo(out ? HOLLOW_ARRIVAL : MOLEHILL_LANDING, scenery, surfaces, out ? '~ down and down in the bucket ~' : '~ up and up, towards the light ~');
  }

  /** The Long Stair, between Cloud Summit and Feathergate, with Herald Pim going ahead. */
  async function handleLongStair(npc: NpcDefinition): Promise<void> {
    const st = gameStore.getState();
    const out = npc.id === STAIR_OUT;
    if (out && !castlesOpen(st)) {
      await runDialogue(npc.name, [...npc.dialogueBefore, 'Up there is Loftwhistle, the castle above the clouds. The wind there pushes over everybody who has not got both feet on the ground. So go down first, as deep as you can. Show me the Truffle Crest of the moles, and I shall announce you.']);
      return;
    }
    const scenery = out ? overworld.prepareCastles() : null;
    const surfaces = scenery?.then((castles) => prepareAhead(renderer, overworld.scene, overworld.camera, castles, 60000)) ?? null;
    if (!(await propose(npc, out ? [...npc.dialogueBefore, 'The Truffle Crest! Pooh. I mean: tarataa! Four hundred and twelve steps, and then we are above everything. Shall we?'] : [...npc.dialogueBefore, 'Down is easier. Down goes almost by itself. Shall we?'], runDialogue, "Let's go!", LATER))) return;
    await sailTo(out ? CASTLES_ARRIVAL : SUMMIT_LANDING, scenery, surfaces, out ? '~ up and up, through the clouds ~' : '~ down and down, through the clouds ~');
  }

  /** The crooked mirror, between Mistfen Marsh and Stubtown, with Usher Smudge holding the curtain. */
  async function handleMirror(npc: NpcDefinition): Promise<void> {
    const st = gameStore.getState();
    const out = npc.id === MIRROR_OUT;
    if (out && !parkOpen(st)) {
      await runDialogue(npc.name, [...npc.dialogueBefore, 'In here stands a mirror, and behind the mirror stands a whole amusement park. But it only lets in people who have seen everything already. Rules of the house! Bring me the Feather Crest of the castle above the clouds, and I shall hold the curtain for you.']);
      return;
    }
    const scenery = out ? overworld.preparePark() : null;
    const surfaces = scenery?.then((park) => prepareAhead(renderer, overworld.scene, overworld.camera, park, 60000)) ?? null;
    if (!(await propose(npc, out ? [...npc.dialogueBefore, 'The Feather Crest! That counts as a ticket. Go straight in, towards the one with the long neck and the short legs. That is you. Do not laugh, or you will get stuck half way. Shall we?'] : [...npc.dialogueBefore, 'Back through the mirror, and mind your nose. It arrives first. Shall we?'], runDialogue, "Let's go!", LATER))) return;
    await sailTo(out ? PARK_ARRIVAL : MARSH_LANDING, scenery, surfaces, out ? '~ long, wide, upside down, and through ~' : '~ through, upside down, wide, long ~');
  }

  /** The very big book, between Lakeshore Trail and Hushwick, with Lending Owl Tuffet turning the cover. */
  async function handleBook(npc: NpcDefinition): Promise<void> {
    const st = gameStore.getState();
    const out = npc.id === BOOK_OUT;
    if (out && !libraryOpen(st)) {
      await runDialogue(npc.name, [...npc.dialogueBefore, 'It is a very big book with a whole library in it. But we only let in people who know that things come round again. Bring me the Carousel Crest of the old park, and I shall open the cover for you.']);
      return;
    }
    const scenery = out ? overworld.prepareLibrary() : null;
    const surfaces = scenery?.then((library) => prepareAhead(renderer, overworld.scene, overworld.camera, library, 60000)) ?? null;
    if (!(await propose(npc, out ? [...npc.dialogueBefore, 'The Carousel Crest! Then you know how it works: whatever you take along, you bring back. That is the entire library card. We begin with chapter one. Mind the first letter, it is a big one. Shall we?'] : [...npc.dialogueBefore, 'Hold your breath, we are turning back quickly. It tickles a little at the commas. Shall we?'], runDialogue, "Let's go!", LATER))) return;
    await sailTo(out ? LIBRARY_ARRIVAL : LAKESHORE_LANDING, scenery, surfaces, out ? '~ once upon a time ~' : '~ and if they have not closed the book ~');
  }

  /** The stone shell, between Starfall Plateau and Stillhere, with Bone Finder Scoop who dug it up. */
  async function handleShell(npc: NpcDefinition): Promise<void> {
    const st = gameStore.getState();
    const out = npc.id === SHELL_OUT;
    if (out && !daleOpen(st)) {
      await runDialogue(npc.name, [...npc.dialogueBefore, 'There is a way into it. Round and round, and every time round it is a bit earlier. But I only take people who have read up on it first. Bring me the Quill Crest of the owls, and I shall show you where it comes out.']);
      return;
    }
    const scenery = out ? overworld.prepareDale() : null;
    const surfaces = scenery?.then((dale) => prepareAhead(renderer, overworld.scene, overworld.camera, dale, 60000)) ?? null;
    if (!(await propose(npc, out ? [...npc.dialogueBefore, 'The Quill Crest! A reader. Then you know that the best things are always a few pages further back. In you go, round and round, and do not count the turns. I counted once, and came out last Tuesday. Shall we?'] : [...npc.dialogueBefore, 'Shall we?'], runDialogue, "Let's go!", LATER))) return;
    await sailTo(out ? DALE_ARRIVAL : PLATEAU_LANDING, scenery, surfaces, out ? '~ round and round, and a little further back each time ~' : '~ round and round, and suddenly it is today ~');
  }

  /** The little door in the stump, between Willowbrook and Acornwick, with Doorkeeper Burr who has the key. Somewhere. */
  async function handleStump(npc: NpcDefinition): Promise<void> {
    const st = gameStore.getState();
    const out = npc.id === STUMP_OUT;
    if (out && !treeOpen(st)) {
      await runDialogue(npc.name, [...npc.dialogueBefore, 'But I only open it for people who have been everywhere else first. Otherwise they say "oh, a tree", and go home again. Bring me the Fossil Crest from the valley of the dinosaurs. I shall look for the key in the meantime.']);
      return;
    }
    const scenery = out ? overworld.prepareTree() : null;
    const surfaces = scenery?.then((tree) => prepareAhead(renderer, overworld.scene, overworld.camera, tree, 60000)) ?? null;
    if (!(await propose(npc, out ? [...npc.dialogueBefore, 'The Fossil Crest! Then you have been to yesterday. This door goes back a little further: to the very beginning. Your first partner comes from there, did you know that? Take a deep breath, pull your head in. And mind the root. Shall we?'] : [...npc.dialogueBefore, 'Shall we?'], runDialogue, "Let's go!", LATER))) return;
    await sailTo(out ? TREE_ARRIVAL : WILLOWBROOK_LANDING, scenery, surfaces, out ? '~ along a root, and along it, and along it ~' : '~ back along the root, towards the smell of the lake ~');
  }

  /** The Winding Stair round the First Tree, with Stair Keeper Twig, who counts the steps. */
  async function handleWindingStair(npc: NpcDefinition): Promise<void> {
    const up = npc.id === STAIR_UP;
    const scenery = up ? overworld.prepareCrown() : overworld.prepareTree();
    const surfaces = scenery.then((part) => prepareAhead(renderer, overworld.scene, overworld.camera, part, 60000));
    if (!(await propose(npc, up ? [...npc.dialogueBefore, 'Up at the top the leaves are golden, and the dragons lie about in the sun. Shall we? I shall count. You breathe.'] : [...npc.dialogueBefore, 'Shall we?'], runDialogue, "Let's go!", LATER))) return;
    await sailTo(up ? CROWN_ARRIVAL : FOOT_LANDING, scenery, surfaces, up ? '~ round and round the trunk, three thousand steps ~' : '~ down the handrail, all the way round ~');
  }

  /** Signs are read; the ones at the rides of the old park also let people on. */
  async function handleSign(sign: SignDefinition): Promise<void> {
    const kind = RIDE_SIGNS[sign.id];
    if (!kind) {
      await runDialogue(sign.title, sign.lines);
      return;
    }
    if ((await runDialogue(sign.title, sign.lines, ['Get on!', 'Not now.'])) !== 0) return;
    await takeRide(kind);
  }

  /** Merrymoor: once round on the carousel, the big wheel or the coaster, seen from the seat. A tap or a key ends it early. */
  async function takeRide(kind: 'coaster' | 'wheel' | 'carousel'): Promise<void> {
    sequenceBusy = true;
    overworld.setInputEnabled(false);
    gameStore.setMode('dialogue');
    const veil = document.createElement('div');
    veil.style.cssText =
      'position:fixed;inset:0;background:#0b1622;opacity:0;transition:opacity .5s ease;z-index:60;display:flex;align-items:center;justify-content:center;color:#dfefff;font:600 20px system-ui,sans-serif;letter-spacing:.08em;touch-action:none';
    veil.textContent = t('~ hold on tight ~');
    const hint = document.createElement('div');
    hint.style.cssText =
      'position:fixed;left:0;right:0;bottom:max(18px,env(safe-area-inset-bottom));text-align:center;color:#fff;font:600 16px system-ui,sans-serif;text-shadow:0 1px 4px #000c;opacity:0;transition:opacity .8s ease;z-index:59;pointer-events:none';
    hint.textContent = t('Tap or press any key to get off');
    document.body.append(veil, hint);
    const hud = document.getElementById('ui-root');
    let off = false, ready = false;
    const leave = (e: Event): void => {
      e.preventDefault();
      e.stopPropagation();
      if (ready) off = true;
    };
    try {
      await sleep(30);
      veil.style.opacity = '1';
      audio.playSfx('run-away');
      await sleep(900);
      const seconds = overworld.takeSeat(kind);
      if (hud) hud.style.visibility = 'hidden';
      veil.addEventListener('pointerdown', leave);
      window.addEventListener('keydown', leave, true);
      await sleep(350);
      veil.style.opacity = '0';
      hint.style.opacity = '1';
      const start = performance.now();
      await sleep(800);
      ready = true;
      while (!off && performance.now() - start < seconds * 1000 - 500) {
        if (performance.now() - start > 5500) hint.style.opacity = '0';
        await sleep(80);
      }
      hint.style.opacity = '0';
      veil.textContent = t('~ back on your own two feet ~');
      veil.style.opacity = '1';
      await sleep(600);
      overworld.leaveSeat();
      if (hud) hud.style.visibility = '';
      await sleep(650);
      veil.style.opacity = '0';
      await sleep(500);
    } finally {
      overworld.leaveSeat();
      if (hud) hud.style.visibility = '';
      window.removeEventListener('keydown', leave, true);
      veil.remove();
      hint.remove();
      sequenceBusy = false;
    }
    gameStore.setMode('overworld');
    overworld.setInputEnabled(true);
  }

  /** A short fade to black while the ship (or the caravan) crosses, then the player stands on the other side. */
  async function sailTo(spot: { x: number; z: number; facing: number }, scenery: Promise<unknown> | null, surfaces: Promise<void> | null, line = '~ sailing across the northern sea ~'): Promise<void> {
    sequenceBusy = true;
    overworld.setInputEnabled(false);
    gameStore.setMode('dialogue');
    const veil = document.createElement('div');
    veil.style.cssText =
      'position:fixed;inset:0;background:#0b1622;opacity:0;transition:opacity .7s ease;z-index:60;pointer-events:none;display:flex;align-items:center;justify-content:center;color:#dfefff;font:600 20px system-ui,sans-serif;letter-spacing:.08em';
    veil.textContent = t(line);
    document.body.appendChild(veil);
    try {
      await sleep(30);
      veil.style.opacity = '1';
      audio.playSfx('run-away');
      await sleep(1300);
      if (scenery) overworld.finishPlaces(); // nobody sees the game stand still now
      const built = scenery ? await Promise.race([scenery, sleep(8000)]) : null; // a slow line lands on the plain island, which is swapped later
      if (built && surfaces) await Promise.race([surfaces, sleep(45000)]); // long only on the first crossing
      overworld.teleportPlayer(spot.x, spot.z, spot.facing);
      gameStore.save();
      await sleep(900);
      veil.style.opacity = '0';
      await sleep(750);
    } finally {
      veil.remove();
      sequenceBusy = false;
    }
    gameStore.setMode('overworld');
    overworld.setInputEnabled(true);
  }

  /** What a trainer says before battle: their story line, or a rematch line in later journeys. */
  function trainerOpening(npc: NpcDefinition): string[] {
    const st = gameStore.getState();
    return isRematchJourney(st) && isRematchTrainer(npc) ? rematchBefore(npc) : npc.dialogueBefore;
  }

  /** Continue on a finished story: a new, harder journey through the valley begins. */
  async function beginNextJourney(): Promise<void> {
    const journey = gameStore.startNextJourney();
    const { total } = journeyProgress(gameStore.getState());
    sequenceBusy = true;
    overworld.setInputEnabled(false);
    gameStore.setMode('dialogue');
    try {
      await ui.showDialogue('Dr. Maren', [
        journey === 2
          ? 'Welcome back, champion! While you were away, word of your victory reached every corner of the valley.'
          : `Journey ${journey} begins! The trainers heard you beat them all again, and they did not like it one bit.`,
        `All ${total} trainers and Wardens have caught new partners and trained hard. They want a rematch, and they are stronger than ever.`,
        'The wild creatures in the tall grass have grown stronger too. Your crests, partners and coins are all still yours. Good luck!',
      ]);
    } finally {
      sequenceBusy = false;
    }
    gameStore.setMode('overworld');
    overworld.setInputEnabled(true);
    audio.playSfx('badge-fanfare');
    ui.showZoneBanner(`Journey ${journey}`, 'Every trainer wants a rematch');
  }

  async function handleTrainerSightEncounter(npc: NpcDefinition): Promise<void> {
    if (gameStore.getState().defeatedTrainers.includes(npc.id)) return;
    sequenceBusy = true;
    overworld.setInputEnabled(false);
    gameStore.setMode('dialogue');

    audio.playSfx('alert-bang');
    overworld.showNpcAlert(npc.id, true);
    await sleep(650);
    await overworld.walkNpcTowardPlayer(npc.id);
    overworld.showNpcAlert(npc.id, false);
    // they walked up to the player: there is time for a question, but no way round the battle
    const ctx = createTrainerBattleContext(npc);
    await challenge(ctx, () => propose(npc, trainerOpening(npc), (...said) => ui.showDialogue(...said), "Let's battle!"));

    sequenceBusy = false;
    await runBattleSequence(ctx);
  }

  async function handleHealingSequence(carer?: NpcDefinition): Promise<void> {
    const st = gameStore.getState();
    const carerName = carer?.name ?? 'Caretaker Lin';
    const greeting = carer?.dialogueBefore[0] ?? 'Welcome to the Crossroads Healing Grove!';
    if (st.party.length === 0) {
      await runDialogue(carerName, [
        'Welcome to the Crossroads Healing Grove! Once you have a partner, I can heal your team anytime.',
      ]);
      return;
    }

    sequenceBusy = true;
    overworld.setInputEnabled(false);
    gameStore.setMode('dialogue');
    try {
      await ui.showDialogue(carerName, [
        greeting,
        'Rest your Bond Seeds on the warm moss tray for a moment...',
      ]);

      audio.playSfx('heal-jingle');
      await overworld.playHealingTrayAnimation(st.party.length);
      gameStore.healAllParty();
      await sleep(300);

      await ui.showDialogue(carerName, [
        'All better! Your team is fully rested. Come back any time.',
      ]);
    } finally {
      sequenceBusy = false;
      gameStore.setMode('overworld');
      overworld.setInputEnabled(true);
    }
  }

  async function runBattleSequence(ctx: BattleContext): Promise<BattleResult['outcome']> {
    sequenceBusy = true;
    overworld.setInputEnabled(false);
    ui.setInteractHint(null);

    try {
      gameStore.save();
      if (ctx.kind !== 'wild' && !phone) {
        // computers: a rival's first creature should step out in full detail; never hold the fight up for long
        modelsAndVfx.warmCreatureDetail(ctx.enemyParty.map((mon) => mon.speciesId));
        const first = ctx.enemyParty[ctx.enemyActiveIndex];
        if (first) await modelsAndVfx.whenCreatureDetail(first.speciesId, 2000);
      }
      if (phone) {
        // phones: the two who meet get their detailed models for this fight; the fight does not wait long for them
        const lead = gameStore.getState().party[gameStore.getFirstHealthyPartyIndex()];
        await modelsAndVfx.detailForFight([ctx.enemyParty[ctx.enemyActiveIndex], lead].flatMap((mon) => (mon ? [mon.speciesId] : [])), 900);
      }
      if (ctx.trainerId) await overworld.takePlaces(ctx.trainerId);
      gameStore.setMode('battle');
      const result = await battle.start(ctx);
      overworld.leavePlaces(result.outcome !== 'lose');

      // Return to overworld with seamless post-battle flow
      if (result.outcome === 'lose') {
        // Wake up in front of the nearest caretaker (or at home before the first town).
        const here = overworld.getPlayerPosition();
        const carers = WORLD_LAYOUT.npcs.filter((n) => n.role === 'nurse');
        let spot = { x: WORLD_LAYOUT.playerSpawn.x, z: WORLD_LAYOUT.playerSpawn.z };
        let best = Math.hypot(here.x - spot.x, here.z - spot.z);
        for (const n of carers) {
          const d = Math.hypot(here.x - n.x, here.z - n.z);
          if (d < best) {
            best = d;
            spot = { x: n.x + Math.sin(n.facing) * 2.2, z: n.z + Math.cos(n.facing) * 2.2 };
          }
        }
        gameStore.healAllParty();
        if (isInCrown(here.z) && !isInCrown(spot.z)) {
          // the healer of the First Tree sits at its foot, which may not be built yet: the way down hides that
          const scenery = overworld.prepareTree();
          await sailTo({ ...spot, facing: 0 }, scenery, scenery.then((foot) => prepareAhead(renderer, overworld.scene, overworld.camera, foot, 60000)), '~ down the handrail, all the way round ~');
        } else overworld.teleportPlayer(spot.x, spot.z, 0);
        gameStore.setMode('overworld');
        gameStore.save();
        overworld.setInputEnabled(true);
        audio.playMusic(getZoneById(gameStore.getState().currentZone).music);
        ui.showToast('Your team rested and recovered full HP!');
        return result.outcome;
      }

      // Commit the completed battle before any optional dialogue.
      gameStore.setMode('dialogue');
      gameStore.save();

      // Hall Warden Badge Celebration!
      if (result.outcome === 'win' && ctx.badgeReward) {
        if (ctx.trainerDialogueAfter && ctx.trainerDialogueAfter.length > 0) {
          gameStore.setMode('dialogue');
          await ui.showDialogue(ctx.trainerName ?? 'Leader', ctx.trainerDialogueAfter);
        }
        audio.playMusic('victory');
        audio.playSfx('badge-fanfare');
        gameStore.setMode('victory');
        ui.showGymVictory(ctx.badgeReward);
        return result.outcome;
      }

      // Trainer post-battle banter (Rival / Route Trainers)
      if (
        result.outcome === 'win' &&
        ctx.trainerDialogueAfter &&
        ctx.trainerDialogueAfter.length > 0
      ) {
        gameStore.setMode('dialogue');
        await ui.showDialogue(ctx.trainerName ?? null, ctx.trainerDialogueAfter);
      }

      // Rematch journeys: count the trainers beaten again
      if (result.outcome === 'win' && isRematchJourney(gameStore.getState()) && ctx.trainerId && JOURNEY_TRAINER_IDS.includes(ctx.trainerId)) {
        const { beaten, total } = journeyProgress(gameStore.getState());
        ui.showToast(
          beaten >= total
            ? 'You beat every trainer again! Next time you press Continue, an even harder journey begins.'
            : `Rematches won: ${beaten} / ${total}`
        );
      }

      // Champions' Cup: the final hands over the trophy, every other round ends with a full heal.
      if (result.outcome === 'win' && isCupOpponent(ctx.trainerId)) {
        if (ctx.trainerId === CUP_FINAL_ID) {
          await runCupVictory();
          return result.outcome;
        }
        gameStore.healAllParty();
        ui.showToast('The arena medics healed your team. Next round!');
      }

      gameStore.setMode('overworld');
      overworld.setInputEnabled(true);
      const pos = overworld.getPlayerPosition();
      const zone = getZoneAt(pos.x, pos.z);
      audio.playMusic(zone.music);
      gameStore.save();
      return result.outcome;
    } finally {
      sequenceBusy = false;
    }
  }

  // --- Global Overworld Hotkeys (P: Party, X: Dex, J: Quests, Esc: Settings, G: Retro Filter, M: Mute) ---
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.repeat) return;
    const st = gameStore.getState();

    if (e.code === 'KeyM' && st.mode !== 'title') {
      uiCallbacks.onToggleMute();
      return;
    }

    if (e.code === 'KeyG' && st.mode !== 'title') {
      uiCallbacks.onToggleRetroFilter();
      return;
    }

    if (st.mode === 'overworld' && !sequenceBusy) {
      if (e.code === 'KeyP') {
        e.preventDefault();
        audio.playSfx('ui-select');
        uiCallbacks.onOpenParty();
      } else if (e.code === 'KeyX') {
        e.preventDefault();
        audio.playSfx('ui-select');
        uiCallbacks.onOpenDex();
      } else if (e.code === 'KeyJ') {
        e.preventDefault();
        audio.playSfx('ui-select');
        uiCallbacks.onOpenQuests();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        audio.playSfx('ui-select');
        uiCallbacks.onOpenSettings();
      }
    }
  });

  // --- Responsive Window Resize ---
  // Adaptive resolution: if the machine cannot hold a smooth frame rate the internal render
  // resolution steps down (and back up when there is headroom) instead of the game stuttering.
  // phones pack far more pixels than their graphics chips enjoy filling: cap them lower
  const pixelCap = (): number => (PHONE_LIGHT ? 1.5 : REALISTIC ? getQualitySettings().maxPixelRatio : 2);
  let maxPixelRatio = Math.min(window.devicePixelRatio || 1, pixelCap());
  const phonePace = new PhonePace();
  let pixelRatio = PHONE_HIGH ? Math.min(maxPixelRatio, phonePace.size) : REALISTIC ? Math.min(maxPixelRatio, settledRatio(getQualityLevel())) : maxPixelRatio;
  let frameEma = 1 / 60;
  let slowFor = 0;
  let fastFor = 0;
  let drops = 0;
  const fullPace = new FullPace();
  const applyPixelRatio = (): void => {
    // computers: only the world is drawn smaller; the last step carries it up to the full canvas and keeps its edges clean
    renderer.setPixelRatio(REALISTIC ? maxPixelRatio : pixelRatio);
    setDrawScale(pixelRatio / maxPixelRatio);
    postFx.resize(window.innerWidth, window.innerHeight, pixelRatio);
  };
  // Phones: when the frame rate sags the picture is lightened one step at a time, cheapest loss
  // first: resolution down to 1.25x, then the glow pass, then real-time shadows, then resolution again.
  // Never far: a phone's screen has three dots or more for each one drawn, and a small picture shows as blocks.
  // If two steps in a row buy nothing, the browser itself is holding the frame rate down (battery
  // saver caps it at 30) and giving up more picture would be pointless, so the ladder stops.
  let phoneStep = 0;
  let futileSteps = 0;
  let toldHeavy = false;
  let emaAtLastStep = 0;
  const phoneStepDown = (): boolean => {
    if (futileSteps >= 2) return false;
    if (emaAtLastStep > 0) futileSteps = frameEma > emaAtLastStep * 0.93 ? futileSteps + 1 : 0;
    if (futileSteps >= 2) return false;
    emaAtLastStep = frameEma;
    if (pixelRatio > 1.251) {
      pixelRatio = 1.25;
      applyPixelRatio();
    } else if (phoneStep === 0) {
      phoneStep = 1;
      phoneLoad.heavy = true;
      postFx.setBloomEnabled(false);
    } else if (phoneStep === 1) {
      phoneStep = 2;
      overworld.setShadows(false);
    } else if (pixelRatio > 1.101 || (pixelRatio > 1.001 && frameEma > 1 / 22)) {
      pixelRatio = pixelRatio > 1.101 ? 1.1 : 1;
      applyPixelRatio();
    } else {
      return false;
    }
    return true;
  };
  const governQuality = (rawDt: number): void => {
    if (rawDt > 1 || navigator.webdriver) return; // tab was in the background / automated test
    frameEma += (Math.min(rawDt, 0.25) - frameEma) * 0.08; // a very slow computer needs this most of all
    if (PHONE_LIGHT) {
      slowFor = frameEma > 1 / 42 ? slowFor + rawDt : 0;
      if (slowFor > 1.5) {
        slowFor = 0;
        phoneStepDown();
      }
      return;
    }
    if (PHONE_HIGH) {
      const to = phonePace.next(rawDt, frameEma, lowerQualityLevel() !== null);
      if (to === 'level') setQualityLevel(lowerQualityLevel()!, false);
      else if (to === 'size') {
        pixelRatio = Math.min(maxPixelRatio, phonePace.size);
        applyPixelRatio();
      } else if (to === 'heavy' && !toldHeavy) {
        toldHeavy = true;
        ui.showToast('High quality is heavy for this device. The light picture will feel smoother.');
      }
      return;
    }
    if (frameEma > 1 / 42) {
      slowFor += rawDt;
      fastFor = 0;
    } else if (frameEma < 1 / 57) {
      fastFor += rawDt;
      slowFor = 0;
    } else {
      slowFor = 0;
      fastFor = 0;
    }
    // Computers: a stalling game first gives up whole layers (one picture level at a time), which
    // keeps the picture sharp; only at Low (or a level the player picked by hand) does it draw fewer pixels
    if (REALISTIC && slowFor > 2.5 && !isQualityManual()) {
      const lower = lowerQualityLevel();
      if (lower) {
        slowFor = 0;
        setQualityLevel(lower, false);
        ui.showToast(`Graphics lowered to ${getQualitySettings().label} for smoother play`);
        return;
      }
    }
    if (REALISTIC) {
      const size = fullPace.next(rawDt, frameEma, pixelRatio, maxPixelRatio, isQualityManual() || !lowerQualityLevel());
      if (size !== pixelRatio) {
        pixelRatio = size;
        applyPixelRatio();
        rememberRatio(getQualityLevel(), fullPace.lasting(size));
      }
      return;
    }
    if (slowFor > 1.2 && pixelRatio > 0.6) {
      pixelRatio = Math.max(0.6, pixelRatio * 0.85);
      slowFor = 0;
      drops++;
      applyPixelRatio();
    } else if (fastFor > 8 * (1 + drops * 2) && pixelRatio < maxPixelRatio) {
      pixelRatio = Math.min(maxPixelRatio, pixelRatio * 1.1);
      fastFor = 0;
      applyPixelRatio();
    }
  };

  if (REALISTIC) {
    onQualityChange(() => {
      maxPixelRatio = Math.min(window.devicePixelRatio || 1, pixelCap());
      pixelRatio = Math.min(maxPixelRatio, PHONE_HIGH ? phonePace.size : settledRatio(getQualityLevel()));
      fullPace.forget();
      applyPixelRatio();
    });
    applyPixelRatio();
  }

  const handleResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h);
    postFx.resize(w, h, pixelRatio);
    overworld.resize(w, h);

  };
  window.addEventListener('resize', handleResize);
  window.addEventListener('pagehide', () => gameStore.save());

  // --- Main 60fps Game Loop ---
  let lastTime = performance.now();
  let elapsed = 0;
  let snowDepth = 0;
  if (worldSound) {
    footfalls.heard = (foot) => {
      const { precipitation } = overworld.atmosphere.state, ground = groundAt(foot.x, foot.z);
      const deep = snowDepth > 0.4 && onHeights(foot.x, foot.z);
      worldSound.step(foot, deep ? 'snow' : ground, precipitation === 'rain' ? wetUniform.value * (1 - (overworld.weatherAround?.cover ?? 0)) : 0);
    };
  }
  const cloudMirror = new THREE.Color();
  let saveTimer = 0;
  let lastMinimapX = Number.NaN;
  let lastMinimapZ = Number.NaN;
  let lastMinimapFacing = Number.NaN;
  let minimapTimer = 0;

  // Computers: F8 shows the frame rate and the picture level in a small corner readout
  const fpsMeter = phone ? null : document.createElement('div');
  let fpsFrames = 0;
  let fpsTime = 0;
  if (fpsMeter) {
    fpsMeter.className = 'pv-fps-meter';
    Object.assign(fpsMeter.style, {
      position: 'fixed', left: '50%', bottom: '8px', transform: 'translateX(-50%)', zIndex: '60',
      font: '600 12px/1 system-ui, sans-serif', color: '#e8f0e0', background: 'rgba(10,14,12,0.62)',
      padding: '5px 9px', borderRadius: '8px', pointerEvents: 'none', letterSpacing: '0.02em',
    });
    let shown = false;
    try {
      shown = localStorage.getItem('pv-fps') === '1';
    } catch {
      // private mode
    }
    fpsMeter.style.display = shown ? 'block' : 'none';
    document.body.append(fpsMeter);
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'F8') return;
      e.preventDefault();
      shown = !shown;
      fpsMeter.style.display = shown ? 'block' : 'none';
      try {
        localStorage.setItem('pv-fps', shown ? '1' : '0');
      } catch {
        // private mode
      }
    });
  }
  const frameMsText = (sec: number): string => `${(sec * 1000).toFixed(1)} ms`;
  const lensMid = new THREE.Vector3();
  const lensNdc = new THREE.Vector3();
  const drawPicture = (): void => {
    withPlacesSet(renderer, overworld.scene, overworld.camera, () => {
      if (waterMirror) {
        const mirrorScale = (window as unknown as { __pvNoMirror?: boolean }).__pvNoMirror ? 0 : getQualitySettings().waterReflect;
        withoutSightline(() => waterMirror.render(overworld.scene, overworld.camera, mirrorScale, gameStore.getState().mode === 'battle', getQualityLevel() !== 'ultra'));
      }
      withoutLampsOutOfView(overworld.scene, overworld.camera, () => withoutTiny(overworld.camera, false, () => postFx.render(overworld.scene, overworld.camera)));
    });
  };

  const tick = (now: number): void => {
    requestAnimationFrame(tick);
    moment(now);
  };

  const moment = (now: number): void => {
    // The first frame can carry a time from before the world was built. Counting that as time running
    // backwards threw the camera's field of view far off for the first seconds (phones opened upside down).
    const rawDt = Math.max(0, now - lastTime) / 1000;
    const dt = Math.min(rawDt, 0.05);
    lastTime = now;
    governQuality(rawDt);
    elapsed += dt;

    const st = gameStore.getState();
    battle.update(dt, elapsed);
    overworld.update(dt, elapsed);
    if (grass) {
      const hero = overworld.getPlayerPosition();
      grass.update(overworld.camera, hero.x, hero.z, elapsed);
    }
    const air = overworld.atmosphere.state;
    renderer.toneMappingExposure = air.exposure * (REALISTIC ? REALISTIC_EXPOSURE * (0.9 + 0.1 * air.daylight) : 1);
    postFx.setDaylight(air.daylight);
    if (REALISTIC) {
      // under a storm the day turns dark
      const heavy = air.precipitation === 'none' ? 0 : Math.max(0, air.fall - 0.55) / 0.45;
      renderer.toneMappingExposure *= 1 - 0.2 * heavy * air.daylight;
      // haze: morning mist, a little evening haze, thicker in rain; light shafts by sun or moon
      const h = air.hour;
      const ss = (a: number, b: number, x: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
      const dawn = ss(4.3, 6.0, h) * (1 - ss(7.6, 9.4, h));
      const dusk = ss(17.2, 18.6, h) * (1 - ss(20.2, 21.5, h));
      // (among the mountains, distance has its own haze: the low mist can be thinner on a clear day)
      volState.density = ((overworld.scene.fog as THREE.Fog).near < 0 ? 0.0013 : 0.0022) + dawn * 0.009 + dusk * 0.001 + air.overcast * 0.006 + air.fall * 0.003 + (1 - air.daylight) * 0.002;
      volState.lightDir.copy(air.lightDir);
      // a low sun lights a long, thick path of air: hold it back so sunsets stay clear instead of milky
      const sunUp = Math.min(1, Math.max(0, air.lightDir.y / 0.4));
      volState.lightColor.copy(air.sunColor).multiplyScalar(air.sunIntensity * (0.45 + 0.65 * air.daylight) * (1 - air.overcast * 0.7) * (0.3 + 0.7 * sunUp));
      volState.ambient.copy(air.horizon).multiplyScalar((0.12 + 0.22 * air.daylight) * (1 - 0.12 * air.fall - 0.25 * heavy));
      const stroke = overworld.lightning;
      if (stroke > 0) {
        // the rain itself lights up
        volState.ambient.r += stroke * 0.05;
        volState.ambient.g += stroke * 0.065;
        volState.ambient.b += stroke * 0.1;
      }
      volState.shafts = 1;
      // under the ground no sun reaches the air: it stays clear, so still water is a dark mirror
      if (overworld.buried > 0) {
        volState.density *= 1 - 0.8 * overworld.buried;
        volState.shafts = 1 - overworld.buried;
        volState.ambient.multiplyScalar(1 - 0.85 * overworld.buried);
      }
      if ((window as unknown as { __pvNoVol?: boolean }).__pvNoVol) volState.density = 0;
      // the ground soaks up rain within ~20 s and dries over ~2 minutes
      const raining = air.precipitation === 'rain' ? air.fall : 0;
      const wetRate = raining > wetUniform.value ? 0.05 : 0.008;
      wetUniform.value += Math.sign(raining - wetUniform.value) * Math.min(Math.abs(raining - wetUniform.value), wetRate * dt);
      rainUniform.value = raining;
      // on the heights the same clouds bring snow: it lies after a minute and melts in the sun
      const snowing = air.weather === 'rain' || air.weather === 'storm';
      snowDepth = Math.min(1, Math.max(0, snowDepth + (snowing ? 0.018 : -0.006) * dt));
      setSurfaceWeather({ wet: wetUniform.value, rain: raining, snow: snowDepth, sky: skyLight(cloudMirror, air, overworld.lightning), cover: air.overcast }, getQualitySettings().wetMirror, elapsed);
      const around = overworld.weatherAround;
      if (weatherSound && around) {
        weatherSound.update(rawDt, { rain: raining, snow: air.precipitation === 'snow' ? air.fall : 0, wind: around.wind, cover: around.cover, level: st.mode === 'battle' ? 0.7 : st.mode === 'title' ? 0.6 : 1 });
        if (around.strokes !== strokesHeard) weatherSound.thunder(around.away, around.side);
        strokesHeard = around.strokes;
      }
      orchestra?.update(air.daylight);
      const sounds = overworld.soundsAround;
      if (worldSound && sounds) {
        const { scene, x, z, rightX, rightZ } = sounds;
        creatureSound?.listen(sounds);
        worldSound.update(rawDt, {
          scene, x, z, rightX, rightZ,
          daylight: air.daylight, hour: air.hour, fall: air.fall, wind: around?.wind ?? 0,
          level: st.mode === 'battle' ? 0.45 : st.mode === 'title' ? 0.6 : 1,
        });
      }
      setWaterRain(raining);
      rainTimeUniform.value = elapsed;
      postFx.setVolumetrics(volState);
    }
    if (skyEnv) {
      skyEnv.update(air, rawDt);
      overworld.scene.environment = skyEnv.texture;
      setWaterEnvironment(skyEnv.texture, overworld.scene.environmentIntensity);
    }
    postFx.setBloomStrength((st.mode === 'battle' ? 0.34 : 0.28) + air.bloomBoost);
    postFx.setTint(air.grade);
    if (st.mode !== 'title' && st.mode !== 'battle') {
      const falling = air.fall > 0.25;
      const night = air.daylight < 0.35;
      const icon = falling
        ? air.precipitation === 'rain' ? (air.weather === 'storm' ? 'storm' : 'rain') : 'snow'
        : air.overcast > 0.55 ? 'cloud' : night ? 'moon' : 'sun';
      const label = falling
        ? { rain: 'Rain', storm: 'Thunderstorm', snow: 'Snowfall' }[icon as 'rain' | 'storm' | 'snow']
        : icon === 'cloud' ? 'Cloudy' : night ? 'Clear night' : 'Clear skies';
      ui.setSky(air.hour, icon, label);
    }
    if (REALISTIC) {
      // battle lens: keep the two fighters sharp, let the arena behind them go soft
      const cam = overworld.camera;
      const fld = overworld.field;
      let focus: number | null = null;
      if (st.mode === 'battle' && fld.focus) {
        const a = fld.target ?? fld.focus;
        const b = fld.lookAt ?? a;
        lensMid.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.5, (a.z + b.z) / 2);
        focus = cam.position.distanceTo(lensMid);
      }
      postFx.setLens(cam, focus, dt);
      const hit = lensEvents.pending;
      if (hit) {
        lensEvents.pending = null;
        lensNdc.copy(hit.pos).project(cam);
        // only blows that matter bend the lens; every blow still lights its spot
        if (hit.power >= 0.5 && lensNdc.z < 1) {
          postFx.lensHit(new THREE.Vector2(lensNdc.x * 0.5 + 0.5, lensNdc.y * 0.5 + 0.5), hit.power, hit.color);
        }
      }
    }
    overworld.prepareFrame?.(renderer, elapsed);
    drawPicture();
    if (fpsMeter && fpsMeter.style.display !== 'none') {
      fpsFrames++;
      fpsTime += rawDt;
      if (fpsTime >= 0.5) {
        const fps = Math.round(fpsFrames / fpsTime);
        fpsMeter.textContent = `${fps} fps · ${frameMsText(fpsTime / fpsFrames)}${REALISTIC ? ` · ${getQualitySettings().label}${pixelRatio < maxPixelRatio - 0.01 ? ` ${Math.round((pixelRatio / maxPixelRatio) * 100)}%` : ''}` : ''}`;
        fpsFrames = 0;
        fpsTime = 0;
      }
    }
    if (st.mode !== 'battle') {
      if (st.mode !== 'title') {
        const pos = overworld.getPlayerPosition();
        minimapTimer += dt;
        const moved =
          Number.isNaN(lastMinimapX) ||
          Math.abs(pos.x - lastMinimapX) > 0.06 ||
          Math.abs(pos.z - lastMinimapZ) > 0.06 ||
          Math.abs(pos.facing - lastMinimapFacing) > 0.05;
        if (moved && minimapTimer >= 0.08) {
          minimapTimer = 0;
          lastMinimapX = pos.x;
          lastMinimapZ = pos.z;
          lastMinimapFacing = pos.facing;
          ui.updateMinimap(pos.x, pos.z, pos.facing);
        }
        st.playTimeSeconds += dt;
        saveTimer += dt;
        if (saveTimer >= 10) {
          saveTimer = 0;
          gameStore.save();
        }
      }
    }
  };
  // computers: every surface around the player is ready before the first picture (the loading note stays until then)
  if (REALISTIC) {
    const { x, z } = overworld.getPlayerPosition();
    // the browser keeps what the card has built, until a new version of the game comes
    let been = false;
    try {
      been = localStorage.getItem('pv-prepared') === import.meta.url;
      localStorage.setItem('pv-prepared', import.meta.url);
    } catch {
      // no storage: the note speaks of a first visit
    }
    const pictures = [() => moment(performance.now()), () => overworld.rehearseFrame?.(renderer), () => postFx.asInFight(drawPicture), drawPicture];
    let told = -1;
    await warmUpWorld(renderer, overworld.scene, overworld.camera, new THREE.Vector3(x, 0, z), creatureSamples(), pictures, (ready, of) => {
      const percent = Math.floor((ready / of) * 100);
      if (percent === told) return;
      told = percent;
      if (PHONE_HIGH) bootNote.innerHTML = `<div>${t('Getting the valley ready')}<small>${percent}%${been ? '' : ` · ${t('Only the first time takes this long')}`}</small></div>`;
      else bootNote.innerHTML = `<div>Preparing the valley for your graphics card<small>${percent}%${been ? '' : ' · only the first visit takes this long'}</small></div>`;
    });
    // the first picture is drawn behind the note as well: it is the longest of all
    lastTime = performance.now();
    moment(lastTime);
    await cardAtRest(renderer, 60000);
    lastTime = performance.now();
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__pvWarmed = new Set(renderer.info.programs); // what a first picture still had to build
  }
  requestAnimationFrame(tick);
}

startApp(); // hosted app build only: offline copy, Install button

// Real 3D models are loaded once up front, then the world is built synchronously.
const bootNote = document.createElement('div');
bootNote.id = 'boot-note';
bootNote.textContent = 'Loading Pocket Valley...';
document.body.appendChild(bootNote);
Promise.all([loadModelLibrary(), loadPbrSurfaces(), loadBackdrop(), loadTrees(), loadTownPhotos(), loadCloudPhotos(), loadCreatureHides(), loadHero(), whenCreatureDetail(DETAIL_SAMPLE, 9000)])
  .then(async () => {
    if (!REALISTIC) bootNote.remove();
    await initGame();
    bootNote.remove();
  })
  .catch((error: unknown) => {
    bootNote.textContent = 'Pocket Valley could not load its 3D models. Please reload the page.';
    console.error(error);
  });

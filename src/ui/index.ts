import { IS_APP_BUILD, createAppBar } from '../app/install';
import { REALISTIC, getQualityLevel, getQualitySettings, isQualityManual, lowerQualityLevel, onQualityChange, setQualityAuto, setQualityLevel } from '../rendering/quality';
import { speakerPortrait } from '../assets/portraits';
import { CREATURE_LIST } from '../data/creatures';
import { getZoneById } from '../data/worldLayout';
import { gameStore } from '../state/gameStore';
import type {
  AudioEngineAPI,
  CameraMode,
  GameMode,
  GameState,
  InteractableHint,
} from '../types/game';
import type {
  ModelsAndVfxContract,
  UiCallbacks,
  UiController,
} from '../types/modules';

import {
  el,
  runTypewriter,
  svgBadge,
  svgCaptureOrb,
  svgCoin,
  svgSky,
  type SkyIcon,
  type TypewriterSession,
} from './helpers';
import { createMinimapRenderer } from './minimap';
import { CREST_COUNT, objective } from '../systems/fieldGuide';
import { createModalsController } from './modals';
import { createTouchControls, enableTouchPage, isTouchDevice, pressKey, releaseKey, toggleFullscreen, type TouchControls } from '../input/touch';

function formatInteractHint(hint: InteractableHint): string {
  const action = hint.actionText.trim();
  const label = hint.label.trim();
  if (!label) return action;
  if (!action) return label;
  if (action.toLowerCase().includes(label.toLowerCase())) {
    return action;
  }
  const wordCount = action.split(/\s+/).length;
  if (wordCount <= 2) {
    return `${action} ${label}`;
  }
  return `${label} — ${action}`;
}

export function createUiController(
  root: HTMLElement,
  callbacks: UiCallbacks,
  audio: AudioEngineAPI,
  models: ModelsAndVfxContract
): UiController {
  root.replaceChildren();

  let currentState: GameState = gameStore.getState();
  let prevMode: GameMode = currentState.mode;
  let lastPlayerCoords: { x: number; z: number; facing: number } | null = null;
  let currentHint: InteractableHint | null = null;

  /* ========================================================================
     1. TITLE SCREEN OVERLAY
     ======================================================================== */
  const titleOverlay = el('div', 'title-overlay');

  const crest = el('div', 'title-crest');
  const titleOrb = el('div', 'title-orb-emblem');
  titleOrb.innerHTML = svgCaptureOrb('#52d68a', 58);

  const logoHeading = el('h1', 'title-logo');
  logoHeading.append(
    document.createTextNode('POCKET VALLEY '),
    el('span', 'logo-3d', '3D')
  );

  const subtitleRibbon = el(
    'div',
    'title-subtitle-ribbon',
    'LIVE FIELD BATTLES'
  );
  crest.append(titleOrb, logoHeading, subtitleRibbon);

  const titleActions = el('div', 'title-actions');
  const continueBtn = el('button', 'gb-btn gb-btn-primary hidden', 'CONTINUE ADVENTURE');
  continueBtn.type = 'button';
  continueBtn.addEventListener('click', () => {
    audio.unlock();
    audio.playSfx('ui-confirm');
    callbacks.onContinueGame();
  });

  const newGameBtn = el('button', 'gb-btn gb-btn-red', 'NEW ADVENTURE');
  newGameBtn.type = 'button';
  newGameBtn.addEventListener('click', () => {
    if (gameStore.hasSaveData() && !window.confirm('Start over? This replaces your saved adventure, party and badges.')) return;
    audio.unlock();
    audio.playSfx('ui-confirm');
    callbacks.onNewGame();
  });

  const practice = el('button', 'gb-btn gb-btn-blue', 'PRACTICE · 6 PARTNERS');
  practice.title = 'Try a live battle. Your saved adventure stays untouched.';
  practice.onclick = () => callbacks.onPractice();
  titleActions.append(continueBtn, newGameBtn, practice);

  const controlsLegend = el('div', 'gb-panel-tight title-controls-legend');
  controlsLegend.innerHTML = [
    '<span><strong>Explore</strong>: WASD move • Shift run • Space jump • E talk • Drag mouse to look</span>',
    '<span class="ctrl-sep">•</span>',
    '<span><strong>F / Right-Click</strong>: Aim &amp; throw Bond Seed</span>',
    '<span class="ctrl-sep">•</span>',
    '<span><strong>Battle</strong>: WASD steer your partner • Space dodge • 1–4 attack • 5 signature move • Tab switch • F send all • B Bond Seed</span>',
    '<span class="ctrl-sep">•</span>',
    '<span><strong>P</strong> Party • <strong>X</strong> Field Guide • <strong>J</strong> Quests • <strong>C</strong> Camera</span>',
  ].join('');

  titleOverlay.append(crest, titleActions, controlsLegend);
  if (IS_APP_BUILD) titleOverlay.append(createAppBar());

  /* ========================================================================
     2. OVERWORLD HUD (Top-Left Status, Top-Center Banner, Top-Right Minimap,
        Bottom-Center Interact Hint, Toast Slot)
     ======================================================================== */
  const overworldHud = el('div', 'overworld-hud hidden');

  // Top-left cluster
  const topLeft = el('div', 'hud-top-left');
  const statusStrip = el('div', 'gb-panel-tight hud-status-strip');

  const zonePillEl = el('span', 'hud-zone-pill', 'WILLOWBROOK');

  const coinsChip = el('span', 'hud-stat-chip');
  const coinsIcon = el('span');
  coinsIcon.innerHTML = svgCoin(15);
  const coinsValEl = el('span', '', '500 G');
  coinsChip.append(coinsIcon, coinsValEl);

  const badgesChip = el('span', 'hud-stat-chip');
  const badgesIcon = el('span');
  badgesIcon.innerHTML = svgBadge(false, 15);
  const badgesValEl = el('span', '', '0/3');
  badgesChip.append(badgesIcon, badgesValEl);

  const dexChip = el('span', 'hud-stat-chip');
  const dexIcon = el('span');
  dexIcon.innerHTML = svgCaptureOrb('#52d68a', 15);
  const dexValEl = el('span', '', `0/${CREATURE_LIST.length}`);
  dexChip.append(dexIcon, dexValEl);

  const skyChip = el('span', 'hud-stat-chip hud-sky-chip');
  const skyIcon = el('span');
  skyIcon.innerHTML = svgSky('sun', 15);
  const skyValEl = el('span', '', '09:00');
  skyChip.append(skyIcon, skyValEl);
  let skyShown = '';

  statusStrip.append(zonePillEl, skyChip, coinsChip, badgesChip, dexChip);

  // Quick-access buttons
  const quickBar = el('div', 'hud-quick-bar');

  const partyQuickBtn = el('button', 'gb-btn hud-quick-btn');
  partyQuickBtn.type = 'button';
  partyQuickBtn.innerHTML = '<span>Party</span><span class="btn-key">[P]</span>';
  partyQuickBtn.addEventListener('click', () => {
    audio.unlock();
    audio.playSfx('ui-select');
    callbacks.onOpenParty();
  });

  const dexQuickBtn = el('button', 'gb-btn hud-quick-btn');
  dexQuickBtn.type = 'button';
  dexQuickBtn.innerHTML = '<span>Guide</span><span class="btn-key">[X]</span>';
  dexQuickBtn.addEventListener('click', () => {
    audio.unlock();
    audio.playSfx('ui-select');
    callbacks.onOpenDex();
  });

  const questQuickBtn = el('button', 'gb-btn hud-quick-btn');
  questQuickBtn.type = 'button';
  questQuickBtn.innerHTML = '<span>Quests</span><span class="btn-key">[J]</span>';
  questQuickBtn.addEventListener('click', () => {
    audio.unlock();
    audio.playSfx('ui-select');
    callbacks.onOpenQuests();
  });

  const gbQuickBtn = el('button', 'gb-btn hud-quick-btn');
  gbQuickBtn.type = 'button';
  gbQuickBtn.innerHTML = '<span>Retro</span><span class="btn-key">[G]</span>';
  gbQuickBtn.addEventListener('click', () => {
    audio.unlock();
    audio.playSfx('ui-select');
    callbacks.onToggleRetroFilter();
  });

  const muteQuickBtn = el('button', 'gb-btn hud-quick-btn');
  muteQuickBtn.type = 'button';
  const muteQuickLabel = el('span', '', 'Sound');
  muteQuickBtn.append(muteQuickLabel, el('span', 'btn-key', '[M]'));
  const refreshMuteButton = () => {
    const muted = audio.isMuted();
    muteQuickLabel.textContent = muted ? 'Muted' : 'Sound';
    muteQuickBtn.classList.toggle('is-muted', muted);
  };
  muteQuickBtn.addEventListener('click', () => {
    audio.unlock();
    callbacks.onToggleMute();
    refreshMuteButton();
  });

  quickBar.append(partyQuickBtn, dexQuickBtn, questQuickBtn, gbQuickBtn, muteQuickBtn);

  // Computers: picture quality switch (Ultra / High). Phones keep their own light picture.
  if (REALISTIC) {
    const gfxBtn = el('button', 'gb-btn hud-quick-btn');
    gfxBtn.type = 'button';
    gfxBtn.title = 'Picture quality: Auto starts at High and lowers itself if the game stutters. Ultra, High, Medium and Low fix the level. F8 shows the frame rate.';
    const gfxLabel = el('span', '', '');
    gfxBtn.append(gfxLabel);
    const refreshGfx = () => {
      gfxLabel.textContent = `Graphics: ${isQualityManual() ? getQualitySettings().label : `Auto (${getQualitySettings().label})`}`;
    };
    refreshGfx();
    gfxBtn.addEventListener('click', () => {
      audio.unlock();
      audio.playSfx('ui-select');
      // Auto -> Ultra -> High -> Medium -> Low -> Auto
      if (!isQualityManual()) setQualityLevel('ultra');
      else {
        const lower = lowerQualityLevel(getQualityLevel());
        if (lower) setQualityLevel(lower);
        else setQualityAuto();
      }
      refreshGfx();
    });
    onQualityChange(refreshGfx); // the automatic step-down updates the label too
    quickBar.append(gfxBtn);
  }

  // Prominent 3-Mode Segmented Camera Switcher (Diorama | 3rd Person | Orbit)
  const camSwitcher = el('div', 'gb-panel-tight cam-switcher');
  const camCycleBadge = el('button', 'cam-switcher-badge', 'CAM [C]');
  camCycleBadge.type = 'button';
  camCycleBadge.title = 'Cycle Camera Mode [C]';
  camCycleBadge.addEventListener('click', () => {
    audio.unlock();
    audio.playSfx('ui-select');
    callbacks.onToggleCamera();
  });

  const camSegGroup = el('div', 'cam-seg-group');
  const CAMERA_MODES: Array<{ mode: CameraMode; label: string }> = [
    { mode: 'diorama', label: 'Diorama' },
    { mode: 'third-person', label: '3rd Person' },
    { mode: 'orbit', label: 'Orbit' },
  ];
  const camModeButtons = new Map<CameraMode, HTMLButtonElement>();
  for (const entry of CAMERA_MODES) {
    const segBtn = el('button', 'cam-seg-btn', entry.label);
    segBtn.type = 'button';
    segBtn.dataset.cam = entry.mode;
    segBtn.addEventListener('click', () => {
      audio.unlock();
      if (currentState.cameraMode !== entry.mode) {
        audio.playSfx('ui-select');
        callbacks.onSetCameraMode(entry.mode);
      }
    });
    camModeButtons.set(entry.mode, segBtn);
    camSegGroup.appendChild(segBtn);
  }
  camSwitcher.append(camCycleBadge, camSegGroup);

  const fullQuickBtn = el('button', 'gb-btn hud-quick-btn hud-full-btn', 'Full screen');
  fullQuickBtn.type = 'button';
  fullQuickBtn.addEventListener('click', () => {
    void toggleFullscreen();
  });
  if (document.fullscreenEnabled) quickBar.append(fullQuickBtn);

  topLeft.append(statusStrip, quickBar, camSwitcher);

  // Top-center Zone Entry Banner
  const zoneBanner = el('div', 'gb-panel zone-banner');
  const zoneBannerTitle = el('div', 'zone-banner-title', 'WILLOWBROOK');
  const zoneBannerSub = el('div', 'zone-banner-subtitle', '');
  zoneBanner.append(zoneBannerTitle, zoneBannerSub);
  let zoneBannerTimer: number | null = null;

  // Top-right Live 2D Canvas Minimap
  const minimapCard = el('div', 'gb-panel-tight minimap-card');
  const minimapHeader = el('div', 'minimap-header');
  minimapHeader.append(
    el('span', '', 'VALLEY MAP'),
    el('span', 'minimap-compass', 'N ▲')
  );
  const minimapCanvas = el('canvas', 'minimap-canvas');
  const goal = el('div', 'map-goal');
  minimapCard.append(minimapHeader, minimapCanvas, goal);
  const minimap = createMinimapRenderer(minimapCanvas);

  // Bottom-center Interact Hint Pill
  const interactHintEl = el('div', 'gb-panel-tight interact-hint');
  const interactKeyEl = el('span', 'keycap', 'E');
  const interactTextEl = el('span', 'interact-hint-text', '');
  interactHintEl.append(interactKeyEl, interactTextEl);

  overworldHud.append(topLeft, zoneBanner, minimapCard, interactHintEl);

  // Toast Notification Slot
  const toastContainer = el('div', 'toast-container');
  const toastTimers = new Set<number>();

  /* ========================================================================
     3. CLASSIC TYPEWRITER DIALOGUE BOX (Overworld & Evolution Standalone)
     ======================================================================== */
  const dialogueWrap = el('div', 'dialogue-wrap hidden');
  const dialogueSpeakerEl = el('div', 'dialogue-speaker hidden', '');
  const dialogueBoxEl = el('div', 'gb-panel dialogue-box');
  const dialogueTextEl = el('p', 'dialogue-text', '');
  const dialogueHintEl = el('div', 'dialogue-hint', 'Space / Enter / Click to continue');
  const dialogueCaretEl = el('span', 'gb-caret', '▼');
  dialogueBoxEl.append(dialogueTextEl, dialogueHintEl, dialogueCaretEl);
  const dialoguePortraitEl = el('div', 'dialogue-portrait hidden');
  const dialoguePortraitImg = document.createElement('img');
  dialoguePortraitImg.alt = '';
  dialoguePortraitImg.draggable = false;
  dialoguePortraitEl.appendChild(dialoguePortraitImg);
  dialogueWrap.append(dialoguePortraitEl, dialogueSpeakerEl, dialogueBoxEl);

  let activeDialogueSession: TypewriterSession | null = null;
  let dialogueActive = false;

  dialogueBoxEl.addEventListener('click', () => {
    if (activeDialogueSession) {
      activeDialogueSession.handleAdvance();
    }
  });

  // Touch controls: built the moment a finger is seen (straight away on phones and tablets)
  let touch: TouchControls | null = null;
  const refreshTouch = () => {
    if (!touch) return;
    const mode = currentState.mode;
    const modalOpen = modals.getActiveModal() !== null;
    touch.setMode(
      mode === 'battle' ? 'battle' : dialogueActive ? 'talk' : mode === 'overworld' && !modalOpen ? 'world' : 'hidden'
    );
    const seedHint = currentHint?.actionText.includes('[F]') ?? false;
    touch.setAction(dialogueActive ? 'Next' : currentHint && !seedHint ? currentHint.actionText.split(' ')[0] : null);
    touch.setSeedReady(currentState.starterChosen && currentState.party.some((mon) => mon.currentHp > 0));
    touch.element.classList.toggle('seed-target', seedHint);
  };
  const activateTouch = () => {
    if (touch) return;
    enableTouchPage();
    touch = createTouchControls();
    root.append(touch.element);
    interactKeyEl.textContent = 'A';
    camCycleBadge.textContent = 'Camera';
    interactHintEl.addEventListener('click', () => {
      if (currentHint?.actionText.includes('[F]')) return;
      pressKey('Space');
      releaseKey('Space');
    });
    dialogueHintEl.textContent = 'Tap to continue';
    controlsLegend.innerHTML = [
      '<span><strong>Explore</strong>: left thumb moves (push far to run) • drag the view to look around • <strong>A</strong> talks and jumps • hold <strong>Seed</strong> to aim, let go to throw</span>',
      '<span class="ctrl-sep">•</span>',
      '<span><strong>Battle</strong>: left thumb steers your partner • tap an attack • <strong>Dodge</strong> rolls clear • tap a team face to switch</span>',
    ].join('');
    refreshTouch();
  };
  const updateInteractHintVisibility = () => {
    const blocked =
      dialogueActive ||

      modals.getActiveModal() !== null ||
      currentState.mode !== 'overworld';
    if (!currentHint || blocked) {
      interactHintEl.classList.remove('visible');
    } else {
      interactTextEl.textContent = formatInteractHint(currentHint).replace('Hold/Tap [F] Throw', touch ? 'Hold Seed to throw a' : 'Hold/Tap [F] Throw');
      interactHintEl.classList.add('visible');
    }
    refreshTouch();
  };

  /* ========================================================================
     4. BATTLE HUD & MODALS
     ======================================================================== */

  const modals = createModalsController(
    callbacks,
    audio,
    models,
    () => currentState
  );

  root.append(
    titleOverlay,
    overworldHud,

    dialogueWrap,
    modals.element,
    toastContainer
  );

  if (isTouchDevice()) activateTouch();
  else window.addEventListener('touchstart', activateTouch, { once: true, passive: true });

  /* ========================================================================
     5. GLOBAL KEYBOARD DISPATCHER (Capture Phase for Active UI Surfaces)
     ======================================================================== */
  const onKeyDown = (e: KeyboardEvent) => {
    // 1. Active dialogue or standalone typewriter message
    if (dialogueActive && activeDialogueSession) {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        activeDialogueSession.handleAdvance();
      }
      return;
    }

    // 3. Modals (starter selector, party, dex, mart, victory)
    if (modals.handleKeyDown(e)) {
      e.stopPropagation();
    }
  };
  window.addEventListener('keydown', onKeyDown, true);

  /* ========================================================================
     6. PUBLIC UiController IMPLEMENTATION
     ======================================================================== */
  const controller: UiController = {
    syncState(state: GameState, hasSave: boolean) {
      const previousMode = prevMode;
      currentState = state;
      prevMode = state.mode;

      // Sync Handheld DMG-01 filter class on body
      document.body.classList.toggle('retro-gb', Boolean(state.retroFilter));

      // Title screen
      const isTitle = state.mode === 'title';
      titleOverlay.classList.toggle('hidden', !isTitle);
      continueBtn.classList.toggle('hidden', !hasSave);

      // Overworld HUD visibility
      const showOverworldHud =
        state.mode !== 'title' &&
        state.mode !== 'battle' &&
        state.mode !== 'evolution' &&
        state.mode !== 'victory';
      overworldHud.classList.toggle('hidden', !showOverworldHud);

      // Update status chips
      const zoneInfo = getZoneById(state.currentZone);
      zonePillEl.textContent = zoneInfo.name.toUpperCase();
      coinsValEl.textContent = `${state.coins} G`;

      const hasBadge = state.badges.length > 0;
      badgesValEl.textContent = `${state.badges.length}/${CREST_COUNT}`;
      badgesIcon.innerHTML = svgBadge(hasBadge, 15);
      badgesChip.classList.toggle('badge-earned', hasBadge);

      dexValEl.textContent = `${state.caughtSpecies.length}/${CREATURE_LIST.length}`;
      const task = objective(state);
      goal.replaceChildren(el('strong', '', task.label), el('span', '', task.place));

      camModeButtons.forEach((btn, mode) => {
        const isActive = state.cameraMode === mode;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      });
      gbQuickBtn.classList.toggle('is-active', Boolean(state.retroFilter));
      refreshMuteButton();
      refreshTouch();

      // Close modal cleanly if state externally transitioned out of that modal's mode
      const activeModal = modals.getActiveModal();
      if (
        (previousMode === 'party' && state.mode !== 'party' && activeModal === 'party') ||
        (previousMode === 'dex' && state.mode !== 'dex' && activeModal === 'dex') ||
        (previousMode === 'quests' && state.mode !== 'quests' && activeModal === 'quests') ||
        (previousMode === 'mart' && state.mode !== 'mart' && activeModal === 'mart') ||
        (previousMode === 'starter-select' &&
          state.mode !== 'starter-select' &&
          activeModal === 'starter') ||
        (previousMode === 'victory' && state.mode !== 'victory' && activeModal === 'victory')
      ) {
        modals.closeCurrent(false);
      } else if (activeModal) {
        modals.refresh(state);
      }

      if (showOverworldHud) {
        const coords = lastPlayerCoords ?? {
          x: state.playerPos.x,
          z: state.playerPos.z,
          facing: state.playerFacing,
        };
        minimap.render(coords.x, coords.z, coords.facing, state);
      }

      updateInteractHintVisibility();
    },

    showZoneBanner(title: string, subtitle: string) {
      if (zoneBannerTimer !== null) {
        window.clearTimeout(zoneBannerTimer);
        zoneBannerTimer = null;
      }
      zoneBannerTitle.textContent = title.toUpperCase();
      zoneBannerSub.textContent = subtitle;
      zoneBannerSub.classList.toggle('hidden', subtitle.trim().length === 0);

      zoneBanner.classList.remove('visible');
      void zoneBanner.offsetWidth;
      zoneBanner.classList.add('visible');

      zoneBannerTimer = window.setTimeout(() => {
        zoneBanner.classList.remove('visible');
        zoneBannerTimer = null;
      }, 2700);
    },

    setInteractHint(hint: InteractableHint | null) {
      currentHint = hint;
      updateInteractHintVisibility();
    },

    updateMinimap(playerX: number, playerZ: number, playerFacing: number) {
      lastPlayerCoords = { x: playerX, z: playerZ, facing: playerFacing };
      minimap.render(playerX, playerZ, playerFacing, currentState);
    },

    async showDialogue(speaker: string | null, lines: string[]): Promise<void> {
      if (lines.length === 0) return;

      if (activeDialogueSession) {
        activeDialogueSession.cancel();
        activeDialogueSession = null;
      }

      dialogueActive = true;
      updateInteractHintVisibility();

      const face = speakerPortrait(speaker);
      if (face) dialoguePortraitImg.src = face;
      dialoguePortraitEl.classList.toggle('hidden', !face);
      dialogueWrap.classList.toggle('has-portrait', !!face);
      if (speaker && speaker.trim().length > 0) {
        dialogueSpeakerEl.textContent = speaker;
        dialogueSpeakerEl.classList.remove('hidden');
      } else {
        dialogueSpeakerEl.classList.add('hidden');
      }
      dialogueHintEl.textContent = touch ? 'Tap to continue' : 'Space / Enter / Click to continue';
      dialogueWrap.classList.remove('hidden');

      try {
        for (const line of lines) {
          const session = runTypewriter({
            targetEl: dialogueTextEl,
            caretEl: dialogueCaretEl,
            text: line,
            audio,
            charsPerSec: 45,
          });
          activeDialogueSession = session;
          await session.promise;
          if (activeDialogueSession === session) {
            activeDialogueSession = null;
          }
        }
      } finally {
        activeDialogueSession = null;
        dialogueActive = false;
        dialogueWrap.classList.add('hidden');
        updateInteractHintVisibility();
      }
    },

    openStarterSelector(initialSpeciesId?: string) {
      modals.openStarterSelector(initialSpeciesId);
      updateInteractHintVisibility();
    },

    closeStarterSelector() {
      modals.closeStarterSelector();
      updateInteractHintVisibility();
    },

    openMart() {
      modals.openMart();
      updateInteractHintVisibility();
    },

    openParty() {
      modals.openParty();
      updateInteractHintVisibility();
    },

    openQuests() {
      modals.openQuests();
    },
    openDex() {
      modals.openDex();
      updateInteractHintVisibility();
    },

    showGymVictory(badgeName: string) {
      modals.showGymVictory(badgeName);
      updateInteractHintVisibility();
    },

    setSky(hour: number, icon: SkyIcon, label: string) {
      // the clock steps in ten-minute ticks so the text is not rewritten every frame
      const minutes = Math.floor((hour * 60) / 10) * 10;
      const text = `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
      const shown = icon + text;
      if (shown === skyShown) return;
      if (!skyShown.startsWith(icon)) {
        skyIcon.innerHTML = svgSky(icon, 15);
        skyChip.title = label;
        skyChip.setAttribute('aria-label', label);
      }
      skyShown = shown;
      skyValEl.textContent = text;
    },

    showToast(message: string) {
      const pill = el('div', 'toast-pill', message);
      toastContainer.appendChild(pill);

      // Keep toast stack tidy
      while (toastContainer.childElementCount > 3) {
        toastContainer.firstElementChild?.remove();
      }

      const fadeId = window.setTimeout(() => {
        pill.classList.add('toast-out');
        toastTimers.delete(fadeId);
        const removeId = window.setTimeout(() => {
          pill.remove();
          toastTimers.delete(removeId);
        }, 280);
        toastTimers.add(removeId);
      }, 2400);
      toastTimers.add(fadeId);
    },

    dispose() {
      window.removeEventListener('keydown', onKeyDown, true);

      if (zoneBannerTimer !== null) {
        window.clearTimeout(zoneBannerTimer);
        zoneBannerTimer = null;
      }
      for (const tId of toastTimers) {
        window.clearTimeout(tId);
      }
      toastTimers.clear();

      if (activeDialogueSession) {
        activeDialogueSession.cancel();
        activeDialogueSession = null;
      }
      dialogueActive = false;


      touch?.dispose();
      modals.dispose();
      minimap.dispose();
      document.body.classList.remove('retro-gb');
      root.replaceChildren();
    },
  };

  // Initialize mute button state right away
  refreshMuteButton();

  return controller;
}

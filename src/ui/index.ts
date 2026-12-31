import { IS_APP_BUILD, createAppBar } from '../app/install';
import { REALISTIC, getQualityLevel, getQualitySettings, isQualityManual, lowerQualityLevel, onQualityChange, setQualityAuto, setQualityLevel, PHONE_HIGH, PHONE_LIGHT, choosePhoneLook, phoneHighFailed } from '../rendering/quality';
import { getLang, setLang, t, type Lang } from '../i18n';
import { canSpeak, hush, onVoicesChanged, setVoicesOn, speak, voicesOn } from '../audio/speech';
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
import { styleSign } from './skills';
import type {
  ModelsAndVfxContract,
  UiCallbacks,
  UiController,
} from '../types/modules';

import {
  createRareMark,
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
  if (getLang() !== 'en') return t(`${label} — ${action}`);
  if (action.toLowerCase().includes(label.toLowerCase())) {
    return action;
  }
  const wordCount = action.split(/\s+/).length;
  if (wordCount <= 2) {
    return `${action} ${label}`;
  }
  return `${label} — ${action}`;
}

/** The controls legend is written in HTML; the separators between its lines have nothing to translate. */
const legendLine = (html: string): string => (html.includes('ctrl-sep') ? html : t(html));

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

  const changeLanguage = (next: Lang) => {
    if (next === getLang()) return;
    audio.unlock();
    audio.playSfx('ui-select');
    hush();
    setLang(next);
    callbacks.onLanguageChanged();
  };

  /* ========================================================================
     1. TITLE SCREEN OVERLAY
     ======================================================================== */
  const titleOverlay = el('div', 'title-overlay');

  const crest = el('div', 'title-crest');
  const titleOrb = el('div', 'title-orb-emblem');
  titleOrb.innerHTML = svgCaptureOrb('#52d68a', 58);

  const logoHeading = el('h1', 'title-logo');
  logoHeading.append(
    document.createTextNode(t('POCKET VALLEY ')),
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
    if (gameStore.hasSaveData() && !window.confirm(t('Start over? This replaces your saved adventure, party and badges.'))) return;
    audio.unlock();
    audio.playSfx('ui-confirm');
    callbacks.onNewGame();
  });

  const practice = el('button', 'gb-btn gb-btn-blue', 'PRACTICE · 6 PARTNERS');
  practice.title = t('Try a live battle. Your saved adventure stays untouched.');
  practice.onclick = () => callbacks.onPractice();
  // English or Hebrew, each written in its own language so a child finds it either way
  const langSwitch = el('div', 'lang-switch');
  for (const [code, own] of [['he', 'עברית'], ['en', 'English']] as Array<[Lang, string]>) {
    const b = el('button', 'gb-btn lang-btn');
    b.type = 'button';
    b.textContent = own;
    b.lang = code;
    b.classList.toggle('active', getLang() === code);
    b.setAttribute('aria-pressed', String(getLang() === code));
    b.addEventListener('click', () => changeLanguage(code));
    langSwitch.append(b);
  }
  titleActions.append(continueBtn, newGameBtn, practice, langSwitch);

  // Phones and tablets: the light picture, or for strong ones much of the look computers have
  const phoneLookButton = (cls: string): HTMLButtonElement => {
    const b = el('button', `gb-btn ${cls}`, PHONE_HIGH ? 'Graphics: High quality' : 'Graphics: Light');
    b.type = 'button';
    b.addEventListener('click', () => {
      audio.unlock();
      audio.playSfx('ui-select');
      const question = PHONE_HIGH
        ? 'Back to the light picture? It is faster and easier on the battery. The game opens again, and your adventure is kept.'
        : 'High quality is for strong phones and iPads: water that mirrors, real shadows and detailed trees. The game opens again and may download about 25 MB, so the first time takes a while. You can always go back.';
      if (!window.confirm(t(question))) return;
      if (choosePhoneLook(!PHONE_HIGH)) window.location.reload();
      else window.alert(t('This device could not remember the choice.'));
    });
    return b;
  };
  const phoneChoice = (PHONE_LIGHT || PHONE_HIGH) && (IS_APP_BUILD || import.meta.env.DEV);
  if (phoneChoice) {
    const row = el('div', 'lang-switch');
    row.append(phoneLookButton('lang-btn'));
    titleActions.append(row);
    // the phone closed the realistic picture last time: say why it looks different again
    if (phoneHighFailed()) titleActions.append(el('div', 'phone-look-note', 'High quality was too heavy for this device, so the light picture is back.'));
  }

  const controlsLegend = el('div', 'gb-panel-tight title-controls-legend');
  controlsLegend.innerHTML = [
    '<span><strong>Explore</strong>: WASD move • Shift run • Space jump • E talk • Drag mouse to look</span>',
    '<span class="ctrl-sep">•</span>',
    '<span><strong>F / Right-Click</strong>: Aim &amp; throw Bond Seed</span>',
    '<span class="ctrl-sep">•</span>',
    '<span><strong>Battle</strong>: WASD steer your partner • Space dodge • 1–4 attack • 5 signature move • Tab switch • F send all • B Bond Seed</span>',
    '<span class="ctrl-sep">•</span>',
    '<span><strong>P</strong> Party • <strong>X</strong> Field Guide • <strong>J</strong> Quests • <strong>C</strong> Camera • <strong>Esc</strong> Settings</span>',
  ].map(legendLine).join('');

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

  // One button on the screen; everything else that can be pressed waits in the menu behind it
  const settingsBtn = el('button', 'gb-btn hud-quick-btn');
  settingsBtn.type = 'button';
  settingsBtn.append(el('span', '', 'Settings'), el('span', 'btn-key', '[Esc]'));
  settingsBtn.addEventListener('click', () => {
    audio.unlock();
    audio.playSfx('ui-select');
    callbacks.onOpenSettings();
  });
  const settingsMenu = el('div', 'settings-menu');
  const screensRow = el('div', 'settings-row settings-screens');
  const optionsRow = el('div', 'settings-row');

  const partyQuickBtn = el('button', 'gb-btn hud-quick-btn');
  partyQuickBtn.type = 'button';
  partyQuickBtn.append(el('span', '', 'Party'), el('span', 'btn-key', '[P]'));
  partyQuickBtn.addEventListener('click', () => {
    audio.unlock();
    audio.playSfx('ui-select');
    callbacks.onCloseOverlay(); // out of the settings first
    callbacks.onOpenParty();
  });

  const dexQuickBtn = el('button', 'gb-btn hud-quick-btn');
  dexQuickBtn.type = 'button';
  dexQuickBtn.append(el('span', '', 'Guide'), el('span', 'btn-key', '[X]'));
  dexQuickBtn.addEventListener('click', () => {
    audio.unlock();
    audio.playSfx('ui-select');
    callbacks.onCloseOverlay(); // out of the settings first
    callbacks.onOpenDex();
  });

  const questQuickBtn = el('button', 'gb-btn hud-quick-btn');
  questQuickBtn.type = 'button';
  questQuickBtn.append(el('span', '', 'Quests'), el('span', 'btn-key', '[J]'));
  questQuickBtn.addEventListener('click', () => {
    audio.unlock();
    audio.playSfx('ui-select');
    callbacks.onCloseOverlay(); // out of the settings first
    callbacks.onOpenQuests();
  });

  const gbQuickBtn = el('button', 'gb-btn hud-quick-btn');
  gbQuickBtn.type = 'button';
  gbQuickBtn.append(el('span', '', 'Retro'), el('span', 'btn-key', '[G]'));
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
    muteQuickLabel.textContent = t(muted ? 'Muted' : 'Sound');
    muteQuickBtn.classList.toggle('is-muted', muted);
  };
  muteQuickBtn.addEventListener('click', () => {
    audio.unlock();
    callbacks.onToggleMute();
    refreshMuteButton();
  });

  // The other language, one tap away
  const langQuickBtn = el('button', 'gb-btn hud-quick-btn');
  langQuickBtn.type = 'button';
  langQuickBtn.textContent = getLang() === 'he' ? 'English' : 'עברית';
  langQuickBtn.addEventListener('click', () => {
    if (!dialogueActive) changeLanguage(getLang() === 'he' ? 'en' : 'he');
  });

  // People say their lines out loud where the device has a voice for the language
  const voiceQuickBtn = el('button', 'gb-btn hud-quick-btn');
  voiceQuickBtn.type = 'button';
  const refreshVoiceButton = () => {
    voiceQuickBtn.classList.toggle('hidden', !canSpeak());
    voiceQuickBtn.textContent = t(voicesOn() ? 'Voices' : 'Voices off');
    voiceQuickBtn.classList.toggle('is-muted', !voicesOn());
  };
  voiceQuickBtn.addEventListener('click', () => {
    audio.playSfx('ui-select');
    setVoicesOn(!voicesOn());
    refreshVoiceButton();
    controller.showToast(voicesOn() ? 'Voices: ON' : 'Voices: OFF');
  });
  refreshVoiceButton();
  const forgetVoices = onVoicesChanged(refreshVoiceButton);

  screensRow.append(partyQuickBtn, dexQuickBtn, questQuickBtn);
  optionsRow.append(muteQuickBtn, voiceQuickBtn, langQuickBtn);

  // Computers: picture quality switch (Ultra / High). Phones choose between two pictures.
  if (phoneChoice) optionsRow.append(phoneLookButton('hud-quick-btn'));
  else if (REALISTIC) {
    const gfxBtn = el('button', 'gb-btn hud-quick-btn');
    gfxBtn.type = 'button';
    gfxBtn.title = t('Picture quality: Auto starts at High and lowers itself if the game stutters. Ultra, High, Medium and Low fix the level. F8 shows the frame rate.');
    const gfxLabel = el('span', '', '');
    gfxBtn.append(gfxLabel);
    const refreshGfx = () => {
      gfxLabel.textContent = t(`Graphics: ${isQualityManual() ? getQualitySettings().label : `Auto (${getQualitySettings().label})`}`);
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
    optionsRow.append(gfxBtn);
  }

  // Camera: Diorama | 3rd Person | Orbit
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

  const fullQuickBtn = el('button', 'gb-btn hud-quick-btn hud-full-btn', 'Full screen');
  fullQuickBtn.type = 'button';
  fullQuickBtn.addEventListener('click', () => {
    void toggleFullscreen();
  });
  if (document.fullscreenEnabled) optionsRow.append(fullQuickBtn);
  optionsRow.append(gbQuickBtn);

  const cameraLine = el('div', 'settings-camera');
  cameraLine.append(el('strong', '', 'Camera'), camSegGroup);
  settingsMenu.append(screensRow, optionsRow, cameraLine);

  topLeft.append(statusStrip, settingsBtn);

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
  const teamSignEl = el('div', 'dialogue-team hidden');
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
  // What the player can answer, over the box
  const choicesEl = el('div', 'dialogue-choices hidden');
  dialogueWrap.append(dialoguePortraitEl, dialogueSpeakerEl, teamSignEl, choicesEl, dialogueBoxEl);

  /** Set while the player is picking an answer. */
  let choosing: { count: number; at: number; since: number; pick: (index: number) => void } | null = null;
  const markChoice = (index: number) => {
    if (!choosing) return;
    choosing.at = (index + choosing.count) % choosing.count;
    [...choicesEl.children].forEach((n, i) => n.classList.toggle('active', i === choosing!.at));
  };
  const askPlayer = (answers: string[]): Promise<number> =>
    new Promise((resolve) => {
      const pick = (index: number) => {
        if (!choosing) return;
        choosing = null;
        choicesEl.classList.add('hidden');
        choicesEl.replaceChildren();
        if (index >= 0) audio.playSfx('ui-confirm');
        resolve(index);
      };
      choicesEl.replaceChildren(
        ...answers.map((answer, i) => {
          const b = el('button', 'gb-btn dialogue-choice');
          b.type = 'button';
          b.append(el('kbd', '', String(i + 1)), el('span', '', answer));
          b.addEventListener('click', () => pick(i));
          b.addEventListener('pointerenter', () => markChoice(i));
          return b;
        })
      );
      choicesEl.classList.remove('hidden');
      choosing = { count: answers.length, at: 0, since: performance.now(), pick };
      markChoice(0);
      dialogueHintEl.textContent = t('Choose an answer');
      dialogueCaretEl.classList.remove('ready');
      refreshTouch();
    });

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
      mode === 'battle' ? 'battle' : choosing ? 'hidden' : dialogueActive ? 'talk' : mode === 'overworld' && !modalOpen ? 'world' : 'hidden'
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
    interactHintEl.addEventListener('click', () => {
      if (currentHint?.actionText.includes('[F]')) return;
      pressKey('Space');
      releaseKey('Space');
    });
    dialogueHintEl.textContent = t('Tap to continue');
    controlsLegend.innerHTML = [
      '<span><strong>Explore</strong>: left thumb moves (push far to run) • drag the view to look around • <strong>A</strong> talks and jumps • hold <strong>Seed</strong> to aim, let go to throw</span>',
      '<span class="ctrl-sep">•</span>',
      '<span><strong>Battle</strong>: left thumb steers your partner • tap an attack • <strong>Dodge</strong> rolls clear • tap a team face to switch</span>',
    ].map(legendLine).join('');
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
      interactTextEl.textContent = formatInteractHint(touch ? { ...currentHint, actionText: currentHint.actionText.replace('Hold/Tap [F] Throw', 'Hold Seed to throw a') } : currentHint);
      if (currentHint.rare) interactTextEl.append(createRareMark());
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
    // 0. The player is picking an answer
    if (choosing) {
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      const step = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1, Tab: 1 }[e.code];
      const confirm = e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE';
      if (!digit && !step && !confirm) return;
      e.preventDefault();
      e.stopPropagation();
      if (digit) {
        if (Number(digit[1]) <= choosing.count) choosing.pick(Number(digit[1]) - 1);
      } else if (step) {
        markChoice(choosing.at + step);
        audio.playSfx('ui-select');
      } else if (!e.repeat && performance.now() - choosing.since > 250) {
        choosing.pick(choosing.at); // not at once: the tap that hurried the last line along is no answer
      }
      return;
    }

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
      zonePillEl.textContent = t(zoneInfo.name.toUpperCase());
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
        (previousMode === 'settings' && state.mode !== 'settings' && activeModal === 'settings') ||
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
      zoneBannerTitle.textContent = t(title.toUpperCase());
      zoneBannerSub.textContent = t(subtitle);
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

    showTeamSign(sign): void {
      teamSignEl.classList.toggle('hidden', !sign);
      teamSignEl.replaceChildren(...(sign ? [styleSign(sign.style, sign.atOnce)] : []));
    },

    async showDialogue(speaker: string | null, lines: string[], answers?: string[]): Promise<number> {
      if (lines.length === 0) return -1;

      if (activeDialogueSession) {
        activeDialogueSession.cancel();
        activeDialogueSession = null;
      }

      dialogueActive = true;
      document.body.classList.add('is-talking');
      updateInteractHintVisibility();

      const face = speakerPortrait(speaker);
      if (face) dialoguePortraitImg.src = face;
      dialoguePortraitEl.classList.toggle('hidden', !face);
      dialogueWrap.classList.toggle('has-portrait', !!face);
      if (speaker && speaker.trim().length > 0) {
        dialogueSpeakerEl.textContent = t(speaker);
        dialogueSpeakerEl.classList.remove('hidden');
      } else {
        dialogueSpeakerEl.classList.add('hidden');
      }
      dialogueHintEl.textContent = t(touch ? 'Tap to continue' : 'Space / Enter / Click to continue');
      dialogueWrap.classList.remove('hidden');

      try {
        for (const [i, line] of lines.entries()) {
          speak(speaker, line);
          const session = runTypewriter({
            targetEl: dialogueTextEl,
            caretEl: dialogueCaretEl,
            text: t(line),
            audio,
            charsPerSec: 45,
            // the answers come up as soon as the last line is written
            autoAdvanceMs: answers?.length && i === lines.length - 1 ? 1 : undefined,
          });
          activeDialogueSession = session;
          await session.promise;
          if (activeDialogueSession === session) {
            activeDialogueSession = null;
          }
        }
        return answers?.length ? await askPlayer(answers) : -1;
      } finally {
        hush();
        activeDialogueSession = null;
        dialogueActive = false;
        document.body.classList.remove('is-talking');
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
    openSettings() {
      refreshVoiceButton();
      modals.openSettings(settingsMenu);
      updateInteractHintVisibility();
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
        skyChip.title = t(label);
        skyChip.setAttribute('aria-label', t(label));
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
      choosing?.pick(-1);
      forgetVoices();
      hush();

      touch?.dispose();
      modals.dispose();
      minimap.dispose();
      document.body.classList.remove('retro-gb', 'is-talking');
      root.replaceChildren();
    },
  };

  // Initialize mute button state right away
  refreshMuteButton();

  return controller;
}

import { CREATURE_LIST, getEvolutionFamily, getSpecies, isRareFamily, STARTER_IDS } from '../data/creatures';
import { CUP_NAME } from '../data/cup';
import { ITEM_LIST } from '../data/items';
import { getMove } from '../data/moves';
import { CREST_COUNT, habitat } from '../systems/fieldGuide';
import { WORLD_LAYOUT } from '../data/worldLayout';
import { QUESTS, questProgress, questStatus, type QuestStatus } from '../data/quests';
import { TYPE_COLORS } from '../data/typesChart';
import type { AudioEngineAPI, CreatureSpecies, GameState, ItemId } from '../types/game';
import type { ModelsAndVfxContract, UiCallbacks } from '../types/modules';
import { t } from '../i18n';
import { elementsOf, openPicks, skillMoves, treeOf } from '../systems/skills';
import { createSkillBook, createSkillChooser, type SkillPanel } from './skills';
import {
  createFamilyRow,
  createHpBarWidget,
  createRareMark,
  createSpeciesMedallion,
  createTypePill,
  createTypePillsRow,
  createXpBarWidget,
  el,
  formatDexNumber,
  formatPlayTime,
  svgBadge,
  svgCaptureOrb,
  svgCoin,
  svgItemIcon,
} from './helpers';
import {
  createBadgePreview3D,
  createStarterPreview3D,
  type BadgePreviewController,
  type StarterPreviewController,
} from './preview3d';

export type ActiveModalKind =
  | null
  | 'starter'
  | 'party'
  | 'dex'
  | 'mart'
  | 'quests'
  | 'settings'
  | 'victory';

export interface ModalsController {
  readonly element: HTMLDivElement;
  getActiveModal(): ActiveModalKind;
  openStarterSelector(initialSpeciesId?: string): void;
  closeStarterSelector(): void;
  openParty(): void;
  openDex(): void;
  openQuests(): void;
  /** The one menu behind the Settings button; the HUD owns the buttons in it. */
  openSettings(content: HTMLElement): void;
  openMart(): void;
  showGymVictory(badgeName: string): void;
  closeCurrent(notifyCallback: boolean): void;
  refresh(state: GameState): void;
  handleKeyDown(e: KeyboardEvent): boolean;
  dispose(): void;
}

function buildStatBars(sp: CreatureSpecies): HTMLDivElement {
  const wrap = el('div', 'stat-bars-grid');
  const accent = TYPE_COLORS[sp.type];
  const entries: Array<[string, number]> = [
    ['HP', sp.baseStats.hp],
    ['ATK', sp.baseStats.atk],
    ['DEF', sp.baseStats.def],
    ['SPD', sp.baseStats.spd],
  ];
  for (const [label, val] of entries) {
    const line = el('div', 'stat-bar-line');
    const track = el('div', 'stat-bar-track');
    const fill = el('div', 'stat-bar-fill');
    fill.style.width = `${Math.min(100, Math.round((val / 130) * 100))}%`;
    fill.style.backgroundColor = accent;
    track.appendChild(fill);
    line.append(el('span', '', label), track, el('span', '', String(val)));
    wrap.appendChild(line);
  }
  return wrap;
}

export function createModalsController(
  callbacks: UiCallbacks,
  audio: AudioEngineAPI,
  models: ModelsAndVfxContract,
  getState: () => GameState
): ModalsController {
  const host = el('div', 'modal-backdrop hidden');

  let activeModal: ActiveModalKind = null;
  let starterPreview: StarterPreviewController | null = null;
  let badgePreview: BadgePreviewController | null = null;

  let selectedStarterId: string = STARTER_IDS[0];
  let selectedDexId: string = CREATURE_LIST[0].id;
  let martFeedbackText = 'Welcome! Stock up on Bond Seeds, Tonics and Growth Drops.';
  let martFeedbackError = false;
  let victoryBadgeName = 'Stone Crest';
  /** The skill page of one partner lies over the Party screen; while the player is choosing it is left alone. */
  let skillsOf: string | null = null;
  let skillPanel: SkillPanel | null = null;
  let choosing = false;

  const cleanup3D = () => {
    if (starterPreview) {
      starterPreview.dispose();
      starterPreview = null;
    }
    if (badgePreview) {
      badgePreview.dispose();
      badgePreview = null;
    }
  };

  const hideAll = () => {
    cleanup3D();
    skillsOf = null;
    skillPanel = null;
    choosing = false;
    activeModal = null;
    host.classList.add('hidden');
    host.replaceChildren();
  };

  const closeAndNotify = (notifyCallback: boolean) => {
    const wasVictory = activeModal === 'victory';
    hideAll();
    if (notifyCallback) {
      if (wasVictory) {
        callbacks.onContinueAfterVictory();
      } else {
        callbacks.onCloseOverlay();
      }
    }
  };

  // Click on dark backdrop closes Party/Dex/Mart/Starter (not Victory, so user sees button)
  host.addEventListener('click', (e) => {
    if (e.target === host && activeModal && activeModal !== 'victory') {
      audio.playSfx('ui-cancel');
      closeAndNotify(true);
    }
  });

  /* ======================================================================
     1. INTERACTIVE 3D STARTER SELECTOR MODAL
     ====================================================================== */
  let starterTabsContainer: HTMLDivElement | null = null;
  let starterInfoContainer: HTMLDivElement | null = null;
  let starterConfirmBtn: HTMLButtonElement | null = null;

  const updateStarterView = () => {
    const sp = getSpecies(selectedStarterId);
    starterPreview?.setSpecies(sp.id);

    if (starterTabsContainer) {
      const buttons = starterTabsContainer.querySelectorAll<HTMLButtonElement>('button[data-species]');
      buttons.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.species === sp.id);
      });
    }

    if (starterInfoContainer) {
      starterInfoContainer.replaceChildren();

      const nameRow = el('div', 'starter-name-row');
      const leftIdent = el('div');
      leftIdent.append(
        el('h2', 'starter-name', sp.name),
        el('div', 'starter-species-title', `${formatDexNumber(sp.dexNumber)} • ${sp.title}`)
      );
      nameRow.append(leftIdent, createTypePillsRow(sp.type, sp.secondaryType));

      const lore = el('p', 'starter-lore', sp.description);
      const stats = buildStatBars(sp);

      const movesRow = el('div', 'starter-moves-row');
      const lv5Moves = sp.learnset.filter((entry) => entry.level <= 5);
      for (const entry of lv5Moves) {
        const m = getMove(entry.moveId);
        const chip = el('span', 'move-chip');
        const dot = el('span', 'move-dot');
        dot.style.backgroundColor = TYPE_COLORS[m.type];
        chip.append(dot, el('span', '', m.name));
        movesRow.appendChild(chip);
      }

      starterInfoContainer.append(nameRow, lore, stats, movesRow);

      // The later forms stay a surprise: silhouettes only
      starterInfoContainer.appendChild(createFamilyRow(sp.id, (id) => id === sp.id));
    }

    if (starterConfirmBtn) {
      starterConfirmBtn.textContent = t(`CHOOSE ${sp.name.toUpperCase()}!`);
      starterConfirmBtn.style.background = TYPE_COLORS[sp.type];
      starterConfirmBtn.style.color = '#ffffff';
    }
  };

  const renderStarterModal = (initialSpeciesId?: string) => {
    cleanup3D();
    activeModal = 'starter';
    if (
      initialSpeciesId &&
      (STARTER_IDS as readonly string[]).includes(initialSpeciesId)
    ) {
      selectedStarterId = initialSpeciesId;
    } else if (!(STARTER_IDS as readonly string[]).includes(selectedStarterId)) {
      selectedStarterId = STARTER_IDS[0];
    }

    host.classList.remove('hidden');
    host.replaceChildren();

    const card = el('div', 'gb-panel modal-card');

    // Header
    const header = el('div', 'modal-header theme-gold');
    const titleGroup = el('div', 'modal-title-group');
    const orbSpan = el('span');
    orbSpan.innerHTML = svgCaptureOrb('#52d68a', 22);
    const titleWrap = el('div');
    titleWrap.append(
      el('h2', 'modal-title', "DR. MAREN'S STARTER TABLE"),
      el('div', 'modal-subtitle', 'Inspect each partner in 3D before making your choice!')
    );
    titleGroup.append(orbSpan, titleWrap);

    const closeBtn = el('button', 'gb-btn gb-close-btn', '✕');
    closeBtn.type = 'button';
    closeBtn.title = t('Close [ESC]');
    closeBtn.addEventListener('click', () => {
      audio.playSfx('ui-cancel');
      closeAndNotify(true);
    });
    header.append(titleGroup, closeBtn);

    // Body
    const body = el('div', 'modal-body');

    const tabs = el('div', 'starter-tabs');
    for (const id of STARTER_IDS) {
      const sp = getSpecies(id);
      const tabBtn = el('button', 'gb-btn starter-tab');
      tabBtn.type = 'button';
      tabBtn.dataset.species = id;
      tabBtn.append(el('span', '', sp.name), createTypePill(sp.type));
      tabBtn.addEventListener('click', () => {
        if (selectedStarterId !== id) {
          selectedStarterId = id;
          audio.playSfx('ui-select');
          updateStarterView();
        }
      });
      tabs.appendChild(tabBtn);
    }
    starterTabsContainer = tabs;

    const layout = el('div', 'starter-layout');

    const stageBox = el('div', 'starter-stage-box');
    const canvas = el('canvas', 'starter-preview-canvas');
    const caption = el('div', 'starter-stage-caption', 'DRAG TO ROTATE 3D MODEL');
    stageBox.append(canvas, caption, createRareMark()); // all three on this table are

    const infoPane = el('div', 'starter-info-pane');
    starterInfoContainer = infoPane;

    layout.append(stageBox, infoPane);
    body.append(tabs, layout);

    // Footer
    const footer = el('div', 'modal-footer');
    const backBtn = el('button', 'gb-btn', 'STEP BACK');
    backBtn.type = 'button';
    backBtn.addEventListener('click', () => {
      audio.playSfx('ui-cancel');
      closeAndNotify(true);
    });

    const chooseBtn = el('button', 'gb-btn');
    chooseBtn.type = 'button';
    chooseBtn.addEventListener('click', () => {
      const chosen = selectedStarterId;
      audio.playSfx('ui-confirm');
      hideAll();
      callbacks.onChooseStarter(chosen);
    });
    starterConfirmBtn = chooseBtn;

    footer.append(backBtn, chooseBtn);
    card.append(header, body, footer);
    host.appendChild(card);

    // Mount live 3D WebGL preview AFTER canvas is in DOM so clientWidth/Height are ready
    starterPreview = createStarterPreview3D(canvas, models);
    updateStarterView();
  };

  /* ======================================================================
     2. PARTY SCREEN MODAL
     ====================================================================== */
  const showSkills = (uid: string | null, choose = false) => {
    skillsOf = uid;
    choosing = choose;
    skillPanel = null;
    audio.playSfx(uid ? 'ui-select' : 'ui-cancel');
    renderPartyModal(getState());
  };

  /** The skill page instead of the roster, when one is open. */
  const renderSkills = (state: GameState): boolean => {
    const index = state.party.findIndex((m) => m.uid === skillsOf);
    const mon = state.party[index];
    if (!mon) return false;
    if (choosing) {
      if (skillPanel) return true;
      skillPanel = createSkillChooser(mon, (picks) => {
        choosing = false;
        if (picks.length) callbacks.onPickSkills(index, picks);
        renderPartyModal(getState());
      });
    } else {
      const potions = state.inventory['fresh-start'] ?? 0;
      skillPanel = createSkillBook(mon, {
        back: () => showSkills(null),
        choose: () => showSkills(mon.uid, true),
        swap: (outId, inId) => callbacks.onSwapSkill(index, outId, inId),
        reset: potions && mon.skills?.picks.some(Boolean) ? () => callbacks.onFreshStart(index) : null,
        potions,
      });
    }
    host.replaceChildren(skillPanel.element);
    return true;
  };

  const renderPartyModal = (state: GameState) => {
    cleanup3D();
    activeModal = 'party';
    host.classList.remove('hidden');
    if (skillsOf && renderSkills(state)) return;
    host.replaceChildren();

    const card = el('div', 'gb-panel modal-card');

    const header = el('div', 'modal-header');
    const titleGroup = el('div', 'modal-title-group');
    const iconSpan = el('span');
    iconSpan.innerHTML = svgCaptureOrb('#38b864', 22);
    const titleWrap = el('div');
    titleWrap.append(
      el('h2', 'modal-title', `PARTY ROSTER (${state.party.length} / 6)`),
      el('div', 'modal-subtitle', 'Your first healthy partner walks with you and starts battles.')
    );
    titleGroup.append(iconSpan, titleWrap);

    const closeBtn = el('button', 'gb-btn gb-close-btn', '✕');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', () => {
      audio.playSfx('ui-cancel');
      closeAndNotify(true);
    });
    header.append(titleGroup, closeBtn);

    const body = el('div', 'modal-body');

    const bagStrip = el('div', 'party-bag-strip');
    const potionsCount = state.inventory.potion ?? 0;
    const superPotionsCount = state.inventory['super-potion'] ?? 0;
    const dropCount = state.inventory['growth-drop'] ?? 0;
    const elixirCount = state.inventory['growth-elixir'] ?? 0;
    const leftBag = el(
      'span',
      '',
      `FIELD MEDICINE: Berry Tonic ×${potionsCount}  •  Grand Tonic ×${superPotionsCount}` +
        `  •  GROWTH: Drop ×${dropCount}  •  Elixir ×${elixirCount}`
    );
    const rightBox = el('button', 'gb-btn gb-btn-sm gb-btn-blue', `BOX (${state.storage.length})`);
    const box = el('section', 'storage-list');
    box.append(el('strong', '', 'STORAGE BOX'));
    if (!state.storage.length) box.append(el('span', '', 'Use STORE on a party member. New catches also come here when your party is full.'));
    state.storage.forEach((mon, index) => {
      const sp = getSpecies(mon.speciesId);
      const row = el('div', 'storage-row');
      const who = el('strong', '', `${mon.nickname ?? sp.name} · Lv.${mon.level} · HP ${mon.currentHp}/${mon.maxHp}`);
      if (isRareFamily(sp.id)) who.append(createRareMark());
      row.append(createSpeciesMedallion(sp), who);
      const slot = el('select');
      slot.setAttribute('aria-label', t(`Party slot for ${sp.name}`));
      if (state.party.length < 6) slot.add(new Option(t('Add to party'), 'add'));
      state.party.forEach((other, i) => {
        const option = new Option(t(`Swap with #${i + 1} ${other.nickname ?? getSpecies(other.speciesId).name}`), String(i));
        option.disabled = !mon.currentHp && !state.party.some((p, j) => j !== i && p.currentHp > 0);
        slot.add(option);
      });
      const move = el('button', 'gb-btn gb-btn-sm gb-btn-green', 'MOVE');
      move.onclick = () => callbacks.onTransfer(slot.value === 'add' ? null : Number(slot.value), index);
      row.append(slot, move);
      box.append(row);
    });
    rightBox.onclick = () => box.scrollIntoView({ block: 'start' });
    bagStrip.append(leftBag, rightBox);
    body.appendChild(bagStrip);

    if (state.party.length === 0) {
      body.appendChild(
        el(
          'div',
          'empty-state-box',
          "Your party is empty! Visit Dr. Maren's Lab table in Willowbrook to pick your first partner!"
        )
      );
    } else {
      const grid = el('div', 'party-grid');

      state.party.forEach((mon, idx) => {
        const sp = getSpecies(mon.speciesId);
        const elements = elementsOf(mon);
        const isLead = idx === 0;
        const isFainted = mon.currentHp <= 0;
        const needsHeal = mon.currentHp > 0 && mon.currentHp < mon.maxHp;

        const monCard = el(
          'div',
          `party-card ${isLead ? 'is-lead' : ''} ${isFainted ? 'is-fainted' : ''}`.trim()
        );

        const top = el('div', 'party-card-top');
        top.appendChild(createSpeciesMedallion(sp));

        const ident = el('div', 'party-card-ident');
        const nameRow = el('div', 'party-card-name-row');
        nameRow.append(
          el('span', 'party-card-name', mon.nickname ?? sp.name),
          isLead
            ? el('span', 'lead-ribbon', 'LEAD')
            : el('span', 'battle-mon-lv', `#${idx + 1}`)
        );

        const subRow = el('div', 'party-card-name-row');
        subRow.style.marginTop = '4px';
        const pills = createTypePillsRow(elements.type, elements.second);
        if (isRareFamily(sp.id)) pills.append(createRareMark());
        subRow.append(
          pills,
          el('span', 'battle-mon-lv', `Lv.${mon.level}`)
        );
        ident.append(nameRow, subRow);
        top.appendChild(ident);

        const hpBar = createHpBarWidget();
        hpBar.set(mon.currentHp, mon.maxHp);

        const xpBar = createXpBarWidget();
        xpBar.set(mon.xp, mon.nextLevelXp);

        // Where this partner stands in its family
        const family = getEvolutionFamily(sp.id);
        const stageNo = family.findIndex((f) => f.id === sp.id) + 1;
        let growthText = '';
        if (sp.evolvesTo && sp.evolveLevel) {
          const next = getSpecies(sp.evolvesTo);
          const nextName = state.seenSpecies.includes(next.id) || state.caughtSpecies.includes(next.id) ? next.name : '???';
          growthText =
            mon.level >= sp.evolveLevel
              ? `Ready to evolve into ${nextName} after its next battle!`
              : `Stage ${stageNo} of ${family.length} · evolves into ${nextName} at Lv.${sp.evolveLevel}`;
        } else if (family.length > 1) {
          growthText = `Stage ${stageNo} of ${family.length} · final form`;
        }
        const growth = el('div', `party-growth ${sp.evolveLevel && mon.level >= sp.evolveLevel ? 'is-ready' : ''}`.trim(), growthText);

        const statsLine = el('div', 'party-stats-mini');
        statsLine.append(
          el('span', '', `HP ${mon.currentHp}/${mon.maxHp}`),
          el('span', '', `ATK ${mon.stats.atk}`),
          el('span', '', `DEF ${mon.stats.def}`),
          el('span', '', `SPD ${mon.stats.spd}`)
        );

        const movesRow = el('div', 'starter-moves-row');
        const known = skillMoves(mon);
        for (const def of known.length ? known : mon.moves.map((m) => getMove(m.moveId))) {
          const chip = el('span', 'move-chip');
          const dot = el('span', 'move-dot');
          dot.style.backgroundColor = TYPE_COLORS[def.type];
          chip.append(dot, el('span', '', def.name));
          movesRow.appendChild(chip);
        }

        const actions = el('div', 'party-card-actions');

        if (treeOf(mon.speciesId)) {
          const waiting = openPicks(mon).length;
          const skillsBtn = el('button', `gb-btn gb-btn-sm skill-open${waiting ? ' is-waiting' : ''}`, waiting ? `CHOOSE SKILLS (${waiting})` : 'SKILLS');
          skillsBtn.type = 'button';
          skillsBtn.addEventListener('click', () => showSkills(mon.uid, waiting > 0));
          actions.appendChild(skillsBtn);
        }

        if (!isLead) {
          const leadBtn = el('button', 'gb-btn gb-btn-sm gb-btn-primary', 'SET LEAD');
          leadBtn.type = 'button';
          leadBtn.addEventListener('click', () => {
            audio.playSfx('ui-confirm');
            callbacks.onSwapParty(0, idx);
          });
          actions.appendChild(leadBtn);
        }

        const potBtn = el(
          'button',
          'gb-btn gb-btn-sm gb-btn-green',
          'USE BERRY TONIC (+25)'
        );
        potBtn.type = 'button';
        potBtn.disabled = !(potionsCount > 0 && needsHeal);
        potBtn.addEventListener('click', () => {
          audio.playSfx('ui-confirm');
          callbacks.onUseFieldPotion('potion', idx);
        });
        actions.appendChild(potBtn);

        const superBtn = el(
          'button',
          'gb-btn gb-btn-sm gb-btn-blue',
          'USE GRAND TONIC (+60)'
        );
        superBtn.type = 'button';
        superBtn.disabled = !(superPotionsCount > 0 && needsHeal);
        superBtn.addEventListener('click', () => {
          audio.playSfx('ui-confirm');
          callbacks.onUseFieldPotion('super-potion', idx);
        });
        actions.appendChild(superBtn);

        // Growth items only show once the player owns some
        const growthItems: Array<[ItemId, number, string]> = [
          ['growth-drop', dropCount, 'GROWTH DROP (+1 LV)'],
          ['growth-elixir', elixirCount, 'GROWTH ELIXIR (+5 LV)'],
        ];
        for (const [gid, count, text] of growthItems) {
          if (count <= 0) continue;
          const gBtn = el('button', 'gb-btn gb-btn-sm gb-btn-gold', `${text} ×${count}`);
          gBtn.type = 'button';
          gBtn.disabled = mon.level >= 50;
          gBtn.addEventListener('click', () => {
            audio.playSfx('ui-confirm');
            callbacks.onUseFieldPotion(gid, idx);
          });
          actions.appendChild(gBtn);
        }
        const store = el('button', 'gb-btn gb-btn-sm', 'STORE');
        store.disabled = !state.party.some((p, j) => j !== idx && p.currentHp > 0);
        store.title = t(store.disabled ? 'Keep one healthy partner in your party' : 'Move to the storage box');
        store.onclick = () => callbacks.onTransfer(idx, null);
        actions.appendChild(store);

        monCard.append(top, hpBar.root, xpBar.root, statsLine, movesRow);
        if (growthText) monCard.appendChild(growth);
        monCard.appendChild(actions);
        grid.appendChild(monCard);
      });

      body.appendChild(grid);
    }
    body.append(box);

    const footer = el('div', 'modal-footer');
    footer.appendChild(
      el('span', 'modal-subtitle', 'Press [ESC] or [P] to return to the valley')
    );
    const doneBtn = el('button', 'gb-btn', 'CLOSE');
    doneBtn.type = 'button';
    doneBtn.addEventListener('click', () => {
      audio.playSfx('ui-cancel');
      closeAndNotify(true);
    });
    footer.appendChild(doneBtn);

    card.append(header, body, footer);
    host.appendChild(card);
  };

  /* ======================================================================
     3. CREATURE-DEX MODAL (All 14 Species #001–#014)
     ====================================================================== */
  const renderDexModal = (state: GameState) => {
    cleanup3D();
    activeModal = 'dex';
    host.classList.remove('hidden');
    host.replaceChildren();

    const seenSet = new Set(state.seenSpecies);
    const caughtSet = new Set(state.caughtSpecies);
    const total = CREATURE_LIST.length;

    const card = el('div', 'gb-panel modal-card');

    const header = el('div', 'modal-header theme-green');
    const titleGroup = el('div', 'modal-title-group');
    const orbSpan = el('span');
    orbSpan.innerHTML = svgCaptureOrb('#ffffff', 22);
    const titleWrap = el('div');
    titleWrap.append(
      el('h2', 'modal-title', 'FIELD GUIDE'),
      el('div', 'modal-subtitle', caughtSet.size === total ? 'Collection complete! Every species recorded.' : 'Select any entry for a field hint.')
    );
    titleGroup.append(orbSpan, titleWrap);

    const closeBtn = el('button', 'gb-btn gb-close-btn', '✕');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', () => {
      audio.playSfx('ui-cancel');
      closeAndNotify(true);
    });
    header.append(titleGroup, closeBtn);

    const body = el('div', 'modal-body');

    const progressWrap = el('div', 'dex-progress-bar-wrap');
    const track = el('div', 'dex-progress-track');
    const fill = el('div', 'dex-progress-fill');
    fill.style.width = `${Math.round((caughtSet.size / total) * 100)}%`;
    track.appendChild(fill);
    progressWrap.append(
      el('span', '', `SEEN: ${seenSet.size}/${total}`),
      track,
      el('span', '', `CAUGHT: ${caughtSet.size}/${total}`)
    );
    body.appendChild(progressWrap);

    const layout = el('div', 'dex-layout');
    const grid = el('div', 'dex-grid');
    const detailPanel = el('div', 'dex-detail-panel');

    const renderDetail = (sp: CreatureSpecies) => {
      detailPanel.replaceChildren();
      const caught = caughtSet.has(sp.id);
      const seen = seenSet.has(sp.id) || caught;

      const head = el('div', 'dex-detail-head');
      head.appendChild(createSpeciesMedallion(sp, 'dex-detail-medallion', !seen));

      const headInfo = el('div');
      const statusCls = caught ? 'caught' : seen ? 'seen' : 'unseen';
      const statusTxt = caught ? 'CAUGHT' : seen ? 'SEEN' : 'UNSEEN';
      const statusBadge = el('span', `dex-status-tag ${statusCls}`);
      if (caught) {
        const icon = el('span');
        icon.innerHTML = svgCaptureOrb('#52d68a', 12);
        statusBadge.append(icon, el('span', '', statusTxt));
      } else {
        statusBadge.textContent = t(statusTxt);
      }

      const marks = el('div', 'dex-marks');
      marks.append(statusBadge);
      if (seen && isRareFamily(sp.id)) marks.append(createRareMark());
      headInfo.append(
        el('div', 'dex-num', formatDexNumber(sp.dexNumber)),
        el('div', 'starter-name', seen ? sp.name : '???'),
        marks
      );
      head.appendChild(headInfo);
      detailPanel.appendChild(head);
      detailPanel.appendChild(el('div', 'evo-note', habitat(sp.id, state.badges)));
      if (!seen) return;

      const metaRow = el('div', 'starter-name-row');
      metaRow.append(
        el('span', 'starter-species-title', sp.title),
        createTypePillsRow(sp.type, sp.secondaryType)
      );
      detailPanel.appendChild(metaRow);
      detailPanel.appendChild(el('p', 'starter-lore', sp.description));
      detailPanel.appendChild(buildStatBars(sp));

      detailPanel.appendChild(el('div', 'family-title', 'FAMILY'));
      detailPanel.appendChild(
        createFamilyRow(sp.id, (id) => seenSet.has(id) || caughtSet.has(id), (id) => {
          if (id === sp.id) return;
          selectedDexId = id;
          audio.playSfx('ui-select');
          grid.querySelectorAll<HTMLElement>('.dex-cell').forEach((n) => {
            n.classList.toggle('selected', n.dataset.species === id);
            if (n.dataset.species === id) n.scrollIntoView({ block: 'nearest' });
          });
          renderDetail(getSpecies(id));
        })
      );
    };

    for (const sp of CREATURE_LIST) {
      const caught = caughtSet.has(sp.id);
      const seen = seenSet.has(sp.id) || caught;

      const cell = el(
        'button',
        `dex-cell ${!seen ? 'unseen' : ''} ${sp.id === selectedDexId ? 'selected' : ''}`.trim()
      );
      cell.type = 'button';
      cell.dataset.species = sp.id;

      cell.appendChild(createSpeciesMedallion(sp, 'dex-cell-orb', !seen));

      const info = el('div', 'dex-cell-info');
      const number = el('div', 'dex-num', formatDexNumber(sp.dexNumber));
      if (seen && isRareFamily(sp.id)) number.append(createRareMark(true));
      info.append(number, el('div', 'dex-name', seen ? sp.name : '???'));
      cell.appendChild(info);

      if (caught) {
        const caughtIcon = el('span', 'caught-orb-badge');
        caughtIcon.innerHTML = svgCaptureOrb('#52d68a', 16);
        caughtIcon.title = t('Caught');
        cell.appendChild(caughtIcon);
      }

      cell.addEventListener('click', () => {
        selectedDexId = sp.id;
        audio.playSfx('ui-select');
        grid.querySelectorAll('.dex-cell').forEach((n) => n.classList.remove('selected'));
        cell.classList.add('selected');
        renderDetail(sp);
      });

      grid.appendChild(cell);
    }

    renderDetail(getSpecies(selectedDexId));
    layout.append(grid, detailPanel);
    body.appendChild(layout);

    const footer = el('div', 'modal-footer');
    footer.appendChild(
      el('span', 'modal-subtitle', `Bond with all ${CREATURE_LIST.length} creatures to complete the Field Guide!`)
    );
    const doneBtn = el('button', 'gb-btn', 'CLOSE');
    doneBtn.type = 'button';
    doneBtn.addEventListener('click', () => {
      audio.playSfx('ui-cancel');
      closeAndNotify(true);
    });
    footer.appendChild(doneBtn);

    card.append(header, body, footer);
    host.appendChild(card);
  };

  /* ======================================================================
     4. POCKET MART MODAL
     ====================================================================== */
  const renderQuestsModal = (state: GameState) => {
    cleanup3D();
    activeModal = 'quests';
    host.classList.remove('hidden');
    host.replaceChildren();

    const card = el('div', 'gb-panel modal-card mart-card quest-card');
    const header = el('div', 'modal-header theme-blue');
    const titleGroup = el('div', 'modal-title-group');
    const titleWrap = el('div');
    const doneCount = QUESTS.filter((q) => questStatus(q, state) === 'done').length;
    titleWrap.append(el('h2', 'modal-title', 'QUESTS'), el('div', 'modal-subtitle', `Errands from people around the valley • ${doneCount} / ${QUESTS.length} done`));
    titleGroup.appendChild(titleWrap);
    const closeBtn = el('button', 'gb-btn gb-close-btn', '✕');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', () => {
      audio.playSfx('ui-cancel');
      closeAndNotify(true);
    });
    header.append(titleGroup, closeBtn);

    const body = el('div', 'modal-body');
    const list = el('div', 'mart-list quest-list');
    const order: Record<QuestStatus, number> = { ready: 0, active: 1, available: 2, done: 3, locked: 4 };
    const label: Record<QuestStatus, string> = { ready: 'REWARD WAITING', active: 'IN PROGRESS', available: 'NEW', done: 'DONE', locked: '' };
    const shown = QUESTS.filter((q) => questStatus(q, state) !== 'locked').sort((a, b) => order[questStatus(a, state)] - order[questStatus(b, state)]);
    for (const q of shown) {
      const status = questStatus(q, state);
      const giver = WORLD_LAYOUT.npcs.find((n) => n.id === q.giverId)?.name ?? 'Someone';
      const row = el('div', `mart-row quest-row is-${status}`);
      const infoCol = el('div');
      const headLine = el('div', 'mart-item-head');
      headLine.append(el('span', 'mart-item-name', q.title), el('span', 'mart-owned-badge quest-status', label[status]));
      let detail: string;
      if (status === 'available') detail = `Talk to ${giver} in ${q.place} to take this quest.`;
      else if (status === 'ready') detail = `${q.summary} Done! Return to ${giver} in ${q.place} for your reward.`;
      else if (status === 'done') detail = q.summary;
      else detail = `${q.summary} From ${giver}, ${q.place}.`;
      infoCol.append(headLine, el('p', 'mart-item-desc', detail));
      const sideCol = el('div', 'mart-buy-col');
      if (status === 'active' || status === 'ready') {
        const p = questProgress(q, state);
        const bar = el('div', 'quest-bar');
        const fill = el('div', 'quest-bar-fill');
        fill.style.width = `${Math.round((p.have / p.need) * 100)}%`;
        bar.appendChild(fill);
        const count = el('span', 'mart-price', `${p.have} / ${p.need}`);
        count.dir = 'ltr'; // done / needed, also between Hebrew words
        sideCol.append(count, bar);
      } else {
        sideCol.append(el('span', 'mart-price quest-reward', status === 'done' ? '✓' : `${q.reward.coins} G`));
      }
      row.append(infoCol, sideCol);
      list.appendChild(row);
    }
    const hidden = QUESTS.length - shown.length;
    if (hidden > 0) list.appendChild(el('p', 'mart-item-desc quest-more', `${hidden} more ${hidden === 1 ? 'quest opens' : 'quests open'} as your journey goes on. Look for people with a green beacon over their heads.`));
    if (!shown.length) list.appendChild(el('p', 'mart-item-desc', 'No quests yet. Choose a partner, then talk to people around the valley.'));
    body.appendChild(list);

    const footer = el('div', 'modal-footer');
    footer.appendChild(el('span', 'modal-subtitle', 'Progress counts everything you have already done.'));
    const leaveBtn = el('button', 'gb-btn', 'CLOSE');
    leaveBtn.type = 'button';
    leaveBtn.addEventListener('click', () => {
      audio.playSfx('ui-cancel');
      closeAndNotify(true);
    });
    footer.appendChild(leaveBtn);
    card.append(header, body, footer);
    host.appendChild(card);
  };

  const renderSettingsModal = (content: HTMLElement) => {
    cleanup3D();
    activeModal = 'settings';
    host.classList.remove('hidden');
    const card = el('div', 'gb-panel modal-card settings-card');
    const header = el('div', 'modal-header theme-blue');
    const closeBtn = el('button', 'gb-btn gb-close-btn', '✕');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', () => {
      audio.playSfx('ui-cancel');
      closeAndNotify(true);
    });
    header.append(el('h2', 'modal-title', 'Settings'), closeBtn);
    const body = el('div', 'modal-body');
    body.append(content);
    card.append(header, body);
    host.replaceChildren(card);
  };

  const renderMartModal = (state: GameState) => {
    cleanup3D();
    activeModal = 'mart';
    host.classList.remove('hidden');
    host.replaceChildren();

    const card = el('div', 'gb-panel modal-card mart-card');

    const header = el('div', 'modal-header theme-blue');
    const titleGroup = el('div', 'modal-title-group');
    const titleWrap = el('div');
    titleWrap.append(
      el('h2', 'modal-title', 'TRAIL SHOP'),
      el('div', 'modal-subtitle', 'Crossroads Town Supply Counter')
    );
    titleGroup.appendChild(titleWrap);

    const rightHead = el('div', 'modal-title-group');
    const coinsPill = el('div', 'mart-coins-pill');
    const coinSvg = el('span');
    coinSvg.innerHTML = svgCoin(16);
    coinsPill.append(coinSvg, el('span', '', `${state.coins} G`));

    const closeBtn = el('button', 'gb-btn gb-close-btn', '✕');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', () => {
      audio.playSfx('ui-cancel');
      closeAndNotify(true);
    });
    rightHead.append(coinsPill, closeBtn);
    header.append(titleGroup, rightHead);

    const body = el('div', 'modal-body');

    const feedback = el(
      'div',
      `mart-feedback ${martFeedbackError ? 'is-error' : ''}`.trim(),
      martFeedbackText
    );
    body.appendChild(feedback);

    const list = el('div', 'mart-list');
    for (const item of ITEM_LIST) {
      const owned = state.inventory[item.id] ?? 0;
      const canAfford = state.coins >= item.price;

      const row = el('div', 'mart-row');

      const iconBox = el('div', 'mart-icon-box');
      iconBox.innerHTML = svgItemIcon(item, 26);

      const infoCol = el('div');
      const headLine = el('div', 'mart-item-head');
      headLine.append(
        el('span', 'mart-item-name', item.name),
        el('span', 'mart-owned-badge', `OWNED: ${owned}`)
      );
      infoCol.append(headLine, el('p', 'mart-item-desc', item.description));

      const buyCol = el('div', 'mart-buy-col');
      buyCol.appendChild(el('span', 'mart-price', `${item.price} G`));

      const buyBtn = el('button', 'gb-btn gb-btn-sm gb-btn-blue', 'BUY');
      buyBtn.type = 'button';
      buyBtn.disabled = !canAfford;
      buyBtn.addEventListener('click', () => {
        const ok = callbacks.onBuyItem(item.id);
        if (ok) {
          audio.playSfx('coin');
          martFeedbackText = `Purchased 1x ${item.name}! Thank you!`;
          martFeedbackError = false;
        } else {
          audio.playSfx('ui-cancel');
          martFeedbackText = `Not enough coins for ${item.name}!`;
          martFeedbackError = true;
        }
        if (activeModal === 'mart') {
          renderMartModal(getState());
        }
      });
      buyCol.appendChild(buyBtn);

      row.append(iconBox, infoCol, buyCol);
      list.appendChild(row);
    }

    body.appendChild(list);

    const footer = el('div', 'modal-footer');
    footer.appendChild(
      el('span', 'modal-subtitle', 'Tip: Earn extra Coins by defeating Trainers!')
    );
    const leaveBtn = el('button', 'gb-btn', 'LEAVE SHOP');
    leaveBtn.type = 'button';
    leaveBtn.addEventListener('click', () => {
      audio.playSfx('ui-cancel');
      closeAndNotify(true);
    });
    footer.appendChild(leaveBtn);

    card.append(header, body, footer);
    host.appendChild(card);
  };

  /* ======================================================================
     5. GYM BADGE VICTORY MODAL (Live Spinning 3D Stone Crest!)
     ====================================================================== */
  const renderVictoryModal = (badgeName: string, state: GameState) => {
    cleanup3D();
    activeModal = 'victory';
    victoryBadgeName = badgeName;
    host.classList.remove('hidden');
    host.replaceChildren();

    const card = el('div', 'gb-panel modal-card victory-card');

    const header = el('div', 'modal-header theme-gold');
    const titleGroup = el('div', 'modal-title-group');
    const badgeSvg = el('span');
    badgeSvg.innerHTML = svgBadge(true, 24);
    const titleWrap = el('div');
    const isEnding = badgeName === 'Valley Champion';
    const isCup = badgeName === CUP_NAME;
    const cupWins = state.cupWins ?? 0;
    const crestText: Record<string, { warden: string; next: string }> = {
      'Stone Crest': { warden: 'Warden Tessa', next: 'The Lakeshore Trail east of Crossroads is open!' },
      'Tide Crest': { warden: 'Warden Nilo', next: 'Ember Pass, north of Tidewater Town, is open!' },
      'Ember Crest': { warden: 'Warden Sol', next: 'All three crests! Climb the stairs north of Ember Hall to Cloud Summit. The boardwalk north of Sunlit Forest is open too, and Nima in Crossroads Town will take you to the desert.' },
      'Storm Crest': { warden: 'Warden Vesna', next: 'The fourth crest! Few travelers have ever carried all four.' },
      'Frost Crest': { warden: 'Warden Isolde', next: 'The fifth crest, carried off Frostveil Isle for the very first time!' },
      'Sun Crest': { warden: 'Warden Azhar', next: 'The Sun Crest of the desert! They will tell this story in Sunwell for years. And Skipper Lani in Tidewater Town has a boat ready for you.' },
      'Pearl Crest': { warden: 'Warden Marisol', next: 'The Pearl Crest from under the sea! In Coralhaven they are cooking for the whole village tonight. And in Sunlit Forest, Pathfinder Wren is looking for you.' },
      'Jade Crest': { warden: 'Warden Kapok', next: 'The Jade Crest of the forest! In Lianaford the drums will not stop until morning. And on Meadow Trail, Engine Driver Dot is keeping a seat for you.' },
      'Brass Crest': { warden: 'Warden Horatia', next: 'The Brass Crest of the great clock! In Tickerby all ten thousand clocks struck at the same moment, for the first time ever. And in Ember Pass, Tunnel Guide Bruna has lit her lamp for you.' },
      'Crater Crest': { warden: 'Warden Brann', next: 'The Crater Crest of the mountain! In Scoria they are ringing the great kettle, and Mount Mumble mumbled your name. Nearly your name. And at home in Willowbrook, somebody has dug a very large hole in the lawn.' },
      'Truffle Crest': { warden: 'Warden Barnaby', next: 'The Truffle Crest of the deep! In Diggleby they have opened the good pot. It is mushroom soup, but with a candle in it. And on Cloud Summit, somebody has been blowing a trumpet since this morning.' },
      'Feather Crest': { warden: 'Warden Capriola', next: 'The Feather Crest of the four winds! In Feathergate all the hats flew off at the same moment, and for the first time every single one came back. And in Mistfen Marsh, somebody has put up a very small tent with a very crooked mirror in it.' },
      'Carousel Crest': { warden: 'Warden Ottoline', next: 'The Carousel Crest of the big ring! In Stubtown they have clapped until the lamps shook. Then they swept up, and now it is starting all over again. And on Lakeshore Trail, somebody has left a book lying about that is as big as a barn door.' },
      'Quill Crest': { warden: 'Warden Prudence', next: 'The Quill Crest of the open page! In Hushwick they have been celebrating the whole night, so quietly that nobody woke up. And the next page is still empty. That one is yours. On Starfall Plateau, somebody was only looking for a potato, and has dug up a shell as big as a house.' },
      'Fossil Crest': { warden: 'Warden Dodora', next: 'The Fossil Crest of the big step! In Stillhere they are celebrating as if it were yesterday. It has been yesterday there for three hundred years, so nobody has to go home early. And in Willowbrook, right beside Dr. Maren\u2019s table, somebody is standing next to an old stump and saying "pst".' },
      'Acorn Crest': { warden: 'Warden Maple', next: 'The Acorn Crest of the First Tree! In Acornwick they wanted to throw you a feast, with everything they have buried. They are still looking for it. And the first partner you ever chose has seen where it comes from.' },
    };
    const info = crestText[badgeName] ?? { warden: 'the Warden', next: 'Keep exploring the valley!' };
    titleWrap.append(
      el('h2', 'modal-title', isEnding ? 'THE END' : isCup ? 'CUP WON!' : 'TRIAL CLEARED!'),
      el('div', 'modal-subtitle', 'Pocket Valley Hall of Fame')
    );
    titleGroup.append(badgeSvg, titleWrap);
    header.appendChild(titleGroup);

    const body = el('div', 'modal-body');

    const hero = el('div', 'victory-hero');
    const stageBox = el('div', 'badge-stage-box');
    const canvas = el('canvas', 'badge-preview-canvas');
    stageBox.appendChild(canvas);

    const rightCol = el('div');
    rightCol.append(
      el('h3', 'victory-headline', isEnding ? 'VALLEY CHAMPION!' : isCup ? `${CUP_NAME.toUpperCase()} WINNER!` : `EARNED THE ${badgeName.toUpperCase()}!`),
      el(
        'p',
        'victory-sub',
        isEnding
          ? 'You earned all three crests, won your final battle with Kai, and met Nimbuluma, the guardian of Pocket Valley. Thank you for playing!'
          : isCup
            ? 'Five rounds, three wardens, your rival and Champion Oriel: you beat them all at Crown Arena. The Cup carries your name!'
            : `You overcame ${info.warden} and proved the strength of your bond with your team!`
      )
    );

    const statsGrid = el('div', 'victory-stats-grid');
    const addTile = (label: string, val: string) => {
      const tile = el('div', 'victory-stat-tile');
      tile.append(
        el('div', 'victory-stat-label', label),
        el('div', 'victory-stat-val', val)
      );
      (tile.lastChild as HTMLElement).dir = 'ltr'; // "2 / 8" reads the same way in every language
      statsGrid.appendChild(tile);
    };
    if (isCup) addTile('CUP WINS', String(cupWins));
    else addTile('CRESTS', `${state.badges.length} / ${CREST_COUNT}`);
    addTile('GUIDE BONDED', `${state.caughtSpecies.length} / ${CREATURE_LIST.length}`);
    addTile('TRAINERS WON', String(new Set([...state.defeatedTrainers, ...(state.pastDefeated ?? [])]).size));
    if ((state.journey ?? 1) >= 2) addTile('JOURNEY', String(state.journey));
    addTile('PLAY TIME', formatPlayTime(state.playTimeSeconds));
    rightCol.appendChild(statsGrid);

    hero.append(stageBox, rightCol);
    body.appendChild(hero);

    body.appendChild(el('div', 'victory-team-title', 'CHAMPION TEAM'));
    const teamRow = el('div', 'victory-team-row');
    for (const mon of state.party) {
      const sp = getSpecies(mon.speciesId);
      const chip = el('div', 'victory-mon-chip');
      chip.appendChild(createSpeciesMedallion(sp, 'dex-cell-orb'));
      const info = el('div');
      info.append(
        el('div', 'dex-name', mon.nickname ?? sp.name),
        el('div', 'dex-num', `Lv.${mon.level}`)
      );
      chip.appendChild(info);
      teamRow.appendChild(chip);
    }
    body.appendChild(teamRow);

    const footer = el('div', 'modal-footer');
    footer.appendChild(
      el(
        'span',
        'modal-subtitle',
        isEnding
          ? "A new road has opened west of Cloud Summit: Starfall Plateau and the Champions' Cup!"
          : isCup
            ? 'A new season begins: every challenger returns 2 levels stronger. Defend your title!'
            : info.next
      )
    );
    const keepBtn = el('button', 'gb-btn gb-btn-primary', 'KEEP EXPLORING');
    keepBtn.type = 'button';
    keepBtn.addEventListener('click', () => {
      audio.playSfx('ui-confirm');
      closeAndNotify(true);
    });
    footer.appendChild(keepBtn);

    card.append(header, body, footer);
    host.appendChild(card);

    badgePreview = createBadgePreview3D(canvas, models, isCup ? 'cup' : 'crest');
  };

  return {
    element: host,

    getActiveModal() {
      return activeModal;
    },

    openStarterSelector(initialSpeciesId?: string) {
      renderStarterModal(initialSpeciesId);
    },

    closeStarterSelector() {
      if (activeModal === 'starter') {
        hideAll();
      }
    },

    openParty() {
      renderPartyModal(getState());
    },

    openDex() {
      const st = getState();
      // Default selection to first caught/seen creature if current selection is unseen
      if (
        !st.seenSpecies.includes(selectedDexId) &&
        !st.caughtSpecies.includes(selectedDexId)
      ) {
        const firstKnown = st.caughtSpecies[0] ?? st.seenSpecies[0];
        if (firstKnown) selectedDexId = firstKnown;
      }
      renderDexModal(st);
    },

    openQuests() {
      renderQuestsModal(getState());
    },

    openSettings(content: HTMLElement) {
      renderSettingsModal(content);
    },

    openMart() {
      martFeedbackText = 'Welcome! Stock up on Bond Seeds, Tonics and Growth Drops.';
      martFeedbackError = false;
      renderMartModal(getState());
    },

    showGymVictory(badgeName: string) {
      renderVictoryModal(badgeName, getState());
    },

    closeCurrent(notifyCallback: boolean) {
      if (activeModal !== null) {
        closeAndNotify(notifyCallback);
      }
    },

    refresh(state: GameState) {
      if (activeModal === 'party') {
        renderPartyModal(state);
      } else if (activeModal === 'dex') {
        renderDexModal(state);
      } else if (activeModal === 'mart') {
        renderMartModal(state);
      } else if (activeModal === 'quests') {
        renderQuestsModal(state);
      } else if (activeModal === 'victory' && victoryBadgeName) {
        // Avoid re-creating 3D badge WebGL renderer on incidental state ticks
      }
    },

    handleKeyDown(e: KeyboardEvent): boolean {
      if (!activeModal) return false;

      if (activeModal === 'starter') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          const idx = STARTER_IDS.indexOf(
            selectedStarterId as (typeof STARTER_IDS)[number]
          );
          selectedStarterId =
            STARTER_IDS[(idx - 1 + STARTER_IDS.length) % STARTER_IDS.length];
          audio.playSfx('ui-select');
          updateStarterView();
          return true;
        }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          const idx = STARTER_IDS.indexOf(
            selectedStarterId as (typeof STARTER_IDS)[number]
          );
          selectedStarterId = STARTER_IDS[(idx + 1) % STARTER_IDS.length];
          audio.playSfx('ui-select');
          updateStarterView();
          return true;
        }
        if (e.code === 'Enter') {
          e.preventDefault();
          const chosen = selectedStarterId;
          audio.playSfx('ui-confirm');
          hideAll();
          callbacks.onChooseStarter(chosen);
          return true;
        }
        if (e.code === 'Escape') {
          e.preventDefault();
          audio.playSfx('ui-cancel');
          closeAndNotify(true);
          return true;
        }
        return false;
      }

      if (activeModal === 'victory') {
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') {
          e.preventDefault();
          audio.playSfx('ui-confirm');
          closeAndNotify(true);
          return true;
        }
        return false;
      }

      if (activeModal === 'party' && skillsOf && skillPanel?.key(e)) {
        e.preventDefault();
        return true;
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        audio.playSfx('ui-cancel');
        closeAndNotify(true);
        return true;
      }

      if (activeModal === 'party' && e.code === 'KeyP') {
        e.preventDefault();
        audio.playSfx('ui-cancel');
        closeAndNotify(true);
        return true;
      }

      if (activeModal === 'dex' && e.code === 'KeyX') {
        e.preventDefault();
        audio.playSfx('ui-cancel');
        closeAndNotify(true);
        return true;
      }

      return false;
    },

    dispose() {
      hideAll();
      host.remove();
    },
  };
}

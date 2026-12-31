import { getEvolutionFamily } from '../data/creatures';
import { TYPE_COLORS, TYPE_LABELS } from '../data/typesChart';
import { t } from '../i18n';
import { creaturePortrait } from '../assets/portraits';
import type {
  AudioEngineAPI,
  CreatureSpecies,
  ElementType,
  ItemDefinition,
} from '../types/game';

/** Create an HTML element with optional className and textContent */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = t(text); // everything the panels say is translated here
  return node;
}

export function hexNumToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export function formatDexNumber(num: number): string {
  return `#${String(num).padStart(3, '0')}`;
}

export function formatPlayTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function hpRatio(current: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(1, current / max));
}

export function hpTierClass(ratio: number): 'hp-high' | 'hp-mid' | 'hp-low' {
  if (ratio > 0.5) return 'hp-high';
  if (ratio >= 0.2) return 'hp-mid';
  return 'hp-low';
}

export function createTypePill(type: ElementType): HTMLSpanElement {
  const pill = el('span', 'type-pill', TYPE_LABELS[type]);
  pill.style.backgroundColor = TYPE_COLORS[type];
  return pill;
}

export function createTypePillsRow(
  primary: ElementType,
  secondary?: ElementType
): HTMLSpanElement {
  const row = el('span', 'type-pills-row');
  row.appendChild(createTypePill(primary));
  if (secondary) {
    row.appendChild(createTypePill(secondary));
  }
  return row;
}

/** Round species badge: the creature's rendered portrait on a soft tint of its own colour. */
export function createSpeciesMedallion(
  species: CreatureSpecies,
  extraClass = '',
  silhouette = false
): HTMLDivElement {
  const node = el(
    'div',
    `species-medallion ${extraClass} ${silhouette ? 'silhouette' : ''}`.trim()
  );
  const portrait = creaturePortrait(species.id);
  if (!silhouette) {
    const p1 = hexNumToCss(species.palette.primary);
    node.style.background = `radial-gradient(circle at 50% 30%, #ffffff 0%, color-mix(in srgb, ${p1} 34%, #ffffff) 62%, color-mix(in srgb, ${p1} 62%, #c9d3e2) 100%)`;
  }
  if (portrait) {
    const img = document.createElement('img');
    img.src = portrait;
    img.alt = t(silhouette ? 'Unknown creature' : species.name);
    img.draggable = false;
    node.appendChild(img);
  } else {
    node.textContent = silhouette ? '???' : species.name.slice(0, 2).toUpperCase();
  }
  return node;
}

/** Create a classic HP bar widget with an updater handle */
export interface HpBarWidget {
  root: HTMLDivElement;
  fill: HTMLDivElement;
  set(current: number, max: number): void;
}

export function createHpBarWidget(): HpBarWidget {
  const root = el('div', 'hp-bar-row');
  const tag = el('span', 'hp-tag', 'HP');
  const track = el('div', 'hp-track');
  const fill = el('div', 'hp-fill hp-high');
  track.appendChild(fill);
  root.append(tag, track);

  return {
    root,
    fill,
    set(current: number, max: number) {
      const r = hpRatio(current, max);
      const pct = Math.round(r * 1000) / 10;
      fill.style.width = `${pct}%`;
      fill.classList.remove('hp-high', 'hp-mid', 'hp-low');
      fill.classList.add(hpTierClass(r));
    },
  };
}

/** Create a classic blue XP bar widget */
export interface XpBarWidget {
  root: HTMLDivElement;
  fill: HTMLDivElement;
  set(xp: number, nextLevelXp: number): void;
}

export function createXpBarWidget(): XpBarWidget {
  const root = el('div', 'xp-bar-row');
  const tag = el('span', 'xp-tag', 'EXP');
  const track = el('div', 'xp-track');
  const fill = el('div', 'xp-fill');
  track.appendChild(fill);
  root.append(tag, track);

  return {
    root,
    fill,
    set(xp: number, nextLevelXp: number) {
      const r = nextLevelXp > 0 ? Math.max(0, Math.min(1, xp / nextLevelXp)) : 0;
      fill.style.width = `${Math.round(r * 1000) / 10}%`;
    },
  };
}

/* ==========================================================================
   CRISP INLINE SVG ICONS (Zero External Images)
   ========================================================================== */

export function svgCaptureOrb(color = '#52d68a', size = 18): string {
  // Bond Seed: glowing glass pod under a wooden cap with a sprout.
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 22.2 C7.2 20.6 4.6 16.8 4.6 12.6 L19.4 12.6 C19.4 16.8 16.8 20.6 12 22.2 Z" fill="${color}" stroke="#232a34" stroke-width="2"/>
    <circle cx="12" cy="15.6" r="2.3" fill="#ffffff" opacity="0.85"/>
    <path d="M3.6 12.8 C3.8 8.4 7.4 5.6 12 5.6 C16.6 5.6 20.2 8.4 20.4 12.8 Z" fill="#8a5a35" stroke="#232a34" stroke-width="2"/>
    <path d="M7 9.6 L17 9.6" stroke="#5e3b22" stroke-width="1.2"/>
    <path d="M12 5.6 L12 2.6" stroke="#232a34" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M12 3.6 C13.8 1.6 16.4 2 17 3 C15.6 4.4 13.6 4.4 12 3.6 Z" fill="#5cc96b" stroke="#232a34" stroke-width="1.1"/>
  </svg>`;
}

/** The mark of the rare ones: a small golden acorn. */
export function svgAcorn(size = 13): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 10.6 C5 16.6 8.6 19.6 12 22.6 C15.4 19.6 19 16.6 19 10.6 Z" fill="#ffc533" stroke="#6b3f0c" stroke-width="1.9" stroke-linejoin="round"/>
    <path d="M14.6 11.6 L17.9 11.6 C17.6 15.6 15.4 18 12.9 20.4 C14.6 17.4 15 14.6 14.6 11.6 Z" fill="#e0901a"/>
    <path d="M8 13 C8.1 15 8.7 16.4 9.7 17.8" stroke="#fff6cf" stroke-width="1.7" stroke-linecap="round" fill="none"/>
    <path d="M2.9 10.4 C2.9 6.2 6.9 4 12 4 C17.1 4 21.1 6.2 21.1 10.4 C21.1 11.9 20.2 12.5 18.8 12.5 L5.2 12.5 C3.8 12.5 2.9 11.9 2.9 10.4 Z" fill="#a8641f" stroke="#6b3f0c" stroke-width="1.9"/>
    <path d="M6.2 9.4 C7.4 8.2 8.8 8.2 10 9.4 C11.2 8.2 12.8 8.2 14 9.4 C15.2 8.2 16.6 8.2 17.8 9.4" stroke="#e3a653" stroke-width="1.4" stroke-linecap="round" fill="none"/>
    <path d="M12 3.8 C12 2.6 12.8 1.7 14.2 1.4" stroke="#6b3f0c" stroke-width="2.1" stroke-linecap="round" fill="none"/>
  </svg>`;
}

/** The mark beside the name of a rare one; `small` is the acorn alone, where there is no room for the word. */
export function createRareMark(small = false): HTMLSpanElement {
  const mark = el('span', `rare-mark${small ? ' is-small' : ''}`);
  mark.innerHTML = svgAcorn(small ? 14 : 13);
  if (small) mark.title = t('Rare');
  else mark.append(el('b', '', 'Rare'));
  return mark;
}

export function svgPotion(color = '#8b5cf6', size = 22): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="9" y="2.5" width="6" height="3.2" rx="1" fill="#ffe384" stroke="#232a34" stroke-width="2"/>
    <path d="M9.5 5.8 L9.5 9.2 L5.2 15.2 A4.5 4.5 0 0 0 8.8 21.5 L15.2 21.5 A4.5 4.5 0 0 0 18.8 15.2 L14.5 9.2 L14.5 5.8 Z" fill="#ffffff" stroke="#232a34" stroke-width="2" stroke-linejoin="round"/>
    <path d="M6.4 15.4 L17.6 15.4 L18.2 16.5 A3.6 3.6 0 0 1 15.1 20.4 L8.9 20.4 A3.6 3.6 0 0 1 5.8 16.5 Z" fill="${color}"/>
    <circle cx="10.2" cy="17.8" r="1.1" fill="#ffffff" opacity="0.8"/>
  </svg>`;
}

export function svgCoin(size = 15): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" fill="#f7c431" stroke="#232a34" stroke-width="2.2"/>
    <circle cx="12" cy="12" r="6" fill="none" stroke="#b9780a" stroke-width="1.8"/>
    <text x="12" y="15.5" text-anchor="middle" font-family="Courier New, monospace" font-size="10" font-weight="900" fill="#5c3900">G</text>
  </svg>`;
}

export function svgBadge(earned: boolean, size = 16): string {
  // Valley Crest: round medallion with a three-leaf mark.
  const fill = earned ? '#f7c431' : '#b7bec9';
  const face = earned ? '#2a9d8f' : '#dde2e8';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="${fill}" stroke="#232a34" stroke-width="2.2"/>
    <circle cx="12" cy="12" r="6.6" fill="${face}" stroke="#232a34" stroke-width="1.2"/>
    <path d="M12 7 C13.6 9 13.6 11 12 12 C10.4 11 10.4 9 12 7 Z M7.8 14.6 C9.6 12.8 11.4 12.6 12 12 C11.8 13.8 10 15.4 7.8 14.6 Z M16.2 14.6 C14.4 12.8 12.6 12.6 12 12 C12.2 13.8 14 15.4 16.2 14.6 Z" fill="${fill}"/>
  </svg>`;
}

export function svgItemIcon(item: ItemDefinition, size = 24): string {
  if (item.kind === 'orb') {
    return svgCaptureOrb(item.color, size);
  }
  return svgPotion(item.color, size);
}

/* ==========================================================================
   CLASSIC 45 CHARS/SEC TYPEWRITER ENGINE
   ========================================================================== */

export interface TypewriterRunOptions {
  targetEl: HTMLElement;
  caretEl: HTMLElement;
  text: string;
  audio: AudioEngineAPI;
  charsPerSec?: number;
  /** Optional auto-resolve delay (ms) after typing completes. Omit to wait for user click/Space. */
  autoAdvanceMs?: number;
}

export interface TypewriterSession {
  readonly promise: Promise<void>;
  /** Call on click / Space / Enter: completes typing immediately, or resolves if already complete. */
  handleAdvance(): void;
  /** Cancel immediately without throwing. */
  cancel(): void;
}

export function runTypewriter(options: TypewriterRunOptions): TypewriterSession {
  const {
    targetEl,
    caretEl,
    text,
    audio,
    charsPerSec = 45,
    autoAdvanceMs,
  } = options;

  let rafId: number | null = null;
  let autoTimer: number | null = null;
  let finished = false;
  let resolved = false;
  let shownCount = 0;
  let blipAccumulator = 0;
  let lastTs = 0;
  let charAccumulator = 0;

  let resolveFn: () => void = () => {};
  const promise = new Promise<void>((res) => {
    resolveFn = res;
  });

  targetEl.textContent = '';
  caretEl.classList.remove('ready');

  const cleanup = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (autoTimer !== null) {
      window.clearTimeout(autoTimer);
      autoTimer = null;
    }
  };

  const completeResolve = () => {
    if (resolved) return;
    resolved = true;
    cleanup();
    caretEl.classList.remove('ready');
    resolveFn();
  };

  const finishTyping = () => {
    if (finished) return;
    finished = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    shownCount = text.length;
    targetEl.textContent = text;
    caretEl.classList.add('ready');

    if (autoAdvanceMs !== undefined && autoAdvanceMs > 0) {
      autoTimer = window.setTimeout(() => {
        completeResolve();
      }, autoAdvanceMs);
    }
  };

  const step = (ts: number) => {
    if (resolved || finished) return;
    if (lastTs === 0) lastTs = ts;
    const dtSec = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;

    charAccumulator += dtSec * charsPerSec;
    const toAdd = Math.floor(charAccumulator);
    if (toAdd > 0) {
      charAccumulator -= toAdd;
      const nextCount = Math.min(text.length, shownCount + toAdd);
      for (let i = shownCount; i < nextCount; i++) {
        const ch = text[i];
        if (ch && ch.trim().length > 0) {
          blipAccumulator++;
          if (blipAccumulator >= 3) {
            blipAccumulator = 0;
            audio.playSfx('text-blip');
          }
        }
      }
      shownCount = nextCount;
      targetEl.textContent = text.slice(0, shownCount);
    }

    if (shownCount >= text.length) {
      finishTyping();
      return;
    }
    rafId = requestAnimationFrame(step);
  };

  if (text.length === 0) {
    finishTyping();
  } else {
    rafId = requestAnimationFrame(step);
  }

  return {
    promise,
    handleAdvance() {
      if (resolved) return;
      if (!finished) {
        finishTyping();
        audio.playSfx('ui-select');
      } else {
        audio.playSfx('ui-confirm');
        completeResolve();
      }
    },
    cancel() {
      completeResolve();
    },
  };
}

/**
 * A species' whole family in a row: stage, arrow with the level, next stage.
 * Stages the player has not met yet stay silhouettes. `onPick` makes the stages clickable.
 */
export function createFamilyRow(
  speciesId: string,
  known: (id: string) => boolean,
  onPick?: (id: string) => void
): HTMLDivElement {
  const family = getEvolutionFamily(speciesId);
  const row = el('div', 'family-row');
  if (family.length === 1) {
    row.classList.add('is-single');
    row.textContent = t('This creature does not evolve.');
    return row;
  }
  family.forEach((sp, i) => {
    if (i > 0) {
      const arrow = el('div', 'family-arrow');
      arrow.append(el('span', '', '➜'), el('small', '', `Lv ${family[i - 1].evolveLevel}`));
      row.appendChild(arrow);
    }
    const isKnown = known(sp.id);
    const cls = `family-stage ${sp.id === speciesId ? 'is-current' : ''} ${isKnown ? '' : 'is-unknown'}`.trim();
    const stage = onPick ? el('button', cls) : el('div', cls);
    if (onPick) {
      (stage as HTMLButtonElement).type = 'button';
      stage.addEventListener('click', () => onPick(sp.id));
    }
    stage.append(
      createSpeciesMedallion(sp, 'family-medallion', !isKnown),
      el('span', 'family-name', isKnown ? sp.name : '???')
    );
    row.appendChild(stage);
  });
  return row;
}

export type SkyIcon = 'sun' | 'moon' | 'cloud' | 'rain' | 'storm' | 'snow';

/** Small weather glyph for the HUD clock. */
export function svgSky(kind: SkyIcon, size = 15): string {
  const cloud = '<path d="M5 17h11a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 6.1 9.6 3.75 3.75 0 0 0 5 17z" fill="#e8eef8"/>';
  const body: Record<SkyIcon, string> = {
    sun: '<circle cx="11" cy="11" r="4.6" fill="#ffd166"/><g stroke="#ffd166" stroke-width="2" stroke-linecap="round"><path d="M11 1.5v2.4M11 18.1v2.4M1.5 11h2.4M18.1 11h2.4M4.3 4.3l1.7 1.7M16 16l1.7 1.7M4.3 17.7 6 16M16 6l1.7-1.7"/></g>',
    moon: '<path d="M15.5 14.6A7.6 7.6 0 0 1 8 3.2a8 8 0 1 0 10.6 9.6 7.5 7.5 0 0 1-3.1 1.8z" fill="#cfe0ff"/>',
    cloud,
    rain: cloud.replace('17h11', '14h11').replace('z"', 'z" transform="translate(0 -1)"') + '<g stroke="#7cc4ff" stroke-width="2" stroke-linecap="round"><path d="M7 16.5l-1 3M11 16.5l-1 3M15 16.5l-1 3"/></g>',
    storm: cloud.replace('17h11', '14h11').replace('z"', 'z" transform="translate(0 -1)"') + '<path d="M11.5 13.5 8.5 18h2.6l-1 3.5 3.6-5h-2.6l1.2-3z" fill="#ffd166"/>',
    snow: cloud.replace('17h11', '14h11').replace('z"', 'z" transform="translate(0 -1)"') + '<g fill="#ffffff"><circle cx="7" cy="18" r="1.3"/><circle cx="11" cy="19.4" r="1.3"/><circle cx="15" cy="18" r="1.3"/></g>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 22 22" aria-hidden="true">${body[kind]}</svg>`;
}

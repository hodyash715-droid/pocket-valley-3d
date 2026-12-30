import { isTouchDevice } from '../input/touch';

/**
 * Picture profile. Computers get the realistic look (physical light, sharp shadows, contact
 * shadows, a dynamic sky reflection and a filmic grade). Phones and tablets start with a light,
 * painted picture. A strong phone or an iPad can be switched to the realistic look by hand
 * ("Graphics: High" on the title screen and in the menu), with levels of its own further down.
 * `localStorage['pv-look'] = 'classic'` brings the painted picture back on a computer.
 */
const TOUCH = isTouchDevice();
const PHONE_LOOK = 'pv-phone-look';
/** Set while a phone shows the realistic picture: still there at the next visit means it did not survive. */
const PHONE_TRYING = 'pv-phone-trying';

/**
 * A phone that runs out of memory closes the page without a word. The mark stands only while the page is open
 * and in sight, so leaving the game, or the phone putting it to sleep, does not look like that.
 */
function keepWatch(store: Storage): void {
  const mark = (on: boolean): void => {
    try {
      if (on) store.setItem(PHONE_TRYING, '1');
      else store.removeItem(PHONE_TRYING);
    } catch {
      // private mode
    }
  };
  mark(document.visibilityState === 'visible');
  document.addEventListener('visibilitychange', () => mark(document.visibilityState === 'visible'));
  window.addEventListener('pagehide', () => mark(false));
  window.addEventListener('pageshow', (e) => e.persisted && mark(true));
}

function pickRealistic(): boolean {
  try {
    const store = globalThis.localStorage;
    if (!TOUCH) return store?.getItem('pv-look') !== 'classic';
    if (store?.getItem(PHONE_LOOK) !== 'high') return false;
    if (store.getItem(PHONE_TRYING)) {
      // the page was closed by the phone (out of memory): back to the light picture
      store.removeItem(PHONE_TRYING);
      store.setItem(PHONE_LOOK, 'failed');
      return false;
    }
    keepWatch(store);
    return true;
  } catch {
    return !TOUCH;
  }
}

export const REALISTIC: boolean = typeof window !== 'undefined' && pickRealistic();
/** A phone or tablet with its light, painted picture (the default there). */
export const PHONE_LIGHT: boolean = typeof window !== 'undefined' && TOUCH && !REALISTIC;
/** A phone or tablet whose player asked for the realistic picture. */
export const PHONE_HIGH: boolean = TOUCH && REALISTIC;
/** Phones and tablets wear the detailed creatures in battles only; computers wear them everywhere. */
export const DETAIL_IN_BATTLE: boolean = TOUCH;
/** Phones: set once the light picture had to give something up for speed; no detailed creatures from then on. */
export const phoneLoad = { heavy: false };

/** True once after the realistic picture had to be given up because the phone closed the page. */
export function phoneHighFailed(): boolean {
  try {
    if (globalThis.localStorage?.getItem(PHONE_LOOK) !== 'failed') return false;
    globalThis.localStorage.removeItem(PHONE_LOOK);
    return true;
  } catch {
    return false;
  }
}

/** Phones: choose the picture. The world is built for one or the other, so the page opens again; false when the phone cannot remember the choice. */
export function choosePhoneLook(high: boolean): boolean {
  try {
    const store = globalThis.localStorage;
    store.removeItem(PHONE_TRYING);
    if (high) store.setItem(PHONE_LOOK, 'high');
    else store.removeItem(PHONE_LOOK);
    return (store.getItem(PHONE_LOOK) === 'high') === high;
  } catch {
    return false;
  }
}

/** Computer picture presets, best first. High is the default, Medium on graphics built into the processor. */
export type QualityLevel = 'ultra' | 'high' | 'medium' | 'low';
export const QUALITY_ORDER: readonly QualityLevel[] = ['ultra', 'high', 'medium', 'low'];

export interface QualitySettings {
  label: string;
  /** Size of the sun's shadow map (pixels per side), and how far round the player it reaches (metres). */
  shadowMap: number;
  shadowExtent: number;
  /** Contact shadows: full or half resolution, and how many samples. */
  aoHalfRes: boolean;
  aoSamples: number;
  aoDenoise: number;
  /** Edge smoothing samples for the main picture (0 = the edges are smoothed afterwards, in the finished picture). */
  msaa: number;
  /** Highest render scale on sharp (high-DPI) screens; below 1 draws fewer pixels than the screen has. */
  maxPixelRatio: number;
  /** Haze and light shafts: march steps (0 = off, the plain distance fog stays). */
  volSteps: number;
  /** Battle depth of field: largest blur in pixels (0 = off). */
  dofBlur: number;
  /** Water mirror: render scale of the reflected world (0 = sky reflection only). */
  waterReflect: number;
  /** Shadows that people and creatures throw in the light of lamps at night: how many at most (0 = none). */
  lampShadows: number;
  /** Layers of hair on furry and feathered creatures (a multiple of four, 0 = a flat coat). */
  coatLayers: number;
  /** Rain and snow: how many drops, splashes and flakes. */
  drops: number;
  splashes: number;
  flakes: number;
  /** Wet streets mirror the houses and lamps round them. */
  wetMirror: boolean;
}

export const QUALITY_SETTINGS: Record<QualityLevel, QualitySettings> = {
  ultra: { label: 'Ultra', shadowMap: 4096, shadowExtent: 34, aoHalfRes: false, aoSamples: 16, aoDenoise: 8, msaa: 4, maxPixelRatio: 2, volSteps: 24, dofBlur: 12, waterReflect: 0.75, lampShadows: 8, coatLayers: 20, drops: 10000, splashes: 1500, flakes: 9000, wetMirror: true },
  high: { label: 'High', shadowMap: 2048, shadowExtent: 34, aoHalfRes: true, aoSamples: 10, aoDenoise: 6, msaa: 4, maxPixelRatio: 1.5, volSteps: 12, dofBlur: 9, waterReflect: 0.5, lampShadows: 6, coatLayers: 12, drops: 6500, splashes: 1000, flakes: 6500, wetMirror: true },
  medium: { label: 'Medium', shadowMap: 2048, shadowExtent: 29, aoHalfRes: true, aoSamples: 6, aoDenoise: 4, msaa: 0, maxPixelRatio: 1, volSteps: 8, dofBlur: 6, waterReflect: 0, lampShadows: 3, coatLayers: 8, drops: 3500, splashes: 500, flakes: 3500, wetMirror: false },
  low: { label: 'Low', shadowMap: 1024, shadowExtent: 24, aoHalfRes: true, aoSamples: 4, aoDenoise: 2, msaa: 0, maxPixelRatio: 0.85, volSteps: 0, dofBlur: 0, waterReflect: 0, lampShadows: 0, coatLayers: 0, drops: 1800, splashes: 220, flakes: 1600, wetMirror: false },
};

if (PHONE_HIGH) {
  // a phone draws many small pixels, so it can do with fewer samples; its memory is shared with everything else
  Object.assign(QUALITY_SETTINGS.high, { shadowMap: 2048, shadowExtent: 28, aoSamples: 6, aoDenoise: 4, msaa: 0, maxPixelRatio: 1.5, volSteps: 8, dofBlur: 6, waterReflect: 0.4, lampShadows: 2, coatLayers: 8, drops: 3000, splashes: 400, flakes: 3000, wetMirror: false });
  Object.assign(QUALITY_SETTINGS.medium, { shadowMap: 1024, shadowExtent: 24, aoSamples: 4, aoDenoise: 2, maxPixelRatio: 1.25, volSteps: 0, dofBlur: 0, waterReflect: 0.3, lampShadows: 0, coatLayers: 4, drops: 1800, splashes: 220, flakes: 1600 });
  Object.assign(QUALITY_SETTINGS.low, { maxPixelRatio: 1.25 });
}

/** True for graphics that are part of the processor and share its memory (most laptops without a card of their own). */
function builtInGraphics(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
    if (!gl) return false;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /Intel(?!.*\bArc\b)|Radeon(\(TM\))? (Vega )?(\d+ )?(\d{3}M )?Graphics|Microsoft Basic/i.test(name);
  } catch {
    return false;
  }
}

/** Where Auto begins: High, or Medium when the graphics would only stutter there before the game steps down. */
const autoStart = (): QualityLevel => (PHONE_HIGH || (REALISTIC && builtInGraphics()) ? 'medium' : 'high');

function readLevel(): QualityLevel {
  if (PHONE_HIGH) return autoStart(); // phones begin each game afresh (rendering/phonePace.ts)
  try {
    const v = globalThis.localStorage?.getItem('pv-quality') as QualityLevel | null;
    return v && v in QUALITY_SETTINGS ? v : autoStart();
  } catch {
    return autoStart();
  }
}

function readManual(): boolean {
  if (PHONE_HIGH) return false;
  try {
    const v = globalThis.localStorage?.getItem('pv-quality-manual');
    // a level saved before Auto existed was picked by hand with the old Ultra/High switch
    if (v === null || v === undefined) return globalThis.localStorage?.getItem('pv-quality') != null;
    return v === '1';
  } catch {
    return false;
  }
}

let level: QualityLevel = readLevel();
/** True once the player picked a level by hand: the game then never lowers it on its own. */
let manual = readManual();
const listeners = new Set<(s: QualitySettings, l: QualityLevel) => void>();

export function getQualityLevel(): QualityLevel {
  return level;
}

export function getQualitySettings(): QualitySettings {
  return QUALITY_SETTINGS[level];
}

/** Next lower level, or null at Low. */
export function lowerQualityLevel(l: QualityLevel = level): QualityLevel | null {
  const i = QUALITY_ORDER.indexOf(l);
  return i < QUALITY_ORDER.length - 1 ? QUALITY_ORDER[i + 1] : null;
}

/** Hand the level back to the game: it starts high and steps down by itself on a slow computer. */
export function setQualityAuto(): void {
  manual = false;
  try {
    globalThis.localStorage?.setItem('pv-quality-manual', '0');
  } catch {
    // private mode
  }
  setQualityLevel(autoStart(), false);
}

export function isQualityManual(): boolean {
  return manual;
}

/** Switch level. `byPlayer` marks a hand-picked level, which the automatic step-down respects. */
export function setQualityLevel(next: QualityLevel, byPlayer = true): void {
  if (byPlayer && !manual) {
    manual = true;
    try {
      globalThis.localStorage?.setItem('pv-quality-manual', '1');
    } catch {
      // private mode
    }
  }
  if (!byPlayer && !manual) {
    try {
      globalThis.localStorage?.setItem('pv-quality-manual', '0');
    } catch {
      // private mode
    }
  }
  if (next === level) return;
  level = next;
  try {
    globalThis.localStorage?.setItem('pv-quality', next);
  } catch {
    // private mode: the choice lasts until the page closes
  }
  for (const fn of listeners) fn(QUALITY_SETTINGS[level], level);
}

/** Calls `fn` whenever the picture level changes (by the player or the automatic step-down). */
export function onQualityChange(fn: (s: QualitySettings, l: QualityLevel) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let drawScale = 1;
/** Computers: how large the world is drawn, compared with the canvas it is shown on (1 = pixel for pixel). */
export const getDrawScale = (): number => drawScale;
export function setDrawScale(scale: number): void {
  drawScale = scale;
}

const RATIO_KEY = 'pv-draw';
/** The size a level settled at on this computer, so that the next game starts there and not with a slow minute. */
export function settledRatio(level: QualityLevel): number {
  try {
    const all = JSON.parse(globalThis.localStorage?.getItem(RATIO_KEY) ?? '{}') as Partial<Record<QualityLevel, number>>;
    const r = Number(all[level]);
    return r >= 0.5 && r <= 2 ? r : Infinity;
  } catch {
    return Infinity;
  }
}
export function rememberRatio(level: QualityLevel, ratio: number): void {
  try {
    const all = JSON.parse(globalThis.localStorage?.getItem(RATIO_KEY) ?? '{}') as Partial<Record<QualityLevel, number>>;
    all[level] = Math.round(ratio * 1000) / 1000;
    globalThis.localStorage?.setItem(RATIO_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

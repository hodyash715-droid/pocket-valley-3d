import { isTouchDevice } from '../input/touch';

/**
 * Picture profile. Computers get the realistic look (physical light, sharp shadows, contact
 * shadows, a dynamic sky reflection and a filmic grade). Phones and tablets keep the light,
 * painted picture they have always had, so their speed does not change.
 * `localStorage['pv-look'] = 'classic'` brings the painted picture back on a computer.
 */
function pickRealistic(): boolean {
  if (isTouchDevice()) return false;
  try {
    return globalThis.localStorage?.getItem('pv-look') !== 'classic';
  } catch {
    return true;
  }
}

export const REALISTIC: boolean = typeof window !== 'undefined' && pickRealistic();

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
const autoStart = (): QualityLevel => (REALISTIC && builtInGraphics() ? 'medium' : 'high');

function readLevel(): QualityLevel {
  try {
    const v = globalThis.localStorage?.getItem('pv-quality') as QualityLevel | null;
    return v && v in QUALITY_SETTINGS ? v : autoStart();
  } catch {
    return autoStart();
  }
}

function readManual(): boolean {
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

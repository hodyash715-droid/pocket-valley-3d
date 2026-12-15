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

/** Computer picture presets. High is the default: smooth on an ordinary computer. */
export type QualityLevel = 'ultra' | 'high';

export interface QualitySettings {
  label: string;
  /** Size of the sun's shadow map (pixels per side). */
  shadowMap: number;
  /** Contact shadows: full or half resolution, and how many samples. */
  aoHalfRes: boolean;
  aoSamples: number;
  aoDenoise: number;
  /** Highest render scale on sharp (high-DPI) screens. */
  maxPixelRatio: number;
}

export const QUALITY_SETTINGS: Record<QualityLevel, QualitySettings> = {
  ultra: { label: 'Ultra', shadowMap: 4096, aoHalfRes: false, aoSamples: 16, aoDenoise: 8, maxPixelRatio: 2 },
  high: { label: 'High', shadowMap: 2048, aoHalfRes: true, aoSamples: 10, aoDenoise: 6, maxPixelRatio: 1.5 },
};

function readLevel(): QualityLevel {
  try {
    const v = globalThis.localStorage?.getItem('pv-quality');
    return v === 'ultra' ? 'ultra' : 'high';
  } catch {
    return 'high';
  }
}

let level: QualityLevel = readLevel();
const listeners = new Set<(s: QualitySettings, l: QualityLevel) => void>();

export function getQualityLevel(): QualityLevel {
  return level;
}

export function getQualitySettings(): QualitySettings {
  return QUALITY_SETTINGS[level];
}

export function setQualityLevel(next: QualityLevel): void {
  if (next === level) return;
  level = next;
  try {
    globalThis.localStorage?.setItem('pv-quality', next);
  } catch {
    // private mode: the choice lasts until the page closes
  }
  for (const fn of listeners) fn(QUALITY_SETTINGS[level], level);
}

/** Calls `fn` whenever the player switches between Ultra and High. */
export function onQualityChange(fn: (s: QualitySettings, l: QualityLevel) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

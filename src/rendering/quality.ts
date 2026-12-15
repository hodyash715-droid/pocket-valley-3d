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

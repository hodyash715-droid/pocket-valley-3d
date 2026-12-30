
/*
 * Touch controls for phones and tablets: a thumb stick on the left, action buttons on the right.
 * The stick is read directly by the world (analog), the buttons press the same keys a keyboard
 * would, so every screen that listens for a key works with a thumb as well.
 */
import { t } from '../i18n';

/** Thumb stick, -1..1 on each axis; y grows towards the bottom of the screen (same as S). */
export const touchStick = { x: 0, y: 0 };

/** Deflection past this counts as running. */
export const STICK_RUN = 0.7;

export function isTouchDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return (navigator.maxTouchPoints ?? 0) > 0 && (window.matchMedia?.('(pointer: coarse)').matches ?? false);
}

const KEY_NAMES: Record<string, string> = { Space: ' ', KeyF: 'f', Escape: 'Escape' };

function sendKey(type: 'keydown' | 'keyup', code: string): void {
  window.dispatchEvent(new KeyboardEvent(type, { code, key: KEY_NAMES[code] ?? code, bubbles: true, cancelable: true }));
}
export const pressKey = (code: string): void => sendKey('keydown', code);
export const releaseKey = (code: string): void => sendKey('keyup', code);

function capture(target: HTMLElement, pointerId: number): void {
  try {
    target.setPointerCapture(pointerId);
  } catch {
    /* the pointer is already gone: the up/cancel listeners still clean up */
  }
}

/** Makes any element act like a held key: down on touch, up on release. */
export function bindKeyButton(target: HTMLElement, code: string): void {
  let held: number | null = null;
  target.addEventListener('pointerdown', (e) => {
    if (held !== null) return;
    e.preventDefault();
    e.stopPropagation();
    held = e.pointerId;
    capture(target, e.pointerId);
    target.classList.add('is-held');
    pressKey(code);
  });
  const up = (e: PointerEvent): void => {
    if (e.pointerId !== held) return;
    held = null;
    target.classList.remove('is-held');
    releaseKey(code);
  };
  target.addEventListener('pointerup', up);
  target.addEventListener('pointercancel', up);
  target.addEventListener('contextmenu', (e) => e.preventDefault());
}

export type TouchMode = 'hidden' | 'world' | 'battle' | 'talk';

export interface TouchControls {
  element: HTMLElement;
  /** Which set of controls fits the screen right now. */
  setMode(mode: TouchMode): void;
  /** Label of the main button: what a tap will do ("Talk", "Read", ...), or null for a jump. */
  setAction(label: string | null): void;
  /** Whether the seed button is offered (needs a healthy partner). */
  setSeedReady(ready: boolean): void;
  dispose(): void;
}

function div(cls: string, text = ''): HTMLDivElement {
  const node = document.createElement('div');
  node.className = cls;
  if (text) node.textContent = t(text);
  return node;
}

export function createTouchControls(): TouchControls {
  const layer = div('touch-layer');
  layer.dataset.mode = 'hidden';

  // ---- thumb stick: appears under the thumb anywhere in the lower left of the screen ----
  const zone = div('touch-stick-zone');
  const base = div('touch-stick-base');
  const knob = div('touch-stick-knob');
  base.append(knob);
  zone.append(base);
  const RADIUS = 52;
  let stickPointer: number | null = null;
  let originX = 0;
  let originY = 0;

  const placeBase = (x: number, y: number): void => {
    const box = zone.getBoundingClientRect();
    base.style.left = `${x - box.left}px`;
    base.style.top = `${y - box.top}px`;
    base.style.bottom = 'auto';
  };
  const resetStick = (): void => {
    stickPointer = null;
    touchStick.x = 0;
    touchStick.y = 0;
    knob.style.transform = '';
    base.classList.remove('is-held');
    base.style.left = '';
    base.style.top = '';
    base.style.bottom = '';
  };
  zone.addEventListener('pointerdown', (e) => {
    if (stickPointer !== null) return;
    e.preventDefault();
    e.stopPropagation();
    stickPointer = e.pointerId;
    capture(zone, e.pointerId);
    originX = e.clientX;
    originY = e.clientY;
    placeBase(originX, originY);
    base.classList.add('is-held');
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickPointer) return;
    e.preventDefault();
    let dx = e.clientX - originX;
    let dy = e.clientY - originY;
    const len = Math.hypot(dx, dy);
    if (len > RADIUS) {
      // the base trails a thumb that slides past the rim, so the stick never gets "lost"
      const over = len - RADIUS;
      originX += (dx / len) * over;
      originY += (dy / len) * over;
      placeBase(originX, originY);
      dx = (dx / len) * RADIUS;
      dy = (dy / len) * RADIUS;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const dead = 0.14;
    const amount = Math.min(1, len / RADIUS);
    const scaled = amount < dead ? 0 : (amount - dead) / (1 - dead);
    touchStick.x = len > 0 ? (dx / Math.min(len, RADIUS)) * scaled : 0;
    touchStick.y = len > 0 ? (dy / Math.min(len, RADIUS)) * scaled : 0;
  });
  const endStick = (e: PointerEvent): void => {
    if (e.pointerId === stickPointer) resetStick();
  };
  zone.addEventListener('pointerup', endStick);
  zone.addEventListener('pointercancel', endStick);
  zone.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---- action buttons ----
  const pad = div('touch-pad');
  const main = div('touch-btn touch-btn-main');
  const mainLabel = div('touch-btn-label', 'Jump');
  main.append(mainLabel);
  bindKeyButton(main, 'Space');
  const seed = div('touch-btn touch-btn-seed');
  seed.append(div('touch-btn-label', 'Seed'), div('touch-btn-sub', 'hold to aim'));
  bindKeyButton(seed, 'KeyF');
  pad.append(seed, main);

  const rotate = div('touch-rotate');
  rotate.append(div('touch-rotate-icon', '⟳'), div('', 'Turn your phone sideways to play'));

  // while someone is talking, a tap anywhere moves the conversation on
  const anywhere = div('touch-anywhere');
  anywhere.addEventListener('click', () => {
    pressKey('Space');
    releaseKey('Space');
  });

  layer.append(anywhere, zone, pad, rotate);

  const onBlur = (): void => resetStick();
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onBlur);

  return {
    element: layer,
    setMode(mode) {
      if (layer.dataset.mode === mode) return;
      layer.dataset.mode = mode;
      if (mode === 'hidden' || mode === 'talk') resetStick();
    },
    setAction(label) {
      const text = t(label ?? 'Jump');
      if (mainLabel.textContent !== text) mainLabel.textContent = text;
      main.classList.toggle('is-action', label !== null);
    },
    setSeedReady(ready) {
      seed.classList.toggle('is-off', !ready);
    },
    dispose() {
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onBlur);
      resetStick();
      layer.remove();
    },
  };
}

/**
 * Fast, multi-finger taps. A browser only turns a touch into a "click" when it is the single
 * finger on the screen, and only once that finger lifts: with one thumb on the stick, taps on
 * attack buttons were lost. Here every touch on a button is handled by itself: battle commands
 * fire the moment the finger lands, other buttons when it lifts, and the browser's own late
 * click for the same tap is dropped so nothing fires twice.
 */
function enableFastTaps(): void {
  const pending = new Map<number, { el: HTMLButtonElement; x: number; y: number; fired: boolean }>();
  let lastFire = -1e9;
  const fire = (el: HTMLButtonElement): void => {
    lastFire = performance.now();
    el.click();
  };
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType !== 'touch' || !(e.target instanceof Element)) return;
      const el = e.target.closest('button');
      if (!el || el.disabled) return;
      const instant = el.dataset.command !== undefined;
      pending.set(e.pointerId, { el, x: e.clientX, y: e.clientY, fired: instant });
      if (instant) fire(el);
    },
    true,
  );
  document.addEventListener(
    'pointerup',
    (e) => {
      const tap = pending.get(e.pointerId);
      if (!tap) return;
      pending.delete(e.pointerId);
      if (tap.fired) {
        lastFire = performance.now(); // the browser's click for this finger comes right after
        return;
      }
      if (tap.el.disabled || Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 16) return;
      const under = document.elementFromPoint(e.clientX, e.clientY);
      if (under && tap.el.contains(under)) fire(tap.el);
    },
    true,
  );
  document.addEventListener('pointercancel', (e) => pending.delete(e.pointerId), true);
  document.addEventListener(
    'click',
    (e) => {
      if (!e.isTrusted || performance.now() - lastFire > 500) return;
      // the late click may also land on the dark edge of a window this very tap opened, and close it again
      if (e.target instanceof Element && (e.target.closest('button') || e.target.matches('.modal-backdrop'))) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    },
    true,
  );
}

/** Two fingers on the game view zoom the camera, the way the mouse wheel does. */
export function bindPinchZoom(canvas: HTMLElement): void {
  const fingers = new Map<number, { x: number; y: number }>();
  let lastGap = 0;
  const gap = (): number => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) lastGap = gap();
  });
  window.addEventListener('pointermove', (e) => {
    const finger = fingers.get(e.pointerId);
    if (!finger) return;
    finger.x = e.clientX;
    finger.y = e.clientY;
    if (fingers.size !== 2) return;
    const now = gap();
    const delta = lastGap - now; // fingers closing = zoom out, like rolling the wheel back
    lastGap = now;
    if (Math.abs(delta) > 0.5) canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: delta * 3, cancelable: true }));
  });
  const lift = (e: PointerEvent): void => {
    fingers.delete(e.pointerId);
  };
  window.addEventListener('pointerup', lift);
  window.addEventListener('pointercancel', lift);
}

/** Turns the page into its touch layout and blocks the browser gestures that fight a game. */
export function enableTouchPage(): void {
  if (document.body.classList.contains('is-touch')) return;
  document.body.classList.add('is-touch');
  const meta = document.querySelector('meta[name="viewport"]');
  meta?.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no');
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  // iOS ignores user-scalable=no: stop the pinch zoom by hand (double-tap zoom is off through touch-action)
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  enableFastTaps();
  const canvas = document.getElementById('game-canvas');
  if (canvas) bindPinchZoom(canvas);
}

/** Full screen in landscape where the browser allows it (Android); a no-op elsewhere. */
export async function toggleFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await orientation.lock?.('landscape');
  } catch {
    /* not allowed here: the game simply stays in the page */
  }
}

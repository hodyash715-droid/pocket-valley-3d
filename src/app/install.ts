/**
 * Installable app. Only the hosted build (`npm run app`, Vite mode "app") turns this on; the
 * single-file game and the dev server never register a service worker.
 *
 * - The service worker (sw.js, written by the build) keeps every file on the device, so the game
 *   starts fast and works without a connection.
 * - Browsers that support it get an "Install app" button; iPhones get a one-line hint, because
 *   Safari only installs from its Share menu.
 * - A new version downloads in the background: only the files that changed, and from where it stopped if the
 *   game was closed half way. The title screen shows how far it is, then offers "Update ready".
 */
import { t } from '../i18n';

export const IS_APP_BUILD = import.meta.env.MODE === 'app';

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let installPrompt: InstallPromptEvent | null = null;
let waitingWorker: ServiceWorker | null = null;
/** How much of a new version is on the device already, in percent; null when nothing is on its way. */
let arriving: number | null = null;
let refresh: () => void = () => {};

function isInstalled(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** Registers the service worker and starts listening for the install prompt. Call once at boot. */
export function startApp(): void {
  if (!IS_APP_BUILD) return;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event as InstallPromptEvent;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    refresh();
  });
  if (!('serviceWorker' in navigator)) return;
  const offer = (worker: ServiceWorker): void => {
    if (!navigator.serviceWorker.controller) return; // first visit: nothing to update from
    waitingWorker = worker;
    refresh();
  };
  const known = Boolean(navigator.serviceWorker.controller); // the very first copy comes quietly
  navigator.serviceWorker.addEventListener('message', (event: MessageEvent<{ update?: string; done: number; of: number } | null>) => {
    const news = event.data;
    if (!news?.update || !known || waitingWorker) return;
    arriving = news.of ? Math.min(99, Math.floor((news.done / news.of) * 100)) : 99;
    refresh();
  });
  navigator.serviceWorker
    .register('./sw.js')
    .then((registration) => {
      if (registration.waiting) offer(registration.waiting);
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state !== 'installing') arriving = null;
          if (worker.state === 'installed') offer(worker);
          refresh();
        });
      });
      // browsers look for a new version in their own time, sometimes a good while after the start: ask now
      if (known) void registration.update().catch(() => {});
    })
    .catch((error: unknown) => console.warn('Offline copy unavailable', error));
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!waitingWorker || reloading) return; // only reload when the player asked for the update
    reloading = true;
    window.location.reload();
  });
}

/** The small bar on the title screen: Install app / iPhone hint / Update ready. */
export function createAppBar(): HTMLElement {
  const bar = document.createElement('div');
  bar.style.cssText = 'position:absolute;top:12px;right:12px;display:flex;gap:8px;align-items:center;z-index:5;pointer-events:auto;';

  const pill = (text: string): HTMLButtonElement => {
    const button = document.createElement('button');
    button.type = 'button';
    button.style.cssText =
      'font:800 13px/1 inherit;letter-spacing:0.02em;padding:10px 16px;border-radius:999px;cursor:pointer;' +
      'border:2px solid rgba(255,255,255,0.85);background:#2f8a5a;color:#fff;box-shadow:0 3px 0 rgba(0,0,0,0.35);';
    button.textContent = t(text);
    return button;
  };

  const install = pill('Install app');
  install.addEventListener('click', () => {
    const prompt = installPrompt;
    if (!prompt) return;
    installPrompt = null;
    void prompt.prompt().then(refresh, refresh);
  });

  const update = pill('Update ready · tap to refresh');
  update.addEventListener('click', () => {
    waitingWorker?.postMessage('skip-waiting');
    update.textContent = t('Updating…');
  });

  const note = 'font-size:12px;font-weight:700;padding:6px 12px;border-radius:999px;background:rgba(16,24,38,0.72);color:#fff;';
  const coming = document.createElement('span');
  coming.style.cssText = note;

  const hint = document.createElement('span');
  hint.textContent = t('Install: Share, then Add to Home Screen');
  hint.style.cssText = note;

  refresh = (): void => {
    install.style.display = installPrompt && !isInstalled() ? '' : 'none';
    update.style.display = waitingWorker ? '' : 'none';
    coming.style.display = !waitingWorker && arriving !== null ? '' : 'none';
    if (arriving !== null) coming.textContent = t(`Downloading an update: ${arriving}%`);
    hint.style.display = arriving === null && !installPrompt && !waitingWorker && isIos() && !isInstalled() ? '' : 'none';
  };
  refresh();
  bar.append(update, coming, install, hint);
  return bar;
}

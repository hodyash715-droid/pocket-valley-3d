import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { Script } from 'node:vm';
import { defineConfig, type Plugin } from 'vite';

/**
 * Two builds come out of this project:
 * - default (`npm run build` / `npm run portable`): everything inlined, for the one-file game.
 * - app (`npm run app`, mode "app"): the installable web app in dist-app/. Models stay separate
 *   files, the page gets its manifest and icons, and a service worker (sw.js) that keeps every
 *   file on the device is written at the end of the build.
 */
function appShell(outDir: string): Plugin {
  return {
    name: 'pocket-valley-app-shell',
    transformIndexHtml() {
      return [
        { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'icon', type: 'image/png', href: './favicon.png' }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: './apple-touch-icon.png' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'theme-color', content: '#101826' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'mobile-web-app-capable', content: 'yes' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'apple-mobile-web-app-capable', content: 'yes' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'apple-mobile-web-app-title', content: 'Pocket Valley' }, injectTo: 'head' },
      ];
    },
    closeBundle() {
      const files: string[] = [];
      const walk = (dir: string): void => {
        for (const name of readdirSync(dir)) {
          const path = join(dir, name);
          if (statSync(path).isDirectory()) walk(path);
          else files.push(relative(outDir, path).split('\\').join('/'));
        }
      };
      walk(outDir);
      // high-detail creature models are for computers only: phones never download them up front
      const kept = files.filter((file) => file !== 'sw.js' && file !== 'index.html' && !/(^|\/)hd-/.test(file)).sort();
      const hash = createHash('sha1');
      for (const file of ['index.html', ...kept]) hash.update(file).update(readFileSync(join(outDir, file)));
      const version = hash.digest('hex').slice(0, 12);
      const list = JSON.stringify(['./', ...kept]);
      const later = JSON.stringify(files.filter((file) => /(^|\/)hd-/.test(file)).sort());
      const worker = `// Written by the build (vite.config.ts). Keeps the whole game on the device.
const CACHE = 'pocket-valley-${version}';
const FILES = ${list};
const LATER = ${later};
// Names under assets/ carry a hash of what is in them, so a file the device already has from another
// version, or from a download that was cut short, never comes over the network again.
const isKept = (name) => name.startsWith('assets/');
async function fetchFile(name) {
  for (let go = 0; ; go++) {
    try {
      const response = await fetch(name, isKept(name) ? {} : { cache: 'no-cache' });
      if (response.ok) return response;
      throw new Error(name + ' ' + response.status);
    } catch (error) {
      if (go === 3) throw error;
      await new Promise((done) => setTimeout(done, 700 * (go + 1)));
    }
  }
}
async function tell(message) {
  for (const client of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) client.postMessage(message);
}
async function bringAll() {
  const cache = await caches.open(CACHE);
  const others = await Promise.all((await caches.keys()).filter((key) => key.startsWith('pocket-valley-') && key !== CACHE).map((key) => caches.open(key)));
  const here = async (name) => {
    if (await cache.match(name)) return true;
    for (const other of others) {
      const copy = await other.match(name);
      if (copy) { await cache.put(name, copy); return true; }
    }
    return false;
  };
  const missing = [];
  for (const name of FILES) if (!isKept(name) || !(await here(name))) missing.push(name);
  // the page itself comes last: it is what makes this copy complete
  missing.reverse();
  let ready = 0;
  const next = async () => {
    for (let name = missing[ready++]; name; name = missing[ready++]) {
      await cache.put(name, await fetchFile(name));
      done++;
      await tell({ update: '${version}', done, of: missing.length });
    }
  };
  let done = 0;
  await tell({ update: '${version}', done, of: missing.length });
  await Promise.all([next(), next(), next(), next(), next(), next()]);
  // detailed models this device has already fetched stay with it
  for (const name of LATER) await here(name);
}
self.addEventListener('install', (event) => {
  event.waitUntil(bringAll());
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('pocket-valley-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true });
      if (hit) return hit;
      const response = await fetch(request);
      // the detailed models are fetched on first use; keep them for offline play
      if (response.ok && /\\/hd-[^/]*$/.test(new URL(request.url).pathname)) event.waitUntil(cache.put(request, response.clone()));
      return response;
    })
  );
});
`;
      // a worker that does not parse leaves every installed copy stuck on its old version
      new Script(worker, { filename: 'sw.js' });
      writeFileSync(join(outDir, 'sw.js'), worker);
    },
  };
}

export default defineConfig(({ mode }) => {
  const app = mode === 'app';
  return {
    base: app ? './' : '/',
    publicDir: app ? 'public' : false,
    plugins: app ? [appShell('dist-app')] : [],
    server: {
      port: 5173,
      strictPort: false,
      watch: {
        ignored: [
          '**/.pv-check/**',
          '**/VIDO TEST/**',
          '**/naroto test/**',
          '**/Pocket-Valley-Codex/**',
          '**/dist/**',
          '**/dist-app/**',
          '**/*.html~',
          '**/Pocket-Valley-3D.html',
        ],
      },
    },
    build: {
      target: 'es2022',
      sourcemap: false,
      outDir: app ? 'dist-app' : 'dist',
      // The one-file game inlines its models; the app keeps them as separate cached files.
      assetsInlineLimit: app ? 4096 : 64 * 1024 * 1024,
    },
  };
});

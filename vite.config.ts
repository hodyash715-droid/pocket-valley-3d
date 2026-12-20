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
      const worker = `// Written by the build (vite.config.ts). Keeps the whole game on the device.
const CACHE = 'pocket-valley-${version}';
const FILES = ${list};
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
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
      // computers fetch the high-detail models on first use; keep them for offline play
      if (response.ok && /\\/hd-[^/]*$/.test(new URL(request.url).pathname)) cache.put(request, response.clone());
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

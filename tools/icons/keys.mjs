// node tools/icons/keys.mjs OUT.json : every picture the game can ask for
import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';
const s = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } });
const load = (p) => s.ssrLoadModule(`/src/${p}.ts`);
const { artNames } = await load('ui/moveArtNames');
writeFileSync(process.argv[2], JSON.stringify(artNames())); console.log(artNames().length, 'pictures');
await s.close();

// node tools/i18n/dump.mjs [kind]: the texts that have no Hebrew yet (all of them with ALL=1)
import { createServer } from 'vite';
import { gameStrings } from './strings.mjs';
const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } });
const load = (p) => server.ssrLoadModule('/src/' + p + '.ts');
const all = await gameStrings(load);
const { hasHebrew } = await load('i18n/index').catch(() => ({ hasHebrew: () => false }));
for (const [k, list] of Object.entries(all)) {
  if (process.argv[2] && process.argv[2] !== k) continue;
  const left = process.env.ALL ? list : list.filter((s) => !hasHebrew(s));
  console.log(`## ${k} ${left.length}/${list.length}`);
  for (const s of left) console.log(s);
}
await server.close();

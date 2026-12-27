// node versus.mjs CHROME_PATH OUT_FOLDER new7,new9 [rounds]   Measures versions in turn (a, b, b, a, ...), so that whatever else loads the computer falls on all of them.
// FIGHT=1 = in a battle. DRAW = how large the world is drawn (0.6 = where Medium settles on this computer). REAL=n = as a player sees it, n times 10 s.
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), [chrome, out, list, rounds = '2'] = process.argv.slice(2), names = list.split(',');
const busy = () => os.cpus().reduce((s, c) => { const t = Object.values(c.times).reduce((a, b) => a + b, 0); return [s[0] + t - c.times.idle, s[1] + t]; }, [0, 0]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), rows = [];
for (let r = 0; r < +rounds; r++) for (const n of r % 2 ? [...names].reverse() : names) {
  const a = busy(); await wait(3000); const b = busy(), load = Math.round((100 * (b[0] - a[0])) / (b[1] - a[1]));
  const dir = path.join(out, `${n}-${process.env.FIGHT ? 'fight-' : ''}${process.env.REAL ? 'real-' : ''}${r}`); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  spawnSync(process.execPath, [path.join(here, 'run.mjs'), chrome, dir, ...(process.env.URL_ ? [process.env.URL_] : []), ...(process.env.FLAGS ? process.env.FLAGS.split(' ') : [])], { stdio: 'ignore', env: { DRAW: '0.6', MINUTES: '4', ...(process.env.REAL ? {} : { DETAIL: '-', SHORT: '1' }), ...process.env, LOCAL: path.join(here, n) } });
  const text = fs.existsSync(path.join(dir, 'result.txt')) ? fs.readFileSync(path.join(dir, 'result.txt'), 'utf8') : '';
  const line = text.split('\n').filter((l) => /^(whole picture|seconds |failed|the battle|page |stopped)/.test(l)).join(' | ');
  rows.push(`${n} round ${r}, processor busy before ${load}%: ${line}`); console.log(rows.at(-1)); fs.rmSync(path.join(dir, 'profile'), { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}
fs.writeFileSync(path.join(out, `versus-${process.env.FIGHT ? 'fight' : 'meadow'}${process.env.REAL ? '-real' : ''}.txt`), rows.join('\n'));

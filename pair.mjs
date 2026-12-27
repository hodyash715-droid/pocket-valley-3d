// node pair.mjs CHROME_PATH OUT_FOLDER new7 new9 [turns] [URL] [chrome flags...]
// Two versions side by side: one window, one tab for each; only the tab in front draws. They take turns every two or three seconds, so whatever else
// loads the computer falls on both alike. FIGHT=1 = in a battle, new10:H = new10 with trial H of page.js. DRAW = how large the world is drawn (0.6), REAL=1 = at the pace of the screen, as a player sees it (no parts), QUALITY, HOUR=11 = by day (the saved game stands at 22.8), HOLD=ms a tab rests before it is measured.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), [chrome, out, one, two, turns = '14', url = 'https://hodyash715-droid.github.io/pocket-valley-3d/', ...more] = process.argv.slice(2);
const dir = path.join(out, `pair-${one.replace(':', '-')}-${two.replace(':', '-')}${process.env.FIGHT ? '-fight' : ''}${process.env.HOUR ? '-h' + process.env.HOUR : ''}${process.env.AT ? '-at' + process.env.AT.replaceAll(',', '_') : ''}${process.env.REAL ? '-real' : ''}`), profile = path.join(dir, 'profile'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(profile, { recursive: true });
const PORT = +process.env.PORT || 9378, wait = (ms) => new Promise((r) => setTimeout(r, ms)), log = fs.createWriteStream(path.join(dir, 'result.txt')), say = (s) => { console.log(s); log.write(s + '\n'); };
const app = spawn(chrome, [`--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', ...(process.env.REAL ? [] : ['--disable-frame-rate-limit', '--disable-gpu-vsync']), '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--window-size=1920,1160', '--window-position=0,0', ...more, 'about:blank'], { stdio: 'ignore' });
const quit = async (c) => { try { await tabs[0]?.send('Browser.close'); } catch {} await wait(1500); try { app.kill(); } catch {} process.exit(c); };
const cap = setTimeout(() => { say('stopped: too long'); quit(2); }, (+process.env.MINUTES || 8) * 60000); cap.unref?.();
// AT=x,z,facing = where the hero stands (0,12,3.14 = on the road, towards the castle)
const place = (text) => { if (!process.env.AT) return text; const d = JSON.parse(text), [x, z, f] = process.env.AT.split(',').map(Number), put = (o) => { for (const k of Object.keys(o)) { if (k === 'playerPos') o[k] = { x, z }; else if (k === 'playerFacing') o[k] = f; else if (o[k] && typeof o[k] === 'object') put(o[k]); } }; put(d); return JSON.stringify(d); };
const save = place(fs.readFileSync(path.join(here, 'save.json'), 'utf8').replace(/"timeOfDay":[\d.]+/, (t) => (process.env.HOUR ? '"timeOfDay":' + +process.env.HOUR : t))), probe = fs.readFileSync(path.join(here, 'page.js'), 'utf8'), kinds = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, tabs = [];
const http = async (p, method = 'GET') => (await fetch(`http://127.0.0.1:${PORT}/json/${p}`, { method })).json();
const busy = () => os.cpus().reduce((s, c) => { const t = Object.values(c.times).reduce((a, b) => a + b, 0); return [s[0] + t - c.times.idle, s[1] + t]; }, [0, 0]);
async function open(folder, info) {
  const ws = new WebSocket(info.webSocketDebuggerUrl), waiting = new Map(), [build, letters] = folder.split(':'), LOCAL = path.join(here, build), base = new URL(url).pathname; let id = 0, bad = 0, swapped = 0;
  await new Promise((r, n) => { ws.onopen = r; ws.onerror = n; });
  const send = (method, params = {}) => new Promise((ok, no) => { const n = ++id; waiting.set(n, [ok, no]); ws.send(JSON.stringify({ id: n, method, params })); });
  const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { const [ok, no] = waiting.get(d.id); waiting.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); return; }
    if (d.method === 'Fetch.requestPaused') { const { requestId, request } = d.params, name = decodeURIComponent(new URL(request.url).pathname).slice(base.length) || 'index.html', f = path.join(LOCAL, name), k = kinds[path.extname(f)];
      if (k && f.startsWith(path.resolve(LOCAL)) && fs.existsSync(f)) { swapped++; send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: k }], body: fs.readFileSync(f).toString('base64') }).catch(() => 0); } else send('Fetch.continueRequest', { requestId }).catch(() => 0); }
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error' && bad++ < 4) say(folder + ' page says: ' + JSON.stringify(d.params.args.map((a) => a.value || a.description)).slice(0, 400));
    else if (d.method === 'Runtime.exceptionThrown' && bad++ < 4) say(folder + ' page error: ' + (d.params.exceptionDetails.exception?.description || '').slice(0, 200)); };
  await send('Network.enable'); await send('Network.setBypassServiceWorker', { bypass: true }); await send('Fetch.enable', { patterns: [{ urlPattern: new URL(url).origin + '/*' }] }); await send('Page.enable'); await send('Runtime.enable');
  const q = process.env.QUALITY || 'medium';
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('pocket-valley-3d-save-v1',${JSON.stringify(save)});localStorage.setItem('pv-quality','${q}');localStorage.setItem('pv-quality-manual','1');localStorage.setItem('pv-draw','{"${q}":${+process.env.DRAW || 0.6}}');}catch{}\n` + probe });
  const tab = { folder, send, ev, frames: [], parts: [], load: [] }; tabs.push(tab);
  await send('Page.bringToFront'); const t0 = Date.now(); await send('Page.navigate', { url: url + (letters ? '#try=' + letters : '') });
  for (let i = 0; ; i++) { await wait(500); if (await ev("!(document.getElementById('boot-note')||{innerText:''}).innerText.trim()&&!!(window.__probe&&__probe.ready())").catch(() => false)) break; if (i > 700) throw new Error('the start page did not open'); }
  say(`${folder}: ${swapped} files of its own, start page after ${Math.round((Date.now() - t0) / 1000)} s`); await ev(process.env.FIGHT ? `__probe.still(${+process.env.STILL || 420})` : '__probe.enter()'); // battles: the same moment in both
  await wait(9000);
  if (letters) say(folder + ' changed ' + JSON.stringify(await ev('__probe.changed'))); if (tabs.length === 1) say('card ' + JSON.stringify(await ev('__probe.card()')).slice(0, 300)); else await ev('void __probe.card()');
  return tab;
}
const mid = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? (b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2) : NaN; }, f = (v) => (Number.isFinite(v) ? v.toFixed(2) : '-');
try {
  let first; for (let i = 0; i < 60 && !first; i++) { await wait(500); try { first = (await http('list')).find((t) => t.type === 'page'); } catch {} }
  // FLIP=A,T,U with one version only: the same standing picture with a trial off and on in turn (see P.flip in page.js)
  if (process.env.FLIP) {
    const A = await open(one, first), list = process.env.FLIP.split(','), got = new Map(list.map((l) => [l, [[], []]])); let n = {};
    for (let t = 0; t < +turns; t++) for (const l of list) for (const on of t % 2 ? [true, false] : [false, true]) { const c = await A.ev(`__probe.flip(${JSON.stringify(l)}, ${on})`); if (on) n[l] = c; await wait(250); got.get(l)[+on].push(await A.ev(`__probe.frames(${process.env.REAL ? 90 : 24}, 0)`)); if (on) await A.ev(`__probe.flip(${JSON.stringify(l)}, false)`); }
    for (const [l, [off, on]] of got) { const d = off.map((x, i) => on[i].gpu - x.gpu); say(`${l} (${n[l]} changed): the card ${f(mid(off.map((x) => x.gpu)))} without, ${f(mid(on.map((x) => x.gpu)))} with it; turn by turn: middle ${f(mid(d))} (${d.map(f).join(' ')}); processor ${f(mid(off.map((x) => x.cpu)))} and ${f(mid(on.map((x) => x.cpu)))}`); }
    for (const l of ['', ...list]) { if (l) await A.ev(`__probe.flip(${JSON.stringify(l)}, true)`); await wait(400); const pic = await A.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(dir, `flip-${l ? l + l.charCodeAt(0) : "none"}.png`), Buffer.from(pic.data, 'base64')); if (l) await A.ev(`__probe.flip(${JSON.stringify(l)}, false)`); }
    say(JSON.stringify(await A.ev('__probe.parts(8)'), null, 1)); await quit(0);
  }
  const A = await open(one, first), B = await open(two, await http('new?about:blank', 'PUT'));
  for (let t = 0; t < +turns; t++) for (const tab of t % 2 ? [B, A] : [A, B]) {
    await tab.send('Page.bringToFront'); await wait(+process.env.HOLD || 700); const a = busy();
    tab.frames.push(await tab.ev(`__probe.frames(${process.env.REAL ? 150 : 30}, 0)`)); if (!process.env.REAL) tab.parts.push(await tab.ev('__probe.parts(6)')); const b = busy(); tab.load.push(Math.round((100 * (b[0] - a[0])) / (b[1] - a[1])));
  }
  const g = [A, B].map((t) => t.frames.map((x) => x.gpu)), d = g[0].map((v, i) => g[1][i] - v);
  say(`the card, ms a picture: ${one} ${f(mid(g[0]))}, ${two} ${f(mid(g[1]))}; ${two} minus ${one}, turn by turn: middle ${f(mid(d))} (${d.map(f).join(' ')})`);
  say(`the processor, ms a picture: ${one} ${f(mid(A.frames.map((x) => x.cpu)))}, ${two} ${f(mid(B.frames.map((x) => x.cpu)))}; between pictures: ${f(mid(A.frames.map((x) => x.ms)))}, ${f(mid(B.frames.map((x) => x.ms)))}; whole processor busy ${A.load.join(' ')} % and ${B.load.join(' ')} %`);
  const h = [A, B].map((t) => t.frames.map((x) => x.mean)), e2 = h[0].map((v, i) => h[1][i] - v); say(`from one picture to the next, all in all, ms: ${one} ${f(mid(h[0]))}, ${two} ${f(mid(h[1]))}; turn by turn: middle ${f(mid(e2))} (${e2.map(f).join(' ')})` + (process.env.REAL ? `; pictures a second: ${h.map((x) => (1000 / mid(x)).toFixed(1)).join(' and ')}` : ''));
  // part by part: the middle of the turns of one, of the other, and of the differences
  const table = {}; [A, B].forEach((t, j) => t.parts.forEach((p, i) => { for (const [kind, list] of [['', p.pass], ['  ', p.thing]]) for (const l of list) { const m = l.match(/^([\d.]+) ms (\d+)x (\d+)k (.*)$/); if (!m) continue; const e = (table[kind + m[4]] ||= [[], [], ['', '']]); e[j][i] = +m[1]; e[2][j] = m[2] + 'x ' + m[3] + 'k'; } }));
  const rows = Object.entries(table).map(([n, [a, b, c]]) => { const w = (x) => Array.from({ length: +turns }, (_, i) => x[i] ?? 0); return [n, mid(w(a)), mid(w(b)), mid(w(a).map((v, i) => w(b)[i] - v)), c]; });
  if (!process.env.REAL) for (const kind of [false, true]) say((kind ? 'things' : 'steps') + `, ms: ${one} / ${two} / difference\n` + rows.filter((r) => r[0].startsWith('  ') === kind).sort((x, y) => Math.max(y[1], y[2]) - Math.max(x[1], x[2])).slice(0, 60).map(([n, a, b, e, c]) => `  ${f(a)} / ${f(b)} / ${e > 0 ? '+' : ''}${f(e)}  ${c[0]} / ${c[1]}  ${n.trim()}`).join('\n'));
  for (const t of tabs) { await t.send('Page.bringToFront'); await wait(600); const pic = await t.send('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); fs.writeFileSync(path.join(dir, t.folder.replace(':', '-') + '.jpg'), Buffer.from(pic.data, 'base64')); }
  await quit(0);
} catch (e) { say('failed: ' + e.message); await quit(1); }

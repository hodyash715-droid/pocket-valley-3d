// node run.mjs CHROME_PATH OUT_FOLDER [URL] [extra chrome flags...]   Opens the game in its own window with its own temporary profile, measures, closes it.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), [chrome, out, url = 'https://hodyash715-droid.github.io/pocket-valley-3d/', ...more] = process.argv.slice(2);
const profile = path.join(out, 'profile'); fs.mkdirSync(profile, { recursive: true });
const PORT = +process.env.PORT || 9377, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const app = spawn(chrome, [`--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', ...(process.env.REAL ? [] : ['--disable-frame-rate-limit', '--disable-gpu-vsync']), '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--window-size=1920,1160', '--window-position=0,0', ...more, 'about:blank'], { stdio: 'ignore' });
const log = fs.createWriteStream(path.join(out, 'result.txt'), { flags: 'a' }), say = (s) => { console.log(s); log.write(s + '\n'); };
let ws, id = 0, bad = 0, swapped = 0; const open = new Map();
const send = (method, params = {}) => new Promise((ok, no) => { const n = ++id; open.set(n, [ok, no]); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const quit = async (c) => { try { await send('Browser.close'); } catch {} await wait(1500); try { app.kill(); } catch {} process.exit(c); };
const cap = setTimeout(() => { say('stopped: too long'); quit(2); }, (+process.env.MINUTES || 9) * 60000); cap.unref?.();
try {
  let tab; for (let i = 0; i < 60 && !tab; i++) { await wait(500); try { tab = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page'); } catch {} }
  ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r, n) => { ws.onopen = r; ws.onerror = n; });
  // LOCAL=folder: files found there stand in for the published ones (a version that is not published yet)
  const LOCAL = process.env.LOCAL && path.resolve(process.env.LOCAL), base = new URL(url).pathname, kinds = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { const [ok, no] = open.get(d.id); open.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); } else if (d.method === 'Fetch.requestPaused') { const { requestId, request } = d.params; let name = decodeURIComponent(new URL(request.url).pathname).slice(base.length) || 'index.html'; const f = path.join(LOCAL, name), k = kinds[path.extname(f)];
      if (k && f.startsWith(path.resolve(LOCAL)) && fs.existsSync(f)) { swapped++; send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: k }], body: fs.readFileSync(f).toString('base64') }).catch(() => 0); } else send('Fetch.continueRequest', { requestId }).catch(() => 0); }
    else if (d.method === 'Runtime.bindingCalled') say(d.params.payload); else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error' && bad++ < 4) say('page says: ' + JSON.stringify(d.params.args.map((a) => a.value || a.description)).slice(0, 500)); else if (d.method === 'Runtime.exceptionThrown' && bad++ < 4) say('page error: ' + (d.params.exceptionDetails.exception?.description || '').slice(0, 200)); };
  if (LOCAL) { await send('Network.enable'); await send('Network.setBypassServiceWorker', { bypass: true }); await send('Fetch.enable', { patterns: [{ urlPattern: new URL(url).origin + '/*' }] }); }
  await send('Page.enable'); await send('Runtime.enable'); await send('Runtime.addBinding', { name: '__say' });
  const save = fs.readFileSync(path.join(here, 'save.json'), 'utf8').replace(/"timeOfDay":[\d.]+/, (t) => (process.env.HOUR ? '"timeOfDay":' + +process.env.HOUR : t));
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `${process.env.REAL ? 'window.__real=1;' : ''}${process.env.BUSY ? 'window.__busy=1;' : ''}try{localStorage.setItem('pocket-valley-3d-save-v1',${JSON.stringify(save)});localStorage.setItem('pv-quality','${process.env.QUALITY || 'medium'}');localStorage.setItem('pv-quality-manual','1');${process.env.DRAW ? `localStorage.setItem('pv-draw','{"${process.env.QUALITY || 'medium'}":${+process.env.DRAW}}');` : ''}}catch{}\n` + fs.readFileSync(path.join(here, 'page.js'), 'utf8') });
  const enter = async (letters) => {
    const t0 = Date.now(); await send('Page.navigate', { url: 'about:blank' }); await wait(500); await send('Page.navigate', { url: url + (letters ? '#try=' + letters : '') });
    let note = ''; for (let i = 0; ; i++) { await wait(500); const n = await ev("(document.getElementById('boot-note')||{innerText:''}).innerText.replace(/\\s+/g,' ')").catch(() => note); if (n !== note && (i % 10 === 0 || !n)) { note = n; say(`  ${((Date.now() - t0) / 1000).toFixed(0)} s: ${n || 'no note any more'}`); } if (!n && await ev('!!(window.__probe&&__probe.ready())').catch(() => false)) break; if (i > 700) throw new Error('the start page did not open'); }
    say(`${LOCAL ? swapped + ' files of the new version; ' : ''}start page after ${Math.round((Date.now() - t0) / 1000)} s`); if (process.env.START) say('start ' + await ev('JSON.stringify(__probe.start())')); await ev(process.env.FIGHT ? '__probe.fight()' : '__probe.enter()'); await wait(+process.env.SETTLE || (process.env.REAL ? 300 : 9000));
  };
  // MEMORY=1: Chrome's own account of what each of its processes keeps, in MB, after everything else that was asked for
  const memory = async () => {
    const bws = new WebSocket((await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl); await new Promise((r, n) => { bws.onopen = r; bws.onerror = n; });
    let n = 0, done; const wait4 = new Map(), ask = (method, params = {}) => new Promise((ok) => { wait4.set(++n, ok); bws.send(JSON.stringify({ id: n, method, params })); }), events = [], ended = new Promise((r) => { done = r; });
    bws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) wait4.get(d.id)?.(d.result || d.error); else if (d.method === 'Tracing.dataCollected') events.push(...d.params.value); else if (d.method === 'Tracing.tracingComplete') done(); };
    await ask('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['disabled-by-default-memory-infra'], excludedCategories: ['*'], memoryDumpConfig: { triggers: [] } } });
    const r = await ask('Tracing.requestMemoryDump', { levelOfDetail: 'detailed' }); await ask('Tracing.end'); await ended; if (!r.success) say('memory: no dump ' + JSON.stringify(r).slice(0, 200));
    const names = {}; for (const e of events) if (e.name === 'process_name') names[e.pid] = e.args.name;
    const mb = (h) => parseInt(h, 16) / 1048576, by = {};
    for (const e of events) { const d = e.args?.dumps; if (!d) continue; const p = by[e.pid] ||= { all: {}, os: null }; if (d.process_totals) p.os = d.process_totals; Object.assign(p.all, d.allocators || {}); }
    for (const [pid, p] of Object.entries(by)) {
      const size = (a) => { const v = a.attrs?.effective_size || a.attrs?.size; return v ? mb(v.value) : 0; }, roots = {}; for (const [k, a] of Object.entries(p.all)) { const d = k.split('/').length; if (d <= 3) roots[k] = size(a); }
      const rows = Object.entries(roots).filter(([, v]) => v > 4).sort((a, b) => b[1] - a[1]).slice(0, 34), o = p.os || {};
      say(`memory of ${names[pid] || pid}: ` + Object.entries(o).filter(([, v]) => typeof v === 'string').map(([k, v]) => k + ' ' + mb(v).toFixed(0)).join(', ') + (rows.length ? '\n  ' + rows.map(([k, v]) => v.toFixed(0) + ' ' + k).join('\n  ') : ''));
    }
    bws.close();
  };
  // BUSY=2 (with REAL): how many cores each of Chrome's processes takes, second by second, whenever together they take more than two
  if (process.env.BUSY) {
    const bws = new WebSocket((await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl); await new Promise((r, n) => { bws.onopen = r; bws.onerror = n; });
    let n = 0, before = null, t = Date.now(); const got = new Map(); bws.onmessage = (m) => { const d = JSON.parse(m.data); got.get(d.id)?.(d.result); got.delete(d.id); };
    setInterval(async () => {
      const r = await new Promise((ok) => { got.set(++n, ok); bws.send(JSON.stringify({ id: n, method: 'SystemInfo.getProcessInfo' })); }), now = Date.now(), by = new Map((r?.processInfo || []).map((p) => [p.id, p]));
      if (before) { const rows = [...by.values()].map((p) => [p.type, (p.cpuTime - (before.get(p.id)?.cpuTime || 0)) / ((now - t) / 1000)]).filter((x) => x[1] > 0.15), sum = rows.reduce((a, x) => a + x[1], 0); if (sum > (+process.env.BUSY || 2)) { const at = await ev('window.__t0?((performance.now()-__t0)/1000).toFixed(1):0').catch(() => 0); if (+at) say(`  ${at}s cores: ` + rows.map((x) => x[0] + ' ' + x[1].toFixed(1)).join(', ')); } }
      before = by; t = now;
    }, 1000).unref();
  }
  // TRIALS="-,LS,LSG" = one start of the game for each; without it, one long look at the game as it is
  const print = "(k,v)=>__say(k+': '+(v&&v.pass?v.total+' lost '+v.lost+'\\n  '+v.pass.join('\\n  ')+'\\n  --\\n  '+v.thing.join('\\n  '):typeof v==='string'?v:JSON.stringify(v)))";
  if (process.env.TRIALS) for (const t of process.env.TRIALS.split(',')) { await enter(t === '-' ? '' : t); await ev(process.env.ONLY || `__probe.trial(${print})`); }
  else if (process.env.REAL && !process.env.ONLY && !process.env.WORLD && !process.env.DETAIL && !process.env.AROUND && !process.env.BOUND) { await enter(''); await ev(`__probe.real(${print}, ${+process.env.REAL > 1 ? +process.env.REAL : 7})`); if (process.env.COMPILE) await ev(`__probe.compile(${print})`); }
  else if (process.env.COMPILE) for (const t of process.env.COMPILE.split(',')) { await enter(/^[A-Za-z]+$/.test(t) ? t : ''); say('COMPILE ' + t); await ev(`__probe.compile(${print})`); }
  else if (process.env.DETAIL) for (const t of process.env.DETAIL.split(',')) { await enter(t === '-' ? '' : t); await ev(`__probe.detail(${print}, ${t !== '-' || !!process.env.SHORT})`); }
  else if (process.env.BOUND) { await enter(''); await ev(`__probe.bound(${print})`); }
  else if (process.env.AROUND) { await enter(process.env.AROUND === '1' ? '' : process.env.AROUND); await ev(`__probe.around(${print})`); }
  else if (process.env.WORLD) { await enter(''); await ev(`__probe.world(${print})`); }
  else if (process.env.PIECES) { await enter(''); await ev(`__probe.pieces(${print})`); }
  else if (process.env.ANATOMY) { await enter(''); await ev(`__probe.anatomy(${print})`); }
  else if (process.env.LOOK) { await enter(''); await ev(`__probe.look(${print})`); }
  else if (process.env.COMPARE) { await enter(''); await ev(`__probe.compare(${print})`); }
  else { await enter(''); await ev(process.env.ONLY || `__probe.all(${print})`); }
  if (process.env.MEMORY) await memory();
  const pic = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); fs.writeFileSync(path.join(out, 'picture.jpg'), Buffer.from(pic.data, 'base64'));
  await quit(0);
} catch (e) { say((process.env.FIGHT && /navigated|closed|destroyed/.test(e.message) ? 'the battle ended and the page went back to its start: ' : 'failed: ') + e.message); await quit(1); }


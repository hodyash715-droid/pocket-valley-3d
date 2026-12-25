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
  const save = fs.readFileSync(path.join(here, 'save.json'), 'utf8');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `${process.env.REAL ? 'window.__real=1;' : ''}try{localStorage.setItem('pocket-valley-3d-save-v1',${JSON.stringify(save)});localStorage.setItem('pv-quality','medium');localStorage.setItem('pv-quality-manual','1');}catch{}\n` + fs.readFileSync(path.join(here, 'page.js'), 'utf8') });
  const enter = async (letters) => {
    const t0 = Date.now(); await send('Page.navigate', { url: 'about:blank' }); await wait(500); await send('Page.navigate', { url: url + (letters ? '#try=' + letters : '') });
    let note = ''; for (let i = 0; ; i++) { await wait(500); const n = await ev("(document.getElementById('boot-note')||{innerText:''}).innerText.replace(/\\s+/g,' ')").catch(() => note); if (n !== note && (i % 10 === 0 || !n)) { note = n; say(`  ${((Date.now() - t0) / 1000).toFixed(0)} s: ${n || 'no note any more'}`); } if (!n && await ev('!!(window.__probe&&__probe.ready())').catch(() => false)) break; if (i > 700) throw new Error('the start page did not open'); }
    say(`${LOCAL ? swapped + ' files of the new version; ' : ''}start page after ${Math.round((Date.now() - t0) / 1000)} s`); if (process.env.START) say('start ' + await ev('JSON.stringify(__probe.start())')); await ev(process.env.FIGHT ? '__probe.fight()' : '__probe.enter()'); await wait(+process.env.SETTLE || (process.env.REAL ? 300 : 9000));
  };
  // TRIALS="-,LS,LSG" = one start of the game for each; without it, one long look at the game as it is
  const print = "(k,v)=>__say(k+': '+(v&&v.pass?v.total+' lost '+v.lost+'\\n  '+v.pass.join('\\n  ')+'\\n  --\\n  '+v.thing.join('\\n  '):JSON.stringify(v)))";
  if (process.env.TRIALS) for (const t of process.env.TRIALS.split(',')) { await enter(t === '-' ? '' : t); await ev(process.env.ONLY || `__probe.trial(${print})`); }
  else if (process.env.REAL && !process.env.ONLY) { await enter(''); await ev(`__probe.real(${print}, ${+process.env.REAL > 1 ? +process.env.REAL : 7})`); if (process.env.COMPILE) await ev(`__probe.compile(${print})`); }
  else if (process.env.COMPILE) for (const t of process.env.COMPILE.split(',')) { await enter(/^[A-Za-z]+$/.test(t) ? t : ''); say('COMPILE ' + t); await ev(`__probe.compile(${print})`); }
  else if (process.env.PIECES) { await enter(''); await ev(`__probe.pieces(${print})`); }
  else if (process.env.ANATOMY) { await enter(''); await ev(`__probe.anatomy(${print})`); }
  else if (process.env.LOOK) { await enter(''); await ev(`__probe.look(${print})`); }
  else if (process.env.COMPARE) { await enter(''); await ev(`__probe.compare(${print})`); }
  else { await enter(''); await ev(process.env.ONLY || `__probe.all(${print})`); }
  const pic = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); fs.writeFileSync(path.join(out, 'picture.jpg'), Buffer.from(pic.data, 'base64'));
  await quit(0);
} catch (e) { say((process.env.FIGHT && /navigated|closed|destroyed/.test(e.message) ? 'the battle ended and the page went back to its start: ' : 'failed: ') + e.message); await quit(1); }


// node gaps.mjs CHROME_PATH OUT_FOLDER   No game at all: an empty page that keeps the card and the processor busy for a chosen time in every picture, and lists the time between pictures.
// Shows whether held-up pictures come from the game or from what else runs on the computer, and from what amount of work they begin.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const [chrome, out, ...more] = process.argv.slice(2), profile = path.join(out, 'profile-empty'); fs.mkdirSync(profile, { recursive: true });
const PORT = +process.env.PORT || 9378, SECS = +process.env.SECS || 10, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const app = spawn(chrome, [`--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--window-size=1920,1160', '--window-position=0,0', ...more, 'about:blank'], { stdio: 'ignore' });
const log = fs.createWriteStream(path.join(out, 'gaps.txt'), { flags: 'a' }), say = (s) => { console.log(s); log.write(s + '\n'); };
let ws, id = 0; const open = new Map(), send = (method, params = {}) => new Promise((ok, no) => { const n = ++id; open.set(n, [ok, no]); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const quit = async (c) => { try { await send('Browser.close'); } catch {} await wait(1500); try { app.kill(); } catch {} process.exit(c); };
setTimeout(() => { say('stopped: too long'); quit(2); }, 6 * 60000).unref();
const page = () => {
  document.body.style.cssText = 'margin:0;background:#123'; const c = document.createElement('canvas'); c.width = 1142; c.height = 639; c.style.cssText = 'width:100vw;height:100vh;display:block'; document.body.append(c);
  const gl = c.getContext('webgl2', { antialias: false, alpha: false }), T = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.; gl_Position=vec4(q,0,1); }'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; uniform int n; uniform float t; out vec4 o; void main(){ vec3 v=vec3(gl_FragCoord.xy*.01,t); for(int i=0;i<n;i++) v=fract(sin(v.yzx*12.9898+v)*43.5453); o=vec4(v*.3,1); }'));
  gl.linkProgram(p); gl.useProgram(p); gl.enable(gl.SCISSOR_TEST); const N = gl.getUniformLocation(p, 'n'), S = gl.getUniformLocation(p, 't');
  // one picture: `loops` of work in every point, cut into `cuts` strips, after `busy` ms of the processor
  const draw = (loops, cuts, busy) => { const a = performance.now(); while (performance.now() - a < busy); gl.uniform1i(N, loops); gl.uniform1f(S, a % 1000 / 1000); const q = T && gl.createQuery(); if (q) gl.beginQuery(T.TIME_ELAPSED_EXT, q); for (let i = 0; i < cuts; i++) { const x = Math.floor(1142 * i / cuts), e = Math.floor(1142 * (i + 1) / cuts); gl.scissor(x, 0, e - x, 639); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } if (q) gl.endQuery(T.TIME_ELAPSED_EXT); return q; };
  const run = (loops, cuts, busy, secs) => new Promise((done) => { const gaps = [], card = [], waiting = []; let last = 0, t0 = 0, k = 0; const tick = (now) => { k++; if (k === 6) t0 = now; if (k > 6) gaps.push(now - last); last = now; while (waiting.length && gl.getQueryParameter(waiting[0], gl.QUERY_RESULT_AVAILABLE)) { const q = waiting.shift(); card.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); } const q = draw(loops, cuts, busy); if (q) waiting.push(q); if (t0 && now - t0 > secs * 1000) { card.sort((a, b) => a - b); const s = [...gaps].sort((a, b) => a - b), r = (x) => +x.toFixed(1); done({ fps: r(gaps.length / (now - t0) * 1000), middle: r(s[s.length >> 1]), slowest5: r(s[Math.floor(s.length * .95)]), worst: r(s[s.length - 1]), over100: gaps.filter((g) => g > 100).length, over150: gaps.filter((g) => g > 150).length, of: gaps.length, card: r(card[card.length >> 1] || 0), long: gaps.map((g, i) => [i, g]).filter((g) => g[1] > 100).slice(0, 25).map((g) => g[0] + '/' + Math.round(g[1])).join(' ') }); } else requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  window.__gaps = { run, find: async (ms) => { let n = 40; for (let i = 0; i < 5; i++) { const r = await run(n, 40, 0, 1.5); if (!r.card) return n; n = Math.max(1, Math.round(n * Math.min(8, Math.max(.2, ms / r.card)))); } return n; } };
  const d = gl.getExtension('WEBGL_debug_renderer_info'); return (d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '') + (T ? '' : ' no timer');
};
try {
  let tab; for (let i = 0; i < 60 && !tab; i++) { await wait(500); try { tab = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page'); } catch {} }
  ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r, n) => { ws.onopen = r; ws.onerror = n; }); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { const [ok, no] = open.get(d.id); open.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); } };
  say(new Date().toTimeString().slice(0, 8) + ' ' + await ev(`(${page})()`));
  const loops = {}; for (const ms of [4, 12, 26]) { loops[ms] = await ev(`__gaps.find(${ms})`); }
  for (const [ms, cuts, busy] of [[0, 1, 0], [4, 40, 0], [12, 40, 0], [26, 40, 0], [26, 1, 0], [4, 40, 15], [26, 40, 15], [0, 1, 15]]) say(`card about ${ms} ms in ${cuts} draws, processor ${busy} ms: ` + JSON.stringify(await ev(`__gaps.run(${ms ? loops[ms] : 1}, ${cuts}, ${busy}, ${SECS})`)));
  await quit(0);
} catch (e) { say('failed: ' + e.message); await quit(1); }

// Runs inside the game page before anything else: finds three.js from outside and measures the graphics card.
(() => {
  // the game keeps its resolution fixed while measuring; with __real it is left to help itself as it does for a player
  if (!window.__real) Object.defineProperty(navigator, 'webdriver', { get: () => true });
  const P = (window.__probe = { R: null, scenes: [] });
  const hub = new EventTarget();
  hub.addEventListener('observe', (e) => { const o = e.detail; if (o.isScene) P.scenes.push(o); else if (o.renderBufferDirect && !P.R) P.R = o; });
  window.__THREE_DEVTOOLS__ = hub;
  // trials: the same game with parts of its picture programs written differently (letters in ?try=...)
  const TRY = new URLSearchParams(location.hash.slice(1)).get('try') || '';
  P.changed = {};
  const mark = (k) => { P.changed[k] = (P.changed[k] || 0) + 1; };
  const edit = (src) => {
    const has = (c) => TRY.includes(c);
    const rep = (k, a, b) => { const n = src.replace(a, b); if (n !== src) mark(k); src = n; };
    if (has('L')) rep('L lights that bring nothing are skipped', /\n(\s*)RE_Direct\( directLight, geometryPosition/g, '\n$1if ( directLight.color.r + directLight.color.g + directLight.color.b > 0.0 ) RE_Direct( directLight, geometryPosition');
    if (has('S')) rep('S shadow: rim first', /(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)[\s\S]*?)shadow = \(/, `$1float rim = texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ) + texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ) + texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ) + texture2DCompare( shadowMap, uv + 2.0 * texelSize, shadowCoord.z );
			if ( rim == 0.0 || rim == 4.0 ) shadow = rim * 0.25; else shadow = (`);
    if (has('s')) rep('s shadow: four looks', /(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)[\s\S]*?)shadow = \([\s\S]*?\) \* \( 1\.0 \/ 9\.0 \);/, `$1shadow = mix( mix( texture2DCompare( shadowMap, uv, shadowCoord.z ), texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ), f.x ), mix( texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ), texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ), f.x ), f.y );`);
    if (has('G')) { rep('G ground: one photo', 'vec4 c2 = texture(uPbrCol, vec3(uv2, uPbrLayer));', 'vec4 c2 = c1;'); rep('G2', 'vec4 d2 = texture(uPbrDat, vec3(uv2, uPbrLayer));', 'vec4 d2 = d1;'); }
    if (has('E')) rep('E no sky mirror look-ups', /vec4 textureCubeUV\( sampler2D envMap, vec3 sampleDir, float roughness \) \{/, '$& return vec4( 0.1 );');
    if (has('D')) rep('D no look at the sun shadow', /if \( receiveShadow \) sunPast = getShadow\([^;]*;/g, '');
    if (has('B')) rep('B no shade of bodies', /vec2 past = pastBodies\([^;]*;/g, 'vec2 past = vec2( 1.0 );');
    if (has('P')) rep('P no small lamps', /lightNo = (0|firstLight);/, 'lightNo = 3;');
    if (has('O')) rep('O nothing that comes from the sun, the lamps and the sky', /if \( directLight\.color\.r[^;]*?RE_Direct[^;]*;/g, '');
    if (has('H')) rep('H patches worked out instead of looked up', /return textureLod\( uChance\[ 0 \], \( i \+ f \* f \* \( 3\.0 - 2\.0 \* f \) \+ 0\.5 \) \/ 512\.0, 0\.0 \)\.r;/g, 'f = f * f * ( 3.0 - 2.0 * f ); vec4 h = fract( sin( vec4( dot( i, vec2( 127.1, 311.7 ) ), dot( i + vec2( 1.0, 0.0 ), vec2( 127.1, 311.7 ) ), dot( i + vec2( 0.0, 1.0 ), vec2( 127.1, 311.7 ) ), dot( i + 1.0, vec2( 127.1, 311.7 ) ) ) ) * 43758.5453 ); return mix( mix( h.x, h.y, f.x ), mix( h.z, h.w, f.x ), f.y );');
    if (has('N')) rep('N no lamp light', 'if ( uNight.x > 0.0 ) {', 'if ( false ) {');
    if (has('W')) rep('W no weather code', /#define WEATHER\b/g, '');
    if (has('M')) rep('M no mirror in wet stone', /if \( uWeather\.y > 0\.01 && material\.roughness < 0\.52 \)/g, 'if ( false )');
    if (has('K')) rep('K no snow', /#ifndef NO_SNOW/g, '#if 0');
    if (has('F')) rep('F flat colour, no light at all', /void main\(\) \{([\s\S]*)\n\s*PhysicalMaterial material;/, 'void main() {$1\n gl_FragColor = vec4( diffuseColor.rgb * 0.2, diffuseColor.a ); return; PhysicalMaterial material;');
    if (has('Z')) rep('Z one plain colour', /(RE_Direct[\s\S]*void main\(\) \{)/, '$1 gl_FragColor = vec4( 0.1, 0.12, 0.08, 1.0 ); return;');
    return src;
  };
  // how the picture reaches the screen: o = the canvas hides what lies behind it, d = it has no depth of its own, y = it goes to the screen past the page
  if (/[ody]/.test(TRY)) { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, a) { if (k === 'webgl2' && this.id === 'game-canvas') { a = { ...a }; if (TRY.includes('o')) a.alpha = false; if (TRY.includes('d')) a.depth = a.stencil = false; if (TRY.includes('y')) a.desynchronized = true; mark('canvas ' + JSON.stringify(a)); } return g.call(this, k, a); }; }
  // x = the card is told to begin every 40 draws, v = every 100, instead of once at the end of a picture
  if (/[xv]/.test(TRY)) { const g = WebGL2RenderingContext.prototype, every = TRY.includes('x') ? 40 : 100; let k = 0; for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const f = g[n]; g[n] = function (...a) { f.apply(this, a); if (++k % every === 0) this.flush(); }; } mark('the card begins every ' + every + ' draws'); }
  // trials that can be switched on and off while a picture stands still, so that both are measured at the very same place (FLIP=... in pair.mjs)
  // A / a = photos on slanted ground looked up at most 4 / 2 times instead of 8, T = trees far away with 4 of 10 cards, U = trees far away drawn once, without
  // their outlines first, N = the sun's shadow stays as it was, C = creatures and people throw no shadow, any other word = whatever has that in its name is hidden
  const sharp = new Map(); { const g = WebGL2RenderingContext.prototype, o = g.texParameterf; P.sharp0 = o; g.texParameterf = function (t, n, v) { if (n === 0x84fe && v > 2) sharp.set(this.getParameter(t === 0xde1 ? 0x8069 : t === 0x8c1a ? 0x8c1d : 0x8514), [t, v]); return o.call(this, t, n, v); }; }
  const undo = {};
  P.flip = (what, on) => {
    if (!on) { undo[what]?.(); delete undo[what]; return 0; } if (undo[what]) return 0;
    const back = [], all = (re, f) => { for (const scene of P.scenes) scene.traverse((o) => { if (re.test(o.name)) f(o); }); }, change = (o, k, v) => { const was = o[k]; o[k] = v; back.push(() => { o[k] = was; }); };
    if (/^[Aa]$/.test(what)) { const g = P.R.getContext(), most = what === 'a' ? 2 : 4, set = (small) => { for (const [x, [t, v]] of sharp) { const k = t === 0xde1 ? 0x8069 : t === 0x8c1a ? 0x8c1d : 0x8514, was = g.getParameter(k); g.bindTexture(t, x); P.sharp0.call(g, t, 0x84fe, small ? Math.min(v, most) : v); g.bindTexture(t, was); } }; set(true); back.push(() => set(false)); undo[what] = () => back.forEach((f) => f()); return sharp.size; }
    if (what === 'T' || what === 'U') all(/^Tree-\d+-2$/, (o) => { const twin = o.parent.getObjectByName(o.name + '-outline');
      if (what === 'T') { const old = o.geometry, g = new old.constructor(); for (const [n, x] of Object.entries(old.attributes)) g.setAttribute(n, x); g.setIndex(old.index); g.boundingSphere = old.boundingSphere; g.setDrawRange(0, Math.round(old.index.count / 6 * 0.4) * 6); change(o, 'geometry', g); change(twin, 'geometry', g); }
      else { change(twin, 'visible', false); change(o.material, 'depthFunc', 3); change(o.material, 'depthWrite', true); } });
    else if (what === 'N') change(P.R.shadowMap, 'autoUpdate', false);
    else if (what === 'C') all(/^(creature|character)-/, (r) => r.traverse((o) => { if (o.castShadow) change(o, 'castShadow', false); }));
    else all(new RegExp(what), (o) => { const m = o.layers.mask; o.traverse((c) => { const w = c.layers.mask; c.layers.mask = 0; back.push(() => { c.layers.mask = w; }); }); });
    undo[what] = () => back.reverse().forEach((f) => f()); return back.length;
  };
  if (TRY) { const g = WebGL2RenderingContext.prototype, o = g.shaderSource; g.shaderSource = function (sh, src) { return o.call(this, sh, /RE_Direct/.test(src) ? edit(src) : src); }; }
  // A = photos on slanted ground looked up at most 4 times, a = at most 2 (the game asks for 8)
  if (/[Aa]/.test(TRY)) { const g = WebGL2RenderingContext.prototype, o = g.texParameterf, most = TRY.includes('a') ? 2 : 4; g.texParameterf = function (t, n, v) { if (n === 0x84fe && v > most) { mark('A photos looked up at most ' + most); v = most; } return o.call(this, t, n, v); }; }
  // the start of the game over time: calls to the card that make the page wait, long pieces of work, the loading note
  P.slow = []; P.long = []; P.notes = [];
  { const g = WebGL2RenderingContext.prototype; for (const n of Object.getOwnPropertyNames(g)) { const d = Object.getOwnPropertyDescriptor(g, n); if (typeof d.value !== 'function') continue; const f = d.value; g[n] = function (...a) { const t = performance.now(), r = f.apply(this, a), e = performance.now() - t; if (P.count) { const c = (P.count[n] ||= [0, 0]); c[0] += e; c[1]++; } if (e > 30 && !P.quiet && P.slow.length < 4000) P.slow.push([t, n, e]); return r; }; }
    try { new PerformanceObserver((l) => { for (const e of l.getEntries()) { if (P.tasks) P.tasks.push(Math.round(e.duration)); if (e.duration > 300) P.long.push([+(e.startTime / 1000).toFixed(1), +(e.duration / 1000).toFixed(1)]); } }).observe({ type: 'longtask', buffered: true }); } catch {}
    let was = ''; const look = setInterval(() => { const n = document.getElementById('boot-note')?.innerText.replace(/\s+/g, ' ') ?? '-', short = (n.match(/\d+%/) || [n.slice(0, 8)])[0]; if (short !== was) { was = short; P.notes.push([+(performance.now() / 1000).toFixed(1), short]); } }, 100); setTimeout(() => clearInterval(look), 400000); }
  P.readyAt = new Map(); { const g = WebGL2RenderingContext.prototype, f = g.getProgramParameter; g.getProgramParameter = function (p, k) { const r = f.call(this, p, k); if (k === 0x91b1 && r && !P.readyAt.has(p)) P.readyAt.set(p, performance.now()); return r; }; }
  P.start = () => { const by = {}; for (const [t, n, e] of P.slow) { const k = Math.floor(t / 5000) * 5 + ' s'; (by[k] ||= {})[n] = Math.round((by[k][n] || 0) + e); }
    const ls = P.built.map((b) => b.t / 1000); return { note: P.notes.map((x) => x.join(' ')).join(' | '), long: P.long.map((x) => x.join('+')).join(' '), waits: by, linked: ls.length + ' from ' + ls[0]?.toFixed(1) + ' to ' + ls.at(-1)?.toFixed(1), last: P.built.filter((b) => P.readyAt.has(b.p)).map((b) => [P.readyAt.get(b.p), title(b)]).sort((a, b) => b[0] - a[0]).slice(0, 10).map(([t, n]) => (t / 1000).toFixed(1) + ' ' + n).join(' | '), marks: performance.getEntriesByType('mark').map((m) => m.name + ' ' + (m.startTime / 1000).toFixed(1)).join(' | ') }; };
  // every picture program the game builds: when, and what it is made of
  P.built = []; { const g = WebGL2RenderingContext.prototype, src = new Map(), on = new Map(), so = g.shaderSource, at = g.attachShader, li = g.linkProgram;
    const cs = g.createShader, kind = new Map(); g.createShader = function (t) { const sh = cs.call(this, t); kind.set(sh, t); return sh; };
    g.shaderSource = function (sh, text) { src.set(sh, [kind.get(sh), text]); return so.call(this, sh, text); };
    g.attachShader = function (p, sh) { if (!on.has(p)) on.set(p, []); on.get(p).push(sh); return at.call(this, p, sh); };
    g.linkProgram = function (p) { if (!P.quiet) P.built.push({ p, t: performance.now(), parts: (on.get(p) || []).map((sh) => src.get(sh)) }); return li.call(this, p); }; }
  const title = (b) => { const f = b.parts.find((x) => x[0] === 0x8b30)?.[1] || '', n = f.match(/#define SHADER_NAME (\S+)/)?.[1] || '', y = f.match(/#define SHADER_TYPE (\S+)/)?.[1] || ''; return (n || y) + ' ' + f.length + (/#define GLOW/.test(f) ? ' glow' : '') + (/#define SMOOTH/.test(f) ? ' smooth' : ''); };
  // how long the card's own compiler needs for each of them, one after the other, in a fresh context and with a twist that no cache knows
  P.compile = async (say) => {
    P.quiet = true; hook = () => {}; await wait(300); /* the game stands still meanwhile */ const g = document.createElement('canvas').getContext('webgl2'); for (const x of P.R.getContext().getSupportedExtensions()) g.getExtension(x);
    const list = [], seen = new Set(); for (const b of P.built) { const k = b.parts.map((x) => x[1]).join('|'); if (b.parts.length === 2 && !seen.has(k)) { seen.add(k); list.push(b); } }
    const end = performance.now() + 150000, out = [], mark = '\nfloat only' + Math.floor(Math.random() * 1e9) + '() { return ' + Math.random().toFixed(7) + '; }\n'; let sum = 0;
    for (const b of list) { if (performance.now() > end) break; const p = g.createProgram(), t = performance.now();
      for (const [type, text] of b.parts) { const s = g.createShader(type); g.shaderSource(s, text + mark); g.compileShader(s); g.attachShader(p, s); } g.linkProgram(p); const ok = g.getProgramParameter(p, g.LINK_STATUS), ms = performance.now() - t; sum += ms; out.push([ms, title(b) + (ok ? '' : ' FAILED')]); g.deleteProgram(p); await wait(0); }
    out.sort((x, y) => y[0] - x[0]); say('programs built', { inGame: P.built.length, different: list.length, compiled: out.length, seconds: +(sum / 1000).toFixed(1), middle: +(out[out.length >> 1]?.[0] || 0).toFixed(0), slowest: out.slice(0, 14).map(([m, n]) => Math.round(m) + ' ms ' + n) }); P.quiet = false;
  };
  // which part of the big programs costs the compiler its time: a few of them, each with one part taken out
  const PARTS = {
    'as it is': (f) => f,
    'no shade of bodies in the fight light': (f) => f.replace(/if \( uNight\.w > 0\.0 && directLight\.visible \)/g, 'if ( false )'),
    'no light of lamps': (f) => f.replace(/if \( uNight\.x > 0\.0 \) \{/g, 'if ( false ) {'),
    'no shade of bodies at all': (f) => f.replace(/if \( uNight\.w > 0\.0 && directLight\.visible \)/g, 'if ( false )').replace(/uNight\.z > 0\.0 \? lampShade\([^;]*?uNight\.z \) : 1\.0/g, '1.0'),
    'sun shadow with one look': (f) => f.replace(/(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)[\s\S]*?)(float c00 = [\s\S]*?else )?shadow = \([\s\S]*?\) \* \( 1\.0 \/ 9\.0 \);/, '$1shadow = texture2DCompare( shadowMap, uv, shadowCoord.z );'),
    'no mirror of the sky': (f) => f.replace(/vec4 textureCubeUV\( sampler2D envMap, vec3 sampleDir, float roughness \) \{/, '$& return vec4( 0.1 );'),
    'no weather': (f) => f.replace(/#define WEATHER\b/g, ''),
    'no direct light': (f) => f.replace(/(if \( [^\n]*? > 0\.0 \) )?RE_Direct\( directLight, geometryPosition[^;]*;/g, ';'),
    'one plain colour': (f) => f.replace(/void main\(\) \{(?![\s\S]*void main\(\) \{)/, 'void main() { gl_FragColor = vec4( 0.1 ); return;'),
    'as it is, again': (f) => f,
  };
  P.anatomy = async (say, sample = 7) => {
    P.quiet = true; hook = () => {}; await wait(300); const g = document.createElement('canvas').getContext('webgl2'); for (const x of P.R.getContext().getSupportedExtensions()) g.getExtension(x);
    const seen = new Set(), big = P.built.filter((b) => b.parts.length === 2 && b.parts.find((x) => x[0] === 0x8b30)[1].length > 80000 && !seen.has(b.parts[0][1] + b.parts[1][1]) && seen.add(b.parts[0][1] + b.parts[1][1]));
    const pick = Array.from({ length: sample }, (_, i) => big[Math.floor((i + 0.5) * big.length / sample)]), end = performance.now() + (+window.__cap || 330000);
    const told = (f) => [...new Set([...f.matchAll(/^uniform \w+(?: \w+)? (u[A-Z]\w*)/gm)].map((m) => m[1]))].slice(0, 60).filter((n) => !/^uNight|^uLamp|^uWet|^uRain/.test(n)).slice(0, 7).join(',') + ' ' + [...new Set([...f.matchAll(/^#define (USE_\w+|GROUND\w*|WEATHER)/gm)].map((m) => m[1]))].join(',');
    say('big programs', big.length); pick.forEach((b, i) => say('program ' + i, told(b.parts.find((x) => x[0] === 0x8b30)[1])));
    for (const [name, change] of Object.entries(PARTS)) { const ms = []; let same = 0;
      for (const b of pick) { if (performance.now() > end) break; const p = g.createProgram(), mark = '\nfloat only' + Math.floor(Math.random() * 1e9) + '() { return ' + Math.random().toFixed(7) + '; }\n'; const t = performance.now();
        for (const [type, text] of b.parts) { const s = g.createShader(type), n = type === 0x8b30 ? change(text) : text; if (type === 0x8b30 && n === text) same++; g.shaderSource(s, n + mark); g.compileShader(s); g.attachShader(p, s); } g.linkProgram(p); const ok = g.getProgramParameter(p, g.LINK_STATUS); ms.push(Math.round(performance.now() - t) * (ok ? 1 : -1)); g.deleteProgram(p); await wait(0); }
      say(name, { seconds: +(ms.reduce((x, y) => x + Math.abs(y), 0) / 1000).toFixed(2), each: ms, unchanged: same }); }
    P.quiet = false;
  };
  // three programs, each with one part taken out, in turn with the untouched ones, twice over; how long each step takes:
  // translating, building, and the first drawing (the driver's own part)
  const night = (f) => f.replace(/if \( uNight\.x > 0\.0 \) \{/g, 'if ( false ) {');
  const bodies = (f) => f.replace(/vec2 past = pastBodies\([^;]*;/g, 'vec2 past = vec2( 1.0 );').replace(/if \( uNight\.w > 0\.0 \) fightPast[^;]*;/g, '').replace(/uNight\.z > 0\.0 \? lampShade\([^;]*?uNight\.z \) : 1\.0/g, '1.0');
  const PIECES = {
    'no shade of bodies': bodies,
    'no light of lamps, no shade of bodies': (f) => bodies(night(f)),
    'light meets nothing': (f) => f.replace(/if \( directLight\.color\.r[^;]*?RE_Direct\( directLight, geometryPosition[^;]*;/g, ''),
    'no sun shadow': (f) => f.replace(/if \( receiveShadow \) sunPast = getShadow\([^;]*;/g, ''),
    'sun shadow without slopes': (f) => f.replace(/unpackRGBAToDepth\( texture2D\( depths, uv \) \)/g, 'unpackRGBAToDepth( textureLod( depths, uv, 0.0 ) )'),
    'no mirror of the sky': PARTS['no mirror of the sky'],
    'no wet mirror': (f) => f.replace(/vec4 seen = wetMirror\([^;]*;/g, 'vec4 seen = vec4( 0.0 );'),
    'no weather': PARTS['no weather'],
    'plain noise': (f) => f.replace(/(float \w*[nN]oise\s*\(\s*(?:const in |in |highp )?vec[23] \w+\s*\)\s*\{)/g, '$1 return 0.5;'),
    'photos without slopes': (f) => f.replace(/texture\((u\w+), (vec3\((?:[^()]|\([^()]*\))*\))\)/g, 'textureLod($1, $2, 0.0)'),
    'no patterns of its own': (f) => f.replace(/for \(int (\w) = -1; \1 <= 1; \1\+\+\)/g, 'for (int $1 = 0; $1 < 1; $1++)').replace(/for \(int (\w) = 0; \1 < \d; \1\+\+\)/g, 'for (int $1 = 0; $1 < 1; $1++)'),
    'one plain colour': PARTS['one plain colour'],
  };
  P.pieces = async (say) => {
    P.quiet = true; hook = () => {}; await wait(300); const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('webgl2'); for (const x of P.R.getContext().getSupportedExtensions()) g.getExtension(x);
    const frag = (b) => b.parts.find((x) => x[0] === 0x8b30)?.[1] || '', big = P.built.filter((b) => b.parts.length === 2 && frag(b).length > 80000);
    const buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, new Float32Array(64), g.STATIC_DRAW); const px = new Uint8Array(4), end = performance.now() + (+window.__cap || 900000);
    const one = async (b, change) => { const p = g.createProgram(), mark = '\nfloat only' + Math.floor(Math.random() * 1e9) + '() { return ' + Math.random().toFixed(7) + '; }\n', sh = []; let same = false; const t0 = performance.now();
      for (const [type, text] of b.parts) { const s = g.createShader(type), n = type === 0x8b30 ? change(text) : text; if (type === 0x8b30) same = n === text; g.shaderSource(s, n.replace(/void main\(\) \{(?![\s\S]*void main\(\) \{)/, 'void main() { ' + (type === 0x8b30 ? 'if ( gl_FragCoord.x < - ' + (1 + Math.random() * 9e5).toFixed(1) + ' ) discard;' : '')) + mark); g.compileShader(s); g.attachShader(p, s); sh.push(s); }
      for (const s of sh) g.getShaderParameter(s, g.COMPILE_STATUS); const t1 = performance.now(); g.linkProgram(p); const ok = g.getProgramParameter(p, g.LINK_STATUS), t2 = performance.now(); if (ok) { g.useProgram(p); const kinds = []; for (let i = g.getProgramParameter(p, g.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const u = g.getActiveUniform(p, i); if (u.type < 0x8b5e && u.type !== 0x8b5f || u.type > 0x8dd7 || (u.type > 0x8b62 && u.type < 0x8dc1)) continue; if (!kinds.includes(u.type)) kinds.push(u.type); const at = kinds.indexOf(u.type); g.uniform1iv(g.getUniformLocation(p, u.name), new Int32Array(u.size).fill(at)); } g.drawArrays(g.TRIANGLES, 0, 3); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } const t3 = performance.now(), wrong = g.getError(); g.deleteProgram(p); await wait(0);
      return { wrong, ms: [t1 - t0, t2 - t1, t3 - t2].map(Math.round), ok, same }; };
    const seen = new Set(), first = []; for (const b of big) { const f = frag(b); if (seen.has(f)) continue; seen.add(f); if (performance.now() > end - 300000) break; const r = await one(b, (f) => f); first.push([r.ms[0] + r.ms[1] + r.ms[2], r.ms, b]); }
    first.sort((x, y) => y[0] - x[0]); say('all big ones once (translate/build/first drawing)', first.map(([, m, b]) => frag(b).length + ' ' + m.join('/')).join(' | ')); const pick = first.slice(0, 3).map((x) => x[2]);
    say('the three slowest', pick.map((b) => frag(b).length));
    const sum = {}; const put = (n, r) => (sum[n] ||= []).push(r);
    for (let round = 0; round < 2; round++) for (const [name, change] of Object.entries(PIECES)) { if (performance.now() > end) break; const a = [], z = []; for (const b of pick) { z.push(await one(b, (f) => f)); a.push(await one(b, change)); } put(name, [z, a]);
      say(name + ' (' + (round + 1) + ')', 'untouched ' + z.map((r) => r.ms.join('/') + (r.ok ? '' : ' FAILED') + (r.wrong ? ' ERR' + r.wrong : '')).join('  ') + '   changed ' + a.map((r) => r.ms.join('/') + (r.ok ? '' : ' FAILED') + (r.wrong ? ' ERR' + r.wrong : '') + (r.same ? ' SAME' : '')).join('  ')); }
    P.quiet = false;
  };
  const raf = window.requestAnimationFrame.bind(window);
  let hook = null;
  window.requestAnimationFrame = (f) => raf((t) => { if (hook) hook(f, t); else f(t); });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let dpr = 0;
  const realDpr = window.devicePixelRatio;
  Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => dpr || realDpr });
  const med = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? +b[b.length >> 1].toFixed(2) : null; };
  let gl, ext;
  const init = () => { gl = P.R.getContext(); ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); };
  const read = async (list) => { // [query, sink]
    for (let i = 0; i < 400 && list.length; i++) { await wait(10);
      while (list.length && gl.getQueryParameter(list[0][0], gl.QUERY_RESULT_AVAILABLE)) { const [q, put] = list.shift(); put(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); } }
    return list.length;
  };
  // whole pictures: time between them, processor time of the game, graphics card time
  P.frames = async (n = 40, settle = 500) => {
    await wait(settle);
    const gap = [], cpu = [], gpu = [], qs = []; let last = 0, tris = 0, calls = 0;
    await new Promise((done) => {
      const end = performance.now() + 9000;
      hook = (f, t) => {
        const now = performance.now(); if (last) gap.push(now - last); last = now;
        let q = null; if (ext) { q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); }
        try { f(t); } finally { if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); qs.push([q, (v) => gpu.push(v)]); } }
        cpu.push(performance.now() - now); if (gap.length >= n || now > end) { hook = null; done(); }
      };
    });
    if (ext) await read(qs);
    const g = med(gap), low = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? +b[Math.floor(b.length * 0.1)].toFixed(2) : null; };
    return { ms: g, mean: +(gap.reduce((a, b) => a + b, 0) / gap.length).toFixed(2), fps: +(1000 / g).toFixed(1), cpu: med(cpu), gpu: med(gpu), best: { ms: low(gap), cpu: low(cpu), gpu: low(gpu) }, n: gap.length };
  };
  const nameOf = (o) => { const ch = []; for (let q = o; q; q = q.parent) if (q.name) ch.unshift(q.name); const n = ch.slice(0, 2).join('>').replace(/\d+/g, '#'); return (n === 'WorldEnvironment' ? n + ' no. ' + o.parent.children.indexOf(o) : n) || '?' + (o.geometry?.type || ''); }; // the ground, its paths, the water and the sky have no names of their own
  // one picture taken apart: by pass, and the main pass by thing
  P.parts = async (rounds = 5) => {
    const R = P.R, o = R.renderBufferDirect, pass = {}, thing = {}, qs = []; let k = 0;
    await new Promise((done) => {
      hook = (f, t) => {
        let cur = null;
        const stop = () => { if (cur && ext) { gl.endQuery(ext.TIME_ELAPSED_EXT); } cur = null; };
        const start = (key, sub) => { const id = key + '\n' + sub; if (cur === id) return; stop(); cur = id; if (!ext) return; const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); const at = k; qs.push([q, (v) => { for (const e of sub ? [pass[key], thing[sub]] : [pass[key]]) e.r[at] = (e.r[at] || 0) + v; }]); };
        // joining the extra edge samples and emptying a picture are work of their own, between the draws
        const undo = ['blitFramebuffer', 'clear', 'clearBufferfv', 'clearBufferfi'].map((n) => { const own = Object.prototype.hasOwnProperty.call(gl, n), was = gl[n]; gl[n] = function (...a) { const t = R.getRenderTarget(), key = (n === 'blitFramebuffer' ? 'join samples ' + (a[8] & gl.DEPTH_BUFFER_BIT ? 'with depth ' : '') + a[2] + 'x' + a[3] : 'empty ' + (t ? t.width + 'x' + t.height : 'screen')); const p = pass[key] || (pass[key] = { ms: 0, r: [], calls: 0, tri: 0 }); p.calls += 1 / rounds; start(key, ''); return was.apply(gl, a); }; return () => { if (own) gl[n] = was; else delete gl[n]; }; });
        R.renderBufferDirect = function (cam, s, geo, mat, obj, g) {
          const tgt = R.getRenderTarget(), size = tgt ? Math.floor(tgt.width) + 'x' + Math.floor(tgt.height) : 'screen';
          const depth = mat.isMeshDepthMaterial || mat.isMeshDistanceMaterial || (cam.isOrthographicCamera && cam.near !== 0 && mat.type !== 'ShaderMaterial' && mat.type !== 'RawShaderMaterial');
          const quad = !cam.isPerspectiveCamera && !depth;
          const key = (depth ? 'shadow ' : quad ? 'effect ' + Object.keys(mat.uniforms || {}).slice(0, 3).join(',') + ' ' : 'world ') + size, sub = !depth && !quad ? nameOf(obj) + ' ' + size : depth ? 'SH ' + nameOf(obj) : '';
          const p = pass[key] || (pass[key] = { ms: 0, r: [], calls: 0, tri: 0 }); if (sub && !thing[sub]) thing[sub] = { ms: 0, r: [], calls: 0, tri: 0 };
          start(key, sub); const b = R.info.render.triangles; const r = o.call(this, cam, s, geo, mat, obj, g); const d = Math.max(0, R.info.render.triangles - b) / rounds;
          p.calls += 1 / rounds; p.tri += d; if (sub) { thing[sub].calls += 1 / rounds; thing[sub].tri += d; }
          return r;
        };
        try { f(t); } catch (e) { k = rounds; P.err = String(e.stack || e).slice(0, 300); } finally { stop(); R.renderBufferDirect = o; undo.forEach((u) => u()); }
        if (++k >= rounds) { hook = null; done(); }
      };
    });
    const lost = ext ? await read(qs) : -1;
    for (const e of [...Object.values(pass), ...Object.values(thing)]) e.ms = e.r.length ? Math.min(...e.r.filter((v) => v > 0)) : 0;
    const show = (m, n) => Object.entries(m).sort((a, b) => b[1].ms - a[1].ms).slice(0, n).map(([a, e]) => `${e.ms.toFixed(2)} ms ${Math.round(e.calls)}x ${(e.tri / 1000).toFixed(0)}k ${a}`);
    const sum = Object.values(pass).reduce((a, e) => [a[0] + e.ms, a[1] + e.calls, a[2] + e.tri], [0, 0, 0]);
    return { total: `${sum[0].toFixed(1)} ms ${Math.round(sum[1])} draws ${(sum[2] / 1000).toFixed(0)}k corners/3`, lost, pass: show(pass, 30), thing: show(thing, 34) };
  };
  const press = () => [...document.querySelectorAll('button')].find((b) => /Graphics:/.test(b.textContent));
  P.level = async (label, ratio) => { // the game's own Graphics button
    dpr = ratio || 0;
    for (let i = 0; i < 12; i++) { press().click(); await wait(120); if (new RegExp('Graphics: ' + label + '$').test(press().textContent.trim())) break; }
    await wait(2500); return press().textContent.trim() + ' ratio ' + P.R.getPixelRatio();
  };
  P.where = () => { let best = null, n = 0; for (const s of P.scenes) { let c = 0; s.traverse(() => c++); if (c > n) { n = c; best = s; } } return best; };
  P.hide = (re) => { const off = []; P.where().traverse((o) => { if ((o.isMesh || o.isPoints) && o.visible && re.test(nameOf(o))) { off.push([o, o.layers.mask]); o.layers.mask = 0; } }); return () => off.forEach(([o, m]) => (o.layers.mask = m)); };
  P.ready = () => { const b = [...document.querySelectorAll('button')].find((x) => /CONTINUE ADVENTURE/.test(x.textContent) && x.offsetParent); return !!b; };
  P.enter = () => [...document.querySelectorAll('button')].find((x) => /CONTINUE ADVENTURE/.test(x.textContent)).click();
  P.fight = () => [...document.querySelectorAll('button')].find((x) => /PRACTICE/.test(x.textContent)).click();
  // the practice battle played for n pictures by a clock and a chance of its own, then left standing: the same place, creatures and camera in every version
  P.still = (n = 420) => new Promise((done) => {
    let q = 11; Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
    const clock = performance.now.bind(performance), raf0 = window.requestAnimationFrame, base = clock(); let k = 0;
    performance.now = () => base + k * (1000 / 60);
    window.requestAnimationFrame = (f) => raf0.call(window, () => { f(performance.now()); });
    const count = () => { k++; if (k < n) return void raf0.call(window, count); const lag = clock() - performance.now(); performance.now = () => clock() - lag; window.requestAnimationFrame = raf0; window.dispatchEvent(new Event('blur')); done(k); }; raf0.call(window, count);
    P.fight();
  });
  // as a player sees it: ten seconds at a time, with the game's own meter (F8) read at the end of each
  // what the game asks for by itself while it is played, each with its moment (BUSY=1)
  const did = (P.did = []); { const wrap = (o, k, f) => { const w = o && o[k]; if (w) o[k] = function (...a) { try { did.push([performance.now(), k + ' ' + f(a, this)]); } catch {} return w.apply(this, a); }; };
    wrap(window, 'fetch', (a) => String(a[0]?.url || a[0]).split('/').pop().slice(0, 40)); wrap(window, 'createImageBitmap', (a) => (a[0].size ? Math.round(a[0].size / 1024) + ' KB' : a[0].width + 'x' + a[0].height)); wrap(window.BaseAudioContext?.prototype, 'decodeAudioData', (a) => Math.round(a[0].byteLength / 1024) + ' KB'); wrap(Worker.prototype, 'postMessage', (a) => (typeof a[0] === 'object' ? JSON.stringify(Object.keys(a[0])) : String(a[0])).slice(0, 60)); wrap(WebGL2RenderingContext.prototype, 'linkProgram', () => '');
    const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src'); Object.defineProperty(HTMLImageElement.prototype, 'src', { ...src, set(v) { did.push([performance.now(), 'image ' + String(v).slice(0, 40)]); src.set.call(this, v); } }); }
  P.real = async (say, rounds = 7) => {
    const c = P.card(); say('card', c); say('programs before this', P.built.length); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F8', key: 'F8', bubbles: true })); dpr = 0;
    const t0 = (window.__t0 = performance.now()), steps = [], keep = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'pv-draw') steps.push(((performance.now() - t0) / 1000).toFixed(1) + 's ' + v); return keep.call(this, k, v); }; // every change of the size the world is drawn at
    for (let k = 0; k < rounds; k++) {
      const from = performance.now(); const gap = []; let last = 0, stop = false; did.length = 0; const see = (t) => { if (last) gap.push(t - last); last = t; if (!stop) raf(see); }; raf(see);
      await wait(10000); stop = true; const b = [...gap].sort((x, y) => x - y), sum = b.reduce((a, x) => a + x, 0);
      const meter = [...document.querySelectorAll('div,span')].map((x) => (x.children.length ? '' : x.textContent)).find((x) => /\d fps/.test(x)) || '';
      say('seconds ' + k * 10 + ' to ' + (k + 1) * 10, { fps: +((1000 * b.length) / sum).toFixed(1), middle: +b[b.length >> 1].toFixed(1), slowest5: +b[Math.floor(b.length * 0.95)].toFixed(1), worst: +b[b.length - 1].toFixed(0), meter, ratio: P.R.getPixelRatio(), draw: localStorage.getItem('pv-draw'), steps: steps.splice(0).join(' | '), built: P.built.filter((b) => b.t >= from).map(title) });
      if (window.__busy) { let g = '', n = 0; for (const [t, w] of did) { const at = ((t - t0) / 1000).toFixed(0); const one = at + 's ' + w; if (one.split(' ').slice(0, 2).join() === g) { n++; continue; } if (n) say('  and more of it', n); n = 0; g = one.split(' ').slice(0, 2).join(); say('  did', one); } if (n) say('  and more of it', n); }
    }
  };
  P.card = () => { init(); const d = gl.getExtension('WEBGL_debug_renderer_info'); return { card: gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER), timer: !!ext, window: innerWidth + 'x' + innerHeight, dpr: realDpr, ratio: P.R.getPixelRatio(), cores: navigator.hardwareConcurrency, mem: navigator.deviceMemory, attrs: JSON.stringify(gl.getContextAttributes()) }; };
  P.compare = async (say) => { say('card', P.card()); for (const [l, r] of [['Medium', 0], ['Medium', 0.75], ['Medium', 0.6], ['Low', 0], ['High', 0]]) { await P.level(l, r); await wait(1500); say(l + ' ' + P.R.getPixelRatio(), await P.frames(60)); if (!r) say(l + ' parts', await P.parts()); } };
  // one long look at whatever is going on (a battle): the level as it is, whole size, then smaller
  P.look = async (say) => {
    P.card(); for (let i = 0, n = -1; i < 40 && n !== P.built.length; i++) { n = P.built.length; await wait(4000); } // until nothing new is built any more
    say('programs so far', P.built.length); await P.level('Medium', 0); await wait(1500); say('Medium', await P.frames(60)); say('Medium parts', await P.parts()); say('Medium again', await P.frames(60));
    await P.level('Medium', 0.6); await wait(1500); say('Medium 0.6', await P.frames(60)); await P.level('Low', 0); await wait(1500); say('Low', await P.frames(60)); say('Low parts', await P.parts());
  };
  // a battle as it goes: which pictures are slow and why (processor or card), what each part of a picture costs, and the same without the effects
  P.battle = async (say) => {
    say('card', P.card());
    const watch = async (label, n) => {
      const row = [], qs = []; let last = 0; P.count = {}; P.tasks = [];
      await new Promise((done) => { const end = performance.now() + 9000; hook = (f, t) => {
        const now = performance.now(), from = P.long.length; const r = { gap: last ? now - last : 0, cpu: 0, gpu: 0, draws: 0 }; last = now;
        let q = null; if (ext) { q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); }
        try { f(t); } finally { if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); qs.push([q, (v) => (r.gpu = v)]); } }
        r.cpu = performance.now() - now; r.draws = P.R.info.render.calls; row.push(r); if (row.length >= n || now > end) { hook = null; done(); }
      }; });
      const calls = Object.entries(P.count).sort((x, y) => y[1][0] - x[1][0]).slice(0, 9).map(([k, c]) => `${k} ${(c[0] / row.length).toFixed(1)} ms ${Math.round(c[1] / row.length)}x`).join(', '), tasks = P.tasks; P.count = P.tasks = null;
      if (ext) await read(qs); const g = med(row.map((r) => r.gap)), f = (v) => +v.toFixed(0);
      say(label, { fps: +(1000 / g).toFixed(1), gap: g, cpu: med(row.map((r) => r.cpu)), gpu: med(row.map((r) => r.gpu)), draw: localStorage.getItem('pv-draw'), ratio: P.R.getPixelRatio(), pictures: row.length, calls, tasks: tasks.length + ' long, ' + tasks.reduce((s, x) => s + x, 0) + ' ms of ' + Math.round(row.reduce((s, r) => s + r.gap, 0)) + ', longest ' + Math.max(0, ...tasks), slow: row.map((r, i) => [i, f(r.gap), f(r.cpu), f(r.gpu)]).filter((r) => r[1] > 1.7 * g).map((r) => r.join('/')).join(' ') });
    };
    await watch('battle, picture/gap/processor/card', 90); say('parts', await P.parts(6)); await watch('again', 60);
    const back = P.hide(/battle-vfx/); await watch('without effects', 40); back(); say('parts later', await P.parts(6));
  };
  // what the panels over the picture cost: the same moments, a few seconds each way, in turns
  P.panels = async (say, rounds = 4, secs = 2.5) => {
    say('card', P.card()); const st = document.createElement('style'); document.head.append(st);
    const ways = { 'as it is': '', 'no blur behind panels': '*,*::before,*::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}', 'no panels at all': '#ui-root,#transition-overlay,#retro-filter-overlay{display:none!important}' }, got = {};
    const blurred = [...document.querySelectorAll('*')].filter((e) => e.offsetParent && getComputedStyle(e).backdropFilter !== 'none').map((e) => e.getBoundingClientRect()); say('blurred panels', { n: blurred.length, points: Math.round(blurred.reduce((s, r) => s + r.width * r.height, 0) / 1000) + 'k' });
    for (let k = 0; k < rounds; k++) for (const w of Object.keys(ways)) {
      st.textContent = ways[w]; await wait(300); const gap = [], end = performance.now() + secs * 1000; let last = 0;
      await new Promise((done) => { const see = (t) => { if (last) gap.push(t - last); last = t; if (performance.now() < end) raf(see); else done(); }; raf(see); });
      (got[w] ||= []).push(gap); const sum = gap.reduce((s, x) => s + x, 0); say(k + ' ' + w, { fps: +((1000 * gap.length) / sum).toFixed(1), worst: Math.round(Math.max(...gap)) });
    }
    st.remove(); for (const w in got) { const g = got[w].flat().sort((x, y) => x - y), sum = g.reduce((s, x) => s + x, 0); say('ALL ' + w, { fps: +((1000 * g.length) / sum).toFixed(1), middle: +med(g).toFixed(1), slowest5: +g[Math.floor(g.length * 0.95)].toFixed(1), worst: Math.round(g[g.length - 1]), pictures: g.length }); }
  };
  // what each part of the world costs the card: the same place with one thing after another taken away, the whole picture in between
  // each thing drawn whole, and its shapes alone (all points left out but one): what is left is the work on corners
  P.only1 = () => { const own = gl.scissor, dis = gl.disable; gl.enable(gl.SCISSOR_TEST); own.call(gl, 0, 0, 1, 1); gl.scissor = () => {}; gl.disable = (c) => (c === gl.SCISSOR_TEST ? undefined : dis.call(gl, c)); return () => { delete gl.scissor; delete gl.disable; dis.call(gl, gl.SCISSOR_TEST); }; };
  P.detail = async (say, short = false) => {
    say('card', P.card().ratio); await wait(1500); say('TRY ' + (TRY || 'nothing'), P.changed);
    const row = (l) => { const m = l.match(/^([\d.]+) ms (\d+)x (\d+)k (.*)$/); return [m[4], +m[1], m[2], m[3]]; };
    const both = {}; const put = (list, k) => { for (const l of list) { const [n, ms, d, t] = row(l); const b = (both[n] ||= { d, t, whole: [], shapes: [] }); b[k].push(ms); } };
    const tot = { whole: [], shapes: [] };
    for (let i = 0; i < (short ? 2 : 3); i++) { const a = await P.parts(10); put([...a.pass, ...a.thing], 'whole'); tot.whole.push(parseFloat(a.total)); if (short) continue; const back = P.only1(); let b; try { b = await P.parts(10); } finally { back(); } put([...b.pass, ...b.thing], 'shapes'); tot.shapes.push(parseFloat(b.total)); }
    const low = (a) => (a.length ? Math.min(...a).toFixed(2) : '-');
    const f = await P.frames(60); say('whole picture', { card: f.gpu, best: f.best.gpu, processor: f.cpu, gap: f.ms, sum: tot });
    say('whole / shapes alone', '\n  ' + Object.entries(both).sort((a, b) => low(b[1].whole) - low(a[1].whole)).slice(0, short ? 16 : 46).map(([n, b]) => low(b.whole) + ' / ' + low(b.shapes) + ' ms ' + b.d + 'x ' + b.t + 'k ' + n).join('\n  '));
  };
  // what lies between the game's own work and the next picture: the page and the browser that lay everything on top of each other
  P.around = async (say, rounds = 6) => {
    say('card', P.card()); const st = document.createElement('style'); document.head.append(st);
    const ways = { 'as it is': '', 'no panels': '#ui-root,#transition-overlay,#retro-filter-overlay{display:none!important}', 'the picture drawn but not shown': '#game-canvas{visibility:hidden!important}', 'neither shown': '#ui-root,#transition-overlay,#retro-filter-overlay{display:none!important}#game-canvas{visibility:hidden!important}' }, got = {};
    for (let k = 0; k < rounds; k++) for (const w of Object.keys(ways)) { st.textContent = ways[w]; const f = await P.frames(40, 400); (got[w] ||= []).push(f); }
    st.remove(); for (const w in got) say(w, { between: med(got[w].map((f) => f.mean)), card: med(got[w].map((f) => f.gpu)), processor: med(got[w].map((f) => f.cpu)), rounds: got[w].map((f) => f.mean + '/' + f.gpu).join(' ') });
  };
  // what the next picture really waits for: the card, the game's own thinking, the calls to the card, or the page around it
  P.bound = async (say, rounds = 5) => {
    say('card', P.card()); const R = P.R, st = document.createElement('style'); document.head.append(st);
    const css = (t) => () => { st.textContent = t; return () => { st.textContent = ''; }; };
    const without = (o, names) => () => { for (const n of names) o[n] = () => {}; return () => { for (const n of names) delete o[n]; }; };
    const own = (o, n, f) => () => { const had = Object.prototype.hasOwnProperty.call(o, n), was = o[n]; o[n] = f; return () => { if (had) o[n] = was; else delete o[n]; }; };
    const draws = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'];
    const calls = []; for (const n in gl) if (typeof gl[n] === 'function' && /^(uniform|bind|active|vertex|enable|disable|use|blend|depth|color|cull|front|stencil|viewport|scissor|polygon)/.test(n)) calls.push(n);
    const ways = {
      'as it is': () => () => {},
      'shapes only, no points coloured': () => { const o = gl.scissor, d = gl.disable; gl.enable(gl.SCISSOR_TEST); o.call(gl, 0, 0, 1, 1); gl.scissor = () => {}; gl.disable = (c) => (c === gl.SCISSOR_TEST ? undefined : d.call(gl, c)); return () => { delete gl.scissor; delete gl.disable; d.call(gl, gl.SCISSOR_TEST); }; },
      'nothing drawn, all the rest done': without(gl, draws),
      'nothing drawn and no settings either': without(gl, [...draws, ...calls]),
      'no picture at all, only the thinking': own(R, 'render', () => {}),
      'the picture drawn but not shown': css('#game-canvas{visibility:hidden!important}'),
      'no panels': css('#ui-root,#transition-overlay,#retro-filter-overlay{display:none!important}'),
    }, got = {};
    for (let k = 0; k < rounds; k++) for (const w of Object.keys(ways)) { const back = ways[w](); let f; try { f = await P.frames(40, 250); } finally { back(); R.resetState(); } (got[w] ||= []).push(f); }
    st.remove(); for (const w in got) say(w, { between: med(got[w].map((f) => f.mean)), card: med(got[w].map((f) => f.gpu)), processor: med(got[w].map((f) => f.cpu)), rounds: got[w].map((f) => f.mean).join(' ') });
    P.count = {}; const n0 = 30; await P.frames(n0, 100); const c = Object.entries(P.count).sort((x, y) => y[1][0] - x[1][0]); P.count = null;
    say('calls to the card in a picture', Math.round(c.reduce((q, [, v]) => q + v[1], 0) / n0) + ' in ' + (c.reduce((q, [, v]) => q + v[0], 0) / n0).toFixed(1) + ' ms: ' + c.slice(0, 16).map(([k, v]) => `${k} ${(v[0] / n0).toFixed(2)} ms ${Math.round(v[1] / n0)}x`).join(', '));
  };
  P.world = async (say, most = 16, n = 26) => {
    say('card', P.card()); const R = P.R, fr = async () => { const f = await P.frames(n, 160); return f.gpu ?? f.cpu; };
    const first = await P.parts(8); say('parts', first);
    const names = first.thing.map((l) => l.match(/^[\d.]+ ms \d+x \d+k (?!SH )(.*) \d+x\d+$/)?.[1]).filter(Boolean).slice(0, most), out = []; let base = [await fr()];
    const esc = (t) => t.replace(/[.*+?^${}()|[\]\\#]/g, (c) => (c === '#' ? '#' : '\\' + c));
    const tryIt = async (name, on) => { const off = await on(); let v; try { v = await fr(); } finally { await off?.(); } const b = await fr(); out.push([name, (base[base.length - 1] + b) / 2 - v, v]); base.push(b); };
    const only1 = () => { const own = gl.scissor, dis = gl.disable; gl.enable(gl.SCISSOR_TEST); own.call(gl, 0, 0, 1, 1); gl.scissor = () => {}; gl.disable = (c) => (c === gl.SCISSOR_TEST ? undefined : dis.call(gl, c)); return () => { delete gl.scissor; delete gl.disable; dis.call(gl, gl.SCISSOR_TEST); }; };
    await tryIt('every point left out, shapes only', only1);
    await tryIt('sun shadow kept from before', () => { R.shadowMap.autoUpdate = false; return () => { R.shadowMap.autoUpdate = true; }; });
    for (const n of names) await tryIt('without ' + n, () => P.hide(new RegExp('^' + esc(n) + '$')));
    for (const [n, re] of [['all grass and flowers', /Grass|Meadow|Flower|Clover/i], ['all trees', /Tree/i], ['far land', /Backdrop|Horizon|Land/i], ['people and creatures', /creature|character|person/i]]) await tryIt('without ' + n, () => P.hide(re));
    let sun = null; P.where().traverse((o) => { if (o.isDirectionalLight && o.castShadow) sun = o; });
    if (sun) await tryIt('sun shadow at half size', () => { const m = sun.shadow.mapSize, w = m.x; const set = (v) => { m.set(v, v); sun.shadow.map?.dispose(); sun.shadow.map = null; }; set(w / 2); return () => set(w); });
    say('whole picture, ms on the card', base.map((v) => +v.toFixed(1)).join(' ')); say('saved by', '\n  ' + out.map(([n, d, v]) => d.toFixed(2) + ' ms (' + v.toFixed(1) + ') ' + n).join('\n  '));
  };
  P.trial = async (say) => { P.card(); await P.level('Medium', 0); await wait(3000); say('TRY ' + (TRY || 'nothing') + ' ' + JSON.stringify(P.changed), await P.frames(60)); };
  P.all = async (say) => {
    say('card', P.card());
    say('start', await P.level('Medium', 0)); await wait(3000);
    say('Medium', await P.frames(60)); say('Medium parts', await P.parts());
    for (const r of [0.75, 0.5, 0.25]) { await P.level('Medium', r); say('Medium at ' + r, await P.frames()); }
    await P.level('Medium', 0);
    for (const [n, re] of [['no grass', /Grass|Meadow/i], ['no trees', /Tree/i], ['no far land', /Backdrop/i]]) { const back = P.hide(re); say(n, await P.frames()); back(); }
    P.R.shadowMap.autoUpdate = false; say('shadow map not redrawn', await P.frames()); P.R.shadowMap.autoUpdate = true;
    for (const l of ['Low', 'High']) { say(l + ' set', await P.level(l, 0)); await wait(2000); say(l, await P.frames()); say(l + ' parts', await P.parts()); }
    say('done', true);
  };
})();

// build.mjs, `pack.mjs body` and anatomy.mjs in one go, with nothing but the meshoptimizer that the game itself uses:
// merges a creature design made in Blender (tools/blender/evolve/*.py -> JSON) into a skinned, compressed GLB.
// Usage: node build-light.mjs <spec.json|-> <source.glb> <models dir> <design.json...>
// Writes <models dir>/mon-evo-<id>.glb and prints the line for src/models/creatureAnatomy.ts.
// spec: { "*": { lid, fur: [colour names], fluff, shine: { colour: 0.5 } }, "<id>": { ...the same, only for this one } }
// PLAIN=<dir> also writes the models uncompressed there (Blender cannot open the compressed ones).
import fs from 'fs'; import path from 'path'; import zlib from 'zlib';
import { MeshoptEncoder } from 'meshoptimizer';
await MeshoptEncoder.ready;
const GRID = 32;
const [specPath, sourcePath, outDir, ...designs] = process.argv.slice(2);
const spec = specPath === '-' ? {} : JSON.parse(fs.readFileSync(specPath, 'utf8'));

// ---- small matrices (column major, like glTF)
const mul = (a, b) => { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const at = (m, p) => [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
const three = (m) => [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]];
const inv3 = (m) => { const [[a, b, c], [d, e, f], [g, h, i]] = m, q = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g); return [[(e * i - f * h) / q, (c * h - b * i) / q, (b * f - c * e) / q], [(f * g - d * i) / q, (a * i - c * g) / q, (c * d - a * f) / q], [(d * h - e * g) / q, (b * g - a * h) / q, (a * e - b * d) / q]]; };
const turn = (m) => m[0].map((_, k) => m.map((r) => r[k])), by = (m, v) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const eye = () => { const m = new Float64Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
function solve(a, b) { const k = a.length, c = b[0].length, g = a.map((r, i) => [...r, ...b[i]]); for (let q = 0; q < k; q++) { let p = q; for (let r = q + 1; r < k; r++) if (Math.abs(g[r][q]) > Math.abs(g[p][q])) p = r; [g[q], g[p]] = [g[p], g[q]]; const d = g[q][q]; for (let j = q; j < k + c; j++) g[q][j] /= d; for (let r = 0; r < k; r++) if (r !== q) { const f = g[r][q]; if (f) for (let j = q; j < k + c; j++) g[r][j] -= f * g[q][j]; } } return g.map((r) => r.slice(k)); }

// ---- the source model
const src = fs.readFileSync(sourcePath), jl = src.readUInt32LE(12), J = JSON.parse(src.subarray(20, 20 + jl)), bin = src.subarray(28 + jl);
const KIND = { 5120: [1, 'readInt8', 127], 5121: [1, 'readUInt8', 255], 5122: [2, 'readInt16LE', 32767], 5123: [2, 'readUInt16LE', 65535], 5125: [4, 'readUInt32LE', 1], 5126: [4, 'readFloatLE', 1] }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function read(i) { const a = J.accessors[i], v = J.bufferViews[a.bufferView], [s, f, n] = KIND[a.componentType], w = WIDE[a.type], st = v.byteStride ?? s * w, o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return Array.from({ length: a.count }, (_, k) => Array.from({ length: w }, (_, c) => { const x = bin[f](o + k * st + c * s); return a.normalized ? Math.max(-1, x / n) : x; })); }
const holder = J.nodes.findIndex((n) => n.mesh !== undefined && n.skin !== undefined), prim = J.meshes[J.nodes[holder].mesh].primitives[0], skin = J.skins[J.nodes[holder].skin];
const names = skin.joints.map((j) => J.nodes[j].name), jointOf = new Map(names.map((n, i) => [n, i])), ibm = read(skin.inverseBindMatrices);
const S = { pos: read(prim.attributes.POSITION), nor: read(prim.attributes.NORMAL), uv: read(prim.attributes.TEXCOORD_0), jnt: read(prim.attributes.JOINTS_0), wgt: read(prim.attributes.WEIGHTS_0).map((w) => { const s = w.reduce((a, b) => a + b); return w.map((x) => x / s); }), idx: read(prim.indices).map((x) => x[0]) }, n = S.pos.length;
const local = (q) => { if (q.matrix) return Float64Array.from(q.matrix); const [x, y, z, w] = q.rotation ?? [0, 0, 0, 1], s = q.scale ?? [1, 1, 1], t = q.translation ?? [0, 0, 0]; return Float64Array.from([(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, ...t, 1]); };
const parent = new Map(J.nodes.flatMap((q, i) => (q.children ?? []).map((c) => [c, i]))), world = (i) => (parent.has(i) ? mul(world(parent.get(i)), local(J.nodes[i])) : local(J.nodes[i]));
/** The palette: a small png of flat colours. */
function palettePng() { const im = J.images[0], v = J.bufferViews[im.bufferView], b = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength); let o = 8, w, h, type, depth, plte, data = []; while (o < b.length) { const l = b.readUInt32BE(o), k = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + l); if (k === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; type = d[9]; } if (k === 'PLTE') plte = d; if (k === 'IDAT') data.push(d); o += 12 + l; }
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type], bpp = Math.max(1, ch * depth >> 3), st = Math.ceil(w * ch * depth / 8), raw = zlib.inflateSync(Buffer.concat(data)), px = Buffer.alloc(h * st);
  for (let y = 0; y < h; y++) for (let x = 0; x < st; x++) { const f = raw[y * (st + 1)], c = raw[y * (st + 1) + 1 + x], A = x >= bpp ? px[y * st + x - bpp] : 0, B = y ? px[(y - 1) * st + x] : 0, C = x >= bpp && y ? px[(y - 1) * st + x - bpp] : 0, p = A + B - C, pa = Math.abs(p - A), pb = Math.abs(p - B), pc = Math.abs(p - C); px[y * st + x] = c + [0, A, B, (A + B) >> 1, pa <= pb && pa <= pc ? A : pb <= pc ? B : C][f]; }
  const out = Buffer.alloc(GRID * GRID * 3); for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) { const X = Math.floor((x + 0.5) * w / GRID), Y = Math.floor((y + 0.5) * h / GRID); let q; if (type === 3) { const v = depth === 8 ? px[Y * st + X] : (px[Y * st + (X * depth >> 3)] >> (8 - depth - (X * depth) % 8)) & ((1 << depth) - 1); q = plte.subarray(v * 3, v * 3 + 3); } else q = ch < 3 ? [px[Y * st + X * ch], px[Y * st + X * ch], px[Y * st + X * ch]] : px.subarray(Y * st + X * ch, Y * st + X * ch + 3); out.set(q.slice(0, 3), (y * GRID + x) * 3); } return out; }
const CRC = Array.from({ length: 256 }, (_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }), crc = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function png(rgb) { const chunk = (k, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(k, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; }, h = Buffer.alloc(13); h.writeUInt32BE(GRID); h.writeUInt32BE(GRID, 4); h[8] = 8; h[9] = 2; const raw = Buffer.alloc(GRID * (GRID * 3 + 1)); for (let y = 0; y < GRID; y++) rgb.copy(raw, y * (GRID * 3 + 1) + 1, y * GRID * 3, (y + 1) * GRID * 3); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]); }
const cellOf = (t) => [Math.min(GRID - 1, Math.floor(t[0] * GRID)), Math.min(GRID - 1, Math.floor(t[1] * GRID))], cellUv = (c) => [(c[0] + 0.5) / GRID, (c[1] + 0.5) / GRID];

for (const file of designs) {
  const id = path.basename(file, '.json'), D = JSON.parse(fs.readFileSync(file, 'utf8')); if (D.body.rest.length !== n) throw new Error(`${id}: the design has ${D.body.rest.length} points, the model ${n}`);
  const M = { pos: S.pos.map((p) => p.slice()), nor: S.nor.map((p) => p.slice()), uv: S.uv.slice(), jnt: S.jnt.map((p) => p.slice()), wgt: S.wgt.map((p) => p.slice()), idx: S.idx.slice() };
  // ---- Blender space -> bind space: the two poses Blender may have shown are tried
  const skinWith = (mats, j, w) => { const o = new Float64Array(16); for (let k = 0; k < 4; k++) if (w[k] > 0) for (let e = 0; e < 16; e++) o[e] += mats[j[k]][e] * w[k]; return o; };
  let worst = Infinity, mats, fit;
  for (const c of [skin.joints.map(eye), skin.joints.map((j, i) => mul(world(j), ibm[i]))]) {
    const rest = M.pos.map((p, i) => at(skinWith(c, M.jnt[i], M.wgt[i]), p)), A = Array.from({ length: 4 }, () => [0, 0, 0, 0]), B = Array.from({ length: 4 }, () => [0, 0, 0]);
    D.body.rest.forEach((p, i) => { const x = [...p, 1]; for (let a = 0; a < 4; a++) { for (let b = 0; b < 4; b++) A[a][b] += x[a] * x[b]; for (let k = 0; k < 3; k++) B[a][k] += x[a] * rest[i][k]; } });
    const f = solve(A, B); let err = 0, size = 0; D.body.rest.forEach((p, i) => { err = Math.max(err, dist([0, 1, 2].map((k) => p[0] * f[0][k] + p[1] * f[1][k] + p[2] * f[2][k] + f[3][k]), rest[i])); size = Math.max(size, Math.hypot(...rest[i])); });
    if (err / size < worst) { worst = err / size; mats = c; fit = f; }
  }
  if (worst > 2e-3) throw new Error(id + ': the design does not line up with the model, ' + worst);
  const toWorld = (p) => [0, 1, 2].map((k) => p[0] * fit[0][k] + p[1] * fit[1][k] + p[2] * fit[2][k] + fit[3][k]), lin = turn([fit[0], fit[1], fit[2]]), nm = turn(inv3(lin));
  const flipped = lin[0][0] * (lin[1][1] * lin[2][2] - lin[1][2] * lin[2][1]) - lin[0][1] * (lin[1][0] * lin[2][2] - lin[1][2] * lin[2][0]) + lin[0][2] * (lin[1][0] * lin[2][1] - lin[1][1] * lin[2][0]) < 0;
  const memo = new Map(), back = (j, w) => { const k = j.join() + w.join(); if (!memo.has(k)) { const m = skinWith(mats, j, w), t = three(m); if (memo.size > 5000) memo.clear(); memo.set(k, { i: inv3(t), t: turn(t), o: [m[12], m[13], m[14]] }); } return memo.get(k); };
  const toBind = (p, j, w) => { const b = back(j, w), q = toWorld(p); return by(b.i, [q[0] - b.o[0], q[1] - b.o[1], q[2] - b.o[2]]); }, toBindN = (v, j, w) => unit(by(back(j, w).t, by(nm, v)));
  // ---- colours go into squares of the palette that the body does not use
  const pal = palettePng(), paint = D.body.paint, used = new Set(); for (let i = 0; i < n; i++) if (!paint[i]) used.add(cellOf(M.uv[i]).join());
  const cells = {}; let cur = 0; for (const [name, hex] of Object.entries(D.colors)) { while (used.has((cur % GRID) + ',' + Math.floor(cur / GRID))) cur++; const c = [cur % GRID, Math.floor(cur / GRID)], v = parseInt(hex.slice(1), 16); cur++; pal.set([v >> 16, (v >> 8) & 255, v & 255], (c[1] * GRID + c[0]) * 3); cells[name] = c; }
  const cellFor = (name) => { if (!cells[name]) throw new Error(id + ': unknown colour ' + name); return cells[name]; };
  // ---- the body
  const bound = new Set(); for (const [bone, ids] of Object.entries(D.body.rebind ?? {})) for (const i of ids) { const v = by(three(skinWith(mats, M.jnt[i], M.wgt[i])), M.nor[i]); M.jnt[i] = [jointOf.get(bone), 0, 0, 0]; M.wgt[i] = [1, 0, 0, 0]; M.nor[i] = unit(by(back(M.jnt[i], M.wgt[i]).i, v)); bound.add(i); }
  const moved = (i) => dist(D.body.pos[i], D.body.rest[i]) > 1e-5; for (let i = 0; i < n; i++) { if (bound.has(i) || moved(i)) M.pos[i] = toBind(D.body.pos[i], M.jnt[i], M.wgt[i]); M.uv[i] = cellUv(paint[i] ? cellFor(paint[i]) : cellOf(M.uv[i])); }
  { const key = (i) => D.body.rest[i].map((v) => Math.round(v * 2e4)).join() + '|' + M.nor[i].map((v) => Math.round(v * 50)).join(), g = new Map(), of = M.pos.map((_, i) => { const k = key(i); if (!g.has(k)) g.set(k, g.size); return g.get(k); }), sum = Array.from({ length: g.size }, () => [0, 0, 0]);
    for (let t = 0; t < M.idx.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => M.idx[t + k]), u = M.pos[b].map((v, k) => v - M.pos[a][k]), v = M.pos[c].map((v, k) => v - M.pos[a][k]), f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const q of [a, b, c]) f.forEach((x, k) => (sum[of[q]][k] += x)); }
    for (let i = 0; i < n; i++) if (moved(i) && Math.hypot(...sum[of[i]]) > 1e-12) M.nor[i] = unit(sum[of[i]]); }
  // a triangle with corners of different colours gets one colour
  { const copies = new Map(); for (let t = 0; t < M.idx.length; t += 3) { const tri = [0, 1, 2].map((k) => M.idx[t + k]), k = tri.map((v) => cellOf(M.uv[v]).join()); if (k[0] === k[1] && k[1] === k[2]) continue; const pick = k[1] === k[2] ? 1 : 0; for (let q = 0; q < 3; q++) { if (k[q] === k[pick]) continue; const w = tri[q] + '|' + k[pick]; if (!copies.has(w)) { copies.set(w, M.pos.length); for (const a of ['pos', 'nor', 'jnt', 'wgt']) M[a].push(M[a][tri[q]].slice()); M.uv.push(M.uv[tri[pick]].slice()); } M.idx[t + q] = copies.get(w); } } }
  // ---- the parts
  const dom = Array.from({ length: n }, (_, i) => names[M.jnt[i][M.wgt[i].indexOf(Math.max(...M.wgt[i]))]]);
  const near = (p, allowed, count) => { const best = []; for (let i = 0; i < n; i++) { if (allowed && !allowed.has(dom[i])) continue; const e = D.body.pos[i], d = (p[0] - e[0]) ** 2 + (p[1] - e[1]) ** 2 + (p[2] - e[2]) ** 2; if (best.length < count || d < best.at(-1).d) { best.push({ d, i }); best.sort((a, b) => a.d - b.d); if (best.length > count) best.pop(); } } if (!best.length) throw new Error(id + ': nothing of the body near ' + [...allowed]); const acc = {}; for (const { d, i } of best) for (let k = 0; k < 4; k++) if (M.wgt[i][k] > 0) acc[names[M.jnt[i][k]]] = (acc[names[M.jnt[i][k]]] ?? 0) + M.wgt[i][k] / (Math.sqrt(d) + 1e-4); return four(acc); };
  const four = (table) => { const top = Object.entries(table).sort((a, b) => b[1] - a[1]).slice(0, 4), s = top.reduce((a, e) => a + e[1], 0), j = [0, 0, 0, 0], w = [0, 0, 0, 0]; top.forEach(([b, x], k) => { if (!jointOf.has(b)) throw new Error(id + ': no joint ' + b); j[k] = jointOf.get(b); w[k] = x / s; }); return { j, w }; };
  const balls = [], irises = [], usedNames = new Set(paint.filter(Boolean));
  for (const part of D.parts) {
    const [mode, arg] = part.bind.split(':'), uv = cellUv(cellFor(part.color)), base = M.pos.length, allowed = arg && mode !== 'rigid' ? new Set(arg.split(',')) : null; usedNames.add(part.color);
    const fixed = mode === 'rigid' ? four({ [arg]: 1 }) : mode === 'near' ? near(part.anchor ?? [0, 1, 2].map((k) => part.pos.reduce((s, p) => s + p[k], 0) / part.pos.length), allowed, 5) : null;
    part.pos.forEach((p, i) => { const s = fixed ?? (mode === 'given' ? four(part.weights[i]) : near(p, allowed, 3)); M.pos.push(toBind(p, s.j, s.w)); M.nor.push(toBindN(part.nor[i], s.j, s.w)); M.uv.push(uv); M.jnt.push(s.j.slice()); M.wgt.push(s.w.slice()); });
    for (let t = 0; t < part.idx.length; t += 3) { const [a, b, c] = part.idx.slice(t, t + 3); M.idx.push(base + a, base + (flipped ? c : b), base + (flipped ? b : c)); }
    if (part.color === 'eyewhite' && part.name.startsWith('eye')) balls.push([base, M.pos.length]); if (part.color === 'iris') irises.push([base, M.pos.length]);
  }
  // ---- small numbers: positions in 14 bits of a cube round the model, which goes into the bind matrices
  const seen = new Set(M.idx), lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (const i of seen) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], M.pos[i][k]); hi[k] = Math.max(hi[k], M.pos[i][k]); }
  const mid = lo.map((v, k) => (v + hi[k]) / 2), half = Math.max(...hi.map((v, k) => (v - lo[k]) / 2)), Q = Float64Array.from([half, 0, 0, 0, 0, half, 0, 0, 0, 0, half, 0, ...mid, 1]), q14 = (x) => Math.round(Math.round(Math.max(-1, Math.min(1, x)) * 8191) / 8191 * 32767);
  const put = M.pos.map((p) => p.map((v, k) => q14((v - mid[k]) / half)));
  // ---- the same corner only once, in the order the compressor likes
  const weld = new Map(), keep = [], to = new Uint32Array(M.pos.length), byte = M.wgt.map((w) => { const b = w.map((x) => Math.round(x * 255)); b[b.indexOf(Math.max(...b))] += 255 - b.reduce((a, c) => a + c); return b; }), nb = M.nor.map((v) => v.map((x) => Math.round(x * 127))), ub = M.uv.map((v) => v.map((x) => Math.round(Math.round(x * 4095) / 4095 * 65535)));
  for (const i of M.idx) { const k = put[i].join() + '|' + nb[i].join() + '|' + ub[i].join() + '|' + M.jnt[i].map((j, g) => (byte[i][g] ? j : 0)).join() + '|' + byte[i].join(); if (!weld.has(k)) { weld.set(k, keep.length); keep.push(i); } to[i] = weld.get(k); }
  let index = new Uint32Array(M.idx.length); M.idx.forEach((v, i) => (index[i] = to[v])); { const t = []; for (let i = 0; i < index.length; i += 3) if (index[i] !== index[i + 1] && index[i + 1] !== index[i + 2] && index[i] !== index[i + 2]) t.push(index[i], index[i + 1], index[i + 2]); index = Uint32Array.from(t); }
  const [remap, count] = MeshoptEncoder.reorderMesh(index, true, true), order = new Array(count); keep.forEach((v, i) => { if (remap[i] !== 0xffffffff) order[remap[i]] = v; }); if (count > 65535) throw new Error(id + ': too many points');
  const col = (T, w, st, f) => { const o = new T(count * st / T.BYTES_PER_ELEMENT); order.forEach((v, i) => { for (let k = 0; k < w; k++) o[i * st / T.BYTES_PER_ELEMENT + k] = f(v, k); }); return new Uint8Array(o.buffer); };
  const I16 = Uint16Array.from(index), ex = [0, 1, 2].map((k) => Math.max(...order.map((v) => put[v][k]))), nx = [0, 1, 2].map((k) => Math.min(...order.map((v) => put[v][k])));
  const bufs = [ // [bytes, stride, count, target, mode]
    [new Uint8Array(I16.buffer), 2, I16.length, 34963, 'TRIANGLES'], [col(Int16Array, 3, 8, (v, k) => put[v][k]), 8, count, 34962, 'ATTRIBUTES'], [col(Int8Array, 3, 4, (v, k) => nb[v][k]), 4, count, 34962, 'ATTRIBUTES'],
    [col(Uint16Array, 2, 4, (v, k) => ub[v][k]), 4, count, 34962, 'ATTRIBUTES'], [col(Uint8Array, 4, 4, (v, k) => (byte[v][k] ? M.jnt[v][k] : 0)), 4, count, 34962, 'ATTRIBUTES'], [col(Uint8Array, 4, 4, (v, k) => byte[v][k]), 4, count, 34962, 'ATTRIBUTES']];
  const bind = Buffer.alloc(ibm.length * 64); ibm.forEach((m, i) => mul(m, Q).forEach((v, k) => bind.writeFloatLE(v, i * 64 + k * 4)));
  function write(out, pressed) {
    const parts = [], views = []; let o = 0, wide = 0; const push = (b) => { const p = o; parts.push(b, Buffer.alloc((4 - (b.length % 4)) % 4)); o += b.length + (4 - (b.length % 4)) % 4; return p; };
    const im = png(pal); views.push({ buffer: 0, byteOffset: push(im), byteLength: im.length }); views.push({ buffer: 0, byteOffset: push(bind), byteLength: bind.length });
    for (const [b, st, c, target, mode] of bufs) {
      if (!pressed) { views.push({ buffer: 0, byteOffset: push(Buffer.from(b)), byteLength: b.length, target, ...(target === 34962 ? { byteStride: st } : {}) }); continue; }
      const e = mode === 'TRIANGLES' ? MeshoptEncoder.encodeIndexBuffer(b, c, st) : MeshoptEncoder.encodeVertexBuffer(b, c, st);
      views.push({ buffer: 1, byteOffset: wide, byteLength: b.length, target, ...(target === 34962 ? { byteStride: st } : {}), extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: push(Buffer.from(e)), byteLength: e.length, mode, byteStride: st, count: c } } }); wide += Math.ceil(b.length / 4) * 4;
    }
    const acc = (type, componentType, c, bufferView, normalized, more = {}) => ({ type, componentType, count: c, bufferView, byteOffset: 0, ...(normalized ? { normalized } : {}), ...more });
    const G = { asset: { generator: 'pocket-valley build-light', version: '2.0' }, extensionsUsed: [...(pressed ? ['EXT_meshopt_compression'] : []), 'KHR_mesh_quantization'], extensionsRequired: [...(pressed ? ['EXT_meshopt_compression'] : []), 'KHR_mesh_quantization'],
      scene: J.scene ?? 0, scenes: J.scenes, nodes: J.nodes, skins: [{ ...skin, inverseBindMatrices: 6 }], images: [{ name: 'Atlas_Monsters', mimeType: 'image/png', bufferView: 0 }], textures: J.textures, samplers: J.samplers, materials: J.materials, meshes: [{ name: J.meshes[J.nodes[holder].mesh].name, primitives: [{ mode: 4, material: prim.material, attributes: { POSITION: 1, NORMAL: 2, TEXCOORD_0: 3, JOINTS_0: 4, WEIGHTS_0: 5 }, indices: 0 }] }],
      accessors: [acc('SCALAR', 5123, I16.length, 2), acc('VEC3', 5122, count, 3, true, { max: ex, min: nx }), acc('VEC3', 5120, count, 4, true), acc('VEC2', 5123, count, 5, true), acc('VEC4', 5121, count, 6), acc('VEC4', 5121, count, 7, true), acc('MAT4', 5126, ibm.length, 1)],
      bufferViews: views, buffers: [{ byteLength: o }, ...(pressed ? [{ byteLength: wide, extensions: { EXT_meshopt_compression: { fallback: true } } }] : [])] };
    for (const k of Object.keys(G)) if (G[k] === undefined) delete G[k];
    const js = Buffer.from(JSON.stringify(G)), pad = Buffer.alloc((4 - (js.length % 4)) % 4, 32), body = Buffer.concat(parts), head = Buffer.alloc(20), h2 = Buffer.alloc(8); head.write('glTF', 0, 'latin1'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + js.length + pad.length + body.length, 8); head.writeUInt32LE(js.length + pad.length, 12); head.write('JSON', 16, 'latin1'); h2.writeUInt32LE(body.length); h2.write('BIN\0', 4, 'latin1'); fs.writeFileSync(out, Buffer.concat([head, js, pad, h2, body]));
  }
  const out = path.join(outDir, `mon-evo-${id}.glb`); write(out, true); if (process.env.PLAIN) write(path.join(process.env.PLAIN, `mon-evo-${id}.glb`), false);
  // ---- where its eyes are and what its colours are made of
  const s = { ...spec['*'], ...spec[id] }, f4 = (x) => String(Math.round(x * 1e4) / 1e4).replace(/^-0\./, '-.'), box = ([a, b]) => { const l = [9, 9, 9], h = [-9, -9, -9]; for (let i = a; i < b; i++) for (let k = 0; k < 3; k++) { l[k] = Math.min(l[k], put[i][k] / 32767); h[k] = Math.max(h[k], put[i][k] / 32767); } return l.map((v, k) => (v + h[k]) / 2); };
  const eyes = balls.map((b) => { const c = box(b), r = put.slice(b[0], b[1]).map((p) => dist(p.map((v) => v / 32767), c)).sort((a, b) => a - b), i = irises.map(box).sort((a, b) => dist(a, c) - dist(b, c))[0], d = dist(i, c); return [...c, r[r.length >> 1], ...i.map((v, k) => (v - c[k]) / d), c[0] > mid[0] ? 2 : -2]; }).flat();
  eyes.forEach((v, i) => { if (i % 8 === 7) eyes[i] = i < 8 ? 2 : -2; });
  const SHINE = { eyewhite: 0.06, iris: 0.06, pupil: 0.06, glint: 0.06, nose: 0.3, gold: 0.3, brass: 0.3, gem: 0.14, ...spec['*']?.shine, ...spec[id]?.shine }, furs = [...(s.fur ?? [])].filter((c) => cells[c] && usedNames.has(c));
  console.log(`  'mon-evo-${id}': { lid: 0x${D.colors[s.lid ?? 'fur'].slice(1)}, eyes: [${eyes.map(f4).join(', ')}], fur: [${furs.map((c) => `'${cells[c]}'`).join(', ')}], fluff: ${s.fluff ?? 0.1}, wear: { ${Object.keys(cells).filter((c) => usedNames.has(c)).map((c) => `'${cells[c]}': ${furs.includes(c) ? 0.85 : SHINE[c] ?? 0.5}`).join(', ')} } },`);
  console.error(id, D.parts.length, 'parts,', index.length / 3, 'triangles,', count, 'points,', Math.round(fs.statSync(out).size / 1024), 'KB, off by', worst.toExponential(1));
}

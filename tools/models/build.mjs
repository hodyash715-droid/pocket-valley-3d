// Merges a creature design made in Blender (tools/blender/evolve/*.py -> JSON) into a skinned GLB.
// The body keeps its skeleton and skin weights; reshaped vertices, new colours and new parts are written in.
// The result carries no animation: the game plays the source model's clips on it.
// Usage: node build.mjs <design.json> <source.glb> <out.glb>
import fs from 'fs';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, prune, dedup, quantize } from '@gltf-transform/functions';
import { Model, GRID, cellUv, mat4, vec3 } from './meshkit.mjs';
import { mat3 } from 'gl-matrix';

const [designPath, sourcePath, outPath] = process.argv.slice(2);
const design = JSON.parse(fs.readFileSync(designPath, 'utf8'));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(sourcePath);
doc.setLogger({ debug() {}, info() {}, warn() {}, error: console.error });
await doc.transform(dequantize());
const m = new Model(doc);
const n = m.original;
if (design.body.rest.length !== n) throw new Error(`vertex count differs: design ${design.body.rest.length}, model ${n}`);

// ---- Blender space -> the model's bind space: least-squares affine fit over the body's own vertices
function solve(a, b) { // Gauss-Jordan, a is k x k, b is k x c
  const k = a.length, c = b[0].length;
  const aug = a.map((row, i) => [...row, ...b[i]]);
  for (let col = 0; col < k; col++) {
    let piv = col;
    for (let r = col + 1; r < k; r++) if (Math.abs(aug[r][col]) > Math.abs(aug[piv][col])) piv = r;
    [aug[col], aug[piv]] = [aug[piv], aug[col]];
    const d = aug[col][col];
    for (let j = col; j < k + c; j++) aug[col][j] /= d;
    for (let r = 0; r < k; r++) if (r !== col) { const f = aug[r][col]; if (f) for (let j = col; j < k + c; j++) aug[r][j] -= f * aug[col][j]; }
  }
  return aug.map((row) => row.slice(k));
}
// Blender shows the mesh in the armature's rest pose. That is the bind pose of the skin Blender read first,
// so three readings are tried and the one that lines up with the design is used: this skin's own bind pose,
// another skin's bind pose (a model with a second mesh), or the nodes' default pose.
const ibm = m.skin.getInverseBindMatrices().getArray();
const own = (i) => ibm.slice(i * 16, i * 16 + 16);
const candidates = [m.joints.map(() => mat4.create())];
for (const other of doc.getRoot().listSkins()) {
  if (other === m.skin) continue;
  const oj = other.listJoints(), oi = other.getInverseBindMatrices().getArray();
  const rest = new Map(oj.map((j, i) => [j, mat4.invert(mat4.create(), oi.slice(i * 16, i * 16 + 16))]));
  if (m.joints.every((j) => rest.has(j))) candidates.push(m.joints.map((j, i) => mat4.multiply(mat4.create(), rest.get(j), own(i))));
}
candidates.push(m.joints.map((j, i) => mat4.multiply(mat4.create(), j.getWorldMatrix(), own(i))));
let skinMat, fit, worst = Infinity;
function skinWith(mats, jnt, wgt) {
  const out = new Float32Array(16);
  for (let k = 0; k < 4; k++) if (wgt[k] > 0) { const sm = mats[jnt[k]]; for (let e = 0; e < 16; e++) out[e] += sm[e] * wgt[k]; }
  return out;
}
for (const mats of candidates) {
  const rest = m.pos.map((p, i) => vec3.transformMat4([], p, skinWith(mats, m.jnt[i], m.wgt[i])));
  const ata = Array.from({ length: 4 }, () => [0, 0, 0, 0]), atb = Array.from({ length: 4 }, () => [0, 0, 0]);
  for (let i = 0; i < n; i++) {
    const x = [...design.body.rest[i], 1], y = rest[i];
    for (let a = 0; a < 4; a++) { for (let b = 0; b < 4; b++) ata[a][b] += x[a] * x[b]; for (let c = 0; c < 3; c++) atb[a][c] += x[a] * y[c]; }
  }
  const f = solve(ata, atb); // 4 x 3: rows are the x, y, z and constant terms
  let err = 0, size = 0;
  for (let i = 0; i < n; i++) {
    const p = design.body.rest[i];
    err = Math.max(err, vec3.distance([0, 1, 2].map((c) => p[0] * f[0][c] + p[1] * f[1][c] + p[2] * f[2][c] + f[3][c]), rest[i]));
    size = Math.max(size, vec3.length(rest[i]));
  }
  if (err / size < worst) { worst = err / size; skinMat = mats; fit = f; }
}
if (worst > 2e-3) throw new Error('the design does not line up with the model (error ' + worst.toFixed(4) + ')');
const skinOf = (jnt, wgt) => skinWith(skinMat, jnt, wgt);
const toWorld = (p) => [0, 1, 2].map((c) => p[0] * fit[0][c] + p[1] * fit[1][c] + p[2] * fit[2][c] + fit[3][c]);
const lin = mat3.fromValues(fit[0][0], fit[0][1], fit[0][2], fit[1][0], fit[1][1], fit[1][2], fit[2][0], fit[2][1], fit[2][2]);
const normalMatrix = mat3.transpose(mat3.create(), mat3.invert(mat3.create(), lin));
const flipped = mat3.determinant(lin) < 0;
/** A point in Blender space -> the bind space of a vertex with these joints and weights. */
function toBind(p, jnt, wgt) {
  const inv = mat4.invert(mat4.create(), skinOf(jnt, wgt));
  return vec3.transformMat4([], toWorld(p), inv);
}
function toBindNormal(v, jnt, wgt) {
  const world = vec3.transformMat3([], v, normalMatrix);
  const s = mat3.fromMat4(mat3.create(), skinOf(jnt, wgt));
  return vec3.normalize([], vec3.transformMat3([], world, mat3.transpose(mat3.create(), s)));
}

// ---- colours: new ones go into palette cells this model does not use
const tex = doc.getRoot().listTextures()[0];
const palette = await sharp(Buffer.from(tex.getImage())).resize(GRID, GRID, { kernel: 'nearest' }).removeAlpha().raw().toBuffer();
const paint = design.body.paint;
const used = new Set();
for (let i = 0; i < n; i++) if (!paint[i]) used.add(m.cellOf(i).join(','));
const cellOfUv = (t) => [Math.min(GRID - 1, Math.floor(t[0] * GRID)), Math.min(GRID - 1, Math.floor(t[1] * GRID))];
const extraPaint = design.extras ?? {}; // "x,y" palette cell of a second mesh (a held weapon) -> colour name
for (const prim of m.others) {
  const uv = prim.getAttribute('TEXCOORD_0');
  for (let i = 0; i < uv.getCount(); i++) { const k = cellOfUv(uv.getElement(i, [])).join(','); if (!extraPaint[k]) used.add(k); }
}
const cells = {};
let cursor = 0;
for (const [name, hex] of Object.entries(design.colors)) {
  while (used.has((cursor % GRID) + ',' + Math.floor(cursor / GRID))) cursor++;
  const cell = [cursor % GRID, Math.floor(cursor / GRID)];
  cursor++;
  const v = parseInt(hex.replace('#', ''), 16), o = (cell[1] * GRID + cell[0]) * 3;
  palette[o] = (v >> 16) & 255; palette[o + 1] = (v >> 8) & 255; palette[o + 2] = v & 255;
  cells[name] = cell;
}
const cellFor = (name) => { if (!cells[name]) throw new Error('unknown colour ' + name); return cells[name]; };

// ---- body: reshaped vertices and repainted areas
const edited = design.body.pos.map((p) => p.slice());
let moved = 0;
const rebound = new Set();
for (const [bone, ids] of Object.entries(design.body.rebind ?? {})) {
  const j = m.jointIndex.get(bone);
  if (j === undefined) throw new Error('rebind: no joint ' + bone);
  for (const i of ids) {
    const normal = vec3.transformMat3([], m.nor[i], mat3.fromMat4(mat3.create(), skinOf(m.jnt[i], m.wgt[i])));
    m.jnt[i] = [j, 0, 0, 0]; m.wgt[i] = [1, 0, 0, 0];
    m.nor[i] = vec3.normalize([], vec3.transformMat3([], normal, mat3.invert(mat3.create(), mat3.fromMat4(mat3.create(), skinOf(m.jnt[i], m.wgt[i])))));
    rebound.add(i);
  }
}
for (let i = 0; i < n; i++) {
  if (rebound.has(i) || vec3.distance(design.body.pos[i], design.body.rest[i]) > 1e-5) { m.pos[i] = toBind(design.body.pos[i], m.jnt[i], m.wgt[i]); moved++; }
  if (paint[i]) m.uv[i] = cellUv(cellFor(paint[i]));
}
if (moved) renormal();
// A triangle whose corners carry different colours would smear across the palette: give it one colour,
// duplicating the corners that disagree (the pack's own models are split the same way).
{
  const copies = new Map();
  for (let t = 0; t < m.idx.length; t += 3) {
    const tri = [m.idx[t], m.idx[t + 1], m.idx[t + 2]];
    const keys = tri.map((v) => m.cellOf(v).join(','));
    if (keys[0] === keys[1] && keys[1] === keys[2]) continue;
    const pick = keys[1] === keys[2] ? 1 : 0;
    for (let k = 0; k < 3; k++) {
      if (keys[k] === keys[pick]) continue;
      const id = tri[k] + '|' + keys[pick];
      if (!copies.has(id)) {
        copies.set(id, m.pos.length);
        m.pos.push(m.pos[tri[k]].slice()); m.nor.push(m.nor[tri[k]].slice()); m.uv.push(m.uv[tri[pick]].slice());
        m.jnt.push(m.jnt[tri[k]].slice()); m.wgt.push(m.wgt[tri[k]].slice());
      }
      m.idx[t + k] = copies.get(id);
    }
  }
}
for (const prim of m.others) {
  const uv = prim.getAttribute('TEXCOORD_0');
  for (let i = 0; i < uv.getCount(); i++) {
    const cell = cellOfUv(uv.getElement(i, [])), name = extraPaint[cell.join(',')];
    uv.setElement(i, cellUv(name ? cellFor(name) : cell));
  }
}

/** Recomputes normals of reshaped areas, keeping the original smoothing groups (vertices that shared a normal). */
function renormal() {
  const key = (i) => design.body.rest[i].map((v) => Math.round(v * 2e4)).join(',') + '|' + m.nor[i].map((v) => Math.round(v * 50)).join(',');
  const group = new Map(), of = new Array(n);
  for (let i = 0; i < n; i++) { const k = key(i); if (!group.has(k)) group.set(k, group.size); of[i] = group.get(k); }
  const sum = Array.from({ length: group.size }, () => [0, 0, 0]);
  for (let t = 0; t < m.idx.length; t += 3) {
    const [a, b, c] = [m.idx[t], m.idx[t + 1], m.idx[t + 2]];
    if (a >= n || b >= n || c >= n) continue;
    const fn = vec3.cross([], vec3.sub([], m.pos[b], m.pos[a]), vec3.sub([], m.pos[c], m.pos[a]));
    for (const v of [a, b, c]) vec3.add(sum[of[v]], sum[of[v]], fn);
  }
  for (let i = 0; i < n; i++) {
    if (vec3.distance(design.body.pos[i], design.body.rest[i]) <= 1e-5) continue;
    const s = sum[of[i]];
    if (vec3.length(s) > 1e-12) m.nor[i] = vec3.normalize([], s);
  }
}

// ---- parts
const dominant = (i) => { let b = 0; for (let k = 1; k < 4; k++) if (m.wgt[i][k] > m.wgt[i][b]) b = k; return m.joints[m.jnt[i][b]].getName(); };
const dom = Array.from({ length: n }, (_, i) => dominant(i));

function weightsNear(p, allowed, count) {
  const best = [];
  for (let i = 0; i < n; i++) {
    if (allowed && !allowed.has(dom[i])) continue;
    const d = vec3.squaredDistance(p, edited[i]);
    if (best.length < count || d < best[best.length - 1].d) {
      best.push({ d, i }); best.sort((a, b) => a.d - b.d); if (best.length > count) best.pop();
    }
  }
  if (!best.length) throw new Error('no body vertices for ' + [...(allowed ?? [])].join(','));
  const acc = new Map();
  for (const { d, i } of best) {
    const f = 1 / (Math.sqrt(d) + 1e-4);
    for (let k = 0; k < 4; k++) if (m.wgt[i][k] > 0) acc.set(m.jnt[i][k], (acc.get(m.jnt[i][k]) ?? 0) + m.wgt[i][k] * f);
  }
  const top = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const total = top.reduce((s, e) => s + e[1], 0);
  const j = [0, 0, 0, 0], w = [0, 0, 0, 0];
  top.forEach(([joint, weight], k) => { j[k] = joint; w[k] = weight / total; });
  return { j, w };
}

/** Weights the design worked out itself, as { bone: weight }. */
function given(table, name) {
  const top = Object.entries(table).sort((a, b) => b[1] - a[1]).slice(0, 4), total = top.reduce((s, e) => s + e[1], 0);
  const j = [0, 0, 0, 0], w = [0, 0, 0, 0];
  top.forEach(([bone, weight], k) => {
    if (!m.jointIndex.has(bone)) throw new Error(name + ': no joint ' + bone);
    j[k] = m.jointIndex.get(bone); w[k] = weight / total;
  });
  return { j, w };
}

let partVerts = 0;
for (const part of design.parts) {
  const [mode, arg] = part.bind.split(':');
  const cell = cellFor(part.color);
  const base = m.pos.length;
  let fixed = null, allowed = null;
  if (mode === 'rigid') {
    const j = m.jointIndex.get(arg);
    if (j === undefined) throw new Error(part.name + ': no joint ' + arg);
    fixed = { j: [j, 0, 0, 0], w: [1, 0, 0, 0] };
  } else {
    if (arg) { allowed = new Set(arg.split(',')); for (const a of allowed) if (!m.jointIndex.has(a)) throw new Error(part.name + ': no joint ' + a); }
    if (mode === 'near') {
      const anchor = part.anchor ?? part.pos.reduce((s, p) => vec3.add(s, s, p), [0, 0, 0]).map((v) => v / part.pos.length);
      fixed = weightsNear(anchor, allowed, 5);
    } else if (mode !== 'soft' && mode !== 'given') throw new Error(part.name + ': unknown bind ' + part.bind);
  }
  for (let i = 0; i < part.pos.length; i++) {
    const s = fixed ?? (mode === 'given' ? given(part.weights[i], part.name) : weightsNear(part.pos[i], allowed, 3));
    m.pos.push(toBind(part.pos[i], s.j, s.w)); m.nor.push(toBindNormal(part.nor[i], s.j, s.w)); m.uv.push(cellUv(cell));
    m.jnt.push(s.j.slice()); m.wgt.push(s.w.slice());
  }
  for (let t = 0; t < part.idx.length; t += 3) {
    const [a, b, c] = [part.idx[t], part.idx[t + 1], part.idx[t + 2]];
    m.idx.push(base + a, base + (flipped ? c : b), base + (flipped ? b : c));
  }
  partVerts += part.pos.length;
}

m.snapUvs();
m.commit();
for (const a of doc.getRoot().listAnimations()) {
  for (const c of a.listChannels()) c.dispose();
  for (const s of a.listSamplers()) s.dispose();
  a.dispose();
}
const png = await sharp(palette, { raw: { width: GRID, height: GRID, channels: 3 } }).png({ compressionLevel: 9 }).toBuffer();
for (const t of doc.getRoot().listTextures()) t.setImage(png).setMimeType('image/png');
await doc.transform(prune(), dedup(), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
await io.write(outPath, doc);
console.log(outPath.split('/').pop(), `${n} body verts (${moved} reshaped), ${design.parts.length} parts with ${partVerts} verts, ${Object.keys(cells).length} colours, ${Math.round(fs.statSync(outPath).size / 1024)} KB, fit error ${worst.toExponential(1)}`);

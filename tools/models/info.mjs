// Prints a model's joints and the palette colours it uses (cell, hex, vertex count, box, main joints).
// Usage: node info.mjs <glb> [...]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import sharp from 'sharp';
import { Model, GRID } from './meshkit.mjs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const file of process.argv.slice(2)) {
  const doc = await io.read(file); doc.setLogger({ debug() {}, info() {}, warn() {}, error: console.error });
  await doc.transform(dequantize());
  const m = new Model(doc);
  const tex = doc.getRoot().listTextures()[0];
  const { data, info } = await sharp(Buffer.from(tex.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const hex = (c) => { const px = Math.floor((c[0] + 0.5) * info.width / GRID), py = Math.floor((c[1] + 0.5) * info.height / GRID); const o = (py * info.width + px) * 4; return '#' + [0, 1, 2].map((k) => data[o + k].toString(16).padStart(2, '0')).join(''); };
  const b = m.bounds();
  console.log('==', file.split('/').pop(), m.original, 'verts', m.idx.length / 3, 'tris  box', b.min.map((v) => v.toFixed(2)).join(','), '..', b.max.map((v) => v.toFixed(2)).join(','));
  const cells = new Map();
  for (let i = 0; i < m.original; i++) { const k = m.cellOf(i).join(','); (cells.get(k) ?? cells.set(k, []).get(k)).push(i); }
  for (const [k, ids] of [...cells].sort((a, b) => b[1].length - a[1].length)) {
    const set = new Set(ids), box = m.bounds((p, i) => set.has(i)), js = {};
    for (const i of ids) { let best = 0; for (let q = 1; q < 4; q++) if (m.wgt[i][q] > m.wgt[i][best]) best = q; const n = m.joints[m.jnt[i][best]].getName(); js[n] = (js[n] ?? 0) + 1; }
    const top = Object.entries(js).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, c]) => n + ':' + c).join(' ');
    console.log('  cell', k.padEnd(6), hex(k.split(',').map(Number)), String(ids.length).padStart(5), ' y', box.min[1].toFixed(2), box.max[1].toFixed(2), ' z', box.min[2].toFixed(2), box.max[2].toFixed(2), ' ', top);
  }
  console.log('  joints', m.joints.map((j) => j.getName() + '@' + m.jointPos(j.getName()).map((v) => v.toFixed(2)).join(',')).join('  '));
}

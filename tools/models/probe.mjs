import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import { Model } from './meshkit.mjs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]); doc.setLogger({ debug(){}, info(){}, warn(){}, error: console.error });
await doc.transform(dequantize());
const m = new Model(doc);
const cells = process.argv[3].split(';').map(c => c.split(',').map(Number));
const axis = Number(process.argv[4] ?? 1), step = Number(process.argv[5] ?? 0.05);
for (const cell of cells) {
  console.log('cell', cell);
  const rows = new Map();
  for (let i = 0; i < m.original; i++) { const c = m.cellOf(i); if (c[0] !== cell[0] || c[1] !== cell[1]) continue; const k = Math.floor(m.pos[i][axis] / step); (rows.get(k) ?? rows.set(k, []).get(k)).push(i); }
  for (const k of [...rows.keys()].sort((a, b) => b - a)) {
    const ids = rows.get(k); const b = m.bounds((p, i) => ids.includes(i));
    const js = {}; for (const i of ids) { let best = 0; for (let q = 1; q < 4; q++) if (m.wgt[i][q] > m.wgt[i][best]) best = q; const n = m.joints[m.jnt[i][best]].getName(); js[n] = (js[n] ?? 0) + 1; }
    console.log(' ', (k * step).toFixed(2).padStart(6), String(ids.length).padStart(4), 'x', b.min[0].toFixed(2), b.max[0].toFixed(2), 'y', b.min[1].toFixed(2), b.max[1].toFixed(2), 'z', b.min[2].toFixed(2), b.max[2].toFixed(2), JSON.stringify(js));
  }
}

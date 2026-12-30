// Prints the creatureAnatomy.ts lines of new creatures: measured from the finished models.
// Usage: node anatomy.mjs <spec.json> <mon-evo-x.glb...>   spec: { "<id>": { fur: [colour names], scaled: true } , ... }; designs lie in evo/<id>.json
import fs from 'fs'; import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { dequantize } from '@gltf-transform/functions'; import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const [specPath, ...files] = process.argv.slice(2); const spec = JSON.parse(fs.readFileSync(specPath));
const f4 = (x) => String(Math.round(x * 1e4) / 1e4).replace(/^-0\./, '-.');
for (const f of files) {
  const id = f.match(/mon-evo-([\w-]+)\.glb/)[1], doc = await io.read(f), colours = JSON.parse(fs.readFileSync(`evo/${id}.json`)).colors;
  const tex = await sharp(Buffer.from(doc.getRoot().listTextures()[0].getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = (u, v) => { const o = (Math.min(tex.info.height - 1, Math.floor(v * tex.info.height)) * tex.info.width + Math.min(tex.info.width - 1, Math.floor(u * tex.info.width))) * 4; return '#' + [0, 1, 2].map((k) => tex.data[o + k].toString(16).padStart(2, '0')).join(''); };
  const nameOf = {}; for (const [n, h] of Object.entries(colours)) nameOf[h.toLowerCase()] ??= n;
  const wear = {}, cellsOf = {}; const eyes = [];
  for (const prim of doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) {
    const P = prim.getAttribute('POSITION'), U = prim.getAttribute('TEXCOORD_0'), I = prim.getIndices().getArray(), n = P.getCount();
    const p = [], name = [], par = [...Array(n).keys()], find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, weld = new Map();
    for (let i = 0; i < n; i++) {
      p.push(P.getElement(i, [])); const [u, v] = U.getElement(i, []); const cell = `${Math.min(31, Math.floor(u * 32))},${Math.min(31, Math.floor(v * 32))}`; const nm = nameOf[px(u, v)] ?? '?'; name.push(nm);
      (cellsOf[nm] ??= new Set()).add(cell); wear[cell] = nm;
      const k = p[i].map((x) => Math.round(x * 1e4)).join(); if (weld.has(k)) par[find(i)] = find(weld.get(k)); else weld.set(k, i);
    }
    for (let t = 0; t < I.length; t += 3) { par[find(I[t])] = find(I[t + 1]); par[find(I[t + 1])] = find(I[t + 2]); }
    const isl = new Map(); for (let i = 0; i < n; i++) (isl.get(find(i)) ?? isl.set(find(i), []).get(find(i))).push(i);
    const box = (ids) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const i of ids) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[i][k]); hi[k] = Math.max(hi[k], p[i][k]); } return lo.map((v, k) => (v + hi[k]) / 2); };
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const iris = [...isl.values()].filter((ids) => ids.every((i) => name[i] === 'iris')).map(box);
    for (const ids of isl.values()) {
      if (ids.length < 60 || !ids.some((i) => name[i] === 'eyewhite')) continue;
      const c = box(ids), r = ids.map((i) => dist(p[i], c)).sort((a, b) => a - b), R = r[r.length >> 1];
      if (r.at(-1) / R > 1.1 || r[0] / R < 0.9) continue;
      const near = iris.filter((q) => dist(q, c) < R * 1.4)[0]; if (!near) continue;
      const d = dist(near, c); eyes.push([...c, R, ...near.map((v, k) => (v - c[k]) / d), c[0] > 0 ? 2 : -2]);
    }
  }
  const s = spec[id], SHINE = { eyewhite: .06, iris: .06, pupil: .06, glint: .06, glow: .3, tooth: .3, cream: .55, nose: .3, slate: .88, band: .85, gold: .3, brass: .3, turq: .2, gem: .14, flame: .4, green: .5, ...s.shine };
  const out = [];
  const lid = colours[s.lid]; if (eyes.length) { out.push(`lid: 0x${lid.slice(1)}`); out.push('eyes: [' + eyes.flat().map(f4).join(', ') + ']'); }
  if (s.scaled) out.push('scaled: true'); if (s.metal) out.push('metal: true');
  if (s.fur) out.push('fur: [' + s.fur.flatMap((n) => [...(cellsOf[n] ?? [])]).map((c) => `'${c}'`).join(', ') + ']');
  if (s.fluff) out.push(`fluff: ${s.fluff}`);
  out.push('wear: { ' + Object.entries(wear).map(([c, n]) => `'${c}': ${s.fur?.includes(n) ? 0.85 : SHINE[n] ?? 0.5}`).join(', ') + ' }');
  console.log(`  'mon-evo-${id}': { ${out.join(', ')} },`);
  if (process.env.SHOW) console.error(id, eyes.length, Object.keys(cellsOf).join(' '));
}

// Drops vertices that no triangle uses (Blender skips them on import, so a design would not line up).
// Usage: node compact.mjs <in.glb> <out.glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const [src, dst] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
  const indices = prim.getIndices();
  const idx = indices.getArray();
  const n = prim.getAttribute('POSITION').getCount();
  const used = new Uint8Array(n);
  for (const i of idx) used[i] = 1;
  const remap = new Int32Array(n).fill(-1);
  let k = 0;
  for (let i = 0; i < n; i++) if (used[i]) remap[i] = k++;
  if (k === n) continue;
  for (const sem of prim.listSemantics()) {
    const acc = prim.getAttribute(sem);
    const size = acc.getElementSize();
    const arr = acc.getArray();
    const out = new arr.constructor(k * size);
    for (let i = 0; i < n; i++) if (remap[i] >= 0) for (let c = 0; c < size; c++) out[remap[i] * size + c] = arr[i * size + c];
    acc.setArray(out);
  }
  for (const target of prim.listTargets()) for (const sem of target.listSemantics()) {
    const acc = target.getAttribute(sem); const size = acc.getElementSize(); const arr = acc.getArray();
    const out = new arr.constructor(k * size);
    for (let i = 0; i < n; i++) if (remap[i] >= 0) for (let c = 0; c < size; c++) out[remap[i] * size + c] = arr[i * size + c];
    acc.setArray(out);
  }
  const ni = new idx.constructor(idx.length);
  for (let i = 0; i < idx.length; i++) ni[i] = remap[idx[i]];
  indices.setArray(ni);
  console.log(mesh.getName(), n, '->', k);
}
await io.write(dst, doc);

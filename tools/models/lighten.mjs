// Gives a skinned, compressed model a second, lighter list of triangles over the same points, for those who stand far off.
// Usage: node lighten.mjs <triangles> <model.glb...>   (writes into the files; run again it starts from the full model)
// The list is an accessor of its own, named in the mesh's extras as `light`; `wearLight` in src/assets/library.ts puts it on.
import fs from 'fs'; import path from 'path';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const [want, ...files] = process.argv.slice(2);

for (const file of files) {
  const glb = fs.readFileSync(file), jl = glb.readUInt32LE(12), J = JSON.parse(glb.subarray(20, 20 + jl)), bin = glb.subarray(28 + jl, 28 + jl + J.buffers[0].byteLength);
  const mesh = J.meshes[J.nodes.find((n) => n.mesh !== undefined && n.skin !== undefined).mesh], prim = mesh.primitives[0];
  const unpack = (i) => { const a = J.accessors[i], e = J.bufferViews[a.bufferView].extensions.EXT_meshopt_compression, out = new Uint8Array(e.count * e.byteStride); MeshoptDecoder.decodeGltfBuffer(out, e.count, e.byteStride, bin.subarray(e.byteOffset, e.byteOffset + e.byteLength), e.mode, e.filter ?? 'NONE'); return { a, out, stride: e.byteStride }; };
  const list = unpack(prim.indices), pos = unpack(prim.attributes.POSITION), full = Uint32Array.from(new Uint16Array(list.out.buffer, 0, list.a.count));
  const view = new DataView(pos.out.buffer), P = new Float32Array(pos.a.count * 3); for (let i = 0; i < pos.a.count; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = view.getInt16(i * pos.stride + k * 2, true) / 32767;

  // ---- the pieces that hang together; what is very small (a stitch, a rivet) is left out, everything else keeps its share
  const at = new Map(), of = Uint32Array.from({ length: pos.a.count }, (_, i) => { const k = P.subarray(i * 3, i * 3 + 3).join(); if (!at.has(k)) at.set(k, i); return at.get(k); });
  const root = (i) => { while (of[i] !== i) i = of[i] = of[of[i]]; return i; };
  for (let t = 0; t < full.length; t += 3) { const a = root(full[t]); of[root(full[t + 1])] = a; of[root(full[t + 2])] = a; }
  const pieces = new Map(); for (let t = 0; t < full.length; t += 3) { const r = root(full[t]); if (!pieces.has(r)) pieces.set(r, []); pieces.get(r).push(full[t], full[t + 1], full[t + 2]); }
  const parts = [...pieces.values()].map((list) => {
    const own = [...new Set(list)], to = new Map(own.map((v, i) => [v, i])), points = new Float32Array(own.length * 3), lo = [9, 9, 9], hi = [-9, -9, -9];
    own.forEach((v, i) => { for (let k = 0; k < 3; k++) { const x = (points[i * 3 + k] = P[v * 3 + k]); lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); } });
    return { own, points, idx: Uint32Array.from(list, (v) => to.get(v)), size: Math.hypot(...hi.map((v, k) => v - lo[k])), scale: MeshoptSimplifier.getScale(points, 3) };
  });
  /** `error` is a length in the model, less for small pieces (an eye must stay round); the simplifier wants it as a share of the piece. The points keep their places: both lists share them. */
  const make = (error) => parts.filter((p) => p.size >= error * 2).flatMap((p) => Array.from(MeshoptSimplifier.simplify(p.idx, p.points, 3, 12, Math.min(error, p.size * 0.07) / p.scale)[0], (i) => p.own[i]));
  let lo = 0.0005, hi = 0.024; for (let i = 0; i < 14; i++) { const mid = Math.sqrt(lo * hi); if (make(mid).length / 3 > +want) lo = mid; else hi = mid; }
  const light = make(hi); if (!light.length) throw new Error(file + ': nothing left');

  // ---- packed again: what was there before without an older light list, then the new one
  const old = mesh.extras?.light, dropped = old === undefined ? -1 : J.accessors[old].bufferView; if (old !== undefined && (old !== J.accessors.length - 1 || dropped !== J.bufferViews.length - 1)) throw new Error(file + ': the light list is not the last one');
  if (old !== undefined) { J.accessors.pop(); J.bufferViews.pop(); }
  const last = Math.max(...J.bufferViews.map((v) => (v.extensions ? v.extensions.EXT_meshopt_compression.byteOffset + v.extensions.EXT_meshopt_compression.byteLength : v.byteOffset + v.byteLength))), start = last + ((4 - (last % 4)) % 4);
  const I = Uint16Array.from(light), packed = Buffer.from(MeshoptEncoder.encodeIndexBuffer(new Uint8Array(I.buffer), I.length, 2)), wide = J.bufferViews.reduce((m, v) => (v.buffer === 1 ? Math.max(m, v.byteOffset + v.byteLength) : m), 0), wideAt = wide + ((4 - (wide % 4)) % 4);
  J.bufferViews.push({ buffer: 1, byteOffset: wideAt, byteLength: I.byteLength, target: 34963, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: start, byteLength: packed.length, mode: 'TRIANGLES', byteStride: 2, count: I.length } } });
  J.accessors.push({ type: 'SCALAR', componentType: 5123, count: I.length, bufferView: J.bufferViews.length - 1, byteOffset: 0 });
  mesh.extras = { ...mesh.extras, light: J.accessors.length - 1 };
  const body = Buffer.concat([bin.subarray(0, last), Buffer.alloc(start - last), packed, Buffer.alloc((4 - (packed.length % 4)) % 4)]); J.buffers[0].byteLength = body.length; J.buffers[1].byteLength = wideAt + I.byteLength;
  const js = Buffer.from(JSON.stringify(J)), pad = Buffer.alloc((4 - (js.length % 4)) % 4, 32), head = Buffer.alloc(20), h2 = Buffer.alloc(8);
  head.write('glTF', 0, 'latin1'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + js.length + pad.length + body.length, 8); head.writeUInt32LE(js.length + pad.length, 12); head.write('JSON', 16, 'latin1'); h2.writeUInt32LE(body.length, 0); h2.write('BIN\0', 4, 'latin1');
  fs.writeFileSync(file, Buffer.concat([head, js, pad, h2, body]));
  console.log(path.basename(file, '.glb'), full.length / 3, '->', light.length / 3, 'triangles,', pieces.size, 'pieces, off by', hi.toFixed(4), 'of half the size,', Math.round(glb.length / 1024), '->', Math.round((28 + js.length + pad.length + body.length) / 1024), 'KB');
}

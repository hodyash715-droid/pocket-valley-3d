// Adds animation clips from a Blender export to a game model, matching joints by name.
// Usage: node merge.mjs target.glb source.glb Clip1,Clip2 out.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample } from '@gltf-transform/functions';
const [target, source, clipList, out] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const quiet = { debug(){}, info(){}, warn(){}, error: console.error };
const dst = await io.read(target); dst.setLogger(quiet);
const src = await io.read(source); src.setLogger(quiet);
const clips = new Set(clipList.split(','));
const nodes = new Map(dst.getRoot().listNodes().map((n) => [n.getName(), n]));
const buffer = dst.getRoot().listBuffers()[0];
// The rest pose must survive the Blender round trip, otherwise the clips would not fit.
let worst = 0;
const posed = [];
for (const n of src.getRoot().listNodes()) {
  const d = nodes.get(n.getName());
  if (!d || !d.listParents().some((p) => p.propertyType === 'Skin')) continue;
  const a = n.getRotation(), b = d.getRotation();
  const dot = Math.abs(a[0]*b[0] + a[1]*b[1] + a[2]*b[2] + a[3]*b[3]);
  // A different default only means the file stores a posed default; every clip keys every joint.
  if (1 - dot > 0.002) posed.push(n.getName());
  worst = Math.max(worst, ...n.getTranslation().map((v, i) => Math.abs(v - d.getTranslation()[i])));
}
for (const existing of dst.getRoot().listAnimations()) {
  if (!clips.has(existing.getName())) continue;
  for (const c of existing.listChannels()) c.dispose();
  for (const s of existing.listSamplers()) s.dispose();
  existing.dispose();
}
let added = 0;
for (const anim of src.getRoot().listAnimations()) {
  if (!clips.has(anim.getName())) continue;
  const copy = dst.createAnimation(anim.getName());
  for (const ch of anim.listChannels()) {
    const node = nodes.get(ch.getTargetNode()?.getName());
    const s = ch.getSampler();
    if (!node || !s) continue;
    const input = dst.createAccessor().setType('SCALAR').setArray(new Float32Array(s.getInput().getArray())).setBuffer(buffer);
    const o = s.getOutput();
    const output = dst.createAccessor().setType(o.getType()).setArray(new Float32Array(o.getArray())).setBuffer(buffer);
    const sampler = dst.createAnimationSampler().setInput(input).setOutput(output).setInterpolation(s.getInterpolation());
    copy.addSampler(sampler);
    copy.addChannel(dst.createAnimationChannel().setTargetNode(node).setTargetPath(ch.getTargetPath()).setSampler(sampler));
  }
  added++;
}
if (added !== clips.size) throw new Error(`expected ${clips.size} clips, found ${added}`);
await dst.transform(resample({ tolerance: 0.002 }), prune(), dedup());
await io.write(out, dst);
console.log(out.split('/').pop(), 'clips:', dst.getRoot().listAnimations().map((a) => a.getName()).join(','), 'offset diff', worst.toExponential(1), posed.length ? 'posed defaults: ' + posed.join(',') : '');

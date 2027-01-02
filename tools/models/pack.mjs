// Makes a new creature light to download.
// pack.mjs clips <source.glb> <donor.glb|-> <donor clip|-> <out.glb>   only the clips the game plays (plus one borrowed from another model), no body
// pack.mjs body <in.glb> <out.glb>                                      the body, compressed
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const quiet = { debug() {}, info() {}, warn() {}, error: console.error };
const [what, input, ...rest] = process.argv.slice(2);
const doc = await io.read(input); doc.setLogger(quiet);
const root = doc.getRoot();
if (what === 'clips') {
  const [donorPath, clip, out] = rest;
  const USED = ['Idle', 'Walk', 'Bite_Front', 'Jump', 'Yes', 'HitRecieve', 'Death', 'Dance', 'Run', 'Punch', 'Wave', 'HitReact'];
  if (process.env.KEEP) USED.push('Cast', 'Weapon');
  const big = !process.env.KEEP && root.listAnimations().some((a) => a.getName() === 'Punch');
  for (const a of root.listAnimations()) if (!USED.includes(a.getName()) || (big && ['Walk', 'Jump'].includes(a.getName()))) a.dispose();
  const nodes = new Map(root.listNodes().map((n) => [n.getName(), n]));
  if (clip !== '-') {
    const donor = await io.read(donorPath), buffer = root.listBuffers()[0];
    const from = donor.getRoot().listAnimations().find((a) => a.getName() === clip), to = doc.createAnimation(clip);
    let missing = 0;
    for (const ch of from.listChannels()) {
      const node = nodes.get(ch.getTargetNode()?.getName()), s = ch.getSampler();
      if (!node) { missing++; continue; }
      const acc = (a) => doc.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setNormalized(a.getNormalized()).setBuffer(buffer);
      const sampler = doc.createAnimationSampler().setInput(acc(s.getInput())).setOutput(acc(s.getOutput())).setInterpolation(s.getInterpolation());
      to.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(ch.getTargetPath()).setSampler(sampler));
    }
    if (missing) console.log('  channels without a joint here:', missing);
  }
  for (const n of root.listNodes()) { n.setMesh(null); n.setSkin(null); }
  for (const x of [...root.listSkins(), ...root.listMeshes(), ...root.listMaterials(), ...root.listTextures()]) x.dispose();
  await doc.transform(resample({ tolerance: 0.0005 }), prune({ keepLeaves: true }), dedup());
  await io.write(out, doc);
} else await io.write(rest[0], (await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8 })), doc));

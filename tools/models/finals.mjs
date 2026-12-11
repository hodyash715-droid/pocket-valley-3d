// Builds the third-stage starter models from their second-stage models: new palette, scaled features
// and extra skinned parts. The results carry no animation; the game plays the second stage's clips on them.
// Usage: node finals.mjs <models dir> [solardrake|saguardian|leviajaw] [--probe]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, prune, dedup, quantize } from '@gltf-transform/functions';
import { Model, place, cone, ball, drop, vec3 } from './meshkit.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = process.argv[2];
const only = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : null;
const probe = process.argv.includes('--probe');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const atlas = fs.readFileSync(path.join(here, 'final-atlas.png'));
const quiet = { debug() {}, info() {}, warn() {}, error: console.error };

async function build(source, target, edit) {
  const doc = await io.read(path.join(dir, source + '.glb'));
  doc.setLogger(quiet);
  await doc.transform(dequantize());
  const m = new Model(doc);
  edit(m);
  m.snapUvs();
  m.commit();
  for (const a of doc.getRoot().listAnimations()) {
    for (const c of a.listChannels()) c.dispose();
    for (const s of a.listSamplers()) s.dispose();
    a.dispose();
  }
  for (const t of doc.getRoot().listTextures()) t.setImage(atlas).setMimeType('image/png');
  await doc.transform(prune(), dedup(), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
  const out = path.join(dir, target + '.glb');
  await io.write(out, doc);
  console.log(target, m.pos.length, 'verts', Math.round(fs.statSync(out).size / 1024) + ' KB');
}

const names = (...list) => new Set(list);
const mirror = (v) => [-v[0], v[1], v[2]];

// ---------------------------------------------------------------- Solardrake (fire starter, stage 3)
function solardrake(m) {
  const BODY = [0, 30], MEMBRANE = [1, 30], HORN = [2, 30], FLAME_IN = [3, 30], FLAME_OUT = [4, 30];
  const head = names('Head');
  const headBox = m.bounds((p, i) => m.weightOf(i, head) > 0.6 && m.cellOf(i)[0] === 2);
  const skull = headBox.center;
  if (probe) console.log('head box', headBox, 'tail', m.jointPos('Body4'));

  m.recolor([2, 24], BODY);
  m.recolor([3, 24], MEMBRANE);
  // Horns and claws turn obsidian; the teeth (low on the front of the head) stay ivory
  const tooth = (p, i) => m.weightOf(i, head) > 0.5 && p[1] < skull[1] + 0.02 && p[2] > skull[2] - 0.05;
  m.recolor([4, 24], HORN, (p, i) => !tooth(p, i));
  const onHead = (p, i) => m.weightOf(i, head) > 0.6 && m.cellOf(i)[0] === BODY[0] && m.cellOf(i)[1] === BODY[1];

  // Wider wings
  for (const side of ['L', 'R']) {
    const wing = names(`Wing1.${side}`, `Wing2.${side}`, `Wing3.${side}`, `Wing4.${side}`);
    m.scaleRegion((p, i) => m.weightOf(i, wing), m.jointPos(`Wing1.${side}`), 1.32);
  }

  // Longer main horns
  for (const sign of [1, -1]) {
    const horn = (p, i) => m.cellOf(i)[0] === HORN[0] && m.cellOf(i)[1] === HORN[1] && m.weightOf(i, head) > 0.5 && p[1] > skull[1] + 0.08 && p[0] * sign > 0.02;
    const box = m.bounds(horn);
    if (probe) console.log('horn', sign, box);
    if (box.count) m.scaleRegion((p, i) => (horn(p, i) ? 1 : 0), [box.center[0], box.min[1], box.center[2]], 1.45);
  }

  // A crown of extra horns and a nose horn
  for (const dir of [[0.55, 0.45, -0.7], [0.85, 0.1, -0.5]]) {
    for (const d of [dir, mirror(dir)]) {
      const at = m.surface(skull, d, onHead, 0.9);
      m.add(cone(6, 0.35), place(vec3.scaleAndAdd([], at, vec3.normalize([], d), -0.03), [d[0], d[1] + 0.35, d[2]], [0.045, 0.2, 0.045], [0, 0, 1]), 'Head', HORN);
    }
  }
  const nose = m.surface(skull, [0, 0.25, 1], onHead, 0.93);
  m.add(cone(6), place(vec3.add([], nose, [0, 0.0, -0.03]), [0, 0.8, 0.6], [0.04, 0.13, 0.04]), 'Head', HORN);

  // Spines down the back
  const spine = [
    ['Head', skull, 0.15],
    ['Neck', m.jointPos('Neck'), 0.17],
    ['Torso', m.jointPos('Torso'), 0.18],
    ['Body2', m.jointPos('Body2'), 0.15],
    ['Body3', m.jointPos('Body3'), 0.11],
  ];
  for (const [joint, from, size] of spine) {
    const at = m.surface([0, from[1], from[2] + 0.1], [0, 0.12, -1], (p) => Math.abs(p[0]) < 0.07, 0.93);
    m.add(cone(5), place(vec3.add([], [0, at[1], at[2]], [0, 0, 0.03]), [0, 0.75, -1], [size * 0.34, size, size * 0.34], [1, 0, 0]), joint, HORN);
  }

  // A flame at the tip of the tail
  const tail = names('Body4');
  let tip = null;
  for (let i = 0; i < m.original; i++) if (m.weightOf(i, tail) > 0.5 && (!tip || m.pos[i][1] < tip[1])) tip = m.pos[i].slice();
  if (probe) console.log('tail tip', tip);
  const flameAt = vec3.add([], tip, [0, 0.04, 0.01]);
  const out = [0, -0.75, -0.65];
  m.add(drop(), place(flameAt, out, [0.13, 0.4, 0.13]), 'Body4', FLAME_OUT);
  for (const [dx, dz] of [[0.09, 0.0], [-0.09, 0.0], [0, 0.09], [0, -0.09]]) {
    m.add(drop(), place(vec3.add([], flameAt, [dx * 0.6, -0.04, dz * 0.6]), [out[0] + dx * 5, out[1], out[2] + dz * 5], [0.075, 0.27, 0.075]), 'Body4', FLAME_IN);
  }
}

// ---------------------------------------------------------------- Saguardian (grass starter, stage 3)
function flower(m, at, axis, size, joint, PETAL, CENTER, petals = 6) {
  const a = vec3.normalize([], axis);
  const ref = Math.abs(a[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = vec3.normalize([], vec3.cross([], a, ref));
  const v = vec3.cross([], a, u);
  for (let i = 0; i < petals; i++) {
    const t = (i / petals) * Math.PI * 2;
    const radial = [u[0] * Math.cos(t) + v[0] * Math.sin(t), u[1] * Math.cos(t) + v[1] * Math.sin(t), u[2] * Math.cos(t) + v[2] * Math.sin(t)];
    const tangent = vec3.cross([], a, radial);
    const dir = vec3.scaleAndAdd([], radial, a, 0.28);
    m.add(drop(6, 8), place(vec3.scaleAndAdd([], at, a, 0.01), dir, [size * 0.42, size, size * 0.16], tangent), joint, PETAL);
  }
  m.add(ball(5, 8), place(vec3.scaleAndAdd([], at, a, size * 0.12), a, [size * 0.3, size * 0.22, size * 0.3]), joint, CENTER);
}

function saguardian(m) {
  const BODY = [6, 30], HAT = [7, 30], BAND = [8, 30], PETAL = [9, 30], CENTER = [10, 30], THORN = [11, 30];
  // The sombrero is its own island of the mesh, tilted back on the head
  const axis = vec3.normalize([], [0, 1, 0.27]);
  let topIndex = 0;
  for (let i = 0; i < m.original; i++) if (vec3.dot(m.pos[i], axis) > vec3.dot(m.pos[topIndex], axis)) topIndex = i;
  const top = m.pos[topIndex].slice();
  const hat = m.island(topIndex);
  const inHat = (p, i) => hat.has(i);
  const hatBox = m.bounds(inHat);
  if (probe) console.log('hat', hat.size, hatBox, 'top', top);

  m.recolor([2, 4], PETAL, inHat); // the green stripes of the hat turn pink
  m.recolor([2, 4], BODY);
  m.recolor([3, 4], HAT, inHat);
  m.recolor([3, 4], THORN);
  m.recolor([4, 4], BAND);

  // A wider brim
  const hatCenter = [top[0], hatBox.center[1], top[2] - 0.05];
  m.scaleRegion((p, i) => (hat.has(i) && vec3.dot(vec3.sub([], top, p), axis) > 0.2 ? 1 : 0), hatCenter, [1.14, 1, 1.14]);

  // Blossoms: one on the crown of the hat and two on the brim
  flower(m, vec3.scaleAndAdd([], top, axis, -0.03), axis, 0.2, 'Head', PETAL, CENTER, 7);
  const u = vec3.normalize([], vec3.cross([], axis, [0, 0, 1])), v = vec3.cross([], axis, u);
  for (const deg of [50, 130]) {
    const t = (deg * Math.PI) / 180;
    const radial = [u[0] * Math.cos(t) - v[0] * Math.sin(t), u[1] * Math.cos(t) - v[1] * Math.sin(t), u[2] * Math.cos(t) - v[2] * Math.sin(t)];
    const from = vec3.scaleAndAdd([], hatBox.center, axis, -0.4);
    const at = m.surface(from, vec3.scaleAndAdd([], vec3.scale([], radial, 0.27), axis, 0.4), inHat, 0.985);
    if (probe) console.log('brim flower', deg, at);
    flower(m, vec3.scaleAndAdd([], at, axis, 0.02), vec3.scaleAndAdd([], axis, radial, 0.3), 0.14, 'Head', PETAL, CENTER, 6);
  }

  // Big thorns on the shoulders and down the back
  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? 1 : -1;
    const from = m.jointPos(`UpperArm.${side}`);
    const near = names(`UpperArm.${side}`, `Shoulder.${side}`, 'Torso');
    [0.08, 0.17, 0.26].forEach((along, k) => {
      const c = [from[0] + sign * along, from[1], from[2]];
      const d = [sign * 0.25, 1, -0.35];
      const at = m.surface(c, d, (p, i) => m.weightOf(i, near) > 0.4, 0.9);
      const size = [0.2, 0.16, 0.12][k];
      m.add(cone(6), place(vec3.scaleAndAdd([], at, vec3.normalize([], d), -0.03), d, [size * 0.3, size, size * 0.3]), `UpperArm.${side}`, THORN);
    });
  }
  const torso = m.jointPos('Torso');
  [[0.2, 'Torso', 0.17], [0.05, 'Torso', 0.2], [-0.12, 'Abdomen', 0.16]].forEach(([dy, joint, size]) => {
    const c = [0, torso[1] + dy, torso[2] + 0.1];
    const at = m.surface(c, [0, 0.1, -1], (p) => Math.abs(p[0]) < 0.08, 0.92);
    m.add(cone(6), place([0, at[1], at[2] + 0.03], [0, 0.45, -1], [size * 0.3, size, size * 0.3]), joint, THORN);
  });
}

// ---------------------------------------------------------------- Leviajaw (water starter, stage 3)
function leviajaw(m) {
  const BODY = [13, 30], GLOW = [14, 30], FIN = [15, 30], SPIKE = [16, 30];
  const head = names('Head');
  m.recolor([2, 7], BODY);
  m.recolor([3, 7], GLOW);
  m.recolor([5, 7], FIN);

  // A taller sail down the back
  m.scaleRegion((p) => (Math.abs(p[0]) < 0.035 && p[2] < 0.0 && p[1] > -0.3 ? 1 : 0), [0, 0.1, -0.12], [1, 1.14, 1.4]);

  // Bigger ear fins
  for (const sign of [1, -1]) {
    const fin = (p, i) => m.cellOf(i)[0] === FIN[0] && m.cellOf(i)[1] === FIN[1] && p[0] * sign > 0;
    const box = m.bounds(fin);
    if (probe) console.log('ear fin', sign, box);
    m.scaleRegion((p, i) => (fin(p, i) ? 1 : 0), [box.center[0] - sign * (box.max[0] - box.min[0]) * 0.5, box.center[1], box.center[2]], 1.7);
  }

  // Brow horns sweeping back over the eyes
  const skull = m.bounds((p, i) => m.weightOf(i, head) > 0.6 && m.cellOf(i)[0] === BODY[0] && m.cellOf(i)[1] === BODY[1]).center;
  if (probe) console.log('skull', skull);
  for (const sign of [1, -1]) {
    const d = [sign * 0.5, 0.75, 0.25];
    const at = m.surface(skull, d, (p, i) => m.weightOf(i, head) > 0.6, 0.93);
    m.add(cone(6, 0.3), place(vec3.scaleAndAdd([], at, vec3.normalize([], d), -0.04), [sign * 0.45, 0.8, -0.75], [0.05, 0.26, 0.05], [0, 0, 1]), 'Head', SPIKE);
  }

  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? 1 : -1;
    // Blade fins along the forearms
    const fore = m.jointPos(`LowerArm.${side}`);
    const armBox = m.bounds((p, i) => m.weightOf(i, names(`LowerArm.${side}`)) > 0.6);
    if (probe) console.log('forearm', side, fore, armBox);
    const top = m.surface([fore[0] + sign * 0.1, fore[1], fore[2]], [0, 1, -0.5], (p, i) => m.weightOf(i, names(`LowerArm.${side}`)) > 0.5, 0.9);
    m.add(cone(8, sign * -0.6), place(vec3.add([], top, [0, -0.04, 0.02]), [sign * -0.15, 1, -0.75], [0.12, 0.3, 0.022], [1, 0, 0]), `LowerArm.${side}`, GLOW);
    // Spikes on the shoulders
    const sh = m.jointPos(`UpperArm.${side}`);
    [[0.03, 0.2], [0.14, 0.14]].forEach(([along, size]) => {
      const c = [sh[0] + sign * along, sh[1], sh[2]];
      const d = [sign * 0.3, 1, -0.3];
      const at = m.surface(c, d, (p, i) => m.weightOf(i, names(`UpperArm.${side}`, `Shoulder.${side}`, 'Torso')) > 0.3, 0.8, 0.07);
      m.add(cone(6), place(vec3.scaleAndAdd([], at, vec3.normalize([], d), -0.03), d, [size * 0.3, size, size * 0.3]), `UpperArm.${side}`, SPIKE);
    });
  }
}

const FINALS = {
  solardrake: ['mon-flying-dragon-evolved', 'mon-flying-dragon-final', solardrake],
  saguardian: ['mon-big-cactoro', 'mon-big-cactoro-final', saguardian],
  leviajaw: ['mon-big-fish', 'mon-big-fish-final', leviajaw],
};
for (const [name, [source, target, edit]] of Object.entries(FINALS)) {
  if (only && only !== name) continue;
  await build(source, target, edit);
}

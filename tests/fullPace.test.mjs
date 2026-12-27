import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile:false, server:{middlewareMode:true,hmr:false,watch:null}, optimizeDeps:{noDiscovery:true} });
const { FullPace, SMALLEST } = await server.ssrLoadModule('/src/rendering/fullPace.ts');
after(()=>server.close());

// A screen of `beat` seconds and a card that needs `fixed` + `whole` * size² seconds a picture; missed beats are waited for.
function play(seconds, {size, beat=1/60, fixed=.004, whole=()=>.02, largest=1, mayShrink=true}) {
  const pace = new FullPace(), sizes = [];
  let t = 0, ema = 1/60, changes = 0, missed = 0;
  while (t < seconds) {
    const work = fixed + whole(t)*size*size, dt = Math.max(beat, work);
    if (dt > beat*1.05) missed += dt;
    ema += (dt-ema)*.08; t += dt;
    const to = pace.next(dt, ema, size, largest, mayShrink);
    if (to !== size) { changes++; size = to; sizes.push([+t.toFixed(1), +size.toFixed(3)]); }
  }
  return {size, sizes, changes, missed, keep:pace.lasting(size)};
}

test('a card with room to spare gets the whole picture', () => {
  const r = play(120, {size:.6, whole:()=>.008});
  assert.equal(r.size, 1);
  assert.equal(r.missed, 0);
});

test('a size that misses beats is taken back and rarely tried again', () => {
  const r = play(1800, {size:.6}); // full pace up to 0.79
  assert.ok(r.size < .8 && r.size > .7, `${r.size}`);
  assert.ok(r.missed < 12, `${r.missed} s of half an hour`);
  assert.ok(r.keep < .8);
});

test('a heavier place is drawn smaller until the full pace is back', () => {
  const r = play(90, {size:.72, whole:t=>t<30?.02:.028});
  assert.ok(r.size <= .67 && r.size >= SMALLEST, `${r.size}`);
  assert.ok(r.missed < 10, `${r.missed}`);
});

test('a slower screen changes nothing, a stalling game is drawn smaller', () => {
  assert.equal(play(60, {size:1, beat:1/50, whole:()=>.01}).changes, 0);
  assert.equal(play(60, {size:1, whole:()=>.08}).size, SMALLEST);
  assert.equal(play(60, {size:1, whole:()=>.08, mayShrink:false}).size, 1);
});

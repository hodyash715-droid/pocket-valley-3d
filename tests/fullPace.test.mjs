import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile:false, server:{middlewareMode:true,hmr:false,watch:null}, optimizeDeps:{noDiscovery:true} });
const { FullPace, SMALLEST } = await server.ssrLoadModule('/src/rendering/fullPace.ts');
after(()=>server.close());

// A screen of `beat` seconds and a card that needs `fixed` + `whole` * size² seconds a picture, now and then up to a
// tenth more; a picture that is not ready waits for the next beat.
function play(seconds, {size, beat=1/60, fixed=.004, whole=()=>.02, largest=1, mayShrink=true}) {
  const pace = new FullPace(), sizes = [];
  let t = 0, ema = 1/60, changes = 0, late = 0, chance = 7;
  while (t < seconds) {
    chance = chance*16807%2147483647;
    const work = (fixed + whole(t)*size*size)*(1 + .1*(chance/2147483647)**8), dt = Math.ceil(work/beat - 1e-9)*beat;
    if (dt > beat*1.05) late++;
    ema += (dt-ema)*.08; t += dt;
    const to = pace.next(dt, ema, size, largest, mayShrink);
    if (to !== size) { changes++; size = to; sizes.push([+t.toFixed(1), +size.toFixed(3)]); }
  }
  return {size, sizes, changes, late, keep:pace.lasting(size)};
}

test('a card with room to spare gets the whole picture', () => {
  const r = play(120, {size:.6, whole:()=>.008});
  assert.equal(r.size, 1);
  assert.equal(r.late, 0);
});

test('a size that misses beats is taken back and rarely tried again', () => {
  const r = play(1800, {size:.6}); // full pace up to 0.79
  assert.ok(r.size < .8 && r.size > .7, `${r.size}`);
  assert.ok(r.late < 120, `${r.late} of 108000 pictures`);
  assert.ok(r.changes < 14, `${r.changes}`);
  assert.ok(r.keep < .8);
});

test('a heavier place is drawn smaller until the full pace is back', () => {
  const r = play(90, {size:.72, whole:t=>t<30?.02:.028});
  assert.ok(r.size <= .67 && r.size >= SMALLEST, `${r.size}`);
  assert.ok(r.late < 300, `${r.late}`);
});

test('a slower screen changes nothing, a stalling game is drawn smaller', () => {
  assert.equal(play(60, {size:1, beat:1/50, whole:()=>.01}).changes, 0);
  assert.equal(play(60, {size:1, whole:()=>.08}).size, SMALLEST);
  assert.equal(play(60, {size:1, whole:()=>.08, mayShrink:false}).size, 1);
});

import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile:false, server:{middlewareMode:true,hmr:false,watch:null}, optimizeDeps:{noDiscovery:true} });
const { PhonePace, PHONE_SIZES } = await server.ssrLoadModule('/src/rendering/phonePace.ts');
after(()=>server.close());

function play(seconds, frame, levels=1) {
  const pace = new PhonePace(), said = [];
  let t = 0, ema = 1/60;
  while (t < seconds) {
    const dt = frame(t, pace.size, levels); ema += (Math.min(dt,.25)-ema)*.08; t += dt;
    const to = pace.next(dt, ema, levels > 0);
    if (to === 'level') levels--;
    if (to) said.push([Math.round(t), to, pace.size]);
  }
  return { size: pace.size, levels, said };
}

test('a phone held at 30 or 45 pictures a second keeps its sharp picture', () => {
  for (const fps of [30, 45, 60]) assert.deepEqual(play(600, () => 1/fps).said, []);
});
test('pictures that come late now and then cost no sharpness', () => {
  let n = 0;
  assert.deepEqual(play(600, () => (++n % 20 ? 1/60 : 1/15)).said, []);
});
test('a stalling phone gives up a layer first and never draws under the smallest phone size', () => {
  const r = play(300, () => 1/12);
  assert.deepEqual(r.said.slice(0,3).map(s=>s[1]), ['size','level','size']);
  assert.equal(r.size, PHONE_SIZES.at(-1)); assert.ok(r.size >= 1); assert.equal(r.said.at(-1)[1], 'heavy');
});
test('after a slow minute the sharp picture comes back', () => {
  assert.equal(play(200, t => t < 60 ? 1/20 : 1/50).size, PHONE_SIZES[0]);
});
test('a size that does not last is tried less and less often', () => {
  assert.ok(play(1200, (t, size) => size > 1.2 ? 1/24 : 1/45, 0).said.length < 24);
});

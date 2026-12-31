// node tools/skills/pace.mjs [family ...]: how much damage a family does with its skill tree, next to the same
// creature with the moves it had before the trees (1.00 = the same). Every form is played in the real battle code,
// against a foe that takes everything at its usual strength, with a number of random paths through the tree.
//   PATHS=12   paths for every form      SECONDS=60  length of a fight      DETAIL=1  the best and the worst path
import * as THREE from 'three';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null, ws: false }, optimizeDeps: { noDiscovery: true } });
const load = (p) => server.ssrLoadModule('/src/' + p + '.ts');
const noop = () => {};
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null, setItem: noop } });
globalThis.window = { addEventListener: noop };
const { gameStore: store, createCreatureInstance: mon } = await load('state/gameStore');
const { SKILL_TREES } = await load('data/skills');
const rules = await load('systems/skills');
const { createFieldBattle } = await load('battle/fieldBattle');
const { createWildBattleContext: wild } = await load('systems/encounters');
const { getEvolutionFamily: family } = await load('data/creatures');

const PATHS = Number(process.env.PATHS ?? 12), SECONDS = Number(process.env.SECONDS ?? 60);
const only = process.argv.slice(2);

function dice(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Damage per second of one creature, played by somebody who always presses the most useful button. */
function play(own) {
  Math.random = () => 0.65; // no critical hits, no dodges, no misses: only the skills count
  store.resetNewGame();
  store.getState().party = [own];
  own.currentHp = own.maxHp = 1e6;
  const foe = mon('dunekit', own.level); // a normal element: nothing is strong or weak against it
  delete foe.skills;
  const ctx = wild('dunekit', own.level);
  ctx.enemyParty = [foe];
  let view, send, dealt = 0;
  const scene = new THREE.Scene();
  const field = { focus: null, spread: 0, player: new THREE.Vector3(), free: () => true, takeLead: () => null, takeWild: () => null, getThrowOrigin: () => new THREE.Vector3(), getNpcPos: () => null, facePlayerToward: noop };
  const models = {
    createCreatureModel: () => ({ group: new THREE.Group(), setAnim: noop, update: noop, triggerAttack: noop, triggerHit: noop, setGlowWhite: noop, dispose: noop }),
    createCaptureOrbModel: () => new THREE.Group(),
    BattleVfxManager: class { update() {} clear() {} spawnMoveVfx() {} spawnCatchSparkles() {} spawnHitBurst() {} spawnEvolutionCharge() {} spawnEvolutionBurst() {} spawnCharge() {} spawnTypeImpact() {} spawnSignature() {} },
  };
  const battle = createFieldBattle({ scene, field }, models, { playSfx: noop, playMusic: noop, hush: noop }, null, (_, command) => {
    send = command;
    return { render: (v) => { view = v; }, hide: noop, damage: noop, evolveCard: noop, skillChoice: noop };
  });
  store.setMode('battle');
  battle.start(ctx);
  for (let i = 0; i < 40; i++) battle.update(0.05, 0);
  // far more than it could lose at once: with its usual HP every strong hit would be cut off at the last point
  const full = foe.maxHp * 100;
  foe.currentHp = full;
  const worth = (m) => {
    if (m.power > 0) return m.power * (1 + (m.fx?.extra ?? []).reduce((a, b) => a + b, 0));
    const tags = new Map(view.tags.map((t) => [t.id === 'foe' ? 'enemy' : 'self', t.effects]));
    // only what makes the damage bigger, and only when it is not running already
    const good = (m.fx?.effects ?? []).filter((e) => ['power', 'mark', 'burn', 'poison'].includes(e.kind) || (e.kind === 'speed') || (e.kind === 'guard' && e.on === 'enemy'));
    return good.length && !good.every((e) => tags.get(e.on)?.some((x) => x.kind === e.kind)) ? 200 : 0;
  };
  for (let i = 0; i < SECONDS * 20; i++) {
    if (!view.locked) {
      if (view.burst >= 1) send('burst');
      if (view.queued === null) {
        const best = view.moves.map((m, k) => ({ k, w: view.remaining[k] <= 0 ? worth(m) : 0 })).sort((a, b) => b.w - a.w)[0];
        if (best.w > 0) send('move:' + best.k);
      }
    }
    battle.update(0.05, 0);
    dealt += full - foe.currentHp;
    foe.currentHp = full;
  }
  return dealt / SECONDS;
}

let bad = 0;
const rows = [];
for (const [first, tree] of Object.entries(SKILL_TREES)) {
  if (only.length && !only.includes(first)) continue;
  const forms = family(first);
  const ratios = forms.map((sp, form) => {
    // in the middle of the levels this form is played at
    const from = form ? forms[form - 1].evolveLevel : 5, to = sp.evolveLevel ?? 50;
    const level = Math.round((from + to) / 2);
    const before = mon(sp.id, level);
    delete before.skills;
    const base = play(before);
    const random = dice(form * 97 + 11);
    for (let i = 0; i < 20; i++) random();
    const runs = Array.from({ length: form ? PATHS : 1 }, () => {
      const now = mon(sp.id, level);
      now.skills = { picks: [] };
      rules.choosePath(now, random);
      const picks = [...now.skills.picks];
      return { ratio: play(now) / base, picks };
    }).sort((a, b) => a.ratio - b.ratio);
    return { mean: runs.reduce((a, r) => a + r.ratio, 0) / runs.length, low: runs[0], high: runs.at(-1) };
  });
  const grown = ratios.slice(1);
  const mean = grown.reduce((a, r) => a + r.mean, 0) / grown.length;
  const off = Math.abs(mean - 1) > 0.2;
  if (off) bad++;
  console.log(`${off ? '!!' : 'ok'} ${first.padEnd(12)} ${mean.toFixed(2)}  | first form ${ratios[0].mean.toFixed(2)} | ` + grown.map((r) => `${r.mean.toFixed(2)} (${r.low.ratio.toFixed(2)}-${r.high.ratio.toFixed(2)})`).join('  '));
  if (process.env.DETAIL) for (const [i, r] of grown.entries()) console.log(`     form ${i + 2}\n       low  ${r.low.picks.join(', ')}\n       high ${r.high.picks.join(', ')}`);
  rows.push(mean);
}
console.log(`${rows.length} families, ${bad} outside 0.80-1.20`);
await server.close();

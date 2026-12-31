import { readFileSync } from 'node:fs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } });
const load = (path) => server.ssrLoadModule('/src/' + path + '.ts');
const { gameStore: store, createCreatureInstance: mon } = await load('state/gameStore');
const { SKILL_TREES, SKILL_CARDS } = await load('data/skills');
const rules = await load('systems/skills');
const { techniques } = await load('battle/fieldRules');
const { createFieldBattle } = await load('battle/fieldBattle');
const { createWildBattleContext: wild } = await load('systems/encounters');
const { buyItem } = await load('systems/economy');
const { getEvolutionFamily: family, CREATURES } = await load('data/creatures');
const { getMove } = await load('data/moves');
const random = Math.random;
after(async () => { Math.random = random; await server.close(); });
const noop = () => {};
let saved;
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => saved, setItem: (_, v) => { saved = v; } } });
globalThis.window = { addEventListener: noop };

/** A partner of the given form with exactly these cards. */
function partner(speciesId, level, ...cards) {
  const m = mon(speciesId, level);
  m.skills = { picks: [] };
  for (const id of cards) {
    const at = SKILL_TREES[family(speciesId)[0].id].tiers.findIndex((tier) => [...tier.attack, ...tier.strategy].some((c) => c.id === id));
    const row = SKILL_TREES[family(speciesId)[0].id].tiers[at].attack.some((c) => c.id === id) ? 'attack' : 'strategy';
    assert.ok(rules.pickSkill(m, at, row, id), id);
  }
  return m;
}

function fight(own, foe, roll = 0.65) {
  Math.random = () => roll;
  store.resetNewGame();
  store.chooseStarter('emberkit');
  store.getState().party = [own].flat();
  const ctx = wild(foe.speciesId, foe.level);
  ctx.enemyParty = [foe];
  let view, send, result;
  const offers = [];
  const scene = new THREE.Scene();
  const field = { focus: null, spread: 0, player: new THREE.Vector3(), free: () => true, takeLead: () => null, takeWild: () => null, getThrowOrigin: () => new THREE.Vector3(), getNpcPos: () => null, facePlayerToward: noop };
  const models = {
    createCreatureModel: () => ({ group: new THREE.Group(), setAnim: noop, update: noop, triggerAttack: noop, triggerHit: noop, setGlowWhite: noop, dispose: noop }),
    createCaptureOrbModel: () => new THREE.Group(),
    BattleVfxManager: class { update() {} clear() {} spawnMoveVfx() {} spawnCatchSparkles() {} spawnHitBurst() {} spawnEvolutionCharge() {} spawnEvolutionBurst() {} spawnCharge() {} spawnTypeImpact() {} spawnSignature() {} },
  };
  const hits = [];
  const battle = createFieldBattle({ scene, field }, models, { playSfx: noop, playMusic: noop }, null, (_, command) => {
    send = command;
    return { render: (v) => { view = v; }, hide: noop, damage: (_p, n) => hits.push(n), evolveCard: noop, skillChoice: (m, done) => offers.push({ m, done }) };
  });
  store.setMode('battle');
  const done = battle.start(ctx).then((r) => { result = r; });
  const advance = (seconds) => { for (let i = 0; i < Math.round(seconds * 20); i++) battle.update(0.05, 0); };
  advance(1.2);
  return {
    send, advance, hits, offers, done, foe, battle,
    get v() { return view; }, get result() { return result; },
    effects: (id) => Object.fromEntries((view.tags.find((t) => t.id === id)?.effects ?? []).map((e) => [e.kind + (e.bad ? '-' : '+'), e.left])),
    use(moveId) { const i = view.moves.findIndex((m) => m.id === moveId); assert.ok(i >= 0, moveId); send('move:' + i); },
  };
}

test('every tree offers three cards for attack and three for strategy at each of its evolutions', () => {
  const cards = new Map();
  for (const [first, tree] of Object.entries(SKILL_TREES)) {
    const seen = new Set(); // families may share a card, but nobody meets the same one twice
    assert.equal(family(first)[0].id, first);
    assert.equal(getMove(tree.root).type, family(first)[0].type, first);
    assert.equal(tree.tiers.length, family(first).length - 1);
    for (const tier of tree.tiers) for (const row of ['attack', 'strategy']) {
      assert.equal(tier[row].length, 3);
      for (const card of tier[row]) {
        assert.ok(!seen.has(card.id), `${card.id} twice in the tree of ${first}`);
        seen.add(card.id);
        assert.ok(!cards.has(card.id) || cards.get(card.id) === card, `two different cards are called ${card.id}`);
        assert.ok(SKILL_CARDS[card.id] === card, card.id);
        cards.set(card.id, card);
        assert.ok(card.move || card.root || card.signature || card.always, card.id);
      }
    }
    // the third evolution: two elements to choose from, or none
    assert.deepEqual(tree.tiers[2].attack.map((c) => (c.element ? 'second' : c.pure ? 'pure' : '')), ['second', 'second', 'pure']);
  }
  assert.equal(Object.keys(SKILL_CARDS).length, cards.size);
});

test('a first form has one attack and the dash; picks add buttons, the fifth waits and can be swapped in', () => {
  const small = mon('emberkit', 5);
  assert.deepEqual(techniques(small).map((m) => m.id), ['ember', 'quick-attack']);
  assert.equal(rules.pickSkill(small, 0, 'attack', 'blaze-pop'), false); // not evolved yet
  const big = partner('solarwyrm', 40, 'blaze-pop', 'inner-heat', 'ring-of-fire', 'dragon-roar', 'lava-river', 'prey-mark');
  assert.equal(rules.pickSkill(big, 0, 'attack', 'twin-cinders'), false); // that evolution has had its pick
  assert.deepEqual(techniques(big).map((m) => m.id), ['ember', 'blaze-pop', 'inner-heat', 'ring-of-fire']);
  assert.ok(rules.swapSkill(big, 'blaze-pop', 'lava-river'));
  assert.deepEqual(techniques(big).map((m) => m.id), ['ember', 'lava-river', 'inner-heat', 'ring-of-fire']);
});

test('the second element comes with a card, can be turned down, and older partners keep theirs until they choose', () => {
  assert.deepEqual(rules.elementsOf(partner('solarwyrm', 38)), { type: 'fire', second: undefined });
  assert.equal(rules.elementsOf(partner('solarwyrm', 38, 'lava-river')).second, 'rock');
  const pure = partner('solarwyrm', 38, 'pure-fire');
  assert.equal(rules.elementsOf(pure).second, undefined);
  const root = (m) => techniques(m).find((x) => x.id === 'ember').power;
  assert.equal(root(pure), Math.round(root(partner('solarwyrm', 38)) * 1.2));
  const old = mon('solarwyrm', 38);
  delete old.skills;
  assert.equal(rules.elementsOf(old).second, 'wind');
  const before = techniques(old).map((m) => m.id);
  assert.equal(before.length, 4);
  assert.equal(rules.openPicks(old).length, 6);
  rules.pickSkill(old, 0, 'attack', 'twin-cinders');
  assert.equal(rules.elementsOf(old).second, 'wind');
});

test('a Fresh Start Potion gives every pick back; it is bought, and an older save gets one as a present', () => {
  store.resetNewGame();
  store.chooseStarter('emberkit');
  const st = store.getState();
  const m = partner('pyrodrake', 12, 'twin-cinders', 'hot-scales');
  st.party = [m];
  assert.equal(store.freshStart(m), false);
  st.coins = 700;
  assert.ok(buyItem('fresh-start').ok);
  assert.equal(st.coins, 100);
  assert.ok(store.freshStart(m));
  assert.equal(st.inventory['fresh-start'], 0);
  assert.equal(rules.openPicks(m).length, 2);
  assert.equal(store.freshStart(m), false);
  store.pickSkills(m, [{ tier: 0, row: 'attack', id: 'blaze-pop' }, { tier: 0, row: 'strategy', id: 'inner-heat' }]);
  assert.ok(store.load());
  assert.deepEqual(store.getState().party[0].skills.picks, ['blaze-pop', 'inner-heat']);
  assert.equal(store.getState().inventory['fresh-start'], 0);
  const old = JSON.parse(saved);
  const data = old.state ?? old;
  delete data.knowsSkills;
  delete data.inventory['fresh-start'];
  saved = JSON.stringify(old);
  assert.ok(store.load());
  assert.equal(store.getState().inventory['fresh-start'], 1);
  store.save();
  assert.ok(store.load());
  assert.equal(store.getState().inventory['fresh-start'], 1);
});

test('a boost makes hits stronger, runs down in 12 seconds and never adds up', () => {
  const strength = (boosted) => {
    const me = partner('pyrodrake', 40, 'blaze-pop', 'inner-heat');
    me.currentHp = me.maxHp = 9999;
    const b = fight(me, mon('granitox', 40));
    b.advance(1.2);
    if (boosted) { b.use('inner-heat'); for (let i = 0; i < 80 && !b.effects(me.uid)['power+']; i++) b.advance(0.05); assert.ok(b.effects(me.uid)['power+'] > 0.95); b.advance(1.1); }
    b.hits.length = 0;
    const hp = b.foe.currentHp;
    b.use('blaze-pop');
    for (let i = 0; i < 80 && b.foe.currentHp === hp; i++) b.advance(0.05);
    const lost = hp - b.foe.currentHp;
    if (boosted) { b.advance(13); assert.equal(b.effects(me.uid)['power+'], undefined); }
    return lost;
  };
  const plain = strength(false), hot = strength(true);
  assert.ok(plain > 5 && Math.abs(hot / plain - 1.3) < 0.08, `${plain} -> ${hot}`);
});

test('burning hurts for six seconds but leaves the last point; a stop holds the foe once', () => {
  const me = partner('solarwyrm', 40, 'sticky-cinders', 'blinding-flash');
  me.currentHp = me.maxHp = 9999;
  const foe = mon('granitox', 40);
  foe.maxHp = foe.currentHp = 2000;
  const b = fight(me, foe);
  b.advance(1.2);
  b.use('ember');
  for (let i = 0; i < 80 && !b.effects('foe')['burn-']; i++) b.advance(0.05);
  const hp = foe.currentHp;
  b.advance(7.5); // hit-stops hold its clock too
  assert.equal(b.effects('foe')['burn-'], undefined);
  assert.equal(hp - foe.currentHp, 6 * 30);
  b.use('blinding-flash');
  for (let i = 0; i < 80 && !b.effects('foe')['stun-']; i++) b.advance(0.05);
  assert.ok(b.effects('foe')['stun-'] > 0);
  b.advance(1.6);
  assert.equal(b.effects('foe')['stun-'], undefined);
});

test('several strikes from one move, and the phoenix gets up once', () => {
  const me = partner('sunsovereign', 46, 'cinder-fan', 'phoenix');
  const foe = mon('granitox', 60);
  foe.maxHp = foe.currentHp = 5000;
  const b = fight(me, foe);
  me.currentHp = me.maxHp;
  b.advance(1.2);
  b.use('ember');
  b.advance(3);
  assert.ok(b.hits.length >= 5, `${b.hits.length} hits`);
  me.currentHp = 1;
  let up = 0;
  for (let i = 0; i < 400 && !b.result && up < 1; i++) { b.advance(0.05); if (me.currentHp > 1) up = me.currentHp; }
  assert.ok(up > 1 && up <= me.maxHp * 0.25 + 1, `${up} of ${me.maxHp}`);
  me.currentHp = 1;
  b.advance(20);
  assert.equal(me.currentHp, 0);
});

test('after an evolution the battle waits for the choice, then goes on with the new skills', async () => {
  const me = mon('emberkit', 10);
  const b = fight(me, mon('acornip', 2));
  b.send('run');
  for (let i = 0; i < 60 && !b.offers.length; i++) { b.advance(0.5); b.send('confirm'); }
  assert.equal(b.offers.length, 1);
  b.advance(30);
  assert.equal(b.result, undefined);
  b.offers[0].done([{ tier: 0, row: 'attack', id: 'inferno-charge' }, { tier: 0, row: 'strategy', id: 'thick-smoke' }]);
  b.advance(2);
  await b.done;
  assert.equal(me.speciesId, 'pyrodrake');
  assert.deepEqual(techniques(me).map((m) => m.id), ['ember', 'inferno-charge', 'thick-smoke', 'quick-attack']);
});

test('creatures of others come with a finished path of their own', () => {
  for (const first of Object.keys(SKILL_TREES)) for (const sp of family(first)) assert.equal(rules.openPicks(mon(sp.id, 45)).length, 0);
});

test('the first attack follows an element that changes on the way', () => {
  const forms = family('acornip');
  const types = forms.map((f) => f.type);
  assert.ok(new Set(types).size > 1);
  forms.forEach((f, i) => {
    const m = mon(f.id, 40);
    m.skills = { picks: [] };
    assert.equal(techniques(m).find((x) => x.id === SKILL_TREES.acornip.root).type, types[i], f.id);
  });
});

test('more reach helps what flies, and leaves a tackle a tackle', () => {
  const card = Object.values(SKILL_CARDS).find((c) => c.always?.reach);
  let near = 0, far = 0;
  for (const [first, tree] of Object.entries(SKILL_TREES)) {
    const m = mon(first, 20);
    m.skills = { picks: [card.id] };
    const root = rules.skillMoves(m).find((x) => x.id === tree.root);
    if (getMove(tree.root).vfx === 'tackle') { near++; assert.equal(root.fx.reach, undefined, first); }
    else { far++; assert.ok(root.fx.reach > 8, first); }
  }
  assert.ok(near && far, `${near} near, ${far} far`);
});

test('every family that evolves has a tree, only Nimbuluma stays as it was', () => {
  const firsts = new Set(Object.values(CREATURES).map((c) => family(c.id)[0].id));
  assert.deepEqual([...firsts].filter((id) => !SKILL_TREES[id]), ['nimbuluma']);
  assert.equal(family('nimbuluma').length, 1);
});

test('skill pictures: every one is painted with something that exists, and no tree shows the same picture twice',async()=>{
  const {cardArtName}=await load('ui/moveArt');
  const {artNames}=await load('ui/moveArtNames');
  const {default:places}=await Promise.resolve({default:JSON.parse(readFileSync(new URL('../src/assets/icons/places.json',import.meta.url)))});
  for(const name of artNames())assert.ok(name in places,`${name} is not painted: run tools/icons`);
  const {CORE_OF}=await load('ui/moveCoreNames');
  const {SKILL_CARDS}=await load('data/skills');
  const {MOVES}=await load('data/moves');
  for(const [id,core] of Object.entries(CORE_OF)){assert.ok(SKILL_CARDS[id]||MOVES[id],id);assert.ok(core)}
  const {CREATURE_LIST}=await load('data/creatures');
  const {treeOf}=await load('systems/skills');
  const done=new Set();
  for(const c of CREATURE_LIST){
    const tree=treeOf(c.id);
    if(!tree||done.has(tree))continue;
    done.add(tree);
    const seen=new Map();
    for(const tier of tree.tiers)for(const row of ['attack','strategy'])for(const card of tier[row]){
      const src=cardArtName(card,c.type);
      assert.ok(!src.includes('undefined')&&!src.includes('NaN'),card.id);
      assert.ok(!seen.has(src),`${c.id}: ${card.id} looks like ${seen.get(src)}`);
      seen.set(src,card.id);
    }
  }
  assert.ok(done.size>50);
});

import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { gameStrings } from '../tools/i18n/strings.mjs';

const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } });
after(() => server.close());
const load = (path) => server.ssrLoadModule('/src/' + path + '.ts');
const { hasHebrew, setLang, t } = await load('i18n/index');
const LATIN = /[A-Za-z]/;

test('every text of the data has Hebrew: creatures, moves, places, people, quests, talks', async () => {
  const left = Object.values(await gameStrings(load)).flat().filter((s) => !hasHebrew(s));
  assert.deepEqual(left, [], 'add these to src/i18n/he/*.json (node tools/i18n/dump.mjs lists them)');
});

test('texts with changing parts are put together in Hebrew, and never by halves', () => {
  setLang('en');
  assert.equal(t('Cindrake fainted!'), 'Cindrake fainted!');
  setLang('he');
  assert.equal(t('Cindrake fainted!'), 'סינדרייק התעלף!');
  assert.equal(t('CHOOSE CINDRAKE!'), 'לבחור את סינדרייק!');
  assert.equal(t('Something new fainted!'), 'Something new fainted!');
  for (const s of [
    'Tall grass in Meadow Trail or Sunlit Forest or Ember Pass. Comes out far more often at night.',
    'New quest: Field Notes. Bond with 5 different creatures. Reward: 500 G, 5 Bond Seeds, 1 Star Seed.',
    '+120 XP each · Cindrake Lv.12, Finlet Lv.9 · Next: Shardlet',
    'Victory · +40 XP · Cindrake Lv.6 · +200 G',
    'Cinder Spit · −14 strong match-up!',
    'Bond with 5 different creatures. From Scout Pip, Crossroads Town.',
    'Let me look at my notes... Earn the Stone Crest. That is at: Stonecrest Hall.',
    'Cindrake grew from level 15 to 16! It evolved into Pyrodrake!',
    "Champions' Cup: the semi-final",
    'Kai · Shardlet joined the battle!',
    'Cindrake · Hiccup Meteor!',
    '#004 • Ember Whelp',
  ]) assert.ok(!LATIN.test(t(s)), `${s} -> ${t(s)}`);
  setLang('en');
});

test('people have something to say, and trainers call out in battle', async () => {
  const { TALKS, battleLine } = await load('data/talks');
  const { WORLD_LAYOUT } = await load('data/worldLayout');
  const ids = new Set(WORLD_LAYOUT.npcs.map((n) => n.id));
  assert.deepEqual(Object.keys(TALKS).filter((id) => !ids.has(id)), []);
  for (const n of WORLD_LAYOUT.npcs) if (n.role === 'villager') assert.ok(TALKS[n.id]?.length, n.id);
  assert.equal(battleLine('Warden Tessa', 'start', 0), 'Stand firm, my stones.');
  assert.ok(battleLine('Hiker Leo', 'hurt', 0.99));
});

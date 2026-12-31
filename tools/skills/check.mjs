// node tools/skills/check.mjs [file ...]: goes through the rules of the skill cards and trees and prints what is wrong.
// Files are named like "pool/fire" or "families/desert"; without one, everything is checked and the use of the pools
// is counted. Hebrew that is still in tools/skills/.he/*.json (see merge.mjs) counts as well.
import fs from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null, ws: false }, optimizeDeps: { noDiscovery: true } });
const load = (p) => server.ssrLoadModule('/src/' + p + '.ts');
const { MOVES, getMove } = await load('data/moves');
const { getEvolutionFamily: family } = await load('data/creatures');
const files = process.argv.slice(2);
const DIR = 'src/data/skillCards/';
const list = (d) => fs.readdirSync(DIR + d).map((f) => `${d}/${f.replace('.ts', '')}`);
const he = JSON.parse(fs.readFileSync('src/i18n/he/skills.json', 'utf8'));
const others = {};
for (const f of fs.readdirSync('src/i18n/he')) if (f !== 'skills.json') for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync('src/i18n/he/' + f, 'utf8')))) others[k.toLowerCase()] = v;
if (fs.existsSync('tools/skills/.he')) for (const f of fs.readdirSync('tools/skills/.he')) {
  for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync('tools/skills/.he/' + f, 'utf8')))) {
    if (he[k] && he[k] !== v) console.log(`!! ${f}: "${k}" already has other Hebrew: ${he[k]}`);
    he[k] ??= v;
  }
}

const PAIRS = { fire: ['rock', 'wind', 'metal'], water: ['electric', 'wind', 'grass'], grass: ['water', 'rock', 'wind'], electric: ['metal', 'wind', 'water'], rock: ['fire', 'metal', 'grass'], wind: ['electric', 'water', 'fire'], metal: ['electric', 'fire', 'rock'], normal: ['grass', 'rock', 'wind'] };
// the first trees were made before some of these rules
const OLD = new Set(Object.values(await load('data/skillCards/families/starters')).flatMap((g) => Object.values(g)).flatMap((t) => t.tiers.flatMap((x) => [...x.attack, ...x.strategy])).map((c) => c.id));

let wrong = 0;
const say = (where, text) => { wrong++; console.log(`!! ${where}: ${text}`); };
const near = (a, b) => Math.abs(a - b) < 0.006;
const fxOf = (c) => c.move?.fx ?? c.root ?? c.signature ?? {};
/** What a card does, without its power and its words. */
const deed = (c) => {
  const f = fxOf(c);
  const e = (f.effects ?? []).map((x) => `${x.on}:${x.kind}${x.amount > 0 ? '+' : '-'}`).sort().join(',');
  return [c.kind, c.element ? 'second' : '', c.pure ? 'pure' : '', c.kind === 'attack' ? c.move.type : '', e, f.extra ? `x${f.extra.length}` : '', f.homing ? 'homing' : '', f.radius ? 'wide' : '', f.reach ? (f.reach < 4 ? 'close' : 'far') : '', f.push ? (f.push > 0 ? 'push' : 'pull') : '', f.drain ? 'drain' : '', c.move?.power > 0 && f.wait ? 'quick' : '', Object.keys(c.always ?? {}).sort().join('+')].filter(Boolean).join(' ');
};

function checkCard(c) {
  const bad = (t) => say(c.id, t);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.id)) bad('the id is not kebab-case');
  if (MOVES[c.id]) bad('there is a move with this id already');
  if (c.name.length > 24) bad(`the English name is long: ${c.name}`);
  for (const text of [c.name, c.description]) {
    if (!he[text]) { bad(`no Hebrew for "${text}"`); continue; }
    if (others[text.toLowerCase()] && others[text.toLowerCase()] !== he[text]) bad(`"${text}" has other Hebrew elsewhere in the game: ${others[text.toLowerCase()]}`);
    const digits = (s) => (s.match(/\d+/g) ?? []).sort().join();
    if (digits(text) !== digits(he[text])) bad(`the numbers of the Hebrew differ: ${he[text]}`);
    if (/[A-Za-z]/.test(he[text])) bad(`Latin letters in the Hebrew: ${he[text]}`);
  }
  if (OLD.has(c.id)) return;
  const name = he[c.name] ?? '';
  if (name.split(' ').length > 3 || name.length > 16 || name.split(' ').some((w) => w.length > 9)) bad(`the Hebrew name will not fit (3 words, 16 letters): ${name}`);
  if (c.description.length > 150) bad('the text is long');
  const f = fxOf(c), effects = f.effects ?? [], p = c.always ?? {};
  // numbers in the text are numbers of the card
  const pct = [...effects.map((e) => (e.kind === 'mend' ? e.amount * e.seconds : Math.abs(e.amount)) * 100), ...Object.values(p).filter((v) => typeof v === 'number').map((v) => v * 100), (f.drain ?? 0) * 100, p.dodge ? (p.dodge - 1) * 100 : 0, p.regen ? p.regen * 6000 : 0];
  for (const [, n] of c.description.matchAll(/(\d+(?:\.\d+)?)%/g)) if (!pct.some((v) => near(v / 100, n / 100))) bad(`says ${n}%, the card has ${pct.filter(Boolean).map((v) => +v.toFixed(1))}`);
  for (const [, n] of c.description.matchAll(/(\d+(?:\.\d+)?) seconds/g)) if (!effects.some((e) => near(e.seconds, +n)) && !(f.wait && near(f.wait, +n)) && !(p.regen && +n === 60)) bad(`says ${n} seconds`);
  if (['boost', 'weaken', 'heal'].includes(c.kind) && !/\d|third|quarter|half|fifth/.test(c.description)) bad('a boost or a weakening has to say how much or how long');
  // times
  for (const e of effects) {
    const want = e.kind === 'burn' || e.kind === 'poison' || e.kind === 'mend' ? 6 : e.kind === 'stun' ? null : e.on === 'self' ? 12 : 8;
    if (want && e.seconds !== want) bad(`${e.kind} on ${e.on} lasts ${e.seconds}s, not ${want}`);
    if (e.kind === 'stun' && (c.kind === 'weaken' || c.kind === 'signature' ? e.seconds > 1.5 : e.seconds > 0.9)) bad('the stop is too long');
    const max = { power: [0.35, 0.3], guard: [0.4, 0.3], speed: [0.35, c.kind === 'signature' ? 0.5 : 0.35], thorns: [0.4, 0], mend: [0.3 / 6, 0], burn: [0, c.kind === 'signature' ? 0.03 : 0.02], poison: [0, c.kind === 'signature' ? 0.03 : 0.02], mark: [0, 0.25], stun: [0, 1] }[e.kind][e.on === 'self' ? 0 : 1];
    const rider = c.kind === 'attack' || c.kind === 'upgrade';
    const cap = rider && ['power', 'guard', 'mark', 'thorns'].includes(e.kind) ? 0.16 : rider && e.kind === 'speed' ? 0.3 : rider && e.kind === 'mend' ? 0.1 / 6 : max;
    if (Math.abs(e.amount) > cap + 1e-6) bad(`${e.kind} ${e.amount} on ${e.on} is more than ${cap.toFixed(3)}`);
    if (e.on === 'enemy' && e.amount > 0 && ['power', 'guard', 'speed', 'mend', 'thorns'].includes(e.kind)) bad(`${e.kind} would help the foe`);
    if (e.on === 'self' && (e.amount < 0 || ['burn', 'poison', 'mark', 'stun'].includes(e.kind))) bad(`${e.kind} would hurt its user`);
  }
  if ((c.kind === 'boost' || c.kind === 'heal') && effects.some((e) => e.on !== 'self')) bad('a boost works on its user only');
  if (c.kind === 'weaken' && effects.some((e) => e.on !== 'enemy')) bad('a weakening works on the foe only');
  if (c.kind === 'heal' && !effects.some((e) => e.kind === 'mend')) bad('heals nothing');
  // attacks
  const extra = (f.extra ?? []).reduce((a, b) => a + b, 0);
  if (c.kind === 'attack') {
    const { power, type } = c.move;
    if (c.element ? power < 80 || power > 92 : power < 74 || power > 98) bad(`power ${power}`);
    if (power * (1 + extra) > 100) bad(`all its strikes together make ${Math.round(power * (1 + extra))}, more than 100`);
    if (c.element && c.element !== type) bad('a second element comes with an attack of that element');
    if (c.element && !c.description.startsWith(`Second element: ${c.element}. `)) bad(`starts with "Second element: ${c.element}. "`);
    if (!Object.keys(f).length) bad('does nothing special');
    if (f.wait && (f.wait < 2 || f.wait > 9)) bad(`wait ${f.wait}`);
  } else if (f.wait && !['boost', 'weaken', 'heal'].includes(c.kind)) bad('an upgrade does not change the wait');
  if (extra > 0.75) bad('too many further strikes');
  if (f.homing && !f.extra) bad('homing is only for further strikes');
  if (f.radius && (f.radius < 1.7 || f.radius > 3.2)) bad(`radius ${f.radius}`);
  if (f.reach && f.reach > 4 && f.reach > 11) bad(`reach ${f.reach}`);
  if (f.reach && f.reach < 2.4) bad(`reach ${f.reach}`);
  if (f.push && Math.abs(f.push) > 2.6) bad(`push ${f.push}`);
  if (f.drain && f.drain > 0.35) bad(`drain ${f.drain}`);
  if (c.kind === 'signature' && f.push) bad('push does nothing on a signature move that is not already strong enough: leave it out');
  if (c.kind === 'signature' && (f.radius || f.reach || f.extra || f.homing)) bad('a signature move only takes effects and drain');
  const limits = { ownPower: 0.2, reach: 3, dodge: 2, prey: 0.35, phoenix: 0.3, auraPower: 0.15, auraGuard: 0.15, burst: 0.3, regen: 0.008 };
  for (const [k, v] of Object.entries(p)) if (typeof v === 'number' && v > limits[k]) bad(`${k} ${v} is more than ${limits[k]}`);
  if (p.ownPower && !c.pure && p.ownPower > 0.1) bad('more than 10% for its own element belongs to the pure card');
}

const poolCards = new Map(), poolOf = new Map();
for (const f of list('pool')) {
  let mod;
  try { mod = await load('data/skillCards/' + f); } catch (e) { if (!files.length || files.includes(f)) say(f, 'does not load: ' + e.message); continue; }
  const deeds = new Map();
  for (const group of Object.values(mod)) for (const [key, c] of Object.entries(group)) {
    const mine = !files.length || files.includes(f);
    if (mine && key !== c.id.replace(/-(\w)/g, (_, x) => x.toUpperCase())) say(c.id, `is kept as ${key}`);
    if (poolCards.has(c.id)) say(c.id, `is in ${poolOf.get(c.id)} and in ${f}`);
    poolCards.set(c.id, c);
    poolOf.set(c.id, f);
    if (!mine) continue;
    checkCard(c);
    const d = deed(c);
    if (deeds.has(d) && !(OLD.has(c.id) && OLD.has(deeds.get(d)))) say(c.id, `does the same as ${deeds.get(d)} (${d})`);
    deeds.set(d, c.id);
  }
}

const usage = new Map([...poolCards.keys()].map((k) => [k, []]));
const own = new Map(), names = new Map();
for (const c of poolCards.values()) names.set(c.name.toLowerCase(), c.id).set(he[c.name], c.id);
let trees = 0;
for (const f of list('families')) {
  let mod;
  try { mod = await load('data/skillCards/' + f); } catch (e) { if (!files.length || files.includes(f)) say(f, 'does not load: ' + e.message); continue; }
  const mine = !files.length || files.includes(f);
  for (const [first, tree] of Object.values(mod).flatMap((g) => Object.entries(g))) {
    trees++;
    const forms = family(first), starter = f === 'families/starters';
    const bad = (t) => say(first, t);
    const cards = tree.tiers.flatMap((t) => [...t.attack, ...t.strategy]);
    let special = 0;
    for (const c of cards) {
      if (poolCards.has(c.id)) {
        if (poolCards.get(c.id) !== c) say(c.id, `${first} has a copy of a pool card: use the one of the pool`);
        usage.get(c.id).push(first);
        continue;
      }
      special++;
      if (own.has(c.id)) say(c.id, `is in the tree of ${own.get(c.id)} and of ${first}: move it to a pool`);
      own.set(c.id, first);
      for (const n of [c.name.toLowerCase(), he[c.name]]) {
        if (n && names.has(n) && names.get(n) !== c.id && mine) say(c.id, `is called like ${names.get(n)}: ${n}`);
        names.set(n, c.id);
      }
      if (mine) checkCard(c);
    }
    if (!mine) continue;
    if (new Set(cards.map((c) => c.id)).size !== 24) bad(`${new Set(cards.map((c) => c.id)).size} different cards, not 24`);
    if (tree.tiers.length !== 4 || tree.tiers.some((t) => t.attack.length !== 3 || t.strategy.length !== 3)) { bad('four tiers of three and three'); continue; }
    if (getMove(tree.root).type !== forms[0].type) bad(`the root ${tree.root} is not ${forms[0].type}`);
    if (starter) continue;
    if (special < 3 || special > 4) bad(`${special} cards of its own, not 3 or 4`);
    const pattern = tree.tiers[2].attack.map((c) => (c.element ? 'second' : c.pure ? 'pure' : '-')).join();
    if (pattern !== 'second,second,pure') bad(`third attack row is ${pattern}`);
    const late = forms.at(-1).type, before = forms.map((x) => x.secondaryType).find(Boolean);
    const two = tree.tiers[2].attack.slice(0, 2).map((c) => c.element);
    if (before && two[0] !== before) bad(`its second element of today, ${before}, has to be the first choice`);
    for (const e of two) if (e !== before && !PAIRS[late].includes(e)) bad(`${late} does not go with ${e}`);
    if (two[0] === two[1]) bad('twice the same second element');
    tree.tiers.forEach((t, i) => {
      const now = i ? late : forms[0].type;
      for (const c of [...t.attack, ...t.strategy]) {
        if (i !== 2 && (c.element || c.pure)) say(first, `${c.id} belongs to the third evolution`);
        if (c.kind === 'attack' && !c.element && c.move.type !== now) say(first, `${c.id} is ${c.move.type}, the creature is ${now}`);
        if (['boost', 'weaken', 'heal'].includes(c.kind) && c.move.type !== now && c.move.type !== 'normal') say(first, `${c.id} has the colour of ${c.move.type}`);
        if (c.pure && !c.description.toLowerCase().includes(now)) say(first, `${c.id} is for another element`);
        if (c.kind === 'upgrade' && !c.description.includes(getMove(tree.root).name)) say(first, `${c.id} does not speak of ${getMove(tree.root).name}`);
      }
      for (const c of t.attack) if (['boost', 'weaken', 'heal'].includes(c.kind)) say(first, `${c.id} is a strategy card`);
      for (const c of t.strategy) if (['attack', 'upgrade', 'signature'].includes(c.kind)) say(first, `${c.id} is an attack card`);
      if (i < 2 && !t.attack.some((c) => c.kind === 'attack')) bad(`evolution ${i + 1} offers no new attack`);
      if (new Set([...t.attack.map(deed)]).size !== 3) bad(`two attack cards of evolution ${i + 1} do the same`);
      if (new Set([...t.strategy.map(deed)]).size !== 3) bad(`two strategy cards of evolution ${i + 1} do the same`);
    });
    if (tree.tiers[3].attack.filter((c) => c.kind === 'signature').length !== 1) bad('one card of the last attack row changes the signature move');
    // what cannot add up must not be offered in two different rows
    const rows = tree.tiers.flatMap((t) => [t.attack, t.strategy]);
    const seen = new Map();
    rows.forEach((row, r) => {
      const here = new Set();
      for (const c of row) {
        for (const k of Object.keys(c.always ?? {})) here.add('always ' + k);
        if (['boost', 'weaken', 'heal'].includes(c.kind)) { const e = fxOf(c).effects[0]; here.add(`${e.on} ${e.kind}`); }
        if (c.kind === 'upgrade') for (const k of ['push', 'radius', 'drain', 'extra']) if (fxOf(c)[k] && k !== 'extra') here.add('first attack ' + k);
      }
      for (const k of here) { if (seen.has(k)) bad(`${k} is in two rows: ${rows[seen.get(k)].concat(row).filter((c) => (c.always && ('always ' + Object.keys(c.always).join()).includes(k.slice(7))) || k.includes(fxOf(c).effects?.[0]?.kind ?? '-')).map((c) => c.id)}`); seen.set(k, r); }
    });
    if (rows.some((row) => row.filter((c) => c.always).length === 3 && row !== tree.tiers[3].strategy && row !== tree.tiers[3].attack)) bad('a whole row of cards that only sit there');
  }
}

if (!files.length) {
  const count = [...usage].sort((a, b) => a[1].length - b[1].length);
  const used = count.filter(([, v]) => v.length).length;
  console.log(`${trees} trees · ${used} shared cards in use (${count.length} in the pools) + ${own.size} of one family = ${used + own.size} different cards`);
  console.log('use of the pools: ' + count.map(([k, v]) => `${k} ${v.length}`).join(', '));
}
console.log(wrong ? `${wrong} things to put right` : 'all rules kept');
await server.close();
process.exitCode = wrong ? 1 : 0;

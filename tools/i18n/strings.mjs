/** Every English text the game's data can show, by kind: used by the Hebrew test and by whoever translates a new region. */
export async function gameStrings(load) {
  const { CREATURE_LIST } = await load('data/creatures');
  const { MOVES } = await load('data/moves');
  const { QUESTS } = await load('data/quests');
  const { ITEM_LIST } = await load('data/items');
  const { WORLD_LAYOUT } = await load('data/worldLayout');
  const { signatureName } = await load('battle/signature');
  const { BASIC_MOVE } = await load('battle/fieldRules');
  const { SKILL_CARDS } = await load('data/skills');
  const { STYLE_MOVES } = await load('systems/trainerTeams');
  const { TALKS } = await load('data/talks').catch(() => ({ TALKS: {} }));
  const out = { creatures: [], titles: [], creatureText: [], moves: [], moveText: [], skills: [], signatures: [], zones: [], zoneText: [], signs: [], people: [], items: [], quests: [], talks: [] };
  for (const c of CREATURE_LIST) { out.creatures.push(c.name); out.titles.push(c.title); out.creatureText.push(c.description); out.signatures.push(signatureName(c.id)); }
  for (const m of [...Object.values(MOVES), BASIC_MOVE]) { out.moves.push(m.name); out.moveText.push(m.description); }
  for (const c of Object.values(SKILL_CARDS)) out.skills.push(c.name, c.description);
  for (const m of Object.values(STYLE_MOVES)) out.skills.push(m.name, m.description);
  for (const z of WORLD_LAYOUT.zones) { out.zones.push(z.name); out.zoneText.push(z.subtitle); }
  for (const s of WORLD_LAYOUT.signs) out.signs.push(s.title, ...s.lines);
  for (const n of WORLD_LAYOUT.npcs) out.people.push(n.name, ...(n.badgeReward ? [n.badgeReward] : []), ...n.dialogueBefore, ...(n.dialogueAfter ?? []));
  for (const i of ITEM_LIST) out.items.push(i.name, i.description);
  for (const q of QUESTS) out.quests.push(q.title, q.place, q.summary, ...q.intro, q.reminder, ...q.done);
  const walk = (v) => { if (typeof v === 'string') out.talks.push(v); else if (v && typeof v === 'object') for (const x of Object.values(v)) walk(x); };
  walk(TALKS);
  for (const k of Object.keys(out)) out[k] = [...new Set(out[k])].filter((s) => /[A-Za-z]/.test(s));
  return out;
}

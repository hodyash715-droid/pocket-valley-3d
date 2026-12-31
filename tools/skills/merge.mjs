// node tools/skills/merge.mjs: puts the Hebrew of tools/skills/.he/*.json (written side by side) into
// src/i18n/he/skills.json, in front of the words of the page itself, and empties the folder.
import fs from 'node:fs';
const DIR = 'tools/skills/.he/', FILE = 'src/i18n/he/skills.json';
const text = fs.readFileSync(FILE, 'utf8'), have = JSON.parse(text);
const lines = [];
for (const f of fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort() : []) {
  for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(DIR + f, 'utf8')))) {
    if (have[k]) { if (have[k] !== v) console.log(`kept "${k}": ${have[k]} (not ${v})`); continue; }
    have[k] = v;
    lines.push(` ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
  }
  fs.rmSync(DIR + f);
}
const at = text.search(/\r?\n\s*"New attack":/);
const out = `${text.slice(0, at).trimEnd()}\n${lines.join('\n')}${lines.length ? '\n' : ''}${text.slice(at)}`;
JSON.parse(out);
fs.writeFileSync(FILE, out);
console.log(`${lines.length} texts added`);

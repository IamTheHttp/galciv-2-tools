// node tools/techs.js SAVE: the technologies outside your tree that the rules let a civilization trade, with their bonuses.
// It scans the rules for technology records; the parser doesn't read these fields.
const fs = require('fs'), path = require('path');
const GC2Save = require('../src/gc2save.js');

const bytes = fs.readFileSync(process.argv[2] || path.join(__dirname, '../local-data/saves/republic.sav'));
const save = GC2Save.parse(bytes), text = bytes.toString('latin1');
const names = new Set(save.techs.map(t => t.internalName)), own = new Set(save.techTrees[0].techs);
const string = o => { const n = bytes.readUInt32LE(o); return n < 400 && o + 4 + n < bytes.length ? text.substr(o + 4, n) : null; };

// A record: internal name, name, icon, description, two groups, texts, ids, 152 (38 ints of bonuses), then alignment, hidden,
// one unknown, CanBeTraded, CanBeStolen, CanUseCreativeAbility.
const last = text.lastIndexOf('MinorRace_TechTree'), records = [];
for (let o = text.indexOf('TechTrees'); o < last; o++) {
  const length = bytes.readUInt32LE(o);
  if (length < 3 || length > 45 || !names.has(text.substr(o + 4, length))) continue;
  const name = string(o + 4 + length);
  if (!name || !/^[A-Z0-9][ -~]{2,59}$/.test(name)) continue;
  // A list of required technologies has the same two texts, but no icon name after them.
  const icon = bytes.readUInt32LE(o + 8 + length + name.length);
  if (icon > 40) continue;
  records.push({ at: o, id: text.substr(o + 4, length), name });
}
const trees = [];
records.forEach((r, i) => {
  const end = Math.min(records[i + 1] ? records[i + 1].at : last, r.at + 8000);
  for (let k = r.at + 20; k < end; k++) {
    if (bytes.readUInt32LE(k) !== 152 || bytes.readUInt32LE(k + 156) > 3 || bytes.readUInt32LE(k + 168) > 1) continue;
    r.traded = bytes.readInt32LE(k + 168) === 1;
    r.bonus = Array.from({ length: 38 }, (_, s) => [GC2Save.ABILITY_NAMES[s] || `slot ${s}`, bytes.readInt32LE(k + 4 + 4 * s)])
      .filter(b => b[1]).map(b => `${b[0]} ${b[1] > 0 ? '+' : ''}${b[1]}`).join(', ');
    break;
  }
  if (r.bonus === undefined) return;
  let tree = trees[trees.length - 1];
  if (!tree || tree.ids.has(r.id)) {
    const label = [...text.slice(Math.max(0, r.at - 22000), r.at).matchAll(/([A-Za-z]+)_TechTree/g)].pop();
    trees.push(tree = { name: label ? label[1] : 'unnamed', ids: new Set() });
  }
  tree.ids.add(r.id);
  r.tree = tree.name;
});
const found = new Map();
for (const r of records) {
  if (!r.traded || own.has(r.id)) continue;
  if (!found.has(r.id)) found.set(r.id, { ...r, trees: new Set() });
  found.get(r.id).trees.add(r.tree);
}
for (const r of found.values()) console.log(`${r.name} | ${r.bonus || 'no bonus'} | ${[...r.trees].join(', ')}`);

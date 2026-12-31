// node tests/rules.js: technologies, resources and starbase modules from the save's rules.
const fs = require('fs'), path = require('path'), assert = require('assert');
const { parse } = require('../src/gc2save.js');
const s = parse(fs.readFileSync(path.join(__dirname, '../local-data/saves/turn1.sav')));
assert.deepStrictEqual([s.techs.length, s.techTrees.length, s.resourceTypes.length, s.resources.length], [467, 7, 5, 8]);
const known = new Set(s.techs.map(t => t.internalName));
for (const t of s.techTrees) assert(t.techs.every(n => known.has(n)), t.label + ' has an unknown technology');
const tree = new Set(s.techTrees[0].techs), sum = kind => s.starbaseModules.filter(m => m.kind === kind && tree.has(m.tech))
  .reduce((a, m) => a + m.value, 0);
assert.deepStrictEqual(['Mining', 'ProductionAssist', 'Trade', 'Culture', 'SpeedAssist'].map(sum), [25, 21, 100, 335, 2]);
for (const m of s.starbaseModules) if (m.needs >= 0) assert(s.starbaseModules[m.needs], m.name + ' needs an unknown module');
console.log('rules match');

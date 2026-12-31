// node tests/formulas.js: checks docs/FORMULAS.md against the turn 1 saves in local-data/saves.
const fs = require('fs'), path = require('path'), assert = require('assert');
const { parse } = require('../src/gc2save.js');
const load = n => parse(fs.readFileSync(path.join(__dirname, '../local-data/saves', n)));

for (const name of ['turn1.sav', 'turn1-tax50.sav', 'turn1-sliders.sav']) {
  const s = load(name), you = s.civs[0], earth = s.colonies[0];
  assert.strictEqual(Math.floor(s.improvements.find(r => r.S_InternalName === 'CapitalCity').Industry * you.capacity / 100), earth.production, name + ' production');
  assert.strictEqual(Math.floor(earth.production * you.research / 100), earth.researchSpending, name + ' research');
  assert.strictEqual(earth.spending, earth.researchSpending, name + ' spending');
}
const s = load('turn1-tax50.sav');
for (const c of s.colonies.slice(1)) {
  const civ = s.civs[c.owner];
  const revenue = Math.sqrt(c.population) * civ.taxRate * (100 + civ.abilities[0]) / 10000 * 0.6;
  assert.strictEqual(Math.floor(revenue), c.taxRevenue, civ.name + ' tax');
}
const sliders = load('turn1-sliders.sav').civs[0];
assert.deepStrictEqual([sliders.social, sliders.military, sliders.research, sliders.capacity, sliders.taxRate], [30, 50, 20, 80, 50]);
const capital = s.improvements.find(r => r.S_InternalName === 'CapitalCity');
assert.deepStrictEqual([s.improvements.length, capital.Industry, capital.PrestigeBonus], [185, 24, 50]);
const earthPlanet = s.planets.find(p => p.name === 'Earth');
assert.deepStrictEqual(earthPlanet.improvements, { BasicStarport: 1, CapitalCity: 1, 'Innovation Complex': 0 });
console.log('all formula checks pass');

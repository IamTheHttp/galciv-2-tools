// node tests/parse.js [save ...]: prints each save; checks local-data/saves/turn1.sav against the game's screens.
const fs = require('fs'), path = require('path'), assert = require('assert');
const { parse, ABILITY_NAMES } = require('../src/gc2save.js');
const turn1 = path.join(__dirname, '../local-data/saves/turn1.sav');
const files = process.argv.length > 2 ? process.argv.slice(2) : [turn1];
for (const file of files) {
  const s = parse(fs.readFileSync(file));
  console.log(`${path.basename(file)}: year ${s.year}, ${s.planets.length} planets, ${s.stars.length} stars, ${s.ships.length} ships`);
  console.table(s.civs.map(({ abilities, traits, homePlanet, homeStar, shortName, leader, sliders, ...c }) => ({ ...c, sliders: sliders.join('/') })));
  console.table(s.colonies.map(c => ({ ...c, planet: s.planets.find(p => p.id === c.planet).name, owner: s.civs[c.owner].shortName })));
  console.log('Your abilities:', s.civs[0].abilities.map((v, k) => v && `${ABILITY_NAMES[k] || 'slot ' + k} ${v}`).filter(Boolean).join(', '));
  for (const c of s.colonies) {
    const p = s.planets.find(x => x.id === c.planet);
    assert.strictEqual(p.owner, c.owner);
    assert.strictEqual(p.name, s.civs[c.owner].homePlanet.trim());
  }
  if (path.resolve(file) === turn1) {
    const you = s.civs[0], earth = s.colonies[0];
    assert.deepStrictEqual([s.year, you.treasury, ...you.sliders, you.research, you.taxRate, you.capacity], [2227, 3000, 33, 33, 34, 33, 67]);
    assert.deepStrictEqual([earth.population, earth.taxRevenue, earth.spending], [8000, 31, 5]);
    console.log('turn1.sav matches the values read in the game');
  }
}

// node tests/parse.js [save ...]: prints each save; checks local-data/saves/turn1.sav against the game's screens.
const fs = require('fs'), path = require('path'), assert = require('assert');
const { parse, ABILITY_NAMES } = require('../src/gc2save.js');
const turn1 = path.join(__dirname, '../local-data/saves/turn1.sav');
const files = process.argv.length > 2 ? process.argv.slice(2) : [turn1];
for (const file of files) {
  const s = parse(fs.readFileSync(file));
  console.log(`${path.basename(file)}: ${s.version}, year ${s.year}, ${s.difficulty.level} (${s.difficulty.value}), ${s.planets.length} planets, ${s.stars.length} stars, ${s.ships.length} ships`);
  console.table(s.civs.map(({ abilities, traits, homePlanet, homeStar, shortName, leader, ...c }) => c));
  console.table(s.colonies.map(c => ({ ...c, planet: s.planets.find(p => p.id === c.planet).name, owner: s.civs[c.owner].shortName })));
  console.log('Your abilities:', s.civs[0].abilities.map((v, k) => v && `${ABILITY_NAMES[k] || 'slot ' + k} ${v}`).filter(Boolean).join(', '));
  for (const p of s.planets.filter(x => x.owner >= 0)) console.log(`${p.name}:`, p.tiles.map(t => t.name + (t.finished ? '' : ` ${t.done}/${t.cost}`) + (t.multiplier > 1 ? ` x${t.multiplier}` : '')).join(', '));
  console.table(s.influenceMap);
  for (const [name, list] of Object.entries(s.raw.sections)) {
    let size = 0, read = 0;
    for (const r of list) { size += r.size; for (let o = r.start; o < r.start + r.size; o++) read += s.raw.seen[o]; }
    console.log(`${name}: the parser reads ${read} of ${size} bytes (${(100 * read / size).toFixed(1)}%)`);
  }
  for (const c of s.colonies) {
    const p = s.planets.find(x => x.id === c.planet);
    assert.strictEqual(p.owner, c.owner);
    if (p.improvements.CapitalCity) assert(s.civs.some(x => x.homePlanet.trim() === p.name) || s.colonies.filter(x => x.owner === c.owner).length > 1, p.name);
  }
  if (path.resolve(file) === turn1) {
    const you = s.civs[0], earth = s.colonies[0];
    assert.deepStrictEqual(s.difficulty, { value: 40, level: 'Beginner' });
    assert.deepStrictEqual([s.year, you.treasury, you.social, you.military, you.research, you.taxRate, you.capacity], [2227, 3000, 33, 33, 34, 33, 67]);
    assert.deepStrictEqual([earth.population, earth.taxRevenue, earth.spending], [8000, 31, 5]);
    console.log('turn1.sav matches the values read in the game');
  }
}

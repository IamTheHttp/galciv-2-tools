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

// War, fog of war and territory: cap.sav is a game at war with the Yor, with one Yor fighter in sight of a colony.
const { enemyShips, territory, influencePoints } = require('../src/formulas.js');
const load = n => parse(fs.readFileSync(path.join(__dirname, '../local-data/saves', n)));
const war = load('cap.sav');
assert.deepStrictEqual(war.civs[0].relations.flatMap((v, k) => v === 1 ? [k] : []), [5, 26]);
const clean = enemyShips(war).map(g => [g.civ, g.place, Math.round(g.distance), g.inside, g.ships]);
assert.deepStrictEqual(clean, [['Yor Collective', 'XTR-17', 3, false, ['Yor Heavy Fighter M1 v2 195']]]);
const ship = war.ships.find(x => x.name === 'Yor Heavy Fighter M1 v2 195'), earth = war.planets.find(p => p.name === 'Earth');
const moved = at => enemyShips({ ...war, ships: war.ships.map(x => x === ship ? { ...x, ...at } : x) });
assert.deepStrictEqual(moved({ x: earth.x + 200, y: earth.y }).map(g => g.inside), [true]);
assert.deepStrictEqual(moved({ docked: true }), []);
assert.deepStrictEqual(enemyShips({ ...war, visible: new Set() }), []);
assert.strictEqual(territory(war)(Math.floor(earth.x / 100), Math.floor(earth.y / 100)), 0);
assert.deepStrictEqual(enemyShips(load('influence.sav')), []);
// The solved points of a planet fit its radius: radius = points^0.75.
for (const c of war.civs.slice(0, 6)) {
  const sources = war.influenceMap.filter(x => x.owner === c.number), points = influencePoints(sources);
  sources.forEach((x, k) => {
    if (war.planets.some(p => p.owner === c.number && Math.floor(p.x / 100) === x.tileX && Math.floor(p.y / 100) === x.tileY)) assert(Math.abs(points[k] ** 0.75 - x.radius) < 0.05, c.name);
  });
}
console.log('enemy ships match');

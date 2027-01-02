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

// republic.sav has Ascension starbases, and the exact points of the influence modules: the sum of their values x (1 + influence ability %).
const late = load('republic.sav');
assert(late.starbases.filter(b => b.type === 5).every(b => b.name.startsWith('Ascension Starbase')));
const lateSources = late.influenceMap.filter(x => x.owner === 0), latePoints = influencePoints(lateSources);
for (const b of late.starbases.filter(x => x.owner === 0 && x.type === 2)) {
  const at = late.ships.find(x => x.name === b.name), k = lateSources.findIndex(x => x.tileX === Math.floor(at.x / 100) && x.tileY === Math.floor(at.y / 100));
  const sum = b.modules.reduce((a, m) => a + late.starbaseModules[m].value, 0);
  assert(Math.abs(latePoints[k] - sum * (1 + late.civs[0].abilities[9] / 100)) < 0.1, b.name);
}
// A planet's base influence: the colonies that the map knew last turn have the page's points, within 1.5.
const athena = require('../src/formulas.js').colonies(late, 0);
for (const r of athena) {
  const p = late.planets.find(x => x.name === r.name), k = lateSources.findIndex(x => x.tileX === Math.floor(p.x / 100) && x.tileY === Math.floor(p.y / 100));
  assert(Math.abs(latePoints[k] - r.totalInfluence) < 1.5, r.name);
}

// The count of researched technologies, and the next leap of the technology cost.
const { techLeap, techPrice } = require('../src/formulas.js');
assert.deepStrictEqual(late.civs.slice(0, 5).map(c => c.researched), [23, 21, 15, 20, 15]);
assert.deepStrictEqual(load('turn1.sav').civs.slice(0, 5).map(c => c.researched), [0, 0, 0, 0, 0]);
assert.deepStrictEqual(techLeap(late), { researched: 23, at: 26, left: 3, weapon: 125, other: 22 });
const at = n => techLeap({ ...late, civs: [{ ...late.civs[0], researched: n }] });
assert.deepStrictEqual([at(0), at(15), at(16), at(25), at(26), at(50)].map(x => [x.at, x.left]), [[16, 16], [16, 1], [26, 10], [26, 1], [51, 25], [51, 1]]);
assert.strictEqual(at(51), null);
assert.strictEqual(techPrice(0, 86).other, 0.5);
console.log('tech cost leaps match');

// Diplomacy: wars, who talks to you, and the technologies of the trade window.
const { diplomacy, talk, techEffects } = require('../src/formulas.js'), { ABILITY_NAMES } = require('../src/gc2save.js');
for (const f of fs.readdirSync(path.join(__dirname, '../local-data/saves')).filter(x => x.endsWith('.sav'))) {
  const x = load(f);
  assert.deepStrictEqual(x.options, { noBrokering: false, noTechTrading: false, superAbilities: true }, f);
  for (const c of x.civs) assert(c.number === 26 || c.dead === !x.colonies.some(k => k.owner === c.id), `${f}: ${c.name} is destroyed and has colonies, or the reverse`);
}
assert.deepStrictEqual([load('turn1.sav').turn, load('turn2.sav').turn, war.turn, late.turn], [0, 1, 118, 154]);
// cap.sav: at war with the Yor, and no Universal Translator, so nobody talks.
const cold = diplomacy(war, ABILITY_NAMES);
assert.deepStrictEqual([cold.civs.filter(c => c.war).map(c => c.name), cold.translator, cold.get, cold.civs.some(c => c.talk.can)], [['Yor Collective'], false, [], false]);
const peace = diplomacy(late, ABILITY_NAMES), row = name => peace.get.find(t => t.names.includes(name));
assert.deepStrictEqual([peace.dead, peace.unmet, peace.civs.filter(c => c.war).length, peace.civs.every(c => c.talk.can)], [['Drengin Empire'], 0, 0, true]);
assert.deepStrictEqual([row('Hyper Mainframes').bonuses, row('Hyper Mainframes').civs], [['Research +5'], ['Yor Collective']]);
assert.deepStrictEqual(['Basic Railguns', 'Advanced Railguns'].map(n => row(n).parts), [['Railgun: 1 attack, size 12'], ['Railgun MK III: 1 attack, size 8']]);
assert(peace.get.every(t => !late.civs[0].known.includes(t.number)) && !row('Technology Victory'));
assert.strictEqual(diplomacy(load('newgame.sav'), ABILITY_NAMES).unmet, 3);
assert.deepStrictEqual(techEffects(late, late.civs[0], late.techs.findIndex(t => t.internalName === 'UniversalTranslator'), ABILITY_NAMES).bonuses, ['Diplomacy +5']);
// The wait after a deal: 8 turns, 16 at war, half for Super Diplomat, none for an ally.
const since = (turns, relation, superAbility) => {
  const you = { ...late.civs[0], superAbility, lastTalk: late.civs[0].lastTalk.map(() => late.turn - turns), relations: late.civs[0].relations.map(() => relation) };
  return talk({ ...late, civs: [you, ...late.civs.slice(1)] }, late.civs[1]).left;
};
assert.deepStrictEqual([since(0, 5, 0), since(3, 5, 0), since(4, 5, 0), since(0, 1, 0), since(0, 5, 1), since(0, 1, 1), since(16, 1, 1), since(0, 9, 1)], [4, 1, 0, 8, 8, 16, 0, 0]);

// What each civilization asks. Close (the Altarians) lifts the extra price for weapons; without Super Diplomat, only an ally never refuses them.
const { asking } = require('../src/formulas.js');
const asks = (tech, civ) => { const a = row(tech).asks[civ]; return [Math.round(a.times * 10) / 10, a.weapon]; };
assert.deepStrictEqual([asks('Basic Logistics', 'Thalan Empire'), asks('Xeno Industrial Theory', 'Torian Confederation'), asks('Xeno Industrial Theory', 'Drath Legion'), asks('Counter Espionage', 'Krynn Consulate')],
  [[7.5, null], [5.4, null], [3.1, null], [2.8, null]]);
assert.deepStrictEqual([asks('Basic Railguns', 'Altarian Resistance'), asks('Basic Railguns', 'Drath Legion')], [[1, null], [1, 'more']]);
const gun = late.techTrees[1].copies.find(t => t.mainGroup === 'Weapons'), plain = (relation, superAbility) => asking({ ...late, civs: [{ ...late.civs[0], superAbility, relations: late.civs[0].relations.map(() => relation) }] }, late.civs[1], gun).weapon;
assert.deepStrictEqual([plain(8, 1), plain(9, 1), plain(7, 0), plain(8, 0)], ['refuses', null, 'more', null]);

// Obsolete technologies, and your choices.
const { chosen, gameId } = require('../src/formulas.js');
const old = Object.fromEntries(peace.get.filter(t => t.obsolete).map(t => [t.name, t.obsolete]));
assert.deepStrictEqual(old, { 'Basic Railguns': 'you can get Railgun MK III', 'Enhanced Railguns': 'you can get Railgun MK III', 'Kinetic Streams I': 'you have Laser Mark II',
  'Mass Driver Theory': 'you can get Railgun MK III', 'Seeker I': 'you can get Seeker Missile II' });
assert(peace.get.filter(t => t.bonuses.length || t.modules.length).every(t => !t.obsolete));
const snoozed = row('Hyper Mainframes').number, never = row('Seeker II').number, pick = turn => chosen(peace.get, { [snoozed]: late.turn + 10, [never]: 'hide' }, turn);
const why = (turn, n) => (pick(turn).hidden.find(t => t.number === n) || {}).why;
assert.deepStrictEqual([why(154, snoozed), why(163, snoozed), why(164, snoozed), why(154, never), why(900, never)], ['Snoozed: back in 10 turns', 'Snoozed: back in 1 turn', undefined, 'Hidden by you', 'Hidden by you']);
assert.strictEqual(pick(154).shown.length + pick(154).hidden.length, peace.get.length);
assert.deepStrictEqual([gameId(late) === gameId(load('newgame.sav')), gameId(war) === gameId(load('turn1.sav')), gameId(late) === gameId(war)], [true, true, false]);
console.log('diplomacy matches');

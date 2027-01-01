// node tests/formulas.js: checks docs/FORMULAS.md against the turn 1 saves in local-data/saves.
const fs = require('fs'), path = require('path'), assert = require('assert');
const { parse } = require('../src/gc2save.js');
const { aiTax, aiIndustry, aiResearch, aiTreasury, playerTax, bonusParts, growth, colonies, tax, economyBonus, approvalOf, whole, starbases } = require('../src/formulas.js');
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
// Mars, a new colony: the capital's 25% is in Earth's tax and not in Mars's; both follow the square root of the population.
const mars = load('mars.sav'), [home, colony] = mars.colonies;
const name = c => mars.planets.find(p => p.id === c.planet).name, initial = mars.improvements.find(r => r.S_InternalName === 'InitialColony');
assert.deepStrictEqual([name(home), name(colony), mars.civs[0].capacity, mars.civs[0].research], ['Earth', 'Mars', 100, 50]);
const scale = Math.sqrt(colony.population / home.population) / (1 + capital.EconomicBonus / 100);
assert.strictEqual(Math.floor(home.taxRevenue * scale), colony.taxRevenue);
assert.strictEqual(Math.floor((home.taxRevenue + 0.99) * scale), colony.taxRevenue);
assert.deepStrictEqual([colony.production, colony.researchSpending], [initial.Industry, initial.Research / 2]);
assert.strictEqual(colony.spending, colony.researchSpending + initial.Maintenance);
assert.deepStrictEqual(mars.influenceMap.filter(e => e.owner === 0).map(e => [e.tileX, e.tileY]), [[35, 22], [32, 24]]);
// Buy price of an Entertainment Network, 442 bc in the game.
const network = s.improvements.find(r => r.S_InternalName === 'EntertainmentNetwork');
const price = (cost, interest) => Math.floor(Math.floor(cost ** 1.1) * 6 * (100 - interest) / 100);
assert.strictEqual(price(network.Cost, s.civs[0].abilities[17]), 442);
// Growth from mars.sav to turn2.sav, one turn.
const turn2 = load('turn2.sav');
let grown = 0;
for (const c of mars.colonies) {
  const after = turn2.colonies.find(x => x.planet === c.planet);
  const gain = after.population - c.population, home = mars.planets.find(p => p.id === c.planet);
  const luck = [0, 1, 2].map(k => growth(c.population, c.approval, { quality: home.quality, bonus: mars.civs[c.owner].abilities[5], max: 1e6 }, k));
  assert(luck.includes(gain), `${name(c)} growth ${gain}, not ${luck}`);
  grown++;
}
assert.strictEqual(grown, 7);
const spent = turn2.colonies.filter(c => c.owner === 0).reduce((a, c) => a + c.spending, 0);
assert.strictEqual(turn2.civs[0].treasury - mars.civs[0].treasury, turn2.civs[0].incomeTotal - spent);
const changed = turn2.civs.flatMap((c, k) => c.abilities.map((v, slot) => [c.shortName, slot, v - mars.civs[k].abilities[slot]])).filter(x => x[2]);
assert.deepStrictEqual(changed, [['Terran', 27, 1], ['Drengin', 11, 1], ['Altarian', 9, 1]]);
// Mars at 79% approval, read in the game.
[[100, 106], [106, 112], [112, 117], [117, 120]].forEach(([a, b]) => assert([0, 1, 2].some(k => growth(a, 79, { quality: 4, bonus: 0, max: 8000 }, k) === b - a)));
// The colony list. Maximum populations of 12 B and 8 B are confirmed in the game.
const pick = r => [r.name, r.population, r.max, r.industry, r.research, r.approval, r.growth, r.growthFast];
assert.deepStrictEqual(colonies(turn2, 0).map(pick), [['Earth', 8075, 12000, 24, 24, 74, 75, 75], ['Mars', 106, 8000, 12, 12, 79, 3, 6]]);
// Earth has a finished factory on a ×4 tile; its lab, and the Entertainment Network on Mars, are not finished.
const quick = load('quick.sav');
assert.deepStrictEqual(colonies(quick, 0).map(r => [r.name, r.industry, r.research, r.max]), [['Earth', 40, 24, 12000], ['Mars', 16, 12, 8000]]);
assert.deepStrictEqual(colonies(quick, 0).map(r => [r.civEconomy, r.economy]), [[10, 37.5], [10, 10]]);
// Tax of every planet of the player on every save. Adding the two bonuses instead gives a wrong value on some of them.
let taxed = 0, added = 0;
for (const f of ['turn1', 'turn1-tax50', 'turn1-sliders', 'mars', 'turn2', 'quick', 'auto-8943', 'auto-9372', 'auto-new', 'econ', 'econ2', 'new3-1', 'cap']) {
  const x = load(f + '.sav');
  for (const r of colonies(x, 0)) {
    const c = x.colonies.find(k => x.planets.find(p => p.id === k.planet).name === r.name), of = bonus => Math.floor(tax(r.population, x.civs[0].taxRate, bonus, x.difficulty.value));
    const buildings = r.built.reduce((a, b) => a + b.economy, 0);
    assert.strictEqual(of(economyBonus(buildings, r.civEconomy)), c.taxRevenue, `${f} ${r.name} tax`);
    added += of(buildings + r.civEconomy) === c.taxRevenue;
    assert.strictEqual(whole(r.exactApproval), c.approval, `${f} ${r.name} approval`);
    if (x.civs[0].capacity === 100) assert.strictEqual(r.industry, c.production, `${f} ${r.name} industry`);
    assert.deepStrictEqual([r.usedIndustry, r.usedResearch], [c.production, c.researchSpending], `${f} ${r.name} used points`);
    taxed++;
  }
}
assert.deepStrictEqual([taxed, added], [31, 21]);
assert.deepStrictEqual(quick.planets.find(p => p.name === 'Mars').tiles.map(t => [t.name, t.done, t.cost, t.finished]),
  [['EntertainmentNetwork', 18, 55, false], ['InitialColony', 0, 0, true]]);
assert.deepStrictEqual(colonies(quick, 0).map(r => [r.stop, r.turns < 100]), [[26620, true], [2500, true]]);
// Earth at 39% tax: 8300 million people, the capital's 35% morale.
const tryRate = colonies(quick, 0, undefined, 39);
assert.deepStrictEqual(tryRate.map(r => [r.approval, r.income]), [[66, 37], [72, 3]]);
assert.deepStrictEqual(colonies(quick, 0, undefined, 33), colonies(quick, 0));
for (const r of colonies(quick, 0)) for (const [wanted, rate] of [[50, r.taxFor50], [76, r.taxFor76], [100, r.taxFor100]]) {
  const at = t => colonies(quick, 0, 0, t).find(x => x.name === r.name).approval;
  assert(at(rate) >= wanted && at(rate + 1) < wanted, `${r.name} tax for ${wanted}%`);
}
for (const r of colonies(quick, 0)) assert(Math.abs(r.baseMorale + r.addedMorale - r.taxPenalty - r.exactApproval) < 1e-9);
assert.deepStrictEqual(colonies(quick, 0).map(r => r.addedMorale.toFixed(1)), ['28.2', '15.0']);
// Mining bases: Mars gets 3 × 4 of 5. An AI civ makes a part of its buildings' industry, and all of the mining: 10/10 planets.
const latest = load('auto-9372.sav');
assert.deepStrictEqual(colonies(latest, 0).map(r => [r.name, r.industry, r.mining.map(b => b.industry)]), [['Earth', 40, []], ['Mars', 24, [4, 4, 4]], ['Novaria I', 12, []]]);
for (let k = 1; k < 6; k++) for (const r of colonies(latest, k)) {
  const sent = r.mining.reduce((a, b) => a + b.industry, 0), c = latest.colonies.find(x => latest.planets.find(p => p.id === x.planet).name === r.name);
  assert.strictEqual(Math.trunc((r.industry - sent) * aiIndustry(latest.difficulty.value) + sent), c.production, r.name + ' industry');
}
assert.deepStrictEqual(bonusParts(latest, 0, 4), { technology: 0, resource: 'Happy Gas', count: 1, resources: 5, rest: 0 });
assert.deepStrictEqual(bonusParts(latest, 0, 0), { technology: 0, resource: 'Black Platinum', count: 0, resources: 0, rest: 10 });
// Influence: the map stores radius = points^0.75, and it was updated after the last change of population on these saves.
for (const f of ['quick', 'auto-8943', 'auto-9372']) {
  const x = load(f + '.sav');
  for (const r of colonies(x, 0)) {
    const p = x.planets.find(k => k.id === r.id), e = x.influenceMap.find(k => k.owner === 0 && k.tileX === Math.floor(p.x / 100) && k.tileY === Math.floor(p.y / 100));
    assert(Math.abs((r.influence + r.civInfluence) ** 0.75 - e.radius) < 0.001, `${f} ${r.name} influence`);
  }
}
// Tile bonuses: morale × 2 on Toria, influence × 2 on Torus IV and on Earth's Political Capital.
{
  const x = load('cap.sav'), toria = colonies(x, 4).find(r => r.name === 'Toria'), torus = colonies(x, 4).find(r => r.name === 'Torus IV'), p = x.planets.find(k => k.name === 'Torus IV');
  assert.strictEqual(whole(toria.exactApproval), x.colonies.find(c => c.planet === toria.id).approval);
  const e = x.influenceMap.find(k => k.owner === 4 && k.tileX === Math.floor(p.x / 100) && k.tileY === Math.floor(p.y / 100));
  assert(Math.abs((torus.influence + torus.civInfluence) ** 0.75 - e.radius) < 0.001);
  const earth = colonies(load('influence.sav'), 0).find(r => r.name === 'Earth');
  assert.deepStrictEqual([earth.influenceBonus, earth.influence.toFixed(1), Math.floor(earth.totalInfluence)], [260, '111.7', 120]);
}
// Government: × 1.1 tax under a Republic, and a growth rate × 2^(1/4).
{
  const x = load('influence.sav'), imperial = colonies(x, 0);
  assert.strictEqual(x.civs[0].government, 'Imperial');
  x.civs[0].governmentLevel = 1;
  colonies(x, 0).forEach((r, k) => assert(Math.abs(r.exactIncome / imperial[k].exactIncome - 1.1) < 1e-9 && r.growthRate >= imperial[k].growthRate));
}
// Known technologies and starbase modules.
const newest = load('auto-new.sav'), names = list => list.map(m => m.name);
assert.deepStrictEqual(newest.starbases, [{ name: 'Mining Starbase 42', owner: 0, type: 3, modules: [71] }, { name: 'Mining Starbase 51', owner: 5, type: 3, modules: [] }]);
assert(newest.civs[0].known.map(k => newest.techs[k].name).includes('Space Weapons'));
assert.deepStrictEqual(starbases(newest, 0).map(b => [b.name, names(b.add)]), [['Mining Starbase 42', ['Battle Stations']], ['New mining starbase', ['Battle Stations', 'Mining Barracks']],
  ['New economy starbase', ['Battle Stations', 'Starbase Factory']], ['New influence starbase', ['Battle Stations']], ['New military starbase', ['Battle Stations']]]);
assert.deepStrictEqual(starbases(load('turn1.sav'), 0).map(b => names(b.add)), [['Mining Barracks'], ['Starbase Factory'], [], []]);
const flat = { quality: 10, bonus: 0, max: 12000 };
assert.deepStrictEqual([growth(11990, 80, flat, 0), growth(12000, 80, flat, 0), growth(8000, 40, flat, 2), growth(8000, 19, flat, 0), growth(8075, 100, flat, 0)], [10, 0, 0, -800, 150]);
assert.deepStrictEqual(quick.planets.filter(p => ['Earth', 'Mars', 'Altaria'].includes(p.name)).map(p => p.quality).sort((a, b) => a - b), [4, 10, 12]);
{
  // A Manufacturing Capital (+100%) in place of Earth's Innovation Complex doubles the buildings' industry.
  const bonus = parse(fs.readFileSync(path.join(__dirname, '../local-data/saves/new3-1.sav'))), home = bonus.planets.find(p => p.name === 'Earth');
  const numbers = () => { const r = colonies(bonus, 0)[0]; return [r.industry, r.industryBonus, r.research, r.researchBonus]; }, before = numbers();
  const place = home.tiles.find(t => t.name === 'Innovation Complex' && t.finished);
  place.rule = bonus.improvements.findIndex(r => r.S_InternalName === 'ManufacturingCapital');
  assert.deepStrictEqual(numbers(), [2 * before[0], 100, before[2], 0]);
  place.rule = bonus.improvements.findIndex(r => r.S_InternalName === 'TechnologyCapital');
  assert.deepStrictEqual(numbers(), [before[0], 0, 2 * before[2] + 1, 100]);
  // Upgraded factories, a Manufacturing Capital and terraformed planets.
  assert.deepStrictEqual(colonies(load('cap.sav'), 0).map(r => [r.name, r.quality, r.industryBonus, r.industry]), [['Earth', 12, 100, 120], ['Mars', 8, 0, 24], ['XTR-17', 5, 0, 12], ['Novaria I', 8, 0, 15]]);
  // A Thalan capital has cost 1 in the save and 0 in the rules.
  const thalan = load('newgame.sav');
  assert(thalan.planets.find(p => p.name === 'Thala').tiles.some(t => t.name === 'CapitalCity' && t.cost === 1));
  for (const r of colonies(thalan, 0)) assert.deepStrictEqual([r.usedIndustry, r.usedResearch], [r.gameIndustry, r.gameResearch], r.name);
  // The planet's spending is upkeep + research + social + military, and military is 0 without a ship in production.
  for (const f of require('fs').readdirSync(__dirname + '/../local-data/saves')) if (f.endsWith('.sav')) for (const r of colonies(load(f), 0)) assert(r.spendingFits, `${f} ${r.name} spending`);
  assert.deepStrictEqual(colonies(thalan, 0).map(r => [r.name, r.social, r.military, r.madeResearch]), [['Earth', 14, 12, 13], ['Mars', 8, 0, 6]]);
  // XTR-17 has a quality bonus of 24%: base 4 shows 4, base 5 shows 6. Each finished terraforming building adds 1.
  const file = fs.readFileSync(path.join(__dirname, '../local-data/saves/new3-1.sav')), planetOf = b => parse(b).planets.find(p => p.name === 'XTR-17');
  const head = Buffer.concat([Buffer.from([6, 0, 0, 0]), Buffer.from('XTR-17'), Buffer.from([26, 0, 0, 0])]);
  let o = file.indexOf(head) + 10 + 236;
  o += 4 + file.readUInt32LE(o);
  o += 4 + file.readUInt32LE(o);
  assert.deepStrictEqual([file.readInt32LE(o + 12), file.readInt32LE(o + 324), planetOf(file).quality], [4, 24, 4]);
  const changed = Buffer.from(file);
  changed.writeInt32LE(5, o + 12);
  assert.strictEqual(planetOf(changed).quality, 6);
  const name = Buffer.alloc(16);
  name.write('Colonies');
  let r = changed.indexOf(name) + 24;
  while (changed.readInt32LE(r + 4 + 28) !== 26) r += 4 + changed.readUInt32LE(r);
  changed.writeInt32LE(2, r + 4 + changed.readUInt32LE(r) - 24);
  assert.strictEqual(planetOf(changed).quality, 8);
}
// The tax of every AI planet fits the level's factor for the save's turn.
let aiTaxed = 0;
for (const [f, turn] of [['turn1-tax50', 1], ['mars', 1], ['auto-8943', 11], ['auto-9372', 11], ['newgame', 11], ['auto-new', 33], ['econ', 33], ['influence', 33], ['econ2', 63], ['new3-1', 63], ['cap', 103], ['republic', 103]]) {
  const x = load(f + '.sav');
  x.civs.forEach((civ, k) => {
    if (!k || !x.colonies.some(c => c.owner === k)) return;
    for (const r of colonies(x, k)) {
      const c = x.colonies.find(y => x.planets.find(p => p.id === y.planet).name === r.name), got = Math.floor(tax(c.population, civ.taxRate, r.economy, 50) * aiTax(x.difficulty.value, turn));
      assert.strictEqual(got, c.taxRevenue, `${f} ${civ.name} ${r.name} tax`);
      aiTaxed++;
    }
  });
}
console.log(`AI tax matches on ${aiTaxed} planets`);
const percents = (f, ...more) => [15, 40, 50, 80, 150].map(l => Math.round(100 * f(l, ...more)));
assert.deepStrictEqual([percents(playerTax), percents(aiTax, 1), percents(aiIndustry), percents(aiResearch)],
  [[130, 110, 100, 100, 100], [33, 70, 89, 110, 320], [11, 59, 76, 126, 249], [11, 59, 76, 126, 660]]);
assert.deepStrictEqual([40, 80, 85, 150].map(aiTreasury), [3000, 3000, 5125, 6750]);
console.log('all formula checks pass');

// Game formulas. Evidence and open points: docs/FORMULAS.md.
(function (root) {
  'use strict';

  // Above this population, in millions, a planet of this quality doesn't grow.
  const growthStop = quality => 20 * (quality + 1) ** 3;

  // Population growth in one turn, in millions. luck: 0, 1 or 2, each equally likely.
  // place: { quality, bonus (growth, %), max }.
  function growth(population, approval, place, luck) {
    if (approval < 20) return -Math.floor(population / 10);
    if (approval <= 40) return 0;
    const more = 1 + place.bonus / 100;
    const rate = (Math.sqrt(place.quality + 1) * (approval - 29)) ** 0.25 * more;
    let gain = Math.floor(population * (100 + rate) / 100) - population;
    if (gain > 0 && population > growthStop(place.quality)) return 0;
    gain = Math.floor(Math.min(75, gain + luck) * more);
    if (approval === 100) gain *= 2;
    else if (approval > 75) gain = Math.floor(gain * 1.25);
    return Math.max(0, Math.min(gain, place.max - population));
  }

  // The approval that buildings raise, in %: 100 less the penalty for the population.
  const baseMorale = population => 100 - Math.min(90, (population / 1000) ** 1.4);
  const taxPenalty = rate => rate ** (rate < 40 ? 1.02 : rate < 50 ? 1.04 : rate < 60 ? 1.07 : rate < 70 ? 1.08 : rate < 81 ? 1.1 : 1.15);

  // Approval before the game drops the decimals. bonus: morale of buildings and civilization, %.
  const approvalOf = (population, bonus, taxRate, quality) =>
    baseMorale(population) * (1 + bonus / 100) - taxPenalty(taxRate) + (quality > 10 ? 10 : 0);
  const whole = approval => Math.max(1, Math.min(100, Math.floor(approval)));

  // Turns until the maximum, or until growth stops, with average luck; Infinity without growth. approvalAt: approval for a population.
  function turnsToMax(population, approvalAt, place) {
    const goal = Math.min(place.max, growthStop(place.quality));
    let turns = 0;
    while (population < goal) {
      const gain = growth(population, approvalAt(population), place, 1);
      if (gain <= 0 || turns > 5000) return Infinity;
      population += gain;
      turns++;
    }
    return turns;
  }

  // Economic bonus in %: the buildings' sum times the civilization's Economics, which counts as at least 1.
  const economyBonus = (buildings, civ) => (100 + Math.max(0, buildings)) * (100 + Math.max(1, civ)) / 100 - 100;

  // Tax of one of the player's planets in bc, before the game drops the decimals. difficulty: the save's value.
  function tax(population, taxRate, bonus, difficulty) {
    const easy = difficulty < 30 ? 1.3 : difficulty < 40 ? 1.2 : difficulty < 50 ? 1.1 : 1;
    return Math.floor(taxRate ** 0.9) * Math.sqrt(population) / 100 * (1 + bonus / 100) * easy;
  }

  // The tile bonus kinds that multiply each output.
  const TILE_BONUS = { Industry: [3, 8], Research: [1, 6] };

  // One row per colony of a civilization. approval: a lower limit to try; taxRate: a rate to try.
  function colonies(save, owner, approval = 0, taxRate = save.civs[owner].taxRate) {
    const civ = save.civs[owner], civEconomy = civ.abilities[0], civMorale = Math.max(0, civ.abilities[4]);
    return save.colonies.filter(c => c.owner === owner).map(c => {
      const planet = save.planets.find(p => p.id === c.planet);
      const built = planet.tiles.filter(t => t.finished).map(t => ({ tile: t, rule: save.improvements[t.rule] }));
      const factor = (b, key) => (TILE_BONUS[key] || []).includes(b.tile.bonusKind) ? b.tile.multiplier : 1;
      const value = (b, key) => (b.rule[key] || 0) * factor(b, key);
      const sum = key => built.reduce((a, b) => a + value(b, key), 0);
      const max = Math.floor(sum('Food') * (100 + sum('FoodProductionBonus')) * 10);
      const place = { quality: planet.quality, bonus: civ.abilities[5] + sum('PopulationGrowthBonus'), max };
      const economy = economyBonus(sum('EconomicBonus'), civEconomy), morale = civMorale + sum('MoraleBonus');
      const approvalNow = approvalOf(c.population, morale, civ.taxRate, planet.quality);
      // What the save counts and the formula doesn't stays the same while the population grows.
      const other = c.approval - whole(approvalNow), extra = c.taxRevenue - Math.floor(tax(c.population, civ.taxRate, economy, save.difficulty.value));
      const exactApproval = approvalOf(c.population, morale, taxRate, planet.quality), exactIncome = tax(c.population, taxRate, economy, save.difficulty.value);
      const approvalAt = p => Math.max(approval, whole(approvalOf(p, morale, taxRate, planet.quality) + other));
      // The highest tax rate that keeps an approval, -1 if none does.
      const taxFor = wanted => {
        let rate = 100;
        while (rate >= 0 && whole(approvalOf(c.population, morale, rate, planet.quality) + other) < wanted) rate--;
        return rate;
      };
      const expected = whole(exactApproval + other), now = Math.max(approval, expected), gain = luck => growth(c.population, now, place, luck);
      return { name: planet.name, quality: planet.quality, population: c.population, max, stop: growthStop(planet.quality), industry: sum('Industry'), research: sum('Research'),
        baseIncome: tax(c.population, taxRate, 0, save.difficulty.value), economy, civEconomy, income: Math.floor(exactIncome) + extra, exactIncome,
        baseMorale: baseMorale(c.population), civMorale, addedMorale: exactApproval + taxPenalty(taxRate) - baseMorale(c.population), taxRate, taxPenalty: taxPenalty(taxRate), approval: expected, exactApproval, taxFor76: taxFor(76), taxFor100: taxFor(100),
        growth: gain(0), growthFast: gain(2), turns: turnsToMax(c.population, approvalAt, place),
        built: built.map(b => ({ name: b.rule.S_Name, industry: value(b, 'Industry'), research: value(b, 'Research'),
          industryFactor: factor(b, 'Industry'), researchFactor: factor(b, 'Research'), economy: b.rule.EconomicBonus || 0,
          morale: b.rule.MoraleBonus || 0, food: b.rule.Food || 0, foodBonus: b.rule.FoodProductionBonus || 0 })) };
    });
  }

  const api = { growth, growthStop, turnsToMax, economyBonus, tax, baseMorale, approvalOf, whole, colonies };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GC2Formulas = api;
})(typeof self !== 'undefined' ? self : this);

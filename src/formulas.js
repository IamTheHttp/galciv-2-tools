// Game formulas. Evidence and open points: docs/FORMULAS.md.
(function (root) {
  'use strict';

  const approvalEffect = approval => approval >= 100 ? 2 : approval > 75 ? 1.25 : approval > 40 ? 1 : 0;

  // The rate of a small colony changes from turn to turn inside this range.
  const SLOW = 0.03, FAST = 0.05;

  // Population growth in one turn, in millions. Stops at the maximum.
  function growth(population, approval, bonus, max, rate = SLOW) {
    const base = Math.min(75, Math.max(1, population * rate));
    const gain = Math.floor(Math.floor(base * (100 + bonus) / 100) * approvalEffect(approval));
    return max === undefined ? gain : Math.max(0, Math.min(gain, max - population));
  }

  // Turns until the maximum at a constant approval; Infinity without growth.
  function turnsToMax(population, approval, bonus, max, rate) {
    let turns = 0;
    while (population < max) {
      const gain = growth(population, approval, bonus, max, rate);
      if (!gain) return Infinity;
      population += gain;
      turns++;
    }
    return turns;
  }

  // Economic bonus in %: the buildings' sum times the civilization's Economics, which counts as at least 1.
  const economyBonus = (buildings, civ) => (100 + Math.max(0, buildings)) * (100 + Math.max(1, civ)) / 100 - 100;

  // Tax of one of the player's planets, in bc. difficulty: the save's value.
  function tax(population, taxRate, bonus, difficulty) {
    const easy = difficulty < 30 ? 1.3 : difficulty < 40 ? 1.2 : difficulty < 50 ? 1.1 : 1;
    return Math.floor(Math.floor(taxRate ** 0.9) * Math.sqrt(population) / 100 * (1 + bonus / 100) * easy);
  }

  // The tile bonus kinds that multiply each output.
  const TILE_BONUS = { Industry: [3, 8], Research: [1, 6] };

  // One row per colony of a civilization. approval: a value to try instead of the save's.
  function colonies(save, owner, approval) {
    const civEconomy = save.civs[owner].abilities[0], bonus = save.civs[owner].abilities[5];
    return save.colonies.filter(c => c.owner === owner).map(c => {
      const planet = save.planets.find(p => p.id === c.planet);
      const built = planet.tiles.filter(t => t.finished).map(t => ({ tile: t, rule: save.improvements[t.rule] }));
      const factor = (b, key) => (TILE_BONUS[key] || []).includes(b.tile.bonusKind) ? b.tile.multiplier : 1;
      const value = (b, key) => (b.rule[key] || 0) * factor(b, key);
      const sum = key => built.reduce((a, b) => a + value(b, key), 0);
      const max = Math.floor(sum('Food') * (100 + sum('FoodProductionBonus')) * 10);
      const tried = approval === undefined ? c.approval : Math.max(c.approval, approval);
      return { name: planet.name, population: c.population, max, industry: sum('Industry'), research: sum('Research'),
        economy: economyBonus(sum('EconomicBonus'), civEconomy), civEconomy,
        approval: c.approval, growth: growth(c.population, tried, bonus, max), growthFast: growth(c.population, tried, bonus, max, FAST),
        turns: turnsToMax(c.population, tried, bonus, max, FAST), turnsSlow: turnsToMax(c.population, tried, bonus, max, SLOW),
        built: built.map(b => ({ name: b.rule.S_Name, industry: value(b, 'Industry'), research: value(b, 'Research'),
          industryFactor: factor(b, 'Industry'), researchFactor: factor(b, 'Research'),
          economy: b.rule.EconomicBonus || 0, food: b.rule.Food || 0, foodBonus: b.rule.FoodProductionBonus || 0 })) };
    });
  }

  const api = { SLOW, FAST, growth, turnsToMax, economyBonus, tax, colonies };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GC2Formulas = api;
})(typeof self !== 'undefined' ? self : this);

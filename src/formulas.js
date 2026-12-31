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

  // One row per colony of a civilization. approval: a value to try instead of the save's.
  function colonies(save, owner, approval) {
    const rules = new Map(save.improvements.map(r => [r.S_InternalName, r]));
    const bonus = save.civs[owner].abilities[5];
    return save.colonies.filter(c => c.owner === owner).map(c => {
      const planet = save.planets.find(p => p.id === c.planet);
      const built = Object.entries(planet.improvements).filter(([name, count]) => count && rules.has(name))
        .map(([name, count]) => ({ count, rule: rules.get(name) }));
      const sum = key => built.reduce((a, b) => a + b.count * (b.rule[key] || 0), 0);
      const max = Math.floor(sum('Food') * (100 + sum('FoodProductionBonus')) * 10);
      const tried = approval === undefined ? c.approval : Math.max(c.approval, approval);
      return { name: planet.name, population: c.population, max, industry: sum('Industry'), research: sum('Research'),
        approval: c.approval, growth: growth(c.population, tried, bonus, max), growthFast: growth(c.population, tried, bonus, max, FAST),
        turns: turnsToMax(c.population, tried, bonus, max, FAST), turnsSlow: turnsToMax(c.population, tried, bonus, max, SLOW),
        built: built.map(b => ({ name: b.rule.S_Name, count: b.count, industry: b.rule.Industry || 0, research: b.rule.Research || 0,
          food: b.rule.Food || 0, foodBonus: b.rule.FoodProductionBonus || 0 })) };
    });
  }

  const api = { SLOW, FAST, growth, turnsToMax, colonies };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GC2Formulas = api;
})(typeof self !== 'undefined' ? self : this);

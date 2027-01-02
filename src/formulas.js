// Game formulas. Evidence and open points: docs/FORMULAS.md.
(function (root) {
  'use strict';

  // Above this population, in millions, a planet of this quality doesn't grow.
  const growthStop = quality => 20 * (quality + 1) ** 3;

  // Population growth in one turn, in millions. luck: 0, 1 or 2, each equally likely.
  // place: { quality, bonus (growth, %), max, government (0 Imperial to 3 Federation) }.
  function growth(population, approval, place, luck) {
    if (approval < 20) return -Math.floor(population / 10);
    if (approval <= 40) return 0;
    const more = 1 + place.bonus / 100;
    const rate = (Math.sqrt(place.quality + 1) * (approval - 29) * ((place.government || 0) + 1)) ** 0.25 * more;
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
  // Tax bonus of each government in %: Imperial, Republic, Democracy, Federation.
  const GOVERNMENT_TAX = [0, 10, 20, 40];
  const economyBonus = (buildings, civ, government = 0) => (100 + Math.max(0, buildings)) * (100 + Math.max(1, civ)) * (100 + GOVERNMENT_TAX[government]) / 10000 - 100;

  const playerTax = difficulty => difficulty < 30 ? 1.3 : difficulty < 40 ? 1.2 : difficulty < 50 ? 1.1 : 1;
  // Tax of one of the player's planets in bc, before the game drops the decimals. difficulty: the save's value.
  function tax(population, taxRate, bonus, difficulty) {
    return Math.floor(taxRate ** 0.9) * Math.sqrt(population) / 100 * (1 + bonus / 100) * playerTax(difficulty);
  }

  // What a difficulty level gives the AI civilizations, as factors of a player's planet at Normal or above.
  const aiTax = (level, turn) => {
    let economy = (level > 50 && level <= 65 ? 100 : level + 20) + (level >= 120 ? Math.floor(turn / 50) : 0);
    if (economy < 80) economy += 20;
    const power = turn <= 32 ? 1.02 : turn <= 62 ? 1.04 : turn <= 102 ? 1.05 : turn <= 202 ? 1.08 : turn <= 452 ? 1.12 : turn <= 752 ? 1.14 : 1.16;
    return economy ** power / 100 * (turn <= 10 ? economy / 100 : 1);
  };
  const aiIndustry = level => (level + 1) ** 1.1 / 100 * (level < 20 ? 0.5 : 1);
  const aiResearch = level => aiIndustry(level) * (level > 80 ? (level * 1.2 / 80) ** 1.2 : 1);
  const aiPoints = level => level > 95 ? 2 : 1;
  const aiTreasury = level => level > 80 ? (level + 120) * 25 : 3000;
  // Chances in %: that the AI finishes an eligible building at once, and that it considers a technology trade with another AI.
  const aiRush = level => 100 * Math.max(0, level - 21) / level;
  const aiTrade = level => 100 * Math.max(0, level - 25) / (level + 30);

  // The tile bonus kinds that multiply each output.
  const TILE_BONUS = { Industry: [3, 8, 10], Research: [1, 6, 9], Food: [2, 7], MoraleBonus: [4], PrestigeBonus: [5] };

  // Industry that a mining base sends to its planet: 10% less for each tile after the first, at least 1.
  const { fround } = Math, tile = v => Math.floor(v / 100);
  function mined(base, planet) {
    const distance = Math.max(Math.abs(tile(base.x) - tile(planet.x)), Math.abs(tile(base.y) - tile(planet.y)));
    const share = Math.max(fround(0.33), fround(1 - fround(Math.max(0, distance - 1) * fround(0.1))));
    return { distance, industry: Math.max(1, Math.trunc(fround(share * base.value))) };
  }

  // Output of a planet's buildings with its bonuses in %, as the game rounds it. Any building or planet bonus adds 1 research.
  const madeIndustry = (points, bonus) => fround(fround(fround(bonus / 100) + 1) * points);
  // Social or military points after their bonus in %.
  const madePoints = (points, bonus) => Math.trunc(fround(points + fround(points * bonus / 100)));
  const madeResearch = (points, own, civ) => Math.max(0, Math.trunc(fround(points + points * (own + civ) / 100)) + (own > 0 && points > 0 ? 1 : 0));

  // The parts of a civilization's bonus. rest: race, political party and Mining modules, which the save doesn't separate.
  const RESOURCE_BONUS = 5, RESOURCE_OF = { 0: 3, 4: 4, 9: 1 };
  function bonusParts(save, owner, slot) {
    const civ = save.civs[owner], type = save.resourceTypes.find(t => t.id === RESOURCE_OF[slot]);
    const count = save.resources.filter(r => r.owner === owner && type && r.type === type.id).length;
    const resources = count * RESOURCE_BONUS;
    return { technology: civ.earned[slot], resource: type && type.name, count, resources, rest: civ.abilities[slot] - civ.earned[slot] - resources };
  }

  // One row per colony of a civilization. approval: a lower limit to try; taxRate: a rate to try.
  // Influence (exe 0x527B40, 0x462B90): a planet has its own base, 25 on a capital. Each planet also gets the civilization's part, from the
  // total of all its planets, added up in planet order.
  const baseInfluence = (population, own) => own + (Math.floor(population / 1000) + 1) ** 0.7;
  function civInfluence(own, ability) {
    let total = 0;
    for (const points of own) {
      const v = Math.floor(points + total ** 0.3);
      total += v + Math.floor(v * ability / 100);
    }
    return (10 * total) ** 0.3;
  }

  function colonies(save, owner, approval = 0, taxRate = save.civs[owner].taxRate) {
    const civ = save.civs[owner], civEconomy = civ.abilities[0], civMorale = Math.max(0, civ.abilities[4]);
    const economyParts = bonusParts(save, owner, 0), moraleParts = bonusParts(save, owner, 4);
    const influenceParts = bonusParts(save, owner, 9), civInfluenceBonus = Math.max(0, civ.abilities[9]);
    const rows = save.colonies.filter(c => c.owner === owner).map(c => {
      const planet = save.planets.find(p => p.id === c.planet);
      const built = planet.tiles.filter(t => t.finished).map(t => ({ tile: t, rule: save.improvements[t.rule] }));
      const factor = (b, key) => (TILE_BONUS[key] || []).includes(b.tile.bonusKind) ? b.tile.multiplier : 1;
      const value = (b, key) => (b.rule[key] || 0) * factor(b, key);
      const sum = key => built.reduce((a, b) => a + value(b, key), 0);
      const max = Math.floor(sum('Food') * (100 + sum('FoodProductionBonus')) * 10);
      const place = { quality: planet.quality, bonus: civ.abilities[5] + sum('PopulationGrowthBonus'), max, government: civ.governmentLevel };
      const economy = economyBonus(sum('EconomicBonus'), civEconomy, civ.governmentLevel), morale = civMorale + sum('MoraleBonus');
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
      const mining = save.miningBases.filter(b => b.planet === planet.id && b.owner === owner && b.kind === 4).map(b => ({ name: b.name, value: b.value, ...mined(b, planet) }));
      const expected = whole(exactApproval + other), now = Math.max(approval, expected), gain = luck => growth(c.population, now, place, luck);
      const baseIndustry = sum('Industry'), industryBonus = Math.max(0, sum('ManufactureBonus')), sent = mining.reduce((a, b) => a + b.industry, 0);
      const baseResearch = sum('Research'), ownResearch = sum('ResearchBonus') + planet.researchBonus, civResearch = civ.abilities[8];
      // What the planet pays for, from its spending in the save. Without a building in progress the social points go to the ship;
      // without a ship in production the military points aren't used.
      const upkeep = built.reduce((a, b) => a + (b.rule.Maintenance || 0), 0), points = share => Math.trunc(c.production * share / 100);
      const building = planet.tiles.some(t => !t.finished), socialPoints = points(civ.social), militaryPoints = points(civ.military);
      const paidSocial = building ? socialPoints : 0, paidShip = c.spending - upkeep - c.researchSpending - paidSocial;
      const moved = !building && paidShip > 0 && paidShip === socialPoints + militaryPoints ? socialPoints : 0, paidMilitary = paidShip - moved;
      const socialBonus = civ.abilities[6] + planet.productionBonus, militaryBonus = civ.abilities[7] + planet.productionBonus;
      const influence = baseInfluence(c.population, planet.ownInfluence);
      return { id: planet.id, ownInfluence: planet.ownInfluence, baseInfluence: influence, influence: influence * (1 + (sum('PrestigeBonus') + civInfluenceBonus) / 100), influenceParts,
        name: planet.name, quality: planet.quality, baseQuality: planet.baseQuality, terraformed: planet.terraformed, population: c.population, max, stop: growthStop(planet.quality), 
        industry: Math.trunc(madeIndustry(baseIndustry, industryBonus) + sent), baseIndustry, industryBonus, mining,
        gameIndustry: c.production, usedIndustry: Math.trunc((madeIndustry(baseIndustry, industryBonus) + sent) * civ.capacity / 100),
        gameResearch: c.researchSpending, usedResearch: Math.floor(baseResearch * civ.capacity * civ.research / 10000),
        research: madeResearch(baseResearch, ownResearch, civResearch), baseResearch, researchBonus: ownResearch + civResearch, civResearch, planetResearch: planet.researchBonus,
        socialBonus, militaryBonus, rawIndustry: baseIndustry + sent, upkeep, building, socialPoints, militaryPoints, paidSocial, paidMilitary, moved,
        spendingFits: paidMilitary === 0 || paidMilitary === militaryPoints,
        social: madePoints(paidSocial, socialBonus), military: madePoints(paidMilitary, militaryBonus) + moved,
        madeResearch: madeResearch(c.researchSpending, ownResearch, civResearch), moraleBonus: morale, growthBonus: place.bonus, influenceBonus: sum('PrestigeBonus') + civInfluenceBonus,
        baseIncome: tax(c.population, taxRate, 0, save.difficulty.value), economy, civEconomy, economyParts, government: civ.government, governmentTax: GOVERNMENT_TAX[civ.governmentLevel], governmentGrowth: 100 * (civ.governmentLevel + 1) ** 0.25 - 100, income: Math.floor(exactIncome) + extra, exactIncome,
        baseMorale: baseMorale(c.population), civMorale, moraleParts, addedMorale: exactApproval + taxPenalty(taxRate) - baseMorale(c.population), taxRate, taxPenalty: taxPenalty(taxRate), approval: expected, exactApproval, taxFor50: taxFor(50), taxFor76: taxFor(76), taxFor100: taxFor(100),
        growth: gain(0), growthFast: gain(2), averageBase: growth(c.population, now, { ...place, bonus: 0, government: 0 }, 1), average: gain(1),
        baseGrowth: 100 * growth(c.population, now, { ...place, bonus: 0, government: 0 }, 1) / c.population, growthRate: 100 * gain(1) / c.population, civGrowth: civ.abilities[5], turns: turnsToMax(c.population, approvalAt, place),
        built: built.map(b => ({ name: b.rule.S_Name, industry: value(b, 'Industry'), research: value(b, 'Research'),
          industryFactor: factor(b, 'Industry'), researchFactor: factor(b, 'Research'), industryBonus: b.rule.ManufactureBonus || 0, researchBonus: b.rule.ResearchBonus || 0, economy: b.rule.EconomicBonus || 0,
          morale: value(b, 'MoraleBonus'), moraleFactor: factor(b, 'MoraleBonus'), influence: value(b, 'PrestigeBonus'), influenceFactor: factor(b, 'PrestigeBonus'), growth: b.rule.PopulationGrowthBonus || 0, food: value(b, 'Food'), foodFactor: factor(b, 'Food'), foodBonus: b.rule.FoodProductionBonus || 0 })) };
    });
    const shared = civInfluence([...rows].sort((a, b) => a.id - b.id).map(r => r.influence), civInfluenceBonus);
    return rows.map(r => ({ ...r, civInfluence: shared, totalInfluence: r.influence + shared }));
  }

  // Modules a civilization can add (exe 0x69C780): the starbase's type or type 6 (any but a Terror Star), a known technology,
  // the module it needs, and not there yet. The repair kit is left out: the game offers it only for a damaged starbase.
  // add: in building order, one Constructor each. next: the technology is still missing.
  const STARBASE_TYPES = ['military', 'economy', 'influence', 'mining', 'Terror Star', 'Ascension'];
  function moduleChoices(save, owner, type, installed) {
    const known = new Set(save.civs[owner].known), tree = new Set(save.techTrees[owner].techs), have = new Set(installed), add = [], next = [];
    const fits = save.starbaseModules.filter(m => (m.type === type || (m.type === 6 && type !== 4)) && m.kind !== 'RepairSB' && !have.has(m.number));
    const ready = m => m.needs === -1 || have.has(m.needs);
    for (let found = true; found;) {
      const m = fits.find(x => !have.has(x.number) && known.has(x.techNumber) && ready(x));
      found = !!m;
      if (m) { add.push(m); have.add(m.number); }
    }
    for (const m of fits) if (!have.has(m.number) && ready(m) && tree.has(m.tech)) next.push(m);
    return { add, next };
  }
  function starbases(save, owner) {
    const own = save.starbases.filter(b => b.owner === owner).map(b => ({ name: b.name, type: STARBASE_TYPES[b.type],
      installed: b.modules.map(k => save.starbaseModules[k]), ...moduleChoices(save, owner, b.type, b.modules) }));
    const fresh = [3, 1, 2, 0].map(type => ({ name: `New ${STARBASE_TYPES[type]} starbase`, type: STARBASE_TYPES[type], fresh: true, installed: [], ...moduleChoices(save, owner, type, []) }));
    return [...own, ...fresh];
  }

  // The influence of one source at a distance, for 1 point.
  const reach = (source, x, y) => {
    const left = 1 - ((source.tileX - x) ** 2 + (source.tileY - y) ** 2) / source.radius ** 2;
    return left > 0 ? 4 * left * left : 0;
  };
  // The save holds a civilization's total influence at each of its sources. This solves the points of each source from those totals.
  function influencePoints(sources) {
    const n = sources.length, m = sources.map(a => [...sources.map(b => reach(b, a.tileX, a.tileY)), a.value]), points = Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      for (let k = i + 1; k < n; k++) if (Math.abs(m[k][i]) > Math.abs(m[i][i])) [m[i], m[k]] = [m[k], m[i]];
      if (Math.abs(m[i][i]) < 1e-6) throw new Error('Two influence sources can\'t be told apart');
      for (let k = i + 1; k < n; k++) for (let j = n, f = m[k][i] / m[i][i]; j >= i; j--) m[k][j] -= f * m[i][j];
    }
    for (let i = n - 1; i >= 0; i--) points[i] = (m[i][n] - points.reduce((a, p, j) => j > i ? a + p * m[i][j] : a, 0)) / m[i][i];
    return points;
  }
  // The number of the civilization that owns a tile, or -1.
  function territory(save) {
    const owners = [...new Set(save.influenceMap.map(s => s.owner))].map(owner => {
      const sources = save.influenceMap.filter(s => s.owner === owner);
      return { owner, sources, points: influencePoints(sources) };
    });
    return (x, y) => owners.reduce((best, c) => {
      const value = c.sources.reduce((a, s, k) => a + c.points[k] * reach(s, x, y), 0);
      return value > best.value ? { owner: c.owner, value } : best;
    }, { owner: -1, value: 0.03 }).owner;
  }
  const tileOf = o => [Math.floor(o.x / 100), Math.floor(o.y / 100)];
  // Ships at war with you that your sensors see in your territory or close to your planets and starbases, by tile, the nearest first.
  const CLOSE = 5;
  function enemyShips(save) {
    const you = save.civs[0], enemies = save.civs.filter(c => you.relations[c.number] === 1), groups = new Map();
    const ships = save.ships.filter(s => !s.docked && !s.starbase && enemies.some(c => c.number === s.owner) && (save.allVisible || save.visible.has(tileOf(s).join())));
    if (!ships.length) return [];
    const ownerAt = territory(save), places = [...save.planets, ...save.ships.filter(s => s.starbase)].filter(p => p.owner === 0);
    for (const s of ships) {
      const [x, y] = tileOf(s), key = [s.owner, x, y].join();
      if (!groups.has(key)) {
        const near = places.map(p => ({ name: p.name, distance: Math.hypot(tileOf(p)[0] - x, tileOf(p)[1] - y) })).sort((a, b) => a.distance - b.distance)[0];
        if (ownerAt(x, y) !== 0 && !(near && near.distance <= CLOSE)) continue;
        groups.set(key, { civ: enemies.find(c => c.number === s.owner).name, x, y, inside: ownerAt(x, y) === 0, place: near ? near.name : 'you', distance: near ? near.distance : Infinity, ships: [] });
      }
      groups.get(key).ships.push(s.name);
    }
    return [...groups.values()].sort((a, b) => a.distance - b.distance);
  }

  // The technology cost's multiple of the base cost (exe 0x719DC0). It depends on your count of researched technologies, for every civilization.
  const TECH_LEAPS = [16, 26, 51];
  function techPrice(researched, planets) {
    const step = [0.25, 0.5, 0.75, 1.01][TECH_LEAPS.filter(n => researched >= n).length];
    const price = factor => Math.min(5, Math.max(0.5, planets ** 0.2 / 3 * factor));
    return { other: price(step), weapon: price(step * 2 * (researched >= 26 ? 1.5 : 1)) };
  }
  // The next count at which the cost goes up, and by how many %; null after the last one.
  function techLeap(save) {
    const { researched } = save.civs[0], at = TECH_LEAPS.find(n => researched < n);
    if (!at) return null;
    const now = techPrice(researched, save.planets.length), then = techPrice(at, save.planets.length), rise = key => Math.round(100 * (then[key] / now[key] - 1));
    return { researched, at, left: at - researched, weapon: rise('weapon'), other: rise('other') };
  }

  // Diplomacy. Talking (exe 0x4725A0): the other side exists, you know Universal Translator, and enough turns passed since the last deal or
  // declaration of war between you: 8, or 16 at war, half for Super Diplomat. An ally never waits.
  const WAR = 1, ALLY = 9, TRANSLATOR = 'UniversalTranslator';
  function talk(save, c) {
    const you = save.civs[0], relation = you.relations[c.number];
    if (!you.known.some(k => save.techs[k].internalName === TRANSLATOR)) return { can: false, left: null };
    const wait = (relation === WAR ? 16 : 8) / (save.options.superAbilities && you.superAbility === 0 ? 2 : 1);
    const left = relation === ALLY ? 0 : Math.max(0, wait - (save.turn - you.lastTalk[c.number]));
    return { can: left === 0, left };
  }
  // How much a civilization wants for a technology (exe 0x6B717A), as a multiple of the usual price for the same research cost. Usual: AI value
  // 10 and willingness 50, the most common ones. Weapons that cost more than 500 depend on the relation too: 'refuses' (only when you are the
  // strongest civilization, and never for Super Diplomat or an ally), or 'more' (5 times the price, below Close).
  const CLOSE_RELATION = 8;
  function asking(save, seller, copy) {
    const you = save.civs[0], relation = you.relations[seller.number], diplomat = save.options.superAbilities && you.superAbility === 0;
    const price = t => Math.sqrt(t.aiValue + 1) * (t.aiValue > 20 ? Math.floor(t.aiValue / 10) : 1) / (1 + Math.floor(t.willingness / 50));
    const weapon = copy.mainGroup !== 'Weapons' ? null : relation < ALLY && !diplomat ? 'refuses' : relation < CLOSE_RELATION ? 'more' : null;
    return { times: price(copy) / price({ aiValue: 10, willingness: 50 }), weapon };
  }
  // The technologies the trade window lists (exe 0x6BD0F2): the seller knows it, the buyer doesn't, and the seller's copy can be traded and fits
  // the buyer's ethics (0x465DC0).
  const SIDES = { Neutral: 0, Evil: 1, Good: 2 };
  function tradeable(save, seller, buyer) {
    if (save.options.noTechTrading) return [];
    const has = new Set(buyer.known);
    return seller.known.filter(k => !has.has(k)).map(k => save.techTrees[seller.id].copies.find(t => t.number === k)).filter(t => t && t.canBeTraded && !t.hidden
      && t.internalName !== 'Technology Victory' && (t.ethics === 3 ? t.usable : t.ethics === SIDES[buyer.ethicsSide]) && (!save.options.noBrokering || t.canBeBrokered));
  }
  const plus = (v, unit = '') => `${v > 0 ? '+' : '−'}${Math.abs(v)}${unit}`;
  const BUILDING = [['Industry', ' industry'], ['ManufactureBonus', '% industry'], ['Research', ' research'], ['ResearchBonus', '% research'], ['Food', ' food'], ['FoodProductionBonus', '% food'],
    ['EconomicBonus', '% tax'], ['MoraleBonus', '% morale'], ['PrestigeBonus', '% influence'], ['PopulationGrowthBonus', '% growth'], ['PlanetaryDefenseBonus', '% planetary defense']];
  const ONCE = { GalacticAchievement: 'one in the galaxy', TradeGood: 'trade good', SuperProject: 'one per civilization' };
  const COMPONENT = [['Damage', 'attack'], ['Absorption', 'defense'], ['Speed', 'speed'], ['Range', 'range'], ['SensorRange', 'sensor range'], ['FortitudeStrength', 'hit points'], ['MaxCapacity', 'capacity']];
  // What a technology gives its owner: ability bonuses at once, then what it lets them build, from the save's rules. The bonuses come from the
  // owner's own copy, or from the main list when it is outside their tree (exe 0x4BB260). names: the ability names by slot.
  function techEffects(save, civ, number, names) {
    const tech = save.techTrees[civ.id].copies.find(t => t.number === number) || save.techs[number], id = tech.internalName;
    const buildings = save.improvements.filter(b => b.TechRequirementID === number).map(b => {
      const gives = BUILDING.filter(([key]) => b[key]).map(([key, unit]) => plus(b[key], unit)).join(', ') || (b.S_BriefDescription || b.S_Description || '').trim().replace(/\.$/, '');
      return `${b.S_Name}${gives ? `: ${gives}` : ''}${ONCE[b.S_Type] ? ` (${ONCE[b.S_Type]})` : ''}`;
    });
    const parts = save.shipComponents.filter(c => c.Tech_Requirement === id).map(c => {
      if (c.ComponentClass === '6') return `${c.Category} hull: ${c.HP} hit points, ${c.Size} space`;
      const gives = COMPONENT.filter(([key]) => +c[key]).map(([key, word]) => `${c[key]} ${word}`).join(', ') || (c.Description || '').trim().replace(/\.$/, '');
      return `${c.DisplayName}: ${gives ? `${gives}, ` : ''}size ${c.Size}`;
    });
    return { description: tech.description.trim(), bonuses: tech.bonuses.flatMap((v, k) => v && names[k] ? [`${names[k]} ${plus(v)}`] : []), buildings: [...new Set(buildings)], parts: [...new Set(parts)],
      modules: save.starbaseModules.filter(m => m.tech === id) };
  }
  // A part is worse when the other one has the same kind, no smaller effect, and isn't larger or more expensive. Hulls are never worse.
  const kindOf = c => [c.ComponentClass, c.Category, c.Ability].join('|');
  const effectKeys = c => Object.keys(c).filter(k => (/Strength$/.test(k) || COMPONENT.some(([key]) => key === k)) && +c[k]);
  function worsePart(c, other) {
    const keys = effectKeys(c), costs = ['Size', 'SizeMod', 'Cost'];
    if (c.ComponentClass === '6' || !keys.length || kindOf(c) !== kindOf(other)) return false;
    return keys.every(k => +(other[k] || 0) >= +c[k]) && costs.every(k => +(other[k] || 0) <= +(c[k] || 0))
      && (keys.some(k => +other[k] > +c[k]) || costs.some(k => +(other[k] || 0) < +(c[k] || 0)));
  }
  // Why a technology on offer is obsolete for you, or null. It has no ability bonus, no starbase module, and opens no research that you can't get
  // in a trade now; and everything it lets you build is worse than something from a technology that you know or can get now.
  function obsolete(save, number, offered) {
    const you = save.civs[0], tree = save.techTrees[0].copies, tech = tree.find(t => t.number === number) || save.techs[number], id = tech.internalName;
    const known = new Set(you.known), available = new Set([...known, ...offered].filter(k => k !== number));
    if (tech.bonuses.some(v => v) || save.starbaseModules.some(m => m.tech === id)) return null;
    if (tree.some(t => !t.hidden && !available.has(t.number) && t.number !== number && t.requires.includes(number))) return null;
    const numberOf = new Map(save.techs.map((t, k) => [t.internalName, k]));
    const parts = save.shipComponents.filter(c => c.Tech_Requirement === id), buildings = save.improvements.filter(b => b.TechRequirementID === number);
    if (!parts.length && !buildings.length) return null;
    // A building names the building that it replaces.
    const replaces = (b, name) => { for (let n = 0; b && n < 20; n++) { if (b.S_UpgradeTarget === name) return true; b = save.improvements.find(x => x.S_InternalName === b.S_UpgradeTarget); } return false; };
    const better = [...parts.map(c => save.shipComponents.filter(o => available.has(numberOf.get(o.Tech_Requirement)) && worsePart(c, o)).map(o => ({ name: o.DisplayName, have: known.has(numberOf.get(o.Tech_Requirement)) }))),
      ...buildings.map(b => save.improvements.filter(o => available.has(o.TechRequirementID) && b.S_Type === 'Normal' && replaces(o, b.S_InternalName)).map(o => ({ name: o.S_Name, have: known.has(o.TechRequirementID) })))];
    if (better.some(list => !list.length)) return null;
    // The last one in the rules' order is usually the best; one that you have comes first.
    const best = better.map(list => list.find(x => x.have) || list[list.length - 1]);
    return [...new Set(best.map(x => x.have ? `you have ${x.name}` : `you can get ${x.name}`))].join(', ');
  }
  // Your choice per technology: 'hide', or the turn on which it comes back. Returns the technologies to show, and the others with the reason.
  const SNOOZE = 10;
  function chosen(techs, choices, turn) {
    const shown = [], hidden = [];
    for (const t of techs) {
      const choice = choices[t.number], left = typeof choice === 'number' ? choice - turn : 0;
      if (choice === 'hide') hidden.push({ ...t, why: 'Hidden by you', undo: true });
      else if (left > 0) hidden.push({ ...t, why: `Snoozed: back in ${left} turn${left === 1 ? '' : 's'}`, undo: true });
      else if (t.obsolete) hidden.push({ ...t, why: `Obsolete: ${t.obsolete}`, undo: false });
      else shown.push(t);
    }
    return { shown, hidden };
  }
  // The same for every save of one game: the map and the civilizations.
  function gameId(save) {
    const text = [...save.planets.map(p => [p.id, p.x, p.y].join()), ...save.stars.map(s => s.name), ...save.civs.map(c => c.name)].join('|');
    let hash = 2166136261;
    for (let k = 0; k < text.length; k++) hash = Math.imul(hash ^ text.charCodeAt(k), 16777619) >>> 0;
    return hash.toString(16);
  }

  // The civilizations you have met, wars first, and the technologies of those you can talk to now: a technology once, with everyone who sells or lacks it.
  function diplomacy(save, names) {
    const you = save.civs[0], others = save.civs.filter(c => c.id !== 0 && you.relations[c.number] !== 0), get = new Map(), give = new Map();
    const pirates = c => c.number === 26;
    const civs = others.filter(c => !c.dead && !pirates(c)).map(c => {
      const relation = you.relations[c.number], state = talk(save, c), sells = state.can ? tradeable(save, c, you) : [], lacks = state.can ? tradeable(save, you, c) : [];
      for (const [list, map, owner] of [[sells, get, you], [lacks, give, c]]) for (const t of list) {
        const effects = techEffects(save, owner, t.number, names), key = [t.number, effects.bonuses.join()].join('|');
        if (!map.has(key)) map.set(key, { names: [], number: t.number, ...effects, civs: [], asks: {} });
        const row = map.get(key);
        if (!row.names.includes(t.name)) row.names.push(t.name);
        row.civs.push(c.name);
        if (map === get) row.asks[c.name] = asking(save, c, t);
      }
      return { name: c.name, relation, war: relation === WAR, talk: state, get: sells.length, give: lacks.length };
    }).sort((a, b) => b.war - a.war || b.relation - a.relation || a.name.localeCompare(b.name));
    const rank = t => t.bonuses.length ? 0 : t.buildings.length ? 1 : t.parts.length || t.modules.length ? 2 : 3;
    // The same technology has another name in some trees; the trade window shows the seller's.
    const sorted = map => [...map.values()].map(t => ({ ...t, name: t.names.join(' / ') })).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
    const offered = [...get.values()].map(t => t.number);
    return { civs, get: sorted(get).map(t => ({ ...t, obsolete: obsolete(save, t.number, offered) })), give: sorted(give), translator: you.known.some(k => save.techs[k].internalName === TRANSLATOR), pirates: others.some(pirates),
      dead: others.filter(c => c.dead).map(c => c.name), unmet: save.civs.filter(c => c.id !== 0 && !c.dead && !pirates(c) && you.relations[c.number] === 0).length };
  }

  const api = { SNOOZE, obsolete, chosen, gameId, asking, talk, tradeable, techEffects, diplomacy, playerTax, aiTax, aiIndustry, aiResearch, aiPoints, aiTreasury, aiRush, aiTrade, techPrice, techLeap, enemyShips, territory, influencePoints, mined, bonusParts, growth, growthStop, turnsToMax, economyBonus, tax, baseMorale, approvalOf, whole, baseInfluence, civInfluence, colonies, starbases };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GC2Formulas = api;
})(typeof self !== 'undefined' ? self : this);

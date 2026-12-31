# Game formulas

Checked by `node tests/formulas.js` on the turn 1 saves. "Fits" = reproduces the save; it is not read from the exe.

## Production (Earth): fits 3/3
production in use = floor(24 × capacity %). 67% → 16, 80% → 19. The 24 is the capital's `Industry`.

## Research spending (Earth): fits 3/3
floor(production in use × research %). 34% → 5, 20% → 3. The other civs don't fit.
Earth can't tell industry from research: the capital gives 24 of each, so the 24 may be the `Research` value.

## Sliders and a planet's capacity: open
The player's reading, which agrees with the manual (pages 29-30: 12 tp at 50% research gives 6 flasks): each slider takes its
share of the matching capacity, so research = Research × capacity % × research %, and social and military = Industry ×
capacity % × their %. Industry never becomes research, and 1 bc is paid per point made. To check: a planet where Industry and
Research differ.
Social and military spending are 0 on Earth in these saves.

## Tax revenue: open
sqrt(population) × tax rate × (1 + Economics %) × f, floored.
- Earth: f is 0.955–0.986 at 33% tax (74% approval) and 0.894–0.915 at 50% tax (44% approval). Whether f depends on
  approval or on the tax rate is open.
- Economic bonus of a colony = the civilization's Economics + the `EconomicBonus` of its finished buildings (Earth 10 + 25 = 35,
  Mars 10). Adding is assumed: adding and multiplying both fit the player's 7 values at 33% tax. A planet with more bonus
  buildings can decide it.
- AI civs: f = 0.6 fits 5/5 on `turn1-tax50.sav`, 2/5 on `turn1.sav`. The 0.6 is a fitted value.

## Net income: confirmed on one turn
tax + tourism − spending. At 50% tax the game shows 44 + 73 − 5 = 112.

## Tourism: open
- The game shows 73 for the Terrans on `turn1-tax50.sav`. The save doesn't hold 73 as an income field.
- The int at the party name + 0xBBCA is 102 there. Less the 44 tax it leaves 58; 58.4..59.2 × 1.25 would give 73 (a guess).
- The same field less tax for the AI civs: Drengin 71, Altarian 67, Arcean 35, Torian 26, Yor 35.
- A community guide says that all populations feed a galactic tourism pool, shared by influence. Not checked.

## Planet influence: open
Earth's tooltip on turn 1: 53 = 24 planet + 4 population + 16 improvements + 2 ability + 6 civ. The parts add up to 52; dropped
decimals can explain the difference. The capital's `PrestigeBonus` (50%) is the only building bonus on Earth.
The planet screen also shows (0.05): the ratio of foreign to native influence (manual, page 44). Not read by the parser.

## Capital (`CapitalCity`)
Industry 24, Research 24, Food 8, and in %: economy 25, influence 50, morale 35, food 50, planetary defense 50.
The 25% economy bonus may be the 1.25 in the tourism guess above.

## Open formulas
22 are open: 17 with a community or manual lead, 5 without one. Leads are for the version named, or unknown; none is
confirmed on v2.21. Sources: M = the 2006 manual (archive.stardock.com/files/galciv2manual.pdf), read in full text. F = forum
thread 494389 "Income formula" (v2.20), W = galciv.fandom.com, S = Steam guide 822737617: read only as search summaries.

| # | Formula | Best lead |
|---|---|---|
| 1 | Tax revenue | F: base × √population × (1 + planet economy) × (1 + race economy) × (1 + government) × tax effect. Tax effect: 20% → 22.16%, 40% → 42.7%, 60% → 61.8%, 80% → 80.8%. Base × √population = 45–62 at 8 billion; what sets it is unknown |
| 2 | Approval | W (Dread Lords, Dark Avatar): (morale ability + base × improvements + planet bonuses + quality − debt − tax rate^1.02 or more) / 200; base falls from 100 to 10 at 25 billion. F has another version |
| 3 | Population growth | see below; open: what sets the 3-5% of a small colony |
| 4 | Population limit | Food of the buildings × (1 + food bonuses), 1 food = 1 billion: Earth 12, Mars 8, both confirmed in the game. Farms and planet quality not checked |
| 5 | Tourism | M: galaxy population × your share of the galaxy's influence |
| 6 | Trade route income | M: grows with distance and both populations. The numbers found are from GalCiv III |
| 7 | Ship maintenance | M: 2.5% of the cost for ships with weapons, troops or survey modules. W: 3%, starbases 5 bc |
| 8 | Large treasury penalty | F: above 20,000 bc, about −21% to −23% income |
| 9 | AI bonuses by difficulty | S: economy 100% at Tough, 105% Painful, 125% Crippling, 200–400% above |
| 10 | Planet influence | Earth's tooltip parts, above |
| 11 | Influence over distance | Forum posts disagree: linear, or distance squared |
| 12 | Revolt | M: the number in parentheses is foreign influence / native influence; at 4 the colony can rebel each turn. The chance is unknown |
| 13 | Social and military production | M: 1 bc per point, no cost with an empty queue. How the bonuses apply is unknown |
| 14 | Research output | M: 1 bc per point. How the bonuses apply is unknown |
| 15 | Ship combat | M: attack roll − defense roll per weapon type; the wrong defense counts as its square root. Sources disagree on the roll range |
| 16 | Invasion | W: advantage from soldiering, courage, planetary defense and technology, +5 for the attacker. No full formula |
| 17 | Focus penalty | none (M: there is a penalty) |
| 18 | Price of buying and leasing | Forum thread 439289 (search summary): floor(cost^1.1) × 6, see below. Leases: × 4, × 2 + 50 and + 50 instead of × 6, details unknown |
| 19 | Ship upgrade cost | none |
| 20 | Diplomatic relations and trade values | none |
| 21 | Elections | none |
| 22 | Espionage and destabilization | none |

### Lead 1 on the turn 1 saves
With the capital's 25% and each race's economy bonus, base × √population is:
- Terran 63.3–65.4 at 33% tax and 61.2–62.6 at 50%. No single value fits both, so something is missing.
- AI civs on `turn1-tax50.sav`: 39.3–40.6 fits 5/5.
- Mars on `mars.sav` (100 million, 33% tax, no capital): 2 bc. The square root of the population with the capital's 25% only on
  Earth gives 2.77-2.86; with no difference between the planets it would be 3.47-3.58.

### Colony spending
Mars on `mars.sav`: 16 = 6 research + 10 maintenance of the Initial Colony; the 6 social points aren't in it, which fits an
empty queue. Earth: 24 = 12 research + 12 social.

### Population growth: exact at 8000 million, a range for small colonies
Per turn, in millions: floor(floor(base × (1 + growth bonus)) × approval effect).
- base = 3-5% of the population, at most 75. The rate changes from turn to turn; what sets it isn't known. A large planet is
  always at 75. Mars at 79% approval, read in the game: 100, 106, 112, 117, 120, so the rates are 5.0-5.9%, 4.8-5.6%,
  3.6-4.4% and 2.6-3.4%. A minimum of 5 and a fixed 5% both fail at 117 (+3).
- AI colonies on their first turn, if they start at 100: Wisp +3, Kona +5, XTR-17 +6. So the rate doesn't simply fall with
  the colony's age.
- approval effect: 41-75% → × 1, 76-99% → × 1.25, 100% → × 2.

| Planet | Population | Approval | Growth bonus | Growth |
|---|---|---|---|---|
| Earth | 8000 | 74 | 0 | 75 |
| Earth | 8075 | 100 | 0 | 150 (read in the game) |
| Altaria, Arcea, Iconia | 8000 | 92, 91, 80 | 0 | 93 |
| Drengi | 8000 | 80 | 5 | 97 |
| Toria | 8000 | 95 | 20 | 112 |

Not checked: approval of 0-40%, and growth at the population limit.

### Net income: fits the Terrans
Treasury change = income total − the spending of all colonies: 109 − (24 + 22) = 63 on `turn2.sav`. Mars spends 22 = 6 research
+ 6 social + 10 maintenance.

### Lead 18 on an Entertainment Network
Cost 55, price 442 bc for the Terrans (the player read it in the game): floor(floor(55^1.1) × 6 × 0.9) = 442. The 0.9 fits the
Terrans' Interest rates +10 as a 10% discount; the other civs have 0. One price only; whether progress lowers it isn't checked.

### Difficulty
The saves are at Beginner (40), where the AI is Sub-Normal. Lead 9 for this level: the manual gives the AI 50% economy. The
tax bases above put the AI at 0.60-0.67 of the Terran one, so the 50% doesn't act on tax alone, or something else is missing.

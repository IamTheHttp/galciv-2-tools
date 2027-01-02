# Game formulas

Checked by `node tests/formulas.js` on the turn 1 saves. "Fits" = reproduces the save; it is not read from the exe.

## Production (Earth): fits 3/3
production in use = floor(24 × capacity %). 67% → 16, 80% → 19. The 24 is the capital's `Industry`.

## Industry of a planet: from the exe, fits 13/13 on `auto-9372.sav`
Function 0x478F10: (buildings × (1 + planet bonus) + asteroid mining) × capacity %. No building or civilization bonus raises the
mining part. An AI civ makes a part of its buildings' industry (see Difficulty) and all of its mining.

### Asteroid mining (0x458B90)
Each mining base sends to one planet: value × (1 − 10% for each tile after the first), at least 33%, without decimals, at
least 1. The value is 5, 10, 20 or 30: Basic, Intermediate (Space Mining), Advanced (Space Mining 2) and Ultimate (Space
Mining 3) Industrial. The distance is the larger of the x and y differences in tiles; a straight line rounded down fits too.
It adds industry only, not research. The game also has code for morale, population and research bases, but the rules have no such modules.

- Planet bonus: the sum of the finished buildings' `ManufactureBonus` (Manufacturing Capital 100). Earth on `cap.sav`: (24 + 6 + 6 x 4 + 6) x 2 = 120.
- Social and military points get more later: the Social or Military production ability + the planet's bonus (+ 1928) + starbases.

## Research of a planet (exe 0x47AB80, 0x47A000): not checked on a planet with a bonus
paid = floor(buildings x capacity % x research %)
made = floor(paid x (1 + `ResearchBonus` + planet bonus (+ 1944) + Research ability)) + starbases, and 1 more when a building or the planet gives a bonus.
Only the paid part costs bc.

## Research spending (Earth): fits 3/3
floor(production in use × research %). 34% → 5, 20% → 3. The other civs don't fit.
Earth can't tell industry from research: the capital gives 24 of each, so the 24 may be the `Research` value.

## Sliders and a planet's capacity: open
The player's reading, which agrees with the manual (pages 29-30: 12 tp at 50% research gives 6 flasks): each slider takes its
share of the matching capacity, so research = Research × capacity % × research %, and social and military = Industry ×
capacity % × their %. Industry never becomes research, and 1 bc is paid per point made. To check: a planet where Industry and
Research differ.
Social and military spending are 0 on Earth in these saves.

## Spending of a planet: fits every planet of the player on all 14 saves
spending = maintenance of the finished buildings + research paid + social paid + military paid

- Social paid = production x social %, without decimals. 0 without a building in progress.
- Military paid = production x military %, without decimals. 0 without a ship in production; the points aren't used and cost nothing.
- Without a building in progress, a ship in production gets the social points too (next section).
- The page reads which case applies from the spending in the save. Output = paid x (1 + bonus); not compared with the game's screen.

## Idle social production (exe 0x47A240, 0x4791D0, 0x4794A0): not checked in the game
- With no building in progress, the planet's social points (industry × capacity × social %) go to its military points, 1:1.
- Only if the military slider is above 0.
- The military bonuses (ability, buildings, economy starbases) are % of the planet's own military points: the moved points get none.
- Focus on social or military: the other one halves and the focus gets that half; research × 0.75, and the focus gets 20% of it.
  Focus on research: social and military × 0.75, and research gets 20% of each.

## Invasion (exe 0x524040, 0x524180, 0x524250, 0x524300): not checked in the game
- Attack = (5 to 19 at random + attacker's soldiering / 10) × tech factor × 1.1.
- Defense = 1 to 3 at random + (defender's soldiering / 10) × (100 + planetary defense %) / 100 + tech factor.
- Soldiering / 10 is a whole number: 19 counts as 1. With soldiering below 10, planetary defense adds nothing.
- Tech factor = (own tech value / the other's)^0.2 for the side with more, 1 for the other side.
- Each round the planet loses 10 × attack and the troops lose 10 × defense (both rounded down, in millions), with the same two
  values until one side is at 0. The planet holds if both reach 0.
- A Neutral civilization gets +15 soldiering against one that isn't Neutral (an AI attacker: the sum × 1.5).
- Invasion tactics are in the save's rules: some multiply the attack, some reduce the defense, some move citizens to the attacker.

## Trade routes (exe 0x4624B0, 0x704760, 0x464FC0): not checked in the game
Income per turn, with S = the map's width in sectors of 15 tiles (4 on these saves) and d = tiles from the freighter to its home planet:

    base   = floor(S / 2 * ((population of both planets in millions) / 100)^0.45)
    value  = floor(base * (100 + trade ability % [+25 if both civs are Good]) / 100) + 4 * years since the route began
    income = floor(value * m + 1), with x = sqrt(1 + 4 * d / S):
             x > 15: 1.3, > 9: 1.2, > 7: 1.1, > 6: 0.95, > 5: 0.75, > 4: 0.4, > 3: 0.25, > 2: 0.2, else 0.1

- With a treasury above 10,000 bc: income^0.85.
- Economy starbases in range of the freighter add the sum of their trade % (at least 1 bc, even without a trade module).
- The owner of the destination planet gets income from the same route, with their own ability.
- Number of routes: 1 + the trade routes ability, at most 12 (United Planets votes can change the 1 and set a lower limit).
- One race bonus (type 6) adds 8 more per year; which race has it isn't known.

## Planet class (exe 0x528190): fits the approval of Earth, base 10 + 2, on `cap.sav`
class = floor(base x (100 + planet bonus % + Planet quality ability) / 100) + terraforming buildings finished

- A building with `PlanetQualityChange` changes the base.

## Creativity (exe 0x476AF0): not checked in the game
Each turn: a random number from 0 to 999 below the Creativity ability completes the technology in research. 25 = 2.5% per turn.

## Technology cost (exe 0x719DC0): not checked in the game
Cost = base cost × multiple × a factor that stays the same in a game (map size, technology rate).
- Multiple = (planets^0.2 / 3) × step, at least 0.5 and at most 5.
- Step, by the number of technologies you completed by research: 0–15: 0.25, 16–25: 0.5, 26–50: 0.75, 51 or more: 1.01.
- For a technology of the group Weapons the step is × 2, and × 1.5 more from 26.
- The count goes up only when the technology in research completes (0x466863): not for starting, traded or captured ones.
- The function reads the player's count for every civilization.
- The planets are the save's planet count; that the game's number (+248) is the same is inferred.

## Government (exe 0x47A720, 0x470370, 0x6D6640, 0x6D6750, 0x6D68C0, 0x5DF54F): not checked in the game
Civilization + 69364: 0 Imperial, 1 Republic, 2 Democracy, 3 Federation.

| | Tax revenue | Population growth rate |
|---|---|---|
| Imperial | x 1 | x 1 |
| Republic | x 1.1 | x 1.19 |
| Democracy | x 1.2 | x 1.32 |
| Federation | x 1.4 | x 1.41 |

- Growth is the (government + 1)^1/4 of the growth formula. Tourism has no government factor.
- From Imperial, the change needs no vote. From any other government it needs a senate vote. Imperial declares war without a vote.
- Elections: the first on the turn after the change from Imperial, then every 25 turns. None under Imperial.
- Seats: A = approval of all planets, weighted by population. Your party gets A - (0 to 19) when A is above 30. The rival party gets
  0 to 99 - A when A is 30 or more. The other parties share the rest at random. The party with the most seats wins.
- You win: your party's bonuses. You lose: your party's penalties instead. If the rival party wins, its penalties are added too.
- Vote for a government: your seats x 91-100%, the rival's x 0-9%, the others' x (E - 10 + 0-19)%, E = 0 to 10 x (new government + 1) - 1.
  It passes at 50 with your party in control, above 50 without.

## Tax revenue (player's planets): from the exe, fits 31/31
`GC2TwilightOfTheArnor.exe` v2.21, function 0x47A720:

floor(floor(tax rate^0.9) × √population / 100 × (1 + buildings) × (1 + planet value) × (1 + Economics) × difficulty)

- Buildings: the sum of `EconomicBonus`, at least 0 (0x47C0B0 keeps the sum per colony, 0x521D50 reads the value).
- Planet value: planet + 1916, added to at 0x660ED0. Probably starbases; its place in the save is unknown.
- Economics: the civilization's ability (0x46B400), at least 1.
- Difficulty: 1.3 below 30, 1.2 below 40, 1.1 below 50, else 1. The save's value 40 fits 1.1.
- The bonuses multiply. Adding them fits 4/9.
- In the code, not on a save: government (1.1, 1.2 or 1.4), a factor 1 + a civilization value / 10, two events that double it, one
  that multiplies it by 0.75, treasury above 20000 (revenue^0.95), more than 15 of a counted item, probably colonies (÷ (count − 15)^0.05).
- AI civs: no difficulty factor; see Difficulty.

## Net income: confirmed on one turn
tax + tourism − spending. At 50% tax the game shows 44 + 73 − 5 = 112.

## Tourism (exe 0x464E40)
    share   = whole % of the map's tiles that you own (3600 tiles on these saves)
    tourism = 4 x share + share x (galaxy population in whole billions) / 100, cut to a whole number

- 36/36 values on 6 saves, and yours on `econ.sav` (income total less tax), with a whole share. The share from the border rule below agrees in 35/36.
- Your population, tax rate and approval don't count.
- In the exe, not seen on a save: the three temples add to the share; x2 and x3 in the two tourism events; + 100% for each 200
  of a counter, probably turns.
- The game showed 73 on `turn1-tax50.sav`, where the save gives 58: not explained.

## Planet influence
Points (exe 0x527B40):

    own  = (base + (whole billions of people + 1)^0.7) x (1 + (building % + influence ability %) / 100)
    civ  = (10 x the civilization's total)^0.3, the same for each of its planets
    points = own + civ

- base: a field of the planet (0x527B49): 25 on every capital, 0 on most colonies, 14 on Athena III. Building %: `PrestigeBonus` (capital 50, Political Capital 100), times the tile's
  multiplier on a kind 5 tile. Earth on `influence.sav`: 31.02 x (1 + (50 + 100 x 2 + 10) / 100) = 111.7.
- The total (0x462B90) adds each planet's points, cut to a whole number, plus the ability % of them once more. While it adds
  up, a planet's civ part uses the running total. The factor 10 grows by a value from 0x463CE0 (not identified; 0 for you).
- Turn 1, Earth: (25 + 9^0.7) x 1.6 + 6.49 = 53.9; the tooltip shows 53.
- The page shows base + population as the raw influence, and points as the output. Earth on `influence.sav`: 120.4, and the game shows 120.
- In the exe, not seen on a save: x1.5 (an event for one building), x2 and x0.5 (galaxy events), cap at 500.

Map (0x745320), with d in tiles:

    radius = points^0.75, at least 2
    influence at d = 4 x points x (1 - d^2 / radius^2)^2

- A tile holds the sum per civilization. The highest one owns it, if it is above 0.03. This makes the borders.
- Starbases (0x6D5C42): at least 6 points x (1 + ability %), radius 8 + modules. Influence modules add points.
- Checks: 76/79 stored values match; the other 3 are one AI's, off by less than 1%. The map is made before the total is
  updated, so a save can hold the civ part of the turn before.
- Planet screen (0.05): foreign / native influence on the planet's tile (0x46B450). It uses the strongest other civilization.
- Defection (0x488D50), each turn from 2228 on, for a planet with a ratio over 4: the first turn only marks it as in revolt (your own planets:
  10% a turn). Each later turn it changes to the civilization with the most influence on its tile with a chance of 3%, or 93% when that
  civilization has the Mind Control Center. At 4 or less the mark goes away. Never on a planet with a Re-education Center. The owner's
  field +2692 must be 4 (meaning open). Not checked in the game.

## Ship combat
From the exe; not checked against a battle. Fleets: 0x495210. One attacking ship: 0x706F20.

- Attack per type = weapons x (1 + weapons ability %), x 1.25 + 1 in orbit (0x70CDA0). Defense per type = modules x (1 + defense
  ability % + planetary defense % in orbit) (0x70D0E0). Hit points = hull and modules x (1 + 5% per level) x (1 + hit points ability %),
  x 2 in orbit of a planet with the Omega Defense System (0x70D6A0).
- Defenders in orbit (0x528280, 0x525DC0): the armed ships in the planet's 10 places defend one at a time. With the Orbital Command Center they
  defend as one fleet, on all your planets, up to Logistics x 10 + 1.
- Military starbases add points for each type, only to ships with at least 1 attack (0x703FC0) or 1 defense (0x704220).
- Targets: armed ships from the highest attack / (defense + hit points) to the lowest, then ships without weapons (0x70DEE0).
- A round: all ships of the attacker fire, then all ships of the defender, also those destroyed in this round. An attacker with
  super ability 3 (name not identified) removes the destroyed ships first, in round 1.
- Each weapon fires alone: a random whole number from attack x luck % to attack. The first weapon of each type also gets the ship's bonus.
- The defense rolls 0..matching + sqrt(0..the other two together). Damage = attack roll - defense roll, at least 0.
- Each shot takes its attack roll from the matching defense, or from the larger other one when it is 0. It is full again in the next round.
- The next weapon goes to the next target when one is destroyed.
- The battle log (0x701560, 0x5CC820) has one line per ship and target, not per weapon: the sum of the damage after defense, in red when it
  destroys the target. It can be more than the target's hit points; the rest is lost. Weapons left after a kill make a new line.
  Seen in the game: lines of 3 and 2 destroyed a ship with 5 hit points left, and the attacker's next line had a new target.
- The end: one side is gone. If both are, the ship with the most maximum hit points stays with 1. Fleets stop after 300 rounds.
- Module bonuses in %: always, in your own territory, for the fleet, and for the fleet in round 1 (0x703630, 0x703930).

## Ship repair
From the exe (0x712050), each turn for each damaged ship; not checked in the game. r = repair ability.

- 10%: 1 hit point.
- + the `RepairAssist` value (1) of each own or allied starbase with the ship in its area (0x7043F0).
- + a roll 0..r: above 50 sqrt(r + 1); above 30 half of it; above 10: 1; up to 10: 1 with a chance of 20%.
- In orbit (+496): + sqrt(r + 1) + 1.
- With r = 0: 0.3 a turn in space and 2.3 in orbit, on average. The size of the ship doesn't matter.
- Ethics of 75 or more, with an own ship that has flag 8192 (meaning unknown) at the same place: + 1% of the maximum, at least 1 (0x703ED0).
- Changing a ship to another design removes all damage (0x712FD8).

## Enemy ships near you (page)
A ship at war with you, in space, on a tile your sensors reach, and in your territory or within 5 tiles of your planets and starbases.
The 5 is this page's choice. Territory comes from the map rule above, with the points solved from the stored totals.

## Capital (`CapitalCity`)
Industry 24, Research 24, Food 8, and in %: economy 25, influence 50, morale 35, food 50, planetary defense 50.

## Open formulas
14 are open: 10 with a community or manual lead, 4 without one. Leads are for the version named, or unknown; none is
confirmed on v2.21. Sources: M = the 2006 manual (archive.stardock.com/files/galciv2manual.pdf), read in full text. F = forum
thread 494389 "Income formula" (v2.20), W = galciv.fandom.com, S = Steam guide 822737617: read only as search summaries.

| # | Formula | Best lead |
|---|---|---|
| 4 | Population limit | Food of the buildings × (1 + food bonuses), 1 food = 1 billion: Earth 12, Mars 8, both confirmed in the game. Farms and planet quality not checked |
| 7 | Ship maintenance | M: 2.5% of the cost for ships with weapons, troops or survey modules. W: 3%, starbases 5 bc |
| 8 | Large treasury penalty | F: above 20,000 bc, about −21% to −23% income |
| 13 | Social and military production | M: 1 bc per point, no cost with an empty queue. How the bonuses apply is unknown |
| 14 | Research output | M: 1 bc per point. How the bonuses apply is unknown |
| 18 | Price of buying and leasing | Forum thread 439289 (search summary): floor(cost^1.1) × 6, see below. Leases: see Difficulty |
| 19 | Ship upgrade cost | none |
| 20 | Diplomatic relations and trade values | none |
| 21 | Elections | none |
| 22 | Espionage and destabilization | none |

### Colony spending
Mars on `mars.sav`: 16 = 6 research + 10 maintenance of the Initial Colony; the 6 social points aren't in it, which fits an
empty queue. Earth: 24 = 12 research + 12 social.

### Population growth: from the exe, fits 11/11
Function 0x479B30, per turn in millions, for approval of 41% or more:
- rate % = (√(quality + 1) × (approval − 29) × (government + 1))^¼ × (1 + growth bonus). The government value is the save's.
- gain = floor(population × rate %) + a random 0, 1 or 2 (`rand() % 3`), at most 75; then × (1 + growth bonus) and × 1 for
  41-75% approval, × 1.25 for 76-99%, × 2 for 100%, floored each time.
- Growth bonus: the civilization's ability + the buildings' `PopulationGrowthBonus`. A planet value (planet + 1924) and a value of
  starbases (0x478B60) also count; their place in the save is unknown.
- No growth above 20 × (quality + 1)³ million (quality 4: 2.5 billion; 5: 4.32; 6: 6.9; 10: 26.6; 4 and 5 confirmed in the game; the last step can pass it: 2,576 and 4,370), or at 20-40% approval. Below 20% the planet loses 10%.
- The 11: seven colonies from `mars.sav` to `turn2.sav`, and Mars 100, 106, 112, 117, 120 read in the game.

### Approval: from the exe, fits the player's 20/20
Function 0x479600: base × (1 + buildings) + base × planet value + base × morale ability + 10 if the quality is above 10 − tax
penalty, without decimals, 1 to 100.
- base = 100 − (population in billions)^1.4, the penalty at most 90.
- tax penalty = tax rate^x: x is 1.02 below 40%, 1.04 below 50%, 1.07 below 60%, 1.08 below 70%, 1.1 below 81%, else 1.15.
- Also in the code, not on a save: − 1.5 × (a civilization value)^0.6, money spent on morale, events.
- AI civs: 26/39 without the quality rule; the rest are Altaria, whose quality of 12 gives the 10, and differences of 1 to 3.

### Net income: fits the Terrans
Treasury change = income total − the spending of all colonies: 109 − (24 + 22) = 63 on `turn2.sav`. Mars spends 22 = 6 research
+ 6 social + 10 maintenance.

### Lead 18 on an Entertainment Network
Cost 55, price 442 bc for the Terrans (the player read it in the game): floor(floor(55^1.1) × 6 × 0.9) = 442. The 0.9 fits the
Terrans' Interest rates +10 as a 10% discount; the other civs have 0. One price only; whether progress lowers it isn't checked.

### Economy and research treaties: from the exe, not checked in a game
- One civ gives, one gets, always 10% (0x6BC394, 0x43358E). Economy: of the giver's income before treaties (0x727110: tax, trade,
  tourism). Research: of the giver's research spending (0x727150), added to the receiver's current technology (0x492326).
- No code takes the 10% from the giver. Both are recomputed from the giver's current values.
- Offered (0x726E80) when the two are not at war and the giver gives no other active treaty of that kind. No technology is checked.
- War between the two ends them (0x4678FB).
- Price (0x726C80): economy 20 × the giver's tax + 500, half the first part above 80% tax; research 10 × (research spending ×
  (2 − research slider) + 100), × 3 from an AI. Before turn 100, without an alliance: 50,000, and 100 as the value of what you give.

### Who talks to you (exe 0x4725A0): not checked in the game
- You need Universal Translator; the other side's technologies don't matter.
- After a deal (0x6BBF70) or a declaration of war (0x467200) a civilization doesn't talk for 8 turns, or 16 when you are at war. Super
  Diplomat (the Terrans) halves both. An ally always talks. Whether a refused offer starts the wait isn't checked.
- The relation doesn't stop the talk: a Hostile civilization talks too. How it changes the price is open.

### Trading technologies: from the exe; the player traded for Xeno Slavery and Xeno Geology
- The trade window (0x6BD120) lists a technology when the seller knows it, the buyer doesn't, the seller's copy has `CanBeTraded`
  (+412) and its ethics (+400: 0 neutral, 1 evil, 2 good, 3 all) fits the buyer (0x465DC0). Before a side is chosen only 3 fits. Technology Victory is never listed.
- With technology trading off the list is empty. With brokering off, the seller's copy also needs the flag at +444.
- The buyer gets all the ability bonuses at once, without a building (0x4666D0, 0x45FC70). They come from the buyer's own copy. A technology
  outside the buyer's tree is added to it from the main list (0x4BB260).
- It doesn't count toward the technology cost steps.
- Price of a technology (0x6B717A) = sqrt(AI value + 1) × (cost to research, with the first required technologies that you miss, + 55), at most
  50000. Then × floor(AI value / 10) when the AI value is over 20, and / (1 + floor(willingness / 50)). Ally: half. At war, when they are stronger: × 10.
- Weapons (main group) that cost more than 500: × 5 below Close. Refused at any price when you are the strongest civilization, the
  relation is below Ally and you don't have Super Diplomat (0x6B7289). Defenses over 500: × 2 below Close.
- Willingness is a fixed value of the rules. 1 to 39, or an AI value over 25, only changes the text of a refusal. Between AI civilizations,
  1 to 49 stops the trade (0x432B83).
- The page shows the multiple of the usual price (AI value 10, willingness 50). The price in bc is open: the worth of your offer depends on
  Diplomacy, ethics and military strength (0x6B83A4).
- No number of deals was found in the code that runs a deal (0x6BBF70) or values an offer (0x6B7BD0 to 0x6B86E1); only the turn of the last
  deal is kept (+70888). The value depends on the relation, ethics, military strength and a distrust factor (+72744), not on earlier deals.
- The Trade line in the foreign report (0x42A490) is about trade routes: their income, and its share of the civilization's income. Deals don't count.
- A gift (0x6BAE6E) can raise the relation one level, by chance; a larger gift has a better chance. Within 10 turns of the last gift it has no effect.
- `tools/techs.js` lists the technologies outside your tree that can be traded. Almost no civilization's own research or production
  technology can be; the economic ones are Xeno Geology, Weather Control (both Arcean) and Nano Materials (Torian).
- Planetary Improvements (+10 social, military and research) is sold by the Drengin as Xeno Slavery; the Yor and Thalan copies can't be traded.

### Obsolete technologies (page)
The page's own rule, not the game's. A technology on offer is obsolete when all of these are true:
- It has no ability bonus and no starbase module, and it opens no research in your tree that you can't get in a trade now (a technology
  needs all its required technologies: exe 0x460930).
- Each ship part is worse than one you have or can get now: the same kind, no larger effect, and no smaller or cheaper. Beams, mass drivers and
  missiles are different kinds. Each building is replaced by one you have or can get now (`S_UpgradeTarget`).
- Hulls and one-time buildings are never obsolete. A technology without any effect in the rules stays too.

### Ethics: from the exe, not checked in a game
- The value runs from 0 (evil) to 100 (good); colony events move it. Xeno Ethics lets you choose a side, for a price:

| Value | Good | Neutral | Evil |
|---|---|---|---|
| 61–100 | free | 2,500 bc | 10,000 bc |
| 51–60 | 2,500 bc | free | 10,000 bc |
| 50 | 2,500 bc | free | 2,500 bc |
| 40–49 | 10,000 bc | free | 2,500 bc |
| 0–39 | 10,000 bc | 2,500 bc | free |

- Good: loyalty +10, no Initial Colony maintenance on the 5 most populated planets, +25% trade with good civilizations. Neutral: morale
  +15, all upgradeable tiles at once. Evil: no fee for starbase modules.

### Courage (0x461A10): no effect
The combat code computes an attack bonus of up to 25% from it, writes it to a debug text and doesn't apply it.

### Difficulty: from the exe; AI tax and AI industry fit the saves (all Beginner)
Game + 31468 = the difficulty, or the average AI level when each opponent has its own. L = the level of one AI (civilization + 70120),
set from the table at 8559776 by 0x4D0600, which also gives the start bonuses. `src/formulas.js` has the numbers per level.
- The exe reads the game difficulty for the player's tax, two lease plans, the AI rush price and the yearly tips, and nothing else.
- AI economy E (`FinancialResources`, default 100) = L + 20, set by 0x5D3100 unless (`AIAbilities` + E − 40) / 2 is in the same level
  band as L. All races have 50 and 100 in RaceConfig.xml, so it stays 100 at Challenging.
- AI tax (0x47A720): v = E + (turn / 50 from L 120), + 20 when below 80. Factor v^p / 100; p = 1.02 to turn 32, 1.04 to 62, 1.05 to 102,
  1.08 to 202, 1.12 to 452, 1.14 to 752, then 1.16. Up to turn 10 the factor v / 100 applies as well.
  Beginner: 0.699, 0.873, 0.953, 0.996, 1.136. Each of 12 saves fits one of them on all its AI planets; on `turn1`, `turn2` and `quick` some planets miss.
- AI industry of buildings (0x478F10) and AI research points (0x47AB80): (L + 1)^1.1 / 100, half below 20.
- AI research output (0x47A000): × (1.2 L / 80)^1.2 above 80. AI social and military output (0x47A460, 0x4794A0): × 2 above 95.
- AI hull space (0x6F6A00): × 1.3 above 95. AI start treasury: 3000, above 80 (L + 120) × 25.
- AI rush (0x43215C): for one building that the AI selects (civilization + 72040), after other checks, one of them random(10) < 5. Then, when
  random(L) > 20 and its treasury is above points left × √(120 − difficulty), it finishes at once; the price is multiplied by 0. The
  column on the page is only the random(L) check. Another rush (0x4320BB) has a price.
- AI–AI technology trade (0x432940): goes on when random(L + 30) ≥ 55.
- Leases (0x463080), c = floor(cost^1.1), × (100 − Interest rates) / 100: buy 6c. Plans: 4c now, c^0.61 a turn for c / 5 + 1 turns;
  2c + 50 now, c^0.6 + √(difficulty + 1) + 10 for 3√(c + 1) + 2 turns; c + 50 now, 1.5 c^0.8 + √(100 difficulty + 1) + 20 for c^0.55 + 1 turns.

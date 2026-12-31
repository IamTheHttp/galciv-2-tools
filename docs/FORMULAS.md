# Game formulas

Checked by `node tests/formulas.js` on the turn 1 saves. "Fits" = reproduces the save; it is not read from the exe.

## Production (Earth): fits 3/3
production in use = floor(24 × capacity %). 67% → 16, 80% → 19. What makes up the 24 is open.

## Research spending (Earth): fits 3/3
floor(production in use × research %). 34% → 5, 20% → 3. The other civs don't fit.
Social and military spending are 0 on Earth in these saves.

## Tax revenue: open
sqrt(population) × tax rate × (1 + Economics %) × f, floored.
- Earth: f is 0.955–0.986 at 33% tax (74% approval) and 0.894–0.915 at 50% tax (44% approval). Whether f depends on
  approval or on the tax rate is open.
- AI civs: f = 0.6 fits 5/5 on `turn1-tax50.sav`, 2/5 on `turn1.sav`. The 0.6 is a fitted value.

## Net income: open
At 50% tax the game shows a net income of 112 bc. The save has 44 bc of tax revenue on Earth, 5 bc of spending, and 102 at
the party name + 0xBBCA (31 on `turn1.sav`, equal to Earth's revenue there). The other income sources are unknown.
Income beyond tax by that field on `turn1-tax50.sav`: Terran 58, Drengin 71, Altarian 67, Arcean 35, Torian 26, Yor 35.

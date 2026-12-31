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

## Net income: confirmed on one turn
tax + tourism − spending. At 50% tax the game shows 44 + 73 − 5 = 112.

## Tourism: open
- The game shows 73 for the Terrans on `turn1-tax50.sav`. The save doesn't hold 73 as an income field.
- The int at the party name + 0xBBCA is 102 there. Less the 44 tax it leaves 58; 58.4..59.2 × 1.25 would give 73 (a guess).
- The same field less tax for the AI civs: Drengin 71, Altarian 67, Arcean 35, Torian 26, Yor 35.
- A community guide says that all populations feed a galactic tourism pool, shared by influence. Not checked.

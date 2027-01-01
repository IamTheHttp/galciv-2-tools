# Resources and starbases
S = the rules in a v2.21 save, through the parser (`node tools/rules.js SAVE` prints them). M = the 2006 manual. W = a search
summary of galciv.fandom.com/wiki/Starbase. Nothing here is checked in the game yet.

## Resources
Five types (S): Synthetic Alcohol: influence. Dilithium Crystals: military. Black Platinum: economy. Happy Gas: morale.
Viscous Goo: research. A starbase on the resource gives +5%; each Mining module adds 5% (S). Terrans have five Mining modules:
30% in all, if the values add up. The bonus holds for the whole civilization (M), so distance doesn't matter.
The map has 8 resources in `turn1.sav`. The parser gives their position, owner (-1: none) and type.

## Starbases
- One Constructor builds the starbase; each further Constructor adds one module (M). Not on a parsec with a planet or star (M).
- Production modules add their % to each planet's military, social and research points separately, each rounded down (exe 0x47A580):
  +5% gives nothing below 20 points.
- Mining modules work for the whole civilization; the others only in the area of effect (M). The radius isn't known.
- Modules of several starbases add up (M). At most 4 starbases per sector, mining ones not counted (W).
- Terran totals with every module (S): production 21, trade 100, influence 335, ship attack +17 and defense +16 per type, ship
  speed +2. M gives production, trade and influence in %.
- The starbase hull has 50 hit points and sensor range 3 (S).
- W: 5 bc maintenance per turn.

## Which modules you can add (exe 0x69C780)
- The module's type equals the starbase's type (0 military, 1 economy, 2 influence, 3 mining, 4 Terror Star, 5 Ascension), or it is 6: any
  starbase but a Terror Star.
- You know its technology, the starbase has the module it needs, and the starbase doesn't have it yet.
- The repair kit is offered only for a damaged starbase.
- `docs/SAVE_FORMAT.md` has the places in the save. The game's own list isn't compared yet.

## Building costs
ImprovementDB `Cost` and `Maintenance` (S). Weeks to build = cost / the planet's social production: inferred.

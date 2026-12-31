# GalCiv II Empire Viewer

Offline viewer for Galactic Civilizations II saves, built like `../civ3-web-assist` and `../civ4-web-assist` (same player:
read `../civ3-web-assist/docs/learnings/player-preferences.md`). Save layout: `docs/SAVE_FORMAT.md`.

## Setup
- The player uses the Steam Ultimate Edition, Twilight of the Arnor v2.21, as the Terran Alliance.
- Saves and game files go in `local-data/` (gitignored). Never commit them.

## Rules
- **Verify, don't guess.** Check each field and formula against real saves and the game's screens. State what is
  confirmed and what is inferred.

## Open items
- Tax revenue formula. Turn 1, population 8000: Terran 33% tax → 31; sqrt(8000) × 33% × 1.10 (Economics) = 32.5 doesn't fit.
- Spending formula: Terran 33/33/34 at 67% capacity → 5.
- The items marked unknown in `docs/SAVE_FORMAT.md`.

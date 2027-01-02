# GalCiv II Empire Viewer

Offline viewer for Galactic Civilizations II saves, built like `../civ3-web-assist` and `../civ4-web-assist` (same player:
read `../civ3-web-assist/docs/learnings/player-preferences.md`). Save layout: `docs/SAVE_FORMAT.md`. Game formulas: `docs/FORMULAS.md`.
Read `docs/LEARNINGS.md` first: publishing, the player, how to read the exe, traps, open questions.

## Setup
- The player uses the Steam Ultimate Edition, Twilight of the Arnor v2.21, as the Terran Alliance.
- Saves and game files go in `local-data/` (gitignored). Never commit them. Saves: `local-data/saves/`; the exe and its code
  listing: `local-data/exe/`. `local-data/README.md` has the list and the Google Drive link where the player puts new saves.

## Rules
- **Verify, don't guess.** Check each field and formula against real saves and the game's screens. State what is
  confirmed and what is inferred.
- **Facts about a save come only from the parser** (`tests/parse.js`, `tools/diff.js`). For anything it doesn't return, tell
  the player "I don't know". Reading bytes by hand is only for finding a new field; add the field to the parser, with a
  check, before reporting it.
- The parser throws on anything it doesn't expect. Don't loosen a check to make a save load: find out what the value is.
- `index.html` is the output of `build.py`. Formulas live in `src/formulas.js`, for the page and the tests.
- The page shows only the player's own colonies, and marks a value that isn't confirmed with `~`.

## Open items
- The formulas marked open in `docs/FORMULAS.md`.
- The items marked unknown in `docs/SAVE_FORMAT.md`.

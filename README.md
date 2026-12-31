# GalCiv II Empire Viewer

Reads a Galactic Civilizations II: Twilight of the Arnor save.

- `node tests/parse.js [save ...]` prints the civilizations and colonies in a save. Without arguments it reads
  `local-data/saves/turn1.sav` and checks it against values read in the game.
- `node tools/diff.js <save A> <save B>` lists the fields that differ, and the changed bytes that the parser doesn't read.
- `node tools/rules.js SAVE`: starbase modules, resources and building costs for your civilization.
- The save layout is in `docs/SAVE_FORMAT.md`.

No game files are included. Not affiliated with Stardock.

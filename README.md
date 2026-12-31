# GalCiv II Empire Viewer

Shows your colonies from a Galactic Civilizations II: Twilight of the Arnor save. Open `index.html` in a browser and drop a
save on it; nothing is uploaded. *Watch save folder…* (Edge or Chrome) loads the newest save by itself, also the
autosave of each turn. *Try tax rate* shows income, approval and growth at another tax rate.

## Develop
`python3 build.py` builds `index.html` from `src/`. Edit `src/`, then rebuild and commit both.

- `node tests/parse.js [save ...]` prints the civilizations and colonies in a save. Without arguments it reads
  `local-data/saves/turn1.sav` and checks it against values read in the game.
- `node tools/diff.js <save A> <save B>` lists the fields that differ, and the changed bytes that the parser doesn't read.
- `node tools/rules.js SAVE`: starbase modules, resources and building costs for your civilization.
- The save layout is in `docs/SAVE_FORMAT.md`.

No game files are included. Not affiliated with Stardock.

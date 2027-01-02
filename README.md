# GalCiv II Empire Viewer

Shows your colonies from a Galactic Civilizations II: Twilight of the Arnor save. Open `index.html` in a browser and drop a
save on it; nothing is uploaded. *Watch save folder…* (Edge or Chrome) loads the newest save by itself, also the
autosave of each turn. *Try tax rate* shows income, approval and growth at another tax rate.
*Diplomacy* shows your wars, who talks to you, and the technologies you can trade, with what each one does and who asks a high price for it.
Obsolete ones are under *Not shown*; you can also snooze a technology for 10 turns or hide it for the rest of the game.

## Develop
`python3 build.py` builds `index.html` from `src/`. Edit `src/`, then rebuild and commit both.

- `node tests/parse.js [save ...]` prints the civilizations and colonies in a save. Without arguments it reads
  `local-data/saves/turn1.sav` and checks it against values read in the game.
- `node tools/diff.js <save A> <save B>` lists the fields that differ, and the changed bytes that the parser doesn't read.
- `node tools/rules.js SAVE`: starbase modules, resources and building costs for your civilization.
- `node tools/techs.js SAVE`: technologies outside your tree that other civilizations can trade to you.
- `python3 -I tools/exe.py`: prints parts of the game's exe (not included) as text.
- The save layout is in `docs/SAVE_FORMAT.md`.

No game files are included. Not affiliated with Stardock.

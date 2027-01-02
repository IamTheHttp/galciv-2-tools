# Learnings

What the other files don't say. Rules of the game: `FORMULAS.md`. Save layout: `SAVE_FORMAT.md`. Starbases: `STARBASES.md`.

## Publishing
- The page is https://iamthehttp.github.io/galciv-2-tools/ (repo `IamTheHttp/galciv-2-tools`, Pages from `main`, folder `/`).
  `#difficulty` opens the help page.
- Publish as soon as the work is done, without asking. Say in the reply what was published.
- Work in the worktree `../galciv2-web-assist-formulas` (branch `formulas`), then `git push origin formulas:main` and
  `git -C ../galciv2-web-assist merge --ff-only formulas`. Pages needs up to a minute or two: compare the live page with `index.html`.
- Before a push: `python3 build.py`, then `tests/formulas.js`, `tests/rules.js`, `tests/strict.js` and `tests/parse.js` on
  every save, in parallel (seconds each). Then look at the page in headless Chrome with a save in it, 1400 and 500 pixels wide: no
  sideways scrolling, no error text. No Playwright: the player declined the install.

## The player
- Plays on another computer, mostly Beginner. Gives saves by upload or Google Drive; `local-data/saves/republic.sav` is their `QuickSave.sav`.
  Name a save as the player named it, never by the copy's name.
- Asks a question about the game far more often than for a feature. Wants the answer first, a table when there are several values,
  then what to do with it, then what is checked and what isn't.
- Wants the parser strict: a save that it refuses is a question to solve, not a check to remove.
- Checks claims against the game and reports back. A claim that turns out wrong is corrected at the top of the next reply.
- Page: always dark, strong contrast, short text, no sideways scrolling.
- No information that the game hides from the player: no positions or types of things not explored, no unseen ships, no list of
  what another civilization knows, except what the trade window shows, and only for those who talk to you now. Count the
  civilizations not met, don't name them. Rules that hold for every game (which civilization's tree has a technology) are fine.

## Reading the exe
- `local-data/exe/` has the exe and its listing, `local-data/reference/` the community copies of `RaceConfig.xml` and `GC2Types.xml` and the text of
  the 2006 manual. Both are gitignored and real only in `../galciv2-web-assist`; a worktree links to them. Read the exe, never run it.
- `tools/exe.py show FROM TO` prints code with its constants and texts, `tools/exe.py calls ADDRESS` its callers. To find a rule:
  search the exe for a text on the screen, or for the offset of a field (`grep '+ 70120\]' local-data/exe/asm.txt`).
- Virtual calls (`call [eax + 36]`) don't show up as callers, so "nothing calls it" doesn't prove that a rule is unused.
- Civilization object: AI level +70120, ethics +70124 (0 evil to 100 good) and +70128 (0 good, 1 neutral, 2 evil, 3 not chosen), treasury
  +2964, tax rate +68816, sliders +68804 / +68808 / +68812, relations +2696 + 4k, known technologies +2976 (-1 = known), its own
  technology tree +73492, abilities earned +68864 + 4 × slot and total +69016 + 4 × slot (0x46B400 reads the total).
  Your civilization's number: [9429472]. Game object: [9429468], year +31448, turn +31456, difficulty +31468.
- The manual is for the first game. It misses Twilight rules and has some that the code doesn't: check each one.

## Traps
- **The rules hold each technology many times**: a main list, then one copy for each civilization, with its own name, bonuses and trade flag.
  "Xeno Slavery" is the Drengin copy of Planetary Improvements. Search all copies, by internal name.
- **A save lists only the civilizations of its game** (ten in `republic.sav`), but the rules have trees for all: Arcean, Korath and
  Dread Lords too. For "what can I get", search all trees, and say when something is outside the save.
- When a list leaves something out on purpose, say so in the answer: a silent filter reads as "there is nothing else".
- All saves are at Beginner, so nothing checks a rule for another difficulty.

## Open
- Waiting for the player: the price of one weapon technology before and after the 26th researched one; whether W starts auto explore; whether
  the hotkeys go on the page; whether to correct the "Free rush" text on the difficulty page (see "AI rush" in `FORMULAS.md`).
- Not checked in a game: treaties, technology trading, ethics, AI rush, and whether Terran ships can use modules from traded technologies.
- Unknown: which building the AI rush is for (civilization + 72040); what starbases cost to keep.
- The parser reads only the trees of the civilizations in the save; `tools/techs.js` finds the others with a scan.
- Offered and not answered, so don't start them unasked: a tourism share figure, a net income column.

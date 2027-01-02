# Save format: Twilight of the Arnor v2.21

Little-endian, not compressed, not encrypted. `src/gc2save.js` reads it.

- **String:** u32 length, then the bytes, no terminator.
- **Section:** name padded with zeros to 16 bytes, int 0, u32 record count, then each record as u32 size + bytes.
  Planets → Stars → Anomalies, Civs → Colonies → RallyPoints and Ships → Fleets each end exactly where the next begins.
- Unused bytes can hold leftover memory (text fragments, pointers).
- The first 5 MB hold the rules: techs, improvements, ship components, events, parties and one tech tree per race.

"Confirmed" = equal to the value the player read in the game. "Inferred" = fits the save only.

## Game
| Offset | Field | Status |
|---|---|---|
| section + 0x6C | year | confirmed (2227) |
| section + 0x64 | turn, from 0 | 0 on `turn1.sav`, 1 on `turn2.sav`; rises with the year on 16 saves |
| after the blocks from + 0x88 | options: technology brokering off; then, in a block of 28 bytes: technology trading off (1st int), super abilities (4th) | writer: exe 0x4E6590; every block size fits on 16 saves; all have trading on |
| section + 0x74 | difficulty: 40 = Beginner, AI intelligence Sub-Normal | inferred: matches one game; the other levels are the wiki's values |

## Planets (offsets after the name string at record + 4)
| Offset | Field | Status |
|---|---|---|
| +0 | planet id | inferred: matches the colonies' planet id, 6/6 |
| +4 | owner civ, −1 = none | inferred: matches the colonies' owner, 6/6 |
| +28, +32 | x, y (floats) | inferred |
| +236 | text: a name, then the planet's name again; 12 bytes after it the base planet quality, 16 the planet's base influence, 324 / 332 / 348 bytes after it the planet's quality / production / research bonus in % | base: fits growth and approval, Earth 10, Mars 4, Altaria 12. Bonus: exe 0x52A133, 24 on XTR-17 |
| before the int 32 and the height map text (`Data\HeightMaps\...` or `RandomHtMap_...`) | count, then per one-per-planet improvement its name and the number placed, finished or not | each one is also on a tile, on all test saves |
| one entry per building, by tile | int 1, improvement number, 32, shields done, cost, finished (0/1), x, y, the improvement number again, a text (`None`), tile bonus kind, tile multiplier (float) | cost equals the rules' `Cost`, is lower for an upgrade (Factory 36 of 70), and is 1 for a Thalan capital (rules: 0) |
| an upgrade in the queue | the same start, without a tile multiplier after the text; not finished | on `cap.sav` |

Tile bonus kinds (exe 0x47DB81): 1, 6, 9 research; 2, 7 food; 3, 8, 10 industry; 4 `MoraleBonus`; 5 `PrestigeBonus` (influence). The
multiplier counts only for that value of the building on the tile. Seen: × 4 for 6 and 8, × 2 for 1 to 5. Checked: industry (Earth 40 =
24 + 4 × 4 on `quick.sav`), morale (Toria, Iconia, Drengi), influence (Torus IV on `cap.sav`). Food: no finished farm on such a tile yet.

## Civs
Record + 16: 15 strings (name, short name, leader, home planet, home star, images, videos, race key), int, race, 2 ints,
trait text, 14 ints (colours and others), research advantage, then the treasury (confirmed, 3000).
The party name is at treasury + 0x4F2C. Offsets from the party name:

| Offset | Field | Status |
|---|---|---|
| −88 | social spending % | confirmed (30) |
| −84 | military spending % | confirmed (50) |
| −80 | research spending % | confirmed (34) |
| −76 | tax rate % | confirmed (33, 50) |
| −72 | production capacity % | confirmed (67, 80) |
| −12 | government: 0 Imperial, 1 Republic, 2 Democracy, 3 Federation | from the writer (exe 0x468DD5); 0 for every civilization on 15 saves |
| +0xBBCA | income total: tax of all colonies + other income (tourism) | treasury 3000 to 3063 on `turn2.sav` = 109 − 46 colony spending |
| +0xBC18 | short: technologies completed by own research | exe 0x4666D0 (+47918); 0 on turn 1, at most the known ones on 16 saves |
| +0xBC1C | short: turns of the longest research | exe 0x46687D (+47922) |
| +0xBC1E | text: the technology of that longest research, or empty | exe 0x4668A5 (+47924) |
| end of that text + 0x14 | text: empty, or a ship name (`Star Fury M1 52`) | inferred |
| end of the ship name + 0x08 | text: empty on turn 1, then a month (`Jan`) | inferred |
| end of the month + 0x0A | 38 bonuses from technologies and events | exe: added into the totals below |
| end of the month + 0xA2 | 38 ability bonuses, the total (0x4612E0): race + the list above + political party + starbases on resources | see below |

### Ability slots
The slot number is the `AbilityType` of the improvements in the save's rules, whose descriptions name it: 2 ship defense,
3 speed, 4 happiness, 5 population growth, 6 social production, 8 research, 9 influence, 11 diplomacy, 12 hit points,
13 repair, 14 sensors, 16 soldiering, 18 planet quality, 22 range, 25 creativity, 27 loyalty, 28 logistics,
29 miniaturization. The other names (0 economics, 1 weapons, 7 military production, 10 trade, 15 espionage,
17 interest rates, 19 trade routes, 23 luck, 24 courage) come from the element order in `RaceConfig.xml`
(github.com/StarControlGalCiv/GalCiv2StarControl): inferred.

## Colonies
| Offset | Field | Status |
|---|---|---|
| end of the record − 24 | terraforming buildings finished: Soil Enhancement, Habitat Improvement, Terraforming | exe 0x47DB07, 0x47F4DD; 2, 4, 1 and 3 on `cap.sav` |
| +0 | population, millions | confirmed (8000 = 8.0 billion) |
| +4 | approval % | confirmed (44 at 50% tax) |
| +12 | tax revenue, bc | value confirmed (31) |
| +16 | allocated spending, bc | value confirmed (5) |
| +24 | owner civ | inferred, 6/6 |
| +28 | planet id | inferred, 6/6 |
| +32 | production in use | inferred, see `FORMULAS.md` |
| +108 | research spending, bc | inferred: the only part of Earth's spending |

## AFMiningBases (after AsteroidFields, before Civs)
After the 16-byte name: int 0, the count, a second number (the same or higher; its meaning is unknown), then records. Offsets after the name string at record + 4:
| Offset | Field | Status |
|---|---|---|
| +4 | owner civ | 18/18 near a planet of that civ |
| +28, +32 | x, y (floats) | fits the mining formula 13/13 |
| +236, +240 | kind (4 industry), value | value = the module's in the rules |
| +244 | two texts: this module and the next | |
| end of the second text + 8 | planet it sends to | fits the mining formula 13/13 |

## Resources
Offsets after the name string at record + 4: +0 id, +4 owner (-1 none), +28 and +32 x, y, +236 type (1-5, `ResourceTypes`).
The type is checked on one resource: type 4, Happy Gas, gave the player +5 morale.

## Known technologies
In each Civs record, after the ability bonuses: the size in bytes (4 x the number of TechDefs), then one int per technology: -1 =
known (exe 0x46E840), else the research points so far. All 9 saves have exactly one such list per civilization.

After the list: sized records (your civilization has one list more), then the side chosen with Xeno Ethics: 0 good, 1 neutral, 2 evil,
3 not chosen (reader: exe 0x469B2F). All are 3 on 16 saves.

## Technologies (TechDefs, TechTrees)
Eight texts (internal name, name, icon, description, two groups, two more), then ints: number, 40, ten required technologies (-1 none),
cost, AI value, 152, 38 ability bonuses by slot, ethics (0 neutral, 1 evil, 2 good, 3 all), hidden, usable, `CanBeTraded`, `CanBeStolen`.
A civilization's copy in TechTrees has more: `WillingnessToTrade` (0 to 100, the same through a game), the inventor, two values, and 1 = can be sold when brokering is off.
Writer: exe 0x71D4C0.

## Component Defs
After the 16-byte name: int 0, size, count, then per ship component its name, its size in bytes, the number of fields, and each field as
two texts. `Tech_Requirement` is a technology's internal name. All 477 end exactly at their size.

## Starbases
A starbase is a record of the Ships section. It holds: the number of module types (98), the size in bytes, one int per module
(1 = installed), then the starbase's type.

## Ships
Every ship and starbase, from the end of its name. Checked on 15 saves:

| Offset | Field | Status |
|---|---|---|
| +0 | ship id | unique in each save |
| +4 | owner: the civilization's number | starbases and names fit |
| +28, +32 | position x, y (tile = position / 100) | floats |
| +288 | place in a planet's orbit, -1 = in space | 146/146 docked ships are at a planet of their owner |

## Relations
A Civs record starts with the civilization's number: its place in the list, but 26 for the Pirates. At 20032 bytes after the
research advantage text: 36 ints, the relation to each number (exe 0x46CF30). 0 Unknown, 1 At War, 2 Hostile, 3 Unfriendly, 4 Cool,
5 Neutral, 6 Warm, 7 Friendly, 8 Close, 9 Ally. War is 1 on both sides; the Pirates are at war with everyone.
0 = not met.

| Offset | Field | Status |
|---|---|---|
| end of the race text + 4 | super ability: 0 Super Diplomat, -1 none | exe 0x46D270: 0 picks the "Diplomat" texts |
| party name + 54 | ethics value, 0 evil to 100 good | 99 Altarian, 1 Drengin |
| party name + 58 | 1 = destroyed | 1 only for the Drengin on `republic.sav`, who have no colonies |
| last 144 bytes of the record | 36 ints: the turn of the last deal or declaration of war with each number | exe 0x46AEF2; never later than the turn |

## FOW Map
Your fog of war (exe 0x6D30A0). After the 16-byte name: int 0, size, two map sizes (60, 60), the sector size (15), 1 = everything is
visible, a count, and per sensor two ints (tile) and a float (radius). Then per sector: its size in bytes (0 = nothing explored), a
count, and per explored tile x, y and how many of your sensors reach it (distance <= radius). Every tile fits on 15 saves.

## ZOC Map
After the 16-byte name: int 0, size, two map sizes (60, 60), then per civilization a count and, per colony, two shorts (the
planet's tile = position / 100) and two floats: a value and a radius. 8/8 colonies are on their planet's tile.
The radius is the source's influence^0.75. The value is the civilization's total influence on that tile. Rules and checks:
"Planet influence" in `FORMULAS.md`. Starbases are sources too.

## ImprovementDB (rules)
After the 16-byte name: int 0, table size, id, record count, count, then the records: u32 size, u32 index, u32 field count
and the fields. Field: name (string), u32 length, u32 type, data. Type 8 = int, 11 = float, 15 = text of that length.
All 185 records end exactly at their size.

// Reads a Galactic Civilizations II: Twilight of the Arnor save. Layout: docs/SAVE_FORMAT.md.
(function (root) {
  'use strict';

  const VERSION = 'v2.21 Twilight of the Arnor';
  // The level of a relation is its place in this list (exe 0x46CF30, the names at 0x833B1C).
  const RELATIONS = ['Unknown', 'At War', 'Hostile', 'Unfriendly', 'Cool', 'Neutral', 'Warm', 'Friendly', 'Close', 'Ally'];
  const PIRATES = 26;
  const GOVERNMENTS = ['Imperial', 'Republic', 'Democracy', 'Federation'];
  const PARTIES = ['Industrialist', 'Universalists', 'Federalists', 'Populists', 'WarParty', 'Pacifists', 'Technologists', 'Mercantile'];
  // Difficulty value -> level, from galciv.fandom.com/wiki/Difficulty_level. Only 40 is matched with a game.
  const DIFFICULTIES = {
    15: 'Cakewalk', 20: 'Easy', 30: 'Simple', 40: 'Beginner', 50: 'Normal', 65: 'Challenging', 80: 'Tough',
    85: 'Painful', 95: 'Crippling', 100: 'Masochistic', 120: 'Obscene', 150: 'Suicidal',
  };
  // The side of a civilization (+70128); None = not chosen yet.
  const ETHICS = ['Good', 'Neutral', 'Evil', 'None'];
  const ABILITY_COUNT = 38;
  // Slot -> name, only for the slots matched in docs/SAVE_FORMAT.md.
  const ABILITY_NAMES = {
    0: 'Economics', 1: 'Weapons', 2: 'Defense', 3: 'Speed', 4: 'Morale',
    5: 'Population growth', 6: 'Social production', 7: 'Military production', 8: 'Research',
    9: 'Influence', 10: 'Trade', 11: 'Diplomacy', 12: 'Hit points', 13: 'Repair', 14: 'Sensors',
    15: 'Espionage', 16: 'Soldiering', 17: 'Interest rates', 18: 'Planet quality', 19: 'Trade routes',
    22: 'Range', 23: 'Luck', 24: 'Courage', 25: 'Creativity', 27: 'Loyalty', 28: 'Logistics',
    29: 'Miniaturization',
  };

  function parse(buffer) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    // Every byte the parser reads is marked in `seen`, so tools/diff.js can report changes in bytes it doesn't read.
    const seen = new Uint8Array(bytes.length);
    const mark = (o, n) => { seen.fill(1, o, o + n); return o; };
    const u16 = o => view.getUint16(mark(o, 2), true);
    const u32 = o => view.getUint32(mark(o, 4), true);
    const i32 = o => view.getInt32(mark(o, 4), true);
    const f32 = o => view.getFloat32(mark(o, 4), true);
    const check = (ok, text) => { if (!ok) throw new Error(text); };
    const percent = (v, text) => { check(v >= 0 && v <= 100, `${text} is ${v}, not a percentage`); return v; };
    const latin1 = new TextDecoder('latin1');

    function str(o) {
      const length = u32(o);
      if (length > 100000 || o + 4 + length > bytes.length) throw new Error('Bad string length at 0x' + o.toString(16));
      mark(o + 4, length);
      return { value: latin1.decode(bytes.subarray(o + 4, o + 4 + length)), end: o + 4 + length };
    }

    // A section starts with its name, padded with zeros to 16 bytes.
    function find(name, from) {
      outer: for (let o = from; o + 24 <= bytes.length; o++) {
        for (let k = 0; k < 16; k++) if (bytes[o + k] !== (k < name.length ? name.charCodeAt(k) : 0)) continue outer;
        return o;
      }
      throw new Error('Section not found: ' + name);
    }

    // Section: name[16], int 0, record count, then per record its size and its bytes.
    function records(name, from, next) {
      const start = find(name, from), count = u32(start + 20), list = [];
      let p = start + 24;
      for (let k = 0; k < count; k++) {
        const size = u32(p);
        if (p + 4 + size > bytes.length) throw new Error(name + ' record ' + k + ' passes the end of the file');
        list.push({ start: p + 4, size });
        p += 4 + size;
      }
      if (find(next, p) !== p) throw new Error(name + ' does not end at ' + next);
      return { list, end: p };
    }

    // Mining bases on asteroid fields: the count, then a second number that can be higher.
    function miningRecords(from) {
      const start = find('AFMiningBases', from), count = u32(start + 20), list = [];
      let p = start + 28;
      for (let k = 0; k < count; k++) {
        const size = u32(p);
        if (p + 4 + size > bytes.length) throw new Error('AFMiningBases record ' + k + ' passes the end of the file');
        list.push({ start: p + 4, size });
        p += 4 + size;
      }
      if (find('Civs', p) !== p) throw new Error('AFMiningBases does not end at Civs');
      return list;
    }

    // Rules table: records of named fields, type 8 = int, 11 = float, 15 = text.
    function rules(name) {
      const start = find(name, 0), count = u32(start + 28), table = [];
      let p = start + 36;
      for (let k = 0; k < count; k++) {
        const end = p + 4 + u32(p), fields = u32(p + 8), row = {};
        p += 12;
        for (let n = 0; n < fields; n++) {
          const key = str(p), length = u32(key.end), type = u32(key.end + 4), at = key.end + 8;
          if (type === 15) { row[key.value] = latin1.decode(bytes.subarray(at, at + length)); p = at + length; }
          else if (type === 8 || type === 11) { row[key.value] = type === 8 ? i32(at) : f32(at); p = at + 4; }
          else throw new Error(`${name} record ${k}: field ${key.value} has unknown type ${type}`);
        }
        if (p !== end) throw new Error(`${name} record ${k} ends at 0x${p.toString(16)}, not 0x${end.toString(16)}`);
        table.push(row);
      }
      return table;
    }

    // Records at p, each a size and its bytes.
    function chain(p, count, name) {
      const list = [];
      for (let k = 0; k < count; k++) {
        const size = u32(p);
        check(p + 4 + size <= bytes.length, `${name} record ${k} passes the end of the file`);
        list.push({ start: p + 4, size });
        p += 4 + size;
      }
      return { list, end: p };
    }
    function texts(o, count) {
      const list = [];
      for (let k = 0; k < count; k++) { const s = str(o); list.push(s.value); o = s.end; }
      return { list, end: o };
    }

    // A technology after its eight texts: number, 40, ten required technologies, cost, AI value, 152, 38 ability bonuses, ethics
    // (0 neutral, 1 evil, 2 good, 3 all), hidden, usable, CanBeTraded, CanBeStolen (writer: exe 0x71D4C0).
    function techFields(t, number) {
      const at = k => i32(t.end + 4 * k), flag = k => { check(at(k) === 0 || at(k) === 1, `Technology ${t.list[0]}: field ${k} is ${at(k)}, not 0 or 1`); return at(k) === 1; };
      check(at(1) === 40 && at(14) === 152 && at(53) >= 0 && at(53) <= 3, `Technology ${t.list[0]} has an unexpected layout`);
      const bonuses = Array.from({ length: ABILITY_COUNT }, (_, k) => at(15 + k));
      check(bonuses.every(v => Math.abs(v) <= 1000), `Technology ${t.list[0]}: a bonus is out of range`);
      const requires = Array.from({ length: 10 }, (_, k) => at(2 + k)).filter(v => v !== -1);
      check(requires.every(v => v >= 0 && v < 10000), `Technology ${t.list[0]}: a required technology is out of range`);
      check((at(13) >= 0 || !flag(56)) && at(13) <= 1000, `Technology ${t.list[0]}: AI value is ${at(13)}`);
      return { number, requires, aiValue: at(13), description: t.list[3], group: t.list[4], mainGroup: t.list[5], bonuses, ethics: at(53), hidden: flag(54), usable: flag(55), canBeTraded: flag(56) };
    }
    const techStart = find('TechDefs', 0);
    const techs = chain(techStart + 24, u32(techStart + 20), 'TechDefs').list.map((r, k) => {
      const t = texts(r.start, 8);
      check(t.end + 236 === r.start + r.size && i32(t.end) === k, `Technology ${k} has an unexpected layout`);
      return { ...techFields(t, k), internalName: t.list[0], name: t.list[1] || t.list[0] };
    });
    // One tree per civilization, in the order of the Civs section: label, int 0, count, technologies.
    const treeStart = find('TechTrees', 0);
    const techTrees = chain(treeStart + 24, u32(treeStart + 20), 'TechTrees').list.map(r => {
      const label = str(r.start), tree = chain(label.end + 8, u32(label.end + 4), label.value);
      check(tree.end === r.start + r.size, label.value + ' does not end at its size');
      // The civilization's own copy of each technology: after the fields of techFields, its willingness, inventor, two values and canBeBrokered.
      const copies = tree.list.map(x => {
        const t = texts(x.start, 8), number = i32(t.end), last = i32(x.start + x.size - 4), willingness = i32(x.start + x.size - 20);
        check(t.end + 252 === x.start + x.size && techs[number] && techs[number].internalName === t.list[0], `${label.value}: ${t.list[0]} has an unexpected layout`);
        check(last === 0 || last === 1, `${label.value}: ${t.list[0]} has an unexpected last field`);
        check(willingness >= 0 && willingness <= 100, `${label.value}: ${t.list[0]} has willingness ${willingness}`);
        return { ...techFields(t, number), willingness, internalName: t.list[0], name: t.list[1] || t.list[0], canBeBrokered: last === 1 };
      });
      return { label: label.value, copies, techs: copies.map(t => t.internalName), names: tree.list.map(t => texts(t.start, 2).list[1]) };
    });

    const typeStart = find('ResourceTypes', 0);
    const resourceTypes = chain(typeStart + 24, u32(typeStart + 20), 'ResourceTypes').list.map(r => {
      const t = texts(r.start + 4, 5);
      return { id: i32(r.start), name: t.list[3], description: t.list[0] };
    });

    // Modules: five texts with an int before the last one, then 64 ints.
    const moduleStart = find('SBmodules', 0);
    const starbaseModules = chain(moduleStart + 24, u32(moduleStart + 20), 'SBmodules').list.map((r, k) => {
      const t = texts(r.start, 4), kind = str(t.end + 4), at = n => kind.end + 4 * n;
      check(at(64) === r.start + r.size, `Starbase module ${t.list[0]} has an unexpected size`);
      check(i32(at(2)) === k, `Starbase module ${t.list[0]} has the number ${i32(at(2))}, not ${k}`);
      const tech = techs[i32(at(5))], needs = i32(at(15));
      check(tech, `Starbase module ${t.list[0]} needs an unknown technology`);
      return { name: t.list[0], internalName: t.list[1], kind: kind.value, type: i32(at(1)), number: k, tech: tech.internalName, techName: tech.name, techNumber: i32(at(5)), needs,
        value: i32(at(55)), attack: { massDriver: f32(at(58)), beam: f32(at(59)), missile: f32(at(60)) },
        defense: { armor: f32(at(61)), shields: f32(at(62)), pointDefense: f32(at(63)) } };
    });

    // Ship components: size, count, then per component its name, its size in bytes, the number of fields, and each field as two texts.
    const componentStart = find('Component Defs', 0), shipComponents = [], techNames = new Set(techs.map(t => t.internalName));
    let componentAt = componentStart + 28;
    for (let n = u32(componentStart + 24); n > 0; n--) {
      const name = str(componentAt), end = name.end + 4 + u32(name.end), row = { name: name.value };
      let p = name.end + 8;
      for (let k = u32(name.end + 4); k > 0; k--) { const t = texts(p, 2); row[t.list[0]] = t.list[1]; p = t.end; }
      check(p === end, `Ship component ${name.value} does not end at its size`);
      const tech = row.Tech_Requirement;
      check(!tech || tech === 'ImpossibleTech' || techNames.has(tech), `Ship component ${name.value} needs an unknown technology`);
      shipComponents.push(row);
      componentAt = p;
    }
    check(componentAt === componentStart + 24 + u32(componentStart + 20), 'The ship components do not end at their size');

    const improvements = rules('ImprovementDB');
    const improvementNames = new Set(improvements.map(r => r.S_InternalName));
    const game = find('Game', 0);
    const planetsAt = find('Planets', game);
    let version = null;
    for (let o = game; o < planetsAt && !version; o++) {
      if (bytes[o] !== 0x76 || bytes[o + 1] < 0x30 || bytes[o + 1] > 0x39 || bytes[o + 2] !== 0x2E) continue;
      const length = view.getUint32(o - 4, true);
      if (length > 100) continue;
      const text = latin1.decode(bytes.subarray(o, o + length));
      if (text.endsWith('Twilight of the Arnor')) { version = text; mark(o - 4, 4 + length); }
    }
    check(version === VERSION, `The save is from "${version}"; the parser is checked only on "${VERSION}"`);

    const turn = i32(game + 0x64), options = gameOptions(game);
    check(turn >= 0 && turn < 10000, `The turn is ${turn}`);

    // The game options, after the fields at the start of the section (writer: exe 0x4E6590). Every block has its size before it.
    function gameOptions(start) {
      let p = start + 0x88;
      const ints = n => { p += 4 * n; return i32(p - 4); };
      const block = (size, times = 1) => { check(u32(p) === size, `Game: a block has ${u32(p)} bytes, not ${size}`); p += 4 + size * times; };
      const numbers = () => { const n = u32(p); check(n < 10000, 'Game: a list is too long'); p += 4 + 4 * n; };
      const text = () => { p = str(p).end; };
      const named = () => { const n = u32(p); check(n < 10000, 'Game: a list is too long'); p += 4; for (let k = 0; k < n; k++) { text(); p += 12; } };
      const flag = (v, name) => { check(v === 0 || v === 1, `The game option ${name} is ${v}, not 0 or 1`); return v === 1; };
      block(1936, 2);
      check(i32(p + 12) === techs.length, 'Game: the number of technologies does not fit the rules');
      ints(10); block(7040); numbers(); numbers(); block(4000); block(200); ints(2); block(24);
      const noBrokering = flag(ints(5), 'DisableTechBrokering');
      text(); ints(2); block(152); text(); ints(2); named(); named(); text(); text(); ints(3); text(); ints(1);
      check(u32(p) === 28, 'Game: the options have an unexpected size');
      return { noBrokering, noTechTrading: flag(i32(p + 4), 'DisableTechTrading'), superAbilities: flag(i32(p + 16), 'SuperAbilities') };
    }

    // After two map sizes, per civilization: a count, then the tile, value and radius of each colony.
    const influenceMap = [], zoc = find('ZOC Map', game), zocEnd = zoc + 24 + u32(zoc + 20);
    for (let o = zoc + 32, owner = 0; o < zocEnd; owner++) {
      const count = u32(o);
      o += 4;
      check(o + 12 * count <= zocEnd, 'The influence map passes its end');
      for (let k = 0; k < count; k++, o += 12) {
        influenceMap.push({ owner, tileX: u16(o), tileY: u16(o + 2), value: f32(o + 4), radius: f32(o + 8) });
      }
    }
    // Fog of war: two map sizes, the sector size, 1 = everything is visible, your sensors (tile and radius), then per sector its size in
    // bytes (0 = nothing explored), a count, and per explored tile: x, y, how many of your sensors reach it.
    const fogAt = find('FOW Map', game), fogEnd = fogAt + 24 + u32(fogAt + 20), sensors = [], visible = new Set(), allVisible = u32(fogAt + 36) !== 0;
    if (!allVisible) {
      let o = fogAt + 44;
      for (let n = u32(fogAt + 40); n > 0; n--, o += 12) { check(o + 12 <= fogEnd, 'The fog map passes its end'); sensors.push({ x: i32(o), y: i32(o + 4), radius: f32(o + 8) }); }
      while (o < fogEnd) {
        const size = u32(o), count = size ? u32(o + 4) : 0;
        check(!size || size === 4 + 12 * count, 'A sector of the fog map has an unexpected size');
        o += size ? 8 : 4;
        check(o + 12 * count <= fogEnd, 'The fog map passes its end');
        for (let k = 0; k < count; k++, o += 12) {
          const x = i32(o), y = i32(o + 4), seenBy = i32(o + 8);
          check(seenBy === sensors.filter(q => Math.hypot(q.x - x, q.y - y) <= q.radius).length, `The fog map doesn't fit your sensors at ${x}, ${y}`);
          if (seenBy) visible.add(x + ',' + y);
        }
      }
      check(o === fogEnd, 'The fog map does not end at its size');
    }
    const planetSection = records('Planets', game, 'Stars');
    const starSection = records('Stars', planetSection.end, 'Anomalies');
    const civSection = records('Civs', starSection.end, 'Colonies');
    const colonySection = records('Colonies', civSection.end, 'RallyPoints');
    const shipSection = records('Ships', colonySection.end, 'Fleets');

    // An owned planet's one-per-planet improvements: a count, then name and number placed, finished or not. The list ends at the int 32
    // before the height map's text; a number built can also look like a count, so the longest list is the real one.
    const tryStr = (o, end) => {
      const n = o + 4 <= end ? view.getUint32(o, true) : 0;
      return n > 0 && n < 100 && o + 4 + n <= end ? { value: latin1.decode(bytes.subarray(o + 4, o + 4 + n)), end: o + 4 + n } : null;
    };
    function built(r, planet) {
      const end = r.start + r.size;
      let stop = end;
      do {
        stop--;
        check(stop > r.start, planet + ' has no height map');
        const s = tryStr(stop + 4, end);
        if (view.getUint32(Math.min(stop, end - 4), true) === 32 && s && /^(Data\\HeightMaps\\|RandomHtMap_)/.test(s.value)) break;
      } while (true);
      let found = null;
      for (let o = stop - 4; o > r.start; o--) {
        const count = view.getUint32(o, true), list = {};
        if (!count || count > 100) continue;
        let p = o + 4, k = 0;
        for (; k < count; k++) {
          const s = tryStr(p, stop);
          if (!s || (s.value !== 'None' && !improvementNames.has(s.value))) break;
          list[s.value] = view.getUint32(s.end, true);
          p = s.end + 4;
        }
        if (k === count && p === stop) found = { o, list };
      }
      check(found, planet + ' has no list of improvements');
      mark(found.o, stop - found.o);
      return found.list;
    }

    // Buildings by tile: int 1, improvement number, 32, shields done, cost, finished, x, y, the number again, a text,
    // the tile's bonus kind and multiplier. An upgrade's cost is lower than the rules' cost.
    function tiles(r, planet, special) {
      const list = [], end = r.start + r.size;
      for (let o = r.start; o < end - 48; o++) {
        if (view.getInt32(o, true) !== 1 || view.getInt32(o + 8, true) !== 32) continue;
        const at = n => view.getInt32(o + 4 * n, true), rule = improvements[at(1)];
        if (!rule || at(8) !== at(1) || at(3) < 0 || at(4) < 0 || at(4) > 10000 || (at(5) !== 0 && at(5) !== 1)) continue;
        const text = tryStr(o + 36, end);
        if (!text || text.end + 8 > end) continue;
        // An upgrade that waits in the queue has the same start, but no tile bonus after it.
        const factor = view.getFloat32(text.end + 4, true);
        if (at(5) === 0 && !(factor >= 1 && factor <= 20)) continue;
        list.push({ name: rule.S_InternalName, rule: at(1), done: at(3), cost: at(4), finished: at(5) === 1, x: at(6), y: at(7),
          bonusKind: view.getInt32(text.end, true), multiplier: view.getFloat32(text.end + 4, true) });
        mark(o, text.end + 8 - o);
        o = text.end + 7;
      }
      for (const t of list) check(t.multiplier >= 1 && t.multiplier <= 20, `${planet}: a tile bonus is out of range`);
      for (const [name, count] of Object.entries(special)) check(!count || list.some(t => t.name === name), `${planet}: ${name} is on no tile`);
      return list;
    }

    const planets = planetSection.list.map(r => {
      const name = str(r.start + 4), e = name.end;
      const copy = str(str(e + 236).end), baseQuality = i32(copy.end + 12), ownInfluence = i32(copy.end + 16), qualityBonus = i32(copy.end + 324);
      check(baseQuality >= 0 && baseQuality <= 100, `${name.value}: the planet quality is out of range`);
      check(i32(copy.end + 20) === 144 && i32(copy.end + 168) === 144 && Math.abs(qualityBonus) <= 1000, `${name.value}: the planet quality bonus is out of range`);
      check(ownInfluence >= 0 && ownInfluence <= 200, `${name.value}: the planet's influence is out of range`);
      const productionBonus = i32(copy.end + 332), researchBonus = i32(copy.end + 348);
      check(Math.abs(productionBonus) <= 1000 && Math.abs(researchBonus) <= 1000, `${name.value}: a planet bonus is out of range`);
      const owned = i32(e + 4) >= 0, special = owned ? built(r, name.value) : {};
      return { name: name.value, id: i32(e), owner: i32(e + 4), x: f32(e + 28), y: f32(e + 32), quality: baseQuality, baseQuality, ownInfluence, qualityBonus, productionBonus, researchBonus, terraformed: 0, improvements: special,
        tiles: owned ? tiles(r, name.value, special) : [] };
    });
    const stars = starSection.list.map(r => ({ name: str(r.start + 4).value }));

    const civs = civSection.list.map((r, id) => {
      let p = r.start + 16;
      const text = [];
      for (let k = 0; k < 15; k++) { const s = str(p); text.push(s.value); p = s.end; }
      const race = str(p + 4), traits = str(race.end + 8), advantage = str(traits.end + 56);
      const money = advantage.end, party = money + 0x4F2C;
      const abilities = [];
      const news = str(party + 0xBC1E);
      check(!news.value || techTrees[id].names.includes(news.value), `${text[0]}: "${news.value}" is not a technology`);
      // Technologies completed by own research (exe: civilization +47918, raised only for the technology in research).
      const researched = view.getInt16(party + 0xBC1E - 6, true);
      const shipName = str(news.end + 0x14);
      const month = str(shipName.end + 8);
      check(month.value.length <= 10, `${text[0]}: unexpected text before the abilities`);
      for (let k = 0; k < ABILITY_COUNT; k++) abilities.push(i32(month.end + 0xA2 + 4 * k));
      const earned = abilities.map((v, k) => i32(month.end + 0x0A + 4 * k));
      check([...abilities, ...earned].every(v => Math.abs(v) <= 1000), `${text[0]}: an ability value is out of range`);
      // One int per technology after its size in bytes: -1 = known, else the research points so far.
      const known = [], size = 4 * techs.length, lists = [];
      for (let o = month.end; o < r.start + r.size - size - 4; o++) if (view.getUint32(o, true) === size && view.getInt32(o + 4, true) === -1) lists.push(o);
      check(lists.length === 1, `${text[0]}: ${lists.length} lists of known technologies`);
      mark(lists[0], 4);
      for (let k = 0; k < techs.length; k++) if (i32(lists[0] + 4 + 4 * k) === -1) known.push(k);
      // The side chosen with Xeno Ethics (+70128), after the lists that follow the known technologies (reader: exe 0x469B2F to 0x46A04A).
      const recordEnd = r.start + r.size;
      let q = lists[0] + 4 + size;
      const sized = n => { for (; n > 0; n--) { q += 4 + u32(q); check(q < recordEnd, `${text[0]}: a list passes the end of the record`); } };
      const counted = () => { q += 4; sized(u32(q - 4)); };
      counted();
      if (id === 0) counted();
      counted(); counted(); counted(); sized(1);
      q += 4 + u32(q);
      check(q + 4 < recordEnd, `${text[0]}: a list passes the end of the record`);
      const ethicsSide = ETHICS[i32(q)];
      check(ethicsSide, `${text[0]}: ethics ${i32(q)} is out of range`);
      // The last field: the turn of the last talk with each civilization (+70888).
      check(u32(recordEnd - 148) === 144, `${text[0]}: the record does not end with the turns of the last talks`);
      const lastTalk = Array.from({ length: 36 }, (_, k) => i32(recordEnd - 144 + 4 * k));
      check(lastTalk.every(v => v >= 0 && v <= turn), `${text[0]}: a talk is later than the turn ${turn}`);
      const superAbility = i32(race.end + 4), dead = i32(party + 58);
      check(u32(party - 4) === 50 && (dead === 0 || dead === 1), `${text[0]}: "destroyed" is ${dead}, not 0 or 1`);
      const ethicsValue = i32(party + 54);
      check(ethicsValue >= 0 && ethicsValue <= 100, `${text[0]}: the ethics value is ${ethicsValue}`);
      check(researched >= 0 && researched <= known.length, `${text[0]}: ${researched} researched technologies of ${known.length} known`);
      let end = party;
      while (bytes[end]) end++;
      const partyName = latin1.decode(bytes.subarray(mark(party, end - party), end));
      check(PARTIES.includes(partyName), `${text[0]}: "${partyName}" is not a political party`);
      const sliders = i32(party - 88) + i32(party - 84) + i32(party - 80);
      check(sliders >= 97 && sliders <= 100, `${text[0]}: the spending sliders add up to ${sliders}`);
      const number = i32(r.start), relations = Array.from({ length: 36 }, (_, k) => i32(money + 20032 + 4 * k));
      check(number === id || number === PIRATES, `${text[0]} has the number ${number}`);
      check(relations.every(v => v >= 0 && v < RELATIONS.length), `${text[0]}: a relation is out of range`);
      const government = GOVERNMENTS[i32(party - 12)];
      check(government, `${text[0]}: government ${i32(party - 12)} is out of range`);
      return {
        id, number, relations, name: text[0], shortName: text[1], leader: text[2], homePlanet: text[3], homeStar: text[4],
        race: race.value, traits: traits.value, researchAdvantage: advantage.value,
        treasury: i32(money),
        social: i32(party - 88), military: i32(party - 84), research: i32(party - 80),
        taxRate: percent(i32(party - 76), 'Tax rate'), capacity: percent(i32(party - 72), 'Capacity'),
        incomeTotal: i32(party + 0xBBCA), party: partyName, government, governmentLevel: i32(party - 12), abilities, earned, known, researched,
        ethicsSide, ethicsValue, lastTalk, superAbility, dead: dead === 1,
      };
    });

    const colonies = colonySection.list.map(r => ({
      population: i32(r.start), approval: i32(r.start + 4), taxRevenue: i32(r.start + 12), spending: i32(r.start + 16),
      production: i32(r.start + 32), researchSpending: i32(r.start + 108),
      owner: i32(r.start + 24), planet: i32(r.start + 28),
      terraformed: i32(r.start + r.size - 24), last: i32(r.start + r.size - 20),
    }));
    for (const c of colonies) {
      const planet = planets.find(p => p.id === c.planet);
      check(planet && planet.owner === c.owner && civs[c.owner], `A colony on planet ${c.planet} doesn't match its planet's owner`);
      check(planet.improvements.CapitalCity || planet.improvements.InitialColony, planet.name + ' has no capital or colony building');
      percent(c.approval, planet.name + ' approval');
      check(c.last === 16 && c.terraformed >= 0 && c.terraformed <= 100, planet.name + ': the count of terraformed tiles is out of range');
      // The class the game shows (exe 0x528190).
      planet.terraformed = c.terraformed;
      planet.quality = Math.floor(planet.baseQuality * (100 + Math.max(-99, planet.qualityBonus + civs[c.owner].abilities[18])) / 100) + c.terraformed;
    }
    const resources = records('Resources', planetSection.end, 'AscensionCrystals').list.map(r => {
      const e = str(r.start + 4).end, type = i32(e + 236);
      check(resourceTypes.some(t => t.id === type), `Resource ${i32(e)}: ${type} is not a resource type`);
      return { id: i32(e), owner: i32(e + 4), x: f32(e + 28), y: f32(e + 32), type };
    });
    const miningBases = miningRecords(starSection.end).map(r => {
      const name = str(r.start + 4), e = name.end, next = str(str(e + 244).end);
      const base = { name: name.value, owner: i32(e + 4), x: f32(e + 28), y: f32(e + 32), kind: i32(e + 236), value: i32(e + 240), planet: i32(next.end + 8) };
      check(civs[base.owner] && base.kind >= 0 && base.kind <= 10 && base.value > 0 && base.value <= 200, `${base.name} is out of range`);
      check(base.planet === -1 || planets.some(p => p.id === base.planet), `${base.name} sends to planet ${base.planet}, which doesn't exist`);
      return base;
    });
    check(techTrees.length === civs.length, `${techTrees.length} technology trees for ${civs.length} civilizations`);
    civs.forEach((c, k) => check(techTrees[k].label.endsWith('_' + c.name), `${techTrees[k].label} is not the tree of ${c.name}`));
    const ships = shipSection.list.map(r => {
      const name = str(r.start + 4), e = name.end;
      const ship = { name: name.value, id: i32(e), owner: i32(e + 4), x: f32(e + 28), y: f32(e + 32), docked: i32(e + 288) >= 0, starbase: false };
      check(civs.some(c => c.number === ship.owner), `${ship.name} has an unknown owner`);
      check(!ship.docked || planets.some(p => p.x === ship.x && p.y === ship.y && p.owner === ship.owner), `${ship.name} is docked, but not at a planet of its owner`);
      return ship;
    });
    // A starbase is a ship record with a list of its modules: count, size in bytes, one int per module; the starbase's type follows.
    const starbases = shipSection.list.flatMap((r, number) => {
      const name = str(r.start + 4), e = name.end, n = starbaseModules.length, lists = [];
      for (let o = e; o + 12 + 4 * n <= r.start + r.size; o++) if (view.getUint32(o, true) === n && view.getUint32(o + 4, true) === 4 * n) lists.push(o);
      if (!lists.length) return [];
      check(lists.length === 1, `${name.value} has ${lists.length} lists of modules`);
      const o = lists[0], counts = starbaseModules.map((m, k) => i32(o + 8 + 4 * k));
      const base = { name: name.value, owner: i32(e + 4), type: i32(o + 8 + 4 * n), modules: counts.flatMap((c, k) => c ? [k] : []) };
      check(counts.every(c => c === 0 || c === 1) && base.type >= 0 && base.type <= 5 && civs[base.owner], `${name.value} is out of range`);
      ships[number].starbase = true;
      return [base];
    });

    const raw = { bytes, seen, sections: { Planets: planetSection.list, Stars: starSection.list, Civs: civSection.list,
      Colonies: colonySection.list, Ships: shipSection.list } };
    const difficultyValue = i32(game + 0x74);
    check(DIFFICULTIES[difficultyValue], `${difficultyValue} is not a known difficulty`);
    const difficulty = { value: difficultyValue, level: DIFFICULTIES[difficultyValue] };
    return { version, year: i32(game + 0x5C + 16), turn, options, difficulty, influenceMap, sensors, visible, allVisible, planets, stars, civs, colonies, ships, improvements,
      techs, techTrees, resourceTypes, resources, miningBases, starbaseModules, shipComponents, starbases, raw };
  }

  const api = { parse, DIFFICULTIES, ABILITY_NAMES, RELATIONS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GC2Save = api;
})(typeof self !== 'undefined' ? self : this);

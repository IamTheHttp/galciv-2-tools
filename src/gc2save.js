// Reads a Galactic Civilizations II: Twilight of the Arnor save. Layout: docs/SAVE_FORMAT.md.
(function (root) {
  'use strict';

  const VERSION = 'v2.21 Twilight of the Arnor';
  const PARTIES = ['Industrialist', 'Universalists', 'Federalists', 'Populists', 'WarParty', 'Pacifists', 'Technologists', 'Mercantile'];
  // Difficulty value -> level, from galciv.fandom.com/wiki/Difficulty_level. Only 40 is matched with a game.
  const DIFFICULTIES = {
    15: 'Cakewalk', 20: 'Easy', 30: 'Simple', 40: 'Beginner', 50: 'Normal', 65: 'Challenging', 80: 'Tough',
    85: 'Painful', 95: 'Crippling', 100: 'Masochistic', 120: 'Obscene', 150: 'Suicidal',
  };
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

    const techStart = find('TechDefs', 0);
    const techs = chain(techStart + 24, u32(techStart + 20), 'TechDefs').list.map((r, k) => {
      const t = texts(r.start, 8);
      check(t.end + 236 === r.start + r.size && i32(t.end) === k, `Technology ${k} has an unexpected layout`);
      return { internalName: t.list[0], name: t.list[1] };
    });
    // One tree per civilization, in the order of the Civs section: label, int 0, count, technologies.
    const treeStart = find('TechTrees', 0);
    const techTrees = chain(treeStart + 24, u32(treeStart + 20), 'TechTrees').list.map(r => {
      const label = str(r.start), tree = chain(label.end + 8, u32(label.end + 4), label.value);
      check(tree.end === r.start + r.size, label.value + ' does not end at its size');
      return { label: label.value, techs: tree.list.map(t => str(t.start).value) };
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
      return { name: t.list[0], internalName: t.list[1], kind: kind.value, tech: tech.internalName, techName: tech.name, needs,
        value: i32(at(55)), attack: { massDriver: f32(at(58)), beam: f32(at(59)), missile: f32(at(60)) },
        defense: { armor: f32(at(61)), shields: f32(at(62)), pointDefense: f32(at(63)) } };
    });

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

    // One entry per home planet: int 1, sector x, sector y, two floats. An entry with int 0 ends the list.
    const influenceMap = [];
    for (let o = find('ZOC Map', game) + 32; u32(o) === 1; o += 16) {
      influenceMap.push({ sectorX: u16(o + 4), sectorY: u16(o + 6), value: f32(o + 8), radius: f32(o + 12) });
    }
    const planetSection = records('Planets', game, 'Stars');
    const starSection = records('Stars', planetSection.end, 'Anomalies');
    const civSection = records('Civs', starSection.end, 'Colonies');
    const colonySection = records('Colonies', civSection.end, 'RallyPoints');
    const shipSection = records('Ships', colonySection.end, 'Fleets');

    // A planet's improvements follow the last text 'Testing123' in its record: a count, then name and number built. 0 = not built.
    function built(r) {
      const tag = 'Testing123';
      for (let o = r.start + r.size - tag.length - 4; o >= r.start; o--) {
        let k = 0;
        while (k < tag.length && bytes[o + k] === tag.charCodeAt(k)) k++;
        if (k < tag.length) continue;
        const list = {};
        let p = o + tag.length + 4;
        for (let n = u32(p - 4); n > 0; n--) { const s = str(p); list[s.value] = u32(s.end); p = s.end + 4;
          check(s.value === 'None' || improvementNames.has(s.value), 'Unknown improvement on a planet: ' + s.value);
        }
        return list;
      }
      return {};
    }

    const planets = planetSection.list.map(r => {
      const name = str(r.start + 4), e = name.end;
      return { name: name.value, id: i32(e), owner: i32(e + 4), x: f32(e + 28), y: f32(e + 32), improvements: built(r) };
    });
    const stars = starSection.list.map(r => ({ name: str(r.start + 4).value }));

    const civs = civSection.list.map((r, id) => {
      let p = r.start + 16;
      const text = [];
      for (let k = 0; k < 15; k++) { const s = str(p); text.push(s.value); p = s.end; }
      const race = str(p + 4), traits = str(race.end + 8), advantage = str(traits.end + 56);
      const money = advantage.end, party = money + 0x4F2C;
      const abilities = [];
      for (let k = 0; k < ABILITY_COUNT; k++) abilities.push(i32(party + 0xBCE8 + 4 * k));
      let end = party;
      while (bytes[end]) end++;
      const partyName = latin1.decode(bytes.subarray(mark(party, end - party), end));
      check(PARTIES.includes(partyName), `${text[0]}: "${partyName}" is not a political party`);
      const sliders = i32(party - 88) + i32(party - 84) + i32(party - 80);
      check(sliders >= 97 && sliders <= 100, `${text[0]}: the spending sliders add up to ${sliders}`);
      return {
        id, name: text[0], shortName: text[1], leader: text[2], homePlanet: text[3], homeStar: text[4],
        race: race.value, traits: traits.value, researchAdvantage: advantage.value,
        treasury: i32(money),
        social: i32(party - 88), military: i32(party - 84), research: i32(party - 80),
        taxRate: percent(i32(party - 76), 'Tax rate'), capacity: percent(i32(party - 72), 'Capacity'),
        incomeTotal: i32(party + 0xBBCA), party: partyName, abilities,
      };
    });

    const colonies = colonySection.list.map(r => ({
      population: i32(r.start), approval: i32(r.start + 4), taxRevenue: i32(r.start + 12), spending: i32(r.start + 16),
      production: i32(r.start + 32), researchSpending: i32(r.start + 108),
      owner: i32(r.start + 24), planet: i32(r.start + 28),
    }));
    for (const c of colonies) {
      const planet = planets.find(p => p.id === c.planet);
      check(planet && planet.owner === c.owner && civs[c.owner], `A colony on planet ${c.planet} doesn't match its planet's owner`);
      check(planet.improvements.CapitalCity || planet.improvements.InitialColony, planet.name + ' has no capital or colony building');
      percent(c.approval, planet.name + ' approval');
    }
    const resources = records('Resources', planetSection.end, 'AscensionCrystals').list.map(r => {
      const e = str(r.start + 4).end;
      return { id: i32(e), owner: i32(e + 4), x: f32(e + 28), y: f32(e + 32) };
    });
    check(techTrees.length === civs.length, `${techTrees.length} technology trees for ${civs.length} civilizations`);
    civs.forEach((c, k) => check(techTrees[k].label.endsWith('_' + c.name), `${techTrees[k].label} is not the tree of ${c.name}`));
    const ships = shipSection.list.map(r => ({ name: str(r.start + 4).value }));

    const raw = { bytes, seen, sections: { Planets: planetSection.list, Stars: starSection.list, Civs: civSection.list,
      Colonies: colonySection.list, Ships: shipSection.list } };
    const difficultyValue = i32(game + 0x74);
    check(DIFFICULTIES[difficultyValue], `${difficultyValue} is not a known difficulty`);
    const difficulty = { value: difficultyValue, level: DIFFICULTIES[difficultyValue] };
    return { version, year: i32(game + 0x5C + 16), difficulty, influenceMap, planets, stars, civs, colonies, ships, improvements,
      techs, techTrees, resourceTypes, resources, starbaseModules, raw };
  }

  const api = { parse, ABILITY_NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GC2Save = api;
})(typeof self !== 'undefined' ? self : this);

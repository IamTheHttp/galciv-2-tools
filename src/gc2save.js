// Reads a Galactic Civilizations II: Twilight of the Arnor save. Layout: docs/SAVE_FORMAT.md.
(function (root) {
  'use strict';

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
    const u32 = o => view.getUint32(o, true);
    const i32 = o => view.getInt32(o, true);
    const f32 = o => view.getFloat32(o, true);
    const latin1 = new TextDecoder('latin1');

    function str(o) {
      const length = u32(o);
      if (length > 100000 || o + 4 + length > bytes.length) throw new Error('Bad string length at 0x' + o.toString(16));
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

    const improvements = rules('ImprovementDB');
    const game = find('Game', 0);
    const planetSection = records('Planets', game, 'Stars');
    const starSection = records('Stars', planetSection.end, 'Anomalies');
    const civSection = records('Civs', starSection.end, 'Colonies');
    const colonySection = records('Colonies', civSection.end, 'RallyPoints');
    const shipSection = records('Ships', colonySection.end, 'Fleets');

    // A planet's improvements follow the last text 'Testing123' in its record: a count, then name and number built. 0 = not built.
    function built(r) {
      const mark = 'Testing123';
      for (let o = r.start + r.size - mark.length - 4; o >= r.start; o--) {
        let k = 0;
        while (k < mark.length && bytes[o + k] === mark.charCodeAt(k)) k++;
        if (k < mark.length) continue;
        const list = {};
        let p = o + mark.length + 4;
        for (let n = u32(p - 4); n > 0; n--) { const s = str(p); list[s.value] = u32(s.end); p = s.end + 4; }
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
      return {
        id, name: text[0], shortName: text[1], leader: text[2], homePlanet: text[3], homeStar: text[4],
        race: race.value, traits: traits.value, researchAdvantage: advantage.value,
        treasury: i32(money),
        social: i32(party - 88), military: i32(party - 84), research: i32(party - 80),
        taxRate: i32(party - 76), capacity: i32(party - 72), unknown40: i32(party - 68),
        party: latin1.decode(bytes.subarray(party, end)), abilities,
      };
    });

    const colonies = colonySection.list.map(r => ({
      population: i32(r.start), approval: i32(r.start + 4), taxRevenue: i32(r.start + 12), spending: i32(r.start + 16),
      production: i32(r.start + 32), researchSpending: i32(r.start + 108),
      owner: i32(r.start + 24), planet: i32(r.start + 28),
    }));
    const ships = shipSection.list.map(r => ({ name: str(r.start + 4).value }));

    return { year: i32(game + 0x5C + 16), planets, stars, civs, colonies, ships, improvements };
  }

  const api = { parse, ABILITY_NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GC2Save = api;
})(typeof self !== 'undefined' ? self : this);

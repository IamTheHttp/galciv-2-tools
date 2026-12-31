// node tools/diff.js <save A> <save B>: every parsed field that differs, then the changed bytes the parser doesn't read.
const fs = require('fs');
const { parse, ABILITY_NAMES } = require('../src/gc2save.js');
const [a, b] = process.argv.slice(2, 4).map(f => parse(fs.readFileSync(f)));

const label = (key, k, item) => key === 'abilities' ? ABILITY_NAMES[k] || 'slot ' + k : (item && item.name) || k;
function compare(x, y, at) {
  if (x && y && typeof x === 'object' && typeof y === 'object') {
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
      if (k !== 'raw') compare(x[k], y[k], [...at, label(at[at.length - 1], k, x[k] || y[k])]);
    }
  } else if (x !== y) console.log(`${at.join(' > ')}: ${x} -> ${y}`);
}
const colonyNames = s => { s.colonies.forEach(c => { c.name = s.planets.find(p => p.id === c.planet).name; }); };
colonyNames(a); colonyNames(b);
console.log('Parsed fields that differ:');
compare(a, b, []);

console.log('\nChanged bytes that the parser does not read (meaning unknown):');
for (const [name, list] of Object.entries(a.raw.sections)) {
  const other = b.raw.sections[name];
  if (list.length !== other.length) { console.log(`${name}: ${list.length} -> ${other.length} records, not compared`); continue; }
  const lines = [];
  let resized = 0;
  list.forEach((r, k) => {
    if (r.size !== other[k].size) { resized++; return; }
    const offsets = [];
    for (let o = 0; o < r.size; o++) {
      const p = r.start + o, q = other[k].start + o;
      if (!a.raw.seen[p] && a.raw.bytes[p] !== b.raw.bytes[q]) offsets.push('0x' + o.toString(16));
    }
    if (offsets.length) lines.push(`  ${name} record ${k}: ${offsets.length} bytes at ${offsets.slice(0, 12).join(', ')}${offsets.length > 12 ? ', ...' : ''}`);
  });
  console.log(`${name}: ${lines.length} records with unknown changes${resized ? `, ${resized} records changed size (not compared)` : ''}`);
  lines.slice(0, 10).forEach(l => console.log(l));
}

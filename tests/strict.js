// node tests/strict.js: the parser must refuse files that it doesn't fully expect.
const fs = require('fs'), path = require('path'), assert = require('assert');
const { parse } = require('../src/gc2save.js');
const good = fs.readFileSync(path.join(__dirname, '../local-data/saves/turn1.sav'));
const swap = (from, to) => {
  const copy = Buffer.from(good);
  let count = 0;
  for (let at = copy.indexOf(from); at >= 0; at = copy.indexOf(from, at + 1), count++) copy.write(to, at, 'latin1');
  assert(count, from + ' is not in the save');
  return copy;
};
parse(good);
assert.throws(() => parse(good.subarray(0, 6000000)), /passes the end|Bad string|Section not found|Fleets|RallyPoints/);
assert.throws(() => parse(swap('v2.21 Twilight', 'v2.99 Twilight')), /checked only on/);
assert.throws(() => parse(swap('Mercantile', 'Mercantilx')), /not a political party/);
assert.throws(() => parse(Buffer.alloc(1000)), /Section not found/);
console.log('bad files are refused');

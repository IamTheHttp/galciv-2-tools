// node tools/rules.js SAVE: starbase modules, resources and building costs, as the save's rules give them for your civilization.
const fs = require('fs');
const { parse } = require('../src/gc2save.js');
const s = parse(fs.readFileSync(process.argv[2]));
const tree = new Set(s.techTrees[0].techs);
console.log(`Starbase modules in the ${s.civs[0].name} technology tree`);
s.starbaseModules.forEach(m => {
  if (!tree.has(m.tech)) return;
  const side = Object.entries({ ...m.attack, ...m.defense }).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(', ');
  console.log(`  ${m.kind.padEnd(17)}${m.name.padEnd(32)}${side || m.value} | ${m.techName}${m.needs >= 0 ? ' | after ' + s.starbaseModules[m.needs].name : ''}`);
});
console.log('Resource types: ' + s.resourceTypes.map(r => `${r.id} ${r.name}`).join(', '));
for (const r of s.resourceTypes) console.log('  ' + r.name + ': ' + r.description.replace(/\s+/g, ' '));
console.log(`${s.resources.length} resources on the map; owners: ${s.resources.map(r => r.owner).join(', ')}`);
console.log('Buildings in your technology tree: cost, maintenance');
for (const b of s.improvements) {
  const tech = s.techs[b.TechRequirementID];
  if (tech && tree.has(tech.internalName)) console.log(`  ${b.S_Name}: ${b.Cost}, ${b.Maintenance || 0} | ${tech.name} | ${b.S_Type}`);
}

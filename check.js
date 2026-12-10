// Data sanity check. Run: node check.js
const assert = require("assert");
const { LANES, ERAS, INVENTIONS, FEATURED, ALIASES, MILESTONES, PLACES } = require("./data.js");

const lanes = new Set(LANES.map(l => l.id));
const byId = new Map();
for (const n of INVENTIONS) {
  assert(!byId.has(n.id), `duplicate id ${n.id}`);
  byId.set(n.id, n);
  for (const k of ["icon", "name", "when", "lane", "who", "text"]) assert(n[k], `${n.id} is missing "${k}"`);
  assert(lanes.has(n.lane), `${n.id} has unknown lane ${n.lane}`);
  assert(n.when.length <= 20, `${n.id}: "when" is too long`);
  assert(Array.isArray(n.at) && n.at.length && n.at.every(p => PLACES[p]), `${n.id}: "at" needs places listed in PLACES`);
  assert(Array.isArray(n.people) && typeof n.wiki === "string" && n.wiki, `${n.id}: needs "people" and "wiki"`);
}

let links = 0;
const usedBy = new Map(INVENTIONS.map(n => [n.id, 0]));
for (const n of INVENTIONS) for (const [p, why] of Object.entries(n.needs)) {
  const a = byId.get(p);
  assert(a, `${n.id} needs unknown id "${p}"`);
  assert(a.year <= n.year, `${n.id} (${n.year}) needs ${p}, which comes later (${a.year})`);
  assert(why && why.length <= 110, `${n.id} -> ${p}: give a short reason`);
  usedBy.set(p, usedBy.get(p) + 1);
  links++;
}

const ancestors = n => {
  const seen = new Set();
  (function walk(m) { for (const p in m.needs) if (!seen.has(p)) { seen.add(p); walk(byId.get(p)); } })(n);
  return seen;
};
for (const n of INVENTIONS) assert(!ancestors(n).has(n.id), `${n.id} is part of a loop`);

const roots = INVENTIONS.filter(n => !Object.keys(n.needs).length).map(n => n.id);
assert.deepStrictEqual(roots, ["sticks"], `every chain should start at sticks; roots: ${roots}`);
for (const n of INVENTIONS) if (n.dead) assert.strictEqual(usedBy.get(n.id), 0, `${n.id} is marked as a dead end but other things need it`);

for (const id of FEATURED) assert(byId.has(id), `featured id ${id} doesn't exist`);
for (const id of MILESTONES) assert(byId.has(id), `milestone ${id} does not exist`);
for (const id in ALIASES) assert(byId.has(id), `alias for unknown id ${id}`);
for (let i = 1; i < ERAS.length; i++) assert(ERAS[i].to > ERAS[i - 1].to, "eras must be in order");

const biggest = INVENTIONS.map(n => [n.id, ancestors(n).size]).sort((a, b) => b[1] - a[1]).slice(0, 3);
console.log(`OK: ${INVENTIONS.length} inventions, ${links} links, ${FEATURED.length} featured. ` +
  `Biggest charts: ${biggest.map(([id, k]) => `${id} (${k + 1})`).join(", ")}`);

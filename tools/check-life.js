// Living-things sanity check. Run: node tools/check-life.js
const assert = require("assert");
const { LIFE_LANES, LIFE_ERAS, LIFE, LIFE_FEATURED, LIFE_TURNS } = require("../life.js");

const lanes = new Set(LIFE_LANES.map(l => l.id));
const byId = new Map(), qs = new Set();
for (const n of LIFE) {
  assert(!byId.has(n.id), `duplicate id ${n.id}`);
  byId.set(n.id, n);
  for (const k of ["icon", "name", "when", "lane", "text", "wiki", "q"]) assert(n[k], `${n.id} is missing "${k}"`);
  assert(Number.isFinite(n.year), `${n.id}: "year" must be a number`);
  assert(lanes.has(n.lane), `${n.id} has unknown lane ${n.lane}`);
  assert(n.when.length <= 22, `${n.id}: "when" is too long`);
  assert(/^Q\d+$/.test(n.q) && !qs.has(n.q), `${n.id}: bad or repeated Wikidata id ${n.q}`);
  qs.add(n.q);
  assert(!n.img || !/[\s"'<>()]/.test(n.img), `${n.id}: "img" must be URL-encoded`);
}

let links = 0;
for (const n of LIFE) for (const [p, why] of Object.entries(n.needs)) {
  const a = byId.get(p);
  assert(a, `${n.id} needs unknown id "${p}"`);
  assert(a.year <= n.year, `${n.id} (${n.year}) needs ${p}, which comes later (${a.year})`);
  assert(why && why.length <= 110, `${n.id} -> ${p}: give a short reason`);
  links++;
}

const ancestors = n => {
  const seen = new Set();
  (function walk(m) { for (const p in m.needs) if (!seen.has(p)) { seen.add(p); walk(byId.get(p)); } })(n);
  return seen;
};
for (const n of LIFE) assert(!ancestors(n).has(n.id), `${n.id} is part of a loop`);

const roots = LIFE.filter(n => !Object.keys(n.needs).length).map(n => n.id);
assert.deepStrictEqual(roots, ["origin"], `every chain should start at origin; roots: ${roots}`);
for (const id of LIFE_FEATURED) assert(byId.has(id), `featured id ${id} doesn't exist`);
for (const id of LIFE_TURNS) assert(byId.has(id), `turning point ${id} doesn't exist`);
for (let i = 1; i < LIFE_ERAS.length; i++) assert(LIFE_ERAS[i].to > LIFE_ERAS[i - 1].to, "eras must be in order");

const biggest = LIFE.map(n => [n.id, ancestors(n).size]).sort((a, b) => b[1] - a[1]).slice(0, 3);
console.log(`OK: ${LIFE.length} living things, ${links} links, ${LIFE_FEATURED.length} featured. ` +
  `Biggest charts: ${biggest.map(([id, k]) => `${id} (${k})`).join(", ")}`);

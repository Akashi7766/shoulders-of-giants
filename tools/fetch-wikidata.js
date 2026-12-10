// Downloads the Wikidata tables the catalog is built from (public-domain CC0 data,
// via the QLever SPARQL endpoint). One TSV per step; finished
// files are skipped, so the script can be re-run after an interruption.
// QLever allows each client 30 s of query time per minute and 600 s per hour, and stops a query after
// about 30 s, so every query here is kept small and the script waits when told to.
// Usage: node tools/fetch-wikidata.js <outdir> [step ...]
const fs = require("fs"), path = require("path");
const { INVENTIONS } = require("../data.js");
const { CONCEPTS } = require("./concepts.js");

const out = process.argv[2], only = new Set(process.argv.slice(3));
const UA = "ShouldersOfGiants-catalog-builder/0.1";

const PRE = `PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX schema: <http://schema.org/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
`;
// Things people made or found: artificial physical object, product, chemical compound, element,
// food, drink, medication, technology, programming language, standard, file format, algorithm,
// plus anything with a named inventor or discoverer (P61). Only items with an English article.
const ROOTS = "wd:Q8205328 wd:Q2424752 wd:Q11173 wd:Q11344 wd:Q2095 wd:Q40050 wd:Q12140 wd:Q11016 wd:Q9143 wd:Q317623 wd:Q235557 wd:Q8366";
const SET = `{ SELECT DISTINCT ?item WHERE {
    { VALUES ?root { ${ROOTS} } ?item wdt:P31|wdt:P279 ?c . ?c wdt:P279* ?root } UNION { ?item wdt:P61 ?x }
    ?art schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> . } }`;
const QID = v => `(STRAFTER(STR(?${v}), "entity/") AS ?${v}q)`;
const union = (props, s, o) => props.map(p => `{ ${s} wdt:${p} ${o} BIND("${p}" AS ?p) }`).join(" UNION ");
const lit = s => JSON.stringify(s) + "@en";
const titlesOf = s => s.split("|").map(t => t.trim()).filter(t => t && !t.includes("?"));

const curatedTitles = [...new Set(INVENTIONS.map(n => n.wiki))];
const names = [...new Set(INVENTIONS.flatMap(n => n.people))];
const wikiTitles = [...new Set([...curatedTitles, ...CONCEPTS.flatMap(r => titlesOf(r[1]))])];
// Ways a Wikipedia title may appear in Wikidata: the article itself, or a label ("Table (furniture)" -> "table").
const variants = t => { const b = t.replace(/ \([^)]*\)$/, ""), lc = x => x[0].toLowerCase() + x.slice(1); return [...new Set([t, lc(t), b, lc(b)])]; };

const QUERIES = {
  set: () => `SELECT ${QID("item")} ?s ?t WHERE {
    { SELECT DISTINCT ?item ?t WHERE {
      { VALUES ?root { ${ROOTS} } ?item wdt:P31|wdt:P279 ?c . ?c wdt:P279* ?root } UNION { ?item wdt:P61 ?x }
      ?art schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?t . } }
    ?item wikibase:sitelinks ?s }`,
  label: () => `SELECT ${QID("item")} ?l WHERE { ${SET} ?item @en@rdfs:label ?l }`,
  // names that are the same in every language ("iPhone 5") are often kept only as the multilingual label
  mul: () => `SELECT ${QID("item")} ?l WHERE { ${SET} ?item @mul@rdfs:label ?l }`,
  desc: () => `SELECT ${QID("item")} ?d WHERE { ${SET} ?item @en@schema:description ?d }`,
  cls: () => `SELECT ${QID("item")} ?p ${QID("v")} WHERE { ${SET} ${union(["P31", "P279"], "?item", "?v")} }`,
  clslabel: () => `SELECT ${QID("v")} ?vl WHERE {
    { SELECT DISTINCT ?v WHERE { ${SET} ?item wdt:P31|wdt:P279 ?v } } ?v @en@rdfs:label ?vl }`,
  rel: () => `SELECT ${QID("item")} ?p ${QID("v")} ?vl WHERE { ${SET}
    ${union(["P186", "P2283", "P527", "P144", "P155", "P156"], "?item", "?v")} ?v @en@rdfs:label ?vl }`,
  p279: null, // subclass-of links above the classes in cls and rel, fetched level by level: see p279() below
  date: () => `SELECT ?itemq ?p (MIN(?y) AS ?yr) WHERE { ${SET}
    ${union(["P575", "P571", "P577", "P1619", "P729"], "?item", "?d")}
    BIND(YEAR(?d) AS ?y) BIND(STRAFTER(STR(?item), "entity/") AS ?itemq) } GROUP BY ?itemq ?p`,
  img: () => `SELECT ?itemq (SAMPLE(?f) AS ?file) WHERE { ${SET}
    ?item wdt:P18 ?im BIND(STRAFTER(STR(?im), "FilePath/") AS ?f) BIND(STRAFTER(STR(?item), "entity/") AS ?itemq) } GROUP BY ?itemq`,
  who: () => `SELECT ${QID("item")} ?p ${QID("a")} ?al WHERE { ${SET}
    ${union(["P61", "P170", "P84", "P287", "P176", "P178"], "?item", "?a")} ?a @en@rdfs:label ?al }`,
  people: () => `SELECT ?aq (SAMPLE(?f) AS ?img) (MIN(?by) AS ?born) (MIN(?dy) AS ?died) WHERE {
    { SELECT DISTINCT ?a WHERE { ${SET} ?item wdt:P61|wdt:P170|wdt:P84|wdt:P287|wdt:P176|wdt:P178 ?a . ?a wdt:P31 wd:Q5 } }
    OPTIONAL { ?a wdt:P18 ?im BIND(STRAFTER(STR(?im), "FilePath/") AS ?f) }
    OPTIONAL { ?a wdt:P569 ?b BIND(YEAR(?b) AS ?by) }
    OPTIONAL { ?a wdt:P570 ?dd BIND(YEAR(?dd) AS ?dy) }
    BIND(STRAFTER(STR(?a), "entity/") AS ?aq) } GROUP BY ?aq`,
  place: () => `SELECT DISTINCT ${QID("item")} ?cl WHERE { ${SET}
    { ?item wdt:P495 ?c } UNION { ?item wdt:P17 ?c } ?c @en@rdfs:label ?cl }`,
  curated: () => `SELECT ?t ?itemq (SAMPLE(?f) AS ?img) WHERE {
    VALUES ?t { ${curatedTitles.map(lit).join(" ")} }
    ?art schema:name ?t ; schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> .
    OPTIONAL { ?item wdt:P18 ?im BIND(STRAFTER(STR(?im), "FilePath/") AS ?f) }
    BIND(STRAFTER(STR(?item), "entity/") AS ?itemq) } GROUP BY ?t ?itemq`,
  names: () => { // the titles go inside each branch: QLever would otherwise build every label first
    const vals = `VALUES ?n { ${[...new Set(wikiTitles.flatMap(variants))].map(lit).join(" ")} }`;
    return `SELECT ?n ?itemq ?how ?s WHERE {
    { ${vals} ?art schema:name ?n ; schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> BIND(1 AS ?how) }
    UNION { ${vals} ?item rdfs:label ?n BIND(2 AS ?how) } UNION { ${vals} ?item skos:altLabel ?n BIND(3 AS ?how) }
    ?item wikibase:sitelinks ?s . BIND(STRAFTER(STR(?item), "entity/") AS ?itemq) }`;
  },
  faces: () => `SELECT ?n ?pq ?s (SAMPLE(?f) AS ?img) (MIN(?by) AS ?born) (MIN(?dy) AS ?died) ?t WHERE {
    VALUES ?n { ${names.map(lit).join(" ")} }
    { ?p rdfs:label ?n } UNION { ?p skos:altLabel ?n }
    ?p wdt:P31 wd:Q5 ; wikibase:sitelinks ?s .
    OPTIONAL { ?art schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?t }
    OPTIONAL { ?p wdt:P18 ?im BIND(STRAFTER(STR(?im), "FilePath/") AS ?f) }
    OPTIONAL { ?p wdt:P569 ?b BIND(YEAR(?b) AS ?by) }
    OPTIONAL { ?p wdt:P570 ?dd BIND(YEAR(?dd) AS ?dy) }
    BIND(STRAFTER(STR(?p), "entity/") AS ?pq) } GROUP BY ?n ?pq ?s ?t`,
};

// SPARQL TSV -> rows of plain strings ("Q42", "Eiffel Tower", "1889").
function cell(v) {
  if (v[0] === "<") return v.slice(1, -1).replace("http://www.wikidata.org/entity/", "");
  if (v[0] !== '"') return v;
  return v.slice(1, v.lastIndexOf('"')).replace(/\\(.)/g, (_, c) => ({ n: "\n", t: "\t", r: "\r" })[c] || c);
}
const parse = text => text.split("\n").slice(1).filter(Boolean).map(l => l.split("\t").map(cell));
const tsv = file => parse(fs.readFileSync(file, "utf8"));
// Wikipedia title -> Wikidata id, from names.tsv rows: the article itself if the title is exact,
// else the best-known item with that label or alias.
function resolver(rows) {
  const hits = new Map();
  for (const [n, q, how, s] of rows) (hits.get(n) || hits.set(n, []).get(n)).push([q, +how, +s]);
  return t => {
    const exact = (hits.get(t) || []).find(h => h[1] === 1);
    if (exact) return exact[0];
    let pick = null;
    for (const v of variants(t)) for (const h of hits.get(v) || [])
      if (h[1] > 1 && (!pick || h[2] > pick[2] || (h[2] === pick[2] && h[1] < pick[1]))) pick = h;
    return pick && pick[0];
  };
}
module.exports = { tsv, titlesOf, variants, resolver };

const sleep = ms => new Promise(r => setTimeout(r, ms));
const save = (file, body) => { fs.writeFileSync(file + ".part", body); fs.renameSync(file + ".part", file); };

async function query(name, q) { // -> the TSV text
  for (let fails = 0, waits = 0; ;) {
    const t0 = Date.now();
    const res = await fetch("https://qlever.dev/api/wikidata", {
      method: "POST",
      headers: { "Accept": "text/tab-separated-values", "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA },
      body: new URLSearchParams({ query: PRE + q }),
    });
    const secs = ((Date.now() - t0) / 1000).toFixed(0);
    if (res.ok) return { text: await res.text(), secs };
    // 429 means either QLever's hourly budget ("retry in Ns") or the web server's request limit (an HTML page);
    // both pass with time. A query that timed out would only time out again.
    const msg = await res.text(), budget = +(msg.match(/retry in (\d+)s/) || [])[1];
    if (res.status === 429 && !/timed out/i.test(msg) && ++waits <= 80) {
      const wait = budget || 60;
      console.log(`${name}: ${budget ? "query budget used up" : "too many requests"}, waiting ${wait} s`);
      await sleep((wait + 10) * 1000);
      continue;
    }
    if (++fails >= 3 || /timed out/i.test(msg)) throw new Error(`${name}: HTTP ${res.status} after ${secs} s: ${msg.slice(0, 400)}`);
    console.log(`${name}: HTTP ${res.status} after ${secs} s, retrying: ${msg.slice(0, 200)}`);
    await sleep(15000 * fails);
  }
}
async function sparql(name, file) {
  const { text, secs } = await query(name, QUERIES[name]());
  save(file, text);
  console.log(`${name}: ${text.split("\n").length - 2} rows, ${(Buffer.byteLength(text) / 1e6).toFixed(1)} MB, ${secs} s`);
}
// Every subclass-of link above the classes the catalog uses (its items' classes and what they're made of,
// use or are based on), one level at a time in batches: QLever's P279* from that many classes runs out of time.
async function p279(file) {
  const seen = new Set(), links = [];
  let next = [];
  const add = q => { if (/^Q\d+$/.test(q) && !seen.has(q)) { seen.add(q); next.push(q); } };
  for (const r of tsv(path.join(out, "cls.tsv"))) add(r[2]);
  for (const r of tsv(path.join(out, "rel.tsv"))) if (["P186", "P2283", "P527", "P144"].includes(r[1])) add(r[2]);
  for (let level = 1; next.length; level++) {
    const now = next;
    next = [];
    for (let i = 0; i < now.length; i += 10000) {
      const vals = now.slice(i, i + 10000).map(q => "wd:" + q).join(" ");
      const { text } = await query("p279", `SELECT ${QID("c")} ${QID("p")} WHERE { VALUES ?c { ${vals} } ?c wdt:P279 ?p }`);
      for (const [c, p] of parse(text)) { links.push(`${c}\t${p}`); add(p); }
      await sleep(1000);
    }
    console.log(`p279: level ${level} done, ${links.length} links, ${next.length} classes for the next level`);
  }
  save(file, "?c\t?p\n" + links.join("\n") + "\n");
  console.log(`p279: ${links.length} rows, ${seen.size} classes`);
}

if (require.main === module) (async () => {
  if (!out) throw new Error("usage: node tools/fetch-wikidata.js <outdir> [step ...]");
  fs.mkdirSync(out, { recursive: true });
  for (const name of Object.keys(QUERIES)) {
    if (only.size && !only.has(name)) continue;
    const file = path.join(out, name + ".tsv");
    if (fs.existsSync(file) && fs.statSync(file).size > 0) { console.log(`${name}: already downloaded`); continue; }
    await (name === "p279" ? p279(file) : sparql(name, file));
  }
})().catch(e => { console.error(e.message); process.exit(1); });

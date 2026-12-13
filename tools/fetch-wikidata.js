// Downloads the Wikidata tables the catalog is built from (public-domain CC0 data,
// via the QLever SPARQL endpoint). One TSV per step; finished
// files are skipped, so the script can be re-run after an interruption.
// QLever allows each client 30 s of query time per minute and 600 s per hour, and stops a query after
// about 30 s, so every query here is kept small and the script waits when told to.
// Usage: node tools/fetch-wikidata.js <outdir> [step ...]   ("life" runs every life-* step, for tools/build-life.js)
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
// people data.js names more briefly than Wikidata or Wikipedia does
const FULL_NAME = { "Ted Hoff": ["Marcian Hoff"], "Lawrence Bragg": ["William Lawrence Bragg"], "John A. Roebling": ["John Augustus Roebling"],
  "Mohamed Atalla": ["Mohamed M. Atalla"], "Jay Forrester": ["Jay Wright Forrester"], "Warren McCulloch": ["Warren Sturgis McCulloch"],
  "James Collip": ["James Bertram Collip"], "Gordon Teal": ["Gordon Kidd Teal"], "Jay Lathrop": ["Jay W. Lathrop"],
  "Joseph Engelberger": ["Joseph F. Engelberger"], "Edward W. Kellogg": ["Edward Washburn Kellogg"],
  "Muhammad ibn Musa al-Khwarizmi": ["Al-Khwarizmi", "al-Khwarizmi"], "Ralph Baer": ["Ralph H. Baer"],
  "Bill English": ["Bill English (computer engineer)"] };
const wikiTitles = [...new Set([...curatedTitles, ...CONCEPTS.flatMap(r => titlesOf(r[1]))])];
// Ways a Wikipedia title may appear in Wikidata: the article itself, or a label ("Table (furniture)" -> "table").
const variants = t => { const b = t.replace(/ \([^)]*\)$/, ""), lc = x => x[0].toLowerCase() + x.slice(1); return [...new Set([t, lc(t), b, lc(b)])]; };

// Well-known works (paintings, films, TV, albums, songs, books, plays, comics): only items in 10+ Wikipedias.
const WORKS = `wd:Q3305213 wd:Q11424 wd:Q202866 wd:Q24869 wd:Q93204 wd:Q5398426 wd:Q581714 wd:Q1259759 wd:Q15416 wd:Q482994
  wd:Q208569 wd:Q209939 wd:Q222910 wd:Q169930 wd:Q7366 wd:Q134556 wd:Q105543609 wd:Q204370 wd:Q1344 wd:Q7725634 wd:Q8261 wd:Q571
  wd:Q5185279 wd:Q25379 wd:Q49084 wd:Q149537 wd:Q47461344 wd:Q14406742 wd:Q21198342 wd:Q179461 wd:Q2743`;
const WORK_FROM = `VALUES ?wc { ${WORKS} } ?item wdt:P31 ?wc ; wikibase:sitelinks ?s FILTER(?s >= 10)
    ?art schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/>`;
const WSET = `{ SELECT DISTINCT ?item WHERE { ${WORK_FROM} . } }`;
const LSET = `{ SELECT DISTINCT ?item WHERE { ?item wdt:P171 ?up . ?art schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> . } }`;

// the earliest year an item has for each of the date properties
const dateQ = (S, props) => `SELECT ?itemq ?p (MIN(?y) AS ?yr) WHERE { ${S}
    ${union(props, "?item", "?d")}
    BIND(YEAR(?d) AS ?y) BIND(STRAFTER(STR(?item), "entity/") AS ?itemq) } GROUP BY ?itemq ?p`;
// The tables kept for every item of a set S; who = the roles of the people worth naming.
const perSet = (S, who) => ({
  label: () => `SELECT ${QID("item")} ?l WHERE { ${S} ?item @en@rdfs:label ?l }`,
  // names that are the same in every language ("iPhone 5") are often kept only as the multilingual label
  mul: () => `SELECT ${QID("item")} ?l WHERE { ${S} ?item @mul@rdfs:label ?l }`,
  desc: () => `SELECT ${QID("item")} ?d WHERE { ${S} ?item @en@schema:description ?d }`,
  cls: () => `SELECT ${QID("item")} ?p ${QID("v")} WHERE { ${S} ${union(["P31", "P279"], "?item", "?v")} }`,
  clslabel: () => `SELECT ${QID("v")} ?vl WHERE {
    { SELECT DISTINCT ?v WHERE { ${S} ?item wdt:P31|wdt:P279 ?v } } ?v @en@rdfs:label ?vl }`,
  rel: () => `SELECT ${QID("item")} ?p ${QID("v")} ?vl WHERE { ${S}
    ${union(["P186", "P2283", "P527", "P144", "P155", "P156"], "?item", "?v")} ?v @en@rdfs:label ?vl }`,
  date: () => dateQ(S, ["P575", "P571", "P577", "P1619", "P729"]),
  img: () => `SELECT ?itemq (SAMPLE(?f) AS ?file) WHERE { ${S}
    ?item wdt:P18 ?im BIND(STRAFTER(STR(?im), "FilePath/") AS ?f) BIND(STRAFTER(STR(?item), "entity/") AS ?itemq) } GROUP BY ?itemq`,
  who: () => `SELECT ${QID("item")} ?p ${QID("a")} ?al WHERE { ${S}
    ${union(who, "?item", "?a")} ?a @en@rdfs:label ?al }`,
  people: () => `SELECT ?aq (SAMPLE(?f) AS ?img) (MIN(?by) AS ?born) (MIN(?dy) AS ?died) WHERE {
    { SELECT DISTINCT ?a WHERE { ${S} ?item ${who.map(p => "wdt:" + p).join("|")} ?a . ?a wdt:P31 wd:Q5 } }
    OPTIONAL { ?a wdt:P18 ?im BIND(STRAFTER(STR(?im), "FilePath/") AS ?f) }
    OPTIONAL { ?a wdt:P569 ?b BIND(YEAR(?b) AS ?by) }
    OPTIONAL { ?a wdt:P570 ?dd BIND(YEAR(?dd) AS ?dy) }
    BIND(STRAFTER(STR(?a), "entity/") AS ?aq) } GROUP BY ?aq`,
  place: () => `SELECT DISTINCT ${QID("item")} ?cl WHERE { ${S}
    { ?item wdt:P495 ?c } UNION { ?item wdt:P17 ?c } ?c @en@rdfs:label ?cl }`,
  // more kinds of date, for things that have none of the above: first flight, first performance, date of the first one,
  // start time, earliest written record
  date2: () => dateQ(S, ["P606", "P1191", "P7124", "P580", "P1249"]),
  // other English names, for search ("PS5"); only for well-known items (15+ Wikipedias), to keep the download small
  alias: () => `SELECT ${QID("item")} ?a WHERE { ${S} ?item wikibase:sitelinks ?s FILTER(?s >= 15) ?item @en@skos:altLabel ?a FILTER(STRLEN(?a) <= 30) }`,
  // the same for names kept only as multilingual aliases ("PS5" for PlayStation 5)
  malias: () => `SELECT ${QID("item")} ?a WHERE { ${S} ?item wikibase:sitelinks ?s FILTER(?s >= 15) ?item @mul@skos:altLabel ?a FILTER(STRLEN(?a) <= 30) }`,
});

const QUERIES = {
  set: () => `SELECT ${QID("item")} ?s ?t WHERE {
    { SELECT DISTINCT ?item ?t WHERE {
      { VALUES ?root { ${ROOTS} } ?item wdt:P31|wdt:P279 ?c . ?c wdt:P279* ?root } UNION { ?item wdt:P61 ?x }
      ?art schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?t . } }
    ?item wikibase:sitelinks ?s }`,
  ...perSet(SET, ["P61", "P170", "P84", "P287", "P176", "P178"]),
  p279: null, // subclass-of links above the classes in cls and rel, fetched level by level: see p279() below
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
  // Wikidata keeps many names as one label for every language ("mul": George Boole) and some under a longer name
  // (Marcian Hoff for Ted Hoff), so a person is found by an English or mul label or alias, their English Wikipedia
  // title, or a name from FULL_NAME; the forms go inside each branch so QLever does not build every label first
  faces: () => {
    const vals = `VALUES (?n ?x) { ${names.flatMap(n => [n, ...(FULL_NAME[n] || [])].flatMap(f => [lit(f), JSON.stringify(f) + "@mul"])
      .map(f => `(${lit(n)} ${f})`)).join(" ")} }`;
    return `SELECT ?n ?pq ?s (SAMPLE(?f) AS ?img) (MIN(?by) AS ?born) (MIN(?dy) AS ?died) ?t WHERE {
    { ${vals} ?p rdfs:label ?x } UNION { ${vals} ?p skos:altLabel ?x }
    UNION { ${vals} ?a schema:name ?x ; schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> }
    ?p wdt:P31 wd:Q5 ; wikibase:sitelinks ?s .
    OPTIONAL { ?art schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?t }
    OPTIONAL { ?p wdt:P18 ?im BIND(STRAFTER(STR(?im), "FilePath/") AS ?f) }
    OPTIONAL { ?p wdt:P569 ?b BIND(YEAR(?b) AS ?by) }
    OPTIONAL { ?p wdt:P570 ?dd BIND(YEAR(?dd) AS ?dy) }
    BIND(STRAFTER(STR(?p), "entity/") AS ?pq) } GROUP BY ?n ?pq ?s ?t`;
  },
  // the works: the same tables, saved as w-<name>.tsv; their people are creators, authors, directors, composers, performers
  "w-set": () => `SELECT ${QID("item")} ?s ?t WHERE { { SELECT DISTINCT ?item ?s ?t WHERE { ${WORK_FROM} ; schema:name ?t . } } }`,
  ...Object.fromEntries(Object.entries(perSet(WSET, ["P170", "P50", "P57", "P86", "P175"])).map(([k, q]) => ["w-" + k, q])),
  "w-p279": null,
  // living things: every taxon (an item with a parent taxon, P171) with an English article, saved as life-<name>.tsv
  "life-set": () => `SELECT ${QID("item")} ?s ?t WHERE { { SELECT DISTINCT ?item ?t WHERE { ?item wdt:P171 ?up .
    ?art schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?t . } } ?item wikibase:sitelinks ?s }`,
  ...Object.fromEntries(["label", "mul", "desc", "img", "alias"].map(k => ["life-" + k, perSet(LSET, [])[k]])),
  "life-sci": () => `SELECT ${QID("item")} ?n WHERE { ${LSET} ?item wdt:P225 ?n }`,
  "life-rank": () => `SELECT ${QID("item")} ${QID("r")} WHERE { ${LSET} ?item wdt:P105 ?r }`,
  "life-ranks": () => `SELECT ${QID("r")} ?l WHERE { { SELECT DISTINCT ?r WHERE { ?x wdt:P105 ?r } } ?r @en@rdfs:label ?l }`,
  "life-up": () => `SELECT ${QID("item")} ${QID("p")} WHERE { ${LSET} ?item wdt:P171 ?p }`,
  "life-anc": null, // the parent links above them that have no article, up to the top: see lifeAnc() below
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
async function p279(file, pre = "") { // pre "w-": only the classes the works add
  const seen = new Set(pre ? tsv(path.join(out, "p279.tsv")).map(r => r[0]) : []), start = [];
  for (const r of tsv(path.join(out, pre + "cls.tsv"))) start.push(r[2]);
  for (const r of tsv(path.join(out, pre + "rel.tsv"))) if (["P186", "P2283", "P527", "P144"].includes(r[1])) start.push(r[2]);
  await climb(file, pre + "p279", "P279", seen, start);
}
// The parent taxa above the ones with articles that have no article themselves, so every taxon can be followed to the top.
async function lifeAnc(file) {
  await climb(file, "life-anc", "P171", new Set(tsv(path.join(out, "life-set.tsv")).map(r => r[0])), tsv(path.join(out, "life-up.tsv")).map(r => r[1]));
}
// Follows a property up from the start ids, one level at a time in batches, skipping ids already seen; saves the links as ?c ?p.
async function climb(file, name, prop, seen, start) {
  const links = [];
  let next = [];
  const add = q => { if (/^Q\d+$/.test(q) && !seen.has(q)) { seen.add(q); next.push(q); } };
  start.forEach(add);
  for (let level = 1; next.length; level++) {
    const now = next;
    next = [];
    for (let i = 0; i < now.length; i += 10000) {
      const vals = now.slice(i, i + 10000).map(q => "wd:" + q).join(" ");
      const { text } = await query(name, `SELECT ${QID("c")} ${QID("p")} WHERE { VALUES ?c { ${vals} } ?c wdt:${prop} ?p }`);
      for (const [c, p] of parse(text)) { links.push(`${c}\t${p}`); add(p); }
      await sleep(1000);
    }
    console.log(`${name}: level ${level} done, ${links.length} links, ${next.length} for the next level`);
  }
  save(file, "?c\t?p\n" + links.join("\n") + "\n");
  console.log(`${name}: ${links.length} rows, ${seen.size} seen`);
}

if (require.main === module) (async () => {
  if (!out) throw new Error("usage: node tools/fetch-wikidata.js <outdir> [step ...]");
  fs.mkdirSync(out, { recursive: true });
  for (const name of Object.keys(QUERIES)) {
    if (only.size && !only.has(name) && !only.has(name.split("-")[0])) continue; // "life": every life-* step
    const file = path.join(out, name + ".tsv");
    if (fs.existsSync(file) && fs.statSync(file).size > 0) { console.log(`${name}: already downloaded`); continue; }
    await (name.endsWith("p279") ? p279(file, name.slice(0, -4)) : name === "life-anc" ? lifeAnc(file) : sparql(name, file));
  }
})().catch(e => { console.error(e.message); process.exit(1); });

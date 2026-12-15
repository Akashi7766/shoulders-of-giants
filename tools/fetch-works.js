// Downloads what Wikidata says about the catalog's creative works, for their Roots and What it inspired charts
// (tools/build-works.js): who made them, what they drew on, their genres, the later works that drew on them, and the people,
// groups, genres and other works those point at (public-domain CC0 data, via QLever). One TSV per step in <outdir>; a finished
// step is skipped and every batch is saved as it arrives (<file>.<n>.part), so the script can be re-run after an interruption.
// One query per property and batch of 50,000 ids: a query with many OPTIONALs multiplies rows (20 actors × 5 producers ...),
// and a BIND or UNION makes QLever read the whole property for every batch.
// Usage: node tools/fetch-works.js <outdir> <people-raw-dir> [--dry]
//   <people-raw-dir> holds person-info.tsv from the People download: the people in it need nothing more.
const fs = require("fs"), path = require("path");
const { tsv, query } = require("./fetch-wikidata.js");

// the catalog's kinds of work, by category
const KINDS = {
  film: ["Film", "Animated film"],
  tv: ["Television series", "Television program", "Miniseries", "Animated web series", "Original net animation series"],
  music: ["Album", "Single", "Musical work/composition", "Song", "Extended play"],
  game: ["Video game", "Video game compilation", "Video game mod", "Cancelled/unreleased video game"],
  book: ["Literary work", "Written work", "Book"],
  comic: ["Manga series", "Comic book series", "Comic book"],
  painting: ["Painting", "Painting series"],
};
const SERIES = new Set(["film", "tv", "book", "game", "comic"]); // "follows" and series: not a song's previous single
// performer, composer, lyrics by, producer, director, screenwriter, cast member, author, creator, developer, designer,
// illustrator, programmer
const WHO = ["P175", "P86", "P676", "P162", "P57", "P58", "P161", "P50", "P170", "P178", "P287", "P110", "P943"];
// based on, inspired by, samples, follows; genre (music only), art movement (paintings only)
const LINK = { P144: () => true, P941: () => true, P5707: () => true, P155: c => SERIES.has(c), P136: c => c === "music", P135: c => c === "painting" };
const HOWS = ["P144", "P941", "P5707", "P155"]; // the links between works, read backwards for What it inspired
const ADULT = "porn|hentai|eroge|sexploitation|pink film"; // genres and classes of later works that are left out
const CATALOG = path.join(__dirname, "..", "catalog");

// kind index -> category, and every catalog item: "Q<n>" -> kind index
function catalog() {
  const meta = JSON.parse(fs.readFileSync(path.join(CATALOG, "meta.json"), "utf8"));
  const byName = new Map(Object.entries(KINDS).flatMap(([c, names]) => names.map(n => [n, c])));
  const cats = new Map(meta.kinds.map((k, i) => [i, byName.get(k[0])]).filter(([, c]) => c));
  const missing = [...byName.keys()].filter(n => !meta.kinds.some(k => k[0] === n));
  if (missing.length) throw new Error("kinds not in the catalog: " + missing.join(", "));
  const kind = new Map();
  for (const f of fs.readdirSync(path.join(CATALOG, "i")))
    for (const [q, r] of Object.entries(JSON.parse(fs.readFileSync(path.join(CATALOG, "i", f), "utf8")))) kind.set("Q" + q, r[5]);
  return { cats, kind };
}
// the works: "Q<n>" -> category
function workIds({ cats, kind } = catalog()) {
  return new Map([...kind].filter(([, k]) => cats.has(k)).map(([q, k]) => [q, cats.get(k)]));
}
module.exports = { KINDS, SERIES, WHO, LINK, catalog, workIds };

const BATCH = 50000, QID = /^Q\d+$/;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const save = (file, body) => { fs.writeFileSync(file + ".part", body); fs.renameSync(file + ".part", file); };
const EXTRA = `PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
PREFIX pq: <http://www.wikidata.org/prop/qualifier/>
`;
const Q = {
  prop: p => vals => `SELECT ?x ?v WHERE { ${vals} ?x wdt:${p} ?v }`,
  series: vals => `${EXTRA}SELECT ?x ?s ?n WHERE { ${vals} ?x p:P179 ?st . ?st ps:P179 ?s . OPTIONAL { ?st pq:P1545 ?n } }`,
  // every OPTIONAL is one plain triple and every expression is worked out after the joins (see PEOPLE in fetch-wikidata.js)
  ent: vals => `SELECT ?x ?l ?m ?d ?s (MIN(YEAR(?b)) AS ?born) (MIN(YEAR(?y)) AS ?died) (MIN(YEAR(?f)) AS ?from)
    (MIN(YEAR(?u)) AS ?to) (MIN(YEAR(?pd)) AS ?pub) (MIN(YEAR(?st)) AS ?start) (SAMPLE(STRAFTER(STR(?im), "FilePath/")) AS ?img)
    WHERE { ${vals} ?x wikibase:sitelinks ?s . OPTIONAL { ?x @en@rdfs:label ?l } OPTIONAL { ?x @mul@rdfs:label ?m }
    OPTIONAL { ?x @en@schema:description ?d } OPTIONAL { ?x wdt:P569 ?b } OPTIONAL { ?x wdt:P570 ?y } OPTIONAL { ?x wdt:P571 ?f }
    OPTIONAL { ?x wdt:P576 ?u } OPTIONAL { ?x wdt:P577 ?pd } OPTIONAL { ?x wdt:P580 ?st } OPTIONAL { ?x wdt:P18 ?im } }
    GROUP BY ?x ?l ?m ?d ?s`,
  rev: p => vals => `SELECT ?x ?v WHERE { ${vals.replace("VALUES ?x", "VALUES ?v")} ?x wdt:${p} ?v }`, // what points at the batch
  cls: vals => `SELECT ?x ?c WHERE { ${vals} ?x wdt:P31 ?c }`,
  en: vals => `SELECT ?x WHERE { ${vals} ?a schema:about ?x . ?a schema:isPartOf <https://en.wikipedia.org/> }`,
  members: vals => `SELECT ?x ?v WHERE { ${vals} ?x wdt:P527 ?v }`,
  memberOf: vals => `SELECT ?x ?v WHERE { ${vals} ?v wdt:P463 ?x }`, // asked from the member's side
  label: vals => `SELECT ?x ?l WHERE { ${vals} ?x @en@rdfs:label ?l }`,
  adult: p => vals => `SELECT ?x ?v WHERE { ${vals} ?x wdt:${p} ?v . ?v @en@rdfs:label ?l FILTER(REGEX(?l, "${ADULT}", "i")) }`,
};

let dry = false;
// one query per batch of ids, sorted as QLever stores them; returns the batch files
async function batched(file, name, ids, make) {
  ids = [...new Set(ids)].sort();
  if (dry) { console.log(`${name}: ${ids.length} ids, ${Math.ceil(ids.length / BATCH)} queries; ${make("VALUES ?x { … }").replace(/\s+/g, " ").slice(0, 160)}`); return []; }
  const parts = [];
  for (let i = 0; i < ids.length; i += BATCH) {
    const part = `${file}.${i / BATCH}.part`;
    parts.push(part);
    if (fs.existsSync(part)) continue;
    const { text, secs } = await query(name, make(`VALUES ?x { ${ids.slice(i, i + BATCH).map(q => "wd:" + q).join(" ")} }`));
    if (!text.endsWith("\n")) throw new Error(`${name}: the result was cut off`); // a broken stream, not a short list
    fs.writeFileSync(part, text);
    console.log(`${name}: ${Math.min(i + BATCH, ids.length)} of ${ids.length}, ${text.split("\n").length - 2} rows, ${secs} s`);
    await sleep(1000);
  }
  return parts;
}
// joins the batch files into <file> (the header of the first, then every row) and removes them
function join(file, parts, header) {
  if (dry) return;
  const rows = parts.flatMap(p => fs.readFileSync(p, "utf8").split("\n").slice(1).filter(Boolean));
  save(file, header + "\n" + rows.join("\n") + "\n");
  for (const p of parts) fs.rmSync(p);
  console.log(`${path.basename(file)}: ${rows.length} rows, ${(fs.statSync(file).size / 1e6).toFixed(1)} MB`);
}
// one property at a time over its ids; rows ?w ?p ?v, item values only
async function perProp(file, name, props, idsOf) {
  const parts = [];
  for (const [p, make] of props) for (const part of await batched(`${file}.${p}`, `${name} ${p}`, idsOf(p), make)) parts.push([p, part]);
  if (dry) return;
  const rows = parts.flatMap(([p, part]) => tsv(part).filter(([, v]) => QID.test(v)).map(([w, v]) => `${w}\t${p}\t${v}`));
  save(file, "?w\t?p\t?v\n" + rows.join("\n") + "\n");
  for (const [, part] of parts) fs.rmSync(part);
  console.log(`${path.basename(file)}: ${rows.length} rows, ${(fs.statSync(file).size / 1e6).toFixed(1)} MB`);
}

if (require.main === module) (async () => {
  const [out, peopleDir] = process.argv.slice(2).filter(a => !a.startsWith("--"));
  dry = process.argv.includes("--dry");
  if (!out || !peopleDir) throw new Error("usage: node tools/fetch-works.js <outdir> <people-raw-dir> [--dry]");
  fs.mkdirSync(out, { recursive: true });
  const cat = catalog(), works = workIds(cat), inCatalog = q => cat.kind.has(q);
  const people = new Set(tsv(path.join(peopleDir, "person-info.tsv")).map(r => r[0]));
  const byCat = {};
  for (const c of works.values()) byCat[c] = (byCat[c] || 0) + 1;
  console.log(`${works.size} works: ${Object.entries(byCat).map(([c, n]) => `${c} ${n}`).join(", ")}; ${people.size} people in the People download`);
  const file = n => path.join(out, n + ".tsv"), have = n => fs.existsSync(file(n)) && fs.statSync(file(n)).size > 0;
  const step = async (n, run) => { if (have(n)) console.log(`${n}: already downloaded`); else await run(file(n)); };
  const rows = n => have(n) ? tsv(file(n)) : [];
  const ids = [...works.keys()];

  await step("work-who", f => perProp(f, "work-who", WHO.map(p => [p, Q.prop(p)]), () => ids));
  await step("work-link", f => perProp(f, "work-link", Object.keys(LINK).map(p => [p, Q.prop(p)]), p => ids.filter(q => LINK[p](works.get(q)))));
  await step("work-series", async f => join(f, await batched(f, "work-series", ids.filter(q => SERIES.has(works.get(q))), Q.series), "?w\t?s\t?n"));
  if (dry && !have("work-who")) return console.log("(the later steps need the tables above)");

  // the entities: makers not in the People data; earlier works and genres not in the catalog; every series (to drop lists)
  const makers = new Set(rows("work-who").map(r => r[2]));
  const genres = new Set(rows("work-link").filter(r => r[1] === "P136" || r[1] === "P135").map(r => r[2]));
  const first = new Set([...[...makers].filter(q => !people.has(q)), ...rows("work-link").map(r => r[2]).filter(q => !inCatalog(q)),
    ...rows("work-series").map(r => r[1]).filter(q => QID.test(q))]);
  const entities = async (sfx, set) => {
    const list = [...set];
    await step("work-ent" + sfx, async f => join(f, await batched(f, "work-ent" + sfx, list, Q.ent), "?x\t?l\t?m\t?d\t?s\t?born\t?died\t?from\t?to\t?pub\t?start\t?img"));
    await step("work-cls" + sfx, async f => join(f, await batched(f, "work-cls" + sfx, list, Q.cls), "?x\t?c"));
    await step("work-en" + sfx, async f => join(f, await batched(f, "work-en" + sfx, list, Q.en), "?x"));
  };
  await entities("", first);

  // groups: the makers that are not people; their members and influences. Genres: their parents.
  const human = new Set(rows("work-cls").filter(r => r[1] === "Q5").map(r => r[0]));
  const groups = [...makers].filter(q => first.has(q) && !human.has(q));
  await step("work-member", async f => {
    const a = await batched(f + ".a", "work-member P527", groups, Q.members), b = await batched(f + ".b", "work-member P463", groups, Q.memberOf);
    if (dry) return;
    const lines = [...a.flatMap(p => tsv(p).map(r => [...r, "P527"])), ...b.flatMap(p => tsv(p).map(r => [...r, "P463"]))]
      .filter(([, v]) => QID.test(v)).map(([g, v, p]) => `${g}\t${p}\t${v}`);
    save(f, "?g\t?p\t?m\n" + lines.join("\n") + "\n");
    for (const p of [...a, ...b]) fs.rmSync(p);
    console.log(`work-member: ${lines.length} rows`);
  });
  await step("work-infl", async f => join(f, await batched(f, "work-infl", groups, Q.prop("P737")), "?g\t?i"));
  await step("work-up", async f => join(f, await batched(f, "work-up", [...genres], Q.prop("P279")), "?g\t?u"));

  // the second pass: members, influences and parent genres not known yet
  const known = q => first.has(q) || people.has(q);
  const second = new Set([...rows("work-member").map(r => r[2]), ...rows("work-infl").map(r => r[1]),
    ...rows("work-up").map(r => r[1]).filter(q => !inCatalog(q))].filter(q => QID.test(q) && !known(q)));
  await entities("2", second);
  const classes = new Set([...rows("work-cls"), ...rows("work-cls2")].map(r => r[1]).filter(q => QID.test(q)));
  await step("work-clslabel", async f => join(f, await batched(f, "work-clslabel", [...classes], Q.label), "?c\t?l"));

  // What it inspired: the works that point back at one (based on it, inspired by it, sampling it, its sequel; rows ?later ?p ?work),
  // and the later works outside the catalog that aren't known yet
  await step("work-later", f => perProp(f, "work-later", Object.keys(LINK).filter(p => HOWS.includes(p)).map(p => [p, Q.rev(p)]), p => ids.filter(q => LINK[p](works.get(q)))));
  const seen = new Set([...rows("work-ent"), ...rows("work-ent2")].map(r => r[0]));
  await entities("3", new Set(rows("work-later").map(r => r[0]).filter(q => QID.test(q) && !inCatalog(q) && !people.has(q) && !seen.has(q))));
  const labelled = new Set(rows("work-clslabel").map(r => r[0]));
  const classes3 = new Set(rows("work-cls3").map(r => r[1]).filter(q => QID.test(q) && !labelled.has(q)));
  await step("work-clslabel3", async f => join(f, await batched(f, "work-clslabel3", [...classes3], Q.label), "?c\t?l"));
  // later works whose genre or class is pornography: porn parodies are "based on" famous works, and are left out (rows ?w ?p ?v)
  const laterIds = rows("work-later").map(r => r[0]).filter(q => QID.test(q));
  await step("work-adult", f => perProp(f, "work-adult", ["P136", "P31"].map(p => [p, Q.adult(p)]), () => laterIds));
  if (!dry) console.log("done");
})().catch(e => { console.error(e.message); process.exit(1); });

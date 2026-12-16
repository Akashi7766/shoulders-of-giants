// Builds the static catalog from the Wikidata tables that fetch-wikidata.js downloaded:
//   catalog/meta.json       item count, shard layout, kinds of thing
//   catalog/s/<prefix>_.json search shards: [qid number, name, kind index, year or null, Wikipedias, short description?, other names?,
//                            icon if not its kind's?], best known first (a missing middle field is 0)
//   catalog/i/<n>.json       items by qid number % SHARDS (record layout: see FIELDS below)
//   catalog/p/<n>.json       people by qid number % PSHARDS (record layout: see "person record" below); they are in the search shards too
//   catalog/k/<kind>.json    the 100 best-known things of each kind, for Browse
//   faces.js                 portraits for the people named in data.js
// Usage: node tools/build-catalog.js <raw-dir>
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const { tsv, titlesOf, resolver } = require("./fetch-wikidata.js");
const { CONCEPTS } = require("./concepts.js");
const { INVENTIONS } = require("../data.js");

const RAW = process.argv[2];
if (!RAW) throw new Error("usage: node tools/build-catalog.js <raw-dir>");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "catalog");
const LIMIT = 500000, SHARDS = 2000, MAX_SHARD = 2500, TOP = 300;
// Record fields, in order (trailing empty ones are left off):
const FIELDS = ["name", "description", "year", "wikipedia title (0 = same as name)", "image (0 = none)", "kind index",
  "icon", "built on [[chart id, why]]", "people [[name, image, born, died, role, qid]]", "makers [[name, role]]",
  "countries", "links [[code, label, qid number or chart id or 0]]"];
// Wikidata classes that are services, broadcasts, works, wiki pages or other non-things: being any of these drops an item
// (radio and TV, schools, train and bus services, proteins and enzymes, wiki pages, scientific papers,
// asteroids, comets, galaxies, star clusters and exoplanets, taxa and anatomy, diseases, "X in country" overviews, speeches).
const EXCLUDE = new Set(`Q14350 Q2001305 Q561068 Q1555508 Q2635894 Q526877 Q1080794 Q4671329 Q5155053 Q269770 Q15141321
  Q91908084 Q67454740 Q5421693 Q3240003 Q98374631 Q8054 Q2023000 Q17146139 Q18711811 Q15184295 Q116152754 Q1616075
  Q13442814 Q4167410 Q4167836 Q13406463
  Q3863 Q217526 Q265392 Q59423687 Q6592 Q12136 Q112193867 Q929833 Q67015883 Q84467700 Q67101749 Q417841
  Q10876391 Q554211 Q64801076 Q104666804 Q74817647
  Q2488 Q192078 Q318 Q184348 Q195577 Q44559 Q11416914 Q1060455 Q1632885 Q11387 Q11276 Q168845 Q13632 Q11282
  Q16521 Q55983715 Q112826905 Q5058355 Q21296145 Q420927 Q81505329 Q1356230 Q429795 Q55276680 Q110812553
  Q6256 Q3624078 Q5107 Q2418896 Q5852411 Q1620908 Q46395 Q11687019 Q14192199 Q161243 Q183273 Q429088 Q25295 Q17272482 Q12143
  Q22675015 Q104934 Q264647 Q14860489 Q751989 Q118733587 Q2996394 Q483247 Q1816844 Q16317911 Q7257 Q12909644 Q130583773
  Q1795024 Q131024057 Q6171451 Q23038290 Q18347143 Q465299 Q7881 Q28947902 Q26401003 Q988343 Q936531 Q20011319 Q7187 Q172847
  Q78782478 Q3965281 Q1936581 Q126678382 Q14946528 Q15632617 Q1748957 Q2324916 Q7132456 Q17561488 Q238354 Q11483816 Q18340514
  Q16945799 Q9262 Q13411064 Q89918337 Q89876803 Q88904619 Q69502391 Q1022147 Q50331459 Q964162 Q10874184 Q60442637 Q12068123
  Q2583015 Q124126697 Q152018 Q152081 Q328468 Q153813 Q1070290 Q5996900 Q628505 Q22706 Q1507792 Q1758690 Q872181 Q66742026`.split(/\s+/));
// (and from the third review: countries, continents and territories, time zones, particles and quantities, ideologies,
// star signs, fossils and remains, anatomy and genes, mineral groups, fictional people, state visits and summits,
// events, military units and train services; ghettos, concentration and prison camps ("what did it take to make" is no
// question to ask of them), number plates, police forces and scouting groups)
// Organisations, honours, places and natural features: an item that is only these is dropped
// (a museum that is also a charity stays).
const NOT_MADE = new Set(`Q43229 Q4830453 Q6881511 Q891723 Q783794 Q163740 Q192283 Q249556 Q708676 Q2742167 Q4287745
  Q3918 Q3914 Q917182 Q618779 Q193622 Q223371 Q486972
  Q23397 Q4022 Q8502 Q23442 Q34038 Q35509 Q35666 Q8072 Q39594 Q37901 Q54050 Q46831 Q165 Q9430 Q40080 Q12089225 Q24034552 Q1293220
  Q82794 Q2221906 Q34763 Q33837 Q1402592 Q7631958 Q2399626 Q107539372 Q5872288 Q11514315 Q15401633 Q30634609 Q192909
  Q11862829 Q2465832 Q26256810 Q2267705 Q1936384 Q28640 Q12737077 Q211364 Q1550643 Q18673030 Q165740 Q7299618 Q2180497 Q1370617
  Q1406161 Q1114461 Q3658341 Q15831596 Q1569167 Q4551254 Q5001853 Q22687823 Q3406098`.split(/\s+/));
// (also regions, periods, designations, fields of study, professions, principles, characters, funds, prayers: Cybernetics, Tenor,
// but Education is also a service and Rapid transit also a network)
// Things nobody made, and ideas: stars, galaxies, moons, comets, meteorites and sky sources; theorems, laws, hypotheses,
// theories and paradoxes. Being one of these or of any subclass of them drops an item (the CfA2 Great Wall, Jeans instability).
const NATURAL = new Set(`Q318 Q42372 Q1133705 Q15922837 Q27521 Q845371 Q1491746 Q204107 Q523 Q3937 Q11276 Q168845 Q83373 Q4360
  Q2537 Q60186 Q3863 Q3559 Q44559 Q1022867 Q2199 Q8928 Q101600 Q1931185 Q67206691 Q2154519 Q41872 Q207436 Q22247
  Q41719 Q65943 Q319141 Q214070 Q408891 Q9357058 Q3239681 Q11345 Q483372 Q207505 Q28113351 Q9357091 Q159535 Q899137 Q186150 Q7189713 Q785260 Q2347178 Q173227 Q1396667
  Q634 Q13890 Q55818 Q25276 Q12143 Q180184 Q12748`.split(/\s+/)); // planets, double stars, craters, isotopes, time zones, sediment, fossil fuels
// Mountains, minerals and rocks (and their subclasses): an item that is nothing else is dropped (Mount Etna, Granite),
// but not a mosque on a hill (Temple Mount) or a synthetic diamond
const ROCKY = new Set("Q8502 Q7946 Q8063".split(" "));
// Quantities, radiation and diseases: an item that is one of these, or a direct subclass, is an idea or nature (Velocity, Tumor);
// deeper down Wikidata's links go astray (a book is a "quantity" of text, coffee a "number")
const ABSTRACT = new Set("Q107715 Q71550700 Q11349892 Q1094654 Q1216998 Q12136 Q18335".split(" "));
// Airports, stations and currencies (and their subclasses): their codes (GPS, TV$) are not names people search them by
const CODED = new Set("Q1248784 Q55488 Q928830 Q494829 Q8142".split(" "));
const JUNK = /^(Template|Module|Category|Wikipedia|Portal|Help|File|Draft|Book|TimedText|MediaWiki|User|Special|List of|Lists of|Index of|Outline of|Timeline of)\b/;

// Each table may have a works part (w-<name>.tsv, from the second download); rows about items already in the main set are skipped.
const ITEM_TABLES = new Set(["set", "label", "mul", "desc", "cls", "rel", "date", "date2", "img", "who", "place", "alias", "malias"]);
let mainQ = null;
function read(name) {
  const t0 = Date.now(), file = path.join(RAW, name + ".tsv"), wfile = path.join(RAW, "w-" + name + ".tsv");
  let rows = fs.existsSync(file) ? tsv(file) : [];
  if (fs.existsSync(wfile)) {
    if (!mainQ) mainQ = new Set(tsv(path.join(RAW, "set.tsv")).map(r => r[0]));
    const more = tsv(wfile);
    rows = rows.concat(ITEM_TABLES.has(name) ? more.filter(r => !mainQ.has(r[0])) : more);
  }
  console.log(`read ${name}: ${rows.length} rows (${Date.now() - t0} ms)`);
  return rows;
}
const qn = q => +q.slice(1);
const push = (m, k, v) => (m.get(k) || m.set(k, []).get(k)).push(v);
const fold = s => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

// ---------- the hand-made charts ----------
const byId = new Map(INVENTIONS.map(n => [n.id, n]));
const rootsCache = new Map();
function rootsOf(id) {
  if (!rootsCache.has(id)) {
    const seen = new Set();
    (function walk(m) { for (const p in m.needs) if (!seen.has(p)) { seen.add(p); walk(byId.get(p)); } })(byId.get(id));
    rootsCache.set(id, seen);
  }
  return rootsCache.get(id);
}

// ---------- Wikipedia titles -> Wikidata ids ----------
const resolve = resolver(read("names"));
const curQ = new Map(), curImg = new Map(); // Wikidata id -> chart id; chart id -> picture
const curRows = new Map(read("curated").map(r => [r[0], r]));
const setRows = read("set"), setTitle = new Map(setRows.map(([q, , t]) => [t, q])); // a chart newer than the downloads: its article's own item
for (const n of INVENTIONS) {
  const r = curRows.get(n.wiki), q = r ? r[1] : resolve(n.wiki) || setTitle.get(n.wiki);
  if (q && !curQ.has(q)) curQ.set(q, n.id);
  if (r && r[2]) curImg.set(n.id, r[2].replace(/%20/g, "_"));
}
// a chart is also the best-known thing with its own name (the tv chart's article is "History of television", but it is Television too),
// and the same thing as these, so the catalog never shows a second copy of it
const SAME = { Q44: "fermentation", Q282: "fermentation", Q195: "cacao", Q22657: "concrete", Q12493: "arch",
  Q25956: "space_station", Q148578: "space_telescope", Q296955: "oil_paint",
  Q12570: "suspension_bridge", Q11474: "bakelite" }; // the ISS and Hubble charts tell the story of space stations and telescopes
const plain = t => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").map(w => w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w).join(" ");
const chartOfName = new Map(INVENTIONS.map(n => [plain(n.name), n.id])), sameName = new Map();
for (const [q, sl, t] of setRows) { const id = chartOfName.get(plain(t)); if (id && +sl >= 20 && !(sameName.get(id)?.[1] >= +sl)) sameName.set(id, [q, +sl]); } // 20+: not "Power Grid" the board game
for (const [id, [q]] of sameName) if (!curQ.has(q)) curQ.set(q, id);
for (const q in SAME) if (!curQ.has(q)) curQ.set(q, SAME[q]);
console.log(`charts that are also a thing with their name: ${sameName.size}`);
const rowsByQ = new Map(), unresolved = [];
CONCEPTS.forEach(([id, titles], i) => {
  assert(byId.has(id), `concepts.js: unknown chart id ${id}`);
  for (const t of titlesOf(titles)) { const q = /^Q\d+$/.test(t) ? t : resolve(t); if (q) push(rowsByQ, q, i); else unresolved.push(t); }
});
const parents = new Map(), classRows = new Map(); // class -> concept row -> subclass-of steps up to it
for (const [c, p] of read("p279")) push(parents, c, p);
const within = roots => { // is a class one of the roots or a subclass of one (any depth)
  const memo = new Map(), up = c => { if (!memo.has(c)) { memo.set(c, false); memo.set(c, roots.has(c) || (parents.get(c) || []).some(up)); } return memo.get(c); };
  return up;
};
const natural = within(NATURAL), coded = within(CODED), rocky = within(ROCKY);
const closer = (rows, r, d) => { if (!(rows.get(r) <= d)) rows.set(r, d); };
function rowsOfClass(c) { // concept rows reached by walking up subclass-of links from c (c itself included)
  if (!classRows.has(c)) {
    const rows = new Map((rowsByQ.get(c) || []).map(r => [r, 0]));
    classRows.set(c, rows); // a loop in the links stops here
    for (const p of parents.get(c) || []) for (const [r, d] of rowsOfClass(p)) closer(rows, r, d + 1);
  }
  return classRows.get(c);
}
// only the closest concepts count: far enough up, everything is a "mathematical object" or a "physical property"
const nearest = rows => { const min = Math.min(...rows.values()); return min > 6 ? [] : [...rows].filter(([, d]) => d === min).map(([r]) => r); };

// ---------- pick the items ----------
const cls = new Map();
for (const [q, p, v] of read("cls")) push(cls, qn(q), [p, v]);
let cand = [];
const dropped = [];
for (const [q, s, t] of setRows) {
  if (JUNK.test(t) || curQ.has(q)) continue;
  const c = cls.get(qn(q)) || [], p31 = c.filter(([p]) => p === "P31").map(([, v]) => v), p279 = c.filter(([p]) => p === "P279").map(([, v]) => v);
  if (p31.some(v => EXCLUDE.has(v)) || (p31.length && p31.every(v => NOT_MADE.has(v)))) continue;
  if (natural(q) || c.some(([, v]) => natural(v) || ABSTRACT.has(v)) // a galaxy, or a kind of galaxy
    || (p31.length ? p31.every(v => NOT_MADE.has(v) || rocky(v)) : p279.length && p279.every(v => rocky(v)))) { dropped.push([+s, t]); continue; }
  cand.push({ q: qn(q), s: +s, t });
}
console.log(`not things: ${dropped.length}, best known: ${dropped.sort((a, b) => b[0] - a[0]).slice(0, 30).map(x => x[1]).join(" | ")}`);
cand.sort((a, b) => b.s - a.s || a.q - b.q);
cand = cand.filter((x, i) => !i || x.q !== cand[i - 1].q).slice(0, LIMIT);
const items = new Map(cand.map(x => [x.q, x]));
const inSet = v => items.has(qn(v));
console.log(`picked ${items.size} items (fewest wiki links kept: ${cand[cand.length - 1].s})`);

const pick = (name, f) => { const m = new Map(); for (const r of read(name)) { const k = qn(r[0]); if (items.has(k)) f(m, k, r); } return m; };
const label = pick("label", (m, k, r) => m.set(k, r[1])), mul = pick("mul", (m, k, r) => m.set(k, r[1]));
const desc = pick("desc", (m, k, r) => m.set(k, r[1]));
// a chart with no picture of its own (one newer than the downloads) takes its item's
const noPic = new Map([...curQ].filter(([, id]) => !curImg.has(id)).map(([q, id]) => [qn(q), id])), img = new Map();
for (const [q, f] of read("img")) { const k = qn(q), file = f.replace(/%20/g, "_"); if (items.has(k)) img.set(k, file); else if (noPic.has(k)) curImg.set(noPic.get(k), file); }
// the downloads count BCE years from 0 (1 BCE is 0, 196 BCE is -195) when a date is given to the year;
// round centuries and millennia ("5th century BCE", -500) come as written
const histYear = y => y <= 0 && (y % 100 || y === 0) ? y - 1 : y;
const addDate = (m, k, [, p, y]) => { if (y !== "" && +y >= -3.5e6 && +y <= 2026) (m.get(k) || m.set(k, {}).get(k))[p] = histYear(+y); };
const dates = pick("date", addDate);
for (const [k, d] of pick("date2", addDate)) dates.set(k, Object.assign(d, dates.get(k)));
// ponytail: well-known things Wikidata gives no date; a download of more date properties would date more of them
for (const [q, y] of Object.entries({ Q97154240: 2020 })) if (items.has(qn(q)) && !dates.has(qn(q))) dates.set(qn(q), { P571: y });
const rels = pick("rel", (m, k, [, p, v, vl]) => push(m, k, [p, v, vl]));
const who = pick("who", (m, k, [, p, a, al]) => push(m, k, [p, a, al]));
// Wikidata's names for the countries data.js already has, so they count toward the right part of the world
const PLACE = { "United States": "USA", "United States of America": "USA", "United Kingdom": "UK", "England": "UK", "Scotland": "UK",
  "Wales": "UK", "Northern Ireland": "UK", "People's Republic of China": "China", "Czech Republic": "Czechia", "Kingdom of the Netherlands": "Netherlands",
  "Kingdom of Denmark": "Denmark", "Republic of China": "Taiwan", "Russian Federation": "Russia" };
const place = pick("place", (m, k, [, c]) => push(m, k, PLACE[c] || c));
const clsLabel = new Map(read("clslabel"));
const people = new Map(read("people").map(([a, im, b, d]) => [a, [im ? im.replace(/%20/g, "_") : 0, b === "" ? null : histYear(+b), d === "" ? null : histYear(+d)]]));

// ---------- per item ----------
// first found wins; P1249 (earliest written record) is downloaded but not used: it dates the word, not the thing (pencil sharpener 8 BCE)
const YEAR_FROM = ["P575", "P571", "P577", "P1619", "P729", "P606", "P1191", "P7124", "P580"];
// except that a book or film dates from when it came out, not when the writing began (Harry Potter 1997, not 1990);
// a publication long after is a later version (SQL's 1986 standard, a 1767 printing of Messiah), unless it is a book
// (Pride and Prejudice, 1813); and an inception 20 to 200 years after it came out is a later edition or a mistake (Oliver
// Twist, 1839, not 2026; Dumbo, 1941, not 2000). ponytail: further apart, the publication date is the mistake (Melmoth the
// Wanderer, "67"), or the text is far older than the thing (an 11th-century copy of a 776 book)
const BOOK = new Set(["Q7725634", "Q8261", "Q47461344", "Q571"]);
const yearOf = k => {
  const d = dates.get(k); if (!d) return null;
  const late = d.P577 - d.P571, most = (cls.get(k) || []).some(([p, v]) => p === "P31" && BOOK.has(v)) ? 30 : 10;
  if (!("P575" in d) && (late > 0 && late <= most || late <= -20 && late >= -200)) return d.P577;
  for (const p of YEAR_FROM) if (p in d) return d[p]; return null;
};
// chemical elements were found, not made, except those first made in reactors and accelerators: technetium (1937) and after
for (const k of [...items.keys()]) if ((cls.get(k) || []).some(([p, v]) => p === "P31" && v === "Q11344") && !(yearOf(k) >= 1937)) items.delete(k);
const REL_WHY = { P186: l => `made of ${l}`, P2283: l => `uses ${l}`, P527: l => `its ${l}`, P144: l => `based on ${l}` };
// A linked thing names a step only when it is close to one: a chart itself, listed in concepts.js, or (for materials
// and what it is based on, like Windows 11 on Windows 10) one subclass-of step below a listed class.
// Further up, links get silly: a bicycle pedal is a lever (Newton), a Lego minifigure is a toy (stone tools).
const REL_DEPTH = { P186: 1, P144: 1, P2283: 0, P527: 0 }, SLIP = 25;
// in a long list of ingredients, sugar, salt, water and oil are seasoning, not what a thing is made of (pizza)
const SEASONING = new Set("Q11002 Q11254 Q283 Q42962".split(" "));
const DISCOVERY = new Set(["telescope", "space_telescope", "microscope", "germ_theory", "euclid", "turing", "newton", "electron",
  "quantum", "relativity", "periodic", "chemistry", "mendel"]);

function classRowsOf(k) { // concept rows reached from a thing and the classes it belongs to, with their distance
  const rows = new Map(rowsOfClass("Q" + k));
  for (const [, v] of cls.get(k) || []) for (const [r, d] of rowsOfClass(v)) closer(rows, r, d + 1);
  return rows;
}
const rowsOf = k => nearest(classRowsOf(k)); // the closest concept rows to the thing itself or its classes
function relSteps(p, v) { // chart ids that a link to v names closely enough
  const ids = new Set(curQ.has(v) ? [curQ.get(v)] : []), rows = inSet(v) ? classRowsOf(qn(v)) : rowsOfClass(v);
  const min = Math.min(...rows.values());
  if (min <= REL_DEPTH[p]) for (const [r, d] of rows) {
    const id = CONCEPTS[r][0];
    // what a thing is made of or has in it never needed a discovery (a bone flute or meat on the bone, no microscope),
    // and what is made with milk wasn't pasteurised (most cheese is raw milk): those charts come from what a thing is,
    // or what it uses ("uses Maxwell's equations")
    if (d === min && id !== "pasteurization" && !(DISCOVERY.has(id) && (d > 0 || p === "P186" || p === "P527"))) ids.add(id);
  }
  return ids;
}
function anchorsOf(k, year, est) { // est: a likely early year for an undated item
  const found = new Map(), rows = rowsOf(k);
  // its own kind's reason first: "walls of brick and stone" says more than "based on Humayun's tomb"
  for (const r of rows) { const [id, , why] = CONCEPTS[r]; if (!found.has(id)) found.set(id, { why, rel: false }); }
  const rl = rels.get(k) || [], made = rl.filter(([p]) => p === "P186").length;
  for (const [p, v, vl] of rl) {
    if (!REL_WHY[p] || (p === "P186" && made >= 3 && SEASONING.has(v))) continue;
    for (const id of relSteps(p, v)) if (!found.has(id)) found.set(id, { why: REL_WHY[p](vl), rel: true });
  }
  let list = [...found].map(([id, a]) => ({ id, ...a, y: byId.get(id).year }));
  // Steps newer than the thing go. If that leaves none and a step was only a little newer (a web host of 1997 and
  // cloud computing), it's a dating slip: take what that step was built on, with data.js's reason (the web, servers).
  // A big gap means a wrong match (bread and refined sugar): the kind's usual steps or plain tools fill in below.
  if (year != null) {
    const ok = list.filter(a => a.y <= year), back = new Map();
    if (!ok.length) for (const a of list) if (a.y - year <= SLIP) for (const [p, why] of Object.entries(byId.get(a.id).needs))
      if (byId.get(p).year <= year && !back.has(p)) back.set(p, { id: p, why, rel: false, y: byId.get(p).year });
    list = ok.length ? ok : [...back.values()];
  } else { // concepts.js rows naming this very thing date it (scissors are as old as forged blades, not their plastic handles)
    const own = new Set((rowsByQ.get("Q" + k) || []).map(r => CONCEPTS[r][0]));
    if (own.size) { const top = Math.max(...[...own].map(id => byId.get(id).year)); list = list.filter(a => !a.rel || a.y <= top); }
    const ok = est == null ? list : list.filter(a => a.y <= est || own.has(a.id)); // and are trusted over its kind's early year (a nylon umbrella)
    if (ok.length) list = ok;
  }
  const dated = list;
  list = tidy(list);
  // its icon is its own concept row's, even when that step is behind another (a chair is 🪑 though weaving came later);
  // a row whose chart is newer than the thing was a wrong match
  const own = rows.map(r => CONCEPTS[r]), rowIcon = (own.find(r => list.some(a => a.id === r[0])) || own.find(r => dated.some(a => a.id === r[0])))?.[3] || null;
  const discovery = rows.some(r => DISCOVERY.has(CONCEPTS[r][0]));
  return { list, rowIcon, icon: rowIcon || (list.length ? byId.get(list[0].id).icon : null), discovery };
}
// drop steps that are already behind another step, newest first, at most three
const tidy = list => list.filter(a => !list.some(b => b !== a && rootsOf(b.id).has(a.id))).sort((a, b) => b.y - a.y || b.rel - a.rel).slice(0, 3);

// kind = the item's most common class across the catalog (P31, or P279 for kinds of things). When every P31 is only a label
// such as "car model", "type of vehicle", "drink brand" or "product", the kind is the class that label names (car, vehicle,
// drink), else what the thing is a subclass of (Pfizer's vaccine is a COVID-19 vaccine).
const freq = new Map();
for (const k of items.keys()) for (const [p, v] of cls.get(k) || []) freq.set(v, (freq.get(v) || 0) + 1);
// labels that say little about a thing: only when nothing better is there
const VAGUE = new Set("Q19861951 Q167270 Q431289 Q2424752 Q1485500 Q1408229 Q63981612 Q8205328 Q223557 Q488383 Q35120 Q16889133 Q334166 Q109734237 Q189603".split(" "));
const byLabel = new Map(); // class label -> its commonest class
for (const [c, l] of clsLabel) if (!(freq.get(byLabel.get(l)) >= (freq.get(c) || 0))) byLabel.set(l, c);
const META = /^(?:type|class|kind) of (.+)$|^(.+) (?:brand|model|type|class|category|family)$/i;
const weak = v => VAGUE.has(v) || META.test(clsLabel.get(v)) || / product$/.test(clsLabel.get(v));
const kindsOf = k => { // candidate kinds, best first
  const c = (cls.get(k) || []).filter(([, v]) => clsLabel.has(v)), p31 = c.filter(([p]) => p === "P31"), out = [];
  const best = list => { let b = null; for (const [, v] of list) if (!b || freq.get(v) > freq.get(b)) b = v; if (b && !out.includes(b)) out.push(b); return b; };
  if (!best(p31.filter(([, v]) => !weak(v)))) {
    best(p31.map(([, v]) => { const m = META.exec(clsLabel.get(v)), n = m && byLabel.get(m[1] || m[2]); return [0, n && !VAGUE.has(n) ? n : null]; }).filter(([, n]) => n));
    best(c.filter(([p, v]) => p === "P279" && !VAGUE.has(v)));
  }
  best(p31.filter(([, v]) => !VAGUE.has(v))); best(c);
  return out;
};

const MIN_KIND = 40, KIND_NAME = { Q113145171: "Chemical", Q59199015: "Chemical", Q47154513: "Class of chemicals", Q8195619: "Food",
  Q39546: "Tool", Q8205328: "Object" };
const kindCands = new Map([...items.keys()].map(k => [k, kindsOf(k)])), kindN = new Map();
for (const [c] of kindCands.values()) if (c) kindN.set(c, (kindN.get(c) || 0) + 1);
function commonKind(c, vague) { // the kind itself if enough items share it, else its closest parent that is a common kind
  for (let level = [c], i = 0; i < 4 && level.length; i++, level = level.flatMap(x => parents.get(x) || [])) {
    const hit = level.find(x => kindN.get(x) >= MIN_KIND && (vague || !VAGUE.has(x)));
    if (hit) return hit;
  }
  return null;
}

const ROLE = { P61: "i", P170: "c", P84: "a", P287: "d", P176: "m", P178: "v", P50: "w", P57: "r", P86: "o", P175: "s" };
const LINK = { P279: "k", P186: "m", P2283: "u", P527: "p", P144: "b", P155: "a", P156: "n" };
const nice = s => /^[a-z][^A-Z]/.test(s) ? s[0].toUpperCase() + s.slice(1) : s;
const kinds = new Map(), kindIcons = new Map(), records = new Map();
const stats = { img: 0, year: 0, people: 0, faces: 0, links: 0, anchors: new Map(), byKind: 0, tools: 0 };
const kindC = new Map([...kindCands].map(([k, cs]) =>
  [k, cs.map(c => commonKind(c, false)).find(Boolean) || cs.map(c => commonKind(c, true)).find(Boolean) || null]));
// an undated item is checked against an early year for its kind (the 10th percentile of its dated ones),
// so undated toilet paper does not get antiseptic surgery behind it
const kindYears = new Map();
for (const k of items.keys()) { // per kind, and per its own narrower kind (COVID-19 vaccines are not as old as vaccines)
  const y = yearOf(k), c = kindC.get(k), r = kindCands.get(k)[0];
  if (y != null) for (const x of new Set([c, r])) if (x) push(kindYears, x, y);
}
const estYear = new Map([...kindYears].filter(([, ys]) => ys.length >= 10).map(([c, ys]) => [c, ys.sort((a, b) => a - b)[Math.floor(ys.length / 10)]]));
const estOf = k => estYear.get(kindCands.get(k)[0]) ?? estYear.get(kindC.get(k));
const anchors = new Map(), kindSteps = new Map(), kindAnchored = new Map(); // kind -> chart id -> [items, why]; kind -> items with steps
for (const k of items.keys()) {
  const year = yearOf(k), c = kindC.get(k), a = anchorsOf(k, year, year == null ? estOf(k) : null);
  anchors.set(k, a);
  if (c && a.list.length) {
    kindAnchored.set(c, (kindAnchored.get(c) || 0) + 1);
    const m = kindSteps.get(c) || kindSteps.set(c, new Map()).get(c);
    for (const x of a.list) (m.get(x.id) || m.set(x.id, [0, x.why]).get(x.id))[0]++;
  }
}
for (const [k, a] of anchors) { // nothing found: the steps most things of its kind share (if they do), else plain tools
  if (a.list.length) continue;
  const c = kindC.get(k), year = yearOf(k) ?? estOf(k), m = kindSteps.get(c) || new Map(), most = 0.4 * (kindAnchored.get(c) || 0);
  // a weapon is not what a kind is built on: nuclear tests are filed under military exercises, so every war game would get the bomb
  a.list = tidy([...m].filter(([id, [n]]) => n >= 5 && n >= most && id !== "atomic_bomb" && (year == null || byId.get(id).year <= year))
    .sort((x, y) => y[1][0] - x[1][0]).slice(0, 2).map(([id, [, why]]) => ({ id, why, y: byId.get(id).year, rel: false })));
  if (a.list.length) stats.byKind++;
  else { stats.tools++; a.list = [year != null && year < -3.3e6 ? { id: "sticks", why: "the simplest tools", y: -3.5e6 } : { id: "stone_tools", why: "made with tools", y: -3.3e6 }]; }
  a.icon = byId.get(a.list[0].id).icon;
}
// two things with one name (two "iPhone"s): the less known ones go by their article title, "iPhone (1st generation)"
const baseName = (k, it) => nice(label.get(k) || mul.get(k) || it.t.replace(/ \([^)]*\)$/, "")), firstNamed = new Map(), baseN = new Map();
for (const [k, it] of items) { const b = baseName(k, it).toLowerCase(); if (!firstNamed.has(b)) firstNamed.set(b, k); baseN.set(b, (baseN.get(b) || 0) + 1); } // items are best known first
const lookAlike = new Set([...items].filter(([k, it]) => baseN.get(baseName(k, it).toLowerCase()) > 1).map(([k]) => k)); // they also show a description
let retitled = 0;
for (const [k, it] of items) {
  const base = baseName(k, it), byTitle = firstNamed.get(base.toLowerCase()) !== k && / \(.+\)$/.test(it.t) && it.t.toLowerCase() !== base.toLowerCase();
  if (byTitle) retitled++;
  // Wikipedia titles start with a capital: keep the name's own "iPhone", add the title's "(1st generation)"
  const name = !byTitle ? base : it.t.toLowerCase().startsWith(base.toLowerCase() + " (") ? base + it.t.slice(base.length) : it.t, year = yearOf(k), a = anchors.get(k);
  const kc = kindC.get(k);
  let ki = -1;
  if (kc) {
    if (!kinds.has(kc)) kinds.set(kc, kinds.size);
    ki = kinds.get(kc);
    const ic = kindIcons.get(ki) || kindIcons.set(ki, { rows: new Map(), steps: new Map() }).get(ki), si = byId.get(a.list[0].id).icon;
    if (a.rowIcon) ic.rows.set(a.rowIcon, (ic.rows.get(a.rowIcon) || 0) + 1);
    ic.steps.set(si, (ic.steps.get(si) || 0) + 1);
  }
  const ppl = [], makers = [], seen = new Set();
  for (const [p, ag, al] of who.get(k) || []) {
    if (seen.has(ag) || /^(group of authors|various authors|anonymous|unknown)/i.test(al)) continue;
    seen.add(ag);
    const role = p === "P61" && a.discovery ? "f" : ROLE[p];
    if (people.has(ag)) { if (ppl.length < 4) ppl.push([al, ...people.get(ag), role, qn(ag)]); }
    else if (makers.length < 3) makers.push([al, role]);
  }
  const links = [], per = {};
  const addLink = (p, v, vl) => {
    const c = LINK[p];
    if (!c || !vl || (per[c] = (per[c] || 0) + 1) > 4 || links.length >= 16) return;
    links.push([c, nice(vl), curQ.get(v) || (inSet(v) ? qn(v) : 0)]);
  };
  for (const [p, v] of cls.get(k) || []) if (p === "P279") addLink(p, v, clsLabel.get(v));
  for (const [p, v, vl] of rels.get(k) || []) addLink(p, v, vl);
  const rec = [name, desc.get(k) || 0, year, it.t === name ? 0 : it.t, img.get(k) || 0, ki, a.icon,
    a.list.map(x => [x.id, x.why]), ppl, makers, [...new Set(place.get(k) || [])].slice(0, 3), links];
  while (rec.length > 7 && (!rec[rec.length - 1] || !rec[rec.length - 1].length)) rec.pop();
  records.set(k, rec);
  if (rec[4]) stats.img++;
  if (year != null) stats.year++;
  if (ppl.length) stats.people++;
  if (ppl.some(p => p[1])) stats.faces++;
  if (links.length) stats.links++;
  for (const x of a.list) stats.anchors.set(x.id, (stats.anchors.get(x.id) || 0) + 1);
  for (const x of a.list) assert(byId.has(x.id) && (year == null || byId.get(x.id).year <= year), `Q${k}: bad step ${x.id}`);
}
// A kind's icon: one picked by hand for kinds whose things share no chart (devices, products) or whose charts' icons
// mislead (a bus is not a truck), else the icon most of its things' own concept rows have, else most of their first steps.
// Things with no concept row of their own show their kind's icon, not their first step's (coffee is not a stew).
const KIND_ICON = { Device: "🔧", Material: "🧱", Product: "📦", Service: "🛎️", Technology: "🔬", Equipment: "🧰", "Work of art": "🖼️",
  "Extended play": "💿", Bus: "🚌", Medal: "🏅", "Military decoration": "🎖️", Lighthouse: "🗼", Drink: "🥤", "Amusement ride": "🎢",
  "Steel roller coaster": "🎢", "Roller coaster": "🎢", "Rolling stock": "🚃", Road: "🛣️", Street: "🛣️", Highway: "🛣️",
  "Human settlement": "🏘️", Organization: "🏢", Shipwreck: "⚓", "Art genre": "🎨", "Painting series": "🖼️", "Installation artwork": "🖼️",
  "Building material": "🧱", "Laboratory equipment": "🧪", "Trolleybus system": "🚎", "Protected area": "🏞️", "Planned community": "🏘️",
  Industry: "🏭", Education: "🎓", Trophy: "🏆", "Information system": "💾", "Technical system": "⚙️", "Computing platform": "💻",
  "Ship element": "⚓", "Themed area": "🎢", "Transit district": "🚉", Advertising: "📣", Marketing: "📣" };
// an icon most things share, not one a few happen to have (a painting series is not a chair); else a plain dot
const topOf = (m, n) => { const [ic, c] = [...m].sort((a, b) => b[1] - a[1])[0] || []; return c >= 0.3 * n && ic !== "🪨" ? ic : null; };
const sizeOf = m => [...m.values()].reduce((a, b) => a + b, 0);
const kindLabel = c => KIND_NAME[c] || nice(clsLabel.get(c));
const kindIcon = [...kinds.keys()].map((c, i) => { const { rows, steps } = kindIcons.get(i), n = sizeOf(steps);
  return KIND_ICON[kindLabel(c)] || topOf(rows, n) || topOf(steps, n) || "🔹"; });
for (const [k, rec] of records) if (rec[5] >= 0 && !anchors.get(k).rowIcon) rec[6] = kindIcon[rec[5]];

// ---------- people, for search: everyone named on a catalog item, and the people named in data.js ----------
// data.js names a person by name only: take the best-known person with that name who was alive at the time, or else
// a well-known one within a lifetime or so of it (Leeuwenhoek after the first microscopes, Santorio a century before
// Fahrenheit's thermometer, Feynman before quantum computers)
const when = new Map(), nameBest = new Map(), nearBest = new Map();
for (const n of INVENTIONS) for (const p of n.people) push(when, p, n.year);
// Namesakes the dates can't tell apart (two Bill Englishes alive in 1964): the one meant, or null when no one by that
// name on Wikidata is them, so they get no portrait and no wrong Wikipedia page
const PERSON_Q = { "John Harington": "Q686895", "Bernard Silver": "Q1026684", "Lu Ban": "Q574184", "Bill English": "Q2894943",
  "Ralph Baer": "Q70997", "Joe Becker": "Q6208549", "Lee Collins": "Q18098445", "Mark Davis": "Q3294042",
  "John O'Sullivan": "Q6251036", "Nasir Ahmed": "Q6951597", "Tom Brown": "Q29642404",
  "Jack Parry": null, "T. Natarajan": null, "E. A. Johnson": null, "György Bíró": null, "John Little": null, "Frank McNamara": null };
const LIFE = { Q6323842: [1931, 2021] }; // Wikidata slips, checked against Wikipedia: K. R. Rao was born in 1931, not 1961
for (const [n, q, s, im, b, d] of read("faces")) {
  if (n in PERSON_Q && PERSON_Q[n] !== q) continue;
  const ys = when.get(n), lo = Math.min(...ys), hi = Math.max(...ys);
  const [born, died] = LIFE[q] || [b === "" ? null : histYear(+b), d === "" ? null : histYear(+d)];
  const dated = born != null || died != null; // a namesake with no dates passes every date test, so it never counts
  const alive = n in PERSON_Q || dated && !((born != null && (born > hi || born < lo - 100)) || (died != null && died < lo - 5));
  const near = dated && +s >= 10 && !((born != null && born > hi + 150) || (died != null && died < lo - 100));
  const best = alive ? nameBest : near ? nearBest : null;
  if (best && !(best.get(n)?.s >= +s)) best.set(n, { q, s: +s, img: im ? im.replace(/%20/g, "_") : 0, born, died });
}
for (const [n, b] of nearBest) if (!nameBest.has(n)) nameBest.set(n, b);
// the few the name search missed (Marie Curie): the one person on a catalog list whose portrait file is named after them
const decodeFile = f => { try { return decodeURIComponent(f); } catch { return f; } };
for (const n of when.keys()) if (!nameBest.has(n) && !(n in PERSON_Q)) {
  const f = fold(n), hits = [...people].filter(([, [im]]) => im && fold(decodeFile(im).replace(/_/g, " ")).startsWith(f));
  // ponytail: their fame is unknown, so a middling 50 Wikipedias; a download of their own counts would rank them right
  if (hits.length === 1) { const [q, [img, born, died]] = hits[0]; nameBest.set(n, { q, s: 50, img, born, died }); }
}
// person record: [name, portrait (0 = none), born, died, hand-made chart ids, [[qid number, name, year, kind index, role, icon if not its kind's]], more]
const PSHARDS = 500, MAX_THINGS = 100, persons = new Map();
const personOf = (q, name, img, born, died) => persons.get(q) || persons.set(q, { name, img: img || 0, born, died, s: 0, charts: [], things: [] }).get(q);
for (const n of INVENTIONS) for (const name of n.people) {
  const b = nameBest.get(name);
  if (!b) continue;
  const per = personOf(b.q, name, b.img, b.born, b.died);
  per.s = Math.max(per.s, b.s);
  if (!per.charts.includes(n.id)) per.charts.push(n.id);
}
for (const [k, rec] of records) { // records are best known first, so each person's things are too
  const done = new Set();
  for (const [p, ag, al] of who.get(k) || []) {
    if (!people.has(ag) || done.has(ag) || /^(group of authors|various authors|anonymous|unknown)/i.test(al)) continue;
    done.add(ag);
    const per = personOf(ag, al, ...people.get(ag));
    // ponytail: a person's fame is guessed from their best-known thing (halved), unless data.js names them;
    // a download of people's own Wikipedia counts would rank them better
    per.s = Math.max(per.s, Math.round(items.get(k).s / 2));
    per.things.push([k, rec[0], rec[2] ?? null, rec[5], p === "P61" && anchors.get(k).discovery ? "f" : ROLE[p], rec[6]]);
  }
}
const PERSON = kinds.size;
kinds.set("person", PERSON);
kindIcon[PERSON] = "👤";
KIND_NAME.person = "Person";
// ---------- search filters: a kind's group is the nearest of these roots it is a subclass of (a tie goes to the group listed first) ----------
const GROUPS = [
  ["films", "Films & TV", "Q11424 Q15416 Q5398426 Q21191270 Q1259759"],
  ["music", "Music", "Q2188189 Q105543609 Q482994 Q134556 Q169930 Q7366 Q34379 Q273057"],
  ["software", "Software & games", "Q7889 Q131436 Q7397 Q35127 Q9143 Q166142 Q11410 Q8366 Q235557 Q132364 Q15836568 Q1668024"],
  ["books", "Books & art", "Q7725634 Q47461344 Q838948 Q3305213 Q860861 Q1002697 Q41298 Q5633421 Q87167 Q571 Q1004 Q11032"],
  ["vehicles", "Vehicles", "Q42889 Q11446 Q1229765 Q11436 Q1420 Q93301 Q40218 Q1414135 Q41291 Q26540 Q852190 Q59773381"],
  ["places", "Buildings & places", `Q41176 Q811979 Q811430 Q4989906 Q34442 Q12280 Q55488 Q1248784 Q62447 Q12323 Q839954 Q486972 Q174782 Q79007
    Q33506 Q728937 Q376799 Q22698 Q1107656 Q131681 Q57821 Q12284 Q44377 Q1370598 Q1076486 Q483110 Q39614 Q1497375 Q358`],
  ["machines", "Machines & devices", "Q1183543 Q11019 Q39546 Q728 Q22645 Q68 Q16798631 Q44167 Q11653 Q10273457 Q1751850"],
  ["food", "Food & drink", "Q2095 Q40050 Q746549 Q8195619 Q25403900 Q154 Q3314483 Q10943 Q7802 Q42527"],
  ["chemicals", "Chemicals & medicine", "Q11173 Q79529 Q214609 Q11344 Q37756 Q12140 Q134808 Q8386 Q17339814 Q28885102 Q169336 Q43460564 Q113145171 Q59199015 Q47154513 Q15711994"],
];
// no group, though Wikidata files them under art, documents or tools: money, medals and awards, standards, clothing
const UNGROUPED = new Set("Q8142 Q41207 Q47433 Q131647 Q618779 Q1788716 Q317623 Q15087423 Q11460 Q1065579".split(" "));
const rootGroup = new Map();
GROUPS.forEach(([, , roots], g) => { for (const q of roots.split(/\s+/)) rootGroup.set(q, g); });
function groupOf(level) { // level: the classes to start from; -1 = no group
  const seen = new Set(level);
  for (let d = 0; level.length && d < 10; d++) {
    const hits = level.filter(x => rootGroup.has(x)).map(x => rootGroup.get(x));
    if (hits.length) return Math.min(...hits);
    if (level.some(x => UNGROUPED.has(x))) return -1;
    level = level.flatMap(x => parents.get(x) || []).filter(x => !seen.has(x) && seen.add(x));
  }
  return -1;
}
// [name, icon, group] per kind
const kindList = [...kinds.keys()].map((c, i) => {
  const k = [kindLabel(c), kindIcon[i]], g = c === "person" ? -1 : groupOf([c]);
  return g < 0 ? k : [...k, g];
});
// A hand-made chart's group: that of the thing with its name (Telephone), else of the catalog things whose first step it is,
// when nearly all of them share one (Movies: films). Places don't count: roads hang off the wheel, airports off the airplane.
const CHART_GROUP = { // charts those rules miss or get wrong ("" = no group)
  machines: `wheel radio computer telegraph alto mouse lcd led oled white_led gpu modern_cpu mainframe hollerith z3 colossus ccd cmos_sensor
    arm_chip printer_3d quartz_watch vr_headset earbuds mems bulb clock abacus combustion_engine air_conditioner elevator vapor_compression
    seatbelt zipper ct_scan mri ecg ultrasound electromagnet`,
  vehicles: "bicycle modern_car liquid_rocket reusable_rocket draisine",
  software: "mp3 search_engine video_streaming online_shopping video_call ai_chatbot transformer bitcoin fortran public_key",
  books: "writing alphabet",
  food: "cacao fermentation pasteurization",
  chemicals: "nichrome aluminium steel iron copper synthetic_dye insulin anesthesia antiseptic",
  places: "arch hydroelectric textile_factory oil_well",
  "": "photoelectric",
};
const chartGroup = new Map(Object.entries(CHART_GROUP).flatMap(([key, ids]) => ids.split(/\s+/).map(id => [id, GROUPS.findIndex(([k]) => k === key)])));
for (const id of chartGroup.keys()) assert(byId.has(id), `CHART_GROUP: unknown chart id ${id}`);
const firstSteps = new Map(); // chart id -> group -> catalog things whose first step it is
for (const rec of records.values()) {
  const m = firstSteps.get(rec[7][0][0]) || firstSteps.set(rec[7][0][0], new Map()).get(rec[7][0][0]), g = kindList[rec[5]]?.[2] ?? -1;
  m.set(g, (m.get(g) || 0) + 1);
}
const chartGroups = {}, PLACES = GROUPS.findIndex(([k]) => k === "places");
for (const n of INVENTIONS) {
  const q = sameName.get(n.id)?.[0], m = firstSteps.get(n.id), all = m ? [...m.values()].reduce((a, b) => a + b, 0) : 0;
  let g = chartGroup.get(n.id) ?? (!q || UNGROUPED.has(q) ? -1 : rootGroup.has(q) ? rootGroup.get(q) : groupOf((cls.get(qn(q)) || []).map(([, v]) => v)));
  if (g < 0 && !chartGroup.has(n.id) && all >= 30) { const [bg, bn] = [...m].sort((a, b) => b[1] - a[1])[0]; if (bn >= 0.8 * all && bg !== PLACES) g = bg; }
  if (g >= 0) chartGroups[n.id] = g;
}
const yr = y => y < 0 ? `${-y} BCE` : String(y);
const lifeOf = (b, d) => b == null ? (d == null ? "" : `died ${yr(d)}`) : d == null ? `born ${yr(b)}` : `${yr(b)}–${yr(d)}`;
function personEntry(q, per) { // a search entry like an item's: [qid number, name, kind, no year, fame, life and count]
  const n = per.charts.length + per.things.length;
  return [qn(q), per.name, PERSON, null, per.s, [lifeOf(per.born, per.died), `${n} thing${n > 1 ? "s" : ""}`].filter(Boolean).join(" · ")];
}

// ---------- search shards ----------
const alias = pick("alias", (m, k, r) => push(m, k, r[1]));
for (const [k, list] of pick("malias", (m, k, r) => push(m, k, r[1]))) alias.set(k, [...(alias.get(k) || []), ...list]);
const words = s => { // search words: folded, apostrophes dropped, hyphenated words also joined ("ak47", "xray")
  const f = fold(s).replace(/['’‘`]/g, ""), w = f.split(/[^a-z0-9]+/);
  for (const c of f.split(/\s+/)) if (/[^a-z0-9]/.test(c)) w.push(c.replace(/[^a-z0-9]/g, ""));
  return w.filter(x => x.length >= 2);
};
const aliasesOf = new Map(); // up to three short other names that add new words ("PS5")
for (const [k, list] of alias) {
  const have = new Set(words(records.get(k)[0])), out = [], codes = (cls.get(k) || []).some(([p, v]) => p === "P31" && coded(v));
  for (const a of [...new Set(list)].sort((x, y) => x.length - y.length)) {
    if (codes && !/\p{Ll}/u.test(a)) continue; // "GPS" for Seymour Airport, "TV$" for the Tuvaluan dollar
    const w = words(a).filter(x => !have.has(x));
    if (!w.length || out.length >= 3) continue;
    out.push(a);
    for (const x of w) have.add(x);
  }
  if (out.length) aliasesOf.set(k, out);
}
const tokens = k => [...new Set([...words(records.get(k)[0]), ...(aliasesOf.get(k) || []).flatMap(words)])];
const short = d => d.length <= 48 ? d : d.slice(0, 47).replace(/[\s,;:(]+\S*$/, "") + "…";
function entry(k) { // [qid number, name, kind, year or null, Wikipedias, description if the name is shared, other names, icon if not its kind's]
  const rec = records.get(k), al = aliasesOf.get(k);
  const e = [k, rec[0], rec[5], rec[2] ?? null, items.get(k).s, lookAlike.has(k) && rec[1] ? short(rec[1]) : 0,
    al ? al.join("|") : 0, rec[5] >= 0 && kindList[rec[5]][1] === rec[6] ? 0 : rec[6]];
  while (e.length > 5 && !e[e.length - 1]) e.pop();
  return e;
}
// everything searchable, best known first (sort is stable, so items keep their order), so every shard is too
const ranked = [...[...items.keys()].map(k => ({ e: entry(k), toks: tokens(k), s: items.get(k).s })),
  ...[...persons].map(([q, per]) => ({ e: personEntry(q, per), toks: [...new Set(words(per.name))], s: per.s }))].sort((a, b) => b.s - a.s);
const count = new Map(); // prefix -> entries with a word starting with it
for (const { toks } of ranked) {
  const pre = new Set();
  for (const w of toks) for (let n = 2; n <= Math.min(w.length, 8); n++) pre.add(w.slice(0, n));
  for (const p of pre) count.set(p, (count.get(p) || 0) + 1);
}
const split = new Set([...count].filter(([p, c]) => c > MAX_SHARD && p.length < 8).map(([p]) => p));
const shards = new Map();
for (const { e, toks } of ranked) {
  const keys = new Set();
  for (const w of toks) {
    let n = 2;
    while (split.has(w.slice(0, n)) && w.length > n) n++;
    keys.add(w.slice(0, n));
    for (let m = 2; m <= n; m++) if (split.has(w.slice(0, m))) keys.add(w.slice(0, m)); // the short lists behind each split
  }
  for (const key of keys) { const s = shards.get(key) || shards.set(key, []).get(key); if (!split.has(key) || s.length < TOP) s.push(e); }
}

// ---------- write ----------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "s"), { recursive: true });
fs.mkdirSync(path.join(OUT, "i"), { recursive: true });
fs.mkdirSync(path.join(OUT, "p"), { recursive: true });
let bytes = 0;
const write = (file, data) => { const s = JSON.stringify(data); bytes += Buffer.byteLength(s); fs.writeFileSync(path.join(OUT, file), s); };
for (const [key, list] of shards) write(`s/${key}_.json`, list);
const byShard = new Map();
for (const [k, rec] of records) (byShard.get(k % SHARDS) || byShard.set(k % SHARDS, {}).get(k % SHARDS))[k] = rec;
for (const [n, obj] of byShard) write(`i/${n}.json`, obj);
const byPShard = new Map();
for (const [q, { name, img, born, died, charts, things }] of persons) {
  const rec = [name, img, born, died, charts, things.slice(0, MAX_THINGS).map(t => t[5] === kindList[t[3]]?.[1] ? t.slice(0, 5) : t),
    Math.max(0, things.length - MAX_THINGS)];
  while (rec.length > 4 && (!rec[rec.length - 1] || rec[rec.length - 1].length === 0)) rec.pop();
  (byPShard.get(qn(q) % PSHARDS) || byPShard.set(qn(q) % PSHARDS, {}).get(qn(q) % PSHARDS))[qn(q)] = rec;
}
for (const [n, obj] of byPShard) write(`p/${n}.json`, obj);
// browsing by kind: k/<kind index>.json lists its best-known things, [qid number, name, year or null, icon if not its kind's]
const KIND_LIST = 100, kindCount = new Map(), byKind = new Map();
for (const [k, rec] of records) { // best known first
  kindCount.set(rec[5], (kindCount.get(rec[5]) || 0) + 1);
  if (rec[5] < 0) continue;
  const list = byKind.get(rec[5]) || byKind.set(rec[5], []).get(rec[5]);
  if (list.length < KIND_LIST) list.push(kindList[rec[5]][1] === rec[6] ? [k, rec[0], rec[2] ?? null] : [k, rec[0], rec[2] ?? null, rec[6]]);
}
fs.mkdirSync(path.join(OUT, "k"));
for (const [i, list] of byKind) write(`k/${i}.json`, list);
write("meta.json", { count: items.size, shards: SHARDS, fields: FIELDS, split: [...split].sort(), kinds: kindList, person: PERSON, pshards: PSHARDS,
  groups: GROUPS.map(([key, label]) => [key, label]), charts: chartGroups, counts: kindList.map((_, i) => kindCount.get(i) || 0) });

// the people in data.js, as their person entries: a portrait if there is one, and the Wikidata id that opens everything they made
const faces = Object.fromEntries([...nameBest].sort().map(([n, b]) => [n, [b.img || 0, b.born, b.died, b.q]]));
fs.writeFileSync(path.join(ROOT, "faces.js"), `// The people named in data.js (with portraits: Wikimedia Commons file names), and a picture for each chart.
// Generated by tools/build-catalog.js from Wikidata. FACES: name -> [portrait file or 0, born, died, Wikidata id].
const FACES = ${JSON.stringify(faces)};
const PICS = ${JSON.stringify(Object.fromEntries(curImg))};
`);

const pct = n => `${(100 * n / items.size).toFixed(0)}%`;
console.log(`\n${items.size} items in ${byShard.size} item shards and ${shards.size} search shards (${split.size} split prefixes), ${(bytes / 1e6).toFixed(0)} MB`);
console.log(`${persons.size} people (${[...persons.values()].filter(p => p.img).length} with a portrait) in ${byPShard.size} people shards`);
console.log(`steps from its kind ${pct(stats.byKind)}, plain tools ${pct(stats.tools)}, other names ${aliasesOf.size}`);
console.log(`dated ${pct(stats.year)}, with a picture ${pct(stats.img)}, with named people ${pct(stats.people)} (faces ${pct(stats.faces)}), with links ${pct(stats.links)}, named by article title ${retitled}`);
console.log(`kinds: ${kinds.size} (meta.json ${(fs.statSync(path.join(OUT, "meta.json")).size / 1e3).toFixed(0)} KB); faces for ${Object.values(faces).filter(f => f[0]).length} of ${when.size} people in data.js (${Object.keys(faces).length} known to Wikidata); chart pictures: ${curImg.size}`);
console.log(`biggest search shard: ${Math.max(...[...shards.values()].map(s => s.length))} entries; kind lists: ${byKind.size}`);
console.log(`commonest kinds: ${[...kindCount].sort((a, b) => b[1] - a[1]).slice(0, 150).map(([i, n]) => `${i < 0 ? "(none)" : kindList[i][0]} ${n} ${GROUPS[kindList[i]?.[2]]?.[0] || "-"}`).join(", ")}`);
const perGroup = new Map();
for (const [i, n] of kindCount) { const g = GROUPS[kindList[i]?.[2]]?.[0] || "-"; perGroup.set(g, (perGroup.get(g) || 0) + n); }
console.log(`items per group: ${[...perGroup].sort((a, b) => b[1] - a[1]).map(([g, n]) => `${g} ${n}`).join(", ")}`);
console.log(`hand-made charts per group: ${GROUPS.map(([key], g) => `${key} ${Object.values(chartGroups).filter(x => x === g).length}`).join(", ")}, none ${INVENTIONS.length - Object.keys(chartGroups).length}`);
console.log(`charts: ${INVENTIONS.map(n => `${n.id}=${GROUPS[chartGroups[n.id]]?.[0] || "-"}`).join(" ")}`);
console.log(`most used steps: ${[...stats.anchors].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([id, n]) => `${id} ${n}`).join(", ")}`);
console.log(`concept titles not found (${unresolved.length}): ${unresolved.join(" | ")}`);

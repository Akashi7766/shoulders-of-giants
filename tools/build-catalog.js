// Builds the static catalog from the Wikidata tables that fetch-wikidata.js downloaded:
//   catalog/meta.json       item count, shard layout, kinds of thing
//   catalog/s/<prefix>_.json search shards: [qid number, name, kind index, year or null, Wikipedias, short description?, other names?], best known first
//   catalog/i/<n>.json       items by qid number % SHARDS (record layout: see FIELDS below)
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
  Q16521 Q55983715 Q112826905 Q5058355 Q21296145 Q420927 Q81505329 Q1356230 Q429795 Q55276680 Q110812553`.split(/\s+/));
// Organisations, honours, places and natural features: an item that is only these is dropped
// (a museum that is also a charity stays).
const NOT_MADE = new Set(`Q43229 Q4830453 Q6881511 Q891723 Q783794 Q163740 Q192283 Q249556 Q708676 Q2742167 Q4287745
  Q3918 Q3914 Q917182 Q618779 Q193622 Q223371 Q486972
  Q23397 Q4022 Q8502 Q23442 Q34038 Q35509 Q35666 Q8072 Q39594 Q37901 Q54050 Q46831 Q165 Q9430 Q40080 Q12089225`.split(/\s+/));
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
for (const n of INVENTIONS) {
  const r = curRows.get(n.wiki), q = r ? r[1] : resolve(n.wiki);
  if (q && !curQ.has(q)) curQ.set(q, n.id);
  if (r && r[2]) curImg.set(n.id, r[2].replace(/%20/g, "_"));
}
const rowsByQ = new Map(), unresolved = [];
CONCEPTS.forEach(([id, titles], i) => {
  assert(byId.has(id), `concepts.js: unknown chart id ${id}`);
  for (const t of titlesOf(titles)) { const q = /^Q\d+$/.test(t) ? t : resolve(t); if (q) push(rowsByQ, q, i); else unresolved.push(t); }
});
const parents = new Map(), classRows = new Map(); // class -> concept row -> subclass-of steps up to it
for (const [c, p] of read("p279")) push(parents, c, p);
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
for (const [q, s, t] of read("set")) {
  if (JUNK.test(t) || curQ.has(q)) continue;
  const p31 = (cls.get(qn(q)) || []).filter(([p]) => p === "P31").map(([, v]) => v);
  if (p31.some(v => EXCLUDE.has(v)) || (p31.length && p31.every(v => NOT_MADE.has(v)))) continue;
  cand.push({ q: qn(q), s: +s, t });
}
cand.sort((a, b) => b.s - a.s || a.q - b.q);
cand = cand.filter((x, i) => !i || x.q !== cand[i - 1].q).slice(0, LIMIT);
const items = new Map(cand.map(x => [x.q, x]));
const inSet = v => items.has(qn(v));
console.log(`picked ${items.size} items (fewest wiki links kept: ${cand[cand.length - 1].s})`);

const pick = (name, f) => { const m = new Map(); for (const r of read(name)) { const k = qn(r[0]); if (items.has(k)) f(m, k, r); } return m; };
const label = pick("label", (m, k, r) => m.set(k, r[1])), mul = pick("mul", (m, k, r) => m.set(k, r[1]));
const desc = pick("desc", (m, k, r) => m.set(k, r[1]));
const img = pick("img", (m, k, r) => m.set(k, r[1].replace(/%20/g, "_")));
const addDate = (m, k, [, p, y]) => { if (y !== "" && +y >= -3.5e6 && +y <= 2026) (m.get(k) || m.set(k, {}).get(k))[p] = +y; };
const dates = pick("date", addDate);
for (const [k, d] of pick("date2", addDate)) dates.set(k, Object.assign(d, dates.get(k)));
const rels = pick("rel", (m, k, [, p, v, vl]) => push(m, k, [p, v, vl]));
const who = pick("who", (m, k, [, p, a, al]) => push(m, k, [p, a, al]));
// Wikidata's names for the countries data.js already has, so they count toward the right part of the world
const PLACE = { "United States": "USA", "United States of America": "USA", "United Kingdom": "UK", "England": "UK", "Scotland": "UK",
  "Wales": "UK", "Northern Ireland": "UK", "People's Republic of China": "China", "Czech Republic": "Czechia", "Kingdom of the Netherlands": "Netherlands",
  "Kingdom of Denmark": "Denmark", "Republic of China": "Taiwan", "Russian Federation": "Russia" };
const place = pick("place", (m, k, [, c]) => push(m, k, PLACE[c] || c));
const clsLabel = new Map(read("clslabel"));
const people = new Map(read("people").map(([a, im, b, d]) => [a, [im ? im.replace(/%20/g, "_") : 0, b === "" ? null : +b, d === "" ? null : +d]]));

// ---------- per item ----------
// first found wins; P1249 (earliest written record) is downloaded but not used: it dates the word, not the thing (pencil sharpener 8 BCE)
const YEAR_FROM = ["P575", "P571", "P577", "P1619", "P729", "P606", "P1191", "P7124", "P580"];
const yearOf = k => { const d = dates.get(k); if (d) for (const p of YEAR_FROM) if (p in d) return d[p]; return null; };
const REL_WHY = { P186: l => `made of ${l}`, P2283: l => `uses ${l}`, P527: l => `its ${l}`, P144: l => `based on ${l}` };
const DISCOVERY = new Set(["telescope", "space_telescope", "microscope", "germ_theory", "euclid", "turing", "newton", "electron",
  "quantum", "relativity", "periodic", "chemistry", "mendel"]);
const lcName = id => { const s = byId.get(id).name; return /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s; };

function rowsOf(k) { // the closest concept rows to the thing itself or the classes it belongs to
  const rows = new Map((rowsByQ.get("Q" + k) || []).map(r => [r, 0]));
  for (const [, v] of cls.get(k) || []) for (const [r, d] of rowsOfClass(v)) closer(rows, r, d + 1);
  return nearest(rows);
}
function anchorsOf(k, year, est) { // est: a likely early year for an undated item
  const found = new Map(), rows = rowsOf(k);
  for (const [p, v, vl] of rels.get(k) || []) {
    if (!REL_WHY[p]) continue;
    const ids = new Set(curQ.has(v) ? [curQ.get(v)] : []);
    for (const r of nearest(rowsOfClass(v))) ids.add(CONCEPTS[r][0]);
    if (inSet(v)) for (const r of rowsOf(qn(v))) ids.add(CONCEPTS[r][0]);
    for (const id of ids) if (!found.has(id)) found.set(id, { why: REL_WHY[p](vl), rel: true });
  }
  for (const r of rows) { const [id, , why] = CONCEPTS[r]; if (!found.has(id)) found.set(id, { why, rel: false }); }
  let list = [...found].map(([id, a]) => ({ id, ...a, y: byId.get(id).year }));
  if (year != null) {
    const ok = list.filter(a => a.y <= year);
    if (!ok.length && list.length) { // too early for all of them: use the latest earlier steps on their paths
      const back = new Map();
      for (const a of list) for (const p of rootsOf(a.id)) {
        const y = byId.get(p).year;
        if (y <= year && !back.has(p)) back.set(p, { id: p, why: `an early step toward ${lcName(a.id)}`, rel: false, y });
      }
      list = [...back.values()];
    } else list = ok;
  } else if (est != null) { const ok = list.filter(a => a.y <= est); if (ok.length) list = ok; }
  list = tidy(list);
  const icons = [...rows].map(r => CONCEPTS[r]).filter(r => list.some(a => a.id === r[0])).map(r => r[3]);
  const discovery = [...rows].some(r => DISCOVERY.has(CONCEPTS[r][0]));
  return { list, icon: icons[0] || (list.length ? byId.get(list[0].id).icon : null), discovery };
}
// drop steps that are already behind another step, newest first, at most three
const tidy = list => list.filter(a => !list.some(b => b !== a && rootsOf(b.id).has(a.id))).sort((a, b) => b.y - a.y || b.rel - a.rel).slice(0, 3);

// kind = the item's most common class across the catalog (P31, or P279 for kinds of things)
const freq = new Map();
for (const k of items.keys()) for (const [p, v] of cls.get(k) || []) freq.set(v, (freq.get(v) || 0) + 1);
const kindOf = k => {
  const c = cls.get(k) || [], own = c.filter(([p]) => p === "P31").length ? c.filter(([p]) => p === "P31") : c;
  let best = null;
  for (const [, v] of own) if (clsLabel.has(v) && (!best || freq.get(v) > freq.get(best))) best = v;
  return best;
};

const MIN_KIND = 40, KIND_NAME = { Q113145171: "Chemical", Q59199015: "Chemical", Q47154513: "Class of chemicals" };
const kindRaw = new Map([...items.keys()].map(k => [k, kindOf(k)])), kindN = new Map();
for (const c of kindRaw.values()) if (c) kindN.set(c, (kindN.get(c) || 0) + 1);
function commonKind(c) { // the kind itself if enough items share it, else its closest parent that is a common kind
  for (let level = [c], i = 0; i < 4 && level.length; i++, level = level.flatMap(x => parents.get(x) || [])) {
    const hit = level.find(x => kindN.get(x) >= MIN_KIND);
    if (hit) return hit;
  }
  return null;
}

const ROLE = { P61: "i", P170: "c", P84: "a", P287: "d", P176: "m", P178: "v", P50: "w", P57: "r", P86: "o", P175: "s" };
const LINK = { P279: "k", P186: "m", P2283: "u", P527: "p", P144: "b", P155: "a", P156: "n" };
const nice = s => /^[a-z][^A-Z]/.test(s) ? s[0].toUpperCase() + s.slice(1) : s;
const kinds = new Map(), kindIcons = new Map(), records = new Map();
const stats = { img: 0, year: 0, people: 0, faces: 0, links: 0, anchors: new Map(), byKind: 0, tools: 0 };
const kindC = new Map([...items.keys()].map(k => [k, kindRaw.get(k) && commonKind(kindRaw.get(k))]));
// an undated item is checked against an early year for its kind (the 10th percentile of its dated ones),
// so undated toilet paper does not get antiseptic surgery behind it
const kindYears = new Map();
for (const k of items.keys()) { const y = yearOf(k), c = kindC.get(k); if (y != null && c) push(kindYears, c, y); }
const estYear = new Map([...kindYears].filter(([, ys]) => ys.length >= 10).map(([c, ys]) => [c, ys.sort((a, b) => a - b)[Math.floor(ys.length / 10)]]));
const anchors = new Map(), kindSteps = new Map(), kindAnchored = new Map(); // kind -> chart id -> [items, why]; kind -> items with steps
for (const k of items.keys()) {
  const year = yearOf(k), c = kindC.get(k), a = anchorsOf(k, year, year == null && c ? estYear.get(c) : null);
  anchors.set(k, a);
  if (c && a.list.length) {
    kindAnchored.set(c, (kindAnchored.get(c) || 0) + 1);
    const m = kindSteps.get(c) || kindSteps.set(c, new Map()).get(c);
    for (const x of a.list) (m.get(x.id) || m.set(x.id, [0, x.why]).get(x.id))[0]++;
  }
}
for (const [k, a] of anchors) { // nothing found: the steps most things of its kind share (if they do), else plain tools
  if (a.list.length) continue;
  const c = kindC.get(k), year = yearOf(k) ?? estYear.get(c), m = kindSteps.get(c) || new Map(), most = 0.4 * (kindAnchored.get(c) || 0);
  a.list = tidy([...m].filter(([id, [n]]) => n >= 5 && n >= most && (year == null || byId.get(id).year <= year))
    .sort((x, y) => y[1][0] - x[1][0]).slice(0, 2).map(([id, [, why]]) => ({ id, why, y: byId.get(id).year, rel: false })));
  if (a.list.length) stats.byKind++;
  else { stats.tools++; a.list = [year != null && year < -3.3e6 ? { id: "sticks", why: "the simplest tools", y: -3.5e6 } : { id: "stone_tools", why: "made with tools", y: -3.3e6 }]; }
  a.icon = byId.get(a.list[0].id).icon;
}
for (const [k, it] of items) {
  const name = nice(label.get(k) || mul.get(k) || it.t.replace(/ \([^)]*\)$/, "")), year = yearOf(k), a = anchors.get(k);
  const kc = kindC.get(k);
  let ki = -1;
  if (kc) {
    if (!kinds.has(kc)) kinds.set(kc, kinds.size);
    ki = kinds.get(kc);
    const ic = kindIcons.get(ki) || kindIcons.set(ki, new Map()).get(ki);
    ic.set(a.icon, (ic.get(a.icon) || 0) + 1);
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
  const have = new Set(words(records.get(k)[0])), out = [];
  for (const a of [...new Set(list)].sort((x, y) => x.length - y.length)) {
    const w = words(a).filter(x => !have.has(x));
    if (!w.length || out.length >= 3) continue;
    out.push(a);
    for (const x of w) have.add(x);
  }
  if (out.length) aliasesOf.set(k, out);
}
const tokens = k => [...new Set([...words(records.get(k)[0]), ...(aliasesOf.get(k) || []).flatMap(words)])];
const nameN = new Map();
for (const rec of records.values()) { const f = fold(rec[0]); nameN.set(f, (nameN.get(f) || 0) + 1); }
const short = d => d.length <= 48 ? d : d.slice(0, 47).replace(/[\s,;:(]+\S*$/, "") + "…";
function entry(k) { // [qid number, name, kind, year or null, Wikipedias, description if the name is shared, other names]
  const rec = records.get(k), e = [k, rec[0], rec[5], rec[2] ?? null, items.get(k).s];
  const d = nameN.get(fold(rec[0])) > 1 && rec[1] ? short(rec[1]) : 0, al = aliasesOf.get(k);
  if (d || al) e.push(d);
  if (al) e.push(al.join("|"));
  return e;
}
const count = new Map(); // prefix -> items with a word starting with it
for (const k of items.keys()) {
  const pre = new Set();
  for (const w of tokens(k)) for (let n = 2; n <= Math.min(w.length, 8); n++) pre.add(w.slice(0, n));
  for (const p of pre) count.set(p, (count.get(p) || 0) + 1);
}
const split = new Set([...count].filter(([p, c]) => c > MAX_SHARD && p.length < 8).map(([p]) => p));
const shards = new Map();
for (const k of items.keys()) { // items are in rank order, so every shard is too
  const e = entry(k), keys = new Set();
  for (const w of tokens(k)) {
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
let bytes = 0;
const write = (file, data) => { const s = JSON.stringify(data); bytes += Buffer.byteLength(s); fs.writeFileSync(path.join(OUT, file), s); };
for (const [key, list] of shards) write(`s/${key}_.json`, list);
const byShard = new Map();
for (const [k, rec] of records) (byShard.get(k % SHARDS) || byShard.set(k % SHARDS, {}).get(k % SHARDS))[k] = rec;
for (const [n, obj] of byShard) write(`i/${n}.json`, obj);
const kindList = [...kinds.keys()].map((c, i) => [KIND_NAME[c] || nice(clsLabel.get(c)), [...kindIcons.get(i)].sort((a, b) => b[1] - a[1])[0][0]]);
write("meta.json", { count: items.size, shards: SHARDS, fields: FIELDS, split: [...split].sort(), kinds: kindList });

// portraits of the people in data.js: the best-known person with that name who was alive at the time
const when = new Map();
for (const n of INVENTIONS) for (const p of n.people) push(when, p, n.year);
const faceBest = new Map();
for (const [n, q, s, im, b, d] of read("faces")) {
  const ys = when.get(n), lo = Math.min(...ys), hi = Math.max(...ys), born = b === "" ? null : +b, died = d === "" ? null : +d;
  if (!im || (born != null && (born > hi || born < lo - 100)) || (died != null && died < lo - 5)) continue;
  const cur = faceBest.get(n);
  if (!cur || +s > cur.s) faceBest.set(n, { s: +s, v: [im.replace(/%20/g, "_"), born, died, q] });
}
const faces = Object.fromEntries([...faceBest].sort().map(([n, f]) => [n, f.v]));
fs.writeFileSync(path.join(ROOT, "faces.js"), `// Portraits (Wikimedia Commons file names) for people named in data.js, and a picture for each chart.
// Generated by tools/build-catalog.js from Wikidata. FACES: name -> [file, born, died, Wikidata id].
const FACES = ${JSON.stringify(faces)};
const PICS = ${JSON.stringify(Object.fromEntries(curImg))};
`);

const pct = n => `${(100 * n / items.size).toFixed(0)}%`;
console.log(`\n${items.size} items in ${byShard.size} item shards and ${shards.size} search shards (${split.size} split prefixes), ${(bytes / 1e6).toFixed(0)} MB`);
console.log(`steps from its kind ${pct(stats.byKind)}, plain tools ${pct(stats.tools)}, other names ${aliasesOf.size}`);
console.log(`dated ${pct(stats.year)}, with a picture ${pct(stats.img)}, with named people ${pct(stats.people)} (faces ${pct(stats.faces)}), with links ${pct(stats.links)}`);
console.log(`kinds: ${kinds.size} (meta.json ${(fs.statSync(path.join(OUT, "meta.json")).size / 1e3).toFixed(0)} KB); faces for ${Object.keys(faces).length} of ${when.size} people in data.js; chart pictures: ${curImg.size}`);
console.log(`biggest search shard: ${Math.max(...[...shards.values()].map(s => s.length))} entries`);
const kindCount = new Map();
for (const rec of records.values()) kindCount.set(rec[5], (kindCount.get(rec[5]) || 0) + 1);
console.log(`commonest kinds: ${[...kindCount].sort((a, b) => b[1] - a[1]).slice(0, 80).map(([i, n]) => `${i < 0 ? "(none)" : kindList[i][0]} ${n}`).join(", ")}`);
console.log(`most used steps: ${[...stats.anchors].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([id, n]) => `${id} ${n}`).join(", ")}`);
console.log(`concept titles not found (${unresolved.length}): ${unresolved.join(" | ")}`);

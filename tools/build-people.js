// Builds the People section from the person-*.tsv tables that tools/fetch-wikidata.js downloads (step "person"):
//   people/meta.json         counts (fields: people per field), shard layout, the featured people [[qid number, name, portrait, born, died]]
//   people/k/<field>.json    Browse: the field's 100 best known [[qid number, name, born, died, portrait, short description]]
//   people/s/<prefix>_.json  search shards: [qid number, name, born, died, Wikipedias, field, other names?, short description?],
//                            best known first (trailing zeros left out)
//   people/i/<n>.json        records by qid number % SHARDS: [name, born, died, portrait (0 = none), description (0 = none),
//                            field (index in PEOPLE_LANES), Wikipedias, sex (0, "m", "f"), things made (catalog/p), links,
//                            worked with (left out when nobody)]
//   links: { p: parents, t: teachers, a: doctoral advisors, i: influences, c: children, s: students, u: doctoral students,
//            n: influenced, w: spouses and partners, b: siblings }, each a list of qid numbers, best known first
//   worked with: [[qid number, the thing they share: a catalog qid number or a hand-made chart id]], best known first, up to 20
// With the works download too, the cast and crew of works here who have an English article join (each credited with a career the
// career rules leave them), and the works people share count for Worked with. Then run tools/build-works.js, which reads people/i.
// Usage: node tools/build-people.js <raw-dir> [<works-raw-dir>]     (--test: check the rules on tiny examples)
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const { tsv } = require("./fetch-wikidata.js");
const { PEOPLE_LANES, PEOPLE_FEATURED } = require("../people.js");

const SHARDS = 3000, MAX_SHARD = 2500, TOP = 300;
const CAP = { i: 6, s: 20, u: 20, n: 12, c: 40, b: 20 }; // the longest lists kept, best known first
const qn = q => +q.slice(1);
const push = (m, k, v) => (m.get(k) || m.set(k, []).get(k)).push(v);
const fold = s => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const histYear = y => y <= 0 && (y % 100 || y === 0) ? y - 1 : y; // QLever gives 1 BCE as 0

// ---------- links, both ways ----------
// row [a, property, b]: "a's <property> is b". Returns qid number -> { kind: Set of qid numbers }.
// A parent born after their child is a slip in the data and is dropped; so is anyone linked to themself.
const WAYS = { P22: ["p", "c"], P25: ["p", "c"], P40: ["c", "p"], P26: ["w", "w"], P451: ["w", "w"], P3373: ["b", "b"],
  P1066: ["t", "s"], P802: ["s", "t"], P184: ["a", "u"], P185: ["u", "a"], P737: ["i", "n"] };
function linksOf(rows, born, report = {}) {
  const L = new Map(), add = (x, k, y) => { const o = L.get(x) || L.set(x, {}).get(x); (o[k] || (o[k] = new Set())).add(y); };
  for (const [a, p, b] of rows) {
    const x = qn(a), y = qn(b), [k, back] = WAYS[p];
    if (x === y) { report.self = (report.self || 0) + 1; continue; }
    const [par, kid] = k === "p" ? [y, x] : k === "c" ? [x, y] : [];
    if (par && born.get(par) != null && born.get(kid) != null && born.get(par) >= born.get(kid)) { report.late = (report.late || 0) + 1; continue; }
    add(x, k, y);
    add(y, back, x);
  }
  for (const o of L.values()) { // one link per pair: a doctoral advisor isn't also listed as a teacher, nor a parent or teacher as an influence
    for (const y of o.a || []) { o.t?.delete(y); }
    for (const y of o.u || []) { o.s?.delete(y); }
    for (const y of [...o.p || [], ...o.t || [], ...o.a || []]) o.i?.delete(y);
    for (const y of [...o.c || [], ...o.s || [], ...o.u || []]) o.n?.delete(y);
  }
  return L;
}

// ---------- worked with: people credited on the same things ----------
// credits: person -> the things and hand-made charts they are credited with, in their own order (catalog/p). Returns person ->
// [[other, the first thing they share]], the best known first, up to 20. It isn't teamwork when their lives can't have overlapped
// (Cayley and the Wright brothers), nor when the thing was made outside either's working life (a 2018 album of Bach and Vivaldi);
// a missing year or date is given the benefit.
const overlap = ([b1, d1], [b2, d2]) => b1 == null || b2 == null || (b1 <= (d2 ?? b2 + 90) && b2 <= (d1 ?? b1 + 90));
const during = (y, [b, d]) => y == null || ((b == null || y >= b + 10) && (d == null || y <= d + 2));
function workedWith(credits, fameOf, lifeOf, yearOf = () => null, most = 20) {
  const by = new Map();
  for (const [k, list] of credits) for (const t of list) push(by, t, k);
  const out = new Map();
  for (const [k, list] of credits) {
    const co = new Map();
    for (const t of list) for (const o of by.get(t)) if (o !== k && !co.has(o) && overlap(lifeOf(k), lifeOf(o))
      && during(yearOf(t), lifeOf(k)) && during(yearOf(t), lifeOf(o))) co.set(o, t);
    if (co.size) out.set(k, [...co].sort((a, b) => fameOf(b[0]) - fameOf(a[0]) || a[0] - b[0]).slice(0, most));
  }
  return out;
}

// ---------- fields: what they did, from their description, else their occupations ----------
// Most people's short English description says what they are known for ("English naturalist", "King of England from 1509"):
// the first of these words in it decides (the longest where two start together: "recording artist" is music, not art).
const DESC = {
  "p-rule": "king|queen|emperor|empress|monarch|pharaoh|sultan|tsar|tsarina|czar|caliph|shah|khan|prince|princess|regent|ruler|dictator|" +
    "president|prime minister|chancellor|politician|statesman|stateswoman|diplomat|governor|senator|general|admiral|officer|soldier|" +
    "military leader|military commander|commander|warlord|revolutionary|lawyer|judge|jurist|duke|duchess|count|countess|earl|baron|" +
    "baroness|marquis|nobleman|noblewoman|aristocrat|communist party",
  "p-science": "scientist|physicist|chemist|mathematician|astronomer|biologist|naturalist|botanist|zoologist|geologist|physician|surgeon|" +
    "anatomist|geneticist|neurologist|psychiatrist|psychologist|psychoanalyst|polymath|statistician|geographer|archaeologist|" +
    "anthropologist|astronaut|researcher",
  "p-invent": "inventor|engineer|entrepreneur|businessman|businesswoman|businessperson|industrialist|banker|investor|manufacturer|" +
    "aviation pioneer|programmer|executive|aircraft designer",
  "p-writing": "writer|novelist|poet|playwright|dramatist|author|journalist|essayist|screenwriter|lyricist|librettist|translator|" +
    "biographer|literary critic",
  "p-art": "painter|sculptor|architect|photographer|illustrator|cartoonist|printmaker|engraver|designer|artist",
  "p-music": "composer|singer|musician|songwriter|rapper|pianist|violinist|cellist|guitarist|drummer|organist|conductor|bandleader|" +
    "actor|actress|comedian|dancer|ballerina|choreographer|film director|theatre director|television director|stage director|" +
    "filmmaker|film producer|record producer|entertainer|television presenter|recording artist|voice actor|disc jockey|drag queen|" +
    "trumpeter|saxophonist|bassist|keyboardist|percussionist|trombonist|flautist|harpist|clarinetist|jazz|band|hip hop|rap|dj|" +
    "piano player|guitar player|bass player|keyboard player|trumpet player|saxophone player|harmonica player|banjo player", // not sport's "player"
  "p-thought": "philosopher|theologian|priest|pope|bishop|archbishop|cardinal|monk|nun|friar|abbot|abbess|rabbi|imam|prophet|" +
    "preacher|missionary|evangelist|apostle|religious|guru|mystic|martyr|jesuit|clergyman|cleric|historian|economist|sociologist|" +
    "christianity|islam|islamic|buddhism|hinduism|judaism|sikhism|jainism|taoism|confucianism|activist|abolitionist|suffragist|" +
    "suffragette|feminist|pacifist|humanitarian|reformer",
  "p-sport": "footballer|player|cricketer|athlete|boxer|swimmer|cyclist|racing driver|golfer|wrestler|skater|skier|sprinter|runner|" +
    "gymnast|jockey|martial artist|mountaineer|olympian|coach|racer|grandmaster",
};
const DESC_WORD = new Map(Object.entries(DESC).flatMap(([f, s]) => s.split("|").map(w => [w, PEOPLE_LANES.findIndex(l => l.id === f)])));
const DESC_RE = new RegExp(`\\b(${[...DESC_WORD.keys()].sort((a, b) => b.length - a.length).join("|")})\\b`);
const descField = d => { const m = d && fold(d).match(DESC_RE); return m ? DESC_WORD.get(m[1]) : undefined; };
// Otherwise each occupation goes to the nearest root above it (by subclass links, level by level; a tie goes to the field first in TIE)
const ROOTS = {
  "p-science": "Q901 Q39631 Q170790 Q11063 Q82594 Q2732142 Q1650915 Q212980", // scientist, physician, mathematician, astronomer, computer scientist, statistician, researcher, psychologist
  "p-invent": "Q81096 Q205375 Q43845 Q131524 Q806798 Q557880", // engineer, inventor, businessperson, entrepreneur, banker, investor
  "p-writing": "Q36180 Q49757 Q1930187 Q6625963 Q214917 Q482980 Q28389 Q333634 Q1607826", // writer, poet, journalist, novelist, playwright, author, screenwriter, translator, editor
  "p-art": "Q3391743 Q1028181 Q1281618 Q42973 Q33231 Q5322166 Q483501", // visual artist, painter, sculptor, architect, photographer, designer, artist
  "p-music": "Q639669 Q36834 Q177220 Q33999 Q2526255 Q5716684 Q3282637 Q245068 Q713200 Q3455803 Q2059704", // musician, composer, singer, actor, film director, dancer, film producer, comedian, performing artist, director, television director
  "p-thought": "Q4964182 Q1234713 Q42603 Q250867 Q2259532 Q201788 Q188094 Q15995642 Q133485 Q42857 Q733786 Q191808 Q219477 Q432386 Q125482 Q15253558 Q12526417 Q27532437 Q34074720 Q1476215", // philosopher, theologian, priest, Catholic priest, cleric, historian, economist, religious leader, rabbi, prophet, monk, nun, missionary, preacher, imam, activist, abolitionist, suffragist, feminist, human rights defender
  "p-rule": "Q116 Q82955 Q189290 Q47064 Q193391 Q16533 Q40348 Q1097498 Q185351 Q3242115", // monarch, politician, military officer, military personnel, diplomat, judge, lawyer, ruler, jurist, revolutionary
  "p-sport": "Q2066131 Q937857 Q10873124 Q11538947", // athlete, association football player, chess player, shogi player
};
const BLOCK = new Set([37226, 3400985, 2588761]); // teacher, academic, tradesperson: they climb to scientist and businessperson, which they aren't
const ARISTOCRAT = 2478141; // also every holder of a noble title: counts only when nothing else does
const TIE = ["p-rule", "p-science", "p-thought", "p-music", "p-art", "p-sport", "p-invent", "p-writing"]; // writers last: many people also wrote
const OTHER = PEOPLE_LANES.findIndex(l => l.id === "p-other");
// up: occupation qid number -> its subclass-of parents (qid numbers). Returns occupation -> field index (or undefined).
function occFields(up) {
  const root = new Map(), out = new Map();
  for (const [f, qs] of Object.entries(ROOTS)) for (const q of qs.split(" ")) root.set(qn(q), f);
  root.set(ARISTOCRAT, "p-rule");
  const fieldOf = o => {
    if (out.has(o)) return out.get(o);
    let level = BLOCK.has(o) ? [] : [o];
    const seen = new Set(level);
    for (let d = 0; level.length && d < 8; d++) {
      const hits = level.filter(x => root.has(x)).map(x => root.get(x));
      if (hits.length) { const f = TIE.find(t => hits.includes(t)); out.set(o, PEOPLE_LANES.findIndex(l => l.id === f)); return out.get(o); }
      level = level.flatMap(x => up.get(x) || []).filter(x => !seen.has(x) && seen.add(x) && !BLOCK.has(x));
    }
    out.set(o, undefined);
    return undefined;
  };
  return fieldOf;
}
// occs: one person's occupation qid numbers. The field most of them fall in; an aristocrat's only when nothing else counts.
function personField(occs, fieldOf) {
  const n = new Map();
  for (const o of occs) if (o !== ARISTOCRAT) { const f = fieldOf(o); if (f !== undefined) n.set(f, (n.get(f) || 0) + 1); }
  if (!n.size) return occs.includes(ARISTOCRAT) ? fieldOf(ARISTOCRAT) : OTHER;
  return top(n);
}
const lane = id => PEOPLE_LANES.findIndex(l => l.id === id);
const top = n => { const most = Math.max(...n.values()); return TIE.map(lane).find(f => n.get(f) === most); }; // field -> count: the most, a tie to the first in TIE

// ---------- the cast and crew of works here who join People ----------
// Their field: their description's, else the one most of their credits fall in (role codes as tools/build-works.js gives them)
const ROLE_FIELD = { w: "p-writing", n: "p-writing", l: "p-writing", c: "p-art", j: "p-art", d: "p-art", v: "p-invent", g: "p-invent" }; // the rest: Music & stage
const roleField = codes => { const n = new Map(); for (const c of codes) { const f = lane(ROLE_FIELD[c] || "p-music"); n.set(f, (n.get(f) || 0) + 1); } return top(n); };
// who: [work, property, person] rows; ents: q -> { name, desc, en, human }. Returns q -> field for each person credited on a work here
// who has an English article and isn't in People yet (build-works.js's career rules then decide who has a career to show)
function candidates(who, ROLE, works, ents, inPeople) {
  const codes = new Map();
  for (const [w, p, v] of who) { const e = ents.get(v); if (ROLE[p] && works.has(w) && !inPeople(v) && e?.human && e.en && e.name) push(codes, v, ROLE[p]); }
  return new Map([...codes].map(([v, cs]) => [v, descField(ents.get(v).desc) ?? roleField(cs)]));
}
// careers: q -> [[work, roles, year, name, category]]. Returns qid number -> [[work, year]] for Worked with. A song with three or more
// singers is mostly covers (In the Ghetto: Elvis, Dolly Parton, Carola): it ties only those who did more than sing it
function workCredits(careers) {
  const singers = new Map();
  for (const list of careers.values()) for (const [w, r, , , cat] of list) if (cat === "music" && r.includes("s")) singers.set(w, (singers.get(w) || 0) + 1);
  return new Map([...careers].map(([q, list]) => [qn(q), list.filter(([w, r, , , cat]) => !(cat === "music" && r === "s" && singers.get(w) >= 3)).map(([w, , y]) => [w, y])]));
}

// ---------- self-check ----------
if (process.argv[2] === "--test") {
  const born = new Map([[1, 1800], [2, 1770], [3, 1700], [4, 1820], [5, 1790]]);
  const r = {}, L = linksOf([["Q1", "P22", "Q2"], ["Q2", "P40", "Q1"], ["Q4", "P1066", "Q1"], ["Q4", "P184", "Q1"], ["Q1", "P737", "Q2"],
    ["Q1", "P737", "Q5"], ["Q1", "P26", "Q5"], ["Q2", "P22", "Q4"], ["Q3", "P3373", "Q3"], ["Q5", "P802", "Q4"]], born, r);
  assert.deepStrictEqual([...L.get(1).p], [2]); // father, given both ways, once
  assert.deepStrictEqual([...L.get(2).c], [1]);
  assert.deepStrictEqual([...L.get(4).a], [1]); // doctoral advisor wins over "student of"
  assert.ok(!L.get(4).t || !L.get(4).t.has(1));
  assert.deepStrictEqual([...L.get(4).t], [5]); // student, given the other way
  assert.deepStrictEqual([...L.get(1).i], [5]); // a father is not also an influence
  assert.deepStrictEqual([...L.get(5).w], [1]); // spouses both ways
  assert.ok(!L.get(2).p); // Q4 born after Q2: not Q2's father
  assert.deepStrictEqual(r, { self: 1, late: 1 });
  const up = new Map([[10, [901]], [11, [82955]], [12, [36180]], [13, [99]], [14, [37226]], [37226, [3400985]], [3400985, [901]]]);
  const fieldOf = occFields(up), F = id => PEOPLE_LANES.findIndex(l => l.id === id);
  assert.strictEqual(personField([14], fieldOf), OTHER); // a schoolteacher is not a scientist
  assert.strictEqual(descField("English naturalist and biologist (1809–1882)"), F("p-science"));
  assert.strictEqual(descField("King of the United Kingdom since 2022"), F("p-rule")); // not "Kingdom"
  assert.strictEqual(descField("American recording artist"), F("p-music")); // the longer word where two start together
  assert.strictEqual(descField("central figure of Christianity"), F("p-thought"));
  assert.strictEqual(descField("second wife and cousin of Albert Einstein"), undefined);
  assert.strictEqual(descField(0), undefined);
  assert.strictEqual(personField([10, 12], fieldOf), F("p-science")); // physicist and writer: a tie, and writers come last
  assert.strictEqual(personField([11, 12, 12], fieldOf), F("p-writing")); // most of them
  assert.strictEqual(personField([ARISTOCRAT, 10], fieldOf), F("p-science")); // a noble scientist is a scientist
  assert.strictEqual(personField([ARISTOCRAT], fieldOf), F("p-rule"));
  assert.strictEqual(personField([13], fieldOf), OTHER);
  assert.strictEqual(personField([], fieldOf), OTHER);
  const life = { 1: [1867, 1912], 2: [1871, 1948], 3: [1900, null], 4: [1773, 1857], 5: [null, null] }, fame = { 1: 5, 2: 9, 3: 1, 4: 7, 5: 0 };
  const ww = workedWith(new Map([[1, ["airplane", 10]], [2, ["airplane"]], [3, [10]], [4, ["airplane"]], [5, [10, "airplane"]]]), k => fame[k], k => life[k]);
  assert.deepStrictEqual(ww.get(1), [[2, "airplane"], [3, 10], [5, "airplane"]]); // best known first; Cayley (4) lived too early
  assert.deepStrictEqual(ww.get(4), [[5, "airplane"]]); // no dates: given the benefit
  assert.strictEqual(workedWith(new Map([[1, [10]], [2, [10]], [3, [10]]]), () => 0, () => [], () => null, 1).get(3).length, 1); // up to "most"
  const bach = workedWith(new Map([[1, [7, 8]], [2, [7, 8]]]), () => 0, k => [[1685, 1750], [1678, 1741]][k - 1], t => ({ 7: 2018, 8: 1720 })[t]);
  assert.deepStrictEqual(bach.get(1), [[2, 8]]); // not the 2018 album: the thing made in both their lifetimes
  assert.strictEqual(roleField(["x", "x", "w"]), F("p-music")); // mostly acting
  assert.strictEqual(roleField(["w", "n", "x"]), F("p-writing")); // author and screenwriter are both writing
  assert.strictEqual(roleField(["c", "v"]), F("p-art")); // a tie: art before invention, as for occupations
  const ents = new Map([["Q20", { name: "Ann", desc: "American actress", en: 1, human: true }], ["Q21", { name: "Bo", desc: "", en: 1, human: true }],
    ["Q22", { name: "Cy", desc: "", en: 0, human: true }], ["Q23", { name: "Band", en: 1, human: false }], ["Q24", { name: "Di", en: 1, human: true }]]);
  const cand = candidates([["Q9", "P161", "Q20"], ["Q9", "P58", "Q21"], ["Q9", "P50", "Q21"], ["Q9", "P161", "Q22"], ["Q9", "P175", "Q23"],
    ["Q9", "P161", "Q24"], ["Q8", "P161", "Q20"], ["Q9", "P31", "Q20"]], { P161: "x", P58: "n", P50: "w", P175: "s" }, new Map([["Q9", {}]]), ents, q => q === "Q24");
  assert.deepStrictEqual([...cand], [["Q20", F("p-music")], ["Q21", F("p-writing")]]); // no English article, a band, in People already: out
  const wc = workCredits(new Map([["Q1", [[7, "s", 1969, "", "music"], [8, "x", 1990, "", "film"]]], ["Q2", [[7, "s", 1969, "", "music"]]],
    ["Q3", [[7, "so", 1969, "", "music"]]], ["Q4", [[6, "s", null, "", "music"]]], ["Q5", [[6, "s", null, "", "music"]]]]));
  assert.deepStrictEqual(wc.get(1), [[8, 1990]]); // three sing song 7: mostly covers
  assert.deepStrictEqual(wc.get(3), [[7, 1969]]); // but it is the work of the one who also wrote it
  assert.deepStrictEqual(wc.get(4), [[6, null]]); // two singers: a duet
  console.log("build-people self-check OK");
  process.exit(0);
}

const RAW = process.argv[2], WORKS_RAW = process.argv[3];
if (!RAW) throw new Error("usage: node tools/build-people.js <raw-dir> [<works-raw-dir>]");
const OUT = path.join(__dirname, "..", "people");
const read = name => { const rows = tsv(path.join(RAW, `person-${name}.tsv`)); console.log(`read ${name}: ${rows.length} rows`); return rows; };

// ---------- who they are ----------
const info = new Map(); // qid number -> { l, m, d, born, died, sex, img, s }
for (const [q, l, m, d, b, x, sex, img, s] of read("info")) {
  const y = v => v === "" || +v > 2026 ? null : histYear(+v);
  info.set(qn(q), { l, m, d, born: y(b), died: y(x), sex: sex || 0, img: img ? img.replace(/%20/g, "_") : 0, s: +s || 0 });
}
const nameOf = k => info.get(k)?.l || info.get(k)?.m || null;
const fame = k => info.get(k)?.s || 0;
const report = {};
const L = linksOf(read("links").filter(([a, , b]) => info.has(qn(a)) && info.has(qn(b))), new Map([...info].map(([k, p]) => [k, p.born])), report);
const occ = new Map(), titled = new Set(); // rows [person, occupation or "", a noble title or ""]
for (const [q, o, n] of read("occ")) { if (/^Q\d+$/.test(o)) push(occ, qn(q), qn(o)); if (n) titled.add(qn(q)); }
for (const k of titled) push(occ, k, ARISTOCRAT);
const up = new Map();
for (const [c, p] of read("occup")) if (/^Q\d+$/.test(p)) push(up, qn(c), qn(p));
const fieldOf = occFields(up);
const made = new Map(), credits = new Map(), catp = new Map(), thingYear = new Map(), CATP = path.join(__dirname, "..", "catalog", "p");
for (const f of fs.readdirSync(CATP)) for (const [k, r] of Object.entries(JSON.parse(fs.readFileSync(path.join(CATP, f), "utf8")))) {
  const [, , , , charts = [], things = [], more = 0] = r;
  made.set(+k, charts.length + things.length + more);
  credits.set(+k, [...charts, ...things.map(t => t[0])]); // hand-made charts first: the best known
  for (const [q, , y] of things) if (y != null) thingYear.set(q, y);
  catp.set(+k, r);
}

// ---------- the cast and crew who join, and the works everyone shares ----------
const fieldFor = k => descField(info.get(k).d) ?? personField(occ.get(k) || [], fieldOf);
const given = new Map(); let cand = new Map(); // newcomers: qid number -> field; everyone credited with an English article not in People
if (WORKS_RAW) {
  const { readWorks, joinPeople, buildWorks, ROLE } = require("./build-works.js");
  const input = readWorks(WORKS_RAW, RAW, new Map([...info.keys()].filter(nameOf).map(k => ["Q" + k, fieldFor(k)])));
  cand = candidates(input.who, ROLE, input.works, input.ents, q => input.people.has(q));
  joinPeople(input, cand);
  const { careers } = buildWorks(input), y = v => v == null || v > 2026 ? null : histYear(v);
  for (const [q, f] of cand) if (careers.has(q)) {
    const e = input.ents.get(q);
    info.set(qn(q), { l: e.name, m: "", d: e.desc || "", born: y(e.born), died: y(e.died), sex: 0, img: e.img || 0, s: e.s });
    given.set(qn(q), f);
  }
  for (const [k, list] of workCredits(careers)) {
    const c = credits.get(k) || [], have = new Set(c);
    for (const [w, yr] of list) { if (!have.has(w)) { c.push(w); have.add(w); } if (yr != null && !thingYear.has(w)) thingYear.set(w, yr); }
    credits.set(k, c);
  }
}

// ---------- records ----------
const people = [...info.keys()].filter(k => nameOf(k)).sort((a, b) => fame(b) - fame(a) || a - b); // best known first
const records = new Map(), fieldCount = new Map(), linkCount = {};
for (const k of people) {
  const p = info.get(k), name = nameOf(k), links = {};
  for (const [kind, set] of Object.entries(L.get(k) || {})) {
    const list = [...set].filter(y => records.has(y) || nameOf(y)).sort((a, b) => fame(b) - fame(a) || a - b).slice(0, CAP[kind] || Infinity);
    if (list.length) { links[kind] = list; linkCount[kind] = (linkCount[kind] || 0) + list.length; }
  }
  const field = given.get(k) ?? fieldFor(k);
  fieldCount.set(field, (fieldCount.get(field) || 0) + 1);
  records.set(k, [name, p.born, p.died, p.img, p.d || 0, field, p.s, p.sex, made.get(k) || 0, links]);
}
let fromCatalog = 0; // a maker the download lost (merged on Wikidata since) still gets a page, so every person card opens one
for (const [k, [name, img, born = null, died = null]] of catp) if (!records.has(k)) { records.set(k, [name, born, died, img || 0, 0, OTHER, 0, 0, made.get(k), {}]); fromCatalog++; }
const ww = workedWith(new Map([...credits].filter(([k]) => records.has(k))), fame, k => records.get(k).slice(1, 3), t => thingYear.get(t));
for (const [k, list] of ww) records.get(k)[10] = list;

// ---------- search shards, as tools/build-life.js makes them ----------
const words = s => { // search words: folded, apostrophes dropped, hyphenated words and initials also joined ("J. S. Bach": js)
  const f = fold(s).replace(/['’‘`]/g, ""), w = f.split(/[^a-z0-9]+/);
  for (const c of f.split(/\s+/)) if (/[^a-z0-9]/.test(c)) w.push(c.replace(/[^a-z0-9]/g, ""));
  for (const m of f.match(/(\b[a-z]\b[^a-z0-9]*){2,}/g) || []) w.push(m.replace(/[^a-z]/g, ""));
  return w.filter(x => x.length >= 2);
};
const alias = new Map();
for (const [q, a] of read("alias")) if (a.length <= 30) push(alias, qn(q), a);
const TITLE_ONLY = new Set("his her the of majesty highness royal grace holiness excellency king queen prince princess emperor empress pope sir dame lord lady saint".split(" "));
const othersOf = k => { // up to three short other names, each adding new words ("Mohandas Karamchand Gandhi"), not just a title ("His Majesty")
  const have = new Set(words(nameOf(k))), out = [];
  for (const a of [...new Set(alias.get(k) || [])].sort((x, y) => x.length - y.length)) {
    const w = words(a).filter(x => !have.has(x));
    if (!w.length || out.length >= 3 || words(a).every(x => TITLE_ONLY.has(x))) continue;
    out.push(a);
    for (const x of w) have.add(x);
  }
  return out;
};
const short = d => d.length <= 60 ? d : d.slice(0, 59).replace(/[\s,;:(]+\S*$/, "") + "…";
const ranked = people.map(k => {
  const rec = records.get(k), others = othersOf(k);
  const e = [k, rec[0], rec[1], rec[2], rec[6], rec[5], others.length ? others.join("|") : 0, rec[4] ? short(rec[4]) : 0];
  while (e.length > 6 && !e[e.length - 1]) e.pop();
  return { e, toks: [...new Set([rec[0], ...others].flatMap(words))] };
});
const count = new Map();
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

// ---------- featured: each must be here, with a Roots chart of 5 or more ----------
const BACK = ["p", "t", "a", "i"], rootsSize = k => { // about what index.html draws: generations back, up to 40
  const seen = new Set([k]);
  for (let gen = [k]; gen.length && seen.size < 40;) {
    const next = [];
    for (const x of gen) for (const kind of BACK) for (const y of records.get(x)?.[9][kind] || []) if (!seen.has(y) && seen.size < 40) { seen.add(y); next.push(y); }
    gen = next;
  }
  return seen.size - 1;
};
const featured = PEOPLE_FEATURED.map(q => {
  const k = qn(q), rec = records.get(k);
  assert.ok(rec, `featured ${q} is not in the people`);
  return [k, rec[0], rec[3], rec[1], rec[2]];
});

// ---------- browse: each field's best known ----------
const BROWSE = 100, browse = PEOPLE_LANES.map(() => []), fields = PEOPLE_LANES.map(() => 0);
for (const r of records.values()) fields[r[5]]++;
const undated = d => d.replace(/\s*\([^()]*\d[^()]*\)/g, ""); // "physicist (1879–1955)": the card shows the dates already
for (const k of people) { const r = records.get(k), b = browse[r[5]]; if (b.length < BROWSE) b.push([k, r[0], r[1], r[2], r[3], r[4] && undated(r[4]) ? short(undated(r[4])) : 0]); }

// ---------- write ----------
fs.rmSync(OUT, { recursive: true, force: true });
for (const d of ["s", "i", "k"]) fs.mkdirSync(path.join(OUT, d), { recursive: true });
let bytes = 0;
const write = (file, data) => { const s = JSON.stringify(data); bytes += Buffer.byteLength(s); fs.writeFileSync(path.join(OUT, file), s); };
for (const [key, list] of shards) write(`s/${key}_.json`, list);
const byShard = new Map();
for (const [k, rec] of records) (byShard.get(k % SHARDS) || byShard.set(k % SHARDS, {}).get(k % SHARDS))[k] = rec;
for (const [n, obj] of byShard) write(`i/${n}.json`, obj);
browse.forEach((list, i) => write(`k/${i}.json`, list));
write("meta.json", { count: records.size, shards: SHARDS, split: [...split].sort(), featured, fields });

// ---------- report ----------
const pct = (n, of) => `${(100 * n / of).toFixed(1)}%`, N = records.size;
const linked = people.filter(k => Object.keys(records.get(k)[9]).length).length;
console.log(`\n${N} people: ${linked} with links, ${N - linked} makers with none (${fromCatalog} only in the catalog); ${info.size - N + fromCatalog} without a name left out`);
console.log(`links kept: ${Object.entries(linkCount).map(([k, n]) => `${k} ${n}`).join(", ")}; dropped: ${report.self || 0} to themselves, ${report.late || 0} parents born after their child`);
console.log(`fields: ${PEOPLE_LANES.map((l, i) => `${l.name} ${pct(fieldCount.get(i) || 0, N)}`).join(", ")}`);
const best = people.filter(k => given.has(k)).slice(0, 10);
console.log(`joined from works: ${given.size} of ${cand.size} credited with an English article; fields: ${PEOPLE_LANES.map((l, i) => `${l.name} ${[...given.values()].filter(f => f === i).length}`).join(", ")}; best known: ${best.map(nameOf).join(", ")}`);
for (const k of best.slice(0, 5)) console.log(`  ${nameOf(k)} worked with: ${(ww.get(k) || []).slice(0, 6).map(([o, t]) => `${nameOf(o)} (${t})`).join(", ")}`);
console.log(`browse, best known: ${PEOPLE_LANES.map((l, i) => `${l.name}: ${browse[i].slice(0, 4).map(e => e[1]).join(", ")}`).join("; ")}`);
console.log(`worked with: ${ww.size} people, ${[...ww.values()].reduce((s, l) => s + l.length, 0)} names; ` +
  [35820, 7186, 8743, 1203].filter(k => ww.has(k)).map(k => `${nameOf(k)}: ${ww.get(k).slice(0, 5).map(([o, t]) => `${nameOf(o)} (${t})`).join(", ")}`).join("; "));
const unmapped = new Map();
for (const k of people) if (records.get(k)[5] === OTHER) for (const o of occ.get(k) || []) unmapped.set(o, (unmapped.get(o) || 0) + 1);
const occLabel = new Map(fs.existsSync(path.join(RAW, "person-occlabel.tsv")) ? read("occlabel").map(([q, l]) => [qn(q), l]) : []);
console.log(`commonest occupations of "Other": ${[...unmapped].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([o, n]) => `${occLabel.get(o) || "Q" + o} ${n}`).join(", ")}`);
console.log(`with a portrait ${pct(people.filter(k => info.get(k).img).length, N)}, a birth year ${pct(people.filter(k => info.get(k).born != null).length, N)}, a description ${pct(people.filter(k => info.get(k).d).length, N)}`);
const old = people.filter(k => info.get(k).born != null && info.get(k).born < 500);
console.log(`born before 500 CE: ${old.length}; best known: ${old.slice(0, 25).map(k => `${nameOf(k)} (${info.get(k).born})`).join(", ")}`);
console.log(`featured Roots sizes: ${featured.map(([k, name]) => `${name} ${rootsSize(k)}`).join(", ")}`);
const thin = featured.filter(([k]) => rootsSize(k) < 5).map(([, name]) => name);
console.log(thin.length ? `FEATURED WITH UNDER 5 ON THEIR ROOTS CHART: ${thin.join(", ")}` : "every featured person has 5+ on their Roots chart");
console.log(`${byShard.size} record shards, ${shards.size} search shards (${split.size} split), biggest ${Math.max(...[...shards.values()].map(s => s.length))} entries, ${(bytes / 1e6).toFixed(0)} MB`);

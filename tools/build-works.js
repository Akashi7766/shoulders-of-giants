// Builds works/, the data behind a creative work's Roots chart: who made it, what it drew on, its genre or art movement, and
// what the browser needs to know about each of those that it can't find in the People data (people/i) or the catalog.
//   works/meta.json            counts, shard sizes, role and link names, catalog kind name -> category of work
//   works/i/<q % shards>.json  { q: [makers [[q, roles, where]], earlier works [[q, how, where]], genres [[q, "e"]],
//                              later works [[q, how, where]] (only when there are any; a work with only those has [[], [], [], later])] }
//   works/e/<q % eshards>.json { q: record } for people outside the People data, groups, genres and works outside the catalog:
//     ["h", name, born, died, image, Wikipedias, description, en]    a person
//     ["g", name, founded, ended, image, Wikipedias, description, en, members [[q, where]], influences [[q, where]]]
//     ["k", name, year, Wikipedias, en, parent [q, "e"] or 0]        a genre or art movement
//     ["w", name, year, image, Wikipedias, description, en, category] a work, or anything else a work is based on or that drew on
//                                                                    one; category: film, tv, music, game, book, comic, painting or 0
//   works/c/<q % cshards>.json { person q: [[work q, roles, year, name, category]] } each person in the People data credited on
//                              works here: all their works, their main kind of work first, then the rest, each best known
//                              first (their Career chart and Work panel)
//   where: "p" the People data, "c" the catalog, "e" works/e. en: 1 if it has an English Wikipedia article. Missing: null
//   for years, 0 otherwise. Lines run only forward in time: anything dated after the dot it feeds is left out.
// Usage: node tools/build-works.js <works-raw-dir> <people-raw-dir>     (the raw tables from tools/fetch-works.js and the
//        People download), or node tools/build-works.js --test
const fs = require("fs"), path = require("path");

// role codes in the order makers are listed (the cast last); "c" reads "painter" on a painting. "a" and "u" are no property: they
// stand for "screenwriter" on a film of the person's own book or comic, Wikidata's way of crediting its author (Carrie, Stephen King)
const ROLES = [["P175", "s", "performer"], ["P57", "r", "director"], ["P50", "w", "author"], ["P170", "c", "creator"],
  ["P178", "v", "developer"], ["P86", "o", "composer"], ["P676", "l", "lyricist"], ["P58", "n", "screenwriter"], [null, "a", "author of the book"],
  [null, "u", "creator of the comic"], ["P287", "d", "designer"], ["P943", "g", "programmer"], ["P110", "j", "illustrator"], ["P162", "q", "producer"],
  ["P161", "x", "actor"]];
const ROLE = Object.fromEntries(ROLES.filter(([p]) => p).map(([p, c]) => [p, c])), ORDER = ROLES.map(r => r[1]);
const OWN = { book: "a", comic: "u" }; // a film's source -> what "screenwriter" means for that source's author or creator
// Careers: a film, show or game from more than a year after someone died is not theirs (Fantasia is not Beethoven's)
const SCREEN = new Set(["film", "tv", "game"]);
const SINGS = /\b(singer|musician|rapper|songwriter|composer|vocalist|guitarist|pianist|drummer|bassist|DJ|conductor)\b/i;
const ACTS = /\b(actor|actress|comedian|entertainer)\b/i;
const STAGE = require("../people.js").PEOPLE_LANES.findIndex(l => l.id === "p-music"); // the field whose people's acting counts
// how an earlier work feeds in, strongest first; "f" is also the one before it in its series. "Follows", not "sequel to":
// Wikidata also uses it for an author's next book (Mansfield Park follows Pride and Prejudice)
const HOWS = [["P144", "b", "based on"], ["P941", "i", "inspired by"], ["P5707", "m", "samples"], ["P155", "f", "follows"]];
const HOW = Object.fromEntries(HOWS.map(([p, c]) => [p, c])), HOW_ORDER = HOWS.map(h => h[1]);
const SERIES = new Set(["film", "tv", "book", "game", "comic"]);
const GENRE = { music: "P136", painting: "P135" };
const MAX = { cast: 40, role: 12, earlier: 12, genres: 3, members: 12, influences: 6, later: 30 };
const LATER_ORDER = ["f", "b", "i", "m"]; // a work's later works: its sequels first, then what was based on it ...
// a work outside the catalog: its category, from the names of its classes (the browser shows that category's icon)
const CAT_OF = [["tv", /televis|\bTV\b|web series|miniseries/i], ["film", /\bfilm\b|\bmovie\b/i], ["game", /\bgames?\b/i],
  ["comic", /comic|manga|graphic novel/i], ["book", /novel|\bbook\b|literary|written work|poem|\bplay\b|short story|novella/i],
  ["music", /song|single|album|musical|composition|opera|\bEP\b|soundtrack|symphony/i], ["painting", /painting|artwork|work of art|sculpture|fresco|mural/i]];
const LISTY = /\blist\b|ranking|award|poll/i; // "series" that are lists of the best films, not series
const push = (m, k, v) => (m.get(k) || m.set(k, []).get(k)).push(v);
const num = q => +q.slice(1);

// The rules, as a pure function of the downloaded facts (all ids "Q<n>"):
//   works    Map q -> { cat, year }                 the catalog's works
//   catalog  Map q -> { name, year, s }             every catalog thing (s: Wikipedias)
//   people   Map q -> { name, born, died, stage, s } the People data (stage: their field is Music & stage)
//   ents     Map q -> { name, desc, s, born, died, from, to, pub, start, img, en, human, cls: [class q] }
//   who [w, P, v], link [w, P, v], series [w, s, n], members [g, P, m], infl [g, i], up [g, u]; clsLabel Map class -> label
//   later [x, P, w]: x is based on, inspired by, samples or follows the catalog work w
//   adult [x, P, v]: x has a pornographic genre or class v, so it is no later work (porn parodies are "based on" famous works)
function buildWorks({ works, catalog, people, ents, who, link, series, members, infl, up, clsLabel, later = [], adult = [] }) {
  const known = q => people.has(q) || catalog.has(q) || !!ents.get(q)?.name;
  const where = q => people.has(q) ? "p" : catalog.has(q) ? "c" : "e";
  const sOf = q => people.get(q)?.s ?? catalog.get(q)?.s ?? ents.get(q)?.s ?? 0;
  const human = q => people.has(q) || !!ents.get(q)?.human;
  // the year a dot sits at: a person's birth, a group's founding, a work's first appearance, a genre's start
  const yearOf = q => {
    if (people.has(q)) return people.get(q).born;
    if (catalog.has(q)) return catalog.get(q).year;
    const e = ents.get(q);
    return !e ? null : e.human ? e.born : e.pub ?? e.from ?? e.start;
  };
  const genreYear = q => catalog.get(q)?.year ?? ents.get(q)?.from ?? ents.get(q)?.start ?? null;
  const before = (a, b) => a == null || b == null || a <= b; // forward in time, or not known to be backward
  const byS = (a, b) => sOf(b) - sOf(a);
  const whoOf = new Map(), linkOf = new Map();
  for (const [w, p, v] of who) push(whoOf, w, [p, v]);
  for (const [w, p, v] of link) push(linkOf, w, [p, v]);
  const laterOf = new Map();
  for (const [x, p, w] of later) push(laterOf, w, [p, x]);
  const porn = new Set(adult.map(r => r[0]));

  // the one before each work in its series, among the catalog's works (a list of the best films is not a series)
  const listy = s => (ents.get(s)?.cls || []).some(c => LISTY.test(clsLabel.get(c) || ""));
  const inSeries = new Map(), prev = new Map(), nextOf = new Map();
  for (const [w, s, n] of series) if (SERIES.has(works.get(w)?.cat) && !listy(s) && isFinite(parseFloat(n))) push(inSeries, s, [parseFloat(n), w]);
  for (const list of inSeries.values()) {
    list.sort((a, b) => a[0] - b[0]);
    list.forEach(([n, w], i) => {
      let j = i - 1;
      while (j >= 0 && list[j][0] === n) j--;
      if (j >= 0 && !prev.has(w)) { prev.set(w, list[j][1]); push(nextOf, list[j][1], w); }
    });
  }

  // need: what gets a works/e record: q -> "k" a genre, "K" a parent genre (no parent of its own), "m" a maker, "w" the rest
  const records = new Map(), need = new Map(), careerOf = new Map(); // careerOf: person -> [[work, roles]]
  const want = (q, t, h) => { if (h === "e" && !need.has(q)) need.set(q, t); };
  for (const [w, { cat, year }] of works) {
    // makers: one entry per person or group, with all their roles; none born or founded after the work
    const roles = new Map();
    for (const [p, v] of whoOf.get(w) || []) {
      if (!ROLE[p] || !(people.has(v) || ents.get(v)?.name) || !before(yearOf(v), year)) continue;
      (roles.get(v) || roles.set(v, new Set()).get(v)).add(ROLE[p]);
    }
    for (const [p, src] of linkOf.get(w) || []) { // "screenwriter" of a film of their own book or comic: its author or creator
      const code = p === "P144" && OWN[works.get(src)?.cat];
      if (code) for (const [sp, v] of whoOf.get(src) || []) if ((sp === "P50" || sp === "P170") && roles.get(v)?.delete("n")) roles.get(v).add(code);
    }
    const all = [...roles].map(([v, set]) => [v, ORDER.filter(c => set.has(c)).join("")]);
    const crew = all.filter(([, r]) => r !== "x").sort((a, b) => ORDER.indexOf(a[1][0]) - ORDER.indexOf(b[1][0]) || byS(a[0], b[0]));
    const per = {}, kept = crew.filter(([, r]) => (per[r[0]] = (per[r[0]] || 0) + 1) <= MAX.role);
    const cast = all.filter(([, r]) => r === "x").sort((a, b) => byS(a[0], b[0])).slice(0, MAX.cast);
    const makers = [...kept, ...cast].map(([v, r]) => [v, r, people.has(v) ? "p" : "e"]);
    // careers: every credit, not only the ones the chart has room for. But nothing on a film, show or game from more than a year
    // after they died; an actor credit only for someone in Music & stage or described as an actor, and only up to a year after
    // they died (the rest is archive footage, a part someone else played, or a documentary about them); and no performer credit
    // on a song from before they were 10 (a cover of an older song)
    for (const [v, r] of all) {
      const p = people.get(v);
      if (!p) continue;
      const late = year != null && p.died != null && year > p.died + 1;
      if (late && SCREEN.has(cat)) continue;
      let role = late || !(p.stage || ACTS.test(p.desc || "")) ? r.replace("x", "") : r;
      if (cat === "music" && year != null && p.born != null && year < p.born + 10) role = role.replace("s", "");
      if (role) push(careerOf, v, [w, role]);
    }

    // earlier works: based on, inspired by, samples, and (films, TV, books, games, comics) the one it follows in its series
    const how = new Map();
    const feed = (v, c) => { if (v !== w && !how.has(v) && known(v) && yearOf(v) != null && before(yearOf(v), year)) how.set(v, c); };
    const links = (linkOf.get(w) || []).filter(([p]) => HOW[p] && (p !== "P155" || SERIES.has(cat)));
    links.sort((a, b) => HOW_ORDER.indexOf(HOW[a[0]]) - HOW_ORDER.indexOf(HOW[b[0]]));
    for (const [p, v] of links) feed(v, HOW[p]);
    if (!links.some(([p]) => p === "P155") && prev.has(w)) feed(prev.get(w), "f");
    const earlier = [...how].sort((a, b) => HOW_ORDER.indexOf(a[1]) - HOW_ORDER.indexOf(b[1]) || byS(a[0], b[0]))
      .slice(0, MAX.earlier).map(([v, c]) => [v, c, where(v)]);

    // genres (music) or art movement (paintings): dated, not after the work, best-known first
    const genres = [...new Set((linkOf.get(w) || []).filter(([p]) => p === GENRE[cat]).map(([, v]) => v))]
      .filter(v => (catalog.has(v) || ents.get(v)?.name) && genreYear(v) != null && before(genreYear(v), year))
      .sort(byS).slice(0, MAX.genres);

    // later works (What it inspired): based on it, inspired by it, sampling it, and (films, TV, books, games, comics) its sequel or
    // the next one in its series; dated, not before the work; no people or lists. Sequels first, then the best-known
    const after = new Map();
    const take = (x, c) => { if (x !== w && !after.has(x) && !how.has(x) && !porn.has(x) && known(x) && !human(x) && !listy(x) && yearOf(x) != null && before(year, yearOf(x))) after.set(x, c); };
    const back = (laterOf.get(w) || []).filter(([p]) => HOW[p] && (p !== "P155" || SERIES.has(cat)));
    back.sort((a, b) => HOW_ORDER.indexOf(HOW[a[0]]) - HOW_ORDER.indexOf(HOW[b[0]]));
    for (const [p, x] of back) take(x, HOW[p]);
    if (!back.some(([p]) => p === "P155")) for (const x of nextOf.get(w) || []) take(x, "f");
    const next = [...after].sort((a, b) => LATER_ORDER.indexOf(a[1]) - LATER_ORDER.indexOf(b[1]) || byS(a[0], b[0]))
      .slice(0, MAX.later).map(([x, c]) => [x, c, where(x)]);

    const roots = makers.length || earlier.length || genres.length;
    if (!roots && !next.length) continue;
    if (roots) {
      makers.forEach(([v, , h]) => want(v, "m", h));
      earlier.forEach(([v, , h]) => want(v, "w", h));
      genres.forEach(v => need.set(v, "k"));
    }
    next.forEach(([x, , h]) => want(x, "w", h));
    const rec = [makers.map(([v, r, h]) => [num(v), r, h]), earlier.map(([v, c, h]) => [num(v), c, h]), genres.map(v => [num(v), "e"])];
    if (next.length) rec.push(next.map(([x, c, h]) => [num(x), c, h]));
    records.set(w, rec);
  }

  // works/e: one record each, and whatever those point at (a group's members and influences, a genre's parent)
  const memberOf = new Map(), inflOf = new Map(), upOf = new Map();
  for (const [g, , m] of members) push(memberOf, g, m);
  for (const [g, i] of infl) push(inflOf, g, i);
  for (const [g, u] of up) push(upOf, g, u);
  const e = new Map(), E = q => ents.get(q) || {}, img = q => E(q).img || 0, desc = q => E(q).desc || 0, en = q => catalog.has(q) || E(q).en ? 1 : 0;
  const catOf = q => CAT_OF.find(([, re]) => (E(q).cls || []).some(c => re.test(clsLabel.get(c) || "")))?.[0] || 0;
  const genreLike = q => (E(q).cls || []).some(c => /\b(genre|movement|style)\b/i.test(clsLabel.get(c) || "")); // blues as an influence
  for (const [q, t] of need) { // grows while it runs
    if (t === "k" || t === "K" || genreLike(q) && !human(q)) {
      const y = genreYear(q), name = catalog.get(q)?.name ?? E(q).name;
      const parent = t !== "k" ? null : [...new Set(upOf.get(q) || [])]
        .filter(u => u !== q && (catalog.has(u) || E(u).name) && genreYear(u) != null && genreYear(u) <= (y ?? Infinity)).sort(byS)[0];
      if (parent && !need.has(parent)) need.set(parent, "K");
      e.set(q, ["k", name, y, sOf(q), en(q), parent ? [num(parent), "e"] : 0]);
    } else if (human(q)) e.set(q, ["h", E(q).name, E(q).born ?? null, E(q).died ?? null, img(q), sOf(q), desc(q), en(q)]);
    else if (t === "m") { // a group: its members (none who joined after it began) and the groups and people it drew on
      const from = E(q).from ?? null;
      const ms = [...new Set(memberOf.get(q) || [])].filter(m => human(m) && (people.has(m) || E(m).name) && before(yearOf(m), from)).sort(byS).slice(0, MAX.members);
      const is = [...new Set(inflOf.get(q) || [])].filter(i => i !== q && known(i) && before(yearOf(i), from)).sort(byS).slice(0, MAX.influences);
      for (const v of [...ms, ...is]) want(v, "m", where(v));
      e.set(q, ["g", E(q).name, from, E(q).to ?? null, img(q), sOf(q), desc(q), en(q), ms.map(m => [num(m), where(m)]), is.map(i => [num(i), where(i)])]);
    } else e.set(q, ["w", E(q).name, yearOf(q) ?? null, img(q), sOf(q), desc(q), en(q), catOf(q)]);
  }
  // careers: each person in the People data -> their works here, their main kind of work first, then the rest, each best known
  // first: [work, roles, year, name, category]. Their main kind of work: singing and playing or acting, whichever their description
  // names first ("American singer and actor"); else the kind they have the most credits for. Performing, composing and writing
  // the words of songs are one kind; producing and the author's credit on a film of their book are never the main one
  const fame = w => catalog.get(w)?.s || 0, yr = w => works.get(w).year ?? Infinity, kind = c => "sol".includes(c) ? "m" : c;
  const mainOf = (v, list) => {
    const d = people.get(v).desc || "", sing = d.search(SINGS), act = d.search(ACTS), n = {};
    for (const [, r] of list) for (const k of new Set([...r].map(kind))) if (!"qau".includes(k)) n[k] = (n[k] || 0) + 1;
    const said = sing >= 0 && (act < 0 || sing < act) ? "m" : act >= 0 ? "x" : null;
    return said && n[said] ? said : Object.keys(n).sort((a, b) => n[b] - n[a])[0];
  };
  const careers = new Map([...careerOf].map(([v, list]) => {
    const main = mainOf(v, list), other = r => [...r].some(c => kind(c) === main) ? 0 : 1;
    return [v, list.sort(([a, ra], [b, rb]) => other(ra) - other(rb) || fame(b) - fame(a) || yr(a) - yr(b))
      .map(([w, r]) => [num(w), r, works.get(w).year ?? null, catalog.get(w)?.name ?? null, works.get(w).cat])];
  }));
  return { records, e, careers };
}

// spreads { q: record } over shards of about `size` bytes: q % shards
function shard(map, size) {
  const total = [...map].reduce((n, [q, r]) => n + q.length + JSON.stringify(r).length + 4, 0);
  const shards = Math.max(1, Math.round(total / size)), out = Array.from({ length: shards }, () => ({}));
  for (const [q, r] of map) out[num(q) % shards][num(q)] = r;
  return out;
}

function test() {
  const assert = require("assert");
  const Q = n => "Q" + n;
  const works = new Map([[Q(1), { cat: "music", year: 1975 }], [Q(2), { cat: "film", year: 2010 }], [Q(3), { cat: "film", year: 2001 }],
    [Q(4), { cat: "film", year: 2004 }], [Q(5), { cat: "painting", year: 1505 }], [Q(6), { cat: "book", year: 1990 }], [Q(9), { cat: "comic", year: 2000 }]]);
  const catalog = new Map([...works].map(([q, w]) => [q, { name: "work " + q, year: w.year, s: 10 }]));
  catalog.get(Q(2)).s = 50; // the best known of Composer's works
  catalog.set(Q(70), { name: "Rock music", year: 1948, s: 90 });
  const people = new Map([[Q(10), { name: "Composer", born: 1946, s: 80 }], [Q(11), { name: "Too young", born: 1990, s: 5 }],
    [Q(12), { name: "Statesman", born: 1900, s: 0 }], [Q(13), { name: "Actor", born: 1940, died: 2005, stage: true, s: 0 }]]);
  const ents = new Map();
  const ent = (n, o) => ents.set(Q(n), { name: "e" + n, s: 1, cls: [], ...o });
  for (let i = 0; i < 45; i++) ent(100 + i, { human: true, born: 1970, s: i }); // the cast of Q2
  for (let i = 0; i < 15; i++) ent(200 + i, { human: true, born: 1960, s: i }); // the producers of Q2
  ent(20, { from: 1970, s: 50 }); // a band
  for (let i = 0; i < 15; i++) ent(300 + i, { human: true, born: i < 14 ? 1940 + i : 1980, s: i }); // its members; Q314 born after it began
  ent(21, { human: true, born: 1942, s: 70 }); ent(22, { human: true, born: 1980 }); ent(23, { from: 1890, s: 40, cls: [Q(901)] }); // its influences
  ent(30, { pub: 1999, s: 5 }); ent(31, { pub: 2020 }); // an earlier work, one dated after the work
  ent(40, { from: 1967, s: 60 }); ent(41, { from: 1980, s: 99 }); ent(42, { s: 99 }); ent(43, { from: 1890, s: 20 }); ent(44, { from: 1960, s: 10 });
  ent(50, { start: 1400, s: 30 }); ent(60, { cls: [Q(900)] }); ent(61, {});
  // later works of the book Q6 (1990): a film, one dated before it, one undated, a person, one both based on and inspired by it,
  // its sequel; and one "following" the song Q1, which has no sequels
  ent(80, { pub: 1995, s: 50, cls: [Q(902)] }); ent(81, { pub: 1985 }); ent(82, {}); ent(83, { human: true, born: 1995 });
  ent(84, { pub: 2000, s: 70 }); ent(85, { pub: 1992, s: 1 }); ent(86, { pub: 1980 }); ent(87, { pub: 2005, s: 99 }); // Q87: a porn parody
  const later = [[Q(80), "P144", Q(6)], [Q(81), "P941", Q(6)], [Q(82), "P144", Q(6)], [Q(83), "P144", Q(6)], [Q(84), "P941", Q(6)],
    [Q(84), "P144", Q(6)], [Q(85), "P155", Q(6)], [Q(86), "P155", Q(1)], [Q(87), "P144", Q(6)]];
  const adult = [[Q(87), "P136", Q(950)]];
  const who = [[Q(1), "P86", Q(10)], [Q(1), "P676", Q(10)], [Q(1), "P175", Q(20)], [Q(1), "P162", Q(11)], [Q(1), "P175", Q(999)],
    ...[...Array(45)].map((_, i) => [Q(2), "P161", Q(100 + i)]), ...[...Array(15)].map((_, i) => [Q(2), "P162", Q(200 + i)]),
    [Q(2), "P57", Q(100)], [Q(2), "P86", Q(10)], [Q(4), "P161", Q(12)], [Q(4), "P161", Q(13)], [Q(2), "P161", Q(13)]];
  const link = [[Q(1), "P155", Q(6)], [Q(1), "P136", Q(40)], [Q(1), "P136", Q(41)], [Q(1), "P136", Q(42)], [Q(1), "P136", Q(43)],
    [Q(1), "P136", Q(44)], [Q(1), "P136", Q(70)], [Q(1), "P135", Q(50)],
    [Q(2), "P144", Q(30)], [Q(2), "P941", Q(30)], [Q(2), "P144", Q(31)], [Q(2), "P136", Q(40)], [Q(5), "P135", Q(50)]];
  const series = [[Q(3), Q(61), "1"], [Q(4), Q(61), "2"], [Q(2), Q(61), "3"], [Q(6), Q(60), "1"], [Q(2), Q(60), "2"]];
  const members = [...[...Array(15)].map((_, i) => [Q(20), "P527", Q(300 + i)]), [Q(20), "P463", Q(300)]];
  const infl = [[Q(20), Q(21)], [Q(20), Q(22)], [Q(20), Q(23)]], up = [[Q(40), Q(70)], [Q(44), Q(41)], [Q(70), Q(71)]];
  catalog.set(Q(71), { name: "Popular music", year: 1900, s: 80 });
  // careers, the finer rules: [work, category, year, fame], the people credited on them, and two films based on a book and a comic
  for (const [q, cat, year, s] of [[500, "book", 1990, 30], [501, "film", 1996, 40], [502, "film", 2006, 10], [503, "music", 1808, 10],
    [504, "film", 1940, 10], [505, "music", 1976, 10], [506, "film", 2001, 10], [507, "music", 1985, 10], [508, "music", 1992, 10],
    [509, "film", 2005, 99], [510, "film", 2006, 5], [511, "film", 2001, 99], [512, "film", 2002, 50], [513, "film", 2004, 20],
    [514, "comic", 1962, 10], [515, "film", 2002, 99]]) { works.set(Q(q), { cat, year }); catalog.set(Q(q), { name: "work " + Q(q), year, s }); }
  people.set(Q(600), { name: "Novelist", born: 1940, desc: "American novelist", s: 0 });
  people.set(Q(601), { name: "Old composer", born: 1770, died: 1827, s: 0 });
  people.set(Q(602), { name: "Martial artist", born: 1963, desc: "Chinese martial artist and actor", s: 0 });
  people.set(Q(603), { name: "Singer", born: 1980, desc: "American singer and actress", s: 0 });
  people.set(Q(604), { name: "Filmmaker", born: 1946, desc: "American filmmaker", s: 0 });
  people.set(Q(605), { name: "Comic writer", born: 1922, died: 2018, s: 0 });
  who.push([Q(500), "P50", Q(600)], [Q(501), "P58", Q(600)], [Q(502), "P161", Q(13)], [Q(503), "P86", Q(601)], [Q(504), "P86", Q(601)],
    [Q(505), "P86", Q(601)], [Q(506), "P161", Q(602)], [Q(507), "P175", Q(603)], [Q(508), "P175", Q(603)], [Q(509), "P161", Q(603)],
    [Q(510), "P161", Q(603)], [Q(511), "P162", Q(604)], [Q(512), "P162", Q(604)], [Q(513), "P57", Q(604)], [Q(514), "P170", Q(605)],
    [Q(515), "P58", Q(605)]);
  link.push([Q(501), "P144", Q(500)], [Q(515), "P144", Q(514)]);
  const clsLabel = new Map([[Q(900), "Wikimedia list article"], [Q(901), "music genre"], [Q(902), "feature film"]]);
  const { records, e, careers } = buildWorks({ works, catalog, people, ents, who, link, series, members, infl, up, clsLabel, later, adult });
  const [m1, w1, g1] = records.get(Q(1)), [m2, w2] = records.get(Q(2));
  // a person credited twice is one dot with both roles; nobody born after the work; unknown ids left out
  assert.deepStrictEqual(m1, [[20, "s", "e"], [10, "ol", "p"]]);
  // the cast: 40, best-known first, the director who also acts listed once, as director and actor
  assert.deepStrictEqual(m2[0], [100, "rx", "e"]);
  assert.strictEqual(m2.filter(m => m[1] === "x").length, 40);
  assert.strictEqual(m2.find(m => m[1] === "x")[0], 144);
  assert.strictEqual(m2.filter(m => m[1] === "q").length, 12);
  // earlier works: based on wins over inspired by, nothing dated after the work, a series' predecessor; a list is no series
  assert.deepStrictEqual(w2, [[30, "b", "e"], [4, "f", "c"]]);
  assert.deepStrictEqual(records.get(Q(4))[1], [[3, "f", "c"]]);
  assert.ok(!records.has(Q(9)), "a work with nothing has no record");
  // later works: the next one in its series; a work with only later works has a record too
  assert.deepStrictEqual(records.get(Q(3)), [[], [], [], [[4, "f", "c"]]]);
  assert.deepStrictEqual(records.get(Q(4))[3], [[2, "f", "c"]]);
  // the sequel first, then best-known; based on wins over inspired by; none dated before, undated, people, porn; no sequels of a song
  assert.deepStrictEqual(records.get(Q(6)), [[], [], [], [[85, "f", "e"], [84, "b", "e"], [80, "b", "e"]]]);
  assert.ok(!e.has(Q(87)), "a work left out has no works/e record");
  assert.strictEqual(records.get(Q(1)).length, 3);
  assert.deepStrictEqual(e.get(Q(80)), ["w", "e80", 1995, 0, 50, 0, 0, "film"]);
  // "follows" is not used on music; genres only on music (dated, not after the work, at most 3), movements only on paintings
  assert.deepStrictEqual(w1, []);
  assert.deepStrictEqual(g1, [[70, "e"], [40, "e"], [43, "e"]]);
  assert.deepStrictEqual(records.get(Q(5)), [[], [], [[50, "e"]]]);
  assert.strictEqual(records.get(Q(2))[2].length, 0);
  // works/e: the band with up to 12 members (none who joined after it began), the influences before it; genre parents
  const band = e.get(Q(20));
  assert.strictEqual(band[0], "g");
  assert.strictEqual(band[8].length, 12);
  assert.ok(!band[8].some(([q]) => q === 314) && band[8][0][0] === 313);
  assert.deepStrictEqual(band[9], [[21, "e"], [23, "e"]]);
  assert.strictEqual(e.get(Q(23))[0], "k", "a genre the band drew on is a genre, not a group");
  // a genre's parent, one step only: rock music is a genre of Q1 and so has its own parent; popular music is only a parent
  assert.deepStrictEqual(e.get(Q(40)), ["k", "e40", 1967, 60, 0, [70, "e"]]);
  assert.deepStrictEqual(e.get(Q(70)), ["k", "Rock music", 1948, 90, 1, [71, "e"]]);
  assert.deepStrictEqual(e.get(Q(71)), ["k", "Popular music", 1900, 80, 1, 0]);
  assert.deepStrictEqual(e.get(Q(30)), ["w", "e30", 1999, 0, 5, 0, 0, 0]);
  assert.ok(e.get(Q(313))[0] === "h" && !e.has(Q(10)) && !e.has(Q(4)), "People and catalog ids have no works/e record");
  // careers: someone in People gets their works here, best known first, each with all their roles on it; nothing from before
  // they were born, and no list for anyone outside People
  assert.deepStrictEqual(careers.get(Q(10)), [[2, "o", 2010, "work Q2", "film"], [1, "ol", 1975, "work Q1", "music"]]);
  assert.ok(!careers.has(Q(11)), "no work from before they were born");
  assert.ok(!careers.has(Q(100)), "people outside People have no list");
  // an actor credit counts only for someone in Music & stage or described as an actor, and only in their lifetime and the year
  // after, when a last film can come out (the rest is archive footage, a part someone else played, or a documentary about them)
  assert.ok(!careers.has(Q(12)), "a statesman's cast credits are no career");
  assert.deepStrictEqual(careers.get(Q(13)), [[4, "x", 2004, "work Q4", "film"], [502, "x", 2006, "work Q502", "film"]]);
  assert.deepStrictEqual(careers.get(Q(602)), [[506, "x", 2001, "work Q506", "film"]]);
  // a film, show or game from more than a year after someone died is no work of theirs (Fantasia is not Beethoven's); music and
  // books stay
  assert.deepStrictEqual(careers.get(Q(601)).map(w => w[0]), [503, 505]);
  // no performer credit on a song from before they were 10: that is a cover of an older song. Their main kind of work first
  // (singing, which their description names before acting, though they have more films), then the rest, each best known first
  assert.deepStrictEqual(careers.get(Q(603)).map(w => w[0]), [508, 509, 510]);
  // with no singing or acting in their description, their main kind of work is the one with the most credits, producing aside
  assert.deepStrictEqual(careers.get(Q(604)).map(w => w[0]), [513, 511, 512]);
  // "screenwriter" of a film of their own book or comic is Wikidata's way of crediting the author or creator: the film's Roots chart
  // and their Career say so, and that credit never makes it their main kind of work
  assert.deepStrictEqual(records.get(Q(501))[0], [[600, "a", "p"]]);
  assert.deepStrictEqual(careers.get(Q(600)).map(w => w.slice(0, 2)), [[500, "w"], [501, "a"]]);
  assert.deepStrictEqual(careers.get(Q(605)).map(w => w.slice(0, 2)), [[514, "c"], [515, "u"]]);
  // shards: q % shards
  const sh = shard(new Map([["Q7", [1]], ["Q8", [2]]]), 10);
  assert.ok(sh.length === 2 && sh[1][7] && sh[0][8]);
  // the cast and crew who joined the People data from works here are People too, from what the works' download says of them
  const jp = { people: new Map([["Q1", { name: "In" }]]), ents: new Map([["Q1", { name: "x", human: true }],
    ["Q2", { name: "Ann", born: 1970, died: null, desc: "American actress", s: 9, human: true }], ["Q3", { name: "A band", human: false }]]) };
  joinPeople(jp, new Map([["Q1", 0], ["Q2", STAGE], ["Q3", STAGE], ["Q9", 2]]));
  assert.deepStrictEqual(jp.people.get("Q2"), { name: "Ann", born: 1970, died: null, stage: true, desc: "American actress", s: 9 });
  assert.ok(jp.people.get("Q1").name === "In" && !jp.people.has("Q3") && !jp.people.has("Q9")); // in already, a group, unknown
  console.log("build-works: all checks pass");
}

// people in the People data who aren't in its download (the cast and crew who joined it from works here), from the works' facts.
// fields: q -> field index
function joinPeople({ people, ents }, fields) {
  for (const [q, f] of fields) {
    const e = ents.get(q);
    if (!people.has(q) && e?.human) people.set(q, { name: e.name, born: e.born, died: e.died, stage: f === STAGE, desc: e.desc || "", s: e.s });
  }
}

// what buildWorks takes, read from the raw tables. inData: q -> field index of everyone in the People data, or null before there
// is one (then everyone named in person-info.tsv counts as in it); anyone else from the People download is an entity like the rest
function readWorks(raw, peopleRaw, inData) {
  const { tsv } = require("./fetch-wikidata.js"), { catalog: readCatalog, workIds } = require("./fetch-works.js");
  const root = path.join(__dirname, ".."), json = f => JSON.parse(fs.readFileSync(f, "utf8"));
  const int = v => v === "" || v == null ? null : +v, pic = v => v ? v.replace(/%20/g, "_") : 0; // as the catalog names its pictures
  const rows = n => fs.existsSync(path.join(raw, n + ".tsv")) ? tsv(path.join(raw, n + ".tsv")) : [];

  const cat = readCatalog(), catalog = new Map();
  for (const f of fs.readdirSync(path.join(root, "catalog", "i"))) for (const [q, r] of Object.entries(json(path.join(root, "catalog", "i", f)))) catalog.set("Q" + q, { name: r[0], year: r[2], s: 0 });
  for (const f of fs.readdirSync(path.join(root, "catalog", "s"))) for (const r of json(path.join(root, "catalog", "s", f))) { const c = catalog.get("Q" + r[0]); if (c) c.s = Math.max(c.s, r[4] || 0); }
  const works = new Map([...workIds(cat)].map(([q, c]) => [q, { cat: c, year: catalog.get(q).year }]));

  const ents = new Map(), people = new Map();
  for (const [p, l, m, d, born, died, , img, s] of tsv(path.join(peopleRaw, "person-info.tsv"))) {
    if (!(l || m)) continue;
    if (!inData || inData.has(p)) people.set(p, { name: l || m, born: int(born), died: int(died), stage: inData?.get(p) === STAGE, desc: d || "", s: +s || 0 });
    else ents.set(p, { name: l || m, desc: d || 0, s: +s || 0, born: int(born), died: int(died), img: pic(img), en: 1, human: true, cls: ["Q5"] });
  }
  for (const sfx of ["", "2", "3"]) {
    for (const [x, l, m, d, s, born, died, from, to, pub, start, img] of rows("work-ent" + sfx)) if (l || m)
      ents.set(x, { name: l || m, desc: d || 0, s: +s || 0, born: int(born), died: int(died), from: int(from), to: int(to), pub: int(pub), start: int(start), img: pic(img), en: 0, human: false, cls: [] });
    for (const [x, c] of rows("work-cls" + sfx)) { const e = ents.get(x); if (e) { e.cls.push(c); if (c === "Q5") e.human = true; } }
    for (const [x] of rows("work-en" + sfx)) { const e = ents.get(x); if (e) e.en = 1; }
  }
  joinPeople({ people, ents }, inData || new Map());
  return { works, catalog, people, ents, who: rows("work-who"), link: rows("work-link"), series: rows("work-series"),
    members: rows("work-member"), infl: rows("work-infl"), up: rows("work-up"), clsLabel: new Map([...rows("work-clslabel"), ...rows("work-clslabel3")]),
    later: rows("work-later"), adult: rows("work-adult") };
}

function main(raw, peopleRaw) {
  if (!raw || !peopleRaw) throw new Error("usage: node tools/build-works.js <works-raw-dir> <people-raw-dir>   (or --test)");
  const { KINDS } = require("./fetch-works.js"), root = path.join(__dirname, ".."), json = f => JSON.parse(fs.readFileSync(f, "utf8"));
  const pdir = path.join(root, "people", "i"); // the People data: once it is built here, the people really in it
  const inData = fs.existsSync(pdir) ? new Map(fs.readdirSync(pdir).flatMap(f => Object.entries(json(path.join(pdir, f))).map(([q, r]) => ["Q" + q, r[5]]))) : null; // q -> field
  if (!inData) console.log("no people/ here yet: everyone named in person-info.tsv counts as in the People data");
  const input = readWorks(raw, peopleRaw, inData), { works, catalog, people, ents } = input;
  const { records, e, careers } = buildWorks(input);

  const dir = path.join(root, "works"), SIZE = 20000;
  fs.rmSync(dir, { recursive: true, force: true });
  for (const d of ["i", "e", "c"]) fs.mkdirSync(path.join(dir, d), { recursive: true });
  const I = shard(records, SIZE), X = shard(e, SIZE), C = shard(careers, SIZE);
  I.forEach((o, n) => fs.writeFileSync(path.join(dir, "i", n + ".json"), JSON.stringify(o)));
  X.forEach((o, n) => fs.writeFileSync(path.join(dir, "e", n + ".json"), JSON.stringify(o)));
  C.forEach((o, n) => fs.writeFileSync(path.join(dir, "c", n + ".json"), JSON.stringify(o)));
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify({ count: records.size, shards: I.length, ecount: e.size, eshards: X.length,
    ccount: careers.size, cshards: C.length,
    roles: Object.fromEntries(ROLES.map(([, c, l]) => [c, l])), how: Object.fromEntries(HOWS.map(([, c, l]) => [c, l])),
    cats: Object.fromEntries(Object.entries(KINDS).flatMap(([c, names]) => names.map(n => [n, c]))) })); // kind name -> category

  // the report
  const nameOf = q => people.get(q)?.name ?? catalog.get(q)?.name ?? ents.get(q)?.name ?? q;
  const dots = r => 1 + r[0].length + r[1].length + r[2].length + r[0].reduce((n, [q, , h]) => n + (h === "e" && e.get("Q" + q)?.[0] === "g" ? e.get("Q" + q)[8].length : 0), 0);
  const pct = (a, b) => `${a} (${Math.round(100 * a / (b || 1))}%)`, byCat = {}, roots = r => r[0].length + r[1].length + r[2].length > 0;
  for (const [q, { cat: c }] of works) {
    const t = byCat[c] ||= [0, 0, 0, 0], r = records.get(q);
    t[0]++;
    if (r && roots(r)) { t[1]++; if (dots(r) >= 3) t[2]++; }
    if (r?.[3]) t[3]++;
  }
  const R = [...records.values()].filter(roots).length, L = [...records.values()].filter(r => r[3]).length;
  console.log(`${R} of ${works.size} works have a Roots chart and ${L} a What it inspired chart; works/e: ${e.size} records`);
  for (const [c, [n, r, three, l]] of Object.entries(byCat)) console.log(`  ${c.padEnd(9)} ${n} works, Roots ${pct(r, n)}, 3+ dots ${pct(three, n)}, What it inspired ${pct(l, n)}`);
  const ls = [...records].filter(([, r]) => r[3]).map(([q, r]) => [q, r[3].length]).sort((a, b) => b[1] - a[1]);
  console.log(`  later works per work: ${ls.filter(([, n]) => n >= MAX.later).length} at the cap of ${MAX.later}, ${ls.filter(([, n]) => n === 1).length} with one; most: ${ls.slice(0, 5).map(([q, n]) => `${nameOf(q)} ${n}`).join(", ")}`);
  const catTally = {};
  for (const r of e.values()) if (r[0] === "w") catTally[r[7] || "?"] = (catTally[r[7] || "?"] || 0) + 1;
  console.log(`  works/e works by category: ${JSON.stringify(catTally)}`);
  const types = {};
  for (const r of e.values()) types[r[0]] = (types[r[0]] || 0) + 1;
  const size = d => fs.readdirSync(path.join(dir, d)).reduce((n, f) => n + fs.statSync(path.join(dir, d, f)).size, 0) / 1e6;
  console.log(`  works/e by type: ${JSON.stringify(types)}; works/i ${size("i").toFixed(1)} MB in ${I.length} shards, works/e ${size("e").toFixed(1)} MB in ${X.length}`);
  const credits = [...careers.values()].reduce((n, l) => n + l.length, 0), most = [...careers].sort((a, b) => b[1].length - a[1].length).slice(0, 5);
  console.log(`  works/c: ${careers.size} people, ${credits} credits, ${size("c").toFixed(1)} MB in ${C.length} shards; most: ${most.map(([q, l]) => `${nameOf(q)} ${l.length}`).join(", ")}`);
  console.log("  biggest Roots: " + [...records].map(([q, r]) => [q, dots(r)]).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([q, n]) => `${nameOf(q)} ${n}`).join(", "));
  const show = (q, r) => {
    const ms = r[0].map(([m, roles]) => `${nameOf("Q" + m)} (${[...roles].map(c => ROLES.find(x => x[1] === c)[2]).join(", ")})`);
    console.log(`\n${nameOf(q)} (${q}, ${works.get(q).year}): ${ms.length} makers: ${ms.slice(0, 12).join("; ")}${ms.length > 12 ? " ..." : ""}`);
    for (const [m, , h] of r[0]) { const g = h === "e" && e.get("Q" + m); if (g && g[0] === "g") console.log(`  ${g[1]} (${g[2] ?? "?"}): members ${g[8].map(([x]) => nameOf("Q" + x)).join(", ") || "none"}; influences ${g[9].map(([x]) => nameOf("Q" + x)).join(", ") || "none"}`); }
    if (r[1].length) console.log("  earlier: " + r[1].map(([x, c]) => `${nameOf("Q" + x)} (${HOWS.find(h => h[1] === c)[2]})`).join("; "));
    if (r[2].length) console.log("  genres: " + r[2].map(([x]) => { const k = e.get("Q" + x); return `${k[1]} ${k[2]}${k[5] ? ` ← ${e.get("Q" + k[5][0])?.[1]} ${e.get("Q" + k[5][0])?.[2]}` : ""}`; }).join("; "));
  };
  const yearOf = x => catalog.get("Q" + x)?.year ?? e.get("Q" + x)?.[2];
  const showLater = (q, r) => console.log(`  later (${r[3].length}): ` + r[3].slice(0, 12).map(([x, c]) => `${nameOf("Q" + x)} ${yearOf(x)} (${c})`).join("; ") + (r[3].length > 12 ? " ..." : ""));
  const find = name => [...works.keys()].filter(w => catalog.get(w).name === name).sort((a, b) => catalog.get(b).s - catalog.get(a).s)[0];
  for (const name of ["Bohemian Rhapsody", "Thriller", "Inception", "The Godfather", "Mona Lisa", "Tetris", "Harry Potter and the Chamber of Secrets", "Toy Story 2"]) {
    const q = find(name), r = q && records.get(q);
    if (!q) console.log(`\n${name}: not a catalog work`);
    else if (!r || !roots(r)) console.log(`\n${name} (${q}): no Roots chart`);
    else show(q, r);
    if (r?.[3]) showLater(q, r);
  }
  for (const name of ["Pride and Prejudice", "Harry Potter and the Philosopher's Stone", "The Lord of the Rings", "Star Wars", "Frankenstein", "Dracula"]) {
    const q = find(name), r = q && records.get(q);
    console.log(`\n${name} (${q}, ${q && works.get(q).year}): ${r?.[3] ? "" : "no What it inspired chart"}`);
    if (r?.[3]) showLater(q, r);
  }
}

if (require.main === module) {
  if (process.argv.includes("--test")) test();
  else main(process.argv[2], process.argv[3]);
}
module.exports = { buildWorks, readWorks, joinPeople, ROLE };

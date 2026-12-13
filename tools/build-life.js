// Builds the Living things catalog from the life-*.tsv tables that tools/fetch-wikidata.js downloads (step "life"):
//   life/meta.json         counts, shard layout, rank names and the milestones (life.js ids) taxa hang off
//   life/s/<prefix>_.json  search shards: [qid number, name, rank, Wikipedias, milestone, scientific name?, other names?,
//                          short description if another one has the name?], best known first (a missing middle field is 0)
//   life/i/<n>.json        records by qid number % SHARDS: [name, scientific name, rank, Wikipedia title (0 = same as name),
//                          picture (0 = none), description, milestone, [[qid number, name, rank, scientific name]] the groups from the milestone down]
//   life/r/<n>.json        relatives, by qid number % SHARDS, for every group and milestone: [name, qid number of the group it is in (0 = none),
//                          its 40 best-known members as [qid number, name, rank, picture?], or [qid number] for a milestone]
//   life/k/<group>.json    Browse: each group's (meta.groups: mammals, birds, ...) 100 best known, as in r/
// A taxon hangs off its nearest ancestor that is a milestone; the groups in between that have English articles become its steps.
// Usage: node tools/build-life.js <raw-dir>
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const { tsv } = require("./fetch-wikidata.js");
const { LIFE } = require("../life.js");

const RAW = process.argv[2];
if (!RAW) throw new Error("usage: node tools/build-life.js <raw-dir>");
const OUT = path.join(__dirname, "..", "life");
const SHARDS = 2000, MAX_SHARD = 2500, TOP = 300;
const read = name => { const rows = tsv(path.join(RAW, `life-${name}.tsv`)); console.log(`read ${name}: ${rows.length} rows`); return rows; };
const qn = q => +q.slice(1);
const push = (m, k, v) => (m.get(k) || m.set(k, []).get(k)).push(v);
const first = rows => { const m = new Map(); for (const [q, v] of rows) if (!m.has(qn(q))) m.set(qn(q), v); return m; };
const fold = s => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const nice = s => /^[a-z][^A-Z]/.test(s) ? s[0].toUpperCase() + s.slice(1) : s;

// ---------- the taxa with articles, and every parent link up to the top ----------
const items = new Map(); // qid number -> { s: Wikipedias, t: English Wikipedia title }
for (const [q, s, t] of read("set")) items.set(qn(q), { s: +s, t });
const ups = new Map();
for (const [c, p] of [...read("up"), ...read("anc")]) if (/^Q\d+$/.test(p)) push(ups, qn(c), qn(p));

// ---------- milestones: life.js's Wikidata ids, and the taxa whose article is a milestone's (Q146 is "Cat") ----------
const MILE = new Map(LIFE.map(n => [n.id, n])), ANCHORS = LIFE.map(n => n.id), anchorIdx = new Map(ANCHORS.map((id, i) => [id, i]));
const depth = new Map(); // milestone id -> how many milestones it came from: the deeper, the more particular
const depthOf = id => {
  if (!depth.has(id)) { const seen = new Set(); (function walk(m) { for (const p in m.needs) if (!seen.has(p)) { seen.add(p); walk(MILE.get(p)); } })(MILE.get(id)); depth.set(id, seen.size); }
  return depth.get(id);
};
const mileOf = new Map(LIFE.map(n => [qn(n.q), n.id])), byTitle = new Map(LIFE.map(n => [n.wiki, n.id]));
for (const [k, it] of items) if (byTitle.has(it.t) && !mileOf.has(k)) mileOf.set(k, byTitle.get(it.t));
// Wikidata has a second item for some milestones' groups (Bacillariophyta for Diatom): they count as the milestone too
const SAME = { 9642991: "diatoms", 14832431: "flowering", 128635785: "asgard", 128788757: "asgard", 151542: "animals", 15709806: "tiktaalik",
  28208678: "salamanders", 20717272: "dog", 27850: "even_toed", 13098211: "trex", 830: "cattle", 57818409: "cat" };
for (const k in SAME) { assert(MILE.has(SAME[k]), SAME[k]); mileOf.set(+k, SAME[k]); }

// ---------- each taxon's nearest milestone, through the parent that leads to the most particular one ----------
// (a bird genus filed under both birds and dinosaurs hangs off Birds)
const anchor = new Map(), parent = new Map(); // qid number -> milestone id or null; -> the parent followed
function anchorOf(k) {
  if (anchor.has(k)) return anchor.get(k);
  if (mileOf.has(k)) { anchor.set(k, mileOf.get(k)); return mileOf.get(k); }
  anchor.set(k, null); // a loop in the links ends here
  let best = null;
  for (const p of ups.get(k) || []) {
    const a = anchorOf(p);
    if (a && (!best || depthOf(a) > depthOf(best))) { best = a; parent.set(k, p); }
  }
  anchor.set(k, best);
  return best;
}
const kept = [], unreached = [];
for (const k of items.keys()) if (!mileOf.has(k)) (anchorOf(k) ? kept : unreached).push(k);
kept.sort((a, b) => items.get(b).s - items.get(a).s || a - b); // best known first
const chainOf = k => { // the taxa with articles between its milestone and it, from the milestone down
  const out = [];
  for (let p = parent.get(k); !mileOf.has(p); p = parent.get(p)) if (items.has(p)) out.push(p);
  return out.reverse();
};

// ---------- names: the English name unless it is only the scientific one, else the article's title ----------
const label = first(read("label")), mul = first(read("mul")), sci = first(read("sci")), desc = first(read("desc"));
const img = new Map([...first(read("img"))].map(([k, f]) => [k, f.replace(/%20/g, "_")]));
const rankLabel = new Map(read("ranks")), rankQ = first(read("rank")), ranks = [], rankIdx = new Map();
const rankOf = k => { const l = rankLabel.get(rankQ.get(k)); if (!l) return -1; if (!rankIdx.has(l)) { rankIdx.set(l, ranks.length); ranks.push(l); } return rankIdx.get(l); };
const titleName = k => items.get(k).t.replace(/ \([^)]*\)$/, "");
const baseName = k => { // not a label that is the scientific name with more on it ("Phalaena Linnaeus (1758)")
  const l = label.get(k) || mul.get(k), s = fold(sci.get(k) || "");
  return l && fold(l) !== s && !(s && fold(l).startsWith(s + " ")) ? nice(l) : titleName(k);
};
// two with one name (Morus, the mulberries and the gannets): the less known go by their article's title, "Morus (bird)"
const firstNamed = new Map(), baseN = new Map(), nameOf = new Map();
for (const k of kept) { const b = baseName(k).toLowerCase(); if (!firstNamed.has(b)) firstNamed.set(b, k); baseN.set(b, (baseN.get(b) || 0) + 1); }
for (const k of kept) {
  const t = items.get(k).t, base = baseName(k), byT = firstNamed.get(base.toLowerCase()) !== k && / \(.+\)$/.test(t) && t.toLowerCase() !== base.toLowerCase();
  nameOf.set(k, !byT ? base : t.toLowerCase().startsWith(base.toLowerCase() + " (") ? base + t.slice(base.length) : t);
}
const lookAlike = k => baseN.get(baseName(k).toLowerCase()) > 1;
const sciOf = k => { const s = sci.get(k); return s && fold(s) !== fold(nameOf.get(k)) ? s : 0; };

// ---------- records ----------
const mq = id => qn(MILE.get(id).q); // a milestone's own Wikidata number (not a SAME one)
const records = new Map(), perMile = new Map(), chainLen = new Map(), upOf = new Map(); // upOf: qid number -> the group it is in
for (const k of kept) {
  const a = anchor.get(k), chain = chainOf(k), name = nameOf.get(k), t = items.get(k).t;
  for (const c of chain) assert(nameOf.has(c), `Q${k}: step Q${c} has no record`);
  records.set(k, [name, sciOf(k), rankOf(k), t === name ? 0 : t, img.get(k) || 0, desc.get(k) || 0, anchorIdx.get(a),
    chain.map(c => sciOf(c) ? [c, nameOf.get(c), rankOf(c), sciOf(c)] : [c, nameOf.get(c), rankOf(c)])]);
  upOf.set(k, chain.length ? chain[chain.length - 1] : mq(a));
  perMile.set(a, (perMile.get(a) || 0) + 1);
  chainLen.set(chain.length, (chainLen.get(chain.length) || 0) + 1);
}

// ---------- relatives: every group's members, best known first ----------
// A milestone sits in the group Wikidata puts it in (Lion in Panthera, beside Leopard), else under its first need in life.js.
const fame = k => items.get(k)?.s || 0;
const groupOf = x => { // the nearest taxon above with a record, or a milestone, walking up taxa without articles
  while (x && !records.has(x) && !mileOf.has(x)) x = parent.get(x);
  return !x ? 0 : records.has(x) ? x : mq(mileOf.get(x));
};
let mileUpWiki = 0;
for (const n of LIFE) {
  const self = mq(n.id), loops = g => { for (let x = g, i = 0; x && i < 200; x = upOf.get(x), i++) if (x === self) return true; return false; };
  let best = 0, bestD = -1;
  for (const p of ups.get(self) || []) {
    const a = mileOf.has(p) ? mileOf.get(p) : anchorOf(p), g = a && groupOf(p);
    if (g && g !== self && !loops(g) && depthOf(a) > bestD) { best = g; bestD = depthOf(a); }
  }
  const need = Object.keys(n.needs)[0], fallback = need && !loops(mq(need)) ? mq(need) : 0;
  if (best) mileUpWiki++;
  upOf.set(self, best || fallback);
}
const kidsOf = new Map();
for (const [k, u] of upOf) if (u) push(kidsOf, u, k);
const REL = 40, relName = k => records.has(k) ? nameOf.get(k) : MILE.get(mileOf.get(k)).name;
const card = k => records.has(k) ? (img.has(k) ? [k, nameOf.get(k), rankOf(k), img.get(k)] : [k, nameOf.get(k), rankOf(k)]) : [k]; // a milestone is [q]
const rel = new Map(); // group -> [name, the group it is in (0 = none), its best-known members]
for (const n of LIFE) rel.set(mq(n.id), 0);
for (const k of kidsOf.keys()) rel.set(k, 0);
const best = (list, most) => { // best known first, one of each name (two subspecies called "Persian leopard")
  const seen = new Set();
  return list.sort((a, b) => fame(b) - fame(a) || a - b).filter(k => { const n = relName(k).toLowerCase(); return !seen.has(n) && seen.add(n); }).slice(0, most).map(card);
};
for (const k of rel.keys()) rel.set(k, [relName(k), upOf.get(k) || 0, best(kidsOf.get(k) || [], REL)]);

// ---------- Browse: the best known of each group, which a taxon takes from its milestone's ancestors ----------
const GROUPS = [["mammals", "Mammals", "mammals"], ["birds", "Birds", "birds"], ["reptiles", "Reptiles", "reptiles"], ["amphibians", "Amphibians", "amphibians"],
  ["fish", "Fish", "bony_fish"], ["insects", "Insects", "insects"], ["animals", "Other animals", "animals"], ["plants", "Plants and algae", "land_plants"],
  ["fungi", "Fungi", "fungi"], ["microbes", "Microbes", "bacteria"]];
const browseOf = new Map(LIFE.map(n => {
  const up = new Set([n.id]);
  (function walk(m) { for (const p in m.needs) if (!up.has(p)) { up.add(p); walk(MILE.get(p)); } })(n);
  return [n.id, ["birds", "mammals", "reptiles", "amphibians", "insects"].find(g => up.has(g))
    || (up.has("vertebrates") && !up.has("tetrapods") ? "fish" : up.has("animals") ? "animals" : ["plants", "fungi"].includes(n.lane) ? n.lane : "microbes")];
}));
const inGroup = new Map(GROUPS.map(([g]) => [g, []]));
for (const n of LIFE) inGroup.get(browseOf.get(n.id)).push(mq(n.id));
for (const k of kept) inGroup.get(browseOf.get(anchor.get(k))).push(k);

// ---------- search shards, as tools/build-catalog.js makes them ----------
const words = s => { // search words: folded, apostrophes dropped, hyphenated words also joined
  const f = fold(s).replace(/['’‘`]/g, ""), w = f.split(/[^a-z0-9]+/);
  for (const c of f.split(/\s+/)) if (/[^a-z0-9]/.test(c)) w.push(c.replace(/[^a-z0-9]/g, ""));
  return w.filter(x => x.length >= 2);
};
const alias = new Map();
for (const [q, a] of read("alias")) push(alias, qn(q), a);
const othersOf = k => { // the article's title and up to three short other names, each adding new words ("orca": killer whale)
  const have = new Set([...words(nameOf.get(k)), ...words(sciOf(k) || "")]), out = [];
  for (const a of [titleName(k), ...[...new Set(alias.get(k) || [])].sort((x, y) => x.length - y.length)]) {
    const w = words(a).filter(x => !have.has(x));
    if (!w.length || out.length >= 3) continue;
    out.push(a);
    for (const x of w) have.add(x);
  }
  return out;
};
const short = d => d.length <= 48 ? d : d.slice(0, 47).replace(/[\s,;:(]+\S*$/, "") + "…";
const ranked = kept.map(k => {
  const rec = records.get(k), others = othersOf(k);
  const e = [k, rec[0], rec[2], items.get(k).s, rec[6], rec[1], others.length ? others.join("|") : 0, lookAlike(k) && rec[5] ? short(rec[5]) : 0];
  while (e.length > 5 && !e[e.length - 1]) e.pop();
  return { e, toks: [...new Set([rec[0], rec[1] || "", ...others].flatMap(words))] };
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

// ---------- write ----------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "s"), { recursive: true });
for (const d of ["i", "r", "k"]) fs.mkdirSync(path.join(OUT, d), { recursive: true });
let bytes = 0;
const write = (file, data) => { const s = JSON.stringify(data); bytes += Buffer.byteLength(s); fs.writeFileSync(path.join(OUT, file), s); };
for (const [key, list] of shards) write(`s/${key}_.json`, list);
const byShard = new Map();
for (const [k, rec] of records) (byShard.get(k % SHARDS) || byShard.set(k % SHARDS, {}).get(k % SHARDS))[k] = rec;
for (const [n, obj] of byShard) write(`i/${n}.json`, obj);
const relShard = new Map();
for (const [k, r] of rel) (relShard.get(k % SHARDS) || relShard.set(k % SHARDS, {}).get(k % SHARDS))[k] = r;
for (const [n, obj] of relShard) write(`r/${n}.json`, obj);
for (const [g, list] of inGroup) write(`k/${g}.json`, best(list, 100));
write("meta.json", { count: records.size, shards: SHARDS, split: [...split].sort(), ranks, anchors: ANCHORS,
  groups: GROUPS.map(([g, name, icon]) => [g, name, inGroup.get(g).length, MILE.get(icon).icon]) });

// ---------- report ----------
const TOPS = new Set(["origin", "luca", "bacteria", "archaea", "eukaryotes", "opisthokonts", "archaeplastida", "green_plants", "fungi", "animals"]);
const below = kept.filter(k => !TOPS.has(anchor.get(k))).length, pct = (n, of) => `${(100 * n / of).toFixed(1)}%`;
console.log(`\n${records.size} living things (of ${items.size} taxa with articles; ${items.size - records.size - unreached.length} are milestones)`);
console.log(`below the kingdoms: ${pct(below, kept.length)}; reach no milestone: ${unreached.length}`);
console.log(`best known that reach none: ${unreached.sort((a, b) => items.get(b).s - items.get(a).s).slice(0, 40).map(k => items.get(k).t).join(" | ")}`);
console.log(`per milestone: ${[...perMile].sort((a, b) => b[1] - a[1]).map(([id, n]) => `${id} ${n}`).join(", ")}`);
console.log(`milestones with none: ${ANCHORS.filter(id => !perMile.has(id)).join(" ")}`);
console.log(`steps between milestone and taxon: ${[...chainLen].sort((a, b) => a[0] - b[0]).map(([l, n]) => `${l}:${n}`).join(" ")}`);
console.log(`with a picture ${pct(kept.filter(k => img.has(k)).length, kept.length)}, a rank ${pct(kept.filter(k => rankOf(k) >= 0).length, kept.length)}, ranks: ${ranks.join(", ")}`);
console.log(`relatives: ${rel.size} groups, ${relShard.size} shards; ${mileUpWiki} of ${LIFE.length} milestones placed by Wikidata, the rest by life.js`);
console.log(`browse groups: ${GROUPS.map(([g]) => `${g} ${inGroup.get(g).length}`).join(", ")}`);
console.log(`${byShard.size} record shards, ${shards.size} search shards (${split.size} split), biggest ${Math.max(...[...shards.values()].map(s => s.length))} entries, ${(bytes / 1e6).toFixed(0)} MB`);
// a milestone's other name that is the name of a living thing here belongs to that one (Big cats is not "jaguar"): take it out of life.js
const named = new Set(kept.flatMap(k => [nameOf.get(k), sci.get(k) || "", titleName(k)].map(fold)));
const clash = LIFE.map(n => [n.id, (n.aka || "").split(",").map(a => a.trim()).filter(a => a && named.has(fold(a)))]).filter(([, l]) => l.length);
console.log(`other names in life.js that are a living thing of their own (${clash.reduce((s, [, l]) => s + l.length, 0)}): ${clash.map(([id, l]) => `${id}: ${l.join(", ")}`).join("; ") || "none"}`);

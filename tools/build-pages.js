// Writes plain HTML pages that search engines can read (the app itself lives behind #/ links, which they don't index):
//   p/<chart id>.html   one per hand-made chart: its story and every step behind it
//   p/Q<n>.html         the best-known catalog things (most Wikipedias), with the steps behind them
//   p/life-<id>.html    one per living-thing milestone (life.js): its story, its ancestors and its relatives
//   p/life-Q<n>.html    the best-known species and groups from life/ (build-life.js), the same way
//   p/people-Q<n>.html  the best-known people from people/ (build-people.js): their family, teachers, influences and work
//   p/index.html        a list of all of them
//   sitemap.xml
// Run after build-catalog.js, build-life.js and build-people.js: node tools/build-pages.js
"use strict";
const fs = require("fs"), path = require("path");
const { INVENTIONS, LANES } = require("../data.js");
const { LIFE, LIFE_LANES } = require("../life.js");
const { PEOPLE_LANES } = require("../people.js");

const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "p"), CAT = path.join(ROOT, "catalog");
const SITE = "https://akashi7766.github.io/shoulders-of-giants/", CATALOG_PAGES = 2000, LIFE_PAGES = 1000, PEOPLE_PAGES = 1000;
const AD = `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1441304920349217" crossorigin="anonymous"></script>`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fmtYear = y => y < 0 ? `${-y < 1e4 ? -y : (-y).toLocaleString("en")} BCE` : y < 1000 ? `${y} CE` : String(y);
const firstSentence = t => (t.match(/^.+?[.!?](?=\s+[A-Z“(]|$)/) || [t])[0];
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : "";
const clip = (t, n) => t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…";

const byId = new Map(INVENTIONS.map(n => [n.id, n])), lane = new Map(LANES.map(l => [l.id, l.name]));
const users = new Map(INVENTIONS.map(n => [n.id, []]));
for (const n of INVENTIONS) for (const p in n.needs) users.get(p).push(n);
const rootsOf = (ids, seen = new Set()) => { for (const id of ids) for (const p in byId.get(id).needs) if (!seen.has(p)) { seen.add(p); rootsOf([p], seen); } return seen; };
const pathOf = ids => [...rootsOf(ids)].map(id => byId.get(id)).sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));

// the picture shown when a page is shared: its Wikimedia Commons photo, else the site card
const shareImg = file => file ? `https://commons.wikimedia.org/wiki/Special:FilePath/${file}?width=1200` : SITE + "og.png";
const PICS = JSON.parse(fs.readFileSync(path.join(ROOT, "faces.js"), "utf8").match(/^const PICS = (.*);$/m)[1]); // chart id -> picture
function page({ file, title, desc, h1, meta, body, ads, img, theme }) {
  fs.writeFileSync(path.join(OUT, file), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}p/${file}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Shoulders of Giants">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}p/${file}">
<meta property="og:image" content="${esc(shareImg(img))}">
<meta name="twitter:card" content="summary_large_image">
${ads ? AD + "\n" : ""}<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..600&family=Instrument+Sans:wght@400..700&family=IBM+Plex+Mono&display=swap">
<link rel="stylesheet" href="../page.css">
</head>
<body${theme ? ` class="${theme}"` : ""}>
<main>
<div class="top"><a class="brand" href="../"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="24" cy="16" r="5" style="fill: var(--gold)"/><path d="M2 6C12 6 12 16 19 16M2 26C12 26 12 16 19 16M2 16H19" stroke="#eef1f7" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>Shoulders of Giants</a><a href="./">All charts</a></div>
<h1>${esc(h1)}</h1>
${meta ? `<p class="meta">${esc(meta)}</p>\n` : ""}${body}
<footer><a href="../">Search anything people have made</a> · <a href="./">All charts</a> · <a href="../about.html">About and sources</a> · <a href="../privacy.html">Privacy</a></footer>
</main>
</body>
</html>
`);
}
const stepList = (list, href = n => n.id + ".html") => `<ol class="steps">\n${list.map(n => `<li><span class="yr">${esc(n.when || fmtYear(n.year))}</span><b><a href="${href(n)}">${esc(n.name)}</a></b>${n.text ? ` · ${esc(firstSentence(n.text))}` : ""}</li>`).join("\n")}\n</ol>`;
const open = id => `<a class="btn" href="../#/${id}">Open the interactive chart →</a>`;

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
const urls = ["", "about.html", "privacy.html", "p/"];
// the About page counts the hand-made charts
const about = fs.readFileSync(path.join(ROOT, "about.html"), "utf8");
fs.writeFileSync(path.join(ROOT, "about.html"), about.replace(/\d+(?= inventions and discoveries have charts)/, INVENTIONS.length));

// ---------- the hand-made charts ----------
for (const n of INVENTIONS) {
  const steps = pathOf([n.id]), led = users.get(n.id);
  const needs = Object.entries(n.needs).map(([p, why]) => `<li><a href="${p}.html">${esc(byId.get(p).name)}</a>: ${esc(why)}</li>`).join("\n");
  page({
    file: `${n.id}.html`, ads: true, img: PICS[n.id],
    title: `What did it take to make ${n.name}? · Shoulders of Giants`,
    desc: clip(`${n.name} (${n.when}): ${firstSentence(n.text)} See the ${steps.length} discoveries and inventions it took.`, 300),
    h1: n.name, meta: [n.when, n.who, lane.get(n.lane)].filter(Boolean).join(" · "),
    body: `<p class="lead">${esc(n.text)}</p>
${open(n.id)}
${needs ? `<h2>Built directly on</h2>\n<ul>\n${needs}\n</ul>\n` : ""}${steps.length ? `<h2>Every step it took, oldest first (${steps.length})</h2>\n${stepList(steps)}\n` : ""}${led.length ? `<h2>What it made possible</h2>\n<ul class="cols">\n${led.map(u => `<li><a href="${u.id}.html">${esc(u.name)}</a> (${esc(u.when)})</li>`).join("\n")}\n</ul>\n` : ""}`,
  });
  urls.push(`p/${n.id}.html`);
}

// ---------- the best-known catalog things ----------
const meta = JSON.parse(fs.readFileSync(path.join(CAT, "meta.json"), "utf8")), known = new Map(); // qid number -> Wikipedias
for (const f of fs.readdirSync(path.join(CAT, "s"))) for (const e of JSON.parse(fs.readFileSync(path.join(CAT, "s", f), "utf8"))) if (e[4] != null && e[2] !== meta.person) known.set(e[0], e[4]); // people get theirs from people/, below
const top = [...known].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([k]) => k), shards = new Map(), made = [];
const recOf = k => { const f = k % meta.shards; if (!shards.has(f)) shards.set(f, JSON.parse(fs.readFileSync(path.join(CAT, "i", f + ".json"), "utf8"))); return shards.get(f)[k]; };
const ROLE = { i: "Invented", f: "Discovered", c: "Created", a: "Designed", d: "Designed", m: "Made", v: "Developed", w: "Written", r: "Directed", o: "Composed", s: "Performed" };
for (const k of top) {
  if (made.length >= CATALOG_PAGES) break;
  const [name, desc, year, , img, kind, , built = [], ppl = [], makers = [], at = []] = recOf(k);
  if (!desc || !built.length || !(kind >= 0)) continue; // a thing of no known kind is often not a made thing at all
  const steps = pathOf(built.map(b => b[0]));
  if (steps.length < 3) continue; // too thin a page to send to Google
  const by = new Map();
  for (const [who, role] of [...ppl.map(p => [p[0], p[4]]), ...makers]) (by.get(ROLE[role] || "Made") || by.set(ROLE[role] || "Made", []).get(ROLE[role] || "Made")).push(who);
  const who = [...by].map(([verb, names]) => `${verb} by ${names.join(" and ")}`).join(" · ");
  const text = desc[0].toUpperCase() + desc.slice(1) + (/[.!?]$/.test(desc) ? "" : ".");
  page({
    file: `Q${k}.html`, ads: false, img,
    title: `What did it take to make ${name}? · Shoulders of Giants`,
    desc: clip(`${name}: ${text} The inventions and discoveries it was built on, step by step.`, 300),
    h1: name, meta: [meta.kinds[kind]?.[0], year == null ? "" : fmtYear(year), at.join(", ")].filter(Boolean).join(" · "),
    body: `<p class="lead">${esc(text)}${who ? ` ${esc(who)}.` : ""}</p>
${open("Q" + k)}
<h2>Built on</h2>
<ul>
${built.map(([id, why]) => `<li><a href="${id}.html">${esc(byId.get(id).name)}</a>: ${esc(why)}</li>`).join("\n")}
</ul>
<h2>The path behind it, oldest first (${steps.length + built.length} steps)</h2>
${stepList([...steps, ...built.map(b => byId.get(b[0])).filter(n => !steps.includes(n))].sort((a, b) => a.year - b.year))}
<p class="meta">This chart was put together automatically from <a href="https://www.wikidata.org/wiki/Q${k}">Wikidata</a>, so it can be rough (<a href="../about.html#automatic">how charts are made</a>).</p>`,
  });
  made.push([k, name]);
  urls.push(`p/Q${k}.html`);
}

// ---------- living things: the milestones, and the best-known species and groups ----------
const LIV = path.join(ROOT, "life"), lm = JSON.parse(fs.readFileSync(path.join(LIV, "meta.json"), "utf8"));
const lifeById = new Map(LIFE.map(n => [n.id, n])), lifeByQ = new Map(LIFE.map(n => [+n.q.slice(1), n])), lifeLane = new Map(LIFE_LANES.map(l => [l.id, l.name]));
const lifeUsers = new Map(LIFE.map(n => [n.id, []]));
for (const n of LIFE) for (const p in n.needs) lifeUsers.get(p).push(n);
const lifeRoots = (id, seen = new Set()) => { for (const p in lifeById.get(id).needs) if (!seen.has(p)) { seen.add(p); lifeRoots(p, seen); } return seen; };
const lifePath = id => [...lifeRoots(id)].map(p => lifeById.get(p)).sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));
const cached = (dir, n) => { const c = new Map(); return k => { const f = k % n; if (!c.has(f)) c.set(f, JSON.parse(fs.readFileSync(path.join(dir, f + ".json"), "utf8"))); return c.get(f)[k]; }; };
const lrec = cached(path.join(LIV, "i"), lm.shards), lrel = cached(path.join(LIV, "r"), lm.shards), lfame = new Map();
for (const f of fs.readdirSync(path.join(LIV, "s"))) for (const e of JSON.parse(fs.readFileSync(path.join(LIV, "s", f), "utf8"))) lfame.set(e[0], e[3]);
const lifeTop = [...lfame].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([k]) => k).filter(k => lrec(k)[5]).slice(0, LIFE_PAGES), paged = new Set(lifeTop);
const lifeHref = q => lifeByQ.has(q) ? `life-${lifeByQ.get(q).id}.html` : paged.has(q) ? `life-Q${q}.html` : `../#/life/Q${q}`;
const lifeStep = n => n.href || `life-${n.id}.html`;
const relList = list => `<ul class="cols">\n${list.map(([q, name, rank]) => { const m = lifeByQ.get(q), more = m ? m.when : lm.ranks[rank];
  return `<li><a href="${lifeHref(q)}">${esc(m ? m.name : name)}</a>${more ? ` (${esc(more)})` : ""}</li>`; }).join("\n")}\n</ul>`;
function relatives(self, name, up) { // as the app's Relatives tab: its own members, then its group's others
  const own = lrel(self), g = up && lrel(up), sib = g ? g[2].filter(e => e[0] !== self).slice(0, 20) : [];
  return (own?.[2].length ? `<h2>In ${esc(name)}</h2>\n${relList(own[2].slice(0, 12))}\n` : "")
    + (sib.length ? `<h2>Also in <a href="${lifeHref(up)}">${esc(g[0])}</a></h2>\n${relList(sib)}\n` : "");
}
for (const n of LIFE) {
  const steps = lifePath(n.id), led = lifeUsers.get(n.id), self = +n.q.slice(1);
  const needs = Object.entries(n.needs).map(([p, why]) => `<li><a href="life-${p}.html">${esc(lifeById.get(p).name)}</a>: ${esc(why)}</li>`).join("\n");
  page({
    file: `life-${n.id}.html`, ads: true, img: n.img, theme: "life",
    title: `${n.name}: ancestors and evolution · Shoulders of Giants`,
    desc: clip(`${n.name} (${n.when}): ${firstSentence(n.text)} See the ${steps.length} steps of evolution that led to it, from the first cells.`, 300),
    h1: n.name, meta: [n.when, n.sci, lifeLane.get(n.lane)].filter(Boolean).join(" · "),
    body: `<p class="lead">${esc(n.text)}</p>
${open("life/" + n.id)}
${needs ? `<h2>Came directly from</h2>\n<ul>\n${needs}\n</ul>\n` : ""}${steps.length ? `<h2>Every step before it, oldest first (${steps.length})</h2>\n${stepList(steps, lifeStep)}\n` : ""}${led.length ? `<h2>What came from it</h2>\n<ul class="cols">\n${led.map(u => `<li><a href="life-${u.id}.html">${esc(u.name)}</a> (${esc(u.when)})</li>`).join("\n")}\n</ul>\n` : ""}${relatives(self, n.name, lrel(self)?.[1])}`,
  });
  urls.push(`p/life-${n.id}.html`);
}
for (const q of lifeTop) {
  const [name, sci, rank, title, img, desc, ai, chain = []] = lrec(q), a = lifeById.get(lm.anchors[ai]), text = cap(desc) + (/[.!?]$/.test(desc) ? "" : ".");
  const steps = [...lifePath(a.id), a, ...chain.map(([cq, cn, cr]) => ({ name: cn, when: cap(lm.ranks[cr] || "group"), text: "", href: lifeHref(cq) }))];
  const up = chain.length ? chain[chain.length - 1][0] : +a.q.slice(1), wiki = (title || name).replace(/ /g, "_");
  page({
    file: `life-Q${q}.html`, ads: false, img, theme: "life",
    title: `${name}: ancestors and evolution · Shoulders of Giants`,
    desc: clip(`${name}${sci ? ` (${sci})` : ""}: ${text} Its ancestors, step by step from the first cells.`, 300),
    h1: name, meta: [sci, cap(lm.ranks[rank] || "")].filter(Boolean).join(" · "),
    body: `<p class="lead">${esc(text)}</p>
${open("life/Q" + q)}
<h2>Every step before it, oldest first (${steps.length})</h2>
${stepList(steps, lifeStep)}
${relatives(q, name, lrel(q)?.[1] || up)}<p class="meta">This chart was put together automatically from <a href="https://www.wikidata.org/wiki/Q${q}">Wikidata</a> and <a href="https://en.wikipedia.org/wiki/${esc(encodeURIComponent(wiki))}">Wikipedia</a>, so it can be rough (<a href="../about.html#automatic">how charts are made</a>).</p>`,
  });
  urls.push(`p/life-Q${q}.html`);
}

// ---------- people: the best known, with who shaped them, whom they shaped, and their work ----------
const PPL = path.join(ROOT, "people"), pm = JSON.parse(fs.readFileSync(path.join(PPL, "meta.json"), "utf8"));
const prec = cached(path.join(PPL, "i"), pm.shards), cpRec = cached(path.join(CAT, "p"), meta.pshards), pfame = new Map();
for (const f of fs.readdirSync(path.join(PPL, "s"))) for (const e of JSON.parse(fs.readFileSync(path.join(PPL, "s", f), "utf8"))) pfame.set(e[0], e[4]);
const linked = r => Object.values(r[9]).reduce((s, l) => s + l.length, 0) + (r[10] || []).length;
const peopleTop = [];
for (const [k] of [...pfame].sort((a, b) => b[1] - a[1] || a[0] - b[0])) {
  if (peopleTop.length >= PEOPLE_PAGES) break;
  const r = prec(k);
  if (r?.[4] && linked(r) >= 3) peopleTop.push(k); // a description and 3+ people: enough for a page
}
const pPaged = new Set(peopleTop), catPaged = new Set(made.map(([k]) => k));
const pHref = q => pPaged.has(q) ? `people-Q${q}.html` : `../#/people/Q${q}`;
const thingHref = t => typeof t === "string" ? `${t}.html` : catPaged.has(t) ? `Q${t}.html` : `../#/Q${t}`;
const lifeOf = (b, d) => b == null ? (d == null ? "" : `died ${fmtYear(d)}`) : d == null ? `born ${fmtYear(b)}` : `${fmtYear(b)}–${fmtYear(d)}`;
const undated = d => d.replace(/\s*\([^()]*\d[^()]*\)/g, ""); // "physicist (1879–1955)": the dates are shown already
const KIN = { p: ["father", "mother", "parent"], w: ["spouse or partner"], b: ["brother", "sister", "sibling"], c: ["son", "daughter", "child"],
  a: ["doctoral advisor"], t: ["teacher"], i: ["influence"], u: ["doctoral student"], s: ["student"], n: ["influenced"] };
const kinWord = (k, p) => KIN[k][p[7] === "m" ? 0 : p[7] === "f" ? 1 : 2] || KIN[k][KIN[k].length - 1];
const part = (h, html) => html ? `<h2>${h}</h2>\n${html}\n` : "";
function kinList(r, kinds, byAge) { // as the app's panels: a father first, then the eldest; teachers and influences best known first
  const born = x => x[2][1] ?? Infinity;
  const rows = kinds.flatMap(k => {
    const list = (r[9][k] || []).map(q => [k, q, prec(q)]).filter(x => x[2]);
    return byAge ? list.sort((a, b) => (k === "p" && (b[2][7] === "m") - (a[2][7] === "m")) || born(a) - born(b) || 0) : list;
  });
  return rows.length ? `<ul class="cols">\n${rows.map(([k, q, p]) => `<li><a href="${pHref(q)}">${esc(p[0])}</a> (${esc([kinWord(k, p), lifeOf(p[1], p[2])].filter(Boolean).join(", "))})</li>`).join("\n")}\n</ul>` : "";
}
function workOf(cp) { // catalog/p: [name, portrait, born, died, hand-made chart ids, [[qid number, name, year, kind, role, icon]], how many more]
  const [, , , , charts = [], things = [], more = 0] = cp || [];
  const rows = [...charts.map(c => byId.get(c)).filter(Boolean).map(n => ({ href: `${n.id}.html`, name: n.name, y: n.year, what: `${n.when}, hand-made chart` })),
    ...things.map(([t, name, y, , role]) => ({ href: thingHref(t), name, y: y ?? Infinity, what: [(ROLE[role] || "Made").toLowerCase(), y == null ? "" : fmtYear(y)].filter(Boolean).join(" ") }))]
    .sort((a, b) => a.y - b.y);
  return rows.length ? `<ul class="cols">\n${rows.map(x => `<li><a href="${x.href}">${esc(x.name)}</a> (${esc(x.what)})</li>`).join("\n")}\n</ul>${more ? `\n<p class="meta">And ${more.toLocaleString("en")} more, less well known.</p>` : ""}` : "";
}
function workedWith(r, cp) { // the person's record [10]: [[qid number, the thing they share]]
  const named = new Map([...(cp?.[4] || []).map(c => [c, byId.get(c)?.name]), ...(cp?.[5] || []).map(t => [t[0], t[1]])]);
  const rows = (r[10] || []).map(([o, t]) => [o, t, prec(o), named.get(t) || (typeof t === "string" ? byId.get(t)?.name : recOf(t)?.[0])]).filter(x => x[2]);
  return rows.length ? `<ul class="cols">\n${rows.map(([o, t, p, thing]) => `<li><a href="${pHref(o)}">${esc(p[0])}</a>${p[1] != null || p[2] != null ? ` (${esc(lifeOf(p[1], p[2]))})` : ""}${thing ? `, on <a href="${thingHref(t)}">${esc(thing)}</a>` : ""}</li>`).join("\n")}\n</ul>` : "";
}
for (const q of peopleTop) {
  const r = prec(q), [name, born, died, img, desc, field] = r, dates = lifeOf(born, died), d = undated(desc) || desc, cp = cpRec(q);
  const text = cap(d) + (/[.!?]$/.test(d) ? "" : ".");
  page({
    file: `people-Q${q}.html`, ads: false, img: img || null, theme: "people",
    title: `${name}: family, teachers and influences · Shoulders of Giants`,
    desc: clip(`${name}${dates ? ` (${dates})` : ""}: ${text} The family, teachers and influences who shaped them, and the people they shaped.`, 300),
    h1: name, meta: [dates, PEOPLE_LANES[field]?.name].filter(Boolean).join(" · "),
    body: `<p class="lead">${esc(text)}</p>
${open("people/Q" + q)}
${part("Family", kinList(r, ["p", "w", "b", "c"], true))}${part("Who taught and influenced them", kinList(r, ["a", "t", "i"]))}${part("Whom they taught and influenced", kinList(r, ["u", "s", "n"]))}${part("What they made or found", workOf(cp))}${part("Worked with", workedWith(r, cp))}<p class="meta">This chart was put together automatically from <a href="https://www.wikidata.org/wiki/Q${q}">Wikidata</a> and <a href="https://www.wikidata.org/wiki/Special:GoToLinkedPage/enwiki/Q${q}">Wikipedia</a>, so it can be rough (<a href="../about.html#people">how charts are made</a>).</p>`,
  });
  urls.push(`p/people-Q${q}.html`);
}

// ---------- index and sitemap ----------
const curated = [...INVENTIONS].sort((a, b) => a.name.localeCompare(b.name));
page({
  file: "index.html", ads: false,
  title: "Every chart · Shoulders of Giants",
  desc: `All ${INVENTIONS.length} hand-made charts of inventions and discoveries, ${made.length.toLocaleString("en")} well-known things built on them, ${(LIFE.length + lifeTop.length).toLocaleString("en")} living things and where they came from, and ${peopleTop.length.toLocaleString("en")} well-known people and who shaped them.`,
  h1: "Every chart", meta: "",
  body: `<p class="lead">Each page shows what it took to make one thing. The app can chart ${meta.count.toLocaleString("en")} more: <a href="../">search for anything</a>.</p>
<h2>Inventions and discoveries (${curated.length})</h2>
<ul class="cols">
${curated.map(n => `<li><a href="${n.id}.html">${esc(n.name)}</a> (${esc(n.when)})</li>`).join("\n")}
</ul>
<h2>Well-known things (${made.length.toLocaleString("en")})</h2>
<ul class="cols">
${made.sort((a, b) => a[1].localeCompare(b[1])).map(([k, name]) => `<li><a href="Q${k}.html">${esc(name)}</a></li>`).join("\n")}
</ul>
<h2>Living things, hand-made (${LIFE.length})</h2>
<ul class="cols">
${[...LIFE].sort((a, b) => a.name.localeCompare(b.name)).map(n => `<li><a href="life-${n.id}.html">${esc(n.name)}</a> (${esc(n.when)})</li>`).join("\n")}
</ul>
<h2>Well-known species and groups (${lifeTop.length.toLocaleString("en")})</h2>
<ul class="cols">
${lifeTop.map(q => [q, lrec(q)[0]]).sort((a, b) => a[1].localeCompare(b[1])).map(([q, name]) => `<li><a href="life-Q${q}.html">${esc(name)}</a></li>`).join("\n")}
</ul>
<h2>Well-known people (${peopleTop.length.toLocaleString("en")})</h2>
<ul class="cols">
${peopleTop.map(q => [q, prec(q)[0]]).sort((a, b) => a[1].localeCompare(b[1])).map(([q, name]) => `<li><a href="people-Q${q}.html">${esc(name)}</a></li>`).join("\n")}
</ul>`,
});
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `<url><loc>${SITE}${u}</loc></url>`).join("\n")}
</urlset>
`);
console.log(`${INVENTIONS.length} chart pages, ${made.length} catalog pages, ${LIFE.length} + ${lifeTop.length} living-thing pages, ${peopleTop.length} people pages, ${urls.length} URLs in sitemap.xml`);

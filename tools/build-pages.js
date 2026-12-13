// Writes plain HTML pages that search engines can read (the app itself lives behind #/ links, which they don't index):
//   p/<chart id>.html   one per hand-made chart: its story and every step behind it
//   p/Q<n>.html         the best-known catalog things (most Wikipedias), with the steps behind them
//   p/index.html        a list of all of them
//   sitemap.xml
// Run after build-catalog.js: node tools/build-pages.js
"use strict";
const fs = require("fs"), path = require("path");
const { INVENTIONS, LANES } = require("../data.js");

const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "p"), CAT = path.join(ROOT, "catalog");
const SITE = "https://akashi7766.github.io/shoulders-of-giants/", CATALOG_PAGES = 2000;
const AD = `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1441304920349217" crossorigin="anonymous"></script>`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fmtYear = y => y < 0 ? `${-y < 1e4 ? -y : (-y).toLocaleString("en")} BCE` : y < 1000 ? `${y} CE` : String(y);
const firstSentence = t => (t.match(/^.+?[.!?](?=\s+[A-Z“(]|$)/) || [t])[0];
const clip = (t, n) => t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…";

const byId = new Map(INVENTIONS.map(n => [n.id, n])), lane = new Map(LANES.map(l => [l.id, l.name]));
const users = new Map(INVENTIONS.map(n => [n.id, []]));
for (const n of INVENTIONS) for (const p in n.needs) users.get(p).push(n);
const rootsOf = (ids, seen = new Set()) => { for (const id of ids) for (const p in byId.get(id).needs) if (!seen.has(p)) { seen.add(p); rootsOf([p], seen); } return seen; };
const pathOf = ids => [...rootsOf(ids)].map(id => byId.get(id)).sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));

// the picture shown when a page is shared: its Wikimedia Commons photo, else the site card
const shareImg = file => file ? `https://commons.wikimedia.org/wiki/Special:FilePath/${file}?width=1200` : SITE + "og.png";
const PICS = JSON.parse(fs.readFileSync(path.join(ROOT, "faces.js"), "utf8").match(/^const PICS = (.*);$/m)[1]); // chart id -> picture
function page({ file, title, desc, h1, meta, body, ads, img }) {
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
<body>
<main>
<div class="top"><a class="brand" href="../"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="24" cy="16" r="5" fill="#ffcf7a"/><path d="M2 6C12 6 12 16 19 16M2 26C12 26 12 16 19 16M2 16H19" stroke="#eef1f7" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>Shoulders of Giants</a><a href="./">All charts</a></div>
<h1>${esc(h1)}</h1>
${meta ? `<p class="meta">${esc(meta)}</p>\n` : ""}${body}
<footer><a href="../">Search anything people have made</a> · <a href="./">All charts</a> · <a href="../about.html">About and sources</a> · <a href="../privacy.html">Privacy</a></footer>
</main>
</body>
</html>
`);
}
const stepList = list => `<ol class="steps">\n${list.map(n => `<li><span class="yr">${esc(n.when || fmtYear(n.year))}</span><b><a href="${n.id}.html">${esc(n.name)}</a></b>${n.text ? ` · ${esc(firstSentence(n.text))}` : ""}</li>`).join("\n")}\n</ol>`;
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
for (const f of fs.readdirSync(path.join(CAT, "s"))) for (const e of JSON.parse(fs.readFileSync(path.join(CAT, "s", f), "utf8"))) if (e[4] != null && e[2] !== meta.person) known.set(e[0], e[4]); // people get no page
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

// ---------- index and sitemap ----------
const curated = [...INVENTIONS].sort((a, b) => a.name.localeCompare(b.name));
page({
  file: "index.html", ads: false,
  title: "Every chart · Shoulders of Giants",
  desc: `All ${INVENTIONS.length} hand-made charts of inventions and discoveries, and ${made.length.toLocaleString("en")} well-known things built on them.`,
  h1: "Every chart", meta: "",
  body: `<p class="lead">Each page shows what it took to make one thing. The app can chart ${meta.count.toLocaleString("en")} more: <a href="../">search for anything</a>.</p>
<h2>Inventions and discoveries (${curated.length})</h2>
<ul class="cols">
${curated.map(n => `<li><a href="${n.id}.html">${esc(n.name)}</a> (${esc(n.when)})</li>`).join("\n")}
</ul>
<h2>Well-known things (${made.length.toLocaleString("en")})</h2>
<ul class="cols">
${made.sort((a, b) => a[1].localeCompare(b[1])).map(([k, name]) => `<li><a href="Q${k}.html">${esc(name)}</a></li>`).join("\n")}
</ul>`,
});
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `<url><loc>${SITE}${u}</loc></url>`).join("\n")}
</urlset>
`);
console.log(`${INVENTIONS.length} chart pages, ${made.length} catalog pages, ${urls.length} URLs in sitemap.xml`);

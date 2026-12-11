# Shoulders of Giants

Search anything people have made and see every discovery it took to get there, from the first sticks used as tools 3.3 million years ago. 332 inventions have hand-made charts, and a catalog of 500,000 more made things from Wikipedia hangs each one off those charts.

- **Open it:** the live site is https://akashi7766.github.io/shoulders-of-giants/. Locally, serve the folder (`python -m http.server`) and open it in a browser. Double-clicking `index.html` still works for the 332 hand-made charts, but browsers block the catalog files on `file://`.
- **Use it:** type an object on the home page, pick a tile, or press "Surprise me". Questions work too ("who invented the telephone", "how is chocolate made"), and so do people ("edison", "marie curie"): a person opens a list of everything on the site they made or found.
  - **How we got here:** the chart grows from the left; earlier discoveries flow like streams into the object. "The short version" at the top picks the biggest turning points.
  - **What it made possible:** flip any hand-made chart forward to see everything later that was built on it.
  - **Who & where:** the named people behind a chart, the countries and parts of the world where its steps happened.
  - Hover a step to trace its roots; click it for its story, the faces of the people behind it, a picture, where it happened, what it was built on and led to, and a Wikipedia link. "Watch it grow" walks every step in date order; "Read the story" shows the same path as text.
- **Add or edit inventions:** everything lives in `data.js`: one entry per invention with `needs` (what it built on, and why), `at` (places, listed in `PLACES`), `people` and `wiki` (a Wikipedia title). `FEATURED` sets the home tiles, `ALIASES` adds other names people search by (comma-separated; "cell phone" counts only as a whole), `MILESTONES` feeds the short version. Run `node check.js` afterwards: it catches unknown links, a prerequisite dated after the thing that needs it, loops, unknown places, and chains that don't go back to sticks. Rebuild the catalog after renaming or removing an id.

How a chart is laid out: looking back, each step flows into the first later step it made possible; looking ahead, each later invention hangs off the latest earlier step it needed. Either way the chart is a set of streams with no crossing lines. A step's other links show as dashed lines when you hover it. Line thickness grows with how many steps flow through it.

## The catalog

`catalog/` holds 500,000 made things (buildings, machines, ships, chemicals, foods, medicines, software, standards, and well-known films, TV series, albums, songs, books and paintings), the best-known ones in English Wikipedia, ranked by how many Wikipedias cover them. Each one gets a chart: the steps it was built on come from the hand-made charts, picked through what Wikidata says it is (a kind of tower, a programming language...), what it is made of, what it uses and what it is based on. `tools/concepts.js` maps those Wikipedia concepts to chart steps, with the reason shown in the chart. A step newer than the thing itself is never used; an undated thing is checked against an early year for its kind. A thing that matches no concept gets the steps most common for its kind. Search also knows short other names ("PS5") and forgives a typo when nothing else matches. A step reached through a link must be close to it: being made of something or having it as a part never points at a discovery (a bone flute needs no microscope).

People: everyone named as inventor, discoverer, creator, architect, designer, maker or developer of a catalog thing, and the people in `data.js`, are searchable (`catalog/p`). A person's rank comes from their own Wikipedias when known (the people in `data.js`), otherwise from their best-known thing.

Rebuilding it takes three commands (Node 18+):

1. `node tools/fetch-wikidata.js <raw-dir>` downloads the Wikidata tables (about 240 MB of TSV; the works are the `w-*.tsv` files) from the QLever SPARQL endpoint. QLever allows 600 s of query time per hour, so the script waits when told to; finished tables are kept, so it can be re-run.
2. `node tools/build-catalog.js <raw-dir>` writes `catalog/` (search shards in `catalog/s`, items in `catalog/i`, people in `catalog/p`, `catalog/meta.json`) and `faces.js` (portraits for the people in `data.js`, and a picture per hand-made chart). It prints coverage numbers and any concept titles it couldn't find.
3. `node tools/build-pages.js` writes plain pages that search engines can read: `p/<id>.html` for every hand-made chart and the 2,000 best-known catalog things, `p/index.html`, and `sitemap.xml`. Run it again after editing `data.js`.

Data: [Wikidata](https://www.wikidata.org/) (CC0). Pictures and portraits load from [Wikimedia Commons](https://commons.wikimedia.org/); each picture links to its file page with its author and licence.

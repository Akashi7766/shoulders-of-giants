# Shoulders of Giants

Search anything people have made and see every discovery it took to get there, from the first sticks used as tools 3.3 million years ago. 246 inventions so far; every one has its own chart.

- **Open it:** double-click `index.html` (works offline; fonts load when online).
- **Use it:** type an object on the home page (or pick a tile). Its chart grows from the left: earlier discoveries flow like streams into the object on the right. Hover a step to trace its roots, click it for its story, drag to move, scroll or pinch to zoom. "Watch it grow" walks every step in date order; "Read the story" shows the same path as text.
- **Add or edit inventions:** everything lives in `data.js` (one entry per invention; `needs` lists what it built on and why; `FEATURED` sets the home-page tiles; `ALIASES` adds search words). Run `node check.js` afterwards: it catches unknown links, a prerequisite dated after the thing that needs it, loops, and chains that don't go back to sticks.

How a chart is laid out: each step flows into the first later step it made possible, so the chart is a set of streams (no crossing lines) that merge into the object. A step's other prerequisites show as dashed lines when you hover it. Line thickness grows with how many steps flow through it.

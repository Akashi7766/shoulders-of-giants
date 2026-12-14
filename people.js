// People: the hand-made part of the People section. Everything else comes from Wikidata (tools/build-people.js -> people/).
// A person's field (what they did) colours their dot; the kind of link colours the line. Fields come from occupations.
const PEOPLE_LANES = [
  { id: "p-science", name: "Science & maths",      color: "#2bb37f", icon: "🔬" },
  { id: "p-invent",  name: "Invention & business", color: "#3f8fe8", icon: "⚙️" },
  { id: "p-writing", name: "Writing",              color: "#e0609a", icon: "✍️" },
  { id: "p-art",     name: "Art & design",         color: "#e8743b", icon: "🎨" },
  { id: "p-music",   name: "Music & stage",        color: "#25b5c9", icon: "🎵" },
  { id: "p-thought", name: "Thinkers & faith",     color: "#d4a017", icon: "📜" },
  { id: "p-rule",    name: "Rulers & politics",    color: "#e05555", icon: "👑" },
  { id: "p-sport",   name: "Sport",                color: "#8bc34a", icon: "🏅" },
  { id: "p-other",   name: "Other",                color: "#8a93a6", icon: "👤" },
];

// The ruler under a person's chart: dots sit at birth years. `to` is exclusive.
const PEOPLE_ERAS = [
  { name: "Ancient world",          short: "Ancient",       to: 500,   note: "Empires, philosophers and the first scientists" },
  { name: "Middle Ages",            short: "Medieval",      to: 1450,  note: "Kingdoms, faiths and scholars" },
  { name: "Renaissance",            short: "Renaissance",   to: 1650,  note: "Printing, art and the new science" },
  { name: "Enlightenment",          short: "Enlightenment", to: 1789,  note: "Reason, science and empires" },
  { name: "Revolutions & industry", short: "Industry",      to: 1914,  note: "Revolutions, factories and nations" },
  { name: "World wars",             short: "World wars",    to: 1945,  note: "Two world wars and the atom" },
  { name: "Modern world",           short: "Modern",        to: 99999, note: "Computers, space and a connected world" },
];

// The kinds of link, each with its line colour. Influences are also drawn dotted.
const LINK_KINDS = {
  family:    { name: "Family",     color: "#f29bb8" },
  teacher:   { name: "Teacher",    color: "#f2c46d" },
  influence: { name: "Influence",  color: "#7fc8f8" },
};

// The People tab's tiles: well-known people with full charts (tools/build-people.js checks each has one)
const PEOPLE_FEATURED = [
  "Q1035", "Q7186", "Q937", "Q935", "Q7259", "Q7251",
  "Q254", "Q1339", "Q255", "Q762", "Q5592", "Q5593",
  "Q36322", "Q892", "Q692", "Q46408", "Q5582", "Q9215",
  "Q868", "Q859", "Q9438", "Q8409", "Q635", "Q1405",
  "Q9439", "Q9682", "Q8479", "Q38370", "Q7207", "Q3044",
  "Q7523", "Q7742", "Q36450", "Q23810", "Q9036", "Q9061",
  "Q307", "Q8963", "Q7085", "Q39246", "Q6722", "Q7604",
  "Q9312", "Q9358", "Q1001", "Q8016", "Q9696", "Q76",
];

if (typeof module !== "undefined") module.exports = { PEOPLE_LANES, PEOPLE_ERAS, LINK_KINDS, PEOPLE_FEATURED };

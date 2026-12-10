// Shoulders of Giants: the data behind every chart.
//
// Every entry is searchable; its chart is everything it depends on, back to sticks.
// icon  - an emoji shown in the node
// year  - a number used only to place the node (negative = BCE; deep time is approximate)
// when  - the date shown (keep it under 21 characters)
// lane  - the field of knowledge (see LANES); sets the colour
// needs - { id: "how it was used" }: the earlier inventions this one built on
// dead  - set when an invention led nowhere directly
//
// Run `node check.js` after editing: it catches broken links, impossible dates and loops.

// Fields of knowledge, coloured with a palette checked for colour-blind separation on the dark background.
const LANES = [
  { id: "make",    name: "Materials & making",   color: "#3987e5" },
  { id: "energy",  name: "Energy & power",       color: "#d95926" },
  { id: "science", name: "Science",              color: "#199e70" },
  { id: "elec",    name: "Electronics",          color: "#c98500" },
  { id: "info",    name: "Information & media",  color: "#d55181" },
  { id: "life",    name: "Life & medicine",      color: "#0ca30c" },
  { id: "compute", name: "Math & computing",     color: "#9085e9" },
  { id: "machine", name: "Machines & transport", color: "#e66767" },
];

// Ages named after the material that defined them. `to` is exclusive.
const ERAS = [
  { name: "Old Stone Age", to: -10000, note: "Stone and wood tools, fire, the first symbols" },
  { name: "New Stone Age", to: -3300,  note: "Farming, villages, pottery and the first metal" },
  { name: "Bronze Age",    to: -1200,  note: "Cities, writing, bronze and glass" },
  { name: "Iron Age",      to: 500,    note: "Iron tools, Greek logic and geometry" },
  { name: "Middle Ages",   to: 1450,   note: "Manuscripts, paper, zero and algebra" },
  { name: "Age of Print",  to: 1760,   note: "Printed books and the scientific revolution" },
  { name: "Steam Age",     to: 1870,   note: "Engines, factories and the first electric experiments" },
  { name: "Electric Age",  to: 1947,   note: "Electric power, telegraph wires, radio and vacuum tubes" },
  { name: "Silicon Age",   to: 99999,  note: "Transistors, chips and computers" },
];

const INVENTIONS = [
{ id: "sticks", icon: "🪵", name: "Sticks as tools", year: -3500000, when: "Before 3.3M yrs ago", lane: "make",
  who: "Early hominins in Africa",
  text: "Chimpanzees still poke twigs into termite mounds to fish out a meal, so our ancestors almost certainly used sticks long before they shaped stone. Wood rots, so this first step left no trace; the oldest worked wood yet found, at Kalambo Falls in Zambia, is 476,000 years old.",
  needs: {} },

{ id: "stone_tools", icon: "🪨", name: "Stone tools", year: -3300000, when: "3.3M years ago", lane: "make",
  who: "Lomekwi, Kenya",
  text: "Someone struck one stone against another to knock off a sharp flake. The oldest known stone tools, from Lomekwi in Kenya, are about 3.3 million years old, older than our own genus, Homo. Making a tool in order to make other things is the root of everything on this chart.",
  needs: { sticks: "the habit of using objects as tools" } },

{ id: "fire", icon: "🔥", name: "Controlled fire", year: -1000000, when: "c. 1M years ago", lane: "energy",
  who: "Homo erectus · Wonderwerk Cave, South Africa",
  text: "Burnt bone and plant ash deep inside Wonderwerk Cave show early humans handling fire about a million years ago; everyday use came much later. Fire gave warmth, light and cooked food, and eventually the heat that bakes clay, smelts metal and melts sand into glass.",
  needs: { sticks: "wood to keep a fire going" } },

{ id: "symbols", icon: "🖍️", name: "Symbols", year: -75000, when: "c. 75,000 years ago", lane: "info",
  who: "Blombos Cave, South Africa",
  text: "A piece of red ochre carefully engraved with a cross-hatched pattern is among the oldest known symbols. Marks that stand for ideas are the seed of counting, of writing, and of every bit of data a computer stores.",
  needs: { stone_tools: "a sharp point to engrave with" } },

{ id: "tally", icon: "🦴", name: "Tally marks", year: -42000, when: "c. 44,000 years ago", lane: "compute",
  who: "Lebombo Mountains, southern Africa",
  text: "The Lebombo bone, a baboon fibula with 29 notches, is often read as one of the oldest counting tools; the Ishango bone from central Africa, about 20,000 years old, has neat groups of notches too. One mark per thing counted: the first way to record a number.",
  needs: { symbols: "marks that stand for things", stone_tools: "a blade to cut notches" } },

{ id: "pottery", icon: "🏺", name: "Pottery", year: -18000, when: "c. 20,000 years ago", lane: "make",
  who: "Xianrendong Cave, China",
  text: "Shards from Xianrendong Cave show people firing clay into cooking pots about 20,000 years ago, long before farming. Firing taught people to control high heat, the skill behind kilns, metal and glass.",
  needs: { fire: "heat to harden clay" } },

{ id: "agriculture", icon: "🌾", name: "Farming", year: -9500, when: "c. 9500 BCE", lane: "life",
  who: "Fertile Crescent, Middle East (later, independently, elsewhere)",
  text: "People began sowing wheat and barley and herding animals. Farming stored the Sun’s energy as surplus food, so some people could become full-time potters, smiths and scribes, and villages grew into cities.",
  needs: { stone_tools: "sickles and grinding stones", fire: "cooking grain" } },

{ id: "tokens", icon: "🪙", name: "Clay counting tokens", year: -8000, when: "c. 8000 BCE", lane: "info",
  who: "Middle East",
  text: "Farmers tracked grain and livestock with small clay tokens: cones, spheres and discs, each shape standing for a kind of goods. In one leading theory, pressing tokens into clay to record them slowly turned into drawing their shapes, which was the beginning of writing.",
  needs: { agriculture: "goods worth keeping track of", tally: "recording a count", pottery: "shaping and baking clay" } },

{ id: "kiln", icon: "🌋", name: "Kilns", year: -6000, when: "c. 6000 BCE", lane: "make",
  who: "Mesopotamia",
  text: "Enclosed kilns with a separate firebox reached around 1,000 °C, far hotter than an open bonfire. That much controlled heat made better pottery, and made it possible to melt metal out of rock and sand into glass.",
  needs: { pottery: "experience firing clay", fire: "flame and fuel" } },

{ id: "copper", icon: "⚒️", name: "Copper smelting", year: -5000, when: "c. 5000 BCE", lane: "make",
  who: "Belovode, Serbia, and the Iranian plateau",
  text: "Metalworkers learned to heat green copper ore with charcoal until metal ran out of the rock. Copper is soft, but it can be cast, hammered and drawn into wire, and wire would one day carry electricity.",
  needs: { kiln: "temperatures above 1,000 °C" } },

{ id: "wheel", icon: "☸️", name: "The wheel", year: -3500, when: "c. 3500 BCE", lane: "machine",
  who: "Mesopotamia and central Europe",
  text: "Potters’ turntables came first; within a few centuries, wheels on axles were carrying carts. A wheel turning on an axle is the start of all rotating machinery: gears, clockwork and, in time, calculating machines.",
  needs: { pottery: "potters’ turntables were the first wheels" } },

{ id: "bronze", icon: "🥉", name: "Bronze", year: -3300, when: "c. 3300 BCE", lane: "make",
  who: "Near East",
  text: "Adding a little arsenic, and later tin, to copper made a metal much harder than either. Bronze gave the world sharp tools, precise castings and long trade routes in search of tin.",
  needs: { copper: "copper makes up most of bronze" } },

{ id: "writing", icon: "📜", name: "Writing", year: -3200, when: "c. 3200 BCE", lane: "info",
  who: "Uruk, Mesopotamia; soon after, Egypt",
  text: "Scribes in Uruk pressed wedge-shaped marks into wet clay to record grain, beer and workers’ rations. For the first time, information could outlive the person who knew it. Storing and moving information is, at bottom, what a computer does.",
  needs: { tokens: "token shapes became the first signs" } },

{ id: "glass", icon: "🍷", name: "Glass", year: -2500, when: "c. 2500 BCE", lane: "make",
  who: "Mesopotamia",
  text: "Craftsmen found that sand, soda and lime fused in a very hot fire became glass, first as beads and later as vessels. Glass would become lenses, light bulbs, vacuum tubes and the optical fibres of the internet.",
  needs: { kiln: "furnace heat to melt sand" } },

{ id: "place_value", icon: "🔢", name: "Place-value numbers", year: -2000, when: "c. 2000 BCE", lane: "compute",
  who: "Babylonian scribes",
  text: "Babylonian mathematicians wrote numbers in base 60, where a digit’s position sets its value: the same trick we use with tens and computers use with twos. Our 60-minute hour and 360-degree circle still come from them.",
  needs: { writing: "a way to write numbers down", tally: "counting" } },

{ id: "alphabet", icon: "🔤", name: "The alphabet", year: -1800, when: "c. 1800 BCE", lane: "info",
  who: "Semitic-speaking workers in Egypt and Sinai",
  text: "Instead of hundreds of word-signs, the first alphabet used a couple of dozen letters, one for each sound. Nearly every alphabet today descends from it, including the letters on your keyboard, each stored inside the computer as a number.",
  needs: { writing: "the idea of written signs" } },

{ id: "iron", icon: "⛓️", name: "Iron smelting", year: -1200, when: "c. 1200 BCE", lane: "make",
  who: "Anatolia and the Near East",
  text: "Iron ore is everywhere, but smelting it takes hotter furnaces and more skill than copper. Once mastered, cheap iron spread across the world. Iron and later steel became the frames of machines, engines and power stations, and the core of every electromagnet.",
  needs: { copper: "smelting know-how", kiln: "hotter furnaces" } },

{ id: "amber_lodestone", icon: "✨", name: "Static & magnetism noticed", year: -600, when: "c. 600 BCE", lane: "science",
  who: "Greece (traditionally Thales of Miletus)",
  text: "Greeks noticed that rubbed amber attracts straw and that lodestone pulls iron. Their word for amber, ēlektron, gave us “electricity.” For two thousand years these were curiosities; they were the first glimpses of electromagnetism.",
  needs: { iron: "iron for the lodestone to pull" } },

{ id: "logic", icon: "🏛️", name: "Formal logic", year: -350, when: "c. 350 BCE", lane: "compute",
  who: "Aristotle, Athens",
  text: "Aristotle set out rules for valid reasoning (if all A are B, and all B are C, then all A are C), using letters as placeholders just as programmers use variables. Turning thought into mechanical rules leads, two thousand years later, to the logic gates inside every chip.",
  needs: { alphabet: "letters as placeholders for terms" } },

{ id: "gears", icon: "⚙️", name: "Gears", year: -300, when: "c. 300 BCE", lane: "machine",
  who: "Greek and Chinese engineers",
  text: "Toothed wheels that turn one another can change speed, direction and force, and they can count: ten turns of one wheel can make one turn of the next. Gears are the heart of clocks and of every mechanical calculator.",
  needs: { wheel: "the wheel and axle", bronze: "metal for precise teeth" } },

{ id: "euclid", icon: "📐", name: "Proofs & algorithms", year: -300, when: "c. 300 BCE", lane: "compute",
  who: "Euclid, Alexandria",
  text: "Euclid’s Elements built geometry from a few axioms by strict proof. It also contains one of the oldest algorithms still in use, a step-by-step recipe for the greatest common divisor. A step-by-step recipe is exactly what a computer program is.",
  needs: { logic: "rules of valid deduction" } },

{ id: "abacus", icon: "🧮", name: "Counting board & abacus", year: -300, when: "c. 300 BCE", lane: "compute",
  who: "Greece (Salamis tablet), Rome, later China",
  text: "Merchants calculated by sliding pebbles (Latin calculi, hence “calculate”) between columns for ones, tens and hundreds; later came beads on rods. The marble Salamis tablet is the oldest counting board that survives. The board’s memory is simply where its pebbles sit.",
  needs: { place_value: "columns where position sets value", tally: "counting with objects" } },

{ id: "antikythera", icon: "🌘", name: "Antikythera mechanism", year: -100, when: "c. 100 BCE", lane: "compute",
  who: "Greek makers; found in a shipwreck off Antikythera",
  text: "A shoebox-sized bronze device with at least 30 interlocking gears that predicted eclipses and tracked the Sun, Moon and planets. It is the oldest known analog computer.",
  dead: "A dead end: nothing this complex is known again for over a thousand years, and the device lay on the seabed until sponge divers found it in 1900.",
  needs: { gears: "trains of bronze gears", euclid: "Greek geometry and astronomy" } },

{ id: "paper", icon: "📄", name: "Paper", year: 105, when: "105 CE", lane: "info",
  who: "Cai Lun, Han dynasty China",
  text: "Cai Lun, a court official, refined papermaking from bark, hemp and rags into a cheap, light writing surface (cruder paper existed earlier). Paper spread along the Silk Road to Baghdad and Europe, making books, and much later punched cards and paper tape, affordable.",
  needs: { writing: "something worth writing down" } },

{ id: "hindu_arabic", icon: "🔟", name: "Decimal numerals", year: 500, when: "c. 500 CE", lane: "compute",
  who: "Indian mathematicians",
  text: "Indian mathematicians wrote any number with just ten symbols whose place sets their value. Carried west by Arab scholars, these became the “Arabic numerals” used worldwide, far easier to calculate with than Roman numerals.",
  needs: { place_value: "the place-value idea" } },

{ id: "zero", icon: "0️⃣", name: "Zero as a number", year: 628, when: "628 CE", lane: "compute",
  who: "Brahmagupta, India",
  text: "Babylonians and the Maya had used a placeholder for “nothing here,” but Brahmagupta gave rules for calculating with zero as a number in its own right. Without zero there is no binary: every bit is a 0 or a 1.",
  needs: { hindu_arabic: "decimal place-value digits" } },

{ id: "algebra", icon: "➗", name: "Algebra & algorithms", year: 820, when: "c. 820 CE", lane: "compute",
  who: "Muhammad ibn Musa al-Khwarizmi, Baghdad",
  text: "At Baghdad’s House of Wisdom, al-Khwarizmi wrote the book that gave us the word “algebra,” and another that spread Indian numerals west. Latin versions of his name became “algorithm,” a step-by-step procedure, which is what every program is.",
  needs: { zero: "Indian arithmetic with zero", euclid: "Greek mathematics, translated in Baghdad", paper: "paper books, newly made in Baghdad" } },

{ id: "compass", icon: "🧭", name: "Magnetic compass", year: 1088, when: "1088", lane: "science",
  who: "Shen Kuo, Song dynasty China",
  text: "Shen Kuo described a magnetized needle that lines up north to south, the first clear account of a compass, soon used by sailors. It proved an invisible force could be put to work, centuries before anyone linked magnetism to electricity.",
  needs: { amber_lodestone: "lodestone magnetizes iron", iron: "an iron needle" } },

{ id: "lenses", icon: "👓", name: "Lenses & spectacles", year: 1286, when: "c. 1286", lane: "science",
  who: "Glassmakers of Pisa and Venice, Italy",
  text: "Italian craftsmen ground convex glass lenses into the first eyeglasses. Lens-making grew into microscopes and telescopes, and into the precision optics that now project the patterns of billions of transistors onto silicon.",
  needs: { glass: "clear glass to grind" } },

{ id: "clock", icon: "🕰️", name: "Mechanical clock", year: 1300, when: "c. 1300", lane: "machine",
  who: "European towns and monasteries",
  text: "Weight-driven clocks with an escapement, a catch that lets the gears move one tick at a time, appeared in Europe around 1300 (Chinese water clocks had used escapements earlier). Clockmakers became the precision engineers who built the first calculators, and every computer still runs to the beat of a clock, billions of ticks a second.",
  needs: { gears: "gear trains", iron: "iron frames and wheels" } },

{ id: "printing", icon: "📖", name: "Printing press", year: 1440, when: "c. 1440", lane: "info",
  who: "Johannes Gutenberg, Mainz",
  text: "Gutenberg combined movable metal type, oil-based ink and a screw press, and books became cheap. Science, mathematics and engineering spread faster than ever. (Chinese and Korean printers had used movable type in clay, wood and bronze centuries earlier.)",
  needs: { paper: "cheap paper to print on", alphabet: "a few dozen letters to cast in metal" } },

{ id: "gilbert", icon: "🌍", name: "Science of magnetism", year: 1600, when: "1600", lane: "science",
  who: "William Gilbert, England",
  text: "In De Magnete, Gilbert tested magnets and charged amber by experiment instead of trusting old books, showed that the Earth itself is a giant magnet, and coined the Latin word electricus. Careful experiment became the engine of discovery.",
  needs: { compass: "compass needles to study", printing: "a printed book to share it" } },

{ id: "logarithms", icon: "📈", name: "Logarithms", year: 1614, when: "1614", lane: "compute",
  who: "John Napier, Scotland",
  text: "Napier’s logarithms turned hard multiplication into easy addition, and in 1617 he published “Napier’s bones,” rods for quick multiplying. Both fed straight into the first calculating machines.",
  needs: { hindu_arabic: "decimal arithmetic", printing: "printed tables" } },

{ id: "calc_machine", icon: "➕", name: "Mechanical calculators", year: 1623, when: "1623–1673", lane: "compute",
  who: "Wilhelm Schickard, Blaise Pascal, Gottfried Leibniz",
  text: "Schickard designed a “calculating clock” in 1623; from 1642 Pascal built about fifty adding machines to help his tax-official father; Leibniz’s stepped reckoner (1673) could multiply. For the first time, arithmetic was done by a machine instead of a mind.",
  needs: { clock: "clockmakers’ gears and skills", logarithms: "Napier’s bones, built into Schickard’s machine", abacus: "columns of digits with carries", hindu_arabic: "decimal digits on dials" } },

{ id: "vacuum", icon: "💨", name: "Vacuum pump", year: 1650, when: "1650", lane: "science",
  who: "Otto von Guericke, Magdeburg",
  text: "Von Guericke pumped the air out of a vessel and famously showed that teams of horses couldn’t pull apart two evacuated hemispheres. Better pumps were later essential for light bulbs, vacuum tubes and the screens of early computers.",
  needs: { iron: "metal cylinders and valves", gilbert: "the new experimental method" } },

{ id: "calculus", icon: "♾️", name: "Calculus", year: 1666, when: "1666–1684", lane: "compute",
  who: "Isaac Newton & Gottfried Leibniz",
  text: "Newton and Leibniz independently invented the mathematics of change. Calculus is the language of physics: Maxwell’s equations of electromagnetism and the quantum mechanics behind transistors are both written in it.",
  needs: { algebra: "symbolic algebra", euclid: "Greek geometry" } },

{ id: "binary", icon: "☯️", name: "Binary numbers", year: 1679, when: "1679", lane: "compute",
  who: "Gottfried Leibniz",
  text: "Leibniz worked out arithmetic using only 0 and 1 in 1679 and published it in 1703, noting its resemblance to the hexagrams of the Chinese I Ching. Two centuries later, binary became the native language of electronic computers.",
  needs: { zero: "a symbol for nothing", hindu_arabic: "place-value notation" } },

{ id: "steam", icon: "♨️", name: "Steam engine", year: 1712, when: "1712", lane: "energy",
  who: "Thomas Newcomen; improved by James Watt (1769)",
  text: "Newcomen’s engine pumped water out of mines; Watt’s separate condenser made engines far more efficient. Steam powered the Industrial Revolution and, spinning generators, the first power stations.",
  needs: { iron: "iron cylinders and boilers", vacuum: "the power of air pressure and vacuum", fire: "burning coal" } },

{ id: "leyden", icon: "🫙", name: "Leyden jar", year: 1745, when: "1745", lane: "science",
  who: "Ewald von Kleist; Pieter van Musschenbroek, Leiden",
  text: "A glass jar, soon lined inside and out with metal foil, could store electric charge and deliver a painful shock. It was the first capacitor. Billions of microscopic capacitors, each holding one bit as a little charge, make up your computer’s memory.",
  needs: { glass: "a glass jar", gilbert: "the study of electricity" } },

{ id: "chemistry", icon: "⚗️", name: "Modern chemistry", year: 1789, when: "1789", lane: "science",
  who: "Antoine Lavoisier, Paris",
  text: "Lavoisier showed that mass is conserved in reactions, named oxygen and hydrogen, and listed the chemical elements as substances that can’t be broken down further. Chemistry became a precise science, the basis for isolating silicon, making plastics and purifying materials for chips.",
  needs: { glass: "sealed glass vessels to weigh reactions" } },

{ id: "lithography", icon: "🖼️", name: "Lithography", year: 1796, when: "1796", lane: "info",
  who: "Alois Senefelder, Bavaria",
  text: "Senefelder found he could print from flat stone by drawing with greasy ink, because grease and water repel each other. The name stuck: “photolithography,” printing patterns with light, is how chips are made today.",
  needs: { printing: "the printing trade" } },

{ id: "lathe", icon: "🔩", name: "Precision machine tools", year: 1800, when: "c. 1800", lane: "make",
  who: "Henry Maudslay, London",
  text: "Maudslay’s all-metal screw-cutting lathe made accurate, interchangeable screws and parts. Precision engineering made the Industrial Revolution’s machines possible, and Babbage’s Difference Engine was built by Joseph Clement, who had worked for Maudslay.",
  needs: { iron: "iron and steel", gears: "gear trains", steam: "factories demanding precise parts" } },

{ id: "battery", icon: "🔋", name: "Electric battery", year: 1800, when: "1800", lane: "energy",
  who: "Alessandro Volta, Italy",
  text: "Volta stacked discs of zinc and copper separated by brine-soaked cloth and got the first steady electric current. Electricity went from brief sparks to something you could experiment with all day.",
  needs: { copper: "copper discs", leyden: "earlier experiments with stored charge" } },

{ id: "jacquard", icon: "🧵", name: "Jacquard loom", year: 1804, when: "1804", lane: "machine",
  who: "Joseph-Marie Jacquard, Lyon",
  text: "A chain of punched cards told the loom which threads to lift, so it could weave any pattern automatically. A machine run by swappable instructions: Babbage borrowed the idea, and punched cards fed computers until the 1970s.",
  needs: { weaving: "the loom it automated", paper: "stiff card to punch", clock: "clockwork automation, via earlier automatic looms" } },

{ id: "electromagnetism", icon: "🔄", name: "Electromagnetism", year: 1820, when: "1820", lane: "science",
  who: "Hans Christian Ørsted, Copenhagen",
  text: "Ørsted saw a compass needle swing when current flowed through a nearby wire: electricity makes magnetism. Within months André-Marie Ampère had worked out the mathematics, and the race to put the effect to work began.",
  needs: { battery: "a steady current", compass: "a compass needle as detector" } },

{ id: "diff_engine", icon: "🎩", name: "Difference Engine", year: 1822, when: "1822", lane: "compute",
  who: "Charles Babbage, London",
  text: "Babbage designed a machine to calculate and print mathematical tables without human mistakes, and built a working section. The full engine was never finished in his lifetime, but one built from his later plans in 1991 works perfectly.",
  needs: { calc_machine: "mechanical arithmetic", lathe: "precision machining", logarithms: "the error-ridden tables it would replace" } },

{ id: "silicon", icon: "🏖️", name: "Silicon isolated", year: 1824, when: "1824", lane: "make",
  who: "Jöns Jacob Berzelius, Sweden",
  text: "Silicon is the second most common element in the Earth’s crust, locked up in sand and rock. Berzelius was the first to make it reasonably pure. It stayed a chemical curiosity for over a century before becoming the defining material of the digital age.",
  needs: { chemistry: "methods to separate elements" } },

{ id: "electromagnet", icon: "🧲", name: "Electromagnet", year: 1825, when: "1825", lane: "elec",
  who: "William Sturgeon; improved by Joseph Henry",
  text: "Sturgeon wrapped wire around an iron horseshoe and made a magnet you could switch on and off with a current; Joseph Henry’s tightly wound coils lifted a ton. Switchable magnets became telegraph sounders, relays, motors, loudspeakers and hard-disk heads.",
  needs: { electromagnetism: "current creates magnetism", iron: "an iron core", copper: "copper wire" } },

{ id: "photography", icon: "📷", name: "Photography", year: 1826, when: "1826", lane: "info",
  who: "Nicéphore Niépce, France",
  text: "Niépce coated a plate with bitumen, which hardens where light falls, then washed away the soft parts to fix an image. That bitumen was the first photoresist: the same light-sensitive trick used to pattern computer chips.",
  needs: { lenses: "a camera lens", lithography: "Niépce was experimenting with lithography" } },

{ id: "induction", icon: "💫", name: "Electromagnetic induction", year: 1831, when: "1831", lane: "science",
  who: "Michael Faraday (and Joseph Henry)",
  text: "Faraday showed that a moving magnet makes current flow in a wire, the reverse of Ørsted’s discovery. Almost all electricity is still generated this way, and transformers work on the same principle.",
  needs: { electromagnetism: "the link between current and magnetism", electromagnet: "coils and iron rings" } },

{ id: "relay", icon: "🔀", name: "Relay", year: 1835, when: "1835", lane: "elec",
  who: "Joseph Henry; Edward Davy",
  text: "A relay uses a small current to flip a switch that controls a bigger one; it was first used to boost weak telegraph signals. Switches controlling switches are the essence of digital logic, and early computers were built from thousands of relays.",
  needs: { electromagnet: "a magnet that pulls a switch" } },

{ id: "telegraph", icon: "📠", name: "Electric telegraph", year: 1837, when: "1837", lane: "info",
  who: "Cooke & Wheatstone (Britain); Samuel Morse (USA)",
  text: "Messages coded as electric pulses raced along wires, and Morse code turned letters into dots and dashes, a digital code. By 1866 a working cable crossed the Atlantic. The telegraph was the first network to move information faster than a horse.",
  needs: { electromagnet: "the receiving sounder", relay: "boosting signals over distance", battery: "current to send", alphabet: "letters to encode" } },

{ id: "analytical", icon: "🏭", name: "Analytical Engine", year: 1837, when: "1837", lane: "compute",
  who: "Charles Babbage",
  text: "Babbage’s design had a “mill” to calculate and a “store” to hold numbers (a processor and memory in all but name) and was to be programmed with punched cards, including loops and decisions. It was never built, but it was the first design for a general-purpose computer.",
  needs: { diff_engine: "experience from the Difference Engine", jacquard: "punched cards for instructions" } },

{ id: "lovelace", icon: "👩‍💻", name: "First computer program", year: 1843, when: "1843", lane: "compute",
  who: "Ada Lovelace",
  text: "Translating an article on the Analytical Engine, Lovelace added notes three times longer than the original, including a step-by-step method to compute Bernoulli numbers, often called the first published computer program. She saw that such machines could manipulate any symbols, even music.",
  dead: "Ahead of its time: her notes were largely forgotten until they were republished in 1953, after the first electronic computers had been built.",
  needs: { analytical: "a machine to program", algebra: "algorithms" } },

{ id: "boolean", icon: "✅", name: "Boolean logic", year: 1847, when: "1847", lane: "compute",
  who: "George Boole",
  text: "Boole turned logic into algebra: statements are true or false, combined with AND, OR and NOT. It looked like pure mathematics for ninety years, until engineers saw that it describes exactly how switches can compute.",
  needs: { logic: "Aristotle’s logic", algebra: "algebraic notation" } },

{ id: "maxwell", icon: "🌈", name: "Maxwell’s equations", year: 1865, when: "1865", lane: "science",
  who: "James Clerk Maxwell, Scotland",
  text: "Maxwell united electricity, magnetism and light in a handful of equations, and predicted invisible waves travelling at the speed of light. Radio, Wi-Fi and every wireless link grew from that prediction.",
  needs: { induction: "Faraday’s experiments", calculus: "the mathematics of fields" } },

{ id: "dynamo", icon: "🌀", name: "Electric generator", year: 1866, when: "1866", lane: "energy",
  who: "Werner von Siemens; Charles Wheatstone",
  text: "Self-exciting dynamos fed some of their own output to their magnets, turning motion into plenty of electricity. With a steam engine or water turbine spinning one, electricity could at last be made in bulk.",
  needs: { induction: "motion makes current", steam: "an engine to spin it", electromagnet: "strong field magnets" } },

{ id: "typewriter", icon: "⌨️", name: "Typewriter", year: 1868, when: "1868", lane: "info",
  who: "Christopher Latham Sholes and partners, USA",
  text: "Sholes’s typewriter, sold by Remington from 1874, brought the QWERTY layout still found on nearly every keyboard. Typewriters became teleprinters, and teleprinters became the first way to type into a computer.",
  needs: { printing: "type and ink", alphabet: "a fixed set of letters", lathe: "precise, mass-made parts" } },

{ id: "periodic", icon: "🧪", name: "Periodic table", year: 1869, when: "1869", lane: "science",
  who: "Dmitri Mendeleev, Russia",
  text: "Mendeleev arranged the elements by weight and behaviour and left gaps for ones not yet found, including “eka-silicon,” discovered in 1886 as germanium.",
  needs: { chemistry: "a list of elements to arrange" } },

{ id: "telephone", icon: "☎️", name: "Telephone", year: 1876, when: "1876", lane: "info",
  who: "Alexander Graham Bell (also Elisha Gray, Antonio Meucci)",
  text: "The telephone turned a voice into a varying electric current and back. Phone networks needed automatic exchanges full of relays, and the engineers studying those switches, at Bell Labs, later gave us the transistor and information theory.",
  needs: { telegraph: "wires and networks", electromagnet: "magnets in the earpiece" } },

{ id: "bulb", icon: "💡", name: "Light bulb", year: 1879, when: "1879", lane: "elec",
  who: "Thomas Edison; Joseph Swan",
  text: "A thin carbon filament glows inside a glass bulb emptied of air, so it can’t burn up. Edison built a whole system around it: generators, wiring and meters. And inside his bulbs, a strange effect turned up that led to the vacuum tube.",
  needs: { glass: "the bulb", vacuum: "no air, so the filament won’t burn", dynamo: "a steady supply of electricity" } },

{ id: "grid", icon: "🔌", name: "Power grid", year: 1882, when: "1882", lane: "energy",
  who: "Edison’s Pearl Street Station, New York; later AC systems",
  text: "Pearl Street Station sent electricity from steam-driven dynamos to customers in lower Manhattan; alternating current and transformers soon carried power across whole regions. Every computer, sooner or later, plugs into a grid.",
  needs: { dynamo: "generators", bulb: "a reason to buy electricity", copper: "copper cables" } },

{ id: "edison_effect", icon: "🔆", name: "Thermionic emission", year: 1883, when: "1883", lane: "science",
  who: "Observed by Thomas Edison; explained by Owen Richardson",
  text: "Edison noticed that current could flow from a hot filament across the vacuum to a metal plate inside the bulb, but only one way. He patented it and moved on. It became the working principle of the vacuum tube.",
  needs: { bulb: "hot filaments in a vacuum" } },

{ id: "germanium", icon: "💎", name: "Germanium", year: 1886, when: "1886", lane: "make",
  who: "Clemens Winkler, Germany",
  text: "Winkler found a new element in a silver ore, and it matched Mendeleev’s predicted “eka-silicon” almost exactly. Sixty years later, germanium was the semiconductor in the first transistor.",
  needs: { periodic: "predicted by the periodic table" } },

{ id: "hertz", icon: "〰️", name: "Radio waves", year: 1887, when: "1887", lane: "science",
  who: "Heinrich Hertz, Germany",
  text: "Hertz made sparks in one circuit produce tiny sparks in another across his lab, proving Maxwell’s invisible waves were real. He thought they had no practical use.",
  needs: { maxwell: "a prediction to test", induction: "spark coils" } },

{ id: "liquid_crystal", icon: "🥕", name: "Liquid crystals", year: 1888, when: "1888", lane: "science",
  who: "Friedrich Reinitzer & Otto Lehmann",
  text: "Studying a substance made from carrots, Reinitzer found it had two melting points, with a cloudy in-between state that flows like a liquid but is ordered like a crystal. Eighty years later this became the LCD screen.",
  needs: { lenses: "microscopes to study it" } },

{ id: "hollerith", icon: "🗃️", name: "Punched-card tabulator", year: 1890, when: "1890", lane: "compute",
  who: "Herman Hollerith, USA",
  text: "For the 1890 US census, Hollerith’s machines sensed holes in cards with electrical contacts and tallied the results, saving years of work. His company became part of IBM, and punched cards remained the main way to feed computers data for decades.",
  needs: { jacquard: "punched cards", electromagnet: "electric counters" } },

{ id: "radio", icon: "📻", name: "Radio", year: 1895, when: "1895", lane: "info",
  who: "Guglielmo Marconi (also Jagadish Chandra Bose, Alexander Popov)",
  text: "Marconi turned Hertz’s waves into wireless telegraphy and sent a signal across the Atlantic in 1901. Wireless is now how most laptops reach the internet.",
  needs: { hertz: "radio waves", telegraph: "telegraphy to make wireless" } },

{ id: "electron", icon: "➖", name: "The electron", year: 1897, when: "1897", lane: "science",
  who: "J. J. Thomson, Cambridge",
  text: "Thomson showed that cathode rays are streams of tiny charged particles, far lighter than any atom. Electrons are what flow in every circuit and get switched by every transistor; “electronics” is named after them.",
  needs: { vacuum: "cathode-ray tubes pumped to a near vacuum" } },

{ id: "crt", icon: "📟", name: "Cathode-ray tube", year: 1897, when: "1897", lane: "elec",
  who: "Karl Ferdinand Braun, Germany",
  text: "Braun steered a beam of electrons onto a glowing screen with magnets. The CRT became the television picture tube and the computer monitor until the 2000s, and early computers even used CRTs as memory.",
  needs: { vacuum: "an evacuated glass tube", electromagnet: "coils to steer the beam" } },

{ id: "magnetic_rec", icon: "🎙️", name: "Magnetic recording", year: 1898, when: "1898", lane: "info",
  who: "Valdemar Poulsen, Denmark",
  text: "Poulsen’s telegraphone recorded sound by magnetizing a steel wire as it ran past a coil. Storing signals as magnetic patterns led to tape, hard disks and the magnetic stripe.",
  needs: { electromagnet: "a recording head", telephone: "a microphone signal to record", iron: "steel wire" } },

{ id: "quantum", icon: "🎲", name: "Quantum physics", year: 1900, when: "1900–1927", lane: "science",
  who: "Planck, Einstein, Bohr, Heisenberg, Schrödinger and others",
  text: "Starting with Max Planck in 1900, physicists found that energy comes in packets and electrons behave like waves; by 1927 they had a full theory. Without quantum mechanics nobody could explain, or design, a semiconductor or a laser.",
  needs: { electron: "the particle to explain", maxwell: "the theory of light it extended", calculus: "its mathematics" } },

{ id: "vacuum_tube", icon: "🏮", name: "Vacuum tube", year: 1904, when: "1904–1906", lane: "elec",
  who: "John Ambrose Fleming (diode); Lee de Forest (triode)",
  text: "Fleming’s valve let current flow only one way; de Forest added a grid so a tiny signal could control a large current: an amplifier, and a switch with no moving parts. Tubes powered radio, long-distance telephone, radar and the first electronic computers.",
  needs: { edison_effect: "one-way current from a hot filament", bulb: "bulb-making know-how" } },

{ id: "crystal_detector", icon: "🎧", name: "Crystal detector", year: 1906, when: "1906", lane: "elec",
  who: "Jagadish Chandra Bose; Greenleaf Whittier Pickard",
  text: "Radio listeners found that touching a fine wire (a “cat’s whisker”) to a crystal of galena or silicon let current pass one way, picking up radio signals. Nobody knew why. It was the first semiconductor device and an ancestor of the transistor.",
  needs: { radio: "radio signals to detect", silicon: "silicon and other crystals" } },

{ id: "bakelite", icon: "🧴", name: "Plastics", year: 1907, when: "1907", lane: "make",
  who: "Leo Baekeland, New York",
  text: "Bakelite, the first fully synthetic plastic, was hard, heat-proof and didn’t conduct electricity, ideal for electrical parts. Plastics became the boards that hold computer circuits, the cases around them and the insulation on every wire.",
  needs: { chemistry: "synthetic chemistry" } },

{ id: "czochralski", icon: "🔮", name: "Growing single crystals", year: 1916, when: "1916", lane: "make",
  who: "Jan Czochralski, Poland",
  text: "Czochralski found he could pull a perfect single crystal from molten metal by slowly drawing a seed upward, reputedly after dipping his pen into molten tin instead of ink. Adapted for germanium and silicon around 1950, his method still starts almost every silicon wafer.",
  needs: { chemistry: "metal chemistry" } },

{ id: "flipflop", icon: "🩴", name: "Flip-flop circuit", year: 1918, when: "1918", lane: "elec",
  who: "William Eccles & F. W. Jordan, Britain",
  text: "Two vacuum tubes wired so that each holds the other in one of two stable states until a pulse flips them. A circuit that remembers one bit: flip-flops became the registers and counters of electronic computers.",
  needs: { vacuum_tube: "tubes as switches" } },

{ id: "tape", icon: "📼", name: "Magnetic tape", year: 1928, when: "1928", lane: "info",
  who: "Fritz Pfleumer, Germany",
  text: "Pfleumer coated strips of paper with iron-oxide powder, making a cheap, light recording medium that German engineers turned into the tape recorder. In 1951 the UNIVAC I computer stored data on tape, and tape still holds huge archives today.",
  needs: { magnetic_rec: "magnetic recording", paper: "paper strips to coat" } },

{ id: "band_theory", icon: "🎚️", name: "Semiconductor theory", year: 1928, when: "1928–1931", lane: "science",
  who: "Felix Bloch; Alan Herries Wilson",
  text: "Applying quantum mechanics to crystals explained why some materials conduct, some insulate, and why semiconductors sit in between, with a conductivity that tiny traces of impurity can change. Engineers finally had a theory for the crystal detector.",
  needs: { quantum: "quantum theory of electrons" } },

{ id: "radar", icon: "📡", name: "Radar", year: 1935, when: "1935", lane: "info",
  who: "Robert Watson-Watt and others in Britain, the US and Germany",
  text: "Radar bounced radio pulses off aircraft to find them. The wartime radar effort mass-produced pulse electronics and ultra-pure germanium and silicon detectors, expertise that led straight to the transistor and the first computer memories.",
  needs: { radio: "radio transmitters", vacuum_tube: "pulse electronics", crt: "the display screen" } },

{ id: "pcb", icon: "🟩", name: "Printed circuit board", year: 1936, when: "1936", lane: "make",
  who: "Paul Eisler, Austria and Britain",
  text: "Eisler etched copper foil stuck to an insulating board to make wiring without wires, first for a radio. Printed circuits went into wartime proximity fuzes, and every computer’s motherboard is one.",
  needs: { copper: "copper foil", bakelite: "an insulating board", lithography: "printing and etching techniques" } },

{ id: "turing", icon: "♟️", name: "Turing machine", year: 1936, when: "1936", lane: "compute",
  who: "Alan Turing (and Alonzo Church)",
  text: "To settle a puzzle in logic, Turing imagined a simple machine reading and writing symbols on an endless tape, and proved one “universal” machine could imitate any other, given the right instructions. That is the idea of the programmable, general-purpose computer.",
  needs: { boolean: "mathematical logic", algebra: "algorithms" } },

{ id: "shannon_switch", icon: "🎛️", name: "Logic in circuits", year: 1937, when: "1937", lane: "compute",
  who: "Claude Shannon (also Akira Nakashima, Japan)",
  text: "In his master’s thesis, Shannon showed that circuits of relays and switches could carry out Boole’s algebra, and therefore do arithmetic and logic. It turned digital circuit design from a craft into mathematics.",
  needs: { boolean: "Boolean algebra", relay: "relay circuits", telephone: "telephone exchanges full of relays" } },

{ id: "pn_junction", icon: "🌓", name: "p–n junction", year: 1940, when: "1940", lane: "elec",
  who: "Russell Ohl, Bell Labs",
  text: "Ohl found a silicon rod with a crack where impurities had separated: one side rich in electrons (n), the other short of them (p). Shine light on it and current flowed. The p–n junction is the building block of diodes, solar cells, LEDs and transistors.",
  needs: { crystal_detector: "silicon crystal research", band_theory: "semiconductor theory" } },

{ id: "z3", icon: "🧰", name: "Zuse Z3", year: 1941, when: "1941", lane: "compute",
  who: "Konrad Zuse, Berlin",
  text: "Working largely alone, Zuse built the Z3 from about 2,600 telephone relays: the first working programmable, fully automatic digital computer. It used binary floating-point arithmetic and read its program from punched film.",
  dead: "A dead end: the Z3 was destroyed in a 1943 air raid, and wartime isolation meant Zuse’s work barely influenced the computers built elsewhere.",
  needs: { relay: "telephone relays", binary: "binary arithmetic" } },

{ id: "freq_hopping", icon: "🎹", name: "Frequency hopping", year: 1942, when: "1942", lane: "info",
  who: "Hedy Lamarr & George Antheil",
  text: "Film star Hedy Lamarr and composer George Antheil patented a way to stop enemies jamming radio-guided torpedoes: hop between frequencies in a shared pattern, kept in sync like player-piano rolls. Spread-spectrum radio like this later went into Bluetooth and the first Wi-Fi standard.",
  needs: { radio: "radio control" } },

{ id: "colossus", icon: "🔐", name: "Colossus", year: 1944, when: "1944", lane: "compute",
  who: "Tommy Flowers and team, Bletchley Park",
  text: "Built to break German teleprinter codes, Colossus used about 1,600 vacuum tubes (2,400 in the Mark 2) and was the first programmable electronic digital computer. It was kept secret until the 1970s.",
  needs: { vacuum_tube: "electronic switching", flipflop: "electronic counters", telephone: "Flowers was a telephone engineer" } },

{ id: "mark1", icon: "🎓", name: "Harvard Mark I", year: 1944, when: "1944", lane: "compute",
  who: "Howard Aiken, Harvard; built by IBM",
  text: "Aiken, inspired by a fragment of Babbage’s engine he found at Harvard, proposed a giant calculator built from modern parts. The Mark I was 15 metres long, ran on relays and switches, and read its instructions from punched paper tape. Grace Hopper was one of its first programmers.",
  needs: { analytical: "Aiken was inspired by Babbage", relay: "electromechanical switches", hollerith: "IBM’s punched-card technology" } },

{ id: "eniac", icon: "🗄️", name: "ENIAC", year: 1945, when: "1945", lane: "compute",
  who: "J. Presper Eckert & John Mauchly, University of Pennsylvania",
  text: "ENIAC filled a large room, weighed 27 tonnes and used 17,468 vacuum tubes, but it did 5,000 additions a second and could be set up for any calculation. Its first programmers were six women, who configured it by plugging cables and setting switches.",
  needs: { vacuum_tube: "electronic switching", flipflop: "counters and registers", hollerith: "punched-card input and output" } },

{ id: "von_neumann", icon: "📋", name: "Stored-program design", year: 1945, when: "1945", lane: "compute",
  who: "John von Neumann, with Eckert, Mauchly and the ENIAC team",
  text: "The “First Draft of a Report on the EDVAC” described a computer that keeps its program in the same memory as its data, so programs can be loaded and changed like data. Almost every computer since follows this design.",
  needs: { turing: "the universal machine", eniac: "lessons from building ENIAC" } },

{ id: "transistor", icon: "⚡", name: "Transistor", year: 1947, when: "1947", lane: "elec",
  who: "John Bardeen, Walter Brattain & William Shockley, Bell Labs",
  text: "A sliver of germanium, two gold contacts and a spring: the first transistor amplified a signal with no vacuum, no glass and no hot filament. Smaller, cooler and more reliable than tubes, transistors (now billions per chip) are the switches every computer is made of.",
  needs: { germanium: "a germanium crystal", band_theory: "semiconductor theory", crystal_detector: "the point-contact idea", radar: "wartime work purifying crystals" } },

{ id: "williams", icon: "👾", name: "Williams tube memory", year: 1947, when: "1947", lane: "info",
  who: "Freddie Williams & Tom Kilburn, Manchester",
  text: "The Williams tube stored bits as tiny charged dots on the face of a cathode-ray tube, refreshed many times a second: the first random-access digital memory. It held the program of the Manchester Baby.",
  needs: { crt: "a cathode-ray tube", radar: "radar display know-how" } },

{ id: "assembly", icon: "📝", name: "Assembly language", year: 1947, when: "1947", lane: "compute",
  who: "Kathleen Booth, London",
  text: "Instead of writing raw binary, Kathleen Booth wrote short mnemonic codes that were translated into machine instructions: the first assembly language, and a first step toward computers that understand something closer to human language.",
  needs: { von_neumann: "programs stored in memory" } },

{ id: "baby", icon: "👶", name: "Manchester Baby", year: 1948, when: "21 June 1948", lane: "compute",
  who: "Freddie Williams, Tom Kilburn & Geoff Tootill, Manchester",
  text: "The first computer to run a program stored in its own electronic memory. Its first program, finding the highest factor of 2¹⁸, ran for 52 minutes. Every program you run today works this way.",
  needs: { von_neumann: "the stored-program design", williams: "Williams-tube memory", colossus: "Max Newman brought Colossus experience to Manchester", vacuum_tube: "electronic circuits" } },

{ id: "info_theory", icon: "🔣", name: "Information theory", year: 1948, when: "1948", lane: "compute",
  who: "Claude Shannon, Bell Labs",
  text: "Shannon defined information mathematically, measured it in bits (binary digits), and showed how much data any channel can carry without errors. Compression, error correction and every network protocol rest on this paper.",
  needs: { shannon_switch: "binary switching", telephone: "the problem of noisy phone lines" } },

{ id: "silicon_crystal", icon: "💠", name: "Ultra-pure crystals", year: 1950, when: "1950–1952", lane: "make",
  who: "Gordon Teal & John Little; William Pfann, Bell Labs",
  text: "Transistors need crystals with almost no impurities, and then exactly the right ones added on purpose. Teal grew single crystals by Czochralski’s method, and Pfann’s zone refining swept impurities out. Chip-grade silicon is among the purest materials humans make.",
  needs: { czochralski: "crystal pulling", germanium: "germanium first, silicon soon after", transistor: "a need for perfect crystals" } },

{ id: "compiler", icon: "🗣️", name: "Compiler", year: 1952, when: "1952", lane: "compute",
  who: "Grace Hopper",
  text: "Hopper’s A-0 system translated higher-level instructions into machine code automatically. People told her computers could only do arithmetic; she showed they could translate languages, leading to FORTRAN, COBOL and every programming language since.",
  needs: { assembly: "symbolic code", mark1: "Hopper learned programming on the Mark I" } },

{ id: "core_memory", icon: "🍩", name: "Magnetic-core memory", year: 1953, when: "1953", lane: "info",
  who: "Jay Forrester, MIT; An Wang",
  text: "Tiny magnetic rings threaded on a grid of wires each stored one bit and kept it even with the power off. Core memory was the main computer memory for about twenty years, until DRAM chips replaced it.",
  needs: { magnetic_rec: "bits stored as magnetism", williams: "the need for faster, more reliable memory" } },

{ id: "silicon_transistor", icon: "🌉", name: "Silicon transistor", year: 1954, when: "1954", lane: "elec",
  who: "Morris Tanenbaum, Bell Labs; Gordon Teal, Texas Instruments",
  text: "Germanium transistors failed when they got hot. In 1954 Bell Labs and Texas Instruments made transistors from silicon, which copes with heat. Silicon has ruled electronics ever since, hence “Silicon Valley.”",
  needs: { transistor: "the transistor", pn_junction: "p–n junctions", silicon_crystal: "pure silicon crystals" } },

{ id: "oxide_masking", icon: "🪞", name: "Silicon dioxide layer", year: 1955, when: "1955–1957", lane: "make",
  who: "Carl Frosch & Lincoln Derick, Bell Labs",
  text: "By accident, Frosch and Derick grew a thin glassy layer of silicon dioxide on silicon, and found it protected the surface and could be etched into a mask. This skin of glass made the planar process and the MOSFET possible.",
  needs: { silicon_crystal: "silicon wafers", glass: "silica, the stuff of glass" } },

{ id: "hdd", icon: "💽", name: "Hard disk drive", year: 1956, when: "1956", lane: "info",
  who: "IBM (RAMAC 350)",
  text: "IBM’s first disk drive stacked fifty 24-inch platters to hold 5 million characters (about 3.75 MB) in a cabinet the size of two refrigerators. Disks gave computers fast access to large stores of data, and they still hold most of the world’s data.",
  needs: { tape: "magnetic coatings", magnetic_rec: "read/write heads" } },

{ id: "fortran", icon: "🧑‍💻", name: "High-level language", year: 1957, when: "1957", lane: "compute",
  who: "John Backus and team, IBM (FORTRAN)",
  text: "FORTRAN let scientists write formulas much as they would on paper, and its compiler produced code almost as fast as hand-written machine code. Programming opened up to people who weren’t computer specialists.",
  needs: { compiler: "automatic translation", algebra: "formula notation" } },

{ id: "photolithography", icon: "🔦", name: "Photolithography", year: 1957, when: "1957", lane: "make",
  who: "Jay Lathrop & James Nall, US Army Diamond Ordnance Fuze Labs",
  text: "Lathrop and Nall used a microscope turned upside down and light-sensitive resist to print tiny patterns for transistors, and patented it as “photolithography.” Every chip since is made this way, with ever shorter wavelengths of light.",
  needs: { photography: "light-sensitive resist", lithography: "the printing idea (and the name)", lenses: "microscope optics" } },

{ id: "planar", icon: "🥞", name: "Planar process", year: 1959, when: "1959", lane: "make",
  who: "Jean Hoerni, Fairchild Semiconductor",
  text: "Hoerni built transistors flat in the surface of a wafer, protected by the oxide layer, instead of as raised mesas. Flat transistors could be wired together across the surface: the key to Noyce’s integrated circuit and to mass-produced chips.",
  needs: { oxide_masking: "the protective oxide", photolithography: "patterning", silicon_transistor: "silicon transistors" } },

{ id: "ic", icon: "🔳", name: "Integrated circuit", year: 1959, when: "1958–1959", lane: "elec",
  who: "Jack Kilby, Texas Instruments; Robert Noyce, Fairchild",
  text: "Kilby built a whole circuit from one sliver of germanium in 1958; months later Noyce showed how to make one in a single flat piece of silicon, wired by a printed metal layer. Whole circuits could now be printed at once: the microchip.",
  needs: { silicon_transistor: "silicon transistors", planar: "flat, printable transistors", photolithography: "printing patterns" } },

{ id: "mosfet", icon: "🚦", name: "MOSFET", year: 1959, when: "1959", lane: "elec",
  who: "Mohamed Atalla & Dawon Kahng, Bell Labs",
  text: "A transistor switched by a voltage through a thin layer of oxide: tiny, simple and frugal with power. The MOSFET is the most-manufactured device in history, about 13 sextillion made by 2018.",
  needs: { oxide_masking: "the gate oxide", silicon_transistor: "silicon transistors", band_theory: "field-effect theory" } },

{ id: "laser", icon: "🎯", name: "Laser", year: 1960, when: "1960", lane: "science",
  who: "Theodore Maiman, building on Charles Townes, Arthur Schawlow and Einstein",
  text: "Maiman’s ruby laser produced the first coherent beam of light, using Einstein’s idea of stimulated emission (1917). Lasers send internet traffic through optical fibre, and laser-made light patterns today’s most advanced chips.",
  needs: { quantum: "stimulated emission", lenses: "mirrors and optics" } },

{ id: "cleanroom", icon: "🥼", name: "Clean room", year: 1962, when: "1962", lane: "make",
  who: "Willis Whitfield, Sandia National Laboratories",
  text: "Whitfield’s design blew filtered air steadily down through the room and out through the floor, sweeping dust away and making rooms about 1,000 times cleaner. A single speck of dust can ruin a chip, so chip factories are among the cleanest places on Earth.",
  needs: { grid: "powerful electric fans" } },

{ id: "led", icon: "🔴", name: "LED", year: 1962, when: "1962", lane: "elec",
  who: "Nick Holonyak Jr., General Electric",
  text: "Holonyak made the first practical visible-light LED (red) from a semiconductor junction that glows when current flows. Blue LEDs arrived only in 1993, making white LEDs possible; they now light most laptop screens.",
  needs: { pn_junction: "a junction that emits light", quantum: "semiconductor physics" } },

{ id: "cmos", icon: "🍃", name: "CMOS", year: 1963, when: "1963", lane: "elec",
  who: "Frank Wanlass & Chih-Tang Sah, Fairchild",
  text: "Pairing two opposite kinds of MOSFET means almost no current flows except at the instant a switch changes state, cutting power use dramatically. Nearly every processor and memory chip today is CMOS, which is why a laptop doesn’t melt.",
  needs: { mosfet: "n- and p-type MOSFETs" } },

{ id: "ascii", icon: "🔠", name: "ASCII", year: 1963, when: "1963", lane: "info",
  who: "American Standards Association",
  text: "A standard 7-bit code gave every letter, digit and punctuation mark a number (“A” is 65), so different computers and teleprinters could understand each other. Today’s Unicode, with every script and emoji, begins with the ASCII table.",
  needs: { telegraph: "telegraph codes", alphabet: "letters to encode", binary: "binary numbers" } },

{ id: "sketchpad", icon: "✏️", name: "Computer graphics", year: 1963, when: "1963", lane: "compute",
  who: "Ivan Sutherland, MIT (Sketchpad)",
  text: "With a light pen on a screen, Sutherland’s Sketchpad let people draw shapes, move them and copy them: the first interactive graphics program, and the ancestor of drawing apps, CAD, windows and icons.",
  needs: { crt: "a screen to draw on", baby: "stored-program computers" } },

{ id: "mainframe", icon: "🏢", name: "Computers go mainstream", year: 1964, when: "1964", lane: "compute",
  who: "IBM System/360; DEC PDP-8 (1965)",
  text: "Transistor computers became products businesses could buy. IBM’s System/360 was a family of compatible machines, so software could move up as a company grew; DEC’s PDP-8 was small and cheap enough for a single lab. Their designs shaped computing for decades.",
  needs: { baby: "the stored-program computer", eniac: "Eckert & Mauchly went on to build UNIVAC", silicon_transistor: "reliable transistors", core_memory: "core memory", shannon_switch: "switching theory for logic design" } },

{ id: "mouse", icon: "🖱️", name: "Mouse", year: 1964, when: "1964", lane: "compute",
  who: "Douglas Engelbart & Bill English, SRI",
  text: "A wooden box on two wheels that moved a pointer on screen. Engelbart’s 1968 “Mother of All Demos” showed the mouse alongside windows, hypertext and video calls, decades before they were everyday things.",
  needs: { sketchpad: "interactive graphics" } },

{ id: "packet", icon: "📦", name: "Packet switching", year: 1964, when: "1964–1965", lane: "info",
  who: "Paul Baran (USA); Donald Davies (Britain)",
  text: "Chop messages into small packets that each find their own way through the network and are reassembled at the end. Baran wanted a network that could survive damage; Davies named the packet. It’s how the internet moves every byte.",
  needs: { telephone: "networks of switches", info_theory: "digital data" } },

{ id: "dram", icon: "🗂️", name: "DRAM memory", year: 1966, when: "1966", lane: "info",
  who: "Robert Dennard, IBM",
  text: "Dennard realised one transistor and one capacitor could store a bit, if the charge was topped up many times a second. Intel’s 1103 (1970) was the first DRAM chip sold; DRAM is still the working memory of every computer and phone.",
  needs: { mosfet: "one transistor per bit", leyden: "a capacitor holds the bit as charge", core_memory: "the memory it replaced" } },

{ id: "lcd", icon: "🟦", name: "LCD screen", year: 1968, when: "1968", lane: "elec",
  who: "George Heilmeier, RCA; later Schadt & Helfrich, James Fergason",
  text: "Heilmeier’s team showed that liquid crystals could make a flat electronic display; the twisted-nematic design (1970–71) made them practical. Driving each pixel with its own thin-film transistor turned LCDs into the flat screens on most laptops.",
  needs: { liquid_crystal: "liquid crystals", mosfet: "a transistor for each pixel" } },

{ id: "arpanet", icon: "🕸️", name: "ARPANET", year: 1969, when: "1969", lane: "info",
  who: "US ARPA, BBN, UCLA, SRI and others",
  text: "On 29 October 1969, UCLA sent the first message to SRI: “LO.” The system crashed before “LOGIN” was finished. ARPANET was the first large packet-switched network, and it grew into the internet.",
  needs: { packet: "packet switching", mainframe: "computers to connect" } },

{ id: "unix", icon: "🐧", name: "UNIX & C", year: 1969, when: "1969–1973", lane: "compute",
  who: "Ken Thompson & Dennis Ritchie, Bell Labs",
  text: "Thompson and Ritchie wrote a small, elegant operating system, then rewrote it in their new language, C, so it could move between machines. Linux, macOS, Android and iOS all descend from or imitate UNIX, and C is still everywhere.",
  needs: { fortran: "high-level languages", mainframe: "minicomputers to run on" } },

{ id: "fiber", icon: "🌠", name: "Optical fibre", year: 1970, when: "1970", lane: "info",
  who: "Charles Kao (theory, 1966); Corning Glass Works",
  text: "Kao calculated that sufficiently pure glass could carry light signals for kilometres; in 1970 Corning made it. Laser light in glass threads now carries almost all long-distance internet traffic, including under the oceans.",
  needs: { glass: "ultra-pure glass", laser: "a light source" } },

{ id: "microprocessor", icon: "🧩", name: "Microprocessor", year: 1971, when: "1971", lane: "elec",
  who: "Federico Faggin, Ted Hoff, Stanley Mazor & Masatoshi Shima, Intel",
  text: "The Intel 4004 put a whole processor (2,300 transistors) on a chip the size of a fingernail, first for a Japanese calculator. A modern laptop processor holds tens of billions of transistors, but it’s the same idea.",
  needs: { ic: "integrated circuits", mosfet: "MOS transistors", von_neumann: "the stored-program design" } },

{ id: "alto", icon: "🪟", name: "Graphical user interface", year: 1973, when: "1973", lane: "compute",
  who: "Xerox PARC (the Alto)",
  text: "Xerox’s Alto put windows, icons, menus and a mouse pointer on a bitmapped screen. Apple saw it in 1979; the Macintosh (1984) and Microsoft Windows brought the idea to everyone.",
  needs: { mouse: "the mouse", sketchpad: "interactive graphics" } },

{ id: "ethernet", icon: "🔗", name: "Ethernet", year: 1973, when: "1973", lane: "info",
  who: "Robert Metcalfe & David Boggs, Xerox PARC",
  text: "A way for many computers in a building to share one cable, taking turns and retrying after collisions. Ethernet still wires offices and data centres, and Wi-Fi was designed to behave like wireless Ethernet.",
  needs: { packet: "packets of data", radio: "inspired by Hawaii’s ALOHAnet radio network" } },

{ id: "tcpip", icon: "📨", name: "The internet (TCP/IP)", year: 1974, when: "1974–1983", lane: "info",
  who: "Vint Cerf & Bob Kahn",
  text: "TCP/IP let different networks join into one network of networks. On 1 January 1983 ARPANET switched over to it, often counted as the birthday of the internet.",
  needs: { arpanet: "a working packet network", ethernet: "local networks to join together" } },

{ id: "pc", icon: "🖥️", name: "Personal computer", year: 1975, when: "1975–1981", lane: "compute",
  who: "Altair 8800 (1975), Apple II (1977), IBM PC (1981)",
  text: "Microprocessors made computers cheap enough for one person. The Altair kit appeared in 1975, the Apple II (1977) came ready to use, and the IBM PC (1981) set the pattern most desktops still follow.",
  needs: { microprocessor: "a processor on a chip", dram: "cheap memory chips", mainframe: "decades of computer design", typewriter: "the QWERTY keyboard" } },

{ id: "flash", icon: "💳", name: "Flash memory", year: 1984, when: "1984", lane: "info",
  who: "Fujio Masuoka, Toshiba",
  text: "Masuoka invented memory chips that keep data with the power off and can be erased in a “flash”: NOR flash in 1984, NAND flash in 1987. NAND fills USB sticks, phones and the drive in a modern computer.",
  needs: { mosfet: "floating-gate transistors", ic: "chip manufacturing" } },

{ id: "www", icon: "🌐", name: "World Wide Web", year: 1989, when: "1989–1991", lane: "info",
  who: "Tim Berners-Lee, CERN",
  text: "Berners-Lee combined hypertext with the internet: pages with links, addresses (URLs), the HTTP protocol and the first browser. CERN made it free for anyone in 1993, and the web became how most people use the internet.",
  needs: { tcpip: "the internet", alto: "point-and-click computers", ascii: "standard text", fiber: "fast long-distance links (the first transatlantic fibre cable opened in 1988)" } },

{ id: "liion", icon: "🪫", name: "Lithium-ion battery", year: 1991, when: "1991", lane: "energy",
  who: "M. Stanley Whittingham, John Goodenough, Akira Yoshino; Sony",
  text: "Whittingham’s lithium battery (1970s), Goodenough’s cobalt-oxide cathode (1980) and Yoshino’s safer carbon anode (1985) added up to a light, rechargeable battery. Sony sold the first in 1991. It made laptops and phones possible, and won the 2019 Nobel Prize in Chemistry.",
  needs: { battery: "Volta’s cell, refined over 190 years", chemistry: "electrochemistry" } },

{ id: "ssd", icon: "💾", name: "Solid-state drive", year: 1991, when: "1991", lane: "info",
  who: "SanDisk (first flash drive for a laptop); later the whole industry",
  text: "A drive made only of flash chips, with no spinning disk: silent, tough and far faster. SSDs replaced hard disks in most laptops during the 2010s, which is why a modern computer starts in seconds.",
  needs: { flash: "flash chips", hdd: "the drive it replaced" } },

{ id: "wifi", icon: "📶", name: "Wi-Fi", year: 1997, when: "1997", lane: "info",
  who: "IEEE 802.11 committee (Vic Hayes); CSIRO, Australia",
  text: "The 802.11 standard let computers join a network by radio; faster versions from 1999 used techniques developed at Australia’s CSIRO. Most laptops reach the internet this way.",
  needs: { radio: "radio transmission", ethernet: "designed to act like wireless Ethernet", freq_hopping: "spread-spectrum radio" } },

{ id: "gpu", icon: "🎨", name: "Graphics processor (GPU)", year: 1999, when: "1999", lane: "elec",
  who: "NVIDIA (GeForce 256) and earlier graphics-chip makers",
  text: "Chips built to do many simple calculations at once, drawing 3D scenes pixel by pixel; Nvidia marketed its GeForce 256 as the first “GPU.” Modern GPUs have thousands of small cores and also run the AI models on today’s computers.",
  needs: { microprocessor: "processors on a chip", sketchpad: "computer graphics" } },

{ id: "euv", icon: "🟣", name: "EUV lithography", year: 2019, when: "2019", lane: "make",
  who: "ASML, Netherlands, with Zeiss optics",
  text: "The most advanced chips are patterned with extreme-ultraviolet light, made by hitting droplets of molten tin with a laser 50,000 times a second and bounced off the smoothest mirrors ever made. The machines cost over $150 million each and entered mass production in 2019.",
  needs: { photolithography: "printing with light", laser: "laser-made tin plasma", lenses: "precision optics", cleanroom: "ultra-clean factories" } },

{ id: "modern_cpu", icon: "🔲", name: "Modern processor", year: 2020, when: "2020s", lane: "elec",
  who: "Designed by Apple, AMD, Intel, Qualcomm and others; made by TSMC, Samsung and Intel",
  text: "Tens of billions of CMOS transistors with features just tens of atoms wide: several processor cores plus graphics and AI engines on one chip, switching billions of times a second. Making one takes hundreds of steps and several months.",
  needs: { microprocessor: "a processor on a chip", cmos: "low-power CMOS transistors", euv: "EUV patterning", silicon_crystal: "flawless silicon wafers", gpu: "graphics cores on the same chip" } },

{ id: "computer", icon: "💻", name: "Modern computer", year: 2025, when: "Today", lane: "compute",
  who: "You’re using one",
  text: "A laptop is where everything on this chart meets: a CMOS processor printed with EUV light on a pure silicon wafer, DRAM memory, a flash drive, an LED-lit LCD screen, a QWERTY keyboard, a lithium-ion battery, Wi-Fi, an operating system with roots in UNIX, and the web, all resting on 3.3 million years of earlier ideas.",
  needs: { modern_cpu: "the processor", dram: "working memory", ssd: "storage", lcd: "the screen", led: "the screen’s backlight", liion: "the battery", wifi: "wireless networking", www: "the web", unix: "operating-system roots", alto: "windows, icons and pointer", pc: "the personal computer itself", pcb: "the motherboard", grid: "power to charge it" } },

// ---------- materials, building and energy ----------
{ id: "cordage", icon: "🪢", name: "String & rope", year: -48000, when: "c. 50,000 years ago", lane: "make",
  who: "Neanderthals at Abri du Maras, France (oldest find)",
  text: "Twisting plant fibres together gave people string, nets, bags and lashings. The oldest piece yet found, made by Neanderthals in France, is about 50,000 years old.",
  needs: { stone_tools: "blades to strip fibres" } },

{ id: "brick", icon: "🧱", name: "Bricks", year: -9000, when: "c. 9000 BCE", lane: "make",
  who: "Early towns such as Jericho",
  text: "The first towns were built of sun-dried mud bricks; firing them in kilns later made them weatherproof. Standard building blocks are the start of all architecture.",
  needs: { agriculture: "settled villages", pottery: "shaping clay" } },

{ id: "weaving", icon: "🧶", name: "Weaving", year: -7000, when: "c. 7000 BCE", lane: "make",
  who: "Middle East (Nahal Hemar, Çatalhöyük)",
  text: "Interlacing threads over and under on a loom made cloth for clothes, sacks and sails. Patterns of over-and-under are a kind of code, and looms became the first machines programmed with punched cards.",
  needs: { cordage: "thread and yarn", agriculture: "flax grown for fibre" } },

{ id: "concrete", icon: "🏟️", name: "Roman concrete", year: -200, when: "c. 200 BCE", lane: "make",
  who: "Roman builders",
  text: "Romans mixed burnt lime, volcanic ash and rubble into a concrete strong enough for harbours and the Pantheon’s dome, still the largest unreinforced concrete dome after 1,900 years.",
  needs: { kiln: "burning limestone into lime", brick: "masonry building" } },

{ id: "coke_iron", icon: "⚫", name: "Iron smelted with coke", year: 1709, when: "1709", lane: "make",
  who: "Abraham Darby, Coalbrookdale, England",
  text: "Darby smelted iron with coke, baked coal, instead of scarce charcoal. Cheap iron in large amounts fed the steam engines, rails, bridges and machines of the Industrial Revolution.",
  needs: { iron: "iron smelting", fire: "burning coal" } },

{ id: "cement", icon: "🪣", name: "Portland cement", year: 1824, when: "1824", lane: "make",
  who: "Joseph Aspdin, England",
  text: "Aspdin patented a cement made by burning limestone and clay at high heat, named after Portland stone. Reliable cement made concrete the most-used building material on Earth.",
  needs: { concrete: "the idea of concrete", kiln: "high-temperature kilns", chemistry: "understanding of minerals" } },

{ id: "vulcanized_rubber", icon: "🥾", name: "Vulcanized rubber", year: 1839, when: "1839", lane: "make",
  who: "Charles Goodyear, USA",
  text: "Natural rubber turned sticky in heat and brittle in cold until Goodyear cooked it with sulphur. Tough, springy rubber became tyres, seals, hoses and the insulation on wires.",
  needs: { chemistry: "sulphur chemistry" } },

{ id: "steel", icon: "🏗️", name: "Cheap steel", year: 1856, when: "1856", lane: "make",
  who: "Henry Bessemer, Britain; William Kelly, USA",
  text: "Blowing air through molten iron burned out the extra carbon in minutes, turning brittle iron into strong steel cheaply. Steel built railways, ships, skyscrapers, cars and machines of every kind.",
  needs: { iron: "molten iron", coke_iron: "iron made in bulk", chemistry: "control of carbon" } },

{ id: "reinforced_concrete", icon: "🚧", name: "Reinforced concrete", year: 1867, when: "1867", lane: "make",
  who: "Joseph Monier, France",
  text: "Monier, a gardener making sturdier flower tubs, set iron mesh inside concrete. Steel bars carry the pulling forces concrete can’t, so reinforced concrete could span bridges and hold up tall buildings.",
  needs: { cement: "Portland cement", steel: "steel bars" } },

{ id: "aluminium", icon: "🥫", name: "Cheap aluminium", year: 1886, when: "1886", lane: "make",
  who: "Charles Hall, USA, and Paul Héroult, France",
  text: "Aluminium was once pricier than silver; Hall and Héroult independently found how to extract it with electricity, and its price collapsed. Light, strong aluminium made aircraft possible: the Wright brothers’ engine block was cast from it.",
  needs: { chemistry: "electrochemistry", dynamo: "huge electric currents" } },

{ id: "safety_glass", icon: "🛡️", name: "Safety glass", year: 1903, when: "1903", lane: "make",
  who: "Édouard Bénédictus, France",
  text: "Bénédictus dropped a glass flask that had been coated inside with celluloid, and it cracked without shattering. Laminated safety glass became the car windscreen.",
  needs: { glass: "glass", chemistry: "celluloid, an early plastic" } },

{ id: "haber_bosch", icon: "🌱", name: "Artificial fertilizer", year: 1913, when: "1909–1913", lane: "life",
  who: "Fritz Haber and Carl Bosch, Germany",
  text: "Haber found how to pull nitrogen out of the air to make ammonia; Bosch scaled it up into giant factories. Fertilizer made this way now helps feed about half of the people on Earth.",
  needs: { chemistry: "the chemistry of nitrogen", steel: "high-pressure steel reactors", agriculture: "fields to feed" } },

{ id: "waterwheel", icon: "💧", name: "Water wheel", year: -250, when: "c. 250 BCE", lane: "energy",
  who: "Greek engineers (Philo of Byzantium)",
  text: "A wheel turned by flowing water drove millstones and, later, saws, bellows and hammers. Water power ran the first factories, and its descendant, the turbine, spins the generators in every dam.",
  needs: { wheel: "the wheel", gears: "gears to turn the millstone" } },

{ id: "windmill", icon: "🍞", name: "Windmill", year: 900, when: "c. 900 CE", lane: "energy",
  who: "Persia; post mills in Europe from about 1180",
  text: "Persian millers set sails on a shaft to grind grain with the wind; Europe’s post mills followed in the 1100s. Turning wind into rotation leads straight to today’s wind turbines.",
  needs: { gears: "gearing to the millstones", sail: "sails to catch the wind" } },

{ id: "feedback_control", icon: "♻️", name: "Feedback control", year: 1788, when: "1788", lane: "machine",
  who: "James Watt (centrifugal governor)",
  text: "Watt’s governor used spinning weights to throttle a steam engine automatically whenever it sped up. Machines that measure their own output and correct themselves are the basis of thermostats, autopilots and robots.",
  needs: { steam: "steam engines to regulate", gears: "the mechanism" } },

{ id: "thermodynamics", icon: "🌡️", name: "Thermodynamics", year: 1824, when: "1824–1850", lane: "science",
  who: "Sadi Carnot; later Rudolf Clausius and Lord Kelvin",
  text: "Carnot asked how much work any engine can possibly get from heat; Clausius and Kelvin turned his answer into the laws of energy and entropy. They explain every engine, fridge and power station.",
  needs: { steam: "steam engines to explain", calculus: "mathematics" } },

{ id: "motor", icon: "🔁", name: "Electric motor", year: 1834, when: "1834", lane: "energy",
  who: "Moritz Jacobi; Thomas Davenport (after Faraday’s 1821 demonstration)",
  text: "Faraday made a wire spin around a magnet in 1821; by 1834 Jacobi and Davenport had motors doing real work. Electric motors now turn everything from fans and fridges to hard disks and electric cars.",
  needs: { electromagnet: "spinning electromagnets", battery: "current to drive it" } },

{ id: "oil_well", icon: "🛢️", name: "Oil wells & refining", year: 1859, when: "1859", lane: "energy",
  who: "Edwin Drake, Pennsylvania (earlier wells in China and Baku)",
  text: "Drake’s well in Titusville started the modern oil industry; refineries distilled the crude into kerosene for lamps and later petrol and diesel. Oil also became the raw material for most plastics.",
  needs: { steam: "steam-driven drilling", iron: "iron pipe", chemistry: "distillation" } },

{ id: "combustion_engine", icon: "🛠️", name: "Combustion engine", year: 1876, when: "1876", lane: "energy",
  who: "Nicolaus Otto (four-stroke), after Étienne Lenoir (1860)",
  text: "Otto’s four-stroke engine burned its fuel inside the cylinder (suck, squeeze, bang, blow), making a light and powerful engine. Daimler and Maybach soon made one run on petrol at high speed, small enough for vehicles.",
  needs: { steam: "piston engine design", lathe: "precision cylinders", thermodynamics: "the science of heat engines" } },

{ id: "hydroelectric", icon: "🌊", name: "Hydroelectric power", year: 1882, when: "1882", lane: "energy",
  who: "Appleton, Wisconsin (1882); Niagara Falls (1895)",
  text: "Falling water spun a turbine connected to a dynamo, making electricity with no fuel at all. Hydropower is still the world’s largest source of renewable electricity.",
  needs: { waterwheel: "water-driven wheels", dynamo: "a generator" } },

{ id: "turbine", icon: "🎡", name: "Steam turbine", year: 1884, when: "1884", lane: "energy",
  who: "Charles Parsons, England",
  text: "Instead of pistons, Parsons let steam spin rows of blades at high speed. Turbines are far more efficient; they still generate most of the world’s electricity, and they gave engineers the idea for the jet engine.",
  needs: { steam: "steam power", dynamo: "generators to drive", lathe: "precision blades" } },

{ id: "wind_turbine", icon: "🌬️", name: "Wind turbine", year: 1887, when: "1887", lane: "energy",
  who: "James Blyth, Scotland; modern designs from Denmark in the 1980s",
  text: "Blyth lit his holiday cottage with a wind-powered generator in 1887. Today’s turbines, with blades longer than a jumbo jet’s wings, are one of the cheapest ways to make electricity.",
  needs: { windmill: "wind-driven blades", dynamo: "a generator" } },

{ id: "radioactivity", icon: "🌟", name: "Radioactivity", year: 1896, when: "1896", lane: "science",
  who: "Henri Becquerel; Marie and Pierre Curie",
  text: "Becquerel found that uranium salts fogged photographic plates in the dark; Marie Curie named the effect and discovered polonium and radium. Atoms, it turned out, could change and release energy.",
  needs: { photography: "photographic plates", chemistry: "isolating elements" } },

{ id: "photoelectric", icon: "🌤️", name: "Photoelectric effect", year: 1905, when: "1905", lane: "science",
  who: "Albert Einstein (after Heinrich Hertz, 1887)",
  text: "Light knocks electrons out of metal, but only if each packet of light carries enough energy; Einstein’s explanation won his Nobel Prize. It’s how solar cells, camera sensors and early TV cameras work.",
  needs: { quantum: "light comes in packets", electron: "the electron" } },

{ id: "relativity", icon: "🌌", name: "Relativity", year: 1905, when: "1905–1915", lane: "science",
  who: "Albert Einstein",
  text: "Einstein showed that time and space stretch with speed and gravity, and that mass is a form of energy (E = mc²). GPS satellites must correct their clocks for both effects, or your position would drift by kilometres a day.",
  needs: { maxwell: "the speed of light", newton: "Newton’s mechanics" } },

{ id: "nucleus", icon: "🟠", name: "The atomic nucleus", year: 1911, when: "1911", lane: "science",
  who: "Ernest Rutherford, Manchester",
  text: "Firing alpha particles at gold foil, Rutherford saw a few bounce straight back: almost all of an atom’s mass sits in a tiny nucleus. Nuclear physics, and nuclear power, start here.",
  needs: { radioactivity: "alpha particles", electron: "the atom’s electrons" } },

{ id: "fission", icon: "💥", name: "Nuclear fission", year: 1938, when: "1938", lane: "science",
  who: "Otto Hahn and Fritz Strassmann; explained by Lise Meitner and Otto Frisch",
  text: "Neutrons split uranium atoms into lighter ones, releasing enormous energy, as Meitner and Frisch explained with E = mc². A kilogram of uranium can release as much energy as burning thousands of tonnes of coal.",
  needs: { nucleus: "the nucleus", relativity: "E = mc²", chemistry: "identifying the products" } },

{ id: "reactor", icon: "☢️", name: "Nuclear reactor", year: 1942, when: "1942", lane: "energy",
  who: "Enrico Fermi and team, Chicago Pile-1",
  text: "Under a stadium stand in Chicago, Fermi’s stack of graphite and uranium ran the first controlled chain reaction. Rods that soak up neutrons keep the reaction steady.",
  needs: { fission: "a chain reaction" } },

{ id: "solar_cell", icon: "☀️", name: "Solar panel", year: 1954, when: "1954", lane: "energy",
  who: "Daryl Chapin, Calvin Fuller and Gerald Pearson, Bell Labs",
  text: "Bell Labs made the first practical silicon solar cell, turning about 6% of sunlight into electricity; it soon powered satellites. Panels now convert over 20%, and solar is the cheapest new electricity in much of the world.",
  needs: { pn_junction: "a p–n junction", silicon_crystal: "pure silicon", photoelectric: "light freeing electrons" } },

{ id: "nuclear_power", icon: "⚛️", name: "Nuclear power plant", year: 1954, when: "1954", lane: "energy",
  who: "Obninsk, USSR (1954); Calder Hall, UK (1956)",
  text: "A reactor’s heat boils water, and the steam spins a turbine and generator: the same machinery as a coal plant, but with no smoke. Nuclear plants make about a tenth of the world’s electricity.",
  needs: { reactor: "a controlled chain reaction", turbine: "steam turbines", grid: "a grid to feed" } },

// ---------- transport, flight and space ----------
{ id: "boat", icon: "🛶", name: "Boats", year: -8000, when: "c. 8000 BCE", lane: "machine",
  who: "Pesse, Netherlands (oldest surviving canoe)",
  text: "The Pesse canoe, hollowed from a pine log, is the oldest boat yet found, though people had crossed the sea to Australia over 50,000 years ago. Boats carried people, trade and ideas around the world.",
  needs: { stone_tools: "tools to hollow logs", fire: "burning out the trunk" } },

{ id: "sail", icon: "⛵", name: "Sails", year: -3500, when: "c. 3500 BCE", lane: "machine",
  who: "Egypt and Mesopotamia",
  text: "Sails let boats travel by wind instead of muscle; Egyptian pots from about 3500 BCE show sailing boats on the Nile. Catching the wind with cloth led to ocean voyages, and to windmills.",
  needs: { boat: "boats", weaving: "woven cloth" } },

{ id: "kite", icon: "🪁", name: "Kite", year: -400, when: "c. 400 BCE", lane: "machine",
  who: "China (traditionally Mozi and Lu Ban)",
  text: "Chinese makers flew kites of silk and bamboo for signalling and for fun. A kite shows that a tilted surface in moving air is lifted, the principle of the wing.",
  needs: { sticks: "a light frame", weaving: "silk cloth" } },

{ id: "gunpowder", icon: "🎆", name: "Gunpowder", year: 850, when: "c. 850 CE", lane: "science",
  who: "Chinese alchemists",
  text: "Searching for an elixir of life, Chinese alchemists mixed saltpetre, sulphur and charcoal and got a powder that burned explosively. It powered fireworks, then rockets, and later mining and road-building.",
  needs: { fire: "charcoal and flame" } },

{ id: "rocket", icon: "🧨", name: "Rockets", year: 1232, when: "c. 1232", lane: "machine",
  who: "Song dynasty China",
  text: "Chinese engineers packed gunpowder into tubes to make “fire arrows” that pushed themselves through the air; they are recorded at the siege of Kaifeng in 1232. A rocket carries everything it needs to fly, so it can work even in space.",
  needs: { gunpowder: "propellant", paper: "paper and bamboo tubes" } },

{ id: "copernicus", icon: "🪐", name: "Sun-centred universe", year: 1543, when: "1543", lane: "science",
  who: "Nicolaus Copernicus",
  text: "Copernicus put the Sun, not the Earth, at the centre of the planets’ orbits. Kepler and Galileo built on it, and Newton explained why it works.",
  needs: { euclid: "Greek geometry and astronomy", printing: "a printed book" } },

{ id: "telescope", icon: "🔭", name: "Telescope", year: 1608, when: "1608", lane: "science",
  who: "Hans Lipperhey; Galileo Galilei (1609)",
  text: "A Dutch spectacle-maker patented a tube with two lenses that made distant things look near; Galileo turned it to the sky and saw the moons of Jupiter. Modern astronomy began with it.",
  needs: { lenses: "ground lenses" } },

{ id: "newton", icon: "🍎", name: "Laws of motion & gravity", year: 1687, when: "1687", lane: "science",
  who: "Isaac Newton (Principia)",
  text: "Newton’s Principia explained a falling apple and an orbiting planet with the same few laws. Every rocket trajectory and satellite orbit is still worked out with them.",
  needs: { calculus: "his new mathematics", copernicus: "the Sun-centred system", telescope: "Galileo’s and Kepler’s astronomy" } },

{ id: "bernoulli", icon: "🫧", name: "Fluid dynamics", year: 1738, when: "1738", lane: "science",
  who: "Daniel Bernoulli; Leonhard Euler",
  text: "Bernoulli showed that faster-moving fluid has lower pressure, and Euler wrote down the equations of flowing fluids. Together they explain flow in pipes, the shape of propellers and much of the lift on a wing.",
  needs: { calculus: "the mathematics of change", newton: "laws of motion" } },

{ id: "hot_air_balloon", icon: "🎈", name: "Hot-air balloon", year: 1783, when: "1783", lane: "machine",
  who: "Joseph-Michel and Jacques-Étienne Montgolfier",
  text: "The Montgolfier brothers’ paper-lined balloon carried the first people aloft over Paris in November 1783. Human flight was suddenly real, though balloons could only drift with the wind.",
  needs: { paper: "paper lining", weaving: "fabric", fire: "hot air" } },

{ id: "locomotive", icon: "🚂", name: "Steam locomotive", year: 1804, when: "1804", lane: "machine",
  who: "Richard Trevithick; George and Robert Stephenson (Rocket, 1829)",
  text: "Trevithick put a high-pressure steam engine on wheels running on iron rails; Stephenson’s Rocket (1829) proved locomotives could beat horses. Railways shrank countries and moved goods in bulk.",
  needs: { steam: "high-pressure steam", coke_iron: "iron rails", wheel: "wheels" } },

{ id: "draisine", icon: "🛴", name: "Running machine", year: 1817, when: "1817", lane: "machine",
  who: "Karl Drais, Mannheim",
  text: "Drais’s two-wheeled running machine had no pedals: riders pushed along with their feet. It proved people could balance on two wheels in a line, the key idea of the bicycle.",
  needs: { wheel: "wheels", iron: "iron fittings" } },

{ id: "glider", icon: "🦅", name: "Glider", year: 1853, when: "1853–1896", lane: "machine",
  who: "George Cayley; Otto Lilienthal",
  text: "Cayley worked out the fixed-wing aeroplane on paper and flew a glider with a man aboard in 1853; Lilienthal made about 2,000 glides in the 1890s and published his data. The Wright brothers studied it closely.",
  needs: { kite: "lifting surfaces", bernoulli: "the science of airflow" } },

{ id: "bicycle", icon: "🚲", name: "Bicycle", year: 1885, when: "1885", lane: "machine",
  who: "John Kemp Starley, Coventry (Rover safety bicycle)",
  text: "After pedal velocipedes and tall penny-farthings, Starley’s Rover had two equal wheels and a chain to the back wheel: the shape of nearly every bicycle since. Bicycle makers went on to build cars and aircraft.",
  needs: { draisine: "balancing on two wheels", steel: "light steel tubes and chains", gears: "chain and sprockets" } },

{ id: "car", icon: "🚗", name: "Motor car", year: 1886, when: "1886", lane: "machine",
  who: "Carl Benz (Patent-Motorwagen); Bertha Benz",
  text: "Benz’s three-wheeled Motorwagen was the first practical car powered by a petrol engine. In 1888 Bertha Benz drove it 106 km to her mother’s house, buying fuel at a pharmacy on the way.",
  needs: { combustion_engine: "a petrol engine", oil_well: "petrol from refineries", bicycle: "spoked wheels and chain drive", steel: "a steel frame" } },

{ id: "pneumatic_tire", icon: "🛞", name: "Air-filled tyre", year: 1888, when: "1888", lane: "machine",
  who: "John Boyd Dunlop, Belfast (after Robert Thomson, 1846)",
  text: "Dunlop made an air-filled rubber tyre for his son’s tricycle to smooth out bumpy roads. Pneumatic tyres made cycling comfortable and fast cars possible.",
  needs: { vulcanized_rubber: "tough rubber", bicycle: "bicycles to ride on" } },

{ id: "airplane", icon: "🛩️", name: "Airplane", year: 1903, when: "1903", lane: "machine",
  who: "Orville and Wilbur Wright, Kitty Hawk",
  text: "On 17 December 1903 the Wright Flyer made the first controlled, powered flight: 12 seconds and 37 metres. The bicycle-makers’ key idea was control, twisting the wings to steer, plus a light aluminium engine built in their shop.",
  needs: { glider: "glider experiments", combustion_engine: "a light petrol engine", aluminium: "the engine block", bicycle: "chains, sprockets and bike-shop skills" } },

{ id: "assembly_line", icon: "🔧", name: "Moving assembly line", year: 1913, when: "1913", lane: "machine",
  who: "Henry Ford, Highland Park, Michigan",
  text: "Ford brought the cars to the workers on a moving line, cutting the time to build a Model T from about 12 hours to 90 minutes. Mass production made cars, and later almost everything, affordable.",
  needs: { car: "the car", lathe: "interchangeable parts", motor: "powered conveyors" } },

{ id: "liquid_rocket", icon: "⛽", name: "Liquid-fuel rocket", year: 1926, when: "1926", lane: "machine",
  who: "Robert Goddard, Massachusetts",
  text: "Goddard’s first liquid-fuel rocket, burning petrol and liquid oxygen, flew for 2.5 seconds and rose 12 metres. Liquid fuels give far more power and control than gunpowder, and every big space rocket uses them.",
  needs: { rocket: "the rocket idea", newton: "Newton’s third law", oil_well: "petrol fuel", steel: "a strong combustion chamber" } },

{ id: "jet_engine", icon: "🌪️", name: "Jet engine", year: 1937, when: "1937–1939", lane: "machine",
  who: "Frank Whittle, Britain; Hans von Ohain, Germany",
  text: "A turbine-driven compressor squeezes air, fuel burns in it, and the hot blast both spins the turbine and pushes the plane. Whittle ran his engine in 1937, and von Ohain’s flew in 1939.",
  needs: { turbine: "turbine blades", combustion_engine: "burning fuel for power", airplane: "aircraft to power" } },

{ id: "jet_airliner", icon: "✈️", name: "Jet airliner", year: 1952, when: "1952", lane: "machine",
  who: "de Havilland Comet (1952); Boeing 707 (1958)",
  text: "The Comet was the first jet airliner; after early crashes taught engineers about metal fatigue, the Boeing 707 made jet travel routine. Journeys that took days by ship now take hours.",
  needs: { jet_engine: "jet engines", aluminium: "light airframes", radar: "air traffic control" } },

{ id: "atomic_clock", icon: "⏱️", name: "Atomic clock", year: 1955, when: "1955", lane: "science",
  who: "Louis Essen and Jack Parry, National Physical Laboratory, UK",
  text: "Caesium atoms vibrate at an exact frequency, and Essen and Parry built the first clock that counts them. Since 1967 the second itself has been defined by caesium, and atomic clocks in satellites make GPS work.",
  needs: { quantum: "atomic energy levels", clock: "keeping time", radio: "microwave electronics" } },

{ id: "satellite", icon: "🛰️", name: "Satellite", year: 1957, when: "1957", lane: "machine",
  who: "Soviet Union (Sputnik 1)",
  text: "Sputnik 1, a 58 cm metal ball with four antennas, circled the Earth every 96 minutes, beeping on the radio. It started the space age; thousands of satellites now relay calls, TV, weather and positions.",
  needs: { liquid_rocket: "a powerful rocket", radio: "a radio transmitter", newton: "orbital mechanics" } },

{ id: "seatbelt", icon: "🦺", name: "Three-point seat belt", year: 1959, when: "1959", lane: "machine",
  who: "Nils Bohlin, Volvo",
  text: "Bohlin’s belt across the hips and chest spread crash forces safely, and Volvo gave the patent away for free. It is estimated to have saved more than a million lives.",
  needs: { car: "cars", steel: "steel buckles" } },

{ id: "bullet_train", icon: "🚄", name: "High-speed train", year: 1964, when: "1964", lane: "machine",
  who: "Japanese National Railways (Shinkansen)",
  text: "Japan’s Shinkansen opened for the Tokyo Olympics at 210 km/h, driven by electric motors along dedicated tracks. High-speed rail now links cities across Asia and Europe.",
  needs: { locomotive: "railways", motor: "electric traction motors", grid: "power from overhead lines", steel: "precision rails" } },

{ id: "moon_landing", icon: "🌕", name: "Moon landing", year: 1969, when: "1969", lane: "machine",
  who: "NASA Apollo 11: Neil Armstrong, Buzz Aldrin, Michael Collins",
  text: "Apollo 11 landed on the Moon on 20 July 1969. The Saturn V rocket did the lifting, and a guidance computer built from early integrated circuits helped steer the lander down.",
  needs: { satellite: "the space race", liquid_rocket: "the Saturn V", ic: "the Apollo Guidance Computer’s chips", radio: "talking to Earth" } },

{ id: "gps", icon: "📍", name: "GPS", year: 1978, when: "1978–1995", lane: "info",
  who: "US Department of Defense; Bradford Parkinson and team",
  text: "A receiver listens to time signals from at least four satellites and works out where it is to within metres. The first satellite launched in 1978 and the system was complete in 1995; anyone can use it free.",
  needs: { satellite: "satellites", atomic_clock: "ultra-precise clocks", relativity: "clock corrections", microprocessor: "receivers that calculate position" } },

{ id: "electric_car", icon: "🚘", name: "Electric car", year: 2008, when: "2008", lane: "machine",
  who: "Tesla Roadster (2008), Nissan Leaf (2010) and many others",
  text: "Electric cars existed around 1900 but lost out to petrol; lithium-ion batteries brought them back with a useful range. The Tesla Roadster ran on thousands of laptop-style cells, and today millions of electric cars are sold every year.",
  needs: { liion: "lithium-ion cells", motor: "electric motors", car: "the car", microprocessor: "battery management" } },

{ id: "reusable_rocket", icon: "🚀", name: "Reusable rocket", year: 2015, when: "2015", lane: "machine",
  who: "SpaceX (Falcon 9); Blue Origin",
  text: "In December 2015 a Falcon 9 booster sent satellites to orbit and then landed upright back on Earth. Reusing boosters slashed the cost of reaching space; flight computers steer each landing using GPS and throttled engines.",
  needs: { liquid_rocket: "liquid-fuel engines", gps: "precise positioning", microprocessor: "flight computers" } },

{ id: "modern_car", icon: "🚙", name: "Modern car", year: 2025, when: "Today", lane: "machine",
  who: "Built by the tens of millions every year",
  text: "Today’s car is a computer on wheels: dozens of chips run the engine, brakes and airbags, GPS finds the way, safety glass and seat belts protect, and more and more cars run on lithium-ion batteries.",
  needs: { assembly_line: "mass production", pneumatic_tire: "tyres", seatbelt: "seat belts", safety_glass: "laminated windscreens", microprocessor: "engine and brake computers", gps: "navigation", liion: "hybrid and electric drive", steel: "the body" } },

// ---------- media, phones, games and AI ----------
{ id: "flute", icon: "🎼", name: "Musical instruments", year: -38000, when: "c. 40,000 years ago", lane: "info",
  who: "Hohle Fels and Geißenklösterle caves, Germany",
  text: "Flutes carved from bird bone and mammoth ivory are among the oldest instruments ever found. Music is as old as art, and its instruments became ever more precise machines.",
  needs: { stone_tools: "carving tools" } },

{ id: "fourier", icon: "📊", name: "Fourier analysis", year: 1822, when: "1822", lane: "compute",
  who: "Joseph Fourier",
  text: "Fourier showed that any wave, however complicated, is a sum of simple sine waves. Splitting signals into frequencies is how MP3s, JPEGs, MRI scanners and Wi-Fi work.",
  needs: { calculus: "calculus" } },

{ id: "phonograph", icon: "🎵", name: "Sound recording", year: 1877, when: "1877", lane: "info",
  who: "Thomas Edison (phonograph); Emile Berliner (flat disc, 1887)",
  text: "Edison recited “Mary had a little lamb” into a horn, cut the vibrations as a groove in tinfoil, and played it back. For the first time sound could be stored, and the music industry was born.",
  needs: { telephone: "the vibrating diaphragm from telephone work" } },

{ id: "film", icon: "🎬", name: "Movies", year: 1895, when: "1895", lane: "info",
  who: "Auguste and Louis Lumière (after Edison’s Kinetoscope, 1891)",
  text: "The Lumière brothers’ Cinématographe filmed, printed and projected moving pictures for a paying audience in Paris. Flexible celluloid film and a clockwork claw that holds each frame still for an instant made it work.",
  needs: { photography: "photography", clock: "intermittent clockwork", chemistry: "celluloid film" } },

{ id: "tv", icon: "📺", name: "Television", year: 1925, when: "1925–1927", lane: "info",
  who: "John Logie Baird (mechanical); Philo Farnsworth (electronic)",
  text: "Baird sent moving pictures using spinning discs; Farnsworth’s all-electronic camera tube scanned images with a beam of electrons. By the 1950s a television sat in most homes.",
  needs: { radio: "broadcasting", crt: "the picture tube", photoelectric: "light-sensitive camera tubes" } },

{ id: "loudspeaker", icon: "🔊", name: "Loudspeaker", year: 1925, when: "1925", lane: "elec",
  who: "Chester Rice and Edward Kellogg, General Electric",
  text: "Their moving-coil speaker pushed a paper cone with an electromagnet driven by a tube amplifier. Almost every speaker and headphone still works the same way.",
  needs: { electromagnet: "the voice coil", vacuum_tube: "an amplifier", paper: "the cone" } },

{ id: "electric_guitar", icon: "🎸", name: "Electric guitar", year: 1932, when: "1932", lane: "info",
  who: "George Beauchamp and Adolph Rickenbacker; later Leo Fender and Les Paul",
  text: "A magnet-and-coil pickup turns string vibrations into an electric signal, which an amplifier makes loud. The “Frying Pan” lap steel came first; solid-body guitars of the 1950s powered rock and roll.",
  needs: { flute: "musical instruments", electromagnet: "the pickup", loudspeaker: "the amplifier and speaker" } },

{ id: "robot", icon: "🦾", name: "Industrial robot", year: 1961, when: "1961", lane: "machine",
  who: "George Devol and Joseph Engelberger (Unimate), at General Motors",
  text: "Unimate, a hydraulic arm following steps stored on a magnetic drum, began lifting hot die-cast parts in a car factory. Robots now build cars, pack warehouses and assist surgeons.",
  needs: { feedback_control: "self-correcting control", magnetic_rec: "a program stored magnetically", transistor: "control electronics" } },

{ id: "video_game", icon: "🕹️", name: "Video game", year: 1962, when: "1962", lane: "compute",
  who: "Steve Russell and friends, MIT (Spacewar!)",
  text: "Spacewar!, two spaceships duelling around a star on a PDP-1 computer screen, spread to computer labs everywhere. Earlier experiments existed, but this was the first game to catch on.",
  needs: { baby: "stored-program computers", crt: "a screen" } },

{ id: "touchscreen", icon: "👆", name: "Touchscreen", year: 1965, when: "1965", lane: "elec",
  who: "E. A. Johnson, Britain; later CERN (1973) and multi-touch research",
  text: "Johnson described a screen that senses a finger by the tiny change in electric charge it causes: the capacitive touchscreen. Multi-touch versions became the way we use phones and tablets.",
  needs: { crt: "a screen", ic: "sensing electronics", leyden: "capacitance" } },

{ id: "ccd", icon: "🎞️", name: "Digital image sensor", year: 1969, when: "1969", lane: "elec",
  who: "Willard Boyle and George Smith, Bell Labs (the CCD)",
  text: "Boyle and Smith sketched the charge-coupled device in about an hour: a chip that collects the electrons light frees in a grid of pixels and reads them out. It replaced film in cameras and telescopes and won the 2009 Nobel Prize.",
  needs: { mosfet: "MOS capacitors", photoelectric: "light freeing electrons" } },

{ id: "game_console", icon: "🎮", name: "Game console", year: 1972, when: "1972", lane: "compute",
  who: "Ralph Baer (Magnavox Odyssey); Atari (Pong)",
  text: "Baer’s “Brown Box” became the Odyssey, the first home console, played on an ordinary TV; Atari’s Pong arrived the same year. Microprocessor consoles like the Atari 2600 (1977) turned games into a giant industry.",
  needs: { video_game: "computer games", tv: "a TV to play on", transistor: "cheap electronics" } },

{ id: "mobile_phone", icon: "📞", name: "Mobile phone", year: 1973, when: "1973", lane: "info",
  who: "Martin Cooper, Motorola",
  text: "Cooper made the first handheld mobile phone call on a New York street in 1973, using a 1.1 kg prototype. It took transistors, chips and batteries small enough to carry a radio station in one hand.",
  needs: { radio: "two-way radio", ic: "integrated circuits", battery: "a battery", telephone: "the telephone network" } },

{ id: "digital_camera", icon: "📸", name: "Digital camera", year: 1975, when: "1975", lane: "info",
  who: "Steven Sasson, Kodak",
  text: "Sasson’s toaster-sized prototype took 23 seconds to record a 0.01-megapixel black-and-white picture onto cassette tape. Kodak shelved it; digital photography later wiped out film.",
  needs: { ccd: "a CCD sensor", tape: "cassette storage", photography: "camera optics" } },

{ id: "cell_network", icon: "🗼", name: "Cellular network", year: 1979, when: "1979", lane: "info",
  who: "NTT, Tokyo (first network); Bell Labs (the idea, 1947)",
  text: "Dividing a city into small “cells”, each with its own tower, lets the same radio frequencies be reused and calls hand over as you move. Japan switched on the first cellular network in 1979.",
  needs: { radio: "radio", mobile_phone: "phones to connect", mainframe: "computerised switching" } },

{ id: "printer_3d", icon: "🖨️", name: "3D printer", year: 1984, when: "1984", lane: "make",
  who: "Chuck Hull (stereolithography)",
  text: "Hull used ultraviolet light to harden liquid plastic one thin layer at a time, building solid objects straight from a computer design. 3D printers now make prototypes, implants and rocket parts.",
  needs: { laser: "an ultraviolet laser", bakelite: "plastics", sketchpad: "computer-aided design", pc: "computers to drive it" } },

{ id: "arm_chip", icon: "💪", name: "Low-power processor (ARM)", year: 1985, when: "1985", lane: "compute",
  who: "Sophie Wilson and Steve Furber, Acorn Computers",
  text: "Acorn’s small team designed a simple, efficient processor for a home computer; it used so little power that it once ran on leakage current alone. ARM designs now power almost every smartphone.",
  needs: { microprocessor: "the microprocessor" } },

{ id: "backprop", icon: "↩️", name: "Backpropagation", year: 1986, when: "1986", lane: "compute",
  who: "David Rumelhart, Geoffrey Hinton and Ronald Williams (earlier work by Seppo Linnainmaa and Paul Werbos)",
  text: "Backpropagation uses calculus to work out how much each connection in a many-layered network contributed to an error, then nudges them all to do better. Nearly all modern AI learns this way.",
  needs: { perceptron: "neural networks", calculus: "derivatives" } },

{ id: "cmos_sensor", icon: "🤳", name: "Camera on a chip", year: 1993, when: "1993", lane: "elec",
  who: "Eric Fossum, NASA Jet Propulsion Laboratory",
  text: "Fossum’s CMOS image sensor put light-sensing pixels and processing circuits on one cheap, low-power chip. Nearly every phone camera uses one.",
  needs: { ccd: "image sensors", cmos: "CMOS chips" } },

{ id: "mp3", icon: "🎶", name: "MP3 & digital music", year: 1993, when: "1993", lane: "info",
  who: "Karlheinz Brandenburg and the Fraunhofer Institute, Germany",
  text: "MP3 shrank songs about tenfold by leaving out sounds our ears can’t notice, using frequency analysis. Small files made music players, and then streaming, possible.",
  needs: { fourier: "frequency analysis", info_theory: "data compression", microprocessor: "chips fast enough to decode" } },

{ id: "search_engine", icon: "🔍", name: "Web search", year: 1998, when: "1998", lane: "compute",
  who: "Larry Page and Sergey Brin (Google); earlier search engines from 1993",
  text: "Google ranked pages by how many other pages linked to them (PageRank) and found the useful ones among millions. Searching became how people find almost anything.",
  needs: { www: "a web to search", pc: "cheap computers by the thousand" } },

{ id: "smartphone", icon: "📱", name: "Smartphone", year: 2007, when: "2007", lane: "info",
  who: "Apple iPhone (2007), Android phones (2008); earlier the IBM Simon (1994)",
  text: "The iPhone combined a phone, a web browser, a camera and a music player behind a multi-touch screen, and Android phones followed a year later. Billions of people now carry a computer far more powerful than the one that guided Apollo to the Moon.",
  needs: { mobile_phone: "the mobile phone", cell_network: "cellular networks", touchscreen: "a multi-touch screen", arm_chip: "a low-power processor", liion: "a slim rechargeable battery", lcd: "a bright, thin display", cmos_sensor: "a tiny camera", gps: "maps and location", www: "the web in your pocket", wifi: "Wi-Fi", flash: "flash storage", mp3: "music on the go" } },

{ id: "deep_learning", icon: "🧿", name: "Deep learning", year: 2012, when: "2012", lane: "compute",
  who: "Alex Krizhevsky, Ilya Sutskever and Geoffrey Hinton (AlexNet)",
  text: "AlexNet, a large neural network trained on gaming graphics chips with millions of labelled images from the web, beat every other image-recognition method by a wide margin. Big data plus GPUs made neural networks practical.",
  needs: { backprop: "a learning method", gpu: "graphics chips for training", www: "millions of images" } },

{ id: "transformer", icon: "💬", name: "Transformer model", year: 2017, when: "2017", lane: "compute",
  who: "Ashish Vaswani and colleagues, Google (“Attention Is All You Need”)",
  text: "The transformer lets a network weigh every word against every other word at once, so it can be trained in parallel on enormous amounts of text. It underlies today’s large language models.",
  needs: { deep_learning: "deep neural networks", gpu: "parallel hardware" } },

{ id: "ai_chatbot", icon: "🤖", name: "AI chatbot", year: 2022, when: "2022", lane: "compute",
  who: "OpenAI’s ChatGPT (2022), followed by Claude, Gemini and others",
  text: "Large language models trained on huge amounts of text can answer questions, write and code in plain language. ChatGPT reached an estimated 100 million users in about two months, one of the fastest adoptions of any technology.",
  needs: { transformer: "the transformer", www: "text to learn from", gpu: "huge clusters of GPUs" } },

// ---------- medicine, biology, home and buildings ----------
{ id: "variolation", icon: "🤒", name: "Inoculation", year: 1550, when: "By the 1500s", lane: "life",
  who: "China, India and the Ottoman Empire; brought to Britain in 1721",
  text: "People learned that deliberately giving a healthy person a mild dose of smallpox usually protected them for life. It was risky, but it showed that immunity could be created on purpose.",
  needs: { writing: "medical knowledge passed down in texts" } },

{ id: "microscope", icon: "🔬", name: "Microscope", year: 1620, when: "c. 1620", lane: "science",
  who: "Dutch lens-makers; Antonie van Leeuwenhoek saw microbes in 1676",
  text: "Combining lenses revealed a hidden world; van Leeuwenhoek’s tiny, powerful lenses showed bacteria swimming in a drop of water. Biology and medicine changed for good.",
  needs: { lenses: "ground lenses" } },

{ id: "elevator", icon: "🛗", name: "Safety elevator", year: 1852, when: "1852", lane: "machine",
  who: "Elisha Otis (demonstrated in 1854)",
  text: "Hoists had existed for centuries, but people feared the rope snapping. Otis’s safety brake catches the car if it does; he showed it off by having the rope cut while he stood on the platform.",
  needs: { steam: "steam-powered hoists", iron: "iron guide rails" } },

{ id: "vaccine", icon: "💉", name: "Vaccine", year: 1796, when: "1796", lane: "life",
  who: "Edward Jenner, England",
  text: "Jenner noticed that milkmaids who caught mild cowpox didn’t get smallpox; he inoculated a boy with cowpox and showed he was protected. Vaccination eventually wiped smallpox off the Earth in 1980.",
  needs: { variolation: "inoculation", agriculture: "cows, and the milkmaids’ observation" } },

{ id: "vapor_compression", icon: "❄️", name: "Mechanical refrigeration", year: 1834, when: "1834", lane: "machine",
  who: "Jacob Perkins (patent); later Carl von Linde",
  text: "Perkins patented a machine that made ice by compressing a fluid and letting it evaporate in a closed loop. Linde’s improved machines were chilling breweries and meat ships by the 1870s.",
  needs: { vacuum: "evaporating fluids at low pressure", steam: "pumps and engines", thermodynamics: "the science of heat" } },

{ id: "anesthesia", icon: "😴", name: "Anaesthesia", year: 1846, when: "1846", lane: "life",
  who: "William Morton, Boston (ether)",
  text: "Morton showed in public that ether could put a patient painlessly to sleep through surgery. Operations went from a desperate last resort to routine medicine.",
  needs: { chemistry: "ether and other gases" } },

{ id: "germ_theory", icon: "🦠", name: "Germ theory", year: 1861, when: "1860s–1880s", lane: "life",
  who: "Louis Pasteur; Robert Koch",
  text: "Pasteur showed that microbes cause fermentation and decay, and Koch proved that particular bacteria cause particular diseases, such as anthrax and tuberculosis. Medicine could finally attack causes instead of symptoms.",
  needs: { microscope: "seeing microbes", chemistry: "the chemistry of fermentation" } },

{ id: "mendel", icon: "🌸", name: "Heredity", year: 1866, when: "1866", lane: "life",
  who: "Gregor Mendel, Brno",
  text: "Breeding thousands of pea plants, Mendel found that traits pass down in fixed ratios, carried by units we now call genes. His work was ignored until 1900.",
  needs: { agriculture: "pea plants and plant breeding" } },

{ id: "skyscraper", icon: "🏙️", name: "Skyscraper", year: 1885, when: "1885", lane: "make",
  who: "William Le Baron Jenney (Home Insurance Building, Chicago)",
  text: "A steel frame carries the weight instead of thick walls, so buildings could rise ten storeys and more, and elevators made the upper floors usable. The tallest today, the Burj Khalifa, reaches 828 m.",
  needs: { steel: "a steel skeleton", elevator: "safe elevators", reinforced_concrete: "concrete floors and cores" } },

{ id: "neuron", icon: "🧠", name: "Neurons", year: 1888, when: "1888", lane: "life",
  who: "Santiago Ramón y Cajal (using Camillo Golgi’s stain)",
  text: "Cajal showed that the brain is made of separate cells, neurons, linked into networks. The idea of networks of simple connected units later inspired artificial neural networks.",
  needs: { microscope: "microscopes", chemistry: "Golgi’s silver stain" } },

{ id: "xray", icon: "🩻", name: "X-rays", year: 1895, when: "1895", lane: "science",
  who: "Wilhelm Röntgen, Würzburg",
  text: "Experimenting with a cathode-ray tube, Röntgen noticed a glow across the room caused by invisible rays that passed through flesh but not bone. Within months doctors were using them to see inside the body.",
  needs: { vacuum: "an evacuated tube", induction: "an induction coil for high voltage", photography: "photographic plates" } },

{ id: "air_conditioner", icon: "🆒", name: "Air conditioning", year: 1902, when: "1902", lane: "machine",
  who: "Willis Carrier, Buffalo, New York",
  text: "Carrier designed a system to control the humidity in a printing plant so the paper wouldn’t swell. Air conditioning made hot regions comfortable all year and keeps data centres running.",
  needs: { vapor_compression: "refrigeration", motor: "fans", grid: "electric power" } },

{ id: "washing_machine", icon: "🧺", name: "Washing machine", year: 1908, when: "1908", lane: "machine",
  who: "Alva Fisher (Thor), Hurley Machine Company",
  text: "An electric motor took over the hours of scrubbing and wringing that laundry had always needed. It freed up days of work every month, mostly for women.",
  needs: { motor: "an electric motor", grid: "household electricity", weaving: "clothes to wash" } },

{ id: "superconductivity", icon: "🥶", name: "Superconductivity", year: 1911, when: "1911", lane: "science",
  who: "Heike Kamerlingh Onnes, Leiden",
  text: "Cooling mercury with liquid helium to −269 °C, Onnes found that its electrical resistance vanished completely. Superconducting coils make the powerful magnets in MRI scanners and particle accelerators.",
  needs: { chemistry: "liquefying helium", thermodynamics: "the physics of extreme cold" } },

{ id: "xray_crystallography", icon: "🔷", name: "X-ray crystallography", year: 1912, when: "1912", lane: "science",
  who: "Max von Laue; William Henry and Lawrence Bragg",
  text: "X-rays scattered by a crystal make a pattern of spots that reveals how its atoms are arranged. The Braggs turned it into a precise tool used to work out the structure of salt, diamond and, later, DNA.",
  needs: { xray: "X-rays" } },

{ id: "fridge", icon: "🧊", name: "Refrigerator", year: 1913, when: "1913", lane: "machine",
  who: "Fred Wolf (DOMELRE, 1913); General Electric’s Monitor-Top (1927)",
  text: "A pump circulates a fluid that soaks up heat as it evaporates inside the cabinet and gives it off outside. Home fridges made fresh food last and changed what people eat.",
  needs: { vapor_compression: "the cooling cycle", motor: "an electric compressor", grid: "household electricity" } },

{ id: "penicillin", icon: "💊", name: "Antibiotics", year: 1928, when: "1928", lane: "life",
  who: "Alexander Fleming; mass-produced by Howard Florey, Ernst Chain and Norman Heatley",
  text: "Fleming noticed mould killing the bacteria on a forgotten culture plate. Florey and Chain’s team purified it in the 1940s, and penicillin turned deadly infections into curable ones.",
  needs: { germ_theory: "bacteria cause disease", microscope: "seeing bacteria", chemistry: "purifying the drug" } },

{ id: "magnetron", icon: "🌀", name: "Cavity magnetron", year: 1940, when: "1940", lane: "elec",
  who: "John Randall and Harry Boot, Birmingham",
  text: "This palm-sized copper block made powerful microwaves, letting radar spot planes and submarines in the dark. It was one of Britain’s most important wartime secrets, shared with the US in 1940.",
  needs: { vacuum_tube: "vacuum-tube electronics", electromagnet: "a magnet to curl the electrons", copper: "a machined copper block" } },

{ id: "nmr", icon: "🧲", name: "Nuclear magnetic resonance", year: 1946, when: "1946", lane: "science",
  who: "Felix Bloch and Edward Purcell",
  text: "Atomic nuclei in a strong magnet absorb and re-emit radio waves at precise frequencies that depend on their surroundings. Chemists use it to identify molecules; doctors use it to see inside the body.",
  needs: { quantum: "nuclear spin", electromagnet: "strong magnets", radio: "radio-frequency electronics" } },

{ id: "microwave_oven", icon: "🍿", name: "Microwave oven", year: 1947, when: "1947", lane: "machine",
  who: "Percy Spencer, Raytheon",
  text: "Working on radar, Spencer noticed a chocolate bar melting in his pocket, then tried popcorn. Raytheon’s first “Radarange” stood nearly 1.8 m tall; countertop ovens arrived in 1967.",
  needs: { magnetron: "a magnetron", radar: "radar research" } },

{ id: "dna", icon: "🧬", name: "DNA double helix", year: 1953, when: "1953", lane: "life",
  who: "James Watson, Francis Crick, Rosalind Franklin and Maurice Wilkins",
  text: "Franklin’s X-ray photographs helped Watson and Crick see that DNA is a twisted ladder whose rungs pair up like a code. It showed how life copies its instructions.",
  needs: { xray_crystallography: "Franklin’s X-ray photographs", mendel: "genes", chemistry: "the chemistry of DNA’s bases" } },

{ id: "perceptron", icon: "👁️", name: "Neural network", year: 1958, when: "1958", lane: "compute",
  who: "Frank Rosenblatt (after Warren McCulloch and Walter Pitts, 1943)",
  text: "Rosenblatt’s perceptron learned to recognise simple shapes by adjusting the strength of its connections, a crude network of artificial neurons. It started the field of machine learning.",
  needs: { neuron: "the brain’s networks", boolean: "logic of on/off units", baby: "programmable computers" } },

{ id: "ct_scan", icon: "🏥", name: "CT scanner", year: 1971, when: "1971", lane: "life",
  who: "Godfrey Hounsfield, EMI; Allan Cormack",
  text: "A CT scanner takes X-rays from hundreds of angles, and a computer combines them into cross-section slices of the body. EMI, the Beatles’ record label, built the first one.",
  needs: { xray: "X-rays", mainframe: "a computer to rebuild the image" } },

{ id: "dna_sequencing", icon: "🧾", name: "DNA sequencing", year: 1977, when: "1977", lane: "life",
  who: "Frederick Sanger, Cambridge",
  text: "Sanger found a way to read the order of the letters in DNA. The Human Genome Project finished reading all 3 billion letters of a human genome in 2003; today it takes about a day.",
  needs: { dna: "DNA", chemistry: "biochemistry" } },

{ id: "mri", icon: "🩺", name: "MRI scanner", year: 1977, when: "1977", lane: "life",
  who: "Raymond Damadian; Paul Lauterbur; Peter Mansfield",
  text: "MRI uses a powerful magnet and radio waves to map the hydrogen in the body’s water, building detailed images of soft tissue with no X-rays. The first scan of a human body, in 1977, took nearly five hours.",
  needs: { nmr: "nuclear magnetic resonance", superconductivity: "superconducting magnets", fourier: "turning signals into images", mainframe: "computers to build the image" } },

{ id: "pcr", icon: "🔂", name: "PCR (copying DNA)", year: 1983, when: "1983", lane: "life",
  who: "Kary Mullis, Cetus Corporation",
  text: "PCR copies a stretch of DNA billions of times in a few hours by cycling the temperature up and down. It made genetic testing, forensics and COVID tests possible.",
  needs: { dna: "DNA", chemistry: "heat-proof enzymes" } },

{ id: "mrna_vaccine", icon: "🧫", name: "mRNA vaccine", year: 2020, when: "2020", lane: "life",
  who: "Katalin Karikó and Drew Weissman (research); Pfizer–BioNTech and Moderna",
  text: "Instead of a weakened virus, an mRNA vaccine delivers instructions telling cells to make one harmless piece of the virus, wrapped in tiny bubbles of fat. COVID-19 vaccines were designed within days of the virus’s genome being published.",
  needs: { vaccine: "vaccination", dna_sequencing: "the virus’s published genome", pcr: "laboratory gene tools" } },
];

// Shown as quick picks on the home page.
const FEATURED = ["smartphone", "computer", "ai_chatbot", "www", "jet_airliner", "modern_car", "electric_car", "reusable_rocket",
  "moon_landing", "gps", "tv", "bulb", "fridge", "microwave_oven", "solar_cell", "nuclear_power", "wind_turbine", "mrna_vaccine",
  "penicillin", "mri", "electric_guitar", "game_console", "film", "skyscraper", "printer_3d", "robot", "bicycle", "bullet_train",
  "digital_camera", "printing", "telephone", "airplane"];

// Extra words people might type when searching.
const ALIASES = {
  computer: "laptop pc desktop notebook", smartphone: "phone iphone android mobile cellphone", mobile_phone: "cellphone cell phone",
  telephone: "phone landline", jet_airliner: "plane airplane aeroplane airliner jet flight", airplane: "plane aeroplane aircraft wright",
  modern_car: "car automobile vehicle", car: "automobile benz", electric_car: "ev tesla", ai_chatbot: "ai artificial intelligence chatgpt claude llm language model",
  www: "internet web website browser", tcpip: "internet", tv: "television", fridge: "refrigerator freezer", air_conditioner: "ac aircon",
  microwave_oven: "microwave", solar_cell: "solar panel photovoltaic", nuclear_power: "nuclear reactor power plant atomic energy",
  reusable_rocket: "rocket spacex falcon space", moon_landing: "apollo moon space", gps: "satellite navigation sat nav maps",
  mrna_vaccine: "covid vaccine", penicillin: "antibiotic medicine", mri: "magnetic resonance scanner", ct_scan: "cat scan",
  game_console: "playstation xbox nintendo console", video_game: "games gaming", film: "cinema movie", bulb: "light lamp lightbulb",
  grid: "electricity power", printer_3d: "3d printing", robot: "robots robotics", skyscraper: "building tower", bicycle: "bike cycle",
  bullet_train: "train shinkansen high speed rail", locomotive: "train railway", digital_camera: "camera", photography: "camera photo",
  electric_guitar: "guitar", mp3: "music streaming spotify", search_engine: "google search", dna: "genes genetics",
  washing_machine: "washer laundry", lcd: "screen display monitor", liion: "lithium battery", wind_turbine: "wind power",
  hydroelectric: "dam hydro", printing: "book books press",
};

if (typeof module !== "undefined") module.exports = { LANES, ERAS, INVENTIONS, FEATURED, ALIASES };

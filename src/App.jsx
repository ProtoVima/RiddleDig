import { useState, useEffect, useRef, useCallback } from "react";

const GRID = 13;

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
let rngFn = Math.random;
function rand(a, b) { return Math.floor(rngFn() * (b - a + 1)) + a; }
function shuffle(arr) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = rand(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function pick(arr) { return arr[rand(0, arr.length - 1)]; }

function todayStr(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function yesterdayStr() { const d = new Date(); d.setDate(d.getDate() - 1); return todayStr(d); }
function dailyNum() { const t = new Date(); return Math.floor((Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - Date.UTC(2026, 0, 1)) / 86400000) + 1; }

// localStorage-based persistence (works on StackBlitz / Vercel / any real host)
function loadProgress() {
  try { const v = localStorage.getItem("rd-progress"); return v ? JSON.parse(v) : null; } catch (e) { return null; }
}
function saveProgress(p) {
  try { localStorage.setItem("rd-progress", JSON.stringify(p)); } catch (e) {}
}

let actx = null;
function ac() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
  if (actx && actx.state === "suspended") actx.resume();
  return actx;
}
function tone(freq, dur, type = "sine", vol = 0.12, delay = 0, slideTo = null) {
  const ctx = ac(); if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(ctx.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
const sfx = {
  move: () => tone(220, 0.05, "triangle", 0.04),
  fail: () => tone(160, 0.25, "sawtooth", 0.06, 0, 90),
  key: () => { tone(660, 0.12, "sine", 0.14); tone(880, 0.14, "sine", 0.14, 0.1); tone(1320, 0.25, "sine", 0.12, 0.2); },
  gate: () => { tone(330, 0.15, "triangle", 0.12); tone(440, 0.15, "triangle", 0.12, 0.12); tone(660, 0.3, "triangle", 0.12, 0.24); },
  hint: () => { tone(990, 0.1, "sine", 0.08); tone(1320, 0.18, "sine", 0.08, 0.08); },
  boom: () => { tone(70, 0.6, "sawtooth", 0.18, 0, 40); tone(50, 0.7, "square", 0.12, 0.05, 30); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, "triangle", 0.12, i * 0.15)),
};

const THEMES = [
  { name: "Green Meadow", ground: "#5a9e32", groundAlt: "#4e8c2b", sky: "linear-gradient(160deg,#16331a,#0e2412)",
    landmarks: [
      { type: "tree", draw: "🌳", count: [5, 8] },
      { type: "rock", draw: "svg:rock", color: "#999", count: [2, 3] },
      { type: "bush", draw: "🌿", count: [3, 5] },
      { type: "flower", draw: "🌻", count: [3, 5] },
      { type: "well", draw: "svg:well", count: [1, 1] },
      { type: "fence", draw: "svg:fence", color: "#a87532", count: [2, 3] },
      { type: "pond", draw: "svg:pond", color: "#4a90d9", count: [1, 2] },
    ]},
  { name: "Sandy Beach", ground: "#e8d282", groundAlt: "#dcc576", sky: "linear-gradient(160deg,#15314a,#0b1d30)",
    landmarks: [
      { type: "shell", draw: "🐚", count: [3, 5] },
      { type: "shipwreck", draw: "⛵", count: [1, 1] },
      { type: "driftwood", draw: "svg:log", count: [2, 4] },
      { type: "palm", draw: "🌴", count: [3, 5] },
      { type: "crab", draw: "🦀", count: [2, 3] },
      { type: "anchor", draw: "⚓", count: [1, 2] },
      { type: "starfish", draw: "⭐", count: [2, 3] },
      { type: "chest", draw: "svg:chest", color: "#8B4513", count: [1, 1] },
    ]},
  { name: "Desert Oasis", ground: "#f0d890", groundAlt: "#e4cc80", sky: "linear-gradient(160deg,#3a2410,#1f1206)",
    landmarks: [
      { type: "cactus", draw: "🌵", count: [5, 8] },
      { type: "palm", draw: "🌴", count: [2, 4] },
      { type: "pond", draw: "svg:pond", color: "#4a90d9", count: [1, 1] },
      { type: "skull", draw: "💀", count: [2, 3] },
      { type: "rock", draw: "svg:rock", color: "#b8a080", count: [3, 5] },
      { type: "tent", draw: "⛺", count: [1, 2] },
      { type: "camel", draw: "🐪", count: [1, 2] },
      { type: "scorpion", draw: "🦂", count: [1, 2] },
    ]},
  { name: "Autumn Forest", ground: "#a08030", groundAlt: "#8e7228", sky: "linear-gradient(160deg,#33200c,#1d1106)",
    landmarks: [
      { type: "oak", draw: "🍂", count: [5, 8] },
      { type: "stump", draw: "svg:stump", color: "#8B6914", count: [2, 3] },
      { type: "mushroom", draw: "🍄", count: [3, 5] },
      { type: "pine", draw: "🌲", count: [4, 6] },
      { type: "squirrel", draw: "🐿️", count: [1, 3] },
      { type: "acorn", draw: "🌰", count: [2, 4] },
      { type: "owl", draw: "🦉", count: [1, 2] },
      { type: "fox", draw: "🦊", count: [1, 1] },
    ]},
  { name: "Snowy Tundra", ground: "#e8f0f8", groundAlt: "#d8e4f0", sky: "linear-gradient(160deg,#1a2a44,#0c1525)",
    landmarks: [
      { type: "snowman", draw: "⛄", count: [2, 4] },
      { type: "ice", draw: "svg:ice", color: "#a0d4f0", count: [2, 3] },
      { type: "igloo", draw: "svg:igloo", count: [1, 1] },
      { type: "pine", draw: "🌲", count: [4, 6] },
      { type: "rock", draw: "svg:rock", color: "#b0b8c0", count: [2, 4] },
      { type: "penguin", draw: "🐧", count: [1, 3] },
      { type: "flag", draw: "🚩", count: [1, 2] },
      { type: "sled", draw: "🛷", count: [1, 1] },
    ]},
  { name: "Murky Swamp", ground: "#4a7a3a", groundAlt: "#3e6a30", sky: "linear-gradient(160deg,#15291a,#0a160d)",
    landmarks: [
      { type: "puddle", draw: "svg:puddle", color: "#5a6a30", count: [3, 5] },
      { type: "reed", draw: "🌾", count: [4, 6] },
      { type: "log", draw: "svg:log", count: [2, 3] },
      { type: "mushroom", draw: "🍄", count: [3, 5] },
      { type: "frog", draw: "🐸", count: [2, 3] },
      { type: "lily", draw: "svg:lily", count: [2, 4] },
      { type: "snake", draw: "🐍", count: [1, 2] },
      { type: "heron", draw: "🦢", count: [1, 1] },
    ]},
  { name: "Rocky Canyon", ground: "#c09870", groundAlt: "#b08a64", sky: "linear-gradient(160deg,#3a1e10,#1e0e06)",
    landmarks: [
      { type: "boulder", draw: "svg:rock", color: "#9a8a70", count: [5, 8] },
      { type: "cave", draw: "🕳️", count: [1, 1] },
      { type: "tumbleweed", draw: "🌀", count: [2, 4] },
      { type: "cactus", draw: "🌵", count: [2, 4] },
      { type: "eagle", draw: "🦅", count: [1, 2] },
      { type: "bones", draw: "🦴", count: [2, 3] },
      { type: "wagon", draw: "🛒", count: [1, 1] },
      { type: "lizard", draw: "🦎", count: [1, 2] },
    ]},
  { name: "Volcanic Island", ground: "#5a4a42", groundAlt: "#4e3e38", sky: "linear-gradient(160deg,#3a0e0a,#1a0604)",
    landmarks: [
      { type: "lava", draw: "svg:lava", count: [3, 5] },
      { type: "darkrock", draw: "svg:rock", color: "#555", count: [4, 7] },
      { type: "palm", draw: "🌴", count: [2, 3] },
      { type: "crystal", draw: "💎", count: [1, 2] },
      { type: "smoke", draw: "💨", count: [2, 4] },
      { type: "obsidian", draw: "svg:rock", color: "#222", count: [2, 3] },
      { type: "flame", draw: "🔥", count: [2, 3] },
      { type: "dragon", draw: "🐉", count: [1, 1] },
    ]},
  { name: "Enchanted Garden", ground: "#3a8a4a", groundAlt: "#2e7a3e", sky: "linear-gradient(160deg,#1d1336,#0e081e)",
    landmarks: [
      { type: "rose", draw: "🌹", count: [4, 6] },
      { type: "fountain", draw: "⛲", count: [1, 2] },
      { type: "statue", draw: "🗿", count: [2, 3] },
      { type: "hedge", draw: "svg:hedge", color: "#2a6a2a", count: [3, 5] },
      { type: "butterfly", draw: "🦋", count: [2, 4] },
      { type: "lantern", draw: "🏮", count: [2, 3] },
      { type: "fairy", draw: "🧚", count: [1, 2] },
      { type: "unicorn", draw: "🦄", count: [1, 1] },
    ]},
  { name: "Haunted Graveyard", ground: "#4a4a58", groundAlt: "#3e3e4c", sky: "linear-gradient(160deg,#1a1426,#0c0a14)",
    landmarks: [
      { type: "tombstone", draw: "svg:tombstone", color: "#aaa", count: [5, 8] },
      { type: "crypt", draw: "⛪", count: [1, 1] },
      { type: "deadtree", draw: "🥀", count: [2, 4] },
      { type: "crow", draw: "🐦", count: [2, 3] },
      { type: "candle", draw: "🕯️", count: [3, 4] },
      { type: "skull", draw: "💀", count: [2, 3] },
      { type: "ghost", draw: "👻", count: [1, 2] },
      { type: "bat", draw: "🦇", count: [2, 3] },
    ]},
];

const RIDDLE_BANK = {
  rock: ["Dwayne Johnson's stage name", "Paper beats it, scissors lose to it", "It doesn't roll but named a music genre"],
  tree: ["Bark but no bite", "Rings reveal its age, no jewelry needed", "Birds call it home, wind makes it dance"],
  bush: ["Two presidents shared this shrubby name", "Hide-and-seek champions lurk behind these", "Smaller than a tree, bigger than grass"],
  flower: ["Van Gogh painted fields of these sun-followers", "Romeo compared Juliet to one", "Bees can't resist this colorful host"],
  well: ["Throw a coin in and make a wish", "Jack and Jill went up a hill to fetch water from one", "A deep hole with a bucket and a secret"],
  fence: ["Good neighbors build these, according to Frost", "Tom Sawyer tricked friends into painting one", "It keeps things in or out — you decide"],
  pond: ["Narcissus fell in love gazing into one", "Frogs hold concerts here nightly", "Still water mirrors the sky"],
  shell: ["The ocean's postcard, spiraled and hollow", "Hold to your ear, hear the sea whisper", "A gas station and mollusk armor share this name"],
  shipwreck: ["The Titanic's final state", "A vessel that lost to the sea", "Pirates' treasure lies within"],
  driftwood: ["A tree that took its last swim", "Ocean polishes this dead wood into art", "Flotsam from a forest, kissed by salt"],
  palm: ["Fortune tellers read one; this grows coconuts", "Tropical towers that sway but never fall", "Robinson Crusoe's shade provider"],
  crab: ["Walks sideways, pinches disagreers", "Sebastian from The Little Mermaid", "Skeleton on the outside, dances sideways"],
  anchor: ["Ships stop drifting because of this heavy friend", "A sailor's best parking brake", "Dropped to stay, raised to go"],
  starfish: ["Patrick from Bikini Bottom", "Five arms but no hands to wave", "The sea's own little sheriff badge"],
  chest: ["Pirates bury their greatest hits in this", "Treasure hunters dream of finding one", "It has a lid, a lock, and lost riches inside"],
  cactus: ["Nature's pincushion in the desert", "Hugging this is a terrible mistake", "A water miser covered in needles"],
  skull: ["Hamlet held one asking life's big question", "Pirates fly this on their flag", "The brain's bony empty fortress"],
  tent: ["Campers sleep inside this portable home", "Canvas and poles make a temporary palace", "Circus performers work under one"],
  camel: ["The ship of the desert with built-in water storage", "It has humps but never complains about the road", "Lawrence of Arabia rode one across the sands"],
  scorpion: ["Its tail carries a painful surprise", "An arachnid that glows under UV light", "The zodiac's most dangerous sign"],
  oak: ["Autumn painter of amber and crimson", "Mighty things grow from tiny acorns", "Its leaves fall like nature's confetti"],
  stump: ["What the lumberjack leaves behind", "A tree's gravestone with visible rings", "Forrest Gump might sit on this in the woods"],
  mushroom: ["Mario grows big eating one", "Neither plant nor animal, thrives in dark", "Alice grew and shrank nibbling one in Wonderland"],
  pine: ["Christmas needs this evergreen", "Its needles never need threading", "Car fresheners copy its scent"],
  squirrel: ["Nature's forgetful gardener burying treasure", "Scrat from Ice Age chased an acorn as one", "Fluffy-tailed treetop acrobat"],
  acorn: ["A tiny hat-wearing seed dreaming of being an oak", "Scrat's obsession in Ice Age", "Small but contains an entire tree's future"],
  owl: ["Who? It asks all night from its branch", "Hedwig delivered Harry's mail as one", "The wisest bird that stays up past bedtime"],
  fox: ["What does it say? Nobody knows", "Fantastic, according to Roald Dahl", "Red-furred and cleverer than the farmer"],
  snowman: ["Frosty came to life as one", "Built with three spheres and a carrot nose", "A cold friend who melts when it's warm"],
  ice: ["Titanic's worst enemy floats as this", "Water's solid disguise", "Slippery when you stand, cold when you hold it"],
  igloo: ["Snow blocks stacked into a cozy dome", "A house where cold keeps you warm inside", "Inuit engineering at its finest"],
  penguin: ["A tuxedo-wearing bird that can't fly", "Happy Feet danced as one", "Waddles on ice, soars through water"],
  flag: ["Countries wave these with pride", "Pirates had a jolly black one", "Planted on the moon in 1969"],
  sled: ["Santa's preferred vehicle on Christmas Eve", "Rosebud was one in a famous film", "Downhill fun on snow"],
  puddle: ["Murky mirrors that swallow your boots", "Step here and you'll need new shoes", "Even crocodiles find these inviting"],
  reed: ["Moses was hidden among these as a baby", "The wind plays music through these thin stalks", "A natural straw at the water's edge"],
  log: ["A tree permanently lying down", "Termites consider this a five-star restaurant", "A natural bridge across small streams"],
  frog: ["Kiss it, maybe get a prince", "Kermit said it's not easy being green", "A leaping amphibian, once a tadpole"],
  lily: ["Monet painted these floating beauties", "A frog's landing pad on water", "Flowers that float, no vase needed"],
  snake: ["No legs but slithers faster than you'd think", "Medusa wore these in her hair", "The Garden of Eden's most persuasive resident"],
  heron: ["A patient fisherman standing on one leg", "Stands still for hours then strikes like lightning", "Tall, elegant, and deadly to fish"],
  boulder: ["Sisyphus pushed one uphill forever", "Indiana Jones ran from one", "Bigger than a rock, smaller than a mountain"],
  cave: ["Batman's home address", "Ancient humans painted stories on its walls", "Bears dream through winter inside"],
  tumbleweed: ["Rolls through empty western streets", "A plant that gave up roots to wander", "The loneliest desert traveler"],
  eagle: ["America's symbol of freedom", "Soars highest, sees furthest", "The feathered king of the canyon"],
  bones: ["What's left after everything else is gone", "Dogs bury these for later", "A skeleton's building blocks scattered in the dust"],
  wagon: ["Pioneers crossed the west in these", "Oregon Trail travelers knew this well", "It has wheels but horses did the work"],
  lizard: ["Cold-blooded sunbather on hot rocks", "It can lose its tail and grow a new one", "A tiny dinosaur descendant basking in the sun"],
  lava: ["Earth bleeds this orange substance", "The floor is literally this in every child's game", "Liquid stone that devours everything"],
  darkrock: ["Volcanic fury made this, now cool and silent", "When magma stops, dark sentinels remain", "Obsidian's cousin, dark as midnight"],
  crystal: ["Superman's fortress is made of these", "Nature's geometry grown in darkness", "Some believe these stones hold energy"],
  smoke: ["Where there's fire, this ghost follows", "Visible but untouchable, rising and fading", "The volcano's gray whisper"],
  obsidian: ["Minecraft's strongest material, born from volcanoes", "Black as night, sharp as a blade", "Ancient warriors made weapons from this glass-like stone"],
  flame: ["Moths can't resist dancing with this", "Prometheus stole this gift for humanity", "It flickers, burns, and paints shadows on walls"],
  dragon: ["Khaleesi had three of these as children", "It hoards gold and breathes destruction", "St. George became famous for slaying one"],
  rose: ["A name that smells sweet, thorns and all", "Beauty received one under a glass dome", "Red for love, white for innocence"],
  fountain: ["Throw a coin in — Rome has a famous one", "Water defies gravity here", "Ponce de León searched for the youth version"],
  statue: ["Stares forever but never blinks", "Easter Island has giant head versions", "Medusa could create these with a glance"],
  hedge: ["The Shining's maze was made of these", "A living fence needing regular haircuts", "Alice lost her way among the Queen's walls"],
  butterfly: ["A caterpillar's most beautiful final form", "Nature's living stained glass", "Flaps its wings, supposedly causes hurricanes"],
  lantern: ["Green ones chose a ring-bearing hero", "Paper versions float skyward at festivals", "A captured flame lighting the darkness"],
  fairy: ["Tinkerbell is the most famous one", "Clap if you believe in these tiny winged beings", "Leaves a trail of sparkles wherever it flies"],
  unicorn: ["A horse with a magical horn", "Scotland's national animal, believe it or not", "Startups worth a billion dollars borrow this name"],
  tombstone: ["RIP is its most famous inscription", "The last thing written about you is carved here", "A stone bookmark for life's final chapter"],
  crypt: ["Dracula's preferred sleeping quarters", "Stone bedroom for eternal sleepers", "Ancient families stored their departed here"],
  deadtree: ["Once full of life, bare branches claw the sky", "Lightning stripped this giant of its crown", "A skeleton that once sheltered birds"],
  crow: ["Poe's visitor said Nevermore", "A murder is a group of these dark birds", "Black-feathered and clever, watching from above"],
  candle: ["Birthday cakes demand you blow these out", "Its life is measured in melting wax", "A tiny fire on a stick fearing the wind"],
  ghost: ["Pac-Man's colorful enemies", "Casper was the friendly one", "Says BOO but can't actually touch you"],
  bat: ["Bruce Wayne's spirit animal", "The only mammal that truly flies", "Hangs upside down and sees with sound"],
};

function SvgIcon({ kind, color, size }) {
  const s = size;
  const common = { width: s, height: s, viewBox: "0 0 40 40", style: { display: "block", filter: "drop-shadow(0 2px 2px rgba(0,0,0,0.35))" } };
  switch (kind) {
    case "rock": return (<svg {...common}><ellipse cx="20" cy="25" rx="15" ry="10" fill={color || "#999"} /><ellipse cx="16" cy="21" rx="5" ry="3" fill="rgba(255,255,255,0.25)" /><ellipse cx="25" cy="27" rx="4" ry="2" fill="rgba(0,0,0,0.15)" /></svg>);
    case "pond": return (<svg {...common}><ellipse cx="20" cy="23" rx="16" ry="10" fill="#2e6aa8" /><ellipse cx="20" cy="22" rx="13" ry="8" fill={color || "#4a90d9"} /><ellipse cx="15" cy="19" rx="4" ry="1.6" fill="rgba(255,255,255,0.45)" /></svg>);
    case "puddle": return (<svg {...common}><ellipse cx="20" cy="25" rx="14" ry="7" fill={color || "#5a6a30"} /><ellipse cx="23" cy="23" rx="3.5" ry="1.4" fill="rgba(255,255,255,0.18)" /></svg>);
    case "well": return (<svg {...common}><ellipse cx="20" cy="28" rx="12" ry="7" fill="#8a8a8a" /><ellipse cx="20" cy="27" rx="8" ry="4.4" fill="#2b2b2b" /><rect x="11" y="10" width="3" height="18" rx="1" fill="#7a5a32" /><rect x="26" y="10" width="3" height="18" rx="1" fill="#7a5a32" /><path d="M9 12 L20 4 L31 12 Z" fill="#a8442a" /><rect x="18.6" y="12" width="2.8" height="8" fill="#5a4226" /></svg>);
    case "fence": return (<svg {...common}><rect x="4" y="16" width="32" height="3.2" rx="1.4" fill={color || "#a87532"} /><rect x="4" y="24" width="32" height="3.2" rx="1.4" fill={color || "#a87532"} /><rect x="8" y="10" width="3.6" height="22" rx="1.6" fill="#946428" /><rect x="18" y="10" width="3.6" height="22" rx="1.6" fill="#946428" /><rect x="28" y="10" width="3.6" height="22" rx="1.6" fill="#946428" /></svg>);
    case "hedge": return (<svg {...common}><rect x="5" y="12" width="30" height="18" rx="8" fill={color || "#2a6a2a"} /><rect x="8" y="22" width="24" height="7" rx="4" fill="rgba(0,0,0,0.18)" /><circle cx="13" cy="15" r="2" fill="rgba(255,255,255,0.12)" /><circle cx="24" cy="14" r="1.6" fill="rgba(255,255,255,0.12)" /></svg>);
    case "tombstone": return (<svg {...common}><path d="M12 32 V14 Q12 7 20 7 Q28 7 28 14 V32 Z" fill={color || "#aaa"} /><path d="M12 32 V14 Q12 7 20 7 L20 32 Z" fill="rgba(255,255,255,0.12)" /><text x="20" y="21" fontSize="7" fontFamily="serif" fill="rgba(0,0,0,0.45)" textAnchor="middle">RIP</text><rect x="9" y="31" width="22" height="3" rx="1.4" fill="#888" /></svg>);
    case "stump": return (<svg {...common}><rect x="11" y="18" width="18" height="10" fill={color || "#8B6914"} /><ellipse cx="20" cy="28" rx="9" ry="4.4" fill="#6e5210" /><ellipse cx="20" cy="18" rx="9" ry="4.4" fill="#c89e4a" /><ellipse cx="20" cy="18" rx="5.4" ry="2.6" fill="#a07818" /><ellipse cx="20" cy="18" rx="2.4" ry="1.2" fill="#7a5a14" /></svg>);
    case "ice": return (<svg {...common}><rect x="6" y="8" width="28" height="24" rx="5" fill={color || "#a0d4f0"} opacity="0.8" /><path d="M10 12 L18 20 M22 14 L14 26" stroke="rgba(255,255,255,0.6)" strokeWidth="1.6" /><rect x="9" y="11" width="9" height="4" rx="2" fill="rgba(255,255,255,0.5)" /></svg>);
    case "lava": return (<svg {...common}><ellipse cx="20" cy="24" rx="15" ry="10" fill="#cc2200" /><ellipse cx="18" cy="22" rx="10" ry="6.4" fill="#ff4400" /><ellipse cx="20" cy="21" rx="4.6" ry="2.8" fill="#ffaa00" /><circle cx="13" cy="25" r="1.6" fill="#ffd24a" /><circle cx="27" cy="26" r="1.2" fill="#ffd24a" /></svg>);
    case "chest": return (<svg {...common}><rect x="9" y="17" width="22" height="14" rx="2" fill={color || "#8B4513"} /><path d="M9 17 Q20 7 31 17 Z" fill="#6e3610" /><rect x="9" y="16" width="22" height="3" fill="#5a2c0c" /><circle cx="20" cy="22" r="2.6" fill="#ffd700" /><rect x="19" y="22" width="2" height="3.4" fill="#ffd700" /></svg>);
    case "log": return (<svg {...common}><rect x="6" y="16" width="26" height="10" rx="5" fill="#7a5a32" /><ellipse cx="32" cy="21" rx="4" ry="5" fill="#c89e4a" /><ellipse cx="32" cy="21" rx="2.2" ry="2.8" fill="#9a7430" /><path d="M10 19 H24 M12 23 H26" stroke="rgba(0,0,0,0.2)" strokeWidth="1.2" /></svg>);
    case "lily": return (<svg {...common}><ellipse cx="20" cy="28" rx="13" ry="7" fill="#2f7a3a" /><circle cx="17" cy="20" r="3.4" fill="#f3a6c8" /><circle cx="23" cy="19" r="2.8" fill="#fbd1e4" /><circle cx="20" cy="18" r="1.4" fill="#ffd700" /></svg>);
    case "igloo": return (<svg {...common}><path d="M5 30 A15 15 0 0 1 35 30 Z" fill="#e8f2fa" /><path d="M10 22 H30 M8 26 H32 M14 18 H26" stroke="#b8d2e6" strokeWidth="1.2" /><path d="M16 30 A4.5 5 0 0 1 25 30 Z" fill="#3a566e" /><rect x="4" y="29.4" width="32" height="2.4" rx="1.2" fill="#cfe2f0" /></svg>);
    default: return null;
  }
}

function genLevel(lvlIdx, themeIdx) {
  const theme = THEMES[themeIdx];
  const center = Math.floor(GRID / 2);
  const occ = new Set([`${center},${center}`]);
  const lms = [];
  for (const lm of theme.landmarks) {
    const n = rand(lm.count[0], lm.count[1]);
    for (let i = 0; i < n; i++) {
      let gx, gy, a = 0;
      do { gx = rand(1, GRID - 2); gy = rand(1, GRID - 2); a++; } while (occ.has(`${gx},${gy}`) && a < 60);
      if (a < 60) { occ.add(`${gx},${gy}`); lms.push({ type: lm.type, draw: lm.draw, color: lm.color, gx, gy, id: `${lm.type}-${gx}-${gy}-${i}` }); }
    }
  }
  const counts = {};
  lms.forEach(l => { counts[l.type] = (counts[l.type] || 0) + 1; });
  const sorted = Object.entries(counts).sort((a, b) => a[1] - b[1]);
  let tType;
  if (lvlIdx < 3) tType = sorted[0][0];
  else if (lvlIdx < 6) tType = sorted[Math.min(Math.floor(sorted.length / 2), sorted.length - 1)][0];
  else tType = sorted[Math.min(sorted.length - 1, rand(Math.floor(sorted.length / 2), sorted.length - 1))][0];
  const cands = lms.filter(l => l.type === tType);
  const target = pick(cands);
  const keyPos = { gx: target.gx, gy: target.gy };
  const riddle = pick(RIDDLE_BANK[tType] || [`Look near the ${tType}`]);
  let px, py;
  do { px = rand(0, GRID - 1); py = rand(0, GRID - 1); } while (occ.has(`${px},${py}`) || (Math.abs(px - center) < 3 && Math.abs(py - center) < 3));
  return { theme, lms, keyPos, gatePos: { gx: center, gy: center }, pStart: { gx: px, gy: py }, riddle, tType };
}
function calcPts(el) { return el >= 59 ? 3 : Math.max(3, Math.round(100 - (el * 97) / 59)); }
function starsFor(t) { return t <= 15 ? 3 : t <= 35 ? 2 : 1; }

export default function RiddleAndDig() {
  const [screen, setScreen] = useState("title");
  const [themeOrd, setThemeOrd] = useState([]);
  const [lvl, setLvl] = useState(0);
  const [ld, setLd] = useState(null);
  const [pp, setPp] = useState({ gx: 0, gy: 0 });
  const [hasKey, setHasKey] = useState(false);
  const [timer, setTimer] = useState(60);
  const [totPts, setTotPts] = useState(0);
  const [lvlPts, setLvlPts] = useState(0);
  const [perfect, setPerfect] = useState(false);
  const [digs, setDigs] = useState(0);
  const [hints, setHints] = useState(3);
  const [hintOn, setHintOn] = useState(false);
  const [expl, setExpl] = useState(false);
  const [digMsg, setDigMsg] = useState(null);
  const [digFx, setDigFx] = useState(null);
  const [scores, setScores] = useState([]);
  const [cellSz, setCellSz] = useState(36);
  const [mode, setMode] = useState("free");
  const [progress, setProgress] = useState(null);
  const timerRef = useRef(null);
  const gs = useRef({});
  const stRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => { gs.current = { screen, pp, hasKey, ld, timer, digs, totPts, scores, mode, progress }; });
  useEffect(() => { const p = loadProgress(); if (p) setProgress(p); }, []);

  useEffect(() => {
    const resize = () => {
      const w = Math.min(window.innerWidth - 24, 760);
      const h = window.innerHeight - 190;
      setCellSz(Math.max(26, Math.floor(Math.min(w, h) / GRID)));
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  const boardSz = cellSz * GRID;

  const startGame = useCallback((m = "free") => {
    sfx.gate();
    setMode(m);
    rngFn = m === "daily" ? mulberry32(hashStr(todayStr() + "|riddledig")) : Math.random;
    const o = shuffle([...Array(10).keys()]);
    setThemeOrd(o); setLvl(0); setTotPts(0); setScores([]); setHints(3);
    const d = genLevel(0, o[0]);
    setLd(d); setPp(d.pStart); setHasKey(false); setTimer(60); setExpl(false); setDigMsg(null); setLvlPts(0); setDigs(0); setPerfect(false); setHintOn(false);
    setScreen("riddle");
  }, []);

  const startLvl = useCallback((n, o) => {
    const d = genLevel(n, o[n]);
    setLd(d); setPp(d.pStart); setHasKey(false); setTimer(60); setExpl(false); setDigMsg(null); setLvlPts(0); setDigs(0); setPerfect(false); setHintOn(false);
    setScreen("riddle");
  }, []);

  const beginPlay = useCallback(() => {
    sfx.move();
    setScreen("playing");
    if (timerRef.current) clearInterval(timerRef.current);
    stRef.current = Date.now();
    timerRef.current = setInterval(() => {
      const el = Math.floor((Date.now() - stRef.current) / 1000);
      const rem = Math.max(0, 60 - el);
      setTimer(rem);
      if (rem <= 0) {
        clearInterval(timerRef.current);
        sfx.boom();
        setExpl(true);
        setTimeout(() => {
          setExpl(false);
          const g = gs.current;
          if (g.ld) { setPp(g.ld.pStart); setHasKey(false); setTimer(60); setDigMsg(null); setDigs(0); setPerfect(false); setScreen("riddle"); }
        }, 2200);
      }
    }, 100);
  }, []);

  const doDig = useCallback(() => {
    const g = gs.current;
    if (g.screen !== "playing" || g.hasKey || !g.ld) return;
    const hit = g.pp.gx === g.ld.keyPos.gx && g.pp.gy === g.ld.keyPos.gy;
    setDigFx({ gx: g.pp.gx, gy: g.pp.gy, key: hit, n: Date.now() });
    if (hit) {
      sfx.key();
      if (g.digs === 0) setPerfect(true);
      setHasKey(true); setDigMsg("🔑 KEY FOUND! To the gate!");
      setTimeout(() => setDigMsg(null), 2500);
    } else {
      sfx.fail();
      setDigs(d => d + 1);
      setDigMsg("Nothing buried here...");
      setTimeout(() => setDigMsg(null), 700);
    }
  }, []);

  const useHint = useCallback(() => {
    if (hints <= 0 || hintOn || screen !== "playing" || hasKey) return;
    sfx.hint();
    setHints(h => h - 1);
    setHintOn(true);
    setTimeout(() => setHintOn(false), 2200);
  }, [hints, hintOn, screen, hasKey]);

  const doGate = useCallback(() => {
    const g = gs.current;
    if (!g.hasKey || g.screen !== "playing" || !g.ld) return;
    if (g.pp.gx === g.ld.gatePos.gx && g.pp.gy === g.ld.gatePos.gy) {
      clearInterval(timerRef.current);
      sfx.gate();
      const el = 60 - g.timer;
      const base = calcPts(el);
      const bonus = g.digs === 0 ? 10 : 0;
      const pts = base + bonus;
      setLvlPts(pts); setTotPts(p => p + pts);
      setScores(s => [...s, { level: lvl + 1, time: el, points: pts, stars: starsFor(el), perfect: bonus > 0 }]);
      setScreen("levelComplete");
    }
  }, [lvl]);

  const nextLvl = useCallback(() => {
    const n = lvl + 1;
    if (n >= 10) { sfx.win(); setScreen("victory"); }
    else { setLvl(n); startLvl(n, themeOrd); }
  }, [lvl, themeOrd, startLvl]);

  const move = useCallback((dx, dy) => {
    sfx.move();
    setPp(p => ({ gx: Math.max(0, Math.min(GRID - 1, p.gx + dx)), gy: Math.max(0, Math.min(GRID - 1, p.gy + dy)) }));
  }, []);

  useEffect(() => {
    const h = (e) => {
      const g = gs.current;
      if (g.screen === "riddle" && e.code === "Space") { e.preventDefault(); beginPlay(); return; }
      if (g.screen === "levelComplete" && e.code === "Space") { e.preventDefault(); nextLvl(); return; }
      if (g.screen !== "playing") return;
      const dirs = { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
      if (dirs[e.code]) { e.preventDefault(); move(dirs[e.code][0], dirs[e.code][1]); }
      if (e.code === "Space") { e.preventDefault(); doDig(); }
      if (e.code === "KeyH") { e.preventDefault(); useHint(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [doDig, beginPlay, nextLvl, move, useHint]);

  useEffect(() => {
    if (screen === "playing" && hasKey && ld && pp.gx === ld.gatePos.gx && pp.gy === ld.gatePos.gy) doGate();
  }, [pp, screen, hasKey, doGate, ld]);

  useEffect(() => {
    if (screen !== "victory") return;
    const g = gs.current;
    const totalStars = g.scores.reduce((a, s) => a + s.stars, 0);
    const p = { bestGold: 0, bestStars: 0, crowns: 0, streak: 0, daily: null, ...(g.progress || {}) };
    p.crowns += 1;
    p.bestGold = Math.max(p.bestGold, g.totPts);
    p.bestStars = Math.max(p.bestStars, totalStars);
    if (g.mode === "daily") {
      const today = todayStr();
      if (!p.daily || p.daily.date !== today) {
        p.streak = p.daily && p.daily.date === yesterdayStr() ? p.streak + 1 : 1;
        p.daily = { date: today, gold: g.totPts, stars: totalStars };
      } else if (g.totPts > p.daily.gold) {
        p.daily = { ...p.daily, gold: g.totPts, stars: totalStars };
      }
    }
    setProgress(p);
    saveProgress(p);
  }, [screen]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let sx = 0, sy = 0;
    const ts = (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; };
    const te = (e) => {
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
      if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 1 : -1, 0);
      else move(0, dy > 0 ? 1 : -1);
    };
    el.addEventListener("touchstart", ts, { passive: true });
    el.addEventListener("touchend", te, { passive: true });
    return () => { el.removeEventListener("touchstart", ts); el.removeEventListener("touchend", te); };
  }, [move]);

  const display = "'Cinzel', 'Georgia', serif";
  const body = "'IM Fell English', 'Georgia', serif";
  const goldBtn = { padding: "14px 42px", fontSize: 17, fontWeight: 800, fontFamily: display, letterSpacing: 2, background: "linear-gradient(170deg,#f6d77a 0%,#d9a23b 45%,#a8732a 100%)", border: "1px solid #6e4a16", borderRadius: 8, color: "#2a1604", cursor: "pointer", boxShadow: "0 4px 0 #6e4a16, 0 8px 22px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.55)", textTransform: "uppercase" };
  const brassBtn = { width: 56, height: 44, fontSize: 18, fontWeight: 800, borderRadius: 10, cursor: "pointer", background: "linear-gradient(180deg,#5a4630,#3a2c1c)", color: "#e8c878", border: "1px solid #7a6240", boxShadow: "0 3px 0 #241a0e, inset 0 1px 0 rgba(255,255,255,0.15)", userSelect: "none", WebkitUserSelect: "none", touchAction: "manipulation" };
  const pageBg = (extra) => ({ width: "100%", minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: body, color: "#f0e2c0", padding: 20, position: "relative", overflow: "hidden", background: extra || "radial-gradient(120% 90% at 50% 0%, #2a1c46 0%, #160e2a 55%, #0a0618 100%)" });

  const fonts = (<style>{`
    @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@600;800&family=IM+Fell+English:ital@0;1&display=swap');
    @keyframes floatKey { 0%,100%{transform:translateY(0) rotate(-8deg)} 50%{transform:translateY(-12px) rotate(8deg)} }
    @keyframes pulseGold { 0%,100%{box-shadow:0 0 0 0 rgba(255,210,80,0.0)} 50%{box-shadow:0 0 18px 6px rgba(255,210,80,0.75)} }
    @keyframes pulseRed { 0%,100%{opacity:1} 50%{opacity:0.45} }
    @keyframes digPop { 0%{transform:scale(0.3);opacity:1} 70%{transform:scale(1.25);opacity:1} 100%{transform:scale(1.5);opacity:0} }
    @keyframes sparkle { 0%{transform:scale(0) rotate(0deg);opacity:1} 100%{transform:scale(2.2) rotate(180deg);opacity:0} }
    @keyframes shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-7px)} 40%{transform:translateX(7px)} 60%{transform:translateX(-5px)} 80%{transform:translateX(5px)} }
    @keyframes fadeUp { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:translateY(0)} }
    @keyframes torchFlick { 0%,100%{opacity:0.92} 50%{opacity:1} }
    @keyframes emberRise { 0%{transform:translateY(0);opacity:0.8} 100%{transform:translateY(-90px);opacity:0} }
    @media (prefers-reduced-motion: reduce) { *{animation-duration:0.001s !important; transition-duration:0.001s !important} }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #0a0618; }
  `}</style>);

  if (screen === "title") {
    return (
      <div style={pageBg()}>
        {fonts}
        {[...Array(8)].map((_, i) => (<div key={i} style={{ position: "absolute", left: `${8 + i * 12}%`, bottom: -10, width: 4, height: 4, borderRadius: "50%", background: "#ffb84a", animation: `emberRise ${4 + (i % 3)}s linear ${i * 0.7}s infinite`, opacity: 0.7 }} />))}
        <div style={{ fontSize: 64, animation: "floatKey 3.4s ease-in-out infinite", filter: "drop-shadow(0 0 22px rgba(255,210,80,0.6))", marginBottom: 4 }}>🗝️</div>
        <h1 style={{ fontFamily: display, fontSize: "clamp(34px,8vw,58px)", fontWeight: 800, letterSpacing: 4, margin: "4px 0 2px", background: "linear-gradient(180deg,#fbe7a6 0%,#e0a93f 55%,#9c6a1e 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", textAlign: "center" }}>RIDDLE &amp; DIG</h1>
        <div style={{ width: 220, height: 2, background: "linear-gradient(90deg,transparent,#caa24a,transparent)", margin: "6px 0 12px" }} />
        <p style={{ fontStyle: "italic", fontSize: 18, opacity: 0.85, marginBottom: 20, textAlign: "center", maxWidth: 440 }}>Ten enchanted realms. Ten buried keys. One clock that never forgives.</p>
        <div style={{ background: "rgba(20,12,38,0.7)", border: "1px solid rgba(220,170,80,0.35)", borderRadius: 12, padding: "16px 24px", marginBottom: 22, maxWidth: 400, lineHeight: 1.85, fontSize: 14, boxShadow: "inset 0 0 30px rgba(0,0,0,0.5)", animation: "fadeUp 0.6s ease both" }}>
          <div>⚔️ <b>Move</b> — WASD / arrows / swipe</div>
          <div>⛏️ <b>Dig</b> — SPACE or the DIG button</div>
          <div>📜 <b>Hint</b> — H key, 3 per quest</div>
          <div style={{ marginTop: 6, opacity: 0.8 }}>Solve the riddle → dig the key → unlock the gate</div>
          <div style={{ opacity: 0.8 }}>60s per realm · faster = more gold · first-try dig = <b>+10 bonus</b></div>
        </div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
          <button onClick={() => startGame("daily")} style={goldBtn}>📅 Daily Quest #{dailyNum()}</button>
          <button onClick={() => startGame("free")} style={{ ...goldBtn, background: "linear-gradient(180deg,#5a4630,#3a2c1c)", color: "#e8c878", boxShadow: "0 4px 0 #241a0e, 0 8px 22px rgba(0,0,0,0.5)" }}>Free Play</button>
        </div>
        <div style={{ marginTop: 14, fontSize: 13, fontStyle: "italic", opacity: 0.65, textAlign: "center", lineHeight: 1.8 }}>
          {progress?.daily?.date === todayStr() && <div style={{ color: "#7ce8a0" }}>✓ Today's daily complete — {progress.daily.gold} gold, {progress.daily.stars}/30 ⭐</div>}
          {progress && (progress.crowns > 0) && (<div>👑 {progress.crowns} crown{progress.crowns === 1 ? "" : "s"} · 💰 best {progress.bestGold} · ⭐ best {progress.bestStars}/30{progress.streak > 1 ? ` · 🔥 ${progress.streak}-day streak` : ""}</div>)}
          {!progress && <div>The daily quest is the same map for every adventurer.</div>}
        </div>
      </div>
    );
  }

  if (screen === "riddle" && ld) {
    return (
      <div style={pageBg(ld.theme.sky)}>
        {fonts}
        <div style={{ fontFamily: display, fontSize: 13, letterSpacing: 3, opacity: 0.6, marginBottom: 4, textTransform: "uppercase" }}>{mode === "daily" ? `Daily #${dailyNum()} · ` : ""}Realm {lvl + 1} of 10 — {ld.theme.name}</div>
        <div style={{ fontSize: 14, opacity: 0.45, marginBottom: 20 }}>Gold so far: {totPts} · Hints left: {"📜".repeat(hints) || "none"}</div>
        <div style={{ position: "relative", background: "linear-gradient(170deg,#f3e6c2 0%,#e7d4a4 60%,#d9c28c 100%)", borderRadius: 6, padding: "38px 38px 46px", maxWidth: 470, width: "100%", textAlign: "center", color: "#3a2a12", boxShadow: "0 18px 50px rgba(0,0,0,0.6)", animation: "fadeUp 0.5s ease both" }}>
          <div style={{ position: "absolute", top: -1, left: 16, right: 16, height: 8, background: "repeating-linear-gradient(90deg,#caa86a 0 12px,#e7d4a4 12px 24px)", borderRadius: "0 0 4px 4px", opacity: 0.6 }} />
          <div style={{ fontFamily: display, fontSize: 12, letterSpacing: 4, textTransform: "uppercase", opacity: 0.5, marginBottom: 12 }}>— An Ancient Riddle —</div>
          <div style={{ fontSize: "clamp(20px,5vw,27px)", fontStyle: "italic", lineHeight: 1.55, marginBottom: 24 }}>"{ld.riddle}"</div>
          <button onClick={beginPlay} style={{ ...goldBtn, padding: "12px 34px", fontSize: 15 }}>Unfurl the Map</button>
          <div style={{ marginTop: 10, fontSize: 12, opacity: 0.5 }}>or press SPACE</div>
          <div style={{ position: "absolute", bottom: -16, right: 26, width: 44, height: 44, borderRadius: "50%", background: "radial-gradient(circle at 35% 30%, #d04438, #7a1810)", boxShadow: "0 4px 10px rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", color: "#f3d0b0", fontFamily: display, fontWeight: 800, fontSize: 18 }}>R</div>
        </div>
      </div>
    );
  }

  if (screen === "playing" && ld) {
    const torchX = pp.gx * cellSz + cellSz / 2;
    const torchY = pp.gy * cellSz + cellSz / 2;
    const eSz = Math.max(15, Math.floor(cellSz * 0.66));
    return (
      <div ref={containerRef} style={{ ...pageBg(ld.theme.sky), justifyContent: "flex-start", paddingTop: 10, touchAction: "none" }}>
        {fonts}
        <div style={{ width: boardSz + 16, maxWidth: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 14px", marginBottom: 6, borderRadius: 10, background: "linear-gradient(180deg,#3a2c1a,#241a0e)", border: "1px solid rgba(220,170,80,0.4)", boxShadow: "0 4px 14px rgba(0,0,0,0.5)", fontFamily: display }}>
          <div style={{ fontSize: 12, letterSpacing: 1, color: "#e8c878" }}>
            <div style={{ opacity: 0.7 }}>REALM {lvl + 1}/10</div>
            <div style={{ fontSize: 11, opacity: 0.5, fontFamily: body, fontStyle: "italic" }}>{ld.theme.name}</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ fontSize: 13, color: "#ffd700" }}>💰 {totPts}</div>
            {hasKey && <div style={{ fontSize: 18, filter: "drop-shadow(0 0 8px rgba(255,210,80,0.8))" }}>🗝️</div>}
            <button onClick={useHint} disabled={hints <= 0 || hasKey} style={{ background: "none", border: "1px solid rgba(220,170,80,0.4)", borderRadius: 8, padding: "3px 7px", cursor: hints > 0 && !hasKey ? "pointer" : "default", color: "#e8c878", fontSize: 12, opacity: hints > 0 && !hasKey ? 1 : 0.35, fontFamily: display }}>📜×{hints}</button>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 14 }}>⏳</span>
            <span style={{ fontSize: 24, fontWeight: 800, fontVariantNumeric: "tabular-nums", color: timer <= 10 ? "#ff4040" : timer <= 20 ? "#ffaa30" : "#f0e2c0", animation: timer <= 10 ? "pulseRed 0.8s infinite" : "none" }}>{timer}</span>
          </div>
        </div>
        <div style={{ width: boardSz + 16, maxWidth: "100%", textAlign: "center", fontStyle: "italic", fontSize: "clamp(12px,3.2vw,14px)", color: "#e7d4a4", opacity: 0.9, marginBottom: 6, padding: "0 8px", lineHeight: 1.3 }}>"{ld.riddle}"</div>
        <div style={{ position: "relative", padding: 8, borderRadius: 10, background: "linear-gradient(160deg,#4a3a22,#2a1e10)", boxShadow: "0 10px 40px rgba(0,0,0,0.65)", border: "1px solid rgba(230,190,110,0.5)", animation: expl ? "shake 0.45s ease" : "none" }}>
          {["-4px,-4px", "calc(100% - 8px),-4px", "-4px,calc(100% - 8px)", "calc(100% - 8px),calc(100% - 8px)"].map((t, i) => { const [x, y] = t.split(","); return <div key={i} style={{ position: "absolute", left: x, top: y, width: 12, height: 12, transform: "rotate(45deg)", background: "linear-gradient(135deg,#f0cf7a,#a8762c)", border: "1px solid #6e4a16", zIndex: 5 }} />; })}
          <div style={{ position: "relative", width: boardSz, height: boardSz, overflow: "hidden", borderRadius: 4 }}>
            <div style={{ position: "absolute", inset: 0, display: "grid", gridTemplateColumns: `repeat(${GRID},${cellSz}px)` }}>
              {[...Array(GRID * GRID)].map((_, i) => { const gx = i % GRID, gy = Math.floor(i / GRID); return <div key={i} style={{ width: cellSz, height: cellSz, background: (gx + gy) % 2 === 0 ? ld.theme.ground : ld.theme.groundAlt, boxShadow: "inset 0 0 4px rgba(0,0,0,0.12)" }} />; })}
            </div>
            <div style={{ position: "absolute", left: ld.gatePos.gx * cellSz, top: ld.gatePos.gy * cellSz, width: cellSz, height: cellSz, display: "flex", alignItems: "center", justifyContent: "center", fontSize: eSz, background: hasKey ? "rgba(60,255,120,0.28)" : "rgba(255,220,60,0.18)", borderRadius: 4, animation: hasKey ? "pulseGold 1.2s infinite" : "none", zIndex: 2 }}>{hasKey ? "🚪" : "🔒"}</div>
            {ld.lms.map(lm => { const isHint = hintOn && lm.type === ld.tType; return (<div key={lm.id} style={{ position: "absolute", left: lm.gx * cellSz, top: lm.gy * cellSz, width: cellSz, height: cellSz, display: "flex", alignItems: "center", justifyContent: "center", fontSize: eSz, lineHeight: 1, zIndex: 2, borderRadius: 6, animation: isHint ? "pulseGold 0.8s infinite" : "none", filter: lm.draw.startsWith("svg:") ? "none" : "drop-shadow(0 2px 2px rgba(0,0,0,0.4))" }}>{lm.draw.startsWith("svg:") ? <SvgIcon kind={lm.draw.slice(4)} color={lm.color} size={Math.floor(cellSz * 0.92)} /> : lm.draw}</div>); })}
            {digFx && (<div key={digFx.n} style={{ position: "absolute", left: digFx.gx * cellSz, top: digFx.gy * cellSz, width: cellSz, height: cellSz, display: "flex", alignItems: "center", justifyContent: "center", fontSize: eSz, zIndex: 4, pointerEvents: "none", animation: `${digFx.key ? "sparkle" : "digPop"} 0.7s ease-out both` }}>{digFx.key ? "✨" : "🕳️"}</div>)}
            <div style={{ position: "absolute", left: 0, top: 0, width: cellSz, height: cellSz, transform: `translate(${pp.gx * cellSz}px, ${pp.gy * cellSz}px)`, transition: "transform 0.14s ease", display: "flex", alignItems: "center", justifyContent: "center", fontSize: Math.floor(eSz * 1.05), zIndex: 3, filter: "drop-shadow(0 0 8px rgba(255,230,120,0.85))" }}>🧙</div>
            <div style={{ position: "absolute", left: 0, top: 0, width: boardSz * 3, height: boardSz * 3, transform: `translate(${torchX - boardSz * 1.5}px, ${torchY - boardSz * 1.5}px)`, transition: "transform 0.14s ease", pointerEvents: "none", zIndex: 4, background: `radial-gradient(circle at center, rgba(255,200,110,0.10) 0%, rgba(10,6,20,0) ${Math.max(10, cellSz * 0.16)}%, rgba(10,6,20,0.34) ${Math.max(16, cellSz * 0.26)}%, rgba(8,5,16,0.62) 38%)`, animation: "torchFlick 2.6s ease-in-out infinite" }} />
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 4, boxShadow: "inset 0 0 60px rgba(0,0,0,0.55)" }} />
            {digMsg && (<div style={{ position: "absolute", top: 10, left: 0, right: 0, textAlign: "center", zIndex: 6, pointerEvents: "none" }}><span style={{ fontFamily: display, fontSize: Math.max(14, cellSz * 0.44), fontWeight: 800, color: digMsg.includes("KEY") ? "#ffd700" : "#f0e2c0", textShadow: "0 2px 6px #000, 0 0 14px rgba(0,0,0,0.9)", letterSpacing: 1 }}>{digMsg}</span></div>)}
            {expl && (<div style={{ position: "absolute", inset: 0, zIndex: 7, background: "rgba(8,4,12,0.72)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}><div style={{ fontSize: cellSz * 1.6 }}>💥</div><div style={{ fontFamily: display, fontSize: Math.max(20, cellSz * 0.7), fontWeight: 800, color: "#ff4040", letterSpacing: 3, textShadow: "0 0 18px rgba(255,60,40,0.7)" }}>TIME'S UP</div><div style={{ fontStyle: "italic", fontSize: 14, opacity: 0.7, marginTop: 6 }}>The realm resets...</div></div>)}
          </div>
        </div>
        <div style={{ marginTop: 8, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
          <button onPointerDown={() => move(0, -1)} style={brassBtn}>▲</button>
          <div style={{ display: "flex", gap: 4 }}>
            <button onPointerDown={() => move(-1, 0)} style={brassBtn}>◀</button>
            <button onPointerDown={doDig} style={{ ...brassBtn, width: 76, background: "linear-gradient(170deg,#f6d77a,#a8732a)", color: "#2a1604", fontFamily: display, fontSize: 14, letterSpacing: 1 }}>⛏ DIG</button>
            <button onPointerDown={() => move(1, 0)} style={brassBtn}>▶</button>
          </div>
          <button onPointerDown={() => move(0, 1)} style={brassBtn}>▼</button>
        </div>
      </div>
    );
  }

  if (screen === "levelComplete") {
    const last = scores[scores.length - 1];
    return (
      <div style={pageBg("radial-gradient(120% 90% at 50% 0%, #14402a 0%, #0a2618 60%, #051208 100%)")}>
        {fonts}
        <div style={{ fontSize: 50, marginBottom: 4, filter: "drop-shadow(0 0 18px rgba(255,210,80,0.6))" }}>🗝️</div>
        <h2 style={{ fontFamily: display, fontSize: 30, fontWeight: 800, letterSpacing: 2, margin: "0 0 2px", color: "#f6e2a8" }}>Realm {lvl + 1} Conquered</h2>
        <div style={{ fontStyle: "italic", fontSize: 15, opacity: 0.6, marginBottom: 6 }}>{ld?.theme.name}</div>
        <div style={{ fontSize: 24, letterSpacing: 4, marginBottom: 14 }}>{last ? "⭐".repeat(last.stars) + "☆".repeat(3 - last.stars) : ""}</div>
        <div style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(220,170,80,0.3)", borderRadius: 12, padding: "18px 36px", textAlign: "center", marginBottom: 16, animation: "fadeUp 0.5s ease both" }}>
          <div style={{ fontSize: 14, opacity: 0.55 }}>Time: {60 - timer}s</div>
          <div style={{ fontFamily: display, fontSize: 44, fontWeight: 800, color: "#ffd700", margin: "2px 0", textShadow: "0 0 20px rgba(255,210,80,0.45)" }}>+{lvlPts}</div>
          {perfect && <div style={{ fontSize: 13, color: "#7ce8a0", fontWeight: 700 }}>⛏️ Perfect Dig! +10 bonus</div>}
          <div style={{ fontSize: 14, opacity: 0.55, marginTop: 4 }}>Total gold: {totPts}</div>
        </div>
        <button onClick={nextLvl} style={goldBtn}>{lvl + 1 >= 10 ? "Claim the Crown" : "Next Realm →"}</button>
        <div style={{ marginTop: 8, fontSize: 12, opacity: 0.35 }}>or press SPACE</div>
      </div>
    );
  }

  if (screen === "victory") {
    const totalStars = scores.reduce((a, s) => a + s.stars, 0);
    const isBest = progress && totPts >= progress.bestGold;
    const shareText = mode === "daily"
      ? `👑 Riddle & Dig Daily #${dailyNum()} — ${totPts} gold, ${totalStars}/30 ⭐${progress?.streak > 1 ? ` (🔥 ${progress.streak}-day streak)` : ""}\nhttps://riddle-dig.vercel.app/`
      : `👑 Riddle & Dig: ${totPts} gold, ${totalStars}/30 ⭐! Can you beat my quest?\nhttps://riddle-dig.vercel.app/`;
    return (
      <div style={pageBg("radial-gradient(120% 90% at 50% 0%, #3a2a08 0%, #221604 60%, #0e0902 100%)")}>
        {fonts}
        <div style={{ fontSize: 62, marginBottom: 4, filter: "drop-shadow(0 0 26px rgba(255,210,80,0.8))" }}>👑</div>
        <h1 style={{ fontFamily: display, fontSize: "clamp(28px,7vw,42px)", fontWeight: 800, letterSpacing: 3, margin: "0 0 4px", background: "linear-gradient(180deg,#fff2c2,#e0a93f,#9c6a1e)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>YOU ARE CROWNED</h1>
        {mode === "daily" && <div style={{ fontFamily: display, fontSize: 13, letterSpacing: 3, color: "#7ce8a0", marginBottom: 2 }}>📅 DAILY QUEST #{dailyNum()}{progress?.streak > 1 ? ` · 🔥 ${progress.streak}-DAY STREAK` : ""}</div>}
        <p style={{ fontStyle: "italic", fontSize: 16, opacity: 0.7, marginBottom: 16 }}>All ten realms lie open behind you.</p>
        <div style={{ background: "rgba(255,215,0,0.08)", border: "1px solid rgba(255,215,0,0.3)", borderRadius: 12, padding: "14px 36px", marginBottom: 12, textAlign: "center" }}>
          <div style={{ fontFamily: display, fontSize: 48, fontWeight: 800, color: "#ffd700" }}>{totPts}</div>
          <div style={{ fontSize: 13, opacity: 0.5 }}>gold of a possible 1100 · {totalStars}/30 ⭐</div>
          {isBest && <div style={{ fontSize: 13, color: "#7ce8a0", fontWeight: 700, marginTop: 4 }}>✨ New personal best!</div>}
          {progress && !isBest && <div style={{ fontSize: 12, opacity: 0.45, marginTop: 4 }}>Personal best: {progress.bestGold} gold</div>}
        </div>
        <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: 10, padding: "12px 18px", marginBottom: 18, maxWidth: 380, width: "100%" }}>
          {scores.map((s, i) => (<div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "3px 0", borderBottom: i < scores.length - 1 ? "1px solid rgba(255,255,255,0.06)" : "none", fontSize: 13 }}><span style={{ fontFamily: display, letterSpacing: 1 }}>Realm {s.level}</span><span style={{ fontSize: 11 }}>{"⭐".repeat(s.stars)}</span><span style={{ opacity: 0.4 }}>{s.time}s</span><span style={{ color: "#ffd700" }}>+{s.points}{s.perfect ? " ⛏️" : ""}</span></div>))}
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
          <button onClick={() => { navigator.clipboard?.writeText(shareText); alert("Copied to clipboard!"); }} style={{ ...goldBtn, fontSize: 14, padding: "12px 26px", background: "linear-gradient(170deg,#7a98d8,#3a5494)", color: "#fff", boxShadow: "0 4px 0 #243460, 0 8px 22px rgba(0,0,0,0.5)" }}>📤 Share</button>
          <button onClick={() => startGame("free")} style={{ ...goldBtn, fontSize: 14, padding: "12px 26px" }}>🔄 Free Play</button>
          <button onClick={() => setScreen("title")} style={{ ...goldBtn, fontSize: 14, padding: "12px 26px", background: "linear-gradient(180deg,#5a4630,#3a2c1c)", color: "#e8c878", boxShadow: "0 4px 0 #241a0e, 0 8px 22px rgba(0,0,0,0.5)" }}>🏠 Title</button>
        </div>
      </div>
    );
  }

  return null;
}

// Break the data centre: the rules. Plain JavaScript with no React and no browser, so it runs in the page and in node.
// Part one is the town: walk Hensen Juang between places and spend three action points a week. Build reaches 100 and
// you fail into part two; public support reaches 100 and you win. Part two is the data centre at night: reach the
// stations, sabotage them, keep out of the flashlights, and get out before dawn.
//
// Every place, action, event and station is keyed by the id of its record in public/database/world.json (or
// course.json). The page reads those records and shows their titles, descriptions and sources; the numbers are here.

// --- randomness, seeded so a game can be replayed ---------------------------------------------------------------
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const shuffle = (list, r) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// =================================================================================================================
// PART ONE: THE TOWN
// =================================================================================================================

export const AP_PER_WEEK = 3;
export const LAST_WEEK = 8; // the developer's opening date, before anything slows it
export const LATEST_WEEK = 10; // slowing and stopping the build can push the opening back this far, no further
// The week the developer opens, whatever is built: every 3 points of slowing and every week stopped push it back a week.
export const finishWeek = (c) => Math.min(LATEST_WEEK, LAST_WEEK + Math.floor((c.slow || 0) / 3) + (c.stopped || 0));
export const BUILD_RATE = 12; // build added each week before anything slows it
export const FATIGUE = 2; // support lost each week: people get tired

// The town, on a grid of tiles. Each place is a block with a door; walk to the door and press E.
export const TOWN = { w: 48, h: 30, start: { x: 23.5, y: 14.5 } };
export const PLACES = [
  { id: "homes", name: "Elm Street", kind: "homes", x: 2, y: 2, w: 17, h: 8, door: { x: 10, y: 10 }, record: "local-communities" },
  { id: "hall", name: "Town hall", kind: "civic", x: 26, y: 2, w: 9, h: 8, door: { x: 30, y: 10 }, record: "loudoun-county-data-centre-rules" },
  { id: "tower", name: "Investor tower", kind: "tower", x: 38, y: 1, w: 8, h: 9, door: { x: 41, y: 10 }, record: "building-a-data-centre" },
  { id: "court", name: "Courthouse", kind: "civic", x: 2, y: 18, w: 8, h: 6, door: { x: 6, y: 17 }, record: "prince-william-digital-gateway" },
  { id: "permits", name: "Permit office", kind: "civic", x: 12, y: 18, w: 8, h: 6, door: { x: 16, y: 17 }, record: "tucson-project-blue" },
  { id: "union", name: "Union hall", kind: "shop", x: 2, y: 25, w: 8, h: 4, door: { x: 10, y: 26 }, record: "tsmc-arizona-construction-unions" },
  { id: "hardware", name: "Hardware store", kind: "shop", x: 12, y: 25, w: 4, h: 4, door: { x: 14, y: 24 }, record: null },
  { id: "ledger", name: "The Ledger", kind: "shop", x: 17, y: 25, w: 4, h: 4, door: { x: 19, y: 24 }, record: "data-center-watch" },
  { id: "site", name: "The site", kind: "site", x: 27, y: 18, w: 19, h: 11, door: { x: 26, y: 23 }, record: "hyperscale-data-centre" },
];
export const placeById = (id) => PLACES.find((p) => p.id === id);

// Is a point of the town walkable? Inside the map and not inside a block.
export function townFree(x, y) {
  if (x < 0.3 || y < 0.3 || x > TOWN.w - 0.3 || y > TOWN.h - 0.3) return false;
  for (const p of PLACES) if (x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h) return false;
  return true;
}
// The place whose door is within reach.
export function placeAt(x, y) {
  let best = null;
  for (const p of PLACES) {
    const d = Math.hypot(x - (p.door.x + 0.5), y - (p.door.y + 0.5));
    if (d < 1.6 && (!best || d < best.d)) best = { place: p, d };
  }
  return best?.place || null;
}

// The tools you can buy for part two, in case the campaign fails.
export const TOOLS = {
  cutters: { name: "Bolt cutters", icon: "✂", use: "cut the generator yard's fuel line in 3 seconds instead of 7" },
  laptop: { name: "A laptop", icon: "▣", use: "turn the chillers off from their control panel, quietly, in 3 seconds" },
  wrench: { name: "A pipe wrench", icon: "⚒", use: "close the cooling tower's water valve in 2.5 seconds" },
  phones: { name: "Two cheap phones", icon: "☎", use: "press Q to throw one: it rings, and the guards go to look" },
  vest: { name: "A hi-vis vest and a clipboard", icon: "▤", use: "the flashlights take twice as long to make anyone suspicious" },
};
// The people you can bring in.
export const ALLIES = {
  electrician: { name: "The retired electrician", icon: "⚡", use: "knows which breaker is the main feed: the power goes in 2 seconds, and she says the generators haven't been tested (a black token in the bag)" },
  steward: { name: "The union steward", icon: "✊", use: "press C once: a shift change, and every guard walks back to the security office for 12 seconds" },
  reporter: { name: "The reporter", icon: "✎", use: "press C once: she rings the front gate with questions, and the nearest guard goes to answer" },
};

// What you can do at each place. cost is in action points; once means once a game; needs is a condition.
// Effects: support, build (a one-time change), slow (build rate lowered for good), freeze (weeks with no building),
// tool, ally, bag (tokens added to the backup bag: positive is black).
export const ACTIONS = [
  // Elm Street
  { id: "knock", place: "homes", record: "local-communities", label: "Knock on doors", cost: 1, support: 7, fades: 1 },
  { id: "watch", place: "homes", record: "data-center-watch", label: "Hand out the Data Center Watch numbers", cost: 1, support: 5, once: true, note: "The paper picks it up at the end of the week: +3 more." },
  { id: "electrician", place: "homes", record: "local-communities", label: "Ask the retired electrician at number 12 to help", cost: 1, ally: "electrician", once: true },
  // Town hall
  { id: "byright", place: "hall", record: "loudoun-county-data-centre-rules", label: "Ask the council to end automatic approval", cost: 2, support: 4, slow: 3, once: true },
  { id: "taxbreak", place: "hall", record: "georgia-data-centre-tax-break-veto", label: "Fight the tax break", cost: 1, support: 3, slow: 1, once: true },
  { id: "packed", place: "hall", record: "tucson-project-blue", label: "Pack the council meeting", cost: 2, support: 13, fades: 3, needs: { support: 35 }, needsText: "The council only listens to a full room: needs 35% support." },
  // Permit office
  { id: "water", place: "permits", record: "data-centre-water-use", label: "Challenge the water permit", cost: 1, build: -8, support: 2, once: true },
  { id: "air", place: "permits", record: "xai-memphis-turbines", label: "Challenge the turbines' air permit", cost: 1, build: -10, support: 4, once: true, needs: { flag: "turbines" }, needsText: "Only once the gas turbines have arrived." },
  { id: "grid", place: "permits", record: "ireland-data-centre-grid-rules", label: "Demand the data centre brings its own power", cost: 2, slow: 3, once: true },
  { id: "plans", place: "permits", record: null, idea: "infrastructural-inversion", label: "Pull the building's plans from the file", cost: 1, once: true, flag: "plans", note: "At night, your map of the building shows the night shift's rounds." },
  // Courthouse
  { id: "lawsuit", place: "court", record: "prince-william-digital-gateway", label: "Take the county to court", cost: 2, lawsuit: true, once: true, note: "The better your support, the likelier the judge stops the build for two weeks." },
  // Union hall
  { id: "trades", place: "union", record: "tsmc-arizona-construction-unions", label: "Talk to the building trades", cost: 1, slow: 1, ally: "steward", once: true },
  { id: "strike", place: "union", record: "tsmc-arizona-construction-unions", label: "Call a strike on the site", cost: 2, freeze: 1, support: -3, once: true, needs: { ally: "steward" }, needsText: "Needs the union steward on your side first." },
  // Hardware store
  ...Object.keys(TOOLS).map((t) => ({ id: `buy-${t}`, place: "hardware", record: null, label: `Buy ${TOOLS[t].name.toLowerCase()}`, cost: 1, tool: t, once: true, note: `For later, if it comes to it: ${TOOLS[t].use}.` })),
  // The Ledger
  { id: "letter", place: "ledger", record: "local-communities", label: "Write a letter to the editor", cost: 1, support: 4, fades: 1 },
  { id: "reporter", place: "ledger", record: "data-center-watch", label: "Bring the reporter in", cost: 1, support: 3, ally: "reporter", once: true },
  // Investor tower
  { id: "boardroom", place: "tower", record: "building-a-data-centre", label: "Go up to the boardroom", cost: 3, boardroom: true, once: true, needs: { support: 50, fullWeek: true, buildUnder: 50 }, needsText: "The board sees you once: only once the town is behind you (50% support), and only while the building is less than half built (once it is half up, they won't walk away). It takes the whole week." },
  // The site
  { id: "look", place: "site", record: "building-a-data-centre", label: "Look through the fence", cost: 0, look: true },
];
export const actionById = (id) => ACTIONS.find((a) => a.id === id);

// The kit a table gets if it skips straight to part two, so the tools and an ally are seen.
export const DEFAULT_KIT = { tools: ["phones", "vest"], allies: ["electrician"] };
// Who walks beside Hensen in part two, played by a second player on the arrow keys: the first person recruited in
// the town, or else a night-shift technician who has had enough.
export const SIDEKICKS = {
  electrician: { name: "The electrician", short: "Electrician", icon: "⚡" },
  steward: { name: "The union steward", short: "Steward", icon: "✊" },
  reporter: { name: "The reporter", short: "Reporter", icon: "✎" },
  technician: { name: "A night-shift technician who has had enough", short: "Technician", icon: "☕" },
};
export const sidekickOf = (allies) => ["electrician", "steward", "reporter"].find((a) => allies.includes(a)) || "technician";

// What happens in the world at the end of a week, drawn at random. Each is a record.
export const WEEK_EVENTS = [
  { id: "turbines", record: "onsite-gas-for-data-centres", title: "Gas turbines arrive at the site, to run it before the grid line is ready", build: 8, flag: "turbines" },
  { id: "backlog", record: "gas-turbine-backlog", title: "The developer's order of new turbines is stuck in the backlog", build: -5 },
  { id: "credits", record: "georgia-data-centre-tax-break-veto", title: "The state offers the developer a sales-tax break", build: 6 },
  { id: "queue", record: "grid-operators", title: "The utility says the new power line will take longer than promised", build: -6 },
  { id: "bills", record: "dominion-data-centre-demand", title: "Power bills go up, and people ask why", support: 6 },
  { id: "dry", record: "data-centre-water-use", title: "A dry month: the town is asked to save water", support: 6 },
  { id: "jobs", record: "local-communities", title: "The developer promises jobs and a new school roof", support: -6 },
  { id: "alley", record: "data-center-alley", title: "Crews who built Data Center Alley arrive to speed things up", build: 7 },
  { id: "tested", record: "onsite-gas-for-data-centres", title: "The backup generators are delivered and tested", bag: -1 },
  { id: "watchreport", record: "data-center-watch", title: "A new report counts the projects blocked by neighbours across the country", support: 4 },
];

// The community benefits agreement: a vote in week 4, taken by hands round the table.
export const VOTE_WEEK = 4;
export const VOTE = {
  record: "local-communities",
  title: "The developer offers a community benefits agreement",
  accept: { support: -5, build: -10, slow: 2, text: "The town signs. A new school roof, a park, and closed-loop cooling that gives the water back; the build slows to redo the plans, but some neighbours stop coming to meetings." },
  refuse: { support: 5, build: 6, text: "The town says no. The room cheers, and the developer pushes ahead without the changes." },
};

// The boardroom: three investors, each with one worry, and arguments made of records.
export const INVESTORS = [
  { id: "returns", name: "The fund manager", worry: "returns", line: "Every month this sits unfinished costs us. Tell me why it won't pay." },
  { id: "power", name: "The utility's man on the board", worry: "power", line: "We promised them a gigawatt. Where's it coming from?" },
  { id: "name", name: "The pension trustee", worry: "name", line: "Our members are teachers and nurses. Why would they be ashamed of this?" },
];
export const ARGUMENTS = [
  { id: "data-center-watch", worry: "returns", text: "Projects like this one are being blocked all over the country. Billions are stuck." },
  { id: "gas-turbine-backlog", worry: "power", text: "New gas turbines take about three years to arrive. Your power plant is stuck in the queue." },
  { id: "prince-william-digital-gateway", worry: "returns", text: "A plan for 37 data centres beside a Virginia battlefield was stopped in court by the neighbours." },
  { id: "tucson-project-blue", worry: "returns", text: "Tucson's council turned down Project Blue unanimously, after weeks of public anger. All that planning, for nothing." },
  { id: "dominion-data-centre-demand", worry: "power", text: "One utility in Virginia has about 55 gigawatts of data centres asking for power. You're at the back of that line." },
  { id: "ireland-data-centre-grid-rules", worry: "power", text: "Ireland now makes new data centres bring their own power." },

  { id: "data-centre-water-use", worry: "name", text: "Data centres drink billions of gallons, and this town is rationing water." },
  { id: "xai-memphis-turbines", worry: "name", text: "Remember the turbines running without permits in Memphis? That will be your name in the paper." },
  { id: "local-communities", worry: "name", text: "The people next door hear it, pay for it, and get nothing back." },
];

export function newCampaign(seed = Date.now() % 1e9, players = 3) {
  const r = rng(seed);
  return {
    seed, players: clamp(players, 1, 5), week: 1, ap: AP_PER_WEEK, build: 5, support: 10, slow: 0, freeze: 0,
    tools: [], allies: [], done: {}, flags: {}, bag: { white: 3, black: 1 },
    boardroomWeek: -9, boardroomTries: 0, boost: 0,
    deck: shuffle(WEEK_EVENTS.map((e) => e.id), r), draws: 0,
    log: [], weeks: [], outcome: null, // outcome: "support" | "boardroom" | "built" | "called"
    thisWeek: { actions: [], event: null, vote: null },
    rngState: Math.floor(r() * 1e9),
  };
}
const draw = (c) => { const r = rng(c.rngState); const v = r(); c.rngState = Math.floor(r() * 1e9); return v; };

// Can this action be taken now? Returns null if yes, or the reason not.
export function blocked(c, a) {
  if (c.outcome) return "The campaign is over.";
  if (a.once && c.done[a.id]) return "Done already.";
  if (a.cost > c.ap) return `Needs ${a.cost} action point${a.cost === 1 ? "" : "s"}.`;
  const n = a.needs || {};
  if (n.support && c.support < n.support) return a.needsText;
  if (n.flag && !c.flags[n.flag]) return a.needsText;
  if (n.ally && !c.allies.includes(n.ally)) return a.needsText;
  if (n.fullWeek && c.ap < AP_PER_WEEK) return a.needsText;
  if (n.buildUnder && c.build >= n.buildUnder) return a.needsText;
  if (n.boardroomReady && c.week - c.boardroomWeek < 2) return a.needsText;
  return null;
}

// What an action gives right now (support fades with repeats).
export function supportOf(c, a) {
  if (!a.support) return 0;
  if (a.support < 0 || !a.fades) return a.support;
  return Math.max(2, a.support - a.fades * (c.done[a.id] || 0));
}

// Time is called: the week in play is the last. When it ends, the campaign ends as it stands.
export function callTime(c) { if (!c.outcome) c.callAfter = c.week; }
// ...or, at night, the night ends now, with the data centre as it stands.
export function callNight(h) { if (!h.outcome) { h.outcome = "called"; h.calledAt = clock(h); } }

function win(c, how) { if (!c.outcome) c.outcome = how; }
function addSupport(c, v) { c.support = clamp(c.support + v, 0, 100); if (c.support >= 100) win(c, "support"); }
function addBuild(c, v) { c.build = clamp(c.build + v, 0, 100); }

// Take an action. Returns what happened, for the panel and the paper.
export function act(c, id, extra = {}) {
  const a = actionById(id);
  const why = blocked(c, a);
  if (why) return { ok: false, why };
  if (a.look) return { ok: true, look: true };
  if (a.boardroom) return { ok: true, boardroom: true }; // the boardroom scene runs, then calls boardroom()
  const s = supportOf(c, a);
  c.ap -= a.cost;
  c.done[a.id] = (c.done[a.id] || 0) + 1;
  const res = { ok: true, id, support: s, build: a.build || 0, slow: a.slow || 0, freeze: a.freeze || 0 };
  if (a.slow) c.slow += a.slow;
  if (a.freeze) c.freeze += a.freeze;
  if (a.build) addBuild(c, a.build);
  if (a.tool) c.tools.push(a.tool);
  if (a.flag) c.flags[a.flag] = true;
  if (a.ally) { c.allies.push(a.ally); if (a.ally === "electrician") { c.bag.black += 1; res.bag = 1; } }
  if (a.id === "watch") c.boost += 3;
  if (a.lawsuit) {
    const chance = clamp(0.3 + c.support / 150, 0.3, 0.85);
    res.chance = chance;
    res.won = (extra.roll ?? draw(c)) < chance;
    if (res.won) { c.freeze += 2; res.freeze = 2; } else { res.support = 3; }
    addSupport(c, res.support || 0);
  } else if (s) addSupport(c, s);
  c.thisWeek.actions.push(res);
  c.log.push({ week: c.week, ...res });
  return res;
}

// The boardroom: picks is one argument id per investor, in order. Spends the whole week.
// Support needed for the investors to pull out: with all three convinced, or with two.
export const BOARD_WIN = { open: 50, all: 50, two: 80, buildUnder: 50 }; // the board walks away only while the building is less than half built
export function boardroom(c, picks) {
  const why = blocked(c, actionById("boardroom"));
  if (why) return { ok: false, why };
  c.ap = 0;
  c.boardroomWeek = c.week;
  c.boardroomTries += 1;
  c.done.boardroom = (c.done.boardroom || 0) + 1;
  const convinced = INVESTORS.map((inv, i) => ARGUMENTS.find((x) => x.id === picks[i])?.worry === inv.worry);
  const n = convinced.filter(Boolean).length;
  let result;
  if ((n === 3 && c.support >= BOARD_WIN.all) || (n === 2 && c.support >= BOARD_WIN.two)) { result = "dismantle"; win(c, "boardroom"); }
  else if (n >= 2) { result = "pause"; addBuild(c, -15); }
  else { result = "hurry"; addBuild(c, 5); }
  const res = { ok: true, id: "boardroom", convinced, n, result };
  c.thisWeek.actions.push(res);
  c.log.push({ week: c.week, ...res });
  return res;
}

// The arguments on offer this time: four for each investor, always including at least one that works.
export function boardroomHands(c) {
  const r = rng(c.seed * 7 + c.week * 13 + c.boardroomTries);
  return INVESTORS.map((inv) => {
    const right = shuffle(ARGUMENTS.filter((x) => x.worry === inv.worry), r).slice(0, 1 + Math.floor(r() * 2));
    const wrong = shuffle(ARGUMENTS.filter((x) => x.worry !== inv.worry), r).slice(0, 4 - right.length);
    return shuffle([...right, ...wrong], r).map((x) => x.id);
  });
}

// End the week: the build goes up, people tire, an event happens. Returns the week's summary for the paper.
export function endWeek(c) {
  if (c.outcome) {
    // won during the week (support or the boardroom): close the week once, for the paper, without building
    if (c.weeks.at(-1)?.week === c.week) return null;
    const s = { week: c.week, actions: c.thisWeek.actions, vote: c.thisWeek.vote, build: c.build, support: c.support, outcome: c.outcome };
    c.weeks.push(s);
    return s;
  }
  const summary = { week: c.week, actions: c.thisWeek.actions, vote: c.thisWeek.vote, buildBefore: c.build, supportBefore: c.support };
  // the build
  let rate = Math.max(3, BUILD_RATE - c.slow);
  if (c.freeze > 0) { summary.frozen = true; c.freeze -= 1; rate = 0; c.stopped = (c.stopped || 0) + 1; }
  addBuild(c, rate);
  summary.rate = rate;
  // people tire, and the paper's boost lands
  addSupport(c, c.boost - FATIGUE);
  summary.boost = c.boost;
  c.boost = 0;
  // the world
  if (c.week !== VOTE_WEEK && c.draws < c.deck.length) {
    const next = c.deck[c.draws++];
    const e = WEEK_EVENTS.find((x) => x.id === next);
    if (e.build) addBuild(c, e.build);
    if (e.support) addSupport(c, e.support);
    if (e.flag) c.flags[e.flag] = true;
    if (e.bag) c.bag.white += -e.bag;
    summary.event = e.id;
  }
  if (c.build >= 100 && c.outcome !== "support") { c.build = 100; c.outcome = c.outcome || "built"; }
  if (!c.outcome && c.week >= finishWeek(c)) { summary.builtAt = c.build; c.build = 100; c.outcome = "built"; summary.deadline = true; }
  if (!c.outcome && c.callAfter && c.week >= c.callAfter) { c.outcome = "called"; summary.called = true; }
  summary.build = c.build;
  summary.support = c.support;
  summary.outcome = c.outcome;
  c.weeks.push(summary);
  if (!c.outcome) {
    c.week += 1;
    c.ap = AP_PER_WEEK;
    c.thisWeek = { actions: [], event: null, vote: null };
  }
  return summary;
}

export const voteDue = (c) => c.week === VOTE_WEEK && !c.flags.voted && !c.outcome;
export function vote(c, accept) {
  const v = accept ? VOTE.accept : VOTE.refuse;
  c.flags.voted = accept ? "accept" : "refuse";
  addSupport(c, v.support);
  addBuild(c, v.build);
  if (v.slow) c.slow += v.slow;
  c.thisWeek.vote = c.flags.voted;
  return v;
}

// =================================================================================================================
// PART TWO: THE DATA CENTRE AT NIGHT
// =================================================================================================================

// # wall, . floor, L a fire door you can shut, = a low cable tray you jump over (Space), r a row of racks.
// Lower-case letters are stations; x is the loading dock, where you come in and get out; k is the security office.
export const LEVEL = [
  "########################################",
  "#..........#...............#...........#",
  "#..........#...............#...........#",
  "#....g.....#......c........#.....w.....#",
  "#..........L...............L...........#",
  "#..........#...............#...........#",
  "######.#########.######.#########.######",
  "#..................=...................#",
  "#..rrrrrr..rrrrrr..=.rrrrrr...rrrrrr...#",
  "#..................=...................#",
  "#..rrrrrr..rrrrrr..=.rrrrrr...rrrrrr...#",
  "#..................=...................#",
  "#..rrrrrr..rrrrrr..=.rrrrrr...rrrrrr...#",
  "#......................................#",
  "######L##########.###############.######",
  "#.........#..................#.........#",
  "#.........#..................#.........#",
  "#....p....L........k.........L....f....#",
  "#.........#..................#.........#",
  "#.........#########.##########.........#",
  "#.........#..................#.........#",
  "#..................x...................#",
  "#.........#..................#.........#",
  "########################################",
];
export const LW = LEVEL[0].length;
export const LH = LEVEL.length;
export const tileAt = (x, y) => (y < 0 || y >= LH || x < 0 || x >= LW ? "#" : LEVEL[y][x]);
const find = (ch) => { for (let y = 0; y < LH; y++) { const x = LEVEL[y].indexOf(ch); if (x >= 0) return { x, y }; } return null; };
export const DOCK = find("x");
export const OFFICE = find("k");

// The rooms, for labels on the plan.
export const ROOMS = [
  { name: "Generator yard", x: 1, y: 1, w: 10, h: 5 },
  { name: "Chiller plant", x: 12, y: 1, w: 15, h: 5 },
  { name: "Cooling towers", x: 28, y: 1, w: 11, h: 5 },
  { name: "Server hall", x: 1, y: 7, w: 38, h: 7 },
  { name: "Electrical room", x: 1, y: 15, w: 9, h: 8 },
  { name: "Security office", x: 11, y: 15, w: 18, h: 4 },
  { name: "Fibre room", x: 30, y: 15, w: 9, h: 8 },
  { name: "Loading dock", x: 11, y: 20, w: 18, h: 3 },
];

// The stations. hold is seconds of holding E; tool or ally makes it faster and quieter. case is the real event shown
// when the station goes down (from world.json events), and record is what the station is.
export const STATIONS = [
  { id: "power", ch: "p", name: "Main power feed", record: "electricity-grid", case: "2026-11-19-eyre-peninsula-blackout", verb: "Pull the breakers", hold: 9, fast: { ally: "electrician", hold: 2, text: "the electrician knows which breaker" } },
  { id: "generators", ch: "g", name: "Backup generators", record: "onsite-gas-for-data-centres", case: "2026-11-19-canberra-triple-zero", verb: "Drain the fuel line", hold: 10, fast: { tool: "cutters", hold: 3, text: "the bolt cutters go through the fuel line" } },
  { id: "chillers", ch: "c", name: "Chillers", record: "cooling", case: null, verb: "Shut the chillers down by hand", hold: 10, fast: { tool: "laptop", hold: 3, text: "the laptop turns them off from the control panel" } },
  { id: "water", ch: "w", name: "Cooling tower water", record: "data-centre-water-use", case: null, verb: "Close the water valve", hold: 9, fast: { tool: "wrench", hold: 2.5, text: "the pipe wrench closes the valve" } },
  { id: "fibre", ch: "f", name: "Fibre to the world", record: "undersea-cables", case: "2026-11-18-smw5-cable-pakistan", verb: "Unplug the fibre trunk", hold: 8, fast: { tool: "laptop", hold: 4, text: "the laptop finds the right patch panel" } },
];
for (const s of STATIONS) Object.assign(s, find(s.ch));
export const stationById = (id) => STATIONS.find((s) => s.id === id);

// The guards' rounds: tiles they walk between, in order.
export const ROUNDS = [
  [{ x: 2, y: 9 }, { x: 37, y: 9 }, { x: 37, y: 13 }, { x: 2, y: 13 }],
  [{ x: 16, y: 4 }, { x: 5, y: 3 }, { x: 19, y: 3 }, { x: 33, y: 3 }, { x: 33, y: 7 }, { x: 17, y: 13 }, { x: 17, y: 16 }],
  [{ x: 34, y: 20 }, { x: 34, y: 16 }, { x: 24, y: 17 }, { x: 13, y: 17 }, { x: 5, y: 20 }, { x: 15, y: 21 }],
  [{ x: 5, y: 19 }, { x: 6, y: 13 }, { x: 6, y: 4 }, { x: 18, y: 4 }, { x: 33, y: 4 }, { x: 33, y: 13 }, { x: 34, y: 19 }, { x: 19, y: 17 }],
];

export const NIGHT = { start: 1, end: 6, secondsPerHour: 60 }; // 1am to 6am, a minute an hour
export const CAUGHT_COST = 30; // seconds of night lost each time you are caught
const SPEED = 3.3, RUN = 5.4, GUARD = 2.1, CHASE = 3.5;
const CONE = 0.5; // half-angle in radians
const REACH = 4.6; // flashlight reach in tiles
const R = 0.32; // body radius
export const TUNING = { suspicion: 46, calm: 12 }; // suspicion per second in a beam, and its fall per second outside one
let SUSPICION = TUNING.suspicion, CALM = TUNING.calm;
export function tune(s, c) { SUSPICION = s; CALM = c; }

export function newHeist(campaign, seed = (campaign?.seed || 1) + 99) {
  const c = campaign || { tools: [], allies: [], bag: { white: 3, black: 1 }, players: 3 };
  const h = {
    seed, rngState: seed, t: 0, night: (NIGHT.end - NIGHT.start) * NIGHT.secondsPerHour,
    players: c.players || 3, keyboard: 1, tries: 1,
    tools: [...c.tools], allies: [...c.allies], phones: c.tools.includes("phones") ? 2 : 0, plans: !!c.flags?.plans,
    used: { steward: false, reporter: false },
    bag: { ...c.bag },
    p: { x: DOCK.x + 0.5, y: DOCK.y + 0.5, face: -Math.PI / 2, jump: 0, run: false },
    // the second player, on the arrow keys, when there are two or more at the table
    a: (c.players || 3) >= 2 ? { x: DOCK.x - 0.5, y: DOCK.y + 0.5, face: -Math.PI / 2, jump: 0, run: false, who: sidekickOf(c.allies) } : null,
    wary: 0, // goes up each time someone is caught: the night shift gets faster and looks further
    grace: 4, // seconds after coming in when the flashlights can't raise suspicion yet
    suspicion: 0, progress: {}, down: {}, backup: "standby", // standby | running | failed
    temp: 0, dark: false, lights: true, alarm: 0,
    doors: {}, // "x,y" -> { closed: bool, opening: seconds a guard has been working on it }
    guards: [mkGuard(0), mkGuard(1), mkGuard(2)],
    noises: [], phonesOut: [], shiftChange: 0,
    outcome: null, // "escaped" | "dawn"
    cases: [], // the real cases shown so far, newest last
  };
  // A clear first room: the guard whose round crosses the security office stands its post in the fibre room for the
  // first part of the first try, unless something draws it.
  h.guards[2].hold = FIRST_HOLD;
  return h;
}
function mkGuard(i) {
  // guards 0 to 2 walk their rounds; 3 is the supervisor, from the office; any more (after a catch) join a round
  // halfway along it
  const round = i % ROUNDS.length, wp = i > 3 ? Math.floor(ROUNDS[round].length / 2) : 0;
  const start = i === 3 ? { x: OFFICE.x, y: OFFICE.y } : ROUNDS[round][wp];
  return { id: i, x: start.x + 0.5, y: start.y + 0.5, face: 0, round, wp, mode: "patrol", target: null, path: [], repath: 0, wait: 0, sweep: i * 2, lost: 0 };
}
// After each catch the night shift adds a guard (up to MAX_GUARDS), and the table finds one more tool in the van.
export const MAX_GUARDS = 6;
export const SPARE_TOOLS = ["laptop", "wrench", "cutters", "phones", "vest"];
const hr = (h) => { const r = rng(h.rngState); const v = r(); h.rngState = Math.floor(r() * 1e9); return v; };

// Walls for the player: walls, racks, closed doors, and cable trays unless jumping.
function solidFor(h, x, y, body) {
  const t = tileAt(x, y);
  if (t === "#" || t === "r") return true;
  if (t === "L" && h.doors[`${x},${y}`]?.closed) return true;
  if (t === "=") return body.jump <= 0 && !body.onTray;
  return false;
}
function canStand(h, x, y, body) {
  for (const [dx, dy] of [[-R, -R], [R, -R], [-R, R], [R, R]]) if (solidFor(h, Math.floor(x + dx), Math.floor(y + dy), body)) return false;
  return true;
}
// Can light (or sight) pass between two points? Walls, racks and closed doors stop it; trays don't.
export function clear(h, ax, ay, bx, by) {
  const d = Math.hypot(bx - ax, by - ay);
  const n = Math.ceil(d / 0.2);
  for (let i = 1; i < n; i++) {
    const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n;
    const t = tileAt(Math.floor(x), Math.floor(y));
    if (t === "#" || t === "r") return false;
    if (t === "L" && h.doors[`${Math.floor(x)},${Math.floor(y)}`]?.closed) return false;
  }
  return true;
}
// Shortest path on the tiles for a guard (doors count as passable: guards open them, slowly).
function path(h, from, to) {
  const key = (x, y) => y * LW + x;
  const start = key(Math.floor(from.x), Math.floor(from.y));
  const goal = key(Math.floor(to.x), Math.floor(to.y));
  if (start === goal) return [{ x: Math.floor(to.x) + 0.5, y: Math.floor(to.y) + 0.5 }];
  const prev = new Map([[start, -1]]);
  const q = [start];
  while (q.length) {
    const cur = q.shift();
    if (cur === goal) break;
    const cx = cur % LW, cy = Math.floor(cur / LW);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy, k = key(nx, ny);
      if (prev.has(k)) continue;
      const t = tileAt(nx, ny);
      if (t === "#" || t === "r" || t === "=") continue;
      prev.set(k, cur);
      q.push(k);
    }
  }
  if (!prev.has(goal)) return [];
  const out = [];
  for (let k = goal; k !== start; k = prev.get(k)) out.push({ x: (k % LW) + 0.5, y: Math.floor(k / LW) + 0.5 });
  return out.reverse();
}

export const clock = (h) => {
  const elapsed = (NIGHT.end - NIGHT.start) * NIGHT.secondsPerHour - h.night;
  const minutes = Math.floor((elapsed / NIGHT.secondsPerHour) * 60) + NIGHT.start * 60;
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")} am`;
};
export const holdFor = (h, s) => (s.fast && ((s.fast.tool && h.tools.includes(s.fast.tool)) || (s.fast.ally && h.allies.includes(s.fast.ally))) ? s.fast.hold : s.hold);
export const quietAt = (h, s) => holdFor(h, s) < s.hold;
export const STATION_REACH = 1.6; // how close you have to be to work a station
export const nearStation = (h, b = h.p) => (b ? STATIONS.find((s) => !h.down[s.id] && Math.hypot(b.x - (s.x + 0.5), b.y - (s.y + 0.5)) < STATION_REACH) : null) || null;
// A station in view and close: the game pulses it and says how far
export const stationAhead = (h, b = h.p) => (b ? STATIONS.filter((s) => !h.down[s.id]).map((s) => ({ s, d: Math.hypot(b.x - (s.x + 0.5), b.y - (s.y + 0.5)) })).filter((x) => x.d < 4).sort((x, y) => x.d - y.d)[0] : null) || null;
export function nearDoor(h, b = h.p) {
  if (!b) return null;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = Math.floor(b.x) + dx, y = Math.floor(b.y) + dy;
    if (tileAt(x, y) === "L" && Math.hypot(b.x - (x + 0.5), b.y - (y + 0.5)) < 1.5) return { x, y, closed: !!h.doors[`${x},${y}`]?.closed };
  }
  return null;
}
// At the loading dock you are in the van: nobody can see you there.
export const inVan = (b) => Math.hypot(b.x - (DOCK.x + 0.5), b.y - (DOCK.y + 0.5)) < 1.6;
export const reachOf = (h) => REACH + 0.35 * h.alarm + 0.25 * (h.wary || 0);
// The three things a data centre needs: power (the grid or the backup), cooling, and its connection to the world.
export function pillars(h) {
  const backupDown = h.down.generators || h.backup === "failed";
  return { power: !!(h.down.power && backupDown), cooling: h.temp >= 100, network: !!h.down.fibre };
}
export const darkCount = (h) => Object.values(pillars(h)).filter(Boolean).length;
export const DARK_AT = 2; // two of the three and the data centre goes dark
export const POWER_HEAT = 2; // how fast the building warms with the power out and the chillers stopped with it
export const POWER_CAP = 60; // ...and how far: the last 40 take the chillers or the water down by hand

function noise(h, x, y, radius, why) { h.noises.push({ x, y, radius, why, t: 0.6 }); }

// One step of the night. input: { dx, dy, run, jump, act (held: work a station), door (pressed: shut or open a fire
// door), phone, call, ally: { dx, dy, run, act, door } }. Returns events.
export function stepHeist(h, input, dt) {
  const ev = [];
  if (h.outcome) return ev;
  dt = Math.min(dt, 0.1);
  h.t += dt;
  h.night -= dt;
  if (h.night <= 0) { h.night = 0; h.outcome = "dawn"; ev.push({ type: "dawn" }); return ev; }

  // --- Hensen, and the ally beside him ---
  const p = h.p;
  moveBody(h, p, input, dt, ev);
  if (h.a) moveBody(h, h.a, input.ally || {}, dt, ev);

  // --- tools and allies ---
  if (input.phone && h.phones > 0) {
    h.phones -= 1;
    let tx = p.x, ty = p.y;
    for (let i = 0; i < 20; i++) { const nx = tx + Math.cos(p.face) * 0.25, ny = ty + Math.sin(p.face) * 0.25; const t = tileAt(Math.floor(nx), Math.floor(ny)); if (t === "#" || t === "r") break; tx = nx; ty = ny; }
    h.phonesOut.push({ x: tx, y: ty, t: 8 });
    noise(h, tx, ty, 8, "phone");
    ev.push({ type: "phone" });
  }
  if (input.call) {
    if (h.allies.includes("steward") && !h.used.steward) {
      h.used.steward = true; h.shiftChange = 12;
      for (const g of h.guards) { g.mode = "shift"; g.target = { x: OFFICE.x + 0.5, y: OFFICE.y + 0.5 }; g.path = path(h, g, g.target); }
      ev.push({ type: "shift" });
    } else if (h.allies.includes("reporter") && !h.used.reporter) {
      h.used.reporter = true;
      const g = [...h.guards].sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      const gate = [{ x: 37, y: 2 }, { x: 2, y: 2 }].sort((a, b) => Math.hypot(b.x - p.x, b.y - p.y) - Math.hypot(a.x - p.x, a.y - p.y))[0];
      g.mode = "investigate"; g.target = { x: gate.x + 0.5, y: gate.y + 0.5 }; g.path = path(h, g, g.target); g.wait = 8;
      ev.push({ type: "reporter" });
    }
  }
  h.phonesOut = h.phonesOut.filter((ph) => (ph.t -= dt) > 0);
  if (h.shiftChange > 0) { h.shiftChange -= dt; if (h.shiftChange <= 0) for (const g of h.guards) g.mode = "patrol"; }

  // --- the building ---
  // With the power out the chillers stop too, but the halls only warm part of the way (to POWER_CAP): to overheat the
  // building someone has to shut the chillers or close the water by hand, and a warm building overheats sooner.
  const byHand = h.down.chillers || h.down.water;
  const rise = (h.down.chillers ? 7 : pillars(h).power ? POWER_HEAT : 0) + (h.down.water ? 4 : 0);
  if (rise) h.temp = Math.min(byHand ? 100 : Math.max(h.temp, POWER_CAP), h.temp + rise * dt);
  else h.temp = Math.max(0, h.temp - 3 * dt);
  h.lights = !h.down.power || h.backup === "running" && !h.down.generators;
  const wasDark = h.dark;
  h.dark = darkCount(h) >= DARK_AT;
  if (h.dark && !wasDark) { ev.push({ type: "dark" }); h.leftDock = Math.hypot(p.x - (DOCK.x + 0.5), p.y - (DOCK.y + 0.5)) > 2.5; }
  h.alarm = Object.keys(h.down).length;
  if (h.alarm >= 2 && !h.guards.some((g) => g.id === 3)) { h.guards.push(mkGuard(3)); ev.push({ type: "supervisor" }); }

  h.grace = Math.max(0, (h.grace || 0) - dt);
  // --- the guards ---
  const vest = h.tools.includes("vest");
  let seen = false;
  const reach = reachOf(h);
  for (const g of h.guards) {
    stepGuard(h, g, dt);
    for (const [who, b] of [["p", p], ["a", h.a]]) {
      if (!b || inVan(b)) continue;
      const dx = b.x - g.x, dy = b.y - g.y, d = Math.hypot(dx, dy);
      const ang = Math.abs(((Math.atan2(dy, dx) - g.face + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (g.mode !== "shift" && h.grace <= 0 && d < reach && ang < CONE && clear(h, g.x, g.y, b.x, b.y)) {
        seen = true;
        const rate = (vest ? SUSPICION / 2 : SUSPICION) * (1.6 - d / reach) * (h.lights ? 1 : 1.15);
        h.suspicion = Math.min(100, h.suspicion + rate * dt);
        if (h.suspicion > 45 && g.mode !== "chase") { g.mode = "chase"; g.who = who; g.target = { x: b.x, y: b.y }; g.lost = 0; }
      }
      if (g.mode === "chase" && g.who === who && d < 0.75) h.suspicion = 100;
    }
  }
  if (!seen) h.suspicion = Math.max(0, h.suspicion - CALM * dt);
  // the guards hear noise
  for (const n of h.noises) {
    n.t -= dt;
    for (const g of h.guards) if ((g.mode === "patrol" || g.mode === "return") && Math.hypot(g.x - n.x, g.y - n.y) < n.radius) {
      g.mode = "investigate"; g.target = { x: n.x, y: n.y }; g.path = path(h, g, g.target); g.wait = 3;
    }
  }
  h.noises = h.noises.filter((n) => n.t > 0);

  if (h.suspicion >= 100) caught(h, ev);

  // --- out through the dock ---
  // Getting out means coming back to the van from inside: waiting in it while the building goes dark doesn't count.
  const atDock = Math.hypot(p.x - (DOCK.x + 0.5), p.y - (DOCK.y + 0.5));
  if (h.dark && atDock > 2.5) h.leftDock = true;
  if (h.dark && h.leftDock && atDock < 0.9) { h.outcome = "escaped"; ev.push({ type: "escaped" }); }
  return ev;
}

// Walk a body, and let it act: work a station (hold), or shut or open a fire door (press).
function moveBody(h, b, inp, dt, ev) {
  b.jump = Math.max(0, b.jump - dt);
  if (inp.jump && b.jump <= 0) { b.jump = 0.8; ev.push({ type: "jump" }); }
  b.onTray = [[-R, -R], [R, -R], [-R, R], [R, R]].some(([dx, dy]) => tileAt(Math.floor(b.x + dx), Math.floor(b.y + dy)) === "=");
  const mag = Math.hypot(inp.dx || 0, inp.dy || 0);
  const st = nearStation(h, b);
  const holding = inp.act && st;
  b.run = !!inp.run && mag > 0;
  b.working = !!holding;
  if (mag > 0 && !holding) {
    const sp = (b.run ? RUN : SPEED) * dt;
    const mx = ((inp.dx || 0) / mag) * sp, my = ((inp.dy || 0) / mag) * sp;
    b.face = Math.atan2(my, mx);
    // blocked at the edge of a doorway? slide towards the nearest opening ahead (this row or the next), so one-tile
    // doors are easy to walk through
    if (mx) {
      if (canStand(h, b.x + mx, b.y, b)) b.x += mx;
      else slide(h, b, "y", Math.floor(b.x + Math.sign(mx) * (R + 0.1)), sp);
    }
    if (my) {
      if (canStand(h, b.x, b.y + my, b)) b.y += my;
      else slide(h, b, "x", Math.floor(b.y + Math.sign(my) * (R + 0.1)), sp);
    }
    if (b.run && Math.floor(h.t * 3) !== Math.floor((h.t - dt) * 3)) noise(h, b.x, b.y, 3.2, "running");
  }
  if (holding && !h.down[st.id]) {
    h.progress[st.id] = Math.min(1, (h.progress[st.id] || 0) + dt / holdFor(h, st));
    if (Math.floor(h.t) !== Math.floor(h.t - dt)) noise(h, b.x, b.y, quietAt(h, st) ? 1.2 : 2.6, "sabotage");
    if (h.progress[st.id] >= 1) stationDown(h, st, ev);
  } else if (inp.door) {
    const d = nearDoor(h, b);
    if (d) {
      const k = `${d.x},${d.y}`;
      const occupied = [h.p, h.a].some((o) => o && [[-R, -R], [R, -R], [-R, R], [R, R]].some(([dx, dy]) => Math.floor(o.x + dx) === d.x && Math.floor(o.y + dy) === d.y));
      if (!occupied) { h.doors[k] = { closed: !d.closed, opening: 0 }; ev.push({ type: d.closed ? "door-open" : "door-shut" }); }
    }
  }
}

function slide(h, b, axis, ahead, sp) {
  const here = Math.floor(b[axis]);
  const open = [here, here - 1, here + 1]
    .filter((k) => (axis === "y" ? !solidFor(h, ahead, k, b) : !solidFor(h, k, ahead, b)))
    .map((k) => k + 0.5)
    .filter((c) => Math.abs(c - b[axis]) < 1.05)
    .sort((m, n) => Math.abs(m - b[axis]) - Math.abs(n - b[axis]))[0];
  if (open === undefined) return;
  const d = clamp(open - b[axis], -sp, sp);
  if (axis === "y" ? canStand(h, b.x, b.y + d, b) : canStand(h, b.x + d, b.y, b)) b[axis] += d;
}

function stationDown(h, st, ev) {
  h.down[st.id] = true;
  ev.push({ type: "down", station: st.id, case: st.case });
  h.cases.push({ station: st.id, case: st.case, record: st.record });
  noise(h, st.x + 0.5, st.y + 0.5, 6, "alarm");
  // the alarm panel in the security office lights up: the nearest guard who isn't chasing comes to look
  const free = h.guards.filter((g) => g.mode !== "chase" && g.mode !== "shift").sort((a, b) => Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(b.x - st.x, b.y - st.y))[0];
  if (free) { free.mode = "investigate"; free.target = { x: st.x + 0.5, y: st.y + 0.5 }; free.path = path(h, free, free.target); free.wait = 4; }
  if (st.id === "power" && !h.down.generators) {
    // the worst moment: do the backup generators start? Draw a token from the bag.
    const total = h.bag.white + h.bag.black;
    const black = hr(h) * total < h.bag.black;
    h.backup = black ? "failed" : "running";
    ev.push({ type: "bag", black, bag: { ...h.bag } });
    if (black) h.cases.push({ station: "backup", case: "2026-10-20-google-cloud-london-power", record: "hyperscale-data-centre" });
  }
  if (st.id === "generators" && h.backup === "running") h.backup = "failed";
}

function caught(h, ev) {
  h.tries += 1;
  h.keyboard = (h.keyboard % h.players) + 1;
  h.night = Math.max(0, h.night - CAUGHT_COST);
  h.grace = 4;
  h.suspicion = 0;
  // walked out to the van; once it's dark, held in the security office instead (the van is the way out)
  const spot = h.dark ? { x: OFFICE.x - 6, y: OFFICE.y } : DOCK;
  h.p.x = spot.x + 0.5; h.p.y = spot.y + 0.5; h.p.face = -Math.PI / 2; h.p.working = false;
  if (h.a) { h.a.x = spot.x - 0.5; h.a.y = spot.y + 0.5; h.a.face = -Math.PI / 2; h.a.working = false; }
  h.wary = (h.wary || 0) + 1;
  // The guards go back to their rounds from where they are, not from the start of the night; one standing where
  // Hensen comes back in is sent to the start of its round.
  for (const g of h.guards) {
    Object.assign(g, { mode: "patrol", target: null, path: [], repath: 0, wait: 0, lost: 0, who: null });
    if (Math.hypot(g.x - (spot.x + 0.5), g.y - (spot.y + 0.5)) < 5) { const fresh = mkGuard(g.id); Object.assign(g, fresh); }
  }
  h.noises = [];
  // the night gets harder, and the table better equipped
  const esc = {};
  if (h.guards.length < MAX_GUARDS) { const id = Math.max(3, ...h.guards.map((g) => g.id)) + 1; h.guards.push(mkGuard(id)); esc.guard = true; }
  const tool = SPARE_TOOLS.find((t) => !h.tools.includes(t));
  if (tool) { h.tools.push(tool); if (tool === "phones") h.phones += 2; esc.tool = tool; }
  h.escalation = esc;
  ev.push({ type: "caught", keyboard: h.keyboard });
  if (h.night <= 0) { h.outcome = "dawn"; ev.push({ type: "dawn" }); }
}

export const FIRST_HOLD = 18; // seconds
function stepGuard(h, g, dt) {
  if (g.hold > 0 && g.mode === "patrol") { g.hold -= dt; g.sweep += dt; g.face = Math.PI / 2 + Math.sin(g.sweep * 0.8) * 0.6; return; }
  const fast = 1 + 0.07 * h.alarm + 0.05 * (h.wary || 0);
  // where is it going?
  if (g.mode === "patrol" || g.mode === "return") {
    const wp = ROUNDS[g.round][g.wp];
    const tx = wp.x + 0.5, ty = wp.y + 0.5;
    if (Math.hypot(g.x - tx, g.y - ty) < 0.3) { g.wp = (g.wp + 1) % ROUNDS[g.round].length; g.path = []; }
    if (!g.path.length || (g.repath -= dt) <= 0) { g.path = path(h, g, ROUNDS[g.round][g.wp]); g.repath = 2; g.mode = "patrol"; }
  } else if (g.mode === "chase") {
    if ((g.repath -= dt) <= 0) { g.path = path(h, g, g.target); g.repath = 0.35; }
    const b = g.who === "a" && h.a ? h.a : h.p;
    const sees = Math.hypot(b.x - g.x, b.y - g.y) < reachOf(h) + 1 && clear(h, g.x, g.y, b.x, b.y);
    if (sees) { g.target = { x: b.x, y: b.y }; g.lost = 0; } else if ((g.lost += dt) > 3) { g.mode = "investigate"; g.path = path(h, g, g.target); g.wait = 3; }
  } else if (g.mode === "investigate" || g.mode === "shift") {
    if (!g.path.length) {
      if (g.mode === "investigate") { g.wait -= dt; g.sweep += dt * 2.5; g.face += Math.sin(g.sweep) * dt * 2; if (g.wait <= 0) { g.mode = "return"; g.path = []; } }
      return;
    }
  }
  // walk the path, stopping at closed doors to open them
  const next = g.path[0];
  if (!next) return;
  const k = `${Math.floor(next.x)},${Math.floor(next.y)}`;
  const door = h.doors[k];
  if (door?.closed) {
    door.opening = (door.opening || 0) + dt;
    g.face = Math.atan2(next.y - g.y, next.x - g.x);
    if (door.opening >= 4) { door.closed = false; door.opening = 0; }
    return;
  }
  const sp = (g.mode === "chase" ? CHASE : g.mode === "shift" ? CHASE : GUARD) * fast * dt;
  const dx = next.x - g.x, dy = next.y - g.y, d = Math.hypot(dx, dy);
  if (d <= sp) { g.x = next.x; g.y = next.y; g.path.shift(); }
  else { g.x += (dx / d) * sp; g.y += (dy / d) * sp; }
  if (d > 0.01) {
    const want = Math.atan2(dy, dx);
    let diff = ((want - g.face + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    g.face += clamp(diff, -6 * dt, 6 * dt);
  }
  g.sweep += dt;
  if (g.mode === "patrol") g.face += Math.sin(g.sweep * 1.3) * 0.25 * dt * 2;
}

// For tests and for the help text: is every station reachable from the dock on foot (with jumping)?
export function reachableFromDock() {
  const seen = new Set([`${DOCK.x},${DOCK.y}`]);
  const q = [DOCK];
  while (q.length) {
    const { x, y } = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, t = tileAt(nx, ny);
      if (t === "#" || t === "r" || seen.has(`${nx},${ny}`)) continue;
      seen.add(`${nx},${ny}`);
      q.push({ x: nx, y: ny });
    }
  }
  return STATIONS.every((s) => seen.has(`${s.x},${s.y}`));
}
export { path as guardPath };

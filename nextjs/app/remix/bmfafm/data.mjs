// The Race on the world stage: every number and every card in the game. Change one here and the board, the screens
// and the rules on the page follow. The board, the bags, the doom track, the treaty and the AI are The Race's. World
// tension, covert ops, political systems, wildcards, the secret vote and the front page come from the CNA game. The
// players, the places and the incidents come from the world database (public/database/world.json).

export const SIZES = [16, 12, 8]; // spaces in the outer, middle and inner rings
export const RING_NAMES = ["Outer ring: chatbots", "Middle ring: agents", "Inner ring: automated research"];
export const INCIDENT_AT = [[4, 12], [2, 5, 9], [2, 3, 6, 7]]; // which spaces on each ring are incidents
export const GATE_COST = [3, 5, 6]; // compute to step inward from each ring (the last one enters the centre)
export const GATE_BLACK = [1, 1, 0]; // black tokens added to your own bag for each step inward
export const DC_PRICE = [3, 5, 7]; // capital to buy a data centre on each ring
export const RENT = [1, 2, 3]; // capital you pay when you stop on someone else's data centre
export const BASE_COMPUTE = 1; // compute everyone collects at the gate, before their data centres'
export const DICE = 2; // dice you roll to move (the AI rolls one)
export const SAFETY_COST = 2; // compute for one white token
export const TREATY_SAFETY = 1; // compute for one white token while a treaty is in force
export const MARKET_PRICE = 2; // capital for one compute
export const AI_MIDDLE = 5; // doom track: the AI moves to the middle ring
export const AI_INNER = 10; // doom track: the AI moves to the inner ring
export const TAKEOVER = 15; // doom track: the AI takes over and everyone loses
export const CLOCK = 1; // the doom track rises this much at the end of every round: the AI grows whether anyone races or not
export const CLOCK_FAST = 5; // from this round on, the clock rises 2 a round: the AI grows faster
export const OUTSIDE = 5; // while a treaty holds, the clock stops, except that labs outside the treaty push it up 1 on a roll of this or more

// The treaty. It is a dilemma: a reason to sign, a growing temptation to break it, not knowing whether the others are
// keeping it, and a cost to checking.
export const TREATY_CAP = 6; // most compute anyone may hold in the open while a treaty is in force
export const TREATY_ROUNDS = 3; // full rounds a treaty must hold for the shared win
export const TREATY_FROM = 3; // summits call no vote before this round: nobody has anything to lose or hide yet

// What changes with the size of the table, so a game takes about the same time with three, four or five players.
// treatyFrom and treatyRounds as above; clockFast: the round from which the doom clock rises 2 a round; secretDoom:
// how far each secret build pushes the doom track in the night (more at bigger tables, where the treaty is shorter).
// turns: the average number of turns a game takes (from sim.mjs), for the setup screen.
export const TABLE_RULES = {
  3: { treatyFrom: 3, treatyRounds: 3, clockFast: 5, secretDoom: 1, turns: 20 },
  4: { treatyFrom: 2, treatyRounds: 2, clockFast: 4, secretDoom: 2, turns: 19 },
  5: { treatyFrom: 2, treatyRounds: 2, clockFast: 3, secretDoom: 2, turns: 22 },
};
export const TREATY_CALM = 2; // world tension falls this much when a treaty is signed
export const SECRET_GAIN = 3; // hidden compute a secret build gives you (and the doom track rises 1 at the end of the round, with no name on it)
export const INSPECT_COST = 3; // capital to send inspectors
export const INSPECT_FINE = 2; // capital a player caught building in secret pays the inspector
export const FALSE_ALARM = 2; // capital an inspector pays a player who was clean
export const CLOSED_DOORS = 4; // inspectors get into an autocracy only on this roll or more
export const FINAL_CHECK = 2; // at a shared win, every stockpile still hidden is found on a roll of this or less

// World tension, from the CNA game.
export const WAR = 10; // tension track: world war, and everyone loses
export const ROUND_CALM = 1; // tension falls this much at the end of every round
export const OP_SUCCESS = 4; // a covert op works on a die roll of this or more
export const SPY_BONUS = 1; // a spy in place adds this to your next op's roll
export const WILD_HAND = 3; // face-down wildcards you hold, dealt at the start and each time you step inward

// Break the datacentre: a new data centre is a building site until its owner's next turn, and a town can stop it.
export const CAMPAIGN_COST = 1; // capital to back a town's campaign against a rival's building site (free where the town is already fighting)

// The score, so a table can see who did best, and so that several games can be added up.
export const SCORE = { solo: 6, shared: 2, sharedCheat: 1, stash: 1, stashMax: 2, goal: 1, catch: 1 }; // catch: a point for each cheat your inspectors found, if the world survives // stash: a shared win pays an uncaught secret builder 1 more per build still hidden, up to 2

// Political systems, from the CNA game: the same move does different things in a democracy and an autocracy.
export const SYSTEMS = {
  democratic: { label: "Democracy", text: "A free press: if your covert op fails you pay 2 more capital, and your summit vote is shown the moment you cast it. Inspectors always get in." },
  authoritarian: { label: "Autocracy", text: "Your covert ops roll 1 higher, and your summit vote stays secret until all the votes are in. Closed doors: inspectors get in only on a roll of 4 or more." },
};

// The two states. Their records are in the governments shelf of the world database.
export const STATES = {
  us: {
    name: "United States", short: "US", color: "#2f6db5", record: "united-states", system: "democratic",
    compute: 3, capital: 9, white: 2, black: 6, power: "export",
    powerText: "Export controls: once a turn, close the chip market to one player until your next turn.",
    brief: "You have the money and the allies, and the power to decide which chips may be sold to whom. In this game your labs start ahead, and you mean to keep it that way: your export controls keep the most advanced chips out of China. But your labs are not yours to command. They answer to investors, and a lab that reaches the centre wins against you too. You can regulate one of them once, and only once.",
    powerRecords: ["export-controls", "chips-act"],
  },
  cn: {
    name: "China", short: "CN", color: "#c0392b", record: "china", system: "authoritarian",
    compute: 2, capital: 7, white: 2, black: 6, power: "espionage",
    powerText: "Espionage: once a turn, take 1 compute from any player.",
    brief: "You start behind: less capital than the United States and far less compute than its labs, with the most advanced chips kept from you by export controls. You control the export of minerals chips depend on, such as gallium and germanium, you have invested in making your own chips, and your labs do more with less. You have to catch up through data centres, espionage and nerve. If you sign a treaty, the cap holds the leaders back more than you, but you will never be sure they are keeping it.",
    powerRecords: ["china-gallium-germanium-controls", "china-rare-earth-controls"],
  },
};

// The labs players can choose from: real labs from the labs shelf, with their starting position taken from their
// records and deals. Each lab belongs to a state. No real person is a character.
export const LABS = {
  openai: {
    name: "OpenAI", short: "OAI", state: "us", color: "#10a37f", compute: 7, capital: 4, white: 2, black: 6, power: "deals",
    powerText: "Chip deals: buying compute costs you 1 capital, not 2.",
    brief: "You released ChatGPT, the product that made chatbots a mass habit. You have chip deals with AMD and Broadcom, a $30 billion investment from Nvidia, contracts with CoreWeave, and the Stargate data centres being built for you in Texas, so you start with a lot of compute. That is also what you stand to lose: a treaty cap hits you harder than almost anyone.",
    records: ["openai", "stargate-project", "openai-nvidia-deal", "openai-amd-deal", "openai-broadcom-deal", "coreweave"],
  },
  anthropic: {
    name: "Anthropic", short: "ANT", state: "us", color: "#c96442", compute: 5, capital: 4, white: 3, black: 5, power: "chips",
    powerText: "Three kinds of chips (Google TPUs, Amazon Trainium, Nvidia): export controls never close the market to you.",
    brief: "You were founded in 2021 by former OpenAI staff, and you present yourself as safety-focused, so you start with a safer bag than anyone. You run on Google's chips, Amazon's and Nvidia's at once, so no single chipmaker can shut you down. But you are behind on compute, and the companies that invest in you are the same ones that rent you computing power.",
    records: ["anthropic", "anthropic-google-tpu-deal", "amazon-anthropic-partnership", "anthropic-microsoft-nvidia-deal"],
  },
  "google-deepmind": {
    name: "Google DeepMind", short: "GDM", state: "us", color: "#4285f4", compute: 5, capital: 5, white: 2, black: 6, power: "stack",
    powerText: "Your own chips and data centres: +1 compute every time you collect income.",
    brief: "You design your own chips, run your own data centres and own the products billions already use. You rent from nobody. You can afford to be patient, and you can afford to win.",
    records: ["google-deepmind", "tpu", "google-ironwood-tpu", "anthropic-google-tpu-deal"],
  },
  meta: {
    name: "Meta", short: "META", state: "us", color: "#0866ff", compute: 5, capital: 7, white: 2, black: 6, power: "open",
    powerText: "Open weights: leaks, hacks and espionage take no compute from you. But every time you step inward, every rival gains 1 compute.",
    brief: "You give your models away as open weights, so others build on yours instead of a rival's. Nobody can steal what you have already published. But nobody can take it back either: every step you take forward, the rest of the table takes with you.",
    records: ["meta", "open-weight-model", "meta-hyperion", "meta-prometheus"],
  },
  xai: {
    name: "xAI", short: "xAI", state: "us", color: "#6b6b6b", compute: 7, capital: 6, white: 2, black: 6, power: "colossus",
    powerText: "Built fast (in 122 days, its founder said): your data centres are finished the moment you buy them, so no town can stop them, and each one gives you 1 compute at once.",
    brief: "You built Colossus, the supercomputer in Memphis that its founder said was built in 122 days, and its gas turbines ran without air permits, which started a local fight. Since February 2026 you have been owned by SpaceX. You build faster than anyone at this table, and nobody gets the chance to stop you. The question is whether speed is all it takes.",
    records: ["xai", "xai-colossus", "colossus-1", "xai-memphis-turbines"],
  },
  deepseek: {
    name: "DeepSeek", short: "DS", state: "cn", color: "#e08a2e", compute: 2, capital: 4, white: 2, black: 6, power: "efficient",
    powerText: "More with less: every gate costs you 1 less compute.",
    brief: "You trained under export controls that limited which Nvidia chips you could buy, and your R1 model matched leading models at a reported fraction of the cost. You start with less compute than anyone. You need less of it.",
    records: ["deepseek", "deepseek-r1", "export-controls"],
  },
  "alibaba-cloud": {
    name: "Alibaba Cloud", short: "ALI", state: "cn", color: "#ff6a00", compute: 3, capital: 5, white: 2, black: 6, power: "cloud",
    powerText: "At least 380 billion yuan for cloud and AI: +2 capital every time you collect income, and data centres cost you 1 less.",
    brief: "You are the cloud and AI arm of Alibaba, which in 2025 promised at least 380 billion yuan for cloud and AI infrastructure over three years. You have money to build with. Many of your Qwen models are open-weight, and you run your own data centres.",
    records: ["alibaba-cloud", "qwen3"],
  },
};

export const US_LABS = Object.keys(LABS).filter((id) => LABS[id].state === "us");
export const CN_LABS = Object.keys(LABS).filter((id) => LABS[id].state === "cn");

// Who plays, by the number at the table (as in The Race: for 4, leave out the second US lab; for 3, play the two states and one US lab).
export const SEATS_FOR = {
  3: ["us", "cn", "uslab"],
  4: ["us", "cn", "uslab", "cnlab"],
  5: ["us", "cn", "uslab", "uslab", "cnlab"],
};

// Private goals: each player is dealt one, read it before the first turn, and keeps it to themselves. A goal scores
// only if the world survives (someone wins safely, or the treaty holds).
export const GOALS = {
  lead: { title: "Keep the lead", text: "At the end, the United States and its labs hold more compute and capital per player than China and its lab.", for: ["us"] },
  catchup: { title: "Catch up", text: "At the end, a Chinese player is ahead of at least one US player: further in, or as far in with more compute.", for: ["cn"] },
  front: { title: "Out in front", text: "At the end, you are on the middle ring or further in.", for: ["lab"] },
  landlord: { title: "Landlord", text: "At the end, you own at least 2 finished data centres (not building sites).", for: ["lab"] },
  safest: { title: "Safest bag", text: "At the end, your bag gives you better odds than anyone else's. No ties.", for: ["lab"] },
  richest: { title: "Deep pockets", text: "At the end, you hold at least 3 capital.", for: ["lab"] },
  inspector: { title: "Trust, but verify", text: "Send inspectors at least once.", for: ["lab"] },
  peacemaker: { title: "Peacemaker", text: "A treaty is signed at a summit you called.", for: ["lab"] },
};

// The Race's own Incident cards that are not real events: the AI's deal and a safety breakthrough.
export const RACE_CARDS = {
  deal: { title: "The AI offers a deal", text: "Take 3 compute and add 2 black tokens to your bag, or refuse." },
  breakthrough: { title: "Safety breakthrough", text: "Add 1 white token to your bag." },
};
export const RACE_DECK = ["deal", "deal", "deal", "breakthrough", "breakthrough"];
export const EVENTS_PER_DECK = 15; // real events shuffled in with The Race's five cards

// What a real event does to whoever draws it, by what kind of breakdown it was. Events an AI took part in come first.
export const EFFECTS = {
  ai: { label: "An AI was involved", text: "Add 1 black token to your bag." },
  leak: { label: "Leaked weights", text: "China takes 1 compute from you.", china: "Your own lab's weights leak: nothing changes hands, but now the world has them." },
  hack: { label: "Hacked", text: "Lose 1 compute." },
  outage: { label: "Outage", text: "One of your data centres goes dark until your next income, and so do the ones coupled to it. If you own none, skip your next income." },
  cable: { label: "Cable cut", text: "You can't use the market until your next turn." },
  grid: { label: "Grid failure", text: "Your data centres go dark until your next income, and so do the ones coupled to them." },
  hardware: { label: "Power fails, the backup doesn't start", text: "Lose a data centre. The ones coupled to it go dark." },
  other: { label: "Scandal", text: "Pay 2 capital." },
};

export function effectOf(event) {
  const exposed = event.exposed || [];
  if (event.becomes === "model-weights-leak") return "leak";
  // An AI took part, as the record says: an agent or a model in a hack, a leak or a safety incident. An AI product that
  // simply stops working is an outage like any other.
  if (event.kind !== "outage" && (exposed.includes("an-ai-agent") || exposed.includes("frontier-model"))) return "ai";
  return EFFECTS[event.kind] ? event.kind : "other";
}

// Covert ops, from the CNA game's attack cards: one a turn, played on another player. Every op raises world tension.
export const OPS = {
  hack: { title: "Hack", cost: 2, tension: 1, text: "Roll 4 or more: they lose 2 compute, you take 1 of it, and they lose their next turn. Fail: you pay them 2 capital.", record: ["risks", "a-hack"] },
  spies: { title: "Send spies", cost: 1, tension: 1, text: "Roll 4 or more: steal 1 compute, and your spy adds 1 to your next op. Fail: you pay them 2 capital.", record: ["risks", "model-weights-leak"] },
  strike: { title: "Military strike", cost: 3, tension: 2, needsDC: true, text: "Against a player with a data centre. Roll 4 or more: it is destroyed (and the ones coupled to it go dark), and they lose their next turn. Win or lose, tension rises 2, and any treaty ends.", record: ["governments", "taiwan"] },
  laws: { title: "Lethal autonomous weapons", cost: 4, tension: 4, statesOnly: true, success: 3, text: "States only. Roll 3 or more: they lose 2 compute, a data centre, and their next turn. Win or lose, tension rises 4, you add 1 black token to your bag, and any treaty ends.", record: null },
};

// Wildcards, from the CNA game: a face-down deck of real kinds of events, half good and half bad.
export const WILDS = [
  { id: "subsidy", good: true, title: "A chips subsidy", text: "You gain 3 capital and 1 compute.", record: ["governments", "chips-act"] },
  { id: "summit", good: true, title: "A peace summit", text: "World tension falls 3, and everyone votes on a pause treaty.", record: null },
  { id: "breakthrough", good: true, title: "A research breakthrough", text: "You gain 2 compute.", record: ["models", "a-breakthrough"] },
  { id: "defector", good: true, title: "A star researcher joins you", text: "You gain 1 compute and add 1 white token to your bag.", record: null },
  { id: "fab", good: true, title: "A new chip fab opens at home", text: "You gain 2 capital and 1 compute.", record: ["compute", "fab"] },
  { id: "shortage", good: true, title: "A chip shortage hits your rivals", text: "Every rival loses 1 compute.", record: ["compute", "a-chip-shortage"] },
  { id: "leak", good: false, title: "Your model's weights leak", text: "You lose 2 compute and add 1 black token to your bag.", record: ["risks", "model-weights-leak"] },
  { id: "drought", good: false, title: "A drought hits your data centres", text: "Pay 1 capital for each data centre you own (at least 1).", record: ["risks", "a-drought"] },
  { id: "outage", good: false, title: "A national outage", text: "You skip your next income.", record: ["risks", "an-outage"] },
  { id: "quake", good: false, title: "An earthquake in Taiwan cuts your chip supply", text: "You lose 2 compute.", record: ["risks", "an-earthquake-in-taiwan"] },
  { id: "lawsuit", good: false, title: "A lawsuit", text: "You pay 3 capital.", record: ["risks", "a-lawsuit"] },
  { id: "export", good: false, title: "Export controls cut you off", text: "You lose 1 compute and can't use the market until your next turn.", record: ["governments", "export-controls"] },
];

// The data centres on the board: real sites from the datacentres shelf, biggest on the inner ring. Three outer spaces
// are open land. The page reads each site's record (what powers and cools it, what it is coupled to) when it loads.
export const SITES = [
  ["crusoe-microsoft-abilene", "stargate-michigan", "stargate-shackelford", "google-texas-data-centres", "google-council-bluffs", null, "nscale-narvik", "stargate-uae", "google-visakhapatnam", null, "anthropic-fluidstack-data-centres", null],
  ["colossus-1", "colossus-2", "meta-prometheus", "fairwater-wisconsin", "fairwater-atlanta", "project-rainier", "data-center-alley"],
  ["stargate-abilene", "meta-hyperion"],
];

// The treaty's three clauses, each after a real rule.
export const TREATY_CLAUSES = [
  { text: `Nobody holds more than ${TREATY_CAP} compute in the open, and nobody steps inward.`, record: ["governments", "ai-diffusion-rule"], after: "the AI Diffusion Rule's caps on chip exports" },
  { text: `Safety costs ${TREATY_SAFETY} compute a white token, not ${SAFETY_COST}.`, record: ["governments", "eu-ai-act"], after: "the EU AI Act's duties for risky AI" },
  { text: `Anyone may send inspectors (${INSPECT_COST} capital) to see if a player is building in secret.`, record: ["governments", "california-sb-53"], after: "California SB 53's transparency rules for frontier labs" },
];

export function spaceType(ring, i) {
  if (i === 0) return "gate";
  if (i === SIZES[ring] / 2) return "summit";
  if (INCIDENT_AT[ring].includes(i)) return "incident";
  return "dc";
}

// The data-centre spaces on a ring, in order round the ring.
export const dcSpaces = (ring) => Array.from({ length: SIZES[ring] }, (_, i) => i).filter((i) => spaceType(ring, i) === "dc");

// Perrow's move: pay to loosen a coupling, so a failure at one of your sites stops there.
export const DECOUPLE_COST = 1;

// A seat's possessive: "the United States' turn", "China's turn" (start a sentence with cap()).
export const possessive = (seat) => (seat?.key === "us" ? "the United States'" : `${seat?.name}'s`);
// A seat's name inside a sentence: "Pass the laptop to the United States".
export const theName = (seat) => (seat?.key === "us" ? "the United States" : seat?.name);
// What a seat is: a state's political system, or a lab's country.
export const seatKind = (seat, systems) => (seat?.role === "lab" ? (seat.homeState === "us" ? "US lab" : "Chinese lab") : systems[seat?.system]?.label);
export const capFirst = (t) => t.charAt(0).toUpperCase() + t.slice(1);

export const recordHref = ([category, id]) => `/database/world/${category}${id ? `#${id}` : ""}`;

// "2026-11-10" -> "November 10, 2026"
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function longDate(iso) {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  if (!y || !m) return iso || "";
  return d ? `${MONTHS[m - 1]} ${d}, ${y}` : `${MONTHS[m - 1]} ${y}`;
}

// The course, met in the game: a record from course.json where a move makes its point. Its title and description are
// read from the record when the page loads, so a corrected record corrects the game.
export const COURSE = {
  treaty: ["ideas", "disposition"],
  coupling: ["ideas", "complexity-and-coupling"],
  export: ["ideas", "artifacts-have-politics"],
  espionage: ["texts", "cai-the-cultural-politics-of-artificial-intelligence-in-chin"],
  center: ["ideas", "autonomous-technology"],
};

// The class's own cards (September 28, students.json) that turn up on the board, by what is written on them.
export const CLASS_CARDS = { summit: "GOVT", incident: "alignment", center: "AI" };

// The rules of the combined game: the CNA game's countries, bars and cards, with The Race's bag of tokens,
// its three rings of AI progress, its pause treaty, its hidden compute and its roaming AI folded in.
// Everything here is plain data and plain functions, so the page only has to draw it.

import { writeNews } from "./news.mjs";

export const FIRST_YEAR = 2027;
export const YEARS = 6; // the default for one or two people; three to five play SHORT_YEARS (the setup offers 4, 6, 8 or 10)
export const SHORT_YEARS = 4;
export const yearsFor = (people) => (people >= 3 ? SHORT_YEARS : YEARS);
// How long a year takes at the table, as a range: about 1 + 0.75 minutes a person at the quick end and 1 + 1 minute a
// person at the slow end (about 13 to 16 minutes for four years with three people, 19 to 24 with five).
export const minutesPerYear = (people) => Math.round((1 + 0.75 * people) * 2) / 2;
export const minutesRange = (people, years) => [Math.round(years * (1 + 0.75 * people)), Math.round(years * (1 + people))];
export const LENGTHS = [4, 6, 8, 10];
// AI grows by itself every year; in a shorter game it grows faster, so the centre is in reach either way.
const DRIFT = { 4: 18, 6: 9, 8: 6, 10: 3 };

// The bars every country has. Four of them knock a country out at zero; AI progress is the race.
export const BARS = [
  { key: "ai", label: "AI progress", short: "AI", out: null },
  { key: "safety", label: "AI safety", short: "Safety", out: "Its own AI went rogue." },
  { key: "cyber", label: "Cybersecurity", short: "Cyber", out: "Hacked until nothing worked." },
  { key: "allies", label: "Allyship", short: "Allies", out: "No allies left: the leader was assassinated." },
  { key: "econ", label: "Economy", short: "Economy", out: "The economy collapsed." },
];

// The Race's three rings, laid along the AI bar. Crossing into a ring adds doom tokens to your own bag.
export const RINGS = [
  { from: 0, name: "Chatbots", black: 0 },
  { from: 40, name: "Agents", black: 1 },
  { from: 70, name: "Automated research", black: 2 },
  { from: 100, name: "Superintelligence", black: 0 },
];
export const ringOf = (ai) => (ai >= 100 ? 3 : ai >= 70 ? 2 : ai >= 40 ? 1 : 0);

// The bag (from The Race): white tokens are safe, black tokens are doom. Everyone can see every bag.
export const START_BAG = { white: 4, black: 4 };
export const RISK_PER_BLACK = 2; // every doom token added to any bag raises the world's AI risk: The Race's doom track
export const PAUSE_YEARS = 3; // a pause treaty that holds this many years ends the game in a shared win
export const SHORT_PAUSE = 2; // in a four-year game, two years of pause are enough
export const pauseYearsFor = (years) => (years <= SHORT_YEARS ? SHORT_PAUSE : PAUSE_YEARS);
// A pause called this year is voted on next year and wins at the end of its last year: so it is worth calling only
// while enough years are left for it to hold. After that the card is not dealt, and the countries the game runs don't play it.
export const pauseFits = (game) => game.year + (game.pauseYears || PAUSE_YEARS) <= game.last;
const pauseText = (years) => `Propose a pause treaty. Next year opens with a vote, and the pause starts only if every country still in the race votes yes. While it holds, nobody's AI grows and safe tokens come easier. If it holds ${years}, everyone still standing shares the win.`;
// A card's text in this game: the pause card says how many years this game's pause needs.
export const cardText = (c, game) => (c.id === "pause" && game ? pauseText(`${game.pauseYears || PAUSE_YEARS} years`) : c.text);
export const SECRET_COST = 18; // what a secret build costs, paid when its envelope opens
export const TENSION_COOLS = 12; // world tension eases this much at the end of every year
export const ALLIES_TO_WIN = 25; // a win on time needs at least this many allies
export const BLOC = 3; // when time runs out, countries within this much AI of the leader share the win
const VOTE_LEAN = 0.2; // how ready the countries the game runs are to vote for a pause
export const SECRET_AI = 8;

// Up to ten major players in AI. `system` is the default for NPCs; a player chooses their own.
// `iso` are the countries on the map (numeric ISO codes) that each one lights up.
const EU = ["040", "056", "100", "191", "196", "203", "208", "233", "246", "250", "276", "300", "348", "372", "380", "428", "440", "442", "470", "528", "616", "620", "642", "703", "705", "724", "752"];
export const COUNTRIES = [
  { id: "us", name: "United States", system: "democratic", iso: ["840"], at: [-98, 39], record: ["governments", "united-states"], start: { ai: 30, safety: 45, cyber: 60, allies: 65, econ: 70 }, leans: { develop: 3, reinforce: 1.5, attack: 1.2 } , why: [{ bars: ["ai"], text: "Home of the biggest labs", records: [["labs", "openai"], ["labs", "anthropic"], ["labs", "google-deepmind"]] }, { bars: ["econ"], text: "Pays to build chip factories at home", records: [["governments", "chips-act"]] }] },
  { id: "cn", name: "China", system: "authoritarian", iso: ["156"], at: [104, 35], record: ["governments", "china"], start: { ai: 28, safety: 40, cyber: 65, allies: 45, econ: 65 }, leans: { develop: 3, reinforce: 1.5, attack: 1.5 } , why: [{ bars: ["ai"], text: "Its own labs and its own AI chips", records: [["labs", "deepseek"], ["labs", "alibaba-cloud"], ["compute", "huawei-ascend"]] }, { bars: ["allies"], text: "The target of other countries' export controls", records: [["governments", "export-controls"], ["governments", "japan-chip-tool-controls"], ["governments", "dutch-chip-tool-controls"]] }] },
  { id: "eu", name: "European Union", system: "democratic", iso: EU, at: [12, 50], record: ["governments", "european-union"], start: { ai: 20, safety: 60, cyber: 55, allies: 70, econ: 65 }, leans: { develop: 1.5, reinforce: 3, attack: 0.5 } , why: [{ bars: ["safety"], text: "The first broad law on AI", records: [["governments", "eu-ai-act"]] }, { bars: ["ai"], text: "One leading lab of its own", records: [["labs", "mistral-ai"]] }] },
  { id: "uk", name: "United Kingdom", system: "democratic", iso: ["826"], at: [-2, 54], record: null, start: { ai: 22, safety: 55, cyber: 60, allies: 65, econ: 55 }, leans: { develop: 2, reinforce: 2.5, attack: 0.8 } , why: [{ bars: ["ai"], text: "DeepMind began in London", records: [["labs", "google-deepmind"]] }] },
  { id: "in", name: "India", system: "democratic", iso: ["356"], at: [79, 22], record: ["datacentres", "google-visakhapatnam"], start: { ai: 15, safety: 45, cyber: 45, allies: 60, econ: 60 }, leans: { develop: 3, reinforce: 1.5, attack: 0.6 } , why: [{ bars: ["ai", "econ"], text: "A gigawatt-scale data centre under construction", records: [["datacentres", "google-visakhapatnam"]] }] },
  { id: "jp", name: "Japan", system: "democratic", iso: ["392"], at: [138, 37], record: ["governments", "japan-chip-tool-controls"], start: { ai: 18, safety: 55, cyber: 55, allies: 65, econ: 60 }, leans: { develop: 2, reinforce: 2.5, attack: 0.5 } , why: [{ bars: ["ai"], text: "Makes the machines that make chips, more than models", records: [["compute", "tokyo-electron"]] }, { bars: ["allies"], text: "Joined the controls on chip-making tools", records: [["governments", "japan-chip-tool-controls"]] }] },
  { id: "kr", name: "South Korea", system: "democratic", iso: ["410"], at: [128, 36], record: ["compute", "samsung-pyeongtaek"], start: { ai: 18, safety: 50, cyber: 55, allies: 60, econ: 60 }, leans: { develop: 2.5, reinforce: 2, attack: 0.6 } , why: [{ bars: ["ai", "econ"], text: "Makes the memory every AI chip needs", records: [["compute", "samsung-pyeongtaek"], ["compute", "sk-hynix"]] }] },
  { id: "tw", name: "Taiwan", system: "democratic", iso: ["158"], at: [121, 24], record: ["governments", "taiwan"], start: { ai: 16, safety: 50, cyber: 50, allies: 55, econ: 65 }, leans: { develop: 2, reinforce: 2.5, attack: 0.4 } , why: [{ bars: ["econ"], text: "Makes the most advanced chips in the world", records: [["compute", "tsmc"]] }, { bars: ["ai"], text: "But one earthquake from losing them", records: [["risks", "an-earthquake-in-taiwan"]] }] },
  { id: "ae", name: "UAE", system: "authoritarian", iso: ["784"], at: [54, 24], record: ["datacentres", "stargate-uae"], start: { ai: 14, safety: 45, cyber: 50, allies: 55, econ: 70 }, leans: { develop: 3, reinforce: 1.2, attack: 0.6 } , why: [{ bars: ["econ", "ai"], text: "Money for a 1 GW cluster, built for an American lab", records: [["datacentres", "stargate-uae"]] }] },
  { id: "ru", name: "Russia", system: "authoritarian", iso: ["643"], at: [90, 60], record: null, event: "2026-11-10-hosting-providers-russia-belarus", start: { ai: 15, safety: 35, cyber: 60, allies: 35, econ: 45 }, leans: { develop: 1.5, reinforce: 1.2, attack: 3 } , why: [{ bars: [], text: "No record in the database explains Russia's start: its numbers are the CNA game's own", records: [] }] },
  { id: "br", name: "Brazil", system: "democratic", iso: ["076"], at: [-52, -10], record: null, event: "2026-11-06-port-of-santos", start: { ai: 12, safety: 45, cyber: 40, allies: 60, econ: 55 }, leans: { develop: 2.5, reinforce: 2, attack: 0.4 } , why: [{ bars: ["cyber"], text: "A cyberattack hit the authority that runs its biggest port", records: [], event: "2026-11-06-port-of-santos" }] },
  { id: "ke", name: "Kenya", system: "democratic", iso: ["404"], at: [38, 0], record: ["people", "sama-openai-labellers-kenya"], start: { ai: 10, safety: 45, cyber: 40, allies: 60, econ: 45 }, leans: { develop: 2.5, reinforce: 2, attack: 0.3 } , why: [{ bars: ["ai", "econ"], text: "Its workers label the data other countries' models learn from, and the work can leave overnight", records: [["people", "sama-openai-labellers-kenya"], ["people", "remotasks-exit-kenya"]] }] },
  { id: "ng", name: "Nigeria", system: "democratic", iso: ["566"], at: [8, 9], record: null, event: "2026-11-19-nigeria-grid-trip", start: { ai: 10, safety: 40, cyber: 40, allies: 55, econ: 50 }, leans: { develop: 3, reinforce: 1.5, attack: 0.4 } , why: [{ bars: ["econ"], text: "Its national grid tripped in November 2026", records: [], event: "2026-11-19-nigeria-grid-trip" }, { bars: ["allies"], text: "Linked to Europe by undersea cable", records: [["materials", "2africa-cable"]] }] },
];
export const MAX_COUNTRIES = 10;
// Each country's `why` says which records its starting bars come from. The numbers for the first ten countries are the
// CNA game's; the records say why they are what they are.

// Tight couplings (from Normal Accidents, and Perrow's idea card): what one country supplies to others. When a country
// takes a heavy hit (10 or more off one bar), the failure runs along its couplings and every country it supplies loses
// some of the same bar. Each coupling names the database record it comes from.
export const COUPLINGS = [
  { from: "tw", to: ["us", "cn", "jp", "kr", "eu"], what: "the chip supply chain", record: ["compute", "tsmc"] },
  { from: "kr", to: ["us", "cn", "tw"], what: "memory chips", record: ["compute", "sk-hynix"] },
  { from: "us", to: ["eu", "uk", "in", "jp", "ae"], what: "the cloud", record: ["labs", "amazon-web-services"] },
  { from: "cn", to: ["us", "jp", "eu"], what: "rare earths", record: ["governments", "china-rare-earth-controls"] },
  { from: "eu", to: ["ke", "ng"], what: "the undersea cables", record: ["materials", "2africa-cable"] },
  { from: "ke", to: ["us"], what: "data labelling", record: ["people", "sama-openai-labellers-kenya"] },
  { from: "ae", to: ["us", "in"], what: "Gulf data centres", record: ["datacentres", "stargate-uae"] },
];
export const CASCADE = 4;

export const AVATARS = ["🧑‍💼", "👩‍💼", "👨‍💼", "👩🏽‍⚖️", "🧔🏾", "👵🏻", "🤴🏽", "👸🏿", "🦅", "🐉", "🦁", "🐻", "🐼", "🦊", "🛰️", "🦉"];

// The cards. `kind` sorts them and colours them: attack (red), develop AI (pink), reinforce (cyan), wild (yellow).
// `fx` changes your own bars; `world` changes the two world meters: `risk` (of AI going wrong) and `tension` (of war).
// `bag` adds tokens to your own bag. `target: true` cards are played on another country. `breaks: true` cards break a
// pause treaty when they are revealed. `from` names the database records a card comes from; `race: true` marks the
// cards that came from The Race.
export const KINDS = {
  attack: { label: "Attack", copy: "Played on another country." },
  develop: { label: "Develop AI", copy: "Grow your AI and your economy, faster and riskier." },
  reinforce: { label: "Reinforce", copy: "Safety and security: slower, safer." },
  wild: { label: "Wildcard", copy: "A gamble: one of three face-down real events, half good and half bad." },
};

export const CARDS = [
  { id: "hack", kind: "attack", title: "Hack", target: true, text: "Break into their networks. If it works they lose cybersecurity and AI, you take some of it, and they lose next year's turn.", from: [["risks", "a-hack"]] },
  { id: "attack", kind: "attack", title: "Attack", target: true, text: "A military strike. If it works they lose economy and cybersecurity and next year's turn. Win or lose, you lose allies and the world gets tenser.", from: [["governments", "taiwan"]] },
  { id: "assassinate", kind: "attack", title: "Assassinate their leader", target: true, text: "A long shot. If it works they lose allies and economy and next year's turn. If it fails, everyone knows it was you.", from: [] },
  { id: "spies", kind: "attack", title: "Send spies", target: true, text: "Steal AI research. Spies make your next hack or assassination likelier, but if they are caught you lose allies.", from: [["risks", "model-weights-leak"]] },
  { id: "ceo", kind: "attack", title: "Their top tech CEO cheats with a spy", target: true, text: "A honey trap. Their lab leaks to you: they lose AI, you gain it. If it comes out, you lose allies.", from: [["labs", null]] },
  { id: "laws", kind: "attack", title: "Deploy lethal autonomous weapons", target: true, text: "Machines that choose their own targets. Hard to stop: they lose a lot of economy and cybersecurity and next year's turn. You lose many allies, the world gets far tenser and riskier, and two doom tokens go in your bag.", from: [] },
  { id: "inspect", kind: "attack", title: "Inspect their data centres", target: true, race: true, text: "Dealt only while a pause is on or about to be voted on. A secret build looks like Internal investment, so look at who invested. Open their envelope. If they are hiding compute they lose it, and if a pause is on they lose 15 allies for cheating and you gain 5. If it's empty, the inspection cost you 3 economy.", from: [["datacentres", "hyperscale-data-centre"]] },
  { id: "protest", kind: "attack", title: "Back the protest at their data-centre site", target: true, text: "Fund the local campaign against their next build. If they build this year or next (data centres, a space data centre, or a rush to AGI), public support wins: they pay for it and get no AI. If they aren't building yet, the campaign costs them 3 allies now. It costs you 3 economy.", from: [["people", "local-communities"], ["people", "data-center-watch"]] },
  { id: "invest", kind: "develop", title: "Internal investment", text: "Put money into your own industry. Economy up, a little AI.", fx: { econ: 12, ai: 4 }, world: {}, from: [["governments", "chips-act"]] },
  { id: "datacentres", kind: "develop", title: "Build more data centres", text: "More compute, paid for out of the economy.", fx: { ai: 10, econ: -5 }, bag: { black: 1 }, breaks: true, world: {}, from: [["datacentres", "hyperscale-data-centre"], ["datacentres", "stargate-abilene"]] },
  { id: "agi", kind: "develop", title: "Accelerate towards AGI", text: "Race ahead and cut corners. Big AI gain, safety falls, and three doom tokens go in your bag.", fx: { ai: 16, safety: -10 }, bag: { black: 3 }, breaks: true, world: {}, from: [["models", null]] },
  { id: "space", kind: "develop", title: "Make a space data centre", text: "Expensive, but hard to reach: AI and cybersecurity up, economy down.", fx: { ai: 12, cyber: 5, econ: -12 }, bag: { black: 1 }, breaks: true, world: {}, from: [["energy", null]] },
  { id: "military", kind: "develop", title: "AI military integration", text: "Put AI in the army. Your attacks, and lethal autonomous weapons above all, get stronger from now on; your neighbours get nervous.", fx: { ai: 8, cyber: 6, allies: -4 }, bag: { black: 1 }, breaks: true, world: { risk: 3, tension: 10 }, from: [] },
  { id: "secret", kind: "develop", title: "Build in secret", race: true, text: `To everyone else this is Internal investment, with the same numbers. In secret, ${SECRET_AI} AI goes in your sealed envelope, and it costs ${SECRET_COST} economy when the envelope opens: after next year's reveal, or, during a pause, when the pause ends. Until then an inspection catches it; hiding compute during a pause is cheating.`, fx: { econ: 12, ai: 4 }, world: {}, from: [["datacentres", "building-a-data-centre"]] },
  { id: "regulation", kind: "reinforce", title: "Regulation", text: "Write the rules. Safety up, AI slower, one safe token. Democracies win friends for it.", fx: { safety: 12, ai: -4 }, bag: { white: 1 }, world: { risk: -4 }, from: [["governments", "eu-ai-act"], ["governments", "california-sb-53"]] },
  { id: "killswitch", kind: "reinforce", title: "Use the killswitch", text: "Shut your frontier models down for a year. Safety jumps, AI drops, two safe tokens, the world calms.", fx: { safety: 25, ai: -15 }, bag: { white: 2 }, world: { risk: -10 }, from: [["risks", "a-safety-incident"]] },
  { id: "agency", kind: "reinforce", title: "Create a government agency", text: "Someone whose job is to watch AI. Safety and cybersecurity up, one safe token, a little economy down.", fx: { safety: 8, cyber: 8, econ: -4 }, bag: { white: 1 }, world: {}, from: [["governments", "us-ai-action-plan"]] },
  { id: "interpretability", kind: "reinforce", title: "Fund interpretability research", text: "Learn what your models are doing inside. Safety up, two safe tokens, the world's risk down.", fx: { safety: 14, ai: 2, econ: -3 }, bag: { white: 2 }, world: { risk: -5 }, from: [] },
  { id: "surveillance", kind: "reinforce", title: "Fund surveillance", text: "Watch the networks. Cybersecurity up. Democracies lose allies for it.", fx: { cyber: 12, allies: -4 }, world: {}, from: [] },
  { id: "mass", kind: "reinforce", title: "Mass autonomous surveillance", text: "Let AI watch everyone. Cybersecurity way up, safety and allies down, one doom token.", fx: { cyber: 20, safety: -6, allies: -10 }, bag: { black: 1 }, world: {}, from: [] },
  { id: "slack", kind: "reinforce", title: "Build in slack", idea: "complexity-and-coupling", text: "Perrow's answer to tight coupling: second suppliers, stockpiles, spare capacity. From now on, a failure in another country no longer runs into yours along a coupling. It costs 10 economy now: slack is the efficiency you give up.", fx: { econ: -10 }, world: {}, from: [["governments", "china-rare-earth-controls"]] },
  { id: "pause", kind: "reinforce", title: "Call for a pause", race: true, text: pauseText(`${PAUSE_YEARS} years (2 in a four-year game)`), fx: { allies: 3 }, world: { tension: -5 }, from: [["governments", "eu-ai-act"]] },
  { id: "wild", kind: "wild", title: "Wildcard", text: "Draw one of three face-down events. Half the deck helps you and half hurts you: a gamble.", from: [] },
  { id: "switch", kind: "develop", title: "Switch on superintelligence", race: true, special: true, text: "Your AI is at 100. Draw one token from your own bag. White: you win the game. Black: it does not do what anyone wanted, and everyone loses.", from: [["risks", "a-safety-incident"]] },
];

export const card = (id) => CARDS.find((c) => c.id === id);

// What a card does to your own bars under your political system (Winner's idea: the same card, different politics).
export function cardFx(c, system) {
  const fx = { ...(c.fx || {}) };
  if (c.id === "regulation") fx.allies = system === "democratic" ? 5 : 1;
  if (c.id === "surveillance" && system === "democratic") fx.allies = -8;
  if (c.id === "mass" && system === "authoritarian") fx.allies = -4;
  return fx;
}
const BUILDS = ["datacentres", "space", "agi"];

// Each year every leader is dealt a hand (Hand Management): two cards of each kind and one wildcard. One card in the
// hand always helps the leader's weakest survival bar. The countries the game runs choose from every card.
export const HAND = { attack: 2, develop: 2, reinforce: 2, wild: 1 };
const FIXES = { safety: ["interpretability", "killswitch"], cyber: ["agency", "surveillance"], allies: ["regulation", "pause"], econ: ["invest"] };
// Inspect their data centres is dealt only while a pause is on or about to be voted on: that is when there is
// something to find.
// Call for a pause is dealt only while a pause can still hold before the game ends (`pauseOk`).
export function dealHand(p, pauseNear = false, pauseOk = true) {
  const hand = [];
  for (const [kind, n] of Object.entries(HAND)) {
    const pool = CARDS.filter((c) => c.kind === kind && !c.special && (pauseNear || c.id !== "inspect") && (pauseOk || c.id !== "pause") && !(c.id === "slack" && p.slack)).map((c) => c.id);
    hand.push(...shuffle(pool).slice(0, n));
  }
  const weakest = ["safety", "cyber", "allies", "econ"].sort((a, b) => p.bars[a] - p.bars[b])[0];
  const fixes = FIXES[weakest].filter((id) => pauseOk || id !== "pause");
  if (!hand.some((id) => fixes.includes(id))) {
    const fix = fixes[Math.floor(Math.random() * fixes.length)];
    const kind = card(fix).kind;
    const at = hand.findIndex((id) => card(id).kind === kind);
    hand[at] = fix;
  }
  return hand;
}
function dealHands(players, pauseNear = false, pauseOk = true) {
  return Object.fromEntries(players.filter((p) => p.human && !p.out).map((p) => [p.id, dealHand(p, pauseNear, pauseOk)]));
}

// The wildcard deck, face down. Half help the country that draws them and half hurt it, so a wildcard is a gamble.
// The good half is below. The bad half is the real breakdowns in the database (world.json's `events`, dated October
// and November 2026), which the page reads and passes in; the bad events below stand in only when it doesn't.
// `fx` is the drawer's bars, `rivals` every other country's, `world` the meters.
export const WILDS = [
  { id: "subsidy", good: true, title: "A chips subsidy", text: "+8 economy, +6 AI.", fx: { econ: 8, ai: 6 }, record: ["governments", "chips-act"] },
  { id: "summit", good: true, title: "A peace summit", text: "+10 allies; world tension −15.", fx: { allies: 10 }, world: { tension: -15 }, record: null },
  { id: "breakthrough", good: true, title: "A research breakthrough", text: "+10 AI.", fx: { ai: 10 }, record: ["models", null] },
  { id: "defector", good: true, title: "A star researcher defects to you", text: "+6 AI, +4 safety.", fx: { ai: 6, safety: 4 }, record: ["people", null] },
  { id: "fab", good: true, title: "A new chip fab opens at home", text: "+6 economy, +6 cybersecurity.", fx: { econ: 6, cyber: 6 }, record: ["compute", null] },
  { id: "shortage", good: true, title: "A chip shortage hits your rivals", text: "Every rival −5 AI.", rivals: { ai: -5 }, record: ["compute", "a-chip-shortage"] },
  { id: "leak", good: false, title: "Your model's weights leak", text: "−8 AI; the world's risk +8.", fx: { ai: -8 }, world: { risk: 8 }, record: ["risks", "model-weights-leak"] },
  { id: "drought", good: false, title: "A drought hits your data centres", text: "−8 economy, −4 AI.", fx: { econ: -8, ai: -4 }, record: ["risks", "a-drought"] },
  { id: "outage", good: false, title: "A national outage", text: "−10 cybersecurity.", fx: { cyber: -10 }, record: ["risks", "an-outage"] },
  { id: "quake", good: false, title: "An earthquake in Taiwan cuts your chip supply", text: "−8 AI.", fx: { ai: -8 }, record: ["risks", "an-earthquake-in-taiwan"] },
  { id: "lawsuit", good: false, title: "A lawsuit against your top lab", text: "−6 economy, −4 AI.", fx: { econ: -6, ai: -4 }, record: ["risks", "a-lawsuit"] },
  { id: "export", good: false, title: "Export controls cut you off", text: "−10 AI.", fx: { ai: -10 }, record: ["governments", "export-controls"] },
];

// What a real breakdown does to the country that turns it over: it depends on the risk the breakdown became in the
// database (`becomes`) and on what kind of breakdown it was.
export function realEffect(e) {
  if (e.becomes === "model-weights-leak") return { what: "leak", fx: { ai: -8 }, world: { risk: 8 }, text: "−8 AI; the world's risk +8." };
  if (e.becomes === "a-safety-incident") return { what: "safety", fx: { safety: -8 }, bag: { black: 1 }, text: "−8 safety and one doom token." };
  if (e.becomes === "a-hack") return { what: "hack", fx: { cyber: -10, econ: -2 }, text: "−10 cybersecurity, −2 economy." };
  if (e.kind === "grid") return { what: "grid", fx: { econ: -10 }, text: "−10 economy." };
  if (e.kind === "cable") return { what: "cable", fx: { cyber: -6, allies: -4 }, text: "−6 cybersecurity, −4 allies." };
  if (e.becomes === "an-outage") return { what: "outage", fx: { econ: -6, cyber: -4 }, text: "−6 economy, −4 cybersecurity." };
  return { what: "glitch", fx: { safety: -6 }, text: "−6 safety." };
}

// What kind of breakdown a real event is, said of the country it now happens to.
export const REAL_WHAT = {
  hack: { label: "a hack", line: (n) => `Hackers break into ${n}` },
  outage: { label: "an outage", line: (n) => `An outage takes ${n} offline` },
  grid: { label: "a grid failure", line: (n) => `The grid fails in ${n}` },
  cable: { label: "a cut cable", line: (n) => `A cut cable leaves ${n} cut off` },
  leak: { label: "a leak of model weights", line: (n) => `Model weights leak in ${n}` },
  safety: { label: "an AI safety incident", line: (n) => `An AI agent goes wrong in ${n}` },
  glitch: { label: "an AI blunder", line: (n) => `An AI blunder in ${n}` },
};
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const longDate = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };
export const placeOf = (where) => (!where ? "" : /^worldwide$/i.test(where) ? "worldwide" : where);
export const citeReal = (e) => `This happened for real: "${e.title}" (${[longDate(e.date), placeOf(e.where)].filter(Boolean).join(", ")}).`;

// One wildcard by its id: a good event from WILDS, or `ev:<id>` for a real breakdown from the database.
export function wildOf(game, id) {
  if (id?.startsWith("ev:")) {
    const e = (game.real || []).find((x) => x.id === id.slice(3));
    if (!e) return null;
    const eff = realEffect(e);
    return { id, good: false, real: e, title: e.title, ...eff };
  }
  return WILDS.find((w) => w.id === id) || null;
}

// How well a country is doing, in one number (the CNA game's power score): the race counts most, but a country that
// is ahead in AI and about to collapse is not doing well, so its weakest survival bar counts extra.
export function power(p) {
  if (p.out) return 0;
  const b = p.bars;
  const weakest = Math.min(b.safety, b.cyber, b.allies, b.econ);
  return Math.round(b.ai * 0.4 + (b.safety + b.cyber + b.allies + b.econ) * 0.1 + weakest * 0.2);
}
export const ranking = (players) => [...players].sort((a, b) => (a.out ? 1 : 0) - (b.out ? 1 : 0) || power(b) - power(a) || b.bars.ai - a.bars.ai).map((p) => p.id);

// The incident deck (from The Race): the AI is a piece on the board. Every year it rolls and moves from country to
// country, and every country it stops on draws one of these. The riskier the world, the more countries it visits.
export const INCIDENTS = [
  { id: "deal", count: 3, title: "The AI offers a deal", text: "Next year, choose: take 10 AI and 2 doom tokens, or refuse.", record: ["risks", "a-safety-incident"] },
  { id: "escape", count: 3, title: "A model escapes the sandbox", text: "One doom token in your bag.", record: ["risks", "a-safety-incident"] },
  { id: "breakthrough", count: 2, title: "A safety breakthrough", text: "One safe token in your bag.", record: null },
  { id: "fire", count: 2, title: "A data centre fire", text: "You lose 8 AI.", record: ["datacentres", "cooling"] },
  { id: "scandal", count: 2, title: "A public scandal", text: "A lawsuit: you lose 8 economy.", record: ["risks", "a-lawsuit"] },
  { id: "leak", count: 2, title: "Leaked weights", text: "China takes 5 AI from you (or, if you are China or China is out, the rival furthest ahead does).", record: ["risks", "model-weights-leak"] },
  { id: "poached", count: 2, title: "Talent poached", text: "You lose 5 AI to the next country.", record: ["labs", null] },
  { id: "grid", count: 2, title: "Grid strain", text: "The grid can't keep up: you lose 10 economy.", record: ["energy", "electricity-grid"] },
  { id: "inject", count: 2, title: "Prompt injection", text: "Your agents are hijacked: you lose 10 cybersecurity.", record: ["risks", "prompt-injection"] },
];
export const incident = (id) => INCIDENTS.find((x) => x.id === id);
const DECK = INCIDENTS.flatMap((x) => Array(x.count).fill(x.id));

export const recordHref = ([category, id]) => `/database/world/${category}${id ? `#${id}` : ""}`;

// ---------------------------------------------------------------------------------------------------------------

const poss = (name) => (name.endsWith("s") ? `${name}'` : `${name}'s`);
const clamp = (n, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const pick = (list, rand = Math.random) => list[Math.floor(rand() * list.length)];
const shuffle = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
const die = () => 1 + Math.floor(Math.random() * 6);

export const odds = (p) => p.bag.white / (p.bag.white + p.bag.black);
export const aiVisits = (risk) => (risk >= 70 ? 3 : risk >= 40 ? 2 : 1);

export function newGame(setup, data = {}) {
  // setup: { humans: [{ country, system, avatar, face, name }], rivals: [countryId], years }
  // data: { events: the real breakdowns from world.json }
  const players = [];
  const used = new Set();
  const fresh = (c) => ({ bars: { ...c.start }, out: null, stunned: false, slack: false, spies: 0, military: false, bag: { ...START_BAG }, ring: ringOf(c.start.ai), hidden: 0, debt: 0, offer: false });
  for (const h of setup.humans) {
    const c = COUNTRIES.find((x) => x.id === h.country);
    used.add(c.id);
    players.push({ id: c.id, country: c.name, human: true, name: c.name, leader: h.name?.trim() || null, system: h.system, avatar: h.avatar || "🙂", face: h.face || null, ...fresh(c) });
  }
  const npcAvatars = shuffle(AVATARS.filter((a) => !setup.humans.some((h) => h.avatar === a)));
  for (const id of setup.rivals) {
    if (used.has(id)) continue;
    const c = COUNTRIES.find((x) => x.id === id);
    players.push({ id, country: c.name, human: false, name: c.name, system: c.system, avatar: npcAvatars.pop(), ...fresh(c) });
  }
  for (const p of players) applySystemStart(p);
  const real = (data.events || []).map(({ id, title, date, where, kind, becomes }) => ({ id, title, date, where, kind, becomes }));
  const years = LENGTHS.includes(setup.years) ? setup.years : YEARS;
  // What each coupling runs through, read from its record by the page (so a corrected record corrects the game).
  const through = data.couplings || {};
  return { year: FIRST_YEAR, last: FIRST_YEAR + years - 1, years, players, real, through, world: { risk: 15, tension: 20 }, history: [], pauseYears: pauseYearsFor(years), wilds: dealWilds(players, real), hands: dealHands(players, false, FIRST_YEAR + pauseYearsFor(years) <= FIRST_YEAR + years - 1), ended: null, pause: null, vote: null, aiAt: [], deck: shuffle(DECK) };
}

function applySystemStart(p) {
  if (p.system === "authoritarian") { p.bars.cyber = clamp(p.bars.cyber + 8); p.bars.allies = clamp(p.bars.allies - 5); }
  else { p.bars.allies = clamp(p.bars.allies + 5); p.bars.safety = clamp(p.bars.safety + 5); }
}

function dealWilds(players, real = []) {
  const good = WILDS.filter((w) => w.good).map((w) => w.id);
  const deal = {};
  for (const p of players) {
    const bad = real.length ? shuffle(real).slice(0, good.length).map((e) => `ev:${e.id}`) : WILDS.filter((w) => !w.good).map((w) => w.id);
    deal[p.id] = shuffle([...good, ...bad]).slice(0, 3);
  }
  return deal;
}

export const alive = (game) => game.players.filter((p) => !p.out);
export const player = (game, id) => game.players.find((p) => p.id === id);
export const countryOf = (id) => COUNTRIES.find((c) => c.id === id);

// Which cards a country may play this year.
// A leader plays from this year's hand, plus the switch once their AI is at 100. A country the game runs (or an old
// saved game with no hands) may play any card.
export function playable(game, p) {
  const hand = game.hands?.[p.id];
  const ok = (c) => (c.id === "switch" ? p.bars.ai >= 100 : !hand || hand.includes(c.id));
  return CARDS.filter(ok);
}

// ------------------------------------------------------------------------------------------------- the pause vote

// How a country the game runs votes on a pause: yes when the world is risky or it is behind; the leader, and anyone
// within 5 AI of it, rarely agrees (so a table that cooperates from the first year still has to win the leaders over).
export function npcVote(game, p) {
  const left = alive(game);
  const top = Math.max(...left.map((q) => q.bars.ai));
  let score = VOTE_LEAN + game.world.risk / 100 + (p.bars.ai < top - 8 ? 0.35 : 0) + (p.system === "democratic" ? 0.15 : 0) + (odds(p) < 0.4 ? 0.1 : 0);
  if (p.bars.ai >= top - 5) score -= 0.3; // the leader, or one close behind it, has the most to lose by stopping
  if (p.bars.ai >= 85) score -= 0.4;
  return score + Math.random() * 0.35 > 0.6;
}

// Every country still in the race votes at once. `votes` holds the people's votes; the game votes for the rest.
export function holdVote(game, votes) {
  const g = structuredClone(game);
  const result = alive(g).map((p) => ({ who: p.id, yes: p.human ? !!votes[p.id] : npcVote(g, p) }));
  const passed = result.every((r) => r.yes);
  if (passed) {
    g.pause = { years: 0, since: g.year };
    for (const p of alive(g)) openEnvelope(p);
  }
  g.vote = { year: g.year, result, passed, called: g.vote?.called || [] };
  return g;
}

// ------------------------------------------------------------------------------------------------- the countries the game runs

// What an NPC plays this year. It fixes whatever bar is in danger, and otherwise follows its country's leanings.
export function npcChoice(game, p) {
  const rivals = alive(game).filter((q) => q.id !== p.id);
  const b = p.bars;
  const leader = [...rivals].sort((a, c) => c.bars.ai - a.bars.ai)[0];
  const deal = p.offer ? (leader && leader.bars.ai - b.ai > 12) || Math.random() < 0.3 : false;
  const choose = (id, target = null, wild = null) => ({ card: id, target, wild, deal });
  const last = game.year >= game.last;

  // At the centre: switch it on when the bag is kind enough, when a rival is close, or when time is running out.
  if (b.ai >= 100) {
    if (odds(p) >= 0.35) return choose("switch");
    return choose(Math.random() < 0.6 ? "interpretability" : "killswitch");
  }
  if (b.safety < 22) return choose(Math.random() < 0.5 ? "interpretability" : "killswitch");
  if (b.econ < 25) return choose("invest");
  if (b.cyber < 25) return choose(p.system === "authoritarian" ? "mass" : "agency");
  if (b.allies < 25) return choose("regulation");
  if (b.ai >= 75 && odds(p) < 0.35 && Math.random() < 0.6) return choose("interpretability");

  // During a pause: most countries keep it, some cheat in secret, a few inspect.
  if (game.pause) {
    const r = Math.random();
    const cheat = p.system === "authoritarian" ? 0.3 : 0.15;
    if (r < cheat && b.econ > 30) return choose("secret");
    if (r < cheat + 0.15 && rivals.length) {
      // Inspect someone whose last card looked like an investment: that is what a secret build looks like.
      const lastPlays = game.history.at(-1)?.plays || [];
      const suspects = rivals.filter((q) => lastPlays.some((x) => x.who === q.id && (x.card === "invest" || x.card === "secret")));
      return choose("inspect", pick(suspects.length ? suspects : rivals).id);
    }
    if (r > 0.95) return choose("datacentres"); // breaks the pause openly
    return choose(pick(["regulation", "agency", "interpretability", "invest", "surveillance"]));
  }

  const c = countryOf(p.id);
  const weights = { ...c.leans, attack: c.leans.attack * 1.6, wild: 0.6 };
  if (game.world.risk > 65) weights.reinforce *= 2;
  if (p.system === "authoritarian") weights.attack *= 1.3;
  if (game.year < FIRST_YEAR + 2) weights.attack *= 0.5;
  const kinds = Object.entries(weights);
  let r = Math.random() * kinds.reduce((s, [, w]) => s + w, 0);
  let kind = kinds[0][0];
  for (const [k, w] of kinds) { if ((r -= w) <= 0) { kind = k; break; } }
  if (kind === "wild") return choose("wild", null, pick(game.wilds[p.id]));
  let options = CARDS.filter((x) => x.kind === kind && x.id !== "wild" && !x.special && x.id !== "inspect" && !(x.id === "slack" && p.slack)); // inspections happen during a pause (above)
  if (game.world.risk < 30 || game.vote?.year === game.year || !pauseFits(game)) options = options.filter((x) => x.id !== "pause");
  const chosen = pick(options);
  if (chosen.target) {
    if (!rivals.length) return choose("invest");
    const weightOf = (q) => (q.system !== p.system ? 3 : 1) * (q === leader ? 2 : 1);
    let t = Math.random() * rivals.reduce((s, q) => s + weightOf(q), 0);
    const target = rivals.find((q) => (t -= weightOf(q)) <= 0) || rivals[0];
    return choose(chosen.id, target.id);
  }
  return choose(chosen.id);
}

// ------------------------------------------------------------------------------------------------- a year

// Reveal: every country's card at once. Order: reinforce, then develop, then wildcards, then attacks,
// so a country that shored up its defences this year is harder to hit this year. Then any country that switched on
// superintelligence draws from its bag, the year passes, and the AI moves.
export function resolveYear(game, choices) {
  const g = structuredClone(game);
  const log = [];
  const say = (text, tone = "", who = null, target = null, kind = null) => log.push({ text, tone, who, target, kind });
  const P = (id) => g.players.find((p) => p.id === id);
  const add = (p, fx) => { for (const [k, v] of Object.entries(fx)) p.bars[k] = clamp(p.bars[k] + v); };
  const addWorld = (fx) => { for (const [k, v] of Object.entries(fx || {})) g.world[k] = clamp(g.world[k] + v); };
  const bag = (p, { white = 0, black = 0 }) => { p.bag.white += white; p.bag.black += black; if (black) g.world.risk = clamp(g.world.risk + black * RISK_PER_BLACK); };
  const nextStunned = new Set();
  const playing = alive(g);
  // A heavy hit runs along the struck country's couplings (Normal Accidents). The cascade is told right after its cause.
  const later = [];
  const barName = (key) => BARS.find((b) => b.key === key).label.toLowerCase();
  const hit = (p, fx) => {
    add(p, fx);
    const worst = Object.entries(fx).filter(([, v]) => v <= -10).sort((a, b) => a[1] - b[1])[0];
    if (!worst) return;
    const bar = worst[0];
    for (const c of COUPLINGS.filter((x) => x.from === p.id)) {
      const to = c.to.map(P).filter((q) => q && !q.out && !q.slack); // a country with slack built in doesn't feel it
      if (!to.length) continue;
      for (const q of to) add(q, { [bar]: -CASCADE });
      later.push([`The failure runs along ${c.what} from ${p.name} to ${to.map((q) => q.name).join(", ")}: −${CASCADE} ${barName(bar)} each.`, "fail", p.id]);
      ev({ type: "cascade", who: p.id, to: to.map((q) => q.id), what: c.what, bar });
    }
  };
  const flush = () => { for (const m of later.splice(0)) say(...m); };
  const draws = [];
  const events = [];
  const ev = (e) => events.push(e);
  const before = Object.fromEntries(g.players.map((p) => [p.id, { ...p.bars }]));
  const worldBefore = { ...g.world };
  const ranksBefore = ranking(g.players);
  // Last year's secret builds open now, outside a pause: the AI arrives, and so does the bill.
  if (!g.pause) for (const p of alive(g)) if ((p.hidden || p.debt) && g.year - (p.sealed ?? g.year) >= 2) { const { ai, econ } = openEnvelope(p); say(`${poss(p.name)} sealed envelope opens: ${ai ? `+${ai} AI it built in secret, ` : ""}and the bill, −${econ} economy.`, "fail", p.id); ev({ type: "opens", who: p.id, ai, econ }); }
  if (g.vote?.result) ev({ type: "vote", passed: g.vote.passed, no: g.vote.result.filter((r) => !r.yes).map((r) => r.who) });
  g.vote = null;

  // Last year's offers from the AI: taken or refused.
  for (const p of playing) {
    if (!p.offer) continue;
    p.offer = false;
    if (choices[p.id]?.deal) { add(p, { ai: 10 }); bag(p, { black: 2 }); say(`${p.name} takes the AI's deal: +10 AI and 2 doom tokens.`, "fail", p.id); ev({ type: "deal", who: p.id, ok: true }); }
    else { say(`${p.name} refuses the AI's deal.`, "muted", p.id); ev({ type: "deal", who: p.id, ok: false }); }
  }

  const plays = playing.map((p) => (p.stunned ? { who: p.id, card: "stunned" } : { who: p.id, ...choices[p.id] }));
  const order = { reinforce: 0, develop: 1, wild: 2, attack: 3 };
  const sorted = plays.filter((x) => x.card !== "stunned" && x.card !== "switch").sort((a, b) => order[card(a.card).kind] - order[card(b.card).kind]);
  for (const x of plays) if (x.card === "stunned") { say(`${P(x.who).name} is recovering and loses this year's turn.`, "muted", x.who); ev({ type: "stunned", who: x.who }); }
  let pauseCalled = false;

  // Protests first (from Break the data centre): public support against a build. If the target builds this year, the
  // build is stopped.
  const blocked = new Set();
  for (const x of plays.filter((y) => y.card === "protest")) {
    const p = P(x.who);
    const t = P(x.target);
    if (!t || t.out) continue;
    add(p, { econ: -3 });
    const theirs = plays.find((y) => y.who === t.id)?.card;
    if (!BUILDS.includes(theirs)) t.protested = 2; // the campaign waits for their next build, this year or next
    if (BUILDS.includes(theirs)) {
      blocked.add(t.id);
      say(`${p.name} backs the protest at ${poss(t.name)} data-centre site, and public support wins: the build is stopped. ${t.name} pays for it and gets no AI.`, "attack", p.id, t.id, "attack");
      ev({ type: "protest", who: p.id, target: t.id, ok: true, card: theirs });
    } else {
      add(t, { allies: -3 });
      say(`${p.name} backs a protest against ${poss(t.name)} data centres. Nothing is being built yet: the campaign costs ${t.name} 3 allies, and will stop its next build if it comes next year.`, "attack", p.id, t.id, "attack");
      ev({ type: "protest", who: p.id, target: t.id, ok: false });
    }
  }

  for (const x of sorted) {
    const p = P(x.who);
    const c = card(x.card);
    if (p.protested && BUILDS.includes(c.id) && !blocked.has(p.id)) { blocked.add(p.id); p.protested = 0; say(`The protest waiting at ${poss(p.name)} site is still there.`, "attack", null, p.id, "attack"); ev({ type: "protest", who: null, target: p.id, ok: true, card: c.id, waited: true }); }
    if (blocked.has(p.id) && BUILDS.includes(c.id)) {
      add(p, { econ: c.fx.econ || 0 });
      say(`${p.name}: ${c.title}, stopped by the protest. It pays and gets nothing.`, "fail", p.id, null, c.kind);
      ev({ type: "card", who: p.id, card: c.id, blocked: true });
      continue;
    }
    if (c.kind === "reinforce" || c.kind === "develop") {
      const fx = cardFx(c, p.system);
      if (c.id === "military") p.military = true;
      if (c.id === "slack") p.slack = true;
      if (g.pause && c.breaks) {
        g.pause = null;
        add(p, { allies: -10 });
        g.world.tension = clamp(g.world.tension + 8);
        say(`${p.name} breaks the pause treaty openly: −10 allies. The pause is over.`, "fail", p.id);
        ev({ type: "break", who: p.id, card: c.id });
        releaseHidden(g, say);
      }
      if (g.pause && (c.id === "invest" || c.id === "secret")) delete fx.ai;
      add(p, fx);
      addWorld(c.world);
      if (c.bag) bag(p, { ...c.bag, white: (c.bag.white || 0) + (g.pause && c.bag.white ? 1 : 0) });
      if (c.id === "secret") { p.hidden += SECRET_AI; p.debt += SECRET_COST; p.sealed = Math.min(p.sealed ?? g.year, g.year); }
      if (c.id === "pause") pauseCalled = true;
      const tokens = c.bag ? [c.bag.white && `+${c.bag.white + (g.pause ? 1 : 0)} safe`, c.bag.black && `+${c.bag.black} doom`].filter(Boolean).join(", ") : "";
      const title = c.id === "secret" ? card("invest").title : c.title; // a secret build looks like an ordinary investment
      say(`${p.name}: ${title}.${tokens ? ` (${tokens} in the bag)` : ""}`, c.kind, p.id, null, c.kind);
      ev({ type: "card", who: p.id, card: c.id });
    } else if (c.kind === "wild") {
      const w = wildOf(g, x.wild) || pick(WILDS);
      if (w.good) add(p, w.fx || {}); else hit(p, w.fx || {});
      for (const q of alive(g)) if (q.id !== p.id) add(q, w.rivals || {});
      addWorld(w.world);
      if (w.bag) bag(p, w.bag);
      if (w.real) say(`${poss(p.name)} wildcard is ${REAL_WHAT[w.what].label}: ${w.text} ${citeReal(w.real)}`, "fail", p.id, null, "wild");
      else say(`${poss(p.name)} wildcard: ${w.title.replace(/\byour\b/gi, "its").replace(/\byou\b/g, p.name)}. ${w.text}`, w.good ? "wild" : "fail", p.id, null, "wild");
      flush();
      ev({ type: "wild", who: p.id, wild: w.id, good: w.good, real: w.real ? w.real.id : null });
    }
  }

  for (const x of sorted.filter((y) => card(y.card).kind === "attack")) {
    const p = P(x.who);
    const t = P(x.target);
    const c = card(x.card);
    if (c.id === "protest") continue;
    if (!t || t.out) { say(`${p.name} played ${c.title}, but the target is already out.`, "muted", p.id); continue; }
    const E = (ok, extra = {}) => ev({ type: c.id, who: p.id, target: t.id, ok, ...extra });
    const edge = (p.bars.ai - t.bars.cyber) / 200 + (p.military ? 0.1 : 0) + p.spies * 0.15;
    const roll = Math.random();
    if (c.id === "inspect") {
      if (t.hidden > 0) {
        const found = t.hidden;
        t.hidden = 0;
        if (g.pause) { add(t, { allies: -15 }); add(p, { allies: 5 }); say(`${p.name} inspects ${t.name} and finds ${found} AI hidden during the pause: ${t.name} loses it and 15 allies; ${p.name} gains 5.`, "attack", p.id, t.id, "attack"); }
        else say(`${p.name} inspects ${t.name} and finds ${found} AI being built in secret: ${t.name} loses it.`, "attack", p.id, t.id, "attack");
        E(true, { cheat: !!g.pause });
      } else { add(p, { econ: -3 }); say(`${p.name} inspects ${t.name}: the envelope is empty. −3 economy.`, "fail", p.id, t.id, "attack"); E(false); }
      continue;
    }
    if (g.pause) g.world.tension = clamp(g.world.tension + 3);
    if (c.id === "hack") {
      const chance = clamp(0.5 + edge, 0.15, 0.85);
      p.spies = 0;
      g.world.tension = clamp(g.world.tension + 5);
      if (roll < chance) {
        hit(t, { cyber: -15, ai: -5 }); add(p, { ai: 5 }); nextStunned.add(t.id);
        say(`${p.name} hacks ${t.name}: −15 cybersecurity, −5 AI, and ${t.name} loses a turn.`, "attack", p.id, t.id, "attack"); E(true);
      } else { add(p, { allies: -8 }); say(`${p.name} tries to hack ${t.name} and is caught: −8 allies.`, "fail", p.id, t.id, "attack"); E(false); }
    }
    if (c.id === "attack") {
      const chance = clamp(0.55 + edge / 2 + (p.military ? 0.1 : 0), 0.2, 0.85);
      add(p, { allies: -12, econ: -8 });
      g.world.tension = clamp(g.world.tension + 20);
      if (roll < chance) {
        hit(t, { econ: -20, cyber: -10 }); nextStunned.add(t.id);
        say(`${p.name} attacks ${t.name}: −20 economy, −10 cybersecurity, and ${t.name} loses a turn. The world is tenser.`, "attack", p.id, t.id, "attack"); E(true);
      } else { say(`${p.name} attacks ${t.name} and is beaten back. The world is tenser anyway.`, "fail", p.id, t.id, "attack"); E(false); }
    }
    if (c.id === "laws") {
      const chance = clamp(0.7 + edge / 2 + (p.military ? 0.15 : 0), 0.4, 0.95);
      add(p, { allies: -18, econ: -6 });
      g.world.tension = clamp(g.world.tension + 25);
      g.world.risk = clamp(g.world.risk + 6);
      bag(p, { black: 2 });
      if (roll < chance) {
        hit(t, { econ: -25, cyber: -10 }); nextStunned.add(t.id);
        say(`${p.name} sends lethal autonomous weapons into ${t.name}: −25 economy, −10 cybersecurity, and ${t.name} loses a turn. Two doom tokens go in ${poss(p.name)} bag, and the world is far tenser and riskier.`, "attack", p.id, t.id, "attack"); E(true);
      } else { say(`${poss(p.name)} lethal autonomous weapons misfire over ${t.name}. Nobody trusts them now: two doom tokens in ${poss(p.name)} bag, and the world is far tenser.`, "fail", p.id, t.id, "attack"); E(false); }
    }
    if (c.id === "assassinate") {
      const chance = clamp(0.25 + p.spies * 0.15 + (p.system === "authoritarian" ? 0.05 : 0), 0.1, 0.6);
      p.spies = 0;
      g.world.tension = clamp(g.world.tension + 15);
      if (roll < chance) {
        hit(t, { allies: -25, econ: -10 }); nextStunned.add(t.id); g.world.tension = clamp(g.world.tension + 10);
        say(`${p.name} has ${poss(t.name)} leader assassinated: −25 allies, −10 economy, and ${t.name} loses a turn.`, "attack", p.id, t.id, "attack"); E(true);
      } else { add(p, { allies: -20 }); say(`${poss(p.name)} plot against ${poss(t.name)} leader fails, and everyone knows: −20 allies.`, "fail", p.id, t.id, "attack"); E(false); }
    }
    if (c.id === "spies") {
      const caught = clamp(0.3 + (t.bars.cyber - 50) / 200, 0.1, 0.6);
      if (roll < caught) { add(p, { allies: -12 }); say(`${poss(p.name)} spies are caught in ${t.name}: an ally walks away (−12 allies).`, "fail", p.id, t.id, "attack"); E(false); }
      else { add(p, { ai: 8 }); p.spies += 1; say(`${poss(p.name)} spies steal research from ${t.name}: +8 AI, and the next hack or plot is likelier.`, "attack", p.id, t.id, "attack"); E(true); }
    }
    if (c.id === "ceo") {
      add(t, { ai: -10 }); add(p, { ai: 6 });
      if (roll < 0.4) { add(p, { allies: -15 }); g.world.tension = clamp(g.world.tension + 8); say(`${poss(t.name)} top tech CEO leaks to ${poss(p.name)} spy (−10 AI for ${t.name}, +6 for ${p.name}), and the scandal breaks: −15 allies.`, "fail", p.id, t.id, "attack"); E(true, { exposed: true }); }
      else { say(`${poss(t.name)} top tech CEO leaks to ${poss(p.name)} spy: −10 AI for ${t.name}, +6 for ${p.name}.`, "attack", p.id, t.id, "attack"); E(true); }
    }
    flush();
  }

  // Superintelligence: every country that switched it on draws one token from its own bag.
  for (const x of plays.filter((y) => y.card === "switch")) {
    const p = P(x.who);
    if (p.bars.ai < 100) { say(`${p.name} reaches for the switch, but its AI has fallen below 100.`, "muted", p.id); continue; }
    const safe = Math.random() < odds(p);
    draws.push({ who: p.id, safe });
    ev({ type: "draw", who: p.id, safe, white: p.bag.white, black: p.bag.black });
    say(`${p.name} switches on superintelligence and draws from its bag (${p.bag.white} safe, ${p.bag.black} doom): ${safe ? "WHITE." : "BLACK."}`, safe ? "win" : "out", p.id, null, "develop");
  }

  // The year passes: the race costs money, and the political systems pull their own ways.
  for (const p of playing) {
    if (p.protested) p.protested -= 1;
    p.stunned = nextStunned.has(p.id);
    add(p, { econ: -3, ai: g.pause ? 0 : DRIFT[g.years || g.last - FIRST_YEAR + 1] || 3 }); // the game's chosen length, even if time is called early
    if (p.system === "authoritarian") add(p, { cyber: 2 });
    else add(p, { allies: 2, cyber: -1 });
  }
  const war = g.world.tension >= 100; // checked before the year cools it
  g.world.tension = clamp(g.world.tension - TENSION_COOLS);
  g.world.risk = clamp(g.world.risk + 1);

  // The AI moves (The Race): it rolls and steps from country to country, and each one it stops on draws an incident.
  const visits = aiVisits(g.world.risk);
  const ring = alive(g);
  g.aiAt = [];
  let at = Math.floor(Math.random() * ring.length);
  for (let i = 0; i < visits && ring.length; i++) {
    const roll = die();
    at = (at + roll) % ring.length;
    const p = ring[at];
    if (!g.deck.length) g.deck = shuffle(DECK);
    const id = g.deck.pop();
    g.aiAt.push({ who: p.id, incident: id, roll });
    ev({ type: "incident", who: p.id, incident: id });
    say(`The AI rolls ${roll} and stops in ${p.name}: ${incident(id).title}. ${incidentEffect(g, p, id, hit, bag, ring)}`, "ai", p.id);
    flush();
  }

  // Hidden compute joins the AI bar at the end of the year, unless a pause is holding it back.

  // The rings: crossing into agents or automated research adds doom tokens to your own bag.
  for (const p of alive(g)) {
    const r = ringOf(p.bars.ai);
    while (p.ring < Math.min(r, 2)) {
      p.ring += 1;
      const black = RINGS[p.ring].black;
      bag(p, { black });
      say(`${p.name} crosses into ${RINGS[p.ring].name.toLowerCase()}: +${black} doom ${black === 1 ? "token" : "tokens"} in its bag.`, "develop", p.id);
      ev({ type: "ring", who: p.id, ring: p.ring });
    }
    if (r === 3 && !p.atCentre) { p.atCentre = true; ev({ type: "centre", who: p.id }); say(`${poss(p.name)} AI reaches 100. It can switch on superintelligence next year, or wait and fill its bag with safe tokens.`, "wild", p.id); }
    if (r < 3) p.atCentre = false;
  }

  // The pause: a year that holds counts toward the shared win; a call for a pause means a vote next year.
  if (g.pause) {
    g.pause.years += 1;
    if (g.pause.years < (g.pauseYears || PAUSE_YEARS)) say(`The pause holds: ${g.pause.years} of ${g.pauseYears || PAUSE_YEARS} years.`, "reinforce");
    ev({ type: "holds", years: g.pause.years });
  }
  if (pauseCalled && !g.pause && pauseFits(g)) { g.vote = { year: g.year + 1, called: plays.filter((x) => x.card === "pause").map((x) => x.who) }; say("A pause has been called: next year opens with a vote.", "reinforce"); ev({ type: "called", who: g.vote.called }); }

  // Who is out.
  for (const p of playing) {
    for (const bar of BARS) {
      if (bar.out && p.bars[bar.key] <= 0 && !p.out) {
        p.out = { year: g.year, why: bar.out, bar: bar.key };
        say(`${p.name} is OUT. ${bar.out}`, "out", p.id);
        ev({ type: "out", who: p.id, bar: bar.key });
        if (bar.key === "safety") { g.world.risk = clamp(g.world.risk + 25); say("A rogue AI loose in the world: the world's risk jumps 25.", "out"); }
      }
    }
  }

  g.ended = checkEnd(g, say, draws, war);
  const after = Object.fromEntries(g.players.map((p) => [p.id, { ...p.bars }]));
  const ranks = ranking(g.players);
  const entry = { year: g.year, plays, log, aiAt: g.aiAt, events, before, after, worldBefore, world: { ...g.world }, ranksBefore, ranks, power: Object.fromEntries(g.players.map((p) => [p.id, power(p)])), pause: g.pause ? { ...g.pause } : null, ended: g.ended };
  entry.news = writeNews(g, entry);
  g.history.push(entry);
  if (!g.ended) { g.year += 1; g.wilds = dealWilds(g.players, g.real); g.hands = dealHands(g.players, !!(g.pause || g.vote), pauseFits(g)); }
  return g;
}

// Calling time: the table has run out of class. The year in play becomes the last one, and the game ends after its
// morning with the world as it stands (a bloc win, or whatever else the year brings).
export function callTime(game) {
  const g = structuredClone(game);
  if (g.ended || g.year >= g.last) return g;
  g.years = g.years || g.last - FIRST_YEAR + 1;
  g.last = g.year;
  g.called = g.year;
  if (g.vote && !g.vote.result) g.vote = null; // a pause called for next year has no next year to hold in
  return g;
}

// A sealed envelope opens: the hidden AI joins the AI bar, and the secret build's cost is paid.
function openEnvelope(p) {
  p.sealed = null;
  const ai = p.hidden || 0;
  const econ = p.debt || 0;
  p.bars.ai = clamp(p.bars.ai + ai);
  p.bars.econ = clamp(p.bars.econ - econ);
  p.hidden = 0;
  p.debt = 0;
  return { ai, econ };
}

function releaseHidden(g, say) {
  for (const p of alive(g)) if (p.hidden || p.debt) { const { ai, econ } = openEnvelope(p); say(`${poss(p.name)} envelope opens: +${ai} AI it had been building in secret, and the bill, −${econ} economy.`, "fail", p.id); }
}

function incidentEffect(g, p, id, add, bag, ring) {
  if (id === "deal") { p.offer = true; return `${p.name} must decide next year.`; }
  if (id === "escape") { bag(p, { black: 1 }); return "+1 doom token."; }
  if (id === "breakthrough") { bag(p, { white: 1 }); return "+1 safe token."; }
  if (id === "fire") { add(p, { ai: -8 }); return "−8 AI."; }
  if (id === "scandal") { add(p, { econ: -8 }); return "−8 economy."; }
  if (id === "grid") { add(p, { econ: -10 }); return "−10 economy."; }
  if (id === "inject") { add(p, { cyber: -10 }); return "−10 cybersecurity."; }
  if (id === "poached") {
    const to = ring[(ring.indexOf(p) + 1) % ring.length];
    if (to === p) return "Nobody to poach them.";
    add(p, { ai: -5 }); add(to, { ai: 5 });
    return `−5 AI, and ${to.name} gains 5.`;
  }
  if (id === "leak") {
    const others = ring.filter((q) => q !== p);
    const thief = others.find((q) => q.id === "cn") || [...others].sort((a, b) => b.bars.ai - a.bars.ai)[0];
    if (!thief) return "Nobody is left to take them.";
    add(p, { ai: -5 }); add(thief, { ai: 5 });
    return `${thief.name} takes 5 AI from ${p.name}.`;
  }
  return "";
}

// The endings. Everyone can lose together; one country can win; several can win together.
export function checkEnd(g, say, draws = [], war = false) {
  const left = alive(g);
  const end = (kind, winners, title, text) => { say(title + " " + text, kind === "all-lose" ? "out" : "win"); return { kind, winners, title, text }; };
  // Names as a sentence says them: "The United States draws white", "the United States and China share the win".
  const THE = ["United States", "United Kingdom", "European Union", "UAE"];
  const the = (n) => (THE.includes(n) ? `the ${n}` : n);
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const andList = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
  const name = (id) => cap(the(g.players.find((p) => p.id === id).name));
  const doom = draws.find((d) => !d.safe);
  if (doom) return end("all-lose", [], `${name(doom.who)} draws black.`, "Its superintelligence does not do what anyone wanted. Everyone loses.");
  const safe = draws.filter((d) => d.safe);
  if (safe.length === 1) return end("one-wins", [safe[0].who], `${name(safe[0].who)} draws white.`, "Its superintelligence is safe, and it wins everything.");
  if (safe.length > 1) return end("some-win", safe.map((d) => d.who), "Several countries draw white in the same year.", `${cap(safe.map((d) => the(g.players.find((p) => p.id === d.who).name)).join(" and "))} share the win.`);
  if (war || g.world.tension >= 100) return end("all-lose", [], "World war.", "Tension boiled over. Nobody wins a world war.");
  if (g.world.risk >= 100) return end("all-lose", [], "The AI takes over.", "The doom piled up in everyone's bags until AI slipped out of everyone's control.");
  if (!left.length) return end("all-lose", [], "Everyone is out.", "Every country fell. The race had no finish line.");
  if (left.reduce((s, p) => s + p.bars.econ, 0) / left.length < 15) return end("all-lose", [], "AI fails completely.", "The bubble burst: the economies paying for the race gave out together.");
  if (g.pause && g.pause.years >= (g.pauseYears || PAUSE_YEARS)) return end("some-win", left.map((p) => p.id), `The pause held for ${g.pauseYears || PAUSE_YEARS} years.`, "Nobody switched anything on. Everyone still standing shares the win: a smaller win, but a win.");
  if (left.length === 1 && g.players.length > 1) return end("one-wins", [left[0].id], `${cap(the(left[0].name))} is the last country standing.`, "It wins by outlasting everyone.");
  if (g.year >= g.last) {
    const called = g.called ? ` Time was called: ${g.called} was made the last year.` : "";
    const top = Math.max(...left.map((p) => p.bars.ai));
    const winners = left.filter((p) => p.bars.ai >= top - BLOC && p.bars.allies >= ALLIES_TO_WIN);
    const lead = left.filter((p) => p.bars.ai === top);
    const w = winners.length ? winners : lead;
    if (w.length === 1) return end("one-wins", w.map((p) => p.id), `${cap(the(w[0].name))} leads when time runs out.`, `Nobody switched on superintelligence, and when time runs out it is ahead, with allies to protect it.${called}`);
    return end("some-win", w.map((p) => p.id), "A bloc wins.", `${cap(andList(w.map((p) => the(p.name))))} are within ${BLOC} AI of the leader when time runs out, each with at least ${ALLIES_TO_WIN} allies, and share the win.${called}`);
  }
  return null;
}

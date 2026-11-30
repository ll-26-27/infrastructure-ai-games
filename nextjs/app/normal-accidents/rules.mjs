// The rules of Normal Accidents. Plain data and plain functions, so the rules can be read, and tested, without the
// board. Every random draw comes from a seeded generator kept in the game state, so the same seed plays the same game.

// The parts of the system the players keep running. Each is a record in world.json; `x` and `y` place it on the board.
// `physical` parts are the ones made of metal, cable and fuel (the Materiality lens repairs them).
export const PARTS = [
  { id: "gas-power", x: 90, y: 70, physical: true },
  { id: "electricity-grid", x: 90, y: 210, physical: true },
  { id: "undersea-cables", x: 90, y: 350, physical: true },
  { id: "security-teams", x: 330, y: 70 },
  { id: "hyperscale-data-centre", x: 330, y: 280, physical: true },
  { id: "model-weights", x: 560, y: 70 },
  { id: "frontier-model", x: 560, y: 210 },
  { id: "serving-a-model", x: 560, y: 350 },
  { id: "an-ai-agent", x: 790, y: 140 },
  { id: "users", x: 790, y: 320 },
];
const PART_IDS = PARTS.map((p) => p.id);

// Accidents in the database name records that are not parts of the board. Each of those counts as a hit on the part
// it belongs to (a company's data centres, a lab's models). Hackers and governments are not parts: they hit nothing.
export const BELONGS_TO = {
  "grid-operators": "electricity-grid",
  "data-center-alley": "hyperscale-data-centre",
  "amazon-web-services": "hyperscale-data-centre",
  microsoft: "hyperscale-data-centre",
  meta: "hyperscale-data-centre",
  openai: "serving-a-model",
  anthropic: "serving-a-model",
  "training-data": "frontier-model",
  "open-weight-model": "model-weights",
};

// The couplings: when the part on the left fails, the part on the right takes a hit. Each comes from a relation in
// world.json, named in `rel`, except where `rel` is marked as the game's own.
export const COUPLINGS = [
  { from: "gas-power", to: "electricity-grid", rel: "gas power feeds the electricity grid" },
  { from: "electricity-grid", to: "hyperscale-data-centre", rel: "a data centre needs the electricity grid" },
  { from: "undersea-cables", to: "hyperscale-data-centre", rel: "undersea cables connect data centres" },
  { from: "security-teams", to: "hyperscale-data-centre", rel: "security teams defend data centres" },
  { from: "security-teams", to: "model-weights", rel: "model weights are guarded by security teams" },
  { from: "model-weights", to: "frontier-model", rel: "a frontier model is made of its weights" },
  { from: "hyperscale-data-centre", to: "serving-a-model", rel: "models are served from data centres (the game's own link)" },
  { from: "frontier-model", to: "serving-a-model", rel: "users' requests are answered by the model (the game's own link)" },
  { from: "frontier-model", to: "an-ai-agent", rel: "an AI agent runs on a frontier model" },
  { from: "serving-a-model", to: "users", rel: "a model is served for users" },
  { from: "an-ai-agent", to: "users", rel: "an AI agent acts for users" },
];

// The system grows on its own schedule: one of these appears every GROWTH_EVERY rounds, and another whenever the
// system falls short of the speed it is asked for. They are the game's own, guesses at where AI is being wired in next.
export const GROWTH = [
  { from: "an-ai-agent", to: "security-teams", rel: "security teams hand their watch to AI agents (the game's own link)" },
  { from: "hyperscale-data-centre", to: "electricity-grid", rel: "data centres draw so much power they strain the grid (the game's own link)" },
  { from: "an-ai-agent", to: "hyperscale-data-centre", rel: "AI agents run the data centre's operations (the game's own link)" },
  { from: "users", to: "an-ai-agent", rel: "users hand their work over to AI agents (the game's own link)" },
  { from: "undersea-cables", to: "users", rel: "users everywhere reach the model across the cables (the game's own link)" },
  { from: "an-ai-agent", to: "model-weights", rel: "AI agents are given the keys to the weights (the game's own link)" },
];

// The lenses: five of the piles the class sorted the course into on September 28, each a way of seeing the same
// system, and each with a power its player can use once a round, for free. `piles` are category ids in students.json;
// `idea` is the course record the power comes from.
export const LENSES = [
  { id: "method", name: "Method", piles: ["session-02-category-07", "session-03-category-04"], idea: "infrastructural-inversion", thinker: "Bowker, as Star cites him",
    power: "Infrastructural inversion: bring what is hidden forward. Look in the bag for free; a black marble that isn't built in is found and fixed." },
  { id: "materiality", name: "Materiality", piles: ["session-03-category-02", "session-01-category-04"], idea: "mattern-deep-time-of-media-infrastructure", thinker: "Mattern",
    power: "Deep time: the new is laid over older layers. This round, the older layer under one physical part (gas power, the grid, the cables or the data centre) takes the first hit on it, and adds nothing to the bag." },
  { id: "institution", name: "Institution", piles: ["session-02-category-05"], idea: "disposition", thinker: "Easterling",
    power: "Disposition: what an arrangement does, whatever it is said to be for. Loosen one tight coupling for this round, free: no actions and no speed." },
  { id: "representation", name: "Representation", piles: ["session-02-category-06"], idea: "poetics-of-infrastructure", thinker: "Larkin",
    power: "The poetics of infrastructure: built to be seen. Put on a show for the investors, +1 speed this round." },
  { id: "theory", name: "Theory", piles: ["session-03-category-01", "session-01-category-02", "session-02-category-02"], idea: "autonomous-technology", thinker: "Winner",
    power: "Autonomous technology: name what the system is doing. This round it is asked for 1 less speed." },
];
export const LENS_IDS = LENSES.map((l) => l.id);

// What the automated system proposes to the human in the loop, one a round. Each has a benefit you can see and a
// risk you can't: approving it draws a token from the bag, and a fault means the risk happens too.
export const PROPOSALS = {
  "auto-restart": { idea: "ironies-of-automation",
    say: (t) => `The agent will restart ${t} by itself, without waiting for a check.`, good: (t) => `${t} gets a point back.`, bad: (t) => `The restart skipped a check: the next part down the line from ${t} takes a hit.` },
  "night-watch": { idea: "today-human-in-the-loop",
    say: () => "Hand the night watch to the AI agent, so the security teams can sleep.", good: () => "This round, no attack moves sideways.", bad: () => "The agent now watches the watchers: a new tight coupling, AI agent → security teams. If it is already there, the agent hits the security teams." },
  "skip-drill": { idea: "visible-upon-breakdown",
    say: () => "Skip this week's backup test, to keep up speed.", good: () => "+2 speed this round.", bad: () => "A backup that was never tested doesn't start: you lose a safety device, or the data centre takes a hit." },
  "train-on-logs": { idea: "knowledge-extractivism",
    say: () => "Retrain the model on the users' logs, to patch it fast.", good: () => "The frontier model gets a point back.", bad: () => "The users find out: the users take a hit, and 2 slow harm." },
  "agent-keys": { idea: "today-cognitive-surrender",
    say: () => "Give the agent the keys to the model weights, so it can patch them itself.", good: () => "The model weights get a point back.", bad: () => "The agent leaks the weights: the model weights take 2 hits." },
};

export const MAX_HEALTH = 4;
export const USERS_HEALTH = 6; // the users are many people: they have more points than any one part
export const maxOf = (id) => (id === "users" ? USERS_HEALTH : MAX_HEALTH);
export const ACTIONS_PER_TURN = 5;
export const REPAIR_COST = 1; // one point of health back
export const RESTART_COST = 2; // a part that is down comes back with one point
export const SLACK_COST = 2; // loosen a coupling
export const DEVICE_COST = 2; // install a safety device
export const INSPECT_COST = 1; // turn over the next token in the bag
export const MAX_SLACK = 3; // loose couplings you can keep at once
export const MAX_DEVICES = 3;
export const EVENTS_PER_ROUND = 4;
export const GROWTH_EVERY = 3; // rounds
export const CENTRAL_CUTS = 3; // under central control, this many failures travelling along a coupling are cut each round
export const CENTRAL_UNPLANNED = 2; // ...but a hit nobody planned for (a black marble) does this much damage under central control
export const IMPROVISE_CATCHES = 99; // when operators improvise, they catch every hit nobody planned for
export const IMPROVISE_COUPLED = 1; // ...but a failure travelling along a coupling does this much damage while they improvise
export const FATIGUE_RUN = 3; // approval fatigue: approve this many rounds running, and the next proposal goes through unless stopped
export const HOLDOUT_ACTIONS = 2; // holding out at a summit: the race goes on, with this many extra actions that round
export const SIDEWAYS = 1; // an attacker moves sideways this many times (one more while the security teams are down)
export const SECURITY_WEAK = 0; // at this many points or fewer (0: down), the security teams can't stop an attacker taking one more step
export const TREATY_WHITE = 2; // signing puts this many white marbles in the bag: in The Race, spending on safety adds white
export const BUILD_SUPPORT = 6; // public support lost each time the build adds to the system (from Break the data centre)
export const START_WORN = ["hyperscale-data-centre", "security-teams", "electricity-grid"]; // the system is already worn when you take it over
export const IMPROVISE_SPEED = 2; // improvising takes time: the speed it costs
export const DOWN_TO_LOSE = 4; // this many parts down at once is a system accident
export const BASE_SPEED = 6;
export const LOCKDOWN_SPEED = 1;
export const LOCKDOWN_HARM = 1; // slow harm for each locked-down alert: its users wait
export const BAG_START = { clear: 15, fault: 3 }; // white marbles and black marbles, as in The Race
export const TREATY_SPEED = 2; // a pause treaty caps the system: the speed it costs that round
export const SUPPORT_PER_HARM = 1; // public support lost for each point of slow harm (from Break the data centre)
export const SUPPORT_PER_BLAME = 8; // for each operator blamed on the front page
export const SUPPORT_PER_DOWN = 6; // and for each part seen to be down at the end of a round
export const isSummit = (round) => (round + 1) % GROWTH_EVERY === 0;

// The game arrives in stages, so a new table learns it a piece at a time. Each piece starts in the round given here
// (0 is the first round). Until then it is not in play: no move, and no effect.
export const UNLOCK = { repair: 0, slack: 1, speed: 1, lenses: 1, stance: 2, agent: 2, summit: 2, devices: 3, inspect: 3, lockdown: 4, support: 4 };
// The 7-round game brings in the build and public support earlier, so Break the data centre's piece can end it.
export const UNLOCK_SHORT = { ...UNLOCK, support: 2 };
const unlockOf = (game) => game?.unlock || UNLOCK;
export const has = (game, piece) => game.round >= (unlockOf(game)[piece] ?? 0);
// The pieces that arrive this round. Takes the game (or, for older callers, a round number in the full game).
export const newPieces = (gameOrRound) => {
  const u = typeof gameOrRound === "number" ? UNLOCK : unlockOf(gameOrRound);
  const round = typeof gameOrRound === "number" ? gameOrRound : gameOrRound.round;
  return Object.keys(u).filter((k) => u[k] === round);
};
export const demandFor = (round) => 3 + Math.floor(round / 4);
// What the system is asked for this round: the Theory lens, naming what the system is doing, asks 1 less of it.
export const askedOf = (game) => demandFor(game.round) - (game.lensUsed?.theory ? 1 : 0);

export const key = (c) => `${c.from}>${c.to}`;
// Which way a failure travels along a coupling: from `from` to `to`, unless the Institution lens has turned it around.
export const srcOf = (c) => (c.reversed ? c.to : c.from);
export const dstOf = (c) => (c.reversed ? c.from : c.to);
export const isAttack = (event) => event.trigger === "player" || event.trigger === "both";

// A small seeded random number generator (mulberry32). The state is a number kept in the game.
function rand(game) {
  let t = (game.rng = (game.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (game, list) => list[Math.floor(rand(game) * list.length)];

// The rounds: the accidents in date order, EVENTS_PER_ROUND at a time.
export function roundsOf(events, perRound = EVENTS_PER_ROUND) {
  const rounds = [];
  for (let i = 0; i < events.length; i += perRound) rounds.push(events.slice(i, i + perRound));
  return rounds;
}

// The parts an accident hits: each exposed record, or the part it belongs to, once each.
export function hitsOf(event) {
  const hits = new Set();
  for (const id of event.exposed || []) {
    const part = PART_IDS.includes(id) ? id : BELONGS_TO[id];
    if (part) hits.add(part);
  }
  return [...hits];
}

export const downParts = (game) => PART_IDS.filter((id) => game.health[id] <= 0);
export const looseCount = (game) => game.couplings.filter((c) => c.loose && !c.lensLoose).length; // slack you paid for; the Institution lens's is free
export const deviceCount = (game) => Object.values(game.devices).filter(Boolean).length;
export const operatorOf = (game) => game.lenses[game.round % game.lenses.length];
export const roundEvents = (game) => game.rounds[game.round] || [];

export const lockedCount = (game) => Object.values(game.locked || {}).filter(Boolean).length;

// Speed: what the system delivers this round. Slack, lockdowns, refusals and broken parts all slow it down.
export function speedOf(game) {
  if (!has(game, "speed")) return BASE_SPEED;
  return BASE_SPEED - (game.stance === "improvise" ? IMPROVISE_SPEED : 0) - looseCount(game) - lockedCount(game) * LOCKDOWN_SPEED - (["stopped", "open"].includes(game.proposal?.status) ? 1 : 0) - downParts(game).length - (game.treaty ? TREATY_SPEED : 0) + game.bonus;
}

// Public support for the system, from 100: it falls with the slow harm users bear and with every operator blamed in
// the news. At 0 the public has turned against the system, and the build stops.
// It counts only from the round public support comes into play.
export function supportOf(game) {
  return Math.max(0, 100 - (game.supportLost || 0));
}
export const buildOf = (game) => Math.round((100 * game.grown) / GROWTH.length);

// Fewer players means fewer lenses, so the table gets an extra action for each lens nobody holds.
export const actionsFor = (lensCount) => ACTIONS_PER_TURN + Math.max(0, 5 - lensCount);

export function newGame(events, { lenses = LENS_IDS, seed = 1, perRound = EVENTS_PER_ROUND, actions = null } = {}) {
  if (actions == null) actions = actionsFor(lenses.filter((l) => LENS_IDS.includes(l)).length);
  const game = {
    seed,
    rng: seed >>> 0,
    rounds: roundsOf(events, perRound),
    unlock: Math.ceil(events.length / perRound) <= 7 ? UNLOCK_SHORT : UNLOCK,
    actionsPerRound: actions,
    round: 0,
    phase: "plan", // "plan": decide and act; "report": what happened; "over"
    lenses: lenses.filter((l) => LENS_IDS.includes(l)),
    lensUsed: {},
    actions,
    health: Object.fromEntries(PART_IDS.map((id) => [id, START_WORN.includes(id) ? maxOf(id) - 1 : maxOf(id)])),
    couplings: COUPLINGS.map((c) => ({ ...c, loose: false })),
    devices: {},
    bag: { ...BAG_START },
    peek: null, // "clear" or "fault": the next token, when someone has looked
    grown: 0,
    stance: null, // "centralise" or "improvise", once it is in play
    supportLost: 0,
    roundStart: { harm: 0, wrong: 0 },
    lockdown: false, // true if any alert is locked down this round
    locked: {}, // the alerts locked down this round, by event id
    bonus: 0,
    proposal: null,
    blame: {},
    harm: 0,
    treaty: false,
    vote: null, // at a summit: null, or "signed" / "failed"
    stats: { unexpected: 0, caught: 0, absorbed: 0, cascades: 0, cut: 0, devicesFailed: 0, approved: 0, wentWrong: 0, stopped: 0, attacksGuessed: 0, attacks: 0 },
    history: [],
    report: null,
    over: null, // null, "won" or "lost"
    reason: "",
  };
  game.proposal = has(game, "agent") ? proposalFor(game) : null;
  return game;
}

const clone = (g) => ({ ...g, health: { ...g.health }, couplings: g.couplings.map((c) => ({ ...c })), devices: { ...g.devices }, bag: { ...g.bag }, lensUsed: { ...g.lensUsed }, blame: { ...g.blame }, stats: { ...g.stats }, proposal: g.proposal && { ...g.proposal } });
const canAct = (g) => !g.over && g.phase === "plan";

// Draw the next token from the bag: the one someone looked at, if anyone did.
function draw(g) {
  if (g.peek) { const t = g.peek; g.peek = null; return t; }
  const total = g.bag.clear + g.bag.fault;
  if (total <= 0) return "clear";
  return rand(g) * total < g.bag.fault ? "fault" : "clear";
}
function lookAhead(g) {
  if (!g.peek) g.peek = draw(g);
  return g.peek;
}

// The automated system's proposal for the round, picked from what is going on.
function proposalFor(g) {
  const hurt = PART_IDS.filter((id) => id !== "users" && g.health[id] < maxOf(id)).sort((a, b) => g.health[a] - g.health[b]);
  const options = ["night-watch", "skip-drill", "train-on-logs", "agent-keys"];
  if (hurt.length) options.push("auto-restart", "auto-restart");
  const kind = pick(g, options);
  const target = kind === "auto-restart" ? hurt[0] : kind === "train-on-logs" ? "frontier-model" : kind === "agent-keys" ? "model-weights" : null;
  return { kind, target, status: "open", checked: false, outcome: null };
}

function heal(g, id, n = 1) {
  g.health[id] = g.health[id] <= 0 ? 1 : Math.min(maxOf(id), g.health[id] + n);
}

// ── The players' moves (plan phase) ──

export function setStance(game, stance) {
  if (!canAct(game) || !has(game, "stance") || !["centralise", "improvise"].includes(stance)) return game;
  return { ...game, stance };
}

export function setLockdown(game, on) {
  if (!canAct(game) || !has(game, "lockdown")) return game;
  return { ...game, locked: Object.fromEntries(roundEvents(game).map((e) => [e.id, !!on])), lockdown: !!on };
}

// Lock down one alert: treat it as sabotage. An attacker there can't move sideways. Each costs speed, and its users
// wait (from Break the data centre: from inside, sabotage looks like any other fault).
export function lockAlert(game, eventId, on) {
  if (!canAct(game) || !has(game, "lockdown") || !roundEvents(game).some((e) => e.id === eventId)) return game;
  const locked = { ...game.locked, [eventId]: !!on };
  return { ...game, locked, lockdown: Object.values(locked).some(Boolean) };
}

export function repair(game, id, { lens = null } = {}) {
  if (!canAct(game) || !PART_IDS.includes(id)) return game;
  const down = game.health[id] <= 0;
  if (game.health[id] >= maxOf(id)) return game;
  const cost = down ? RESTART_COST : REPAIR_COST;
  if (game.actions < cost) return game;
  const g = clone(game); heal(g, id); g.actions -= cost; return g;
}

// Loosen a tight coupling (2 actions), or tighten a loose one again (free).
export function toggleSlack(game, k) {
  if (!canAct(game) || !has(game, "slack")) return game;
  const c = game.couplings.find((x) => key(x) === k);
  if (!c) return game;
  const g = clone(game);
  const gc = g.couplings.find((x) => key(x) === k);
  if (c.loose) { gc.loose = false; gc.lensLoose = false; return g; }
  if (looseCount(game) >= MAX_SLACK) return game;
  if (game.actions < SLACK_COST) return game;
  g.actions -= SLACK_COST;
  gc.loose = true;
  gc.reversed = false;
  return g;
}

// A safety device absorbs the first hit on its part each round. But it is a new part too: installing one puts a
// fault in the bag, and when a fault lands on a device, the device fails and its part takes the hit.
export function installDevice(game, id) {
  if (!canAct(game) || !has(game, "devices") || !PART_IDS.includes(id) || game.devices[id] || deviceCount(game) >= MAX_DEVICES || game.actions < DEVICE_COST) return game;
  const g = clone(game);
  g.devices[id] = true;
  g.actions -= DEVICE_COST;
  g.bag.fault += 1;
  if (g.peek) g.peek = null; // the bag has changed: whatever was seen is mixed back in
  return g;
}

// Turn over the next token in the bag. A fault is found and fixed (taken out of the bag); a clear token stays on top,
// known. With the Method lens it is free once a round.
export function inspect(game, { lens = null } = {}) {
  // The Method lens looks in the bag from round 2, when the lenses arrive; paying to inspect comes later.
  if (!canAct(game) || (lens !== "method" && !has(game, "inspect"))) return game;
  if (lens === "method") { if (!has(game, "lenses") || !game.lenses.includes("method") || game.lensUsed.method) return game; }
  else if (game.actions < INSPECT_COST) return game;
  const g = clone(game);
  if (lens === "method") g.lensUsed.method = true; else g.actions -= INSPECT_COST;
  const t = lookAhead(g);
  // A black marble is a fault found and fixed, but the bag never holds fewer black marbles than it started with:
  // some faults are built in.
  if (t === "fault" && g.bag.fault > BAG_START.fault) { g.peek = null; g.bag.fault -= 1; g.lastInspect = "fault"; }
  else if (t === "fault") g.lastInspect = "built-in";
  else g.lastInspect = "clear";
  return g;
}

// The lenses' free moves. Materiality takes a physical part (`part`); Institution takes a tight coupling (`coupling`,
// its key). Method's is `inspect(game, { lens: "method" })`.
export function useLens(game, lens, { part = null, coupling = null } = {}) {
  if (!canAct(game) || !has(game, "lenses") || !game.lenses.includes(lens) || game.lensUsed[lens]) return game;
  // Materiality, with Mattern's deep time: the new is laid over older layers. This round, the older layer under one
  // physical part takes the first hit on it, and, being old, adds nothing to the bag.
  if (lens === "materiality") {
    if (!PARTS.find((p) => p.id === part)?.physical) return game;
    const g = clone(game); g.lensUsed.materiality = true; g.oldLayer = part; g.oldLayerUsed = false; return g;
  }
  // Institution, with Easterling's disposition: what an arrangement does, whatever it is said to be for. Loosen one
  // tight coupling for this round, free: no actions, no speed, and it doesn't count toward the slack you can keep.
  if (lens === "institution") {
    const c = game.couplings.find((x) => key(x) === coupling);
    if (!c || c.loose) return game;
    const g = clone(game); g.lensUsed.institution = true;
    g.couplings = g.couplings.map((x) => (key(x) === coupling ? { ...x, loose: true, lensLoose: true } : x));
    return g;
  }
  if (lens === "representation") { const g = clone(game); g.lensUsed.representation = true; g.bonus += 1; return g; }
  if (lens === "theory") { const g = clone(game); g.lensUsed.theory = true; return g; }
  return game;
}

// The human in the loop. Check costs an action and shows the next token in the bag, which is the one an approval
// will draw. Approve applies the proposal, and if the token is a fault, its risk as well, and the blame lands on the
// operator. Stop costs 1 speed this round.
// If the next marble is already known (someone inspected the bag), checking costs nothing.
export function checkProposal(game) {
  const known = !!game.peek;
  if (!canAct(game) || game.proposal?.status !== "open" || game.proposal.checked || (!known && game.actions < INSPECT_COST)) return game;
  const g = clone(game);
  if (!known) g.actions -= INSPECT_COST;
  g.proposal.seen = lookAhead(g);
  g.proposal.checked = true;
  return g;
}

export function decideProposal(game, approve) {
  if (!canAct(game) || game.proposal?.status !== "open") return game;
  const g = clone(game);
  const p = g.proposal;
  // Stopping a proposal you checked and saw was black: the agent never drew it, so the marble goes back in the bag.
  if (!approve) { p.status = "stopped"; g.stats.stopped += 1; if (p.checked && g.peek === "fault") { g.peek = null; p.returned = true; } return g; }
  p.status = "approved";
  g.stats.approved += 1;
  const token = draw(g);
  p.outcome = token;
  // The benefit.
  if (p.kind === "auto-restart" && p.target) heal(g, p.target);
  if (p.kind === "night-watch") p.shield = true;
  if (p.kind === "skip-drill") g.bonus += 2;
  if (p.kind === "train-on-logs") heal(g, "frontier-model");
  if (p.kind === "agent-keys") heal(g, "model-weights");
  if (token !== "fault") return g;
  // The risk.
  g.stats.wentWrong += 1;
  const op = operatorOf(g);
  g.blame[op] = (g.blame[op] || 0) + 1;
  const lines = [];
  if (p.kind === "auto-restart" && p.target) {
    const out = g.couplings.find((c) => srcOf(c) === p.target && !c.loose) || g.couplings.find((c) => srcOf(c) === p.target);
    if (out) hit(g, dstOf(out), 1, lines, { via: p.target, unexpected: true });
  }
  if (p.kind === "night-watch") {
    const exists = g.couplings.find((c) => c.from === "an-ai-agent" && c.to === "security-teams");
    if (exists) hit(g, "security-teams", 1, lines, { via: "an-ai-agent", unexpected: true });
    else { const grow = GROWTH.find((c) => c.from === "an-ai-agent" && c.to === "security-teams"); g.couplings.push({ ...grow, loose: false }); g.bag.fault += 1; lines.push({ grew: grow }); }
  }
  if (p.kind === "skip-drill") {
    const dev = Object.keys(g.devices).find((id) => g.devices[id]);
    if (dev) { g.devices[dev] = false; g.stats.devicesFailed += 1; lines.push({ id: dev, deviceLost: true }); }
    else hit(g, "hyperscale-data-centre", 1, lines, {});
  }
  if (p.kind === "train-on-logs") { hit(g, "users", 1, lines, {}); g.harm += 2; }
  if (p.kind === "agent-keys") hit(g, "model-weights", 2, lines, { via: "an-ai-agent", unexpected: true });
  p.lines = lines;
  return g;
}

// One hit on a part, with whatever cascades from it. `queue` handling is shared with the accidents.
// A failure travels: a part knocked down passes a hit along every tight coupling out of it, and a part knocked to its
// last point passes one along a tight coupling. Central control cuts the first few each round; while the operators
// improvise, a failure that travels hits harder. A hit nobody planned for hits harder under central control.
function hit(g, id, damage, lines, { via = null, unexpected = false, cascade = false, sideways = false } = {}) {
  const queue = [{ id, damage, via, unexpected, cascade, sideways }];
  while (queue.length) {
    const h = queue.shift();
    if (g.health[h.id] <= 0) continue; // already down
    if (h.cascade && g.stance === "centralise" && (g.cutUsed || 0) < CENTRAL_CUTS) { g.cutUsed = (g.cutUsed || 0) + 1; g.stats.cut += 1; lines.push({ id: h.id, via: h.via, cut: true }); continue; }
    if (g.oldLayer === h.id && !g.oldLayerUsed) {
      g.oldLayerUsed = true;
      lines.push({ id: h.id, via: h.via, unexpected: h.unexpected, cascade: h.cascade, sideways: h.sideways, oldLayer: true });
      continue;
    }
    if (g.devices[h.id] && !(g.absorbedThisRound || {})[h.id]) {
      g.absorbedThisRound = { ...(g.absorbedThisRound || {}), [h.id]: true };
      lines.push({ id: h.id, via: h.via, unexpected: h.unexpected, cascade: h.cascade, sideways: h.sideways, device: true });
      continue;
    }
    let d = h.damage;
    if (h.cascade && g.stance === "improvise") d = Math.max(d, IMPROVISE_COUPLED);
    if (h.unexpected && g.stance === "centralise") d = Math.max(d, CENTRAL_UNPLANNED);
    const before = g.health[h.id];
    g.health[h.id] = Math.max(0, before - d);
    if (h.id === "users") g.harm += d;
    const down = g.health[h.id] <= 0;
    lines.push({ id: h.id, via: h.via, unexpected: h.unexpected, cascade: h.cascade, sideways: h.sideways, down, damage: d });
    if (h.cascade) g.stats.cascades += 1;
    const out = g.couplings.filter((c) => srcOf(c) === h.id && !c.loose);
    if (down) for (const c of out) queue.push({ id: dstOf(c), damage: 1, via: h.id, cascade: true });
    else if (g.health[h.id] === 1 && before > 1 && out.length) { const c = pick(g, out); queue.push({ id: dstOf(c), damage: 1, via: h.id, cascade: true }); }
  }
}

function grow(g, lines, why) {
  if (g.grown < GROWTH.length) {
    const next = GROWTH[g.grown];
    g.grown += 1;
    if (!g.couplings.some((c) => key(c) === key(next))) { g.couplings.push({ ...next, loose: false }); g.bag.fault += 1; }
    if (has(g, "support")) g.supportLost += BUILD_SUPPORT;
    lines.push({ grew: next, why });
  } else {
    g.bag.fault += 2;
    lines.push({ grewBag: 2, why });
  }
  g.peek = null;
}

// The round happens: the accidents hit, then the parts you couldn't see, then the system grows.
export function endRound(game) {
  if (!canAct(game)) return game;
  // Approval fatigue: after FATIGUE_RUN approvals in a row, a proposal nobody decides on goes through.
  if (game.proposal?.status === "open" && game.proposal.fatigue) game = decideProposal(game, true);
  const g = clone(game);
  if (g.proposal?.status === "open") { g.proposal.status = "stopped"; g.stats.stopped += 1; } // no decision is a stop
  g.cutUsed = 0;
  g.absorbedThisRound = {};
  const speed = speedOf(g);
  const demand = askedOf(g);
  const securityDown = g.health["security-teams"] <= SECURITY_WEAK; // the security teams are stretched
  const shield = g.proposal?.status === "approved" && g.proposal.kind === "night-watch";
  const cards = [];
  const hitThisRound = new Set();

  for (const event of roundEvents(g)) {
    const attack = isAttack(event);
    const lines = [];
    const parts = hitsOf(event);
    // Users are not broken by an accident: they wait, and the waiting is slow harm.
    for (const id of parts) {
      if (id === "users") { g.harm += 1; lines.push({ id, waited: true }); continue; }
      hitThisRound.add(id);
      hit(g, id, 1, lines, {});
    }
    // An attack doesn't stop where it lands: unless the system is locked down, the attacker moves sideways along a
    // coupling (twice while the security teams are down; not at all if the agent has the night watch).
    let spread = 0;
    if (attack) {
      if (has(g, "lockdown")) g.stats.attacks += 1; // counted once lockdown is in play
      if (g.locked?.[event.id]) g.stats.attacksGuessed += 1;
      spread = !has(g, "lockdown") || g.locked?.[event.id] || shield ? 0 : SIDEWAYS + (securityDown ? 1 : 0); // attackers move sideways once lockdown is in play
      for (let i = 0; i < spread; i += 1) {
        const out = g.couplings.filter((c) => parts.includes(srcOf(c)) && !c.loose);
        if (!out.length) break;
        const c = pick(g, out);
        hit(g, dstOf(c), 1, lines, { via: srcOf(c), sideways: true });
      }
    }
    cards.push({ event, attack, spread, parts, lines });
  }

  // The parts you couldn't see: one token from the bag for each accident that touched the system. A fault travels
  // along a coupling out of a part the accidents touched, or lands on a safety device.
  const unexpected = [];
  let caught = 0;
  const draws = cards.filter((c) => c.parts.length).length;
  for (let i = 0; i < draws; i += 1) {
    const token = draw(g);
    if (token !== "fault") { unexpected.push({ token }); continue; }
    g.stats.unexpected += 1;
    const touched = [...hitThisRound];
    const targets = [
      ...g.couplings.filter((c) => touched.includes(srcOf(c))).map((c) => ({ coupling: c })),
      ...touched.filter((id) => g.devices[id]).map((id) => ({ device: id })),
    ];
    if (!targets.length) { unexpected.push({ token, nothing: true }); continue; }
    const t = pick(g, targets);
    if (g.stance === "improvise" && caught < IMPROVISE_CATCHES) { caught += 1; g.stats.caught += 1; unexpected.push({ token, ...t, caught: true }); continue; }
    const lines = [];
    if (t.device) {
      g.devices[t.device] = false;
      g.stats.devicesFailed += 1;
      g.health[t.device] = Math.max(0, g.health[t.device] - 1);
      if (t.device === "users") g.harm += 1;
      lines.push({ id: t.device, deviceFailed: true, down: g.health[t.device] <= 0 });
      if (g.health[t.device] <= 0) for (const c of g.couplings) if (srcOf(c) === t.device && !c.loose) hit(g, dstOf(c), 1, lines, { via: t.device, cascade: true });
    } else if (t.coupling.loose) {
      g.stats.absorbed += 1;
      unexpected.push({ token, ...t, absorbed: true });
      continue;
    } else hit(g, dstOf(t.coupling), 1, lines, { via: srcOf(t.coupling), unexpected: true });
    unexpected.push({ token, ...t, lines });
  }

  // Lockdowns keep users waiting: slow harm.
  g.harm += lockedCount(g) * LOCKDOWN_HARM; // every locked-down alert keeps its users waiting

  // The system grows on its own schedule, and faster when it falls short.
  const growth = [];
  const short = has(g, "speed") && speed < demand;
  if (isSummit(g.round)) {
    if (g.treaty) growth.push({ paused: true });
    else grow(g, growth, "schedule");
  }
  if (short) grow(g, growth, "short");

  const down = downParts(g);
  g.seenDown = (g.seenDown || 0) + down.length;
  if (has(g, "support")) g.supportLost += (g.harm - g.roundStart.harm) * SUPPORT_PER_HARM + (g.stats.wentWrong - g.roundStart.wrong) * SUPPORT_PER_BLAME + down.length * SUPPORT_PER_DOWN;
  const report = {
    round: g.round, operator: operatorOf(g), stance: g.stance, lockdown: g.lockdown, locked: { ...g.locked }, treaty: g.treaty, vote: g.vote, speed, demand, short, named: !!g.lensUsed.theory,
    proposal: g.proposal, cards, unexpected, growth, down, harm: g.harm,
    support: has(g, "support") ? supportOf(g) : null, // public support at the end of the round, once it counts
  };
  report.front = frontPage(g, report);
  g.history = [...g.history, report];
  g.report = report;
  g.phase = "report";
  if (g.round === 0) { if (g.round + 1 >= g.rounds.length) g.phase = "final"; } // the first round can't end the game
  else if (g.health.users <= 0) Object.assign(g, { over: "lost", phase: "over", reason: "The users are down: the system everyone depends on has stopped." });
  else if (down.length >= DOWN_TO_LOSE) Object.assign(g, { over: "lost", phase: "over", reason: `${down.length} parts are down at once: a system accident.` });
  else if (supportOf(g) <= 0) Object.assign(g, { over: "lost", phase: "over", reason: "Public support has run out: the people who waited have turned against the system, and the build stops." });
  else if (g.round + 1 >= g.rounds.length) g.phase = "final";
  delete g.cutUsed;
  delete g.absorbedThisRound;
  return g;
}

// The next round: actions back, lenses back, a new proposal; the operator's seat moves on.
export function nextRound(game) {
  if (game.over || game.phase !== "report") return game;
  const g = clone(game);
  g.round += 1;
  g.phase = "plan";
  g.actions = g.actionsPerRound || ACTIONS_PER_TURN;
  g.lensUsed = {};
  g.oldLayer = null;
  g.oldLayerUsed = false;
  g.couplings = g.couplings.map((c) => (c.lensLoose ? { ...c, loose: false, lensLoose: false } : c.reversed ? { ...c, reversed: false } : c));
  g.bonus = 0;
  g.lockdown = false;
  g.locked = {};
  g.treaty = false;
  g.vote = null;
  g.lastInspect = null;
  g.report = null;
  g.roundStart = { harm: g.harm, wrong: g.stats.wentWrong };
  if (has(g, "stance") && !g.stance) g.stance = "centralise";
  g.proposal = has(g, "agent") ? proposalFor(g) : null;
  if (g.proposal && approvedRun(g) >= FATIGUE_RUN) g.proposal.fatigue = true;
  return g;
}

// How many rounds running the table has approved the agent's proposal.
export function approvedRun(game) {
  let n = 0;
  for (const r of [...game.history].reverse()) { if (r.proposal?.status === "approved") n += 1; else break; }
  return n;
}

// The front page for the round: the worst of the round's accidents as the headline, then who was blamed, then who
// waited.
export function frontPage(g, r) {
  const worst = [...r.cards].sort((a, b) => b.lines.filter((l) => l.down).length - a.lines.filter((l) => l.down).length || b.parts.length - a.parts.length || Number(b.attack) - Number(a.attack))[0];
  const downNow = r.down.length;
  const went = r.proposal?.status === "approved" && r.proposal.outcome === "fault";
  return {
    headline: worst ? worst.event.title : "A quiet week",
    where: worst?.event.where || "",
    blamed: went ? r.operator : null,
    down: downNow,
    unexpected: r.unexpected.filter((u) => u.token === "fault" && !u.caught && !u.absorbed && !u.nothing).length,
    grew: r.growth.filter((l) => l.grew || l.grewBag).length, // a held treaty is in `growth` too, but nothing was built
  };
}

// The summit, every GROWTH_EVERY rounds (from The Race): everyone votes on a pause treaty. If everyone signs, the
// system does not grow this round, and the treaty caps its speed.
export function vote(game, signed) {
  if (!canAct(game) || !has(game, "summit") || !isSummit(game.round) || game.vote) return game;
  const bag = signed ? { ...game.bag, clear: game.bag.clear + TREATY_WHITE } : game.bag;
  return { ...game, bag, peek: signed ? null : game.peek, vote: signed ? "signed" : "failed", treaty: !!signed, actions: game.actions + (signed ? 0 : HOLDOUT_ACTIONS) };
}

// Calling time: the round in play becomes the last one. The table plays it out, then draws the last marble, so every
// table reaches an ending however long the class has. Between rounds, the round just played is the last.
export function callTime(game) {
  if (game.over || game.called || !["plan", "report"].includes(game.phase)) return game;
  const g = clone(game);
  g.called = { round: g.round, of: g.rounds.length };
  g.rounds = g.rounds.slice(0, g.round + 1);
  if (g.phase === "report") g.phase = "final";
  return g;
}

// Today: the last draw from the bag (from The Race, where the bag is drawn at superintelligence). White, the system is
// still running. Black, the normal accident you built.
export function finalDraw(game) {
  if (game.over || game.phase !== "final") return game;
  const g = clone(game);
  const token = draw(g);
  g.finalToken = token;
  if (token === "fault") Object.assign(g, { over: "lost", phase: "over", reason: "The last marble was black. Nobody made one mistake: the accident was in the system you built, as Perrow said it would be." });
  else Object.assign(g, { over: "won", phase: "over", reason: g.called ? `The last marble was white. You kept the system running until time was called, in round ${g.called.round + 1} of ${g.called.of}.` : "The last marble was white. You kept the system running to today." });
  return g;
}

export function score(game) {
  return { harm: game.harm, blame: game.blame, down: downParts(game).length, couplings: game.couplings.length, ...game.stats };
}

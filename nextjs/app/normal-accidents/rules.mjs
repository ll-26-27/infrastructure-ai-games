// The rules of Normal Accidents. Everything here is plain data and plain functions, so the rules can be read on their
// own, without the board.

// The parts of the system the player keeps running. Each is a record in world.json; `x` and `y` place it on the board.
export const PARTS = [
  { id: "gas-power", x: 90, y: 70 },
  { id: "electricity-grid", x: 90, y: 210 },
  { id: "undersea-cables", x: 90, y: 350 },
  { id: "security-teams", x: 330, y: 70 },
  { id: "hyperscale-data-centre", x: 330, y: 280 },
  { id: "model-weights", x: 560, y: 70 },
  { id: "frontier-model", x: 560, y: 210 },
  { id: "serving-a-model", x: 560, y: 350 },
  { id: "an-ai-agent", x: 790, y: 140 },
  { id: "users", x: 790, y: 320 },
];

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

// As the system grows, it gets more tightly coupled. One of these appears every GROWTH_EVERY turns. They are the
// game's own, guesses at where AI is being wired in next.
export const GROWTH = [
  { from: "an-ai-agent", to: "security-teams", rel: "security teams hand their watch to AI agents (the game's own link)" },
  { from: "hyperscale-data-centre", to: "electricity-grid", rel: "data centres draw so much power they strain the grid (the game's own link)" },
  { from: "an-ai-agent", to: "hyperscale-data-centre", rel: "AI agents run the data centre's operations (the game's own link)" },
  { from: "users", to: "an-ai-agent", rel: "users hand their work over to AI agents (the game's own link)" },
  { from: "undersea-cables", to: "users", rel: "users everywhere reach the model across the cables (the game's own link)" },
  { from: "an-ai-agent", to: "model-weights", rel: "AI agents are given the keys to the weights (the game's own link)" },
];

export const MAX_HEALTH = 3;
export const ACTIONS_PER_TURN = 4;
export const REPAIR_COST = 1; // one point of health back
export const RESTART_COST = 2; // a part that is down comes back with one point
export const SLACK_COST = 2; // loosen a coupling
export const MAX_SLACK = 3; // loose couplings you can keep at once
export const GROWTH_EVERY = 6;
export const DOWN_TO_LOSE = 4; // this many parts down at once is a system accident

export const key = (c) => `${c.from}>${c.to}`;

export function newGame(events) {
  const health = Object.fromEntries(PARTS.map((p) => [p.id, MAX_HEALTH]));
  return {
    events,
    turn: 0, // index of the next accident
    actions: ACTIONS_PER_TURN,
    health,
    couplings: COUPLINGS.map((c) => ({ ...c, loose: false })),
    grown: 0,
    log: [],
    over: null, // null, "won" or "lost"
    reason: "",
  };
}

// The parts an accident hits: each exposed record, or the part it belongs to, once each.
export function hitsOf(event) {
  const parts = new Set(PARTS.map((p) => p.id));
  const hits = new Set();
  for (const id of event.exposed || []) {
    const part = parts.has(id) ? id : BELONGS_TO[id];
    if (part) hits.add(part);
  }
  return [...hits];
}

export const isHack = (event) => event.trigger === "player" || event.trigger === "both";
export const downParts = (game) => PARTS.map((p) => p.id).filter((id) => game.health[id] <= 0);

export function repair(game, id) {
  if (game.over) return game;
  const down = game.health[id] <= 0;
  const cost = down ? RESTART_COST : REPAIR_COST;
  if (game.actions < cost || game.health[id] >= MAX_HEALTH) return game;
  return { ...game, actions: game.actions - cost, health: { ...game.health, [id]: down ? 1 : game.health[id] + 1 } };
}

// Loosen a tight coupling (costs actions, up to MAX_SLACK at once), or tighten a loose one again (free).
export function toggleSlack(game, k) {
  if (game.over) return game;
  const c = game.couplings.find((x) => key(x) === k);
  if (!c) return game;
  if (c.loose) return { ...game, couplings: game.couplings.map((x) => (key(x) === k ? { ...x, loose: false } : x)) };
  const loose = game.couplings.filter((x) => x.loose).length;
  if (loose >= MAX_SLACK || game.actions < SLACK_COST) return game;
  return { ...game, actions: game.actions - SLACK_COST, couplings: game.couplings.map((x) => (key(x) === k ? { ...x, loose: true } : x)) };
}

// A number from an accident's id, so the same accident always does the same unexpected thing.
function hash(text) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

// The interactions nobody saw coming: for each part the accident hits, one coupling out of it, picked by the accident
// itself. They are hidden until the accident happens. A tight coupling passes a hit on; a loose one absorbs it.
export function ripplesOf(event, couplings) {
  return hitsOf(event)
    .map((part) => {
      const out = couplings.filter((c) => c.from === part);
      return out.length ? out[hash(event.id + part) % out.length] : null;
    })
    .filter(Boolean);
}

// The accident happens: every part it hits loses a point (two if it is a hack and the security teams are down), and
// its unexpected interactions pass hits along couplings. A part that goes down passes a hit along each of its
// tight couplings, and so on down the line.
export function endTurn(game) {
  if (game.over) return game;
  const event = game.events[game.turn];
  const health = { ...game.health };
  const lines = [];
  const securityDown = health["security-teams"] <= 0;
  const damage = isHack(event) && securityDown ? 2 : 1;
  const queue = hitsOf(event).map((id) => ({ id, damage, via: null }));
  const ripples = ripplesOf(event, game.couplings);
  for (const r of ripples) if (!r.loose) queue.push({ id: r.to, damage: 1, via: r.from, unexpected: true });
  while (queue.length) {
    const { id, damage: d, via, unexpected } = queue.shift();
    if (health[id] <= 0) continue; // already down
    health[id] = Math.max(0, health[id] - d);
    lines.push({ id, via, unexpected: !!unexpected, down: health[id] <= 0 });
    if (health[id] <= 0) for (const c of game.couplings) if (c.from === id && !c.loose) queue.push({ id: c.to, damage: 1, via: id });
  }

  const turn = game.turn + 1;
  let couplings = game.couplings;
  let grown = game.grown;
  let growth = null;
  if (turn % GROWTH_EVERY === 0 && grown < GROWTH.length) {
    growth = GROWTH[grown];
    couplings = [...couplings, { ...growth, loose: false }];
    grown += 1;
  }

  const next = { ...game, turn, health, couplings, grown, actions: ACTIONS_PER_TURN };
  next.log = [{ event, lines, doubled: damage === 2, growth, absorbed: ripples.filter((r) => r.loose) }, ...game.log];
  const down = downParts(next);
  if (health.users <= 0) Object.assign(next, { over: "lost", reason: "Users are down: the system everyone depends on has stopped." });
  else if (down.length >= DOWN_TO_LOSE) Object.assign(next, { over: "lost", reason: `${down.length} parts are down at once: a system accident.` });
  else if (turn >= game.events.length) Object.assign(next, { over: "won", reason: "You kept the system running to today." });
  return next;
}

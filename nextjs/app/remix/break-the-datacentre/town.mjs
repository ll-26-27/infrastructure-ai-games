// Part one, "Stop the build": the rules. Every action and event is a record in the database (world.json).
// rec is [category, id, title], so the page can link to /database/world/<category>#<id>.

export const TURNS = 8;
export const AP_PER_TURN = 3;
export const BASE_ADVANCE = 19;

export const STAGES = [
  [20, "Land bought"],
  [40, "Permits granted"],
  [60, "Power connected"],
  [80, "Water secured"],
  [100, "Built"],
];

export const START = { turn: 1, ap: AP_PER_TURN, build: 15, support: 15, funds: 4, slow: 0, freeze: false, penalty: 0, penaltyTurns: 0 };

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// The chance an action works: a base, plus what public support adds, minus what the federal order takes away.
export function chance(action, s) {
  if (!action.base) return 100;
  const local = action.local ? s.penalty : 0;
  return clamp(Math.round(action.base + s.support * action.k - local), 5, 85);
}

export const ACTIONS = [
  {
    id: "organize", name: "Organize the neighbours", ap: 1, cost: 0,
    does: "Support +8.",
    rec: ["people", "local-communities", "Communities near data centres"],
    run: () => ({ support: 8, msg: "You knock on doors. The neighbours start talking about the noise, the water and the power lines." }),
  },
  {
    id: "water", name: "Publish the water numbers", ap: 1, cost: 1,
    does: "Support +12. Costs $1.",
    rec: ["datacentres", "data-centre-water-use", "Data centre water use"],
    run: () => ({ support: 12, msg: "You print how much water the site will draw for cooling. The local paper picks it up." }),
  },
  {
    id: "watch", name: "Join the count of blocked projects", ap: 1, cost: 0,
    does: "Support +5, funds +$2.",
    rec: ["people", "data-center-watch", "Data Center Watch"],
    run: () => ({ support: 5, funds: 2, msg: "Your fight goes on the list of projects blocked or delayed by local opposition. Donations come in." }),
  },
  {
    id: "council", name: "Pack the council meeting", ap: 2, cost: 0, base: 25, k: 0.6, local: true,
    does: "If it works: build −20.",
    rec: ["people", "tucson-project-blue", "Tucson rejects Project Blue"],
    run: (ok) => ok
      ? { build: -20, msg: "The council votes no, unanimously. The project has to find another way in." }
      : { support: 3, msg: "The council tables the vote. You made noise, but the project goes on." },
  },
  {
    id: "permits", name: "Challenge the turbine permits", ap: 1, cost: 2, base: 30, k: 0.5, local: true,
    does: "If it works: build −12. Costs $2.",
    rec: ["people", "xai-memphis-turbines", "xAI's gas turbines in Memphis"],
    run: (ok) => ok
      ? { build: -12, msg: "Regulators find the on-site turbines were running without air permits. Power work stops." }
      : { msg: "The permit board sides with the builder. Your $2 is spent." },
  },
  {
    id: "lawsuit", name: "Take it to court", ap: 2, cost: 3, base: 20, k: 0.5,
    does: "If it works: build −25 and no building next turn. Costs $3.",
    rec: ["people", "prince-william-digital-gateway", "Prince William Digital Gateway"],
    run: (ok) => ok
      ? { build: -25, freeze: true, msg: "A judge voids the rezoning. Construction stops while the builder appeals." }
      : { msg: "The judge dismisses the case. Your lawyers' fees are gone." },
  },
  {
    id: "tax", name: "Fight the tax break", ap: 2, cost: 0, base: 15, k: 0.5,
    does: "If it works: the build slows by 3 every turn.",
    rec: ["governments", "georgia-data-centre-tax-break-veto", "Georgia's data-centre tax break veto"],
    run: (ok) => ok
      ? { slow: 3, msg: "The legislature pauses the sales-tax break. Building here costs more, and it slows." }
      : { msg: "The bill passes, then the governor vetoes it, as Georgia's did in 2024. The tax break stays." },
  },
  {
    id: "grid", name: "Lobby for bring-your-own-power rules", ap: 3, cost: 0, base: 10, k: 0.8, needs: 40,
    does: "Needs support 40. If it works: the build slows by 6 every turn.",
    rec: ["governments", "ireland-data-centre-grid-rules", "Ireland's data-centre grid connection rules"],
    run: (ok) => ok
      ? { slow: 6, msg: "The regulator rules that new data centres must bring their own power. The grid connection stalls." }
      : { msg: "The regulator opens a consultation. It will take years." },
  },
];

// The builders' side: one event card is drawn at the end of every turn.
export const EVENTS = [
  { name: "Federal fast-track", rec: ["governments", "us-ai-action-plan", "America's AI Action Plan"], d: { build: 10 }, msg: "A federal order speeds permits for big data centres. Build +10." },
  { name: "Order against state AI laws", rec: ["governments", "state-ai-law-order", "Executive order against state AI laws"], d: { penalty: 15, penaltyTurns: 2 }, msg: "A federal task force challenges state and local rules. Local actions are 15 points less likely to work for two turns." },
  { name: "The grid queue moves", rec: ["energy", "ercot-large-load-queue", "ERCOT large-load queue"], d: { build: 8 }, msg: "The site jumps ahead in the queue to connect to the grid. Build +8." },
  { name: "The tax break holds", rec: ["governments", "georgia-data-centre-tax-break-veto", "Georgia's data-centre tax break veto"], d: { build: 6 }, msg: "The sales-tax break survives another year. Build +6." },
  { name: "A drought", rec: ["risks", "a-drought", "A drought or heatwave"], d: { support: 10 }, msg: "A dry summer. Everyone asks where the cooling water will come from. Support +10." },
  { name: "An outage", rec: ["risks", "an-outage", "An outage"], d: { support: 6 }, msg: "A cloud outage takes half the internet down. People wonder what all these buildings are for. Support +6." },
  { name: "A strike", rec: ["people", "a-strike", "A strike"], d: { build: -6 }, msg: "The construction crews walk out over pay. Build −6." },
  { name: "A quiet week", rec: null, d: {}, msg: "Nothing much happens. The cranes keep working." },
];

export function apply(s, d) {
  const n = { ...s };
  if (d.build) n.build = clamp(n.build + d.build, 0, 100);
  if (d.support) n.support = clamp(n.support + d.support, 0, 100);
  if (d.funds) n.funds = n.funds + d.funds;
  if (d.slow) n.slow = n.slow + d.slow;
  if (d.freeze) n.freeze = true;
  if (d.penalty) { n.penalty = d.penalty; n.penaltyTurns = d.penaltyTurns; }
  return n;
}

export function canDo(a, s) {
  return s.ap >= a.ap && s.funds >= a.cost && (!a.needs || s.support >= a.needs);
}

// Take one action. Returns the new state and a line for the log.
export function act(s, a, rand = Math.random) {
  const p = chance(a, s);
  const ok = rand() * 100 < p;
  const r = a.run(ok);
  let n = apply({ ...s, ap: s.ap - a.ap, funds: s.funds - a.cost }, r);
  return { s: n, line: { text: r.msg, ok: a.base ? ok : null, name: a.name } };
}

// End the turn: draw an event, then the build advances. Returns the new state, the event, and how far it advanced.
export function endTurn(s, rand = Math.random) {
  const ev = EVENTS[Math.floor(rand() * EVENTS.length)];
  let n = apply(s, ev.d);
  if (!ev.d.penalty && n.penaltyTurns > 0) { n.penaltyTurns -= 1; if (n.penaltyTurns === 0) n.penalty = 0; }
  const advance = n.freeze ? 0 : Math.max(2, BASE_ADVANCE - n.slow);
  n.build = clamp(n.build + advance, 0, 100);
  n.freeze = false;
  n.funds += 1;
  n.turn += 1;
  n.ap = AP_PER_TURN;
  const outcome = n.build >= 100 ? "built" : n.turn > TURNS ? "stopped" : null;
  return { s: n, ev, advance, outcome };
}

// Flyers lie around the town: walking over one adds 1 support. New ones are put out every turn.
export const FLYERS_PER_TURN = 3;
export const pickFlyer = (s) => ({ ...s, support: Math.min(100, s.support + 1) });

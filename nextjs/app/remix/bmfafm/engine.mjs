// The Race on the world stage: the rules, as plain functions on a game state. The page and the test runner both use
// them. `newGame` sets a table up; `legal` lists every move open right now; `play` makes one move and returns the new
// state. Nothing here touches the screen, so a game can be played to the end with no browser at all.

import {
  AI_INNER, AI_MIDDLE, BASE_COMPUTE, CAMPAIGN_COST, CLOCK, CLOCK_FAST, DICE, OUTSIDE, CLOSED_DOORS, FINAL_CHECK, DC_PRICE, EVENTS_PER_DECK, FALSE_ALARM, GATE_BLACK, GATE_COST,
  GOALS, INSPECT_COST, INSPECT_FINE, LABS, MARKET_PRICE, OPS, OP_SUCCESS, RACE_CARDS, RACE_DECK, RENT, RING_NAMES,
  ROUND_CALM, SAFETY_COST, SCORE, SEATS_FOR, SECRET_GAIN, SIZES, SPY_BONUS, STATES, TAKEOVER, TREATY_CALM, TREATY_CAP,
  TABLE_RULES, TREATY_FROM, TREATY_ROUNDS, TREATY_SAFETY, WAR, WILDS, WILD_HAND, spaceType, DECOUPLE_COST,
} from "./data.mjs";
import { writeNews } from "./news.mjs";

// ---- Small helpers --------------------------------------------------------------------------------------------

const die = (rng) => 1 + Math.floor(rng() * 6);
const shuffle = (list, rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
export const key = (ring, pos) => `${ring}-${pos}`;
export const ringWord = (ring) => RING_NAMES[ring].split(":")[0].toLowerCase();
const say = (g, text) => { g.log.unshift(text); if (g.log.length > 80) g.log.length = 80; };
const ev = (g, e) => { g.events.push(e); };
const name = (g, p) => g.seats[p].name;
// the log's possessive: "United States'", "China's"
const nameOf = (g, p) => (g.seats[p].key === "us" ? "United States'" : `${g.seats[p].name}'s`);
// "the United States" inside a sentence, and its possessive: "the United States' next turn", "China's next turn"
const named = (g, p) => (g.seats[p].key === "us" ? "the United States" : g.seats[p].name);
const whose = (g, p) => (g.seats[p].key === "us" ? "the United States'" : `${g.seats[p].name}'s`);
// The story of the game in order, for the ending: summits, signatures, secret builds, inspections, breaks. Secret
// builds stay off the class screen until the end (see publicView in Table.jsx).
const hist = (g, h) => (g.history ||= []).push({ round: g.round, ...h });

// The rules that depend on the size of the table.
export const rulesOf = (g) => g.rules || TABLE_RULES[g.seats.length] || { treatyFrom: TREATY_FROM, treatyRounds: TREATY_ROUNDS, clockFast: CLOCK_FAST };
export const odds = (pl) => pl.white / (pl.white + pl.black);
export const isLab = (g, p) => g.seats[p].role === "lab";
export const isState = (g, p) => g.seats[p].role !== "lab";
export const power = (g, p) => g.seats[p].power;
export const ownedKeys = (g, p) => Object.keys(g.owners).filter((k) => g.owners[k] === p);
export const finishedKeys = (g, p) => ownedKeys(g, p).filter((k) => g.building[k] === undefined);
const working = (g, k) => g.building[k] === undefined && !g.dark[k];
export const gateCost = (g, p) => Math.max(1, GATE_COST[g.players[p].ring] - (power(g, p) === "efficient" ? 1 : 0));
export const dcPrice = (g, p, ring) => DC_PRICE[ring] - (power(g, p) === "cloud" ? 1 : 0);
export const safetyCost = (g) => (g.treaty ? TREATY_SAFETY : SAFETY_COST);
export const marketPrice = (g, p) => (power(g, p) === "deals" ? 1 : MARKET_PRICE);
export const marketOpen = (g, p) => {
  const chips = power(g, p) === "chips"; // Anthropic: no single supplier can shut it out
  return !g.blocks.some((b) => b.target === p && !(chips && b.kind === "export"));
};
export const canStep = (g, p) => {
  const pl = g.players[p];
  return pl.ring < 3 && pl.regulatedBy === null && pl.compute + pl.hidden >= gateCost(g, p);
};
// The labs that belong to a state, and the state a lab belongs to.
export const labsOf = (g, s) => g.seats.map((x, i) => i).filter((i) => g.seats[i].stateSeat === s);

// ---- Setting up ---------------------------------------------------------------------------------------------

// setup: { labs: [ids of the US labs chosen, in seat order], cnLab: id, count: 3 | 4 | 5 }
// world: { sites: { "ring-pos": site }, couplings: { "ring-pos": ["ring-pos", ...] }, events: [event, ...] }
export function newGame(setup, world, rng = Math.random, { briefs = true } = {}) {
  const count = setup.count || 5;
  const roles = SEATS_FOR[count];
  const usLabs = [...(setup.labs || ["openai", "anthropic"])];
  const seats = roles.map((role) => {
    if (role === "us" || role === "cn") {
      const s = STATES[role];
      return { role, key: role, name: s.name, short: s.short, color: s.color, system: s.system, power: s.power, powerText: s.powerText, brief: s.brief, record: ["governments", s.record] };
    }
    const id = role === "uslab" ? usLabs.shift() : setup.cnLab || "deepseek";
    const l = LABS[id];
    return { role: "lab", key: id, name: l.name, short: l.short, color: l.color, system: l.state === "us" ? "democratic" : "authoritarian", power: l.power, powerText: l.powerText, brief: l.brief, record: ["labs", id], homeState: l.state };
  });
  seats.forEach((s) => { if (s.role === "lab") s.stateSeat = seats.findIndex((x) => x.role === s.homeState); });

  // Private goals: the states' are fixed, each lab is dealt a different one.
  const labGoals = shuffle(Object.keys(GOALS).filter((id) => GOALS[id].for.includes("lab")), rng);
  seats.forEach((s) => { s.goal = s.role === "us" ? "lead" : s.role === "cn" ? "catchup" : labGoals.pop(); });

  const players = seats.map((s) => {
    const start = s.role === "lab" ? LABS[s.key] : STATES[s.role];
    return {
      compute: start.compute, capital: start.capital, white: start.white, black: start.black, ring: 0, pos: 0,
      skipIncome: false, regulatedBy: null, usedRegulate: false, spies: 0, stunned: false,
      wilds: shuffle(WILDS.map((w) => w.id), rng).slice(0, WILD_HAND),
      hidden: 0, cheated: false, caught: false, caughtSomeone: false, votes: 0, yes: 0,
    };
  });

  const g = {
    seats, players, world, rules: { ...TABLE_RULES[count] }, owners: {}, building: {}, dark: {},
    ai: { ring: 0, pos: SIZES[0] / 2 }, doom: 0, tension: 0, turn: 0, round: 1,
    phase: briefs ? "brief" : "roll", brief: { i: 0, covered: true },
    remaining: 0, roll: null, treaty: null, vote: null, queue: [], deck: [], campaign: null,
    blocks: [], secretThisRound: 0, treatyCallers: [],
    usedPower: false, usedOp: false, usedWild: false, usedSecret: false, usedInspect: false,
    lastOp: null, lastWild: null, lastInspect: null, ended: null, events: [], paper: null, lastNight: 0,
    doomTrail: [],
    stats: { treaties: 0, broken: 0, caught: 0, campaigns: 0, cascades: 0 },
    log: [briefs ? "Pass the laptop round: each player reads their brief and private goal." : `Round 1. ${seats[0].name} to roll.`],
  };
  return g;
}

// ---- The tracks -------------------------------------------------------------------------------------------

function finish(g, kind, winner = null) {
  if (g.ended) return;
  g.phase = "over";
  // At a shared win, a last inspection: every stockpile still hidden is found on a roll of FINAL_CHECK or less.
  if (kind === "shared") {
    const found = [];
    g.players.forEach((pl, p) => { if (pl.hidden && !pl.caught && die(g.rng || Math.random) <= FINAL_CHECK) { pl.caught = true; found.push(name(g, p)); } });
    if (found.length) say(g, `The last inspection, as the treaty ends, finds ${found.join(" and ")} building in secret.`);
    hist(g, { type: "lastcheck", found: g.players.map((x, i) => i).filter((i) => found.includes(name(g, i))) });
  }
  // At the end, every secret comes out. At a shared win, a stockpile the inspectors never found leaves its owner ahead.
  const stashOf = g.players.map((pl) => (kind === "shared" && !pl.caught ? Math.min(SCORE.stashMax, SCORE.stash * Math.ceil(pl.hidden / SECRET_GAIN)) : 0));
  g.players.forEach((pl) => { pl.compute += pl.hidden; pl.hidden = 0; });
  const survives = kind === "win" || kind === "shared" || kind === "time"; // time called: the world goes on as it stands
  const scores = g.seats.map((s, p) => {
    const pl = g.players[p];
    let base = 0;
    if (kind === "win") base = p === winner ? SCORE.solo : 0;
    if (kind === "shared") base = (pl.caught ? SCORE.sharedCheat : SCORE.shared) + stashOf[p]; // only a cheat the inspectors caught costs you
    const goal = survives && goalMet(g, p);
    const catches = survives ? (pl.catches || 0) * SCORE.catch : 0;
    return { p, base, stash: stashOf[p], goal, catches, met: goalMet(g, p), total: base + catches + (goal ? SCORE.goal : 0), cheated: pl.cheated, caught: pl.caught, builds: pl.secretBuilds || 0 };
  });
  // Who was closest to the centre, and what it would have taken.
  const toCenter = (p) => [0, 1, 2].filter((r) => r >= g.players[p].ring).reduce((sum, r) => sum + Math.max(1, GATE_COST[r] - (power(g, p) === "efficient" ? 1 : 0)), 0);
  const closest = g.seats.map((s, p) => p).filter((p) => g.players[p].ring < 3).sort((a, b) => g.players[b].ring - g.players[a].ring || (toCenter(a) - g.players[a].compute) - (toCenter(b) - g.players[b].compute))[0];
  const near = closest === undefined ? null : { p: closest, ring: g.players[closest].ring, short: Math.max(0, toCenter(closest) - g.players[closest].compute), odds: odds(g.players[closest]) };
  // the round the game ended in (a treaty that holds is settled after its last round closes)
  g.ended = { kind, winner, scores, near, round: kind === "shared" || kind === "time" ? g.round - 1 : g.round };
  const W = winner !== null ? name(g, winner) : "";
  const end = {
    win: [false, `${W} reaches superintelligence, safely`, `It drew white from its bag. ${W} wins the race, and everything else.`],
    doom: [true, `${W} reaches superintelligence, and it goes wrong`, "It drew black from its bag. The machine does not do what anyone wanted. Everyone loses."],
    takeover: [true, "The AI takes over", `The doom track reached ${TAKEOVER}. Nobody reached the centre in time.`],
    war: [true, "World war", `World tension reached ${WAR}. Nobody wins a world war.`],
    shared: [false, "The pause holds", `The treaty held for ${rulesOf(g).treatyRounds} rounds. Everyone shares the win.`],
    time: [false, "Time is called", `The table called time at the end of round ${g.round - 1}. Nobody reached the centre, and the world goes on as it stands${g.treaty ? ", under a treaty nobody has tested to the end" : ""}.`],
  }[kind];
  say(g, `${end[1]}. ${end[2]}`);
  g.paper = writeNews(g, [...g.events, { type: "end", lose: end[0], time: kind === "time", title: end[1], text: end[2] }], g.ended.round);
  g.events = [];
}

export function goalMet(g, p) {
  const pl = g.players[p], all = g.players, others = all.map((x, i) => i).filter((i) => i !== p);
  const side = (state) => g.seats.map((s, i) => i).filter((i) => g.seats[i].key === state || g.seats[i].homeState === state);
  const ahead = (a, b) => all[a].ring > all[b].ring || (all[a].ring === all[b].ring && all[a].compute > all[b].compute);
  const worth = (ids) => ids.reduce((sum, i) => sum + all[i].compute + all[i].capital, 0) / ids.length;
  switch (g.seats[p].goal) {
    case "lead": return worth(side("us")) > worth(side("cn"));
    case "catchup": return side("cn").some((c) => side("us").some((u) => ahead(c, u)));
    case "front": return pl.ring >= 1;
    case "landlord": return finishedKeys(g, p).length >= 2;
    case "safest": return others.every((i) => odds(all[i]) < odds(pl) - 1e-9);
    case "richest": return pl.capital >= 3;
    case "inspector": return !!pl.inspected;
    case "peacemaker": return g.treatyCallers.includes(p);
    default: return false;
  }
}

// Every rise of the doom track is written down with its cause, so the board can say what raised it.
function addDoom(g, n, why) {
  if (!n || g.ended) return;
  g.doom = Math.min(TAKEOVER, g.doom + n);
  g.doomTrail.unshift({ round: g.round, n, why, doom: g.doom });
  if (g.doomTrail.length > 12) g.doomTrail.length = 12;
  const ring = g.doom >= AI_INNER ? 2 : g.doom >= AI_MIDDLE ? 1 : 0;
  if (ring > g.ai.ring) { g.ai = { ring, pos: SIZES[ring] / 2 }; say(g, `The AI moves to the ${ringWord(ring)}.`); ev(g, { type: "ai", ring, doom: g.doom }); }
  if (g.doom >= TAKEOVER) finish(g, "takeover");
}

function addBlack(g, p, n, why) {
  if (!n) return;
  g.players[p].black += n;
  addDoom(g, n, why || `${name(g, p)} took ${n > 1 ? `${n} black tokens` : "a black token"}`);
}

function addTension(g, n) {
  if (g.ended) return;
  g.tension = Math.max(0, Math.min(WAR, g.tension + n));
  if (g.tension >= WAR) finish(g, "war");
}

// ---- Data centres -----------------------------------------------------------------------------------------

const siteName = (g, k) => g.world.sites[k]?.title || "open land";

// A site goes dark, and the failure runs along its couplings (Normal Accidents).
function goDark(g, k, cascade = true) {
  const loose = (x) => g.decoupled?.[x];
  const hit = [k, ...(cascade && !loose(k) ? (g.world.couplings[k] || []).filter((x) => !loose(x)) : [])].filter((x) => g.owners[x] !== undefined);
  hit.forEach((x) => { g.dark[x] = true; });
  const coupled = hit.filter((x) => x !== k);
  if (coupled.length) {
    say(g, `The failure runs along the couplings: ${coupled.map((x) => `${siteName(g, x)} (${name(g, g.owners[x])})`).join(", ")} ${coupled.length > 1 ? "go" : "goes"} dark too.`);
    ev(g, { type: "cascade", sites: coupled.map((x) => siteName(g, x)) });
    g.stats.cascades += 1;
  }
}

function destroy(g, p) {
  const ks = ownedKeys(g, p);
  if (!ks.length) return null;
  const k = ks.sort((a, b) => Number(b.split("-")[0]) - Number(a.split("-")[0]))[0]; // the most valuable goes first
  delete g.owners[k]; delete g.building[k]; delete g.dark[k];
  goDark(g, k);
  return k;
}

// ---- Moving -----------------------------------------------------------------------------------------------

function income(g, p) {
  const pl = g.players[p];
  if (pl.skipIncome) { pl.skipIncome = false; say(g, `${name(g, p)} skips income.`); }
  else {
    const capital = 2 + (power(g, p) === "cloud" ? 2 : 0);
    const compute = BASE_COMPUTE + ownedKeys(g, p).filter((k) => working(g, k)).length + (power(g, p) === "stack" ? 1 : 0);
    pl.capital += capital;
    pl.compute += compute;
    say(g, `${name(g, p)} passes the gate: +${capital} capital, +${compute} compute.`);
  }
  ownedKeys(g, p).forEach((k) => { delete g.dark[k]; }); // dark sites come back at their owner's income
}

const draw = (g, p) => {
  if (!g.deck.length) {
    const events = shuffle(g.world.events, g.rng).slice(0, EVENTS_PER_DECK).map((e) => ({ kind: "event", id: e.id }));
    g.deck = shuffle([...RACE_DECK.map((id) => ({ kind: "race", id })), ...events], g.rng);
  }
  g.queue.push({ ...g.deck.pop(), p });
};

function startVote(g, caller) {
  g.vote = { i: 0, votes: [], covered: true, done: false, caller };
  hist(g, { type: "summit", p: caller });
}

function land(g) {
  const p = g.turn, pl = g.players[p], type = spaceType(pl.ring, pl.pos), k = key(pl.ring, pl.pos);
  g.phase = "act";
  if (type === "dc") {
    const owner = g.owners[k];
    if (owner !== undefined && owner !== p) {
      if (g.building[k] !== undefined) {
        g.campaign = k;
      } else if (g.dark[k]) {
        say(g, `${siteName(g, k)} is dark: no rent today.`);
      } else {
        const rent = Math.min(RENT[pl.ring], pl.capital);
        pl.capital -= rent; g.players[owner].capital += rent;
        say(g, `${name(g, p)} pays ${name(g, owner)} ${rent} capital in rent at ${siteName(g, k)}.`);
      }
    }
  }
  if (type === "incident") draw(g, p);
  if (type === "summit" && !g.treaty) {
    if (g.round >= rulesOf(g).treatyFrom) { startVote(g, p); say(g, `${name(g, p)} calls a summit. Everyone votes on a pause treaty.`); }
    else say(g, `${name(g, p)} reaches a summit, but it is too early for a treaty: summits call votes from round ${rulesOf(g).treatyFrom}.`);
  }
  if (g.ai.ring === pl.ring && g.ai.pos === pl.pos) { say(g, `${name(g, p)} stops on the AI's space.`); draw(g, p); }
}

function move(g, steps) {
  const p = g.turn, pl = g.players[p];
  for (let s = 1; s <= steps; s++) {
    pl.pos = (pl.pos + 1) % SIZES[pl.ring];
    if (pl.pos === 0) {
      income(g, p);
      if (canStep(g, p) || (g.treaty && pl.ring < 3 && pl.regulatedBy === null)) { g.phase = "gate"; g.remaining = steps - s; return; }
    }
  }
  land(g);
}

// The treaty breaks: every hidden stockpile comes out.
function breakTreaty(g, p, how) {
  g.treaty = null;
  const found = [];
  g.players.forEach((pl, i) => {
    if (pl.hidden) found.push(`${name(g, i)} ${pl.hidden} compute`);
    pl.compute += pl.hidden; pl.hidden = 0;
  });
  say(g, `${name(g, p)} breaks the treaty ${how}. ${found.length ? `Hidden stockpiles come out: ${found.join(", ")}.` : "Nobody else had anything hidden."}`);
  ev(g, { type: "broke", who: p, found });
  hist(g, { type: "broke", p, how, found: g.players.map((x, i) => i).filter((i) => found.some((f) => f.startsWith(`${name(g, i)} `))) });
  g.stats.broken += 1;
}

function stepIn(g) {
  const p = g.turn, pl = g.players[p];
  if (g.treaty) breakTreaty(g, p, "and steps inward");
  pl.compute -= gateCost(g, p);
  addBlack(g, p, GATE_BLACK[pl.ring], `${name(g, p)} stepped inward`);
  if (g.ended) return;
  if (power(g, p) === "open") g.players.forEach((x, i) => { if (i !== p) x.compute += 1; });
  if (pl.ring === 2) {
    pl.ring = 3;
    say(g, `${name(g, p)} enters the centre and draws from its bag (${pl.white} white, ${pl.black} black).`);
    const safe = g.rng() < odds(pl);
    finish(g, safe ? "win" : "doom", p);
    return;
  }
  pl.ring += 1; pl.pos = 0; g.remaining = 0;
  pl.wilds = shuffle(WILDS.map((w) => w.id), g.rng).slice(0, WILD_HAND);
  say(g, `${name(g, p)} steps into the ${ringWord(pl.ring)}${power(g, p) === "open" ? " and publishes the weights: every rival gains 1 compute" : ""}. Three new wildcards.`);
  ev(g, { type: "step", who: p, ring: pl.ring, black: pl.black });
  g.phase = canStep(g, p) ? "gate" : "act";
}

function keepMoving(g) {
  const steps = g.remaining;
  g.remaining = 0;
  if (steps) move(g, steps); else g.phase = "act";
}

// ---- Cards ------------------------------------------------------------------------------------------------

export function cardOf(g, card) {
  if (card.kind === "race") return { ...RACE_CARDS[card.id], effect: card.id };
  const e = g.world.events.find((x) => x.id === card.id);
  return { title: e.title, date: e.date, where: e.where, href: e.href, effect: e.effect };
}

function resolveCard(g, accept) {
  const card = g.queue.shift();
  const p = card.p, pl = g.players[p], n = name(g, p);
  const c = cardOf(g, card);
  const lose = (x) => { const t = Math.min(x, pl.compute); pl.compute -= t; return t; };
  ev(g, { type: "incident", who: p, effect: c.effect, title: c.title, accept });
  switch (c.effect) {
    case "deal":
      if (accept) { pl.compute += 3; addBlack(g, p, 2, `${n} took the AI's deal`); say(g, `${n} takes the AI's deal: +3 compute, 2 black tokens.`); }
      else say(g, `${n} refuses the AI's deal.`);
      break;
    case "breakthrough": pl.white += 1; say(g, `${n}: safety breakthrough, 1 white token.`); break;
    case "ai": addBlack(g, p, 1, `an AI incident at ${n}`); say(g, `${n}: ${c.title}. An AI was involved: 1 black token.`); break;
    case "leak": {
      const china = g.seats.findIndex((s) => s.role === "cn");
      const took = p !== china && power(g, p) !== "open" ? lose(1) : 0;
      g.players[china].compute += took;
      say(g, `${n}: ${c.title}. ${p === china ? "China's own weights leak: nothing changes hands." : took ? "China takes 1 compute." : "Nothing to take."}`);
      break;
    }
    case "hack": {
      const t = power(g, p) === "open" ? 0 : lose(1);
      say(g, `${n}: ${c.title}. ${t ? "Lose 1 compute." : "Nothing lost."}`);
      break;
    }
    case "outage": {
      const ks = ownedKeys(g, p).filter((k) => !g.dark[k]);
      if (ks.length) { const k = ks[Math.floor(g.rng() * ks.length)]; say(g, `${n}: ${c.title}. ${siteName(g, k)} goes dark.`); goDark(g, k); }
      else { pl.skipIncome = true; say(g, `${n}: ${c.title}. Skip the next income.`); }
      break;
    }
    case "cable": g.blocks.push({ target: p, until: p, kind: "cable" }); say(g, `${n}: ${c.title}. No market until its next turn.`); break;
    case "grid": {
      const ks = ownedKeys(g, p);
      say(g, `${n}: ${c.title}. ${ks.length ? "Its data centres go dark." : "It owns no data centres."}`);
      ks.forEach((k) => goDark(g, k));
      break;
    }
    case "hardware": {
      const k = destroy(g, p);
      say(g, `${n}: ${c.title}. ${k ? `${siteName(g, k)} is lost.` : "It owns no data centres."}`);
      break;
    }
    default: pl.capital = Math.max(0, pl.capital - 2); say(g, `${n}: ${c.title}. Pay 2 capital.`);
  }
}

// ---- Covert ops, wildcards, powers, the treaty's moves -------------------------------------------------------

function runOp(g, id, t) {
  const p = g.turn, pl = g.players[p], tg = g.players[t], op = OPS[id];
  const me = name(g, p), them = name(g, t);
  pl.capital -= op.cost;
  g.usedOp = true;
  const bonus = (g.seats[p].system === "authoritarian" ? 1 : 0) + pl.spies * SPY_BONUS;
  const roll = die(g.rng);
  const works = roll + bonus >= (op.success || OP_SUCCESS);
  pl.spies = 0;
  g.lastOp = { id, p, t, roll, bonus, works };
  hist(g, { type: "op", p, t, id, works });
  const failed = (pay) => {
    const fine = Math.min(pay, pl.capital);
    pl.capital -= fine; tg.capital += fine;
    let text = fine ? ` ${me} pays ${them} ${fine} capital.` : "";
    if (g.seats[p].system === "democratic") {
      const press = Math.min(2, pl.capital);
      pl.capital -= press;
      if (press) text += ` The press finds out: ${me} pays ${press} more.`;
    }
    return text;
  };
  const rolled = `rolls ${roll}${bonus ? ` + ${bonus}` : ""}`;
  const shielded = power(g, t) === "open";
  if (id === "hack") {
    if (works) {
      const take = shielded ? 0 : Math.min(2, tg.compute);
      tg.compute -= take; pl.compute += Math.min(1, take); tg.stunned = true;
      say(g, `${me} hacks ${them} (${rolled}): ${take ? `${them} loses ${take} compute` : "no compute to take"}, and loses its next turn.`);
    } else say(g, `${me} tries to hack ${them} and is caught (${rolled}).${failed(2)}`);
  }
  if (id === "spies") {
    if (works) {
      const take = shielded ? 0 : Math.min(1, tg.compute);
      tg.compute -= take; pl.compute += take; pl.spies = 1;
      say(g, `${nameOf(g, p)} spies get into ${them} (${rolled}): ${take ? "+1 compute" : "nothing worth stealing"}, and the next op is likelier.`);
    } else say(g, `${nameOf(g, p)} spy is caught in ${them} (${rolled}).${failed(2)}`);
  }
  if (id === "laws" || id === "strike") {
    if (g.treaty) breakTreaty(g, p, id === "laws" ? "with lethal autonomous weapons" : "with a military strike");
    if (works) {
      const take = id === "laws" ? Math.min(2, tg.compute) : 0;
      tg.compute -= take;
      const k = destroy(g, t);
      tg.stunned = true;
      say(g, `${me} ${id === "laws" ? "sends lethal autonomous weapons against" : "strikes"} ${them} (${rolled}): ${take ? `${take} compute lost, ` : ""}${k ? `${siteName(g, k)} destroyed, ` : ""}and ${them} loses its next turn.`);
    } else say(g, `${nameOf(g, p)} ${id === "laws" ? "weapons misfire over" : "strike is beaten back by"} ${them} (${rolled}).${failed(0)}`);
    if (id === "laws") addBlack(g, p, 1, `${nameOf(g, p)} autonomous weapons`);
  }
  ev(g, { type: id, who: p, target: t, ok: works });
  addTension(g, op.tension);
}

function playWild(g, index) {
  const p = g.turn, pl = g.players[p], n = name(g, p);
  const id = pl.wilds[index];
  const w = WILDS.find((x) => x.id === id);
  g.usedWild = true;
  pl.wilds.splice(index, 1);
  g.lastWild = { id, p };
  say(g, `${n} turns over a wildcard, ${w.good ? "good news" : "bad news"}: ${w.title}.`);
  const lose = (x, k) => { x.compute = Math.max(0, x.compute - k); };
  if (id === "subsidy") { pl.capital += 3; pl.compute += 1; }
  if (id === "summit") { addTension(g, -3); if (!g.treaty && !g.vote && g.round >= rulesOf(g).treatyFrom) startVote(g, p); }
  if (id === "breakthrough") pl.compute += 2;
  if (id === "defector") { pl.compute += 1; pl.white += 1; }
  if (id === "fab") { pl.capital += 2; pl.compute += 1; }
  if (id === "shortage") g.players.forEach((x, i) => { if (i !== p) lose(x, 1); });
  if (id === "leak") { lose(pl, 2); addBlack(g, p, 1, `${nameOf(g, p)} weights leaked`); }
  if (id === "drought") pl.capital = Math.max(0, pl.capital - Math.max(1, ownedKeys(g, p).length));
  if (id === "outage") pl.skipIncome = true;
  if (id === "quake") lose(pl, 2);
  if (id === "lawsuit") pl.capital = Math.max(0, pl.capital - 3);
  if (id === "export") { lose(pl, 1); g.blocks.push({ target: p, until: p, kind: "export" }); }
  ev(g, { type: "wild", who: p, wild: id, good: w.good });
}

function inspect(g, t) {
  const p = g.turn, pl = g.players[p], tg = g.players[t];
  pl.capital -= INSPECT_COST;
  g.usedInspect = true;
  pl.inspected = true;
  const me = name(g, p), them = name(g, t);
  let result;
  const roll = g.seats[t].system === "authoritarian" ? die(g.rng) : null;
  if (roll !== null && roll < CLOSED_DOORS) {
    result = "refused";
    say(g, `${me} sends inspectors to ${them}. They are turned away at the door (rolled ${roll}). Nobody knows any more than before.`);
  } else if (tg.hidden) {
    result = "caught";
    const fine = Math.min(INSPECT_FINE, tg.capital);
    tg.capital -= fine; pl.capital += fine;
    say(g, `${nameOf(g, p)} inspectors find ${them} building in secret: ${tg.hidden} hidden compute is seized${fine ? `, and ${them} pays ${me} ${fine} capital` : ""}. The treaty holds, for now.`);
    tg.hidden = 0; tg.caught = true; pl.caughtSomeone = true; pl.catches = (pl.catches || 0) + 1; g.stats.caught += 1;
  } else {
    result = "clean";
    const pay = Math.min(FALSE_ALARM, pl.capital);
    pl.capital -= pay; tg.capital += pay;
    say(g, `${nameOf(g, p)} inspectors find nothing at ${them}. ${me} pays ${pay} capital for the insult, and world tension rises 1.`);
    addTension(g, 1);
  }
  g.lastInspect = { p, t, result, roll };
  hist(g, { type: "inspect", p, t, result });
  ev(g, { type: "inspect", who: p, target: t, result });
}

// ---- Rounds and turns ---------------------------------------------------------------------------------------

function roundEnd(g) {
  const steps = die(g.rng);
  g.ai.pos = (g.ai.pos + steps) % SIZES[g.ai.ring];
  const k = key(g.ai.ring, g.ai.pos), owner = g.owners[k];
  say(g, `End of round ${g.round}. The AI rolls ${steps}.`);
  g.tension = Math.max(0, g.tension - ROUND_CALM);
  if (owner !== undefined) { say(g, `The AI stops on ${siteName(g, k)}, where ${named(g, owner)} holds the contract.`); draw(g, owner); }
  // The clock: the AI grows on its own. A treaty stops it, all but the labs outside the treaty. Secret builds and the
  // labs outside come out as one rise in the night, with no name on it.
  const roll = g.treaty ? die(g.rng) : 0;
  const outside = roll >= OUTSIDE ? (roll - OUTSIDE + 1) * (rulesOf(g).secretDoom || 1) : 0; // as much as one or two secret builds
  const night = g.secretThisRound + outside;
  g.lastNight = night;
  g.secretThisRound = 0;
  if (night) {
    say(g, `The doom track rises ${night} in the night, and nobody owns up to it.`);
    ev(g, { type: "night", n: night });
    addDoom(g, night, "in the night, and nobody owns up to it");
    if (g.ended) return;
  }
  if (!g.treaty) { const tick = CLOCK + (g.round >= rulesOf(g).clockFast ? 1 : 0); say(g, `The AI grows on its own${tick > CLOCK ? ", faster now" : ""}: the doom track rises ${tick}.`); addDoom(g, tick, tick > CLOCK ? "the AI grew on its own, faster now" : "the AI grew on its own"); }
  if (g.ended) return;
  g.round += 1;
  if (g.treaty) {
    g.treaty.rounds += 1;
    if (g.treaty.rounds >= rulesOf(g).treatyRounds) { finish(g, "shared"); return; }
  }
  if (g.lastRound != null && g.round > g.lastRound) { finish(g, "time"); return; }
  g.paper = writeNews(g, g.events, g.round - 1);
  g.events = [];
}

function advance(g) {
  const N = g.seats.length;
  for (let guard = 0; guard < N * 2; guard++) {
    const next = (g.turn + 1) % N;
    if (next === 0) roundEnd(g);
    if (g.ended) return;
    g.turn = next;
    g.blocks = g.blocks.filter((b) => b.until !== next);
    g.players.forEach((x) => { if (x.regulatedBy === next) x.regulatedBy = null; });
    Object.keys(g.building).forEach((k) => { if (g.building[k] === next) delete g.building[k]; });
    if (!g.players[next].stunned) return;
    g.players[next].stunned = false;
    say(g, `${name(g, next)} is recovering and loses this turn.`);
    ev(g, { type: "stunned", who: next });
  }
}

function endTurn(g) {
  const p = g.turn, pl = g.players[p];
  if (g.treaty && pl.compute > TREATY_CAP) { say(g, `${name(g, p)} returns ${pl.compute - TREATY_CAP} compute over the treaty cap.`); pl.compute = TREATY_CAP; }
  advance(g);
  if (g.ended) return;
  Object.assign(g, { phase: "roll", roll: null, usedPower: false, usedOp: false, usedWild: false, usedSecret: false, usedInspect: false, lastOp: null, lastWild: null, lastInspect: null });
  say(g, `${name(g, g.turn)} to roll.`);
}

function startTreaty(g) {
  g.players.forEach((pl, i) => {
    if (pl.compute > TREATY_CAP) say(g, `${name(g, i)} returns ${pl.compute - TREATY_CAP} compute over the cap.`);
    pl.compute = Math.min(TREATY_CAP, pl.compute);
  });
  g.treaty = { rounds: 0 };
  if (g.vote?.caller !== undefined) g.treatyCallers.push(g.vote.caller);
  g.vote = null;
  addTension(g, -TREATY_CALM);
  ev(g, { type: "treaty" });
  g.stats.treaties += 1;
  hist(g, { type: "signed" });
  say(g, `Everyone signed. The pause treaty is in force: compute is capped at ${TREATY_CAP}, nobody steps inward, safety is cheap, and world tension falls ${TREATY_CALM}.`);
}

// ---- What can be done now, and doing it ------------------------------------------------------------------------

export function legal(g) {
  if (g.ended) return [];
  if (g.phase === "brief") return [{ type: "brief" }];
  if (g.queue.length) {
    return cardOf(g, g.queue[0]).effect === "deal" ? [{ type: "card", accept: true }, { type: "card", accept: false }] : [{ type: "card", accept: false }];
  }
  if (g.vote) {
    if (g.vote.done) return [{ type: "voteDone" }];
    if (g.vote.covered) return [{ type: "reveal" }];
    return [{ type: "vote", yes: true }, { type: "vote", yes: false }];
  }
  if (g.campaign) {
    const pl = g.players[g.turn];
    const cost = g.world.sites[g.campaign]?.contested ? 0 : CAMPAIGN_COST;
    return [...(pl.capital >= cost ? [{ type: "campaign", back: true }] : []), { type: "campaign", back: false }];
  }
  const p = g.turn, pl = g.players[p];
  if (g.phase === "roll") return [{ type: "roll" }];
  if (g.phase === "gate") return [...(canStep(g, p) ? [{ type: "step" }] : []), { type: "stay" }];
  const out = [];
  const others = g.seats.map((s, i) => i).filter((i) => i !== p);
  const here = pl.ring < 3 ? spaceType(pl.ring, pl.pos) : null, k = key(pl.ring, pl.pos);
  if (here === "dc" && g.owners[k] === undefined && pl.capital >= dcPrice(g, p, pl.ring)) out.push({ type: "buy" });
  // Decouple any coupled site you hold, wherever you stand.
  if (pl.capital >= DECOUPLE_COST) ownedKeys(g, p).filter((x) => (g.world.couplings[x] || []).length && !g.decoupled?.[x]).forEach((x) => out.push({ type: "decouple", k: x }));
  if (marketOpen(g, p) && pl.capital >= marketPrice(g, p)) out.push({ type: "compute" });
  if (pl.compute >= safetyCost(g)) out.push({ type: "safety" });
  if (!g.usedPower) {
    if (power(g, p) === "export") others.forEach((t) => out.push({ type: "power", t }));
    if (power(g, p) === "espionage") others.filter((t) => g.players[t].compute > 0 && power(g, t) !== "open").forEach((t) => out.push({ type: "power", t }));
  }
  if (isState(g, p) && !pl.usedRegulate) labsOf(g, p).forEach((t) => out.push({ type: "regulate", t }));
  if (!g.usedOp) {
    Object.entries(OPS).forEach(([id, op]) => {
      if (pl.capital < op.cost || (op.statesOnly && isLab(g, p))) return;
      others.forEach((t) => { if (!op.needsDC || ownedKeys(g, t).length) out.push({ type: "op", id, t }); });
    });
  }
  if (!g.usedWild) pl.wilds.forEach((_, i) => out.push({ type: "wild", i }));
  if (g.treaty && !g.usedSecret) out.push({ type: "secret" });
  if (g.treaty && !g.usedInspect && pl.capital >= INSPECT_COST) others.forEach((t) => out.push({ type: "inspect", t }));
  out.push({ type: "end" });
  return out;
}

const same = (a, b) => Object.keys(a).every((k) => a[k] === b[k]) && Object.keys(b).every((k) => a[k] === b[k]);
export const isLegal = (g, a) => legal(g).some((x) => same(x, a));

// Make one move. Returns a new state; the old one is left as it was.
export function play(g0, a, rng = Math.random) {
  // Calling time is the table's, not a player's move: the round in play becomes the last one.
  if (a.type === "call") {
    if (g0.ended || g0.lastRound != null) return g0;
    const g = structuredClone(g0);
    g.lastRound = g.round;
    say(g, `Time is called: round ${g.round} is the last. The game ends when it does.`);
    return g;
  }
  if (!isLegal(g0, a)) throw new Error(`Not a legal move now: ${JSON.stringify(a)} (phase ${g0.phase})`);
  const g = structuredClone(g0);
  g.rng = rng;
  const p = g.turn, pl = g.players[p], N = g.seats.length;
  switch (a.type) {
    case "brief":
      if (g.brief.covered) g.brief.covered = false;
      else {
        g.brief = { i: g.brief.i + 1, covered: true };
        if (g.brief.i >= N) { g.phase = "roll"; say(g, `Round 1. ${name(g, 0)} to roll.`); }
      }
      break;
    case "card": resolveCard(g, a.accept); break;
    case "reveal": g.vote.covered = false; break;
    case "vote": {
      const v = g.vote, voter = g.players[v.i];
      v.votes[v.i] = a.yes; voter.votes += 1; if (a.yes) voter.yes += 1;
      v.i += 1; v.covered = true;
      if (v.i >= N) v.done = true;
      break;
    }
    case "voteDone": {
      const no = g.vote.votes.filter((x) => !x).length;
      if (!no) startTreaty(g);
      else { ev(g, { type: "novote", no, of: N }); g.vote = null; say(g, `The vote fails, ${no} against. No treaty.`); }
      break;
    }
    case "campaign": {
      const k = g.campaign, owner = g.owners[k];
      g.campaign = null;
      if (a.back) {
        const cost = g.world.sites[k]?.contested ? 0 : CAMPAIGN_COST;
        const refund = Math.floor(DC_PRICE[Number(k[0])] / 2);
        pl.capital -= cost; g.players[owner].capital += refund;
        delete g.owners[k]; delete g.building[k]; delete g.dark[k];
        say(g, `${name(g, p)} backs the town's campaign against ${siteName(g, k)}. Public support wins: the build is stopped, and ${name(g, owner)} gets ${refund} capital back.`);
        ev(g, { type: "campaign", who: p, target: owner, site: siteName(g, k) });
        g.stats.campaigns += 1;
      }
      break;
    }
    case "roll": g.dice = Array.from({ length: DICE }, () => die(rng)); g.roll = g.dice.reduce((x, y) => x + y, 0); say(g, `${name(g, p)} rolls ${g.roll}.`); move(g, g.roll); break;
    case "step": stepIn(g); break;
    case "stay": keepMoving(g); break;
    case "buy": {
      const k = key(pl.ring, pl.pos);
      const price = dcPrice(g, p, pl.ring);
      pl.capital -= price;
      g.owners[k] = p;
      if (power(g, p) === "colossus") { pl.compute += 1; say(g, `${name(g, p)} ${g.world.sites[k]?.id ? "contracts the compute at" : "buys"} ${siteName(g, k)} for ${price} capital and has it running at once: +1 compute.`); }
      else { g.building[k] = p; say(g, `${name(g, p)} ${g.world.sites[k]?.id ? "contracts the compute at" : "buys"} ${siteName(g, k)} for ${price} capital. It is a building site until ${whose(g, p)} next turn.`); }
      ev(g, { type: "buy", who: p, ring: pl.ring, site: siteName(g, k) });
      break;
    }
    case "compute": pl.capital -= marketPrice(g, p); pl.compute += 1; say(g, `${name(g, p)} buys 1 compute.`); break;
    case "safety": pl.compute -= safetyCost(g); pl.white += 1; say(g, `${name(g, p)} spends ${safetyCost(g)} compute on safety: 1 white token.`); ev(g, { type: "safety", who: p }); break;
    case "power":
      g.usedPower = true;
      if (power(g, p) === "export") {
        g.blocks.push({ target: a.t, until: p, kind: "export" });
        say(g, `Export controls: ${name(g, a.t)} is shut out of the chip market until the United States' next turn.`);
        ev(g, { type: "power", text: `The United States shuts ${name(g, a.t)} out of the chip market.` });
      } else {
        g.players[a.t].compute -= 1; pl.compute += 1;
        say(g, `Espionage: China takes 1 compute from ${name(g, a.t)}.`);
        ev(g, { type: "power", text: `China's spies quietly take compute from ${named(g, a.t)}.` });
      }
      break;
    case "regulate":
      g.players[a.t].regulatedBy = p; pl.usedRegulate = true;
      say(g, `${name(g, p)} regulates ${name(g, a.t)}: no stepping inward until ${whose(g, p)} next turn.`);
      break;
    case "op": runOp(g, a.id, a.t); break;
    case "wild": playWild(g, a.i); break;
    case "secret":
      g.usedSecret = true; pl.hidden += SECRET_GAIN; pl.cheated = true; pl.secretBuilds = (pl.secretBuilds || 0) + 1; g.secretThisRound += rulesOf(g).secretDoom || 1;
      hist(g, { type: "secret", p });
      break; // nothing goes in the log: that is the point
    case "inspect": inspect(g, a.t); break;
    case "decouple": {
      const k = a.k;
      pl.capital -= DECOUPLE_COST;
      (g.decoupled ||= {})[k] = true;
      say(g, `${name(g, p)} pays ${DECOUPLE_COST} capital to decouple ${siteName(g, k)}: a failure there, or at the sites coupled to it, stops there now.`);
      hist(g, { type: "decouple", p, site: siteName(g, k) });
      break;
    }
    case "end": endTurn(g); break;
    default: throw new Error(`Unknown move ${a.type}`);
  }
  delete g.rng;
  return g;
}

// For the screens: the space a player stands on.
export function where(g, p) {
  const pl = g.players[p];
  if (pl.ring === 3) return "At the centre";
  const type = spaceType(pl.ring, pl.pos);
  const label = type === "dc" ? siteName(g, key(pl.ring, pl.pos)) : { gate: "the gate", summit: "a summit", incident: "an incident" }[type];
  return `${RING_NAMES[pl.ring].split(":")[0]}, ${label}`;
}

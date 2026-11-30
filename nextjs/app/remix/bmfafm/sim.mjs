// Play The Race on the world stage with no screen, many times over, to check that it never breaks and to see how the
// treaty plays. Run it from this folder: `node sim.mjs` (or `node sim.mjs 2000` for more games).
// Each seat is played by a simple strategy: a cooperator keeps every treaty, a racer never signs one, a traitor signs
// and then builds in secret, and a random player does anything legal.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { CN_LABS, GATE_COST, TABLE_RULES, US_LABS } from "./data.mjs";
import { canStep, gateCost, isLegal, legal, newGame, odds, ownedKeys, play } from "./engine.mjs";
import { buildWorld } from "./world.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const world = buildWorld(JSON.parse(readFileSync(path.join(here, "../../../public/database/world.json"), "utf8")));
const GAMES = Number(process.argv[2] || 400);
const ONLY = process.argv[3] || ""; // run only the lines whose label contains this
// Try other table rules without editing data.mjs: RULES='{"5":{"treatyRounds":3}}' node sim.mjs
if (process.env.RULES) Object.entries(JSON.parse(process.env.RULES)).forEach(([n, r]) => Object.assign(TABLE_RULES[n], r));

// A small seeded random number generator, so a broken game can be replayed.
function mulberry(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Who has to decide right now.
const actor = (g) => (g.vote && !g.vote.done ? g.vote.i : g.queue.length ? g.queue[0].p : g.turn);
const find = (acts, type, extra = {}) => acts.find((a) => a.type === type && Object.keys(extra).every((k) => a[k] === extra[k]));
const leader = (g, p) => g.players.map((x, i) => i).filter((i) => i !== p).sort((a, b) => g.players[b].ring - g.players[a].ring || g.players[b].compute - g.players[a].compute)[0];

function decide(kind, g, acts, rng) {
  const p = actor(g), pl = g.players[p];
  if (acts.length === 1) return acts[0];
  if (kind === "random") {
    const ending = find(acts, "end");
    if (ending && rng() < 0.35) return ending;
    const rest = acts.filter((a) => a.type !== "end");
    return rest.length ? rest[Math.floor(rng() * rest.length)] : acts[0];
  }
  // coop: signs, never builds in secret, inspects after an unexplained rise. naive: the same, but never inspects.
  // builder: signs, builds in secret every turn, never breaks the treaty. traitor: signs, builds, and breaks it to sprint.
  // racer: never signs.
  const honest = kind === "coop" || kind === "naive", late = kind === "late", builder = kind === "builder" || late, traitor = kind === "traitor", racer = kind === "racer";
  const signs = !racer;
  if (g.vote && !g.vote.done && !g.vote.covered) return find(acts, "vote", { yes: signs });
  if (g.queue.length) return find(acts, "card", { accept: racer && g.doom < 5 }) || acts[0];
  if (g.campaign) return find(acts, "campaign", { back: !honest && pl.capital >= 3 }) || find(acts, "campaign", { back: false });
  if (g.phase === "gate") {
    const reach = pl.ring === 2 ? (racer ? 0.2 : traitor ? 0.3 : 0.45) : racer ? 0 : traitor ? 0.2 : g.doom >= 6 ? 0 : 0.3;
    const toCenter = [0, 1, 2].filter((r) => r >= pl.ring).reduce((sum, r) => sum + Math.max(1, GATE_COST[r] - (g.seats[p].power === "efficient" ? 1 : 0)), 0);
    const sprint = pl.compute + pl.hidden >= toCenter;
    const go = canStep(g, p) && odds(pl) >= reach && (!g.treaty || (traitor && sprint));
    return find(acts, go ? "step" : "stay") || find(acts, "stay");
  }
  if (g.phase !== "act") return acts[0];
  if ((builder || traitor) && find(acts, "secret") && (!late || g.treaty.rounds === g.rules.treatyRounds - 1)) return find(acts, "secret");
  const wantsToInspect = g.seats[p].goal === "inspector" && !pl.inspected; // a player who holds that goal pursues it
  if (honest && g.treaty && !g.usedInspect && (wantsToInspect || (kind === "coop" && g.lastNight > 0 && pl.capital >= 5 && rng() < 0.5))) {
    const t = acts.filter((a) => a.type === "inspect");
    if (t.length) return t[Math.floor(rng() * t.length)];
  }
  const wantSafe = racer ? (pl.ring >= 2 && odds(pl) < 0.35) : odds(pl) < (honest ? 0.75 : 0.5);
  if (find(acts, "safety") && wantSafe && (g.treaty || pl.compute >= 2 + (honest ? 0 : 3))) return find(acts, "safety");
  if (find(acts, "buy") && pl.capital >= 4) return find(acts, "buy");
  if (racer && !g.usedPower) { const pw = find(acts, "power", { t: leader(g, p) }) || find(acts, "power"); if (pw) return pw; }
  if (racer && !g.usedOp && g.tension < 6 && pl.capital >= 5) { const op = find(acts, "op", { id: "hack", t: leader(g, p) }); if (op) return op; }
  if (find(acts, "compute") && pl.capital >= 4 && (!g.treaty || pl.compute < 6)) return find(acts, "compute");
  if (!g.usedWild && pl.wilds.length && rng() < 0.4) return find(acts, "wild");
  return find(acts, "end");
}

function playOne(kinds, seed, setup) {
  const rng = mulberry(seed);
  let g = newGame(setup, world, rng, { briefs: false });
  let moves = 0, turns = 0;
  while (!g.ended) {
    const acts = legal(g);
    if (!acts.length) throw new Error("stuck: no legal moves");
    const a = decide(kinds[actor(g)], g, acts, rng);
    if (!a || !isLegal(g, a)) throw new Error(`bot chose an illegal move ${JSON.stringify(a)}`);
    if (a.type === "end") turns++;
    g = play(g, a, rng);
    if (++moves > 5000) throw new Error("stuck: over 5000 moves");
  }
  return { g, moves, turns };
}

const goalStats = {}, seatStats = {};
function run(label, kinds, count = kinds.length) {
  const out = { win: 0, doom: 0, takeover: 0, war: 0, shared: 0 }, score = {}, n = {};
  const turnList = [];
  let rounds = 0, maxRounds = 0, errors = 0, treaties = 0, broken = 0, caught = 0, cascades = 0, firstVote = 0;
  for (let i = 0; i < GAMES; i++) {
    const seed = 1000 * label.length + i;
    const rng = mulberry(seed + 7);
    const pick = (list, k) => [...list].sort(() => rng() - 0.5).slice(0, k);
    const setup = { count, labs: pick(US_LABS, 2), cnLab: pick(CN_LABS, 1)[0] };
    const shift = i % count; // rotate who plays which strategy
    const seatKinds = kinds.map((_, s) => kinds[(s + shift) % count]);
    try {
      const { g, turns: t } = playOne(seatKinds, seed, setup);
      out[g.ended.kind]++; rounds += g.round; turnList.push(t); maxRounds = Math.max(maxRounds, g.round);
      g.ended.scores.forEach(({ p, total, met }) => {
        const k = seatKinds[p]; score[k] = (score[k] || 0) + total; n[k] = (n[k] || 0) + 1;
        const goal = g.seats[p].goal, gs = (goalStats[goal] ||= { dealt: 0, met: 0, hd: 0, hm: 0 }); gs.dealt++; if (met) gs.met++; if (kinds.every((x) => x === "coop")) { gs.hd++; if (met) gs.hm++; }
        const ss = (seatStats[g.seats[p].key] ||= { n: 0, points: 0, safe: 0 }); ss.n++; ss.points += total;
        if (g.ended.kind === "win" && g.ended.winner === p) ss.safe++;
      });
      treaties += g.stats.treaties; broken += g.stats.broken; caught += g.stats.caught; cascades += g.stats.cascades;
    } catch (err) {
      errors++;
      if (errors <= 3) console.log(`  ERROR in ${label}, seed ${seed}: ${err.stack.split("\n").slice(0, 3).join(" | ")}`);
    }
  }
  const pct = (x) => `${Math.round((100 * x) / GAMES)}%`.padStart(4);
  turnList.sort((a, b) => a - b);
  const avg = Object.entries(score).map(([k, v]) => `${k} ${(v / n[k]).toFixed(2)}`).join(", ");
  console.log(`| ${label} | ${pct(out.shared)} | ${pct(out.takeover)} | ${pct(out.war)} | ${pct(out.win)} / ${pct(out.doom)} | ${(rounds / GAMES).toFixed(1)} (max ${maxRounds}) | ${(turnList.reduce((a, b) => a + b, 0) / turnList.length).toFixed(0)} (${turnList[Math.floor(0.9 * turnList.length)]}) | ${(caught / GAMES).toFixed(2)} | ${(cascades / GAMES).toFixed(2)} | ${avg} |${errors ? ` ERRORS ${errors}` : ""}`);
  return { errors };
}

console.log(`${GAMES} games per line, five players unless said\n`);
console.log("| table | shared win | AI takes over | world war | safe / unsafe win | rounds | turns (90th pct) | caught a game | cascades a game | average points |");
console.log("|---|---|---|---|---|---|---|---|---|---|");
const C = "coop", N = "naive", B = "builder", T = "traitor", R = "racer", X = "random";
let errors = 0;
const lines = [
  ["5 cooperators", [C, C, C, C, C]],
  ["3 cooperators", [C, C, C]],
  ["5 racers (never sign)", [R, R, R, R, R]],
  ["4 cooperators, 1 racer", [R, C, C, C, C]],
  ["4 cooperators, 1 builder", [B, C, C, C, C]],
  ["4 naive (never inspect), 1 builder", [B, N, N, N, N]],
  ["3 cooperators, 2 builders", [B, C, B, C, C]],
  ["2 cooperators, 3 builders", [B, C, B, C, B]],
  ["1 cooperator, 4 builders", [B, B, B, C, B]],
  ["5 builders", [B, B, B, B, B]],
  ["4 cooperators, 1 traitor (breaks to sprint)", [T, C, C, C, C]],
  ["4 cooperators, 1 last-round builder", ["late", C, C, C, C]],
  ["5 last-round builders", ["late", "late", "late", "late", "late"]],
  ["3p: 2 cooperators, 1 builder", [B, C, C]],
  ["3p: 3 builders", [B, B, B]],
  ["4p: 3 cooperators, 1 builder", [B, C, C, C]],
  ["4p: 4 cooperators", [C, C, C, C]],
  ["4p: 4 builders", [B, B, B, B]],
  ["5 random", [X, X, X, X, X]],
  ["3 random", [X, X, X]],
];
for (const [label, kinds] of lines.filter(([l]) => l.includes(ONLY))) errors += run(label, kinds).errors;
console.log("\nPrivate goals, met / dealt (all tables; honest tables):", Object.entries(goalStats).map(([k, v]) => `${k} ${Math.round((100 * v.met) / v.dealt)}%; ${v.hd ? Math.round((100 * v.hm) / v.hd) : "-"}%`).join(" · "));
console.log("Seats, average points and safe-win rate:", Object.entries(seatStats).map(([k, v]) => `${k} ${(v.points / v.n).toFixed(2)} (${Math.round((100 * v.safe) / v.n)}%)`).join(", "));
if (errors) { console.log(`\n${errors} games broke.`); process.exit(1); }
console.log("\nNo game broke.");

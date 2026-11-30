// Play The Race on the world stage with no screen, many times over, to check that it never breaks and to see how the
// treaty plays. Run it from this folder: `node sim.mjs` (or `node sim.mjs 2000` for more games).
// Each seat is played by a simple strategy: a cooperator keeps every treaty, a racer never signs one, a traitor signs
// and then builds in secret, and a random player does anything legal.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { CN_LABS, GATE_COST, US_LABS } from "./data.mjs";
import { canStep, gateCost, isLegal, legal, newGame, odds, ownedKeys, play } from "./engine.mjs";
import { buildWorld } from "./world.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const world = buildWorld(JSON.parse(readFileSync(path.join(here, "../../../public/database/world.json"), "utf8")));
const GAMES = Number(process.argv[2] || 400);
const ONLY = process.argv[3] || ""; // run only the lines whose label contains this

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
  const cooperator = kind === "coop", traitor = kind === "traitor", racer = kind === "racer";
  if (g.vote && !g.vote.done && !g.vote.covered) return find(acts, "vote", { yes: !racer });
  if (g.queue.length) return find(acts, "card", { accept: racer && g.doom < 5 }) || acts[0];
  if (g.campaign) return find(acts, "campaign", { back: !cooperator && pl.capital >= 3 }) || find(acts, "campaign", { back: false });
  if (g.phase === "gate") {
    const reach = pl.ring === 2 ? (racer ? 0.2 : traitor ? 0.3 : 0.45) : racer ? 0 : traitor ? 0.2 : g.doom >= 6 ? 0 : 0.3;
    const toCenter = [0, 1, 2].filter((r) => r >= pl.ring).reduce((sum, r) => sum + Math.max(1, GATE_COST[r] - (g.seats[p].power === "efficient" ? 1 : 0)), 0);
    const sprint = pl.compute + pl.hidden >= toCenter;
    const go = canStep(g, p) && odds(pl) >= reach && (!g.treaty || (traitor && sprint));
    return find(acts, go ? "step" : "stay") || find(acts, "stay");
  }
  if (g.phase !== "act") return acts[0];
  // Act: one useful thing at a time, then end the turn.
  if (traitor && find(acts, "secret")) return find(acts, "secret");
  if (cooperator && g.treaty && g.lastNight > 0 && pl.capital >= 5 && !g.usedInspect && rng() < 0.5) {
    const t = acts.filter((a) => a.type === "inspect");
    if (t.length) return t[Math.floor(rng() * t.length)];
  }
  const wantSafe = racer ? (pl.ring >= 2 && odds(pl) < 0.35) : odds(pl) < (cooperator ? 0.75 : 0.5);
  if (find(acts, "safety") && wantSafe && (g.treaty || pl.compute >= 2 + (cooperator ? 0 : 3))) return find(acts, "safety");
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

function run(label, kinds, count = kinds.length) {
  const out = { win: 0, doom: 0, takeover: 0, war: 0, shared: 0 }, score = {}, n = {}, seatWins = {};
  let rounds = 0, turns = 0, maxRounds = 0, errors = 0, treaties = 0, broken = 0, caught = 0, furthest = 0, compute = 0;
  for (let i = 0; i < GAMES; i++) {
    const seed = 1000 * label.length + i;
    const rng = mulberry(seed + 7);
    const pick = (list, k) => [...list].sort(() => rng() - 0.5).slice(0, k);
    const setup = { count, labs: pick(US_LABS, 2), cnLab: pick(CN_LABS, 1)[0] };
    const shift = i % count; // rotate who plays which strategy
    const seatKinds = kinds.map((_, s) => kinds[(s + shift) % count]);
    try {
      const { g, turns: t } = playOne(seatKinds, seed, setup);
      furthest += Math.max(...g.players.map((x) => x.ring)); compute += g.players.reduce((a, x) => a + x.compute, 0) / count;
      out[g.ended.kind]++; rounds += g.round; turns += t; maxRounds = Math.max(maxRounds, g.round);
      if (g.ended.kind === "win") { const s = g.seats[g.ended.winner].key; seatWins[s] = (seatWins[s] || 0) + 1; }
      g.ended.scores.forEach(({ p, total }) => { const k = seatKinds[p]; score[k] = (score[k] || 0) + total; n[k] = (n[k] || 0) + 1; });
      treaties += g.stats.treaties; broken += g.stats.broken; caught += g.stats.caught;
    } catch (err) {
      errors++;
      if (errors <= 3) console.log(`  ERROR in ${label}, seed ${seed}: ${err.stack.split("\n").slice(0, 3).join(" | ")}`);
    }
  }
  const pct = (x) => `${Math.round((100 * x) / GAMES)}%`;
  const avg = Object.fromEntries(Object.keys(score).map((k) => [k, (score[k] / n[k]).toFixed(2)]));
  console.log(`${label.padEnd(26)} safe win ${pct(out.win).padStart(4)} · unsafe ${pct(out.doom).padStart(4)} · takeover ${pct(out.takeover).padStart(4)} · war ${pct(out.war).padStart(4)} · shared ${pct(out.shared).padStart(4)} | rounds ${(rounds / GAMES).toFixed(1)} (max ${maxRounds}), turns ${(turns / GAMES).toFixed(0)} | treaties ${(treaties / GAMES).toFixed(2)}, broken ${(broken / GAMES).toFixed(2)}, caught ${(caught / GAMES).toFixed(2)} | furthest ${(furthest / GAMES).toFixed(1)}, compute ${(compute / GAMES).toFixed(1)} | score ${JSON.stringify(avg)}${errors ? ` | ERRORS ${errors}` : ""}`);
  return { out, avg, seatWins, errors };
}

console.log(`${GAMES} games per line\n`);
const C = "coop", R = "racer", T = "traitor", X = "random";
let errors = 0;
const lines = [
  ["5 random", [X, X, X, X, X]],
  ["4 random", [X, X, X, X]],
  ["3 random", [X, X, X]],
  ["5 cooperators", [C, C, C, C, C]],
  ["5 racers", [R, R, R, R, R]],
  ["5 traitors", [T, T, T, T, T]],
  ["4 coop + 1 traitor", [T, C, C, C, C]],
  ["4 coop + 1 racer", [R, C, C, C, C]],
  ["3 coop + 2 traitors", [T, C, T, C, C]],
  ["2 coop + 3 traitors", [T, C, T, C, T]],
  ["mixed (2C 1T 1R 1X)", [C, T, R, C, X]],
  ["3p: 3 cooperators", [C, C, C]],
  ["3p: 2 coop + 1 traitor", [T, C, C]],
  ["3p: 1 coop + 2 traitors", [T, C, T]],
  ["3p: 3 traitors", [T, T, T]],
  ["3p: 2 coop + 1 racer", [R, C, C]],
  ["4p: 3 coop + 1 traitor", [T, C, C, C]],
  ["4p: 4 cooperators", [C, C, C, C]],
];
const wins = {};
for (const [label, kinds] of lines.filter(([l]) => l.includes(ONLY))) {
  const r = run(label, kinds);
  errors += r.errors;
  Object.entries(r.seatWins).forEach(([k, v]) => { wins[k] = (wins[k] || 0) + v; });
}
console.log("\nSafe wins by player, across every line:", JSON.stringify(wins));
if (errors) { console.log(`\n${errors} games broke.`); process.exit(1); }
console.log("\nNo game broke.");

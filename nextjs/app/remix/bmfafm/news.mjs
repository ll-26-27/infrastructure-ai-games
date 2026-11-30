// The front page after every round, from the CNA game's yearly front page: what happened at the table, told as news.
// The labs and governments are real; every person named in the paper is made up.

import { RING_NAMES, TAKEOVER, TREATY_ROUNDS } from "./data.mjs";

const FIRST = ["Chip", "Ada", "Max", "Nova", "Rex", "Lumen", "Vera", "Byron", "Pixel", "Juno", "Otto", "Echo", "Tess", "Moss", "Ivy", "Cosmo"];
const LAST = ["Gigaflop", "Overfit", "Backprop", "Gradient", "Kilowatt", "Latency", "Bitwise", "Cache", "Tokenski", "Hashwell", "Byteman", "Parameter", "Petaflop", "Dropout", "Softmax", "Loopwell"];
const SPIES = ["Agent Velvet Teapot", "Agent Silent Mango", "Agent Grey Heron", "Agent Paper Lantern", "Agent Copper Sparrow", "Agent Quiet Walrus", "Agent Biscuit", "Agent Midnight Pretzel", "Agent Lemon Drizzle", "Agent Houseplant"];
const CREWS = ["the Midnight Kettle Collective", "Cozy Raccoon", "the Byte Hornets", "Error 418", "the Sleepless Pigeons", "the Semicolon Syndicate", "Packet Goblin"];
const ROBOTS = ["the Mosquito-7 drone swarm", "the Autonomous Tin Soldier battalion", "the Hornet-X loitering drones", "the Spider-class ground robots"];

const any = (list) => list[Math.floor(Math.random() * list.length)];
const cap = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : "");
const poss = (n) => (n.endsWith("s") ? `${n}'` : `${n}'s`);
const ringName = (ring) => RING_NAMES[ring].split(":")[0].toLowerCase();

// Each player keeps the same made-up spokesperson all game.
export function castOf(g, p) {
  const seat = g.seats[p];
  const who = `${FIRST[(p * 5 + 3) % FIRST.length]} ${LAST[(p * 7 + 2) % LAST.length]}`;
  const lead = seat.role === "lab" ? `spokesperson ${who}` : seat.system === "authoritarian" ? `the minister ${who}` : `the secretary ${who}`;
  return { lead, general: `General ${LAST[(p * 3 + 9) % LAST.length]}` };
}

const INCIDENT = {
  deal: (n, c, e) => (e.accept ? `${n} takes a deal offered by the AI itself. "It seemed very reasonable," says ${c.lead}.` : `The AI offers ${n} a deal. ${cap(c.lead)} says no, for now.`),
  breakthrough: (n) => `${n} announces a safety breakthrough. The paper is 400 pages long and the demo works.`,
};

const WILD = {
  subsidy: (n) => `A giant chips subsidy lands at ${n}.`,
  summit: (n, c) => `${cap(c.lead)} calls a peace summit. Everyone shakes hands; nobody unplugs anything.`,
  breakthrough: (n) => `${n} announces a research breakthrough. Rivals ask to see the code.`,
  defector: (n) => `A star researcher joins ${n}, with a suitcase and some ideas about safety.`,
  fab: (n) => `A new chip fab opens for ${n}. Someone cuts the ribbon with a wafer.`,
  shortage: (n) => `A chip shortage hits everyone except ${n}, which seems to have bought them all last year.`,
  leak: (n, c) => `${poss(n)} model weights turn up on a public forum. ${cap(c.lead)}: "We are looking into it."`,
  drought: (n) => `A drought leaves ${poss(n)} data centres short of cooling water.`,
  outage: (n) => `A national outage takes down ${poss(n)} networks. Nobody can find the backup password.`,
  quake: (n) => `An earthquake in Taiwan cuts ${poss(n)} chip supply.`,
  lawsuit: (n) => `${n} is sued by every author, artist and newspaper at once.`,
  export: (n, c) => `Export controls cut ${n} off from the newest chips. ${cap(c.lead)} calls it "a learning opportunity".`,
};

// events: what happened since the last front page. round: the round just played. g: the game after it.
export function writeNews(g, events, round) {
  const stories = [];
  const brief = [];
  const add = (weight, kicker, title, body, tone = "") => stories.push({ weight, kicker, title: cap(title), body: cap(body), tone });
  const N = g.seats.length;
  const named = (p) => (g.seats[p].key === "us" ? "the United States" : g.seats[p].name);

  for (const e of events) {
    const n = e.who !== undefined ? named(e.who) : "";
    const c = e.who !== undefined ? castOf(g, e.who) : null;
    const tn = e.target !== undefined ? named(e.target) : "";
    const tc = e.target !== undefined ? castOf(g, e.target) : null;
    if (e.type === "buy") brief.push(e.site === "open land" ? `${cap(n)} buys open land for a data centre.` : `${cap(n)} contracts the compute at ${e.site}.`);
    if (e.type === "safety") brief.push(`${cap(n)} spends compute on safety. Its odds at the centre improve.`);
    if (e.type === "power") brief.push(e.text);
    if (e.type === "stunned") brief.push(`${cap(n)} spends the round picking up the pieces.`);
    if (e.type === "incident") {
      if (INCIDENT[e.effect]) brief.push(cap(INCIDENT[e.effect](n, c, e)));
      else add(3, "Breakdown", e.title, `The trouble lands on ${n}.`, "bad");
    }
    if (e.type === "cascade") add(6, "Normal accidents", `Failure spreads to ${e.sites.join(" and ")}`, "One site goes dark and the trouble runs down the wires to the sites coupled to it.", "bad");
    if (e.type === "campaign") add(5, "Local news", `Town stops ${poss(tn)} data centre`, `A campaign backed by ${n} wins over the public, and the building site at ${e.site} falls silent.`, "attack");
    if (e.type === "step") add(5 + e.ring, "The race", `${n} enters the ${ringName(e.ring)}`, `${cap(n)} pays the gate and steps inward, one ring closer to superintelligence. Its bag now holds ${e.black} black tokens.`, "bad");
    if (e.type === "ai") add(8, "The AI", `The AI moves to the ${ringName(e.ring)}`, `With the doom track at ${e.doom}, the AI moves inward. Nobody is quite sure who let it.`, "bad");
    if (e.type === "night") add(7, "Mystery", "The doom track rises in the night", `It went up ${e.n} while everyone was keeping the treaty. Every capital denies everything.`, "bad");
    if (e.type === "treaty") add(9, "Summit", "Pause treaty signed", `Every player signs. Compute is capped, safety is cheap, and nobody may step inward. If it holds ${g.rules?.treatyRounds ?? TREATY_ROUNDS} rounds, everyone shares the win.`, "good");
    if (e.type === "novote") add(4, "Summit", "Summit ends without a treaty", `The vote fails, ${e.no} to ${e.of - e.no}. The race goes on.`, "");
    if (e.type === "broke") add(10, "Treaty", `${cap(n)} breaks the treaty`, `${cap(c.lead)} says the treaty "no longer reflects reality". ${e.found.length ? `Then the stockpiles come out: ${e.found.join(", ")}.` : "Nobody else had anything hidden."}`, "bad");
    if (e.type === "inspect") {
      if (e.result === "caught") add(9, "Inspection", `${cap(tn)} caught building in secret`, `Inspectors sent by ${n} find what ${tc.lead} swore was not there.`, "attack");
      else if (e.result === "clean") add(4, "Inspection", `Inspectors find nothing at ${tn}`, `${cap(tc.lead)} demands an apology from ${n}, and gets paid.`, "fail");
      else add(5, "Inspection", `${cap(tn)} turns the inspectors away`, `Inspectors from ${n} wait at a locked gate. What is behind it, nobody can say.`, "");
    }
    if (e.type === "wild") add(e.good ? 3 : 4, e.good ? "Good news" : "Bad news", e.good ? `Lucky break for ${n}` : `Bad luck for ${n}`, WILD[e.wild]?.(n, c) || "", e.good ? "good" : "bad");
    if (e.type === "hack") {
      const crew = any(CREWS);
      if (e.ok) add(6, "Cyber", `${tn} hacked`, `Hackers calling themselves ${crew}, widely believed to work for ${n}, break into ${poss(tn)} networks.`, "attack");
      else add(4, "Cyber", `${n} caught hacking`, `${crew} tries to break into ${poss(tn)} networks and leaves a trail straight back to ${n}.`, "fail");
    }
    if (e.type === "spies") {
      const spy = any(SPIES);
      if (e.ok) add(4, "Espionage", `Secrets slip out of ${tn}`, `${spy}, working for ${n}, leaves ${poss(tn)} offices with a laptop that is not theirs.`, "attack");
      else add(5, "Espionage", `${spy} caught at ${tn}`, `${poss(n)} spy is arrested with a fake moustache and a USB stick.`, "fail");
    }
    if (e.type === "strike") {
      if (e.ok) add(8, "War", `${n} strikes ${tn}`, `${c.general} orders a strike on a data centre belonging to ${tn}. It goes dark. The world holds its breath.`, "attack");
      else add(6, "War", `${poss(n)} strike on ${tn} fails`, `${c.general} attacks ${tn} and is beaten back. The world gets tenser anyway.`, "fail");
    }
    if (e.type === "laws") {
      const bots = any(ROBOTS);
      if (e.ok) add(9, "Killer robots", `Machines fight ${poss(n)} war`, `${cap(n)} sends ${bots} against ${tn}. No human pulls the trigger.`, "attack");
      else add(7, "Killer robots", `${poss(n)} killer robots misfire`, `${cap(bots)}, sent by ${n} against ${tn}, go the wrong way. Nobody is sure who they were aiming at, which is the problem.`, "fail");
    }
    if (e.type === "end") add(20, e.lose ? "The end" : e.time ? "The end of the game" : "Victory", e.title, e.text, e.lose ? "out" : e.time ? "" : "good");
  }

  const over = events.some((e) => e.type === "end");
  // What raised the doom track this round, cause by cause.
  const rises = (g.doomTrail || []).filter((d) => d.round === round).reverse();
  if (rises.length) {
    const total = rises.reduce((sum, d) => sum + d.n, 0);
    const causes = Object.entries(rises.reduce((m, d) => ({ ...m, [d.why]: (m[d.why] || 0) + d.n }), {})).map(([why, n]) => (n > 1 && !/\d/.test(why) ? `${why} (${n})` : why));
    add(total >= 3 ? 7 : 3, "The doom track", `Doom rises ${total} to ${rises[rises.length - 1].doom}`, `What raised it: ${causes.join("; ")}.`, "bad");
  }
  if (g.tension >= 7 && !over) add(6, "World", "The world on edge", `World tension stands at ${g.tension}. At 10, it is war.`, "bad");
  if (g.doom >= 9 && !over) add(6, "World", "Scientists sound the alarm", `The doom track stands at ${g.doom}. At ${TAKEOVER}, the AI takes over.`, "bad");
  if (g.treaty && !over) brief.unshift(`The treaty has held ${g.treaty.rounds} of ${g.rules?.treatyRounds ?? TREATY_ROUNDS} rounds.`);

  stories.sort((a, b) => b.weight - a.weight);
  const quiet = { kicker: "A quiet round", title: "Everyone builds, nobody shoots", body: "Players spent the round on data centres, compute and safety. Analysts expect it not to last.", tone: "" };
  const [lead = quiet, ...rest] = stories;
  return { paper: "The Daily Compute", edition: round, lead, stories: rest.slice(0, 4), brief: brief.filter(Boolean).slice(0, 6), players: N };
}

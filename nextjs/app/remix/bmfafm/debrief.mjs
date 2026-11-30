// The ending, written from this game's own record: what happened and why, the treaty's story in order, questions for
// the table tied to the course, and where to go next. Plain functions, used by the laptop and the class screen.

import { TAKEOVER, WAR } from "./data.mjs";

const andList = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const nm = (g, p) => (g.seats[p]?.key === "us" ? "the United States" : g.seats[p]?.name);
const Nm = (g, p) => (g.seats[p]?.key === "us" ? "The United States" : g.seats[p]?.name);
const poss = (g, p) => (g.seats[p]?.key === "us" ? "the United States'" : `${g.seats[p]?.name}'s`);
const rounds = (xs) => andList([...new Set(xs)].sort((a, b) => a - b).map(String));

// What raised the doom track most, from the trail the game keeps.
function causes(g) {
  const by = {};
  for (const d of g.doomTrail || []) {
    const why = /in the night/.test(d.why) ? "rises in the night" : /grew on its own/.test(d.why) ? "the AI growing on its own" : /stepped inward/.test(d.why) ? "players stepping inward" : /deal/.test(d.why) ? "the AI's deals" : "black tokens from incidents";
    by[why] = (by[why] || 0) + d.n;
  }
  return Object.entries(by).sort((a, b) => b[1] - a[1]);
}

export function whatHappened(g) {
  const { kind, winner, round } = g.ended;
  const h = g.history || [];
  const signed = h.filter((x) => x.type === "signed");
  const broke = h.filter((x) => x.type === "broke");
  const top = causes(g).slice(0, 2).map(([why, n]) => `${why} (${n})`);
  const lines = [];
  if (kind === "win") lines.push(`${Nm(g, winner)} reached the centre in round ${round} and drew white: it wins the race, and everything else.`);
  if (kind === "doom") lines.push(`${Nm(g, winner)} reached the centre in round ${round} and drew black. Nobody controls what it built, and everyone loses.`);
  const night = (g.doomTrail || []).filter((d) => /in the night/.test(d.why)).reduce((n, d) => n + d.n, 0);
  const last = (g.doomTrail || [])[0];
  if (kind === "takeover" && g.treaty) lines.push(`Everyone had signed, and the pause was still in force when the doom track reached ${TAKEOVER} in round ${round}. The last rise was ${last ? `+${last.n}, ${/in the night/.test(last.why) ? "in the night" : last.why}` : "in the night"}${night ? `; over the game the night added ${night} in all, from the labs outside the treaty or someone at this table who never owned up` : ""}.`);
  else if (kind === "takeover") lines.push(`The doom track reached ${TAKEOVER} in round ${round} before anyone reached the centre. Most of it came from ${andList(top)}.`);
  if (kind === "war") lines.push(`World tension reached ${WAR} in round ${round}: the covert ops tipped into world war.`);
  if (kind === "shared") lines.push(`The pause treaty signed in round ${signed.at(-1)?.round} held to the end of round ${round}, and everyone shares the win.`);
  if (kind === "time") lines.push(`The table called time, and the game ended with round ${round}. Nobody reached the centre; the doom track stood at ${g.doom} of ${TAKEOVER}, world tension at ${g.tension} of ${WAR}.`);
  if (kind !== "takeover" && top.length) lines.push(`The doom track rose most from ${andList(top)}.`);
  if (!signed.length) lines.push(h.some((x) => x.type === "summit") ? "Summits were called, but no treaty was ever signed." : "Nobody called a summit, so there was never a treaty to keep or break.");
  else if (broke.length) {
    const who = [...new Set(broke.map((b) => b.p))].map((p, i) => { const rs = broke.filter((b) => b.p === p).map((b) => b.round); return `${i ? nm(g, p) : Nm(g, p)} broke the treaty in round${rs.length > 1 ? "s" : ""} ${rounds(rs)}`; });
    lines.push(`${andList(who)}.`);
  }
  if (g.stats.cascades) lines.push(`Failures ran along the couplings ${g.stats.cascades} time${g.stats.cascades > 1 ? "s" : ""}.`);
  return lines;
}

// The treaty, told in order: who called the summits, the votes, who built in secret and when, who inspected whom.
export function treatyStory(g) {
  const out = [];
  for (const x of g.history || []) {
    const r = `Round ${x.round}`;
    if (x.type === "summit") out.push(`${r}: ${nm(g, x.p) ? `${nm(g, x.p)} calls a summit.` : "a summit is called."}`);
    if (x.type === "signed") out.push(`${r}: everyone signs the pause treaty.`);
    if (x.type === "secret") out.push(`${r}: ${nm(g, x.p)} builds in secret.`);
    if (x.type === "inspect") out.push(`${r}: ${nm(g, x.p)} sends inspectors to ${nm(g, x.t)}: ${{ caught: "caught building in secret", clean: "nothing found", refused: "turned away at the door" }[x.result]}.`);
    if (x.type === "broke") out.push(`${r}: ${nm(g, x.p)} breaks the treaty${x.found?.length ? `, and ${x.found.length > 1 ? `the hidden stockpiles of ${andList(x.found.map((i) => nm(g, i)))} come` : `${poss(g, x.found[0])} hidden stockpile comes`} out` : ""}.`);
    if (x.type === "lastcheck") out.push(`As the treaty ends, the last inspection ${x.found.length ? `finds ${andList(x.found.map((i) => nm(g, i)))} building in secret` : "finds nothing hidden"}.`);
    if (x.type === "decouple") out.push(`${r}: ${nm(g, x.p)} decouples ${x.site}.`);
  }
  return out;
}

// Two or three questions, each from a course record the game uses and something this table did.
export function questions(g) {
  const h = g.history || [], course = g.world.course || {}, qs = [];
  const c = (id) => course[id];
  const secret = h.filter((x) => x.type === "secret"), signed = h.filter((x) => x.type === "signed");
  const ops = h.filter((x) => x.type === "op" || x.type === "inspect");
  const night = (g.doomTrail || []).filter((d) => /in the night/.test(d.why)).reduce((n, d) => n + d.n, 0);
  if (signed.length && c("treaty") && g.ended.kind === "takeover" && g.treaty) {
    const cheats = [...new Set(secret.filter((x) => x.round >= signed.at(-1).round).map((x) => x.p))];
    qs.push({ q: `Everyone signed in round ${signed.at(-1).round}, and the AI took over anyway${night ? `, ${night} of it in the night` : ""}${cheats.length ? ` (and ${andList(cheats.map((p) => nm(g, p)))} built in secret)` : ""}. ${c("treaty").title}: a treaty is words, and the machines kept doing what they were built to do. What would have had to be in the treaty to stop it?`, ...c("treaty") });
  } else if (signed.length && c("treaty")) {
    const s = signed[0].round, cheats = [...new Set(secret.filter((x) => x.round >= s).map((x) => x.p))];
    const breakers = [...new Set(h.filter((x) => x.type === "broke").map((x) => x.p))];
    qs.push({ q: cheats.length
      ? `You signed in round ${s}, and ${andList(cheats.map((p) => nm(g, p)))} built in secret after. ${c("treaty").title}: if the data centres kept doing what they were built to do, what was the treaty for? What would a treaty need that this one lacked?`
      : breakers.length
      ? `You signed in round ${s}, and ${andList(breakers.map((p) => nm(g, p)))} broke the treaty. ${c("treaty").title}: a treaty is words; what would have made keeping it worth more than breaking it?`
      : g.ended.kind === "shared"
      ? `You signed in round ${s}, and nobody built in secret. ${c("treaty").title}: was it the words of the treaty that held, or the inspectors, or something else at the table?`
      : `You signed in round ${s}, and nobody built in secret. ${c("treaty").title}: what kept the table to the treaty: its words, the inspectors, or something else?`, ...c("treaty") });
  } else if (c("treaty")) {
    qs.push({ q: `Nobody signed a treaty this game. ${c("treaty").title}: what would have had to be true for you to sign, and what would have made you keep it?`, ...c("treaty") });
  }
  const dec = h.filter((x) => x.type === "decouple");
  if (g.stats.cascades && c("coupling")) {
    qs.push({ q: `${g.stats.cascades ? `A failure ran along the couplings ${g.stats.cascades} time${g.stats.cascades > 1 ? "s" : ""}` : "No failure ran along the couplings"}${dec.length ? `, and ${andList([...new Set(dec.map((x) => nm(g, x.p)))])} paid to decouple a site` : ", and nobody paid to decouple a site"}. ${c("coupling").title}: who should pay to loosen a coupling, the owner or everyone it would have hit?`, ...c("coupling") });
  }
  const k = g.ended.kind;
  if (k === "takeover" && g.treaty && c("center")) {
    qs.push({ q: `The AI took over while everyone had signed. ${c("center").title}: was anyone at this table still in control of the doom track, and when did that stop?`, ...c("center") });
  } else if ((k === "takeover" || k === "doom" || k === "win") && c("center")) {
    qs.push({ q: k === "takeover" ? `The AI took over while you were still racing. ${c("center").title}: at what point in this game did the race stop being anyone's choice?` : `${Nm(g, g.ended.winner)} reached the centre. ${c("center").title}: once it was there, who at this table could have changed what it did?`, ...c("center") });
  } else if (c("export") && ops.length) {
    qs.push({ q: `A democracy pays when a covert op fails and an autocracy can turn inspectors away. ${c("export").title}: did the same move mean something different in this game depending on who made it? Give an example from your table.`, ...c("export") });
  }
  return qs.slice(0, 3);
}

export const NEXT = [
  { href: "/race", title: "The Race, as the group made it" },
  { href: "/remix/cna", title: "The CNA game, combined" },
  { href: "/remix/break-the-datacentre", title: "Break the data centre" },
  { href: "/normal-accidents", title: "Normal Accidents" },
];

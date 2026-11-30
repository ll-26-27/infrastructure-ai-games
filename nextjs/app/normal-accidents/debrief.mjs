// The debrief, written from the game's own record: what happened and why, questions for the table tied to course
// records, and what each group's piece did in this game. Plain functions, shared by the laptop and the class screen.

import { BAG_START, GROWTH, buildOf, supportOf } from "./rules.mjs";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const blackIn = (r) => r.unexpected.filter((u) => u.token === "fault").length + (r.proposal?.status === "approved" && r.proposal.outcome === "fault" ? 1 : 0);
const travelled = (r) => r.cards.flatMap((c) => c.lines).filter((l) => (l.cascade || l.sideways) && !l.cut && !l.device && !l.oldLayer).length
  + r.unexpected.flatMap((u) => u.lines || []).length;

// What happened and why: two or three sentences from this game.
export function storyOf(game, label) {
  const h = game.history;
  if (!h.length) return [];
  const worst = h.reduce((a, r) => (r.down.length >= a.down.length ? r : a), h[0]);
  const last = h.at(-1);
  const out = [];
  if (game.called) out.push(`Time was called in round ${game.called.round + 1} of ${game.called.of}, so the last marble was drawn then.`);
  if (game.over === "lost" && !game.finalToken) {
    out.push(`It broke in round ${last.round + 1}, the week of "${last.front.headline}": ${plural(last.down.length, "part")} down at the end of it (${last.down.map(label).join(", ") || "none"}), and ${plural(travelled(last), "failure")} travelled along couplings that round.`);
  } else if (worst.down.length) {
    out.push(`The closest call was round ${worst.round + 1}, the week of "${worst.front.headline}", with ${plural(worst.down.length, "part")} down at once.`);
  } else out.push("No part was down at the end of any round.");
  const devices = Object.keys(game.devices || {}).length;
  const added = [game.grown && `the system grew ${plural(game.grown, "new coupling")}`, devices && `you added ${plural(devices, "safety device")}`].filter(Boolean);
  out.push(added.length || game.bag.fault !== BAG_START.fault ? `The bag started with ${BAG_START.fault} black marbles and ended with ${game.bag.fault}: ${added.join(" and ") || "the agent wired in a new coupling"}, and each new part put a black marble in.` : `The bag started and ended with ${BAG_START.fault} black marbles: nothing new was wired in, so the faults were the ones built in from the start.`);
  if (game.finalToken) out.push(game.finalToken === "fault" ? `At the end, one marble out of ${game.bag.clear + game.bag.fault} decided it, and it was black.` : `At the end, one marble out of ${game.bag.clear + game.bag.fault} decided it, and it was white.`);
  return out;
}

// Questions for the table, each tied to one course record and to something this table did. At most three.
export function questionsOf(game, lensName, label) {
  const h = game.history;
  const s = game.stats;
  const qs = [];
  const add = (id, text) => { if (qs.length < 3 && !qs.some((q) => q.id === id)) qs.push({ id, text }); };
  const blamedRound = h.find((r) => r.proposal?.status === "approved" && r.proposal.outcome === "fault");
  if (blamedRound) add("moral-crumple-zone", `The ${lensName(blamedRound.operator)} seat was blamed in round ${blamedRound.round + 1}, for a proposal the whole table voted on. Was it that seat's mistake, or the system's?`);
  const signed = h.filter((r) => r.vote === "signed");
  const held = h.filter((r) => r.vote === "failed");
  if (held.length) {
    const r = held[0];
    const grew = r.growth.find((l) => l.grew)?.grew;
    add("autonomous-technology", `In round ${r.round + 1} someone held out at the summit for two extra actions${grew ? `, and the system grew a new coupling (${label(grew.from)} → ${label(grew.to)})` : ""}. Who decided the system would grow: the holdout, or the system?`);
  } else if (signed.length) add("complexity-and-coupling", `You signed ${plural(signed.length, "treaty", "treaties")}. A treaty stops a coupling being added, but takes none away. Perrow would ask what a pause does to a system that is already tightly coupled.`);
  if (s.approved >= 3) add("approval-fatigue", `You approved ${s.approved} of the agent's ${s.approved + s.stopped} proposals${s.wentWrong ? `, and ${s.wentWrong === 1 ? "one" : s.wentWrong} went wrong` : ""}. By the last one, was approving still a decision?`);
  if (s.devicesFailed) add("complexity-and-coupling", `${plural(s.devicesFailed, "safety device")} failed when ${s.devicesFailed === 1 ? "it was" : "they were"} needed. Is a safety device a fix, or one more part that can fail?`);
  if (game.harm >= 8) add("slow-violence", `The users bore ${game.harm} slow harm, and none of it was a crash. Who at the table noticed it as it piled up?`);
  add("visible-upon-breakdown", "Which part of the system did you only notice once it broke? Name one in the real world you'd never think about until it fails.");
  if (s.cut + s.unexpected) add("complexity-and-coupling", `Central control cut ${plural(s.cut, "failure")} travelling along couplings, and ${plural(s.unexpected, "black marble")} came as ${s.unexpected === 1 ? "a hit" : "hits"} nobody had planned for, which central control handles worst. Perrow says a system both complex and tightly coupled can't have both: would operators free to improvise have done better?`);
  add("autonomous-technology", "The system was asked for more speed as the weeks went on, whatever you did, and grew when it fell short. Who was asking? Nobody at the table decided it.");
  return qs;
}

// What each group's piece did in this game.
export function piecesOf(game) {
  const h = game.history;
  const blacks = h.map((r) => [r.round + 1, blackIn(r)]).filter(([, n]) => n);
  const fronts = h.length;
  const blamed = h.filter((r) => r.front.blamed).length;
  const summits = h.filter((r) => r.vote);
  const support = h.filter((r) => r.support != null);
  const low = support.length ? support.reduce((a, r) => (r.support < a.support ? r : a), support[0]) : null;
  return [
    { game: "The CNA game", piece: "the front page and the vote on three", href: "/cna-game", text: `${plural(fronts, "front page")}, ${blamed ? `with an operator blamed on ${blamed}` : fronts === 1 ? "with no operator blamed" : "and no operator blamed on any of them"}; ${game.stats.approved + game.stats.stopped ? `everyone voting at once on ${plural(game.stats.approved + game.stats.stopped, "proposal")}` : "the agent never got to propose anything"}.` },
    { game: "The Race", piece: "the bag and the summit", href: "/race", text: `${blacks.length ? `${plural(blacks.reduce((n, [, b]) => n + b, 0), "black marble")} drawn (${blacks.map(([r, n]) => `${n} in round ${r}`).join(", ")})` : "no black marble drawn during play"}${game.finalToken ? `, and a ${game.finalToken === "fault" ? "black" : "white"} one last` : ""}; ${summits.length ? `${plural(summits.length, "summit")}, ${summits.filter((r) => r.vote === "signed").length} signed` : "no summit reached"}.` },
    { game: "Break the data centre", piece: "the build against public support", href: "/remix/break-the-datacentre", text: low ? `the build reached ${buildOf(game)}% (${game.grown} of ${GROWTH.length} new couplings), and public support was lowest in round ${low.round + 1}, at ${low.support}%${supportOf(game) <= 0 ? ", where it ran out" : ""}.` : "time ran out before the build and public support came into play." },
  ];
}

export const NEXT_GAMES = [
  { title: "CNA game, combined", href: "/remix/cna" },
  { title: "The Race, combined", href: "/remix/bmfafm" },
  { title: "Break the data centre", href: "/remix/break-the-datacentre" },
  { title: "the CNA game, as the group made it", href: "/cna-game" },
  { title: "The Race, as the group made it", href: "/race" },
];


// The debrief at the end of a game: what happened and why, told from this game's own record; two or three questions,
// each tied to an idea from the course that the game acted out and to something this table did; and where to go next.
// The laptop and the class screen both show it.

import { TENSION_COOLS, odds } from "./engine.mjs";

const THE = new Set(["United States", "United Kingdom", "European Union", "UAE"]);
// A country's name as a sentence says it: "the United States", or "The United States" at the start.
const the = (name) => (THE.has(name) ? `the ${name}` : name);
const The = (name) => (THE.has(name) ? `The ${name}` : name);
const poss = (name) => (name.endsWith("s") ? `${name}'` : `${name}'s`);
export const listThe = (names) => { const t = list(names.map(the)); return t.charAt(0).toUpperCase() + t.slice(1); };
const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const ATTACKS = ["hack", "attack", "laws", "assassinate", "spies", "ceo"];

// Everything the table did, counted from the record of every year.
export function tally(game) {
  const name = (id) => game.players.find((p) => p.id === id)?.name || id;
  const all = game.history.flatMap((h) => h.events.map((e) => ({ ...e, year: h.year })));
  const count = (pred) => all.filter(pred).length;
  const by = (pred) => {
    const m = {};
    for (const e of all.filter(pred)) m[e.who] = (m[e.who] || 0) + 1;
    return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, name: name(id), n }));
  };
  const calls = all.filter((e) => e.type === "called");
  const votes = all.filter((e) => e.type === "vote");
  return {
    name, all,
    attackers: by((e) => ATTACKS.includes(e.type)),
    attacks: count((e) => ATTACKS.includes(e.type)),
    cascades: all.filter((e) => e.type === "cascade"),
    real: count((e) => e.type === "wild" && e.real),
    deals: all.filter((e) => e.type === "deal"),
    protests: count((e) => e.type === "protest"),
    caught: all.filter((e) => e.type === "inspect" && e.ok),
    breaks: all.filter((e) => e.type === "break"),
    calls, votes,
    draws: all.filter((e) => e.type === "draw"),
    outs: all.filter((e) => e.type === "out"),
    stunned: by((e) => e.type === "stunned"),
  };
}

// Countries at or near the centre when time ran out without anyone switching on: what each one's bag held.
const NEAR = 90;
export function nearCentre(game) {
  const e = game.ended;
  if (!e || e.kind === "all-lose" || tally(game).draws.length) return [];
  return game.players.filter((p) => !p.out && p.bars.ai >= NEAR).sort((a, b) => b.bars.ai - a.bars.ai);
}
const inTen = (p) => Math.round(10 * (1 - odds(p)));
const nearLine = (p) => `${The(p.name)} stood at ${p.bars.ai >= 100 ? "100" : p.bars.ai} with ${p.bag.white} white and ${p.bag.black} black: had it switched on, the odds were ${inTen(p)} in 10 that everyone lost`;

// What happened and why: two or three sentences from this game's record.
export function whatHappened(game) {
  const t = tally(game);
  const e = game.ended;
  const years = game.history.length;
  const lines = [];
  const near = nearCentre(game);
  const decisive = t.draws.find((d) => !d.safe && d.year === game.history.at(-1).year) || t.draws.at(-1);
  if (near.length) lines.push(`Time ran out with nobody switching on, though the race was at the door. ${near.slice(0, 3).map(nearLine).join(". ")}.`);
  if (e?.title === "AI fails completely.") {
    const left = game.players.filter((p) => !p.out);
    const avg = Math.round(left.reduce((n, p) => n + p.bars.econ, 0) / left.length);
    const low = [...left].sort((a, b) => a.bars.econ - b.bars.econ)[0];
    lines.push(`The race costs every country 3 economy a year. By ${game.history.at(-1).year} the countries still standing averaged ${avg} economy, below the 15 that keeps the money coming, and they gave out together; ${the(low.name)} was lowest, at ${low.bars.econ}.`);
  }
  if (e?.title === "World war.") lines.push(`World tension started at ${game.history[0].worldBefore.tension} and reached 100 in ${game.history.at(-1).year}: the moves the table made raised it faster than the ${TENSION_COOLS} it eases each year.`);
  const draw = decisive;
  if (draw) {
    const p = game.players.find((q) => q.id === draw.who);
    lines.push(`${The(p.name)} switched superintelligence on in ${draw.year}, with ${draw.white} safe and ${draw.black} doom tokens in its bag: black ${Math.round((100 * draw.black) / (draw.white + draw.black))} times in 100, and it drew ${draw.safe ? "white" : "black"}.`);
  }
  if (t.votes.length) {
    const passed = t.votes.filter((v) => v.passed);
    const callers = listThe([...new Set(t.calls.flatMap((c) => c.who))].map(t.name));
    const broke = t.breaks[0];
    if (passed.length) lines.push(`${callers || "Someone"} called for a pause, and in ${passed[0].year} every country voted yes${broke ? `, until ${the(t.name(broke.who))} broke it openly ${broke.year === passed[0].year ? "the same year" : `in ${broke.year}`}` : ""}${t.caught.some((c) => c.cheat) ? `; ${list(t.caught.filter((c) => c.cheat).map((c) => t.name(c.target)))} ${t.caught.filter((c) => c.cheat).length > 1 ? "were" : "was"} caught building in secret` : ""}.`);
    else lines.push(`${callers || "Someone"} called for a pause, and ${list([...new Set(t.votes.flatMap((v) => v.no))].map(t.name))} voted no.`);
  }
  if (t.attacks) {
    const top = t.attackers[0];
    const who = top.n > 1 ? `; ${the(top.name)} made ${top.n} of them` : t.attacks === 1 ? `, by ${the(top.name)}` : ", each from a different country";
    lines.push(`There ${t.attacks === 1 ? "was 1 covert operation or attack" : `were ${t.attacks} covert operations and attacks`} in ${years} ${years === 1 ? "year" : "years"}${who}.${t.stunned.length ? ` ${listThe(t.stunned.map((s) => s.name))} lost ${t.stunned.reduce((n, s) => n + s.n, 0) > 1 ? "turns" : "a turn"} to ${t.attacks === 1 ? "it" : "them"}.` : ""}`);
  }
  if (t.cascades.length && lines.length < 3) lines.push(t.cascades.length === 1 ? `A failure ran along ${t.cascades[0].what} from ${the(t.name(t.cascades[0].who))} in ${t.cascades[0].year}.` : `Failures ran along couplings ${t.cascades.length} times, most often from ${the(t.name(mostCommon(t.cascades.map((c) => c.who))))}.`);
  if (t.outs.length && lines.length < 3) lines.push(`${listThe(t.outs.map((o) => t.name(o.who)))} ${t.outs.length > 1 ? "were" : "was"} knocked out.`);
  if (!lines.length) lines.push(`Nobody attacked, nobody called a pause, and nobody switched on: ${years} quiet ${years === 1 ? "year" : "years"}.`);
  return lines.slice(0, 3);
}
const mostCommon = (ids) => Object.entries(ids.reduce((m, id) => ({ ...m, [id]: (m[id] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])[0]?.[0];

// Questions for the table, each tied to an idea from the course (`course` holds the course records by id) and to
// something this table did. At most three, the most specific first.
export function questions(game, course = {}) {
  const t = tally(game);
  const q = [];
  const asked = new Set();
  const ask = (id, text) => { if (q.length >= 3 || asked.has(id + text.slice(0, 20))) return; asked.add(id + text.slice(0, 20)); q.push({ text, idea: course[id] ? { title: course[id].title, href: course[id].href } : null }); };
  const near = nearCentre(game);
  if (game.ended?.title === "AI fails completely.") ask("complexity-and-coupling", "Every economy gave out in the same year, not one at a time. Perrow calls that tight coupling: what in this game tied every country's money to the same race, and who could have stepped off it?");
  if (near.length) ask("autonomous-technology", `${listThe(near.map((p) => p.name))} ${near.length > 1 ? "were" : "was"} at or near 100 when time ran out, and nobody switched on. Was that restraint, or only the clock? In a real race, who would have stopped them?`);
  const draw = t.draws.find((d) => !d.safe && d.year === game.history.at(-1).year) || t.draws.at(-1);
  if (draw) ask("autonomous-technology", `${The(t.name(draw.who))} switched on with a bag that drew black ${Math.round((100 * draw.black) / (draw.white + draw.black))} times in 100. Winner asks whether technology can drift out of anyone's control: at what point in this game did the race stop being anyone's decision?`);
  if (t.votes.length) {
    const no = [...new Set(t.votes.flatMap((v) => v.no))].map(t.name);
    const standing = game.players.filter((p) => !p.out);
    const worst = [...standing].sort((a, b) => odds(a) - odds(b))[0];
    ask("pause-vote", `${no.length ? `${list(no)} voted no to the pause.` : "Every country voted for the pause."} At the end, ${worst ? `${poss(worst.name)} bag drew black ${Math.round(100 * (1 - odds(worst)))} times in 100` : "the bags were open"}. Would you have voted differently if you had seen every bag?`);
  }
  if (t.cascades.length) ask("complexity-and-coupling", `A failure ran along ${t.cascades[0].what} from ${the(t.name(t.cascades[0].who))} in ${t.cascades[0].year}. Perrow would ask whether that coupling had any slack in it. Who paid for it, and who could have loosened it?`);
  if (t.cascades.some((c) => c.who === "ke")) ask("invisible-work", "Kenya's data labelling only showed up in the game when it stopped. Whose work did this game leave out altogether?");
  if (t.real) ask("visible-upon-breakdown", `${t.real === 1 ? "A real breakdown came back as a wildcard" : `Real breakdowns came back ${t.real} times as wildcards`}. Star says infrastructure becomes visible when it breaks: ${t.real === 1 ? "had you heard of it before today?" : "which of them had you never heard of before today?"}`);
  if (t.deals.length) {
    const n = t.deals.length, k = t.deals.filter((d) => d.ok).length;
    const taken = n === 1 ? (k ? "it was taken" : "it was refused") : k === 0 ? "none was taken" : k === n ? "all were taken" : `${k} ${k === 1 ? "was" : "were"} taken`;
    ask("today-human-in-the-loop", `The AI offered ${n === 1 ? "a deal" : `${n} deals`}, and ${taken}. When a person approves what the AI proposes, who decided?`);
  }
  if (t.protests) ask("infrastructure-space", `There ${t.protests === 1 ? "was 1 protest" : `were ${t.protests} protests`} at data-centre sites. Easterling says infrastructure is a place where power is exercised: who in this game got a say over where things were built?`);
  if (t.attacks) ask("artifacts-have-politics", `${t.attacks === 1 ? `${The(t.attackers[0].name)} made the only attack.` : t.attackers[0].n > 1 ? `${The(t.attackers[0].name)} made ${t.attackers[0].n} of the ${t.attacks} attacks.` : "Each attack came from a different country."} The same cards cost democracies and authoritarian states differently: did your political system change what you were willing to play?`);
  if (!t.attacks) ask("artifacts-have-politics", "The same cards did different things in democracies and authoritarian states. Did your political system change what you played?");
  return q;
}

// Where to go next: the group's own game, and the other three.
export const NEXT = [
  { href: "/cna-game", title: "The CNA game", note: "the group's own game, as they made it" },
  { href: "/remix/bmfafm", title: "The Race on the world stage", note: "the BMFAFM group's game, combined" },
  { href: "/remix/break-the-datacentre", title: "Break the data centre", note: "the third group's game, combined" },
  { href: "/normal-accidents", title: "Normal Accidents", note: "the course's own game, made from all three" },
];

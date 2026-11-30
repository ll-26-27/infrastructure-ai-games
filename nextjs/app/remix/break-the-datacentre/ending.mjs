// The ending, shared by the laptop and the class screen: what happened and why (from this game's own record), two
// or three questions tied to course records and to what this table did, the real case behind each station that went
// down, and where to go next.
import { ACTIONS, ALLIES, FATIGUE, STATIONS, VOTE_WEEK, finishWeek, LAST_WEEK, clock } from "./rules.mjs";

const label = (id) => ACTIONS.find((a) => a.id === id)?.label || id;
const pct = (v) => `${Math.round(v ?? 0)}%`;
const list = (xs) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const OTHER_GAMES = [
  { href: "/remix/cna", name: "The CNA game, combined" },
  { href: "/remix/bmfafm", name: "The Race, combined" },
  { href: "/normal-accidents", name: "Normal Accidents, the course's own game" },
  { href: "/student-games", name: "All the student games" },
];

export function endingOf(db, c, h) {
  const how = h ? h.outcome : c.outcome;
  const log = c.log || [];
  const weeks = c.week;
  const bestSupport = [...log].filter((r) => (r.support || 0) > 0).sort((a, b) => b.support - a.support)[0];
  const slowed = c.slow || 0;
  const voted = c.flags?.voted;
  const allies = (c.allies || []).map((a) => ALLIES[a]?.name.replace(/^The /, "the ")).filter(Boolean);
  const down = h ? Object.keys(h.down || {}) : [];
  const downNames = down.map((id) => STATIONS.find((s) => s.id === id)?.name.toLowerCase()).filter(Boolean).map((n) => `the ${n}`);
  const caught = h ? Math.max(0, (h.tries || 1) - 1) : 0;

  const title = {
    support: "The town said no",
    boardroom: "The investors walked away",
    called: h ? "Time was called in the night" : "Time was called",
    escaped: "The data centre went dark, and Hensen got out",
    dawn: "Dawn: the data centre is still running",
  }[how] || "The end";

  // What happened, and why.
  const what = [];
  if (c.outcome === "support") what.push(`Public support reached 100% in week ${weeks}, with the build at ${pct(c.build)}.`);
  else if (c.outcome === "boardroom") what.push(`In week ${weeks} Hensen convinced the board to pull out, with support at ${pct(c.support)} and the build at ${pct(c.build)}.`);
  else if (c.outcome === "called") what.push(`Time was called in week ${weeks}, with the build at ${pct(c.build)} and support at ${pct(c.support)}: ${c.support >= c.build ? "the town was ahead, but nothing was stopped yet" : "the build was ahead"}.`);
  else if (c.skipped) what.push("You skipped the town: the data centre was already built.");
  else if (c.outcome === "built") {
    const last = (c.weeks || []).at(-1);
    what.push(last?.deadline ? `The developer opened in week ${last.week} with the building ${pct(last.builtAt)} finished, and support at ${pct(c.support)}.` : `The build reached 100% in week ${weeks}, with support at ${pct(c.support)}.`);
  }
  if (bestSupport && !h) what.push(`Most of the support came from one move: ${lower(label(bestSupport.id))} (+${bestSupport.support} in week ${bestSupport.week}).`);
  if (slowed && !h) what.push(`Slowing the build moved opening day from week ${LAST_WEEK} to week ${finishWeek(c)}.`);
  if (h) {
    const backup = h.backup === "failed" && !h.down.generators ? " The backup generators never started: a black token from the bag." : "";
    if (how === "escaped") what.push(`Inside, the table took down ${list(downNames) || "nothing"}, was caught ${caught} time${caught === 1 ? "" : "s"}, and got Hensen out at ${clock(h)}.${backup}`);
    else if (how === "called") what.push(`Time was called at ${h.calledAt || clock(h)}, with ${list(downNames) || "nothing"} down and the data centre still running.${backup}`);
    else if (how === "dawn") what.push(`The day shift came at six. ${downNames.length ? `${upper(list(downNames))} ${downNames.length === 1 ? "was" : "were"} down, but` : "Nothing was down, and"} it kept running; caught ${caught} time${caught === 1 ? "" : "s"}.${backup}`);
  }

  // Questions, each tied to a course record and to what this table did.
  const q = [];
  const idea = (id) => db?.course?.[id] || null;
  if (h && down.length) q.push({ idea: idea("visible-upon-breakdown"), text: `You took down ${list(downNames)}. Star says infrastructure becomes visible when it breaks: what did you only see once it broke, and would anyone outside have noticed? When Amazon's biggest cloud region went down for three hours in November 2026, almost nobody did.` });
  if (allies.length) q.push({ idea: idea("invisible-work"), text: `You brought in ${list(allies)}. Whose work, in the campaign or at night, kept things going that no one would see in the paper?` });
  else q.push({ idea: idea("invisible-work"), text: "Nobody from the town joined Hensen. Whose work keeps a data centre, or a campaign against one, going that no one sees in the paper?" });
  if (!c.skipped && (!h || q.length < 3)) q.push({ idea: idea("slow-violence"), text: `People tired by ${FATIGUE}% every week ${weeks === 1 ? "for a week" : `for ${weeks} weeks`}${voted ? `, and in week ${VOTE_WEEK} you ${voted === "accept" ? "took the developer's deal" : "refused the developer's deal"}` : ""}. Who in the town did the waiting, and what wore the campaign down?` });
  if (q.length < 3 && (c.skipped || c.outcome === "boardroom" || c.outcome === "support")) q.push({ idea: idea("poetics-of-infrastructure"), text: `Larkin says infrastructure is built to be seen, to promise and impress. What was this data centre promising the town${c.skipped ? ", and who was it built to impress" : ", and why did that stop working"}?` });

  // The real case behind each station that went down.
  const cases = h ? (h.cases || []).map((x) => {
    const st = STATIONS.find((s) => s.id === x.station);
    const name = x.station === "backup" ? "The backup generators never started" : `${st?.name || x.station} down`;
    const e = x.case ? db?.events?.[x.case] : null;
    const r = !e && x.record ? db?.records?.[x.record] : null;
    return { name, title: e?.title || (r ? `${r.title}, its record in the database` : ""), date: e?.date || "", href: e?.href || r?.href || "", real: !!e };
  }) : [];

  return { how, title, what, questions: q.slice(0, 3), cases, next: OTHER_GAMES };
}

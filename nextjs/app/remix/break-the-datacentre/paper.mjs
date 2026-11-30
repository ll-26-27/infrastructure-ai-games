// The Ledger, the town's paper: a front page at the end of every turn of part one (the idea comes from the CNA game's
// front page after every round). It prints what the neighbours did this turn, the builders' event card, and where the
// build and support stand. Pure functions: no state, so it can never stop the game.

// Headlines for each action, when it works and when it doesn't (the always-work actions use the first).
const HEADLINES = {
  "Organize the neighbours": ["Neighbours organize against the data centre"],
  "Publish the water numbers": ["How much water will the data centre drink? The numbers are out"],
  "Join the count of blocked projects": ["Town joins the national count of blocked data centres"],
  "Pack the council meeting": ["Council votes no on the data centre", "Council tables the data centre vote"],
  "Challenge the turbine permits": ["Turbines ran without permits, regulators find", "Permit board sides with the builder"],
  "Take it to court": ["Judge voids the rezoning; the cranes stop", "Judge dismisses the neighbours' case"],
  "Fight the tax break": ["Data centre tax break paused", "Tax break survives, after a veto"],
  "Lobby for bring-your-own-power rules": ["Data centres must bring their own power, regulator rules", "Power rules sent to a consultation"],
};

const headlineOf = (line) => {
  const h = HEADLINES[line.name];
  const t = !h ? line.name : line.ok === false ? h[1] || h[0] : h[0];
  return line.times ? `${t} (${line.times} this turn)` : t;
};

// lines: the log lines for this turn (each { name, text, ok }, ok null for actions that always work); ev: the event card;
// advance: how far the site grew; s: the state after the turn; outcome: "built", "stopped" or null.
const COUNT = ["", "", "twice", "three times", "four times", "five times"];
const change = (now, was) => { const d = Math.round((now ?? 0) - (was ?? now ?? 0)); return d > 0 ? `up ${d}` : d < 0 ? `down ${-d}` : "no change"; };

// before: the build and support at the start of the turn, so the figures give the real change (moves, card and growth).
export function writePaper({ turn, lines = [], ev, advance, s, before, outcome }) {
  // the same move made more than once this turn is one story, with how many times (lines are newest first)
  const merged = [];
  for (const l of lines.filter((x) => !x.event).reverse()) {
    const same = merged.find((m) => m.name === l.name && m.ok === l.ok);
    if (same) same.times += 1; else merged.push({ ...l, times: 1 });
  }
  const moves = merged.map((m) => ({ ...m, times: m.times > 1 ? COUNT[m.times] || `${m.times} times` : "" }));
  // the lead: a gamble that worked, else any move, else the builders' card
  const lead = moves.find((l) => l.ok === true) || moves.find((l) => l.ok === null) || moves[0] || null;
  let headline;
  if (outcome === "built") headline = "The data centre is finished, and switched on";
  else if (outcome === "stopped") headline = "The backers pull out: the site stays a field";
  else if (lead) headline = headlineOf(lead);
  else headline = ev?.d && Object.keys(ev.d).length ? ev.name : "A quiet week in town";
  const leads = !outcome && lead; // when the outcome takes the headline, every move goes in the stories
  const stories = moves.filter((l) => !leads || l !== lead).map((l) => ({ kicker: l.ok === false ? "It didn't work" : "The campaign", title: headlineOf(l), body: l.text }));
  const evLeads = ev && !outcome && !lead; // a turn with no moves: the builders' card is the lead
  if (ev && !evLeads) stories.push({ kicker: "From the builders' side", title: ev.name, body: ev.msg, rec: ev.rec });
  return {
    masthead: "The Ledger",
    week: `Turn ${turn}`,
    headline,
    dek: leads ? lead.text : evLeads ? `${ev.msg} The neighbours took no action this turn.` : outcome ? "" : moves.length === 0 ? "The neighbours took no action this turn." : "",
    rec: evLeads ? ev.rec : null,
    stories: stories.slice(0, 4),
    figures: `Build ${Math.round(s?.build ?? 0)}% (${change(s?.build, before ? before.build : (s?.build ?? 0) - (advance ?? 0))} this turn) · Support ${Math.round(s?.support ?? 0)}%${before ? ` (${change(s?.support, before.support)})` : ""}`,
  };
}

// The morning after: The Ledger's front page on each ending (phase is the game's ending; s is part one's last state).
const MORNING = {
  stopped: ["The backers pull out: the site stays a field", "The land at the south edge of town goes back on the market. The neighbours who fought it say they will be at the next council meeting anyway."],
  broken: ["The data centre goes dark overnight", "Its customers were offline by morning. The company says service will be back \"as soon as possible\" and will not say what failed first."],
  caught: ["Break-in at the data centre; it keeps running", "Nothing was taken, the company says, and the servers never stopped. \"We take security very seriously.\""],
  dismantled: ["The board votes to dismantle the data centre", "The racks will be sold and the land given back to the town. The company calls it \"a change in strategy\"."],
  boardlost: ["The board keeps the data centre", "A visitor argued for an hour in the boardroom. The company says the plans go ahead as before."],
};
export function writeMorning(phase, s) {
  const m = MORNING[phase];
  if (!m) return null;
  return {
    masthead: "The Ledger",
    week: "The morning after",
    headline: m[0],
    dek: m[1],
    figures: s && phase === "stopped" ? `Build ${Math.round(s.build ?? 0)}% · Support ${Math.round(s.support ?? 0)}%` : "",
    stories: [],
  };
}

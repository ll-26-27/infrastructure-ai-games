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
  if (!h) return line.name;
  return line.ok === false ? h[1] || h[0] : h[0];
};

// lines: the log lines for this turn (each { name, text, ok }, ok null for actions that always work); ev: the event card;
// advance: how far the site grew; s: the state after the turn; outcome: "built", "stopped" or null.
export function writePaper({ turn, lines = [], ev, advance, s, outcome }) {
  const moves = lines.filter((l) => !l.event);
  // the lead: a gamble that worked, else any move, else the builders' card
  const lead = moves.find((l) => l.ok === true) || moves.find((l) => l.ok === null) || moves[0] || null;
  let headline;
  if (outcome === "built") headline = "The data centre is finished, and switched on";
  else if (outcome === "stopped") headline = "The backers pull out: the site stays a field";
  else if (lead) headline = headlineOf(lead);
  else headline = ev?.d && Object.keys(ev.d).length ? ev.name : "A quiet week in town";
  const leads = !outcome && lead; // when the outcome takes the headline, every move goes in the stories
  const stories = moves.filter((l) => !leads || l !== lead).map((l) => ({ kicker: l.ok === false ? "It didn't work" : "The campaign", title: headlineOf(l), body: l.text }));
  const evLeads = ev && !outcome && !lead && headline === ev.name; // a turn with no moves: the builders' card is the lead
  if (ev && !evLeads) stories.push({ kicker: "From the builders' side", title: ev.name, body: ev.msg, rec: ev.rec });
  return {
    masthead: "The Ledger",
    week: `Turn ${turn}`,
    headline,
    dek: leads ? lead.text : evLeads ? `${ev.msg} The neighbours took no action this turn.` : outcome ? "" : moves.length === 0 ? "The neighbours took no action this turn." : "",
    rec: evLeads ? ev.rec : null,
    stories: stories.slice(0, 4),
    figures: `Build ${Math.round(s?.build ?? 0)}% (it grew ${advance ?? 0} points this turn) · Support ${Math.round(s?.support ?? 0)}%`,
  };
}

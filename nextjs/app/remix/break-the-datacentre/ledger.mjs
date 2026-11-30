// The town's weekly paper: what the campaign did this week, told as local news. The town, the developer and the
// people in it are made up; the things that happen are the real cases in the database, moved here.
import { WEEK_EVENTS, actionById, ALLIES, TOOLS, VOTE, INVESTORS } from "./rules.mjs";

const TOWNS = ["Cedar Gap", "Coldwater", "Pine Hollow", "Millbrook", "Dry Creek", "Fernvale", "Copper Flats", "Lantern Falls"];
const DEVELOPERS = ["Stratus Hyperscale", "NimbusWorks Campus", "HyperRack Partners", "Cumulus Compute", "IronCloud Holdings"];
const MAYORS = ["Mayor Vera Kilowatt", "Mayor Otto Backprop", "Mayor Ada Gradient", "Mayor Byron Latency", "Mayor Juno Cache"];
const pick = (list, seed) => list[Math.abs(seed) % list.length];

export function castOf(c) {
  const s = c?.seed || 7;
  const town = pick(TOWNS, s);
  return { town, paper: `The ${town} Ledger`, developer: pick(DEVELOPERS, s >> 3), mayor: pick(MAYORS, s >> 5) };
}

const STORIES = {
  knock: (k) => ["Elm Street", "Chip boss knocks on doors", `Hensen Juang, the man who sells the chips, spent the week on doorsteps in ${k.town}. "I came to listen," he said, in the jacket.`],
  watch: (k) => ["The numbers", "Leaflets count the data centres blocked by neighbours", `Copies of a national count of stopped projects are taped up in the laundromat.`],
  electrician: () => ["Elm Street", "A retired electrician joins the campaign", `She wired the old mill. "I know where the main feed goes," she says, and won't say more.`],
  byright: (k) => ["Town hall", "Council asked to end automatic approval", `Every new data centre would need a public hearing and a vote of the board, as one Virginia county decided in 2025.`],
  taxbreak: () => ["Town hall", "Campaigners take on the tax break", `"Why are we paying them to come?" asked a speaker to applause.`],
  packed: (k) => ["Town hall", "Standing room only at the council meeting", `The fire marshal counted the room twice. ${k.mayor} promised to "take every concern seriously".`],
  water: (k) => ["Permits", "Water permit challenged", `${k.developer}${k.developer.endsWith("s") ? "'" : "'s"} plan to draw from the town supply is sent back for review.`],
  air: (k) => ["Permits", "Turbines' air permit challenged", `Neighbours ask why the gas turbines at the site are running at all.`],
  grid: (k) => ["Permits", "Data centre told to bring its own power", `The rule, like Ireland's, would keep it off the town's lines.`],
  lawsuit: (k, r) => r.won ? ["Court", "Judge halts the build", `Construction is stopped for two weeks while the court looks at the county's approval.`] : ["Court", "Judge lets the build go on", `The case is dismissed, but it fills the gallery.`],
  trades: () => ["Union hall", "Building trades meet the campaign", `The union steward wants it in writing: who builds it, and who keeps the jobs.`],
  strike: (k) => ["The site", "Walkout stops the cranes", `Not a bolt was turned at the site this week. Some neighbours wanted the jobs.`],
  letter: () => ["Letters", "Letters pour in", `This week's letters page ran to three pages.`],
  plans: () => ["Permits", "Campaigners pull the data centre's plans from the county file", `"You can learn a lot from where they put the guard station," says one.`],
  reporter: (k) => ["From the editor", `${k.paper} assigns a reporter to the data centre`, `"We're watching," says the editor of this paper.`],
};

export function writeLedger(c, summary) {
  const k = castOf(c);
  const stories = [];
  for (const r of summary.actions || []) {
    if (r.id === "boardroom") {
      const n = r.n;
      stories.push(r.result === "dismantle"
        ? ["Business", "Investors pull out of the data centre", `After a meeting with Hensen Juang, the board voted to dismantle the plan. "He sells the chips," said one investor. "If he says it won't pay, it won't."`]
        : r.result === "pause"
          ? ["Business", "Board sends the plans back", `${n} of the 3 investors were won over. The work slows while they argue.`]
          : ["Business", "Board tells the builders to hurry", `Hensen Juang's visit to the investor tower went badly. "You sell the chips!" one investor said.`]);
      continue;
    }
    if (r.id?.startsWith("buy-")) { stories.push(["Shop talk", "A famous customer at the hardware store", `Hensen Juang bought ${TOOLS[r.id.slice(4)].name.toLowerCase()}, and paid with a black card.`]); continue; }
    const f = STORIES[r.id];
    if (f) stories.push(f(k, r));
  }
  if (summary.event) { const e = WEEK_EVENTS.find((x) => x.id === summary.event); stories.push(["Also this week", e.title, ""]); }
  if (summary.vote) { const v = summary.vote === "accept" ? VOTE.accept : VOTE.refuse; stories.push(["The vote", VOTE.title, v.text]); }
  if (summary.frozen) stories.push(["The site", "Not a wall went up this week", ""]);

  let headline;
  if (summary.outcome === "support") headline = `${k.town} says no: the data centre will not be built`;
  else if (summary.outcome === "boardroom") headline = "The money walks away: investors dismantle the data centre";
  else if (summary.outcome === "called") headline = `Time is called in week ${summary.week}: the build at ${Math.round(summary.build ?? 0)}%, support at ${Math.round(summary.support ?? 0)}%`;
  else if (summary.outcome === "built") headline = summary.deadline ? `Opening day: the ${k.town} data centre switches on its first hall, ${Math.round(summary.builtAt ?? 0)}% built` : `The ${k.town} data centre is finished, and switched on`;
  if (summary.deadline) stories.unshift(["The site", "The developer keeps its opening date", "The rest of the building will go up around the servers. Slowing the build pushed opening day back a week for every three points of slowing and every week the site stood still, but only so far."]);
  if (!summary.outcome) headline = stories[0]?.[1] || `A quiet week in ${k.town}`;
  return {
    paper: k.paper, week: summary.week, headline, dek: summary.outcome ? "" : stories[0]?.[2] || "",
    figures: { build: summary.build, support: summary.support, rate: summary.rate },
    stories: stories.slice(summary.outcome ? 0 : 1).filter(([, title]) => title !== headline).slice(0, 4).map(([kicker, title, body]) => ({ kicker, title, body })),
  };
}

export { ALLIES, INVESTORS, actionById };

// The paper the morning after the night in the data centre.
const NIGHT_LINES = {
  power: "The main power feed was cut in the night",
  generators: "The backup generators were disabled",
  chillers: "The chillers were switched off",
  water: "The cooling towers' water valve was closed",
  fibre: "The fibre trunk to the outside world was unplugged",
};
export function writeNight(c, h) {
  const k = castOf(c);
  const down = Object.keys(h.down || {});
  const escaped = h.outcome === "escaped";
  // After "Go in anyway" the town has won: the building Hensen breaks is the next county's, not the town's.
  const ours = c.outcome === "built";
  const place = ours ? `the ${k.town} data centre` : "the data centre in the next county";
  const Place = place[0].toUpperCase() + place.slice(1);
  return {
    paper: k.paper, week: "the morning after",
    headline: escaped ? `${Place} goes dark overnight` : `Break-in at ${place}; it keeps running`,
    dek: escaped
      ? `Night staff say an intruder in a leather jacket was seen near the loading dock. ${ours ? k.developer : "Its owner"} says service will be restored "as soon as possible".`
      : `${down.length === 0 ? "Nothing was" : down.length === 1 ? "One system was" : `${["Two", "Three", "Four", "Five"][down.length - 2] || down.length} systems were`} damaged, ${h.outcome === "called" ? "the intruder was gone before dawn" : "the day shift arrived at six"}, and the servers stayed up.`,
    figures: ours ? { build: 100, support: c.support, rate: 1 } : null,
    stories: down.map((id) => ({ kicker: "Overnight", title: NIGHT_LINES[id], body: "" })).slice(0, 4),
  };
}

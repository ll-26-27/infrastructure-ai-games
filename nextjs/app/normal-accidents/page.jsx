import Link from "next/link";
import { SiteFooter, SiteHeader } from "../components/Chrome.jsx";
import { loadDatabase } from "../database/load.mjs";
import Game from "./Game.jsx";
import { BELONGS_TO, COUPLINGS, GROWTH, PARTS } from "./rules.mjs";
import "./normal-accidents.css";

export const metadata = { title: "Normal Accidents" };

// Short names for the board; the full title and description of each part come from world.json.
const LABELS = {
  "gas-power": "Gas power",
  "electricity-grid": "The grid",
  "undersea-cables": "Undersea cables",
  "security-teams": "Security teams",
  "hyperscale-data-centre": "Data centre",
  "model-weights": "Model weights",
  "frontier-model": "Frontier model",
  "serving-a-model": "Serving the model",
  "an-ai-agent": "AI agent",
  users: "Users",
};

// The mechanics the game uses, by their names in the mechanics list.
const MECHANICS = [
  ["Cooperative Play", "cooperative-play", "you play against the system itself, not against anyone else"],
  ["Card Driven", "card-driven", "each turn is the next real accident, drawn in date order"],
  ["Action Points", "action-points", "four actions a turn, to repair parts or add slack"],
  ["Spinning Plates", "spinning-plates", "every part wears down, and the one you neglect is the one that fails"],
  ["Changing / Dynamic Board", "changing--dynamic-board", "every six turns the system grows a new tight coupling"],
  ["Multiple Loss Conditions", "multiple-loss-conditions", "you lose if users go down, or if four parts are down at once"],
  ["Deadline", "deadline", "you win by getting the system to today"],
];

export default async function NormalAccidents() {
  const { shelves } = await loadDatabase();
  const world = shelves.world;
  const records = new Map(world.records.map((r) => [r.id, r]));
  const href = (id) => `/database/world/${records.get(id)?.category}#${id}`;

  const parts = PARTS.map((p) => ({ ...p, label: LABELS[p.id], title: records.get(p.id).title, description: records.get(p.id).description, href: href(p.id) }));
  const events = [...world.events]
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .map((e) => ({
      id: e.id, date: e.date, title: e.title, where: e.where, kind: e.kind, trigger: e.trigger, exposed: e.exposed,
      becomes: e.becomes ? { id: e.becomes, title: records.get(e.becomes)?.title, href: href(e.becomes) } : null,
      href: `/timeline?show=accidents#${e.id}`,
    }));
  const first = events[0].date;
  const last = events[events.length - 1].date;
  const folded = Object.entries(BELONGS_TO).map(([id, part]) => ({ id, part, title: records.get(id)?.title, href: href(id) }));

  return (
    <>
      <SiteHeader current="normal-accidents" />
      <main id="main" className="home-shell na-shell">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span>Normal Accidents</span></nav>
        <header className="home-heading na-heading">
          <p className="eyebrow">A game about a series of AI accidents</p>
          <h1>Normal Accidents</h1>
          <p className="na-lede">You keep the system that runs AI going, from the gas plants to the users, through {events.length} real accidents, one a turn, from {first} to {last}. Each accident damages the parts it touched, and some it didn&apos;t. When a part fails, the failure runs down every tight coupling to the next part, and the next. You can&apos;t stop the accidents. You can only repair, and add slack.</p>
        </header>

        <Game parts={parts} events={events} />

        <section className="na-about">
          <h2>How to play</h2>
          <ul>
            <li><strong>Read the next accident.</strong> It is a real event from the database, and it shows which parts it will hit.</li>
            <li><strong>Spend four actions.</strong> Click a part to repair it (1 action), or to restart it if it is down (2 actions). Click a coupling to loosen it (2 actions): a loose coupling doesn&apos;t pass a failure on. You can keep three loose at once, and tighten one again for free.</li>
            <li><strong>End the turn.</strong> The accident hits. Each part it touched loses a point; a hack hits twice as hard while the security teams are down.</li>
            <li><strong>Then the part you couldn&apos;t see.</strong> Out of each part the accident touched, one coupling carries an unexpected hit on to the next part. You don&apos;t know which coupling until it happens. If it is tight, the next part takes the hit; if it is loose, the slack absorbs it.</li>
            <li><strong>Failures spread.</strong> A part with no points left is down, and passes a hit along every tight coupling out of it, and so on down the line.</li>
            <li><strong>The system grows.</strong> Every six turns a new tight coupling appears, as AI gets wired into more of it.</li>
            <li><strong>Win</strong> by getting through every accident to today. <strong>Lose</strong> if the users go down, or if four parts are down at once.</li>
          </ul>

          <h2>The argument</h2>
          <p>The game is built on <Link href="/cards/perrow">Charles Perrow&apos;s <em>Normal Accidents</em></Link>: in a system that is complex and tightly coupled, small failures combine into catastrophes no operator foresees, so accidents are normal, built into the design. You can repair the parts an accident will hit, because you can see it coming. What decides the game is what you can&apos;t see: the unexpected interactions, and the failures that arrive along a coupling. Repairing alone loses. Slack is the only defence against those, and you never have enough of it, while the system keeps adding couplings faster than you can loosen them.</p>

          <h2>What it is made of</h2>
          <h3>The accidents</h3>
          <p>The deck is every breakdown in the world database, in date order: outages, hacks, cut cables and grid failures. Each card links to its entry on the <Link href="/timeline?show=accidents">timeline</Link>, with its sources. Which parts each accident hits is the database&apos;s own list of what it exposed.</p>
          <h3>The parts</h3>
          <p>Each part is a record in <code>world.json</code>:</p>
          <ul className="na-list">
            {parts.map((p) => <li key={p.id}><Link href={p.href}>{p.title}</Link>: {p.description}</li>)}
          </ul>
          <p>Accidents that touch other records hit the part those records belong to: {folded.map((f, i) => <span key={f.id}>{i ? "; " : ""}<Link href={f.href}>{f.title}</Link> hits {LABELS[f.part].toLowerCase()}</span>)}. Accidents that touch only hackers or governments hit no part directly.</p>
          <h3>The couplings</h3>
          <p>Most couplings are relations in the database. The ones marked as the game&apos;s own are not in the database: they are guesses.</p>
          <ul className="na-list">
            {COUPLINGS.map((c) => <li key={c.from + c.to}>{LABELS[c.from]} → {LABELS[c.to]}: {c.rel}.</li>)}
          </ul>
          <p>The couplings that appear as the system grows, in order:</p>
          <ul className="na-list">
            {GROWTH.map((c) => <li key={c.from + c.to}>{LABELS[c.from]} → {LABELS[c.to]}: {c.rel}.</li>)}
          </ul>
          <h3>The mechanics</h3>
          <p>From the <Link href="/mechanics">mechanics list</Link>:</p>
          <ul className="na-list">
            {MECHANICS.map(([name, anchor, how]) => <li key={anchor}><Link href={`/mechanics#${anchor}`}>{name}</Link>: {how}.</li>)}
          </ul>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

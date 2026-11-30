import Link from "next/link";
import { SiteFooter, SiteHeader } from "../components/Chrome.jsx";
import { LABELS, loadGameData } from "./data.mjs";
import Table from "./Table.jsx";
import { dateRange } from "./dates.mjs";
import { ACTIONS_PER_TURN, BAG_START, BASE_SPEED, BUILD_SUPPORT, CENTRAL_CUTS, CENTRAL_UNPLANNED, COUPLINGS, DEVICE_COST, DOWN_TO_LOSE, EVENTS_PER_ROUND, GROWTH, GROWTH_EVERY, HOLDOUT_ACTIONS, LOCKDOWN_SPEED, MAX_HEALTH, SIDEWAYS, USERS_HEALTH, SLACK_COST, SUPPORT_PER_BLAME, SUPPORT_PER_DOWN, SUPPORT_PER_HARM, TREATY_SPEED, TREATY_WHITE } from "./rules.mjs";
import "./normal-accidents.css";

const slug = (name) => name.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/ /g, "-");

// The mechanics the game uses, by their names in the mechanics list, and the game each was borrowed from.
const MECHANICS = [
  ["Cooperative Play", "you all keep one system running, against the system itself"],
  ["Card Driven", "every round is the next four real accidents, in date order"],
  ["Action Points", `${ACTIONS_PER_TURN} actions a round, to repair parts, add slack or safety devices, or look in the bag`],
  ["Chit-Pull System", "the bag of hidden faults, drawn after the accidents hit, at the worst moment (from The Race, whose bag of marbles is drawn at superintelligence)"],
  ["Fog of War", "until it has happened, you can't tell an accident from an attack (from Break the data centre, where an attack on the data centre is the game)"],
  ["Simultaneous Action Selection", "on three, everyone shows thumbs up or down on the agent's proposal (from the CNA game, where every country chooses in secret at once)"],
  ["Variable Player Powers", "each lens gives its player a different free move"],
  ["Voting", `a summit every ${GROWTH_EVERY} rounds: everyone signs a pause treaty, or the system grows (from The Race)`],
  ["Press Your Luck", "the last marble, drawn from the bag you have built (from The Race)"],
  ["Spinning Plates", "every part wears down, and the one you neglect is the one that fails"],
  ["Changing / Dynamic Board", `the system grows a new tight coupling every ${GROWTH_EVERY} rounds, and whenever it falls short of speed`],
  ["Multiple Loss Conditions", `you lose if the users go down, if ${DOWN_TO_LOSE} parts are down at once, if public support runs out, or if the last marble is black`],
  ["Deadline", "you win by getting the system to today, or to the round where you call time"],
];

export default async function TablePage() {
  const d = await loadGameData();
  const rounds = Math.ceil(d.events.length / EVENTS_PER_ROUND);
  const SHORT = 7;

  return (
    <>
      <SiteHeader current="normal-accidents" />
      <main id="main" className="home-shell na-shell">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span>Normal Accidents</span></nav>
        <Table parts={d.parts} events={d.events} lenses={d.lenses} proposals={d.proposals} links={d.links} intro={(
          <>
            <header className="home-heading na-heading">
              <p className="eyebrow">The course&apos;s own game · cooperative · 3 to 5 players on one laptop · 20 to 30 minutes</p>
              <h1>Normal Accidents</h1>
              <p className="na-lede">Together you run the system that runs AI, from gas plants to users, while this autumn&apos;s real accidents hit it. Perrow says such accidents are normal. Get it to today.</p>
            </header>
            <p className="na-yours"><strong>Your three games are inside it:</strong> the CNA game&apos;s front page, The Race&apos;s bag and summit, Break the data centre&apos;s build against support. <a href="#from-your-games">What came from each</a>.</p>
            <section className="na-how" aria-label="How to play">
              <p>Repair what the alerts touch, then let the accidents happen. New pieces arrive as you play. A white marble at the end, and you win.</p>
            </section>
          </>
        )} />

        <section className="na-about">
          <details className="na-fold">
          <summary><h2>The rules in full</h2></summary>
          <p>The pieces arrive in stages. Round 1: repair. Round 2: slack, speed and your lenses. Round 3: who runs the system, the agent, and the first summit. Round 4: safety devices and inspecting the bag. Round 5: attackers start to move sideways, so lockdown comes in. The build and public support come in at round 3 in the 7-round game, and at round 5 in the full game. The first round can&apos;t end the game.</p>
          <ul>
            <li><strong>Parts.</strong> Each part has {MAX_HEALTH} points, and the users, who are many people, have {USERS_HEALTH}; three parts start worn. Repair a part for 1 action; restart a part that is down for 2 (it comes back with 1 point). You have {ACTIONS_PER_TURN} actions a round.</li>
            <li><strong>Failures travel.</strong> A part knocked to its last point passes a hit along one tight coupling out of it. A part knocked down passes a hit along every tight coupling out of it, and so on down the line.</li>
            <li><strong>Accidents.</strong> Each accident hits every part it touched for 1. Users are not broken by an accident: they wait, and the waiting counts as <strong>slow harm</strong>. From round 5, an attack also moves sideways along {SIDEWAYS === 1 ? "a tight coupling" : `${SIDEWAYS} tight couplings`} out of a part it hit (one more while the security teams are down), unless you locked that alert down.</li>
            <li><strong>Lockdown.</strong> Lock down any alert you think is sabotage: an attacker there can&apos;t move sideways. Each lockdown costs {LOCKDOWN_SPEED} speed and 1 slow harm, whether it was an attack or not.</li>
            <li><strong>The bag.</strong> It starts with {BAG_START.clear} white marbles and {BAG_START.fault} black ones. After the accidents, one marble is drawn for each accident that touched the system. A black marble is a hit nobody planned for: it travels along a coupling out of a part the accidents touched (a loose coupling stops it) or lands on a safety device, which fails. Every safety device and every new coupling adds a black marble. Inspecting the bag (1 action) turns over the next marble: a black one is found and taken out, unless the bag is down to its {BAG_START.fault} built-in black marbles.</li>
            <li><strong>Slack.</strong> Loosen a coupling for {SLACK_COST} actions: no failure travels along it. It costs 1 speed a round while it is loose. Three at most. Tighten it again for free.</li>
            <li><strong>Safety devices.</strong> {DEVICE_COST} actions. A device absorbs the first hit on its part each round. It also puts a black marble in the bag, and when a black marble lands on it, it fails and its part takes the hit.</li>
            <li><strong>Central control.</strong> From round 3 a control room runs the system: it cuts the first {CENTRAL_CUTS} failures a round that travel along a coupling, but a black marble does {CENTRAL_UNPLANNED} damage.</li>
            <li><strong>Speed.</strong> The system makes {BASE_SPEED}, minus 1 for each loose coupling, each part that is down, each lockdown and a proposal not approved, and {TREATY_SPEED} under a treaty. It is asked for 3, then more as the weeks go on. If it falls short, the system grows. It also grows every {GROWTH_EVERY} rounds, whatever you do, unless you sign a treaty.</li>
            <li><strong>The human in the loop.</strong> Each round the agent proposes one thing. Approving draws the next marble from the bag; a black one means its risk happens as well as its benefit, and the operator is blamed. Checking first costs 1 action (nothing, if the next marble is already known) and shows you that marble; stop the proposal after seeing a black one, and it goes back in the bag. A proposal not approved costs 1 speed. <strong>Approval fatigue:</strong> approve three rounds running, and the next proposal goes through unless someone stops it.</li>
            <li><strong>Summits.</strong> Every {GROWTH_EVERY} rounds every seat answers. If everyone signs a pause treaty, the system doesn&apos;t grow, {TREATY_WHITE} white marbles go in the bag, and it costs {TREATY_SPEED} speed that round. If anyone holds out, the system grows, and the table gets {HOLDOUT_ACTIONS} extra actions that round.</li>
            <li><strong>Public support</strong> starts at 100%. It falls {SUPPORT_PER_HARM} for each point of slow harm, {SUPPORT_PER_BLAME} for each operator blamed on the front page, {SUPPORT_PER_DOWN} for each part seen to be down at the end of a round, and {BUILD_SUPPORT} each time the build adds to the system. <strong>The build</strong> is how much of the new wiring has gone in.</li>
            <li><strong>Lenses.</strong> All five are always in play; with fewer than five players, some of you hold two.</li>
            <li><strong>Win</strong> by getting through every round ({SHORT} in the game, {rounds} in the full game) and drawing a white marble at the end. <strong>Lose</strong> if the users go down, if {DOWN_TO_LOSE} parts are down at once, if public support reaches 0, or if the last marble is black. However it ends, count the slow harm and see who was blamed. Out of time? &quot;Last round&quot; at the top makes the round in play the last one.</li>
          </ul>
          </details>

          <h2>The argument</h2>
          <p>The game is built on <Link href="/cards/perrow">Charles Perrow</Link>&apos;s &quot;Complexity, Coupling, and Catastrophe&quot;, which the class read in the week of November 16, 2026 (the course record calls it a chapter of <em>Normal Accidents: Living with High-Risk Technologies</em>). Perrow argues that when a system is <strong>interactively complex</strong> (its parts can affect each other in ways no one planned or can easily see) and <strong>tightly coupled</strong> (one step follows another with no slack in between), small failures combine into accidents no operator could foresee: such accidents are &quot;normal&quot;, a product of the design (<Link href="/database/course/ideas#complexity-and-coupling">complexity and coupling</Link>). In the game, complexity is the bag, and tight coupling is the arrows. The safety devices put into play the idea that safety measures are parts too, and add complexity of their own (a reading of Perrow; not in the course records, so unverified here). Central control, which cuts the failures that travel but hits harder when the unplanned arrives, follows his argument that a tightly coupled system needs control from one centre, and a complex one needs operators free to improvise, so a system that is both can&apos;t have both (our reading of Perrow; the course record doesn&apos;t cover this argument, so it is unverified here).</p>
          <p>The rest of the course gives you the lenses and the other things the game counts. <Link href="/cards/star">Star</Link>: the system is invisible until it breaks, so the alerts become real names only once they have happened. <Link href="/cards/winner">Winner</Link>: the system grows on its own schedule. <Link href="/cards/hasan">Hasan</Link>, with Nixon&apos;s slow violence: what lands on the users is waiting, not a crash. And Elish&apos;s moral crumple zone: when the automated system fails, the blame lands on the person nearest to it.</p>
          <p>Each lens&apos;s free move is its reading&apos;s idea. Method: infrastructural inversion, bringing what is hidden forward (Bowker, as Star cites him, p. 380), so you look in the bag. Materiality: the new is laid over older layers, so an older layer takes a hit (our paraphrase of <Link href="/database/course/texts#mattern-deep-time-of-media-infrastructure">Mattern, &quot;Deep Time of Media Infrastructure&quot;</Link>, 2015, on the syllabus for October 26, 2026; the course record has no summary of it). Institution: an arrangement&apos;s disposition is what it does, whatever it is said to be for (Easterling, <em>Extrastatecraft</em>, 2014, from the course record), so you see what one coupling does and loosen it for a round. Representation: infrastructure built to be seen (Larkin, 2013, p. 329), so you put on a show. Theory: technology out of control (Winner&apos;s subtitle), so you name what the system is doing.</p>

          <h2>Built from</h2>
          <h3 id="from-your-games">From your three games</h3>
          <p>Every group&apos;s game is in here. If you made one of them, this is where to find it.</p>
          <ul className="na-list">
            <li><Link href="/cna-game">The CNA game</Link>: <strong>the front page</strong> after every round, as the CNA game tells each year as a news report; <strong>everyone choosing at once</strong>, thumbs up or down on three, as every country picks its card in secret (<Link href={`/mechanics#${slug("Simultaneous Action Selection")}`}>Simultaneous Action Selection</Link>).</li>
            <li><Link href="/race">The Race</Link>: <strong>the bag of white and black marbles</strong>, where spending on safety changes the odds (<Link href={`/mechanics#${slug("Chit-Pull System")}`}>Chit-Pull System</Link>); <strong>the summit</strong> where everyone votes on a pause treaty, and one holdout breaks it (<Link href={`/mechanics#${slug("Voting")}`}>Voting</Link>); and <strong>the last draw</strong>, one marble at the end, as The Race draws at superintelligence (<Link href={`/mechanics#${slug("Press Your Luck")}`}>Press Your Luck</Link>).</li>
            <li><Link href="/remix/break-the-datacentre">Break the data centre</Link>: <strong>the build against public support</strong>, two percentages that run against each other; <strong>sabotage on the night shift</strong> that, from inside, looks like any other accident, so you have to decide whether to lock down (<Link href={`/mechanics#${slug("Fog of War")}`}>Fog of War</Link>); and the chip company&apos;s chief executive, Hensen Juang (a made-up name), who keeps announcing the build.</li>
          </ul>
          <h3>The accidents</h3>
          <p>All {d.events.length} breakdowns in the world database, in date order, each linked to its entry on the <Link href="/timeline?show=accidents">timeline</Link> with its sources. Which parts each one hits is the database&apos;s list of what it exposed; whether it was an attack is its trigger; what it became is a risk record: {d.risks.map((r, i) => <span key={r.id}>{i ? ", " : ""}<Link href={r.href}>{r.title.toLowerCase()}</Link></span>)}.</p>
          <h3>The parts and the lenses</h3>
          <p>The ten parts are records in the world database: {d.parts.map((p, i) => <span key={p.id}>{i ? ", " : ""}<Link href={p.href}>{p.title.toLowerCase()}</Link></span>)}. The five lenses are five of the {d.allPiles.length} piles you made from {d.cardCount} cards on September 28: {d.lenses.map((l, i) => <span key={l.id}>{i ? "; " : ""}{l.name} ({l.piles.map((p) => `${p.group} ${p.label}`).join(", ")})</span>)}. All the piles are in <Link href="/database/card-index">the card index</Link>.</p>
          <p>Idea cards: <Link href="/cards/perrow">Perrow</Link>, <Link href="/cards/star">Star</Link>, <Link href="/cards/winner">Winner</Link>, <Link href="/cards/hasan">Hasan</Link>.</p>
          <details className="na-fold">
            <summary><h3>Everything else it uses</h3></summary>
            <h4>The course records</h4>
            <ul className="na-list">
              {d.lenses.map((l) => <li key={l.id}><Link href={l.idea.href}>{l.idea.title}</Link> ({l.idea.source}): the {l.name} lens.</li>)}
              {Object.entries(d.proposals).map(([k, p]) => <li key={k}><Link href={p.idea.href}>{p.idea.title}</Link> ({p.idea.source}): one of the agent&apos;s proposals.</li>)}
              {d.ideas.map((i) => <li key={i.id}><Link href={i.href}>{i.title}</Link> ({i.source}): {i.how}.</li>)}
            </ul>
            <h4>The mechanics</h4>
            <ul className="na-list">{MECHANICS.map(([name, how]) => <li key={name}><Link href={`/mechanics#${slug(name)}`}>{name}</Link>: {how}.</li>)}</ul>
            <h4>The couplings</h4>
            <p>Most are relations in the database; the ones marked as the game&apos;s own are guesses. Accidents that touch other records hit the part those records belong to: {d.folded.map((f, i) => <span key={f.id}>{i ? "; " : ""}<Link href={f.href}>{f.title}</Link> hits {LABELS[f.part].toLowerCase()}</span>)}.</p>
            <ul className="na-list">{COUPLINGS.map((c) => <li key={c.from + c.to}>{LABELS[c.from]} → {LABELS[c.to]}: {c.rel}.</li>)}</ul>
            <p>The couplings that grow, in order:</p>
            <ul className="na-list">{GROWTH.map((c) => <li key={c.from + c.to}>{LABELS[c.from]} → {LABELS[c.to]}: {c.rel}.</li>)}</ul>
          </details>
          <p>For the projector: <Link href="/normal-accidents/screen">the class screen</Link>.</p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

import Link from "next/link";
import { SiteFooter, SiteHeader } from "../components/Chrome.jsx";
import { LABELS, loadGameData } from "./data.mjs";
import Play from "./Play.jsx";
import { ACTIONS_PER_TURN, BASE_SPEED, CENTRAL_CUTS, COUPLINGS, DOWN_TO_LOSE, EVENTS_PER_ROUND, GROWTH, GROWTH_EVERY, IMPROVISE_SPEED, BAG_START, SUPPORT_PER_BLAME, SUPPORT_PER_DOWN, SUPPORT_PER_HARM, TREATY_SPEED } from "./rules.mjs";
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
  ["Multiple Loss Conditions", `you lose if the users go down, or if ${DOWN_TO_LOSE} parts are down at once`],
  ["Deadline", "you win by getting the system to today"],
];

export default async function NormalAccidentsPage() {
  const d = await loadGameData();
  const first = d.events[0].date;
  const last = d.events[d.events.length - 1].date;
  const rounds = Math.ceil(d.events.length / EVENTS_PER_ROUND);

  return (
    <>
      <SiteHeader current="normal-accidents" />
      <main id="main" className="home-shell na-shell">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span>Normal Accidents</span></nav>
        <header className="home-heading na-heading">
          <p className="eyebrow">The course&apos;s own game, with all three groups&apos; games inside it · cooperative · 3 to 5 players · about 20 minutes</p>
          <h1>Normal Accidents</h1>
          <p className="na-lede">You run the system that runs AI, from the gas plants to the users, through {d.events.length} real accidents from {first} to {last}, four a round. You can&apos;t stop the accidents. You can repair, add slack, add safety devices, and decide whether to trust the agent. Charles Perrow&apos;s claim is that in a system like this, accidents are normal. Can you get it to today?</p>
          <p className="na-lede na-three">Inside it are all three of your games: <strong>the CNA game</strong>&apos;s front page and secret simultaneous choice, <strong>The Race</strong>&apos;s bag of white and black marbles, its summits and its last draw, and <strong>Break the data centre</strong>&apos;s build against public support, and its sabotage that looks like an accident. <a href="#from-your-games">Which piece came from which game</a>.</p>
        </header>

        <section className="na-how" aria-label="How to play">
          <h2>How to play, in a minute</h2>
          <ol>
            <li><strong>Read the alerts.</strong> Four things are wrong somewhere. Some are accidents and some are attacks, and you can&apos;t tell which. <strong>Lock down</strong> if you think they are attacks (an attacker can&apos;t move sideways), at a cost in speed.</li>
            <li><strong>Choose who runs the system:</strong> central control cuts hits that travel along a coupling; improvising operators catch the one nobody planned for. Not both.</li>
            <li><strong>The agent proposes something.</strong> Thumbs up or down on three, then the operator (it moves round the table) approves, checks or stops it. If it goes wrong, the operator takes the blame.</li>
            <li><strong>Spend {ACTIONS_PER_TURN} actions</strong> on the board, and each lens&apos;s free move. Watch <strong>speed</strong>: slack and lockdowns slow the system, and when it falls short of what is asked, it grows a new tight coupling.</li>
            <li><strong>Every third round, a summit:</strong> if everyone signs a pause treaty, the system doesn&apos;t grow that round.</li>
            <li><strong>The accidents happen.</strong> You find out what they were, then marbles from the bag decide what nobody saw coming. Read the front page, and go again. Keep <strong>public support</strong> above 0.</li>
            <li><strong>Reach today,</strong> and draw one last marble. White, you win.</li>
          </ol>
        </section>

        <Play parts={d.parts} events={d.events} lenses={d.lenses} proposals={d.proposals} />

        <section className="na-about">
          <h2>The rules in full</h2>
          <ul>
            <li><strong>Parts.</strong> Each of the ten parts has 4 points. A part at 0 is down: it passes a hit along every tight coupling out of it, and so on down the line. Repair a part for 1 action; restart a part that is down for 2 (it comes back with 1 point).</li>
            <li><strong>Accidents.</strong> Each accident hits every part it touched for 1. Users are not broken by an accident: they wait, and the waiting counts as <strong>slow harm</strong>. An attack also moves sideways along one tight coupling out of a part it hit (twice, while the security teams are down), unless you locked down.</li>
            <li><strong>The bag.</strong> It starts with {BAG_START.clear} white marbles and {BAG_START.fault} black ones. After the accidents, one marble is drawn for each accident that touched the system. A black marble is a hidden fault: it travels along a coupling out of a part the accidents touched (a loose coupling absorbs it) or lands on a safety device, which fails. Every safety device and every new coupling adds a black marble. Inspecting the bag (1 action) turns over the next marble: a black one is a fault found and fixed, and taken out.</li>
            <li><strong>Slack.</strong> Loosen a coupling for 2 actions; it costs 1 speed a round while it is loose. Three at most. Tighten it again for free.</li>
            <li><strong>Safety devices.</strong> 2 actions. A device absorbs the first hit on its part each round. It also puts a fault in the bag, and when a fault lands on it, it fails and its part takes the hit.</li>
            <li><strong>Central control or improvising.</strong> Central control cuts the first {CENTRAL_CUTS} hits a round that travel along a coupling from a part that failed or an attacker moving sideways. Improvising catches the first unexpected hit from the bag, and costs {IMPROVISE_SPEED} speed.</li>
            <li><strong>Speed.</strong> The system makes {BASE_SPEED}, minus 1 for each loose coupling, each part that is down, a stopped proposal and improvising, and minus 2 for a lockdown. It is asked for 3, then more as the weeks go on. If it falls short, the system grows. It also grows every {GROWTH_EVERY} rounds, whatever you do.</li>
            <li><strong>The human in the loop.</strong> Each round the agent proposes one thing. Approving draws the next marble from the bag; a black one means its risk happens as well as its benefit, and the operator is blamed. Checking first costs 1 action and shows you that marble. Stopping it costs 1 speed.</li>
            <li><strong>Summits.</strong> Every {GROWTH_EVERY} rounds the system is due to grow. Everyone votes: if all sign a pause treaty, it doesn&apos;t, and the treaty costs {TREATY_SPEED} speed that round.</li>
            <li><strong>Public support</strong> starts at 100%. It falls {SUPPORT_PER_HARM} for each point of slow harm, {SUPPORT_PER_BLAME} for each operator blamed on the front page, and {SUPPORT_PER_DOWN} for each part seen to be down at the end of a round. <strong>The build</strong> is how much of the new wiring has gone in.</li>
            <li><strong>Win</strong> by getting through all {rounds} rounds and drawing a white marble at the end. <strong>Lose</strong> if the users go down, if {DOWN_TO_LOSE} parts are down at once, if public support reaches 0, or if the last marble is black. However it ends, count the slow harm and see who was blamed.</li>
          </ul>

          <h2>The argument</h2>
          <p>The game is built on <Link href="/cards/perrow">Charles Perrow&apos;s <em>Normal Accidents</em></Link>, which the class read on November 16. Perrow argues that when a system is <strong>interactively complex</strong> (its parts can affect each other in ways no one planned or can easily see) and <strong>tightly coupled</strong> (one step follows another with no slack in between), small failures combine into accidents no operator could foresee: such accidents are &quot;normal&quot;, a product of the design (<Link href="/database/course/ideas#complexity-and-coupling">complexity and coupling</Link>). In the game, complexity is the bag, and tight coupling is the arrows. The safety devices are Perrow&apos;s point that safety measures are parts too, and add complexity of their own. Central control against improvising follows his argument that a tightly coupled system needs control from one centre, and a complex one needs operators free to improvise, so a system that is both can&apos;t have both (this is from later in <em>Normal Accidents</em> than the chapter you read; the page is not checked here).</p>
          <p>The rest of the course gives you the lenses and the other things the game counts. <Link href="/cards/star">Star</Link>: the system is invisible until it breaks, so the alerts become real names only once they have happened. <Link href="/cards/winner">Winner</Link>: the system grows on its own schedule. <Link href="/cards/hasan">Hasan</Link>, with Nixon&apos;s slow violence: what lands on the users is waiting, not a crash. And Elish&apos;s moral crumple zone: when the automated system fails, the blame lands on the person nearest to it.</p>

          <h2>Built from</h2>
          <h3>The accidents</h3>
          <p>All {d.events.length} breakdowns in the world database, in date order: outages, hacks, cut cables and grid failures. Each card links to its entry on the <Link href="/timeline?show=accidents">timeline</Link>, with its sources. Which parts each one hits is the database&apos;s own list of what it exposed; whether it was an accident or an attack is its trigger. What each became is a risk record: {d.risks.map((r, i) => <span key={r.id}>{i ? ", " : ""}<Link href={r.href}>{r.title.toLowerCase()}</Link></span>)}.</p>
          <h3>The parts</h3>
          <ul className="na-list">{d.parts.map((p) => <li key={p.id}><Link href={p.href}>{p.title}</Link>: {p.description}</li>)}</ul>
          <p>Accidents that touch other records hit the part those records belong to: {d.folded.map((f, i) => <span key={f.id}>{i ? "; " : ""}<Link href={f.href}>{f.title}</Link> hits {LABELS[f.part].toLowerCase()}</span>)}. Hackers and governments are not parts.</p>
          <h3>The couplings</h3>
          <p>Most couplings are relations in the database. The ones marked as the game&apos;s own are not: they are guesses.</p>
          <ul className="na-list">{COUPLINGS.map((c) => <li key={c.from + c.to}>{LABELS[c.from]} → {LABELS[c.to]}: {c.rel}.</li>)}</ul>
          <p>The couplings that grow, in order:</p>
          <ul className="na-list">{GROWTH.map((c) => <li key={c.from + c.to}>{LABELS[c.from]} → {LABELS[c.to]}: {c.rel}.</li>)}</ul>
          <h3>The lenses: your piles</h3>
          <p>On September 28 the class sorted {d.cardCount} cards into {d.allPiles.length} piles, in three groups. Five of the piles are the lenses; the others are here too, as you named them.</p>
          <ul className="na-list">{d.allPiles.map((p) => <li key={p.id}><Link href={p.href}>{p.group}: {p.label}</Link>{p.cards.length ? ` (${p.cards.join(", ")})` : ""}{p.lens ? <> · the <strong>{p.lens}</strong> lens</> : ""}</li>)}</ul>
          <h3>The course</h3>
          <ul className="na-list">
            {d.lenses.map((l) => <li key={l.id}><Link href={l.idea.href}>{l.idea.title}</Link> ({l.idea.source}): the {l.name} lens.</li>)}
            {Object.entries(d.proposals).map(([k, p]) => <li key={k}><Link href={p.idea.href}>{p.idea.title}</Link> ({p.idea.source}): one of the agent&apos;s proposals.</li>)}
            {d.ideas.map((i) => <li key={i.id}><Link href={i.href}>{i.title}</Link> ({i.source}): {i.how}.</li>)}
          </ul>
          <p>Idea cards: <Link href="/cards/perrow">Perrow</Link>, <Link href="/cards/star">Star</Link>, <Link href="/cards/winner">Winner</Link>, <Link href="/cards/hasan">Hasan</Link>.</p>
          <h3>The mechanics</h3>
          <p>From the <Link href="/mechanics">mechanics list</Link>:</p>
          <ul className="na-list">{MECHANICS.map(([name, how]) => <li key={name}><Link href={`/mechanics#${slug(name)}`}>{name}</Link>: {how}.</li>)}</ul>
          <h3 id="from-your-games">From your three games</h3>
          <p>Every group&apos;s game is in here. If you made one of them, this is where to find it.</p>
          <ul className="na-list">
            <li><Link href="/cna-game">The CNA game</Link>: <strong>the front page</strong> after every round, as the CNA game tells each year as a news report; <strong>everyone choosing at once</strong>, thumbs up or down on three, as every country picks its card in secret (<Link href={`/mechanics#${slug("Simultaneous Action Selection")}`}>Simultaneous Action Selection</Link>).</li>
            <li><Link href="/race">The Race</Link>: <strong>the bag of white and black marbles</strong>, where spending on safety changes the odds (<Link href={`/mechanics#${slug("Chit-Pull System")}`}>Chit-Pull System</Link>); <strong>the summit</strong> where everyone votes on a pause treaty, and one holdout breaks it (<Link href={`/mechanics#${slug("Voting")}`}>Voting</Link>); and <strong>the last draw</strong>, one marble at the end, as The Race draws at superintelligence (<Link href={`/mechanics#${slug("Press Your Luck")}`}>Press Your Luck</Link>).</li>
            <li><Link href="/remix/break-the-datacentre">Break the data centre</Link>: <strong>the build against public support</strong>, two percentages that run against each other; <strong>sabotage on the night shift</strong> that, from inside, looks like any other accident, so you have to decide whether to lock down (<Link href={`/mechanics#${slug("Fog of War")}`}>Fog of War</Link>); and the chip company&apos;s chief executive, Hensen Juang (a made-up name), who keeps announcing the build.</li>
          </ul>
          <p>For the projector: <Link href="/normal-accidents/screen">the class screen</Link>.</p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

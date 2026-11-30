import Link from "next/link";
import { SiteFooter, SiteHeader } from "../../components/Chrome.jsx";
import { loadDatabase } from "../../database/load.mjs";
import { GATE_COST, INSPECT_COST, LABS, OPS, SCORE, SECRET_GAIN, STATES, TAKEOVER, TREATY_CAP, TREATY_CLAUSES, TREATY_ROUNDS, WAR, WILDS, recordHref } from "./data.mjs";
import Table from "./Table.jsx";
import { buildWorld } from "./world.mjs";
import "./remix.css";

export const metadata = {
  title: "The Race on the world stage",
  description: "The Race, with real labs, real data centres and real breakdowns, a treaty you can cheat on, and world tension, covert ops and wildcards from the CNA game.",
};

// Mechanics by their names in the mechanics list, with the anchor the list gives each heading.
const anchor = (name) => name.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/ /g, "-");
const MECHANICS = [
  ["Roll / Spin and Move", "The Race", "round the rings, now with two dice"],
  ["Press Your Luck", "The Race", "each player's bag of white and black tokens, drawn at the center"],
  ["Race", "The Race", "first to the center"],
  ["Time Track", "The Race", "the doom track, which now also rises every round on its own"],
  ["Variable Player Powers", "The Race", "every state and lab has its own power, taken from its record"],
  ["Negotiation", "The Race", "the pause treaty; talk and promise anything, only the treaty is enforced"],
  ["Differing Player Goals", "new", "each player's private goal"],
  ["Bluffing", "new", "building in secret under the treaty, and keeping a straight face"],
  ["Voting", "the CNA game", "the summit vote"],
  ["Simultaneous Action Selection", "the CNA game", "votes cast in private and revealed together"],
  ["Take That", "the CNA game", "covert ops"],
  ["Wild Card", "the CNA game", "the face-down deck of real events"],
  ["Multiple Loss Conditions", "the CNA game", "the AI takes over, an unsafe superintelligence, or world war"],
  ["Catch-Up (Rubber-Banding)", "Break the data centre", "a town's campaign can stop a rival's building site"],
  ["Changing / Dynamic Board", "Normal Accidents", "sites go dark, and failures run along their couplings"],
];

const COURSE = [
  ["ideas", "artifacts-have-politics", "Artifacts have politics"],
  ["ideas", "complexity-and-coupling", "Complexity and coupling"],
  ["texts", "cai-the-cultural-politics-of-artificial-intelligence-in-chin", "Cai, \"The Cultural Politics of Artificial Intelligence in China\""],
  ["texts", "perrow-complexity-coupling-and-catastrophe", "Perrow, \"Complexity, Coupling, and Catastrophe\""],
];

// The class's own cards that this game is about, by what is written on them.
const CARD_WORDS = ["alignment", "AI", "GOVT", "lawsuit", "Energy", "Infrastructure", "Claude"];

export default async function RemixRacePage() {
  const { shelves } = await loadDatabase();
  const shelf = shelves.world;
  const world = buildWorld(shelf);
  const records = new Map(shelf.records.map((r) => [r.id, r]));
  const link = (id) => ({ id, title: records.get(id)?.title || id, href: `/database/world/${records.get(id)?.category}#${id}` });

  const labs = Object.entries(LABS).map(([id, l]) => ({ id, name: l.name, records: l.records.filter((r) => records.has(r)).map(link) }));
  const states = Object.values(STATES).map((s) => ({ name: s.name, records: [s.record, ...s.powerRecords].filter((r) => records.has(r)).map(link) }));
  const sites = Object.values(world.sites).filter((s) => s.id);
  const kinds = world.events.reduce((m, e) => ({ ...m, [e.effect]: (m[e.effect] || 0) + 1 }), {});
  const wildRecords = [...new Map(WILDS.map((w) => w.record).filter(Boolean).map((r) => [r.join("/"), r])).values()];
  const cards = CARD_WORDS.map((word) => shelves.students.cards.find((c) => c.text === word)).filter(Boolean);

  return (
    <>
      <SiteHeader current="remix" />
      <main id="main" className="rx-page">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/student-games">Student games</Link><span>/</span><span>The Race on the world stage</span></nav>
        <header className="rx-intro">
          <p className="eyebrow">A combined game · The Race at its core</p>
          <h1>The Race on the world stage</h1>
          <p>The United States, China and their labs race round three rings to superintelligence. Whoever gets there draws from their own bag: white, they win everything; black, everyone loses. The AI grows every round whether anyone races or not. A pause treaty stops the clock and shares the win, if it holds. Can you trust the others to keep it?</p>
        </header>

        <section className="rx-howto">
          <h2>How to play (3 to 5 players, one laptop, about 20 minutes)</h2>
          <ol>
            <li><b>Pick your labs and read your brief.</b> Pass the laptop round. Each player reads who they are, their power, and a private goal they keep to themselves.</li>
            <li><b>On your turn, roll two dice and move</b> round your ring. Pass the gate to collect income, then pay compute to step inward. Stop on a data centre to buy it, an incident to draw a real breakdown, a summit to call a treaty vote.</li>
            <li><b>Spend:</b> buy compute, buy safety (a white token in your bag), use your power, send a covert op, turn over a wildcard. Then end your turn.</li>
            <li><b>The doom track rises every round</b> and with every black token. At {TAKEOVER} the AI takes over. Covert ops raise world tension; at {WAR}, world war. Either way, everyone loses.</li>
            <li><b>The treaty</b> needs every vote. It caps compute at {TREATY_CAP}, stops the clock and makes safety cheap; if it holds {TREATY_ROUNDS} rounds, everyone shares the win. But anyone can build in secret, and anyone can break it by stepping inward.</li>
          </ol>
        </section>

        <Table world={world} />

        <section className="rx-from">
          <h2>Built from</h2>
          <p className="rx-core">At its core: <Link href="/race">The Race</Link> (branch BMFAFM, with <Link href="/race/rules">its rules</Link>). The three rings, the gates and the sprint inward, data centres, incidents and summits, each player&apos;s bag of white and black tokens, the doom track and the AI pawn, the pause treaty and its shared win, and the tabletop look are all The Race&apos;s.</p>

          <div>
            <h3>What you asked for, and what changed</h3>
            <ul>
              <li><b>Cooperation was too easy, so the treaty is now a dilemma.</b> A reason to sign: it stops the doom clock, makes safety cheap and shares the win. A growing temptation to break it: under the treaty you can build in secret ({SECRET_GAIN} hidden compute a turn, off the cap), and the longer it holds the bigger your stockpile and the safer your bag, so a sprint to the center looks better every round. Not knowing: each secret build pushes the doom track up 1 at the end of the round with no name on it, and labs outside the treaty sometimes push it too, so a rise proves nothing. A cost to checking: inspectors cost {INSPECT_COST} capital, an autocracy can turn them away, and if they find nothing you pay for the insult and world tension rises. Only a cheat the inspectors catch loses their share of the win.</li>
              <li><b>Why the numbers moved.</b> We played thousands of games with simple strategies standing in for players. In the first version a table where everyone kept the treaty always won, and a player who cheated always did worse than the others, so there was no dilemma at all; games where one player refused to sign ran past thirty rounds. Now a lone cheat at a table of honest players does slightly better than they do; two cheats do better than the three who keep faith; and a table where everyone cheats almost always loses to the AI. To keep a game near twenty minutes the doom track rises every round, everyone moves with two dice, the gates cost {GATE_COST.join(", ")}, the bags start with 2 white and 6 black, and the AI takes over at {TAKEOVER}.</li>
              <li><b>Backstory and persona.</b> Every player starts differently, as the real one does: the United States with more capital than China, the US labs with more compute than the Chinese ones. Each reads a one-paragraph brief and a private goal before the first turn, and the score at the end adds up the race, the treaty and the goals ({SCORE.solo} for a safe superintelligence, {SCORE.shared} each for a shared win, +{SCORE.goal} for a goal).</li>
              <li><b>Named labs.</b> Choose which real labs play. Each lab&apos;s start and power come from its record and its deals. They are organisations, not people: no real person is a character, and everyone named in the newspaper is made up.</li>
            </ul>
          </div>

          <div>
            <h3>From the <Link href="/cna-game">CNA game</Link></h3>
            <ul>
              <li><b>World tension</b>, a second shared track: covert ops raise it, it eases every round, a treaty brings it down, and at {WAR} it is world war.</li>
              <li><b>Covert ops</b>, the CNA game&apos;s attack cards: {Object.values(OPS).map((o) => o.title.toLowerCase()).join(", ")}.</li>
              <li><b>Political systems</b>: democracies have a free press (failed ops cost more, summit votes are public, inspectors always get in); autocracies roll higher and vote in secret, and can turn inspectors away.</li>
              <li><b>Wildcards</b>, face down, half good and half bad; <b>the secret vote</b>; and <b>The Daily Compute</b>, the front page after every round.</li>
            </ul>
          </div>

          <div>
            <h3>From <Link href="/remix/break-the-datacentre">Break the data centre</Link> and <Link href="/normal-accidents">Normal Accidents</Link></h3>
            <ul>
              <li><b>The land pushes back</b> (Break the data centre, where a town&apos;s public support races the construction). A data centre you buy is a building site until your next turn. A rival who stops there can back the town&apos;s campaign for {1} capital (free where the database already records a fight, at {sites.filter((s) => s.contested).map((s) => s.title).join(" and ")}), and the build is stopped.</li>
              <li><b>Failures run along couplings</b> (Normal Accidents, after Perrow). A grid failure, a power failure or a strike takes a site dark, and every site coupled to it in the database goes dark too, whoever owns it: the Abilene campuses hang together, and so do the two Colossus sites and the two Fairwater sites.</li>
            </ul>
          </div>

          <div>
            <h3>Mechanics, from the <Link href="/mechanics">mechanics list</Link></h3>
            <ul>{MECHANICS.map(([n, from, how]) => <li key={n}><Link href={`/mechanics#${anchor(n)}`}>{n}</Link> ({from === "new" ? "new here" : `from ${from}`}): {how}.</li>)}</ul>
          </div>

          <div>
            <h3>Ideas, from the <Link href="/cards">idea cards</Link> and the course</h3>
            <p><Link href="/cards/bogost">Bogost</Link>: a game argues through what it makes you do. This one makes you choose, again and again, between keeping a promise and keeping up. <Link href="/cards/bostrom">Bostrom</Link>: whoever reaches the center may build something nobody can correct. <Link href="/cards/perrow">Perrow</Link>: in a tightly coupled system one failure runs straight into the next. <Link href="/cards/winner">Winner</Link>: the same move has different politics in a democracy and an autocracy. From the course: {COURSE.map(([cat, id, title], i) => <span key={id}>{i ? "; " : ""}<Link href={`/database/course/${cat}#${id}`}>{title}</Link></span>)}.</p>
          </div>

          <div>
            <h3>Records, from the <Link href="/database">database</Link></h3>
            <ul>
              <li><b>The players:</b> {[...states, ...labs].map((x, i) => <span key={x.name}>{i ? "; " : ""}{x.name} ({x.records.map((r, j) => <span key={r.id}>{j ? ", " : ""}<Link href={r.href}>{r.title}</Link></span>)})</span>)}.</li>
              <li><b>The data centres on the board</b> ({sites.length} real sites, three spaces of open land): {sites.map((s, i) => <span key={s.id}>{i ? ", " : ""}<Link href={s.href}>{s.title}</Link></span>)}.</li>
              <li><b>The Incident deck:</b> The Race&apos;s AI deal and safety breakthrough, shuffled with {world.events.length} real breakdowns from the <Link href="/timeline?show=accidents">timeline</Link> ({Object.entries(kinds).map(([k, n]) => `${n} ${k === "ai" ? "with an AI involved" : k}`).join(", ")}).</li>
              <li><b>The treaty&apos;s clauses:</b> {TREATY_CLAUSES.map((c, i) => <span key={c.after}>{i ? "; " : ""}after <Link href={recordHref(c.record)}>{c.after}</Link></span>)}.</li>
              <li><b>The wildcards:</b> {wildRecords.map((r, i) => <span key={r.join("/")}>{i ? ", " : ""}<Link href={recordHref(r)}>{records.get(r[1])?.title || r[1]}</Link></span>)}.</li>
              <li><b>The class&apos;s own cards</b> (September 28): {cards.map((c) => `“${c.text}”`).join(", ")}, in the <Link href="/database/card-index">card index</Link>.</li>
            </ul>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

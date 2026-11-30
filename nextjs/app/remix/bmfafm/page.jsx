import Link from "next/link";
import { SiteFooter, SiteHeader } from "../../components/Chrome.jsx";
import { loadDatabase } from "../../database/load.mjs";
import { CAMPAIGN_COST, CLASS_CARDS, COURSE, EVENTS_PER_DECK, TABLE_RULES, GATE_COST, INSPECT_COST, LABS, OPS, SCORE, SECRET_GAIN, STATES, TAKEOVER, TREATY_CAP, TREATY_CLAUSES, TREATY_ROUNDS, WAR, WILDS, recordHref } from "./data.mjs";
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
  ["Press Your Luck", "The Race", "each player's bag of white and black tokens, drawn at the centre"],
  ["Race", "The Race", "first to the centre"],
  ["Time Track", "The Race", "the doom track, which now also rises every round on its own"],
  ["Variable Player Powers", "The Race", "every state and lab has its own power, taken from its record"],
  ["Negotiation", "The Race", "the pause treaty; talk and promise anything, only the treaty is enforced"],
  ["Differing Player Goals", "new", "each player's private goal"],
  ["Bluffing", "new", "building in secret under the treaty, and keeping a straight face"],
  ["Voting", "the CNA game", "the summit vote"],
  ["Simultaneous Action Selection", "the CNA game", "an autocracy's vote cast in private and revealed with the rest; a democracy's is public at once"],
  ["Take That", "the CNA game", "covert ops"],
  ["Wild Card", "the CNA game", "the face-down deck of kinds of real events"],
  ["Multiple Loss Conditions", "the CNA game", "the AI takes over, an unsafe superintelligence, or world war"],
  ["Catch-Up (Rubber-Banding)", "Break the data centre", "a town's campaign can stop a rival's building site"],
  ["Changing / Dynamic Board", "Normal Accidents", "sites go dark, and failures run along their couplings"],
];

// The class's own cards that this game is about, by what is written on them.
const CARD_WORDS = ["alignment", "AI", "GOVT", "lawsuit", "Energy", "Infrastructure", "Claude"];

export default async function RemixRacePage() {
  const { shelves } = await loadDatabase();
  const shelf = shelves.world;
  const world = buildWorld(shelf);
  // The class's own cards that turn up on the board.
  // The course records the game cites, read here so that a corrected record corrects the game.
  const course = new Map(shelves.course.records.map((r) => [r.id, r]));
  const firstSentences = (text = "") => { const m = text.match(/^(.{40,240}?[.!?])(\s|$)/); return m ? m[1] : text.slice(0, 240); };
  world.course = Object.fromEntries(Object.entries(COURSE).map(([where, [cat, id]]) => {
    const r = course.get(id);
    if (!r) return [where, null];
    const text = r.description && !/^[^.]{0,40}\.$/.test(r.description) ? firstSentences(r.description) : "";
    return [where, { title: r.title, text, href: `/database/course/${cat}#${id}` }];
  }).filter(([, c]) => c));
  world.classCards = Object.fromEntries(Object.entries(CLASS_CARDS).map(([where, text]) => [where, shelves.students.cards.find((c) => c.text === text)?.text]).filter(([, t]) => t));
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
          <p>You are the United States, China or one of their labs, racing to superintelligence: whoever gets there draws from their own bag, white to win, black and everyone loses, unless a pause treaty holds first.</p>
          <p className="rx-yours">For the BMFAFM group: this is your Race, with your rings, bags, summits and treaty, and now the trickier treaty, the briefs and the named labs you asked for. <a href="#built-from">What changed</a>.</p>
        </header>

        <Table world={world} />

        <section className="rx-from" id="built-from">
          <h2>Built from</h2>
          <p className="rx-core">At its core: <Link href="/race">The Race</Link> (branch BMFAFM, with <Link href="/race/rules">its rules</Link>). The three rings, the gates and the sprint inward, data centres, incidents and summits, each player&apos;s bag of white and black tokens, the doom track and the AI pawn, the pause treaty and its shared win, and the tabletop look are all The Race&apos;s.</p>

          <div>
            <h3>What you asked for, and what changed</h3>
            <ul>
              <li><b>Cooperation was too easy, so the treaty is now a dilemma.</b> A reason to sign: it stops the doom clock, makes safety cheap, and shares the win if it holds {TABLE_RULES[5].treatyRounds} rounds ({TABLE_RULES[3].treatyRounds} with three players). A reason to cheat: under the treaty you can build in secret ({SECRET_GAIN} hidden compute a turn, off the cap). If the treaty holds and your stockpile is never found, it leaves you ahead of the honest players ({SCORE.stash} more point for each build still hidden, up to {SCORE.stashMax}), though a last inspection when the treaty ends finds each stockpile on a roll of 1 or 2; if someone breaks the treaty, every stockpile comes out and yours is ready for a sprint. Not knowing: each secret build makes the doom track rise in the night with no name on it, together with the labs outside the treaty, who can push it as far as one or two builds, so a rise points at nobody; and under a treaty everyone who passes a gate sees the gate card. A cost to checking: inspectors cost {INSPECT_COST} capital, an autocracy can turn them away, and if they find nothing you pay for the insult and world tension rises; a catch seizes the stockpile and scores you {SCORE.catch} point. And the catch: every secret build feeds the doom track, so if everyone cheats, the AI takes over before the treaty can hold.</li>
              <li><b>The same length at any table.</b> With five players a summit can call a vote from round {TABLE_RULES[5].treatyFrom}, the treaty must hold {TABLE_RULES[5].treatyRounds} rounds, the doom clock speeds up from round {TABLE_RULES[5].clockFast}, and each secret build pushes the doom track {TABLE_RULES[5].secretDoom} in the night. With four players the same, but the clock speeds up from round {TABLE_RULES[4].clockFast}. With three, votes come from round {TABLE_RULES[3].treatyFrom}, the treaty must hold {TABLE_RULES[3].treatyRounds} rounds, the clock speeds up from round {TABLE_RULES[3].clockFast}, and a secret build pushes the doom track {TABLE_RULES[3].secretDoom}. Everyone moves with two dice; the gates cost {GATE_COST.join(", ")} compute; bags start with 2 white and 6 black; the AI takes over at {TAKEOVER}. A game takes about {TABLE_RULES[5].turns} turns at five players, {TABLE_RULES[4].turns} at four and {TABLE_RULES[3].turns} at three.</li>
              <li><b>Backstory and persona.</b> Every player starts differently, as the real one does: the United States with more capital than China, the US labs with more compute than the Chinese ones. Each reads a one-paragraph brief and a private goal before the first turn, and the score at the end adds up the race, the treaty and the goals ({SCORE.solo} for a safe superintelligence, {SCORE.shared} each for a shared win, +{SCORE.goal} for a goal).</li>
              <li><b>Named labs.</b> Choose which real labs play. Each lab&apos;s start and power come from its record and its deals. They are organisations, not people: no real person is a character, and everyone named in the newspaper is made up.</li>
            </ul>
          </div>

          <div>
            <h3>The class screen</h3>
            <p>Open <Link href="/remix/bmfafm/screen">the class screen</Link> in a second window of the same browser and put it on the projector. It follows the game on the laptop and shows the board, the doom and tension tracks, what raised the doom track, the front page and every player&apos;s open screen. It never shows a private goal, a hidden stockpile or an autocracy&apos;s vote until the moment it would be revealed at the table.</p>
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
              <li><b>The land pushes back</b> (Break the data centre, where a town&apos;s public support races the construction). A data centre whose compute you contract is a building site until your next turn. A rival who stops there can back the town&apos;s campaign for {CAMPAIGN_COST} capital (free where the database already records a fight, at {(() => { const xs = sites.filter((s) => s.contested).map((s) => s.title); return xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`; })()}), and the build is stopped.</li>
              <li><b>Failures run along couplings</b> (Normal Accidents, after Perrow). A grid failure, a power failure or a strike takes a site dark, and every site coupled to it in the database goes dark too, whoever owns it: the Abilene campuses hang together, and so do the two Colossus sites and the two Fairwater sites. Perrow is a move here, not a caption: on your own coupled site you can pay to decouple it, and a failure there stops there.</li>
            </ul>
          </div>

          <div>
            <h3>Mechanics, from the <Link href="/mechanics">mechanics list</Link></h3>
            <ul>{MECHANICS.map(([n, from, how]) => <li key={n}><Link href={`/mechanics#${anchor(n)}`}>{n}</Link> ({from === "new" ? "new here" : `from ${from}`}): {how}.</li>)}</ul>
          </div>

          <div>
            <h3>Ideas, from the <Link href="/cards">idea cards</Link> and the course</h3>
            <p><Link href="/cards/bogost">Bogost</Link>: a game argues through what it makes you do. This one makes you choose, again and again, between keeping a promise and keeping up. <Link href="/cards/bostrom">Bostrom</Link>: whoever reaches the centre may build something nobody can correct. <Link href="/cards/perrow">Perrow</Link>: in a tightly coupled system one failure runs straight into the next. <Link href="/cards/winner">Winner</Link>: the same move has different politics in a democracy and an autocracy. From the course, met in the game: {Object.values(world.course).map((c, i) => <span key={c.href}>{i ? "; " : ""}<Link href={c.href}>{c.title}</Link></span>)}.</p>
          </div>

          <div>
            <h3>Records, from the <Link href="/database">database</Link></h3>
            <ul>
              <li><b>The players:</b> {[...states, ...labs].map((x, i) => <span key={x.name}>{i ? "; " : ""}{x.name} ({x.records.map((r, j) => <span key={r.id}>{j ? ", " : ""}<Link href={r.href}>{r.title}</Link></span>)})</span>)}.</li>
              <li><b>The data centres on the board</b> ({sites.length} real sites, three spaces of open land): {sites.map((s, i) => <span key={s.id}>{i ? ", " : ""}<Link href={s.href}>{s.title}</Link></span>)}.</li>
              <li><b>The Incident deck:</b> The Race&apos;s AI deal and safety breakthrough, shuffled with {EVENTS_PER_DECK} real breakdowns drawn from the {world.events.length} in the <Link href="/timeline?show=accidents">timeline</Link> ({Object.entries(kinds).map(([k, n]) => `${n} ${k === "ai" ? "with an AI involved" : k}`).join(", ")}).</li>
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

import Link from "next/link";
import { SiteFooter, SiteHeader } from "../../components/Chrome.jsx";
import { loadDatabase } from "../../database/load.mjs";
import { classWords, courseNotes } from "./course.mjs";
import Game from "./Game.jsx";
import { ALLIES_TO_WIN, BARS, BLOC, CARDS, COUNTRIES, COUPLINGS, INCIDENTS, KINDS, PAUSE_YEARS, START_BAG, TENSION_COOLS, WILDS, recordHref } from "./engine.mjs";
import "./remix-cna.css";

export const metadata = {
  title: "CNA game, combined",
  description: "The CNA game at the core: every leader chooses a card in secret, night falls, and in the morning a narrator tells what happened. With The Race's bag of doom tokens, a protest from Break the data centre, and failures that run along couplings from Normal Accidents.",
};

// The mechanics the game uses, by their names in the mechanics list.
const mechanics = [
  ["Simultaneous Action Selection", "Every country chooses a card in secret; all are revealed at once, in the morning."],
  ["Card Driven", "Everything a country does, it does by playing a card."],
  ["Hand Management", "Each year you are dealt seven cards and play one, so every year offers different choices."],
  ["Variable Player Powers", "Democracies and authoritarian states get different things from the same cards."],
  ["Wild Card", "The wildcard is a face-down gamble on one of three events: good news, or a real breakdown from the database."],
  ["Victory Points", "The power score turns five bars into one number, so you can see who is ahead."],
  ["Chit-Pull System", "Superintelligence is decided by drawing one token from your own bag."],
  ["Press Your Luck", "At 100 AI you can switch it on now, or wait and fill your bag with safe tokens while a rival catches up."],
  ["Race", "The first country to switch on a safe superintelligence wins."],
  ["Non-Player Characters", "The AI is a piece on the map that moves on its own and sets off incidents."],
  ["Roll / Spin and Move", "Every year the AI rolls a die to see where it stops."],
  ["Voting", "A pause starts only if every country still in the race votes yes."],
  ["Bluffing", "Building in secret looks like an ordinary investment to everyone else, so an inspection is a guess."],
  ["Take That", "Backing a protest at a rival's data-centre site stops their build if they build this year or next."],
  ["Cooperative Play", "A pause that holds three years (two in a four-year game) is a win for everyone still standing."],
  ["Time Track", "Four, six, eight or ten years from 2027; if nobody switches it on, the last year decides."],
  ["Player Elimination", "Any one of four bars at zero and your country is out."],
  ["Multiple Loss Conditions", "World war, AI takeover, a black token at the centre, economic collapse: four ways for everyone to lose."],
];
const anchor = (name) => name.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/ /g, "-");

const ideas = [
  ["winner", "Langdon Winner", "The political system you choose changes what every card does: artifacts have politics."],
  ["perrow", "Charles Perrow", "Countries are tightly coupled through chips, cloud, cables and labour, so a heavy hit to one runs along its couplings to the next. And every doom token in any bag raises the one world risk everyone shares."],
  ["bostrom", "Nick Bostrom", "The race doesn't end when you get there: it ends when you draw from the bag you filled, and a black token means it does not do what anyone wanted."],
  ["star", "Susan Leigh Star", "The race is fought through infrastructure: data centres, chips, the grid, the cables and the people who label the data, and inspections of all of it."],
  ["bogost", "Ian Bogost", "The rules make an argument: a pause only works if everyone agrees, and a single cheater who isn't caught can end it."],
];

// From The Race (the BMFAFM game): what was taken and where it went.
const fromRace = [
  ["The bag", `Every country has a bag of safe (white) and doom (black) tokens that everyone can see. It starts with ${START_BAG.white} white and ${START_BAG.black} black. Racing cards put doom in, safety cards put safe tokens in.`],
  ["The draw at the centre", "When your AI reaches 100 you may switch on superintelligence and draw one token from your own bag. White, you win everything; black, everyone loses. It replaces the hidden roll the CNA game makes at AGI."],
  ["The three rings", "Chatbots, agents and automated research are stages of the AI bar (40 and 70). Crossing into the next one adds doom tokens to your bag."],
  ["The doom track", "Every doom token added to any bag raises the world's AI risk. At 100 the AI takes over and everyone loses."],
  ["The AI as a piece on the board", "Every year the AI rolls and stops in one country (two at risk 40, three at 70), and that country draws an incident."],
  ["The incident deck", "The AI's deal, a model escaping the sandbox, a safety breakthrough, a data centre fire, a scandal, leaked weights, talent poached and grid strain, plus prompt injection from the database."],
  ["The pause treaty", `The Call for a pause card, a unanimous vote, AI that stops growing while the pause holds, safety that comes cheaper, cards that break it openly, and a shared win after ${PAUSE_YEARS} years (2 in a four-year game).`],
];

export default async function CnaCombined() {
  const { shelves } = await loadDatabase();
  const world = shelves.world;
  const course = courseNotes(shelves);
  const words = classWords(shelves);
  const byId = new Map(world.records.map((r) => [r.id, r]));
  const events = world.events.map(({ id, title, date, where, kind, becomes }) => ({ id, title, date, where, kind, becomes }));
  const eventHref = (id) => `/timeline?show=accidents#${id}`;

  // What the setup says about each country, from its record (or, where the database has no record of it, a real
  // breakdown that happened there).
  const countries = {};
  for (const c of COUNTRIES) {
    const r = c.record?.[1] ? byId.get(c.record[1]) : null;
    const e = c.event ? world.events.find((x) => x.id === c.event) : null;
    const why = (c.why || []).map((w) => ({
      bars: w.bars,
      text: w.text,
      links: [
        ...w.records.filter(([, id]) => byId.has(id)).map((rec) => ({ title: byId.get(rec[1]).title, href: recordHref(rec) })),
        ...(w.event ? world.events.filter((x) => x.id === w.event).map((x) => ({ title: x.title, href: eventHref(x.id) })) : []),
      ],
    }));
    if (r) countries[c.id] = { title: r.title, description: r.description, href: recordHref(c.record), why };
    else if (e) countries[c.id] = { title: e.title, description: `A real breakdown there, on ${e.date}.`, href: eventHref(e.id), why };
    else countries[c.id] = { why };
  }

  // Every record the game names, for the list at the bottom.
  const named = new Map();
  const note = (r) => { if (r?.[1] && byId.has(r[1])) named.set(r[1], { id: r[1], title: byId.get(r[1]).title, href: recordHref(r) }); };
  for (const c of CARDS) for (const r of c.from || []) note(r);
  for (const w of WILDS) note(w.record);
  for (const x of INCIDENTS) note(x.record);
  for (const c of COUNTRIES) note(c.record);
  for (const c of COUPLINGS) note(c.record);
  for (const c of COUNTRIES) for (const w of c.why || []) for (const r of w.records) note(r);
  // Each coupling's sentence is its record's, read here.
  const couplings = Object.fromEntries(COUPLINGS.filter((c) => byId.has(c.record[1])).map((c) => [c.from, { title: byId.get(c.record[1]).title, description: byId.get(c.record[1]).description, href: recordHref(c.record) }]));
  const records = [...named.values()].sort((a, b) => a.title.localeCompare(b.title));
  const breakdowns = events.length;


  return (
    <>
      <SiteHeader current="remix" />
      <main id="main" className="home-shell cx-shell">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/student-games">Student games</Link><span>/</span><span>CNA game, combined</span></nav>

        <Game data={{ events, countries, course, words, couplings }} />


        <section id="built-from" className="cx-rules cx-credit">
          <h2>Built from</h2>
          <p className="cx-note"><b>What is real and what is made up.</b> The labs, leaders, chief executives, generals, spies and hackers in the paper are all made up, and so are their scandals; none is a real lab or person. The breakdowns it cites, and the records behind the countries, couplings and cards, are real and linked to the database.</p>
          <p><b>At its core: the CNA game (branch cna-game, route <Link href="/cna-game">/cna-game</Link>).</b> Its premise, its world map, its five bars, its two world meters, its four kinds of cards, its secret choices revealed at once, its attacks (lethal autonomous weapons among them), its face-down wildcards, its power ranking, its yearly front page in The Daily Compute, its class screen for the projector, and its endings are all here.</p>
          <div className="cx-rules-grid">
            <div className="cx-from-game">
              <h3>What you asked for</h3>
              <ul>
                <li><b>Hidden choices that stay hidden:</b> a cover screen passes the laptop from leader to leader, and the class screen shows who has chosen but never what.</li>
                <li><b>A reveal like Mafia</b> (the party game Dmitry Davidoff made at Moscow State University in 1986, <a href="https://en.wikipedia.org/wiki/Mafia_(party_game)">Wikipedia</a>): night falls, everyone chooses, and in the morning everyone wakes up and a narrator tells what happened.</li>
                <li><b>A simpler front page:</b> one headline and everyone&apos;s card; the rest of the paper opens if you want it.</li>
                <li><b>More countries:</b> Brazil, Kenya and Nigeria join the race.</li>
                <li><b>Make your own leader:</b> a simple face, put together from a few parts.</li>
              </ul>
            </div>
            <div className="cx-from-game">
              <h3>From The Race (the BMFAFM game, <Link href="/race">/race</Link>)</h3>
              <ul>{fromRace.map(([what, how]) => <li key={what}><b>{what}:</b> {how}</li>)}</ul>
            </div>
            <div className="cx-from-game">
              <h3>From Break the data centre</h3>
              <p><b>Public support against a build.</b> In that game a campaign races the building of a data centre: public support at 100 and the build is stopped. Here it is the card <i>Back the protest at their data-centre site</i>: if the country you target builds this year or next (data centres, a space data centre, or a rush to AGI), the protest wins: they pay for the build and get no AI. If they aren&apos;t building yet, the campaign costs them 3 allies now and waits for their next build. It comes from the database&apos;s <Link href={recordHref(["people", "local-communities"])}>communities near data centres</Link> and <Link href={recordHref(["people", "data-center-watch"])}>Data Center Watch</Link>. Mechanic: <Link href="/mechanics#take-that">Take That</Link>.</p>
            </div>
            <div className="cx-from-game">
              <h3>From Normal Accidents (<Link href="/normal-accidents">/normal-accidents</Link>)</h3>
              <p><b>Failures run along couplings.</b> When a country takes a heavy hit (10 or more off one bar), every country it supplies loses some of the same bar:</p>
              <ul>{COUPLINGS.map((c) => { const r = couplings[c.from]; return <li key={c.from}>{COUNTRIES.find((x) => x.id === c.from).name} → {c.to.map((id) => COUNTRIES.find((x) => x.id === id).name).join(", ")}, through {c.what}: <Link href={r.href}>{r.title}</Link>. {r.description}</li>; })}</ul>
              <p><b>Build in slack</b> (Perrow&apos;s <Link href={course["complexity-and-coupling"]?.href || "/database/course"}>complexity and coupling</Link>, as a move): a reinforce card. Second suppliers and stockpiles mean a failure elsewhere no longer runs into your country along a coupling, for the rest of the game. It costs 10 economy: slack is the efficiency you give up.</p>
            </div>
            <div>
              <h3>Mechanics, from the <Link href="/mechanics">list</Link></h3>
              <ul>{mechanics.map(([m, why]) => <li key={m}><Link href={`/mechanics#${anchor(m)}`}>{m}</Link>: {why}</li>)}</ul>
            </div>
            <div>
              <h3>Ideas, from the <Link href="/cards">idea cards</Link></h3>
              <ul>{ideas.map(([slug, name, why]) => <li key={slug}><Link href={`/cards/${slug}`}>{name}</Link>: {why}</li>)}</ul>
              <h3>Real breakdowns, from the database</h3>
              <p>The bad half of the wildcard deck is the {breakdowns} real breakdowns on the <Link href="/timeline?show=accidents">timeline</Link> (October 20 to November 22, 2026): hacks, outages, cut cables and grid failures. Turn one over and it happens again, to you. What it does depends on what it became in the database: a hack hits cybersecurity, a grid failure the economy, a leak of model weights your AI and the world&apos;s risk.</p>
            </div>
            <div>
              <h3>From the course</h3>
              <p>These ideas come up in play, in the morning and in the paper, at the moment the game acts them out: once each a game.</p>
              <ul>{Object.values(course).map((c) => <li key={c.id}><Link href={c.href}>{c.title}</Link>: {c.description}{c.reading && <> (<Link href={c.reading.href}>{c.reading.title}</Link>{c.reading.week ? `, week of ${c.reading.week}` : ""})</>}</li>)}</ul>
              <h3>Your cards, from September 28</h3>
              <p>Words from the cards the class wrote and sorted, in the <Link href="/database/card-index">card index</Link>, and where they are in the game:</p>
              <ul>{words.map((w) => <li key={w.text}><b>{w.text}</b>{w.pile ? ` (${w.pile} pile)` : ""}: {w.where}</li>)}</ul>
            </div>
            <div>
              <h3>Records, from the <Link href="/database">database</Link></h3>
              <p className="cx-from">{records.map((r) => <Link key={r.id} href={r.href}>{r.title}</Link>)}</p>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

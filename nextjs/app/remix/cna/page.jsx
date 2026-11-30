import Link from "next/link";
import { SiteFooter, SiteHeader } from "../../components/Chrome.jsx";
import { loadDatabase } from "../../database/load.mjs";
import Game from "./Game.jsx";
import { CARDS, COUNTRIES, COUPLINGS, INCIDENTS, KINDS, PAUSE_YEARS, START_BAG, WILDS, recordHref } from "./engine.mjs";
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
  ["Bluffing", "Building in secret: your card shows only as a sealed envelope."],
  ["Take That", "Backing a protest at a rival's data-centre site stops their build if they build that year."],
  ["Cooperative Play", "A pause that holds three years is a win for everyone still standing."],
  ["Time Track", "Six, eight or ten years from 2027; if nobody switches it on, the last year decides."],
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
  ["The pause treaty", `The Call for a pause card, a unanimous vote, AI that stops growing while the pause holds, safety that comes cheaper, cards that break it openly, and a shared win after ${PAUSE_YEARS} years.`],
];

export default async function CnaCombined() {
  const { shelves } = await loadDatabase();
  const world = shelves.world;
  const byId = new Map(world.records.map((r) => [r.id, r]));
  const events = world.events.map(({ id, title, date, where, kind, becomes }) => ({ id, title, date, where, kind, becomes }));
  const eventHref = (id) => `/timeline?show=accidents#${id}`;

  // What the setup says about each country, from its record (or, where the database has no record of it, a real
  // breakdown that happened there).
  const countries = {};
  for (const c of COUNTRIES) {
    const r = c.record?.[1] ? byId.get(c.record[1]) : null;
    const e = c.event ? world.events.find((x) => x.id === c.event) : null;
    if (r) countries[c.id] = { title: r.title, description: r.description, href: recordHref(c.record) };
    else if (e) countries[c.id] = { title: e.title, description: `A real breakdown there, on ${e.date}.`, href: eventHref(e.id) };
  }

  // Every record the game names, for the list at the bottom.
  const named = new Map();
  const note = (r) => { if (r?.[1] && byId.has(r[1])) named.set(r[1], { id: r[1], title: byId.get(r[1]).title, href: recordHref(r) }); };
  for (const c of CARDS) for (const r of c.from || []) note(r);
  for (const w of WILDS) note(w.record);
  for (const x of INCIDENTS) note(x.record);
  for (const c of COUNTRIES) note(c.record);
  for (const c of COUPLINGS) note(c.record);
  const records = [...named.values()].sort((a, b) => a.title.localeCompare(b.title));
  const breakdowns = events.length;

  const intro = (
    <div className="cx-introwrap">
          <header className="home-heading">
            <p className="eyebrow">A combined game: the CNA game at the core</p>
            <h1>CNA game, combined</h1>
          </header>
          <div className="cx-intro">
            <p><b>How to play, in a minute.</b> You lead a country in the AI race. Set up below: make your leader, pick a country and a political system. Every year each leader is dealt a hand of seven cards and plays one in secret: pass the laptop, and everyone else watches the class screen. Then night falls, and in the morning the narrator tells what everyone did.</p>
            <p>Keep all four of your bars above zero (safety, cybersecurity, allies, economy) while your AI climbs. Racing ahead puts black doom tokens in your bag; safety work puts white ones in. At 100 AI you may switch on superintelligence and draw one token: white, you win; black, everyone loses. Or call for a pause: if every country votes yes and it holds {PAUSE_YEARS} years, everyone still standing shares the win.</p>
          </div>
    </div>
  );
  const rules = (
    <div className="cx-rules">
          <div className="cx-rules-grid">
            <div>
              <h3>Your bars and your bag</h3>
              <ul>
                <li><b>AI progress:</b> the race, in stages: chatbots, agents from 40, automated research from 70. Each new stage adds doom tokens to your bag. At 100 you may switch on superintelligence.</li>
                <li><b>AI safety:</b> at 0 your own AI goes rogue.</li>
                <li><b>Cybersecurity:</b> how hard you are to hack. At 0 you are out.</li>
                <li><b>Allyship:</b> your friends in the world. At 0 your leader is assassinated.</li>
                <li><b>Economy:</b> pays for everything. At 0 you collapse.</li>
                <li><b>The bag:</b> safe and doom tokens. The draw at the centre comes from your own bag, so what you put in it is what you get.</li>
              </ul>
            </div>
            <div>
              <h3>The cards</h3>
              <p><b>Your hand:</b> every year each leader is dealt seven cards: two attacks, two to develop AI, two to reinforce, and a wildcard. One of them always helps your weakest bar. The countries the game runs choose from every card.</p>
              <ul>{Object.entries(KINDS).map(([k, v]) => <li key={k} className={`k-${k}`}><b className="cx-dot">{v.label}:</b> {v.copy}</li>)}</ul>
              <p>A wildcard is three face-down cards: half are good news, half are real breakdowns from the database that now happen to you. Lethal autonomous weapons are the strongest attack, and the most dangerous for everyone: two doom tokens go in your bag.</p>
              <p>Cards resolve in order: protests, then reinforce, then develop, then wildcards, then attacks. So a protest can stop a build the same year, shoring up your defences protects you the same year, and an inspection catches what was built in secret that year. A successful hack, attack or assassination makes the target lose next year&apos;s turn.</p>
              <p><b>Knock-on failures:</b> a heavy hit (10 or more off one bar) runs along the country&apos;s couplings, so Taiwan&apos;s trouble reaches everyone who buys its chips. See the list under Built from.</p>
            </div>
            <div>
              <h3>The AI and the pause</h3>
              <ul>
                <li><b>The AI</b> rolls every year and stops in one country, or more as the world gets riskier. That country draws an incident.</li>
                <li><b>A pause</b> is called with a card and voted on the next year, by everyone at once. It needs every yes. While it holds, AI doesn&apos;t grow and safe tokens come easier.</li>
                <li><b>Breaking it:</b> play a card that grows AI and the pause ends, openly, for 10 allies. Or build in secret and hope nobody inspects you.</li>
              </ul>
            </div>
            <div>
              <h3>The news, the ranking and the class screen</h3>
              <ul>
                <li><b>Night and morning:</b> when the last leader has chosen, night falls; in the morning the narrator reads out what happened.</li>
                <li><b>The Daily Compute:</b> then the year&apos;s front page: one headline and everyone&apos;s card, and, if you open it, the rest of the paper, with a cast of made-up leaders, CEOs, spies and hackers, the AI&apos;s stops and a table of how every country&apos;s points changed.</li>
                <li><b>Power:</b> one number for how well a country is doing: 40% AI progress, 40% its four survival bars, and 20% its weakest bar. It doesn&apos;t count the bag, so the country at the top may be the one most likely to draw black.</li>
                <li><b>The class screen:</b> open it from the button above the game and put it on the projector. It follows the game and never shows the cards being chosen.</li>
              </ul>
            </div>
            <div>
              <h3>The endings</h3>
              <ul>
                <li><b>One country wins:</b> it switches on superintelligence and draws white, or is the last one standing, or leads when time runs out.</li>
                <li><b>Some countries win:</b> a pause holds {PAUSE_YEARS} years, or several draw white the same year, or several end the last year close together at the front with allies to spare.</li>
                <li><b>Everyone loses:</b> a black token at the centre, the AI taking over (risk 100), world war (tension 100), or every economy giving out at once.</li>
              </ul>
            </div>
          </div>
    </div>
  );

  return (
    <>
      <SiteHeader current="remix" />
      <main id="main" className="home-shell cx-shell">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/student-games">Student games</Link><span>/</span><span>CNA game, combined</span></nav>

        <Game data={{ events, countries }} intro={intro} rules={rules} />


        <section className="cx-rules cx-credit">
          <h2>Built from</h2>
          <p><b>At its core: the CNA game (branch cna-game, route <Link href="/cna-game">/cna-game</Link>).</b> Its premise, its world map, its five bars, its two world meters, its four kinds of cards, its secret choices revealed at once, its attacks (lethal autonomous weapons among them), its face-down wildcards, its power ranking, its yearly front page in The Daily Compute, its class screen for the projector, and its endings are all here.</p>
          <div className="cx-rules-grid">
            <div className="cx-from-game">
              <h3>What you asked for</h3>
              <ul>
                <li><b>Hidden choices that stay hidden:</b> a cover screen passes the laptop from leader to leader, and the class screen shows who has chosen but never what.</li>
                <li><b>A reveal like Mafia:</b> night falls, everyone chooses, and in the morning everyone wakes up and a narrator tells what happened.</li>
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
              <p><b>Public support against a build.</b> In that game a campaign races the building of a data centre: public support at 100 and the build is stopped. Here it is the card <i>Back the protest at their data-centre site</i>: if the country you target builds that year, the protest wins, and they pay for a building they don&apos;t get. It comes from the database&apos;s <Link href={recordHref(["people", "local-communities"])}>communities near data centres</Link> and <Link href={recordHref(["people", "data-center-watch"])}>Data Center Watch</Link>. Mechanic: <Link href="/mechanics#take-that">Take That</Link>.</p>
            </div>
            <div className="cx-from-game">
              <h3>From Normal Accidents (<Link href="/normal-accidents">/normal-accidents</Link>)</h3>
              <p><b>Failures run along couplings.</b> When a country takes a heavy hit (10 or more off one bar), every country it supplies loses some of the same bar:</p>
              <ul>{COUPLINGS.map((c) => { const r = byId.get(c.record[1]); return <li key={c.from}>{COUNTRIES.find((x) => x.id === c.from).name} → {c.to.map((id) => COUNTRIES.find((x) => x.id === id).name).join(", ")}, through {c.what} (<Link href={recordHref(c.record)}>{r?.title || c.record[1]}</Link>)</li>; })}</ul>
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

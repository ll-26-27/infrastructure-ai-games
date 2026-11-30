import Link from "next/link";
import { SiteFooter, SiteHeader } from "../../components/Chrome.jsx";
import Game from "./Game.jsx";
import { ARGS, OFFERS } from "./board.mjs";
import { ACTIONS, EVENTS } from "./town.mjs";
import "./bdx.css";

export const metadata = {
  title: "Break the data centre, combined",
  description: "The Break the data centre group's 3D game, with a town paper after every turn from the CNA game and a bag of tokens from The Race.",
};

// What this combined version adds to the group's game, and which game each idea comes from.
const CHANGED = [
  ["The town's bag when the data centre opens", "from The Race", "the town fills a bag in part one: a white token for every 20 points of public support, a black one for each turn the data centre opened early. Before you walk in, the table draws one. White, a friend on the night shift looks the other way and suspicion rises at half speed; black, the night shift is doubled and it rises half again as fast"],
  ["A class screen", "from the CNA game", "open /remix/break-the-datacentre/screen in a second window of the same browser and put it on the projector: it follows the game for the room, with the part, the turn, action points, build and support, the last thing that happened, the front page and the ending, and never anything secret"],
  ["The town's paper after every turn", "from the CNA game", "when you end a turn at the clock tower, the builders' event card becomes the front page of The Ledger, the paper in the group's own town: your best move that turn as the headline, where the build and support stand, and the builders' card with its real case. Every ending has the morning-after front page too"],
];

const href = (rec) => `/database/world/${rec[0]}#${rec[1]}`;

// The records part two is built from (part one's are read from the rules).
const inside = [
  ["energy", "electricity-grid", "The electricity grid", "the main power feed"],
  ["datacentres", "cooling", "Cooling", "the chilled-water loop"],
  ["datacentres", "data-centre-water-use", "Data centre water use", "the cooling tower fan"],
  ["energy", "onsite-gas-for-data-centres", "On-site gas power for data centres", "the backup generator"],
  ["risks", "an-outage", "An outage", "the fibre uplink"],
  ["people", "security-teams", "Security teams", "the guards"],
  ["people", "hackers", "Hackers", "you, inside"],
  ["compute", "nvidia", "Nvidia", "your disguise: you dress like the chip boss, so nobody questions you"],
  ["compute", "nvidia-gb200-nvl72", "Nvidia GB200 NVL72 rack", "the server racks in the hall"],
];

const mechanics = [
  ["Action Points", "/mechanics#action-selection", "three a turn in part one"],
  ["Chance Elements", "/mechanics#schell-mechanic-elements", "every lobbying and legal action is a roll, and public support improves the odds"],
  ["Deadline", "/mechanics#turns--time", "eight turns to stop the build"],
  ["Variable Phase Order", "/mechanics#turns--time", "losing part one sends you to a different game, part two"],
  ["Jumping", "/mechanics#space--movement", "the 3D platforming inside the data centre: trenches, crates, stairs and gantries"],
  ["Movement", "/mechanics#space--movement", "you walk the aisles of a 3D hall, between and around the racks"],
  ["Real-Time / No Turns", "/mechanics#turns--time", "part two runs in real time"],
  ["Secret Traitor", "/mechanics#hidden-info--deduction", "you are the impostor on the night shift"],
  ["Hidden Movement", "/mechanics#hidden-info--deduction", "the guards can't see through racks, so you sabotage out of their line of sight"],
  ["Social Deduction", "/mechanics#hidden-info--deduction", "the shift's vote when suspicion hits 100%"],
  ["Asymmetric Gameplay", "/mechanics#player-powers--asymmetry", "an activist outside, a saboteur inside"],
  ["Open World", "/mechanics#space--movement", "part one is a town you walk around freely, going into buildings to act"],
  ["Pick-Up and Deliver", "/mechanics#space--movement", "flyers to collect around the town, each worth a point of support"],
  ["Negotiation", "/mechanics#social--negotiation", "the boardroom: each member has a worry, and the right argument answers it"],
  ["Dialogue Tree", "/mechanics#social--negotiation", "three arguments to choose from, and the member's reply"],
  ["Voting", "/mechanics#social--negotiation", "the board's vote at the end"],
  ["Avoiding Unkillable Objects", "/mechanics#challenge--difficulty", "the private lounge: dodge every deal for 20 seconds"],
];

const ideas = [
  ["Susan Leigh Star", "/cards/star", "infrastructure becomes visible when it breaks: the whole game is about making a building nobody looks at break"],
  ["Charles Perrow", "/cards/perrow", "tight coupling: the five sabotaged systems fail into each other at the end"],
  ["Langdon Winner", "/cards/winner", "the decisions that matter are made before the building exists, in zoning, permits and power rules, which is where part one takes place"],
];

export default function BreakTheDataCentre() {
  return (
    <>
      <SiteHeader current="remix" />
      <main id="main" className="home-shell bdx-shell">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/games">Games</Link><span>/</span><span>Break the data centre, combined</span></nav>
        <header className="home-heading">
          <p className="eyebrow">A combined game · Break the data centre at its core</p>
          <h1>Break the data centre, combined</h1>
        </header>
        <p className="bdx-intro">Data centres are going up everywhere. First you walk around a 3D town and try to stop one from outside, with the tools neighbours really use: council votes, lawsuits, permit challenges, tax fights and grid rules. You can watch the site rise behind the fence every turn. If the calculus goes against you and the building opens, the game changes: you walk into a 3D server hall dressed as the chip boss, an impostor on the night shift, and you have to break it from within. Both parts start with a tutorial that walks you through every step. And there is a secret: a lift to the boardroom, where you can talk the company into taking the whole thing apart, if you can resist what is in the private lounge.</p>

        <Game />

        <section className="bdx-sources" id="what-changed">
          <h2>What changed, and from where</h2>
          <p className="bdx-note">At its core is the Break the data centre group&apos;s own game, as they made it on November 23: the 3D town, the site rising behind the fence, the secret lift to the boardroom and the private lounge, and part two inside the data centre as the impostor on the night shift. Their game is also in <Link href="/originals">Originals</Link>, at <Link href="/break-the-datacentre">/break-the-datacentre</Link>, exactly as they left it. Here, ideas from the other groups&apos; games are folded in:</p>
          <ul className="bdx-changed">
            {CHANGED.map(([what, from, how]) => <li key={what}><strong>{what}</strong> ({from}): {how}</li>)}
          </ul>
        </section>

        <section className="bdx-sources" id="built-from">
          <h2>Built from</h2>
          <div className="bdx-cols">
            <div>
              <h3>Part one: the actions</h3>
              <ul>{ACTIONS.map((a) => <li key={a.id}><strong>{a.name}</strong>: <Link href={href(a.rec)}>{a.rec[2]}</Link></li>)}</ul>
              <h3>Part one: the event cards</h3>
              <ul>{EVENTS.filter((e) => e.rec).map((e) => <li key={e.name}><strong>{e.name}</strong>: <Link href={href(e.rec)}>{e.rec[2]}</Link></li>)}</ul>
            </div>
            <div>
              <h3>Part two: inside</h3>
              <ul>{inside.map(([c, id, title, what]) => <li key={id}><strong>{what[0].toUpperCase() + what.slice(1)}</strong>: <Link href={href([c, id])}>{title}</Link></li>)}</ul>
              <h3>The secret boardroom: the arguments</h3>
              <ul>{Object.values(ARGS).map((a) => <li key={a.rec[1]}><Link href={href(a.rec)}>{a.rec[2]}</Link></li>)}</ul>
              <h3>The private lounge: the deals</h3>
              <ul>{OFFERS.filter((o) => o.rec).map((o) => <li key={o.text}><strong>{o.text}</strong>: <Link href={href(o.rec)}>{o.rec[2]}</Link></li>)}</ul>
              <h3>Mechanics</h3>
              <ul>{mechanics.map(([name, link, how]) => <li key={name}><Link href={link}>{name}</Link>: {how}</li>)}</ul>
              <h3>Ideas</h3>
              <ul>{ideas.map(([name, link, how]) => <li key={name}><Link href={link}>{name}</Link>: {how}</li>)}</ul>
            </div>
          </div>
          <p className="bdx-note">The actions and events are simplified from real cases in the database; the odds and numbers are the game&apos;s, not measurements. The game borrows the running and jumping of platform games and the hidden saboteur of social deduction games, with its own characters and art. The board, the company, its vote and the lounge are fiction; the arguments made in the boardroom come from the records listed above.</p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

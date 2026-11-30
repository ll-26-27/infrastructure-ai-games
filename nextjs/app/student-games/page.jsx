import Link from "next/link";
import { SiteFooter, SiteHeader } from "../components/Chrome.jsx";
import { all, remixes } from "./remixes.mjs";

export const metadata = {
  title: "Student games",
  description: "The games the groups made on November 23, three combined versions, each built around one group's game with ideas from the other two, and one game made from all of them.",
};

// The groups' own games, at the routes they chose, kept exactly as each group left them. A game we have no copy of
// shows as a tile you can't open; set `ready: true` once it is here.
const games = [
  { href: "/cna-game", title: "CNA game", copy: "A strategy game about AI spreading around the world and the work of keeping it safe.", from: "the cna-game branch", ready: true },
  { href: "/race", title: "The Race", copy: "A board game about racing to superintelligence: two states and three labs, a doom track, and a bag that decides how it ends.", from: "the BMFAFM branch", ready: true },
  { href: "/break-the-datacentre", title: "Break the data centre", copy: "Stop a data centre being built, and if you can't, break it from inside. This group's own files never reached us, so there is no copy to open here. Push them as a branch named break-the-datacentre and they will be.", ready: false },
];

function Tiles({ items, start, label }) {
  return (
    <nav className="tiles" aria-label={label}>
      {items.map(({ name, href, title, copy, from, ready }, index) => {
        const plan = name && <Link className="tile-plan" href={`/student-games/plans/${name}`}>The plan</Link>;
        return (
          <div className={ready ? "tile tile-open" : "tile tile-empty"} key={href}>
            <span className="tile-number">{String(start + index).padStart(2, "0")}</span>
            <strong>{ready ? <Link className="tile-link" href={href}>{title}</Link> : title}</strong>
            <span className="tile-copy">{copy}</span>
            {from && <span className="tile-note">From {from}</span>}
            {!ready && <span className="tile-note">Not here yet</span>}
            {ready && plan && <span className="tile-actions"><span className="tile-play" aria-hidden="true">Play</span>{plan}</span>}
            {!(ready && plan) && plan}
          </div>
        );
      })}
    </nav>
  );
}

export default function StudentGamesPage() {
  return (
    <>
      <SiteHeader current="student-games" />
      <main id="main" className="home-shell">
        <header className="home-heading">
          <p className="eyebrow">November 23 to November 30</p>
          <h1>Student games</h1>
        </header>
        <article className="prose home-intro">
          <p>On November 23 each group designed a game about AI and infrastructure: its characters, its resources, its board, its rules and what it argues. Seven games have come out of that day's work, in three kinds.</p>
          <p>First, the games as you made them, kept exactly as you left them. Then three combined versions: each is built around one group's game, adds what that group said it wanted next, and folds in ideas from the other two. Last, one game made from all three and from the course itself. We play them on Monday, November 30, at 12:45.</p>
        </article>
        <h2 className="sg-heading">Your games, as you made them</h2>
        <Tiles items={games} start={1} label="The groups' own games" />
        <h2 className="sg-heading">Your games, with the other groups' ideas</h2>
        <Tiles items={remixes} start={4} label="Combined games" />
        <h2 className="sg-heading">All of it in one game</h2>
        <Tiles items={all} start={7} label="The game made from all three" />
      </main>
      <SiteFooter />
    </>
  );
}

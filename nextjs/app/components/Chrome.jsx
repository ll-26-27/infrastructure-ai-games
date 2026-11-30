import Link from "next/link";
import { getRoot, site } from "../../lib/content.mjs";

// The site's sections, in order: the home page shows one tile for each, and the header links them. A section is a
// folder in content/ (content/why/ is /why), a route in app/ (app/game/ is /game), or both. To add your own game to
// the nav, add a line here with `route: true`, for example:
//   { slug: "my-game", title: "My game", short: "My game", copy: "One sentence on the game.", route: true },
export const sections = [
  { slug: "database", title: "Database", short: "Database", copy: "Your cards from September 28 as a database, with the course and the world of AI and its infrastructure beside them." },
  { slug: "mechanics", title: "Mechanics", short: "Mechanics", copy: "Game mechanics, grouped by kind: the name of each and what it is." },
  { slug: "inspirations", title: "Inspirations", short: "Inspirations", copy: "Ideas from thinkers, the history of war, conquest and building games, visions of AI taking over, and a gallery of games." },
  { slug: "timeline", title: "Timeline", short: "Timeline", copy: "Real breakdowns up to today, then what people have predicted AI will do." },
  { slug: "challenges", title: "Challenges", short: "Challenges", copy: "Today's tasks: make a piece of a game, or as many pieces as you can." },
  { slug: "race", title: "The Race", short: "The Race", copy: "A board game about racing to superintelligence: the board and the five player screens, with the full rules.", route: true },
  { slug: "normal-accidents", title: "Normal Accidents", short: "Normal Accidents", copy: "Keep the system that runs AI going through a month of real accidents, where every failure runs down the couplings to the next.", route: true },
  { slug: "countdown", title: "Your games", short: "Your games", copy: "The games built from yours, from Monday, November 30, at 12:45." },
  { slug: "cna-game", title: "CNA game", short: "CNA game", copy: "Our game about AI and infrastructure, piece by piece.", route: true },
  { slug: "break-the-datacentre", title: "Break the data centre", short: "Break the data centre", copy: "Stop a data centre being built; if you can't, take a job inside and break it as the impostor on the night shift.", route: true },
  { slug: "essay", title: "Essay: The winning line", short: "Essay", copy: "What games argue through their rules, what they teach instead, and what the seven games this class has say about infrastructure and the AI race." },
  { slug: "manifesto", title: "Manifesto: Who gets a turn?", short: "Manifesto", copy: "Seven demands for students playing and making games about infrastructure, from the landlord who collects the rent to the worker who inherits the night shift." },
  { slug: "student-games", title: "Student games", short: "Student games", copy: "Seven games: yours as you made them, three combined versions, and one game made from all of them.", route: true },
];

// The sections that are routes in app/ rather than folders in content/. Listed here, not looked up on disk, because
// app/'s source files are not on the server once the site is deployed.
const routes = new Set(["challenges", "database", "mechanics", "inspirations", "timeline", "countdown", "game", "games", "originals", "essay", "gallery", "graphs", "remix", "student-games"]);

// The header links only these. Everything else sits under one of them (see parent below), and the home page
// still shows a tile for every section.
const nav = [
  { slug: "database", short: "Database" },
  { slug: "inspirations", short: "Inspirations" },
  { slug: "originals", short: "Originals" },
  { slug: "games", short: "Games" },
  { slug: "essay", short: "Essay" },
  { slug: "manifesto", short: "Manifesto" },
];

// The sections that have something in them yet: a content folder or a route.
export async function readySections() {
  const folders = new Set((await getRoot()).folders.map((folder) => folder.slug));
  const ready = new Set();
  for (const { slug, route } of sections) if (route || folders.has(slug) || routes.has(slug)) ready.add(slug);
  return ready;
}

// Pages that live under a nav link without being its own: the kit's collections are in Inspirations, every game is in Games.
const parent = {
  cards: "inspirations", "games-history": "inspirations", takeover: "inspirations", gallery: "inspirations", stories: "inspirations",
  mechanics: "inspirations", timeline: "inspirations", challenges: "inspirations", graphs: "inspirations",
  countdown: "games", remix: "games", "student-games": "games", "normal-accidents": "games", race: "originals", "cna-game": "originals", "break-the-datacentre": "originals", game: "inspirations",
};

export async function SiteHeader({ current = "" }) {
  current = parent[current] || current;
  return (
    <header className="site-header">
      <Link className="wordmark" href="/">
        {site.title} <span>{site.label}</span>
      </Link>
      <nav aria-label="Main navigation">
        {nav.map(({ slug, short }) => <Link key={slug} href={`/${slug}`} aria-current={current === slug ? "page" : undefined}>{short}</Link>)}
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <Link href="/">{site.title}</Link>
      <span>{site.term}</span>
    </footer>
  );
}

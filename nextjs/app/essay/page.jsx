import { readFile } from "node:fs/promises";
import path from "node:path";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "../components/Chrome.jsx";
import Markdown from "../components/Markdown.jsx";
import { AgiRoll, Approvals, BreakOdds, RaceBag, TownBag } from "./Embeds.jsx";
import "./essay.css";

// The essay is edited while the app runs; always read the current file.
export const dynamic = "force-static"; // read essay.md at build time: app/ source files are not on the server once deployed

const TITLE = "The winning line";
const DESCRIPTION = "An essay on what games argue, what they teach instead, and what the seven games this class has say through their rules about infrastructure and the AI race.";

export const metadata = { title: TITLE, description: DESCRIPTION };

// The essay is essay.md, beside this file. A line like ::embed race-bag:: in it is replaced by a live part of a game:
// the figures below, by name. A name that isn't here is left out.
const EMBEDS = {
  "race-bag": { Part: RaceBag, title: "The Race: your bag", caption: "The bag, the gates and the price of safety, with the numbers from the group's own rules. Walk straight in, or try to make the draw an even bet first.", href: "/race", play: "Play The Race" },
  "cna-roll": { Part: AgiRoll, title: "The CNA game: the hidden roll", caption: "The rule that decides the ending in the CNA group's game. Move the safety bar and watch where the risk stops.", href: "/cna-game", play: "Play the CNA game" },
  "break-odds": { Part: BreakOdds, title: "Break the data centre: what support buys", caption: "Every action in part one, from the group's rules. Public support stops nothing by itself; move it and see what it changes.", href: "/break-the-datacentre", play: "Play Break the data centre" },
  "town-bag": { Part: TownBag, title: "Break the data centre, combined: the town's bag", caption: "The bag from the combined game, as it appears there. Set how part one went, then draw.", href: "/remix/break-the-datacentre", play: "Play the combined game" },
  "na-approve": { Part: Approvals, title: "Normal Accidents: the agent's proposal", caption: "Approve, stop, or spend an action to look at the next marble first, as the operator can from the fourth round on. Count how often approving is the wrong call, what looking costs, and what the game does on the fourth approval.", href: "/normal-accidents", play: "Play Normal Accidents" },
};

// The H2s of the essay, as links above its text: the same slugs rehype-slug gives the headings.
function contents(markdown) {
  return [...markdown.matchAll(/^##\s+(.+)$/gm)].map((m) => {
    const text = m[1].replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "").trim();
    return { text, id: text.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/ /g, "-") };
  });
}

export default async function EssayPage() {
  const raw = await readFile(path.join(process.cwd(), "app", "essay", "essay.md"), "utf8");
  const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");
  // Odd pieces are the names of embeds; even pieces are Markdown.
  const pieces = body.split(/^::embed ([a-z0-9-]+)::[ \t]*$/m);
  const sections = contents(body);

  return (
    <>
      <SiteHeader current="essay" />
      <main id="main" className="article-shell">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span>Essay</span></nav>
        <header className="article-heading">
          <p className="eyebrow">An essay about the games</p>
          <h1>{TITLE}</h1>
          <p className="lede">{DESCRIPTION}</p>
        </header>
        {sections.length >= 4 && (
          <nav className="page-contents" aria-label="On this page">
            <p className="eyebrow">On this page</p>
            <ol>{sections.map((h) => <li key={h.id}><a href={`#${h.id}`}>{h.text}</a></li>)}</ol>
          </nav>
        )}
        {pieces.map((piece, i) => {
          if (i % 2 === 0) return piece.trim() ? <article className="prose" key={i}><Markdown doc={{ content: piece, dir: "essay" }} /></article> : null;
          const embed = EMBEDS[piece];
          if (!embed) return null;
          const { Part, title, caption, href, play } = embed;
          return (
            <figure className="es-figure" key={i}>
              <p className="eyebrow">{title}</p>
              <Part />
              <figcaption>{caption} <Link href={href}>{play} →</Link></figcaption>
            </figure>
          );
        })}
      </main>
      <SiteFooter />
    </>
  );
}

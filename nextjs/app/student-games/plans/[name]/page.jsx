import { readFile } from "node:fs/promises";
import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "../../../components/Chrome.jsx";
import Markdown from "../../../components/Markdown.jsx";
import { plans as remixes } from "../../remixes.mjs";

// Each game's plan is the PLAN.md beside the game, in its folder inside app/. The pages are made when the site is
// built, so the plans don't need to be on the server afterwards. A game with no PLAN.md has no plan page.
export const dynamicParams = false;

export function generateStaticParams() {
  return remixes.map(({ name }) => ({ name }));
}

async function readPlan(dir) {
  try {
    return await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "app", ...dir.split("/"), "PLAN.md"), "utf8");
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { name } = await params;
  const remix = remixes.find((item) => item.name === name);
  return { title: remix ? `${remix.title}: the plan` : "Plan" };
}

export default async function PlanPage({ params }) {
  const { name } = await params;
  const remix = remixes.find((item) => item.name === name);
  const content = remix && (await readPlan(remix.dir));
  if (!content) notFound();
  return (
    <>
      <SiteHeader current="student-games" />
      <main id="main" className="article-shell">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span className="breadcrumb-step"><span>/</span><Link href="/student-games">Student games</Link></span>
          <span>/</span><span>{remix.title}: the plan</span>
        </nav>
        <header className="article-heading">
          <p className="eyebrow">The plan</p>
          <h1>{remix.title}</h1>
          <p className="lede">What this game is built around, and what it takes from the other groups' games.</p>
        </header>
        <article className="prose">
          <Markdown doc={{ content }} />
        </article>
      </main>
      <SiteFooter />
    </>
  );
}

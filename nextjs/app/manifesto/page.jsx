import { readFile } from "node:fs/promises";
import path from "node:path";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "../components/Chrome.jsx";
import Markdown from "../components/Markdown.jsx";
import "./manifesto.css";

// The manifesto's words live in content/manifesto/README.md; this page sets them as a manifesto, in big type.
// Read at build time, like the essay.
export const dynamic = "force-static";

async function load() {
  const raw = await readFile(path.join(process.cwd(), "content", "manifesto", "README.md"), "utf8");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  const field = (name) => m?.[1].match(new RegExp(`^${name}:\\s*"?(.*?)"?\\s*$`, "m"))?.[1] || "";
  return { title: field("title") || "Manifesto", description: field("description"), body: m ? raw.slice(m[0].length) : raw };
}

export async function generateMetadata() {
  const { title, description } = await load();
  return { title, description };
}

export default async function ManifestoPage() {
  const { title, description, body } = await load();
  return (
    <>
      <SiteHeader current="manifesto" />
      <main id="main" className="mf-shell">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span>Manifesto</span></nav>
        <header className="mf-head">
          <p className="mf-kicker">A manifesto</p>
          <h1 className="mf-title">{title}</h1>
          {description && <p className="mf-lede">{description}</p>}
        </header>
        <article className="prose mf-body"><Markdown doc={{ content: body, dir: "manifesto" }} /></article>
        <p className="mf-also">The long version, with the arguments and the evidence: <Link href="/essay">the essay</Link>.</p>
      </main>
      <SiteFooter />
    </>
  );
}

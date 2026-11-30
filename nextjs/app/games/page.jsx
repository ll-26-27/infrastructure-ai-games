import Link from "next/link";
import { SiteFooter, SiteHeader } from "../components/Chrome.jsx";
import CountdownHero from "../countdown/Hero.jsx";

export const metadata = { title: "Games" };

// The four games, open now: the same cards the front page shows once the countdown runs out.
export default function GamesPage() {
  return (
    <>
      <SiteHeader current="games" />
      <CountdownHero as="main" id="main" open>
        <p className="cd-more">The groups' own games, and the plan behind each combined game: <Link href="/student-games">Student games</Link>.</p>
      </CountdownHero>
      <SiteFooter />
    </>
  );
}

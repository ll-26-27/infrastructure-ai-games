import { SiteFooter, SiteHeader } from "../components/Chrome.jsx";
import CountdownHero, { originals } from "../countdown/Hero.jsx";

export const metadata = { title: "Originals" };

// The games the three groups made at the workshop on November 23, as each group left them.
export default function OriginalsPage() {
  return (
    <>
      <SiteHeader current="originals" />
      <CountdownHero as="main" id="main" open list={originals} heading="The games you made." line="The three games from the workshop on November 23, as each group left them." />
      <SiteFooter />
    </>
  );
}

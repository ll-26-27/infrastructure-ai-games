import { SiteFooter, SiteHeader } from "../components/Chrome.jsx";
import CountdownHero from "./Hero.jsx";

export const metadata = { title: "Your games" };

// The page the black cards point to. The same countdown is the front page of the site.
export default function CountdownPage() {
  return (
    <>
      <SiteHeader current="countdown" />
      <CountdownHero as="main" id="main" />
      <SiteFooter />
    </>
  );
}

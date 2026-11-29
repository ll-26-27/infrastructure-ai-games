import { SiteFooter, SiteHeader } from "../components/Chrome.jsx";
import { sectionVisuals } from "../../lib/visuals.mjs";
import Countdown from "./Countdown.jsx";
import "./countdown.css";

export const metadata = { title: "Your game" };

// The page the black cards point to. Until the target time it shows a countdown; after it, the four games.
const target = "2026-11-30T12:45:00-05:00";
const games = [
  { href: "/remix/cna", title: "The CNA game, combined", copy: "Lead a country through the AI race, one secret card a year." },
  { href: "/remix/bmfafm", title: "The Race, combined", copy: "States and labs race to superintelligence, and a bag decides how it ends." },
  { href: "/remix/break-the-datacentre", title: "Break the data centre", copy: "Stop the data centre being built. If you can't, go inside." },
  { href: "/normal-accidents", title: "Normal Accidents", copy: "Keep the system that runs AI going through a month of real accidents." },
];
const visual = sectionVisuals.countdown;

export default function CountdownPage() {
  return (
    <>
      <SiteHeader current="countdown" />
      <main id="main" className="cd">
        <div className="cd-media" aria-hidden="true">
          <img src={visual.image} alt="" decoding="async" fetchPriority="high" style={{ objectPosition: visual.focus }} />
        </div>
        <p className="cd-eyebrow">SOC-STD 98to</p>
        <h1>Your game is being built.</h1>
        <Countdown target={target} games={games} note="You made pieces of a game. Now AI is pulling them together into several versions of the game. Come back when the clock runs out and play." />
      </main>
      <SiteFooter />
    </>
  );
}

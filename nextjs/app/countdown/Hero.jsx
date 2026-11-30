import { sectionVisuals } from "../../lib/visuals.mjs";
import Countdown from "./Countdown.jsx";
import "./countdown.css";

// The countdown the black cards point to, used as the front page and at /countdown. Until the target time it is a
// clock; after it, the four games.
const target = "2026-11-30T12:45:00-05:00";
// The revised games: the front page opens onto these at 12:45, and /games shows them now.
export const games = [
  { href: "/remix/cna", title: "CNA game, combined", from: "Built around the CNA game", copy: "Lead a country through the AI race, one secret card a year." },
  { href: "/remix/bmfafm", title: "The Race, combined", from: "Built around The Race", copy: "States and real labs race to superintelligence. A treaty could save everyone, if nobody cheats." },
  { href: "/remix/break-the-datacentre", title: "Break the data centre, combined", from: "Built around Break the data centre", copy: "Walk the town to stop the data centre. If it opens anyway, go in at night and break it." },
  { href: "/normal-accidents", title: "Normal Accidents", from: "Made from all three, and the course", copy: "Keep the system that runs AI going through a month of real accidents." },
];
// The groups' own games from the November 23 workshop, at /originals.
export const originals = [
  { href: "/cna-game", title: "CNA game", from: "The CNA group", copy: "A strategy game about AI spreading around the world and the work of keeping it safe." },
  { href: "/race", title: "The Race", from: "The BMFAFM group", copy: "Two states and three labs race to superintelligence: a doom track, and a bag that decides how it ends." },
  { href: "/break-the-datacentre", title: "Break the data centre", from: "The Break the data centre group", copy: "Walk a 3D town to stop a data centre; if it opens, go in at night as the impostor and break it." },
];
const visual = sectionVisuals.countdown;

export default function CountdownHero({ as: Tag = "section", open = false, list = games, heading, line, children, ...rest }) {
  return (
    <Tag className="cd" {...rest}>
      <div className="cd-media" aria-hidden="true">
        <img src={visual.image} alt="" decoding="async" fetchPriority="high" style={{ objectPosition: visual.focus }} />
      </div>
      <p className="cd-eyebrow">SOC-STD 98to</p>
      <Countdown target={target} games={list} heading={heading} line={line} note="You made pieces of a game. Now AI is pulling them together into several versions of the game. Come back when the clock runs out and play." open={open} />
      {children}
    </Tag>
  );
}

"use client";

// The heading and the one-minute how-to, shown above the setup and hidden during play.

import { PAUSE_YEARS } from "./engine.mjs";

export default function Intro() {
  return (
    <div className="cx-introwrap">
          <header className="home-heading">
            <p className="eyebrow">A combined game: the CNA game at the core</p>
            <h1>CNA game, combined</h1>
          </header>
          <div className="cx-intro">
            <p><b>How to play, in a minute.</b> You lead a country in the AI race. Set up below: make your leader, pick a country and a political system. Every year each leader is dealt a hand of seven cards and plays one in secret: pass the laptop, and everyone else watches the class screen. Then night falls, and in the morning the narrator tells what everyone did.</p>
            <p>Keep all four of your bars above zero (safety, cybersecurity, allies, economy) while your AI climbs. Racing ahead puts black doom tokens in your bag; safety work puts white ones in. At 100 AI you may switch on superintelligence and draw one token: white, you win; black, everyone loses. Or call for a pause: if every country votes yes and it holds {PAUSE_YEARS} years (2 in a four-year game), everyone still standing shares the win.</p>
          </div>
    </div>
  );
}

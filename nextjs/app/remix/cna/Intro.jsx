"use client";

// The heading and the one-minute how-to, shown above the setup and hidden during play.

import { ALLIES_TO_WIN, BLOC, PAUSE_YEARS } from "./engine.mjs";

export default function Intro() {
  return (
    <div className="cx-introwrap">
          <header className="home-heading">
            <p className="eyebrow">A combined game: the CNA game at the core</p>
            <h1>CNA game, combined</h1>
          </header>
          <p className="cx-lede">You lead a country in the AI race, three to five of you on one laptop: each year everyone plays one card in secret, and in the morning a narrator tells what you all did.</p>
          <p className="cx-yours"><b>CNA group, this is your game.</b> Your countries, five bars, secret cards, yearly paper and power ranking are all here, with what you asked for: more countries (Brazil, Kenya, Nigeria), a face of your own, a Mafia-style night and morning, and one shared screen for the class. <a href="#built-from">What changed, and from where ↓</a></p>
          <details className="cx-intro">
            <summary>How to play, in a minute</summary>
            <p>Every year each leader is dealt a hand of seven cards and plays one in secret: pass the laptop, and everyone else watches the class screen. Then night falls, and in the morning the narrator tells what everyone did.</p>
            <p>Keep all four of your bars above zero (safety, cybersecurity, allies, economy) while your AI climbs. Racing ahead puts black doom tokens in your bag; safety work puts white ones in. At 100 AI you may switch on superintelligence and draw one token: white, you win; black, everyone loses. Or call for a pause: if every country votes yes and it holds {PAUSE_YEARS} years (2 in a four-year game), everyone still standing shares the win. If nobody switches on and no pause holds, when time runs out every country within {BLOC} AI of the leader with at least {ALLIES_TO_WIN} allies shares the win.</p>
          </details>
    </div>
  );
}

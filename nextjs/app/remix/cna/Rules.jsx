"use client";

// The full rules, folded away under the setup and in the bar during play.

import { ALLIES_TO_WIN, BARS, BLOC, COUNTRIES, KINDS, PAUSE_YEARS, TENSION_COOLS } from "./engine.mjs";

export default function Rules({ countries = {} }) {
  return (
      <div className="cx-rules">
            <div className="cx-rules-grid">
              <div>
                <h3>Your bars and your bag</h3>
                <ul>
                  <li><b>AI progress:</b> the race, in stages: chatbots, agents from 40, automated research from 70. Each new stage adds doom tokens to your bag. At 100 you may switch on superintelligence.</li>
                  <li><b>AI safety:</b> at 0 your own AI goes rogue.</li>
                  <li><b>Cybersecurity:</b> how hard you are to hack. At 0 you are out.</li>
                  <li><b>Allyship:</b> your friends in the world. At 0 your leader is assassinated.</li>
                  <li><b>Economy:</b> pays for everything. At 0 you collapse.</li>
                  <li><b>The bag:</b> safe and doom tokens. The draw at the centre comes from your own bag, so what you put in it is what you get.</li>
                </ul>
              </div>
              <div>
                <h3>The cards</h3>
                <p><b>Your hand:</b> every year each leader is dealt seven cards: two attacks, two to develop AI, two to reinforce, and a wildcard. One of them always helps your weakest bar. The countries the game runs choose from every card.</p>
                <ul>{Object.entries(KINDS).map(([k, v]) => <li key={k} className={`k-${k}`}><b className="cx-dot">{v.label}:</b> {v.copy}</li>)}</ul>
                <p>A wildcard is three face-down cards: half are good news, half are real breakdowns from the database that now happen to you. Lethal autonomous weapons are the strongest attack, and the most dangerous for everyone: two doom tokens go in your bag.</p>
                <p>Cards resolve in order: protests, then reinforce, then develop, then wildcards, then attacks. So a protest can stop a build the same year, shoring up your defences protects you the same year, and an inspection catches what was built in secret that year. A successful hack, military strike, lethal autonomous weapons or assassination makes the target lose next year&apos;s turn.</p>
                <p><b>Knock-on failures:</b> a heavy hit (10 or more off one bar) runs along the country&apos;s couplings, so Taiwan&apos;s trouble reaches everyone who buys its chips.</p>
              </div>
              <div>
                <h3>The AI and the pause</h3>
                <ul>
                  <li><b>The AI</b> rolls every year and stops in one country, or more as the world gets riskier. That country draws an incident; one incident is the AI offering a deal: next year, before you play, take 10 AI and 2 doom tokens, or refuse.</li>
                  <li><b>A pause</b> is called with a card and voted on the next year, by everyone at once. It needs every yes. While it holds, AI doesn&apos;t grow and safe tokens come easier.</li>
                  <li><b>Breaking it:</b> play a card that grows AI and the pause ends, openly, for 10 allies. Or build in secret: it looks like Internal investment, and the envelope stays sealed until the pause ends. Inspect their data centres is dealt only around a pause, to catch it.</li>
                </ul>
              </div>
              <div>
                <h3>The news, the ranking and the class screen</h3>
                <ul>
                  <li><b>Night and morning:</b> when the last leader has chosen, night falls; in the morning the narrator reads out what happened.</li>
                  <li><b>The Daily Compute:</b> then the front page: one headline and everyone&apos;s card. Open it for the rest: the other stories, the AI&apos;s stops and how every country&apos;s points changed.</li>
                  <li><b>Power:</b> the ranking&apos;s one number for how a country is doing. It doesn&apos;t count the bag, so the country at the top may be the one most likely to draw black.</li>
                  <li><b>The class screen:</b> open it from &quot;Class screen&quot; at the top and put it on the projector. It follows the game and never shows the cards being chosen.</li>
                </ul>
              </div>
              <div>
                <h3>The endings</h3>
                <ul>
                  <li><b>One country wins:</b> it switches on superintelligence and draws white, or is the last one standing, or is the only country within {BLOC} AI of the leader with at least {ALLIES_TO_WIN} allies when time runs out.</li>
                  <li><b>Some countries win:</b> a pause holds {PAUSE_YEARS} years (2 in a four-year game), or several draw white the same year, or, when time runs out, every country within {BLOC} AI of the leader that has at least {ALLIES_TO_WIN} allies.</li>
                  <li><b>Everyone loses:</b> a black token at the centre, the AI taking over (risk 100), world war (tension 100; it eases by {TENSION_COOLS} at the end of every year), or the bubble bursting (the economies of the countries still standing average below 15).</li>
                </ul>
              </div>
              <div className="cx-wide">
                <h3>Where each country starts, and why</h3>
                <p>Each country&apos;s starting bars, and the records in the database that explain them.</p>
                <div className="cx-table-wrap">
                  <table className="cx-starts">
                    <thead><tr><th>Country</th>{BARS.map((b) => <th key={b.key}>{b.short}</th>)}<th>Why, from the database</th></tr></thead>
                    <tbody>{COUNTRIES.map((c) => (
                      <tr key={c.id}>
                        <td>{c.name}</td>
                        {BARS.map((b) => <td key={b.key}>{c.start[b.key]}</td>)}
                        <td>{(countries[c.id]?.why || []).map((w, i) => <span key={i} className="cx-why">{w.text}{w.links.length ? ": " : "."}{w.links.map((l, j) => <span key={l.href}>{j ? ", " : ""}<a href={l.href}>{l.title}</a></span>)}{w.links.length ? ". " : " "}</span>)}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </div>
            </div>
      </div>
  );
}

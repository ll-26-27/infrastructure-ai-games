"use client";

import { useEffect, useState } from "react";
import { CHANNEL } from "../Game.jsx";
import { Ending, FrontPage, Morning, Night, Players, Ranking, Topline, VoteResult, WorldMap, colorsFor } from "../Board.jsx";
import { Avatar } from "../Face.jsx";
import { PAUSE_YEARS } from "../engine.mjs";

export default function Screen({ course }) {
  const [state, setState] = useState(null);

  useEffect(() => {
    try { const saved = localStorage.getItem(CHANNEL); if (saved) setState(JSON.parse(saved)); } catch {}
    let bc;
    try { bc = new BroadcastChannel(CHANNEL); bc.onmessage = (e) => setState(e.data); } catch {}
    const onStorage = (e) => { if (e.key === CHANNEL && e.newValue) { try { setState(JSON.parse(e.newValue)); } catch {} } };
    window.addEventListener("storage", onStorage);
    return () => { bc?.close(); window.removeEventListener("storage", onStorage); };
  }, []);

  // Each new phase starts at the top of the screen (the morning scrolls down to follow its story).
  const phase = state?.phase;
  useEffect(() => { window.scrollTo({ top: 0 }); }, [phase]);

  const game = state?.game;
  if (!game || state.phase === "setup") {
    return (
      <div className="cx-screen-wait">
        <p className="eyebrow">CNA game, combined · class screen</p>
        <h1>Waiting for the leaders</h1>
        <p>This is the class screen. The game is played on the laptop, at <b>/remix/cna</b>: three to five leaders pass it round and each plays one card a year in secret. This window follows the game for the room and never shows a card before it is played.</p>
        <p className="cx-muted">Now, nobody has started yet. Meanwhile, open <b>/remix/cna</b> in another window of this browser, set up the leaders and press Start; then put this window on the projector.</p>
      </div>
    );
  }

  const colorOf = colorsFor(game);
  const last = game.history[game.history.length - 1];
  const showing = state.phase === "morning" || state.phase === "reveal" || state.phase === "ended";
  const night = state.phase === "night";
  const w = state.waiting || {};
  const next = w.next ? game.players.find((p) => p.id === w.next) : null;
  // A country as a sentence says it mid-line: "the United States", "China"; a leader by name if they gave one.
  const the = (n) => (["United States", "United Kingdom", "European Union", "UAE"].includes(n) ? `the ${n}` : n);
  const who = (p) => (p.leader ? `${p.leader} (${p.country})` : the(p.name));
  // What this window is, what is happening now, and what the room does meanwhile. Both follow a label mid-line, so
  // each starts in lower case.
  const NOW = {
    vote: ["the leaders vote on a pause treaty, out loud, on the laptop.", "argue it out: who gains if the race stops, and who would cheat?"],
    voted: ["the votes are in.", "read who voted how. Next, the laptop deals this year's hands."],
    choose: [next ? `${who(next)} is choosing a card in secret on the laptop.` : "the leaders are choosing their cards in secret on the laptop.", "everyone else watches this screen, not the laptop, and guesses what the others will play."],
    night: ["it is night, and every card is revealed at once.", "wait for the morning."],
    morning: ["it is morning, and the narrator tells what happened in the night.", "the narrator reads it aloud from the laptop; everyone else listens and watches the map."],
    reveal: [`the Daily Compute for ${last?.year ?? game.year}: this year's paper, with every card that was played.`, "read it together: who did what, and who is ahead. Then the laptop moves on to the next year."],
    ended: ["the game is over.", "talk through the questions under the ending, then step through the game again, year by year."],
  }[state.phase] || ["the game is on the laptop.", "watch this screen."];

  return (
    <div className="cx-game">
      <p className="cx-small cx-muted"><b>Class screen.</b> The game is played on the laptop, at /remix/cna; this window follows it and never shows a card before it is played. <b>Now,</b> {NOW[0]} <b>Meanwhile,</b> {NOW[1]}</p>
      <Topline game={game} year={showing ? last.year : game.year} />

      {state.phase === "vote" && (
        <div className="cx-choosing">
          <p className="eyebrow">{game.year}</p>
          <h2>A vote on a pause</h2>
          <p>Every country still in the race votes at once, and the pause starts only if every vote is yes. While it holds, nobody&apos;s AI grows. If it holds {game.pauseYears || PAUSE_YEARS} years, everyone still standing shares the win.</p>
        </div>
      )}
      {state.phase === "voted" && game.vote?.result && <VoteResult game={game} colorOf={colorOf} />}

      {state.phase === "choose" && (
        <div className="cx-choosing">
          <p className="eyebrow">{game.year}</p>
          <h2>The leaders are choosing their cards</h2>
          <p>{w.total ? `${w.locked} of ${w.total} locked in.` : "The countries run by the game are deciding."} {next ? `Now choosing: ${who(next)}. Everyone else, eyes up here.` : ""} The countries run by the game have already decided. All cards are revealed at once, in the morning.</p>
          <div className="cx-locks">{game.players.filter((p) => !p.out).map((p) => {
            const humans = game.players.filter((q) => q.human && !q.out && !q.stunned);
            const done = p.stunned || !p.human || (w.total && humans.indexOf(p) < w.locked);
            return <span key={p.id} className={done ? "is-done" : ""} style={{ "--pc": colorOf[p.id] }}><Avatar p={p} size={18} /> {p.country} {p.stunned ? "· recovering" : done ? "· ✓ chosen" : "· …"}</span>;
          })}</div>
        </div>
      )}

      {night && <Night year={game.year} />}
      {state.phase === "morning" && last && <Morning game={game} entry={last} course={course} />}
      {/* At the end the room needs the verdict and the questions on the projector first; the last front page follows. */}
      {state.phase === "ended" && game.ended && <Ending game={game} course={course} />}
      {(state.phase === "reveal" || state.phase === "ended") && last && <FrontPage game={game} entry={last} colorOf={colorOf} course={course} />}

      {!night && <div className="cx-board">
        <WorldMap game={game} colorOf={colorOf} plays={showing ? last?.plays : null} aiAt={showing ? last?.aiAt : game.aiAt} />
        <div className="cx-side-col">
          <Ranking game={game} colorOf={colorOf} />
          <Players game={game} colorOf={colorOf} you={false} />
        </div>
      </div>}
    </div>
  );
}

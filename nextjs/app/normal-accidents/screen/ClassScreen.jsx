"use client";

import { useEffect, useState } from "react";
import Board, { BuildSupport, Status, dateRange } from "../Board.jsx";
import { AccidentCard, CHANNEL, Debrief, FrontPage, Marble, MarbleEffect, PIECES } from "../Table.jsx";
import { PROPOSALS, has, hitsOf, isSummit, newPieces, operatorOf, roundEvents } from "../rules.mjs";

// The class screen follows the game running in another window of the same browser, and shows what everyone may see.

const WHAT = "Class screen. The game is played on the laptop, at /normal-accidents.";
const GOAL = "The table is trying to keep the system that runs AI running, from the gas plants to the users, through real accidents, to today, and then draw a white marble. It loses if four parts go down at once, if the users go down, or if public support runs out.";

// What is happening now, in one sentence.
function nowLine(game, drawn, total, summit = false) {
  const r = `Round ${game.round + 1} of ${total}`;
  if (game.phase === "plan" && summit) return `${r}: the summit. Every seat answers, sign a pause treaty or hold out; one holdout and there is no treaty.`;
  if (game.phase === "plan") {
    const summit = has(game, "summit") && isSummit(game.round) && !game.vote;
    return `${r}: four alerts are in, and the table is repairing the system before the accidents happen${summit ? ". The round ends with a vote on a pause treaty" : ""}.`;
  }
  const marbles = game.report?.unexpected?.length || 0;
  if (game.phase === "final" && drawn >= marbles) return "The last draw: one marble from the bag decides whether the system is still running today.";
  if (drawn < marbles) return `${r}: the accidents have happened, and the table is drawing marbles from the bag, one for each accident that touched the system, to see what nobody planned for.`;
  return `${r}: the accidents have happened. The front page tells the round, then the table moves on.`;
}
export default function Screen({ parts, lenses, links = {} }) {
  const [state, setState] = useState(null);

  useEffect(() => {
    try { const saved = localStorage.getItem(CHANNEL); if (saved) setState(JSON.parse(saved)); } catch {}
    let bc;
    try { bc = new BroadcastChannel(CHANNEL); bc.onmessage = (e) => setState(e.data); } catch {}
    const onStorage = (e) => { if (e.key === CHANNEL && e.newValue) { try { setState(JSON.parse(e.newValue)); } catch {} } };
    window.addEventListener("storage", onStorage);
    return () => { bc?.close(); window.removeEventListener("storage", onStorage); };
  }, []);

  const game = state?.game;
  if (!game || state.phase === "setup") {
    return (
      <div className="na-screen-wait">
        <p className="eyebrow">Normal Accidents · class screen</p>
        <h1>Waiting for the operators</h1>
        <p className="na-screen-what">{WHAT}</p>
        <p className="na-meta">{GOAL}</p>
        <p className="na-meta">Start a game at /normal-accidents in another window of this browser, and this screen will follow it. Put this window on the projector.</p>
      </div>
    );
  }

  const byId = Object.fromEntries(parts.map((p) => [p.id, p]));
  const label = (id) => byId[id]?.label || id;
  const lensName = (id) => lenses.find((l) => l.id === id)?.name || id;
  const total = game.rounds.length;
  const report = game.report;
  const drawn = state.drawn || 0;
  const marbles = report?.unexpected || [];
  const allDrawn = drawn >= marbles.length;
  const justHit = new Set(report ? report.cards.flatMap((c) => c.lines.map((l) => l.id)) : []);
  const evs = roundEvents(game);
  const p = game.proposal;
  const P = p && PROPOSALS[p.kind];
  const proposalCard = p && (
    <div className="na-card na-loop">
      <p className="eyebrow">The agent proposes · operator: {lensName(operatorOf(game))}</p>
      <p>{P.say(p.target ? label(p.target) : "")}</p>
      <p className="na-meta">{p.status === "open" ? "Thumbs up or down, on three." : p.status === "stopped" ? "Stopped." : p.outcome === "fault" ? "Approved, and it went wrong." : "Approved, and it worked."}</p>
    </div>
  );

  if (game.over && (allDrawn || game.finalToken)) {
    return (
      <div className="na-screen">
        <header className="na-screen-head"><h1>Normal Accidents</h1><span className="na-screen-what">{WHAT} The game is over: here is how it ended.</span><Status game={game} total={total} /></header>
        <div className="na-screen-grid is-over">
          <Board game={game} parts={parts} justHit={justHit} />
          <Debrief game={game} lensName={lensName} label={label} links={links} big />
        </div>
      </div>
    );
  }

  return (
    <div className="na-screen">
      <header className="na-screen-head">
        <h1>Normal Accidents</h1>
        <p className="na-screen-what">{WHAT}</p>
        <p className="na-screen-now"><strong>{nowLine(game, drawn, total, !!state.summit)}</strong> {GOAL}</p>
        <span className="na-meta">Round {game.round + 1} of {total} · {dateRange(game.phase === "plan" ? evs : report?.cards.map((c) => c.event) || evs)}</span>
        <Status game={game} total={total} />
        <BuildSupport game={game} big />
      </header>
      {/* Once the marbles are drawn, the front page is what the room reads: it goes first, in a column half the width. */}
      <div className={`na-screen-grid ${report && allDrawn ? "is-over" : ""}`}>
        <Board game={game} parts={parts} justHit={justHit} />
        <div className="na-side">
          {game.phase === "final" && allDrawn && <div className="na-card na-final"><p className="eyebrow">{game.called ? `Time called in round ${game.called.round + 1} of ${game.called.of}` : "Today"} · the last draw</p><h2>One marble from the bag</h2><p className="na-final-bag" aria-hidden="true">{Array.from({ length: game.bag.clear }, (_, i) => <Marble key={`w${i}`} token="clear" shown />)}{Array.from({ length: game.bag.fault }, (_, i) => <Marble key={`b${i}`} token="fault" shown />)}</p><p>{game.bag.clear} white, {game.bag.fault} black. White, the system is still running. Black, the normal accident.</p></div>}
          {game.phase === "plan" && (
            <>
              {/* The room reads what it is deciding first: an open proposal, else the summit; then the alerts. The new pieces are explained on the laptop. */}
              {p?.status === "open" && proposalCard}
              {has(game, "summit") && isSummit(game.round) && p?.status !== "open" && <div className="na-card na-summit"><p className="eyebrow">A summit, from The Race</p><h2>Sign a pause treaty, or the system grows</h2><p>{game.vote === "signed" ? "Everyone signed." : game.vote === "failed" ? "Someone held out. No treaty." : "At the end of this round, every seat answers: sign, and the system doesn't grow; one holdout, and it does."}</p></div>}
              <div className="na-card">
                <h2>Something is wrong</h2>
                <ol className="na-alerts">{evs.map((e) => <li key={e.id}><strong>{e.where}</strong>{game.locked?.[e.id] ? <span className="na-tag is-attack"> locked down</span> : null}<br /><span className="na-meta">{hitsOf(e).map(label).join(", ") || "no part"}</span></li>)}</ol>
              </div>
              {has(game, "summit") && isSummit(game.round) && p?.status === "open" && <div className="na-card na-summit"><p className="eyebrow">A summit, from The Race</p><h2>Sign a pause treaty, or the system grows</h2><p>{game.vote === "signed" ? "Everyone signed." : game.vote === "failed" ? "Someone held out. No treaty." : "At the end of this round, every seat answers: sign, and the system doesn't grow; one holdout, and it does."}</p></div>}
              {p && p.status !== "open" && proposalCard}
              {newPieces(game).length > 0 && (
                <div className="na-card na-new">
                  <p className="eyebrow">{game.round === 0 ? "How it starts" : "New this round"}</p>
                  {newPieces(game).map((k) => <p key={k}><strong>{PIECES[k].title}</strong> <span className="na-from">from {PIECES[k].from}</span></p>)}
                </div>
              )}
            </>
          )}
          {report && (
            <>
              {allDrawn && <FrontPage report={{ ...report, dates: dateRange(report.cards.map((c) => c.event)) }} total={total} lensName={lensName} big />}
              <div className="na-card na-bagdraw">
                <p className="eyebrow">The bag, from The Race</p>
                <div className="na-draws">{marbles.map((u, i) => <Marble key={i} token={u.token} shown={i < drawn} big />)}</div>
                <ol className="na-draw-lines">{marbles.slice(0, drawn).map((u, i) => <li key={i}><MarbleEffect u={u} label={label} /></li>)}</ol>
              </div>
            </>
          )}
        </div>
      </div>
      {report && allDrawn && <ol className="na-accs">{report.cards.map((c) => <AccidentCard key={c.event.id} card={c} label={label} />)}</ol>}
    </div>
  );
}

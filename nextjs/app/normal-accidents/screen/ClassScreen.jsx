"use client";

import { useEffect, useState } from "react";
import Board, { BuildSupport, Status, dateRange } from "../Board.jsx";
import { AccidentCard, CHANNEL, Debrief, FrontPage, Marble, MarbleEffect, PIECES } from "../Table.jsx";
import { PROPOSALS, has, hitsOf, isSummit, newPieces, operatorOf, roundEvents } from "../rules.mjs";

// The class screen follows the game running in another window of the same browser, and shows what everyone may see.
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

  if (game.over && (allDrawn || game.finalToken)) {
    return (
      <div className="na-screen">
        <header className="na-screen-head"><h1>Normal Accidents</h1><Status game={game} total={total} /></header>
        <div className="na-screen-grid">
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
        <span className="na-meta">Round {game.round + 1} of {total} · {dateRange(game.phase === "plan" ? evs : report?.cards.map((c) => c.event) || evs)}</span>
        <Status game={game} total={total} />
        <BuildSupport game={game} big />
      </header>
      <div className="na-screen-grid">
        <Board game={game} parts={parts} justHit={justHit} />
        <div className="na-side">
          {game.phase === "plan" && (
            <>
              {newPieces(game).length > 0 && (
                <div className="na-card na-new">
                  <p className="eyebrow">{game.round === 0 ? "How it starts" : "New this round"}</p>
                  {newPieces(game).map((k) => <p key={k}><strong>{PIECES[k].title}</strong> <span className="na-from">from {PIECES[k].from}</span></p>)}
                </div>
              )}
              {has(game, "summit") && isSummit(game.round) && <div className="na-card na-summit"><p className="eyebrow">A summit, from The Race</p><h2>Sign a pause treaty, or the system grows</h2><p>{game.vote === "signed" ? "Everyone signed." : game.vote === "failed" ? "Someone held out. No treaty." : "At the end of this round, every seat answers: sign, and the system doesn't grow; one holdout, and it does."}</p></div>}
              <div className="na-card">
                <h2>Something is wrong</h2>
                <ol className="na-alerts">{evs.map((e) => <li key={e.id}><strong>{e.where}</strong>{game.locked?.[e.id] ? <span className="na-tag is-attack"> locked down</span> : null}<br /><span className="na-meta">{hitsOf(e).map(label).join(", ") || "no part"}</span></li>)}</ol>
              </div>
              {p && (
                <div className="na-card na-loop">
                  <p className="eyebrow">The agent proposes · operator: {lensName(operatorOf(game))}</p>
                  <p>{P.say(p.target ? label(p.target) : "")}</p>
                  <p className="na-meta">{p.status === "open" ? "Thumbs up or down, on three." : p.status === "stopped" ? "Stopped." : p.outcome === "fault" ? "Approved, and it went wrong." : "Approved, and it worked."}</p>
                </div>
              )}
            </>
          )}
          {report && (
            <>
              <div className="na-card na-bagdraw">
                <p className="eyebrow">The bag, from The Race</p>
                <div className="na-draws">{marbles.map((u, i) => <Marble key={i} token={u.token} shown={i < drawn} big />)}</div>
                <ol className="na-draw-lines">{marbles.slice(0, drawn).map((u, i) => <li key={i}><MarbleEffect u={u} label={label} /></li>)}</ol>
              </div>
              {allDrawn && <FrontPage report={{ ...report, dates: dateRange(report.cards.map((c) => c.event)) }} total={total} lensName={lensName} big />}
            </>
          )}
          {game.phase === "final" && allDrawn && <div className="na-card na-final"><p className="eyebrow">{game.called ? `Time called in round ${game.called.round + 1} of ${game.called.of}` : "Today"} · the last draw</p><h2>One marble from the bag</h2><p>{game.bag.clear} white, {game.bag.fault} black. White, the system is still running. Black, the normal accident.</p></div>}
        </div>
      </div>
      {report && allDrawn && <ol className="na-accs">{report.cards.map((c) => <AccidentCard key={c.event.id} card={c} label={label} />)}</ol>}
    </div>
  );
}

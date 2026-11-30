"use client";

import { useEffect, useState } from "react";
import Board, { Status, dateRange } from "../Board.jsx";
import { AccidentCard, CHANNEL, FrontPage } from "../Play.jsx";
import { PROPOSALS, hitsOf, isSummit, operatorOf, roundEvents } from "../rules.mjs";

// The class screen follows the game running in another window of the same browser, and shows what everyone may see.
export default function Screen({ parts, lenses }) {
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
  const justHit = new Set(report ? report.cards.flatMap((c) => c.lines.map((l) => l.id)) : []);
  const evs = roundEvents(game);
  const p = game.proposal;
  const P = p && PROPOSALS[p.kind];

  return (
    <div className="na-screen">
      <header className="na-screen-head">
        <h1>Normal Accidents</h1>
        <Status game={game} total={total} />
      </header>
      <div className="na-screen-grid">
        <Board game={game} parts={parts} justHit={justHit} />
        <div className="na-side">
          {game.phase === "plan" && (
            <>
              <div className="na-card">
                <p className="eyebrow">Round {game.round + 1} of {total} · {dateRange(evs)}</p>
                <h2>Something is wrong</h2>
                <ol className="na-alerts">{evs.map((e) => <li key={e.id}><strong>{e.where}</strong><br /><span className="na-meta">{hitsOf(e).map(label).join(", ") || "no part"}</span></li>)}</ol>
                <p className="na-meta">Accident or attack? {game.lockdown ? "You are locking down." : "No lockdown."} {game.stance === "centralise" ? "Central control." : "The operators improvise."}</p>
              </div>
              {p && (
                <div className="na-card na-loop">
                  <p className="eyebrow">The human in the loop · operator: {lensName(operatorOf(game))}</p>
                  <p>{P.say(p.target ? label(p.target) : "")}</p>
                  <p className="na-meta">{p.status === "open" ? "Thumbs up or down, on three." : p.status === "stopped" ? "Stopped." : p.outcome === "fault" ? "Approved, and it went wrong." : "Approved, and it worked."}</p>
                </div>
              )}
            </>
          )}
          {game.phase === "plan" && isSummit(game.round) && <div className="na-card na-summit"><p className="eyebrow">A summit, from The Race</p><p>Vote on a pause treaty: everyone signs, or the system grows. {game.vote === "signed" ? "Signed." : game.vote === "failed" ? "The vote failed." : ""}</p></div>}
          {report && <FrontPage report={report} total={total} lensName={lensName} />}
          {game.phase === "final" && <div className="na-card na-final"><p className="eyebrow">Today · the last draw</p><h2>One marble from the bag</h2><p>{game.bag.clear} white, {game.bag.fault} black. White, the system is still running. Black, the normal accident.</p></div>}
          {game.over && (
            <div className={`na-card na-over ${game.over}`}>
              <h2>{game.over === "won" ? "The system is still running" : "System accident"}</h2>
              <p>{game.reason}</p>
              <p>Slow harm borne by users: <strong>{game.harm}</strong>. {Object.keys(game.blame).length ? `Blamed: ${Object.entries(game.blame).map(([id, n]) => `${lensName(id)} (${n})`).join(", ")}.` : "Nobody was blamed."}</p>
            </div>
          )}
        </div>
      </div>
      {report && <ol className="na-accs">{report.cards.map((c) => <AccidentCard key={c.event.id} card={c} label={label} />)}</ol>}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { GOALS, TAKEOVER, TREATY_ROUNDS, WAR, AI_INNER, AI_MIDDLE, longDate, possessive, capFirst } from "../data.mjs";
import { cardOf, rulesOf } from "../engine.mjs";
import { Board, CHANNEL, Debrief, DoomTrail, HEADS, Paper, PlayerScreen, Track } from "../Table.jsx";

// The class screen follows the game on the players' laptop, in another window of the same browser. It shows only what
// everyone may see.
export default function Screen() {
  const [g, setG] = useState(null);
  useEffect(() => {
    try { const saved = localStorage.getItem(CHANNEL); if (saved) setG(JSON.parse(saved)); } catch {}
    let bc;
    try { bc = new BroadcastChannel(CHANNEL); bc.onmessage = (e) => setG(e.data); } catch {}
    const onStorage = (e) => { if (e.key === CHANNEL && e.newValue) setG(JSON.parse(e.newValue)); };
    window.addEventListener("storage", onStorage);
    return () => { bc?.close(); window.removeEventListener("storage", onStorage); };
  }, []);

  if (!g) {
    return (
      <div className="rx rx-screenview rx-waiting">
        <h1>The Race on the world stage</h1>
        <p>Waiting for a game. Open <b>/remix/bmfafm</b> in another window of this browser and deal the briefs; this screen follows it.</p>
      </div>
    );
  }
  const s = g.seats[g.turn];
  const card = g.queue[0] && cardOf(g, g.queue[0]);
  const status = g.ended
    ? HEADS[g.ended.kind](g)
    : g.phase === "brief" ? `Briefs: ${g.seats[g.brief.i]?.name ?? ""} is reading` : `${capFirst(possessive(s))} turn`;
  return (
    <div className="rx rx-screenview">
      <div className="rx-top">
        <div className="rx-boardwrap"><Board g={g} /></div>
        <div className="rx-side">
          <p className="rx-label">Round {g.ended?.round ?? g.round}</p>
          <h2 className="rx-screen-status" style={{ "--pc": g.ended ? "#3b2a1a" : s.color }}>{status}</h2>
          {g.treaty && !g.ended && <p className="rx-treaty">Pause treaty in force · {g.treaty.rounds} of {rulesOf(g).treatyRounds} rounds held</p>}
          {g.vote && !g.vote.done && <p className="rx-treaty">Summit: {g.vote.i} of {g.seats.length} have voted</p>}
          {card && <div className="rx-card"><p className="rx-label">Incident for {g.seats[g.queue[0].p].name}{card.date ? ` · ${longDate(card.date)}` : ""}</p><h3>{card.title}</h3>{card.where && <p>{card.where}</p>}</div>}
          <div className="rx-tracks">
            <Track label="Doom" value={g.doom} max={TAKEOVER} tone="doom" note={`The AI moves in at ${AI_MIDDLE} and ${AI_INNER}; at ${TAKEOVER} it takes over`} />
            <Track label="Tension" value={g.tension} max={WAR} tone="tension" note={`At ${WAR}, world war`} />
            <DoomTrail g={g} />
          </div>
          {!g.ended && g.lastRound != null && <p className="rx-treaty">Time is called: round {g.lastRound} is the last</p>}
          {g.ended && <Debrief g={g} />}
          {g.ended && (
            <ul className="rx-screen-goals">
              {g.ended.scores.map(({ p, total, met, builds }) => <li key={p} style={{ "--pc": g.seats[p].color }}><span className="rx-dot" /><b>{g.seats[p].name}: {total} point{total === 1 ? "" : "s"}</b> · {GOALS[g.seats[p].goal]?.title} {met ? "(met)" : "(not met)"}{builds ? ` · built in secret ${builds}×` : ""}</li>)}
            </ul>
          )}
        </div>
      </div>
      <Paper paper={g.paper} />
      <div className="rx-screens">{g.seats.map((x, p) => <PlayerScreen key={x.key} g={g} p={p} />)}</div>
    </div>
  );
}

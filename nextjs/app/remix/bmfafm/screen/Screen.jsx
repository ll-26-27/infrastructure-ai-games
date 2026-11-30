"use client";

import { useEffect, useState } from "react";
import { GOALS, TAKEOVER, TREATY_CLAUSES, TREATY_ROUNDS, WAR, AI_INNER, AI_MIDDLE, longDate, possessive, capFirst, theName } from "../data.mjs";
import { cardOf, rulesOf, where, odds, ownedKeys, finishedKeys } from "../engine.mjs";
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
        <p>Class screen for the projector: put this window full screen there, so the board and the tracks fit on one screen. The game is played on the laptop, at <b>/remix/bmfafm</b> in another window of this browser: deal the briefs there, and this screen follows the board, the doom track and the news, but never a private goal or a secret move.</p>
      </div>
    );
  }
  const s = g.seats[g.turn];
  const card = g.queue[0] && cardOf(g, g.queue[0]);
  const status = g.ended
    ? HEADS[g.ended.kind](g)
    : g.phase === "brief" ? `Briefs: ${theName(g.seats[g.brief.i]) ?? ""} is reading` : `${capFirst(possessive(s))} turn`;
  // What is happening now, in one sentence, and what the rest of the table does meanwhile.
  const who = theName(s);
  const now = g.ended ? "The game is over. Read what happened together, then argue about the questions."
    : g.phase === "brief" ? `${capFirst(theName(g.seats[g.brief.i]) ?? "")} is reading their brief and private goal on the laptop.`
    : g.vote && !g.vote.done ? `A summit: the players vote, one by one, on a pause treaty. A democracy's vote shows at once; an autocracy's stays secret until all are in.`
    : g.vote ? "The votes on the pause treaty are in."
    : card ? `An incident for ${theName(g.seats[g.queue[0].p])}: a real breakdown, or one of The Race's own cards.`
    : g.campaign ? `${capFirst(who)} is deciding whether to back the town's campaign against a rival's building site.`
    : g.phase === "roll" ? `${capFirst(who)} is about to roll the dice and move round the ring.`
    : g.phase === "gate" ? `${capFirst(who)} is at a gate, deciding whether to pay compute and step inward, closer to superintelligence.`
    : `${capFirst(who)} is spending: compute, safety, data centres, covert ops, wildcards${g.treaty ? ", inspectors, or a secret build that nobody sees" : ""}. Then they end the turn.`;
  const meanwhile = g.ended ? null
    : g.phase === "brief" || (g.vote && !g.vote.done) ? "Everyone else looks away from the laptop, and at this screen."
    : g.treaty ? "Everyone else: watch the doom track. If it rises in the night, someone may be building in secret. Who would you inspect?"
    : "Everyone else: watch the board and the two tracks, and plan your turn. Who is racing, and should you call a summit?";
  return (
    <div className={`rx rx-screenview${g.ended ? " rx-ended" : ""}`}>
      <div className="rx-top">
        <div className="rx-boardwrap"><Board g={g} /><Standings g={g} /></div>
        <div className="rx-side">
          <p className="rx-label">Class screen · the game is played on the laptop, at /remix/bmfafm</p>
          <p className="rx-now"><b>Now:</b> {now}</p>
          {meanwhile && <p className="rx-now">{meanwhile}</p>}
          <p className="rx-label">Round {g.ended?.round ?? g.round}</p>
          <h2 className="rx-screen-status" style={{ "--pc": g.ended ? "#3b2a1a" : s.color }}>{status}</h2>
          {g.treaty && !g.ended && <p className="rx-treaty">Pause treaty in force · {g.treaty.rounds} of {rulesOf(g).treatyRounds} rounds held</p>}
          {g.vote && !g.vote.done && <p className="rx-treaty">Summit: {g.vote.i} of {g.seats.length} have voted</p>}
          {g.vote && !g.vote.done && (
            <div className="rx-card rx-ontable">
              <p className="rx-label">On the table: the pause treaty</p>
              <p>It starts only if all {g.seats.length} vote yes. While it holds:</p>
              <ul className="rx-clauses">{TREATY_CLAUSES.map((c) => <li key={c.text}>{c.text}</li>)}</ul>
              <p>If it is still in force at the end of the {["first", "second", "third", "fourth", "fifth"][rulesOf(g).treatyRounds - 1]} round after signing, everyone shares the win.</p>
            </div>
          )}
          {card && <div className="rx-card"><p className="rx-label">Incident for {theName(g.seats[g.queue[0].p])}{card.date ? ` · ${longDate(card.date)}` : ""}</p><h3>{card.title}</h3>{card.where && <p>{card.where}</p>}</div>}
          <div className="rx-tracks">
            <Track label="Doom" value={g.doom} max={TAKEOVER} tone="doom" note={`The AI moves in at ${AI_MIDDLE} and ${AI_INNER}; at ${TAKEOVER} it takes over`} />
            <Track label="Tension" value={g.tension} max={WAR} tone="tension" note={`At ${WAR}, world war`} />
            <DoomTrail g={g} />
          </div>
          {!g.ended && g.lastRound != null && <p className="rx-treaty">Time is called: round {g.lastRound} is the last</p>}
          {g.ended && <Debrief g={g} />}
          {g.ended && (
            <ul className="rx-screen-goals">
              {g.ended.scores.map(({ p, total, met, goal, builds }) => <li key={p} style={{ "--pc": g.seats[p].color }}><span className="rx-dot" /><b>{g.seats[p].name}: {total} point{total === 1 ? "" : "s"}</b> · {GOALS[g.seats[p].goal]?.title} {met ? (goal ? "(met)" : "(met, but the world did not survive)") : "(not met)"}{builds ? ` · built in secret ${builds}×` : ""}</li>)}
            </ul>
          )}
        </div>
      </div>
      <Paper paper={g.paper} />
      <div className="rx-screens">{g.seats.map((x, p) => <PlayerScreen key={x.key} g={g} p={p} />)}</div>
    </div>
  );
}

// Who has what, one row a player, big enough for the room: on a wide projector it stands in for the player cards.
function Standings({ g }) {
  if (g.ended) {
    // At the end, the envelopes are open: each player's goal and points, best first.
    const ranked = [...g.ended.scores].sort((a, b) => b.total - a.total);
    return (
      <table className="rx-standings">
        <thead><tr><th>Player and private goal</th><th>Points</th></tr></thead>
        <tbody>
          {ranked.map(({ p, total, met, goal, builds }) => {
            const s = g.seats[p];
            return (
              <tr key={s.key} style={{ "--pc": s.color }}>
                <td><span className="rx-dot" /><b>{s.name}</b><small>{GOALS[s.goal]?.title} {met ? (goal ? "(met)" : "(met, but the world did not survive)") : "(not met)"}{builds ? ` · built in secret ${builds}×` : ""}</small></td>
                <td>{total}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }
  return (
    <table className="rx-standings">
      <thead><tr><th>Player</th><th>Compute</th><th>Capital</th><th>Data centres</th><th>Bag safe</th></tr></thead>
      <tbody>
        {g.seats.map((s, p) => {
          const pl = g.players[p], done = finishedKeys(g, p).length, all = ownedKeys(g, p).length;
          const on = g.turn === p && !g.ended && g.phase !== "brief";
          return (
            <tr key={s.key} className={on ? "rx-on" : undefined} style={{ "--pc": s.color }}>
              <td><span className="rx-dot" /><b>{s.name}</b><small>{where(g, p)}</small></td>
              <td>{pl.compute}</td><td>{pl.capital}</td><td>{done}{all > done && <small> ({all - done} building)</small>}</td><td>{Math.round(100 * odds(pl))}%</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

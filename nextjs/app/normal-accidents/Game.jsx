"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ACTIONS_PER_TURN, DOWN_TO_LOSE, MAX_HEALTH, MAX_SLACK, REPAIR_COST, RESTART_COST, SLACK_COST,
  downParts, endTurn, hitsOf, isHack, key, newGame, repair, toggleSlack,
} from "./rules.mjs";

const R = 46; // a part's radius on the board

// A coupling is drawn as a slight curve, so two couplings between the same parts in opposite directions don't overlap.
function curve(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len;
  const sx = a.x + ux * R, sy = a.y + uy * R;
  const ex = b.x - ux * (R + 6), ey = b.y - uy * (R + 6);
  const mx = (sx + ex) / 2 - uy * 22, my = (sy + ey) / 2 + ux * 22;
  return `M${sx},${sy} Q${mx},${my} ${ex},${ey}`;
}

export default function Game({ parts, events }) {
  const [game, setGame] = useState(() => newGame(events));
  const byId = Object.fromEntries(parts.map((p) => [p.id, p]));
  const label = (id) => byId[id]?.label || id;
  const next = game.over ? null : game.events[game.turn];
  const hits = new Set(next ? hitsOf(next) : []);
  const down = downParts(game);
  const loose = game.couplings.filter((c) => c.loose).length;
  const latest = game.log[0];
  const cascades = game.log.reduce((n, entry) => n + entry.lines.filter((l) => l.via).length, 0);
  const absorbed = game.log.reduce((n, entry) => n + (entry.absorbed?.length || 0), 0);
  const justHit = new Set(latest && game.log.length === game.turn ? latest.lines.map((l) => l.id) : []);

  const canRepair = (id) => !game.over && game.health[id] < MAX_HEALTH && game.actions >= (game.health[id] <= 0 ? RESTART_COST : REPAIR_COST);
  const canSlack = (c) => !game.over && (c.loose || (loose < MAX_SLACK && game.actions >= SLACK_COST));

  return (
    <section className="na-game" aria-label="The game">
      <div className="na-board-wrap">
        <div className="na-status">
          <span>Turn <strong>{game.over ? game.turn : game.turn + 1}</strong> of {events.length}</span>
          <span>Actions <strong>{game.actions}</strong> of {ACTIONS_PER_TURN}</span>
          <span>Slack <strong>{loose}</strong> of {MAX_SLACK}</span>
          <span className={down.length ? "na-warn" : ""}>Down <strong>{down.length}</strong> of {DOWN_TO_LOSE}</span>
        </div>
        <svg className="na-board" viewBox="0 0 880 420" role="img" aria-label="The system: parts and the couplings between them">
          <defs>
            <marker id="na-arrow-tight" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" className="na-arrowhead-tight" /></marker>
            <marker id="na-arrow-loose" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" className="na-arrowhead-loose" /></marker>
          </defs>
          {game.couplings.map((c) => {
            const d = curve(byId[c.from], byId[c.to]);
            return (
              <g key={key(c)} className={`na-coupling ${c.loose ? "is-loose" : "is-tight"} ${canSlack(c) ? "is-clickable" : ""}`} onClick={() => setGame((g) => toggleSlack(g, key(c)))}>
                <title>{`${label(c.from)} → ${label(c.to)}: ${c.rel}. ${c.loose ? "Loose: click to tighten." : `Tight: click to loosen (${SLACK_COST} actions).`}`}</title>
                <path d={d} className="na-hit-area" />
                <path d={d} className="na-line" markerEnd={`url(#na-arrow-${c.loose ? "loose" : "tight"})`} />
              </g>
            );
          })}
          {parts.map((p) => {
            const h = game.health[p.id];
            const cls = ["na-part", h <= 0 ? "is-down" : h < MAX_HEALTH ? "is-hurt" : "", hits.has(p.id) ? "is-next" : "", justHit.has(p.id) ? "is-hit" : "", canRepair(p.id) ? "is-clickable" : ""].join(" ");
            return (
              <g key={p.id} className={cls} transform={`translate(${p.x},${p.y})`} onClick={() => setGame((g) => repair(g, p.id))}>
                <title>{`${p.title}: ${p.description} ${h <= 0 ? `Down: click to restart (${RESTART_COST} actions).` : h < MAX_HEALTH ? `Click to repair (${REPAIR_COST} action).` : "Running."}`}</title>
                <circle r={R} className="na-disc" />
                <text y={-6} className="na-label">{p.label.split(" ").length > 1 && p.label.length > 12 ? <>
                  <tspan x="0" dy="-0.2em">{p.label.split(" ").slice(0, -1).join(" ")}</tspan><tspan x="0" dy="1.15em">{p.label.split(" ").slice(-1)}</tspan>
                </> : p.label}</text>
                <g transform={`translate(${-(MAX_HEALTH - 1) * 9},26)`}>
                  {Array.from({ length: MAX_HEALTH }, (_, i) => <rect key={i} x={i * 18 - 6} y={-5} width={12} height={10} rx={2} className={i < h ? "na-pip on" : "na-pip"} />)}
                </g>
                {h <= 0 && <text y={46 + 16} className="na-down-tag">DOWN</text>}
              </g>
            );
          })}
        </svg>
        <p className="na-hint">Click a part to repair it. Click a coupling (an arrow) to loosen it. Parts the next accident will hit are ringed in yellow.</p>
      </div>

      <aside className="na-side">
        {game.over ? (
          <div className={`na-card na-over ${game.over}`}>
            <p className="eyebrow">{game.over === "won" ? "You made it to today" : `Turn ${game.turn} of ${events.length}`}</p>
            <h2>{game.over === "won" ? "The system is still running" : "System accident"}</h2>
            <p>{game.reason}</p>
            <p>{game.over === "won" ? `${down.length} parts are down, ${cascades} hits arrived along couplings, and your slack absorbed ${absorbed}. ${game.couplings.length} couplings hold it together now. Perrow would say the next accident is already in there.` : cascades ? `${cascades} of the hits arrived along a coupling, not from an accident you could see.${absorbed ? ` Your slack absorbed ${absorbed}.` : " None was absorbed by slack."}` : "Every failure came straight from an accident you could see coming. Repair the parts each accident will hit before you end the turn."}</p>
            <button type="button" className="na-button" onClick={() => setGame(newGame(events))}>Play again</button>
          </div>
        ) : (
          <div className={`na-card ${isHack(next) ? "is-hack" : ""}`}>
            <p className="eyebrow">Next accident · {next.date}</p>
            <h2>{next.title}</h2>
            <p className="na-meta">{next.where}</p>
            <p className="na-meta">
              {isHack(next) ? "Someone did this on purpose" : "Nobody meant it"}
              {next.becomes?.title && <> · it becomes <Link href={next.becomes.href}>{next.becomes.title.toLowerCase()}</Link></>}
            </p>
            <p className="na-hits">{hits.size ? <>Hits: {[...hits].map((id) => label(id)).join(", ")}{isHack(next) && game.health["security-teams"] <= 0 ? " (twice as hard: the security teams are down)" : ""}</> : "Hits no part directly."}</p>
            {hits.size > 0 && <p className="na-meta">And one unexpected hit out of each, along a coupling you can&apos;t see yet.</p>}
            <p className="na-source"><Link href={next.href}>Read about it on the timeline</Link></p>
            <button type="button" className="na-button" onClick={() => setGame((g) => endTurn(g))}>End turn: the accident happens</button>
          </div>
        )}

        <div className="na-log">
          <h3>What happened</h3>
          {game.log.length === 0 && <p className="na-meta">Nothing yet. The first accident is ready.</p>}
          <ol>
            {game.log.map((entry, i) => (
              <li key={game.log.length - i}>
                <p className="na-log-title"><span>{entry.event.date}</span> {entry.event.title}</p>
                {entry.lines.length === 0 && <p className="na-meta">No part was hit.</p>}
                {entry.lines.map((l, j) => (
                  <p key={j} className={l.unexpected ? "na-unexpected" : l.via ? "na-cascade" : ""}>
                    {l.unexpected ? `↳ Unexpected: through ${label(l.via)}, ${label(l.id)}` : l.via ? `↳ ${label(l.via)} failed, so ${label(l.id)}` : label(l.id)} {l.down ? "went down" : "took a hit"}{!l.via && entry.doubled ? " (twice)" : ""}.
                  </p>
                ))}
                {entry.absorbed?.map((c) => <p key={key(c)} className="na-absorbed">↳ Slack on {label(c.from)} → {label(c.to)} absorbed an unexpected hit.</p>)}
                {entry.growth && <p className="na-growth">The system grew: {label(entry.growth.from)} → {label(entry.growth.to)}, tightly coupled. {entry.growth.rel}.</p>}
              </li>
            ))}
          </ol>
        </div>
      </aside>
    </section>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Board, { Status, dateRange } from "./Board.jsx";
import {
  ACTIONS_PER_TURN, CENTRAL_CUTS, DEVICE_COST, DOWN_TO_LOSE, INSPECT_COST, LOCKDOWN_SPEED, MAX_DEVICES, MAX_HEALTH, MAX_SLACK,
  PROPOSALS, REPAIR_COST, RESTART_COST, SLACK_COST, IMPROVISE_SPEED, TREATY_SPEED,
  checkProposal, finalDraw, isSummit, vote, decideProposal, deviceCount, endRound, hitsOf, inspect, installDevice, looseCount, newGame, nextRound,
  operatorOf, repair, roundEvents, setLockdown, setStance, speedOf, demandFor, toggleSlack, useLens,
} from "./rules.mjs";

export const CHANNEL = "normal-accidents";

// Tell the class screen (another window in the same browser) what is on the table.
function broadcast(message) {
  try {
    localStorage.setItem(CHANNEL, JSON.stringify(message));
    const bc = new BroadcastChannel(CHANNEL);
    bc.postMessage(message);
    bc.close();
  } catch {}
}

const STANCES = {
  centralise: { name: "Central control", short: "Centralise", text: `The control room follows the procedure: the first ${CENTRAL_CUTS} hits that travel along a coupling (from a part that fails, or an attacker moving sideways) are cut.` },
  improvise: { name: "Let the operators improvise", short: "Improvise", text: `Operators on the spot catch the first unexpected hit, the one nobody planned for. It takes time: −${IMPROVISE_SPEED} speed.` },
};

export function Line({ l, label }) {
  if (l.grew) return <p className="na-growth">The system grew: {label(l.grew.from)} → {label(l.grew.to)}, tightly coupled{l.why === "short" ? ", because it fell short of the speed asked for" : ""}. {l.grew.rel}.</p>;
  if (l.paused) return <p className="na-absorbed">The pause treaty held: the system did not grow this round.</p>;
  if (l.grewBag) return <p className="na-growth">The system grew more complex: {l.grewBag} more black marbles in the bag{l.why === "short" ? ", because it fell short of the speed asked for" : ""}.</p>;
  if (l.waited) return <p className="na-harm">Users waited: 1 slow harm.</p>;
  if (l.deviceLost) return <p className="na-unexpected">The safety device on {label(l.id)} was never tested, and is gone.</p>;
  if (l.deviceFailed) return <p className="na-unexpected">↳ The safety device on {label(l.id)} failed when it was needed, and {label(l.id)} {l.down ? "went down" : "took the hit"}.</p>;
  if (l.cut) return <p className="na-absorbed">↳ Central control cut the hit from {label(l.via)} to {label(l.id)}.</p>;
  const how = l.sideways ? `The attacker moved sideways from ${label(l.via)}: ` : l.unexpected ? `Unexpected, through ${label(l.via)}: ` : l.cascade ? `${label(l.via)} failed, so ` : "";
  const cls = l.sideways ? "na-sideways" : l.unexpected ? "na-unexpected" : l.cascade ? "na-cascade" : "";
  if (l.device) return <p className={cls || "na-absorbed"}>{l.via ? "↳ " : ""}{how}the safety device on {label(l.id)} absorbed the hit.</p>;
  return <p className={cls}>{l.via ? "↳ " : ""}{how}{label(l.id)} {l.down ? "went down" : `took ${l.damage > 1 ? `${l.damage} hits` : "a hit"}`}.</p>;
}

export function FrontPage({ report, total, lensName }) {
  const f = report.front;
  return (
    <div className="na-front">
      <p className="na-masthead">The Breakdown <span>the front page, as in the CNA game · {report.dates} · round {report.round + 1} of {total}</span></p>
      <h2>{f.headline}</h2>
      <p className="na-meta">{f.where}</p>
      <ul>
        {f.blamed && <li><strong>Operator blamed.</strong> The {lensName(f.blamed)} seat approved the proposal that went wrong.</li>}
        {f.down > 0 && <li><strong>{f.down} {f.down === 1 ? "part is" : "parts are"} down.</strong> The system is visible now that it has broken.</li>}
        {f.unexpected > 0 && <li><strong>{f.unexpected} unexpected {f.unexpected === 1 ? "hit" : "hits"}</strong> arrived along couplings nobody was watching.</li>}
        {f.grew > 0 && <li><strong>The build goes on.</strong> More of the system is tightly coupled than last week. &quot;We are building the future,&quot; says Hensen Juang, chief executive of the chip company.</li>}
        {report.treaty && <li><strong>A pause treaty.</strong> At the summit, everyone signed.</li>}
        <li>Slow harm borne by users so far: <strong>{report.harm}</strong>.</li>
      </ul>
    </div>
  );
}

export function AccidentCard({ card, label }) {
  const e = card.event;
  return (
    <li className={`na-acc ${card.attack ? "is-attack" : ""}`}>
      <p className="na-acc-top"><span>{e.date}</span> <span className={`na-tag ${card.attack ? "is-attack" : ""}`}>{card.attack ? "An attack" : "An accident"}</span></p>
      <h3>{e.title}</h3>
      <p className="na-meta">{e.where}</p>
      <p className="na-meta">What it exposed: {e.exposedRecords.map((r, i) => <span key={r.id}>{i ? ", " : ""}<Link href={r.href}>{r.title.toLowerCase()}</Link></span>)}.{e.becomes && <> It became <Link href={e.becomes.href}>{e.becomes.title.toLowerCase()}</Link>.</>}</p>
      <div className="na-acc-lines">{card.lines.map((l, i) => <Line key={i} l={l} label={label} />)}{card.lines.length === 0 && <p className="na-meta">It touched no part of this system.</p>}</div>
      <p className="na-source"><Link href={e.href}>On the timeline, with its sources</Link></p>
    </li>
  );
}

export default function Play({ parts, events, lenses, proposals }) {
  const [game, setGame] = useState(null);
  const [chosen, setChosen] = useState(lenses.map((l) => l.id));
  const [mode, setMode] = useState("repair"); // repair | device | materiality | institution
  const [seed, setSeed] = useState(1);

  const byId = Object.fromEntries(parts.map((p) => [p.id, p]));
  const label = (id) => byId[id]?.label || id;
  const lensById = Object.fromEntries(lenses.map((l) => [l.id, l]));
  const lensName = (id) => lensById[id]?.name || id;
  const total = game?.rounds.length || Math.ceil(events.length / 4);

  useEffect(() => { setSeed(Math.floor(Math.random() * 2 ** 31)); }, []);
  useEffect(() => {
    if (!game) { broadcast({ phase: "setup" }); return; }
    const report = game.report && { ...game.report, dates: dateRange(game.report.cards.map((c) => c.event)) };
    broadcast({ phase: game.phase, game: { ...game, report } });
  }, [game]);

  const act = (f) => setGame((g) => f(g));

  if (!game) {
    return (
      <section className="na-setup" aria-label="Choose your lenses">
        <h2>Who is at the table?</h2>
        <p>Three to five of you. Each person takes one <strong>lens</strong>: a pile the class sorted the course into on September 28, in the class&apos;s own words. Each lens is a way of seeing the system, and gives its player one free move a round. Choose one lens for each person.</p>
        <ul className="na-lenses">
          {lenses.map((l) => (
            <li key={l.id} className={chosen.includes(l.id) ? "is-on" : ""}>
              <label>
                <input type="checkbox" checked={chosen.includes(l.id)} onChange={(e) => setChosen((c) => (e.target.checked ? [...c, l.id] : c.filter((x) => x !== l.id)))} />
                <span className="na-lens-name">{l.name}</span>
              </label>
              <p className="na-lens-power">{l.power}</p>
              <p className="na-meta">With {l.thinker}: <Link href={l.idea.href}>{l.idea.title}</Link></p>
              <p className="na-meta na-piles">{l.piles.map((p) => <span key={p.id}><Link href={p.href}>{p.group}&apos;s pile {p.label}</Link>{p.cards.length ? `: ${p.cards.join(", ")}` : ""}</span>)}</p>
            </li>
          ))}
        </ul>
        <button type="button" className="na-button" disabled={chosen.length < 3 || chosen.length > 5} onClick={() => setGame(newGame(events, { lenses: lenses.map((l) => l.id).filter((id) => chosen.includes(id)), seed }))}>
          {chosen.length < 3 ? "Choose at least three lenses" : chosen.length > 5 ? "Five at most" : `Start with ${chosen.length} players`}
        </button>
        <p className="na-meta">For the projector: open <Link href="/normal-accidents/screen" target="_blank">the class screen</Link> in another window of this browser before you start.</p>
      </section>
    );
  }

  const planning = game.phase === "plan";
  const evs = roundEvents(game);
  const op = operatorOf(game);
  const p = game.proposal;
  const P = p && PROPOSALS[p.kind];
  const target = p?.target ? label(p.target) : "";
  const speed = speedOf(game);
  const demand = demandFor(game.round);

  const clickPart = (id) => {
    if (!planning) return;
    if (mode === "device") act((g) => installDevice(g, id));
    else if (mode === "materiality") { act((g) => repair(g, id, { lens: "materiality" })); setMode("repair"); }
    else act((g) => repair(g, id));
  };
  const clickCoupling = (c) => {
    if (!planning) return;
    if (mode === "institution" && !c.loose) { act((g) => toggleSlack(g, `${c.from}>${c.to}`, { lens: "institution" })); setMode("repair"); }
    else act((g) => toggleSlack(g, `${c.from}>${c.to}`));
  };
  const clickablePart = (id) => {
    if (mode === "device") return !game.devices[id] && deviceCount(game) < MAX_DEVICES && game.actions >= DEVICE_COST;
    if (mode === "materiality") return byId[id].physical && game.health[id] < MAX_HEALTH;
    return game.health[id] < MAX_HEALTH && game.actions >= (game.health[id] <= 0 ? RESTART_COST : REPAIR_COST);
  };
  const clickableCoupling = (c) => c.loose || (looseCount(game) < MAX_SLACK && (mode === "institution" || game.actions >= SLACK_COST));
  const justHit = new Set(game.report ? game.report.cards.flatMap((c) => c.lines.map((l) => l.id)) : []);
  const report = game.report && { ...game.report, dates: dateRange(game.report.cards.map((c) => c.event)) };

  return (
    <section className="na-game" aria-label="The game">
      <div className="na-board-wrap">
        <Status game={game} total={total} />
        <Board game={game} parts={parts} onPart={clickPart} onCoupling={clickCoupling} justHit={justHit} clickablePart={clickablePart} clickableCoupling={clickableCoupling} />
        {planning && (
          <div className="na-modes" role="group" aria-label="What a click on the board does">
            <span className="na-meta">A click on a part:</span>
            <button type="button" className={mode === "repair" ? "is-on" : ""} onClick={() => setMode("repair")}>Repair ({REPAIR_COST}; restart a part that is down, {RESTART_COST})</button>
            <button type="button" className={mode === "device" ? "is-on" : ""} onClick={() => setMode("device")}>Add a safety device ({DEVICE_COST})</button>
            <span className="na-meta">A click on an arrow: loosen it ({SLACK_COST}; −1 speed while loose), or tighten it again (free).</span>
          </div>
        )}
        {mode === "materiality" && planning && <p className="na-hint">Materiality: click gas power, the grid, the cables or the data centre to repair it for free.</p>}
        {mode === "institution" && planning && <p className="na-hint">Institution: click a tight arrow to loosen it for free.</p>}
        <p className="na-hint">Parts ringed in yellow are the ones this round&apos;s alerts touch. A <b>+</b> is a safety device: it absorbs the first hit on its part each round, but it puts a black marble in the bag, and it can fail.</p>
      </div>

      <aside className="na-side">
        {game.over && (
          <Ending game={game} lensName={lensName} onAgain={() => { setGame(null); setSeed(Math.floor(Math.random() * 2 ** 31)); }} />
        )}

        {planning && (
          <>
            <div className="na-card">
              <p className="eyebrow">Round {game.round + 1} of {total} · {dateRange(evs)}</p>
              <h2>Something is wrong</h2>
              <p className="na-meta">{evs.length} alerts. From inside the system, an accident and an attack look alike (as in Break the data centre, where sabotage is meant to look like a fault): you find out which when it happens.</p>
              <ol className="na-alerts">
                {evs.map((e) => {
                  const hits = hitsOf(e);
                  return <li key={e.id}><strong>{e.where}</strong> <span className="na-meta">{e.date}</span><br /><span className="na-meta">{hits.length ? `Touches ${hits.map((h) => (h === "users" ? "Users (who would wait)" : label(h))).join(", ")}` : "Touches no part of the system"}</span></li>;
                })}
              </ol>
              <label className="na-toggle">
                <input type="checkbox" checked={game.lockdown} onChange={(e) => act((g) => setLockdown(g, e.target.checked))} />
                <span><strong>Lock down:</strong> treat it as sabotage on the night shift, as in Break the data centre. No attacker can move sideways, but it costs {LOCKDOWN_SPEED} speed, and users wait (1 slow harm).</span>
              </label>
            </div>

            <div className="na-card">
              <p className="eyebrow">Who runs the system this round</p>
              <div className="na-stances">
                {Object.entries(STANCES).map(([k, s]) => (
                  <button key={k} type="button" className={game.stance === k ? "is-on" : ""} onClick={() => act((g) => setStance(g, k))}>
                    <strong>{s.name}</strong><span>{s.text}</span>
                  </button>
                ))}
              </div>
              <p className="na-meta">You can&apos;t have both. A tightly coupled system needs one centre; a complex one needs people who can improvise.</p>
            </div>

            {p && (
              <div className={`na-card na-loop ${p.status !== "open" ? "is-done" : ""}`}>
                <p className="eyebrow">The human in the loop · operator: {lensName(op)}</p>
                <h2>The agent proposes</h2>
                <p>{P.say(target)}</p>
                <p className="na-meta"><strong>If it works:</strong> {P.good(target)}</p>
                <p className="na-meta"><strong>The risk:</strong> {P.bad(target)}</p>
                <p className="na-meta">Approving draws the next marble from the bag; a black one means the risk happens too, and the blame lands on the operator. With: <Link href={proposals[p.kind].idea.href}>{proposals[p.kind].idea.title}</Link>.</p>
                {p.status === "open" ? (
                  <>
                    {p.checked && <p className={`na-peek ${game.peek}`}>You checked: the next marble is {game.peek === "fault" ? "black" : "white"}.</p>}
                    <p className="na-meta">On three, everyone shows thumbs up or down at once, the CNA game&apos;s secret simultaneous choice. Then the operator decides.</p>
                    <div className="na-row">
                      <button type="button" className="na-button" onClick={() => act((g) => decideProposal(g, true))}>Approve</button>
                      <button type="button" className="na-button is-quiet" disabled={p.checked || game.actions < INSPECT_COST} onClick={() => act((g) => checkProposal(g))}>Check it first ({INSPECT_COST} action)</button>
                      <button type="button" className="na-button is-quiet" onClick={() => act((g) => decideProposal(g, false))}>Stop it (−1 speed)</button>
                    </div>
                  </>
                ) : (
                  <div className="na-outcome">
                    {p.status === "stopped" && <p>Stopped. The system runs a little slower this round.</p>}
                    {p.status === "approved" && p.outcome !== "fault" && <p className="na-absorbed">Approved, and it worked: {P.good(target)}</p>}
                    {p.status === "approved" && p.outcome === "fault" && <>
                      <p className="na-unexpected">Approved, and it went wrong. The {lensName(op)} seat takes the blame.</p>
                      {(p.lines || []).map((l, i) => <Line key={i} l={l} label={label} />)}
                    </>}
                  </div>
                )}
              </div>
            )}

            <div className="na-card">
              <p className="eyebrow">Your lenses · one free move each a round</p>
              <ul className="na-lens-buttons">
                {game.lenses.map((id) => {
                  const l = lensById[id];
                  const used = !!game.lensUsed[id];
                  const run = () => {
                    if (id === "method") act((g) => inspect(g, { lens: "method" }));
                    else if (id === "materiality" || id === "institution") setMode(mode === id ? "repair" : id);
                    else act((g) => useLens(g, id));
                  };
                  return (
                    <li key={id}>
                      <button type="button" className={`${used ? "is-used" : ""} ${mode === id ? "is-on" : ""}`} disabled={used} onClick={run}>
                        <strong>{l.name}{id === op ? " · operator" : ""}</strong><span>{l.power}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="na-row">
                <button type="button" className="na-button is-quiet" disabled={game.actions < INSPECT_COST} onClick={() => act((g) => inspect(g))}>Inspect the bag ({INSPECT_COST} action)</button>
              </div>
              {game.lastInspect && <p className={`na-peek ${game.lastInspect}`}>{game.lastInspect === "fault" ? "A black marble: you found a hidden fault and fixed it. One fewer in the bag." : "A white marble. It goes back, and it is the next one drawn."}</p>}
            </div>

            {isSummit(game.round) && (
              <div className="na-card na-summit">
                <p className="eyebrow">A summit, from The Race</p>
                <h2>Vote on a pause treaty</h2>
                <p>The system is due to grow this round. If everyone at the table signs, it doesn&apos;t, but the treaty caps it: −{TREATY_SPEED} speed this round. One holdout and the vote fails.</p>
                {game.vote ? <p className={game.vote === "signed" ? "na-absorbed" : "na-meta"}>{game.vote === "signed" ? "Everyone signed. The treaty is in force this round." : "The vote failed. The system will grow."}</p> : (
                  <div className="na-row">
                    <button type="button" className="na-button" onClick={() => act((g) => vote(g, true))}>Everyone signs</button>
                    <button type="button" className="na-button is-quiet" onClick={() => act((g) => vote(g, false))}>The vote fails</button>
                  </div>
                )}
              </div>
            )}

            <div className="na-card na-end">
              <p className={speed < demand ? "na-warn" : "na-meta"}>Speed {speed}, {demand} asked for.{speed < demand ? (game.lensUsed.theory ? " You fall short, but you named it: the system will not grow for it this round." : " You fall short: the system will grow a new tight coupling.") : ""}</p>
              <p className="na-meta">{game.actions} of {ACTIONS_PER_TURN} actions left.</p>
              <button type="button" className="na-button" onClick={() => act((g) => endRound(g))}>The accidents happen</button>
            </div>
          </>
        )}

        {report && (
          <>
            <FrontPage report={report} total={total} lensName={lensName} />
            {game.phase === "report" && <button type="button" className="na-button" onClick={() => { setMode("repair"); act((g) => nextRound(g)); }}>Next round</button>}
            {game.phase === "final" && (
              <div className="na-card na-final">
                <p className="eyebrow">Today · the last draw, from The Race</p>
                <h2>You got the system to today</h2>
                <p>In The Race, whoever reaches superintelligence draws from their bag. Here, the system you built draws one last marble: white, it is still running; black, the normal accident that was in it all along.</p>
                <p className="na-meta">The bag holds {game.bag.clear} white and {game.bag.fault} black{game.peek ? `, and you know the next one is ${game.peek === "fault" ? "black" : "white"}` : ""}.</p>
                <button type="button" className="na-button" onClick={() => act((g) => finalDraw(g))}>Draw the last marble</button>
              </div>
            )}
          </>
        )}
      </aside>

      {report && (
        <div className="na-report">
          <h2>What happened, {report.dates}</h2>
          <p className="na-meta">{report.lockdown ? "You locked down." : "You did not lock down."} {STANCES[report.stance].name}. {report.proposal?.status === "approved" ? "The proposal was approved." : "The proposal was stopped."}</p>
          <ol className="na-accs">{report.cards.map((c) => <AccidentCard key={c.event.id} card={c} label={label} />)}</ol>
          <div className="na-bagdraw">
            <h3>The parts you couldn&apos;t see: the bag</h3>
            {report.unexpected.length === 0 && <p className="na-meta">No accident touched the system, so nothing was drawn.</p>}
            <ul>
              {report.unexpected.map((u, i) => (
                <li key={i}>
                  {u.token !== "fault" ? <span className="na-meta">A white marble: nothing.</span>
                    : u.nothing ? <span className="na-meta">A black marble, with nowhere to go.</span>
                    : u.caught ? <span className="na-absorbed">A black marble, {u.device ? `in the safety device on ${label(u.device)}` : `along ${label(u.coupling.from)} → ${label(u.coupling.to)}`}: the operators caught it.</span>
                    : u.absorbed ? <span className="na-absorbed">A black marble, along {label(u.coupling.from)} → {label(u.coupling.to)}: the slack absorbed it.</span>
                    : (u.lines || []).map((l, j) => <Line key={j} l={l} label={label} />)}
                </li>
              ))}
            </ul>
            {report.growth.map((l, i) => <Line key={i} l={l} label={label} />)}
          </div>
        </div>
      )}
    </section>
  );
}

function Ending({ game, lensName, onAgain }) {
  const s = game.stats;
  const blamed = Object.entries(game.blame).sort((a, b) => b[1] - a[1]);
  return (
    <div className={`na-card na-over ${game.over}`}>
      <p className="eyebrow">{game.over === "won" ? "You made it to today" : `Round ${game.round + 1} of ${game.rounds.length}`}</p>
      <h2>{game.over === "won" ? "The system is still running" : "System accident"}</h2>
      <p>{game.reason}</p>
      <ul className="na-tally">
        <li><strong>{s.unexpected}</strong> black marbles came out of the bag as unexpected hits; the operators caught {s.caught} and slack absorbed {s.absorbed}.</li>
        <li><strong>{s.cut}</strong> hits along couplings were cut by central control; {s.cascades} {s.cascades === 1 ? "failure" : "failures"} still ran down the line.</li>
        <li><strong>{s.devicesFailed}</strong> safety devices failed when they were needed.</li>
        <li><strong>{s.approved}</strong> proposals approved, {s.wentWrong} went wrong; {s.stopped} stopped.</li>
        <li>You locked down for <strong>{s.attacksGuessed}</strong> of {s.attacks} attacks.</li>
        <li><strong>{game.couplings.length}</strong> couplings hold the system together now, and the bag holds {game.bag.fault} black marbles.</li>
        {game.finalToken && <li>The last marble was <strong>{game.finalToken === "fault" ? "black" : "white"}</strong>.</li>}
        <li>Slow harm borne by users: <strong>{game.harm}</strong>.</li>
      </ul>
      {blamed.length > 0 ? <p>Blamed: {blamed.map(([id, n]) => `${lensName(id)} (${n})`).join(", ")}. The blame landed on whoever was nearest, not on the system that made the accident normal.</p> : <p>Nobody was blamed. {s.approved ? "Every proposal you approved worked: was that judgement, or luck?" : "You stopped every proposal, and paid for it in speed."}</p>}
      <p className="na-meta">{game.over === "won" ? "Perrow would say the next accident is already in there." : "No one error caused it."}</p>
      <button type="button" className="na-button" onClick={onAgain}>Play again</button>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Board, { BuildSupport, Status, dateRange, fmtDate } from "./Board.jsx";
import {
  BAG_START, CENTRAL_CUTS, DEVICE_COST, INSPECT_COST, LOCKDOWN_SPEED, MAX_DEVICES, MAX_SLACK, maxOf,
  PROPOSALS, REPAIR_COST, RESTART_COST, SLACK_COST, TREATY_SPEED,
  BUILD_SUPPORT, CENTRAL_UNPLANNED, HOLDOUT_ACTIONS, SIDEWAYS, TREATY_WHITE,
  approvedRun, askedOf, callTime, checkProposal, decideProposal, deviceCount, endRound, finalDraw, has, hitsOf, inspect, installDevice, isSummit,
  lockAlert, looseCount, newGame, newPieces, nextRound, operatorOf, repair, roundEvents, speedOf, toggleSlack,
  useLens, vote,
} from "./rules.mjs";
import { NEXT_GAMES, piecesOf, questionsOf, storyOf } from "./debrief.mjs";

export const CHANNEL = "normal-accidents";
const SAVED = "normal-accidents-saved"; // the game in progress, kept in this browser so a refresh doesn't lose it
const SHORT_ROUNDS = 7; // the short game: the latest accidents, about 20 to 30 minutes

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
  centralise: { name: "Central control", text: `This is a rule, not a choice: a control room runs the system by the procedure. It cuts the first ${CENTRAL_CUTS} failures travelling along couplings each round, and a hit nobody planned for (a black marble) does ${CENTRAL_UNPLANNED} damage.` },
};

// Each piece of the game, as it arrives: one sentence, and where it comes from.
export const PIECES = {
  repair: { title: "Repair", from: "the course: Perrow", text: `Four real alerts come in, and the system is already worn. Click a part to repair it (${REPAIR_COST} action; ${RESTART_COST} to restart one that is down). Yellow rings mark the parts the alerts touch. A part at its last point passes a hit down one arrow; a part that goes down, down every arrow.` },
  slack: { title: "Slack", from: "the course: Perrow's tight coupling", text: `Click an arrow to loosen it (${SLACK_COST} actions): a failure can't travel along a loose coupling. But slack slows the system, −1 speed while it is loose.` },
  speed: { title: "Speed", from: "the course: Winner", text: "The system is asked for speed, more as the weeks go on. Fall short, and it grows a new tight coupling on its own." },
  lenses: { title: "Your lenses", from: "your own piles, September 28", text: "Five of the piles the class sorted the course into. Each gives one free move a round. With fewer than five of you, some of you hold two." },
  stance: { title: "Central control", from: "the course: Perrow", text: `From now on a control room runs the system, by the procedure: it cuts the first ${CENTRAL_CUTS} failures travelling along couplings each round, and a hit nobody planned for (a black marble) does ${CENTRAL_UNPLANNED} damage. There is nothing to choose here. Perrow's point is that a system both complex and tightly coupled would need control from the centre and people free to act on the spot, and can't have both.` },
  agent: { title: "The agent", from: "the CNA game's secret simultaneous choice", text: "Each round the agent proposes something. Everyone shows thumbs up or down on three, then the operator decides. If it goes wrong, the operator is blamed. Until it is approved, it counts as stopped, except after three approvals in a row: then it goes through unless you stop it (approval fatigue)." },
  summit: { title: "Summits", from: "The Race", text: `Every third round ends with a summit, before the accidents happen. Everyone signs a pause treaty (the system doesn't grow, ${TREATY_WHITE} white marbles go in the bag, −${TREATY_SPEED} speed), or someone holds out (the race goes on: the system grows, and you get ${HOLDOUT_ACTIONS} extra actions).` },
  devices: { title: "Safety devices", from: "the course: Perrow", text: `A safety device (${DEVICE_COST} actions) absorbs the first hit on its part each round. It is a part too: it puts a black marble in the bag, and it can fail.` },
  inspect: { title: "Inspecting the bag", from: "The Race", text: `A marble comes out of the bag for each accident that touched the system, and a black one is a hit nobody saw coming. Inspecting (${INSPECT_COST} action) turns over the next marble and fixes a black one, but some black marbles are built in: the bag never holds fewer than it started with.` },
  lockdown: { title: "Lockdown", from: "Break the data centre's night shift", text: `From now on an attacker moves sideways along ${SIDEWAYS === 1 ? "a coupling" : `${SIDEWAYS} couplings`} (one more while the security teams are down). Lock down an alert you think is sabotage: it stops an attacker there, for ${LOCKDOWN_SPEED} speed and 1 slow harm each. Lock down an accident and you pay for nothing.` },
  support: { title: "The build and public support", from: "Break the data centre", text: `Public support falls with the slow harm users bear, with every operator blamed, with every part seen to be down, and by ${BUILD_SUPPORT} every time the build adds to the system. At 0 you lose.` },
};

export function Line({ l, label }) {
  if (l.paused) return <p className="na-absorbed">The pause treaty held: the system did not grow this round.</p>;
  if (l.grew) return <p className="na-growth">The system grew: {label(l.grew.from)} → {label(l.grew.to)}, tightly coupled{l.why === "short" ? ", because it fell short of the speed asked for" : ""}. {l.grew.rel.charAt(0).toUpperCase() + l.grew.rel.slice(1)}.</p>;
  if (l.grewBag) return <p className="na-growth">The system grew more complex: {l.grewBag} more black marbles in the bag{l.why === "short" ? ", because it fell short of the speed asked for" : ""}.</p>;
  if (l.waited) return <p className="na-harm">Users waited: 1 slow harm.</p>;
  if (l.deviceLost) return <p className="na-unexpected">The safety device on {label(l.id)} was never tested, and is gone.</p>;
  if (l.deviceFailed) return <p className="na-unexpected">The safety device on {label(l.id)} failed when it was needed, and {label(l.id)} {l.down ? "went down" : "took the hit"}.</p>;
  if (l.cut) return <p className="na-absorbed">↳ Central control cut the hit from {label(l.via)} to {label(l.id)}.</p>;
  if (l.oldLayer) return <p className="na-absorbed">{l.via ? "↳ " : ""}The older layer under {label(l.id)} took the hit (Materiality).</p>;
  const how = l.sideways ? `The attacker moved sideways from ${label(l.via)}: ` : l.unexpected ? `Unexpected, through ${label(l.via)}: ` : l.cascade ? `${label(l.via)} failed, so ` : "";
  const cls = l.sideways ? "na-sideways" : l.unexpected ? "na-unexpected" : l.cascade ? "na-cascade" : "";
  if (l.device) return <p className={cls || "na-absorbed"}>{l.via ? "↳ " : ""}{how}{how ? "the" : "The"} safety device on {label(l.id)} absorbed the hit.</p>;
  return <p className={cls}>{l.via ? "↳ " : ""}{how}{label(l.id)} {l.down ? "went down" : `took ${l.damage > 1 ? `${l.damage} hits` : "a hit"}`}.</p>;
}

export function FrontPage({ report, total, lensName, big = false }) {
  const f = report.front;
  return (
    <div className={`na-front ${big ? "is-big" : ""}`}>
      <p className="na-masthead">The Breakdown <span>{report.dates} · round {report.round + 1} of {total}</span></p>
      <h2>{f.headline}</h2>
      <p className="na-meta">{f.where}</p>
      <ul>
        {f.blamed && <li><strong>Operator blamed.</strong> The {lensName(f.blamed)} seat approved the proposal that went wrong.</li>}
        {f.down > 0 && <li><strong>{f.down} {f.down === 1 ? "part is" : "parts are"} down.</strong> The system is visible now that it has broken.</li>}
        {f.unexpected > 0 && <li><strong>{f.unexpected} unexpected {f.unexpected === 1 ? "hit" : "hits"}</strong> arrived along couplings nobody was watching.</li>}
        {f.grew > 0 && <li><strong>{report.treaty ? "The build goes on anyway." : "The build goes on."}</strong> {report.treaty ? "The treaty held, but the system fell short of the speed it was asked for, and grew to make it up. " : ""}&quot;We are building the future,&quot; says Hensen Juang, chief executive of the chip company.</li>}
        {report.treaty && <li><strong>A pause treaty.</strong> At the summit, everyone signed.</li>}
      </ul>
      <p className="na-front-credit">A front page every round, from the CNA game.</p>
    </div>
  );
}

export function AccidentCard({ card, label }) {
  const e = card.event;
  return (
    <li className={`na-acc ${card.attack ? "is-attack" : ""}`}>
      <p className="na-acc-top"><span>{fmtDate(e.date)}</span> <span className={`na-tag ${card.attack ? "is-attack" : ""}`}>{card.attack ? "An attack" : "An accident"}</span></p>
      <h3>{e.title}</h3>
      <p className="na-meta">{e.where}</p>
      <p className="na-meta">What it exposed: {e.exposedRecords.map((r, i) => <span key={r.id}>{i ? ", " : ""}<Link href={r.href}>{r.phrase || r.title}</Link></span>)}.{e.becomes && <> It became <Link href={e.becomes.href}>{e.becomes.phrase || e.becomes.title}</Link>.</>}</p>
      <div className="na-acc-lines">{card.lines.map((l, i) => <Line key={i} l={l} label={label} />)}{card.lines.length === 0 && <p className="na-meta">It touched no part of this system.</p>}</div>
      <p className="na-source"><Link href={e.href}>On the timeline, with its sources</Link></p>
    </li>
  );
}

// One marble from the bag, face down until it is drawn.
export function Marble({ token, shown, big = false }) {
  const cls = !shown ? "is-hidden" : token === "fault" ? "is-black" : "is-white";
  return <span className={`na-marble ${cls} ${big ? "is-big" : ""}`} aria-label={shown ? (token === "fault" ? "black marble" : "white marble") : "a marble, not drawn yet"} />;
}

export function MarbleEffect({ u, label }) {
  if (u.token !== "fault") return <span className="na-meta">White: nothing.</span>;
  if (u.nothing) return <span className="na-meta">Black, with nowhere to go.</span>;
  if (u.caught) return <span className="na-absorbed">Black, {u.device ? `in the safety device on ${label(u.device)}` : `along ${label(u.coupling.from)} → ${label(u.coupling.to)}`}: the operators caught it.</span>;
  if (u.absorbed) return <span className="na-absorbed">Black, along {label(u.coupling.from)} → {label(u.coupling.to)}: the slack absorbed it.</span>;
  return <span>Black. {(u.lines || []).map((l, j) => <Line key={j} l={l} label={label} />)}</span>;
}

// The debrief: what the game counted, and who was blamed. Shared with the class screen.
export function Debrief({ game, lensName, label = (id) => id, links = {}, big = false, onAgain }) {
  const s = game.stats;
  const blamed = Object.entries(game.blame).sort((a, b) => b[1] - a[1]);
  const questions = questionsOf(game, lensName, label);
  return (
    <div className={`na-card na-over ${game.over} ${big ? "is-big" : ""}`}>
      <p className="eyebrow">{game.called ? `Time called in round ${game.called.round + 1} of ${game.called.of}` : game.over === "won" ? "You made it to today" : `Round ${game.round + 1} of ${game.rounds.length}`}</p>
      {game.finalToken && <p className="na-final-marble"><Marble token={game.finalToken} shown big /></p>}
      <h2>{game.over === "won" ? "The system is still running" : "System accident"}</h2>
      <p>{game.reason}</p>
      <h3>What happened</h3>
      {storyOf(game, label).map((t, i) => <p key={i}>{t}</p>)}
      <h3>For the table</h3>
      <ol className="na-questions">{questions.map((q) => <li key={q.id + q.text.slice(0, 12)}>{q.text}{links[q.id] && <> <span className="na-from">From the course:</span> <Link href={links[q.id].href}>{links[q.id].title}</Link>.</>}</li>)}</ol>
      <h3>Your three games, in this one</h3>
      <ul className="na-tally">{piecesOf(game).map((x) => <li key={x.game}><Link href={x.href}>{x.game}</Link>, {x.piece}: {x.text}</li>)}</ul>
      <h3>What the game counted</h3>
      <ul className="na-tally">
        <li><strong>{s.unexpected}</strong> black {s.unexpected === 1 ? "marble" : "marbles"} came out of the bag as {s.unexpected === 1 ? "an unexpected hit" : "unexpected hits"}{s.absorbed ? `; slack absorbed ${s.absorbed}` : ""}. The bag holds {game.bag.fault} black {game.bag.fault === 1 ? "marble" : "marbles"} now.</li>
        <li>Slow harm borne by users: <strong>{game.harm}</strong>.</li>
      </ul>
      {blamed.length > 0 ? <p>Blamed: {blamed.map(([id, n]) => `${lensName(id)} (${n})`).join(", ")}. The blame landed on whoever was nearest, not on the system that made the accident normal.</p> : <p>Nobody was blamed. {s.approved ? "Every proposal you approved worked: was that judgement, or luck?" : "You never approved a proposal."}</p>}
      <p className="na-meta">{game.over === "won" ? "Perrow would say the next accident is already in there." : "No one error caused it."}</p>
      <p className="na-meta na-next">Next: {NEXT_GAMES.map((x, i) => <span key={x.href}>{i ? "; " : ""}<Link href={x.href}>{x.title}</Link></span>)}.</p>
      {onAgain && <button type="button" className="na-button" onClick={onAgain}>Play again</button>}
    </div>
  );
}

// The summit stops the table: every seat answers, sign or hold out. One holdout and the treaty fails, as in The Race.
function Summit({ game, lensName, onDone, onLater }) {
  const [answers, setAnswers] = useState({});
  const seats = game.lenses;
  const all = seats.every((id) => answers[id] !== undefined);
  const signed = all && seats.every((id) => answers[id]);
  return (
    <div className="na-modal" role="dialog" aria-modal="true" aria-labelledby="na-summit-title">
      <div className="na-modal-box na-summit-box">
        <p className="eyebrow">Stop the table · a summit, from The Race</p>
        <h2 id="na-summit-title">Do you sign a pause treaty?</h2>
        <p>The system is due to grow a new tight coupling this round. Everyone answers. One holdout, and there is no treaty.</p>
        <ul className="na-sides">
          <li><strong>If everyone signs:</strong> the system doesn&apos;t grow this round, and {TREATY_WHITE} white marbles go in the bag. But the treaty caps it: −{TREATY_SPEED} speed this round.</li>
          <li><strong>If anyone holds out:</strong> the race goes on. The system grows a new tight coupling and a black marble goes in the bag{has(game, "support") ? `, and public support falls ${BUILD_SUPPORT}` : ""}. You get {HOLDOUT_ACTIONS} extra actions this round.</li>
        </ul>
        <ul className="na-seats">
          {seats.map((id) => (
            <li key={id}>
              <strong>{lensName(id)}</strong>
              <button type="button" className={answers[id] === true ? "is-on" : ""} onClick={() => setAnswers((a) => ({ ...a, [id]: true }))}>Sign</button>
              <button type="button" className={answers[id] === false ? "is-on is-no" : ""} onClick={() => setAnswers((a) => ({ ...a, [id]: false }))}>Hold out</button>
            </li>
          ))}
        </ul>
        {all && <p className={signed ? "na-absorbed" : "na-unexpected"}><strong>{signed ? "Everyone signed. The treaty is in force this round." : `No treaty: ${seats.filter((id) => !answers[id]).map(lensName).join(", ")} held out. The system will grow.`}</strong></p>}
        <div className="na-row">
          <button type="button" className="na-button" disabled={!all} onClick={() => onDone(signed)}>{all ? "Back to the round" : "Waiting for every seat"}</button>
          {!all && <button type="button" className="na-button is-quiet" onClick={onLater}>Not yet: back to the board</button>}
        </div>
      </div>
    </div>
  );
}

// Today: the last marble. The bag shakes, then one comes out.
function LastDraw({ game, onDraw }) {
  const [drawing, setDrawing] = useState(false);
  const go = () => { setDrawing(true); setTimeout(() => onDraw(), 1600); };
  return (
    <div className="na-modal" role="dialog" aria-modal="true" aria-labelledby="na-last-title">
      <div className="na-modal-box na-last-box">
        <p className="eyebrow">{game.called ? `Time called · round ${game.called.round + 1} of ${game.called.of}` : "Today"} · the last draw, from The Race</p>
        <h2 id="na-last-title">{game.called ? "Time is called: the last draw" : "You got the system to today"}</h2>
        <p>In The Race, whoever reaches superintelligence draws from their bag. Here, the system you built draws one last marble. White, it is still running. Black, the normal accident that was in it all along.</p>
        <div className={`na-bag ${drawing ? "is-shaking" : ""}`} aria-label={`The bag: ${game.bag.clear} white, ${game.bag.fault} black`}>
          {Array.from({ length: game.bag.clear }, (_, i) => <Marble key={`w${i}`} token="clear" shown />)}
          {Array.from({ length: game.bag.fault }, (_, i) => <Marble key={`b${i}`} token="fault" shown />)}
        </div>
        <p className="na-meta">{game.bag.clear} white, {game.bag.fault} black{game.peek ? `, and you know the next one is ${game.peek === "fault" ? "black" : "white"}` : ""}.</p>
        <button type="button" className="na-button" disabled={drawing} onClick={go}>{drawing ? "Drawing…" : "Draw the last marble"}</button>
      </div>
    </div>
  );
}

export default function Table({ parts, events, lenses, proposals, links = {}, intro, initialGame = null }) {
  const [game, setGame] = useState(initialGame);
  const [mode, setMode] = useState("repair"); // repair | device | materiality | institution
  const [seed, setSeed] = useState(1);
  const [rules, setRules] = useState(false);
  const [drawn, setDrawn] = useState(0); // marbles turned over in this round's report
  const [saved, setSaved] = useState(null); // a game in progress from before a refresh
  const [confirmNew, setConfirmNew] = useState(false);
  const [confirmCall, setConfirmCall] = useState(false); // "Last round": make the round in play the last one
  const [summitOpen, setSummitOpen] = useState(false); // the summit opens when the table is ready to end the round
  const [lastOpen, setLastOpen] = useState(false); // the last draw opens once the table has read the last front page
  const top = useRef(null);

  const byId = Object.fromEntries(parts.map((p) => [p.id, p]));
  const label = (id) => byId[id]?.label || id;
  const lensById = Object.fromEntries(lenses.map((l) => [l.id, l]));
  const lensName = (id) => lensById[id]?.name || id;
  const total = game?.rounds.length || Math.ceil(events.length / 4);
  const report = game?.report && { ...game.report, dates: dateRange(game.report.cards.map((c) => c.event)) };

  useEffect(() => {
    setSeed(Math.floor(Math.random() * 2 ** 31));
    try { const s = JSON.parse(localStorage.getItem(SAVED) || "null"); if (s?.game && !s.game.over && Array.isArray(s.game.rounds)) setSaved(s); } catch {}
  }, []);
  useEffect(() => {
    if (!game) { broadcast({ phase: "setup" }); return; }
    broadcast({ phase: game.phase, drawn, summit: summitOpen && game.phase === "plan" && !game.vote, game: { ...game, report } });
    try {
      if (game.over) localStorage.removeItem(SAVED);
      else localStorage.setItem(SAVED, JSON.stringify({ game, drawn }));
    } catch {}
  }, [game, drawn, summitOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  // When the game ends, the ending goes in at the top of the side column, which may still be scrolled down to the last
  // round's accidents: bring it into view.
  // Rules, pressed during a game: open "The rules in full" below the introduction, so the rules are there to read.
  useEffect(() => {
    if (!rules) return;
    const fold = [...document.querySelectorAll("details.na-fold")].find((d) => d.querySelector("summary")?.textContent.includes("The rules in full"));
    if (fold) fold.open = true;
  }, [rules]);
  // The same when the last marble of a round comes out: the front page goes in at the top.
  const frontUp = !!game?.report && drawn >= (game.report.unexpected?.length || 0);
  useEffect(() => {
    if (!frontUp) return;
    const t = setTimeout(() => {
      const side = document.querySelector(".na-play .na-side");
      if (side && side.scrollHeight > side.clientHeight) side.scrollTo({ top: 0, behavior: "smooth" });
      else document.querySelector(".na-play .na-front")?.scrollIntoView({ block: "start", behavior: "smooth" }); // one column: the page scrolls
    }, 50);
    return () => clearTimeout(t);
  }, [frontUp, game?.round]);
  const ended = !!game?.over && (drawn >= (game?.report?.unexpected?.length || 0) || !!game?.finalToken);
  useEffect(() => {
    if (!ended) return;
    const t = setTimeout(() => {
      const side = document.querySelector(".na-play .na-side");
      if (side && side.scrollHeight > side.clientHeight) side.scrollTo({ top: 0 });
      else document.querySelector(".na-play .na-over")?.scrollIntoView({ block: "start" }); // one column: the page scrolls
    }, 50);
    return () => clearTimeout(t);
  }, [ended]);

  const carryOn = () => { setGame(saved.game); setDrawn(saved.drawn || 0); setSaved(null); setMode("repair"); setTimeout(() => top.current?.scrollIntoView({ block: "start" }), 50); };
  const startOver = () => {
    try { localStorage.removeItem(SAVED); } catch {}
    setConfirmNew(false); setGame(null); setDrawn(0); setMode("repair"); setRules(false); setSummitOpen(false); setLastOpen(false);
    setSeed(Math.floor(Math.random() * 2 ** 31));
  };

  const act = (f) => setGame((g) => f(g));
  const start = (short = false) => {
    setSaved(null);
    setDrawn(0);
    setLastOpen(false);
    setGame(newGame(short ? events.slice(-SHORT_ROUNDS * 4) : events, { lenses: lenses.map((l) => l.id), seed }));
    setRules(false);
    setTimeout(() => top.current?.scrollIntoView({ block: "start" }), 50);
  };

  if (!game) {
    return (
      <>
        {intro}
        {saved && (
          <div className="na-quick na-resume">
            <button type="button" className="na-button na-start" onClick={carryOn}>Carry on the game in progress →</button>
            <span className="na-meta">Round {saved.game.round + 1} of {saved.game.rounds.length}, in this browser. Starting a new game below replaces it.</span>
          </div>
        )}
        <div className="na-quick">
          <button type="button" className="na-button na-start" onClick={() => start(true)}>Start the game</button>
          <button type="button" className="na-button na-start is-quiet" onClick={() => start(false)}>The full game ({Math.ceil(events.length / 4)} rounds)</button>
          <span className="na-meta">{SHORT_ROUNDS} rounds from {fmtDate(events[events.length - SHORT_ROUNDS * 4].date)}: about 20 to 30 minutes; longer if the table talks (the full game, from {fmtDate(events[0].date)}: about 30 to 45). Out of time? &quot;Last round&quot; ends it. Projector: open <Link href="/normal-accidents/screen" target="_blank">the class screen</Link> in another window of this browser.</span>
        </div>
        <section className="na-setup" id="na-lenses" aria-label="Your lenses">
          <h2>Your lenses</h2>
          <p>Each of you holds a <strong>lens</strong>: one of the piles the class sorted the course into on September 28, in the class&apos;s own words. All five are always in play; with fewer than five of you, some of you hold two. Each gives one free move a round, from round 2.</p>
          <ul className="na-lenses">
            {lenses.map((l) => (
              <li key={l.id} className="is-on">
                <span className="na-lens-name">{l.name}</span>
                <p className="na-lens-power">{l.power}</p>
                <p className="na-meta">With {l.thinker}: <Link href={l.idea.href}>{l.idea.title}</Link></p>
                <p className="na-meta na-piles">{l.piles.map((p) => <span key={p.id}><Link href={p.href}>{p.group}&apos;s pile {p.label}</Link>{p.cards.length ? `: ${p.cards.join(", ")}` : ""}</span>)}</p>
              </li>
            ))}
          </ul>
        </section>
      </>
    );
  }

  const planning = game.phase === "plan";
  const evs = roundEvents(game);
  const op = operatorOf(game);
  const p = game.proposal;
  const P = p && PROPOSALS[p.kind];
  // Bring the proposal to the top of the side column (which scrolls on its own on a laptop), clear of the end bar.
  const toProposal = () => {
    const el = document.querySelector(".na-play .na-loop");
    if (!el) return;
    const side = el.closest(".na-side");
    if (side && side.scrollHeight > side.clientHeight) side.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop - 8), behavior: "smooth" });
    else el.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const target = p?.target ? label(p.target) : "";
  const speed = speedOf(game);
  const demand = askedOf(game);
  const fresh = planning ? newPieces(game) : [];
  const summitDue = planning && has(game, "summit") && isSummit(game.round) && !game.vote;
  const summitNow = summitDue && summitOpen;

  const clickPart = (id) => {
    if (!planning) return;
    if (mode === "device") act((g) => installDevice(g, id));
    else if (mode === "materiality") { act((g) => useLens(g, "materiality", { part: id })); setMode("repair"); }
    else act((g) => repair(g, id));
  };
  const clickCoupling = (c) => {
    if (!planning || !has(game, "slack")) return;
    if (mode === "institution") { if (!c.loose) { act((g) => useLens(g, "institution", { coupling: `${c.from}>${c.to}` })); setMode("repair"); } }
    else act((g) => toggleSlack(g, `${c.from}>${c.to}`));
  };
  const clickablePart = (id) => {
    if (mode === "device") return !game.devices[id] && deviceCount(game) < MAX_DEVICES && game.actions >= DEVICE_COST;
    if (mode === "materiality") return !!byId[id].physical;
    return game.health[id] < maxOf(id) && game.actions >= (game.health[id] <= 0 ? RESTART_COST : REPAIR_COST);
  };
  const clickableCoupling = (c) => (mode === "institution" ? !c.loose : has(game, "slack") && (c.loose || (looseCount(game) < MAX_SLACK && game.actions >= SLACK_COST)));
  const justHit = new Set(report ? report.cards.flatMap((c) => c.lines.map((l) => l.id)) : []);
  const marbles = report?.unexpected || [];
  const allDrawn = drawn >= marbles.length;

  return (
    <section className="na-table" ref={top} aria-label="The game">
      <div className="na-bar">
        <strong className="na-bar-title">Normal Accidents</strong>
        <span className="na-meta">{game.over ? "The end" : `Round ${game.round + 1} of ${total}${game.called ? " (time called: the last round)" : ""} · ${dateRange(evs)}`}</span>
        <span className="na-bar-buttons">
          <button type="button" className={rules ? "is-on" : ""} onClick={() => setRules((r) => !r)}>{rules ? "Back to the game" : "Rules"}</button>
          <Link href="/normal-accidents/screen" target="_blank">Class screen</Link>
          {!game.over && !game.called && ["plan", "report"].includes(game.phase) && game.round + 1 < game.rounds.length && (confirmCall ? (
            <span className="na-confirm">{game.phase === "plan" ? "Make this round the last? Play it out, then draw the last marble." : "End here? The last marble is drawn now."} <button type="button" onClick={() => { setConfirmCall(false); act((g) => callTime(g)); }}>Yes, last round</button> <button type="button" onClick={() => setConfirmCall(false)}>Keep going</button></span>
          ) : <button type="button" onClick={() => setConfirmCall(true)} title="Out of time? Make this round the last one.">Last round</button>)}
          {/* At the end the debrief is long, and its Play again is at the bottom: the bar has one too. */}
          {game.over ? (ended ? <button type="button" onClick={startOver}>Play again</button> : null) : confirmNew ? (
            <span className="na-confirm">Start over? This game will be lost. <button type="button" onClick={startOver}>Yes, start over</button> <button type="button" onClick={() => setConfirmNew(false)}>Keep playing</button></span>
          ) : <button type="button" onClick={() => setConfirmNew(true)}>New game</button>}
        </span>
      </div>

      {rules && <div className="na-rules-panel">{intro}<p className="na-meta">The rules in full are open just below, and everything the game is built from is further down. &quot;Back to the game&quot; returns you to the round.</p></div>}

      <div className="na-play" hidden={rules}>
        <div className="na-board-wrap">
          <Status game={game} total={total} />
          <BuildSupport game={game} />
          <Board game={game} parts={parts} onPart={clickPart} onCoupling={clickCoupling} justHit={justHit} clickablePart={clickablePart} clickableCoupling={clickableCoupling} />
          {planning && (has(game, "devices") || mode !== "repair") && (
            <div className="na-modes" role="group" aria-label="What a click on the board does">
              <button type="button" className={mode === "repair" ? "is-on" : ""} onClick={() => setMode("repair")}>Repair ({REPAIR_COST}; restart, {RESTART_COST})</button>
              {has(game, "devices") && <button type="button" className={mode === "device" ? "is-on" : ""} onClick={() => setMode("device")}>Add a safety device ({DEVICE_COST})</button>}
              {has(game, "slack") && <span className="na-meta">Click an arrow to loosen it ({SLACK_COST}), or tighten it again (free).</span>}
              {mode === "materiality" && <span className="na-hint">Materiality: click gas power, the grid, the cables or the data centre. Its older layer takes the first hit this round.</span>}
              {mode === "institution" && <span className="na-hint">Institution: click a tight arrow to loosen it for this round, free.</span>}
            </div>
          )}
        </div>

        <aside className="na-side" aria-label="This round">
          {game.over && (allDrawn || game.finalToken) && <Debrief game={game} lensName={lensName} label={label} links={links} onAgain={startOver} />}

          {planning && fresh.length > 0 && (
            <div className="na-card na-new">
              <p className="eyebrow">{game.round === 0 ? "How it starts" : "New this round"}</p>
              {fresh.map((k) => <p key={k}><strong>{PIECES[k].title}</strong> <span className="na-from">from {PIECES[k].from}</span><br />{PIECES[k].text}</p>)}
              {game.round === 0 && <p><strong>The front page</strong> <span className="na-from">from the CNA game</span><br />After every round, a front page tells what happened.</p>}
            </div>
          )}

          {planning && (
            <>
              <div className="na-card">
                <h2>Something is wrong</h2>
                <p className="na-meta">{evs.length} alerts. From inside, an accident and an attack look alike: you find out which when it happens.</p>
                <ol className="na-alerts">
                  {evs.map((e) => {
                    const hits = hitsOf(e);
                    return (
                      <li key={e.id}>
                        <strong>{e.where}</strong> <span className="na-meta">{fmtDate(e.date)}</span><br /><span className="na-meta">{hits.length ? `Touches ${hits.map((h) => (h === "users" ? "Users (who would wait)" : label(h))).join(", ")}` : "Touches no part of the system"}</span>
                        {has(game, "lockdown") && <label className="na-lock"><input type="checkbox" checked={!!game.locked?.[e.id]} onChange={(ev) => act((g) => lockAlert(g, e.id, ev.target.checked))} /> Lock down: sabotage?</label>}
                      </li>
                    );
                  })}
                </ol>
                {has(game, "lockdown") && <p className="na-meta">Each lockdown: −{LOCKDOWN_SPEED} speed and 1 slow harm. An attacker you didn't lock down moves sideways along {SIDEWAYS === 1 ? "a coupling" : `${SIDEWAYS} couplings`}.</p>}
              </div>

              {has(game, "stance") && (
                <div className="na-card">
                  <p className="eyebrow">Central control · the rule from round 3</p>
                  <p className="na-meta">{STANCES.centralise.text}</p>
                </div>
              )}

              {p && (
                <div className={`na-card na-loop ${p.status !== "open" ? "is-done" : ""}`}>
                  <p className="eyebrow">The agent proposes · operator: {lensName(op)}</p>
                  <p><strong>{P.say(target)}</strong></p>
                  <p className="na-meta">If it works: {P.good(target)} The risk: {P.bad(target)} <Link href={proposals[p.kind].idea.href}>{proposals[p.kind].idea.title}</Link>.</p>
                  {p.status === "open" ? (
                    <>
                      {p.checked && (p.seen && game.peek === p.seen ? <p className={`na-peek ${game.peek}`}>You checked: the next marble is {game.peek === "fault" ? "black" : "white"}.</p> : <p className="na-meta">You checked, but the bag has changed since.</p>)}
                      {p.fatigue && <p className="na-warn">Approval fatigue: you have approved {approvedRun(game)} rounds running, so this one goes through unless someone stops it. Ask someone to approve enough things and approving stops being a decision{links["approval-fatigue"] ? <> (<Link href={links["approval-fatigue"].href}>{links["approval-fatigue"].title}</Link>)</> : ""}.</p>}
                      <p className="na-meta">Thumbs up or down on three, then the operator decides.</p>
                      <div className="na-row">
                        <button type="button" className="na-button" onClick={() => act((g) => decideProposal(g, true))}>Approve</button>
                        <button type="button" className="na-button is-quiet" disabled={p.checked || (!game.peek && game.actions < INSPECT_COST)} onClick={() => act((g) => checkProposal(g))}>{game.peek ? "Check (free: the next marble is known)" : `Check (${INSPECT_COST})`}</button>
                        <button type="button" className="na-button is-quiet" onClick={() => act((g) => decideProposal(g, false))}>Stop (−1 speed)</button>
                      </div>
                    </>
                  ) : (
                    <div className="na-outcome">
                      {p.status === "stopped" && <p>Stopped. The system runs a little slower this round.{p.returned ? " The black marble you saw goes back in the bag." : ""}</p>}
                      {p.status === "approved" && p.outcome !== "fault" && <p className="na-absorbed">Approved, and it worked: {P.good(target)}</p>}
                      {p.status === "approved" && p.outcome === "fault" && <>
                        <p className="na-unexpected">Approved, and it went wrong. The {lensName(op)} seat takes the blame.</p>
                        {(p.lines || []).map((l, i) => <Line key={i} l={l} label={label} />)}
                      </>}
                    </div>
                  )}
                </div>
              )}

              {has(game, "lenses") && (
                <div className="na-card">
                  <p className="eyebrow">Your lenses · one free move each</p>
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
                            <strong>{l.name}{p && id === op ? " · operator" : ""}</strong><span>{l.power}</span>
                            {used && <span className="na-pile">From your September 28 piles: {l.piles.map((x) => `${x.group}'s ${x.label}${x.cards.length ? ` (${x.cards.slice(0, 4).join(", ")}${x.cards.length > 4 ? ", …" : ""})` : ""}`).join("; ")}.</span>}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  {has(game, "inspect") && <div className="na-row"><button type="button" className="na-button is-quiet" disabled={game.actions < INSPECT_COST || game.peek === "clear" || (game.peek === "fault" && game.bag.fault <= BAG_START.fault)} onClick={() => act((g) => inspect(g))}>Inspect the bag ({INSPECT_COST} action)</button></div>}
                  {game.lastInspect && <p className={`na-peek ${game.lastInspect === "clear" ? "clear" : "fault"}`}>{game.lastInspect === "fault" ? "A black marble: a hidden fault, found and taken out." : game.lastInspect === "built-in" ? "A black marble, but one that is built in: it stays, and it is the next one drawn." : "A white marble. It goes back, and it is the next one drawn."}</p>}
                </div>
              )}

              <div className="na-card na-end">
                {has(game, "speed") && <p className={speed < demand ? "na-warn" : "na-meta"}>Speed {speed}, {demand} asked for.{speed < demand ? " You fall short: the system will grow." : ""}</p>}
                <p className="na-meta">{game.actions} {game.actions === 1 ? "action" : "actions"} left.</p>
                {/* The proposal sits far down the column in a busy round: say here that it is still waiting, and what happens if nobody decides. */}
                {p?.status === "open" && (
                  <p className="na-warn na-open-proposal">
                    {p.fatigue ? "The agent's proposal goes through unless you stop it." : "The agent's proposal is waiting: if nobody approves it, it is stopped (−1 speed)."}{" "}
                    <button type="button" className="na-link-button" onClick={toProposal}>To the proposal</button>
                  </p>
                )}
                {summitDue ? (
                  <>
                    <p className="na-meta">This round ends with a summit: the table decides on a pause treaty before the accidents happen.</p>
                    <button type="button" className="na-button" onClick={() => setSummitOpen(true)}>Go to the summit</button>
                  </>
                ) : <button type="button" className="na-button" onClick={() => { setDrawn(0); act((g) => endRound(g)); }}>The accidents happen</button>}
              </div>
            </>
          )}

          {report && (
            <>
              {/* Once every marble is out, the front page is what the table reads: it goes first. */}
              {allDrawn && <FrontPage report={report} total={total} lensName={lensName} />}
              <div className="na-card">
                <h2>What happened, {report.dates}</h2>
                <ol className="na-accs">{report.cards.map((c) => <AccidentCard key={c.event.id} card={c} label={label} />)}</ol>
              </div>
              <div className="na-card na-bagdraw">
                <p className="eyebrow">The bag, from The Race</p>
                <h2>What nobody saw coming</h2>
                {marbles.length === 0 ? <p className="na-meta">No accident touched the system, so nothing is drawn.</p> : (
                  <>
                    <p className="na-meta">{marbles.length} {marbles.length === 1 ? "marble comes" : "marbles come"} out, one for each accident that touched the system.</p>
                    <div className="na-draws">{marbles.map((u, i) => <Marble key={i} token={u.token} shown={i < drawn} />)}</div>
                    <ol className="na-draw-lines">{marbles.slice(0, drawn).map((u, i) => <li key={i}><MarbleEffect u={u} label={label} /></li>)}</ol>
                  </>
                )}
                {allDrawn && report.growth.map((l, i) => <Line key={i} l={l} label={label} />)}
              </div>
              {game.phase === "final" && allDrawn && (
                <div className="na-card na-end">
                  <p className="na-meta">The front page is up. Read it, then the last marble decides it.</p>
                  <button type="button" className="na-button" onClick={() => setLastOpen(true)}>To the last draw</button>
                </div>
              )}
              {(!allDrawn || game.phase === "report") && (
                <div className="na-card na-end">
                  {drawn > 0 && !allDrawn && <div className="na-meta">Marble {drawn} of {marbles.length}: <Marble token={marbles[drawn - 1].token} shown /> <MarbleEffect u={marbles[drawn - 1]} label={label} /></div>}
                  {!allDrawn ? (
                    <button type="button" className="na-button" onClick={(e) => { if (e.detail > 1) return; setDrawn((d) => d + 1); }}>Draw a marble ({marbles.length - drawn} to come)</button>
                  ) : (
                    <>
                      <p className="na-meta">The front page is up{report.growth.some((l) => l.grew || l.grewBag) ? ", and the system grew" : ""}. Read it, then:</p>
                      <button type="button" className="na-button" onClick={() => { setMode("repair"); setDrawn(0); act((g) => nextRound(g)); }}>Next round</button>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </aside>
      </div>

      {summitNow && !rules && <Summit key={game.round} game={game} lensName={lensName} onDone={(signed) => { setSummitOpen(false); act((g) => vote(g, signed)); }} onLater={() => setSummitOpen(false)} />}
      {game.phase === "final" && allDrawn && lastOpen && !rules && <LastDraw game={game} onDraw={() => act((g) => finalDraw(g))} />}
    </section>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ACTIONS, ALLIES, AP_PER_WEEK, ARGUMENTS, CAUGHT_COST, DARK_AT, INVESTORS, LAST_WEEK, STATIONS, TOOLS, TOWN, VOTE,
  act, blocked, boardroom, boardroomHands, clock, endWeek, holdFor, nearDoor, nearStation, newCampaign, newHeist,
  pillars, placeAt, placeById, quietAt, stepHeist, supportOf, townFree, vote, voteDue,
} from "./rules.mjs";
import { castOf, writeLedger } from "./ledger.mjs";
import { drawHeist, drawTown } from "./render.mjs";

// The class screen (/remix/break-the-datacentre/screen) follows the game in this browser through this channel.
export const CHANNEL = "break-the-datacentre-night";
function broadcast(message, persist = false) {
  try { if (persist) localStorage.setItem(CHANNEL, JSON.stringify(message)); } catch {}
  try { const bc = (broadcast.bc ||= new BroadcastChannel(CHANNEL)); bc.postMessage(message); } catch {}
}

const VIEW = { w: 960, h: 560 };
const MOVE_KEYS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };

// --- small pieces, shared with the class screen -------------------------------------------------------------------
export function Bar({ label, value, tone, note }) {
  return (
    <div className={`btn-bar tone-${tone}`}>
      <div className="btn-bar-head"><span>{label}</span><b>{Math.round(value)}%</b></div>
      <div className="btn-bar-track"><i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>
      {note && <small>{note}</small>}
    </div>
  );
}

export function Race({ c }) {
  return (
    <div className="btn-race">
      <Bar label="Build" value={c.build} tone="build" note={`At 100%, the data centre opens. Week ${c.week} of ${LAST_WEEK}.`} />
      <Bar label="Public support" value={c.support} tone="support" note="At 100%, the town stops it." />
    </div>
  );
}

export function Paper({ paper }) {
  if (!paper) return null;
  return (
    <article className="btn-paper">
      <header><span>{paper.paper}</span><span>Week {paper.week}</span></header>
      <h3>{paper.headline}</h3>
      {paper.dek && <p className="btn-paper-dek">{paper.dek}</p>}
      <p className="btn-paper-figures">Build {Math.round(paper.figures.build)}% · Support {Math.round(paper.figures.support)}%{paper.figures.rate === 0 ? " · No building this week" : ""}</p>
      <div className="btn-paper-cols">
        {paper.stories.map((s, i) => (
          <section key={i}><span className="btn-kicker">{s.kicker}</span><h4>{s.title}</h4>{s.body && <p>{s.body}</p>}</section>
        ))}
      </div>
    </article>
  );
}

export function Pillars({ h }) {
  const p = pillars(h);
  const rows = [
    ["power", "Power", h.down.power ? (h.backup === "running" && !h.down.generators ? "on the backup generators" : "out") : "on the grid"],
    ["cooling", "Cooling", p.cooling ? "failed" : h.temp > 0 ? `overheating ${Math.round(h.temp)}%` : "running"],
    ["network", "Connection to the world", h.down.fibre ? "cut" : "connected"],
  ];
  return (
    <ul className="btn-pillars">
      {rows.map(([k, name, state]) => <li key={k} className={p[k] ? "is-down" : ""}><b>{name}</b><span>{state}</span></li>)}
    </ul>
  );
}

function RecordLink({ db, id, children }) {
  const r = db.records[id];
  if (!r) return children || null;
  return <a href={r.href} target="_blank" rel="noreferrer">{children || r.title}</a>;
}

function CaseCard({ db, item }) {
  const e = item.case ? db.events[item.case] : null;
  const st = STATIONS.find((s) => s.id === item.station);
  const r = db.records[item.record];
  return (
    <div className="btn-case">
      <span className="btn-kicker">{item.station === "backup" ? "The backup generators don't start" : `${st?.name} down`}</span>
      {e ? (
        <>
          <h4>{e.title}</h4>
          <p>It happened: {e.where}, {e.date}. <a href={e.href} target="_blank" rel="noreferrer">On the Timeline</a>.</p>
        </>
      ) : r ? (
        <>
          <h4>{r.title}</h4>
          <p>{r.text || r.description} <a href={r.href} target="_blank" rel="noreferrer">In the database</a>.</p>
        </>
      ) : null}
    </div>
  );
}

// =================================================================================================================
export default function BreakGame({ db }) {
  const canvas = useRef(null);
  const scratch = useRef(null);
  const keys = useRef({});
  const pressed = useRef({});
  const C = useRef(null); // the campaign
  const H = useRef(null); // the night in the data centre
  const me = useRef({ ...TOWN.start, face: -Math.PI / 2, moving: false });
  const [phase, setPhase] = useState("intro"); // intro, town, place, boardroom, vote, paper, fallen, heist, caught, ended
  const phaseRef = useRef(phase);
  const [, setTick] = useState(0);
  const [place, setPlace] = useState(null);
  const [result, setResult] = useState(null);
  const [paper, setPaper] = useState(null);
  const [players, setPlayers] = useState(3);
  const [keyboard, setKeyboard] = useState(1);
  const [board, setBoard] = useState(null); // { hands, picks, step, res }
  const [toasts, setToasts] = useState([]);
  const [voteRes, setVoteRes] = useState(null);
  const rerender = useCallback(() => setTick((t) => t + 1), []);
  phaseRef.current = phase;

  const send = useCallback((persist = false, extra = {}) => {
    const c = C.current;
    broadcast({ phase: phaseRef.current, c: c && { seed: c.seed, week: c.week, build: c.build, support: c.support, ap: c.ap, tools: c.tools, allies: c.allies, outcome: c.outcome, voted: c.flags.voted, bag: c.bag }, me: me.current, h: H.current && phaseRef.current !== "town" ? H.current : null, paper, keyboard, ...extra }, persist);
  }, [paper, keyboard]);

  useEffect(() => { send(true); }, [phase, paper, send]);

  // --- starting and moving between scenes ---
  function start() {
    C.current = newCampaign(Math.floor(Math.random() * 1e9), players);
    H.current = null;
    me.current = { ...TOWN.start, face: -Math.PI / 2, moving: false };
    setKeyboard(1); setPaper(null); setResult(null); setToasts([]); setVoteRes(null);
    setPhase("town");
    setTimeout(() => canvas.current?.focus(), 30);
  }
  function skipToNight() {
    start();
    const c = C.current;
    c.build = 100; c.outcome = "built";
    setPhase("fallen");
  }
  function openPlace(p) { setPlace(p.id); setResult(null); setPhase("place"); }
  function leave() { setPlace(null); setPhase("town"); setTimeout(() => canvas.current?.focus(), 30); }
  function finishWeek() {
    const c = C.current;
    const summary = endWeek(c);
    if (!summary) return;
    setPaper(writeLedger(c, summary));
    setPlace(null);
    setPhase("paper");
  }
  function afterPaper() {
    const c = C.current;
    if (c.outcome === "support" || c.outcome === "boardroom") { setPhase("ended"); return; }
    if (c.outcome === "built") { setPhase("fallen"); return; }
    setKeyboard((k) => (k % c.players) + 1);
    me.current = { ...TOWN.start, face: -Math.PI / 2, moving: false };
    if (voteDue(c)) { setVoteRes(null); setPhase("vote"); return; }
    setPhase("town");
    setTimeout(() => canvas.current?.focus(), 30);
  }
  function doAction(id) {
    const c = C.current;
    const a = ACTIONS.find((x) => x.id === id);
    if (a.boardroom) { setBoard({ hands: boardroomHands(c), picks: [], step: 0, res: null }); setPhase("boardroom"); return; }
    const res = act(c, id);
    setResult({ id, ...res });
    rerender();
    if (c.outcome) setTimeout(() => finishWeek(), 900);
  }
  function pickArgument(argId) {
    const picks = [...board.picks, argId];
    if (picks.length < 3) { setBoard({ ...board, picks, step: picks.length }); return; }
    const res = boardroom(C.current, picks);
    setBoard({ ...board, picks, step: 3, res });
  }
  function startNight() {
    H.current = newHeist(C.current);
    H.current.keyboard = keyboard;
    setToasts([]);
    setPhase("heist");
    setTimeout(() => canvas.current?.focus(), 30);
  }

  // --- the keyboard ---
  useEffect(() => {
    const down = (e) => {
      if (e.target.closest?.("input, textarea, select")) return;
      const ph = phaseRef.current;
      if (ph !== "town" && ph !== "heist") { if (e.code === "Escape" && ph === "place") leave(); return; }
      if (MOVE_KEYS[e.code] || e.code === "Space") e.preventDefault();
      if (!keys.current[e.code]) pressed.current[e.code] = true;
      keys.current[e.code] = true;
    };
    const up = (e) => { keys.current[e.code] = false; };
    const blur = () => { keys.current = {}; };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", blur); };
  }, []);

  // --- the loop: move, step, draw ---
  useEffect(() => {
    if (phase !== "town" && phase !== "heist") return;
    let raf, last = performance.now(), hud = 0, sent = 0;
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = keys.current;
      let dx = 0, dy = 0;
      for (const [code, [x, y]] of Object.entries(MOVE_KEYS)) if (k[code]) { dx += x; dy += y; }
      const ctx = canvas.current?.getContext("2d");
      const t = now / 1000;
      if (phaseRef.current === "town") {
        const m = me.current;
        const mag = Math.hypot(dx, dy);
        m.moving = mag > 0;
        if (mag) {
          const sp = (k.ShiftLeft || k.ShiftRight ? 8 : 5.5) * dt;
          const nx = m.x + (dx / mag) * sp, ny = m.y + (dy / mag) * sp;
          if (townFree(nx, m.y)) m.x = nx;
          if (townFree(m.x, ny)) m.y = ny;
          m.face = Math.atan2(dy, dx);
        }
        if (pressed.current.KeyE || pressed.current.Enter) { const p = placeAt(m.x, m.y); if (p) openPlace(p); }
        if (ctx) drawTown(ctx, VIEW, C.current, m, { t });
        if (now - sent > 150) { sent = now; send(false); }
      } else if (H.current) {
        const h = H.current;
        const ev = stepHeist(h, { dx, dy, run: k.ShiftLeft || k.ShiftRight, jump: pressed.current.Space, act: k.KeyE, actPressed: pressed.current.KeyE, phone: pressed.current.KeyQ, call: pressed.current.KeyC }, dt);
        for (const e of ev) {
          if (e.type === "down") addToast({ kind: "case", item: h.cases[h.cases.length - (h.cases.at(-1)?.station === "backup" ? 2 : 1)] });
          if (e.type === "bag") addToast({ kind: "bag", black: e.black, bag: e.bag, item: e.black ? h.cases.at(-1) : null });
          if (e.type === "dark") addToast({ kind: "text", title: "The data centre goes dark", body: "Two of the three things it needs have failed. Get out through the loading dock." });
          if (e.type === "supervisor") addToast({ kind: "text", title: "The supervisor wakes up", body: "A fourth guard starts walking the floor." });
          if (e.type === "shift") addToast({ kind: "text", title: "Shift change", body: "Every guard walks back to the security office for 12 seconds." });
          if (e.type === "reporter") addToast({ kind: "text", title: "The reporter rings the front gate", body: "The nearest guard goes to answer her questions." });
          if (e.type === "caught") { setKeyboard(e.keyboard); setPhase(h.outcome ? "ended" : "caught"); }
          if (e.type === "escaped" || e.type === "dawn") setPhase("ended");
        }
        if (ctx) drawHeist(ctx, VIEW, h, { t, scratch: scratch.current, moving: Math.hypot(dx, dy) > 0 });
        if (now - sent > 100) { sent = now; send(false); }
      }
      pressed.current = {};
      if (now - hud > 120) { hud = now; rerender(); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, rerender, send]);

  useEffect(() => { scratch.current = document.createElement("canvas"); }, []);

  function addToast(t) {
    const id = Math.random();
    setToasts((list) => [...list.slice(-2), { ...t, id }]);
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), t.kind === "case" || t.kind === "bag" ? 9000 : 5000);
  }

  const c = C.current;
  const h = H.current;
  const k = c ? castOf(c) : null;

  // =================================================================================================================
  return (
    <div className="btn-game">
      {phase === "intro" && (
        <div className="btn-panel btn-intro">
          <p className="eyebrow">Two parts · 3 to 5 players, one laptop · 15 to 20 minutes</p>
          <h2>Hensen Juang has sold the chips for a thousand data centres. This one, he wants to stop.</h2>
          <div className="btn-howto">
            <div>
              <h3>Part one: the town</h3>
              <p>Walk Hensen round the town with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys, and press <kbd>E</kbd> at a door. Each week you have {AP_PER_WEEK} action points to spend at the town hall, the permit office, the neighbours, the court and the rest. Two bars race: <b>build</b> reaches 100% and you fail; <b>public support</b> reaches 100% and you win. Or get the investors to pull out, in the boardroom.</p>
            </div>
            <div>
              <h3>Part two: inside the data centre</h3>
              <p>If it gets built, go in at night. Reach the stations and hold <kbd>E</kbd> to sabotage them. Keep out of the night shift&apos;s flashlights; <kbd>Shift</kbd> to run, <kbd>Space</kbd> to jump the cable trays. Knock out two of its three needs (power, cooling, its connection to the world) and get out before 6 am. The tools and people you gathered in part one come with you.</p>
            </div>
          </div>
          <p className="btd-small">Pass the laptop: one player has the keyboard each week, and each time the night shift catches you. A class screen for the projector is at <a href="/remix/break-the-datacentre/screen" target="_blank" rel="noreferrer">/remix/break-the-datacentre/screen</a>: open it in this browser.</p>
          <div className="btn-start">
            <label>Players
              <select value={players} onChange={(e) => setPlayers(+e.target.value)}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select>
            </label>
            <button className="btd-btn" onClick={start}>Start in the town</button>
            <button className="btn-link" onClick={skipToNight}>Short on time? Skip to part two →</button>
          </div>
        </div>
      )}

      {phase !== "intro" && c && (
        <div className="btn-hud">
          {(phase === "heist" || phase === "caught" || (phase === "ended" && h)) ? (
            <>
              <div className="btn-hud-cell"><span className="btd-label">The night</span><strong>{clock(h)}</strong><small>Dawn at 6:00</small></div>
              <div className="btn-hud-cell wide"><Bar label="Suspicion" value={h.suspicion} tone="suspicion" note={h.tools.includes("vest") ? "The hi-vis vest slows it down." : "Being in a flashlight raises it."} /></div>
              <div className="btn-hud-cell wide"><Pillars h={h} /><small>{DARK_AT} of 3 and it goes dark.</small></div>
              <div className="btn-hud-cell"><span className="btd-label">Keyboard</span><strong>Player {keyboard}</strong><small>Try {h.tries}</small></div>
            </>
          ) : (
            <>
              <div className="btn-hud-cell"><span className="btd-label">Week</span><strong>{c.week}<small> of {LAST_WEEK}</small></strong></div>
              <div className="btn-hud-cell"><span className="btd-label">Action points</span><strong className="btn-ap">{Array.from({ length: AP_PER_WEEK }, (_, i) => <i key={i} className={i < c.ap ? "on" : ""} />)}</strong></div>
              <div className="btn-hud-cell wide"><Race c={c} /></div>
              <div className="btn-hud-cell"><span className="btd-label">Keyboard</span><strong>Player {keyboard}</strong><button className="btn-link" onClick={finishWeek} disabled={phase !== "town"}>End the week →</button></div>
            </>
          )}
        </div>
      )}

      {phase !== "intro" && (
        <div className={`btn-stage${["place", "boardroom", "vote", "paper", "fallen", "ended"].includes(phase) ? " is-covered" : ""}`}>
          <canvas ref={canvas} width={VIEW.w} height={VIEW.h} tabIndex={0} className="btn-canvas" aria-label="The game. Move with WASD or the arrow keys, act with E." />

          {phase === "town" && c && (
            <div className="btn-hint">{placeAt(me.current.x, me.current.y) ? `Press E to go into ${placeAt(me.current.x, me.current.y).name}` : c.ap === 0 ? "No action points left: end the week." : "Walk to a door (the purple dots) and press E."}</div>
          )}
          {phase === "heist" && h && <HeistHint h={h} />}

          {/* a place */}
          {phase === "place" && place && <PlacePanel db={db} c={c} place={placeById(place)} result={result} onAct={doAction} onLeave={leave} onEnd={finishWeek} />}

          {/* the boardroom */}
          {phase === "boardroom" && board && (
            <div className="btn-overlay">
              <div className="btn-panel btn-board">
                <p className="eyebrow">Investor tower · the boardroom</p>
                {board.step < 3 ? (
                  <>
                    <h2>{INVESTORS[board.step].name}</h2>
                    <p className="btn-quote">“{INVESTORS[board.step].line}”</p>
                    <p className="btd-small">Investor {board.step + 1} of 3. Choose what Hensen says. Each argument is a record in the database: read what this investor is worried about.</p>
                    <div className="btn-args">
                      {board.hands[board.step].map((id) => {
                        const arg = ARGUMENTS.find((a) => a.id === id);
                        return (
                          <button key={id} className="btn-arg" onClick={() => pickArgument(id)}>
                            <span>{arg.text}</span>
                            <small>{db.records[id]?.title}</small>
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <>
                    <h2>{board.res.result === "dismantle" ? "The investors pull out" : board.res.result === "pause" ? "The board sends the plans back" : "The board tells the builders to hurry"}</h2>
                    <ul className="btn-verdicts">
                      {INVESTORS.map((inv, i) => <li key={inv.id} className={board.res.convinced[i] ? "yes" : "no"}><b>{inv.name}:</b> {board.res.convinced[i] ? "convinced" : "not convinced"}, by “{ARGUMENTS.find((a) => a.id === board.picks[i]).text}”</li>)}
                    </ul>
                    <p>{board.res.result === "dismantle" ? "They vote to dismantle the plan. The man who sells the chips said it won't pay, and they believed him." : board.res.result === "pause" ? `Two of three: the build goes back 15%. With ${c.support >= 75 ? "" : "75% "}support behind you, two would have been enough.` : "They laugh him out of the room, and the build speeds up 5%."} Winning all three needs 50% support.</p>
                    <button className="btd-btn" onClick={() => { setBoard(null); finishWeek(); }}>The week is over →</button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* the vote */}
          {phase === "vote" && c && (
            <div className="btn-overlay">
              <div className="btn-panel">
                <p className="eyebrow">Week {c.week} · A vote round the table</p>
                <h2>{VOTE.title}</h2>
                {!voteRes ? (
                  <>
                    <p>{k.developer} offers {k.town} a deal: money for the school roof and a park, and closed-loop cooling that gives the water back. Take it, and the build slows to redo the plans, but some of your neighbours stop coming to meetings. Refuse, and the room cheers while {k.developer} pushes ahead. Everyone at the table votes with a hand; the majority decides.</p>
                    <p className="btd-small">From the database: <RecordLink db={db} id="local-communities" />, <RecordLink db={db} id="closed-loop-liquid-cooling" />.</p>
                    <div className="btd-actions">
                      <button className="btd-btn" onClick={() => { setVoteRes(vote(c, true)); rerender(); }}>We accept (support −12, build −10)</button>
                      <button className="btd-btn btn-alt" onClick={() => { setVoteRes(vote(c, false)); rerender(); }}>We refuse (support +8, build +4)</button>
                    </div>
                  </>
                ) : (
                  <>
                    <p>{voteRes.text}</p>
                    <button className="btd-btn" onClick={() => { if (c.outcome) { finishWeek(); return; } setPhase("town"); setTimeout(() => canvas.current?.focus(), 30); }}>Back to the town →</button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* the paper, between weeks */}
          {phase === "paper" && paper && (
            <div className="btn-overlay">
              <div className="btn-panel btn-paper-panel">
                <Paper paper={paper} />
                <div className="btn-pass">
                  {c.outcome ? <span>{c.outcome === "built" ? "The campaign has failed. Part two begins tonight." : "You've won."}</span> : <span>Pass the laptop to <b>player {(keyboard % c.players) + 1}</b>.</span>}
                  <button className="btd-btn" onClick={afterPaper}>{c.outcome ? "Go on →" : `Week ${c.week} →`}</button>
                </div>
              </div>
            </div>
          )}

          {/* falling into part two */}
          {phase === "fallen" && c && (
            <div className="btn-overlay">
              <div className="btn-panel">
                <p className="eyebrow">Part two · Inside the data centre</p>
                <h2>It&apos;s built. Tonight, Hensen goes in.</h2>
                <p>The {k.town} data centre is switched on. At 1 am, Hensen comes in through the loading dock. A data centre needs three things: <b>power</b> (from the grid, or its backup generators), <b>cooling</b> (chillers and water) and its <b>connection to the world</b> (the fibre). Knock out {DARK_AT} of the 3, and it goes dark. Then get out through the dock before the day shift comes at 6 am.</p>
                <div className="btn-howto">
                  <div>
                    <h3>Keys</h3>
                    <ul className="btn-keys">
                      <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move · <kbd>Shift</kbd> run (noisy) · <kbd>Space</kbd> jump the yellow cable trays</li>
                      <li>Hold <kbd>E</kbd> at a station to sabotage it · <kbd>E</kbd> at an orange fire door to shut it (a guard needs 4 seconds to open it)</li>
                      {h?.phones || c.tools.includes("phones") ? <li><kbd>Q</kbd> throw a ringing phone: the guards go to look</li> : null}
                      {(c.allies.includes("steward") || c.allies.includes("reporter")) && <li><kbd>C</kbd> call in your ally</li>}
                    </ul>
                    <p className="btd-small">In a flashlight, suspicion rises. At 100% you&apos;re caught: you lose {CAUGHT_COST} minutes of the night and the next player takes the keyboard. Everything you broke stays broken.</p>
                  </div>
                  <div>
                    <h3>What you bring from the town</h3>
                    {c.tools.length + c.allies.length === 0 ? <p>Nothing: just Hensen and his jacket. Every station is slow and loud by hand.</p> : (
                      <ul className="btn-kit">
                        {c.tools.map((t) => <li key={t}><b>{TOOLS[t].icon} {TOOLS[t].name}:</b> {TOOLS[t].use}.</li>)}
                        {c.allies.map((a) => <li key={a}><b>{ALLIES[a].icon} {ALLIES[a].name}:</b> {ALLIES[a].use}.</li>)}
                      </ul>
                    )}
                    <p className="btd-small"><b>The backup bag:</b> when the main power is cut, a token is drawn: white, the generators start; black, they don&apos;t. It holds {c.bag.white} white and {c.bag.black} black.</p>
                  </div>
                </div>
                <button className="btd-btn" onClick={startNight}>Go in →</button>
              </div>
            </div>
          )}

          {phase === "caught" && h && (
            <div className="btn-overlay">
              <div className="btn-panel">
                <p className="eyebrow">{clock(h)}</p>
                <h2>Caught by the night shift</h2>
                <p>Hensen is walked out to the car park, and sneaks back in through the loading dock half an hour later. Everything already broken stays broken; the guards go back to their rounds.</p>
                <p>Pass the laptop to <b>player {keyboard}</b>.</p>
                <button className="btd-btn" onClick={() => { setPhase("heist"); setTimeout(() => canvas.current?.focus(), 30); }}>Back in →</button>
              </div>
            </div>
          )}

          {phase === "ended" && c && <Ending db={db} c={c} h={h} k={k} onAgain={() => setPhase("intro")} />}

          {toasts.length > 0 && phase === "heist" && (
            <div className="btn-toasts">
              {toasts.map((t) => (
                <div key={t.id} className={`btn-toast kind-${t.kind}`}>
                  {t.kind === "case" && t.item && <CaseCard db={db} item={t.item} />}
                  {t.kind === "bag" && (
                    <div className="btn-case">
                      <span className="btn-kicker">The main power is cut. Do the backup generators start?</span>
                      <p className="btn-bag">{Array.from({ length: t.bag.white }, (_, i) => <i key={`w${i}`} className="w" />)}{Array.from({ length: t.bag.black }, (_, i) => <i key={`b${i}`} className="b" />)} → <i className={t.black ? "b" : "w"} /></p>
                      <h4>{t.black ? "Black: the generators never start." : "White: the generators start. Sabotage them too."}</h4>
                      {t.black && t.item && db.events[t.item.case] && <p>It happened: {db.events[t.item.case].title}, {db.events[t.item.case].date}. <a href={db.events[t.item.case].href} target="_blank" rel="noreferrer">On the Timeline</a>.</p>}
                    </div>
                  )}
                  {t.kind === "text" && <div className="btn-case"><h4>{t.title}</h4><p>{t.body}</p></div>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {phase !== "intro" && c && (
        <div className="btn-kitbar">
          <span className="btd-label">Hensen&apos;s kit</span>
          {c.tools.length + c.allies.length === 0 && <span className="btd-small">Nothing yet. Tools from the hardware store and people from around the town come with you into part two.</span>}
          {c.tools.map((t) => <span key={t} className="btn-chip" title={TOOLS[t].use}>{TOOLS[t].icon} {TOOLS[t].name}{t === "phones" && h ? ` (${h.phones} left, Q)` : ""}</span>)}
          {c.allies.map((a) => <span key={a} className="btn-chip ally" title={ALLIES[a].use}>{ALLIES[a].icon} {ALLIES[a].name}{h && (a === "steward" || a === "reporter") ? (h.used[a] ? " (used)" : " (C)") : ""}</span>)}
        </div>
      )}
    </div>
  );
}

function HeistHint({ h }) {
  const st = nearStation(h);
  const door = nearDoor(h);
  let text;
  if (h.dark) text = "It's dark. Get out through the loading dock!";
  else if (st) {
    const hold = holdFor(h, st);
    text = `Hold E: ${st.fast && hold < st.hold ? st.fast.text : st.verb.toLowerCase()} (${hold} s${quietAt(h, st) ? ", quiet" : ", loud"})`;
  } else if (door) text = `Press E to ${door.closed ? "open" : "shut"} the fire door`;
  else text = `Stations left: ${STATIONS.filter((s) => !h.down[s.id]).map((s) => s.name).join(", ")}`;
  return <div className="btn-hint">{text}</div>;
}

function PlacePanel({ db, c, place, result, onAct, onLeave, onEnd }) {
  const actions = ACTIONS.filter((a) => a.place === place.id);
  const r = place.record ? db.records[place.record] : null;
  const look = place.id === "site";
  return (
    <div className="btn-overlay">
      <div className="btn-panel btn-place">
        <div className="btn-place-head">
          <div>
            <p className="eyebrow">Week {c.week} · {c.ap} action point{c.ap === 1 ? "" : "s"} left</p>
            <h2>{place.name}</h2>
          </div>
          <button className="btn-link" onClick={onLeave}>Leave (Esc)</button>
        </div>
        {look ? (
          <div className="btn-look">
            <p>Through the fence: {Math.round(c.build)}% built, going up {Math.max(3, 12 - c.slow)}% a week{c.freeze > 0 ? ", but stopped for now" : ""}. {db.records["building-a-data-centre"]?.description}</p>
            <p className="btd-small">{db.records["hyperscale-data-centre"]?.text} <RecordLink db={db} id="hyperscale-data-centre">In the database</RecordLink>.</p>
          </div>
        ) : (
          <ul className="btn-actions">
            {actions.map((a) => {
              const why = blocked(c, a);
              const rec = a.record ? db.records[a.record] : null;
              const s = supportOf(c, a);
              const effects = [
                s ? `support ${s > 0 ? "+" : ""}${s}` : null,
                a.build ? `build ${a.build}` : null,
                a.slow ? `build ${a.slow} slower every week` : null,
                a.freeze ? `no building for ${a.freeze} week` : null,
                a.ally ? `${ALLIES[a.ally].name} joins you` : null,
                a.tool ? `${TOOLS[a.tool].icon} for part two` : null,
              ].filter(Boolean).join(" · ");
              return (
                <li key={a.id} className={why ? "is-blocked" : ""}>
                  <button className="btn-action" disabled={!!why} onClick={() => onAct(a.id)}>
                    <span className="btn-cost">{a.cost}</span>
                    <span className="btn-action-body">
                      <b>{a.label}</b>
                      {effects && <span className="btn-effects">{effects}</span>}
                      {a.note && <small>{a.note}</small>}
                      {why && <small className="btn-why">{why}</small>}
                    </span>
                  </button>
                  {rec && <p className="btn-rec"><RecordLink db={db} id={a.record} />: {rec.description}</p>}
                  {a.ally && <p className="btn-rec">In part two: {ALLIES[a.ally].use}.</p>}
                </li>
              );
            })}
          </ul>
        )}
        {result && result.ok && !result.look && (
          <p className="btn-result">
            {result.id === "lawsuit" ? (result.won ? "The judge stops the build for two weeks." : "The judge lets it go on, but the case fills the gallery: support +3.") : "Done."}
            {result.support ? ` Support ${result.support > 0 ? "+" : ""}${result.support}.` : ""}
          </p>
        )}
        {r && !look && <p className="btd-small btn-place-rec">This place stands for <RecordLink db={db} id={place.record} />.</p>}
        {c.ap === 0 && !c.outcome && <button className="btd-btn" onClick={onEnd}>End the week →</button>}
      </div>
    </div>
  );
}

function Ending({ db, c, h, k, onAgain }) {
  const how = h?.outcome || c.outcome;
  const title = {
    support: `${k.town} said no`,
    boardroom: "The investors walked away",
    escaped: "The data centre went dark, and Hensen got out",
    dawn: "Dawn: the data centre is still running",
  }[how] || "The end";
  const text = {
    support: `Public support reached 100% in week ${c.week}, with the build at ${Math.round(c.build)}%. Like Tucson's council with Project Blue, the town refused it.`,
    boardroom: `In week ${c.week} Hensen convinced the board to dismantle the plan, with the build at ${Math.round(c.build)}%.`,
    escaped: `The town couldn't stop it being built, so Hensen broke it: ${Object.keys(h?.down || {}).length} stations down, caught ${Math.max(0, (h?.tries || 1) - 1)} time${(h?.tries || 1) === 2 ? "" : "s"}, out at ${h ? clock(h) : ""}.`,
    dawn: `The day shift arrived at 6 am. ${Object.keys(h?.down || {}).length} stations were down, but it kept running.`,
  }[how];
  const ideas = ["visible-upon-breakdown", "invisible-work", "slow-violence", "poetics-of-infrastructure"];
  return (
    <div className="btn-overlay">
      <div className="btn-panel btn-ending">
        <p className="eyebrow">Break the data centre · the end</p>
        <h2>{title}</h2>
        <p>{text}</p>
        {how === "escaped" && db.events["2026-11-15-aws-us-east-1"] && <p className="btd-small">Would anyone notice? When Amazon&apos;s biggest cloud region went down for three hours this November, almost nobody did: <a href={db.events["2026-11-15-aws-us-east-1"].href} target="_blank" rel="noreferrer">{db.events["2026-11-15-aws-us-east-1"].title}</a>.</p>}
        <h3>Talk about it</h3>
        <ul className="btn-ideas">
          {ideas.map((id) => db.course[id] && <li key={id}><a href={db.course[id].href} target="_blank" rel="noreferrer">{db.course[id].title}</a>: {db.course[id].description}</li>)}
        </ul>
        <p className="btd-small">Which was easier to stop: the building, or the running data centre? Who in the town did the invisible work of the campaign? What did you only see once it broke?</p>
        <button className="btd-btn" onClick={onAgain}>Play again</button>
      </div>
    </div>
  );
}

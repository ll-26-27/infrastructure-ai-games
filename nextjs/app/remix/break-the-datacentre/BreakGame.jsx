"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ACTIONS, ALLIES, AP_PER_WEEK, ARGUMENTS, BOARD_WIN, CAUGHT_COST, DARK_AT, DEFAULT_KIT, INVESTORS, LAST_WEEK, SIDEKICKS,
  STATIONS, TOOLS, TOWN, VOTE, act, callNight, callTime, finishWeek as openingWeek, blocked, boardroom, boardroomHands, clock, endWeek, holdFor, nearDoor, nearStation,
  newCampaign, newHeist, pillars, placeAt, placeById, quietAt, sidekickOf, stationAhead, stepHeist, supportOf, tileAt, townFree,
  vote, voteDue,
} from "./rules.mjs";
import { castOf, writeLedger, writeNight } from "./ledger.mjs";
import { endingOf } from "./ending.mjs";
import { drawHeist, drawMinimap, drawStationMap, drawTown } from "./render.mjs";

// The class screen (/remix/break-the-datacentre/screen) follows the game in this browser through this channel.
export const CHANNEL = "break-the-datacentre-night";
function broadcast(message, persist = false) {
  try { if (persist) localStorage.setItem(CHANNEL, JSON.stringify(message)); } catch {}
  try { const bc = (broadcast.bc ||= new BroadcastChannel(CHANNEL)); bc.postMessage(message); } catch {}
}

// WASD is Hensen. The arrow keys are Hensen too in the town; inside the data centre they are the ally.
const WASD = { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const GAME_KEYS = new Set([...Object.keys(WASD), ...Object.keys(ARROWS), "Space", "Enter", "KeyF"]); // not Tab: it moves focus to the buttons, as on any page
const SAVE = "break-the-datacentre-save";
const sum = (k, map) => { let dx = 0, dy = 0; for (const [code, [x, y]] of Object.entries(map)) if (k[code]) { dx += x; dy += y; } return [dx, dy]; };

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
      <Bar label="Build" value={c.build} tone="build" />
      <Bar label="Public support" value={c.support} tone="support" note="At 100%, the town stops it." />
    </div>
  );
}

export function Paper({ paper }) {
  if (!paper) return null;
  return (
    <article className="btn-paper">
      <header><span>{paper.paper}</span><span>{typeof paper.week === "number" ? `Week ${paper.week}` : paper.week}</span></header>
      <h3>{paper.headline}</h3>
      {paper.dek && <p className="btn-paper-dek">{paper.dek}</p>}
      {paper.figures && <p className="btn-paper-figures">Build {Math.round(paper.figures.build)}% · Support {Math.round(paper.figures.support)}%{paper.figures.rate === 0 ? " · No building this week" : ""}</p>}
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
    ["cooling", "Cooling", p.cooling ? "failed" : h.down.chillers || h.down.water ? `overheating ${Math.round(h.temp)}%` : h.temp > 0 ? `warm, ${Math.round(h.temp)}%: shut the chillers or the water` : "running"],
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
  const stage = useRef(null);
  const gameEl = useRef(null);
  const size = useRef({ w: 960, h: 560, dpr: 1 });
  const scratch = useRef(null);
  const keys = useRef({});
  const pressed = useRef({});
  const C = useRef(null); // the campaign
  const H = useRef(null); // the night in the data centre
  const afterCase = useRef(null); // where the night goes once the case card is read: null (back in), "caught" or "ended"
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
  const [caseItems, setCaseItems] = useState([]); // what just broke, shown full-screen while the night waits
  const caseRef = useRef([]);
  const [calling, setCalling] = useState(false); // "Call time" asks first
  const [saved, setSaved] = useState(null); // a game in progress, kept in this browser so a refresh doesn't lose it
  caseRef.current = caseItems;
  const rerender = useCallback(() => setTick((t) => t + 1), []);
  phaseRef.current = phase;

  const send = useCallback((persist = false, extra = {}) => {
    const c = C.current;
    const shown = phaseRef.current === "case" ? caseRef.current.map((t) => caseText(db, t)) : null;
    const ending = phaseRef.current === "ended" && c ? endingOf(db, c, H.current) : null;
    broadcast({ ending, shown, phase: phaseRef.current, c: c && { seed: c.seed, week: c.week, build: c.build, support: c.support, ap: c.ap, tools: c.tools, allies: c.allies, outcome: c.outcome, voted: c.flags.voted, bag: c.bag, players: c.players, log: c.log.slice(-4), opens: openingWeek(c), skipped: !!c.skipped, boardroomDone: !!c.done?.boardroom }, place, me: me.current, h: H.current && phaseRef.current !== "town" ? H.current : null, paper, keyboard, ...extra }, persist);
  }, [paper, keyboard, db, place]);

  useEffect(() => { send(true); }, [phase, paper, send, caseItems]);

  // --- a game in progress survives a refresh ---
  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(SAVE) || "null"); if (s?.c) setSaved(s); } catch {}
  }, []);
  useEffect(() => {
    try {
      if (phase === "intro") return;
      if (phase === "ended") { localStorage.removeItem(SAVE); return; }
      localStorage.setItem(SAVE, JSON.stringify({ phase, c: C.current, h: H.current, keyboard, me: me.current, paper }));
    } catch {}
  }, [phase, paper, keyboard, caseItems]);
  useEffect(() => {
    const playing = phase !== "intro" && phase !== "ended";
    if (!playing) return;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [phase]);
  function carryOn() {
    const s = saved;
    if (!s) return;
    C.current = s.c; H.current = s.h; me.current = s.me || { ...TOWN.start, face: -Math.PI / 2, moving: false };
    setKeyboard(s.keyboard || 1); setPaper(s.paper || null); setResult(null); setToasts([]); setVoteRes(null); setCaseItems([]); setSaved(null);
    afterCase.current = null;
    // back to where the table was: the night, the town, the paper or the vote (a half-finished panel reopens as the town)
    const next = s.h ? (s.h.outcome ? "ended" : "heist") : ["paper", "vote", "fallen"].includes(s.phase) ? s.phase : "town";
    setPhase(next);
    if (next === "town" || next === "heist") setTimeout(() => canvas.current?.focus({ preventScroll: true }), 30);
  }
  // an unanswered "Sure?" on Call time lapses when the scene changes
  useEffect(() => { setCalling(false); }, [phase]);
  // the map takes the height the top bar leaves, however many rows the bar wraps to
  useEffect(() => {
    const g = gameEl.current, hud = g?.querySelector(".btn-hud");
    if (!hud) return;
    const set = () => g.style.setProperty("--hud", `${hud.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(hud);
    return () => ro.disconnect();
  }, [phase === "intro"]);
  // when play starts or comes back from a panel, the game fills the window
  useEffect(() => {
    if (phase === "town" || phase === "heist" || phase === "fallen") gameEl.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [phase]);

  // --- starting and moving between scenes ---
  function start() {
    C.current = newCampaign(Math.floor(Math.random() * 1e9), players);
    H.current = null;
    me.current = { ...TOWN.start, face: -Math.PI / 2, moving: false };
    setKeyboard(1); setPaper(null); setResult(null); setToasts([]); setVoteRes(null); setSaved(null);
    setPhase("town");
    setTimeout(() => canvas.current?.focus({ preventScroll: true }), 30);
  }
  function skipToNight() {
    start();
    const c = C.current;
    c.build = 100; c.outcome = "built"; c.skipped = true;
    // a small kit, so a table that skips the town still sees the tools and an ally
    c.tools = [...DEFAULT_KIT.tools]; c.allies = [...DEFAULT_KIT.allies];
    if (c.allies.includes("electrician")) c.bag.black += 1;
    setPhase("fallen");
  }
  function openPlace(p) { setPlace(p.id); setResult(null); setPhase("place"); }
  function leave() { setPlace(null); setPhase("town"); setTimeout(() => canvas.current?.focus({ preventScroll: true }), 30); }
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
    if (c.outcome === "support" || c.outcome === "boardroom" || c.outcome === "called") { setPhase("ended"); return; }
    if (c.outcome === "built") { setPhase("fallen"); return; }
    setKeyboard((k) => (k % c.players) + 1);
    me.current = { ...TOWN.start, face: -Math.PI / 2, moving: false };
    if (voteDue(c)) { setVoteRes(null); setPhase("vote"); return; }
    setPhase("town");
    setTimeout(() => canvas.current?.focus({ preventScroll: true }), 30);
  }
  function doAction(id) {
    const c = C.current;
    const a = ACTIONS.find((x) => x.id === id);
    if (a.boardroom) { setBoard({ hands: boardroomHands(c), picks: [], step: 0, res: null }); setPhase("boardroom"); return; }
    const res = act(c, id);
    setResult({ id, ...res });
    rerender();
    send(true); // the class screen shows the move at once, not when the player leaves the place
    if (c.outcome) setTimeout(() => finishWeek(), 900);
  }
  function pickArgument(argId) {
    const picks = [...board.picks, argId];
    if (picks.length < 3) { setBoard({ ...board, picks, step: picks.length }); return; }
    const res = boardroom(C.current, picks);
    setBoard({ ...board, picks, step: 3, res });
    send(true); // the class screen shows the board's verdict on the two bars at once
  }
  function startNight() {
    H.current = newHeist(C.current);
    H.current.keyboard = keyboard;
    setToasts([]);
    setPhase("heist");
    setTimeout(() => canvas.current?.focus({ preventScroll: true }), 30);
  }

  // --- the keyboard ---
  useEffect(() => {
    const down = (e) => {
      if (e.target.closest?.("input, textarea, select")) return;
      // a button or link reached with Tab takes its own Enter and Space; one only clicked with the mouse does not, so the
      // game still gets them at a door and in the night
      if ((e.code === "Enter" || e.code === "Space") && e.target.closest?.("button, a, summary")?.matches(":focus-visible")) return;
      const ph = phaseRef.current;
      if (ph !== "town" && ph !== "heist") { if (e.code === "Escape" && ph === "place") leave(); return; }
      if (GAME_KEYS.has(e.code)) e.preventDefault();
      if (!keys.current[e.code]) pressed.current[e.code] = true;
      keys.current[e.code] = true;
    };
    const up = (e) => { keys.current[e.code] = false; };
    // A button clicked with the mouse lets go of the focus, so a later Space (a jump) or Enter (a door) goes to the
    // game, not to that button again. A button reached with Tab keeps it.
    const click = (e) => { if (e.detail > 0) e.target.closest?.("button")?.blur(); };
    window.addEventListener("click", click);
    const blur = () => { keys.current = {}; };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", blur); window.removeEventListener("click", click); };
  }, []);

  // --- the loop: move, step, draw ---
  useEffect(() => {
    if (phase !== "town" && phase !== "heist") return;
    let raf, last = performance.now(), hud = 0, sent = 0;
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = keys.current;
      const [wx, wy] = sum(k, WASD), [ax, ay] = sum(k, ARROWS);
      const ally = !!H.current?.a && phaseRef.current === "heist";
      const dx = wx + (ally ? 0 : ax), dy = wy + (ally ? 0 : ay);
      const ctx = canvas.current?.getContext("2d");
      const { w: vw, h: vh, dpr } = size.current;
      const VIEW = { w: vw, h: vh };
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
        if (ctx) { drawTown(ctx, VIEW, C.current, m, { t }); drawMinimap(ctx, VIEW, C.current, m); }
        if (now - sent > 150) { sent = now; send(false); }
      } else if (H.current) {
        const h = H.current;
        const ev = stepHeist(h, {
          dx, dy, run: k.ShiftLeft || (!ally && k.ShiftRight), jump: pressed.current.Space, act: k.KeyE, door: pressed.current.KeyF,
          phone: pressed.current.KeyQ, call: pressed.current.KeyC,
          ally: ally ? { dx: ax, dy: ay, run: k.ShiftRight, act: k.Enter, door: pressed.current.Enter } : null,
        }, dt);
        const broke = [];
        let ended = null;
        for (const e of ev) {
          if (e.type === "down") broke.push({ kind: "case", item: h.cases.find((x) => x.station === e.station) });
          if (e.type === "bag") broke.push({ kind: "bag", black: e.black, bag: e.bag, item: e.black ? h.cases.find((x) => x.station === "backup") : null });
          if (e.type === "dark") broke.push({ kind: "dark" });
          if (e.type === "supervisor") addToast({ kind: "text", title: "The supervisor wakes up", body: "A fourth guard starts walking the floor." });
          if (e.type === "shift") addToast({ kind: "text", title: "Shift change", body: "Every guard walks back to the security office for 12 seconds." });
          if (e.type === "reporter") addToast({ kind: "text", title: "The reporter rings the front gate", body: "The nearest guard goes to answer her questions." });
          if (e.type === "caught") { setKeyboard(e.keyboard); ended = h.outcome ? "ended" : "caught"; }
          if (e.type === "escaped" || e.type === "dawn") ended = "ended";
        }
        // something broke: stop the night, show what it was, and pass the laptop. If the night also ended in the
        // same moment, the card comes first and the ending after it.
        if (broke.length && phaseRef.current === "heist") {
          if (ended !== "caught") { h.keyboard = (h.keyboard % h.players) + 1; setKeyboard(h.keyboard); }
          setCaseItems(broke);
          afterCase.current = ended;
          phaseRef.current = "case";
          setPhase("case");
        } else if (ended) { phaseRef.current = ended; setPhase(ended); }
        if (ctx) { drawHeist(ctx, VIEW, h, { t, scratch: scratch.current, moving: Math.hypot(dx, dy) > 0 }); drawStationMap(ctx, VIEW, h); }
        if (now - sent > 100 && phaseRef.current === "heist") { sent = now; send(false); }
      }
      pressed.current = {};
      if (now - hud > 120) { hud = now; rerender(); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, rerender, send]);

  useEffect(() => { scratch.current = document.createElement("canvas"); }, []);

  // the canvas fills its stage, drawn at the screen's own resolution
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      size.current = { w: Math.max(320, Math.round(r.width)), h: Math.max(240, Math.round(r.height)), dpr };
      if (canvas.current) { canvas.current.width = size.current.w * dpr; canvas.current.height = size.current.h * dpr; }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [phase === "intro"]);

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
    <div ref={gameEl} className={`btn-game${phase === "intro" ? "" : " is-playing"}`}>
      {phase === "intro" && (
        <div className="btn-panel btn-intro">
          <p className="eyebrow">3 to 5 players, one laptop · about 20 to 30 minutes; longer if the table talks</p>
          <p className="btn-oneline"><b>The town:</b> walk with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>, <kbd>E</kbd> at a door, and race public support against the build. <b>The night:</b> hold <kbd>E</kbd> at the stations and keep out of the flashlights. <a href="#how-to-play" onClick={() => { const d = document.getElementById("how-to-play"); if (d) d.open = true; }}>How to play</a></p>
          <div className="btn-start">
            <label>Players
              <select value={players} onChange={(e) => setPlayers(+e.target.value)}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select>
            </label>
            <button className="btd-btn" onClick={start}>Start in the town</button>
            {saved && <button className="btd-btn btn-alt" onClick={carryOn}>Carry on the game in progress ({saved.h ? "the night" : `week ${saved.c.week}`})</button>}
            <button className="btn-link" onClick={skipToNight}>Short on time? Skip to part two →</button>
          </div>
          <p className="btd-small">Pass the laptop each week and each time the night shift catches you. For the projector: <a href="/remix/break-the-datacentre/screen" target="_blank" rel="noreferrer">the class screen</a>.</p>
        </div>
      )}
      {phase !== "intro" && c && (
        <div className="btn-hud">
          {(phase === "heist" || phase === "caught" || phase === "case" || (phase === "ended" && h)) ? (
            <>
              <div className="btn-hud-cell"><span className="btd-label">The night</span><strong>{clock(h)}</strong><small>Dawn at 6:00</small></div>
              <div className="btn-hud-cell wide"><Bar label="Suspicion" value={h.suspicion} tone="suspicion" note={h.tools.includes("vest") ? "The hi-vis vest slows it down." : "Being in a flashlight raises it."} /></div>
              <div className="btn-hud-cell wide"><Pillars h={h} /><small>{DARK_AT} of 3 and it goes dark.</small></div>
              <div className="btn-hud-cell"><span className="btd-label">Keyboard</span><strong>Player {keyboard}</strong><small>{h.a ? `+ player ${(keyboard % h.players) + 1} on the arrows · ` : ""}Try {h.tries}</small>{phase === "heist" && <button className="btn-link btn-call" onClick={() => { if (!calling) { setCalling(true); return; } setCalling(false); callNight(h); phaseRef.current = "ended"; setPhase("ended"); }}>{calling ? "Sure? End the night now" : "Call time"}</button>}</div>
            </>
          ) : (
            <>
              <div className="btn-hud-cell"><span className="btd-label">Week</span><strong>{phase === "paper" && typeof paper?.week === "number" ? paper.week : c.week}<small> · opens in week {openingWeek(c)}</small></strong></div>
              <div className="btn-hud-cell"><span className="btd-label">Action points</span><strong className="btn-ap">{Array.from({ length: AP_PER_WEEK }, (_, i) => <i key={i} className={i < c.ap ? "on" : ""} />)}</strong></div>
              <div className="btn-hud-cell wide"><Race c={c} /></div>
              <div className="btn-hud-cell"><span className="btd-label">Keyboard</span><strong>Player {keyboard}</strong>{!c.outcome && <><button className="btn-link" onClick={finishWeek} disabled={phase !== "town"}>End the week →</button>{c.callAfter ? <small>Time is called: this is the last week.</small> : <button className="btn-link btn-call" onClick={() => { if (!calling) { setCalling(true); return; } setCalling(false); callTime(c); rerender(); }}>{calling ? "Sure? Make this the last week" : "Call time"}</button>}</>}</div>
            </>
          )}
        </div>
      )}

      {phase !== "intro" && (
        <div ref={stage} className={`btn-stage${["place", "boardroom", "vote", "paper", "fallen", "ended"].includes(phase) ? " is-covered" : ""}`}>
          <canvas ref={canvas} width={960} height={560} tabIndex={0} className="btn-canvas" aria-label="The game. Move with WASD or the arrow keys, act with E." />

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
                <p className="eyebrow">Investor tower · the boardroom · one meeting only</p>
                <BoardTable step={board.step} res={board.res} />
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
                    <p>{board.res.result === "dismantle" ? "They vote to dismantle the plan. The man who sells the chips said it won't pay, and they believed him." : board.res.result === "pause" ? `The build goes back 15%, but they don't pull out.` : "They laugh him out of the room, and the build speeds up 5%."} They pull out if all three are convinced with {BOARD_WIN.all}% support behind you, or two with {BOARD_WIN.two}%.</p>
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
                      <button className="btd-btn" onClick={() => { setVoteRes(vote(c, true)); rerender(); send(true); }}>We accept (support {VOTE.accept.support}, build {VOTE.accept.build}, and {VOTE.accept.slow} slower every week)</button>
                      <button className="btd-btn btn-alt" onClick={() => { setVoteRes(vote(c, false)); rerender(); send(true); }}>We refuse (support +{VOTE.refuse.support}, build +{VOTE.refuse.build})</button>
                    </div>
                  </>
                ) : (
                  <>
                    <p>{voteRes.text}</p>
                    <button className="btd-btn" onClick={() => { if (c.outcome) { finishWeek(); return; } setPhase("town"); setTimeout(() => canvas.current?.focus({ preventScroll: true }), 30); }}>Back to the town →</button>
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
                  {c.outcome ? <span>{c.outcome === "built" ? "The campaign has failed. Part two begins tonight." : c.outcome === "called" ? "Time is called." : "You've won."}</span> : <span>Pass the laptop to <b>player {(keyboard % c.players) + 1}</b>.</span>}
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
                <h2>{c.outcome === "built" ? "It's built. Tonight, Hensen goes in." : "The town won. Tonight, Hensen goes into another one."}</h2>
                <p>{c.outcome === "built" ? `The ${k.town} data centre is switched on.` : `${k.town} stopped its data centre, but the next county over switched one on last month.`} At 1 am, Hensen comes in through the loading dock. A data centre needs three things: <b>power</b> (from the grid, or its backup generators), <b>cooling</b> (chillers and water) and its <b>connection to the world</b> (the fibre). Knock out {DARK_AT} of the 3, and it goes dark. Then get back to the van at the dock, from inside, before the day shift comes at 6 am.</p>
                <div className="btn-howto">
                  <div>
                    <h3>Keys</h3>
                    <ul className="btn-keys">
                      <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move Hensen{c.players >= 2 ? <> (the arrow keys and <kbd>Enter</kbd> are the second player&apos;s)</> : null}</li>
                      <li>Hold <kbd>E</kbd> at a station to sabotage it. By hand is slow and loud: a tool from the van helps.</li>
                      <li>The van at the loading dock is safe: nobody can see you there.</li>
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
                <p>{h.dark ? "In the dark, the guards hold Hensen in the security office. Half an hour later he slips out of it: get to the van." : "Hensen is walked out to the car park, and sneaks back in through the loading dock half an hour later."} Everything already broken stays broken. The night shift is warier now: a little faster, and their flashlights reach a little further.</p>
                {h.escalation && (h.escalation.guard || h.escalation.tool) && <p><b>The next try:</b> {h.escalation.guard ? "one more guard walks the floor" : ""}{h.escalation.guard && h.escalation.tool ? ", and " : ""}{h.escalation.tool ? `you find ${TOOLS[h.escalation.tool].name.toLowerCase()} in the van (${TOOLS[h.escalation.tool].use})` : ""}.</p>}
                <p>Pass the laptop to <b>player {keyboard}</b>.</p>
                <button className="btd-btn" onClick={() => { setPhase("heist"); setTimeout(() => canvas.current?.focus({ preventScroll: true }), 30); }}>Back in →</button>
              </div>
            </div>
          )}

          {phase === "case" && h && (
            <div className="btn-overlay btn-case-overlay">
              <div className="btn-panel">
                <p className="eyebrow">{clock(h)} · the night waits</p>
                {caseItems.map((t, i) => (
                  <div key={i} className="btn-case-big">
                    {t.kind === "case" && t.item && <CaseCard db={db} item={t.item} />}
                    {t.kind === "bag" && (
                      <div className="btn-case">
                        <span className="btn-kicker">The main power is cut. Do the backup generators start?</span>
                        <p className="btn-bag">{Array.from({ length: t.bag.white }, (_, j) => <i key={`w${j}`} className="w" />)}{Array.from({ length: t.bag.black }, (_, j) => <i key={`b${j}`} className="b" />)} <span>→</span> <i className={t.black ? "b" : "w"} /></p>
                        <h4>{t.black ? "Black: the generators never start." : "White: the generators start. Sabotage them too."}</h4>
                        {t.black && t.item && db.events[t.item.case] && <p>It happened: {db.events[t.item.case].title}, {db.events[t.item.case].date}. <a href={db.events[t.item.case].href} target="_blank" rel="noreferrer">On the Timeline</a>.</p>}
                      </div>
                    )}
                    {t.kind === "dark" && (
                      <div className="btn-case">
                        <span className="btn-kicker">The data centre goes dark</span>
                        <h4>Two of the three things it needs have failed. Now get Hensen out: back to the van at the loading dock, from inside the building.</h4>
                        {db.course["visible-upon-breakdown"] && <p><a href={db.course["visible-upon-breakdown"].href} target="_blank" rel="noreferrer">{db.course["visible-upon-breakdown"].title}</a> (Star): {db.course["visible-upon-breakdown"].description}</p>}
                      </div>
                    )}
                  </div>
                ))}
                <p className="btn-pass-line">Pass the laptop to <b>player {keyboard}</b>{h.a ? <> (and the arrow keys to <b>player {(keyboard % h.players) + 1}</b>)</> : null}.</p>
                <button className="btd-btn" onClick={() => { const next = afterCase.current; afterCase.current = null; setCaseItems([]); if (next) { setPhase(next); return; } setPhase("heist"); setTimeout(() => canvas.current?.focus({ preventScroll: true }), 30); }}>{afterCase.current === "ended" ? "How the night ended →" : afterCase.current === "caught" ? "Go on →" : "Back to the night →"}</button>
              </div>
            </div>
          )}

          {phase === "ended" && c && <Ending db={db} c={c} h={h} k={k} onAgain={() => setPhase("intro")} onAnyway={() => setPhase("fallen")} />}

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
                  {t.kind === "dark" && (
                    <div className="btn-case">
                      <span className="btn-kicker">The data centre goes dark</span>
                      <h4>Two of the three things it needs have failed. Get out through the loading dock.</h4>
                      {db.course["visible-upon-breakdown"] && <p>Star: <a href={db.course["visible-upon-breakdown"].href} target="_blank" rel="noreferrer">{db.course["visible-upon-breakdown"].title}</a>. {db.course["visible-upon-breakdown"].description}</p>}
                    </div>
                  )}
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

// What broke, as plain text for the class screen.
function caseText(db, t) {
  if (t.kind === "bag") return { kicker: "Do the backup generators start?", title: t.black ? "Black: they never start." : "White: they start." };
  if (t.kind === "dark") return { kicker: "The data centre goes dark", title: "Now get Hensen out to the van.", line: db.course["visible-upon-breakdown"] ? `Star: ${db.course["visible-upon-breakdown"].description}` : "" };
  const e = t.item?.case ? db.events[t.item.case] : null;
  const r = t.item ? db.records[t.item.record] : null;
  const st = STATIONS.find((x) => x.id === t.item?.station);
  return { kicker: t.item?.station === "backup" ? "The backup generators don't start" : `${st?.name || ""} down`, title: e ? e.title : r?.title || "", line: e ? `It happened: ${e.where}, ${e.date}.` : r?.description || "" };
}

function HeistHint({ h }) {
  const line = (b, key, doorKey) => {
    const st = nearStation(h, b);
    if (st) {
      const hold = holdFor(h, st);
      return `Hold ${key}: ${st.fast && hold < st.hold ? st.fast.text : st.verb.toLowerCase()} (${hold} s${quietAt(h, st) ? ", quiet" : ", loud"})`;
    }
    const door = nearDoor(h, b);
    if (door) {
      const inDoorway = [h.p, h.a].some((o) => o && Math.abs(o.x - (door.x + 0.5)) < 0.82 && Math.abs(o.y - (door.y + 0.5)) < 0.82);
      return !door.closed && inDoorway ? "Step through the doorway first, then shut the fire door" : `${doorKey} to ${door.closed ? "open" : "shut"} the fire door`;
    }
    // a yellow cable tray right beside Hensen: only he can jump it
    if (b === h.p && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tileAt(Math.floor(b.x) + dx, Math.floor(b.y) + dy) === "=") && tileAt(Math.floor(b.x), Math.floor(b.y)) !== "=") return "Space to jump the yellow cable tray";
    const ahead = stationAhead(h, b);
    if (ahead) return `Closer to the ${ahead.s.name.toLowerCase()}: step into the dotted ring`;
    return null;
  };
  if (h.dark) return <div className="btn-hint">It&apos;s dark. Get Hensen back to the van at the loading dock!</div>;
  const mine = line(h.p, "E", "F");
  const theirs = h.a ? line(h.a, "Enter", "Enter") : null;
  return (
    <div className="btn-hint">
      <span>{mine ? `Hensen: ${mine}` : `Stations left: ${STATIONS.filter((s) => !h.down[s.id]).map((s) => s.name).join(", ")}`}</span>
      {theirs && <span className="btn-hint-ally">{SIDEKICKS[h.a.who].short}: {theirs}</span>}
    </div>
  );
}

// The boardroom, drawn: a long table, three investors, and Hensen at the end.
function BoardTable({ step, res }) {
  return (
    <svg className="btn-boardroom" viewBox="0 0 600 150" role="img" aria-label="The boardroom: three investors at a long table, Hensen at the end">
      <rect x="0" y="0" width="600" height="150" rx="12" fill="#151a20" />
      <rect x="60" y="55" width="460" height="44" rx="22" fill="#4a3426" stroke="#6b4a35" />
      {[0, 1, 2].map((i) => {
        const x = 170 + i * 130;
        const state = res ? (res.convinced[i] ? "yes" : "no") : i === step ? "now" : i < step ? "done" : "wait";
        const fill = state === "yes" ? "#7fc787" : state === "no" ? "#ff9a3d" : state === "now" ? "#c58cff" : "#3d4654";
        return (
          <g key={i}>
            <circle cx={x} cy="34" r="17" fill={fill} />
            <circle cx={x} cy="30" r="8" fill="#d9b48f" />
            <rect x={x - 34} y="104" width="68" height="18" rx="4" fill="#e9e4d6" />
            <text x={x} y="117" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1d1b16">{["Returns", "Power", "Our name"][i]}</text>
          </g>
        );
      })}
      <circle cx="560" cy="77" r="20" fill="#151515" stroke="#5c5c5c" strokeWidth="2" />
      <circle cx="556" cy="77" r="9" fill="#d9b48f" />
      <path d="M556 68 a9 9 0 0 0 0 18" fill="#c9cdd2" />
      <text x="560" y="118" textAnchor="middle" fontSize="11" fontWeight="800" fill="#ecece6">HENSEN</text>
    </svg>
  );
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
        {result && result.ok && !result.look && (
          <p className="btn-result">
            {result.id === "lawsuit" ? (result.won ? "The judge stops the build for two weeks." : "The judge lets it go on, but the case fills the gallery: support +3.") : "Done."}
            {result.support && result.id !== "lawsuit" ? ` Support ${result.support > 0 ? "+" : ""}${result.support}.` : ""}
            {result.build ? ` Build ${result.build > 0 ? "+" : ""}${result.build}.` : ""}
            {result.slow ? ` The build goes ${result.slow} slower every week.` : ""}
            {result.freeze && result.id !== "lawsuit" ? ` No building for ${result.freeze} week${result.freeze === 1 ? "" : "s"}.` : ""}
          </p>
        )}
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
                  {a.idea && db.course[a.idea] && <p className="btn-rec">From the course: <a href={db.course[a.idea].href} target="_blank" rel="noreferrer">{db.course[a.idea].title}</a> ({db.course[a.idea].source}): {db.course[a.idea].description}</p>}
                  {a.ally && <p className="btn-rec">In part two: {ALLIES[a.ally].use}.</p>}
                </li>
              );
            })}
          </ul>
        )}
        {r && !look && <p className="btd-small btn-place-rec">This place stands for <RecordLink db={db} id={place.record} />.</p>}
        {c.ap === 0 && !c.outcome && <button className="btd-btn" onClick={onEnd}>End the week →</button>}
      </div>
    </div>
  );
}

function Ending({ db, c, h, k, onAgain, onAnyway }) {
  const e = endingOf(db, c, h);
  const canGoIn = !h && (c.outcome === "support" || c.outcome === "boardroom");
  return (
    <div className="btn-overlay">
      <div className="btn-panel btn-ending">
        <p className="eyebrow">Break the data centre, combined · the end</p>
        <EndingBody e={e} />
        {h && <Paper paper={writeNight(c, h)} />}
        <div className="btd-actions">
          {canGoIn && <button className="btd-btn" onClick={onAnyway}>Go in anyway →</button>}
          <button className={`btd-btn${canGoIn ? " btn-alt" : ""}`} onClick={onAgain}>Play again</button>
        </div>
        {canGoIn && <p className="btd-small">The town won this one. There are a thousand more data centres, and Hensen knows where they are: go into one tonight, with everything you gathered.</p>}
      </div>
    </div>
  );
}

// The ending's three parts, shared with the class screen: what happened and why, questions, and where to go next.
export function EndingBody({ e }) {
  return (
    <>
      <h2>{e.title}</h2>
      {e.what.map((t, i) => <p key={i}>{t}</p>)}
      {e.cases.length > 0 && (
        <>
          <h3>What really happened when each one broke</h3>
          <ul className="btn-ideas">{e.cases.map((x, i) => <li key={i}><b>{x.name}:</b> {x.href ? <a href={x.href} target="_blank" rel="noreferrer">{x.title}</a> : x.title}{x.date ? `, ${x.date}` : ""}{x.real ? "" : " (no single real case yet)"}.</li>)}</ul>
        </>
      )}
      <h3>Talk about it</h3>
      <ul className="btn-ideas">{e.questions.map((q, i) => <li key={i}>{q.text}{q.idea && <> <a href={q.idea.href} target="_blank" rel="noreferrer">{q.idea.title}</a>.</>}</li>)}</ul>
      <p className="btd-small">Next: {e.next.map((g, i) => <span key={g.href}>{i ? " · " : ""}<a href={g.href}>{g.name}</a></span>)}. Your group&apos;s own version never reached the site: this page is built from what you showed the class.</p>
    </>
  );
}

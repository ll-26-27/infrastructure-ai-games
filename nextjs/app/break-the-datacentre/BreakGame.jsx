"use client";

import { useEffect, useRef, useState } from "react";
import { ACTIONS, BASE_ADVANCE, START, STAGES, TURNS, act, canDo, chance, endTurn } from "./rules.mjs";

const recHref = (rec) => `/database/world/${rec[0]}#${rec[1]}`;

export default function BreakGame() {
  const [phase, setPhase] = useState("intro"); // intro, build, built, stopped, inside, caught, broken
  const [s, setS] = useState(START);
  const [log, setLog] = useState([]);
  const [run, setRun] = useState(0);

  const begin = () => { setS(START); setLog([]); setPhase("build"); };
  const goInside = () => { setRun((r) => r + 1); setPhase("inside"); };

  return (
    <div className="bd-game">
      {phase === "intro" && (
        <Screen eyebrow="Part one" title="Stop the build" tone="cyan">
          <p>A company has bought land at the edge of town for a hyperscale data centre. Every turn the build moves forward: land, permits, power, water, then construction. You have {TURNS} turns and 3 action points a turn to organize, lobby and sue. Most actions are a gamble: the more people are on your side, the better your odds.</p>
          <p>Keep the build under 100% for {TURNS} turns and the backers pull out. Let it reach 100% and the data centre opens, and you take a job inside it.</p>
          <button className="bd-btn" onClick={begin}>Start</button>
        </Screen>
      )}
      {phase === "build" && <Build s={s} setS={setS} log={log} setLog={setLog} setPhase={setPhase} />}
      {phase === "stopped" && (
        <Screen eyebrow="You won part one" title="The site stays a field" tone="ok">
          <p>Eight turns and the building never finished. The backers move their money to another county, where the fight starts again. Most real projects that are stopped are stopped like this: by delay, at the local level (see <a href="/database/world/people#data-center-watch">Data Center Watch</a>).</p>
          <div className="bd-row"><button className="bd-btn" onClick={begin}>Play again</button><button className="bd-btn is-ghost" onClick={goInside}>Play part two anyway</button></div>
        </Screen>
      )}
      {phase === "built" && (
        <Screen eyebrow="The build reached 100%" title="The data centre is open" tone="pink">
          <p>The racks are in and the chillers are running. You couldn&apos;t stop it from outside, so you took a job on the night shift as a technician. Nobody knows which side you are on.</p>
          <p><strong>Part two: break it from inside.</strong> Run and jump through the halls and sabotage five systems: cut the power feed, redirect the cooling loop, jam the cooling tower fan, drain the backup generator and pull the fibre uplink. Guards with flashlights patrol the catwalks. If one sees you at work, suspicion rises; at 100% the shift calls a meeting and votes you out.</p>
          <p className="bd-keys">Move: ← → or A D. Jump: ↑, W or Space. Sabotage: hold E (or the Sabotage button).</p>
          <button className="bd-btn" onClick={goInside}>Clock in</button>
        </Screen>
      )}
      {phase === "inside" && <Inside key={run} onEnd={setPhase} />}
      {phase === "caught" && (
        <Screen eyebrow="Emergency meeting" title="The night shift votes you out" tone="error">
          <p>A guard saw you with a hand in the cable tray. The shift meets in the break room and votes: you were the impostor. Security escorts you out, and the patch crew fixes everything you broke by morning.</p>
          <div className="bd-row"><button className="bd-btn" onClick={goInside}>Try the night shift again</button><button className="bd-btn is-ghost" onClick={begin}>Start over from part one</button></div>
        </Screen>
      )}
      {phase === "broken" && (
        <Screen eyebrow="You won" title="The data centre goes dark" tone="ok">
          <p>No power, no cooling, no backup, no link. The chips overheat, the failures run into each other, and the whole hall shuts down. The building that nobody noticed while it worked is suddenly in every headline.</p>
          <p>That is two ideas from this kit at once. Susan Leigh Star: infrastructure becomes visible when it breaks (<a href="/cards/star">the Star card</a>). Charles Perrow: in a tightly coupled system, one failure runs straight into the next (<a href="/cards/perrow">the Perrow card</a>).</p>
          <button className="bd-btn" onClick={begin}>Play again</button>
        </Screen>
      )}
    </div>
  );
}

function Screen({ eyebrow, title, tone, children }) {
  return (
    <section className={`bd-screen is-${tone}`}>
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Meter({ label, value, tone, marks }) {
  return (
    <div className={`bd-meter is-${tone}`}>
      <div className="bd-meter-top"><span>{label}</span><strong>{value}%</strong></div>
      <div className="bd-bar"><i style={{ width: `${value}%` }} />{marks?.map(([at]) => <b key={at} style={{ left: `${at}%` }} />)}</div>
    </div>
  );
}

function Build({ s, setS, log, setLog, setPhase }) {
  const stage = [...STAGES].reverse().find(([at]) => s.build >= at)?.[1] || "Land for sale";
  const nextAdvance = s.freeze ? 0 : Math.max(2, BASE_ADVANCE - s.slow);

  const take = (a) => {
    const r = act(s, a);
    setS(r.s);
    setLog((l) => [{ ...r.line, turn: s.turn }, ...l]);
  };
  const end = () => {
    const r = endTurn(s);
    setS(r.s);
    setLog((l) => [{ name: `Event: ${r.ev.name}`, text: `${r.ev.msg} The build moves ${r.advance} points.`, ok: null, turn: s.turn, event: true, rec: r.ev.rec }, ...l]);
    if (r.outcome) setPhase(r.outcome);
  };

  return (
    <div className="bd-build">
      <div className="bd-status">
        <div className="bd-turn">Turn <strong>{Math.min(s.turn, TURNS)}</strong> of {TURNS}<span>Action points: <strong>{s.ap}</strong></span><span>Funds: <strong>${s.funds}</strong></span></div>
        <Meter label={`Build · ${stage}`} value={s.build} tone="pink" marks={STAGES} />
        <Meter label="Public support" value={s.support} tone="cyan" />
        <p className="bd-calc">
          At the end of this turn the build moves <strong>{nextAdvance}</strong> points{s.slow ? ` (slowed by ${s.slow})` : ""}{s.freeze ? ", frozen by the court" : ""}, plus whatever the event card does.
          {s.penalty ? ` The federal order makes local actions ${s.penalty} points less likely for ${s.penaltyTurns} more turn${s.penaltyTurns === 1 ? "" : "s"}.` : ""}
        </p>
      </div>
      <div className="bd-actions">
        {ACTIONS.map((a) => {
          const ok = canDo(a, s);
          return (
            <button key={a.id} className="bd-action" disabled={!ok} onClick={() => take(a)}>
              <span className="bd-action-top"><strong>{a.name}</strong><span>{a.ap} AP{a.cost ? ` · $${a.cost}` : ""}</span></span>
              <span className="bd-action-does">{a.does}</span>
              <span className="bd-action-odds">{a.base ? `${chance(a, s)}% chance` : "Always works"}{a.needs && s.support < a.needs ? ` · needs support ${a.needs}` : ""}</span>
            </button>
          );
        })}
      </div>
      <div className="bd-row"><button className="bd-btn" onClick={end}>End turn {s.ap ? `(${s.ap} AP unspent)` : ""}</button></div>
      <ol className="bd-log">
        {log.map((l, i) => (
          <li key={log.length - i} className={l.event ? "is-event" : l.ok === true ? "is-ok" : l.ok === false ? "is-fail" : ""}>
            <span className="bd-log-head">Turn {l.turn} · {l.name}{l.ok === true ? " · it worked" : l.ok === false ? " · it failed" : ""}</span>
            {l.text}
            {l.rec && <> <a href={recHref(l.rec)}>{l.rec[2]}</a></>}
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---------- Part two: the platformer inside the data centre ----------

const VW = 960, VH = 540, WORLD = 3200, GROUND = 480;
const GRAV = 2000, JUMP = 760, SPEED = 300;

// Floor segments (with gaps for the cable trenches) and catwalks above the racks. Platforms are landed on from above.
const FLOORS = [[0, 700], [800, 1500], [1610, 2300], [2410, WORLD]];
const CATWALKS = [
  [300, 360, 160], [560, 280, 140], [880, 330, 220], [1180, 240, 160], [1400, 160, 180],
  [1700, 340, 200], [1980, 260, 160], [2200, 180, 140], [2500, 330, 200], [2780, 250, 180], [3000, 330, 160],
];
const STATIONS = [
  { x: 480, y: GROUND, label: "Cut the main power feed", short: "Power feed", rec: "The electricity grid" },
  { x: 1260, y: 240, label: "Redirect the chilled-water loop", short: "Cooling loop", rec: "Cooling" },
  { x: 2270, y: 180, label: "Jam the cooling tower fan", short: "Tower fan", rec: "Data centre water use" },
  { x: 2000, y: GROUND, label: "Drain the backup generator", short: "Generator", rec: "On-site gas power for data centres" },
  { x: 3080, y: 330, label: "Pull the fibre uplink", short: "Fibre uplink", rec: "An outage" },
];
const GUARDS = [
  { min: 820, max: 1480, y: GROUND, speed: 70 },
  { min: 1640, max: 2280, y: GROUND, speed: 90 },
  { min: 1400, max: 1580, y: 160, speed: 50 },
  { min: 2500, max: 2700, y: 330, speed: 60 },
  { min: 2430, max: 3180, y: GROUND, speed: 110 },
];
const TASK_TIME = 2.2;

function Inside({ onEnd }) {
  const canvas = useRef(null);
  const keys = useRef({});
  const [hud, setHud] = useState({ done: 0, sus: 0 });

  useEffect(() => {
    const ctx = canvas.current.getContext("2d");
    const p = { x: 60, y: GROUND, vx: 0, vy: 0, ground: true, face: 1, check: 60 };
    const stations = STATIONS.map((st) => ({ ...st, prog: 0, done: false }));
    const guards = GUARDS.map((g, i) => ({ ...g, x: g.min + ((i * 137) % (g.max - g.min)), dir: i % 2 ? 1 : -1, alert: 0 }));
    let sus = 0, cam = 0, last = performance.now(), raf, cascade = 0, ended = false, t = 0, msg = "", msgT = 0;

    const down = (e) => {
      const k = e.key.toLowerCase();
      if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
      keys.current[k] = true;
    };
    const up = (e) => { keys.current[e.key.toLowerCase()] = false; };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);

    const finish = (how) => { if (!ended) { ended = true; setTimeout(() => onEnd(how), 400); } };

    const surfaces = () => [...FLOORS.map(([a, b]) => [a, GROUND, b - a]), ...CATWALKS];

    function step(dt) {
      t += dt;
      const k = keys.current;
      const left = k.arrowleft || k.a, right = k.arrowright || k.d;
      const jump = k.arrowup || k.w || k[" "];
      const work = k.e;

      // Find the station the player is standing at.
      const at = stations.find((st) => !st.done && Math.abs(st.x - p.x) < 34 && Math.abs(st.y - p.y) < 6 && p.ground);
      const working = !!(work && at);

      // Movement (no running while you work).
      const target = working ? 0 : (right ? SPEED : 0) - (left ? SPEED : 0);
      p.vx += (target - p.vx) * Math.min(1, dt * 12);
      if (target) p.face = Math.sign(target);
      if (jump && p.ground && !working) { p.vy = -JUMP; p.ground = false; }
      p.vy += GRAV * dt;
      const prevY = p.y;
      p.x = Math.max(12, Math.min(WORLD - 12, p.x + p.vx * dt));
      p.y += p.vy * dt;
      p.ground = false;
      if (p.vy >= 0) {
        for (const [sx, sy, w] of surfaces()) {
          if (p.x > sx - 6 && p.x < sx + w + 6 && prevY <= sy + 1 && p.y >= sy) { p.y = sy; p.vy = 0; p.ground = true; break; }
        }
      }
      if (p.ground && p.y === GROUND) p.check = p.x;
      if (p.y > VH + 80) {
        p.x = p.check; p.y = GROUND; p.vx = 0; p.vy = 0;
        sus = Math.min(100, sus + 10);
        msg = "You fell into a cable trench. Someone heard the crash. Suspicion +10."; msgT = 3;
      }

      // Sabotage.
      if (working) {
        at.prog += dt;
        if (at.prog >= TASK_TIME) {
          at.done = true;
          const n = stations.filter((st) => st.done).length;
          msg = n < stations.length ? `${at.short} sabotaged. ${stations.length - n} to go.` : "Everything is failing at once.";
          msgT = 3;
        }
      }

      // Guards walk their beat and look ahead with a flashlight.
      let seen = false;
      for (const g of guards) {
        g.x += g.dir * g.speed * dt;
        if (g.x < g.min) { g.x = g.min; g.dir = 1; }
        if (g.x > g.max) { g.x = g.max; g.dir = -1; }
        const dx = (p.x - g.x) * g.dir;
        g.sees = dx > 0 && dx < 260 && Math.abs(p.y - g.y) < 70;
        if (g.sees && working) { seen = true; g.alert = 1; }
        else g.alert = Math.max(0, g.alert - dt);
      }
      if (seen) sus += 45 * dt;
      else sus = Math.max(0, sus - 3 * dt);
      sus = Math.min(100, sus);
      if (sus >= 100) finish("caught");

      const done = stations.filter((st) => st.done).length;
      if (done === stations.length) { cascade += dt; if (cascade > 3) finish("broken"); }

      cam += (Math.max(0, Math.min(WORLD - VW, p.x - VW / 2)) - cam) * Math.min(1, dt * 6);
      msgT = Math.max(0, msgT - dt);
      return { at, working, done };
    }

    function draw({ at, working, done }) {
      const heat = done / stations.length;
      ctx.fillStyle = "#0d0f0d";
      ctx.fillRect(0, 0, VW, VH);
      // A red glow as the hall overheats.
      if (heat) { ctx.fillStyle = `rgba(255, 80, 60, ${heat * 0.18 + (cascade ? 0.15 + 0.1 * Math.sin(t * 12) : 0)})`; ctx.fillRect(0, 0, VW, VH); }
      ctx.save();
      ctx.translate(-Math.round(cam), 0);

      // Racks in the background, with blinking lights (they go dark one system at a time).
      for (let x = 20; x < WORLD; x += 90) {
        ctx.fillStyle = "#171a17";
        ctx.fillRect(x, 120, 70, GROUND - 120);
        for (let r = 0; r < 14; r++) {
          const on = (Math.sin(t * 3 + x * 0.7 + r * 1.3) > 0.2) && Math.random() > heat * 0.8;
          ctx.fillStyle = on ? (r % 3 ? "#7fc787" : "#5fe1e6") : "#253025";
          ctx.fillRect(x + 8 + (r % 2) * 40, 132 + r * 24, 6, 4);
        }
      }
      // Floors, with the trenches between them.
      for (const [a, b] of FLOORS) {
        ctx.fillStyle = "#2c2f2b"; ctx.fillRect(a, GROUND, b - a, VH - GROUND);
        ctx.fillStyle = "#3d423b"; ctx.fillRect(a, GROUND, b - a, 4);
      }
      ctx.fillStyle = "#ffd84a";
      for (let i = 0; i < FLOORS.length - 1; i++) {
        const gx = FLOORS[i][1];
        for (let s = 0; s < 4; s++) ctx.fillRect(gx + 10 + s * 22, GROUND + 50 + (s % 2) * 8, 14, 3);
      }
      // Catwalks.
      for (const [x, y, w] of CATWALKS) {
        ctx.fillStyle = "#4a4f47"; ctx.fillRect(x, y, w, 6);
        ctx.fillStyle = "#2c2f2b"; for (let i = x + 8; i < x + w; i += 24) ctx.fillRect(i, y + 6, 2, 14);
      }
      // Sabotage stations.
      ctx.font = "bold 12px system-ui, sans-serif";
      ctx.textAlign = "center";
      for (const st of stations) {
        ctx.fillStyle = st.done ? "#3a1d1d" : "#2a1f3a";
        ctx.fillRect(st.x - 18, st.y - 44, 36, 44);
        ctx.strokeStyle = st.done ? "#ff8a80" : "#c58cff"; ctx.lineWidth = 2;
        ctx.strokeRect(st.x - 18, st.y - 44, 36, 44);
        if (st.done) {
          ctx.fillStyle = `rgba(255, 138, 128, ${0.5 + 0.5 * Math.sin(t * 8)})`;
          ctx.fillRect(st.x - 6, st.y - 36, 12, 12);
        } else if (st.prog) {
          ctx.fillStyle = "#ff6fb5"; ctx.fillRect(st.x - 18, st.y - 50, 36 * (st.prog / TASK_TIME), 4);
        }
        ctx.fillStyle = st.done ? "#ff8a80" : "#c58cff";
        ctx.fillText(st.short, st.x, st.y - 56);
      }
      // Guards and their flashlights.
      for (const g of guards) {
        ctx.fillStyle = g.alert ? "rgba(255, 138, 128, 0.25)" : "rgba(255, 216, 74, 0.12)";
        ctx.beginPath();
        ctx.moveTo(g.x, g.y - 30);
        ctx.lineTo(g.x + g.dir * 260, g.y - 70);
        ctx.lineTo(g.x + g.dir * 260, g.y + 4);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#3f6fd8"; ctx.fillRect(g.x - 9, g.y - 34, 18, 34);
        ctx.fillStyle = "#e8c9a0"; ctx.fillRect(g.x - 7, g.y - 46, 14, 12);
        ctx.fillStyle = "#1d2b52"; ctx.fillRect(g.x - 9, g.y - 50, 18, 5); ctx.fillRect(g.x + (g.dir > 0 ? 3 : -13), g.y - 47, 10, 3);
        if (g.alert) { ctx.fillStyle = "#ff8a80"; ctx.fillText("!", g.x, g.y - 58); }
      }
      // The player: a technician in a hard hat and a hi-vis vest.
      const bob = p.ground && Math.abs(p.vx) > 20 ? Math.sin(t * 18) * 2 : 0;
      ctx.fillStyle = "#3b3f46"; ctx.fillRect(p.x - 8, p.y - 14, 6, 14); ctx.fillRect(p.x + 2, p.y - 14, 6, 14);
      ctx.fillStyle = "#ff9a3d"; ctx.fillRect(p.x - 10, p.y - 36 + bob, 20, 22);
      ctx.fillStyle = "#ffd84a"; ctx.fillRect(p.x - 10, p.y - 28 + bob, 20, 3);
      ctx.fillStyle = "#e8c9a0"; ctx.fillRect(p.x - 7, p.y - 48 + bob, 14, 12);
      ctx.fillStyle = "#1a1c19"; ctx.fillRect(p.x + (p.face > 0 ? 2 : -5), p.y - 44 + bob, 3, 3);
      ctx.fillStyle = "#ffd84a"; ctx.fillRect(p.x - 9, p.y - 53 + bob, 18, 6); ctx.fillRect(p.x + (p.face > 0 ? 0 : -13), p.y - 49 + bob, 13, 3);
      if (working) { ctx.fillStyle = "#ff6fb5"; ctx.fillText("✂", p.x + p.face * 18, p.y - 24); }
      ctx.restore();

      // Prompts.
      ctx.textAlign = "left"; ctx.font = "bold 15px system-ui, sans-serif";
      if (at && !working) { ctx.fillStyle = "#ffffff"; ctx.fillText(`Hold E: ${at.label}  (${at.rec})`, 20, 34); }
      if (working) { ctx.fillStyle = "#ff6fb5"; ctx.fillText(`${at.label}…`, 20, 34); }
      if (msgT > 0) { ctx.fillStyle = "#ffd84a"; ctx.fillText(msg, 20, 60); }
      if (cascade) { ctx.textAlign = "center"; ctx.font = "bold 34px system-ui, sans-serif"; ctx.fillStyle = "#ff8a80"; ctx.fillText("THERMAL RUNAWAY", VW / 2, VH / 2 - 40); }
    }

    let lastHud = 0;
    function loop(now) {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const st = step(dt);
      draw(st);
      if (now - lastHud > 100) { lastHud = now; setHud({ done: st.done, sus: Math.round(sus) }); }
      if (!ended || cascade) raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
    canvas.current.focus();
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [onEnd]);

  const hold = (k) => ({
    onPointerDown: (e) => { e.preventDefault(); keys.current[k] = true; },
    onPointerUp: () => { keys.current[k] = false; },
    onPointerLeave: () => { keys.current[k] = false; },
    onPointerCancel: () => { keys.current[k] = false; },
  });

  return (
    <div className="bd-inside">
      <div className="bd-hud">
        <Meter label={`Sabotaged · ${hud.done} of ${STATIONS.length}`} value={Math.round((hud.done / STATIONS.length) * 100)} tone="pink" />
        <Meter label="Suspicion" value={hud.sus} tone="error" />
      </div>
      <canvas ref={canvas} width={VW} height={VH} tabIndex={0} className="bd-canvas" aria-label="The data centre: a side view of the server hall" />
      <div className="bd-pad" aria-label="Touch controls">
        <button {...hold("arrowleft")} aria-label="Move left">◀</button>
        <button {...hold("arrowright")} aria-label="Move right">▶</button>
        <button {...hold(" ")} aria-label="Jump">Jump</button>
        <button {...hold("e")} className="is-act" aria-label="Sabotage">Sabotage</button>
      </div>
    </div>
  );
}

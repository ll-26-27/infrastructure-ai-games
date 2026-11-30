"use client";

import { useEffect, useRef, useState } from "react";
import { CHANNEL, EndingBody, Paper, Pillars, Race, Bar } from "../BreakGame.jsx";
import { castOf } from "../ledger.mjs";
import { drawHeist, drawTown } from "../render.mjs";
import { clock, DARK_AT, ROUNDS, STATIONS } from "../rules.mjs";

// Follows the game being played at /remix/break-the-datacentre in this browser, for the projector.
export default function NightScreen() {
  const [state, setState] = useState(null);
  const latest = useRef(null);
  const canvas = useRef(null);
  const scratch = useRef(null);
  const [size, setSize] = useState({ w: 1200, h: 700, dpr: 1 });
  const sizeRef = useRef(size);
  sizeRef.current = size;

  useEffect(() => {
    scratch.current = document.createElement("canvas");
    try { const saved = localStorage.getItem(CHANNEL); if (saved) { const s = JSON.parse(saved); latest.current = s; setState(s); } } catch {}
    let bc;
    try { bc = new BroadcastChannel(CHANNEL); bc.onmessage = (e) => { latest.current = e.data; setState(e.data); }; } catch {}
    return () => bc?.close();
  }, []);

  useEffect(() => {
    const fit = () => { const el = canvas.current?.parentElement; if (el) setSize({ w: el.clientWidth, h: el.clientHeight, dpr: Math.min(2, window.devicePixelRatio || 1) }); };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [state?.phase]);

  // draw the latest snapshot every frame
  useEffect(() => {
    let raf;
    const loop = (now) => {
      const s = latest.current;
      const ctx = canvas.current?.getContext("2d");
      if (s && ctx) {
        const { w, h: ht, dpr = 1 } = sizeRef.current;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const view = { w, h: ht };
        if (s.h) drawHeist(ctx, view, s.h, { fit: true, t: now / 1000, scratch: scratch.current });
        else if (s.c && s.me) drawTown(ctx, view, s.c, s.me, { fit: true, t: now / 1000 });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const c = state?.c;
  const h = state?.h;
  if (!c || state.phase === "intro") {
    return (
      <div className="btn-screen-wait">
        <p className="eyebrow">Break the data centre · class screen</p>
        <h1>Waiting for the players</h1>
        <p className="btd-small">Start a game at <b>/remix/break-the-datacentre</b> in this browser, and this screen follows it. Put this window on the projector.</p>
        <canvas ref={canvas} width={10} height={10} hidden />
      </div>
    );
  }
  const k = castOf(c);
  const night = !!h;
  const ended = state.phase === "ended";
  return (
    <>
      <div className="btn-stage"><canvas ref={canvas} width={size.w * (size.dpr || 1)} height={size.h * (size.dpr || 1)} className="btn-canvas" /></div>
      <aside className="btn-screen-side">
        <p className="eyebrow">{night ? `Inside the ${k.town} data centre · ${clock(h)}` : `${k.town} · week ${c.week}`}</p>
        {ended && state.ending ? <div className="btn-screen-ending"><EndingBody e={state.ending} /></div> : <h2>{ended ? (h?.outcome === "escaped" ? "It went dark, and Hensen got out" : h?.outcome === "dawn" ? "Dawn: it's still running" : c.outcome === "boardroom" ? "The investors walked away" : `${k.town} said no`) : night ? (h.dark ? "It's dark: get out!" : "Break the data centre") : state.phase === "boardroom" ? "In the boardroom" : state.phase === "vote" ? "A vote: hands up" : "Stop it being built"}</h2>}
        <p className="btd-small">Player {state.keyboard} has the keyboard.</p>
        {night ? (
          <>
            <Bar label="Suspicion" value={h.suspicion} tone="suspicion" />
            <Pillars h={h} />
            <p className="btd-small">{DARK_AT} of the 3 and it goes dark. Stations down: {STATIONS.filter((s) => h.down[s.id]).map((s) => s.name).join(", ") || "none yet"}.</p>
          </>
        ) : (
          <div className="btn-race-big"><Race c={c} /></div>
        )}
        {night && !ended && <Watch h={h} />}
        {state.phase === "case" && state.shown?.map((t, i) => (
          <div key={i} className="btn-case-big"><div className="btn-case"><span className="btn-kicker">{t.kicker}</span><h4>{t.title}</h4>{t.line && <p>{t.line}</p>}</div></div>
        ))}
        {night && <p className="btd-small">These are the security cameras: they see every guard, even in the dark. Watchers, call them out.</p>}
        {!night && state.paper && <Paper paper={state.paper} />}
      </aside>
    </>
  );
}

// For the watchers: where each guard is going, and how soon it turns, so the room can warn the keyboard in time.
function Watch({ h }) {
  return (
    <ol className="btn-watch">
      {h.guards.map((g, i) => {
        const wp = ROUNDS[g.round]?.[g.wp];
        const tiles = g.path?.length || (wp ? Math.hypot(g.x - wp.x - 0.5, g.y - wp.y - 0.5) : 0);
        const what = g.mode === "chase" ? "is chasing!" : g.mode === "investigate" ? "is going to look at a noise" : g.mode === "shift" ? "is at the shift change" : `turns in ${Math.max(1, Math.ceil(tiles / 2.1))} s`;
        return <li key={g.id} className={g.mode === "chase" ? "is-chase" : ""}>Guard {i + 1} {what}</li>;
      })}
    </ol>
  );
}

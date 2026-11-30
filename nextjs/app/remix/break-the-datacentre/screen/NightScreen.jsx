"use client";

import { useEffect, useRef, useState } from "react";
import { CHANNEL, Paper, Pillars, Race, Bar } from "../BreakGame.jsx";
import { castOf } from "../ledger.mjs";
import { drawHeist, drawTown } from "../render.mjs";
import { clock, DARK_AT, STATIONS } from "../rules.mjs";

// Follows the game being played at /remix/break-the-datacentre in this browser, for the projector.
export default function NightScreen() {
  const [state, setState] = useState(null);
  const latest = useRef(null);
  const canvas = useRef(null);
  const scratch = useRef(null);
  const [size, setSize] = useState({ w: 1200, h: 700 });

  useEffect(() => {
    scratch.current = document.createElement("canvas");
    try { const saved = localStorage.getItem(CHANNEL); if (saved) { const s = JSON.parse(saved); latest.current = s; setState(s); } } catch {}
    let bc;
    try { bc = new BroadcastChannel(CHANNEL); bc.onmessage = (e) => { latest.current = e.data; setState(e.data); }; } catch {}
    return () => bc?.close();
  }, []);

  useEffect(() => {
    const fit = () => { const el = canvas.current?.parentElement; if (el) setSize({ w: el.clientWidth, h: el.clientHeight }); };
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
        const view = { w: canvas.current.width, h: canvas.current.height };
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
      <div className="btn-stage"><canvas ref={canvas} width={size.w} height={size.h} className="btn-canvas" /></div>
      <aside className="btn-screen-side">
        <p className="eyebrow">{night ? `Inside the ${k.town} data centre · ${clock(h)}` : `${k.town} · week ${c.week}`}</p>
        <h2>{ended ? (h?.outcome === "escaped" ? "It went dark, and Hensen got out" : h?.outcome === "dawn" ? "Dawn: it's still running" : c.outcome === "boardroom" ? "The investors walked away" : `${k.town} said no`) : night ? (h.dark ? "It's dark: get out!" : "Break the data centre") : state.phase === "boardroom" ? "In the boardroom" : state.phase === "vote" ? "A vote: hands up" : "Stop it being built"}</h2>
        <p className="btd-small">Player {state.keyboard} has the keyboard.</p>
        {night ? (
          <>
            <Bar label="Suspicion" value={h.suspicion} tone="suspicion" />
            <Pillars h={h} />
            <p className="btd-small">{DARK_AT} of the 3 and it goes dark. Stations down: {STATIONS.filter((s) => h.down[s.id]).map((s) => s.name).join(", ") || "none yet"}.</p>
          </>
        ) : (
          <Race c={c} />
        )}
        {!night && state.paper && <Paper paper={state.paper} />}
      </aside>
    </>
  );
}

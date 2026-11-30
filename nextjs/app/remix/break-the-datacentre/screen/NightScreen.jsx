"use client";

import { useEffect, useRef, useState } from "react";
import { CHANNEL, EndingBody, Paper, Pillars, Race, Bar } from "../BreakGame.jsx";
import { castOf } from "../ledger.mjs";
import { drawHeist, drawTown } from "../render.mjs";
import { ACTIONS, clock, DARK_AT, darkCount, PLACES, ROUNDS, STATIONS } from "../rules.mjs";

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
        <p className="eyebrow">Break the data centre, combined · class screen</p>
        <h1>Waiting for the players</h1>
        <p className="btd-small">Class screen: the game is played on the laptop, at <a href="/remix/break-the-datacentre">/remix/break-the-datacentre</a>, in this browser, and this screen follows it. Put this window on the projector.</p>
        <canvas ref={canvas} width={10} height={10} hidden />
      </div>
    );
  }
  const k = castOf(c);
  const night = !!h;
  const ended = state.phase === "ended";
  const game = <a href="/remix/break-the-datacentre">/remix/break-the-datacentre</a>;
  return (
    <>
      <header className="btn-screen-top">
        <p className="btn-screen-where"><b>Class screen.</b> The game is played on the laptop, at {game}. This screen follows it.</p>
        {(() => { const [now, ends] = stateLine(state, k); return <><p className="btn-screen-state">{now}</p>{ends && <p className="btn-screen-ends">{ends}</p>}</>; })()}
        {/* the watchers' job, only while there is someone to watch: walking the town, or inside at night */}
        {!ended && (night || ["town", "place"].includes(state.phase)) && <p className="btn-screen-job">{night ? "Watchers: you are the security cameras. Call out the guards: which one is coming, and how soon it turns." : "Watchers: tell the player where to go next."}</p>}
      </header>
      <div className={`btn-stage ${night ? "is-night" : "is-town"}`}><canvas ref={canvas} width={size.w * (size.dpr || 1)} height={size.h * (size.dpr || 1)} className="btn-canvas" /></div>
      <aside className="btn-screen-side">
        {ended && state.ending ? <div className="btn-screen-ending"><EndingBody e={state.ending} /></div> : null}
        {!ended && night && (
          <>
            <Bar label="Suspicion" value={h.suspicion} tone="suspicion" />
            <Pillars h={h} />
            <p className="btd-small">Stations down: {STATIONS.filter((s) => h.down[s.id]).map((s) => s.name).join(", ") || "none yet"}.</p>
            <Watch h={h} />
          </>
        )}
        {!ended && !night && (
          <>
            <div className="btn-race-big"><Race c={c} /></div>
            <Moves c={c} paper={state.paper} />
          </>
        )}
        {state.phase === "case" && state.shown?.map((t, i) => (
          <div key={i} className="btn-case-big"><div className="btn-case"><span className="btn-kicker">{t.kicker}</span><h4>{t.title}</h4>{t.line && <p>{t.line}</p>}</div></div>
        ))}
        {!night && state.phase === "paper" && state.paper && <Paper paper={state.paper} />}
      </aside>
    </>
  );
}

// One sentence: what is happening now, and how it ends.
function stateLine(state, k) {
  const c = state.c, h = state.h, ph = state.phase;
  const who = `Player ${state.keyboard} has the keyboard`;
  if (ph === "ended") return ["The game is over. The ending is beside the map: talk about it."];
  if (h) {
    const ally = h.a ? `, with player ${(state.keyboard % h.players) + 1} on the arrows as the ally` : "";
    if (h.outcome) return ["The night is over."];
    if (h.dark) return [`${clock(h)}. The data centre is dark: Hensen Juang must get back to the van at the loading dock before 6 am. ${who}${ally}.`];
    const down = darkCount(h);
    return [`${clock(h)}. Hensen Juang is inside the data centre at night, breaking it station by station. ${who}${ally}.`, `${down} of its 3 needs ${down === 1 ? "is" : "are"} down. At ${DARK_AT} it goes dark; then he gets back to the van before the day shift comes at 6 am.`];
  }
  const place = state.place ? PLACES.find((p) => p.id === state.place)?.name : null;
  const ends = `If the build reaches 100%, or week ${c.opens} comes, the data centre opens and part two is a break-in at night; if public support reaches 100%, the town stops it.`;
  if (ph === "fallen") return [c.outcome === "built" ? `The data centre in ${k.town} is built. Tonight Hensen Juang goes in to break it.` : "The town won, but Hensen Juang is going into another data centre tonight."];
  if (ph === "paper") return [`The town's paper is out for week ${state.paper?.week ?? c.week}. Read the headline aloud, then pass the laptop.`, ends];
  if (ph === "vote") return [`Week ${c.week}: the developer offers the town a deal. Everyone votes with a hand.`, ends];
  if (ph === "boardroom") return [`Week ${c.week}: Hensen Juang is in the boardroom, arguing with the three investors. Win them over and they pull out.`, ends];
  const at = place && (/Street$|^The Ledger$/.test(place) ? place : `the ${place.toLowerCase().replace(/^the /, "")}`);
  const doing = place ? `Hensen Juang is at ${at}, choosing what to do` : "Hensen Juang is walking the town to a door";
  return [`Week ${c.week} of ${c.opens}: ${doing}. ${who}, with ${c.ap} action point${c.ap === 1 ? "" : "s"} left this week.`, ends];
}

// The last few things the table did, and what each did to the two bars.
function Moves({ c, paper }) {
  const log = c.log || [];
  if (!log.length && !paper) return <p className="btd-small">Nothing done yet. Each move the table makes appears here, with what it did to the two bars.</p>;
  return (
    <div className="btn-moves">
      <h3>What the table did</h3>
      <ol>
        {[...log].reverse().map((r, i) => {
          const a = ACTIONS.find((x) => x.id === r.id);
          const fx = [
            r.support ? `support ${r.support > 0 ? "+" : ""}${r.support}` : null,
            r.build ? `build ${r.build > 0 ? "+" : ""}${r.build}` : null,
            r.slow ? `build ${r.slow} slower a week` : null,
            r.freeze ? `no building for ${r.freeze} week${r.freeze === 1 ? "" : "s"}` : null,
            r.id === "boardroom" ? (r.result === "dismantle" ? "the investors pull out" : r.result === "pause" ? "build −15" : "build +5") : null,
          ].filter(Boolean).join(", ");
          return <li key={i}><b>Week {r.week}:</b> {a ? a.label.charAt(0).toLowerCase() + a.label.slice(1) : r.id}{fx ? <span> · {fx}</span> : null}</li>;
        })}
      </ol>
      {paper && <p className="btn-moves-paper"><b>{paper.paper}, week {paper.week}:</b> {paper.headline}</p>}
    </div>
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

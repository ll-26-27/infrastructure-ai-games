"use client";

import { useEffect, useRef, useState } from "react";
import Inside3D from "./Inside3D.jsx";
import { ACTIONS, AP_PER_TURN, BASE_ADVANCE, START, STAGES, TURNS, act, canDo, chance, endTurn } from "./rules.mjs";
import { Meter, Screen, Steps } from "./ui.jsx";

const recHref = (rec) => `/database/world/${rec[0]}#${rec[1]}`;

export default function BreakGame() {
  const [phase, setPhase] = useState("intro"); // intro, build, built, stopped, inside, caught, broken
  const [s, setS] = useState(START);
  const [log, setLog] = useState([]);
  const [run, setRun] = useState(0);
  const [tutorial, setTutorial] = useState(true); // the walkthroughs run until you finish or skip them once

  const begin = () => { setS(START); setLog([]); setPhase("build"); };
  const goInside = () => { setRun((r) => r + 1); setPhase("inside"); };

  return (
    <div className="bd-game">
      {phase === "intro" && (
        <Screen eyebrow="Part one" title="Stop the build" tone="cyan">
          <p>A company has bought land at the edge of town for a hyperscale data centre. You are on the neighbours&apos; side. Here is how part one works:</p>
          <Steps items={[
            ["1. Watch the build bar.", `It starts at ${START.build}% and climbs every turn: land, permits, power, water, then construction. At 100% the data centre opens.`],
            ["2. Spend your action points.", `You get ${AP_PER_TURN} a turn. Each action card says what it costs and what it does.`],
            ["3. Read the odds.", "Some actions always work. Others are gambles, and the card shows your chance. The more public support you have, the better the odds."],
            ["4. End the turn.", "An event card from the builders' side is drawn, and then the build moves forward."],
            [`5. Last ${TURNS} turns.`, `If the build is still under 100% after turn ${TURNS}, the backers pull out and you win. If it reaches 100%, part two starts: you go inside.`],
          ]} />
          <p className="bd-small">A guided walkthrough opens on your first turn. You can reopen it any time with “How to play”.</p>
          <button className="bd-btn" onClick={begin}>Start</button>
        </Screen>
      )}
      {phase === "build" && <Build s={s} setS={setS} log={log} setLog={setLog} setPhase={setPhase} tutorial={tutorial} />}
      {phase === "stopped" && (
        <Screen eyebrow="You won part one" title="The site stays a field" tone="ok">
          <p>Eight turns and the building never finished. The backers move their money to another county, where the fight starts again. Most real projects that are stopped are stopped like this: by delay, at the local level (see <a href="/database/world/people#data-center-watch">Data Center Watch</a>).</p>
          <div className="bd-row"><button className="bd-btn" onClick={begin}>Play again</button><button className="bd-btn is-ghost" onClick={() => setPhase("built")}>Play part two anyway</button></div>
        </Screen>
      )}
      {phase === "built" && (
        <Screen eyebrow="The build reached 100%" title="The data centre is open" tone="pink">
          <p>The racks are in and the chillers are running. You couldn&apos;t stop it from outside, so you get in another way: a black leather jacket, grey hair swept back, dark-rimmed glasses. Dressed like the chip boss everyone has seen on stage, you walk straight past the front desk. Nobody stops the man who sells them their chips (<a href="/database/world/compute#nvidia">Nvidia</a>).</p>
          <p><strong>Part two: break it from inside.</strong></p>
          <Steps items={[
            ["1. Move.", "W A S D or the arrow keys. W (or ↑) walks down the hall, away from the camera; A and D step left and right between the aisles."],
            ["2. Jump.", "Space. Jump over the cable trenches and climb crates and stairs one step at a time. Falling into a trench sends you back and makes noise (suspicion +10)."],
            ["3. Follow the pink beacons.", "Each beacon marks one of five systems: the power feed, the cooling loop, the generator, the cooling tower fan and the fibre uplink."],
            ["4. Hold E to sabotage.", "Stand at a system and hold E until the bar fills. Let go and the work pauses."],
            ["5. Stay out of the flashlights.", "Guards can walk right past you: you look like the boss. But if a guard's light falls on you while you are sabotaging, suspicion rises fast. Server racks block their view."],
            ["6. Win or get voted out.", "Break all five and the hall overheats and goes dark. If suspicion reaches 100%, the shift calls a meeting and votes you out."],
          ]} />
          <p className="bd-small">A tutorial walks you through the first sabotage inside. On a phone or tablet, use the buttons under the game.</p>
          <button className="bd-btn" onClick={goInside}>Walk in</button>
        </Screen>
      )}
      {phase === "inside" && <Inside3D key={run} onEnd={setPhase} tutorial={tutorial} onTutorialDone={() => setTutorial(false)} />}
      {phase === "caught" && (
        <Screen eyebrow="Emergency meeting" title="The night shift votes you out" tone="error">
          <p>A guard saw you with a hand in the cable tray. The shift meets in the break room and votes: the boss in the leather jacket was the impostor. Security escorts you out, and the patch crew fixes everything you broke by morning.</p>
          <Steps items={[
            ["Tip:", "watch which way a guard is facing. Start a sabotage just after they walk past and turn their back."],
            ["Tip:", "stand so a server rack is between you and the guard. Racks block their view."],
            ["Tip:", "let go of E the moment a flashlight turns red. Suspicion only rises while they see you working, and it slowly falls again."],
          ]} />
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

// The walkthrough for part one: each step points at one part of the board.
const COACH = [
  { at: "status", title: "Your goal", text: `Keep the build under 100% until the end of turn ${TURNS}. Then the backers give up and you win.` },
  { at: "build", title: "The build bar (pink)", text: `This is how close the data centre is to opening. Each white mark is a stage: land, permits, power, water, built. It climbs every time you end a turn. The sentence under the bars tells you exactly how far it will climb.` },
  { at: "support", title: "Public support (cyan)", text: "How many people are on your side. It doesn't stop the build by itself, but it raises the odds of every gamble. Some actions need a lot of it." },
  { at: "actions", title: "Action cards", text: `Each card costs action points (AP), and some cost money ($). You have ${AP_PER_TURN} AP a turn. “Always works” cards are safe; cards with a % are gambles. A good opening: build support for a turn or two, then gamble when your odds are higher.` },
  { at: "end", title: "End the turn", text: "When you have spent your AP (or want to save money), end the turn. An event card from the builders' side is drawn, and then the build moves forward. You get 1 more dollar every turn." },
  { at: "log", title: "What happened", text: "Every action and event shows up here, newest first, with a link to the real case it comes from in the database. Now try it: pick your first action." },
];

function hint(s, nextAdvance) {
  if (s.build + nextAdvance >= 100) return "Warning: at this pace the build finishes when you end this turn. A lawsuit or a council vote is your best chance now.";
  if (s.turn === TURNS) return "Last turn. Spend everything.";
  if (s.ap === 0) return "You are out of action points. End the turn.";
  if (s.support < 30) return "Your odds are low. Organize the neighbours or publish the water numbers to raise support before you gamble.";
  if (s.support >= 40 && !s.slow && s.ap === AP_PER_TURN) return "Support is high enough to lobby for bring-your-own-power rules: if it works, the build slows every turn for the rest of the game.";
  if (s.funds >= 3 && s.ap >= 2) return "You can afford to go to court. If it works, building stops for a whole turn.";
  return "Every gamble is better with more support. Choose what to spend your AP on, then end the turn.";
}

function Build({ s, setS, log, setLog, setPhase, tutorial }) {
  const [coach, setCoach] = useState(tutorial ? 0 : null);
  const refs = { status: useRef(null), build: useRef(null), support: useRef(null), actions: useRef(null), end: useRef(null), log: useRef(null) };
  const stage = [...STAGES].reverse().find(([at]) => s.build >= at)?.[1] || "Land for sale";
  const nextAdvance = s.freeze ? 0 : Math.max(2, BASE_ADVANCE - s.slow);
  const step = coach === null ? null : COACH[coach];

  useEffect(() => {
    if (step) refs[step.at].current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [coach]); // eslint-disable-line react-hooks/exhaustive-deps

  const focus = (key) => (step?.at === key ? " is-focus" : "");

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
      <div className={`bd-status${focus("status")}`} ref={refs.status}>
        <div className="bd-turn">Turn <strong>{Math.min(s.turn, TURNS)}</strong> of {TURNS}<span>Action points: <strong>{s.ap}</strong> of {AP_PER_TURN}</span><span>Funds: <strong>${s.funds}</strong></span><button className="bd-link" onClick={() => setCoach(0)}>How to play</button></div>
        <div className={`bd-focusable${focus("build")}`} ref={refs.build}><Meter label={`Build · ${stage}`} value={s.build} tone="pink" marks={STAGES} /></div>
        <div className={`bd-focusable${focus("support")}`} ref={refs.support}><Meter label="Public support" value={s.support} tone="cyan" /></div>
        <p className="bd-calc">
          When you end this turn the build moves <strong>{nextAdvance}</strong> points{s.slow ? ` (slowed by ${s.slow})` : ""}{s.freeze ? ", frozen by the court" : ""}, plus whatever the event card does.
          {s.penalty ? ` The federal order makes local actions ${s.penalty} points less likely for ${s.penaltyTurns} more turn${s.penaltyTurns === 1 ? "" : "s"}.` : ""}
        </p>
        <p className="bd-hint"><span>Next step</span> {hint(s, nextAdvance)}</p>
      </div>
      <div className={`bd-actions${focus("actions")}`} ref={refs.actions}>
        {ACTIONS.map((a) => {
          const ok = canDo(a, s);
          const why = s.ap < a.ap ? "not enough AP" : s.funds < a.cost ? "not enough money" : a.needs && s.support < a.needs ? `needs support ${a.needs}` : "";
          return (
            <button key={a.id} className="bd-action" disabled={!ok} onClick={() => take(a)}>
              <span className="bd-action-top"><strong>{a.name}</strong><span>{a.ap} AP{a.cost ? ` · $${a.cost}` : ""}</span></span>
              <span className="bd-action-does">{a.does}</span>
              <span className="bd-action-odds">{a.base ? `${chance(a, s)}% chance` : "Always works"}{why ? ` · ${why}` : ""}</span>
            </button>
          );
        })}
      </div>
      <div className={`bd-row bd-focusable${focus("end")}`} ref={refs.end}><button className="bd-btn" onClick={end}>End turn {s.ap ? `(${s.ap} AP unspent)` : ""}</button></div>
      <ol className={`bd-log bd-focusable${focus("log")}`} ref={refs.log}>
        {!log.length && <li className="bd-log-empty">Nothing has happened yet. Your actions and the event cards will appear here.</li>}
        {log.map((l, i) => (
          <li key={log.length - i} className={l.event ? "is-event" : l.ok === true ? "is-ok" : l.ok === false ? "is-fail" : ""}>
            <span className="bd-log-head">Turn {l.turn} · {l.name}{l.ok === true ? " · it worked" : l.ok === false ? " · it failed" : ""}</span>
            {l.text}
            {l.rec && <> <a href={recHref(l.rec)}>{l.rec[2]}</a></>}
          </li>
        ))}
      </ol>
      {step && (
        <div className="bd-coach" role="dialog" aria-label="How to play">
          <p className="eyebrow">How to play · {coach + 1} of {COACH.length}</p>
          <h3>{step.title}</h3>
          <p>{step.text}</p>
          <div className="bd-row">
            {coach > 0 && <button className="bd-btn is-ghost" onClick={() => setCoach(coach - 1)}>Back</button>}
            {coach < COACH.length - 1 ? <button className="bd-btn" onClick={() => setCoach(coach + 1)}>Next</button> : <button className="bd-btn" onClick={() => setCoach(null)}>Got it</button>}
            <button className="bd-link" onClick={() => setCoach(null)}>Skip</button>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { GATE_BLACK, GATE_COST, SAFETY_COST, START_BAG } from "../../lib/race/rules.mjs";
import { ACTIONS, chance } from "../break-the-datacentre/rules.mjs";
import Bag from "../remix/break-the-datacentre/Bag.jsx";
import { BAG_START, FATIGUE_RUN } from "../normal-accidents/rules.mjs";

// The live parts of the games that the essay stops on. Each one reads the game's own rules file, so if a rule
// changes there the essay's figure changes with it. Nothing here changes a game.

const pct = (n) => `${Math.round(100 * n)}%`;

function Tokens({ white, black }) {
  return (
    <div className="es-tokens" aria-label={`${white} white and ${black} black`}>
      {Array.from({ length: white }, (_, i) => <span key={`w${i}`} className="es-token es-white" />)}
      {Array.from({ length: black }, (_, i) => <span key={`b${i}`} className="es-token es-black" />)}
    </div>
  );
}

// The Race: one player's bag, the three gates, and the price of a white token.
export function RaceBag() {
  const fresh = { white: START_BAG.white, black: START_BAG.black, gates: 0, onGates: 0, onSafety: 0, drawn: null };
  const [s, setS] = useState(fresh);
  const atCentre = s.gates >= GATE_COST.length;
  const step = () => setS((x) => ({ ...x, gates: x.gates + 1, black: x.black + GATE_BLACK[x.gates], onGates: x.onGates + GATE_COST[x.gates] }));
  const safety = () => setS((x) => ({ ...x, white: x.white + 1, onSafety: x.onSafety + SAFETY_COST }));
  const draw = () => setS((x) => ({ ...x, drawn: Math.random() * (x.white + x.black) < x.white ? "white" : "black" }));
  return (
    <div className="es-widget">
      <Tokens white={s.white} black={s.black} />
      <p className="es-big">{s.white} white, {s.black} black: <strong>{pct(s.white / (s.white + s.black))} safe</strong></p>
      <p className="es-small">Compute spent on gates: {s.onGates}. Compute spent on safety: {s.onSafety}.</p>
      {s.drawn ? (
        <p className={`es-result es-${s.drawn}`}>{s.drawn === "white" ? "White. You win everything." : "Black. Everyone loses."}</p>
      ) : (
        <div className="es-buttons">
          {!atCentre && <button type="button" onClick={step}>Step through gate {s.gates + 1} ({GATE_COST[s.gates]} compute{GATE_BLACK[s.gates] ? `, +${GATE_BLACK[s.gates]} black` : ", then the centre"})</button>}
          <button type="button" onClick={safety}>Spend on safety ({SAFETY_COST} compute, +1 white)</button>
          {atCentre && <button type="button" className="es-primary" onClick={draw}>Draw from the bag</button>}
        </div>
      )}
      <div className="es-buttons"><button type="button" className="es-quiet" onClick={() => setS(fresh)}>Start again</button></div>
    </div>
  );
}

// The CNA game as the group made it: the hidden roll when a country reaches 100 AI.
export function AgiRoll() {
  const [safety, setSafety] = useState(30);
  const risk = safety < 50 ? (50 - safety) / 50 : 0;
  return (
    <div className="es-widget">
      <label className="es-slider">
        <span>Your country&apos;s AI safety bar: <strong>{safety}</strong></span>
        <input type="range" min="0" max="100" value={safety} onChange={(e) => setSafety(Number(e.target.value))} />
      </label>
      <div className="es-meter" aria-hidden="true"><span style={{ width: pct(risk) }} /></div>
      <p className="es-big">Chance that everyone loses when you reach 100 AI: <strong>{pct(risk)}</strong></p>
      <p className="es-small">{safety >= 50 ? "At 50 or above the rule has nothing more to say: the AI does what you wanted, every time." : "Below 50, the chance is the distance to 50, divided by 50."}</p>
    </div>
  );
}

// Break the data centre, part one: what public support does to each action's odds.
export function BreakOdds() {
  const [support, setSupport] = useState(15);
  const s = { support, penalty: 0 };
  return (
    <div className="es-widget">
      <label className="es-slider">
        <span>Public support: <strong>{support}</strong></span>
        <input type="range" min="0" max="100" value={support} onChange={(e) => setSupport(Number(e.target.value))} />
      </label>
      <table className="es-table">
        <thead><tr><th>Action</th><th>Actions</th><th>Money</th><th>Chance it works</th></tr></thead>
        <tbody>
          {ACTIONS.map((a) => {
            const locked = a.needs && support < a.needs;
            return (
              <tr key={a.id} className={locked ? "es-locked" : ""}>
                <td>{a.name}</td>
                <td>{a.ap}</td>
                <td>{a.cost ? `$${a.cost}` : "none"}</td>
                <td>{locked ? `needs ${a.needs} support` : a.base ? `${chance(a, s)}%` : "always"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="es-small">Three actions a turn, eight turns. No chance is ever below 5% or above 85%.</p>
    </div>
  );
}

// Break the data centre, combined: the town's bag itself, filled from a part one you set here.
export function TownBag() {
  const [support, setSupport] = useState(40);
  const [turn, setTurn] = useState(6);
  const [round, setRound] = useState(0);
  return (
    <div className="es-widget">
      <label className="es-slider">
        <span>Public support when the data centre opens: <strong>{support}</strong></span>
        <input type="range" min="0" max="100" value={support} onChange={(e) => { setSupport(Number(e.target.value)); setRound((n) => n + 1); }} />
      </label>
      <label className="es-slider">
        <span>The turn it opens in: <strong>{turn} of 8</strong></span>
        <input type="range" min="1" max="8" value={turn} onChange={(e) => { setTurn(Number(e.target.value)); setRound((n) => n + 1); }} />
      </label>
      <Bag key={round} s={{ support, turn: turn + 1, build: 100 }} onDone={() => setRound((n) => n + 1)} />
    </div>
  );
}

// Normal Accidents: the agent's proposal, the bag it draws from, the action that looks first, and approval fatigue.
export function Approvals() {
  const total = BAG_START.clear + BAG_START.fault;
  const next = () => (Math.random() * total < BAG_START.clear ? "white" : "black");
  const fresh = { run: 0, good: 0, bad: 0, stopped: 0, looks: 0, seen: null, last: null };
  const [s, setS] = useState(fresh);
  const tired = s.run >= FATIGUE_RUN;
  const look = () => setS((x) => (x.seen ? x : { ...x, seen: next(), looks: x.looks + 1, last: null }));
  const approve = () => setS((x) => {
    const marble = x.seen || next();
    const white = marble === "white";
    return { ...x, run: x.run + 1, good: x.good + (white ? 1 : 0), bad: x.bad + (white ? 0 : 1), seen: null, last: marble };
  });
  const stop = () => setS((x) => ({ ...x, run: 0, stopped: x.stopped + 1, seen: null, last: "stopped" }));
  return (
    <div className="es-widget">
      <Tokens white={BAG_START.clear} black={BAG_START.fault} />
      <p className="es-big">The agent proposes a move. {tired ? <strong>You have approved {s.run} in a row: this one goes through unless someone stops it.</strong> : "Thumbs up or down?"}</p>
      {s.seen && <p className={`es-result es-${s.seen}`}>You looked: the next marble is {s.seen}.</p>}
      <div className="es-buttons">
        <button type="button" className="es-primary" onClick={approve}>{tired ? "Let it through" : "Approve"}</button>
        <button type="button" onClick={stop}>Stop it (costs speed)</button>
        <button type="button" onClick={look} disabled={!!s.seen}>Look first (1 of your 5 actions)</button>
        <button type="button" className="es-quiet" onClick={() => setS(fresh)}>Start again</button>
      </div>
      {s.last && <p className={`es-result es-${s.last}`}>{s.last === "white" ? "A white marble: the proposal pays off." : s.last === "black" ? "A black marble: the hit nobody planned for, and the operator is blamed." : "Stopped. The system is slower this round."}</p>}
      <p className="es-small">Went well: {s.good}. Went wrong: {s.bad}. Stopped: {s.stopped}. Actions spent looking: {s.looks}. Each marble here is drawn at the bag&apos;s opening odds, {BAG_START.clear} white to {BAG_START.fault} black.</p>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { subscribe } from "../broadcast.mjs";
import { EFFECTS, makeBag } from "../bag.mjs";
import { writeMorning, writePaper } from "../paper.mjs";
import { AP_PER_TURN, EVENTS, STAGES, TURNS } from "../town.mjs";
import { Ledger, Meter } from "../ui.jsx";

// Follows the game being played at /remix/break-the-datacentre in this browser, for the projector. It shows what the
// whole room may see: the part the table is in, the turn, the action points, the build and the support, the last thing
// that happened, the town's paper, the bag, and the ending. The 3D view stays on the laptop.

const ENDINGS = {
  stopped: ["You won part one", "The site stays a field", "is-ok"],
  broken: ["You won", "The data centre goes dark", "is-ok"],
  dismantled: ["You won another way", "The board votes to dismantle it", "is-ok"],
  caught: ["Emergency meeting", "The night shift votes you out", "is-error"],
  boardlost: ["The board votes", "They keep the data centre", "is-error"],
};

// What is happening now, and what the room does meanwhile. Both follow a label mid-line, so each starts in lower case.
function nowLine(phase, s, token) {
  switch (phase) {
    case "build": return [`part one, the town: turn ${Math.min(s.turn, TURNS)} of ${TURNS}. The player on the laptop walks the town and has ${s.ap} of ${AP_PER_TURN} action points left this turn.`, "the room calls out where to go: which building, which gamble, and when to end the turn at the clock tower."];
    case "built": return token
      ? [`the data centre is open, and the town's bag drew ${token}. Next, the player walks in.`, "watch the night shift on the laptop: how fast will suspicion rise?"]
      : ["the data centre is open. Before going in, the laptop draws one token from the town's bag.", "guess the colour: white or black?"];
    case "inside": return ["part two, inside the data centre: dressed as the chip boss, the player breaks five systems while the night shift walks the hall.", "watch the guards' flashlights on the laptop, and call out when one turns."];
    case "boardroom": return ["the boardroom: the player argues with the board, one member at a time, to make them take the data centre apart.", "listen to each member's worry: which argument answers it?"];
    case "stopped": return ["part one is won: the build never finished.", "is a delay a win? The backers move to another county, where the fight starts again."];
    default: return ENDINGS[phase] ? ["the game is over.", "talk it through: what worked, and what would you try next time?"] : ["the game is on the laptop.", "watch this screen."];
  }
}

// The town's paper for the last turn that ended, from the lines this screen has seen (newest first). The game publishes
// only the newest line, so the screen keeps them; a screen opened mid-turn prints what it saw.
function lastPaper(lines, s, phase) {
  const ev = lines.find((l) => l.event);
  if (!ev) return null;
  const card = EVENTS.find((e) => `Event: ${e.name}` === ev.name);
  const advance = Number((/moves (-?\d+) points/.exec(ev.text || "") || [])[1]) || 0;
  const outcome = s.build >= 100 ? "built" : phase === "stopped" ? "stopped" : null; // the last paper keeps its headline inside
  // the figures as they stood when the turn ended (kept with the line), so they match the laptop's paper
  const after = ev.after ? { ...s, ...ev.after } : s;
  return writePaper({ turn: ev.turn, lines: lines.filter((l) => l.turn === ev.turn && !l.event).reverse(), ev: card || { name: ev.name.replace(/^Event: /, ""), msg: ev.text, rec: ev.rec, d: {} }, advance, s: after, before: ev.before || undefined, outcome });
}

const SECRET = { boardroom: "inside" }; // the lift to the boardroom is a secret: the room sees "inside" until an ending

export default function ClassScreen() {
  const [state, setState] = useState(null);
  const [lines, setLines] = useState([]); // every line of the town's log this screen has seen, newest first
  useEffect(() => subscribe((st) => {
    setState(st);
    if (st.phase === "intro" || (st.phase === "build" && st.turn === 1 && !st.last)) setLines([]);
    const l = st.last;
    if (l) setLines((ls) => (ls.some((x) => x.turn === l.turn && x.name === l.name && x.text === l.text) ? ls : [{ ...l, after: l.event ? { build: st.build, support: st.support } : null }, ...ls].slice(0, 40)));
  }), []);
  const phase = SECRET[state?.phase] || state?.phase;
  useEffect(() => { window.scrollTo({ top: 0 }); }, [phase]);

  if (!state || phase === "intro" || state.build == null) {
    return (
      <div className="bdx-sc-wait">
        <p className="eyebrow">Break the data centre, combined · class screen</p>
        <h1>Waiting for the town</h1>
        <p>This is the class screen. The game is played on the laptop, at <b>/remix/break-the-datacentre</b>, and this window follows it for the room: the turn, the build, the support, the town&apos;s paper and the ending.</p>
        <p className="bdx-muted">Now, nobody has started yet. Meanwhile, open <b>/remix/break-the-datacentre</b> in another window of this browser and press Start; then put this window on the projector.</p>
      </div>
    );
  }

  const s = { turn: state.turn, ap: state.ap, build: state.build, support: state.support, funds: state.funds };
  const [now, meanwhile] = nowLine(phase, s, state.token);
  const stageName = [...STAGES].reverse().find(([at]) => s.build >= at)?.[1] || "Land for sale";
  const last = state.last;
  const paper = lastPaper(lines, s, phase);
  const ending = ENDINGS[phase];
  const morning = ending ? state.ending || writeMorning(phase, s) : null;
  const bag = makeBag(s);
  const drawn = EFFECTS[state.token] || null;
  const partOne = phase === "build" || phase === "built" || phase === "stopped";

  return (
    <div className="bdx-sc">
      <p className="bdx-sc-note"><b>Class screen.</b> The game is played on the laptop, at /remix/break-the-datacentre; this window follows it. <b>Now,</b> {now} <b>Meanwhile,</b> {meanwhile}</p>

      {ending && (
        <section className={`bdx-sc-ending ${ending[2]}`}>
          <p className="eyebrow">{ending[0]}</p>
          <h2>{ending[1]}</h2>
          {morning && <Ledger paper={morning} />}
        </section>
      )}

      <div className="bdx-sc-top">
        <div className="bdx-sc-part">
          <p className="eyebrow">{partOne ? "Part one · stop the build" : "Part two · break it from inside"}</p>
          {phase === "build"
            ? <p className="bdx-sc-turn">Turn <strong>{Math.min(s.turn, TURNS)}</strong> of {TURNS}<span>Action points <strong>{s.ap}</strong> of {AP_PER_TURN}</span><span>Funds <strong>${s.funds}</strong></span></p>
            : <p className="bdx-sc-turn">The town&apos;s campaign ended after turn {Math.min(Math.max(1, s.turn - 1), TURNS)} of {TURNS}</p>}
        </div>
        <Meter label={`Build · ${stageName}`} value={Math.round(s.build)} tone="pink" marks={STAGES} />
        <Meter label="Public support" value={Math.round(s.support)} tone="cyan" />
      </div>

      {(phase === "built" || drawn) && (
        <section className="bdx-sc-bag">
          <p className="eyebrow">The town&apos;s bag · from The Race</p>
          <p className="bdx-sc-tokens" aria-label={`${bag.white} white and ${bag.black} black`}>{Array.from({ length: bag.white }, (_, i) => <i key={`w${i}`} className="is-white" />)}{Array.from({ length: bag.black }, (_, i) => <i key={`b${i}`} className="is-black" />)}<span>{bag.white} white, {bag.black} black: white {Math.round(bag.odds * 100)} times in 100</span></p>
          {drawn ? <p><b>{drawn.title}.</b> {drawn.text}</p> : <ul>{bag.why.map((w) => <li key={w}>{w}</li>)}</ul>}
        </section>
      )}

      {phase === "build" && last && (
        <section className="bdx-sc-last">
          <p className="eyebrow">The last thing that happened · turn {last.turn}</p>
          <h3>{last.event ? last.name.replace(/^Event: /, "From the builders' side: ") : last.name}{last.ok === true ? ": it worked" : last.ok === false ? ": it didn't work" : ""}</h3>
          <p>{last.text}</p>
        </section>
      )}

      {paper && !ending && <section className="bdx-sc-paper"><Ledger paper={paper} /></section>}
    </div>
  );
}

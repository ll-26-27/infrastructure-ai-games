"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Boardroom3D from "./Boardroom3D.jsx";
import Inside3D from "./Inside3D.jsx";
import Town3D from "./Town3D.jsx";
import { AP_PER_TURN, FLYERS_PER_TURN, START, TURNS } from "./town.mjs";
import { Ledger, Screen, Steps } from "./ui.jsx";
import { writeMorning } from "./paper.mjs";
import { publish } from "./broadcast.mjs";
import Bag from "./Bag.jsx";

export default function BreakGame() {
  // intro, build, built, stopped, inside, caught, broken, boardroom, dismantled, boardlost
  const [phase, setPhase] = useState("intro");
  const [s, setS] = useState(START);
  const [log, setLog] = useState([]);
  const [run, setRun] = useState(0);
  const [tuts, setTuts] = useState({ town: true, hall: true, board: true }); // each tutorial runs until you finish or skip it once
  const [resolved, setResolved] = useState(false); // resisted the deals in the private lounge
  const [rate, setRate] = useState(1); // how fast suspicion rises inside, set by the town's bag (from The Race)
  const [token, setToken] = useState(null); // the colour drawn from the bag, for the class screen

  // The class screen follows the game (from the CNA game): only what the whole room may see.
  useEffect(() => {
    const PART = { intro: 0, build: 1, stopped: 1, built: 2, inside: 2, caught: 2, broken: 2, boardroom: 2, dismantled: 2, boardlost: 2 };
    const last = log[0] ? { turn: log[0].turn, name: log[0].name, text: log[0].text, ok: log[0].ok ?? null, event: !!log[0].event, before: log[0].before || null } : null;
    publish({ phase, part: PART[phase] ?? 0, turn: s.turn, turns: TURNS, ap: s.ap, apPerTurn: AP_PER_TURN, build: s.build, support: s.support, funds: s.funds, last, token, ending: writeMorning(phase, s) });
  }, [phase, s, log, token]);
  // Each new scene starts with its top in view: the turn, the bars and the map, not the map alone scrolled up to the
  // top of the window (focusing the 3D view scrolls it there).
  const gameRef = useRef(null);
  useEffect(() => {
    if (phase === "intro") return;
    const id = requestAnimationFrame(() => gameRef.current?.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(id);
  }, [phase, run]);

  const begin = () => { setS(START); setLog([]); setRate(1); setToken(null); setRun((r) => r + 1); setPhase("build"); };
  const go = (p) => { setRun((r) => r + 1); setPhase(p); };
  const end = useCallback((p) => setPhase(p), []);
  const doneTown = useCallback(() => setTuts((x) => ({ ...x, town: false })), []);
  const doneHall = useCallback(() => setTuts((x) => ({ ...x, hall: false })), []);
  const doneBoard = useCallback(() => setTuts((x) => ({ ...x, board: false })), []);

  return (
    <div className="bdx-game" ref={gameRef}>
      {phase === "intro" && (
        <Screen eyebrow="Part one" title="Stop the build" tone="cyan">
          <p>A company has bought land at the south edge of town for a hyperscale data centre. You live here, you are on the neighbours&apos; side, and you have a sign. Here is how part one works:</p>
          <Steps items={[
            ["1. Walk around town.", "W A S D or the arrow keys. Space jumps. The building site is behind the fence to the south: watch it grow."],
            ["2. Pick up flyers.", `Walk over the spinning sheets of paper. Each is +1 public support. ${FLYERS_PER_TURN} new ones appear every turn.`],
            ["3. Go into buildings.", `Walk to a glowing door and press E: the neighbours' houses, the newspaper, the town hall, the courthouse, the statehouse, the energy regulator and more. Each one is a different action. You get ${AP_PER_TURN} action points a turn.`],
            ["4. Gamble.", "Some actions always work. Others are gambles: a needle swings across your odds. The more support you have, the bigger the green zone. You'll see the crowd in the square grow, too."],
            ["5. End the turn at the clock tower.", "An event card from the builders' side is drawn, then the site grows."],
            [`6. Last ${TURNS} turns.`, `If the build is still under 100% after turn ${TURNS}, the backers pull out and you win. If it reaches 100%, part two starts: you go inside.`],
          ]} />
          <p className="bdx-small">A tutorial walks you through it in the town. On a phone or tablet, use the buttons under the game.</p>
          <p className="bdx-small">For the projector: <a href="/remix/break-the-datacentre/screen" target="_blank" rel="noreferrer">the class screen</a>, opened in a second window of this browser, follows the game for the room.</p>
          <button className="bdx-btn" onClick={begin}>Start</button>
        </Screen>
      )}
      {phase === "build" && <Town3D key={run} s={s} setS={setS} log={log} setLog={setLog} setPhase={end} tutorial={tuts.town} onTutorialDone={doneTown} />}
      {phase === "stopped" && (
        <Screen eyebrow="You won part one" title="The site stays a field" tone="ok">
          <Ledger paper={writeMorning("stopped", s)} />
          <p>Eight turns and the building never finished. The backers move their money to another county, where the fight starts again. Most real projects that are stopped are stopped like this: by delay, at the local level (see <a href="/database/world/people#data-center-watch">Data Center Watch</a>).</p>
          <div className="bdx-row"><button className="bdx-btn" onClick={begin}>Play again</button><button className="bdx-btn is-ghost" onClick={() => setPhase("built")}>Play part two anyway</button></div>
        </Screen>
      )}
      {phase === "built" && (
        <Screen eyebrow="The build reached 100%" title="The data centre is open" tone="pink">
          <p>The racks are in and the chillers are running. You couldn&apos;t stop it from outside, so you get in another way: a black leather jacket, grey hair swept back, dark-rimmed glasses. Dressed like the chip boss everyone has seen on stage, you walk straight past the front desk. Nobody stops the man who sells them their chips (<a href="/database/world/compute#nvidia">Nvidia</a>).</p>
          <p><strong>Part two: break it from inside.</strong></p>
          <Steps items={[
            ["1. Move.", "W A S D or the arrow keys. W (or ↑) walks down the hall, away from the camera; A and D step left and right between the aisles."],
            ["2. Jump.", "Space. Jump over the cable trenches and climb crates and stairs one step at a time. Falling into a trench sends you back and makes noise (suspicion +10; the bag below can make that 5 or 15)."],
            ["3. Follow the pink beacons.", "Each beacon marks one of five systems: the power feed, the cooling loop, the generator, the cooling tower fan and the fibre uplink."],
            ["4. Hold E to sabotage.", "Stand at a system and hold E until the bar fills. Let go and the work pauses."],
            ["5. Stay out of the flashlights.", "Guards can walk right past you: you look like the boss. But if a guard's light falls on you while you are sabotaging, suspicion rises fast. Server racks block their view."],
            ["6. Win or get voted out.", "Break all five and the hall overheats and goes dark. If suspicion reaches 100%, the shift calls a meeting and votes you out."],
          ]} />
          <p className="bdx-small">There is a secret way to win, too, if you can find the lift. A tutorial walks you through the first sabotage inside.</p>
          <Bag s={s} onDraw={(r) => setToken(r.token)} onDone={(r) => { setRate(r.effect.suspicionRate); setToken(r.token); go("inside"); }} />
        </Screen>
      )}
      {phase === "inside" && <Inside3D key={run} suspicionRate={rate} onEnd={end} tutorial={tuts.hall} onTutorialDone={doneHall} />}
      {phase === "caught" && (
        <Screen eyebrow="Emergency meeting" title="The night shift votes you out" tone="error">
          <Ledger paper={writeMorning("caught", s)} />
          <p>A guard saw you with a hand in the cable tray. The shift meets in the break room and votes: the boss in the leather jacket was the impostor. Security escorts you out, and the patch crew fixes everything you broke by morning.</p>
          <Steps items={[
            ["Tip:", "watch which way a guard is facing. Start a sabotage just after they walk past and turn their back."],
            ["Tip:", "stand so a server rack is between you and the guard. Racks block their view."],
            ["Tip:", "let go of E the moment a flashlight turns red. Suspicion only rises while they see you working, and it slowly falls again."],
          ]} />
          <div className="bdx-row"><button className="bdx-btn" onClick={() => go("inside")}>Try the night shift again</button><button className="bdx-btn is-ghost" onClick={begin}>Start over from part one</button></div>
        </Screen>
      )}
      {phase === "broken" && (
        <Screen eyebrow="You won" title="The data centre goes dark" tone="ok">
          <Ledger paper={writeMorning("broken", s)} />
          <p>No power, no cooling, no backup, no link. The chips overheat, the failures run into each other, and the whole hall shuts down. The building that nobody noticed while it worked is suddenly in every headline.</p>
          <p>That is two ideas from this kit at once. Susan Leigh Star: infrastructure becomes visible when it breaks (<a href="/cards/star">the Star card</a>). Charles Perrow: in a tightly coupled system, one failure runs straight into the next (<a href="/cards/perrow">the Perrow card</a>).</p>
          <button className="bdx-btn" onClick={begin}>Play again</button>
        </Screen>
      )}
      {phase === "boardroom" && <Boardroom3D key={run} onEnd={end} resolved={resolved} setResolved={setResolved} tutorial={tuts.board} onTutorialDone={doneBoard} />}
      {phase === "dismantled" && (
        <Screen eyebrow="You won the secret way" title="The board votes to dismantle it" tone="ok">
          <Ledger paper={writeMorning("dismantled", s)} />
          <p>Six hands go up. The company will take the data centre apart, sell the chips and give the land back. Nobody cut a single wire: you talked a room into it, using the town&apos;s own arguments about water, power, courts and neighbours.</p>
          <p>Langdon Winner argues that technologies carry politics, and that the decisions that matter are often made before anyone outside the room hears about them (<a href="/cards/winner">the Winner card</a>). This ending puts the decision back in the room where it was made. It is a fiction: the board, the company and the vote are invented for the game.</p>
          {resolved ? <p className="bdx-small">You also found the private lounge and resisted every deal in it. Not everyone does.</p> : <p className="bdx-small">There was a secret inside the secret: did you find the private lounge?</p>}
          <button className="bdx-btn" onClick={begin}>Play again</button>
        </Screen>
      )}
      {phase === "boardlost" && (
        <Screen eyebrow="The board votes" title="They keep the data centre" tone="error">
          <Ledger paper={writeMorning("boardlost", s)} />
          <p>You ran out of arguments before you had all six. The chair thanks you for your time, and security walks you back down to the server hall.</p>
          <Steps items={[
            ["Tip:", "read each member's worry carefully. One of the three arguments answers it directly, and that one is far more likely to work."],
            ["Tip:", "a member who says “ask me again” liked your argument. Try the same one once more."],
            ["Tip:", "look for the gold-lined panel in the east wall. If you resist what's behind it, every argument gets stronger."],
          ]} />
          <div className="bdx-row"><button className="bdx-btn" onClick={() => go("boardroom")}>Try the boardroom again</button><button className="bdx-btn is-ghost" onClick={() => go("inside")}>Back to the server hall</button></div>
        </Screen>
      )}
    </div>
  );
}

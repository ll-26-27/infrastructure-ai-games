"use client";

import { useEffect, useRef, useState } from "react";
import { BARS, COUNTRIES, FIRST_YEAR, HAND, KINDS, LENGTHS, MAX_COUNTRIES, PAUSE_YEARS, alive, callTime, cardText, minutesRange, yearsFor, card, cardFx, countryOf, holdVote, newGame, npcChoice, odds, playable, resolveYear } from "./engine.mjs";
import { Bag, Ending, FrontPage, Morning, Night, Players, Ranking, Topline, VoteResult, WorldMap, colorsFor } from "./Board.jsx";
import { Avatar, Face, FaceMaker } from "./Face.jsx";
import Intro from "./Intro.jsx";
import { listThe } from "./debrief.mjs";
import Rules from "./Rules.jsx";

// The class screen (/remix/cna/screen) follows the game through this channel. Only what everyone may see is sent:
// the game after each reveal (and, through the night, the game as it was before it), the votes once they are
// revealed, and how many leaders have locked in a card, never which card.
export const CHANNEL = "remix-cna-screen";
function broadcast(message) {
  try {
    localStorage.setItem(CHANNEL, JSON.stringify(message));
    const bc = new BroadcastChannel(CHANNEL);
    bc.postMessage(message);
    bc.close();
  } catch {}
}

const MAX_PLAYERS = 5;
const SAVED = "remix-cna-saved"; // the game in progress, kept in this browser so a refresh doesn't lose it
const who = (p) => (p.leader ? `${p.leader} (${p.country})` : p.country);

export default function Game({ data = {} }) {
  const intro = <Intro />;
  const rules = <Rules countries={data.countries || {}} />;
  const [game, setGame] = useState(null);
  const [before, setBefore] = useState(null); // the game as it was before tonight, shown until everyone wakes up
  const [setup, setSetup] = useState(null);
  const [phase, setPhase] = useState("setup"); // setup, vote, voted, choose, night, morning, reveal, ended
  const [turn, setTurn] = useState(0); // which human is choosing
  const [covered, setCovered] = useState(true); // the pass-the-screen cover between human players
  const [choices, setChoices] = useState({});
  const [saved, setSaved] = useState(null); // a game left in progress, offered on the setup screen
  const [confirmNew, setConfirmNew] = useState(false);
  const [confirmLast, setConfirmLast] = useState(false); // calling time: make the year in play the last one
  const top = useRef(null);

  // Keep the game in progress in this browser; offer it back after a refresh.
  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(SAVED) || "null"); if (s?.game && !s.game.ended) setSaved(s); } catch {}
  }, []);
  useEffect(() => {
    if (!game || phase === "setup") return;
    try {
      if (game.ended) localStorage.removeItem(SAVED);
      else localStorage.setItem(SAVED, JSON.stringify({ game, before, setup, phase: phase === "night" ? "morning" : phase, turn, covered: true, choices }));
    } catch {}
  }, [game, before, setup, phase, turn, choices]); // eslint-disable-line react-hooks/exhaustive-deps
  const resume = () => { const s = saved; setGame(s.game); setBefore(s.before); setSetup(s.setup); setTurn(s.turn); setCovered(true); setChoices(s.choices || {}); setPhase(s.phase); setSaved(null); };

  // Every pass of the laptop, every night and every morning starts at the top of the game.
  useEffect(() => {
    if (phase === "setup" || !top.current) return;
    top.current.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [phase, turn, covered, game?.year]);

  const humansNow = game ? game.players.filter((p) => p.human && !p.out && !p.stunned) : [];
  // The laptop goes round every leader still in the race, including one who has lost this year's turn: they get their
  // own cover and are told why, rather than being skipped without a word.
  const seatsNow = game ? game.players.filter((p) => p.human && !p.out) : [];
  useEffect(() => {
    const shown = phase === "night" && before ? before : game;
    broadcast({ phase, game: shown, waiting: { locked: humansNow.filter((p) => choices[p.id]).length, total: humansNow.length, next: phase === "choose" && seatsNow[turn] && !seatsNow[turn].stunned ? seatsNow[turn].id : null } });
  }, [phase, game, before, choices, turn]); // eslint-disable-line react-hooks/exhaustive-deps

  // A year opens with a vote when a pause was called. With no people left to vote, the game votes for everyone.
  const voters = game ? game.players.filter((p) => p.human && !p.out) : [];
  const mustVote = phase === "choose" && game && !game.ended && game.vote && !game.vote.result;
  useEffect(() => {
    if (!mustVote) return;
    if (!voters.length) { setGame(holdVote(game, {})); setPhase("voted"); }
    else setPhase("vote");
  }, [mustVote]); // eslint-disable-line react-hooks/exhaustive-deps

  const resolve = (next) => { setBefore(game); setGame(resolveYear(game, next)); setChoices({}); setPhase("night"); };

  // If no person can play this year (all out or losing a turn), the countries the game runs play on.
  const nobody = phase === "choose" && game && !game.ended && !mustVote && seatsNow.length === 0;
  useEffect(() => {
    if (!nobody) return;
    const t = setTimeout(() => {
      const next = {};
      for (const p of alive(game)) if (!p.stunned) next[p.id] = npcChoice(game, p);
      resolve(next);
    }, 600);
    return () => clearTimeout(t);
  }, [nobody, game]); // eslint-disable-line react-hooks/exhaustive-deps

  // Night lasts a moment, then everyone wakes up.
  useEffect(() => {
    if (phase !== "night") return;
    const t = setTimeout(() => setPhase("morning"), 2800);
    return () => clearTimeout(t);
  }, [phase]);

  const start = (s) => { const g = newGame(s, data); setSetup(s); setGame(g); setBefore(null); setChoices({}); setTurn(0); setCovered(s.humans.length > 1); setConfirmNew(false); setSaved(null); setPhase("choose"); };
  const startOver = () => { try { localStorage.removeItem(SAVED); } catch {} setConfirmNew(false); setGame(null); setPhase("setup"); };

  if (phase === "setup" || !game) {
    return (
      <div ref={top} className="cx-anchor">
        {intro}
        {saved && (
          <div className="cx-resume">
            <span>A game is in progress in this browser: {saved.game.year}, {saved.game.players.filter((p) => p.human).map(who).join(", ")}.</span>
            <button className="cx-btn" onClick={resume}>Go back to it →</button>
          </div>
        )}
        <Setup onStart={start} info={data.countries || {}} hasSaved={!!saved} />
        {rules && <details className="cx-rules-fold"><summary>All the rules</summary>{rules}</details>}
      </div>
    );
  }

  const seats = seatsNow;
  const night = phase === "night";
  const view = night && before ? before : game; // what the bars, map and ranking show
  const colorOf = colorsFor(game);
  const last = game.history[game.history.length - 1];
  const showing = phase === "morning" || phase === "reveal" || phase === "ended";
  const choosing = phase === "choose" && !covered && !mustVote && seats[turn] ? seats[turn] : null; // the leader whose hand is open

  const submit = (choice) => {
    const next = choice ? { ...choices, [seats[turn].id]: choice } : { ...choices };
    if (turn + 1 < seats.length) { setChoices(next); setTurn(turn + 1); setCovered(true); return; }
    for (const p of alive(game)) if (!p.human && !p.stunned) next[p.id] = npcChoice(game, p);
    for (const p of alive(game)) if (p.stunned && p.offer && !p.human) next[p.id] = { deal: npcChoice(game, p).deal };
    resolve(next);
  };

  const nextYear = () => {
    setTurn(0);
    setCovered(game.players.filter((p) => p.human && !p.out).length > 1);
    setPhase("choose");
  };

  return (
    <div className="cx-game cx-anchor" ref={top}>
      <div className="cx-playbar">
        <b>CNA game, combined</b>
        <a href="/remix/cna/screen" target="remix-cna-screen" className="cx-small">Class screen ↗</a>
        {confirmNew
          ? <span className="cx-small cx-confirm">Start over? This game will be lost. <button className="cx-linkbtn" onClick={startOver}>Yes, start over</button> <button className="cx-linkbtn" onClick={() => setConfirmNew(false)}>Keep playing</button></span>
          : <button className="cx-linkbtn cx-small" onClick={() => setConfirmNew(true)}>New game</button>}
        {!game.ended && game.year < game.last && ["choose", "morning", "reveal"].includes(phase) && (confirmLast
          ? <span className="cx-small cx-confirm">Make {game.year} the last year? The game ends after its morning, with the world as it stands. <button className="cx-linkbtn" onClick={() => { setGame(callTime(game)); setConfirmLast(false); }}>Yes, {game.year} is the last year</button> <button className="cx-linkbtn" onClick={() => setConfirmLast(false)}>Keep going</button></span>
          : <button className="cx-linkbtn cx-small" onClick={() => setConfirmLast(true)} title="Out of time? End the game after this year">Last year</button>)}
        {rules && <details className="cx-rules-fold is-inline"><summary>Rules</summary>{rules}</details>}
        {phase === "reveal" && <button className="cx-btn cx-playbar-next" onClick={nextYear}>On to {game.year} →</button>}
      </div>
      <Topline game={view} year={showing ? last.year : view.year} />

      {phase === "vote" && <Vote game={game} voters={voters} onDone={(votes) => { setGame(holdVote(game, votes)); setPhase("voted"); }} />}
      {phase === "voted" && game.vote?.result && (
        <>
          <VoteResult game={game} colorOf={colorOf} />
          <div className="cx-actions"><button className="cx-btn" autoFocus onClick={() => setPhase("choose")}>Deal this year&apos;s hands →</button></div>
        </>
      )}

      {phase === "choose" && !mustVote && seats[turn] && (
        covered
          ? <div className="cx-cover"><p>Pass the laptop to</p><div className="cx-cover-face"><Avatar p={seats[turn]} size={96} /></div><h2>{who(seats[turn])}</h2><p className="cx-muted">Everyone else looks away, or at the class screen if there is one. Cards are chosen in secret, and all are revealed at once, in the morning.</p><button className="cx-btn" autoFocus onClick={() => setCovered(false)}>I&apos;m {seats[turn].leader || (/^(United|European)|^UAE$/.test(seats[turn].country) ? `the ${seats[turn].country}` : seats[turn].country)}: {seats[turn].stunned ? "show my year" : "show my hand"}</button></div>
          : seats[turn].stunned
            ? <LostTurn key={`${game.year}-${seats[turn].id}`} game={game} me={seats[turn]} onDone={submit} />
            : <Hand key={`${game.year}-${seats[turn].id}`} game={game} me={seats[turn]} onPlay={submit} words={data.words || []} course={data.course || {}} />
      )}

      {night && <Night year={view.year} onDone={() => setPhase("morning")} />}
      {phase === "morning" && last && <Morning game={game} entry={last} course={data.course} onDone={() => setPhase(game.ended ? "ended" : "reveal")} />}
      {(phase === "reveal" || phase === "ended") && last && <FrontPage game={game} entry={last} colorOf={colorOf} course={data.course} />}

      {phase === "reveal" && <div className="cx-actions"><button className="cx-btn" onClick={nextYear}>On to {game.year} →</button></div>}

      {phase === "ended" && <Ending game={game} onAgain={() => start(setup)} onNew={startOver} course={data.course} />}

      {!night && (
        <div className="cx-board">
          <WorldMap game={view} colorOf={colorOf} plays={showing ? last?.plays : null} aiAt={showing ? last?.aiAt : view.aiAt} />
          {/* While a leader is choosing, the laptop shows only their own bars: everyone's ranking is on the class screen. */}
          {choosing
            ? <div className="cx-side-col"><Players game={view} colorOf={colorOf} only={choosing.id} /></div>
            : <div className="cx-side-col">
                <Ranking game={view} colorOf={colorOf} />
                <Players game={view} colorOf={colorOf} />
              </div>}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------- setup

// Ready-made faces to start from; each player can change theirs, or shuffle.
const START_FACES = [
  { skin: "#eec3a0", hair: "short", hairColor: "#1f1a17", eyes: "dots", mouth: "smile", extra: "none" },
  { skin: "#b07850", hair: "bun", hairColor: "#1f1a17", eyes: "wide", mouth: "grin", extra: "glasses" },
  { skin: "#f7dccb", hair: "long", hairColor: "#a8692f", eyes: "sleepy", mouth: "flat", extra: "none" },
  { skin: "#80502f", hair: "curly", hairColor: "#5b3920", eyes: "wink", mouth: "smile", extra: "crown" },
  { skin: "#d8a278", hair: "spiky", hairColor: "#e0559b", eyes: "dots", mouth: "grin", extra: "headset" },
];
const START_COUNTRIES = [["us", "democratic"], ["cn", "authoritarian"], ["br", "democratic"], ["ke", "democratic"], ["in", "democratic"]];
const SYSTEM_LINE = {
  democratic: "More allies and safety, and allies grow each year; regulation wins friends, surveillance loses them. Networks wear down a little each year.",
  authoritarian: "Stronger cybersecurity that grows each year, fewer allies to start; surveillance costs fewer friends, and plots succeed a little more often.",
};

// Where a country starts, and the first reason the database gives for it.
// The starting bars as the game will deal them: the country's own, with its political system's change applied
// (as applySystemStart does in the engine).
const SYSTEM_START = { democratic: { allies: 5, safety: 5 }, authoritarian: { cyber: 8, allies: -5 } };
function StartLine({ country, about, system }) {
  const why = about?.why?.[0];
  const start = (key) => Math.max(0, Math.min(100, country.start[key] + (SYSTEM_START[system]?.[key] || 0)));
  return (
    <div className="cx-small cx-muted cx-about">
      <span className="cx-startbars">{BARS.map((b) => <i key={b.key} className={why?.bars.includes(b.key) ? "is-why" : ""}>{b.short} {start(b.key)}</i>)}</span>
      {why && <span>{why.text}{why.links.length ? ": " : "."}{why.links.slice(0, 2).map((l, j) => <span key={l.href}>{j ? ", " : ""}<a href={l.href} target="_blank" rel="noreferrer">{l.title}</a></span>)}{why.links.length > 2 ? " and more" : ""}{why.links.length ? "." : ""}</span>}
    </div>
  );
}

function Setup({ onStart, info, hasSaved = false }) {
  const [askNew, setAskNew] = useState(false); // a game is saved in this browser: starting a new one asks first
  const [count, setCount] = useState(3); // a table in class is three to five; three picks the four-year game
  const [chosenYears, setYears] = useState(null); // null: follow the table (4 years for three to five people, 6 for fewer)
  const [editing, setEditing] = useState(null);
  const [humans, setHumans] = useState(START_COUNTRIES.map(([country, system], i) => ({ country, system, face: START_FACES[i], name: "" })));
  const [rivals, setRivals] = useState(new Set(["cn", "eu", "tw", "in", "ru"]));
  const playing = humans.slice(0, count);
  const years = chosenYears ?? yearsFor(count);
  const taken = new Set(playing.map((h) => h.country));
  const npcIds = COUNTRIES.filter((c) => rivals.has(c.id) && !taken.has(c.id)).map((c) => c.id);
  const total = playing.length + npcIds.length;
  const clash = new Set(playing.map((h) => h.country)).size < playing.length;
  const ok = total >= 2 && total <= MAX_COUNTRIES && !clash;

  const begin = () => onStart({ humans: playing, rivals: npcIds, years });
  const go = () => (hasSaved ? setAskNew(true) : begin());
  const confirm = askNew && hasSaved ? <span className="cx-small cx-confirm">Start over? The game in progress will be lost. <button className="cx-linkbtn" onClick={begin}>Yes, start a new game</button> <button className="cx-linkbtn" onClick={() => setAskNew(false)}>Keep it</button></span> : null;
  const set = (i, patch) => setHumans(humans.map((h, j) => (j === i ? { ...h, ...patch } : h)));
  const toggle = (id) => { const s = new Set(rivals); s.has(id) ? s.delete(id) : s.add(id); setRivals(s); };

  return (
    <div className="cx-setup">
      <section className="cx-setup-row">
        <div className="cx-field"><span>Players, on one laptop</span>
          <div className="cx-seg">{Array.from({ length: MAX_PLAYERS }, (_, k) => k + 1).map((n) => <button key={n} className={n === count ? "is-on" : ""} onClick={() => { setCount(n); if (editing >= n) setEditing(null); }}>{n}</button>)}</div>
        </div>
        <div className="cx-field cx-quickstart"><span>Ready?</span>
          <button className="cx-btn cx-start" disabled={!ok} onClick={go}>Start in {FIRST_YEAR} →</button>
          {confirm}
          <p className="cx-muted cx-small">With {((ns) => (ns.length > 1 ? `${ns.slice(0, -1).join(", ")} and ${ns.at(-1)}` : ns[0]))(playing.map((h) => countryOf(h.country).name).map((n) => (/^(United|European)|^UAE$/.test(n) ? `the ${n}` : n)))} as set below. Change a leader&apos;s face, name, country or system first if you like.</p>
        </div>
        <div className="cx-field cx-length"><span>Length</span>
          <div className="cx-seg">{LENGTHS.map((n) => <button key={n} className={n === years ? "is-on" : ""} onClick={() => setYears(n)}>{n} years <small>· {minutesRange(count, n).join(" to ")} min</small></button>)}</div>
          <p className="cx-muted cx-small">About {minutesRange(count, years).join(" to ")} minutes for {years} years with {count === 1 ? "one person" : `${["", "", "two", "three", "four", "five"][count]} people`}; longer if the table talks. Out of time? &ldquo;Last year&rdquo; at the top ends the game after the year in play.{chosenYears === null ? ` ${years} years suits ${count >= 3 ? "three to five" : "one or two"} people.` : ""}</p>
        </div>
      </section>

      <div className="cx-leaders">
        {playing.map((h, i) => {
          const about = info[h.country];
          return (
            <section key={i} className={`cx-leader${editing === i ? " is-editing" : ""}`}>
              <div className="cx-leader-head">
                <button type="button" className="cx-leader-face" onClick={() => setEditing(editing === i ? null : i)} aria-label="Change your face">
                  <Face face={h.face} size={56} />
                  <small>{editing === i ? "done" : "change face"}</small>
                </button>
                <input value={h.name} maxLength={24} placeholder={`Leader ${i + 1}: your name`} aria-label={`Leader ${i + 1}: your name`} onChange={(e) => set(i, { name: e.target.value })} />
              </div>
              <select value={h.country} aria-label={`Leader ${i + 1}: country`} onChange={(e) => set(i, { country: e.target.value, system: countryOf(e.target.value).system })}>
                {COUNTRIES.map((c) => <option key={c.id} value={c.id} disabled={playing.some((o, j) => j !== i && o.country === c.id)}>{c.name}</option>)}
              </select>
              <StartLine country={countryOf(h.country)} about={about} system={h.system} />
              <div className="cx-seg cx-seg-small">
                <button className={h.system === "democratic" ? "is-on" : ""} onClick={() => set(i, { system: "democratic" })}>Democratic</button>
                <button className={h.system === "authoritarian" ? "is-on" : ""} onClick={() => set(i, { system: "authoritarian" })}>Authoritarian</button>
              </div>
              <p className="cx-small cx-muted">{SYSTEM_LINE[h.system]}</p>
            </section>
          );
        })}
      </div>
      {editing !== null && editing < count && (
        <section className="cx-face-panel">
          <p className="cx-field-label">Leader {editing + 1}: make your face</p>
          <FaceMaker face={humans[editing].face} onChange={(face) => set(editing, { face })} />
        </section>
      )}
      <p className="cx-small cx-muted">The same card does different things in a democracy and an authoritarian state: <a href="/cards/winner">Langdon Winner&apos;s</a> idea that artifacts have politics.</p>

      <section className="cx-setup-row">
        <details className="cx-field cx-rivals" open={clash || total < 2 || total > MAX_COUNTRIES}>
          <summary>Change the countries the game runs <small className="cx-muted">({npcIds.map((id) => countryOf(id).name).join(", ")})</small></summary>
          <div className="cx-chips">{COUNTRIES.filter((c) => !taken.has(c.id)).map((c) => <button key={c.id} className={rivals.has(c.id) ? "is-on" : ""} onClick={() => toggle(c.id)}>{c.name}</button>)}</div>
          <p className="cx-muted cx-small">{total} countries{clash ? ": two leaders can't run the same country." : total < 2 ? ": choose at least one rival." : total > MAX_COUNTRIES ? `: ${MAX_COUNTRIES} at most.` : "."}</p>
        </details>
      </section>

      <div className="cx-start-row">
        <button className="cx-btn cx-start" disabled={!ok} onClick={go}>Start in {FIRST_YEAR} →</button>
        {confirm}
        <a href="/remix/cna/screen" target="remix-cna-screen" className="cx-btn is-ghost">Open the class screen ↗</a>
        <span className="cx-small cx-muted">Put the class screen on the projector: it follows the game and never shows anyone&apos;s cards.</span>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------- a lost turn

// What put a leader out of action last year, from last year's events.
const KNOCKED = {
  hack: (by) => `${by} hacked you`,
  attack: (by) => `${by} attacked you`,
  laws: (by) => `${by} sent lethal autonomous weapons against you`,
  assassinate: (by) => `${by} had your leader assassinated`,
};
function LostTurn({ game, me, onDone }) {
  const last = game.history[game.history.length - 1];
  const name = (id) => game.players.find((p) => p.id === id)?.name;
  const hit = (last?.events || []).filter((e) => e.target === me.id && e.ok && KNOCKED[e.type]);
  const why = hit.length ? `In ${last.year}, ${hit.map((e) => KNOCKED[e.type](name(e.who))).join(", and ")}.` : "";
  return (
    <section className="cx-hand cx-lost">
      <header>
        <p className="eyebrow">{game.year} · {who(me)}</p>
        <h2>You lose this year&apos;s turn</h2>
        <p>{why} You are still recovering: no card this year. Your bars carry on as they are, and next year you play again.</p>
      </header>
      {me.offer
        ? (
          <>
            <p className="cx-muted">The AI made you an offer last year, and it is still on the table: take 10 AI and 2 doom tokens, or refuse.</p>
            <div className="cx-actions"><button className="cx-btn" onClick={() => onDone({ deal: true })}>Take the AI&apos;s deal</button> <button className="cx-btn is-ghost" onClick={() => onDone({ deal: false })}>Refuse it</button></div>
          </>
        )
        : <div className="cx-actions"><button className="cx-btn" autoFocus onClick={() => onDone(null)}>OK, pass the laptop on</button></div>}
    </section>
  );
}

// ------------------------------------------------------------------------------------------------- the vote

function Vote({ game, voters, onDone }) {
  const [votes, setVotes] = useState({});
  const ready = voters.every((p) => votes[p.id] !== undefined);
  const called = (game.vote?.called || []).map((id) => game.players.find((p) => p.id === id)?.name).filter(Boolean);
  return (
    <section className="cx-hand cx-vote">
      <header>
        <p className="eyebrow">{game.year} · a vote on a pause</p>
        <h2>Should the race pause?</h2>
        <p className="cx-muted">{called.length ? `${listThe(called)} called for a pause. ` : ""}Everyone votes at once, out loud. It needs every yes. While it holds, nobody&apos;s AI grows; if it holds {game.pauseYears || PAUSE_YEARS} years, everyone still standing shares the win.</p>
      </header>
      <div className="cx-votes">
        {voters.map((p) => (
          <div key={p.id} className="cx-voter">
            <b><Avatar p={p} size={22} /> {who(p)}</b>
            <div className="cx-seg">
              <button className={votes[p.id] === true ? "is-on" : ""} onClick={() => setVotes((v) => ({ ...v, [p.id]: true }))}>👍 Yes</button>
              <button className={votes[p.id] === false ? "is-on" : ""} onClick={() => setVotes((v) => ({ ...v, [p.id]: false }))}>👎 No</button>
            </div>
          </div>
        ))}
      </div>
      <div className="cx-actions"><button className="cx-btn" disabled={!ready} onClick={() => onDone(votes)}>{ready ? "Reveal everyone's vote" : "Everyone votes"}</button></div>
    </section>
  );
}

// ------------------------------------------------------------------------------------------------- the hand

const firstSentence = (text) => text.split(/(?<=\.)\s/)[0];

// The class's own cards (students.json) that name a card in the hand.
const CARD_WORDS = { agency: "GOVT", spies: "FBI/CIA" };

function Hand({ game, me, onPlay, words = [], course = {} }) {
  const wordFor = (id) => words.find((w) => w.text === CARD_WORDS[id]);
  const [chosen, setChosen] = useState(null);
  const [target, setTarget] = useState(null);
  const [wild, setWild] = useState(null);
  const [deal, setDeal] = useState(null);
  const panel = useRef(null);
  useEffect(() => { if (chosen) panel.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [chosen, target, wild]);
  const rivals = alive(game).filter((p) => p.id !== me.id);
  const c = chosen ? card(chosen) : null;
  const order = { develop: 0, reinforce: 1, attack: 2, wild: 3 };
  const cards = playable(game, me).sort((a, b) => (b.special ? 1 : 0) - (a.special ? 1 : 0) || order[a.kind] - order[b.kind]);
  const ready = c && (!c.target || target) && (c.kind !== "wild" || wild) && (!me.offer || deal !== null);
  const label = !ready ? (me.offer && deal === null ? "Answer the AI's offer first" : c?.target ? "Choose a country" : c?.kind === "wild" ? "Pick a face-down card" : "Choose a card") : `Play ${c.title}${target ? ` on ${rivals.find((r) => r.id === target).name}` : ""}`;
  const size = Object.values(HAND).reduce((a, b) => a + b, 0);

  return (
    <section className="cx-hand">
      <header className="cx-hand-head">
        <div>
          <p className="eyebrow"><Avatar p={me} size={20} /> {who(me)} · {game.year}</p>
          <h2>Your hand for {game.year}</h2>
          <p className="cx-muted cx-small">{size} cards, dealt for this year; one always helps your weakest bar. Play one.</p>
        </div>
        <div className="cx-me"><span>Your bag</span><Bag bag={me.bag} />{me.hidden > 0 && <span className="cx-env">✉ {me.hidden} AI hidden, {me.debt} economy owed</span>}</div>
      </header>
      {game.pause && <p className="cx-alert k-reinforce">A pause is in force ({game.pause.years} of {game.pauseYears || PAUSE_YEARS} years). Nobody&apos;s AI grows. Cards marked <b>breaks the pause</b> end it, openly, for 10 allies.</p>}

      {me.offer && (
        <div className="cx-offer">
          <b>🤖 The AI offers you a deal:</b> take 10 AI now, and 2 doom tokens go in your bag.
          <div className="cx-seg">
            <button autoFocus className={deal === true ? "is-on" : ""} onClick={() => setDeal(true)}>Take the deal</button>
            <button className={deal === false ? "is-on" : ""} onClick={() => setDeal(false)}>Refuse</button>
          </div>
        </div>
      )}

      <div className="cx-handrow">
        {cards.map((x, i) => (
          <button key={x.id} autoFocus={i === 0 && !me.offer} className={`cx-card cx-mini k-${x.special ? "develop" : x.kind}${x.special ? " is-switch" : ""}${chosen === x.id ? " is-on" : ""}`} onClick={() => { setChosen(x.id); setTarget(null); setWild(null); }}>
            <small>{x.special ? "The centre" : KINDS[x.kind].label}</small>
            <b>{x.title}</b>
            {x.special
              ? <span className="cx-fx"><i className="up">{Math.round(odds(me) * 100)}% white</i><i className="down">{Math.round((1 - odds(me)) * 100)}% black</i></span>
              : (x.fx || x.bag) && x.id !== "pause" ? <Effects fx={cardFx(x, me.system)} world={x.world} bag={x.bag} paused={!!game.pause} /> : <span className="cx-line">{firstSentence(x.text)}</span>}
            {game.pause && x.breaks && <span className="cx-breaks">breaks the pause</span>}
            {x.id === "secret" && <span className="cx-line">In secret: +8 AI, and −18 economy when it opens.</span>}
            {x.idea && <span className="cx-word cx-idea" title="An idea from the course, as a move you can make">from the course: {course[x.idea]?.title || x.idea}</span>}
            {wordFor(x.id) && <span className="cx-word" title="One of the cards the class wrote on September 28, in the card index">a card your class wrote: {wordFor(x.id).text}</span>}
          </button>
        ))}
      </div>

      {c && (
        <div ref={panel} className={`cx-chosen k-${c.special ? "develop" : c.kind}`}>
          <p><b>{c.title}.</b> {cardText(c, game)}{c.idea && course[c.idea] && <> <a href={course[c.idea].href} target="_blank" rel="noreferrer">{course[c.idea].title}</a>, in the course.</>}</p>
          {c.target && <div className="cx-chips">{rivals.map((r) => <button key={r.id} className={target === r.id ? "is-on" : ""} onClick={() => setTarget(r.id)}><Avatar p={r} size={16} /> {r.name} <small>AI {r.bars.ai} · cyber {r.bars.cyber}</small></button>)}</div>}
          {c.kind === "wild" && (
            <div className="cx-faces">{game.wilds[me.id].map((id, i) => (
              <button key={i} className={`cx-face${wild === id ? " is-on" : ""}`} onClick={() => setWild(id)} aria-label={`Wildcard ${i + 1}`}>?</button>
            ))}</div>
          )}
          <button className="cx-btn" disabled={!ready} onClick={() => onPlay({ card: chosen, target, wild, deal: !!deal })}>{label}</button>
        </div>
      )}
    </section>
  );
}

function Effects({ fx, world: w, bag, paused }) {
  const short = Object.fromEntries(BARS.map((b) => [b.key, b.short]));
  const all = [
    ...Object.entries(fx).filter(([k]) => !(paused && k === "ai" && fx.ai > 0)).map(([k, v]) => [short[k], v, v > 0]),
    // For the world's meters, up is bad: more risk or tension is drawn red, less is drawn green.
    ...Object.entries(w || {}).map(([k, v]) => [k === "risk" ? "World risk" : "Tension", v, v < 0]),
  ];
  return (
    <span className="cx-fx">
      {all.map(([k, v, good]) => <i key={k} className={good ? "up" : "down"}>{k} {v > 0 ? "+" : ""}{v}</i>)}
      {bag?.white ? <i className="tok is-white">+{bag.white + (paused ? 1 : 0)} safe</i> : null}
      {bag?.black ? <i className="tok is-black">+{bag.black} doom</i> : null}
    </span>
  );
}

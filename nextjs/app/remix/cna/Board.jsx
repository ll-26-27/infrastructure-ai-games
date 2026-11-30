"use client";

// The parts of the game everyone can see: the world meters, the map with the AI on it, the countries' bars and bags,
// the ranking, the pause vote and the yearly front page. The presidents' laptop and the class screen both draw these;
// neither shows a card being chosen.

import { useMemo, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import { BARS, FIRST_YEAR, PAUSE_YEARS, RINGS, TENSION_COOLS, aiVisits, card, countryOf, incident, power, ranking, ringOf } from "./engine.mjs";
import { Avatar, Face } from "./Face.jsx";
import { NEXT, listThe, questions, whatHappened } from "./debrief.mjs";

const COLORS = ["#c58cff", "#ff6fb5", "#5fe1e6", "#ffd84a", "#ff9a3d", "#7fc787", "#8ab4ff", "#ff8a80", "#e6e6a0", "#b0ffd8"];
export const colorsFor = (game) => Object.fromEntries(game.players.map((p, i) => [p.id, COLORS[i % COLORS.length]]));

const W = 960;
const H = 470;
const REGIONS = [
  ["North America", [-110, 55]], ["South America", [-60, -18]], ["Europe", [15, 60]], ["Africa", [20, 5]],
  ["Middle East", [45, 30]], ["Russia and Central Asia", [75, 52]], ["East Asia", [110, 45]], ["South Asia", [78, 15]],
  ["Southeast Asia", [110, 5]], ["Oceania", [135, -25]],
];

// The course in the game: when a mechanic acts out an idea from the readings, the morning and the paper say so. Each idea
// comes up at most once a game, the first year it fits, and one a year at most. `course` holds the course database's
// records for these ids (title, description, reading), passed in by the page.
const COURSE_MOMENTS = [
  ["invisible-work", (e) => e.type === "cascade" && e.who === "ke", "Kenya's labellers stopped, and the models downstream felt it."],
  // Perrow's complexity and coupling is no longer a caption here: it is a card, Build in slack.
  ["visible-upon-breakdown", (e) => e.type === "wild" && e.real, "A real breakdown came back, and the infrastructure behind it was suddenly visible."],
  ["today-human-in-the-loop", (e) => e.type === "deal", "A leader was asked to approve what the AI proposed."],
  ["autonomous-technology", (e) => (e.type === "draw" && !e.safe) || (e.type === "out" && e.bar === "safety") || (e.type === "incident" && e.incident === "escape"), "A machine did something no one decided."],
  ["infrastructure-space", (e) => e.type === "protest", "A fight over a data centre was a fight over the place it stands."],
  ["artifacts-have-politics", (e) => e.type === "card" && ["regulation", "surveillance", "mass"].includes(e.card), "The same card did different things in a democracy and an authoritarian state."],
];
function momentFor(entry, seen) {
  for (const [id, test, why] of COURSE_MOMENTS) if (!seen.has(id) && entry.events.some(test)) return { id, why };
  return null;
}
export function courseMoment(game, entry, course) {
  if (!course) return null;
  const seen = new Set();
  for (const e of game.history) {
    if (e === entry || e.year === entry.year) break;
    const m = momentFor(e, seen);
    if (m) seen.add(m.id);
  }
  const m = momentFor(entry, seen);
  return m && course[m.id] ? { ...course[m.id], why: m.why } : null;
}

export function CourseNote({ note, style }) {
  if (!note) return null;
  return (
    <aside className="cx-course" style={style}>
      <p className="cx-kicker">From the course{note.reading?.week || note.week ? ` · week of ${note.reading?.week || note.week}` : ""}</p>
      <p>{note.why} <a href={note.href} target="_blank" rel="noreferrer"><b>{note.title}</b></a>. {note.description ? note.description.charAt(0).toUpperCase() + note.description.slice(1) : ""}{note.reading && <> From <a href={note.reading.href} target="_blank" rel="noreferrer">{note.reading.title}</a>.</>}</p>
    </aside>
  );
}

// A real breakdown, cited after the story it set off.
function Cite({ c }) {
  if (!c) return null;
  return <> <a href={c.href} target="_blank" rel="noreferrer"><i>{c.title}</i></a> ({c.when}).</>;
}

// What a played card shows to everyone: a secret build looks like an ordinary investment, so an inspection is a guess.
export const shownTitle = (c) => (c.id === "secret" ? card("invest").title : c.title);

export function Topline({ game, year }) {
  const v = aiVisits(game.world.risk);
  return (
    <div className="cx-topline">
      <div className="cx-year">
        <span className="eyebrow">Year</span>
        <b>{year}</b>
        <span className="cx-of">of {FIRST_YEAR}–{game.last}{game.called ? " · time called" : ""}</span>
      </div>
      <Meter label="World AI risk" hint="Every doom token added to any bag raises it. At 100 the AI takes over and everyone loses." value={game.world.risk} color="var(--pink)" note={`the AI visits ${v} ${v === 1 ? "country" : "countries"} a year`} />
      {/* A world war is declared before the year's cooling, so the bar shows the 100 it reached, not what was left after. */}
      <Meter label="World tension" hint={`At 100, world war: everyone loses. It eases by ${TENSION_COOLS} at the end of every year.`} value={game.ended?.title === "World war." ? 100 : game.world.tension} color="var(--orange)" />
      {game.pause && <div className="cx-pause-tag" title={`While the pause holds, nobody's AI grows. If it holds ${game.pauseYears || PAUSE_YEARS} years, everyone still standing shares the win.`}>Pause in force · {game.pause.years} of {game.pauseYears || PAUSE_YEARS} years</div>}
    </div>
  );
}

function Meter({ label, hint, value, color, note }) {
  return (
    <div className={`cx-meter${value >= 75 ? " is-hot" : ""}`} title={hint}>
      <span>{label} <b>{value}</b> <small>/ 100{note && <><i className="cx-dot"> · </i><span className="cx-note">{note}</span></>}</small></span>
      <div className="cx-track"><i style={{ width: `${value}%`, background: color }} /></div>
    </div>
  );
}

export function WorldMap({ game, colorOf, plays, aiAt }) {
  const { paths, project } = useMemo(() => {
    const land = feature(world, world.objects.countries).features.filter((f) => f.id !== "010"); // no Antarctica
    const projection = geoNaturalEarth1().fitExtent([[6, 6], [W - 6, H - 6]], { type: "FeatureCollection", features: land });
    const path = geoPath(projection);
    return { paths: land.map((f) => ({ id: f.id, d: path(f) })), project: projection };
  }, []);
  const owner = {};
  for (const p of game.players) for (const iso of countryOf(p.id).iso) owner[iso] = p;
  const pos = Object.fromEntries(game.players.map((p) => [p.id, project(countryOf(p.id).at)]));
  const arcs = (plays || []).filter((x) => x.target && pos[x.who] && pos[x.target]);
  const visits = (aiAt || []).filter((v) => pos[v.who]);
  const v = aiVisits(game.world.risk);
  const [ax, ay] = [30, -2]; // the AI sits beside a country's pin, clear of its name below and its card above

  return (
    <figure className="cx-map">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="World map of the countries in the game, with the AI's path this year">
        <rect width={W} height={H} className="cx-sea" />
        {paths.map((f, i) => {
          const p = owner[f.id];
          return <path key={i} d={f.d} className={p ? (p.out ? "cx-land is-out" : "cx-land is-in") : "cx-land"} style={p && !p.out ? { fill: colorOf[p.id] } : undefined} />;
        })}
        {REGIONS.map(([name, at]) => { const [x, y] = project(at); return <text key={name} x={x} y={y} className="cx-region">{name}</text>; })}
        <defs>
          <marker id="cx-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#ff5a4f" /></marker>
          <marker id="cx-ai-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#3dff8a" /></marker>
        </defs>
        {arcs.map((x, i) => {
          const [x1, y1] = pos[x.who]; const [x2, y2] = pos[x.target];
          const mx = (x1 + x2) / 2; const my = Math.min(y1, y2) - 40 - Math.abs(x1 - x2) * 0.1;
          return <path key={i} d={`M${x1},${y1} Q${mx},${my} ${x2},${y2}`} className={x.card === "inspect" ? "cx-arc is-inspect" : "cx-arc"} markerEnd="url(#cx-arrow)" />;
        })}
        {visits.slice(1).map((step, i) => {
          const [x1, y1] = pos[visits[i].who]; const [x2, y2] = pos[step.who];
          return <path key={`ai${i}`} d={`M${x1 + ax},${y1 + ay} L${x2 + ax},${y2 + ay}`} className="cx-ai-path" markerEnd="url(#cx-ai-arrow)" />;
        })}
        {game.players.map((p) => {
          const [x, y] = pos[p.id];
          const play = plays?.find((q) => q.who === p.id);
          const c = play && play.card && play.card !== "stunned" ? card(play.card) : null;
          const shown = c ? shownTitle(c) : "";
          return (
            <g key={p.id} transform={`translate(${x},${y})`} className={p.out ? "cx-pin is-out" : "cx-pin"}>
              <circle r="15" style={{ stroke: colorOf[p.id] }} />
              {p.face && !p.out ? <Face face={p.face} size={26} x={-13} y={-13} title={p.name} /> : <text className="cx-pin-face" y="6">{p.out ? "✖" : p.avatar}</text>}
              <text className="cx-pin-name" y="29">{p.country}</text>
              {c && <text className={`cx-pin-card k-${c.kind}`} y="-21">{shown.length > 22 ? shown.slice(0, 21) + "…" : shown}</text>}
              {play?.card === "stunned" && <text className="cx-pin-card k-muted" y="-21">recovering</text>}
            </g>
          );
        })}
        {visits.map((step, i) => {
          const [x, y] = pos[step.who];
          return (
            <g key={`v${i}`} transform={`translate(${x + ax},${y + ay})`} className="cx-ai-pawn">
              <circle r="12" className="cx-ai-ring" style={{ animationDelay: `${i * 200}ms` }} />
              <text y="5">🤖</text>
              <text className="cx-ai-step" x="15" y="5">{i + 1}</text>
            </g>
          );
        })}
      </svg>
      <figcaption>🤖 The AI: each year it rolls and stops in {v === 1 ? "one country" : `${v} countries`}, and each draws an incident. The riskier the world, the more it moves.</figcaption>
    </figure>
  );
}

// The ranking: who is doing best, in one number (see `power` in engine.mjs), with how far each moved this year.
export function Ranking({ game, colorOf }) {
  const last = game.history[game.history.length - 1];
  const order = ranking(game.players);
  const top = Math.max(1, ...game.players.map(power));
  return (
    <section className="cx-ranking">
      <h3>Who is doing best <small>power = AI, plus all four survival bars, plus extra for the weakest. It doesn&apos;t count the bag.</small></h3>
      <ol>
        {order.map((id, i) => {
          const p = game.players.find((q) => q.id === id);
          const was = last ? last.ranksBefore.indexOf(id) : i;
          const move = was - i;
          return (
            <li key={id} className={p.out ? "is-out" : ""} style={{ "--pc": colorOf[id] }}>
              <span className="cx-rank">{p.out ? "–" : i + 1}</span>
              <span className="cx-rank-who"><Avatar p={p} size={18} /> {p.country}</span>
              <span className="cx-rank-bar"><i style={{ width: `${(power(p) / top) * 100}%` }} /></span>
              <b>{p.out ? "out" : power(p)}</b>
              <span className={`cx-move ${move > 0 ? "up" : move < 0 ? "down" : ""}`}>{p.out ? "" : move > 0 ? `▲${move}` : move < 0 ? `▼${-move}` : "–"}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function Bag({ bag, small }) {
  const dots = [...Array(bag.white).fill("w"), ...Array(bag.black).fill("b")];
  const pct = Math.round((100 * bag.white) / (bag.white + bag.black));
  return (
    <span className={small ? "cx-bag is-small" : "cx-bag"} title={`${bag.white} safe, ${bag.black} doom: a ${pct}% chance of drawing safe`}>
      {dots.slice(0, 30).map((d, i) => <i key={i} className={d === "w" ? "is-white" : "is-black"} />)}
      {dots.length > 30 && <em>+{dots.length - 30}</em>}
      <b>{pct}% safe</b>
    </span>
  );
}

// `only`: show just this country (the leader who is choosing sees their own bars, not everyone's).
export function Players({ game, colorOf, you = true, only = null }) {
  const order = ranking(game.players);
  return (
    <ol className="cx-players">
      {order.map((id, i) => {
        const p = game.players.find((q) => q.id === id);
        if (only && id !== only) return null;
        return (
          <li key={p.id} className={p.out ? "cx-player is-out" : "cx-player"} style={{ "--pc": colorOf[p.id] }}>
            <div className="cx-player-head">
              <span className="cx-avatar"><Avatar p={p} size={34} /></span>
              <div>
                <b>{p.out ? "" : `#${i + 1} `}{p.name}</b>
                <small>{p.leader ? `${p.leader} · ` : ""}{p.system === "authoritarian" ? "Authoritarian" : "Democratic"}{p.human ? (you ? " · you" : " · player") : ""}</small>
              </div>
              {p.out ? <span className="cx-tag is-out">OUT</span> : p.stunned ? <span className="cx-tag">loses a turn</span> : <span className="cx-power" title="Power score">{power(p)}</span>}
            </div>
            {p.out ? <p className="cx-small cx-muted">Out in {p.out.year}. {p.out.why}</p> : (
              <>
                <div className="cx-bars">
                  {BARS.map((b) => (
                    <div key={b.key} className={`cx-bar b-${b.key}${p.bars[b.key] <= 20 && b.out ? " is-low" : ""}`} title={`${b.label}: ${p.bars[b.key]}${b.out ? " (out at 0)" : " (superintelligence at 100)"}`}>
                      <span>{b.short}</span>
                      <div className={b.key === "ai" ? "cx-track cx-rings" : "cx-track"}><i style={{ width: `${p.bars[b.key]}%` }} /></div>
                      <em>{p.bars[b.key]}</em>
                    </div>
                  ))}
                </div>
                <div className="cx-player-foot">
                  <span className="cx-ring-name">{RINGS[ringOf(p.bars.ai)].name}</span>
                  <Bag bag={p.bag} small />
                </div>
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}

// Everyone's vote on a pause, revealed at once.
export function VoteResult({ game, colorOf }) {
  return (
    <section className="cx-reveal">
      <p className="eyebrow">{game.year}: the vote on a pause</p>
      <div className="cx-revealed">{game.vote.result.map((r) => { const p = game.players.find((q) => q.id === r.who); return (
        <div key={r.who} className={`cx-flip ${r.yes ? "k-reinforce" : "k-attack"}`} style={{ "--pc": colorOf[r.who] }}><small><Avatar p={p} size={16} /> {p.country}</small><b>{r.yes ? "👍 Yes" : "👎 No"}</b></div>
      ); })}</div>
      <p className="cx-verdict">{game.vote.passed ? `Everyone voted yes. The pause is in force: any secret builds are revealed, nobody's AI grows, and safe tokens come easier. Hold it ${game.pauseYears || PAUSE_YEARS} years and everyone still standing shares the win.` : "Not everyone voted yes, so there is no pause. The race goes on."}</p>
    </section>
  );
}

// The front page for one year. One headline and every card turned over; the rest of the paper is there for whoever
// wants it.
export function FrontPage({ game, entry, colorOf, course }) {
  const P = (id) => game.players.find((p) => p.id === id);
  const n = entry.news;
  const note = courseMoment(game, entry, course);
  return (
    <article className="cx-paper">
      <header className="cx-masthead">
        <span>No. {n.edition} · {entry.year}</span>
        <h2>{n.paper}</h2>
        <span>All the news that fits in a context window</span>
      </header>

      <div className={`cx-lead t-${n.lead.tone}`}>
        <p className="cx-kicker">{n.lead.kicker}</p>
        <h3>{n.lead.title}</h3>
        <p>{n.lead.body}<Cite c={n.lead.cite} /></p>
      </div>
      <CourseNote note={note} />

      <div className="cx-revealed">
        {entry.plays.map((x, i) => {
          const p = P(x.who);
          const c = x.card === "stunned" || !x.card ? null : card(x.card);
          return (
            <div key={x.who} className={`cx-flip k-${c ? (c.id === "switch" ? "switch" : c.kind) : "muted"}`} style={{ "--pc": colorOf[x.who], animationDelay: `${i * 90}ms` }}>
              <small><Avatar p={p} size={16} /> {p.country}</small>
              <b>{c ? shownTitle(c) : "Recovering"}</b>
              {x.target && <span>→ {P(x.target).country}</span>}
            </div>
          );
        })}
      </div>

      <details className="cx-more">
        <summary>Read the whole paper: {n.stories.length ? `${n.stories.length} more ${n.stories.length === 1 ? "story" : "stories"}, ` : ""}the AI&apos;s stops, and the numbers</summary>

        {entry.aiAt?.length > 0 && (
          <div className="cx-incidents">
            {entry.aiAt.map((step, i) => (
              <div key={i} className="cx-incident"><span>🤖 rolls {step.roll} →</span> <b>{P(step.who).country}</b>: {incident(step.incident).title}</div>
            ))}
          </div>
        )}

        {n.stories.length > 0 && (
          <div className="cx-side cx-side-wide">
            {n.stories.map((s, i) => (
              <div key={i} className={`cx-story t-${s.tone}`}>
                <p className="cx-kicker">{s.kicker}</p>
                <h4>{s.title}</h4>
                <p>{s.body}<Cite c={s.cite} /></p>
              </div>
            ))}
          </div>
        )}

        {n.brief.length > 0 && (
          <div className="cx-brief">
            <p className="cx-kicker">In brief</p>
            <ul>{n.brief.map((b, i) => <li key={i}>{b}</li>)}</ul>
          </div>
        )}

        <Numbers game={game} entry={entry} colorOf={colorOf} />

        <details className="cx-every">
          <summary>Every move this year, in order</summary>
          <ul className="cx-log">{entry.log.map((l, i) => <li key={i} className={`t-${l.tone}`}>{l.text}</li>)}</ul>
        </details>
      </details>
    </article>
  );
}

// The reveal as a cut scene, the way the party game Mafia tells it: night falls and everyone chooses; in the morning
// everyone wakes up and a narrator tells what happened.
export function Night({ year, onDone }) {
  return (
    <section className="cx-night" onClick={onDone}>
      <div className="cx-moon" aria-hidden="true">🌙</div>
      <p className="eyebrow">{year}</p>
      <h2>Night falls.</h2>
      <p>Every leader has chosen. In the dark, the cards are turned over, and somewhere the AI is moving.</p>
      {onDone && <button className="cx-btn is-ghost" onClick={onDone}>Wake up →</button>}
    </section>
  );
}

const NARRATION_WORDS = 60;

// The narrator for a year's morning: the lowest-ranked leader who hasn't narrated yet, so the reading goes round the
// table (Mafia's narrator is whoever is out of the action). Once everyone has read, it starts round again. Worked out from
// the record of every year, so the laptop and the class screen always agree.
export function narratorFor(game, entry) {
  const people = (e) => (e.ranks || []).map((id) => game.players.find((p) => p.id === id)).filter((p) => p && p.human && !(p.out && p.out.year < e.year));
  let read = new Set();
  let who = null;
  for (const e of game.history) {
    const order = people(e);
    if (!order.length) { who = null; continue; }
    if (order.every((p) => read.has(p.id))) read = new Set();
    who = [...order].reverse().find((p) => !read.has(p.id)) || null;
    if (who) read.add(who.id);
    if (e === entry || e.year === entry.year) return who;
  }
  return who;
}

export function Morning({ game, entry, onDone, course }) {
  const n = entry.news;
  const note = courseMoment(game, entry, course);
  // The headline and the next stories (in a quiet year, the short items), each cut to its first sentence, up to about
  // NARRATION_WORDS words in all; the headline always. Everything else is in the paper.
  const candidates = [n.lead, ...n.stories, ...n.brief.map((b) => ({ title: "", body: b, tone: "" }))];
  const lines = [];
  let used = 0;
  for (const l of candidates) {
    const body = l.body.split(/(?<=[.!?])\s/)[0];
    const count = `${l.title} ${body}`.split(/\s+/).filter(Boolean).length;
    if (lines.length && used + count > NARRATION_WORDS) break;
    lines.push({ ...l, body, cite: body === l.body ? l.cite : null });
    used += count;
  }
  const ending = !!game.ended;
  const narrator = narratorFor(game, entry);
  // Two things the table must hear before next year, whatever the paper leads with: who sits next year out, and a
  // pause that has been called (next year opens with its vote).
  if (!ending) {
    const names = (ps) => listThe(ps.map((p) => p.name));
    const sitting = game.players.filter((p) => !p.out && p.stunned);
    if (sitting.length) lines.push({ title: `Sitting out ${game.year}`, body: `${names(sitting)} ${sitting.length > 1 ? "lose" : "loses"} next year's turn, still recovering from the night.`, tone: "fail" });
    const called = game.vote && !game.vote.result ? game.players.filter((p) => (game.vote.called || []).includes(p.id)) : [];
    if (game.vote && !game.vote.result) lines.push({ title: "A pause is called", body: `${called.length ? `${names(called)} ${called.length > 1 ? "call" : "calls"} for a pause.` : "A pause has been called."} ${game.year} opens with a vote, and the pause starts only if every country votes yes.`, tone: "reinforce" });
  }
  // The page follows the story down: each line, the course note and the button come into view as they appear.
  const follow = (e) => {
    if (e.animationName !== "cx-appear") return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    e.target.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
  };
  return (
    <section className="cx-morning" onAnimationStart={follow}>
      <div className="cx-sun" aria-hidden="true">☀️</div>
      <p className="eyebrow">Morning, {entry.year}</p>
      <h2>Everyone wakes up. The narrator tells what happened in the night.</h2>
      {narrator && <p className="cx-narrator"><Avatar p={narrator} size={22} /> <b>{narrator.leader ? `${narrator.leader} (${narrator.country})` : narrator.country}</b> reads this aloud. The narrator is the lowest-ranked leader who hasn&apos;t read yet.</p>}
      <ol className="cx-narration">
        {lines.map((l, i) => (
          <li key={i} className={`t-${l.tone}`} style={{ animationDelay: `${0.6 + i * 1.8}s` }}>
            {l.title && <><b>{l.title}.</b> </>}{l.body}<Cite c={l.cite} />
          </li>
        ))}
      </ol>
      <CourseNote note={note} style={{ animationDelay: `${0.6 + lines.length * 1.8}s` }} />
      {onDone && <div className="cx-actions" style={{ animationDelay: `${0.6 + lines.length * 1.8 + (note ? 1.2 : 0)}s` }}><button className="cx-btn" onClick={onDone}>{ending ? "How it ends →" : "Read the paper →"}</button></div>}
    </section>
  );
}

function Numbers({ game, entry, colorOf }) {
  const rows = entry.ranks.map((id) => game.players.find((p) => p.id === id));
  return (
    <div className="cx-numbers">
      <p className="cx-kicker">The numbers: how every country&apos;s points changed in {entry.year}</p>
      <div className="cx-table-wrap">
        <table>
          <thead><tr><th>Rank</th><th>Country</th>{BARS.map((b) => <th key={b.key}>{b.short}</th>)}<th>Power</th><th>Bag</th></tr></thead>
          <tbody>
            {rows.map((p, i) => {
              const before = entry.before[p.id];
              const after = entry.after[p.id];
              const move = entry.ranksBefore.indexOf(p.id) - i;
              return (
                <tr key={p.id} className={p.out ? "is-out" : ""} style={{ "--pc": colorOf[p.id] }}>
                  <td>{p.out ? "out" : i + 1} {!p.out && move !== 0 && <span className={`cx-move ${move > 0 ? "up" : "down"}`}>{move > 0 ? `▲${move}` : `▼${-move}`}</span>}</td>
                  <td className="cx-who"><Avatar p={p} size={16} /> {p.country}</td>
                  {BARS.map((b) => {
                    const ch = after[b.key] - before[b.key];
                    return <td key={b.key}>{after[b.key]} {ch !== 0 && <span className={ch > 0 ? "up" : "down"}>{ch > 0 ? "+" : ""}{ch}</span>}</td>;
                  })}
                  <td><b>{entry.power[p.id]}</b></td>
                  <td>{p.bag.white} ○ / {p.bag.black} ●</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="cx-small cx-muted">World AI risk {entry.worldBefore.risk} → {entry.world.risk} · World tension {entry.worldBefore.tension} → {entry.ended?.title === "World war." ? 100 : entry.world.tension}{entry.pause ? ` · Pause: ${entry.pause.years} of ${game.pauseYears || PAUSE_YEARS} years` : ""}</p>
    </div>
  );
}

// The game again, a year at a time: the map as it stood after each year, with that year's headline. The group asked for
// a film of each year; this is the strip it would be cut from.
function Replay({ game }) {
  const [i, setI] = useState(0);
  const years = game.history;
  if (!years.length) return null;
  const h = years[Math.min(i, years.length - 1)];
  const colorOf = colorsFor(game);
  const then = { ...game, world: h.world, players: game.players.map((p) => ({ ...p, out: p.out && p.out.year <= h.year ? p.out : null })) };
  const lead = h.news?.lead;
  return (
    <div className="cx-replay">
      <p className="cx-kicker">The game again, year by year · {h.year} ({i + 1} of {years.length})</p>
      {lead && <p><b>{lead.title}.</b> {lead.body.split(/(?<=[.!?])\s/)[0]}</p>}
      <WorldMap game={then} colorOf={colorOf} plays={h.plays} aiAt={h.aiAt} />
      <div className="cx-actions">
        <button className="cx-btn is-ghost" disabled={i === 0} onClick={() => setI(i - 1)}>← {i > 0 ? years[i - 1].year : "Year before"}</button>
        <button className="cx-btn is-ghost" disabled={i >= years.length - 1} onClick={() => setI(i + 1)}>{i < years.length - 1 ? years[i + 1].year : "Year after"} →</button>
      </div>
    </div>
  );
}

export function Ending({ game, onAgain, onNew, course }) {
  const story = whatHappened(game);
  const asks = questions(game, course || {});
  const standing = game.players.filter((p) => !p.out);
  const everyone = game.ended.kind === "some-win" && game.ended.winners.length === standing.length;
  // The bags and the envelopes, opened: what each country would have drawn, and what it was hiding.
  const pct = (p) => Math.round((100 * p.bag.black) / (p.bag.white + p.bag.black));
  // A country that switched on in the last year is shown with the bag it drew from, before the year's end changed it.
  const drew = Object.fromEntries((game.history.at(-1)?.events || []).filter((e) => e.type === "draw").map((e) => [e.who, e]));
  const bagLine = (p) => {
    const d = drew[p.id];
    if (d) return `drew ${d.safe ? "white" : "black"} from ${d.white} safe and ${d.black} doom, so black ${Math.round((100 * d.black) / (d.white + d.black))} times in 100`;
    return `${p.bag.white} safe, ${p.bag.black} doom, so black ${pct(p)} times in 100`;
  };
  return (
    <div className={`cx-ending is-${game.ended.kind}`}>
      <p className="eyebrow">{everyone ? "Everyone still standing wins" : { "one-wins": "One country wins", "some-win": "Some countries win", "all-lose": "Everyone loses" }[game.ended.kind]}</p>
      <h2>{game.ended.title}</h2>
      <p>{game.ended.text}</p>
      <div className="cx-debrief">
        <p className="cx-kicker">What happened, and why</p>
        {story.map((l, i) => <p key={i}>{l}</p>)}
        <p className="cx-kicker">For the table to argue about</p>
        <ol>{asks.map((a, i) => <li key={i}>{a.text}{a.idea && <> <a href={a.idea.href} target="_blank" rel="noreferrer" className="cx-idea-link">{a.idea.title}</a></>}</li>)}</ol>
      </div>
      {game.ended.winners.length > 0 && <p className="cx-winners">{game.ended.winners.map((id) => { const p = game.players.find((q) => q.id === id); return <span key={id}><Avatar p={p} size={28} /> {p.name}</span>; })}</p>}
      <div className="cx-bags-open">
        <p className="cx-kicker">The bags, opened: had each country switched on superintelligence now</p>
        <ul>{standing.map((p) => <li key={p.id}><Avatar p={p} size={18} /> <b>{p.name}</b>: {bagLine(p)}{p.hidden ? `, and ${p.hidden} AI hidden in a sealed envelope` : ""}.</li>)}</ul>
      </div>
      <Replay game={game} />
      <div className="cx-next">
        <p className="cx-kicker">Where to go next</p>
        <ul>{NEXT.map((n) => <li key={n.href}><a href={n.href}>{n.title}</a>: {n.note}.</li>)}</ul>
      </div>
      {onAgain && (
        <div className="cx-actions">
          <button className="cx-btn" onClick={onAgain}>Play again, same countries</button>
          <button className="cx-btn is-ghost" onClick={onNew}>New game</button>
        </div>
      )}
    </div>
  );
}

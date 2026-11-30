"use client";

import { useEffect, useRef, useState } from "react";
import {
  CAMPAIGN_COST, CN_LABS, DC_PRICE, GATE_BLACK, GOALS, INSPECT_COST, LABS, OPS, RACE_CARDS, RING_NAMES, SCORE, SECRET_GAIN,
  SIZES, SYSTEMS, TAKEOVER, TREATY_CAP, TREATY_CLAUSES, TREATY_ROUNDS, US_LABS, WAR, WILDS, EFFECTS, recordHref, spaceType,
  AI_INNER, AI_MIDDLE, COURSE, TABLE_RULES, longDate, possessive, capFirst, DECOUPLE_COST, theName, seatKind,
} from "./data.mjs";
import { NEXT, questions, treatyStory, whatHappened } from "./debrief.mjs";
import { cardOf, dcPrice, goalMet, marketOpen, rulesOf, finishedKeys, gateCost, key, legal, marketPrice, newGame, odds, ownedKeys, play, ringWord, safetyCost, where } from "./engine.mjs";

const andList = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const pct = (pl) => `${Math.round(100 * odds(pl))}%`;
const has = (acts, type, extra = {}) => acts.some((a) => a.type === type && Object.keys(extra).every((k) => a[k] === extra[k]));

// ---- The class screen: what everyone may see, sent to /remix/bmfafm/screen in another window of this browser -------

export const CHANNEL = "race-world-stage";

// Everything but the secrets: no private goals, no hidden stockpiles or secret builds, no autocracy's vote before the
// reveal. When the game is over the envelopes are open, so the goals go up on the screen too.
export function publicView(g) {
  if (!g) return null;
  const over = !!g.ended;
  return {
    ...g,
    seats: g.seats.map((s) => (over ? s : { ...s, goal: null })),
    players: g.players.map((pl) => ({ ...pl, hidden: 0, cheated: over ? pl.cheated : false, secretBuilds: over ? pl.secretBuilds : 0 })),
    secretThisRound: 0, usedSecret: false,
    vote: g.vote && { ...g.vote, votes: g.vote.done ? g.vote.votes : g.vote.votes.map((v, i) => (g.seats[i].system === "democratic" ? v : null)) },
    brief: { ...g.brief, covered: true },
    history: over ? g.history : (g.history || []).filter((h) => h.type !== "secret"),
  };
}

function publish(g) {
  try {
    const view = publicView(g);
    localStorage.setItem(CHANNEL, JSON.stringify(view));
    const bc = new BroadcastChannel(CHANNEL);
    bc.postMessage(view);
    bc.close();
  } catch {}
}

// ---- How to play: above the setup, and behind a Rules button once the game is on ------------------------------

export function HowTo() {
  // Each step shows its bold first phrase; the rest of it is one click away.
  const steps = [
    ["Pick your labs and read your brief.", <>Pass the laptop round. Each player reads who they are, their power, and a private goal they keep to themselves.</>],
    ["On your turn, roll two dice and move", <>round your ring. Pass the gate to collect income, then pay compute to step inward. Stop on a data centre to contract its compute, an incident to draw a real breakdown, a summit to call a treaty vote.</>],
    ["Spend:", <>buy compute, buy safety (a white token in your bag), use your power, send a covert op, turn over a wildcard. Then end your turn.</>],
    ["The doom track rises every round", <>and with every black token. At {TAKEOVER} the AI takes over. Covert ops raise world tension; at {WAR}, world war. Either way, everyone loses.</>],
    ["The treaty", <>can be voted on at a summit from round {TABLE_RULES[5].treatyFrom} ({TABLE_RULES[3].treatyFrom} with three players), and needs every vote. It caps compute at {TREATY_CAP}, stops the clock and makes safety cheap; if it holds {TABLE_RULES[5].treatyRounds} rounds ({TABLE_RULES[3].treatyRounds} with three players), everyone shares the win. But anyone can build in secret, and anyone can break it by stepping inward.</>],
  ];
  return (
    <section className="rx-howto">
      <h2>How to play (3 to 5 players, one laptop, 25 to 35 minutes)</h2>
      <ol>
        {steps.map(([head, rest]) => (
          <li key={head}><details><summary><b>{head}</b> <span className="rx-more">more</span></summary> {rest}</details></li>
        ))}
      </ol>
    </section>
  );
}

// ---- Setting up the table -------------------------------------------------------------------------------------

function Setup({ onStart }) {
  const [count, setCount] = useState(5);
  const [labA, setLabA] = useState("openai");
  const [labB, setLabB] = useState("anthropic");
  const [cnLab, setCnLab] = useState("deepseek");
  const usLabs = count === 5 ? [labA, labB] : [labA];
  const clash = count === 5 && labA === labB;
  const seats = ["United States", "China", ...usLabs.map((id) => LABS[id].name), ...(count >= 4 ? [LABS[cnLab].name] : [])];
  return (
    <div className="rx-setup rx-card">
      <p className="rx-label">Set up the table</p>
      <h3>Who is playing?</h3>
      <div className="rx-row">
        {[3, 4, 5].map((n) => <button type="button" key={n} className={count === n ? "rx-primary" : ""} onClick={() => setCount(n)}>{n} players</button>)}
      </div>
      <div className="rx-pick">
        <label>A US lab
          <select value={labA} onChange={(e) => setLabA(e.target.value)}>{US_LABS.map((id) => <option key={id} value={id}>{LABS[id].name}</option>)}</select>
        </label>
        {count === 5 && (
          <label>A second US lab
            <select value={labB} onChange={(e) => setLabB(e.target.value)}>{US_LABS.map((id) => <option key={id} value={id}>{LABS[id].name}</option>)}</select>
          </label>
        )}
        {count >= 4 && (
          <label>A Chinese lab
            <select value={cnLab} onChange={(e) => setCnLab(e.target.value)}>{CN_LABS.map((id) => <option key={id} value={id}>{LABS[id].name}</option>)}</select>
          </label>
        )}
      </div>
      <p>At the table: {seats.join(", ")}.</p>
      <p className="rx-length">About 25 to 35 minutes; longer if the table talks. Short of time? Press Last round during play.</p>
      {clash && <p className="rx-flag">Pick two different US labs.</p>}
      <button type="button" className="rx-primary" disabled={clash} onClick={() => onStart({ count, labs: usLabs, cnLab })}>Deal the briefs</button>
    </div>
  );
}

// ---- The board ---------------------------------------------------------------------------------------------

const C = 280;
const RADII = [[252, 206], [200, 154], [148, 102]];
const xy = (r, a) => [Math.round((C + r * Math.cos(a)) * 100) / 100, Math.round((C + r * Math.sin(a)) * 100) / 100];
const pt = (r, a) => xy(r, a).map((v) => v.toFixed(2)).join(",");
const angle = (ring, i) => -Math.PI / 2 + (i * 2 * Math.PI) / SIZES[ring];
const TILE = { gate: ["#e2b44a", "#a77b22"], summit: ["#6f9a48", "#4a6d2c"], incident: ["#c0582f", "#8a3a1c"], dc: ["#8e9ca3", "#5f6c73"] };

function Pawn({ x, y, color, active }) {
  return (
    <g>
      {active && <circle cx={x} cy={y + 1} r="12.5" fill="none" stroke="#ffe08a" strokeWidth="2.5" />}
      <ellipse cx={x} cy={y + 7} rx="8" ry="3" fill="rgba(0,0,0,.35)" />
      <path d={`M${x - 7},${y + 6} Q${x},${y - 14} ${x + 7},${y + 6} Z`} fill={color} stroke="#2a1a0e" strokeWidth="1.2" />
      <circle cx={x} cy={y - 6} r="4.6" fill={color} stroke="#2a1a0e" strokeWidth="1.2" />
      <circle cx={x - 1.5} cy={y - 7.5} r="1.6" fill="rgba(255,255,255,.55)" />
    </g>
  );
}

export function Board({ g }) {
  const pawnsAt = {};
  g.players.forEach((pl, p) => { if (pl.ring < 3) (pawnsAt[key(pl.ring, pl.pos)] ||= []).push(p); });
  const hot = g.tension / WAR;
  return (
    <svg className="rx-board" viewBox="0 0 560 560" role="img" aria-label="The board: three rings of tiles around the centre, inside a frame that reddens as world tension rises">
      <circle cx={C} cy={C} r="276" fill="#6b3f1d" />
      <circle cx={C} cy={C} r="270" fill="#8a5a2b" stroke="#4a2a10" strokeWidth="2" />
      <circle cx={C} cy={C} r="273" fill="none" stroke="#d8432c" strokeOpacity={hot} strokeWidth="6" className={hot >= 0.7 ? "rx-hot" : ""} />
      <circle cx={C} cy={C} r="259" fill={g.treaty ? "#dfe8c4" : "#ead7a8"} stroke="#4a2a10" strokeWidth="1.5" />
      {RADII.map(([ro, ri], ring) => Array.from({ length: SIZES[ring] }, (_, i) => {
        const step = (2 * Math.PI) / SIZES[ring], gap = 0.045, mid = angle(ring, i);
        const a0 = mid - step / 2 + gap / 2, a1 = mid + step / 2 - gap / 2;
        const type = spaceType(ring, i), k = key(ring, i), owner = g.owners[k];
        const [light, dark] = TILE[type];
        const tile = `M${pt(ro, a0)}A${ro},${ro} 0 0 1 ${pt(ro, a1)}L${pt(ri, a1)}A${ri},${ri} 0 0 0 ${pt(ri, a0)}Z`;
        const inner = `M${pt(ro - 4, a0 + 0.01)}A${ro - 4},${ro - 4} 0 0 1 ${pt(ro - 4, a1 - 0.01)}L${pt(ri + 5, a1 - 0.01)}A${ri + 5},${ri + 5} 0 0 0 ${pt(ri + 5, a0 + 0.01)}Z`;
        const [tx, ty] = xy(ro - 11, mid);
        const site = g.world.sites[k];
        const label = type === "dc" ? `${site.title}${owner !== undefined ? `, contracted to ${g.seats[owner].name}${g.building[k] !== undefined ? " (building site)" : g.dark[k] ? " (dark)" : ""}` : `, on offer at ${DC_PRICE[ring]} capital`}` : { gate: "Gate", summit: "Summit", incident: "Incident" }[type];
        return (
          <g key={k}>
            <title>{label}</title>
            <path d={tile} fill={dark} stroke="#4a2a10" strokeWidth="1" />
            <path d={inner} fill={type === "dc" && site.contested ? "#b9a48a" : light} />
            {type === "dc" && (
              <g opacity={g.dark[k] ? 0.45 : 1}>
                <circle cx={tx} cy={ty} r="9.5" fill={owner !== undefined ? g.seats[owner].color : "#f6ead0"} stroke="#4a2a10" strokeWidth="1.2" strokeDasharray={g.building[k] !== undefined ? "3 2" : undefined} />
                <text x={tx} y={ty + 4} textAnchor="middle" className="rx-chip" fill={owner !== undefined ? "#fff8e8" : "#3b2a1a"}>{owner !== undefined ? (g.dark[k] ? "×" : g.building[k] !== undefined ? "…" : g.seats[owner].short.slice(0, 2)) : DC_PRICE[ring]}</text>
              </g>
            )}
            {type === "incident" && <text x={tx} y={ty + 5} textAnchor="middle" className="rx-glyph">!</text>}
            {type === "summit" && <path d={`M${tx - 4},${ty + 8} V${ty - 8} L${tx + 7},${ty - 4} L${tx - 4},${ty}`} fill="#f6ead0" stroke="#2a1a0e" strokeWidth="1.2" strokeLinejoin="round" />}
            {type === "gate" && <path d={`M${tx - 7},${ty - 4} L${tx + 7},${ty - 4} L${tx},${ty + 6} Z`} fill="#4a2a10" />}
          </g>
        );
      }))}
      <circle cx={C} cy={C} r="94" fill="#4a2a10" />
      <circle cx={C} cy={C} r="89" fill="#1e1814" stroke="#c9a24a" strokeWidth="2.5" />
      {Array.from({ length: TAKEOVER }, (_, i) => {
        const [x, y] = xy(76, -Math.PI / 2 + (i * 2 * Math.PI) / TAKEOVER);
        return <circle key={i} cx={x} cy={y} r="5" fill={i < g.doom ? "#d8432c" : "#2e2620"} stroke={i < g.doom ? "#ff9a7a" : "#6b5a48"} strokeWidth="1.2" />;
      })}
      <text x={C} y={C - 12} textAnchor="middle" className="rx-center">Superintelligence</text>
      <text x={C} y={C + 8} textAnchor="middle" className="rx-doom">Doom {g.doom} of {TAKEOVER}</text>
      <text x={C} y={C + 26} textAnchor="middle" className="rx-tension">Tension {g.tension} of {WAR}</text>
      {(() => {
        const [x, y] = xy(RADII[g.ai.ring][0] - 11, angle(g.ai.ring, g.ai.pos));
        const hex = Array.from({ length: 6 }, (_, i) => xy(12, Math.PI / 6 + (i * Math.PI) / 3).map((v, j) => (v - C + (j ? y : x)).toFixed(1)).join(",")).join(" ");
        return <g aria-label="The AI"><polygon points={hex} fill="#111" stroke="#d8432c" strokeWidth="2" /><circle cx={x} cy={y} r="3.5" fill="#ff5a3c" /></g>;
      })()}
      {Object.entries(pawnsAt).map(([k, ps]) => {
        const [ring, pos] = k.split("-").map(Number), [, ri] = RADII[ring], rm = ri + 15;
        return ps.map((p, j) => {
          const [x, y] = xy(rm, angle(ring, pos) + ((j - (ps.length - 1) / 2) * 16) / rm);
          return <Pawn key={p} x={x} y={y} color={g.seats[p].color} active={p === g.turn && !g.ended && g.phase !== "brief"} />;
        });
      })}
      {(() => {
        // Whoever has reached the centre stands in it, under the tracks' numbers.
        const ps = g.players.map((pl, p) => (pl.ring >= 3 ? p : null)).filter((p) => p !== null);
        return ps.map((p, j) => (
          <g key={`c${p}`}>
            <title>{`${g.seats[p].name}, at the centre`}</title>
            <circle cx={C + (j - (ps.length - 1) / 2) * 22} cy={C + 50} r="12" fill="#f6ead0" opacity="0.9" />
            <Pawn x={C + (j - (ps.length - 1) / 2) * 22} y={C + 52} color={g.seats[p].color} active={false} />
          </g>
        ));
      })()}
    </svg>
  );
}

export function DoomTrail({ g }) {
  if (!g.doomTrail.length) return null;
  return (
    <div className="rx-trail" aria-live="polite">
      <p className="rx-label">What raised the doom track</p>
      <ul>{g.doomTrail.slice(0, 4).map((d, i) => <li key={`${d.doom}-${i}`} className={i === 0 ? "rx-new" : ""}>Round {d.round}: +{d.n} {d.why} (now {d.doom})</li>)}</ul>
    </div>
  );
}

export function Track({ label, value, max, tone, note }) {
  return (
    <div className={`rx-track rx-t-${tone}`}>
      <span className="rx-track-label">{label}</span>
      <span className="rx-cells" aria-label={`${label}: ${value} of ${max}`}>{Array.from({ length: max }, (_, i) => <i key={i} className={i < value ? "on" : ""} />)}</span>
      <span className="rx-track-note">{note}</span>
    </div>
  );
}

function Bag({ white, black }) {
  return (
    <div className="rx-bag" aria-label={`${white} white, ${black} black`}>
      {Array.from({ length: white }, (_, i) => <span key={`w${i}`} className="rx-tok rx-white" />)}
      {Array.from({ length: black }, (_, i) => <span key={`b${i}`} className="rx-tok rx-black" />)}
    </div>
  );
}

// A reading or idea from the course, where a move makes its point.
function Course({ g, id }) {
  const c = g.world.course?.[id];
  if (!c) return null;
  return <p className="rx-course"><span>From the course</span> <a href={c.href} target="_blank" rel="noreferrer">{c.title}</a>{c.text ? `: ${c.text}` : ""}</p>;
}

// One of the class's own cards from September 28.
function ClassCard({ g, where }) {
  const text = g.world.classCards?.[where];
  return text ? <p className="rx-classcard"><span>Your card</span> <a href="/database/card-index" target="_blank" rel="noreferrer">“{text}”</a></p> : null;
}

// ---- Screens that are passed round the table ----------------------------------------------------------------

function Brief({ g, act }) {
  const p = g.brief.i, s = g.seats[p], pl = g.players[p];
  const top = useRef(null);
  // each brief opens at the top of the window, so its Hide button is in view without scrolling
  useEffect(() => { top.current?.scrollIntoView({ block: "start", behavior: "smooth" }); }, [p, g.brief.covered]);
  if (g.brief.covered) {
    return (
      <div ref={top} className="rx-card rx-cover k-wild">
        <p className="rx-label">Briefs · {p + 1} of {g.seats.length}</p>
        <h3>Pass the laptop to {theName(s)}</h3>
        <p>The others look away: your private goal is yours alone.</p>
        <button type="button" className="rx-primary" onClick={() => act({ type: "brief" })}>I&apos;m {theName(s)}: show my brief</button>
      </div>
    );
  }
  const goal = GOALS[s.goal];
  return (
    <div ref={top} className="rx-card rx-brief-card" style={{ "--pc": s.color }}>
      <div className="rx-brief-top"><p className="rx-label">Your brief · {seatKind(s, SYSTEMS)}</p><button type="button" className="rx-primary" onClick={() => act({ type: "brief" })}>Hide it and pass on</button></div>
      <h3><span className="rx-dot" />{s.name}</h3>
      <p>{s.brief}</p>
      <p><b>You start with</b> {pl.compute} compute, {pl.capital} capital and a bag of {pl.white} white and {pl.black} black ({pct(pl)} safe).</p>
      <p><b>Your power.</b> {s.powerText}</p>
      <p><b>Your system.</b> {SYSTEMS[s.system].text}</p>
      <div className="rx-goal"><p className="rx-label">Private goal · keep it to yourself</p><p><b>{goal.title}.</b> {goal.text} (+{SCORE.goal} if the world survives)</p></div>
      <p><a href={recordHref(s.record)} target="_blank" rel="noreferrer">{s.name} in the database</a></p>
      <button type="button" className="rx-primary" onClick={() => act({ type: "brief" })}>Hide it and pass on</button>
    </div>
  );
}

function Vote({ g, act }) {
  const v = g.vote, N = g.seats.length;
  const publicVotes = v.votes.map((x, i) => i).filter((i) => g.seats[i].system === "democratic");
  if (!v.done) {
    const who = g.seats[v.i];
    if (v.covered) {
      return (
        <div className="rx-card rx-cover k-wild">
          <p className="rx-label">Summit · vote {v.i + 1} of {N}</p>
          <h3>Pass the laptop to {theName(who)}</h3>
          <p>The others look away. An autocracy&apos;s vote stays secret until all are in; a democracy&apos;s is shown the moment it is cast.</p>
          {publicVotes.length > 0 && <p className="rx-public">Public so far: {publicVotes.map((i) => `${g.seats[i].name} ${v.votes[i] ? "yes" : "no"}`).join(" · ")}</p>}
          <button type="button" className="rx-primary" onClick={() => act({ type: "reveal" })}>I&apos;m {theName(who)}: show my vote</button>
        </div>
      );
    }
    return (
      <div className="rx-card k-wild">
        <p className="rx-label">Summit · {who.name} votes</p>
        <h3>Sign the pause treaty?</h3>
        <p>It starts only if all {N} vote yes. While it holds:</p>
        <ul className="rx-clauses">{TREATY_CLAUSES.map((c) => <li key={c.text}>{c.text} <a href={recordHref(c.record)} target="_blank" rel="noreferrer">After {c.after}.</a></li>)}</ul>
        <p>The doom track stops rising on its own each round; black tokens, and whatever happens in the night, still raise it. If the treaty is still in force at the end of the {["first", "second", "third", "fourth", "fifth"][rulesOf(g).treatyRounds - 1]} round after signing, everyone shares the win. Anyone may break it by stepping inward, and every hidden stockpile comes out when they do.</p>
        <Course g={g} id="treaty" />
        <div className="rx-row">
          <button type="button" className="rx-yes" onClick={() => act({ type: "vote", yes: true })}>Vote yes</button>
          <button type="button" onClick={() => act({ type: "vote", yes: false })}>Vote no</button>
        </div>
      </div>
    );
  }
  const yes = v.votes.every(Boolean);
  return (
    <div className="rx-card k-wild">
      <p className="rx-label">Summit · the votes are in</p>
      <h3>{yes ? "Everyone voted yes" : `${v.votes.filter((x) => !x).length} voted no`}</h3>
      <ul className="rx-votes">{g.seats.map((x, i) => <li key={x.key} style={{ "--pc": x.color }} className={v.votes[i] ? "rx-vy" : "rx-vn"}><span className="rx-dot" />{x.name}: {v.votes[i] ? "yes" : "no"}</li>)}</ul>
      <button type="button" className="rx-primary" onClick={() => act({ type: "voteDone" })}>{yes ? "Sign the treaty" : "No treaty: carry on"}</button>
    </div>
  );
}

// Private moves: the player at the laptop turns it away from the others.
function Private({ g, act, acts }) {
  const [open, setOpen] = useState(false);
  const p = g.turn, pl = g.players[p], s = g.seats[p], goal = GOALS[s.goal];
  if (!open) {
    return <button type="button" className="rx-private-open" onClick={() => setOpen(true)}>Private: your goal and how you stand{g.treaty ? ", and secret moves" : ""} (turn the laptop away)</button>;
  }
  return (
    <div className="rx-card rx-private">
      <p className="rx-label">Private · {s.name} only</p>
      <p><b>{goal.title}.</b> {goal.text}</p>
      <p className={goalMet(g, p) ? "rx-met" : "rx-unmet"}>{goalMet(g, p) ? "As things stand, you have it. Keep it to the end." : "As things stand, not yet."} (+{SCORE.goal} if the world survives)</p>
      {g.treaty && (
        <>
          <p>Hidden compute: <b>{pl.hidden}</b>. It doesn&apos;t count toward the cap, and it is yours the moment the treaty breaks. If the treaty holds and the inspectors never find it, each build still hidden at the end is worth +{SCORE.stash} point (up to +{SCORE.stashMax}). But when the treaty ends, a last inspection finds each hidden stockpile on a roll of 1 or 2.</p>
          {has(acts, "secret")
            ? <button type="button" onClick={() => act({ type: "secret" })}>Build in secret: +{SECRET_GAIN} hidden compute (tonight the doom track rises {rulesOf(g).secretDoom || 1}, with no name on it)</button>
            : <p className="rx-muted">{g.usedSecret ? "You have built in secret this turn." : ""}</p>}
        </>
      )}
      <button type="button" className="rx-primary" onClick={() => setOpen(false)}>Hide</button>
    </div>
  );
}

function Site({ g, k }) {
  const site = g.world.sites[k];
  if (!site) return null;
  const owner = g.owners[k];
  return (
    <div className="rx-site">
      <p className="rx-label">You are at</p>
      <p><a href={site.href} target="_blank" rel="noreferrer"><b>{site.title}</b></a>{site.id ? `: ${site.description}` : ""}</p>
      {["powered by", "cooled by", "needs"].map((rel) => {
        const ns = site.needs.filter((n) => (n.rel || "powered by") === rel);
        return ns.length > 0 && <p key={rel}>{rel[0].toUpperCase() + rel.slice(1)} {ns.map((n, i) => <span key={n.id}>{i ? ", " : ""}<a href={n.href} target="_blank" rel="noreferrer">{n.title.toLowerCase()}</a></span>)}.</p>;
      })}
      {site.contested && <p>A town is already fighting it ({site.contestedBy.map((c, i) => <span key={c.id}>{i ? ", " : ""}<a href={c.href} target="_blank" rel="noreferrer">{c.title}</a></span>)}): backing the campaign here is free.</p>}
      {(g.world.couplings[k] || []).length > 0 && <><p>Coupled to {g.world.couplings[k].map((x) => g.world.sites[x].title).join(", ")} (connected in the database): a failure in one runs to the others{g.decoupled?.[k] ? ", but this site has been decoupled" : ""}.</p></>}
      {owner !== undefined && <p>Contracted to {g.seats[owner].name}{g.building[k] !== undefined ? ", still a building site" : g.dark[k] ? ", dark" : ""}.</p>}
    </div>
  );
}

function Controls({ g, act }) {
  const acts = legal(g);
  const p = g.turn, pl = g.players[p], s = g.seats[p];
  const others = g.seats.map((x, i) => i).filter((i) => i !== p);
  const [target, setTarget] = useState(others[0]);
  const [opSel, setOpSel] = useState(null);
  const t = others.includes(target) ? target : others[0];

  if (g.ended) return <Ending g={g} act={act} />;
  if (g.phase === "brief") return <div className="rx-controls"><Brief g={g} act={act} /></div>;

  const card = g.queue[0];
  const here = pl.ring < 3 ? key(pl.ring, pl.pos) : null;
  const acting = !card && !g.vote && !g.campaign && g.phase === "act";
  return (
    <div className="rx-controls">
      <div className="rx-head" style={{ "--pc": s.color }}>
        <div>
          <p className="rx-turn"><span className="rx-dot" />Round {g.round} · {s.name}{g.roll ? ` rolled ${g.roll}` : ""}</p>
          <p className="rx-status">{pl.compute} compute · {pl.capital} capital · bag {pl.white} white, {pl.black} black ({pct(pl)} safe) · {where(g, p)}</p>
        </div>
        {acting && <button type="button" className="rx-primary" onClick={() => act({ type: "end" })}>End turn</button>}
      </div>
      {g.treaty && <p className="rx-treaty">Pause treaty in force · {g.treaty.rounds} of {rulesOf(g).treatyRounds} rounds held</p>}
      {g.lastRound != null && <p className="rx-treaty">Time is called: round {g.lastRound} is the last.</p>}

      {card && (() => {
        const c = cardOf(g, card), eff = c.effect;
        return (
          <div className="rx-card">
            <p className="rx-label">Incident for {g.seats[card.p].name}{c.date ? ` · ${longDate(c.date)}` : ""}</p>
            <h3>{c.title}</h3>
            {c.where && <p className="rx-muted">{c.where} · <a href={c.href} target="_blank" rel="noreferrer">what happened</a></p>}
            <p><b>{RACE_CARDS[eff] ? "" : `${EFFECTS[eff].label}. `}</b>{RACE_CARDS[eff] ? c.text : eff === "leak" && g.seats[card.p].role === "cn" ? EFFECTS.leak.china : EFFECTS[eff].text}</p>
            {(eff === "ai" || eff === "deal") && <ClassCard g={g} where="incident" />}
            {eff === "deal"
              ? <div className="rx-row"><button type="button" onClick={() => act({ type: "card", accept: true })}>Take the deal</button><button type="button" onClick={() => act({ type: "card", accept: false })}>Refuse</button></div>
              : <button type="button" onClick={() => act({ type: "card", accept: false })}>OK</button>}
          </div>
        );
      })()}

      {!card && g.vote && <Vote g={g} act={act} />}

      {!card && !g.vote && g.campaign && (() => {
        const site = g.world.sites[g.campaign], owner = g.owners[g.campaign], cost = site.contested ? 0 : CAMPAIGN_COST;
        return (
          <div className="rx-card">
            <p className="rx-label">A building site</p>
            <h3>Back the town against {site.title}?</h3>
            <p>{g.seats[owner].name} is still building here. If you back the local campaign ({cost ? `${cost} capital` : "free: the town is already fighting it"}), public support wins: the build stops, the land goes back on sale, and {g.seats[owner].name} gets half its money back.</p>
            <div className="rx-row">
              <button type="button" disabled={!has(acts, "campaign", { back: true })} onClick={() => act({ type: "campaign", back: true })}>Back the campaign</button>
              <button type="button" onClick={() => act({ type: "campaign", back: false })}>Leave it</button>
            </div>
          </div>
        );
      })()}

      {!card && !g.vote && !g.campaign && g.phase === "roll" && <button type="button" className="rx-primary" onClick={() => act({ type: "roll" })}>Roll the dice</button>}

      {!card && !g.vote && !g.campaign && g.phase === "gate" && (
        <div className="rx-card">
          <p className="rx-label">At the gate</p>
          <h3>{pl.ring === 2 ? "Enter superintelligence?" : "Step inward?"}</h3>
          <p>{g.treaty ? "Everyone who passes a gate under the treaty sees this card. " : ""}Costs {gateCost(g, p)} compute{GATE_BLACK[pl.ring] ? ` and adds ${GATE_BLACK[pl.ring]} black to your bag (the doom track rises ${GATE_BLACK[pl.ring]} with it)` : `, then you draw from your bag (${pct(pl)} safe)`}.{g.treaty ? " This breaks the treaty, and every hidden stockpile comes out (any you hold counts toward the cost)." : ""}</p>
          <div className="rx-row">
            <button type="button" className="rx-primary" onClick={() => { if (has(acts, "step")) act({ type: "step" }); }} title={has(acts, "step") ? undefined : "Not enough compute"}>{pl.ring === 2 ? "Enter the centre" : "Step inward"}</button>
            <button type="button" onClick={() => act({ type: "stay" })}>{g.remaining ? `Keep moving (${g.remaining})` : "Stay"}</button>
          </div>
          {pl.ring === 2 && <><Course g={g} id="center" /><ClassCard g={g} where="center" /></>}
        </div>
      )}

      {!card && !g.vote && !g.campaign && g.phase === "act" && (
        <>
          {here && spaceType(pl.ring, pl.pos) === "dc" && <Site g={g} k={here} />}
          <div className="rx-actions">
            {has(acts, "buy") && <button type="button" onClick={() => act({ type: "buy" })}>{g.world.sites[here]?.id ? "Contract the compute here" : "Buy this land"} ({dcPrice(g, p, pl.ring)} capital)</button>}
            <button type="button" disabled={!has(acts, "compute")} onClick={() => act({ type: "compute" })}>Buy compute ({marketPrice(g, p)} capital){marketOpen(g, p) ? "" : (() => { const b = g.blocks.find((x) => x.target === p); return b?.kind === "export" ? `: shut out by export controls until ${b.until === p ? "your" : `${g.seats[b.until].name}'s`} next turn` : ": shut out of the market until your next turn"; })()}</button>
            <button type="button" disabled={!has(acts, "safety")} onClick={() => act({ type: "safety" })}>Safety: 1 white ({safetyCost(g)} compute)</button>
          </div>

          {(() => {
            // Perrow, as a move: decouple any coupled site you hold, wherever you stand
            const mine = ownedKeys(g, p).filter((x) => (g.world.couplings[x] || []).length);
            if (!mine.length) return null;
            return (
              <div className="rx-decouple">
                <p className="rx-label">Your coupled sites</p>
                {mine.map((x) => g.decoupled?.[x]
                  ? <p key={x}>{g.world.sites[x].title}: decoupled. A failure there, or at the sites coupled to it, stops there.</p>
                  : <button key={x} type="button" disabled={!has(acts, "decouple", { k: x })} onClick={() => act({ type: "decouple", k: x })}>Decouple {g.world.sites[x].title} ({DECOUPLE_COST} capital): a failure stops there instead of running along the couplings</button>)}
                <Course g={g} id="coupling" />
              </div>
            );
          })()}

          <div className="rx-target">
            <label>Target
              <select value={t} onChange={(e) => setTarget(Number(e.target.value))}>{others.map((i) => <option key={i} value={i}>{g.seats[i].name}</option>)}</select>
            </label>
            <div className="rx-actions">
              {s.power === "export" && <button type="button" disabled={!has(acts, "power", { t })} onClick={() => act({ type: "power", t })}>Export controls</button>}
              {s.power === "espionage" && <button type="button" disabled={!has(acts, "power", { t })} onClick={() => act({ type: "power", t })}>Espionage</button>}
              {has(acts, "regulate", { t }) && <button type="button" onClick={() => act({ type: "regulate", t })}>Regulate (once a game)</button>}
              {g.treaty && <button type="button" disabled={!has(acts, "inspect", { t })} onClick={() => act({ type: "inspect", t })}>Send inspectors ({INSPECT_COST} capital)</button>}
            </div>
            {g.lastInspect && <p className={`rx-oproll ${g.lastInspect.result === "caught" ? "ok" : "no"}`}>Inspectors at {g.seats[g.lastInspect.t].name}: {{ caught: "caught building in secret", clean: "nothing found", refused: "turned away at the door" }[g.lastInspect.result]}.</p>}
          </div>

          <div className="rx-hand">
            <p className="rx-label k-attack">Covert ops · one a turn, on {g.seats[t].name} · tension {g.tension} / {WAR}</p>
            <div className="rx-oprow">
              {Object.entries(OPS).map(([id, op]) => (
                <button type="button" key={id} className={`rx-opline k-attack${opSel === id ? " on" : ""}${has(acts, "op", { id, t }) ? "" : " off"}`} aria-pressed={opSel === id} onClick={() => setOpSel(opSel === id ? null : id)}>
                  {op.title} <span className="rx-cost">{op.cost} cap · +{op.tension}</span>
                </button>
              ))}
            </div>
            {opSel && (
              <div className="rx-opdetail">
                <p>{OPS[opSel].text}</p>
                <button type="button" disabled={!has(acts, "op", { id: opSel, t })} onClick={() => { act({ type: "op", id: opSel, t }); setOpSel(null); }}>Send against {g.seats[t].name}</button>
              </div>
            )}
            {g.lastOp && <p className={`rx-oproll ${g.lastOp.works ? "ok" : "no"}`}>{OPS[g.lastOp.id].title}: rolled {g.lastOp.roll}{g.lastOp.bonus ? ` + ${g.lastOp.bonus}` : ""}, {g.lastOp.works ? "it worked" : "it failed"}.</p>}
          </div>

          <div className="rx-hand">
            <p className="rx-label k-wild">Wildcards · face down · half good, half bad · one a turn</p>
            {g.lastWild && g.lastWild.p === p && (() => { const w = WILDS.find((x) => x.id === g.lastWild.id); return (
              <div className={`rx-op rx-turned k-wild ${w.good ? "good" : "bad"}`}><span className="rx-cost">{w.good ? "Good news" : "Bad news"}</span><b>{w.title}</b><span>{w.text}</span></div>
            ); })()}
            {pl.wilds.length ? (
              <div className="rx-cards rx-facedown">
                {pl.wilds.map((id, i) => (
                  <button type="button" key={`${id}-${i}`} className="rx-op rx-back k-wild" disabled={!has(acts, "wild", { i })} onClick={() => act({ type: "wild", i })} aria-label={`Turn over face-down wildcard ${i + 1}`}><b>?</b><span>Wildcard</span></button>
                ))}
              </div>
            ) : <p className="rx-muted">No wildcards left. Step inward to be dealt three more.</p>}
          </div>

          <Private key={`${g.round}-${p}`} g={g} act={act} acts={acts} />
        </>
      )}
    </div>
  );
}

export const HEADS = { win: (g) => `${capFirst(theName(g.seats[g.ended.winner]) ?? "")} wins everything`, doom: () => "Everyone loses: the draw was black", takeover: () => "The AI takes over", war: () => "World war", shared: () => "Everyone shares the win", time: () => "Time is called" };

// The talk after the game: what happened and why, questions tied to the course, and where to go next.
export function Debrief({ g }) {
  const qs = questions(g);
  return (
    <div className="rx-debrief">
      <p className="rx-label">What happened, and why</p>
      <p>{whatHappened(g).join(" ")}</p>
      {qs.length > 0 && (
        <>
          <p className="rx-label">Talk about it</p>
          <ol className="rx-questions">{qs.map((x) => <li key={x.href + x.q.slice(0, 20)}>{x.q} <a href={x.href} target="_blank" rel="noreferrer">Read it</a></li>)}</ol>
        </>
      )}
      <p className="rx-label rx-next-label">Where to go next</p>
      <p className="rx-next">{NEXT.map((x, i) => <span key={x.href}>{i ? " · " : ""}<a href={x.href}>{x.title}</a></span>)}</p>
    </div>
  );
}

function Ending({ g, act }) {
  const { kind, scores, near } = g.ended;
  const survived = kind === "win" || kind === "shared";
  const ranked = [...scores].sort((a, b) => b.total - a.total);
  const story = treatyStory(g);
  return (
    <div className="rx-controls">
      <p className="rx-turn">Game over · round {g.ended.round ?? g.round}{kind === "time" ? " · time called" : ""}</p>
      <h2>{HEADS[kind](g)}</h2>
      {!survived && kind !== "doom" && near && <p>Closest to the centre: <b>{theName(g.seats[near.p])}</b>, on the {ringWord(near.ring)}{near.ring === 2 ? (near.short ? `, ${near.short} compute short of a sprint to the centre` : ", with the compute to sprint to the centre") : ""}, with a bag {Math.round(100 * near.odds)}% safe.</p>}
      <Debrief g={g} />
      {story.length > 0 && (
        <div className="rx-story-list">
          <p className="rx-label">{(g.history || []).some((x) => ["summit", "signed", "secret", "inspect", "broke", "lastcheck"].includes(x.type)) && !(g.history || []).some((x) => x.type === "decouple") ? "The treaty, in order" : "What happened, in order"}</p>
          <ol>{story.map((line, i) => <li key={i}>{line}</li>)}</ol>
        </div>
      )}
      <div className="rx-envelopes">
        <p className="rx-label">The envelopes, opened</p>
        {ranked.map((score) => {
          const { p, base, stash, goal, met, total, builds, caught } = score;
          const G = GOALS[g.seats[p].goal];
          return (
            <div key={p} className="rx-envelope" style={{ "--pc": g.seats[p].color }}>
              <p className="rx-env-head"><span className="rx-dot" /><b>{g.seats[p].name}</b><span className="rx-points">{total} point{total === 1 ? "" : "s"}{(() => { const parts = [base - stash, stash && `${stash} stockpile`, score.catches && `${score.catches} for the catch`, goal && `${SCORE.goal} goal`].filter(Boolean); return parts.length > 1 ? ` (${parts.join(" + ")})` : ""; })()}</span></p>
              <p><b>{G.title}.</b> {G.text} <em className={met ? "rx-met" : "rx-unmet"}>{met ? (goal ? "Met." : "Met, but the world did not survive.") : "Not met."}</em></p>
              {score.catches > 0 && <p className="rx-builds">Caught a cheat: +{score.catches}.</p>}
              <p className="rx-builds">{builds ? `Built in secret ${builds} time${builds > 1 ? "s" : ""}${caught ? ", and was caught" : ", and was never caught"}${stash ? `: the stockpile was worth +${stash}` : ""}.` : "Never built in secret."}</p>
            </div>
          );
        })}
      </div>
      <p className="rx-muted">Points: {SCORE.solo} for a safe win, {SCORE.shared} each for a shared one ({SCORE.sharedCheat} if caught cheating), +{SCORE.stash} a hidden build never found (up to {SCORE.stashMax}), +{SCORE.catch} a catch, +{SCORE.goal} a goal met if the world survives.</p>
      <button type="button" className="rx-primary" onClick={() => { act(null); window.scrollTo({ top: 0 }); }}>Play again</button>
    </div>
  );
}

export function PlayerScreen({ g, p }) {
  const pl = g.players[p], s = g.seats[p];
  const flags = [
    pl.stunned && "Loses next turn",
    g.blocks.some((b) => b.target === p) && "Shut out of the market",
    pl.regulatedBy !== null && "Regulated: can't step inward",
    pl.skipIncome && "Skips next income",
    pl.spies > 0 && "A spy in place: +1 to the next op",
    pl.caught && "Caught building in secret",
  ].filter(Boolean);
  const sites = ownedKeys(g, p);
  return (
    <section className={`rx-screen${g.turn === p && !g.ended && g.phase !== "brief" ? " rx-active" : ""}`} style={{ "--pc": s.color }}>
      <header><span className="rx-dot" />{s.name}<span className="rx-system">{seatKind(s, SYSTEMS)}</span></header>
      <p className="rx-where">{where(g, p)}</p>
      <dl>
        <div><dt>Compute</dt><dd><i className="rx-cube" aria-hidden="true" />{pl.compute}</dd></div>
        <div><dt>Capital</dt><dd><i className="rx-coin" aria-hidden="true" />{pl.capital}</dd></div>
        <div><dt>Data centres</dt><dd><i className="rx-dc" aria-hidden="true" />{finishedKeys(g, p).length}{sites.length > finishedKeys(g, p).length ? `+${sites.length - finishedKeys(g, p).length}` : ""}</dd></div>
      </dl>
      {sites.length > 0 && <p className="rx-sites">{sites.map((k) => `${g.world.sites[k].title}${g.building[k] !== undefined ? " (building)" : g.dark[k] ? " (dark)" : ""}`).join(" · ")}</p>}
      <div className="rx-bagrow"><Bag white={pl.white} black={pl.black} /><span>{pct(pl)} safe</span></div>
      <p className="rx-power">{s.powerText}</p>
      <p className="rx-wildcount">{pl.wilds.length ? `${pl.wilds.length} face-down wildcard${pl.wilds.length > 1 ? "s" : ""}` : "No wildcards"}</p>
      {flags.map((f) => <p key={f} className="rx-flag">{f}</p>)}
    </section>
  );
}

export function Paper({ paper }) {
  if (!paper) return null;
  const { lead, stories, brief } = paper;
  return (
    <article className="rx-paper" aria-label="The front page">
      <header className="rx-masthead"><span>Round {paper.edition}</span><h2>{paper.paper}</h2><span>All the news from the race</span></header>
      <div className="rx-paper-body">
        <section className={`rx-lead ${lead.tone}`}><p className="rx-kicker">{lead.kicker}</p><h3>{lead.title}</h3><p>{lead.body}</p></section>
        {stories.length > 0 && <div className="rx-stories">{stories.map((st, i) => <section key={i} className={`rx-story ${st.tone}`}><p className="rx-kicker">{st.kicker}</p><h4>{st.title}</h4><p>{st.body}</p></section>)}</div>}
        {brief.length > 0 && <ul className="rx-brief">{brief.map((b, i) => <li key={i}>{b}</li>)}</ul>}
      </div>
      <p className="rx-fiction">The labs and governments are real; every person named in The Daily Compute is made up.</p>
    </article>
  );
}

// The whole game, secrets and all, kept in this browser so a refresh doesn't lose it. The class screen never reads it.
const SAVED = "race-world-stage-game";
function save(g) {
  try {
    if (g && !g.ended) localStorage.setItem(SAVED, JSON.stringify(g));
    else localStorage.removeItem(SAVED);
  } catch {}
}
function loadSaved() {
  try { const s = JSON.parse(localStorage.getItem(SAVED) || "null"); return s && s.seats && !s.ended ? s : null; } catch { return null; }
}

function Resume({ saved, onResume, onDrop }) {
  const s = saved.phase === "brief" ? "the briefs" : `round ${saved.round}, ${possessive(saved.seats[saved.turn])} turn`;
  return (
    <div className="rx-setup rx-card k-wild">
      <p className="rx-label">A game in progress</p>
      <h3>Carry on with the game in progress?</h3>
      <p>{saved.seats.map((x) => x.name).join(", ")}: {s}.</p>
      <div className="rx-row">
        <button type="button" className="rx-primary" onClick={onResume}>Carry on with the game</button>
        <button type="button" onClick={onDrop}>Start a new game instead</button>
      </div>
    </div>
  );
}

export default function Table({ world }) {
  const [g, setG] = useState(null);
  const [rules, setRules] = useState(false);
  const [saved, setSaved] = useState(null);
  const [confirmNew, setConfirmNew] = useState(false);
  const [confirmLast, setConfirmLast] = useState(false);
  const act = (a) => { if (a === null) { setG(null); return; } setG((cur) => play(cur, a)); };
  useEffect(() => { setSaved(loadSaved()); }, []);
  // Saved after every move, and cleared when the game ends; a page with no game open leaves any save where it is.
  useEffect(() => { publish(g); if (g) save(g); }, [g]);
  // When the last brief is hidden, bring the rules bar and the first turn into view.
  const wasBrief = useRef(false);
  useEffect(() => {
    if (wasBrief.current && g && g.phase !== "brief") setTimeout(() => document.querySelector(".rx-rulesbar")?.scrollIntoView({ block: "start" }), 60);
    wasBrief.current = g?.phase === "brief";
  }, [g?.phase]);
  // When a press makes its own button disappear (Roll, OK, a brief, a vote), the keyboard would be left on the page, past
  // the panel's new buttons. Put it on the panel's first button instead, without scrolling.
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) { moved.current = true; return; }
    if (!g || g.ended) return;
    const t = setTimeout(() => {
      const a = document.activeElement;
      if (a && a !== document.body && document.contains(a)) return;
      document.querySelector(".rx-controls button:not([disabled])")?.focus({ preventScroll: true });
    }, 90);
    return () => clearTimeout(t);
  }, [g?.phase, g?.turn, g?.queue?.length, g?.vote?.i, g?.vote?.done, g?.brief?.i, g?.brief?.covered, !!g?.campaign]);
  // A game saved in this browser: show its card at the top, whatever scroll the browser restored.
  useEffect(() => { if (saved) window.scrollTo({ top: 0 }); }, [saved]);
  const startNew = () => { setConfirmNew(false); setSaved(null); setG(null); save(null); window.scrollTo({ top: 0 }); };
  if (!g) {
    return (
      <>
        {saved && <div className="rx"><Resume saved={saved} onResume={() => { setG(saved); setSaved(null); if (saved.phase !== "brief") setTimeout(() => document.querySelector(".rx-rulesbar")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60); }} onDrop={() => { setSaved(null); save(null); }} /></div>}
        <div className="rx">
          <Setup onStart={(setup) => { setRules(false); setSaved(null); setG(newGame(setup, world)); }} />
        </div>
        <details className="rx-howto-fold"><summary>How to play</summary><HowTo /></details>
      </>
    );
  }
  return (
    <>
    <div className="rx-rulesbar">
      <a href="/remix/bmfafm/screen" target="_blank" rel="noreferrer">Class screen (for the projector)</a>
      <button type="button" onClick={() => setRules(!rules)} aria-expanded={rules}>{rules ? "Hide the rules" : "Rules"}</button>
      {!g.ended && g.phase !== "brief" && g.lastRound == null && (confirmLast
        ? <span className="rx-confirm">Make round {g.round} the last? The game ends when it does. <button type="button" onClick={() => { setConfirmLast(false); act({ type: "call" }); }}>Yes, last round</button> <button type="button" className="rx-primary" onClick={() => setConfirmLast(false)}>No</button></span>
        : <button type="button" onClick={() => setConfirmLast(true)}>Last round</button>)}
      {!g.ended && (confirmNew
        ? <span className="rx-confirm">Throw this game away? <button type="button" onClick={startNew}>Yes, start again</button> <button type="button" className="rx-primary" onClick={() => setConfirmNew(false)}>No, keep playing</button></span>
        : <button type="button" onClick={() => setConfirmNew(true)}>New game</button>)}
    </div>
    {rules && <HowTo />}
    <div className="rx">
      <div className="rx-top">
        <div className="rx-boardwrap">
          <Board g={g} />
          <div className="rx-legend">
            <span><i style={{ background: TILE.gate[0] }} />Gate</span>
            <span><i style={{ background: TILE.summit[0] }} />Summit</span>
            <span><i style={{ background: TILE.incident[0] }} />Incident</span>
            <span><i style={{ background: TILE.dc[0] }} />Data centre (price)</span>
            <span><i style={{ background: "#b9a48a" }} />A town is fighting it</span>
            <span><i className="rx-ai-key" />The AI</span>
          </div>
          <div className="rx-tracks">
            <Track label="Doom" value={g.doom} max={TAKEOVER} tone="doom" note={`Rises 1 a round, 2 from round ${rulesOf(g).clockFast} (not under a treaty), and with every black token. The AI moves in at ${AI_MIDDLE} and ${AI_INNER}; at ${TAKEOVER} it takes over`} />
            <Track label="Tension" value={g.tension} max={WAR} tone="tension" note={`Covert ops raise it; at ${WAR}, world war`} />
            <DoomTrail g={g} />
          </div>
        </div>
        <div className="rx-side">
          {/* a fresh panel each turn, so no target or covert op is left chosen for the next player */}
          <Controls key={`${g.round}-${g.turn}`} g={g} act={act} />
          <ol className="rx-log" aria-label="What happened">{g.log.map((line, i) => <li key={g.log.length - i}>{line}</li>)}</ol>
        </div>
      </div>
      <Paper paper={g.paper} />
      <div className="rx-screens">{g.seats.map((x, p) => <PlayerScreen key={x.key} g={g} p={p} />)}</div>
      <p className="rx-ringkey">{RING_NAMES.join(" · ")} · Treaty cap {TREATY_CAP} compute</p>
    </div>
    </>
  );
}

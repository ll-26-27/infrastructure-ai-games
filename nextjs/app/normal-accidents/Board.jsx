"use client";

import { DOWN_TO_LOSE, GROWTH, MAX_HEALTH, askedOf, maxOf, dstOf, srcOf, buildOf, downParts, has, hitsOf, key, looseCount, roundEvents, speedOf, supportOf } from "./rules.mjs";

const R = 52; // a part's radius on the board
// The health squares: a row centred under the label, well inside the circle. The users have six, so theirs are narrower.
const PIP = (n) => (n > 4 ? { w: 9, gap: 3 } : { w: 12, gap: 4 });
const PIP_Y = 12; // top of the row; the row ends 10 below, about 30 above the rim

// A long name goes on two lines, broken so the top line (where the circle is narrower) is the shorter one.
function lines(words) {
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const top = words.slice(0, i).join(" "), bottom = words.slice(i).join(" ");
    const cost = Math.max(top.length * 1.2, bottom.length);
    if (!best || cost < best.cost) best = { cost, top, bottom };
  }
  return [best.top, best.bottom];
}

// A coupling is drawn as a slight curve, so two couplings between the same parts in opposite directions don't overlap.
// Some couplings the system grows would cross another part drawn straight, so they bend further, round it.
const BEND = { "an-ai-agent>security-teams": -55, "an-ai-agent>hyperscale-data-centre": 125 };
function curve(a, b, bend = 22) {
  // The cables to the users would cross the data centre or the model being served: it runs under the board instead.
  if (a.id === "undersea-cables" && b.id === "users") return `M${a.x + R * 0.7},${a.y + R * 0.7} C330,440 700,440 ${b.x - (R + 6) * 0.6},${b.y + (R + 6) * 0.8}`;
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len;
  const sx = a.x + ux * R, sy = a.y + uy * R;
  const ex = b.x - ux * (R + 6), ey = b.y - uy * (R + 6);
  const mx = (sx + ex) / 2 - uy * bend, my = (sy + ey) / 2 + ux * bend;
  return `M${sx},${sy} Q${mx},${my} ${ex},${ey}`;
}

export { dateRange, fmtDate } from "./dates.mjs";

// The numbers along the top: round, actions, speed against what is asked, slack, the bag, slow harm.
// The numbers along the top, each appearing when its piece comes into play.
export function Status({ game, total }) {
  const speed = speedOf(game);
  const demand = askedOf(game);
  const down = downParts(game).length;
  return (
    <div className="na-status">
      {game.phase === "plan" && <span>Actions <strong>{game.actions}</strong></span>}
      <span className={down ? "na-warn" : ""}>Down <strong>{down}</strong> <span className="na-meta">({DOWN_TO_LOSE} at once loses)</span></span>
      {has(game, "speed") && <span className={speed < demand ? "na-warn" : ""} title="Fall short of the speed asked for and the system grows a new tight coupling.">Speed <strong>{speed}</strong> / {demand} asked</span>}
      {has(game, "slack") && <span title="Each loose coupling costs 1 speed.">Slack <strong>{looseCount(game)}</strong></span>}
      {has(game, "inspect") && <span title="The bag (from The Race): a black marble is a hidden fault.">Bag <strong className="na-clear">{game.bag.clear}</strong> white · <strong className="na-fault">{game.bag.fault}</strong> black</span>}
      {has(game, "support") && <span title="What the users bore: every accident that reached them, and every lockdown.">Slow harm <strong>{game.harm}</strong></span>}
    </div>
  );
}

// Break the data centre's two bars, facing each other: the build grows from the left, public support holds from the
// right. At 0 support you lose.
export function BuildSupport({ game, big = false }) {
  if (!has(game, "support")) return null;
  const build = buildOf(game);
  const support = supportOf(game);
  return (
    <div className={`na-vs ${big ? "is-big" : ""}`} aria-label={`The build ${build}%, public support ${support}%`}>
      <p className="na-vs-head"><span>The build <strong>{build}%</strong></span><span className="na-from">from Break the data centre</span><span className={support <= 30 ? "na-warn" : ""}>Public support <strong>{support}%</strong></span></p>
      <div className="na-vs-track">
        <span className="na-vs-build" style={{ width: `${build / 2}%` }} />
        <span className="na-vs-support" style={{ width: `${support / 2}%` }} />
      </div>
      <p className="na-meta">Every new coupling the build wires in costs public support, and so does every hour users wait, every operator blamed, every part seen down. At 0 support, you lose.</p>
    </div>
  );
}

// The system: parts and the couplings between them. `onPart` and `onCoupling` are given only where the board can be
// clicked (not on the class screen).
// A part or an arrow that can be pressed is a button for the keyboard too: Tab to it, Enter or Space to press it.
const keys = (press, name) => (press ? { tabIndex: 0, role: "button", "aria-label": name, onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); press(); } } } : {});

export default function Board({ game, parts, onPart, onCoupling, justHit = new Set(), clickablePart = () => false, clickableCoupling = () => false }) {
  const byId = Object.fromEntries(parts.map((p) => [p.id, p]));
  const label = (id) => byId[id]?.label || id;
  const next = new Set(game.phase === "plan" ? roundEvents(game).flatMap(hitsOf) : []);
  return (
    <svg className="na-board" viewBox="0 0 880 436" role="group" aria-label="The system: parts and the couplings between them">
      <defs>
        <marker id="na-arrow-tight" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" className="na-arrowhead-tight" /></marker>
        <marker id="na-arrow-loose" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" className="na-arrowhead-loose" /></marker>
      </defs>
      {game.couplings.map((c) => {
        const d = curve(byId[srcOf(c)], byId[dstOf(c)], (BEND[`${srcOf(c)}>${dstOf(c)}`] ?? (c.reversed && BEND[key(c)] ? -BEND[key(c)] : 22)));
        const grown = GROWTH.some((x) => key(x) === key(c));
        return (
          <g key={key(c)} className={`na-coupling ${c.loose ? "is-loose" : "is-tight"} ${grown ? "is-grown" : ""} ${c.reversed ? "is-reversed" : ""} ${onCoupling && clickableCoupling(c) ? "is-clickable" : ""}`} onClick={onCoupling ? () => onCoupling(c) : undefined} {...keys(onCoupling && clickableCoupling(c) ? () => onCoupling(c) : null, `${label(srcOf(c))} to ${label(dstOf(c))}, ${c.loose ? "loose" : "tight"}`)}>
            <title>{`${label(srcOf(c))} → ${label(dstOf(c))}${c.lensLoose ? " (loosened this round by the Institution lens)" : ""}: ${c.rel}. ${c.loose ? "Loose: a hit along it is absorbed." : "Tight: a hit along it goes through."}`}</title>
            <path d={d} className="na-hit-area" />
            <path d={d} className="na-line" markerEnd={`url(#na-arrow-${c.loose ? "loose" : "tight"})`} />
          </g>
        );
      })}
      {parts.map((p) => {
        const h = game.health[p.id];
        const cls = ["na-part", h <= 0 ? "is-down" : h < maxOf(p.id) ? "is-hurt" : "", next.has(p.id) ? "is-next" : "", justHit.has(p.id) ? "is-hit" : "", onPart && clickablePart(p.id) ? "is-clickable" : ""].join(" ");
        const words = p.label.split(" ");
        return (
          <g key={p.id} className={cls} transform={`translate(${p.x},${p.y})`} onClick={onPart ? () => onPart(p.id) : undefined} {...keys(onPart && clickablePart(p.id) ? () => onPart(p.id) : null, `${p.label}, ${h <= 0 ? "down" : `${h} of ${maxOf(p.id)}`}`)}>
            <title>{`${p.title}: ${p.description}`}</title>
            <circle r={R} className="na-disc" />
            {game.oldLayer === p.id && !game.oldLayerUsed && <g transform={`translate(${-R + 10},${-R + 8})`} className="na-oldlayer"><circle r="11" /><text y="4">≡</text></g>}
            {game.devices[p.id] && <g transform={`translate(${R - 10},${-R + 8})`} className="na-device"><circle r="11" /><text y="4">+</text></g>}
            {/* A two-line name sits a little lower, where the circle is wider, so the top line keeps clear of the rim. */}
            <text y={words.length > 1 && p.label.length > 10 ? -2 : -5} className="na-label">{words.length > 1 && p.label.length > 10 ? <>
              <tspan x="0" dy="-0.75em">{lines(words)[0]}</tspan><tspan x="0" dy="1.1em">{lines(words)[1]}</tspan>
            </> : p.label}</text>
            {(() => { const n = maxOf(p.id); const { w, gap } = PIP(n); const x0 = -(n * w + (n - 1) * gap) / 2; return (
              <g>{Array.from({ length: n }, (_, i) => <rect key={i} x={x0 + i * (w + gap)} y={PIP_Y} width={w} height={10} rx={2} className={i < h ? "na-pip on" : "na-pip"} />)}</g>
            ); })()}
            {h <= 0 && <text y={42} className="na-down-tag">DOWN</text>}
          </g>
        );
      })}
    </svg>
  );
}

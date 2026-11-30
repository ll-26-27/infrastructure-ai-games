"use client";

import { DOWN_TO_LOSE, GROWTH, MAX_HEALTH, askedOf, maxOf, dstOf, srcOf, buildOf, downParts, has, hitsOf, key, looseCount, roundEvents, speedOf, supportOf } from "./rules.mjs";

const R = 52; // a part's radius on the board
// The health squares: a row centred under the label, well inside the circle. The users have six, so theirs are narrower.
const PIP = (n) => (n > 4 ? { w: 9, gap: 3 } : { w: 12, gap: 4 });
const PIP_Y = 12; // top of the row; the row ends 10 below, about 30 above the rim

// A coupling is drawn as a slight curve, so two couplings between the same parts in opposite directions don't overlap.
function curve(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len;
  const sx = a.x + ux * R, sy = a.y + uy * R;
  const ex = b.x - ux * (R + 6), ey = b.y - uy * (R + 6);
  const mx = (sx + ex) / 2 - uy * 22, my = (sy + ey) / 2 + ux * 22;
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
      <span className={down ? "na-warn" : ""}>Down <strong>{down}</strong> of {DOWN_TO_LOSE}</span>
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
export default function Board({ game, parts, onPart, onCoupling, justHit = new Set(), clickablePart = () => false, clickableCoupling = () => false }) {
  const byId = Object.fromEntries(parts.map((p) => [p.id, p]));
  const label = (id) => byId[id]?.label || id;
  const next = new Set(game.phase === "plan" ? roundEvents(game).flatMap(hitsOf) : []);
  return (
    <svg className="na-board" viewBox="0 0 880 420" role="img" aria-label="The system: parts and the couplings between them">
      <defs>
        <marker id="na-arrow-tight" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" className="na-arrowhead-tight" /></marker>
        <marker id="na-arrow-loose" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" className="na-arrowhead-loose" /></marker>
      </defs>
      {game.couplings.map((c) => {
        const d = curve(byId[srcOf(c)], byId[dstOf(c)]);
        const grown = GROWTH.some((x) => key(x) === key(c));
        return (
          <g key={key(c)} className={`na-coupling ${c.loose ? "is-loose" : "is-tight"} ${grown ? "is-grown" : ""} ${c.reversed ? "is-reversed" : ""} ${onCoupling && clickableCoupling(c) ? "is-clickable" : ""}`} onClick={onCoupling ? () => onCoupling(c) : undefined}>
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
          <g key={p.id} className={cls} transform={`translate(${p.x},${p.y})`} onClick={onPart ? () => onPart(p.id) : undefined}>
            <title>{`${p.title}: ${p.description}`}</title>
            <circle r={R} className="na-disc" />
            {game.oldLayer === p.id && !game.oldLayerUsed && <g transform={`translate(${-R + 10},${-R + 8})`} className="na-oldlayer"><circle r="11" /><text y="4">≡</text></g>}
            {game.devices[p.id] && <g transform={`translate(${R - 10},${-R + 8})`} className="na-device"><circle r="11" /><text y="4">+</text></g>}
            <text y={-8} className="na-label">{words.length > 1 && p.label.length > 12 ? <>
              <tspan x="0" dy="-0.75em">{words.slice(0, -1).join(" ")}</tspan><tspan x="0" dy="1.15em">{words.slice(-1)}</tspan>
            </> : p.label}</text>
            {(() => { const n = maxOf(p.id); const { w, gap } = PIP(n); const x0 = -(n * w + (n - 1) * gap) / 2; return (
              <g>{Array.from({ length: n }, (_, i) => <rect key={i} x={x0 + i * (w + gap)} y={PIP_Y} width={w} height={10} rx={2} className={i < h ? "na-pip on" : "na-pip"} />)}</g>
            ); })()}
            {h <= 0 && <text y={R + 16} className="na-down-tag">DOWN</text>}
          </g>
        );
      })}
    </svg>
  );
}

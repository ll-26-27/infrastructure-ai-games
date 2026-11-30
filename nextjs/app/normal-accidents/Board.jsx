"use client";

import { DOWN_TO_LOSE, GROWTH, MAX_HEALTH, buildOf, demandFor, downParts, hitsOf, key, looseCount, roundEvents, speedOf, supportOf } from "./rules.mjs";

const R = 46; // a part's radius on the board

// A coupling is drawn as a slight curve, so two couplings between the same parts in opposite directions don't overlap.
function curve(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len;
  const sx = a.x + ux * R, sy = a.y + uy * R;
  const ex = b.x - ux * (R + 6), ey = b.y - uy * (R + 6);
  const mx = (sx + ex) / 2 - uy * 22, my = (sy + ey) / 2 + ux * 22;
  return `M${sx},${sy} Q${mx},${my} ${ex},${ey}`;
}

export const dateRange = (events) => {
  if (!events.length) return "";
  const f = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const a = f(events[0].date), b = f(events[events.length - 1].date);
  return a === b ? a : `${a} – ${b}`;
};

// The numbers along the top: round, actions, speed against what is asked, slack, the bag, slow harm.
export function Status({ game, total }) {
  const speed = speedOf(game);
  const demand = demandFor(game.round);
  const down = downParts(game).length;
  return (
    <div className="na-status">
      <span>Round <strong>{Math.min(game.round + 1, total)}</strong> of {total}</span>
      {game.phase === "plan" && <span>Actions <strong>{game.actions}</strong></span>}
      <span className={speed < demand ? "na-warn" : ""} title="Fall short of the speed asked for and the system grows a new tight coupling.">Speed <strong>{speed}</strong> / {demand} asked</span>
      <span title="Each loose coupling costs 1 speed.">Slack <strong>{looseCount(game)}</strong></span>
      <span title="The bag (from The Race): each accident that touches the system draws a marble, and a black one is a hidden fault.">Bag <strong className="na-clear">{game.bag.clear}</strong> white · <strong className="na-fault">{game.bag.fault}</strong> black</span>
      <span className={down ? "na-warn" : ""}>Down <strong>{down}</strong> of {DOWN_TO_LOSE}</span>
      <span title="What the users bore: every accident that reached them, and every lockdown.">Slow harm <strong>{game.harm}</strong></span>
      <span title="The build (from Break the data centre): how much of the new wiring has gone in.">Build <strong>{buildOf(game)}%</strong></span>
      <span className={supportOf(game) <= 30 ? "na-warn" : ""} title="Public support (from Break the data centre): it falls with slow harm, blamed operators, and parts seen to be down. At 0 you lose.">Public support <strong>{supportOf(game)}%</strong></span>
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
        const d = curve(byId[c.from], byId[c.to]);
        const grown = GROWTH.some((x) => key(x) === key(c));
        return (
          <g key={key(c)} className={`na-coupling ${c.loose ? "is-loose" : "is-tight"} ${grown ? "is-grown" : ""} ${onCoupling && clickableCoupling(c) ? "is-clickable" : ""}`} onClick={onCoupling ? () => onCoupling(c) : undefined}>
            <title>{`${label(c.from)} → ${label(c.to)}: ${c.rel}. ${c.loose ? "Loose: a hit along it is absorbed." : "Tight: a hit along it goes through."}`}</title>
            <path d={d} className="na-hit-area" />
            <path d={d} className="na-line" markerEnd={`url(#na-arrow-${c.loose ? "loose" : "tight"})`} />
          </g>
        );
      })}
      {parts.map((p) => {
        const h = game.health[p.id];
        const cls = ["na-part", h <= 0 ? "is-down" : h < MAX_HEALTH ? "is-hurt" : "", next.has(p.id) ? "is-next" : "", justHit.has(p.id) ? "is-hit" : "", onPart && clickablePart(p.id) ? "is-clickable" : ""].join(" ");
        const words = p.label.split(" ");
        return (
          <g key={p.id} className={cls} transform={`translate(${p.x},${p.y})`} onClick={onPart ? () => onPart(p.id) : undefined}>
            <title>{`${p.title}: ${p.description}`}</title>
            <circle r={R} className="na-disc" />
            {game.devices[p.id] && <g transform={`translate(${R - 10},${-R + 8})`} className="na-device"><circle r="11" /><text y="4">+</text></g>}
            <text y={-6} className="na-label">{words.length > 1 && p.label.length > 12 ? <>
              <tspan x="0" dy="-0.2em">{words.slice(0, -1).join(" ")}</tspan><tspan x="0" dy="1.15em">{words.slice(-1)}</tspan>
            </> : p.label}</text>
            <g transform={`translate(${-(MAX_HEALTH - 1) * 8},26)`}>
              {Array.from({ length: MAX_HEALTH }, (_, i) => <rect key={i} x={i * 16 - 6} y={-5} width={12} height={10} rx={2} className={i < h ? "na-pip on" : "na-pip"} />)}
            </g>
            {h <= 0 && <text y={46 + 16} className="na-down-tag">DOWN</text>}
          </g>
        );
      })}
    </svg>
  );
}

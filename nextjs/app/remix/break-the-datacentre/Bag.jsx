"use client";

import { useMemo, useRef, useState } from "react";
import { drawBag, makeBag } from "./bag.mjs";

// The town's bag, drawn when the data centre opens. s is part one's state; onDraw(result) fires the moment the token is
// drawn (for the class screen); onDone(result) goes on to part two with result.effect.suspicionRate. Self-contained: its own styles, prefixed bdx-bag.
export default function Bag({ s, onDone, onDraw, rng }) {
  const bag = useMemo(() => makeBag(s), [s]);
  const [result, setResult] = useState(null);
  const [shaking, setShaking] = useState(false);
  const busy = useRef(false);
  const draw = () => {
    if (busy.current) return;
    busy.current = true;
    setShaking(true);
    setTimeout(() => { const r = drawBag(bag, rng); setShaking(false); setResult(r); onDraw?.(r); }, 900);
  };
  const tokens = [...Array(bag.white).fill("white"), ...Array(bag.black).fill("black")];
  return (
    <section className="bdx-bag" aria-live="polite">
      <style>{CSS}</style>
      <p className="bdx-bag-eyebrow">From The Race: the bag</p>
      <h2>The town&apos;s bag</h2>
      <p>In The Race, whoever reaches the centre draws one token from their own bag: white, and it goes well; black, and it goes wrong. Here the town filled the bag in part one, and the table draws before anyone walks in.</p>
      <div className={`bdx-bag-tokens${shaking ? " is-shaking" : ""}`} aria-label={`${bag.white} white and ${bag.black} black tokens`}>
        {tokens.map((t, i) => <span key={i} className={`bdx-bag-token is-${t}${result && !shaking ? " is-faded" : ""}`} />)}
      </div>
      <ul className="bdx-bag-why">{bag.why.map((x) => <li key={x}>{x}</li>)}</ul>
      <p className="bdx-bag-odds">{bag.white} white of {bag.white + bag.black}: a {Math.round(100 * bag.odds)}% chance of white.</p>
      {!result && (
        <button type="button" className="bdx-bag-btn" onClick={draw} disabled={shaking}>{shaking ? "Drawing…" : "Draw a token"}</button>
      )}
      {result && (
        <div className={`bdx-bag-result is-${result.token}`}>
          <span className={`bdx-bag-token is-big is-${result.token}`} />
          <div>
            <h3>{result.effect.title}</h3>
            <p>{result.effect.text}</p>
          </div>
          <button type="button" className="bdx-bag-btn" onClick={() => onDone?.(result)} autoFocus>Walk in</button>
        </div>
      )}
    </section>
  );
}

const CSS = `
.bdx-bag { max-width: 760px; margin: 0 auto; padding: 28px 28px 32px; border-radius: 14px; background: #121614; border: 1px solid #2c3a33; color: #e8ece6; display: grid; gap: 14px; }
.bdx-bag h2 { margin: 0; font-size: 30px; line-height: 1.15; }
.bdx-bag h3 { margin: 0 0 4px; font-size: 20px; }
.bdx-bag p { margin: 0; line-height: 1.55; font-size: 16px; }
.bdx-bag-eyebrow { color: #ff7ab8; font-size: 12px !important; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
.bdx-bag-tokens { display: flex; flex-wrap: wrap; gap: 10px; padding: 18px 22px; border-radius: 48px 48px 20px 20px; background: #3a2a1c; border: 2px solid #5a4028; justify-content: center; min-height: 64px; align-items: center; }
.bdx-bag-tokens.is-shaking { animation: bdx-bag-shake .18s linear infinite; }
@keyframes bdx-bag-shake { 0% { transform: rotate(-2deg); } 50% { transform: rotate(2deg); } 100% { transform: rotate(-2deg); } }
@media (prefers-reduced-motion: reduce) { .bdx-bag-tokens.is-shaking { animation: none; opacity: .7; } }
.bdx-bag-token { width: 30px; height: 30px; border-radius: 50%; display: inline-block; box-shadow: inset 0 -3px 0 rgba(0,0,0,.35); }
.bdx-bag-token.is-white { background: #f4f1e8; border: 2px solid #c9c2ae; }
.bdx-bag-token.is-black { background: #111; border: 2px solid #555; }
.bdx-bag-token.is-faded { opacity: .35; }
.bdx-bag-token.is-big { width: 64px; height: 64px; flex: none; }
.bdx-bag-why { margin: 0; padding-left: 20px; display: grid; gap: 4px; color: #c4ccc4; }
.bdx-bag-odds { font-weight: 700; }
.bdx-bag-btn { justify-self: start; font: inherit; font-weight: 700; font-size: 17px; padding: 10px 22px; border-radius: 999px; border: 0; background: #7fe0e8; color: #08181a; cursor: pointer; }
.bdx-bag-btn:disabled { opacity: .6; cursor: default; }
.bdx-bag-btn:focus-visible { outline: 3px solid #ffd84a; outline-offset: 3px; }
.bdx-bag-result { display: grid; grid-template-columns: auto 1fr; gap: 14px 18px; align-items: center; padding: 16px; border-radius: 12px; border: 1px solid #2c3a33; }
.bdx-bag-result.is-white { background: #1b2a20; border-color: #4f8f5f; }
.bdx-bag-result.is-black { background: #2a1616; border-color: #a04040; }
.bdx-bag-result .bdx-bag-btn { grid-column: 1 / -1; }
@media (max-width: 560px) { .bdx-bag { padding: 20px 16px; } .bdx-bag h2 { font-size: 24px; } .bdx-bag-result { grid-template-columns: 1fr; } }
`;

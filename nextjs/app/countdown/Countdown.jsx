"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const units = [["days", 86400], ["hours", 3600], ["minutes", 60], ["seconds", 1]];

// Until the target time this is a clock. After it, the clock gives way to the games.
export default function Countdown({ target, games = [], note, open = false, heading, line }) {
  const end = new Date(target).getTime();
  const [now, setNow] = useState(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const when = new Date(target).toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York", timeZoneName: "short" });
  if (open || (now !== null && now >= end)) {
    return (
      <>
        <h1>{heading || (games.length ? "Your games are ready." : "It's ready.")}</h1>
        {games.length > 0 && <p className="cd-when">{line || "Each is played by a whole table on one laptop."}</p>}
        {games.length > 0 && (
          <nav className="cd-games" aria-label="The games">
            {games.map(({ href, title, from, copy }) => (
              <Link key={href} className="cd-game" href={href}>
                {from && <span className="cd-from">{from}</span>}
                <strong>{title}</strong>
                <span>{copy}</span>
                <span className="cd-play" aria-hidden="true">Play</span>
              </Link>
            ))}
          </nav>
        )}
      </>
    );
  }
  let left = Math.max(0, Math.floor((end - (now ?? end)) / 1000));
  return (
    <>
      <h1>Your game is being built.</h1>
      <div className="cd-clock" role="timer" aria-label={`Opens ${when}`}>
        {units.map(([label, size]) => {
          const value = Math.floor(left / size);
          left -= value * size;
          return (
            <div key={label} className="cd-unit">
              <span className="cd-value">{now === null ? "--" : String(value).padStart(2, "0")}</span>
              <span className="cd-label">{label}</span>
            </div>
          );
        })}
      </div>
      <p className="cd-when">Opens {when}</p>
      {note && <p className="cd-note">{note}</p>}
    </>
  );
}

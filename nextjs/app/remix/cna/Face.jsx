"use client";

// Make your own leader: a simple face put together from a few parts. It means nothing in the game; it is just you.

export const FACE_PARTS = {
  skin: ["#f7dccb", "#eec3a0", "#d8a278", "#b07850", "#80502f", "#4f3020"],
  hair: ["short", "long", "bun", "curly", "spiky", "none"],
  hairColor: ["#1f1a17", "#5b3920", "#a8692f", "#e2c06a", "#bdbdbd", "#e0559b", "#4fa3ff"],
  eyes: ["dots", "wide", "sleepy", "wink"],
  mouth: ["smile", "grin", "flat", "frown"],
  extra: ["none", "glasses", "shades", "crown", "cap", "headset"],
};

export const PART_LABELS = { skin: "Skin", hair: "Hair", hairColor: "Hair colour", eyes: "Eyes", mouth: "Mouth", extra: "Extra" };

export const randomFace = () => Object.fromEntries(Object.entries(FACE_PARTS).map(([k, v]) => [k, v[Math.floor(Math.random() * v.length)]]));

function Hair({ style, color }) {
  if (style === "none") return null;
  if (style === "short") return <path d="M14 28 C14 12 50 12 50 28 C46 20 18 20 14 28 Z" fill={color} />;
  if (style === "long") return <path d="M12 30 C10 8 54 8 52 30 L54 52 C50 50 48 40 48 30 C44 20 20 20 16 30 C16 40 14 50 10 52 Z" fill={color} />;
  if (style === "bun") return <g fill={color}><circle cx="32" cy="9" r="7" /><path d="M14 28 C14 12 50 12 50 28 C46 19 18 19 14 28 Z" /></g>;
  if (style === "curly") return <g fill={color}>{[16, 22, 28, 34, 40, 46].map((x, i) => <circle key={x} cx={x} cy={i % 2 ? 15 : 18} r="6.5" />)}<circle cx="13" cy="25" r="5" /><circle cx="51" cy="25" r="5" /></g>;
  if (style === "spiky") return <path d="M14 27 L17 12 L23 21 L27 8 L32 19 L37 8 L41 21 L47 12 L50 27 C44 21 20 21 14 27 Z" fill={color} />;
  return null;
}

function Eyes({ style }) {
  if (style === "wide") return <g><circle cx="25" cy="33" r="3.6" fill="#fff" stroke="#222" strokeWidth="1" /><circle cx="39" cy="33" r="3.6" fill="#fff" stroke="#222" strokeWidth="1" /><circle cx="25" cy="33" r="1.6" fill="#222" /><circle cx="39" cy="33" r="1.6" fill="#222" /></g>;
  if (style === "sleepy") return <g stroke="#222" strokeWidth="1.8" strokeLinecap="round" fill="none"><path d="M21.5 33 Q25 35.5 28.5 33" /><path d="M35.5 33 Q39 35.5 42.5 33" /></g>;
  if (style === "wink") return <g><circle cx="25" cy="33" r="2.2" fill="#222" /><path d="M35.5 33.5 Q39 31 42.5 33.5" stroke="#222" strokeWidth="1.8" fill="none" strokeLinecap="round" /></g>;
  return <g fill="#222"><circle cx="25" cy="33" r="2.2" /><circle cx="39" cy="33" r="2.2" /></g>;
}

function Mouth({ style }) {
  const s = { stroke: "#5a2a22", strokeWidth: 2, fill: "none", strokeLinecap: "round" };
  if (style === "grin") return <path d="M24 42 Q32 51 40 42 Z" fill="#fff" stroke="#5a2a22" strokeWidth="1.6" strokeLinejoin="round" />;
  if (style === "flat") return <path d="M26 44 L38 44" {...s} />;
  if (style === "frown") return <path d="M25 46 Q32 40 39 46" {...s} />;
  return <path d="M25 42 Q32 48 39 42" {...s} />;
}

function Extra({ style }) {
  if (style === "glasses") return <g stroke="#222" strokeWidth="1.6" fill="none"><circle cx="25" cy="33" r="5.5" /><circle cx="39" cy="33" r="5.5" /><path d="M30.5 33 L33.5 33" /></g>;
  if (style === "shades") return <g fill="#111"><rect x="18" y="29" width="12" height="7" rx="2" /><rect x="34" y="29" width="12" height="7" rx="2" /><rect x="29" y="31" width="6" height="1.6" /></g>;
  if (style === "crown") return <path d="M18 16 L22 4 L27 12 L32 2 L37 12 L42 4 L46 16 Z" fill="#ffd84a" stroke="#b8860b" strokeWidth="1" />;
  if (style === "cap") return <g><path d="M14 24 C14 10 50 10 50 24 Z" fill="#ff5a4f" /><rect x="38" y="21" width="18" height="4" rx="2" fill="#c43c33" /></g>;
  if (style === "headset") return <g fill="none" stroke="#333" strokeWidth="2.4"><path d="M12 34 C12 8 52 8 52 34" /><rect x="8" y="30" width="6" height="10" rx="2" fill="#333" /><rect x="50" y="30" width="6" height="10" rx="2" fill="#333" /><path d="M11 40 Q14 48 24 46" strokeWidth="1.6" /></g>;
  return null;
}

// The face itself. Inside another SVG (the map), pass x and y; it nests as its own <svg>.
export function Face({ face, size = 40, x, y, title }) {
  const f = { skin: FACE_PARTS.skin[1], hair: "short", hairColor: FACE_PARTS.hairColor[0], eyes: "dots", mouth: "smile", extra: "none", ...face };
  return (
    <svg className="cx-face-svg" viewBox="0 0 64 64" width={size} height={size} x={x} y={y} role="img" aria-label={title || "A leader's face"}>
      {f.hair === "long" && <Hair style="long" color={f.hairColor} />}
      <ellipse cx="32" cy="34" rx="18" ry="20" fill={f.skin} />
      <circle cx="14" cy="35" r="3.5" fill={f.skin} />
      <circle cx="50" cy="35" r="3.5" fill={f.skin} />
      {f.hair !== "long" && <Hair style={f.hair} color={f.hairColor} />}
      {f.hair === "long" && <path d="M14 28 C14 14 50 14 50 28 C46 21 18 21 14 28 Z" fill={f.hairColor} />}
      <Eyes style={f.eyes} />
      <Mouth style={f.mouth} />
      <Extra style={f.extra} />
    </svg>
  );
}

// A player's picture wherever it appears: the face they made, or the emoji the game gave a country it runs.
export function Avatar({ p, size = 22 }) {
  if (p?.face) return <Face face={p.face} size={size} title={p.name} />;
  return <span className="cx-emoji" aria-hidden="true">{p?.avatar}</span>;
}

// The face maker in the setup.
export function FaceMaker({ face, onChange }) {
  return (
    <div className="cx-facemaker">
      <div className="cx-face-preview"><Face face={face} size={112} /><button type="button" className="cx-btn is-ghost" onClick={() => onChange(randomFace())}>Shuffle</button></div>
      <div className="cx-face-parts">
        {Object.entries(FACE_PARTS).map(([part, options]) => (
          <div key={part} className="cx-face-row">
            <span>{PART_LABELS[part]}</span>
            <div className="cx-face-opts">
              {options.map((o) => (
                <button key={o} type="button" className={face[part] === o ? "is-on" : ""} onClick={() => onChange({ ...face, [part]: o })} aria-label={`${PART_LABELS[part]}: ${o}`} title={o}>
                  {part === "skin" || part === "hairColor" ? <i className="cx-swatch" style={{ background: o }} /> : <Face face={{ ...face, [part]: o }} size={30} />}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

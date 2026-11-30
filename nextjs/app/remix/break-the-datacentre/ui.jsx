export function Screen({ eyebrow, title, tone, children }) {
  return (
    <section className={`bdx-screen is-${tone}`}>
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function Meter({ label, value, tone, marks }) {
  return (
    <div className={`bdx-meter is-${tone}`}>
      <div className="bdx-meter-top"><span>{label}</span><strong>{value}%</strong></div>
      <div className="bdx-bar"><i style={{ width: `${value}%` }} />{marks?.map(([at]) => <b key={at} style={{ left: `${at}%` }} />)}</div>
    </div>
  );
}

// A numbered list of steps, used on the screens between parts.
export function Steps({ items }) {
  return <ol className="bdx-steps">{items.map(([title, text], i) => <li key={i}><strong>{title}</strong> {text}</li>)}</ol>;
}

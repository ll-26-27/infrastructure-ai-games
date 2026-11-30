export function Screen({ eyebrow, title, tone, children }) {
  return (
    <section className={`bd-screen is-${tone}`}>
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function Meter({ label, value, tone, marks }) {
  return (
    <div className={`bd-meter is-${tone}`}>
      <div className="bd-meter-top"><span>{label}</span><strong>{value}%</strong></div>
      <div className="bd-bar"><i style={{ width: `${value}%` }} />{marks?.map(([at]) => <b key={at} style={{ left: `${at}%` }} />)}</div>
    </div>
  );
}

// A numbered list of steps, used on the screens between parts.
export function Steps({ items }) {
  return <ol className="bd-steps">{items.map(([title, text]) => <li key={title}><strong>{title}</strong> {text}</li>)}</ol>;
}

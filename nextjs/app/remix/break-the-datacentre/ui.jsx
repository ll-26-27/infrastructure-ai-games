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

// The Ledger, the town's paper (from the CNA game): a front page from writePaper or writeMorning in paper.mjs.
const recHref = (rec) => `/database/world/${rec[0]}#${rec[1]}`;
export function Ledger({ paper }) {
  return (
    <div className="bdx-paper">
      <div className="bdx-paper-mast"><span>{paper.masthead}</span><span>{paper.week}</span></div>
      <h3>{paper.headline}</h3>
      {paper.dek && <p className="bdx-paper-dek">{paper.dek}</p>}
      {paper.figures && <p className="bdx-paper-figures">{paper.figures}</p>}
      {paper.rec && <p className="bdx-paper-rec">The real case: <a href={recHref(paper.rec)} target="_blank" rel="noreferrer">{paper.rec[2]}</a></p>}
      {paper.stories?.length > 0 && (
        <div className="bdx-paper-stories">
          {paper.stories.map((st, i) => <div key={i}><span className="bdx-paper-kicker">{st.kicker}</span><h4>{st.title}</h4>{st.body && <p>{st.body}</p>}{st.rec && <p className="bdx-paper-rec">The real case: <a href={recHref(st.rec)} target="_blank" rel="noreferrer">{st.rec[2]}</a></p>}</div>)}
        </div>
      )}
    </div>
  );
}

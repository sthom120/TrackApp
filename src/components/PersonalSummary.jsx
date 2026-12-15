export default function PersonalSummary({items}) {
  if (!items.length) return null;
  return <section className="card">
    <h3>Other measurements</h3>
    {items.map(g => <p key={g.key}>
      <strong>{g.label}</strong><br/>{g.scope} · {g.type} · {g.count} answered
      {g.n > 0 && <><br/>Average {Number(g.average.toFixed(2))} {g.unit} · n = {g.n}</>}
    </p>)}
  </section>;
}

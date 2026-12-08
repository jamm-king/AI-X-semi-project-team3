export default function SummaryCard({ title, field, color, summary, children }) {
  const max = Math.max(1, ...summary.bars.map((bar) => Math.abs(bar[field])));
  return (
    <div className="dashboard-summary-card">
      <h3>{title}</h3>
      <h2>{summary[field].toLocaleString()}개</h2>
      {children}
      <div className="summary-bar-grid">
        {summary.bars.map((bar, index) => (
          <div
            key={bar.label}
            className={`bar ${color} ${index === summary.bars.length - 1 ? "" : "transparent"}`}
            title={`${bar.label} · ${bar[field].toLocaleString()}개`}
            aria-label={`${bar.label} ${bar[field].toLocaleString()}개`}
            role="img"
            style={{ height: (Math.max(0, bar[field]) / max) * 100 + "%" }}
          />
        ))}
      </div>
    </div>
  );
}

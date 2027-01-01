export function Bar({ value, max = 100, label, onDark = false }) {
  const width = max ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={`bar-track${onDark ? " on-dark" : ""}`} title={label}>
      <div className="bar-fill" style={{ width: `${width}%` }} />
    </div>
  );
}

export function StatusChip({ status }) {
  return <span className={`chip chip-${status.toLowerCase()}`}>{status}</span>;
}

const RESULT = { strong: "Strong", partial: "Partial", none: "No proof" };
export function ResultChip({ result }) {
  return <span className={`chip chip-${result}`}>{RESULT[result]}</span>;
}

export function ErrorNote({ children, onRetry }) {
  if (!children) return null;
  return (
    <div className="error-note" role="alert">
      <span>{children}</span>
      {onRetry && (
        <button type="button" className="btn-ghost" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

// Shows a loading line, or the error when loading failed.
export function Pending({ error, onRetry }) {
  return error ? <ErrorNote onRetry={onRetry}>{error}</ErrorNote> : <p role="status">Loading…</p>;
}

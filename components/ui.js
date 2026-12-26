export function fmtAvg(n) {
  if (n === null || n === undefined) return "—";
  return (Math.round(Number(n) * 10) / 10).toString();
}

export function ScorePair({ scores, size }) {
  const o = scores?.avg_overall ?? null;
  const g = scores?.avg_gf ?? null;
  const n = scores?.review_count ?? 0;
  return (
    <div className="rcard-scores">
      <div className="score-box">
        <div className="score-label">Overall</div>
        <div className={"score-num overall-num " + (o === null ? "none" : "")} style={size ? { fontSize: size } : {}}>
          {fmtAvg(o)}{o !== null && <span className="of">/10</span>}
        </div>
        <div className="rcount">{n} review{n !== 1 ? "s" : ""}</div>
      </div>
      <div className="score-box">
        <div className="score-label">GF Safety</div>
        <div className={"score-num gf-num " + (g === null ? "none" : "")} style={size ? { fontSize: size } : {}}>
          {fmtAvg(g)}{g !== null && <span className="of">/10</span>}
        </div>
        <div className="rcount">{n ? "averaged" : "no ratings"}</div>
      </div>
    </div>
  );
}

export function monthYear(d) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

// Kitchens change, so older ratings get flagged.
export function LastReviewed({ date }) {
  if (!date) return null;
  const old = Date.now() - new Date(date).getTime() > 365 * 86400000;
  return <div className="last-reviewed">Last reviewed {monthYear(date)}{old ? ". Over a year ago, so check with the restaurant." : ""}</div>;
}

export function GlutenWarning({ scores }) {
  const bad = scores?.reacted_bad || 0;
  if (!bad) return null;
  return <div className="react-line"><span className="bad">⚠ {bad} {bad === 1 ? "person" : "people"} got glutened here</span></div>;
}

// Placeholder cards shown while places load.
export function Skeleton({ rows = 4 }) {
  return (
    <div className="rlist" role="status" aria-label="Loading">
      {[...Array(rows)].map((_, i) => <div key={i} className="skeleton"><i /><i /></div>)}
    </div>
  );
}

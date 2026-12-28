"use client";
import { useRouter } from "next/navigation";
import { fmtAvg, LastReviewed } from "./ui";

// Safety is the main score. Color matches the number, and a glutening report always shows as a warning.
export function SafetyBadge({ value, bad, big, label = "Safety" }) {
  const v = value == null ? null : Number(value);
  const tone = v == null ? "none" : v < 5 ? "low" : v < 7 || bad ? "mid" : "good";
  return (
    <div className={"safety-badge " + tone + (big ? " big" : "")}>
      <span className="n">{v == null ? "–" : fmtAvg(v)}</span>
      <span className="l">{bad ? "⚠ " : ""}{label}</span>
    </div>
  );
}

export function PlaceCard({ r, rank, note, safety, safetyLabel, foodLabel = "Overall", food, action, both }) {
  const router = useRouter();
  const bad = r.scores?.reacted_bad || 0;
  const overall = food !== undefined ? food : r.scores?.avg_overall;
  return (
    <div className="pc" onClick={() => router.push("/restaurant/" + r.id)}>
      <div className="pc-photo">
        <span>{(r.name || "?").charAt(0).toUpperCase()}</span>
        {r.photo && <img src={r.photo} alt="" loading="lazy" onError={e => { e.target.style.display = "none"; }} />}
        {rank != null && <b>{rank}</b>}
      </div>
      <div className="pc-body">
        <h3>{r.name}</h3>
        <div className="pc-meta">{[r.neighborhood, r.cuisine, r.miles != null && r.miles.toFixed(1) + " mi"].filter(Boolean).join(" · ")}</div>
        {!both && overall != null && <div className="pc-meta">{foodLabel} <b>{fmtAvg(overall)}</b>/10</div>}
        {r.features?.length > 0 && <div className="gf-features">{r.features.map(f => <span key={f} className="gf-feat">{f}</span>)}</div>}
        {bad > 0 && <div className="react-line"><span className="bad">{bad} {bad === 1 ? "person" : "people"} got glutened here</span></div>}
        {note}
        <LastReviewed date={r.lastReviewed} />
        {action}
      </div>
      <div className="pc-scores">
        <SafetyBadge value={safety !== undefined ? safety : r.scores?.avg_gf} bad={bad} label={safetyLabel} />
        {both && <div className="safety-badge food"><span className="n">{overall == null ? "–" : fmtAvg(overall)}</span><span className="l">Overall</span></div>}
      </div>
    </div>
  );
}

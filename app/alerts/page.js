"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "../../components/Header";
import { Skeleton } from "../../components/ui";
import { getMyProfile } from "../../lib/db";
import { getAlerts, markAlertsRead } from "../../lib/alerts";

export default function AlertsPage() {
  const [items, setItems] = useState(null);
  const [signedOut, setSignedOut] = useState(false);
  const router = useRouter();
  useEffect(() => {
    (async () => {
      const me = await getMyProfile();
      if (!me) { setSignedOut(true); return; }
      const a = await getAlerts(me.id, true);
      setItems(a); markAlertsRead(me.id, a);
    })();
  }, []);
  return (
    <div className="wrap">
      <Header />
      <div className="view">
        <h2 className="detail-name">Alerts</h2>
        <div className="last-reviewed" style={{ marginBottom: 20 }}>Glutening reports at your Want to go places, and new reviews from people you follow.</div>
        {signedOut ? <div className="empty"><div className="big">Sign in to see your alerts.</div><br /><button className="btn btn-sage" onClick={() => router.push("/login")}>Sign in</button></div>
          : items === null ? <Skeleton />
          : items.length === 0 ? <div className="empty"><div className="big">No alerts yet.</div>Follow people and save places you want to try, and news about them shows up here.</div>
          : <div className="rlist">{items.map(a => (
              <button key={a.key} className={"alert-row " + a.kind + (a.unread ? " unread" : "")} onClick={() => router.push("/restaurant/" + a.restaurantId)}>
                <span>{a.kind === "bad"
                  ? <><b>⚠ Someone got glutened at {a.place}</b>, which is on your Want to go list.</>
                  : <><b>{a.who}</b> reviewed <b>{a.place}</b>{a.safety != null && ` and scored it ${a.safety}/10 for safety`}.</>}</span>
                <small>{a.unread ? "New · " : ""}{new Date(a.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</small>
              </button>))}</div>}
      </div>
    </div>
  );
}

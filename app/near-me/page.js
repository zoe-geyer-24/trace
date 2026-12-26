"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "../../components/Header";
import { Skeleton } from "../../components/ui";
import { PlaceCard } from "../../components/PlaceCard";
import { getBlockedIds } from "../../lib/moderation";
import { getRestaurants, withPhotos } from "../../lib/db";

export default function NearMePage() {
  const [status, setStatus] = useState("locating");
  const [best, setBest] = useState([]);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const rests = await getRestaurants();
      if (!navigator.geolocation) { setStatus("error"); return; }
      navigator.geolocation.getCurrentPosition(async pos => {
        const { latitude, longitude } = pos.coords;
        const dist = (la, ln) => {
          const toRad = d => d * Math.PI / 180, R = 3958.8;
          const dLat = toRad(la - latitude), dLng = toRad(ln - longitude);
          const a = Math.sin(dLat/2)**2 + Math.cos(toRad(latitude)) * Math.cos(toRad(la)) * Math.sin(dLng/2)**2;
          return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        };
        const items = rests
          .filter(r => typeof r.lat === "number" && typeof r.lng === "number")
          .filter(r => r.scores && r.scores.review_count > 0 && r.scores.avg_gf != null && r.scores.avg_overall != null)
          .map(r => ({
            ...r,
            _dist: dist(r.lat, r.lng),
            _combined: (Number(r.scores.avg_gf) * 0.5) + (Number(r.scores.avg_overall) * 0.5)
          }))
          .filter(r => r._dist <= 2 && r.scores.avg_gf >= 7 && !r.scores.reacted_bad)
          .sort((a, b) => b._combined - a._combined)
          .slice(0, 5);
        setBest(await withPhotos(items.map(r => ({ ...r, miles: r._dist })), await getBlockedIds()));
        setStatus("ready");
      }, () => setStatus("denied"));
    })();
  }, []);

  return (
    <div className="wrap">
      <Header />
      <div className="view">
        <div className="back"><button className="btn-link" onClick={() => router.push("/map")}>← Back to map</button></div>

        <div className="near-hero">
          <div className="near-eyebrow">Within two miles of you</div>
          <h2 className="near-title">The best places near you</h2>
          <div className="near-sub">Safety score of 7 or higher and no glutening reports, ranked on food and safety together.</div>
        </div>

        {status === "locating" && <Skeleton rows={3} />}
        {status === "denied" && <div className="empty"><div className="big">Location blocked.</div>Trace needs your location to find nearby places. Allow it in your browser settings and reload.</div>}
        {status === "error" && <div className="empty"><div className="big">Location unavailable.</div>Your browser doesn't support location.</div>}

        {status === "ready" && (
          best.length === 0
            ? <div className="empty"><div className="big">Nothing safe enough near you yet.</div>No places within 2 miles have a safety score of 7 or higher with no glutening reports. Search a restaurant nearby and be the first to rate it.</div>
            : <div className="near-list">
                {best.map((r, i) => <PlaceCard key={r.id} r={r} rank={i + 1} />)}
              </div>
        )}
      </div>
    </div>
  );
}

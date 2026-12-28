"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "../components/Header";
import { PlaceCard } from "../components/PlaceCard";
import { getBlockedIds } from "../lib/moderation";
import { Skeleton } from "../components/ui";
import {
  findOrCreateFromFoursquare, getMyProfile,
  getPeople, getFollowing, follow, unfollow, getGlutenFriendly, withPhotos
} from "../lib/db";

const RECENT_KEY = { restaurants: "trace_recent_rest", people: "trace_recent_people" };
function loadRecents(mode) { try { return JSON.parse(localStorage.getItem(RECENT_KEY[mode]) || "[]"); } catch { return []; } }
function saveRecent(mode, term) {
  if (!term || !term.trim()) return;
  try {
    const cur = loadRecents(mode).filter(t => t.toLowerCase() !== term.toLowerCase());
    cur.unshift(term.trim());
    localStorage.setItem(RECENT_KEY[mode], JSON.stringify(cur.slice(0, 6)));
  } catch {}
}

const SENS = ["All", "Celiac disease", "Non-celiac gluten sensitivity", "Wheat allergy", "Gluten ataxia", "Dermatitis herpetiformis", "Avoiding by choice"];

const FILTERS = ["Dedicated GF kitchen", "Dedicated fryer"];
const DISTANCES = [1, 3, 10];

// Best in both: ranks by the two scores together. The list only holds places rated 8+ for safety
// with no glutening reports, so great food can't lift an unsafe place onto it. Ties go to the safer one.
function bestOfBoth(a, b) {
  const total = r => Number(r.scores?.avg_gf ?? 0) + Number(r.scores?.avg_overall ?? 0);
  return total(b) - total(a) || (b.scores?.avg_gf ?? 0) - (a.scores?.avg_gf ?? 0)
    || (b.scores?.review_count ?? 0) - (a.scores?.review_count ?? 0);
}

function milesBetween(a, b) {
  const rad = d => d * Math.PI / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export default function SearchPage() {
  const [me, setMe] = useState(null);
  const [checked, setChecked] = useState(false);
  const [people, setPeople] = useState([]);
  const [following, setFollowing] = useState([]);
  const [safest, setSafest] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [needs, setNeeds] = useState([]);
  const [within, setWithin] = useState(null);
  const [here, setHere] = useState(null); // exact position, used on this device only
  const [geo, setGeo] = useState("idle");

  // search-mode state
  const [searchOpen, setSearchOpen] = useState(false);
  const [smode, setSmode] = useState("restaurants");
  const [term, setTerm] = useState("");
  const [fsqResults, setFsqResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [recents, setRecents] = useState([]);
  const [sensFilter, setSensFilter] = useState("All");
  const [loc, setLoc] = useState(null); // rough location, only kept in memory
  const [nearMe, setNearMe] = useState(true);
  const debounceRef = useRef(null);
  const router = useRouter();

  useEffect(() => {
    (async () => { const [list, blocked] = await Promise.all([getGlutenFriendly(), getBlockedIds()]); setSafest((await withPhotos(list, blocked)).sort(bestOfBoth)); })();
    getMyProfile().then(async p => { setMe(p); setChecked(true); if (p) setFollowing(await getFollowing(p.id)); });
    getPeople().then(setPeople);
  }, []);

  useEffect(() => { setRecents(loadRecents(smode)); setTerm(""); setFsqResults([]); }, [smode]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (smode !== "restaurants" || term.trim().length < 2) { setFsqResults([]); return; }
    setSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch("/api/search?q=" + encodeURIComponent(term) + (loc && nearMe ? "&lat=" + loc.lat + "&lng=" + loc.lng : ""));
        const data = await res.json();
        setFsqResults(data.results || []);
        setSearchFailed(!!data.error);
      } catch { setFsqResults([]); setSearchFailed(true); }
      setSearching(false);
    }, 300);
  }, [term, smode, loc, nearMe]);

  async function pickPlace(p) {
    saveRecent("restaurants", term);
    const rec = await findOrCreateFromFoursquare(p);
    if (rec && rec.id) router.push("/restaurant/" + rec.id);
    else if (rec && rec.error) alert("Sorry — couldn't open that place. " + rec.error);
  }

  async function doFollow(uid) {
    if (!me) return router.push("/login");
    if (following.includes(uid)) await unfollow(me.id, uid); else await follow(me.id, uid);
    setFollowing(await getFollowing(me.id));
  }

  // Rounded to about half a mile: close enough for search, not a precise position.
  function locate() {
    if (here) return;
    if (!navigator.geolocation) { setGeo("denied"); return; }
    setGeo("locating");
    navigator.geolocation.getCurrentPosition(
      pos => {
        const { latitude, longitude } = pos.coords;
        setHere({ lat: latitude, lng: longitude });
        setLoc({ lat: latitude.toFixed(2), lng: longitude.toFixed(2) });
        setGeo("ready");
      },
      () => setGeo("denied"), { timeout: 8000, maximumAge: 600000 }
    );
  }

  function openSearch() { locate(); setSearchOpen(true); setSmode("restaurants"); setTerm(""); setFsqResults([]); }
  function closeSearch() { setSearchOpen(false); setTerm(""); setFsqResults([]); }

  const matchSens = p => sensFilter === "All" || p.sensitivity === sensFilter;
  const peopleMatches = people.filter(p =>
    matchSens(p) && term.trim().length >= 1 && (p.username || "").toLowerCase().includes(term.trim().toLowerCase())
  );
  const suggestedPeople = people.filter(p => (!me || p.id !== me.id) && matchSens(p)).slice(0, 8);

  const PersonRow = ({ p }) => {
    const isMe = me && me.id === p.id;
    const amFollowing = following.includes(p.id);
    return (
      <div className="person">
        <div style={{ display: "flex", alignItems: "center", gap: 14, cursor: "pointer" }} onClick={() => router.push("/u/" + encodeURIComponent(p.username))}>
          {p.avatar_url
            ? <img className="pavatar" src={p.avatar_url} alt="" style={{ width: 48, height: 48 }} />
            : <div className="pavatar pavatar-ph" style={{ width: 48, height: 48, fontSize: 20 }}>{(p.username || "?").charAt(0).toUpperCase()}</div>}
          <div>
            <div className="pname">{p.username}</div>
            <div className="psens">{p.sensitivity}</div>
            <div className="pmeta">{p.reviewCount} place{p.reviewCount !== 1 ? "s" : ""} rated</div>
          </div>
        </div>
        {!isMe && <button className={"follow-mini " + (amFollowing ? "on" : "")} onClick={() => doFollow(p.id)}>{amFollowing ? "Following" : "Follow"}</button>}
      </div>
    );
  };

  // ---- SEARCH TAKEOVER ----
  if (searchOpen) {
    return (
      <div className="wrap">
        <Header />
        <div className="view">
          <div className="search-head">
            <input autoFocus className="search" style={{ flex: 1 }} value={term} onChange={e => setTerm(e.target.value)}
              placeholder={smode === "restaurants" ? "Search restaurants…" : "Search people…"} />
            <button className="btn-link" onClick={closeSearch}>Cancel</button>
          </div>

          <div className="map-toggle" style={{ marginBottom: 20 }}>
            <button className={"gf " + (smode === "restaurants" ? "on" : "")} onClick={() => setSmode("restaurants")}>Restaurants</button>
            <button className={"overall " + (smode === "people" ? "on" : "")} onClick={() => setSmode("people")}>People</button>
          </div>

          {smode === "restaurants" && (
            <div className="sub" style={{ marginBottom: 16 }}>
              {loc && nearMe ? "Searching near you. " : "Searching in NYC. "}
              {loc && <button className="btn-link" onClick={() => setNearMe(!nearMe)}>{nearMe ? "Search NYC instead" : "Search near me"}</button>}
            </div>
          )}

          {smode === "people" && (
            <div className="sens-chips">
              {SENS.map(s => (
                <button key={s} className={"sens-chip " + (sensFilter === s ? "on" : "")} onClick={() => setSensFilter(s)}>{s === "Non-celiac gluten sensitivity" ? "NCGS" : s}</button>
              ))}
            </div>
          )}

          {term.trim().length < 2 ? (
            <>
              {recents.length > 0 && <>
                <div className="list-head" style={{ marginTop: 0 }}>Recent searches</div>
                <div className="rlist" style={{ marginBottom: 24 }}>
                  {recents.map((t, i) => (
                    <div key={i} className="rcard" style={{ padding: "14px 20px" }} onClick={() => setTerm(t)}>
                      <div className="rcard-name" style={{ fontSize: 16 }}>↩ {t}</div>
                    </div>
                  ))}
                </div>
              </>}
              <div className="list-head" style={{ marginTop: recents.length ? 0 : 0 }}>Suggested people to follow</div>
              {suggestedPeople.length
                ? <div className="rlist">{suggestedPeople.map(p => <PersonRow key={p.id} p={p} />)}</div>
                : <div className="list-empty">No one to suggest yet.</div>}
            </>
          ) : smode === "restaurants" ? (
            <>
              {searching && <Skeleton rows={3} />}
              {!searching && fsqResults.length === 0 && <div className="list-empty">{searchFailed ? "Search isn't working right now. Check your connection and try again." : "No matches found. Check the spelling or try a shorter name."}</div>}
              <div className="rlist">
                {fsqResults.map(p => (
                  <div key={p.fsq_id} className="rcard" onClick={() => pickPlace(p)}>
                    <div><h3 className="rcard-name">{p.name}</h3>
                      <div className="rcard-meta">{p.address || p.neighborhood}</div></div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            peopleMatches.length
              ? <div className="rlist">{peopleMatches.map(p => <PersonRow key={p.id} p={p} />)}</div>
              : <div className="list-empty">No people match “{term}”.</div>
          )}
        </div>
      </div>
    );
  }

  const toggleNeed = f => setNeeds(needs.includes(f) ? needs.filter(x => x !== f) : [...needs, f]);
  function pickDistance(d) { if (within === d) { setWithin(null); return; } setWithin(d); locate(); }

  const places = (safest || [])
    .map(r => ({ ...r, miles: here && r.lat != null && r.lng != null ? milesBetween(here, r) : null }))
    .filter(r => needs.every(f => r.features.includes(f)))
    .filter(r => !within || !here || (r.miles != null && r.miles <= within));
  const filtering = needs.length > 0 || within;

  // ---- MAIN SEARCH PAGE ----
  return (
    <div className="wrap">
      <Header />
      <div className="view">
        <div className="search-trigger" onClick={openSearch}>
          <span className="search-trigger-icon">⚲</span>
          Search restaurants or people…
        </div>

        {checked && !me && <div className="welcome">
          <h2>Find food you can trust</h2>
          <p>Every restaurant gets two scores from people who avoid gluten: how good it is, and how safe it is.</p>
          <div><button className="btn btn-sage" onClick={() => router.push("/login?new=1")}>Create account</button>
            <button className="btn btn-ghost" onClick={() => router.push("/login")}>Sign in</button></div>
        </div>}
        <div className="list-head" style={{ marginTop: 0 }}>Safest and most delicious</div>
        <div className="sub" style={{ marginBottom: 16 }}>Best in both scores first. Every place here is rated 8 or higher for gluten safety, with no reports of anyone getting glutened.</div>
        <div className="sens-chips">
          {FILTERS.map(f => <button key={f} aria-pressed={needs.includes(f)} className={"sens-chip " + (needs.includes(f) ? "on" : "")} onClick={() => toggleNeed(f)}>{f}</button>)}
          {DISTANCES.map(d => <button key={d} aria-pressed={within === d} className={"sens-chip " + (within === d ? "on" : "")} onClick={() => pickDistance(d)}>Within {d} mi</button>)}
        </div>
        {within && geo === "locating" && <div className="last-reviewed" style={{ marginBottom: 14 }}>Finding you…</div>}
        {within && geo === "denied" && <div className="err" style={{ marginBottom: 14 }}>Trace can't see your location, so distance isn't being filtered. Allow location in your settings, then try again.</div>}
        {safest === null
          ? <Skeleton />
          : places.length === 0 && filtering
            ? <div className="empty"><div className="big">Nothing matches those filters.</div>Try turning one off or picking a longer distance.</div>
          : safest.length === 0
            ? <div className="empty"><div className="big">No places qualify yet.</div>Search for a restaurant above and be the first to rate it.</div>
            : <div className="rlist">{(showAll ? places : places.slice(0, 10)).map((r, i) => <PlaceCard key={r.id} r={r} rank={i + 1} both />)}</div>}
        {!showAll && places.length > 10 && <button className="btn-link" style={{ marginTop: 16 }} onClick={() => setShowAll(true)}>Show all {places.length}</button>}
      </div>
    </div>
  );
}

"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getMyProfile, signOut } from "../lib/db";
import { getAlerts } from "../lib/alerts";

const ICONS = {
  "/": <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  "/map": <><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21Z" /><circle cx="12" cy="9.500" r="2.500" /></>,
  "/recommendations": <path d="M12 20s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7.200a4.300 4.300 0 0 1 7.500 2.600C19.500 15.400 12 20 12 20Z" />,
  "/following": <><circle cx="9" cy="8" r="3.500" /><path d="M2.500 20c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6" /><path d="M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.400c2.200.8 3.500 2.900 3.500 5.600" /></>,
  "/account": <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.600-7 8-7s8 3 8 7" /></>,
};
const TABS = [["/", "Search"], ["/map", "Map"], ["/recommendations", "For You"], ["/following", "Following"], ["/account", "My account"]];

// Tells people when something failed to load instead of showing an empty page.
function ConnectionNotice() {
  const [offline, setOffline] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    const onFail = e => { if (e.reason?.name === "LoadError") { e.preventDefault(); setFailed(true); } };
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    window.addEventListener("unhandledrejection", onFail);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
      window.removeEventListener("unhandledrejection", onFail);
    };
  }, []);
  if (!offline && !failed) return null;
  return (
    <div className="notice" role="alert">
      <span>{offline ? "You're offline. Ratings may be missing or out of date." : "Trace couldn't load everything."}</span>
      <button onClick={() => window.location.reload()}>Try again</button>
    </div>
  );
}

export default function Header() {
  const [me, setMe] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [unread, setUnread] = useState(0);
  const path = usePathname();
  const router = useRouter();

  useEffect(() => { getMyProfile().then(p => { setMe(p); setLoaded(true); }); }, [path]);

  useEffect(() => {
    if (!me) { setUnread(0); return; }
    let live = true;
    const clear = () => { live = false; setUnread(0); };
    window.addEventListener("trace-alerts-read", clear);
    if (path !== "/alerts") getAlerts(me.id).then(a => { if (live) setUnread(a.filter(x => x.unread).length); }).catch(() => {});
    return () => { live = false; window.removeEventListener("trace-alerts-read", clear); };
  }, [me, path]);

  async function handleSignOut() { await signOut(); setMe(null); router.push("/"); router.refresh(); }

  // Inside the iOS app there is no browser back button or swipe-back, so every page
  // that isn't a main tab gets a Back link. Pages with their own Back are skipped.
  const OWN_BACK = ["/restaurant/", "/near-me"];
  const showBack = !TABS.some(([href]) => href === path) && !OWN_BACK.some(pre => path.startsWith(pre));
  function goBack() {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push("/");
  }

  return (
    <>
      <header className="masthead">
        <div className="eyebrow">Gluten-free New York, rated by people who can't cheat</div>
        <h1 className="title"><Link href="/">Tra<span className="accent">ce</span></Link></h1>
        <div className="subtitle">Because the difference between safe and sorry is measured in traces. Two scores out of ten: how good, and how safe.</div>
        {loaded && !me && path !== "/login" && <Link className="masthead-signin" href="/login">Sign in</Link>}
        {me && <Link className="bell" href="/alerts" aria-label={unread ? `Alerts, ${unread} new` : "Alerts"}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V10.500a6 6 0 0 1 12 0V16l1.500 2h-15L6 16ZM10 20.500a2 2 0 0 0 4 0" /></svg>
          {unread > 0 && <b>{unread > 9 ? "9+" : unread}</b>}
        </Link>}
      </header>
      <nav className="nav" aria-label="Main">
        {TABS.map(([href, label]) => (
          <Link key={href} href={href} className={path === href ? "on" : ""} aria-current={path === href ? "page" : undefined}>
            <svg className="tab-icon" viewBox="0 0 24 24" aria-hidden="true">{ICONS[href]}</svg>
            <span>{label}</span>
          </Link>
        ))}
        <span className="who">
          {loaded && (me
            ? <>Signed in as <b>{me.username}</b> · <button className="btn-link" onClick={handleSignOut}>Sign out</button></>
            : <Link className="btn-link" href="/login">Sign in / sign up</Link>)}
        </span>
      </nav>
      <ConnectionNotice />
      {showBack && <div className="back header-back"><button className="btn-link" onClick={goBack}>← Back</button></div>}
    </>
  );
}

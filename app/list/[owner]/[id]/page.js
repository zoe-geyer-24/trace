"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Header from "../../../../components/Header";
import { Skeleton } from "../../../../components/ui";
import { PlaceCard } from "../../../../components/PlaceCard";
import { ModerationLinks } from "../../../../components/Moderation";
import { getRestaurants, getMyProfile, withPhotos } from "../../../../lib/db";
import { getBlockedIds } from "../../../../lib/moderation";
import { setInList, deleteList, shareLink, listPath } from "../../../../lib/lists";

export default function ListPage() {
  const { owner, id } = useParams();
  const router = useRouter();
  const [list, setList] = useState(null);
  const [places, setPlaces] = useState(null);
  const [me, setMe] = useState(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  async function load() {
    const res = await fetch(`/api/lists?owner=${encodeURIComponent(owner)}&id=${encodeURIComponent(id)}`).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    if (!data.list) { setErr(data.error || "Couldn't load this list. Try again."); return; }
    const [all, p, blocked] = await Promise.all([getRestaurants(), getMyProfile(), getBlockedIds()]);
    setMe(p); setList(data.list);
    if (blocked.includes(owner)) { setErr("You've blocked the person who made this list."); return; }
    const found = data.list.places.map(pid => all.find(r => String(r.id) === pid)).filter(Boolean);
    setPlaces(await withPhotos(found, blocked));
  }
  useEffect(() => { load(); }, [owner, id]);

  const mine = me && me.id === owner;
  async function run(fn) { try { await fn(); return true; } catch (e) { setMsg(e.message); return false; } }

  if (err) return <div className="wrap"><Header /><div className="empty"><div className="big">{err}</div><br /><button className="btn btn-sage" onClick={() => router.push("/")}>Find a restaurant</button></div></div>;
  return (
    <div className="wrap">
      <Header />
      <div className="view">
        {!list ? <Skeleton /> : <>
          <h2 className="detail-name">{list.name}</h2>
          <div className="pc-meta">A list by {list.username}</div>
          <div className="detail-actions">
            <button className="btn btn-sage" onClick={async () => setMsg(await shareLink(list.name, listPath(owner, id)))}>Share list</button>
            {mine && <button className="btn btn-ghost" onClick={async () => { if (window.confirm(`Delete "${list.name}"? This can't be undone.`) && await run(() => deleteList(id))) router.push("/account"); }}>Delete list</button>}
          </div>
          {msg && <div className="last-reviewed" role="status">{msg}</div>}
          <div style={{ marginTop: 20 }}>
            {places === null ? <Skeleton /> : places.length === 0
              ? <div className="empty"><div className="big">This list is empty.</div>{mine ? "Open a restaurant and tap Add to list." : "Check back soon."}</div>
              : <div className="rlist">{places.map(r => <PlaceCard key={r.id} r={r} action={mine &&
                  <button className="btn-link quiet" onClick={async e => { e.stopPropagation(); if (await run(() => setInList(id, String(r.id), false))) setPlaces(p => p.filter(x => x.id !== r.id)); }}>Remove</button>} />)}</div>}
          </div>
          {!mine && <div style={{ marginTop: 28 }}><ModerationLinks targetType="user" targetId={owner} targetUserId={owner} targetLabel={`the list "${list.name}" by ${list.username}`} username={list.username} me={me} onBlocked={() => router.push("/")} /></div>}
        </>}
      </div>
    </div>
  );
}

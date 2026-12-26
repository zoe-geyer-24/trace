"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "../../components/Header";
import Link from "next/link";
import { PlaceCard } from "../../components/PlaceCard";
import { NewList } from "../../components/Lists";
import { getCustomLists, createList, shareLink, listPath } from "../../lib/lists";
import {
  getMyProfile, getMyLists, getFollowing, getFollowerCount,
  getRestaurants, uploadAvatar, updateProfile, getMyReviewedPlaces,
  deleteMyAccount, getAllProfiles, signOut, withPhotos
} from "../../lib/db";
import { getBlockedIds, unblockUser } from "../../lib/moderation";

const SENSITIVITIES = [
  "Celiac disease", "Non-celiac gluten sensitivity", "Wheat allergy",
  "Gluten ataxia", "Dermatitis herpetiformis", "Avoiding by choice"
];

export default function AccountPage() {
  const [me, setMe] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [reviewed, setReviewed] = useState([]);
  const [wantIds, setWantIds] = useState([]);
  const [followingN, setFollowingN] = useState(0);
  const [followerN, setFollowerN] = useState(0);
  const [rests, setRests] = useState([]);
  const [photos, setPhotos] = useState({});
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [shareMsg, setShareMsg] = useState("");
  const [tab, setTab] = useState("been");
  const [sortBy, setSortBy] = useState("overall");
  const [custom, setCustom] = useState(null);
  const [listErr, setListErr] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function load() {
    const p = await getMyProfile(); setMe(p); setLoaded(true);
    if (!p) return;
    // Fetch everything at once: each round trip can take a second on mobile networks.
    const [reviewed, lists, following, followerN, rests, blockedIds] = await Promise.all([
      getMyReviewedPlaces(p.id), getMyLists(p.id), getFollowing(p.id),
      getFollowerCount(p.id), getRestaurants(), getBlockedIds(),
    ]);
    setReviewed(reviewed);
    getCustomLists().then(setCustom).catch(e => { setCustom([]); setListErr(e.message); });
    setWantIds(lists.want);
    setFollowingN(following.length);
    setFollowerN(followerN);
    setRests(rests);
    const seenPhotos = await withPhotos([...reviewed, ...lists.want.map(id => rests.find(r => r.id === id)).filter(Boolean)], blockedIds);
    setPhotos(Object.fromEntries(seenPhotos.map(p => [p.id, p.photo])));
    if (blockedIds.length) {
      const all = await getAllProfiles();
      setBlockedUsers(blockedIds.map(id => all.find(u => u.id === id) || { id, username: "Deleted user" }));
    } else setBlockedUsers([]);
  }

  async function unblock(uid) {
    setBlockedUsers(list => list.filter(u => u.id !== uid)); // update instantly, then sync
    await unblockUser(uid); load();
  }
  useEffect(() => { load(); }, []);

  async function shareProfile() {
    setShareMsg(await shareLink("My Trace profile", "/u/" + encodeURIComponent(me.username)));
    setTimeout(() => setShareMsg(""), 2500);
  }
  async function newList(name) {
    setBusy(true); setListErr("");
    try { setCustom(await createList(name)); return true; } catch (e) { setListErr(e.message); return false; } finally { setBusy(false); }
  }

  if (loaded && !me) return (
    <div className="wrap"><Header />
      <div className="empty"><div className="big">You're not signed in.</div>Create an account to rate places and build your lists.<br /><br />
        <button className="btn btn-sage" onClick={() => router.push("/login?new=1")}>Create account</button></div>
    </div>
  );
  if (!me) return <div className="wrap"><Header /><div className="loading">Loading…</div></div>;

  const byId = id => rests.find(r => r.id === id);
  const wantPlaces = wantIds.map(byId).filter(Boolean);

  const been = reviewed.slice().sort(sortBy === "overall"
    ? (a, b) => (b.myOverall ?? -1) - (a.myOverall ?? -1)
    : (a, b) => (b.myGf ?? -1) - (a.myGf ?? -1));
  const pic = r => ({ ...r, photo: photos[r.id] });
  const TABS = [["been", "Been there", reviewed.length], ["want", "Want to go", wantPlaces.length], ["lists", "My lists", custom?.length ?? 0]];

  return (
    <div className="wrap">
      <Header />
      <div className="view">
        <div className="me-head">
          {me.avatar_url ? <img className="pavatar" src={me.avatar_url} alt="" /> : <div className="pavatar pavatar-ph">{me.username.charAt(0).toUpperCase()}</div>}
          <div>
            <h2>{me.username}</h2>
            <span className="psens-pill">{me.sensitivity}</span>
          </div>
        </div>
        {me.bio && <p className="me-bio">{me.bio}</p>}
        <div className="me-stats">
          <div><b>{reviewed.length}</b> rated</div>
          <Link href="/following"><b>{followingN}</b> following</Link>
          <div><b>{followerN}</b> {followerN === 1 ? "follower" : "followers"}</div>
        </div>
        <div className="me-actions">
          <button className="btn btn-ghost" onClick={() => setShowEdit(true)}>Edit profile</button>
          <button className="btn btn-ghost" onClick={shareProfile}>{shareMsg || "Share profile"}</button>
        </div>

        <div className="me-tabs" role="tablist">
          {TABS.map(([k, label, n]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{label} <small>{n}</small></button>)}
        </div>

        {tab === "been" && (been.length === 0
          ? <div className="empty"><div className="big">No reviews yet.</div>Rate a place and it shows up here.<br /><br /><button className="btn btn-sage" onClick={() => router.push("/")}>Find a place to rate</button></div>
          : <>
              <div className="sens-chips">
                <button className={"sens-chip " + (sortBy === "overall" ? "on" : "")} onClick={() => setSortBy("overall")}>My favorites first</button>
                <button className={"sens-chip " + (sortBy === "gf" ? "on" : "")} onClick={() => setSortBy("gf")}>Safest first</button>
              </div>
              <div className="rlist">{been.map((r, i) => <PlaceCard key={r.id} r={pic(r)} rank={i + 1} safety={r.myGf} food={r.myOverall} foodLabel="You gave it" />)}</div>
            </>)}

        {tab === "want" && (wantPlaces.length === 0
          ? <div className="empty"><div className="big">Nothing saved yet.</div>Tap Want to go on a restaurant. You'll get an alert if someone reports getting glutened there.</div>
          : <div className="rlist">{wantPlaces.map(r => <PlaceCard key={r.id} r={pic(r)} />)}</div>)}

        {tab === "lists" && <>
          <NewList onCreate={newList} busy={busy} />
          {listErr && <div className="err">{listErr}</div>}
          {custom?.length === 0 && !listErr && <div className="empty"><div className="big">Make your first list.</div>Try Safe pizza or Date night, then share it with friends.</div>}
          <div className="me-menu">{(custom || []).map(l => <Link key={l.id} href={listPath(me.id, l.id)}>{l.name}<small>{l.places.length} {l.places.length === 1 ? "place" : "places"}</small></Link>)}</div>
        </>}

        <h3 className="me-section">Settings</h3>
        <div className="me-menu">
          <Link href="/alerts">Alerts</Link>
          <Link href="/privacy">Privacy policy</Link>
          <button onClick={async () => { await signOut(); router.push("/"); router.refresh(); }}>Sign out</button>
          <button className="danger" onClick={() => setShowDelete(true)}>Delete account</button>
        </div>
        {blockedUsers.length > 0 && <>
          <h3 className="me-section">Blocked people</h3>
          <div className="me-menu">{blockedUsers.map(u => <div key={u.id}>{u.username}<button className="btn-link" onClick={() => unblock(u.id)}>Unblock</button></div>)}</div>
        </>}
      </div>

      {showEdit && <EditProfileModal me={me} onClose={() => setShowEdit(false)} onSaved={() => { setShowEdit(false); load(); }} />}
      {showDelete && <DeleteAccountModal onClose={() => setShowDelete(false)} onDeleted={() => { router.push("/"); router.refresh(); }} />}
    </div>
  );
}

function DeleteAccountModal({ onClose, onDeleted }) {
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [err, setErr] = useState("");

  async function handleDelete() {
    setDeleting(true); setErr("");
    const res = await deleteMyAccount();
    setDeleting(false);
    if (res.error) { setErr(res.error); return; }
    onDeleted();
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <h2>Delete account</h2>
        <div className="hint">
          This permanently deletes your account — your profile, reviews, photos, lists,
          and follows. It can't be undone.
        </div>
        <div className="field">
          <label>Type DELETE to confirm</label>
          <input value={confirmText} onChange={e => setConfirmText(e.target.value)} placeholder="DELETE" />
        </div>
        {err && <div className="err">{err}</div>}
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-sage" style={{ background: "#a33" }}
            onClick={handleDelete} disabled={confirmText !== "DELETE" || deleting}>
            {deleting ? "Deleting…" : "Delete my account"}
          </button>
        </div>
      </div>
    </div>
  );
}

function EditProfileModal({ me, onClose, onSaved }) {
  const [username, setUsername] = useState(me.username || "");
  const [sensitivity, setSensitivity] = useState(me.sensitivity || SENSITIVITIES[0]);
  const [bio, setBio] = useState(me.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(me.avatar_url || "");
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true); setErr("");
    const res = await uploadAvatar(file, me.id);
    setUploading(false);
    if (res.error) { setErr("Photo upload failed: " + res.error); return; }
    setAvatarUrl(res.url);
  }

  async function save() {
    if (!username.trim()) { setErr("Username can't be empty."); return; }
    setSaving(true); setErr("");
    const { error } = await updateProfile(me.id, {
      username: username.trim(),
      sensitivity,
      bio: bio.trim() || null,
      avatar_url: avatarUrl || null
    });
    setSaving(false);
    if (error) { setErr(error.includes("duplicate") ? "That username is taken." : error); return; }
    onSaved();
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <h2>Edit profile</h2>
        <div className="hint">This is what other celiacs see when they find you.</div>

        <div className="field">
          <label>Profile photo</label>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {avatarUrl
              ? <img className="pavatar" src={avatarUrl} alt="" style={{ width: 64, height: 64 }} />
              : <div className="pavatar pavatar-ph" style={{ width: 64, height: 64, fontSize: 26 }}>{(username || "?").charAt(0).toUpperCase()}</div>}
            <div style={{ flex: 1 }}>
              <input type="file" accept="image/*" onChange={handleFile} />
              {uploading && <div className="sub">Uploading…</div>}
              {avatarUrl && !uploading && <button className="btn-link" style={{ marginTop: 6 }} onClick={() => setAvatarUrl("")}>Remove photo</button>}
            </div>
          </div>
        </div>

        <div className="field"><label>Username</label><input value={username} onChange={e => setUsername(e.target.value)} /></div>

        <div className="field">
          <label>Your gluten sensitivity</label>
          <select value={sensitivity} onChange={e => setSensitivity(e.target.value)}>
            {SENSITIVITIES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div className="field">
          <label>Bio</label>
          <textarea value={bio} onChange={e => setBio(e.target.value)} placeholder="A line about how you eat — how careful you are, what you look for, where you're based." style={{ minHeight: 80 }} />
        </div>

        {err && <div className="err">{err}</div>}
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-sage" onClick={save} disabled={uploading || saving}>{saving ? "Saving…" : "Save profile"}</button>
        </div>
      </div>
    </div>
  );
}

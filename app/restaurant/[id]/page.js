"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Header from "../../../components/Header";
import { fmtAvg, monthYear, LastReviewed, Skeleton } from "../../../components/ui";
import {
  getRestaurant, getReviewsForRestaurant, getMyProfile,
  upsertReview, deleteReview, getMyLists, toggleList, getFollowing, follow, unfollow,
  uploadReviewPhoto, getMyRankedList, saveRanking
} from "../../../lib/db";
import { SafetyBadge } from "../../../components/PlaceCard";
import { AddToListModal } from "../../../components/Lists";
import { getBlockedIds, filterBlocked } from "../../../lib/moderation";
import { ModerationLinks } from "../../../components/Moderation";

export default function RestaurantPage() {
  const { id } = useParams();
  const router = useRouter();
  const [rest, setRest] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [me, setMe] = useState(null);
  const [lists, setLists] = useState({ want: [], been: [] });
  const [following, setFollowing] = useState([]);
  const [showReview, setShowReview] = useState(false);
  const [toast, setToast] = useState("");
  const [showLists, setShowLists] = useState(false);
  const [missing, setMissing] = useState(false);

  async function load() {
    const r = await getRestaurant(id);
    setRest(r); setMissing(!r);
    const blocked = await getBlockedIds();
    setReviews(filterBlocked(await getReviewsForRestaurant(id), blocked));
    const p = await getMyProfile(); setMe(p);
    if (p) { setLists(await getMyLists(p.id)); setFollowing(await getFollowing(p.id)); }
  }
  useEffect(() => { load(); }, [id]);

  if (!rest) return <div className="wrap"><Header />{missing ? <div className="empty"><div className="big">We couldn't open this restaurant.</div>Check your connection, or search for it again.<br /><br /><button className="btn btn-sage" onClick={() => router.push("/")}>Back to Search</button></div> : <div className="view"><Skeleton rows={3} /></div>}</div>;

  const s = rest.scores || {};
  const n = s.review_count || 0;
  const ok = s.reacted_ok || 0, bad = s.reacted_bad || 0;
  const onWant = lists.want.includes(rest.id);
  const myReview = me && reviews.find(r => r.user_id === me.id);

  const dishes = sortDishes(reviews);
  const lastBad = reviews.find(r => r.reaction === "bad"); // reviews are newest first

  // Scores from other people with the same sensitivity. Needs a few reviews to mean anything.
  const LIKE_ME_MIN = 3;
  const likeMe = me?.sensitivity
    ? reviews.filter(r => r.user_id !== me.id && r.gf_safety != null && r.profiles?.sensitivity === me.sensitivity) : [];
  const likeMeAvg = likeMe.length ? likeMe.reduce((t, r) => t + r.gf_safety, 0) / likeMe.length : null;
  const likeMeBad = likeMe.filter(r => r.reaction === "bad").length;
  const groupName = me?.sensitivity === "Avoiding by choice" ? "people avoiding gluten by choice" : "people with " + (me?.sensitivity || "").toLowerCase();

  function say(msg) { setToast(msg); setTimeout(() => setToast(""), 2500); }
  async function removeReview() {
    if (!window.confirm("Delete your review of " + rest.name + "? This can't be undone.")) return;
    await deleteReview(rest.id, me.id); say("Review deleted"); load();
  }
  const directions = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([rest.name, rest.neighborhood].filter(Boolean).join(", "));

  async function share() {
    const url = window.location.origin + "/restaurant/" + rest.id;
    const text = `${rest.name} on Trace` + (s.avg_gf != null ? `: GF safety ${fmtAvg(s.avg_gf)}/10, overall ${fmtAvg(s.avg_overall)}/10` : "")
      + (bad ? ` (${bad} got glutened)` : "");
    if (navigator.share) {
      try { await navigator.share({ title: rest.name, text, url }); return; }
      catch (e) { if (e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(text + " " + url); say("Link copied"); }
    catch { window.prompt("Copy this link:", url); }
  }

  const confidence = n === 0 ? "" : n < 3
    ? `based on only ${n} review${n !== 1 ? "s" : ""} — take with a grain of salt`
    : `averaged over ${n} reviews`;

  async function doToggleList(kind, on) { if (!me) return router.push("/login"); await toggleList(me.id, rest.id, kind, on); setLists(await getMyLists(me.id)); }
  async function doFollow(uid) {
    if (!me) return router.push("/login");
    if (following.includes(uid)) { await unfollow(me.id, uid); } else { await follow(me.id, uid); }
    setFollowing(await getFollowing(me.id));
  }

  return (
    <div className="wrap">
      <Header />
      <div className="view">
        <div className="back"><button className="btn-link" onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}>← Back</button></div>
        <div className="detail-head">
          <h2 className="detail-name">{rest.name}</h2>
          <div className="detail-meta">
            {rest.neighborhood}
          </div>
          {(rest.cuisine || rest.price) && (
            <div className="detail-cuisine-price">
              {rest.cuisine && <span>{rest.cuisine}</span>}
              {rest.cuisine && rest.price && <span className="dot">●</span>}
              {rest.price && <span className="price-tag">{"$".repeat(rest.price)}</span>}
            </div>
          )}
          <div className="hero-scores">
            <SafetyBadge value={s.avg_gf} bad={bad} big label="Gluten safety" />
            <div><div className="hero-food">{fmtAvg(s.avg_overall)}<span>/10 overall</span></div>
              <div className="pc-meta">{n} {n === 1 ? "review" : "reviews"}</div></div>
          </div>
          {(ok || bad) ? <div style={{ fontFamily: "'Helvetica Neue',Arial,sans-serif", fontSize: 13, marginTop: 14 }}>
            {ok ? <span style={{ color: "var(--sage)", fontWeight: 700 }}>{ok} ate safely</span> : null}
            {ok && bad ? " · " : null}
            {bad ? <span style={{ color: "var(--alarm)", fontWeight: 700 }}>{bad} got glutened</span> : null}
          </div> : null}
          {confidence && <div style={{ fontFamily: "'Helvetica Neue',Arial,sans-serif", fontSize: 12, color: "#8a7d6b", marginTop: 6 }}>{confidence}</div>}
          <LastReviewed date={reviews[0]?.created_at} />
          {bad > 0 && <div className="gluten-alert"><b>⚠ {bad} {bad === 1 ? "person" : "people"} reported getting glutened here</b>{lastBad ? `, most recently in a review from ${monthYear(lastBad.created_at)}` : ""}. Read the reviews before you go.</div>}
          {likeMe.length >= LIKE_ME_MIN && <div className="like-you">
            <b>{fmtAvg(likeMeAvg)}/10</b> GF safety from {likeMe.length} other {groupName}{likeMeBad > 0 && <span className="bad"> · {likeMeBad} got glutened</span>}
          </div>}
          <div className="detail-actions">
            <button className="btn btn-sage" onClick={() => me ? setShowReview(true) : router.push("/login")}>{myReview ? "Edit my review" : "+ Rate this place"}</button>
            <button className="btn btn-ghost" onClick={() => doToggleList("want", onWant)}>{onWant ? "✓ On want-to-go" : "Want to go"}</button>
            <button className="btn btn-ghost" onClick={share}>Share</button>
            <a className="btn btn-ghost" style={{ textAlign: "center" }} href={directions} target="_blank" rel="noopener noreferrer">Directions</a>
            <button className="btn btn-ghost" onClick={() => me ? setShowLists(true) : router.push("/login")}>Add to list</button>
          </div>
        </div>

        {(dishes.safe.length > 0 || dishes.risky.length > 0) && <section className="safe-order">
          {dishes.safe.length > 0 && <><h3>What people ate safely</h3>
            <ul>{dishes.safe.map(d => <li key={d.name}><span>{d.name}</span><small>{d.n} {d.n === 1 ? "person" : "people"}</small></li>)}</ul></>}
          {dishes.risky.length > 0 && <><h3 className="bad">⚠ Ordered by someone who got glutened</h3>
            <ul className="bad">{dishes.risky.map(d => <li key={d.name}><span>{d.name}</span></li>)}</ul></>}
          <p>From reviews, not the restaurant. Recipes and kitchens change, so tell your server you have celiac every time.</p>
        </section>}

        {(() => {
          const photos = reviews.filter(r => r.photo_url);
          if (!photos.length) return null;
          return (
            <>
              <div className="reviews-head">Photos from reviews</div>
              <div className="photo-gallery">
                {photos.map(r => (
                  <img key={r.id} className="gallery-photo" src={r.photo_url} alt="" onError={e => e.target.style.display = "none"} />
                ))}
              </div>
            </>
          );
        })()}

        {(() => {
          if (!me || !following.length) return null;
          const friendReviews = reviews.filter(r => following.includes(r.user_id));
          if (!friendReviews.length) return null;
          return (
            <>
              <div className="reviews-head">What your friends think</div>
              {friendReviews.map(r => <ReviewCard key={"f" + r.id} r={r} me={me} following={following} onFollow={doFollow} onBlocked={load} onDelete={removeReview} />)}
            </>
          );
        })()}

        <div className="reviews-head">What celiacs are saying</div>
        {reviews.length === 0
          ? <div className="empty"><div className="big">No reviews yet.</div>Be the first to rate it.</div>
          : reviews.map(r => <ReviewCard key={r.id} r={r} me={me} following={following} onFollow={doFollow} onBlocked={load}
              onDelete={removeReview} />)}
      </div>

      {showLists && <AddToListModal rest={rest} onClose={() => setShowLists(false)} />}
      {showReview && <ReviewModal rest={rest} me={me} existing={myReview}
        onClose={() => setShowReview(false)}
        onSaved={() => { setShowReview(false); say("Review saved"); load(); }} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

// Groups dishes from reviews by whether the person got sick. A dish anyone got sick after
// is never listed as eaten safely, even if other people were fine.
function sortDishes(reviews) {
  const all = {};
  reviews.forEach(r => {
    if (!r.ordered || (r.reaction !== "ok" && r.reaction !== "bad")) return;
    const mine = new Set(r.ordered.split(/[,;+\n]/).map(d => d.trim().replace(/^(the|a|an|and)\s+/i, "").replace(/[.!]+$/, "")).filter(d => d.length > 1 && d.length <= 60));
    mine.forEach(d => {
      const k = d.toLowerCase();
      const e = all[k] || (all[k] = { name: d.charAt(0).toUpperCase() + d.slice(1), n: 0, bad: false });
      if (r.reaction === "bad") e.bad = true; else e.n++;
    });
  });
  const list = Object.values(all);
  return { safe: list.filter(d => !d.bad).sort((a, b) => b.n - a.n).slice(0, 8), risky: list.filter(d => d.bad) };
}

function ReviewCard({ r, me, following, onFollow, onDelete, onBlocked }) {
  const tags = [];
  if (r.reaction === "ok") tags.push(["good", "✓ Ate safely, no reaction"]);
  if (r.reaction === "bad") tags.push(["bad", "⚠ Got glutened here"]);
  if (r.dedicated_kitchen) tags.push(["good", "✓ Dedicated GF kitchen"]);
  if (r.dedicated_fryer) tags.push(["good", "✓ Dedicated fryer"]);
  if (r.shared_fryer) tags.push(["bad", "⚠ Shared fryer"]);
  if (r.gf_menu) tags.push(["neutral", "GF menu"]);
  if (r.celiac_aware) tags.push(["good", "Celiac-aware staff"]);
  if (r.staff_unsure) tags.push(["bad", "⚠ Staff unsure — didn't feel safe"]);
  const prof = r.profiles || {};
  const mine = me && me.id === r.user_id;
  const amFollowing = following.includes(r.user_id);

  return (
    <div className="review">
      <div className="review-top">
        <div className="reviewer">
          <div className="name">{prof.username || "user"}
            {!mine && me && <button className={"follow-mini " + (amFollowing ? "on" : "")} onClick={() => onFollow(r.user_id)}>{amFollowing ? "Following" : "Follow"}</button>}
          </div>
          {prof.sensitivity && <div className="sens">{prof.sensitivity}</div>}
        </div>
        <div className="review-scores">
          <div className="score-box"><div className="score-label">Overall</div><div className="score-num overall-num">{r.overall}<span className="of">/10</span></div></div>
          <div className="score-box"><div className="score-label">GF Safety</div><div className="score-num gf-num">{r.gf_safety}<span className="of">/10</span></div></div>
        </div>
      </div>
      {tags.length > 0 && <div className="safety-tags">{tags.map((t, i) => <span key={i} className={"tag " + t[0]}>{t[1]}</span>)}</div>}
      {r.ordered && <div className="ordered"><span className="lbl">Ordered</span>{r.ordered}</div>}
      {r.body && <div className="review-body">{r.body}</div>}
      {r.photo_url && <img className="rev-photo" src={r.photo_url} alt="" onError={e => e.target.style.display = "none"} />}
      <div className="review-foot">
        <span>{new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
        {mine
          ? <button className="del" onClick={onDelete}>Delete mine</button>
          : <ModerationLinks targetType="review" targetId={r.id} targetUserId={r.user_id} targetLabel={(prof.username || "user") + "'s review"} username={prof.username} me={me} onBlocked={onBlocked} />}
      </div>
    </div>
  );
}

function ReviewModal({ rest, me, existing, onClose, onSaved }) {
  const [step, setStep] = useState("form");
  const [gf, setGf] = useState(existing?.gf_safety ?? "");
  const [reaction, setReaction] = useState(existing?.reaction ?? "");
  const [ordered, setOrdered] = useState(existing?.ordered ?? "");
  const [photoUrl, setPhotoUrl] = useState(existing?.photo_url ?? "");
  const [uploading, setUploading] = useState(false);
  const [body, setBody] = useState(existing?.body ?? "");
  const [flags, setFlags] = useState({
    dedicated_kitchen: existing?.dedicated_kitchen ?? false,
    dedicated_fryer: existing?.dedicated_fryer ?? false,
    shared_fryer: existing?.shared_fryer ?? false,
    gf_menu: existing?.gf_menu ?? false,
    celiac_aware: existing?.celiac_aware ?? false,
    staff_unsure: existing?.staff_unsure ?? false,
  });
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const [sentiment, setSentiment] = useState(existing?.sentiment ?? "");
  const [rankedList, setRankedList] = useState([]);
  const [cmpLo, setCmpLo] = useState(0);
  const [cmpHi, setCmpHi] = useState(0);
  const [group, setGroup] = useState([]);

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true); setErr("");
    const res = await uploadReviewPhoto(file, me.id);
    setUploading(false);
    if (res.error) { setErr("Photo upload failed: " + res.error); return; }
    setPhotoUrl(res.url);
  }

  // Some facts can't both be true, so checking one clears its opposite.
  const OPPOSITES = {
    shared_fryer: ["dedicated_fryer", "dedicated_kitchen"], dedicated_fryer: ["shared_fryer"], dedicated_kitchen: ["shared_fryer"],
    celiac_aware: ["staff_unsure"], staff_unsure: ["celiac_aware"],
  };
  function toggle(k) {
    const next = { ...flags, [k]: !flags[k] };
    if (next[k]) (OPPOSITES[k] || []).forEach(o => { next[o] = false; });
    setFlags(next);
  }
  const setReact = v => setReaction(reaction === v ? "" : v);

  // Move from the form to the sentiment step (after validating GF).
  function goToSentiment() {
    if ((flags.dedicated_fryer || flags.dedicated_kitchen) && flags.shared_fryer) { setErr("Your safety facts say the fryer is both dedicated and shared. Uncheck the one that's wrong."); return; }
    if (gf === "") { setErr("Choose a GF safety score first."); return; }
    setErr("");
    setStep("sentiment");
  }

  // Pick a sentiment, then set up comparisons within that group.
  async function pickSentiment(sv) {
    setSentiment(sv);
    const list = await getMyRankedList(me.id);
    // exclude this restaurant if re-reviewing
    const others = list.filter(x => x.restaurant_id !== rest.id);
    const sameGroup = others.filter(x => x.sentiment === sv);
    setRankedList(others);
    setGroup(sameGroup);
    if (sameGroup.length === 0) {
      // nothing to compare against — finalize immediately
      finalize(sv, others, sameGroup, 0);
    } else {
      setCmpLo(0); setCmpHi(sameGroup.length);
      setStep("compare");
    }
  }

  // Binary-search comparison. better = new place is better than the shown one.
  function answer(better) {
    const mid = Math.floor((cmpLo + cmpHi) / 2);
    let lo = cmpLo, hi = cmpHi;
    if (better) hi = mid; else lo = mid + 1;
    if (lo >= hi) {
      finalize(sentiment, rankedList, group, lo);
    } else {
      setCmpLo(lo); setCmpHi(hi);
    }
  }

  // Build the final ordering and save everything.
  async function finalize(sv, others, sameGroup, insertAt) {
    setSaving(true); setErr("");
    // Save the review row first (without overall — engine sets it).
    const rec = {
      restaurant_id: rest.id, user_id: me.id,
      overall: existing?.overall ?? 5, gf_safety: parseInt(gf),
      reaction: reaction || null, ordered: ordered.trim(),
      photo_url: photoUrl || null, body: body.trim(),
      sentiment: sv, ...flags
    };
    const { error } = await upsertReview(rec);
    if (error) { setSaving(false); setErr(error); return; }

    // Build global ordered list: liked group, then fine, then disliked.
    // Within the chosen sentiment group, insert this place at insertAt.
    const groupsOrder = ["liked", "fine", "disliked"];
    const byGroup = { liked: [], fine: [], disliked: [] };
    others.forEach(o => { (byGroup[o.sentiment] || byGroup.fine).push(o.restaurant_id); });
    const insertGroup = byGroup[sv] || byGroup.fine;
    insertGroup.splice(insertAt, 0, rest.id);

    const ordered2 = [];
    groupsOrder.forEach(g => byGroup[g].forEach(rid => ordered2.push({ restaurant_id: rid, sentiment: g })));

    await saveRanking(me.id, ordered2);
    setSaving(false);
    onSaved();
  }

  // ----- RENDER -----
  if (step === "sentiment") {
    return (
      <div className="modal-overlay">
        <div className="modal">
          <h2>How was {rest.name}?</h2>
          <div className="hint">This sets where it lands in your overall ranking.</div>
          <div className="sentiment-pick">
            <button disabled={saving} className="sent-btn liked" onClick={() => pickSentiment("liked")}>👍 Liked it</button>
            <button disabled={saving} className="sent-btn fine" onClick={() => pickSentiment("fine")}>😐 It was fine</button>
            <button disabled={saving} className="sent-btn disliked" onClick={() => pickSentiment("disliked")}>👎 Disliked it</button>
          </div>
          {err && <div className="err">{err}</div>}
          <div className="modal-actions"><button className="btn btn-ghost" onClick={() => setStep("form")}>← Back</button></div>
        </div>
      </div>
    );
  }

  if (step === "compare") {
    const mid = Math.floor((cmpLo + cmpHi) / 2);
    const opponent = group[mid];
    return (
      <div className="modal-overlay">
        <div className="modal">
          <h2>Which was better?</h2>
          <div className="hint">Comparing within places you {sentiment === "liked" ? "liked" : sentiment === "fine" ? "thought were fine" : "disliked"}.</div>
          <div className="cmp-row">
            <button className="cmp-card" disabled={saving} onClick={() => answer(true)}>
              <div className="cmp-name">{rest.name}</div>
              <div className="cmp-tag">this one</div>
            </button>
            <div className="cmp-vs">vs</div>
            <button className="cmp-card" disabled={saving} onClick={() => answer(false)}>
              <div className="cmp-name">{opponent.name}</div>
              <div className="cmp-tag">already ranked</div>
            </button>
          </div>
          {err && <div className="err">Your review didn't save: {err}</div>}
          <div className="modal-actions"><button className="btn btn-ghost" disabled={saving} onClick={() => setStep("form")}>← Back</button></div>
          {saving && <div className="sub" style={{ textAlign: "center" }}>Saving…</div>}
        </div>
      </div>
    );
  }

  // step === "form"
  return (
    <div className="modal-overlay">
      <div className="modal">
        <h2>{existing ? "Edit your review" : "Rate this place"}</h2>
        <div className="hint">Be specific about cross-contamination — that's what other celiacs are here for.</div>

        <div className="field">
          <label>GF safety (0–10)</label>
          <div className="score-pick" role="group" aria-label="GF safety score">
            {[...Array(11)].map((_, i) => <button key={i} type="button" aria-pressed={String(gf) === String(i)}
              className={String(gf) === String(i) ? "on " + (i < 5 ? "low" : i < 7 ? "mid" : "") : ""} onClick={() => setGf(i)}>{i}</button>)}
          </div>
          <div className="sub">0 means you got sick or saw no precautions. 10 means you'd send another celiac there without worrying.</div>
        </div>

        <div className="field">
          <label>Did you get sick?</label>
          <div className="reaction-pick">
            <button type="button" className={reaction === "ok" ? "on-ok" : ""} onClick={() => setReact("ok")}>No reaction — I was fine</button>
            <button type="button" className={reaction === "bad" ? "on-bad" : ""} onClick={() => setReact("bad")}>I got glutened</button>
          </div>
          <div className="sub">Optional, but the most useful thing you can tell another celiac.</div>
        </div>

        <div className="field"><label>What I ordered (put commas between dishes)</label><input value={ordered} onChange={e => setOrdered(e.target.value)} placeholder="e.g. Cacio e pepe, fritto misto" /></div>

        <div className="field">
          <label>Photo (optional)</label>
          <input type="file" accept="image/*" onChange={handleFile} />
          {uploading && <div className="sub">Uploading…</div>}
          {photoUrl && !uploading && (
            <div style={{ marginTop: 10 }}>
              <img src={photoUrl} alt="" style={{ maxWidth: "100%", maxHeight: 180, borderRadius: 3, border: "1px solid var(--rule)", display: "block" }} />
              <button className="btn-link" style={{ marginTop: 6 }} onClick={() => setPhotoUrl("")}>Remove photo</button>
            </div>
          )}
        </div>

        <div className="field">
          <label>Safety facts (optional)</label>
          <div className="checks">
            <label className="check"><input type="checkbox" checked={flags.dedicated_kitchen} onChange={() => toggle("dedicated_kitchen")} /> 100% dedicated gluten-free kitchen</label>
            <label className="check"><input type="checkbox" checked={flags.dedicated_fryer} onChange={() => toggle("dedicated_fryer")} /> Dedicated fryer (no shared oil)</label>
            <label className="check"><input type="checkbox" checked={flags.shared_fryer} onChange={() => toggle("shared_fryer")} /> Shared fryer — fried items not safe</label>
            <label className="check"><input type="checkbox" checked={flags.gf_menu} onChange={() => toggle("gf_menu")} /> Marked GF menu</label>
            <label className="check"><input type="checkbox" checked={flags.celiac_aware} onChange={() => toggle("celiac_aware")} /> Staff knew their stuff about celiac</label>
            <label className="check"><input type="checkbox" checked={flags.staff_unsure} onChange={() => toggle("staff_unsure")} /> Staff were unsure about celiac — didn't feel safe eating there</label>
          </div>
        </div>

        <div className="field"><label>Your review</label><textarea value={body} onChange={e => setBody(e.target.value)} placeholder="How careful were they? Did you react? Would you go back?" /></div>

        {err && <div className="err">{err}</div>}
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-sage" onClick={goToSentiment} disabled={uploading}>Next: rank it →</button>
        </div>
      </div>
    </div>
  );
}

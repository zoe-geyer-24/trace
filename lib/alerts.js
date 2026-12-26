"use client";
import { supabase, getFollowing, getMyLists, getFeed, shortName } from "./db";
import { getBlockedIds, filterBlocked } from "./moderation";

// Alerts come from existing reviews: places you saved where someone got glutened,
// and new reviews from people you follow. "Read" is remembered on this device.
const KEY = uid => "trace_seen_alerts_" + uid;
const WEEK = 7 * 86400000;
let cache = null;

function seen(uid) { try { return JSON.parse(localStorage.getItem(KEY(uid))); } catch { return null; } }

export async function getAlerts(uid, fresh) {
  if (!fresh && cache && cache.uid === uid && Date.now() - cache.at < 120000) return mark(uid, cache.items);
  const [blocked, following, lists] = await Promise.all([getBlockedIds(), getFollowing(uid), getMyLists(uid)]);
  const [feed, badRes] = await Promise.all([
    getFeed(following),
    lists.want.length
      ? supabase.from("reviews").select("id, user_id, restaurant_id, created_at, profiles(username), restaurants(name)")
        .in("restaurant_id", lists.want).eq("reaction", "bad").neq("user_id", uid).order("created_at", { ascending: false }).limit(50)
      : { data: [] },
  ]);
  const toItem = kind => r => ({
    key: kind + r.id, kind, date: r.created_at, restaurantId: r.restaurant_id,
    place: shortName(r.restaurants?.name), who: r.profiles?.username || "Someone", safety: r.gf_safety,
  });
  const items = [
    ...filterBlocked(badRes.data || [], blocked).map(toItem("bad")),
    ...filterBlocked(feed, blocked).map(toItem("friend")),
  ].filter(a => a.place);
  cache = { uid, at: Date.now(), items };
  return mark(uid, items);
}

function mark(uid, items) {
  const s = seen(uid);
  return items.map(a => ({ ...a, unread: s ? !s.includes(a.key) : Date.now() - new Date(a.date).getTime() < WEEK }))
    .sort((a, b) => (b.unread && b.kind === "bad") - (a.unread && a.kind === "bad") || new Date(b.date) - new Date(a.date));
}

export function markAlertsRead(uid, items) {
  try { localStorage.setItem(KEY(uid), JSON.stringify([...new Set([...items.map(a => a.key), ...(seen(uid) || [])])].slice(0, 400))); } catch {}
  window.dispatchEvent(new Event("trace-alerts-read"));
}

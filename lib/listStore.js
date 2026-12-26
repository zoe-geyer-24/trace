import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./config";

// Server only. Lists live as JSON in a private Supabase Storage bucket, one file per
// person (lists/<userId>.json), like blocked users do. Needs SUPABASE_SERVICE_ROLE_KEY.
const BUCKET = "moderation";
export const validId = s => typeof s === "string" && /^[\w-]{1,64}$/.test(s);

export function admin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return key ? createClient(SUPABASE_URL, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    // Next.js caches server reads by default, which would show old versions of a list.
    global: { fetch: (url, opts) => fetch(url, { ...opts, cache: "no-store" }) },
  }) : null;
}

export async function readLists(db, userId) {
  const { data, error } = await db.storage.from(BUCKET).download(`lists/${userId}.json`);
  if (error) {
    // Only a missing file means "no lists". Anything else must not look empty, or a save would wipe them.
    const status = String(error.statusCode ?? error.status ?? error.originalError?.status ?? "");
    if (status === "404" || status === "400" || /not.?found/i.test(error.message || "")) return [];
    throw new Error("Couldn't load your lists. Try again.");
  }
  return JSON.parse(await data.text()).lists || [];
}

export async function writeLists(db, userId, lists) {
  const { data: buckets, error: bErr } = await db.storage.listBuckets();
  if (bErr) throw new Error("Couldn't save your list. Try again.");
  if (!buckets.some(b => b.name === BUCKET)) await db.storage.createBucket(BUCKET, { public: false });
  const { error } = await db.storage.from(BUCKET).upload(`lists/${userId}.json`,
    Buffer.from(JSON.stringify({ lists })), { contentType: "application/json", upsert: true, cacheControl: "0" });
  if (error) throw new Error("Couldn't save your list. Try again.");
}

// Anyone with the link can see a list, so this returns only its name, owner and places.
export async function getSharedList(owner, id) {
  const db = admin();
  if (!db || !validId(owner) || !validId(id)) return null;
  const list = (await readLists(db, owner)).find(l => l.id === id);
  if (!list) return null;
  const { data: p } = await db.from("profiles").select("username").eq("id", owner).maybeSingle();
  return { id: list.id, name: list.name, places: list.places, owner, username: p?.username || "someone" };
}

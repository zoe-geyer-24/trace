import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config";

// Server-side read used for link previews. Uses the same public access as a signed-out visitor.
async function rows(path) {
  const res = await fetch(SUPABASE_URL + "/rest/v1/" + path, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY },
    next: { revalidate: 300 },
  });
  return res.ok ? res.json() : [];
}

const one = n => (Math.round(Number(n) * 10) / 10).toString();

export async function getShareInfo(id) {
  try {
    const key = encodeURIComponent(id);
    const [[r], [s]] = await Promise.all([
      rows("restaurants?select=name,neighborhood,cuisine&id=eq." + key),
      rows("restaurant_scores?select=*&restaurant_id=eq." + key),
    ]);
    if (!r) return null;
    const ok = s?.reacted_ok || 0, bad = s?.reacted_bad || 0;
    return {
      name: (r.name || "").split("|")[0].trim() || r.name,
      place: [r.neighborhood, r.cuisine].filter(Boolean).join(" · "),
      safety: s?.avg_gf == null ? null : one(s.avg_gf),
      overall: s?.avg_overall == null ? null : one(s.avg_overall),
      reactions: [
        ok ? `${ok} ate safely` : "",
        bad ? `${bad} got glutened` : "",
      ].filter(Boolean).join(" · "),
    };
  } catch { return null; }
}

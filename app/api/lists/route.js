import { randomUUID } from "crypto";
import { admin, readLists, writeLists, getSharedList, validId } from "../../../lib/listStore";

export const dynamic = "force-dynamic";
const fail = (error, status) => Response.json({ error }, { status });

export async function GET(request) {
  const q = new URL(request.url).searchParams;
  if (!admin()) return fail("Lists aren't set up yet.", 501);
  try {
    const list = await getSharedList(q.get("owner"), q.get("id"));
    return list ? Response.json({ list }) : fail("This list doesn't exist anymore.", 404);
  } catch (e) { return fail(e.message, 500); }
}

export async function POST(request) {
  const db = admin();
  if (!db) return fail("Lists aren't set up yet.", 501);
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data } = token ? await db.auth.getUser(token) : { data: null };
  const user = data?.user;
  if (!user) return fail("Sign in to make lists.", 401);
  let body;
  try { body = await request.json(); } catch { return fail("Bad request.", 400); }

  try {
    let lists = await readLists(db, user.id);
    if (body.action === "mine") return Response.json({ lists });
    const place = validId(body.restaurantId) ? body.restaurantId : null;

    if (body.action === "create") {
      const name = String(body.name || "").trim().slice(0, 60);
      if (!name) return fail("Give your list a name.", 400);
      if (lists.length >= 30) return fail("You can have up to 30 lists.", 400);
      lists = [{ id: randomUUID(), name, places: place ? [place] : [] }, ...lists];
    } else if (body.action === "add" || body.action === "remove") {
      const list = lists.find(l => l.id === body.listId);
      if (!list || !place) return fail("That list doesn't exist anymore.", 404);
      list.places = list.places.filter(p => p !== place);
      if (body.action === "add") list.places.push(place);
      if (list.places.length > 100) return fail("A list can have up to 100 places.", 400);
    } else if (body.action === "delete") {
      lists = lists.filter(l => l.id !== body.listId);
    } else return fail("Bad request.", 400);

    await writeLists(db, user.id, lists);
    return Response.json({ lists });
  } catch (e) { return fail(e.message, 500); }
}

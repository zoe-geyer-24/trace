import { getSharedList } from "../../../../lib/listStore";

export async function generateMetadata({ params }) {
  const l = await getSharedList(params.owner, params.id).catch(() => null);
  if (!l) return {};
  const title = `${l.name}: a list by ${l.username}`;
  const description = `${l.places.length} ${l.places.length === 1 ? "place" : "places"} on Trace, with gluten safety scores.`;
  return { title, description, openGraph: { title, description, siteName: "Trace", type: "website" } };
}
export default function ListLayout({ children }) { return children; }

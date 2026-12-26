import { getShareInfo } from "../../../lib/share";

export async function generateMetadata({ params }) {
  const r = await getShareInfo(params.id);
  if (!r) return {};
  const scores = [
    r.safety && `GF safety ${r.safety}/10`,
    r.overall && `Overall ${r.overall}/10`,
  ].filter(Boolean).join(" · ");
  const title = scores ? `${r.name}: ${scores}` : `${r.name} on Trace`;
  const description = [r.reactions, r.place, "Gluten-free ratings on Trace"].filter(Boolean).join(". ");
  return {
    title, description,
    openGraph: { title, description, siteName: "Trace", type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function RestaurantLayout({ children }) { return children; }

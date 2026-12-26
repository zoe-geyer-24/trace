import { ImageResponse } from "next/og";
import { getShareInfo } from "../../../lib/share";

export const alt = "Trace gluten-free safety and overall scores";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }) {
  const r = await getShareInfo(params.id);
  const score = (label, value, color) => (
    <div style={{ display: "flex", flexDirection: "column", marginRight: 110 }}>
      <div style={{ display: "flex", fontSize: 30, color: "#6b6052" }}>{label}</div>
      <div style={{ display: "flex", alignItems: "flex-end", color }}>
        <div style={{ display: "flex", fontSize: 130, lineHeight: 1.1 }}>{value || "–"}</div>
        {value && <div style={{ display: "flex", fontSize: 40, marginBottom: 22 }}>/10</div>}
      </div>
    </div>
  );
  const name = r ? (r.name.length > 48 ? r.name.slice(0, 47) + "…" : r.name) : "Gluten-free New York";
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f7f3e9", color: "#1c1814", padding: 70 }}>
      <div style={{ display: "flex", fontSize: 38 }}>Tra<span style={{ color: "#c8732e" }}>ce</span></div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: name.length > 24 ? 62 : 84, lineHeight: 1.1 }}>{name}</div>
        {r?.place && <div style={{ display: "flex", fontSize: 30, color: "#6b6052", marginTop: 14 }}>{r.place}</div>}
      </div>
      {r && <div style={{ display: "flex" }}>{score("GF safety", r.safety, "#4a6b54")}{score("Overall", r.overall, "#9c4f1a")}</div>}
      <div style={{ display: "flex", fontSize: 30, color: "#6b6052" }}>{r?.reactions || "Rated by people who can't cheat"}</div>
    </div>, size);
}

import { ImageResponse } from "next/og";

export const alt = "UpSprint · Your coding progress, in one place";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse((
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 76, background: "#f8fafc", color: "#0f172a" }}>
      <div style={{ display: "flex", alignItems: "center", fontSize: 38, fontWeight: 700, color: "#2563eb" }}>UpSprint</div>
      <div style={{ display: "flex", marginTop: 38, maxWidth: 950, fontSize: 81, lineHeight: 1.05, fontWeight: 700 }}>
        Your coding progress, in one place.
      </div>
      <div style={{ display: "flex", marginTop: 36, fontSize: 27, color: "#475569" }}>LeetCode · Codeforces · CodeChef</div>
      <div style={{ display: "flex", width: 124, height: 8, marginTop: 50, background: "#06b6d4" }} />
    </div>
  ), size);
}

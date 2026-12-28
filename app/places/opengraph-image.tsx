import { ImageResponse } from "next/og";
import { ogTheme } from "@/lib/ogTheme";

export const alt = "Which place is this? Guess the place from what its name means.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Deliberately the same every day: a shared link must never give away today's answer.
export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: ogTheme.paper,
          color: ogTheme.ink,
        }}
      >
        <div style={{ display: "flex", fontSize: 28, color: ogTheme.inkSoft, letterSpacing: 1 }}>CURIO</div>
        <div style={{ display: "flex", fontSize: 88, fontWeight: 600, marginTop: 20 }}>Which place is this?</div>
        <div style={{ display: "flex", fontSize: 36, color: ogTheme.inkSoft, marginTop: 24 }}>
          Guess the place from what its name means.
        </div>
      </div>
    ),
    { ...size }
  );
}

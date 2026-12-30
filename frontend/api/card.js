import { readFile } from "node:fs/promises";
import { ImageResponse } from "@vercel/og";
import { blobatar } from "blobatar/blob";
import { challengeOf } from "./_challenge.js";

const rubik = readFile(new URL("./_card/rubik-500.ttf", import.meta.url));
const BLUE = "#6cb8ff"; // the accent you start with, from src/lib/accents.js
const DIM = "rgba(244, 243, 238, 0.72)";

const box = (style, ...children) => ({ type: "div", props: { style: { display: "flex", ...style }, children } });
const picture = (svg, size) => ({ type: "img", props: { src: `data:image/svg+xml,${encodeURIComponent(svg)}`, width: size, height: size } });
const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="1" y="1" width="22" height="22" rx="5.5" fill="#30567a"/><rect x="4.25" y="2.75" width="15.5" height="14.5" rx="3.75" fill="#7fc1ff"/></svg>`;

const card = ({ name, wpm, phone }) =>
  box(
    {
      width: "100%", height: "100%", boxSizing: "border-box", padding: 64, flexDirection: "column", justifyContent: "space-between", color: "#f4f3ee",
      backgroundColor: "#08070b", backgroundImage: "radial-gradient(circle at 100% 100%, #1a4fb0 0%, #0c2350 28%, #08070b 62%)",
    },
    box({ alignItems: "center", justifyContent: "space-between", fontSize: 40, letterSpacing: -1 },
      box({ alignItems: "center", gap: 16 }, picture(LOGO, 48), "typiks"),
      box({ color: DIM }, "Think you are faster?")),
    box(
      { flexDirection: "column" },
      box({ alignItems: "center", gap: 20, fontSize: 52, letterSpacing: -1 }, picture(blobatar(name, { size: 144 }), 72), `${name} typed`),
      box({ alignItems: "flex-end", gap: 24 },
        box({ fontSize: 290, lineHeight: 1, letterSpacing: -10, color: BLUE }, String(wpm)),
        box({ fontSize: 60, paddingBottom: 48, color: DIM }, phone ? "wpm on a phone" : "wpm")),
    ),
  );

/** The picture in the preview of a challenge link. */
export async function GET(request) {
  const { origin, searchParams } = new URL(request.url);
  const challenge = await challengeOf(searchParams.get("id"));
  if (!challenge) return Response.redirect(`${origin}/og-image.png`, 302);
  return new ImageResponse(card(challenge), {
    width: 1200,
    height: 630,
    fonts: [{ name: "Rubik", data: await rubik, weight: 500 }],
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
  });
}

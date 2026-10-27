import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { readPublicCorpus } from "@/corpus/store";

// Read at build time, like the photo: a Profile change only shows after a rebuild.
const { profile } = readPublicCorpus();

export const alt = `${profile.name}, ${profile.title.fr}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Read once at build time: the share card is generated statically.
const photo = await readFile(join(process.cwd(), "public", profile.photo.src));
const photoSrc = `data:image/png;base64,${photo.toString("base64")}`;

/** The preview shown when the site is shared (LinkedIn, Slack, messaging apps…). */
export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        gap: 56,
        padding: "0 96px",
        background: "#f5f7fb",
        borderBottom: "16px solid #2547d0",
      }}
    >
      {/* biome-ignore lint/performance/noImgElement: rendered by next/og, not by the browser */}
      <img
        src={photoSrc}
        alt=""
        width={360}
        height={360}
        style={{ borderRadius: "50%", border: "8px solid #ffffff" }}
      />
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ fontSize: 64, fontWeight: 700, color: "#0b1b33" }}>
          {profile.name}
        </div>
        <div style={{ fontSize: 40, color: "#2547d0" }}>{profile.title.fr}</div>
        <div style={{ fontSize: 28, color: "#4a5872" }}>
          Le CV en API, réellement appelable
        </div>
      </div>
    </div>,
    size,
  );
}

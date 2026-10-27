import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getUpload } from "@/app/uploads/[name]/route";
import {
  importPublicImages,
  maxUploadBytes,
  storeUpload,
} from "@/corpus/images";
import { routeContext } from "../api/request";

const png = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3,
]);
const svg = new TextEncoder().encode(
  '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
);

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "uploads-"));
  vi.stubEnv("UPLOADS_DIR", dir);
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

describe("images téléversées", () => {
  it("enregistre une image sous l'empreinte de son contenu, une seule fois", () => {
    const first = storeUpload(png, dir);
    const second = storeUpload(png, dir);

    expect(first).toEqual(second);
    expect(first).toMatchObject({
      src: expect.stringMatching(/^\/uploads\/[a-f0-9]{32}\.png$/),
    });
    expect(readdirSync(dir)).toHaveLength(1);
  });

  it("refuse ce qui n'est pas une image PNG, JPEG, WebP ou GIF, SVG compris", () => {
    expect(storeUpload(svg, dir)).toEqual({
      error: "Format non pris en charge : PNG, JPEG, WebP ou GIF.",
    });
    expect(
      storeUpload(new Uint8Array(maxUploadBytes + 1).fill(0x89), dir),
    ).toEqual({
      error: "Image trop lourde : 5 Mo au maximum.",
    });
    expect(readdirSync(dir)).toHaveLength(0);
  });

  it("sert une image téléversée avec un cache long, et rien d'autre", async () => {
    const stored = storeUpload(png, dir);
    if (!("src" in stored)) throw new Error(stored.error);
    const name = stored.src.split("/").at(-1) ?? "";

    const response = await getUpload(
      new Request(`http://localhost${stored.src}`),
      routeContext({ name }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(response.headers.get("Cache-Control")).toContain("immutable");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(png);
    for (const other of ["../cv.db", "inconnue.png", `${"0".repeat(32)}.png`]) {
      const refused = await getUpload(
        new Request("http://localhost/uploads/x"),
        routeContext({ name: other }),
      );
      expect(refused.status).toBe(404);
    }
  });

  it("copie les images du dépôt dans les uploads et réécrit leurs chemins", () => {
    const corpus = {
      profile: {
        photo: { src: "/images/profile/alex.png", alt: { fr: "Portrait" } },
      },
      projects: [{ screenshots: [{ src: "/uploads/deja.png" }] }],
    };

    const imported = importPublicImages(corpus, "public", dir);

    expect(imported.profile.photo.src).toMatch(
      /^\/uploads\/[a-f0-9]{32}\.png$/,
    );
    expect(imported.profile.photo.alt).toEqual({ fr: "Portrait" });
    expect(imported.projects[0]?.screenshots[0]?.src).toBe("/uploads/deja.png");
    expect(readdirSync(dir)).toHaveLength(1);
  });
});

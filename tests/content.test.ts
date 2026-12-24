import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import { processImage } from "@/lib/image";
import { generateSlug } from "@/lib/qr";

/** Every text key in a dictionary, e.g. "upload.photo". */
function keys(value: unknown, path = ""): string[] {
  if (Array.isArray(value) || value === null || typeof value !== "object") return [path];
  return Object.entries(value).flatMap(([k, v]) => keys(v, path ? `${path}.${k}` : k));
}

it("English and Spanish have the same text keys", () => {
  expect(keys(es).sort()).toEqual(keys(en).sort());
});

it("the product is called PhotosEvents everywhere", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter(
    (f) => /\.(tsx?|json)$/.test(f) && !f.startsWith("generated")
  );
  const oldName = /QR Photo Upload|QR Subida de Fotos|Subida de Fotos QR/;
  expect(files.filter((f) => oldName.test(readFileSync(join("src", f), "utf8")))).toEqual([]);
});

it("event links end in a long random code", () => {
  expect(generateSlug("Ana & Luis: Boda!")).toMatch(/^ana-luis-boda-[0-9a-f]{12}$/);
  expect(generateSlug("Party")).not.toBe(generateSlug("Party"));
});

describe("photo processing", () => {
  it("shrinks large photos and converts them to JPEG", async () => {
    const png = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: "red" } }).png().toBuffer();
    const { buffer, contentType } = await processImage(png);
    expect(contentType).toBe("image/jpeg");
    expect(await sharp(buffer).metadata()).toMatchObject({ format: "jpeg", width: 2048, height: 1024 });
  });

  it("rejects files over 20 MB", async () => {
    await expect(processImage(Buffer.alloc(20 * 1024 * 1024 + 1))).rejects.toThrow(/too large/i);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  after: vi.fn(),
  findEvent: vi.fn(),
  createPhoto: vi.fn(),
  countPhotos: vi.fn(),
  uploadToR2: vi.fn(),
  processImage: vi.fn(),
  limit: vi.fn(),
  notify: vi.fn(),
}));
vi.mock("next/server", async (original) => ({ ...(await original<object>()), after: m.after }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" }) }));
vi.mock("@/lib/db", () => ({
  db: { event: { findUnique: m.findEvent }, photo: { create: m.createPhoto, count: m.countPhotos } },
}));
vi.mock("@/lib/r2", () => ({ uploadToR2: m.uploadToR2 }));
vi.mock("@/lib/image", async (original) => ({ ...(await original<object>()), processImage: m.processImage }));
vi.mock("@/lib/redis", () => ({ uploadRatelimit: { limit: m.limit } }));
vi.mock("@/lib/email", () => ({ sendNewPhotoNotification: m.notify }));

import { NextRequest } from "next/server";
import { POST } from "@/app/api/upload/route";
import en from "@/dictionaries/en.json";

const event = (over: object = {}, owner: object = {}) => ({
  id: "e1",
  name: "Party",
  active: true,
  owner: { id: "o1", plan: "free", photoLimit: null, email: "owner@app.test", locale: "en", ...owner },
  _count: { photos: 0 },
  ...over,
});

async function upload(types: string[], slug = "party") {
  const body = new FormData();
  body.append("slug", slug);
  // Phones really do send several photos with the same name.
  for (const type of types) body.append("files", new File(["x"], "image.jpg", { type }));
  const res = await POST(new NextRequest("https://app.test/api/upload", { method: "POST", body }));
  return { status: res.status, body: await res.json() };
}

beforeEach(() => {
  vi.resetAllMocks();
  m.findEvent.mockResolvedValue(event());
  m.uploadToR2.mockResolvedValue("https://photos.invalid/x.jpg");
  m.processImage.mockResolvedValue({ buffer: Buffer.from("x"), contentType: "image/jpeg", sizeBytes: 1 });
});

describe("upload API", () => {
  it("stores each photo", async () => {
    const res = await upload(["image/jpeg", "image/heic"]);
    expect(res.status).toBe(200);
    expect(res.body.results).toHaveLength(2);
    expect(m.uploadToR2).toHaveBeenCalledTimes(2);
    expect(m.createPhoto).toHaveBeenCalledTimes(2);
  });

  it("says which photo failed, by position, and keeps the rest", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    m.uploadToR2.mockResolvedValueOnce("ok").mockRejectedValueOnce(new Error("storage down"));
    const { body } = await upload(["image/jpeg", "image/jpeg", "text/plain", "image/png"]);
    expect(body.results.map((r: { index: number }) => r.index)).toEqual([0, 3]);
    expect(body.errors.map((e: { index: number }) => e.index)).toEqual([1, 2]);
    expect(body.errors.map((e: { code: string }) => e.code)).toEqual(["failed", "unsupported"]);
    expect(JSON.stringify(body)).not.toContain("storage down");
    expect(m.createPhoto).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["processing", m.processImage],
    ["storage", m.uploadToR2],
    ["database", m.createPhoto],
  ])("logs a photo that fails at %s, without its filename", async (step, fails) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const reason = new Error("broken");
    fails.mockRejectedValueOnce(reason);
    const { status, body } = await upload(["image/jpeg", "image/jpeg"]);
    expect(status).toBe(200);
    expect(body.results).toHaveLength(1);
    expect(log).toHaveBeenCalledExactlyOnceWith(
      `[upload] photo failed at ${step}`,
      { eventId: "e1", type: "image/jpeg", bytes: 1 },
      reason
    );
  });

  it("logs an unsupported file as a warning, and nothing when all goes well", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await upload(["image/jpeg"]);
    expect(warn).not.toHaveBeenCalled();
    await upload(["text/plain"]);
    expect(warn).toHaveBeenCalledOnce();
    expect(error).not.toHaveBeenCalled();
  });

  it.each([
    ["missing event", null, 404, "eventMissing"],
    ["closed event", event({ active: false }), 403, "eventClosed"],
    ["Free event at 50 photos", event({ _count: { photos: 50 } }), 403, "eventFull"],
  ])("refuses uploads: %s", async (_name, found, status, code) => {
    m.findEvent.mockResolvedValue(found);
    const res = await upload(["image/jpeg"]);
    expect(res.status).toBe(status);
    expect(res.body.code).toBe(code);
    // Every code needs a message in the form.
    expect(en.upload.rejected).toHaveProperty(code);
    expect(m.uploadToR2).not.toHaveBeenCalled();
  });

  it("allows a Free event's 50th photo", async () => {
    m.findEvent.mockResolvedValue(event({ _count: { photos: 49 } }));
    expect((await upload(["image/jpeg"])).status).toBe(200);
  });

  it.each([
    [999, 200, undefined],
    [1000, 403, "accountFull"],
  ])("counts Pro's limit across all events: %i photos -> %i", async (total, status, code) => {
    m.findEvent.mockResolvedValue(event({ _count: { photos: 200 } }, { plan: "pro", photoLimit: 1000 }));
    m.countPhotos.mockResolvedValue(total);
    const res = await upload(["image/jpeg"]);
    expect(res.status).toBe(status);
    expect(res.body.code).toBe(code);
    expect(m.countPhotos).toHaveBeenCalledWith({ where: { event: { ownerId: "o1" } } });
  });

  it("rejects no files, more than 10 files, and a missing slug", async () => {
    expect((await upload([])).status).toBe(400);
    expect((await upload(Array(11).fill("image/jpeg"))).status).toBe(400);
    expect((await upload(["image/jpeg"], "")).status).toBe(400);
  });

  it("applies the rate limit per connection", async () => {
    vi.stubEnv("KV_REST_API_URL", "https://redis.invalid");
    m.limit.mockResolvedValue({ success: false });
    const res = await upload(["image/jpeg"]);
    expect(res.status).toBe(429);
    expect(res.body.code).toBe("rateLimited");
    expect(m.limit).toHaveBeenCalledWith("1.2.3.4");
    vi.unstubAllEnvs();
  });

  it("emails the organizer once, after the reply", async () => {
    m.findEvent.mockResolvedValue(event({ _count: { photos: 5 } }, { locale: "es" }));
    await upload(["image/jpeg", "image/jpeg"]);
    expect(m.notify).not.toHaveBeenCalled();
    expect(m.after).toHaveBeenCalledTimes(1);
    await m.after.mock.calls[0][0]();
    expect(m.notify).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ to: "owner@app.test", locale: "es", newCount: 2, totalCount: 7 })
    );
  });

  it("logs a failed email, and sends none when nothing was stored", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    m.notify.mockRejectedValue(new Error("rejected"));
    await upload(["image/jpeg"]);
    await m.after.mock.calls[0][0]();
    expect(log).toHaveBeenCalledOnce();

    m.after.mockClear();
    await upload(["text/plain"]);
    expect(m.after).not.toHaveBeenCalled();
  });
});

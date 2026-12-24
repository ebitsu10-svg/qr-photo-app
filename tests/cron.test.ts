import { beforeEach, describe, expect, it, vi } from "vitest";
import { matches } from "./helpers/matches";

const m = vi.hoisted(() => ({
  findPhotos: vi.fn(),
  deletePhoto: vi.fn(),
  updateUsers: vi.fn(),
  deleteFromR2: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  db: { photo: { findMany: m.findPhotos, delete: m.deletePhoto }, user: { updateMany: m.updateUsers } },
}));
vi.mock("@/lib/r2", () => ({ deleteFromR2: m.deleteFromR2 }));

import { NextRequest } from "next/server";
import { GET as cleanup } from "@/app/api/cron/cleanup-photos/route";
import { GET as downgrade } from "@/app/api/cron/downgrade-expired-pro/route";

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
const request = (secret = "test-cron-secret") =>
  new NextRequest("https://app.test/api/cron", { headers: { authorization: `Bearer ${secret}` } });

beforeEach(() => void vi.resetAllMocks());

describe("nightly photo cleanup", () => {
  it.each([
    ["Free, 366 days old", "free", null, 366, true],
    ["Free, 364 days old", "free", null, 364, false],
    ["active Pro", "pro", daysAgo(-5), 800, false],
    ["Pro with a late payment", "pro", daysAgo(5), 800, false],
    ["subscription ended today", "free", daysAgo(0), 800, false],
    ["subscription ended 13 days ago", "free", daysAgo(13), 800, false],
    ["subscription ended 15 days ago", "free", daysAgo(15), 800, true],
  ])("%s", async (_name, plan, proUntil, age, deleted) => {
    const photo = { id: "p1", r2Key: "key", uploadedAt: daysAgo(age), event: { owner: { plan, proUntil } } };
    m.findPhotos.mockImplementation(async ({ where }) => [photo].filter((p) => matches(p, where)));
    await cleanup(request());
    expect(m.deleteFromR2).toHaveBeenCalledTimes(deleted ? 1 : 0);
    expect(m.deletePhoto).toHaveBeenCalledTimes(deleted ? 1 : 0);
  });

  it("keeps the record when deleting the file fails, and continues", async () => {
    m.findPhotos.mockResolvedValue([{ id: "p1", r2Key: "a" }, { id: "p2", r2Key: "b" }]);
    m.deleteFromR2.mockRejectedValueOnce(new Error("storage down"));
    const body = await (await cleanup(request())).json();
    expect(body).toMatchObject({ checked: 2, deleted: 1 });
    expect(m.deletePhoto).toHaveBeenCalledExactlyOnceWith({ where: { id: "p2" } });
  });
});

describe("nightly Pro downgrade", () => {
  it.each([
    ["renews in 5 days", daysAgo(-5), "pro"],
    ["13 days late", daysAgo(13), "pro"],
    ["15 days late", daysAgo(15), "free"],
    ["no expiry date", null, "pro"],
  ])("%s -> %s", async (_name, proUntil, expected) => {
    const user = { plan: "pro", proUntil };
    m.updateUsers.mockImplementation(async ({ where, data }) => {
      if (matches(user, where)) Object.assign(user, data);
      return { count: 0 };
    });
    await downgrade(request());
    expect(user.plan).toBe(expected);
  });
});

it("both jobs refuse a wrong secret", async () => {
  expect((await cleanup(request("wrong"))).status).toBe(401);
  expect((await downgrade(request("wrong"))).status).toBe(401);
  expect(m.findPhotos).not.toHaveBeenCalled();
  expect(m.updateUsers).not.toHaveBeenCalled();
});

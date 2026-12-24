import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ after: vi.fn(), find: vi.fn(), update: vi.fn() }));
vi.mock("next/server", async (original) => ({ ...(await original<object>()), after: m.after }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
}));
vi.mock("@/lib/db", () => ({ db: { event: { findUnique: m.find, update: m.update } } }));

import UploadPage from "@/app/[lang]/upload/[slug]/page";

const open = () => UploadPage({ params: Promise.resolve({ lang: "en", slug: "party" }) });
const finishRequest = async () => {
  for (const [task] of m.after.mock.calls) await task();
};

let saved: unknown[];
beforeEach(() => {
  vi.resetAllMocks();
  saved = [];
  // Like Prisma, do nothing until the query is awaited (or given a then/catch).
  m.update.mockImplementation((args) => ({
    then: (resolve: (value: unknown) => void) => resolve(saved.push(args)),
  }));
});

it("counts one scan each time the upload page is opened", async () => {
  m.find.mockResolvedValue({ id: "e1", name: "Party", active: true });
  await open();
  await finishRequest();
  expect(saved).toEqual([{ where: { slug: "party" }, data: { scanCount: { increment: 1 } } }]);
});

it("still opens the page when counting fails", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  m.find.mockResolvedValue({ id: "e1", name: "Party", active: true });
  m.update.mockImplementation(() => Promise.reject(new Error("db down")));
  await open();
  await finishRequest();
  expect(log).toHaveBeenCalledOnce();
});

it("counts nothing for an unknown event", async () => {
  m.find.mockResolvedValue(null);
  await expect(open()).rejects.toThrow("not found");
  expect(m.after).not.toHaveBeenCalled();
});

// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({ Resend: class { emails = { send }; } }));

import { sendNewPhotoNotification, sendPasswordResetEmail, sendSignInEmail } from "@/lib/email";

beforeEach(() => {
  send.mockReset().mockResolvedValue({ data: { id: "1" }, error: null });
});
/** The email as the reader's email app sees it. */
const sent = () => {
  const { subject, html } = send.mock.calls[0][0];
  const doc = new DOMParser().parseFromString(html, "text/html");
  return { subject, text: doc.body.textContent!, links: [...doc.querySelectorAll("a")].map((a) => a.href), doc };
};
const to = "a@app.test";

it.each(["en", "es"] as const)("keeps account links intact: %s", async (locale) => {
  const url = "https://app.test/api/auth/callback/resend?callbackUrl=%2Fes%2Fdashboard&token=abc&email=a%40app.test";
  await sendSignInEmail({ to, url, locale });
  expect(sent().links).toEqual([url]);
  expect(sent().doc.documentElement.lang).toBe(locale);

  send.mockClear();
  const resetUrl = "https://app.test/auth/reset-password?token=abc";
  await sendPasswordResetEmail({ to, resetUrl, locale });
  expect(sent().links).toEqual([resetUrl]);
});

it("shows an event name exactly as typed", async () => {
  const eventName = `Ana & Luis <b>"2026"</b>`;
  await sendNewPhotoNotification({ to, eventName, eventSlug: "ana", newCount: 2, totalCount: 7 });
  const { subject, text, links, doc } = sent();
  expect(subject).toContain(eventName);
  expect(text).toContain(`your event ${eventName}. You now have 7 photos in total.`);
  expect(doc.querySelector("b")).toBeNull();
  expect(links[0]).toBe("https://app.test/dashboard/events/ana");
});

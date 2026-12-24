import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ session: vi.fn(), find: vi.fn(), update: vi.fn(), updateMany: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: m.session }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: m.find, update: m.update, updateMany: m.updateMany } } }));

import { NextRequest } from "next/server";
import { stripe } from "@/lib/stripe";
import { POST as webhook } from "@/app/api/stripe/webhook/route";
import { POST as checkout } from "@/app/api/stripe/checkout/route";
import { POST as portal } from "@/app/api/stripe/portal/route";

const RENEWAL = 1_900_000_000;
const RENEWAL_DATE = new Date(RENEWAL * 1000);
const subscription = { id: "sub_1", customer: "cus_1", items: { data: [{ current_period_end: RENEWAL }] } };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(stripe.subscriptions, "retrieve").mockResolvedValue(subscription as never);
});

async function deliver(type: string, object: object, secret = "whsec_test") {
  const payload = JSON.stringify({ id: "evt_1", object: "event", type, data: { object } });
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret });
  const res = await webhook(
    new NextRequest("https://app.test/api/stripe/webhook", {
      method: "POST",
      body: payload,
      headers: { "stripe-signature": signature },
    })
  );
  return res.status;
}

describe("Stripe webhook", () => {
  it("rejects a forged event", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await deliver("customer.subscription.deleted", subscription, "whsec_wrong")).toBe(400);
    expect(m.updateMany).not.toHaveBeenCalled();
  });

  it("upgrades the buyer until their renewal date, with the 1,000 photo limit", async () => {
    const session = { mode: "subscription", subscription: "sub_1", customer: "cus_1", metadata: { userId: "u1" } };
    expect(await deliver("checkout.session.completed", session)).toBe(200);
    expect(m.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { plan: "pro", stripeId: "cus_1", photoLimit: 1000, proUntil: RENEWAL_DATE },
    });
  });

  it("extends Pro when a renewal is paid", async () => {
    const invoice = { customer: "cus_1", parent: { subscription_details: { subscription: "sub_1" } } };
    expect(await deliver("invoice.payment_succeeded", invoice)).toBe(200);
    expect(m.updateMany).toHaveBeenCalledWith({
      where: { stripeId: "cus_1" },
      data: { plan: "pro", proUntil: RENEWAL_DATE },
    });
  });

  it("ends Pro but keeps proUntil, which the photo grace period relies on", async () => {
    expect(await deliver("customer.subscription.deleted", subscription)).toBe(200);
    expect(m.updateMany).toHaveBeenCalledWith({ where: { stripeId: "cus_1" }, data: { plan: "free" } });
  });

  it("returns an error when saving fails, so Stripe retries", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    m.updateMany.mockRejectedValue(new Error("db down"));
    expect(await deliver("customer.subscription.deleted", subscription)).toBe(500);
  });
});

const post = (handler: typeof checkout, body: object, origin = "https://evil.test") =>
  handler(
    new NextRequest("https://app.test/api", { method: "POST", body: JSON.stringify(body), headers: { origin } })
  );

describe("checkout", () => {
  const user = { id: "u1", email: "a@app.test", stripeId: "cus_1", plan: "free" };
  const createSession = () =>
    vi.spyOn(stripe.checkout.sessions, "create").mockResolvedValue({ url: "https://stripe.test" } as never);

  it.each([
    ["month", "price_month"],
    ["year", "price_year"],
  ])("charges the right price for a %s plan and returns to our own site", async (interval, price) => {
    m.session.mockResolvedValue({ user: { id: "u1" } });
    m.find.mockResolvedValue(user);
    const create = createSession();
    expect((await post(checkout, { interval })).status).toBe(200);
    const args = create.mock.calls[0][0]!;
    expect(args.line_items).toEqual([{ price, quantity: 1 }]);
    expect(args.metadata).toEqual({ userId: "u1" });
    expect(args.success_url).toMatch(/^https:\/\/app\.test\//);
  });

  it("refuses signed-out visitors and existing Pro customers", async () => {
    const create = createSession();
    m.session.mockResolvedValue(null);
    expect((await post(checkout, {})).status).toBe(401);
    m.session.mockResolvedValue({ user: { id: "u1" } });
    m.find.mockResolvedValue({ ...user, plan: "pro" });
    expect((await post(checkout, {})).status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });
});

describe("billing portal", () => {
  it.each([
    ["/es/dashboard", "https://app.test/es/dashboard"],
    ["//evil.test", "https://app.test/dashboard"],
    ["https://evil.test", "https://app.test/dashboard"],
  ])("only returns to our own site: %s", async (returnPath, expected) => {
    m.session.mockResolvedValue({ user: { id: "u1" } });
    m.find.mockResolvedValue({ stripeId: "cus_1" });
    const create = vi
      .spyOn(stripe.billingPortal.sessions, "create")
      .mockResolvedValue({ url: "https://stripe.test" } as never);
    await post(portal, { returnPath });
    expect(create).toHaveBeenCalledWith({ customer: "cus_1", return_url: expected });
  });
});

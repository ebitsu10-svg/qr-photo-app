import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { stripe } from "@/lib/stripe";
import { db } from "@/lib/db";

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const interval = body?.interval === "year" ? "year" : "month";
    const priceId =
      interval === "year"
        ? process.env.STRIPE_PRO_ANNUAL_PRICE_ID!
        : process.env.STRIPE_PRO_PRICE_ID!;

    const userId = (session.user as { id: string }).id;
    const user = await (db as any).user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, stripeId: true, plan: true },
    });

    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
    if (user.plan === "pro") {
      return NextResponse.json({ error: "Already on Pro plan" }, { status: 400 });
    }

    // Only trust the Origin header if it matches our own configured app
    // URL — it's attacker-controllable on a direct (non-browser) request.
    const requestOrigin = req.headers.get("origin");
    const appOrigin = process.env.AUTH_URL ?? "https://www.photosevents.com";
    const origin = requestOrigin === appOrigin ? requestOrigin : appOrigin;

    // Create or retrieve Stripe customer
    let customerId = user.stripeId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email!,
        metadata: { userId: user.id },
      });
      customerId = customer.id;
      await (db as any).user.update({
        where: { id: userId },
        data: { stripeId: customerId },
      });
    }

    const checkoutSession = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${origin}/dashboard?upgraded=true`,
      cancel_url: `${origin}/dashboard/upgrade?cancelled=true`,
      metadata: { userId: user.id },
    });

    return NextResponse.json({ url: checkoutSession.url });
  } catch (err) {
    console.error("[stripe/checkout]", err);
    return NextResponse.json({ error: "Failed to create checkout session" }, { status: 500 });
  }
}

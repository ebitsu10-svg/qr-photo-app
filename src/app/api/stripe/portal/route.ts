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

    const userId = (session.user as { id: string }).id;
    const user = await (db as any).user.findUnique({
      where: { id: userId },
      select: { stripeId: true },
    });

    if (!user?.stripeId) {
      return NextResponse.json({ error: "No billing account found" }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    // Only allow a same-site relative path — never an absolute URL or a
    // protocol-relative one (`//evil.com`), which browsers would treat as
    // a different host.
    const returnPath =
      typeof body?.returnPath === "string" &&
      body.returnPath.startsWith("/") &&
      !body.returnPath.startsWith("//")
        ? body.returnPath
        : "/dashboard";

    // Only trust the Origin header if it matches our own configured app
    // URL — it's attacker-controllable on a direct (non-browser) request.
    const requestOrigin = req.headers.get("origin");
    const appOrigin = process.env.AUTH_URL ?? "https://www.photosevents.com";
    const origin = requestOrigin === appOrigin ? requestOrigin : appOrigin;

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: user.stripeId,
      return_url: `${origin}${returnPath}`,
    });

    return NextResponse.json({ url: portalSession.url });
  } catch (err) {
    console.error("[stripe/portal]", err);
    return NextResponse.json({ error: "Failed to create billing portal session" }, { status: 500 });
  }
}

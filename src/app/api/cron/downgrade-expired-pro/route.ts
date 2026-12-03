import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Downgrades any Pro user whose proUntil date has passed. Stripe webhooks
 * push proUntil forward by a year on checkout and on every successful
 * renewal, so an actively paying (or actively re-granted) user never
 * actually reaches this; only lapsed subscriptions and expired free grants
 * do. Triggered by Vercel Cron with CRON_SECRET.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await (db as any).user.updateMany({
    where: { plan: "pro", proUntil: { lt: new Date() } },
    data: { plan: "free" },
  });

  return NextResponse.json({ downgraded: result.count });
}

import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { db } from "@/lib/db";
import type Stripe from "stripe";

// Disable body parsing — Stripe needs the raw body for signature verification
export const dynamic = "force-dynamic";

function oneYearFromNow(): Date {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d;
}

// Pro access expires at the subscription's actual next renewal date (monthly
// or annual, whichever the customer picked), not a fixed one-year window —
// so a monthly subscriber whose payment lapses is caught within a month,
// not up to a year later. Falls back to one year out if Stripe's data is
// ever missing it, so a quirk here never cuts someone off early.
function periodEndFromSubscription(sub: Stripe.Subscription): Date {
  const periodEnd = sub.items.data[0]?.current_period_end;
  return periodEnd ? new Date(periodEnd * 1000) : oneYearFromNow();
}

async function periodEndFromSubscriptionId(subscriptionId: string): Promise<Date> {
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  return periodEndFromSubscription(sub);
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature");

  if (!sig || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Missing signature or secret" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error("[webhook] signature verification failed", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.mode === "subscription" && session.metadata?.userId) {
          const proUntil = session.subscription
            ? await periodEndFromSubscriptionId(session.subscription as string)
            : oneYearFromNow();
          await (db as any).user.update({
            where: { id: session.metadata.userId },
            data: {
              plan: "pro",
              stripeId: session.customer as string,
              photoLimit: 1000,
              proUntil,
            },
          });
          console.log(`[webhook] upgraded user ${session.metadata.userId} to pro`);
        }
        break;
      }

      case "customer.subscription.deleted":
      case "customer.subscription.paused": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId = sub.customer as string;
        await (db as any).user.updateMany({
          where: { stripeId: customerId },
          data: { plan: "free" },
        });
        console.log(`[webhook] downgraded customer ${customerId} to free`);
        break;
      }

      case "customer.subscription.resumed": {
        const sub = event.data.object as Stripe.Subscription;
        await (db as any).user.updateMany({
          where: { stripeId: sub.customer as string },
          data: { plan: "pro", proUntil: periodEndFromSubscription(sub) },
        });
        break;
      }

      case "invoice.payment_succeeded": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = invoice.customer as string | null;
        const subscriptionRef = invoice.parent?.subscription_details?.subscription;
        const subscriptionId = typeof subscriptionRef === "string" ? subscriptionRef : subscriptionRef?.id;
        if (customerId && subscriptionId) {
          await (db as any).user.updateMany({
            where: { stripeId: customerId },
            data: { plan: "pro", proUntil: await periodEndFromSubscriptionId(subscriptionId) },
          });
        }
        break;
      }
    }
  } catch (err) {
    console.error("[webhook] handler error", err);
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

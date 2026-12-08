
import Stripe from "stripe"
import { and, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { bookings } from "@/lib/db/schema"

export async function POST(request: Request) {
  if (!process.env.STRIPE_SECRET_KEY) {
    return new Response("Stripe is not configured", { status: 500 })
  }

  const signature = request.headers.get("stripe-signature")
  const secret = process.env.STRIPE_WEBHOOK_SECRET

  if (!signature || !secret) {
    return new Response("Webhook not configured", { status: 400 })
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)

  let event: Stripe.Event

  try {
    const body = await request.text()
    event = stripe.webhooks.constructEvent(body, signature, secret)
  } catch (error) {
    console.error("Stripe signature verification failed:", error)
    return new Response("Invalid webhook signature", { status: 400 })
  }

  try {
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const checkout = event.data.object
      const bookingId = Number(checkout.metadata?.bookingId)
      const userId = checkout.metadata?.userId

      if (
        Number.isInteger(bookingId) &&
        bookingId > 0 &&
        userId &&
        checkout.payment_status === "paid"
      ) {
        const paymentIntentId =
          typeof checkout.payment_intent === "string"
            ? checkout.payment_intent
            : checkout.payment_intent?.id ?? ""

        await db
          .update(bookings)
          .set({
            status: "paid",
            stripePaymentIntentId: paymentIntentId,
          })
          .where(
            and(
              eq(bookings.id, bookingId),
              eq(bookings.stripeSessionId, checkout.id),
              eq(bookings.userId, userId),
              eq(bookings.status, "pending")
            )
          )
      }
    }

    if (
      event.type === "checkout.session.expired" ||
      event.type === "checkout.session.async_payment_failed"
    ) {
      const checkout = event.data.object
      const bookingId = Number(checkout.metadata?.bookingId)

      if (Number.isInteger(bookingId) && bookingId > 0) {
        await db
          .update(bookings)
          .set({ status: "cancelled" })
          .where(
            and(
              eq(bookings.id, bookingId),
              eq(bookings.stripeSessionId, checkout.id),
              eq(bookings.status, "pending")
            )
          )
      }
    }

    return new Response("ok", { status: 200 })
  } catch (error) {
    console.error("Stripe webhook processing failed:", error)
    return new Response("Webhook processing failed", { status: 500 })
  }
}

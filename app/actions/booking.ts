
"use server"

import { and, eq, gte, lte, ne } from "drizzle-orm"
import { headers } from "next/headers"
import Stripe from "stripe"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { bookings, outfits } from "@/lib/db/schema"

export async function startBooking(input: {
  outfitId: number
  startDate: string
  endDate: string
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session?.user) {
    return {
      error: "Please sign in to reserve this look.",
      login: true,
    }
  }

  if (!process.env.STRIPE_SECRET_KEY) {
    return { error: "Payment service is not configured." }
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)

  const start = new Date(`${input.startDate}T00:00:00`)
  const end = new Date(`${input.endDate}T00:00:00`)

  if (
    !Number.isInteger(input.outfitId) ||
    isNaN(start.getTime()) ||
    isNaN(end.getTime()) ||
    end < start ||
    start < new Date(new Date().setHours(0, 0, 0, 0))
  ) {
    return { error: "Choose valid future rental dates." }
  }

  const [outfit] = await db
    .select()
    .from(outfits)
    .where(eq(outfits.id, input.outfitId))
    .limit(1)

  if (!outfit) {
    return { error: "Outfit not found." }
  }

  const conflicts = await db
    .select()
    .from(bookings)
    .where(
      and(
        eq(bookings.outfitId, input.outfitId),
        lte(bookings.startDate, input.endDate),
        gte(bookings.endDate, input.startDate),
        ne(bookings.status, "cancelled")
      )
    )
    .limit(1)

  if (conflicts.length > 0) {
    return {
      error: "This outfit is already booked during your selected dates.",
    }
  }

  const days =
    Math.floor((end.getTime() - start.getTime()) / 86400000) + 1

  if (days > 14) {
    return { error: "Rental duration cannot exceed 14 days." }
  }

  const totalPaise = outfit.pricePerDay * days * 100

  const [booking] = await db
    .insert(bookings)
    .values({
      userId: session.user.id,
      outfitId: outfit.id,
      startDate: input.startDate,
      endDate: input.endDate,
      totalPaise,
    })
    .returning()

  try {
    const origin =
      (await headers()).get("origin") ||
      process.env.BETTER_AUTH_URL ||
      "http://localhost:3000"

    const checkout = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
        line_items: [
          {
            price_data: {
              currency: "inr",
              unit_amount: totalPaise,
              product_data: {
                name: `${outfit.name} · ${days} day rental`,
                description: `${input.startDate} to ${input.endDate}`,
              },
            },
            quantity: 1,
          },
        ],
        customer_email: session.user.email,
        success_url: `${origin}/dashboard?booking=confirmed`,
        cancel_url: `${origin}/outfits/${outfit.slug}?booking=cancelled`,
        metadata: {
          bookingId: String(booking.id),
          userId: session.user.id,
        },
      },
      {
        idempotencyKey: `booking-${booking.id}`,
      }
    )

    await db
      .update(bookings)
      .set({ stripeSessionId: checkout.id })
      .where(
        and(
          eq(bookings.id, booking.id),
          eq(bookings.userId, session.user.id)
        )
      )

    return { url: checkout.url }
  } catch (error) {
    console.error("Stripe checkout creation failed:", error)

    await db
      .update(bookings)
      .set({ status: "cancelled" })
      .where(eq(bookings.id, booking.id))

    return { error: "Could not start checkout. Please try again." }
  }
}

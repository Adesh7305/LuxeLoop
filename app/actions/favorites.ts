
"use server"

import { and, eq } from "drizzle-orm"
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { favorites } from "@/lib/db/schema"

export async function toggleFavorite(outfitId: number) {
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session?.user) {
    return { error: "Please sign in to save outfits.", login: true }
  }

  if (!Number.isInteger(outfitId) || outfitId <= 0) {
    return { error: "Invalid outfit." }
  }

  try {
    const [existing] = await db
      .select()
      .from(favorites)
      .where(
        and(
          eq(favorites.userId, session.user.id),
          eq(favorites.outfitId, outfitId)
        )
      )
      .limit(1)

    if (existing) {
      await db
        .delete(favorites)
        .where(eq(favorites.id, existing.id))

      return { saved: false }
    }

    await db.insert(favorites).values({
      userId: session.user.id,
      outfitId,
    })

    return { saved: true }
  } catch (error) {
    console.error("Wishlist update failed:", error)
    return { error: "Could not update your wishlist. Please try again." }
  }
}

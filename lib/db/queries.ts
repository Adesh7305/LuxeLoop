
import { desc, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { outfits } from "@/lib/db/schema"

export async function getAllOutfits() {
  return db.select().from(outfits).orderBy(desc(outfits.createdAt))
}

export async function getOutfitBySlug(slug: string) {
  const [outfit] = await db
    .select()
    .from(outfits)
    .where(eq(outfits.slug, slug))
    .limit(1)

  return outfit
}

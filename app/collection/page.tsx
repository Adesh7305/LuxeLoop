
import CollectionClient from "@/components/collection-client"
import { getAllOutfits } from "@/lib/db/queries"

export default async function CollectionPage() {
  const outfits = await getAllOutfits()

  return <CollectionClient outfits={outfits} />
}

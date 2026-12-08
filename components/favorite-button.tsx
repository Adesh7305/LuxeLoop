
"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Heart } from "lucide-react"
import { toast } from "sonner"
import { toggleFavorite } from "@/app/actions/favorites"
import { Button } from "@/components/ui/button"

export function FavoriteButton({
  outfitId,
}: {
  outfitId: number
}) {
  const router = useRouter()
  const [saved, setSaved] = useState(false)
  const [pending, startTransition] = useTransition()

  function handleClick() {
    startTransition(async () => {
      const result = await toggleFavorite(outfitId)

      if (result.error) {
        if (result.login) {
          router.push("/login")
        } else {
          toast.error(result.error)
        }
        return
      }

      setSaved(result.saved ?? false)
      toast.success(result.saved ? "Added to wishlist" : "Removed from wishlist")
      router.refresh()
    })
  }

  return (
    <Button
      type="button"
      variant="secondary"
      size="icon"
      className="rounded-full"
      aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
      disabled={pending}
      onClick={handleClick}
    >
      <Heart className={saved ? "fill-current text-red-500" : ""} />
    </Button>
  )
}

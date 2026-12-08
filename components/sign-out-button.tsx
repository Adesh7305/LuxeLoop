
"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { authClient } from "@/lib/auth-client"

export function SignOutButton() {
  const router = useRouter()
  const [pending, setPending] = useState(false)

  async function handleSignOut() {
    setPending(true)

    try {
      const result = await authClient.signOut()

      if (result.error) {
        alert(result.error.message || "Could not sign out")
        setPending(false)
        return
      }

      router.replace("/login")
      router.refresh()
    } catch {
      alert("Something went wrong while signing out")
      setPending(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={pending}
      className="rounded-lg border px-4 py-2 text-sm hover:bg-muted disabled:opacity-50"
    >
      {pending ? "Signing out..." : "Sign out"}
    </button>
  )
}

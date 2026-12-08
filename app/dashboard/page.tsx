
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import Link from "next/link"
import { CalendarDays, Heart, History, Sparkles } from "lucide-react"
import { desc, eq } from "drizzle-orm"

import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { bookings, outfits, favorites } from "@/lib/db/schema"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { SignOutButton } from "@/components/sign-out-button"
import { OutfitCard } from "@/components/outfit-card"

export default async function DashboardPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session?.user) {
    redirect("/login")
  }

  const rentals = await db
    .select({
      id: bookings.id,
      startDate: bookings.startDate,
      endDate: bookings.endDate,
      status: bookings.status,
      totalPaise: bookings.totalPaise,
      outfitName: outfits.name,
      outfitSlug: outfits.slug,
    })
    .from(bookings)
    .innerJoin(outfits, eq(bookings.outfitId, outfits.id))
    .where(eq(bookings.userId, session.user.id))
    .orderBy(desc(bookings.createdAt))

  const savedPieces = await db
    .select({
      outfit: outfits,
    })
    .from(favorites)
    .innerJoin(outfits, eq(favorites.outfitId, outfits.id))
    .where(eq(favorites.userId, session.user.id))

  return (
    <div className="mx-auto min-h-[75vh] max-w-7xl px-4 py-12 md:px-8">
      <p className="text-xs uppercase tracking-[.2em] text-accent">
        Your LuxeLoop
      </p>

      <h1 className="mt-2 font-serif text-6xl">
        Welcome, {session.user.name.split(" ")[0]}.
      </h1>

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CalendarDays />
            <CardTitle>Upcoming rentals</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-serif">
            {rentals.filter((r) => r.status === "paid").length}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <Heart />
            <CardTitle>Saved pieces</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-serif">
            {savedPieces.length}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <Sparkles />
            <CardTitle>Stylist edits</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-serif">0</CardContent>
        </Card>
      </div>

      <div className="mt-10 flex items-center justify-between">
        <h2 className="font-serif text-2xl">Your account</h2>
        <SignOutButton />
      </div>

      <Tabs defaultValue="wishlist" className="mt-5">
        <TabsList>
          <TabsTrigger value="rentals">Rentals</TabsTrigger>
          <TabsTrigger value="wishlist">Wishlist</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
        </TabsList>

        <TabsContent value="rentals" className="mt-5">
          {rentals.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
                <History className="text-accent" />
                <h2 className="font-serif text-3xl">
                  Your next story starts here.
                </h2>
                <p className="text-muted-foreground">
                  No rentals yet. Discover something unforgettable.
                </p>
                <Button
                  nativeButton={false}
                  render={<Link href="/collection" />}
                >
                  Browse collection
                </Button>
              </CardContent>
            </Card>
          ) : (
            rentals.map((r) => (
              <Card key={r.id} className="mb-3">
                <CardContent className="flex flex-col justify-between gap-3 py-5 sm:flex-row sm:items-center">
                  <div>
                    <Link
                      href={`/outfits/${r.outfitSlug}`}
                      className="font-serif text-xl hover:underline"
                    >
                      {r.outfitName}
                    </Link>

                    <p className="mt-1 text-sm text-muted-foreground">
                      Rental #{r.id} · {r.startDate} — {r.endDate}
                    </p>

                    <p className="mt-2 font-medium">
                      ₹{(r.totalPaise / 100).toLocaleString("en-IN")}
                    </p>
                  </div>

                  <span className="w-fit rounded-full bg-muted px-3 py-1 text-sm capitalize">
                    {r.status}
                  </span>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="wishlist" className="mt-5">
          {savedPieces.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                No saved outfits yet. Explore the collection and save your favourites.
                <div className="mt-4">
                  <Button
                    nativeButton={false}
                    render={<Link href="/collection" />}
                  >
                    Browse collection
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {savedPieces.map((item) => (
                <OutfitCard key={item.outfit.id} outfit={item.outfit} />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="profile" className="mt-5">
          <Card>
            <CardHeader>
              <CardTitle>{session.user.name}</CardTitle>
            </CardHeader>
            <CardContent>{session.user.email}</CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

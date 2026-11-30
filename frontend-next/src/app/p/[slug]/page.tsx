"use client";

import { Suspense, use } from "react";
import { useSearchParams } from "next/navigation";
import { PublicBookingScreen } from "@/features/booking/public-booking-screen";
import { guestsFromQuery } from "@/features/marketplace/guests";
import { parseDate, today } from "@/lib/dates";

function Stay({ slug }: { slug: string }) {
  const params = useSearchParams();
  // Optional dates on a booking link: ?checkin=YYYY-MM-DD&checkout=YYYY-MM-DD
  const a = parseDate(params.get("checkin"));
  const b = parseDate(params.get("checkout"));
  const range = a && b && b > a && a >= today() ? { start: a, end: b } : null;
  const hasGuests = ["adults", "children", "infants", "pets"].some((k) => params.has(k));
  return <PublicBookingScreen slug={slug} initialRange={range} initialGuests={hasGuests ? guestsFromQuery(new URLSearchParams(params.toString())) : null} />;
}

/** Guest-facing stay / booking page: /p/<slug>. */
export default function StayPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  return (
    <Suspense fallback={null}>
      <Stay slug={slug} />
    </Suspense>
  );
}

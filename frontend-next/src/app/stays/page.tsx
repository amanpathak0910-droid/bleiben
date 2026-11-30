"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { StaysScreen } from "@/features/marketplace/stays-screen";

function Stays() {
  const params = useSearchParams();
  return <StaysScreen initialQuery={new URLSearchParams(params.toString())} />;
}

/** Guest marketplace: /stays (search state lives in the query string). */
export default function StaysPage() {
  return (
    <Suspense fallback={null}>
      <Stays />
    </Suspense>
  );
}

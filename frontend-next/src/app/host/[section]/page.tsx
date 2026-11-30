"use client";

import { use } from "react";
import { HostControlCenter } from "@/features/host/host-control-center";

export default function HostSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = use(params);
  return <HostControlCenter initialSection={section} />;
}

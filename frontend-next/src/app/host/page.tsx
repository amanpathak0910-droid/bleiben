"use client";

import { HostControlCenter } from "@/features/host/host-control-center";

/** /host opens Properties first (as in the Flutter app). */
export default function HostPage() {
  return <HostControlCenter initialSection="properties" />;
}

"use client";

import { useEffect } from "react";
import { setRenderTimezone } from "@/lib/timezone";

/**
 * Syncs the workspace timezone into the client-side render-timezone
 * slot. Rendered once near the root of each authenticated layout.
 */
export function TimezoneSync({ timezone }: { timezone: string | null | undefined }) {
  useEffect(() => {
    setRenderTimezone(timezone);
  }, [timezone]);
  return null;
}

"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { PageTransition } from "@arufolio/ui";

/**
 * Template — bukan layout: file ini remount tiap navigasi, jadi di sinilah
 * transisi antar-halaman (fade + slide 8px, 250ms) dipasang. Metadata,
 * JSON-LD, dan SEO tetap di layout.tsx dan tidak disentuh.
 */
export default function Template({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return <PageTransition pathname={pathname}>{children}</PageTransition>;
}

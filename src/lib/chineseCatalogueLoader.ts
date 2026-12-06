import type { QueryClient } from "@tanstack/react-query";
import { allDesignersQueryOptions } from "@/hooks/useDesigner";

/** Warm the same safe listing queries used by the page, not a second catalogue. */
export async function loadChineseCatalogue(queryClient: QueryClient) {
  const { fullCuratorPicksQueryOptions } = await import("@/components/DesignersDirectory");
  await Promise.all([
    queryClient.ensureQueryData(allDesignersQueryOptions()),
    queryClient.ensureQueryData(fullCuratorPicksQueryOptions()),
  ]);
}
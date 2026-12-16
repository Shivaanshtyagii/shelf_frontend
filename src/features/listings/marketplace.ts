import { useEffect, useState } from "react";
import { api, message } from "@/lib/api";

export const itemConditions = {
  NEW: "Brand new / sealed", LIKE_NEW: "Like new", GOOD: "Gently used", FAIR: "Well used",
  NEEDS_REPAIR: "Needs minor repair", FOR_PARTS: "For parts / scrap",
} as const;

export const saleTypes = {
  FIXED_PRICE: "Fixed price", NEGOTIABLE: "Negotiable", GIVEAWAY: "Free / giveaway",
} as const;

export type MarketplaceItem = { code: string; category: string; subcategory: string; item: string };

export function useMarketplaceCatalog(enabled: boolean) {
  const [catalog, setCatalog] = useState<MarketplaceItem[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!enabled) return;
    const abort = new AbortController();
    api<MarketplaceItem[]>("/marketplace/catalog", { signal: abort.signal })
      .then(rows => { if (!abort.signal.aborted) setCatalog(rows); })
      .catch(error => { if (!abort.signal.aborted) setError(message(error)); });
    return () => abort.abort();
  }, [enabled]);

  return { catalog, error };
}

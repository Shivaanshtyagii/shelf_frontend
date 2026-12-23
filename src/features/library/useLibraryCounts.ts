import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Counts = { published: number; drafts: number; pending: number; saved: number; views: number; followers: number; following: number };

export function useLibraryCounts(revision = 0, enabled = true) {
  const [counts, setCounts] = useState<Counts>();
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    api<Counts>("/listings/mine/counts", { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setCounts(result); })
      .catch(() => { if (!controller.signal.aborted) setCounts(undefined); });
    return () => controller.abort();
  }, [revision, enabled]);
  return counts;
}

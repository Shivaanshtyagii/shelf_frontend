import { useEffect, useState } from "react";
import { api, message } from "@/lib/api";
import type { Pickup, PickupStatus } from "./model";

function active(pickup: Pickup) {
  return pickup.status === "REQUESTED" || pickup.status === "ACCEPTED";
}

export function usePickups(peer?: string) {
  const [records, setRecords] = useState<Pickup[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const query = peer ? "?peer=" + encodeURIComponent(peer) : "";
    api<Pickup[]>("/pickup" + query, { signal: controller.signal })
      .then(rows => {
        if (!controller.signal.aborted) setRecords(peer ? rows.filter(row =>
          active(row) && (row.buyerId === peer || row.sellerId === peer)) : rows);
      })
      .catch(cause => { if (!controller.signal.aborted) setError(message(cause)); });
    return () => controller.abort();
  }, [peer]);

  async function change(pickup: Pickup, status: PickupStatus, meetingLocation?: string, meetingTime?: string) {
    setBusy(true);
    setError("");
    try {
      const updated = await api<Pickup>("/pickup/" + pickup.id, {
        method: "POST",
        body: { status, meetingLocation, meetingTime },
      });
      setRecords(current => current?.flatMap(row => {
        if (row.id !== updated.id) return [row];
        return !peer || active(updated) ? [updated] : [];
      }));
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  return { records, busy, error, change };
}

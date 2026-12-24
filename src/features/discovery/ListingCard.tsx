"use client";

import { useState } from "react";
import Link from "next/link";
import { api, apiUrl, message } from "@/lib/api";
import { price } from "@/lib/format";
import { itemConditions, saleTypes } from "@/features/listings/marketplace";
import type { Card } from "@/features/listings/model";
import { PickupMap } from "@/features/listings/PickupLocation";
import { ExpandableMedia } from "@/features/listings/ListingMedia";
import { NoteCard } from "./NoteCard";
import { LoadingImage } from "@/ui/LoadingImage";
import { Feedback } from "@/ui/Feedback";

export function ListingCard({ item, preview, owned, marketplaceCategory }: { item: Card; preview: boolean; owned: boolean; marketplaceCategory?: string }) {
  const [reporting, setReporting] = useState(false);
  const [status, setStatus] = useState<{ error: boolean; text: string }>();
  const [busy, setBusy] = useState(false);
  const [failedCover, setFailedCover] = useState<string>();
  const physical = item.scope === "CAMPUS_MARKETPLACE";
  const details = [
    item.brandModel, item.itemCondition && itemConditions[item.itemCondition], item.saleType && saleTypes[item.saleType],
  ].filter(Boolean).join(" · ");
  const cover = apiUrl("/published/" + item.id + "/file");
  if (!physical && !preview) return <NoteCard item={item} owned={owned} />;
  async function act(path: string, body: unknown, success: string) {
    setBusy(true);
    setStatus(undefined);
    try {
      await api(path, { method: "POST", body });
      setStatus({ error: false, text: success });
      setReporting(false);
    } catch (error) {
      setStatus({ error: true, text: message(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={physical ? "listing-card market-card" : "listing-card"}>
      <div className={"listing-art theme-" + (physical ? "ochre" : item.subject.length % 3)}>
        <span aria-hidden="true" className={physical ? "listing-object" : "listing-sheet"}><i /><i /><i /></span>
        {!preview && failedCover !== cover && <LoadingImage src={cover} alt={physical ? item.title + ", cover photo" : ""}
          className="listing-cover" loading="lazy" onError={() => setFailedCover(cover)} />}
      </div>
      <div className="listing-body">
        <div className="listing-meta"><span>{physical ? marketplaceCategory ?? "Uncategorized" : [item.examName, item.subject].filter(Boolean).join(" · ")}</span>{preview && <span className="tag">Preview</span>}</div>
        <h3>{item.title}</h3>
        {physical && <p className="listing-extra">{details}</p>}
        <p className={physical ? "market-description" : undefined}>{item.description}</p>
        <div className="card-actions">
          <strong>{item.priceMinor > 0 ? price(item.priceMinor) : "Free"}</strong>
          {!preview && <button type="button" disabled={busy} onClick={() => void act("/pickup", { listingId: item.id }, "Pickup requested.")}>Request pickup</button>}
        </div>
        {!preview && <div className="row listing-extra">
          <ExpandableMedia listing={item} published />
          {physical && item.pickupLocation && <details><summary>Pickup location</summary><PickupMap location={item.pickupLocation} placeId={item.pickupPlaceId} /></details>}
          <button type="button" className="text-button" aria-expanded={reporting} onClick={() => setReporting(!reporting)}>Report</button>
        </div>}
        {reporting && <form className="stack" onSubmit={(event) => {
          event.preventDefault();
          const reason = new FormData(event.currentTarget).get("reason");
          void act("/moderation/listings/" + item.id + "/reports", { reason }, "Report submitted.");
        }}>
          <label>Reason <textarea name="reason" required maxLength={800} rows={2} /></label>
          <button disabled={busy}>Send report</button>
        </form>}
        {status && <Feedback error={status.error}>{status.text}{status.error && status.text === "Sign in to continue." && <> <Link href="/account">Sign in</Link></>}</Feedback>}
      </div>
    </article>
  );
}

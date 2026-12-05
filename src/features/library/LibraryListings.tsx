"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, message } from "@/lib/api";
import { price, statusLabel } from "@/lib/format";
import { PickupMap } from "@/features/listings/PickupLocation";
import { ListingMedia } from "@/features/listings/ListingMedia";
import { scopeLabels, type Listing } from "@/features/listings/model";
import { Feedback } from "@/ui/Feedback";
import { DeleteListingDialog } from "./DeleteListingDialog";

function ListingPage({ drafts, onPublished }: { drafts: boolean; onPublished: (title: string) => void }) {
  const [items, setItems] = useState<Listing[]>();
  const [error, setError] = useState("");
  const [offset, setOffset] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState<Listing>();
  const [publishing, setPublishing] = useState<string>();
  const [publishError, setPublishError] = useState<{ id: string; text: string }>();

  async function publish(draft: Listing) {
    if (publishing) return;
    setPublishing(draft.id);
    setPublishError(undefined);
    try {
      await api("/listings/" + draft.id + "/publish", { method: "POST", body: { revision: draft.revision } });
      onPublished(draft.title);
    } catch (cause) {
      setPublishError({ id: draft.id, text: message(cause) });
    } finally {
      setPublishing(undefined);
    }
  }

  function onDeleted() {
    setSelected(undefined);
    if (items?.length === 1 && offset > 0) setOffset(offset - 1);
    else setRefresh(value => value + 1);
  }
  useEffect(() => {
    const abort = new AbortController();
    setItems(undefined);
    setError("");
    api<Listing[]>("/listings/mine?drafts=" + drafts + "&page=" + offset, { signal: abort.signal })
      .then(rows => { if (!abort.signal.aborted) setItems(rows); })
      .catch(e => { if (!abort.signal.aborted) setError(message(e)); });
    return () => abort.abort();
  }, [drafts, offset, refresh]);
  if (error) return <Feedback error>{error}</Feedback>;
  if (!items) return <Feedback>Loading listings…</Feedback>;
  const visible = items.filter(row => drafts === ["DRAFT", "REJECTED", "ARCHIVED"].includes(row.status));
  return <div className="stack">
    {selected && <DeleteListingDialog listing={selected} onCancel={() => setSelected(undefined)} onDeleted={onDeleted} />}
    {!visible.length && <p>{drafts ? "No drafts yet." : "No listings yet."}</p>}
    {visible.slice(0, 20).map(listing => <article className="activity-row stack" key={listing.id}>
      <div className="row split"><h3>{listing.title}</h3><span className="tag">{listing.status === "APPROVED" ? "Published" : statusLabel(listing.status)}</span></div>
      <dl className="listing-fields">
        <div><dt>Listed in</dt><dd>{scopeLabels[listing.scope]}</dd></div>
        <div><dt>Price</dt><dd>{listing.priceMinor ? price(listing.priceMinor) : "Free"}</dd></div>
        <div><dt>Description</dt><dd>{listing.description}</dd></div>
        <div><dt>Pickup location</dt><dd>{listing.scope === "CAMPUS_MARKETPLACE"
          ? listing.pickupLocation?.trim() || "No address provided"
          : "Digital download · No pickup needed"}</dd></div>
      </dl>
      {listing.scope === "CAMPUS_MARKETPLACE" && listing.pickupLocation?.trim() &&
        <PickupMap location={listing.pickupLocation} placeId={listing.pickupPlaceId} />}
      {listing.assetId && listing.status !== "ARCHIVED" && <ListingMedia listing={listing} />}
      <div className="row">
        {listing.status === "DRAFT" && <button type="button" disabled={Boolean(publishing)} onClick={() => void publish(listing)}>
          {publishing === listing.id ? "Publishing…" : "Create listing"}
        </button>}
        {["DRAFT", "REJECTED"].includes(listing.status) && <Link className="button secondary" href={"/upload?draft=" + listing.id}>Edit</Link>}
        <button type="button" className="danger" disabled={publishing === listing.id} onClick={() => setSelected(listing)}>Delete</button>
      </div>
      {publishError?.id === listing.id && <Feedback error>{publishError.text}</Feedback>}
    </article>)}
    {(offset > 0 || items.length > 20) && <div className="row">
      <button className="secondary" disabled={!offset} onClick={() => setOffset(offset - 1)}>Previous page</button>
      <button className="secondary" disabled={items.length <= 20} onClick={() => setOffset(offset + 1)}>Next page</button>
    </div>}
  </div>;
}

export function LibraryListings() {
  const [drafts, setDrafts] = useState(true);
  const [publishedTitle, setPublishedTitle] = useState("");
  return <><div className="row" role="group" aria-label="Listing status">
    {["Drafts", "Your listings"].map((label, index) => <button key={label} aria-pressed={drafts === (index === 0)}
      className={drafts === (index === 0) ? "" : "secondary"} onClick={() => { setPublishedTitle(""); setDrafts(index === 0); }}>{label}</button>)}
  </div>
    {publishedTitle && <Feedback>“{publishedTitle}” is published.</Feedback>}
    <ListingPage key={String(drafts)} drafts={drafts} onPublished={title => { setPublishedTitle(title); setDrafts(false); }} />
  </>;
}

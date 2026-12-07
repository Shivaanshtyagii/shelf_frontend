"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { currentMember } from "@/features/account/session";
import type { Member } from "@/features/account/model";
import { api, message } from "@/lib/api";
import { price, statusLabel } from "@/lib/format";
import { ExpandableMedia } from "@/features/listings/ListingMedia";
import { PickupMap } from "@/features/listings/PickupLocation";
import { scopeLabels, type Listing, type Scope } from "@/features/listings/model";
import { Feedback } from "@/ui/Feedback";
import { AccountActivity } from "./AccountActivity";
import { DeleteListingDialog } from "./DeleteListingDialog";
import { useLibraryCounts } from "./useLibraryCounts";
import styles from "./library.module.css";

const categories = { ALL: "All", ...scopeLabels, CAMPUS_MARKETPLACE: "Marketplace" };
type Category = keyof typeof categories;

export function LibraryListings() {
  const drafts = useSearchParams().get("tab") === "drafts";
  const [member, setMember] = useState<Member | null>();
  const [error, setError] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    currentMember(abort.signal).then(value => { if (!abort.signal.aborted) setMember(value ?? null); })
      .catch(cause => { if (!abort.signal.aborted) setError(message(cause)); });
    return () => abort.abort();
  }, []);
  if (error) return <Feedback error>{error}</Feedback>;
  if (member === undefined) return <Feedback>Loading your library…</Feedback>;
  if (!member) return <p><Link href="/account">Sign in</Link> to manage your listings.</p>;
  return <>
    <ListingBrowser drafts={drafts} />
    <AccountActivity memberId={member.id} />
  </>;
}

function ListingBrowser({ drafts }: { drafts: boolean }) {
  const [revision, setRevision] = useState(0);
  const counts = useLibraryCounts(revision);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Category>("ALL");
  return <>
    <nav className={styles.pills} aria-label="My Stuff sections">
      {[{ draft: false, name: "Your listings", count: counts && counts.published + counts.pending },
        { draft: true, name: "Drafts", count: counts?.drafts }].map(tab =>
        <Link key={tab.name} href={tab.draft ? "?tab=drafts" : "?tab=published"} scroll={false}
          aria-current={drafts === tab.draft ? "page" : undefined}>{tab.name}{tab.count !== undefined && ` (${tab.count})`}</Link>)}
    </nav>
    <div className={styles.filters}>
      <label>Search by title<input type="search" value={title} maxLength={120}
        onChange={event => setTitle(event.target.value)} /></label>
      <div className={styles.pills} role="group" aria-label="Category">
        {(Object.keys(categories) as Category[]).map(key => <button key={key} type="button"
          aria-pressed={category === key} onClick={() => setCategory(key)}>{categories[key]}</button>)}
      </div>
    </div>
    <Results key={JSON.stringify([drafts, category, title.trim()])} drafts={drafts} title={title.trim()}
      scope={category === "ALL" ? undefined : category} onChange={() => setRevision(value => value + 1)} />
  </>;
}

function Results({ drafts, title, scope, onChange }: {
  drafts: boolean; title: string; scope?: Scope; onChange: () => void;
}) {
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [items, setItems] = useState<Listing[]>();
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Listing>();
  useEffect(() => {
    const abort = new AbortController();
    setItems(undefined);
    setError("");
    const query = new URLSearchParams({ drafts: String(drafts), page: String(page), title });
    if (scope) query.set("scope", scope);
    const timer = window.setTimeout(() => {
      api<Listing[]>("/listings/mine?" + query, { signal: abort.signal })
        .then(rows => { if (!abort.signal.aborted) setItems(rows); })
        .catch(cause => { if (!abort.signal.aborted) setError(message(cause)); });
    }, title ? 180 : 0);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [drafts, page, title, scope, revision]);

  if (error) return <Feedback error>{error}</Feedback>;
  if (!items) return <Feedback>Loading listings…</Feedback>;
  if (!items.length && !page) return <div className={styles.empty}>
    <h2>{title || scope ? "No matching listings" : drafts ? "No drafts yet" : "No listings yet"}</h2>
    {title || scope ? <p>Try another title or category.</p> : <Link href="/upload">Create a listing</Link>}
  </div>;
  return <>
    <div className={styles.grid}>
      {items.slice(0, 20).map(item => <ListingCard key={item.id} item={item} onDelete={() => setSelected(item)} />)}
    </div>
    {(page > 0 || items.length > 20) && <div className="row">
      <button className="secondary" disabled={!page} onClick={() => setPage(page - 1)}>Previous page</button>
      <button className="secondary" disabled={items.length <= 20} onClick={() => setPage(page + 1)}>Next page</button>
    </div>}
    {selected && <DeleteListingDialog listing={selected} onCancel={() => setSelected(undefined)} onDeleted={() => {
      setSelected(undefined);
      if (items.length === 1 && page) setPage(page - 1);
      else setRevision(value => value + 1);
      onChange();
    }} />}
  </>;
}

function ListingCard({ item, onDelete }: { item: Listing; onDelete: () => void }) {
  const published = item.status === "APPROVED";
  const editable = published || item.status === "DRAFT" || item.status === "REJECTED";
  const physical = item.scope === "CAMPUS_MARKETPLACE";
  return <article className={styles.card}>
    <div className="row split"><h2>{item.title}</h2>
      <span className={published ? "tag" : styles.status}>{published ? "Published" : statusLabel(item.status)}</span>
    </div>
    <div className="row split"><span className={styles.category}>Listed in {categories[item.scope]}</span>
      <strong>{item.priceMinor ? price(item.priceMinor) : "Free"}</strong></div>
    <p className={styles.snippet}>{item.description}</p>
    <p className="muted">{physical ? "Pickup · " + (item.pickupLocation || "No address provided") : "Digital download · No pickup needed"}</p>
    {physical && item.pickupLocation && <details><summary>View pickup map</summary>
      <PickupMap location={item.pickupLocation} placeId={item.pickupPlaceId} /></details>}
    {item.assetId && item.status !== "ARCHIVED" && <ExpandableMedia listing={item} />}
    <div className="row">
      {editable && <Link className={published ? "button secondary" : "button"} href={"/upload?draft=" + item.id}>
        {published ? "Edit" : "Continue editing"}</Link>}
      <button type="button" className="danger" onClick={onDelete}>Delete</button>
    </div>
  </article>;
}

"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useState } from "react";
import { currentMember } from "@/features/account/session";
import type { Member } from "@/features/account/model";
import { api, message } from "@/lib/api";
import { price, statusLabel } from "@/lib/format";
import { ExpandableMedia } from "@/features/listings/ListingMedia";
import { PickupMap } from "@/features/listings/PickupLocation";
import { scopeLabels, type Listing, type Scope } from "@/features/listings/model";
import { Feedback } from "@/ui/Feedback";
import { PendingResults } from "@/ui/Skeleton";
import { LibrarySkeleton } from "./LibrarySkeleton";
import SavedNotes from "./SavedNotes";
import { AccountActivity } from "./AccountActivity";
import { DeleteListingDialog } from "./DeleteListingDialog";
import { useLibraryCounts } from "./useLibraryCounts";
import styles from "./library.module.css";

const categories = { ALL: "All", ...scopeLabels, CAMPUS_MARKETPLACE: "Marketplace" };
type Category = keyof typeof categories;

export function LibraryListings() {
  const tab = useSearchParams().get("tab");
  const [member, setMember] = useState<Member | null>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    currentMember(abort.signal).then(value => { if (!abort.signal.aborted) setMember(value ?? null); })
      .catch(cause => { if (!abort.signal.aborted) setError(message(cause)); });
    return () => abort.abort();
  }, [retry]);
  if (error) return <Feedback error>{error} <button onClick={() => { setError(""); setRetry(retry + 1); }}>Retry</button></Feedback>;
  if (member === null) return <p><Link href="/account">Sign in</Link> to manage your listings.</p>;
  return <ListingBrowser tab={tab} memberId={member?.id} />;
}

function ListingBrowser({ tab, memberId }: { tab: string | null; memberId?: string }) {
  const active = tab === "drafts" || tab === "saved" || tab === "activity" ? tab : "published";
  const drafts = active === "drafts";
  const [revision, setRevision] = useState(0);
  const counts = useLibraryCounts(revision, !!memberId);
  const [page, setPage] = useState(0);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Category>("ALL");
  return <>
    <div className={styles.stats}>
      <span><b>{counts?.published ?? "—"}</b> Published</span>
      <span><b>{counts?.views?.toLocaleString() ?? "—"}</b> Note views</span>
      <span><b>{counts?.saved ?? "—"}</b> Saved</span>
    </div>
    <nav className={styles.tabs} aria-label="My Stuff sections">
      {[{ key: "published", name: counts?.pending ? "Published & pending" : "Published", count: counts && counts.published + counts.pending },
        { key: "drafts", name: "Drafts", count: counts?.drafts },
        { key: "saved", name: "Saved Notes", count: counts?.saved },
        { key: "activity", name: "Account activity", count: undefined }].map(item =>
        <Link key={item.key} href={"?tab=" + item.key} scroll={false} onClick={() => setPage(0)}
          aria-current={active === item.key ? "page" : undefined}>{item.name}{item.count !== undefined && ` (${item.count})`}</Link>)}
    </nav>
    {active === "saved" ? (memberId ? <SavedNotes /> : <LibrarySkeleton />) : active === "activity" ? (memberId ? <AccountActivity memberId={memberId} /> : <LibrarySkeleton />) : <>
    <div className={styles.filters}>
      <label>Search by title<input type="search" value={title} maxLength={120}
        onChange={event => { setPage(0); setTitle(event.target.value); }} /></label>
      <div className={styles.pills} role="group" aria-label="Category">
        {(Object.keys(categories) as Category[]).map(key => <button key={key} type="button"
          aria-pressed={category === key} onClick={() => { setPage(0); setCategory(key); }}>{categories[key]}</button>)}
      </div>
    </div>
    {memberId ? <Results key={String(drafts)} page={page} setPage={setPage} drafts={drafts} title={title.trim()}
      scope={category === "ALL" ? undefined : category} onChange={() => setRevision(value => value + 1)} /> : <LibrarySkeleton />}
    </>}
  </>;
}

function Results({ page, setPage, drafts, title, scope, onChange }: {
  page: number; setPage: (page: number) => void; drafts: boolean; title: string; scope?: Scope; onChange: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [items, setItems] = useState<Listing[]>();
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Listing>();
  const refreshCounts = useEffectEvent(onChange);
  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setError("");
    const query = new URLSearchParams({ drafts: String(drafts), page: String(page), title });
    if (scope) query.set("scope", scope);
    let timer: number;
    let attempts = 0;
    let lastActivity = Date.now();
    let paused = false;
    const resume = () => {
      if (document.hidden || !navigator.onLine) return;
      lastActivity = Date.now();
      if (paused) {
        paused = false;
        timer = window.setTimeout(load, 0);
      }
    };
    const load = async () => {
      if (abort.signal.aborted) return;
      if (attempts && (document.hidden || !navigator.onLine || Date.now() - lastActivity >= 120000)) {
        paused = true;
        return;
      }
      try {
        const rows = await api<Listing[]>("/listings/mine?" + query, { signal: abort.signal });
        if (abort.signal.aborted) return;
        setItems(rows);
        if (!rows.some(row => row.scanInProgress)) {
          if (attempts) refreshCounts();
          return;
        }
      } catch (cause) {
        if (abort.signal.aborted) return;
        if (!attempts) {
          setError(message(cause));
          return;
        }
      } finally {
        if (!abort.signal.aborted) setLoading(false);
      }
      if (attempts < 7) {
        timer = window.setTimeout(load, Math.min(30000, 4000 * 2 ** attempts++));
      }
    };
    document.addEventListener("visibilitychange", resume, { signal: abort.signal });
    for (const event of ["online", "pointerdown", "keydown", "scroll"]) {
      window.addEventListener(event, resume, { signal: abort.signal });
    }
    timer = window.setTimeout(load, title ? 180 : 0);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [drafts, page, title, scope, revision]);

  if (error) return <Feedback error>{error} <button onClick={() => setRevision(value => value + 1)}>Retry</button></Feedback>;
  if (!items) return <LibrarySkeleton />;
  if (!items.length && !page) return <div className={styles.empty}>
    <h2>{title || scope ? "No matching listings" : drafts ? "No drafts yet" : "No listings yet"}</h2>
    {title || scope ? <p>Try another title or category.</p> : <Link href="/upload">Create a listing</Link>}
  </div>;
  return <>
    <PendingResults busy={loading}><div className={styles.grid}>
      {items.slice(0, 20).map(item => <ListingCard key={item.id} item={item} onDelete={() => setSelected(item)} />)}
    </div></PendingResults>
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
  const editLabel = published ? "Edit" : "Continue editing";
  return <article className={styles.card}>
    <svg className={styles.icon} width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d={physical ? "M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10" : "M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h8"} />
    </svg>
    <div className={styles.info}>
      <div className={styles.heading}>
        <h2>{published && !physical ? <Link href={`/notes/${item.id}`}>{item.title}</Link> : item.title}</h2>
        <span className={published ? "tag" : styles.status}>{published ? "Published" : item.scanInProgress ? "Checking upload" : item.status === "PENDING" ? "Under review" : statusLabel(item.status)}</span>
      </div>
      <div className={styles.metadata}>
        <span>{categories[item.scope]}</span>
        <strong>{item.priceMinor ? price(item.priceMinor) : "Free"}</strong>
        {physical && <span>Pickup · {item.pickupLocation || "No address provided"}</span>}
      </div>
      {item.description && <p className={styles.snippet}>{item.description}</p>}
      {physical && item.pickupLocation && <details><summary>View pickup map</summary>
        <PickupMap location={item.pickupLocation} placeId={item.pickupPlaceId} /></details>}
      {physical && item.assetId && item.status !== "ARCHIVED" && item.status !== "PENDING" && <ExpandableMedia listing={item} />}
    </div>
    <div className={styles.actions}>
      {editable && <Link className="button secondary" href={"/upload?draft=" + item.id}
        title={editLabel} aria-label={editLabel + " " + item.title}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 15.5 16.5 3a2.1 2.1 0 0 1 3 0L21 4.5a2.1 2.1 0 0 1 0 3L8.5 20 3 21zM14 5.5l4.5 4.5" />
        </svg>
      </Link>}
      <button type="button" className="danger" onClick={onDelete} title="Delete" aria-label={"Delete " + item.title}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 6h18M9 6V3h6v3M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7" />
        </svg>
      </button>
    </div>
  </article>;
}

import type { ReactNode } from "react";

export function SkeletonBlock({ shape = "line" }: { shape?: "line" | "short" | "pill" | "frame" | "avatar" }) {
  return <span aria-hidden="true" className={"shelf-skeleton sk-" + shape} />;
}

export function NoteCardSkeleton() {
  return <article className="listing-card note-card" aria-hidden="true">
    <div className="note-preview"><div className="note-frame"><SkeletonBlock shape="frame" /></div><div className="note-pager"><SkeletonBlock shape="short" /></div></div>
    <div className="note-details"><div className="note-heading"><SkeletonBlock /><SkeletonBlock shape="short" /></div>
      <div className="note-description"><SkeletonBlock /></div><div className="note-actions"><SkeletonBlock shape="pill" /></div>
    </div></article>;
}

export function ListingCardSkeleton() {
  return <article className="listing-card market-card" aria-hidden="true">
    <div className="listing-art"><SkeletonBlock shape="frame" /></div>
    <div className="listing-body"><div className="listing-meta"><SkeletonBlock shape="short" /></div>
      <h3><SkeletonBlock /></h3><p className="listing-extra"><SkeletonBlock /></p><p className="market-description"><SkeletonBlock /></p>
      <div className="card-actions"><SkeletonBlock shape="pill" /></div><div className="listing-extra"><SkeletonBlock shape="short" /></div>
    </div></article>;
}

export function SkeletonGrid({ marketplace = false, count = 12 }: { marketplace?: boolean; count?: number }) {
  const Card = marketplace ? ListingCardSkeleton : NoteCardSkeleton;
  return <div className="cards" aria-busy="true" aria-label="Loading listings">{Array.from({ length: count }, (_, i) => <Card key={i} />)}</div>;
}

export function PendingResults({ busy, children }: { busy: boolean; children: ReactNode }) {
  return <div className="pending-results" aria-busy={busy}>
    {busy && <span className="pending-cue" role="status">Updating results…</span>}
    {children}
  </div>;
}

export function RowSkeletons({ label }: { label: string }) {
  return <div className="stack" aria-busy="true" aria-label={label}>{[0, 1, 2].map(i =>
    <div className="panel" key={i}><SkeletonBlock /></div>)}</div>;
}

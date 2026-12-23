"use client";

import { useEffect, useRef, useState } from "react";
import { CampusCollegePicker } from "./CampusCollegePicker";
import Link from "next/link";
import { api, ApiError, message } from "@/lib/api";
import { materialTypes, type ListingPage, type Scope } from "@/features/listings/model";
import { PendingResults, SkeletonGrid } from "@/ui/Skeleton";
import { Pagination } from "@/ui/Pagination";
import { Empty, Feedback } from "@/ui/Feedback";
import { currentMember } from "@/features/account/session";
import type { Profile } from "@/features/account/model";
import { ListingCard } from "./ListingCard";
import { previews } from "./previews";
import { ExploreHero, type QuickFilter } from "./ExploreHero";
import { ExploreSearch } from "./ExploreSearch";
import { MarketplaceFilters, type MarketplaceQuery } from "./MarketplaceFilters";
import { useMarketplaceCatalog } from "@/features/listings/marketplace";
import "./discovery.css";

type Query = MarketplaceQuery & { subject: string; materialType: string; branch: string; semester: string; page: number };

export function Discovery({ scope, initialSearch = "", shell = false }: { scope: Scope; initialSearch?: string; shell?: boolean }) {
  const national = scope === "EXPLORE";
  const campusMaterials = scope === "CAMPUS_MATERIALS";
  const marketplace = scope === "CAMPUS_MARKETPLACE";
  const { catalog, error: catalogError } = useMarketplaceCatalog(marketplace && !shell);
  const [query, setQuery] = useState<Query>({ q: initialSearch, subject: "", materialType: "", branch: "", semester: "", sort: national ? "RELEVANCE" : "NEWEST", page: 0 });
  const [search, setSearch] = useState(initialSearch);
  const [quickFilter, setQuickFilter] = useState<QuickFilter>();
  const resources = useRef<HTMLElement>(null);
  const [page, setPage] = useState<ListingPage>();
  const [loadedQuery, setLoadedQuery] = useState(query);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ text: string; status?: number }>();

  const [viewerId, setViewerId] = useState<string>();
  const [collegeName, setCollegeName] = useState<string>();

  useEffect(() => {
    if (shell || scope === "CAMPUS_MARKETPLACE") return;
    const abort = new AbortController();
    currentMember(abort.signal).then(member => {
      if (!abort.signal.aborted) {
        setViewerId(member?.id);
      }
    }).catch(() => {
      if (!abort.signal.aborted) setViewerId(undefined);
    });
    return () => abort.abort();
  }, [scope, shell]);

  useEffect(() => {
    if (shell || national) return;
    const abort = new AbortController();
    api<Profile>("/account/profile", { signal: abort.signal })
      .then(profile => { if (!abort.signal.aborted) setCollegeName(profile.collegeName ?? undefined); })
      .catch(() => {});
    return () => abort.abort();
  }, [national, shell]);

  useEffect(() => {
    if (shell) return;
    const abort = new AbortController();
    const parameters = new URLSearchParams({ q: query.q, subject: query.subject, sort: query.sort, page: String(query.page) });
    if (query.branch) parameters.set("branch", query.branch);
    if (query.semester) parameters.set("semester", query.semester);
    if (query.materialType) parameters.set("materialType", query.materialType);
    if (marketplace) {
      for (const key of ["category", "subcategory", "item", "condition", "saleType"] as const) {
        if (query[key]) parameters.set(key, query[key]);
      }
    }
    if (!national) parameters.set("scope", scope);
    api<ListingPage>((national ? "/explore?" : "/campus?") + parameters, { signal: abort.signal })
      .then(result => { if (!abort.signal.aborted) { setPage(result); setLoadedQuery(query); } })
      .catch((error: unknown) => { if (!abort.signal.aborted) setError({ text: message(error), status: error instanceof ApiError ? error.status : undefined }); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [query, national, marketplace, scope, shell]);

  function update(next: Query) {
    setLoading(true);
    setError(undefined);
    setQuery(next);
  }

  function filterMaterials(filters: Partial<Pick<Query, "branch" | "semester" | "materialType" | "sort">>) {
    update({ ...query, ...filters, page: 0 });
  }

  function toggleFilter(filter: QuickFilter) {
    const next = quickFilter === filter ? undefined : filter;
    setQuickFilter(next);
    setSearch(next?.label ?? query.q);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    resources.current?.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth", block: "start" });
  }

  const showPreviews = national && !!page && !page.items.length && !error && !loadedQuery.q && !loadedQuery.subject && loadedQuery.page === 0;
  const availableCards = showPreviews ? previews : error ? [] : page?.items ?? [];
  const cards = quickFilter
    ? availableCards.filter(card => quickFilter.pattern.test([card.title, card.subject, card.description].join(" ")))
    : availableCards;

  if (!national && error?.status === 409) return <CampusCollegePicker onSaved={() => {
    api<Profile>("/account/profile").then(profile => setCollegeName(profile.collegeName ?? undefined)).catch(() => {});
    update({ ...query, page: 0 });
  }} />;

  const sortField = <label>Sort <select name="sort" defaultValue={query.sort} onChange={campusMaterials ? event => filterMaterials({ sort: event.target.value }) : undefined}>
    <option value="RELEVANCE">Relevance</option><option value="NEWEST">Newest</option>
    {!national && <><option value="PRICE_LOW">Price, low to high</option><option value="PRICE_HIGH">Price, high to low</option></>}
  </select></label>;

  return (
    <>
    {national && <ExploreHero activeFilter={quickFilter} onFilter={toggleFilter} />}
    <section ref={resources} id={national ? "academic-resources" : undefined} className="discovery stack">
      {national ? <h2>Academic resources</h2> : <header className="campus-heading">
        <h1>{marketplace ? "Marketplace" : "Study notes"} <span>at {collegeName ?? "your college"}</span></h1>
      </header>}
      {marketplace && catalogError && !error && <Feedback error>Marketplace categories are unavailable. You can still search listings.</Feedback>}
      {marketplace ? <MarketplaceFilters catalog={catalog} query={query}
        onApply={filters => update({ ...filters, subject: "", materialType: "", branch: "", semester: "", page: 0 })} />
      : campusMaterials ? <div className="campus-material-filters">
        <label>Branch<select value={query.branch} onChange={event => filterMaterials({ branch: event.target.value })}>
          <option value="">All branches</option>
          {page?.filters?.branches.map(branch => <option key={branch}>{branch}</option>)}
        </select></label>
        <label>Semester<select value={query.semester} onChange={event => filterMaterials({ semester: event.target.value })}>
          <option value="">All semesters</option>
          {page?.filters?.semesters.map(semester => <option key={semester} value={semester}>Semester {semester}</option>)}
        </select></label>
        <label>Material type<select value={query.materialType} onChange={event => filterMaterials({ materialType: event.target.value })}>
          <option value="">All materials</option>
          {Object.entries(materialTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        {sortField}
      </div> : <form className="search-bar" onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const q = String(fields.get("q")).trim();
        setQuickFilter(undefined);
        setSearch(q);
        update({ ...query, q, subject: String(fields.get("subject") ?? "").trim(), sort: String(fields.get("sort")), page: 0 });
      }}>
        {national ? <ExploreSearch value={search} onChange={setSearch} /> :
          <label className="search-main">Search <input name="q" type="search" placeholder="Search by topic or title" maxLength={120} /></label>}
        {national && <label>Subject <input name="subject" placeholder="All subjects" maxLength={80} /></label>}
        {sortField}
        <button type="submit">Search</button>
      </form>}
      {loading && !page && <SkeletonGrid marketplace={marketplace} />}
      {error && <Feedback error>{error.text} <button onClick={() => update({ ...query })}>Retry</button> {!national && (error.status === 401 || error.status === 403) &&
        <Link href="/account">{error.status === 401 ? "Sign in" : "Edit profile"}</Link>}</Feedback>}
      {showPreviews && cards.length > 0 && <p className="muted">Sample resources to preview the marketplace.</p>}
      {!!cards.length && <PendingResults busy={loading}><div className="cards">{cards.map((card) => <ListingCard key={card.id} item={card} preview={showPreviews} marketplaceCategory={catalog.find(row => row.code === card.marketplaceItemCode)?.category} owned={!!viewerId && card.ownerId === viewerId} />)}</div></PendingResults>}
      {!loading && !error && !cards.length && (quickFilter
        ? <Empty title="No matching resources on this page.">Submit the search to look across Academic Resources.</Empty>
        : <Empty title="No matching resources.">{campusMaterials || marketplace ? "Try a different combination of filters." : "Try another search or subject."}</Empty>)}
      {!error && page && <Pagination page={query.page} totalPages={page.totalPages ?? 0}
        onChange={nextPage => {
          update({ ...query, page: nextPage });
          resources.current?.scrollIntoView({ block: "start" });
        }} />}
    </section>
    </>
  );
}

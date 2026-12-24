"use client";

import { useEffect, useRef, useState } from "react";
import { MaterialCollegePicker } from "./MaterialCollegePicker";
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

type Query = MarketplaceQuery & { collegeId?: string | null; examGroup?: string; exam?: string; topic?: string; subject: string; materialType: string; branch: string; semester: string; page: number };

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
    if (shell || !marketplace) return;
    const abort = new AbortController();
    api<Profile>("/account/profile", { signal: abort.signal })
      .then(profile => { if (!abort.signal.aborted) setCollegeName(profile.collegeName ?? undefined); })
      .catch(() => {});
    return () => abort.abort();
  }, [marketplace, shell]);

  useEffect(() => {
    if (shell) return;
    const abort = new AbortController();
    const parameters = new URLSearchParams({ q: query.q, subject: query.subject, sort: query.sort, page: String(query.page) });
    if (query.collegeId === null) parameters.set("allColleges", "true");
    else if (query.collegeId) parameters.set("collegeId", query.collegeId);
    if (query.examGroup) parameters.set("examGroup", query.examGroup);
    if (query.exam) parameters.set("exam", query.exam);
    if (query.topic) parameters.set("topic", query.topic);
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
    setSearch("");
    update({ ...query, examGroup: next?.label ?? "", exam: "", subject: "", topic: "", q: "", page: 0 });
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    resources.current?.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth", block: "start" });
  }

  const showPreviews = national && !!page && !page.items.length && !error && !loadedQuery.q && !loadedQuery.examGroup && !loadedQuery.exam && !loadedQuery.subject && !loadedQuery.topic && loadedQuery.page === 0;
  const switchingCollege = campusMaterials && query.collegeId !== loadedQuery.collegeId;
  const cards = showPreviews ? previews : error || switchingCollege ? [] : page?.items ?? [];

  function applyExplore(changes: Partial<Pick<Query, "exam" | "subject" | "topic" | "sort">>) {
    const q = search.trim();
    update({ ...query, ...changes, q, page: 0 });
  }

  function exploreSelect(name: "exam" | "subject" | "topic", label: string, options: string[] = []) {
    const selected = query[name] ?? "";
    return <label>{label}
      <select name={name} value={selected} disabled={loading && name !== "exam"} onChange={event => {
        const value = event.target.value;
        if (name === "exam") applyExplore({ exam: value, subject: "", topic: "" });
        else if (name === "subject") applyExplore({ subject: value, topic: "" });
        else applyExplore({ topic: value });
      }}>
        <option value="">All {name}s</option>
        {selected && !options.includes(selected) && <option>{selected}</option>}
        {options.map(option => <option key={option}>{option}</option>)}
      </select>
    </label>;
  }

  if (marketplace && error?.status === 409) return <CampusCollegePicker onSaved={() => {
    api<Profile>("/account/profile").then(profile => setCollegeName(profile.collegeName ?? undefined)).catch(() => {});
    update({ ...query, page: 0 });
  }} />;

  const sortField = <label>Sort <select name="sort" value={query.sort} onChange={event => (national ? applyExplore : filterMaterials)({ sort: event.target.value })}>
    <option value="RELEVANCE">Relevance</option><option value="NEWEST">Newest</option>
    <option value="PRICE_LOW">Price, low to high</option><option value="PRICE_HIGH">Price, high to low</option>
  </select></label>;

  return (
    <>
    {national && <ExploreHero activeFilter={quickFilter} onFilter={toggleFilter} />}
    <section ref={resources} id={national ? "academic-resources" : undefined} className="discovery stack">
      {national ? <h2>Academic resources</h2> : <header className="campus-heading">
        {marketplace ? <h1>Marketplace <span>at {collegeName ?? "your college"}</span></h1>
          : <MaterialCollegePicker colleges={page?.filters?.colleges ?? []}
              selectedId={query.collegeId === undefined ? page?.filters?.selectedCollegeId : query.collegeId}
              onSelect={collegeId => update({ ...query, collegeId, branch: "", semester: "", materialType: "", page: 0 })} />}
      </header>}
      {marketplace && catalogError && !error && <Feedback error>Marketplace categories are unavailable. You can still search listings.</Feedback>}
      {marketplace ? <MarketplaceFilters catalog={catalog} query={query}
        onApply={filters => update({ ...filters, subject: "", materialType: "", branch: "", semester: "", page: 0 })} />
      : campusMaterials ? <div className="campus-material-filters">
        <label>Branch<select disabled={loading && switchingCollege} value={query.branch} onChange={event => filterMaterials({ branch: event.target.value })}>
          <option value="">All branches</option>
          {page?.filters?.branches.map(branch => <option key={branch}>{branch}</option>)}
        </select></label>
        <label>Semester<select disabled={loading && switchingCollege} value={query.semester} onChange={event => filterMaterials({ semester: event.target.value })}>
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
        applyExplore({});
      }}>
        <ExploreSearch value={search} onChange={value => { setQuickFilter(undefined); setSearch(value); }} />
        {exploreSelect("exam", "Exam", page?.exploreFilters?.exams)}
        {exploreSelect("subject", "Subject", page?.exploreFilters?.subjects)}
        {exploreSelect("topic", "Topics", page?.exploreFilters?.topics)}
        {sortField}
        <button type="submit">Search</button>
      </form>}
      {loading && (!page || switchingCollege) && <SkeletonGrid marketplace={marketplace} />}
      {error && <Feedback error>{error.text} <button onClick={() => update({ ...query })}>Retry</button> {!national && (error.status === 401 || error.status === 403) &&
        <Link href="/account">{error.status === 401 ? "Sign in" : "Edit profile"}</Link>}</Feedback>}
      {showPreviews && cards.length > 0 && <p className="muted">Sample resources to preview the marketplace.</p>}
      {!!cards.length && <PendingResults busy={loading}><div className="cards">{cards.map((card) => <ListingCard key={card.id} item={card} preview={showPreviews} marketplaceCategory={catalog.find(row => row.code === card.marketplaceItemCode)?.category} owned={!!viewerId && card.ownerId === viewerId} />)}</div></PendingResults>}
      {!loading && !error && !cards.length && <Empty title="No matching resources.">
        Try fewer filters. <button type="button" className="text-button" onClick={() => resources.current?.querySelector<HTMLElement>("input, select")?.focus()}>Back to filters</button>
      </Empty>}
      {!error && !switchingCollege && page && <Pagination page={query.page} totalPages={page.totalPages ?? 0}
        onChange={nextPage => {
          update({ ...query, page: nextPage });
          resources.current?.scrollIntoView({ block: "start" });
        }} />}
    </section>
    </>
  );
}

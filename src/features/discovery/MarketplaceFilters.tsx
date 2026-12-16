import { useState } from "react";
import { MarketplaceCategoryFields, type MarketplaceCategorySelection } from "@/features/listings/MarketplaceCategoryFields";
import { itemConditions, saleTypes, type MarketplaceItem } from "@/features/listings/marketplace";

export type MarketplaceQuery = MarketplaceCategorySelection & {
  q: string; sort: string; condition?: string; saleType?: string;
};

export function MarketplaceFilters({ catalog, query, onApply }: {
  catalog: MarketplaceItem[];
  query: MarketplaceQuery;
  onApply: (query: MarketplaceQuery) => void;
}) {
  const [search, setSearch] = useState(query.q);
  const hasFilters = Boolean(query.category || query.condition || query.saleType);

  return <div className="marketplace-filters">
    <div className="marketplace-toolbar">
      <form className="marketplace-search" role="search" onSubmit={event => {
        event.preventDefault();
        onApply({ ...query, q: search.trim() });
      }}>
        <input type="search" aria-label="Search Marketplace" maxLength={120}
          value={search} onChange={event => setSearch(event.target.value)} placeholder="Search products" />
        <button type="submit" aria-label="Search Marketplace">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="10" cy="10" r="6.5" /><path d="m15 15 5 5" />
          </svg>
        </button>
      </form>
      <MarketplaceCategoryFields catalog={catalog} initial={query} filtering
        onChange={selection => onApply({ ...query, category: selection.category, subcategory: selection.subcategory, item: selection.item })} />
      <label><span>Condition</span><select value={query.condition ?? ""}
        onChange={event => onApply({ ...query, condition: event.target.value })}>
        <option value="">Any condition</option>
        {Object.entries(itemConditions).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
      </select></label>
      <label><span>Listing type</span><select value={query.saleType ?? ""}
        onChange={event => onApply({ ...query, saleType: event.target.value })}>
        <option value="">All listing types</option>
        {Object.entries(saleTypes).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
      </select></label>
      {hasFilters && <button type="button" className="text-button marketplace-clear"
        onClick={() => onApply({ q: query.q, sort: query.sort })}>Clear</button>}
      <label className="marketplace-sort"><span>Sort</span><select value={query.sort}
        onChange={event => onApply({ ...query, sort: event.target.value })}>
        <option value="RELEVANCE">Best match</option><option value="NEWEST">Newest</option>
        <option value="PRICE_LOW">Price ↑</option><option value="PRICE_HIGH">Price ↓</option>
      </select></label>
    </div>
    {query.q && <button className="secondary marketplace-search-term" type="button" aria-label={`Clear search for ${query.q}`}
      onClick={() => { setSearch(""); onApply({ ...query, q: "" }); }}>{query.q} ×</button>}
  </div>;
}

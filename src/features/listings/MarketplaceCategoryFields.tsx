import { useState } from "react";
import type { MarketplaceItem } from "./marketplace";

export type MarketplaceCategorySelection = { category?: string; subcategory?: string; item?: string };

function withOtherLast(values: string[]) {
  const unique = [...new Set(values)];
  return [...unique.filter(value => value !== "Other"), ...unique.filter(value => value === "Other")];
}

export function MarketplaceCategoryFields({ catalog, initial, filtering = false, onChange }: {
  catalog: MarketplaceItem[];
  initial?: MarketplaceCategorySelection;
  filtering?: boolean;
  onChange?: (selection: MarketplaceCategorySelection) => void;
}) {
  const [draft, setDraft] = useState(initial ?? {});
  const selection = filtering ? initial ?? {} : draft;
  const categories = withOtherLast(catalog.map(row => row.category));
  const inCategory = catalog.filter(row => row.category === selection.category);
  const subcategories = withOtherLast(inCategory.map(row => row.subcategory));
  const items = inCategory.filter(row => row.subcategory === selection.subcategory);
  const fallback = items.length === 1 && items[0].item === "Other" ? items[0] : undefined;

  function select(next: MarketplaceCategorySelection) {
    if (filtering) onChange?.(next);
    else setDraft(next);
  }

  return <>
    <label><span>Category</span>
      <select name="category" value={selection.category ?? ""} required={!filtering && catalog.length > 0}
        onChange={event => {
          const category = event.target.value;
          select({ category, subcategory: category === "Other" ? "Other" : undefined });
        }}>
        <option value="">{filtering ? "All categories" : "Choose a category"}</option>
        {categories.map(category => <option key={category}>{category}</option>)}
      </select>
    </label>
    {selection.category && selection.category !== "Other" && <label><span>Subcategory</span>
      <select name="subcategory" value={selection.subcategory ?? ""} required={!filtering}
        onChange={event => select({ category: selection.category, subcategory: event.target.value })}>
        <option value="">{filtering ? "All subcategories" : "Choose a subcategory"}</option>
        {subcategories.map(subcategory => <option key={subcategory}>{subcategory}</option>)}
      </select>
    </label>}
    {fallback && !filtering && <input type="hidden" name="item" value={fallback.code} />}
    {selection.subcategory && !fallback && <label><span>Item type</span>
      <select name="item" value={selection.item ?? ""} required={!filtering}
        onChange={event => select({ ...selection, item: event.target.value })}>
        <option value="">{filtering ? "All item types" : "Choose an item type"}</option>
        {items.map(row => <option key={row.code} value={row.code}>{row.item}</option>)}
      </select>
    </label>}
  </>;
}

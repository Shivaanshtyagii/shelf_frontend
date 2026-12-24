import { useEffect, useRef, useState } from "react";
import type { MaterialCollege } from "@/features/listings/model";

type Props = {
  colleges: MaterialCollege[];
  selectedId?: string | null;
  onSelect: (id: string | null) => void;
};

export function MaterialCollegePicker({ colleges, selectedId, onSelect }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(false);
  const selected = colleges.find(c => c.id === selectedId);
  const term = search.trim().toLowerCase();
  const ranked = selected ? [selected, ...colleges.filter(c => c !== selected)] : colleges;
  const matches = term ? colleges.filter(c =>
    (c.name + " " + (c.aliases ?? "")).toLowerCase().includes(term)) : ranked;
  const visible = expanded || term ? matches : matches.slice(0, 5);

  useEffect(() => {
    if (!open) return;
    function outside(event: Event) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function select(id: string | null) {
    close();
    onSelect(id);
  }

  return <div className="college-browser" ref={root} onKeyDown={event => {
    if (event.key === "Escape" && open) close();
  }}>
    <h1>Study notes <span>at <button type="button" ref={trigger} aria-expanded={open}
      onClick={() => { setSearch(""); setExpanded(false); setOpen(!open); }}>
      {selected?.name ?? "All Colleges & Institutes"}
    </button></span></h1>
    {open && <div className="college-menu">
      <input autoFocus type="search" placeholder="Search college or university" aria-label="Search colleges"
        value={search} onChange={event => setSearch(event.target.value)} />
      <button type="button" aria-pressed={!selectedId} onClick={() => select(null)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/>
        </svg>
        <span>All Colleges &amp; Institutes<small>View study materials from every campus</small></span>
      </button>
      <p>{term ? "Search results" : expanded ? "All colleges" : "Recent & popular"}</p>
      <div className="college-options">
        {visible.map(college => <button type="button" key={college.id} aria-pressed={college.id === selectedId}
          onClick={() => select(college.id)}>
          <span aria-hidden="true">{college.id === selectedId ? "✓" : ""}</span>
          {college.name}
        </button>)}
        {!matches.length && <p>{term ? "No matching colleges" : "No colleges have published notes yet"}</p>}
      </div>
      {visible.length < matches.length && <button type="button" onClick={() => setExpanded(true)}>
        View all {matches.length} colleges →
      </button>}
    </div>}
  </div>;
}

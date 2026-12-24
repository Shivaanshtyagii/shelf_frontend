import { HeroNoteDeck } from "./HeroNoteDeck";

const quickFilters = [
  { label: "PYQs", query: "PYQs OR PYQ OR previous year OR past papers" },
  { label: "Lab Manuals", query: "lab manual OR lab manuals" },
  { label: "Cheatsheets", query: "cheatsheet OR cheatsheets OR cheat sheet" },
  { label: "Handwritten", query: "handwritten" },
  { label: "Mid-Sem", query: "mid sem OR mid semester" },
] as const;

export type QuickFilter = (typeof quickFilters)[number];

export function ExploreHero({ activeFilter, onFilter }: {
  activeFilter: QuickFilter | undefined;
  onFilter: (filter: QuickFilter) => void;
}) {
  return (
    <section className="hero">
      <div>
        <h1>Find notes worth<br className="wide-only" /> keeping.</h1>
        <p>Explore study notes, revision guides, and course resources shared by students.</p>
        <div className="hero-filters" role="group" aria-label="Quick filters">
          {quickFilters.map(filter => (
            <button key={filter.label} type="button" aria-pressed={activeFilter === filter}
              aria-controls="academic-resources" onClick={() => onFilter(filter)}>
              {filter.label}
            </button>
          ))}
        </div>
      </div>
      <HeroNoteDeck />
    </section>
  );
}

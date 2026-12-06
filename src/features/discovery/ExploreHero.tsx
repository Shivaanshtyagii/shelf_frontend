import { HeroNoteDeck } from "./HeroNoteDeck";

export const quickFilters = [
  { label: "PYQs", pattern: /\b(?:pyqs?|past papers?|previous[- ]year(?:s)?(?: questions?)?)\b/i },
  { label: "Lab Manuals", pattern: /\blab[- ]manuals?\b/i },
  { label: "Cheatsheets", pattern: /\bcheat[- ]?sheets?\b/i },
  { label: "Handwritten", pattern: /\bhand[- ]?written\b/i },
  { label: "Mid-Sem", pattern: /\bmid[- ]?sem(?:ester|s)?\b/i },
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

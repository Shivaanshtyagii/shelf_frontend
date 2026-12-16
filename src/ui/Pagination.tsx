export function Pagination({ page, totalPages, onChange }: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages < 2) return null;

  const first = Math.max(0, Math.min(page - 2, totalPages - 5));
  const visible = Array.from({ length: Math.min(5, totalPages) }, (_, index) => first + index);

  return <nav className="pagination" aria-label="Listing pages">
    <button className="secondary" type="button" aria-label="Previous page" disabled={page === 0}
      onClick={() => onChange(page - 1)}>‹</button>
    {visible.map(number => <button key={number} type="button" aria-label={`Page ${number + 1}`}
      aria-current={number === page ? "page" : undefined} className={number === page ? undefined : "secondary"}
      onClick={() => { if (number !== page) onChange(number); }}>{number + 1}</button>)}
    <button className="secondary" type="button" aria-label="Next page" disabled={page >= totalPages - 1}
      onClick={() => onChange(page + 1)}>›</button>
    <small>of {totalPages} pages</small>
  </nav>;
}

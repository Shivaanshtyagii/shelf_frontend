import Link from "next/link";

export function Wordmark() {
  return (
    <Link href="/" className="wordmark" aria-label="Shelf home">
      <span aria-hidden="true" className="wordmark-icon" />
      shelf
    </Link>
  );
}

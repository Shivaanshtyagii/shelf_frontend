import Image from "next/image";
import Link from "next/link";

export function Wordmark({ onDark = false }: { onDark?: boolean }) {
  return (
    <Link href="/" className="wordmark" aria-label="ShelfHub home">
      <Image src={onDark ? "/shelfhub-logo-on-dark.svg" : "/shelfhub-logo.svg"} alt="ShelfHub" width={622} height={190} unoptimized />
    </Link>
  );
}

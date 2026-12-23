import { LibrarySkeleton } from "@/features/library/LibrarySkeleton";
import Link from "next/link";
import { Suspense } from "react";
import { LibraryListings } from "@/features/library/LibraryListings";
import styles from "@/features/library/library.module.css";

export const metadata = { title: "My Stuff" };

export default function MyStuffPage() {
  return <section className={styles.page}>
    <Link href="/account/dashboard">← Back to Profile</Link>
    <header className="row split">
      <div><h1>My Stuff &amp; Saved Library</h1><p className="muted">Manage your study notes, campus listings and bookmarks.</p></div>
      <Link className="button" href="/upload">+ Create new listing</Link>
    </header>
    <Suspense fallback={<LibrarySkeleton />}><LibraryListings /></Suspense>
  </section>;
}

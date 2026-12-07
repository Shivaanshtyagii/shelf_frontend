import Link from "next/link";
import { Suspense } from "react";
import { LibraryListings } from "@/features/library/LibraryListings";
import styles from "@/features/library/library.module.css";

export const metadata = { title: "My Stuff" };

export default function MyStuffPage() {
  return <section className={styles.page}>
    <Link href="/account/dashboard">← Back to Profile</Link>
    <header className="row split">
      <h1>My Stuff</h1>
      <Link className="button" href="/upload">+ Create new listing</Link>
    </header>
    <Suspense fallback={<p>Loading listings…</p>}><LibraryListings /></Suspense>
  </section>;
}

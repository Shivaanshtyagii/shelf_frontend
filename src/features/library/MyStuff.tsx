"use client";

import Link from "next/link";
import { useLibraryCounts } from "./useLibraryCounts";

export function MyStuff({ className, counts }: { className: string; counts: ReturnType<typeof useLibraryCounts> }) {
  return <section id="my-stuff" className={className}>
    <div className="row split">
      <div><h2>My Stuff &amp; Saved Library</h2>
        <small className="muted">{counts ? `${counts.published} Published · ${counts.drafts} Drafts · ${counts.saved} Saved` : "Your listings and drafts"}</small>
      </div>
      <Link className="button" href="/my-stuff">Open library</Link>
    </div>
  </section>;
}

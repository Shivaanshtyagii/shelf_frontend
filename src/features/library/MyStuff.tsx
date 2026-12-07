"use client";

import Link from "next/link";
import { useLibraryCounts } from "./useLibraryCounts";

export function MyStuff({ className }: { className: string }) {
  const counts = useLibraryCounts();
  return <section id="my-stuff" className={className}>
    <div className="row split">
      <div><h2>My Stuff</h2>
        <small className="muted">{counts ? `${counts.published} Published · ${counts.drafts} Drafts` : "Your listings and drafts"}</small>
      </div>
      <Link className="button" href="/my-stuff">Manage listings</Link>
    </div>
  </section>;
}

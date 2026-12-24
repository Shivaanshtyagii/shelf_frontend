"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "./Wordmark";

const sections = [
  { href: "/", label: "Explore" },
  { href: "/college", label: "Your College" },
  { href: "/campus-marketplace", label: "Campus Marketplace" },
];

export function Navigation({ account, buddy }: { account: React.ReactNode; buddy: React.ReactNode }) {
  const path = usePathname();
  return (
    <header id="top" className="site-header">
      <div className="site-header-inner">
        <Wordmark />
        {path.startsWith("/notes/") ? <form className="document-search" action="/#academic-resources" role="search"><input type="search" aria-label="Search study notes" name="q" placeholder="Search"/></form> : <nav aria-label="Main navigation">
          {sections.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>
          ))}
        </nav>}
        <div className="header-actions">
          <div className="buddy-slot">{buddy}</div>
          <Link className="button" href="/upload" title="Upload or scan" aria-current={path === "/upload" ? "page" : undefined}>＋ Upload</Link>
          {account}
        </div>
      </div>
    </header>
  );
}

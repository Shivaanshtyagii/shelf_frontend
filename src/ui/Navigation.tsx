"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "./Wordmark";

const sections = [
  { href: "/", label: "Explore" },
  { href: "/college", label: "Your College" },
  { href: "/campus-marketplace", label: "Campus Marketplace" },
  { href: "/upload", label: "Upload / Scan" },
  { href: "/messages", label: "Messages" },
];

export function Navigation({ account }: { account: React.ReactNode }) {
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
        {account}
      </div>
    </header>
  );
}

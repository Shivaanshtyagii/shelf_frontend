import { Suspense } from "react";
import { StudyBuddy } from "@/features/discovery/StudyBuddy";
import type { Metadata } from "next";
import { Navigation } from "@/ui/Navigation";
import { SiteFooter } from "@/ui/SiteFooter";
import { AccountMenu, HeaderSession } from "@/features/account/AccountMenu";
import "./styles.css";

export const metadata: Metadata = {
  title: { default: "Shelf · Student notes marketplace", template: "%s · Shelf" },
  description: "Discover study notes, share your own, and trade course essentials on campus.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#content">Skip to content</a>
        <HeaderSession>
          <Navigation account={<AccountMenu />} buddy={<Suspense fallback={null}><StudyBuddy /></Suspense>} />
        </HeaderSession>
        <main id="content" className="shell">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}

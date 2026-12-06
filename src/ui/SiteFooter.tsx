import Link from "next/link";
import { Wordmark } from "./Wordmark";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-content">
          <div className="site-footer-brand">
            <Wordmark />
            <p>Study notes and campus essentials shared by students.</p>
          </div>
          <nav aria-label="Footer navigation">
            <div>
              <h2>Discover</h2>
              <ul>
                <li><Link href="/">Explore</Link></li>
                <li><Link href="/college">Your College</Link></li>
                <li><Link href="/campus-marketplace">Campus Marketplace</Link></li>
                <li><Link href="/upload">Upload / Scan</Link></li>
              </ul>
            </div>
            <div>
              <h2>Account</h2>
              <ul>
                <li><Link href="/account">Your account</Link></li>
                <li><Link href="/my-stuff">My Stuff</Link></li>
              </ul>
            </div>
          </nav>
        </div>
        <div className="site-footer-bottom">
          <small>© {new Date().getUTCFullYear()} Shelf</small>
          <a href="#top">Back to top <span aria-hidden="true">↑</span></a>
        </div>
      </div>
    </footer>
  );
}

import { SkeletonBlock } from "@/ui/Skeleton";
import styles from "./library.module.css";

export function LibrarySkeleton() {
  return <div className={styles.grid} aria-busy="true" aria-label="Loading library listings">{Array.from({ length: 20 }, (_, i) =>
    <article key={i} className={styles.card} aria-hidden="true">
      <span className={styles.icon} />
      <div className={styles.info}><div className={styles.heading}><h2><SkeletonBlock /></h2></div><div className={styles.metadata}><SkeletonBlock shape="short" /></div><p className={styles.snippet}><SkeletonBlock /></p></div>
      <SkeletonBlock shape="pill" />
    </article>)}</div>;
}

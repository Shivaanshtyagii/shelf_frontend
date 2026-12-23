import { SkeletonBlock } from "@/ui/Skeleton";
import styles from "./publicProfile.module.css";

export function ProfileHeaderSkeleton() {
  return <article className={styles.page} aria-busy="true" aria-label="Loading member profile">
    <div className={styles.crumb}><SkeletonBlock shape="short" /></div>
    <header className={styles.hero}>
      <div className={styles.identity}><SkeletonBlock shape="avatar" /><div className={styles.intro}><SkeletonBlock /><p><SkeletonBlock shape="short" /></p></div></div>
      <div className={styles.actions}><SkeletonBlock shape="pill" /></div>
      <div className={styles.stats}>{[0,1,2,3].map(i => <div key={i}><strong><SkeletonBlock shape="short" /></strong><small><SkeletonBlock /></small></div>)}</div>
    </header>
    <div className={styles.reviewLayout}><section><div className={styles.tabs}>{[0,1,2].map(i => <SkeletonBlock key={i} shape="pill" />)}</div>
      <div className={styles.grid}>{[0,1].map(i => <article className={styles.card} key={i}><SkeletonBlock shape="short" /><h3><SkeletonBlock /></h3><footer><SkeletonBlock /></footer></article>)}</div>
    </section><aside className={styles.side}><div className={styles.card}><SkeletonBlock /><div className={styles.filters}><SkeletonBlock shape="pill" /><SkeletonBlock shape="pill" /></div></div></aside></div>
  </article>;
}

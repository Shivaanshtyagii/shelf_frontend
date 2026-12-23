import { SkeletonBlock } from "@/ui/Skeleton";

export function ReviewQueueSkeleton() {
  return <div className="stack generous" aria-busy="true" aria-label="Loading review queue">
    {["Listings", "Profile photos", "Directory and affiliation requests", "Reports and appeals"].map(section =>
      <section className="panel stack review-placeholder" key={section}><h2>{section}</h2><p><SkeletonBlock shape="short" /></p></section>)}
  </div>;
}

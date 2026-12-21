import { OwnerPanel } from "@/features/owner/OwnerPanel";
import styles from "@/features/owner/owner.module.css";

export const metadata = { title: "Shelf", robots: { index: false, follow: false } };

export default function OwnerPage() {
  return <div className={styles.page}><OwnerPanel /></div>;
}

import { notFound } from "next/navigation";
import { ownerAccess } from "@/features/owner/server";
import { OwnerPanel } from "@/features/owner/OwnerPanel";
import styles from "@/features/owner/owner.module.css";

export const metadata = { title: "Shelf", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

export default async function OwnerPage() {
  if (!await ownerAccess()) notFound();
  return <div className={styles.page}><OwnerPanel /></div>;
}

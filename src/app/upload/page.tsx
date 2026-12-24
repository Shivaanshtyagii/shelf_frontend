import { Suspense } from "react";
import { UploadWorkspace } from "@/features/upload/UploadWorkspace";

export const metadata = { title: "Upload" };

export default function UploadPage() {
  return <><section className="page-heading"><h1>Upload</h1></section>
    <Suspense fallback={<p>Loading your workspace…</p>}><UploadWorkspace /></Suspense></>;
}

import { uploadAsset } from "@/lib/upload-asset";
import { api } from "@/lib/api";

type Plan = { multipart: boolean; targets: { offset: number; sizeBytes: number; url: string }[] };

export async function uploadFile(file: File, photo: boolean, onProgress: (value: string) => void) {
  if (photo || file.size <= 8 * 1024 ** 2) {
    return uploadAsset(file, photo ? "PHOTO" : "PDF");
  }
  const { id } = await api<{ id: string }>("/documents", { method: "POST",
    body: { type: "PDF", files: [{ mimeType: "application/pdf", sizeBytes: file.size }] } });
  const path = "/documents/" + id;
  const input = path + "/uploads/1";
  const plan = await api<Plan>(input + "/urls", { method: "POST" });
  const etags: string[] = [];
  for (const [index, target] of plan.targets.entries()) {
    onProgress("Uploading part " + (index + 1) + " of " + plan.targets.length + "…");
    const response = await fetch(target.url, { method: "PUT", body: file.slice(target.offset, target.offset + target.sizeBytes),
      headers: plan.multipart ? {} : { "Content-Type": "application/pdf" } });
    if (!response.ok) throw new Error("The file upload failed. Please retry.");
    if (plan.multipart) {
      const etag = response.headers.get("etag");
      if (!etag) throw new Error("Storage did not expose the upload receipt. Check bucket CORS.");
      etags.push(etag);
    }
  }
  await api(input + "/complete", { method: "POST", body: { etags } });
  onProgress("Checking your document…");
  for (let attempt = 0; attempt < 180; attempt++) {
    const doc = await api<{ status: string; errorReason?: string }>(path);
    if (doc.status === "READY") return id;
    if (doc.status === "FAILED") throw new Error(doc.errorReason ?? "The document could not be processed.");
    await new Promise(resolve => setTimeout(resolve, Math.min(5000, 1000 + attempt * 500)));
  }
  throw new Error("Document processing timed out.");
}

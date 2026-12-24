import type { ClientModeration } from "@/lib/client-moderation";
import { uploadAsset } from "@/lib/upload-asset";
import { api } from "@/lib/api";
import { uploadRequest, type TransferProgress } from "@/lib/upload-request";

type Plan = { multipart: boolean; targets: { offset: number; sizeBytes: number; url: string }[] };

export async function uploadFile(file: File, photo: boolean, events: {
  onPart: (index: number, count: number) => void;
  onChecking: () => void;
  onProgress: TransferProgress;
}, signal?: ClientModeration) {
  if (photo || file.size <= 8 * 1024 ** 2) {
    return uploadAsset(file, photo ? "PHOTO" : "PDF", events.onProgress, signal);
  }
  const { id } = await api<{ id: string }>("/documents", { method: "POST",
    body: { type: "PDF", clientModerationSignals: signal, files: [{ mimeType: "application/pdf", sizeBytes: file.size }] } });
  const path = "/documents/" + id;
  const input = path + "/uploads/1";
  const plan = await api<Plan>(input + "/urls", { method: "POST" });
  const etags: string[] = [];
  for (const [index, target] of plan.targets.entries()) {
    events.onPart(index + 1, plan.targets.length);
    const response = await uploadRequest(target.url, {
      method: "PUT",
      body: file.slice(target.offset, target.offset + target.sizeBytes),
      headers: plan.multipart ? undefined : new Headers({ "Content-Type": "application/pdf" }),
      onProgress: loaded => events.onProgress(target.offset + loaded, file.size),
    });
    if (response.status < 200 || response.status >= 300) throw new Error("The file upload failed. Please retry.");
    if (plan.multipart) {
      const etag = response.getResponseHeader("etag");
      if (!etag) throw new Error("Storage did not expose the upload receipt. Check bucket CORS.");
      etags.push(etag);
    }
  }
  events.onChecking();
  await api(input + "/complete", { method: "POST", body: { etags } });
  for (let attempt = 0; attempt < 180; attempt++) {
    const doc = await api<{ status: string; errorReason?: string }>(path);
    if (doc.status === "READY") return id;
    if (doc.status === "FAILED") throw new Error(doc.errorReason ?? "The document could not be processed.");
    await new Promise(resolve => setTimeout(resolve, Math.min(5000, 1000 + attempt * 500)));
  }
  throw new Error("Document processing timed out.");
}

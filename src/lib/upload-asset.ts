import { api } from "./api";
import type { TransferProgress } from "./upload-request";

export async function uploadAsset(file: File, kind: "PHOTO" | "PDF", onUploadProgress: TransferProgress) {
  const data = new FormData();
  data.append("file", file);
  const asset = await api<{ id: string }>("/assets?kind=" + kind, { method: "POST", body: data, onUploadProgress });
  return asset.id;
}

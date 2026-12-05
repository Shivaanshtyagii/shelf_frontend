import { api } from "./api";

export async function uploadAsset(file: File, kind: "PHOTO" | "PDF") {
  const data = new FormData();
  data.append("file", file);
  const asset = await api<{ id: string }>("/assets?kind=" + kind, { method: "POST", body: data });
  return asset.id;
}

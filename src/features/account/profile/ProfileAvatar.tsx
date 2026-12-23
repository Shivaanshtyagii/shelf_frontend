import { useState, type ReactNode } from "react";
import { LoadingImage } from "@/ui/LoadingImage";
import { apiUrl } from "@/lib/api";

export function ProfileAvatar({ photoId, preview, size = 40, fallback, loading }: {
  photoId: string | null; preview?: string; size?: number; fallback?: ReactNode; loading?: "lazy" | "eager";
}) {
  const src = preview || (photoId && apiUrl("/account/profile/photo/" + photoId));
  const [failed, setFailed] = useState<string>();
  if (src && src !== failed) {
    return <span className="media-frame profile-avatar"><LoadingImage width={size} height={size} src={src} alt="" loading={loading} onError={() => setFailed(src)} /></span>;
  }
  if (fallback !== undefined) return fallback;
  return <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
    <circle cx="20" cy="20" r="20" fill="var(--soft)" />
    <circle cx="20" cy="15" r="7" fill="currentColor" />
    <path d="M7 33c1-13 25-13 26 0a20 20 0 0 1-26 0" fill="currentColor" />
  </svg>;
}

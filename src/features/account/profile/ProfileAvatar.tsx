import { useState } from "react";
import { apiUrl } from "@/lib/api";

export function ProfileAvatar({ photoId, preview, size = 40 }: {
  photoId: string | null; preview?: string; size?: number;
}) {
  const src = preview || (photoId && apiUrl("/account/profile/photo/" + photoId));
  const [failed, setFailed] = useState<string>();
  if (src && src !== failed) {
    return <img className="profile-avatar" width={size} height={size} src={src} alt="" onError={() => setFailed(src)} />;
  }
  return <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
    <circle cx="20" cy="20" r="20" fill="var(--soft)" />
    <circle cx="20" cy="15" r="7" fill="currentColor" />
    <path d="M7 33c1-13 25-13 26 0a20 20 0 0 1-26 0" fill="currentColor" />
  </svg>;
}

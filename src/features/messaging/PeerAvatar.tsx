"use client";

import { PhotoPreview } from "@/features/account/profile/PhotoPreview";
import { ProfileAvatar } from "@/features/account/profile/ProfileAvatar";
import { apiUrl } from "@/lib/api";
import "./messaging.css";

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
}

export function PeerAvatar({ name, peer, photo, lazy, enlarge }: {
  name: string; peer?: string; photo?: string | null; lazy?: boolean; enlarge?: boolean;
}) {
  const src = peer && photo ? apiUrl(`/messages/people/${peer}/photo/${photo}`) : undefined;
  const avatar = <ProfileAvatar photoId={null} preview={src} size={44} fallback={initials(name)} loading={lazy ? "lazy" : undefined} />;
  if (src && enlarge) return <PhotoPreview name={name} photoId={null} preview={src} className="peer-avatar peer-avatar-preview">
    {avatar}
  </PhotoPreview>;
  return <span className="peer-avatar" aria-hidden="true">{avatar}</span>;
}

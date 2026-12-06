"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ProfileAvatar } from "./profile/ProfileAvatar";
import { currentMember, profilePhotoChanged } from "./session";
import type { Member } from "./model";

export function AccountMenu() {
  const path = usePathname();
  const [member, setMember] = useState<Member>();
  useEffect(() => {
    const abort = new AbortController();
    function refresh() {
      currentMember(abort.signal).then(value => { if (!abort.signal.aborted) setMember(value); }).catch(() => {});
    }
    refresh();
    window.addEventListener(profilePhotoChanged, refresh);
    return () => {
      abort.abort();
      window.removeEventListener(profilePhotoChanged, refresh);
    };
  }, [path]);

  if (!member) return <Link className="account-link" href="/account">Account</Link>;
  return <Link className="profile-link" href="/account/dashboard" aria-label={"Account dashboard for " + member.displayName}>
    <ProfileAvatar photoId={member.photoAssetId} />
  </Link>;
}

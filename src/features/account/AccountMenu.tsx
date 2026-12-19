"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ProfileAvatar } from "./profile/ProfileAvatar";
import { currentMember, profilePhotoChanged } from "./session";
import type { Member } from "./model";

export function AccountMenu() {
  const menu = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  const [member, setMember] = useState<Member>();
  useEffect(() => {
    if (menu.current) menu.current.open = false;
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
  function closeMenu() {
    if (menu.current) menu.current.open = false;
  }
  return <details className="account-menu" ref={menu}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) closeMenu(); }}
    onKeyDown={event => {
      if (event.key === "Escape") {
        closeMenu();
        menu.current?.querySelector("summary")?.focus();
      }
    }}>
    <summary className="profile-link" aria-label={"Account menu for " + member.displayName}>
      <ProfileAvatar photoId={member.photoAssetId} />
    </summary>
    <div className="account-links">
      <Link href="/account/dashboard" onClick={closeMenu}>My profile</Link>
      <Link href="/saved-notes" onClick={closeMenu}>Saved notes</Link>
      <Link href="/my-stuff" onClick={closeMenu}>My Stuff</Link>
    </div>
  </details>;
}

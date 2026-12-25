"use client";

import { api } from "@/lib/api";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { ProfileAvatar } from "./profile/ProfileAvatar";
import { currentMember, profilePhotoChanged } from "./session";
import type { Member } from "./model";

const HeaderMember = createContext<Member | null | undefined>(undefined);

export function useHeaderMember() {
  return useContext(HeaderMember);
}

export function HeaderSession({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [member, setMember] = useState<Member | null>();
  useEffect(() => {
    const abort = new AbortController();
    function refresh() {
      currentMember(abort.signal).then(value => { if (!abort.signal.aborted) setMember(value ?? null); }).catch(() => {});
    }
    refresh();
    window.addEventListener(profilePhotoChanged, refresh);
    return () => {
      abort.abort();
      window.removeEventListener(profilePhotoChanged, refresh);
    };
  }, [path]);

  return <HeaderMember.Provider value={member}>{children}</HeaderMember.Provider>;
}

export function AccountMenu() {
  const member = useHeaderMember();
  const menu = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [path]);

  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!member) return;
    let request: AbortController | undefined;
    function update() {
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      api<number>("/messages/unread", { signal }).then(count => {
        if (!signal.aborted) setUnread(count);
      }).catch(() => {});
    }
    function syncCount(event: Event) {
      setUnread((event as CustomEvent<number>).detail);
    }
    update();
    window.addEventListener("shelf:inbox-count", syncCount);
    window.addEventListener("shelf:messages-changed", update);
    return () => {
      request?.abort();
      window.removeEventListener("shelf:inbox-count", syncCount);
      window.removeEventListener("shelf:messages-changed", update);
    };
  }, [member]);

  const memberId = member?.id;
  const [ownerId, setOwnerId] = useState<string>();
  useEffect(() => {
    if (!memberId) return;
    const abort = new AbortController();
    api<{ allowed: boolean }>("/owner/access", { signal: abort.signal }).then(result => {
      if (!abort.signal.aborted) setOwnerId(result?.allowed === true ? memberId : undefined);
    }).catch(() => { if (!abort.signal.aborted) setOwnerId(undefined); });
    return () => abort.abort();
  }, [memberId, path]);

  const count = member ? unread : 0;
  const messages = <Link href="/messages" className="button secondary inbox-link" title="Messages"
    aria-current={path === "/messages" ? "page" : undefined} aria-label={count ? `Messages, ${count} unread` : "Messages"}>
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M3 4h18v14H8l-5 4z" strokeLinejoin="round" />
    </svg>
    {count > 0 && <span>{count > 99 ? "99+" : count}</span>}
  </Link>;
  if (!member) return <>{messages}<Link className="account-link" href="/account">Account</Link></>;
  function closeMenu() {
    if (menu.current) menu.current.open = false;
  }
  return <>{messages}<details className="account-menu" ref={menu}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) closeMenu(); }}
    onKeyDown={event => {
      if (event.key === "Escape") {
        closeMenu();
        menu.current?.querySelector("summary")?.focus();
      }
    }}>
    <summary className="profile-link" aria-label={"Account menu for " + member.displayName}>
      <ProfileAvatar photoId={member.photoAssetId} size={34} />
      <span>{member.displayName.split(" ")[0]}</span>
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5" stroke="currentColor" strokeWidth="2" fill="none"/></svg>
    </summary>
    <div className="account-links">
      <Link href="/account/dashboard" onClick={closeMenu}>My profile</Link>
      <Link href="/my-stuff" onClick={closeMenu}>My Stuff &amp; Saved Library</Link>
      {ownerId && ownerId === member.id && <Link href="/owner" prefetch={false} onClick={closeMenu}>Admin</Link>}
    </div>
  </details></>;
}

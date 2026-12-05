"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api, message } from "@/lib/api";
import { ProfileAvatar } from "./profile/ProfileAvatar";
import { currentMember, profilePhotoChanged } from "./session";
import type { Member } from "./model";
import { neonAuthEnabled } from "./neon/config";

export function AccountMenu() {
  const path = usePathname();
  const [member, setMember] = useState<Member>();
  const [error, setError] = useState("");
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
  return <details className="profile-menu" key={path}>
    <summary aria-label={"Account menu for " + member.displayName}>
      <ProfileAvatar photoId={member.photoAssetId} />
    </summary>
    <div className="panel stack"><strong>{member.displayName}</strong>
      <Link href="/account">Edit profile</Link>
      <button onClick={async () => {
        try {
          if (neonAuthEnabled) {
            const { neonClient } = await import("./neon/client");
            const { error } = await neonClient.signOut();
            if (error) throw new Error(error.message || "Sign-out failed.");
          } else await api("/auth/logout", { method: "POST" });
          window.location.replace("/");
        }
        catch (err) { setError(message(err)); }
      }}>Sign out</button>
      {error && <p role="alert">{error}</p>}
    </div>
  </details>;
}

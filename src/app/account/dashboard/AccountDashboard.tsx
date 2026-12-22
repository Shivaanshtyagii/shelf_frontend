"use client";

import { CollegeVerificationControl, useCollegeVerification } from "@/features/account/CollegeVerification";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, message } from "@/lib/api";
import { useLibraryCounts } from "@/features/library/useLibraryCounts";
import { MyStuff } from "@/features/library/MyStuff";
import { Feedback } from "@/ui/Feedback";
import type { Member } from "@/features/account/model";
import { neonAuthEnabled } from "@/features/account/neon/config";
import { ProfilePhotoEditor } from "@/features/account/profile/ProfilePhotoEditor";
import { usePersonalProfile } from "@/features/account/profile/usePersonalProfile";
import { currentMember } from "@/features/account/session";
import styles from "@/features/account/dashboard.module.css";

export function AccountDashboard() {
  const router = useRouter();
  const [member, setMember] = useState<Member>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    const abort = new AbortController();
    currentMember(abort.signal).then(result => {
      if (abort.signal.aborted) return;
      if (result) setMember(result);
      else router.replace("/account");
    }).catch(err => { if (!abort.signal.aborted) setError(message(err)); });
    return () => abort.abort();
  }, [router]);

  if (!member) return <Feedback error={Boolean(error)}>{error ?? "Loading account…"}</Feedback>;
  return <MemberDashboard member={member} />;
}

function MemberDashboard({ member }: { member: Member }) {
  const counts = useLibraryCounts();
  const verification = useCollegeVerification();
  const { profile, error } = usePersonalProfile();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string>();
  const programme = [profile?.course, profile?.specialisation].filter(Boolean).join(" · ");

  async function signOut() {
    setSigningOut(true);
    try {
      if (neonAuthEnabled) {
        const { neonClient } = await import("@/features/account/neon/client");
        const result = await neonClient.signOut();
        if (result.error) throw new Error(result.error.message || "Sign-out failed.");
      } else await api("/auth/logout", { method: "POST" });
      window.location.replace("/");
    } catch (err) {
      setSignOutError(message(err));
      setSigningOut(false);
    }
  }

  return <article className={styles.dashboard}>
    <header className={styles.banner}><h1>Account dashboard</h1></header>
    <div className={styles.body}>
      <section className={styles.identity} aria-label="Profile">
        <ProfilePhotoEditor member={member} compact />
        <div>
          <div className={styles.name}><h2>{member.displayName}</h2>
            <span className={styles.badge}>{member.verified ? "✓ Email verified" : "Verification pending"}</span>
          </div>
          <div className="row">
            {counts && <span><strong>{counts.followers}</strong> followers · <strong>{counts.following}</strong> following</span>}
            <Link href={"/members/" + member.id}>View public profile</Link>
            <Link href="/messages">Messages</Link>
          </div>
          <CollegeVerificationControl state={verification.state} />
          <p>{[programme, profile?.collegeName].filter(Boolean).join(" • ")}</p>
        </div>
        <Link className="button" href="/account">Edit profile</Link>
      </section>
      <div className={styles.grid}>
        {profile ? (
          <div className={styles.column}>
            <section className={styles.card}><h2>About me</h2><p>{profile.about || "You haven’t added a bio yet."}</p></section>
            <section className={styles.card}><h2>Academic progress</h2>
              <dl>
                <Detail label="Degree" value={profile.course} />
                <Detail label="Institution" value={profile.collegeName} />
                <Detail label="Specialization" value={profile.specialisation} />
                <Detail label="Year / semester" value={[
                  profile.studyYear && `Year ${profile.studyYear}`,
                  profile.semester && `Semester ${profile.semester}`
                ].filter(Boolean).join(" · ")} />
              </dl>
            </section>
          </div>
        ) : <Feedback error={Boolean(error)}>{error ?? "Loading profile…"}</Feedback>}
        <div className={styles.column}>
          {profile && <section className={styles.privateCard}>
            <div className={styles.sectionTitle}><h2>Contact information</h2><span className={styles.badge}>Private</span></div>
            <dl>
              <Detail label="Full name" value={profile.fullName} copy />
              <Detail label="Contact email" value={profile.contactEmail} copy />
              <Detail label="Phone number" value={profile.mobileNumber} copy />
            </dl>
          </section>}
          <MyStuff counts={counts} className={styles.card} />
        </div>
      </div>
      <div className="row">
        <button className="secondary" disabled={signingOut} onClick={signOut}>Sign out</button>
        {member.role === "MODERATOR" && <Link href="/moderation">Moderation</Link>}
      </div>
      {signOutError && <Feedback error>{signOutError}</Feedback>}
    </div>
  </article>;
}

function Detail({ label, value, copy }: { label: string; value?: string | null; copy?: boolean }) {
  const [status, setStatus] = useState("");
  async function copyValue() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setStatus("Copied");
    } catch {
      setStatus("Select the text to copy it.");
    }
  }
  return <div className={styles.detail}><dt>{label}</dt><dd>{value || "Not provided"}
    {copy && value && <div className={styles.copy}><button className="text-button" aria-label={`Copy ${label.toLowerCase()}`} onClick={copyValue}>Copy</button><small role="status">{status}</small></div>}
  </dd></div>;
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, message } from "@/lib/api";
import { ProfileAvatar } from "@/features/account/profile/ProfileAvatar";
import { PhotoPreview } from "@/features/account/profile/PhotoPreview";
import styles from "@/features/account/dashboard.module.css";

type PublicProfile = {
  display_name: string; username: string; photo?: string; created_at: string;
  followers: number; public_uploads: number; canMessage: boolean; about: string | null;
  college_name: string | null; course: string | null; specialisation: string | null;
  semester: number | null; study_year: number | null;
  notes: { id: string; title: string; subject: string }[];
};

export function MemberProfile({ id }: { id: string }) {
  const [person, setPerson] = useState<PublicProfile>();
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api<PublicProfile>("/members/" + id, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setPerson(data); })
      .catch(cause => { if (!controller.signal.aborted) setError(message(cause)); });
    return () => controller.abort();
  }, [id]);

  if (error) return <p role="alert">{error}</p>;
  if (!person) return <p role="status">Loading member profile…</p>;
  const avatar = <ProfileAvatar preview={person.photo} photoId={null} size={88} />;
  const academics = [
    ["Institution", person.college_name], ["Degree", person.course],
    ["Specialization", person.specialisation], ["Year", person.study_year], ["Semester", person.semester],
  ].filter(([, value]) => value != null && value !== "");

  return <article className={styles.dashboard}>
    <header className={styles.banner}><h1>{person.display_name}</h1></header>
    <div className={styles.body}>
      <section className={styles.identity} aria-label="Member profile">
        {person.photo ? <PhotoPreview className={styles.avatar} name={person.display_name} photoId={null} preview={person.photo}>
          {avatar}
        </PhotoPreview> : <div className={styles.avatar}>{avatar}</div>}
        <div><strong>@{person.username}</strong><p>Joined {new Date(person.created_at).getFullYear()} · {person.followers} {person.followers === 1 ? "follower" : "followers"}</p></div>
        {person.canMessage && <Link className="button" href={"/messages?to=" + id}>Open conversation</Link>}
      </section>
      {person.about && <section className={styles.card}><h2>About me</h2><p>{person.about}</p></section>}
      {academics.length > 0 && <section className={styles.card}><h2>Academic profile</h2><dl>
        {academics.map(([label, value]) => <div className={styles.detail} key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl></section>}
      <section className={styles.card}><h2>Public study materials <span className={styles.badge}>{person.public_uploads}</span></h2>
        {person.notes.length ? <ul>{person.notes.map(note => <li key={note.id}>
          <Link href={"/notes/" + note.id}>{note.title}</Link>{note.subject && <small> · {note.subject}</small>}
        </li>)}</ul> : <p>No public study materials yet.</p>}
        {person.public_uploads > person.notes.length && <small>Showing the {person.notes.length} most recent materials.</small>}
      </section>
    </div>
  </article>;
}

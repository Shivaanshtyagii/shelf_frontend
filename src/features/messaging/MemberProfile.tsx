"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, message } from "@/lib/api";
import type { Profile } from "@/features/account/model";
import { ProfileAvatar } from "@/features/account/profile/ProfileAvatar";
import { PhotoPreview } from "@/features/account/profile/PhotoPreview";
import { ProfileReviews } from "./ProfileReviews";
import type { RatingData } from "@/features/ratings/RatingsPanel";
import { ProfileShareDialog } from "./ProfileShareDialog";
import styles from "./publicProfile.module.css";

type PublicProfile = {
  display_name: string; username: string; photo?: string; created_at: string;
  graduation_year?: number; verified_ac_in?: boolean;
  contact_email?: string; reviewer_name?: string;
  followers: number; public_uploads: number; canMessage: boolean; about: string | null;
  college_name: string | null; course: string | null; specialisation: string | null;
  semester: number | null; study_year: number | null;
  following: boolean; campus_verified: boolean; signedIn: boolean; ratings: RatingData;
  notes: { id: string; title: string; subject: string; saved: boolean; saves: number; rating: number | null;
    pages: number | null; published_at: string | null; price_minor: number }[];
  marketplace: { id: string; title: string; item_condition: string; pickup_location: string; price_minor: number }[];
};

export function MemberProfile({ id }: { id: string }) {
  const shareDialog = useRef<HTMLDialogElement>(null);
  const [shareUrl, setShareUrl] = useState("");
  const [person, setPerson] = useState<PublicProfile>();
  const [ownerDetails, setOwnerDetails] = useState<{ id: string; profile: Profile }>();
  const [error, setError] = useState("");

  const [tab, setTab] = useState("Notes & PYQs");
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [sort, setSort] = useState("recent");
  const [limit, setLimit] = useState(12);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const path = "/members/" + id;

  async function update(url: string, body?: unknown) {
    setBusy(true);
    setNotice("");
    try {
      await api(url, { method: "PUT", body });
      setPerson(await api<PublicProfile>(path));
    } catch (cause) { setNotice(message(cause)); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    const controller = new AbortController();
    api<PublicProfile>("/members/" + id, { signal: controller.signal })
      .then(async data => {
        if (controller.signal.aborted) return;
        setPerson(data);
        if (data.signedIn && !data.canMessage) {
          const profile = await api<Profile>("/account/profile", { signal: controller.signal }).catch(() => undefined);
          if (profile && !controller.signal.aborted) setOwnerDetails({ id, profile });
        }
      })
      .catch(cause => { if (!controller.signal.aborted) setError(message(cause)); });
    return () => controller.abort();
  }, [id]);

  if (error) return <p role="alert">{error}</p>;
  if (!person) return <p role="status">Loading member profile…</p>;
  const avatar = <ProfileAvatar preview={person.photo} photoId={null} size={88} />;
  const own = person.signedIn && !person.canMessage && ownerDetails?.id === id ? ownerDetails.profile : undefined;
  const college = person.college_name || own?.collegeName;
  const email = person.contact_email || own?.contactEmail;
  const bio = person.about || own?.about;
  const branch = [person.course || own?.course, person.specialisation || own?.specialisation].filter(Boolean).join(" ");
  const academics = [
    ["College", college], ["Branch", branch], ["Graduation Year", person.graduation_year ?? own?.graduationYear],
    ["Campus Status", person.campus_verified ? (person.verified_ac_in ? "Verified (.ac.in)" : "Verified") : "Unverified"],
  ];
  const year = new Date(person.created_at).getFullYear();
  const counts = new Map<string, number>();
  for (const note of person.notes) if (note.subject) counts.set(note.subject, (counts.get(note.subject) ?? 0) + 1);
  const subjects = [...counts].sort((a, b) => b[1] - a[1]);
  const notes = person.notes.filter(note => (!subject || note.subject === subject)
    && (note.title + " " + note.subject).toLowerCase().includes(query.trim().toLowerCase()));
  if (sort === "saved") notes.sort((a, b) => b.saves - a.saves);
  if (sort === "rated") notes.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  const votes = person.ratings.distribution.reduce((sum, row) => sum + row.votes, 0);
  const stars = person.ratings.distribution.reduce((sum, row) => sum + row.votes * row.stars, 0);
  const tabs = [["Notes & PYQs", person.public_uploads], ["Campus Marketplace", person.marketplace.length], ["Ratings & Reviews", votes]] as const;
  const stats = [[person.public_uploads, "Uploads"], [votes ? (stars / votes).toFixed(1) + " ★" : "—", "Rating (" + votes + ")"],
    [person.followers, "Followers"], [person.notes.reduce((sum, n) => sum + n.saves, 0), "Saves"]];
  const chooseSubject = (value: string) => { setSubject(value); setLimit(12); setTab("Notes & PYQs"); };
  const price = (minor: number) => minor ? "₹" + (minor / 100).toLocaleString("en-IN") : "Free";
  return <article className={styles.page}>
    <nav className={styles.crumb} aria-label="Breadcrumb"><Link href="/">← Back to Search</Link> / Members / <b>{person.display_name}</b></nav>
    <header className={styles.hero}>
      <div className={styles.identity}>
        <div className={styles.portrait}>
          {person.photo ? <PhotoPreview className={styles.avatar} name={person.display_name} photoId={null} preview={person.photo}>{avatar}</PhotoPreview> : avatar}
          {person.campus_verified && <span className={styles.check} aria-hidden="true">✓</span>}
        </div>
        <div className={styles.intro}>
          <div className={styles.row}><h1>{person.display_name}</h1>
            {person.campus_verified && <span className={styles.verified}><i aria-hidden="true">✓</i> Verified Student</span>}
            <span className={styles.joined}>Joined {year}</span>
          </div>
          <p>@{person.username}</p>
          {person.signedIn && !person.canMessage && <Link href="/account">Edit profile details and visibility</Link>}
          {(branch || college) && <p className={styles.academicLine}>{[branch, college].filter(Boolean).join(" · ")}</p>}
          {email && <p><a href={"mailto:" + email}>{email}</a></p>}
          {bio && <p className={styles.bio}>{bio}</p>}
          {own && <small>Your view includes private details. Profile visibility controls what others see.</small>}
        </div>
      </div>
      <div className={styles.actions}>
        {person.canMessage && <>
          <button disabled={busy} aria-pressed={person.following} onClick={() => update(path + "/follow?enabled=" + !person.following)}>
            <span aria-hidden="true">{person.following ? "✓" : "+"}</span>{person.following ? "Following" : "Follow"}
          </button>
          <Link href={"/messages?to=" + id}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a9 9 0 0 1-9 8.5 10 10 0 0 1-4-.8L3 20l1.4-4A8 8 0 0 1 3 11.5 9 9 0 0 1 21 11.5Z"/><path d="M8 11h.1m3.9 0h.1m3.9 0h.1"/></svg>Message</Link>
        </>}
        <button aria-label="Share profile" title="Share profile" aria-haspopup="dialog" onClick={() => {
          setShareUrl(new URL(path, window.location.origin).href);
          shareDialog.current?.showModal();
        }}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8 10.5 7-4m-7 7 7 4"/></svg></button>
      </div>
      <ProfileShareDialog dialog={shareDialog} url={shareUrl} name={person.display_name} />
      <div className={styles.stats}>{stats.map(([value,label]) => <div key={label}><strong>{value}</strong><small>{label}</small></div>)}</div>
    </header>
    {notice && <p role="status">{notice}</p>}
    <div className={styles.reviewLayout}><section>
      <div className={styles.tabs} aria-label="Profile sections">{tabs.map(([name,count]) => <button key={name} aria-pressed={name === tab} onClick={() => setTab(name)}>{name} <small>{count}</small></button>)}</div>
      {tab === "Notes & PYQs" && <>
        <div className={styles.tools}><input type="search" aria-label="Search this member’s notes" placeholder="Search this member’s notes…" value={query} onChange={e => {setQuery(e.target.value); setLimit(12);}}/>
        <select aria-label="Sort notes" value={sort} onChange={e => setSort(e.target.value)}><option value="recent">Most recent</option><option value="saved">Most saved</option><option value="rated">Highest rated</option></select></div>
        <div className={styles.filters}>{["", ...subjects.map(([name]) => name)].map(name => <button aria-pressed={subject === name} key={name} onClick={() => chooseSubject(name)}>{name || "All"}</button>)}</div>
        <div className={styles.grid}>{notes.slice(0, limit).map(note => <article className={styles.card} key={note.id}>
          <div className={styles.row}><span className={styles.pill}>{note.subject}</span><small>{price(note.price_minor)}</small>
          {person.signedIn && <button className={styles.save} disabled={busy} aria-pressed={note.saved} onClick={() => update("/notes/" + note.id + "/bookmark?enabled=" + !note.saved)}>{note.saved ? "Saved" : "Save"}</button>}</div>
          <h3><Link href={"/notes/" + note.id}>{note.title}</Link></h3>
          <footer>PDF {note.pages && " · " + note.pages + " pages"} {note.published_at && " · " + new Date(note.published_at).getFullYear()} <b>{note.rating ? "★ " + note.rating : "Unrated"}</b></footer>
        </article>)}</div>{!notes.length && <p>No matching public materials.</p>}{notes.length > limit && <button onClick={() => setLimit(limit + 12)}>Show more notes</button>}
      </>}
      {tab === "Campus Marketplace" && <div className={styles.grid}>{person.marketplace.map(item => <article className={styles.card} key={item.id}>
        <small>{item.item_condition?.replaceAll("_", " ")}</small><h3>{item.title}</h3><p>{item.pickup_location}</p><footer>{price(item.price_minor)} {person.canMessage && <Link href={"/messages?to=" + id}>Message seller</Link>}</footer>
      </article>)}{!person.marketplace.length && <p>No marketplace items visible to you.</p>}</div>}
      {tab === "Ratings & Reviews" && <ProfileReviews name={person.display_name} reviewer={person.reviewer_name} data={person.ratings} signedIn={person.signedIn} canRate={person.canMessage} busy={busy} submit={review => update(path + "/rating", review)}/>}
    </section><aside className={styles.side}>
      <section className={styles.card + " " + styles.academicCard}><h2>Academic profile</h2><dl>{academics.map(([label,value]) => <div key={label}><dt>{label}</dt><dd className={label === "Campus Status" && person.campus_verified ? styles.verifiedStatus : undefined}>{value || "—"}</dd></div>)}</dl></section>
      {subjects.length > 0 && <section className={styles.card}><h2>Top subjects</h2><div className={styles.filters}>{subjects.slice(0,6).map(([name,count]) => <button key={name} aria-pressed={subject === name} onClick={() => chooseSubject(name)}>{name} · {count}</button>)}</div></section>}
      <section className={styles.card}><h2>Contributor signals</h2>{person.campus_verified && <p>✓ Verified student</p>}<p>Member since {year}</p><p>{person.public_uploads} public study materials</p></section>
    </aside></div>
  </article>;
}

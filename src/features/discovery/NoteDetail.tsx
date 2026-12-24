"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, message } from "@/lib/api";
import { price } from "@/lib/format";
import { PdfPages, PdfReader } from "@/features/listings/PdfReader";
import { materialTypes, type Listing } from "@/features/listings/model";
import { ProfileAvatar } from "@/features/account/profile/ProfileAvatar";
import { NoteDownload } from "./NoteDownload";
import { Comments } from "./comments/Comments";
import { MessageButton } from "@/features/messaging/MessageButton";
import { RatingsPanel, type RatingData } from "@/features/ratings/RatingsPanel";
import { ReaderIcon } from "./ReaderIcon";
import { PrintPdf } from "./PrintPdf";
import "./discovery.css";

type Detail = RatingData & {
  note: Listing;
  owned: boolean;
  signedIn: boolean;

  file: { bytes: number | null; pages: number | null };
  author: {
    rating?: number;
    rating_count: number;
    photo?: string;
    display_name: string;
    created_at: string;
    verified: boolean;
    uploads: number;
    downloads: number;
    followers: number;
    following: boolean;
    saved: boolean;
  };
  related: Pick<Listing, "id" | "title">[];
  activity: { views: number; downloads: number };
};

export function NoteDetail({ id }: { id: string }) {
  const viewer = useRef<HTMLDivElement>(null);
  const path = "/notes/" + id;
  const [metadata, setMetadata] = useState<{
    language?: string;
    pages: number;
  }>();
  const [data, setData] = useState<Detail>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState("");
  const busy = Boolean(pending);
  const [reader, setReader] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    api<Detail>(path + "?opened=true", { signal: abort.signal })
      .then(setData)
      .catch((e) => {
        if (!abort.signal.aborted) setError(message(e));
      });
    return () => abort.abort();
  }, [path]);
  async function update(action: string, body?: unknown) {
    setPending(action);
    setError("");
    try {
      await api(path + action, { method: "PUT", body });
      setData(await api<Detail>(path));
    } catch (e) {
      setError(message(e));
    } finally {
      setPending("");
    }
  }
  if (!data) return <p role="status">{error || "Loading material…"}</p>;
  const { note, author, owned, signedIn } = data;
  const full = owned || note.priceMinor === 0;
  const src =
    "/media/listings/" +
    id +
    "?preview=" +
    (note.priceMinor ? "reader" : "full");
  const pages = data.file.pages ?? (full ? metadata?.pages : undefined);
  const follow = signedIn && !owned && (
    <button
      disabled={busy}
      aria-pressed={author.following}
      onClick={() => update("/follow?enabled=" + !author.following)}
    >
      {pending.startsWith("/follow") ? "Updating…" : author.following ? "Following" : "Follow"}
    </button>
  );
  const subjects = (note.subject || "")
    .split(/\s*·\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  const level = subjects.find((part) => /^class \d{1,2}$/i.test(part));
  const tags = [
    note.examName,
    ...subjects,
    ...(note.topics ?? []),
    note.customMaterialType ||
      (note.materialType && materialTypes[note.materialType]),
    note.branch,
    note.semester && "Semester " + note.semester,
  ].filter(Boolean);
  const amount = note.priceMinor ? price(note.priceMinor) : "Free";
  const bytes = data.file.bytes;
  const size =
    bytes == null
      ? undefined
      : bytes >= 1000000
        ? (bytes / 1000000).toLocaleString(undefined, {
            maximumFractionDigits: 1,
          }) + " MB"
        : Math.max(1, Math.round(bytes / 1000)) + " KB";
  function fullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (viewer.current?.requestFullscreen)
      void viewer.current.requestFullscreen().catch(() => setReader(true));
    else setReader(true);
  }
  const tools = (
    <>
      <button
        aria-label="View fullscreen"
        title="View fullscreen"
        onClick={fullscreen}
      >
        <ReaderIcon name="expand" />
      </button>
      {full && (
        <>
          <PrintPdf src={src} />
          <NoteDownload id={id} title={note.title} size={size} />
        </>
      )}
      {signedIn && (
        <button
          aria-label={author.saved ? "Remove bookmark" : "Bookmark PDF"}
          title={author.saved ? "Remove bookmark" : "Bookmark PDF"}
          aria-pressed={author.saved}
          disabled={busy}
          onClick={() => update("/bookmark?enabled=" + !author.saved)}
        >
          {pending.startsWith("/bookmark") ? "Saving…" : <ReaderIcon name="save" filled={author.saved} />}
        </button>
      )}
    </>
  );
  const footer = (
    <div className="document-actions">
      {full && (
        <NoteDownload
          id={id}
          title={note.title}
          size={size}
          label={
            "Download PDF (" + [amount, size].filter(Boolean).join(", ") + ")"
          }
        />
      )}
      <button className="secondary" onClick={fullscreen}>
        <ReaderIcon name="expand" /> View fullscreen
      </button>
    </div>
  );
  const verified = author.verified && (
    <span
      className="author-check"
      title="Verified email"
      aria-label="Verified email"
    >
      ✓
    </span>
  );
  return (
    <div className="stack note-detail">
      <nav className="document-crumbs" aria-label="Breadcrumb">
        <Link
          href={note.scope === "EXPLORE" ? "/#academic-resources" : "/college"}
        >
          ← Back to Search
        </Link>
        {note.subject && <span>{note.subject}</span>}
        <strong>{note.title}</strong>
      </nav>
      {error && <p role="alert">{error}</p>}
      <div className="note-columns">
        <div className="stack">
          <div className="note-byline">
            <b>Uploaded by</b>
            <Link className="author-identity" href={"/members/" + note.ownerId}>
              <ProfileAvatar photoId={null} preview={author.photo} size={36} />
              <div>
                <strong>
                  {author.display_name} {verified}
                </strong>
                <small>
                  {author.uploads} uploads · Joined{" "}
                  {new Date(author.created_at).getFullYear()}
                  {author.rating &&
                    " · " +
                      author.rating +
                      " ★ (" +
                      author.rating_count +
                      " ratings)"}
                </small>
              </div>
            </Link>
            {follow}
          </div>
          <article className="panel stack">
            <header className="row">
              <h1>{note.title}</h1>
              <strong className="tag">{amount}</strong>
            </header>
            {tags.length > 0 && (
              <div className="row note-tags">
                {tags.map((v, i) => (
                  <span key={i}>{v}</span>
                ))}
              </div>
            )}
            <small>
              {note.publishedAt &&
                "Uploaded on " +
                  new Date(note.publishedAt).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  }) +
                  " · "}
              {data.activity.views} views · {data.activity.downloads} downloads
            </small>
            <div ref={viewer} className="note-document">
              <PdfPages
                src={src}
                onMetadata={setMetadata}
                toolbar={tools}
                footer={footer}
              />
            </div>
            {reader && (
              <PdfReader
                src={src}
                name={note.title}
                close={() => setReader(false)}
              />
            )}
          </article>
          <Comments key={id} material={id} uploader={note.ownerId} />
        </div>
        <aside className="stack">
          <section className="panel stack author-card">
            <h2>Uploaded By</h2>
            <Link className="author-identity" href={"/members/" + note.ownerId}>
              <ProfileAvatar photoId={null} preview={author.photo} size={52} />
              <strong>{author.display_name} {verified}</strong>
            </Link>
            <div className="author-stats">
              {[
                [author.followers, "followers"],
                [author.downloads, "total downloads"],
                [author.uploads, "study materials uploaded"],
              ].map(([v, k]) => (
                <div key={k}>
                  <strong>{v}</strong>
                  <small>{k}</small>
                </div>
              ))}
            </div>
            {signedIn && !owned && (
              <div className="author-actions">
                {follow}
                <MessageButton
                  recipient={note.ownerId}
                  name={author.display_name}
                />
              </div>
            )}
            {!signedIn && (
              <Link href="/account">Sign in to follow, message or rate</Link>
            )}
          </section>
          <section className="panel note-facts">
            <p>
              <b>File:</b> PDF{" "}
              {pages && (
                <>
                  {" "}
                  · <b>Pages:</b> {pages}
                </>
              )}{" "}
              {size && (
                <>
                  {" "}
                  · <b>Size:</b> {size}
                </>
              )}{" "}
              {metadata?.language && (
                <>
                  {" "}
                  · <b>Language:</b> {metadata.language}
                </>
              )}{" "}
              {level && (
                <>
                  {" "}
                  · <b>Educational level:</b> {level}
                </>
              )}
            </p>
            {note.description && <p>{note.description}</p>}
            <RatingsPanel
              data={data}
              canRate={signedIn && !owned}
              busy={busy}
              submit={(review) => update("/rating", review)}
            />
            {data.related.length > 0 && (
              <section>
                <h2>More from this uploader</h2>
                <div className="related-notes">
                  {data.related.map((r) => (
                    <Link key={r.id} href={"/notes/" + r.id}>
                      {r.title}
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

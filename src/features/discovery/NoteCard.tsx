"use client";

import { useEffect, useRef, useState } from "react";
import { SkeletonBlock } from "@/ui/Skeleton";
import { PdfPages, PdfReader } from "@/features/listings/PdfReader";
import { api, ApiError, message } from "@/lib/api";
import { materialTypes, type Card } from "@/features/listings/model";
import { NoteDownload } from "./NoteDownload";
import Link from "next/link";
import { price } from "@/lib/format";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

function Heart({ filled }: { filled: boolean }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill={filled ? "currentColor" : "none"} aria-hidden="true">
    <path d="M12 21 3.7 12.6C-2 6.5 6.4-.8 12 5.5 17.6-.8 26 6.5 20.3 12.6Z" />
  </svg>;
}

export function NoteCard({ item, owned }: { item: Card; owned: boolean }) {
  const container = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [readerPage, setReaderPage] = useState<number>();
  const [reaction, setReaction] = useState<{ likes: number; liked: boolean }>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [login, setLogin] = useState(false);
  const { likes, liked } = reaction ?? item.metrics ?? { likes: 0, liked: false };
  const { downloads, rating, reviews } = item.metrics ?? { downloads: 0, rating: null, reviews: 0 };
  const tags = [...new Set([
    item.examName || (item.semester ? "Semester " + item.semester : item.branch),
    ...item.subject.split(/\s*·\s*/).filter(Boolean),
  ].filter(Boolean))].slice(0, 2);
  const kind = item.customMaterialType || (item.materialType && materialTypes[item.materialType]);
  if (kind && !tags.includes(kind)) tags.push(kind);

  async function toggleLike() {
    if (pending) return;
    const previous = reaction;
    setReaction({ likes: likes + (liked ? -1 : 1), liked: !liked });
    setPending(true);
    setError("");
    setLogin(false);
    try {
      const result = await api<{ likes: number }>("/notes/" + item.id + "/like?enabled=" + !liked, { method: "PUT" });
      setReaction({ likes: result.likes, liked: !liked });
    } catch (e) {
      setReaction(previous);
      if (e instanceof ApiError && e.status === 401) setLogin(true);
      else setError(message(e));
    } finally { setPending(false); }
  }

  const original = "/media/listings/" + item.id;
  const free = item.priceMinor === 0;
  const preview = original + "?preview=" + (item.scope === "EXPLORE" ? "explore" : "campus");

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "200px" });
    observer.observe(container.current!);
    return () => observer.disconnect();
  }, []);

  return <article ref={container} className="listing-card note-card">
    <div className="note-preview">
      {!visible && <SkeletonBlock shape="frame" />}
      {visible && <PdfPages src={preview} totalPages={item.metrics?.pages} onOpen={setReaderPage} />}
    </div>
    <div className="note-details">
      <div className="note-card-tags">
        {tags.map(tag => <span key={tag} title={tag ?? undefined}>{tag}</span>)}
        <strong className={free ? "free" : ""}>{free ? "✓ FREE" : price(item.priceMinor)}</strong>
      </div>
      <h3 className="note-heading"><Link href={`/notes/${item.id}`}>{item.title}</Link></h3>
      <div className="note-metrics">
        <button type="button" className="note-like-count" aria-pressed={liked} disabled={pending}
          onClick={toggleLike} title={liked ? "Unlike this PDF" : "Like this PDF"}>
          <Heart filled /><span aria-live="polite">{likes.toLocaleString()} {likes === 1 ? "Like" : "Likes"}</span>
        </button>
        {item.metrics && <>
        <span title={downloads.toLocaleString() + " downloads"}>
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" /></svg>
          {compact.format(downloads)} {downloads === 1 ? "Download" : "Downloads"}
        </span>
        <Link href={`/notes/${item.id}`}>
          <b aria-hidden="true">★</b>{rating != null ? <>{rating.toFixed(1)}<b aria-hidden="true">★</b>
            ({reviews} {reviews === 1 ? "review" : "reviews"})</> : "No reviews"}
        </Link>
        </>}
      </div>
      <div className="note-actions">
        <button type="button" onClick={() => setReaderPage(1)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h6"/>
          </svg>View PDF
        </button>
        {(free || owned) && <NoteDownload id={item.id} title={item.title}/>}
        <button type="button" className="secondary note-like" aria-label={liked ? "Unlike " + item.title : "Like " + item.title}
          aria-pressed={liked} disabled={pending} onClick={toggleLike}><Heart filled={liked} /></button>
      </div>
      {login && <p role="status"><Link href="/account">Sign in</Link> to like this PDF.</p>}
      {error && <p role="alert">{error}</p>}
    </div>
    {readerPage !== undefined && <PdfReader src={original + (item.priceMinor > 0 ? "?preview=reader" : "?preview=full")}
      initialPage={readerPage} name={item.title} close={() => setReaderPage(undefined)} />}
  </article>;
}

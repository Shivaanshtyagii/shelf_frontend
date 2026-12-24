"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, message } from "@/lib/api";
import { Avatar, Composer, type Person } from "./Composer";
import styles from "./comments.module.css";

type Entry = {
  id: string; materialId: string; parentId: string | null; authorId: string;
  content: string; mentions: string[]; likesCount: number; isLikedByCurrentUser: boolean;
  createdAt: string; updatedAt: string; sending?: boolean;
};
type Discussion = { viewerId: string | null; people: Record<string, Person>; comments: Entry[] };

function relative(date: string) {
  const seconds = Math.max(0, (Date.now() - Date.parse(date)) / 1000);
  for (const [unit, size] of [["year", 31536000], ["month", 2592000], ["week", 604800],
    ["day", 86400], ["hour", 3600], ["minute", 60]] as const) {
    if (seconds >= size) return new Intl.RelativeTimeFormat("en").format(-Math.floor(seconds / size), unit);
  }
  return "Just now";
}

function Body({ entry }: { entry: Entry }) {
  const valid = new Set(entry.mentions);
  const pieces = entry.content.split(/(?<![\p{L}\p{N}_@])(@[a-z0-9_]{1,64})(?![a-z0-9_])/iu);
  return <p className={styles.body}>{pieces.map((piece, i) => {
    const handle = piece.slice(1).toLowerCase();
    return i % 2 && valid.has(handle) ? <Link key={i} href={"/u/" + handle}>{piece}</Link> : piece;
  })}</p>;
}

type Actions = {
  viewer?: Person;
  uploader: string;
  path: string;
  people: Record<string, Person>;
  post: (content: string, parentId: string | null) => Promise<void>;
  replace: (entry: Entry) => void;
  remove: (id: string) => void;
};

function CommentRow({ entry, actions, hasReplies = false }: { entry: Entry; actions: Actions; hasReplies?: boolean }) {
  const { viewer, uploader, people, path, post, replace, remove } = actions;
  const author = people[entry.authorId];
  const own = viewer?.id === entry.authorId;
  const url = path + "/" + entry.id;
  const [mode, setMode] = useState<"Reply" | "Save">();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const menu = useRef<HTMLDetailsElement>(null);

  async function like() {
    const enabled = !entry.isLikedByCurrentUser;
    setBusy(true);
    setError("");
    replace({ ...entry, likesCount: entry.likesCount + (enabled ? 1 : -1), isLikedByCurrentUser: enabled });
    try {
      replace(await api<Entry>(url + "/like?enabled=" + enabled, { method: "PUT" }));
    } catch (cause) {
      replace(entry);
      setError(message(cause));
    } finally { setBusy(false); }
  }

  async function erase() {
    menu.current!.open = false;
    if (!window.confirm(hasReplies ? "Delete this comment and all its replies?" : "Delete this comment?")) return;
    setBusy(true);
    setError("");
    try {
      await api(url, { method: "DELETE" });
      remove(entry.id);
    } catch (cause) { setError(message(cause)); }
    finally { setBusy(false); }
  }

  async function share() {
    const link = new URL(window.location.href);
    link.hash = "comment-" + entry.id;
    try {
      await navigator.clipboard.writeText(link.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch { window.prompt("Copy this comment link", link.href); }
  }

  const liked = entry.isLikedByCurrentUser;
  const prefix = entry.parentId ? "@" + author.username + " " : "";
  return <article className={styles.comment} id={"comment-" + entry.id}>
    <Avatar person={author} small={!!entry.parentId} />
    <div className={styles.content}>
      <header>
        <Link href={"/u/" + author.username}>{author.displayName}</Link>
        {author.id === uploader && <span className={styles.badge}>Uploader</span>}
        <time dateTime={entry.createdAt} title={new Date(entry.createdAt).toLocaleString()}>
          {entry.sending ? "Posting…" : relative(entry.createdAt)}
          {entry.updatedAt !== entry.createdAt && " · Edited"}
        </time>
        {!entry.sending && (own || viewer?.id === uploader) && <details ref={menu} className={styles.menu}
          onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}
          onKeyDown={e => { if (e.key === "Escape") e.currentTarget.open = false; }}>
          <summary aria-label="Comment options">⋮</summary>
          <div>
            {own && <button disabled={busy} onClick={() => { menu.current!.open = false; setMode("Save"); }}>Edit</button>}
            <button disabled={busy} onClick={erase}>Delete</button>
          </div>
        </details>}
      </header>
      {mode !== "Save" && <>
        <Body entry={entry} />
        {!entry.sending && <div className={styles.actions}>
          <button type="button" className={styles.like} aria-pressed={liked} disabled={busy}
            aria-label={(liked ? "Unlike" : "Like") + " comment, " + entry.likesCount + " likes"}
            onClick={() => viewer ? like() : setMode("Reply")}>
            <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75"
              strokeLinejoin="round" fill={liked ? "currentColor" : "none"} aria-hidden="true">
              <path d="M12 21 3.8 13C-2 6.8 6.5-1 12 5.7 17.5-1 26 6.8 20.2 13Z"/>
            </svg>
            {entry.likesCount}
          </button>
          <button disabled={busy} onClick={() => setMode(mode ? undefined : "Reply")}>Reply</button>
          <button onClick={share}>{copied ? "Copied!" : "Share"}</button>
        </div>}
      </>}
      {mode && (viewer ? <Composer key={mode} path={path} viewer={viewer} uploader={uploader} label={mode}
        initial={mode === "Save" ? entry.content : prefix} onCancel={() => setMode(undefined)}
        submit={async content => {
          if (mode === "Reply") await post(content, entry.parentId ?? entry.id);
          else replace(await api<Entry>(url, { method: "PUT", body: { content } }));
        }} /> : <p><Link href="/account">Sign in</Link> to like or reply.</p>)}
      {error && <p role="alert">{error}</p>}
    </div>
  </article>;
}

export function Comments({ material, uploader }: { material: string; uploader: string }) {
  const path = "/notes/" + material + "/comments";
  const [data, setData] = useState<Discussion>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [newest, setNewest] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const sequence = useRef(0);
  const [target, setTarget] = useState("");

  useEffect(() => {
    const abort = new AbortController();
    api<Discussion>(path, { signal: abort.signal }).then(result => {
      if (abort.signal.aborted) return;
      setData(result);
      const hash = window.location.hash.slice(1);
      const shared = result.comments.find(c => "comment-" + c.id === hash);
      if (shared?.parentId) setExpanded(new Set([shared.parentId]));
      if (shared) setTarget(hash);
    }).catch(cause => { if (!abort.signal.aborted) setError(message(cause)); });
    return () => abort.abort();
  }, [path, retry]);

  useEffect(() => {
    if (target) document.getElementById(target)?.scrollIntoView({ block: "center" });
  }, [target]);

  if (!data) return <section className="panel" role="status">
    {error ? <>{error} <button onClick={() => { setError(""); setRetry(retry + 1); }}>Retry</button></> : "Loading comments…"}
  </section>;

  const { comments, people, viewerId } = data;
  const viewer = viewerId ? people[viewerId] : undefined;
  const roots: Entry[] = [];
  const replies = new Map<string, Entry[]>();
  for (const entry of comments) {
    if (!entry.parentId) roots.push(entry);
    else {
      if (!replies.has(entry.parentId)) replies.set(entry.parentId, []);
      replies.get(entry.parentId)!.push(entry);
    }
  }
  roots.sort((a, b) => {
    if (!newest && a.likesCount !== b.likesCount) return b.likesCount - a.likesCount;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });

  function change(update: (items: Entry[]) => Entry[]) {
    setData(current => current && { ...current, comments: update(current.comments) });
  }

  function remove(id: string) {
    change(items => items.filter(c => c.id !== id && c.parentId !== id));
  }

  async function post(content: string, parentId: string | null) {
    if (!viewer) return;
    const id = "pending-" + ++sequence.current;
    const now = new Date().toISOString();
    const pending: Entry = { id, materialId: material, content, parentId, authorId: viewer.id, mentions: [],
      createdAt: now, updatedAt: now, isLikedByCurrentUser: false, likesCount: 0, sending: true };
    change(items => [...items, pending]);
    if (parentId) setExpanded(previous => new Set(previous).add(parentId));
    try {
      const saved = await api<Entry>(path, { method: "POST", body: { content, parentId } });
      change(items => items.map(c => c.id === id ? saved : c));
      setTarget("comment-" + saved.id);
    } catch (cause) {
      remove(id);
      throw cause;
    }
  }

  const actions: Actions = { viewer, uploader, people, path, post, remove,
    replace: entry => change(items => items.map(c => c.id === entry.id ? entry : c)) };
  return <section className={"panel " + styles.discussion} aria-label="Comments">
    <div className={styles.heading}>
      <h2 aria-live="polite">{comments.length} {comments.length === 1 ? "Comment" : "Comments"}</h2>
      <label><span aria-hidden="true">⇅</span> Sort by
        <select aria-label="Sort by" value={newest ? "new" : "top"} onChange={e => setNewest(e.target.value === "new")}>
          <option value="top">Top comments</option><option value="new">Newest first</option>
        </select>
      </label>
    </div>
    {viewer ? <Composer path={path} viewer={viewer} uploader={uploader} label="Comment" submit={text => post(text, null)} />
      : <p><Link href="/account">Sign in</Link> to add a comment or ask a doubt.</p>}
    {roots.map(root => {
      const children = replies.get(root.id) ?? [];
      const open = expanded.has(root.id);
      return <div className={styles.thread} key={root.id}>
        <CommentRow entry={root} actions={actions} hasReplies={children.length > 0} />
        {children.length > 0 && <>
          <button className={styles.toggle} aria-expanded={open} onClick={() => setExpanded(previous => {
            const next = new Set(previous);
            if (open) next.delete(root.id); else next.add(root.id);
            return next;
          })}>
            <span aria-hidden="true">{open ? "▴" : "▾"}</span>
            {open ? "Hide replies" : children.length + (children.length === 1 ? " reply" : " replies")}
          </button>
          {open && <div className={styles.replies}>
            {children.map(reply => <CommentRow key={reply.id} entry={reply} actions={actions} />)}
          </div>}
        </>}
      </div>;
    })}
  </section>;
}

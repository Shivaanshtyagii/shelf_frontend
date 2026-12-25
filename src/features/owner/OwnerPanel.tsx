"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { api, ApiError, message } from "@/lib/api";
import { Feedback } from "@/ui/Feedback";
import styles from "./owner.module.css";

type OwnerUser = { id: string; username: string; displayName: string; email: string; disabled: boolean };
type OwnerListing = { id: string; ownerId: string; title: string; description: string; status: string; scope: string };
type Page<T> = { items: T[]; hasMore: boolean };
type Tab = "users" | "listings";
type Editor =
  | { kind: "edit-user" | "remove-user"; user: OwnerUser }
  | { kind: "edit-listing" | "remove-listing"; listing: OwnerListing };

function forbidden(error: unknown) {
  return error instanceof ApiError && (error.status === 401 || error.status === 403 || error.status === 404);
}

export function OwnerPanel() {
  const [access, setAccess] = useState<"checking" | "allowed" | "denied">("checking");
  useEffect(() => {
    const controller = new AbortController();
    api<{ allowed: boolean }>("/owner/access", { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setAccess(result?.allowed === true ? "allowed" : "denied"); })
      .catch(() => { if (!controller.signal.aborted) setAccess("denied"); });
    return () => controller.abort();
  }, []);
  const revoke = useCallback(() => setAccess("denied"), []);
  if (access === "checking") return <Feedback>Loading…</Feedback>;
  if (access !== "allowed") return <Feedback>Page not found.</Feedback>;
  return <Workspace revoke={revoke} />;
}

function Workspace({ revoke }: { revoke: () => void }) {
  const [tab, setTab] = useState<Tab>("users");
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [owner, setOwner] = useState<OwnerUser>();
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [users, setUsers] = useState<OwnerUser[]>();
  const [listings, setListings] = useState<OwnerListing[]>();
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<Editor>();
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const editorHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (editor) editorHeading.current?.focus(); }, [editor]);
  const ownerId = owner?.id;
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const params = new URLSearchParams({ q: query, page: String(page) });
    if (tab === "listings" && ownerId) params.set("ownerId", ownerId);
    if (tab === "users") {
      api<Page<OwnerUser>>("/owner/users?" + params, { signal })
        .then(result => { if (!signal.aborted) { setUsers(result.items); setHasMore(result.hasMore); } })
        .catch(fail);
    } else {
      api<Page<OwnerListing>>("/owner/listings?" + params, { signal })
        .then(result => { if (!signal.aborted) { setListings(result.items); setHasMore(result.hasMore); } })
        .catch(fail);
    }
    function fail(reason: unknown) {
      if (signal.aborted) return;
      if (forbidden(reason)) revoke();
      else setError(message(reason));
    }
    return () => controller.abort();
  }, [tab, ownerId, query, page, revision, revoke]);

  function clearRows() {
    setUsers(undefined);
    setListings(undefined);
    setHasMore(false);
    setError("");
  }
  function openTab(next: Tab, filter?: OwnerUser) {
    clearRows();
    setTab(next);
    setOwner(filter);
    setQuery("");
    setInput("");
    setPage(0);
    setEditor(undefined);
    setNotice("");
    setRevision(value => value + 1);
  }
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearRows();
    setPage(0);
    setEditor(undefined);
    setNotice("");
    setQuery(input.trim());
    setRevision(value => value + 1);
  }
  function edit(next: Editor) {
    setEditor(next);
    setConfirmation("");
    setError("");
    setNotice("");
  }
  function move(offset: number) {
    clearRows();
    setPage(value => value + offset);
    setEditor(undefined);
    setNotice("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !editor) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      switch (editor.kind) {
        case "edit-user":
          await api("/owner/users/" + editor.user.id, { method: "PATCH", body: {
            username: String(values.get("username") ?? "").trim(),
            displayName: String(values.get("displayName") ?? "").trim()
          } });
          setNotice("User updated.");
          break;
        case "remove-user":
          if (confirmation !== editor.user.username) return;
          await api("/owner/users/" + editor.user.id, { method: "DELETE" });
          setNotice("User removed and their listings taken down.");
          break;
        case "edit-listing":
          await api("/owner/listings/" + editor.listing.id, { method: "PATCH", body: {
            title: String(values.get("title") ?? "").trim(),
            description: String(values.get("description") ?? "").trim()
          } });
          setNotice("Listing updated.");
          break;
        case "remove-listing":
          if (confirmation !== editor.listing.title) return;
          await api("/owner/listings/" + editor.listing.id, { method: "DELETE" });
          setNotice("Listing taken down.");
          break;
      }
      setEditor(undefined);
      clearRows();
      setRevision(value => value + 1);
    } catch (reason) {
      if (reason instanceof ApiError && (reason.status === 401 || reason.status === 403)) {
        // Re-check access: a protected operation may also reject a specific target.
        try {
          const result = await api<{ allowed: boolean }>("/owner/access");
          if (result?.allowed !== true) return revoke();
        } catch { return revoke(); }
      }
      setError(message(reason));
    } finally {
      setBusy(false);
    }
  }

  const removeValue = editor?.kind === "remove-user" ? editor.user.username
    : editor?.kind === "remove-listing" ? editor.listing.title : undefined;
  const isRemoval = removeValue !== undefined;
  const editorTitle = editor?.kind === "edit-user" ? "Edit user"
    : editor?.kind === "remove-user" ? "Remove user"
    : editor?.kind === "edit-listing" ? "Edit listing" : "Take down listing";
  const loaded = tab === "users" ? users : listings;

  return <div className={styles.section}>
    <section className="page-heading"><h1>Admin</h1><p>Manage ShelfHub users and listings. Only the owner can use this panel.</p></section>
    <div className={styles.tabs} aria-label="Manage">
      <button type="button" className={tab === "users" ? undefined : "secondary"} disabled={busy}
        aria-pressed={tab === "users"} onClick={() => openTab("users")}>Users</button>
      <button type="button" className={tab === "listings" ? undefined : "secondary"} disabled={busy}
        aria-pressed={tab === "listings"} onClick={() => openTab("listings")}>Listings</button>
    </div>
    {owner && <div className={styles.controls}>Listings for @{owner.username}
      <button type="button" className="secondary" onClick={() => openTab("listings")} disabled={busy}>Clear filter</button></div>}
    <form className={styles.toolbar} onSubmit={search}>
      <label>{tab === "users" ? "Search by name, username or email" : "Search listings"}
        <input value={input} onChange={event => setInput(event.target.value)} maxLength={200} disabled={busy} />
      </label>
      <button disabled={busy}>Search</button>
    </form>
    {!editor && error && <Feedback error>{error}</Feedback>}
    {notice && <Feedback>{notice}</Feedback>}
    {editor && <section className="panel" aria-labelledby="owner-editor-title">
      <h2 id="owner-editor-title" ref={editorHeading} tabIndex={-1}>{editorTitle}</h2>
      <form key={editor.kind + ("user" in editor ? editor.user.id : editor.listing.id)} className="stack" onSubmit={save}>
        {editor.kind === "edit-user" && <>
          <label>Display name<input name="displayName" defaultValue={editor.user.displayName} required maxLength={80} /></label>
          <label>Username<input name="username" defaultValue={editor.user.username} required maxLength={80} autoCapitalize="none" spellCheck={false} /></label>
        </>}
        {editor.kind === "edit-listing" && <>
          <label>Title<input name="title" defaultValue={editor.listing.title} required maxLength={120} /></label>
          <label>Description<textarea name="description" defaultValue={editor.listing.description} required maxLength={2000} rows={5} /></label>
        </>}
        {isRemoval && <div className={styles.confirm}>
          <p>{editor.kind === "remove-user"
            ? "This disables sign-in, removes the profile and takes down the user’s listings. Other members keep their shared chats."
            : "This takes the listing out of ShelfHub discovery and stops new downloads."}</p>
          <label>Type <strong>{removeValue}</strong> to confirm
            <input value={confirmation} onChange={event => setConfirmation(event.target.value)}
              autoComplete="off" autoCapitalize="none" spellCheck={false} required />
          </label>
        </div>}
        {error && <Feedback error>{error}</Feedback>}
        <div className={styles.controls}>
          <button type="submit" className={isRemoval ? styles.danger : undefined}
            disabled={busy || (isRemoval && confirmation !== removeValue)}>{busy ? "Saving…" : isRemoval ? editorTitle : "Save changes"}</button>
          <button type="button" className="secondary" onClick={() => { setEditor(undefined); setError(""); }} disabled={busy}>Cancel</button>
        </div>
      </form>
    </section>}
    {loaded === undefined && !error && <Feedback>Loading {tab}…</Feedback>}
    {loaded?.length === 0 && <Feedback>No {tab} found on this page.</Feedback>}
    {tab === "users" && users?.map(user => <article key={user.id} className={"panel stack " + styles.card}>
      <div><strong>{user.displayName}</strong> <span className="muted">@{user.username}</span>
        {user.disabled && <span className="tag">Removed</span>}</div>
      {user.email && !user.disabled && <span className="muted">{user.email}</span>}
      <div className={styles.controls}>
        <button type="button" className="secondary" disabled={busy} onClick={() => openTab("listings", user)}>View listings</button>
        {!user.disabled && <>
          <button type="button" className="secondary" disabled={busy} onClick={() => edit({ kind: "edit-user", user })}>Edit</button>
          <button type="button" className={styles.danger} disabled={busy} onClick={() => edit({ kind: "remove-user", user })}>Remove</button>
        </>}
      </div>
    </article>)}
    {tab === "listings" && listings?.map(listing => <article key={listing.id} className={"panel stack " + styles.card}>
      <div><strong>{listing.title}</strong> <span className="tag">{listing.status}</span> <span className="tag">{listing.scope}</span></div>
      <p className={styles.notes}>{listing.description}</p>
      <div className={styles.controls}>
        <button type="button" className="secondary" disabled={busy} onClick={() => edit({ kind: "edit-listing", listing })}>Edit</button>
        {listing.status !== "ARCHIVED" && <button type="button" className={styles.danger} disabled={busy}
          onClick={() => edit({ kind: "remove-listing", listing })}>Take down</button>}
      </div>
    </article>)}
    {loaded && (page > 0 || hasMore) && <div className={styles.controls}>
      <button type="button" className="secondary" disabled={busy || page === 0} onClick={() => move(-1)}>Previous page</button>
      <span>Page {page + 1}</span>
      <button type="button" className="secondary" disabled={busy || !hasMore} onClick={() => move(1)}>Next page</button>
    </div>}
  </div>;
}

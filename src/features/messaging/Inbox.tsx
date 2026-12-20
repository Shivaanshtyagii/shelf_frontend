"use client";

import { PeerAvatar } from "./PeerAvatar";
import { Composer } from "./Composer";
import Link from "next/link";
import "./messaging.css";
import { useEffect, useRef, useState } from "react";
import { api, apiUrl, message } from "@/lib/api";

type Entry = {
  id: number;
  body: string;
  sent_at: string;
  outgoing?: boolean;
  delivery_id?: number;
  delivered?: boolean | null;
  unread?: boolean;
  filename?: string;
  peer?: string;
  display_name: string;
  peer_name?: string;
  peer_photo_asset_id?: string | null;
  photo_asset_id?: string | null;
  unread_count?: number;
};
const pageSize = 50;

function mergeEntries(first: Entry[], second: Entry[], thread: boolean) {
  const keys = new Set(first.map(entry => thread ? entry.id : entry.peer));
  return [...first, ...second.filter(entry => !keys.has(thread ? entry.id : entry.peer))]
    .sort((left, right) => right.id - left.id);
}

function timestamp(value: string) {
  const date = new Date(value);
  return date.toLocaleString(undefined, date.toDateString() === new Date().toDateString()
    ? { hour: "numeric", minute: "2-digit" } : { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

type Person = { id: string; display_name: string; username: string; photo_asset_id?: string | null };

function PeopleSearch({ choose }: { choose: (person: Person) => void }) {
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<Person[]>();
  const [error, setError] = useState("");
  const term = query.trim().replace(/^@/, "");
  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      api<Person[]>("/messages/people?q=" + encodeURIComponent(term), { signal: controller.signal })
        .then(rows => { if (!controller.signal.aborted) setPeople(rows); })
        .catch(cause => { if (!controller.signal.aborted) setError(message(cause)); });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term]);

  return <div className="chat-search">
    <input type="search" value={query} maxLength={80} placeholder="Search name or @username"
      aria-label="Search name or username" onChange={event => {
        if (event.target.value.trim().replace(/^@/, "") !== term) {
          setPeople(undefined);
          setError("");
        }
        setQuery(event.target.value);
      }} />
    {error && <p role="alert">{error}</p>}
    {people?.length === 0 && <p role="status">No matching members</p>}
    {people?.map(person => <Link className="conversation-row" key={person.id}
      href={"/messages?to=" + person.id} onClick={() => {
        choose(person);
        setQuery("");
        setPeople(undefined);
      }}>
      <PeerAvatar name={person.display_name} peer={person.id} photo={person.photo_asset_id} lazy />
      <div><strong>{person.display_name}</strong><p>@{person.username}</p></div>
    </Link>)}
  </div>;
}

function Receipt({ entry }: { entry: Entry }) {
  if (!entry.outgoing) return null;
  const status = entry.delivered ? (entry.unread ? "Delivered" : "Read") : "Sent";
  return <svg className="chat-receipt" role="img" aria-label={status} data-status={status}
    width="22" height="16" viewBox="0 0 22 16" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8">
    <title>{status}</title>
    <path d="M2 8l4 4 9-10" />
    {entry.delivered && <path d="M9.5 10.5 11 12l9-10" />}
  </svg>;
}

export function Inbox({ to, compact = false, collapsed = false }: { to?: string; compact?: boolean; collapsed?: boolean }) {
  const [person, setPerson] = useState<Person>();
  if (compact) return <Pane to={to} compact collapsed={collapsed} />;
  return <div className="inbox-layout" data-open={Boolean(to)}>
    <Pane selected={to} choose={setPerson} />
    {to ? <Pane key={to} to={to} recipient={person?.id === to ? person : undefined} /> : <p className="inbox-placeholder">Choose a conversation to read and reply.</p>}
  </div>;
}

function Pane({ to, selected, compact, collapsed, choose, recipient }: {
  choose?: (person: Person) => void; recipient?: Person;
  to?: string; selected?: string; compact?: boolean; collapsed?: boolean;
}) {
  const path = to ? "/messages/" + encodeURIComponent(to) : "/messages";
  const end = useRef<HTMLDivElement>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [paging, setPaging] = useState(false);
  const marked = useRef(0);

  useEffect(() => {
    if (collapsed) return;
    const controller = new AbortController();
    let failures = 0;
    async function refresh(initial: boolean) {
      try {
        const recent = await api<Entry[]>(path, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const ids = recent.flatMap(entry => entry.delivery_id ? [entry.delivery_id] : []);
        if (!to && ids.length) {
          await api("/messages/delivered", { method: "POST", body: { ids }, signal: controller.signal });
          if (controller.signal.aborted) return;
        }
        failures = 0;
        setError("");
        if (initial) {
          setEntries(recent);
          setMore(recent.length === pageSize);
        } else {
          setEntries(previous => mergeEntries(recent, previous, Boolean(to)));
        }
        if (!to && recent.length < pageSize) {
          const count = recent.reduce((sum, entry) => sum + (entry.unread_count ?? 0), 0);
          window.dispatchEvent(new CustomEvent("shelf:inbox-count", { detail: count }));
        }
        return true;
      } catch (cause) {
        if (!controller.signal.aborted) {
          failures = Math.min(failures + 1, 3);
          setError(message(cause));
        }
        return false;
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    let timer: number | undefined;
    let running = false;
    let initial = true;
    let lastActivity = Date.now();
    async function poll() {
      if (running || controller.signal.aborted || document.hidden || !navigator.onLine ||
          Date.now() - lastActivity >= 120000) return;
      running = true;
      if (await refresh(initial)) initial = false;
      running = false;
      if (!controller.signal.aborted)
        timer = window.setTimeout(poll, Math.min(120000, 30000 * 2 ** failures));
    }
    function resume() {
      const idle = Date.now() - lastActivity >= 120000;
      lastActivity = Date.now();
      if (idle) restart();
    }
    function restart() {
      window.clearTimeout(timer);
      lastActivity = Date.now();
      void poll();
    }
    document.addEventListener("visibilitychange", restart);
    window.addEventListener("online", restart);
    window.addEventListener("pointerdown", resume);
    window.addEventListener("keydown", resume);
    if (!to) window.addEventListener("shelf:messages-changed", restart);
    void poll();
    return () => {
      window.removeEventListener("shelf:messages-changed", restart);
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", restart);
      window.removeEventListener("online", restart);
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
      controller.abort();
    };
  }, [path, to, collapsed]);

  useEffect(() => {
    const history = end.current?.parentElement;
    if (!collapsed && history) history.scrollTop = history.scrollHeight;
  }, [entries[0]?.id, collapsed]);

  const total = entries.reduce((sum, entry) => sum + (entry.unread_count ?? 0), 0);
  const through = entries.find(entry => !entry.outgoing && entry.unread)?.id;
  useEffect(() => {
    if (!to || !through || marked.current >= through || collapsed) return;
    const controller = new AbortController();
    let running = false;

    async function markRead() {
      if (running || document.hidden || !navigator.onLine || !through || marked.current >= through) return;
      running = true;
      try {
        await api(path + "/read?through=" + through, { method: "POST", signal: controller.signal });
        if (!controller.signal.aborted) {
          marked.current = through;
          window.dispatchEvent(new Event("shelf:messages-changed"));
        }
      } catch (cause) {
        if (!controller.signal.aborted) setError(message(cause));
      } finally {
        running = false;
      }
    }

    document.addEventListener("visibilitychange", markRead);
    window.addEventListener("online", markRead);
    void markRead();
    return () => {
      document.removeEventListener("visibilitychange", markRead);
      window.removeEventListener("online", markRead);
      controller.abort();
    };
  }, [path, to, through, collapsed, entries]);

  async function loadMore() {
    setPaging(true);
    try {
      const query = to
        ? "before=" + entries.at(-1)?.id
        : "offset=" + entries.length;
      const page = await api<Entry[]>(path + "?" + query);
      setEntries(previous => mergeEntries(previous, page, Boolean(to)));
      setMore(page.length === pageSize);
    } catch (cause) {
      setError(message(cause));
    } finally {
      setPaging(false);
    }
  }

  const pagination = more && (
    <button className="secondary" disabled={paging} onClick={loadMore}>
      {to ? "Earlier messages" : "More conversations"}
    </button>
  );
  const name = entries[0]?.peer_name || entries.find(entry => !entry.outgoing)?.display_name || recipient?.display_name || "Conversation";
  return (
    <section className={to ? "thread-pane" : "conversation-list"}>
      {!to && <header><h1>Messages</h1>{total > 0 && <span className="tag">{total}{more ? "+" : ""} unread</span>}</header>}
      {choose && <PeopleSearch choose={choose} />}
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Loading messages…</p>}
      {to ? (
        <>
          {!compact && <header>
            <Link className="back-inbox" href="/messages" aria-label="Back to inbox">←</Link>
            <PeerAvatar name={name} peer={to} photo={entries[0] ? entries[0].peer_photo_asset_id : recipient?.photo_asset_id} enlarge />
            <Link className="chat-profile-link" href={"/members/" + to}>
              <h2>{name}</h2>
            </Link>
          </header>}
          <div
            className="message-history"
            role="log"
            aria-label="Conversation history"
          >
            {pagination}
            {entries
              .slice()
              .reverse()
              .map((entry) => (
                <article
                  className={
                    entry.outgoing ? "message-outgoing" : "message-incoming"
                  }
                  key={entry.id}
                >
                  {compact && <strong>{entry.outgoing ? "You" : entry.display_name}</strong>}
                  {entry.body && <p>{entry.body}</p>}
                  {entry.filename && <a className="chat-download" href={apiUrl("/messages/files/" + entry.id)}>
                    ↓ {entry.filename}
                  </a>}
                  <time dateTime={entry.sent_at} title={new Date(entry.sent_at).toLocaleString()}>{timestamp(entry.sent_at)} <Receipt entry={entry} /></time>
                </article>
              ))}
            <div ref={end} />
          </div>
          <Composer peer={to} compact={compact} sent={() => {
            window.dispatchEvent(new Event("shelf:messages-changed"));
            api<Entry[]>(path).then(recent => setEntries(previous => mergeEntries(recent, previous, true)))
              .catch(cause => setError(message(cause)));
          }} />
        </>
      ) : (
        <>
          {entries.map((entry) => (
            <Link
              className="conversation-row"
              aria-current={entry.peer === selected ? "page" : undefined}
              key={entry.peer}
              href={"/messages?to=" + entry.peer}
            >
              <PeerAvatar name={entry.display_name} peer={entry.peer} photo={entry.photo_asset_id} lazy />
              <div>
                <div className="row split"><strong>{entry.display_name}</strong><time dateTime={entry.sent_at}>{timestamp(entry.sent_at)} <Receipt entry={entry} /></time></div>
                <p>{entry.body || entry.filename}</p>
                {!!entry.unread_count && <small className="tag">{entry.unread_count} unread</small>}
              </div>
            </Link>
          ))}
          {!entries.length && !loading && !error && (
            <p>No conversations yet.</p>
          )}
          {pagination}
        </>
      )}
    </section>
  );
}

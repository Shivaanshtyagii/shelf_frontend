"use client";

import Link from "next/link";
import "./messaging.css";
import { useEffect, useRef, useState } from "react";
import { api, message } from "@/lib/api";

type Entry = {
  id: number;
  body: string;
  sent_at: string;
  outgoing?: boolean;
  peer?: string;
  display_name: string;
};
const pageSize = 50;

export function Inbox({
  to,
  compact = false,
}: {
  to?: string;
  compact?: boolean;
}) {
  const path = to ? "/messages/" + encodeURIComponent(to) : "/messages";
  const end = useRef<HTMLDivElement>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [more, setMore] = useState(false);
  const [paging, setPaging] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let failures = 0;
    async function refresh(initial: boolean) {
      try {
        const recent = await api<Entry[]>(path, { signal: controller.signal });
        if (controller.signal.aborted) return;
        failures = 0;
        setError("");
        if (initial) {
          setEntries(recent);
          setMore(recent.length === pageSize);
        } else {
          setEntries((previous) => {
            const keys = new Set(
              recent.map((item) => (to ? item.id : item.peer)),
            );
            return [
              ...recent,
              ...previous.filter((item) => !keys.has(to ? item.id : item.peer)),
            ];
          });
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
    void poll();
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", restart);
      window.removeEventListener("online", restart);
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
      controller.abort();
    };
  }, [path, to]);

  useEffect(() => {
    const history = end.current?.parentElement;
    if (compact && history) history.scrollTop = history.scrollHeight;
  }, [entries[0]?.id, compact]);

  async function loadMore() {
    setPaging(true);
    try {
      const query = to
        ? "before=" + entries.at(-1)?.id
        : "offset=" + entries.length;
      const page = await api<Entry[]>(path + "?" + query);
      setEntries((previous) => {
        const keys = new Set(
          previous.map((item) => (to ? item.id : item.peer)),
        );
        return [
          ...previous,
          ...page.filter((item) => !keys.has(to ? item.id : item.peer)),
        ];
      });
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
  return (
    <section className="stack">
      {!compact && <h1>Messages</h1>}
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Loading messages…</p>}
      {to ? (
        <>
          {!compact && (
            <>
              <Link href="/messages">← Inbox</Link>
              <h2>
                {entries.find((entry) => !entry.outgoing)?.display_name ||
                  "Conversation"}
              </h2>
            </>
          )}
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
                  <strong>{entry.outgoing ? "You" : entry.display_name}</strong>
                  <p>{entry.body}</p>
                  <small>{new Date(entry.sent_at).toLocaleString()}</small>
                </article>
              ))}
            <div ref={end} />
          </div>
          <form
            className="stack"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = event.currentTarget;
              setSending(true);
              setError("");
              try {
                await api(path, {
                  method: "POST",
                  body: { body: new FormData(form).get("body") },
                });
                form.reset();
                const recent = await api<Entry[]>(path);
                setEntries((previous) => [
                  ...recent,
                  ...previous.filter(
                    (item) => item.id < (recent.at(-1)?.id ?? 0),
                  ),
                ]);
              } catch (cause) {
                setError(message(cause));
              } finally {
                setSending(false);
              }
            }}
          >
            <label>
              Message
              <textarea name="body" required maxLength={2000} />
            </label>
            <button disabled={sending}>
              {sending ? "Sending…" : "Send message"}
            </button>
          </form>
        </>
      ) : (
        <>
          {entries.map((entry) => (
            <Link
              className="panel"
              key={entry.peer}
              href={"/messages?to=" + entry.peer}
            >
              <strong>{entry.display_name}</strong>
              <p>{entry.body}</p>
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

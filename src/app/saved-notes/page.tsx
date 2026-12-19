"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, message } from "@/lib/api";

export default function SavedNotesPage() {
  const [notes, setNotes] = useState<{ id: string; title: string }[]>([]);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api<typeof notes>("/saved-notes?offset=" + offset, {
      signal: controller.signal,
    })
      .then(setNotes)
      .catch((cause) => {
        if (!controller.signal.aborted) setError(message(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [offset]);
  return (
    <section className="stack">
      <h1>Saved notes</h1>
      {error ? (
        <p role="alert">{error}</p>
      ) : loading ? (
        <p role="status">Loading…</p>
      ) : notes.length ? (
        notes.map((note) => (
          <Link className="panel" key={note.id} href={"/notes/" + note.id}>
            {note.title}
          </Link>
        ))
      ) : (
        <p>{offset ? "No more saved notes." : "Notes you save appear here."}</p>
      )}
      <div className="row">
        {offset > 0 && (
          <button onClick={() => setOffset(offset - 50)}>Previous</button>
        )}
        {notes.length === 50 && (
          <button disabled={loading} onClick={() => setOffset(offset + 50)}>
            Next
          </button>
        )}
      </div>
    </section>
  );
}
